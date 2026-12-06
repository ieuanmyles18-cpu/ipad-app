/* Mechanical: Sheet metal (Making group). Bend allowance, bend deduction and the flat pattern from the K-factor
   (DIN 6935 estimate or your own), outside set-back, minimum bend radius by material, springback, holes and reliefs
   near a bend; press brake V-die choice, air-bent inside radius, minimum flange and bending force (air bending,
   bottoming, coining), with a working press brake. First estimates: prove a bend on a test piece before cutting a batch. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, chips } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
const dimL = (x1, y1, x2, y2, c = DIM) => [ln(x1, y1, x2, y2, { c, w: 1 }), head(x2, y2, x1, y1, c, 6), head(x1, y1, x2, y2, c, 6)];
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, label ? el('div', { class: 'chips-label', text: label }) : null, chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } window.CMS.store.set(key, st); render(); }));
const rad = d => d * Math.PI / 180;
const P2 = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;

// material: name, tensile strength Rm (MPa), smallest inside radius ÷ t (90° bend across the grain), springback (° on a 90° air bend), air-bent radius ÷ V
const SMAT = {
  mild: ['Mild steel (DC01, S235)', 400, 0.5, 1.5, 0.16], galv: ['Galvanised steel (DX51D)', 380, 1, 1.5, 0.16], hsla: ['High-strength steel (S355)', 510, 1.5, 2.5, 0.17],
  ss304: ['Stainless 304 / 316', 620, 1, 3, 0.2], al1050: ['Aluminium 1050-H14', 110, 0.5, 1, 0.13], al5754: ['Aluminium 5754 / 5052-H22', 220, 1, 2, 0.13],
  al6082: ['Aluminium 6082-T6 / 6061-T6', 310, 2.5, 4, 0.15], cu: ['Copper (half hard)', 250, 0.5, 1, 0.14], brass: ['Brass CZ106 (half hard)', 400, 1, 2, 0.15], ti: ['Titanium grade 2', 345, 2, 6, 0.2],
};
const MATOPT = Object.entries(SMAT).map(([k, m]) => [k, m[0]]);
// K-factor estimate from DIN 6935: k = 0.65 + 0.5·log10(R/t), K = k/2 (the neutral axis sits K·t in from the inside face)
const kDin = (R, t) => Math.max(0.25, Math.min(0.5, (0.65 + 0.5 * Math.log10(Math.max(R, 1e-6) / t)) / 2));
const vDie = t => t <= 3 ? 8 * t : t <= 10 ? 10 * t : 12 * t; // V opening rule of thumb

// =====================================================================
// BEND AND FLAT PATTERN
// =====================================================================
const BPRE = {
  bracket: { name: 'Steel bracket', mat: 'mild', t: 2, R: 2, A: 90, L1: 40, L2: 30, kmode: 'din', K: 0.44 },
  box: { name: 'Stainless enclosure', mat: 'ss304', t: 1.2, R: 1.2, A: 90, L1: 25, L2: 15, kmode: 'din', K: 0.42 },
  chassis: { name: 'Aluminium chassis', mat: 'al5754', t: 2, R: 3, A: 90, L1: 50, L2: 20, kmode: 'din', K: 0.45 },
  angle: { name: 'Open angle (galvanised)', mat: 'galv', t: 1.5, R: 1.5, A: 45, L1: 30, L2: 30, kmode: 'din', K: 0.42 },
  heavy: { name: 'Heavy plate', mat: 'mild', t: 8, R: 12, A: 90, L1: 100, L2: 80, kmode: 'din', K: 0.47 },
  t6: { name: '6082-T6 bracket', mat: 'al6082', t: 3, R: 4, A: 90, L1: 40, L2: 40, kmode: 'din', K: 0.45 },
};
function bendCalc(s) {
  const t = s.t, R = s.R, A = Math.min(179, Math.max(1, s.A)), M = SMAT[s.mat] || SMAT.mild, K = s.kmode === 'own' ? s.K : kDin(R, t);
  const BA = rad(A) * (R + K * t), OSSB = Math.tan(rad(A) / 2) * (R + t), BD = 2 * OSSB - BA;
  const a = s.L1 - OSSB, b = s.L2 - OSSB, flat = s.L1 + s.L2 - BD, Rmin = M[2] * t;
  return { M, K, A, BA, OSSB, BD, a, b, flat, Rmin, crack: R < Rmin - 1e-9, holeMin: 2.5 * t + R, relW: t, relD: R + t, spring: M[3] * A / 90, short: a < 0 || b < 0 };
}
function bendSvg(s, c) {
  const k = [title(16, 18, `${fmt(c.A, 0)}° bend in ${fmt(s.t, 1)} mm ${c.M[0].split(' (')[0].toLowerCase()}`)];
  // finished bend: flange 1 along the bottom, bend about centre C, flange 2 rising at the bend angle
  const A = rad(c.A), L1 = s.L1, L2 = s.L2;
  const sc0 = Math.min(320 / (L1 + Math.max(0, Math.cos(A)) * L2 + 1e-6), 166 / (Math.sin(A) * L2 + s.R + s.t + 1e-6));
  const sc = Math.max(0.2, Math.min(sc0, 12)), td = Math.max(6, s.t * sc), Rd = Math.max(4, s.R * sc), ex = td > s.t * sc + 0.5 || Rd > s.R * sc + 0.5;
  const os = Math.tan(A / 2) * (Rd + td), ad = Math.max(8, L1 * sc - os), bd = Math.max(8, L2 * sc - os);
  // place: virtual sharp V; outer face of flange 1 at y = by
  const by = 210, Cx = 60 + ad, Cy = by - (Rd + td), pe = -Math.PI / 2 + A; // C is the bend centre in screen coords (y down → flip with -)
  const S = (r, ph) => [Cx + r * Math.cos(ph), Cy - r * Math.sin(ph)], dir = [Math.cos(A), -Math.sin(A)];
  const iS = S(Rd, -Math.PI / 2), oS = S(Rd + td, -Math.PI / 2), iE = S(Rd, pe), oE = S(Rd + td, pe);
  const iF = [iE[0] + dir[0] * bd, iE[1] + dir[1] * bd], oF = [oE[0] + dir[0] * bd, oE[1] + dir[1] * bd];
  const large = A > Math.PI ? 1 : 0;
  const body = `M${P2(Cx - ad, by)} L${P2(oS[0], oS[1])} A${Rd + td} ${Rd + td} 0 ${large} 0 ${P2(oE[0], oE[1])} L${P2(oF[0], oF[1])} L${P2(iF[0], iF[1])} L${P2(iE[0], iE[1])} A${Rd} ${Rd} 0 ${large} 1 ${P2(iS[0], iS[1])} L${P2(Cx - ad, by - td)} Z`;
  k.push(sv('path', { d: body, fill: '#7f8b99', stroke: INK, 'stroke-width': 0.8, 'stroke-linejoin': 'round' }));
  // stretched outside, squeezed inside, neutral axis between
  const rn = Rd + c.K * td, nS = S(rn, -Math.PI / 2), nE = S(rn, pe);
  k.push(sv('path', { d: `M${P2(oS[0], oS[1])} A${Rd + td} ${Rd + td} 0 ${large} 0 ${P2(oE[0], oE[1])}`, fill: 'none', stroke: RED, 'stroke-width': 2.4 }),
    sv('path', { d: `M${P2(iS[0], iS[1])} A${Rd} ${Rd} 0 ${large} 0 ${P2(iE[0], iE[1])}`, fill: 'none', stroke: BLUE, 'stroke-width': 2.4 }),
    sv('path', { d: `M${P2(Cx - ad, by - c.K * td)} L${P2(nS[0], nS[1])} A${rn} ${rn} 0 ${large} 0 ${P2(nE[0], nE[1])} L${P2(nE[0] + dir[0] * bd, nE[1] + dir[1] * bd)}`, fill: 'none', stroke: AMBER, 'stroke-width': 1.3, 'stroke-dasharray': '5 3' }));
  // strain along the bend: little dots slide outwards on the outside face and inwards on the inside face
  k.push(...MO.dots(`M${P2(...S(Rd + td - 1.5, -Math.PI / 2 + A * 0.5))} A${Rd + td - 1.5} ${Rd + td - 1.5} 0 0 0 ${P2(...S(Rd + td - 1.5, -Math.PI / 2 + A * 0.95))}`, { n: 2, dur: 2.4, r: 1.6, c: '#ffd0c8', fade: '0;1;0' }),
    ...MO.dots(`M${P2(...S(Rd + td - 1.5, -Math.PI / 2 + A * 0.5))} A${Rd + td - 1.5} ${Rd + td - 1.5} 0 0 1 ${P2(...S(Rd + td - 1.5, -Math.PI / 2 + A * 0.05))}`, { n: 2, dur: 2.4, r: 1.6, c: '#ffd0c8', fade: '0;1;0' }));
  // virtual sharp and outside dimensions
  const Vx = Cx + os, Vy = by;
  k.push(ln(oS[0], by, Vx + 14, by, { c: DIM, d: '3 3' }), ln(oE[0], oE[1], Vx - dir[0] * 14, Vy - dir[1] * 14, { c: DIM, d: '3 3' }), sv('circle', { cx: Vx, cy: Vy, r: 2.6, fill: INK }));
  k.push(...dimL(Cx - ad, by + 16, Vx, by + 16), T((Cx - ad + Vx) / 2, by + 30, `L1 ${fmt(L1, 1)}`, { c: INK, s: 11, h: 1 }));
  const nrm = [Math.sin(A), Math.cos(A)], off = 18, e2 = [Vx + dir[0] * L2 * sc, Vy + dir[1] * L2 * sc];
  k.push(...dimL(Vx + nrm[0] * off, Vy + nrm[1] * off, e2[0] + nrm[0] * off, e2[1] + nrm[1] * off), T((Vx + e2[0]) / 2 + nrm[0] * (off + 12) + 6, (Vy + e2[1]) / 2 + nrm[1] * (off + 12), `L2 ${fmt(L2, 1)}`, { a: 'start', c: INK, s: 11, h: 1 }));
  k.push(ln(Cx, Cy, iS[0], iS[1], { c: DIM, d: '2 3' }), T(Cx - 8, Cy + Rd / 2 + 4, `R${fmt(s.R, 1)}`, { a: 'end', s: 10.5, c: INK, h: 1 }));
  k.push(T(Cx - ad + 8, by - td - 8, `t ${fmt(s.t, 1)}`, { a: 'start', s: 10.5, c: INK, h: 1 }));
  // legend
  const lx = 412; k.push(ln(lx, 58, lx + 18, 58, { c: RED, w: 2.4 }), T(lx + 24, 62, 'outside: stretched', { a: 'start', s: 10 }), ln(lx, 76, lx + 18, 76, { c: BLUE, w: 2.4 }), T(lx + 24, 80, 'inside: squeezed', { a: 'start', s: 10 }),
    ln(lx, 94, lx + 18, 94, { c: AMBER, w: 1.3, d: '5 3' }), T(lx + 24, 98, `neutral axis K = ${fmt(c.K, 2)}`, { a: 'start', s: 10 }), T(lx, 116, `OSSB ${fmt(c.OSSB, 2)} mm`, { a: 'start', s: 10 }), ex ? T(lx, 134, 'thickness drawn larger', { a: 'start', s: 9.5 }) : null);
  // flat pattern: flange a, bend zone BA, flange b
  const fy = 262, tot = Math.max(1e-6, c.a + c.BA + c.b), fs = Math.min(520 / tot, 10), fx = 40, wa = Math.max(0, c.a) * fs, wb = c.BA * fs, wc = Math.max(0, c.b) * fs;
  k.push(T(16, fy - 14, 'Flat pattern', { a: 'start', c: INK, w: 600, s: 11 }));
  k.push(sv('rect', { x: fx, y: fy, width: wa, height: 18, fill: '#7f8b99' }), sv('rect', { x: fx + wa, y: fy, width: Math.max(1.5, wb), height: 18, fill: AMBER, 'fill-opacity': 0.55 }), sv('rect', { x: fx + wa + wb, y: fy, width: wc, height: 18, fill: '#7f8b99' }),
    ln(fx + wa + wb / 2, fy - 4, fx + wa + wb / 2, fy + 22, { c: INK, d: '4 2' }), sv('rect', { x: fx, y: fy, width: wa + wb + wc, height: 18, fill: 'none', stroke: INK, 'stroke-width': 0.8 }));
  k.push(T(fx + wa / 2, fy + 36, fmt(c.a, 2), { s: 10 }), T(fx + wa + wb / 2, fy + 50, `BA ${fmt(c.BA, 2)}`, { s: 10, c: AMBER }), T(fx + wa + wb + wc / 2, fy + 36, fmt(c.b, 2), { s: 10 }));
  k.push(...dimL(fx, fy + 62, fx + wa + wb + wc, fy + 62), T(fx + (wa + wb + wc) / 2, fy + 76, `flat length ${fmt(c.flat, 2)} mm`, { c: INK, s: 11, w: 600, h: 1 }));
  k.push(ii(lx + 128, 58, 'smouter'), ii(lx + 170, 94, 'smkfactor'), ii(lx + 104, 112, 'smossb'), ii(fx + wa + wb / 2 + 12, fy - 10, 'smba'));
  return mk(600, 350, 'Bend cross-section with the neutral axis, outside dimensions and the flat pattern', k);
}
function bendCard() {
  const st = state('mech.sheet', Object.assign({ preset: 'bracket' }, BPRE.bracket));
  const I = { mat: sel(st.mat, MATOPT), t: num(st.t, { min: 0.1 }), R: num(st.R, { min: 0 }), A: num(st.A, { min: 1, max: 179 }), L1: num(st.L1, { min: 0.1 }), L2: num(st.L2, { min: 0.1 }), kmode: sel(st.kmode, [['din', 'Estimate from R/t (DIN 6935)'], ['own', 'My own K-factor']]), K: num(st.K, { min: 0.2, max: 0.5 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = bendCalc(st);
    ctl.replaceChildren(controls(field('Material', I.mat), field('Thickness t (mm)', I.t), field('Inside radius R (mm)', I.R), field('Bend angle (°)', I.A, '90 for a square bend; the angle the sheet turns through'),
      field('Flange 1, outside (mm)', I.L1, 'to the virtual sharp'), field('Flange 2, outside (mm)', I.L2), field('K-factor', I.kmode), st.kmode === 'own' ? field('K', I.K, 'from a test bend') : null));
    out.replaceChildren(tiles(tile('Flat length', fmt(c.flat, 2), 'mm', `L1 + L2 − ${fmt(c.BD, 2)}`), tile('Bend allowance', fmt(c.BA, 2), 'mm', 'arc of the neutral axis'), tile('Bend deduction', fmt(c.BD, 2), 'mm', `2 × OSSB − BA`), tile('K-factor', fmt(c.K, 2), '', st.kmode === 'own' ? 'your value' : `R/t = ${fmt(st.R / st.t, 2)}`),
      tile('Smallest inside radius', fmt(c.Rmin, 1), 'mm', `${fmt(c.M[2], 1)} × t across the grain`), tile('Springback', `≈ ${fmt(c.spring, 1)}`, '°', 'overbend by this much'), tile('Hole edge to bend', `≥ ${fmt(c.holeMin, 1)}`, 'mm', '2.5t + R, or the hole distorts'), tile('Bend relief', `${fmt(c.relW, 1)} × ${fmt(c.relD, 1)}`, 'mm', 'width ≥ t, depth ≥ R + t')),
      c.short ? verdict('A flange is shorter than the outside set-back: there is no straight left after the bend. Make the flanges longer or the radius smaller.', 'bad')
        : c.crack ? verdict(`R ${fmt(st.R, 1)} mm is below about ${fmt(c.Rmin, 1)} mm for ${c.M[0]}: expect cracking on the outside of the bend. Use a larger radius, bend across the grain, or anneal first.`, /6082/.test(c.M[0]) ? 'bad' : 'warn')
          : verdict(`Cut the blank ${fmt(c.flat, 2)} mm long and put the bend line ${fmt(c.a + c.BA / 2, 2)} mm from the flange 1 end.`, 'good'));
    fig.replaceChildren(bendSvg(st, c));
  }
  bind('mech.sheet', st, I, render); render();
  return card('Bend allowance and flat pattern', 'K-factor, bend deduction and blank length', presetRow('mech.sheet', st, I, BPRE, render), ctl, fig, out,
    note('BA = θ·(R + K·t), OSSB = tan(θ/2)·(R + t), BD = 2·OSSB − BA, flat = L1 + L2 − BD for dimensions to the outside. K from DIN 6935 is a first estimate: bend a test strip, measure the flanges and work K back, then use it for that material, thickness and tooling.'));
}

// =====================================================================
// PRESS BRAKE: V-die, air-bent radius, minimum flange, force
// =====================================================================
const PPRE = {
  thin: { name: 'Thin enclosure panel', mat: 'ss304', t: 1.2, L: 600, vmode: 'auto', V: 10, how: 'air' },
  bracket: { name: 'Steel bracket', mat: 'mild', t: 3, L: 150, vmode: 'auto', V: 24, how: 'air' },
  long: { name: 'Long aluminium channel', mat: 'al5754', t: 2, L: 2500, vmode: 'auto', V: 16, how: 'air' },
  plate: { name: 'Heavy plate', mat: 'hsla', t: 10, L: 1000, vmode: 'auto', V: 100, how: 'air' },
  sharp: { name: 'Sharp bend by bottoming', mat: 'mild', t: 1.5, L: 500, vmode: 'auto', V: 12, how: 'bottom' },
};
const HOW = { air: ['Air bending', 1], bottom: ['Bottoming', 4], coin: ['Coining', 8] };
function brakeCalc(s) {
  const M = SMAT[s.mat] || SMAT.mild, V = s.vmode === 'own' ? s.V : vDie(s.t), H = HOW[s.how] || HOW.air;
  const Fair = 1.33 * M[1] * s.t * s.t * s.L / V; // N, air bending
  const F = Fair * H[1];
  return { M, V, H, Fair, F, kN: F / 1000, tonnes: F / 9806.65, perM: F / 9806.65 / (s.L / 1000), Rair: M[4] * V, bmin: 0.7 * V, ratio: V / s.t };
}
function brakeSvg(s, c) {
  const k = [title(16, 18, `${c.H[0]}: ${fmt(s.t, 1)} mm on a V${fmt(c.V, 0)} die`)];
  const cx = 200, dy = 190, V = 120, half = V / 2, td = Math.max(4, Math.min(10, s.t * 1.2)), Lh = 150, depth = half; // a 90° bend sinks the sheet half the opening
  // die: two blocks with a V between them
  k.push(sv('path', { d: `M${cx - 170} ${dy} L${cx - half - 8} ${dy} L${cx} ${dy + half + 6} L${cx + half + 8} ${dy} L${cx + 170} ${dy} L${cx + 170} ${dy + 60} L${cx - 170} ${dy + 60} Z`, fill: '#4a5566', stroke: INK, 'stroke-width': 0.8 }));
  k.push(...dimL(cx - half, dy + 74, cx + half, dy + 74), T(cx, dy + 88, `V ${fmt(c.V, 0)} mm (${fmt(c.ratio, 0)} × t)`, { s: 10.5, c: INK }));
  // sheet: straight lines from the punch tip through the die shoulders, sinking and rising again
  const sheetD = d => { const ang = Math.atan2(d, half), ux = Math.cos(ang), uy = Math.sin(ang); return `M${P2(cx - Lh * ux, dy - td / 2 + d - Lh * uy)} L${P2(cx, dy - td / 2 + d)} L${P2(cx + Lh * ux, dy - td / 2 + d - Lh * uy)}`; };
  const vals = [0, depth * 0.55, depth, depth, depth * 0.94, 0], kt = '0;0.3;0.5;0.62;0.72;1';
  const sheet = sv('path', { d: sheetD(MO.still() ? depth : 0), fill: 'none', stroke: '#b9c3cf', 'stroke-width': td, 'stroke-linejoin': 'round' });
  MO.anim(sheet, 'd', vals.map(sheetD), 5, { kt, mode: 'linear' }); k.push(sheet);
  // punch: a wedge whose tip follows the sheet
  const punch = sv('g', {}, sv('path', { d: `M${cx - 26} ${dy - 150} L${cx + 26} ${dy - 150} L${cx + 26} ${dy - 70} L${cx} ${dy - td - 2} L${cx - 26} ${dy - 70} Z`, fill: '#8a96a8', stroke: INK, 'stroke-width': 0.8 }), sv('rect', { x: cx - 40, y: dy - 172, width: 80, height: 22, rx: 3, fill: '#5d6878', stroke: INK, 'stroke-width': 0.8 }));
  if (MO.still()) punch.setAttribute('transform', `translate(0 ${depth})`);
  else punch.append(sv('animateTransform', { attributeName: 'transform', type: 'translate', values: vals.map(v => `0 ${v.toFixed(1)}`).join(';'), keyTimes: kt, dur: '5s', repeatCount: 'indefinite', calcMode: 'linear' }));
  k.push(punch);
  const fa = MO.pulse(sv('g', {}, ...arrow(cx + 70, dy - 166, cx + 70, dy - 120, RED, 2.4)), 1.25); k.push(fa, T(cx + 80, dy - 146, `${fmt(c.tonnes, c.tonnes < 10 ? 1 : 0)} t`, { a: 'start', s: 12, c: INK, w: 600, h: 1 }), T(cx + 80, dy - 132, `${fmt(c.kN, c.kN < 10 ? 1 : 0)} kN`, { a: 'start', s: 10 }));
  k.push(T(cx - 160, dy - 18, 'sheet', { a: 'start', s: 10 }), T(cx - 160, dy + 30, 'die', { a: 'start', s: 10, c: INK }), T(cx - 46, dy - 157, 'punch', { a: 'end', s: 10, c: INK }));
  // side numbers
  const x2 = 410;
  k.push(T(x2, 60, 'Air-bent inside radius', { a: 'start', s: 10 }), T(x2, 76, `≈ ${fmt(c.Rair, 1)} mm`, { a: 'start', s: 12, c: INK, w: 600 }), T(x2, 102, 'Shortest flange', { a: 'start', s: 10 }), T(x2, 118, `≈ ${fmt(c.bmin, 1)} mm`, { a: 'start', s: 12, c: INK, w: 600 }),
    T(x2, 144, 'Force per metre', { a: 'start', s: 10 }), T(x2, 160, `${fmt(c.perM, 1)} t/m`, { a: 'start', s: 12, c: INK, w: 600 }));
  k.push(ii(cx - half - 26, dy + 20, 'smvdie'), ii(cx + 134, dy - 150, 'smforce'), ii(x2 + 150, 64, 'smairr'), ii(x2 + 110, 106, 'smflange'));
  return mk(600, 286, 'Press brake bending a sheet in a V-die', k);
}
function brakeCard() {
  const st = state('mech.brake', Object.assign({ preset: 'bracket' }, PPRE.bracket));
  const I = { mat: sel(st.mat, MATOPT), t: num(st.t, { min: 0.1 }), L: num(st.L, { min: 1 }), vmode: sel(st.vmode, [['auto', 'Rule of thumb (8t, 10t, 12t)'], ['own', 'My die']]), V: num(st.V, { min: 1 }), how: sel(st.how, Object.entries(HOW).map(([k, h]) => [k, h[0]])) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = brakeCalc(st);
    ctl.replaceChildren(controls(field('Material', I.mat), field('Thickness t (mm)', I.t), field('Bend length (mm)', I.L), field('V-die opening', I.vmode), st.vmode === 'own' ? field('V (mm)', I.V) : null, field('Method', I.how)));
    out.replaceChildren(tiles(tile('Bending force', fmt(c.tonnes, c.tonnes < 10 ? 1 : 0), 't', `${fmt(c.kN, 0)} kN`), tile('V-die', fmt(c.V, 0), 'mm', `${fmt(c.ratio, 1)} × t`), tile('Inside radius (air)', `≈ ${fmt(c.Rair, 1)}`, 'mm', `${fmt(c.M[4], 2)} × V`), tile('Shortest flange', `≈ ${fmt(c.bmin, 1)}`, 'mm', '≈ 0.7 × V')),
      c.ratio < 6 ? verdict('The V-die is narrow for this thickness: force rises fast and the sheet can mark or crack. Use at least 6 × t.', 'warn') : c.ratio > 14 ? verdict('A wide V-die gives a large, loose radius and long minimum flange; fine for heavy plate, poor for small parts.', 'warn') : null,
      note(`${c.H[0]} needs about ${fmt(c.H[1], 0)}× the air-bending force. Check the machine rating per metre as well as in total: a short, heavy bend can overload the tooling even when the press has capacity. Do not concentrate a big load at one end of the bed.`));
    fig.replaceChildren(brakeSvg(st, c));
  }
  bind('mech.brake', st, I, render); render();
  return card('Press brake', 'V-die, inside radius, shortest flange and bending force', presetRow('mech.brake', st, I, PPRE, render), ctl, fig, out,
    note('Air bending F ≈ 1.33·Rm·t²·L / V, with Rm in MPa and lengths in mm (newtons). In air bending the punch never bottoms: the angle comes from how deep it goes and the radius from the V opening, about 0.13–0.2 × V. Bottoming and coining press the sheet to the die angle and need several times the force.'));
}

// =====================================================================
// REFERENCE
// =====================================================================
function refCard() {
  return card('Sheet metal reference', 'radii, K-factors, features near bends and good practice',
    h4('Material guide (90° bend, across the grain)'),
    table(['Material', 'Smallest R', 'Springback', 'Rm (MPa)'], Object.values(SMAT).map(m => [m[0], `${fmt(m[2], 1)} t`, `${fmt(m[3], 1)}°`, m[1]])),
    h4('Typical K-factors'),
    table(['R / t', 'K (air bending)', 'Note'], [['< 1', '0.30–0.35', 'sharp bends: the neutral axis moves in'], ['1–3', '0.38–0.45', 'most brackets and enclosures'], ['> 3', '0.45–0.50', 'large radii: close to mid-thickness'], ['Bottomed', '0.40–0.42', 'K is steadier, angle repeats better']]),
    h4('Features near a bend'),
    table(['Feature', 'Keep at least', 'Why'], [['Hole edge to bend', '2.5 t + R', 'holes go oval if too close'], ['Slot parallel to bend', '4 t + R', 'long slots pull'], ['Bend relief', 'width t, depth R + t', 'stops tearing at the corner'], ['Flange length', '≈ 0.7 × V (air)', 'shorter falls into the die'], ['Bend to bend (U channel)', 'die width + clearance', 'the first flange must clear the tool'], ['Hem (folded edge)', 'inside gap 0–t, flange ≥ 4 t', 'closed hems crack in hard tempers']]),
    h4('Good practice'),
    list(['Bend across the rolling direction where you can: along it, the outside cracks at larger radii.', 'Keep the same inside radius on every bend of a part, and choose one your shop already has tools for.', 'Dimension to the outside of flanges and say which side: it matches what the operator measures.', 'Galvanised and pre-painted sheet need larger radii: the coating cracks before the steel.', '6082-T6 and 7075-T6 crack easily: bend in the T4 or O temper and age afterwards, or use 5754 / 5052.']),
    note('First estimates for air bending on a press brake. Gauge to thickness and stock sizes are on the Reference tab; the shop\'s own test bends beat any table.'));
}

$('#view-sheet')?.replaceChildren(grid(col(bendCard()), col(brakeCard(), refCard())));
window.CMS.sheet = { bendCalc, brakeCalc, kDin, vDie, SMAT };
})();
