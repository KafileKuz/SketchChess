/*! PaperSFX v1 — เสียงสังเคราะห์ธีมกระดาษ/ปากกา/ดินสอ สำหรับ PaperChess
 *  ไม่ต้องใช้ไฟล์เสียงเลย (WebAudio ล้วน)
 *
 *  PaperSFX.play('move' | 'capture' | 'tear' | 'check' | 'checkmate' | ...)
 *  PaperSFX.setVolume(0..1)   PaperSFX.setEnabled(true/false)
 *  PaperSFX.names             -> รายชื่อเสียงทั้งหมด
 */
(function (global) {
  'use strict';
  var KEY = 'paperchess.sfx';
  var ctx = null, master = null, noiseBuf = null;
  var state = { enabled: true, volume: 0.75 };
  try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { state.enabled = s.enabled !== false; state.volume = typeof s.volume === 'number' ? s.volume : 0.75; } } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function ensure() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = state.volume;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ctx.destination);
      var len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function now() { return ctx.currentTime; }
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  /* ---------- building blocks ---------- */
  // noise burst: filtered, with envelope, optional frequency sweep
  function noise(o) {
    var t0 = now() + (o.when || 0), dur = o.dur || 0.1;
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.loop = true;
    var f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f0 || 1500, t0);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t0 + dur);
    f.Q.value = o.q || 0.9;
    var g = ctx.createGain(), peak = (o.gain == null ? 0.4 : o.gain);
    var a = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
  }
  // tone with pitch glide
  function tone(o) {
    var t0 = now() + (o.when || 0), dur = o.dur || 0.15;
    var osc = ctx.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0 || 440, t0);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t0 + dur);
    var g = ctx.createGain(), peak = (o.gain == null ? 0.3 : o.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var out = g;
    if (o.lp) { var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp; osc.connect(lp); lp.connect(g); }
    else osc.connect(g);
    out.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  // many tiny noise ticks => paper crackle
  function crackle(n, span, when, lo, hi, gain) {
    for (var i = 0; i < n; i++) {
      noise({ when: (when || 0) + Math.random() * span, dur: rnd(0.008, 0.028), type: 'bandpass',
        f0: rnd(lo || 1800, hi || 7000), q: rnd(0.6, 2.2), gain: (gain || 0.22) * rnd(0.4, 1) });
    }
  }
  // pencil scratch: amplitude-chopped bandpass noise
  function scratch(strokes, span, when, gain) {
    var step = span / strokes;
    for (var i = 0; i < strokes; i++) {
      noise({ when: (when || 0) + i * step, dur: step * 0.9, type: 'bandpass',
        f0: i % 2 ? 3200 : 4200, f1: i % 2 ? 4600 : 3000, q: 1.4, gain: gain || 0.16, attack: step * 0.25 });
    }
  }
  function tap(when, pitch, gain) {            // wooden tap on paper
    var p = pitch || 1;
    tone({ when: when, f0: 210 * p, f1: 90 * p, dur: 0.085, gain: 0.42 * (gain || 1), type: 'sine' });
    noise({ when: when, dur: 0.04, f0: 1400 * p, q: 0.8, gain: 0.22 * (gain || 1) });
  }
  function ting(when, f, gain, dur) {
    tone({ when: when, f0: f, dur: dur || 0.5, gain: gain || 0.18, type: 'sine', attack: 0.003 });
    tone({ when: when, f0: f * 2.01, dur: (dur || 0.5) * 0.6, gain: (gain || 0.18) * 0.35, type: 'sine' });
  }
  function rip(when, dur, gain) {
    var g = gain || 0.3;
    noise({ when: when, dur: dur, type: 'highpass', f0: 1400, f1: 5200, q: 0.7, gain: g * 0.7, attack: 0.02 });
    noise({ when: when, dur: dur * 0.5, type: 'bandpass', f0: 500, f1: 900, q: 0.8, gain: g * 0.6 });
    crackle(Math.round(dur * 55), dur, when, 2000, 7500, g * 0.9);
  }
  function stamp(when, gain) {
    var g = gain || 1;
    tone({ when: when, f0: 120, f1: 42, dur: 0.22, gain: 0.55 * g, type: 'sine' });
    noise({ when: when, dur: 0.09, type: 'lowpass', f0: 1600, q: 0.5, gain: 0.35 * g });
    noise({ when: when + 0.01, dur: 0.06, type: 'highpass', f0: 3000, q: 0.5, gain: 0.12 * g });
  }
  function arp(notes, step, when, type, gain, dur) {
    notes.forEach(function (f, i) {
      tone({ when: (when || 0) + i * step, f0: f, dur: dur || 0.35, gain: gain || 0.2, type: type || 'triangle' });
    });
  }

  /* ---------- the sound library ---------- */
  var LIB = {
    move: function () { tap(0, rnd(0.93, 1.08)); },
    moveSoft: function () { tap(0, rnd(1.1, 1.25), 0.6); },
    capture: function () { tap(0, 0.8, 1.2); rip(0.03, 0.28, 0.26); },
    tear: function () { tap(0, 0.8, 1); rip(0.02, 0.42, 0.34); },
    tearH: function () { tap(0, 0.75, 1); rip(0.02, 0.5, 0.34); },
    tearDiag: function () { tap(0, 0.85, 1); rip(0.02, 0.36, 0.34); crackle(8, 0.3, 0.1); },
    crumple: function () { tap(0, 0.9, 0.8); crackle(34, 0.55, 0.03, 1500, 6500, 0.28); },
    scratchOut: function () { tap(0, 0.9, 0.8); scratch(11, 0.55, 0.03, 0.2); },
    burn: function () { tap(0, 0.9, 0.7); noise({ dur: 0.8, type: 'lowpass', f0: 1800, f1: 500, gain: 0.14 }); crackle(24, 0.8, 0.05, 900, 3500, 0.25); },
    scissors: function () { tap(0, 0.95, 0.8); [0.05, 0.16, 0.27].forEach(function (w) { noise({ when: w, dur: 0.05, type: 'highpass', f0: 5000, q: 0.7, gain: 0.25 }); tone({ when: w, f0: 3200, f1: 2400, dur: 0.04, gain: 0.07, type: 'square' }); }); },
    splat: function () { tap(0, 0.7, 1); noise({ dur: 0.18, type: 'lowpass', f0: 900, f1: 300, gain: 0.45 }); tone({ f0: 500, f1: 130, dur: 0.18, gain: 0.25 }); crackle(6, 0.25, 0.08, 600, 1800, 0.2); },
    eraser: function () { tap(0, 0.95, 0.7); for (var i = 0; i < 5; i++) noise({ when: 0.04 + i * 0.09, dur: 0.08, type: 'bandpass', f0: 2300, q: 0.6, gain: 0.17 }); },
    castle: function () { tap(0, 1, 1); tap(0.13, 1.15, 0.9); },
    check: function () { scratch(3, 0.14, 0, 0.18); ting(0.14, 880, 0.2, 0.28); ting(0.26, 1175, 0.22, 0.45); },
    checkmate: function () {
      scratch(6, 0.5, 0, 0.18);
      rip(0.85, 0.7, 0.38);
      stamp(1.5, 1.1);
      ting(1.65, 523, 0.2, 0.9); ting(1.77, 659, 0.2, 0.9); ting(1.89, 784, 0.2, 0.9); ting(2.03, 1047, 0.24, 1.4);
      crackle(20, 1.2, 1.6, 2500, 7000, 0.12);
    },
    promote: function () { arp([659, 784, 988, 1319, 1760], 0.07, 0, 'sine', 0.18, 0.4); noise({ when: 0.2, dur: 0.5, type: 'highpass', f0: 6000, gain: 0.05 }); },
    start: function () { scratch(5, 0.3, 0, 0.18); tap(0.32, 1, 1); },
    win: function () { arp([523, 659, 784, 1047], 0.11, 0, 'triangle', 0.22, 0.55); ting(0.5, 1568, 0.2, 1.2); crackle(28, 1.0, 0.3, 3000, 8000, 0.1); },
    lose: function () { arp([392, 349, 311, 262], 0.18, 0, 'triangle', 0.2, 0.5); },
    draw: function () { ting(0, 523, 0.18, 0.5); ting(0.18, 523, 0.14, 0.6); },
    tick: function () { tone({ f0: 1500, f1: 900, dur: 0.03, gain: 0.12, type: 'square' }); },
    lowtime: function () { tone({ f0: 980, dur: 0.06, gain: 0.18, type: 'square', lp: 2500 }); },
    notify: function () { ting(0, 988, 0.16, 0.5); ting(0.1, 1319, 0.14, 0.6); },
    /* review badges */
    brilliant: function () { arp([784, 988, 1319, 1568], 0.06, 0, 'sine', 0.2, 0.55); noise({ when: 0.1, dur: 0.7, type: 'highpass', f0: 7000, gain: 0.05 }); },
    great: function () { ting(0, 988, 0.22, 0.5); ting(0.09, 1319, 0.2, 0.6); },
    best: function () { ting(0, 1175, 0.2, 0.6); },
    good: function () { tap(0, 1.1, 0.8); },
    book: function () { noise({ dur: 0.18, type: 'bandpass', f0: 500, f1: 1600, q: 0.8, gain: 0.2 }); tap(0.12, 0.9, 0.6); },
    inaccuracy: function () { tone({ f0: 330, f1: 290, dur: 0.18, gain: 0.2, type: 'triangle' }); },
    mistake: function () { tone({ f0: 260, f1: 180, dur: 0.28, gain: 0.25, type: 'sawtooth', lp: 1200 }); },
    miss: function () { tone({ f0: 300, f1: 200, dur: 0.22, gain: 0.2, type: 'triangle' }); scratch(3, 0.15, 0.05, 0.12); },
    blunder: function () { tone({ f0: 240, f1: 80, dur: 0.5, gain: 0.32, type: 'sawtooth', lp: 900 }); tone({ when: 0.05, f0: 180, f1: 60, dur: 0.5, gain: 0.2, type: 'square', lp: 700 }); stamp(0.0, 0.6); },
    /* UI */
    click: function () { tone({ f0: 1900, f1: 1100, dur: 0.02, gain: 0.14, type: 'square' }); noise({ dur: 0.02, f0: 4000, gain: 0.1 }); },
    hover: function () { tone({ f0: 1400, dur: 0.012, gain: 0.04, type: 'square' }); },
    page: function () { noise({ dur: 0.22, type: 'bandpass', f0: 400, f1: 1900, q: 0.8, gain: 0.2, attack: 0.04 }); },
    pencil: function () { scratch(4, 0.18, 0, 0.12); },
    stamp: function () { stamp(0, 1); },
    equip: function () { stamp(0, 0.7); ting(0.06, 1319, 0.12, 0.35); },
    coin: function () { ting(0, 1319, 0.18, 0.3); ting(0.07, 1760, 0.18, 0.4); },
    buy: function () { LIB.coin(); setTimeout(LIB.coin, 110); setTimeout(function () { if (ensure()) stamp(0, 0.8); }, 260); },
    error: function () { tone({ f0: 140, dur: 0.12, gain: 0.25, type: 'sawtooth', lp: 700 }); tone({ when: 0.14, f0: 120, dur: 0.16, gain: 0.25, type: 'sawtooth', lp: 700 }); },
    success: function () { arp([659, 880, 1175], 0.08, 0, 'sine', 0.18, 0.4); },
    welcome: function () { scratch(4, 0.2, 0, 0.14); stamp(0.22, 0.8); arp([784, 1047], 0.1, 0.3, 'sine', 0.16, 0.5); }
  };

  var API = {
    names: Object.keys(LIB),
    get enabled() { return state.enabled; },
    get volume() { return state.volume; },
    unlock: ensure,
    setEnabled: function (v) { state.enabled = !!v; save(); },
    setVolume: function (v) { state.volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = state.volume; save(); },
    play: function (name) {
      if (!state.enabled) return false;
      var fn = LIB[name]; if (!fn) return false;
      if (!ensure()) return false;
      try { fn(); } catch (e) { console.warn('PaperSFX', name, e); }
      return true;
    }
  };
  // ปลดล็อกเสียงเมื่อผู้ใช้แตะครั้งแรก (เบราว์เซอร์บังคับ)
  var unlock = function () { ensure(); ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { global.removeEventListener(ev, unlock, true); }); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { global.addEventListener(ev, unlock, true); });
  global.PaperSFX = API;
})(typeof window !== 'undefined' ? window : this);
