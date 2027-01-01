(function (global) {
  'use strict';

  var TWO_PI = Math.PI * 2;
  var CHARGE_SEGMENTS = 36;

  var DEFAULT_COURT_DIMS = {
    singlesHalfW: 4.70,
    doublesHalfW: 6.25,
    halfL: 13.40,
    serviceZ: 7.25,
    netCenterH: 0.95,
    netPostH: 1.07,
    netPostX: 6.95,
    ballRadius: 0.20,
  };

  var COURT_DIMS = {
    singlesHalfW: DEFAULT_COURT_DIMS.singlesHalfW,
    doublesHalfW: DEFAULT_COURT_DIMS.doublesHalfW,
    halfL: DEFAULT_COURT_DIMS.halfL,
    serviceZ: DEFAULT_COURT_DIMS.serviceZ,
    netCenterH: DEFAULT_COURT_DIMS.netCenterH,
    netPostH: DEFAULT_COURT_DIMS.netPostH,
    netPostX: DEFAULT_COURT_DIMS.netPostX,
    ballRadius: DEFAULT_COURT_DIMS.ballRadius,
  };

  function refreshCourtDims() {
    var src = (global.MT_Data && global.MT_Data.COURT_DIMS) ? global.MT_Data.COURT_DIMS : null;
    var doublesHalfW = (src && typeof src.doublesHalfW === 'number')
      ? src.doublesHalfW
      : DEFAULT_COURT_DIMS.doublesHalfW;
    var netPostX = (src && typeof src.netPostX === 'number')
      ? src.netPostX
      : ((src && typeof src.doublesHalfW === 'number')
        ? Math.round((src.doublesHalfW + 0.70) * 100) / 100
        : DEFAULT_COURT_DIMS.netPostX);
    COURT_DIMS = {
      singlesHalfW: (src && typeof src.singlesHalfW === 'number') ? src.singlesHalfW : DEFAULT_COURT_DIMS.singlesHalfW,
      doublesHalfW: doublesHalfW,
      halfL: (src && typeof src.halfL === 'number') ? src.halfL : DEFAULT_COURT_DIMS.halfL,
      serviceZ: (src && typeof src.serviceZ === 'number') ? src.serviceZ : DEFAULT_COURT_DIMS.serviceZ,
      netCenterH: (src && typeof src.netCenterH === 'number')
        ? src.netCenterH
        : ((src && typeof src.netHeight === 'number') ? src.netHeight : DEFAULT_COURT_DIMS.netCenterH),
      netPostH: (src && typeof src.netPostH === 'number')
        ? src.netPostH
        : ((src && typeof src.netPostHeight === 'number') ? src.netPostHeight : DEFAULT_COURT_DIMS.netPostH),
      netPostX: netPostX,
      ballRadius: (src && typeof src.ballRadius === 'number') ? src.ballRadius : DEFAULT_COURT_DIMS.ballRadius,
    };
  }
  refreshCourtDims();

  var ROOSTER_IDS = ['sniper', 'kalsa', 'bota', 'bruxo', 'peste'];
  var COURT_IDS = ['shopping', 'faroeste', 'itabaiana', 'ceasa', 'fazenda'];

  var SHOT_COLORS = {
    topspin: 0xff5722,
    slice: 0x00b8ff,
    flat: 0xd946ef,
    lob: 0xffd84a,
    drop: 0x22c55e,
    smash: 0xff2a55,
    power: 0xfacc15,
  };

  var PLAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'];

  var COURT_THEMES = {
    shopping: {
      id: 'shopping',
      backdrop: './assets/maps/shopping.jpg',
      skyTop: '#0284c7',
      skyBottom: '#7dd3fc',
      fog: 0x7dd3fc,
      apron: 0x0ea5e9,
      inner: 0x1d4ed8,
      line: 0xf8fafc,
      standWall: 0x1e3a8a,
      standStep: 0x273549,
      railColor: 0x38bdf8,
      canopyColor: 0x1d4ed8,
      bannerBg: '#1e3a8a',
      bannerBorder: '#facc15',
      bannerText: 'SHOPPING PEIXOTO',
      ambientSky: 0xe0f2fe,
      ambientGround: 0x1e293b,
      sunColor: 0xfffbeb,
      sunIntensity: 1.12,
      grassStripes: false,
      brickWalkways: true,
      emberRim: false,
      dustMotes: false,
      floodlightGlow: false,
      bounceSparkColor: 0x93c5fd,
    },
    faroeste: {
      id: 'faroeste',
      backdrop: './assets/maps/faroeste.jpg',
      skyTop: '#c2410c',
      skyBottom: '#fcd34d',
      fog: 0xfdba74,
      apron: 0x78350f,
      inner: 0xb45309,
      line: 0xfef3c7,
      standWall: 0x451a03,
      standStep: 0x6b2f0b,
      railColor: 0xf59e0b,
      canopyColor: 0x92400e,
      bannerBg: '#78350f',
      bannerBorder: '#fbbf24',
      bannerText: 'FAROESTE CABOCLO',
      ambientSky: 0xffedd5,
      ambientGround: 0x78350f,
      sunColor: 0xffe8b6,
      sunIntensity: 1.14,
      grassStripes: false,
      brickWalkways: false,
      emberRim: false,
      dustMotes: true,
      floodlightGlow: false,
      bounceSparkColor: 0xfbbf24,
    },
    itabaiana: {
      id: 'itabaiana',
      backdrop: './assets/maps/itabaiana.jpg',
      skyTop: '#0369a1',
      skyBottom: '#bae6fd',
      fog: 0xbae6fd,
      apron: 0x15803d,
      inner: 0x16a34a,
      line: 0xffffff,
      standWall: 0x14532d,
      standStep: 0x166534,
      railColor: 0x4ade80,
      canopyColor: 0x15803d,
      bannerBg: '#15803d',
      bannerBorder: '#facc15',
      bannerText: 'EU ♥ ITABAIANA',
      ambientSky: 0xe0f2fe,
      ambientGround: 0x14532d,
      sunColor: 0xffffff,
      sunIntensity: 1.10,
      grassStripes: true,
      brickWalkways: false,
      emberRim: false,
      dustMotes: false,
      floodlightGlow: false,
      bounceSparkColor: 0x4ade80,
    },
    ceasa: {
      id: 'ceasa',
      backdrop: './assets/maps/ceasa.jpg',
      skyTop: '#0f172a',
      skyBottom: '#1e3a8a',
      fog: 0x1e293b,
      apron: 0x334155,
      inner: 0x475569,
      line: 0xf1f5f9,
      standWall: 0x1e293b,
      standStep: 0x334155,
      railColor: 0xef4444,
      canopyColor: 0x334155,
      bannerBg: '#1e293b',
      bannerBorder: '#dc2626',
      bannerText: 'CEASA-BA SALVADOR',
      ambientSky: 0x93c5fd,
      ambientGround: 0x1e293b,
      sunColor: 0xe0f2fe,
      sunIntensity: 1.04,
      grassStripes: false,
      brickWalkways: false,
      emberRim: false,
      dustMotes: false,
      floodlightGlow: true,
      bounceSparkColor: 0xcbd5e1,
    },
    fazenda: {
      id: 'fazenda',
      backdrop: './assets/maps/fazenda.jpg',
      skyTop: '#450a0a',
      skyBottom: '#ea580c',
      fog: 0x7c2d12,
      apron: 0x3b180b,
      inner: 0x5c2d16,
      line: 0xfde68a,
      standWall: 0x271209,
      standStep: 0x431407,
      railColor: 0xf97316,
      canopyColor: 0x7f1d1d,
      bannerBg: '#7f1d1d',
      bannerBorder: '#f97316',
      bannerText: 'FAZENDA VELHA',
      ambientSky: 0xfed7aa,
      ambientGround: 0x450a0a,
      sunColor: 0xfdba74,
      sunIntensity: 1.02,
      grassStripes: false,
      brickWalkways: false,
      emberRim: true,
      dustMotes: false,
      floodlightGlow: false,
      bounceSparkColor: 0xfb923c,
    },
  };

  var CROWD_COLORS = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xec4899, 0xf97316, 0xa855f7, 0x06b6d4];

  var TRAIL_LEN = 18;
  var SPARK_POOL_SIZE = 96;
  var PUFF_POOL_SIZE = 18;
  var HAZARD_POOL_SIZE = 4;

  var container = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var resizeObserver = null;
  var windowResizeHandler = null;
  var isMobile = false;
  var currentCourtId = 'shopping';
  var cameraFlip = false;

  // Texture loader & caches (never reloaded)
  var textureLoader = null;
  var spriteTexCache = Object.create(null);
  var backdropTexCache = Object.create(null);
  var surfaceTexCache = Object.create(null);
  var maxAnisotropy = 1;

  // Lighting & Sky
  var hemiLight = null;
  var sunLight = null;
  var skyDome = null;
  var skyCanvas = null;
  var skyCtx = null;
  var skyTex = null;

  // Court & Stadium refs
  var apronMat = null;
  var innerCourtMat = null;
  var courtLineMat = null;
  var brickWalkwaysGroup = null;
  var emberRimGroup = null;
  var emberRimMat = null;
  var emberPoints = null;
  var dustPoints = null;
  var floodlightGlowGroup = null;
  var standWallMat = null;
  var standStepMat = null;
  var railBarMat = null;
  var dugoutCanopyMat = null;
  var bannerMat = null;
  var bannerCanvas = null;
  var bannerCtx = null;
  var bannerTex = null;
  var farBackdropMesh = null;
  var nearBackdropMesh = null;
  var backdropMat = null;

  // On-Court Props (Umpire Chair, Dugouts, Speed Radar)
  var umpireChairGroup = null;
  var dugoutGroup = null;
  var radarFarGroup = null;
  var radarNearGroup = null;
  var radarCanvas = null;
  var radarCtx = null;
  var radarTex = null;
  var lastRadarKmh = null;

  // Net refs
  var netMesh = null;
  var netTopTape = null;
  var netBasePos = null;
  var tapeBasePos = null;
  var netWobble = 0;
  var netHitX = 0;

  // Crowd InstancedMesh
  var crowdMesh = null;
  var crowdData = [];
  var crowdExcitement = 0;

  // Ball & VFX
  var ballGroup = null;
  var ballMesh = null;
  var ballHalo = null;
  var ballHaloMat = null;
  var ballShadow = null;
  var specialBulletGroup = null;
  var specialBulletFlame = null;
  var specialEggGroup = null;
  var specialEggRingA = null;
  var specialEggRingB = null;
  var specialDiscoGroup = null;
  var specialDiscoRingMat = null;
  var specialPlagueGroup = null;
  var stompBootFx = null;
  var lightningStrikeFx = null;
  var explosionFx = null;
  var trailMesh = null;
  var trailPositions = null;
  var trailColors = null;
  var trailRing = [];
  var lastBallX = 0;
  var lastBallY = 0;
  var lastBallZ = 0;
  var hasLastBall = false;
  var lastHitHighCharge = false;

  // Volumetric Smoky Power Trail Pool (18 soft puff spheres, 1 InstancedMesh)
  var puffMesh = null;
  var puffs = [];
  var puffHead = 0;
  var puffEmitAccum = 0;
  var lastPuffX = 0;
  var lastPuffY = 0;
  var lastPuffZ = 0;
  var hasLastPuff = false;

  // Elemental Hazard Pool (4 reusable 3D Hazard Groups)
  var hazardPool = [];

  var landingMarkerGroup = null;
  var landingOuterRing = null;
  var landingFill = null;
  var targetShrinkRing = null;
  var landingRingMat = null;
  var landingFillMat = null;
  var targetShrinkMat = null;
  var starPointGroup = null;

  // Spark particle pool (InstancedMesh)
  var sparkMesh = null;
  var sparks = [];

  // Players
  var playerSlots = [null, null, null, null];
  var slotMeta = [
    { charId: '', badge: '', active: false },
    { charId: '', badge: '', active: false },
    { charId: '', badge: '', active: false },
    { charId: '', badge: '', active: false },
  ];

  // Camera, Replay & Timing
  var clockElapsed = 0;
  var cameraShake = 0;
  var powerZoomT = 0;
  var baseCameraFov = 45;
  var camCurrentX = 0;
  var camCurrentZ = 24.8;
  var camCurrentY = 12.6;
  var camTargetX = 0;
  var camTargetY = 0.55;
  var camTargetZ = 0.6;
  var viewW = 1280;
  var viewH = 720;

  var replayCamState = {
    active: false,
    focusX: 0,
    focusY: 0.5,
    focusZ: 0,
    progress: 0,
    blend: 0,
  };

  // Pre-allocated temps (zero GC inside render)
  var tmpMat4 = null;
  var tmpObjPos = null;
  var tmpObjScale = null;
  var tmpObjQuat = null;
  var tmpColor = null;
  var tmpPowerColor = null;
  var tmpGoldColor = null;
  var tmpCyanColor = null;
  var tmpSkyColor = null;
  var tmpRedColor = null;
  var tmpWhiteColor = null;
  var tmpWarmTint = null;
  var tmpFlashTint = null;
  var tmpVecDir = null;
  var tmpVecSide = null;
  var tmpUp = null;

  function detectMobile() {
    var w = global.innerWidth || 1024;
    var ua = (global.navigator && global.navigator.userAgent) ? global.navigator.userAgent : '';
    return w <= 760 || /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  }

  function hexToThreeColor(val, fallback) {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      var clean = val.replace('#', '');
      var parsed = parseInt(clean, 16);
      if (!isNaN(parsed)) return parsed;
    }
    return fallback;
  }

  function makeSeededRand(seed) {
    var s = seed | 0;
    return function () {
      s = (s * 1664525 + 1013904223) | 0;
      return ((s >>> 0) / 4294967296);
    };
  }

  function resolveRoosterId(charId) {
    if (charId && spriteTexCache[charId + '_front']) return charId;
    if (charId && ROOSTER_IDS.indexOf(charId) !== -1) return charId;
    return 'sniper';
  }

  function getCharacterData(charId) {
    var mtData = global.MT_Data;
    if (mtData && mtData.CHARACTERS && mtData.CHARACTERS[charId]) {
      return mtData.CHARACTERS[charId];
    }
    return null;
  }

  function getSpritePath(roosterId, pose) {
    var cData = getCharacterData(roosterId);
    if (cData && cData.sprites && cData.sprites[pose]) {
      return cData.sprites[pose];
    }
    return './assets/sprites/' + roosterId + '_' + pose + '.png';
  }

  function loadCachedSpriteTexture(THREE, roosterId, pose) {
    var key = roosterId + '_' + pose;
    if (spriteTexCache[key]) return spriteTexCache[key];
    if (!textureLoader) textureLoader = new THREE.TextureLoader();

    var url = getSpritePath(roosterId, pose);
    var tex = textureLoader.load(url, function (loaded) {
      loaded.anisotropy = maxAnisotropy;
      loaded.needsUpdate = true;
    });
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAnisotropy;
    spriteTexCache[key] = tex;
    return tex;
  }

  function loadCachedBackdropTexture(THREE, courtId) {
    var id = COURT_THEMES[courtId] ? courtId : 'shopping';
    if (backdropTexCache[id]) return backdropTexCache[id];
    if (!textureLoader) textureLoader = new THREE.TextureLoader();

    var mtData = global.MT_Data;
    var url = (mtData && mtData.COURTS && mtData.COURTS[id] && mtData.COURTS[id].backdrop)
      ? mtData.COURTS[id].backdrop
      : COURT_THEMES[id].backdrop;

    var tex = textureLoader.load(url, function (loaded) {
      loaded.anisotropy = maxAnisotropy;
      loaded.needsUpdate = true;
    });
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAnisotropy;
    backdropTexCache[id] = tex;
    return tex;
  }

  function preloadAllAssets(THREE) {
    for (var i = 0; i < ROOSTER_IDS.length; i++) {
      var rid = ROOSTER_IDS[i];
      loadCachedSpriteTexture(THREE, rid, 'front');
      loadCachedSpriteTexture(THREE, rid, 'back');
      loadCachedSpriteTexture(THREE, rid, 'swing');
      loadCachedSpriteTexture(THREE, rid, 'run1');
      loadCachedSpriteTexture(THREE, rid, 'run2');
      loadCachedSpriteTexture(THREE, rid, 'dive');
    }
    for (var j = 0; j < COURT_IDS.length; j++) {
      loadCachedBackdropTexture(THREE, COURT_IDS[j]);
    }
  }

  function finalizeProceduralTex(THREE, canvas, repX, repY) {
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  }

  function buildProceduralSurfaceTextures(THREE) {
    var rand;
    var c, ctx, i, x, y, w, h;

    // 1. ITABAIANA: Alternating mowed grass stripes + fine grass-blade grain + vibrant green apron
    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#18a34a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#22c25b';
    ctx.fillRect(0, 128, 256, 128);
    rand = makeSeededRand(101);
    for (i = 0; i < 3600; i++) {
      x = rand() * 256;
      y = rand() * 256;
      var inLight = y >= 128;
      var shade = rand();
      if (shade < 0.45) {
        ctx.fillStyle = inLight ? 'rgba(255, 255, 255, 0.08)' : 'rgba(187, 247, 208, 0.08)';
      } else {
        ctx.fillStyle = inLight ? 'rgba(20, 83, 45, 0.14)' : 'rgba(10, 56, 30, 0.16)';
      }
      ctx.fillRect(x, y, 1.3, 3 + rand() * 3.5);
    }
    var itabInner = finalizeProceduralTex(THREE, c, 3, 5);

    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(102);
    for (i = 0; i < 3000; i++) {
      x = rand() * 256;
      y = rand() * 256;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(74, 222, 128, 0.09)' : 'rgba(5, 46, 22, 0.16)';
      ctx.fillRect(x, y, 1.4, 3 + rand() * 3);
    }
    var itabApron = finalizeProceduralTex(THREE, c, 7, 11);
    surfaceTexCache.itabaiana = { inner: itabInner, apron: itabApron };

    // 2. SHOPPING: Tournament acrylic royal-blue inner + sky-blue outer apron + grit + brick walkway
    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(201);
    for (i = 0; i < 4200; i++) {
      x = rand() * 256;
      y = rand() * 256;
      ctx.fillStyle = rand() < 0.52 ? 'rgba(147, 197, 253, 0.10)' : 'rgba(15, 23, 42, 0.12)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (y = 0; y < 256; y += 8) {
      ctx.fillRect(0, y, 256, 1);
    }
    var shopInner = finalizeProceduralTex(THREE, c, 4, 7);

    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(202);
    for (i = 0; i < 3600; i++) {
      x = rand() * 256;
      y = rand() * 256;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(224, 242, 254, 0.10)' : 'rgba(12, 74, 110, 0.13)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    var shopApron = finalizeProceduralTex(THREE, c, 7, 11);

    // Brick-trimmed side walkways for Shopping
    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(203);
    var brickRows = 8;
    var brickCols = 4;
    var bh = 256 / brickRows;
    var bw = 256 / brickCols;
    var brickPalette = ['#b45309', '#c2410c', '#9a3412', '#a16207'];
    for (var row = 0; row < brickRows; row++) {
      var offX = (row % 2) * (bw * 0.5);
      for (var col = -1; col <= brickCols; col++) {
        ctx.fillStyle = brickPalette[(row + col + 8) % brickPalette.length];
        ctx.fillRect(col * bw + offX + 2, row * bh + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(col * bw + offX + 2, row * bh + 2, bw - 4, 3);
      }
    }
    for (i = 0; i < 900; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    var shopWalkway = finalizeProceduralTex(THREE, c, 1, 14);
    surfaceTexCache.shopping = { inner: shopInner, apron: shopApron, walkway: shopWalkway };

    // 3. FAROESTE: Rich terracotta clay granular texture + dusty worn baseline shading
    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(301);
    for (i = 0; i < 4800; i++) {
      x = rand() * 256;
      y = rand() * 256;
      var clayTone = rand();
      if (clayTone < 0.35) ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      else if (clayTone < 0.72) ctx.fillStyle = 'rgba(124, 45, 18, 0.18)';
      else ctx.fillStyle = 'rgba(234, 88, 12, 0.16)';
      ctx.fillRect(x, y, 1.8, 1.8);
    }
    // Dusty worn baseline bands near top/bottom of court UV
    var gradTop = ctx.createLinearGradient(0, 0, 0, 56);
    gradTop.addColorStop(0, 'rgba(253, 224, 175, 0.28)');
    gradTop.addColorStop(0.5, 'rgba(251, 191, 36, 0.20)');
    gradTop.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = gradTop;
    ctx.fillRect(0, 0, 256, 56);

    var gradBot = ctx.createLinearGradient(0, 200, 0, 256);
    gradBot.addColorStop(0, 'rgba(251, 191, 36, 0)');
    gradBot.addColorStop(0.5, 'rgba(251, 191, 36, 0.20)');
    gradBot.addColorStop(1, 'rgba(253, 224, 175, 0.28)');
    ctx.fillStyle = gradBot;
    ctx.fillRect(0, 200, 256, 56);
    var faroInner = finalizeProceduralTex(THREE, c, 3, 1);

    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(302);
    for (i = 0; i < 3600; i++) {
      ctx.fillStyle = rand() < 0.45 ? 'rgba(217, 119, 6, 0.14)' : 'rgba(67, 20, 7, 0.20)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    var faroApron = finalizeProceduralTex(THREE, c, 7, 11);
    surfaceTexCache.faroeste = { inner: faroInner, apron: faroApron };

    // 4. CEASA: Urban concrete slabs with subtle expansion joints & grippy slate texture
    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(401);
    for (i = 0; i < 3800; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(203, 213, 225, 0.09)' : 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(rand() * 256, rand() * 256, 1.6, 1.6);
    }
    // Expansion joints (2x2 concrete slabs per tile)
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(0, 128); ctx.lineTo(256, 128);
    ctx.moveTo(1, 0); ctx.lineTo(1, 256);
    ctx.moveTo(0, 1); ctx.lineTo(256, 1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(130, 0); ctx.lineTo(130, 256);
    ctx.moveTo(0, 130); ctx.lineTo(256, 130);
    ctx.stroke();
    var ceasaInner = finalizeProceduralTex(THREE, c, 4, 6);

    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(402);
    for (i = 0; i < 3200; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(rand() * 256, rand() * 256, 1.8, 1.8);
    }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);
    var ceasaApron = finalizeProceduralTex(THREE, c, 7, 11);
    surfaceTexCache.ceasa = { inner: ceasaInner, apron: ceasaApron };

    // 5. FAZENDA: Warm scorched earth texture with ash grit and ember veins
    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#5c2d16';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(501);
    for (i = 0; i < 4200; i++) {
      var fr = rand();
      if (fr < 0.45) ctx.fillStyle = 'rgba(234, 88, 12, 0.12)';
      else if (fr < 0.85) ctx.fillStyle = 'rgba(28, 10, 4, 0.22)';
      else ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    // Scorched cracks
    ctx.lineWidth = 1.5;
    for (i = 0; i < 18; i++) {
      var cx = rand() * 256;
      var cy = rand() * 256;
      ctx.strokeStyle = 'rgba(30, 8, 2, 0.45)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (var seg = 0; seg < 4; seg++) {
        cx += (rand() - 0.5) * 38;
        cy += (rand() - 0.5) * 38;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    var fazInner = finalizeProceduralTex(THREE, c, 3, 5);

    c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#3b180b';
    ctx.fillRect(0, 0, 256, 256);
    rand = makeSeededRand(502);
    for (i = 0; i < 3000; i++) {
      ctx.fillStyle = rand() < 0.2 ? 'rgba(249, 115, 22, 0.16)' : 'rgba(20, 6, 2, 0.24)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    var fazApron = finalizeProceduralTex(THREE, c, 7, 11);
    surfaceTexCache.fazenda = { inner: fazInner, apron: fazApron };
  }

  function makeNetTexture(THREE) {
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.78)';
    ctx.lineWidth = 3;
    for (var i = 0; i <= 64; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 64);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(64, i);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(38, 4);
    return tex;
  }

  function makeTennisBallTexture(THREE) {
    var c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#d9f92b';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(32, 32, 22, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(96, 32, 22, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
    return new THREE.CanvasTexture(c);
  }

  function makeBadgeTexture(THREE, label, bgHex) {
    var c = document.createElement('canvas');
    c.width = 128;
    c.height = 56;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 56);

    var x = 10, y = 8, w = 108, h = 40, r = 18;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.stroke();

    ctx.font = '900 24px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillText(label, 65, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 64, 28);

    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeIcePuddleTexture(THREE) {
    var c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    var ctx = c.getContext('2d');
    var grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(224, 242, 254, 0.92)');
    grad.addColorStop(0.5, 'rgba(103, 232, 249, 0.78)');
    grad.addColorStop(0.85, 'rgba(34, 211, 238, 0.60)');
    grad.addColorStop(1.0, 'rgba(6, 182, 212, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * TWO_PI;
      ctx.beginPath();
      ctx.moveTo(64, 64);
      ctx.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
      ctx.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  function makeRacketStringTexture(THREE) {
    if (racketStringTex) return racketStringTex;
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.lineWidth = 2;
    for (var i = 8; i < 64; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i, 64);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i); ctx.lineTo(64, i);
      ctx.stroke();
    }
    racketStringTex = new THREE.CanvasTexture(c);
    racketStringTex.needsUpdate = true;
    return racketStringTex;
  }

  function updateSkyCanvas(theme) {
    if (!skyCtx || !skyTex) return;
    var grad = skyCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, theme.skyTop);
    grad.addColorStop(0.55, theme.skyBottom);
    grad.addColorStop(1.0, theme.skyBottom);
    skyCtx.fillStyle = grad;
    skyCtx.fillRect(0, 0, 16, 128);
    skyTex.needsUpdate = true;
  }

  function updateBannerCanvas(theme) {
    if (!bannerCtx || !bannerTex) return;
    bannerCtx.fillStyle = theme.bannerBg;
    bannerCtx.fillRect(0, 0, 512, 64);
    bannerCtx.strokeStyle = theme.bannerBorder;
    bannerCtx.lineWidth = 6;
    bannerCtx.strokeRect(3, 3, 506, 58);

    bannerCtx.font = '900 30px system-ui, -apple-system, Segoe UI, sans-serif';
    bannerCtx.textAlign = 'center';
    bannerCtx.textBaseline = 'middle';
    bannerCtx.fillStyle = '#0f172a';
    bannerCtx.fillText('★ ' + theme.bannerText + ' ★', 258, 35);
    bannerCtx.fillStyle = '#ffffff';
    bannerCtx.fillText('★ ' + theme.bannerText + ' ★', 256, 33);
    bannerTex.needsUpdate = true;
  }

  function updateSpeedRadarCanvas(kmhText) {
    if (!radarCtx || !radarTex) return;
    if (lastRadarKmh === kmhText) return;
    lastRadarKmh = kmhText;

    radarCtx.fillStyle = '#090d16';
    radarCtx.fillRect(0, 0, 256, 128);

    // Subtle LED matrix grid sheen
    radarCtx.fillStyle = '#111827';
    radarCtx.fillRect(6, 6, 244, 116);
    radarCtx.strokeStyle = '#334155';
    radarCtx.lineWidth = 4;
    radarCtx.strokeRect(6, 6, 244, 116);

    radarCtx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
    radarCtx.textAlign = 'center';
    radarCtx.fillStyle = '#94a3b8';
    radarCtx.fillText('RADAR · KM/H', 128, 28);

    radarCtx.save();
    radarCtx.shadowColor = '#facc15';
    radarCtx.shadowBlur = 14;
    radarCtx.font = '900 66px Consolas, "Courier New", monospace';
    radarCtx.textBaseline = 'middle';
    radarCtx.fillStyle = '#facc15';
    radarCtx.fillText(kmhText, 128, 82);
    radarCtx.restore();

    radarTex.needsUpdate = true;
  }

  function createCurvedBackdropGeometry(THREE, width, height, segs, curveDepth) {
    var geo = new THREE.PlaneGeometry(width, height, segs, 1);
    var pos = geo.attributes.position;
    var halfW = width * 0.5;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var norm = x / halfW;
      pos.setZ(i, norm * norm * curveDepth);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createSeatedSpectatorGeometry(THREE) {
    var parts = [
      { geo: new THREE.BoxGeometry(0.46, 0.42, 0.28), ox: 0, oy: 0.02, oz: 0, r: 1.0, g: 1.0, b: 1.0 },
      { geo: new THREE.BoxGeometry(0.50, 0.16, 0.34), ox: 0, oy: -0.22, oz: 0.07, r: 0.32, g: 0.35, b: 0.42 },
      { geo: new THREE.SphereGeometry(0.155, 7, 5), ox: 0, oy: 0.37, oz: 0.01, r: 0.96, g: 0.92, b: 0.88 },
    ];

    var totalVerts = 0;
    var p;
    for (p = 0; p < parts.length; p++) {
      parts[p].nonIndexed = parts[p].geo.index ? parts[p].geo.toNonIndexed() : parts[p].geo;
      totalVerts += parts[p].nonIndexed.attributes.position.count;
    }

    var positions = new Float32Array(totalVerts * 3);
    var normals = new Float32Array(totalVerts * 3);
    var colors = new Float32Array(totalVerts * 3);

    var cursor = 0;
    for (p = 0; p < parts.length; p++) {
      var part = parts[p];
      var g = part.nonIndexed;
      var posAttr = g.attributes.position;
      var normAttr = g.attributes.normal;
      var count = posAttr.count;
      for (var i = 0; i < count; i++) {
        var idx = (cursor + i) * 3;
        positions[idx] = posAttr.getX(i) + part.ox;
        positions[idx + 1] = posAttr.getY(i) + part.oy;
        positions[idx + 2] = posAttr.getZ(i) + part.oz;
        normals[idx] = normAttr.getX(i);
        normals[idx + 1] = normAttr.getY(i);
        normals[idx + 2] = normAttr.getZ(i);
        colors[idx] = part.r;
        colors[idx + 1] = part.g;
        colors[idx + 2] = part.b;
      }
      cursor += count;
      if (part.nonIndexed !== part.geo) part.nonIndexed.dispose();
      part.geo.dispose();
    }

    var merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return merged;
  }

  function buildUmpireChair(THREE) {
    var group = new THREE.Group();
    group.position.set(7.7, 0, 0);

    var metalMat = new THREE.MeshPhongMaterial({ color: 0xe2e8f0, shininess: 60 });
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    var seatMat = new THREE.MeshLambertMaterial({ color: 0x1d4ed8 });
    var canopyMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    var trimMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });

    // 4 splayed legs rising to seat deck (y = 1.92)
    var legGeo = new THREE.CylinderGeometry(0.038, 0.045, 2.02, 6);
    var legCoords = [
      [-0.30, 0.98, -0.32, -0.06, 0.05],
      [0.36, 0.98, -0.32, -0.06, -0.06],
      [-0.30, 0.98, 0.32, 0.06, 0.05],
      [0.36, 0.98, 0.32, 0.06, -0.06],
    ];
    for (var i = 0; i < legCoords.length; i++) {
      var lc = legCoords[i];
      var leg = new THREE.Mesh(legGeo, metalMat);
      leg.position.set(lc[0], lc[1], lc[2]);
      leg.rotation.x = lc[3];
      leg.rotation.z = lc[4];
      leg.castShadow = true;
      group.add(leg);
    }

    // Ladder steps facing court side (-X)
    var stepGeo = new THREE.BoxGeometry(0.11, 0.045, 0.56);
    for (var s = 0; s < 4; s++) {
      var step = new THREE.Mesh(stepGeo, darkMat);
      step.position.set(-0.34 + s * 0.02, 0.42 + s * 0.38, 0);
      step.castShadow = true;
      group.add(step);
    }

    // Elevated seat platform & umpire chair
    var deck = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.72), darkMat);
    deck.position.set(0.04, 1.94, 0);
    deck.castShadow = true;
    group.add(deck);

    var seat = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.11, 0.52), seatMat);
    seat.position.set(0.06, 2.04, 0);
    seat.castShadow = true;
    group.add(seat);

    var backrest = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.52, 0.52), seatMat);
    backrest.position.set(0.28, 2.32, 0);
    backrest.castShadow = true;
    group.add(backrest);

    // Side rails & small front desk bar
    var railGeo = new THREE.BoxGeometry(0.52, 0.05, 0.05);
    var railL = new THREE.Mesh(railGeo, metalMat);
    railL.position.set(0.04, 2.26, -0.27);
    var railR = new THREE.Mesh(railGeo, metalMat);
    railR.position.set(0.04, 2.26, 0.27);
    var desk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.56), trimMat);
    desk.position.set(-0.22, 2.24, 0);
    group.add(railL, railR, desk);

    // Shade canopy & rear posts
    var canopyPoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.96, 6);
    var cpL = new THREE.Mesh(canopyPoleGeo, metalMat);
    cpL.position.set(0.32, 2.55, -0.26);
    var cpR = new THREE.Mesh(canopyPoleGeo, metalMat);
    cpR.position.set(0.32, 2.55, 0.26);
    var canopy = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.96), canopyMat);
    canopy.position.set(0.02, 3.04, 0);
    canopy.rotation.z = 0.08;
    canopy.castShadow = true;
    var canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.99), seatMat);
    canopyTrim.position.set(0.02, 3.00, 0);
    canopyTrim.rotation.z = 0.08;
    group.add(cpL, cpR, canopy, canopyTrim);

    return group;
  }

  function buildDugoutBenches(THREE) {
    var group = new THREE.Group();
    var frameMat = new THREE.MeshPhongMaterial({ color: 0x1e293b, shininess: 45 });
    var woodMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    dugoutCanopyMat = new THREE.MeshLambertMaterial({ color: 0x1d4ed8 });

    var zOffsets = [-4.4, 4.4];
    for (var i = 0; i < zOffsets.length; i++) {
      var bench = new THREE.Group();
      bench.position.set(-8.2, 0, zOffsets[i]);

      // Bench seat & backrest facing +X
      var seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 2.6), woodMat);
      seat.position.set(0.08, 0.44, 0);
      seat.castShadow = true;
      var back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 2.6), woodMat);
      back.position.set(-0.22, 0.70, 0);
      back.castShadow = true;
      bench.add(seat, back);

      var legGeo = new THREE.BoxGeometry(0.56, 0.42, 0.10);
      var legA = new THREE.Mesh(legGeo, frameMat);
      legA.position.set(0.06, 0.21, -0.98);
      var legB = new THREE.Mesh(legGeo, frameMat);
      legB.position.set(0.06, 0.21, 0.98);
      bench.add(legA, legB);

      // Shade tent canopy & 4 poles
      var poleGeo = new THREE.CylinderGeometry(0.032, 0.036, 2.15, 6);
      var pCoords = [
        [-0.55, 1.075, -1.28],
        [-0.55, 1.075, 1.28],
        [0.58, 1.075, -1.28],
        [0.58, 1.075, 1.28],
      ];
      for (var p = 0; p < pCoords.length; p++) {
        var pole = new THREE.Mesh(poleGeo, frameMat);
        pole.position.set(pCoords[p][0], pCoords[p][1], pCoords[p][2]);
        pole.castShadow = true;
        bench.add(pole);
      }

      var roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 2.95), dugoutCanopyMat);
      roof.position.set(0.02, 2.16, 0);
      roof.rotation.z = -0.07;
      roof.castShadow = true;
      var roofTrim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.04, 2.99), woodMat);
      roofTrim.position.set(0.02, 2.12, 0);
      roofTrim.rotation.z = -0.07;
      bench.add(roof, roofTrim);

      group.add(bench);
    }

    return group;
  }

  function buildSpeedRadarBoard(THREE, screenMat) {
    var group = new THREE.Group();
    var bodyMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    var bezelMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
    var postMat = new THREE.MeshLambertMaterial({ color: 0x334155 });

    var casing = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.94, 0.18), bodyMat);
    casing.castShadow = true;
    var bezel = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.02, 0.12), bezelMat);
    var screen = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.78), screenMat);
    screen.position.z = 0.095;

    var standGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.48, 6);
    var standL = new THREE.Mesh(standGeo, postMat);
    standL.position.set(-0.56, -0.52, 0);
    var standR = new THREE.Mesh(standGeo, postMat);
    standR.position.set(0.56, -0.52, 0);

    group.add(bezel, casing, screen, standL, standR);
    return group;
  }

  function buildStadium(THREE) {
    // Sky dome
    skyCanvas = document.createElement('canvas');
    skyCanvas.width = 16;
    skyCanvas.height = 128;
    skyCtx = skyCanvas.getContext('2d');
    skyTex = new THREE.CanvasTexture(skyCanvas);
    var skyGeo = new THREE.SphereGeometry(110, 10, 6);
    var skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
    skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Panoramic TBRB Backdrop Billboards (framed behind far & near walls: 56 x 15.5, y = 5.8, z = ±27.2)
    var initBackdropTex = loadCachedBackdropTexture(THREE, currentCourtId);
    backdropMat = new THREE.MeshBasicMaterial({
      map: initBackdropTex,
      side: THREE.FrontSide,
      fog: false,
    });
    var backdropGeo = createCurvedBackdropGeometry(THREE, 56, 15.5, 16, 2.4);
    farBackdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    farBackdropMesh.position.set(0, 5.8, -27.2);
    farBackdropMesh.castShadow = false;
    farBackdropMesh.receiveShadow = false;
    scene.add(farBackdropMesh);

    nearBackdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    nearBackdropMesh.position.set(0, 5.8, 27.2);
    nearBackdropMesh.rotation.y = Math.PI;
    nearBackdropMesh.castShadow = false;
    nearBackdropMesh.receiveShadow = false;
    scene.add(nearBackdropMesh);

    // Outer surround apron (28 x 44)
    apronMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    var apronMesh = new THREE.Mesh(new THREE.PlaneGeometry(28, 44), apronMat);
    apronMesh.rotation.x = -Math.PI / 2;
    apronMesh.position.y = 0;
    apronMesh.receiveShadow = true;
    scene.add(apronMesh);

    // Brick-trimmed side walkways (Shopping Peixoto club court aesthetic)
    brickWalkwaysGroup = new THREE.Group();
    var walkwayTex = surfaceTexCache.shopping ? surfaceTexCache.shopping.walkway : null;
    var walkwayMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: walkwayTex,
    });
    var curbMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    var walkGeo = new THREE.PlaneGeometry(2.8, 44);
    var curbGeo = new THREE.BoxGeometry(0.18, 0.05, 44);

    var walkL = new THREE.Mesh(walkGeo, walkwayMat);
    walkL.rotation.x = -Math.PI / 2;
    walkL.position.set(-12.3, 0.004, 0);
    walkL.receiveShadow = true;
    var walkR = new THREE.Mesh(walkGeo, walkwayMat);
    walkR.rotation.x = -Math.PI / 2;
    walkR.position.set(12.3, 0.004, 0);
    walkR.receiveShadow = true;

    var curbL = new THREE.Mesh(curbGeo, curbMat);
    curbL.position.set(-10.85, 0.025, 0);
    curbL.receiveShadow = true;
    var curbR = new THREE.Mesh(curbGeo, curbMat);
    curbR.position.set(10.85, 0.025, 0);
    curbR.receiveShadow = true;

    brickWalkwaysGroup.add(walkL, walkR, curbL, curbR);
    brickWalkwaysGroup.visible = false;
    scene.add(brickWalkwaysGroup);

    // Inner playable court
    innerCourtMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    var innerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(COURT_DIMS.doublesHalfW * 2, COURT_DIMS.halfL * 2),
      innerCourtMat
    );
    innerMesh.rotation.x = -Math.PI / 2;
    innerMesh.position.y = 0.006;
    innerMesh.receiveShadow = true;
    scene.add(innerMesh);

    // Fazenda Velha glowing ember perimeter rim
    emberRimGroup = new THREE.Group();
    emberRimMat = new THREE.MeshBasicMaterial({ color: 0xff5500 });
    var moatW = COURT_DIMS.doublesHalfW * 2 + 5.8;
    var moatL = COURT_DIMS.halfL * 2 + 6.4;
    var moatLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.95, moatL), emberRimMat);
    moatLeft.rotation.x = -Math.PI / 2;
    moatLeft.position.set(-moatW * 0.5, 0.009, 0);
    var moatRight = new THREE.Mesh(new THREE.PlaneGeometry(0.95, moatL), emberRimMat);
    moatRight.rotation.x = -Math.PI / 2;
    moatRight.position.set(moatW * 0.5, 0.009, 0);
    var moatTop = new THREE.Mesh(new THREE.PlaneGeometry(moatW + 0.95, 0.95), emberRimMat);
    moatTop.rotation.x = -Math.PI / 2;
    moatTop.position.set(0, 0.009, -moatL * 0.5);
    var moatBot = new THREE.Mesh(new THREE.PlaneGeometry(moatW + 0.95, 0.95), emberRimMat);
    moatBot.rotation.x = -Math.PI / 2;
    moatBot.position.set(0, 0.009, moatL * 0.5);
    emberRimGroup.add(moatLeft, moatRight, moatTop, moatBot);
    emberRimGroup.visible = false;
    scene.add(emberRimGroup);

    // Fazenda Velha rising fiery embers
    var emberCount = 56;
    var emberPos = new Float32Array(emberCount * 3);
    for (var e = 0; e < emberCount; e++) {
      emberPos[e * 3] = (Math.random() - 0.5) * 24;
      emberPos[e * 3 + 1] = Math.random() * 8.0;
      emberPos[e * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    var emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    emberPoints = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: 0xff7b00, size: 0.30, sizeAttenuation: true })
    );
    emberPoints.visible = false;
    scene.add(emberPoints);

    // Faroeste warm sunset golden dust motes
    var dustCount = 64;
    var dustPos = new Float32Array(dustCount * 3);
    for (var d = 0; d < dustCount; d++) {
      dustPos[d * 3] = (Math.random() - 0.5) * 25;
      dustPos[d * 3 + 1] = 0.5 + Math.random() * 6.8;
      dustPos[d * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.24,
        transparent: true,
        opacity: 0.72,
        sizeAttenuation: true,
      })
    );
    dustPoints.visible = false;
    scene.add(dustPoints);

    // Crisp Painted Court Lines (y = 0.015)
    courtLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    var lw = 0.10;
    function addLine(w, len, x, z) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), courtLineMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.015, z);
      scene.add(m);
    }
    var dW = COURT_DIMS.doublesHalfW;
    var sW = COURT_DIMS.singlesHalfW;
    var hL = COURT_DIMS.halfL;
    var svcZ = COURT_DIMS.serviceZ;

    addLine(dW * 2 + lw, lw, 0, hL);
    addLine(dW * 2 + lw, lw, 0, -hL);
    addLine(lw, hL * 2, -dW, 0);
    addLine(lw, hL * 2, dW, 0);
    addLine(lw, hL * 2, -sW, 0);
    addLine(lw, hL * 2, sW, 0);
    addLine(sW * 2, lw, 0, svcZ);
    addLine(sW * 2, lw, 0, -svcZ);
    addLine(lw, svcZ * 2, 0, 0);
    addLine(lw, 0.40, 0, hL - 0.20);
    addLine(lw, 0.40, 0, -hL + 0.20);

    // 3D Net at z = 0 spanning netPostX * 2
    var postMat = new THREE.MeshPhongMaterial({ color: 0x334155, shininess: 60 });
    var capMat = new THREE.MeshPhongMaterial({ color: 0xfacc15, shininess: 80 });
    var postGeo = new THREE.CylinderGeometry(0.085, 0.095, COURT_DIMS.netPostH, 8);
    var capGeo = new THREE.SphereGeometry(0.115, 8, 6);
    var postPositions = [-COURT_DIMS.netPostX, COURT_DIMS.netPostX];
    for (var p = 0; p < 2; p++) {
      var post = new THREE.Mesh(postGeo, postMat);
      post.position.set(postPositions[p], COURT_DIMS.netPostH * 0.5, 0);
      post.castShadow = true;
      scene.add(post);
      var cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(postPositions[p], COURT_DIMS.netPostH + 0.04, 0);
      scene.add(cap);
    }

    var netSpan = COURT_DIMS.netPostX * 2;
    var netSagDrop = Math.max(0.04, COURT_DIMS.netPostH - COURT_DIMS.netCenterH);
    var netGeo = new THREE.PlaneGeometry(netSpan, 0.92, 14, 1);
    var netPosAttr = netGeo.attributes.position;
    netBasePos = new Float32Array(netPosAttr.array.length);
    for (var ni = 0; ni < netPosAttr.count; ni++) {
      var nx = netPosAttr.getX(ni);
      var ny = netPosAttr.getY(ni);
      var sag = (1 - (nx * nx) / (COURT_DIMS.netPostX * COURT_DIMS.netPostX)) * netSagDrop;
      if (ny > 0) ny -= sag;
      netPosAttr.setY(ni, ny);
    }
    netBasePos.set(netPosAttr.array);

    var netMat = new THREE.MeshBasicMaterial({
      map: makeNetTexture(THREE),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    netMesh = new THREE.Mesh(netGeo, netMat);
    netMesh.position.set(0, 0.52, 0);
    scene.add(netMesh);

    // Net white top tape
    var tapeGeo = new THREE.BoxGeometry(netSpan, 0.085, 0.055, 14, 1, 1);
    var tapePosAttr = tapeGeo.attributes.position;
    tapeBasePos = new Float32Array(tapePosAttr.array.length);
    for (var ti = 0; ti < tapePosAttr.count; ti++) {
      var tx = tapePosAttr.getX(ti);
      var ty = tapePosAttr.getY(ti);
      var tSag = (1 - (tx * tx) / (COURT_DIMS.netPostX * COURT_DIMS.netPostX)) * netSagDrop;
      tapePosAttr.setY(ti, ty - tSag);
    }
    tapeBasePos.set(tapePosAttr.array);
    var tapeMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    netTopTape = new THREE.Mesh(tapeGeo, tapeMat);
    netTopTape.position.set(0, 1.00, 0);
    netTopTape.castShadow = true;
    scene.add(netTopTape);

    // On-Court Stadium Props: Umpire High Chair, Side Dugout Benches, Live Speed Radar Boards
    umpireChairGroup = buildUmpireChair(THREE);
    scene.add(umpireChairGroup);

    dugoutGroup = buildDugoutBenches(THREE);
    scene.add(dugoutGroup);

    radarCanvas = document.createElement('canvas');
    radarCanvas.width = 256;
    radarCanvas.height = 128;
    radarCtx = radarCanvas.getContext('2d');
    radarTex = new THREE.CanvasTexture(radarCanvas);
    radarTex.minFilter = THREE.LinearFilter;
    radarTex.magFilter = THREE.LinearFilter;
    lastRadarKmh = null;
    updateSpeedRadarCanvas('---');
    var radarScreenMat = new THREE.MeshBasicMaterial({ map: radarTex });

    radarFarGroup = buildSpeedRadarBoard(THREE, radarScreenMat);
    radarFarGroup.position.set(3.8, 0.72, -15.4);
    scene.add(radarFarGroup);

    radarNearGroup = buildSpeedRadarBoard(THREE, radarScreenMat);
    radarNearGroup.position.set(-3.8, 0.72, 15.4);
    radarNearGroup.rotation.y = Math.PI;
    radarNearGroup.visible = false;
    scene.add(radarNearGroup);

    // Tiered Stadium Stands & Sleek Perimeter Railings
    standWallMat = new THREE.MeshLambertMaterial({ color: 0x1e3a8a });
    standStepMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    railBarMat = new THREE.MeshPhongMaterial({ color: 0x38bdf8, shininess: 65 });
    var railPostMat = new THREE.MeshPhongMaterial({ color: 0xe2e8f0, shininess: 65 });

    function addStand(w, h, d, x, y, z, mat) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      scene.add(m);
    }

    // Left & Right low perimeter walls + tiered stands (outside 28 x 44 apron)
    addStand(0.45, 0.85, 44, -13.9, 0.425, 0, standWallMat);
    addStand(0.45, 0.85, 44, 13.9, 0.425, 0, standWallMat);
    addStand(2.3, 1.65, 44, -15.3, 0.825, 0, standStepMat);
    addStand(2.3, 1.65, 44, 15.3, 0.825, 0, standStepMat);
    addStand(2.4, 2.75, 44, -17.6, 1.375, 0, standWallMat);
    addStand(2.4, 2.75, 44, 17.6, 1.375, 0, standWallMat);

    // Far back wall + tiered stands (-Z)
    addStand(33, 0.95, 0.45, 0, 0.475, -21.9, standWallMat);
    addStand(35, 1.85, 2.4, 0, 0.925, -23.3, standStepMat);
    addStand(37, 2.95, 2.5, 0, 1.475, -25.6, standWallMat);

    // Near retaining wall (+Z, kept low at 0.65m so it never occludes camera)
    addStand(28.4, 0.65, 0.45, 0, 0.325, 21.9, standWallMat);

    // Sleek Perimeter Top Railings & Posts
    var sideRailGeo = new THREE.BoxGeometry(0.10, 0.08, 43.8);
    var sideRailL = new THREE.Mesh(sideRailGeo, railBarMat);
    sideRailL.position.set(-13.9, 1.12, 0);
    var sideRailR = new THREE.Mesh(sideRailGeo, railBarMat);
    sideRailR.position.set(13.9, 1.12, 0);
    var farRail = new THREE.Mesh(new THREE.BoxGeometry(27.9, 0.08, 0.10), railBarMat);
    farRail.position.set(0, 1.22, -21.9);
    var nearRail = new THREE.Mesh(new THREE.BoxGeometry(27.9, 0.06, 0.08), railBarMat);
    nearRail.position.set(0, 0.78, 21.9);
    scene.add(sideRailL, sideRailR, farRail, nearRail);

    var railPostGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.30, 6);
    for (var rz = -20; rz <= 20; rz += 4) {
      var rpL = new THREE.Mesh(railPostGeo, railPostMat);
      rpL.position.set(-13.9, 0.97, rz);
      var rpR = new THREE.Mesh(railPostGeo, railPostMat);
      rpR.position.set(13.9, 0.97, rz);
      scene.add(rpL, rpR);
    }
    for (var rx = -12; rx <= 12; rx += 4) {
      var rpF = new THREE.Mesh(railPostGeo, railPostMat);
      rpF.position.set(rx, 1.08, -21.9);
      scene.add(rpF);
    }

    // Colored Stadium Sponsor/Title Banners
    bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 512;
    bannerCanvas.height = 64;
    bannerCtx = bannerCanvas.getContext('2d');
    bannerTex = new THREE.CanvasTexture(bannerCanvas);
    bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex });

    function addBanner(w, h, x, y, z, ry) {
      var b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat);
      b.position.set(x, y, z);
      b.rotation.y = ry;
      scene.add(b);
    }
    addBanner(11.6, 0.85, -7.0, 0.50, -21.64, 0);
    addBanner(11.6, 0.85, 7.0, 0.50, -21.64, 0);
    addBanner(11.6, 0.62, -7.0, 0.35, 21.64, Math.PI);
    addBanner(11.6, 0.62, 7.0, 0.35, 21.64, Math.PI);
    addBanner(12.0, 0.78, -13.64, 0.48, -8.5, Math.PI / 2);
    addBanner(12.0, 0.78, -13.64, 0.48, 8.5, Math.PI / 2);
    addBanner(12.0, 0.78, 13.64, 0.48, -8.5, -Math.PI / 2);
    addBanner(12.0, 0.78, 13.64, 0.48, 8.5, -Math.PI / 2);

    // Corner Floodlight Towers + Urban Dusk Floodlight Glow (CEASA-BA)
    var poleGeo = new THREE.CylinderGeometry(0.18, 0.26, 10.6, 6);
    var headGeo = new THREE.BoxGeometry(1.6, 0.92, 0.48);
    var headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    floodlightGlowGroup = new THREE.Group();
    var glowConeGeo = new THREE.ConeGeometry(4.8, 13.0, 10, 1, true);
    var glowConeMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    var glowOrbGeo = new THREE.SphereGeometry(1.15, 8, 6);
    var glowOrbMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    var corners = [
      [-15.6, -22.6, 0.5],
      [15.6, -22.6, -0.5],
      [-15.6, 21.4, 2.5],
      [15.6, 21.4, -2.5],
    ];
    for (var c = 0; c < corners.length; c++) {
      var pole = new THREE.Mesh(poleGeo, postMat);
      pole.position.set(corners[c][0], 5.3, corners[c][1]);
      scene.add(pole);
      var head = new THREE.Mesh(headGeo, headMat);
      head.position.set(corners[c][0], 10.7, corners[c][1]);
      head.rotation.y = corners[c][2];
      head.rotation.x = 0.35;
      scene.add(head);

      var orb = new THREE.Mesh(glowOrbGeo, glowOrbMat);
      orb.position.set(corners[c][0], 10.7, corners[c][1]);
      floodlightGlowGroup.add(orb);

      var cone = new THREE.Mesh(glowConeGeo, glowConeMat);
      cone.position.set(corners[c][0] * 0.65, 5.2, corners[c][1] * 0.65);
      cone.lookAt(0, 0, 0);
      cone.rotateX(-Math.PI / 2);
      floodlightGlowGroup.add(cone);
    }
    floodlightGlowGroup.visible = false;
    scene.add(floodlightGlowGroup);

    // Two-Tone Seated Spectator Silhouettes (1 InstancedMesh draw call, 72 spectators)
    var specGeo = createSeatedSpectatorGeometry(THREE);
    var specMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    crowdData = [];

    var idx;
    for (idx = 0; idx < 11; idx++) {
      var zPos = -17.5 + idx * 3.5;
      crowdData.push({ x: -15.2, y: 1.92, z: zPos, phase: idx * 0.7, speed: 3.2 + (idx % 3) * 0.6, color: CROWD_COLORS[idx % CROWD_COLORS.length], ry: Math.PI / 2 });
      crowdData.push({ x: -17.4, y: 3.02, z: zPos + 0.7, phase: idx * 1.1, speed: 3.0 + ((idx + 1) % 3) * 0.6, color: CROWD_COLORS[(idx + 2) % CROWD_COLORS.length], ry: Math.PI / 2 });
      crowdData.push({ x: 15.2, y: 1.92, z: zPos, phase: idx * 0.9, speed: 3.1 + ((idx + 2) % 3) * 0.6, color: CROWD_COLORS[(idx + 4) % CROWD_COLORS.length], ry: -Math.PI / 2 });
      crowdData.push({ x: 17.4, y: 3.02, z: zPos + 0.7, phase: idx * 1.3, speed: 3.3 + (idx % 3) * 0.6, color: CROWD_COLORS[(idx + 6) % CROWD_COLORS.length], ry: -Math.PI / 2 });
    }
    for (idx = 0; idx < 14; idx++) {
      var xPos = -13.0 + idx * 2.0;
      crowdData.push({ x: xPos, y: 2.12, z: -23.2, phase: idx * 0.8, speed: 3.4 + (idx % 2) * 0.5, color: CROWD_COLORS[(idx + 1) % CROWD_COLORS.length], ry: 0 });
      crowdData.push({ x: xPos + 0.4, y: 3.22, z: -25.4, phase: idx * 1.4, speed: 3.1 + ((idx + 1) % 2) * 0.6, color: CROWD_COLORS[(idx + 3) % CROWD_COLORS.length], ry: 0 });
    }

    crowdMesh = new THREE.InstancedMesh(specGeo, specMat, crowdData.length);
    for (var ci = 0; ci < crowdData.length; ci++) {
      var cdInit = crowdData[ci];
      tmpObjPos.set(cdInit.x, cdInit.y, cdInit.z);
      tmpObjScale.set(1, 1, 1);
      tmpObjQuat.setFromAxisAngle(tmpUp, cdInit.ry);
      tmpMat4.compose(tmpObjPos, tmpObjQuat, tmpObjScale);
      crowdMesh.setMatrixAt(ci, tmpMat4);
      tmpColor.setHex(cdInit.color);
      crowdMesh.setColorAt(ci, tmpColor);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    scene.add(crowdMesh);
  }

  function buildHazardPool(THREE) {
    var iceTex = makeIcePuddleTexture(THREE);
    var baseDiscGeo = new THREE.CircleGeometry(1, 20);
    var ringGeo = new THREE.RingGeometry(0.80, 1.02, 20);
    var innerRingGeo = new THREE.RingGeometry(0.42, 0.56, 18);

    hazardPool = [];
    for (var h = 0; h < HAZARD_POOL_SIZE; h++) {
      var root = new THREE.Group();
      root.position.set(0, 0.022, 0);
      root.visible = false;

      // 1. ICE (Galo de Kalça): frosted translucent puddle + jagged crystal spikes + frost glow
      var iceGroup = new THREE.Group();
      var icePuddleMat = new THREE.MeshBasicMaterial({
        map: iceTex,
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var icePuddle = new THREE.Mesh(baseDiscGeo, icePuddleMat);
      icePuddle.rotation.x = -Math.PI / 2;

      var iceGlowMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var iceGlowRing = new THREE.Mesh(ringGeo, iceGlowMat);
      iceGlowRing.rotation.x = -Math.PI / 2;
      iceGlowRing.position.y = 0.004;

      var iceCrystalMat = new THREE.MeshPhongMaterial({
        color: 0x67e8f9,
        emissive: 0x0891b2,
        shininess: 90,
        transparent: true,
        opacity: 0.84,
      });
      var crystalGeo = new THREE.ConeGeometry(0.11, 0.44, 4);
      var iceCrystals = [];
      for (var ic = 0; ic < 8; ic++) {
        var ang = (ic / 8) * TWO_PI;
        var crystal = new THREE.Mesh(crystalGeo, iceCrystalMat);
        crystal.position.set(Math.cos(ang) * 0.88, 0.16, Math.sin(ang) * 0.88);
        crystal.rotation.z = -Math.cos(ang) * 0.35;
        crystal.rotation.x = Math.sin(ang) * 0.35;
        iceGroup.add(crystal);
        iceCrystals.push(crystal);
      }
      iceGroup.add(icePuddle, iceGlowRing);
      root.add(iceGroup);

      // 2. FIRE (Galo Bruxo): arcane orange-purple scorch zone + 6 flickering 3D flame cones
      var fireGroup = new THREE.Group();
      var fireScorchMat = new THREE.MeshBasicMaterial({
        color: 0x3b0764,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var fireScorch = new THREE.Mesh(baseDiscGeo, fireScorchMat);
      fireScorch.rotation.x = -Math.PI / 2;

      var fireRingMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var fireRing = new THREE.Mesh(ringGeo, fireRingMat);
      fireRing.rotation.x = -Math.PI / 2;
      fireRing.position.y = 0.005;

      var fireArcaneMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var fireArcaneRing = new THREE.Mesh(innerRingGeo, fireArcaneMat);
      fireArcaneRing.rotation.x = -Math.PI / 2;
      fireArcaneRing.position.y = 0.008;

      var flameGeo = new THREE.ConeGeometry(0.18, 0.82, 5);
      var flameMatA = new THREE.MeshBasicMaterial({
        color: 0xff6b00,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      var flameMatB = new THREE.MeshBasicMaterial({
        color: 0xc026d3,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      var fireFlames = [];
      for (var ff = 0; ff < 6; ff++) {
        var fAng = (ff / 6) * TWO_PI;
        var fRad = (ff % 2 === 0) ? 0.56 : 0.30;
        var flame = new THREE.Mesh(flameGeo, (ff % 2 === 0) ? flameMatA : flameMatB);
        flame.position.set(Math.cos(fAng) * fRad, 0.36, Math.sin(fAng) * fRad);
        fireGroup.add(flame);
        fireFlames.push({ mesh: flame, baseAng: fAng, baseRad: fRad });
      }
      fireGroup.add(fireScorch, fireRing, fireArcaneRing);
      root.add(fireGroup);

      // 3. CRATER (Galo Sniper): dark impact crater + rotating tactical red/gold sniper reticle + crosshairs
      var craterGroup = new THREE.Group();
      var craterBaseMat = new THREE.MeshBasicMaterial({
        color: 0x1c1917,
        transparent: true,
        opacity: 0.84,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var craterBase = new THREE.Mesh(baseDiscGeo, craterBaseMat);
      craterBase.rotation.x = -Math.PI / 2;

      var craterRimMat = new THREE.MeshBasicMaterial({
        color: 0x78350f,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var craterRim = new THREE.Mesh(ringGeo, craterRimMat);
      craterRim.rotation.x = -Math.PI / 2;
      craterRim.position.y = 0.004;

      var reticleGroup = new THREE.Group();
      reticleGroup.position.y = 0.010;
      var reticleRedMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var reticleGoldMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var retOuter = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.76, 24), reticleRedMat);
      retOuter.rotation.x = -Math.PI / 2;
      var retInner = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.34, 18), reticleGoldMat);
      retInner.rotation.x = -Math.PI / 2;
      var crossH = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.075), reticleRedMat);
      crossH.rotation.x = -Math.PI / 2;
      var crossV = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 1.76), reticleGoldMat);
      crossV.rotation.x = -Math.PI / 2;
      reticleGroup.add(retOuter, retInner, crossH, crossV);

      craterGroup.add(craterBase, craterRim, reticleGroup);
      root.add(craterGroup);

      // 4. MUD (Galo de Bota): cracked seismic lime-gold shockwave ring + muddy splatter pool
      var mudGroup = new THREE.Group();
      var mudPoolMat = new THREE.MeshBasicMaterial({
        color: 0x5c3a1b,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var mudPool = new THREE.Mesh(baseDiscGeo, mudPoolMat);
      mudPool.rotation.x = -Math.PI / 2;

      var mudShockMat = new THREE.MeshBasicMaterial({
        color: 0xa3e635,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var mudShockRing = new THREE.Mesh(ringGeo, mudShockMat);
      mudShockRing.rotation.x = -Math.PI / 2;
      mudShockRing.position.y = 0.006;

      var mudGoldMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var mudPulseRing = new THREE.Mesh(innerRingGeo, mudGoldMat);
      mudPulseRing.rotation.x = -Math.PI / 2;
      mudPulseRing.position.y = 0.009;

      mudGroup.add(mudPool, mudShockRing, mudPulseRing);
      root.add(mudGroup);

      // 5. POISON (Galo Peste): crimson-toxic-green bubbling miasma pool + rising toxic bubble spheres
      var poisonGroup = new THREE.Group();
      var poisonPoolMat = new THREE.MeshBasicMaterial({
        color: 0x4c0519,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var poisonPool = new THREE.Mesh(baseDiscGeo, poisonPoolMat);
      poisonPool.rotation.x = -Math.PI / 2;

      var poisonRingMat = new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var poisonRing = new THREE.Mesh(ringGeo, poisonRingMat);
      poisonRing.rotation.x = -Math.PI / 2;
      poisonRing.position.y = 0.005;

      var bubbleGeo = new THREE.SphereGeometry(0.11, 7, 5);
      var bubbleMat = new THREE.MeshBasicMaterial({
        color: 0x86efac,
        transparent: true,
        opacity: 0.80,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      var poisonBubbles = [];
      for (var pb = 0; pb < 6; pb++) {
        var bAng = (pb / 6) * TWO_PI + 0.4;
        var bRad = 0.28 + (pb % 3) * 0.22;
        var bub = new THREE.Mesh(bubbleGeo, bubbleMat);
        bub.position.set(Math.cos(bAng) * bRad, 0.1, Math.sin(bAng) * bRad);
        poisonGroup.add(bub);
        poisonBubbles.push({ mesh: bub, phase: pb * 0.17, baseX: Math.cos(bAng) * bRad, baseZ: Math.sin(bAng) * bRad });
      }
      poisonGroup.add(poisonPool, poisonRing);
      root.add(poisonGroup);

      scene.add(root);
      hazardPool.push({
        root: root,
        iceGroup: iceGroup,
        icePuddleMat: icePuddleMat,
        iceGlowRing: iceGlowRing,
        iceGlowMat: iceGlowMat,
        iceCrystalMat: iceCrystalMat,
        iceCrystals: iceCrystals,
        fireGroup: fireGroup,
        fireScorchMat: fireScorchMat,
        fireRing: fireRing,
        fireRingMat: fireRingMat,
        fireArcaneRing: fireArcaneRing,
        fireArcaneMat: fireArcaneMat,
        flameMatA: flameMatA,
        flameMatB: flameMatB,
        fireFlames: fireFlames,
        craterGroup: craterGroup,
        craterBaseMat: craterBaseMat,
        craterRimMat: craterRimMat,
        reticleGroup: reticleGroup,
        reticleRedMat: reticleRedMat,
        reticleGoldMat: reticleGoldMat,
        mudGroup: mudGroup,
        mudPoolMat: mudPoolMat,
        mudShockRing: mudShockRing,
        mudShockMat: mudShockMat,
        mudPulseRing: mudPulseRing,
        mudGoldMat: mudGoldMat,
        poisonGroup: poisonGroup,
        poisonPoolMat: poisonPoolMat,
        poisonRing: poisonRing,
        poisonRingMat: poisonRingMat,
        bubbleMat: bubbleMat,
        poisonBubbles: poisonBubbles,
      });
    }
  }

  function buildBallAndVfx(THREE) {
    ballGroup = new THREE.Group();
    var ballGeo = new THREE.SphereGeometry(COURT_DIMS.ballRadius, 12, 10);
    var ballMat = new THREE.MeshPhongMaterial({
      map: makeTennisBallTexture(THREE),
      emissive: 0x3b4800,
      shininess: 35,
      transparent: true,
      opacity: 1,
    });
    ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    ballGroup.add(ballMesh);

    ballHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ballHalo = new THREE.Mesh(new THREE.SphereGeometry(COURT_DIMS.ballRadius, 8, 6), ballHaloMat);
    ballHalo.visible = false;
    ballGroup.add(ballHalo);

    // TBRB Original Special 3D Projectiles attached to ballGroup (zero alloc in render)
    // 1. Galo Sniper: Bazuca Bullet Bill
    specialBulletGroup = new THREE.Group();
    specialBulletGroup.visible = false;
    var bbBodyMat = new THREE.MeshPhongMaterial({ color: 0x111827, shininess: 90 });
    var bbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.62, 10), bbBodyMat);
    bbBody.rotation.x = Math.PI / 2;
    var bbNose = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bbBodyMat);
    bbNose.position.z = 0.31;
    var bbRim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 10), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
    bbRim.rotation.x = Math.PI / 2;
    bbRim.position.z = -0.28;
    var bbEyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    var bbPupilMat = new THREE.MeshBasicMaterial({ color: 0x090b10 });
    var bbEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), bbEyeMat);
    bbEyeL.position.set(-0.16, 0.08, 0.16);
    var bbEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), bbEyeMat);
    bbEyeR.position.set(0.16, 0.08, 0.16);
    var bbPupL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 5, 4), bbPupilMat);
    bbPupL.position.set(-0.19, 0.08, 0.21);
    var bbPupR = new THREE.Mesh(new THREE.SphereGeometry(0.038, 5, 4), bbPupilMat);
    bbPupR.position.set(0.19, 0.08, 0.21);
    specialBulletFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.20, 0.65, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    specialBulletFlame.rotation.x = -Math.PI / 2;
    specialBulletFlame.position.z = -0.58;
    specialBulletGroup.add(bbBody, bbNose, bbRim, bbEyeL, bbEyeR, bbPupL, bbPupR, specialBulletFlame);
    ballGroup.add(specialBulletGroup);

    // 2. Galo Bruxo: Vingarde Leve Ovo (levitating arcane egg + orbiting rune rings)
    specialEggGroup = new THREE.Group();
    specialEggGroup.visible = false;
    var eggMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 10, 8),
      new THREE.MeshPhongMaterial({ color: 0xfef3c7, emissive: 0x6b21a8, emissiveIntensity: 0.45, shininess: 70 })
    );
    eggMesh.scale.set(0.84, 1.24, 0.84);
    var eggRingMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    specialEggRingA = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 6, 18), eggRingMat);
    specialEggRingB = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.03, 6, 18), new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    specialEggRingB.rotation.x = Math.PI / 2;
    specialEggGroup.add(eggMesh, specialEggRingA, specialEggRingB);
    ballGroup.add(specialEggGroup);

    // 3. Galo de Kalça: Gingado & Chicote de Cinto neon whip rings
    specialDiscoGroup = new THREE.Group();
    specialDiscoGroup.visible = false;
    specialDiscoRingMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    var discoR1 = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 6, 16), specialDiscoRingMat);
    var discoR2 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 16), specialDiscoRingMat);
    discoR2.rotation.y = Math.PI / 2;
    specialDiscoGroup.add(discoR1, discoR2);
    ballGroup.add(specialDiscoGroup);

    // 4. Galo Peste: Pena de Morte dark shadow orb
    specialPlagueGroup = new THREE.Group();
    specialPlagueGroup.visible = false;
    var plagueCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x18181b })
    );
    var plagueRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.05, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    plagueRing.rotation.x = Math.PI / 3;
    specialPlagueGroup.add(plagueCore, plagueRing);
    ballGroup.add(specialPlagueGroup);

    scene.add(ballGroup);

    // Impact Spectacle VFX (pre-allocated once, reused on TBRB special bounces)
    // A. Galo de Bota: Giant Boot / Jordan Stomp dropping from the sky
    var stompRoot = new THREE.Group();
    stompRoot.visible = false;
    var stompGreenMat = new THREE.MeshPhongMaterial({ color: 0x22c55e, shininess: 65, transparent: true, opacity: 0.95 });
    var stompYellowMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 });
    var stompSoleMat = new THREE.MeshLambertMaterial({ color: 0x14532d, transparent: true, opacity: 0.95 });
    var stompShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 1.35, 10), stompGreenMat);
    stompShaft.position.set(0, 0.92, -0.25);
    var stompCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.62, 0.30, 10), stompYellowMat);
    stompCuff.position.set(0, 1.62, -0.25);
    var stompFoot = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 1.85), stompGreenMat);
    stompFoot.position.set(0, 0.35, 0.25);
    var stompToe = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), stompGreenMat);
    stompToe.scale.set(1.0, 0.62, 1.0);
    stompToe.position.set(0, 0.32, 1.12);
    var stompSole = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 2.25), stompSoleMat);
    stompSole.position.set(0, 0.07, 0.32);
    var stompRingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var stompRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.4, 20), stompRingMat);
    stompRing.rotation.x = -Math.PI / 2;
    stompRing.position.y = 0.05;
    var stompBootMeshGroup = new THREE.Group();
    stompBootMeshGroup.add(stompShaft, stompCuff, stompFoot, stompToe, stompSole);
    stompRoot.add(stompBootMeshGroup, stompRing);
    scene.add(stompRoot);
    stompBootFx = {
      root: stompRoot,
      bootGroup: stompBootMeshGroup,
      ring: stompRing,
      ringMat: stompRingMat,
      mats: [stompGreenMat, stompYellowMat, stompSoleMat],
      t: 0,
      dur: 1.05,
    };

    // B. Galo Peste: Sky Lightning Bolt Strike (fatalityPeste)
    var boltRoot = new THREE.Group();
    boltRoot.visible = false;
    var boltCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
    var boltGlowMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    var boltSegs = [
      [0, 13.0, 0, 0.32, 3.6, 0.22],
      [0.55, 9.8, 0.15, 0.28, 3.5, -0.30],
      [-0.45, 6.6, -0.1, 0.26, 3.5, 0.28],
      [0.35, 3.6, 0.1, 0.24, 3.4, -0.22],
      [0.0, 1.1, 0.0, 0.22, 2.5, 0.08],
    ];
    for (var bs = 0; bs < boltSegs.length; bs++) {
      var sg = boltSegs[bs];
      var bCore = new THREE.Mesh(new THREE.CylinderGeometry(sg[3] * 0.55, sg[3] * 0.45, sg[4], 6), boltCoreMat);
      bCore.position.set(sg[0], sg[1], sg[2]);
      bCore.rotation.z = sg[5];
      var bGlow = new THREE.Mesh(new THREE.CylinderGeometry(sg[3] * 1.45, sg[3] * 1.25, sg[4], 6), boltGlowMat);
      bGlow.position.set(sg[0], sg[1], sg[2]);
      bGlow.rotation.z = sg[5];
      boltRoot.add(bGlow, bCore);
    }
    var boltDiscMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var boltDisc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), boltDiscMat);
    boltDisc.rotation.x = -Math.PI / 2;
    boltDisc.position.y = 0.06;
    boltRoot.add(boltDisc);
    scene.add(boltRoot);
    lightningStrikeFx = {
      root: boltRoot,
      coreMat: boltCoreMat,
      glowMat: boltGlowMat,
      discMat: boltDiscMat,
      disc: boltDisc,
      t: 0,
      dur: 0.62,
    };

    // C. Galo Sniper: Bazuca Explosion Burst (fatalitySniper)
    var expRoot = new THREE.Group();
    expRoot.visible = false;
    var expCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    var expOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    var expRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var expCore = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), expCoreMat);
    expCore.position.y = 0.65;
    var expOuter = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 8), expOuterMat);
    expOuter.position.y = 0.72;
    var expRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.55, 20), expRingMat);
    expRing.rotation.x = -Math.PI / 2;
    expRing.position.y = 0.06;
    expRoot.add(expOuter, expCore, expRing);
    scene.add(expRoot);
    explosionFx = {
      root: expRoot,
      core: expCore,
      outer: expOuter,
      ring: expRing,
      coreMat: expCoreMat,
      outerMat: expOuterMat,
      ringMat: expRingMat,
      t: 0,
      dur: 0.65,
    };

    ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.25, 12),
      new THREE.MeshBasicMaterial({ color: 0x050814, transparent: true, opacity: 0.48, depthWrite: false })
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.02;
    scene.add(ballShadow);

    // Tapered Shot Ribbon Trail (zero per-frame alloc)
    trailPositions = new Float32Array(TRAIL_LEN * 2 * 3);
    trailColors = new Float32Array(TRAIL_LEN * 2 * 3);
    var trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));

    var indices = [];
    for (var i = 0; i < TRAIL_LEN - 1; i++) {
      var a = i * 2;
      var b = a + 1;
      var c = a + 2;
      var d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    trailGeo.setIndex(indices);

    var trailMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.frustumCulled = false;
    scene.add(trailMesh);

    for (var t = 0; t < TRAIL_LEN; t++) {
      trailRing.push({ x: 0, y: -5, z: 0, shot: 'topspin', color: 0xff5722, isPower: false, isCharged: false, active: false });
    }

    // Volumetric Smoky Power Trail (18 small soft puff spheres, 1 InstancedMesh)
    var puffGeo = new THREE.SphereGeometry(0.28, 8, 6);
    var puffMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    puffMesh = new THREE.InstancedMesh(puffGeo, puffMat, PUFF_POOL_SIZE);
    puffMesh.frustumCulled = false;
    puffs = [];
    for (var pf = 0; pf < PUFF_POOL_SIZE; pf++) {
      puffs.push({ active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.42, baseScale: 1.0, color: 0xfacc15 });
      tmpObjPos.set(0, -10, 0);
      tmpObjScale.set(0, 0, 0);
      tmpObjQuat.identity();
      tmpMat4.compose(tmpObjPos, tmpObjQuat, tmpObjScale);
      puffMesh.setMatrixAt(pf, tmpMat4);
      tmpColor.setHex(0xfacc15);
      puffMesh.setColorAt(pf, tmpColor);
    }
    puffMesh.instanceMatrix.needsUpdate = true;
    if (puffMesh.instanceColor) puffMesh.instanceColor.needsUpdate = true;
    scene.add(puffMesh);

    // Elemental Hazard Zone Pool
    buildHazardPool(THREE);

    // Pulsing Court Landing Marker + Shrinking Rhythm Timing Ring
    landingMarkerGroup = new THREE.Group();
    landingRingMat = new THREE.MeshBasicMaterial({
      color: 0xff5722,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    landingFillMat = new THREE.MeshBasicMaterial({
      color: 0xff5722,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    targetShrinkMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    landingOuterRing = new THREE.Mesh(new THREE.RingGeometry(0.30, 0.45, 20), landingRingMat);
    landingOuterRing.rotation.x = -Math.PI / 2;
    landingFill = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), landingFillMat);
    landingFill.rotation.x = -Math.PI / 2;
    targetShrinkRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.41, 18), targetShrinkMat);
    targetShrinkRing.rotation.x = -Math.PI / 2;
    targetShrinkRing.position.y = 0.004;
    targetShrinkRing.visible = false;
    landingMarkerGroup.add(landingOuterRing, landingFill, targetShrinkRing);
    landingMarkerGroup.position.y = 0.025;
    landingMarkerGroup.visible = false;
    scene.add(landingMarkerGroup);

    // Golden Star Point Marker
    starPointGroup = new THREE.Group();
    var starShape = new THREE.Shape();
    for (var si = 0; si < 10; si++) {
      var r = (si % 2 === 0) ? 0.65 : 0.28;
      var a = (si / 10) * TWO_PI - Math.PI / 2;
      if (si === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    var starGeo = new THREE.ShapeGeometry(starShape);
    var starMesh = new THREE.Mesh(
      starGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
    );
    starMesh.rotation.x = -Math.PI / 2;
    var starOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.88, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    starOuter.rotation.x = -Math.PI / 2;
    starPointGroup.add(starMesh, starOuter);
    starPointGroup.position.y = 0.03;
    starPointGroup.visible = false;
    scene.add(starPointGroup);

    // Hit Spark Pool (1 InstancedMesh)
    var sparkGeo = new THREE.OctahedronGeometry(0.095, 0);
    var sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_POOL_SIZE);
    sparkMesh.frustumCulled = false;
    sparks = [];
    for (var k = 0; k < SPARK_POOL_SIZE; k++) {
      sparks.push({ active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35, color: 0xfacc15 });
      tmpObjPos.set(0, -10, 0);
      tmpObjScale.set(0, 0, 0);
      tmpObjQuat.identity();
      tmpMat4.compose(tmpObjPos, tmpObjQuat, tmpObjScale);
      sparkMesh.setMatrixAt(k, tmpMat4);
      tmpColor.setHex(0xfacc15);
      sparkMesh.setColorAt(k, tmpColor);
    }
    sparkMesh.instanceMatrix.needsUpdate = true;
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    scene.add(sparkMesh);
  }

  function buildRoosterSlot(THREE, slotIndex, charId, badgeText) {
    var roosterId = resolveRoosterId(charId);
    var frontTex = loadCachedSpriteTexture(THREE, roosterId, 'front');
    var backTex = loadCachedSpriteTexture(THREE, roosterId, 'back');
    var swingTex = loadCachedSpriteTexture(THREE, roosterId, 'swing');
    var run1Tex = loadCachedSpriteTexture(THREE, roosterId, 'run1');
    var run2Tex = loadCachedSpriteTexture(THREE, roosterId, 'run2');
    var diveTex = loadCachedSpriteTexture(THREE, roosterId, 'dive');

    var cData = getCharacterData(roosterId);
    var powerColorHex = cData && cData.power && cData.power.color
      ? hexToThreeColor(cData.power.color, 0xfacc15)
      : 0xfacc15;

    var root = new THREE.Group();

    // 1. Ground contact shadow circle (y = 0.018)
    var shadowMat = new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    var shadow = new THREE.Mesh(new THREE.CircleGeometry(0.60, 18), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    root.add(shadow);

    // 2. 3D Charge Power Ring + 3D Charge Fill Arc on court floor (y = 0.025)
    var chargeGroup = new THREE.Group();
    chargeGroup.position.y = 0.025;
    chargeGroup.visible = false;
    root.add(chargeGroup);

    var chargeRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.80, CHARGE_SEGMENTS), chargeRingMat);
    chargeRing.rotation.x = -Math.PI / 2;
    chargeGroup.add(chargeRing);

    var chargeFillGeo = new THREE.RingGeometry(0.42, 0.68, CHARGE_SEGMENTS, 1);
    chargeFillGeo.setDrawRange(0, 0);
    var chargeFillMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var chargeFillArc = new THREE.Mesh(chargeFillGeo, chargeFillMat);
    chargeFillArc.rotation.x = -Math.PI / 2;
    chargeFillArc.rotation.z = Math.PI / 2;
    chargeFillArc.position.y = 0.002;
    chargeGroup.add(chargeFillArc);

    var chargeGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var chargeGlowRing = new THREE.Mesh(new THREE.RingGeometry(0.80, 0.98, 28), chargeGlowMat);
    chargeGlowRing.rotation.x = -Math.PI / 2;
    chargeGlowRing.position.y = 0.003;
    chargeGroup.add(chargeGlowRing);

    // 3. Max Power Ready Halo
    var powerGroup = new THREE.Group();
    powerGroup.visible = false;
    root.add(powerGroup);

    var powerOuterMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var powerOuterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.92, 24, 1, 0, Math.PI * 1.6),
      powerOuterMat
    );
    powerOuterRing.rotation.x = -Math.PI / 2;
    powerOuterRing.position.y = 0.029;
    powerGroup.add(powerOuterRing);

    var powerInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var powerInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.68, 24, 1, 0, Math.PI * 1.45),
      powerInnerMat
    );
    powerInnerRing.rotation.x = -Math.PI / 2;
    powerInnerRing.position.y = 0.032;
    powerGroup.add(powerInnerRing);

    var powerSparkMat = new THREE.MeshBasicMaterial({
      color: 0xffe033,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var powerSparkRing = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.56, 0.42, 14, 1, true), powerSparkMat);
    powerSparkRing.position.y = 0.24;
    powerGroup.add(powerSparkRing);

    var powerSparkDots = [];
    var sparkleGeo = new THREE.OctahedronGeometry(0.075, 0);
    for (var ps = 0; ps < 4; ps++) {
      var dot = new THREE.Mesh(sparkleGeo, powerSparkMat);
      powerGroup.add(dot);
      powerSparkDots.push(dot);
    }

    // 4. Boost Golden-Lime Speed Aura (status === 'boost')
    var boostGroup = new THREE.Group();
    boostGroup.visible = false;
    root.add(boostGroup);

    var boostAuraMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var boostAuraMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 1.45, 12, 1, true), boostAuraMat);
    boostAuraMesh.position.y = 0.76;
    var boostRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var boostRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.86, 18), boostRingMat);
    boostRingMesh.position.y = 0.04;
    boostRingMesh.rotation.x = -Math.PI / 2;
    boostGroup.add(boostAuraMesh, boostRingMesh);

    // 5. HD-2D Multi-Frame Animated Sprite Billboard Rig
    var billboardRig = new THREE.Group();
    root.add(billboardRig);

    var spritePivot = new THREE.Group();
    billboardRig.add(spritePivot);

    var spriteMat = new THREE.MeshBasicMaterial({
      map: frontTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    var spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 2.38), spriteMat);
    spriteMesh.position.set(0, 1.16, 0);
    spritePivot.add(spriteMesh);

    // Glowing 3D Slash Arc Mesh flashing next to the rooster on swing
    var slashGroup = new THREE.Group();
    slashGroup.position.set(0, 1.15, 0.14);
    slashGroup.visible = false;
    billboardRig.add(slashGroup);

    var slashOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff5722,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var slashOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.38, 18, 1, -Math.PI * 0.44, Math.PI * 0.88),
      slashOuterMat
    );
    var slashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var slashCore = new THREE.Mesh(
      new THREE.RingGeometry(1.04, 1.22, 18, 1, -Math.PI * 0.36, Math.PI * 0.72),
      slashCoreMat
    );
    slashCore.position.z = 0.02;
    slashGroup.add(slashOuter, slashCore);

    // 6. Orbiting 3D Dizzy Stars above head
    var dizzyGroup = new THREE.Group();
    dizzyGroup.position.set(0, 2.24, 0);
    var dizzyStarShape = new THREE.Shape();
    for (var dsi = 0; dsi < 10; dsi++) {
      var dr = (dsi % 2 === 0) ? 0.11 : 0.048;
      var da = (dsi / 10) * TWO_PI - Math.PI / 2;
      if (dsi === 0) dizzyStarShape.moveTo(Math.cos(da) * dr, Math.sin(da) * dr);
      else dizzyStarShape.lineTo(Math.cos(da) * dr, Math.sin(da) * dr);
    }
    dizzyStarShape.closePath();
    var dizzyStarGeo = new THREE.ShapeGeometry(dizzyStarShape);
    var dizzyMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    var dizzyStars = [];
    for (var ds = 0; ds < 3; ds++) {
      var starM = new THREE.Mesh(dizzyStarGeo, dizzyMat);
      var dAng = (ds / 3) * TWO_PI;
      starM.position.set(Math.cos(dAng) * 0.42, 0, Math.sin(dAng) * 0.42);
      starM.rotation.x = -0.35;
      dizzyGroup.add(starM);
      dizzyStars.push(starM);
    }
    dizzyGroup.visible = false;
    root.add(dizzyGroup);

    // 7. Minimalist Overhead Player Badge Sprite
    var badgeTex = makeBadgeTexture(THREE, badgeText || ('P' + (slotIndex + 1)), PLAYER_COLORS[slotIndex % 4]);
    var badgeMat = new THREE.SpriteMaterial({ map: badgeTex, depthTest: false, transparent: true });
    var badgeSprite = new THREE.Sprite(badgeMat);
    badgeSprite.position.set(0, 2.44, 0);
    badgeSprite.scale.set(0.95 * 0.82, 0.48 * 0.82, 1);
    badgeSprite.renderOrder = 10;
    root.add(badgeSprite);

    return {
      root: root,
      shadow: shadow,
      shadowMat: shadowMat,
      chargeGroup: chargeGroup,
      chargeRing: chargeRing,
      chargeRingMat: chargeRingMat,
      chargeFillGeo: chargeFillGeo,
      chargeFillMat: chargeFillMat,
      chargeGlowRing: chargeGlowRing,
      chargeGlowMat: chargeGlowMat,
      powerGroup: powerGroup,
      powerOuterRing: powerOuterRing,
      powerOuterMat: powerOuterMat,
      powerInnerRing: powerInnerRing,
      powerInnerMat: powerInnerMat,
      powerSparkRing: powerSparkRing,
      powerSparkMat: powerSparkMat,
      powerSparkDots: powerSparkDots,
      boostGroup: boostGroup,
      boostAuraMat: boostAuraMat,
      boostRingMesh: boostRingMesh,
      billboardRig: billboardRig,
      spritePivot: spritePivot,
      spriteMesh: spriteMesh,
      spriteMat: spriteMat,
      texFront: frontTex,
      texBack: backTex,
      texSwing: swingTex,
      texRun1: run1Tex,
      texRun2: run2Tex,
      texDive: diveTex,
      powerColorHex: powerColorHex,
      slashGroup: slashGroup,
      slashOuterMat: slashOuterMat,
      slashCoreMat: slashCoreMat,
      dizzyGroup: dizzyGroup,
      dizzyMat: dizzyMat,
      dizzyStars: dizzyStars,
      badgeSprite: badgeSprite,
      badgeTex: badgeTex,
      prevStatus: '',
      prevDive: false,
      prevX: 0,
      prevZ: 0,
      hasPrevPos: false,
      smoothVx: 0,
      smoothVz: 0,
      walkPhase: slotIndex * 0.9,
      stepDustAccum: 0,
      faceDir: 1,
    };
  }

  function isCachedTexture(tex) {
    if (!tex) return false;
    var k;
    for (k in spriteTexCache) {
      if (spriteTexCache[k] === tex) return true;
    }
    for (k in backdropTexCache) {
      if (backdropTexCache[k] === tex) return true;
    }
    for (k in surfaceTexCache) {
      var entry = surfaceTexCache[k];
      if (entry && (entry.inner === tex || entry.apron === tex || entry.walkway === tex)) {
        return true;
      }
    }
    if (radarTex && tex === radarTex) return true;
    return false;
  }

  function disposeObjectTree(obj, disposeCachedTextures) {
    if (!obj) return;
    obj.traverse(function (node) {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        if (Array.isArray(node.material)) {
          for (var i = 0; i < node.material.length; i++) {
            var matA = node.material[i];
            if (matA.map && (disposeCachedTextures || !isCachedTexture(matA.map))) {
              matA.map.dispose();
            }
            matA.dispose();
          }
        } else {
          var mat = node.material;
          if (mat.map && (disposeCachedTextures || !isCachedTexture(mat.map))) {
            mat.map.dispose();
          }
          mat.dispose();
        }
      }
    });
  }

  function ensurePlayerSlot(slotIndex, charId, badgeText, active) {
    var THREE = global.THREE;
    if (!THREE || !scene) return;
    var meta = slotMeta[slotIndex];
    var existing = playerSlots[slotIndex];

    if (!active) {
      if (existing) existing.root.visible = false;
      meta.active = false;
      return;
    }

    var safeChar = resolveRoosterId(charId);
    var safeBadge = badgeText || ('P' + (slotIndex + 1));

    if (!existing || meta.charId !== safeChar) {
      if (existing) {
        scene.remove(existing.root);
        disposeObjectTree(existing.root, false);
      }
      existing = buildRoosterSlot(THREE, slotIndex, safeChar, safeBadge);
      playerSlots[slotIndex] = existing;
      scene.add(existing.root);
      meta.charId = safeChar;
      meta.badge = safeBadge;
    } else if (meta.badge !== safeBadge) {
      var newTex = makeBadgeTexture(THREE, safeBadge, PLAYER_COLORS[slotIndex % 4]);
      existing.badgeSprite.material.map = newTex;
      existing.badgeSprite.material.needsUpdate = true;
      if (existing.badgeTex) existing.badgeTex.dispose();
      existing.badgeTex = newTex;
      meta.badge = safeBadge;
    }

    existing.root.visible = true;
    meta.active = true;
  }

  function setCourt(courtId) {
    var THREE = global.THREE;
    if (!THREE || !scene) return;
    var id = COURT_THEMES[courtId] ? courtId : 'shopping';
    currentCourtId = id;
    var theme = COURT_THEMES[id];

    scene.background = new THREE.Color(theme.fog);
    scene.fog = new THREE.Fog(theme.fog, 42, 105);
    updateSkyCanvas(theme);
    updateBannerCanvas(theme);

    var surfPair = surfaceTexCache[id];
    if (apronMat) {
      if (surfPair && surfPair.apron) {
        apronMat.map = surfPair.apron;
        apronMat.color.setHex(0xffffff);
      } else {
        apronMat.map = null;
        apronMat.color.setHex(theme.apron);
      }
      apronMat.needsUpdate = true;
    }
    if (innerCourtMat) {
      if (surfPair && surfPair.inner) {
        innerCourtMat.map = surfPair.inner;
        innerCourtMat.color.setHex(0xffffff);
      } else {
        innerCourtMat.map = null;
        innerCourtMat.color.setHex(theme.inner);
      }
      innerCourtMat.needsUpdate = true;
    }

    if (courtLineMat) courtLineMat.color.setHex(theme.line);
    if (standWallMat) standWallMat.color.setHex(theme.standWall);
    if (standStepMat) standStepMat.color.setHex(theme.standStep);
    if (railBarMat) railBarMat.color.setHex(theme.railColor || 0x38bdf8);
    if (dugoutCanopyMat) dugoutCanopyMat.color.setHex(theme.canopyColor || theme.standWall);

    if (brickWalkwaysGroup) brickWalkwaysGroup.visible = !!theme.brickWalkways;
    if (emberRimGroup) emberRimGroup.visible = !!theme.emberRim;
    if (emberPoints) emberPoints.visible = !!theme.emberRim;
    if (dustPoints) dustPoints.visible = !!theme.dustMotes;
    if (floodlightGlowGroup) floodlightGlowGroup.visible = !!theme.floodlightGlow;

    if (backdropMat) {
      var bTex = loadCachedBackdropTexture(THREE, id);
      if (backdropMat.map !== bTex) {
        backdropMat.map = bTex;
        backdropMat.needsUpdate = true;
      }
    }

    if (hemiLight) {
      hemiLight.color.setHex(theme.ambientSky);
      hemiLight.groundColor.setHex(theme.ambientGround);
    }
    if (sunLight) {
      sunLight.color.setHex(theme.sunColor);
      sunLight.intensity = theme.sunIntensity;
    }
  }

  function syncRoster(players) {
    if (!Array.isArray(players)) return;
    for (var i = 0; i < 4; i++) {
      var p = players[i];
      if (!p || p.active === false) {
        ensurePlayerSlot(i, 'sniper', '', false);
      } else {
        var badge = p.badge || (p.isHuman === false ? 'CPU' : ('P' + (i + 1)));
        ensurePlayerSlot(i, p.character || 'sniper', badge, true);
      }
    }
  }

  function setPerspective(flipped) {
    cameraFlip = !!flipped;
    if (radarFarGroup) radarFarGroup.visible = !cameraFlip;
    if (radarNearGroup) radarNearGroup.visible = cameraFlip;
  }

  function setReplayCamera(cfg) {
    if (cfg && cfg.active) {
      replayCamState.active = true;
      replayCamState.focusX = typeof cfg.focusX === 'number' ? cfg.focusX : 0;
      replayCamState.focusY = typeof cfg.focusY === 'number' ? cfg.focusY : 0.5;
      replayCamState.focusZ = typeof cfg.focusZ === 'number' ? cfg.focusZ : 0;
      replayCamState.progress = typeof cfg.progress === 'number'
        ? Math.max(0, Math.min(1, cfg.progress))
        : 0;
    } else {
      replayCamState.active = false;
    }
  }

  function updateCameraFraming() {
    if (!camera) return;
    var aspect = viewW / Math.max(viewH, 1);
    camera.aspect = aspect;

    var fov = 45;
    if (aspect < 1.05) {
      var t = Math.min(1, (1.05 - aspect) / 0.62);
      fov = 45 + t * 18;
    } else if (aspect > 1.85) {
      fov = 47;
    }
    baseCameraFov = fov;
    if (replayCamState.blend < 0.01 && powerZoomT <= 0) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  function resize() {
    if (!renderer || !container) return;
    var w = container.clientWidth || global.innerWidth || 800;
    var h = container.clientHeight || global.innerHeight || 600;
    viewW = Math.max(1, w);
    viewH = Math.max(1, h);
    isMobile = detectMobile();
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(viewW, viewH, false);
    updateCameraFraming();
  }

  function spawnHitSparks(x, y, z, colorHex, count) {
    var spawned = 0;
    for (var i = 0; i < SPARK_POOL_SIZE && spawned < count; i++) {
      var sp = sparks[i];
      if (!sp.active) {
        sp.active = true;
        sp.x = x;
        sp.y = y;
        sp.z = z;
        var a = Math.random() * TWO_PI;
        var spd = 2.2 + Math.random() * 5.0;
        sp.vx = Math.cos(a) * spd;
        sp.vy = 1.6 + Math.random() * 4.4;
        sp.vz = Math.sin(a) * spd;
        sp.maxLife = 0.24 + Math.random() * 0.22;
        sp.life = sp.maxLife;
        sp.color = colorHex;
        spawned++;
      }
    }
  }

  function emitSmokePuff(x, y, z, colorHex, baseScale) {
    var pf = puffs[puffHead];
    puffHead = (puffHead + 1) % PUFF_POOL_SIZE;
    pf.active = true;
    pf.x = x + (Math.random() - 0.5) * 0.14;
    pf.y = y + (Math.random() - 0.5) * 0.12;
    pf.z = z + (Math.random() - 0.5) * 0.14;
    pf.vx = (Math.random() - 0.5) * 0.65;
    pf.vy = 0.55 + Math.random() * 0.65;
    pf.vz = (Math.random() - 0.5) * 0.65;
    pf.maxLife = 0.36 + Math.random() * 0.14;
    pf.life = pf.maxLife;
    pf.baseScale = baseScale;
    pf.color = colorHex;
  }

  function getHazardBurstColor(kind) {
    if (kind === 'ice') return 0x67e8f9;
    if (kind === 'fire') return 0xf97316;
    if (kind === 'crater') return 0xef4444;
    if (kind === 'mud') return 0xa3e635;
    if (kind === 'poison') return 0x4ade80;
    return 0xfacc15;
  }

  function handleEvents(events) {
    if (!Array.isArray(events) || events.length === 0) return;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!ev) continue;
      if (ev.type === 'hit') {
        var col = ev.smash ? SHOT_COLORS.smash : (SHOT_COLORS[ev.shot] || 0xfacc15);
        spawnHitSparks(ev.x || 0, ev.y || 1, ev.z || 0, col, ev.smash ? 18 : 12);
        lastHitHighCharge = Boolean(ev.smash || ev.powerId || (typeof ev.charge === 'number' && ev.charge >= 0.65));
        if (ev.smash) {
          cameraShake = Math.max(cameraShake, 0.36);
          crowdExcitement = Math.max(crowdExcitement, 1.0);
        } else {
          crowdExcitement = Math.max(crowdExcitement, 0.35);
        }
      } else if (ev.type === 'power_shot' || ev.type === 'defensive_save') {
        var pCol = hexToThreeColor(
          ev.color,
          ev.type === 'defensive_save' ? 0x38bdf8 : (SHOT_COLORS[ev.shot] || 0xfacc15)
        );
        spawnHitSparks(ev.x || 0, ev.y || 1, ev.z || 0, pCol, 22);
        lastHitHighCharge = true;
        cameraShake = Math.max(cameraShake, 0.44);
        powerZoomT = 0.40;
        crowdExcitement = 1.0;
      } else if (ev.type === 'hazard_spawn') {
        var hKind = ev.kind || ev.hazardKind || ev.typeName || 'fire';
        var hCol = hexToThreeColor(ev.color, getHazardBurstColor(hKind));
        spawnHitSparks(ev.x || 0, 0.25, ev.z || 0, hCol, 26);
        cameraShake = Math.max(cameraShake, 0.46);
        crowdExcitement = Math.max(crowdExcitement, 0.85);
        // Trigger TBRB Original Impact 3D Spectacles!
        if (hKind === 'mud' && stompBootFx) {
          stompBootFx.t = stompBootFx.dur;
          stompBootFx.root.position.set(ev.x || 0, 0, ev.z || 0);
          stompBootFx.root.visible = true;
        } else if (hKind === 'poison' && lightningStrikeFx) {
          lightningStrikeFx.t = lightningStrikeFx.dur;
          lightningStrikeFx.root.position.set(ev.x || 0, 0, ev.z || 0);
          lightningStrikeFx.root.visible = true;
        } else if (hKind === 'crater' && explosionFx) {
          explosionFx.t = explosionFx.dur;
          explosionFx.root.position.set(ev.x || 0, 0, ev.z || 0);
          explosionFx.root.visible = true;
        }
      } else if (ev.type === 'bounce') {
        var theme = COURT_THEMES[currentCourtId] || COURT_THEMES.shopping;
        spawnHitSparks(ev.x || 0, 0.08, ev.z || 0, theme.bounceSparkColor || 0xe2e8f0, 5);
      } else if (ev.type === 'net') {
        netWobble = 1.0;
        netHitX = ev.x || 0;
        spawnHitSparks(ev.x || 0, ev.y || 0.85, 0, 0xf8fafc, 8);
      } else if (ev.type === 'power_impact') {
        var impCol = ev.kind === 'charm' ? 0xf472b6 : (ev.kind === 'zap' ? 0xfacc15 : 0xef4444);
        var impSlot = typeof ev.slot === 'number' ? playerSlots[ev.slot] : null;
        if (impSlot) {
          spawnHitSparks(impSlot.root.position.x, 1.0, impSlot.root.position.z, impCol, 16);
        }
      } else if (ev.type === 'call') {
        var txt = String(ev.text || '');
        if (/ACE|SMASH|GAME|MATCH|SET|DEUCE|POINT|HITS|SERVE/i.test(txt)) {
          crowdExcitement = 1.0;
        }
      }
    }
  }

  function updateNetAnimation(dt) {
    if (!netMesh || !netTopTape) return;
    if (netWobble <= 0.001) return;
    netWobble = Math.max(0, netWobble - dt * 2.4);

    var netAttr = netMesh.geometry.attributes.position;
    var netArr = netAttr.array;
    var nLen = netAttr.count;
    for (var i = 0; i < nLen; i++) {
      var bx = netBasePos[i * 3];
      var by = netBasePos[i * 3 + 1];
      var bz = netBasePos[i * 3 + 2];
      var dist = Math.abs(bx - netHitX);
      var atten = Math.exp(-dist * 0.35) * ((by + 0.46) / 0.92);
      var wave = Math.sin(clockElapsed * 42 - dist * 1.4) * netWobble * 0.16 * atten;
      netArr[i * 3 + 2] = bz + wave;
    }
    netAttr.needsUpdate = true;

    var tapeAttr = netTopTape.geometry.attributes.position;
    var tapeArr = tapeAttr.array;
    var tLen = tapeAttr.count;
    for (var ti = 0; ti < tLen; ti++) {
      var tx = tapeBasePos[ti * 3];
      var tz = tapeBasePos[ti * 3 + 2];
      var tDist = Math.abs(tx - netHitX);
      var tAtten = Math.exp(-tDist * 0.35);
      var tWave = Math.sin(clockElapsed * 42 - tDist * 1.4) * netWobble * 0.16 * tAtten;
      tapeArr[ti * 3 + 2] = tz + tWave;
    }
    tapeAttr.needsUpdate = true;
  }

  function updateTrail(ball) {
    if (!trailMesh || !ball) return;
    var bx = ball.x || 0;
    var by = Math.max(0.05, ball.y || COURT_DIMS.ballRadius);
    var bz = ball.z || 0;
    var shot = ball.shot || 'topspin';

    if (hasLastBall) {
      var dx = bx - lastBallX;
      var dy = by - lastBallY;
      var dz = bz - lastBallZ;
      if (dx * dx + dy * dy + dz * dz > 25) {
        for (var r = 0; r < TRAIL_LEN; r++) trailRing[r].active = false;
      }
    }
    lastBallX = bx;
    lastBallY = by;
    lastBallZ = bz;
    hasLastBall = true;

    for (var i = TRAIL_LEN - 1; i > 0; i--) {
      trailRing[i].x = trailRing[i - 1].x;
      trailRing[i].y = trailRing[i - 1].y;
      trailRing[i].z = trailRing[i - 1].z;
      trailRing[i].shot = trailRing[i - 1].shot;
      trailRing[i].color = trailRing[i - 1].color;
      trailRing[i].isPower = trailRing[i - 1].isPower;
      trailRing[i].isCharged = trailRing[i - 1].isCharged;
      trailRing[i].active = trailRing[i - 1].active;
    }

    var baseHex = SHOT_COLORS[shot] || 0xfacc15;
    var isPower = Boolean(ball.powerId || shot === 'power');
    var isCharged = isPower || (typeof ball.charge === 'number' && ball.charge >= 0.65) || lastHitHighCharge;
    var headHex = baseHex;
    if (isPower) {
      headHex = hexToThreeColor(ball.powerColor, baseHex);
    }

    trailRing[0].x = bx;
    trailRing[0].y = by;
    trailRing[0].z = bz;
    trailRing[0].shot = shot;
    trailRing[0].color = headHex;
    trailRing[0].isPower = isPower;
    trailRing[0].isCharged = isCharged;
    trailRing[0].active = true;

    for (var k = 0; k < TRAIL_LEN; k++) {
      var pt = trailRing[k];
      tmpColor.setHex(pt.color !== undefined ? pt.color : baseHex);
      var next = trailRing[Math.min(k + 1, TRAIL_LEN - 1)];
      var prev = trailRing[Math.max(k - 1, 0)];
      var px = pt.active ? pt.x : bx;
      var py = pt.active ? pt.y : by;
      var pz = pt.active ? pt.z : bz;

      tmpVecDir.set(
        (prev.active ? prev.x : px) - (next.active ? next.x : px),
        (prev.active ? prev.y : py) - (next.active ? next.y : py),
        (prev.active ? prev.z : pz) - (next.active ? next.z : pz)
      );
      if (tmpVecDir.lengthSq() < 1e-6) tmpVecDir.set(0, 0, 1);
      else tmpVecDir.normalize();

      tmpVecSide.crossVectors(tmpVecDir, tmpUp);
      if (tmpVecSide.lengthSq() < 1e-6) tmpVecSide.set(1, 0, 0);
      else tmpVecSide.normalize();

      var fade = pt.active ? (1 - k / (TRAIL_LEN - 1)) : 0;
      var baseHalfW = pt.isPower ? 0.32 : (pt.isCharged ? 0.25 : 0.15);
      var halfWidth = baseHalfW * fade;
      var brightBoost = pt.isPower ? 1.35 : (pt.isCharged ? 1.22 : 1.0);

      var vIdx = k * 6;
      trailPositions[vIdx] = px - tmpVecSide.x * halfWidth;
      trailPositions[vIdx + 1] = py - tmpVecSide.y * halfWidth;
      trailPositions[vIdx + 2] = pz - tmpVecSide.z * halfWidth;
      trailPositions[vIdx + 3] = px + tmpVecSide.x * halfWidth;
      trailPositions[vIdx + 4] = py + tmpVecSide.y * halfWidth;
      trailPositions[vIdx + 5] = pz + tmpVecSide.z * halfWidth;

      var cr = Math.min(1, tmpColor.r * fade * brightBoost);
      var cg = Math.min(1, tmpColor.g * fade * brightBoost);
      var cb = Math.min(1, tmpColor.b * fade * brightBoost);
      trailColors[vIdx] = cr;
      trailColors[vIdx + 1] = cg;
      trailColors[vIdx + 2] = cb;
      trailColors[vIdx + 3] = cr;
      trailColors[vIdx + 4] = cg;
      trailColors[vIdx + 5] = cb;
    }

    trailMesh.geometry.attributes.position.needsUpdate = true;
    trailMesh.geometry.attributes.color.needsUpdate = true;
  }

  function updatePuffs(state, stepDt) {
    if (!puffMesh) return;
    var ball = state && state.ball ? state.ball : null;
    if (ball && state.phase !== 'serve_ready') {
      var bx = ball.x || 0;
      var by = Math.max(0.1, ball.y || COURT_DIMS.ballRadius);
      var bz = ball.z || 0;
      var isPower = Boolean(ball.powerId || ball.shot === 'power');
      var isCharged = isPower || (typeof ball.charge === 'number' && ball.charge >= 0.65) || lastHitHighCharge;

      if (isCharged) {
        puffEmitAccum += stepDt;
        var distSq = hasLastPuff
          ? ((bx - lastPuffX) * (bx - lastPuffX) + (by - lastPuffY) * (by - lastPuffY) + (bz - lastPuffZ) * (bz - lastPuffZ))
          : 999;
        if (puffEmitAccum >= 0.022 || distSq >= 0.25) {
          puffEmitAccum = 0;
          var baseHex = SHOT_COLORS[ball.shot || 'topspin'] || 0xfacc15;
          var colHex = isPower ? hexToThreeColor(ball.powerColor, baseHex) : baseHex;
          emitSmokePuff(bx, by, bz, colHex, isPower ? 1.25 : 0.85);
          lastPuffX = bx;
          lastPuffY = by;
          lastPuffZ = bz;
          hasLastPuff = true;
        }
      } else {
        hasLastPuff = false;
      }
    } else {
      hasLastPuff = false;
      puffEmitAccum = 0;
    }

    var anyDirty = false;
    for (var i = 0; i < PUFF_POOL_SIZE; i++) {
      var pf = puffs[i];
      if (pf.active) {
        anyDirty = true;
        pf.life -= stepDt;
        if (pf.life <= 0) {
          pf.active = false;
          tmpObjPos.set(0, -10, 0);
          tmpObjScale.set(0, 0, 0);
        } else {
          var tNorm = 1 - (pf.life / pf.maxLife);
          pf.x += pf.vx * stepDt;
          pf.y += pf.vy * stepDt;
          pf.z += pf.vz * stepDt;
          var s = pf.baseScale * (0.45 + tNorm * 0.95) * (1 - tNorm * 0.85);
          tmpObjPos.set(pf.x, pf.y, pf.z);
          tmpObjScale.set(s, s, s);
          tmpColor.setHex(pf.color).lerp(tmpWhiteColor, 0.35 * (1 - tNorm));
          puffMesh.setColorAt(i, tmpColor);
        }
        tmpObjQuat.identity();
        tmpMat4.compose(tmpObjPos, tmpObjQuat, tmpObjScale);
        puffMesh.setMatrixAt(i, tmpMat4);
      }
    }
    if (anyDirty) {
      puffMesh.instanceMatrix.needsUpdate = true;
      if (puffMesh.instanceColor) puffMesh.instanceColor.needsUpdate = true;
    }
  }

  function updateHazards(state) {
    var list = state && Array.isArray(state.hazards) ? state.hazards : null;
    for (var i = 0; i < HAZARD_POOL_SIZE; i++) {
      var slot = hazardPool[i];
      if (!slot) continue;
      var h = list && i < list.length ? list[i] : null;
      if (!h) {
        slot.root.visible = false;
        continue;
      }

      var kind = h.kind || h.type || 'fire';
      var hx = h.x || 0;
      var hz = h.z || 0;
      var rad = typeof h.radius === 'number' ? h.radius : (typeof h.r === 'number' ? h.r : 2.1);
      var lifeAlpha = 1;
      if (typeof h.life === 'number' && typeof h.maxLife === 'number' && h.maxLife > 0) {
        lifeAlpha = Math.max(0.15, Math.min(1, h.life / Math.min(h.maxLife, 0.45)));
      } else if (typeof h.alpha === 'number') {
        lifeAlpha = Math.max(0, Math.min(1, h.alpha));
      }

      slot.root.visible = true;
      slot.root.position.set(hx, 0.022, hz);
      slot.root.scale.set(rad, 1, rad);

      slot.iceGroup.visible = kind === 'ice';
      slot.fireGroup.visible = kind === 'fire';
      slot.craterGroup.visible = kind === 'crater';
      slot.mudGroup.visible = kind === 'mud';
      slot.poisonGroup.visible = kind === 'poison';

      if (kind === 'ice') {
        var icePulse = 0.96 + Math.sin(clockElapsed * 6.5 + i) * 0.05;
        slot.iceGroup.scale.set(icePulse, 1, icePulse);
        slot.icePuddleMat.opacity = 0.78 * lifeAlpha;
        slot.iceGlowMat.opacity = (0.32 + Math.sin(clockElapsed * 8 + i) * 0.14) * lifeAlpha;
        slot.iceCrystalMat.opacity = 0.84 * lifeAlpha;
        slot.iceGlowRing.rotation.z = clockElapsed * 0.8;
        for (var ic = 0; ic < slot.iceCrystals.length; ic++) {
          slot.iceCrystals[ic].scale.y = 0.88 + Math.sin(clockElapsed * 7 + ic) * 0.18;
        }
      } else if (kind === 'fire') {
        slot.fireScorchMat.opacity = 0.72 * lifeAlpha;
        slot.fireRingMat.opacity = (0.72 + Math.sin(clockElapsed * 14 + i) * 0.20) * lifeAlpha;
        slot.fireArcaneMat.opacity = (0.55 + Math.cos(clockElapsed * 10 + i) * 0.20) * lifeAlpha;
        slot.fireRing.rotation.z = clockElapsed * 1.4;
        slot.fireArcaneRing.rotation.z = -clockElapsed * 2.1;
        slot.flameMatA.opacity = 0.86 * lifeAlpha;
        slot.flameMatB.opacity = 0.78 * lifeAlpha;
        for (var ff = 0; ff < slot.fireFlames.length; ff++) {
          var fl = slot.fireFlames[ff];
          var fWave = Math.sin(clockElapsed * 16 + ff * 1.7 + i);
          var fScaleY = 0.78 + Math.abs(fWave) * 0.58;
          fl.mesh.scale.set(0.95 + fWave * 0.15, fScaleY, 0.95 - fWave * 0.15);
          fl.mesh.position.y = 0.32 * fScaleY;
          fl.mesh.rotation.y = clockElapsed * 2.5 + ff;
        }
      } else if (kind === 'crater') {
        slot.craterBaseMat.opacity = 0.84 * lifeAlpha;
        slot.craterRimMat.opacity = 0.75 * lifeAlpha;
        slot.reticleRedMat.opacity = (0.78 + Math.sin(clockElapsed * 12) * 0.18) * lifeAlpha;
        slot.reticleGoldMat.opacity = (0.78 + Math.cos(clockElapsed * 12) * 0.18) * lifeAlpha;
        slot.reticleGroup.rotation.y = clockElapsed * 1.8;
        var retPulse = 0.94 + Math.sin(clockElapsed * 9 + i) * 0.07;
        slot.reticleGroup.scale.setScalar(retPulse);
      } else if (kind === 'mud') {
        slot.mudPoolMat.opacity = 0.82 * lifeAlpha;
        slot.mudShockMat.opacity = (0.70 + Math.sin(clockElapsed * 8 + i) * 0.18) * lifeAlpha;
        var mudProg = (clockElapsed * 1.5 + i * 0.25) % 1;
        slot.mudPulseRing.scale.setScalar(0.55 + mudProg * 0.95);
        slot.mudGoldMat.opacity = (1 - mudProg) * 0.82 * lifeAlpha;
        slot.mudShockRing.rotation.z = clockElapsed * 0.6;
      } else if (kind === 'poison') {
        slot.poisonPoolMat.opacity = 0.78 * lifeAlpha;
        slot.poisonRingMat.opacity = (0.72 + Math.sin(clockElapsed * 7 + i) * 0.18) * lifeAlpha;
        slot.bubbleMat.opacity = 0.80 * lifeAlpha;
        slot.poisonRing.rotation.z = -clockElapsed * 0.9;
        for (var pb = 0; pb < slot.poisonBubbles.length; pb++) {
          var bInfo = slot.poisonBubbles[pb];
          var bProg = (clockElapsed * 0.95 + bInfo.phase + i * 0.2) % 1;
          var bScale = Math.sin(bProg * Math.PI) * 1.15;
          bInfo.mesh.position.set(
            bInfo.baseX + Math.sin(clockElapsed * 5 + pb) * 0.06,
            0.05 + bProg * 0.58,
            bInfo.baseZ + Math.cos(clockElapsed * 5 + pb) * 0.06
          );
          bInfo.mesh.scale.setScalar(Math.max(0.01, bScale));
        }
      }
    }
  }

  function updateSparks(dt) {
    if (!sparkMesh) return;
    var anyDirty = false;
    for (var i = 0; i < SPARK_POOL_SIZE; i++) {
      var sp = sparks[i];
      if (sp.active) {
        anyDirty = true;
        sp.life -= dt;
        if (sp.life <= 0) {
          sp.active = false;
          tmpObjPos.set(0, -10, 0);
          tmpObjScale.set(0, 0, 0);
        } else {
          sp.vy -= 12 * dt;
          sp.x += sp.vx * dt;
          sp.y = Math.max(0.05, sp.y + sp.vy * dt);
          sp.z += sp.vz * dt;
          var s = (sp.life / sp.maxLife) * 1.45;
          tmpObjPos.set(sp.x, sp.y, sp.z);
          tmpObjScale.set(s, s, s);
          tmpColor.setHex(sp.color);
          sparkMesh.setColorAt(i, tmpColor);
        }
        tmpObjQuat.identity();
        tmpMat4.compose(tmpObjPos, tmpObjQuat, tmpObjScale);
        sparkMesh.setMatrixAt(i, tmpMat4);
      }
    }
    if (anyDirty) {
      sparkMesh.instanceMatrix.needsUpdate = true;
      if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    }
  }

  function updateEnvironmentAmbience(stepDt) {
    // Crowd cheering animation
    crowdExcitement = Math.max(0, crowdExcitement - stepDt * 0.45);
    if (crowdMesh) {
      var jumpAmp = 0.06 + crowdExcitement * 0.22;
      var freqBoost = 1 + crowdExcitement * 1.8;
      for (var ci = 0; ci < crowdData.length; ci++) {
        var cd = crowdData[ci];
        var bob = Math.abs(Math.sin(clockElapsed * cd.speed * freqBoost + cd.phase)) * jumpAmp;
        tmpObjPos.set(cd.x, cd.y + bob, cd.z);
        tmpObjScale.set(1, 1, 1);
        tmpObjQuat.setFromAxisAngle(tmpUp, cd.ry);
        tmpMat4.compose(tmpObjPos, tmpObjQuat, tmpObjScale);
        crowdMesh.setMatrixAt(ci, tmpMat4);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // Fazenda Velha glowing ember rim + rising fiery embers
    if (emberRimGroup && emberRimGroup.visible && emberRimMat) {
      var glow = 0.65 + Math.sin(clockElapsed * 3.5) * 0.25;
      emberRimMat.color.setRGB(1.0, 0.28 * glow + 0.1, 0.02);
    }
    if (emberPoints && emberPoints.visible) {
      var eAttr = emberPoints.geometry.attributes.position;
      for (var ei = 0; ei < eAttr.count; ei++) {
        var ey = eAttr.getY(ei) + stepDt * 1.45;
        if (ey > 8.2) ey = 0.1;
        eAttr.setY(ei, ey);
      }
      eAttr.needsUpdate = true;
    }

    // Faroeste warm sunset golden dust motes floating gently
    if (dustPoints && dustPoints.visible) {
      var dAttr = dustPoints.geometry.attributes.position;
      for (var di = 0; di < dAttr.count; di++) {
        var dx = dAttr.getX(di) + Math.sin(clockElapsed * 0.7 + di) * stepDt * 0.35;
        var dy = dAttr.getY(di) + Math.cos(clockElapsed * 0.9 + di * 0.5) * stepDt * 0.18;
        if (dx > 13.0) dx = -13.0;
        else if (dx < -13.0) dx = 13.0;
        if (dy > 7.5) dy = 0.6;
        else if (dy < 0.4) dy = 7.0;
        dAttr.setX(di, dx);
        dAttr.setY(di, dy);
      }
      dAttr.needsUpdate = true;
    }
  }

  function updateSpecialImpactVfx(stepDt) {
    if (stompBootFx && stompBootFx.t > 0) {
      stompBootFx.t = Math.max(0, stompBootFx.t - stepDt);
      if (stompBootFx.t <= 0) {
        stompBootFx.root.visible = false;
      } else {
        var p = 1 - (stompBootFx.t / stompBootFx.dur);
        var dropY = p < 0.22 ? (1 - p / 0.22) * 10.5 : 0;
        var squashY = (p >= 0.22 && p < 0.36) ? (0.72 + ((p - 0.22) / 0.14) * 0.28) : 1.0;
        var squashXZ = (p >= 0.22 && p < 0.36) ? (1.28 - ((p - 0.22) / 0.14) * 0.28) : 1.0;
        var fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1.0;
        stompBootFx.bootGroup.position.y = dropY;
        stompBootFx.bootGroup.scale.set(1.25 * squashXZ, 1.25 * squashY, 1.25 * squashXZ);
        for (var m = 0; m < stompBootFx.mats.length; m++) {
          stompBootFx.mats[m].opacity = 0.95 * fade;
        }
        var ringP = Math.max(0, (p - 0.20) / 0.80);
        stompBootFx.ring.scale.setScalar(0.5 + ringP * 2.8);
        stompBootFx.ringMat.opacity = (1 - ringP) * 0.88;
      }
    }

    if (lightningStrikeFx && lightningStrikeFx.t > 0) {
      lightningStrikeFx.t = Math.max(0, lightningStrikeFx.t - stepDt);
      if (lightningStrikeFx.t <= 0) {
        lightningStrikeFx.root.visible = false;
      } else {
        var lp = 1 - (lightningStrikeFx.t / lightningStrikeFx.dur);
        var flicker = Math.sin(clockElapsed * 68) > -0.35 ? 1.0 : 0.35;
        var lFade = Math.max(0, 1 - lp) * flicker;
        lightningStrikeFx.coreMat.opacity = lFade;
        lightningStrikeFx.glowMat.opacity = lFade * 0.82;
        lightningStrikeFx.discMat.opacity = Math.max(0, 1 - lp) * 0.85;
        lightningStrikeFx.disc.scale.setScalar(0.6 + lp * 1.6);
        lightningStrikeFx.root.rotation.y = clockElapsed * 4.0;
      }
    }

    if (explosionFx && explosionFx.t > 0) {
      explosionFx.t = Math.max(0, explosionFx.t - stepDt);
      if (explosionFx.t <= 0) {
        explosionFx.root.visible = false;
      } else {
        var ep = 1 - (explosionFx.t / explosionFx.dur);
        var eFade = Math.max(0, 1 - ep);
        var sCore = 0.45 + ep * 2.1;
        var sOut = 0.55 + ep * 2.6;
        explosionFx.core.scale.setScalar(sCore);
        explosionFx.outer.scale.setScalar(sOut);
        explosionFx.ring.scale.setScalar(0.6 + ep * 2.9);
        explosionFx.coreMat.opacity = eFade * 0.95;
        explosionFx.outerMat.opacity = eFade * 0.78;
        explosionFx.ringMat.opacity = eFade * 0.90;
      }
    }
  }

  function updateBallAndMarkers(state, stepDt) {
    var ball = state && state.ball ? state.ball : null;
    if (ball) {
      // Smoothly decay visual network correction offset (zero stutter on Guest)
      var ballDecay = Math.exp(-22 * stepDt);
      if (ball.renderOffX) { ball.renderOffX *= ballDecay; if (Math.abs(ball.renderOffX) < 0.004) ball.renderOffX = 0; }
      if (ball.renderOffY) { ball.renderOffY *= ballDecay; if (Math.abs(ball.renderOffY) < 0.004) ball.renderOffY = 0; }
      if (ball.renderOffZ) { ball.renderOffZ *= ballDecay; if (Math.abs(ball.renderOffZ) < 0.004) ball.renderOffZ = 0; }

      var bx = (ball.x || 0) + (ball.renderOffX || 0);
      var by = Math.max(COURT_DIMS.ballRadius, (ball.y || COURT_DIMS.ballRadius) + (ball.renderOffY || 0));
      var bz = (ball.z || 0) + (ball.renderOffZ || 0);
      ballGroup.position.set(bx, by, bz);
      ballMesh.rotation.x += (ball.vz || 0) * stepDt * 0.8 + stepDt * 4;
      ballMesh.rotation.z -= (ball.vx || 0) * stepDt * 0.8;

      var alpha = (typeof ball.vanishAlpha === 'number') ? Math.max(0, Math.min(1, ball.vanishAlpha)) : 1;
      ballMesh.material.transparent = true;
      ballMesh.material.opacity = alpha;
      ballMesh.material.depthWrite = alpha > 0.85;

      // Character-specific TBRB Original 3D Special Projectiles!
      var pid = ball.powerId || '';
      var showBullet = pid === 'awp_shot';
      var showEgg = pid === 'wingardium_ghost';
      var showDisco = pid === 'belt_whip';
      var showPlague = pid === 'plague_swarm';
      ballMesh.visible = !showBullet && !showEgg;

      if (specialBulletGroup) {
        specialBulletGroup.visible = showBullet;
        if (showBullet) {
          var bvx = ball.vx || 0;
          var bvz = ball.vz || -1;
          specialBulletGroup.rotation.y = Math.atan2(bvx, bvz);
          if (specialBulletFlame) {
            specialBulletFlame.scale.setScalar(0.88 + Math.sin(clockElapsed * 48) * 0.25);
          }
        }
      }
      if (specialEggGroup) {
        specialEggGroup.visible = showEgg && alpha > 0.08;
        if (showEgg) {
          specialEggGroup.rotation.y += stepDt * 5.2;
          if (specialEggRingA) specialEggRingA.rotation.z += stepDt * 6.5;
          if (specialEggRingB) specialEggRingB.rotation.y -= stepDt * 7.2;
        }
      }
      if (specialDiscoGroup) {
        specialDiscoGroup.visible = showDisco;
        if (showDisco) {
          specialDiscoGroup.rotation.x += stepDt * 7.5;
          specialDiscoGroup.rotation.y += stepDt * 9.0;
          if (specialDiscoRingMat) {
            tmpColor.setHSL((clockElapsed * 2.4) % 1, 0.95, 0.58);
            specialDiscoRingMat.color.copy(tmpColor);
          }
        }
      }
      if (specialPlagueGroup) {
        specialPlagueGroup.visible = showPlague;
        if (showPlague) {
          specialPlagueGroup.rotation.y += stepDt * 6.0;
          specialPlagueGroup.rotation.z -= stepDt * 8.0;
        }
      }

      // Update live speed radar display (only redraws canvas when integer km/h changes)
      var kmh = typeof ball.speedKmh === 'number' ? Math.round(ball.speedKmh) : 0;
      var kmhLabel = kmh > 0 ? String(Math.min(999, kmh)) : '---';
      updateSpeedRadarCanvas(kmhLabel);

      if (ball.powerId) {
        ballHalo.visible = true;
        tmpPowerColor.setHex(hexToThreeColor(ball.powerColor, SHOT_COLORS[ball.shot] || 0xfacc15));
        ballHaloMat.color.copy(tmpPowerColor);
        var haloScale = 1.95 + Math.sin(clockElapsed * 24) * 0.3;
        ballHalo.scale.setScalar(haloScale);
        ballHaloMat.opacity = (0.48 + Math.sin(clockElapsed * 28) * 0.14) * alpha;
      } else {
        ballHalo.visible = false;
      }

      ballShadow.position.set(bx, 0.02, bz);
      var shadowScale = Math.max(0.35, 1.1 - by * 0.12);
      ballShadow.scale.setScalar(shadowScale);
      ballShadow.material.opacity = Math.max(0.08, (0.50 - by * 0.05) * alpha);

      if (state.phase === 'serve_ready') {
        lastHitHighCharge = false;
        for (var r = 0; r < TRAIL_LEN; r++) trailRing[r].active = false;
        trailMesh.visible = false;
      } else {
        trailMesh.visible = true;
        trailMesh.material.opacity = 0.88 * alpha;
        updateTrail(ball);
      }

      if (state.phase === 'rally' && typeof ball.targetX === 'number' && typeof ball.targetZ === 'number') {
        landingMarkerGroup.visible = true;
        landingMarkerGroup.position.set(ball.targetX, 0.025, ball.targetZ);
        var pulse = 0.88 + Math.sin(clockElapsed * 10) * 0.14;
        landingOuterRing.scale.setScalar(pulse);
        landingFill.scale.setScalar(pulse);
        var markHex = ball.powerId
          ? hexToThreeColor(ball.powerColor, SHOT_COLORS[ball.shot] || 0xfacc15)
          : (SHOT_COLORS[ball.shot] || 0xfacc15);
        landingRingMat.color.setHex(markHex);
        landingFillMat.color.setHex(markHex);

        if (typeof ball.flightProgress === 'number') {
          targetShrinkRing.visible = true;
          var fp = Math.max(0, Math.min(1, ball.flightProgress));
          var shrinkScale = 2.1 - fp * (2.1 - 0.55);
          targetShrinkRing.scale.setScalar(shrinkScale);
          var goldMix = Math.max(0, Math.min(1, (fp - 0.55) / 0.40));
          tmpColor.setHex(markHex).lerp(tmpGoldColor, goldMix);
          targetShrinkMat.color.copy(tmpColor);
          targetShrinkMat.opacity = 0.48 + fp * 0.50;
        } else {
          targetShrinkRing.visible = false;
        }
      } else {
        landingMarkerGroup.visible = false;
        targetShrinkRing.visible = false;
      }
    } else {
      ballHalo.visible = false;
      trailMesh.visible = false;
      landingMarkerGroup.visible = false;
      targetShrinkRing.visible = false;
      updateSpeedRadarCanvas('---');
    }

    var sp = state && state.starPoint;
    if (sp && sp.active) {
      starPointGroup.visible = true;
      starPointGroup.position.set(sp.x || 0, 0.03, sp.z || 0);
      starPointGroup.rotation.y += stepDt * 2.4;
      starPointGroup.scale.setScalar(0.92 + Math.sin(clockElapsed * 8) * 0.12);
    } else {
      starPointGroup.visible = false;
    }
  }

  function updateRoostersAndCamera(state, stepDt) {
    var players = state && Array.isArray(state.players) ? state.players : null;
    var ballRef = state && state.ball ? state.ball : null;
    var maxNearAbsZ = 0;

    if (players) {
      for (var pi = 0; pi < 4; pi++) {
        var p = players[pi];
        if (!p || p.active === false) {
          if (playerSlots[pi]) playerSlots[pi].root.visible = false;
          continue;
        }

        var expectedBadge = p.badge || (p.isHuman === false ? 'CPU' : ('P' + (pi + 1)));
        var charId = resolveRoosterId(p.character || slotMeta[pi].charId || 'sniper');
        if (!playerSlots[pi] || !slotMeta[pi].active || slotMeta[pi].charId !== charId || slotMeta[pi].badge !== expectedBadge) {
          ensurePlayerSlot(pi, charId, expectedBadge, true);
        }

        var slot = playerSlots[pi];
        if (!slot) continue;

        // Smoothly decay visual network correction offset (butter-smooth 60fps for Guests)
        var pDecay = Math.exp(-18 * stepDt);
        if (p.renderOffX) { p.renderOffX *= pDecay; if (Math.abs(p.renderOffX) < 0.004) p.renderOffX = 0; }
        if (p.renderOffZ) { p.renderOffZ *= pDecay; if (Math.abs(p.renderOffZ) < 0.004) p.renderOffZ = 0; }

        var px = (p.x || 0) + (p.renderOffX || 0);
        var pz = (p.z || 0) + (p.renderOffZ || 0);
        var py = p.y || 0;
        slot.root.visible = true;
        slot.root.position.set(px, 0, pz);

        var vx = typeof p.vx === 'number' ? p.vx : 0;
        var vz = typeof p.vz === 'number' ? p.vz : 0;
        if (slot.hasPrevPos && Math.abs(vx) < 0.05 && Math.abs(vz) < 0.05) {
          vx = (px - slot.prevX) / stepDt;
          vz = (pz - slot.prevZ) / stepDt;
        }
        slot.prevX = px;
        slot.prevZ = pz;
        slot.hasPrevPos = true;
        slot.smoothVx += (vx - slot.smoothVx) * Math.min(1, stepDt * 18);
        slot.smoothVz += (vz - slot.smoothVz) * Math.min(1, stepDt * 18);

        var team = typeof p.team === 'number' ? p.team : (pi % 2);
        var isNearSide = (!cameraFlip && team === 0) || (cameraFlip && team === 1);
        if (isNearSide) {
          var absZ = Math.abs(pz);
          if (absZ > maxNearAbsZ) maxNearAbsZ = absZ;
        }

        // Y-cylindrical billboard toward current camera position
        var camDx = camera.position.x - px;
        var camDz = camera.position.z - pz;
        var billYaw = Math.atan2(camDx, camDz);
        slot.billboardRig.rotation.y = billYaw;

        // Screen-space horizontal velocity (+ = moving right on screen, - = moving left on screen)
        var screenVx = slot.smoothVx * Math.cos(billYaw) - slot.smoothVz * Math.sin(billYaw);
        var speed = Math.hypot(slot.smoothVx, slot.smoothVz);

        var swingT = p.swingT || 0;
        var diveT = p.diveT || 0;
        var charge = p.charge || 0;
        var isCharging = Boolean(p.holdingShot) || charge > 0.05;
        var curStatus = p.status || '';
        var isRunning = (p.anim === 'run' || speed > 0.55) && diveT <= 0 && swingT <= 0.04;

        // Update horizontal facing with clean hysteresis (all run/swing/dive sprites face right by default)
        if (Math.abs(screenVx) > 0.45) {
          slot.faceDir = screenVx >= 0 ? 1 : -1;
        } else if (ballRef && (swingT > 0.04 || isCharging)) {
          var bDx = (ballRef.x || 0) - px;
          var bDz = (ballRef.z || 0) - pz;
          var ballScreenX = bDx * Math.cos(billYaw) - bDz * Math.sin(billYaw);
          if (Math.abs(ballScreenX) > 0.12) {
            slot.faceDir = ballScreenX >= 0 ? 1 : -1;
          }
        }

        // Advance walk/run animation phase proportional to real movement speed
        if (isRunning) {
          slot.walkPhase += stepDt * (6.8 + Math.min(speed, 13) * 1.15);
          slot.stepDustAccum += stepDt * speed;
          if (slot.stepDustAccum > 2.6) {
            slot.stepDustAccum = 0;
            spawnHitSparks(px, 0.06, pz, 0xe2e8f0, 2);
          }
        }

        // Select crisp HD-2D sprite frame: Dive > Swing > Walk/Run Cycle > Idle (Back/Front)
        var desiredTex;
        var flipX = 1;
        if (diveT > 0) {
          desiredTex = slot.texDive;
          flipX = slot.faceDir;
        } else if (swingT > 0.04) {
          desiredTex = slot.texSwing;
          flipX = slot.faceDir;
        } else if (isRunning) {
          desiredTex = (Math.floor(slot.walkPhase / Math.PI) % 2 === 0) ? slot.texRun1 : slot.texRun2;
          flipX = slot.faceDir;
        } else {
          desiredTex = isNearSide ? slot.texBack : slot.texFront;
          flipX = 1;
        }

        if (slot.spriteMat.map !== desiredTex) {
          slot.spriteMat.map = desiredTex;
          slot.spriteMat.needsUpdate = true;
        }

        var absScaleX = 1.0;
        var scaleY = 1.0;
        var hopY = 0;
        var tiltZ = 0;
        var tiltX = 0;
        var tremorX = 0;

        if (diveT > 0) {
          var diveArc = Math.sin(Math.min(1, diveT / 0.45) * Math.PI);
          hopY = 0.08 + diveArc * 0.24 + py;
          absScaleX = 1.14;
          scaleY = 0.94;
          tiltZ = -flipX * 0.08;
          if (!slot.prevDive) {
            spawnHitSparks(px, 0.15, pz, 0xfde68a, 10);
          }
          slot.prevDive = true;
        } else {
          slot.prevDive = false;
          if (swingT > 0.04) {
            var swingProg = 1 - Math.min(1, swingT / 0.36);
            var pop = Math.sin(Math.min(1, swingProg * 1.35) * Math.PI);
            var popScale = 1 + pop * 0.15;
            absScaleX = popScale;
            scaleY = popScale;
            tiltZ = -flipX * (0.12 - swingProg * 0.24);
            hopY = pop * (p.swingType === 'smash' || p.swingType === 'power' ? 0.24 : 0.12) + py;
          } else if (isCharging) {
            var ch = Math.max(0, Math.min(1, charge));
            scaleY = 1 - ch * 0.13;
            absScaleX = 1 + ch * 0.10;
            tremorX = Math.sin(clockElapsed * 48 + pi) * 0.03 * ch;
            hopY = py;
          } else if (isRunning) {
            var strideBob = Math.abs(Math.sin(slot.walkPhase));
            hopY = strideBob * 0.13 + py;
            tiltZ = -flipX * Math.min(0.11, speed * 0.011);
            scaleY = 1 + (strideBob - 0.5) * 0.06;
            absScaleX = 1 - (strideBob - 0.5) * 0.04;
          } else {
            var breathe = Math.sin(clockElapsed * 4.2 + pi * 0.8) * 0.028;
            scaleY = 1 + breathe;
            absScaleX = 1 - breathe * 0.5;
            hopY = py;
          }
        }

        if (curStatus === 'knockback') {
          tiltX = -0.32;
          tiltZ = Math.sin(clockElapsed * 36) * 0.16;
          if (slot.prevStatus !== 'knockback') {
            spawnHitSparks(px, 0.5, pz, 0xff7b00, 14);
          }
          var flashOn = Math.sin(clockElapsed * 45) > 0;
          slot.spriteMat.color.copy(flashOn ? tmpFlashTint : tmpWhiteColor);
        } else if (isCharging && charge > 0.04) {
          var warmMix = Math.min(1, charge * 0.85);
          slot.spriteMat.color.copy(tmpWhiteColor).lerp(tmpWarmTint, warmMix);
        } else {
          slot.spriteMat.color.copy(tmpWhiteColor);
        }
        slot.prevStatus = curStatus;

        slot.spritePivot.position.set(tremorX, hopY, 0);
        slot.spritePivot.rotation.set(tiltX, 0, tiltZ);
        slot.spritePivot.scale.set(absScaleX * flipX, scaleY, 1);

        var shadowS = Math.max(0.55, 1.0 - Math.max(0, hopY) * 0.50);
        slot.shadow.scale.set(diveT > 0 ? shadowS * 1.38 : shadowS, shadowS, 1);
        slot.shadowMat.opacity = Math.max(0.18, 0.45 - Math.max(0, hopY) * 0.25);

        if (swingT > 0.02) {
          slot.slashGroup.visible = true;
          var sType = p.swingType || 'topspin';
          var slashHex = sType === 'power'
            ? slot.powerColorHex
            : (SHOT_COLORS[sType] || 0xfacc15);
          slot.slashOuterMat.color.setHex(slashHex);
          var sProg = 1 - Math.min(1, swingT / 0.36);
          var sAlpha = Math.sin(sProg * Math.PI);
          slot.slashOuterMat.opacity = sAlpha * 0.88;
          slot.slashCoreMat.opacity = sAlpha * 0.92;
          if (sType === 'smash' || sType === 'lob') {
            slot.slashGroup.rotation.z = 0.85 - sProg * 2.4;
          } else {
            var dirSign = px >= 0 ? -1 : 1;
            slot.slashGroup.rotation.z = dirSign * (-1.15 + sProg * 2.75);
          }
          slot.slashGroup.scale.setScalar(0.92 + sProg * 0.36);
        } else {
          slot.slashGroup.visible = false;
        }

        if (isCharging && charge > 0.02) {
          slot.chargeGroup.visible = true;
          var chClamped = Math.max(0, Math.min(1, charge));
          if (chClamped < 0.5) {
            tmpColor.copy(tmpSkyColor).lerp(tmpGoldColor, chClamped * 2.0);
          } else {
            tmpColor.copy(tmpGoldColor).lerp(tmpRedColor, (chClamped - 0.5) * 2.0);
          }
          slot.chargeRingMat.color.copy(tmpColor);
          slot.chargeFillMat.color.copy(tmpColor);
          slot.chargeGlowMat.color.copy(tmpColor);

          var ringPulse = 0.90 + chClamped * 0.38 + Math.sin(clockElapsed * 20) * 0.04;
          slot.chargeGroup.scale.setScalar(ringPulse);
          slot.chargeRingMat.opacity = 0.45 + chClamped * 0.45;
          slot.chargeFillMat.opacity = 0.50 + chClamped * 0.45;
          slot.chargeFillGeo.setDrawRange(0, Math.max(1, Math.round(chClamped * CHARGE_SEGMENTS)) * 6);

          if (chClamped >= 0.72) {
            slot.chargeGlowMat.opacity = 0.35 + Math.sin(clockElapsed * 26) * 0.25;
            slot.chargeGlowRing.scale.setScalar(1.0 + Math.sin(clockElapsed * 22) * 0.08);
          } else {
            slot.chargeGlowMat.opacity = 0;
          }
        } else {
          slot.chargeGroup.visible = false;
        }

        if (typeof p.power === 'number' && p.power >= 100) {
          slot.powerGroup.visible = true;
          slot.powerOuterRing.rotation.z += stepDt * 4.2;
          slot.powerInnerRing.rotation.z -= stepDt * 5.8;

          var pPhase = (clockElapsed * 1.4 + pi * 0.25) % 1;
          tmpColor.setHSL(pPhase, 0.95, 0.58).lerp(tmpGoldColor, 0.55);
          slot.powerOuterMat.color.copy(tmpColor);
          slot.powerOuterMat.opacity = 0.72 + Math.sin(clockElapsed * 12 + pi) * 0.22;
          slot.powerInnerMat.opacity = 0.65 + Math.cos(clockElapsed * 14 + pi) * 0.22;

          var sparkProg = (clockElapsed * 1.7 + pi * 0.3) % 1;
          slot.powerSparkMat.opacity = (1 - sparkProg) * 0.72;
          slot.powerSparkRing.position.y = 0.18 + sparkProg * 0.55;
          slot.powerSparkRing.scale.set(0.95 + sparkProg * 0.34, 1, 0.95 + sparkProg * 0.34);
          slot.powerSparkRing.rotation.y += stepDt * 3.5;

          for (var dIdx = 0; dIdx < slot.powerSparkDots.length; dIdx++) {
            var dp = (clockElapsed * 1.5 + dIdx * 0.25) % 1;
            var dAng = clockElapsed * 4.0 + dIdx * (TWO_PI / slot.powerSparkDots.length);
            var rad = 0.72 + Math.sin(dp * Math.PI) * 0.15;
            slot.powerSparkDots[dIdx].position.set(
              Math.cos(dAng) * rad,
              0.25 + dp * 1.75,
              Math.sin(dAng) * rad
            );
            slot.powerSparkDots[dIdx].scale.setScalar(1 - dp * 0.6);
          }
        } else {
          slot.powerGroup.visible = false;
        }

        if (curStatus === 'boost') {
          slot.boostGroup.visible = true;
          var boostPulse = 0.96 + Math.sin(clockElapsed * 14) * 0.12;
          slot.boostGroup.scale.set(boostPulse, 1, boostPulse);
          slot.boostAuraMat.opacity = 0.28 + Math.sin(clockElapsed * 16) * 0.12;
          slot.boostRingMesh.rotation.z += stepDt * 7.5;
        } else {
          slot.boostGroup.visible = false;
        }

        if (curStatus === 'zap' || curStatus === 'charm') {
          slot.dizzyGroup.visible = true;
          slot.dizzyMat.color.setHex(curStatus === 'charm' ? 0xf472b6 : 0xfacc15);
          slot.dizzyGroup.rotation.y += stepDt * 6.8;
          slot.dizzyGroup.rotation.z = Math.sin(clockElapsed * 5.5) * 0.10;
          for (var dsIdx = 0; dsIdx < slot.dizzyStars.length; dsIdx++) {
            slot.dizzyStars[dsIdx].position.y = Math.sin(clockElapsed * 10 + dsIdx * 2.1) * 0.05;
            slot.dizzyStars[dsIdx].rotation.y = -slot.dizzyGroup.rotation.y;
          }
        } else {
          slot.dizzyGroup.visible = false;
        }
      }
    }

    // Mario Tennis Fever Broadcast Framing + Cinematic Slow-Mo Replay Camera
    var ball = state && state.ball ? state.ball : null;
    var aspect = viewW / Math.max(viewH, 1);
    var signZ = cameraFlip ? -1 : 1;
    var followX = (ball ? (ball.x || 0) : 0) * 0.22;

    var baseY = 12.6;
    var baseZ = 24.8;
    var lookZ = 0.6;

    if (aspect < 1.05) {
      var pt = Math.min(1, (1.05 - aspect) / 0.62);
      baseY = 12.6 + pt * 6.2;
      baseZ = 24.8 + pt * 7.2;
      lookZ = 0.6 + pt * 2.4;
    } else if (aspect > 1.85) {
      baseY = 13.4;
      baseZ = 26.4;
      lookZ = 1.8;
    } else {
      var retreatLimit = COURT_DIMS.halfL + 0.35;
      var deepPush = maxNearAbsZ > retreatLimit ? Math.min(1, (maxNearAbsZ - retreatLimit) / 3.0) : 0;
      baseY += deepPush * 0.7;
      baseZ += deepPush * 1.9;
      lookZ += deepPush * 1.8;
    }

    var lerpAlpha = Math.min(1, stepDt * 6);
    var broadcastX = camCurrentX + (followX - camCurrentX) * lerpAlpha;
    var broadcastY = camCurrentY + (baseY - camCurrentY) * lerpAlpha;
    var broadcastZ = camCurrentZ + (baseZ * signZ - camCurrentZ) * lerpAlpha;
    var broadcastLookX = camTargetX + (followX * 0.45 - camTargetX) * lerpAlpha;
    var broadcastLookY = 0.55;
    var broadcastLookZ = camTargetZ + (lookZ * signZ - camTargetZ) * lerpAlpha;

    camCurrentX = broadcastX;
    camCurrentY = broadcastY;
    camCurrentZ = broadcastZ;
    camTargetX = broadcastLookX;
    camTargetY = broadcastLookY;
    camTargetZ = broadcastLookZ;

    var replayTargetBlend = replayCamState.active ? 1 : 0;
    replayCamState.blend += (replayTargetBlend - replayCamState.blend) * Math.min(1, stepDt * 7.5);
    var rBlend = replayCamState.blend;

    var finalCamX = broadcastX;
    var finalCamY = broadcastY;
    var finalCamZ = broadcastZ;
    var finalLookX = broadcastLookX;
    var finalLookY = broadcastLookY;
    var finalLookZ = broadcastLookZ;

    if (rBlend > 0.002) {
      var rp = replayCamState.progress;
      var baseOrbit = (cameraFlip ? Math.PI : 0) + (replayCamState.focusX >= 0 ? -0.45 : 0.45);
      var orbitAng = baseOrbit + (rp - 0.5) * 0.85;
      var orbitDist = 6.4 - Math.sin(rp * Math.PI) * 1.1;
      var rCamX = replayCamState.focusX + Math.sin(orbitAng) * orbitDist;
      var rCamZ = replayCamState.focusZ + Math.cos(orbitAng) * orbitDist;
      var rCamY = Math.max(1.85, replayCamState.focusY + 2.25 - Math.sin(rp * Math.PI) * 0.45);

      finalCamX = broadcastX + (rCamX - broadcastX) * rBlend;
      finalCamY = broadcastY + (rCamY - broadcastY) * rBlend;
      finalCamZ = broadcastZ + (rCamZ - broadcastZ) * rBlend;
      finalLookX = broadcastLookX + (replayCamState.focusX - broadcastLookX) * rBlend;
      finalLookY = broadcastLookY + (replayCamState.focusY - broadcastLookY) * rBlend;
      finalLookZ = broadcastLookZ + (replayCamState.focusZ - broadcastLookZ) * rBlend;
    }

    var shakeX = 0;
    var shakeY = 0;
    if (cameraShake > 0.001) {
      shakeX = (Math.random() - 0.5) * cameraShake;
      shakeY = (Math.random() - 0.5) * cameraShake;
      cameraShake = Math.max(0, cameraShake - stepDt * 1.8);
    }

    camera.position.set(finalCamX + shakeX, finalCamY + shakeY, finalCamZ);
    camera.lookAt(finalLookX, finalLookY, finalLookZ);

    var targetFov = baseCameraFov;
    if (powerZoomT > 0) {
      powerZoomT = Math.max(0, powerZoomT - stepDt);
      var zoomNorm = powerZoomT / 0.40;
      var zoomDip = Math.sin(Math.pow(zoomNorm, 0.55) * Math.PI) * 5.0;
      targetFov = Math.max(25, baseCameraFov - zoomDip);
    }
    if (rBlend > 0.002) {
      targetFov = targetFov + (30 - targetFov) * rBlend;
    }
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }

  function render(state, dt) {
    if (!renderer || !scene || !camera) return;
    var stepDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
    clockElapsed += stepDt;

    var targetCourt = state && (state.courtId || state.court);
    if (targetCourt && targetCourt !== currentCourtId) {
      setCourt(targetCourt);
    }

    updateEnvironmentAmbience(stepDt);
    updateNetAnimation(stepDt);
    updateSparks(stepDt);
    updatePuffs(state, stepDt);
    updateHazards(state);
    updateSpecialImpactVfx(stepDt);
    updateBallAndMarkers(state, stepDt);
    updateRoostersAndCamera(state, stepDt);

    renderer.render(scene, camera);
  }

  function init(containerEl) {
    var THREE = global.THREE;
    if (!THREE) {
      console.error('[MT_Renderer] window.THREE not found!');
      return false;
    }
    if (!containerEl) return false;
    if (renderer) dispose();

    refreshCourtDims();

    container = containerEl;
    isMobile = detectMobile();

    // Pre-allocate math temps
    tmpMat4 = new THREE.Matrix4();
    tmpObjPos = new THREE.Vector3();
    tmpObjScale = new THREE.Vector3();
    tmpObjQuat = new THREE.Quaternion();
    tmpColor = new THREE.Color();
    tmpPowerColor = new THREE.Color();
    tmpGoldColor = new THREE.Color(0xfacc15);
    tmpCyanColor = new THREE.Color(0x22d3ee);
    tmpSkyColor = new THREE.Color(0x38bdf8);
    tmpRedColor = new THREE.Color(0xff3b30);
    tmpWhiteColor = new THREE.Color(0xffffff);
    tmpWarmTint = new THREE.Color(0xffe19c);
    tmpFlashTint = new THREE.Color(0xff5a5a);
    tmpVecDir = new THREE.Vector3();
    tmpVecSide = new THREE.Vector3();
    tmpUp = new THREE.Vector3(0, 1, 0);

    powerZoomT = 0;
    cameraShake = 0;
    lastHitHighCharge = false;
    camCurrentX = 0;
    camCurrentY = 12.6;
    camCurrentZ = 24.8;
    camTargetX = 0;
    camTargetY = 0.55;
    camTargetZ = 0.6;
    replayCamState.active = false;
    replayCamState.blend = 0;

    renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    if (renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
      maxAnisotropy = Math.min(4, Math.max(1, renderer.capabilities.getMaxAnisotropy()));
    } else {
      maxAnisotropy = 1;
    }

    textureLoader = new THREE.TextureLoader();
    preloadAllAssets(THREE);
    buildProceduralSurfaceTextures(THREE);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 180);

    hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.84);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfffbeb, 1.12);
    sunLight.position.set(11, 24, 13);
    sunLight.castShadow = true;
    var shadowRes = isMobile ? 512 : 1024;
    sunLight.shadow.mapSize.width = shadowRes;
    sunLight.shadow.mapSize.height = shadowRes;
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 62;
    sunLight.shadow.camera.left = -15;
    sunLight.shadow.camera.right = 15;
    sunLight.shadow.camera.top = 19;
    sunLight.shadow.camera.bottom = -19;
    sunLight.shadow.bias = -0.001;
    scene.add(sunLight);

    buildStadium(THREE);
    buildBallAndVfx(THREE);
    setCourt(currentCourtId);
    setPerspective(cameraFlip);
    resize();

    if (typeof global.ResizeObserver === 'function') {
      resizeObserver = new global.ResizeObserver(function () { resize(); });
      resizeObserver.observe(container);
    }
    windowResizeHandler = function () { resize(); };
    global.addEventListener('resize', windowResizeHandler);

    return true;
  }

  function dispose() {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (windowResizeHandler) {
      global.removeEventListener('resize', windowResizeHandler);
      windowResizeHandler = null;
    }
    if (scene) {
      disposeObjectTree(scene, false);
      scene = null;
    }
    var k;
    for (k in spriteTexCache) {
      if (spriteTexCache[k] && typeof spriteTexCache[k].dispose === 'function') {
        spriteTexCache[k].dispose();
      }
      delete spriteTexCache[k];
    }
    for (k in backdropTexCache) {
      if (backdropTexCache[k] && typeof backdropTexCache[k].dispose === 'function') {
        backdropTexCache[k].dispose();
      }
      delete backdropTexCache[k];
    }
    for (k in surfaceTexCache) {
      var entry = surfaceTexCache[k];
      if (entry) {
        if (entry.inner && typeof entry.inner.dispose === 'function') entry.inner.dispose();
        if (entry.apron && typeof entry.apron.dispose === 'function') entry.apron.dispose();
        if (entry.walkway && typeof entry.walkway.dispose === 'function') entry.walkway.dispose();
      }
      delete surfaceTexCache[k];
    }
    if (radarTex && typeof radarTex.dispose === 'function') {
      radarTex.dispose();
    }
    specialBulletGroup = null;
    specialBulletFlame = null;
    specialEggGroup = null;
    specialEggRingA = null;
    specialEggRingB = null;
    specialDiscoGroup = null;
    specialDiscoRingMat = null;
    specialPlagueGroup = null;
    stompBootFx = null;
    lightningStrikeFx = null;
    explosionFx = null;
    radarTex = null;
    radarCanvas = null;
    radarCtx = null;
    lastRadarKmh = null;

    if (renderer) {
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      renderer = null;
    }
    for (var i = 0; i < 4; i++) {
      playerSlots[i] = null;
      slotMeta[i] = { charId: '', badge: '', active: false };
    }
    container = null;
    camera = null;
    textureLoader = null;
    crowdMesh = null;
    crowdData = [];
    trailMesh = null;
    puffMesh = null;
    puffs = [];
    puffHead = 0;
    puffEmitAccum = 0;
    hasLastPuff = false;
    hazardPool = [];
    ballHalo = null;
    ballHaloMat = null;
    landingOuterRing = null;
    landingFill = null;
    targetShrinkRing = null;
    targetShrinkMat = null;
    sparkMesh = null;
    sparks = [];
    netMesh = null;
    netTopTape = null;
    netBasePos = null;
    tapeBasePos = null;
    farBackdropMesh = null;
    nearBackdropMesh = null;
    backdropMat = null;
    brickWalkwaysGroup = null;
    umpireChairGroup = null;
    dugoutGroup = null;
    dugoutCanopyMat = null;
    railBarMat = null;
    radarFarGroup = null;
    radarNearGroup = null;
    emberPoints = null;
    dustPoints = null;
    floodlightGlowGroup = null;
    hasLastBall = false;
    lastHitHighCharge = false;
    powerZoomT = 0;
    cameraShake = 0;
    replayCamState.active = false;
    replayCamState.blend = 0;
  }

  global.MT_Renderer = {
    init: init,
    setCourt: setCourt,
    setPerspective: setPerspective,
    setReplayCamera: setReplayCamera,
    syncRoster: syncRoster,
    handleEvents: handleEvents,
    render: render,
    resize: resize,
    dispose: dispose,
  };
})(typeof window !== 'undefined' ? window : globalThis);
