(function (root) {
  'use strict';

  var Data = (typeof root !== 'undefined' && root.MT_Data)
    ? root.MT_Data
    : (typeof require === 'function' ? require('./data') : null);

  var Codec = (typeof root !== 'undefined' && root.MT_InputCodec)
    ? root.MT_InputCodec
    : (typeof require === 'function' ? require('../input-codec') : null);

  if (!Data) {
    throw new Error('MT_Engine requires MT_Data (public/js/game/data.js)');
  }

  var BTN = (Codec && Codec.BTN) ? Codec.BTN : {
    A: 1 << 0,
    B: 1 << 1,
    START: 1 << 2,
    DUP: 1 << 3,
    DDOWN: 1 << 4,
    DLEFT: 1 << 5,
    DRIGHT: 1 << 6,
    L: 1 << 7,
    R: 1 << 8,
    Z: 1 << 9,
    CUP: 1 << 10,
    CDOWN: 1 << 11,
    CLEFT: 1 << 12,
    CRIGHT: 1 << 13,
  };

  var FIXED_DT = 1 / 60;
  var GRAVITY = 15.8;
  var TOSS_GRAVITY = 7.4;
  var TOSS_VY = 5.5;
  var SERVE_GAUGE_DUR = 0.85;
  var CHARGE_FILL_DUR = 0.78;
  var CHARGE_READY_THRESHOLD = 0.72;
  var DIMS = Data.COURT_DIMS;
  var BALL_R = DIMS.ballRadius;
  var SERVER_Z_DIST = DIMS.halfL + 0.30;

  var HAZARD_KINDS = ['crater', 'ice', 'mud', 'fire', 'poison'];
  var HAZARD_CODES = {
    crater: 0,
    ice: 1,
    mud: 2,
    fire: 3,
    poison: 4,
  };
  var HAZARD_COLORS = {
    crater: '#facc15',
    ice: '#06b6d4',
    mud: '#22c55e',
    fire: '#a855f7',
    poison: '#ef4444',
  };
  var HAZARD_MAX_TTLS = {
    crater: 7.5,
    ice: 8.2,
    mud: 7.5,
    fire: 8.0,
    poison: 8.5,
  };

  var DEFAULT_CHARS = ['sniper', 'peste', 'kalsa', 'bota'];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function r2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function resolveCharId(id, fallbackIdx) {
    if (id && Data.CHARACTERS[id]) return id;
    return DEFAULT_CHARS[fallbackIdx % DEFAULT_CHARS.length];
  }

  function resolveCourtId(id) {
    return (id && Data.COURTS[id]) ? id : 'shopping';
  }

  function resolvePresetId(id) {
    return (id && Data.MATCH_PRESETS[id]) ? id : 'standard';
  }

  function createPlayer(slot, cfg, active) {
    var team = slot % 2; // Slots 0,2 -> Team A (0, +Z); Slots 1,3 -> Team B (1, -Z)
    var charId = resolveCharId(cfg && cfg.character, slot);
    var charData = Data.CHARACTERS[charId];
    var isHuman = cfg && typeof cfg.isHuman === 'boolean' ? cfg.isHuman : false;
    var defaultName = isHuman ? ('P' + (slot + 1)) : ('CPU ' + charData.name);

    return {
      slot: slot,
      name: (cfg && cfg.name) ? String(cfg.name) : defaultName,
      character: charId,
      isHuman: isHuman,
      team: team,
      active: Boolean(active),
      x: 0,
      z: team === 0 ? 11.3 : -11.3,
      vx: 0,
      vz: 0,
      facing: team === 0 ? Math.PI : 0,
      charge: 0,
      holdingShot: false,
      chargeType: 'topspin',
      swingT: 0,
      swingType: 'topspin',
      swingCooldown: 0,
      swingBufferT: 0,
      bufferedShot: null,
      bufferedCharge: 0,
      diveT: 0,
      diveCooldown: 0,
      power: 25,
      status: null,
      statusT: 0,
      pendingStatus: null,
      pendingStatusT: 0,
      knockbackVx: 0,
      knockbackVz: 0,
      anim: 'idle',
      prevButtons: 0,
      holdShotTime: 0,
      lastTapShot: null,
      lastTapTimer: 0,
      netLatencySec: 0,
      renderOffX: 0,
      renderOffZ: 0,
      ai: {
        serveWait: 0.65,
        shotChoice: 'topspin',
        aimX: 0,
        aimY: 0,
        thinkT: 0,
        reactT: 0,
        lastSeenHitSlot: -1,
        lastSeenReturnCount: -1,
        predX: 0,
        predZ: team === 0 ? 10.6 : -10.6,
      },
    };
  }

  function getServeContext(state) {
    var server = state.players[state.serverSlot] || state.players[0];
    var team = server.team;
    var teamSign = team === 0 ? 1 : -1;
    var totalPts = state.score.points[0] + state.score.points[1];
    var isDeuce = (totalPts % 2) === 0;
    var sideSign = teamSign * (isDeuce ? 1 : -1);
    return {
      server: server,
      team: team,
      teamSign: teamSign,
      isDeuce: isDeuce,
      sideSign: sideSign,
      targetSideSign: -sideSign,
    };
  }

  function clearBallPowerState(ball) {
    ball.flightT = 0;
    ball.flightDur = 1;
    ball.flightProgress = 0;
    ball.vanishAlpha = 1;
    ball.powerId = null;
    ball.powerKind = null;
    ball.powerColor = null;
    ball.impactEffect = null;
    ball.impactFollowup = null;
    ball.impactPower = 0;
    ball.impactDuration = 0;
    ball.hazardKind = null;
    ball.hazardRadius = 0;
    ball.hazardDur = 0;
    ball.scurveFlipped = false;
    ball.vanishStage = 0;
  }

  function positionPlayersForServe(state) {
    var ctx = getServeContext(state);
    var serverSlot = ctx.server.slot;
    var serverTeam = ctx.team;
    var teamSign = ctx.teamSign;
    var sideSign = ctx.sideSign;

    var oppSlots = state.mode === 'doubles' ? [1 - serverTeam, 3 - serverTeam] : [1 - serverTeam];
    var receiverSlot = oppSlots[0];
    if (state.mode === 'doubles') {
      receiverSlot = ctx.isDeuce ? oppSlots[0] : oppSlots[1];
    }

    for (var i = 0; i < 4; i++) {
      var p = state.players[i];
      p.vx = 0;
      p.vz = 0;
      p.charge = 0;
      p.holdingShot = false;
      p.swingT = 0;
      p.swingCooldown = 0;
      p.swingBufferT = 0;
      p.bufferedShot = null;
      p.bufferedCharge = 0;
      p.diveT = 0;
      p.diveCooldown = 0;
      p.status = null;
      p.statusT = 0;
      p.pendingStatus = null;
      p.pendingStatusT = 0;
      p.knockbackVx = 0;
      p.knockbackVz = 0;
      p.holdShotTime = 0;
      p.lastTapShot = null;
      p.lastTapTimer = 0;
      p.renderOffX = 0;
      p.renderOffZ = 0;
      p.anim = 'idle';
      p.facing = p.team === 0 ? Math.PI : 0;
      p.ai.serveWait = state.difficulty === 'hard' ? 0.45 : 0.65;

      if (!p.active) continue;

      if (i === serverSlot) {
        p.x = sideSign * 2.10;
        p.z = teamSign * SERVER_Z_DIST;
      } else if (p.team === serverTeam) {
        p.x = -sideSign * 2.45;
        p.z = teamSign * 4.10;
      } else if (i === receiverSlot) {
        p.x = -sideSign * 2.75;
        p.z = -teamSign * 12.85;
      } else {
        p.x = sideSign * 2.45;
        p.z = -teamSign * 5.90;
      }
    }

    state.phase = 'serve_ready';
    state.phaseTimer = 0;
    state.serveGauge = 0;
    state.serveTossTime = 0;
    state.starPoint = null;
    state.rallyCount = 0;
    state.hitstopT = 0;
    state.slowMoT = 0;
    state.lastPointWasPower = false;
    state.lastPowerOrigin = null;

    var srv = state.players[serverSlot];
    state.ball.x = srv.x + 0.32 * sideSign;
    state.ball.y = 1.05;
    state.ball.z = srv.z - 0.25 * teamSign;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.spinX = 0;
    state.ball.spinY = 0;
    state.ball.charge = 0;
    state.ball.shot = 'topspin';
    state.ball.bounces = 0;
    state.ball.speedKmh = 0;
    state.ball.targetX = -sideSign * 2.4;
    state.ball.targetZ = -teamSign * 4.8;
    state.ball.lastHitTeam = serverTeam;
    state.ball.lastHitSlot = serverSlot;
    state.ball.isServe = true;
    state.ball.serveTargetSide = -sideSign;
    state.ball.returnCount = 0;
    state.ball.hitNet = false;
    state.ball.renderOffX = 0;
    state.ball.renderOffY = 0;
    state.ball.renderOffZ = 0;
    if (Array.isArray(state.ballHistory)) state.ballHistory.length = 0;
    clearBallPowerState(state.ball);
  }

  function createMatchState(opts) {
    var cfg = opts || {};
    var mode = cfg.mode === 'doubles' ? 'doubles' : 'singles';
    var courtId = resolveCourtId(cfg.courtId);
    var presetId = resolvePresetId(cfg.presetId);
    var preset = Data.MATCH_PRESETS[presetId];
    var difficulty = cfg.difficulty === 'hard' ? 'hard' : 'normal';

    var playerCfgs = [null, null, null, null];
    if (Array.isArray(cfg.players)) {
      for (var i = 0; i < cfg.players.length; i++) {
        var entry = cfg.players[i];
        if (!entry) continue;
        var s = typeof entry.slot === 'number' ? entry.slot : i;
        if (s >= 0 && s < 4) playerCfgs[s] = entry;
      }
    }

    var players = [];
    for (var slot = 0; slot < 4; slot++) {
      var active = mode === 'doubles' ? true : (slot === 0 || slot === 1);
      players.push(createPlayer(slot, playerCfgs[slot], active));
    }

    var state = {
      mode: mode,
      courtId: courtId,
      presetId: presetId,
      difficulty: difficulty,
      players: players,
      ball: {
        x: 0,
        y: 1.05,
        z: SERVER_Z_DIST,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinY: 0,
        charge: 0,
        shot: 'topspin',
        bounces: 0,
        speedKmh: 0,
        targetX: 0,
        targetZ: 0,
        lastHitTeam: 0,
        lastHitSlot: 0,
        isServe: true,
        serveTargetSide: -1,
        returnCount: 0,
        hitNet: false,
        flightT: 0,
        flightDur: 1,
        flightProgress: 0,
        vanishAlpha: 1,
        powerId: null,
        powerKind: null,
        powerColor: null,
        impactEffect: null,
        impactFollowup: null,
        impactPower: 0,
        impactDuration: 0,
        hazardKind: null,
        hazardRadius: 0,
        hazardDur: 0,
        scurveFlipped: false,
        vanishStage: 0,
        renderOffX: 0,
        renderOffY: 0,
        renderOffZ: 0,
      },
      ballHistory: [],
      score: {
        points: [0, 0],
        games: [0, 0],
        sets: [0, 0],
        tiebreak: Boolean(preset.superTiebreak),
        winnerTeam: null,
      },
      phase: 'serve_ready',
      phaseTimer: 0,
      serverSlot: 0,
      faultCount: 0,
      serveGauge: 0,
      serveTossTime: 0,
      starPoint: null,
      rallyCount: 0,
      hitstopT: 0,
      slowMoT: 0,
      hazards: [],
      nextHazardId: 1,
      lastPointWasPower: false,
      lastPowerOrigin: null,
      tick: 0,
      events: [],
    };

    positionPlayersForServe(state);
    return state;
  }

  function normalizeInput(raw) {
    if (!raw) {
      return { buttons: 0, stickX: 0, stickY: 0 };
    }
    var buttons = (Number(raw.buttons) || 0) & 0xffff;
    var sx = Number(raw.stickX) || 0;
    var sy = Number(raw.stickY) || 0;

    if (!raw.normalized && (Math.abs(sx) > 1.0 || Math.abs(sy) > 1.0)) {
      sx = sx / 32767;
      sy = sy / 32767;
    }

    sx = clamp(sx, -1, 1);
    sy = clamp(sy, -1, 1);

    var mag = Math.hypot(sx, sy);
    if (mag > 1) {
      sx /= mag;
      sy /= mag;
      mag = 1;
    }
    if (mag < 0.05) {
      sx = 0;
      sy = 0;
    }

    if (raw.flippedCamera || raw.flipped) {
      sx = -sx;
      sy = -sy;
    }

    return { buttons: buttons, stickX: sx, stickY: sy };
  }

  function decodeShotFromButtons(buttons) {
    var hasA = (buttons & BTN.A) !== 0;
    var hasB = (buttons & BTN.B) !== 0;
    if (hasA && hasB) return 'flat';
    if ((buttons & BTN.CUP) !== 0) return 'lob';
    if ((buttons & (BTN.CDOWN | BTN.L)) !== 0) return 'drop';
    if (hasA) return 'topspin';
    if (hasB) return 'slice';
    return null;
  }

  function hasPowerButton(buttons) {
    return (buttons & BTN.R) !== 0;
  }

  function hasAnyShotButton(buttons) {
    return (buttons & (BTN.A | BTN.B | BTN.CUP | BTN.CDOWN | BTN.R | BTN.L)) !== 0;
  }

  function getActiveServerCycle(state) {
    return state.mode === 'doubles' ? [0, 1, 2, 3] : [0, 1];
  }

  function rotateServer(state) {
    var cycle = getActiveServerCycle(state);
    var idx = cycle.indexOf(state.serverSlot);
    state.serverSlot = cycle[(idx + 1) % cycle.length];
  }

  function formatScore(state) {
    var sc = state.score;
    var p0 = sc.points[0];
    var p1 = sc.points[1];
    var isTb = Boolean(sc.tiebreak);
    var teamAPts = '0';
    var teamBPts = '0';
    var isDeuce = false;

    if (isTb) {
      teamAPts = String(p0);
      teamBPts = String(p1);
      if (p0 >= 6 && p1 >= 6 && p0 === p1) isDeuce = true;
    } else if (p0 >= 3 && p1 >= 3) {
      if (p0 === p1) {
        teamAPts = '40';
        teamBPts = '40';
        isDeuce = true;
      } else if (p0 > p1) {
        teamAPts = 'AD';
        teamBPts = '40';
      } else {
        teamAPts = '40';
        teamBPts = 'AD';
      }
    } else {
      var map = ['0', '15', '30', '40'];
      teamAPts = map[clamp(p0, 0, 3)];
      teamBPts = map[clamp(p1, 0, 3)];
    }

    return {
      teamAPts: teamAPts,
      teamBPts: teamBPts,
      teamAGames: sc.games[0],
      teamBGames: sc.games[1],
      teamASets: sc.sets[0],
      teamBSets: sc.sets[1],
      isDeuce: isDeuce,
      isTiebreak: isTb,
      serverSlot: state.serverSlot,
    };
  }

  function awardPoint(state, winnerTeam, reasonCall, subtext) {
    if (state.phase === 'point_over' || state.phase === 'match_over') return;

    var sc = state.score;
    var preset = Data.MATCH_PRESETS[state.presetId];
    var teamLabel = winnerTeam === 0 ? 'Time A' : 'Time B';

    var isPowerPoint = Boolean(state.ball && state.ball.powerId && state.ball.lastHitTeam === winnerTeam);
    state.lastPointWasPower = isPowerPoint;
    if (isPowerPoint) {
      state.events.push({
        type: 'power_point_replay',
        team: winnerTeam,
        slot: state.ball.lastHitSlot,
        powerKind: state.ball.powerKind,
        impactX: r2(state.ball.x),
        impactY: r2(state.ball.y),
        impactZ: r2(state.ball.z),
      });
    }

    state.faultCount = 0;
    state.starPoint = null;
    state.hitstopT = 0;
    state.slowMoT = 0;
    sc.points[winnerTeam] += 1;

    var p0 = sc.points[0];
    var p1 = sc.points[1];
    var pw = sc.points[winnerTeam];
    var pl = sc.points[1 - winnerTeam];

    var wonGame = false;
    if (sc.tiebreak) {
      if (pw >= preset.tiebreakPoints && (pw - pl) >= 2) {
        wonGame = true;
      } else if ((p0 + p1) % 2 === 1) {
        rotateServer(state);
      }
    } else if (pw >= 4 && (pw - pl) >= 2) {
      wonGame = true;
    }

    if (reasonCall === 'DOUBLE FAULT!') {
      state.events.push({
        type: 'call',
        text: reasonCall,
        subtext: subtext || teamLabel,
        team: winnerTeam,
      });
    }

    if (!wonGame) {
      var fmt = formatScore(state);
      if (fmt.isDeuce) {
        state.events.push({
          type: 'call',
          text: 'DEUCE!',
          subtext: 'Iguais',
          team: winnerTeam,
        });
      }
      state.phase = 'point_over';
      state.phaseTimer = isPowerPoint ? 2.65 : 1.15;
      return;
    }

    state.hazards = [];

    if (preset.superTiebreak) {
      sc.games[winnerTeam] += 1;
      sc.sets[winnerTeam] += 1;
      sc.winnerTeam = winnerTeam;
      state.phase = 'match_over';
      state.phaseTimer = 0;
      state.events.push({
        type: 'call',
        text: 'GAME, SET & MATCH!',
        subtext: teamLabel + ' venceu o Super Tiebreak!',
        team: winnerTeam,
      });
      return;
    }

    sc.games[winnerTeam] += 1;
    sc.points = [0, 0];
    rotateServer(state);

    var gw = sc.games[winnerTeam];
    var gl = sc.games[1 - winnerTeam];
    var wonSet = false;

    if (sc.tiebreak) {
      wonSet = true;
      sc.tiebreak = false;
    } else if (preset.tiebreakAt !== null && gw === preset.tiebreakAt && gl === preset.tiebreakAt) {
      sc.tiebreak = true;
      state.events.push({
        type: 'call',
        text: 'TIEBREAK!',
        subtext: gw + ' - ' + gl,
        team: winnerTeam,
      });
    } else if (preset.gamesToWin <= 2) {
      if (gw >= preset.gamesToWin) wonSet = true;
    } else if (gw >= preset.gamesToWin && (gw - gl) >= 2) {
      wonSet = true;
    }

    if (wonSet) {
      sc.sets[winnerTeam] += 1;
      if (sc.sets[winnerTeam] >= preset.setsToWin) {
        sc.winnerTeam = winnerTeam;
        state.phase = 'match_over';
        state.phaseTimer = 0;
        state.events.push({
          type: 'call',
          text: 'GAME, SET & MATCH!',
          subtext: teamLabel + ' campeão!',
          team: winnerTeam,
        });
        return;
      }
      sc.games = [0, 0];
      state.events.push({
        type: 'call',
        text: 'SET!',
        subtext: teamLabel,
        team: winnerTeam,
      });
    } else if (!sc.tiebreak) {
      state.events.push({
        type: 'call',
        text: 'GAME!',
        subtext: teamLabel + ' (' + sc.games[0] + ' - ' + sc.games[1] + ')',
        team: winnerTeam,
      });
    }

    state.phase = 'point_over';
    state.phaseTimer = isPowerPoint ? 2.65 : 1.35;
  }

  function triggerServeFault(state) {
    var ctx = getServeContext(state);
    var serverTeam = ctx.team;
    state.faultCount += 1;
    if (state.faultCount >= 2) {
      state.faultCount = 0;
      awardPoint(state, 1 - serverTeam, 'DOUBLE FAULT!', 'Ponto do adversário');
    } else {
      state.events.push({
        type: 'call',
        text: 'FAULT!',
        subtext: '2º Saque',
        team: serverTeam,
      });
      state.phase = 'point_over';
      state.phaseTimer = 0.95;
    }
  }

  function addPlayerPower(state, player, amount) {
    var court = Data.COURTS[state.courtId];
    var mult = (court && court.physics && court.physics.powerChargeMult) ? court.physics.powerChargeMult : 1.0;
    var prev = player.power || 0;
    player.power = clamp(prev + amount * mult, 0, 100);
    if (prev < 100 && player.power >= 100) {
      state.events.push({ type: 'power_ready', slot: player.slot });
    }
  }

  function findNearestOpponent(state, player) {
    var best = null;
    var bestDist = Infinity;
    for (var i = 0; i < 4; i++) {
      var op = state.players[i];
      if (!op.active || op.team === player.team) continue;
      var d = Math.hypot(op.x - player.x, op.z - player.z);
      if (d < bestDist) {
        bestDist = d;
        best = op;
      }
    }
    return best;
  }

  function findOpenCorner(state, player) {
    var halfW = state.mode === 'doubles' ? DIMS.doublesHalfW : DIMS.singlesHalfW;
    var oppSign = player.team === 0 ? -1 : 1;
    var zCorner = oppSign * (DIMS.halfL - 0.85);
    var xLeft = -(halfW - 0.55);
    var xRight = halfW - 0.55;

    var minDistLeft = Infinity;
    var minDistRight = Infinity;
    for (var i = 0; i < 4; i++) {
      var op = state.players[i];
      if (!op.active || op.team === player.team) continue;
      minDistLeft = Math.min(minDistLeft, Math.hypot(op.x - xLeft, op.z - zCorner));
      minDistRight = Math.min(minDistRight, Math.hypot(op.x - xRight, op.z - zCorner));
    }

    return {
      x: minDistLeft >= minDistRight ? xLeft : xRight,
      z: zCorner,
    };
  }

  function computeShotTarget(state, player, shotId, aimX, aimY, charge, stretchRatio) {
    var halfW = state.mode === 'doubles' ? DIMS.doublesHalfW : DIMS.singlesHalfW;
    var oppSign = player.team === 0 ? -1 : 1;
    var control = Data.CHARACTERS[player.character].stats.control;
    var controlNorm = clamp((control - 5) / 5, 0, 1); // 0.2 (Peste 6) .. 1.0 (Sniper 10)
    var ch = clamp(charge || 0, 0, 1);
    var stretch = clamp(stretchRatio || 0, 0, 1); // 0 = centered hit, 1 = reaching/off-balance edge

    var effAimX = aimX;
    var effAimY = aimY;
    var aimMag = Math.hypot(aimX, aimY);

    // No auto-corner aiming on neutral stick: neutral stick hits straight down the middle
    if (aimMag < 0.12) {
      effAimX = 0;
      effAimY = 0;
    }

    var depthBias = player.team === 0 ? -effAimY : effAimY; // +1 = deep, -1 = short

    // Risk/reward lateral spread: pushing full angle + high charge or off-balance can sail WIDE OUT!
    var errorFactor = (1.18 - controlNorm * 0.42); // lower control = more overshoot risk
    var wideSpread = 0.88 + ch * 0.28 + stretch * 0.14;
    if (shotId === 'flat' || shotId === 'smash') wideSpread += 0.08;
    var targetX = effAimX * halfW * wideSpread;

    if (Math.abs(effAimX) > 0.78 && (ch > 0.48 || stretch > 0.65)) {
      var excessX = Math.max(0, Math.abs(effAimX) - 0.78) / 0.22;
      var powerPush = Math.max(0, ch - 0.40) * 1.15 + Math.max(0, stretch - 0.55) * 0.85;
      targetX += Math.sign(effAimX) * excessX * powerPush * 1.25 * errorFactor;
    }

    // Risk/reward depth: holding deep + high charge / flat / smash / lob can sail LONG OUT past halfL (13.4m)!
    var targetZ;
    if (shotId === 'drop') {
      targetZ = oppSign * clamp(3.05 - ch * 0.35 + depthBias * 1.25, 1.35, 5.4);
    } else if (shotId === 'lob') {
      var lobDepth = 10.20 + ch * 1.65 + depthBias * 2.55;
      if (depthBias > 0.65 && ch > 0.50) {
        lobDepth += (depthBias - 0.65) * (ch - 0.45) * 3.8 * errorFactor;
      }
      targetZ = oppSign * lobDepth;
    } else if (shotId === 'smash') {
      var smashDepth = 8.40 + ch * 1.85 + depthBias * 3.85;
      if (depthBias > 0.65) {
        smashDepth += (depthBias - 0.65) * 3.2 * errorFactor;
      }
      targetZ = oppSign * smashDepth;
    } else {
      var shotDepthBonus = shotId === 'flat' ? 0.85 : (shotId === 'slice' ? -0.45 : 0.25);
      var rallyDepth = 8.55 + shotDepthBonus + ch * 2.05 + depthBias * 3.35 + stretch * 0.65;
      if (depthBias > 0.68 && (ch > 0.48 || shotId === 'flat')) {
        rallyDepth += (depthBias - 0.68) * (0.45 + ch) * 3.1 * errorFactor;
      }
      targetZ = oppSign * rallyDepth;
    }

    return {
      x: clamp(targetX, -(DIMS.boundX - 0.35), DIMS.boundX - 0.35),
      z: clamp(targetZ, -(DIMS.boundZ - 0.45), DIMS.boundZ - 0.45),
    };
  }

  function getHazardEffectsAt(state, player) {
    var out = { speedMult: 1.0, onIce: false, onFire: false, inPoison: false };
    var hazards = state && state.hazards;
    if (!hazards || !hazards.length) return out;

    for (var i = 0; i < hazards.length; i++) {
      var h = hazards[i];
      if (!h || h.team === player.team) continue;
      if (Math.hypot(player.x - h.x, player.z - h.z) <= h.radius) {
        if (h.kind === 'ice') {
          out.onIce = true;
          out.speedMult = Math.min(out.speedMult, 0.62);
        } else if (h.kind === 'fire') {
          out.onFire = true;
          out.speedMult = Math.min(out.speedMult, 0.52);
        } else if (h.kind === 'crater') {
          out.speedMult = Math.min(out.speedMult, 0.54);
        } else if (h.kind === 'mud') {
          out.speedMult = Math.min(out.speedMult, 0.56);
        } else if (h.kind === 'poison') {
          out.inPoison = true;
          out.speedMult = Math.min(out.speedMult, 0.50);
        }
      }
    }
    return out;
  }

  function spawnHazard(state, opts) {
    if (!Array.isArray(state.hazards)) state.hazards = [];
    while (state.hazards.length >= 4) {
      state.hazards.shift();
    }
    var kind = opts.kind || 'crater';
    var ttl = opts.ttl || HAZARD_MAX_TTLS[kind] || 7.5;
    var hazard = {
      id: state.nextHazardId++,
      x: r2(opts.x),
      z: r2(opts.z),
      radius: opts.radius || 3.2,
      kind: kind,
      color: opts.color || HAZARD_COLORS[kind] || '#facc15',
      team: opts.team,
      ttl: ttl,
      maxTtl: ttl,
    };
    state.hazards.push(hazard);
    state.events.push({
      type: 'hazard_spawn',
      kind: hazard.kind,
      x: hazard.x,
      z: hazard.z,
      radius: hazard.radius,
      color: hazard.color,
    });
    return hazard;
  }

  function stepHazards(state, dt) {
    if (!Array.isArray(state.hazards) || state.hazards.length === 0) return;
    for (var i = state.hazards.length - 1; i >= 0; i--) {
      state.hazards[i].ttl -= dt;
      if (state.hazards[i].ttl <= 0) {
        state.hazards.splice(i, 1);
      }
    }
  }

  function launchBallToTarget(state, player, shotId, targetX, targetZ, opts) {
    var o = opts || {};
    var court = Data.COURTS[state.courtId];
    var shot = Data.SHOT_TYPES[shotId] || Data.SHOT_TYPES.topspin;
    var charData = Data.CHARACTERS[player.character];
    var stats = charData.stats;
    var ball = state.ball;

    var charge = clamp(o.charge || 0, 0, 1);
    var powerFactor = 0.88 + stats.power * 0.024;
    var spinFactor = (0.78 + stats.spin * 0.048) * court.physics.spinGrip;
    // Noticeable Hold-to-Power curve: 0.90x soft tap up to 1.36x fully charged rocket
    var chargeBoost = 0.90 + charge * 0.46;
    var chargeSpinMult = 1 + charge * 0.55;
    var statusPowerMult = player.status === 'boost' ? 1.22 : 1.0;
    var hazardFx = getHazardEffectsAt(state, player);
    if (hazardFx.inPoison) statusPowerMult *= 0.84;

    if (!o.isServe) {
      state.rallyCount += 1;
      ball.returnCount += 1;
    }

    var rallySpeedMult = 1 + Math.min(Math.max(0, state.rallyCount - 4), 10) * 0.015;
    var courtSpeedMult = court.physics.speedMult * rallySpeedMult;
    var speed = shot.speedBase * powerFactor * chargeBoost * statusPowerMult * courtSpeedMult;

    if (o.isMaxServe) speed *= 1.22;
    else if (o.isNiceServe) speed *= 1.14;
    if (o.isDiveReturn) speed *= 0.82;
    if (o.speedMultExtra) speed *= o.speedMultExtra;

    var spinY = 0;
    var spinX = 0;
    if (shotId === 'topspin') {
      spinY = -3.4 * spinFactor * chargeSpinMult;
    } else if (shotId === 'slice') {
      spinY = 2.1 * spinFactor * (1 + charge * 0.25);
      spinX = (player.x >= 0 ? -1 : 1) * 2.5 * spinFactor * chargeSpinMult;
    } else if (shotId === 'flat') {
      spinY = -0.6 * chargeSpinMult;
    } else if (shotId === 'lob') {
      spinY = 1.0;
    } else if (shotId === 'drop') {
      spinY = 1.6 * (1 + charge * 0.25);
    } else if (shotId === 'smash') {
      spinY = -2.8 * powerFactor * (1 + charge * 0.35);
    } else if (shotId === 'power') {
      spinY = -2.4 * powerFactor * chargeSpinMult;
    }

    if (typeof o.customSpinX === 'number') spinX = o.customSpinX * spinFactor;
    if (typeof o.customSpinY === 'number') spinY = o.customSpinY * spinFactor;

    var avgSpinY = spinY < 0 ? spinY * 1.09 : spinY;
    var gEff = Math.max(7.5, GRAVITY - avgSpinY);
    var dx = targetX - ball.x;
    var dz = targetZ - ball.z;
    var horizDist = Math.max(0.5, Math.hypot(dx, dz));

    var T;
    if (shotId === 'lob' || o.isDiveReturn || o.useLobArc) {
      var lobApex = o.powerLobApex || (o.isDiveReturn ? 4.4 : (shot.apexBase * 0.84 + charge * 0.55));
      var Hlob = Math.max(ball.y + 0.6, lobApex);
      T = (Math.sqrt(2 * Math.max(0.05, Hlob - ball.y) / gEff)
        + Math.sqrt(2 * Math.max(0.05, Hlob - BALL_R) / gEff)) / Math.pow(courtSpeedMult, 0.55);
      T = Math.max(1.30 / courtSpeedMult, T);
    } else if (shotId === 'drop') {
      var Hdrop = Math.max(ball.y + 0.25, shot.apexBase);
      T = (Math.sqrt(2 * Math.max(0.05, Hdrop - ball.y) / gEff)
        + Math.sqrt(2 * Math.max(0.05, Hdrop - BALL_R) / gEff)) / Math.pow(courtSpeedMult, 0.55);
      T = Math.max(0.85 / courtSpeedMult, T);
    } else {
      T = horizDist / Math.max(6.0, speed);
      var minByShot = 0.72;
      if (o.isServe) minByShot = 0.66;
      else if (shotId === 'slice') minByShot = 0.92;
      else if (shotId === 'flat') minByShot = 0.64;
      else if (shotId === 'smash') minByShot = 0.48;
      else if (shotId === 'power') minByShot = 0.42;
      T = Math.max(minByShot / courtSpeedMult, T);
    }

    // Closed-form net clearance guarantee when crossing z=0
    if ((ball.z > 0 && targetZ < 0) || (ball.z < 0 && targetZ > 0)) {
      var u = -ball.z / dz;
      if (u > 0.02 && u < 0.98 && !o.mistimed) {
        var minNetY = DIMS.netHeight + BALL_R + ((shotId === 'flat' || shotId === 'smash' || shotId === 'power') ? 0.14 : 0.24);
        var curNetY = (1 - u) * ball.y + u * BALL_R + 0.5 * gEff * T * T * u * (1 - u);
        if (curNetY < minNetY) {
          var needed = minNetY - ((1 - u) * ball.y + u * BALL_R);
          var minT = Math.sqrt(Math.max(0, needed) / (0.5 * gEff * u * (1 - u)));
          if (minT > T) T = minT;
        }
      }
    }

    // Compensate initial horizontal launch speed for court airDrag & speed-proportional lateral Magnus
    var drag = (court.physics && typeof court.physics.airDrag === 'number') ? court.physics.airDrag : 0.14;
    var avgFwdRatio = clamp((Math.abs(dz) / T) / 14.0, 0.35, 1.65);
    var effSpinX = spinX * avgFwdRatio;

    var vx;
    var vz;
    if (drag > 1e-4) {
      var expFactor = Math.exp(-drag * T);
      var expDecay = (1 - expFactor) / drag;
      vz = dz / expDecay;
      if (o.isScurve) {
        vx = (dx - 0.129 * effSpinX * T * T) / expDecay;
      } else {
        var spinOffset = (effSpinX / drag) * (T - expDecay);
        vx = (dx - spinOffset) / expDecay;
      }
    } else {
      var spinComp = o.isScurve ? 0.129 : 0.5;
      vx = (dx - spinComp * effSpinX * T * T) / T;
      vz = dz / T;
    }
    var vy = (BALL_R - ball.y + 0.5 * gEff * T * T) / T;

    clearBallPowerState(ball);

    ball.vx = Number.isFinite(vx) ? vx : 0;
    ball.vy = Number.isFinite(vy) ? vy : 4;
    ball.vz = Number.isFinite(vz) ? vz : (player.team === 0 ? -12 : 12);
    ball.speedKmh = clamp(Math.round(Math.hypot(ball.vx, ball.vz) * 5.8), 60, 245);
    ball.spinX = spinX;
    ball.spinY = spinY;
    ball.charge = charge;
    ball.shot = shotId;
    ball.bounces = 0;
    ball.targetX = targetX;
    ball.targetZ = targetZ;
    ball.lastHitTeam = player.team;
    ball.lastHitSlot = player.slot;
    ball.isServe = Boolean(o.isServe);
    ball.serveTargetSide = o.serveTargetSide || 1;
    ball.hitNet = false;
    ball.flightT = 0;
    ball.flightDur = T;
    ball.flightProgress = 0;
    ball.vanishAlpha = 1;

    if (o.powerInfo) {
      ball.powerId = o.powerInfo.id;
      ball.powerKind = o.powerInfo.kind;
      ball.powerColor = o.powerInfo.color;
      ball.impactEffect = o.impactEffect || null;
      ball.impactFollowup = o.impactFollowup || null;
      ball.impactPower = o.impactPower || 0;
      ball.impactDuration = o.impactDuration || 0;
      ball.hazardKind = o.powerInfo.hazardKind || null;
      ball.hazardRadius = o.powerInfo.hazardRadius || 3.2;
      ball.hazardDur = o.powerInfo.hazardDur || 7.5;
      state.lastPowerOrigin = {
        slot: player.slot,
        powerKind: o.powerInfo.kind,
        team: player.team,
      };
    } else {
      state.lastPowerOrigin = null;
    }

    if ((shotId === 'lob' || o.isDiveReturn) && !o.isServe && !o.useLobArc) {
      state.starPoint = {
        x: targetX,
        z: targetZ,
        team: 1 - player.team,
        active: true,
      };
    } else {
      state.starPoint = null;
    }

    // Power gauge gain (+14 light tap -> +28 full charge, plus rally bonus)
    if (!o.isServe && shotId !== 'power' && !o.isDefensiveSave) {
      var hitChargeGain = 14 + charge * 14;
      var rallyBonus = 2 * Math.min(state.rallyCount, 8);
      addPlayerPower(state, player, hitChargeGain + rallyBonus);
    }

    if (!o.isServe && state.rallyCount >= 3) {
      state.events.push({ type: 'rally', count: state.rallyCount });
    }

    // Hitstop scales smoothly with charge (38ms light tap -> 82ms full charge)
    if (shotId === 'power') {
      state.hitstopT = 0.115;
      state.slowMoT = 0.36;
    } else if (o.isDefensiveSave) {
      state.hitstopT = 0.072;
      state.slowMoT = 0.28;
    } else if (o.isSmash) {
      state.hitstopT = 0.082;
    } else {
      state.hitstopT = 0.038 + charge * 0.044;
    }

    state.events.push({
      type: 'hit',
      slot: player.slot,
      shot: shotId,
      charge: r2(charge),
      smash: Boolean(o.isSmash),
      powerId: ball.powerId,
      x: r2(ball.x),
      y: r2(ball.y),
      z: r2(ball.z),
    });
  }

  function applyBallImpactToHitter(state, hitter) {
    var ball = state.ball;
    if (!ball.impactEffect) return;
    var eff = ball.impactEffect;
    var oppSign = hitter.team === 0 ? 1 : -1;

    if (eff === 'knockback' || eff === 'mega_knockback') {
      var isMega = eff === 'mega_knockback';
      hitter.status = 'knockback';
      hitter.statusT = isMega ? 0.45 : 0.30;
      hitter.knockbackVx = 0;
      hitter.knockbackVz = oppSign * (isMega ? 13.5 : 8.8);
      if (ball.impactFollowup) {
        hitter.pendingStatus = ball.impactFollowup;
        hitter.pendingStatusT = ball.impactDuration || 1.8;
      }
      state.events.push({ type: 'power_impact', slot: hitter.slot, kind: eff });
    } else if (eff === 'zap' || eff === 'charm') {
      hitter.status = eff;
      hitter.statusT = ball.impactDuration || 1.5;
      state.events.push({ type: 'power_impact', slot: hitter.slot, kind: eff });
    }

    ball.impactEffect = null;
    ball.impactFollowup = null;
  }

  function launchOffensivePowerShot(state, player, aimX, aimY) {
    var charData = Data.CHARACTERS[player.character];
    var pwr = charData.power;
    var halfW = state.mode === 'doubles' ? DIMS.doublesHalfW : DIMS.singlesHalfW;
    var oppSign = player.team === 0 ? -1 : 1;

    player.power = 0;

    var target = computeShotTarget(state, player, 'flat', aimX, aimY, 1.0);
    var launchOpts = {
      charge: 1.0,
      powerInfo: pwr,
    };

    if (pwr.kind === 'knockback') {
      launchOpts.impactEffect = 'knockback';
      launchOpts.impactPower = 2.4;
      launchOpts.speedMultExtra = 1.06;
    } else if (pwr.kind === 'mega_knockback') {
      // Galo Peste - Enxame da Peste (massive knockback + zap stun + poison hazard)
      launchOpts.impactEffect = 'mega_knockback';
      launchOpts.impactFollowup = 'zap';
      launchOpts.impactPower = 4.5;
      launchOpts.impactDuration = 1.8;
      launchOpts.speedMultExtra = 1.36;
    } else if (pwr.kind === 'curve_pull') {
      launchOpts.customSpinX = (player.x >= 0 ? -1 : 1) * 7.2;
      launchOpts.customSpinY = -1.8;
    } else if (pwr.kind === 'mega_curve') {
      // Galo de Kalça - Chicote de Cinto (massive cyan curve + ice hazard)
      launchOpts.speedMultExtra = 1.32;
      launchOpts.customSpinX = (player.x >= 0 ? -1 : 1) * 13.5;
      launchOpts.customSpinY = -1.6;
    } else if (pwr.kind === 'charm_drop') {
      target.z = oppSign * 3.8;
      launchOpts.customSpinX = (player.x >= 0 ? -1 : 1) * 4.2;
      launchOpts.impactEffect = 'charm';
      launchOpts.impactDuration = 1.5;
    } else if (pwr.kind === 'zap_slow') {
      launchOpts.speedMultExtra = 1.06;
      launchOpts.impactEffect = 'zap';
      launchOpts.impactDuration = 1.5;
    } else if (pwr.kind === 'wide_kick') {
      var sideDir = target.x >= 0 ? 1 : -1;
      target.x = sideDir * (halfW - 0.72);
    } else if (pwr.kind === 'scurve') {
      target.x = clamp(target.x, -(halfW - 1.15), halfW - 1.15);
      launchOpts.customSpinX = (player.x >= 0 ? -1 : 1) * 8.5;
      launchOpts.isScurve = true;
    } else if (pwr.kind === 'vanish') {
      // Galo Bruxo - Feitiço Fantasma (vanishes mid-air + strong S-curve + charm + fire hazard)
      target.x = clamp(target.x, -(halfW - 1.25), halfW - 1.25);
      launchOpts.speedMultExtra = 1.30;
      launchOpts.impactEffect = 'charm';
      launchOpts.impactDuration = 1.6;
    } else if (pwr.kind === 'boomerang') {
      target.x = clamp(target.x, -(halfW - 1.05), halfW - 1.05);
    } else if (pwr.kind === 'corner_seek') {
      // Galo Sniper - Tiro de AWP (supersonic corner seeker + knockback + crater hazard)
      var corner = findOpenCorner(state, player);
      target.x = corner.x;
      target.z = corner.z;
      launchOpts.speedMultExtra = 1.46;
      launchOpts.impactEffect = 'knockback';
      launchOpts.impactPower = 2.6;
    } else if (pwr.kind === 'self_boost') {
      // Galo de Bota - Pisão Turbo (explosive strike + 5s super speed & power + mega knockback + mud hazard)
      player.status = 'boost';
      player.statusT = 5.0;
      target.x = (player.x >= 0 ? -1 : 1) * (halfW - 0.60);
      launchOpts.speedMultExtra = 1.38;
      launchOpts.impactEffect = 'mega_knockback';
      launchOpts.impactPower = 4.0;
    } else if (pwr.kind === 'dive_drop') {
      target.z = oppSign * 3.45;
      launchOpts.useLobArc = true;
      launchOpts.powerLobApex = 4.6;
    } else if (pwr.kind === 'high_kick') {
      launchOpts.customSpinY = -4.5;
    }

    launchBallToTarget(state, player, 'power', target.x, target.z, launchOpts);

    state.events.push({
      type: 'power_shot',
      slot: player.slot,
      powerId: pwr.id,
      powerName: pwr.name,
      icon: pwr.icon,
      color: pwr.color,
      x: r2(state.ball.x),
      y: r2(state.ball.y),
      z: r2(state.ball.z),
    });
  }

  function predictNextBounce(ball) {
    var gEff = Math.max(7.5, GRAVITY - ball.spinY);
    var a = -0.5 * gEff;
    var b = ball.vy;
    var c = ball.y - BALL_R;
    var disc = b * b - 4 * a * c;
    var t = 0.2;
    if (disc >= 0) {
      var sqrtD = Math.sqrt(disc);
      var t1 = (-b - sqrtD) / (2 * a);
      var t2 = (-b + sqrtD) / (2 * a);
      t = Math.max(t1, t2, 0.05);
    }
    return {
      x: clamp(ball.x + ball.vx * t + 0.5 * ball.spinX * t * t, -DIMS.boundX, DIMS.boundX),
      z: clamp(ball.z + ball.vz * t, -DIMS.boundZ, DIMS.boundZ),
    };
  }

  function executeServeStrike(state, server, shotId, aimX, aimY) {
    var ctx = getServeContext(state);
    var teamSign = ctx.teamSign;
    var targetSideSign = ctx.targetSideSign;
    var gauge = state.serveGauge;

    var isMaxServe = gauge >= 0.83 && gauge <= 0.93;
    var isNice = gauge >= 0.68 && gauge <= 0.96;
    var isMistimedFault = gauge < 0.14;

    var depthBias = server.team === 0 ? -aimY : aimY;
    var boxCenterX = targetSideSign * (DIMS.singlesHalfW * 0.52);
    var boxSpanX = DIMS.singlesHalfW * 0.34;
    var targetX = boxCenterX + aimX * boxSpanX;
    var targetZ = -teamSign * (4.70 + depthBias * 1.60);

    if (isMistimedFault) {
      targetZ = -teamSign * (DIMS.serviceZ + 1.25);
    }

    var actualShot = shotId === 'flat' ? 'flat' : (shotId === 'slice' ? 'slice' : 'topspin');
    server.swingT = 0.36;
    server.swingType = actualShot;
    server.swingCooldown = 0.28;
    server.anim = 'swing';

    if (isNice && !isMistimedFault) {
      addPlayerPower(state, server, isMaxServe ? 30 : 22);
    }

    launchBallToTarget(state, server, actualShot, targetX, targetZ, {
      charge: isNice ? 0.90 : 0.35,
      isServe: true,
      isNiceServe: isNice && !isMistimedFault,
      isMaxServe: isMaxServe && !isMistimedFault,
      serveTargetSide: targetSideSign,
      mistimed: isMistimedFault,
    });

    state.phase = 'rally';
    state.serveGauge = 0;
  }

  function computeAiInput(state, player, dt) {
    var team = player.team;
    var teamSign = team === 0 ? 1 : -1;
    var isHard = state.difficulty === 'hard';
    var buttons = 0;
    var stickX = 0;
    var stickY = 0;

    if (state.phase === 'serve_ready') {
      if (player.slot === state.serverSlot) {
        player.ai.serveWait -= dt;
        if (player.ai.serveWait <= 0) {
          buttons |= BTN.A;
          player.ai.serveWait = isHard ? 0.42 : 0.62;
        }
      }
      return { buttons: buttons, stickX: 0, stickY: 0, normalized: true };
    }

    if (state.phase === 'serve_toss') {
      if (player.slot === state.serverSlot) {
        var targetGauge = isHard ? 0.87 : 0.78;
        if (state.serveGauge >= targetGauge) {
          buttons |= (isHard ? (BTN.A | BTN.B) : BTN.A);
          stickX = player.x >= 0 ? -0.45 : 0.45;
          stickY = team === 0 ? -0.4 : 0.4;
        }
      }
      return { buttons: buttons, stickX: stickX, stickY: stickY, normalized: true };
    }

    if (state.phase !== 'rally') {
      return { buttons: 0, stickX: 0, stickY: 0, normalized: true };
    }

    var ball = state.ball;
    var ballComingToMe = ball.lastHitTeam !== team;
    var halfW = state.mode === 'doubles' ? DIMS.doublesHalfW : DIMS.singlesHalfW;

    var homeX = 0;
    var homeZ = teamSign * 10.7;

    var partner = null;
    if (state.mode === 'doubles') {
      for (var i = 0; i < 4; i++) {
        if (i !== player.slot && state.players[i].active && state.players[i].team === team) {
          partner = state.players[i];
          break;
        }
      }
      var isBackPlayer = player.slot < 2;
      homeX = isBackPlayer ? -2.05 : 2.05;
      homeZ = teamSign * (isBackPlayer ? 10.7 : 4.75);
    }

    var destX = homeX;
    var destZ = homeZ;
    var iAmChaser = ballComingToMe;

    if (ballComingToMe) {
      var shotSig = ball.returnCount * 10 + (ball.isServe ? 1 : 0);
      if (player.ai.lastSeenReturnCount !== shotSig || player.ai.lastSeenHitSlot !== ball.lastHitSlot) {
        player.ai.lastSeenReturnCount = shotSig;
        player.ai.lastSeenHitSlot = ball.lastHitSlot;
        player.ai.reactT = isHard ? (ball.powerId ? 0.24 : 0.14) : (ball.powerId ? 0.38 : 0.26);
      }

      if (player.ai.reactT > 0) {
        player.ai.reactT = Math.max(0, player.ai.reactT - dt);
      } else {
        var predClampX = clamp(ball.targetX, -(halfW + 0.6), halfW + 0.6);
        var predClampZ = clamp(ball.targetZ, teamSign > 0 ? 1.1 : -(DIMS.halfL + 0.8), teamSign > 0 ? (DIMS.halfL + 0.8) : -1.1);
        if (!isHard && ball.shot !== 'lob') {
          predClampX *= 0.90;
        }
        player.ai.predX = predClampX;
        player.ai.predZ = predClampZ;
      }

      var predX = player.ai.predX;
      var predZ = player.ai.predZ;

      if (partner) {
        var myDist = Math.hypot(predX - player.x, predZ - player.z);
        var partnerDist = Math.hypot(predX - partner.x, predZ - partner.z);
        if (partnerDist + 0.35 < myDist) {
          iAmChaser = false;
          var predDeep = Math.abs(predZ) > 6.2;
          destX = predX >= 0 ? -2.5 : 2.5;
          destZ = teamSign * (predDeep ? 4.3 : 10.6);
        }
      }

      if (iAmChaser) {
        destX = predX;
        destZ = predZ;
      }
    }

    var dx = destX - player.x;
    var dz = destZ - player.z;
    var distToDest = Math.hypot(dx, dz);
    var moveThrottle = isHard ? 0.88 : 0.74;
    if (ballComingToMe && (ball.shot === 'smash' || ball.shot === 'power')) moveThrottle *= 0.78;

    if (distToDest > 0.16) {
      stickX = clamp(dx / 0.8, -1, 1) * moveThrottle;
      stickY = clamp(dz / 0.8, -1, 1) * moveThrottle;
      var smag = Math.hypot(stickX, stickY);
      if (smag > moveThrottle) {
        stickX = (stickX / smag) * moveThrottle;
        stickY = (stickY / smag) * moveThrottle;
      }
    }

    if (iAmChaser && player.ai.reactT <= 0) {
      var stats = Data.CHARACTERS[player.character].stats;
      var reachR = 1.55 + stats.reach * 0.085;
      var ballDist = Math.hypot(ball.x - player.x, ball.z - player.z);

      player.ai.thinkT -= dt;
      if (player.ai.thinkT <= 0) {
        player.ai.thinkT = 0.22;
        var oppMeanX = 0;
        var oppMinAbsZ = 15;
        var oppMaxAbsZ = 0;
        var oppCount = 0;
        for (var j = 0; j < 4; j++) {
          var op = state.players[j];
          if (op.active && op.team !== team) {
            oppMeanX += op.x;
            oppMinAbsZ = Math.min(oppMinAbsZ, Math.abs(op.z));
            oppMaxAbsZ = Math.max(oppMaxAbsZ, Math.abs(op.z));
            oppCount++;
          }
        }
        if (oppCount > 0) oppMeanX /= oppCount;

        var aimMag = isHard ? 0.78 : 0.62;
        var aimDirX = oppMeanX >= 0 ? -aimMag : aimMag;
        var aimDirY = team === 0 ? -0.58 : 0.58;

        if (player.power >= 100) {
          player.ai.shotChoice = 'power';
        } else if (state.starPoint && state.starPoint.active && state.starPoint.team === team) {
          player.ai.shotChoice = 'flat';
        } else if (oppMinAbsZ < 5.0 && isHard) {
          player.ai.shotChoice = 'lob';
        } else if (oppMaxAbsZ > 10.4 && isHard && (state.tick % 4 === 0)) {
          player.ai.shotChoice = 'drop';
          aimDirY = team === 0 ? 0.45 : -0.45;
        } else if (state.tick % 3 === 0) {
          player.ai.shotChoice = 'slice';
        } else if (state.tick % 2 === 0 && isHard) {
          player.ai.shotChoice = 'flat';
        } else {
          player.ai.shotChoice = 'topspin';
        }

        player.ai.aimX = aimDirX;
        player.ai.aimY = aimDirY;
      }

      var shouldHold = (isHard && distToDest < 0.75 && ballDist < 5.8) || ballDist <= reachR + 0.25;
      if (shouldHold) {
        if (player.power >= 100 && ballDist <= reachR + 0.35) {
          buttons |= (BTN.A | BTN.B);
        } else if (player.ai.shotChoice === 'flat') buttons |= (BTN.A | BTN.B);
        else if (player.ai.shotChoice === 'lob') buttons |= BTN.CUP;
        else if (player.ai.shotChoice === 'drop') buttons |= BTN.CDOWN;
        else if (player.ai.shotChoice === 'slice') buttons |= BTN.B;
        else buttons |= BTN.A;

        if (ballDist <= reachR + 0.25) {
          stickX = player.ai.aimX;
          stickY = player.ai.aimY;
        }
      } else if (ballDist > reachR + 1.4 && ballDist <= reachR + 4.2 && ball.bounces === 1 && ball.vy < 0 && ball.y < 0.85 && isHard) {
        buttons |= BTN.A;
      }
    }

    return { buttons: buttons, stickX: stickX, stickY: stickY, normalized: true };
  }

  function stepPlayerMovement(state, player, input, dt) {
    var teamSign = player.team === 0 ? 1 : -1;
    var stats = Data.CHARACTERS[player.character].stats;
    var maxSpeed = (6.2 + stats.speed * 0.34) * 1.11;

    if (player.swingT > 0) player.swingT = Math.max(0, player.swingT - dt);
    if (player.swingCooldown > 0) player.swingCooldown = Math.max(0, player.swingCooldown - dt);
    if (player.diveCooldown > 0) player.diveCooldown = Math.max(0, player.diveCooldown - dt);
    if (player.statusT > 0) {
      player.statusT = Math.max(0, player.statusT - dt);
      if (player.statusT <= 0) {
        player.knockbackVx = 0;
        player.knockbackVz = 0;
        if (player.pendingStatus) {
          player.status = player.pendingStatus;
          player.statusT = player.pendingStatusT || 1.8;
          player.pendingStatus = null;
          player.pendingStatusT = 0;
        } else {
          player.status = null;
        }
      }
    }

    var statusSpeedMult = 1.0;
    if (player.status === 'boost') statusSpeedMult = 1.42;
    else if (player.status === 'zap') statusSpeedMult = 0.55;
    else if (player.status === 'charm') statusSpeedMult = 0.58;

    var hzFx = getHazardEffectsAt(state, player);

    if (player.status === 'knockback') {
      player.vx = player.knockbackVx;
      player.vz = player.knockbackVz;
      player.knockbackVx *= 0.90;
      player.knockbackVz *= 0.90;
      player.x += player.vx * dt;
      player.z += player.vz * dt;
      player.anim = 'dive';
    } else if (player.diveT > 0) {
      player.diveT = Math.max(0, player.diveT - dt);
      if (player.diveT < 0.23) {
        player.vx *= 0.82;
        player.vz *= 0.82;
      }
      player.x += player.vx * dt;
      player.z += player.vz * dt;
      player.anim = 'dive';
    } else {
      var isCharging = Boolean(player.holdingShot) || player.charge > 0;
      var moveMult = (isCharging ? 0.46 : 1.0) * statusSpeedMult * hzFx.speedMult;
      var targetVx = input.stickX * maxSpeed * moveMult;
      var targetVz = input.stickY * maxSpeed * moveMult;
      var accel = hzFx.onIce
        ? ((input.stickX !== 0 || input.stickY !== 0) ? 4.5 : 1.6)
        : ((input.stickX !== 0 || input.stickY !== 0) ? 44.0 : 34.0);
      var alpha = clamp(accel * dt, 0, 1);

      player.vx += (targetVx - player.vx) * alpha;
      player.vz += (targetVz - player.vz) * alpha;
      player.x += player.vx * dt;
      player.z += player.vz * dt;

      if (hzFx.onFire) {
        player.x += Math.sin(state.tick * 0.75 + player.slot * 2.1) * 1.8 * dt;
        player.z += Math.cos(state.tick * 0.65 + player.slot * 1.7) * 1.8 * dt;
      }

      // Minimal micro step-in ONLY while actively charging/buffering very close to the ball (no idle auto-chase!)
      var ball = state.ball;
      if (player.isHuman && state.phase === 'rally' && ball.lastHitTeam !== player.team && ball.bounces < 2) {
        var ballDist = Math.hypot(ball.x - player.x, ball.z - player.z);
        var assistActive = isCharging || player.swingBufferT > 0;
        if (assistActive && ballDist < 1.95 && ballDist > 0.52) {
          var mdx = ball.x - player.x;
          var mdz = ball.z - player.z;
          var magStep = Math.min(ballDist - 0.50, 1.55 * statusSpeedMult * hzFx.speedMult * dt);
          player.x += (mdx / ballDist) * magStep;
          player.z += (mdz / ballDist) * magStep;
        }
      }

      if (player.swingT > 0) {
        player.anim = 'swing';
      } else if (player.holdingShot || player.charge > 0.04) {
        player.anim = 'charge';
      } else if (Math.hypot(player.vx, player.vz) > 0.6) {
        player.anim = 'run';
      } else {
        player.anim = 'idle';
      }
    }

    if (state.phase === 'serve_ready' || state.phase === 'serve_toss') {
      var ctx = getServeContext(state);
      var halfW = state.mode === 'doubles' ? DIMS.doublesHalfW : DIMS.singlesHalfW;
      if (player.slot === state.serverSlot) {
        var minAbsX = 0.35;
        var maxAbsX = halfW - 0.35;
        if (ctx.sideSign > 0) {
          player.x = clamp(player.x, minAbsX, maxAbsX);
        } else {
          player.x = clamp(player.x, -maxAbsX, -minAbsX);
        }
        player.z = teamSign * SERVER_Z_DIST;
      } else {
        player.x = clamp(player.x, -DIMS.boundX, DIMS.boundX);
        player.z = player.team === 0
          ? clamp(player.z, 0.65, DIMS.boundZ)
          : clamp(player.z, -DIMS.boundZ, -0.65);
      }
    } else {
      player.x = clamp(player.x, -DIMS.boundX, DIMS.boundX);
      player.z = player.team === 0
        ? clamp(player.z, 0.65, DIMS.boundZ)
        : clamp(player.z, -DIMS.boundZ, -0.65);
    }

    player.facing = player.team === 0 ? Math.PI : 0;
  }

  function executePlayerStrike(state, player, chosenShot, useCharge, input, isDiveReturn, spActive, stretchRatio) {
    var ball = state.ball;
    applyBallImpactToHitter(state, player);

    var isSmash = false;
    if (!isDiveReturn && (chosenShot === 'flat' || chosenShot === 'topspin')) {
      var nearStar = spActive && Math.hypot(player.x - state.starPoint.x, player.z - state.starPoint.z) <= 2.2;
      var highOverhead = ball.y >= 2.05;
      if (nearStar || highOverhead) {
        chosenShot = 'smash';
        isSmash = true;
      }
    }
    if (isDiveReturn) {
      chosenShot = 'lob';
    }

    // Dynamic Movement Combo: pulling stick backward (away from net) + Slice or Lob -> Drop Shot!
    if (!isDiveReturn && !isSmash && (chosenShot === 'slice' || chosenShot === 'lob')) {
      var backBias = player.team === 0 ? input.stickY : -input.stickY;
      if (backBias >= 0.55) {
        chosenShot = 'drop';
      }
    }

    var target = computeShotTarget(state, player, chosenShot, input.stickX, input.stickY, useCharge, stretchRatio);
    launchBallToTarget(state, player, chosenShot, target.x, target.z, {
      charge: isSmash ? 1.0 : useCharge,
      isSmash: isSmash,
      isDiveReturn: isDiveReturn,
    });

    player.swingT = 0.34;
    player.swingType = chosenShot;
    player.swingCooldown = 0.28;
    player.charge = 0;
    player.holdingShot = false;
    player.swingBufferT = 0;
    player.bufferedShot = null;
    player.bufferedCharge = 0;
    player.holdShotTime = 0;
    player.anim = 'swing';
  }

  function checkLagCompensatedHit(state, player, reachRadius, maxHitY) {
    var hist = state.ballHistory;
    if (!Array.isArray(hist) || hist.length === 0) return false;
    var lat = clamp(Number(player.netLatencySec) || 0, 0, 0.15);
    if (lat <= 0.015) return false;
    var rewindMax = clamp(Math.round(lat / FIXED_DT) + 1, 1, Math.min(10, hist.length));
    for (var i = hist.length - 1; i >= Math.max(0, hist.length - rewindMax); i--) {
      var hb = hist[i];
      if (!hb || hb.lastHitTeam === player.team || hb.bounces >= 2) continue;
      var onSide = player.team === 0 ? (hb.z >= -0.75) : (hb.z <= 0.75);
      if (!onSide || hb.y > maxHitY) continue;
      if (Math.hypot(hb.x - player.x, hb.z - player.z) <= reachRadius + 0.38) {
        return true;
      }
    }
    return false;
  }

  function stepRallyPlayerActions(state, player, input, dt) {
    var ball = state.ball;
    var buttons = input.buttons;
    var prev = player.prevButtons;
    var pressed = buttons & (~prev);
    var shotBtn = decodeShotFromButtons(buttons);
    var shotPressed = decodeShotFromButtons(pressed);
    var powerBtnHeld = hasPowerButton(buttons);
    var powerBtnPressed = hasPowerButton(pressed);
    var wasHoldingShot = Boolean(player.holdingShot);

    if (player.lastTapTimer > 0) {
      player.lastTapTimer = Math.max(0, player.lastTapTimer - dt);
      if (player.lastTapTimer <= 0) player.lastTapShot = null;
    }

    var isDoubleTapSlice = false;
    var isDoubleTapAttack = false;
    if (shotPressed) {
      if (player.lastTapTimer > 0 && player.lastTapShot === shotPressed) {
        isDoubleTapAttack = true;
        if (shotPressed === 'slice') isDoubleTapSlice = true;
        player.lastTapTimer = 0;
        player.lastTapShot = null;
      } else {
        player.lastTapShot = shotPressed;
        player.lastTapTimer = 0.28;
      }
    }

    if (player.swingBufferT > 0) {
      player.swingBufferT = Math.max(0, player.swingBufferT - dt);
      if (player.swingBufferT <= 0) {
        player.bufferedShot = null;
        player.bufferedCharge = 0;
      }
    }

    var stats = Data.CHARACTERS[player.character].stats;
    var baseReach = player.isHuman ? (1.45 + stats.reach * 0.085) : (1.42 + stats.reach * 0.08);
    var reachRadius = baseReach + (player.diveT > 0.06 ? 0.95 : 0);
    var onMySide = player.team === 0 ? (ball.z >= -0.75) : (ball.z <= 0.75);
    var spActive = state.starPoint && state.starPoint.active && state.starPoint.team === player.team;
    var maxHitY = spActive ? 3.55 : 3.15;
    var distXZ = Math.hypot(ball.x - player.x, ball.z - player.z);
    var headingToMe = ball.lastHitTeam !== player.team && ball.bounces < 2;
    var netBufBonus = player.isHuman ? clamp(Number(player.netLatencySec) || 0, 0, 0.16) : 0;

    var directHit = headingToMe
      && onMySide
      && ball.y <= maxHitY
      && distXZ <= reachRadius
      && player.swingCooldown <= 0;

    var lagCompHit = !directHit
      && player.isHuman
      && player.swingCooldown <= 0
      && headingToMe
      && checkLagCompensatedHit(state, player, reachRadius, maxHitY);

    var canHit = directHit || lagCompHit;

    // Dynamic Movement Combo Dive / Lunge:
    // Moving toward a distant incoming ball + pressing any attack button (or double-tapping attack, or optional Z)
    var stickMag = Math.hypot(input.stickX, input.stickY);
    var toBallX = ball.x - player.x;
    var toBallZ = ball.z - player.z;
    var toBallLen = Math.hypot(toBallX, toBallZ) || 1;
    var moveTowardBall = stickMag >= 0.30
      && ((input.stickX * toBallX + input.stickY * toBallZ) / (stickMag * toBallLen)) >= 0.15;
    var ballApproachingZone = headingToMe
      && (onMySide || (player.team === 0 ? ball.vz > 0 : ball.vz < 0))
      && distXZ > reachRadius * 0.95
      && distXZ <= reachRadius + 4.8
      && ball.y <= 2.35;

    var comboDive = !canHit
      && ballApproachingZone
      && Boolean(shotPressed)
      && (moveTowardBall || isDoubleTapAttack);

    if (((pressed & BTN.Z) !== 0 || comboDive) && player.diveT <= 0 && player.diveCooldown <= 0) {
      var dx = ball.x - player.x;
      var dz = ball.z - player.z;
      var dLen = Math.hypot(dx, dz);
      var dirX = dLen > 0.1 ? dx / dLen : input.stickX;
      var dirZ = dLen > 0.1 ? dz / dLen : input.stickY;
      var dirLen = Math.hypot(dirX, dirZ) || 1;
      player.vx = (dirX / dirLen) * 15.2;
      player.vz = (dirZ / dirLen) * 15.2;
      player.diveT = 0.45;
      player.diveCooldown = 0.62;
      player.charge = 0;
      player.holdingShot = false;
      player.holdShotTime = 0;
      player.anim = 'dive';
      state.events.push({ type: 'dive', slot: player.slot });
      return;
    }

    // Smash (Flat/Smash = BTN.A|BTN.B) automatically fires Signature Power Special when gauge is 100%!
    var smashTriggersPower = player.power >= 100 && (shotBtn === 'flat' || shotPressed === 'flat');

    // Buffer Power button or Smash-at-100% taps when ball is approaching
    if (headingToMe && player.swingCooldown <= 0 && player.power >= 100 && (powerBtnPressed || shotPressed === 'flat')) {
      player.swingBufferT = 0.34 + netBufBonus;
      player.bufferedShot = 'power';
      player.bufferedCharge = 1.0;
    }

    // Natural Hold-to-Power buildup while holding a shot button
    if (shotBtn && player.diveT <= 0 && player.swingCooldown <= 0) {
      var prevCharge = player.charge;
      player.holdingShot = true;
      player.chargeType = isDoubleTapSlice ? 'drop' : shotBtn;
      player.charge = clamp(player.charge + dt / CHARGE_FILL_DUR, 0, 1);
      player.holdShotTime += dt;
      if (prevCharge < CHARGE_READY_THRESHOLD && player.charge >= CHARGE_READY_THRESHOLD) {
        state.events.push({ type: 'charge_ready', slot: player.slot });
      }
    } else if (!shotBtn) {
      player.holdingShot = false;
    }

    var wantsPowerStrike = player.power >= 100
      && (powerBtnHeld || powerBtnPressed || smashTriggersPower || player.bufferedShot === 'power');
    var releasedShot = !shotBtn && wasHoldingShot;
    var autoSweetSpot = Boolean(shotBtn) && distXZ <= reachRadius * 0.78 && player.holdShotTime >= 0.20;
    var pointBlankTap = Boolean(shotPressed) && distXZ <= 0.65;
    var passingBall = Boolean(shotBtn) && distXZ > reachRadius * 0.55
      && (((ball.x - player.x) * ball.vx + (ball.z - player.z) * ball.vz) > 0);
    var bufferedOrDive = (player.swingBufferT > 0) || (player.diveT > 0.06) || (player.swingT > 0.16);

    var wantsStrike = wantsPowerStrike
      || releasedShot
      || autoSweetSpot
      || pointBlankTap
      || passingBall
      || bufferedOrDive;

    if (canHit && wantsStrike) {
      if (wantsPowerStrike) {
        applyBallImpactToHitter(state, player);
        launchOffensivePowerShot(state, player, input.stickX, input.stickY);
        player.swingT = 0.38;
        player.swingType = 'power';
        player.swingCooldown = 0.30;
        player.charge = 0;
        player.holdingShot = false;
        player.swingBufferT = 0;
        player.bufferedShot = null;
        player.bufferedCharge = 0;
        player.holdShotTime = 0;
        player.anim = 'swing';
        return;
      }

      var isDiveReturn = player.diveT > 0.06;
      var chosenShot = isDoubleTapSlice
        ? 'drop'
        : (shotBtn || player.bufferedShot || player.chargeType || player.swingType || 'topspin');
      if (chosenShot === 'power') chosenShot = 'topspin';

      var rawCharge = Math.max(player.charge, player.bufferedCharge || 0);
      var useCharge = (releasedShot || pointBlankTap) && rawCharge < 0.08 ? 0.10 : rawCharge;
      var stretchRatio = clamp((distXZ - baseReach * 0.55) / Math.max(0.4, reachRadius - baseReach * 0.55), 0, 1);

      executePlayerStrike(state, player, chosenShot, useCharge, input, isDiveReturn, spActive, stretchRatio);
    } else if (releasedShot && !powerBtnHeld) {
      // Released before ball entered strike zone: buffer swing with accumulated charge!
      var releasedCharge = Math.max(0.08, player.charge);
      var releasedShotType = player.chargeType || 'topspin';
      if (headingToMe && distXZ <= reachRadius + 4.8) {
        player.swingBufferT = 0.34 + netBufBonus;
        player.bufferedShot = releasedShotType;
        player.bufferedCharge = releasedCharge;
        player.charge = 0;
        player.holdShotTime = 0;
      } else {
        player.swingT = 0.28;
        player.swingType = releasedShotType;
        player.swingCooldown = 0.24;
        player.charge = 0;
        player.holdShotTime = 0;
        player.anim = 'swing';
      }
    }
  }

  function stepBallPhysics(state, dt, guestPredict) {
    var ball = state.ball;
    var court = Data.COURTS[state.courtId];
    var shot = Data.SHOT_TYPES[ball.shot] || Data.SHOT_TYPES.topspin;
    var drag = (court.physics && typeof court.physics.airDrag === 'number') ? court.physics.airDrag : 0.14;

    if (!guestPredict) {
      if (!Array.isArray(state.ballHistory)) state.ballHistory = [];
      state.ballHistory.push({
        x: ball.x,
        y: ball.y,
        z: ball.z,
        bounces: ball.bounces,
        lastHitTeam: ball.lastHitTeam,
      });
      if (state.ballHistory.length > 12) state.ballHistory.shift();
    }

    var prevX = ball.x;
    var prevY = ball.y;
    var prevZ = ball.z;

    ball.flightT = (ball.flightT || 0) + dt;
    ball.flightProgress = ball.flightDur > 0 ? clamp(ball.flightT / ball.flightDur, 0, 1.5) : 1;

    // Signature mid-flight Power dynamics
    if (ball.powerKind === 'scurve' && ball.bounces === 0 && ball.flightProgress > 0.45 && !ball.scurveFlipped) {
      ball.spinX = -ball.spinX * 1.45;
      ball.scurveFlipped = true;
    } else if (ball.powerKind === 'dive_drop' && ball.bounces === 0 && ball.flightProgress > 0.52 && !ball.scurveFlipped) {
      ball.spinY = -9.5;
      ball.vz *= 0.82;
      ball.scurveFlipped = true;
    } else if (ball.powerKind === 'vanish' && ball.bounces === 0) {
      // Galo Bruxo Feitiço Fantasma: vanishes & bends in a strong magic S-curve before bounce
      if (ball.flightProgress >= 0.20 && ball.flightProgress <= 0.78) {
        ball.vanishAlpha = 0.12;
        if (ball.flightProgress >= 0.34 && (ball.vanishStage || 0) < 1) {
          var sDir = ball.x >= 0 ? -1 : 1;
          ball.vx += sDir * 4.2;
          ball.vanishStage = 1;
          ball.scurveFlipped = true;
        } else if (ball.flightProgress >= 0.56 && (ball.vanishStage || 0) < 2) {
          var sDir2 = ball.x >= 0 ? -1 : 1;
          ball.vx += sDir2 * 4.2;
          ball.vanishStage = 2;
        }
      } else {
        ball.vanishAlpha = 1.0;
      }
    } else if (ball.vanishAlpha !== 1) {
      ball.vanishAlpha = 1.0;
    }

    // Lateral Magnus proportional to forward speed
    var fwdRatio = clamp(Math.abs(ball.vz) / 14.0, 0.35, 1.65);
    ball.vx += ball.spinX * fwdRatio * dt;

    // Real aerodynamic horizontal airDrag
    if (drag > 0) {
      var dragScale = Math.max(0, 1 - drag * dt);
      ball.vx *= dragScale;
      ball.vz *= dragScale;
    }

    // Vertical Magnus: Topspin dips sharply in the second half of flight; Slice floats longer
    var magnusY = ball.spinY;
    if (ball.bounces === 0 && ball.spinY < 0) {
      magnusY = ball.flightProgress < 0.45 ? ball.spinY * 0.65 : ball.spinY * 1.45;
    }
    ball.vy += (-GRAVITY + magnusY) * dt;

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;

    // Net crossing check
    if ((prevZ > 0 && ball.z <= 0) || (prevZ < 0 && ball.z >= 0)) {
      var dz = ball.z - prevZ;
      var t = Math.abs(prevZ) / Math.max(1e-6, Math.abs(dz));
      var xAtNet = prevX + (ball.x - prevX) * t;
      var yAtNet = prevY + (ball.y - prevY) * t;
      var netSpan = DIMS.doublesHalfW + 0.45;

      if (Math.abs(xAtNet) <= netSpan) {
        var frac = clamp(Math.abs(xAtNet) / DIMS.doublesHalfW, 0, 1);
        var netH = DIMS.netHeight + (DIMS.netPostHeight - DIMS.netHeight) * frac;
        if (yAtNet < netH + BALL_R * 0.40) {
          state.events.push({
            type: 'net',
            x: r2(xAtNet),
            y: r2(yAtNet),
            z: 0,
          });
          if (yAtNet >= netH - 0.08 && Math.abs(ball.vz) > 9) {
            ball.vz *= 0.55;
            ball.vy = Math.max(ball.vy, 1.2);
          } else {
            ball.vz = -ball.vz * 0.25;
            ball.vx *= 0.35;
            ball.vy = Math.min(ball.vy, 1.2);
            ball.spinX = 0;
            ball.spinY = 0;
            ball.z = Math.sign(prevZ || (ball.lastHitTeam === 0 ? 1 : -1)) * (BALL_R + 0.06);
            ball.hitNet = true;

            if (!guestPredict) {
              if (ball.isServe) {
                triggerServeFault(state);
                return;
              } else {
                awardPoint(state, 1 - ball.lastHitTeam);
                return;
              }
            }
          }
        }
      }
    }

    // Ground bounce check
    if (ball.y <= BALL_R && ball.vy < 0) {
      ball.y = BALL_R;
      ball.bounces += 1;
      ball.vanishAlpha = 1.0;

      state.events.push({
        type: 'bounce',
        surface: court.id,
        x: r2(ball.x),
        z: r2(ball.z),
        count: ball.bounces,
      });

      if (ball.bounces === 1) {
        var bouncedOwnSide = (ball.lastHitTeam === 0 && ball.z > 0) || (ball.lastHitTeam === 1 && ball.z < 0);
        if (bouncedOwnSide) {
          if (!guestPredict) {
            if (ball.isServe) {
              triggerServeFault(state);
            } else {
              awardPoint(state, 1 - ball.lastHitTeam);
            }
          }
          return;
        }

        if (ball.isServe) {
          var targetTeam = 1 - ball.lastHitTeam;
          var inZ = targetTeam === 1
            ? (ball.z <= 0 && ball.z >= -(DIMS.serviceZ + 0.14))
            : (ball.z >= 0 && ball.z <= (DIMS.serviceZ + 0.14));
          var inX = Math.abs(ball.x) <= DIMS.singlesHalfW + 0.12
            && (ball.x * ball.serveTargetSide >= -0.14);

          if (!(inZ && inX)) {
            if (!guestPredict) triggerServeFault(state);
            return;
          }
          ball.isServe = false;
        } else {
          var halfW = state.mode === 'doubles' ? DIMS.doublesHalfW : DIMS.singlesHalfW;
          var inBounds = Math.abs(ball.x) <= halfW + 0.15 && Math.abs(ball.z) <= DIMS.halfL + 0.15;
          if (!inBounds) {
            if (!guestPredict) {
              state.events.push({ type: 'out', x: r2(ball.x), z: r2(ball.z), team: ball.lastHitTeam });
              awardPoint(state, 1 - ball.lastHitTeam);
            }
            return;
          }
        }

        if (ball.hazardKind && !guestPredict) {
          spawnHazard(state, {
            x: ball.x,
            z: ball.z,
            radius: ball.hazardRadius || 3.2,
            kind: ball.hazardKind,
            color: ball.powerColor || HAZARD_COLORS[ball.hazardKind] || '#facc15',
            team: ball.lastHitTeam,
            ttl: ball.hazardDur || 7.5,
          });
          ball.hazardKind = null;
        }
      }

      if (ball.bounces >= 2) {
        if (!guestPredict) awardPoint(state, ball.lastHitTeam);
        return;
      }

      // Authentic Surface Bounce Physics per TBRB map & shot spin
      var restitution = court.physics.bounceRestitution * shot.bounceMult;
      var friction = court.physics.friction;
      var grip = court.physics.spinGrip || 1.0;

      if (ball.powerKind === 'high_kick') {
        restitution *= 1.38;
        ball.vy = Math.max(5.5, Math.abs(ball.vy) * restitution);
      } else {
        ball.vy = Math.max(2.0, Math.abs(ball.vy) * restitution);
      }

      if (ball.shot === 'topspin') {
        ball.vx *= 1.07;
        ball.vz *= 1.08 + (ball.charge || 0) * 0.05;
      } else if (ball.shot === 'slice') {
        ball.vz *= 0.86;
        ball.vx += ball.spinX * 0.28 * grip;
      } else if (ball.shot === 'drop') {
        ball.vz *= 0.42;
        ball.vx *= 0.55;
      }

      if (ball.powerKind === 'boomerang') {
        ball.vx += (ball.x >= 0 ? -1 : 1) * 5.2 * grip;
      } else if (ball.powerKind === 'wide_kick') {
        ball.vx += (ball.x >= 0 ? 1 : -1) * 5.0 * grip;
      }

      ball.vx *= friction;
      ball.vz *= friction;
      ball.spinX *= 0.35;
      ball.spinY *= 0.25;

      var nextPred = predictNextBounce(ball);
      ball.targetX = nextPred.x;
      ball.targetZ = nextPred.z;
    }

    // Out-of-arena bounds safety
    if (!guestPredict && (Math.abs(ball.x) > DIMS.boundX + 2.5 || Math.abs(ball.z) > DIMS.boundZ + 2.5)) {
      if (ball.bounces === 0) {
        if (ball.isServe) {
          triggerServeFault(state);
        } else {
          awardPoint(state, 1 - ball.lastHitTeam);
        }
      } else {
        awardPoint(state, ball.lastHitTeam);
      }
    }
  }

  function step(state, inputsBySlot, dt, stepOpts) {
    var stepDt = typeof dt === 'number' && dt > 0 ? dt : FIXED_DT;
    var guestPredict = Boolean(stepOpts && stepOpts.guestPredict);
    var localSlot = (stepOpts && typeof stepOpts.localSlot === 'number') ? stepOpts.localSlot : -1;
    state.events = [];
    state.tick += 1;

    if (state.phase === 'match_over') {
      return state;
    }

    if (state.phase === 'point_over') {
      if (!guestPredict) {
        state.phaseTimer -= stepDt;
        if (state.phaseTimer <= 0) {
          positionPlayersForServe(state);
        }
      }
      return state;
    }

    // Freeze ball & player physics cleanly during hitstop impact frames
    if (state.hitstopT > 0) {
      state.hitstopT = Math.max(0, state.hitstopT - stepDt);
      return state;
    }

    var simDt = stepDt;
    if (state.slowMoT > 0) {
      state.slowMoT = Math.max(0, state.slowMoT - stepDt);
      simDt = stepDt * 0.35;
    }

    stepHazards(state, simDt);

    var rawInputs = inputsBySlot || {};
    var normInputs = [null, null, null, null];

    for (var s = 0; s < 4; s++) {
      var p = state.players[s];
      if (!p.active) continue;
      if (p.isHuman) {
        normInputs[s] = normalizeInput(rawInputs[s]);
      } else if (guestPredict) {
        normInputs[s] = { buttons: 0, stickX: 0, stickY: 0 };
      } else {
        normInputs[s] = computeAiInput(state, p, simDt);
      }
    }

    for (var i = 0; i < 4; i++) {
      var pl = state.players[i];
      if (!pl.active) continue;
      if (guestPredict && i !== localSlot) {
        // Remote players extrapolate smoothly using last known velocity between Host snapshots
        pl.x = clamp(pl.x + pl.vx * simDt * 0.55, -DIMS.boundX, DIMS.boundX);
        pl.z = pl.team === 0
          ? clamp(pl.z + pl.vz * simDt * 0.55, 0.65, DIMS.boundZ)
          : clamp(pl.z + pl.vz * simDt * 0.55, -DIMS.boundZ, -0.65);
        if (pl.swingT > 0) pl.swingT = Math.max(0, pl.swingT - simDt);
        if (pl.diveT > 0) pl.diveT = Math.max(0, pl.diveT - simDt);
        continue;
      }
      stepPlayerMovement(state, pl, normInputs[i], simDt);
    }

    if (state.phase === 'serve_ready') {
      var ctxR = getServeContext(state);
      var srv = ctxR.server;
      var srvIn = normInputs[srv.slot];
      var srvPressed = srvIn.buttons & (~srv.prevButtons);

      state.ball.x = srv.x + 0.32 * ctxR.sideSign;
      state.ball.y = 1.05;
      state.ball.z = srv.z - 0.25 * ctxR.teamSign;

      if ((!guestPredict || srv.slot === localSlot) && hasAnyShotButton(srvPressed)) {
        state.phase = 'serve_toss';
        state.serveGauge = 0;
        state.serveTossTime = 0;
        state.ball.y = 1.15;
        state.ball.vy = TOSS_VY;
      }
    } else if (state.phase === 'serve_toss') {
      var ctxT = getServeContext(state);
      var srvT = ctxT.server;
      var srvTIn = normInputs[srvT.slot];
      var srvTPressed = srvTIn.buttons & (~srvT.prevButtons);

      state.serveTossTime += simDt;
      state.ball.vy -= TOSS_GRAVITY * simDt;
      state.ball.y += state.ball.vy * simDt;
      state.ball.x = srvT.x + 0.32 * ctxT.sideSign;
      state.ball.z = srvT.z - 0.25 * ctxT.teamSign;
      state.serveGauge = clamp(state.serveTossTime / SERVE_GAUGE_DUR, 0, 1);

      var shotChoice = decodeShotFromButtons(srvTPressed) || (hasPowerButton(srvTPressed) ? 'topspin' : null);
      if ((!guestPredict || srvT.slot === localSlot) && shotChoice && state.serveTossTime >= 0.08) {
        executeServeStrike(state, srvT, shotChoice, srvTIn.stickX, srvTIn.stickY);
      } else if (!guestPredict && state.ball.y <= 1.10 && state.ball.vy < 0) {
        state.phase = 'serve_ready';
        state.serveGauge = 0;
        state.serveTossTime = 0;
        state.ball.y = 1.05;
        state.ball.vy = 0;
      }
    } else if (state.phase === 'rally') {
      for (var k = 0; k < 4; k++) {
        var rp = state.players[k];
        if (!rp.active) continue;
        if (guestPredict && k !== localSlot) continue;
        stepRallyPlayerActions(state, rp, normInputs[k], simDt);
      }
      stepBallPhysics(state, simDt, guestPredict);
    }

    for (var m = 0; m < 4; m++) {
      if (state.players[m].active && normInputs[m]) {
        state.players[m].prevButtons = normInputs[m].buttons;
      }
    }

    return state;
  }

  function serializeSnapshot(state, extraOpts) {
    var b = state.ball;
    var sc = state.score;
    var players = [];
    for (var i = 0; i < 4; i++) {
      var pl = state.players[i];
      players.push([
        r2(pl.x),
        r2(pl.z),
        r2(pl.facing),
        r2(pl.charge),
        r2(pl.swingT),
        pl.swingType,
        r2(pl.diveT),
        pl.anim,
        Math.round(pl.power || 0),
        pl.status || 0,
        r2(pl.statusT || 0),
        pl.holdingShot ? 1 : 0,
      ]);
    }

    var snap = {
      t: state.tick,
      ph: state.phase,
      pt: r2(state.phaseTimer),
      sv: state.serverSlot,
      fc: state.faultCount,
      sg: r2(state.serveGauge),
      rc: state.rallyCount || 0,
      hs: r2(state.hitstopT || 0),
      sm: r2(state.slowMoT || 0),
      b: [
        r2(b.x), r2(b.y), r2(b.z),
        r2(b.vx), r2(b.vy), r2(b.vz),
        r2(b.spinX), r2(b.spinY),
        b.shot, b.bounces,
        r2(b.targetX), r2(b.targetZ),
        b.lastHitTeam, b.isServe ? 1 : 0,
        r2(b.flightProgress || 0),
        r2(b.vanishAlpha === undefined ? 1 : b.vanishAlpha),
        b.powerId || 0,
        b.powerColor || 0,
        Math.round(b.speedKmh || 0),
      ],
      p: players,
      sc: {
        p: [sc.points[0], sc.points[1]],
        g: [sc.games[0], sc.games[1]],
        s: [sc.sets[0], sc.sets[1]],
        tb: sc.tiebreak ? 1 : 0,
        w: sc.winnerTeam,
      },
      sp: state.starPoint
        ? [r2(state.starPoint.x), r2(state.starPoint.z), state.starPoint.team]
        : null,
      hz: Array.isArray(state.hazards)
        ? state.hazards.map(function (h) {
            return [
              r2(h.x),
              r2(h.z),
              r2(h.radius),
              HAZARD_CODES[h.kind] !== undefined ? HAZARD_CODES[h.kind] : 0,
              r2(h.ttl),
              h.team,
            ];
          })
        : [],
      ev: (extraOpts && Array.isArray(extraOpts.events))
        ? extraOpts.events.slice()
        : (Array.isArray(state.events) ? state.events.slice() : []),
    };

    if (extraOpts && Array.isArray(extraOpts.ackSeqs)) {
      snap.ak = extraOpts.ackSeqs.slice(0, 4);
    }
    return snap;
  }

  function applySnapshot(localState, snap, localSlot, netOpts) {
    if (!localState || !snap) return localState;

    var prevPhase = localState.phase;
    var rttSec = (netOpts && typeof netOpts.rttMs === 'number')
      ? clamp(netOpts.rttMs * 0.001, 0, 0.25)
      : 0;
    var pendingInputs = (netOpts && Array.isArray(netOpts.pendingInputs)) ? netOpts.pendingInputs : null;

    localState.tick = snap.t;
    localState.phase = snap.ph;
    localState.phaseTimer = snap.pt || 0;
    localState.serverSlot = snap.sv;
    localState.faultCount = snap.fc || 0;
    localState.serveGauge = snap.sg || 0;
    if (snap.rc !== undefined) localState.rallyCount = snap.rc;
    if (snap.hs !== undefined) localState.hitstopT = snap.hs;
    if (snap.sm !== undefined) localState.slowMoT = snap.sm;

    if (Array.isArray(snap.b) && snap.b.length >= 12) {
      var sb = snap.b;
      var lb = localState.ball;
      var oldVisX = lb.x + (lb.renderOffX || 0);
      var oldVisY = lb.y + (lb.renderOffY || 0);
      var oldVisZ = lb.z + (lb.renderOffZ || 0);
      var prevHitTeam = lb.lastHitTeam;

      var newBx = sb[0];
      var newBy = sb[1];
      var newBz = sb[2];
      var newVx = sb[3];
      var newVy = sb[4];
      var newVz = sb[5];

      // Gently extrapolate rally ball forward by half-RTT so Guest perceives ball closer to Host now
      if (snap.ph === 'rally' && rttSec > 0.012 && (localState.hitstopT || 0) <= 0) {
        var lead = Math.min(0.055, rttSec * 0.45);
        newBx = clamp(newBx + newVx * lead, -DIMS.boundX - 1, DIMS.boundX + 1);
        newBz = clamp(newBz + newVz * lead, -DIMS.boundZ - 1, DIMS.boundZ + 1);
        newBy = Math.max(BALL_R, newBy + newVy * lead - 0.5 * GRAVITY * lead * lead);
      }

      lb.x = newBx;
      lb.y = newBy;
      lb.z = newBz;
      lb.vx = newVx;
      lb.vy = newVy;
      lb.vz = newVz;
      lb.spinX = sb[6];
      lb.spinY = sb[7];
      lb.shot = sb[8];
      lb.bounces = sb[9];
      lb.targetX = sb[10];
      lb.targetZ = sb[11];
      if (sb.length >= 14) {
        lb.lastHitTeam = sb[12];
        lb.isServe = Boolean(sb[13]);
      }
      if (sb.length >= 18) {
        lb.flightProgress = sb[14] || 0;
        lb.vanishAlpha = sb[15] === undefined ? 1 : sb[15];
        lb.powerId = sb[16] || null;
        lb.powerColor = sb[17] || null;
      }
      lb.speedKmh = sb.length >= 19 ? (sb[18] || 0) : 0;

      var ballJump = Math.hypot(oldVisX - lb.x, oldVisZ - lb.z);
      if (prevPhase === snap.ph && snap.ph === 'rally' && prevHitTeam === lb.lastHitTeam && ballJump < 3.6) {
        lb.renderOffX = oldVisX - lb.x;
        lb.renderOffY = clamp(oldVisY - lb.y, -1.2, 1.2);
        lb.renderOffZ = oldVisZ - lb.z;
      } else {
        lb.renderOffX = 0;
        lb.renderOffY = 0;
        lb.renderOffZ = 0;
      }
    }

    if (Array.isArray(snap.p)) {
      for (var i = 0; i < 4; i++) {
        var sp = snap.p[i];
        var lp = localState.players[i];
        if (!sp || !lp) continue;

        if (Array.isArray(sp)) {
          var prevVisX = lp.x + (lp.renderOffX || 0);
          var prevVisZ = lp.z + (lp.renderOffZ || 0);
          var sx = sp[0];
          var sz = sp[1];

          if (i === localSlot && lp.isHuman && (localState.phase === 'rally' || localState.phase === 'serve_ready' || localState.phase === 'serve_toss')) {
            // Client-side reconciliation: start from Host authoritative pos & replay unacknowledged local inputs
            var recX = sx;
            var recZ = sz;
            if (pendingInputs && pendingInputs.length > 0 && sp[9] !== 'knockback') {
              var stats = Data.CHARACTERS[lp.character].stats;
              var maxSpd = (6.2 + stats.speed * 0.34) * 1.11;
              var stMult = sp[9] === 'boost' ? 1.42 : ((sp[9] === 'zap' || sp[9] === 'charm') ? 0.56 : 1.0);
              for (var pi = 0; pi < pendingInputs.length; pi++) {
                var pIn = pendingInputs[pi];
                var dtStep = clamp(pIn.dt || FIXED_DT, 0.004, 0.05);
                var holdMult = pIn.holding ? 0.46 : 1.0;
                recX = clamp(recX + pIn.sx * maxSpd * stMult * holdMult * dtStep, -DIMS.boundX, DIMS.boundX);
                recZ = lp.team === 0
                  ? clamp(recZ + pIn.sy * maxSpd * stMult * holdMult * dtStep, 0.65, DIMS.boundZ)
                  : clamp(recZ + pIn.sy * maxSpd * stMult * holdMult * dtStep, -DIMS.boundZ, -0.65);
              }
            }

            var err = Math.hypot(recX - lp.x, recZ - lp.z);
            if (prevPhase !== localState.phase || sp[9] === 'knockback' || err > 2.6) {
              lp.x = recX;
              lp.z = recZ;
              lp.renderOffX = 0;
              lp.renderOffZ = 0;
            } else if (err > 0.14) {
              var prevLx = lp.x;
              var prevLz = lp.z;
              lp.x += (recX - lp.x) * 0.32;
              lp.z += (recZ - lp.z) * 0.32;
              lp.renderOffX = clamp((prevLx - lp.x) + (lp.renderOffX || 0) * 0.5, -1.2, 1.2);
              lp.renderOffZ = clamp((prevLz - lp.z) + (lp.renderOffZ || 0) * 0.5, -1.2, 1.2);
            }
          } else {
            var jumpDist = Math.hypot(sx - prevVisX, sz - prevVisZ);
            if (prevPhase === localState.phase && jumpDist < 3.5) {
              lp.vx = clamp((sx - lp.x) / 0.035, -14, 14);
              lp.vz = clamp((sz - lp.z) / 0.035, -14, 14);
              lp.renderOffX = prevVisX - sx;
              lp.renderOffZ = prevVisZ - sz;
            } else {
              lp.vx = 0;
              lp.vz = 0;
              lp.renderOffX = 0;
              lp.renderOffZ = 0;
            }
            lp.x = sx;
            lp.z = sz;
          }

          lp.facing = sp[2];
          var keepLocalAction = (i === localSlot && lp.isHuman && localState.phase === 'rally' && pendingInputs && pendingInputs.length > 0);
          if (!keepLocalAction || sp[4] > lp.swingT) {
            lp.swingT = sp[4];
            lp.swingType = sp[5];
          }
          if (!keepLocalAction || sp[6] > lp.diveT) {
            lp.diveT = sp[6];
          }
          if (!keepLocalAction || !lp.holdingShot) {
            lp.charge = sp[3];
            lp.holdingShot = sp.length >= 12 ? Boolean(sp[11]) : (lp.charge > 0);
          }
          if (!keepLocalAction) {
            lp.anim = sp[7];
          }
          if (sp.length >= 11) {
            lp.power = sp[8];
            lp.status = sp[9] || null;
            lp.statusT = sp[10] || 0;
          }
        } else {
          if (typeof sp.c === 'number') lp.charge = sp.c;
          if (sp.hs !== undefined) lp.holdingShot = Boolean(sp.hs);
        }
      }
    }

    if (snap.sc) {
      localState.score.points = [snap.sc.p[0], snap.sc.p[1]];
      localState.score.games = [snap.sc.g[0], snap.sc.g[1]];
      localState.score.sets = [snap.sc.s[0], snap.sc.s[1]];
      localState.score.tiebreak = Boolean(snap.sc.tb);
      localState.score.winnerTeam = snap.sc.w === undefined ? null : snap.sc.w;
    }

    if (Array.isArray(snap.sp)) {
      localState.starPoint = {
        x: snap.sp[0],
        z: snap.sp[1],
        team: snap.sp[2],
        active: true,
      };
    } else {
      localState.starPoint = null;
    }

    if (Array.isArray(snap.hz)) {
      localState.hazards = snap.hz.map(function (sh, idx) {
        var kind = HAZARD_KINDS[sh[3]] || 'crater';
        return {
          id: idx + 1,
          x: sh[0],
          z: sh[1],
          radius: sh[2],
          kind: kind,
          color: HAZARD_COLORS[kind] || '#facc15',
          team: sh[5] || 0,
          ttl: sh[4],
          maxTtl: HAZARD_MAX_TTLS[kind] || Math.max(sh[4], 7.5),
        };
      });
    } else {
      localState.hazards = [];
    }

    localState.events = Array.isArray(snap.ev) ? snap.ev.slice() : [];
    return localState;
  }

  var MT_Engine = {
    FIXED_DT: FIXED_DT,
    GRAVITY: GRAVITY,
    createMatchState: createMatchState,
    step: step,
    serializeSnapshot: serializeSnapshot,
    applySnapshot: applySnapshot,
    formatScore: formatScore,
    getServeContext: getServeContext,
    normalizeInput: normalizeInput,
  };

  if (typeof root !== 'undefined' && root) {
    root.MT_Engine = MT_Engine;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MT_Engine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
