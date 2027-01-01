(function (global) {
  'use strict';

  const PROFILE_KEY = 'tbrb-profile';
  const SETTINGS_KEY = 'tbrb-ui-settings';
  const FIXED_DT = 1 / 60;
  const SNAPSHOT_INTERVAL_MS = 33; // ~30 Hz + immediate flush on critical events
  const INPUT_KEEPALIVE_MS = 33;   // ~30 Hz keepalive for low-latency guests
  const CAMERA_FLIP_WIRE_BIT = 1 << 15; // 0x8000 (unused by BTN bits 0..13)
  const REMOTE_INPUT_STALE_MS = 900;
  const REPLAY_BUF_SIZE = 96;
  const CRITICAL_SNAP_EVENTS = new Set(['hit', 'power_shot', 'hazard_spawn', 'call', 'power_point_replay', 'net', 'dive']);
  const MAJOR_CALL_RE = /^(GAME!|SET!|GAME,\s*SET\s*&\s*MATCH!|DEUCE!|TIEBREAK!|FAULT!|DOUBLE FAULT!)$/i;

  const CPU_FALLBACK_ROSTER = ['sniper', 'peste', 'kalsa', 'bota', 'bruxo'];
  const DEFAULT_CHAR = 'sniper';
  const DEFAULT_COURT = 'shopping';

  function loadJson(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      global.localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // ignore storage quota errors
    }
  }

  const profile = Object.assign(
    { name: `Galo${Math.floor(10 + Math.random() * 89)}`, character: DEFAULT_CHAR },
    loadJson(PROFILE_KEY, {})
  );
  if (!CPU_FALLBACK_ROSTER.includes(profile.character)) {
    profile.character = DEFAULT_CHAR;
  }

  const settings = Object.assign(
    { volume: 80, forceTouch: false, cameraFlip: true },
    loadJson(SETTINGS_KEY, {})
  );

  let currentRoom = null;
  let initialJoinAttempted = false;
  let pendingRoomFromUrl = new URLSearchParams(global.location.search).get('room');
  let prevStatus = 'lobby';
  let activeMatchId = null;
  let matchState = null;
  let rendererInitialized = false;
  let lastFrameAt = 0;
  let accumulator = 0;
  let lastSnapshotSentAt = 0;
  let lastGuestSentState = null;
  let lastGuestSentAt = 0;
  let rafId = null;
  let prevPadConnected = null;
  let spectatorCameraFlip = false;
  let lastProcessedSnapTick = -1;

  const remoteInputs = [null, null, null, null];
  const remoteInputAt = [0, 0, 0, 0];
  const remoteInputSeq = [0, 0, 0, 0];
  const remotePressLatch = [0, 0, 0, 0];
  let pendingSnapEvents = [];
  let guestPendingInputs = [];
  let lastGuestSentSeq = 0;

  function isNewerSeq16(seq, prev) {
    const diff = (seq - prev) & 0xffff;
    return diff > 0 && diff < 0x8000;
  }

  const replayRing = new Array(REPLAY_BUF_SIZE);
  let replayHead = 0;
  let replayCount = 0;
  let replayState = null;

  function resetReplayBuffer() {
    replayHead = 0;
    replayCount = 0;
    replayRing.fill(null);
  }

  function cloneReplayFrame(state) {
    if (!state || !state.ball || !Array.isArray(state.players)) return null;
    const b = state.ball;
    const players = new Array(state.players.length);
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      players[i] = p ? {
        slot: p.slot,
        x: p.x,
        y: p.y || 0,
        z: p.z,
        vx: p.vx,
        vz: p.vz,
        facing: p.facing,
        charge: p.charge,
        holdingShot: Boolean(p.holdingShot),
        swingT: p.swingT,
        swingType: p.swingType,
        diveT: p.diveT,
        power: p.power,
        status: p.status,
        anim: p.anim,
        character: p.character,
        team: p.team,
        active: p.active,
        isHuman: p.isHuman,
        name: p.name,
      } : null;
    }
    const hazards = Array.isArray(state.hazards)
      ? state.hazards.map((h) => (h ? Object.assign({}, h) : null))
      : [];
    const sc = state.score || {};
    return {
      courtId: state.courtId,
      phase: 'rally',
      rallyCount: state.rallyCount || 0,
      ball: {
        x: b.x,
        y: b.y,
        z: b.z,
        vx: b.vx,
        vy: b.vy,
        vz: b.vz,
        shot: b.shot,
        charge: b.charge,
        targetX: b.targetX,
        targetZ: b.targetZ,
        flightProgress: b.flightProgress,
        vanishAlpha: b.vanishAlpha,
        powerId: b.powerId,
        powerKind: b.powerKind,
        powerColor: b.powerColor,
        bounces: b.bounces,
      },
      players,
      hazards,
      starPoint: state.starPoint ? Object.assign({}, state.starPoint) : null,
      score: {
        points: Array.isArray(sc.points) ? sc.points.slice() : [0, 0],
        games: Array.isArray(sc.games) ? sc.games.slice() : [0, 0],
        sets: Array.isArray(sc.sets) ? sc.sets.slice() : [0, 0],
        tiebreak: Boolean(sc.tiebreak),
        winnerTeam: sc.winnerTeam ?? null,
      },
    };
  }

  function pushReplayFrame(state) {
    const cloned = cloneReplayFrame(state);
    if (!cloned) return;
    replayRing[replayHead] = cloned;
    replayHead = (replayHead + 1) % REPLAY_BUF_SIZE;
    if (replayCount < REPLAY_BUF_SIZE) replayCount += 1;
  }

  function getOrderedReplayFrames(limit) {
    const n = Math.min(limit || 60, replayCount);
    if (n <= 0) return [];
    const out = new Array(n);
    const start = (replayHead - n + REPLAY_BUF_SIZE) % REPLAY_BUF_SIZE;
    for (let i = 0; i < n; i++) {
      out[i] = replayRing[(start + i) % REPLAY_BUF_SIZE];
    }
    return out;
  }

  function endReplay() {
    if (replayState) {
      replayState.active = false;
      replayState = null;
    }
    if (global.MT_Renderer && typeof global.MT_Renderer.setReplayCamera === 'function') {
      global.MT_Renderer.setReplayCamera(null);
    }
    if (global.MT_UI && typeof global.MT_UI.setReplayMode === 'function') {
      global.MT_UI.setReplayMode(false);
    }
  }

  function neutralInput() {
    return global.MT_InputCodec ? global.MT_InputCodec.neutralState() : { buttons: 0, stickX: 0, stickY: 0 };
  }

  function setRoomQueryParam(code) {
    try {
      const url = new URL(global.location.href);
      if (code) url.searchParams.set('room', code);
      else url.searchParams.delete('room');
      global.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }

  function isStateActive(st) {
    if (!st) return false;
    return (st.buttons & 0x3fff) !== 0 || Math.abs(st.stickX || 0) > 2500 || Math.abs(st.stickY || 0) > 2500;
  }

  function statesEqual(a, b) {
    if (!a || !b) return false;
    return a.buttons === b.buttons && a.stickX === b.stickX && a.stickY === b.stickY;
  }

  function unlockAudio() {
    const audio = global.MT_Audio;
    if (!audio) return;
    try {
      if (typeof audio.init === 'function') audio.init();
      if (typeof audio.unlock === 'function') audio.unlock();
      if (typeof audio.resume === 'function') audio.resume();
      const vol = (settings.volume ?? 80) / 100;
      if (typeof audio.setVolume === 'function') audio.setVolume(vol);
      else if (typeof audio.setMasterVolume === 'function') audio.setMasterVolume(vol);
      if (typeof audio.setMuted === 'function') audio.setMuted(vol <= 0.001);
    } catch {
      // ignore WebAudio autoplay edge cases
    }
  }

  function getMySlot() {
    const net = global.MT_Netplay;
    if (!net || !currentRoom) return 0;
    const slot = net.getMySlot();
    return typeof slot === 'number' ? slot : -1;
  }

  function isTeamBSlot(slot) {
    return slot === 1 || slot === 3;
  }

  function getEffectiveCameraFlip() {
    const mySlot = getMySlot();
    if (isTeamBSlot(mySlot)) {
      return Boolean(settings.cameraFlip);
    }
    return Boolean(spectatorCameraFlip);
  }

  function applyPerspectiveToRenderer() {
    const renderer = global.MT_Renderer;
    if (!renderer) return;
    const flip = getEffectiveCameraFlip();
    if (typeof renderer.setPerspective === 'function') {
      renderer.setPerspective(flip);
    } else if (typeof renderer.setCameraFlip === 'function') {
      renderer.setCameraFlip(flip);
    } else if (typeof renderer.setFlip === 'function') {
      renderer.setFlip(flip);
    }
  }

  function invertStickIfNeeded(input, shouldInvert) {
    const cleanButtons = (Number(input.buttons) || 0) & 0x3fff;
    if (!shouldInvert) {
      return {
        buttons: cleanButtons,
        stickX: Number(input.stickX) || 0,
        stickY: Number(input.stickY) || 0,
      };
    }
    return {
      buttons: cleanButtons,
      stickX: -(Number(input.stickX) || 0),
      stickY: -(Number(input.stickY) || 0),
    };
  }

  function buildMatchRoster(room) {
    const slots = (room && Array.isArray(room.slots)) ? room.slots : [null, null, null, null];
    const used = new Set();
    for (let i = 0; i < 4; i++) {
      if (slots[i] && slots[i].character) used.add(slots[i].character);
    }

    const roster = [];
    let cpuPickIdx = 0;
    for (let i = 0; i < 4; i++) {
      const peer = slots[i];
      if (peer) {
        roster.push({
          slot: i,
          isHuman: true,
          character: peer.character || DEFAULT_CHAR,
          name: peer.name || `P${i + 1}`,
        });
      } else {
        let cpuChar = CPU_FALLBACK_ROSTER[cpuPickIdx % CPU_FALLBACK_ROSTER.length];
        while (used.has(cpuChar) && cpuPickIdx < CPU_FALLBACK_ROSTER.length * 2) {
          cpuPickIdx += 1;
          cpuChar = CPU_FALLBACK_ROSTER[cpuPickIdx % CPU_FALLBACK_ROSTER.length];
        }
        used.add(cpuChar);
        cpuPickIdx += 1;
        roster.push({
          slot: i,
          isHuman: false,
          character: cpuChar,
          name: `CPU ${i + 1}`,
        });
      }
    }
    return roster;
  }

  function ensureRendererInitialized(room) {
    const renderer = global.MT_Renderer;
    const wrap = document.getElementById('game-canvas-wrap');
    if (!renderer || !wrap) return false;

    const court = (room && room.court) || DEFAULT_COURT;

    if (!rendererInitialized) {
      if (typeof renderer.init === 'function') {
        renderer.init(wrap);
      }
      rendererInitialized = true;
    }

    if (typeof renderer.setCourt === 'function') renderer.setCourt(court);
    if (matchState && Array.isArray(matchState.players) && typeof renderer.syncRoster === 'function') {
      renderer.syncRoster(matchState.players);
    }
    applyPerspectiveToRenderer();
    if (typeof renderer.resize === 'function') renderer.resize();
    return true;
  }

  function startClientMatch(room) {
    const engine = global.MT_Engine;
    const ui = global.MT_UI;
    if (!engine || !ui) return;

    const targetRoom = room || currentRoom || {
      mode: 'doubles',
      court: DEFAULT_COURT,
      preset: 'short',
      difficulty: 'normal',
      slots: [{ id: 'local', name: profile.name, character: profile.character, isHost: true }, null, null, null],
    };

    unlockAudio();

    const roster = buildMatchRoster(targetRoom);
    matchState = engine.createMatchState({
      mode: targetRoom.mode || 'doubles',
      courtId: targetRoom.court || DEFAULT_COURT,
      presetId: targetRoom.preset || 'short',
      difficulty: targetRoom.difficulty || 'normal',
      players: roster,
    });

    for (let i = 0; i < 4; i++) {
      remoteInputs[i] = null;
      remoteInputAt[i] = 0;
      remoteInputSeq[i] = 0;
      remotePressLatch[i] = 0;
    }
    pendingSnapEvents = [];
    guestPendingInputs = [];
    lastGuestSentSeq = 0;
    endReplay();
    resetReplayBuffer();
    lastProcessedSnapTick = -1;
    lastSnapshotSentAt = 0;
    accumulator = 0;
    lastFrameAt = performance.now();

    ui.showStageMode('active');
    ui.showLobby(false);
    ui.showLoading(false);
    ui.hideMatchOver();

    ensureRendererInitialized(targetRoom);
    ui.updateScoreboard(matchState, targetRoom, getMySlot());

    if (global.MT_Renderer && typeof global.MT_Renderer.render === 'function') {
      global.MT_Renderer.render(matchState, 0);
    }
  }

  function enterMatchIfNeeded(room, matchId, forceRestart) {
    const ui = global.MT_UI;
    const net = global.MT_Netplay;
    const engine = global.MT_Engine;
    if (!room) return;

    if (ui) {
      if (typeof ui.closeAllDialogs === 'function') ui.closeAllDialogs();
      if (typeof ui.closeHudChat === 'function') ui.closeHudChat();
    }

    const nextMatchId = matchId || room.matchId || Date.now();
    const needsStart = Boolean(forceRestart || !matchState || (nextMatchId && nextMatchId !== activeMatchId));

    if (needsStart) {
      activeMatchId = nextMatchId;
      startClientMatch(room);

      if (net) {
        if (net.isHost()) {
          if (engine && typeof engine.serializeSnapshot === 'function' && typeof net.sendSnapshotImmediate === 'function') {
            net.sendSnapshotImmediate(engine.serializeSnapshot(matchState));
            lastSnapshotSentAt = performance.now();
          }
        } else if (typeof net.requestSync === 'function') {
          net.requestSync();
        }
      }
    } else {
      syncRoomHumansIntoMatch(room);
      applyPerspectiveToRenderer();
    }
  }

  function stopClientMatch() {
    endReplay();
    resetReplayBuffer();
    matchState = null;
    accumulator = 0;
    lastSnapshotSentAt = 0;
    lastGuestSentState = null;
    lastGuestSentAt = 0;
    lastProcessedSnapTick = -1;
    for (let i = 0; i < 4; i++) {
      remoteInputs[i] = null;
      remoteInputAt[i] = 0;
      remoteInputSeq[i] = 0;
      remotePressLatch[i] = 0;
    }
    pendingSnapEvents = [];
    guestPendingInputs = [];
    lastGuestSentSeq = 0;
    if (global.MT_UI) {
      if (typeof global.MT_UI.resetMatchHud === 'function') {
        global.MT_UI.resetMatchHud();
      } else {
        global.MT_UI.hideMatchOver();
        global.MT_UI.setServeGauge(false, 0);
      }
      global.MT_UI.showLoading(false);
      global.MT_UI.showStageMode('none');
    }
  }

  function syncRoomHumansIntoMatch(room) {
    if (!matchState || !room || !Array.isArray(room.slots)) return;
    if (!Array.isArray(matchState.players)) return;
    for (let i = 0; i < 4; i++) {
      const p = matchState.players[i];
      if (!p) continue;
      const slotPeer = room.slots[i];
      p.isHuman = Boolean(slotPeer);
      if (slotPeer) {
        if (slotPeer.name) p.name = slotPeer.name;
        if (slotPeer.character) p.character = slotPeer.character;
        if (i >= 1 && typeof slotPeer.rttMs === 'number') {
          p.netLatencySec = Math.min(0.15, Math.max(0.02, slotPeer.rttMs * 0.0005));
        }
      } else {
        p.netLatencySec = 0;
      }
    }
    if (global.MT_Renderer && typeof global.MT_Renderer.syncRoster === 'function') {
      global.MT_Renderer.syncRoster(matchState.players);
    }
  }

  function mapCallTextToAudioType(text) {
    const t = String(text || '').toUpperCase();
    if (t.includes('FAULT')) return 'fault';
    if (t.includes('OUT')) return 'out';
    if (t.includes('DEUCE')) return 'deuce';
    if (t.includes('ADVANTAGE')) return 'advantage';
    if (t.includes('MATCH')) return 'match';
    if (t.includes('GAME') || t.includes('SET')) return 'game';
    if (t.includes('SMASH')) return 'smash';
    if (t.includes('ACE') || t.includes('NICE')) return 'ace';
    return 'point';
  }

  function dispatchEngineEvents(events, mySlot) {
    const audio = global.MT_Audio;
    const ui = global.MT_UI;
    const inp = global.MT_Input;
    if (!Array.isArray(events) || events.length === 0) return;

    for (const ev of events) {
      if (!ev) continue;

      if (ev.type === 'hit') {
        if (audio && typeof audio.playHit === 'function') audio.playHit(ev.shot, ev.charge, ev.smash);
        if (inp && mySlot >= 0 && ev.slot === mySlot) {
          if (ev.smash) {
            inp.pulseRumble(0.95, 0.85, 180);
          } else if ((ev.charge || 0) >= 0.65) {
            inp.pulseRumble(0.45, 0.65, 100);
          } else {
            inp.pulseRumble(0.22, 0.38, 65);
          }
        }
      } else if (ev.type === 'bounce') {
        if (audio && typeof audio.playBounce === 'function') audio.playBounce(ev.surface);
      } else if (ev.type === 'net') {
        if (audio && typeof audio.playNet === 'function') audio.playNet();
      } else if (ev.type === 'out') {
        if (audio && typeof audio.playCall === 'function') audio.playCall('out');
      } else if (ev.type === 'dive') {
        if (audio && typeof audio.playDive === 'function') audio.playDive();
      } else if (ev.type === 'toss') {
        if (audio && typeof audio.playToss === 'function') audio.playToss();
      } else if (ev.type === 'charge_ready') {
        if (mySlot >= 0 && ev.slot === mySlot && audio && typeof audio.playChargePop === 'function') {
          audio.playChargePop();
        }
      } else if (ev.type === 'call') {
        if (!ev.isPower) {
          if (audio && typeof audio.playCall === 'function') audio.playCall(mapCallTextToAudioType(ev.text));
          if (ev.text && ui && MAJOR_CALL_RE.test(String(ev.text).trim())) {
            ui.triggerCallout(ev.text, ev.subtext || '');
          }
        }
      } else if (ev.type === 'power_ready') {
        if (mySlot >= 0 && (ev.slot === undefined || ev.slot === mySlot)) {
          if (audio && typeof audio.playPowerReady === 'function') audio.playPowerReady();
          if (inp) inp.pulseRumble(0.4, 0.7, 160);
        }
      } else if (ev.type === 'power_shot') {
        if (audio && typeof audio.playPowerShot === 'function') audio.playPowerShot(ev.powerKind || ev.kind || ev.powerId);
        if (inp && mySlot >= 0) {
          if (ev.slot === undefined || ev.slot === mySlot) {
            inp.pulseRumble(1.0, 0.9, 280);
          } else {
            inp.pulseRumble(0.5, 0.4, 150);
          }
        }
      } else if (ev.type === 'hazard_spawn') {
        if (audio && typeof audio.playHazardSpawn === 'function') audio.playHazardSpawn(ev.kind);
        if (inp && mySlot >= 0) inp.pulseRumble(0.55, 0.45, 130);
      } else if (ev.type === 'power_point_replay') {
        if (!replayState || !replayState.active) {
          const orderedLast60Frames = getOrderedReplayFrames(60);
          if (orderedLast60Frames.length > 0) {
            replayState = {
              active: true,
              frames: orderedLast60Frames,
              cursor: 0,
              speed: 0.36,
              durationLeft: 2.15,
              totalDuration: 2.15,
              impactX: ev.impactX,
              impactY: ev.impactY,
              impactZ: ev.impactZ,
              powerKind: ev.powerKind,
              team: ev.team,
            };
            if (audio && typeof audio.playReplayWhoosh === 'function') audio.playReplayWhoosh();
            if (ui && typeof ui.setReplayMode === 'function') {
              ui.setReplayMode(true);
            }
          }
        }
      } else if (ev.type === 'defensive_save') {
        if (audio && typeof audio.playDefensiveSave === 'function') audio.playDefensiveSave();
        if (inp && mySlot >= 0 && (ev.slot === undefined || ev.slot === mySlot)) {
          inp.pulseRumble(0.7, 0.7, 180);
        }
      } else if (ev.type === 'rally') {
        const count = Number(ev.count) || 0;
        if (count === 5 || count === 10 || count === 15 || count === 20 || (count > 20 && count % 5 === 0)) {
          if (audio && typeof audio.playRallyMilestone === 'function') audio.playRallyMilestone(count);
        }
      }
    }
  }

  function handleMatchEvents(events, mySlot) {
    if (!Array.isArray(events) || events.length === 0) return;

    if (global.MT_Renderer && typeof global.MT_Renderer.handleEvents === 'function') {
      global.MT_Renderer.handleEvents(events);
    }

    dispatchEngineEvents(events, mySlot);
  }

  function collectHostInputs(now, localState, mySlot) {
    const inputs = [neutralInput(), neutralInput(), neutralInput(), neutralInput()];
    const localFlip = getEffectiveCameraFlip();
    inputs[0] = invertStickIfNeeded(localState, localFlip && mySlot === 0);

    for (let s = 1; s <= 3; s++) {
      const rem = remoteInputs[s];
      const latch = remotePressLatch[s] & 0x3fff;
      remotePressLatch[s] = 0;
      if (!rem || (now - remoteInputAt[s] > REMOTE_INPUT_STALE_MS)) {
        inputs[s] = latch ? { buttons: latch, stickX: 0, stickY: 0 } : neutralInput();
        continue;
      }
      const wantsTeamBFlip = Boolean(rem.buttons & CAMERA_FLIP_WIRE_BIT) && isTeamBSlot(s);
      const inverted = invertStickIfNeeded(rem, wantsTeamBFlip);
      inverted.buttons |= latch;
      inputs[s] = inverted;
    }
    return inputs;
  }

  function syncRemoteLatencies(room) {
    if (!matchState || !room || !Array.isArray(room.slots)) return;
    for (let s = 1; s <= 3; s++) {
      const p = matchState.players[s];
      const peer = room.slots[s];
      if (!p) continue;
      if (peer && p.isHuman) {
        const rtt = typeof peer.rttMs === 'number' ? peer.rttMs : 70;
        p.netLatencySec = Math.min(0.15, Math.max(0.025, rtt * 0.0005));
      } else {
        p.netLatencySec = 0;
      }
    }
  }

  function startMainLoop() {
    if (rafId !== null) return;
    lastFrameAt = performance.now();

    const frame = (now) => {
      const inp = global.MT_Input;
      const net = global.MT_Netplay;
      const ui = global.MT_UI;
      const engine = global.MT_Engine;
      const renderer = global.MT_Renderer;

      const rawDt = (now - lastFrameAt) / 1000;
      lastFrameAt = now;
      const clampedDt = Math.max(0, Math.min(0.05, rawDt));

      const pausedForModal = ui ? ui.isAnyModalOrChatOpen() : false;
      if (inp) inp.setPaused(pausedForModal);

      const isPlaying = Boolean(matchState && currentRoom && currentRoom.status === 'playing');
      if (isPlaying && engine && inp) {
        const amHost = net ? net.isHost() : true;
        const mySlot = getMySlot();
        const localInput = inp.getState();

        if (amHost) {
          if (isStateActive(localInput) && ui) ui.pulseSlotLed(0);
          syncRemoteLatencies(currentRoom);

          accumulator += clampedDt;
          let steps = 0;
          let shouldFlushSnap = false;
          while (accumulator >= FIXED_DT && steps < 4) {
            const prevPhase = matchState.phase;
            const inputsBySlot = collectHostInputs(now, localInput, mySlot);
            engine.step(matchState, inputsBySlot, FIXED_DT);
            if (prevPhase !== matchState.phase) {
              shouldFlushSnap = true;
            }
            if (prevPhase === 'serve_ready' && matchState.phase === 'serve_toss' && global.MT_Audio && typeof global.MT_Audio.playToss === 'function') {
              global.MT_Audio.playToss();
            }
            if (matchState.phase === 'rally' && !(replayState && replayState.active)) {
              pushReplayFrame(matchState);
            } else if (matchState.phase === 'serve_ready' && replayCount > 0) {
              resetReplayBuffer();
            }
            if (Array.isArray(matchState.events) && matchState.events.length > 0) {
              handleMatchEvents(matchState.events, mySlot);
              for (let ei = 0; ei < matchState.events.length; ei++) {
                const evItem = matchState.events[ei];
                pendingSnapEvents.push(evItem);
                if (evItem && CRITICAL_SNAP_EVENTS.has(evItem.type)) {
                  shouldFlushSnap = true;
                }
              }
              if (pendingSnapEvents.length > 16) {
                pendingSnapEvents = pendingSnapEvents.slice(-16);
              }
            }
            accumulator -= FIXED_DT;
            steps += 1;
          }

          if (net && net.hasOtherHumans() && (shouldFlushSnap || now - lastSnapshotSentAt >= SNAPSHOT_INTERVAL_MS)) {
            if (typeof engine.serializeSnapshot === 'function') {
              net.sendSnapshot(engine.serializeSnapshot(matchState, {
                events: pendingSnapEvents,
                ackSeqs: remoteInputSeq,
              }));
              pendingSnapEvents = [];
              lastSnapshotSentAt = now;
            }
          } else if (!net || !net.hasOtherHumans()) {
            pendingSnapEvents = [];
          }
        } else {
          if (mySlot >= 1 && mySlot <= 3) {
            const wireButtons = (localInput.buttons & 0x3fff) |
              ((settings.cameraFlip && isTeamBSlot(mySlot)) ? CAMERA_FLIP_WIRE_BIT : 0);
            const wireState = {
              buttons: wireButtons,
              stickX: localInput.stickX,
              stickY: localInput.stickY,
            };
            if (!statesEqual(wireState, lastGuestSentState) || now - lastGuestSentAt >= INPUT_KEEPALIVE_MS) {
              const sentSeq = net.sendLocalInput(wireState);
              if (typeof sentSeq === 'number') {
                lastGuestSentSeq = sentSeq;
              }
              lastGuestSentState = wireState;
              lastGuestSentAt = now;
            }
            if (isStateActive(localInput) && ui) ui.pulseSlotLed(mySlot);
          }

          accumulator += clampedDt;
          let steps = 0;
          while (accumulator >= FIXED_DT && steps < 4) {
            const prevPhase = matchState.phase;
            const predInputs = [neutralInput(), neutralInput(), neutralInput(), neutralInput()];
            if (mySlot >= 1 && mySlot <= 3) {
              const shouldFlip = Boolean(settings.cameraFlip) && isTeamBSlot(mySlot);
              const inv = invertStickIfNeeded(localInput, shouldFlip);
              predInputs[mySlot] = inv;
              const normPred = engine.normalizeInput ? engine.normalizeInput(inv) : { stickX: 0, stickY: 0 };
              const meP = matchState.players && matchState.players[mySlot];
              guestPendingInputs.push({
                seq: lastGuestSentSeq,
                sx: normPred.stickX,
                sy: normPred.stickY,
                holding: Boolean(meP && (meP.holdingShot || (inv.buttons & 0x0403))),
                dt: FIXED_DT,
              });
              if (guestPendingInputs.length > 36) {
                guestPendingInputs.shift();
              }
            }
            engine.step(matchState, predInputs, FIXED_DT, { guestPredict: true, localSlot: mySlot });
            if (prevPhase === 'serve_ready' && matchState.phase === 'serve_toss' && global.MT_Audio && typeof global.MT_Audio.playToss === 'function') {
              global.MT_Audio.playToss();
            }
            if (matchState.phase === 'rally' && !(replayState && replayState.active)) {
              pushReplayFrame(matchState);
            } else if (matchState.phase === 'serve_ready' && replayCount > 0) {
              resetReplayBuffer();
            }
            accumulator -= FIXED_DT;
            steps += 1;
          }
        }

        let renderedReplay = false;
        if (replayState && replayState.active) {
          if (matchState.phase === 'serve_ready') {
            endReplay();
          } else {
            replayState.durationLeft -= clampedDt;
            if (replayState.durationLeft <= 0) {
              endReplay();
            } else {
              const maxIdx = Math.max(0, replayState.frames.length - 1);
              const advanceSpeed = Math.max(replayState.speed, maxIdx / (1.80 * 60));
              replayState.cursor = Math.min(maxIdx, replayState.cursor + advanceSpeed * (clampedDt * 60));
              const recFrame = replayState.frames[Math.min(maxIdx, Math.floor(replayState.cursor))];
              const totalDur = replayState.totalDuration || 2.15;
              const progress = Math.max(0, Math.min(1, 1 - (replayState.durationLeft / totalDur)));
              if (recFrame && renderer) {
                if (typeof renderer.setReplayCamera === 'function' && recFrame.ball) {
                  renderer.setReplayCamera({
                    active: true,
                    focusX: recFrame.ball.x,
                    focusY: recFrame.ball.y,
                    focusZ: recFrame.ball.z,
                    progress,
                  });
                }
                if (typeof renderer.render === 'function') {
                  renderer.render(recFrame, clampedDt * replayState.speed);
                }
                renderedReplay = true;
              }
            }
          }
        }

        if (!renderedReplay && renderer && typeof renderer.render === 'function') {
          renderer.render(matchState, clampedDt);
        }
        if (ui) {
          ui.updateScoreboard(matchState, currentRoom, mySlot);
        }
      } else if (replayState && replayState.active) {
        endReplay();
      }

      rafId = global.requestAnimationFrame(frame);
    };

    rafId = global.requestAnimationFrame(frame);
  }

  function bindGlobalShortcuts() {
    global.addEventListener('keydown', (e) => {
      const ui = global.MT_UI;
      if (!ui) return;

      const active = document.activeElement;
      const inInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable);

      if (e.key === 'Escape') {
        ui.closeHudChat();
        return;
      }

      if ((e.key === 't' || e.key === 'T') && !inInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const hudVisible = !document.getElementById('game-hud')?.classList.contains('hidden');
        const anyModal = Array.from(document.querySelectorAll('dialog.mt-dialog')).some((d) => d.open);
        if (hudVisible && !anyModal) {
          e.preventDefault();
          ui.openHudChat();
        }
      }
    });

    const onResize = () => {
      if (rendererInitialized && global.MT_Renderer && typeof global.MT_Renderer.resize === 'function') {
        global.MT_Renderer.resize();
      }
    };
    global.addEventListener('resize', onResize);
    global.addEventListener('orientationchange', () => setTimeout(onResize, 120));

    const firstGesture = () => {
      unlockAudio();
      global.removeEventListener('pointerdown', firstGesture, true);
      global.removeEventListener('keydown', firstGesture, true);
    };
    global.addEventListener('pointerdown', firstGesture, true);
    global.addEventListener('keydown', firstGesture, true);
  }

  function copyInviteLink() {
    const ui = global.MT_UI;
    if (!currentRoom || !currentRoom.code) return;
    const url = new URL(global.location.href);
    url.searchParams.set('room', currentRoom.code);
    const link = url.toString();

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link)
        .then(() => ui.showToast(`Convite copiado! Sala ${currentRoom.code}`, 'success'))
        .catch(() => ui.showToast(`Compartilhe o código: ${currentRoom.code}`, 'info'));
    } else {
      ui.showToast(`Compartilhe o código: ${currentRoom.code}`, 'info');
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function boot() {
    const ui = global.MT_UI;
    const net = global.MT_Netplay;
    const inp = global.MT_Input;
    const data = global.MT_Data;

    if (data) {
      if (data.CHARACTERS) ui.setCharacters(data.CHARACTERS);
      if (data.COURTS) ui.setCourts(data.COURTS);
    }

    ui.setProfileForm(profile.name, profile.character);
    ui.setSettingsValues(settings);

    ui.init({
      onCreateRoom() {
        activeMatchId = null;
        prevStatus = 'lobby';
        stopClientMatch();
        net.createRoom({
          name: profile.name,
          character: profile.character,
          isPublic: false,
          mode: 'doubles',
          court: DEFAULT_COURT,
          preset: 'short',
          difficulty: 'normal',
        });
      },
      onJoinRoom(code, opts) {
        activeMatchId = null;
        prevStatus = 'lobby';
        stopClientMatch();
        net.joinRoom(code, {
          name: profile.name,
          character: profile.character,
          spectate: Boolean(opts && opts.spectate),
        });
      },
      onClaimSlot(slot) {
        net.claimSlot(slot);
      },
      onToggleSpectate(wantSpectate) {
        if (wantSpectate) {
          net.claimSlot(-1);
        } else {
          const slots = (currentRoom && currentRoom.slots) || [];
          const maxSlots = currentRoom && currentRoom.mode === 'singles' ? 2 : 4;
          let freeIdx = -1;
          for (let i = 1; i < maxSlots; i++) {
            if (!slots[i]) { freeIdx = i; break; }
          }
          if (freeIdx >= 1) {
            net.claimSlot(freeIdx);
          } else {
            ui.showToast('Todos os slots disponíveis estão ocupados no momento.', 'warn');
            const chk = document.getElementById('chk-spectate');
            if (chk) chk.checked = true;
          }
        }
      },
      onToggleReady() {
        if (!currentRoom) return;
        const myId = net.getPeerId();
        const me = (currentRoom.slots || []).find((p) => p && p.id === myId);
        if (me) net.toggleReady(!me.ready);
      },
      onUpdateProfile(patch) {
        Object.assign(profile, patch);
        saveJson(PROFILE_KEY, profile);
        net.updateProfile(patch);
      },
      onUpdateSettings(patch) {
        net.updateSettings(patch);
      },
      onStartMatch() {
        if (!net.isHost() || !currentRoom) return;
        if (currentRoom.allReady === false) {
          const missing = Array.isArray(currentRoom.unreadyNames) && currentRoom.unreadyNames.length > 0
            ? `: ${currentRoom.unreadyNames.join(', ')}`
            : '!';
          ui.showToast(`Aguardando todos os jogadores marcarem Pronto${missing}`, 'warn');
          return;
        }
        // Wait for server match_started / room_state confirmation so Host & Guests enter in lockstep
        net.startMatch();
      },
      onReturnToCourt() {
        if (!currentRoom || currentRoom.status !== 'playing') return;
        unlockAudio();
        enterMatchIfNeeded(currentRoom, currentRoom.matchId, false);
        ui.showStageMode('active');
        ui.showLobby(false);
        applyPerspectiveToRenderer();
        if (global.MT_Renderer && typeof global.MT_Renderer.resize === 'function') {
          global.MT_Renderer.resize();
        }
      },
      onLeaveToLobby() {
        ui.showLobby(true);
      },
      onSendChat(text) {
        net.sendChat(text);
      },
      onKickPeer(targetId) {
        net.kickPeer(targetId);
      },
      onCopyInvite: copyInviteLink,
      onToggleFullscreen: toggleFullscreen,
      onToggleTouchControls(enabled) {
        settings.forceTouch = Boolean(enabled);
        saveJson(SETTINGS_KEY, settings);
        ui.setForceTouch(settings.forceTouch);
      },
      onSetCameraFlip(enabled) {
        settings.cameraFlip = Boolean(enabled);
        saveJson(SETTINGS_KEY, settings);
        ui.setCameraFlipUi(settings.cameraFlip);
        applyPerspectiveToRenderer();
      },
      onToggleCameraFlip() {
        const mySlot = getMySlot();
        if (isTeamBSlot(mySlot)) {
          settings.cameraFlip = !settings.cameraFlip;
          saveJson(SETTINGS_KEY, settings);
          ui.setCameraFlipUi(settings.cameraFlip);
          ui.showToast(
            settings.cameraFlip ? 'Câmera do seu lado (Time B embaixo)' : 'Câmera clássica (Time A embaixo)',
            'info'
          );
        } else {
          spectatorCameraFlip = !spectatorCameraFlip;
          ui.showToast(
            spectatorCameraFlip ? 'Câmera invertida (Visão Time B)' : 'Câmera padrão (Visão Time A)',
            'info'
          );
        }
        applyPerspectiveToRenderer();
      },
      onRefreshLobbies() {
        net.fetchLobbies()
          .then((list) => ui.renderLobbies(list))
          .catch(() => ui.renderLobbies([]));
      },
      onControlChange(kind, val) {
        if (!inp) return;
        if (kind === 'preset') inp.setPreset(val);
        else if (kind === 'sensitivity') inp.setSensitivity(val);
        else if (kind === 'deadzone') inp.setDeadzone(val);
        else if (kind === 'rumble') inp.setRumbleEnabled(val);
        else if (kind === 'testRumble') {
          inp.pulseRumble(1.0, 0.7, 350);
          ui.showToast('Pulso de vibração enviado ao controle!', 'ps4');
        } else if (kind === 'reset') {
          inp.resetDefaults();
          ui.showToast('Controles restaurados para o padrão.', 'info');
        }
        ui.renderBindingsTable(inp.getBindings());
        ui.updatePadInfo(inp.getPadInfo());
      },
      onStartCaptureKey(actionId, done) {
        inp?.startCaptureKey(actionId, () => {
          if (done) done();
          ui.renderBindingsTable(inp.getBindings());
        });
      },
      onStartCapturePad(actionId, done) {
        inp?.startCapturePad(actionId, () => {
          if (done) done();
          ui.renderBindingsTable(inp.getBindings());
        });
      },
      onCancelCapture() {
        inp?.cancelCapture();
      },
      onRemoveKeyBinding(actionId, code) {
        inp?.removeKeyBinding(actionId, code);
        ui.renderBindingsTable(inp.getBindings());
      },
      onRemovePadBinding(actionId, btnIdx) {
        inp?.removePadBinding(actionId, btnIdx);
        ui.renderBindingsTable(inp.getBindings());
      },
      onHostAction(action, value) {
        if (action === 'volume') {
          settings.volume = Number(value);
          saveJson(SETTINGS_KEY, settings);
          unlockAudio();
        } else if (action === 'reset') {
          if (net.isHost() && currentRoom) {
            if (currentRoom.status === 'playing') {
              net.restartMatch();
              ui.showToast('Reiniciando partida na quadra...', 'success');
            } else if (currentRoom.allReady === false) {
              ui.showToast('Aguardando todos os jogadores marcarem Pronto!', 'warn');
            } else {
              net.startMatch();
            }
          }
        } else if (action === 'end') {
          net.endMatch();
          activeMatchId = null;
          stopClientMatch();
          ui.showLobby(true);
        }
      },
    });

    ui.setupTouchControls((partial) => {
      inp?.setTouchState(partial);
    });

    net.fetchConfig()
      .then((cfg) => {
        if (cfg && cfg.characters && !(data && data.CHARACTERS)) {
          ui.setCharacters(cfg.characters);
        }
      })
      .catch(() => {});

    if (inp) {
      inp.init({
        onDeviceChange(info) {
          ui.updatePadInfo(info);
          if (prevPadConnected !== null && prevPadConnected !== info.connected) {
            if (info.connected) {
              ui.showToast(
                info.isPS4 ? `DualShock 4 conectado: ${info.name}` : `Controle conectado: ${info.name}`,
                'ps4'
              );
            } else {
              ui.showToast('Controle desconectado — usando teclado/touch.', 'warn');
            }
          }
          prevPadConnected = info.connected;
          net.updateProfile({
            hasGamepad: Boolean(info.connected),
            gamepadName: info.name || '',
          });
        },
        onLiveDiagnostic(diag) {
          ui.updateLiveDiagnostic(diag);
        },
      });
      ui.updatePadInfo(inp.getPadInfo());
      ui.renderBindingsTable(inp.getBindings());
    }

    net.init({
      onConnect() {
        ui.setConnectionStatus(true, 'Conectado');
        const padInfo = inp ? inp.getPadInfo() : { connected: false, name: '' };

        if (!initialJoinAttempted) {
          initialJoinAttempted = true;
          if (pendingRoomFromUrl) {
            net.joinRoom(pendingRoomFromUrl.trim().toUpperCase(), {
              name: profile.name,
              character: profile.character,
            });
          } else {
            net.createRoom({
              name: profile.name,
              character: profile.character,
              isPublic: false,
              mode: 'doubles',
              court: DEFAULT_COURT,
              preset: 'short',
              difficulty: 'normal',
            });
          }
        }

        if (padInfo.connected) {
          net.updateProfile({ hasGamepad: true, gamepadName: padInfo.name || '' });
        }
      },
      onDisconnect() {
        ui.setConnectionStatus(false, 'Reconectando...');
      },
      onMatchStarted(room, matchId, lateJoin) {
        if (room) {
          currentRoom = room;
          setRoomQueryParam(room.code);
          ui.renderRoom(room, net.getPeerId());
        }
        prevStatus = 'playing';
        enterMatchIfNeeded(room || currentRoom, matchId, true);
        if (lateJoin) {
          ui.showToast('Você entrou na partida em andamento!', 'info');
        }
      },
      onSyncRequested() {
        if (
          net.isHost() &&
          matchState &&
          currentRoom &&
          currentRoom.status === 'playing' &&
          global.MT_Engine &&
          typeof global.MT_Engine.serializeSnapshot === 'function'
        ) {
          net.sendSnapshotImmediate(global.MT_Engine.serializeSnapshot(matchState));
        }
      },
      onRoomState(room) {
        const previousStatus = prevStatus;
        currentRoom = room;
        prevStatus = room ? room.status : 'lobby';

        if (!room) {
          activeMatchId = null;
          stopClientMatch();
          ui.renderRoom(null, net.getPeerId());
          ui.showLobby(true);
          return;
        }

        pendingRoomFromUrl = null;
        setRoomQueryParam(room.code);
        ui.renderRoom(room, net.getPeerId());

        if (room.status === 'playing') {
          enterMatchIfNeeded(room, room.matchId, false);
        } else if (previousStatus === 'playing' && room.status === 'lobby') {
          stopClientMatch();
          activeMatchId = null;
          ui.showLobby(true);
          ui.showToast('Partida encerrada — de volta ao Lobby.', 'info');
        }
      },
      onSnapshot(snap) {
        if (!snap || net.isHost()) return;
        const engine = global.MT_Engine;
        if (!engine || !currentRoom || currentRoom.status !== 'playing') return;

        if (!matchState) {
          enterMatchIfNeeded(currentRoom, currentRoom.matchId, false);
        }
        if (!matchState) return;

        if (typeof snap.t === 'number' && snap.t <= lastProcessedSnapTick) {
          return;
        }
        if (typeof snap.t === 'number') {
          lastProcessedSnapTick = snap.t;
        }

        const mySlot = getMySlot();
        if (Array.isArray(snap.ak) && mySlot >= 1 && mySlot <= 3) {
          const ackSeq = snap.ak[mySlot];
          if (typeof ackSeq === 'number' && ackSeq > 0) {
            guestPendingInputs = guestPendingInputs.filter((item) => isNewerSeq16(item.seq, ackSeq));
          }
        }
        if (typeof engine.applySnapshot === 'function') {
          engine.applySnapshot(matchState, snap, mySlot, {
            rttMs: net.getRttMs(),
            pendingInputs: guestPendingInputs,
          });
        }

        const snapEvents = Array.isArray(snap.ev) && snap.ev.length > 0
          ? snap.ev
          : (Array.isArray(matchState.events) ? matchState.events : []);
        if (snapEvents.length > 0) {
          handleMatchEvents(snapEvents, mySlot);
        }
      },
      onChat(msg) {
        ui.appendChat(msg, false);
      },
      onRemoteInput(slot, decoded) {
        if (net.isHost() && slot >= 1 && slot <= 3) {
          remoteInputs[slot] = decoded;
          remoteInputAt[slot] = performance.now();
          if (typeof decoded.seq === 'number') {
            remoteInputSeq[slot] = decoded.seq;
          }
          remotePressLatch[slot] |= (decoded.buttons & 0x3fff);
          if (isStateActive(decoded)) ui.pulseSlotLed(slot);
        }
      },
      onPeerLeft(peerId, slot) {
        if (net.isHost() && slot >= 1 && slot <= 3) {
          remoteInputs[slot] = null;
          remoteInputAt[slot] = 0;
          remoteInputSeq[slot] = 0;
          remotePressLatch[slot] = 0;
        }
      },
      onError(err) {
        const msg = err?.message || 'Erro de comunicação';
        ui.showToast(msg, 'error');
        if (err && err.code === 'ROOM_NOT_FOUND' && (pendingRoomFromUrl || !currentRoom)) {
          pendingRoomFromUrl = null;
          setRoomQueryParam(null);
          net.createRoom({
            name: profile.name,
            character: profile.character,
            isPublic: false,
            mode: 'doubles',
            court: DEFAULT_COURT,
            preset: 'short',
            difficulty: 'normal',
          });
        }
      },
      onKicked(reason) {
        activeMatchId = null;
        stopClientMatch();
        ui.showLobby(true);
        ui.showToast(reason || 'Você foi removido da sala.', 'error');
        setRoomQueryParam(null);
        net.createRoom({
          name: profile.name,
          character: profile.character,
          isPublic: false,
          mode: 'doubles',
          court: DEFAULT_COURT,
          preset: 'short',
          difficulty: 'normal',
        });
      },
    });

    bindGlobalShortcuts();
    startMainLoop();
    net.connect();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
