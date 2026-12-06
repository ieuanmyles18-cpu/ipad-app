/* Mechanical: GD&T & position (Fasteners & fits group). True position from measured offsets with the bonus
   tolerance at MMC or LMC, virtual condition and the functional gauge size; floating and fixed fastener formulas
   (moved here from Tolerance stack-up so they live in one place); and the characteristics with their tolerance zones.
   ASME Y14.5 practice; ISO GPS uses the same zones, but with the independence principle by default (ISO 8015). */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, chips, lineChart, chartBox } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, label ? el('div', { class: 'chips-label', text: label }) : null, chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } window.CMS.store.set(key, st); render(); }));
const f3 = v => fmt(v, 3);

// =====================================================================
// TRUE POSITION CHECK
// =====================================================================
const TPRE = {
  hole: { name: 'Clearance hole, at MMC', feat: 'hole', lo: 8.4, hi: 8.6, act: 8.52, tol: 0.2, mod: 'M', dx: 0.09, dy: -0.12 },
  pin: { name: 'Dowel pin boss', feat: 'pin', lo: 5.99, hi: 6.0, act: 5.995, tol: 0.02, mod: 'M', dx: 0.006, dy: 0.007 },
  bore: { name: 'Bearing bore, RFS', feat: 'hole', lo: 35.0, hi: 35.025, act: 35.012, tol: 0.03, mod: 'S', dx: 0.012, dy: 0.009 },
  fail: { name: 'Hole out of position', feat: 'hole', lo: 6.6, hi: 6.8, act: 6.62, tol: 0.15, mod: 'M', dx: 0.07, dy: 0.08 },
  edge: { name: 'Hole near an edge, at LMC', feat: 'hole', lo: 10, hi: 10.2, act: 10.05, tol: 0.2, mod: 'L', dx: -0.1, dy: 0.06 },
};
function posCheck(s) {
  const hole = s.feat === 'hole', mmc = hole ? s.lo : s.hi, lmc = hole ? s.hi : s.lo;
  const bonus = s.mod === 'M' ? Math.abs(s.act - mmc) : s.mod === 'L' ? Math.abs(lmc - s.act) : 0;
  const allowed = s.tol + bonus, pos = 2 * Math.hypot(s.dx, s.dy), sizeOk = s.act >= s.lo - 1e-9 && s.act <= s.hi + 1e-9;
  const vc = s.mod === 'L' ? (hole ? lmc + s.tol : lmc - s.tol) : (hole ? mmc - s.tol : mmc + s.tol);
  return { hole, mmc, lmc, bonus, allowed, pos, sizeOk, posOk: pos <= allowed + 1e-9, vc, maxBonus: s.mod === 'S' ? 0 : Math.abs(s.hi - s.lo), use: pos / allowed };
}
function posSvg(s, c) {
  const ok = c.posOk && c.sizeOk, k = [title(16, 18, `Position ${fmt(c.pos, 3)} against Ø${fmt(c.allowed, 3)} allowed`)];
  const cx = 170, cy = 158, R = 104, span = Math.max(c.allowed, c.pos, s.tol) / 2 * 1.25 || 1, sc = R / span;
  // grid and axes through the true position
  for (let i = -4; i <= 4; i++) { const d = i * R / 4; k.push(ln(cx + d, cy - R, cx + d, cy + R, { c: '#2b323c' }), ln(cx - R, cy + d, cx + R, cy + d, { c: '#2b323c' })); }
  k.push(ln(cx - R - 8, cy, cx + R + 8, cy, { c: DIM }), ln(cx, cy - R - 8, cx, cy + R + 8, { c: DIM }), T(cx + R + 10, cy + 4, 'X', { a: 'start', s: 10 }), T(cx + 4, cy - R - 10, 'Y', { a: 'start', s: 10 }));
  // zones: the stated tolerance, and the larger one with the bonus (it breathes from one to the other)
  const r0 = s.tol / 2 * sc, r1 = c.allowed / 2 * sc;
  const zone = sv('circle', { cx, cy, r: r1, fill: ok ? GREEN : RED, 'fill-opacity': 0.16, stroke: ok ? GREEN : RED, 'stroke-width': 1.6 });
  if (c.bonus > 1e-9) MO.anim(zone, 'r', [r0.toFixed(1), r1.toFixed(1), r1.toFixed(1), r0.toFixed(1)], 4.5, { kt: '0;0.35;0.8;1', mode: 'linear' });
  k.push(zone, sv('circle', { cx, cy, r: r0, fill: 'none', stroke: INK, 'stroke-width': 1.1, 'stroke-dasharray': '4 3' }));
  // the measured axis and its distance from true position (position is twice that distance)
  const mx = cx + s.dx * sc, my = cy - s.dy * sc, rp = Math.hypot(s.dx, s.dy) * sc;
  k.push(sv('circle', { cx, cy, r: rp, fill: 'none', stroke: AMBER, 'stroke-width': 1, 'stroke-dasharray': '2 3' }), ln(cx, cy, mx, my, { c: AMBER, w: 1.6 }));
  k.push(MO.pulse(sv('circle', { cx: mx, cy: my, r: 5, fill: AMBER, stroke: '#0d0f12' }), 1.4), sv('circle', { cx, cy, r: 3, fill: INK }));
  k.push(T(cx - 6, cy + 16, 'true position', { a: 'end', s: 9.5, c: INK, h: 1 }), T(mx + (s.dx >= 0 ? 9 : -9), my - 8, 'measured axis', { a: s.dx >= 0 ? 'start' : 'end', s: 9.5, c: AMBER, h: 1 }));
  // side panel
  const x2 = 332, row = (y, a, b, colr) => [T(x2, y, a, { a: 'start', s: 10 }), T(x2, y + 17, b, { a: 'start', s: 13, c: colr || INK, w: 600 })];
  k.push(...row(58, `offset dx ${f3(s.dx)}, dy ${f3(s.dy)}`, `position Ø ${f3(c.pos)}`, c.posOk ? INK : RED),
    ...row(100, `stated Ø ${f3(s.tol)} ${s.mod === 'M' ? 'Ⓜ' : s.mod === 'L' ? 'Ⓛ' : 'RFS'} + bonus ${f3(c.bonus)}`, `allowed Ø ${f3(c.allowed)}`, ok ? GREEN : RED),
    ...row(142, `${c.hole ? 'hole' : 'pin'} ${f3(s.act)} in ${f3(s.lo)}–${f3(s.hi)}`, c.sizeOk ? 'size in limits' : 'size out of limits', c.sizeOk ? INK : RED),
    ...row(184, s.mod === 'L' ? 'resultant condition' : `virtual condition = ${c.hole ? 'MMC − tol' : 'MMC + tol'}`, `${s.mod === 'L' ? '' : 'gauge ' + (c.hole ? 'pin' : 'hole') + ' '}Ø ${f3(c.vc)}`));
  k.push(sv('circle', { cx: x2 + 6, cy: 232, r: 5, fill: 'none', stroke: INK, 'stroke-dasharray': '3 2' }), T(x2 + 16, 236, 'stated zone', { a: 'start', s: 10 }), sv('circle', { cx: x2 + 112, cy: 232, r: 5, fill: ok ? GREEN : RED, 'fill-opacity': 0.3, stroke: ok ? GREEN : RED }), T(x2 + 122, 236, 'with bonus', { a: 'start', s: 10 }));
  k.push(ii(cx + r1 * 0.72 + 10, cy - r1 * 0.72 - 10, 'gdzone'), ii(x2 + 250, 116, 'gdbonus'), ii(x2 + 250, 200, 'gdvc'), ii(cx - R + 10, cy - R + 10, 'gdtrue'));
  return mk(600, 272, 'Position tolerance zone with the bonus and the measured axis', k);
}
function posCheckCard() {
  const st = state('mech.gdpos', Object.assign({ preset: 'hole' }, TPRE.hole));
  const I = { feat: sel(st.feat, [['hole', 'Hole (internal feature)'], ['pin', 'Pin or boss (external feature)']]), lo: num(st.lo, { min: 0 }), hi: num(st.hi, { min: 0 }), act: num(st.act, { min: 0 }), tol: num(st.tol, { min: 0 }), mod: sel(st.mod, [['M', 'Ⓜ at maximum material (MMC)'], ['L', 'Ⓛ at least material (LMC)'], ['S', 'Regardless of size (no modifier)']]), dx: num(st.dx), dy: num(st.dy) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const c = posCheck(st);
    ctl.replaceChildren(controls(field('Feature', I.feat), field('Smallest size (mm)', I.lo), field('Largest size (mm)', I.hi), field('Measured size (mm)', I.act), field('Position tolerance Ø (mm)', I.tol), field('Modifier', I.mod), field('Measured X offset dx (mm)', I.dx, 'from the basic location'), field('Measured Y offset dy (mm)', I.dy)));
    out.replaceChildren(tiles(tile('Position', `Ø ${f3(c.pos)}`, '', '2 × radial offset'), tile('Bonus', f3(c.bonus), 'mm', st.mod === 'S' ? 'none without a modifier' : `size away from ${st.mod === 'M' ? 'MMC' : 'LMC'}`), tile('Allowed', `Ø ${f3(c.allowed)}`, '', `${fmt(c.use * 100, 0)}% used`), tile(st.mod === 'L' ? 'Resultant condition' : 'Virtual condition', `Ø ${f3(c.vc)}`, '', st.mod === 'M' ? `functional gauge ${c.hole ? 'pin' : 'hole'}` : 'worst-case boundary')),
      !c.sizeOk ? verdict('The size is outside its limits: the feature fails whatever its position.', 'bad') : c.posOk ? verdict(`In position: Ø ${f3(c.pos)} within Ø ${f3(c.allowed)}${c.bonus > 1e-9 ? `, of which ${f3(c.bonus)} is bonus from the size` : ''}.`, 'good') : verdict(`Out of position by ${f3(c.pos - c.allowed)}: Ø ${f3(c.pos)} against Ø ${f3(c.allowed)} allowed.`, 'bad'),
      st.lo > st.hi ? verdict('The smallest size is larger than the largest.', 'warn') : null,
      note('A coordinate machine reports dx and dy from the basic (boxed) location. Position is the diameter of the zone the axis sits in, so it is twice the radial offset: a ±0.1 square zone from old coordinate tolerancing is only a Ø0.14 cylinder at its corners, and Ø0.28 fits round it.'));
    fig.replaceChildren(posSvg(st, c));
    // allowed position against the measured size: the bonus line from MMC to LMC
    const n = 20, sz = Array.from({ length: n + 1 }, (_, i) => st.lo + (st.hi - st.lo) * i / n), ser = sz.map(a => [a, posCheck({ ...st, act: a }).allowed]);
    const pad = (st.hi - st.lo) * 0.1 || 0.01;
    lineChart(ch.svg, [{ label: 'Allowed position', pts: ser }], { xlab: `${c.hole ? 'Hole' : 'Pin'} size (mm)`, ylab: 'Allowed Ø (mm)', unit: 'mm', ylo: 0, H: 170, xlo: st.lo - pad, xhi: st.hi + pad, points: [{ x: st.act, y: c.pos, label: c.posOk && c.sizeOk ? 'measured' : 'measured (fails)' }] });
  }
  bind('mech.gdpos', st, I, render); render();
  return card('True position check', 'measured offsets, bonus tolerance and virtual condition', presetRow('mech.gdpos', st, I, TPRE, render), ctl, fig, out, h4('Allowed position against the measured size'), ch.node,
    note('Bonus at MMC = |actual − MMC| (holes grow away from MMC, pins shrink); at LMC = |LMC − actual|. Virtual condition at MMC: hole MMC − tol, pin MMC + tol. It is the size of the fixed gauge pin (or hole) that checks size and position together.'));
}

// =====================================================================
// FASTENER POSITION (floating and fixed)
// =====================================================================
function posCalc(s) {
  const F = s.F, H = s.H;
  const floating = H - F, fixed = s.mode === 'fixed' ? H - F - s.T2 : null, T = s.mode === 'fixed' ? fixed : floating, bonus = s.Hmax - H;
  return { floating, fixed, T, bonus, lmc: T + bonus, proj: s.mode === 'fixed' };
}
function fastSvg(s, c) {
  const k = [title(16, 18, s.mode === 'fixed' ? 'Fixed fastener: one part tapped' : 'Floating fastener: clearance in both parts')], cx = 190, sc = Math.min(8, 80 / Math.max(s.H, 1));
  const Hd = s.H * sc, Fd = Math.min(s.F * sc, Hd - 10), gap = (Hd - Fd) / 2, y0 = 60, t1 = 54, t2 = 54;
  // two plates with the holes in section; the bolt shifts across the clearance
  const plate = (y, h, hole, colr) => [sv('rect', { x: cx - 150, y, width: 150 - hole / 2, height: h, fill: colr, stroke: INK, 'stroke-width': 0.8 }), sv('rect', { x: cx + hole / 2, y, width: 150 - hole / 2, height: h, fill: colr, stroke: INK, 'stroke-width': 0.8 })];
  k.push(...plate(y0, t1, Hd, '#5d6878'));
  if (s.mode === 'fixed') k.push(sv('rect', { x: cx - 150, y: y0 + t1, width: 300, height: t2, fill: '#4a5566', stroke: INK, 'stroke-width': 0.8 }), sv('rect', { x: cx - Fd / 2, y: y0 + t1, width: Fd, height: t2, fill: '#7f8b99' }));
  else k.push(...plate(y0 + t1, t2, Hd, '#4a5566'));
  const bolt = sv('g', {}, sv('rect', { x: cx - Fd / 2, y: y0 - 18, width: Fd, height: t1 + t2 + 34, fill: '#b9c3cf', stroke: INK, 'stroke-width': 0.8 }), sv('rect', { x: cx - Fd / 2 - 10, y: y0 - 30, width: Fd + 20, height: 14, rx: 2, fill: '#c9d2de', stroke: INK, 'stroke-width': 0.8 }));
  if (s.mode !== 'fixed' && gap > 0.5) MO.sway(bolt, gap, 0, 4);
  k.push(bolt);
  k.push(T(cx, y0 + t1 + t2 + 34, s.mode === 'fixed' ? `clearance hole Ø${fmt(s.H, 2)} over a tapped hole` : `holes Ø${fmt(s.H, 2)}, fastener Ø${fmt(s.F, 2)}`, { s: 10.5, c: INK }));
  const x2 = 380;
  k.push(T(x2, 60, s.mode === 'fixed' ? 'T1 = H − F − T2' : 'T = H − F', { a: 'start', s: 10 }), T(x2, 78, `Ø ${f3(c.T)} at MMC`, { a: 'start', s: 13, c: c.T > 0 ? INK : RED, w: 600 }), T(x2, 104, 'at the largest hole', { a: 'start', s: 10 }), T(x2, 122, `Ø ${f3(c.lmc)}`, { a: 'start', s: 13, c: INK, w: 600 }));
  k.push(ii(cx + Hd / 2 + 16, y0 + 10, 'gdclear'), ii(x2 + 140, 64, 'gdfast'));
  return mk(600, 220, 'Fastener through clearance holes', k);
}
function fastCard() {
  const st = state('mech.tp', { mode: 'floating', F: 8, H: 9, Hmax: 9.2, T2: 0.2 });
  const I = { mode: sel(st.mode, [['floating', 'Floating: clearance holes in both parts, bolt and nut'], ['fixed', 'Fixed: one part tapped or has a pressed pin']]), F: num(st.F, { min: 0.1 }), H: num(st.H, { min: 0.1 }), Hmax: num(st.Hmax, { min: 0.1 }), T2: num(st.T2, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = posCalc(st);
    ctl.replaceChildren(controls(field('Fastener type', I.mode), field('Fastener largest Ø F (mm)', I.F, 'thread major Ø'), field('Clearance hole smallest Ø H (mm)', I.H, 'at maximum material'), field('Clearance hole largest Ø (mm)', I.Hmax, 'at least material'),
      st.mode === 'fixed' ? field('Position tolerance of the tapped hole (mm)', I.T2) : null));
    out.replaceChildren(tiles(tile(st.mode === 'fixed' ? 'Position tolerance, clearance hole' : 'Position tolerance, each part', fmt(c.T, 3), 'mm Ø', st.mode === 'fixed' ? 'T1 = H − F − T2' : 'T = H − F'), tile('Bonus at least material', fmt(c.bonus, 3), 'mm', 'hole larger than its smallest size'), tile('Total at least material', fmt(c.lmc, 3), 'mm Ø', 'when the hole is at its largest')),
      c.T <= 0 ? verdict('No room for position error: use a larger clearance hole or a smaller fastener.', 'bad') : null,
      c.proj ? note('Fixed fasteners: specify a projected tolerance zone (Ⓟ) on the tapped hole at least as high as the clamped part, or a tilted thread can still clash with the clearance hole.') : null,
      note('Write it on the drawing as ⌖ Ø T Ⓜ with datum references: the Ⓜ (maximum material) modifier gives the bonus tolerance automatically as the hole grows.'));
    fig.replaceChildren(fastSvg(st, c));
  }
  bind('mech.tp', st, I, render); render();
  return card('Fastener position tolerance', 'floating and fixed fastener formulas', ctl, fig, out);
}

// =====================================================================
// REFERENCE: characteristics and their zones
// =====================================================================
function refCard() {
  return card('GD&T reference', 'characteristics, tolerance zones and the rules behind them',
    h4('Characteristics'),
    table(['Symbol', 'Characteristic', 'Tolerance zone', 'Datum', 'Ⓜ / Ⓛ'], [
      ['⏤', 'Straightness', 'two lines, or a cylinder for an axis', 'no', 'axis only'], ['⏥', 'Flatness', 'two parallel planes', 'no', 'no'], ['○', 'Circularity', 'two concentric circles', 'no', 'no'], ['⌭', 'Cylindricity', 'two coaxial cylinders', 'no', 'no'],
      ['⌒', 'Profile of a line', 'band either side of the true profile, in a section', 'optional', 'no'], ['⌓', 'Profile of a surface', '3D band round the true surface', 'optional', 'no'],
      ['∠', 'Angularity', 'two planes at the basic angle', 'yes', 'feature of size'], ['⟂', 'Perpendicularity', 'two planes or a cylinder, at 90°', 'yes', 'feature of size'], ['∥', 'Parallelism', 'two planes or a cylinder, parallel', 'yes', 'feature of size'],
      ['⌖', 'Position', 'cylinder (Ø) round the true axis, or two planes', 'yes', 'yes'], ['↗', 'Circular runout', 'each circle, rotating on the datum axis', 'yes', 'no'], ['⌰', 'Total runout', 'whole surface, rotating on the datum axis', 'yes', 'no']]),
    h4('Rules worth knowing'),
    list(['Basic dimensions (boxed) have no tolerance: the frame next to the feature says how far it may stray.', 'Datums are taken in order: the primary datum steadies the part on three points, the secondary on two, the tertiary on one.', 'Ⓜ and Ⓛ only apply to features of size (holes, pins, slots, tabs), never to a flat face.', 'ASME Y14.5 Rule #1: a feature of size may not go beyond its perfect form at MMC (the envelope). ISO GPS drawings are independent by default (ISO 8015): add Ⓔ to ask for the envelope.', 'Concentricity and symmetry were dropped from ASME Y14.5-2018: use position, runout or profile instead.']),
    note('Symbols as in ASME Y14.5 and ISO 1101. The feature control frame is explained on the Reference tab under How to read a drawing; stack-ups of position tolerances are on the Tolerance stack-up tab.'));
}

$('#view-gdt')?.replaceChildren(grid(col(posCheckCard()), col(fastCard(), refCard())));
window.CMS.gdt = { posCheck, posCalc };
})();
