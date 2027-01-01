(function (global) {
  'use strict';

  var ctx = null;
  var masterGain = null;
  var compressor = null;
  var noiseBuffer = null;

  var volume = 0.75;
  var muted = false;

  function ensureContext() {
    if (ctx) return ctx;
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.12;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      // Shared 1.5s white-noise buffer (zero per-sound buffer allocations)
      var sampleRate = ctx.sampleRate || 44100;
      var len = Math.floor(sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, len, sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch (_) {
      ctx = null;
    }
    return ctx;
  }

  function isReady() {
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try { ctx.resume(); } catch (_) {}
    }
    return ctx.state === 'running' && !muted && volume > 0.001;
  }

  function unlock() {
    var c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended') {
      try {
        var p = c.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (_) {}
    }
    return true;
  }

  function setVolume(val) {
    var v = Number(val);
    if (!isFinite(v)) return;
    volume = Math.max(0, Math.min(1, v));
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.015);
    }
  }

  function setMuted(flag) {
    muted = !!flag;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.015);
    }
  }

  function playTone(freqStart, freqEnd, duration, type, gainPeak, delay, filterFreq) {
    if (!ctx || !masterGain) return;
    var t = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    if (filterFreq) {
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, t);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function playNoiseBurst(duration, filterType, freqStart, freqEnd, q, gainPeak, delay) {
    if (!ctx || !masterGain || !noiseBuffer) return;
    var t = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    var filter = ctx.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.Q.value = q || 1.2;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), t);
    if (freqEnd && freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
    }

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + duration + 0.02);
  }

  function playCrowdCheer(duration, gainPeak) {
    if (!isReady()) return;
    playNoiseBurst(duration || 0.9, 'bandpass', 950, 1450, 0.85, gainPeak || 0.24, 0.02);
    playNoiseBurst((duration || 0.9) * 0.85, 'bandpass', 520, 740, 1.1, (gainPeak || 0.24) * 0.6, 0.05);
  }

  function playHit(shotType, charge, isSmash) {
    if (!isReady()) return;
    var ch = Math.max(0, Math.min(1, Number(charge) || 0));
    var shot = shotType || 'topspin';

    if (shot === 'slice') {
      playTone(250, 110, 0.08, 'triangle', 0.34, 0);
      playNoiseBurst(0.11, 'bandpass', 2400, 1100, 1.5, 0.26, 0);
    } else if (shot === 'flat') {
      playTone(340, 82, 0.09, 'sawtooth', 0.36, 0, 1800);
      playNoiseBurst(0.08, 'highpass', 1100, 2600, 0.9, 0.34, 0);
    } else if (shot === 'lob') {
      playTone(190, 310, 0.11, 'sine', 0.35, 0);
      playNoiseBurst(0.07, 'bandpass', 1300, 900, 1.4, 0.18, 0);
    } else if (shot === 'drop') {
      playTone(170, 105, 0.065, 'sine', 0.24, 0);
      playNoiseBurst(0.05, 'bandpass', 1000, 700, 1.6, 0.14, 0);
    } else {
      // topspin default
      playTone(240, 95, 0.085, 'triangle', 0.42, 0);
      playNoiseBurst(0.075, 'bandpass', 1600, 850, 1.2, 0.28, 0);
    }

    // Charge power boom
    if (ch > 0.35) {
      playTone(115, 48, 0.18, 'sine', 0.24 + ch * 0.16, 0);
      playTone(520, 780, 0.14, 'triangle', 0.10 * ch, 0.01);
    }

    // Smash thunder + crowd gasp
    if (isSmash) {
      playTone(110, 34, 0.28, 'sawtooth', 0.45, 0, 900);
      playNoiseBurst(0.24, 'bandpass', 1800, 340, 0.8, 0.42, 0);
      playCrowdCheer(0.55, 0.18);
    }
  }

  function playBounce(surface) {
    if (!isReady()) return;
    var s = surface || 'shopping';
    if (s === 'faroeste' || s === 'clay') {
      playTone(175, 82, 0.065, 'triangle', 0.22, 0, 750);
      playNoiseBurst(0.055, 'bandpass', 620, 340, 1.2, 0.16, 0);
    } else if (s === 'itabaiana' || s === 'grass') {
      playTone(145, 68, 0.06, 'sine', 0.20, 0, 580);
      playNoiseBurst(0.045, 'lowpass', 500, 260, 0.9, 0.10, 0);
    } else if (s === 'fazenda' || s === 'bowser') {
      playTone(195, 65, 0.08, 'square', 0.18, 0, 900);
      playTone(420, 210, 0.07, 'triangle', 0.12, 0);
    } else if (s === 'ceasa' || s === 'star') {
      playTone(300, 130, 0.065, 'triangle', 0.24, 0);
      playTone(740, 520, 0.07, 'sine', 0.09, 0);
    } else {
      // shopping hard court
      playTone(265, 115, 0.055, 'triangle', 0.28, 0);
      playNoiseBurst(0.035, 'bandpass', 1400, 900, 1.3, 0.12, 0);
    }
  }

  function playNet() {
    if (!isReady()) return;
    playNoiseBurst(0.06, 'bandpass', 1100, 750, 2.2, 0.25, 0);
    playTone(480, 310, 0.05, 'triangle', 0.16, 0.01);
    playNoiseBurst(0.05, 'bandpass', 920, 620, 2.4, 0.18, 0.045);
    playTone(410, 260, 0.045, 'triangle', 0.11, 0.055);
  }

  function playToss() {
    if (!isReady()) return;
    playTone(440, 780, 0.16, 'sine', 0.18, 0);
  }

  function playDive() {
    if (!isReady()) return;
    playNoiseBurst(0.18, 'bandpass', 1650, 380, 1.1, 0.24, 0);
    playTone(220, 95, 0.12, 'sine', 0.14, 0);
  }

  function playCall(callType) {
    if (!isReady()) return;
    var c = String(callType || 'point').toLowerCase();

    if (c === 'fault' || c === 'out') {
      playTone(196, 175, 0.12, 'sawtooth', 0.22, 0, 900);
      playTone(146.8, 130.8, 0.20, 'sawtooth', 0.24, 0.13, 850);
    } else if (c === 'deuce') {
      playTone(293.66, 293.66, 0.26, 'triangle', 0.18, 0);
      playTone(349.23, 349.23, 0.26, 'triangle', 0.16, 0.02);
      playTone(415.30, 415.30, 0.28, 'triangle', 0.18, 0.04);
      playTone(493.88, 493.88, 0.30, 'triangle', 0.16, 0.06);
    } else if (c === 'advantage') {
      playTone(392.00, 392.00, 0.10, 'triangle', 0.22, 0);
      playTone(493.88, 493.88, 0.10, 'triangle', 0.22, 0.09);
      playTone(587.33, 587.33, 0.22, 'triangle', 0.25, 0.18);
    } else if (c === 'ace' || c === 'smash') {
      playTone(523.25, 523.25, 0.12, 'triangle', 0.24, 0);
      playTone(659.25, 659.25, 0.14, 'triangle', 0.24, 0.07);
      playTone(783.99, 783.99, 0.24, 'triangle', 0.26, 0.14);
      playTone(1046.5, 1046.5, 0.32, 'sine', 0.20, 0.18);
      playCrowdCheer(0.95, 0.26);
    } else if (c === 'game') {
      playTone(523.25, 523.25, 0.10, 'triangle', 0.25, 0);
      playTone(659.25, 659.25, 0.10, 'triangle', 0.25, 0.09);
      playTone(783.99, 783.99, 0.12, 'triangle', 0.25, 0.18);
      playTone(1046.5, 1046.5, 0.36, 'triangle', 0.28, 0.28);
      playCrowdCheer(1.15, 0.28);
    } else if (c === 'match') {
      // Classic N64 victory fanfare
      var notes = [
        [392.00, 0.00, 0.11],
        [523.25, 0.11, 0.11],
        [659.25, 0.22, 0.11],
        [783.99, 0.34, 0.20],
        [659.25, 0.56, 0.12],
        [783.99, 0.70, 0.52],
      ];
      for (var i = 0; i < notes.length; i++) {
        playTone(notes[i][0], notes[i][0], notes[i][2], 'triangle', 0.26, notes[i][1]);
        playTone(notes[i][0] * 0.5, notes[i][0] * 0.5, notes[i][2], 'sine', 0.16, notes[i][1]);
      }
      playTone(523.25, 523.25, 0.55, 'sine', 0.18, 0.70);
      playTone(659.25, 659.25, 0.55, 'sine', 0.16, 0.70);
      playCrowdCheer(1.4, 0.30);
    } else {
      // point
      playTone(523.25, 523.25, 0.09, 'triangle', 0.22, 0);
      playTone(659.25, 659.25, 0.09, 'triangle', 0.22, 0.075);
      playTone(783.99, 783.99, 0.16, 'triangle', 0.24, 0.15);
    }
  }

  function playUiClick() {
    if (!isReady()) return;
    playTone(680, 960, 0.04, 'sine', 0.18, 0);
  }

  function playPowerReady() {
    if (!isReady()) return;
    // Sparkling ascending 3-note star chime
    playTone(783.99, 783.99, 0.10, 'triangle', 0.22, 0.00);
    playTone(1567.98, 1567.98, 0.10, 'sine', 0.11, 0.00);
    playTone(987.77, 987.77, 0.10, 'triangle', 0.22, 0.065);
    playTone(1975.53, 1975.53, 0.10, 'sine', 0.11, 0.065);
    playTone(1567.98, 1567.98, 0.28, 'triangle', 0.26, 0.13);
    playTone(2349.32, 2349.32, 0.24, 'sine', 0.13, 0.14);
  }

  function playPowerShot(kind) {
    if (!isReady()) return;
    var k = String(kind || 'power').toLowerCase();

    // Deep sub-bass punch
    playTone(135, 32, 0.34, 'sine', 0.52, 0);
    playTone(210, 48, 0.24, 'sawtooth', 0.32, 0, 850);

    // Character-authentic TBRB original sound textures
    if (/corner_seek|awp|bazooka/.test(k)) {
      // Sniper Bazuca Bullet Bill launch cannon boom + whistling rocket
      playTone(110, 28, 0.42, 'sawtooth', 0.48, 0, 720);
      playNoiseBurst(0.32, 'lowpass', 1400, 260, 0.8, 0.44, 0);
      playTone(920, 480, 0.30, 'sine', 0.16, 0.04);
    } else if (/mega_curve|belt/.test(k)) {
      // Kalça Gingado & Chicote de Cinto whip crack + funky synth chord
      playNoiseBurst(0.14, 'highpass', 2600, 5200, 1.8, 0.40, 0);
      playTone(392, 784, 0.18, 'triangle', 0.22, 0.01);
      playTone(587.3, 1174.6, 0.20, 'sine', 0.16, 0.04);
    } else if (/self_boost|boot/.test(k)) {
      // Bota Pisotear Gigante + wind-up spring zip
      playTone(260, 1040, 0.22, 'triangle', 0.24, 0);
      playTone(520, 1560, 0.22, 'sine', 0.18, 0.05);
      playNoiseBurst(0.20, 'bandpass', 1600, 480, 1.0, 0.32, 0);
    } else if (/vanish|wingardium|ghost|phantom/.test(k)) {
      // Bruxo Vingarde Leve Ovo levitation chime + ghostly warp
      playTone(740, 1480, 0.26, 'sine', 0.22, 0);
      playTone(620, 260, 0.30, 'triangle', 0.20, 0.03);
      playNoiseBurst(0.24, 'bandpass', 1800, 520, 2.0, 0.24, 0.02);
    } else if (/mega_knockback|plague|zap|thunder/.test(k)) {
      // Peste Pena de Morte dark thunderbolt crack
      playNoiseBurst(0.28, 'bandpass', 3800, 900, 2.4, 0.42, 0);
      playTone(1520, 420, 0.20, 'square', 0.16, 0.01, 2400);
      playTone(95, 28, 0.42, 'sawtooth', 0.38, 0.02, 500);
    } else {
      playTone(440, 1320, 0.22, 'triangle', 0.20, 0.01);
      playNoiseBurst(0.26, 'bandpass', 2400, 380, 0.9, 0.40, 0);
    }

    // Crowd roar
    playCrowdCheer(0.95, 0.28);
  }

  function playDefensiveSave() {
    if (!isReady()) return;
    // Heroic ascending rescue swoosh + bright chime
    playNoiseBurst(0.18, 'bandpass', 600, 2400, 1.2, 0.24, 0);
    playTone(260, 680, 0.14, 'triangle', 0.22, 0);
    playTone(880, 880, 0.11, 'sine', 0.20, 0.04);
    playTone(1318.51, 1318.51, 0.20, 'sine', 0.22, 0.09);
  }

  function playRallyMilestone(count) {
    if (!isReady()) return;
    var step = Math.max(1, Math.floor((Number(count) || 5) / 5));
    var semitones = Math.min(14, (step - 1) * 2);
    var mult = Math.pow(2, semitones / 12);
    playTone(523.25 * mult, 523.25 * mult, 0.075, 'triangle', 0.16, 0);
    playTone(659.25 * mult, 659.25 * mult, 0.14, 'sine', 0.18, 0.055);
    if (step >= 3) {
      playTone(783.99 * mult, 783.99 * mult, 0.16, 'sine', 0.14, 0.10);
    }
  }

  function playChargePop() {
    if (!isReady()) return;
    playTone(1120, 1480, 0.04, 'sine', 0.11, 0);
    playNoiseBurst(0.025, 'highpass', 2800, 3800, 1.5, 0.06, 0);
  }

  function playHazardSpawn(kind) {
    if (!isReady()) return;
    var k = String(kind || 'crater');
    if (k === 'ice') {
      playNoiseBurst(0.24, 'highpass', 2400, 5200, 1.6, 0.32, 0);
      playTone(1680, 2520, 0.12, 'sine', 0.16, 0);
      playTone(1240, 1980, 0.16, 'triangle', 0.14, 0.04);
    } else if (k === 'fire') {
      playNoiseBurst(0.32, 'bandpass', 1200, 280, 0.9, 0.38, 0);
      playTone(160, 58, 0.24, 'sawtooth', 0.26, 0, 700);
    } else if (k === 'poison') {
      playTone(220, 110, 0.20, 'sine', 0.22, 0);
      playTone(340, 180, 0.18, 'triangle', 0.16, 0.06);
      playNoiseBurst(0.26, 'bandpass', 900, 400, 2.2, 0.24, 0);
    } else {
      // crater / mud heavy impact
      playTone(118, 34, 0.30, 'sine', 0.44, 0);
      playNoiseBurst(0.28, 'lowpass', 1100, 180, 0.9, 0.36, 0);
    }
  }

  function playReplayWhoosh() {
    if (!isReady()) return;
    playNoiseBurst(0.28, 'bandpass', 420, 1800, 1.4, 0.24, 0);
    playTone(240, 120, 0.32, 'sine', 0.22, 0);
  }

  global.MT_Audio = {
    unlock: unlock,
    setVolume: setVolume,
    setMuted: setMuted,
    playHit: playHit,
    playBounce: playBounce,
    playNet: playNet,
    playToss: playToss,
    playDive: playDive,
    playCall: playCall,
    playUiClick: playUiClick,
    playPowerReady: playPowerReady,
    playPowerShot: playPowerShot,
    playDefensiveSave: playDefensiveSave,
    playRallyMilestone: playRallyMilestone,
    playChargePop: playChargePop,
    playHazardSpawn: playHazardSpawn,
    playReplayWhoosh: playReplayWhoosh,
  };
})(typeof window !== 'undefined' ? window : globalThis);
