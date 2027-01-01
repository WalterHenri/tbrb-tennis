(function (global) {
  'use strict';

  const DEFAULT_CHARACTERS = [
    {
      id: 'sniper',
      name: 'Galo Sniper',
      type: 'technique',
      typeLabel: 'Precisão',
      color: '#f5c518',
      accent: '#22c55e',
      emoji: '🎯',
      stats: { speed: 70, power: 80, spin: 70, control: 100 },
      sprites: { portrait: './assets/sprites/sniper_portrait.png' },
      power: { id: 'awp_shot', name: 'Tiro de AWP', icon: '🎯', desc: 'Disparo supersônico teleguiado no canto aberto da quadra!' },
    },
    {
      id: 'kalsa',
      name: 'Galo de Kalça',
      type: 'allround',
      typeLabel: 'Equilibrado',
      color: '#06b6d4',
      accent: '#334155',
      emoji: '👖',
      stats: { speed: 70, power: 70, spin: 90, control: 80 },
      sprites: { portrait: './assets/sprites/kalsa_portrait.png' },
      power: { id: 'belt_whip', name: 'Chicote de Cinto', icon: '👖', desc: 'Curva ciano absurda 2.2x que entorta no ar!' },
    },
    {
      id: 'bota',
      name: 'Galo de Bota',
      type: 'speed',
      typeLabel: 'Velocidade',
      color: '#22c55e',
      accent: '#f5c518',
      emoji: '🥾',
      stats: { speed: 100, power: 70, spin: 70, control: 70 },
      sprites: { portrait: './assets/sprites/bota_portrait.png' },
      power: { id: 'boot_turbo', name: 'Pisão Turbo', icon: '🥾', desc: 'Golpe explosivo + super velocidade da corda por 4s!' },
    },
    {
      id: 'bruxo',
      name: 'Galo Bruxo',
      type: 'tricky',
      typeLabel: 'Magia & Efeito',
      color: '#9333ea',
      accent: '#f59e0b',
      emoji: '🪄',
      stats: { speed: 70, power: 60, spin: 100, control: 80 },
      sprites: { portrait: './assets/sprites/bruxo_portrait.png' },
      power: { id: 'wingardium_ghost', name: 'Feitiço Fantasma', icon: '🪄', desc: 'A bola some no ar e desvia em S mágico antes de quicar!' },
    },
    {
      id: 'peste',
      name: 'Galo Peste',
      type: 'power',
      typeLabel: 'Potência',
      color: '#e11d2a',
      accent: '#fbbf24',
      emoji: '☠️',
      stats: { speed: 50, power: 100, spin: 70, control: 60 },
      sprites: { portrait: './assets/sprites/peste_portrait.png' },
      power: { id: 'plague_swarm', name: 'Enxame da Peste', icon: '☠️', desc: 'Bola sombria devastadora que arremessa e atordoa o rival!' },
    },
  ];

  const DEFAULT_COURTS = [
    { id: 'shopping', name: 'Shopping Peixoto', shortName: 'Shopping', badge: '🏬 Equilibrada', speedRating: 3, backdrop: './assets/maps/shopping.jpg' },
    { id: 'faroeste', name: 'Faroeste Caboclo', shortName: 'Faroeste', badge: '🌵 Lenta', speedRating: 2, backdrop: './assets/maps/faroeste.jpg' },
    { id: 'itabaiana', name: 'Praça de Itabaiana', shortName: 'Itabaiana', badge: '⚡ Ultra Rápida', speedRating: 5, backdrop: './assets/maps/itabaiana.jpg' },
    { id: 'ceasa', name: 'CEASA-BA', shortName: 'CEASA-BA', badge: '🚛 +Efeito', speedRating: 3, backdrop: './assets/maps/ceasa.jpg' },
    { id: 'fazenda', name: 'Fazenda Velha', shortName: 'Fazenda', badge: '🔥 +Poder', speedRating: 4, backdrop: './assets/maps/fazenda.jpg' },
  ];

  const TYPE_LABELS = {
    allround: 'Equilibrado',
    power: 'Potência',
    speed: 'Velocidade',
    technique: 'Precisão',
    tricky: 'Magia & Efeito',
  };

  const MODE_LABELS = {
    doubles: 'Duplas 4P',
    singles: 'Simples 1v1',
  };

  const PRESET_LABELS = {
    quick: '1 Game',
    short: '3 Games',
    standard: '1 Set',
    tiebreak: 'Tiebreak',
  };

  const CHARACTER_POWERS = {
    sniper: { icon: '🎯', name: 'Tiro de AWP', desc: 'Disparo supersônico teleguiado no canto aberto da quadra!', kind: 'corner_seek' },
    kalsa: { icon: '👖', name: 'Chicote de Cinto', desc: 'Curva ciano absurda 2.2x que entorta no ar!', kind: 'mega_curve' },
    bota: { icon: '🥾', name: 'Pisão Turbo', desc: 'Golpe explosivo + super velocidade da corda por 4s!', kind: 'self_boost' },
    bruxo: { icon: '🪄', name: 'Feitiço Fantasma', desc: 'A bola some no ar e desvia em S mágico antes de quicar!', kind: 'vanish' },
    peste: { icon: '☠️', name: 'Enxame da Peste', desc: 'Bola sombria devastadora que arremessa e atordoa o rival!', kind: 'mega_knockback' },
  };

  const COURT_SPEEDS = {
    shopping: { badge: '🏬 Equilibrada', dots: 3, cls: 'is-med' },
    faroeste: { badge: '🌵 Lenta', dots: 2, cls: 'is-slow' },
    itabaiana: { badge: '⚡ Ultra Rápida', dots: 5, cls: 'is-ultra' },
    ceasa: { badge: '🚛 +Efeito', dots: 3, cls: 'is-spin' },
    fazenda: { badge: '🔥 +Poder', dots: 4, cls: 'is-fast' },
  };

  const FALLBACK_ACTIONS = [
    { id: 'STICK_UP', label: 'Mover Cima', n64Label: 'Analógico ↑', hint: 'W / ↑ · Correr para frente' },
    { id: 'STICK_DOWN', label: 'Mover Baixo', n64Label: 'Analógico ↓', hint: 'S / ↓ · Recuar para fundo' },
    { id: 'STICK_LEFT', label: 'Mover Esquerda', n64Label: 'Analógico ←', hint: 'A / ← · Mover esquerda' },
    { id: 'STICK_RIGHT', label: 'Mover Direita', n64Label: 'Analógico →', hint: 'D / → · Mover direita' },
    { id: 'A', label: 'Topspin', n64Label: '✕ PS4', hint: 'H / Espaço · segure = mais força' },
    { id: 'B', label: 'Slice', n64Label: '□ PS4', hint: 'J · segure = mais curva' },
    { id: 'FLAT_SMASH', label: 'Flat / Smash', n64Label: '○ PS4', hint: 'K · bola rápida / smash' },
    { id: 'CUP', label: 'Lob', n64Label: '△ PS4', hint: 'U · lob por cima' },
    { id: 'CDOWN', label: 'Drop Shot', n64Label: 'R-Stick ↓', hint: 'O · deixadinha na rede' },
    { id: 'R', label: '⚡ Especial (100%) / Defesa (50%+)', n64Label: 'R1 PS4', hint: 'L · golpe assinatura / defesa' },
    { id: 'L', label: 'Drop Shot (L1)', n64Label: 'L1 PS4', hint: 'O / L1 no PS4' },
    { id: 'Z', label: 'Mergulho', n64Label: 'L2 / R2 PS4', hint: 'Shift · mergulhar na bola' },
    { id: 'START', label: 'Pausa', n64Label: 'Options', hint: 'Enter · menu' },
  ];

  const PAD_BTN_NAMES = {
    0: '✕ Cruz',
    1: '○ Círculo',
    2: '□ Quadrado',
    3: '△ Triângulo',
    4: 'L1',
    5: 'R1',
    6: 'L2',
    7: 'R2',
    8: 'Share',
    9: 'Options',
    10: 'L3',
    11: 'R3',
    12: 'D-Pad ↑',
    13: 'D-Pad ↓',
    14: 'D-Pad ←',
    15: 'D-Pad →',
    16: 'PS',
    17: 'Touchpad',
  };

  function getCodecBtnBits() {
    if (global.MT_InputCodec && global.MT_InputCodec.BTN) {
      return global.MT_InputCodec.BTN;
    }
    return {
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
  }

  let touchPowerMode = 'flat'; // 'flat' | 'defense' | 'power'
  let lastRallyShown = 0;

  function resolveTouchActionMask(actionName) {
    const BTN = getCodecBtnBits();
    if (actionName === 'power_or_flat') {
      return (touchPowerMode === 'power' || touchPowerMode === 'defense')
        ? BTN.R
        : (BTN.A | BTN.B);
    }
    if (actionName === 'FLAT_SMASH') return (BTN.A | BTN.B);
    return BTN[actionName] || 0;
  }

  function getPortraitSrc(ch) {
    if (ch && ch.sprites && ch.sprites.portrait) return ch.sprites.portrait;
    const id = (ch && ch.id) ? ch.id : 'sniper';
    return `./assets/sprites/${id}_portrait.png`;
  }

  function getCourtThumbSrc(court) {
    if (court && court.backdrop) return court.backdrop;
    const id = (court && court.id) ? court.id : 'shopping';
    return `./assets/maps/${id}.jpg`;
  }

  function getCharPowerInfo(charOrId) {
    const ch = typeof charOrId === 'string' ? getChar(charOrId) : (charOrId || {});
    const id = ch.id || (typeof charOrId === 'string' ? charOrId : 'sniper');
    const fallback = CHARACTER_POWERS[id] || CHARACTER_POWERS.sniper;
    const raw = ch.powerShot || (ch.power && typeof ch.power === 'object' ? ch.power : null) || ch.signaturePower || ch.specialPower || {};
    return {
      icon: raw.icon || ch.powerIcon || fallback.icon,
      name: raw.name || ch.powerName || fallback.name,
      desc: raw.desc || raw.description || ch.powerDesc || fallback.desc,
      kind: raw.kind || ch.powerKind || fallback.kind,
    };
  }

  function getCourtSpeedInfo(court) {
    const c = court || {};
    const fallback = COURT_SPEEDS[c.id] || { badge: '🏬 Equilibrada', dots: 3, cls: 'is-med' };
    const rawDots = c.speedDots ?? c.speedRating ?? c.speedLevel ?? fallback.dots;
    const dots = Math.max(1, Math.min(5, Math.round(Number(rawDots) || 3)));
    return {
      badge: c.badge || c.speedBadge || c.speedLabel || fallback.badge,
      dots,
      cls: c.speedClass || fallback.cls,
    };
  }

  let characters = DEFAULT_CHARACTERS.slice();
  let courts = DEFAULT_COURTS.slice();
  let handlers = {};
  let currentRoom = null;
  let currentRoomCode = null;
  let currentPeerId = null;
  let currentProfile = { name: 'Galo', character: 'sniper' };
  let activeCapture = null;
  let hudChatUnread = 0;
  let hudChatOpen = false;
  let lastRenderedChatId = 0;
  let calloutTimer = null;
  const slotLedTimers = [null, null, null, null];

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function normalizeList(input) {
    if (Array.isArray(input)) return input;
    if (input && typeof input === 'object') {
      return Object.keys(input).map((k) => Object.assign({ id: k }, input[k]));
    }
    return [];
  }

  function getChar(charId) {
    return characters.find((c) => c.id === charId) || characters[0];
  }

  function getCourt(courtId) {
    return courts.find((c) => c.id === courtId) || courts[0];
  }

  function createAvatar(charId, small) {
    const ch = getChar(charId);
    const av = el('span', small ? 'char-avatar char-avatar-sm' : 'char-avatar');
    av.style.borderColor = ch.color || 'var(--border-comic)';
    av.title = ch.name;

    const img = document.createElement('img');
    img.src = getPortraitSrc(ch);
    img.alt = ch.name;
    img.loading = 'lazy';
    img.onerror = () => {
      av.textContent = ch.emoji || '🐓';
      av.style.background = ch.color || '#f5c518';
    };
    av.appendChild(img);
    return av;
  }

  function createSvgUse(iconId, cls) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', cls || 'icon');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#${iconId}`);
    svg.appendChild(use);
    return svg;
  }

  function formatKeyLabel(code) {
    if (!code) return '?';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
    const map = {
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      Space: 'Espaço',
      Enter: 'Enter',
      ShiftLeft: 'L-Shift',
      ShiftRight: 'R-Shift',
      ControlLeft: 'L-Ctrl',
      ControlRight: 'R-Ctrl',
      AltLeft: 'L-Alt',
      Backspace: 'Back',
      Tab: 'Tab',
    };
    return map[code] || code;
  }

  function formatPadBtnLabel(idx) {
    if (global.MT_Input && typeof global.MT_Input.getPadButtonLabel === 'function') {
      return global.MT_Input.getPadButtonLabel(idx);
    }
    if (PAD_BTN_NAMES[idx]) return PAD_BTN_NAMES[idx];
    return `Botão ${idx}`;
  }

  function showToast(message, variant = 'info') {
    const host = $('pad-toast');
    if (!host) return;
    const item = el('div', `toast-item toast-${variant}`);
    const prefixMap = {
      ps4: '🎮',
      success: '✅',
      error: '⚠️',
      warn: '⚡',
      info: '🐓',
    };
    item.appendChild(el('span', null, prefixMap[variant] || '🐓'));
    item.appendChild(el('span', null, message));
    host.appendChild(item);

    while (host.children.length > 4) {
      host.removeChild(host.firstChild);
    }
    setTimeout(() => {
      if (item.parentNode === host) {
        item.style.opacity = '0';
        item.style.transform = 'translateY(6px)';
        item.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
        setTimeout(() => {
          if (item.parentNode === host) host.removeChild(item);
        }, 190);
      }
    }, 3400);
  }

  function showLobby(show) {
    const lobby = $('lobby-stage');
    const hud = $('game-hud');
    if (lobby) lobby.classList.toggle('hidden', !show);
    if (hud) hud.classList.toggle('hidden', Boolean(show));

    const touch = $('touch-controls');
    if (touch) touch.classList.toggle('is-active', !show);

    if (show) {
      closeHudChat();
      resetMatchHud();
    }
  }

  function showStageMode(mode) {
    const stage = $('stage');
    const wrap = $('game-canvas-wrap');
    const active = mode !== 'none' && mode !== false;
    if (stage) stage.classList.toggle('is-playing', active);
    if (wrap) wrap.classList.toggle('hidden', !active);
  }

  function showLoading(show, text) {
    const overlay = $('loading-overlay');
    const label = $('loading-text');
    if (label && text) label.textContent = text;
    if (overlay) overlay.classList.toggle('hidden', !show);
  }

  function showAudioBanner() {
    // WebAudio unlocks directly on first gesture.
  }

  function setConnectionStatus(connected, text) {
    const pill = $('lobby-status-pill');
    if (!pill) return;
    if (!currentRoom) {
      pill.textContent = text || (connected ? 'Conectado' : 'Reconectando...');
      pill.classList.remove('is-playing');
    }
  }

  function setForceTouch(enabled) {
    document.body.classList.toggle('touch-on', Boolean(enabled));
    const chk = $('chk-touch-controls');
    if (chk) chk.checked = Boolean(enabled);
  }

  function setCameraFlipUi(enabled) {
    const chk1 = $('chk-camera-flip');
    const chk2 = $('chk-lobby-camera-flip');
    const btn = $('btn-hud-camera');
    if (chk1) chk1.checked = Boolean(enabled);
    if (chk2) chk2.checked = Boolean(enabled);
    if (btn) {
      btn.classList.toggle('btn-gold', Boolean(enabled));
      btn.classList.toggle('btn-stone', !enabled);
    }
  }

  function normalizeStat(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 75;
    if (n <= 10) return Math.round(n * 10);
    if (n <= 1) return Math.round(n * 100);
    return Math.max(10, Math.min(100, Math.round(n)));
  }

  function setCharacters(list) {
    const arr = normalizeList(list);
    if (arr.length > 0) {
      const byId = new Map(DEFAULT_CHARACTERS.map((c) => [c.id, c]));
      characters = arr.map((item) => {
        const base = byId.get(item.id) || {};
        const pal = item.visual || item.palette || {};
        const st = item.stats || {};
        const baseStats = base.stats || {};
        return Object.assign({}, base, item, {
          color: item.color || pal.shirt || pal.cap || base.color || '#f5c518',
          accent: item.accent || pal.overalls || base.accent || '#22c55e',
          emoji: item.emoji || base.emoji || '🐓',
          sprites: item.sprites || base.sprites || { portrait: `./assets/sprites/${item.id}_portrait.png` },
          powerShot: (item.power && typeof item.power === 'object') ? item.power : (item.powerShot || base.power || null),
          speed: normalizeStat(st.speed ?? item.speed ?? baseStats.speed ?? 75),
          power: normalizeStat(st.power ?? (typeof item.power === 'number' ? item.power : null) ?? baseStats.power ?? 75),
          spin: normalizeStat(st.spin ?? item.spin ?? baseStats.spin ?? 75),
          control: normalizeStat(st.control ?? item.control ?? baseStats.control ?? 75),
        });
      });
    }
    renderCharacterPicker();
    if (currentRoom) renderSlots(currentRoom, currentPeerId);
  }

  function setCourts(list) {
    const arr = normalizeList(list);
    if (arr.length > 0) {
      const byId = new Map(DEFAULT_COURTS.map((c) => [c.id, c]));
      courts = arr.map((c) => {
        const base = byId.get(c.id) || {};
        return Object.assign({}, base, c, {
          name: c.name || base.name || c.id,
          shortName: c.shortName || base.shortName || c.name || c.id,
          fullName: c.name || base.name || c.id,
          backdrop: c.backdrop || base.backdrop || `./assets/maps/${c.id}.jpg`,
        });
      });
    }
    renderCourtPicker(currentRoom);
  }

  function renderCourtPicker(room) {
    const grid = $('court-grid');
    if (!grid) return;
    grid.textContent = '';

    const selectedCourt = (room && room.court) || 'shopping';
    const amHost = room ? room.hostId === currentPeerId : true;

    for (const court of courts) {
      const speed = getCourtSpeedInfo(court);
      const btn = el('button', 'court-card');
      btn.type = 'button';
      btn.dataset.court = court.id;
      if (court.id === selectedCourt) btn.classList.add('is-selected');
      btn.disabled = Boolean(room && !amHost);
      btn.title = `${court.fullName || court.name} — ${speed.badge}${court.description ? ` (${court.description})` : ''}`;

      const thumbWrap = el('div', 'court-thumb-wrap');
      const img = document.createElement('img');
      img.className = 'court-thumb-img';
      img.src = getCourtThumbSrc(court);
      img.alt = court.fullName || court.name;
      img.loading = 'lazy';
      thumbWrap.appendChild(img);
      btn.appendChild(thumbWrap);

      btn.appendChild(el('span', 'court-name', court.fullName || court.name));
      btn.appendChild(el('span', `court-speed-badge ${speed.cls}`, speed.badge));

      const dotsWrap = el('div', 'court-speed-dots');
      dotsWrap.setAttribute('aria-label', `Velocidade ${speed.dots} de 5`);
      for (let d = 0; d < 5; d++) {
        dotsWrap.appendChild(el('span', d < speed.dots ? 'court-speed-dot is-filled' : 'court-speed-dot'));
      }
      btn.appendChild(dotsWrap);

      btn.addEventListener('click', () => {
        if (handlers.onUpdateSettings) {
          handlers.onUpdateSettings({ court: court.id });
        }
      });
      grid.appendChild(btn);
    }
  }

  function renderCharacterPicker() {
    const grid = $('char-picker-grid');
    if (!grid) return;
    grid.textContent = '';

    for (const ch of characters) {
      const card = el('button', 'char-card');
      card.type = 'button';
      if (ch.id === currentProfile.character) card.classList.add('is-selected');

      const head = el('div', 'char-card-head');
      const img = document.createElement('img');
      img.className = 'char-portrait-img';
      img.src = getPortraitSrc(ch);
      img.alt = ch.name;
      img.loading = 'lazy';
      head.appendChild(img);

      const meta = el('div', null);
      meta.style.minWidth = '0';
      meta.appendChild(el('div', 'char-card-name', ch.name));
      meta.appendChild(el('div', 'char-card-type', ch.typeLabel || TYPE_LABELS[ch.type] || 'Galo TBRB'));
      head.appendChild(meta);
      card.appendChild(head);

      const stats = el('div', 'char-stats');
      const st = ch.stats || {};
      const rows = [
        ['VEL', normalizeStat(st.speed ?? ch.speed ?? 75)],
        ['FOR', normalizeStat(st.power ?? (typeof ch.power === 'number' ? ch.power : 75))],
        ['EFX', normalizeStat(st.spin ?? ch.spin ?? 75)],
        ['CTR', normalizeStat(st.control ?? ch.control ?? 75)],
      ];
      for (const [lbl, val] of rows) {
        const row = el('div', 'char-stat-row');
        row.appendChild(el('span', null, lbl));
        const track = el('div', 'char-stat-track');
        const fill = el('div', 'char-stat-fill');
        fill.style.width = `${Math.max(12, Math.min(100, Number(val) || 70))}%`;
        track.appendChild(fill);
        row.appendChild(track);
        stats.appendChild(row);
      }
      card.appendChild(stats);

      const pwr = getCharPowerInfo(ch);
      const pwrBox = el('div', 'char-power-badge');
      pwrBox.title = `${pwr.icon} ${pwr.name}: ${pwr.desc}`;
      pwrBox.appendChild(el('div', 'char-power-title', `${pwr.icon} ${pwr.name}`));
      pwrBox.appendChild(el('div', 'char-power-desc', pwr.desc));
      card.appendChild(pwrBox);

      card.addEventListener('click', () => {
        currentProfile.character = ch.id;
        renderCharacterPicker();
        if (handlers.onUpdateProfile) {
          handlers.onUpdateProfile({ character: ch.id });
        }
      });
      grid.appendChild(card);
    }
  }

  function setProfileForm(name, charId) {
    if (name) currentProfile.name = name;
    if (charId) currentProfile.character = charId;
    const inp = $('inp-player-name');
    if (inp && document.activeElement !== inp) {
      inp.value = currentProfile.name;
    }
    renderCharacterPicker();
  }

  function setSettingsValues(cfg = {}) {
    if (cfg.volume !== undefined) {
      const rng = $('rng-volume');
      const lbl = $('lbl-volume');
      if (rng) rng.value = String(cfg.volume);
      if (lbl) lbl.textContent = `${cfg.volume}%`;
    }
    if (cfg.forceTouch !== undefined) {
      setForceTouch(cfg.forceTouch);
    }
    if (cfg.cameraFlip !== undefined) {
      setCameraFlipUi(cfg.cameraFlip);
    }
  }

  function buildSlotCard(slotIdx, peer, room, myPeerId, amHost) {
    const slotClasses = ['slot-p1', 'slot-p2', 'slot-p3', 'slot-p4'];
    const isSinglesDisabled = room.mode === 'singles' && slotIdx >= 2;
    const card = el('div', 'slot-card');

    if (isSinglesDisabled) {
      card.classList.add('is-empty', 'is-singles-off');
      const top = el('div', 'slot-card-top');
      top.appendChild(el('span', `slot-badge ${slotClasses[slotIdx]}`, `P${slotIdx + 1}`));
      top.appendChild(el('span', 'ready-chip', 'Inativo (1v1)'));
      card.appendChild(top);

      const body = el('div', 'slot-player-row');
      const av = el('span', 'char-avatar', '—');
      body.appendChild(av);
      const info = el('div', 'slot-player-info');
      info.appendChild(el('div', 'slot-player-name', 'Modo Simples 1v1'));
      info.appendChild(el('div', 'slot-char-label', 'Mude para Duplas 4P para liberar'));
      body.appendChild(info);
      card.appendChild(body);
      return card;
    }

    if (!peer) {
      card.classList.add('is-empty');
      const canClaim = !amHost && slotIdx >= 1;
      if (canClaim) card.classList.add('is-claimable');

      const top = el('div', 'slot-card-top');
      top.appendChild(el('span', `slot-badge ${slotClasses[slotIdx]}`, `P${slotIdx + 1}`));
      top.appendChild(el('span', 'ready-chip is-cpu', 'CPU Auto'));
      card.appendChild(top);

      const body = el('div', 'slot-player-row');
      const av = el('span', 'char-avatar', '🤖');
      body.appendChild(av);
      const info = el('div', 'slot-player-info');
      info.appendChild(el('div', 'slot-player-name', canClaim ? `Assumir P${slotIdx + 1}` : `Galo CPU (P${slotIdx + 1})`));
      info.appendChild(el('div', 'slot-char-label', canClaim ? 'Clique para jogar neste time' : 'Preenchido por CPU ou amigo'));
      body.appendChild(info);
      card.appendChild(body);

      if (canClaim) {
        card.addEventListener('click', () => {
          if (handlers.onClaimSlot) handlers.onClaimSlot(slotIdx);
        });
      }
      return card;
    }

    const isMe = peer.id === myPeerId;
    if (isMe) card.classList.add('is-me');

    const top = el('div', 'slot-card-top');
    top.appendChild(el('span', `slot-badge ${slotClasses[slotIdx]}`, peer.isHost ? `P${slotIdx + 1} · HOST` : `P${slotIdx + 1}`));

    const meta = el('div', 'slot-meta');
    if (peer.hasGamepad) {
      const ps4 = el('span', 'hud-ps4-badge');
      ps4.title = peer.gamepadName || 'Controle conectado';
      ps4.appendChild(createSvgUse('icon-ps4'));
      meta.appendChild(ps4);
    }
    if (typeof peer.rttMs === 'number') {
      meta.appendChild(el('span', 'tabular', `${peer.rttMs}ms`));
    }

    let chipCls = 'ready-chip is-waiting';
    let chipText = '⏳ AGUARDANDO';
    if (peer.isHost) {
      chipCls = 'ready-chip is-ready';
      chipText = 'HOST · PRONTO';
    } else if (peer.ready) {
      chipCls = 'ready-chip is-ready';
      chipText = '✓ PRONTO';
    }
    meta.appendChild(el('span', chipCls, chipText));
    top.appendChild(meta);
    card.appendChild(top);

    const row = el('div', 'slot-player-row');
    row.appendChild(createAvatar(peer.character, false));
    const info = el('div', 'slot-player-info');
    info.appendChild(el('div', 'slot-player-name', isMe ? `${peer.name} (Você)` : peer.name));
    info.appendChild(el('div', 'slot-char-label', getChar(peer.character).name));
    row.appendChild(info);
    card.appendChild(row);

    if (isMe) {
      const pwr = getCharPowerInfo(peer.character);
      const pwrBox = el('div', 'slot-power-badge');
      pwrBox.appendChild(el('div', 'slot-power-name', `${pwr.icon} Poder: ${pwr.name}`));
      pwrBox.appendChild(el('div', 'slot-power-desc', pwr.desc));
      card.appendChild(pwrBox);
    }

    if (isMe || (amHost && !peer.isHost)) {
      const actions = el('div', 'slot-actions');
      if (isMe) {
        const btnChar = el('button', 'btn btn-xs', 'Trocar Galo');
        btnChar.type = 'button';
        btnChar.addEventListener('click', (e) => {
          e.stopPropagation();
          openDialog('dialog-settings');
        });
        actions.appendChild(btnChar);
      }
      if (amHost && !peer.isHost) {
        const btnKick = el('button', 'btn btn-danger btn-xs', 'Expulsar ×');
        btnKick.type = 'button';
        btnKick.addEventListener('click', (e) => {
          e.stopPropagation();
          if (handlers.onKickPeer) handlers.onKickPeer(peer.id);
        });
        actions.appendChild(btnKick);
      }
      card.appendChild(actions);
    }
    return card;
  }

  function renderSlots(room, myPeerId) {
    const grid = $('slots-grid');
    if (!grid) return;
    grid.textContent = '';

    const amHost = room.hostId === myPeerId;
    const slots = Array.isArray(room.slots) ? room.slots : [null, null, null, null];

    const teams = [
      { key: 'a', label: 'Time A', side: 'Lado Perto (+Z)', cls: 'is-team-a', pillCls: 'team-a', indices: [0, 2] },
      { key: 'b', label: 'Time B', side: 'Lado Fundo (-Z)', cls: 'is-team-b', pillCls: 'team-b', indices: [1, 3] },
    ];

    for (const team of teams) {
      const col = el('div', `team-column ${team.cls}`);
      const head = el('div', 'team-col-header');
      head.appendChild(el('span', `team-col-pill ${team.pillCls}`, team.label));
      head.appendChild(el('span', 'team-col-side', team.side));
      col.appendChild(head);

      for (const idx of team.indices) {
        col.appendChild(buildSlotCard(idx, slots[idx], room, myPeerId, amHost));
      }
      grid.appendChild(col);
    }

    const specBar = $('spectators-bar');
    if (specBar) {
      const specs = Array.isArray(room.spectators) ? room.spectators : [];
      specBar.textContent = '';
      if (specs.length === 0) {
        specBar.classList.add('hidden');
      } else {
        specBar.classList.remove('hidden');
        specBar.appendChild(el('strong', null, `Espectadores (${specs.length}):`));
        for (const s of specs) {
          const chip = el('span', 'spectator-chip');
          chip.appendChild(createAvatar(s.character, true));
          chip.appendChild(el('span', null, s.id === myPeerId ? `${s.name} (Você)` : s.name));
          specBar.appendChild(chip);
        }
      }
    }
  }

  function renderGameHudPlayers(room, myPeerId) {
    const hud = $('players-hud');
    if (!hud || !room) return;
    hud.textContent = '';

    const slots = Array.isArray(room.slots) ? room.slots : [null, null, null, null];
    const slotClasses = ['slot-p1', 'slot-p2', 'slot-p3', 'slot-p4'];
    const activeCount = room.mode === 'singles' ? 2 : 4;

    for (let i = 0; i < activeCount; i++) {
      const peer = slots[i];
      if (!peer) continue;

      const pill = el('div', 'hud-player-pill');
      pill.dataset.slot = String(i);
      if (peer.id === myPeerId) pill.classList.add('is-me');
      pill.title = peer.name || `P${i + 1}`;
      pill.appendChild(createAvatar(peer.character, true));
      pill.appendChild(el('span', `hud-slot-tag ${slotClasses[i]}`, `P${i + 1}`));
      hud.appendChild(pill);
    }
  }

  function pulseSlotLed(slotIdx) {
    const led = $(`hud-led-${slotIdx}`);
    if (!led) return;
    led.classList.add('active');
    if (slotLedTimers[slotIdx]) clearTimeout(slotLedTimers[slotIdx]);
    slotLedTimers[slotIdx] = setTimeout(() => {
      led.classList.remove('active');
    }, 150);
  }

  function formatTennisPoints(sc) {
    if (!sc) return ['0', '0'];
    if (Array.isArray(sc.displayPoints) && sc.displayPoints.length >= 2) {
      return [String(sc.displayPoints[0]), String(sc.displayPoints[1])];
    }
    const pts = Array.isArray(sc.points) ? sc.points : [0, 0];
    const pA = Number(pts[0]) || 0;
    const pB = Number(pts[1]) || 0;
    if (sc.tiebreak) {
      return [String(pA), String(pB)];
    }
    const table = ['0', '15', '30', '40'];
    if (pA >= 3 && pB >= 3) {
      if (pA === pB) return ['40', '40'];
      return pA > pB ? ['AD', '40'] : ['40', 'AD'];
    }
    return [table[pA] || String(pA), table[pB] || String(pB)];
  }

  function updateScoreboard(matchState, room, mySlot) {
    if (!matchState) return;
    const sc = matchState.score || {};
    const sets = Array.isArray(sc.sets) ? sc.sets : [0, 0];
    const games = Array.isArray(sc.games) ? sc.games : [0, 0];
    const [ptA, ptB] = formatTennisPoints(sc);

    const setsA = $('sb-sets-a');
    const setsB = $('sb-sets-b');
    const gamesA = $('sb-games-a');
    const gamesB = $('sb-games-b');
    const ptsA = $('sb-pts-a');
    const ptsB = $('sb-pts-b');

    if (setsA) setsA.textContent = String(sets[0] || 0);
    if (setsB) setsB.textContent = String(sets[1] || 0);
    if (gamesA) gamesA.textContent = String(games[0] || 0);
    if (gamesB) gamesB.textContent = String(games[1] || 0);
    if (ptsA) ptsA.textContent = ptA;
    if (ptsB) ptsB.textContent = ptB;

    const serverSlot = typeof matchState.serverSlot === 'number'
      ? matchState.serverSlot
      : (typeof matchState.server === 'number' ? matchState.server : (typeof sc.server === 'number' ? sc.server : 0));
    const teamAServing = serverSlot === 0 || serverSlot === 2;
    $('sb-server-a')?.classList.toggle('is-serving', teamAServing);
    $('sb-server-b')?.classList.toggle('is-serving', !teamAServing);

    const pNames = (slotIdx) => {
      if (room && room.slots && room.slots[slotIdx]) return room.slots[slotIdx].name;
      if (matchState.players && matchState.players[slotIdx]) {
        const p = matchState.players[slotIdx];
        if (p.name) return p.name;
        if (p.character) return getChar(p.character).name;
      }
      return `P${slotIdx + 1}`;
    };

    const isDoubles = (matchState.mode || (room && room.mode)) !== 'singles';
    const teamAName = isDoubles ? `${pNames(0)} & ${pNames(2)}` : pNames(0);
    const teamBName = isDoubles ? `${pNames(1)} & ${pNames(3)}` : pNames(1);

    const phase = matchState.phase;
    const isToss = phase === 'serve_toss';
    const tossVal = matchState.serveGauge ?? matchState.serveToss ?? matchState.tossProgress ?? matchState.servePower ?? 0;
    setServeGauge(isToss, tossVal);

    const resolvedSlot = typeof mySlot === 'number' ? mySlot : 0;
    updatePowerHud(matchState, resolvedSlot);
    updateChargeHud(matchState, resolvedSlot);
    updateRallyPill(matchState);
    updateServeHint(matchState, resolvedSlot, serverSlot);

    if (phase === 'match_over') {
      const rawWinner = typeof sc.winnerTeam === 'number' ? sc.winnerTeam : sc.winner;
      const winnerTeam = typeof rawWinner === 'number'
        ? rawWinner
        : (sets[0] > sets[1] || (sets[0] === sets[1] && games[0] >= games[1]) ? 0 : 1);
      const winNames = winnerTeam === 0 ? teamAName : teamBName;
      showMatchOver({
        winnerTeam,
        winnerNames: winNames,
        scoreText: `Sets ${sets[0] || 0} - ${sets[1] || 0}  ·  Games ${games[0] || 0} - ${games[1] || 0}`,
        isHost: Boolean(room && room.hostId === currentPeerId) || !room,
      });
    } else {
      hideMatchOver();
    }
  }

  function updateChargeHud(matchState, mySlot) {
    const hud = $('charge-hud');
    if (!hud) return;
    const slot = (typeof mySlot === 'number' && mySlot >= 0 && mySlot < 4) ? mySlot : -1;
    const player = (slot >= 0 && matchState && Array.isArray(matchState.players)) ? matchState.players[slot] : null;
    const phase = matchState && matchState.phase;

    const charge = player ? Math.max(0, Math.min(1, Number(player.charge) || 0)) : 0;
    const holding = Boolean(player && player.holdingShot);
    if (!player || phase === 'match_over' || phase === 'serve_ready' || phase === 'serve_toss' || (!holding && charge <= 0.05) || charge <= 0.05) {
      hud.classList.add('hidden');
      hud.classList.remove('is-visible', 'is-high', 'is-max');
      return;
    }

    const pct = Math.round(charge * 100);
    const isMax = charge >= 0.94;
    const isHigh = !isMax && charge >= 0.55;

    hud.classList.remove('hidden');
    hud.classList.add('is-visible');
    hud.classList.toggle('is-high', isHigh);
    hud.classList.toggle('is-max', isMax);

    const fill = $('charge-hud-fill');
    if (fill) fill.style.width = `${Math.max(5, pct)}%`;
  }

  function updatePowerHud(matchState, mySlot) {
    const hud = $('power-hud');
    const slot = (typeof mySlot === 'number' && mySlot >= 0 && mySlot < 4) ? mySlot : 0;
    const player = matchState && Array.isArray(matchState.players) ? matchState.players[slot] : null;
    const hidePower = !matchState || !player || matchState.phase === 'match_over';

    if (hidePower) {
      if (hud) hud.classList.add('hidden');
      updateTouchPowerButton(null, null, 0);
      return;
    }

    const rawPower = player.power ?? player.powerGauge ?? player.meter ?? player.specialGauge ?? 0;
    const scale100 = (player.powerMax === 1 || matchState.powerMax === 1) ? Number(rawPower) * 100 : Number(rawPower);
    const pct = Math.max(0, Math.min(100, Math.round(Number.isFinite(scale100) ? scale100 : 0)));

    if (hud) {
      const charId = player.character || player.characterId || 'sniper';
      const ch = getChar(charId);
      const isReady = pct >= 100;
      const isDefense = !isReady && pct >= 50;

      hud.classList.remove('hidden');
      hud.classList.toggle('is-ready', isReady);
      hud.classList.toggle('is-defense', isDefense);

      const portraitEl = $('power-hud-portrait');
      const fillEl = $('power-hud-fill');
      const keyEl = $('power-hud-key');

      if (portraitEl) {
        const nextSrc = getPortraitSrc(ch);
        if (portraitEl.getAttribute('src') !== nextSrc) {
          portraitEl.setAttribute('src', nextSrc);
        }
        portraitEl.alt = ch.name;
      }
      if (fillEl) fillEl.style.width = `${pct}%`;
      if (keyEl) {
        if (isReady) {
          const padConnected = Boolean(global.MT_Input && typeof global.MT_Input.getPadInfo === 'function' && global.MT_Input.getPadInfo().connected);
          keyEl.textContent = padConnected ? 'R1' : 'L';
          keyEl.classList.remove('hidden');
        } else {
          keyEl.classList.add('hidden');
        }
      }
    }

    updateTouchPowerButton(matchState, player, pct);
  }

  function updateTouchPowerButton(matchState, player, pct) {
    const btn = $('touch-btn-flat');
    const pwrLbl = $('touch-flat-power');
    const mainLbl = $('touch-flat-main');
    const subLbl = $('touch-flat-sub');

    if (pwrLbl) pwrLbl.textContent = `⚡${pct}%`;

    if (!matchState || !player) {
      touchPowerMode = 'flat';
      if (btn) btn.classList.remove('is-power-ready', 'is-power-defense');
      if (mainLbl) mainLbl.textContent = '★';
      if (subLbl) subLbl.textContent = 'Smash';
      return;
    }

    const ball = matchState.ball;
    const spActive = Boolean(matchState.starPoint && matchState.starPoint.active && matchState.starPoint.team === player.team);
    const ballDist = ball ? Math.hypot(ball.x - player.x, ball.z - player.z) : 0;
    const inDefense = Boolean(
      matchState.phase === 'rally' &&
      ball &&
      ball.lastHitTeam !== player.team &&
      ball.bounces < 2 &&
      !spActive &&
      (ballDist >= 2.3 && ballDist <= 8.0)
    );

    let nextMode = 'flat';
    if (matchState.phase === 'rally' && pct >= 100) {
      nextMode = 'power';
    } else if (matchState.phase === 'rally' && pct >= 50 && inDefense) {
      nextMode = 'defense';
    }
    touchPowerMode = nextMode;

    if (btn) {
      btn.classList.toggle('is-power-ready', nextMode === 'power');
      btn.classList.toggle('is-power-defense', nextMode === 'defense');
    }
    if (mainLbl && subLbl) {
      if (nextMode === 'power') {
        mainLbl.textContent = '⚡';
        subLbl.textContent = 'PODER';
      } else if (nextMode === 'defense') {
        mainLbl.textContent = '🛡️';
        subLbl.textContent = 'DEFESA';
      } else {
        mainLbl.textContent = '★';
        subLbl.textContent = 'Smash';
      }
    }
  }

  function updateRallyPill(matchState) {
    const pill = $('rally-pill');
    const txt = $('rally-text');
    if (!pill || !txt) return;

    const count = Number(matchState?.rallyCount ?? matchState?.ball?.returnCount ?? 0) || 0;
    const show = Boolean(matchState && matchState.phase === 'rally' && count >= 3);

    if (!show) {
      pill.classList.add('hidden');
      pill.classList.remove('is-hot', 'is-pop');
      lastRallyShown = 0;
      return;
    }

    pill.classList.remove('hidden');
    pill.classList.toggle('is-hot', count >= 10);
    txt.textContent = `🔥 RALLY ×${count}`;

    if (count !== lastRallyShown) {
      lastRallyShown = count;
      pill.classList.remove('is-pop');
      void pill.offsetWidth;
      pill.classList.add('is-pop');
    }
  }

  function updateServeHint(matchState, mySlot, serverSlot) {
    const hint = $('serve-hint');
    if (!hint) return;
    const sc = matchState && matchState.score;
    const isFirstPoint = Boolean(
      sc &&
      (Number(sc.points?.[0]) || 0) === 0 &&
      (Number(sc.points?.[1]) || 0) === 0 &&
      (Number(sc.games?.[0]) || 0) === 0 &&
      (Number(sc.games?.[1]) || 0) === 0 &&
      (Number(sc.sets?.[0]) || 0) === 0 &&
      (Number(sc.sets?.[1]) || 0) === 0
    );
    const show = Boolean(
      matchState &&
      matchState.phase === 'serve_ready' &&
      isFirstPoint &&
      typeof mySlot === 'number' &&
      mySlot >= 0 &&
      serverSlot === mySlot
    );
    hint.classList.toggle('hidden', !show);
  }

  function setReplayMode(active) {
    const on = Boolean(active);
    $('replay-overlay')?.classList.toggle('hidden', !on);
    $('game-hud')?.classList.toggle('is-replay', on);
  }

  function resetMatchHud() {
    hideMatchOver();
    setServeGauge(false, 0);
    setReplayMode(false);
    $('power-hud')?.classList.add('hidden');
    $('charge-hud')?.classList.add('hidden');
    $('charge-hud')?.classList.remove('is-visible', 'is-high', 'is-max');
    $('rally-pill')?.classList.add('hidden');
    $('serve-hint')?.classList.add('hidden');
    $('callout-banner')?.classList.add('hidden');
    lastRallyShown = 0;
    updateTouchPowerButton(null, null, 0);
  }

  function setServeGauge(visible, progress) {
    const gauge = $('serve-gauge');
    if (!gauge) return;
    gauge.classList.toggle('hidden', !visible);
    if (!visible) return;
    const pct = Math.max(0, Math.min(100, Math.round((Number(progress) || 0) * 100)));
    const fill = $('serve-gauge-fill');
    const needle = $('serve-gauge-needle');
    const lbl = $('serve-gauge-label');
    if (fill) fill.style.width = `${pct}%`;
    if (needle) needle.style.left = `${pct}%`;
    if (lbl) {
      if (pct >= 72 && pct <= 92) lbl.textContent = '★ OURO!';
      else lbl.textContent = `${pct}%`;
    }
  }

  const MAJOR_CALL_RE = /^(GAME!|SET!|GAME,\s*SET\s*&\s*MATCH!|DEUCE!|TIEBREAK!|FAULT!|DOUBLE FAULT!)$/;

  function triggerCallout(text, subtext, variantOverride) {
    const banner = $('callout-banner');
    const main = $('callout-main');
    const sub = $('callout-sub');
    if (!banner || !main || !text) return;

    const upper = String(text).trim().toUpperCase();
    if (!MAJOR_CALL_RE.test(upper)) return;

    let variant = '';
    if (typeof variantOverride === 'string') {
      variant = variantOverride;
    }
    if (!variant) {
      if (upper.includes('FAULT')) variant = 'is-fault';
      else if (upper.includes('GAME') || upper.includes('SET') || upper.includes('MATCH') || upper.includes('TIEBREAK') || upper.includes('DEUCE')) variant = 'is-game';
    }

    banner.className = variant;
    main.textContent = upper;
    if (sub) {
      if (subtext) {
        sub.textContent = String(subtext);
        sub.classList.remove('hidden');
      } else {
        sub.classList.add('hidden');
      }
    }
    banner.classList.remove('hidden');
    banner.classList.remove('is-pop');
    void banner.offsetWidth;
    banner.classList.add('is-pop');

    if (calloutTimer) clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => {
      banner.classList.add('hidden');
    }, 950);
  }

  function showMatchOver({ winnerTeam, winnerNames, scoreText, isHost }) {
    const card = $('match-over-card');
    if (!card) return;
    const title = $('match-over-title');
    const winners = $('match-over-winners');
    const score = $('match-over-score');
    const btnAgain = $('btn-play-again');
    const guestNote = $('match-over-guest-note');

    if (title) title.textContent = winnerTeam === 0 ? 'VITÓRIA DO TIME A!' : 'VITÓRIA DO TIME B!';
    if (winners) winners.textContent = `🏆 ${winnerNames}`;
    if (score) score.textContent = scoreText;
    if (btnAgain) btnAgain.classList.toggle('hidden', !isHost);
    if (guestNote) guestNote.classList.toggle('hidden', Boolean(isHost));
    card.classList.remove('hidden');
  }

  function hideMatchOver() {
    const card = $('match-over-card');
    if (card) card.classList.add('hidden');
  }

  function renderRoom(room, myPeerId) {
    const prevCode = currentRoomCode;
    currentRoom = room;
    currentRoomCode = room ? room.code : null;
    currentPeerId = myPeerId;

    if (prevCode !== currentRoomCode) {
      lastRenderedChatId = 0;
      hudChatUnread = 0;
      updateChatUnreadBadge();
      const lobbyList = $('lobby-chat-list');
      if (lobbyList) {
        lobbyList.textContent = '';
        lobbyList.appendChild(el('div', 'chat-empty', 'Combine o mapa e os galos aqui antes do saque!'));
      }
      const hudList = $('chat-hud-list');
      if (hudList) hudList.textContent = '';
    }

    if (!room) {
      if ($('lobby-room-code')) $('lobby-room-code').textContent = '------';
      if ($('lobby-status-pill')) $('lobby-status-pill').textContent = 'Sem sala';
      return;
    }

    const amHost = room.hostId === myPeerId;
    const isPlaying = room.status === 'playing';
    const slots = Array.isArray(room.slots) ? room.slots : [];
    const myPeer = slots.find((p) => p && p.id === myPeerId) ||
      (room.spectators || []).find((p) => p && p.id === myPeerId) || null;
    const amSpectator = myPeer ? myPeer.slot === -1 : false;

    const computedUnready = slots
      .filter((p, idx) => idx > 0 && p && !p.isHost && p.ready !== true)
      .map((p) => p.name);
    const unreadyNames = Array.isArray(room.unreadyNames) ? room.unreadyNames : computedUnready;
    const allReady = room.allReady !== undefined ? Boolean(room.allReady) : (unreadyNames.length === 0);

    if ($('lobby-room-code')) $('lobby-room-code').textContent = room.code;
    const statusPill = $('lobby-status-pill');
    if (statusPill) {
      statusPill.textContent = isPlaying ? 'Em Quadra (Ao Vivo)' : (allReady ? 'Pronto para Sacar' : 'Aguardando Pronto');
      statusPill.classList.toggle('is-playing', isPlaying);
    }

    const chkSpec = $('chk-spectate');
    if (chkSpec) {
      chkSpec.checked = amSpectator;
      chkSpec.disabled = amHost;
    }

    const btnStart = $('btn-start-match');
    const btnReturn = $('btn-return-court');
    const btnReady = $('btn-guest-ready');
    const readyHint = $('start-ready-hint');

    if (btnStart) {
      const showStart = amHost && !isPlaying;
      btnStart.classList.toggle('hidden', !showStart);
      btnStart.disabled = !allReady;
    }

    if (btnReturn) {
      btnReturn.classList.toggle('hidden', !isPlaying);
      btnReturn.disabled = false;
    }

    if (btnReady) {
      const showReady = !amHost && !amSpectator && !isPlaying && Boolean(myPeer);
      if (myPeer) {
        btnReady.className = myPeer.ready ? 'btn btn-green' : 'btn btn-ready-pulse';
        btnReady.textContent = myPeer.ready ? '✓ Pronto!' : 'Marcar Pronto';
      }
      btnReady.classList.toggle('hidden', !showReady);
    }

    if (readyHint) {
      if (isPlaying) {
        readyHint.classList.add('hidden');
      } else if (amHost) {
        readyHint.classList.remove('hidden');
        if (allReady) {
          readyHint.className = 'start-ready-hint is-ready';
          readyHint.textContent = '✓ Todos prontos — bora pro racha!';
        } else {
          readyHint.className = 'start-ready-hint is-waiting';
          readyHint.textContent = `⏳ Aguardando Pronto: ${unreadyNames.join(', ')}`;
        }
      } else if (!amSpectator && myPeer) {
        readyHint.classList.remove('hidden');
        if (myPeer.ready) {
          readyHint.className = 'start-ready-hint is-ready';
          readyHint.textContent = '✓ Você está pronto — aguardando o Host iniciar!';
        } else {
          readyHint.className = 'start-ready-hint is-waiting';
          readyHint.textContent = '👆 Clique em "Marcar Pronto" para liberar o início!';
        }
      } else {
        readyHint.className = 'start-ready-hint';
        readyHint.textContent = '👀 Modo Espectador — aguardando o Host iniciar';
      }
    }

    renderSlots(room, myPeerId);
    renderCourtPicker(room);

    document.querySelectorAll('#mode-grid [data-mode]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.mode === room.mode);
      btn.disabled = !amHost;
    });

    document.querySelectorAll('#preset-grid [data-preset]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.preset === (room.preset || 'short'));
      btn.disabled = !amHost;
    });

    document.querySelectorAll('#difficulty-grid [data-difficulty]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.difficulty === (room.difficulty || 'normal'));
      btn.disabled = !amHost;
    });

    const chkPublic = $('chk-room-public');
    if (chkPublic) {
      chkPublic.checked = Boolean(room.isPublic);
      chkPublic.disabled = !amHost;
    }

    const inpRoomName = $('inp-room-name');
    if (inpRoomName) {
      if (document.activeElement !== inpRoomName) {
        inpRoomName.value = room.name || '';
      }
      inpRoomName.disabled = !amHost;
    }

    const hostActions = $('host-actions-section');
    if (hostActions) hostActions.classList.toggle('hidden', !amHost);

    if (Array.isArray(room.chat) && room.chat.length > 0) {
      const unseen = room.chat.filter((m) => m.id > lastRenderedChatId);
      for (const m of unseen) {
        appendChat(m, true);
      }
    }

    renderGameHudPlayers(room, myPeerId);
    const hudCode = $('hud-room-code');
    if (hudCode) hudCode.textContent = room.code;

    const hudLat = $('hud-latency');
    const hudDot = $('hud-rtc-dot');
    if (hudLat && hudDot) {
      const ping = myPeer && typeof myPeer.rttMs === 'number' ? myPeer.rttMs : null;
      const otherHumans = slots.some((p) => p && p.id !== myPeerId) || (room.spectators && room.spectators.length > 0);
      hudDot.className = otherHumans ? 'rtc-dot' : 'rtc-dot relay';
      hudLat.textContent = !otherHumans ? 'SOLO' : (ping !== null ? `${ping} ms` : 'WS');
    }
  }

  function createChatLine(msg) {
    const ch = getChar(msg.character);
    const line = el('div', 'chat-row');
    line.appendChild(createAvatar(msg.character, true));
    const author = el('span', 'chat-author', `${msg.name}:`);
    author.style.color = ch.color || 'var(--gold)';
    line.appendChild(author);
    line.appendChild(el('span', null, msg.text));
    return line;
  }

  function appendChat(msg, silentUnread) {
    if (!msg) return;
    if (typeof msg.id === 'number') {
      if (msg.id <= lastRenderedChatId) return;
      lastRenderedChatId = msg.id;
    }

    const lobbyList = $('lobby-chat-list');
    if (lobbyList) {
      const empty = lobbyList.querySelector('.chat-empty');
      if (empty) empty.remove();
      lobbyList.appendChild(createChatLine(msg));
      while (lobbyList.children.length > 60) {
        lobbyList.removeChild(lobbyList.firstChild);
      }
      lobbyList.scrollTop = lobbyList.scrollHeight;
    }

    const hudList = $('chat-hud-list');
    if (hudList) {
      const hudLine = el('div', 'hud-chat-line');
      hudLine.appendChild(createAvatar(msg.character, true));
      hudLine.appendChild(el('strong', null, `${msg.name}:`));
      hudLine.appendChild(el('span', null, msg.text));
      hudList.appendChild(hudLine);
      while (hudList.children.length > 25) {
        hudList.removeChild(hudList.firstChild);
      }
      hudList.scrollTop = hudList.scrollHeight;

      if (!hudChatOpen) {
        setTimeout(() => {
          if (!hudChatOpen && hudLine.parentNode === hudList) {
            hudLine.style.opacity = '0.42';
          }
        }, 7000);
      }
    }

    const gameHud = $('game-hud');
    if (!silentUnread && !hudChatOpen && gameHud && !gameHud.classList.contains('hidden')) {
      hudChatUnread += 1;
      updateChatUnreadBadge();
    }
  }

  function updateChatUnreadBadge() {
    const dot = $('hud-chat-unread');
    if (!dot) return;
    if (hudChatUnread <= 0) {
      dot.classList.add('hidden');
      dot.textContent = '0';
    } else {
      dot.classList.remove('hidden');
      dot.textContent = hudChatUnread > 9 ? '9+' : String(hudChatUnread);
    }
  }

  function openHudChat() {
    const hud = $('chat-hud');
    const inp = $('chat-hud-input');
    if (!hud) return;
    hudChatOpen = true;
    hudChatUnread = 0;
    updateChatUnreadBadge();
    hud.classList.add('is-open');
    hud.querySelectorAll('.hud-chat-line').forEach((n) => {
      n.style.opacity = '1';
    });
    if (inp) {
      setTimeout(() => inp.focus(), 10);
    }
  }

  function closeHudChat() {
    const hud = $('chat-hud');
    const inp = $('chat-hud-input');
    if (!hud) return;
    hudChatOpen = false;
    hud.classList.remove('is-open');
    if (inp && document.activeElement === inp) inp.blur();
  }

  function toggleHudChat() {
    if (hudChatOpen) closeHudChat();
    else openHudChat();
  }

  function renderLobbies(lobbies) {
    const tbody = $('lobbies-tbody');
    if (!tbody) return;
    tbody.textContent = '';

    if (!Array.isArray(lobbies) || lobbies.length === 0) {
      const tr = el('tr');
      const td = el('td', null, 'Nenhuma sala pública aberta no momento. Crie uma ou marque "Sala Pública"!');
      td.colSpan = 6;
      td.style.textAlign = 'center';
      td.style.color = 'var(--muted)';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const lob of lobbies) {
      const tr = el('tr');
      const nameTd = el('td');
      nameTd.appendChild(el('strong', null, lob.name));
      const cObj = getCourt(lob.court);
      nameTd.appendChild(el('div', 'tabular', `Código: ${lob.code} · ${cObj.fullName || cObj.name}`));
      tr.appendChild(nameTd);

      tr.appendChild(el('td', null, lob.hostName || 'Host'));
      tr.appendChild(el('td', null, `${MODE_LABELS[lob.mode] || lob.mode} · ${PRESET_LABELS[lob.preset] || ''}`));
      tr.appendChild(el('td', null, lob.status === 'playing' ? 'Em Quadra' : 'No Lobby'));
      tr.appendChild(el('td', 'tabular', `${lob.playersCount}/${lob.maxPlayers || 4}`));

      const actTd = el('td');
      const isFull = lob.playersCount >= (lob.maxPlayers || 4);
      const btnJoin = el('button', isFull ? 'btn btn-stone btn-sm' : 'btn btn-gold btn-sm', isFull ? 'Assistir' : 'Entrar');
      btnJoin.type = 'button';
      btnJoin.addEventListener('click', () => {
        closeAllDialogs();
        if (handlers.onJoinRoom) handlers.onJoinRoom(lob.code, { spectate: isFull });
      });
      actTd.appendChild(btnJoin);
      tr.appendChild(actTd);

      tbody.appendChild(tr);
    }
  }

  function updatePadInfo(info) {
    if (!info) return;
    const banner = $('pad-status-banner');
    const pill = $('pad-status-pill');
    const devName = $('pad-device-name');
    const lobbySummary = $('lobby-pad-summary');
    const selPreset = $('sel-pad-preset');
    const rngSens = $('rng-sensitivity');
    const lblSens = $('lbl-sensitivity');
    const rngDz = $('rng-deadzone');
    const lblDz = $('lbl-deadzone');
    const chkRumble = $('chk-rumble');
    const dzRing = $('pad-deadzone-ring');

    if (banner) banner.classList.toggle('is-connected', Boolean(info.connected));
    if (pill) {
      if (!info.connected) pill.textContent = 'Nenhum controle';
      else pill.textContent = info.isDualSense ? 'DualSense / PS5 OK' : (info.isPS4 ? 'DualShock 4 / PS4 OK' : 'Gamepad Conectado');
    }
    if (devName) {
      devName.textContent = info.connected
        ? (info.name || 'Controle USB/Bluetooth')
        : 'Conecte um DualShock 4 via USB/Bluetooth e aperte qualquer botão';
    }
    if (lobbySummary) {
      if (!info.connected) lobbySummary.textContent = 'Teclado / Touch pronto';
      else lobbySummary.textContent = info.isPS4 ? '🎮 DualShock 4 Pronto' : '🎮 Gamepad Pronto';
    }
    if (selPreset && info.preset) selPreset.value = info.preset;
    if (rngSens && typeof info.sensitivity === 'number') {
      rngSens.value = String(info.sensitivity);
      if (lblSens) lblSens.textContent = `${info.sensitivity}%`;
    }
    if (rngDz && typeof info.deadzone === 'number') {
      rngDz.value = String(info.deadzone);
      if (lblDz) lblDz.textContent = info.deadzone.toFixed(2);
      if (dzRing) {
        const px = Math.round(info.deadzone * 100);
        dzRing.style.width = `${px}px`;
        dzRing.style.height = `${px}px`;
      }
    }
    if (chkRumble && typeof info.rumbleEnabled === 'boolean') {
      chkRumble.checked = info.rumbleEnabled;
    }
  }

  function decodeMaskToLabels(mask) {
    const BTN = getCodecBtnBits();
    const out = [];
    if (mask & BTN.A) out.push('A (Topspin)');
    if (mask & BTN.B) out.push('B (Slice)');
    if (mask & BTN.R) out.push('⚡ Poder (R)');
    if (mask & BTN.L) out.push('Drop (L)');
    if (mask & BTN.Z) out.push('Z (Mergulho)');
    if (mask & BTN.CUP) out.push('Lob');
    if (mask & BTN.CDOWN) out.push('Drop');
    if (mask & BTN.START) out.push('Start');
    return out;
  }

  function updateLiveDiagnostic(diag) {
    if (!diag) return;
    const dot = $('pad-stick-dot');
    const coords = $('pad-live-coords');
    const btnsHost = $('pad-live-buttons');

    let nx = Number(diag.stickX ?? diag.x ?? 0);
    let ny = Number(diag.stickY ?? diag.y ?? 0);
    if (Math.abs(nx) > 1.5 || Math.abs(ny) > 1.5) {
      nx = nx / 32767;
      ny = ny / 32767;
    }
    nx = Math.max(-1, Math.min(1, nx));
    ny = Math.max(-1, Math.min(1, ny));

    if (dot) {
      const px = Math.round(nx * 44);
      const py = Math.round(ny * 44);
      dot.style.transform = `translate(${px}px, ${py}px)`;
      const active = Math.hypot(nx, ny) > 0.15;
      dot.style.background = active ? 'var(--lime)' : 'var(--gold)';
    }

    if (coords) {
      coords.textContent = `X: ${Math.round(nx * 100)}% · Y: ${Math.round(ny * 100)}%`;
    }

    if (btnsHost) {
      btnsHost.textContent = '';
      let pressed = Array.isArray(diag.pressedLabels) && diag.pressedLabels.length > 0
        ? diag.pressedLabels
        : (Array.isArray(diag.pressedButtons) ? diag.pressedButtons : []);
      if (pressed.length === 0 && diag.buttonsMask) {
        pressed = decodeMaskToLabels(diag.buttonsMask);
      }
      if (pressed.length === 0) {
        btnsHost.appendChild(el('span', 'keycap', 'Aguardando entrada...'));
      } else {
        for (const item of pressed) {
          const label = typeof item === 'number' ? formatPadBtnLabel(item) : String(item);
          btnsHost.appendChild(el('span', 'keycap keycap-ps4', label));
        }
      }
    }
  }

  function renderBindingsTable(bindings) {
    const tbody = $('remap-tbody');
    if (!tbody) return;
    tbody.textContent = '';

    const actions = (global.MT_InputCodec && Array.isArray(global.MT_InputCodec.ACTION_LIST))
      ? global.MT_InputCodec.ACTION_LIST
      : FALLBACK_ACTIONS;
    const keysMap = (bindings && bindings.keys) || {};
    const padMap = (bindings && bindings.padButtons) || {};

    for (const act of actions) {
      const tr = el('tr');

      const tdAct = el('td');
      tdAct.appendChild(el('div', 'remap-action-name', act.label || act.id));
      const hintParts = [];
      if (act.hint) hintParts.push(act.hint);
      if (hintParts.length > 0) {
        tdAct.appendChild(el('div', 'remap-action-hint', hintParts.join(' · ')));
      }
      tr.appendChild(tdAct);

      const tdKey = el('td');
      const keyWrap = el('div', 'binding-chips');
      const keyList = Array.isArray(keysMap[act.id])
        ? keysMap[act.id]
        : (keysMap[act.id] ? [keysMap[act.id]] : []);

      for (const code of keyList) {
        const chip = el('span', 'keycap');
        chip.appendChild(el('span', null, formatKeyLabel(code)));
        const rm = el('button', 'keycap-remove', '×');
        rm.type = 'button';
        rm.title = 'Remover tecla';
        rm.addEventListener('click', () => {
          if (handlers.onRemoveKeyBinding) handlers.onRemoveKeyBinding(act.id, code);
        });
        chip.appendChild(rm);
        keyWrap.appendChild(chip);
      }

      const isCapturingKey = activeCapture && activeCapture.kind === 'key' && activeCapture.actionId === act.id;
      const btnAddKey = el('button', isCapturingKey ? 'keycap-add capturing' : 'keycap-add', isCapturingKey ? 'Pressione...' : '+ Tecla');
      btnAddKey.type = 'button';
      btnAddKey.addEventListener('click', () => {
        if (isCapturingKey) {
          activeCapture = null;
          if (handlers.onCancelCapture) handlers.onCancelCapture();
          renderBindingsTable(bindings);
        } else {
          activeCapture = { kind: 'key', actionId: act.id };
          renderBindingsTable(bindings);
          if (handlers.onStartCaptureKey) {
            handlers.onStartCaptureKey(act.id, () => {
              activeCapture = null;
            });
          }
        }
      });
      keyWrap.appendChild(btnAddKey);
      tdKey.appendChild(keyWrap);
      tr.appendChild(tdKey);

      const tdPad = el('td');
      const padWrap = el('div', 'binding-chips');
      const padList = Array.isArray(padMap[act.id])
        ? padMap[act.id]
        : (typeof padMap[act.id] === 'number' ? [padMap[act.id]] : []);

      for (const btnIdx of padList) {
        const chip = el('span', 'keycap keycap-ps4');
        chip.appendChild(el('span', null, formatPadBtnLabel(btnIdx)));
        const rm = el('button', 'keycap-remove', '×');
        rm.type = 'button';
        rm.title = 'Remover botão';
        rm.addEventListener('click', () => {
          if (handlers.onRemovePadBinding) handlers.onRemovePadBinding(act.id, btnIdx);
        });
        chip.appendChild(rm);
        padWrap.appendChild(chip);
      }

      const isCapturingPad = activeCapture && activeCapture.kind === 'pad' && activeCapture.actionId === act.id;
      const btnAddPad = el('button', isCapturingPad ? 'keycap-add capturing' : 'keycap-add', isCapturingPad ? 'Pressione...' : '+ Botão');
      btnAddPad.type = 'button';
      btnAddPad.addEventListener('click', () => {
        if (isCapturingPad) {
          activeCapture = null;
          if (handlers.onCancelCapture) handlers.onCancelCapture();
          renderBindingsTable(bindings);
        } else {
          activeCapture = { kind: 'pad', actionId: act.id };
          renderBindingsTable(bindings);
          if (handlers.onStartCapturePad) {
            handlers.onStartCapturePad(act.id, () => {
              activeCapture = null;
            });
          }
        }
      });
      padWrap.appendChild(btnAddPad);
      tdPad.appendChild(padWrap);
      tr.appendChild(tdPad);

      tbody.appendChild(tr);
    }
  }

  function openDialog(id) {
    closeAllDialogs();
    const dlg = $(id);
    if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
      dlg.showModal();
    }
    if (id === 'dialog-lobbies' && handlers.onRefreshLobbies) {
      handlers.onRefreshLobbies();
    }
  }

  function closeAllDialogs() {
    if (activeCapture) {
      activeCapture = null;
      if (handlers.onCancelCapture) handlers.onCancelCapture();
    }
    document.querySelectorAll('dialog.mt-dialog').forEach((dlg) => {
      if (dlg.open) dlg.close();
    });
    closeHudChat();
  }

  function isAnyModalOrChatOpen() {
    if (hudChatOpen) return true;
    const dialogs = document.querySelectorAll('dialog.mt-dialog');
    for (const dlg of dialogs) {
      if (dlg.open) return true;
    }
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) {
      return true;
    }
    return false;
  }

  function setupTouchControls(onTouchState) {
    const base = $('touch-stick-base');
    const knob = $('touch-stick-knob');
    const stickZone = (base && base.closest('.touch-left-zone')) || base;

    if (base && knob && stickZone) {
      let stickPointerId = null;

      const getMaxRadius = () => {
        const w = base.clientWidth || 122;
        return Math.max(30, Math.round(w * 0.36));
      };

      const updateFromPoint = (clientX, clientY) => {
        const rect = base.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = getMaxRadius();
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        if (onTouchState) {
          onTouchState({
            stickX: Math.round((dx / maxR) * 32767),
            stickY: Math.round((dy / maxR) * 32767),
          });
        }
      };

      const resetStick = (e) => {
        if (stickPointerId === null) return;
        if (e && e.pointerId !== undefined && e.pointerId !== stickPointerId) return;
        stickPointerId = null;
        base.classList.remove('is-dragging');
        knob.style.transform = 'translate(-50%, -50%)';
        if (onTouchState) onTouchState({ stickX: 0, stickY: 0 });
      };

      stickZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (stickPointerId !== null) return;
        stickPointerId = e.pointerId;
        base.classList.add('is-dragging');
        try { stickZone.setPointerCapture(e.pointerId); } catch (_) {}
        updateFromPoint(e.clientX, e.clientY);
      });
      stickZone.addEventListener('pointermove', (e) => {
        if (stickPointerId === e.pointerId) {
          e.preventDefault();
          updateFromPoint(e.clientX, e.clientY);
        }
      });
      stickZone.addEventListener('pointerup', resetStick);
      stickZone.addEventListener('pointercancel', resetStick);
      stickZone.addEventListener('lostpointercapture', resetStick);
    }

    const activeBtnPointers = new Map();

    const syncButtonsMask = () => {
      let mask = 0;
      for (const entry of activeBtnPointers.values()) {
        mask |= entry.mask;
      }
      if (onTouchState) {
        onTouchState({ buttons: mask & 0xffff });
      }
    };

    const releasePointer = (pointerId) => {
      const entry = activeBtnPointers.get(pointerId);
      if (!entry) return;
      activeBtnPointers.delete(pointerId);
      const stillHeld = Array.from(activeBtnPointers.values()).some((v) => v.btn === entry.btn);
      if (!stillHeld) entry.btn.classList.remove('is-pressed');
      syncButtonsMask();
    };

    document.querySelectorAll('[data-touch-btn]').forEach((btn) => {
      const action = btn.dataset.touchBtn;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        const mask = resolveTouchActionMask(action);
        activeBtnPointers.set(e.pointerId, { btn, action, mask });
        btn.classList.add('is-pressed');
        syncButtonsMask();
      });
      const onRelease = (e) => {
        e.preventDefault();
        releasePointer(e.pointerId);
      };
      btn.addEventListener('pointerup', onRelease);
      btn.addEventListener('pointercancel', onRelease);
      btn.addEventListener('lostpointercapture', onRelease);
    });

    const clearAllTouch = () => {
      if (activeBtnPointers.size > 0) {
        for (const entry of activeBtnPointers.values()) {
          entry.btn.classList.remove('is-pressed');
        }
        activeBtnPointers.clear();
      }
      if (base) base.classList.remove('is-dragging');
      if (knob) knob.style.transform = 'translate(-50%, -50%)';
      if (onTouchState) onTouchState({ clear: true });
    };

    global.addEventListener('blur', clearAllTouch);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearAllTouch();
    });
  }

  function bindStaticEvents() {
    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dlg = $(btn.dataset.closeDialog);
        if (dlg && dlg.open) dlg.close();
      });
    });

    document.querySelectorAll('dialog.mt-dialog').forEach((dlg) => {
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
      });
      dlg.addEventListener('close', () => {
        if (activeCapture) {
          activeCapture = null;
          if (handlers.onCancelCapture) handlers.onCancelCapture();
        }
      });
    });

    $('chk-spectate')?.addEventListener('change', (e) => {
      if (handlers.onToggleSpectate) handlers.onToggleSpectate(e.target.checked);
    });

    $('btn-start-match')?.addEventListener('click', () => {
      if (handlers.onStartMatch) handlers.onStartMatch();
    });

    $('btn-return-court')?.addEventListener('click', () => {
      if (handlers.onReturnToCourt) handlers.onReturnToCourt();
    });

    $('btn-guest-ready')?.addEventListener('click', () => {
      if (handlers.onToggleReady) handlers.onToggleReady();
    });

    $('btn-open-lobbies')?.addEventListener('click', () => openDialog('dialog-lobbies'));
    $('btn-copy-invite')?.addEventListener('click', () => {
      if (handlers.onCopyInvite) handlers.onCopyInvite();
    });

    $('btn-edit-profile')?.addEventListener('click', () => openDialog('dialog-settings'));

    let nameTimer = null;
    $('inp-player-name')?.addEventListener('input', (e) => {
      const val = e.target.value;
      currentProfile.name = val;
      if (nameTimer) clearTimeout(nameTimer);
      nameTimer = setTimeout(() => {
        if (handlers.onUpdateProfile) handlers.onUpdateProfile({ name: val });
      }, 280);
    });

    $('lobby-chat-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('lobby-chat-input');
      if (!inp) return;
      const text = inp.value.trim();
      if (!text) return;
      inp.value = '';
      if (handlers.onSendChat) handlers.onSendChat(text);
    });

    $('chat-hud-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('chat-hud-input');
      if (!inp) return;
      const text = inp.value.trim();
      if (text && handlers.onSendChat) handlers.onSendChat(text);
      inp.value = '';
      closeHudChat();
    });

    document.querySelectorAll('#mode-grid [data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (handlers.onUpdateSettings) handlers.onUpdateSettings({ mode: btn.dataset.mode });
      });
    });

    document.querySelectorAll('#preset-grid [data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (handlers.onUpdateSettings) handlers.onUpdateSettings({ preset: btn.dataset.preset });
      });
    });

    document.querySelectorAll('#difficulty-grid [data-difficulty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (handlers.onUpdateSettings) handlers.onUpdateSettings({ difficulty: btn.dataset.difficulty });
      });
    });

    $('chk-room-public')?.addEventListener('change', (e) => {
      if (handlers.onUpdateSettings) handlers.onUpdateSettings({ isPublic: e.target.checked });
    });

    let roomNameTimer = null;
    $('inp-room-name')?.addEventListener('input', (e) => {
      const val = e.target.value;
      if (roomNameTimer) clearTimeout(roomNameTimer);
      roomNameTimer = setTimeout(() => {
        if (handlers.onUpdateSettings) handlers.onUpdateSettings({ roomName: val });
      }, 350);
    });

    $('btn-lobby-controls')?.addEventListener('click', () => openDialog('dialog-controls'));
    $('btn-footer-controls')?.addEventListener('click', () => openDialog('dialog-controls'));
    $('btn-footer-settings')?.addEventListener('click', () => openDialog('dialog-settings'));
    $('btn-footer-lobbies')?.addEventListener('click', () => openDialog('dialog-lobbies'));
    $('btn-credits')?.addEventListener('click', () => openDialog('modal-credits'));
    $('btn-new-room')?.addEventListener('click', () => {
      if (handlers.onCreateRoom) handlers.onCreateRoom();
    });

    $('btn-hud-lobby')?.addEventListener('click', () => {
      if (handlers.onLeaveToLobby) handlers.onLeaveToLobby();
    });
    $('btn-hud-camera')?.addEventListener('click', () => {
      if (handlers.onToggleCameraFlip) handlers.onToggleCameraFlip();
    });
    $('btn-hud-settings')?.addEventListener('click', () => openDialog('dialog-settings'));
    $('btn-hud-controls')?.addEventListener('click', () => openDialog('dialog-controls'));
    $('btn-hud-chat')?.addEventListener('click', () => toggleHudChat());
    $('btn-hud-lobbies')?.addEventListener('click', () => openDialog('dialog-lobbies'));
    $('btn-hud-fullscreen')?.addEventListener('click', () => {
      if (handlers.onToggleFullscreen) handlers.onToggleFullscreen();
    });
    $('btn-settings-fullscreen')?.addEventListener('click', () => {
      if (handlers.onToggleFullscreen) handlers.onToggleFullscreen();
    });

    $('chk-touch-controls')?.addEventListener('change', (e) => {
      if (handlers.onToggleTouchControls) handlers.onToggleTouchControls(e.target.checked);
    });

    const handleCameraSwitch = (checked) => {
      if (handlers.onSetCameraFlip) handlers.onSetCameraFlip(checked);
    };
    $('chk-camera-flip')?.addEventListener('change', (e) => handleCameraSwitch(e.target.checked));
    $('chk-lobby-camera-flip')?.addEventListener('change', (e) => handleCameraSwitch(e.target.checked));

    $('btn-play-again')?.addEventListener('click', () => {
      hideMatchOver();
      if (handlers.onHostAction) handlers.onHostAction('reset');
    });
    $('btn-matchover-lobby')?.addEventListener('click', () => {
      hideMatchOver();
      if (handlers.onLeaveToLobby) handlers.onLeaveToLobby();
    });

    $('sel-pad-preset')?.addEventListener('change', (e) => {
      if (handlers.onControlChange) handlers.onControlChange('preset', e.target.value);
    });
    $('rng-sensitivity')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      $('lbl-sensitivity').textContent = `${val}%`;
      if (handlers.onControlChange) handlers.onControlChange('sensitivity', val);
    });
    $('rng-deadzone')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      $('lbl-deadzone').textContent = val.toFixed(2);
      const dzRing = $('pad-deadzone-ring');
      if (dzRing) {
        const px = Math.round(val * 100);
        dzRing.style.width = `${px}px`;
        dzRing.style.height = `${px}px`;
      }
      if (handlers.onControlChange) handlers.onControlChange('deadzone', val);
    });
    $('chk-rumble')?.addEventListener('change', (e) => {
      if (handlers.onControlChange) handlers.onControlChange('rumble', e.target.checked);
    });
    $('btn-test-rumble')?.addEventListener('click', () => {
      if (handlers.onControlChange) handlers.onControlChange('testRumble', true);
    });
    $('btn-reset-controls')?.addEventListener('click', () => {
      if (activeCapture) {
        activeCapture = null;
        if (handlers.onCancelCapture) handlers.onCancelCapture();
      }
      if (handlers.onControlChange) handlers.onControlChange('reset', true);
    });

    $('rng-volume')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      $('lbl-volume').textContent = `${val}%`;
      if (handlers.onHostAction) handlers.onHostAction('volume', val);
    });

    $('btn-host-reset')?.addEventListener('click', () => {
      closeAllDialogs();
      if (handlers.onHostAction) handlers.onHostAction('reset');
    });
    $('btn-host-end')?.addEventListener('click', () => {
      closeAllDialogs();
      if (handlers.onHostAction) handlers.onHostAction('end');
    });

    $('join-code-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('inp-join-code');
      const code = inp ? inp.value.trim().toUpperCase() : '';
      if (!code) return;
      closeAllDialogs();
      if (handlers.onJoinRoom) handlers.onJoinRoom(code, {});
    });
    $('btn-refresh-lobbies')?.addEventListener('click', () => {
      if (handlers.onRefreshLobbies) handlers.onRefreshLobbies();
    });
    $('btn-lobbies-new-room')?.addEventListener('click', () => {
      closeAllDialogs();
      if (handlers.onCreateRoom) handlers.onCreateRoom();
    });
  }

  global.MT_UI = {
    init(userHandlers) {
      handlers = userHandlers || {};
      bindStaticEvents();
      renderCharacterPicker();
      renderCourtPicker(null);
    },
    setCharacters,
    setCourts,
    setRomInfo() {},
    setConnectionStatus,
    setProfileForm,
    setSettingsValues,
    setForceTouch,
    setCameraFlipUi,
    renderRoom,
    updateScoreboard,
    updateChargeHud,
    updatePowerHud,
    updateRallyPill,
    updateServeHint,
    setReplayMode,
    resetMatchHud,
    getCharPowerInfo,
    triggerCallout,
    setServeGauge,
    showMatchOver,
    hideMatchOver,
    appendChat,
    showLobby,
    showStageMode,
    showLoading,
    showAudioBanner,
    showToast,
    renderLobbies,
    updatePadInfo,
    updateLiveDiagnostic,
    renderBindingsTable,
    pulseSlotLed,
    openDialog,
    closeAllDialogs,
    isAnyModalOrChatOpen,
    openHudChat,
    closeHudChat,
    toggleHudChat,
    setupTouchControls,
  };
})(window);
