(function (root) {
  'use strict';

  var Codec = (typeof root !== 'undefined' && root.MT_InputCodec)
    ? root.MT_InputCodec
    : (typeof require === 'function' ? require('./input-codec') : null);

  var BTN = Codec ? Codec.BTN : {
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

  var ACTION_LIST = Codec ? Codec.ACTION_LIST : [];

  var ACTION_BITS = Object.create(null);
  for (var i = 0; i < ACTION_LIST.length; i++) {
    ACTION_BITS[ACTION_LIST[i].id] = ACTION_LIST[i].bit || 0;
  }

  var STORAGE_KEYS_KEY = 'tbrb-keys-v2';
  var STORAGE_PADS_KEY = 'tbrb-pads-v1';

  var PS4_REGEX = /054c|dualshock|wireless controller|ps4|09cc|05c4|0ba0/i;
  var DUALSENSE_REGEX = /0ce6|dualsense|ps5/i;
  var XBOX_REGEX = /xbox|xinput|045e/i;
  var SWITCH_REGEX = /057e|pro controller|switch|nintendo/i;

  var NOISE_FLOOR = 0.04;
  var DEFAULT_DEADZONE = 0.12;
  var DEFAULT_SENSITIVITY = 100;
  var DIGITAL_THRESHOLD = 0.52;
  var AXIS_CAPTURE_THRESHOLD = 0.65;
  var SMASH_RUMBLE_COOLDOWN_MS = 180;

  var DEFAULT_KEYS = {
    STICK_UP: ['KeyW', 'ArrowUp'],
    STICK_DOWN: ['KeyS', 'ArrowDown'],
    STICK_LEFT: ['KeyA', 'ArrowLeft'],
    STICK_RIGHT: ['KeyD', 'ArrowRight'],
    A: ['KeyH', 'Space', 'KeyZ'],
    B: ['KeyJ', 'KeyX'],
    FLAT_SMASH: ['KeyK', 'KeyC'],
    START: ['Enter'],
    Z: ['ShiftLeft', 'ShiftRight'],
    R: ['KeyL', 'KeyE'],
    L: ['KeyP'],
    CUP: ['KeyU', 'KeyI', 'Numpad8'],
    CDOWN: ['KeyO', 'KeyQ', 'Numpad2'],
    CLEFT: ['Numpad4'],
    CRIGHT: ['Numpad6'],
    DUP: ['Digit1'],
    DDOWN: ['Digit2'],
    DLEFT: ['Digit3'],
    DRIGHT: ['Digit4'],
  };

  // Virtual axis button encoding: 100 + 2*axis (negative), 101 + 2*axis (positive)
  // Axis 2 (Right Stick X): 104 = Left, 105 = Right
  // Axis 3 (Right Stick Y): 106 = Up, 107 = Down
  var PRESET_MT64_PRO = {
    STICK_UP: [],
    STICK_DOWN: [],
    STICK_LEFT: [],
    STICK_RIGHT: [],
    A: [0],
    B: [2],
    FLAT_SMASH: [1],
    START: [9],
    Z: [6, 7],
    R: [5],
    L: [4],
    CUP: [3, 106],
    CDOWN: [107],
    CLEFT: [104],
    CRIGHT: [105],
    DUP: [12],
    DDOWN: [13],
    DLEFT: [14],
    DRIGHT: [15],
  };

  var PRESET_N64_CLASSIC = {
    STICK_UP: [],
    STICK_DOWN: [],
    STICK_LEFT: [],
    STICK_RIGHT: [],
    A: [0],
    B: [2],
    FLAT_SMASH: [],
    START: [9],
    Z: [6, 7],
    R: [5],
    L: [4],
    CUP: [3, 106],
    CDOWN: [1, 107],
    CLEFT: [104],
    CRIGHT: [105],
    DUP: [12],
    DDOWN: [13],
    DLEFT: [14],
    DRIGHT: [15],
  };

  var PRESETS = {
    'mt64-pro': PRESET_MT64_PRO,
    'n64-classic': PRESET_N64_CLASSIC,
  };

  var PS_BUTTON_LABELS = {
    0: '✕',
    1: '○',
    2: '□',
    3: '△',
    4: 'L1',
    5: 'R1',
    6: 'L2',
    7: 'R2',
    8: 'Share',
    9: 'Options',
    10: 'L3',
    11: 'R3',
    12: 'D-Up',
    13: 'D-Down',
    14: 'D-Left',
    15: 'D-Right',
    16: 'PS',
    17: 'Touchpad',
  };

  var XBOX_BUTTON_LABELS = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'Back',
    9: 'Start',
    10: 'LS',
    11: 'RS',
    12: 'D-Up',
    13: 'D-Down',
    14: 'D-Left',
    15: 'D-Right',
    16: 'Guide',
  };

  var SWITCH_BUTTON_LABELS = {
    0: 'B',
    1: 'A',
    2: 'Y',
    3: 'X',
    4: 'L',
    5: 'R',
    6: 'ZL',
    7: 'ZR',
    8: '−',
    9: '+',
    10: 'LS',
    11: 'RS',
    12: 'D-Up',
    13: 'D-Down',
    14: 'D-Left',
    15: 'D-Right',
    16: 'Home',
    17: 'Capture',
  };

  function cloneMap(src) {
    var out = {};
    var keys = Object.keys(src);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      out[k] = Array.isArray(src[k]) ? src[k].slice() : [];
    }
    return out;
  }

  function mergeBindings(base, saved) {
    var out = cloneMap(base);
    if (!saved || typeof saved !== 'object') return out;
    var keys = Object.keys(out);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (Array.isArray(saved[k])) {
        out[k] = saved[k].slice();
      }
    }
    return out;
  }

  function safeStorageGet(key) {
    try {
      if (typeof localStorage === 'undefined') return null;
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {
      // Ignore quota / private mode storage errors
    }
  }

  function clamp(val, min, max) {
    var n = Number(val);
    if (!Number.isFinite(n)) return min;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function neutral() {
    return Codec ? Codec.neutralState() : { buttons: 0, stickX: 0, stickY: 0 };
  }

  function detectPadKind(pad) {
    if (!pad || !pad.id) {
      return { isPS4: false, isDualSense: false, isXbox: false, isSwitch: false, kind: 'generic' };
    }
    var id = String(pad.id);
    var isDualSense = DUALSENSE_REGEX.test(id);
    var isPS4 = !isDualSense && PS4_REGEX.test(id);
    var isXbox = !isPS4 && !isDualSense && XBOX_REGEX.test(id);
    var isSwitch = !isPS4 && !isDualSense && !isXbox && SWITCH_REGEX.test(id);
    var kind = isDualSense ? 'dualsense' : isPS4 ? 'ps4' : isXbox ? 'xbox' : isSwitch ? 'switch' : 'generic';
    return { isPS4: isPS4, isDualSense: isDualSense, isXbox: isXbox, isSwitch: isSwitch, kind: kind };
  }

  function getPadButtonLabel(btnIdx, kindOverride) {
    var idx = Number(btnIdx);
    if (!Number.isFinite(idx)) return '?';
    if (idx >= 100) {
      var axis = Math.floor((idx - 100) / 2);
      var isPos = (idx - 100) % 2 === 1;
      if (axis === 2) return isPos ? 'R-Stick →' : 'R-Stick ←';
      if (axis === 3) return isPos ? 'R-Stick ↓' : 'R-Stick ↑';
      if (axis === 0) return isPos ? 'L-Stick →' : 'L-Stick ←';
      if (axis === 1) return isPos ? 'L-Stick ↓' : 'L-Stick ↑';
      return 'Axis ' + axis + (isPos ? '+' : '−');
    }
    var kind = kindOverride || state.padKind;
    if (kind === 'ps4' || kind === 'dualsense') {
      if (idx === 8 && kind === 'dualsense') return 'Create';
      return PS_BUTTON_LABELS[idx] || ('Btn ' + idx);
    }
    if (kind === 'switch') {
      return SWITCH_BUTTON_LABELS[idx] || ('Btn ' + idx);
    }
    if (kind === 'xbox') {
      return XBOX_BUTTON_LABELS[idx] || ('Btn ' + idx);
    }
    return PS_BUTTON_LABELS[idx] ? (XBOX_BUTTON_LABELS[idx] || ('Btn ' + idx)) : ('Btn ' + idx);
  }

  function formatKeyCode(code) {
    if (!code) return '';
    if (code.indexOf('Key') === 0) return code.slice(3);
    if (code.indexOf('Digit') === 0) return code.slice(5);
    if (code.indexOf('Numpad') === 0) return 'Num' + code.slice(6);
    if (code === 'ArrowUp') return '↑';
    if (code === 'ArrowDown') return '↓';
    if (code === 'ArrowLeft') return '←';
    if (code === 'ArrowRight') return '→';
    if (code === 'ShiftLeft') return 'L-Shift';
    if (code === 'ShiftRight') return 'R-Shift';
    if (code === 'ControlLeft') return 'L-Ctrl';
    if (code === 'ControlRight') return 'R-Ctrl';
    if (code === 'Space') return 'Space';
    return code;
  }

  function isEditableElement(el) {
    if (!el) return false;
    var tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return Boolean(el.isContentEditable);
  }

  function isButtonDown(btn) {
    if (!btn) return false;
    return Boolean(btn.pressed || (typeof btn.value === 'number' && btn.value > DIGITAL_THRESHOLD));
  }

  var state = {
    initialized: false,
    rafId: 0,
    paused: false,
    callbacks: {
      onState: null,
      onDeviceChange: null,
      onLiveDiagnostic: null,
    },
    pressedKeys: Object.create(null),
    touchState: { buttons: 0, stickX: 0, stickY: 0 },
    currentState: neutral(),
    keyBindings: cloneMap(DEFAULT_KEYS),
    preset: 'mt64-pro',
    padPresets: {
      'mt64-pro': cloneMap(PRESET_MT64_PRO),
      'n64-classic': cloneMap(PRESET_N64_CLASSIC),
    },
    sensitivity: DEFAULT_SENSITIVITY,
    deadzone: DEFAULT_DEADZONE,
    rumbleEnabled: true,

    activePadIndex: -1,
    padConnected: false,
    padName: '',
    padIsPS4: false,
    padIsDualSense: false,
    padKind: 'ps4',
    lastDeviceSignature: '',

    capture: null, // { mode: 'key'|'pad', actionId, onDone, snapshotButtons, snapshotAxes }
    prevSmashDown: false,
    lastSmashRumbleAt: 0,
  };

  function loadPersistedConfig() {
    var savedKeys = safeStorageGet(STORAGE_KEYS_KEY);
    if (savedKeys && typeof savedKeys === 'object') {
      state.keyBindings = mergeBindings(DEFAULT_KEYS, savedKeys.bindings || savedKeys);
    }

    var savedPads = safeStorageGet(STORAGE_PADS_KEY);
    if (savedPads && typeof savedPads === 'object') {
      if (savedPads.preset && PRESETS[savedPads.preset]) {
        state.preset = savedPads.preset;
      }
      if (typeof savedPads.sensitivity === 'number') {
        state.sensitivity = clamp(savedPads.sensitivity, 50, 200);
      }
      if (typeof savedPads.deadzone === 'number') {
        state.deadzone = clamp(savedPads.deadzone, 0.05, 0.35);
      }
      if (typeof savedPads.rumbleEnabled === 'boolean') {
        state.rumbleEnabled = savedPads.rumbleEnabled;
      }
      if (savedPads.byPreset && typeof savedPads.byPreset === 'object') {
        if (savedPads.byPreset['mt64-pro']) {
          state.padPresets['mt64-pro'] = mergeBindings(PRESET_MT64_PRO, savedPads.byPreset['mt64-pro']);
        }
        if (savedPads.byPreset['n64-classic']) {
          state.padPresets['n64-classic'] = mergeBindings(PRESET_N64_CLASSIC, savedPads.byPreset['n64-classic']);
        }
      }
    }
  }

  function persistKeys() {
    safeStorageSet(STORAGE_KEYS_KEY, { bindings: state.keyBindings });
  }

  function persistPads() {
    safeStorageSet(STORAGE_PADS_KEY, {
      preset: state.preset,
      sensitivity: state.sensitivity,
      deadzone: state.deadzone,
      rumbleEnabled: state.rumbleEnabled,
      byPreset: state.padPresets,
    });
  }

  function activePadBindings() {
    return state.padPresets[state.preset] || state.padPresets['mt64-pro'];
  }

  function getConnectedGamepads() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return [];
    }
    try {
      return navigator.getGamepads() || [];
    } catch (_) {
      return [];
    }
  }

  function selectActivePad(pads) {
    var i;
    if (state.activePadIndex >= 0 && pads[state.activePadIndex] && pads[state.activePadIndex].connected) {
      return pads[state.activePadIndex];
    }
    // Prefer PS4 / DualSense first if multiple controllers connected
    var fallback = null;
    for (i = 0; i < pads.length; i++) {
      var p = pads[i];
      if (!p || !p.connected) continue;
      var k = detectPadKind(p);
      if (k.isPS4 || k.isDualSense) return p;
      if (!fallback) fallback = p;
    }
    return fallback;
  }

  function syncDeviceStatus(pad) {
    var connected = Boolean(pad && pad.connected);
    var kindInfo = detectPadKind(pad);
    var name = connected ? String(pad.id || 'Gamepad') : '';
    // Keep PS symbols for diagnostics/UI even before a pad is plugged in unless non-PS pad connects
    var effectiveKind = connected ? kindInfo.kind : 'ps4';
    var sig = connected + '|' + kindInfo.kind + '|' + name + '|' + state.preset;

    state.activePadIndex = connected ? pad.index : -1;
    state.padConnected = connected;
    state.padName = name;
    state.padIsPS4 = connected && (kindInfo.isPS4 || kindInfo.isDualSense);
    state.padIsDualSense = connected && kindInfo.isDualSense;
    state.padKind = effectiveKind;

    if (sig !== state.lastDeviceSignature) {
      state.lastDeviceSignature = sig;
      if (typeof state.callbacks.onDeviceChange === 'function') {
        state.callbacks.onDeviceChange(getPadInfo());
      }
    }
  }

  function shapeStick(rawX, rawY) {
    var rx = Number(rawX) || 0;
    var ry = Number(rawY) || 0;

    if (Math.abs(rx) < NOISE_FLOOR) rx = 0;
    if (Math.abs(ry) < NOISE_FLOOR) ry = 0;

    var mag = Math.hypot(rx, ry);
    var dz = state.deadzone;
    if (mag <= dz || mag === 0) {
      return { x: 0, y: 0 };
    }

    var nx = rx / mag;
    var ny = ry / mag;
    var t = Math.min(1, (mag - dz) / (1 - dz));
    var curved = Math.pow(t, 0.72);
    var scaled = Math.min(1, curved * (state.sensitivity / 100));

    return {
      x: Math.round(nx * scaled * 32767),
      y: Math.round(ny * scaled * 32767),
    };
  }

  function isVirtualBtnActive(pad, btnIdx) {
    if (!pad) return false;
    if (btnIdx < 100) {
      return isButtonDown(pad.buttons && pad.buttons[btnIdx]);
    }
    var axisIdx = Math.floor((btnIdx - 100) / 2);
    var isPos = (btnIdx - 100) % 2 === 1;
    var axes = pad.axes || [];
    if (axisIdx < 0 || axisIdx >= axes.length) return false;
    var val = Number(axes[axisIdx]) || 0;
    return isPos ? val > DIGITAL_THRESHOLD : val < -DIGITAL_THRESHOLD;
  }

  function handlePadCaptureTick(pad) {
    if (!state.capture || state.capture.mode !== 'pad' || !pad) return;

    var cap = state.capture;
    var buttons = pad.buttons || [];
    var axes = pad.axes || [];
    var i;

    // 1. Check physical buttons
    for (i = 0; i < buttons.length; i++) {
      var down = isButtonDown(buttons[i]);
      if (!down) {
        cap.snapshotButtons[i] = false;
        continue;
      }
      if (!cap.snapshotButtons[i]) {
        finishPadCapture(i);
        return;
      }
    }

    // 2. Check Right Stick / auxiliary axes (>= 2) as virtual buttons
    for (i = 2; i < axes.length; i++) {
      var v = Number(axes[i]) || 0;
      var negIdx = 100 + 2 * i;
      var posIdx = 101 + 2 * i;

      if (v < -AXIS_CAPTURE_THRESHOLD) {
        if (!cap.snapshotAxes[negIdx]) {
          finishPadCapture(negIdx);
          return;
        }
      } else {
        cap.snapshotAxes[negIdx] = false;
      }

      if (v > AXIS_CAPTURE_THRESHOLD) {
        if (!cap.snapshotAxes[posIdx]) {
          finishPadCapture(posIdx);
          return;
        }
      } else {
        cap.snapshotAxes[posIdx] = false;
      }
    }
  }

  function removePadCodeFromAll(padMap, btnIdx) {
    var actions = Object.keys(padMap);
    for (var i = 0; i < actions.length; i++) {
      var arr = padMap[actions[i]];
      if (!Array.isArray(arr)) continue;
      padMap[actions[i]] = arr.filter(function (v) { return v !== btnIdx; });
    }
  }

  function removeKeyCodeFromAll(keyMap, code) {
    var actions = Object.keys(keyMap);
    for (var i = 0; i < actions.length; i++) {
      var arr = keyMap[actions[i]];
      if (!Array.isArray(arr)) continue;
      keyMap[actions[i]] = arr.filter(function (v) { return v !== code; });
    }
  }

  function finishPadCapture(btnIdx) {
    var cap = state.capture;
    if (!cap) return;
    state.capture = null;

    var map = activePadBindings();
    removePadCodeFromAll(map, btnIdx);
    if (!Array.isArray(map[cap.actionId])) map[cap.actionId] = [];
    map[cap.actionId].push(btnIdx);
    persistPads();

    if (typeof cap.onDone === 'function') {
      cap.onDone({
        actionId: cap.actionId,
        btnIdx: btnIdx,
        label: getPadButtonLabel(btnIdx),
      });
    }
  }

  function finishKeyCapture(code) {
    var cap = state.capture;
    if (!cap) return;
    state.capture = null;

    removeKeyCodeFromAll(state.keyBindings, code);
    if (!Array.isArray(state.keyBindings[cap.actionId])) state.keyBindings[cap.actionId] = [];
    state.keyBindings[cap.actionId].push(code);
    persistKeys();

    if (typeof cap.onDone === 'function') {
      cap.onDone({
        actionId: cap.actionId,
        code: code,
        label: formatKeyCode(code),
      });
    }
  }

  function isActionKeyboardActive(actionId) {
    var codes = state.keyBindings[actionId];
    if (!codes || !codes.length) return false;
    for (var i = 0; i < codes.length; i++) {
      if (state.pressedKeys[codes[i]]) return true;
    }
    return false;
  }

  function isActionPadActive(pad, actionId) {
    if (!pad) return false;
    var map = activePadBindings();
    var btns = map[actionId];
    if (!btns || !btns.length) return false;
    for (var i = 0; i < btns.length; i++) {
      if (isVirtualBtnActive(pad, btns[i])) return true;
    }
    return false;
  }

  function computeFrame(pad) {
    var buttonsMask = 0;
    var stickX = 0;
    var stickY = 0;
    var rawAxes = pad && pad.axes ? Array.prototype.slice.call(pad.axes, 0, 4) : [0, 0, 0, 0];
    var pressedLabels = [];

    if (pad) {
      var physLen = pad.buttons ? pad.buttons.length : 0;
      for (var b = 0; b < physLen; b++) {
        if (isButtonDown(pad.buttons[b])) {
          pressedLabels.push(getPadButtonLabel(b));
        }
      }
      if (rawAxes.length >= 3) {
        if (rawAxes[2] < -DIGITAL_THRESHOLD) pressedLabels.push(getPadButtonLabel(104));
        else if (rawAxes[2] > DIGITAL_THRESHOLD) pressedLabels.push(getPadButtonLabel(105));
      }
      if (rawAxes.length >= 4) {
        if (rawAxes[3] < -DIGITAL_THRESHOLD) pressedLabels.push(getPadButtonLabel(106));
        else if (rawAxes[3] > DIGITAL_THRESHOLD) pressedLabels.push(getPadButtonLabel(107));
      }
    }

    if (!state.paused && !state.capture) {
      // 1. Digital & macro buttons from keyboard + gamepad
      var actionIds = Object.keys(ACTION_BITS);
      for (var i = 0; i < actionIds.length; i++) {
        var id = actionIds[i];
        var bit = ACTION_BITS[id];
        if (!bit) continue;
        if (isActionKeyboardActive(id) || isActionPadActive(pad, id)) {
          buttonsMask |= bit;
        }
      }

      // 2. Merge touch virtual buttons
      buttonsMask |= (state.touchState.buttons & 0xffff);

      // 3. Analog stick (gamepad + keyboard + touch)
      var padStick = pad ? shapeStick(rawAxes[0], rawAxes[1]) : { x: 0, y: 0 };

      var digX = 0;
      var digY = 0;
      if (isActionKeyboardActive('STICK_LEFT') || isActionPadActive(pad, 'STICK_LEFT')) digX -= 1;
      if (isActionKeyboardActive('STICK_RIGHT') || isActionPadActive(pad, 'STICK_RIGHT')) digX += 1;
      if (isActionKeyboardActive('STICK_UP') || isActionPadActive(pad, 'STICK_UP')) digY -= 1;
      if (isActionKeyboardActive('STICK_DOWN') || isActionPadActive(pad, 'STICK_DOWN')) digY += 1;

      var digStickX = 0;
      var digStickY = 0;
      if (digX !== 0 || digY !== 0) {
        var digMag = Math.hypot(digX, digY);
        digStickX = Math.round((digX / digMag) * 32767);
        digStickY = Math.round((digY / digMag) * 32767);
      }

      var sumX = padStick.x + digStickX + (Number(state.touchState.stickX) || 0);
      var sumY = padStick.y + digStickY + (Number(state.touchState.stickY) || 0);
      var totalMag = Math.hypot(sumX, sumY);
      if (totalMag > 32767) {
        var factor = 32767 / totalMag;
        sumX = Math.round(sumX * factor);
        sumY = Math.round(sumY * factor);
      }
      stickX = clamp(Math.round(sumX), -32767, 32767);
      stickY = clamp(Math.round(sumY), -32767, 32767);
    }

    var nextState = {
      buttons: buttonsMask & 0xffff,
      stickX: stickX,
      stickY: stickY,
    };

    // Subtle haptic feedback on A+B Flat/Smash rising edge
    var smashDown = (nextState.buttons & (BTN.A | BTN.B)) === (BTN.A | BTN.B);
    if (smashDown && !state.prevSmashDown) {
      var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - state.lastSmashRumbleAt >= SMASH_RUMBLE_COOLDOWN_MS) {
        state.lastSmashRumbleAt = now;
        pulseRumble(0.24, 0.45, 70);
      }
    }
    state.prevSmashDown = smashDown;

    state.currentState = nextState;

    return {
      state: nextState,
      diagnostic: {
        connected: state.padConnected,
        isPS4: state.padIsPS4,
        isDualSense: state.padIsDualSense,
        name: state.padName,
        stickX: stickX,
        stickY: stickY,
        rawAxes: rawAxes,
        pressedLabels: pressedLabels,
        buttonsMask: nextState.buttons,
      },
    };
  }

  function pollLoop() {
    var pads = getConnectedGamepads();
    var pad = selectActivePad(pads);
    syncDeviceStatus(pad);

    if (state.capture && state.capture.mode === 'pad') {
      handlePadCaptureTick(pad);
    }

    var frame = computeFrame(pad);

    if (typeof state.callbacks.onState === 'function') {
      state.callbacks.onState(frame.state);
    }
    if (typeof state.callbacks.onLiveDiagnostic === 'function') {
      state.callbacks.onLiveDiagnostic(frame.diagnostic);
    }

    if (typeof root.requestAnimationFrame === 'function') {
      state.rafId = root.requestAnimationFrame(pollLoop);
    }
  }

  function isKeyBoundToGame(code) {
    var actions = Object.keys(state.keyBindings);
    for (var i = 0; i < actions.length; i++) {
      var arr = state.keyBindings[actions[i]];
      if (arr && arr.indexOf(code) !== -1) return true;
    }
    return false;
  }

  function onKeyDown(e) {
    if (state.capture) {
      if (e.code === 'Escape') {
        e.preventDefault();
        cancelCapture();
        return;
      }
      if (state.capture.mode === 'key') {
        e.preventDefault();
        e.stopPropagation();
        finishKeyCapture(e.code);
        return;
      }
    }

    if (state.paused) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableElement(e.target) || isEditableElement(typeof document !== 'undefined' ? document.activeElement : null)) {
      return;
    }

    // Never intercept 'T' when unbound so chat shortcut works cleanly
    if (isKeyBoundToGame(e.code)) {
      e.preventDefault();
    }
    state.pressedKeys[e.code] = true;
  }

  function onKeyUp(e) {
    if (state.pressedKeys[e.code]) {
      delete state.pressedKeys[e.code];
    }
  }

  function clearPressedKeys() {
    state.pressedKeys = Object.create(null);
  }

  function onGamepadConnected(e) {
    if (e && e.gamepad) {
      var k = detectPadKind(e.gamepad);
      if (k.isPS4 || k.isDualSense || state.activePadIndex < 0) {
        state.activePadIndex = e.gamepad.index;
      }
      syncDeviceStatus(e.gamepad);
    }
  }

  function onGamepadDisconnected(e) {
    if (e && e.gamepad && e.gamepad.index === state.activePadIndex) {
      state.activePadIndex = -1;
    }
    var pads = getConnectedGamepads();
    syncDeviceStatus(selectActivePad(pads));
  }

  function init(callbacks) {
    loadPersistedConfig();

    if (callbacks && typeof callbacks === 'object') {
      if ('onState' in callbacks) state.callbacks.onState = callbacks.onState || null;
      if ('onDeviceChange' in callbacks) state.callbacks.onDeviceChange = callbacks.onDeviceChange || null;
      if ('onLiveDiagnostic' in callbacks) state.callbacks.onLiveDiagnostic = callbacks.onLiveDiagnostic || null;
    }

    if (!state.initialized && typeof root.addEventListener === 'function') {
      state.initialized = true;
      root.addEventListener('keydown', onKeyDown, true);
      root.addEventListener('keyup', onKeyUp, true);
      root.addEventListener('blur', clearPressedKeys);
      root.addEventListener('gamepadconnected', onGamepadConnected);
      root.addEventListener('gamepaddisconnected', onGamepadDisconnected);
    }

    // Initial device probe
    syncDeviceStatus(selectActivePad(getConnectedGamepads()));
    if (typeof state.callbacks.onDeviceChange === 'function') {
      state.callbacks.onDeviceChange(getPadInfo());
    }

    if (!state.rafId && typeof root.requestAnimationFrame === 'function') {
      state.rafId = root.requestAnimationFrame(pollLoop);
    }
  }

  function destroy() {
    if (state.rafId && typeof root.cancelAnimationFrame === 'function') {
      root.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    if (state.initialized && typeof root.removeEventListener === 'function') {
      root.removeEventListener('keydown', onKeyDown, true);
      root.removeEventListener('keyup', onKeyUp, true);
      root.removeEventListener('blur', clearPressedKeys);
      root.removeEventListener('gamepadconnected', onGamepadConnected);
      root.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      state.initialized = false;
    }
    clearPressedKeys();
    cancelCapture();
  }

  function getState() {
    if (state.paused) return neutral();
    return {
      buttons: state.currentState.buttons,
      stickX: state.currentState.stickX,
      stickY: state.currentState.stickY,
    };
  }

  function getPadInfo() {
    return {
      connected: state.padConnected,
      isPS4: state.padIsPS4,
      isDualSense: state.padIsDualSense,
      name: state.padName,
      preset: state.preset,
      sensitivity: state.sensitivity,
      deadzone: state.deadzone,
      rumbleEnabled: state.rumbleEnabled,
    };
  }

  function setPreset(presetName) {
    if (!PRESETS[presetName]) return false;
    state.preset = presetName;
    persistPads();
    if (typeof state.callbacks.onDeviceChange === 'function') {
      state.callbacks.onDeviceChange(getPadInfo());
    }
    return true;
  }

  function setSensitivity(pct) {
    state.sensitivity = Math.round(clamp(pct, 50, 200));
    persistPads();
    if (typeof state.callbacks.onDeviceChange === 'function') {
      state.callbacks.onDeviceChange(getPadInfo());
    }
  }

  function setDeadzone(val) {
    state.deadzone = Math.round(clamp(val, 0.05, 0.35) * 100) / 100;
    persistPads();
    if (typeof state.callbacks.onDeviceChange === 'function') {
      state.callbacks.onDeviceChange(getPadInfo());
    }
  }

  function setRumbleEnabled(bool) {
    state.rumbleEnabled = Boolean(bool);
    persistPads();
    if (typeof state.callbacks.onDeviceChange === 'function') {
      state.callbacks.onDeviceChange(getPadInfo());
    }
  }

  function pulseRumble(strong, weak, durationMs) {
    if (!state.rumbleEnabled) return Promise.resolve(false);
    var pads = getConnectedGamepads();
    var pad = selectActivePad(pads);
    if (!pad || !pad.vibrationActuator || typeof pad.vibrationActuator.playEffect !== 'function') {
      return Promise.resolve(false);
    }
    try {
      return pad.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: clamp(durationMs === undefined ? 120 : durationMs, 10, 2000),
        weakMagnitude: clamp(weak === undefined ? 0.5 : weak, 0, 1),
        strongMagnitude: clamp(strong === undefined ? 0.5 : strong, 0, 1),
      }).then(function () { return true; }).catch(function () { return false; });
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function getBindings() {
    return {
      keys: cloneMap(state.keyBindings),
      padButtons: cloneMap(activePadBindings()),
      preset: state.preset,
    };
  }

  function startCaptureKey(actionId, onDone) {
    cancelCapture();
    clearPressedKeys();
    state.capture = {
      mode: 'key',
      actionId: actionId,
      onDone: typeof onDone === 'function' ? onDone : null,
      snapshotButtons: null,
      snapshotAxes: null,
    };
  }

  function startCapturePad(actionId, onDone) {
    cancelCapture();
    var pads = getConnectedGamepads();
    var pad = selectActivePad(pads);
    var snapBtns = Object.create(null);
    var snapAxes = Object.create(null);

    if (pad) {
      var btns = pad.buttons || [];
      for (var i = 0; i < btns.length; i++) {
        if (isButtonDown(btns[i])) snapBtns[i] = true;
      }
      var axes = pad.axes || [];
      for (var a = 2; a < axes.length; a++) {
        var v = Number(axes[a]) || 0;
        if (v < -AXIS_CAPTURE_THRESHOLD) snapAxes[100 + 2 * a] = true;
        if (v > AXIS_CAPTURE_THRESHOLD) snapAxes[101 + 2 * a] = true;
      }
    }

    state.capture = {
      mode: 'pad',
      actionId: actionId,
      onDone: typeof onDone === 'function' ? onDone : null,
      snapshotButtons: snapBtns,
      snapshotAxes: snapAxes,
    };
  }

  function cancelCapture() {
    if (!state.capture) return;
    var cb = state.capture.onDone;
    state.capture = null;
    if (typeof cb === 'function') {
      cb(null);
    }
  }

  function removeKeyBinding(actionId, code) {
    if (!Array.isArray(state.keyBindings[actionId])) return;
    state.keyBindings[actionId] = state.keyBindings[actionId].filter(function (c) { return c !== code; });
    persistKeys();
  }

  function removePadBinding(actionId, btnIdx) {
    var map = activePadBindings();
    if (!Array.isArray(map[actionId])) return;
    map[actionId] = map[actionId].filter(function (b) { return b !== btnIdx; });
    persistPads();
  }

  function resetDefaults() {
    cancelCapture();
    state.keyBindings = cloneMap(DEFAULT_KEYS);
    state.padPresets['mt64-pro'] = cloneMap(PRESET_MT64_PRO);
    state.padPresets['n64-classic'] = cloneMap(PRESET_N64_CLASSIC);
    state.preset = 'mt64-pro';
    state.sensitivity = DEFAULT_SENSITIVITY;
    state.deadzone = DEFAULT_DEADZONE;
    state.rumbleEnabled = true;
    persistKeys();
    persistPads();
    if (typeof state.callbacks.onDeviceChange === 'function') {
      state.callbacks.onDeviceChange(getPadInfo());
    }
  }

  function setTouchState(partial) {
    if (!partial || typeof partial !== 'object') return;
    if (partial.clear) {
      state.touchState = { buttons: 0, stickX: 0, stickY: 0 };
      return;
    }
    if ('buttons' in partial) {
      state.touchState.buttons = (Number(partial.buttons) || 0) & 0xffff;
    }
    if ('stickX' in partial) {
      state.touchState.stickX = clamp(Math.round(Number(partial.stickX) || 0), -32767, 32767);
    }
    if ('stickY' in partial) {
      state.touchState.stickY = clamp(Math.round(Number(partial.stickY) || 0), -32767, 32767);
    }
  }

  function setPaused(bool) {
    var next = Boolean(bool);
    if (state.paused === next) return;
    state.paused = next;
    if (next) {
      clearPressedKeys();
      state.currentState = neutral();
      state.prevSmashDown = false;
      if (typeof state.callbacks.onState === 'function') {
        state.callbacks.onState(neutral());
      }
    }
  }

  function setOnLiveDiagnostic(fn) {
    state.callbacks.onLiveDiagnostic = typeof fn === 'function' ? fn : null;
  }

  var MT_Input = {
    init: init,
    destroy: destroy,
    getState: getState,
    getPadInfo: getPadInfo,
    setPreset: setPreset,
    setSensitivity: setSensitivity,
    setDeadzone: setDeadzone,
    setRumbleEnabled: setRumbleEnabled,
    pulseRumble: pulseRumble,
    getBindings: getBindings,
    startCaptureKey: startCaptureKey,
    startCapturePad: startCapturePad,
    cancelCapture: cancelCapture,
    removeKeyBinding: removeKeyBinding,
    removePadBinding: removePadBinding,
    resetDefaults: resetDefaults,
    setTouchState: setTouchState,
    setPaused: setPaused,
    setOnLiveDiagnostic: setOnLiveDiagnostic,
    getPadButtonLabel: getPadButtonLabel,
    formatKeyCode: formatKeyCode,
  };

  if (typeof root !== 'undefined' && root) {
    root.MT_Input = MT_Input;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MT_Input;
  }
})(typeof window !== 'undefined' ? window : globalThis);
