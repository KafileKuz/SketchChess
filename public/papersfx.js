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

  /* ---------- the sound library (clean acoustic wood/paper — zero harsh square/sawtooth waves) ---------- */
  var LIB = {
    proCapture: function () { tap(0, 0.9, 0.9); noise({ type: 'bandpass', f0: 2600, dur: 0.08, gain: 0.05, q: 1.0, when: 0.015 }); },
    proFin: function () { tap(0, 0.85, 0.7); ting(0.12, 523.25, 0.1, 0.48); },
    proMate: function () { tap(0, 0.75, 0.8); ting(0.05, 392, 0.12, 0.75); ting(0.18, 523.25, 0.11, 0.95); ting(0.32, 659.25, 0.1, 1.15); },
    move: function () { tap(0, rnd(0.94, 1.06), 0.95); },
    moveSoft: function () { tap(0, rnd(1.08, 1.22), 0.55); },
    capture: function () { tap(0, 0.82, 1.1); noise({ dur: 0.09, type: 'bandpass', f0: 1400, f1: 680, q: 1.0, gain: 0.16, when: 0.015 }); },
    tear: function () { tap(0, 0.82, 0.95); rip(0.02, 0.34, 0.24); },
    tearH: function () { tap(0, 0.78, 0.95); rip(0.02, 0.38, 0.24); },
    tearDiag: function () { tap(0, 0.86, 0.95); rip(0.02, 0.3, 0.24); crackle(6, 0.25, 0.08, 1800, 4800, 0.08); },
    crumple: function () { tap(0, 0.9, 0.75); crackle(22, 0.42, 0.03, 1400, 4800, 0.18); },
    scratchOut: function () { tap(0, 0.9, 0.75); scratch(8, 0.4, 0.02, 0.14); },
    burn: function () { tap(0, 0.9, 0.65); noise({ dur: 0.55, type: 'lowpass', f0: 1500, f1: 420, gain: 0.12 }); crackle(16, 0.55, 0.04, 900, 2800, 0.16); },
    scissors: function () { tap(0, 0.95, 0.75); [0.04, 0.13].forEach(function (w) { noise({ when: w, dur: 0.045, type: 'bandpass', f0: 3600, f1: 2400, q: 1.4, gain: 0.14 }); }); },
    splat: function () { tap(0, 0.75, 0.95); noise({ dur: 0.14, type: 'lowpass', f0: 950, f1: 320, gain: 0.28 }); tone({ f0: 260, f1: 110, dur: 0.14, gain: 0.16, type: 'sine' }); },
    eraser: function () { tap(0, 0.95, 0.7); for (var i = 0; i < 4; i++) noise({ when: 0.03 + i * 0.08, dur: 0.07, type: 'bandpass', f0: 1900, q: 0.8, gain: 0.13 }); },
    castle: function () { tap(0, 1, 0.95); tap(0.12, 1.12, 0.85); },
    check: function () { ting(0, 587.33, 0.13, 0.24); ting(0.08, 880, 0.12, 0.36); },
    checkmate: function () {
      tap(0, 0.72, 1.0);
      rip(0.06, 0.32, 0.2);
      ting(0.14, 392, 0.13, 0.85);
      ting(0.24, 523.25, 0.13, 0.95);
      ting(0.36, 659.25, 0.12, 1.1);
      ting(0.5, 783.99, 0.12, 1.3);
    },
    promote: function () { arp([523.25, 659.25, 783.99, 1046.5], 0.065, 0, 'sine', 0.14, 0.38); },
    start: function () { tap(0, 0.95, 0.85); ting(0.08, 523.25, 0.09, 0.35); },
    win: function () { arp([523.25, 659.25, 783.99, 1046.5], 0.09, 0, 'sine', 0.14, 0.55); },
    lose: function () { arp([392, 349.23, 311.13, 261.63], 0.14, 0, 'sine', 0.12, 0.45); },
    draw: function () { ting(0, 440, 0.12, 0.45); ting(0.16, 440, 0.1, 0.55); },
    tick: function () { tap(0, 1.35, 0.4); },
    lowtime: function () { tap(0, 1.5, 0.6); tone({ f0: 520, f1: 420, dur: 0.06, gain: 0.09, type: 'sine' }); },
    notify: function () { ting(0, 783.99, 0.11, 0.4); ting(0.09, 1046.5, 0.1, 0.5); },
    /* finishers (clean acoustic wood/paper/chime — zero sirens or harsh oscillators) */
    fSniper: function () { tap(0, 1.15, 0.85); noise({ when: 0.08, dur: 0.09, type: 'bandpass', f0: 1800, f1: 520, q: 1.1, gain: 0.18 }); ting(0.24, 587.33, 0.11, 0.55); },
    fRadiance: function () { arp([392, 493.88, 587.33, 783.99], 0.09, 0, 'sine', 0.11, 0.72); tap(0.42, 0.8, 0.75); },
    fSiege: function () { tap(0, 0.68, 1.0); noise({ when: 0.12, dur: 0.22, type: 'lowpass', f0: 950, f1: 280, gain: 0.2 }); ting(0.26, 392, 0.1, 0.6); },
    fStomp: function () { tap(0, 0.72, 1.0); tap(0.14, 0.88, 0.85); ting(0.28, 440, 0.1, 0.5); },
    fSlayer: function () { tap(0, 1.05, 0.85); arp([523.25, 659.25, 783.99], 0.09, 0.18, 'sine', 0.11, 0.5); },
    fPhantom: function () { noise({ dur: 0.24, type: 'bandpass', f0: 1600, f1: 900, q: 1.0, gain: 0.12 }); tap(0.2, 0.9, 0.75); ting(0.32, 659.25, 0.11, 0.65); },
    fCurtain: function () { noise({ dur: 0.2, type: 'bandpass', f0: 800, f1: 1800, q: 0.9, gain: 0.12 }); tap(0.16, 0.92, 0.8); ting(0.24, 587.33, 0.11, 0.55); },
    shatter: function () { tap(0, 0.88, 0.85); ting(0.03, 1318.5, 0.08, 0.32); ting(0.09, 1567.98, 0.07, 0.36); },
    matePrism: function () { tap(0, 0.78, 0.9); arp([523.25, 659.25, 783.99, 987.77, 1318.5], 0.075, 0.06, 'sine', 0.1, 0.85); },
    /* review badges */
    brilliant: function () { arp([659.25, 783.99, 987.77, 1318.5], 0.06, 0, 'sine', 0.13, 0.48); },
    great: function () { ting(0, 783.99, 0.13, 0.4); ting(0.08, 1046.5, 0.12, 0.48); },
    best: function () { ting(0, 880, 0.12, 0.42); },
    good: function () { tap(0, 1.08, 0.65); },
    book: function () { noise({ dur: 0.14, type: 'bandpass', f0: 650, f1: 1400, q: 0.9, gain: 0.13 }); tap(0.09, 0.92, 0.5); },
    inaccuracy: function () { tone({ f0: 330, f1: 294, dur: 0.14, gain: 0.1, type: 'sine' }); },
    mistake: function () { tone({ f0: 262, f1: 208, dur: 0.2, gain: 0.12, type: 'triangle', lp: 900 }); },
    miss: function () { tone({ f0: 294, f1: 220, dur: 0.18, gain: 0.11, type: 'sine' }); },
    blunder: function () { tone({ f0: 220, f1: 147, dur: 0.24, gain: 0.13, type: 'triangle', lp: 700 }); tone({ when: 0.1, f0: 175, f1: 110, dur: 0.28, gain: 0.11, type: 'sine' }); },
    /* UI */
    click: function () { tap(0, 1.45, 0.35); },
    hover: function () { tap(0, 1.65, 0.14); },
    page: function () { noise({ dur: 0.16, type: 'bandpass', f0: 500, f1: 1500, q: 0.9, gain: 0.11, attack: 0.03 }); },
    pencil: function () { scratch(3, 0.14, 0, 0.09); },
    stamp: function () { stamp(0, 0.72); },
    equip: function () { tap(0, 1.1, 0.65); ting(0.05, 880, 0.09, 0.28); },
    coin: function () { ting(0, 1046.5, 0.11, 0.22); ting(0.06, 1318.5, 0.11, 0.32); },
    buy: function () { LIB.coin(); setTimeout(function () { if (ensure()) tap(0, 0.95, 0.7); }, 140); },
    error: function () { tone({ f0: 200, f1: 155, dur: 0.13, gain: 0.12, type: 'triangle', lp: 650 }); },
    success: function () { arp([523.25, 659.25, 783.99], 0.075, 0, 'sine', 0.12, 0.35); },
    welcome: function () { tap(0, 0.9, 0.6); arp([523.25, 659.25], 0.09, 0.1, 'sine', 0.11, 0.42); }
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
