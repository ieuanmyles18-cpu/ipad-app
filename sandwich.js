/* Composite: Sandwich panels (Design group). A sandwich beam strip with thin skins on a core: bending and shear
   stiffness, deflection, skin stress, core shear, skin wrinkling and core indentation, mass, and the stiffness gained
   over a solid skin of the same mass. Skins can come from the Laminate tab. First estimates by classic sandwich theory
   (thin skins, weak core): confirm with tests and the core maker's data. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff', SKIN = '#3f6f94', CORE = '#c9a35a';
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
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const MATK = new Set(['skin', 'Ef', 'sf', 'rf', 'core', 'Gc', 'tc', 'Ec', 'sc', 'rc']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets size, span and load; skins and core are chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const uCol = u => u <= 0.8 ? GREEN : u <= 1 ? AMBER : RED;

// skins: name, E (MPa), allowable stress (MPa), density (kg/m³)
const SKINS = { cfab: ['Carbon/epoxy fabric, 0/90', 60000, 450, 1550], cqi: ['Carbon/epoxy, quasi-isotropic', 50000, 400, 1550], cud: ['Carbon/epoxy, 0°-heavy', 90000, 700, 1580],
  gfab: ['Glass/epoxy woven', 20000, 250, 1900], flax: ['Flax/epoxy, 0/90', 12000, 90, 1300], al: ['Aluminium 2024-T3 sheet', 72000, 290, 2780], custom: ['Type the values below'] };
// cores: name, Gc (MPa), shear strength (MPa), Ec out of plane (MPa), crush strength (MPa), density (kg/m³)
const CORES = { nomex48: ['Aramid (Nomex) honeycomb 48 kg/m³', 40, 1.2, 140, 2.2, 48], nomex96: ['Aramid honeycomb 96 kg/m³', 60, 2.4, 390, 7.5, 96], al50: ['Aluminium honeycomb 50 kg/m³', 310, 1.4, 520, 2.0, 50],
  pvc80: ['PVC foam 80 kg/m³', 27, 1.15, 95, 1.4, 80], pvc130: ['PVC foam 130 kg/m³', 35, 2.2, 135, 3.0, 130], pet100: ['PET foam 100 kg/m³', 20, 0.9, 90, 1.3, 100],
  pmi51: ['PMI foam 51 kg/m³', 24, 0.8, 75, 0.8, 51], balsa150: ['End-grain balsa 150 kg/m³', 160, 2.9, 3500, 12, 150], custom: ['Type the values below'] };
const SUP = { ss3: ['Simply supported, central point load', 1 / 48, 1 / 4, 1 / 4, 1 / 2, true], ssu: ['Simply supported, spread load', 5 / 384, 1 / 8, 1 / 8, 1 / 2, false],
  cant: ['Cantilever, end point load', 1 / 3, 1, 1, 1, true], cantu: ['Cantilever, spread load', 1 / 8, 1 / 2, 1 / 2, 1, false] }; // kb, ks, M/PL, V/P, point

function swCalc(s) {
  const tf = s.tf, c = s.c, b = s.b, L = s.L, P = s.P, d = c + tf, sp = SUP[s.sup] || SUP.ss3;
  const D = s.Ef * tf * d ** 2 * b / 2 + s.Ef * tf ** 3 * b / 6, S = s.Gc * b * d ** 2 / c; // N·mm², N
  const db = sp[1] * P * L ** 3 / D, ds = sp[2] * P * L / S, defl = db + ds, M = sp[3] * P * L, V = sp[4] * P;
  const sf = M / (tf * d * b), tau = V / (d * b), swr = 0.5 * Math.cbrt(s.Ef * s.Ec * s.Gc), ind = sp[5] ? P / (Math.max(1, s.pad) * b) : 0;
  const mass = (2 * s.rf * tf + s.rc * c) / 1000; // kg/m²
  const tsol = mass * 1000 / s.rf, Dsol = s.Ef * b * tsol ** 3 / 12;
  const modes = [['face', 'Skin strength', sf / s.sf], ['wrinkle', 'Skin wrinkling', sf / swr], ['shear', 'Core shear', tau / s.tc]];
  if (sp[5]) modes.push(['indent', 'Core crushing under the load', ind / s.sc]);
  const gov = modes.reduce((a, m) => m[2] > a[2] ? m : a);
  return { d, D, S, db, ds, defl, M, V, sf, tau, swr, ind, mass, tsol, gain: D / Dsol, modes, gov, Pfail: P / gov[2], shearShare: ds / defl, span: L / defl, h: c + 2 * tf };
}
const WPRE = {
  floor: { name: 'Floor panel strip', sup: 'ss3', L: 500, b: 100, c: 12, tf: 0.5, P: 1500, pad: 50 },
  wall: { name: 'Interior lining panel', sup: 'ssu', L: 800, b: 300, c: 10, tf: 0.3, P: 300, pad: 50 },
  deck: { name: 'Boat deck', sup: 'ssu', L: 600, b: 300, c: 25, tf: 1.2, P: 2500, pad: 100 },
  step: { name: 'Cantilever step', sup: 'cant', L: 300, b: 250, c: 20, tf: 1, P: 1200, pad: 80 },
  test: { name: 'Three-point bend test (ASTM C393)', sup: 'ss3', L: 150, b: 75, c: 12.7, tf: 0.75, P: 1000, pad: 25 },
};
function swCard() {
  const st = state('cmp.sw', Object.assign({ preset: 'floor', skin: 'cfab', Ef: 60000, sf: 450, rf: 1550, core: 'nomex48', Gc: 40, tc: 1.2, Ec: 140, sc: 2.2, rc: 48, lim: 200 }, WPRE.floor));
  const I = { skin: sel(st.skin, Object.entries(SKINS).map(([k, v]) => [k, v[0]])), Ef: num(st.Ef, { min: 100 }), sf: num(st.sf, { min: 1 }), rf: num(st.rf, { min: 100 }),
    core: sel(st.core, Object.entries(CORES).map(([k, v]) => [k, v[0]])), Gc: num(st.Gc, { min: 0.1 }), tc: num(st.tc, { min: 0.01 }), Ec: num(st.Ec, { min: 0.1 }), sc: num(st.sc, { min: 0.01 }), rc: num(st.rc, { min: 1 }),
    sup: sel(st.sup, Object.entries(SUP).map(([k, v]) => [k, v[0]])), L: num(st.L, { min: 1 }), b: num(st.b, { min: 1 }), c: num(st.c, { min: 0.1 }), tf: num(st.tf, { min: 0.01 }), P: num(st.P, { min: 0.001 }), pad: num(st.pad, { min: 1 }), lim: num(st.lim, { min: 10 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  const setv = (k, v) => { st[k] = v; if (I[k]) I[k].value = v; };
  const link = U.linkRow([['lam', 'Ply builder layup', d => `Ex ${fmt(d.Ex / 1000, 1)} GPa, ${fmt(d.h, 2)} mm thick (${d.n} plies)`, d => { setv('Ef', Math.round(d.Ex)); setv('tf', +d.h.toFixed(3)); setv('skin', 'custom'); store.set('cmp.sw', st); render(); }]], 'Use the skin from another page');
  function render() {
    const c = swCalc(st);
    ctl.replaceChildren(controls(field('Skins', I.skin), field('Skin modulus Ef (MPa)', I.Ef, 'in the span direction'), field('Skin allowable stress (MPa)', I.sf), field('Skin density (kg/m³)', I.rf),
      field('Core', I.core), field('Core shear modulus Gc (MPa)', I.Gc, 'in the span direction (L for honeycomb)'), field('Core shear strength (MPa)', I.tc), field('Core compression modulus (MPa)', I.Ec), field('Core crush strength (MPa)', I.sc), field('Core density (kg/m³)', I.rc),
      field('Support and load', I.sup), field('Span L (mm)', I.L), field('Width b (mm)', I.b, 'strip of panel'), field('Core thickness c (mm)', I.c), field('Each skin thickness tf (mm)', I.tf), field('Load P (N)', I.P, 'total on the strip'), SUP[st.sup]?.[5] ? field('Load pad length (mm)', I.pad, 'foot, roller or insert spreading the load') : null, field('Deflection limit L ÷', I.lim)));
    const nm = { face: 'skin strength', wrinkle: 'skin wrinkling', shear: 'core shear', indent: 'core crushing' };
    out.replaceChildren(tiles(tile('Deflection', fmt(c.defl, 2), 'mm', `L/${fmt(c.span, 0)}; ${fmt(c.shearShare * 100, 0)}% from core shear`), tile('Panel thickness', fmt(c.h, 2), 'mm'), tile('Mass', fmt(c.mass, 2), 'kg/m²', `skins ${fmt(2 * st.rf * st.tf / 1000, 2)} + core ${fmt(st.rc * st.c / 1000, 2)}`),
      tile('Skin stress', fmt(c.sf, 0), 'MPa', 'M ÷ (tf·d·b)'), tile('Wrinkling stress', fmt(c.swr, 0), 'MPa', '0.5·(Ef·Ec·Gc)^⅓'), tile('Core shear stress', fmt(c.tau, 2), 'MPa', 'V ÷ (d·b)'),
      SUP[st.sup]?.[5] ? tile('Pressure under the load', fmt(c.ind, 2), 'MPa', `crush at ${fmt(st.sc, 1)} MPa`) : null, tile('Failure load', fmt(c.Pfail, 0), 'N', `by ${nm[c.gov[0]]}`),
      tile('Stiffer than a solid skin', `× ${fmt(c.gain, 0)}`, '', `same mass: ${fmt(c.tsol, 2)} mm solid`)),
      c.gov[2] > 1 ? verdict(`Fails by ${nm[c.gov[0]]} at ${fmt(c.Pfail, 0)} N: under the ${fmt(st.P, 0)} N load.`, 'bad') : verdict(`Strength margin ${fmt(1 / c.gov[2] - 1, 2)}, governed by ${nm[c.gov[0]]}.`, c.gov[2] > 0.8 ? 'warn' : 'good'),
      c.span < st.lim ? verdict(`Deflection L/${fmt(c.span, 0)} is over the L/${fmt(st.lim, 0)} limit: ${c.shearShare > 0.4 ? 'much of it is core shear, so a stiffer core helps more than thicker skins' : 'a thicker core raises stiffness fastest (with d²)'}.`, 'warn') : null,
      c.gov[0] === 'indent' ? note('Spread point loads with a bigger pad, a local denser core or a potted insert (see Fasteners › Inserts).') : null,
      st.tf / st.c > 0.1 ? note('Skins are thick compared with the core: thin-skin formulas lose accuracy above tf/c ≈ 0.1.') : null);
    fig.replaceChildren(swSvg(st, c));
    const cs = Array.from({ length: 30 }, (_, i) => st.c * (0.25 + i * 2.75 / 29));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Deflection (mm)', pts: cs.map(x => [x, swCalc({ ...st, c: x }).defl]) }, { label: 'Mass (kg/m²)', dash: '6 4', pts: cs.map(x => [x, swCalc({ ...st, c: x }).mass]) }],
      { xlab: 'Core thickness (mm)', ylab: 'mm or kg/m²', ylo: 0, H: 180, hlines: [{ y: st.L / st.lim, label: 'deflection limit', color: AMBER }], points: [{ x: st.c, y: c.defl, label: 'yours' }] }) || '');
  }
  I.skin.addEventListener('change', () => { const M = SKINS[I.skin.value]; if (M[1]) [['Ef', M[1]], ['sf', M[2]], ['rf', M[3]]].forEach(([k, v]) => setv(k, v)); });
  for (const k of ['Ef', 'sf', 'rf']) I[k].addEventListener('input', () => setv('skin', 'custom'));
  I.core.addEventListener('change', () => { const M = CORES[I.core.value]; if (M[1]) [['Gc', M[1]], ['tc', M[2]], ['Ec', M[3]], ['sc', M[4]], ['rc', M[5]]].forEach(([k, v]) => setv(k, v)); });
  for (const k of ['Gc', 'tc', 'Ec', 'sc', 'rc']) I[k].addEventListener('input', () => setv('core', 'custom'));
  bind('cmp.sw', st, I, render); render();
  return card('Sandwich panel', 'stiffness, deflection and the four ways it fails', presetRow('cmp.sw', st, I, WPRE, render), link, ctl, fig, out, h4('Deflection and mass against core thickness'), ch.node, leg,
    note('Thin skins on a weak core: bending stiffness D = Ef·tf·d²·b/2 (d = c + tf), shear stiffness S = Gc·b·d²/c. Deflection = bending + shear terms (for a central load on a simple span PL³/48D + PL/4S). Skin stress = M ÷ (tf·d·b); core shear = V ÷ (d·b); wrinkling at 0.5·(Ef·Ec·Gc)^⅓; core crushing = load ÷ pad area. Typical core and skin values: use the maker\'s data and test (ASTM C393, ISO 14125).'));
}
function swSvg(st, c) {
  const k = [title(16, 18, 'Side view (thickness exaggerated) and section')], x0 = 40, x1 = 380, y0 = 92, cant = st.sup.startsWith('cant'), point = SUP[st.sup][5];
  const H = Math.max(22, Math.min(46, c.h * 2)), tfp = Math.max(3, Math.min(8, st.tf / c.h * H * 2)), cp = H - 2 * tfp;
  // panel
  k.push(sv('rect', { x: x0, y: y0, width: x1 - x0, height: tfp, fill: SKIN, stroke: STEEL, 'stroke-width': 0.8 }), sv('rect', { x: x0, y: y0 + tfp, width: x1 - x0, height: cp, fill: CORE, 'fill-opacity': 0.55 }), sv('rect', { x: x0, y: y0 + tfp + cp, width: x1 - x0, height: tfp, fill: SKIN, stroke: STEEL, 'stroke-width': 0.8 }));
  for (let x = x0 + 6; x < x1; x += 10) k.push(ln(x, y0 + tfp, x, y0 + tfp + cp, { c: '#a68749', w: 0.6 }));
  // supports and load
  if (cant) { k.push(sv('rect', { x: x0 - 22, y: y0 - 24, width: 22, height: H + 48, fill: '#3a4556', stroke: STEEL })); for (let y = y0 - 20; y < y0 + H + 24; y += 8) k.push(ln(x0 - 22, y + 6, x0 - 14, y, { c: STEEL, w: 0.7 })); }
  else for (const x of [x0 + 6, x1 - 6]) k.push(sv('polygon', { points: `${x},${y0 + H} ${x - 9},${y0 + H + 15} ${x + 9},${y0 + H + 15}`, fill: 'none', stroke: STEEL, 'stroke-width': 1.4 }));
  const lx = cant ? x1 - 10 : (x0 + x1) / 2;
  if (point) k.push(...arrow(lx, y0 - 40, lx, y0 - 3, RED, 2.2), T(cant ? lx - 8 : lx + 8, y0 - 30, `P ${fmt(st.P, 0)} N`, { a: cant ? 'end' : 'start', c: RED, s: 11, w: 600, h: 1 }));
  else { for (let x = x0 + 14; x <= x1 - 10; x += 26) k.push(...arrow(x, y0 - 22, x, y0 - 3, RED, 1.3)); k.push(ln(x0 + 14, y0 - 22, x1 - 10, y0 - 22, { c: RED, w: 1.3 }), T((x0 + x1) / 2, y0 - 28, `P ${fmt(st.P, 0)} N spread`, { c: RED, s: 11, w: 600, h: 1 })); }
  // deflected shape (exaggerated)
  const amp = Math.min(26, 6 + c.defl / st.L * 4000), pts = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30, x = x0 + t * (x1 - x0), w = cant ? t * t * (3 - t) / 2 : Math.sin(Math.PI * t); pts.push(`${x},${y0 + H + 22 + amp * w}`); }
  // the panel bends as the load comes on and eases off
  const shape = f => Array.from({ length: 31 }, (_, i) => { const t = i / 30, w = cant ? t * t * (3 - t) / 2 : Math.sin(Math.PI * t); return `${(x0 + t * (x1 - x0)).toFixed(1)},${(y0 + H + 22 + amp * w * f).toFixed(1)}`; }).join(' ');
  k.push(window.CMS.mo.anim(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: BLUE, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }), 'points', [shape(1), shape(0.6), shape(0.25), shape(0.6), shape(1)], 3, { mode: 'linear' }), T(cant ? x1 - 4 : (x0 + x1) / 2, y0 + H + 40 + amp, `δ ${fmt(c.defl, 2)} mm (shape exaggerated)`, { s: 10, c: BLUE, h: 1, a: cant ? 'end' : 'middle' }));
  k.push(...dimL(x0, 214, x1, 214, `L ${fmt(st.L, 0)} mm`, { ly: 230 }));
  // section
  const sx = 412, sw = 70, sy = 74, sh = 64, stf = Math.max(4, Math.min(12, st.tf / c.h * sh * 1.6));
  k.push(sv('rect', { x: sx, y: sy, width: sw, height: stf, fill: SKIN, stroke: STEEL }), sv('rect', { x: sx, y: sy + stf, width: sw, height: sh - 2 * stf, fill: CORE, 'fill-opacity': 0.55, stroke: STEEL }), sv('rect', { x: sx, y: sy + sh - stf, width: sw, height: stf, fill: SKIN, stroke: STEEL }));
  k.push(T(sx + sw + 6, sy + stf - 1, `tf ${fmt(st.tf, 2)}`, { a: 'start', s: 10, c: INK, h: 1 }), T(sx + sw + 6, sy + sh / 2 + 4, `c ${fmt(st.c, 1)}`, { a: 'start', s: 10, c: INK, h: 1 }), T(sx + sw / 2, sy + sh + 16, `b ${fmt(st.b, 0)} mm`, { s: 10, c: INK, h: 1 }));
  k.push(T(sx, sy - 10, 'Section', { a: 'start', s: 10.5 }));
  // utilisation bars
  const bx = 412, bw = 130;
  c.modes.forEach(([id, name, u], i) => {
    const y = 166 + i * 22, len = Math.min(1.5, u) / 1.5 * bw;
    k.push(T(bx, y, name, { a: 'start', s: 9.5, c: id === c.gov[0] ? INK : DIM, w: id === c.gov[0] ? 600 : null }), sv('rect', { x: bx, y: y + 3, width: bw, height: 7, rx: 3, fill: '#2a3140' }), sv('rect', { x: bx, y: y + 3, width: Math.max(2, len), height: 7, rx: 3, fill: uCol(u) }),
      ln(bx + bw / 1.5, y + 1, bx + bw / 1.5, y + 12, { c: INK }), T(bx + bw + 6, y + 10, `${fmt(u * 100, 0)}%`, { a: 'start', s: 9.5, c: INK }));
  });
  k.push(ii(x0 + 60, y0 + tfp / 2 - 12, 'swskin'), ii(x0 + 120, y0 + H / 2 + 0.5, 'swcore'), ii(sx + sw + 70, sy + 30, 'swd'), ii(cant ? x1 - 40 : lx + 40, y0 + 4, point ? 'swindent' : 'swwrinkle'));
  return mk(600, 252, 'Sandwich panel side view and section', k);
}
function refCard() {
  return card('Sandwich reference', 'cores, skins and good practice',
    h4('Core materials (typical)'),
    table(['Core', 'Density (kg/m³)', 'Shear G (MPa)', 'Shear strength (MPa)', 'Crush (MPa)'], Object.values(CORES).filter(v => v[1]).map(v => [v[0].replace(/ \d+ kg\/m³/, ''), v[5], v[1], v[2], v[4]])),
    h4('Why it works'),
    list(['Moving the skins apart raises bending stiffness with d²: doubling the core thickness makes the panel about 4 × stiffer for a small mass increase.', 'The skins carry bending as tension and compression; the core keeps them apart, carries shear and stops the compression skin buckling (wrinkling).', 'Short, deep panels are shear-dominated: then the core shear modulus, not the skins, sets the deflection.']),
    h4('Design and manufacture'),
    list(['Honeycomb: orient the ribbon (L) direction along the main span; W shear properties are about half.', 'Pot or use a denser core locally at inserts, edges and hard points; close out edges with a ramp, filler or C-section.', 'Bond with a film adhesive or a resin-rich ply and check fillets on honeycomb cells; vent or seal cores against moisture.',
      'Faults to look for: disbonds (tap test), core crush at fixings, wrinkled skins, water in honeycomb (thermography, X-ray).', 'Foam cores give off gas in a hot cure: check the core\'s temperature limit and dry it first.']),
    note('Classic sandwich theory (Allen, Zenkert, HexWeb design guide). Core values are typical for illustration; use the maker\'s data sheet and test the panel.'));
}

$('#view-sandwich')?.replaceChildren(grid(col(swCard()), col(refCard())));
window.CMS.sandwich = { swCalc, SKINS, CORES };
})();
