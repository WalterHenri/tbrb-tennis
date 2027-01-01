(function (root) {
  'use strict';

  var MAGIC = 0x49; // 'I'
  var PACKET_SIZE = 12;

  var BTN = Object.freeze({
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
  });

  var ACTION_LIST = Object.freeze([
    { id: 'STICK_UP', label: 'Move Up', n64Label: 'Control Stick Up', hint: 'Move character toward top of court', bit: 0, isStick: true },
    { id: 'STICK_DOWN', label: 'Move Down', n64Label: 'Control Stick Down', hint: 'Move character toward bottom of court', bit: 0, isStick: true },
    { id: 'STICK_LEFT', label: 'Move Left', n64Label: 'Control Stick Left', hint: 'Move character left', bit: 0, isStick: true },
    { id: 'STICK_RIGHT', label: 'Move Right', n64Label: 'Control Stick Right', hint: 'Move character right', bit: 0, isStick: true },

    { id: 'A', label: 'Topspin (H)', n64Label: 'H / A / ✕', hint: 'Topspin — segure H para força', bit: BTN.A },
    { id: 'B', label: 'Slice (J)', n64Label: 'J / B / □', hint: 'Slice — segure J para curva', bit: BTN.B },
    { id: 'FLAT_SMASH', label: 'Flat / Smash (K)', n64Label: 'K / A+B / ○', hint: 'Flat veloz ou Smash em bola alta', bit: BTN.A | BTN.B },
    { id: 'START', label: 'Start / Menu', n64Label: 'Enter / Options', hint: 'Abrir menu ou confirmar', bit: BTN.START },

    { id: 'Z', label: 'Mergulho (Shift)', n64Label: 'Shift / L2 / R2', hint: 'Mergulhar ou Defesa Especial (50%+)', bit: BTN.Z },
    { id: 'R', label: '⚡ Especial / Defesa (L)', n64Label: 'L / R1', hint: 'Especial (100%) ou Defesa Especial (50%+)', bit: BTN.R },
    { id: 'L', label: 'Drop Shot Alt (P)', n64Label: 'P / L1', hint: 'Deixadinha curta logo após a rede', bit: BTN.L },

    { id: 'CUP', label: 'Lob (U)', n64Label: 'U / △', hint: 'Lob alto por cima do rival', bit: BTN.CUP },
    { id: 'CDOWN', label: 'Drop Shot (O)', n64Label: 'O / R-Stick ↓', hint: 'Deixadinha curta na rede', bit: BTN.CDOWN },
    { id: 'CLEFT', label: 'Camera Left', n64Label: 'N64 C-Left', hint: 'Camera / Court angle left', bit: BTN.CLEFT },
    { id: 'CRIGHT', label: 'Camera Right', n64Label: 'N64 C-Right', hint: 'Camera / Court angle right', bit: BTN.CRIGHT },

    { id: 'DUP', label: 'D-Pad Up', n64Label: 'N64 D-Up', hint: 'Directional Pad Up', bit: BTN.DUP },
    { id: 'DDOWN', label: 'D-Pad Down', n64Label: 'N64 D-Down', hint: 'Directional Pad Down', bit: BTN.DDOWN },
    { id: 'DLEFT', label: 'D-Pad Left', n64Label: 'N64 D-Left', hint: 'Directional Pad Left', bit: BTN.DLEFT },
    { id: 'DRIGHT', label: 'D-Pad Right', n64Label: 'N64 D-Right', hint: 'Directional Pad Right', bit: BTN.DRIGHT },
  ]);

  function clampSlot(slot) {
    var n = Number(slot);
    if (!Number.isFinite(n)) return 0;
    n = Math.trunc(n);
    if (n < 0) return 0;
    if (n > 3) return 3;
    return n;
  }

  function clampStick(val) {
    var n = Number(val);
    if (!Number.isFinite(n)) return 0;
    n = Math.round(n);
    if (n < -32767) return -32767;
    if (n > 32767) return 32767;
    return n;
  }

  function neutralState() {
    return { buttons: 0, stickX: 0, stickY: 0 };
  }

  function encode(state, slot, seq) {
    var buf = new Uint8Array(PACKET_SIZE);
    var view = new DataView(buf.buffer);
    var s = state || {};

    view.setUint8(0, MAGIC);
    view.setUint8(1, clampSlot(slot));
    view.setUint16(2, (Number(s.buttons) || 0) & 0xffff, true);
    view.setInt16(4, clampStick(s.stickX), true);
    view.setInt16(6, clampStick(s.stickY), true);
    view.setUint16(8, (Number(seq) || 0) & 0xffff, true);
    view.setUint16(10, 0, true);

    return buf;
  }

  function decode(bytes) {
    if (!bytes) return null;

    var view;
    if (bytes instanceof ArrayBuffer) {
      if (bytes.byteLength < PACKET_SIZE) return null;
      view = new DataView(bytes);
    } else if (ArrayBuffer.isView(bytes)) {
      if (bytes.byteLength < PACKET_SIZE) return null;
      view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    } else {
      return null;
    }

    if (view.getUint8(0) !== MAGIC) return null;

    return {
      slot: clampSlot(view.getUint8(1)),
      buttons: view.getUint16(2, true),
      stickX: clampStick(view.getInt16(4, true)),
      stickY: clampStick(view.getInt16(6, true)),
      seq: view.getUint16(8, true),
    };
  }

  var MT_InputCodec = {
    MAGIC: MAGIC,
    PACKET_SIZE: PACKET_SIZE,
    BTN: BTN,
    ACTION_LIST: ACTION_LIST,
    encode: encode,
    decode: decode,
    neutralState: neutralState,
  };

  if (typeof root !== 'undefined' && root) {
    root.MT_InputCodec = MT_InputCodec;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MT_InputCodec;
  }
})(typeof window !== 'undefined' ? window : globalThis);
