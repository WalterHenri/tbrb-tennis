const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../public/js/input-codec');

test('MT_InputCodec exports expected constants, ACTION_LIST, and neutralState', () => {
  const { BTN, ACTION_LIST, neutralState, MAGIC, PACKET_SIZE } = Codec;

  assert.equal(MAGIC, 0x49);
  assert.equal(PACKET_SIZE, 12);
  assert.deepEqual(neutralState(), { buttons: 0, stickX: 0, stickY: 0 });

  const expectedBtnKeys = [
    'A', 'B', 'START', 'DUP', 'DDOWN', 'DLEFT', 'DRIGHT',
    'L', 'R', 'Z', 'CUP', 'CDOWN', 'CLEFT', 'CRIGHT',
  ];
  assert.deepEqual(Object.keys(BTN), expectedBtnKeys);

  // Ensure all 14 buttons are distinct single bits 1<<0 .. 1<<13
  let allMask = 0;
  for (let i = 0; i < expectedBtnKeys.length; i++) {
    const bit = BTN[expectedBtnKeys[i]];
    assert.equal(bit, 1 << i);
    allMask |= bit;
  }
  assert.equal(allMask, 0x3fff);

  // Verify ACTION_LIST covers Stick, all 14 buttons, and FLAT_SMASH A+B macro
  const flatSmash = ACTION_LIST.find((a) => a.id === 'FLAT_SMASH');
  assert.ok(flatSmash, 'ACTION_LIST should include FLAT_SMASH');
  assert.equal(flatSmash.bit, BTN.A | BTN.B);

  const stickActions = ACTION_LIST.filter((a) => a.isStick);
  assert.equal(stickActions.length, 4);

  let coveredBits = 0;
  for (const action of ACTION_LIST) {
    assert.equal(typeof action.id, 'string');
    assert.equal(typeof action.label, 'string');
    assert.equal(typeof action.n64Label, 'string');
    assert.equal(typeof action.hint, 'string');
    coveredBits |= action.bit;
  }
  assert.equal(coveredBits, allMask);
});

test('encode and decode round-trip every single button and combined 14-button mask', () => {
  const { BTN, encode, decode } = Codec;

  for (const [name, bit] of Object.entries(BTN)) {
    const pkt = encode({ buttons: bit, stickX: 0, stickY: 0 }, 2, 42);
    assert.equal(pkt.length, 12);
    assert.equal(pkt[0], 0x49);

    const decoded = decode(pkt);
    assert.deepEqual(decoded, {
      slot: 2,
      buttons: bit,
      stickX: 0,
      stickY: 0,
      seq: 42,
    }, `round-trip failed for button ${name}`);
  }

  // All 14 buttons pressed simultaneously
  const allBits = 0x3fff;
  const pktAll = encode({ buttons: allBits, stickX: 12345, stickY: -23456 }, 3, 65535);
  assert.deepEqual(decode(pktAll), {
    slot: 3,
    buttons: allBits,
    stickX: 12345,
    stickY: -23456,
    seq: 65535,
  });
});

test('stick min, max, zero, rounding, and out-of-range clamping', () => {
  const { encode, decode } = Codec;

  // Exact boundaries and zero
  for (const [sx, sy] of [
    [0, 0],
    [-32767, 32767],
    [32767, -32767],
    [-1, 1],
  ]) {
    const decoded = decode(encode({ buttons: 0, stickX: sx, stickY: sy }, 0, 1));
    assert.equal(decoded.stickX, sx);
    assert.equal(decoded.stickY, sy);
  }

  // Out-of-range values & floats clamped in encode
  const clamped = decode(encode({ buttons: 0, stickX: 99999, stickY: -99999 }, 0, 1));
  assert.equal(clamped.stickX, 32767);
  assert.equal(clamped.stickY, -32767);

  const rounded = decode(encode({ buttons: 0, stickX: 123.6, stickY: -456.4 }, 0, 1));
  assert.equal(rounded.stickX, 124);
  assert.equal(rounded.stickY, -456);

  // Raw int16 -32768 in packet is clamped to -32767 by decode
  const raw = new Uint8Array(12);
  const view = new DataView(raw.buffer);
  view.setUint8(0, 0x49);
  view.setUint8(1, 7); // out-of-range slot
  view.setInt16(4, -32768, true);
  view.setInt16(6, -32768, true);
  const decodedRaw = decode(raw);
  assert.deepEqual(decodedRaw, {
    slot: 3,
    buttons: 0,
    stickX: -32767,
    stickY: -32767,
    seq: 0,
  });
});

test('slot clamping and 16-bit sequence wrap', () => {
  const { encode, decode } = Codec;

  assert.equal(decode(encode({ buttons: 0, stickX: 0, stickY: 0 }, -5, 0)).slot, 0);
  assert.equal(decode(encode({ buttons: 0, stickX: 0, stickY: 0 }, 0, 0)).slot, 0);
  assert.equal(decode(encode({ buttons: 0, stickX: 0, stickY: 0 }, 3, 0)).slot, 3);
  assert.equal(decode(encode({ buttons: 0, stickX: 0, stickY: 0 }, 10, 0)).slot, 3);

  assert.equal(decode(encode({ buttons: 0, stickX: 0, stickY: 0 }, 0, 65535)).seq, 65535);
  assert.equal(decode(encode({ buttons: 0, stickX: 0, stickY: 0 }, 0, 65536)).seq, 0);
  assert.equal(decode(encode({ buttons: 0, stickX: 0, stickY: 0 }, 0, 70000)).seq, 70000 & 0xffff);
});

test('decode rejects invalid magic byte, short packets, and non-buffers, and handles byteOffset views', () => {
  const { encode, decode, BTN } = Codec;

  assert.equal(decode(null), null);
  assert.equal(decode(undefined), null);
  assert.equal(decode(new Uint8Array(0)), null);
  assert.equal(decode(new Uint8Array(11)), null);
  assert.equal(decode(new ArrayBuffer(11)), null);

  // Wrong magic byte
  const badMagic = encode({ buttons: BTN.A, stickX: 100, stickY: -100 }, 1, 9);
  badMagic[0] = 0x4a;
  assert.equal(decode(badMagic), null);

  // Non-zero byteOffset view
  const backing = new Uint8Array(24);
  const frame = encode({ buttons: BTN.START | BTN.Z, stickX: 500, stickY: -500 }, 1, 777);
  backing.set(frame, 6);
  const slice = backing.subarray(6, 18);
  assert.deepEqual(decode(slice), {
    slot: 1,
    buttons: BTN.START | BTN.Z,
    stickX: 500,
    stickY: -500,
    seq: 777,
  });

  // Direct ArrayBuffer
  assert.deepEqual(decode(frame.buffer), {
    slot: 1,
    buttons: BTN.START | BTN.Z,
    stickX: 500,
    stickY: -500,
    seq: 777,
  });
});
