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
    outGain: null,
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
      '.qeg-share-x{position:absolute;left:50%;bottom:17%;transform:translateX(-50%);z-index:5;display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:999px;border:1px solid rgba(57,199,232,0.55);background:rgba(7,18,30,0.92);color:#F1F6FC;font-family:"JetBrains Mono",monospace;font-size:12px;font-weight:800;letter-spacing:0.04em;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,0.55);transition:background .15s,border-color .15s,transform .15s;}',
      '.qeg-share-x:hover{background:rgba(57,199,232,0.22);border-color:#39C7E8;transform:translateX(-50%) translateY(-1px);}',
      '.qeg-share-x[hidden]{display:none;}',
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
    Bb3: 233.08, C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, G4: 392.00, Ab4: 415.30, A4: 440.00,
    Bb4: 466.16, C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00,
    Bb5: 932.33, C6: 1046.50, D6: 1174.66, F6: 1396.91
  };

  function playNoteSeq(lead, harm, bass, stepSec, leadVol, harmVol, bassVol) {
    var t = 0;
    for (var i = 0; i < lead.length; i++) {
      wsgNote('wOrgan', lead[i][0], lead[i][1] * stepSec * 0.88, leadVol || 0.085, t);
      if (harm && harm[i]) {
        wsgNote('wPulse', harm[i][0], harm[i][1] * stepSec * 0.84, harmVol || 0.052, t);
      }
      t += lead[i][1] * stepSec;
    }
    if (bass) {
      var tb = 0;
      for (var j = 0; j < bass.length; j++) {
        wsgNote('wTri', bass[j][0], bass[j][1] * stepSec * 0.88, bassVol || 0.09, tb);
        tb += bass[j][1] * stepSec;
      }
    }
  }

  var sfx = {
    startFanfare: function () {
      // 1981 Galaga Game Start Theme in Bb Major (~186 BPM, 3 WSG channels)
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
      playNoteSeq(lead, harm, bass, 0.088, 0.085, 0.052, 0.095);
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
    tractorBeam: function () {
      var ctx = ensureAudio();
      if (!ctx || !state.masterGain || !state.waves) return;
      try {
        var now = ctx.currentTime;
        var dur = 0.23;
        var oscA = ctx.createOscillator();
        var oscB = ctx.createOscillator();
        oscA.setPeriodicWave(state.waves.wOrgan);
        oscB.setPeriodicWave(state.waves.wSine);
        oscA.frequency.setValueAtTime(340, now);
        oscA.frequency.linearRampToValueAtTime(510, now + dur * 0.5);
        oscA.frequency.linearRampToValueAtTime(310, now + dur);
        oscB.frequency.setValueAtTime(352, now);
        oscB.frequency.linearRampToValueAtTime(526, now + dur * 0.5);
        oscB.frequency.linearRampToValueAtTime(322, now + dur);

        var lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 26;
        var lfoGain = ctx.createGain();
        lfoGain.gain.value = 46;
        lfo.connect(lfoGain);
        lfoGain.connect(oscA.frequency);
        lfoGain.connect(oscB.frequency);

        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.002, now);
        gain.gain.linearRampToValueAtTime(0.072, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        oscA.connect(gain);
        oscB.connect(gain);
        gain.connect(state.masterGain);
        lfo.start(now);
        oscA.start(now);
        oscB.start(now);
        lfo.stop(now + dur + 0.02);
        oscA.stop(now + dur + 0.02);
        oscB.stop(now + dur + 0.02);
      } catch (e) {}
    },
    fighterCaptured: function () {
      var lead = [
        [NOTE.F5, 1.1], [NOTE.Eb5, 1.1], [NOTE.D5, 1.1], [NOTE.C5, 1.1],
        [NOTE.Bb4, 1.3], [NOTE.Ab4, 1.3], [NOTE.G4, 1.3], [NOTE.F4, 2.2]
      ];
      var harm = [
        [NOTE.D5, 1.1], [NOTE.C5, 1.1], [NOTE.Bb4, 1.1], [NOTE.A4, 1.1],
        [NOTE.G4, 1.3], [NOTE.F4, 1.3], [NOTE.Eb4, 1.3], [NOTE.D4, 2.2]
      ];
      var bass = [
        [NOTE.Bb3, 2.2], [NOTE.F3, 2.2], [NOTE.Eb3, 2.6], [NOTE.Bb2, 3.5]
      ];
      playNoteSeq(lead, harm, bass, 0.115, 0.09, 0.055, 0.095);
    },
    fighterRescued: function () {
      var lead = [
        [NOTE.Bb4, 0.9], [NOTE.D5, 0.9], [NOTE.F5, 0.9], [NOTE.Bb5, 1.4],
        [NOTE.G5, 0.9], [NOTE.Bb5, 0.9], [NOTE.C6, 1.1], [NOTE.D6, 2.4]
      ];
      var harm = [
        [NOTE.F4, 0.9], [NOTE.Bb4, 0.9], [NOTE.D5, 0.9], [NOTE.F5, 1.4],
        [NOTE.Eb5, 0.9], [NOTE.G5, 0.9], [NOTE.A5, 1.1], [NOTE.Bb5, 2.4]
      ];
      var bass = [
        [NOTE.Bb2, 1.8], [NOTE.F3, 1.8], [NOTE.Eb3, 1.8], [NOTE.F3, 1.1], [NOTE.Bb3, 2.4]
      ];
      playNoteSeq(lead, harm, bass, 0.092, 0.09, 0.058, 0.09);
    },
    challengingStart: function () {
      var lead = [
        [NOTE.F4, 1], [NOTE.Bb4, 1], [NOTE.C5, 1], [NOTE.D5, 1.4],
        [NOTE.C5, 0.9], [NOTE.D5, 0.9], [NOTE.Eb5, 1], [NOTE.F5, 1.8],
        [NOTE.D5, 1], [NOTE.F5, 1], [NOTE.Bb5, 2.2]
      ];
      var harm = [
        [NOTE.D4, 1], [NOTE.F4, 1], [NOTE.A4, 1], [NOTE.Bb4, 1.4],
        [NOTE.A4, 0.9], [NOTE.Bb4, 0.9], [NOTE.C5, 1], [NOTE.D5, 1.8],
        [NOTE.Bb4, 1], [NOTE.D5, 1], [NOTE.F5, 2.2]
      ];
      var bass = [
        [NOTE.Bb2, 2], [NOTE.F3, 2], [NOTE.Eb3, 2], [NOTE.F3, 2.6], [NOTE.Bb2, 4.2]
      ];
      playNoteSeq(lead, harm, bass, 0.085, 0.085, 0.052, 0.085);
    },
    challengingEnd: function (isPerfect) {
      if (isPerfect) {
        var perfLead = [
          [NOTE.Bb4, 0.9], [NOTE.D5, 0.9], [NOTE.F5, 0.9], [NOTE.Bb5, 0.9],
          [NOTE.D6, 1.2], [NOTE.C6, 0.9], [NOTE.D6, 0.9], [NOTE.F6, 2.6]
        ];
        var perfHarm = [
          [NOTE.F4, 0.9], [NOTE.Bb4, 0.9], [NOTE.D5, 0.9], [NOTE.F5, 0.9],
          [NOTE.Bb5, 1.2], [NOTE.A5, 0.9], [NOTE.Bb5, 0.9], [NOTE.D6, 2.6]
        ];
        playNoteSeq(perfLead, perfHarm, [[NOTE.Bb2, 3.6], [NOTE.F3, 2.2], [NOTE.Bb3, 3.4]], 0.09, 0.09, 0.058, 0.09);
      } else {
        var notes = [NOTE.F4, NOTE.Bb4, NOTE.D5, NOTE.F5];
        for (var i = 0; i < notes.length; i++) {
          wsgNote('wOrgan', notes[i], i === 3 ? 0.24 : 0.09, 0.08, i * 0.085);
          wsgNote('wTri', notes[i] * 0.5, i === 3 ? 0.24 : 0.09, 0.06, i * 0.085);
        }
      }
    },
    bonusChime: function () {
      wsgNote('wPulse', NOTE.D5, 0.07, 0.075, 0);
      wsgNote('wPulse', NOTE.F5, 0.07, 0.08, 0.06);
      wsgNote('wOrgan', NOTE.Bb5, 0.16, 0.09, 0.12);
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

  /* ---- Game Factory & Helpers ---- */
  function isChallengingStage(stageNum) {
    return stageNum >= 3 && (stageNum - 3) % 4 === 0;
  }

  // Dynamic 1981 Namco-style Difficulty Rank (0.0 .. 1.0), gently phased in after Stage 2
  function computeRank(g) {
    if (!g) return 0;
    var stageEase = Math.min(1, Math.max(0, (g.stage - 2) / 6));
    var acc = g.shotsFired >= 16 ? (g.shotsHit / g.shotsFired) : 0.45;
    var accFactor = Math.max(0, Math.min(1, (acc - 0.40) / 0.50));
    var streakFactor = Math.min(1, (g.streakStages || 0) / 6);
    var dualBoost = (g.player && g.player.dualPermanent) ? 0.12 : 0;
    return Math.max(0, Math.min(1, (accFactor * 0.40 + streakFactor * 0.36 + dualBoost) * stageEase));
  }

  function getRankTitle(accPct, stageNum) {
    if (stageNum >= 15 && accPct >= 75) return 'GALAGA GRANDMASTER';
    if (accPct >= 75) return 'ACE PILOT';
    if (accPct >= 58) return 'WING COMMANDER';
    if (accPct >= 42) return 'STAR FIGHTER';
    return 'CADET';
  }

  function createStars() {
    var stars = [];
    for (var i = 0; i < 90; i++) {
      var layer = (i % 3) + 1;
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        speed: layer === 1 ? 26 : (layer === 2 ? 52 : 90),
        size: layer === 3 ? 2 : 1.4,
        phase: Math.random() * Math.PI * 2,
        color: i % 7 === 0 ? COLORS.cyan : (i % 11 === 0 ? COLORS.rose : (i % 13 === 0 ? COLORS.emerald : (i % 17 === 0 ? COLORS.amber : COLORS.white)))
      });
    }
    return stars;
  }

  function findEnemyById(g, id) {
    for (var i = 0; i < g.enemies.length; i++) {
      if (g.enemies[i].id === id) return g.enemies[i];
    }
    return null;
  }

  function getCapturedShipPos(boss) {
    return { x: boss.x, y: boss.y - 26 };
  }

  function buildFormation(g, stageNum) {
    var enemies = [];
    var cols = 8;
    var rows = stageNum <= 2 ? 3 : (stageNum <= 5 ? 4 : 5);
    var gapX = 44;
    var gapY = 34;
    var startX = (W - (cols - 1) * gapX) / 2;
    var startY = 82;
    var diveDur = stageNum <= 10
      ? 4.4 - (stageNum - 1) * 0.14
      : Math.max(2.0, 3.0 - (stageNum - 10) * 0.1);

    var orderIdx = 0;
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
        } else if (stageNum <= 5) {
          type = r === 1 ? 'butterfly' : 'bee';
        } else {
          type = r <= 2 ? 'butterfly' : 'bee';
        }

        var hp = type === 'boss' ? 2 : 1;
        var basePts = type === 'boss' ? 150 : (type === 'butterfly' ? 80 : 50);
        var enterWave = (r < 2 ? (c < 4 ? 0 : 1) : (c < 4 ? 2 : 3));
        var enterSide = (enterWave % 2 === 0) ? -1 : 1;
        var waveOrder = Math.floor(orderIdx / 2);
        orderIdx++;

        enemies.push({
          id: g.nextEnemyId++,
          row: r,
          col: c,
          type: type,
          hp: hp,
          maxHp: hp,
          basePts: basePts,
          hx: startX + c * gapX,
          hy: startY + r * gapY,
          x: enterSide < 0 ? -30 : W + 30,
          y: -30,
          entering: true,
          enterT: 0,
          enterDur: 0.92,
          enterDelay: enterWave * 0.34 + (waveOrder % 4) * 0.085,
          enterWave: enterWave,
          enterSide: enterSide,
          state: 'formation', // 'formation' | 'diving' | 'returning' | 'tractor_approach' | 'tractor_beam' | 'tractor_pull'
          diveT: 0,
          diveDur: diveDur,
          diveStartX: 0,
          diveStartY: 0,
          diveSide: c < 4 ? 1 : -1,
          diveAmp: 58 + (c % 3) * 22,
          shotsLeft: 1,
          angle: 0,
          alive: true,
          hasCaptured: false,
          beamTimer: 0,
          beamPhase: 0,
          beamTargetX: 0,
          beamTargetY: 0,
          beamSfxTimer: 0,
          pullT: 0,
          pullStartX: 0,
          pullStartY: 0,
          escortIds: [],
          escortCount: 0,
          escortOf: 0,
          escortOffsetX: 0,
          escortOffsetY: 0
        });
      }
    }
    return enemies;
  }

  var CHALLENGING_PER_WAVE = 24;
  var CHALLENGING_WAVES = 5;
  var CHALLENGING_TOTAL = CHALLENGING_PER_WAVE * CHALLENGING_WAVES;

  var BONUS_ALIENS = {
    scorpion:   { label: 'SCORPION',   pts: 150, squadBonus: 1000, color: COLORS.rose },
    bosconian:  { label: 'BOSCONIAN',  pts: 160, squadBonus: 2000, color: COLORS.emerald },
    galaxian:   { label: 'GALAXIAN',   pts: 200, squadBonus: 3000, color: COLORS.amber },
    dragonfly:  { label: 'DRAGONFLY',  pts: 160, squadBonus: 1500, color: COLORS.cyan },
    satellite:  { label: 'SATELLITE',  pts: 160, squadBonus: 2000, color: COLORS.violet },
    enterprise: { label: 'ENTERPRISE', pts: 200, squadBonus: 3000, color: COLORS.white }
  };

  function pickMorphType(stageNum) {
    if (stageNum <= 3) return 'scorpion';
    if (stageNum <= 5) return Math.random() < 0.5 ? 'scorpion' : 'bosconian';
    if (stageNum <= 7) return Math.random() < 0.5 ? 'bosconian' : 'galaxian';
    var pool = ['scorpion', 'bosconian', 'galaxian', 'dragonfly', 'satellite', 'enterprise'];
    return pool[(stageNum + Math.floor(Math.random() * pool.length)) % pool.length];
  }

  function spawnChallengingWave(g, waveIdx) {
    var enemies = [];
    g.challengingWaveHits = 0;
    var chalCycle = Math.floor((g.stage - 3) / 4) % 4;
    for (var i = 0; i < CHALLENGING_PER_WAVE; i++) {
      var type;
      if (chalCycle === 0) {
        // Challenging Stage 1 (Stage 3): Bees, Butterflies, Bosses & Scorpions
        if (waveIdx === 0) type = 'bee';
        else if (waveIdx === 1) type = 'butterfly';
        else if (waveIdx === 2) type = (i % 3 === 0) ? 'boss' : 'scorpion';
        else if (waveIdx === 3) type = 'scorpion';
        else type = (i % 3 === 0) ? 'boss' : 'butterfly';
      } else if (chalCycle === 1) {
        // Challenging Stage 2 (Stage 7): Dragonflies, Bosconians & Bosses
        if (waveIdx === 0) type = 'dragonfly';
        else if (waveIdx === 1) type = 'bosconian';
        else if (waveIdx === 2) type = (i % 3 === 0) ? 'boss' : 'dragonfly';
        else if (waveIdx === 3) type = 'bosconian';
        else type = (i % 3 === 0) ? 'boss' : 'dragonfly';
      } else if (chalCycle === 2) {
        // Challenging Stage 3 (Stage 11): Galaxian Flagships, Satellites & Enterprises
        if (waveIdx === 0) type = 'galaxian';
        else if (waveIdx === 1) type = 'satellite';
        else if (waveIdx === 2) type = (i % 3 === 0) ? 'boss' : 'galaxian';
        else if (waveIdx === 3) type = 'enterprise';
        else type = (i % 2 === 0) ? 'enterprise' : 'satellite';
      } else {
        // Challenging Stage 4+ (Stage 15+): All-star rotation of all bonus aliens
        var mix = ['scorpion', 'dragonfly', 'bosconian', 'satellite', 'galaxian', 'enterprise'];
        type = (i % 4 === 0) ? 'boss' : mix[(waveIdx + i) % mix.length];
      }
      enemies.push({
        id: g.nextEnemyId++,
        row: i % 3,
        col: i,
        type: type,
        hp: 1,
        maxHp: 1,
        basePts: 100,
        x: -120,
        y: -120,
        entering: false,
        state: 'challenging',
        chalWave: waveIdx,
        chalIdx: i,
        chalT: -Math.floor(i / 2) * 0.10 - (i % 2) * 0.035,
        chalDur: waveIdx >= 3 ? 3.5 : 3.85,
        angle: 0,
        alive: true
      });
    }
    g.enemies = enemies;
  }

  function evalChallengingPath(waveIdx, t, idx) {
    var x, y;
    var u = Math.max(0, Math.min(1, t));
    var lane = ((idx % 3) - 1) * 26;
    if (waveIdx === 0) {
      // Left-to-right high loop-de-loop (3 parallel lanes)
      x = -26 + u * (W + 52) + Math.sin(u * Math.PI * 2) * 52;
      y = 95 + lane + Math.sin(u * Math.PI) * 215 - Math.sin(u * Math.PI * 2) * 68;
    } else if (waveIdx === 1) {
      // Right-to-left swooping figure-8 (3 parallel lanes)
      x = W + 26 - u * (W + 52) + Math.sin(u * Math.PI * 2) * 64;
      y = 110 + lane + Math.sin(u * Math.PI) * 240 + Math.sin(u * Math.PI * 3) * 42;
    } else if (waveIdx === 2) {
      // Dual crossing streams from top-left and top-right
      var dir = (idx % 2 === 0) ? 1 : -1;
      var startX = dir > 0 ? -24 : W + 24;
      x = startX + dir * u * (W + 48) + Math.sin(u * Math.PI * 2) * 44 * dir;
      y = 65 + lane + Math.sin(u * Math.PI) * 285;
    } else if (waveIdx === 3) {
      // Center-outward sweeping diamond arc
      var side = (idx % 2 === 0) ? -1 : 1;
      x = W / 2 + side * (Math.sin(u * Math.PI * 1.15) * (W * 0.44) + u * 80) + lane * 0.6;
      y = -20 + u * 370 - Math.sin(u * Math.PI * 2) * 58;
    } else {
      // Fast twin S-curves from both sides
      var sDir = (idx < CHALLENGING_PER_WAVE / 2) ? 1 : -1;
      var sStart = sDir > 0 ? -28 : W + 28;
      x = sStart + sDir * u * (W + 56);
      y = 200 + lane + Math.sin(u * Math.PI * 2.5) * 140;
    }
    return { x: x, y: Math.max(24, Math.min(H - 115, y)) };
  }

  function evalEntryPos(e, slotX, slotY, t) {
    var u = Math.max(0, Math.min(1, t));
    var inv = 1 - u;
    var startX = e.enterSide < 0 ? -28 : W + 28;
    var startY = e.enterWave < 2 ? -24 : 18;
    var ctrlX = W * 0.5 + e.enterSide * 135;
    var ctrlY = e.enterWave < 2 ? 290 : 350;
    var loop = Math.sin(u * Math.PI) * (e.enterWave % 2 === 0 ? 48 : -48);
    var x = inv * inv * startX + 2 * inv * u * ctrlX + u * u * slotX + loop * inv;
    var y = inv * inv * startY + 2 * inv * u * ctrlY + u * u * slotY;
    return { x: x, y: y };
  }

  function evalDivePos(diveStartX, diveStartY, targetX, diveSide, diveAmp, u) {
    var curve = Math.sin(u * Math.PI * 2.2) * diveAmp * diveSide;
    var x = Math.max(18, Math.min(W - 18, diveStartX + (targetX - diveStartX) * Math.min(1, u * 1.1) + curve));
    var y = diveStartY + u * (H - diveStartY + 55);
    return { x: x, y: y };
  }

  function startStage(g, stageNum, isInitial) {
    if (!isInitial) {
      g.streakStages = (g.streakStages || 0) + 1;
      g.starWarp = 1.4;
    } else {
      g.streakStages = 0;
      g.starWarp = 0;
    }
    g.stage = stageNum;
    g.bullets = [];
    g.enemyBullets = [];
    g.powerups = [];
    g.rogueFighters = [];
    g.rescuedShip = null;

    if (isChallengingStage(stageNum)) {
      g.isChallenging = true;
      g.challengingWave = 0;
      g.challengingTotal = CHALLENGING_TOTAL;
      g.challengingHits = 0;
      g.challengingWaveHits = 0;
      g.challengingPhase = 'intro';
      g.challengingTimer = 1.9;
      g.challengingBonus = 0;
      g.enemies = [];
      g.bannerText = 'CHALLENGING STAGE';
      g.bannerSub = CHALLENGING_TOTAL + ' TARGETS · NO ENEMY FIRE';
      g.bannerTimer = 1.9;
      sfx.challengingStart();
    } else {
      g.isChallenging = false;
      g.enemies = buildFormation(g, stageNum);
      g.morphsLeft = stageNum >= 2 ? (stageNum >= 6 ? 2 : 1) : 0;
      g.nextSquadId = 1;
      g.squads = {};
      g.diveCooldown = 2.6;
      g.tractorCooldown = stageNum === 1 ? 6.5 : 10 + Math.random() * 5;
      g.bannerText = 'STAGE ' + stageNum;
      g.bannerSub = '';
      g.bannerTimer = 2.0;
      if (isInitial) {
        sfx.startFanfare();
      } else {
        sfx.stageClear();
        sfx.stageStart();
      }
    }
    syncHud();
  }

  function newGame() {
    var g = {
      score: 0,
      stage: 1,
      lives: 4,
      nextExtraLife: 10000,
      nextEnemyId: 1,
      time: 0,
      shotsFired: 0,
      shotsHit: 0,
      bannerText: '',
      bannerSub: '',
      bannerTimer: 0,
      gameOver: false,
      overTimer: 0,
      shake: 0,
      stars: createStars(),
      player: {
        x: W / 2,
        y: H - 56,
        w: 28,
        h: 24,
        speed: 300,
        cooldown: 0,
        invuln: 2.2,
        dualTimer: 0,
        dualPermanent: false,
        shield: false,
        alive: true,
        respawnTimer: 0
      },
      bullets: [],
      enemyBullets: [],
      powerups: [],
      rogueFighters: [],
      rescuedShip: null,
      particles: [],
      popups: [],
      enemies: [],
      swayPhase: 0,
      diveCooldown: 2.6,
      tractorCooldown: 6.5,
      pulseTimer: 0.6,
      pulseStep: 0,
      isChallenging: false,
      challengingWave: 0,
      challengingTotal: CHALLENGING_TOTAL,
      challengingHits: 0,
      challengingWaveHits: 0,
      challengingPhase: '',
      challengingTimer: 0,
      challengingBonus: 0
    };
    state.game = g;
    if (state.hud.shareX) state.hud.shareX.hidden = true;
    startStage(g, 1, true);
  }

  function addScore(pts) {
    var g = state.game;
    g.score += pts;
    while (g.score >= g.nextExtraLife) {
      g.lives += 1;
      g.nextExtraLife += 25000;
      if (g.player) {
        spawnPopup(g.player.x, g.player.y - 28, '1UP!', COLORS.emerald);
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
    var permDual = !!p.dualPermanent;
    var orbDual = p.dualTimer > 0;
    var isDual = permDual || orbDual;
    var maxActive = (permDual && orbDual) ? 8 : (isDual ? 6 : 4);
    if (g.bullets.length >= maxActive) return;

    if (permDual) {
      g.bullets.push({ x: p.x - 14, y: p.y - 14, vy: -600 });
      g.bullets.push({ x: p.x + 14, y: p.y - 14, vy: -600 });
      g.shotsFired += 2;
      p.cooldown = orbDual ? 0.11 : 0.135;
    } else if (orbDual) {
      g.bullets.push({ x: p.x - 9, y: p.y - 12, vy: -600 });
      g.bullets.push({ x: p.x + 9, y: p.y - 12, vy: -600 });
      g.shotsFired += 2;
      p.cooldown = 0.13;
    } else {
      g.bullets.push({ x: p.x, y: p.y - 14, vy: -600 });
      g.shotsFired += 1;
      p.cooldown = 0.14;
    }
    sfx.shoot(isDual);
  }

  function triggerTractorBeam() {
    var g = state.game;
    var p = g.player;
    if (g.isChallenging || g.gameOver || !p.alive || p.dualPermanent || g.lives <= 1 || g.rescuedShip) {
      return false;
    }

    var bosses = [];
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (!e.alive) continue;
      if (e.state === 'tractor_approach' || e.state === 'tractor_beam' || e.state === 'tractor_pull') {
        return false;
      }
      if (e.hasCaptured) return false;
      if (e.type === 'boss' && !e.entering && e.state === 'formation') {
        bosses.push(e);
      }
    }
    if (!bosses.length) return false;

    var boss = bosses[Math.floor(Math.random() * bosses.length)];
    boss.state = 'tractor_approach';
    boss.beamTargetX = Math.max(82, Math.min(W - 82, p.x + (Math.random() - 0.5) * 70));
    boss.beamTargetY = H - 195;
    boss.beamTimer = 0;
    boss.beamPhase = 0;
    boss.beamSfxTimer = 0;
    sfx.dive();
    return true;
  }

  function triggerDive() {
    var g = state.game;
    if (g.isChallenging) return;
    var maxDivers = g.stage <= 4 ? 1 : (g.stage <= 8 ? 2 : (g.stage <= 12 ? 3 : 4));
    var activeDivers = 0;
    var candidates = [];
    var i, e;
    for (i = 0; i < g.enemies.length; i++) {
      e = g.enemies[i];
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
    pick.escortIds = [];
    pick.escortCount = 0;
    pick.escortOf = 0;

    if (g.stage <= 2) {
      pick.shotsLeft = Math.random() < 0.5 ? 1 : 0;
    } else if (g.stage <= 8) {
      pick.shotsLeft = 1;
    } else if (g.stage <= 10) {
      pick.shotsLeft = Math.random() < 0.5 ? 2 : 1;
    } else {
      pick.shotsLeft = 2;
    }

    // Authentic 1981 Boss Dive Formation with up to 2 Butterfly escorts
    if (pick.type === 'boss') {
      var butterflies = [];
      for (i = 0; i < candidates.length; i++) {
        if (candidates[i].id !== pick.id && candidates[i].type === 'butterfly') {
          butterflies.push(candidates[i]);
        }
      }
      butterflies.sort(function (a, b) {
        return Math.abs(a.x - pick.x) - Math.abs(b.x - pick.x);
      });
      var escorts = butterflies.slice(0, 2);
      pick.escortCount = escorts.length;
      for (i = 0; i < escorts.length; i++) {
        var esc = escorts[i];
        pick.escortIds.push(esc.id);
        esc.state = 'diving';
        esc.diveT = 0;
        esc.escortOf = pick.id;
        esc.escortOffsetX = escorts.length === 2 ? (i === 0 ? -34 : 34) : (esc.x < pick.x ? -34 : 34);
        esc.escortOffsetY = -26;
        esc.diveStartX = pick.x;
        esc.diveStartY = pick.y;
        esc.diveDur = pick.diveDur;
        esc.diveSide = pick.diveSide;
        esc.diveAmp = pick.diveAmp;
        esc.shotsLeft = g.stage <= 2 ? 0 : 1;
      }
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

    if (p.dualPermanent) {
      p.dualPermanent = false;
      p.invuln = 1.9;
      g.shake = 0.24;
      spawnBurst(p.x + 14, p.y, COLORS.orange, 22);
      spawnBurst(p.x + 14, p.y, COLORS.cyan, 14);
      spawnPopup(p.x, p.y - 24, 'SINGLE FIGHTER', COLORS.amber);
      sfx.hit(true);
      return;
    }

    p.alive = false;
    p.dualTimer = 0;
    g.streakStages = 0;
    g.lives -= 1;
    g.shake = 0.38;
    spawnBurst(p.x, p.y, COLORS.cyan, 28);
    spawnBurst(p.x, p.y, COLORS.orange, 18);
    sfx.playerDie();
    syncHud();
    if (g.lives <= 0) {
      g.gameOver = true;
      g.overTimer = 0;
      if (state.hud.shareX) {
        var accNum = g.shotsFired > 0 ? (g.shotsHit / g.shotsFired) * 100 : 0;
        var rankTitle = getRankTitle(accNum, g.stage);
        var shareMsg = 'Just scored ' + g.score.toLocaleString() + ' (Stage ' + g.stage + ' \u00B7 ' + rankTitle + ') in after-hours mode on https://www.quantumedgealpha.com \u2014 if you know, you know.';
        state.hud.shareX.href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(shareMsg);
        state.hud.shareX.hidden = false;
      }
      sfx.gameOver();
    } else {
      p.respawnTimer = 1.35;
    }
  }

  function handleEnemyDestroyed(g, e) {
    var p = g.player;
    e.alive = false;
    var pts = e.basePts;
    var popColor = e.type === 'boss' ? COLORS.emerald : COLORS.amber;

    if (g.isChallenging) {
      pts = 100;
      g.challengingHits += 1;
      g.challengingWaveHits += 1;
      addScore(pts);
      spawnBurst(e.x, e.y, COLORS.cyan, 14);
      spawnPopup(e.x, e.y, '+100', COLORS.amber);
      sfx.hit(e.type === 'boss');
      if (g.challengingWaveHits === CHALLENGING_PER_WAVE) {
        addScore(2500);
        spawnPopup(W / 2, H * 0.32, 'WAVE CLEAR +2500!', COLORS.emerald);
        sfx.bonusChime();
      }
      return;
    }

    var isDivingKill = e.state === 'diving' || e.state === 'tractor_approach' || e.state === 'tractor_beam' || e.state === 'tractor_pull';
    var bonusMeta = BONUS_ALIENS[e.type];
    if (bonusMeta) {
      pts = bonusMeta.pts;
      popColor = bonusMeta.color;
    } else if (e.type === 'boss') {
      if (isDivingKill) {
        if (e.escortCount >= 2) {
          pts = 1600;
          popColor = COLORS.cyan;
          sfx.bonusChime();
        } else if (e.escortCount === 1) {
          pts = 800;
          popColor = COLORS.amber;
          sfx.bonusChime();
        } else {
          pts = 400;
          popColor = COLORS.emerald;
        }
      } else {
        pts = 150;
      }
    } else if (e.state === 'diving') {
      pts = e.basePts * 2;
    }

    addScore(pts);
    var burstCol = bonusMeta ? bonusMeta.color : (e.type === 'boss' ? COLORS.emerald : (e.type === 'butterfly' ? COLORS.cyan : COLORS.orange));
    spawnBurst(e.x, e.y, burstCol, e.type === 'boss' ? 22 : 14);
    if (pts >= 160 || e.type === 'boss' || bonusMeta) {
      spawnPopup(e.x, e.y, '+' + pts, popColor);
    }

    // Authentic 1981 Morphing Squadron clear bonus (all 3 transformed aliens destroyed)
    if (e.squadId && g.squads && g.squads[e.squadId]) {
      var sq = g.squads[e.squadId];
      sq.kills += 1;
      if (sq.kills >= sq.total) {
        addScore(sq.bonus);
        spawnPopup(e.x, e.y - 18, sq.label + ' +' + sq.bonus + '!', sq.color);
        sfx.bonusChime();
        delete g.squads[e.squadId];
      }
    }

    // Handle captured fighter rescue / rogue behavior when a Boss is destroyed
    if (e.type === 'boss' && e.hasCaptured) {
      e.hasCaptured = false;
      var capPos = getCapturedShipPos(e);
      if (isDivingKill && !g.rescuedShip) {
        g.rescuedShip = { x: capPos.x, y: capPos.y, phase: 'spin', t: 0 };
        g.diveCooldown = Math.max(g.diveCooldown, 2.4);
        g.bannerText = 'FIGHTER RESCUED!';
        g.bannerSub = 'DUAL FIGHTER ENGAGED';
        g.bannerTimer = 1.8;
        addScore(1000);
        spawnPopup(capPos.x, capPos.y - 14, 'RESCUED +1000!', COLORS.emerald);
        sfx.fighterRescued();
      } else {
        g.rogueFighters.push({
          x: capPos.x,
          y: capPos.y,
          vx: (p.x - capPos.x) * 0.45,
          vy: 190,
          angle: Math.PI
        });
        spawnPopup(capPos.x, capPos.y - 12, 'RESCUE IN DIVE!', COLORS.amber);
      }
    }

    // Powerups (drop α orb or σ shield; keep α orbs extra helpful when not already permanently dual)
    if (e.type === 'boss' && (isDivingKill || (g.stage <= 10 && Math.random() < 0.45))) {
      g.powerups.push({ x: e.x, y: e.y, kind: 'dual' });
    } else if (e.type === 'butterfly' && g.stage <= 10 && !p.shield && Math.random() < 0.08) {
      g.powerups.push({ x: e.x, y: e.y, kind: 'shield' });
    }

    sfx.hit(e.type === 'boss');
  }

  function update(dt) {
    var g = state.game;
    if (!g) return;
    if (g.paused && !g.gameOver) return;
    g.time += dt;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.bannerTimer > 0) g.bannerTimer = Math.max(0, g.bannerTimer - dt);
    if (g.starWarp > 0) g.starWarp = Math.max(0, g.starWarp - dt);

    // 3-layer parallax starfield with warp boost between stages
    var starMult = g.starWarp > 0 ? (1 + g.starWarp * 2.2) : 1;
    for (var si = 0; si < g.stars.length; si++) {
      var st = g.stars[si];
      st.y += st.speed * starMult * dt;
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

    // Player movement & firing
    var p = g.player;
    var pad = p.dualPermanent ? 34 : 20;
    if (p.alive) {
      var move = 0;
      if (state.keys.left || state.touch.left) move -= 1;
      if (state.keys.right || state.touch.right) move += 1;
      p.x = Math.max(pad, Math.min(W - pad, p.x + move * p.speed * dt));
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

    // Rescued fighter spin + docking into Dual Fighter
    if (g.rescuedShip) {
      var rs = g.rescuedShip;
      rs.t += dt;
      if (rs.phase === 'spin') {
        if (rs.t >= 0.55) {
          rs.phase = 'dock';
          rs.t = 0;
        }
      } else {
        if (!p.alive) {
          p.alive = true;
          p.x = Math.max(34, Math.min(W - 34, p.x));
          p.invuln = 2.2;
        } else {
          p.x = Math.max(34, Math.min(W - 34, p.x));
        }
        var targetDockX = p.x + 14;
        var targetDockY = p.y;
        var rdx = targetDockX - rs.x;
        var rdy = targetDockY - rs.y;
        var rdist = Math.hypot(rdx, rdy);
        if (rdist < 8) {
          p.dualPermanent = true;
          p.invuln = Math.max(p.invuln, 1.5);
          g.rescuedShip = null;
          spawnPopup(p.x, p.y - 26, 'DUAL FIGHTER!', COLORS.emerald);
        } else {
          var dockSpd = 290;
          rs.x += (rdx / rdist) * dockSpd * dt;
          rs.y += (rdy / rdist) * dockSpd * dt;
        }
      }
    }

    // Player bullets
    for (var bi = g.bullets.length - 1; bi >= 0; bi--) {
      var b = g.bullets[bi];
      b.y += b.vy * dt;
      if (b.y < -12) g.bullets.splice(bi, 1);
    }

    // Powerups (Dual Fire α & Shield σ)
    var catchPad = p.dualPermanent ? 34 : 24;
    for (var ui = g.powerups.length - 1; ui >= 0; ui--) {
      var pw = g.powerups[ui];
      pw.y += 118 * dt;
      if (p.alive && Math.abs(pw.x - p.x) < catchPad && Math.abs(pw.y - p.y) < 24) {
        if (pw.kind === 'shield') {
          p.shield = true;
          addScore(150);
          spawnPopup(p.x, p.y - 20, 'SHIELD UP!', COLORS.cyan);
          sfx.shieldUp();
        } else {
          p.dualTimer = 18;
          addScore(250);
          spawnPopup(p.x, p.y - 20, p.dualPermanent ? 'RAPID DUAL!' : 'DUAL FIRE!', COLORS.emerald);
          sfx.powerup();
        }
        g.powerups.splice(ui, 1);
        continue;
      }
      if (pw.y > H + 20) g.powerups.splice(ui, 1);
    }

    // Challenging Stage state machine
    if (g.isChallenging) {
      if (g.challengingPhase === 'intro') {
        g.challengingTimer -= dt;
        if (g.challengingTimer <= 0) {
          g.challengingPhase = 'active';
          spawnChallengingWave(g, 0);
        }
        return;
      }
      if (g.challengingPhase === 'tally') {
        g.challengingTimer -= dt;
        if (g.challengingTimer <= 0) {
          startStage(g, g.stage + 1, false);
        }
        return;
      }

      var chalAlive = 0;
      for (var ci = 0; ci < g.enemies.length; ci++) {
        var ce = g.enemies[ci];
        if (!ce.alive) continue;
        chalAlive++;
        var prevChalT = ce.chalT;
        ce.chalT += dt / ce.chalDur;
        if (ce.chalT < 0) continue;
        if (ce.chalT > 1) {
          ce.alive = false;
          continue;
        }
        var oldPos = prevChalT >= 0 ? { x: ce.x, y: ce.y } : evalChallengingPath(ce.chalWave, Math.max(0, ce.chalT - 0.01), ce.chalIdx);
        var pos = evalChallengingPath(ce.chalWave, ce.chalT, ce.chalIdx);
        ce.x = pos.x;
        ce.y = pos.y;
        ce.angle = Math.atan2(ce.y - oldPos.y, ce.x - oldPos.x) + Math.PI / 2;

        for (var bk = g.bullets.length - 1; bk >= 0; bk--) {
          var cpb = g.bullets[bk];
          if (Math.abs(cpb.x - ce.x) < 18 && Math.abs(cpb.y - ce.y) < 18) {
            g.bullets.splice(bk, 1);
            g.shotsHit += 1;
            handleEnemyDestroyed(g, ce);
            break;
          }
        }
      }

      if (chalAlive === 0) {
        g.challengingWave += 1;
        if (g.challengingWave < CHALLENGING_WAVES) {
          spawnChallengingWave(g, g.challengingWave);
        } else {
          g.challengingPhase = 'tally';
          g.challengingTimer = 3.4;
          var isPerf = g.challengingHits >= g.challengingTotal;
          g.challengingBonus = isPerf ? 30000 : g.challengingHits * 100;
          addScore(g.challengingBonus);
          sfx.challengingEnd(isPerf);
        }
      }
      return;
    }

    // Regular stage formation & AI
    var swaySpeed = g.stage <= 10
      ? 0.95 + (g.stage - 1) * 0.05
      : 1.45 + Math.min(0.6, (g.stage - 10) * 0.05);
    g.swayPhase += dt * swaySpeed;
    var swayX = Math.sin(g.swayPhase) * 26;
    var swayY = Math.cos(g.swayPhase * 2) * 4;
    var aliveCount = 0;
    var hitHalfW = p.dualPermanent ? 26 : 16;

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
          var prevEx = e.x;
          var prevEy = e.y;
          e.enterT = Math.min(1, e.enterT + dt / e.enterDur);
          var ep = evalEntryPos(e, slotX, slotY, e.enterT);
          e.x = ep.x;
          e.y = ep.y;
          if (e.enterT >= 1) {
            e.x = slotX;
            e.y = slotY;
            e.angle = 0;
            e.entering = false;
          } else {
            e.angle = Math.atan2(e.y - prevEy, e.x - prevEx) + Math.PI / 2;
          }
        }
      } else if (e.state === 'formation') {
        e.x = slotX;
        e.y = slotY;
        e.angle = 0;
      } else if (e.state === 'tractor_approach') {
        var adx = e.beamTargetX - e.x;
        var ady = e.beamTargetY - e.y;
        var adist = Math.hypot(adx, ady);
        if (adist < 6) {
          e.x = e.beamTargetX;
          e.y = e.beamTargetY;
          e.angle = Math.PI;
          e.state = 'tractor_beam';
          e.beamTimer = 2.8;
          e.beamPhase = 0;
          e.beamSfxTimer = 0;
        } else {
          e.x += (adx / adist) * 230 * dt;
          e.y += (ady / adist) * 230 * dt;
          e.angle = Math.atan2(ady, adx) + Math.PI / 2;
        }
      } else if (e.state === 'tractor_beam') {
        e.angle = Math.PI;
        e.beamTimer -= dt;
        e.beamPhase += dt;
        e.beamSfxTimer -= dt;
        if (e.beamSfxTimer <= 0) {
          sfx.tractorBeam();
          e.beamSfxTimer = 0.24;
        }
        if (e.beamPhase > 0.35 && e.beamPhase < 2.45 && p.alive && p.invuln <= 0 && !p.dualPermanent && Math.abs(p.x - e.x) < 34) {
          e.state = 'tractor_pull';
          e.pullT = 0;
          e.pullStartX = p.x;
          e.pullStartY = p.y;
          e.hasCaptured = true;
          p.alive = false;
          p.dualTimer = 0;
          p.shield = false;
          g.lives -= 1;
          p.respawnTimer = 2.2;
          g.bannerText = 'FIGHTER CAPTURED';
          g.bannerSub = 'DESTROY DIVING BOSS TO RESCUE';
          g.bannerTimer = 2.1;
          sfx.fighterCaptured();
          syncHud();
        } else if (e.beamTimer <= 0) {
          e.state = 'returning';
        }
      } else if (e.state === 'tractor_pull') {
        e.angle = Math.PI;
        e.pullT += dt / 1.35;
        if (e.pullT >= 1) {
          e.pullT = 1;
          e.state = 'returning';
        }
      } else if (e.state === 'diving') {
        var prevX = e.x;
        var prevY = e.y;
        var leader = e.escortOf ? findEnemyById(g, e.escortOf) : null;

        if (leader && leader.alive && leader.state === 'diving') {
          e.diveT = leader.diveT;
          e.x = Math.max(18, Math.min(W - 18, leader.x + e.escortOffsetX));
          e.y = leader.y + e.escortOffsetY;
          e.angle = leader.angle;
        } else {
          e.diveT += dt / e.diveDur;
          var dp = evalDivePos(e.diveStartX, e.diveStartY, p.x, e.diveSide, e.diveAmp, e.diveT);
          e.x = e.escortOf ? Math.max(18, Math.min(W - 18, dp.x + e.escortOffsetX)) : dp.x;
          e.y = e.escortOf ? dp.y + e.escortOffsetY : dp.y;
          e.angle = Math.atan2(e.y - prevY, e.x - prevX) + Math.PI / 2;
        }

        var fireRate = g.stage <= 5 ? 1.6 : 2.3;
        if (e.shotsLeft > 0 && e.diveT > 0.28 && e.diveT < 0.72 && Math.random() < dt * fireRate) {
          e.shotsLeft -= 1;
          var bdx = p.x - e.x;
          var bdy = Math.max(40, p.y - e.y);
          var shotAngle = Math.atan2(bdy, bdx);
          if (g.stage <= 6) {
            shotAngle += (Math.random() - 0.5) * (7 - g.stage) * 0.045;
          }
          var rank = computeRank(g);
          var bspd = (g.stage <= 10
            ? 112 + (g.stage - 1) * 7
            : Math.min(285, 182 + (g.stage - 10) * 10)) * (0.92 + rank * 0.12);
          g.enemyBullets.push({
            x: e.x,
            y: e.y + 10,
            vx: Math.cos(shotAngle) * bspd,
            vy: Math.sin(shotAngle) * bspd
          });
        }

        // Authentic 1981 Galaga transforming/splitting squadron (Bee or Butterfly morphs into 3 bonus aliens mid-dive)
        if (!e.morphed && !e.escortOf && (e.type === 'bee' || e.type === 'butterfly') && g.morphsLeft > 0 && e.diveT >= 0.16 && e.diveT <= 0.24) {
          g.morphsLeft -= 1;
          var mType = pickMorphType(g.stage);
          var mInfo = BONUS_ALIENS[mType];
          var sqId = g.nextSquadId++;
          g.squads[sqId] = { total: 3, kills: 0, bonus: mInfo.squadBonus, label: mInfo.label, color: mInfo.color };
          e.type = mType;
          e.basePts = mInfo.pts;
          e.morphed = true;
          e.squadId = sqId;
          spawnBurst(e.x, e.y, mInfo.color, 12);
          spawnPopup(e.x, e.y - 16, mInfo.label + '!', mInfo.color);
          sfx.bonusChime();
          var offsets = [-32, 32];
          for (var mi = 0; mi < offsets.length; mi++) {
            g.enemies.push({
              id: g.nextEnemyId++,
              row: e.row,
              col: e.col + mi + 1,
              type: mType,
              hp: 1,
              maxHp: 1,
              basePts: mInfo.pts,
              hx: e.hx,
              hy: e.hy,
              x: Math.max(18, Math.min(W - 18, e.x + offsets[mi])),
              y: e.y - 10,
              entering: false,
              state: 'diving',
              diveT: e.diveT,
              diveDur: e.diveDur,
              diveStartX: e.diveStartX + offsets[mi],
              diveStartY: e.diveStartY - 10,
              diveSide: e.diveSide,
              diveAmp: e.diveAmp + (mi === 0 ? -10 : 10),
              shotsLeft: g.stage <= 3 ? 0 : 1,
              angle: e.angle,
              alive: true,
              morphed: true,
              isClone: true,
              squadId: sqId,
              hasCaptured: false,
              escortIds: [],
              escortCount: 0,
              escortOf: 0,
              escortOffsetX: 0,
              escortOffsetY: 0
            });
          }
        }

        if (e.y > H + 30) {
          if (e.isClone) {
            e.alive = false;
          } else {
            e.state = 'returning';
            e.escortOf = 0;
            e.y = -28;
            e.x = slotX;
            e.angle = Math.PI;
          }
        }
      } else if (e.state === 'returning') {
        var retDx = slotX - e.x;
        var retDy = slotY - e.y;
        var rdist = Math.hypot(retDx, retDy);
        if (rdist < 6) {
          e.x = slotX;
          e.y = slotY;
          e.angle = 0;
          e.state = 'formation';
        } else {
          e.x += (retDx / rdist) * 240 * dt;
          e.y += (retDy / rdist) * 240 * dt;
          e.angle = Math.atan2(retDy, retDx) + Math.PI / 2;
        }
      }

      // Collision: player bullet vs enemy (Boss checked BEFORE captured fighter)
      for (var k = g.bullets.length - 1; k >= 0; k--) {
        var pb = g.bullets[k];
        if (Math.abs(pb.x - e.x) < 18 && Math.abs(pb.y - e.y) < 17) {
          g.bullets.splice(k, 1);
          g.shotsHit += 1;
          e.hp -= 1;
          if (e.hp <= 0) {
            handleEnemyDestroyed(g, e);
          } else {
            spawnBurst(e.x, e.y, COLORS.cyan, 8);
            sfx.bossHit();
          }
          break;
        }
      }

      // Collision: enemy body vs player
      if (e.alive && p.alive && Math.abs(e.x - p.x) < hitHalfW && Math.abs(e.y - p.y) < 16) {
        e.alive = false;
        e.hasCaptured = false;
        spawnBurst(e.x, e.y, COLORS.rose, 16);
        killPlayer();
      }
    }

    // Captured ships perched above alive Bosses (can be accidentally destroyed for 1000 pts if bullet misses Boss)
    for (var ci2 = 0; ci2 < g.enemies.length; ci2++) {
      var cb = g.enemies[ci2];
      if (!cb.alive || !cb.hasCaptured || cb.state === 'tractor_pull') continue;
      var cap = getCapturedShipPos(cb);
      for (var bk2 = g.bullets.length - 1; bk2 >= 0; bk2--) {
        var b2 = g.bullets[bk2];
        if (Math.abs(b2.x - cap.x) < 14 && Math.abs(b2.y - cap.y) < 14) {
          g.bullets.splice(bk2, 1);
          g.shotsHit += 1;
          cb.hasCaptured = false;
          addScore(1000);
          spawnBurst(cap.x, cap.y, COLORS.rose, 20);
          spawnPopup(cap.x, cap.y, '1000', COLORS.amber);
          sfx.hit(false);
          break;
        }
      }
    }

    // Rogue captured fighters (freed while Boss was in formation)
    for (var rfi = g.rogueFighters.length - 1; rfi >= 0; rfi--) {
      var rf = g.rogueFighters[rfi];
      rf.x += rf.vx * dt;
      rf.y += rf.vy * dt;
      var rfRemoved = false;
      for (var rbk = g.bullets.length - 1; rbk >= 0; rbk--) {
        var rpb = g.bullets[rbk];
        if (Math.abs(rpb.x - rf.x) < 15 && Math.abs(rpb.y - rf.y) < 15) {
          g.bullets.splice(rbk, 1);
          g.shotsHit += 1;
          addScore(1000);
          spawnBurst(rf.x, rf.y, COLORS.rose, 18);
          spawnPopup(rf.x, rf.y, '+1000', COLORS.amber);
          sfx.hit(false);
          g.rogueFighters.splice(rfi, 1);
          rfRemoved = true;
          break;
        }
      }
      if (!rfRemoved && rf.y > H + 30) {
        g.rogueFighters.splice(rfi, 1);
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

    // Tractor beam triggers
    g.tractorCooldown -= dt;
    if (g.tractorCooldown <= 0 && aliveCount > 0) {
      if (triggerTractorBeam()) {
        g.tractorCooldown = 11 + Math.random() * 5;
      } else {
        g.tractorCooldown = 2.0;
      }
    }

    // Periodic dives (gently scaled by Dynamic Difficulty Rank)
    g.diveCooldown -= dt;
    if (g.diveCooldown <= 0 && aliveCount > 0) {
      triggerDive();
      var rankScale = 1.12 - computeRank(g) * 0.14;
      if (g.stage <= 10) {
        g.diveCooldown = ((4.0 - (g.stage - 1) * 0.15) + Math.random() * 0.9) * rankScale;
      } else {
        g.diveCooldown = (Math.max(0.95, 2.1 - (g.stage - 10) * 0.08) + Math.random() * 0.55) * rankScale;
      }
    }

    // Enemy bullets
    for (var ebi = g.enemyBullets.length - 1; ebi >= 0; ebi--) {
      var eb = g.enemyBullets[ebi];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (p.alive && Math.abs(eb.x - p.x) < (p.dualPermanent ? 22 : 10) && Math.abs(eb.y - p.y) < 11) {
        g.enemyBullets.splice(ebi, 1);
        killPlayer();
        continue;
      }
      if (eb.y > H + 16 || eb.x < -16 || eb.x > W + 16) {
        g.enemyBullets.splice(ebi, 1);
      }
    }

    // Stage cleared!
    if (aliveCount === 0 && !g.gameOver && !g.rescuedShip) {
      startStage(g, g.stage + 1, false);
    }
  }

  /* ---- Rendering ---- */
  /* ---- Authentic 16x16 Retro Arcade Pixel-Art Sprites ---- */
  var PIXEL_PALETTES = {
    player: {
      W: '#F8FAFC',
      R: '#EF4444',
      B: '#2563EB',
      C: '#38BDF8',
      G: '#34D399'
    },
    playerDual: {
      W: '#F8FAFC',
      R: '#EF4444',
      B: '#10B981',
      C: '#34D399',
      G: '#38BDF8'
    },
    playerCaptured: {
      W: '#EF4444',
      R: '#F8FAFC',
      B: '#FACC15',
      C: '#FDE047',
      G: '#FCA5A5'
    },
    bossFull: {
      G: '#22C55E',
      Y: '#FACC15',
      R: '#EF4444',
      B: '#38BDF8',
      W: '#F8FAFC'
    },
    bossDamaged: {
      G: '#3B82F6',
      Y: '#A78BFA',
      R: '#F43F5E',
      B: '#38BDF8',
      W: '#F8FAFC'
    },
    butterfly: {
      R: '#EF4444',
      W: '#F8FAFC',
      B: '#3B82F6',
      Y: '#FACC15'
    },
    bee: {
      Y: '#FACC15',
      B: '#2563EB',
      R: '#EF4444',
      W: '#F8FAFC'
    },
    scorpion: {
      R: '#EF4444',
      Y: '#FACC15',
      W: '#F8FAFC',
      C: '#38BDF8'
    },
    bosconian: {
      G: '#22C55E',
      R: '#EF4444',
      W: '#F8FAFC',
      Y: '#FACC15'
    },
    galaxian: {
      Y: '#FACC15',
      R: '#EF4444',
      B: '#3B82F6',
      W: '#F8FAFC'
    },
    dragonfly: {
      C: '#38BDF8',
      Y: '#FACC15',
      R: '#EF4444',
      W: '#F8FAFC'
    },
    satellite: {
      W: '#E2E8F0',
      C: '#38BDF8',
      A: '#F59E0B',
      R: '#EF4444'
    },
    enterprise: {
      W: '#F8FAFC',
      C: '#38BDF8',
      B: '#3B82F6',
      R: '#EF4444'
    }
  };

  var SPRITES_16 = {
    player: [
      '.......WW.......',
      '.......WW.......',
      '......WWWW......',
      '......WWWW......',
      '......WRRW......',
      '...R..WWWW..R...',
      '...R..WBBW..R...',
      '...W.WWBBWW.W...',
      'R..WWWWWWWWWW..R',
      'R..WWWRRRRWWW..R',
      'W.WWWWRRRRWWWW.W',
      'WWWWWWBWWBWWWWWW',
      'WWWWWWWWWWWWWWWW',
      'WW..WWWWWWWW..WW',
      'W....WW..WW....W',
      '.....WW..WW.....'
    ],
    boss0: [
      '....YY....YY....',
      '.....Y....Y.....',
      '....GGGGGGGG....',
      '...GGRRGGGGGG...',
      '..GGGRRGGGRRGG..',
      '.GGGGGGGGGGGGGG.',
      '.GGYYGGGGGGYYGG.',
      'GGGYYGGGGGGYYGGG',
      'GG.GGGGGGGGGG.GG',
      'G..GGRRGGGRRG..G',
      'G...GGGGGGGG...G',
      '....GG.GG.GG....',
      '...GG..GG..GG...',
      '...G...YY...G...',
      '.......YY.......',
      '................'
    ],
    boss1: [
      '...YY......YY...',
      '....Y......Y....',
      '....GGGGGGGG....',
      '...GGGGGGGGGG...',
      '..GGGRRGGGRRGG..',
      '..GGGGGGGGGGGG..',
      '.GGGYYGGGGYYGGG.',
      '.GG.GGGGGGGG.GG.',
      'GG..GGGGGGGG..GG',
      'G...GGRRGRRG...G',
      '....GGGGGGGG....',
      '...GG.GGGG.GG...',
      '..GG...GG...GG..',
      '..G....YY....G..',
      '.......YY.......',
      '................'
    ],
    butterfly0: [
      '....R......R....',
      '.....R....R.....',
      '.RR..BBBBBB..RR.',
      'RRRR.BRWWBR.RRRR',
      'RRRRRBRWWBRRRRRR',
      'RRRRRBBBBBB.RRRR',
      '.RRRR.WWWW.RRRR.',
      '..RRR.WWWW.RRR..',
      '...RR.BBBB.RR...',
      '..RRR.WWWW.RRR..',
      '.RRRR..WW..RRRR.',
      '.RRR...BB...RRR.',
      '..R....WW....R..',
      '.......RR.......',
      '................',
      '................'
    ],
    butterfly1: [
      '.....R....R.....',
      '.....R....R.....',
      '....BBBBBBBB....',
      '..RR.BRWWBR.RR..',
      '.RRRRBRWWBRRRRR.',
      '.RRRRBBBBBB.RRR.',
      '..RRR.WWWW.RRR..',
      '..RRR.WWWW.RRR..',
      '.RRRR.BBBB.RRRR.',
      '.RRRR.WWWW.RRRR.',
      '..RRR..WW..RRR..',
      '...RR..BB..RR...',
      '.......WW.......',
      '.......RR.......',
      '................',
      '................'
    ],
    bee0: [
      '.....Y....Y.....',
      '......Y..Y......',
      '.....BBBBBB.....',
      '..YY.BRYYRB.YY..',
      '.YYYYBBBBBBYYYY.',
      'YYYYY.YYYY.YYYYY',
      '.YYYY.BBBB.YYYY.',
      '..YYY.YYYY.YYY..',
      '.....BBBBBB.....',
      '....YYYYYYYY....',
      '....BB.YY.BB....',
      '.....Y.YY.Y.....',
      '.......RR.......',
      '.......R........',
      '................',
      '................'
    ],
    bee1: [
      '....Y......Y....',
      '.....Y....Y.....',
      '.....BBBBBB.....',
      '...Y.BRYYRB.Y...',
      '..YYYBBBBBBYYY..',
      '..YYY.YYYY.YYY..',
      '.YYYY.BBBB.YYYY.',
      '.YYYY.YYYY.YYYY.',
      '..YYYBBBBBBYYY..',
      '....YYYYYYYY....',
      '....BB.YY.BB....',
      '.....Y.YY.Y.....',
      '.......RR.......',
      '.......R........',
      '................',
      '................'
    ],
    scorpion0: [
      '..RR........RR..',
      '.RRR........RRR.',
      '.RR..YYYYYY..RR.',
      '..R.YYRRRRYY.R..',
      '..RR.RRWWRR.RR..',
      '...RRRRRRRRRR...',
      '....RRYYYYRR....',
      '...RRRYYYYRRR...',
      '..RR..RRRR..RR..',
      '..R...RYYR...R..',
      '......RRRR......',
      '.......YY.......',
      '......YYYY......',
      '.....YY..CC.....',
      '......CC........',
      '................'
    ],
    scorpion1: [
      '...RR......RR...',
      '..RRR......RRR..',
      '..RR.YYYYYY.RR..',
      '...RYYRRRRYYR...',
      '...R.RRWWRR.R...',
      '..RRRRRRRRRRRR..',
      '...RRRYYYYRRR...',
      '....RRYYYYRR....',
      '...RR.RRRR.RR...',
      '......RYYR......',
      '......RRRR......',
      '.......YY.......',
      '......YYYY......',
      '.....CC..YY.....',
      '........CC......',
      '................'
    ],
    bosconian0: [
      '.......GG.......',
      '......GGGG......',
      '.....GWWWWG.....',
      '....GGWWWWGG....',
      '...GGRRRRRRGG...',
      '..GGRRYYYYRRGG..',
      '.GGGRRYWWYRRGGG.',
      'GGG.RRYYYYRR.GGG',
      'GG..GGRRRRGG..GG',
      '.G...GGGGGG...G.',
      '.....GG..GG.....',
      '....GG.YY.GG....',
      '...GG......GG...',
      '................',
      '................',
      '................'
    ],
    bosconian1: [
      '.......GG.......',
      '......GGGG......',
      '.....GWWWWG.....',
      '....GGWWWWGG....',
      '...GGRRRRRRGG...',
      '..GGRRYYYYRRGG..',
      '.GGGRRYWWYRRGGG.',
      '..GGRRYYYYRRGG..',
      '...GGGRRRRGGG...',
      '....GGGGGGGG....',
      '.....GG..GG.....',
      '....GG.RR.GG....',
      '....G......G....',
      '................',
      '................',
      '................'
    ],
    galaxian0: [
      '.......YY.......',
      '......YYYY......',
      '.....YYYYYY.....',
      '....YYRRRRYY....',
      '...YYYRRRRYYY...',
      '..BBBBYYYYBBBB..',
      '.BBBBBYWWYBBBBB.',
      'BBBB..YYYY..BBBB',
      'BBB...RRRR...BBB',
      'BB....YYYY....BB',
      'B.....Y..Y.....B',
      '......R..R......',
      '......Y..Y......',
      '................',
      '................',
      '................'
    ],
    galaxian1: [
      '.......YY.......',
      '......YYYY......',
      '.....YYYYYY.....',
      '....YYRRRRYY....',
      '...YYYRRRRYYY...',
      '...BBBYYYYBBB...',
      '..BBBBYWWYBBBB..',
      '.BBBB.YYYY.BBBB.',
      '.BBB..RRRR..BBB.',
      '..BB..YYYY..BB..',
      '......Y..Y......',
      '.....RR..RR.....',
      '.....Y....Y.....',
      '................',
      '................',
      '................'
    ],
    dragonfly0: [
      '......R..R......',
      '.......CC.......',
      '.CCCC.CCCC.CCCC.',
      'CCCCCCYWWYCCCCCC',
      '.CCCCC.CC.CCCCC.',
      '...CC.YYYY.CC...',
      '......CCCC......',
      '..CCC.YYYY.CCC..',
      '.CCCC..CC..CCCC.',
      '.......CC.......',
      '......YYYY......',
      '.......CC.......',
      '.......RR.......',
      '.......R........',
      '................',
      '................'
    ],
    dragonfly1: [
      '......R..R......',
      '.......CC.......',
      '...CC.CCCC.CC...',
      '..CCCCYWWYCCCC..',
      '.CCCCC.CC.CCCCC.',
      'CCCCCCYYYYCCCCCC',
      '..CCC.CCCC.CCC..',
      '......YYYY......',
      '...CC..CC..CC...',
      '.......CC.......',
      '......YYYY......',
      '.......CC.......',
      '.......RR.......',
      '.......R........',
      '................',
      '................'
    ],
    satellite0: [
      '.......CC.......',
      '......CCCC......',
      '.......WW.......',
      '....WWWWWWWW....',
      '...WWAAAAAAWW...',
      '..WWAARRRRAAWW..',
      'CCWWAARWWRAAWWCC',
      'CCWWAARWWRAAWWCC',
      '..WWAARRRRAAWW..',
      '...WWAAAAAAWW...',
      '....WWWWWWWW....',
      '.......WW.......',
      '......CCCC......',
      '.......CC.......',
      '................',
      '................'
    ],
    satellite1: [
      '..CC........CC..',
      '...CC......CC...',
      '....WW....WW....',
      '....WWWWWWWW....',
      '...WWAAAAAAWW...',
      '..WWAARRRRAAWW..',
      '..WWAARWWRAAWW..',
      '..WWAARWWRAAWW..',
      '..WWAARRRRAAWW..',
      '...WWAAAAAAWW...',
      '....WWWWWWWW....',
      '....WW....WW....',
      '...CC......CC...',
      '..CC........CC..',
      '................',
      '................'
    ],
    enterprise0: [
      '.....WWWWWW.....',
      '...WWWWWWWWWW...',
      '..WWWCCCCCCWWW..',
      '..WWCCRRRRCCWW..',
      '..WWWCCCCCCWWW..',
      '...WWWWWWWWWW...',
      '.....WWWWWW.....',
      '.......WW.......',
      '..BB...WW...BB..',
      '..BBWWWWWWWWBB..',
      '..BB..WWWW..BB..',
      '..BB...WW...BB..',
      '..RR...CC...RR..',
      '..RR........RR..',
      '................',
      '................'
    ],
    enterprise1: [
      '.....WWWWWW.....',
      '...WWWWWWWWWW...',
      '..WWWCCCCCCWWW..',
      '..WWCCWWWWCCWW..',
      '..WWWCCCCCCWWW..',
      '...WWWWWWWWWW...',
      '.....WWWWWW.....',
      '.......WW.......',
      '..BB...WW...BB..',
      '..BBWWWWWWWWBB..',
      '..BB..WWWW..BB..',
      '..BB...WW...BB..',
      '..CC...RR...CC..',
      '..RR........RR..',
      '................',
      '................'
    ]
  };

  function drawPixelSprite16(ctx, grid, palette, pxSize) {
    var ps = pxSize || 2;
    var half = (16 * ps) / 2;
    for (var r = 0; r < 16; r++) {
      var row = grid[r];
      for (var c = 0; c < 16; c++) {
        var ch = row[c];
        if (ch === '.') continue;
        var col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(-half + c * ps, -half + r * ps, ps, ps);
      }
    }
  }

  function drawSingleShip(ctx, x, y, dualGlow, captured, t, rot, scale) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (scale && scale !== 1) ctx.scale(scale, scale);

    var pal = captured ? PIXEL_PALETTES.playerCaptured : (dualGlow ? PIXEL_PALETTES.playerDual : PIXEL_PALETTES.player);
    drawPixelSprite16(ctx, SPRITES_16.player, pal, 2);

    // Subtle crisp pixel thruster flame
    if (!captured) {
      var flameH = ((Math.floor(t * 24) % 2) === 0) ? 4 : 6;
      ctx.fillStyle = COLORS.orange;
      ctx.fillRect(-4, 14, 2, flameH);
      ctx.fillRect(2, 14, 2, flameH);
      ctx.fillStyle = COLORS.amber;
      ctx.fillRect(-2, 14, 4, flameH - 2);
    }

    ctx.restore();
  }

  function drawFighter(ctx, x, y, orbDual, permDual, shield, t) {
    if (shield) {
      ctx.save();
      ctx.translate(x, y);
      var sp = 0.65 + 0.35 * Math.sin(t * 7);
      ctx.strokeStyle = 'rgba(57,199,232,' + (0.45 + 0.4 * sp) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, permDual ? 34 : 20, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(57,199,232,0.10)';
      ctx.fill();
      ctx.restore();
    }

    if (permDual) {
      drawSingleShip(ctx, x - 16, y, true, false, t, 0, 1);
      drawSingleShip(ctx, x + 16, y, true, false, t, 0, 1);
    } else {
      drawSingleShip(ctx, x, y, orbDual, false, t, 0, 1);
    }
  }

  function drawTractorBeam(ctx, boss, t) {
    var env = 1;
    if (boss.beamPhase < 0.45) env = Math.max(0.1, boss.beamPhase / 0.45);
    else if (boss.beamPhase > 2.35) env = Math.max(0.05, (2.8 - boss.beamPhase) / 0.45);

    var topY = boss.y + 14;
    var botY = H - 22;
    var fullHalfW = 40 * env;

    ctx.save();
    var grad = ctx.createLinearGradient(boss.x, topY, boss.x, botY);
    grad.addColorStop(0, 'rgba(57,199,232,0.34)');
    grad.addColorStop(0.55, 'rgba(52,211,153,0.18)');
    grad.addColorStop(1, 'rgba(57,199,232,0.06)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(boss.x - 10, topY);
    ctx.lineTo(boss.x + 10, topY);
    ctx.lineTo(boss.x + fullHalfW, botY);
    ctx.lineTo(boss.x - fullHalfW, botY);
    ctx.closePath();
    ctx.fill();

    // Animated descending concentric wave arcs (classic 1981 tractor beam bands)
    var ringCount = 9;
    for (var i = 0; i < ringCount; i++) {
      var frac = ((t * 1.8 + i / ringCount) % 1);
      var ry = topY + frac * (botY - topY);
      var rw = 10 + frac * (fullHalfW - 10);
      var col = i % 3 === 0 ? COLORS.cyan : (i % 3 === 1 ? COLORS.emerald : COLORS.white);
      ctx.globalAlpha = (0.38 + 0.52 * Math.sin(t * 14 + i)) * env;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(boss.x - rw, ry);
      ctx.quadraticCurveTo(boss.x, ry + 7 * env, boss.x + rw, ry);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnemy(ctx, e, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    var frame = (Math.floor(t * 4.5 + e.col * 0.35) % 2 === 0) ? 0 : 1;

    if (e.type === 'boss') {
      var pal = (e.hp === 1) ? PIXEL_PALETTES.bossDamaged : PIXEL_PALETTES.bossFull;
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.boss0 : SPRITES_16.boss1, pal, 2);
    } else if (e.type === 'butterfly') {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.butterfly0 : SPRITES_16.butterfly1, PIXEL_PALETTES.butterfly, 1.85);
    } else if (e.type === 'scorpion') {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.scorpion0 : SPRITES_16.scorpion1, PIXEL_PALETTES.scorpion, 1.85);
    } else if (e.type === 'bosconian') {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.bosconian0 : SPRITES_16.bosconian1, PIXEL_PALETTES.bosconian, 1.85);
    } else if (e.type === 'galaxian') {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.galaxian0 : SPRITES_16.galaxian1, PIXEL_PALETTES.galaxian, 1.9);
    } else if (e.type === 'dragonfly') {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.dragonfly0 : SPRITES_16.dragonfly1, PIXEL_PALETTES.dragonfly, 1.85);
    } else if (e.type === 'satellite') {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.satellite0 : SPRITES_16.satellite1, PIXEL_PALETTES.satellite, 1.85);
    } else if (e.type === 'enterprise') {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.enterprise0 : SPRITES_16.enterprise1, PIXEL_PALETTES.enterprise, 1.9);
    } else {
      drawPixelSprite16(ctx, frame === 0 ? SPRITES_16.bee0 : SPRITES_16.bee1, PIXEL_PALETTES.bee, 1.75);
    }
    ctx.restore();
  }

  function drawStageFlags(ctx, stageNum) {
    var x = W - 16;
    var y = H - 20;
    var rem = stageNum;

    var fifties = Math.floor(rem / 50);
    rem = rem % 50;
    var tens = Math.floor(rem / 10);
    rem = rem % 10;
    var fives = Math.floor(rem / 5);
    var ones = rem % 5;

    for (var t = 0; t < ones; t++) {
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(x - 1, y - 6, 1.5, 14);
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(x - 1, y - 6);
      ctx.lineTo(x - 8, y - 3);
      ctx.lineTo(x - 1, y);
      ctx.closePath();
      ctx.fill();
      x -= 11;
    }

    for (var f = 0; f < fives; f++) {
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(x - 1, y - 7, 1.5, 15);
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.moveTo(x - 1, y - 7);
      ctx.lineTo(x - 12, y - 3);
      ctx.lineTo(x - 1, y + 1);
      ctx.closePath();
      ctx.fill();
      x -= 15;
    }

    for (var n = 0; n < tens; n++) {
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(x - 1, y - 9, 2, 17);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(x - 14, y - 9, 13, 9);
      ctx.fillStyle = COLORS.rose;
      ctx.fillRect(x - 11, y - 6, 7, 3);
      x -= 18;
    }

    for (var fi = 0; fi < fifties; fi++) {
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(x - 1, y - 10, 2, 18);
      ctx.fillStyle = COLORS.rose;
      ctx.fillRect(x - 16, y - 10, 15, 10);
      ctx.fillStyle = COLORS.amber;
      ctx.fillRect(x - 13, y - 8, 9, 6);
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(x - 10, y - 6, 3, 2);
      x -= 20;
    }
  }

  function drawReserveLives(ctx, lives, t) {
    var reserves = Math.max(0, lives - 1);
    var shown = Math.min(5, reserves);
    for (var i = 0; i < shown; i++) {
      drawSingleShip(ctx, 18 + i * 20, H - 18, false, false, t, 0, 0.56);
    }
    if (reserves > 5) {
      ctx.fillStyle = COLORS.cyan;
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('+' + (reserves - 5), 18 + 5 * 20, H - 17);
    }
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

    // Twinkling arcade starfield
    for (var si = 0; si < g.stars.length; si++) {
      var st = g.stars[si];
      var tw = 0.5 + 0.5 * Math.sin(g.time * 4.5 + st.phase);
      if (tw < 0.12) continue;
      ctx.globalAlpha = 0.3 + 0.7 * tw;
      ctx.fillStyle = st.color;
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }
    ctx.globalAlpha = 1;

    // Tractor beams behind Bosses
    for (var ti = 0; ti < g.enemies.length; ti++) {
      var tb = g.enemies[ti];
      if (tb.alive && tb.state === 'tractor_beam') {
        drawTractorBeam(ctx, tb, g.time);
      }
    }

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
      ctx.fillText(isShield ? '\u03C3' : '\u03B1', 0, 1);
      ctx.restore();
    }

    // Player bullets
    var p = g.player;
    for (var bi = 0; bi < g.bullets.length; bi++) {
      var b = g.bullets[bi];
      ctx.fillStyle = (p.dualPermanent || p.dualTimer > 0) ? COLORS.emerald : COLORS.cyan;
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

    // Enemies + captured/pulling fighters
    for (var ei = 0; ei < g.enemies.length; ei++) {
      var e = g.enemies[ei];
      if (!e.alive) continue;
      if (e.state === 'challenging' && e.chalT < 0) continue;
      drawEnemy(ctx, e, g.time);
      if (e.type === 'boss') {
        if (e.state === 'tractor_pull') {
          var endPos = getCapturedShipPos(e);
          var cx = e.pullStartX + (endPos.x - e.pullStartX) * e.pullT;
          var cy = e.pullStartY + (endPos.y - e.pullStartY) * e.pullT;
          drawSingleShip(ctx, cx, cy, false, true, g.time, e.pullT * Math.PI * 10, 1);
        } else if (e.hasCaptured) {
          var capPos = getCapturedShipPos(e);
          drawSingleShip(ctx, capPos.x, capPos.y, false, true, g.time, e.angle, 1);
        }
      }
    }

    // Rogue captured fighters
    for (var rfi = 0; rfi < g.rogueFighters.length; rfi++) {
      var rf = g.rogueFighters[rfi];
      drawSingleShip(ctx, rf.x, rf.y, false, true, g.time, rf.angle, 1);
    }

    // Rescued fighter spin/dock animation
    if (g.rescuedShip) {
      var rs = g.rescuedShip;
      var rsRot = rs.phase === 'spin' ? rs.t * Math.PI * 10 : 0;
      drawSingleShip(ctx, rs.x, rs.y, true, false, g.time, rsRot, 1);
    }

    // Player
    if (p.alive) {
      var blink = p.invuln > 0 && Math.floor(g.time * 14) % 2 === 0;
      if (!blink) drawFighter(ctx, p.x, p.y, p.dualTimer > 0, p.dualPermanent, p.shield, g.time);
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

    // Bottom arcade status bar: reserve ships, dual-fire timer, stage emblem flags
    drawReserveLives(ctx, g.lives, g.time);
    drawStageFlags(ctx, g.stage);

    if (p.dualTimer > 0 && !g.gameOver) {
      ctx.fillStyle = 'rgba(52,211,153,0.18)';
      ctx.fillRect(14, H - 38, 100, 4);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillRect(14, H - 38, 100 * (p.dualTimer / 18), 4);
      ctx.fillStyle = COLORS.emerald;
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('ALPHA DUAL', 14, H - 44);
    }

    // Challenging stage tally overlay
    if (g.isChallenging && g.challengingPhase === 'tally' && !g.gameOver) {
      ctx.fillStyle = 'rgba(5,11,17,0.84)';
      ctx.fillRect(40, H * 0.34, W - 80, 148);
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(40, H * 0.34, W - 80, 148);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.cyan;
      ctx.font = '800 18px "JetBrains Mono", monospace';
      ctx.fillText('CHALLENGING STAGE', W / 2, H * 0.39);
      ctx.fillStyle = COLORS.white;
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText('NUMBER OF HITS    ' + g.challengingHits + ' / ' + g.challengingTotal, W / 2, H * 0.45);
      var isPerfect = g.challengingHits >= g.challengingTotal;
      ctx.fillStyle = isPerfect ? COLORS.emerald : COLORS.amber;
      ctx.font = '800 17px "JetBrains Mono", monospace';
      ctx.fillText((isPerfect ? 'PERFECT! BONUS  ' : 'BONUS  ') + g.challengingBonus, W / 2, H * 0.515);
    }

    // Stage / Capture / Rescue banner
    if (g.bannerTimer > 0 && !g.gameOver) {
      var bh = g.bannerSub ? 66 : 54;
      ctx.fillStyle = 'rgba(5,11,17,0.78)';
      ctx.fillRect(0, H * 0.44 - bh / 2, W, bh);
      ctx.fillStyle = COLORS.cyan;
      ctx.font = '800 21px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.bannerText, W / 2, g.bannerSub ? H * 0.44 - 10 : H * 0.44);
      if (g.bannerSub) {
        ctx.fillStyle = COLORS.amber;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText(g.bannerSub, W / 2, H * 0.44 + 14);
      }
    }

    // Pause overlay
    if (g.paused && !g.gameOver) {
      ctx.fillStyle = 'rgba(5,11,17,0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.cyan;
      ctx.font = '800 26px "JetBrains Mono", monospace';
      ctx.fillText('PAUSED', W / 2, H * 0.46);
      ctx.fillStyle = COLORS.amber;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText('PRESS P TO RESUME', W / 2, H * 0.52);
    }

    // Game Over overlay with 1981 accuracy stats & Pilot Rank
    if (g.gameOver) {
      var accNum = g.shotsFired > 0 ? (g.shotsHit / g.shotsFired) * 100 : 0;
      var pct = accNum.toFixed(1);
      var rankTitle = getRankTitle(accNum, g.stage);
      ctx.fillStyle = 'rgba(5,11,17,0.84)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.rose;
      ctx.font = '800 30px "JetBrains Mono", monospace';
      ctx.fillText('GAME OVER', W / 2, H * 0.28);
      ctx.fillStyle = COLORS.white;
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText('SCORE: ' + g.score + '   HI: ' + state.hiScore, W / 2, H * 0.36);

      ctx.fillStyle = COLORS.cyan;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText('SHOTS FIRED: ' + g.shotsFired, W / 2, H * 0.45);
      ctx.fillText('NUMBER OF HITS: ' + g.shotsHit, W / 2, H * 0.50);
      ctx.fillStyle = COLORS.amber;
      ctx.fillText('HIT-MISS RATIO: ' + pct + '%', W / 2, H * 0.55);
      ctx.fillStyle = COLORS.violet;
      ctx.fillText('PILOT RANK: ' + rankTitle, W / 2, H * 0.60);

      ctx.fillStyle = COLORS.emerald;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText('PRESS ENTER OR SPACE TO PLAY AGAIN', W / 2, H * 0.69);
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
    if ((k === 'p' || k === 'P') && state.game && !state.game.gameOver) {
      e.preventDefault();
      state.game.paused = !state.game.paused;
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
      '    <a class="qeg-share-x" id="qeg-share-x" href="https://x.com/intent/tweet" target="_blank" rel="noopener noreferrer" hidden>&#120143; Share Score on X</a>',
      '  </div>',
      '  <div class="qeg-touch">',
      '    <div class="qeg-dpad">',
      '      <button type="button" class="qeg-tbtn" id="qeg-left" aria-label="Move Left">&#9664;</button>',
      '      <button type="button" class="qeg-tbtn" id="qeg-right" aria-label="Move Right">&#9654;</button>',
      '    </div>',
      '    <button type="button" class="qeg-tbtn qeg-tfire" id="qeg-fire">FIRE</button>',
      '  </div>',
      '  <div class="qeg-hint">Move: &larr;/&rarr; or A/D &nbsp;&middot;&nbsp; Fire: Space / &uarr; / W &nbsp;&middot;&nbsp; Let Boss Tractor Beam capture a ship, then destroy it mid-dive for Dual Fighter!</div>',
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
      lives: document.getElementById('qeg-lives'),
      shareX: document.getElementById('qeg-share-x')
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

  window.QuantumGalaga = { open: open, close: close, _testState: state };

  if (window.__qeGalagaPendingOpen) {
    window.__qeGalagaPendingOpen = false;
    open();
  }
})();
