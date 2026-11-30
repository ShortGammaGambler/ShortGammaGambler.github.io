(function () {
  'use strict';

  var W = 480;
  var H = 640;
  var HI_KEY = 'qe-galaga-hi';
  var STYLE_ID = 'qe-galaga-style';
  var OVERLAY_ID = 'qe-galaga-overlay';

  var COLORS = {
    bg: '#050B11',
    cyan: '#39C7E8',
    emerald: '#34D399',
    orange: '#F5821F',
    amber: '#FFB13B',
    rose: '#FF4D6D',
    violet: '#A78BFA',
    white: '#F1F6FC',
    slate: '#8A99AB'
  };

  /* ---- 1981 Namco WSG 32-Sample 4-Bit ROM-Style Wavetables (0..15) ---- */
  var WSG_TABLES = {
    wSine:  [8,9,11,12,13,14,15,15,15,15,14,13,12,11,9,8,7,6,4,3,2,1,0,0,0,0,1,2,3,4,6,7],
    wTri:   [8,9,10,11,12,13,14,15,14,13,12,11,10,9,8,7,6,5,4,3,2,1,0,1,2,3,4,5,6,7,8,8],
    wOrgan: [8,12,15,14,11,13,15,12,9,11,14,12,8,5,2,4,7,11,13,10,6,3,1,3,6,4,1,0,2,5,7,8],
    wPulse: [15,15,15,15,15,15,15,15,15,15,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    wSaw:   [0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,14,14,15,15],
    wBuzz:  [15,13,2,14,12,1,15,10,4,13,11,3,14,8,2,12,9,1,13,7,0,11,6,1,10,5,0,9,4,1,8,3]
  };

  var state = {
    open: false,
    raf: 0,
    lastTime: 0,
    muted: false,
    audioCtx: null,
    masterGain: null,
    waves: null,
    hiScore: 0,
    prevOverflow: '',
    overlay: null,
    canvas: null,
    ctx: null,
    hud: {},
    keys: { left: false, right: false, fire: false },
    touch: { left: false, right: false, fire: false },
    game: null
  };

  try {
    state.hiScore = parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0;
  } catch (e) {
    state.hiScore = 0;
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      '#' + OVERLAY_ID + '{position:fixed;inset:0;z-index:99999;background:rgba(5,11,17,0.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:12px;font-family:"Plus Jakarta Sans",system-ui,-apple-system,sans-serif;color:#F1F6FC;user-select:none;-webkit-user-select:none;}',
      '#' + OVERLAY_ID + ' *{box-sizing:border-box;}',
      '.qeg-shell{display:flex;flex-direction:column;align-items:center;gap:8px;max-width:100%;max-height:100%;background:#07121E;border:1px solid rgba(57,199,232,0.34);border-radius:16px;padding:10px 12px 12px;box-shadow:0 24px 64px rgba(0,0,0,0.75),0 0 32px rgba(57,199,232,0.14);}',
      '.qeg-hud{width:100%;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px;line-height:1.2;}',
      '.qeg-brand{font-weight:800;letter-spacing:0.08em;color:#39C7E8;font-size:13px;display:flex;align-items:center;gap:6px;}',
      '.qeg-brand-dot{width:7px;height:7px;border-radius:50%;background:#34D399;box-shadow:0 0 8px #34D399;}',
      '.qeg-stats{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}',
      '.qeg-stat b{color:#8A99AB;font-weight:600;margin-right:4px;font-size:10px;}',
      '.qeg-stat span{color:#F1F6FC;font-weight:700;}',
      '.qeg-stat-hi span{color:#FFB13B;}',
      '.qeg-actions{display:flex;align-items:center;gap:6px;}',
      '.qeg-btn{appearance:none;border:1px solid rgba(138,228,242,0.28);background:rgba(10,37,64,0.72);color:#F1F6FC;font-family:"JetBrains Mono",monospace;font-size:11px;font-weight:700;padding:5px 9px;border-radius:8px;cursor:pointer;transition:background .15s,border-color .15s;}',
      '.qeg-btn:hover{background:rgba(57,199,232,0.18);border-color:#39C7E8;}',
      '.qeg-btn[aria-pressed="true"]{color:#8A99AB;border-color:rgba(138,153,171,0.3);}',
      '.qeg-stage-wrap{position:relative;display:flex;align-items:center;justify-content:center;border-radius:10px;overflow:hidden;border:1px solid rgba(57,199,232,0.25);background:#050B11;}',
      '.qeg-canvas{display:block;width:min(88vw,calc((100dvh - 150px) * 0.75),480px);height:auto;aspect-ratio:3 / 4;background:#050B11;touch-action:none;}',
      '.qeg-touch{display:none;width:100%;justify-content:space-between;align-items:center;gap:10px;padding-top:2px;}',
      '.qeg-dpad{display:flex;gap:10px;}',
      '.qeg-tbtn{appearance:none;border:1px solid rgba(57,199,232,0.38);background:rgba(10,37,64,0.85);color:#F1F6FC;font-family:"JetBrains Mono",monospace;font-weight:800;font-size:16px;min-width:58px;height:46px;border-radius:12px;cursor:pointer;touch-action:none;}',
      '.qeg-tbtn:active,.qeg-tbtn.is-down{background:rgba(57,199,232,0.32);border-color:#39C7E8;}',
      '.qeg-tfire{border-color:rgba(245,130,31,0.55);background:rgba(245,130,31,0.2);color:#FFB13B;min-width:94px;font-size:13px;letter-spacing:0.06em;}',
      '.qeg-tfire:active,.qeg-tfire.is-down{background:rgba(245,130,31,0.42);}',
      '.qeg-hint{font-family:"JetBrains Mono",monospace;font-size:10px;color:#8A99AB;text-align:center;}',
      '@media (hover:none) and (pointer:coarse),(max-width:760px){.qeg-touch{display:flex;}.qeg-hint{display:none;}.qeg-canvas{width:min(90vw,calc((100dvh - 185px) * 0.75),480px);}}'
    ].join('');
    var el = document.createElement('style');
    el.id = STYLE_ID;
    el.textContent = css;
    document.head.appendChild(el);
  }

  /* ---- 1981 Namco WSG + 54XX Arcade Synthesizer ---- */
  function makeWsgWave(ctx, samples32) {
    var N = 32;
    var HARM = 16;
    var real = new Float32Array(HARM);
    var imag = new Float32Array(HARM);
    for (var k = 1; k < HARM; k++) {
      var re = 0;
      var im = 0;
      for (var n = 0; n < N; n++) {
        var v = (samples32[n] - 7.5) / 7.5;
        var ang = (2 * Math.PI * k * n) / N;
        re += v * Math.cos(ang);
        im -= v * Math.sin(ang);
      }
      real[k] = (2 * re) / N;
      imag[k] = (2 * im) / N;
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  function createLfsrBuffer(ctx, duration, clockHz) {
    var sr = ctx.sampleRate || 44100;
    var len = Math.max(1, Math.floor(sr * duration));
    var buf = ctx.createBuffer(1, len, sr);
    var data = buf.getChannelData(0);
    var stepSamples = Math.max(1, Math.round(sr / (clockHz || 12000)));
    var lfsr = 0x5A3D;
    var cur = 0;
    for (var i = 0; i < len; i++) {
      if (i % stepSamples === 0) {
        var bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
        lfsr = (lfsr >> 1) | (bit << 14);
        cur = (lfsr & 1) ? 1.0 : -1.0;
      }
      data[i] = cur;
    }
    return buf;
  }

  function ensureAudio() {
    if (state.muted) return null;
    try {
      if (!state.audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        var ctx = new AC();
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 12;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.12;

        var cab = ctx.createBiquadFilter();
        cab.type = 'lowpass';
        cab.frequency.value = 6200;
        cab.Q.value = 0.7;

        var master = ctx.createGain();
        master.gain.value = state.muted ? 0 : 0.78;

        comp.connect(cab);
        cab.connect(master);
        master.connect(ctx.destination);

        state.audioCtx = ctx;
        state.masterGain = comp;
        state.outGain = master;
        state.waves = {
          wSine: makeWsgWave(ctx, WSG_TABLES.wSine),
          wTri: makeWsgWave(ctx, WSG_TABLES.wTri),
          wOrgan: makeWsgWave(ctx, WSG_TABLES.wOrgan),
          wPulse: makeWsgWave(ctx, WSG_TABLES.wPulse),
          wSaw: makeWsgWave(ctx, WSG_TABLES.wSaw),
          wBuzz: makeWsgWave(ctx, WSG_TABLES.wBuzz)
        };
      }
      if (state.audioCtx && state.audioCtx.state === 'suspended') {
        state.audioCtx.resume();
      }
      return state.audioCtx;
    } catch (e) {
      return null;
    }
  }

  function wsgTone(waveName, fStart, fEnd, dur, vol, delay) {
    var ctx = ensureAudio();
    if (!ctx || !state.masterGain || !state.waves) return;
    try {
      var now = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.setPeriodicWave(state.waves[waveName] || state.waves.wPulse);
      osc.frequency.setValueAtTime(Math.max(24, fStart), now);
      if (fEnd && fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), now + dur);
      }
      gain.gain.setValueAtTime(Math.max(0.0005, vol || 0.08), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(state.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.015);
    } catch (e) {}
  }

  function wsgNote(waveName, freq, dur, vol, delay) {
    var ctx = ensureAudio();
    if (!ctx || !state.masterGain || !state.waves) return;
    try {
      var now = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.setPeriodicWave(state.waves[waveName] || state.waves.wOrgan);
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(vol || 0.09, now + 0.006);
      gain.gain.setValueAtTime(vol || 0.09, Math.max(now + 0.008, now + dur * 0.72));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(state.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.012);
    } catch (e) {}
  }

  function lfsrBurst(dur, clockHz, fStart, fEnd, filterType, q, vol, attack, delay) {
    var ctx = ensureAudio();
    if (!ctx || !state.masterGain) return;
    try {
      var now = ctx.currentTime + (delay || 0);
      var src = ctx.createBufferSource();
      src.buffer = createLfsrBuffer(ctx, dur + 0.02, clockHz);

      var filter = ctx.createBiquadFilter();
      filter.type = filterType || 'lowpass';
      filter.Q.value = q || 1.2;
      filter.frequency.setValueAtTime(fStart, now);
      if (fEnd && fEnd !== fStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), now + dur);
      }

      var gain = ctx.createGain();
      var atk = attack || 0.005;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol || 0.16, now + atk);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(state.masterGain);
      src.start(now);
      src.stop(now + dur + 0.02);
    } catch (e) {}
  }

  /* B-flat Major frequencies for 1981 Galaga themes */
  var NOTE = {
    Bb2: 116.54, C3: 130.81, D3: 146.83, Eb3: 155.56, F3: 174.61, G3: 196.00, A3: 220.00,
    Bb3: 233.08, C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00,
    Bb4: 466.16, C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00,
    Bb5: 932.33, C6: 1046.50, D6: 1174.66
  };

  var sfx = {
    startFanfare: function () {
      // 1981 Galaga Game Start Theme in Bb Major (~186 BPM, 3 WSG channels)
      var s = 0.088;
      var lead = [
        [NOTE.F4, 1], [NOTE.Bb4, 1], [NOTE.D5, 1], [NOTE.F5, 1.5], [NOTE.D5, 1], [NOTE.Bb4, 1.5],
        [NOTE.Eb5, 1], [NOTE.C5, 1], [NOTE.A4, 1], [NOTE.F4, 1.5],
        [NOTE.D5, 1], [NOTE.Bb4, 1], [NOTE.G4, 1], [NOTE.E4, 1.5],
        [NOTE.F4, 0.9], [NOTE.A4, 0.9], [NOTE.C5, 0.9], [NOTE.Eb5, 0.9], [NOTE.D5, 1.4], [NOTE.Bb4, 2.4]
      ];
      var harm = [
        [NOTE.D4, 1], [NOTE.F4, 1], [NOTE.Bb4, 1], [NOTE.D5, 1.5], [NOTE.Bb4, 1], [NOTE.F4, 1.5],
        [NOTE.C5, 1], [NOTE.A4, 1], [NOTE.F4, 1], [NOTE.C4, 1.5],
        [NOTE.Bb4, 1], [NOTE.G4, 1], [NOTE.Eb4, 1], [NOTE.C4, 1.5],
        [NOTE.C4, 0.9], [NOTE.F4, 0.9], [NOTE.A4, 0.9], [NOTE.C5, 0.9], [NOTE.Bb4, 1.4], [NOTE.F4, 2.4]
      ];
      var bass = [
        [NOTE.Bb2, 2], [NOTE.F3, 2], [NOTE.Bb2, 1.5], [NOTE.F3, 1.5],
        [NOTE.F3, 2.2], [NOTE.C3, 2.3],
        [NOTE.Eb3, 2.2], [NOTE.C3, 2.3],
        [NOTE.F3, 1.8], [NOTE.F3, 1.8], [NOTE.Bb2, 3.8]
      ];
      var t = 0;
      for (var i = 0; i < lead.length; i++) {
        wsgNote('wOrgan', lead[i][0], lead[i][1] * s * 0.88, 0.085, t);
        wsgNote('wPulse', harm[i][0], harm[i][1] * s * 0.84, 0.052, t);
        t += lead[i][1] * s;
      }
      var tb = 0;
      for (var j = 0; j < bass.length; j++) {
        wsgNote('wTri', bass[j][0], bass[j][1] * s * 0.88, 0.095, tb);
        tb += bass[j][1] * s;
      }
    },
    stageStart: function () {
      wsgNote('wPulse', NOTE.Bb4, 0.06, 0.07, 0);
      wsgNote('wPulse', NOTE.Bb4, 0.06, 0.07, 0.09);
      wsgNote('wOrgan', NOTE.D5, 0.08, 0.08, 0.18);
      wsgNote('wOrgan', NOTE.F5, 0.14, 0.09, 0.27);
      wsgNote('wTri', NOTE.Bb3, 0.20, 0.08, 0.18);
    },
    stageClear: function () {
      var notes = [NOTE.Bb4, NOTE.D5, NOTE.F5, NOTE.Bb5, NOTE.D6];
      for (var i = 0; i < notes.length; i++) {
        wsgNote('wOrgan', notes[i], i === 4 ? 0.24 : 0.09, 0.085, i * 0.08);
        wsgNote('wTri', notes[i] * 0.5, i === 4 ? 0.24 : 0.09, 0.06, i * 0.08);
      }
    },
    shoot: function (dual) {
      wsgTone('wSaw', 1340, 240, 0.095, 0.085, 0);
      if (dual) {
        wsgTone('wSaw', 1480, 270, 0.09, 0.065, 0.016);
      }
    },
    dive: function () {
      var ctx = ensureAudio();
      if (!ctx || !state.masterGain || !state.waves) return;
      try {
        var now = ctx.currentTime;
        var dur = 0.75;
        var osc = ctx.createOscillator();
        osc.setPeriodicWave(state.waves.wSaw);
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.linearRampToValueAtTime(640, now + 0.26);
        osc.frequency.linearRampToValueAtTime(180, now + dur);

        var lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 18;
        var lfoGain = ctx.createGain();
        lfoGain.gain.value = 78;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.065, now + 0.06);
        gain.gain.setValueAtTime(0.065, now + dur - 0.14);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

        osc.connect(gain);
        gain.connect(state.masterGain);
        lfo.start(now);
        osc.start(now);
        lfo.stop(now + dur + 0.02);
        osc.stop(now + dur + 0.02);
      } catch (e) {}
    },
    bossHit: function () {
      wsgTone('wPulse', 1046.5, 988, 0.085, 0.08, 0);
      wsgTone('wPulse', 1568, 1480, 0.085, 0.055, 0.008);
    },
    hit: function (isBoss) {
      if (isBoss) {
        wsgTone('wBuzz', 440, 82, 0.24, 0.09, 0);
        wsgTone('wTri', 220, 58, 0.24, 0.075, 0);
        lfsrBurst(0.34, 11500, 900, 90, 'lowpass', 1.5, 0.20, 0.008, 0);
      } else {
        wsgTone('wBuzz', 560, 115, 0.09, 0.075, 0);
        lfsrBurst(0.13, 13500, 1250, 220, 'bandpass', 1.2, 0.14, 0.004, 0);
      }
    },
    playerDie: function () {
      lfsrBurst(0.82, 10500, 780, 65, 'lowpass', 1.4, 0.28, 0.06, 0);
      wsgTone('wSine', 140, 34, 0.72, 0.14, 0);
      wsgTone('wBuzz', 240, 44, 0.55, 0.08, 0.03);
    },
    powerup: function () {
      var notes = [NOTE.Bb4, NOTE.D5, NOTE.F5, NOTE.A5, NOTE.C6];
      for (var i = 0; i < notes.length; i++) {
        wsgNote('wOrgan', notes[i], 0.10, 0.08, i * 0.055);
        wsgNote('wTri', notes[i] * 0.5, 0.10, 0.055, i * 0.055);
      }
    },
    shieldUp: function () {
      wsgNote('wOrgan', NOTE.F4, 0.08, 0.075, 0);
      wsgNote('wOrgan', NOTE.C5, 0.08, 0.08, 0.06);
      wsgNote('wOrgan', NOTE.F5, 0.15, 0.085, 0.12);
    },
    shieldBreak: function () {
      wsgTone('wPulse', 960, 300, 0.14, 0.09, 0);
      lfsrBurst(0.14, 14000, 1800, 420, 'bandpass', 1.6, 0.11, 0.003, 0);
    },
    oneUp: function () {
      var notes = [NOTE.Bb4, NOTE.D5, NOTE.F5, NOTE.Bb5, NOTE.D6];
      for (var i = 0; i < notes.length; i++) {
        wsgNote('wPulse', notes[i], i === 4 ? 0.22 : 0.075, 0.08, i * 0.068);
        wsgNote('wTri', notes[i] * 0.5, i === 4 ? 0.22 : 0.075, 0.06, i * 0.068);
      }
    },
    gameOver: function () {
      var notes = [NOTE.F4, NOTE.Eb4, NOTE.D4, NOTE.C4, NOTE.Bb3];
      for (var i = 0; i < notes.length; i++) {
        var dur = i === 4 ? 0.38 : 0.14;
        wsgNote('wOrgan', notes[i], dur, 0.08, i * 0.15);
        wsgNote('wTri', notes[i] * 0.5, dur, 0.075, i * 0.15);
      }
    },
    throb: function (step) {
      wsgTone('wSine', step ? 103.8 : 92.5, step ? 96 : 86, 0.08, 0.028, 0);
    }
  };

  /* ---- Game Factory & Logic ---- */
  function createStars() {
    var stars = [];
    for (var i = 0; i < 85; i++) {
      var layer = (i % 3) + 1;
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        speed: layer === 1 ? 26 : (layer === 2 ? 52 : 90),
        size: layer === 3 ? 2 : 1.3,
        phase: Math.random() * Math.PI * 2,
        color: i % 9 === 0 ? COLORS.cyan : (i % 13 === 0 ? COLORS.emerald : (i % 17 === 0 ? COLORS.orange : COLORS.white))
      });
    }
    return stars;
  }

  function buildFormation(stageNum) {
    var enemies = [];
    var cols = 8;
    var rows = stageNum <= 2 ? 3 : (stageNum <= 5 ? 4 : 5);
    var gapX = 44;
    var gapY = 34;
    var startX = (W - (cols - 1) * gapX) / 2;
    var startY = 76;
    var diveDur = stageNum <= 10
      ? 4.4 - (stageNum - 1) * 0.14
      : Math.max(2.0, 3.0 - (stageNum - 10) * 0.1);

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (stageNum <= 2) {
          if (r === 0 && (c < 3 || c > 4)) continue; // 2 Bosses centered
          if (r > 0 && (c < 1 || c > 6)) continue;  // 6 Butterflies, 6 Bees
        } else if (stageNum <= 5) {
          if (r === 0) {
            if (stageNum === 3 && (c < 3 || c > 4)) continue;
            if (stageNum >= 4 && (c < 2 || c > 5)) continue;
          }
        } else {
          if (r === 0 && (c < 2 || c > 5)) continue; // 4 Bosses centered
        }

        var type;
        if (r === 0) {
          type = 'boss';
        } else if (stageNum <= 2) {
          type = r === 1 ? 'butterfly' : 'bee';
        } else if (stageNum <= 5) {
          type = r === 1 ? 'butterfly' : 'bee';
        } else {
          type = r <= 2 ? 'butterfly' : 'bee';
        }

        var hp = type === 'boss' ? 2 : 1;
        var basePts = type === 'boss' ? 400 : (type === 'butterfly' ? 80 : 50);
        enemies.push({
          row: r,
          col: c,
          type: type,
          hp: hp,
          maxHp: hp,
          basePts: basePts,
          hx: startX + c * gapX,
          hy: startY + r * gapY,
          x: startX + c * gapX,
          y: -40 - r * 24,
          entering: true,
          enterDelay: (r * cols + c) * 0.024,
          state: 'formation', // 'formation' | 'diving' | 'returning'
          diveT: 0,
          diveDur: diveDur,
          diveStartX: 0,
          diveStartY: 0,
          diveSide: c < 4 ? 1 : -1,
          diveAmp: 60 + (c % 3) * 24,
          shotsLeft: 1,
          angle: 0,
          alive: true
        });
      }
    }
    return enemies;
  }

  function newGame() {
    var g = {
      score: 0,
      stage: 1,
      lives: 4,
      nextExtraLife: 10000,
      time: 0,
      bannerText: 'STAGE 1',
      bannerTimer: 2.0,
      gameOver: false,
      overTimer: 0,
      shake: 0,
      stars: createStars(),
      player: {
        x: W / 2,
        y: H - 48,
        w: 28,
        h: 24,
        speed: 300,
        cooldown: 0,
        invuln: 2.2,
        dualTimer: 0,
        shield: false,
        alive: true,
        respawnTimer: 0
      },
      bullets: [],
      enemyBullets: [],
      powerups: [],
      particles: [],
      popups: [],
      enemies: [],
      swayPhase: 0,
      diveCooldown: 2.6,
      pulseTimer: 0.6,
      pulseStep: 0
    };
    g.enemies = buildFormation(1);
    state.game = g;
    syncHud();
    sfx.startFanfare();
  }

  function addScore(pts) {
    var g = state.game;
    g.score += pts;
    while (g.score >= g.nextExtraLife) {
      g.lives += 1;
      g.nextExtraLife += 25000;
      if (g.player) {
        spawnPopup(g.player.x, g.player.y - 26, '1UP!', COLORS.emerald);
      }
      sfx.oneUp();
    }
    if (g.score > state.hiScore) {
      state.hiScore = g.score;
      try { localStorage.setItem(HI_KEY, String(state.hiScore)); } catch (e) {}
    }
    syncHud();
  }

  function syncHud() {
    var g = state.game;
    if (!g || !state.hud.score) return;
    state.hud.score.textContent = String(g.score);
    state.hud.hi.textContent = String(state.hiScore);
    state.hud.stage.textContent = String(g.stage);
    state.hud.lives.textContent = String(Math.max(0, g.lives));
  }

  function spawnBurst(x, y, color, count) {
    var g = state.game;
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 40 + Math.random() * 170;
      g.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 1.6 + Math.random() * 2.4,
        color: color
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.game.popups.push({ x: x, y: y, text: text, color: color || COLORS.amber, life: 0.95 });
  }

  function firePlayer() {
    var g = state.game;
    var p = g.player;
    if (!p.alive || p.cooldown > 0 || g.gameOver) return;
    var dual = p.dualTimer > 0;
    var maxActive = dual ? 8 : 4;
    if (g.bullets.length >= maxActive) return;

    if (dual) {
      g.bullets.push({ x: p.x - 9, y: p.y - 12, vy: -600 });
      g.bullets.push({ x: p.x + 9, y: p.y - 12, vy: -600 });
      p.cooldown = 0.13;
    } else {
      g.bullets.push({ x: p.x, y: p.y - 14, vy: -600 });
      p.cooldown = 0.14;
    }
    sfx.shoot(dual);
  }

  function triggerDive() {
    var g = state.game;
    var maxDivers = g.stage <= 3 ? 1 : (g.stage <= 7 ? 2 : (g.stage <= 10 ? 3 : 4));
    var activeDivers = 0;
    var candidates = [];
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (!e.alive) continue;
      if (e.state === 'diving' || e.state === 'returning') activeDivers++;
      else if (!e.entering && e.state === 'formation') candidates.push(e);
    }
    if (!candidates.length || activeDivers >= maxDivers) return;

    var pick = candidates[Math.floor(Math.random() * candidates.length)];
    pick.state = 'diving';
    pick.diveT = 0;
    pick.diveStartX = pick.x;
    pick.diveStartY = pick.y;
    pick.diveSide = pick.x < g.player.x ? 1 : -1;
    if (g.stage <= 2) {
      pick.shotsLeft = Math.random() < 0.5 ? 1 : 0;
    } else if (g.stage <= 8) {
      pick.shotsLeft = 1;
    } else if (g.stage <= 10) {
      pick.shotsLeft = Math.random() < 0.5 ? 2 : 1;
    } else {
      pick.shotsLeft = 2;
    }
    sfx.dive();
  }

  function killPlayer() {
    var g = state.game;
    var p = g.player;
    if (!p.alive || p.invuln > 0 || g.gameOver) return;

    if (p.shield) {
      p.shield = false;
      p.invuln = 1.4;
      g.shake = 0.16;
      spawnBurst(p.x, p.y, COLORS.cyan, 18);
      spawnPopup(p.x, p.y - 22, 'SHIELD!', COLORS.cyan);
      sfx.shieldBreak();
      return;
    }

    p.alive = false;
    p.dualTimer = 0;
    g.lives -= 1;
    g.shake = 0.38;
    spawnBurst(p.x, p.y, COLORS.cyan, 28);
    spawnBurst(p.x, p.y, COLORS.orange, 18);
    sfx.playerDie();
    syncHud();
    if (g.lives <= 0) {
      g.gameOver = true;
      g.overTimer = 0;
      sfx.gameOver();
    } else {
      p.respawnTimer = 1.35;
    }
  }

  function update(dt) {
    var g = state.game;
    if (!g) return;
    g.time += dt;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.bannerTimer > 0) g.bannerTimer = Math.max(0, g.bannerTimer - dt);

    // Stars
    for (var si = 0; si < g.stars.length; si++) {
      var st = g.stars[si];
      st.y += st.speed * dt;
      if (st.y > H + 4) {
        st.y = -4;
        st.x = Math.random() * W;
      }
    }

    // Particles & popups
    for (var pi = g.particles.length - 1; pi >= 0; pi--) {
      var pt = g.particles[pi];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) g.particles.splice(pi, 1);
    }
    for (var qi = g.popups.length - 1; qi >= 0; qi--) {
      var pp = g.popups[qi];
      pp.y -= 28 * dt;
      pp.life -= dt;
      if (pp.life <= 0) g.popups.splice(qi, 1);
    }

    if (g.gameOver) {
      g.overTimer += dt;
      return;
    }

    // Player
    var p = g.player;
    if (p.alive) {
      var move = 0;
      if (state.keys.left || state.touch.left) move -= 1;
      if (state.keys.right || state.touch.right) move += 1;
      p.x = Math.max(20, Math.min(W - 20, p.x + move * p.speed * dt));
      if (p.cooldown > 0) p.cooldown -= dt;
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      if (p.dualTimer > 0) p.dualTimer = Math.max(0, p.dualTimer - dt);
      if (state.keys.fire || state.touch.fire) firePlayer();
    } else {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        p.alive = true;
        p.x = W / 2;
        p.invuln = 2.6;
      }
    }

    // Player bullets
    for (var bi = g.bullets.length - 1; bi >= 0; bi--) {
      var b = g.bullets[bi];
      b.y += b.vy * dt;
      if (b.y < -12) g.bullets.splice(bi, 1);
    }

    // Powerups (Dual Fire α & Shield σ)
    for (var ui = g.powerups.length - 1; ui >= 0; ui--) {
      var pw = g.powerups[ui];
      pw.y += 118 * dt;
      if (p.alive && Math.abs(pw.x - p.x) < 24 && Math.abs(pw.y - p.y) < 24) {
        if (pw.kind === 'shield') {
          p.shield = true;
          addScore(150);
          spawnPopup(p.x, p.y - 20, 'SHIELD UP!', COLORS.cyan);
          sfx.shieldUp();
        } else {
          p.dualTimer = 18;
          addScore(250);
          spawnPopup(p.x, p.y - 20, 'DUAL FIRE!', COLORS.emerald);
          sfx.powerup();
        }
        g.powerups.splice(ui, 1);
        continue;
      }
      if (pw.y > H + 20) g.powerups.splice(ui, 1);
    }

    // Enemies
    var swaySpeed = g.stage <= 10
      ? 0.95 + (g.stage - 1) * 0.05
      : 1.45 + Math.min(0.6, (g.stage - 10) * 0.05);
    g.swayPhase += dt * swaySpeed;
    var swayX = Math.sin(g.swayPhase) * 26;
    var swayY = Math.cos(g.swayPhase * 2) * 4;
    var aliveCount = 0;

    for (var ei = 0; ei < g.enemies.length; ei++) {
      var e = g.enemies[ei];
      if (!e.alive) continue;
      aliveCount++;

      var slotX = e.hx + swayX;
      var slotY = e.hy + swayY;

      if (e.entering) {
        if (e.enterDelay > 0) {
          e.enterDelay -= dt;
        } else {
          var dx = slotX - e.x;
          var dy = slotY - e.y;
          var dist = Math.hypot(dx, dy);
          if (dist < 6) {
            e.x = slotX;
            e.y = slotY;
            e.entering = false;
          } else {
            var spd = 340;
            e.x += (dx / dist) * spd * dt;
            e.y += (dy / dist) * spd * dt;
          }
        }
      } else if (e.state === 'formation') {
        e.x = slotX;
        e.y = slotY;
        e.angle = 0;
      } else if (e.state === 'diving') {
        e.diveT += dt / e.diveDur;
        var u = e.diveT;
        var prevX = e.x;
        var prevY = e.y;
        var targetX = g.player.x;
        var curve = Math.sin(u * Math.PI * 2.2) * e.diveAmp * e.diveSide;
        e.x = Math.max(18, Math.min(W - 18, e.diveStartX + (targetX - e.diveStartX) * Math.min(1, u * 1.1) + curve));
        e.y = e.diveStartY + u * (H - e.diveStartY + 55);
        e.angle = Math.atan2(e.y - prevY, e.x - prevX) + Math.PI / 2;

        var fireRate = g.stage <= 5 ? 1.6 : 2.3;
        if (e.shotsLeft > 0 && u > 0.28 && u < 0.72 && Math.random() < dt * fireRate) {
          e.shotsLeft -= 1;
          var bdx = p.x - e.x;
          var bdy = Math.max(40, p.y - e.y);
          var shotAngle = Math.atan2(bdy, bdx);
          if (g.stage <= 6) {
            shotAngle += (Math.random() - 0.5) * (7 - g.stage) * 0.045;
          }
          var bspd = g.stage <= 10
            ? 125 + (g.stage - 1) * 9
            : Math.min(310, 215 + (g.stage - 10) * 12);
          g.enemyBullets.push({
            x: e.x,
            y: e.y + 10,
            vx: Math.cos(shotAngle) * bspd,
            vy: Math.sin(shotAngle) * bspd
          });
        }

        if (e.y > H + 30) {
          e.state = 'returning';
          e.y = -28;
          e.x = slotX;
          e.angle = 0;
        }
      } else if (e.state === 'returning') {
        var rdx = slotX - e.x;
        var rdy = slotY - e.y;
        var rdist = Math.hypot(rdx, rdy);
        if (rdist < 6) {
          e.x = slotX;
          e.y = slotY;
          e.state = 'formation';
        } else {
          e.x += (rdx / rdist) * 240 * dt;
          e.y += (rdy / rdist) * 240 * dt;
        }
      }

      // Collision: player bullet vs enemy
      for (var k = g.bullets.length - 1; k >= 0; k--) {
        var pb = g.bullets[k];
        if (Math.abs(pb.x - e.x) < 18 && Math.abs(pb.y - e.y) < 17) {
          g.bullets.splice(k, 1);
          e.hp -= 1;
          if (e.hp <= 0) {
            e.alive = false;
            var divingBonus = e.state === 'diving' ? 2 : 1;
            var pts = e.basePts * divingBonus;
            addScore(pts);
            var burstCol = e.type === 'boss' ? COLORS.emerald : (e.type === 'butterfly' ? COLORS.cyan : COLORS.orange);
            spawnBurst(e.x, e.y, burstCol, e.type === 'boss' ? 22 : 14);
            if (divingBonus > 1 || e.type === 'boss') {
              spawnPopup(e.x, e.y, '+' + pts, e.type === 'boss' ? COLORS.emerald : COLORS.amber);
            }
            if (e.type === 'boss' && (e.state === 'diving' || (g.stage <= 10 && Math.random() < 0.5))) {
              g.powerups.push({ x: e.x, y: e.y, kind: 'dual' });
            } else if (e.type === 'butterfly' && g.stage <= 10 && !p.shield && Math.random() < 0.08) {
              g.powerups.push({ x: e.x, y: e.y, kind: 'shield' });
            }
            sfx.hit(e.type === 'boss');
          } else {
            spawnBurst(e.x, e.y, COLORS.amber, 7);
            sfx.bossHit();
          }
          break;
        }
      }

      // Collision: enemy body vs player
      if (e.alive && p.alive && Math.abs(e.x - p.x) < 16 && Math.abs(e.y - p.y) < 16) {
        e.alive = false;
        spawnBurst(e.x, e.y, COLORS.rose, 16);
        killPlayer();
      }
    }

    // Subtle Galaga ambient formation throb
    if (aliveCount > 0 && g.bannerTimer <= 0 && !state.muted) {
      g.pulseTimer -= dt;
      if (g.pulseTimer <= 0) {
        sfx.throb(g.pulseStep);
        g.pulseStep = (g.pulseStep + 1) & 1;
        var ratio = aliveCount / Math.max(1, g.enemies.length);
        g.pulseTimer = Math.max(0.28, 0.34 + 0.42 * ratio);
      }
    }

    // Periodic dives
    g.diveCooldown -= dt;
    if (g.diveCooldown <= 0 && aliveCount > 0) {
      triggerDive();
      if (g.stage <= 10) {
        g.diveCooldown = (3.6 - (g.stage - 1) * 0.18) + Math.random() * 0.9;
      } else {
        g.diveCooldown = Math.max(0.75, 1.8 - (g.stage - 10) * 0.1) + Math.random() * 0.5;
      }
    }

    // Enemy bullets
    for (var ebi = g.enemyBullets.length - 1; ebi >= 0; ebi--) {
      var eb = g.enemyBullets[ebi];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (p.alive && Math.abs(eb.x - p.x) < 10 && Math.abs(eb.y - p.y) < 10) {
        g.enemyBullets.splice(ebi, 1);
        killPlayer();
        continue;
      }
      if (eb.y > H + 16 || eb.x < -16 || eb.x > W + 16) {
        g.enemyBullets.splice(ebi, 1);
      }
    }

    // Stage cleared!
    if (aliveCount === 0 && !g.gameOver) {
      g.stage += 1;
      g.bannerText = 'STAGE ' + g.stage;
      g.bannerTimer = 2.0;
      g.enemyBullets = [];
      g.enemies = buildFormation(g.stage);
      g.diveCooldown = 2.6;
      sfx.stageClear();
      sfx.stageStart();
      syncHud();
    }
  }

  /* ---- Rendering ---- */
  function drawFighter(ctx, x, y, dual, shield, t) {
    ctx.save();
    ctx.translate(x, y);

    if (shield) {
      var sp = 0.65 + 0.35 * Math.sin(t * 7);
      ctx.strokeStyle = 'rgba(57,199,232,' + (0.45 + 0.4 * sp) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(57,199,232,0.10)';
      ctx.fill();
    }

    // Thruster flame
    ctx.fillStyle = COLORS.orange;
    ctx.beginPath();
    ctx.moveTo(-4, 11);
    ctx.lineTo(0, 17 + Math.random() * 4);
    ctx.lineTo(4, 11);
    ctx.closePath();
    ctx.fill();

    // Main delta hull
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(6, -2);
    ctx.lineTo(14, 9);
    ctx.lineTo(6, 9);
    ctx.lineTo(4, 12);
    ctx.lineTo(-4, 12);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-14, 9);
    ctx.lineTo(-6, -2);
    ctx.closePath();
    ctx.fill();

    // Wing cannons
    ctx.fillStyle = dual ? COLORS.emerald : COLORS.cyan;
    ctx.fillRect(-13, 2, 3, 7);
    ctx.fillRect(10, 2, 3, 7);
    if (dual) {
      ctx.fillRect(-10, -4, 2, 6);
      ctx.fillRect(8, -4, 2, 6);
    }

    // Cockpit visor
    ctx.fillStyle = COLORS.rose;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(3, 2);
    ctx.lineTo(-3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    var flap = Math.sin(t * 9 + e.col) * 2.2;

    if (e.type === 'boss') {
      var damaged = e.hp === 1;
      var bodyCol = damaged ? COLORS.rose : COLORS.emerald;
      var trimCol = damaged ? COLORS.orange : COLORS.amber;

      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(13, -3 + flap);
      ctx.lineTo(10, 10);
      ctx.lineTo(4, 7);
      ctx.lineTo(0, 12);
      ctx.lineTo(-4, 7);
      ctx.lineTo(-10, 10);
      ctx.lineTo(-13, -3 + flap);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = trimCol;
      ctx.fillRect(-6, -6, 12, 5);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(-4, -4, 3, 3);
      ctx.fillRect(1, -4, 3, 3);
    } else if (e.type === 'butterfly') {
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(12, -5 - flap);
      ctx.lineTo(9, 8 + flap * 0.5);
      ctx.lineTo(0, 5);
      ctx.lineTo(-9, 8 + flap * 0.5);
      ctx.lineTo(-12, -5 - flap);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = COLORS.violet;
      ctx.fillRect(-4, -5, 8, 8);
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(-3, -3, 2, 2);
      ctx.fillRect(1, -3, 2, 2);
    } else {
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(10, -2 + flap * 0.6);
      ctx.lineTo(7, 8);
      ctx.lineTo(-7, 8);
      ctx.lineTo(-10, -2 + flap * 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = COLORS.orange;
      ctx.fillRect(-5, 0, 10, 4);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(-4, -5, 3, 3);
      ctx.fillRect(1, -5, 3, 3);
    }
    ctx.restore();
  }

  function render() {
    var ctx = state.ctx;
    var g = state.game;
    if (!ctx || !g) return;

    ctx.save();
    if (g.shake > 0) {
      var mag = g.shake * 14;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (var si = 0; si < g.stars.length; si++) {
      var st = g.stars[si];
      ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(g.time * 4 + st.phase));
      ctx.fillStyle = st.color;
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }
    ctx.globalAlpha = 1;

    // Powerups (Alpha Dual-Fire Orb & Sigma Shield Orb)
    for (var ui = 0; ui < g.powerups.length; ui++) {
      var pw = g.powerups[ui];
      var isShield = pw.kind === 'shield';
      ctx.save();
      ctx.translate(pw.x, pw.y);
      ctx.fillStyle = isShield ? 'rgba(57,199,232,0.24)' : 'rgba(52,211,153,0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isShield ? COLORS.cyan : COLORS.emerald;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.white;
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isShield ? 'σ' : 'α', 0, 1);
      ctx.restore();
    }

    // Player bullets
    for (var bi = 0; bi < g.bullets.length; bi++) {
      var b = g.bullets[bi];
      ctx.fillStyle = g.player.dualTimer > 0 ? COLORS.emerald : COLORS.cyan;
      ctx.fillRect(b.x - 1.5, b.y - 7, 3, 12);
    }

    // Enemy bullets
    for (var ebi = 0; ebi < g.enemyBullets.length; ebi++) {
      var eb = g.enemyBullets[ebi];
      ctx.fillStyle = COLORS.rose;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(eb.x - 1, eb.y - 1, 2, 2);
    }

    // Enemies
    for (var ei = 0; ei < g.enemies.length; ei++) {
      var e = g.enemies[ei];
      if (e.alive) drawEnemy(ctx, e, g.time);
    }

    // Player
    var p = g.player;
    if (p.alive) {
      var blink = p.invuln > 0 && Math.floor(g.time * 14) % 2 === 0;
      if (!blink) drawFighter(ctx, p.x, p.y, p.dualTimer > 0, p.shield, g.time);
    }

    // Particles
    for (var pi = 0; pi < g.particles.length; pi++) {
      var pt = g.particles[pi];
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Popups
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (var qi = 0; qi < g.popups.length; qi++) {
      var pp = g.popups[qi];
      ctx.globalAlpha = Math.min(1, pp.life * 1.4);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
    }
    ctx.globalAlpha = 1;

    // Dual-fire HUD bar on canvas
    if (p.dualTimer > 0 && !g.gameOver) {
      ctx.fillStyle = 'rgba(52,211,153,0.18)';
      ctx.fillRect(14, H - 14, 110, 5);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillRect(14, H - 14, 110 * (p.dualTimer / 18), 5);
      ctx.fillStyle = COLORS.emerald;
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('DUAL FIRE', 14, H - 20);
    }

    // Stage banner
    if (g.bannerTimer > 0 && !g.gameOver) {
      ctx.fillStyle = 'rgba(5,11,17,0.72)';
      ctx.fillRect(0, H * 0.44 - 28, W, 56);
      ctx.fillStyle = COLORS.cyan;
      ctx.font = '800 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.bannerText, W / 2, H * 0.44);
    }

    // Game Over overlay
    if (g.gameOver) {
      ctx.fillStyle = 'rgba(5,11,17,0.8)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.rose;
      ctx.font = '800 30px "JetBrains Mono", monospace';
      ctx.fillText('GAME OVER', W / 2, H * 0.40);
      ctx.fillStyle = COLORS.white;
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText('SCORE: ' + g.score + '   HI: ' + state.hiScore, W / 2, H * 0.48);
      ctx.fillStyle = COLORS.emerald;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText('PRESS ENTER OR SPACE TO PLAY AGAIN', W / 2, H * 0.56);
    }

    ctx.restore();
  }

  function loop(now) {
    if (!state.open) return;
    if (!state.lastTime) state.lastTime = now;
    var dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;
    update(dt);
    render();
    state.raf = requestAnimationFrame(loop);
  }

  /* ---- Input & Lifecycle ---- */
  function onKeyDown(e) {
    if (!state.open) return;
    ensureAudio();
    var k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      e.preventDefault();
      state.keys.left = true;
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      e.preventDefault();
      state.keys.right = true;
    } else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') {
      e.preventDefault();
      if (state.game && state.game.gameOver && state.game.overTimer > 0.35 && k === ' ') {
        newGame();
        return;
      }
      state.keys.fire = true;
    } else if (k === 'ArrowDown') {
      e.preventDefault();
    } else if (k === 'Enter' && state.game && state.game.gameOver) {
      e.preventDefault();
      newGame();
    }
  }

  function onKeyUp(e) {
    if (!state.open) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') state.keys.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') state.keys.right = false;
    else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') state.keys.fire = false;
  }

  function bindTouch(btn, key) {
    function down(e) {
      e.preventDefault();
      ensureAudio();
      state.touch[key] = true;
      btn.classList.add('is-down');
      if (key === 'fire' && state.game && state.game.gameOver && state.game.overTimer > 0.35) {
        newGame();
      }
    }
    function up(e) {
      if (e) e.preventDefault();
      state.touch[key] = false;
      btn.classList.remove('is-down');
    }
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  }

  function buildOverlay() {
    injectStyles();
    var ov = document.createElement('div');
    ov.id = OVERLAY_ID;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Quantum Galaga Arcade');

    ov.innerHTML = [
      '<div class="qeg-shell">',
      '  <div class="qeg-hud">',
      '    <div class="qeg-brand"><span class="qeg-brand-dot"></span>QUANTUM GALAGA</div>',
      '    <div class="qeg-stats">',
      '      <span class="qeg-stat"><b>SCORE</b><span id="qeg-score">0</span></span>',
      '      <span class="qeg-stat qeg-stat-hi"><b>HI</b><span id="qeg-hi">0</span></span>',
      '      <span class="qeg-stat"><b>STAGE</b><span id="qeg-stage">1</span></span>',
      '      <span class="qeg-stat"><b>LIVES</b><span id="qeg-lives">4</span></span>',
      '    </div>',
      '    <div class="qeg-actions">',
      '      <button type="button" class="qeg-btn" id="qeg-mute" aria-pressed="false">SFX ON</button>',
      '      <button type="button" class="qeg-btn" id="qeg-close">Close (Esc)</button>',
      '    </div>',
      '  </div>',
      '  <div class="qeg-stage-wrap">',
      '    <canvas class="qeg-canvas" id="qeg-canvas"></canvas>',
      '  </div>',
      '  <div class="qeg-touch">',
      '    <div class="qeg-dpad">',
      '      <button type="button" class="qeg-tbtn" id="qeg-left" aria-label="Move Left">&#9664;</button>',
      '      <button type="button" class="qeg-tbtn" id="qeg-right" aria-label="Move Right">&#9654;</button>',
      '    </div>',
      '    <button type="button" class="qeg-tbtn qeg-tfire" id="qeg-fire">FIRE</button>',
      '  </div>',
      '  <div class="qeg-hint">Move: &larr;/&rarr; or A/D &nbsp;&middot;&nbsp; Fire: Space / &uarr; / W &nbsp;&middot;&nbsp; Catch &alpha; Dual Fire &amp; &sigma; Shield orbs</div>',
      '</div>'
    ].join('');

    document.body.appendChild(ov);

    var canvas = document.getElementById('qeg-canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    state.overlay = ov;
    state.canvas = canvas;
    state.ctx = ctx;
    state.hud = {
      score: document.getElementById('qeg-score'),
      hi: document.getElementById('qeg-hi'),
      stage: document.getElementById('qeg-stage'),
      lives: document.getElementById('qeg-lives')
    };

    var muteBtn = document.getElementById('qeg-mute');
    muteBtn.addEventListener('click', function () {
      state.muted = !state.muted;
      muteBtn.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
      muteBtn.textContent = state.muted ? 'SFX OFF' : 'SFX ON';
      if (state.outGain && state.audioCtx) {
        try {
          state.outGain.gain.setTargetAtTime(state.muted ? 0 : 0.78, state.audioCtx.currentTime, 0.01);
        } catch (e) {}
      }
      if (!state.muted) ensureAudio();
    });

    document.getElementById('qeg-close').addEventListener('click', close);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) close();
    });

    bindTouch(document.getElementById('qeg-left'), 'left');
    bindTouch(document.getElementById('qeg-right'), 'right');
    bindTouch(document.getElementById('qeg-fire'), 'fire');
  }

  function open() {
    if (state.open) {
      ensureAudio();
      newGame();
      return;
    }
    state.open = true;
    state.prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    state.keys.left = false;
    state.keys.right = false;
    state.keys.fire = false;
    state.touch.left = false;
    state.touch.right = false;
    state.touch.fire = false;

    ensureAudio();
    buildOverlay();
    newGame();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    state.lastTime = 0;
    state.raf = requestAnimationFrame(loop);
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    if (state.raf) {
      cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.body.style.overflow = state.prevOverflow || '';
    if (state.audioCtx && state.audioCtx.state === 'running') {
      try { state.audioCtx.suspend(); } catch (e) {}
    }
    if (state.overlay && state.overlay.parentNode) {
      state.overlay.parentNode.removeChild(state.overlay);
    }
    state.overlay = null;
    state.canvas = null;
    state.ctx = null;
    state.hud = {};
  }

  window.QuantumGalaga = { open: open, close: close };

  if (window.__qeGalagaPendingOpen) {
    window.__qeGalagaPendingOpen = false;
    open();
  }
})();
