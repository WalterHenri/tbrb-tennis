const test = require('node:test');
const assert = require('node:assert/strict');

const Data = require('../public/js/game/data');
const Engine = require('../public/js/game/engine');
const Codec = require('../public/js/input-codec');

const { BTN } = Codec;

function assertFiniteState(state) {
  const b = state.ball;
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'spinX', 'spinY', 'targetX', 'targetZ']) {
    assert.ok(Number.isFinite(b[k]), `ball.${k} must be finite, got ${b[k]}`);
  }
  for (const p of state.players) {
    for (const k of ['x', 'z', 'vx', 'vz', 'facing', 'charge', 'swingT', 'diveT']) {
      assert.ok(Number.isFinite(p[k]), `player[${p.slot}].${k} must be finite, got ${p[k]}`);
    }
  }
}

test('MT_Data exposes larger court dims, updated colors, and all 5 TBRB roosters with hazard specs', () => {
  assert.deepEqual(Data.COURT_DIMS, {
    singlesHalfW: 4.70,
    doublesHalfW: 6.25,
    halfL: 13.40,
    serviceZ: 7.25,
    netHeight: 0.95,
    netPostHeight: 1.07,
    boundX: 9.6,
    boundZ: 17.2,
    ballRadius: 0.20,
  });

  assert.equal(Data.CHARACTER_LIST.length, 5);
  assert.deepEqual(Object.keys(Data.CHARACTERS), ['sniper', 'kalsa', 'bota', 'bruxo', 'peste']);

  const expectedHazards = {
    sniper: { hazardKind: 'crater', hazardRadius: 2.9, hazardDur: 7.5 },
    kalsa: { hazardKind: 'ice', hazardRadius: 3.7, hazardDur: 8.2 },
    bota: { hazardKind: 'mud', hazardRadius: 3.2, hazardDur: 7.5 },
    bruxo: { hazardKind: 'fire', hazardRadius: 3.5, hazardDur: 8.0 },
    peste: { hazardKind: 'poison', hazardRadius: 3.9, hazardDur: 8.5 },
  };

  const powerIds = new Set();
  for (const ch of Data.CHARACTER_LIST) {
    assert.ok(['allround', 'power', 'speed', 'technique', 'tricky'].includes(ch.type));
    for (const stat of ['speed', 'power', 'spin', 'reach', 'control']) {
      assert.ok(ch.stats[stat] >= 1 && ch.stats[stat] <= 10);
    }
    assert.ok(ch.sprites);
    assert.equal(ch.sprites.front, `./assets/sprites/${ch.id}_front.png`);
    assert.equal(ch.sprites.back, `./assets/sprites/${ch.id}_back.png`);
    assert.equal(ch.sprites.swing, `./assets/sprites/${ch.id}_swing.png`);
    assert.equal(ch.sprites.run1, `./assets/sprites/${ch.id}_run1.png`);
    assert.equal(ch.sprites.run2, `./assets/sprites/${ch.id}_run2.png`);
    assert.equal(ch.sprites.dive, `./assets/sprites/${ch.id}_dive.png`);
    assert.equal(ch.sprites.portrait, `./assets/sprites/${ch.id}_portrait.png`);
    assert.ok(ch.tagline);
    assert.ok(ch.power && ch.power.id && ch.power.name && ch.power.icon && ch.power.color && ch.power.kind && ch.power.desc);
    assert.equal(ch.power.hazardKind, expectedHazards[ch.id].hazardKind);
    assert.equal(ch.power.hazardRadius, expectedHazards[ch.id].hazardRadius);
    assert.equal(ch.power.hazardDur, expectedHazards[ch.id].hazardDur);
    powerIds.add(ch.power.id);
  }
  assert.equal(powerIds.size, 5);

  assert.equal(Data.COURTS.shopping.colors.surface, '#1e40af');
  assert.equal(Data.COURTS.shopping.colors.outer, '#38bdf8');
  assert.equal(Data.COURTS.itabaiana.colors.surface, '#2f9e44');
  assert.equal(Data.COURTS.itabaiana.colors.outer, '#1e7e34');
  assert.equal(Data.COURTS.faroeste.colors.surface, '#c45b2c');
  assert.equal(Data.COURTS.faroeste.colors.outer, '#8f3f1d');
  assert.equal(Data.COURTS.ceasa.colors.surface, '#3b4252');
  assert.equal(Data.COURTS.ceasa.colors.outer, '#242933');
  assert.equal(Data.COURTS.fazenda.colors.surface, '#4a281d');
  assert.equal(Data.COURTS.fazenda.colors.outer, '#2b1410');

  assert.deepEqual(Object.keys(Data.COURTS), ['shopping', 'faroeste', 'itabaiana', 'ceasa', 'fazenda']);
  for (const ct of Data.COURT_LIST) {
    assert.ok(ct.physics.speedMult > 0);
    assert.ok(ct.physics.bounceRestitution > 0);
    assert.ok(ct.physics.spinGrip > 0);
    assert.ok(ct.physics.friction > 0);
    assert.ok(ct.physics.powerChargeMult > 0);
    assert.ok(ct.physics.airDrag > 0);
    assert.equal(ct.backdrop, `./assets/maps/${ct.id}.jpg`);
    assert.ok(ct.speedLabel && ct.speedRating >= 1 && ct.badge);
    assert.ok(ct.colors.surface && ct.colors.stadiumWall);
  }

  assert.equal(Data.CREDITS.studio, 'Shelby LTDA');
  assert.equal(Data.CREDITS.subtitle, 'A game from the wild Sergipe');
  assert.equal(Data.CREDITS.producer, 'Kauã Brocador da Mota');
  assert.equal(Data.CREDITS.executiveProducer, 'Walter Henrique Doideira');
  assert.ok(Data.CREDITS.disclaimer.includes('1037/2020'));
  assert.equal(Data.CREDITS.instagram, 'https://www.instagram.com/tbrb.c/');

  assert.deepEqual(Object.keys(Data.SHOT_TYPES), ['topspin', 'slice', 'flat', 'lob', 'drop', 'smash', 'power']);
  assert.deepEqual(Object.keys(Data.MATCH_PRESETS), ['quick', 'short', 'standard', 'tiebreak']);
});

test('All 5 TBRB maps have strictly distinct ball speeds: faroeste < ceasa < shopping < fazenda < itabaiana', () => {
  function measureBallLaunchSpeed(courtId) {
    const st = Engine.createMatchState({
      mode: 'singles',
      courtId,
      players: [
        { slot: 0, character: 'kalsa', isHuman: true },
        { slot: 1, character: 'sniper', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[0].x = 0;
    st.players[0].z = 8.5;
    st.ball.x = 0;
    st.ball.y = 1.05;
    st.ball.z = 8.2;
    st.ball.vx = 0;
    st.ball.vy = -0.5;
    st.ball.vz = 4.0;
    st.ball.lastHitTeam = 1;
    st.ball.isServe = false;

    Engine.step(st, { 0: { buttons: BTN.A, stickX: 0, stickY: -0.8 } }, Engine.FIXED_DT);
    const launchSpeed = Math.hypot(st.ball.vx, st.ball.vz);

    let ticks = 0;
    st.hitstopT = 0;
    for (let i = 0; i < 240; i++) {
      Engine.step(st, {}, Engine.FIXED_DT);
      ticks += 1;
      if (st.events.some((e) => e.type === 'bounce')) break;
    }
    return { launchSpeed, flightTime: ticks * Engine.FIXED_DT };
  }

  const res = {};
  for (const id of ['faroeste', 'ceasa', 'shopping', 'fazenda', 'itabaiana']) {
    res[id] = measureBallLaunchSpeed(id);
  }

  assert.ok(res.faroeste.launchSpeed < res.ceasa.launchSpeed, 'faroeste < ceasa');
  assert.ok(res.ceasa.launchSpeed < res.shopping.launchSpeed, 'ceasa < shopping');
  assert.ok(res.shopping.launchSpeed < res.fazenda.launchSpeed, 'shopping < fazenda');
  assert.ok(res.fazenda.launchSpeed < res.itabaiana.launchSpeed, 'fazenda < itabaiana');

  assert.ok(res.faroeste.flightTime > res.ceasa.flightTime);
  assert.ok(res.ceasa.flightTime > res.shopping.flightTime);
  assert.ok(res.shopping.flightTime > res.fazenda.flightTime);
  assert.ok(res.fazenda.flightTime > res.itabaiana.flightTime);
});

test('Natural Hold-to-Power: holding BTN.A for 0.65s produces higher charge & significantly faster ball than 0.05s quick tap', () => {
  // 1) Quick 0.05s tap (3 frames) when ball is inside reach zone (1.3m away)
  const tapState = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'kalsa', isHuman: true },
      { slot: 1, character: 'bota', isHuman: true },
    ],
  });
  tapState.phase = 'rally';
  tapState.players[0].x = 0;
  tapState.players[0].z = 9.0;
  tapState.ball.x = 0;
  tapState.ball.y = 1.1;
  tapState.ball.z = 7.7; // 1.3m in front of player (inside reach, outside point-blank 0.65m)
  tapState.ball.vx = 0;
  tapState.ball.vy = -0.3;
  tapState.ball.vz = 3.0;
  tapState.ball.lastHitTeam = 1;
  tapState.ball.isServe = false;

  // Hold BTN.A for 3 frames (~0.05s) then release
  for (let i = 0; i < 3; i++) {
    Engine.step(tapState, { 0: { buttons: BTN.A, stickX: 0, stickY: -0.7 } }, Engine.FIXED_DT);
  }
  Engine.step(tapState, { 0: { buttons: 0, stickX: 0, stickY: -0.7 } }, Engine.FIXED_DT);

  const tapHit = tapState.events.find((e) => e.type === 'hit' && e.slot === 0);
  assert.ok(tapHit, 'quick tap must execute hit on release');
  assert.ok(tapHit.charge >= 0.08 && tapHit.charge <= 0.20, `quick tap charge should be 0.08..0.20, got ${tapHit.charge}`);
  const tapSpeed = Math.hypot(tapState.ball.vx, tapState.ball.vz);

  // 2) Hold BTN.A for 0.65s (39 frames) while ball approaches, then release (or sweet-spot auto-impact)
  const holdState = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'kalsa', isHuman: true },
      { slot: 1, character: 'bota', isHuman: true },
    ],
  });
  holdState.phase = 'rally';
  holdState.players[0].x = 0;
  holdState.players[0].z = 9.0;
  holdState.ball.x = 0;
  holdState.ball.y = 1.6;
  holdState.ball.z = -1.2; // ~10.2m away, reaches strike zone after ~0.65s of charging
  holdState.ball.vx = 0;
  holdState.ball.vy = 2.8;
  holdState.ball.vz = 11.8;
  holdState.ball.targetX = 0;
  holdState.ball.targetZ = 9.0;
  holdState.ball.lastHitTeam = 1;
  holdState.ball.isServe = false;

  let holdHit = null;
  let sawChargeReady = false;
  for (let i = 0; i < 39; i++) {
    Engine.step(holdState, { 0: { buttons: BTN.A, stickX: 0, stickY: -0.7 } }, Engine.FIXED_DT);
    if (holdState.events.some((e) => e.type === 'charge_ready' && e.slot === 0)) {
      sawChargeReady = true;
    }
    const h = holdState.events.find((e) => e.type === 'hit' && e.slot === 0);
    if (h) {
      holdHit = h;
      break;
    }
  }
  if (!holdHit) {
    assert.ok(holdState.players[0].holdingShot, 'player must be holdingShot while charging');
    assert.ok(holdState.players[0].charge >= 0.75, `expected charge >= 0.75 after 0.65s hold, got ${holdState.players[0].charge}`);
    // Release to strike (or advance slightly into strike zone)
    Engine.step(holdState, { 0: { buttons: 0, stickX: 0, stickY: -0.7 } }, Engine.FIXED_DT);
    for (let i = 0; i < 15 && !holdHit; i++) {
      holdHit = holdState.events.find((e) => e.type === 'hit' && e.slot === 0);
      if (!holdHit) Engine.step(holdState, { 0: { buttons: 0, stickX: 0, stickY: -0.7 } }, Engine.FIXED_DT);
    }
  }

  assert.ok(sawChargeReady, 'holding past 0.72 must emit charge_ready event');
  assert.ok(holdHit, '0.65s held shot must execute hit');
  assert.ok(holdHit.charge >= 0.72, `held shot charge must be >= 0.72, got ${holdHit.charge}`);
  const holdSpeed = Math.hypot(holdState.ball.vx, holdState.ball.vz);

  assert.ok(
    holdSpeed > tapSpeed * 1.22,
    `0.65s held shot (${holdSpeed.toFixed(2)} m/s) must be significantly faster than 0.05s tap (${tapSpeed.toFixed(2)} m/s)`
  );
});

test('All 5 TBRB rooster signature powers activate at 100% gauge with unique physics & statuses', () => {
  // 1) sniper: awp_shot (corner_seek) -> targets open corner fast
  {
    const st = Engine.createMatchState({
      mode: 'singles',
      courtId: 'shopping',
      players: [
        { slot: 0, character: 'sniper', isHuman: true },
        { slot: 1, character: 'kalsa', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[0].power = 100;
    st.players[0].x = 0;
    st.players[0].z = 8.5;
    st.players[1].x = 2.6;
    st.players[1].z = -9.0;
    st.ball.x = 0;
    st.ball.y = 1.1;
    st.ball.z = 8.2;
    st.ball.lastHitTeam = 1;
    st.ball.isServe = false;

    Engine.step(st, { 0: { buttons: BTN.R, stickX: 0, stickY: 0 } }, Engine.FIXED_DT);
    assert.equal(st.players[0].power, 0);
    assert.equal(st.ball.powerId, 'awp_shot');
    assert.ok(st.ball.speedKmh >= 175 && st.ball.speedKmh <= 245, `sniper power speedKmh should be 175..245, got ${st.ball.speedKmh}`);
    assert.ok(st.ball.targetX < -2.5, `sniper must seek open left corner (< -2.5), got ${st.ball.targetX}`);
    assert.ok(st.events.some((e) => e.type === 'power_shot' && e.powerId === 'awp_shot'));
    assert.equal(st.events.some((e) => e.type === 'call'), false, 'power shot must NOT emit call popup spam');

    // Bounce on opponent half spawns crater hazard
    st.hitstopT = 0;
    st.slowMoT = 0;
    let spawnedCrater = false;
    for (let i = 0; i < 180; i++) {
      Engine.step(st, {}, Engine.FIXED_DT);
      if (st.events.some((e) => e.type === 'hazard_spawn' && e.kind === 'crater')) {
        spawnedCrater = true;
        break;
      }
    }
    assert.equal(spawnedCrater, true, 'sniper power bounce must spawn crater hazard');
    assert.equal(st.hazards.length, 1);
    assert.equal(st.hazards[0].kind, 'crater');
    assert.equal(st.hazards[0].radius, 2.9);
  }

  // 2) kalsa: belt_whip (mega_curve) -> extreme lateral spinX
  {
    const st = Engine.createMatchState({
      mode: 'singles',
      courtId: 'ceasa',
      players: [
        { slot: 0, character: 'kalsa', isHuman: true },
        { slot: 1, character: 'sniper', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[0].power = 100;
    st.players[0].x = 1.2;
    st.players[0].z = 8.5;
    st.ball.x = 1.2;
    st.ball.y = 1.1;
    st.ball.z = 8.2;
    st.ball.lastHitTeam = 1;
    st.ball.isServe = false;

    Engine.step(st, { 0: { buttons: BTN.R, stickX: 0, stickY: -0.6 } }, Engine.FIXED_DT);
    assert.equal(st.ball.powerId, 'belt_whip');
    assert.ok(Math.abs(st.ball.spinX) > 10, `kalsa mega_curve spinX should be strong, got ${st.ball.spinX}`);
  }

  // 3) bota: boot_turbo (self_boost) -> boost status for 4.0s
  {
    const st = Engine.createMatchState({
      mode: 'singles',
      players: [
        { slot: 0, character: 'bota', isHuman: true },
        { slot: 1, character: 'sniper', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[0].power = 100;
    st.players[0].x = 0.5;
    st.players[0].z = 8.5;
    st.ball.x = 0.5;
    st.ball.y = 1.1;
    st.ball.z = 8.2;
    st.ball.lastHitTeam = 1;
    st.ball.isServe = false;

    Engine.step(st, { 0: { buttons: BTN.R, stickX: 0, stickY: -0.5 } }, Engine.FIXED_DT);
    assert.equal(st.ball.powerId, 'boot_turbo');
    assert.equal(st.players[0].status, 'boost');
    assert.ok(st.players[0].statusT >= 4.8);
  }

  // 4) bruxo: wingardium_ghost (vanish) -> vanishes mid-flight & S-curve shifts
  {
    const st = Engine.createMatchState({
      mode: 'singles',
      players: [
        { slot: 0, character: 'bruxo', isHuman: true },
        { slot: 1, character: 'sniper', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[0].power = 100;
    st.players[0].x = 0.2;
    st.players[0].z = 8.5;
    st.ball.x = 0.2;
    st.ball.y = 1.1;
    st.ball.z = 8.2;
    st.ball.lastHitTeam = 1;
    st.ball.isServe = false;

    Engine.step(st, { 0: { buttons: BTN.R, stickX: 0.2, stickY: -0.7 } }, Engine.FIXED_DT);
    assert.equal(st.ball.powerId, 'wingardium_ghost');

    let minAlpha = 1;
    for (let i = 0; i < 120; i++) {
      Engine.step(st, {}, Engine.FIXED_DT);
      minAlpha = Math.min(minAlpha, st.ball.vanishAlpha);
      if (st.ball.bounces >= 1) break;
    }
    assert.ok(minAlpha < 0.3, `bruxo vanish power must drop vanishAlpha below 0.3, got ${minAlpha}`);
  }

  // 5) peste: plague_swarm (mega_knockback) -> knocks back returning opponent
  {
    const st = Engine.createMatchState({
      mode: 'singles',
      players: [
        { slot: 0, character: 'peste', isHuman: true },
        { slot: 1, character: 'kalsa', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[0].power = 100;
    st.players[0].x = 0;
    st.players[0].z = 8.5;
    st.ball.x = 0;
    st.ball.y = 1.1;
    st.ball.z = 8.2;
    st.ball.lastHitTeam = 1;
    st.ball.isServe = false;

    Engine.step(st, { 0: { buttons: BTN.R, stickX: 0, stickY: -0.5 } }, Engine.FIXED_DT);
    assert.equal(st.ball.powerId, 'plague_swarm');
    assert.equal(st.ball.impactEffect, 'mega_knockback');

    st.hitstopT = 0;
    st.slowMoT = 0;
    st.players[1].swingCooldown = 0;
    st.players[1].x = 0;
    st.players[1].z = -8.5;
    st.ball.x = 0;
    st.ball.y = 1.1;
    st.ball.z = -8.2;
    st.ball.lastHitTeam = 0;

    Engine.step(st, { 1: { buttons: BTN.A, stickX: 0, stickY: 0.5 } }, Engine.FIXED_DT);
    assert.equal(st.players[1].status, 'knockback');
    assert.ok(st.players[1].knockbackVz < -11, `peste knockback impulse must be strong (<-11), got ${st.players[1].knockbackVz}`);

    // After knockback expires, pending zap stun activates
    for (let i = 0; i < 40; i++) {
      Engine.step(st, {}, Engine.FIXED_DT);
      if (st.players[1].status === 'zap') break;
    }
    assert.equal(st.players[1].status, 'zap');
    assert.ok(st.players[1].statusT >= 1.5);
  }
});

test('Serve toss, scoring progression (15-30-40-Deuce-Advantage-Game-Set-Match), and AI simulation', () => {
  const st = Engine.createMatchState({
    mode: 'singles',
    courtId: 'itabaiana',
    presetId: 'standard',
    players: [
      { slot: 0, character: 'sniper', isHuman: true },
      { slot: 1, character: 'peste', isHuman: true },
    ],
  });

  // Serve toss -> strike into opponent box without NICE SERVE / MAX SERVE call spam
  Engine.step(st, { 0: { buttons: BTN.A, stickX: 0, stickY: 0 } }, Engine.FIXED_DT);
  assert.equal(st.phase, 'serve_toss');

  let serveCallCount = 0;
  for (let i = 0; i < 60; i++) {
    if (st.serveGauge >= 0.85) {
      Engine.step(st, { 0: { buttons: BTN.A | BTN.B, stickX: 0, stickY: -1 } }, Engine.FIXED_DT);
      serveCallCount = st.events.filter((e) => e.type === 'call').length;
      break;
    }
    Engine.step(st, {}, Engine.FIXED_DT);
  }
  assert.equal(st.phase, 'rally');
  assert.equal(serveCallCount, 0, 'nice/max serve must NOT emit call spam');

  const collectedCalls = [];
  function scorePointFor(team) {
    st.hitstopT = 0;
    st.slowMoT = 0;
    st.phase = 'rally';
    st.ball.isServe = false;
    st.ball.lastHitTeam = team;
    st.ball.bounces = 1;
    st.ball.x = 0;
    st.ball.y = 0.20;
    st.ball.z = team === 0 ? -5.0 : 5.0;
    st.ball.vy = -5.0;
    Engine.step(st, {}, Engine.FIXED_DT);
    for (const ev of st.events) {
      if (ev.type === 'call') collectedCalls.push(ev.text);
    }
    for (let i = 0; i < 100 && st.phase === 'point_over'; i++) {
      Engine.step(st, {}, Engine.FIXED_DT);
    }
  }

  scorePointFor(0);
  assert.equal(Engine.formatScore(st).teamAPts, '15');
  scorePointFor(0);
  assert.equal(Engine.formatScore(st).teamAPts, '30');
  scorePointFor(0);
  assert.equal(Engine.formatScore(st).teamAPts, '40');
  assert.equal(collectedCalls.length, 0, 'routine point scores 15/30/40 must NOT emit call spam');

  scorePointFor(1);
  scorePointFor(1);
  scorePointFor(1);
  let fmt = Engine.formatScore(st);
  assert.equal(fmt.isDeuce, true);
  assert.equal(fmt.teamAPts, '40');
  assert.equal(fmt.teamBPts, '40');
  assert.ok(collectedCalls.includes('DEUCE!'));

  const callsBeforeAd = collectedCalls.length;
  scorePointFor(0);
  fmt = Engine.formatScore(st);
  assert.equal(fmt.teamAPts, 'AD');
  assert.equal(collectedCalls.length, callsBeforeAd, 'ADVANTAGE must NOT emit call spam');

  scorePointFor(0);
  assert.deepEqual(st.score.games, [1, 0]);
  assert.equal(st.serverSlot, 1);
  assert.ok(collectedCalls.includes('GAME!'));

  st.score.games = [6, 5];
  st.score.points = [0, 3];
  scorePointFor(1);
  assert.equal(st.score.tiebreak, true);
  assert.ok(collectedCalls.includes('TIEBREAK!'));

  st.score.points = [6, 5];
  scorePointFor(0);
  assert.equal(st.phase, 'match_over');
  assert.equal(st.score.winnerTeam, 0);
  assert.deepEqual(st.score.sets, [1, 0]);
  assert.ok(collectedCalls.includes('GAME, SET & MATCH!'));

  // AI vs AI 20s headless simulation
  const aiSt = Engine.createMatchState({
    mode: 'doubles',
    courtId: 'fazenda',
    presetId: 'standard',
    difficulty: 'hard',
  });
  let totalHits = 0;
  for (let t = 0; t < 1200; t++) {
    Engine.step(aiSt, {}, Engine.FIXED_DT);
    assertFiniteState(aiSt);
    totalHits += aiSt.events.filter((e) => e.type === 'hit').length;
    if (aiSt.phase === 'match_over') break;
  }
  assert.ok(totalHits >= 4, `AI vs AI should produce rally hits, got ${totalHits}`);
});

test('Snapshot serializeSnapshot & applySnapshot round-trips charge, holdingShot, speedKmh, and hazards', () => {
  const hostState = Engine.createMatchState({
    mode: 'doubles',
    courtId: 'fazenda',
    presetId: 'short',
    players: [
      { slot: 0, character: 'sniper', isHuman: true },
      { slot: 1, character: 'peste', isHuman: true },
      { slot: 2, character: 'kalsa', isHuman: false },
      { slot: 3, character: 'bota', isHuman: false },
    ],
  });

  hostState.phase = 'rally';
  hostState.players[0].charge = 0.78;
  hostState.players[0].holdingShot = true;
  hostState.players[2].charge = 0.42;
  hostState.players[2].holdingShot = false;
  hostState.ball.x = 2.3456;
  hostState.ball.y = 1.8765;
  hostState.ball.z = -4.321;
  hostState.ball.shot = 'slice';
  hostState.ball.speedKmh = 142;
  hostState.starPoint = { x: -1.5, z: 7.2, team: 0, active: true };
  hostState.score.points = [2, 1];
  hostState.score.games = [1, 0];

  const compactSnap = Engine.serializeSnapshot(hostState);
  const jsonBytes = JSON.stringify(compactSnap).length;
  assert.ok(jsonBytes < 460, `snapshot should be compact (<460 bytes), got ${jsonBytes}`);

  hostState.hazards = [
    { id: 1, x: -2.1, z: -8.4, radius: 3.7, kind: 'ice', color: '#06b6d4', team: 0, ttl: 6.4, maxTtl: 8.2 },
    { id: 2, x: 1.5, z: 7.1, radius: 3.9, kind: 'poison', color: '#ef4444', team: 1, ttl: 7.2, maxTtl: 8.5 },
  ];
  const snap = Engine.serializeSnapshot(hostState);

  const guestState = Engine.createMatchState({
    mode: 'doubles',
    courtId: 'fazenda',
    presetId: 'short',
    players: [
      { slot: 0, character: 'sniper', isHuman: true },
      { slot: 1, character: 'peste', isHuman: true },
      { slot: 2, character: 'kalsa', isHuman: false },
      { slot: 3, character: 'bota', isHuman: false },
    ],
  });

  Engine.applySnapshot(guestState, snap, 1);

  assert.equal(guestState.phase, 'rally');
  assert.equal(guestState.ball.shot, 'slice');
  assert.equal(guestState.ball.x, 2.35);
  assert.equal(guestState.ball.speedKmh, 142);
  assert.equal(guestState.players[0].charge, 0.78);
  assert.equal(guestState.players[0].holdingShot, true);
  assert.equal(guestState.players[2].charge, 0.42);
  assert.equal(guestState.players[2].holdingShot, false);
  assert.deepEqual(guestState.score.points, [2, 1]);
  assert.deepEqual(guestState.score.games, [1, 0]);
  assert.ok(guestState.starPoint && guestState.starPoint.active);
  assert.equal(guestState.hazards.length, 2);
  assert.equal(guestState.hazards[0].kind, 'ice');
  assert.equal(guestState.hazards[0].radius, 3.7);
  assert.equal(guestState.hazards[0].ttl, 6.4);
  assert.equal(guestState.hazards[0].team, 0);
  assert.equal(guestState.hazards[1].kind, 'poison');
  assert.equal(guestState.hazards[1].team, 1);
});

test('All shot types clear net, Smash fires 100% Special, 50% defense is removed, and movement combos trigger Drop & Dive', () => {
  const shotCases = [
    { name: 'topspin', btn: BTN.A, aimY: -0.7, star: false },
    { name: 'slice', btn: BTN.B, aimY: -0.5, star: false },
    { name: 'flat', btn: BTN.A | BTN.B, aimY: -0.8, star: false },
    { name: 'lob', btn: BTN.CUP, aimY: -0.6, star: false, expectStar: true },
    { name: 'drop', btn: BTN.B, aimY: 0.85, star: false }, // Dynamic Combo: stick back + Slice = Drop!
    { name: 'smash', btn: BTN.A | BTN.B, aimY: -0.8, star: true },
  ];

  for (const sc of shotCases) {
    const st = Engine.createMatchState({
      mode: 'singles',
      courtId: 'shopping',
      players: [
        { slot: 0, character: 'sniper', isHuman: true },
        { slot: 1, character: 'kalsa', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[0].x = 0.2;
    st.players[0].z = 8.5;
    st.ball.x = 0.3;
    st.ball.y = sc.star ? 2.25 : 1.05;
    st.ball.z = 8.2;
    st.ball.vx = 0;
    st.ball.vy = -1.0;
    st.ball.vz = 5.0;
    st.ball.lastHitTeam = 1;
    st.ball.isServe = false;
    if (sc.star) {
      st.starPoint = { x: 0.2, z: 8.5, team: 0, active: true };
    }

    Engine.step(st, { 0: { buttons: sc.btn, stickX: 0.4, stickY: sc.aimY } }, Engine.FIXED_DT);
    const hitEv = st.events.find((e) => e.type === 'hit');
    assert.ok(hitEv, `expected hit event for ${sc.name}`);
    assert.equal(hitEv.shot, sc.name);
    if (sc.expectStar) {
      assert.ok(st.starPoint && st.starPoint.active && st.starPoint.team === 1);
    }

    let crossedNet = false;
    let hitNet = false;
    for (let i = 0; i < 180; i++) {
      Engine.step(st, {}, Engine.FIXED_DT);
      if (st.events.some((e) => e.type === 'net')) hitNet = true;
      if (st.ball.z < -0.5) crossedNet = true;
      if (st.events.some((e) => e.type === 'bounce')) break;
    }
    assert.equal(hitNet, false, `${sc.name} should clear net cleanly`);
    assert.equal(crossedNet, true, `${sc.name} must cross into opponent court`);
  }

  // 1) Smash (BTN.A | BTN.B) at 100% power fires Signature Power Special automatically!
  const smashPwrSt = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'sniper', isHuman: true },
      { slot: 1, character: 'kalsa', isHuman: true },
    ],
  });
  smashPwrSt.phase = 'rally';
  smashPwrSt.players[0].power = 100;
  smashPwrSt.players[0].x = 0;
  smashPwrSt.players[0].z = 8.5;
  smashPwrSt.ball.x = 0;
  smashPwrSt.ball.y = 1.1;
  smashPwrSt.ball.z = 8.2;
  smashPwrSt.ball.lastHitTeam = 1;
  smashPwrSt.ball.isServe = false;

  Engine.step(smashPwrSt, { 0: { buttons: BTN.A | BTN.B, stickX: 0, stickY: -0.7 } }, Engine.FIXED_DT);
  assert.equal(smashPwrSt.players[0].power, 0);
  assert.equal(smashPwrSt.ball.powerId, 'awp_shot');
  assert.ok(smashPwrSt.events.some((e) => e.type === 'power_shot' && e.powerId === 'awp_shot'));

  // 2) 50% Defensive Power Save is REMOVED (power stays untouched)
  const noDefSt = Engine.createMatchState({
    mode: 'singles',
    courtId: 'faroeste',
    players: [
      { slot: 0, character: 'bota', isHuman: true },
      { slot: 1, character: 'peste', isHuman: true },
    ],
  });
  noDefSt.phase = 'rally';
  noDefSt.players[0].power = 60;
  noDefSt.players[0].x = -3.0;
  noDefSt.players[0].z = 9.0;
  noDefSt.ball.x = 2.0;
  noDefSt.ball.y = 0.85;
  noDefSt.ball.z = 8.5;
  noDefSt.ball.vz = 6.0;
  noDefSt.ball.lastHitTeam = 1;
  noDefSt.ball.bounces = 1;
  noDefSt.ball.isServe = false;

  Engine.step(noDefSt, { 0: { buttons: BTN.R, stickX: 0, stickY: 0 } }, Engine.FIXED_DT);
  assert.equal(noDefSt.players[0].power, 60, '50% defensive power save must be removed');
  assert.equal(noDefSt.events.some((e) => e.type === 'defensive_save'), false);

  // 3) Dynamic Movement Combo Dive: moving toward a distant incoming ball + pressing attack triggers dive
  const diveSt = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'kalsa', isHuman: true },
      { slot: 1, character: 'peste', isHuman: true },
    ],
  });
  diveSt.phase = 'rally';
  diveSt.players[0].x = -2.5;
  diveSt.players[0].z = 9.0;
  diveSt.ball.x = 2.0; // 4.5m away (outside normal reach, inside combo dive zone)
  diveSt.ball.y = 1.0;
  diveSt.ball.z = 8.8;
  diveSt.ball.vz = 4.0;
  diveSt.ball.lastHitTeam = 1;
  diveSt.ball.isServe = false;

  Engine.step(diveSt, { 0: { buttons: BTN.A, stickX: 1, stickY: 0 } }, Engine.FIXED_DT);
  assert.ok(diveSt.players[0].diveT > 0.3, 'moving toward distant ball + attack must trigger combo dive');
  assert.ok(diveSt.events.some((e) => e.type === 'dive' && e.slot === 0));

  // 4) Multiplayer Lag Compensation + Guest Safe Prediction
  const lagSt = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'sniper', isHuman: true },
      { slot: 1, character: 'bota', isHuman: true },
    ],
  });
  lagSt.phase = 'rally';
  lagSt.players[1].x = 0;
  lagSt.players[1].z = -9.0;
  lagSt.players[1].netLatencySec = 0.08; // ~160ms RTT guest
  lagSt.ball.x = 0;
  lagSt.ball.y = 1.1;
  lagSt.ball.z = -9.2;
  lagSt.ball.vx = 0;
  lagSt.ball.vy = -0.2;
  lagSt.ball.vz = -18.0;
  lagSt.ball.lastHitTeam = 0;
  lagSt.ball.isServe = false;

  // Advance 4 ticks so ball flies past guest by ~1.2m while recording ballHistory, then guest presses hit!
  for (let i = 0; i < 4; i++) {
    Engine.step(lagSt, {}, Engine.FIXED_DT);
  }
  // Ball is now further away, yet lag compensation rewinds to when guest pressed!
  lagSt.ball.z = -12.6;
  Engine.step(lagSt, { 1: { buttons: BTN.A, stickX: 0, stickY: 0.7 } }, Engine.FIXED_DT);
  assert.ok(lagSt.events.some((e) => e.type === 'hit' && e.slot === 1), 'lag-compensated guest hit must connect');

  // Guest prediction must never locally award points before Host confirms
  const predSt = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'sniper', isHuman: true },
      { slot: 1, character: 'kalsa', isHuman: true },
    ],
  });
  predSt.phase = 'rally';
  predSt.ball.lastHitTeam = 0;
  predSt.ball.bounces = 1;
  predSt.ball.x = 0;
  predSt.ball.y = 0.2;
  predSt.ball.z = -5.0;
  predSt.ball.vy = -5.0;
  predSt.ball.isServe = false;
  Engine.step(predSt, {}, Engine.FIXED_DT, { guestPredict: true, localSlot: 1 });
  assert.equal(predSt.phase, 'rally', 'guestPredict must not locally transition to point_over');
  assert.deepEqual(predSt.score.points, [0, 0]);

  // 5) Over-aiming wide or deep at high charge genuinely sends the ball OUT of bounds!
  const outWideSt = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'peste', isHuman: true },
      { slot: 1, character: 'sniper', isHuman: true },
    ],
  });
  outWideSt.phase = 'rally';
  outWideSt.players[0].x = 0;
  outWideSt.players[0].z = 9.0;
  outWideSt.players[0].charge = 0.95;
  outWideSt.players[0].holdingShot = true;
  outWideSt.players[0].chargeType = 'flat';
  outWideSt.ball.x = 0;
  outWideSt.ball.y = 1.1;
  outWideSt.ball.z = 8.6;
  outWideSt.ball.lastHitTeam = 1;
  outWideSt.ball.isServe = false;

  // Release fully charged Flat aimed hard wide right -> must land OUT past singlesHalfW (4.70m)
  Engine.step(outWideSt, { 0: { buttons: 0, stickX: 1.0, stickY: -0.2 } }, Engine.FIXED_DT);
  assert.ok(outWideSt.ball.targetX > Data.COURT_DIMS.singlesHalfW + 0.35, `over-charged full-wide shot must target OUT (>5.05m), got ${outWideSt.ball.targetX}`);
  outWideSt.hitstopT = 0;
  let sawOut = false;
  for (let i = 0; i < 180; i++) {
    Engine.step(outWideSt, {}, Engine.FIXED_DT);
    if (outWideSt.events.some((e) => e.type === 'out')) {
      sawOut = true;
      break;
    }
  }
  assert.equal(sawOut, true, 'wide over-charged shot must bounce OUT and emit out event');
  assert.equal(outWideSt.score.points[1], 1, 'opponent must win point on OUT');
});

test('Elemental court hazards slow opponents, decay by ttl, and power point emits power_point_replay with phaseTimer >= 2.4', () => {
  // 1) Hazard slowdown & ice traction vs normal movement
  function measureDistInHazard(hazardKind) {
    const st = Engine.createMatchState({
      mode: 'singles',
      courtId: 'shopping',
      players: [
        { slot: 0, character: 'sniper', isHuman: true },
        { slot: 1, character: 'kalsa', isHuman: true },
      ],
    });
    st.phase = 'rally';
    st.players[1].x = 0;
    st.players[1].z = -8.0;
    st.ball.x = 0;
    st.ball.y = 5.0;
    st.ball.z = -5.0;
    st.ball.vx = 0;
    st.ball.vy = 8.0;
    st.ball.vz = 0;
    st.ball.isServe = false;
    st.ball.lastHitTeam = 1; // prevent magnet assist
    if (hazardKind) {
      st.hazards = [
        { id: 1, x: 0, z: -8.0, radius: 3.7, kind: hazardKind, color: '#06b6d4', team: 0, ttl: 8.0, maxTtl: 8.0 },
      ];
    }
    for (let i = 0; i < 18; i++) {
      Engine.step(st, { 1: { buttons: 0, stickX: 1, stickY: 0 } }, Engine.FIXED_DT);
    }
    // Check ice slide over 12 frames after releasing stick
    const xBeforeRelease = st.players[1].x;
    for (let i = 0; i < 12; i++) {
      Engine.step(st, { 1: { buttons: 0, stickX: 0, stickY: 0 } }, Engine.FIXED_DT);
    }
    const slideDelta = st.players[1].x - xBeforeRelease;
    return { dist: xBeforeRelease, slideDelta, ttlLeft: st.hazards[0] ? st.hazards[0].ttl : 0 };
  }

  const normalMove = measureDistInHazard(null);
  const mudMove = measureDistInHazard('mud');
  const poisonMove = measureDistInHazard('poison');
  const iceMove = measureDistInHazard('ice');

  assert.ok(mudMove.dist < normalMove.dist * 0.65, `mud must slow opponent (${mudMove.dist} vs ${normalMove.dist})`);
  assert.ok(poisonMove.dist < normalMove.dist * 0.60, `poison must slow opponent (${poisonMove.dist} vs ${normalMove.dist})`);
  assert.ok(iceMove.dist < normalMove.dist * 0.65, `ice must have low traction/speed (${iceMove.dist} vs ${normalMove.dist})`);
  assert.ok(iceMove.slideDelta > normalMove.slideDelta * 1.5, 'ice must cause player to slide after stick release');
  assert.ok(iceMove.ttlLeft < 8.0, 'hazard ttl must tick down each step');

  // 2) Power point triggers power_point_replay & phaseTimer >= 2.4
  const repSt = Engine.createMatchState({
    mode: 'singles',
    courtId: 'shopping',
    players: [
      { slot: 0, character: 'sniper', isHuman: true },
      { slot: 1, character: 'kalsa', isHuman: true },
    ],
  });
  repSt.phase = 'rally';
  repSt.players[0].power = 100;
  repSt.players[0].x = 0;
  repSt.players[0].z = 9.0;
  repSt.players[1].x = 3.0;
  repSt.players[1].z = -9.0;
  repSt.ball.x = 0;
  repSt.ball.y = 1.1;
  repSt.ball.z = 8.7;
  repSt.ball.lastHitTeam = 1;
  repSt.ball.isServe = false;

  Engine.step(repSt, { 0: { buttons: BTN.R, stickX: 0, stickY: 0 } }, Engine.FIXED_DT);
  assert.equal(repSt.ball.powerId, 'awp_shot');
  repSt.hitstopT = 0;
  repSt.slowMoT = 0;

  let replayEv = null;
  for (let i = 0; i < 240; i++) {
    Engine.step(repSt, {}, Engine.FIXED_DT);
    const ev = repSt.events.find((e) => e.type === 'power_point_replay');
    if (ev) {
      replayEv = ev;
      break;
    }
  }
  assert.ok(replayEv, 'unreturned power shot point must emit power_point_replay');
  assert.equal(replayEv.team, 0);
  assert.equal(replayEv.slot, 0);
  assert.equal(replayEv.powerKind, 'corner_seek');
  assert.equal(repSt.lastPointWasPower, true);
  assert.ok(repSt.phaseTimer >= 2.4, `expected phaseTimer >= 2.4 on power point, got ${repSt.phaseTimer}`);
});
