/* CNC tab (Mechanical): speeds and feeds for milling, ball-nose finishing, drilling, turning and tapping, plus
   cutting power (Kienzle) and machining time. Cutting data are typical starting values for good carbide tooling:
   always check the tool maker's data and adjust on the machine. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

// vc: carbide milling m/min · fz10: feed per tooth for a Ø10 end mill (mm) · kc: specific cutting force kc1.1 (N/mm²) · mc: Kienzle exponent
// dvc, df10: drilling m/min and mm/rev for Ø10 · tvc: turning m/min · hss: allowed with HSS · note
const MATS = [
  { id: 'al6082', g: 'Aluminium', name: 'Aluminium 6082 / 6061', vc: 400, fz10: 0.08, kc: 700, mc: 0.25, dvc: 150, df10: 0.25, tvc: 400 },
  { id: 'al7075', g: 'Aluminium', name: 'Aluminium 7075 / 2024', vc: 350, fz10: 0.07, kc: 800, mc: 0.25, dvc: 120, df10: 0.22, tvc: 350 },
  { id: 'cast-al', g: 'Aluminium', name: 'Cast aluminium (high Si)', vc: 250, fz10: 0.06, kc: 750, mc: 0.25, dvc: 100, df10: 0.2, tvc: 250 },
  { id: 'mild', g: 'Steel', name: 'Mild / structural steel (S275, S355)', vc: 180, fz10: 0.06, kc: 1800, mc: 0.25, dvc: 80, df10: 0.2, tvc: 200 },
  { id: 'alloy', g: 'Steel', name: 'Alloy steel, Q&T (42CrMo4, 30 HRC)', vc: 130, fz10: 0.05, kc: 2100, mc: 0.26, dvc: 60, df10: 0.18, tvc: 150 },
  { id: 'p20', g: 'Steel', name: 'Tool steel P20 / 1.2311 (pre-hard)', vc: 120, fz10: 0.05, kc: 2100, mc: 0.26, dvc: 55, df10: 0.16, tvc: 140 },
  { id: 'hard', g: 'Steel', name: 'Hardened steel 45–55 HRC', vc: 70, fz10: 0.03, kc: 3500, mc: 0.24, dvc: 25, df10: 0.08, tvc: 90, note: 'Use coated carbide for hard milling with light radial engagement.' },
  { id: 'ss304', g: 'Stainless', name: 'Stainless 304 / 316', vc: 100, fz10: 0.04, kc: 2300, mc: 0.21, dvc: 40, df10: 0.12, tvc: 120, note: 'Work hardens: keep the feed up and never rub; use plenty of coolant.' },
  { id: 'invar', g: 'Nickel alloy', name: 'Invar 36', vc: 60, fz10: 0.03, kc: 2400, mc: 0.25, dvc: 20, df10: 0.08, tvc: 60, note: 'Gummy and work hardening, like austenitic stainless: sharp tools, positive rake, rigid set-up.' },
  { id: 'ti64', g: 'Titanium', name: 'Titanium Ti-6Al-4V', vc: 50, fz10: 0.04, kc: 1600, mc: 0.23, dvc: 25, df10: 0.1, tvc: 50, note: 'Low speed, high coolant pressure; heat goes into the tool.' },
  { id: 'gjl', g: 'Cast iron', name: 'Grey cast iron GJL-250', vc: 150, fz10: 0.07, kc: 1100, mc: 0.23, dvc: 70, df10: 0.25, tvc: 180 },
  { id: 'brass', g: 'Copper alloy', name: 'Brass CW614N (free cutting)', vc: 250, fz10: 0.07, kc: 700, mc: 0.25, dvc: 100, df10: 0.25, tvc: 250 },
  { id: 'cfrp', g: 'Composite', name: 'CFRP (diamond-coated tool)', vc: 200, fz10: 0.04, kc: 400, mc: 0.3, dvc: 100, df10: 0.04, tvc: 150, comp: true, note: 'Use diamond-coated or PCD tools, compression routers for trimming, dust extraction (conductive dust: protect electrics). Drill with a backing plate and reduce feed at break-out to avoid delamination.' },
  { id: 'gfrp', g: 'Composite', name: 'GFRP (diamond-coated tool)', vc: 250, fz10: 0.05, kc: 350, mc: 0.3, dvc: 80, df10: 0.05, tvc: 150, comp: true, note: 'Very abrasive: diamond-coated or PCD tools. Extract the dust.' },
  { id: 'board-ep', g: 'Tooling board', name: 'Epoxy tooling board (BE769 type)', vc: 500, fz10: 0.15, kc: 150, mc: 0.3, dvc: 150, df10: 0.2, tvc: 300, comp: true, note: 'High speeds and feeds; the filled epoxy is abrasive, so carbide or diamond-coated tools last far longer. Extract the dust; keep the board dry.' },
  { id: 'board-pu', g: 'Tooling board', name: 'PU modelling board', vc: 800, fz10: 0.2, kc: 80, mc: 0.3, dvc: 200, df10: 0.3, tvc: 400, comp: true },
  { id: 'pom', g: 'Plastic', name: 'Acetal (POM), nylon (PA)', vc: 300, fz10: 0.1, kc: 300, mc: 0.3, dvc: 100, df10: 0.15, tvc: 300, note: 'Sharp, polished single or two-flute tools; clear chips so they do not re-weld.' },
  { id: 'pmma', g: 'Plastic', name: 'Acrylic (PMMA), polycarbonate', vc: 250, fz10: 0.08, kc: 300, mc: 0.3, dvc: 80, df10: 0.12, tvc: 250, note: 'Single-flute O-flute cutters; air blast. Too slow a feed melts the edge.' },
];
const TOOLS = { carbide: { name: 'Solid carbide', k: 1 }, hss: { name: 'HSS / HSS-Co', k: 0.3 }, diamond: { name: 'Diamond-coated / PCD', k: 1.4 } };
const matSel = val => { const groups = [...new Set(MATS.map(m => m.g))]; const s = el('select', {}, ...groups.map(g => el('optgroup', { label: g }, MATS.filter(m => m.g === g).map(m => U.opt(m.id, m.name, m.id === val))))); return s; };
const toolK = (m, t) => t === 'diamond' && !m.comp && !/^al|brass|cast-al/.test(m.id) ? 0 : TOOLS[t].k;
const mmin = v => v >= 1000 ? `${fmt(v / 1000, 2)} m/min` : `${fmt(v, 0)} mm/min`;
const time = min => min < 1 ? `${fmt(min * 60, 0)} s` : min < 60 ? `${fmt(min, 1)} min` : `${fmt(min / 60, 2)} h`;

// ---------- diagrams: drawn live from each card's values (true shape unless the caption says it is magnified) ----------
const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', TOOLF = '#5d6878', WORK = '#34404f', WORKS = '#6b7a90', CUT = '#fbb315', BLUE = '#5aa0ff', GREEN = '#5fd38d', RED = '#ff6b6b', HOLE = 'var(--surface-1, #15181d)';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 6) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 8)];
// dimension line: arrows both ends, label beside (vertical) or above (horizontal)
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5),
    T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s })];
}
// arc arrow around (cx, cy), angles in degrees on screen (increasing = clockwise)
function arcArrow(cx, cy, r, a0, a1, c = BLUE, ry = r) {
  const P = a => [cx + r * Math.cos(a * Math.PI / 180), cy + ry * Math.sin(a * Math.PI / 180)], [x0, y0] = P(a0), [x1, y1] = P(a1), [xp, yp] = P(a1 - Math.sign(a1 - a0) * 10);
  return [sv('path', { d: `M${x0} ${y0} A${r} ${ry} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${x1} ${y1}`, fill: 'none', stroke: c, 'stroke-width': 1.6 }), head(xp, yp, x1, y1, c, 8)];
}
const mk = (W, H, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const profilePath = (pts, X, Y) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(' ');
// cusp profile left by a round tool (radius r) passing at spacing s: height above the bottom of the passes
const cusp = (x, r, s) => { const u = ((x % s) + s) % s, d = Math.min(u, s - u); return d >= r ? r : r - Math.sqrt(r * r - d * d); };

// load bars: each value against its limit; green below 80 %, amber to 100 %, red over, with the figures written beside
function meters(rows) {
  const W = 600, rh = 30, Tp = 40, H = Tp + rows.length * rh, L = 150, bw = 270, full = 1.25, k = [];
  const lim = L + bw / full;
  k.push(T(lim, 34, 'limit', { s: 10.5 }), T(16, 18, 'Load against the limit', { a: 'start', c: INK, w: 600, s: 12 }));
  rows.forEach((r, i) => {
    const y = Tp + i * rh, f = r.max > 0 ? r.v / r.max : 0, c = f > 1 ? RED : f > 0.8 ? CUT : GREEN;
    k.push(T(L - 10, y + 15, r.label, { a: 'end', c: INK }),
      sv('rect', { x: L, y: y + 4, width: bw, height: 14, rx: 4, fill: 'var(--surface-2, #1d2128)', stroke: '#2a2e35' }),
      sv('rect', { x: L, y: y + 4, width: Math.max(3, Math.min(f, full) / full * bw), height: 14, rx: 4, fill: c }),
      ln(lim, y + 1, lim, y + 21, { c: INK, d: '3 2' }),
      T(L + bw + 12, y + 15, `${f > 1 ? '⚠ ' : f > 0.8 ? '! ' : '✓ '}${fmt(f * 100, 0)}%  ${r.text}`, { a: 'start', c: INK }));
  });
  return mk(W, H, 'Load against the limits', k);
}

// milling: top view (engagement, chip, feed) and front view (depth and width of cut)
const MO = window.CMS.mo;
let cid = 0;
function millSvg({ D, z, ae, ap, n, vf, phi, hm, fz }) {
  const k = [], cx = 150, cy = 150, r = 52, s = r / (D / 2), aeP = Math.min(ae, D) * s;
  const te = -90 + phi * 180 / Math.PI, ex = cx + r * Math.cos(te * Math.PI / 180), ey = cy + r * Math.sin(te * Math.PI / 180), edge = cy - r + aeP;
  k.push(title(16, 18, 'Top view: climb milling'));
  // workpiece: cut back to the tool path behind, full width ahead
  k.push(sv('path', { d: `M14 44 L14 ${cy - r} L${cx} ${cy - r} A${r} ${r} 0 0 1 ${ex} ${ey} L292 ${edge} L292 44 Z`, fill: WORK, stroke: WORKS }));
  if (ae >= D * 0.999) k.push(sv('rect', { x: 14, y: cy + r, width: 278, height: 228 - cy - r, fill: WORK, stroke: WORKS }));
  k.push(T(60, 62, 'workpiece', { s: 11 }));
  // tool and flutes
  k.push(sv('circle', { cx, cy, r, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.5 }));
  // flute edges at the rim (clear of the φ label) turn clockwise (climb); chips fly off where each tooth leaves the cut
  const fl = []; for (let i = 0; i < z; i++) { const a = (i * 360 / z - 60) * Math.PI / 180; fl.push(ln(cx + 0.86 * r * Math.cos(a), cy + 0.86 * r * Math.sin(a), cx + r * Math.cos(a), cy + r * Math.sin(a), { c: STEEL, w: 2.6 })); }
  k.push(MO.spin(sv('g', {}, ...fl), cx, cy, MO.lim(z * 0.5, 1.2, 3), 1));
  { const ta = te * Math.PI / 180, tx = -Math.sin(ta), ty = Math.cos(ta); k.push(...MO.dots(`M${ex} ${ey} q${(tx * 22 + Math.cos(ta) * 6).toFixed(1)} ${(ty * 22 + Math.sin(ta) * 6).toFixed(1)} ${(tx * 30 + Math.cos(ta) * 22).toFixed(1)} ${(ty * 30 + Math.sin(ta) * 22).toFixed(1)}`, { n: 3, dur: 0.9, r: 2, c: CUT, op: 0.95, fade: '1;1;0' })); }
  // engaged arc and angle
  k.push(sv('path', { d: `M${cx} ${cy - r} A${r} ${r} 0 0 1 ${ex} ${ey}`, fill: 'none', stroke: CUT, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    ln(cx, cy, cx, cy - r, { c: CUT, d: '3 3' }), ln(cx, cy, ex, ey, { c: CUT, d: '3 3' }),
    sv('path', { d: `M${cx} ${cy - 20} A20 20 0 0 1 ${cx + 20 * Math.cos(te * Math.PI / 180)} ${cy + 20 * Math.sin(te * Math.PI / 180)}`, fill: 'none', stroke: CUT, 'stroke-width': 1.5 }),
    T(cx - 6, cy - 8, `φ ${fmt(phi * 180 / Math.PI, 0)}°`, { a: 'end', c: CUT, w: 600 }));
  k.push(dimL(cx - r, cy + 8, cx + r, cy + 8, `Ø${fmt(D, 1)}`, { ly: cy + 24, tc: '#e8ecf2' }));
  // ae
  k.push(ln(250, cy - r, 292, cy - r, { d: '2 3' }), dimL(262, cy - r, 262, edge, `ae ${fmt(ae, 2)}`, { lx: 258, a: 'end' }));
  // rotation and feed
  k.push(arcArrow(cx, cy, r + 10, 120, 200), T(cx - r - 14, cy + 44, `${fmt(n, 0)} rpm`, { a: 'end', c: BLUE }));
  k.push(arrow(cx - 40, 232, cx + 70, 232, GREEN, 2), T(cx + 78, 236, `vf ${fmt(vf, 0)} mm/min`, { a: 'start', c: GREEN }));
  k.push(T(cx + r + 12, cy + 2, 'mean chip', { a: 'start', c: CUT, s: 11 }), T(cx + r + 12, cy + 17, `${fmt(hm * 1000, 0)} µm`, { a: 'start', c: CUT, w: 600 }));
  k.push(ii(cx + 30, cy + 30, 'endmill'), ii(cx + r * 0.7, cy - r - 22, 'engage'), ii(276, cy - r - 14, 'ae'), ii(cx + r + 22, cy + 34, 'chipthin'), ii(cx - 52, 232, 'vfeed'), ii(cx - r - 24, cy - 18, 'climb'));
  // front view
  const xs = 452, rs = 26, ks = rs / (D / 2), top = 120, apP = Math.min(ap * ks, 100), aeS = Math.min(ae, D) * ks, wall = xs + rs - aeS;
  k.push(title(320, 18, 'Front view: depth × width'));
  k.push(sv('rect', { x: xs - 34, y: 30, width: 68, height: 26, rx: 4, fill: '#465161', stroke: STEEL }), T(xs - 40, 48, 'holder', { a: 'end', s: 11 }), ii(xs - 98, 44, 'holder'),
    sv('rect', { x: xs - rs, y: 56, width: 2 * rs, height: top + apP - 56, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.5 }));
  { const id = 'cnccl' + (++cid), hl = []; for (let y = 58; y < top + apP + 6; y += 12) hl.push(ln(xs - rs, y + 8, xs + rs, y, { c: STEEL, w: 1.5 }));
    const g = sv('g', {}, ...hl); if (!MO.still()) g.append(sv('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;0 -12', dur: '0.6s', repeatCount: 'indefinite' }));
    k.push(sv('defs', {}, sv('clipPath', { id }, sv('rect', { x: xs - rs, y: 56, width: 2 * rs, height: top + apP - 56 }))), sv('g', { 'clip-path': `url(#${id})` }, g)); }
  k.push(sv('path', { d: `M330 ${top + apP} L${wall} ${top + apP} L${wall} ${top} L592 ${top} L592 236 L330 236 Z`, fill: WORK, stroke: WORKS }),
    ln(330, top, wall, top, { c: WORKS, d: '4 4' }),
    sv('rect', { x: wall, y: top, width: aeS, height: apP, fill: CUT, 'fill-opacity': 0.55, stroke: CUT }));
  k.push(dimL(xs - rs - 16, top, xs - rs - 16, top + apP, `ap ${fmt(ap, 2)}`, { lx: xs - rs - 22, a: 'end' }),
    dimL(wall, top - 10, xs + rs, top - 10, `ae ${fmt(ae, 2)}`, { lx: xs + rs + 6, ly: top - 6, a: 'start' }),
    T(520, 222, `ap = ${fmt(ap / D, 2)} × D`, { c: ap > 3 * D ? RED : DIM }), T(588, 200, 'amber: removed per pass', { a: 'end', s: 10.5 }));
  k.push(ii(xs - rs - 30, top + apP + 18, 'apdepth'));
  return mk(600, 246, 'Milling: tool engagement, chip and depth of cut', k);
}

// ball-nose: effective diameter at depth (true shape) and the scallops between passes (magnified)
function ballSvg({ D, ap, Deff, step, h }) {
  const k = [], cx = 150, R = 66, kk = R / (D / 2), bottom = 196, cy = bottom - R, apP = Math.min(ap, D / 2) * kk, ys = bottom - apP, half = Math.sqrt(Math.max(0, R * R - (R - apP) ** 2));
  k.push(title(16, 18, 'Cutting at depth (true shape)'));
  k.push(sv('rect', { x: 20, y: ys, width: 260, height: 232 - ys, fill: WORK, stroke: WORKS }), T(40, 226, 'workpiece', { a: 'start', s: 11 }));
  k.push(sv('path', { d: `M${cx - R} 40 L${cx - R} ${cy} A${R} ${R} 0 0 0 ${cx + R} ${cy} L${cx + R} 40 Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.5 }),
    ln(cx, 34, cx, bottom + 8, { c: STEEL, d: '6 4' }));
  k.push(dimL(cx - R, 52, cx + R, 52, `ball Ø${fmt(D, 1)}`, { ly: 47, tc: '#e8ecf2' }));
  k.push(ln(cx - half, ys, cx + half, ys, { c: CUT, w: 4 }), T(cx, ys - 8, `Deff ${fmt(Deff, 2)}`, { c: CUT, w: 600 }));
  k.push(ln(cx + R, ys, cx + R + 30, ys, { d: '2 3' }), ln(cx, bottom, cx + R + 30, bottom, { d: '2 3' }), dimL(cx + R + 24, ys, cx + R + 24, bottom, `ap ${fmt(ap, 2)}`, { lx: cx + R + 30, ly: Math.min(ys, bottom - 10) - 4 }));
  // the ball turning: streaks sweep across the shank and the ball
  for (const yy of [64, 88, 140, 160]) { const hw = yy <= cy ? R - 4 : Math.sqrt(Math.max(0, R * R - (yy - cy) ** 2)) - 4; if (hw > 6) k.push(...MO.dash(`M${cx - hw} ${yy} L${cx + hw} ${yy}`, { speed: 40, w: 1.2, op: 0.3, c: '#e6edf6', da: '2 14' })); }
  k.push(T(cx, 120, 'speed is zero at the centre', { s: 10.5, c: '#d4dbe5' }));
  k.push(ii(cx + 48, ys - 12, 'deff'), ii(cx - R + 14, 80, 'ballnose'));
  // scallops
  const x0 = 318, x1 = 548, base = 176, passes = 5, kx = (x1 - x0) / (passes - 1) / step, peakP = 44, ky = h > 0 ? peakP / h : 1;
  k.push(title(306, 18, `Scallops (height ×${fmt(ky / kx, 0)})`));
  const pts = []; for (let i = 0; i <= 160; i++) { const x = i / 160 * (passes - 1) * step; pts.push([x, cusp(x, D / 2, step)]); }
  const X = x => x0 + x * kx, Y = zz => base - zz * ky;
  k.push(sv('path', { d: `${profilePath(pts, X, Y)} L${x1} 230 L${x0} 230 Z`, fill: WORK, stroke: WORKS }), sv('path', { d: profilePath(pts, X, Y), fill: 'none', stroke: CUT, 'stroke-width': 2 }));
  for (let i = 0; i < passes; i++) k.push(arrow(X(i * step), 58, X(i * step), 76, BLUE, 1.4), T(X(i * step), 52, `${i + 1}`, { c: BLUE, s: 10.5 }));
  k.push(T(x0 - 8, 52, 'pass', { a: 'end', c: BLUE, s: 10.5 }));
  // the cutter steps over pass by pass, leaving a cusp between each
  if (!MO.still()) { const mk1 = sv('circle', { cx: X(0), cy: 82, r: 4.5, fill: BLUE, stroke: '#0d0f12' }); mk1.append(sv('animate', { attributeName: 'cx', values: Array.from({ length: passes }, (_, i) => X(i * step).toFixed(1)).join(';'), dur: `${passes * 0.7}s`, calcMode: 'discrete', repeatCount: 'indefinite' })); k.push(mk1); }
  k.push(dimL(X(step), 96, X(2 * step), 96, `stepover ${fmt(step, 3)}`), ln(X(step), 82, X(step), base, { d: '2 3' }), ln(X(2 * step), 82, X(2 * step), base, { d: '2 3' }));
  const xc = X(3.5 * step);
  k.push(ln(xc, base - peakP, 580, base - peakP, { d: '2 3' }), ln(x1, base, 580, base, { d: '2 3' }), dimL(572, base - peakP, 572, base, `h ${fmt(h * 1000, 1)} µm`, { lx: 596, ly: base - peakP - 8, a: 'end' }));
  k.push(ii(X(1.5 * step), 118, 'stepover'), ii(572, base + 18, 'scallop'));
  return mk(600, 240, 'Ball-nose: effective diameter and scallop height', k);
}

// drilling: section through the hole, pecks, thrust and torque; depth-to-diameter guide
function drillSvg({ D, depth, Mc, Ff, n, f, vf }) {
  const k = [], cx = 150, w = 34, top = 64, ratio = depth / D, dP = Math.min(ratio * w, 140), capped = ratio * w > 140, tip = 0.3 * w;
  k.push(title(16, 18, 'Section through the hole'));
  k.push(sv('rect', { x: 26, y: top, width: 254, height: 172, fill: WORK, stroke: WORKS }));
  k.push(sv('path', { d: `M${cx - w / 2} ${top} L${cx - w / 2} ${top + dP} L${cx} ${top + dP + tip} L${cx + w / 2} ${top + dP} L${cx + w / 2} ${top} Z`, fill: HOLE }));
  // drill at the bottom of the hole
  k.push(sv('path', { d: `M${cx - w / 2 + 1} 26 L${cx - w / 2 + 1} ${top + dP} L${cx} ${top + dP + tip - 1} L${cx + w / 2 - 1} ${top + dP} L${cx + w / 2 - 1} 26 Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.5 }));
  // flutes scroll upward as the drill turns (clipped to the drill body); chips climb out of the hole
  { const id = 'cnccl' + (++cid), body = `M${cx - w / 2 + 1} 26 L${cx - w / 2 + 1} ${top + dP} L${cx} ${top + dP + tip - 1} L${cx + w / 2 - 1} ${top + dP} L${cx + w / 2 - 1} 26 Z`, hl = [];
    for (let y = 30; y < top + dP + 14; y += 14) hl.push(ln(cx - w / 2 + 1, y + 10, cx + w / 2 - 1, y, { c: STEEL, w: 1.5 }));
    const g = sv('g', {}, ...hl); if (!MO.still()) g.append(sv('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;0 -14', dur: `${MO.lim(60 / Math.max(1, n) * 30, 0.4, 1.6).toFixed(2)}s`, repeatCount: 'indefinite' }));
    k.push(sv('defs', {}, sv('clipPath', { id }, sv('path', { d: body }))), sv('g', { 'clip-path': `url(#${id})` }, sv('rect', { x: cx - w / 2 + 1, y: 26, width: w - 2, height: 4, fill: 'none' }), g));
    k.push(...MO.dots(`M${cx + w / 2 - 4} ${top + dP} L${cx + w / 2 - 4} ${top + 2} q6 -10 18 -14`, { n: 3, dur: 1.6, r: 1.8, c: CUT, op: 0.9, fade: '0;1;1;0' })); }
  if (capped) k.push(sv('path', { d: `M18 ${top + 70} l10 -6 l-6 12 l10 -6`, fill: 'none', stroke: INK }), T(40, top + 92, 'depth not to scale', { a: 'start', s: 10 }));
  // point angle
  k.push(ln(cx - w / 2, top + dP, cx - w / 2 - 22, top + dP + tip + 14, { d: '2 3' }), T(cx - w / 2 - 26, top + dP + tip + 16, '118°', { a: 'end', c: INK }));
  // pecks
  if (ratio > 3) { const pk = ratio > 5 ? 1 : 1.5, step = pk * w * Math.min(1, 140 / (ratio * w)); let i = 1;
    for (let y = top + step; y < top + dP - 4 && i <= 9; y += step, i++) k.push(ln(cx + w / 2, y, cx + w / 2 + 14, y, { c: CUT, w: 1.5 }), T(cx + w / 2 + 18, y + 4, `peck ${i}`, { a: 'start', c: CUT, s: 10 }));
    k.push(ii(cx + w / 2 + 70, top + step, 'peck')); }
  k.push(dimL(cx - w / 2 - 34, top, cx - w / 2 - 34, top + dP, `${fmt(depth, 1)}`, { lx: cx - w / 2 - 40, a: 'end' }), T(cx - w / 2 - 40, top + dP / 2 + 18, `${fmt(ratio, 1)} × D`, { a: 'end', c: ratio > 5 ? RED : ratio > 3 ? CUT : DIM, s: 10.5 }));
  k.push(dimL(cx - w / 2, top - 8, cx + w / 2, top - 8, `Ø${fmt(D, 2)}`, { lx: cx + w / 2 + 8, ly: top - 4, a: 'start' }));
  // thrust and torque
  k.push(arrow(cx - w / 2 - 22, 22, cx - w / 2 - 22, 50, GREEN, 2), T(cx - w / 2 - 30, 32, `thrust ${fmt(Ff, 0)} N`, { a: 'end', c: GREEN }), T(cx - w / 2 - 30, 46, `f ${fmt(f, 3)} mm/rev`, { a: 'end', s: 10.5 }));
  k.push(arcArrow(cx, 36, 30, 160, 20, BLUE, 9), T(cx + 36, 30, `${fmt(Mc, 2)} N·m`, { a: 'start', c: BLUE }), T(cx + 36, 44, `${fmt(n, 0)} rpm`, { a: 'start', s: 10.5 }));
  k.push(ii(cx - w / 2 - 22, 62, 'thrust'), ii(cx + 104, 30, 'drilltorque'), ii(cx - w / 2 - 70, top + dP + tip + 12, 'pointangle'));
  // depth guide
  const gx = 320, gw = 260, gy = 76, sc = v => gx + Math.min(v, 10) / 10 * gw;
  k.push(title(320, 18, 'Depth guide (× D)'));
  [[0, 3, GREEN, 'standard drill'], [3, 5, CUT, 'peck'], [5, 10, RED, 'through-coolant']].forEach(([a, b, c, t]) => k.push(sv('rect', { x: sc(a), y: gy, width: sc(b) - sc(a) - 2, height: 16, rx: 3, fill: c, 'fill-opacity': 0.35, stroke: c }), T((sc(a) + sc(b)) / 2, gy + 34, t, { s: 10.5, c: INK })));
  for (const v of [0, 3, 5, 10]) k.push(T(sc(v), gy - 6, v === 10 ? '10+' : `${v}`, { s: 10.5 }));
  k.push(sv('polygon', { points: `${sc(ratio)},${gy + 18} ${sc(ratio) - 6},${gy + 28} ${sc(ratio) + 6},${gy + 28}`, fill: INK }), ln(sc(ratio), gy - 2, sc(ratio), gy + 18, { c: INK, w: 2 }));
  k.push(T(gx, 150, `This hole: ${fmt(ratio, 1)} × D`, { a: 'start', c: INK, w: 600 }), T(gx, 170, `Feed rate ${fmt(vf, 0)} mm/min`, { a: 'start' }), T(gx, 188, `Chip load ${fmt(f / 2, 3)} mm per lip (2 lips)`, { a: 'start' }));
  return mk(600, 244, 'Drilling: hole section, peck steps, thrust and torque', k);
}

// turning: side view (chuck, part, insert, feed) and surface profile left by the nose radius (magnified)
function turnSvg({ D, ap, f, r, n, Rt, Ra }) {
  const k = [], cy = 142, Rw = 56, apP = Math.max(3, Math.min(ap / (D / 2) * Rw, Rw * 0.6)), xi = 196, yN = cy - Rw + apP;
  k.push(title(16, 18, 'Side view: turning towards the chuck'));
  k.push(sv('rect', { x: 14, y: cy - 70, width: 36, height: 140, rx: 4, fill: '#465161', stroke: STEEL }), sv('rect', { x: 50, y: cy - Rw - 12, width: 18, height: 22, fill: '#56657c', stroke: STEEL }), sv('rect', { x: 50, y: cy + Rw - 10, width: 18, height: 22, fill: '#56657c', stroke: STEEL }), T(32, cy + 86, 'chuck', { s: 11 }));
  k.push(sv('rect', { x: 50, y: cy - Rw, width: xi - 50, height: 2 * Rw, fill: WORK, stroke: WORKS }), sv('rect', { x: xi, y: cy - Rw + apP, width: 280 - xi, height: 2 * (Rw - apP), fill: WORK, stroke: WORKS }),
    sv('rect', { x: xi, y: cy - Rw, width: 280 - xi, height: apP, fill: CUT, 'fill-opacity': 0.18, stroke: CUT, 'stroke-dasharray': '3 3' }), ln(40, cy, 292, cy, { c: STEEL, d: '8 4 2 4' }));
  // insert and holder
  k.push(sv('polygon', { points: `${xi},${yN} ${xi + 10},${yN - 30} ${xi + 40},${yN - 30} ${xi + 30},${yN}`, fill: '#c9a227', stroke: '#fde08a' }), sv('rect', { x: xi + 16, y: yN - 62, width: 30, height: 32, fill: '#465161', stroke: STEEL }));
  // the part turns (surface marks run past) and a chip curls away from the insert
  for (const x of [80, 120, 160]) k.push(...MO.dash(`M${x} ${cy - Rw + 2} V${cy + Rw - 2}`, { speed: 40, w: 1.2, op: 0.35, c: '#e8ecf2', da: '2 7' }));
  for (const x of [222, 256]) k.push(...MO.dash(`M${x} ${cy - Rw + apP + 2} V${cy + Rw - apP - 2}`, { speed: 40 * (Rw - apP) / Rw, w: 1.2, op: 0.35, c: '#e8ecf2', da: '2 7' }));
  k.push(...MO.dots(`M${xi + 2} ${yN - 2} q-6 -16 -20 -22 q-12 -4 -14 6`, { n: 3, dur: 1.2, r: 2, c: CUT, op: 0.95, fade: '1;1;0' }));
  k.push(arrow(xi + 20, cy + Rw + 20, xi - 40, cy + Rw + 20, GREEN, 2), T(xi - 46, cy + Rw + 24, `feed f ${fmt(f, 2)} mm/rev`, { a: 'end', c: GREEN }));
  k.push(arcArrow(286, cy, 14, -70, 70, BLUE, Rw - 6), T(296, cy + Rw + 38, `${fmt(n, 0)} rpm`, { a: 'end', c: BLUE }));
  k.push(dimL(96, cy - Rw, 96, cy + Rw, `Ø${fmt(D, 1)}`, { tc: '#e8ecf2' }), dimL(246, cy - Rw + apP, 246, cy + Rw - apP, `Ø${fmt(D - 2 * ap, 1)}`, { tc: '#e8ecf2' }));
  k.push(T(xi + 48, yN - 6, `ap ${fmt(ap, 2)}`, { a: 'start', c: CUT }));
  k.push(ii(32, cy - 84, 'chuck'), ii(xi + 52, yN - 46, 'insert'), ii(xi + 60, yN + 12, 'tdepth'));
  // surface profile
  const x0 = 318, x1 = 548, base = 182, cuts = 5, kx = (x1 - x0) / (cuts - 1) / f, RtM = Rt / 1000, peakP = 46, ky = RtM > 0 ? peakP / RtM : 1;
  k.push(title(306, 18, `Surface finish (height ×${fmt(ky / kx, 0)})`));
  const pts = []; for (let i = 0; i <= 160; i++) { const x = i / 160 * (cuts - 1) * f; pts.push([x, cusp(x, r, f)]); }
  const X = x => x0 + x * kx, Y = zz => base - zz * ky, mean = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  k.push(sv('path', { d: `${profilePath(pts, X, Y)} L${x1} 232 L${x0} 232 Z`, fill: WORK, stroke: WORKS }), sv('path', { d: profilePath(pts, X, Y), fill: 'none', stroke: CUT, 'stroke-width': 2 }));
  k.push(ln(x0, Y(mean), x1, Y(mean), { c: BLUE, d: '5 4', w: 1.2 }), T(x0 + 22, base + 30, `dashed: mean line · Ra ${fmt(Ra, 2)} µm`, { a: 'start', c: '#9cc6ff', s: 10.5 }));
  k.push(T(x0 + 22, base + 46, `each arc: the nose radius r ${r} mm`, { a: 'start', c: '#fde08a', s: 10.5 }));
  k.push(dimL(X(f), 92, X(2 * f), 92, `feed ${fmt(f, 2)}`), ln(X(f), 80, X(f), base, { d: '2 3' }), ln(X(2 * f), 80, X(2 * f), base, { d: '2 3' }));
  const xr = X(3.5 * f);
  k.push(ln(xr, base - peakP, 580, base - peakP, { d: '2 3' }), ln(x1, base, 580, base, { d: '2 3' }), dimL(572, base - peakP, 572, base, `Rt ${fmt(Rt, 1)} µm`, { lx: 596, ly: base - peakP - 8, a: 'end' }));
  k.push(ii(x0 + 10, base + 42, 'noser'), ii(572, base + 18, 'rtpeak'), ii(x0 + 10, base + 26, 'ramean'));
  return mk(600, 252, 'Turning: side view and surface finish profile', k);
}

// tapping: section through the internal thread (true shape of the ISO profile) with the tap drill
function tapSvg({ d, P, drill, kind }) {
  const k = [], kx = 74 / P, yM = 70, x0 = 34, x1 = 470, D1 = d - 1.0825 * P, yMin = yM + (d - D1) / 2 * kx, yD = yM + (d - drill) / 2 * kx;
  k.push(title(16, 18, `Section through the tapped hole: M${fmt(d, 0)} × ${fmt(P, 2)}`));
  const pts = []; for (let x = 0; x <= (x1 - x0) / kx + 1e-9; x += P / 200) { const u = ((x % P) + P) % P;
    // ISO basic profile (internal): flat P/4 at the minor, flank, flat P/8 at the major, flank
    const yy = u < P / 4 ? yMin : u < P / 4 + 0.3125 * P ? yMin - (u - P / 4) / (0.3125 * P) * (yMin - yM) : u < 3 * P / 8 + 0.3125 * P ? yM : yM + (u - 3 * P / 8 - 0.3125 * P) / (0.3125 * P) * (yMin - yM);
    pts.push([x0 + x * kx, Math.min(yy, yD)]); }
  k.push(sv('path', { d: `M${x0} 34 ${pts.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')} L${x1} 34 Z`, fill: WORK, stroke: WORKS }), T(x0 + 8, 50, 'nut / part material', { a: 'start', s: 11 }));
  const prof = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  // the tap's cutting edges follow the helix: marks run along the thread form, one pitch per turn
  k.push(sv('path', { d: prof, fill: 'none', stroke: CUT, 'stroke-width': 1.8 }), ...MO.dash(prof, { speed: 60, w: 2.4, op: 0.75, c: '#fff1c2', da: '6 40' }));
  const line = (y, c, t, ty, dash) => [ln(x0, y, x1 + 14, y, { c, d: dash }), T(x1 + 18, ty ?? y + 4, t, { a: 'start', c })];
  const lo = Math.max(yMin, yD), hi = Math.min(yMin, yD);
  k.push(line(yM, INK, `major Ø ${fmt(d, 3)}`, yM - 2, '2 3'), line(yMin, BLUE, `minor Ø ${fmt(D1, 3)}`, yMin === lo ? lo + 16 : hi - 6, '5 3'), line(yD, CUT, `tap drill Ø ${fmt(drill, 2)}`, yD === lo && yD !== yMin ? lo + 16 : hi - 6, '6 3'));
  // pitch and angle
  const c0 = x0 + 3 * P / 8 * kx + 0.3125 * P * kx + 0.3125 * P * kx + P * kx * 0;
  k.push(dimL(c0 + P / 8 * kx, yMin + 34, c0 + P / 8 * kx + P * kx, yMin + 34, `pitch ${fmt(P, 2)}`, { ly: yMin + 50 }));
  k.push(ln(c0 + P / 8 * kx, yMin + 8, c0 + P / 8 * kx, yMin + 38, { d: '2 3' }), ln(c0 + P / 8 * kx + P * kx, yMin + 8, c0 + P / 8 * kx + P * kx, yMin + 38, { d: '2 3' }));
  const pct = 76.98 * (d - drill) / P;
  k.push(T(x0 + 2.5 * P * kx, yM - 10, '60°', { c: INK }), T(x0, 196, `Thread engagement ≈ ${fmt(Math.min(pct, 100), 0)}%`, { a: 'start', c: INK, w: 600 }),
    T(x0 + 210, 196, kind === 'form' ? 'forming tap: metal flows into the crest' : 'cutting tap: the drill sets the crest', { a: 'start', s: 10.5 }), T(x0, 214, '↓ towards the thread axis (the bolt goes here)', { a: 'start', s: 10.5 }));
  k.push(ii(x1 + 4, yM - 16, 'tmajor'), ii(x1 - 6, lo + 22, 'tminor'), ii(x0 + 4.4 * P * kx, yD + 14, 'tdrill'), ii(c0 + P / 8 * kx + P * kx + 16, yMin + 30, 'tpitch'));
  return mk(600, 226, 'Tapping: thread profile, tap drill and pitch', k);
}

// job time split (stacked bar, direct labels) for the cost card
function costSvg(parts) {
  const W = 600, L = 16, bw = 568, tot = parts.reduce((a, p) => a + p.v, 0) || 1, k = [title(16, 18, 'Where the batch time goes')];
  const COL = ['#5aa0ff', '#5fd38d', '#fbb315', '#c58cff', '#ff8a65'];
  let x = L; parts.forEach((p, i) => { const w = p.v / tot * bw; if (w > 0.5) k.push(sv('rect', { x, y: 40, width: Math.max(1, w - 2), height: 26, rx: 4, fill: COL[i] })); if (w > 44) k.push(T(x + w / 2 - 1, 57, `${fmt(p.v / tot * 100, 0)}%`, { c: '#0d0f12', w: 700, s: 11 })); x += w; });
  parts.forEach((p, i) => { const cx = L + (i % 3) * 196, cy = 90 + Math.floor(i / 3) * 20; k.push(sv('rect', { x: cx, y: cy - 9, width: 10, height: 10, rx: 2, fill: COL[i] }), T(cx + 16, cy, `${p.label} ${time(p.v)}`, { a: 'start', c: INK })); });
  return mk(W, 120, 'Batch time split', k);
}

// ---------- reference: milling cutters and operations ----------
function cutterIcon(kind, cx, top) {
  const w = 30, k = [], body = (y0, y1) => sv('rect', { x: cx - w / 2, y: y0, width: w, height: y1 - y0, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), helix = (y0, y1, step = 12, dir = 1) => { const o = []; for (let y = y0 + 2; y < y1 - 4; y += step) o.push(ln(cx - w / 2, dir > 0 ? y + 8 : y, cx + w / 2, dir > 0 ? y : y + 8, { c: STEEL, w: 1.4 })); return o; };
  const shank = (h = 40) => sv('rect', { x: cx - w / 2 + 2, y: top, width: w - 4, height: h, fill: '#7d8898', stroke: STEEL });
  const y0 = top + 40, y1 = top + 100;
  switch (kind) {
    case 'flat': k.push(shank(), body(y0, y1), helix(y0, y1)); break;
    case 'ball': k.push(shank(), sv('path', { d: `M${cx - w / 2} ${y0} L${cx - w / 2} ${y1 - w / 2} A${w / 2} ${w / 2} 0 0 0 ${cx + w / 2} ${y1 - w / 2} L${cx + w / 2} ${y0} Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), helix(y0, y1 - 10)); break;
    case 'bull': k.push(shank(), sv('path', { d: `M${cx - w / 2} ${y0} L${cx - w / 2} ${y1 - 6} Q${cx - w / 2} ${y1} ${cx - w / 2 + 6} ${y1} L${cx + w / 2 - 6} ${y1} Q${cx + w / 2} ${y1} ${cx + w / 2} ${y1 - 6} L${cx + w / 2} ${y0} Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), helix(y0, y1)); break;
    case 'chamfer': k.push(shank(50), sv('path', { d: `M${cx - w / 2} ${y0 + 10} L${cx - w / 2} ${y0 + 22} L${cx} ${y0 + 22 + w / 2} L${cx + w / 2} ${y0 + 22} L${cx + w / 2} ${y0 + 10} Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), T(cx + w / 2 + 4, y0 + 40, '90°', { a: 'start', s: 10 })); break;
    case 'face': k.push(shank(36), sv('rect', { x: cx - 50, y: y0 - 4, width: 100, height: 40, rx: 3, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), ...[-40, -16, 8, 32].map(x => sv('rect', { x: cx + x, y: y0 + 28, width: 10, height: 10, fill: '#c9a227', stroke: '#fde08a' }))); break;
    case 'rough': { k.push(shank()); let d = `M${cx - w / 2} ${y0}`; for (let y = y0; y < y1; y += 8) d += ` l-3 4 l3 4`; d += ` L${cx + w / 2} ${y1}`; for (let y = y1; y > y0; y -= 8) d += ` l3 -4 l-3 -4`; k.push(sv('path', { d: d + ' Z', fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), helix(y0, y1)); break; }
    case 'drill': k.push(shank(), sv('path', { d: `M${cx - w / 2 + 3} ${y0} L${cx - w / 2 + 3} ${y1 - 8} L${cx} ${y1 + 2} L${cx + w / 2 - 3} ${y1 - 8} L${cx + w / 2 - 3} ${y0} Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), helix(y0, y1 - 8, 16)); break;
    case 'spot': k.push(shank(56), sv('path', { d: `M${cx - w / 2} ${y0 + 16} L${cx - w / 2} ${y0 + 34} L${cx} ${y0 + 34 + w / 2} L${cx + w / 2} ${y0 + 34} L${cx + w / 2} ${y0 + 16} Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 })); break;
    case 'tap': { k.push(shank()); let d = `M${cx - w / 2 + 2} ${y0}`; for (let y = y0; y < y1 - 16; y += 7) d += ` l-4 3.5 l4 3.5`; d += ` L${cx - 8} ${y1} L${cx + 8} ${y1} L${cx + w / 2 - 2} ${y1 - 16}`; for (let y = y1 - 16; y > y0; y -= 7) d += ` l4 -3.5 l-4 -3.5`; k.push(sv('path', { d: d + ' Z', fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), ln(cx, y0 + 4, cx, y1 - 4, { c: STEEL, w: 3 })); break; }
    case 'thread': { k.push(shank(54), sv('rect', { x: cx - 6, y: y0 + 14, width: 12, height: 26, fill: '#7d8898', stroke: STEEL })); let d = `M${cx - 6} ${y0 + 40}`; for (let i = 0; i < 3; i++) d += ` l-9 5 l9 5`; d += ` L${cx + 6} ${y0 + 70}`; for (let i = 0; i < 3; i++) d += ` l9 -5 l-9 -5`; k.push(sv('path', { d: d + ' Z', fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 })); break; }
    case 'ream': k.push(shank(), sv('path', { d: `M${cx - w / 2 + 4} ${y0} L${cx - w / 2 + 4} ${y1 - 4} L${cx - w / 2 + 8} ${y1} L${cx + w / 2 - 8} ${y1} L${cx + w / 2 - 4} ${y1 - 4} L${cx + w / 2 - 4} ${y0} Z`, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), ...[-6, 0, 6].map(x => ln(cx + x, y0 + 2, cx + x, y1 - 4, { c: STEEL, w: 1.4 }))); break;
    case 'comp': k.push(shank(), body(y0, y1), helix(y0, y0 + 26, 10, -1), helix(y0 + 22, y1, 10, 1), ln(cx - w / 2, y0 + 24, cx + w / 2, y0 + 24, { c: CUT, d: '3 2' })); break;
  }
  return k;
}
const CUTTERS = [['flat', 'Flat end mill', 'cflat'], ['ball', 'Ball-nose', 'cball'], ['bull', 'Corner radius', 'cbull'], ['rough', 'Roughing', 'crough'], ['face', 'Face mill', 'cface'], ['chamfer', 'Chamfer mill', 'cchamfer'],
  ['comp', 'Compression', 'ccomp'], ['spot', 'Spot drill', 'cspot'], ['drill', 'Twist drill', 'cdrill'], ['ream', 'Reamer', 'cream'], ['tap', 'Tap', 'ctap'], ['thread', 'Thread mill', 'cthread']];
function cuttersSvg() {
  const k = [], cw = 100, ch = 160;
  CUTTERS.forEach(([kind, name, key], i) => { const cx = (i % 6) * cw + cw / 2, top = 40 + Math.floor(i / 6) * ch;
    k.push(cutterIcon(kind, cx, top), T(cx, top + 126, name, { c: INK, s: 11 }), ii(cx + 30, top + 6, key)); });
  return mk(600, 2 * ch + 30, 'Milling cutters and hole-making tools', k);
}
function opsSvg() {
  const k = [], cw = 200, ch = 168, tool = (x, y, w, h) => sv('rect', { x, y, width: w, height: h, rx: 2, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.4 }), wk = d => sv('path', { d, fill: WORK, stroke: WORKS });
  const cell = (i, name, sub, key, draw) => { const ox = (i % 3) * cw, oy = 30 + Math.floor(i / 3) * ch; k.push(sv('g', { transform: `translate(${ox} ${oy})` }, ...[draw()].flat(9).filter(Boolean), T(100, 142, name, { c: INK, s: 12, w: 600 }), T(100, 158, sub, { s: 10.5 }), ii(182, 18, key))); };
  cell(0, 'Face milling', 'large Ø, light ap, flat top face', 'opface', () => [wk('M20 92 L180 92 L180 124 L20 124 Z'), sv('rect', { x: 20, y: 86, width: 80, height: 6, fill: CUT, 'fill-opacity': 0.6 }), tool(78, 30, 44, 18), tool(60, 48, 80, 38), arrow(126, 104, 170, 104, GREEN, 1.6)]);
  cell(1, 'Slotting', 'ae = 100% D: full width, heavy chip', 'opslot', () => [wk('M20 70 L84 70 L84 120 L116 120 L116 70 L180 70 L180 128 L20 128 Z'), tool(84, 22, 32, 98), sv('rect', { x: 84, y: 70, width: 32, height: 50, fill: CUT, 'fill-opacity': 0.4 })]);
  cell(2, 'Shoulder / side milling', 'ae < 50% D, tall wall, chip thins', 'opshoulder', () => [wk('M20 112 L118 112 L118 64 L180 64 L180 128 L20 128 Z'), tool(92, 22, 32, 90), sv('rect', { x: 118, y: 64, width: 6, height: 48, fill: CUT, 'fill-opacity': 0.6 })]);
  cell(3, 'Pocketing', 'clear an area inside a boundary', 'oppocket', () => [wk('M24 22 L176 22 L176 124 L24 124 Z'), sv('rect', { x: 44, y: 40, width: 112, height: 66, fill: HOLE, stroke: WORKS }),
    sv('path', { d: 'M100 73 L112 73 L112 61 L88 61 L88 85 L124 85 L124 49 L76 49 L76 97 L136 97 L136 49', fill: 'none', stroke: CUT, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }), sv('circle', { cx: 136, cy: 49, r: 7, fill: TOOLF, stroke: STEEL })]);
  cell(4, 'Adaptive / trochoidal', 'small ae, full ap, constant load', 'optroch', () => { let d = 'M30 80'; for (let x = 30; x < 160; x += 18) d += ` a14 14 0 1 1 18 0`; return [wk('M20 40 L180 40 L180 66 L20 66 Z'), wk('M20 98 L180 98 L180 124 L20 124 Z'), sv('path', { d, fill: 'none', stroke: CUT, 'stroke-width': 1.5 }), sv('circle', { cx: 168, cy: 80, r: 12, fill: TOOLF, stroke: STEEL }), arrow(40, 30, 90, 30, GREEN, 1.6)]; });
  cell(5, 'Helical / ramp entry', 'enter the material without plunging', 'ophelix', () => { let d = 'M70 36'; for (let i = 0; i < 4; i++) d += ` q30 8 60 0 q-30 8 -60 0 m0 16`; return [wk('M20 50 L180 50 L180 128 L20 128 Z'), sv('rect', { x: 66, y: 50, width: 68, height: 60, fill: HOLE }), sv('path', { d: 'M70 40 Q100 48 130 40 Q100 52 70 56 Q100 64 130 72 Q100 80 70 88 Q100 96 130 104', fill: 'none', stroke: CUT, 'stroke-width': 1.5 }), tool(118, 14, 16, 60)]; });
  return mk(600, 2 * ch + 30, 'Milling operations', k);
}
function climbSvg() {
  const k = [], one = (ox, climb) => {
    const cx = ox + 150, cy = 120, r = 50, side = climb ? -1 : 1, edge = cy + side * (r - 30);
    const ea = climb ? -90 : 90, te = climb ? -90 + 66 : 90 - 66, ex = cx + r * Math.cos(te * Math.PI / 180), ey = cy + r * Math.sin(te * Math.PI / 180);
    k.push(title(ox + 16, 18, climb ? 'Climb (down) milling' : 'Conventional (up) milling'));
    k.push(sv('path', { d: climb ? `M${ox + 14} 40 L${ox + 14} ${cy - r} L${cx} ${cy - r} A${r} ${r} 0 0 1 ${ex} ${ey} L${ox + 286} ${edge} L${ox + 286} 40 Z` : `M${ox + 14} 200 L${ox + 14} ${cy + r} L${cx} ${cy + r} A${r} ${r} 0 0 0 ${ex} ${ey} L${ox + 286} ${edge} L${ox + 286} 200 Z`, fill: WORK, stroke: WORKS }));
    k.push(sv('circle', { cx, cy, r, fill: TOOLF, stroke: STEEL, 'stroke-width': 1.5 }), arcArrow(cx, cy, r - 14, 200, 300, BLUE), sv('path', { d: `M${cx} ${cy + side * r} A${r} ${r} 0 0 ${climb ? 1 : 0} ${ex} ${ey}`, fill: 'none', stroke: CUT, 'stroke-width': 5 }));
    // chip: thick at entry (climb) or exit (conventional)
        k.push(sv('path', { d: climb ? `M${cx} ${cy - r} Q${cx + 22} ${cy - r - 18} ${ex} ${ey} Q${cx + 16} ${cy - r - 4} ${cx} ${cy - r} Z` : `M${cx} ${cy + r} Q${cx + 22} ${cy + r + 18} ${ex} ${ey} Q${cx + 16} ${cy + r + 4} ${cx} ${cy + r} Z`, fill: CUT, 'fill-opacity': 0.8 }));
    k.push(T(ox + 150, 230, climb ? 'chip starts thick, ends thin' : 'chip starts thin (rubs), ends thick', { c: CUT, s: 11 }));
    k.push(arrow(cx - 50, 212, cx + 50, 212, GREEN, 2), T(cx + 58, 216, 'feed', { a: 'start', c: GREEN }));
    k.push(T(ox + 150, 246, climb ? 'Better finish and tool life: the CNC default' : 'For backlash machines, hard scale, castings', { s: 10.5, c: INK }));
    k.push(ii(cx - 20, cy, climb ? 'climb' : 'conv'));
  };
  one(0, true); one(300, false);
  k.push(ln(300, 30, 300, 236, { c: '#2a2e35' }));
  return mk(600, 256, 'Climb and conventional milling compared', k);
}
function toolsCard() {
  const st = state('cnc.ref', { v: 'cut' }), fig = figBox(), cap = el('p', { class: 'note' });
  const draw = () => { store.set('cnc.ref', st); fig.replaceChildren(st.v === 'cut' ? cuttersSvg() : st.v === 'ops' ? opsSvg() : climbSvg());
    cap.textContent = st.v === 'cut' ? 'Tap ⓘ on a tool for what it is for and what to check.' : st.v === 'ops' ? 'Amber shows the material removed in a pass; green arrows show the feed direction.' : 'Same tool, same clockwise spindle (M3): which side the material is on decides the chip shape.'; };
  const ch = chips(st, 'v', [['cut', 'Cutters'], ['ops', 'Operations'], ['climb', 'Climb vs conventional']], draw);
  draw();
  return card('Cutters and operations', 'what each tool and toolpath is for', ch, fig, cap);
}

// ---------- milling ----------
function millCard() {
  const st = state('cnc.mill', { mat: 'al6082', tool: 'carbide', D: 10, z: 3, vc: '', fz: '', ap: 10, ae: 3, nmax: 18000, pmax: 7.5, eff: 80, path: 1000 });
  const I = { mat: matSel(st.mat), tool: sel(st.tool, Object.entries(TOOLS).map(([k, t]) => [k, t.name])), D: num(st.D, { min: 0.1 }), z: num(st.z, { min: 1, step: 1 }), vc: num(st.vc, { min: 1, placeholder: 'recommended' }), fz: num(st.fz, { min: 0.001, placeholder: 'recommended' }),
    ap: num(st.ap, { min: 0.01 }), ae: num(st.ae, { min: 0.01 }), nmax: num(st.nmax, { min: 100 }), pmax: num(st.pmax, { min: 0.1 }), eff: num(st.eff, { min: 10, max: 100 }), path: num(st.path, { min: 0 }) };
  const out = el('div'), fig = figBox(), mtr = el('div'), ch = chartBox();
  function render() {
    const m = MATS.find(x => x.id === st.mat), k = toolK(m, st.tool);
    if (!k) { fig.replaceChildren(); mtr.replaceChildren(); out.replaceChildren(verdict(`Diamond coatings react with iron and titanium: use carbide for ${m.name}.`, 'bad')); return; }
    const D = st.D, ae = Math.min(st.ae, D), vcRec = m.vc * k, fzRec = m.fz10 * Math.min(2, Math.max(0.25, D / 10)) * (st.tool === 'hss' ? 0.8 : 1);
    const vc = +st.vc || vcRec, fzBase = +st.fz || fzRec;
    // radial chip thinning: below half the diameter the chip is thinner than fz, so raise fz to keep the chip load
    const rctf = ae < D / 2 ? 1 / Math.sqrt(1 - (1 - 2 * ae / D) ** 2) : 1, fz = st.fz ? fzBase : fzBase * Math.min(rctf, 3);
    let n = 1000 * vc / (Math.PI * D); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vcAct = Math.PI * D * n / 1000, vf = n * st.z * fz, Q = st.ap * ae * vf / 1000; // cm³/min
    const phi = Math.acos(1 - 2 * ae / D); // engagement angle (rad)
    const hmean = Math.max(0.005, (360 / (Math.PI * phi * 180 / Math.PI)) * fz * ae / D); // Sandvik: hm = 360·fz·ae / (π·D·φ°)
    const kc = m.kc * hmean ** -m.mc, P = Q * kc / (60e3 * st.eff / 100), T = P * 1000 * 60 / (2 * Math.PI * n);
    out.replaceChildren(tiles(tile('Spindle speed', fmt(n, 0), 'rpm', capped ? `capped at machine max; Vc ${fmt(vcAct, 0)} m/min` : `Vc ${fmt(vcAct, 0)} m/min`), tile('Feed rate', fmt(vf, 0), 'mm/min', `${fmt(vf / 25.4, 1)} in/min`),
      tile('Feed per tooth', fmt(fz, 3), 'mm', rctf > 1.01 && !st.fz ? `${fmt(fzBase, 3)} raised ×${fmt(Math.min(rctf, 3), 2)} for chip thinning` : `recommended ${fmt(fzRec, 3)}`), tile('Mean chip thickness', fmt(hmean * 1000, 0), 'µm'),
      tile('Removal rate', fmt(Q, 1), 'cm³/min'), tile('Cutting power', fmt(P, 2), 'kW', `kc ${fmt(kc, 0)} N/mm² at ${fmt(st.eff)}% machine efficiency`), tile('Spindle torque', fmt(T, 1), 'N·m'),
      tile('Time per path', time(st.path / vf), '', `${fmt(st.path)} mm at cutting feed`)),
      P > st.pmax ? verdict(`Needs ${fmt(P, 1)} kW: more than the ${st.pmax} kW spindle. Reduce depth or width of cut.`, 'bad') : null,
      st.ap > 3 * D ? verdict(`Depth ${st.ap} mm is over 3 × D: use a long-reach tool, reduce feed and watch for chatter.`, 'bad') : null,
      m.note ? note(m.note) : null);
    fig.replaceChildren(millSvg({ D, z: st.z, ae, ap: st.ap, n, vf, phi, hm: hmean, fz }));
    mtr.replaceChildren(el('div', { class: 'chart-wrap cnc-wrap' }, meters([{ label: 'Spindle power', v: P, max: st.pmax, text: `${fmt(P, 2)} of ${st.pmax} kW` }, { label: 'Spindle speed', v: n, max: st.nmax, text: `${fmt(n, 0)} of ${fmt(st.nmax, 0)} rpm` },
      { label: 'Depth of cut', v: st.ap, max: 3 * D, text: `${fmt(st.ap, 1)} mm of 3 × D = ${fmt(3 * D, 0)}` }])));
    // power and removal rate as the radial width changes, everything else as set
    const pAt = a => { const r = a < D / 2 ? 1 / Math.sqrt(1 - (1 - 2 * a / D) ** 2) : 1, f = st.fz ? fzBase : fzBase * Math.min(r, 3), v = n * st.z * f, q = st.ap * a * v / 1000, ph = Math.acos(1 - 2 * a / D), h = Math.max(0.005, 360 / (Math.PI * ph * 180 / Math.PI) * f * a / D); return q * m.kc * h ** -m.mc / (60e3 * st.eff / 100); };
    const xs = Array.from({ length: 41 }, (_, i) => D * (0.02 + 0.98 * i / 40));
    lineChart(ch.svg, [{ label: 'Cutting power', pts: xs.map(a => [a, pAt(a)]) }], { xlab: 'Radial width ae (mm)', ylab: 'Power (kW)', unit: 'kW', ylo: 0, H: 210, hlines: [{ y: st.pmax, label: `spindle ${st.pmax} kW` }], points: [{ x: ae, y: P, label: 'you' }] });
  }
  bind('cnc.mill', st, I, render); render();
  return card('Milling', 'end mill speeds and feeds', controls(field('Material', I.mat), field('Tool', I.tool), field('Diameter (mm)', I.D), field('Flutes', I.z), field('Vc (m/min)', I.vc, 'blank = recommended'), field('Feed per tooth (mm)', I.fz, 'blank = recommended'),
    field('Axial depth ap (mm)', I.ap), field('Radial width ae (mm)', I.ae), field('Max spindle (rpm)', I.nmax), field('Spindle power (kW)', I.pmax), field('Machine efficiency (%)', I.eff), field('Path length (mm)', I.path)), fig, out, mtr, el('h4', { class: 'cnc-h', text: 'Power against radial width' }), ch.node,
    note('n = 1000·Vc / (π·D); vf = n·z·fz. With a radial width below half the diameter the chip thins, so the feed per tooth is raised to keep the chip load (up to ×3). Power from the Kienzle law kc = kc1.1·hm^−mc. Starting values only: tool makers\' data take precedence.'));
}

// ---------- ball-nose finishing ----------
function ballCard() {
  const st = state('cnc.ball', { D: 10, ap: 0.3, step: 0.5, h: '', vc: 300, z: 2, fz: 0.06, nmax: 18000, area: 0.1 });
  const I = { D: num(st.D, { min: 0.1 }), ap: num(st.ap, { min: 0.001 }), step: num(st.step, { min: 0.001 }), h: num(st.h, { min: 0, placeholder: 'optional' }), vc: num(st.vc, { min: 1 }), z: num(st.z, { min: 1, step: 1 }), fz: num(st.fz, { min: 0.001 }), nmax: num(st.nmax, { min: 100 }), area: num(st.area, { min: 0 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const R = st.D / 2, ap = Math.min(st.ap, R), Deff = 2 * Math.sqrt(ap * (st.D - ap));
    const step = +st.h ? 2 * Math.sqrt(2 * R * +st.h - (+st.h) ** 2) : st.step, h = R - Math.sqrt(Math.max(0, R * R - (step / 2) ** 2));
    let n = 1000 * st.vc / (Math.PI * Deff); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vf = n * st.z * st.fz, t = st.area * 1e6 / step / vf;
    out.replaceChildren(tiles(tile('Effective diameter', fmt(Deff, 2), 'mm', `cutting at ${fmt(ap, 2)} mm depth`), tile('Spindle speed', fmt(n, 0), 'rpm', capped ? 'capped at machine max' : `for Vc ${st.vc} m/min at Deff`), tile('Feed rate', fmt(vf, 0), 'mm/min'),
      tile('Stepover', fmt(step, 3), 'mm', +st.h ? `for ${st.h} mm scallop` : ''), tile('Scallop height', fmt(h * 1000, 1), 'µm', `cusp ≈ Ra ${fmt(h * 1000 / 4, 1)} µm`), tile('Finishing time', time(t), '', `${fmt(st.area)} m² by raster`)),
      Deff < 0.3 * st.D ? verdict('Very shallow cut: the centre of the ball barely moves. Tilt the tool or the part so it cuts off-centre.', 'bad') : null);
    fig.replaceChildren(ballSvg({ D: st.D, ap, Deff, step, h }));
    const smax = Math.min(st.D * 0.9, Math.max(step * 2, st.D * 0.2)), xs = Array.from({ length: 41 }, (_, i) => smax * (0.02 + 0.98 * i / 40));
    lineChart(ch.svg, [{ label: 'Scallop height', pts: xs.map(s => [s, (R - Math.sqrt(R * R - (s / 2) ** 2)) * 1000]) }], { xlab: 'Stepover (mm)', ylab: 'Scallop (µm)', unit: 'µm', ylo: 0, H: 200, points: [{ x: step, y: h * 1000, label: 'you' }] });
  }
  bind('cnc.ball', st, I, render); render();
  return card('Ball-nose finishing', 'effective diameter and scallop', controls(field('Ball Ø (mm)', I.D), field('Depth of cut (mm)', I.ap), field('Stepover (mm)', I.step), field('Or target scallop (mm)', I.h), field('Vc (m/min)', I.vc), field('Flutes', I.z), field('Feed per tooth (mm)', I.fz), field('Max spindle (rpm)', I.nmax), field('Surface area (m²)', I.area)), fig, out, el('h4', { class: 'cnc-h', text: 'Scallop height against stepover' }), ch.node,
    note('Deff = 2·√(ap·(D − ap)); scallop h = R − √(R² − (s/2)²). Base the speed on the effective diameter, not the ball diameter.'));
}

// ---------- drilling ----------
function drillCard() {
  const st = state('cnc.drill', { mat: 'al6082', tool: 'carbide', D: 8.5, vc: '', f: '', depth: 20, holes: 10, nmax: 18000 });
  const I = { mat: matSel(st.mat), tool: sel(st.tool, Object.entries(TOOLS).map(([k, t]) => [k, t.name])), D: num(st.D, { min: 0.1 }), vc: num(st.vc, { min: 1, placeholder: 'recommended' }), f: num(st.f, { min: 0.001, placeholder: 'recommended' }), depth: num(st.depth, { min: 0 }), holes: num(st.holes, { min: 1, step: 1 }), nmax: num(st.nmax, { min: 100 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const m = MATS.find(x => x.id === st.mat), k = toolK(m, st.tool);
    if (!k) { fig.replaceChildren(); out.replaceChildren(verdict(`Use carbide for ${m.name}.`, 'bad')); return; }
    const fRec = m.df10 * Math.min(2, Math.max(0.2, st.D / 10)), vc = +st.vc || m.dvc * k, f = +st.f || fRec;
    let n = 1000 * vc / (Math.PI * st.D); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vf = n * f, kc = m.kc * (f / 2 * Math.sin(59 * Math.PI / 180)) ** -m.mc, Mc = kc * f * st.D ** 2 / 8000, P = Mc * 2 * Math.PI * n / 60 / 1000, Ff = 0.5 * kc * st.D / 2 * f * Math.sin(59 * Math.PI / 180);
    const t = (st.depth + 0.3 * st.D) / vf * st.holes;
    out.replaceChildren(tiles(tile('Spindle speed', fmt(n, 0), 'rpm', capped ? 'capped at machine max' : `Vc ${fmt(vc, 0)} m/min`), tile('Feed', fmt(f, 3), 'mm/rev', `recommended ${fmt(fRec, 3)}`), tile('Feed rate', fmt(vf, 0), 'mm/min'),
      tile('Torque', fmt(Mc, 2), 'N·m'), tile('Thrust (estimate)', fmt(Ff, 0), 'N'), tile('Power', fmt(P, 2), 'kW'), tile('Drilling time', time(t), '', `${st.holes} holes, ${st.depth} mm deep + tip`)),
      st.depth > 5 * st.D ? verdict(`Depth ${fmt(st.depth / st.D, 1)} × D: use a through-coolant drill or peck in steps of about 1 × D.`, 'bad') : st.depth > 3 * st.D ? verdict(`Depth ${fmt(st.depth / st.D, 1)} × D: peck (about 1–2 × D steps) unless the drill has through-coolant.`, '') : null,
      m.note ? note(m.note) : null);
    fig.replaceChildren(drillSvg({ D: st.D, depth: st.depth, Mc, Ff, n, f, vf }));
  }
  bind('cnc.drill', st, I, render); render();
  return card('Drilling', 'twist drill', controls(field('Material', I.mat), field('Tool', I.tool), field('Drill Ø (mm)', I.D), field('Vc (m/min)', I.vc, 'blank = recommended'), field('Feed (mm/rev)', I.f, 'blank = recommended'), field('Hole depth (mm)', I.depth), field('Holes', I.holes), field('Max spindle (rpm)', I.nmax)), fig, out,
    note('Torque Mc = kc·f·D²/8000 (N·m), 118° point; thrust is a rough estimate excluding the chisel edge, which adds a lot on drills without a split point.'));
}

// ---------- turning ----------
function turnCard() {
  const st = state('cnc.turn', { mat: 'mild', D: 50, vc: '', f: 0.2, ap: 2, r: 0.8, L: 100, nmax: 4000, eff: 80 });
  const I = { mat: matSel(st.mat), D: num(st.D, { min: 0.1 }), vc: num(st.vc, { min: 1, placeholder: 'recommended' }), f: num(st.f, { min: 0.001 }), ap: num(st.ap, { min: 0.01 }), r: sel(st.r, [[0.2, 'r 0.2'], [0.4, 'r 0.4'], [0.8, 'r 0.8'], [1.2, 'r 1.2'], [1.6, 'r 1.6']]), L: num(st.L, { min: 0 }), nmax: num(st.nmax, { min: 100 }), eff: num(st.eff, { min: 10, max: 100 }) };
  const out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const m = MATS.find(x => x.id === st.mat), vc = +st.vc || m.tvc;
    let n = 1000 * vc / (Math.PI * st.D); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vcA = Math.PI * st.D * n / 1000, Q = vcA * st.ap * st.f, h = st.f * Math.sin(95 * Math.PI / 180), kc = m.kc * h ** -m.mc, P = Q * kc / (60e3 * st.eff / 100);
    const Rt = st.f ** 2 / (8 * +st.r) * 1000, Ra = st.f ** 2 / (32 * +st.r) * 1000;
    out.replaceChildren(tiles(tile('Spindle speed', fmt(n, 0), 'rpm', capped ? `capped: Vc ${fmt(vcA, 0)} m/min` : `Vc ${fmt(vcA, 0)} m/min`), tile('Feed rate', fmt(n * st.f, 0), 'mm/min'), tile('Removal rate', fmt(Q, 1), 'cm³/min'),
      tile('Cutting power', fmt(P, 2), 'kW', `kc ${fmt(kc, 0)} N/mm²`), tile('Surface finish', fmt(Ra, 2), 'µm Ra', `Rt ${fmt(Rt, 1)} µm (theoretical)`), tile('Pass time', time(st.L / (n * st.f)), '', `${st.L} mm`)),
      st.f > 0.8 * +st.r ? verdict('Feed is high for this nose radius: keep f below about half to two-thirds of r for a good finish.', '') : null, m.note ? note(m.note) : null);
    fig.replaceChildren(turnSvg({ D: st.D, ap: Math.min(st.ap, st.D / 2), f: st.f, r: +st.r, n, Rt, Ra }));
    const fmax = Math.max(st.f * 1.6, 0.4), xs = Array.from({ length: 31 }, (_, i) => fmax * (0.03 + 0.97 * i / 30)), RS = [0.4, 0.8, 1.2, 1.6], COL = ['#5aa0ff', '#5fd38d', '#fbb315', '#c58cff'];
    leg.replaceChildren(lineChart(ch.svg, RS.map((r, i) => ({ label: `r ${r}${r === +st.r ? ' (yours)' : ''}`, color: COL[i], dash: r === +st.r ? null : '5 4', pts: xs.map(f => [f, f * f / (32 * r) * 1000]) })),
      { xlab: 'Feed (mm/rev)', ylab: 'Ra (µm)', unit: 'µm', ylo: 0, H: 210, hlines: [{ y: 1.6, label: 'Ra 1.6 (N7)', color: '#7d8a9c' }, { y: 3.2, label: 'Ra 3.2 (N8)', color: '#7d8a9c' }], points: [{ x: st.f, y: Ra, label: 'you' }] }) || '');
  }
  bind('cnc.turn', st, I, render); render();
  return card('Turning', 'speed, finish and power', controls(field('Material', I.mat), field('Diameter (mm)', I.D), field('Vc (m/min)', I.vc, 'blank = recommended'), field('Feed (mm/rev)', I.f), field('Depth of cut (mm)', I.ap), field('Nose radius', I.r), field('Length of cut (mm)', I.L), field('Max spindle (rpm)', I.nmax), field('Machine efficiency (%)', I.eff)), fig, out, el('h4', { class: 'cnc-h', text: 'Finish against feed for each nose radius' }), ch.node, leg,
    note('Theoretical Ra = f²/(32·r), Rt = f²/(8·r). Real finish is worse with tool wear, vibration or built-up edge.'));
}

// ---------- tapping and thread milling ----------
const COARSE = [[3, 0.5], [4, 0.7], [5, 0.8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [14, 2], [16, 2], [20, 2.5], [24, 3], [30, 3.5]];
function tapCard() {
  const st = state('cnc.tap', { size: 8, P: '', vc: 10, kind: 'cut' });
  const I = { size: sel(st.size, COARSE.map(([d, p]) => [d, `M${d} × ${p}`])), P: num(st.P, { min: 0.2, placeholder: 'coarse' }), vc: num(st.vc, { min: 1 }), kind: sel(st.kind, [['cut', 'Cutting tap'], ['form', 'Forming (roll) tap']]) };
  const out = el('div'), fig = figBox();
  function render() {
    const d = +st.size, P = +st.P || COARSE.find(c => c[0] === d)[1], drill = st.kind === 'form' ? d - 0.45 * P : d - P, n = 1000 * st.vc / (Math.PI * d);
    out.replaceChildren(tiles(tile('Tap drill', fmt(drill, 2), 'mm', st.kind === 'form' ? 'forming tap: about d − 0.45·P' : 'cutting tap: d − P (≈ 75% thread)'), tile('Spindle speed', fmt(n, 0), 'rpm', `Vc ${st.vc} m/min`),
      tile('Feed (rigid tapping)', fmt(n * P, 0), 'mm/min', `= rpm × pitch ${P} mm`), tile('Minor Ø (internal)', fmt(d - 1.0825 * P, 3), 'mm', 'ISO 68-1 basic D1')),
      note('Tap speed: about 5–15 m/min in steel with HSS-E, 20–30 in aluminium; forming taps need lubricant and do not suit brittle materials, cast iron or composites. Use thread inserts in tooling board and composites.'));
    fig.replaceChildren(tapSvg({ d, P, drill, kind: st.kind }));
  }
  bind('cnc.tap', st, I, render); render();
  return card('Tapping', 'tap drill and feed', controls(field('Thread', I.size), field('Pitch override (mm)', I.P, 'blank = coarse'), field('Tap Vc (m/min)', I.vc), field('Tap type', I.kind)), fig, out);
}

// ---------- job time and cost ----------
function costCard() {
  const st = state('cnc.cost', { cut: 30, rapid: 2, tools: 6, change: 8, setup: 45, qty: 10, rate: 75, prog: 60 });
  const I = { cut: num(st.cut, { min: 0 }), rapid: num(st.rapid, { min: 0 }), tools: num(st.tools, { min: 0, step: 1 }), change: num(st.change, { min: 0 }), setup: num(st.setup, { min: 0 }), qty: num(st.qty, { min: 1, step: 1 }), rate: num(st.rate, { min: 0 }), prog: num(st.prog, { min: 0 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const cycle = st.cut + st.rapid + st.tools * st.change / 60, batch = cycle * st.qty + st.setup + st.prog, cost = batch / 60 * st.rate;
    out.replaceChildren(tiles(tile('Cycle time', time(cycle), '', 'cutting + rapids + tool changes'), tile('Batch time', time(batch), '', `${st.qty} parts + set-up + programming`), tile('Batch cost', fmt(cost, 0), '', `at ${st.rate} per hour`), tile('Per part', fmt(cost / st.qty, 2), '', `${fmt(st.setup + st.prog, 0)} min one-off spread over ${st.qty}`)));
    fig.replaceChildren(costSvg([{ label: 'Cutting', v: st.cut * st.qty }, { label: 'Rapids', v: st.rapid * st.qty }, { label: 'Tool changes', v: st.tools * st.change / 60 * st.qty }, { label: 'Set-up', v: st.setup }, { label: 'Programming', v: st.prog }]));
    const qmax = Math.max(20, st.qty * 2), per = q => (cycle * q + st.setup + st.prog) / 60 * st.rate / q, qs = Array.from({ length: 40 }, (_, i) => 1 + (qmax - 1) * i / 39);
    lineChart(ch.svg, [{ label: 'Cost per part', pts: qs.map(q => [q, per(q)]) }], { xlab: 'Quantity', ylab: 'Cost per part', ylo: 0, H: 200, hlines: [{ y: cycle / 60 * st.rate, label: 'cycle time only', color: '#7d8a9c' }], points: [{ x: st.qty, y: per(st.qty), label: 'you' }] });
  }
  bind('cnc.cost', st, I, render); render();
  return card('Machining time and cost', '', controls(field('Cutting time per part (min)', I.cut, 'from the CAM estimate'), field('Rapids per part (min)', I.rapid), field('Tool changes per part', I.tools), field('Per change (s)', I.change), field('Set-up (min)', I.setup), field('Programming (min)', I.prog), field('Quantity', I.qty), field('Machine rate (per hour)', I.rate)), out, fig, el('h4', { class: 'cnc-h', text: 'Cost per part against quantity' }), ch.node);
}

$('#view-cnc').replaceChildren(el('div', { class: 'tk-grid' }, el('div', { class: 'tk-col' }, millCard(), drillCard(), tapCard()), el('div', { class: 'tk-col' }, ballCard(), turnCard(), costCard(), toolsCard())));
})();
