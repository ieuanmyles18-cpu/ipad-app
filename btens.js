/* Mechanical: Bolts in tension (Joints group). Bolted joint with an axial working load after VDI 2230-1:
   bolt and plate resilience (substitute cone), load factor, embedding, tightening scatter, residual clamp force,
   joint opening, bolt stress in service, fatigue (σASV) and surface pressure under the head.
   Simplified: concentric clamping and loading, one bolt; full VDI 2230 or FEA for critical joints. */
(() => {
'use strict';
const MO = window.CMS.mo;
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#5aa0ff';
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
const MATK = new Set(['cls', 'plate']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets geometry and loads; material is chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const sfCol = sf => sf >= 1.5 ? GREEN : sf >= 1 ? AMBER : RED;

// ---------- data ----------
const PITCH = { 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 20: 2.5, 24: 3, 30: 3.5, 36: 4 };
const DW_HEX = { 5: 6.88, 6: 8.88, 8: 11.63, 10: 14.63, 12: 16.63, 14: 19.64, 16: 22.49, 20: 28.19, 24: 33.61, 30: 42.75, 36: 51.11 }; // ISO 4017 dw min
const DK_SOC = { 5: 8.5, 6: 10, 8: 13, 10: 16, 12: 18, 14: 21, 16: 24, 20: 30, 24: 36, 30: 45, 36: 54 }; // ISO 4762 dk max
const DH = { 5: 5.5, 6: 6.6, 8: 9, 10: 11, 12: 13.5, 14: 15.5, 16: 17.5, 20: 22, 24: 26, 30: 33, 36: 39 }; // ISO 273 medium
const CLS = { '8.8': { rp: d => d <= 16 ? 640 : 660, rm: d => d <= 16 ? 800 : 830 }, '10.9': { rp: () => 940, rm: () => 1040 }, '12.9': { rp: () => 1100, rm: () => 1220 } };
const METHOD = { torque: [1.7, 'Torque wrench, friction estimated'], torquecal: [1.5, 'Torque wrench, set on the real joint'], angle: [1.2, 'Angle or yield controlled'], tension: [1.4, 'Hydraulic tensioner'], impact: [3, 'Impact wrench'] };
const PLATE = { steel: [205, 490, 'Steel S235'], s355: [205, 710, 'Steel S355 / C45'], qt: [205, 850, 'Quenched and tempered steel'], gjl: [110, 850, 'Grey cast iron GJL-250'], gjs: [170, 600, 'Ductile iron GJS-400'], alu: [70, 360, 'Aluminium 6082-T6'], ti: [110, 1000, 'Titanium Ti-6Al-4V'] };
const ES = 205000;

function btCalc(s) {
  const d = +s.size, P = PITCH[d], d2 = d - 0.649519 * P, d3 = d - 1.226869 * P, ds = (d2 + d3) / 2, As = Math.PI / 4 * ds * ds, Ad = Math.PI / 4 * d * d, Ad3 = Math.PI / 4 * d3 * d3;
  const C = CLS[s.cls] || CLS['8.8'], rp = C.rp(d), rm = C.rm(d), mu = s.mu, nu = s.nu / 100;
  const k = 1.5 * d2 / ds * (P / (Math.PI * d2) + 1.155 * mu), FMzul = nu * rp * As / Math.sqrt(1 + 3 * k * k), aA = (METHOD[s.method] || METHOD.torque)[0], FMmin = FMzul / aA;
  const MG = FMzul * d2 / 2 * (P / (Math.PI * d2) + 1.155 * mu);
  // resilience of the bolt (mm/N): head 0.5d, plain shank, free thread, engaged thread 0.5d, nut 0.4d
  const ls = Math.min(s.ls, s.lk), dS = (0.5 * d / Ad + ls / Ad + (s.lk - ls) / Ad3 + 0.5 * d / Ad3 + 0.4 * d / Ad) / ES;
  // resilience of the plates: VDI 2230 substitute cone (through-bolted, w = 1)
  const [Ep0, pG0] = PLATE[s.plate] || PLATE.steel, EP = Ep0 * 1000, dw = s.head === 'socket' ? DK_SOC[d] * 0.95 : DW_HEX[d], dh = DH[d], DA = Math.max(s.DA, dw + 1);
  const bL = s.lk / dw, y = DA / dw, tphi = 0.362 + 0.032 * Math.log(bL / 2) + 0.153 * Math.log(y), DAgr = dw + s.lk * tphi;
  let dP;
  if (DA >= DAgr) dP = 2 * Math.log(((dw + dh) * (dw + s.lk * tphi - dh)) / ((dw - dh) * (dw + s.lk * tphi + dh))) / (EP * Math.PI * dh * tphi);
  else dP = ((2 / (dh * tphi)) * Math.log(((dw + dh) * (DA - dh)) / ((dw - dh) * (DA + dh))) + (4 / (DA * DA - dh * dh)) * (s.lk - (DA - dw) / tphi)) / (EP * Math.PI);
  const phiK = dP / (dS + dP), phi = s.n * phiK, FA = s.FA * 1000, FSA = phi * FA, FPA = (1 - phi) * FA;
  const fZ = 3.29 * (s.lk / d) ** 0.34 * 1e-3, FZ = fZ / (dS + dP), FV = FMmin - FZ, FKR = FV - FPA, FAopen = FV / (1 - phi);
  const FSmax = FMzul + FSA, sz = FSmax / As, tau = MG / (Math.PI * ds ** 3 / 16), sred = Math.sqrt(sz * sz + 3 * (0.5 * tau) ** 2), sfY = rp / sred;
  const sASV = 0.85 * (150 / d + 45), sa = (s.cyc === 'yes' ? FSA / 2 : 0) / As, sfD = sa > 0 ? sASV / sa : Infinity;
  const Ap = Math.PI / 4 * (dw * dw - dh * dh), pmax = FSmax / Ap, pG = s.pG || pG0, MA = (FMzul * (0.16 * P + 0.58 * d2 * mu + (dw + dh) / 4 * s.muK)) / 1000;
  return { d, P, d2, d3, ds, As, rp, rm, FMzul, FMmin, aA, MG, MA, dS, dP, dw, dh, DA, DAgr, tphi, phiK, phi, FA, FSA, FPA, fZ, FZ, FV, FKR, FAopen, FSmax, sz, tau, sred, sfY, sASV, sa, sfD, Ap, pmax, pG, sfP: pG / pmax, kerf: s.Fk * 1000 };
}

// ---------- figures ----------
function jointSvg(s, c) {
  const k = [title(16, 18, 'Clamped joint and its compression cone')], cx = 150, top = 84, sc = Math.min(130 / s.lk, 230 / c.DA, 6), H = s.lk * sc, half = H / 2, W = Math.min(260, c.DA * sc);
  const yb = top + H, plateL = cx - W / 2, rb = c.d * sc / 2, rh = c.dh * sc / 2, rw = c.dw * sc / 2;
  k.push(sv('rect', { x: plateL, y: top, width: W, height: half, fill: '#46536a', stroke: STEEL }), sv('rect', { x: plateL, y: top + half, width: W, height: half, fill: '#3a4556', stroke: STEEL }));
  // compression cone (both halves), clipped to the plate width
  const spread = Math.min(half * c.tphi, W / 2 - rw), cone = (y0, y1) => sv('polygon', { points: `${cx - rw},${y0} ${cx + rw},${y0} ${cx + rw + spread},${y1} ${cx - rw - spread},${y1}`, fill: BLUE, 'fill-opacity': 0.28, stroke: BLUE, 'stroke-width': 1 });
  k.push(cone(top, top + half), cone(yb, top + half));
  k.push(sv('rect', { x: cx - rh, y: top, width: 2 * rh, height: H, fill: '#15181d' }), sv('rect', { x: cx - rb, y: top - 2, width: 2 * rb, height: H + 4, fill: '#8d99ab', stroke: '#c9d2de' }));
  const hh = Math.max(8, 0.65 * c.d * sc); k.push(sv('rect', { x: cx - rw - 2, y: top - hh, width: 2 * rw + 4, height: hh, fill: '#a7b2c2', stroke: '#c9d2de' }), sv('rect', { x: cx - rw - 2, y: yb, width: 2 * rw + 4, height: hh * 1.2, fill: '#a7b2c2', stroke: '#c9d2de' }), sv('rect', { x: cx - rb, y: yb + hh * 1.2, width: 2 * rb, height: 8, fill: '#8d99ab', stroke: '#c9d2de' }));
  for (let yy = top + half + 6; yy < yb + hh * 1.2 + 8; yy += 4) k.push(ln(cx - rb, yy, cx + rb, yy + 3, { c: '#5b6676' }));
  k.push(MO.tug([arrow(plateL + 14, top + 12, plateL + 14, top - 22, RED, 2), arrow(plateL + W - 14, top + 12, plateL + W - 14, top - 22, RED, 2)], 0, -4), MO.tug([arrow(plateL + 14, yb - 12, plateL + 14, yb + 22, RED, 2), arrow(plateL + W - 14, yb - 12, plateL + W - 14, yb + 22, RED, 2)], 0, 4));
  k.push(T(plateL, top - 30, `FA ${fmt(s.FA, 1)} kN`, { a: 'start', s: 10.5, c: RED, h: 1 }));
  k.push(...dimL(plateL - 14, top, plateL - 14, yb, `lk ${fmt(s.lk, 0)}`, { lx: plateL - 18, a: 'end' }), ...dimL(plateL, yb + hh * 1.2 + 26, plateL + W, yb + hh * 1.2 + 26, `DA ${fmt(c.DA, 0)}`, { ly: yb + hh * 1.2 + 40 }));
  k.push(T(cx + rw + spread + 6, top + half - 4, 'cone', { a: 'start', s: 10, c: BLUE, h: 1 }), T(cx + rw + 8, top - hh / 2 + 4, `M${c.d} · ${s.cls}`, { a: 'start', s: 11, c: INK, w: 600, h: 1 }));
  k.push(ii(cx + rw + spread + 44, top + half - 8, 'btcone'), ii(cx + rw + 14, top - hh - 12, 'btpress'), ii(plateL - 14, top - 34, 'btfa'));
  return k;
}
function diagramSvg(c) {
  // joint diagram drawn with the preload left in service (minimum assembly preload less embedding)
  const k = [], X0 = 330, Y0 = 236, Wd = 240, Hd = 160, FV = Math.max(c.FV, 1), fS = FV * c.dS, fP = FV * c.dP, dfB = c.FSA * c.dS, Fmax = Math.max(FV + c.FSA, c.FA) * 1.12;
  const sx = Wd / (fS + fP + dfB * 0.4 + 1e-12), sy = Hd / Fmax, X = f => X0 + f * sx, Y = F => Y0 - F * sy;
  k.push(T(X0, 34, 'Joint diagram (force against stretch)', { a: 'start', s: 11, c: INK, w: 600 }), ln(X0, Y0, X0 + Wd + 10, Y0, { c: DIM }), ln(X0, Y0, X0, Y0 - Hd - 6, { c: DIM }));
  k.push(T(X0 + Wd + 6, Y0 + 14, 'stretch', { a: 'end', s: 9.5 }), T(X0 - 4, Y0 - Hd - 8, 'force', { a: 'start', s: 9.5 }));
  const xb = fS + dfB, platePt = FV - c.FPA;
  k.push(ln(X(0), Y(0), X(xb), Y(FV + c.FSA), { c: AMBER, w: 2.2 }), ln(X(fS), Y(FV), X(fS + fP), Y(0), { c: BLUE, w: 2.2 }));
  k.push(ln(X(0), Y(FV), X(fS), Y(FV), { c: DIM, d: '4 3' }), T(X(0) + 4, Y(FV) - 5, `FV ${fmt(FV / 1000, 1)} kN`, { a: 'start', s: 10, c: INK, h: 1 }));
  k.push(ln(X(xb), Y(FV + c.FSA), X(xb), Y(Math.max(platePt, 0)), { c: RED, w: 2 }));
  k.push(T(X(xb) + 6, Y(FV + c.FSA / 2) + 4, `FSA ${fmt(c.FSA / 1000, 2)}`, { a: 'start', s: 10, c: AMBER, h: 1 }), T(X(xb) + 6, Y(FV - c.FPA / 2) + 4, `FPA ${fmt(c.FPA / 1000, 2)}`, { a: 'start', s: 10, c: BLUE, h: 1 }));
  if (platePt > 0) k.push(ln(X(xb) - 4, Y(platePt), X(xb) + 4, Y(platePt), { c: GREEN, w: 2 }), ln(X(xb), Y(platePt), X(xb), Y(0), { c: GREEN, w: 2, d: '3 2' }), T(X(xb) - 6, Y(platePt / 2) + 4, `FKR ${fmt(platePt / 1000, 1)}`, { a: 'end', s: 10, c: GREEN, h: 1 }));
  else k.push(T(X(xb) - 6, Y0 - 8, 'joint opens', { a: 'end', s: 10, c: RED, h: 1 }));
  // working points: as the load FA comes on (in step with the arrows on the joint) the bolt gains FSA and the plates lose FPA
  if (!MO.still()) { const kt = { keyTimes: '0;0.45;1', calcMode: 'spline', keySplines: '0.4 0 0.2 1;0.4 0 0.2 1' }, cyc = (node, a, v) => node.append(sv('animate', { attributeName: a, values: v.join(';'), dur: '1.8s', repeatCount: 'indefinite', ...kt }));
    const pb = sv('circle', { cx: X(fS), cy: Y(FV), r: 4, fill: AMBER, stroke: '#0d0f12' }), pp = sv('circle', { cx: X(fS), cy: Y(FV), r: 4, fill: BLUE, stroke: '#0d0f12' });
    cyc(pb, 'cx', [X(fS), X(xb), X(fS)]); cyc(pb, 'cy', [Y(FV), Y(FV + c.FSA), Y(FV)]); cyc(pp, 'cx', [X(fS), X(xb), X(fS)]); cyc(pp, 'cy', [Y(FV), Y(Math.max(platePt, 0)), Y(FV)]); k.push(pb, pp); }
  k.push(T(X(fS * 0.45), Y(FV * 0.45) - 8, 'bolt', { a: 'end', s: 10, c: AMBER, h: 1 }), T(X(fS + fP * 0.6) + 6, Y(FV * 0.4), 'plates', { a: 'start', s: 10, c: BLUE, h: 1 }));
  k.push(ii(X(xb) + 66, Y(FV + c.FSA / 2) - 4, 'btphi'), ii(X(xb) - 74, Y(Math.max(platePt, 0) / 2) - 12, 'btfkr'), ii(X(0) + 96, Y(FV) - 10, 'btpre'));
  return k;
}

// ---------- cards ----------
const BPRE = {
  flange: { name: 'Flange', size: 12, cls: '8.8', head: 'hex', mu: 0.12, muK: 0.12, nu: 90, method: 'torque', lk: 30, ls: 0, plate: 's355', DA: 36, n: 0.5, FA: 10, cyc: 'yes', Fk: 2, pG: 0 },
  alu: { name: 'Housing cover', size: 10, cls: '10.9', head: 'socket', mu: 0.12, muK: 0.12, nu: 90, method: 'torquecal', lk: 40, ls: 20, plate: 'alu', DA: 30, n: 0.4, FA: 8, cyc: 'yes', Fk: 4, pG: 0 },
  bracket: { name: 'Bracket, impact-driven', size: 8, cls: '8.8', head: 'hex', mu: 0.14, muK: 0.14, nu: 90, method: 'impact', lk: 15, ls: 0, plate: 'steel', DA: 30, n: 0.5, FA: 4, cyc: 'no', Fk: 1, pG: 0 },
  long: { name: 'Long bolt, angle-tightened', size: 16, cls: '10.9', head: 'hex', mu: 0.12, muK: 0.12, nu: 90, method: 'angle', lk: 120, ls: 90, plate: 'steel', DA: 60, n: 0.5, FA: 30, cyc: 'yes', Fk: 10, pG: 0 },
};
function btCard() {
  const st = state('mech.btens', Object.assign({ preset: 'flange' }, BPRE.flange));
  const I = { size: sel(st.size, Object.keys(PITCH).map(d => [d, `M${d}`])), cls: sel(st.cls, Object.keys(CLS).map(c => [c, c])), head: sel(st.head, [['hex', 'Hex head (ISO 4017)'], ['socket', 'Socket cap (ISO 4762)']]), mu: num(st.mu, { min: 0.04, max: 0.3 }), muK: num(st.muK, { min: 0.04, max: 0.3 }),
    nu: num(st.nu, { min: 50, max: 100 }), method: sel(st.method, Object.entries(METHOD).map(([k, v]) => [k, `${v[1]} (αA ${v[0]})`])), lk: num(st.lk, { min: 1 }), ls: num(st.ls, { min: 0 }), plate: sel(st.plate, Object.entries(PLATE).map(([k, v]) => [k, `${v[2]} (E ${v[0]} GPa)`])),
    DA: num(st.DA, { min: 1 }), n: num(st.n, { min: 0.1, max: 1 }), FA: num(st.FA, { min: 0 }), cyc: sel(st.cyc, [['yes', 'Yes: cycles 0 → FA'], ['no', 'No: steady']]), Fk: num(st.Fk, { min: 0 }), pG: num(st.pG, { min: 0 }) };
  const ctl = controls(field('Property class', I.cls), field('Clamped parts', I.plate), field('Size', I.size), field('Head', I.head), field('Thread friction μG', I.mu), field('Head friction μK', I.muK), field('Yield used when tightening (%)', I.nu, 'VDI 2230 uses 90'), field('Tightening method', I.method),
    field('Clamp length lk (mm)', I.lk), field('Plain shank in the clamp (mm)', I.ls, '0 for a fully threaded bolt'), field('Outside diameter of the clamped area DA (mm)', I.DA, 'part width, or spacing between bolts'),
    field('Load introduction factor n', I.n, '0.5 if unsure; 1 = under the head'), field('Axial working load FA per bolt (kN)', I.FA), field('Load cycles?', I.cyc), field('Clamp force needed (kN)', I.Fk, 'sealing or friction'), field('Limiting surface pressure (MPa)', I.pG, '0 = typical for the material'));
  const out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = btCalc(st), lowClamp = c.FKR < c.kerf;
    out.replaceChildren(tiles(tile('Preload range', `${fmt(c.FMmin / 1000, 1)}–${fmt(c.FMzul / 1000, 1)}`, 'kN', `αA ${c.aA}; torque ${fmt(c.MA, 1)} N·m`), tile('Load factor Φn', fmt(c.phi, 3), '', `bolt takes ${fmt(c.phi * 100, 0)}% of FA`),
      tile('Residual clamp force', fmt(c.FKR / 1000, 2), 'kN', `worst case, after embedding ${fmt(c.FZ / 1000, 2)} kN`), tile('Load that opens the joint', fmt(c.FAopen / 1000, 1), 'kN', 'at the lowest preload'),
      tile('Bolt stress in service', fmt(c.sred, 0), 'MPa', `safety on yield ${fmt(c.sfY, 2)}`), tile('Fatigue', c.sa > 0 ? fmt(c.sfD, 2) : '–', '', c.sa > 0 ? `σa ${fmt(c.sa, 1)} vs σASV ${fmt(c.sASV, 0)} MPa` : 'steady load'),
      tile('Under-head pressure', fmt(c.pmax, 0), 'MPa', `limit ${fmt(c.pG, 0)} MPa`), tile('Stiffness', `${fmt(1 / c.dS / 1000, 0)} / ${fmt(1 / c.dP / 1000, 0)}`, 'kN/mm', 'bolt / plates')),
      c.FKR <= 0 ? verdict(`The joint opens at the lowest preload: the bolt then carries the whole load and fatigues quickly. Raise the preload (better tightening method), use a larger bolt or more bolts.`, 'bad')
        : lowClamp ? verdict(`Residual clamp ${fmt(c.FKR / 1000, 2)} kN is below the ${fmt(st.Fk, 1)} kN needed.`, 'bad') : verdict(`Joint stays closed with ${fmt(c.FKR / 1000, 2)} kN clamp left at the lowest preload.`, 'good'),
      c.sfY < 1 ? verdict('Bolt stress in service exceeds yield: lower the tightening utilisation or use a stronger or larger bolt.', 'bad') : null,
      c.sa > 0 && c.sfD < 1.2 ? verdict(`Fatigue factor ${fmt(c.sfD, 2)} is under the 1.2 VDI 2230 asks for: a longer or waisted bolt (lower Φ), more preload, or a larger size helps.`, c.sfD < 1 ? 'bad' : 'warn') : null,
      c.sfP < 1 ? verdict('Pressure under the head is over the limit: the part will creep and lose preload. Use a hardened washer or a flanged head.', 'bad') : null,
      st.method === 'impact' ? note('Impact wrenches scatter preload by up to 4 : 1. The lowest preload decides whether the joint stays closed.') : null);
    fig.replaceChildren(mk(600, 296, 'Bolted joint and joint diagram', jointSvg(st, c), diagramSvg(c)));
    const FAs = Array.from({ length: 60 }, (_, i) => i * Math.max(st.FA * 2.5, c.FAopen / 1000 * 1.3) / 59), FV = c.FV / 1000;
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Bolt force', pts: FAs.map(F => [F, F < c.FAopen / 1000 ? FV + c.phi * F : F]) }, { label: 'Clamp force', pts: FAs.map(F => [F, Math.max(0, FV - (1 - c.phi) * F)]) }],
      { xlab: 'Working load FA (kN)', ylab: 'Force (kN)', unit: 'kN', ylo: 0, H: 190, marks: [{ x: c.FAopen / 1000, label: 'opens' }], points: [{ x: st.FA, y: FV + c.phi * st.FA, label: 'yours' }] }) || '');
  }
  bind('mech.btens', st, I, render); render();
  return card('Bolted joint in tension', 'VDI 2230: how a working load splits between bolt and plates', presetRow('mech.btens', st, I, BPRE, render), ctl, fig, out, h4('Bolt and clamp force as the load rises'), ch.node, leg,
    note('Bolt resilience from head, shank, free thread, engaged thread and nut; plate resilience from the VDI 2230 substitute cone. Load factor Φn = n·δP/(δS + δP). Embedding fZ ≈ 3.29·(lk/d)^0.34 µm. Residual clamp = FM,min − FZ − (1 − Φn)·FA with FM,min = FM,zul/αA. Fatigue limit σASV = 0.85·(150/d + 45) MPa for threads rolled before heat treatment. Concentric loading only: eccentric loads and prying need the full VDI 2230 method.'));
}
function refCard() {
  return card('Bolt tension reference', 'tightening scatter, surface pressure and locking',
    h4('Tightening factor αA (VDI 2230 Table A8)'),
    table(['Method', 'αA', 'Preload scatter'], [['Yield or angle controlled', '1.0–1.2', '±0–10%'], ['Hydraulic tensioning', '1.2–1.6', '±10–25%'], ['Torque wrench, set on the real joint', '1.4–1.6', '±17–23%'], ['Torque wrench, friction estimated', '1.6–1.8', '±23–28%'], ['Impact wrench', '2.5–4', '±43–60%']]),
    h4('Limiting surface pressure under heads (typical)'),
    table(['Clamped material', 'pG (MPa)'], Object.values(PLATE).map(p => [p[2], p[1]])),
    h4('Keeping the preload'),
    el('ul', { class: 'th-list' }, ...['Preload is the locking method: a joint that stays clamped does not loosen. Most loosening comes from sideways slip.', 'Long, slim bolts (or waisted shanks) are more elastic: they keep preload after embedding and take less of the alternating load.', 'Avoid paint, gaskets and soft washers in the clamp: they creep and lose preload.',
      'Prevailing-torque nuts and thread adhesive stop a loose bolt falling out but do not keep preload; wedge-locking washers resist turning under vibration.', 'Split spring washers (DIN 127, withdrawn) add little and can make things worse with high-strength bolts.', 'Retighten after the first run-in only when the procedure says so: it can overstress a bolt that was right.'].map(t => el('li', { text: t }))),
    note('αA and pG are typical values for first estimates; VDI 2230-1 tables and the bolt maker\'s data take precedence.'));
}

$('#view-btens')?.replaceChildren(grid(col(btCard()), col(refCard())));
window.CMS.btens = { btCalc, PITCH, DW_HEX, DH };
})();
