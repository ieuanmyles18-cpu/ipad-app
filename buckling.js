/* Mechanical: Buckling tab. Columns and struts (Euler with the Johnson parabola for short columns, end conditions,
   secant formula for a crooked or offset load), flat plates and panels (compression and shear), and thin cylinders
   (axial load with the NASA SP-8007 knockdown, external pressure / vacuum by Windenburg–Trilling).
   Classical formulas as first estimates: design codes (EN 1993, AISC 360, EN 13445, ASME VIII) and tests take precedence. */
(() => {
'use strict';
const MO = window.CMS.mo;
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

// ---------- drawing helpers (same look as the other modes) ----------
const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', BLUE = '#5aa0ff', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', HOT = '#ff6b4a', COLD = '#4f9dff';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s, h: 1 })];
}
let gid = 0;
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const MATK = new Set(['mat', 'E', 'sy', 'nu']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets geometry and loads; material is chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const sfCol = sf => sf >= 2 ? GREEN : sf >= 1.2 ? AMBER : RED;
const kN = n => Math.abs(n) >= 1e6 ? [fmt(n / 1e6, 2), 'MN'] : Math.abs(n) >= 1000 ? [fmt(n / 1000, Math.abs(n) >= 1e5 ? 0 : 2), 'kN'] : [fmt(n, 0), 'N'];
const sfVerdict = (sf, what) => sf < 1 ? verdict(`Buckles: the load is ${fmt(1 / sf, 2)} × the ${what}. Shorten, stiffen, brace or change the section.`, 'bad') : sf < 1.5 ? verdict(`Safety factor ${fmt(sf, 2)} on buckling: too little for most work. Buckling is sudden and sensitive to imperfections; 2–3 is usual for struts.`, 'warn') : sf < 2 ? verdict(`Safety factor ${fmt(sf, 2)}: acceptable only where loads, imperfections and end conditions are well known.`, 'warn') : verdict(`Safety factor ${fmt(sf, 2)} on buckling.`, 'good');

// ---------- materials: the Mechanical materials list fills E and yield; both stay editable ----------
let MATS = [];
// typical laminate values for buckling (compressive strength as the 'yield'); replace with your laminate's data
const COMPS = [{ id: 'cfrp-ud', name: 'Carbon tube, mostly 0° (pultruded or roll-wrapped)', group: 'Composite (typical)', E: 110, ys: 500, nu: 0.3 }, { id: 'cfrp-qi', name: 'Carbon/epoxy quasi-isotropic', group: 'Composite (typical)', E: 50, ys: 400, nu: 0.3 }, { id: 'gfrp', name: 'Glass/epoxy woven', group: 'Composite (typical)', E: 22, ys: 300, nu: 0.15 }];
const ready = fetch('data/materials.json').then(r => r.json()).then(m => { MATS = m.items.map(i => ({ id: i.id, name: i.name, group: i.group, E: i.properties.modulus_GPa?.value, ys: i.properties.yield_MPa?.value, nu: i.properties.poisson?.value })).filter(x => x.E).concat(COMPS); }).catch(() => {});
function matPick(st, I, render) {
  const s = sel(st.mat || 'custom', [['custom', 'Type E and yield below']]);
  ready.then(() => { const groups = [...new Set(MATS.map(m => m.group))]; s.replaceChildren(U.opt('custom', 'Type E and yield below', st.mat === 'custom'), ...groups.map(g => el('optgroup', { label: g }, MATS.filter(m => m.group === g).map(m => U.opt(m.id, `${m.name} · ${m.E} GPa${m.ys ? ` · ${m.ys} MPa` : ''}`, m.id === st.mat))))); });
  s.addEventListener('change', () => { st.mat = s.value; const m = MATS.find(x => x.id === s.value); if (m) { st.E = m.E; I.E.value = m.E; if (m.ys) { st.sy = m.ys; I.sy.value = m.ys; } if (m.nu && I.nu) { st.nu = m.nu; I.nu.value = m.nu; } } render(); });
  return s;
}

// ================= columns and struts =================
// section properties about both axes; buckling goes about the weaker one (smallest I)
function secProps(s) {
  let A, Ix, Iy, cx, cy;
  if (s.shape === 'round') { A = Math.PI / 4 * s.d ** 2; Ix = Iy = Math.PI / 64 * s.d ** 4; cx = cy = s.d / 2; }
  else if (s.shape === 'tube') { const di = Math.max(0, s.d - 2 * s.t); A = Math.PI / 4 * (s.d ** 2 - di ** 2); Ix = Iy = Math.PI / 64 * (s.d ** 4 - di ** 4); cx = cy = s.d / 2; }
  else if (s.shape === 'rect') { A = s.b * s.h; Ix = s.b * s.h ** 3 / 12; Iy = s.h * s.b ** 3 / 12; cx = s.h / 2; cy = s.b / 2; }
  else if (s.shape === 'box') { const bi = Math.max(0, s.b - 2 * s.t), hi = Math.max(0, s.h - 2 * s.t); A = s.b * s.h - bi * hi; Ix = (s.b * s.h ** 3 - bi * hi ** 3) / 12; Iy = (s.h * s.b ** 3 - hi * bi ** 3) / 12; cx = s.h / 2; cy = s.b / 2; }
  else { const hw = Math.max(0, s.h - 2 * s.tf); A = 2 * s.b * s.tf + hw * s.tw; Ix = (s.b * s.h ** 3 - (s.b - s.tw) * hw ** 3) / 12; Iy = 2 * s.tf * s.b ** 3 / 12 + hw * s.tw ** 3 / 12; cx = s.h / 2; cy = s.b / 2; }
  const weakY = Iy < Ix, I = Math.min(Ix, Iy);
  return { A, Ix, Iy, I, r: Math.sqrt(I / A), c: weakY ? cy : cx, weakY, round: s.shape === 'round' || s.shape === 'tube' };
}
// effective length factors: theoretical, and the larger design values recommended for real (imperfect) end fixity (AISC 360 Commentary)
const ENDS = {
  pp: { name: 'Pinned – pinned', K: 1, Kd: 1, ex: 'struts with pin or ball ends, truss members' },
  fp: { name: 'Fixed – pinned', K: 0.699, Kd: 0.8, ex: 'column fixed at the base, held at the top' },
  ff: { name: 'Fixed – fixed', K: 0.5, Kd: 0.65, ex: 'welded both ends, no sway' },
  fr: { name: 'Fixed – free (flagpole)', K: 2, Kd: 2.1, ex: 'cantilever post, screw jack, mast' },
};
const BETA_FP = 4.493409, fpRaw = x => Math.sin(BETA_FP * x) - BETA_FP * x + BETA_FP * (1 - Math.cos(BETA_FP * x)), FP_PEAK = Math.max(...Array.from({ length: 1001 }, (_, i) => fpRaw(i / 1000)));
const modeShape = (ends, x) => ends === 'pp' ? Math.sin(Math.PI * x) : ends === 'ff' ? (1 - Math.cos(2 * Math.PI * x)) / 2 : ends === 'fr' ? 1 - Math.cos(Math.PI * x / 2)
  : fpRaw(x) / FP_PEAK; // fixed at x = 0, pinned at x = 1
function colCalc(s) {
  const p = secProps(s), E = s.E * 1000, sy = s.sy, K = s.kb === 'design' ? ENDS[s.ends].Kd : ENDS[s.ends].K, Le = K * s.L, lam = Le / p.r, Cc = Math.PI * Math.sqrt(2 * E / sy);
  const se = Math.PI ** 2 * E / lam ** 2, euler = lam >= Cc, scr = euler ? se : sy - sy ** 2 / (4 * Math.PI ** 2 * E) * lam ** 2;
  const Pcr = scr * p.A, P = s.P * 1000, sa = P / p.A, sf = Pcr / P;
  const arg = Le / (2 * p.r) * Math.sqrt(Math.max(0, sa) / E), smax = arg >= Math.PI / 2 ? Infinity : sa * (1 + s.e * p.c / p.r ** 2 / Math.cos(arg)); // secant formula
  return { ...p, E, sy, K, Le, lam, Cc, se, scr, euler, Pcr, P, sa, sf, smax, PE: se * p.A };
}
const CPRE = {
  strut: { name: 'Tube strut, pinned', shape: 'tube', d: 25, t: 1.5, b: 40, h: 40, tf: 8, tw: 5, L: 600, ends: 'pp', kb: 'design', mat: '6082-t6', E: 70, sy: 270, P: 5, e: 0.6 },
  jack: { name: 'Screw jack / pushrod', shape: 'round', d: 16, t: 2, b: 40, h: 40, tf: 8, tw: 5, L: 400, ends: 'fr', kb: 'design', mat: 'custom', E: 200, sy: 350, P: 3, e: 0.4 },
  column: { name: 'I column', shape: 'I', d: 100, t: 5, b: 150, h: 150, tf: 10, tw: 7, L: 4000, ends: 'pp', kb: 'design', mat: 'custom', E: 210, sy: 275, P: 300, e: 4 },
  leg: { name: 'Box-section stand leg', shape: 'box', d: 40, t: 3, b: 40, h: 40, tf: 8, tw: 5, L: 900, ends: 'fr', kb: 'design', mat: 'custom', E: 200, sy: 235, P: 8, e: 0.9 },
  boom: { name: 'Thin tube boom', shape: 'tube', d: 20, t: 1, b: 40, h: 40, tf: 8, tw: 5, L: 1000, ends: 'pp', kb: 'theory', mat: 'custom', E: 110, sy: 500, P: 1, e: 1 },
};
const SHAPES = [['round', 'Solid round'], ['tube', 'Round tube'], ['rect', 'Solid rectangle'], ['box', 'Box section (RHS / SHS)'], ['I', 'I or H section']];
function sectionSvg(s, p, cx, cy, box) {
  const k = [], big = Math.max(s.shape === 'round' || s.shape === 'tube' ? s.d : Math.max(s.b, s.h), 1), sc = box / big, F = { fill: '#56657c', stroke: STEEL, 'stroke-width': 1.2 };
  if (s.shape === 'round') k.push(sv('circle', { cx, cy, r: s.d / 2 * sc, ...F }));
  else if (s.shape === 'tube') k.push(sv('circle', { cx, cy, r: s.d / 2 * sc, ...F }), sv('circle', { cx, cy, r: Math.max(0, s.d / 2 - s.t) * sc, fill: 'var(--panel, #15181d)', stroke: STEEL }));
  else if (s.shape === 'rect') k.push(sv('rect', { x: cx - s.b / 2 * sc, y: cy - s.h / 2 * sc, width: s.b * sc, height: s.h * sc, ...F }));
  else if (s.shape === 'box') k.push(sv('rect', { x: cx - s.b / 2 * sc, y: cy - s.h / 2 * sc, width: s.b * sc, height: s.h * sc, ...F }), sv('rect', { x: cx - (s.b / 2 - s.t) * sc, y: cy - (s.h / 2 - s.t) * sc, width: Math.max(0, s.b - 2 * s.t) * sc, height: Math.max(0, s.h - 2 * s.t) * sc, fill: 'var(--panel, #15181d)', stroke: STEEL }));
  else { const w = s.b * sc, h = s.h * sc, tf = Math.max(1.5, s.tf * sc), tw = Math.max(1.5, s.tw * sc); k.push(sv('path', { d: `M${cx - w / 2} ${cy - h / 2} h${w} v${tf} h${-(w - tw) / 2} v${h - 2 * tf} h${(w - tw) / 2} v${tf} h${-w} v${-tf} h${(w - tw) / 2} v${-(h - 2 * tf)} h${-(w - tw) / 2} Z`, ...F })); }
  // the weak axis (dashed) and the direction it bends (arrows across it)
  const ext = box / 2 + 10;
  if (p.round) k.push(ln(cx - ext, cy, cx + ext, cy, { c: AMBER, d: '5 3', w: 1.2 }));
  else if (p.weakY) k.push(ln(cx, cy - ext, cx, cy + ext, { c: AMBER, d: '5 3', w: 1.2 }), ...arrow(cx + 6, cy + ext + 4, cx + 22, cy + ext + 4, AMBER, 1.2));
  else k.push(ln(cx - ext, cy, cx + ext, cy, { c: AMBER, d: '5 3', w: 1.2 }), ...arrow(cx + ext + 4, cy - 6, cx + ext + 4, cy - 22, AMBER, 1.2));
  return k;
}
function supportSvg(kind, x, y, up) { // kind: fixed | pin | free; up = support above the end (top of the column)
  const k = [], d = up ? -1 : 1;
  if (kind === 'fixed') { k.push(sv('rect', { x: x - 26, y: up ? y - 12 : y, width: 52, height: 12, fill: '#3a4556', stroke: STEEL })); for (let i = 0; i < 6; i++) k.push(ln(x - 24 + i * 9, y + d * 12, x - 30 + i * 9, y + d * 20, { c: STEEL })); }
  else if (kind === 'pin') { k.push(sv('circle', { cx: x, cy: y + d * 4, r: 4, fill: 'none', stroke: STEEL, 'stroke-width': 1.5 }), sv('polygon', { points: `${x},${y + d * 8} ${x - 12},${y + d * 24} ${x + 12},${y + d * 24}`, fill: 'none', stroke: STEEL, 'stroke-width': 1.3 }), ln(x - 18, y + d * 24, x + 18, y + d * 24, { c: STEEL }));
    if (up) k.push(ln(x - 16, y + 8, x - 16, y - 30, { c: '#5b6676' }), ln(x + 16, y + 8, x + 16, y - 30, { c: '#5b6676' })); } // guides: free to slide down, held sideways
  return k;
}
function columnCard() {
  const st = state('mech.buckcol', Object.assign({ preset: 'strut' }, CPRE.strut));
  const I = { shape: sel(st.shape, SHAPES), d: num(st.d, { min: 0.1 }), t: num(st.t, { min: 0.01 }), b: num(st.b, { min: 0.1 }), h: num(st.h, { min: 0.1 }), tf: num(st.tf, { min: 0.1 }), tw: num(st.tw, { min: 0.1 }),
    L: num(st.L, { min: 1 }), ends: sel(st.ends, Object.entries(ENDS).map(([k, v]) => [k, v.name])), kb: sel(st.kb, [['design', 'Design values (real end fixity)'], ['theory', 'Theoretical values']]), E: num(st.E, { min: 0.01 }), sy: num(st.sy, { min: 1 }), P: num(st.P, { min: 0.0001 }), e: num(st.e, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div'), mp = matPick(st, I, () => render());
  function render() {
    const s = st.shape, c = colCalc(st), en = ENDS[st.ends];
    ctl.replaceChildren(controls(field('Material', mp), field('E (GPa)', I.E), field('Yield (MPa)', I.sy, '0.2% proof for aluminium; compressive strength for composites'), field('Section', I.shape), s === 'round' || s === 'tube' ? field('Outside diameter (mm)', I.d) : field('Width b (mm)', I.b), s === 'round' || s === 'tube' ? null : field('Depth h (mm)', I.h),
      s === 'tube' || s === 'box' ? field('Wall t (mm)', I.t) : null, s === 'I' ? field('Flange tf (mm)', I.tf) : null, s === 'I' ? field('Web tw (mm)', I.tw) : null,
      field('Length L (mm)', I.L, 'between the end supports'), field('Ends', I.ends, en.ex), field('Effective length factor', I.kb),
      field('Axial load (kN)', I.P), field('Crookedness or load offset e (mm)', I.e, 'L/1000 is typical for straight stock')));
    const yieldPct = c.smax / c.sy * 100;
    out.replaceChildren(tiles(tile('Buckling load', ...kN(c.Pcr), c.euler ? 'Euler (slender)' : 'Johnson (short: yield and buckling mix)'), tile('Safety factor', fmt(c.sf, 2), '', `load ${kN(c.P).join(' ')}`), tile('Slenderness KL/r', fmt(c.lam, 0), '', `changes over at ${fmt(c.Cc, 0)}`),
      tile('Effective length', fmt(c.Le, 0), 'mm', `K = ${c.K}`), tile('Radius of gyration r', fmt(c.r, 2), 'mm', `I min ${fmt(c.I, 0)} mm⁴`), tile('Peak stress with offset', isFinite(c.smax) ? fmt(c.smax, 0) : '∞', 'MPa', isFinite(c.smax) ? `${fmt(yieldPct, 0)}% of yield (secant)` : 'buckles')),
      sfVerdict(c.sf, 'buckling load'),
      isFinite(c.smax) && c.smax > c.sy && c.sf >= 1 ? verdict(`With ${st.e} mm of crookedness or offset the peak stress reaches yield before the buckling load: straighten the part, centre the load, or use a stiffer section.`, 'warn') : null,
      c.lam > 200 ? note('Slenderness over 200: very flexible; steel codes limit main compression members to about 200 so they are not damaged in handling.') : null,
      !c.round ? note(`It buckles about the ${c.weakY ? 'minor (y) axis, sideways across the width b' : 'major axis'}: bracing in that direction at mid-length halves its effective length there.`) : null);
    // ---- figure: column with its supports, the buckled shape and the effective length; section on the right ----
    const k = [title(16, 18, `${en.name}: buckled shape`)], X = 150, yb = 226, yt = 62, Hc = yb - yt, amp = 38, col = sfCol(c.sf);
    const baseKind = 'fixed', topKind = st.ends === 'pp' ? 'pin' : st.ends === 'fp' ? 'pin' : st.ends === 'ff' ? 'fixed' : 'free';
    const botKind = st.ends === 'pp' ? 'pin' : baseKind;
    k.push(ln(X, yb, X, yt, { c: '#5b6676', d: '4 4' }));
    const pts = Array.from({ length: 41 }, (_, i) => { const x = i / 40; return [X + amp * modeShape(st.ends, x), yb - x * Hc]; });
    // the buckled shape breathes between a small and the full deflection, the free top (if any) moving with it
    const shape = f => Array.from({ length: 41 }, (_, i) => { const x = i / 40; return `${(X + f * amp * modeShape(st.ends, x)).toFixed(1)},${(yb - x * Hc).toFixed(1)}`; }).join(' ');
    k.push(MO.anim(sv('polyline', { points: pts.map(q => q.join(',')).join(' '), fill: 'none', stroke: col, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-opacity': 0.9 }), 'points', [shape(1), shape(0.55), shape(1)], 2.6, { kt: '0;0.5;1', mode: 'spline', ks: true }));
    const tx = X + amp * modeShape(st.ends, 1), topG = [supportSvg(topKind, tx, yt, true), arrow(tx, 26, tx, topKind === 'fixed' ? yt - 14 : yt - 2, RED, 2.2)];
    k.push(...supportSvg(botKind, X, yb, false), Math.abs(tx - X) > 1 ? MO.tug(topG, -0.45 * (tx - X), 0, 2.6, { kt: '0;0.5;1' }) : MO.tug(topG, 0, 3, 2.6, { kt: '0;0.5;1' }));
    k.push(T(tx + 10, 34, `P = ${kN(c.P).join(' ')}`, { a: 'start', c: INK, s: 11, w: 600 }));
    k.push(...dimL(60, yb, 60, yt, `L ${fmt(st.L, 0)}`, { lx: 54, a: 'end', ly: (yb + yt) / 2 + 4 }));
    // effective length: the part of the shape that behaves like a pinned–pinned column (between inflection points)
    const seg = st.ends === 'pp' ? [0, 1] : st.ends === 'ff' ? [0.25, 0.75] : st.ends === 'fp' ? [0.301, 1] : [0, 1], bx = X + amp + 30;
    k.push(...dimL(bx, yb - seg[0] * Hc, bx, yb - seg[1] * Hc, st.ends === 'fr' ? `KL = ${c.K}L` : `KL = ${c.K}L`, { lx: bx + 7 }));
    if (st.ends === 'fr') k.push(T(bx + 7, yb - Hc / 2 + 50, 'like half of a pinned', { a: 'start', s: 9.5 }), T(bx + 7, yb - Hc / 2 + 62, 'column twice as long', { a: 'start', s: 9.5 }));
    if (st.ends === 'ff' || st.ends === 'fp') for (const f of seg) if (f > 0 && f < 1) k.push(sv('circle', { cx: X + amp * modeShape(st.ends, f), cy: yb - f * Hc, r: 3, fill: INK }));
    // section and results
    k.push(...sectionSvg(st, c, 380, 100, 70), T(380, 160, c.round ? 'any direction (round)' : 'buckles across the dashed axis', { s: 10 }));
    const rx = 452; k.push(T(rx, 64, 'Buckling load', { a: 'start', s: 10.5 }), T(rx, 82, kN(c.Pcr).join(' '), { a: 'start', c: col, s: 15, w: 700 }), T(rx, 104, `safety factor ${fmt(c.sf, 2)}`, { a: 'start', c: INK, s: 11 }),
      T(rx, 124, `KL/r ${fmt(c.lam, 0)} · ${c.euler ? 'Euler' : 'Johnson'}`, { a: 'start', s: 10.5 }), T(300, 214, `${c.euler ? 'slender: buckles elastically, strength of the metal does not help' : 'short: part yield, part buckling'}`, { a: 'start', s: 10 }));
    k.push(ii(X - 34, yb + 4, 'bkends'), ii(bx + 4, (yb - seg[0] * Hc + yb - seg[1] * Hc) / 2 - 26, 'bkleff'), ii(X + amp + 10, yb - Hc * 0.5 - 24, 'bkeuler'), ii(tx - 16, 40, 'bkload'), ii(430, 68, 'bkweak'), ii(rx + 112, 120, 'bkslender'));
    fig.replaceChildren(mk(600, 232, 'Column buckling: shape, effective length and section', k));
    // ---- chart: buckling stress against slenderness ----
    const lmax = Math.max(250, c.lam * 1.4), ls = Array.from({ length: 90 }, (_, i) => 5 + i * (lmax - 5) / 89), cap = c.sy * 1.6;
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Design curve (Johnson, then Euler)', pts: ls.map(l => [l, l >= c.Cc ? Math.PI ** 2 * c.E / l ** 2 : c.sy - c.sy ** 2 / (4 * Math.PI ** 2 * c.E) * l * l]) },
      { label: 'Euler alone', pts: ls.map(l => [l, Math.PI ** 2 * c.E / l ** 2]).filter(q => q[1] <= cap), dash: '5 4' }],
      { xlab: 'Slenderness KL/r', ylab: 'Buckling stress (MPa)', unit: 'MPa', ylo: 0, yhi: cap, H: 210, hlines: [{ y: c.sy, label: 'yield', color: AMBER }], marks: [{ x: c.Cc, label: 'changeover' }], points: [{ x: c.lam, y: Math.min(c.sa, cap), label: 'your stress', a: 'end' }, { x: c.lam, y: Math.min(c.scr, cap), label: 'buckles here', color: RED }] }) || '');
  }
  bind('mech.buckcol', st, I, render); render();
  return card('Columns and struts', 'Euler and Johnson buckling, end conditions, crooked or offset loads', presetRow('mech.buckcol', st, I, CPRE, render), ctl, fig, out, h4('Buckling stress against slenderness'), ch.node, leg,
    note('Euler: Pcr = π²EI / (KL)². Below the changeover slenderness √(2π²E/σy) the Johnson parabola σcr = σy − (σy/2π)²(KL/r)²/E is used instead. The secant formula gives the peak stress for a load e off the centre line. Design codes use curves with imperfection factors (EN 1993-1-1 buckling curves a–d, AISC 360 chapter E); check final designs against them.'));
}

// ================= flat plates and panels =================
// buckling coefficient k against aspect ratio φ = a/b (a along the load, b across)
function kPlate(edges, load, phi) {
  if (load === 'shear') { const r = Math.max(phi, 1 / phi); return edges === 'cl' ? 8.98 + 5.6 / (r * r) : 5.35 + 4 / (r * r); }
  if (edges === 'free') return 0.425 + 1 / (phi * phi); // one half-wave
  let best = Infinity;
  for (let i = 1; i <= 30; i++) { const mu = i / phi, k = edges === 'ss' ? (mu + 1 / mu) ** 2 : mu * mu + 8 / 3 + 16 / (3 * mu * mu); if (k < best) best = k; }
  return best;
}
function halfWaves(edges, load, phi) { if (load === 'shear') return Math.max(1, Math.round(phi * 1.25)); if (edges === 'free') return 1; let best = Infinity, m = 1; for (let i = 1; i <= 30; i++) { const mu = i / phi, k = edges === 'ss' ? (mu + 1 / mu) ** 2 : mu * mu + 8 / 3 + 16 / (3 * mu * mu); if (k < best) { best = k; m = i; } } return m; }
function plateCalc(s) {
  const E = s.E * 1000, phi = s.a / s.b, k = kPlate(s.edges, s.load, phi), m = halfWaves(s.edges, s.load, phi), D = Math.PI ** 2 * E / (12 * (1 - s.nu ** 2)) * (s.t / s.b) ** 2, se = k * D;
  const fy = s.load === 'shear' ? s.sy / Math.sqrt(3) : s.sy, scr = se > fy / 2 ? fy * (1 - fy / (4 * se)) : se; // Johnson plasticity correction
  const sf = scr / s.sig, treq = s.b * Math.sqrt(1.5 * s.sig * 12 * (1 - s.nu ** 2) / (k * Math.PI ** 2 * E)), be = Math.min(s.b, 1.9 * s.t * Math.sqrt(E / s.sy));
  return { E, phi, k, m, se, scr, fy, sf, treq, be, bt: s.b / s.t, plastic: se > fy / 2 };
}
const PPRE = {
  skin: { name: 'Skin panel in compression', load: 'comp', edges: 'ss', a: 300, b: 150, t: 1, mat: '2024-t3', E: 73, nu: 0.33, sy: 345, sig: 40 },
  flange: { name: 'Outstand flange (one free edge)', load: 'comp', edges: 'free', a: 300, b: 25, t: 3, mat: 'custom', E: 200, nu: 0.3, sy: 275, sig: 150 },
  web: { name: 'Beam web in shear', load: 'shear', edges: 'ss', a: 1000, b: 500, t: 6, mat: 'custom', E: 200, nu: 0.3, sy: 275, sig: 60 },
  cover: { name: 'Clamped cover plate', load: 'comp', edges: 'cl', a: 400, b: 200, t: 2, mat: 'custom', E: 200, nu: 0.3, sy: 235, sig: 80 },
};
function plateCard() {
  const st = state('mech.buckplate', Object.assign({ preset: 'skin' }, PPRE.skin));
  const I = { load: sel(st.load, [['comp', 'Compression along a'], ['shear', 'Shear']]), edges: sel(st.edges, [['ss', 'All edges simply supported'], ['cl', 'Long edges clamped'], ['free', 'One long edge free (outstand)']]), a: num(st.a, { min: 1 }), b: num(st.b, { min: 1 }), t: num(st.t, { min: 0.01 }),
    E: num(st.E, { min: 0.01 }), nu: num(st.nu, { min: 0, max: 0.5 }), sy: num(st.sy, { min: 1 }), sig: num(st.sig, { min: 0.001 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div'), mp = matPick(st, I, () => render());
  function render() {
    if (st.load === 'shear' && st.edges === 'free') { st.edges = 'ss'; I.edges.value = 'ss'; }
    const c = plateCalc(st), sh = st.load === 'shear';
    ctl.replaceChildren(controls(field('Material', mp), field('E (GPa)', I.E), field('Poisson\'s ratio', I.nu), field('Yield (MPa)', I.sy), field('Load', I.load), field('Edges', I.edges, sh ? 'free edge not offered for shear' : st.edges === 'free' ? 'flange outstands, angle legs' : 'stiffeners and frames give roughly simple support'), field('Length a (mm)', I.a, sh ? '' : 'along the load'), field(st.edges === 'free' ? 'Outstand width b (mm)' : 'Width b (mm)', I.b, 'between supports'), field('Thickness t (mm)', I.t),
      field(sh ? 'Applied shear stress (MPa)' : 'Applied compressive stress (MPa)', I.sig)));
    out.replaceChildren(tiles(tile(sh ? 'Buckling shear stress' : 'Buckling stress', fmt(c.scr, c.scr < 10 ? 2 : 0), 'MPa', c.plastic ? 'reduced for yield (thick plate)' : 'elastic'), tile('Safety factor', fmt(c.sf, 2)), tile('Coefficient k', fmt(c.k, 2), '', `a/b ${fmt(c.phi, 2)} · ${c.m} half-wave${c.m > 1 ? 's' : ''}`),
      tile('Width to thickness b/t', fmt(c.bt, 0)), tile('Thickness for factor 1.5', fmt(c.treq, 2), 'mm', 'elastic'), !sh && st.edges !== 'free' ? tile('Effective width at yield', fmt(c.be, 1), 'mm', 'still carries load after buckling') : null),
      sfVerdict(c.sf, 'buckling stress'),
      !sh && c.sf < 1 && st.edges !== 'free' ? note(`A buckled panel with supported edges still carries load: near the edges a strip about ${fmt(c.be / 2, 1)} mm wide each side works up to yield (von Kármán effective width). Aircraft skins rely on this; visible buckles may still be unacceptable.`) : null,
      sh && c.sf < 1 ? note('A buckled web can still carry shear as a diagonal tension field if it has stiffeners and flanges to anchor it (tension field action, EN 1993-1-5).') : null);
    // ---- figure: plate with its edges, loads and the buckle pattern ----
    const k = [title(16, 18, sh ? 'Plate in shear: diagonal buckles' : 'Plate in compression: buckle pattern')], aw = 330, bh = 150, scl = Math.min(aw / st.a, bh / st.b), W = st.a * scl, H = st.b * scl, x0 = 70 + (aw - W) / 2, y0 = 44 + (bh - H) / 2, id = 'bp' + (++gid);
    k.push(sv('defs', {}, sv('clipPath', { id }, sv('rect', { x: x0, y: y0, width: W, height: H }))), sv('rect', { x: x0, y: y0, width: W, height: H, fill: '#2b3340' }));
    const g = sv('g', { 'clip-path': `url(#${id})` });
    if (sh) { const n = Math.max(1, c.m), step = W / n; for (let i = 0; i < n + 1; i++) { const cx = x0 + (i + 0.5) * step - step * 0.25; for (const [f, o] of [[1, 0.25], [0.6, 0.4], [0.3, 0.6]]) g.append(sv('ellipse', { cx, cy: y0 + H / 2, rx: Math.hypot(W, H) / n * 0.55 * f, ry: Math.min(step, H) * 0.32 * f, transform: `rotate(-45 ${cx} ${y0 + H / 2})`, fill: i % 2 ? COLD : HOT, 'fill-opacity': o })); } }
    else if (st.edges === 'free') { for (const [f, o] of [[1, 0.25], [0.65, 0.4], [0.35, 0.6]]) g.append(sv('ellipse', { cx: x0 + W / 2, cy: y0, rx: W * 0.5 * f + 4, ry: H * 1.1 * f, fill: HOT, 'fill-opacity': o })); }
    else { const n = c.m, step = W / n; for (let i = 0; i < n; i++) for (const [f, o] of [[1, 0.25], [0.62, 0.4], [0.32, 0.6]]) g.append(sv('ellipse', { cx: x0 + (i + 0.5) * step, cy: y0 + H / 2, rx: step * 0.46 * f, ry: H * 0.44 * f, fill: i % 2 ? COLD : HOT, 'fill-opacity': o })); }
    k.push(g, sv('rect', { x: x0, y: y0, width: W, height: H, fill: 'none', stroke: STEEL }));
    // edges: simple support dashed outline marks, clamped hatching, free plain with a label
    const edge = (x1, y1, x2, y2, kind, nx, ny) => { if (kind === 'free') return [ln(x1, y1, x2, y2, { c: STEEL, w: 1 })]; if (kind === 'ss') return [ln(x1 + nx * 4, y1 + ny * 4, x2 + nx * 4, y2 + ny * 4, { c: STEEL, d: '6 4', w: 1.4 })];
      const r = []; const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(3, Math.floor(L / 9)); for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; r.push(ln(x, y, x + nx * 7 + ny * 4, y + ny * 7 - nx * 4, { c: STEEL })); } return r; };
    const longKind = st.edges === 'ss' ? 'ss' : st.edges === 'cl' ? 'cl' : 'ss';
    k.push(...edge(x0, y0 + H, x0 + W, y0 + H, longKind, 0, 1), ...edge(x0, y0, x0 + W, y0, st.edges === 'free' ? 'free' : longKind, 0, -1), ...edge(x0, y0, x0, y0 + H, 'ss', -1, 0), ...edge(x0 + W, y0, x0 + W, y0 + H, 'ss', 1, 0));
    if (st.edges === 'free') k.push(T(x0 + W / 2, y0 - 8, 'free edge', { s: 10, h: 1 }));
    if (sh) { k.push(MO.tug(arrow(x0 + 10, y0 - 10, x0 + W - 10, y0 - 10, RED, 1.6), 4, 0), MO.tug(arrow(x0 + W - 10, y0 + H + 12, x0 + 10, y0 + H + 12, RED, 1.6), -4, 0), MO.tug(arrow(x0 + W + 12, y0 + H - 10, x0 + W + 12, y0 + 10, RED, 1.6), 0, -4), MO.tug(arrow(x0 - 12, y0 + 10, x0 - 12, y0 + H - 10, RED, 1.6), 0, 4)); }
    else for (let i = 0; i < 4; i++) { const y = y0 + H * (i + 0.5) / 4; k.push(MO.tug(arrow(x0 - 34, y, x0 - 8, y, RED, 1.6), 4, 0), MO.tug(arrow(x0 + W + 34, y, x0 + W + 8, y, RED, 1.6), -4, 0)); }
    k.push(...dimL(x0, y0 + H + 28, x0 + W, y0 + H + 28, `a ${fmt(st.a, 0)} mm`, { ly: y0 + H + 42 }), T(x0 - (sh ? 20 : 40), y0 + H / 2 + 4, `b ${fmt(st.b, 0)}`, { a: 'end', s: 10.5, c: INK }));
    const rx = 440; k.push(T(rx, 60, `t ${st.t} mm · b/t ${fmt(c.bt, 0)}`, { a: 'start', s: 10.5 }), T(rx, 84, `k = ${fmt(c.k, 2)}`, { a: 'start', c: INK, s: 12, w: 600 }), T(rx, 108, sh ? 'buckles at τ =' : 'buckles at σ =', { a: 'start', s: 10.5 }), T(rx, 126, `${fmt(c.scr, c.scr < 10 ? 2 : 0)} MPa`, { a: 'start', c: sfCol(c.sf), s: 15, w: 700 }), T(rx, 146, `applied ${st.sig} MPa`, { a: 'start', s: 10.5 }),
      T(rx, 172, sh ? 'red and blue:' : `${c.m} half-wave${c.m > 1 ? 's' : ''} along a`, { a: 'start', s: 10 }), T(rx, 186, sh ? 'bulges out and in' : 'red out, blue in', { a: 'start', s: 10 }));
    k.push(ii(x0 + W / 2, y0 + H / 2, sh ? 'bkshear' : 'bkplate'), ii(rx + 80, 80, 'bkkfac'), ii(x0 + W + 18, y0 + H + 28, 'bkedge'), ii(rx + (sh ? 112 : 96), 182, 'bkhalf'));
    fig.replaceChildren(mk(600, 252, 'Plate buckling pattern', k));
    // ---- chart: k against a/b ----
    const ps = Array.from({ length: 120 }, (_, i) => 0.3 + i * 4.7 / 119), kmin = kPlate(st.edges, st.load, 50), top = Math.max(kmin * 3, c.k * 1.3);
    const series = [{ label: 'Lowest k (used)', pts: ps.map(p => [p, kPlate(st.edges, st.load, p)]).filter(q => q[1] <= top) }];
    if (!sh && st.edges !== 'free') for (let m = 1; m <= 4; m++) series.push({ label: `${m} half-wave${m > 1 ? 's' : ''}`, pts: ps.map(p => { const mu = m / p; return [p, st.edges === 'ss' ? (mu + 1 / mu) ** 2 : mu * mu + 8 / 3 + 16 / (3 * mu * mu)]; }).filter(q => q[1] <= top), dash: '4 4' });
    leg.replaceChildren(lineChart(ch.svg, series, { xlab: 'Aspect ratio a/b', ylab: 'Buckling coefficient k', ylo: 0, yhi: top, H: 200, points: [{ x: Math.min(5, c.phi), y: c.k, label: 'your plate' }] }) || '');
  }
  bind('mech.buckplate', st, I, render); render();
  return card('Flat plates and panels', 'skins, webs and flanges in compression or shear', presetRow('mech.buckplate', st, I, PPRE, render), ctl, fig, out, h4('Buckling coefficient against aspect ratio'), ch.node, leg,
    note('σcr = k·π²E / (12(1 − ν²))·(t/b)². k: all edges simply supported (m/φ + φ/m)², long edges clamped by the energy method (within about 5% of the exact 6.97), one free edge 0.425 + (b/a)², shear 5.35 + 4(b/a)² (clamped 8.98 + 5.6(b/a)²). Above half the yield stress the Johnson correction is applied. Isotropic plates only: for laminates use the bending stiffnesses D₁₁, D₂₂, D₁₂, D₆₆ of the layup.'));
}

// ================= thin cylinders =================
function cylCalc(s) {
  const E = s.E * 1000, R = s.D / 2, nu = s.nu, Rt = R / s.t;
  if (s.load === 'axial') {
    const scl = E * s.t / (R * Math.sqrt(3 * (1 - nu * nu))), phi = Math.sqrt(Rt) / 16, gam = 1 - 0.901 * (1 - Math.exp(-phi)), sel_ = gam * scl, scr = Math.min(sel_, s.sy), A = Math.PI * s.D * s.t, Pcr = scr * A, P = s.F * 1000;
    return { axial: true, Rt, scl, gam, scr, yieldLimited: sel_ > s.sy, Pcr, P, sa: P / A, sf: Pcr / P, A };
  }
  const tD = s.t / s.D, LD = s.L / s.D, Lc = 1.11 * s.D * Math.sqrt(s.D / s.t), long = s.L >= Lc;
  const pLong = 2 * E / (1 - nu * nu) * tD ** 3, pShort = 2.42 * E * tD ** 2.5 / ((1 - nu * nu) ** 0.75 * Math.max(1e-6, LD - 0.45 * Math.sqrt(tD)));
  const pel = long ? pLong : Math.max(pLong, pShort), py = 2 * s.sy * s.t / s.D, pcr = Math.min(pel, py), n = long ? 2 : Math.max(2, Math.round(2.74 * Math.sqrt(1 / LD) * (1 / tD) ** 0.25)), p = s.p / 1000;
  return { axial: false, Rt, Lc, long, pel, py, pcr, yieldLimited: pel > py, n, p, sf: pcr / p, at: L => { const ld = L / s.D; return Math.min(L >= Lc ? pLong : Math.max(pLong, 2.42 * E * tD ** 2.5 / ((1 - nu * nu) ** 0.75 * Math.max(1e-6, ld - 0.45 * Math.sqrt(tD)))), py); } };
}
const YPRE = {
  vac: { name: 'Tank under vacuum', load: 'pressure', D: 1000, t: 3, L: 1500, mat: 's275', E: 210, nu: 0.3, sy: 275, p: 101, F: 50 },
  chamber: { name: 'Small vacuum chamber', load: 'pressure', D: 600, t: 4, L: 800, mat: 'custom', E: 193, nu: 0.3, sy: 210, p: 101, F: 50 },
  tube: { name: 'Thin tube, end load', load: 'axial', D: 100, t: 1, L: 300, mat: 'custom', E: 70, nu: 0.33, sy: 240, p: 101, F: 20 },
  silo: { name: 'Thin shell (silo), axial', load: 'axial', D: 2000, t: 5, L: 4000, mat: 'custom', E: 200, nu: 0.3, sy: 235, p: 101, F: 1500 },
};
function cylCard() {
  const st = state('mech.buckcyl', Object.assign({ preset: 'vac' }, YPRE.vac));
  const I = { load: sel(st.load, [['pressure', 'External pressure or vacuum'], ['axial', 'Axial compression']]), D: num(st.D, { min: 1 }), t: num(st.t, { min: 0.01 }), L: num(st.L, { min: 1 }), E: num(st.E, { min: 0.01 }), nu: num(st.nu, { min: 0, max: 0.5 }), sy: num(st.sy, { min: 1 }), p: num(st.p, { min: 0.001 }), F: num(st.F, { min: 0.001 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div'), mp = matPick(st, I, () => render());
  function render() {
    const ax = st.load === 'axial', c = cylCalc(st);
    ctl.replaceChildren(controls(field('Material', mp), field('E (GPa)', I.E), field('Poisson\'s ratio', I.nu), field('Yield (MPa)', I.sy), field('Load', I.load), field('Mean diameter D (mm)', I.D), field('Wall t (mm)', I.t), field(ax ? 'Length (mm)' : 'Length between stiffeners L (mm)', I.L, ax ? '' : 'rings or ends that hold it round'),
      ax ? field('Axial load (kN)', I.F) : field('External pressure (kPa)', I.p, 'full vacuum ≈ 101 kPa')));
    if (ax) out.replaceChildren(tiles(tile('Buckling load', ...kN(c.Pcr), c.yieldLimited ? 'limited by yield' : 'with knockdown'), tile('Safety factor', fmt(c.sf, 2)), tile('Knockdown factor', fmt(c.gam, 2), '', `R/t ${fmt(c.Rt, 0)}`), tile('Classical stress', fmt(c.scl, 0), 'MPa', 'perfect shell, never reached'), tile('Design stress', fmt(c.scr, 0), 'MPa', `applied ${fmt(c.sa, 1)} MPa`)),
      sfVerdict(c.sf, 'buckling load'), note('Thin shells buckle suddenly into diamond-shaped dents at a fraction of the classical load because of tiny imperfections; the knockdown factor (NASA SP-8007) allows for that. Internal pressure stiffens the shell; dents and cut-outs weaken it further.'));
    else out.replaceChildren(tiles(tile('Collapse pressure', fmt(c.pcr * 1000, 0), 'kPa', c.yieldLimited ? 'limited by yield' : c.long ? 'long cylinder' : `short: ${c.n} lobes`), tile('Safety factor', fmt(c.sf, 2), '', `applied ${fmt(st.p, 0)} kPa`), tile('Critical length', fmt(c.Lc, 0), 'mm', c.long ? 'longer: rings would help' : 'shorter: ends help'), tile('D/t', fmt(st.D / st.t, 0)), tile('Yield pressure', fmt(c.py * 1000, 0), 'kPa', 'hoop stress = yield')),
      c.sf < 3 && c.sf >= 1 ? verdict(`Factor ${fmt(c.sf, 2)}: vessel codes ask for about 3 on elastic collapse (EN 13445-3 clause 8, ASME VIII UG-28) because out-of-roundness lowers it sharply.`, 'warn') : sfVerdict(c.sf, 'collapse pressure'),
      note('Vacuum vessels and tanks collapse inwards in lobes. Stiffening rings between the ends shorten L and raise the collapse pressure; keep the shell round (out-of-roundness under 0.5% of D) and design to the vessel code.'));
    // ---- figure: side view and end view ----
    const k = [title(16, 18, ax ? 'Thin cylinder in axial compression' : 'Cylinder under external pressure: collapse lobes')], sc = Math.min(260 / st.L, 120 / st.D), Lw = st.L * sc, Dh = st.D * sc, x0 = 60 + (260 - Lw) / 2, cy = ax ? 112 : Math.max(112, 74 + Dh / 2), ry = Math.max(4, Dh * 0.18);
    k.push(sv('rect', { x: x0, y: cy - Dh / 2, width: Lw, height: Dh, fill: '#3a4556', stroke: STEEL }), sv('ellipse', { cx: x0, cy, rx: ry, ry: Dh / 2, fill: '#2b3340', stroke: STEEL }), sv('ellipse', { cx: x0 + Lw, cy, rx: ry, ry: Dh / 2, fill: '#46536a', stroke: STEEL }));
    if (ax) { const id = 'cy' + (++gid), nx = Math.max(3, Math.round(Lw / 26)), ny = 3; k.push(sv('defs', {}, sv('clipPath', { id }, sv('rect', { x: x0, y: cy - Dh / 2, width: Lw, height: Dh })))); const g = sv('g', { 'clip-path': `url(#${id})` });
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const cx = x0 + (i + 0.5 + (j % 2) * 0.5) * Lw / nx, yy = cy - Dh / 2 + (j + 0.5) * Dh / ny, w = Lw / nx * 0.45, h = Dh / ny * 0.42; g.append(sv('polygon', { points: `${cx - w},${yy} ${cx},${yy - h} ${cx + w},${yy} ${cx},${yy + h}`, fill: c.sf < 1.5 ? HOT : '#5b6b80', 'fill-opacity': c.sf < 1.5 ? 0.45 : 0.3, stroke: '#7b8aa0', 'stroke-width': 0.6 })); }
      k.push(g); for (const y of [cy - Dh / 4, cy, cy + Dh / 4]) k.push(MO.tug(arrow(x0 - 40, y, x0 - ry - 4, y, RED, 1.6), 4, 0), MO.tug(arrow(x0 + Lw + 40, y, x0 + Lw + ry + 4, y, RED, 1.6), -4, 0));
      k.push(T(x0 + Lw / 2, cy + Dh / 2 + 18, 'diamond-shaped dents (shown for illustration)', { s: 10 })); }
    else { for (let i = 0; i <= 6; i++) { const x = x0 + Lw * i / 6; k.push(MO.tug(arrow(x, cy - Dh / 2 - 26, x, cy - Dh / 2 - 4, RED, 1.4), 0, 4), MO.tug(arrow(x, cy + Dh / 2 + 26, x, cy + Dh / 2 + 4, RED, 1.4), 0, -4)); } k.push(T(x0 + Lw / 2, cy + Dh / 2 + 42, `outside pressure ${fmt(st.p, 0)} kPa`, { s: 10, c: INK })); }
    k.push(...dimL(x0, 36, x0 + Lw, 36, `L ${fmt(st.L, 0)}`), T(x0 - ry - 8, cy + 4, `D ${fmt(st.D, 0)}`, { a: 'end', s: 10.5, c: INK, h: 1 }));
    // end view
    const ex = 430, R0 = 46, n = ax ? 0 : c.n;
    k.push(sv('circle', { cx: ex, cy, r: R0, fill: 'none', stroke: '#5b6676', 'stroke-dasharray': '4 4' }));
    if (n) { const lob = a => Array.from({ length: 181 }, (_, i) => { const th = i / 180 * 2 * Math.PI, r = R0 * (1 + a * Math.cos(n * th)); return `${(ex + r * Math.cos(th)).toFixed(1)},${(cy + r * Math.sin(th)).toFixed(1)}`; }).join(' '); k.push(MO.anim(sv('polygon', { points: lob(0.12), fill: HOT, 'fill-opacity': 0.15, stroke: sfCol(c.sf), 'stroke-width': 2.2 }), 'points', [lob(0.12), lob(0.03), lob(0.12)], 2.6, { kt: '0;0.5;1', mode: 'spline' }), T(ex, cy + R0 + 22, `end view: ${n} lobes`, { s: 10.5, c: INK })); }
    else k.push(sv('circle', { cx: ex, cy, r: R0, fill: 'none', stroke: sfCol(c.sf), 'stroke-width': 2.2 }), sv('circle', { cx: ex, cy, r: R0 - Math.max(1.5, R0 / c.Rt * 4), fill: 'none', stroke: STEEL }), T(ex, cy + R0 + 22, `end view · R/t ${fmt(c.Rt, 0)}`, { s: 10.5, c: INK }));
    k.push(T(ex, 52, ax ? `knockdown ${fmt(c.gam, 2)}` : `collapses at ${fmt(c.pcr * 1000, 0)} kPa`, { s: 11, c: sfCol(c.sf), w: 600 }));
    k.push(ii(x0 + Lw / 2, cy, ax ? 'bkcyl' : 'bkvac'), ii(ex + R0 + 18, cy - R0, ax ? 'bkknock' : 'bklobes'));
    fig.replaceChildren(mk(600, ax ? 228 : cy + Dh / 2 + 56, 'Cylinder buckling', k));
    // ---- chart ----
    if (ax) { const xs = Array.from({ length: 60 }, (_, i) => 10 ** (1 + i * 2.5 / 59)); leg.replaceChildren(lineChart(ch.svg, [{ label: 'Knockdown factor', pts: xs.map(x => [x, 1 - 0.901 * (1 - Math.exp(-Math.sqrt(x) / 16))]) }], { xlab: 'Radius to thickness R/t', ylab: 'Share of the classical load', logx: true, xticks: [10, 30, 100, 300, 1000, 3000], ylo: 0, yhi: 1, H: 190, points: [{ x: Math.min(3000, Math.max(10, c.Rt)), y: c.gam, label: 'your shell' }] }) || ''); }
    else { const xs = Array.from({ length: 60 }, (_, i) => st.D * 10 ** (-1 + i * 2 / 59)); leg.replaceChildren(lineChart(ch.svg, [{ label: 'Collapse pressure', pts: xs.map(L => [L / st.D, c.at(L) * 1000]) }], { xlab: 'Length between stiffeners ÷ diameter', ylab: 'Collapse pressure (kPa)', unit: 'kPa', logx: true, logy: true, xticks: [0.1, 0.3, 1, 3, 10], ylo: Math.max(0.1, c.at(st.D * 10) * 1000 * 0.5), H: 190, hlines: [{ y: st.p, label: 'applied', color: AMBER }], points: [{ x: st.L / st.D, y: c.pcr * 1000, label: 'yours' }] }) || ''); }
  }
  bind('mech.buckcyl', st, I, render); render();
  return card('Thin cylinders and tubes', 'axial load with knockdown, vacuum and external pressure', presetRow('mech.buckcyl', st, I, YPRE, render), ctl, fig, out, h4('How the answer changes'), ch.node, leg,
    note('Axial: σcl = E·t / (R·√(3(1 − ν²))) × knockdown γ = 1 − 0.901(1 − e^(−√(R/t)/16)). External pressure: long cylinders p = 2E/(1 − ν²)·(t/D)³; shorter than 1.11·D·√(D/t), Windenburg–Trilling p = 2.42E(t/D)^2.5 / ((1 − ν²)^0.75 (L/D − 0.45√(t/D))). Both capped at yield. Classical estimates: pressure vessels must follow the design code.'));
}

// ================= reference =================
function refCard() {
  return card('Buckling reference', 'end conditions, plate coefficients and how to stop buckling',
    h4('Effective length factor K'), table(['Ends', 'Theory', 'Design', 'Typical'], Object.values(ENDS).map(e => [e.name, e.K, e.Kd, e.ex])),
    h4('Plate buckling coefficient k (long plates)'), table(['Edges', 'Compression', 'Shear'], [['All simply supported', '4.0', '5.35'], ['Long edges clamped', '6.97', '8.98'], ['One long edge free, other simply supported', '0.425', '—'], ['One long edge free, other clamped', '1.28', '—']]),
    h4('Ways to stop buckling'), el('ul', { class: 'ref-ul' }, ['Shorten the unsupported length or add bracing at mid-length: halving L quadruples the Euler load.', 'Fix the ends better (but only count on it if the connection is truly stiff).', 'Move material away from the centre: a tube beats a solid bar of the same weight.', 'Use a section with similar stiffness about both axes, or brace the weak axis.', 'Stiffen thin plates with ribs, flanges or folds, and keep b/t down.', 'Ring-stiffen cylinders under vacuum; keep them round.', 'Keep parts straight and loads central: crookedness and offsets lower the real strength.', 'For composites, sandwich panels with a light core raise bending stiffness cheaply.'].map(t => el('li', { text: t }))),
    note('A higher-strength material does not help a slender column: Euler buckling depends on E, not on strength. Steels all have about the same E.'));
}

$('#view-buck')?.replaceChildren(grid(col(columnCard(), refCard()), col(plateCard(), cylCard())));
window.CMS.buckling = { secProps, colCalc, kPlate, plateCalc, cylCalc, modeShape };
})();
