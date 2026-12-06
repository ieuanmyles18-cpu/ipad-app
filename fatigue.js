/* Mechanical: Fatigue and Shafts & bearings (Structures group).
   Fatigue: stress concentration (Heywood, Roark/Peterson fitted curves), notch sensitivity (Peterson), Marin factors and
   Goodman / Gerber / Soderberg (Shigley), S–N life, Miner's rule.
   Shafts: DE-Goodman shaft size, critical speed (Dunkerley), parallel keys (DIN 6885), rolling bearing life (ISO 281).
   First estimates: design codes, supplier data and tests take precedence. */
(() => {
'use strict';
const MO = window.CMS.mo;
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

// ---------- drawing helpers ----------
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
const MATK = new Set(['mat', 'fam', 'su', 'sy', 'E']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets geometry and loads; material is chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const sfCol = sf => sf >= 2 ? GREEN : sf >= 1.3 ? AMBER : RED;
const cyc = n => !isFinite(n) ? 'infinite' : n >= 1e9 ? fmt(n / 1e9, 1) + ' billion' : n >= 1e6 ? fmt(n / 1e6, n >= 1e7 ? 0 : 1) + ' million' : fmt(n, 0);

// ---------- materials ----------
let MATS = [];
const ready = fetch('data/materials.json').then(r => r.json()).then(m => { MATS = m.items.map(i => ({ id: i.id, name: i.name, group: i.group, su: i.properties.tensile_MPa?.value, sy: i.properties.yield_MPa?.value, E: i.properties.modulus_GPa?.value, rho: i.properties.density_gcc?.value, nu: i.properties.poisson?.value })).filter(x => x.su && x.group !== 'Plastic'); }).catch(() => {});
const FAMS = [['steel', 'Steel or titanium (endurance limit)'], ['alu', 'Aluminium or copper alloy (no endurance limit)'], ['iron', 'Cast iron']];
const famOf = g => /Aluminium|Copper/.test(g) ? 'alu' : /Cast iron/.test(g) ? 'iron' : 'steel';
function matPick(st, I, key, render) {
  const s = sel(st.mat || 'custom', [['custom', 'Type the strengths below']]);
  ready.then(() => { const groups = [...new Set(MATS.map(m => m.group))]; s.replaceChildren(U.opt('custom', 'Type the strengths below', st.mat === 'custom'), ...groups.map(g => el('optgroup', { label: g }, MATS.filter(m => m.group === g).map(m => U.opt(m.id, `${m.name} · ${m.su} MPa`, m.id === st.mat))))); });
  s.addEventListener('change', () => { st.mat = s.value; const m = MATS.find(x => x.id === s.value); if (m) { for (const [k, v] of [['su', m.su], ['sy', m.sy], ['fam', famOf(m.group)], ['E', m.E]]) if (v != null && k in st) { st[k] = v; if (I[k]) I[k].value = v; } } store.set(key, st); render(); });
  return s;
}

// ---------- stress concentration ----------
// shoulder fillet in a round shaft, Roark (Young & Budynas) fitted curves: Kt = C1 + C2(2h/D) + C3(2h/D)² + C4(2h/D)³, h = (D − d)/2
const ROARK = {
  bend: [[0.25, 2, [[0.947, 1.206, -0.131], [0.022, -3.405, 0.915], [0.869, 1.777, -0.555], [-0.810, 0.422, -0.260]]], [2, 20, [[1.232, 0.832, -0.008], [-3.813, 0.968, -0.260], [7.423, -4.868, 0.869], [-3.839, 3.070, -0.600]]]],
  tension: [[0.25, 2, [[0.926, 1.157, -0.099], [0.012, -3.036, 0.961], [-0.302, 3.977, -1.744], [0.365, -2.098, 0.878]]], [2, 20, [[1.200, 0.860, -0.022], [-1.805, -0.346, -0.038], [2.198, -0.486, 0.165], [-0.593, -0.028, -0.106]]]],
  torsion: [[0.25, 4, [[0.905, 0.783, -0.075], [-0.437, -1.969, 0.553], [1.557, 1.073, -0.578], [-1.061, 0.171, 0.086]]]],
};
function shoulderKt(D, d, r, load) {
  const h = (D - d) / 2, hr = h / r, x = 2 * h / D, sets = ROARK[load] || ROARK.bend;
  const set = sets.find(s => hr >= s[0] && hr <= s[1]) || (hr < sets[0][0] ? sets[0] : sets[sets.length - 1]), q = Math.sqrt(hr);
  const C = set[2].map(([a, b, c]) => a + b * q + c * hr), kt = C[0] + C[1] * x + C[2] * x * x + C[3] * x ** 3;
  return { kt: Math.max(1, kt), hr, inRange: hr >= sets[0][0] && hr <= sets[sets.length - 1][1] };
}
function ktCalc(s) {
  if (s.geo === 'hole') return { kt: 2 + (1 - Math.min(0.95, s.hd / s.W)) ** 3, r: s.hd / 2, inRange: s.hd / s.W <= 0.65, nom: 'net section: F / ((W − d)·t)' };
  if (s.geo === 'ellipse') return { kt: 1 + 2 * s.ea / s.eb, r: s.eb ** 2 / s.ea, inRange: true, nom: 'gross section, far from the hole' };
  if (s.geo === 'shaft') { const k = shoulderKt(s.D, s.d, s.r, s.load === 'axial' ? 'tension' : s.load === 'torsion' ? 'torsion' : 'bend'); return { ...k, r: s.r, nom: s.load === 'torsion' ? 'on the small diameter: 16T / πd³' : s.load === 'axial' ? 'on the small diameter: 4F / πd²' : 'on the small diameter: 32M / πd³' }; }
  return { kt: s.ktc, r: s.rc, inRange: true, nom: 'as the Kt source defines it' };
}
// Peterson notch sensitivity q = 1 / (1 + a/r); steel a = 0.0254·(2070/Su)^1.8 mm (Su + 138 MPa in torsion)
function qOf(fam, su, r, load) { if (fam === 'iron') return 0.2; const a = fam === 'alu' ? 0.51 : 0.0254 * (2070 / (su + (load === 'torsion' ? 138 : 0))) ** 1.8; return 1 / (1 + a / Math.max(r, 1e-3)); }
const KF = { kf: 1, kt: 1, q: 1 }, subs = [];

// ---------- endurance (Marin factors, Shigley) ----------
const SURF = { ground: [1.58, -0.085, 'Ground'], machined: [4.51, -0.265, 'Machined or cold-drawn'], hot: [57.7, -0.718, 'Hot-rolled'], forged: [272, -0.995, 'As forged'] };
const REL = { 50: 1, 90: 0.897, 95: 0.868, 99: 0.814, 99.9: 0.753 };
function endurance(s, d, load) {
  const base = s.fam === 'alu' ? (s.su < 330 ? 0.4 * s.su : 130) : s.fam === 'iron' ? 0.4 * s.su : s.su <= 1400 ? 0.5 * s.su : 700;
  const [a, b] = SURF[s.surf] || SURF.machined, ka = Math.min(1, a * s.su ** b);
  const kb = load === 'axial' ? 1 : d <= 2.79 ? 1 : d <= 51 ? 1.24 * d ** -0.107 : 1.51 * Math.min(d, 254) ** -0.157;
  const kc = load === 'axial' ? 0.85 : 1, ke = REL[s.rel] || 1;
  return { base, ka, kb, kc, ke, Se: base * ka * kb * kc * ke, Ne: s.fam === 'alu' ? 5e8 : 1e6 };
}
// S–N line from (10³, f·Su) to (Ne, Se) on log–log axes
function snOf(s, e) { const f = s.su <= 490 ? 0.9 : Math.max(0.77, 0.9 - (s.su - 490) * 0.13 / 910), S3 = f * s.su, b = Math.log10(e.Se / S3) / Math.log10(e.Ne / 1e3), a = S3 / 1e3 ** b;
  return { f, S3, a, b, N: sa => sa <= e.Se && s.fam !== 'alu' ? Infinity : sa >= S3 ? Math.max(1, (sa / a) ** (1 / b)) : (sa / a) ** (1 / b), S: N => N >= e.Ne && s.fam !== 'alu' ? e.Se : a * N ** b }; }
function fatCalc(s, kf = 1) {
  const load = s.load, e = endurance(s, s.size, load), k = load === 'torsion' ? Math.sqrt(3) : 1; // torsion as von Mises equivalent stress
  const sa = kf * k * Math.abs(s.smax - s.smin) / 2, sm = kf * k * (s.smax + s.smin) / 2, smp = Math.max(0, sm);
  const good = 1 / (sa / e.Se + smp / s.su), sod = 1 / (sa / e.Se + smp / s.sy);
  const ger = smp > 0 ? 0.5 * (s.su / smp) ** 2 * (sa / e.Se) * (-1 + Math.sqrt(1 + (2 * smp * e.Se / (s.su * sa || 1e-9)) ** 2)) : e.Se / sa;
  const ny = s.sy / (sa + Math.abs(sm)), sar = smp >= s.su ? Infinity : sa / (1 - smp / s.su), sn = snOf(s, e), N = sar === Infinity ? 0 : sn.N(sar);
  return { e, sa, sm, good, sod, ger, ny, sar, sn, N };
}

// ---------- notch figure ----------
function notchSvg(s, c) {
  const k = [title(16, 18, { hole: 'Plate with a hole in tension', ellipse: 'Elliptical hole or slot', shaft: 'Shoulder fillet on a round shaft', custom: 'Your own notch' }[s.geo])], cy = 120;
  if (s.geo === 'hole' || s.geo === 'ellipse' || s.geo === 'custom') {
    const x0 = 60, x1 = 330, ph = 120, y0 = cy - ph / 2, cx = (x0 + x1) / 2;
    k.push(sv('rect', { x: x0, y: y0, width: x1 - x0, height: ph, fill: '#3a4556', stroke: STEEL }));
    const rx = s.geo === 'hole' ? Math.min(46, s.hd / s.W * ph / 2) : s.geo === 'ellipse' ? Math.min(40, 40 * s.eb / Math.max(s.ea, s.eb)) : 10, ry = s.geo === 'hole' ? rx : s.geo === 'ellipse' ? Math.min(48, 48 * s.ea / Math.max(s.ea, s.eb)) : 10;
    // flow lines bunch round the hole
    for (let i = 1; i < 8; i++) { const y = y0 + ph * i / 8, off = y - cy, bulge = Math.abs(off) < ry + 18 ? Math.sign(off || 1) * Math.max(0, ry + 8 - Math.abs(off)) * 0.9 : 0;
      const fd = `M${x0 + 4} ${y} C ${cx - 60} ${y}, ${cx - 30} ${y + bulge}, ${cx} ${y + bulge} S ${cx + 60} ${y}, ${x1 - 4} ${y}`; k.push(sv('path', { d: fd, fill: 'none', stroke: '#6f7f96', 'stroke-width': 1 }));
      // stress flows along the lines, crowding (and hurrying) past the hole
      k.push(...MO.dots(fd, { n: 2, dur: 3.2, r: 1.8, c: Math.abs(off) < ry + 18 ? '#ff9a85' : '#cfe3ff', op: 0.85, off: i * 0.37 })); }
    k.push(sv('ellipse', { cx, cy, rx, ry, fill: '#15181d', stroke: '#c9d2de', 'stroke-width': 1.4 }));
    k.push(MO.pulse(sv('circle', { cx, cy: cy - ry, r: 5, fill: RED }), 1.8), MO.pulse(sv('circle', { cx, cy: cy + ry, r: 5, fill: RED }), 1.8));
    for (let i = 0; i < 4; i++) { const y = y0 + ph * (i + 0.5) / 4; k.push(MO.tug(arrow(x0 - 4, y, x0 - 30, y, RED, 1.5), -3, 0), MO.tug(arrow(x1 + 4, y, x1 + 30, y, RED, 1.5), 3, 0)); }
    if (s.geo === 'hole') k.push(...dimL(cx - rx, cy, cx + rx, cy, `d ${fmt(s.hd, 1)}`, { ly: cy + 4 }), ...dimL(x1 + 40, y0, x1 + 40, y0 + ph, `W ${fmt(s.W, 0)}`));
    if (s.geo === 'ellipse') k.push(...dimL(cx + rx + 6, cy - ry, cx + rx + 6, cy + ry, `2a ${fmt(2 * s.ea, 1)}`), T(cx, y0 + ph + 18, `2b ${fmt(2 * s.eb, 1)} along the load`, { s: 10.5, c: INK }));
    k.push(T(cx + rx + 8, cy - ry - 6, 'peak stress', { a: 'start', s: 10, c: RED, h: 1 }), ii(cx - rx - 16, cy - ry - 6, 'ftpeak'), ii(x0 + 12, y0 + ph + 16, 'ftnom'));
  } else {
    const L = 270, x0 = 64, sc = Math.min(110 / s.D, 4), RD = s.D * sc / 2, Rd = s.d * sc / 2, rr = Math.max(3, Math.min(s.r * sc, RD - Rd + 6)), xs = x0 + 150;
    k.push(sv('path', { d: `M${x0} ${cy - Rd} H${xs - rr} Q ${xs} ${cy - Rd} ${xs} ${cy - Rd - Math.min(rr, RD - Rd)} V${cy - RD} H${x0 + L} V${cy + RD} H${xs} V${cy + Rd + Math.min(rr, RD - Rd)} Q ${xs} ${cy + Rd} ${xs - rr} ${cy + Rd} H${x0} Z`, fill: '#3a4556', stroke: STEEL, 'stroke-width': 1.3 }));
    k.push(ln(x0 - 8, cy, x0 + L + 8, cy, { c: '#5b6676', d: '8 3 2 3' }));
    k.push(MO.pulse(sv('circle', { cx: xs - rr * 0.3, cy: cy - Rd - rr * 0.3, r: 5, fill: RED }), 1.8), MO.pulse(sv('circle', { cx: xs - rr * 0.3, cy: cy + Rd + rr * 0.3, r: 5, fill: RED }), 1.8));
    for (const f of [-0.6, 0.6]) k.push(...MO.dots(`M${x0 + 4} ${cy + f * Rd} L${xs - rr} ${cy + f * Rd} Q${xs} ${cy + f * Rd} ${xs + 6} ${cy + f * (Rd + (RD - Rd) * 0.5)} L${x0 + L - 4} ${cy + f * (Rd + (RD - Rd) * 0.5)}`, { n: 3, dur: 3, r: 1.8, c: '#ff9a85', op: 0.8, off: f > 0 ? 0.5 : 0 }));
    if (s.load === 'torsion') k.push(sv('path', { d: `M${x0 + 30} ${cy - Rd - 14} A 12 ${Rd + 14} 0 0 1 ${x0 + 30} ${cy + Rd + 14}`, fill: 'none', stroke: RED, 'stroke-width': 1.8 }), head(x0 + 34, cy + Rd + 6, x0 + 30, cy + Rd + 14, RED), T(x0 + 14, cy - Rd - 18, 'T', { c: RED, s: 12, w: 600 }));
    else if (s.load === 'axial') k.push(MO.tug(arrow(x0 - 2, cy, x0 - 30, cy, RED, 2), -3, 0), MO.tug(arrow(x0 + L + 2, cy, x0 + L + 30, cy, RED, 2), 3, 0));
    else k.push(sv('path', { d: `M${x0 + 18} ${cy - Rd - 24} A 22 22 0 0 0 ${x0 + 18} ${cy + Rd + 24}`, fill: 'none', stroke: RED, 'stroke-width': 1.8 }), head(x0 + 10, cy + Rd + 18, x0 + 18, cy + Rd + 24, RED), T(x0 + 4, cy - Rd - 26, 'M', { c: RED, s: 12, w: 600 }));
    k.push(...dimL(x0 + 80, cy - Rd, x0 + 80, cy + Rd, `d ${fmt(s.d, 0)}`), ...dimL(x0 + L - 30, cy - RD, x0 + L - 30, cy + RD, `D ${fmt(s.D, 0)}`, { lx: x0 + L - 36, a: 'end' }));
    k.push(T(xs + 8, cy - RD - 8, `fillet r ${fmt(s.r, 1)}`, { a: 'start', s: 10.5, c: INK, h: 1 }), ii(xs - 28, cy - RD - 4, 'ftfillet'), ii(x0 + 120, cy + Rd + 24, 'ftnom'));
  }
  const rx = 410;
  k.push(T(rx, 60, 'Stress concentration Kt', { a: 'start', s: 10.5 }), T(rx, 80, fmt(c.kt, 2), { a: 'start', c: INK, s: 15, w: 700 }),
    T(rx, 104, `notch sensitivity q ${fmt(c.q, 2)}`, { a: 'start', s: 10.5 }), T(rx, 126, 'Fatigue factor Kf', { a: 'start', s: 10.5 }), T(rx, 146, fmt(c.kf, 2), { a: 'start', c: AMBER, s: 15, w: 700 }),
    T(rx, 168, `notch radius ${fmt(c.r, 2)} mm`, { a: 'start', s: 10 }));
  k.push(ii(rx + 150, 76, 'ftkt'), ii(rx + 150, 100, 'ftq'));
  return mk(600, 212, 'Notch and stress concentration', k);
}

// ---------- cards: fatigue ----------
const KPRE = {
  hole: { name: 'Hole in a flat bar', geo: 'hole', W: 40, hd: 10 },
  shaft: { name: 'Shaft shoulder, bending', geo: 'shaft', D: 36, d: 30, r: 1.5, load: 'bend' },
  shaftT: { name: 'Shaft shoulder, torsion', geo: 'shaft', D: 50, d: 40, r: 2, load: 'torsion' },
  slot: { name: 'Slot across the load', geo: 'ellipse', ea: 10, eb: 2 },
};
const FST = state('mech.fat', { mat: '42crmo4', fam: 'steel', su: 1000, sy: 750, surf: 'machined', load: 'bend', size: 30, rel: 90, smax: 220, smin: -220, useKf: 'yes', preset: 'shaft', smax: 100, smin: -100 });
function notchCard() {
  const st = state('mech.fatkt', Object.assign({ preset: 'shaft', ktc: 2.5, rc: 1 }, KPRE.shaft, { W: 40, hd: 10, ea: 10, eb: 2 }));
  const I = { geo: sel(st.geo, [['hole', 'Hole in a plate (tension)'], ['shaft', 'Shoulder fillet on a round shaft'], ['ellipse', 'Elliptical hole or slot (wide plate)'], ['custom', 'Enter Kt from a chart']]), W: num(st.W, { min: 0.1 }), hd: num(st.hd, { min: 0.01 }),
    D: num(st.D, { min: 0.1 }), d: num(st.d, { min: 0.1 }), r: num(st.r, { min: 0.01 }), load: sel(st.load, [['bend', 'Bending'], ['axial', 'Tension'], ['torsion', 'Torsion']]), ea: num(st.ea, { min: 0.01 }), eb: num(st.eb, { min: 0.01 }), ktc: num(st.ktc, { min: 1 }), rc: num(st.rc, { min: 0.01 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render(broadcast = true) {
    const c = ktCalc(st), load = st.geo === 'shaft' ? st.load : 'axial', q = qOf(FST.fam, FST.su, c.r, load), kf = 1 + q * (c.kt - 1);
    Object.assign(KF, { kt: c.kt, q, kf, load });
    ctl.replaceChildren(controls(field('Notch', I.geo), st.geo === 'hole' ? field('Plate width W (mm)', I.W) : null, st.geo === 'hole' ? field('Hole diameter d (mm)', I.hd) : null,
      st.geo === 'shaft' ? field('Large diameter D (mm)', I.D) : null, st.geo === 'shaft' ? field('Small diameter d (mm)', I.d) : null, st.geo === 'shaft' ? field('Fillet radius r (mm)', I.r) : null, st.geo === 'shaft' ? field('Load', I.load) : null,
      st.geo === 'ellipse' ? field('Half-width across the load a (mm)', I.ea) : null, st.geo === 'ellipse' ? field('Half-width along the load b (mm)', I.eb) : null,
      st.geo === 'custom' ? field('Kt', I.ktc, 'Peterson\'s charts or FEA') : null, st.geo === 'custom' ? field('Notch radius (mm)', I.rc) : null));
    out.replaceChildren(tiles(tile('Kt (theoretical)', fmt(c.kt, 2), '', 'peak ÷ nominal stress'), tile('Notch sensitivity q', fmt(q, 2), '', `${FAMS.find(f => f[0] === FST.fam)[1].split(' (')[0].toLowerCase()}, Su ${fmt(FST.su, 0)} MPa`), tile('Kf (fatigue)', fmt(kf, 2), '', 'used in the card below'), tile('Nominal stress', c.nom)),
      !c.inRange ? verdict(st.geo === 'hole' ? 'Hole wider than about 0.65 W: outside the fitted range.' : `h/r ${fmt(c.hr, 2)} is outside the fitted range: treat Kt as a rough guide or use a chart.`, 'warn') : null,
      st.geo === 'shaft' && st.r / st.d < 0.03 ? verdict(`Sharp fillet (r/d ${fmt(st.r / st.d, 3)}): a radius of 0.1 d would lower Kt markedly. Bearing seats can use a relief groove or a spacer with a chamfer.`, 'warn') : null);
    fig.replaceChildren(notchSvg(st, { ...c, q, kf }));
    if (broadcast !== false) subs.forEach(f => f());
  }
  bind('mech.fatkt', st, I, render); subs.notch = render; render();
  return card('Stress concentration', 'holes, fillets and slots: Kt, notch sensitivity and Kf', presetRow('mech.fatkt', st, I, KPRE, render), ctl, fig, out,
    note('Plate with a hole: Heywood, Kt = 2 + (1 − d/W)³ on the net section. Shoulder fillet: Roark\'s fitted curves to Peterson\'s data. Elliptical hole: Kt = 1 + 2a/b. Kf = 1 + q(Kt − 1), with Peterson\'s notch sensitivity q = 1/(1 + a/r). Sharp notches in strong steels lose little of Kt; soft metals and cast iron are less notch sensitive.'));
}
const FPRE = {
  shaft: { name: 'Rotating shaft, reversed bending', mat: '42crmo4', fam: 'steel', su: 1000, sy: 750, surf: 'machined', load: 'bend', size: 30, rel: 90, smax: 100, smin: -100, useKf: 'yes' },
  bracket: { name: 'Bracket, pulsating tension', mat: '6082-t6', fam: 'alu', su: 310, sy: 270, surf: 'machined', load: 'axial', size: 10, rel: 90, smax: 60, smin: 0, useKf: 'yes' },
  spring: { name: 'Torsion bar, ground', mat: '34crnimo6', fam: 'steel', su: 1100, sy: 900, surf: 'ground', load: 'torsion', size: 25, rel: 99, smax: 300, smin: 50, useKf: 'no' },
  hot: { name: 'Link, as-rolled surface', mat: 's355', fam: 'steel', su: 470, sy: 355, surf: 'hot', load: 'axial', size: 20, rel: 90, smax: 120, smin: 20, useKf: 'yes' },
};
function fatigueCard() {
  const st = FST;
  const I = { fam: sel(st.fam, FAMS), su: num(st.su, { min: 1 }), sy: num(st.sy, { min: 1 }), surf: sel(st.surf, Object.entries(SURF).map(([k, v]) => [k, v[2]])), load: sel(st.load, [['bend', 'Bending (rotating or reversed)'], ['axial', 'Tension–compression'], ['torsion', 'Torsion']]),
    size: num(st.size, { min: 0.1 }), rel: sel(st.rel, Object.keys(REL).map(r => [r, `${r}%`])), smax: num(st.smax), smin: num(st.smin), useKf: sel(st.useKf, [['yes', 'Yes: Kf from the card above'], ['no', 'No: smooth part, or stresses already peak']]) };
  const mp = matPick(st, I, 'mech.fat', () => render());
  const ctl = controls(field('Material', mp), field('Behaviour', I.fam), field('Tensile strength Su (MPa)', I.su), field('Yield Sy (MPa)', I.sy), field('Surface', I.surf), field('Load', I.load), field('Diameter or size (mm)', I.size, 'size factor, bending and torsion'),
    field('Reliability', I.rel), field('Maximum nominal stress (MPa)', I.smax, 'shear stress for torsion'), field('Minimum nominal stress (MPa)', I.smin, 'negative for compression'), field('Apply the notch factor?', I.useKf));
  const out = el('div'), ch1 = chartBox(), leg1 = el('div'), ch2 = chartBox(), leg2 = el('div');
  function render() {
    subs.notch?.(false); // q depends on this material: redraw the notch card without a loop
    const kf = st.useKf === 'yes' ? KF.kf : 1, c = fatCalc(st, kf), e = c.e;
    const life = c.N === Infinity || c.N === 0 && c.sar <= e.Se ? 'infinite' : c.N === 0 ? '–' : cyc(c.N);
    out.replaceChildren(tiles(tile('Safety factor (Goodman)', fmt(c.good, 2), '', `Gerber ${fmt(c.ger, 2)} · Soderberg ${fmt(c.sod, 2)}`), tile('Life', life, life === 'infinite' || life === '–' ? '' : 'cycles', st.fam === 'alu' ? 'aluminium has no endurance limit' : `endurance limit ${fmt(e.Se, 0)} MPa`),
      tile('Endurance strength Se', fmt(e.Se, 0), 'MPa', `${fmt(e.base, 0)} × ka ${fmt(e.ka, 2)} × kb ${fmt(e.kb, 2)} × kc ${fmt(e.kc, 2)} × ke ${fmt(e.ke, 3)}`), tile('Alternating stress', fmt(c.sa, 0), 'MPa', kf > 1 ? `× Kf ${fmt(kf, 2)}` : 'no notch factor'),
      tile('Mean stress', fmt(c.sm, 0), 'MPa', st.load === 'torsion' ? 'equivalent (×√3)' : ''), tile('Yield check', fmt(c.ny, 2), '', 'Sy ÷ peak stress')),
      c.good < 1 ? verdict(`Fails in fatigue: the alternating stress is ${fmt(1 / c.good, 2)} × what this part can take with this mean stress. Lower the stress, remove the notch, improve the surface or choose a stronger material.`, 'bad')
        : c.good < 1.3 ? verdict(`Safety factor ${fmt(c.good, 2)}: too little for fatigue, where scatter is large. 1.5–2 is usual; more if loads are uncertain.`, 'warn') : verdict(`Safety factor ${fmt(c.good, 2)} on fatigue (Goodman).`, 'good'),
      c.ny < 1 ? verdict('The peak stress is over yield: the part yields locally on the first cycles. Check it statically first.', 'bad') : null,
      c.sar > c.sn.S3 ? note('Under about 1,000 cycles: this is low-cycle fatigue; the strain–life method gives better answers.') : null,
      st.fam === 'alu' ? note('Aluminium alloys have no true endurance limit: the strength used is at 5 × 10⁸ cycles and life keeps falling slowly with more cycles.') : null);
    // Haigh diagram
    const Sy = st.sy, Su = st.su, top = Math.max(e.Se, c.sa) * 1.35, xs = Array.from({ length: 50 }, (_, i) => i * Su / 49);
    leg1.replaceChildren(lineChart(ch1.svg, [{ label: 'Goodman', pts: [[0, e.Se], [Su, 0]] }, { label: 'Gerber', pts: xs.map(x => [x, e.Se * (1 - (x / Su) ** 2)]), dash: '5 4' }, { label: 'Soderberg', pts: [[0, e.Se], [Sy, 0]], dash: '2 3' }, { label: 'Yield (Langer)', pts: Sy > top ? [[Sy - top, top], [Sy, 0]] : [[0, Sy], [Sy, 0]], color: RED }],
      { xlab: 'Mean stress (MPa)', ylab: 'Alternating stress (MPa)', unit: 'MPa', ylo: 0, yhi: top, H: 210, points: [{ x: Math.max(0, c.sm), y: c.sa, label: 'your part', color: sfCol(c.good) }] }) || '');
    // S–N curve
    const Nmax = st.fam === 'alu' ? 1e9 : 1e8, ns = Array.from({ length: 60 }, (_, i) => 10 ** (3 + i * (Math.log10(Nmax) - 3) / 59));
    const pN = c.N === Infinity || c.N === 0 ? e.Ne * (st.fam === 'alu' ? 1 : 3) : Math.min(Nmax, Math.max(1e3, c.N));
    leg2.replaceChildren(lineChart(ch2.svg, [{ label: 'S–N curve', pts: ns.map(n => [n, c.sn.S(n)]) }], { xlab: 'Cycles to failure', ylab: 'Stress amplitude (MPa)', unit: 'MPa', logx: true, H: 200, xticks: [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9], xfmt: x => '10' + '⁰¹²³⁴⁵⁶⁷⁸⁹'[Math.round(Math.log10(x))], hlines: [{ y: e.Se, label: st.fam === 'alu' ? 'at 5 × 10⁸' : 'endurance', color: AMBER }], points: isFinite(c.sar) ? [{ x: pN, y: Math.min(c.sar, c.sn.S3 * 1.2), label: 'your part' }] : [] }) || '');
    subs.forEach(f => f !== render && f.miner && f());
  }
  bind('mech.fat', st, I, render); subs.push(render); render();
  return card('Fatigue strength and life', 'endurance limit, mean stress (Goodman) and S–N life', presetRow('mech.fat', st, I, FPRE, render), ctl, out, h4('Mean stress diagram'), ch1.node, leg1, h4('S–N curve'), ch2.node, leg2,
    note('Endurance: 0.5 Su for steels (700 MPa above Su 1,400), 0.4 Su for cast iron, and for aluminium 0.4 Su (130 MPa cap) at 5 × 10⁸ cycles, times the Marin factors for surface, size, load and reliability (Shigley). Torsion is converted to von Mises equivalent stress. The S–N line runs from f·Su at 10³ cycles to Se. Compressive mean stress is taken as giving no benefit.'));
}
function minerCard() {
  const st = state('mech.fatm', { m1: 300, n1: 1e4, i1: 0, m2: 200, n2: 1e5, i2: 0, m3: 150, n3: 1e6, i3: 0 });
  const I = {}; for (const i of [1, 2, 3]) { I['m' + i] = num(st['m' + i]); I['i' + i] = num(st['i' + i]); I['n' + i] = num(st['n' + i], { min: 0 }); }
  const ctl = controls(...[1, 2, 3].flatMap(i => [field(`Block ${i}: max stress (MPa)`, I['m' + i]), field(`Block ${i}: min stress (MPa)`, I['i' + i]), field(`Block ${i}: cycles`, I['n' + i])]));
  const out = el('div');
  function render() {
    const kf = FST.useKf === 'yes' ? KF.kf : 1, rows = [1, 2, 3].map(i => { const c = fatCalc({ ...FST, smax: st['m' + i], smin: st['i' + i] }, kf); return { i, n: st['n' + i], N: c.N === 0 ? Infinity : c.N, sar: c.sar }; });
    const D = rows.reduce((a, r) => a + (isFinite(r.N) ? r.n / r.N : 0), 0);
    out.replaceChildren(table(['Block', 'Equivalent stress (MPa)', 'Cycles applied', 'Cycles to failure', 'Damage'], rows.map(r => [r.i, isFinite(r.sar) ? fmt(r.sar, 0) : '–', cyc(r.n), cyc(r.N), isFinite(r.N) ? fmt(r.n / r.N, 3) : '0'])),
      tiles(tile('Damage sum D', fmt(D, 3), '', 'failure expected near 1'), tile('Repeats of this sequence', D > 0 ? fmt(1 / D, D > 0.1 ? 1 : 0) : '∞', '', 'until D = 1')),
      D >= 1 ? verdict(`Damage ${fmt(D, 2)}: expected to fail within this load sequence.`, 'bad') : D > 0.5 ? verdict(`Damage ${fmt(D, 2)}: many designs limit D to 0.3–0.5 because of scatter and load-order effects.`, 'warn') : verdict(`Damage ${fmt(D, 3)} for one sequence.`, 'good'));
  }
  render.miner = true;
  bind('mech.fatm', st, I, render); subs.push(render); render();
  return card('Mixed loads (Miner\'s rule)', 'damage from blocks of different stress', ctl, out,
    note('Uses the material, surface, size and notch from the cards above. Damage D = Σ n/N; failure is predicted at D = 1, but real tests scatter from about 0.3 to 3. Cycles below the endurance limit add no damage here, which is unsafe if large cycles have started a crack.'));
}
function fatRefCard() {
  return card('Fatigue reference', 'first estimates and good practice',
    h4('Stress concentration, first estimates (Shigley Table 7-1)'),
    table(['Feature', 'Bending', 'Torsion', 'Axial'], [['Shoulder fillet, sharp (r/d 0.02)', '2.7', '2.2', '3.0'], ['Shoulder fillet, well rounded (r/d 0.1)', '1.7', '1.5', '1.9'], ['End-milled keyseat (r/d 0.02)', '2.14', '3.0', '–'], ['Sled-runner keyseat', '1.7', '–', '–'], ['Retaining ring groove', '5.0', '3.0', '5.0']]),
    h4('Threads in fatigue, Kf (Shigley Table 6-1)'),
    table(['Thread', 'Grades 4.6–5.8', 'Grades 8.8–12.9'], [['Rolled', '2.2', '3.0'], ['Cut', '2.8', '3.8'], ['Fillet under the head', '2.1', '2.3']]),
    h4('Welded steel, fatigue class at 2 million cycles (EN 1993-1-9)'),
    table(['Detail', 'Stress range ΔσC (MPa)'], [['Plain rolled plate, edges machined', '160'], ['Butt weld ground flush, inspected', '112'], ['Butt weld as welded', '90'], ['Transverse fillet-welded attachment', '80'], ['Longitudinal attachment (long)', '56'], ['Load-carrying fillet weld (throat)', '36–45']]),
    h4('Making a part last longer'),
    el('ul', { class: 'th-list' }, ...['Increase fillet radii and avoid sharp corners, keyways and grooves at highly stressed places.', 'Improve the surface: grinding or polishing, and remove decarburisation and machining marks.', 'Shot peening, rolling fillets and cold-rolled threads put the surface in compression.',
      'Keep the mean stress low: preload bolts so they see a small alternating stress.', 'Avoid fretting: tight fits and clamping stop small slip between parts.', 'Corrosion lowers fatigue strength greatly and removes the endurance limit: protect the surface.'].map(t => el('li', { text: t }))),
    note('Fatigue scatters widely: these estimates are for design starting points. Critical parts need test data or a code method (EN 1993-1-9 for welded steel, FKM guideline for machine parts).'));
}

// ---------- shafts ----------
const SPRE = {
  gear: { name: 'Gearbox shaft', mat: '42crmo4', fam: 'steel', su: 1000, sy: 750, E: 210, surf: 'machined', rel: 90, d: 35, M: 250, T: 400, Ta: 0, kf: 1.7, kfs: 1.5, n: 2 },
  pulley: { name: 'Belt pulley shaft', mat: 'c45', fam: 'steel', su: 620, sy: 340, E: 210, surf: 'machined', rel: 90, d: 30, M: 180, T: 150, Ta: 0, kf: 2.14, kfs: 3, n: 2 },
  drive: { name: 'Drive shaft, reversing', mat: '34crnimo6', fam: 'steel', su: 1100, sy: 900, E: 210, surf: 'ground', rel: 99, d: 25, M: 40, T: 300, Ta: 150, kf: 1.5, kfs: 1.4, n: 2 },
};
const SST = state('mech.shaft', Object.assign({ preset: 'gear', span: 150 }, SPRE.gear));
// loads from the Gears, Belts and Chains pages: the force acts midway between two bearings
const fres = d => d.Ft != null ? Math.hypot(d.Ft, d.Fr) : d.F;
const LSRC = (shaftSide) => [['gear', 'Gears, pinion shaft', d => `${d.label}: ${fmt(d.T1, 1)} N·m, ${fmt(fres(d), 0)} N at ${fmt(d.n1, 0)} rpm`, d => shaftSide(d.T1, fres(d), d.n1, d.Fa)], ['gear', 'Gears, wheel shaft', d => `${fmt(d.T2, 1)} N·m at ${fmt(d.n2, 0)} rpm`, d => shaftSide(d.T2, fres(d), d.n2, d.Fa)],
  ['belt', 'Belt drive, driven shaft', d => `${d.label}: ${fmt(d.Tdvn, 1)} N·m, ${fmt(d.F, 0)} N at ${fmt(d.n2, 0)} rpm`, d => shaftSide(d.Tdvn, d.F, d.n2, 0)], ['chain', 'Chain drive, driven shaft', d => `${d.label}: ${fmt(d.Tdvn, 1)} N·m, ${fmt(d.F, 0)} N at ${fmt(d.n2, 1)} rpm`, d => shaftSide(d.Tdvn, d.F, d.n2, 0)]];
function shaftCalc(s, d = s.d) {
  const e = endurance(s, d, 'bend'), Ma = s.M * 1000, Tm = s.T * 1000, Ta = s.Ta * 1000; // N·mm
  const A = Math.sqrt(4 * (s.kf * Ma) ** 2 + 3 * (s.kfs * Ta) ** 2), B = Math.sqrt(3 * (s.kfs * Tm) ** 2);
  const inv = 16 / (Math.PI * d ** 3) * (A / e.Se + B / s.su), nf = 1 / inv;
  const sv = Math.sqrt((32 * s.kf * Ma / (Math.PI * d ** 3)) ** 2 + 3 * (16 * s.kfs * (Tm + Ta) / (Math.PI * d ** 3)) ** 2), ny = s.sy / sv;
  return { e, nf, ny, sv, tau: 16 * (Tm + Ta) / (Math.PI * d ** 3), sb: 32 * Ma / (Math.PI * d ** 3) };
}
function shaftNeed(s) { let lo = 1, hi = 1000; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, c = shaftCalc(s, m); if (Math.min(c.nf, c.ny) >= s.n) hi = m; else lo = m; } return hi; }
function shaftCard() {
  const st = SST;
  const I = { fam: sel(st.fam, FAMS), su: num(st.su, { min: 1 }), sy: num(st.sy, { min: 1 }), E: num(st.E, { min: 1 }), surf: sel(st.surf, Object.entries(SURF).map(([k, v]) => [k, v[2]])), rel: sel(st.rel, Object.keys(REL).map(r => [r, `${r}%`])),
    d: num(st.d, { min: 1 }), M: num(st.M, { min: 0 }), T: num(st.T, { min: 0 }), Ta: num(st.Ta, { min: 0 }), kf: num(st.kf, { min: 1 }), kfs: num(st.kfs, { min: 1 }), n: num(st.n, { min: 1 }), span: num(st.span, { min: 1 }) };
  const mp = matPick(st, I, 'mech.shaft', () => render());
  const set = (k, v) => { st[k] = +v.toPrecision(4); I[k].value = st[k]; };
  const link = U.linkRow(LSRC((Tq, F, n) => { set('T', Tq); set('M', F * st.span / 4 / 1000); store.set('mech.shaft', st); render(); }), 'Use loads from another page (force midway between the bearings)');
  const ctl = controls(field('Material', mp), field('Tensile strength Su (MPa)', I.su), field('Yield Sy (MPa)', I.sy), field('Surface', I.surf), field('Reliability', I.rel), field('Diameter at the section d (mm)', I.d),
    field('Bending moment M (N·m)', I.M, 'reverses every turn'), field('Steady torque T (N·m)', I.T), field('Alternating torque (N·m)', I.Ta, 'reversing or pulsing drives'), field('Kf bending', I.kf, 'fillet, keyseat or groove'), field('Kf torsion', I.kfs), field('Target safety factor', I.n), field('Bearing span (mm)', I.span, 'used with linked loads: M = F·span ÷ 4'));
  const out = el('div'), fig = figBox();
  function render() {
    const c = shaftCalc(st), need = shaftNeed(st), sf = Math.min(c.nf, c.ny);
    out.replaceChildren(tiles(tile('Fatigue safety factor', fmt(c.nf, 2), '', 'DE-Goodman'), tile('Yield safety factor', fmt(c.ny, 2), '', `peak von Mises ${fmt(c.sv, 0)} MPa`), tile('Diameter for factor ' + fmt(st.n, 1), fmt(need, 1), 'mm', 'at this section'),
      tile('Bending stress', fmt(c.sb, 0), 'MPa', 'nominal, 32M/πd³'), tile('Shear stress', fmt(c.tau, 0), 'MPa', 'nominal, 16T/πd³'), tile('Endurance Se', fmt(c.e.Se, 0), 'MPa', `size factor ${fmt(c.e.kb, 2)}`)),
      sf < 1 ? verdict(`Too small: needs about ${fmt(need, 1)} mm for a factor of ${st.n}.`, 'bad') : sf < st.n ? verdict(`Factor ${fmt(sf, 2)} is below the target ${st.n}: ${fmt(need, 1)} mm would meet it.`, 'warn') : verdict(`Safety factor ${fmt(sf, 2)} at this section.`, 'good'));
    // figure: shaft on two bearings with a gear, bending moment below
    const k = [title(16, 18, 'Shaft on two bearings, gear between')], x0 = 60, x1 = 400, cy = 82, r1 = 16, r2 = 20, xg = 250, xs = 200;
    k.push(sv('path', { d: `M${x0 - 20} ${cy - r1} H${xs} V${cy - r2} H${x1 + 30} V${cy + r2} H${xs} V${cy + r1} H${x0 - 20} Z`, fill: '#3a4556', stroke: STEEL }), ln(x0 - 30, cy, x1 + 40, cy, { c: '#5b6676', d: '8 3 2 3' }));
    for (const bx of [x0, x1]) k.push(sv('rect', { x: bx - 12, y: cy - (bx === x0 ? r1 : r2) - 12, width: 24, height: 12, fill: '#56657c', stroke: STEEL }), sv('rect', { x: bx - 12, y: cy + (bx === x0 ? r1 : r2), width: 24, height: 12, fill: '#56657c', stroke: STEEL }),
      sv('polygon', { points: `${bx},${cy + (bx === x0 ? r1 : r2) + 12} ${bx - 12},${cy + (bx === x0 ? r1 : r2) + 30} ${bx + 12},${cy + (bx === x0 ? r1 : r2) + 30}`, fill: 'none', stroke: STEEL }));
    k.push(sv('rect', { x: xg - 14, y: cy - 46, width: 28, height: 92, rx: 3, fill: '#52617a', stroke: STEEL }));
    for (let i = 0; i < 9; i++) k.push(ln(xg - 14, cy - 42 + i * 10.5, xg + 14, cy - 42 + i * 10.5, { c: '#6f7f96' }));
    // the shaft turning: marks run round its surface (seen side-on as streaks across it)
    for (const [xa, xb, rr] of [[x0 - 20, xs, r1], [xs, x1 + 30, r2]]) for (const f of [-0.55, 0, 0.55]) k.push(...MO.dash(`M${xa + 4} ${cy + f * rr} L${xb - 4} ${cy + f * rr}`, { speed: 30, w: 1.2, op: 0.22, c: '#e6edf6', da: '2 16' }));
    k.push(MO.tug(arrow(xg, cy - 70, xg, cy - 48, RED, 2), 0, 3), T(xg + 8, cy - 60, 'gear force', { a: 'start', s: 10, c: RED, h: 1 }));
    k.push(sv('path', { d: `M${x1 + 34} ${cy - 30} A 10 30 0 0 1 ${x1 + 34} ${cy + 30}`, fill: 'none', stroke: AMBER, 'stroke-width': 1.8 }), head(x1 + 38, cy + 22, x1 + 34, cy + 30, AMBER), T(x1 + 48, cy - 26, `T ${fmt(st.T, 0)} N·m`, { a: 'start', s: 10.5, c: INK, h: 1 }));
    k.push(T(xs - 4, cy - r2 - 8, 'shoulder', { a: 'end', s: 10, h: 1 }));
    // bending moment diagram
    const by = 186, Mh = 46;
    k.push(ln(x0, by, x1, by, { c: DIM }), sv('polygon', { points: `${x0},${by} ${xg},${by - Mh} ${x1},${by}`, fill: BLUE, 'fill-opacity': 0.18, stroke: BLUE, 'stroke-width': 1.5 }), T(xg, by - Mh - 6, `M ${fmt(st.M, 0)} N·m (max)`, { s: 10.5, c: INK, h: 1 }), T(x0 - 6, by + 4, 'M', { a: 'end', s: 11, c: BLUE }));
    const mAtStep = (xs - x0) / (xg - x0); k.push(ln(xs, by, xs, by - Mh * mAtStep, { c: AMBER, d: '3 3' }), T(xs, by + 14, 'check every step, keyseat and groove', { s: 10 }));
    k.push(T(470, 150, 'Fatigue factor', { a: 'start', s: 10.5 }), T(470, 170, fmt(c.nf, 2), { a: 'start', c: sfCol(c.nf), s: 15, w: 700 }));
    k.push(ii(x0, cy - r1 - 26, 'shbear'), ii(xg - 24, cy - 38, 'shmom'), ii(x1 + 46, cy + 12, 'shtor'), ii(xs - 66, cy - r2 - 12, 'shstep'));
    fig.replaceChildren(mk(600, 214, 'Shaft and bending moment', k));
    subs2.forEach(f => f());
  }
  bind('mech.shaft', st, I, render); render();
  return card('Shaft size', 'rotating shaft: bending reverses each turn, torque mostly steady', presetRow('mech.shaft', st, I, SPRE, render), link, ctl, fig, out,
    note('DE-Goodman (Shigley): 1/n = 16/(πd³)·[√(4(Kf·Ma)² + 3(Kfs·Ta)²)/Se + √(4(Kf·Mm)² + 3(Kfs·Tm)²)/Su], with the rotating bending moment fully alternating and the steady torque as mean. The endurance strength includes surface, size and reliability factors. Check each section where diameter changes or there is a keyseat or groove, using its own moment and Kf.'));
}
const subs2 = [];
function critCard() {
  const st = state('mech.crit', { L: 600, m: 15, rpm: 2500, rho: 7.85 });
  const I = { L: num(st.L, { min: 1 }), m: num(st.m, { min: 0 }), rpm: num(st.rpm, { min: 0 }), rho: num(st.rho, { min: 0.1 }) };
  const ctl = controls(field('Bearing span L (mm)', I.L), field('Mass at mid-span (kg)', I.m, 'gear, pulley or rotor'), field('Running speed (rpm)', I.rpm), field('Shaft density (g/cm³)', I.rho));
  const out = el('div'), fig = figBox();
  function render() {
    const d = SST.d, E = SST.E * 1000, Im = Math.PI * d ** 4 / 64, A = Math.PI * d * d / 4, L = st.L, mu = st.rho * 1e-6 * A; // kg/mm
    const w1 = (Math.PI / L) ** 2 * Math.sqrt(E * 1e3 * Im / mu), w2 = st.m > 0 ? Math.sqrt(48 * E * 1e3 * Im / (st.m * L ** 3)) : Infinity; // rad/s with E in N/mm² → kg/(mm·s²)·1e3
    const w = 1 / Math.sqrt(1 / w1 ** 2 + (isFinite(w2) ? 1 / w2 ** 2 : 0)), nc = w * 60 / (2 * Math.PI), r = st.rpm / nc;
    out.replaceChildren(tiles(tile('First critical speed', fmt(nc, 0), 'rpm', `shaft alone ${fmt(w1 * 60 / (2 * Math.PI), 0)} rpm`), tile('Running ÷ critical', fmt(r, 2)), tile('Static sag at mid-span', fmt((st.m * 9.81 * L ** 3) / (48 * E * Im), 3), 'mm', 'from the mass')),
      r > 0.7 && r < 1.4 ? verdict('Running close to the critical speed: vibration builds up sharply. Keep below 0.7 × critical, or run well above it and pass through quickly.', 'bad') : r >= 1.4 ? verdict('Running above the critical speed: acceptable if it passes through quickly on start-up and is well balanced.', 'warn') : verdict(`Running at ${fmt(r * 100, 0)}% of the first critical speed.`, 'good'));
    const k = [title(16, 18, 'Whirling: first bending mode')], x0 = 70, x1 = 430, cy = 80, a = Math.min(26, 26 * Math.min(1.5, r));
    const pts = Array.from({ length: 41 }, (_, i) => { const x = i / 40; return `${x0 + x * (x1 - x0)},${cy + a * Math.sin(Math.PI * x)}`; });
    // whirling: the bowed shaft swings round, so side-on it sweeps from one side to the other
    const bow = f => Array.from({ length: 41 }, (_, i) => { const x = i / 40; return `${(x0 + x * (x1 - x0)).toFixed(1)},${(cy + f * a * Math.sin(Math.PI * x)).toFixed(1)}`; }).join(' '), per = MO.lim(1.2 / Math.max(r, 0.15), 0.6, 4);
    k.push(ln(x0, cy, x1, cy, { c: '#5b6676', d: '6 4' }), MO.anim(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: r > 0.7 && r < 1.4 ? RED : STEEL, 'stroke-width': 5, 'stroke-linecap': 'round' }), 'points', [bow(1), bow(-1), bow(1)], per, { kt: '0;0.5;1', mode: 'spline' }));
    for (const bx of [x0, x1]) k.push(sv('polygon', { points: `${bx},${cy + 4} ${bx - 11},${cy + 22} ${bx + 11},${cy + 22}`, fill: 'none', stroke: STEEL, 'stroke-width': 1.4 }));
    if (st.m > 0) k.push(MO.tug(sv('rect', { x: (x0 + x1) / 2 - 10, y: cy + a - 30, width: 20, height: 60, rx: 3, fill: '#52617a', stroke: STEEL }), 0, -2 * a, per, { kt: '0;0.5;1' }), T((x0 + x1) / 2 + 16, cy + a - 34, `${fmt(st.m, 1)} kg`, { a: 'start', s: 10.5, c: INK }));
    k.push(...dimL(x0, cy + 46, x1, cy + 46, `L ${fmt(L, 0)} · d ${fmt(d, 0)}`, { ly: cy + 62 }));
    k.push(T(470, 64, 'Critical speed', { a: 'start', s: 10.5 }), T(470, 84, `${fmt(nc, 0)} rpm`, { a: 'start', c: INK, s: 15, w: 700 }), T(470, 106, `running ${fmt(st.rpm, 0)} rpm`, { a: 'start', s: 10.5 }));
    k.push(ii(x0 + 60, cy - 18, 'shcrit'));
    fig.replaceChildren(mk(600, 156, 'Shaft whirling', k));
  }
  bind('mech.crit', st, I, render); subs2.push(render); render();
  return card('Critical speed', 'whirling of a shaft on two bearings', ctl, fig, out,
    note('Uses the diameter and E from the card above. Shaft alone: ω = (π/L)²·√(EI/(ρA)); a mass at mid-span: ω = √(48EI/(mL³)); combined by Dunkerley, 1/ω² = Σ 1/ωi², which slightly under-estimates (safe side). Bearings and housings that flex lower it further.'));
}
// DIN 6885-1 parallel keys: shaft diameter range → b × h and shaft keyway depth t1
const KEYS = [[6, 8, 2, 2, 1.2], [8, 10, 3, 3, 1.8], [10, 12, 4, 4, 2.5], [12, 17, 5, 5, 3], [17, 22, 6, 6, 3.5], [22, 30, 8, 7, 4], [30, 38, 10, 8, 5], [38, 44, 12, 8, 5], [44, 50, 14, 9, 5.5], [50, 58, 16, 10, 6], [58, 65, 18, 11, 7], [65, 75, 20, 12, 7.5], [75, 85, 22, 14, 9], [85, 95, 25, 14, 9], [95, 110, 28, 16, 10], [110, 130, 32, 18, 11]];
const keyOf = d => KEYS.find(k => d > k[0] && d <= k[1]) || (d <= 6 ? KEYS[0] : KEYS[KEYS.length - 1]);
function keyCalc(s) { const [, , b, h, t1] = keyOf(s.d), F = 2 * s.T * 1000 / s.d, l = s.l - (s.form === 'A' ? b : 0); return { b, h, t1, F, l, tau: F / (b * l), p: F / ((h - t1) * l), lreq: F / ((h - t1) * s.pa) + (s.form === 'A' ? b : 0) }; }
function keyCard() {
  const st = state('mech.key', { d: 35, T: 400, l: 65, form: 'A', hub: 'steel', pa: 150 });
  const I = { d: num(st.d, { min: 6, max: 130 }), T: num(st.T, { min: 0 }), l: num(st.l, { min: 1 }), form: sel(st.form, [['A', 'Form A (round ends)'], ['B', 'Form B (square ends)']]), hub: sel(st.hub, [['steel', 'Steel hub'], ['iron', 'Cast iron hub'], ['alu', 'Aluminium hub']]), pa: num(st.pa, { min: 1 }) };
  I.hub.addEventListener('change', () => { st.pa = { steel: 150, iron: 80, alu: 60 }[I.hub.value]; I.pa.value = st.pa; });
  const ctl = controls(field('Shaft diameter (mm)', I.d), field('Torque (N·m)', I.T), field('Key length (mm)', I.l), field('Key form', I.form), field('Hub', I.hub), field('Allowable side pressure (MPa)', I.pa, 'steady load; halve for shock'));
  const out = el('div'), fig = figBox();
  function render() {
    const c = keyCalc(st), sf = st.pa / c.p;
    out.replaceChildren(tiles(tile('Key b × h', `${c.b} × ${c.h}`, 'mm', `keyway depth in shaft ${c.t1} mm`), tile('Side pressure on the hub', fmt(c.p, 0), 'MPa', `allowable ${st.pa} MPa`), tile('Key shear stress', fmt(c.tau, 0), 'MPa', `force ${fmt(c.F / 1000, 1)} kN at the shaft surface`), tile('Length needed', fmt(c.lreq, 0), 'mm', 'for the allowable pressure')),
      sf < 1 ? verdict(`Side pressure ${fmt(c.p, 0)} MPa is over the ${st.pa} MPa allowed: lengthen the key to ${fmt(c.lreq, 0)} mm, use two keys at 180° (about 1.5 × capacity) or a spline.`, 'bad') : verdict(`Side pressure is ${fmt(c.p / st.pa * 100, 0)}% of the allowable.`, sf < 1.2 ? 'warn' : 'good'),
      c.l > 1.5 * st.d ? note('Keys longer than about 1.5 d do not share load evenly along their length: use two keys or a spline instead.') : null);
    const k = [title(16, 18, 'Shaft, key and hub (section)')], cx = 150, cy = 118, R = 56, Rh = 92, sc = R / (st.d / 2), b = c.b * sc, h = c.h * sc, t1 = c.t1 * sc;
    k.push(sv('circle', { cx, cy, r: Rh, fill: '#46536a', stroke: STEEL }), sv('circle', { cx, cy, r: R, fill: '#3a4556', stroke: STEEL }));
    k.push(sv('rect', { x: cx - b / 2, y: cy - R - (h - t1), width: b, height: h, fill: AMBER, 'fill-opacity': 0.85, stroke: '#c9a23a' }));
    k.push(MO.tug(arrow(cx - b / 2 - 30, cy - R - (h - t1) / 2, cx - b / 2 - 2, cy - R - (h - t1) / 2, RED, 2), 3, 0), T(cx - b / 2 - 34, cy - R - (h - t1) / 2 - 8, 'hub pushes', { a: 'end', s: 10, c: RED, h: 1 }));
    k.push(MO.tug(arrow(cx + b / 2 + 30, cy - R + t1 / 2, cx + b / 2 + 2, cy - R + t1 / 2, RED, 2), -3, 0), T(cx + b / 2 + 34, cy - R + t1 / 2 + 4, 'shaft pushes', { a: 'start', s: 10, c: RED, h: 1 }));
    k.push(ln(cx - b / 2 - 4, cy - R, cx + b / 2 + 4, cy - R, { c: RED, w: 2, d: '4 2' }));
    k.push(T(cx, cy + 6, `Ø${fmt(st.d, 0)}`, { s: 12, c: INK, w: 600 }), T(cx, cy + Rh + 18, 'hub', { s: 10.5 }));
    k.push(T(330, 60, `key ${c.b} × ${c.h} × ${fmt(st.l, 0)}`, { a: 'start', s: 11, c: INK, w: 600 }), T(330, 82, `side pressure ${fmt(c.p, 0)} MPa`, { a: 'start', c: sfCol(sf * 1.5), s: 13, w: 700 }), T(330, 104, `shear on the dashed plane ${fmt(c.tau, 0)} MPa`, { a: 'start', s: 10.5 }), T(330, 124, `t1 ${c.t1} mm in the shaft, ${fmt(c.h - c.t1, 1)} mm in the hub`, { a: 'start', s: 10.5 }));
    k.push(ii(cx + b / 2 + 14, cy - R - h - 4, 'shkey'), ii(cx + Rh - 6, cy - Rh + 22, 'shhub'));
    fig.replaceChildren(mk(600, 236, 'Parallel key in shaft and hub', k));
  }
  bind('mech.key', st, I, render); render();
  return card('Parallel key', 'DIN 6885 key size, side pressure and shear', ctl, fig, out,
    note('Key size from DIN 6885-1 by shaft diameter. Force at the shaft surface F = 2T/d; side pressure on the hub p = F/((h − t1)·l′), with l′ the straight bearing length (form A loses its round ends). Hub side pressure usually governs; typical steady allowables are 100–150 MPa in steel, 50–90 MPa in cast iron.'));
}
function bearingCard() {
  const st = state('mech.brg', { type: 'ball', C: 25.5, C0: 13.2, Fr: 3, Fa: 0.8, X: 0.56, Y: 1.6, e: 0.27, rpm: 1500, rel: 90 });
  const I = { type: sel(st.type, [['ball', 'Ball bearing'], ['roller', 'Roller bearing']]), C: num(st.C, { min: 0.01 }), C0: num(st.C0, { min: 0.01 }), Fr: num(st.Fr, { min: 0 }), Fa: num(st.Fa, { min: 0 }), X: num(st.X, { min: 0 }), Y: num(st.Y, { min: 0 }), e: num(st.e, { min: 0 }), rpm: num(st.rpm, { min: 0.01 }), rel: sel(st.rel, [[90, '90%'], [95, '95%'], [96, '96%'], [97, '97%'], [98, '98%'], [99, '99%']]) };
  const ctl = controls(field('Type', I.type), field('Dynamic rating C (kN)', I.C, 'from the bearing table'), field('Static rating C0 (kN)', I.C0), field('Radial load Fr (kN)', I.Fr), field('Axial load Fa (kN)', I.Fa), field('Limit e', I.e, 'X and Y apply above Fa/Fr = e'), field('X', I.X), field('Y', I.Y), field('Speed (rpm)', I.rpm), field('Reliability', I.rel));
  const out = el('div'), ch = chartBox(), leg = el('div');
  const set = (k, v) => { st[k] = +(+v).toPrecision(4); I[k].value = st[k]; };
  const link = U.linkRow(LSRC((Tq, F, n, Fa) => { set('Fr', F / 2 / 1000); set('Fa', (Fa || 0) / 1000); set('rpm', n); store.set('mech.brg', st); render(); }), 'Use loads from another page (each bearing carries half the force)');
  const A1 = { 90: 1, 95: 0.64, 96: 0.55, 97: 0.47, 98: 0.37, 99: 0.25 };
  function render() {
    const P = st.Fr > 0 && st.Fa / st.Fr <= st.e ? st.Fr : st.X * st.Fr + st.Y * st.Fa, p = st.type === 'ball' ? 3 : 10 / 3, L10 = (st.C / Math.max(P, 1e-6)) ** p, h = L10 * 1e6 / (60 * st.rpm) * A1[st.rel];
    const P0 = Math.max(st.Fr, 0.6 * st.Fr + 0.5 * st.Fa), s0 = st.C0 / P0;
    out.replaceChildren(tiles(tile('Rating life', fmt(h, 0), 'hours', `${st.rel}% reliability`), tile('Equivalent load P', fmt(P, 2), 'kN', `C/P ${fmt(st.C / P, 1)}`), tile('Life in revolutions', fmt(L10, L10 < 10 ? 2 : 0), 'million', 'L10'), tile('Static safety s0', fmt(s0, 2), '', 'C0 / P0')),
      h < 5000 ? verdict(`About ${fmt(h, 0)} hours: short for most machines (household 2,000–5,000 h, 8-hour industrial 20,000–30,000 h, continuous 50,000+ h). Choose a larger bearing.`, 'warn') : verdict(`About ${fmt(h, 0)} hours (${fmt(h / 8 / 250, 1)} years at 8 hours a day).`, 'good'),
      s0 < 1 ? verdict('Static safety under 1: the races may dent (brinell) under this load.', 'bad') : null);
    const Ps = Array.from({ length: 50 }, (_, i) => P * (0.3 + i * 2.7 / 49));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Rating life', pts: Ps.map(x => [x, (st.C / x) ** p * 1e6 / (60 * st.rpm) * A1[st.rel]]) }], { xlab: 'Equivalent load P (kN)', ylab: 'Life (hours)', logy: true, H: 190, points: [{ x: P, y: h, label: 'yours' }] }) || '');
  }
  bind('mech.brg', st, I, render); render();
  return card('Rolling bearing life', 'ISO 281 basic rating life', link, ctl, out, h4('Life falls steeply with load'), ch.node, leg,
    note('L10 = (C/P)^p million revolutions, p = 3 for ball and 10/3 for roller bearings; hours = L10·10⁶/(60·n), times the reliability factor a1 (ISO 281). P = Fr when Fa/Fr ≤ e, else X·Fr + Y·Fa, with X, Y and e from the bearing maker\'s table (single-row deep groove ball: X 0.56, Y 1.0–2.3 depending on Fa/C0). Contamination and poor lubrication can shorten life far more than load.'));
}
function shaftRefCard() {
  return card('Shaft and bearing reference', 'fits, keys and good practice',
    h4('Bearing fits (rotating shaft, steady load direction)'),
    table(['Part', 'Light load', 'Normal load', 'Heavy or shock'], [['Shaft (inner ring)', 'j6 / js6', 'k6 (m6 above 40 mm)', 'm6 / n6'], ['Housing (outer ring)', 'H7', 'H7', 'P7 for a rotating outer ring']]),
    h4('DIN 6885 parallel keys'),
    table(['Shaft d (mm)', 'b × h', 'Keyway in shaft t1'], KEYS.map(k => [`${k[0]}–${k[1]}`, `${k[2]} × ${k[3]}`, k[4]])),
    h4('Good practice'),
    el('ul', { class: 'th-list' }, ...['Put shoulders and keyseats where the bending moment is low, and use generous fillets (r ≥ 0.1 d where possible).', 'A sled-runner keyseat has a much lower Kt than an end-milled one.', 'Locate one bearing axially and let the other float, so thermal growth does not load them.',
      'Keep shaft deflection under about 0.001 rad slope at ball bearings and 0.0005 at roller bearings.', 'Check every section: the largest moment is not always where the shaft fails; the notch may be elsewhere.'].map(t => el('li', { text: t }))),
    note('Fit and slope limits are typical recommendations from bearing makers; follow the maker\'s catalogue for the chosen bearing.'));
}

$('#view-fatigue')?.replaceChildren(grid(col(notchCard(), minerCard()), col(fatigueCard(), fatRefCard())));
$('#view-shaft')?.replaceChildren(grid(col(shaftCard(), keyCard()), col(critCard(), bearingCard(), shaftRefCard())));
window.CMS.fatigue = { shoulderKt, ktCalc, qOf, endurance, snOf, fatCalc, shaftCalc, shaftNeed, keyCalc, keyOf, KF };
})();
