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
    { id: 'STICK_UP', label: 'Mover Cima', n64Label: 'Analógico ↑', hint: 'Correr para a rede (W / ↑)', bit: 0, isStick: true, core: true },
    { id: 'STICK_DOWN', label: 'Mover Baixo', n64Label: 'Analógico ↓', hint: 'Recuar / combo Drop com Slice ou Lob (S / ↓)', bit: 0, isStick: true, core: true },
    { id: 'STICK_LEFT', label: 'Mover Esquerda', n64Label: 'Analógico ←', hint: 'Mover para esquerda (A / ←)', bit: 0, isStick: true, core: true },
    { id: 'STICK_RIGHT', label: 'Mover Direita', n64Label: 'Analógico →', hint: 'Mover para direita (D / →)', bit: 0, isStick: true, core: true },

    { id: 'A', label: 'Topspin (H)', n64Label: 'H / ✕ / A', hint: 'Topspin — segure para carregar; corra longe + toque = Mergulho', bit: BTN.A, core: true },
    { id: 'B', label: 'Slice / Drop (J)', n64Label: 'J / □ / X', hint: 'Slice — segure p/ trás + J ou 2× toque = Drop Shot', bit: BTN.B, core: true },
    { id: 'FLAT_SMASH', label: 'Smash / ⚡ Especial (K)', n64Label: 'K / ○ / B', hint: 'Flat veloz, Smash ou ⚡ Especial automático em 100%!', bit: BTN.A | BTN.B, core: true },
    { id: 'CUP', label: 'Lob / Drop (U)', n64Label: 'U / △ / Y', hint: 'Lob alto por cima do rival (segure p/ trás + U = Drop)', bit: BTN.CUP, core: true },
    { id: 'START', label: 'Pausa / Menu', n64Label: 'Enter / Options', hint: 'Abrir menu ou confirmar', bit: BTN.START, core: true },

    { id: 'Z', label: 'Mergulho Extra (Opcional)', n64Label: 'Opcional', hint: 'Atalho extra — Mergulho já funciona no combo de movimento + ataque', bit: BTN.Z, core: false },
    { id: 'R', label: 'Especial Alt (Opcional)', n64Label: 'Opcional', hint: 'Atalho extra — Smash (K / ○) em 100% já solta o Especial', bit: BTN.R, core: false },
    { id: 'L', label: 'Drop Alt (Opcional)', n64Label: 'Opcional', hint: 'Atalho extra de Drop Shot', bit: BTN.L, core: false },
    { id: 'CDOWN', label: 'Drop Extra (Opcional)', n64Label: 'Opcional', hint: 'Atalho extra de Drop Shot', bit: BTN.CDOWN, core: false },
    { id: 'CLEFT', label: 'Camera Left', n64Label: 'C-Left', hint: 'Opcional', bit: BTN.CLEFT, core: false },
    { id: 'CRIGHT', label: 'Camera Right', n64Label: 'C-Right', hint: 'Opcional', bit: BTN.CRIGHT, core: false },
    { id: 'DUP', label: 'D-Pad Up', n64Label: 'D-Up', hint: 'Opcional', bit: BTN.DUP, core: false },
    { id: 'DDOWN', label: 'D-Pad Down', n64Label: 'D-Down', hint: 'Opcional', bit: BTN.DDOWN, core: false },
    { id: 'DLEFT', label: 'D-Pad Left', n64Label: 'D-Left', hint: 'Opcional', bit: BTN.DLEFT, core: false },
    { id: 'DRIGHT', label: 'D-Pad Right', n64Label: 'D-Right', hint: 'Opcional', bit: BTN.DRIGHT, core: false },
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
