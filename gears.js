/* Mechanical: Gears (Drives group). Spur and helical gear pair geometry, forces and a first strength check
   (Lewis bending and Hertz contact), backlash with centre-distance and temperature effects, gear trains,
   planetary sets, worm drives and a reference card. First estimates: rate gears to ISO 6336 or AGMA 2001 for design. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff', G1 = '#7f93ad', G2 = '#a6865a';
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
const MATK = new Set(['mat', 'sFP', 'sHP', 'E', 'cte']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, label = 'Load case (sets geometry and loads; material is chosen below)', k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: label }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const R = Math.PI / 180, inv = a => Math.tan(a) - a, gcd = (a, b) => b ? gcd(b, a % b) : a;
const sfCol = s => s >= 1.5 ? 'good' : s >= 1.1 ? 'warn' : 'bad';

// ---------- materials: allowable bending (root) and contact stress for long life, modulus, expansion ----------
const MATS = {
  c45: ['Steel C45, normalised', 160, 520, 206000, 11.5], qt: ['Steel 42CrMo4, through-hardened', 260, 720, 206000, 11.5],
  case: ['Case-hardened steel 16MnCr5', 420, 1300, 206000, 11.5], nitr: ['Nitrided steel 31CrMoV9', 350, 1050, 206000, 11.5],
  ci: ['Grey cast iron EN-GJL-250', 55, 340, 110000, 10.5], brz: ['Bronze CuSn12 (wheels)', 80, 300, 100000, 18],
  pom: ['Acetal (POM), moulded', 28, 45, 2800, 110], pa: ['Nylon PA66, moulded', 25, 40, 2000, 90], custom: ['Type the values below'],
};
// Lewis form factor, 20° full depth (Shigley Table 14-2), against the (virtual) tooth number
const LEWIS = [[12, 0.245], [13, 0.261], [14, 0.277], [15, 0.290], [16, 0.296], [17, 0.303], [18, 0.309], [19, 0.314], [20, 0.322], [21, 0.328], [22, 0.331], [24, 0.337], [26, 0.346], [28, 0.353], [30, 0.359], [34, 0.371], [38, 0.384], [43, 0.397], [50, 0.409], [60, 0.422], [75, 0.435], [100, 0.447], [150, 0.460], [300, 0.472], [400, 0.480], [1e6, 0.485]];
const lewisY = z => U.interp(LEWIS, Math.max(12, z));
// dynamic factor (Barth / AGMA forms in SI, v in m/s)
const KV = { ground: ['Ground or shaved (ISO 5–6)', v => Math.sqrt((5.56 + Math.sqrt(v)) / 5.56)], hobbed: ['Hobbed or shaped (ISO 7–8)', v => (3.56 + Math.sqrt(v)) / 3.56], cut: ['Milled or cast (ISO 9–11)', v => (6.1 + v) / 6.1], moulded: ['Moulded plastic', v => (6.1 + v) / 6.1] };

function gearCalc(s) {
  const m = s.m, z1 = Math.round(s.z1), z2 = Math.round(s.z2), an = s.alpha * R, b = s.beta * R, cb = Math.cos(b);
  const mt = m / cb, at = Math.atan(Math.tan(an) / cb), d1 = mt * z1, d2 = mt * z2, a = (d1 + d2) / 2, u = z2 / z1;
  const da1 = d1 + 2 * m, da2 = d2 + 2 * m, df1 = d1 - 2.5 * m, df2 = d2 - 2.5 * m, db1 = d1 * Math.cos(at), db2 = d2 * Math.cos(at);
  const pbt = Math.PI * mt * Math.cos(at), ga = Math.sqrt((da1 / 2) ** 2 - (db1 / 2) ** 2) + Math.sqrt((da2 / 2) ** 2 - (db2 / 2) ** 2) - a * Math.sin(at);
  const ea = ga / pbt, eb = s.b * Math.sin(b) / (Math.PI * m), bb = Math.atan(Math.tan(b) * Math.cos(at));
  const zmin = 2 * cb / Math.sin(at) ** 2, v = Math.PI * d1 * s.n1 / 60000;
  const T1 = s.P * 1000 / (2 * Math.PI * s.n1 / 60), Ft = 2000 * T1 / d1, Fr = Ft * Math.tan(at), Fa = Ft * Math.tan(b), Fn = Ft / (Math.cos(an) * Math.cos(bb));
  const n2 = s.n1 / u, T2 = T1 * u * 0.98;
  // strength (pinion: fewer teeth so the weaker in bending)
  const kv = (KV[s.q] || KV.hobbed)[1](v), zv1 = z1 / cb ** 3, Y1 = lewisY(zv1), sF = kv * Ft / (s.b * m * Y1);
  const nu = s.E < 20000 ? 0.35 : 0.3, ZE = Math.sqrt(1 / (Math.PI * 2 * (1 - nu ** 2) / s.E));
  const ZH = Math.sqrt(2 * Math.cos(bb) / (Math.cos(at) ** 2 * Math.tan(at))), Ze = eb >= 1 ? Math.sqrt(1 / ea) : Math.sqrt((4 - ea) / 3 * (1 - eb) + eb / ea);
  const sH = ZE * ZH * Ze * Math.sqrt(kv * Ft / (s.b * d1) * (u + 1) / u);
  return { m, z1, z2, mt, at, d1, d2, a, u, da1, da2, df1, df2, db1, db2, pbt, ea, eb, bb, zmin, v, T1, T2, Ft, Fr, Fa, Fn, n2, kv, zv1, Y1, sF, ZE, ZH, Ze, sH,
    SF: s.sFP / sF, SH: s.sHP / sH, hunt: gcd(z1, z2) === 1, bm: s.b / m, bd: s.b / d1 };
}

// ---------- involute outline (transverse section) ----------
function gearPath(z, mt, at, cx, cy, sc, rot, o = {}) {
  const r = mt * z / 2, rb = r * Math.cos(at), ra = r + (o.ha ?? 1) * mt * (o.cb ?? 1), rf = Math.max(rb * 0.92, r - 1.25 * mt * (o.cb ?? 1));
  const psi = Math.PI / (2 * z) - (o.bl || 0) / (2 * r), th = rr => { const rr2 = Math.max(rr, rb); return psi + inv(at) - inv(Math.acos(rb / rr2)); };
  const P = (rr, ang) => `${(cx + rr * sc * Math.cos(ang)).toFixed(1)},${(cy - rr * sc * Math.sin(ang)).toFixed(1)}`;
  const N = 7, rs = Array.from({ length: N + 1 }, (_, i) => Math.max(rf, rb) + (ra - Math.max(rf, rb)) * i / N), pts = [];
  const win = o.win; // [centre angle, half width] to draw only the visible teeth of a big wheel
  let c0 = null, c1 = null;
  for (let k = -Math.floor(z / 2); k < Math.ceil(z / 2); k++) {
    const c = rot + 2 * Math.PI * k / z;
    if (win) { let d = Math.abs(((c - win[0]) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); if (d > win[1]) continue; }
    if (c0 === null) c0 = c; c1 = c;
    const tip = Math.max(0, th(ra));
    if (rf < rb) pts.push(P(rf, c - th(rb)));
    for (const rr of rs) pts.push(P(rr, c - Math.max(0, th(rr))));
    pts.push(P(ra, c - tip * 0.3), P(ra, c + tip * 0.3));
    for (const rr of [...rs].reverse()) pts.push(P(rr, c + Math.max(0, th(rr))));
    if (rf < rb) pts.push(P(rf, c + th(rb)));
    pts.push(P(rf, c + Math.PI / z));
  }
  if (win && c0 !== null) { const ri = rf - 4 * mt; for (let j = 0; j <= 24; j++) pts.push(P(ri, c1 + Math.PI / z - (c1 - c0 + 2 * Math.PI / z) * j / 24)); }
  return sv('polygon', { points: pts.join(' '), fill: o.fill || G1, 'fill-opacity': o.op ?? 0.55, stroke: o.stroke || STEEL, 'stroke-width': 0.8, 'stroke-linejoin': 'round' });
}

// ---------- gear pair ----------
const GPRE = {
  conv: { name: 'Conveyor reducer stage', m: 3, z1: 19, z2: 62, alpha: 20, beta: 0, b: 30, n1: 1450, P: 4, q: 'hobbed' },
  heli: { name: 'Helical gearbox stage', m: 2.5, z1: 23, z2: 71, alpha: 20, beta: 15, b: 32, n1: 2900, P: 11, q: 'ground' },
  tool: { name: 'Machine-tool spindle drive', m: 2, z1: 31, z2: 47, alpha: 20, beta: 20, b: 20, n1: 3000, P: 7.5, q: 'ground' },
  robot: { name: 'Small robot joint', m: 0.8, z1: 16, z2: 80, alpha: 20, beta: 0, b: 8, n1: 3000, P: 0.1, q: 'ground' },
  winch: { name: 'Hand winch', m: 2, z1: 13, z2: 65, alpha: 20, beta: 0, b: 16, n1: 30, P: 0.08, q: 'cut' },
  plast: { name: 'Plastic gear train', m: 0.5, z1: 12, z2: 40, alpha: 20, beta: 0, b: 4, n1: 5000, P: 0.005, q: 'moulded' },
};
const PST = state('mech.gear', Object.assign({ preset: 'conv', mat: 'qt', sFP: 260, sHP: 720, E: 206000, cte: 11.5 }, GPRE.conv));
let blRedraw = () => {};
function pairCard() {
  const st = PST;
  const I = { mat: sel(st.mat, Object.entries(MATS).map(([k, v]) => [k, v[0]])), sFP: num(st.sFP, { min: 1 }), sHP: num(st.sHP, { min: 1 }), E: num(st.E, { min: 100 }),
    m: num(st.m, { min: 0.1 }), z1: num(st.z1, { min: 6, step: 1 }), z2: num(st.z2, { min: 6, step: 1 }), alpha: num(st.alpha, { min: 14.5, max: 30 }), beta: num(st.beta, { min: 0, max: 45 }), b: num(st.b, { min: 0.5 }),
    n1: num(st.n1, { min: 0.01 }), P: num(st.P, { min: 0.000001 }), q: sel(st.q, Object.entries(KV).map(([k, v]) => [k, v[0]])) };
  const ctl = el('div'), out = el('div'), fig = figBox(), str = el('div');
  function render() {
    const c = gearCalc(st);
    ctl.replaceChildren(controls(field('Gear material (both gears)', I.mat), field('Allowable root bending stress (MPa)', I.sFP, 'long life, one way'), field('Allowable contact stress (MPa)', I.sHP), field('Young\'s modulus E (MPa)', I.E),
      field('Module m (mm)', I.m, 'normal module: pitch Ø ÷ teeth'), field('Pinion teeth z1', I.z1), field('Wheel teeth z2', I.z2), field('Pressure angle α (°)', I.alpha, '20 is standard'), field('Helix angle β (°)', I.beta, '0 = spur'),
      field('Face width b (mm)', I.b, 'about 8–16 × m'), field('Pinion speed (rpm)', I.n1), field('Power (kW)', I.P), field('Tooth accuracy', I.q)));
    out.replaceChildren(tiles(tile('Ratio', fmt(c.u, 3), ': 1', `z2 ÷ z1 = ${c.z2} ÷ ${c.z1}`), tile('Centre distance', fmt(c.a, 2), 'mm', '(d1 + d2) ÷ 2'), tile('Pitch Ø pinion / wheel', `${fmt(c.d1, 2)} / ${fmt(c.d2, 2)}`, 'mm', c.mt !== c.m ? `m ÷ cos β = ${fmt(c.mt, 3)}` : 'm × z'),
      tile('Tip Ø', `${fmt(c.da1, 2)} / ${fmt(c.da2, 2)}`, 'mm', 'd + 2m'), tile('Root Ø', `${fmt(c.df1, 2)} / ${fmt(c.df2, 2)}`, 'mm', 'd − 2.5m'), tile('Contact ratio', fmt(c.ea, 2), '', st.beta ? `+ overlap ${fmt(c.eb, 2)}` : 'aim ≥ 1.4'),
      tile('Output', `${fmt(c.n2, c.n2 < 10 ? 2 : 0)} rpm`, '', `${fmt(c.T2, c.T2 < 10 ? 2 : 0)} N·m at 98%`), tile('Pitch-line speed', fmt(c.v, 2), 'm/s'),
      tile('Tangential force Ft', fmt(c.Ft, 0), 'N', `pinion torque ${fmt(c.T1, c.T1 < 10 ? 3 : 1)} N·m`), tile('Radial / axial force', `${fmt(c.Fr, 0)} / ${fmt(c.Fa, 0)}`, 'N', 'on the bearings')),
      c.z1 < c.zmin ? verdict(`Pinion has ${c.z1} teeth: under about ${fmt(c.zmin, 0)} the cutter undercuts the root and weakens it. Add teeth, use a positive profile shift, or a helix.`, 'bad') : null,
      c.ea < 1.2 ? verdict(`Contact ratio ${fmt(c.ea, 2)}: too few teeth share the load and it runs rough. Aim for 1.4 or more.`, 'bad') : c.ea < 1.4 && !st.beta ? verdict(`Contact ratio ${fmt(c.ea, 2)} is low: expect more noise.`, 'warn') : null,
      !c.hunt ? note(`z1 and z2 share a factor of ${gcd(c.z1, c.z2)}: the same teeth meet every few turns. For even wear, choose teeth with no common factor (a "hunting tooth" pair), e.g. ${c.z1} and ${c.z2 + 1}.`) : null,
      c.bm > 20 ? verdict(`Face width is ${fmt(c.bm, 0)} × m: wide faces are hard to keep in line. Keep b under about 16 m, or use a bigger module.`, 'warn') : null,
      c.u > 7 ? note(`A ${fmt(c.u, 1)}:1 ratio in one stage gives a tiny pinion and a big wheel; above about 6:1 two stages are usually smaller.`) : null,
      c.v > 20 ? note(`Pitch-line speed ${fmt(c.v, 0)} m/s: ground helical gears and jet lubrication.`) : null);
    str.replaceChildren(h4('Strength (first check)'), tiles(tile('Root bending stress', fmt(c.sF, 0), 'MPa', `Lewis, Y ${fmt(c.Y1, 3)}, Kv ${fmt(c.kv, 2)}`), tile('Bending safety', fmt(c.SF, 2), '', 'allowable ÷ stress'),
      tile('Contact stress', fmt(c.sH, 0), 'MPa', `Hertz, ZE ${fmt(c.ZE, 0)}`), tile('Contact safety', fmt(c.SH, 2), '', 'pitting')),
      verdict(c.SF < 1 ? `Teeth break: bending stress ${fmt(c.sF, 0)} MPa is over the ${fmt(st.sFP, 0)} MPa allowed. Bigger module or wider face.` : `Bending safety ${fmt(c.SF, 2)}.`, sfCol(c.SF)),
      verdict(c.SH < 1 ? `Flanks pit: contact stress ${fmt(c.sH, 0)} MPa is over ${fmt(st.sHP, 0)} MPa. Larger pinion diameter, wider face or harder material.` : `Contact safety ${fmt(c.SH, 2)}.`, sfCol(c.SH)));
    fig.replaceChildren(pairSvg(st, c));
    U.linkPut('gear', { label: `z${c.z1}/z${c.z2}, m ${fmt(st.m, 2)}`, T1: c.T1, T2: c.T2, n1: st.n1, n2: c.n2, Ft: c.Ft, Fr: c.Fr, Fa: c.Fa });
    blRedraw();
  }
  I.mat.addEventListener('change', () => { const M = MATS[I.mat.value]; if (M[1]) [['sFP', M[1]], ['sHP', M[2]], ['E', M[3]], ['cte', M[4]]].forEach(([k, v]) => { st[k] = v; if (I[k]) I[k].value = v; }); });
  for (const k of ['sFP', 'sHP', 'E']) I[k].addEventListener('input', () => { st.mat = 'custom'; I.mat.value = 'custom'; });
  bind('mech.gear', st, I, render); render();
  return card('Gear pair', 'ratio, sizes, forces and a first strength check', presetRow('mech.gear', st, I, GPRE, render), ctl, fig, out, str,
    note('Standard teeth without profile shift: addendum 1 m, dedendum 1.25 m. Helical gears use the transverse module m ÷ cos β for diameters. Lewis bending σ = Kv·Ft ÷ (b·m·Y) on the virtual tooth count z ÷ cos³β; Hertz contact σH = ZE·ZH·Zε·√(Kv·Ft ÷ (b·d1) · (u + 1) ÷ u). These leave out load sharing, misalignment, application and life factors: rate a real gearbox to ISO 6336 or AGMA 2001.'));
}
function pairSvg(st, c) {
  const k = [title(16, 18, `Transverse section at the mesh${st.beta ? `, β ${fmt(st.beta, 0)}°` : ''}`)];
  const r1 = c.d1 / 2, r2 = c.d2 / 2, ra1 = c.da1 / 2, sc = Math.min(100 / ra1, 330 / (ra1 + r1 + 6 * c.m), 230 / (c.m * 9 + r1)), yc = 140, px = Math.max(150, Math.min(300, 40 + (ra1 + r1) * sc));
  const cx1 = px - r1 * sc, cx2 = px + r2 * sc, at = c.at;
  // wheel (only the part near the mesh when it is large)
  const half = Math.min(Math.PI, Math.asin(Math.min(1, 170 / (r2 * sc))) + 0.12);
  // both gears turn at the true speed ratio (slowed down to watch), so the teeth stay in mesh; pinion clockwise
  const mv = !MO.still(), P1 = MO.lim(c.z1 * 0.45, 4, 16), P2 = P1 * c.z2 / c.z1;
  k.push(MO.spin(sv('g', {}, gearPath(c.z2, c.mt, at, cx2, yc, sc, Math.PI + Math.PI / c.z2, { fill: G2, win: cx2 > 600 && !mv ? [Math.PI, half] : null })), cx2, yc, P2, -1));
  k.push(MO.spin(sv('g', {}, gearPath(c.z1, c.mt, at, cx1, yc, sc, 0, { fill: G1 })), cx1, yc, P1, 1));
  const circ = (cx, r, o) => sv('circle', { cx, cy: yc, r: r * sc, fill: 'none', stroke: o.c, 'stroke-width': 1, 'stroke-dasharray': o.d || null });
  k.push(circ(cx1, r1, { c: INK, d: '6 4' }), circ(cx2, r2, { c: INK, d: '6 4' }), circ(cx1, c.db1 / 2, { c: BLUE, d: '2 3' }), circ(cx2, c.db2 / 2, { c: BLUE, d: '2 3' }));
  k.push(sv('circle', { cx: cx1, cy: yc, r: 3, fill: INK }));
  if (cx2 < 590) k.push(sv('circle', { cx: cx2, cy: yc, r: 3, fill: INK }));
  // line of action, tangent to both base circles through the pitch point (pinion driving anticlockwise)
  const L = 1.25 * Math.sqrt(ra1 ** 2 - (c.db1 / 2) ** 2) * sc + 20, ux = Math.sin(at), uy = Math.cos(at);
  k.push(ln(px - ux * L, yc - uy * L, px + ux * L, yc + uy * L, { c: GREEN, w: 1.6 }));
  // the contact point runs along the line of action, one base pitch per tooth
  { const pb = Math.PI * c.mt * Math.cos(at) * sc, g = Math.min(L - 8, pb * 1.6) / 2;
    k.push(...MO.dots(`M${px - ux * g} ${yc - uy * g} L${px + ux * g} ${yc + uy * g}`, { n: 2, dur: 2 * g / pb * P1 / c.z1, r: 3.2, c: GREEN, op: 0.95, fade: '0;1;1;0' })); }
  k.push(...arrow(px, yc, px, yc - 46, RED, 2), T(px + 8, yc - 40, 'Ft', { a: 'start', c: RED, s: 11, w: 600, h: 1 }));
  k.push(...arrow(px, yc, px - 40, yc, AMBER, 2), T(px - 42, yc - 6, 'Fr', { a: 'end', c: AMBER, s: 11, w: 600, h: 1 }));
  k.push(sv('circle', { cx: px, cy: yc, r: 3.5, fill: RED }));
  k.push(T(px + ux * L + 4, yc + uy * L + 12, `line of action, ${fmt(st.alpha, 0)}°`, { a: 'start', c: GREEN, s: 10, h: 1 }));
  // rotation arrows
  const rot = (cx, rr, ccw, lab) => { const r = rr * sc, a0 = ccw ? 200 : -20, a1 = ccw ? 250 : -70, p = a => [cx + r * Math.cos(a * R), yc - r * Math.sin(a * R)], [x0, y0] = p(a0), [x1, y1] = p(a1);
    return [sv('path', { d: `M${x0} ${y0} A${r} ${r} 0 0 ${ccw ? 1 : 0} ${x1} ${y1}`, fill: 'none', stroke: INK, 'stroke-width': 1.4 }), head(...p(a1 + (ccw ? -8 : 8)), x1, y1, INK, 7)]; };
  k.push(rot(cx1, Math.max(r1 * 0.55, 10 / sc), false));
  k.push(T(cx1, yc + 22, `pinion z${c.z1}`, { c: INK, s: 11, w: 600, h: 1 }), T(Math.min(cx2, 520), yc + 22 + (cx2 > 590 ? 0 : 0), `wheel z${c.z2}${cx2 > 590 ? ' →' : ''}`, { c: INK, s: 11, w: 600, h: 1, a: cx2 > 590 ? 'start' : 'middle' }));
  // centre distance
  const yd = 262, xr = Math.min(cx2, 590);
  k.push(ln(cx1, yc + 30, cx1, yd + 4, { d: '2 3' }), cx2 < 590 ? ln(cx2, yc + 30, cx2, yd + 4, { d: '2 3' }) : null, ...dimL(cx1, yd, xr, yd, `a ${fmt(c.a, 2)} mm${cx2 > 590 ? ' (wheel centre off the right)' : ''}`, { ly: yd - 6 }));
  // legend
  k.push(T(16, 38, '— — pitch circles', { a: 'start', s: 10, c: INK }), T(16, 52, '· · · base circles', { a: 'start', s: 10, c: BLUE }));
  k.push(ii(px + 14, yc + 6, 'grpp'), ii(cx1 - r1 * sc * 0.7, yc - r1 * sc * 0.7 - 6, 'grpitch'), ii(px + ux * L * 0.6 + 14, yc + uy * L * 0.6, 'grloa'), ii(cx1 - c.db1 / 2 * sc * 0.2, yc + c.db1 / 2 * sc * 0.55, 'grbase'), ii(cx1 + 30, yd - 18, 'grcd'));
  return mk(600, 276, 'Gear pair at the mesh', k);
}

// ---------- backlash ----------
function backlashCalc(g, s) {
  const c = gearCalc(g), an = g.alpha * R;
  const thick = (s.ds1 + s.ds2) / 1000 * Math.cos(an), cd = 2 * s.da / 1000 * Math.sin(an);
  const dA = c.a * (s.cteH * s.dTh - g.cte * s.dTg) * 1e-6, th = 2 * dA * Math.sin(an);
  const jn = thick + cd + th, jn0 = thick + cd, jt = jn / (Math.cos(c.at) * Math.cos(c.bb));
  const jmin = 2 / 3 * (0.06 + 0.0005 * c.a + 0.03 * g.m), arc = jt / (c.d2 / 2) / R * 60, arc1 = jt / (c.d1 / 2) / R * 60;
  return { c, thick, cd, th, dA, jn, jn0, jt, jmin, arc, arc1 };
}
function backlashCard() {
  const st = state('mech.gearbl', { ds1: 60, ds2: 80, da: 20, housing: 'al', cteH: 23, dTh: 40, dTg: 55 });
  const HOUS = { al: ['Aluminium housing', 23], ci: ['Cast iron housing', 10.5], st: ['Steel housing', 11.5], mg: ['Magnesium housing', 26], pl: ['Glass-filled plastic housing', 30], custom: ['Type the expansion below'] };
  const I = { ds1: num(st.ds1, { min: 0 }), ds2: num(st.ds2, { min: 0 }), da: num(st.da), housing: sel(st.housing, Object.entries(HOUS).map(([k, v]) => [k, v[0]])), cteH: num(st.cteH, { min: 0 }), dTh: num(st.dTh), dTg: num(st.dTg) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const b = backlashCalc(PST, st), c = b.c;
    ctl.replaceChildren(controls(field('Tooth thinning, pinion (µm)', I.ds1, 'circular thickness below nominal'), field('Tooth thinning, wheel (µm)', I.ds2), field('Centre distance above nominal (µm)', I.da, 'tolerance: worst cases ±'),
      field('Housing', I.housing), field('Housing expansion (µm/m·K)', I.cteH), field('Housing temperature rise (K)', I.dTh, 'from fitting temperature'), field('Gear temperature rise (K)', I.dTg, 'gears run hotter than the case')));
    const tight = b.jn <= 0;
    out.replaceChildren(tiles(tile('Normal backlash jn', fmt(b.jn * 1000, 0), 'µm', 'across the flanks, on the line of action'), tile('Circular backlash jt', fmt(b.jt * 1000, 0), 'µm', 'along the pitch circle'),
      tile('Wheel play', fmt(b.arc, 1), 'arcmin', 'output shaft turns this far with the input held'), tile('Pinion play', fmt(b.arc1, 1), 'arcmin'),
      tile('Recommended minimum', fmt(b.jmin * 1000, 0), 'µm', 'ISO/TR 10064-2'), tile('When running', `${b.th >= 0 ? '+' : ''}${fmt(b.th * 1000, 0)}`, 'µm', `centre distance ${b.dA >= 0 ? 'grows' : 'shrinks'} ${fmt(Math.abs(b.dA) * 1000, 0)} µm against the teeth`)),
      tight ? verdict(`Binds: ${fmt(b.jn * 1000, 0)} µm. The teeth jam, overheat and fail. Thin the teeth more, open the centre distance or match the housing to the gear expansion.`, 'bad')
        : b.jn < b.jmin ? verdict(`Backlash ${fmt(b.jn * 1000, 0)} µm is under the ${fmt(b.jmin * 1000, 0)} µm suggested for this size: little room for oil film, run-out and heat.`, 'warn')
        : b.jn > 4 * b.jmin ? verdict(`Backlash ${fmt(b.jn * 1000, 0)} µm is large: noise and knock on reversal, poor position accuracy.`, 'warn') : verdict(`Backlash ${fmt(b.jn * 1000, 0)} µm when running: suitable.`, 'good'),
      b.jn0 > 0 && b.th < 0 && b.jn0 + b.th < b.jmin ? note('Heat takes up most of the cold backlash. Check at the hottest steady state and at a cold start, when the gears warm before the case.') : null,
      note('For low play (robots, indexing, servo), use split anti-backlash gears, adjustable centre distance, preloaded twin-pinion drives, or strain-wave and cycloidal reducers.'));
    fig.replaceChildren(blSvg(b));
    const Ts = Array.from({ length: 29 }, (_, i) => -40 + i * 5), extra = st.dTg - st.dTh;
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Normal backlash', pts: Ts.map(t => [t, backlashCalc(PST, { ...st, dTh: t, dTg: t + extra }).jn * 1000]) }], { xlab: `Housing temperature rise (K), gears ${fmt(extra, 0)} K hotter`, ylab: 'Backlash (µm)', unit: 'µm', H: 180,
      hlines: [{ y: b.jmin * 1000, label: 'recommended minimum', color: AMBER }, { y: 0, label: 'binds', color: RED }], points: [{ x: st.dTh, y: b.jn * 1000, label: 'yours' }] }) || '');
  }
  I.housing.addEventListener('change', () => { const H = HOUS[I.housing.value]; if (H[1]) { st.cteH = H[1]; I.cteH.value = H[1]; } });
  I.cteH.addEventListener('input', () => { st.housing = 'custom'; I.housing.value = 'custom'; });
  bind('mech.gearbl', st, I, render); blRedraw = render; render();
  return card('Backlash', 'for the gear pair above: tooth thickness, centre distance and temperature', ctl, fig, out, h4('Backlash against temperature'), ch.node, leg,
    note('jn = (thinning of both teeth)·cos α + 2·Δa·sin α; jt = jn ÷ (cos αt·cos βb); angular play = jt ÷ pitch radius. Heat changes the centre distance by a·(αhousing·ΔThousing − αgear·ΔTgear): an aluminium case opens the mesh, while hot steel gears in a steel or iron case close it. The minimum jn,min = ⅔·(0.06 + 0.0005·a + 0.03·m) mm suits industrial drives; run-out, lead and pitch errors use some of it.'));
}
function blSvg(b) {
  const k = [title(16, 18, 'Close-up at the pitch point (play exaggerated)')];
  const cx = 250, yP = 132, p = 124, w = 42, hh = 30, t = 9, g = Math.max(5, Math.min(34, b.jt * 1000 / 5));
  // trapezoid tooth: half width hw at the pitch line, pointing down (wheel) or up (pinion)
  const tooth = (x, hw, up, fill) => { const yt = yP + (up ? -hh : hh), yr = yP + (up ? hh : -hh);
    return sv('polygon', { points: `${x - hw - t},${yr} ${x - hw + t},${yt} ${x + hw - t},${yt} ${x + hw + t},${yr}`, fill, 'fill-opacity': 0.8, stroke: STEEL }); };
  k.push(sv('rect', { x: cx - 120, y: yP - hh - 30, width: 240, height: 30, fill: G2, 'fill-opacity': 0.5 }), sv('rect', { x: cx - 120, y: yP + hh, width: 240, height: 30, fill: G1, 'fill-opacity': 0.5 }));
  for (const dx of [-p / 2, p / 2]) k.push(tooth(cx + dx, w / 2, false, G2));
  const pw = (p - w - g) / 2, pc = cx + p / 2 - w / 2 - pw; // pinion tooth touches the right wheel tooth
  // on reversal the pinion tooth crosses the play and knocks against the other flank, then drives forward again
  k.push(MO.tug(tooth(pc, pw, true, G1), -g, 0, 3.2));
  k.push(ln(cx - 130, yP, cx + 130, yP, { c: INK, d: '6 4' }), T(cx - 134, yP + 4, 'pitch line', { a: 'end', s: 10 }));
  const xa = cx - p / 2 + w / 2, xb = xa + g;
  k.push(ln(xa, yP - 4, xa, yP + 44, { c: AMBER }), ln(xb, yP - 4, xb, yP + 44, { c: AMBER }), ...arrow(xa - 18, yP + 40, xa, yP + 40, AMBER, 1.4), ...arrow(xb + 18, yP + 40, xb, yP + 40, AMBER, 1.4));
  k.push(T(xa - 22, yP + 44, `jt ${fmt(b.jt * 1000, 0)} µm`, { a: 'end', c: INK, s: 11, w: 600, h: 1 }));
  k.push(sv('circle', { cx: cx + p / 2 - w / 2, cy: yP, r: 3.5, fill: RED }), T(cx + p / 2 - w / 2 + 2, yP - hh - 38, 'wheel', { s: 10.5 }), T(cx, yP + hh + 46, 'pinion, driving to the right →', { s: 10.5 }));
  // breakdown bars
  const bx = 474, parts = [['Tooth thinning', b.thick], ['Centre distance', b.cd], ['Heat', b.th], ['Total jn', b.jn]], mx = Math.max(...parts.map(p => Math.abs(p[1])), b.jmin) * 1000;
  k.push(T(bx, 48, 'Normal backlash (µm)', { a: 'start', s: 10.5 }));
  parts.forEach(([n, v], i) => {
    const y = 66 + i * 38, len = Math.abs(v * 1000) / mx * 100;
    k.push(T(bx, y, n, { a: 'start', s: 10, c: i === 3 ? INK : DIM, w: i === 3 ? 600 : null }), sv('rect', { x: bx, y: y + 5, width: Math.max(2, len), height: 9, rx: 3, fill: v < 0 ? RED : i === 3 ? (b.jn < b.jmin ? AMBER : GREEN) : BLUE }),
      T(bx + Math.max(2, len) + 4, y + 13, fmt(v * 1000, 0), { a: 'start', s: 10, c: INK }));
  });
  k.push(T(bx, 226, `minimum ${fmt(b.jmin * 1000, 0)}`, { a: 'start', s: 10, c: AMBER }));
  k.push(ii(xa + g / 2, yP - hh - 14, 'grbl'), ii(cx + p / 2 - w / 2 + 16, yP + 14, 'grflank'));
  return mk(600, 240, 'Backlash at the pitch point', k);
}

// ---------- gear train ----------
function trainCalc(s) {
  const n = Math.max(1, Math.min(4, Math.round(s.n))), st = [];
  let i = 1, sign = 1, eta = 1, speed = s.nin;
  for (let j = 1; j <= n; j++) {
    const a = Math.round(s['za' + j]), b = Math.round(s['zb' + j]), r = b / a, ext = s['t' + j] !== 'int';
    i *= r; if (ext) sign = -sign; eta *= s.eta; speed /= r; st.push({ a, b, r, ext, speed: speed * sign });
  }
  return { n, stages: st, i, sign, eta, nout: s.nin / i, Tout: s.Tin * i * eta, Pin: s.Tin * s.nin * 2 * Math.PI / 60 };
}
const TPRE = {
  two: { name: 'Two-stage reducer', n: 2, za1: 17, zb1: 59, t1: 'ext', za2: 19, zb2: 64, t2: 'ext', za3: 20, zb3: 60, t3: 'ext', za4: 20, zb4: 60, t4: 'ext', nin: 1450, Tin: 20 },
  three: { name: 'Three-stage winch', n: 3, za1: 15, zb1: 61, t1: 'ext', za2: 17, zb2: 67, t2: 'ext', za3: 18, zb3: 72, t3: 'ext', za4: 20, zb4: 60, t4: 'ext', nin: 3000, Tin: 2 },
  clock: { name: 'Clock train', n: 2, za1: 8, zb1: 64, t1: 'ext', za2: 8, zb2: 60, t2: 'ext', za3: 8, zb3: 60, t3: 'ext', za4: 20, zb4: 60, t4: 'ext', nin: 60, Tin: 0.01 },
  ring: { name: 'Pinion into an internal ring', n: 1, za1: 18, zb1: 90, t1: 'int', za2: 20, zb2: 60, t2: 'ext', za3: 20, zb3: 60, t3: 'ext', za4: 20, zb4: 60, t4: 'ext', nin: 1000, Tin: 5 },
};
function trainCard() {
  const st = state('mech.geartr', Object.assign({ preset: 'two', eta: 0.98 }, TPRE.two));
  const I = { n: sel(st.n, [[1, '1 stage'], [2, '2 stages'], [3, '3 stages'], [4, '4 stages']]), nin: num(st.nin, { min: 0.0001 }), Tin: num(st.Tin, { min: 0 }), eta: num(st.eta, { min: 0.5, max: 1 }) };
  for (let j = 1; j <= 4; j++) { I['za' + j] = num(st['za' + j], { min: 6, step: 1 }); I['zb' + j] = num(st['zb' + j], { min: 6, step: 1 }); I['t' + j] = sel(st['t' + j], [['ext', 'External'], ['int', 'Internal (ring)']]); }
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    st.n = +st.n; const c = trainCalc(st), f = [field('Stages', I.n), field('Input speed (rpm)', I.nin), field('Input torque (N·m)', I.Tin), field('Efficiency per stage', I.eta, '0.97–0.99 spur and helical')];
    for (let j = 1; j <= c.n; j++) f.push(field(`Stage ${j}: driver teeth`, I['za' + j]), field(`Stage ${j}: driven teeth`, I['zb' + j]), field(`Stage ${j}: mesh`, I['t' + j]));
    ctl.replaceChildren(controls(...f));
    out.replaceChildren(tiles(tile('Total ratio', fmt(c.i, c.i < 100 ? 3 : 1), ': 1', c.stages.map(s => `${s.b}/${s.a}`).join(' × ')), tile('Output speed', fmt(c.nout, c.nout < 10 ? 3 : 1), 'rpm', c.sign < 0 ? 'turns the opposite way' : 'turns the same way'),
      tile('Output torque', fmt(c.Tout, c.Tout < 10 ? 3 : 1), 'N·m', `efficiency ${fmt(c.eta * 100, 1)}%`), tile('Power', fmt(c.Pin / 1000, 3), 'kW', `${fmt(c.Pin * (1 - c.eta), 1)} W lost as heat`)),
      c.stages.some(s => s.r > 7) ? note('A stage over about 7:1 makes a very small pinion: split it into two stages, or use a planetary or worm stage.') : null,
      c.stages.some(s => gcd(s.a, s.b) > 1) ? note(`Stage ${c.stages.findIndex(s => gcd(s.a, s.b) > 1) + 1} has teeth with a common factor: for even wear choose a hunting-tooth pair.`) : null,
      note('Split the ratio so each later stage has a slightly smaller ratio than the one before: the high-torque stages stay compact.'));
    fig.replaceChildren(trainSvg(c));
  }
  bind('mech.geartr', st, I, render); render();
  return card('Gear train', 'compound stages: ratio, direction, torque', presetRow('mech.geartr', st, I, TPRE, render, 'Example (sets teeth and input)'), ctl, fig, out,
    note('Ratio of a compound train = product of (driven ÷ driver) for each stage. Every external mesh reverses the direction; an internal ring does not; an idler gear reverses it without changing the ratio. Output torque = input torque × ratio × efficiency.'));
}
function trainSvg(c) {
  const k = [title(16, 18, 'Schematic: shafts and gears, side view')], n = c.n, x0 = 60, dx = Math.min(150, 470 / n);
  // shaft heights in tooth units: gears touch at their pitch circles
  const ys = [0]; c.stages.forEach((s, j) => ys.push(ys[j] - (s.ext ? (s.a + s.b) / 2 : (s.b - s.a) / 2)));
  const top = Math.min(...c.stages.map((s, j) => Math.min(ys[j] - s.a / 2, ys[j + 1] - s.b / 2))), bot = Math.max(...c.stages.map((s, j) => Math.max(ys[j] + s.a / 2, ys[j + 1] + s.b / 2)));
  const sc = Math.min(1.6, 160 / (bot - top)), Y = u => 44 + (u - top) * sc, gx = j => x0 + j * dx + dx * 0.45;
  for (let j = 0; j <= n; j++) { const xa = j === 0 ? x0 - 30 : gx(j - 1) + 14, xb = j === n ? gx(n - 1) + 60 : gx(j) + 6; k.push(ln(xa, Y(ys[j]), xb, Y(ys[j]), { c: STEEL, w: 3 })); }
  c.stages.forEach((s, j) => {
    const x = gx(j), ha = s.a * sc, hb = s.b * sc;
    k.push(sv('rect', { x: x - 6, y: Y(ys[j]) - ha / 2, width: 12, height: ha, rx: 2, fill: G1, stroke: STEEL }));
    k.push(s.ext ? sv('rect', { x: x + 8, y: Y(ys[j + 1]) - hb / 2, width: 12, height: hb, rx: 2, fill: G2, stroke: STEEL })
      : sv('path', { d: `M${x + 6} ${Y(ys[j + 1]) - hb / 2} h12 v${hb} h-12`, fill: 'none', stroke: G2, 'stroke-width': 4 }));
    k.push(T(x - 10, Y(ys[j]) + 4, String(s.a), { a: 'end', s: 10, c: INK, h: 1 }), T(x + 24, Y(ys[j + 1]) - hb / 2 + 12, String(s.b), { a: 'start', s: 10, c: INK, h: 1 }));
  });
  const sp = [c.stages.length ? 1 : 1].concat(c.stages.map(s => s.speed)), nin = c.nout * c.i;
  // teeth passing on each gear face: the same pitch-line speed on both gears of a mesh, slower down the train
  const spd = j => j === 0 ? nin : sp[j], vmax = Math.max(...c.stages.map((s, j) => Math.abs(spd(j)) * s.a)) || 1;
  c.stages.forEach((s, j) => { const v = Math.abs(spd(j)) * s.a / vmax * 26, x = gx(j), ha = s.a * sc, hb = s.b * sc;
    k.push(...MO.dash(`M${x} ${Y(ys[j]) - ha / 2 + 2} V${Y(ys[j]) + ha / 2 - 2}`, { speed: v, w: 4, op: 0.35, c: INK, da: '3 6', rev: spd(j) < 0 }));
    if (s.ext) k.push(...MO.dash(`M${x + 14} ${Y(ys[j + 1]) - hb / 2 + 2} V${Y(ys[j + 1]) + hb / 2 - 2}`, { speed: v, w: 4, op: 0.35, c: INK, da: '3 6', rev: spd(j) >= 0 })); });
  for (let j = 0; j <= n; j++) { const x = j === 0 ? x0 - 20 : gx(j - 1) + 40, v = j === 0 ? nin : sp[j];
    k.push(T(x, 228, j === 0 ? 'in' : j === n ? 'out' : `shaft ${j + 1}`, { s: 10, c: INK, w: 600 }), T(x, 242, `${v < 0 ? '↺' : '↻'} ${fmt(Math.abs(v), Math.abs(v) < 10 ? 2 : 0)} rpm`, { s: 10 })); }
  k.push(ii(gx(0) + 30, Y(ys[0]) + 14, 'grtrain'));
  return mk(600, 252, 'Gear train schematic', k);
}

// ---------- planetary ----------
function planCalc(s) {
  const zs = Math.round(s.zs), zr = Math.round(s.zr), np = Math.round(s.np), zp = (zr - zs) / 2;
  const ratio = s.fix === 'ring' ? 1 + zr / zs : s.fix === 'carrier' ? -zr / zs : 1 + zs / zr; // input ÷ output
  const ins = { ring: 'sun', carrier: 'sun', sun: 'ring' }[s.fix], outs = { ring: 'carrier', carrier: 'ring', sun: 'carrier' }[s.fix];
  const asm = (zs + zr) / np, neigh = (zs + zp) * Math.sin(Math.PI / np) > zp + 2;
  const eta = s.fix === 'carrier' ? 0.97 : 0.97;
  return { zs, zr, zp, np, ratio, ins, outs, asmOK: Number.isInteger(asm), asm, zpOK: Number.isInteger(zp) && zp >= 8, neigh, nout: s.nin / ratio, Tout: s.Tin * ratio * eta, eta, Tpl: s.Tin / np };
}
const PPRE = {
  servo: { name: 'Servo gearhead', zs: 24, zr: 72, np: 3, fix: 'ring', nin: 3000, Tin: 2, m: 0.8 },
  hub: { name: 'Wheel hub drive', zs: 18, zr: 81, np: 3, fix: 'ring', nin: 4000, Tin: 15, m: 1.5 },
  rev: { name: 'Reversing stage, carrier held', zs: 30, zr: 78, np: 4, fix: 'carrier', nin: 1500, Tin: 10, m: 1 },
  od: { name: 'Overdrive, sun held', zs: 30, zr: 90, np: 4, fix: 'sun', nin: 1500, Tin: 50, m: 2 },
};
function planCard() {
  const st = state('mech.gearpl', Object.assign({ preset: 'servo' }, PPRE.servo));
  const I = { zs: num(st.zs, { min: 6, step: 1 }), zr: num(st.zr, { min: 20, step: 1 }), np: num(st.np, { min: 2, max: 8, step: 1 }), fix: sel(st.fix, [['ring', 'Ring held: sun in, carrier out'], ['carrier', 'Carrier held: sun in, ring out'], ['sun', 'Sun held: ring in, carrier out']]),
    nin: num(st.nin, { min: 0.0001 }), Tin: num(st.Tin, { min: 0 }), m: num(st.m, { min: 0.1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = planCalc(st);
    ctl.replaceChildren(controls(field('Sun teeth', I.zs), field('Ring teeth', I.zr), field('Planets', I.np), field('Held member', I.fix), field('Module (mm)', I.m), field('Input speed (rpm)', I.nin), field('Input torque (N·m)', I.Tin)));
    out.replaceChildren(tiles(tile('Ratio', fmt(Math.abs(c.ratio), 3), ': 1', c.ratio < 0 ? 'output reversed' : 'same direction'), tile('Planet teeth', fmt(c.zp, 1), '', '(ring − sun) ÷ 2'),
      tile('Output', `${fmt(Math.abs(c.nout), 1)} rpm`, '', `${c.outs}, ${fmt(Math.abs(c.Tout), 1)} N·m`), tile('Ring pitch Ø', fmt(c.zr * st.m, 1), 'mm', `sun ${fmt(c.zs * st.m, 1)} mm`)),
      !Number.isInteger(c.zp) ? verdict('Ring − sun must be even so the planet has a whole number of teeth (or use profile-shifted planets).', 'bad') : c.zp < 12 ? verdict(`Planets with ${c.zp} teeth: likely undercut; choose a larger ring or smaller sun.`, 'warn') : null,
      c.asmOK ? verdict(`Equal spacing works: (sun + ring) ÷ planets = ${fmt(c.asm, 0)}, a whole number.`, 'good') : verdict(`(sun + ring) ÷ planets = ${fmt(c.asm, 2)}: not a whole number, so ${c.np} planets cannot be spaced evenly and mesh at the same time.`, 'bad'),
      !c.neigh ? verdict('Neighbouring planets clash: use fewer planets or a larger sun.', 'bad') : null,
      note(`Each planet carries about 1/${c.np} of the load if the carrier floats or the parts are accurate; allow 10–20% extra for unequal sharing.`));
    fig.replaceChildren(planSvg(st, c));
  }
  bind('mech.gearpl', st, I, render); render();
  return card('Planetary (epicyclic) set', 'ratio, planet teeth and assembly checks', presetRow('mech.gearpl', st, I, PPRE, render, 'Example (sets teeth, held member and input)'), ctl, fig, out,
    note('Willis equation: (ns − nc) ÷ (nr − nc) = −zr ÷ zs. Ring held: i = 1 + zr ÷ zs (3–10 per stage). Carrier held: i = −zr ÷ zs (reverses). Sun held: i = 1 + zs ÷ zr (small reduction). Planet teeth = (zr − zs) ÷ 2. Equal spacing needs (zs + zr) ÷ n to be a whole number.'));
}
function planSvg(st, c) {
  const k = [title(16, 18, `${c.ins === 'sun' ? 'Sun' : 'Ring'} in, ${c.outs} out, ${st.fix} held`)], cx = 190, cy = 140, m = 1, sc = 108 / ((c.zr / 2 + 1.25) * m), at = 20 * R;
  const rr = c.zr / 2 * sc, rs = c.zs / 2 * sc, rp = Math.max(1, c.zp) / 2 * sc, rc = rs + rp;
  // internal teeth of the ring: simple trapezoids
  const tz = c.zr, pts = [];
  for (let j = 0; j < tz; j++) { const a = 2 * Math.PI * j / tz, w = Math.PI / tz; for (const [ang, r] of [[a - w * 0.5, rr + 1.25 * sc], [a - w * 0.3, rr - sc], [a + w * 0.3, rr - sc], [a + w * 0.5, rr + 1.25 * sc], [a + w * 1.5, rr + 1.25 * sc]]) pts.push(`${(cx + r * Math.cos(ang)).toFixed(1)},${(cy - r * Math.sin(ang)).toFixed(1)}`); }
  const Ro = rr + 1.6 * sc + 8;
  // speeds with the held member at rest (input = 1), from the Willis equation; planets also turn about their own pins
  const ws = st.fix === 'sun' ? 0 : 1, wc = st.fix === 'ring' ? c.zs / (c.zs + c.zr) : st.fix === 'sun' ? c.zr / (c.zs + c.zr) : 0, wr = st.fix === 'carrier' ? -c.zs / c.zr : st.fix === 'ring' ? 0 : 1;
  const wpr = c.zp > 0 ? -(ws - wc) * c.zs / c.zp : 0, PB = 9, per = w => Math.abs(w) > 1e-6 ? PB / Math.abs(w) : 0, dir = w => w < 0 ? -1 : 1;
  k.push(MO.spin(sv('g', {}, sv('path', { d: `M${cx - Ro} ${cy} a${Ro} ${Ro} 0 1 0 ${2 * Ro} 0 a${Ro} ${Ro} 0 1 0 ${-2 * Ro} 0 Z M${pts.join(' L')} Z`, 'fill-rule': 'evenodd', fill: G2, 'fill-opacity': st.fix === 'ring' ? 0.45 : 0.7, stroke: STEEL, 'stroke-width': 0.6 }),
    st.fix === 'ring' ? null : sv('circle', { cx: cx + Ro - 5, cy, r: 2.5, fill: INK, 'fill-opacity': 0.6 })), cx, cy, per(wr), dir(wr)));
  k.push(MO.spin(sv('g', {}, gearPath(c.zs, sc, at, cx, cy, 1, c.zs % 2 ? 0 : Math.PI / c.zs, { fill: G1, op: st.fix === 'sun' ? 0.3 : 0.7 })), cx, cy, per(ws), dir(ws)));
  const carrier = sv('g', {});
  for (let j = 0; j < c.np; j++) {
    const a = 2 * Math.PI * j / c.np, px = cx + rc * Math.cos(a), py = cy - rc * Math.sin(a);
    if (c.zp >= 6) carrier.append(MO.spin(sv('g', {}, gearPath(Math.round(c.zp), sc, at, px, py, 1, a + Math.PI + (Number.isInteger(c.zp) && c.zp % 2 ? 0 : Math.PI / c.zp), { fill: '#8aa37a', op: 0.6 })), px, py, per(wpr), dir(wpr)));
    carrier.append(ln(cx, cy, px, py, { c: st.fix === 'carrier' ? DIM : AMBER, w: 3 }), sv('circle', { cx: px, cy: py, r: 3, fill: INK }));
  }
  k.push(MO.spin(carrier, cx, cy, per(wc), dir(wc)));
  k.push(sv('circle', { cx, cy, r: 4, fill: INK }));
  const lx = 360;
  k.push(T(lx, 54, 'Sun', { a: 'start', c: INK, s: 11, w: 600 }), T(lx, 68, `${c.zs} teeth${st.fix === 'sun' ? ', held' : c.ins === 'sun' ? ', input' : ''}`, { a: 'start', s: 10.5 }),
    T(lx, 98, 'Planets', { a: 'start', c: INK, s: 11, w: 600 }), T(lx, 112, `${c.np} × ${fmt(c.zp, 1)} teeth`, { a: 'start', s: 10.5 }),
    T(lx, 142, 'Ring', { a: 'start', c: INK, s: 11, w: 600 }), T(lx, 156, `${c.zr} teeth${st.fix === 'ring' ? ', held' : c.ins === 'ring' ? ', input' : ', output'}`, { a: 'start', s: 10.5 }),
    T(lx, 186, 'Carrier (orange arms)', { a: 'start', c: INK, s: 11, w: 600 }), T(lx, 200, st.fix === 'carrier' ? 'held' : 'output', { a: 'start', s: 10.5 }),
    T(lx, 236, `ratio ${fmt(Math.abs(c.ratio), 2)} : 1${c.ratio < 0 ? ', reversed' : ''}`, { a: 'start', s: 11, c: INK, w: 600 }));
  k.push(ii(lx + 120, 50, 'grsun'), ii(lx + 120, 94, 'grplanet'), ii(lx + 120, 138, 'grring'), ii(lx + 160, 182, 'grcarrier'));
  return mk(600, 256, 'Planetary gear set', k);
}

// ---------- worm ----------
function wormCalc(s) {
  const g = Math.atan(s.z1 * s.m / s.d1), an = s.an * R, phi = Math.atan(s.mu / Math.cos(an)), d2 = s.m * s.z2, a = (s.d1 + d2) / 2, i = s.z2 / s.z1;
  const eta = Math.tan(g) / Math.tan(g + phi), back = g > phi ? Math.tan(g - phi) / Math.tan(g) : 0, vs = Math.PI * s.d1 * s.n1 / 60000 / Math.cos(g);
  const T2 = s.T1 * i * eta, Ft2 = 2000 * T2 / d2;
  return { g, phi, d2, a, i, eta, back, lock: g <= phi, vs, T2, Ft2, n2: s.n1 / i, loss: s.T1 * s.n1 * 2 * Math.PI / 60 * (1 - eta) };
}
const WPRE = {
  lift: { name: 'Lifting table (self-locking)', z1: 1, z2: 40, m: 2.5, d1: 28, an: 20, mu: 0.06, n1: 1400, T1: 4 },
  conv: { name: 'Conveyor drive', z1: 2, z2: 30, m: 4, d1: 40, an: 20, mu: 0.04, n1: 1450, T1: 30 },
  index: { name: 'Indexing table', z1: 1, z2: 90, m: 1.5, d1: 20, an: 20, mu: 0.05, n1: 300, T1: 1 },
  fast: { name: 'Multi-start, efficient', z1: 4, z2: 41, m: 3, d1: 36, an: 20, mu: 0.03, n1: 1450, T1: 20 },
};
function wormCard() {
  const st = state('mech.gearwm', Object.assign({ preset: 'lift' }, WPRE.lift));
  const I = { z1: num(st.z1, { min: 1, max: 8, step: 1 }), z2: num(st.z2, { min: 10, step: 1 }), m: num(st.m, { min: 0.2 }), d1: num(st.d1, { min: 2 }), an: num(st.an, { min: 10, max: 30 }), mu: num(st.mu, { min: 0.005, max: 0.3 }), n1: num(st.n1, { min: 0.01 }), T1: num(st.T1, { min: 0 }) };
  const ctl = el('div'), out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    const c = wormCalc(st);
    ctl.replaceChildren(controls(field('Worm starts', I.z1), field('Wheel teeth', I.z2), field('Axial module (mm)', I.m), field('Worm pitch Ø (mm)', I.d1, 'about 8–12 × m'), field('Pressure angle (°)', I.an), field('Friction μ', I.mu, 'steel on bronze, oiled 0.02–0.08'), field('Worm speed (rpm)', I.n1), field('Worm torque (N·m)', I.T1)));
    out.replaceChildren(tiles(tile('Ratio', fmt(c.i, 2), ': 1', 'wheel teeth ÷ starts'), tile('Lead angle', fmt(c.g / R, 2), '°', `friction angle ${fmt(c.phi / R, 2)}°`), tile('Efficiency', fmt(c.eta * 100, 0), '%', 'worm driving'),
      tile('Back-driving', c.lock ? 'locks' : `${fmt(c.back * 100, 0)}%`, '', 'wheel driving the worm'), tile('Centre distance', fmt(c.a, 2), 'mm'), tile('Output torque', fmt(c.T2, 1), 'N·m', `${fmt(c.n2, 1)} rpm`), tile('Sliding speed', fmt(c.vs, 2), 'm/s'), tile('Heat', fmt(c.loss, 0), 'W', 'lost in the mesh')),
      c.lock ? verdict('Self-locking at rest (lead angle below the friction angle), but vibration can still make it creep: fit a brake where a load must be held safely.', 'warn') : verdict('Not self-locking: the load can drive the worm backwards.', 'good'),
      c.vs > 10 ? note(`Sliding speed ${fmt(c.vs, 1)} m/s: use a bronze wheel, synthetic (PAG) gear oil and check the heat rating of the housing.`) : null);
    const gs = Array.from({ length: 40 }, (_, i) => 1 + i);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Worm driving', pts: gs.map(gd => [gd, Math.tan(gd * R) / Math.tan(gd * R + c.phi) * 100]) }, { label: 'Back-driving', dash: '6 4', pts: gs.map(gd => [gd, gd * R > c.phi ? Math.tan(gd * R - c.phi) / Math.tan(gd * R) * 100 : 0]) }],
      { xlab: 'Lead angle (°)', ylab: 'Efficiency (%)', unit: '%', ylo: 0, H: 180, points: [{ x: c.g / R, y: c.eta * 100, label: 'yours' }] }) || '');
  }
  bind('mech.gearwm', st, I, render); render();
  return card('Worm drive', 'ratio, efficiency and self-locking', presetRow('mech.gearwm', st, I, WPRE, render, 'Example (sets geometry and input)'), ctl, out, h4('Efficiency against lead angle'), ch.node, leg,
    note('Lead angle γ = atan(starts × m ÷ d1). Efficiency η = tan γ ÷ tan(γ + φ\'), with φ\' = atan(μ ÷ cos αn). Back-driving η\' = tan(γ − φ\') ÷ tan γ; it locks when γ ≤ φ\'. Single-start worms give high ratios but low efficiency (30–70%); multi-start worms run at 80–95%.'));
}

// ---------- reference ----------
function refCard() {
  return card('Gear reference', 'modules, types, accuracy, lubrication and backlash',
    h4('Preferred modules (ISO 54)'),
    table(['Series', 'Module m (mm)'], [['1st choice', '0.5, 0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25'], ['2nd choice', '0.55, 0.7, 0.9, 1.125, 1.375, 1.75, 2.25, 2.75, 3.5, 4.5, 5.5, 7, 9, 11, 14, 18, 22'], ['Diametral pitch', 'DP = 25.4 ÷ m (DP 10 ≈ m 2.54)']]),
    h4('Gear types'),
    table(['Type', 'Ratio per stage', 'Efficiency', 'Notes'], [['Spur', '1–6 (8)', '98–99%', 'simple, no axial thrust; noisier at speed'], ['Helical', '1–8 (10)', '98–99%', 'quiet, more load; axial thrust (use double helical to cancel)'],
      ['Bevel (straight / spiral)', '1–5', '95–98%', 'shafts at 90°; set the cone apexes together'], ['Worm', '5–100', '30–95%', 'compact, quiet; sliding heat; can self-lock'], ['Planetary', '3–10', '95–98%', 'coaxial, high torque density; several planets share load'],
      ['Rack and pinion', 'linear', '95–98%', 'travel = π·d per turn'], ['Strain-wave (harmonic)', '30–320', '60–85%', 'near-zero backlash, robots'], ['Cycloidal', '10–120', '75–90%', 'low backlash, high shock load']]),
    h4('Accuracy grade (ISO 1328) and use'),
    table(['Grade', 'Made by', 'Typical use', 'Pitch-line speed'], [['3–5', 'ground, honed', 'gauges, turbines, precision spindles', '> 25 m/s'], ['6–7', 'ground or shaved', 'machine tools, vehicle gearboxes', '10–25 m/s'], ['8–9', 'hobbed, shaped', 'industrial reducers, pumps', '3–10 m/s'], ['10–12', 'milled, cast, moulded', 'hand drives, toys, slow machinery', '< 3 m/s']]),
    h4('Lubrication by pitch-line speed'),
    table(['Speed', 'Method', 'Notes'], [['< 1 m/s', 'grease or open-gear compound', 'renew often; shield from dirt'], ['1–4 m/s', 'grease or oil bath', 'semi-fluid grease in small boxes'], ['4–15 m/s', 'oil splash (dip)', 'wheel dips about 1–3 tooth depths'], ['> 15 m/s', 'oil jet into the mesh', 'splash churns and heats the oil'], ['Worm drives', 'PAG or compounded oil', 'high sliding: EP or synthetic, check bronze compatibility']]),
    h4('Backlash guidance (normal backlash jn)'),
    table(['Application', 'Module 1–2', 'Module 3–5', 'Notes'], [['Precision, servo, indexing', '20–40 µm', '30–60 µm', 'or anti-backlash design'], ['General machinery', '60–120 µm', '100–200 µm', 'ISO/TR 10064-2 minimum ⅔(0.06 + 0.0005a + 0.03m)'], ['Hot running, cast or plastic', '100–250 µm', '200–400 µm', 'allow for heat and swelling']]),
    h4('Design rules of thumb'),
    list(['Fewest pinion teeth without undercut: 17 at 20° (14 is usable with a little undercut or profile shift).', 'Face width 8–16 × m for spur and helical gears; up to 0.8 × pinion pitch Ø.', 'Helix angle 15–30°: higher is quieter but gives more axial thrust.', 'Use a hunting-tooth pair (no common factor) so wear spreads over all the teeth.',
      'Make the pinion harder than the wheel (about 30–50 HB) so it does not wear first.', 'Plastic gears: keep them away from heat, allow for moisture swelling (nylon) and run them against a steel or acetal mate.']),
    note('Typical values from gear design practice (ISO 53, ISO 54, ISO 1328, ISO/TR 10064-2, AGMA 2001). Use the gear supplier\'s data and a full rating for design.'));
}

$('#view-gears')?.replaceChildren(grid(col(pairCard(), trainCard(), wormCard()), col(backlashCard(), planCard(), refCard())));
window.CMS.gears = { gearCalc, backlashCalc, trainCalc, planCalc, wormCalc, lewisY };
})();
