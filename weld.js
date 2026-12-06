/* Mechanical: Welds (Joints group). Fillet weld strength by EN 1993-1-8 4.5.3 (simplified and directional methods),
   weld groups under an eccentric load (elastic method, weld treated as a line), and a reference card.
   First estimates: the welding standard, procedure qualification and inspection take precedence. */
(() => {
'use strict';
const MO = window.CMS.mo;
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', WELD = '#d9a441';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s || 10.5, h: 1 })];
}
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const MATK = new Set(['grade']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets geometry and loads; material is chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const uCol = u => u <= 0.8 ? GREEN : u <= 1 ? AMBER : RED;

// EN 1993-1-1 Table 3.1 (t ≤ 40 mm) and EN 1993-1-8 Table 4.1 correlation factor βw
const GRADES = { S235: { fu: 360, bw: 0.8 }, S275: { fu: 430, bw: 0.85 }, S355: { fu: 490, bw: 0.9 }, S420: { fu: 520, bw: 1.0 }, S460: { fu: 540, bw: 1.0 } };
const G2 = 1.25;
const fvwOf = g => { const G = GRADES[g] || GRADES.S355; return G.fu / (Math.sqrt(3) * G.bw * G2); };

function weldCalc(s) {
  const G = GRADES[s.grade] || GRADES.S355, a = s.size === 'leg' ? s.z / Math.SQRT2 : s.a, z = a * Math.SQRT2;
  const Leff = Math.max(0, s.L - (s.ends === 'yes' ? 0 : 2 * a)), n = +s.n, fvw = fvwOf(s.grade);
  const bLw = s.dir === 'long' && s.L > 150 * a ? Math.max(0.6, Math.min(1, 1.2 - 0.2 * s.L / (150 * a))) : 1; // long lap joints (EN 1993-1-8 4.11)
  const simp = fvw * a * Leff * n * bLw; // simplified method, any direction
  const fdir = G.fu / (G.bw * G2), lim2 = 0.9 * G.fu / G2;
  let dir; // directional method
  if (s.dir === 'long') dir = simp; // τ∥ only: √3·τ∥ ≤ fu/(βw·γM2) gives the same
  else { const per = a * Leff * n; dir = Math.min(fdir / 2, lim2) * Math.SQRT2 * per; } // σ⊥ = τ⊥ = F/(√2·a·L): √(σ² + 3τ²) = 2σ⊥ ≤ fu/(βw·γM2)
  const F = s.F * 1000, cap = s.dir === 'long' ? simp : Math.max(simp, dir);
  return { G, a, z, Leff, n, fvw, bLw, simp, dir, cap, F, u: F / cap, aReq: a * F / cap, minLen: Math.max(30, 6 * a), stress: F / (a * Leff * n) };
}
// weld group as lines: discretised to points; elastic method (direct share plus torsion about the centroid)
const SHAPES = { two: 'Two vertical welds', box: 'All round (four sides)', c: 'Three sides (C)', top: 'Top and bottom welds', line: 'One vertical weld' };
function groupLines(s) {
  const b = s.b, d = s.d, L = [];
  if (s.shape === 'two' || s.shape === 'box' || s.shape === 'c') L.push([[0, 0], [0, d]]);
  if (s.shape === 'two' || s.shape === 'box') L.push([[b, 0], [b, d]]);
  if (s.shape === 'box' || s.shape === 'c' || s.shape === 'top') L.push([[0, 0], [b, 0]], [[0, d], [b, d]]);
  if (s.shape === 'line') L.push([[0, 0], [0, d]]);
  return L;
}
function wgroupCalc(s, e = s.e) {
  const lines = groupLines(s), pts = [];
  for (const [[x1, y1], [x2, y2]] of lines) { const len = Math.hypot(x2 - x1, y2 - y1), m = 60; for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; pts.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, ds: len / m }); } }
  const Lw = pts.reduce((a, p) => a + p.ds, 0), xc = pts.reduce((a, p) => a + p.x * p.ds, 0) / Lw, yc = pts.reduce((a, p) => a + p.y * p.ds, 0) / Lw;
  const J = pts.reduce((a, p) => a + ((p.x - xc) ** 2 + (p.y - yc) ** 2) * p.ds, 0), P = s.P * 1000, ex = xc + e, M = P * e; // load line e to the right of the centroid
  // check the line ends too (corners carry the most)
  const ends = lines.flatMap(([p1, p2]) => [p1, p2]).map(([x, y]) => ({ x, y, ds: 0 }));
  const f = q => { const dx = q.x - xc, dy = q.y - yc, fx = J ? M * dy / J : 0, fy = -P / Lw - (J ? M * dx / J : 0); return { ...q, fx, fy, f: Math.hypot(fx, fy) }; };
  const all = pts.concat(ends).map(f), fmax = Math.max(...all.map(q => q.f)), worst = all.find(q => q.f === fmax);
  return { lines, Lw, xc, yc, J, P, M, ex, fmax, worst, ends: ends.map(f), direct: P / Lw };
}

// ---------- figures ----------
function weldSvg(s, c) {
  const k = [title(16, 18, s.dir === 'long' ? 'Lap or side welds: load along the weld' : 'Tee joint: load across the weld')];
  // section (left): tee or lap
  const cx = 150, by = 150, z = Math.max(14, Math.min(40, c.z * 3.2));
  if (s.dir === 'trans') {
    k.push(sv('rect', { x: 40, y: by, width: 220, height: 22, fill: '#3a4556', stroke: STEEL }), sv('rect', { x: cx - 9, y: by - 100, width: 18, height: 100, fill: '#46536a', stroke: STEEL }));
    const sides = c.n >= 2 ? [-1, 1] : [1];
    for (const sd of sides) { const x0 = cx + sd * 9; k.push(sv('polygon', { points: `${x0},${by} ${x0 + sd * z},${by} ${x0},${by - z}`, fill: WELD, stroke: '#b5832a' })); }
    const x0 = cx + 9; k.push(ln(x0, by, x0 + z / 2, by - z / 2, { c: RED, w: 1.6, d: '3 2' }), T(x0 + z / 2 + 6, by - z / 2 - 4, `a ${fmt(c.a, 1)}`, { a: 'start', s: 10.5, c: INK, h: 1 }));
    k.push(...dimL(x0, by + 32, x0 + z, by + 32, `z ${fmt(c.z, 1)}`, { ly: by + 46 }));
    // the load runs down the upright, through the weld throat(s) and spreads into the base plate
    for (const sd of sides) k.push(...MO.dots(`M${cx + sd * 4} ${by - 96} L${cx + sd * 4} ${by - z * 0.6} L${cx + sd * (9 + z * 0.35)} ${by - z * 0.25} L${cx + sd * (9 + z * 1.4)} ${by + 11} L${cx + sd * (60 + z)} ${by + 11}`, { n: 3, dur: 2.6, r: 2.1, c: '#ffd27a', op: 0.9, fade: '0;1;1;0', off: sd > 0 ? 0.4 : 0 }));
    k.push(MO.tug(arrow(cx, by - 102, cx, by - 124, RED, 2.2), 0, -4), T(cx + 10, by - 112, `F ${fmt(s.F, 1)} kN`, { a: 'start', s: 11, c: INK, w: 600, h: 1 }));
    k.push(ii(x0 + z + 14, by - 6, 'wdleg'), ii(x0 + z / 2 - 16, by - z / 2 - 16, 'wdthroat'), ii(cx - 34, by - 70, 'wdtrans'));
  } else {
    k.push(sv('rect', { x: 40, y: by - 22, width: 160, height: 22, fill: '#46536a', stroke: STEEL }), sv('rect', { x: 100, y: by, width: 160, height: 22, fill: '#3a4556', stroke: STEEL }));
    k.push(sv('polygon', { points: `${200},${by - 22} ${200},${by} ${200 + z},${by}`, fill: WELD, stroke: '#b5832a' }));
    k.push(ln(200, by, 200 + z / 2, by - z / 2, { c: RED, w: 1.6, d: '3 2' }), T(200 + z / 2 + 6, by - z / 2 - 6, `a ${fmt(c.a, 1)}`, { a: 'start', s: 10.5, c: INK, h: 1 }));
    k.push(...dimL(200, by + 34, 200 + z, by + 34, `z ${fmt(c.z, 1)}`, { ly: by + 48 }));
    k.push(MO.pulse(sv('circle', { cx: 70, cy: by - 11, r: 7, fill: 'none', stroke: RED, 'stroke-width': 1.8 })), sv('circle', { cx: 70, cy: by - 11, r: 2, fill: RED }), T(70, by - 26, 'F out of the page', { s: 10, c: RED, h: 1 }));
    k.push(ii(200 + z + 14, by - 4, 'wdleg'), ii(200 + z / 2 - 14, by - z / 2 - 18, 'wdthroat'), ii(110, by - 40, 'wdlong'));
  }
  // weld symbol (ISO 2553): arrow, reference line, identification line, fillet triangle(s), throat and length
  const sx = 330, sy = 70; k.push(...arrow(sx + 30, sy, sx, sy + 34, INK, 1.2), ln(sx + 30, sy, sx + 210, sy, { c: INK, w: 1.2 }), ln(sx + 30, sy + 6, sx + 210, sy + 6, { c: INK, d: '5 3' }));
  k.push(sv('polygon', { points: `${sx + 92},${sy} ${sx + 112},${sy} ${sx + 92},${sy - 18}`, fill: 'none', stroke: INK, 'stroke-width': 1.3 }));
  if (c.n >= 2 && s.dir === 'trans') k.push(sv('polygon', { points: `${sx + 92},${sy + 6} ${sx + 112},${sy + 6} ${sx + 92},${sy + 24}`, fill: 'none', stroke: INK, 'stroke-width': 1.3 }));
  k.push(T(sx + 88, sy - 4, `a${fmt(c.a, 0)}`, { a: 'end', s: 11, c: INK }), T(sx + 116, sy - 4, `${c.n > 1 && s.dir === 'long' ? c.n + ' × ' : ''}${fmt(s.L, 0)}`, { a: 'start', s: 11, c: INK }), T(sx + 30, sy + 52, 'weld symbol on the drawing (ISO 2553)', { a: 'start', s: 10 }));
  k.push(ii(sx + 200, sy - 14, 'wdsym'));
  // results
  const rx = 330; k.push(T(rx, 136, 'Weld resistance (design)', { a: 'start', s: 10.5 }), T(rx, 156, `${fmt(c.cap / 1000, 1)} kN`, { a: 'start', c: uCol(c.u), s: 15, w: 700 }),
    T(rx, 178, `${fmt(c.u * 100, 0)}% used · effective length ${fmt(c.Leff, 0)} mm × ${c.n}`, { a: 'start', s: 10.5 }), T(rx, 196, s.ends === 'yes' ? 'full size to the ends' : `ends lose 2a = ${fmt(2 * c.a, 1)} mm`, { a: 'start', s: 10 }));
  k.push(ii(rx + 160, 152, 'wdeff'));
  return mk(600, 220, 'Fillet weld section and symbol', k);
}

// ---------- cards ----------
const WPRE = {
  bracket: { name: 'Bracket tee', grade: 'S355', size: 'leg', z: 6, a: 4.2, L: 120, n: 2, dir: 'trans', ends: 'no', F: 150 },
  lap: { name: 'Side welds on a lap', grade: 'S275', size: 'leg', z: 5, a: 3.5, L: 100, n: 2, dir: 'long', ends: 'no', F: 120 },
  lug: { name: 'Lifting lug, all round', grade: 'S355', size: 'throat', z: 5.7, a: 4, L: 80, n: 2, dir: 'trans', ends: 'yes', F: 100 },
  stiff: { name: 'Stiffener, single side', grade: 'S235', size: 'leg', z: 4, a: 2.8, L: 200, n: 1, dir: 'long', ends: 'no', F: 60 },
};
const WST = state('mech.weld', Object.assign({ preset: 'bracket' }, WPRE.bracket));
const subs = [];
function weldCard() {
  const st = WST;
  const I = { grade: sel(st.grade, Object.keys(GRADES).map(g => [g, `${g} (fu ${GRADES[g].fu} MPa, βw ${GRADES[g].bw})`])), size: sel(st.size, [['leg', 'Leg length z'], ['throat', 'Throat a']]), z: num(st.z, { min: 0.5 }), a: num(st.a, { min: 0.5 }),
    L: num(st.L, { min: 1 }), n: sel(st.n, [[1, '1'], [2, '2'], [4, '4']]), dir: sel(st.dir, [['trans', 'Across the weld (tee, transverse)'], ['long', 'Along the weld (lap, longitudinal)']]), ends: sel(st.ends, [['no', 'No: lose the ends (2a)'], ['yes', 'Yes: full size to the ends']]), F: num(st.F, { min: 0.0001 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = weldCalc(st);
    ctl.replaceChildren(controls(field('Steel', I.grade), field('Size given as', I.size), st.size === 'leg' ? field('Leg z (mm)', I.z) : field('Throat a (mm)', I.a), field('Length of each weld (mm)', I.L), field('Number of welds', I.n),
      field('Load direction', I.dir), field('Full size to the ends?', I.ends, 'end returns or run-on plates'), field('Design load F (kN)', I.F, 'factored')));
    out.replaceChildren(tiles(tile('Design resistance', fmt(c.cap / 1000, 1), 'kN', st.dir === 'long' ? 'simplified = directional for this case' : `directional; simplified ${fmt(c.simp / 1000, 1)} kN`), tile('Utilisation', fmt(c.u * 100, 0), '%', `load ${fmt(st.F, 1)} kN`),
      tile('Throat a', fmt(c.a, 1), 'mm', `leg z ${fmt(c.z, 1)} mm`), tile('Throat needed', fmt(c.aReq, 1), 'mm', `leg ${fmt(c.aReq * Math.SQRT2, 1)} mm`), tile('Weld strength fvw,d', fmt(c.fvw, 0), 'MPa', `fu / (√3·βw·γM2)`), tile('Average throat stress', fmt(c.stress, 0), 'MPa', 'F ÷ (a·L·n)')),
      c.u > 1 ? verdict(`Overloaded ${fmt(c.u, 2)} ×: a throat of ${fmt(c.aReq, 1)} mm (leg ${fmt(c.aReq * Math.SQRT2, 1)} mm) or longer welds would do.`, 'bad') : verdict(`Weld uses ${fmt(c.u * 100, 0)}% of its design resistance.`, c.u > 0.9 ? 'warn' : 'good'),
      c.a < 3 ? verdict('Throat under 3 mm: EN 1993-1-8 sets 3 mm as the minimum for a load-carrying fillet weld.', 'warn') : null,
      c.Leff < c.minLen ? verdict(`Effective length under max(30 mm, 6a) = ${fmt(c.minLen, 0)} mm: such short welds are ignored in load transfer (EN 1993-1-8 4.5.1).`, 'warn') : null,
      c.bLw < 1 ? note(`Long lap weld (over 150a): resistance reduced by βLw ${fmt(c.bLw, 2)} because the ends carry more (EN 1993-1-8 4.11).`) : null,
      st.dir === 'trans' ? note('Transverse welds are about 22% stronger than longitudinal ones by the directional method; the simplified method ignores this.') : null);
    fig.replaceChildren(weldSvg(st, c)); subs.forEach(f => f());
  }
  bind('mech.weld', st, I, render); render();
  return card('Fillet weld', 'EN 1993-1-8 design resistance: throat, length and direction', presetRow('mech.weld', st, I, WPRE, render), ctl, fig, out,
    note('Simplified method: Fw,Rd = fvw,d·a·L with fvw,d = fu/(√3·βw·γM2). Directional method: √(σ⊥² + 3(τ⊥² + τ∥²)) ≤ fu/(βw·γM2) and σ⊥ ≤ 0.9·fu/γM2; for a weld loaded across its length σ⊥ = τ⊥ = F/(√2·a·L). γM2 = 1.25. Use factored loads; the parent plate next to the weld needs its own check.'));
}

const GPRE = {
  bracket: { name: 'Bracket on a column, two welds', shape: 'two', b: 150, d: 200, P: 60, e: 200 },
  c: { name: 'Three-sided (C)', shape: 'c', b: 100, d: 200, P: 80, e: 250 },
  box: { name: 'Box all round', shape: 'box', b: 120, d: 120, P: 40, e: 150 },
  top: { name: 'Top and bottom', shape: 'top', b: 150, d: 100, P: 30, e: 120 },
};
function groupCard() {
  const st = state('mech.wgroup', Object.assign({ preset: 'bracket' }, GPRE.bracket));
  const I = { shape: sel(st.shape, Object.entries(SHAPES)), b: num(st.b, { min: 1 }), d: num(st.d, { min: 1 }), P: num(st.P, { min: 0.0001 }), e: num(st.e, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    ctl.replaceChildren(controls(field('Weld pattern', I.shape), st.shape === 'line' ? null : field('Width b (mm)', I.b), st.shape === 'top' ? field('Distance between welds d (mm)', I.d) : field('Height d (mm)', I.d), field('Load P (kN)', I.P, 'downwards, factored'), field('Eccentricity e (mm)', I.e, 'from the centre of the weld group')));
    const g = wgroupCalc(st), fvw = fvwOf(WST.grade), aReq = g.fmax / fvw, c = weldCalc(WST), u = aReq / c.a;
    out.replaceChildren(tiles(tile('Throat needed', fmt(aReq, 1), 'mm', `leg ${fmt(aReq * Math.SQRT2, 1)} mm (${WST.grade})`), tile('Highest force per mm', fmt(g.fmax, 0), 'N/mm', `direct ${fmt(g.direct, 0)} N/mm`), tile('Weld length', fmt(g.Lw, 0), 'mm'), tile('Polar moment Ju', fmt(g.J / 1e6, 2), '×10⁶ mm³')),
      verdict(`With the ${fmt(c.a, 1)} mm throat from the card above it is ${fmt(u * 100, 0)}% used.`, u > 1 ? 'bad' : u > 0.9 ? 'warn' : 'good'));
    // figure
    const lines = g.lines, xs = lines.flat().map(p => p[0]).concat([g.ex]), ys = lines.flat().map(p => p[1]), xmin = Math.min(...xs) - 30, xmax = Math.max(...xs) + 30, ymin = Math.min(...ys), ymax = Math.max(...ys);
    const sc = Math.min(300 / (xmax - xmin), 140 / Math.max(ymax - ymin, 1)), X = x => 60 + (x - xmin) * sc, Y = y => 190 - (y - ymin) * sc;
    const k = [title(16, 18, 'Weld group with an eccentric load')];
    k.push(sv('rect', { x: X(Math.min(0, ...xs.slice(0, -1))) - 26, y: Y(ymax) - 14, width: 22, height: (ymax - ymin) * sc + 28, fill: '#3a4556', stroke: STEEL }), T(X(Math.min(0, ...xs.slice(0, -1))) - 15, Y(ymin) + 30, 'column', { s: 10 }));
    k.push(sv('path', { d: `M${X(0)} ${Y(ymax)} H${X(Math.max(st.shape === 'line' ? 0 : st.b, g.ex) + 16)} V${Y(ymin)} H${X(0)} Z`, fill: '#46536a', 'fill-opacity': 0.75, stroke: STEEL }));
    for (const [[x1, y1], [x2, y2]] of lines) k.push(ln(X(x1), Y(y1), X(x2), Y(y2), { c: WELD, w: 6 }));
    const L = 34; for (const q of g.ends) { const mx = Math.abs(q.f - g.fmax) < 1e-6; k.push(MO.tug(arrow(X(q.x), Y(q.y), X(q.x) + q.fx / g.fmax * L, Y(q.y) - q.fy / g.fmax * L, mx ? RED : AMBER, mx ? 2.2 : 1.4), q.fx / g.fmax * L * 0.14, -q.fy / g.fmax * L * 0.14)); }
    k.push(ln(X(g.xc) - 7, Y(g.yc), X(g.xc) + 7, Y(g.yc), { c: INK }), ln(X(g.xc), Y(g.yc) - 7, X(g.xc), Y(g.yc) + 7, { c: INK }));
    k.push(MO.tug(arrow(X(g.ex), Y(ymax) - 40, X(g.ex), Y(ymax) - 4, RED, 2.2), 0, 4), T(X(g.ex) + 8, Y(ymax) - 30, `P ${fmt(st.P, 1)} kN`, { a: 'start', s: 11, c: INK, w: 600, h: 1 }));
    if (st.e > 0) k.push(...dimL(X(g.xc), Y(ymin) + 22, X(g.ex), Y(ymin) + 22, `e ${fmt(st.e, 0)}`, { ly: Y(ymin) + 36 }));
    const rx = 430; k.push(T(rx, 70, 'Throat needed', { a: 'start', s: 10.5 }), T(rx, 90, `${fmt(aReq, 1)} mm`, { a: 'start', c: uCol(u), s: 15, w: 700 }), T(rx, 112, `${fmt(g.fmax, 0)} N/mm at the red corner`, { a: 'start', s: 10.5 }), T(rx, 132, 'arrows: force on the weld', { a: 'start', s: 10 }));
    k.push(ii(X(g.xc) - 14, Y(g.yc) - 14, 'wdcent'), ii(X(g.ex) + 14, Y(ymax) - 10, 'wdecc'), ii(rx + 130, 86, 'wdmax'), ii(rx + 150, 128, 'wdgroup'));
    fig.replaceChildren(mk(600, 250, 'Weld group with an eccentric load', k));
    const es = Array.from({ length: 50 }, (_, i) => i * Math.max(3 * st.e, 200) / 49);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Throat needed', pts: es.map(e => [e, wgroupCalc(st, e).fmax / fvw]) }], { xlab: 'Eccentricity e (mm)', ylab: 'Throat needed (mm)', unit: 'mm', ylo: 0, H: 180, hlines: [{ y: c.a, label: 'throat chosen', color: AMBER }], points: [{ x: st.e, y: aReq, label: 'yours' }] }) || '');
  }
  bind('mech.wgroup', st, I, render); subs.push(render); render();
  return card('Weld group with an eccentric load', 'brackets welded to a column: the corners carry the most', presetRow('mech.wgroup', st, I, GPRE, render), ctl, fig, out, h4('Throat needed against eccentricity'), ch.node, leg,
    note('Weld treated as a line of unit throat: force per mm = P/Lw directly plus M·r/Ju at right angles to the radius from the centroid, with M = P·e (elastic method). Throat needed = highest force per mm ÷ fvw,d, using the steel from the card above. This is conservative; it ignores the extra strength of welds loaded across their length.'));
}
function refCard() {
  return card('Weld reference', 'sizes, strength and defects',
    h4('Fillet weld strength (EN 1993-1-8, γM2 1.25)'),
    table(['Steel', 'fu (MPa)', 'βw', 'fvw,d (MPa)', 'kN per 100 mm of a5 weld'], Object.entries(GRADES).map(([g, G]) => [g, G.fu, G.bw, fmt(fvwOf(g), 0), fmt(fvwOf(g) * 5 * 100 / 1000, 1)])),
    h4('Minimum fillet size by thicker part (AWS D1.1 practice)'),
    table(['Thicker plate t (mm)', 'Minimum leg (mm)'], [['up to 6', '3'], ['6–13', '5'], ['13–19', '6'], ['over 19', '8']]),
    h4('Common defects'),
    table(['Defect', 'Usual cause', 'Remedy'], [['Undercut', 'current or travel speed too high, wrong angle', 'reduce current, correct the torch angle, fill with a pass'], ['Porosity', 'gas cover lost, damp or dirty metal', 'shield from draughts, clean and dry, check the gas flow'], ['Lack of fusion', 'current too low, fast travel, poor access', 'increase heat input, improve the joint preparation'],
      ['Cracks', 'high restraint, hydrogen, high carbon, fast cooling', 'preheat, low-hydrogen consumables, reduce restraint; grind out and reweld'], ['Overlap', 'too slow or too cold', 'raise travel speed or heat input'], ['Incomplete penetration', 'root gap too small, current low', 'open the gap, back-gouge and weld the root side']]),
    h4('Good practice'),
    el('ul', { class: 'th-list' }, ...['Leg size usually no more than the thinner plate; at a square plate edge over 6 mm, keep 1.5–2 mm back from the edge.', 'Wrap welds round ends (end returns) where possible: it avoids weak starts and stops.', 'For fatigue, avoid welds across the main stress at high-stress places, and grind weld toes where class matters.',
      'Big welds distort parts and cost time: an a6 weld holds 1.5 × an a4 weld but takes 2.25 × the weld metal.', 'Check the parent metal beside the weld and in the plate it pulls on (lamellar tearing in thick plate).'].map(t => el('li', { text: t }))),
    note('Strength values apply to matching consumables and qualified procedures (EN ISO 15614, EN 1090-2). Inspect to the execution class: visual on all, with surface or volumetric testing as specified.'));
}

$('#view-weld')?.replaceChildren(grid(col(weldCard(), refCard()), col(groupCard())));
window.CMS.weld = { weldCalc, wgroupCalc, fvwOf, GRADES };
})();
