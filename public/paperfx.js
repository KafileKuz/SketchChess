/*! PaperFX v1 — เอนจินเอฟเฟกต์ธีมวาดมือ (canvas overlay) สำหรับ PaperChess
 *
 *  const fx = PaperFX.attach(boardElement);          // วาง canvas ทับกระดาน
 *  fx.move({ from:'e2', to:'e4', color:'w' });        // เล่นเอฟเฟกต์ตามชุดที่ equip ไว้ + เสียง
 *  fx.move({ from:'d4', to:'e5', captured:'p', color:'w' });
 *  fx.move({ from:'d1', to:'h5', check:true });
 *  fx.move({ from:'h5', to:'f7', mate:true, winner:'w' });
 *  fx.play('paperTear', { to:'e5', captured:'n', capturedColor:'b' });  // เล่นเอฟเฟกต์เดี่ยวๆ
 *  PaperFX.list('trail'|'land'|'capture'|'mate'|'special'|'badge')
 */
(function (global) {
  'use strict';

  /* ================= palette & math ================= */
  var INK = '#2a2420', RED = '#c0452f', CREAM = '#f6efdc', PAPER = '#faf4e4', TAN = '#d9c9a0',
      BLUE = '#3b5b8c', YEL = '#f2c94c', GOLD = '#b8862b', GREEN = '#5a7d4f', ORANGE = '#e08a2c', TEAL = '#2f8f8a',
      BROWN = '#8a6a45', GRAPHITE = '#5b5650';
  var P_W = '#fffaf0', P_B = '#2a2420', P_OUT = '#2a2420';
  var FONT = "'Caveat Brush','Kalam','Kanit','Patrick Hand','Comic Sans MS',cursive";
  var TAU = Math.PI * 2;

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function h(seed, i) { var x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }   // stable noise -1..1
  function clamp(v, a, b) { return Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(t, a, b) { return clamp((t - a) / (b - a)); }                       // sub-timeline 0..1
  function fade(t, from) { from = from == null ? 0.7 : from; return t < from ? 1 : Math.max(0, 1 - (t - from) / (1 - from)); }
  var ease = {
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    in: function (t) { return t * t * t; },
    io: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    back: function (t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    elastic: function (t) { return t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1; }
  };

  /* ================= hand-drawn primitives ================= */
  function pen(c, color, w, a) { c.strokeStyle = color; c.lineWidth = w; c.globalAlpha = a == null ? 1 : a; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([]); }
  // stroke a polyline between fractions a..b of its total length (so shapes "draw themselves")
  function trace(c, pts, a, b) {
    a = a == null ? 0 : a; b = b == null ? 1 : b;
    if (pts.length < 2 || b <= a) return;
    var L = [0], i;
    for (i = 1; i < pts.length; i++) L[i] = L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    var T = L[L.length - 1]; if (!T) return;
    var A = a * T, B = b * T, started = false;
    c.beginPath();
    for (i = 1; i < pts.length; i++) {
      if (L[i] < A) continue; if (L[i - 1] > B) break;
      var sl = L[i] - L[i - 1] || 1;
      var s = Math.max(A, L[i - 1]), e = Math.min(B, L[i]);
      var f1 = (s - L[i - 1]) / sl, f2 = (e - L[i - 1]) / sl;
      var x1 = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f1, y1 = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f1;
      var x2 = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f2, y2 = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f2;
      if (!started) { c.moveTo(x1, y1); started = true; }
      c.lineTo(x2, y2);
    }
    c.stroke();
  }
  function pointAt(pts, f) {                 // point at fraction of path length
    var L = [0], i; for (i = 1; i < pts.length; i++) L[i] = L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    var T = L[L.length - 1] * clamp(f); if (!T) return { x: pts[0][0], y: pts[0][1], ang: 0 };
    for (i = 1; i < pts.length; i++) if (L[i] >= T) {
      var k = (T - L[i - 1]) / (L[i] - L[i - 1] || 1);
      return { x: lerp(pts[i - 1][0], pts[i][0], k), y: lerp(pts[i - 1][1], pts[i][1], k), ang: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) };
    }
    var n = pts.length - 1; return { x: pts[n][0], y: pts[n][1], ang: 0 };
  }
  function wob(x1, y1, x2, y2, seed, amp, step) {      // wobbly line
    var len = Math.hypot(x2 - x1, y2 - y1) || 1, n = Math.max(2, Math.round(len / (step || 9)));
    var nx = -(y2 - y1) / len, ny = (x2 - x1) / len, out = [];
    for (var i = 0; i <= n; i++) {
      var f = i / n, o = (i === 0 || i === n) ? h(seed, i) * amp * .35 : h(seed, i) * amp;
      out.push([x1 + (x2 - x1) * f + nx * o, y1 + (y2 - y1) * f + ny * o]);
    }
    return out;
  }
  function curve(x1, y1, x2, y2, bend, seed, amp, steps) {   // arc with wobble
    var n = steps || 26, out = [], len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    for (var i = 0; i <= n; i++) {
      var f = i / n, o = Math.sin(Math.PI * f) * bend + h(seed, i) * (amp || 0) * (i === 0 || i === n ? .3 : 1);
      out.push([x1 + (x2 - x1) * f + nx * o, y1 + (y2 - y1) * f + ny * o]);
    }
    return out;
  }
  function circ(cx, cy, r, seed, amp, turns, start) {   // hand-drawn circle, slightly overshoots
    turns = turns || 1.08; start = start == null ? -Math.PI / 2 - .3 : start;
    var n = Math.max(40, Math.round(r * 1.7)), out = [];
    for (var i = 0; i <= n * turns; i++) {
      var a = start + (i / n) * TAU, k = i / n, rr = r * (1 + .05 * k) + h(seed, i) * (amp || 0);
      out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return out;
  }
  function rect(x, y, w, hh, seed, amp) {
    var a = wob(x, y, x + w, y, seed, amp), b = wob(x + w, y, x + w, y + hh, seed + 3, amp),
        d = wob(x + w, y + hh, x, y + hh, seed + 6, amp), e = wob(x, y + hh, x, y - hh * .06, seed + 9, amp);
    return a.concat(b, d, e);
  }
  function star(cx, cy, r1, r2, n, rot, seed, amp) {
    var out = [];
    for (var i = 0; i <= n * 2; i++) {
      var a = rot + (i / (n * 2)) * TAU, r = (i % 2 ? r2 : r1) + h(seed || 1, i) * (amp || 0);
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return out;
  }
  function spiral(cx, cy, r, turns, seed) {
    var n = Math.round(turns * 28), out = [];
    for (var i = 0; i <= n; i++) { var f = i / n, a = f * turns * TAU, rr = r * f + h(seed || 1, i) * 0.6; out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return out;
  }
  function zig(x1, y1, x2, y2, amp, n, seed) {
    var len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len, out = [[x1, y1]];
    for (var i = 1; i < n; i++) { var f = i / n, o = (i % 2 ? 1 : -1) * amp * (1 + h(seed || 1, i) * .3); out.push([x1 + (x2 - x1) * f + nx * o, y1 + (y2 - y1) * f + ny * o]); }
    out.push([x2, y2]); return out;
  }
  function heart(cx, cy, s) {
    var out = []; for (var i = 0; i <= 28; i++) { var t = i / 28 * TAU; out.push([cx + s * 16 * Math.pow(Math.sin(t), 3) / 16, cy - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]); }
    return out;
  }
  function path(c, pts, close) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); if (close) c.closePath(); }
  function text(c, str, x, y, size, color, rot, a, maxW) {
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.globalAlpha = a == null ? 1 : a;
    c.font = size + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
    if (maxW) { var w = c.measureText(str).width; if (w > maxW) { size = size * maxW / w; c.font = size + 'px ' + FONT; } }
    c.fillText(str, 0, 0); c.restore();
  }
  function hatchFill(c, x, y, w, hh, gap, prog, seed) {   // pencil hatching inside a box (clipped by caller)
    var n = Math.ceil((w + hh) / gap), shown = Math.ceil(n * prog);
    c.beginPath();
    for (var i = 0; i < shown; i++) { var o = i * gap + h(seed || 1, i) * 1.2; c.moveTo(x + o, y); c.lineTo(x + o - hh, y + hh); }
    c.stroke();
  }
  var GLYPH = { p: '♟︎', n: '♞︎', b: '♝︎', r: '♜︎', q: '♛︎', k: '♚︎' };
  function drawGlyph(c, type, color, x, y, size, alpha) {
    var ch = GLYPH[(type || 'p').toLowerCase()] || GLYPH.p, white = (color || 'b') === 'w';
    c.save(); c.globalAlpha *= alpha == null ? 1 : alpha;
    c.font = Math.round(size * .92) + 'px "Segoe UI Symbol","Noto Sans Symbols 2","DejaVu Sans",serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = Math.max(1.5, size * .045); c.strokeStyle = P_OUT; c.lineJoin = 'round';
    c.strokeText(ch, x, y + size * .04); c.fillStyle = white ? P_W : P_B; c.fillText(ch, x, y + size * .04);
    c.restore();
  }
  function drawSpriteOrGlyph(c, sprite, type, color, x, y, size, alpha, rot) {
    c.save();
    if (rot) { c.translate(x, y + size * .42); c.rotate(rot); c.translate(-x, -(y + size * .42)); }
    if (sprite) { c.globalAlpha *= alpha == null ? 1 : alpha; c.drawImage(sprite, x - size / 2, y - size / 2, size, size); }
    else { drawGlyph(c, type, color, x, y, size, alpha); }
    c.restore();
  }
  function drawPiece(c, e, cx, cy, size, alpha) {          // sprite ถ้ามี ไม่งั้นใช้ตัวอักษรหมากรุก
    var o = e.opts;
    drawSpriteOrGlyph(c, o.sprite, o.captured || 'p', o.capturedColor || 'b', cx, cy, size, alpha, 0);
  }

  /* ================= registry ================= */
  var REG = {};          // id -> def
  // def(id, label, category, durMs, drawFn(c,t,e), initFn(e), {rarity, sfx, native})
  function def(id, label, cat, dur, draw, init, meta) { REG[id] = { id: id, label: label, cat: cat, dur: dur, draw: draw, init: init, rarity: (meta && meta.rarity) || 'common', sfx: meta && meta.sfx, native: !!(meta && meta.native) }; }

  /* ============================================================
   *  MOVE EFFECTS — 'trail' (ลากจาก from → to) และ 'land' (ตรงช่องที่ไปลง)
   * ============================================================ */
  function ln(e, amp) { return wob(e.a.x, e.a.y, e.b.x, e.b.y, e.seed, amp == null ? e.S * .022 : amp, 9); }
  function tailHead(t, a, b, c0) { return [ease.in(seg(t, c0 == null ? .4 : c0, 1)) * (b || 1), ease.out(seg(t, 0, a || .45))]; }
  function dirOf(e) { var d = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y) || 1; return { x: (e.b.x - e.a.x) / d, y: (e.b.y - e.a.y) / d, len: d }; }
  function box(e) { return { x: e.b.x - e.S / 2, y: e.b.y - e.S / 2 }; }

  /* ---------- TRAILS ---------- */
  def('inkTrail', 'พู่กันหมึก', 'trail', 700, function (c, t, e) {
    var th = tailHead(t); pen(c, INK, e.S * .16, .1); trace(c, e.st.p, th[0], th[1]);
    pen(c, INK, e.S * .085, .92); trace(c, e.st.p, th[0], th[1]);
    pen(c, e.acc, e.S * .03, .85); trace(c, e.st.p2, th[0], th[1]);
  }, function (e) { e.st.p = ln(e); e.st.p2 = ln(e, e.S * .03).map(function (q, i) { return [q[0] + 2, q[1] - 2]; }); });

  def('pencilLine', 'เส้นดินสอ', 'trail', 800, function (c, t, e) {
    var k = ease.out(seg(t, 0, .4)), a = .75 * fade(t, .55);
    pen(c, GRAPHITE, 1.7, a); trace(c, e.st.p, 0, k); pen(c, GRAPHITE, 1.1, a * .8); trace(c, e.st.p2, 0, k);
  }, function (e) { e.st.p = ln(e, e.S * .03); e.st.p2 = wob(e.a.x, e.a.y + 3, e.b.x, e.b.y + 3, e.seed + 5, e.S * .035, 9); });

  def('dashedPath', 'เส้นประ', 'trail', 900, function (c, t, e) {
    pen(c, INK, 3.2, fade(t, .6)); c.setLineDash([e.S * .16, e.S * .13]); c.lineDashOffset = -t * 70;
    trace(c, e.st.p, 0, ease.out(seg(t, 0, .45)));
  }, function (e) { e.st.p = ln(e, e.S * .02); });

  def('arrowSketch', 'ลูกศรสเก็ตช์', 'trail', 950, function (c, t, e) {
    var k = ease.out(seg(t, 0, .4)), a = fade(t, .62), d = dirOf(e), ang = Math.atan2(d.y, d.x);
    pen(c, e.acc, 4, a); trace(c, e.st.p, 0, k);
    var hk = seg(t, .32, .5);
    if (hk > 0) { var s = e.S * .26 * hk; pen(c, e.acc, 4, a);
      c.beginPath(); c.moveTo(e.b.x - Math.cos(ang - .5) * s, e.b.y - Math.sin(ang - .5) * s); c.lineTo(e.b.x, e.b.y); c.lineTo(e.b.x - Math.cos(ang + .5) * s, e.b.y - Math.sin(ang + .5) * s); c.stroke(); }
  }, function (e) { e.st.p = ln(e); });

  def('scribbleTrail', 'ขีดเขียนยุ่งๆ', 'trail', 850, function (c, t, e) {
    var th = tailHead(t, .5, 1, .45); pen(c, INK, 2.4, .85); trace(c, e.st.p, th[0], th[1]);
  }, function (e) { var d = dirOf(e); e.st.p = zig(e.a.x, e.a.y, e.b.x, e.b.y, e.S * .17, Math.max(8, Math.round(d.len / (e.S * .12))), e.seed); });

  def('chalkDust', 'ผงชอล์ก', 'trail', 900, function (c, t, e) {
    e.st.ps.forEach(function (p) {
      var lt = seg(t, p.d, p.d + .5); if (lt <= 0 || lt >= 1) return;
      var x = lerp(e.a.x, e.b.x, p.u) + p.vx * lt * e.S, y = lerp(e.a.y, e.b.y, p.u) + p.vy * lt * e.S - lt * e.S * .25;
      c.globalAlpha = (1 - lt) * .75; c.fillStyle = p.col; c.beginPath(); c.arc(x, y, p.r * (1 - lt * .6), 0, TAU); c.fill();
    });
  }, function (e) { var r = e.rng; e.st.ps = []; for (var i = 0; i < 34; i++) e.st.ps.push({ u: r(), d: r() * .4, vx: (r() - .5) * .5, vy: (r() - .5) * .5, r: 1.5 + r() * 3.2, col: r() < .25 ? e.acc : (r() < .5 ? GRAPHITE : TAN) }); });

  def('inkDrops', 'หยดหมึก', 'trail', 950, function (c, t, e) {
    e.st.ps.forEach(function (p) {
      var lt = seg(t, p.d, p.d + .55); if (lt <= 0 || lt >= 1) return;
      var x = lerp(e.a.x, e.b.x, p.u), y = lerp(e.a.y, e.b.y, p.u) + lt * lt * e.S * .95;
      c.globalAlpha = (1 - lt * lt) * .95; c.fillStyle = INK; c.beginPath(); c.arc(x, y, p.r, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - p.r * .8, y - p.r * .4); c.lineTo(x, y - p.r * 2.6); c.lineTo(x + p.r * .8, y - p.r * .4); c.fill();
    });
  }, function (e) { var r = e.rng; e.st.ps = []; for (var i = 0; i < 12; i++) e.st.ps.push({ u: (i + r() * .6) / 12, d: (i / 12) * .35, r: 2.5 + r() * 3 }); });

  def('footprints', 'รอยเท้าหมึก', 'trail', 1100, function (c, t, e) {
    var d = dirOf(e), ang = Math.atan2(d.y, d.x);
    e.st.ps.forEach(function (p, i) {
      var lt = seg(t, p.d, p.d + .38); if (lt <= 0) return;
      var a = (lt < .15 ? lt / .15 : 1) * fade(seg(t, p.d + .15, p.d + .6), .0); if (a <= 0) return;
      var x = lerp(e.a.x, e.b.x, p.u) + -d.y * p.side * e.S * .1, y = lerp(e.a.y, e.b.y, p.u) + d.x * p.side * e.S * .1;
      c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = a * .85; c.fillStyle = INK;
      c.beginPath(); c.ellipse(0, 0, e.S * .075, e.S * .05, 0, 0, TAU); c.fill();
      for (var k = -1; k <= 1; k++) { c.beginPath(); c.arc(e.S * .1, k * e.S * .045, e.S * .02, 0, TAU); c.fill(); }
      c.restore();
    });
  }, function (e) { var d = dirOf(e), n = Math.max(3, Math.round(d.len / (e.S * .42))); e.st.ps = []; for (var i = 0; i < n; i++) e.st.ps.push({ u: (i + .5) / n, side: i % 2 ? 1 : -1, d: i / n * .5 }); });

  def('arcSwoosh', 'ปาดโค้ง', 'trail', 800, function (c, t, e) {
    var th = tailHead(t, .45); pen(c, e.acc, e.S * .07, .9); trace(c, e.st.p, th[0], th[1]);
    pen(c, INK, e.S * .025, .9); trace(c, e.st.p, th[0], th[1]);
  }, function (e) { var d = dirOf(e); e.st.p = curve(e.a.x, e.a.y, e.b.x, e.b.y, d.len * .28 * (e.seed % 2 ? 1 : -1), e.seed, e.S * .02); });

  def('highlighter', 'ปากกาไฮไลต์', 'trail', 900, function (c, t, e) {
    pen(c, YEL, e.S * .55, .5 * fade(t, .55)); c.lineCap = 'butt'; trace(c, e.st.p, 0, ease.out(seg(t, 0, .4)));
  }, function (e) { e.st.p = ln(e, e.S * .01); });

  def('speedLines', 'เส้นความเร็ว', 'trail', 600, function (c, t, e) {
    var d = dirOf(e), lt = ease.out(seg(t, 0, .8));
    pen(c, INK, 2.5, 1 - lt * .9);
    for (var i = 0; i < 6; i++) {
      var off = (i - 2.5) * e.S * .13, sx = e.b.x - d.x * (e.S * .35 + lt * e.S * 1.1) - d.y * off, sy = e.b.y - d.y * (e.S * .35 + lt * e.S * 1.1) + d.x * off, L = e.S * (.45 - Math.abs(i - 2.5) * .06) * (1 - lt * .5);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - d.x * L, sy - d.y * L); c.stroke();
    }
  });

  def('smudge', 'รอยเปื้อนดินสอ', 'trail', 1000, function (c, t, e) {
    var k = ease.out(seg(t, 0, .45)), a = fade(t, .5);
    for (var i = 0; i < 11; i++) { var u = i / 10; if (u > k) break;
      var x = lerp(e.a.x, e.b.x, u), y = lerp(e.a.y, e.b.y, u) + h(e.seed, i) * e.S * .05, g = c.createRadialGradient(x, y, 0, x, y, e.S * .34);
      g.addColorStop(0, 'rgba(70,64,58,.30)'); g.addColorStop(1, 'rgba(70,64,58,0)'); c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(x, y, e.S * .34, 0, TAU); c.fill(); }
  });

  def('waxCrayon', 'สีเทียน', 'trail', 900, function (c, t, e) {
    var th = tailHead(t, .45, 1, .5);
    for (var i = 0; i < 5; i++) { pen(c, e.acc, 3.4, .5); c.translate(0, 0); trace(c, e.st.ps[i], th[0], th[1]); }
  }, function (e) { e.st.ps = []; for (var i = 0; i < 5; i++) { var o = (i - 2) * e.S * .045; e.st.ps.push(wob(e.a.x, e.a.y + o, e.b.x, e.b.y + o, e.seed + i * 7, e.S * .03, 7)); } });

  def('stitches', 'ตะเข็บเย็บผ้า', 'trail', 1000, function (c, t, e) {
    var k = ease.out(seg(t, 0, .45)), a = fade(t, .6);
    pen(c, BLUE, 2.6, a); c.setLineDash([e.S * .12, e.S * .09]); trace(c, e.st.p, 0, k); c.setLineDash([]);
    [e.a, e.b].forEach(function (p, i) { if (i && k < .98) return; var s = e.S * .08; pen(c, BLUE, 2.6, a); c.beginPath(); c.moveTo(p.x - s, p.y - s); c.lineTo(p.x + s, p.y + s); c.moveTo(p.x + s, p.y - s); c.lineTo(p.x - s, p.y + s); c.stroke(); });
  }, function (e) { e.st.p = ln(e, 0); }, { rarity: 'rare' });

  def('paperPlane', 'เครื่องบินกระดาษ', 'trail', 950, function (c, t, e) {
    var k = ease.io(seg(t, 0, .8)), a = fade(t, .85), p = pointAt(e.st.p, k);
    pen(c, GRAPHITE, 1.8, a * .8); c.setLineDash([5, 6]); trace(c, e.st.p, 0, k); c.setLineDash([]);
    c.save(); c.translate(p.x, p.y); c.rotate(p.ang); var s = e.S / 38; c.globalAlpha = a;
    c.beginPath(); c.moveTo(14 * s, 0); c.lineTo(-10 * s, -8 * s); c.lineTo(-4 * s, 0); c.lineTo(-10 * s, 8 * s); c.closePath();
    c.fillStyle = '#fffdf6'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
    c.beginPath(); c.moveTo(14 * s, 0); c.lineTo(-4 * s, 0); c.stroke(); c.restore();
  }, function (e) { var d = dirOf(e); e.st.p = curve(e.a.x, e.a.y, e.b.x, e.b.y, d.len * .22, e.seed, 0); }, { rarity: 'rare' });

  def('comet', 'ดาวหางหมึก', 'trail', 800, function (c, t, e) {
    var k = ease.out(seg(t, 0, .7)), a = fade(t, .75);
    for (var i = 14; i >= 0; i--) { var f = k - i * .03; if (f < 0) continue; var p = pointAt(e.st.p, f); c.globalAlpha = a * (1 - i / 15) * .7; c.fillStyle = i % 3 ? INK : e.acc; c.beginPath(); c.arc(p.x, p.y, e.S * .1 * (1 - i / 17), 0, TAU); c.fill(); }
  }, function (e) { e.st.p = ln(e, e.S * .02); }, { rarity: 'rare' });

  def('heartTrail', 'หัวใจโดนัท', 'trail', 1000, function (c, t, e) {
    for (var i = 0; i < 6; i++) { var lt = seg(t, i * .08, i * .08 + .4); if (lt <= 0) continue; var u = (i + 1) / 6, x = lerp(e.a.x, e.b.x, u), y = lerp(e.a.y, e.b.y, u) - lt * e.S * .2, s = e.S * .2 * ease.back(Math.min(1, lt * 2));
      c.globalAlpha = fade(lt, .5); path(c, heart(x, y, s)); c.fillStyle = e.acc; c.globalAlpha *= .55; c.fill(); pen(c, INK, 2, fade(lt, .5)); c.stroke(); }
  }, null, { rarity: 'rare' });

  def('starTrail', 'ดาวโรย', 'trail', 1000, function (c, t, e) {
    for (var i = 0; i < 6; i++) { var lt = seg(t, i * .08, i * .08 + .45); if (lt <= 0) continue; var u = (i + 1) / 6, x = lerp(e.a.x, e.b.x, u), y = lerp(e.a.y, e.b.y, u);
      var s = e.S * .16 * ease.back(Math.min(1, lt * 2)); path(c, star(x, y, s, s * .45, 5, lt * 1.4 - Math.PI / 2, 1, 0), true);
      c.globalAlpha = fade(lt, .5); c.fillStyle = YEL; c.fill(); pen(c, INK, 2, fade(lt, .5)); c.stroke(); }
  }, null, { rarity: 'rare' });

  def('noteTrail', 'โน้ตดนตรี', 'trail', 1100, function (c, t, e) {
    var N = ['♪', '♫', '♪', '♬', '♫'];
    for (var i = 0; i < 5; i++) { var lt = seg(t, i * .1, i * .1 + .5); if (lt <= 0 || lt >= 1) continue; var u = (i + 1) / 5, x = lerp(e.a.x, e.b.x, u) + Math.sin(lt * 6 + i) * e.S * .08, y = lerp(e.a.y, e.b.y, u) - lt * e.S * .6;
      text(c, N[i], x, y, e.S * .42, i % 2 ? e.acc : INK, Math.sin(lt * 5 + i) * .25, 1 - lt * lt); }
  }, null, { rarity: 'rare' });

  /* ---------- LANDINGS (outline & marks) ---------- */
  def('outlineSquare', 'ขอบช่องวาดมือ', 'land', 800, function (c, t, e) {
    var b = box(e); pen(c, INK, 3.4, fade(t, .6)); trace(c, rect(b.x + 3, b.y + 3, e.S - 6, e.S - 6, e.seed, 1.6), 0, ease.out(seg(t, 0, .4)));
  });
  def('doubleOutline', 'ขอบซ้อนสองชั้น', 'land', 900, function (c, t, e) {
    var b = box(e), a = fade(t, .6); pen(c, INK, 3, a); trace(c, rect(b.x + 4, b.y + 4, e.S - 8, e.S - 8, e.seed, 1.8), 0, ease.out(seg(t, 0, .35)));
    pen(c, e.acc, 2.6, a); trace(c, rect(b.x + 1, b.y + 1, e.S - 2, e.S - 2, e.seed + 11, 2.4), 0, ease.out(seg(t, .12, .5)));
  });
  def('circleMark', 'วงปากกาแดง', 'land', 900, function (c, t, e) {
    pen(c, e.acc, 4.2, fade(t, .6)); trace(c, e.st.p, 0, ease.out(seg(t, 0, .4)));
    pen(c, e.acc, 2.2, fade(t, .6) * .8); trace(c, e.st.p2, 0, ease.out(seg(t, .15, .5)));
  }, function (e) { e.st.p = circ(e.b.x, e.b.y, e.S * .43, e.seed, 1.4); e.st.p2 = circ(e.b.x, e.b.y, e.S * .47, e.seed + 4, 1.6, 1.05, -2); });
  def('cornerBrackets', 'วงเล็บมุม', 'land', 800, function (c, t, e) {
    var b = box(e), k = ease.out(seg(t, 0, .35)), L = e.S * .3 * k, inset = e.S * .06 + (1 - k) * e.S * .14; pen(c, INK, 4, fade(t, .6));
    [[0, 0, 1, 1], [1, 0, -1, 1], [1, 1, -1, -1], [0, 1, 1, -1]].forEach(function (q) {
      var x = b.x + q[0] * e.S + q[2] * inset, y = b.y + q[1] * e.S + q[3] * inset; c.beginPath(); c.moveTo(x + q[2] * L, y); c.lineTo(x, y); c.lineTo(x, y + q[3] * L); c.stroke(); });
  });
  def('inkRipple', 'ระลอกหมึก', 'land', 900, function (c, t, e) {
    for (var i = 0; i < 3; i++) { var lt = seg(t, i * .14, i * .14 + .65); if (lt <= 0 || lt >= 1) continue; pen(c, i === 1 ? e.acc : INK, 3.2 - lt * 2, (1 - lt) * .9); trace(c, circ(e.b.x, e.b.y, e.S * (.25 + lt * .8), e.seed + i, 1.2, 1.02), 0, 1); }
  });
  def('stampRing', 'ตราประทับ', 'land', 800, function (c, t, e) {
    var b = box(e), s = lerp(1.7, 1, ease.out(seg(t, 0, .18))), a = fade(t, .6) * clamp(seg(t, 0, .1) * 3 + .2);
    c.save(); c.translate(e.b.x, e.b.y); c.rotate(.03); c.scale(s, s); pen(c, e.acc, 6, a);
    c.beginPath(); c.rect(-e.S * .45, -e.S * .45, e.S * .9, e.S * .9); c.stroke(); pen(c, e.acc, 2, a * .7); c.beginPath(); c.rect(-e.S * .38, -e.S * .38, e.S * .76, e.S * .76); c.stroke(); c.restore();
    var im = seg(t, .15, .5); if (im > 0 && im < 1) { pen(c, INK, 2.4, 1 - im); for (var i = 0; i < 8; i++) { var an = i / 8 * TAU + .4; c.beginPath(); c.moveTo(e.b.x + Math.cos(an) * e.S * (.62 + im * .2), e.b.y + Math.sin(an) * e.S * (.62 + im * .2)); c.lineTo(e.b.x + Math.cos(an) * e.S * (.74 + im * .3), e.b.y + Math.sin(an) * e.S * (.74 + im * .3)); c.stroke(); } }
  });
  def('xMark', 'กากบาทปากกา', 'land', 800, function (c, t, e) {
    var k = seg(t, 0, .35), s = e.S * .3, x = e.b.x, y = e.b.y; pen(c, e.acc, 5, fade(t, .6));
    var k1 = clamp(k * 2), k2 = clamp(k * 2 - 1);
    c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(lerp(x - s, x + s, k1), lerp(y - s, y + s, k1)); c.stroke();
    if (k2 > 0) { c.beginPath(); c.moveTo(x + s, y - s); c.lineTo(lerp(x + s, x - s, k2), lerp(y - s, y + s, k2)); c.stroke(); }
  });
  def('underline', 'ขีดเส้นใต้', 'land', 800, function (c, t, e) {
    var b = box(e); pen(c, e.acc, 4, fade(t, .6)); trace(c, wob(b.x + e.S * .08, b.y + e.S * .94, b.x + e.S * .92, b.y + e.S * .9, e.seed, 2.2), 0, ease.out(seg(t, 0, .3)));
    pen(c, e.acc, 3, fade(t, .6)); trace(c, wob(b.x + e.S * .18, b.y + e.S * 1.02, b.x + e.S * .84, b.y + e.S * .98, e.seed + 3, 2.2), 0, ease.out(seg(t, .15, .45)));
  });
  def('starBurst', 'ดาวระเบิด', 'land', 900, function (c, t, e) {
    e.st.ps.forEach(function (p, i) { var lt = ease.out(seg(t, 0, .7)), a = fade(t, .55), r = e.S * (.18 - lt * .06), d = e.S * (.3 + lt * .55);
      path(c, star(e.b.x + Math.cos(p.a) * d, e.b.y + Math.sin(p.a) * d, r, r * .45, 5, p.a + lt * 2, 2, 0), true); c.globalAlpha = a; c.fillStyle = i % 2 ? YEL : CREAM; c.fill(); pen(c, INK, 2, a); c.stroke(); });
  }, function (e) { e.st.ps = []; for (var i = 0; i < 7; i++) e.st.ps.push({ a: i / 7 * TAU + e.rng() * .4 }); });
  def('sparkle', 'ประกายระยิบ', 'land', 900, function (c, t, e) {
    e.st.ps.forEach(function (p) { var lt = seg(t, p.d, p.d + .5); if (lt <= 0 || lt >= 1) return; var s = p.s * Math.sin(lt * Math.PI) * e.S;
      path(c, star(e.b.x + p.x * e.S, e.b.y + p.y * e.S, s, s * .12, 4, Math.PI / 4 * 0 - Math.PI / 2, 1, 0), true); c.globalAlpha = 1; c.fillStyle = p.c; c.fill(); pen(c, INK, 1.5, 1); c.stroke(); });
  }, function (e) { var r = e.rng; e.st.ps = []; for (var i = 0; i < 7; i++) e.st.ps.push({ x: (r() - .5) * 1.1, y: (r() - .5) * 1.1, s: .12 + r() * .16, d: r() * .4, c: i % 2 ? YEL : '#fffdf4' }); });
  def('splatter', 'หมึกสาด', 'land', 1000, function (c, t, e) {
    var k = ease.out(seg(t, 0, .2)), a = fade(t, .55) * .92; c.globalAlpha = a; c.fillStyle = INK;
    var pts = []; for (var i = 0; i < 22; i++) { var an = i / 22 * TAU, r = e.S * (.2 + .08 * (1 + h(e.seed, i))) * k * (i % 2 ? 1.15 : .9); pts.push([e.b.x + Math.cos(an) * r, e.b.y + Math.sin(an) * r]); } path(c, pts, true); c.fill();
    e.st.ps.forEach(function (p) { var d = e.S * p.d * ease.out(seg(t, 0, .3)); c.beginPath(); c.arc(e.b.x + Math.cos(p.a) * d, e.b.y + Math.sin(p.a) * d, p.r * (e.S / 58), 0, TAU); c.fill(); });
  }, function (e) { var r = e.rng; e.st.ps = []; for (var i = 0; i < 16; i++) e.st.ps.push({ a: r() * TAU, d: .3 + r() * .55, r: 1.5 + r() * 5 }); });
  def('paperConfetti', 'ปาร์ตี้กระดาษ', 'land', 1300, function (c, t, e) {
    var sec = t * e.dur / 1000;
    e.st.ps.forEach(function (p) { var x = e.b.x + p.vx * sec * e.S, y = e.b.y + p.vy * sec * e.S + 2.4 * sec * sec * e.S; c.save(); c.translate(x, y); c.rotate(p.r + p.vr * sec); c.globalAlpha = fade(t, .7);
      c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); pen(c, INK, 1.2, c.globalAlpha); c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore(); });
  }, function (e) { var r = e.rng, C = [RED, YEL, BLUE, GREEN, '#fffdf4']; e.st.ps = []; for (var i = 0; i < 26; i++) { var a = -Math.PI / 2 + (r() - .5) * 2.4, v = .8 + r() * 1.6; e.st.ps.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: r() * TAU, vr: (r() - .5) * 12, w: 6 + r() * 7, h: 4 + r() * 5, c: C[i % 5] }); } }, { rarity: 'rare' });
  def('puffCloud', 'ควันก้อนเมฆ', 'land', 900, function (c, t, e) {
    var k = ease.out(seg(t, 0, .6)), a = fade(t, .5);
    e.st.ps.forEach(function (p) { var x = e.b.x + Math.cos(p.a) * e.S * .38 * k, y = e.b.y + Math.sin(p.a) * e.S * .3 * k, r = e.S * p.r * (.4 + k * .6);
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.globalAlpha = a * .55; c.fillStyle = '#fffdf4'; c.fill(); pen(c, INK, 2.4, a); c.stroke(); });
  }, function (e) { e.st.ps = []; for (var i = 0; i < 6; i++) e.st.ps.push({ a: i / 6 * TAU + .3, r: .16 + e.rng() * .08 }); });
  def('lightning', 'สายฟ้า', 'land', 700, function (c, t, e) {
    var vis = ease.out(seg(t, 0, .2)) * fade(t, .45); if (vis <= 0) return;
    e.st.bolts.forEach(function (b, i) { var p = b.map(function (q) { return [e.b.x + q[0] * e.S, e.b.y + q[1] * e.S]; }); pen(c, INK, 6, vis); trace(c, p, 0, 1); pen(c, YEL, 3, vis); trace(c, p, 0, 1); });
  }, function (e) { var r = e.rng; e.st.bolts = []; for (var i = 0; i < 6; i++) { var a = i / 6 * TAU + .3, pts = []; for (var k = 0; k <= 5; k++) { var rr = .28 + k * .12, aa = a + (k % 2 ? .12 : -.12) * (k ? 1 : 0); pts.push([Math.cos(aa) * rr, Math.sin(aa) * rr]); } e.st.bolts.push(pts); } }, { rarity: 'rare' });
  def('flame', 'เปลวไฟขีดเขียน', 'land', 1000, function (c, t, e) {
    e.st.ps.forEach(function (p) { var lt = seg(t, p.d, p.d + .7); if (lt <= 0 || lt >= 1) return; var s = e.S * p.s * (1 - lt * .4), x = e.b.x + p.x * e.S + Math.sin(lt * 9 + p.d * 9) * e.S * .05, y = e.b.y + e.S * .25 - lt * e.S * .75, a = 1 - lt * lt;
      c.beginPath(); c.moveTo(x, y - s * 1.4); c.bezierCurveTo(x + s * 1.1, y - s * .3, x + s * .8, y + s * .8, x, y + s * .8); c.bezierCurveTo(x - s * .8, y + s * .8, x - s * 1.1, y - s * .3, x, y - s * 1.4);
      c.globalAlpha = a * .8; c.fillStyle = ORANGE; c.fill(); pen(c, INK, 2.2, a); c.stroke(); });
  }, function (e) { e.st.ps = [{ x: -.22, s: .17, d: .05 }, { x: .02, s: .22, d: 0 }, { x: .24, s: .15, d: .12 }]; }, { rarity: 'epic' });
  def('spiralDraw', 'ก้นหอยวนๆ', 'land', 900, function (c, t, e) {
    pen(c, e.acc, 3.2, fade(t, .6)); trace(c, e.st.p, 0, ease.out(seg(t, 0, .5)));
  }, function (e) { e.st.p = spiral(e.b.x, e.b.y, e.S * .42, 2.6, e.seed); });
  def('crosshatch', 'ลายเส้นแรเงา', 'land', 900, function (c, t, e) {
    var b = box(e), a = fade(t, .55); c.save(); c.beginPath(); c.rect(b.x, b.y, e.S, e.S); c.clip(); pen(c, INK, 1.6, .6 * a); hatchFill(c, b.x, b.y, e.S, e.S, e.S * .11, ease.out(seg(t, 0, .4)), e.seed);
    pen(c, INK, 1.4, .45 * a); c.save(); c.translate(b.x + e.S, b.y); c.scale(-1, 1); hatchFill(c, 0, 0, e.S, e.S, e.S * .13, ease.out(seg(t, .15, .55)), e.seed + 2); c.restore(); c.restore();
  });
  def('paperFold', 'พับมุมกระดาษ', 'land', 1000, function (c, t, e) {
    var b = box(e), fs = e.S * .42 * ease.back(seg(t, 0, .3)), a = fade(t, .6); c.globalAlpha = a;
    c.beginPath(); c.moveTo(b.x + e.S - fs, b.y); c.lineTo(b.x + e.S, b.y + fs); c.lineTo(b.x + e.S - fs, b.y + fs); c.closePath(); c.fillStyle = TAN; c.fill(); pen(c, INK, 2.4, a); c.stroke();
    pen(c, INK, 1.4, a * .5); c.beginPath(); c.moveTo(b.x + e.S - fs * .65, b.y + fs * .55); c.lineTo(b.x + e.S - fs * .25, b.y + fs * .85); c.stroke();
  });
  def('tape', 'เทปกระดาษ', 'land', 1100, function (c, t, e) {
    var b = box(e), s = ease.back(seg(t, 0, .25)), a = fade(t, .7);
    [[b.x + 2, b.y + 2, -.75], [b.x + e.S - 2, b.y + e.S - 2, -.75]].forEach(function (p, i) { c.save(); c.translate(p[0], p[1]); c.rotate(p[2]); c.scale(s, s); c.globalAlpha = a * .85;
      c.fillStyle = i ? 'rgba(224,138,44,.85)' : 'rgba(242,201,76,.88)'; c.fillRect(-e.S * .27, -e.S * .08, e.S * .54, e.S * .16);
      pen(c, INK, 1.2, a * .6); c.setLineDash([3, 3]); c.strokeRect(-e.S * .27, -e.S * .08, e.S * .54, e.S * .16); c.restore(); });
  }, null, { rarity: 'rare' });
  def('eraserRub', 'ยางลบถู', 'land', 800, function (c, t, e) {
    var b = box(e), k = ease.out(seg(t, 0, .45)); pen(c, '#fffdf4', e.S * .2, .9 * fade(t, .55)); trace(c, zig(b.x + e.S * .1, b.y + e.S * .15, b.x + e.S * .9, b.y + e.S * .85, e.S * .22, 7, e.seed), 0, k);
    e.st.ps.forEach(function (p) { var lt = seg(t, p.d, p.d + .5); if (lt <= 0 || lt >= 1) return; c.globalAlpha = 1 - lt; c.fillStyle = '#e9b8b0'; c.beginPath(); c.ellipse(e.b.x + p.x * e.S, e.b.y + p.y * e.S + lt * e.S * .3, 3, 1.8, p.x * 6, 0, TAU); c.fill(); });
  }, function (e) { var r = e.rng; e.st.ps = []; for (var i = 0; i < 9; i++) e.st.ps.push({ x: (r() - .5) * .9, y: (r() - .5) * .8, d: .1 + r() * .3 }); });
  def('inkBloom', 'หมึกบานน้ำ', 'land', 1200, function (c, t, e) {
    var k = ease.out(seg(t, 0, .6)), r = e.S * (.15 + k * .85), g = c.createRadialGradient(e.b.x, e.b.y, 0, e.b.x, e.b.y, r);
    g.addColorStop(0, 'rgba(42,36,32,.34)'); g.addColorStop(.7, 'rgba(42,36,32,.18)'); g.addColorStop(1, 'rgba(42,36,32,0)'); c.globalAlpha = fade(t, .45); c.fillStyle = g; c.beginPath(); c.arc(e.b.x, e.b.y, r, 0, TAU); c.fill();
    pen(c, INK, 1.6, .5 * fade(t, .45)); trace(c, circ(e.b.x, e.b.y, r * .72, e.seed, 2.2, 1.02), 0, 1);
  }, null, { rarity: 'rare' });
  def('coffeeRing', 'รอยแก้วกาแฟ', 'land', 1500, function (c, t, e) {
    var a = fade(t, .6), k = ease.out(seg(t, 0, .2)); pen(c, BROWN, 5, .5 * a); trace(c, circ(e.b.x + 3, e.b.y - 2, e.S * .4, e.seed, 2.2, 1.0, 1), 0, k);
    pen(c, BROWN, 2, .4 * a); trace(c, circ(e.b.x + 3, e.b.y - 2, e.S * .34, e.seed + 2, 1.6, .9, 2), 0, k);
    c.globalAlpha = a * .5; c.fillStyle = BROWN; [[.45, .1, 3], [-.42, .22, 2], [.1, -.47, 2.4]].forEach(function (p) { c.beginPath(); c.arc(e.b.x + p[0] * e.S, e.b.y + p[1] * e.S, p[2], 0, TAU); c.fill(); });
  });
  def('shockwave', 'คลื่นกระแทก', 'land', 800, function (c, t, e) {
    var lt = ease.out(seg(t, 0, .8)); pen(c, INK, 5 * (1 - lt) + 1, 1 - lt); trace(c, circ(e.b.x, e.b.y, e.S * (.3 + lt * 1.8), e.seed, 2.2, 1.03), 0, 1);
    pen(c, e.acc, 2.2, (1 - lt) * .8); trace(c, circ(e.b.x, e.b.y, e.S * (.2 + lt * 1.3), e.seed + 4, 2, 1.03), 0, 1);
  });
  def('orbitDots', 'จุดโคจร', 'land', 1100, function (c, t, e) {
    var a = fade(t, .6), s = ease.out(seg(t, 0, .25));
    for (var i = 0; i < 6; i++) { var an = i / 6 * TAU + t * TAU * 1.3, r = e.S * .58 * s; c.globalAlpha = a; c.fillStyle = i % 2 ? e.acc : INK; c.beginPath(); c.arc(e.b.x + Math.cos(an) * r, e.b.y + Math.sin(an) * r, e.S * .06 * (1 - t * .5), 0, TAU); c.fill(); }
  });
  def('rainDoodle', 'ฝนขีดเส้น', 'land', 1100, function (c, t, e) {
    var a = fade(t, .7); pen(c, BLUE, 2.2, a);
    e.st.ps.forEach(function (p) { var lt = (t * 2.2 + p.o) % 1, y = e.b.y - e.S * .9 + lt * e.S * 1.3, x = e.b.x + p.x * e.S - lt * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + e.S * .16); c.stroke(); });
    var pl = seg(t, .3, .8); if (pl > 0) { pen(c, BLUE, 2, (1 - pl) * a); trace(c, circ(e.b.x, e.b.y + e.S * .38, e.S * .3 * pl, e.seed, 1, 1.02), 0, 1); }
  }, function (e) { e.st.ps = []; for (var i = 0; i < 14; i++) e.st.ps.push({ x: (e.rng() - .5) * 1.1, o: e.rng() }); });
  def('snowflakes', 'เกล็ดหิมะ', 'land', 1300, function (c, t, e) {
    var a = fade(t, .6);
    e.st.ps.forEach(function (p, i) { var lt = (t * 1.1 + p.o) % 1, x = e.b.x + p.x * e.S + Math.sin(lt * 7 + i) * e.S * .1, y = e.b.y - e.S * .8 + lt * e.S * 1.5, r = e.S * p.r; pen(c, BLUE, 1.8, a * (1 - lt * .3));
      c.beginPath(); for (var k = 0; k < 3; k++) { var an = k / 3 * Math.PI + lt * 3; c.moveTo(x + Math.cos(an) * r, y + Math.sin(an) * r); c.lineTo(x - Math.cos(an) * r, y - Math.sin(an) * r); } c.stroke(); });
  }, function (e) { e.st.ps = []; for (var i = 0; i < 8; i++) e.st.ps.push({ x: (e.rng() - .5) * 1.1, o: e.rng(), r: .06 + e.rng() * .07 }); }, { rarity: 'rare' });
  def('bubbles', 'ฟองสบู่', 'land', 1200, function (c, t, e) {
    e.st.ps.forEach(function (p) { var lt = seg(t, p.d, p.d + .7); if (lt <= 0 || lt >= 1) return; var x = e.b.x + p.x * e.S + Math.sin(lt * 6 + p.d * 8) * e.S * .06, y = e.b.y + e.S * .3 - lt * e.S * .95, r = e.S * p.r;
      pen(c, TEAL, 2, (1 - lt * lt)); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.globalAlpha = (1 - lt * lt) * .15; c.fillStyle = TEAL; c.fill(); pen(c, TEAL, 1.6, 1 - lt * lt); c.beginPath(); c.arc(x, y, r * .6, -2.6, -1.8); c.stroke(); });
  }, function (e) { e.st.ps = []; for (var i = 0; i < 8; i++) e.st.ps.push({ x: (e.rng() - .5) * .8, d: e.rng() * .3, r: .07 + e.rng() * .09 }); });
  def('musicNotes', 'โน้ตลอยขึ้น', 'land', 1200, function (c, t, e) {
    var N = ['♪', '♫', '♬', '♪'];
    e.st.ps.forEach(function (p, i) { var lt = seg(t, p.d, p.d + .65); if (lt <= 0 || lt >= 1) return; text(c, N[i % 4], e.b.x + p.x * e.S + Math.sin(lt * 5 + i) * e.S * .08, e.b.y - lt * e.S * .9, e.S * .42, i % 2 ? e.acc : INK, Math.sin(lt * 4 + i) * .3, 1 - lt * lt); });
  }, function (e) { e.st.ps = []; for (var i = 0; i < 4; i++) e.st.ps.push({ x: (i - 1.5) * .26, d: i * .1 }); });
  def('crownPop', 'มงกุฎเด้ง', 'land', 1100, function (c, t, e) {
    var s = e.S * ease.back(seg(t, 0, .3)), a = fade(t, .65), y = e.b.y - e.S * (.55 + seg(t, 0, .5) * .12); c.save(); c.translate(e.b.x, y); c.globalAlpha = a;
    c.beginPath(); [[-.3, .12], [-.3, -.22], [-.14, -.05], [0, -.3], [.14, -.05], [.3, -.22], [.3, .12]].forEach(function (p, i) { i ? c.lineTo(p[0] * s * 1.3, p[1] * s * 1.3) : c.moveTo(p[0] * s * 1.3, p[1] * s * 1.3); }); c.closePath();
    c.fillStyle = YEL; c.fill(); pen(c, INK, 3, a); c.stroke(); [[-.3, -.22], [0, -.3], [.3, -.22]].forEach(function (p) { c.beginPath(); c.arc(p[0] * s * 1.3, p[1] * s * 1.3, 3, 0, TAU); c.fillStyle = e.acc; c.fill(); }); c.restore();
  }, null, { rarity: 'epic' });
  def('comicPow', 'POW! การ์ตูน', 'land', 900, function (c, t, e) {
    var s = ease.elastic(seg(t, 0, .35)), a = fade(t, .65); c.save(); c.translate(e.b.x, e.b.y); c.rotate(-.12); c.scale(s, s); c.globalAlpha = a;
    path(c, star(0, 0, e.S * .78, e.S * .46, 9, 0, e.seed, 2), true); c.fillStyle = YEL; c.fill(); pen(c, INK, 3.4, a); c.stroke();
    c.font = Math.round(e.S * .42) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = e.acc; c.strokeStyle = INK; c.lineWidth = 3; c.strokeText('POW!', 0, 2); c.fillText('POW!', 0, 2); c.restore();
  }, null, { rarity: 'epic' });
  def('flowerDoodle', 'ดอกไม้บาน', 'land', 1100, function (c, t, e) {
    var k = ease.back(seg(t, 0, .45)), a = fade(t, .6);
    for (var i = 0; i < 6; i++) { var an = i / 6 * TAU + t * .6; c.save(); c.translate(e.b.x + Math.cos(an) * e.S * .22 * k, e.b.y + Math.sin(an) * e.S * .22 * k); c.rotate(an); c.beginPath(); c.ellipse(0, 0, e.S * .2 * k, e.S * .11 * k, 0, 0, TAU); c.globalAlpha = a * .6; c.fillStyle = e.acc; c.fill(); pen(c, INK, 2, a); c.stroke(); c.restore(); }
    c.globalAlpha = a; c.beginPath(); c.arc(e.b.x, e.b.y, e.S * .09 * k, 0, TAU); c.fillStyle = YEL; c.fill(); pen(c, INK, 2, a); c.stroke();
  }, null, { rarity: 'rare' });

  /* ============================================================
   *  CAPTURE EFFECTS — ตอนกินหมาก (ฉีกกระดาษ ฯลฯ)  ใช้ opts.captured ('p','n','b','r','q'), opts.capturedColor ('w'|'b'), opts.sprite (img/canvas ถ้ามี)
   * ============================================================ */
  function splitRect(w, hh, mode, seed, amp) {
    var p0, p1, n = 13, tear = [], cA, cB;
    if (mode === 'v') { p0 = [w * (.4 + .1 * h(seed, 1)), 0]; p1 = [w * (.4 + .1 * h(seed, 2)), hh]; cA = [[0, hh], [0, 0]]; cB = [[w, 0], [w, hh]]; }
    else if (mode === 'h') { p0 = [0, hh * (.42 + .08 * h(seed, 1))]; p1 = [w, hh * (.42 + .08 * h(seed, 2))]; cA = [[w, 0], [0, 0]]; cB = [[0, hh], [w, hh]]; }
    else { p0 = [w * .18, 0]; p1 = [w, hh * .82]; cA = [[w, 0]]; cB = [[0, 0], [0, hh], [w, hh]]; }
    var L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = -(p1[1] - p0[1]) / L, ny = (p1[0] - p0[0]) / L, a = amp || Math.min(w, hh) * .07;
    for (var i = 0; i <= n; i++) {
      var f = i / n, j = (i === 0 || i === n) ? 0 : h(seed, i + 10) * a + (i % 2 ? 1 : -1) * a * .45;
      tear.push([lerp(p0[0], p1[0], f) + nx * j, lerp(p0[1], p1[1], f) + ny * j]);
    }
    function cm(poly) { var x = 0, y = 0; poly.forEach(function (p) { x += p[0]; y += p[1]; }); return [x / poly.length, y / poly.length]; }
    var A = tear.concat(cA), B = tear.slice().reverse().concat(cB);
    return { tear: tear, A: A, B: B, cmA: cm(A), cmB: cm(B) };
  }
  // วาดครึ่งกระดาษที่ฉีกแล้ว (poly อยู่ใน local coords ของช่อง/แผ่น), content(c) วาดเนื้อหาในนั้น
  function drawTornHalf(c, poly, tear, cm, ox, oy, rot, alpha, content, shadow) {
    c.save(); c.translate(cm[0] + ox, cm[1] + oy); c.rotate(rot); c.translate(-cm[0], -cm[1]); c.globalAlpha = alpha;
    if (shadow) { c.shadowColor = 'rgba(40,30,20,.28)'; c.shadowBlur = 8; c.shadowOffsetY = 4; }
    path(c, poly, true); c.fillStyle = PAPER; c.fill(); c.shadowColor = 'transparent';
    c.save(); path(c, poly, true); c.clip(); content(c); c.restore();
    path(c, poly, true); pen(c, INK, 1.5, alpha * .45); c.stroke();
    path(c, tear, false); pen(c, '#fffdf6', 4.5, alpha); c.stroke();            // ขอบฉีก: เส้นใยกระดาษสีขาว
    pen(c, TAN, 1.2, alpha * .9); c.stroke();
    c.restore();
  }
  function tearFactory(mode, label, sfx, rar) {
    var id = mode === 'v' ? 'paperTear' : mode === 'h' ? 'paperTearH' : 'paperTearDiag';
    var dirs = { v: [[-1, -.25], [1, -.25]], h: [[0, -1], [0, 1]], d: [[1, -1], [-.7, 1]] }[mode];
    def(id, label, 'capture', 1250, function (c, t, e) {
      var b = box(e), S = e.S, sp = e.st.sp, sep = ease.out(seg(t, 0, .4)), fall = Math.pow(seg(t, .28, 1), 2), a = fade(t, .72);
      c.save(); c.translate(b.x, b.y);
      var content = function (cc) { drawPiece(cc, e, S / 2, S / 2, S * .92); };
      var d0 = dirs[0], d1 = dirs[1], s0 = Math.hypot(d0[0], d0[1]), s1 = Math.hypot(d1[0], d1[1]);
      drawTornHalf(c, sp.A, sp.tear, sp.cmA, d0[0] / s0 * sep * S * .55, d0[1] / s0 * sep * S * .5 + fall * S * 1.9, -(sep * .5 + fall * .6), a, content, sep > .05);
      drawTornHalf(c, sp.B, sp.tear, sp.cmB, d1[0] / s1 * sep * S * .55, d1[1] / s1 * sep * S * .5 + fall * S * 1.9, (sep * .45 + fall * .6), a, content, sep > .05);
      // ชิ้นกระดาษเล็กๆ ปลิว
      e.st.bits.forEach(function (p) { var lt = seg(t, 0, .9), x = p.x + p.vx * lt * S, y = p.y + p.vy * lt * S + lt * lt * S * 1.5; c.save(); c.translate(x, y); c.rotate(p.r + lt * p.vr); c.globalAlpha = a * (1 - lt * .6);
        c.beginPath(); c.moveTo(0, -p.s); c.lineTo(p.s * .9, p.s * .7); c.lineTo(-p.s * .8, p.s * .6); c.closePath(); c.fillStyle = '#fffdf6'; c.fill(); pen(c, TAN, 1, a * (1 - lt * .6)); c.stroke(); c.restore(); });
      c.restore();
      var tt = seg(t, .04, .55); if (tt > 0 && tt < 1) text(c, 'rrrip!', e.b.x + (mode === 'v' ? 0 : S * .1), e.b.y - S * .72 - tt * S * .15, S * .38 * ease.back(Math.min(1, tt * 3)), e.acc, -.14, 1 - tt * tt);
    }, function (e) {
      var r = e.rng; e.st.sp = splitRect(e.S, e.S, mode, e.seed); e.st.bits = [];
      for (var i = 0; i < 16; i++) { var q = e.st.sp.tear[Math.floor(r() * e.st.sp.tear.length)]; e.st.bits.push({ x: q[0], y: q[1], vx: (r() - .5) * 1.1, vy: -.2 - r() * .6, r: r() * TAU, vr: (r() - .5) * 8, s: 2 + r() * 3.5 }); }
    }, { rarity: rar || 'common', sfx: sfx });
  }
  tearFactory('v', 'ฉีกกระดาษ (แนวตั้ง)', 'tear');
  tearFactory('h', 'ฉีกกระดาษ (แนวนอน)', 'tearH', 'rare');
  tearFactory('d', 'ฉีกกระดาษ (แนวทแยง)', 'tearDiag', 'rare');

  def('paperCrumple', 'ขยำกระดาษ', 'capture', 1300, function (c, t, e) {
    var S = e.S, cx = e.b.x, cy = e.b.y, p1 = ease.io(seg(t, 0, .38)), k = ease.io(seg(t, .4, 1)), a = fade(t, .85);
    if (t < .4) {
      var R = S * .5 * (1 - p1 * .5), pts = []; for (var i = 0; i < 12; i++) { var an = i / 12 * TAU, r = R * (1.12 + h(e.seed, i) * .26 * p1); pts.push([cx + Math.cos(an) * r, cy + Math.sin(an) * r]); }
      path(c, pts, true); c.fillStyle = PAPER; c.fill(); pen(c, INK, 2, 1); c.stroke();
      c.save(); path(c, pts, true); c.clip(); drawPiece(c, e, cx, cy, S * .9 * (1 - p1 * .7), 1 - p1); pen(c, GRAPHITE, 1.4, p1 * .8);
      for (var j = 0; j < 6; j++) { c.beginPath(); c.moveTo(cx + h(e.seed, j * 3) * R, cy + h(e.seed, j * 3 + 1) * R); c.lineTo(cx + h(e.seed, j * 3 + 2) * R, cy + h(e.seed, j * 3 + 5) * R); c.stroke(); } c.restore();
    } else {
      var bx = cx + e.st.sx * k * S * 1.8, by = cy - Math.sin(Math.PI * k) * S * .8 + k * k * S * 1.2, r2 = S * .27, pts2 = [];
      for (var q = 0; q < 14; q++) { var an2 = q / 14 * TAU + k * 8; pts2.push([bx + Math.cos(an2) * r2 * (1 + h(e.seed, q) * .22), by + Math.sin(an2) * r2 * (1 + h(e.seed, q) * .22)]); }
      path(c, pts2, true); c.globalAlpha = a; c.fillStyle = PAPER; c.fill(); pen(c, INK, 2, a); c.stroke(); pen(c, GRAPHITE, 1.3, a * .8);
      for (var m = 0; m < 5; m++) { c.beginPath(); c.moveTo(bx + h(e.seed, m + 20) * r2, by + h(e.seed, m + 30) * r2); c.lineTo(bx + h(e.seed, m + 40) * r2, by + h(e.seed, m + 50) * r2); c.stroke(); }
    }
    var tt = seg(t, .05, .4); if (tt > 0 && tt < 1) text(c, 'krrk!', cx, cy - S * .7, S * .34, e.acc, .12, 1 - tt * tt);
  }, function (e) { e.st.sx = e.rng() < .5 ? -1 : 1; }, { rarity: 'rare', sfx: 'crumple' });

  def('scratchOut', 'ขีดฆ่าทิ้ง', 'capture', 1200, function (c, t, e) {
    var S = e.S, a = fade(t, .75), k = ease.out(seg(t, 0, .5)), pa = 1 - seg(t, .3, .55);
    drawPiece(c, e, e.b.x, e.b.y, S * .92, pa * a); pen(c, INK, 4, a); trace(c, e.st.p, 0, k);
    pen(c, e.acc, 2.6, a * .9); trace(c, e.st.p2, 0, ease.out(seg(t, .12, .55)));
    e.st.ps.forEach(function (p) { var lt = seg(t, .35 + p.d, .9); if (lt <= 0 || lt >= 1) return; c.globalAlpha = 1 - lt; c.fillStyle = INK; c.beginPath(); c.arc(e.b.x + p.x * S, e.b.y + p.y * S + lt * S * .5, p.r, 0, TAU); c.fill(); });
  }, function (e) { var b = box(e), S = e.S, r = e.rng; e.st.p = zig(b.x + S * .08, b.y + S * .1, b.x + S * .92, b.y + S * .9, S * .3, 17, e.seed); e.st.p2 = zig(b.x + S * .92, b.y + S * .12, b.x + S * .08, b.y + S * .88, S * .28, 13, e.seed + 9);
    e.st.ps = []; for (var i = 0; i < 12; i++) e.st.ps.push({ x: (r() - .5) * .9, y: (r() - .5) * .9, d: r() * .2, r: 1.5 + r() * 2.5 }); }, { sfx: 'scratchOut' });

  def('paperBurn', 'เผากระดาษ', 'capture', 1400, function (c, t, e) {
    var S = e.S, b = box(e), r = S * .8 * ease.in(seg(t, .06, .72)), a = fade(t, .8);
    c.save(); c.globalAlpha = a; c.beginPath(); c.rect(b.x, b.y, S, S); if (r > 1) c.arc(e.b.x, e.b.y, r, 0, TAU, true); c.clip('evenodd');
    c.fillStyle = PAPER; c.fillRect(b.x, b.y, S, S); drawPiece(c, e, e.b.x, e.b.y, S * .92); c.restore();
    if (r > 1) { var ring = circ(e.b.x, e.b.y, r, e.seed, 2.6, 1.0, 0); pen(c, '#3a2a1c', 5, a); trace(c, ring, 0, 1); pen(c, ORANGE, 2.2, a); trace(c, ring.map(function (q) { return [q[0] + (e.b.x - q[0]) * .04, q[1] + (e.b.y - q[1]) * .04]; }), 0, 1); }
    e.st.ps.forEach(function (p) { var lt = seg(t, .1 + p.d, .1 + p.d + .6); if (lt <= 0 || lt >= 1) return; var rr = S * .5 * p.f;
      c.globalAlpha = (1 - lt) * a; c.fillStyle = p.ash ? GRAPHITE : ORANGE; c.beginPath(); c.arc(e.b.x + Math.cos(p.a) * rr + Math.sin(lt * 7 + p.a) * 5, e.b.y + Math.sin(p.a) * rr - lt * S * .8, p.r * (1 - lt * .5), 0, TAU); c.fill(); });
  }, function (e) { var r = e.rng; e.st.ps = []; for (var i = 0; i < 18; i++) e.st.ps.push({ a: r() * TAU, f: .3 + r() * .7, d: r() * .5, r: 1.5 + r() * 2.6, ash: r() < .4 }); }, { rarity: 'epic', sfx: 'burn' });

  def('scissorCut', 'ตัดด้วยกรรไกร', 'capture', 1300, function (c, t, e) {
    var S = e.S, b = box(e), k = ease.io(seg(t, 0, .48)), lift = ease.in(seg(t, .55, 1)), a = fade(t, .8);
    c.save(); c.translate(b.x + S * .3 * lift, b.y - S * 1.3 * lift); c.rotate(.55 * lift); c.globalAlpha = a;
    c.fillStyle = PAPER; c.fillRect(S * .06, S * .06, S * .88, S * .88); drawPiece(c, e, S / 2, S / 2, S * .88); c.restore();
    pen(c, INK, 2.4, a); c.setLineDash([6, 5]); trace(c, e.st.p, 0, k); c.setLineDash([]);
    if (k < 1) { var p = pointAt(e.st.p, k); text(c, '✂︎', p.x, p.y, S * .34, e.acc, p.ang, 1); }
  }, function (e) { var b = box(e), S = e.S; e.st.p = rect(b.x + S * .06, b.y + S * .06, S * .88, S * .88, e.seed, .8); }, { rarity: 'epic', sfx: 'scissors' });

  def('inkSplat', 'หมึกสาดทับ', 'capture', 1300, function (c, t, e) {
    var S = e.S, k = ease.out(seg(t, 0, .22)), a = fade(t, .55), pa = 1 - seg(t, .1, .3);
    drawPiece(c, e, e.b.x, e.b.y, S * .92, pa);
    var pts = []; for (var i = 0; i < 24; i++) { var an = i / 24 * TAU, r = S * (.46 + .12 * h(e.seed, i)) * k * (i % 3 === 0 ? 1.18 : 1); pts.push([e.b.x + Math.cos(an) * r, e.b.y + Math.sin(an) * r]); }
    path(c, pts, true); c.globalAlpha = a * .93; c.fillStyle = INK; c.fill();
    e.st.dr.forEach(function (d) { var len = S * d.l * ease.out(seg(t, .15, .6)); pen(c, INK, d.w, a); c.beginPath(); c.moveTo(e.b.x + d.x * S, e.b.y + S * .3); c.lineTo(e.b.x + d.x * S, e.b.y + S * .3 + len); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(e.b.x + d.x * S, e.b.y + S * .3 + len, d.w * .8, 0, TAU); c.fill(); });
    e.st.ps.forEach(function (p) { var d = S * p.d * ease.out(seg(t, 0, .3)); c.globalAlpha = a; c.beginPath(); c.arc(e.b.x + Math.cos(p.a) * d, e.b.y + Math.sin(p.a) * d, p.r, 0, TAU); c.fill(); });
  }, function (e) { var r = e.rng; e.st.dr = [{ x: -.2, l: .5, w: 4 }, { x: .05, l: .85, w: 5 }, { x: .25, l: .4, w: 3.5 }]; e.st.ps = []; for (var i = 0; i < 14; i++) e.st.ps.push({ a: r() * TAU, d: .6 + r() * .6, r: 1.5 + r() * 4 }); }, { rarity: 'rare', sfx: 'splat' });

  def('eraserWipe', 'ยางลบลบหาย', 'capture', 1300, function (c, t, e) {
    var S = e.S, b = box(e), k = ease.io(seg(t, .05, .75)), a = fade(t, .8), o = e.st.off, oc = o.getContext('2d');
    oc.setTransform(e.dpr, 0, 0, e.dpr, 0, 0); oc.globalCompositeOperation = 'source-over'; oc.clearRect(0, 0, S, S); drawPiece(oc, e, S / 2, S / 2, S * .92);
    oc.globalCompositeOperation = 'destination-out'; oc.lineCap = 'round'; oc.lineJoin = 'round'; oc.lineWidth = S * .3; oc.strokeStyle = '#000'; oc.beginPath();
    var L = e.st.zz, n = Math.floor((L.length - 1) * k); oc.moveTo(L[0][0], L[0][1]); for (var i = 1; i <= n; i++) oc.lineTo(L[i][0], L[i][1]); var fr = (L.length - 1) * k - n; if (n < L.length - 1) oc.lineTo(lerp(L[n][0], L[n + 1][0], fr), lerp(L[n][1], L[n + 1][1], fr)); oc.stroke();
    if (k > .9) { oc.globalAlpha = seg(k, .9, 1); oc.fillRect(0, 0, S, S); oc.globalAlpha = 1; }
    c.globalAlpha = a; c.drawImage(o, b.x, b.y, S, S); c.globalAlpha = 1;
    if (k > 0 && k < 1) { var p = pointAt(L, k); c.save(); c.translate(b.x + p.x, b.y + p.y); c.rotate(.35); c.fillStyle = '#eab6ae'; c.fillRect(-S * .16, -S * .1, S * .32, S * .2); c.fillStyle = BLUE; c.fillRect(-S * .16, -S * .1, S * .12, S * .2); pen(c, INK, 2, 1); c.strokeRect(-S * .16, -S * .1, S * .32, S * .2); c.restore(); }
    e.st.ps.forEach(function (q) { var lt = seg(t, q.d, q.d + .4); if (lt <= 0 || lt >= 1) return; c.globalAlpha = 1 - lt; c.fillStyle = '#e4aea6'; c.beginPath(); c.ellipse(e.b.x + q.x * S, e.b.y + q.y * S + lt * S * .4, 3.2, 1.8, q.x * 5, 0, TAU); c.fill(); });
  }, function (e) { var S = e.S, r = e.rng; var o = document.createElement('canvas'); o.width = Math.ceil(S * e.dpr); o.height = Math.ceil(S * e.dpr); e.st.off = o;
    e.st.zz = zig(S * .1, S * .2, S * .9, S * .8, S * .26, 8, e.seed); e.st.ps = []; for (var i = 0; i < 10; i++) e.st.ps.push({ x: (r() - .5) * .9, y: (r() - .5) * .8, d: .15 + r() * .5 }); }, { rarity: 'rare', sfx: 'eraser' });

  /* ============================================================
   *  SPECIAL — เช็ค / เลื่อนขั้น / ชักเข้า / ป้ายประกาศ / badge รีวิวการเดิน
   *  MATE    — อนิเมชั่นเช็คเมท 3 แบบ
   * ============================================================ */
  function sub(e, key, id, over) {          // เล่นเอฟเฟกต์อื่นซ้อนเป็นส่วนประกอบ
    var s = e.st[key];
    if (!s) { s = {}; for (var k in e) s[k] = e[k]; s.st = {}; if (over) for (var o in over) s[o] = over[o]; if (REG[id].init) REG[id].init(s); e.st[key] = s; }
    return s;
  }
  var STR = {
    en: { mate: 'CHECKMATE', mateShort: 'MATE!', w: 'White wins', b: 'Black wins', win: 'YOU WIN!', lose: 'Good game', draw: 'Draw', start: 'Game on!', stale: 'Stalemate' },
    th: { mate: 'รุกฆาต', mateShort: 'รุกฆาต!', w: 'ฝ่ายขาวชนะ', b: 'ฝ่ายดำชนะ', win: 'คุณชนะ!', lose: 'เกมสนุกมาก', draw: 'เสมอ', start: 'เริ่มเกม!', stale: 'เสมอ (สเตลเมท)' }
  };
  var lang = 'en'; function S_(k) { return (STR[lang] || STR.en)[k] || STR.en[k]; }

  def('check', 'เช็ค!', 'special', 1500, function (c, t, e) {
    var S = e.S, k = e.k, a = fade(t, .6);
    if (e.b.x !== k.x || e.b.y !== k.y) { pen(c, e.acc, 3, a * .8); c.setLineDash([8, 7]); trace(c, e.st.line, 0, ease.out(seg(t, 0, .3))); c.setLineDash([]); }
    pen(c, e.acc, 4.4, a); trace(c, e.st.c1, 0, ease.out(seg(t, .05, .4)));
    pen(c, e.acc, 2.4, a * .8); trace(c, e.st.c2, 0, ease.out(seg(t, .15, .5)));
    var al = seg(t, .1, .2) * fade(t, .5), pulse = Math.sin(t * 22) * S * .03; pen(c, e.acc, 3.2, al);
    for (var i = 0; i < 8; i++) { var an = i / 8 * TAU + .2, r1 = S * .6 + pulse, r2 = r1 + S * .15; c.beginPath(); c.moveTo(k.x + Math.cos(an) * r1, k.y + Math.sin(an) * r1); c.lineTo(k.x + Math.cos(an) * r2, k.y + Math.sin(an) * r2); c.stroke(); }
    text(c, '!', k.x + S * .52, k.y - S * .52, S * .8 * ease.elastic(seg(t, .1, .45)), e.acc, .2, a);
  }, function (e) { e.st.line = wob(e.b.x, e.b.y, e.k.x, e.k.y, e.seed, e.S * .02, 9); e.st.c1 = circ(e.k.x, e.k.y, e.S * .46, e.seed, 1.4); e.st.c2 = circ(e.k.x, e.k.y, e.S * .5, e.seed + 5, 1.8, 1.04, -2); }, { sfx: 'check' });

  def('promotion', 'เลื่อนขั้น', 'special', 1700, function (c, t, e) {
    var S = e.S, cs = sub(e, 'crown', 'crownPop'), ss = sub(e, 'sp', 'sparkle'), ra = ease.out(seg(t, 0, .35)), a = fade(t, .6);
    pen(c, YEL, 3.4, a); for (var i = 0; i < 12; i++) { var an = i / 12 * TAU, r1 = S * .45, r2 = S * (.45 + .45 * ra); c.beginPath(); c.moveTo(e.b.x + Math.cos(an) * r1, e.b.y + Math.sin(an) * r1); c.lineTo(e.b.x + Math.cos(an) * r2, e.b.y + Math.sin(an) * r2); c.stroke(); }
    pen(c, INK, 2.4, a); trace(c, circ(e.b.x, e.b.y, S * (.35 + ra * .25), e.seed, 1.2, 1.02), 0, 1);
    REG.crownPop.draw(c, seg(t, .05, 1), cs); REG.sparkle.draw(c, seg(t, 0, .9), ss);
  }, null, { sfx: 'promote' });

  def('castle', 'ชักเข้า', 'special', 1200, function (c, t, e) {
    var r = e.opts.rook; if (!r) return;
    REG.arrowSketch.draw(c, seg(t, 0, 1), sub(e, 'k', 'arrowSketch'));
    REG.arrowSketch.draw(c, seg(t, .1, 1), sub(e, 'r', 'arrowSketch', { a: e.sq(r.from), b: e.sq(r.to) }));
  }, null, { sfx: 'castle' });

  /* ---- ป้ายประกาศกลางกระดาน: tone = win | lose | draw | start ---- */
  def('banner', 'ป้ายประกาศ', 'special', 2800, function (c, t, e) {
    var W = e.W, H = e.H, S = e.S, o = e.opts, tone = o.tone || 'win', bh = S * 1.9, bw = W * .9;
    var k = ease.back(seg(t, 0, .2)), out = ease.in(seg(t, .88, 1)), title = o.text || S_(tone), subt = o.sub || '';
    if (tone === 'win') REG.paperConfetti.draw(c, seg(t, .05, .95), sub(e, 'cf', 'paperConfetti', { b: { x: W / 2, y: H * .55 }, S: S * 1.6 }));
    if (tone === 'lose') REG.rainDoodle.draw(c, seg(t, .05, .95), sub(e, 'rn', 'rainDoodle', { b: { x: W / 2, y: H * .3 }, S: S * 2 }));
    c.save(); c.translate(W / 2 + (1 - k) * -W + out * W, H / 2); c.rotate(-.03 + (1 - k) * .1);
    c.shadowColor = 'rgba(40,30,20,.3)'; c.shadowBlur = 14; c.shadowOffsetY = 6; path(c, rect(-bw / 2, -bh / 2, bw, bh, e.seed, 2.4), true); c.fillStyle = PAPER; c.fill(); c.shadowColor = 'transparent'; pen(c, INK, 3, 1); c.stroke();
    [[-1, -1], [1, -1]].forEach(function (q, i) { c.save(); c.translate(q[0] * bw * .46, q[1] * bh * .5); c.rotate(q[0] * -.6); c.fillStyle = i ? 'rgba(224,138,44,.85)' : 'rgba(242,201,76,.88)'; c.fillRect(-S * .5, -S * .12, S, S * .24); c.restore(); });
    var col = tone === 'lose' ? GRAPHITE : tone === 'draw' ? BLUE : INK;
    text(c, title, 0, subt ? -bh * .08 : 0, bh * (subt ? .46 : .55), col, 0, 1, bw * .86);
    if (subt) text(c, subt, 0, bh * .28, bh * .2, GRAPHITE, 0, 1);
    pen(c, e.acc, 4, 1); trace(c, wob(-bw * .3, bh * .2 + (subt ? -bh * .02 : 0), bw * .3, bh * .2 + (subt ? -bh * .02 : 0) - 2, e.seed, 2), 0, ease.out(seg(t, .15, .35)));
    c.restore();
  }, function (e) { }, { sfx: null });

  /* ---- badge รีวิวการเดิน (Brilliant / Great / Best / Good / Book / Inaccuracy / Mistake / Miss / Blunder) ---- */
  var Q = {
    brilliant: { s: '!!', c: TEAL }, great: { s: '!', c: BLUE }, best: { s: '\u2605', c: GREEN }, good: { s: '\u2713', c: '#7fa36a' }, book: { s: 'B', c: BROWN },
    inaccuracy: { s: '?!', c: '#d9a82b' }, mistake: { s: '?', c: ORANGE }, miss: { s: '\u2715', c: RED }, blunder: { s: '??', c: RED }
  };
  def('badge', 'ป้ายคุณภาพการเดิน', 'badge', 1900, function (c, t, e) {
    var q = Q[e.opts.quality] || Q.good, kind = e.opts.quality || 'good', S = e.S, b = box(e), a = fade(t, .8);
    c.globalAlpha = .3 * a * ease.out(seg(t, 0, .2)); c.fillStyle = q.c; c.fillRect(b.x, b.y, S, S);
    var s = ease.back(seg(t, .05, .3)), shake = (kind === 'blunder' || kind === 'mistake' || kind === 'miss') ? Math.sin(t * 70) * S * .03 * (1 - seg(t, .05, .4)) : 0;
    var cx = b.x + S * .86 + shake, cy = b.y + S * .14, r = S * .27 * s; if (r < 1) return;
    pen(c, q.c, 2.4, a * (1 - seg(t, .1, .5)) * .9); trace(c, circ(cx, cy, r * (1 + seg(t, .1, .5) * .9), e.seed, 1, 1.02), 0, 1);
    path(c, circ(cx, cy, r, e.seed, 1.1, 1.03, 0), true); c.globalAlpha = a; c.fillStyle = q.c; c.fill(); pen(c, INK, 2.6, a); c.stroke();
    text(c, q.s, cx, cy + 1, r * (q.s.length > 1 ? 1.15 : 1.35), '#fffdf4', 0, a);
    if (kind === 'brilliant' || kind === 'best') for (var i = 0; i < 4; i++) { var an = i / 4 * TAU + t * 3, ss = r * .22 * Math.sin(seg(t, .1, .8) * Math.PI); path(c, star(cx + Math.cos(an) * r * 1.5, cy + Math.sin(an) * r * 1.5, ss, ss * .2, 4, 0, 1, 0), true); c.globalAlpha = a; c.fillStyle = YEL; c.fill(); pen(c, INK, 1.2, a); c.stroke(); }
    if (kind === 'blunder') { pen(c, INK, 1.8, a * seg(t, .3, .4)); c.beginPath(); c.moveTo(cx - r * .1, cy - r); c.lineTo(cx + r * .15, cy - r * .3); c.lineTo(cx - r * .1, cy + r * .1); c.lineTo(cx + r * .1, cy + r); c.stroke(); }
  }, null, {});

  /* ---------- CHECKMATE (3 แบบ) ---------- */
  function mateInit(e) { var S = e.S; e.st.c1 = circ(e.k.x, e.k.y, S * .46, e.seed, 1.4); e.st.c2 = circ(e.k.x, e.k.y, S * .52, e.seed + 5, 1.8, 1.04, -2); e.st.x1 = wob(e.k.x - S * .35, e.k.y - S * .35, e.k.x + S * .35, e.k.y + S * .35, e.seed, 2); e.st.x2 = wob(e.k.x + S * .35, e.k.y - S * .35, e.k.x - S * .35, e.k.y + S * .35, e.seed + 3, 2); }
  function kingMark(c, t, e, t0, t1) {
    var a = fade(t, .86); pen(c, e.acc, 4.6, a); trace(c, e.st.c1, 0, ease.out(seg(t, t0, t0 + (t1 - t0) * .55)));
    pen(c, e.acc, 2.6, a * .8); trace(c, e.st.c2, 0, ease.out(seg(t, t0 + (t1 - t0) * .2, t1)));
    pen(c, e.acc, 5, a); trace(c, e.st.x1, 0, ease.out(seg(t, t0 + (t1 - t0) * .6, t1))); trace(c, e.st.x2, 0, ease.out(seg(t, t0 + (t1 - t0) * .8, t1 + .02)));
  }
  function flood(c, t, e, t0, t1, alpha) {
    var W = e.W, H = e.H, r = ease.out(seg(t, t0, t1)) * Math.hypot(W, H); if (r < 1) return;
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); path(c, circ(e.k.x, e.k.y, r, e.seed, e.S * .22, 1.0, 0), true); c.fillStyle = 'rgba(42,36,32,' + (alpha * fade(t, .88)) + ')'; c.fill(); c.restore();
  }
  function winnerText(e) { var w = e.opts.winner; return e.opts.sub || (w === 'b' ? S_('b') : w === 'w' ? S_('w') : ''); }

  def('mateRip', 'ฉีกป้ายเช็คเมท', 'mate', 4200, function (c, t, e) {
    var W = e.W, H = e.H, S = e.S, bw = W * .92, bh = H * .3, bx = W * .04, by = H / 2 - bh / 2, sp = e.st.sp;
    flood(c, t, e, .1, .42, .34); kingMark(c, t, e, 0, .14);
    var oy = (1 - ease.back(seg(t, .14, .26))) * -H * .85, gap = ease.out(seg(t, .2, .38)) * bh * .52, fall = Math.pow(seg(t, .78, 1), 2), a = fade(t, .9);
    if (seg(t, .14, .26) <= 0) return;
    c.save(); c.translate(bx, by + oy); c.globalAlpha = a;
    if (gap > 6) { c.save(); c.beginPath(); c.rect(6, bh * .46 - gap / 2, bw - 12, gap); c.clip(); c.fillStyle = INK; c.fillRect(0, 0, bw, bh); var ws = winnerText(e); if (ws) text(c, ws, bw / 2, bh * .46, Math.min(gap * .7, bh * .3), CREAM, 0, seg(t, .34, .4)); c.restore(); }
    var content = function (cc) { text(cc, e.opts.title || S_('mate'), bw / 2, bh / 2, bh * .56, INK, 0, 1, bw * .86); pen(cc, e.acc, 5, 1); trace(cc, wob(bw * .2, bh * .78, bw * .8, bh * .74, e.seed, 2.4), 0, ease.out(seg(t, .22, .34))); };
    drawTornHalf(c, sp.A, sp.tear, sp.cmA, 0, -gap / 2 - fall * H * .5, -.025 * seg(t, .2, .4) - fall * .5, a, content, true);
    drawTornHalf(c, sp.B, sp.tear, sp.cmB, 0, gap / 2 + fall * H * .7, .03 * seg(t, .2, .4) + fall * .4, a, content, true);
    e.st.bits.forEach(function (p) { var lt = seg(t, .2, .75); if (lt <= 0) return; c.save(); c.translate(p.x + p.vx * lt * S * 1.4, p.y + p.vy * lt * S + lt * lt * S * 2); c.rotate(p.r + lt * p.vr); c.globalAlpha = a * (1 - lt * .7);
      c.beginPath(); c.moveTo(0, -p.s); c.lineTo(p.s, p.s * .7); c.lineTo(-p.s * .8, p.s * .6); c.closePath(); c.fillStyle = '#fffdf6'; c.fill(); pen(c, TAN, 1, c.globalAlpha); c.stroke(); c.restore(); });
    c.restore();
    var cf = seg(t, .34, .85); if (cf > 0 && cf < 1) REG.paperConfetti.draw(c, cf, sub(e, 'cf', 'paperConfetti', { b: { x: W / 2, y: H / 2 }, S: S * 1.7 }));
  }, function (e) { mateInit(e); var W = e.W, H = e.H, bw = W * .92, bh = H * .3, r = e.rng; e.st.sp = splitRect(bw, bh, 'h', e.seed, bh * .07); e.st.bits = [];
    for (var i = 0; i < 40; i++) { var q = e.st.sp.tear[Math.floor(r() * e.st.sp.tear.length)]; e.st.bits.push({ x: q[0] + W * .04, y: q[1] + H / 2 - bh / 2, vx: (r() - .5) * 2, vy: -.4 - r() * .9, r: r() * TAU, vr: (r() - .5) * 10, s: 3 + r() * 5 }); } }, { sfx: 'checkmate' });

  def('mateInk', 'หมึกท่วม + ประทับ MATE', 'mate', 4200, function (c, t, e) {
    var W = e.W, H = e.H, S = e.S, a = fade(t, .88);
    flood(c, t, e, .06, .4, .5); kingMark(c, t, e, 0, .14);
    c.save(); c.globalAlpha = a; c.fillStyle = INK; e.st.dr.forEach(function (d) { var len = H * d.l * ease.out(seg(t, .1 + d.d, .55)); c.fillRect(d.x * W - d.w / 2, 0, d.w, len); c.beginPath(); c.arc(d.x * W, len, d.w * .9, 0, TAU); c.fill(); }); c.restore();
    var st = seg(t, .3, .38), sc = lerp(2.4, 1, ease.out(st));
    if (st > 0) { c.save(); c.translate(W / 2, H / 2); c.rotate(-.1); c.scale(sc, sc); c.globalAlpha = a * clamp(st * 3);
      var bw = W * .72, bh = H * .3; pen(c, e.acc, 9, c.globalAlpha); c.strokeRect(-bw / 2, -bh / 2, bw, bh); pen(c, e.acc, 3, c.globalAlpha); c.strokeRect(-bw / 2 + 14, -bh / 2 + 14, bw - 28, bh - 28);
      text(c, e.opts.title || S_('mateShort'), 0, 4, bh * .62, e.acc, 0, c.globalAlpha, bw * .8); c.restore(); }
    var im = seg(t, .36, .7); if (im > 0 && im < 1) { c.fillStyle = INK; e.st.ps.forEach(function (p) { c.globalAlpha = (1 - im) * a; c.beginPath(); c.arc(W / 2 + Math.cos(p.a) * p.d * ease.out(im) * W * .6, H / 2 + Math.sin(p.a) * p.d * ease.out(im) * H * .6, p.r, 0, TAU); c.fill(); });
      pen(c, INK, 5 * (1 - im) + 1, (1 - im) * a); trace(c, circ(W / 2, H / 2, W * (.1 + im * .7), e.seed, 3, 1.02), 0, 1); }
    var ws = winnerText(e); if (ws) text(c, ws, W / 2, H * .72, S * .8, CREAM, 0, seg(t, .5, .6) * a);
  }, function (e) { mateInit(e); var r = e.rng; e.st.dr = []; for (var i = 0; i < 9; i++) e.st.dr.push({ x: (i + .5) / 9 + (r() - .5) * .05, l: .15 + r() * .5, w: 8 + r() * 10, d: r() * .15 });
    e.st.ps = []; for (var j = 0; j < 26; j++) e.st.ps.push({ a: r() * TAU, d: .3 + r() * .7, r: 2 + r() * 6 }); }, { rarity: 'legendary', sfx: 'checkmate' });

  def('mateScribble', 'ขีดฆ่า + เขียน Checkmate!', 'mate', 3800, function (c, t, e) {
    var W = e.W, H = e.H, S = e.S, a = fade(t, .86); kingMark(c, t, e, 0, .16);
    pen(c, e.acc, 2.6, .55 * a); trace(c, e.st.zz, 0, ease.out(seg(t, .16, .5)));
    var tx = seg(t, .4, .68), size = H * .17; c.save(); c.globalAlpha = a; c.beginPath(); c.rect(0, 0, W * .06 + W * .88 * tx, H); c.clip();
    text(c, e.opts.title || (S_('mate') + '!'), W / 2, H / 2 - H * .02, size * 1.3, INK, -.05, 1, W * .84); c.restore();
    pen(c, e.acc, 5, a); trace(c, wob(W * .2, H * .6, W * .8, H * .58, e.seed, 3), 0, ease.out(seg(t, .66, .78)));
    pen(c, e.acc, 3, a); trace(c, wob(W * .26, H * .64, W * .74, H * .63, e.seed + 2, 3), 0, ease.out(seg(t, .72, .84)));
    e.st.xs.forEach(function (p, i) { var lt = ease.back(seg(t, .5 + i * .04, .62 + i * .04)); if (lt <= 0) return; var s = S * .22 * lt; pen(c, e.acc, 3.6, a); c.beginPath(); c.moveTo(p[0] * W - s, p[1] * H - s); c.lineTo(p[0] * W + s, p[1] * H + s); c.moveTo(p[0] * W + s, p[1] * H - s); c.lineTo(p[0] * W - s, p[1] * H + s); c.stroke(); });
    REG.sparkle.draw(c, seg(t, .6, .95), sub(e, 'sp', 'sparkle', { b: { x: W / 2, y: H / 2 }, S: W * .8 }));
    var ws = winnerText(e); if (ws) text(c, ws, W / 2, H * .74, S * .75, e.acc, .02, seg(t, .78, .86) * a);
  }, function (e) { mateInit(e); e.st.zz = zig(e.W * .05, e.H * .05, e.W * .95, e.H * .95, e.S * 1.1, 36, e.seed); e.st.xs = [[.1, .25], [.9, .3], [.14, .75], [.88, .8], [.5, .14]]; }, { rarity: 'rare', sfx: 'checkmate' });

  /* ============================================================
   *  PRISMATIC THEME — คริสตัล/สีอัญมณีคมชัดบนกระดาษครีม (ไม่ฟุ้งขาวจนแสบตา)
   * ============================================================ */
  function hsl(h, a, l) { return 'hsla(' + (((h % 360) + 360) % 360).toFixed(0) + ',82%,' + (l == null ? 48 : l) + '%,' + (a == null ? 1 : a) + ')'; }
  function rbGrad(c, x0, y0, x1, y1, ph, a) { var g = c.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i <= 6; i++) g.addColorStop(i / 6, hsl(ph + i * 52, a, 46)); return g; }
  var THEMES = {
    paper: { INK: '#2a2420', PAPER: '#faf4e4', CREAM: '#f6efdc', TAN: '#d9c9a0', GRAPHITE: '#5b5650', P_W: '#fffaf0', P_B: '#2a2420', P_OUT: '#2a2420' },
    prism: { INK: '#241e38', PAPER: '#f6f2fb', CREAM: '#efe9f7', TAN: '#c9bee0', GRAPHITE: '#5a5078', P_W: '#fffaf0', P_B: '#241e38', P_OUT: '#241e38' }
  };
  function applyTheme(n) { var T = THEMES[n] || THEMES.paper; INK = T.INK; PAPER = T.PAPER; CREAM = T.CREAM; TAN = T.TAN; GRAPHITE = T.GRAPHITE; P_W = T.P_W; P_B = T.P_B; P_OUT = T.P_OUT; }
  var NATIVE = { rarity: 'legendary', native: true };

  /* ---------- prismatic trails ---------- */
  def('rainbowTrail', 'เส้นสีปริซึม', 'trail', 820, function (c, t, e) {
    var head = ease.out(seg(t, 0, .55)), a = fade(t, .58);
    for (var i = 0; i < 24; i++) {
      var f = head - i * .03; if (f < 0) break;
      var p = pointAt(e.st.p, f), r = e.S * .09 * (1 - i / 28) + .8;
      c.globalAlpha = a * (1 - i / 25) * .62;
      c.fillStyle = hsl(200 + i * 11 + t * 180, .82, 50);
      c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill();
    }
  }, function (e) { e.st.p = ln(e, e.S * .012); }, NATIVE);

  def('prismBeam', 'แสงหักเหปริซึม', 'trail', 1000, function (c, t, e) {
    var d = dirOf(e), S = e.S, mx = lerp(e.a.x, e.b.x, .48), my = lerp(e.a.y, e.b.y, .48), ang = Math.atan2(d.y, d.x), a = fade(t, .62);
    var k1 = ease.out(seg(t, 0, .32));
    pen(c, INK, 2.2, a * .7); c.beginPath(); c.moveTo(e.a.x, e.a.y); c.lineTo(lerp(e.a.x, mx, k1), lerp(e.a.y, my, k1)); c.stroke();
    c.save(); c.translate(mx, my); c.rotate(ang);
    var s = S * .22 * ease.back(seg(t, .06, .32));
    c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .85, s * .65); c.lineTo(-s * .85, s * .65); c.closePath();
    c.globalAlpha = a * .9; c.fillStyle = 'rgba(255,252,245,.82)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke(); c.restore();
    var k2 = ease.out(seg(t, .28, .65));
    for (var i = 0; i < 5; i++) {
      var off = (i - 2) * S * .09, ex = e.b.x - d.y * off, ey = e.b.y + d.x * off;
      pen(c, hsl(330 + i * 52, .72, 46), 2.1, a * .78);
      c.beginPath(); c.moveTo(mx, my); c.lineTo(lerp(mx, ex, k2), lerp(my, ey, k2)); c.stroke();
    }
  }, null, NATIVE);

  def('auroraRibbon', 'ริบบิ้นแสงเหนือ', 'trail', 1050, function (c, t, e) {
    var S = e.S, a = fade(t, .58), k = ease.out(seg(t, 0, .48)), n = e.st.p.length;
    for (var j = 0; j < 3; j++) {
      var w = [];
      for (var i = 0; i < n; i++) {
        var q = e.st.p[i], f = i / (n - 1), o = Math.sin(f * 8 + t * 9 + j * 1.4) * S * .12 * Math.sin(Math.PI * f);
        w.push([q[0] + e.st.nx * o, q[1] + e.st.ny * o]);
      }
      pen(c, '#fff', 3.4 - j * .7, 1);
      c.strokeStyle = rbGrad(c, e.a.x, e.a.y, e.b.x, e.b.y, 175 + t * 140 + j * 42, .56 * a);
      trace(c, w, 0, k);
    }
  }, function (e) { var d = dirOf(e); e.st.p = wob(e.a.x, e.a.y, e.b.x, e.b.y, e.seed, 0, 7); e.st.nx = -d.y; e.st.ny = d.x; }, NATIVE);

  /* ---------- prismatic landings ---------- */
  def('spectrumRings', 'วงแหวนสเปกตรัม', 'land', 880, function (c, t, e) {
    for (var i = 0; i < 4; i++) {
      var lt = seg(t, i * .1, i * .1 + .62); if (lt <= 0 || lt >= 1) continue;
      pen(c, hsl(200 + i * 58, .75, 46), 2.4 * (1 - lt) + .8, (1 - lt) * .72);
      c.beginPath(); c.arc(e.b.x, e.b.y, e.S * (.24 + lt * .72), 0, TAU); c.stroke();
    }
  }, null, NATIVE);

  def('shardBurst', 'เศษผลึกโปร่งใส', 'land', 920, function (c, t, e) {
    var sp = ease.out(seg(t, 0, .7)), a = fade(t, .55);
    e.st.ps.forEach(function (p, i) {
      var x = e.b.x + Math.cos(p.a) * p.d * sp * e.S, y = e.b.y + Math.sin(p.a) * p.d * sp * e.S + sp * sp * e.S * .18;
      c.save(); c.translate(x, y); c.rotate(p.r + sp * p.vr); c.globalAlpha = a * .8;
      c.beginPath(); c.moveTo(0, -p.s); c.lineTo(p.s * .65, p.s * .75); c.lineTo(-p.s * .65, p.s * .45); c.closePath();
      c.fillStyle = hsl(195 + i * 28, .48, 52); c.fill(); pen(c, INK, 1.1, a * .6); c.stroke(); c.restore();
    });
  }, function (e) { var r = e.rng; e.st.ps = []; for (var i = 0; i < 12; i++) e.st.ps.push({ a: i / 12 * TAU + r() * .3, d: .4 + r() * .75, s: e.S * (.08 + r() * .09), r: r() * TAU, vr: (r() - .5) * 6 }); }, NATIVE);

  def('crystalBloom', 'ผลึกเรขาคณิต', 'land', 1000, function (c, t, e) {
    var S = e.S, k = ease.back(seg(t, 0, .38)), a = fade(t, .6);
    c.save(); c.translate(e.b.x, e.b.y);
    e.st.cr.forEach(function (q, i) {
      c.save(); c.rotate(q.a); var L = S * q.l * k, w = S * .08;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(L * .5, -w); c.lineTo(L, 0); c.lineTo(L * .5, w); c.closePath();
      c.globalAlpha = a * .52; c.fillStyle = hsl(210 + i * 36 + t * 90, .65, 50); c.fill();
      pen(c, INK, 1.1, a * .5); c.stroke(); c.restore();
    });
    c.restore();
  }, function (e) { e.st.cr = []; for (var i = 0; i < 8; i++) e.st.cr.push({ a: i / 8 * TAU + h(e.seed, i) * .15, l: .42 + (i % 2) * .18 }); }, NATIVE);

  def('neonOutline', 'กรอบช่องปริซึม', 'land', 920, function (c, t, e) {
    var b = box(e), a = fade(t, .62), pts = rect(b.x + 2, b.y + 2, e.S - 4, e.S - 4, e.seed, .8), k = ease.out(seg(t, 0, .34));
    pen(c, '#fff', 5.5, 1); c.strokeStyle = rbGrad(c, b.x, b.y, b.x + e.S, b.y + e.S, t * 220, .28 * a); trace(c, pts, 0, k);
    pen(c, '#fff', 2.4, 1); c.strokeStyle = rbGrad(c, b.x, b.y, b.x + e.S, b.y + e.S, t * 220, .9 * a); trace(c, pts, 0, k);
  }, null, NATIVE);

  def('diamondRain', 'ละอองผลึก', 'land', 1050, function (c, t, e) {
    e.st.ps.forEach(function (p, i) {
      var lt = (t * 1.15 + p.o) % 1, x = e.b.x + p.x * e.S + Math.sin(lt * 5 + i) * 4, y = e.b.y - e.S * .75 + lt * e.S * 1.35, s = e.S * p.s;
      c.save(); c.translate(x, y); c.rotate(lt * 2.2 * p.dir); c.globalAlpha = fade(t, .65) * (1 - Math.abs(lt - .5) * .6) * .78;
      c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .65, 0); c.lineTo(0, s); c.lineTo(-s * .65, 0); c.closePath();
      c.fillStyle = hsl(190 + i * 38 + t * 140, .6, 52); c.fill(); pen(c, INK, 1.0, c.globalAlpha * .7); c.stroke(); c.restore();
    });
  }, function (e) { e.st.ps = []; for (var i = 0; i < 9; i++) e.st.ps.push({ x: (e.rng() - .5) * 1.1, o: e.rng(), s: .06 + e.rng() * .07, dir: e.rng() < .5 ? 1 : -1 }); }, NATIVE);

  /* ---------- prismatic capture: ผลึกแตกคมชัด ---------- */
  def('prismShatter', 'ผลึกแตก (Prismatic)', 'capture', 1250, function (c, t, e) {
    var S = e.S, b = box(e), a = fade(t, .72), sp = ease.out(seg(t, .04, .72)), fall = Math.pow(seg(t, .32, 1), 2);
    c.save(); c.translate(b.x, b.y);
    e.st.tris.forEach(function (tr, i) {
      c.save();
      c.translate(tr.cx + tr.dx * sp * S * .95, tr.cy + tr.dy * sp * S * .95 + fall * S * 1.25);
      c.rotate(tr.r * sp); c.translate(-tr.cx, -tr.cy); c.globalAlpha = a;
      c.beginPath(); c.moveTo(tr.p[0][0], tr.p[0][1]); c.lineTo(tr.p[1][0], tr.p[1][1]); c.lineTo(tr.p[2][0], tr.p[2][1]); c.closePath();
      c.save(); c.clip(); c.fillStyle = PAPER; c.fillRect(0, 0, S, S);
      drawPiece(c, e, S / 2, S / 2, S * .92);
      c.fillStyle = hsl(195 + i * 27, .32, 50); c.fillRect(0, 0, S, S); c.restore();
      pen(c, INK, 1.1, a * .65); c.stroke(); c.restore();
    });
    c.restore();
    var fl = 1 - seg(t, 0, .2);
    if (fl > 0) { pen(c, hsl(210, .6, 48), 2.2, fl * .75); c.beginPath(); c.arc(e.b.x, e.b.y, S * (.28 + (1 - fl) * .85), 0, TAU); c.stroke(); }
  }, function (e) {
    var S = e.S, r = e.rng, n = 10, per = function (u) { var s = Math.floor(u * 4) % 4, f = u * 4 - Math.floor(u * 4); return s === 0 ? [f * S, 0] : s === 1 ? [S, f * S] : s === 2 ? [(1 - f) * S, S] : [0, (1 - f) * S]; };
    var cen = [S * (.42 + r() * .16), S * (.42 + r() * .16)]; e.st.tris = [];
    for (var i = 0; i < n; i++) {
      var p1 = per(i / n), p2 = per((i + 1) / n), cx = (cen[0] + p1[0] + p2[0]) / 3, cy = (cen[1] + p1[1] + p2[1]) / 3, dl = Math.hypot(cx - S / 2, cy - S / 2) || 1;
      e.st.tris.push({ p: [cen, p1, p2], cx: cx, cy: cy, dx: (cx - S / 2) / dl + (r() - .5) * .45, dy: (cy - S / 2) / dl - .2 + (r() - .5) * .45, r: (r() - .5) * 4 });
    }
  }, { rarity: 'epic', sfx: 'shatter', native: true });

  /* ---------- prismatic mate: ลายร้าวคริสตัลคมชัด (ไม่แฟลชขาว ไม่บังกระดาน) ---------- */
  def('matePrism', 'เช็คเมทปริซึม', 'mate', 2500, function (c, t, e) {
    var W = e.W, H = e.H, S = e.S, k = e.k, a = fade(t, .84);
    e.st.cracks.forEach(function (cr, i) {
      var p = ease.out(seg(t, cr.d, .36 + cr.d));
      c.strokeStyle = rbGrad(c, k.x - W * .5, k.y - H * .5, k.x + W * .5, k.y + H * .5, t * 140 + i * 24, .65 * a);
      c.lineWidth = cr.w; c.lineCap = 'round'; trace(c, cr.pts, 0, p);
    });
    var sr = seg(t, .12, .72);
    if (sr > 0 && sr < 1) {
      for (var i = 0; i < 4; i++) {
        var lt = seg(sr, i * .12, i * .12 + .55); if (lt <= 0 || lt >= 1) continue;
        pen(c, hsl(200 + i * 55, .75, 48), 2.4 * (1 - lt) + .8, (1 - lt) * .72);
        c.beginPath(); c.arc(k.x, k.y, S * (.35 + lt * 2.2), 0, TAU); c.stroke();
      }
    }
    var ke = ease.out(seg(t, .06, .34));
    var title = e.opts.title || S_('mate'), sub = winnerText(e), str = sub ? title + '  ·  ' + sub : title;
    var bw = Math.min(W * .78, S * 6.2), bh = S * .42, cy = -S * .30 + (1 - ke) * -S * .12;
    c.save(); c.globalAlpha = a * ke;
    c.shadowColor = 'rgba(40,30,55,.18)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
    path(c, rect(W / 2 - bw / 2, cy - bh / 2, bw, bh, e.seed, 1.0), true);
    c.fillStyle = PAPER; c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = rbGrad(c, W / 2 - bw / 2, cy, W / 2 + bw / 2, cy, t * 180, .92 * a * ke); c.lineWidth = 2.2; c.stroke(); c.restore();
    text(c, str, W / 2, cy + 1, bh * .45, INK, 0, a * ke, bw * .88);
  }, function (e) {
    mateInit(e); var S = e.S, k = e.k, r = e.rng; e.st.cracks = [];
    for (var i = 0; i < 10; i++) {
      var an = i / 10 * TAU + r() * .25, pts = [[k.x, k.y]], x = k.x, y = k.y, L = S * (1.2 + r() * 1.6), n = 7;
      for (var j = 1; j <= n; j++) { an += (r() - .5) * .3; x += Math.cos(an) * L / n; y += Math.sin(an) * L / n; pts.push([x, y]); }
      e.st.cracks.push({ pts: pts, w: 1.4 + r() * 1.1, d: r() * .1 });
    }
  }, { rarity: 'legendary', sfx: 'matePrism', native: true });

  /* ============================================================
   *  FINISHERS — ท่าปิดเกมเฉพาะหมาก (Atelier Hand-Inked Edition)
   *  สั้น คมชัด 1.6–1.9s · ไม่มีคำตะโกนการ์ตูน · ใช้ sprite จริงของหมาก
   * ============================================================ */
  function unit(a, b) { var d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d, len: d }; }
  function loser(e) { return e.opts.winner === 'b' ? 'w' : 'b'; }
  function winner(e) { return e.opts.winner === 'b' ? 'b' : 'w'; }
  function kingTopple(c, e, t, f0, f1) {
    var S = e.S, k = e.k, lt = seg(t, f0, f1);
    if (lt >= 1) return;
    var rot = ease.in(lt) * 1.48 * e.st.dir;
    var al = 1 - seg(lt, .72, 1);
    drawSpriteOrGlyph(c, e.opts.kingSprite || e.opts.sprite, 'k', loser(e), k.x, k.y, S * .92, al, rot);
  }
  function finInit(e) {
    e.st.dir = (e.k.x >= e.b.x ? 1 : -1) * (e.seed % 2 ? 1 : -1);
    e.opts.captured = 'k';
    e.opts.capturedColor = loser(e);
    e.opts.winner = e.opts.winner || 'w';
  }
  function drawDiamond(c, x, y, s, col, a) {
    c.save(); c.translate(x, y); c.globalAlpha = a;
    c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .55, 0); c.lineTo(0, s); c.lineTo(-s * .55, 0); c.closePath();
    c.fillStyle = col; c.fill(); c.restore();
  }

  /* ---------- 1) BISHOP — เส้นเล็งบิชอป (Diagonal Precision) ---------- */
  def('finBishop', 'เส้นเล็งบิชอป', 'finisher', 1700, function (c, t, e) {
    var S = e.S, b = e.b, k = e.k, a = fade(t, .9);
    var sight = ease.out(seg(t, 0, .28));
    var lock = ease.io(seg(t, .12, .52));
    var shot = seg(t, .5, .66);

    // Dashed vermilion drafting sightline along diagonal
    if (t < .54) {
      pen(c, RED, 1.9, a * .82);
      c.setLineDash([7, 6]); c.lineDashOffset = -t * 95;
      trace(c, e.st.line, 0, sight);
      c.setLineDash([]);
    }
    // Sleek brass/vermilion architect reticle locking onto King
    var ra = seg(t, .1, .2) * (1 - seg(t, .64, .8));
    if (ra > 0) {
      var rr = S * (.88 - .40 * lock);
      c.save(); c.translate(k.x, k.y);
      pen(c, GOLD, 1.5, ra * .78); c.beginPath(); c.arc(0, 0, rr * 1.12, 0, TAU); c.stroke();
      pen(c, RED, 2.2, ra * .92); c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke();
      c.rotate(lock * Math.PI * .25);
      pen(c, INK, 1.6, ra * .8);
      for (var i = 0; i < 4; i++) {
        var an = i * Math.PI / 2;
        c.beginPath();
        c.moveTo(Math.cos(an) * rr * .62, Math.sin(an) * rr * .62);
        c.lineTo(Math.cos(an) * rr * 1.24, Math.sin(an) * rr * 1.24);
        c.stroke();
      }
      c.restore();
    }
    // Crisp ink strike + impact ripple
    if (shot > 0) {
      var hd = ease.out(shot), tail = Math.max(0, hd - .55);
      pen(c, INK, 3.6, a * (1 - seg(t, .62, .8))); trace(c, e.st.line, tail, hd);
      pen(c, RED, 1.8, a * (1 - seg(t, .62, .8))); trace(c, e.st.line, tail, hd);
    }
    var im = seg(t, .56, .88);
    if (im > 0 && im < 1) {
      pen(c, RED, 2.0 * (1 - im) + .6, (1 - im) * .78);
      c.beginPath(); c.arc(k.x, k.y, S * (.32 + ease.out(im) * .72), 0, TAU); c.stroke();
      e.st.drops.forEach(function (dr) {
        var dd = S * (.18 + ease.out(im) * dr.d);
        c.globalAlpha = (1 - im) * .8; c.fillStyle = dr.gold ? GOLD : INK;
        c.beginPath(); c.arc(k.x + Math.cos(dr.a) * dd, k.y + Math.sin(dr.a) * dd, dr.r, 0, TAU); c.fill();
      });
    }
    kingTopple(c, e, t, .56, .94);
  }, function (e) {
    finInit(e);
    e.st.line = wob(e.b.x, e.b.y, e.k.x, e.k.y, e.seed, 1.0, 10);
    e.st.drops = [];
    for (var i = 0; i < 8; i++) e.st.drops.push({ a: i / 8 * TAU + e.rng() * .35, d: .45 + e.rng() * .42, r: 1.4 + e.rng() * 1.6, gold: i % 3 === 0 });
  }, { rarity: 'legendary', sfx: 'fSniper' });

  /* ---------- 2) QUEEN — ตราประทับราชินี (Imperial Calligraphy Seal — COMPLETE REDESIGN) ---------- */
  def('finQueen', 'ตราประทับราชินี', 'finisher', 1750, function (c, t, e) {
    var S = e.S, k = e.k, a = fade(t, .9);

    // 1) Sweeping double-ribbon calligraphic brush arc (sumi-ink + antique gold)
    var arcHead = ease.out(seg(t, 0, .34));
    var arcTail = ease.in(seg(t, .28, .72));
    if (arcHead > arcTail) {
      pen(c, INK, Math.max(2.5, S * .075 * (1 - arcTail * .6)), .86 * a);
      trace(c, e.st.arc, arcTail, arcHead);
      pen(c, GOLD, Math.max(1.2, S * .028), .9 * a);
      trace(c, e.st.goldArc, arcTail, arcHead);
    }
    // Delicate ink/gold droplets trailing along the ribbon
    e.st.trails.forEach(function (tr) {
      var lt = seg(t, tr.d, tr.d + .42); if (lt <= 0 || lt >= 1) return;
      var pt = pointAt(e.st.arc, tr.u);
      c.globalAlpha = Math.sin(lt * Math.PI) * .78 * a;
      c.fillStyle = tr.gold ? GOLD : INK;
      c.beginPath(); c.arc(pt.x + tr.ox * S * lt, pt.y + tr.oy * S * lt, tr.r, 0, TAU); c.fill();
    });

    // 2) Imperial Octagram Compass Seal blooming cleanly around King square
    var sealIn = ease.out(seg(t, .22, .56));
    var sealOut = 1 - seg(t, .76, .98);
    var sa = sealIn * sealOut * a;
    if (sa > 0.01) {
      var R = S * (.42 + sealIn * .26);
      c.save(); c.translate(k.x, k.y);
      // Outer crisp vermilion compass ring + 8 cardinal tick marks
      pen(c, RED, 2.0, sa * .9);
      trace(c, circ(0, 0, R * 1.06, e.seed, .85, 1.04, -Math.PI / 2), 0, sealIn);
      pen(c, INK, 1.5, sa * .75);
      for (var ti = 0; ti < 8; ti++) {
        var ta = ti * Math.PI / 4;
        var tLen = ti % 2 === 0 ? R * .17 : R * .10;
        c.beginPath();
        c.moveTo(Math.cos(ta) * (R * 1.06 - tLen * .35), Math.sin(ta) * (R * 1.06 - tLen * .35));
        c.lineTo(Math.cos(ta) * (R * 1.06 + tLen), Math.sin(ta) * (R * 1.06 + tLen));
        c.stroke();
      }
      // Two counter-rotating hand-inked squares forming a crisp 8-point octagram seal
      c.save(); c.rotate(sealIn * .28);
      var sqS = R * 1.24;
      pen(c, INK, 1.9, sa * .82);
      trace(c, rect(-sqS / 2, -sqS / 2, sqS, sqS, e.seed + 3, .8), 0, Math.min(1, sealIn * 1.25));
      c.restore();

      c.save(); c.rotate(Math.PI / 4 - sealIn * .28);
      pen(c, GOLD, 1.8, sa * .92);
      trace(c, rect(-sqS / 2, -sqS / 2, sqS, sqS, e.seed + 7, .8), 0, Math.min(1, sealIn * 1.25));
      c.restore();
      c.restore();
    }

    // 3) Decisive diagonal calligraphic seal slash + 8 gentle diamond sparks
    var sl = seg(t, .48, .72);
    if (sl > 0) {
      var sla = (1 - seg(t, .72, .94)) * a;
      pen(c, INK, 3.8, sla * .9);
      trace(c, e.st.slash, 0, ease.out(sl));
      pen(c, RED, 1.9, sla * .92);
      trace(c, e.st.slash2, 0, ease.out(sl));
    }
    var spk = seg(t, .52, .9);
    if (spk > 0 && spk < 1) {
      var sa2 = (1 - spk) * a;
      e.st.sparks.forEach(function (sp) {
        var dd = S * (.32 + ease.out(spk) * sp.d);
        drawDiamond(c, k.x + Math.cos(sp.a) * dd, k.y + Math.sin(sp.a) * dd, S * sp.sz * (1 - spk * .4), sp.gold ? GOLD : RED, sa2 * .85);
      });
    }

    // 4) Smooth decisive King topple
    kingTopple(c, e, t, .56, .94);
  }, function (e) {
    finInit(e);
    var S = e.S, d = unit(e.b, e.k);
    var bend = Math.min(S * 1.15, d.len * .22) * (e.k.x >= e.b.x ? -1 : 1);
    e.st.arc = curve(e.b.x, e.b.y, e.k.x, e.k.y, bend, e.seed, 1.4, 28);
    e.st.goldArc = curve(e.b.x, e.b.y, e.k.x, e.k.y, bend * .82, e.seed + 5, .9, 28);
    e.st.slash = wob(e.k.x - S * .46, e.k.y - S * .46, e.k.x + S * .46, e.k.y + S * .46, e.seed + 11, 1.0, 8);
    e.st.slash2 = wob(e.k.x + S * .46, e.k.y - S * .46, e.k.x - S * .46, e.k.y + S * .46, e.seed + 13, 1.0, 8);
    e.st.trails = [];
    for (var i = 0; i < 6; i++) e.st.trails.push({ u: .16 + i * .13, d: .06 + i * .045, ox: (e.rng() - .5) * .28, oy: (e.rng() - .5) * .28, r: 1.4 + e.rng() * 1.7, gold: i % 2 === 0 });
    e.st.sparks = [];
    for (var j = 0; j < 8; j++) e.st.sparks.push({ a: j / 8 * TAU + .2, d: .45 + (j % 2) * .2, sz: .055 + (j % 2) * .02, gold: j % 2 === 0 });
  }, { rarity: 'legendary', sfx: 'fRadiance' });

  /* ---------- 3) ROOK — แนวรุกเรือ (Siege Column) ---------- */
  def('finRook', 'แนวรุกเรือ', 'finisher', 1650, function (c, t, e) {
    var S = e.S, b = e.b, k = e.k, d = unit(b, k), nx = -d.y, ny = d.x, a = fade(t, .9);
    var head = ease.out(seg(t, 0, .38)), tail = ease.in(seg(t, .36, .78));
    if (head > tail) {
      pen(c, INK, 2.8, a * .88); trace(c, e.st.rail1, tail, head);
      pen(c, INK, 2.8, a * .88); trace(c, e.st.rail2, tail, head);
      pen(c, RED, 3.2, a * .9); trace(c, e.st.mid, tail, head);
    }
    var imp = seg(t, .36, .82);
    if (imp > 0 && imp < 1) {
      var ia = (1 - imp) * a;
      [-1, 1].forEach(function (sd) {
        var off = S * (.32 + ease.out(imp) * .45) * sd;
        var span = S * (.46 - imp * .14);
        pen(c, INK, 2.6 * (1 - imp) + .8, ia);
        c.beginPath();
        c.moveTo(k.x + nx * off - d.x * span, k.y + ny * off - d.y * span);
        c.lineTo(k.x + nx * off + d.x * span, k.y + ny * off + d.y * span);
        c.stroke();
      });
      e.st.chips.forEach(function (ch) {
        var x = k.x + ch.vx * ease.out(imp) * S, y = k.y + ch.vy * ease.out(imp) * S + imp * imp * S * .22;
        c.save(); c.translate(x, y); c.rotate(ch.r + imp * ch.vr); c.globalAlpha = ia;
        c.fillStyle = ch.ink ? INK : PAPER; c.fillRect(-ch.w / 2, -ch.h / 2, ch.w, ch.h);
        pen(c, INK, 1.1, ia); c.strokeRect(-ch.w / 2, -ch.h / 2, ch.w, ch.h); c.restore();
      });
    }
    kingTopple(c, e, t, .44, .92);
  }, function (e) {
    finInit(e);
    var d = unit(e.b, e.k), nx = -d.y, ny = d.x, off = e.S * .24;
    e.st.rail1 = wob(e.b.x + nx * off, e.b.y + ny * off, e.k.x + nx * off, e.k.y + ny * off, e.seed, 1.0, 10);
    e.st.rail2 = wob(e.b.x - nx * off, e.b.y - ny * off, e.k.x - nx * off, e.k.y - ny * off, e.seed + 3, 1.0, 10);
    e.st.mid = wob(e.b.x, e.b.y, e.k.x, e.k.y, e.seed + 7, .8, 10);
    e.st.chips = [];
    for (var i = 0; i < 10; i++) {
      var an = i / 10 * TAU + e.rng() * .3, spd = .45 + e.rng() * .55;
      e.st.chips.push({ vx: Math.cos(an) * spd, vy: Math.sin(an) * spd, r: e.rng() * TAU, vr: (e.rng() - .5) * 6, w: 4 + e.rng() * 5, h: 3 + e.rng() * 4, ink: i % 3 === 0 });
    }
  }, { rarity: 'epic', sfx: 'fSiege' });

  /* ---------- 4) KNIGHT — รอยกระโจนอัศวิน (L-Arc Leap) ---------- */
  def('finKnight', 'รอยกระโจนอัศวิน', 'finisher', 1600, function (c, t, e) {
    var S = e.S, b = e.b, a = fade(t, .9);
    var lProg = ease.out(seg(t, 0, .38));
    var lFade = 1 - seg(t, .62, .9);
    if (lFade > 0) {
      pen(c, GRAPHITE, 1.9, .75 * lFade * a);
      c.setLineDash([5, 5]); trace(c, e.st.lPath, 0, lProg); c.setLineDash([]);
      pen(c, RED, 2.8, .9 * lFade * a);
      trace(c, e.st.jumpArc, Math.max(0, lProg - .5), lProg);
    }
    var ring = seg(t, .32, .72);
    if (ring > 0 && ring < 1) {
      pen(c, INK, 2.0 * (1 - ring) + .8, (1 - ring) * .85 * a);
      c.beginPath(); c.ellipse(b.x, b.y + S * .08, S * (.22 + ease.out(ring) * .56), S * (.14 + ease.out(ring) * .3), 0, 0, TAU); c.stroke();
    }
    var crProg = ease.out(seg(t, .36, .68));
    var crFade = 1 - seg(t, .76, .96);
    if (crProg > 0 && crFade > 0) {
      e.st.faults.forEach(function (pts, idx) {
        pen(c, idx === 0 ? RED : INK, idx === 0 ? 2.4 : 1.7, crFade * .85 * a);
        trace(c, pts, 0, crProg);
      });
    }
    kingTopple(c, e, t, .52, .94);
  }, function (e) {
    finInit(e);
    var S = e.S, a0 = e.a, b = e.b, k = e.k;
    var dx = Math.abs(b.x - a0.x), dy = Math.abs(b.y - a0.y);
    var corner = dy > dx ? { x: a0.x, y: b.y } : { x: b.x, y: a0.y };
    e.st.lPath = [[a0.x, a0.y], [corner.x, corner.y], [b.x, b.y]];
    e.st.jumpArc = curve(a0.x, a0.y, b.x, b.y, -Math.max(S * .7, Math.hypot(b.x - a0.x, b.y - a0.y) * .32), e.seed, .8, 22);
    e.st.faults = [wob(b.x, b.y, k.x, k.y, e.seed + 2, 2.2, 10)];
    for (var i = 0; i < 6; i++) {
      var an = i / 6 * TAU + e.rng() * .35, len = S * (.42 + e.rng() * .36);
      e.st.faults.push(wob(b.x, b.y, b.x + Math.cos(an) * len, b.y + Math.sin(an) * len, e.seed + 10 + i, 2.0, 9));
    }
  }, { rarity: 'epic', sfx: 'fStomp' });

  /* ---------- 5) PAWN — มงกุฎเบี้ย (Quiet Coronation) ---------- */
  def('finPawn', 'มงกุฎเบี้ย', 'finisher', 1600, function (c, t, e) {
    var S = e.S, b = e.b, a = fade(t, .9);
    // Warm subtle gold halo around Pawn
    var hIn = ease.out(seg(t, 0, .35));
    pen(c, GOLD, 1.8, .75 * hIn * (1 - seg(t, .7, .95)) * a);
    trace(c, circ(b.x, b.y, S * (.38 + hIn * .14), e.seed, .9, 1.05), 0, hIn);
    // Decisive pen-stroke from Pawn to King
    var stHead = ease.out(seg(t, .18, .46)), stTail = ease.in(seg(t, .44, .78));
    if (stHead > stTail) {
      pen(c, INK, 3.0, a * .88); trace(c, e.st.thrust, stTail, stHead);
      pen(c, RED, 1.6, a * .9); trace(c, e.st.thrust, stTail, stHead);
    }
    kingTopple(c, e, t, .48, .92);
    // Minimalist hand-inked 3-point crown outline sketching above Pawn
    var cr = ease.out(seg(t, .50, .86));
    if (cr > 0) {
      var ca = (1 - seg(t, .88, 1)) * a;
      pen(c, GOLD, 2.4, ca * .95);
      trace(c, e.st.crownPts, 0, cr);
      pen(c, INK, 1.2, ca * .8);
      trace(c, e.st.crownPts, 0, cr);
    }
  }, function (e) {
    finInit(e);
    var S = e.S, b = e.b;
    e.st.thrust = wob(b.x, b.y, e.k.x, e.k.y, e.seed, .9, 8);
    var cx = b.x, cy = b.y - S * .58, w = S * .26, h0 = S * .18;
    e.st.crownPts = [
      [cx - w, cy + h0 * .5],
      [cx - w * 1.08, cy - h0 * .45],
      [cx - w * .45, cy + h0 * .05],
      [cx, cy - h0 * .78],
      [cx + w * .45, cy + h0 * .05],
      [cx + w * 1.08, cy - h0 * .45],
      [cx + w, cy + h0 * .5],
      [cx - w, cy + h0 * .5]
    ];
  }, { rarity: 'epic', sfx: 'fSlayer' });

  /* ---------- 6) EN PASSANT — รอยผ่านอ็องปาซองต์ (Ghost Pass) ---------- */
  def('finEnPassant', 'รอยผ่านอ็องปาซองต์', 'finisher', 1900, function (c, t, e) {
    var S = e.S, a0 = e.a, b = e.b, p = e.p, a = fade(t, .9);
    // 1) Dashed echo of passed pawn's 2-square step + translucent faded ghost
    var echoIn = ease.out(seg(t, 0, .34));
    var ghostVis = echoIn * (1 - seg(t, .46, .64));
    if (ghostVis > 0.01) {
      pen(c, GRAPHITE, 1.7, .65 * ghostVis * a);
      c.setLineDash([5, 5]); trace(c, [[e.st.orig.x, e.st.orig.y], [p.x, p.y]], 0, echoIn); c.setLineDash([]);
      pen(c, BLUE, 1.6, .62 * ghostVis * a);
      c.setLineDash([4, 4]); trace(c, circ(p.x, p.y, S * .42, e.seed, .8, 1.04), 0, echoIn); c.setLineDash([]);
      drawSpriteOrGlyph(c, e.opts.passedSprite, 'p', loser(e), p.x, p.y, S * .88, .42 * ghostVis * a, 0);
    }
    // 2) Clean vermilion calligraphic slice through passed pawn as capturing pawn glides
    var sl = seg(t, .28, .64);
    if (sl > 0) {
      var slTail = ease.in(seg(t, .48, .82));
      pen(c, INK, 2.8, a * .82); trace(c, e.st.glide, slTail, ease.out(sl));
      pen(c, RED, 2.2, a * .9); trace(c, e.st.slice, Math.max(0, ease.out(sl) - .65), ease.out(sl));
    }
    // 6 delicate paper-sliver fragments from the passed square
    var sh = seg(t, .42, .82);
    if (sh > 0 && sh < 1) {
      e.st.slivers.forEach(function (sv) {
        var x = p.x + sv.vx * ease.out(sh) * S, y = p.y + sv.vy * ease.out(sh) * S;
        c.save(); c.translate(x, y); c.rotate(sv.r + sh * sv.vr); c.globalAlpha = (1 - sh) * .78 * a;
        pen(c, sv.red ? RED : GRAPHITE, 1.7, c.globalAlpha);
        c.beginPath(); c.moveTo(-sv.l, 0); c.lineTo(sv.l, 0); c.stroke(); c.restore();
      });
    }
    // 3) Subtle vector linking capturing pawn to King + smooth King topple
    var link = ease.out(seg(t, .54, .78));
    if (link > 0) {
      pen(c, INK, 1.8, .65 * (1 - seg(t, .78, .96)) * a);
      c.setLineDash([4, 5]); trace(c, e.st.toKing, 0, link); c.setLineDash([]);
    }
    kingTopple(c, e, t, .60, .95);
  }, function (e) {
    finInit(e);
    var o = e.opts, S = e.S, fr = typeof o.from === 'string' ? o.from : null, to = typeof o.to === 'string' ? o.to : null;
    e.p = e.sq(o.passed || (fr && to ? to[0] + fr[1] : to));
    var dy = (loser(e) === 'b' ? -1 : 1) * (e.flipped ? -1 : 1) * 2 * S;
    e.st.orig = { x: e.p.x, y: e.p.y + dy };
    e.st.glide = wob(e.a.x, e.a.y, e.b.x, e.b.y, e.seed, .8, 8);
    e.st.slice = wob(e.p.x - S * .44, e.p.y + S * .36, e.p.x + S * .44, e.p.y - S * .36, e.seed + 5, .9, 8);
    e.st.toKing = wob(e.b.x, e.b.y, e.k.x, e.k.y, e.seed + 9, .8, 8);
    e.st.slivers = [];
    for (var i = 0; i < 6; i++) {
      var an = i / 6 * TAU + e.rng() * .35;
      e.st.slivers.push({ vx: Math.cos(an) * (.35 + e.rng() * .35), vy: Math.sin(an) * (.35 + e.rng() * .35), r: an, vr: (e.rng() - .5) * 4, l: S * (.1 + e.rng() * .07), red: i % 2 === 0 });
    }
  }, { rarity: 'legendary', sfx: 'fPhantom' });

  /* ---------- 7) DISCOVERED — เปิดแนวรุกซ้อน (Unveiled Vector) ---------- */
  def('finDiscovered', 'เปิดแนวรุกซ้อน', 'finisher', 1600, function (c, t, e) {
    var S = e.S, a0 = e.a, k = e.k, a = fade(t, .9);
    // Subtle chevron slip on vacated square
    var vac = seg(t, 0, .42);
    if (vac < 1) {
      var va = (1 - vac) * a;
      pen(c, GRAPHITE, 1.8, va * .8);
      c.beginPath(); c.arc(a0.x, a0.y, S * (.26 + ease.out(vac) * .28), 0, TAU); c.stroke();
    }
    // Crisp double-stroke attack vector shooting from hidden attacker to King
    var hd = ease.out(seg(t, .18, .52)), tl = ease.in(seg(t, .50, .86));
    if (hd > tl) {
      pen(c, INK, 3.6, a * .88); trace(c, e.st.ray, tl, hd);
      pen(c, RED, 1.8, a * .92); trace(c, e.st.ray, tl, hd);
    }
    // Minimal lock ring around King
    var rk = ease.out(seg(t, .38, .66));
    if (rk > 0) {
      pen(c, RED, 2.0, (1 - seg(t, .72, .96)) * a);
      trace(c, circ(k.x, k.y, S * .46, e.seed, 1.0, 1.04), 0, rk);
    }
    kingTopple(c, e, t, .50, .93);
  }, function (e) {
    finInit(e);
    e.at = e.opts.attacker ? e.sq(e.opts.attacker) : e.b;
    e.st.ray = wob(e.at.x, e.at.y, e.k.x, e.k.y, e.seed, .9, 10);
  }, { rarity: 'rare', sfx: 'fCurtain' });

  var FINISHER_BY_PIECE = { b: 'finBishop', q: 'finQueen', r: 'finRook', n: 'finKnight', p: 'finPawn', k: 'finDiscovered' };
  var FINISHER_INFO = {
    finQueen: { piece: 'ราชินี', th: 'ตราประทับราชินี', en: 'Imperial Calligraphy Seal', power: 'ตวัดพู่กันหมึกคู่ทองเป็นวงโค้ง ประทับตราแปดเหลี่ยมเรขาคณิตและรอยตัดลงบนช่องคิงอย่างสง่างาม', powerEn: 'Sweeping sumi & gold calligraphic arc blooming into an octagram compass seal around the King.' },
    finBishop: { piece: 'บิชอป', th: 'เส้นเล็งบิชอป', en: 'Diagonal Precision', power: 'เส้นประเล็งแนวทแยงสีชาดพร้อมเป้าเรขาคณิตทองเหลือง ล็อกเป้าแล้วตวัดหมึกปิดเกมอย่างเฉียบคม', powerEn: 'Dashed vermilion drafting sightline and brass reticle locking onto the King with a crisp ink strike.' },
    finRook: { piece: 'เรือ', th: 'แนวรุกเรือ', en: 'Siege Column', power: 'รางหมึกคู่แนวตรงพุ่งทลายแถวพร้อมเส้นแกนสีชาดและเศษกระดาษฉีกคมชัด', powerEn: 'Twin architectural ink rails sweeping straight down the file with a vermilion core vector.' },
    finKnight: { piece: 'ม้า', th: 'รอยกระโจนอัศวิน', en: 'L-Arc Leap', power: 'เส้นทางตัว L และโค้งกระโจนวาดมือ ทิ้งรอยแยกหมึกเรขาคณิตเชื่อมไปยังคิง', powerEn: 'Hand-inked L-trajectory and jump arc radiating clean geometric fault-lines to the King.' },
    finPawn: { piece: 'เบี้ย', th: 'มงกุฎเบี้ย', en: 'Quiet Coronation', power: 'วงแหวนทองจางๆ ตวัดเส้นปิดเกมฉับไว แล้ววาดเส้นมงกุฎมินิมอลเหนือตัวเบี้ย', powerEn: 'Soft gold halo, decisive ink thrust, and a delicate minimalist crown outline over the Pawn.' },
    finEnPassant: { piece: 'เบี้ย (En Passant)', th: 'รอยผ่านอ็องปาซองต์', en: 'Ghost Pass', power: 'เงารอยเดินสองช่องของเบี้ยคู่แข่ง ถูกเส้นพู่กันสีชาดเฉือนผ่านอย่างละเมียดละไม', powerEn: 'Subtle dashed echo of the passed pawn sliced cleanly by a diagonal vermilion ink stroke.' },
    finDiscovered: { piece: 'รุกซ้อน', th: 'เปิดแนวรุกซ้อน', en: 'Unveiled Vector', power: 'เปิดช่องว่างเผยแนวเล็งหมึกคู่สีชาดจากหมากตัวหลังพุ่งเข้าสู่คิงอย่างเฉียบพลัน', powerEn: 'Quiet slip-ring on the vacated square revealing a double-stroke attack vector to the King.' }
  };

  /* ============================================================
   *  PRO SET — เอฟเฟกต์เรียบหรู สบายตา เล่นเร็ว (ค่าเริ่มต้น)
   * ============================================================ */
  def('proLift', 'ยกออกเบาๆ', 'capture', 680, function (c, t, e) {
    var S = e.S, b = e.b, k = ease.out(seg(t, 0, .7)), a = 1 - ease.in(seg(t, .1, .75));
    var wr = seg(t, 0, .9), g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, S * (.25 + wr * .42));
    g.addColorStop(0, 'rgba(42,36,32,' + (.15 * (1 - wr)) + ')'); g.addColorStop(1, 'rgba(42,36,32,0)');
    c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, S * (.25 + wr * .42), 0, TAU); c.fill();
    drawPiece(c, e, b.x, b.y - k * S * .15, S * .9 * (1 - k * .06), a);
    var r = seg(t, 0, .8); if (r > 0 && r < 1) { pen(c, INK, 1.6, .48 * (1 - r)); c.beginPath(); c.arc(b.x, b.y, S * (.28 + ease.out(r) * .28), 0, TAU); c.stroke(); }
    e.st.dust.forEach(function (d) { var lt = seg(t, d.t0, d.t0 + .5); if (lt <= 0 || lt >= 1) return; c.globalAlpha = .5 * (1 - lt); c.fillStyle = GRAPHITE; c.beginPath(); c.arc(b.x + Math.cos(d.a) * d.r * ease.out(lt) * S, b.y + Math.sin(d.a) * d.r * ease.out(lt) * S - lt * S * .1, d.s, 0, TAU); c.fill(); });
  }, function (e) { e.st.dust = []; for (var i = 0; i < 7; i++) e.st.dust.push({ a: e.rng() * TAU, r: .25 + e.rng() * .38, s: .8 + e.rng() * 1.1, t0: e.rng() * .15 }); }, { sfx: 'proCapture' });

  def('proFold', 'พับเก็บ', 'capture', 500, function (c, t, e) {
    var S = e.S, b = e.b, k = ease.io(seg(t, 0, .6)), a = 1 - seg(t, .55, .95);
    c.save(); c.translate(b.x, b.y); c.scale(Math.max(0.01, 1 - k), 1); drawPiece(c, e, 0, 0, S * .9, a); c.restore();
    pen(c, GRAPHITE, 1.4, .58 * a * Math.min(1, k * 3)); c.beginPath(); c.moveTo(b.x, b.y - S * .38 * (1 - k * .4)); c.lineTo(b.x, b.y + S * .38 * (1 - k * .4)); c.stroke();
  }, null, { sfx: 'proCapture' });

  def('proSlip', 'เลื่อนออกข้าง', 'capture', 540, function (c, t, e) {
    var S = e.S, b = e.b, k = ease.in(seg(t, 0, .85)), a = 1 - seg(t, .15, .85);
    drawPiece(c, e, b.x + e.st.sx * k * S * .85, b.y + k * S * .05, S * .9, a);
    pen(c, INK, 1.3, .28 * a); c.beginPath(); c.moveTo(b.x, b.y + S * .42); c.lineTo(b.x + e.st.sx * k * S * .85, b.y + S * .42); c.stroke();
  }, function (e) { e.st.sx = e.rng() < .5 ? -1 : 1; }, { sfx: 'proCapture' });

  def('proInk', 'หมึกซึม', 'capture', 600, function (c, t, e) {
    var S = e.S, b = e.b, a = 1 - ease.in(seg(t, .05, .8)), r = ease.out(seg(t, 0, .8));
    drawPiece(c, e, b.x, b.y, S * .9, a);
    var g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, S * (.2 + r * .46));
    g.addColorStop(0, 'rgba(42,36,32,' + (.2 * (1 - r)) + ')'); g.addColorStop(1, 'rgba(42,36,32,0)');
    c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, S * (.2 + r * .46), 0, TAU); c.fill();
  }, null, { sfx: 'proCapture' });

  def('finPro', 'ปิดเกมเรียบหรู', 'finisher', 1450, function (c, t, e) {
    var S = e.S, k = e.k, o = e.opts, kind = o.kind || 'x', a = fade(t, .86), lProg = ease.out(seg(t, 0, .3));
    pen(c, INK, 1.9, .5 * a); if (kind === 'ep') c.setLineDash([5, 6]);
    trace(c, e.st.line, 0, lProg); c.setLineDash([]);
    if (kind === 'ep' && e.st.passed) {
      var ps = e.st.passed, q = seg(t, .08, .28);
      pen(c, GRAPHITE, 1.5, .65 * a * q);
      c.beginPath(); c.moveTo(ps.x - S * .2, ps.y - S * .2); c.lineTo(ps.x + S * .2, ps.y + S * .2); c.moveTo(ps.x + S * .2, ps.y - S * .2); c.lineTo(ps.x - S * .2, ps.y + S * .2); c.stroke();
    }
    pen(c, e.acc, 2.4, a); trace(c, e.st.ring, 0, ease.out(seg(t, .2, .5)));
    pen(c, e.acc, 1.3, .58 * a); trace(c, e.st.ring2, 0, ease.out(seg(t, .3, .6)));
    kingTopple(c, e, t, .46, .9);
  }, function (e) {
    finInit(e); var o = e.opts, S = e.S;
    e.st.origin = (o.kind === 'disc' && o.attacker) ? e.sq(o.attacker) : e.b;
    if (o.kind === 'ep' && o.passed) e.st.passed = e.sq(o.passed);
    var aa = e.st.origin, k = e.k;
    if (o.kind === 'n') {
      var dx = Math.abs(k.x - aa.x), dy = Math.abs(k.y - aa.y), cn = dx > dy ? { x: k.x, y: aa.y } : { x: aa.x, y: k.y };
      e.st.line = [[aa.x, aa.y], [cn.x, cn.y], [k.x, k.y]];
    } else {
      var d = unit(aa, k);
      e.st.line = wob(aa.x + d.x * S * .36, aa.y + d.y * S * .36, k.x - d.x * S * .4, k.y - d.y * S * .4, e.seed, 1.0);
    }
    e.st.ring = circ(k.x, k.y, S * .48, e.seed, 1.1);
    e.st.ring2 = circ(k.x, k.y, S * .56, e.seed + 4, 1.2, 1.04, -2);
  }, { sfx: 'proFin' });

  def('mateCalm', 'เช็คเมทสงบ', 'mate', 2200, function (c, t, e) {
    var W = e.W, H = e.H, S = e.S, o = e.opts, a = fade(t, .84), k = ease.out(seg(t, 0, .22));
    c.globalAlpha = 1; c.fillStyle = 'rgba(42,36,32,' + (.10 * ease.out(seg(t, 0, .28)) * fade(t, .8)) + ')'; c.fillRect(0, 0, W, H);
    var title = o.title || (lang === 'th' ? STR.th.mate : 'Checkmate'), sub = winnerText(e), str = sub ? title + '  ·  ' + sub : title;
    var bw = Math.min(W * .78, S * 6.0), bh = S * .4, cy = -S * .29 + (1 - k) * -S * .12;
    c.save(); c.globalAlpha = a * k; c.shadowColor = 'rgba(40,30,20,.18)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
    path(c, rect(W / 2 - bw / 2, cy - bh / 2, bw, bh, e.seed, 1.1), true); c.fillStyle = PAPER; c.fill(); c.shadowColor = 'transparent'; pen(c, INK, 1.9, a * k); c.stroke(); c.restore();
    text(c, str, W / 2, cy + 1, bh * .46, INK, 0, a * k, bw * .88);
    pen(c, e.acc, 1.6, a * k * .8); var u = wob(W / 2 - bw * .32, cy + bh * .34, W / 2 + bw * .32, cy + bh * .34, e.seed + 2, .9); trace(c, u, 0, ease.out(seg(t, .15, .5)));
  }, function (e) { e.st = e.st || {}; }, { sfx: 'proMate' });

  def('proTrail', 'เส้นบางจาง', 'trail', 480, function (c, t, e) {
    var s = ease.in(seg(t, .3, .95)), en = ease.out(seg(t, 0, .45)); if (en <= s) return;
    pen(c, INK, 1.8, .42); trace(c, e.st.pts, s, en);
  }, function (e) { e.st.pts = wob(e.a.x, e.a.y, e.b.x, e.b.y, e.seed, 1.0); });

  def('proLand', 'กรอบลงช่องบางๆ', 'land', 460, function (c, t, e) {
    var S = e.S, b = e.b, k = ease.out(seg(t, 0, .45)), a = 1 - seg(t, .45, 1), w = S * (.86 + .1 * k);
    pen(c, INK, 1.8, .48 * a); path(c, rect(b.x - w / 2, b.y - w / 2, w, w, e.seed, .85), true); c.stroke();
  });

  /* ============================================================
   *  ENGINE — attach / play / still / move / loadout
   * ============================================================ */
  var LS = 'paperchess.fx';
  var loadout = { style: 'pro', trail: 'proTrail', land: 'proLand', capture: 'proLift', mate: 'mateCalm', finisher: 'auto' };
  try {
    var saved = JSON.parse(localStorage.getItem(LS) || 'null');
    if (saved) for (var k0 in saved) loadout[k0] = saved[k0];
  } catch (err) {}
  if (!loadout.style) loadout.style = 'pro';
  if (!loadout.finisher) loadout.finisher = 'auto';
  function saveLoadout() { try { localStorage.setItem(LS, JSON.stringify(loadout)); } catch (err) {} }

  var RARITY = { common: 0, rare: 60, epic: 150, legendary: 320 };
  ['paperBurn', 'mateInk'].forEach(function (i) { REG[i].rarity = 'legendary'; });
  ['scissorCut'].forEach(function (i) { REG[i].rarity = 'epic'; });

  function pick(slot) {
    var v = loadout[slot]; if (!v || v === 'none') return null;
    var ids = function () { return Object.keys(REG).filter(function (i) { return REG[i].cat === slot && (!API.allow || API.allow(i)); }); };
    if (v === 'random') { var l = ids(); return l[Math.floor(Math.random() * l.length)]; }
    if (Array.isArray(v)) return v[Math.floor(Math.random() * v.length)];
    return REG[v] ? v : null;
  }

  function attach(el, o) {
    o = o || {};
    var cv = document.createElement('canvas'); cv.className = 'paperfx-canvas';
    cv.style.cssText = 'position:absolute;pointer-events:none;z-index:60;';
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(cv);
    var ctx = cv.getContext('2d');
    var A = { el: el, canvas: cv, flipped: !!o.flipped, sound: o.sound !== false, speed: o.speed || 1, acc: o.color || null, list: [], raf: 0, S: 50, pad: 60, dpr: 1 };

    function layout() {
      var w = el.clientWidth || 400, hh = el.clientHeight || w;
      A.dpr = Math.min(2, global.devicePixelRatio || 1);
      A.S = (o.grid ? Math.min(w, hh) / o.grid : Math.min(w, hh) / 8);
      A.pad = Math.max(60, Math.round(A.S * 1.4));
      var cw = w + 2 * A.pad, ch = hh + 2 * A.pad;
      cv.style.left = -A.pad + 'px'; cv.style.top = -A.pad + 'px'; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
      cv.width = Math.round(cw * A.dpr); cv.height = Math.round(ch * A.dpr);
    }
    layout();
    if (global.ResizeObserver) { A._ro = new ResizeObserver(layout); A._ro.observe(el); } else global.addEventListener('resize', layout);

    function drawItems(items, now) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, cv.width, cv.height);
      function run(it) {
        ctx.save(); ctx.setTransform(A.dpr, 0, 0, A.dpr, A.pad * A.dpr, A.pad * A.dpr); ctx.globalAlpha = 1; ctx.setLineDash([]);
        try { it.def.draw(ctx, it.t, it.e); } catch (err) { console.warn('PaperFX effect failed:', it.def.id, err); it.bad = true; }
        ctx.restore();
      }
      var reg = items.filter(function (i) { return !i.def.native; }), nat = items.filter(function (i) { return i.def.native; });
      reg.forEach(run);
      if (A.prism && reg.length) {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop';
        var g = ctx.createLinearGradient(0, 0, cv.width, cv.height), ph = (now / 18) % 360;
        for (var i = 0; i <= 6; i++) g.addColorStop(i / 6, hsl(ph + i * 52, .52, 46));
        ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height); ctx.globalCompositeOperation = 'source-over';
      }
      nat.forEach(run);
    }

    function frame(now) {
      A.raf = 0; var alive = [], items = [];
      for (var i = 0; i < A.list.length; i++) {
        var f = A.list[i], t = (now - f.t0) / f.dur;
        if (t < 0) { alive.push(f); continue; }
        if (t >= 1) { if (f.done) f.done(); continue; }
        alive.push(f); items.push({ def: f.def, e: f.e, t: t, f: f });
      }
      drawItems(items, now);
      A.list = alive.filter(function (f) { return !items.some(function (i) { return i.f === f && i.bad; }); });
      if (A.list.length) A.raf = requestAnimationFrame(frame);
    }

    function sqf(n) {
      if (n && typeof n === 'object') return { x: n.x, y: n.y };
      var f = n.charCodeAt(0) - 97, r = +n[1], fl = A.flipped;
      return { x: ((fl ? 7 - f : f) + .5) * A.S, y: ((fl ? r - 1 : 8 - r) + .5) * A.S, name: n };
    }

    function safeKey(id, op) {
      var clean = {};
      if (op) for (var key in op) {
        if (key === 'sprite' || key === 'kingSprite' || key === 'pieceSprite' || key === 'passedSprite' || key === 'onEnd') continue;
        clean[key] = op[key];
      }
      return id + '|' + JSON.stringify(clean);
    }

    function build(id, op) {
      var d = REG[id]; if (!d) { console.warn('PaperFX: unknown effect', id); return null; }
      op = op || {};
      var to = op.to ? sqf(op.to) : op.at ? { x: op.at.x, y: op.at.y } : { x: A.S * 4, y: A.S * 4 };
      var from = op.from ? sqf(op.from) : to, king = op.king ? sqf(op.king) : to;
      var seed = op.seed != null ? op.seed : (Math.random() * 99999 | 0);
      var e = { S: op.size || A.S, W: el.clientWidth, H: el.clientHeight, dpr: A.dpr, a: from, b: to, k: king, acc: op.color || A.acc || (A.prism ? '#8b5cf6' : RED), seed: seed, rng: mulberry(seed), st: {}, opts: op, sq: sqf, flipped: A.flipped };
      e.dur = d.dur / (A.speed * (op.speed || 1));
      if (d.init) d.init(e);
      return { def: d, e: e, dur: e.dur };
    }

    A.play = function (id, op) {
      var f = build(id, op); if (!f) return null; op = op || {};
      f.t0 = performance.now() + (op.delay || 0); f.done = op.onEnd;
      A.list.push(f); if (!A.raf) A.raf = requestAnimationFrame(frame);
      return f;
    };
    A.still = function (id, op, t) {
      var key = safeKey(id, op);
      if (!A._still || A._still.key !== key) {
        var f = build(id, op); if (!f) return;
        A._still = { key: key, f: f };
      } else if (op) {
        if (op.sprite) A._still.f.e.opts.sprite = op.sprite;
        if (op.kingSprite) A._still.f.e.opts.kingSprite = op.kingSprite;
        if (op.pieceSprite) A._still.f.e.opts.pieceSprite = op.pieceSprite;
        if (op.passedSprite) A._still.f.e.opts.passedSprite = op.passedSprite;
      }
      if (A.raf) { cancelAnimationFrame(A.raf); A.raf = 0; }
      A.list = [];
      drawItems([{ def: A._still.f.def, e: A._still.f.e, t: clamp(t == null ? 0.5 : t, 0, .9999) }], performance.now());
    };
    A.setPrism = function (on) { A.prism = !!on; applyTheme(on ? 'prism' : 'paper'); };
    A.hooks = {};
    A.burst = function (id, op) { op = op || {}; return A.play(id, { at: { x: op.x, y: op.y }, size: op.size, color: op.color, delay: op.delay, text: op.text, sub: op.sub, tone: op.tone }); };
    A.sfx = function (name, delay) {
      if (!A.sound || !global.PaperSFX || !name) return;
      if (delay) setTimeout(function () { global.PaperSFX.play(name); }, delay); else global.PaperSFX.play(name);
    };
    A.shake = function (ms, px) {
      if (!el.animate) return; px = px || 5; var fr = [], n = 9;
      for (var i = 0; i < n; i++) { var k = 1 - i / n; fr.push({ transform: 'translate(' + ((i % 2 ? 1 : -1) * px * k) + 'px,' + (((i % 3) - 1) * px * .5 * k) + 'px)' }); }
      fr.push({ transform: 'translate(0px,0px)' }); el.animate(fr, { duration: ms || 320, composite: 'add' });
    };
    A.setFlipped = function (v) { A.flipped = !!v; };
    A.clear = function () { A.list = []; if (A.raf) { cancelAnimationFrame(A.raf); A.raf = 0; } ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); };
    A.destroy = function () { A.clear(); if (A._ro) A._ro.disconnect(); cv.remove(); };
    A.relayout = layout;

    /* ---- เล่นทั้งชุดตามการเดิน 1 ครั้ง ---- */
    A.move = function (info) {
      var base = {
        from: info.from, to: info.to, color: info.ink,
        captured: info.captured, capturedColor: info.capturedColor || (info.color === 'w' ? 'b' : 'w'),
        sprite: info.sprite, kingSprite: info.kingSprite || info.sprite, pieceSprite: info.pieceSprite
      };
      var trail = pick('trail'), land = pick('land'), cap = pick('capture'), cd = cap && REG[cap];
      if (trail && info.from && info.from !== info.to) A.play(trail, base);
      var landDelay = trail && info.from !== info.to ? 120 : 0;
      if (info.captured && cap && !info.mate) {
        A.play(cap, base);
        A.sfx(cd.sfx || 'capture');
        if (loadout.style === 'showy') A.shake(200, 3);
      } else if (!info.mate) {
        if (land) A.play(land, { from: info.from, to: info.to, color: info.ink, delay: landDelay });
        if (!info.check && !info.castle && !info.promotion) A.sfx('move');
      }
      if (info.castle) { A.play('castle', { from: info.from, to: info.to, rook: info.castle.rook, color: info.ink }); A.sfx('castle'); }
      if (info.promotion && !info.mate) { A.play('promotion', { to: info.to, color: info.ink, delay: 110 }); A.sfx('promote', 110); }
      if (info.mate) {
        var piece = (info.promotion && info.promotedTo || info.piece || '').toLowerCase();
        var lf = loadout.finisher, fid = null;
        var kind = info.enPassant ? 'ep' : info.discovered ? 'disc' : piece;
        if (lf && lf !== 'off' && lf !== 'none') {
          if (lf !== 'auto' && REG[lf]) fid = lf;
          else fid = info.enPassant ? 'finEnPassant' : info.discovered ? 'finDiscovered' : (FINISHER_BY_PIECE[piece] || 'finPro');
        }
        var m = pick('mate'), md = m && REG[m], mdelay = 180, kingSq = info.king || info.to;
        if (fid && REG[fid]) {
          var fd = REG[fid], fdelay = info.promotion ? 650 : 120;
          A.play(fid, {
            kind: kind, from: info.from, to: info.to, king: kingSq, winner: info.winner,
            passed: info.passed, attacker: info.attacker, attackerType: info.attackerType,
            kingSprite: info.kingSprite || info.sprite, pieceSprite: info.pieceSprite,
            color: info.ink, delay: fdelay
          });
          A.sfx(fd.sfx, fdelay);
          if (A.hooks.hideSquare) A.hooks.hideSquare(kingSq, fd.dur / A.speed + fdelay);
          mdelay = fdelay + Math.round(fd.dur * .62 / A.speed);
        }
        if (m && md) {
          A.play(m, { to: info.to, king: kingSq, winner: info.winner, color: info.ink, delay: mdelay, title: info.title, sub: info.sub });
          A.sfx(md.sfx || 'checkmate', mdelay);
        }
      } else if (info.check) {
        A.play('check', { to: info.to, king: info.king || info.to, color: info.ink, delay: info.captured ? 180 : 70 });
        A.sfx('check', info.captured ? 220 : 90);
      }
      if (info.quality && Q[info.quality]) { A.play('badge', { to: info.to, quality: info.quality, delay: 220 }); A.sfx(info.quality, 260); }
    };
    A.gameOver = function (tone, op) { op = op || {}; A.play('banner', { tone: tone, text: op.text, sub: op.sub, color: op.color }); A.sfx(tone === 'win' ? 'win' : tone === 'lose' ? 'lose' : tone === 'draw' ? 'draw' : 'start'); };
    return A;
  }

  var API = {
    attach: attach,
    registry: REG,
    list: function (cat) { return Object.keys(REG).filter(function (i) { return !cat || REG[i].cat === cat; }).map(function (i) { var d = REG[i]; return { id: d.id, label: d.label, cat: d.cat, rarity: d.rarity, price: RARITY[d.rarity], dur: d.dur }; }); },
    get: function (id) { return REG[id]; },
    loadout: loadout,
    equip: function (slot, id) { loadout[slot] = id; saveLoadout(); },
    rarityPrice: RARITY,
    quality: Q,
    setLang: function (l) { if (STR[l]) lang = l; },
    setTheme: function (n) { applyTheme(n); },
    finishers: FINISHER_INFO,
    finisherByPiece: FINISHER_BY_PIECE,
    hsl: hsl,
    palette: { ink: INK, red: RED, cream: CREAM, paper: PAPER, tan: TAN, blue: BLUE, yellow: YEL, gold: GOLD, green: GREEN, teal: TEAL },
    glyph: GLYPH,
    allow: null            // ใส่ฟังก์ชัน (id)=>bool เพื่อจำกัดโหมด random ให้เฉพาะเอฟเฟกต์ที่ผู้เล่นซื้อแล้ว
  };
  global.PaperFX = API;
})(typeof window !== 'undefined' ? window : this);
