/* Mechanical: Vibration & resonance (Structures group). Single degree of freedom response (natural frequency, static
   deflection, magnification, transmissibility, phase, isolation, ISO 10816 severity), choosing isolation mounts for a
   target isolation, natural frequencies and mode shapes of beams with an added mass, and rotor unbalance against
   ISO 21940 (ex 1940) balance grades. First estimates: real structures have more modes and coupled motion. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;
// sine samples for a smooth back-and-forth: values for animate/animateTransform, linear between samples
const SINE = Array.from({ length: 17 }, (_, i) => Math.sin(2 * Math.PI * i / 16)), COSN = SINE.map((_, i) => Math.cos(2 * Math.PI * i / 16));

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff';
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
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: label }), chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const G = 9.81, TAU = 2 * Math.PI;
const mag = (r, z) => 1 / Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2);
const trans = (r, z) => Math.sqrt(1 + (2 * z * r) ** 2) * mag(r, z);
const ZONES = [[1.4, 'A: new machine'], [2.8, 'B: fine for long-term running'], [4.5, 'C: tolerable for a limited time'], [Infinity, 'D: damage likely']]; // ISO 10816-3 group 2, rigid foundation (mm/s rms)
const zone = v => ZONES.find(z => v <= z[0])[1];

// ---------- single degree of freedom ----------
function sdofCalc(s) {
  const k = s.k * 1000, wn = Math.sqrt(k / s.m), fn = wn / TAU, r = s.f / fn, M = mag(r, s.z), Tr = trans(r, s.z), ph = Math.atan2(2 * s.z * r, 1 - r * r) * 180 / Math.PI;
  const X = s.exc === 'base' ? s.Y * Tr : s.F0 / k * M * 1000; // mm
  const v = TAU * s.f * X, rel = s.exc === 'base' ? s.Y * r * r * M : null;
  return { fn, wn, r, M, Tr, ph, X, v, vrms: v / Math.SQRT2, Ft: s.exc === 'base' ? k * (rel / 1000) * Math.sqrt(1 + (2 * s.z * r) ** 2) : s.F0 * Tr, iso: Tr < 1 ? (1 - Tr) * 100 : null,
    dst: s.m * G / k * 1000, Q: 1 / (2 * s.z), fd: fn * Math.sqrt(Math.max(0, 1 - s.z * s.z)), bw: 2 * s.z * fn, rel, ccrit: 2 * Math.sqrt(k * s.m), Mpk: s.z < Math.SQRT1_2 ? 1 / (2 * s.z * Math.sqrt(1 - s.z * s.z)) : 1 };
}
const SPRE = {
  pump: { name: 'Pump on rubber mounts', m: 150, k: 600, z: 0.06, f: 24.2, exc: 'force', F0: 60, Y: 0.1 },
  fan: { name: 'Fan on steel springs', m: 80, k: 120, z: 0.02, f: 16, exc: 'force', F0: 30, Y: 0.1 },
  box: { name: 'Electronics box on a vehicle', m: 5, k: 40, z: 0.08, f: 20, exc: 'base', F0: 10, Y: 0.5 },
  near: { name: 'Machine running near resonance', m: 500, k: 5000, z: 0.05, f: 15, exc: 'force', F0: 800, Y: 0.1 },
  wash: { name: 'Washing machine on spin', m: 40, k: 60, z: 0.1, f: 20, exc: 'force', F0: 80, Y: 0.1 },
};
function sdofCard() {
  const st = state('mech.vib', Object.assign({ preset: 'pump' }, SPRE.pump));
  const I = { m: num(st.m, { min: 0.001 }), k: num(st.k, { min: 0.0001 }), z: num(st.z, { min: 0.001, max: 2 }), f: num(st.f, { min: 0 }), exc: sel(st.exc, [['force', 'A force on the mass (unbalance, impacts)'], ['base', 'The base shakes (vehicle, floor)']]), F0: num(st.F0, { min: 0 }), Y: num(st.Y, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), lg = el('div');
  function render() {
    const c = sdofCalc(st);
    ctl.replaceChildren(controls(field('Mass m (kg)', I.m), field('Stiffness k (N/mm)', I.k, 'all springs together'), field('Damping ratio ζ', I.z, 'rubber 0.05–0.1, steel springs 0.01–0.02'), field('Forcing frequency (Hz)', I.f, 'rpm ÷ 60'), field('Excitation', I.exc),
      st.exc === 'base' ? field('Base amplitude Y (mm)', I.Y, 'peak') : field('Force amplitude F0 (N)', I.F0, 'peak')));
    out.replaceChildren(tiles(tile('Natural frequency', fmt(c.fn, 2), 'Hz', `${fmt(c.fn * 60, 0)} rpm`), tile('Static deflection', fmt(c.dst, 2), 'mm', 'fn ≈ 15.8 ÷ √δ(mm)'), tile('Frequency ratio r', fmt(c.r, 2), '', 'forcing ÷ natural'),
      tile(st.exc === 'base' ? 'Mass amplitude ÷ base' : 'Magnification', fmt(st.exc === 'base' ? c.Tr : c.M, 2), '×', `peak at resonance ${fmt(c.Mpk, 1)}×`), tile('Transmissibility', fmt(c.Tr, 3), '', c.iso != null ? `isolates ${fmt(c.iso, 0)}%` : 'amplifies: no isolation'),
      tile('Amplitude', fmt(c.X, c.X < 0.1 ? 4 : 3), 'mm', `phase lag ${fmt(c.ph, 0)}°`), tile('Velocity', fmt(c.vrms, 2), 'mm/s rms', zone(c.vrms)), tile('Force to the base', fmt(c.Ft, 0), 'N', 'peak'), tile('Q factor', fmt(c.Q, 1), '', `half-power bandwidth ${fmt(c.bw, 2)} Hz`)),
      c.r > 0.75 && c.r < 1.35 ? verdict(`Running near resonance (r = ${fmt(c.r, 2)}): amplitude is ${fmt(c.M, 1)}× the static deflection. Move the natural frequency away by at least 25% or add damping.`, 'bad')
        : c.r >= 1.35 && c.r < Math.SQRT2 ? verdict('Above resonance but below √2 × fn: the mounts still amplify. Softer mounts (lower fn) isolate.', 'warn')
        : c.r >= Math.SQRT2 ? verdict(`Isolating: ${fmt(c.iso, 0)}% of the vibration is kept from the base. The machine passes through resonance when starting and stopping: damping keeps that short-lived peak down.`, 'good')
        : verdict('Below resonance: the mount is stiff for this frequency and passes the force straight through (good for precision, no isolation).', ''),
      c.vrms > 4.5 ? verdict(`Vibration ${fmt(c.vrms, 1)} mm/s rms is in ISO 10816 zone D for a medium machine on a rigid base.`, 'bad') : null);
    fig.replaceChildren(sdofSvg(st, c));
    const pts = r => Array.from({ length: 161 }, (_, i) => i * 0.025).map(x => [x, r(x)]);
    lg.replaceChildren(lineChart(ch.svg, [{ label: 'Magnification (force on mass)', pts: pts(x => mag(x, st.z)) }, { label: 'Transmissibility', pts: pts(x => trans(x, st.z)), color: AMBER }], { xlab: 'Frequency ratio r = f ÷ fn', ylab: 'Ratio', H: 200, logy: true, ylo: 0.01, yticks: [0.01, 0.1, 1, 10, 100],
      marks: [{ x: Math.min(4, c.r), label: 'now' }].concat(Math.abs(c.r - Math.SQRT2) > 0.3 ? [{ x: Math.SQRT2, label: '√2' }] : []) }) || '');
  }
  bind('mech.vib', st, I, render); render();
  return card('Mass on springs', 'natural frequency, resonance and isolation', presetRow('mech.vib', st, I, SPRE, render, 'Situation (sets mass, mounts and forcing)'), ctl, fig, out, h4('Response against frequency ratio'), ch.node, lg,
    note('fn = (1/2π)·√(k/m). Magnification M = 1 ÷ √((1 − r²)² + (2ζr)²); transmissibility T = M·√(1 + (2ζr)²). Isolation only above r = √2, and better the softer the mount; damping lowers the resonance peak but slightly worsens isolation above it. Severity zones: ISO 10816-3, group 2 machines on a rigid base.'));
}
function sdofSvg(st, c) {
  const k = [], cx = 210, gy = 238, my = 118, mh = 54, mw = 160, sx = cx - 46, dx = cx + 46;
  k.push(title(16, 20, `m ${fmt(st.m, 1)} kg on k ${fmt(st.k, 1)} N/mm, ζ ${fmt(st.z, 3)}`));
  k.push(ln(cx - 110, gy, cx + 110, gy, { c: STEEL, w: 2 })); for (let x = cx - 104; x < cx + 110; x += 12) k.push(ln(x, gy, x - 8, gy + 9, { c: DIM }));
  if (st.exc === 'base') k.push(...arrow(cx + 124, gy + 14, cx + 124, gy - 14, AMBER, 1.6), ...arrow(cx + 124, gy - 14, cx + 124, gy + 14, AMBER, 1.6), T(cx + 134, gy + 4, `base ±${fmt(st.Y, 2)} mm`, { a: 'start', s: 10.5, c: AMBER, h: 1 }));
  const z = [], n = 7, y0 = gy, y1 = my + mh; z.push(`${sx},${y0}`, `${sx},${y0 - 10}`); for (let i = 0; i < n; i++) z.push(`${sx + (i % 2 ? -12 : 12)},${y0 - 10 - (i + 0.5) * (y0 - y1 - 20) / n}`); z.push(`${sx},${y1 + 10}`, `${sx},${y1}`);
  // the mass bobs: bigger near resonance (dynamic amplification), a gentle pace whatever the real frequency
  const amp = MO.lim(3 * (c.M || 1), 3, 10), per = 1.1, dyv = SINE.map(v => -v * amp), spr = k => { const yy = y1 + k, q = [`${sx},${y0}`, `${sx},${y0 - 10}`]; for (let i = 0; i < n; i++) q.push(`${sx + (i % 2 ? -12 : 12)},${(y0 - 10 - (i + 0.5) * (y0 - yy - 20) / n).toFixed(1)}`); q.push(`${sx},${yy + 10}`, `${sx},${yy}`); return q.join(' '); };
  k.push(MO.anim(sv('polyline', { points: z.join(' '), fill: 'none', stroke: GREEN, 'stroke-width': 2 }), 'points', dyv.map(spr), per, { mode: 'linear' }));
  k.push(ln(dx, gy, dx, gy - 34, { c: BLUE, w: 2 }), sv('rect', { x: dx - 12, y: gy - 74, width: 24, height: 40, fill: 'none', stroke: BLUE, 'stroke-width': 2 }));
  const bob = sv('g', {}, ln(dx - 8, gy - 52, dx + 8, gy - 52, { c: BLUE, w: 3 }), ln(dx, gy - 52, dx, y1, { c: BLUE, w: 2 }), sv('rect', { x: cx - mw / 2, y: my, width: mw, height: mh, rx: 4, fill: '#2a3340', stroke: STEEL, 'stroke-width': 2 }), T(cx, my + mh / 2 + 5, `m ${fmt(st.m, 1)} kg`, { s: 12, c: INK, w: 600 }));
  k.push(MO.sway(bob, 0, 0, per, { values: dyv.map(v => `0 ${v.toFixed(2)}`).join(';'), mode: 'linear' }));
  if (st.exc === 'force') k.push(...arrow(cx, my - 40, cx, my - 4, AMBER, 2.2), T(cx + 10, my - 30, `F0 sin ωt, ${fmt(st.F0, 0)} N at ${fmt(st.f, 1)} Hz`, { a: 'start', s: 10.5, c: AMBER, h: 1 }));
  k.push(...dimL(cx + mw / 2 + 18, my + 6, cx + mw / 2 + 18, my + mh - 6, '', {}), T(cx + mw / 2 + 26, my + mh / 2 + 4, `x ±${fmt(c.X, c.X < 0.1 ? 4 : 3)} mm`, { a: 'start', s: 10.5, c: INK, h: 1 }));
  k.push(T(sx - 18, (gy + y1) / 2 + 4, 'k', { a: 'end', s: 11, c: GREEN }), T(dx + 18, gy - 50, 'c', { a: 'start', s: 11, c: BLUE }));
  k.push(ii(cx - mw / 2 - 14, my + 12, 'vbmass'), ii(sx - 34, (gy + y1) / 2, 'vbspring'), ii(dx + 34, gy - 54, 'vbdamper'), st.exc === 'force' ? ii(cx - 16, my - 30, 'vbforce') : ii(cx + 124, gy - 26, 'vbforce'));
  // small table of results on the right
  const rx = 430; [['fn', `${fmt(c.fn, 2)} Hz`], ['r', fmt(c.r, 2)], ['T', fmt(c.Tr, 3)], ['isolation', c.iso != null ? `${fmt(c.iso, 0)}%` : 'none']].forEach(([a, b], i) => { k.push(T(rx, 80 + i * 24, a, { a: 'start', s: 11 }), T(588, 80 + i * 24, b, { a: 'end', s: 11, c: INK, w: 600 })); });
  return mk(600, 262, 'Mass, spring and damper', k);
}

// ---------- isolation mounts ----------
function mountCalc(s) {
  const f = s.rpm / 60, Tt = 1 - s.iso / 100;
  let lo = Math.SQRT2 * 1.0001, hi = 200; if (trans(hi, s.z) > Tt) return { f, ok: false };
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (trans(m, s.z) > Tt) lo = m; else hi = m; }
  const r = hi, fn = f / r, d = G / (TAU * fn) ** 2 * 1000, kper = s.m / s.n * (TAU * fn) ** 2 / 1000, load = s.m / s.n * G;
  const type = d < 3 ? 'rubber pads or sandwich mounts' : d < 12 ? 'rubber (elastomer) mounts' : d < 50 ? 'steel coil springs' : 'air springs';
  return { f, r, fn, d, kper, load, type, ok: true };
}
function mountCard() {
  const st = state('mech.mount', { m: 300, n: 4, rpm: 1450, iso: 90, z: 0.05 });
  const I = { m: num(st.m, { min: 0.01 }), n: num(st.n, { min: 1 }), rpm: num(st.rpm, { min: 1 }), iso: num(st.iso, { min: 1, max: 99.9 }), z: num(st.z, { min: 0.001, max: 0.7 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    const c = mountCalc(st);
    ctl.replaceChildren(controls(field('Machine mass (kg)', I.m), field('Number of mounts', I.n), field('Lowest running speed (rpm)', I.rpm, 'the lowest disturbing frequency × 60'), field('Isolation wanted (%)', I.iso), field('Mount damping ζ', I.z)));
    if (!c.ok) { out.replaceChildren(verdict('That isolation cannot be reached with this much damping.', 'bad')); return; }
    out.replaceChildren(tiles(tile('Natural frequency needed', fmt(c.fn, 2), 'Hz', `r = ${fmt(c.r, 2)}`), tile('Static deflection', fmt(c.d, 1), 'mm', 'under the machine weight'), tile('Stiffness per mount', fmt(c.kper, 1), 'N/mm'), tile('Load per mount', fmt(c.load, 0), 'N', `${fmt(c.load / G, 1)} kg`), tile('Mount type', c.type, '', 'by static deflection')),
      note('Assumes the weight is shared equally and the base is much stiffer than the mounts. A soft mount on a flexible floor isolates less: aim for a floor at least 10× stiffer than the mounts. Check sway on start-up, and add snubbers where the machine can be knocked.'));
  }
  bind('mech.mount', st, I, render); render();
  return card('Choosing isolation mounts', 'stiffness and deflection for a target isolation', ctl, out);
}

// ---------- beams ----------
const SUPB = { ss: ['Simply supported', [Math.PI, 2 * Math.PI, 3 * Math.PI], 48, 0.4857, 'mid-span'], cant: ['Cantilever', [1.87510, 4.69409, 7.85476], 3, 0.2357, 'tip'], ff: ['Fixed both ends', [4.73004, 7.85320, 10.99561], 192, 0.3836, 'mid-span'], fp: ['Fixed and pinned', [3.92660, 7.06858, 10.21018], 768 / 7, 0.4371, 'mid-span'] };
const MATB = { steel: ['Steel', 206, 7850], al: ['Aluminium', 70, 2700], ti: ['Titanium', 110, 4430], cfrp: ['Carbon/epoxy, quasi-isotropic', 50, 1550], cud: ['Carbon/epoxy, along the fibres', 130, 1580], gfrp: ['Glass/epoxy', 25, 1900], wood: ['Softwood (spruce)', 11, 450], custom: ['Type the values below'] };
function section(s) {
  if (s.sec === 'rect') return { A: s.b * s.h, I: s.b * s.h ** 3 / 12 };
  if (s.sec === 'round') return { A: Math.PI * s.D ** 2 / 4, I: Math.PI * s.D ** 4 / 64 };
  const di = Math.max(0, s.D - 2 * s.t); return { A: Math.PI * (s.D ** 2 - di ** 2) / 4, I: Math.PI * (s.D ** 4 - di ** 4) / 64 };
}
function beamCalc(s) {
  const sp = SUPB[s.sup] || SUPB.ss, { A, I } = section(s), E = s.E * 1000, rho = s.rho * 1e-9, L = s.L; // MPa, kg/mm³
  const base = Math.sqrt(E * 1000 * I / (rho * A)) / L ** 2 / TAU; // E in N/mm² → ×1000 for kg·mm/s² units
  const f = sp[1].map(l => l * l * base), mb = rho * A * L;
  const keff = sp[2] * E * I / L ** 3, f1m = Math.sqrt(keff * 1000 / (s.M + sp[3] * mb)) / TAU;
  const f1 = s.M > 0 ? f1m : f[0];
  return { A, I, f, f1, mb, keff, sp, near: s.fx > 0 ? [f1, ...f.slice(1)].map(x => Math.abs(x - s.fx) / x).reduce((a, b) => Math.min(a, b)) : null };
}
function modeShape(sup, n, x) { // x in 0..1
  const b = SUPB[sup][1][n], bx = b * x;
  if (sup === 'ss') return Math.sin((n + 1) * Math.PI * x);
  const sg = sup === 'cant' ? (Math.cosh(b) + Math.cos(b)) / (Math.sinh(b) + Math.sin(b)) : (Math.cosh(b) - Math.cos(b)) / (Math.sinh(b) - Math.sin(b));
  return Math.cosh(bx) - Math.cos(bx) - sg * (Math.sinh(bx) - Math.sin(bx));
}
const BPRE = {
  shelf: { name: 'Shelf or bracket arm', sup: 'cant', sec: 'rect', b: 40, h: 6, D: 30, t: 2, L: 400, mat: 'steel', E: 206, rho: 7850, M: 2, fx: 25 },
  boom: { name: 'Carbon camera boom', sup: 'cant', sec: 'tube', b: 20, h: 20, D: 30, t: 1.5, L: 1500, mat: 'cud', E: 130, rho: 1580, M: 1.2, fx: 0 },
  pipe: { name: 'Pipe between supports', sup: 'ss', sec: 'tube', b: 20, h: 20, D: 60.3, t: 3.9, L: 3000, mat: 'steel', E: 206, rho: 7850, M: 0, fx: 24 },
  frame: { name: 'Machine frame member', sup: 'ff', sec: 'rect', b: 50, h: 100, D: 30, t: 2, L: 1200, mat: 'steel', E: 206, rho: 7850, M: 30, fx: 50 },
  arm: { name: 'Drone arm with motor', sup: 'cant', sec: 'tube', b: 20, h: 20, D: 20, t: 1, L: 250, mat: 'cud', E: 130, rho: 1580, M: 0.15, fx: 100 },
};
function beamCard() {
  const st = state('mech.bvib', Object.assign({ preset: 'shelf' }, BPRE.shelf));
  const I = { sup: sel(st.sup, Object.entries(SUPB).map(([k, v]) => [k, v[0]])), sec: sel(st.sec, [['rect', 'Rectangle b × h'], ['tube', 'Round tube'], ['round', 'Round bar']]), b: num(st.b, { min: 0.01 }), h: num(st.h, { min: 0.01 }), D: num(st.D, { min: 0.01 }), t: num(st.t, { min: 0.01 }),
    L: num(st.L, { min: 1 }), mat: sel(st.mat, Object.entries(MATB).map(([k, v]) => [k, v[0]])), E: num(st.E, { min: 0.01 }), rho: num(st.rho, { min: 1 }), M: num(st.M, { min: 0 }), fx: num(st.fx, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = beamCalc(st);
    ctl.replaceChildren(controls(field('Supports', I.sup), field('Section', I.sec), ...(st.sec === 'rect' ? [field('Width b (mm)', I.b), field('Depth h (mm)', I.h, 'in the direction of vibration')] : [field('Outside Ø D (mm)', I.D), st.sec === 'tube' ? field('Wall t (mm)', I.t) : null]),
      field('Length L (mm)', I.L), field('Material', I.mat), field('Modulus E (GPa)', I.E), field('Density (kg/m³)', I.rho), field(`Added mass at the ${c.sp[4]} (kg)`, I.M), field('Forcing frequency (Hz)', I.fx, '0 = none')));
    out.replaceChildren(tiles(tile('First mode', fmt(c.f1, 2), 'Hz', st.M > 0 ? `with the ${fmt(st.M, 2)} kg mass (Rayleigh)` : 'bare beam'), st.M > 0 ? tile('First mode, bare beam', fmt(c.f[0], 2), 'Hz') : null, tile('Second mode', fmt(c.f[1], 1), 'Hz', 'bare beam'), tile('Third mode', fmt(c.f[2], 1), 'Hz', 'bare beam'),
      tile('Beam mass', fmt(c.mb, 3), 'kg'), tile('Stiffness at the mass', fmt(c.keff, 2), 'N/mm', `${fmt(c.sp[2], 1)}·EI ÷ L³`)),
      c.near != null && c.near < 0.2 ? verdict(`A natural frequency is within ${fmt(c.near * 100, 0)}% of the ${fmt(st.fx, 1)} Hz forcing: resonance. Stiffen (deeper section, shorter span) or lighten to push it up, or detune below.`, 'bad') : c.near != null ? verdict(`Nearest natural frequency is ${fmt(c.near * 100, 0)}% away from the forcing: clear of resonance.`, 'good') : null,
      note('Joints and supports are never perfectly fixed: real frequencies are usually 10–30% lower than these.'));
    fig.replaceChildren(beamSvg(st, c));
  }
  I.mat.addEventListener('change', () => { const M = MATB[I.mat.value]; if (M[1]) { st.E = M[1]; st.rho = M[2]; I.E.value = M[1]; I.rho.value = M[2]; } });
  for (const k of ['E', 'rho']) I[k].addEventListener('input', () => { st.mat = 'custom'; I.mat.value = 'custom'; });
  bind('mech.bvib', st, I, render); render();
  return card('Beam natural frequencies', 'first three modes and their shapes', presetRow('mech.bvib', st, I, BPRE, render, 'Part (sets supports, section and mass)'), ctl, fig, out,
    note('Euler–Bernoulli beam: fₙ = (λₙ² ÷ 2πL²)·√(EI ÷ ρA). With an added mass, the first mode by Rayleigh: k = c·EI/L³ at the mass and an effective beam mass (0.24 of the beam for a cantilever tip, 0.49 at mid-span simply supported).'));
}
function beamSvg(st, c) {
  const k = [], x0 = 60, x1 = 440, rh = 72, top = 44, sup = st.sup;
  k.push(title(16, 20, `${SUPB[sup][0]}: mode shapes`));
  for (let n = 0; n < 3; n++) {
    const cy = top + 30 + n * rh, A = 22, N = 80, pts = [], vals = [];
    for (let i = 0; i <= N; i++) vals.push(modeShape(sup, n, i / N));
    const mx = Math.max(...vals.map(Math.abs)) || 1;
    vals.forEach((v, i) => pts.push(`${x0 + (x1 - x0) * i / N},${cy - v / mx * A}`));
    // standing wave: the shape swings between + and −, nodes stay put; higher modes swing faster (in proportion, slowed right down)
    const f0 = n === 0 ? c.f1 : c.f[n], shp = sgn => vals.map((v, i) => `${(x0 + (x1 - x0) * i / N).toFixed(1)},${(cy - sgn * v / mx * A).toFixed(1)}`).join(' ');
    k.push(ln(x0, cy, x1, cy, { c: '#3a3f47', d: '3 3' }), MO.anim(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: [BLUE, AMBER, GREEN][n], 'stroke-width': 2.2 }), 'points', COSN.map(shp), MO.lim(2.4 * c.f1 / f0, 0.45, 2.4), { mode: 'linear' }));
    const wall = x => [ln(x, cy - 16, x, cy + 16, { c: STEEL, w: 3 }), ...[0, 1, 2, 3].map(j => ln(x, cy - 12 + j * 8, x + (x === x0 ? -7 : 7), cy - 16 + j * 8, { c: DIM }))];
    const pin = x => [sv('polygon', { points: `${x},${cy} ${x - 7},${cy + 12} ${x + 7},${cy + 12}`, fill: 'none', stroke: STEEL, 'stroke-width': 1.5 })];
    if (sup === 'ss') k.push(...pin(x0), ...pin(x1)); else if (sup === 'cant') k.push(...wall(x0)); else if (sup === 'ff') k.push(...wall(x0), ...wall(x1)); else k.push(...wall(x0), ...pin(x1));
    const nodes = []; for (let i = 2; i < N - 1; i++) if (vals[i - 1] * vals[i] < 0) nodes.push(x0 + (x1 - x0) * (i - 0.5) / N);
    nodes.forEach(x => k.push(sv('circle', { cx: x, cy, r: 3.5, fill: INK })));
    const f = n === 0 ? c.f1 : c.f[n];
    k.push(T(x1 + 18, cy + 4, `mode ${n + 1}: ${fmt(f, f < 10 ? 2 : 1)} Hz`, { a: 'start', s: 10.5, c: INK, h: 1 }));
    if (n === 1 && nodes.length) k.push(ii(nodes[0], cy + 18, 'vbnode'));
    if (n === 0) { const ia = vals.reduce((b, v, i) => Math.abs(v) > Math.abs(vals[b]) ? i : b, 0); k.push(ii(x0 + (x1 - x0) * ia / N + (ia === N ? -16 : 16), cy - A - 6, 'vbanti')); }
  }
  if (st.M > 0) { const xm = sup === 'cant' ? x1 : (x0 + x1) / 2, cy = top + 30; k.push(sv('rect', { x: xm - 8, y: cy - 30, width: 16, height: 12, fill: STEEL }), T(xm, cy - 34, `${fmt(st.M, 2)} kg`, { s: 10, c: INK, h: 1 })); }
  k.push(T(16, top + 30 + 3 * rh - 10, 'Dots: nodes, where the beam does not move in that mode. Shapes not to scale.', { a: 'start', s: 10 }));
  return mk(600, top + 30 + 3 * rh, 'Beam mode shapes', k);
}

// ---------- unbalance ----------
const GRADES = [[0.4, 'precision grinder spindles, gyroscopes'], [1, 'grinding wheels, tape drives'], [2.5, 'turbines, machine-tool drives, turbochargers'], [6.3, 'fans, pumps, electric motors, general machinery'], [16, 'drive shafts, agricultural machinery, crushers'], [40, 'car wheels and rims, slow crankshafts']];
function unbCalc(s) {
  const w = s.rpm * TAU / 60, U = 9549 * s.G * s.M / s.rpm, e = U / s.M, Ua = s.mu * s.r, F = U * 1e-6 * w * w, Fa = Ua * 1e-6 * w * w;
  return { w, U, e, F, Ua, Fa, gradeA: Ua * s.rpm / (9549 * s.M), per: U / 2 };
}
function unbCard() {
  const st = state('mech.unb', { M: 25, rpm: 2950, G: 6.3, mu: 2, r: 120 });
  const I = { M: num(st.M, { min: 0.001 }), rpm: num(st.rpm, { min: 1 }), G: sel(st.G, GRADES.map(g => [g[0], `G ${g[0]}: ${g[1]}`])), mu: num(st.mu, { min: 0 }), r: num(st.r, { min: 0 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    st.G = +st.G; const c = unbCalc(st);
    ctl.replaceChildren(controls(field('Rotor mass (kg)', I.M), field('Speed (rpm)', I.rpm), field('Balance grade', I.G), field('Measured out-of-balance mass (g)', I.mu, '0 = none'), field('at radius (mm)', I.r)));
    out.replaceChildren(tiles(tile('Allowed residual unbalance', fmt(c.U, 0), 'g·mm', `${fmt(c.per, 0)} g·mm per plane (two planes)`), tile('Allowed centre offset', fmt(c.e, 2), 'µm', 'e = U ÷ M'), tile('Force at speed (allowed)', fmt(c.F, 1), 'N', 'U·ω²'),
      st.mu > 0 ? tile('Measured unbalance', fmt(c.Ua, 0), 'g·mm', `about G ${fmt(c.gradeA, 1)}`) : null, st.mu > 0 ? tile('Force from it', fmt(c.Fa, 0), 'N', `${fmt(c.Fa / (st.M * G), 2)} × the rotor weight`) : null),
      st.mu > 0 ? verdict(c.Ua <= c.U ? 'Within the balance grade.' : `Out of balance by ${fmt(c.Ua / c.U, 1)}× the grade allows: balance it.`, c.Ua <= c.U ? 'good' : 'bad') : null,
      note('ISO 21940-11 (formerly ISO 1940-1): permissible residual unbalance U = 9549·G·M ÷ n g·mm, with G in mm/s, M in kg and n in rpm. Split between two correction planes for rotors longer than about a third of their diameter.'));
  }
  bind('mech.unb', st, I, render); render();
  return card('Unbalance and balance grade', 'allowed unbalance and the force it makes', ctl, out);
}

function refCard() {
  return card('Vibration reference', 'severity, fault frequencies and damping',
    h4('ISO 10816-3 velocity limits (mm/s rms)'),
    table(['Machine', 'A/B', 'B/C', 'C/D'], [['15–300 kW, rigid base', '1.4', '2.8', '4.5'], ['15–300 kW, flexible base', '2.3', '4.5', '7.1'], ['Over 300 kW, rigid base', '2.3', '4.5', '7.1'], ['Over 300 kW, flexible base', '3.5', '7.1', '11']]),
    h4('What the frequency tells you (1× = running speed)'),
    table(['Frequency', 'Likely cause'], [['1×, radial', 'unbalance'], ['1× and 2×, high axial', 'misalignment, bent shaft'], ['many harmonics of 1×', 'looseness, cracked mounting'], ['teeth × speed', 'gear mesh: wear, misalignment'], ['non-integer, high', 'rolling bearing defects (BPFO, BPFI)'], ['2 × mains (100 or 120 Hz)', 'electrical: motor air gap, loose windings'], ['belt length ÷ speed, sub-1×', 'belt wear or slip'], ['0.4–0.48×', 'oil whirl in plain bearings']]),
    h4('Typical damping ratio ζ'),
    table(['Structure', 'ζ'], [['Welded steel', '0.01–0.02'], ['Bolted steel', '0.02–0.05'], ['Aluminium', '0.005–0.02'], ['Carbon fibre composite', '0.005–0.02'], ['Reinforced concrete', '0.03–0.07'], ['Rubber mounts', '0.05–0.15'], ['Wire-rope isolators', '0.1–0.2']]),
    h4('Good practice'),
    list(['Keep natural frequencies at least 20–25% away from every forcing frequency, including harmonics and blade or tooth passing.', 'Isolation needs the forcing frequency above √2 × fn; 3–4 × fn gives 80–90%.', 'Stiffen to raise frequencies; mass lowers them. Damping only helps near resonance.',
      'A softly mounted machine still passes through resonance on start-up: add damping or snubbers.', 'Measure: a tap test with a phone accelerometer app shows the main natural frequencies quickly.']),
    note('Formulas from Thomson, Theory of Vibration; Blevins, Formulas for Natural Frequency and Mode Shape.'));
}

$('#view-vib')?.replaceChildren(grid(col(sdofCard(), mountCard(), unbCard()), col(beamCard(), refCard())));
window.CMS.vib = { sdofCalc, mag, trans, mountCalc, beamCalc, modeShape, unbCalc, section };

})();
