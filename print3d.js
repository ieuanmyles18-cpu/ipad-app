/* Mechanical: 3D printing for tools and fixtures (Making group). Strength of a printed part from its walls, infill and
   layer direction, with the heat it can stand; the size to model for holes, pins and long dimensions (shrinkage and the
   undersize of printed holes); print time, material and cost from the CAD volume and area, with a working printer.
   Typical values only: filament and resin makers, slicer settings and annealing change them a lot. Print a test
   piece of the critical feature before relying on a fixture. */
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
const table = (hd, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, hd.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, label ? el('div', { class: 'chips-label', text: label }) : null, chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } window.CMS.store.set(key, st); render(); }));

// material: name, process, tensile strength along the layers σXY (MPa), across-layer ratio Z/XY, heat deflection temperature
// at 0.45 MPa (°C), shrinkage after printing (%), density (g/cm³), price (per kg), modulus (GPa). Typical values for a
// well-tuned print; brands and settings vary widely.
const PMAT = {
  pla: ['PLA', 'fdm', 50, 0.55, 55, 0.3, 1.24, 20, 3.3],
  petg: ['PETG', 'fdm', 45, 0.65, 70, 0.4, 1.27, 22, 2.0],
  asa: ['ASA / ABS', 'fdm', 40, 0.6, 95, 0.7, 1.07, 25, 2.1],
  pc: ['Polycarbonate (PC)', 'fdm', 60, 0.6, 130, 0.7, 1.2, 40, 2.3],
  pacf: ['Nylon + carbon fibre (PA-CF), annealed', 'fdm', 80, 0.45, 150, 0.3, 1.18, 70, 6],
  pa12: ['Nylon PA12 (SLS / MJF)', 'sls', 48, 0.9, 175, 0.2, 1.01, 60, 1.7],
  resin: ['Standard resin (SLA)', 'sla', 55, 0.95, 50, 0.3, 1.18, 50, 2.5],
  tough: ['Tough / ABS-like resin (SLA)', 'sla', 45, 0.95, 55, 0.3, 1.17, 80, 2.0],
  hitemp: ['High-temperature resin (SLA), post-cured', 'sla', 60, 0.95, 230, 0.3, 1.2, 150, 3.5],
};
const MATOPT = Object.entries(PMAT).map(([k, m]) => [k, m[0]]);
// process: name, general tolerance (± mm and ± % of size), undersize of small holes (mm on the diameter: vertical, horizontal), finest feature (mm)
const PROC = { fdm: ['FDM (filament)', 0.2, 0.2, 0.15, 0.3, 0.8], sls: ['SLS / MJF (powder)', 0.3, 0.3, 0.1, 0.15, 0.6], sla: ['SLA / DLP (resin)', 0.1, 0.15, 0.05, 0.08, 0.3] };
const isFdm = m => PMAT[m][1] === 'fdm';

// ---------- strength and heat ----------
// a printed bar of width b × height h: n perimeters of line width w form a shell; the core is filled at the infill
// share, which carries load less well than solid (about infill^1.5 for rectilinear and gyroid patterns).
function strengthCalc(s) {
  const m = PMAT[s.mat], fdm = m[1] === 'fdm', w = fdm ? 1.1 * s.noz : 0, shell = fdm ? Math.min(s.walls * w, Math.min(s.b, s.h) / 2) : Math.min(s.b, s.h) / 2;
  const A = s.b * s.h, Acore = Math.max(0, (s.b - 2 * shell) * (s.h - 2 * shell)), Ashell = A - Acore, fi = fdm ? Math.min(1, s.inf / 100) : 1, kc = fdm ? fi ** 1.5 : 1;
  const eff = (Ashell + Acore * kc) / A, dirF = s.dir === 'z' ? m[3] : 1, sig = m[2] * eff * dirF, F = sig * A, Fw = F / s.sf;
  const margin = m[4] - s.Tw, hot = s.Tw > m[4] - 15, derate = s.Tw <= 23 ? 1 : Math.max(0, 1 - (s.Tw - 23) / Math.max(m[4] - 23, 1) * 0.6);
  return { m, fdm, w, shell, A, Acore, Ashell, fi, eff, dirF, sig, F, Fw: Fw * derate, derate, margin, hot, mass: (Ashell + Acore * fi) * 1e-3 * m[6] };
}
const SPRE = {
  clamp: { name: 'Clamp jaw, PETG', mat: 'petg', b: 20, h: 12, walls: 4, noz: 0.4, inf: 40, dir: 'xy', Tw: 25, sf: 3 },
  drill: { name: 'Drill jig, PA-CF', mat: 'pacf', b: 30, h: 10, walls: 5, noz: 0.4, inf: 60, dir: 'xy', Tw: 40, sf: 3 },
  oven: { name: 'Bonding fixture in a 60 °C oven', mat: 'pla', b: 25, h: 15, walls: 3, noz: 0.4, inf: 30, dir: 'xy', Tw: 60, sf: 3 },
  standoff: { name: 'Standoff loaded across layers', mat: 'asa', b: 15, h: 15, walls: 3, noz: 0.4, inf: 25, dir: 'z', Tw: 25, sf: 4 },
};
function strengthSvg(s, c) {
  const k = [title(16, 18, 'Section through the bar, and the layers seen from the side')];
  // section: shell (perimeters) and infill lines, to scale
  const box = 150, sc = Math.min(box / s.b, 110 / s.h), W = s.b * sc, H = s.h * sc, x0 = 30 + (box - W) / 2, y0 = 52 + (110 - H) / 2, sh = c.shell * sc;
  k.push(sv('rect', { x: x0, y: y0, width: W, height: H, fill: '#3a4556', stroke: STEEL }));
  if (c.fdm) {
    for (let i = 0; i < s.walls && (i + 0.5) * c.w * sc < Math.min(W, H) / 2; i++) { const d = (i + 0.5) * c.w * sc; k.push(sv('rect', { x: x0 + d, y: y0 + d, width: W - 2 * d, height: H - 2 * d, fill: 'none', stroke: '#c9d2de', 'stroke-width': Math.max(0.8, c.w * sc * 0.75), 'stroke-opacity': 0.55 })); }
    const cw = W - 2 * sh, ch = H - 2 * sh;
    if (cw > 2 && ch > 2 && c.fi > 0) { const id = 'p3' + Math.random().toString(36).slice(2, 7), gap = Math.max(3, c.w * sc / c.fi * 1.2), g = sv('g', { 'clip-path': `url(#${id})` });
      for (let x = -ch; x < cw + ch; x += gap) g.append(ln(x0 + sh + x, y0 + sh + ch, x0 + sh + x + ch, y0 + sh, { c: '#8d99ab', w: 1 }), ln(x0 + sh + x, y0 + sh, x0 + sh + x + ch, y0 + sh + ch, { c: '#8d99ab', w: 1 }));
      k.push(sv('defs', {}, sv('clipPath', { id }, sv('rect', { x: x0 + sh, y: y0 + sh, width: cw, height: ch }))), g); }
  } else k.push(sv('rect', { x: x0, y: y0, width: W, height: H, fill: '#56657c', stroke: STEEL }));
  k.push(T(30 + box / 2, y0 + H + 18, c.fdm ? `${s.walls} walls · ${s.inf}% infill` : 'solid (powder or resin)', { s: 10.5, c: INK }), T(30 + box / 2, y0 + H + 32, `${s.b} × ${s.h} mm`, { s: 10 }));
  k.push(ii(x0 + W + 12, y0 + 8, c.fdm ? 'p3walls' : 'p3solid'));
  // side view: layers, and the load along them or across them
  const sx = 218, sy = 60, sw = 180, shh = 96, nL = Math.max(6, Math.min(16, Math.round(s.h / 1.2)));
  for (let i = 0; i < nL; i++) k.push(sv('rect', { x: sx, y: sy + i * shh / nL, width: sw, height: shh / nL - 1, rx: 1.5, fill: i % 2 ? '#46536a' : '#3d495c' }));
  k.push(T(sx + sw / 2, sy + shh + 42, 'side view: printed layer by layer', { s: 10 }));
  if (s.dir === 'z') {
    const yw = sy + Math.round(nL / 2) * shh / nL - 0.5;
    k.push(MO.pulse(ln(sx, yw, sx + sw, yw, { c: RED, w: 2, d: '6 3' }), 1.8), T(sx + sw / 2, yw - 5, 'weakest: between layers', { s: 10, c: RED, h: 1 }));
    k.push(MO.tug(arrow(sx + sw / 2, sy - 4, sx + sw / 2, sy - 26, RED, 2), 0, -4), MO.tug(arrow(sx + sw / 2, sy + shh + 4, sx + sw / 2, sy + shh + 26, RED, 2), 0, 4));
  } else {
    k.push(MO.tug(arrow(sx - 4, sy + shh / 2, sx - 30, sy + shh / 2, RED, 2), -4, 0), MO.tug(arrow(sx + sw + 4, sy + shh / 2, sx + sw + 30, sy + shh / 2, RED, 2), 4, 0), T(sx + sw / 2, sy - 8, 'load along the layers', { s: 10, c: GREEN }));
  }
  k.push(ii(sx + 14, sy + 12, 'p3layer'));
  // results
  const rx = 462; k.push(T(rx, 70, 'Breaks at about', { a: 'start', s: 10.5 }), T(rx, 90, `${fmt(c.F / 1000, c.F < 10000 ? 2 : 1)} kN`, { a: 'start', s: 15, w: 700, c: INK }),
    T(rx, 112, `${fmt(c.sig, 0)} MPa over the section`, { a: 'start', s: 10.5 }), T(rx, 130, `${fmt(c.eff * 100, 0)}% of solid`, { a: 'start', s: 10.5 }), T(rx, 148, `heat limit ${c.m[4]} °C`, { a: 'start', s: 10.5, c: c.hot ? RED : DIM }));
  return mk(600, 210, 'Printed bar section and layer direction', k);
}
function strengthCard() {
  const st = state('mech.p3d', Object.assign({ preset: 'clamp' }, SPRE.clamp));
  const I = { mat: sel(st.mat, MATOPT), b: num(st.b, { min: 1 }), h: num(st.h, { min: 1 }), walls: num(st.walls, { min: 1, max: 20, step: 1 }), noz: num(st.noz, { min: 0.1, max: 2 }), inf: num(st.inf, { min: 0, max: 100 }),
    dir: sel(st.dir, [['xy', 'Along the layers (in the print plane)'], ['z', 'Across the layers (pulls them apart)']]), Tw: num(st.Tw), sf: num(st.sf, { min: 1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = strengthCalc(st), fdm = c.fdm;
    ctl.replaceChildren(controls(field('Material', I.mat), field('Bar width (mm)', I.b, 'section carrying the load'), field('Bar height (mm)', I.h), fdm ? field('Walls (perimeters)', I.walls, '3–5 for fixtures') : null, fdm ? field('Nozzle (mm)', I.noz) : null,
      fdm ? field('Infill (%)', I.inf) : null, field('Load direction', I.dir), field('Working temperature (°C)', I.Tw), field('Safety factor', I.sf, '3–4 for printed parts: creep and flaws')));
    out.replaceChildren(tiles(tile('Breaking load', fmt(c.F / 1000, c.F < 10000 ? 2 : 1), 'kN', `${fmt(c.F / 9.81, 0)} kg pull in tension`), tile('Safe working load', fmt(c.Fw, 0), 'N', `÷ ${st.sf}${c.derate < 1 ? `, × ${fmt(c.derate, 2)} for heat` : ''}`),
      tile('Section strength', fmt(c.sig, 0), 'MPa', `${fmt(c.m[2], 0)} MPa solid, along the layers`), tile('Share of solid', fmt(c.eff * 100, 0), '%', fdm ? `shell ${fmt(c.Ashell / c.A * 100, 0)}% of the section` : 'fully dense'),
      tile('Heat deflection', c.m[4], '°C', `at 0.45 MPa · margin ${fmt(c.margin, 0)} K`), tile('Mass per 100 mm', fmt(c.mass * 100, 1), 'g', 'of this section')),
      c.margin < 0 ? verdict(`Too hot: ${st.Tw} °C is above the ${c.m[4]} °C heat deflection temperature, so the part will sag or creep. Choose ${st.Tw < 90 ? 'ASA, PC or PA-CF' : st.Tw < 160 ? 'PA-CF or PA12' : 'high-temperature resin or machine it'}.`, 'bad')
        : c.hot ? verdict(`Only ${fmt(c.margin, 0)} K below the heat deflection temperature: a clamped fixture will creep. Keep at least 15–20 K margin or anneal the part.`, 'warn') : null,
      st.dir === 'z' && fdm ? verdict(`Across the layers it keeps only about ${fmt(c.m[3] * 100, 0)}% of its strength. Turn the part on the bed so the load runs along the layers if you can.`, 'warn') : null,
      fdm && st.walls < 3 ? note('Fewer than 3 walls: most of the strength of a printed fixture is in its walls. Adding walls helps more than adding infill.') : null);
    fig.replaceChildren(strengthSvg(st, c));
  }
  bind('mech.p3d', st, I, render); render();
  return card('Printed part strength and heat', 'walls, infill, layer direction and working temperature', presetRow('mech.p3d', st, I, SPRE, render, 'Situation (sets material and section)'), ctl, fig, out,
    note('Estimate: strength = solid tensile strength × (shell area + core area × infill^1.5) ÷ section area, × the across-layer ratio when the load pulls the layers apart. Heat: strength falls as the part warms, reaching about 40% at the heat deflection temperature (0.45 MPa). Printed plastics creep under steady load: size a clamp or a fixture that holds a load for hours with the larger safety factor.'));
}

// ---------- holes, pins and shrinkage ----------
// target diametral clearance on the printed part (mm): negative is interference
const FITS = { press: ['Press fit (steel dowel or bearing)', -0.1, 'pressed in: the plastic stretches round it'], locate: ['Locating fit (close, no play)', 0, 'snug: pushes in by hand'], slide: ['Sliding fit', 0.15, 'moves freely with little play'], loose: ['Loose fit (bolt or clearance)', 0.4, 'easy assembly, takes misalignment'] };
function fitCalc(s) {
  const m = PMAT[s.mat], p = PROC[m[1]], shr = m[5] / 100, tol = Math.max(p[1], p[2] / 100 * s.D), under = s.axis === 'h' ? p[4] : p[3];
  const clr = FITS[s.fit][1] * (m[1] === 'sla' ? 0.7 : 1), holeP = s.D + clr, holeM = (holeP + under) / (1 - shr), pinM = (s.D - clr - (m[1] === 'fdm' ? 0.05 : 0)) / (1 - shr), Lm = s.L / (1 - shr);
  return { m, p, shr, tol, under, clr, holeP, holeM, pinM, Lm, LdL: s.L * shr / (1 - shr) };
}
const FPRE = {
  dowel: { name: 'Steel dowel pressed into a jig', mat: 'petg', D: 6, fit: 'press', axis: 'v', L: 120 },
  bearing: { name: 'Bearing seat, nylon', mat: 'pa12', D: 22, fit: 'press', axis: 'v', L: 80 },
  pivot: { name: 'Pivot pin, resin', mat: 'tough', D: 8, fit: 'slide', axis: 'v', L: 50 },
  side: { name: 'Bolt hole printed on its side', mat: 'asa', D: 6.6, fit: 'loose', axis: 'h', L: 150 },
};
function fitSvg(s, c) {
  const k = [title(16, 18, 'Printed hole (faceted) and the part that fits it (play exaggerated)')], cx = 130, cy = 110, R = 64, sc = R / (c.holeP / 2), rp = c.clr > 0 ? R - Math.max(4, Math.min(14, c.clr * 40)) : R + 1.5, n = c.m[1] === 'fdm' ? 18 : 40;
  // the printed hole: a polygon of straight segments, a little small; the drawn outline is the size you modelled
  k.push(sv('rect', { x: cx - 100, y: cy - 86, width: 200, height: 172, rx: 6, fill: '#3a4556', stroke: STEEL }));
  k.push(sv('polygon', { points: Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * Math.PI; return `${(cx + R * Math.cos(a)).toFixed(1)},${(cy + R * Math.sin(a)).toFixed(1)}`; }).join(' '), fill: '#15181d', stroke: '#c9d2de', 'stroke-width': 1.2 }));
  k.push(sv('circle', { cx, cy, r: R + Math.max(2, c.under / 2 * sc), fill: 'none', stroke: AMBER, 'stroke-dasharray': '4 3' }));
  // the pin or dowel, moving in its clearance (or pressed tight)
  const pin = sv('circle', { cx, cy, r: rp, fill: '#8d99ab', 'fill-opacity': 0.85, stroke: '#e6edf6' }), play = Math.max(0, R - rp);
  k.push(play > 1.5 ? MO.tug(pin, play * 0.9, 0, 2.2) : pin);
  if (c.clr < 0) k.push(MO.pulse(sv('circle', { cx, cy, r: R, fill: 'none', stroke: RED, 'stroke-width': 2.4 }), 1.6));
  k.push(T(cx, cy + 4, `Ø${fmt(s.D, 2)}`, { s: 11, c: '#0d0f12', w: 700 }));
  k.push(T(cx, cy + 104, s.axis === 'h' ? 'hole axis horizontal: top sags, use a teardrop' : 'hole axis vertical (along Z)', { s: 10 }));
  k.push(ii(cx + R + 10, cy - R + 4, 'p3hole'), ii(cx - R - 16, cy + R - 4, 'p3facet'));
  // results
  const rx = 270; k.push(T(rx, 54, 'Model in CAD', { a: 'start', s: 10.5 }), T(rx, 76, `hole Ø${fmt(c.holeM, 2)}`, { a: 'start', s: 15, w: 700, c: INK }), T(rx, 98, `pin Ø${fmt(c.pinM, 2)} (if printed)`, { a: 'start', s: 11, c: INK }),
    T(rx, 120, `printed hole aims at Ø${fmt(c.holeP, 2)}: ${c.clr < 0 ? `${fmt(-c.clr, 2)} interference` : `${fmt(c.clr, 2)} clearance`}`, { a: 'start', s: 10.5 }),
    T(rx, 138, `adds ${fmt(c.under, 2)} for small printed holes, ${fmt(c.shr * 100, 1)}% shrinkage`, { a: 'start', s: 10.5 }),
    T(rx, 162, `${fmt(s.L, 0)} mm datum spacing: model ${fmt(c.Lm, 2)} mm`, { a: 'start', s: 10.5, c: INK }), T(rx, 180, `general tolerance ±${fmt(c.tol, 2)} mm (${c.p[0].split(' (')[0]})`, { a: 'start', s: 10.5 }));
  k.push(T(rx, 206, 'amber dashed: the size you model · grey facets: as printed', { a: 'start', s: 10 }), ii(rx + 236, 72, 'p3comp'), ii(rx + 236, 176, 'p3tol'));
  return mk(600, 222, 'Printed hole compensation and fit', k);
}
function fitCard() {
  const st = state('mech.p3fit', Object.assign({ preset: 'dowel' }, FPRE.dowel));
  const I = { mat: sel(st.mat, MATOPT), D: num(st.D, { min: 0.5 }), fit: sel(st.fit, Object.entries(FITS).map(([k, f]) => [k, f[0]])), axis: sel(st.axis, [['v', 'Vertical (along Z, round)'], ['h', 'Horizontal (on its side)']]), L: num(st.L, { min: 1 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const c = fitCalc(st);
    out.replaceChildren(tiles(tile('Model the hole', `Ø${fmt(c.holeM, 2)}`, 'mm', FITS[st.fit][2]), tile('Model a printed pin', `Ø${fmt(c.pinM, 2)}`, 'mm', 'to fit a hole of the nominal size'), tile('Long dimension', fmt(c.Lm, 2), 'mm', `+${fmt(c.LdL, 2)} mm for ${fmt(c.shr * 100, 1)}% shrinkage`), tile('Expect', `±${fmt(c.tol, 2)}`, 'mm', c.p[0])),
      st.fit === 'press' && st.D >= 3 ? verdict(`For an accurate dowel location, model the hole about 0.2 mm under Ø${fmt(st.D, 1)} and ream it to H7 after printing; a printed press fit relaxes over weeks.`, 'warn') : null,
      st.fit !== 'loose' && Math.abs(c.clr) < 2 * c.tol ? note(`The fit (${fmt(c.clr, 2)} mm) is smaller than twice the printer's tolerance (±${fmt(c.tol, 2)} mm): print a test coupon with holes in 0.05 mm steps and use the one that fits.`) : null,
      st.axis === 'h' && isFdm(st.mat) ? note('A hole on its side prints with a sagging roof: use a teardrop or diamond top, or drill it out after printing.') : null);
    fig.replaceChildren(fitSvg(st, c));
  }
  bind('mech.p3fit', st, I, render); render();
  return card('Holes, pins and shrinkage', 'what size to model so it fits after printing', presetRow('mech.p3fit', st, I, FPRE, render, 'Situation (sets material, size and fit)'), controls(field('Material', I.mat), field('Nominal size (mm)', I.D, 'the dowel, bearing or bolt'), field('Fit wanted', I.fit), field('Hole axis', I.axis), field('Datum spacing or long size (mm)', I.L)), fig, out,
    note('Printed holes come out small: the slicer turns the circle into straight segments and the first layers squash outward. Model size = (target + hole undersize) ÷ (1 − shrinkage). The undersize and shrinkage here are typical starting points for a calibrated printer; your own test coupon replaces them.'));
}

// ---------- print time and cost ----------
// extruded volume = shell (area × walls × line width, capped at the part) + core × infill; time from the volume flow at
// the print speed (with travel and acceleration at about 55%) plus a few seconds per layer
function costCalc(s) {
  const m = PMAT[s.mat], fdm = m[1] === 'fdm', w = 1.1 * s.noz, shell = fdm ? Math.min(s.V, s.A * s.walls * w / 10) : s.V, core = s.V - shell, ext = fdm ? shell + core * s.inf / 100 : s.V;
  const supp = s.V * s.sup / 100, used = ext + supp, mass = used * m[6], layers = s.H / s.lh;
  const flow = fdm ? w * s.lh * s.v * 0.55 : 0, tP = fdm ? used * 1000 / flow + layers * 4 : layers * (m[1] === 'sla' ? 9 : 12), hrs = tP / 3600;
  const cost = mass / 1000 * m[7] + hrs * s.rate;
  return { m, fdm, shell, core, ext, supp, used, mass, layers, flow, hrs, cost, matCost: mass / 1000 * m[7] };
}
const CPRE = {
  jig: { name: 'Drill jig, 0.4 mm nozzle', mat: 'petg', V: 60, A: 180, H: 25, walls: 4, noz: 0.4, lh: 0.2, inf: 30, v: 60, sup: 5, rate: 3 },
  big: { name: 'Large assembly fixture, 0.6 mm', mat: 'asa', V: 450, A: 900, H: 80, walls: 3, noz: 0.6, lh: 0.3, inf: 20, v: 70, sup: 10, rate: 3 },
  fine: { name: 'Small gauge, resin', mat: 'tough', V: 12, A: 60, H: 30, walls: 3, noz: 0.4, lh: 0.05, inf: 100, v: 60, sup: 15, rate: 5 },
};
function costSvg(s, c) {
  const k = [title(16, 18, 'Laying down a layer')], bx = 50, by = 176, bw = 320, nl = 8, lhp = 7.5;
  k.push(sv('rect', { x: bx - 16, y: by, width: bw + 32, height: 10, rx: 2, fill: '#56657c', stroke: STEEL }), T(bx + bw / 2, by + 26, 'build plate', { s: 10 }));
  for (let i = 0; i < nl; i++) k.push(sv('rect', { x: bx, y: by - (i + 1) * lhp, width: bw, height: lhp - 1.2, rx: lhp / 2, fill: i % 2 ? '#56657c' : '#4b586d', stroke: '#6f7f96', 'stroke-width': 0.6 }));
  const yT = by - (nl + 1) * lhp, dur = MO.lim(220 / s.v, 1.5, 8);
  if (c.fdm) {
    // the new bead grows behind the nozzle as it travels across
    const bead = sv('rect', { x: bx, y: yT, width: bw, height: lhp - 1.2, rx: lhp / 2, fill: AMBER, 'fill-opacity': 0.85 });
    MO.anim(bead, 'width', [0, bw, bw], dur, { kt: '0;0.92;1' });
    const nz = sv('g', {}, sv('rect', { x: bx - 14, y: yT - 44, width: 28, height: 22, rx: 3, fill: '#8d99ab', stroke: STEEL }), sv('polygon', { points: `${bx - 8},${yT - 22} ${bx + 8},${yT - 22} ${bx + 2},${yT - 2} ${bx - 2},${yT - 2}`, fill: '#c9a23a', stroke: '#e0bd57' }), ln(bx, yT - 62, bx, yT - 44, { c: AMBER, w: 3 }));
    if (!MO.still()) nz.append(sv('animateTransform', { attributeName: 'transform', type: 'translate', values: `0 0;${bw} 0;${bw} 0`, keyTimes: '0;0.92;1', dur: `${dur.toFixed(2)}s`, repeatCount: 'indefinite' }));
    k.push(bead, nz, ii(bx + bw + 14, yT + 4, 'p3bead'));
  } else {
    // resin or powder: the whole layer forms at once, then the part steps by one layer
    const lay = sv('rect', { x: bx, y: yT, width: bw, height: lhp - 1.2, rx: 2, fill: c.m[1] === 'sla' ? '#9b7bff' : '#e3e6ea', 'fill-opacity': 0.8 });
    MO.anim(lay, 'fill-opacity', [0, 0, 0.85, 0.85], 2.4, { kt: '0;0.3;0.5;1' }); k.push(lay, T(bx + bw / 2, yT - 12, c.m[1] === 'sla' ? 'light cures a whole layer of resin' : 'laser sinters a layer of powder', { s: 10.5, c: INK }), ii(bx + bw + 14, yT + 4, 'p3bead'));
  }
  k.push(T(bx + bw + 26, by - nl * lhp / 2, `${fmt(s.lh, 2)} mm layers`, { a: 'start', s: 10.5, c: INK }), T(bx + bw + 26, by - nl * lhp / 2 + 16, `${fmt(c.layers, 0)} layers in all`, { a: 'start', s: 10 }));
  const rx = 470; k.push(T(rx, 56, 'Print time', { a: 'start', s: 10.5 }), T(rx, 76, c.hrs < 1 ? `${fmt(c.hrs * 60, 0)} min` : `${fmt(c.hrs, 1)} h`, { a: 'start', s: 15, w: 700, c: INK }),
    T(rx, 98, `${fmt(c.mass, 0)} g of material`, { a: 'start', s: 10.5 }), T(rx, 116, `cost about ${fmt(c.cost, 2)}`, { a: 'start', s: 10.5, c: INK }));
  return mk(600, 206, 'Printer laying down a layer', k);
}
function costCard() {
  const st = state('mech.p3cost', Object.assign({ preset: 'jig' }, CPRE.jig));
  const I = { mat: sel(st.mat, MATOPT), V: num(st.V, { min: 0.01 }), A: num(st.A, { min: 0.01 }), H: num(st.H, { min: 0.1 }), walls: num(st.walls, { min: 1, step: 1 }), noz: num(st.noz, { min: 0.1 }), lh: num(st.lh, { min: 0.01 }), inf: num(st.inf, { min: 0, max: 100 }), v: num(st.v, { min: 1 }), sup: num(st.sup, { min: 0, max: 100 }), rate: num(st.rate, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = costCalc(st), fdm = c.fdm;
    ctl.replaceChildren(controls(field('Material', I.mat), field('Part volume (cm³)', I.V, 'from CAD'), field('Surface area (cm²)', I.A, 'from CAD'), field('Part height (mm)', I.H, 'as it sits on the bed'), field('Layer height (mm)', I.lh),
      fdm ? field('Walls', I.walls) : null, fdm ? field('Nozzle (mm)', I.noz) : null, fdm ? field('Infill (%)', I.inf) : null, fdm ? field('Print speed (mm/s)', I.v) : null, field('Support (% of the part volume)', I.sup), field('Machine rate (per hour)', I.rate, 'power, wear and time')));
    out.replaceChildren(tiles(tile('Print time', c.hrs < 1 ? fmt(c.hrs * 60, 0) : fmt(c.hrs, 1), c.hrs < 1 ? 'min' : 'h', fdm ? `${fmt(c.flow, 1)} mm³/s average flow` : `${fmt(c.layers, 0)} layers`), tile('Material', fmt(c.mass, 0), 'g', `${fmt(c.used, 1)} cm³ printed, support included`),
      tile('Cost', fmt(c.cost, 2), '', `material ${fmt(c.matCost, 2)} + machine ${fmt(c.hrs * st.rate, 2)}`), fdm ? tile('Solid shell', fmt(c.shell / st.V * 100, 0), '%', 'of the part volume') : null),
      fdm && c.flow > 15 * st.noz / 0.4 ? verdict(`About ${fmt(c.flow, 0)} mm³/s is near the melt limit of a standard hot end: expect weak, under-extruded walls. Slow down or use a high-flow hot end.`, 'warn') : null,
      fdm && st.lh > 0.8 * st.noz ? verdict('Layer height over 80% of the nozzle: layers bond poorly.', 'warn') : null,
      note(fdm ? 'Halving the layer height roughly doubles the time; a 0.6 mm nozzle at 0.3 mm layers prints a fixture about twice as fast as 0.4 / 0.2, with stronger walls.' : 'Resin and powder print a whole layer at a time: the time depends on the height, not how much is in each layer. Nest several parts on the build to share it.'));
    fig.replaceChildren(costSvg(st, c));
  }
  bind('mech.p3cost', st, I, render); render();
  return card('Print time and cost', 'from the CAD volume, area and slicer settings', presetRow('mech.p3cost', st, I, CPRE, render, 'Situation (sets the part and settings)'), ctl, fig, out,
    note('Estimate for FDM: extruded volume = shell (area × walls × 1.1 × nozzle) + core × infill; time = volume ÷ (line width × layer height × speed × 0.55) + 4 s a layer for travel and layer changes. Resin and powder: about 9 to 12 s a layer. The slicer\'s preview gives the real figure.'));
}

function refCard() {
  return card('3D printing reference', 'materials, inserts and design rules for fixtures',
    h4('Materials (typical, well-printed)'),
    table(['Material', 'Tensile (MPa)', 'Across layers', 'Heat deflection 0.45 MPa', 'Shrink'], Object.values(PMAT).map(m => [m[0], m[2], `${fmt(m[3] * 100, 0)}%`, `${m[4]} °C`, `${fmt(m[5], 1)}%`])),
    h4('Heat-set inserts: hole to model (FDM)'),
    table(['Thread', 'Hole Ø (mm)', 'Min depth (mm)', 'Min wall round it (mm)'], [['M2', '3.2', '4', '1.5'], ['M2.5', '3.6', '5', '1.6'], ['M3', '4.0–4.2', '5.7', '1.6'], ['M4', '5.6', '8', '2'], ['M5', '6.4', '9.5', '2.5'], ['M6', '8.0', '12.7', '3']]),
    h4('Process accuracy'),
    table(['Process', 'General tolerance', 'Small holes print', 'Finest feature'], Object.values(PROC).map(p => [p[0], `±${p[1]} mm or ±${p[2]}%`, `${p[3]}–${p[4]} mm under`, `${p[5]} mm`])),
    h4('Design rules for fixtures and tools'),
    list(['Orient the part so the main load runs along the layers; layers pull apart at 45–65% of the strength (FDM).', 'Walls before infill: 4 or more walls and 30–40% infill suit most jigs; solid only where clamps bear.', 'Overhangs up to 45° print without support; bridge short gaps, chamfer the underside of horizontal holes or use a teardrop.',
      'Press steel dowels or bushes into printed locations (or ream to H7): plastic wears and creeps, steel keeps the datum.', 'Use heat-set inserts or captive nuts for threads that are tightened more than a few times.', 'Add a 0.4–0.6 mm chamfer at the bed edge to hide the squashed first layer ("elephant\'s foot").',
      'Keep at least 15–20 K below the heat deflection temperature; anneal PA-CF, PETG and PLA+ for more heat resistance (they may shrink).', 'Check chemical compatibility: release agents, solvents and uncured resins attack some plastics; PLA and PETG near a 60 °C cure oven will sag.']),
    note('Values are typical starting points from published filament and resin data; brands, colours, slicer settings and annealing change them a lot. For tooling that touches a laminate during cure, see Composite › Tooling.'));
}

$('#view-print3d')?.replaceChildren(grid(col(strengthCard(), fitCard()), col(costCard(), refCard())));
window.CMS.print3d = { strengthCalc, fitCalc, costCalc, PMAT, PROC };
})();
