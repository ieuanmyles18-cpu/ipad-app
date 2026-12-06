/* Mechanical: Pressure vessels & pipes (Structures group). Cylindrical and spherical shells under internal pressure
   (EN 13445-3 and ASME VIII-1 thickness, thin-wall and Lamé stresses, maximum allowable pressure, burst estimate,
   hydrotest, stored gas energy, PED 2014/68/EU category), pipe wall thickness by ASME B31.3 with NPS schedules, pipe
   flow with pressure drop and water hammer, and heads, flat covers and vacuum (external pressure buckling).
   Room-temperature allowables; first estimates only: a real vessel needs the code, a design review and inspection. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;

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
const PATM = 1.013;
// materials: name, Rp0.2 (MPa), Rm (MPa), E (GPa)
const MATS = {
  p265: ['P265GH boiler plate', 265, 410, 210], p355: ['P355GH boiler plate', 355, 510, 210], a516: ['SA-516 Gr 70 plate', 260, 485, 200], a106: ['SA-106 Gr B pipe', 240, 415, 200],
  ss316: ['Stainless 316L (1.4404)', 220, 520, 195], al5083: ['Aluminium 5083-O', 125, 275, 71], cu: ['Copper, annealed', 70, 220, 117], cromo: ['34CrMo4 quenched and tempered (gas cylinders)', 750, 950, 210], custom: ['Type the values below'],
};
const fEN = (Rp, Rm) => Math.min(Rp / 1.5, Rm / 2.4), sASME = (Rp, Rm) => Math.min(Rp / 1.5, Rm / 3.5), sB31 = (Rp, Rm) => Math.min(Rp / 1.5, Rm / 3);
function pedCat(ps, V, grp) { // indicative: PED 2014/68/EU Annex II, vessels; ps bar, V litres
  if (ps <= 0.5) return 'outside the PED (0.5 bar or less)';
  const pv = ps * V;
  if (grp === 'liq2') return ps > 10 && pv > 10000 ? (ps > 1000 ? 'Category II' : 'Category I') : 'Article 4.3 (sound engineering practice)';
  if (grp === 'liq1') return pv > 200 || ps > 500 ? 'Category I or above: check Table 3' : 'Article 4.3 (sound engineering practice)';
  if (V <= 1) return grp === 'gas1' ? (ps > 200 ? 'Category III' : 'Article 4.3 (sound engineering practice)') : (ps > 1000 ? 'Category III' : 'Article 4.3 (sound engineering practice)');
  const L = grp === 'gas1' ? [25, 50, 200, 1000] : [50, 200, 1000, 3000], names = ['Article 4.3 (sound engineering practice)', 'Category I', 'Category II', 'Category III', 'Category IV'];
  return names[L.findIndex(x => pv <= x) < 0 ? 4 : L.findIndex(x => pv <= x)];
}

// ---------- shell ----------
function shellCalc(s) {
  const p = s.p * 0.1, f = fEN(s.Rp, s.Rm), S = sASME(s.Rp, s.Rm), z = s.z, Di = s.Di, sph = s.shape === 'sphere', e = s.t - s.c;
  const eEN = (sph ? p * Di / (4 * f * z - p) : p * Di / (2 * f * z - p)) + s.c, R = Di / 2, eAS = (sph ? p * R / (2 * S * z - 0.2 * p) : p * R / (S * z - 0.6 * p)) + s.c;
  const Dm = Di + e, sh = p * Dm / ((sph ? 4 : 2) * e), sa = p * Dm / (4 * e), ri = Di / 2, ro = ri + e;
  const lt = sph ? p * (ro ** 3 + 2 * ri ** 3) / (2 * (ro ** 3 - ri ** 3)) : p * (ro ** 2 + ri ** 2) / (ro ** 2 - ri ** 2), lz = sph ? lt : p * ri ** 2 / (ro ** 2 - ri ** 2);
  const vm = sph ? Math.abs(lt + p) : Math.sqrt(((lt - lz) ** 2 + (lz + p) ** 2 + (-p - lt) ** 2) / 2);
  const mawp = (sph ? 4 * f * z * e / (Di + e) : 2 * f * z * e / (Di + e)) * 10, burst = (sph ? 4 : 2) * s.Rm * e / Dm * 10;
  const V = sph ? Math.PI * Di ** 3 / 6 / 1e6 : (Math.PI / 4 * Di ** 2 * s.L + 2 * Math.PI * Di ** 3 / 24) / 1e6; // litres, 2:1 heads
  const P = s.p + PATM, g = 1.4, Eg = s.grp.startsWith('gas') ? P * 1e5 * V / 1000 / (g - 1) * (1 - (PATM / P) ** ((g - 1) / g)) : 0; // J
  return { f, S, eEN, eAS, e, sh, sa, lt, lz, vm, mawp, burst, V, pv: s.p * V, cat: pedCat(s.p, V, s.grp), Eg, tnt: Eg / 4.184e6, ht: Math.max(1.43 * s.p, 1.25 * s.p), htA: 1.3 * mawp, thick: e / Di > 0.1, ok: s.t >= eEN - 1e-9 };
}
const VPRE = {
  air: { name: 'Compressed-air receiver', shape: 'cyl', Di: 600, L: 1500, t: 6, c: 1, p: 11, z: 0.85, mat: 'p265', Rp: 265, Rm: 410, E: 210, grp: 'gas2' },
  auto: { name: 'Composite cure autoclave', shape: 'cyl', Di: 2000, L: 4000, t: 16, c: 1, p: 10, z: 1, mat: 'p355', Rp: 355, Rm: 510, E: 210, grp: 'gas2' },
  bottle: { name: 'Gas bottle (seamless)', shape: 'cyl', Di: 204, L: 1200, t: 5.4, c: 0, p: 300, z: 1, mat: 'cromo', Rp: 750, Rm: 950, E: 210, grp: 'gas2' },
  heater: { name: 'Hot water cylinder', shape: 'cyl', Di: 500, L: 1200, t: 2, c: 0, p: 10, z: 0.85, mat: 'ss316', Rp: 220, Rm: 520, E: 195, grp: 'liq2' },
  lpg: { name: 'LPG storage sphere', shape: 'sphere', Di: 12000, L: 0, t: 36, c: 1.5, p: 17.5, z: 1, mat: 'p355', Rp: 355, Rm: 510, E: 210, grp: 'gas1' },
};
function shellCard() {
  const st = state('mech.pv', Object.assign({ preset: 'air' }, VPRE.air));
  const I = { shape: sel(st.shape, [['cyl', 'Cylinder with 2:1 heads'], ['sphere', 'Sphere']]), Di: num(st.Di, { min: 1 }), L: num(st.L, { min: 0 }), t: num(st.t, { min: 0.01 }), c: num(st.c, { min: 0 }), p: num(st.p, { min: 0 }), z: sel(st.z, [[1, '1.0: seams fully radiographed (or seamless)'], [0.85, '0.85: spot-checked seams'], [0.7, '0.7: visual inspection only']]),
    mat: sel(st.mat, Object.entries(MATS).map(([k, v]) => [k, v[0]])), Rp: num(st.Rp, { min: 1 }), Rm: num(st.Rm, { min: 1 }), E: num(st.E, { min: 1 }), grp: sel(st.grp, [['gas2', 'Gas, group 2 (air, nitrogen, CO₂, steam)'], ['gas1', 'Gas, group 1 (flammable, toxic: LPG, hydrogen)'], ['liq2', 'Liquid, group 2 (water, oil)'], ['liq1', 'Liquid, group 1 (dangerous)']]) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    st.z = +st.z; const c = shellCalc(st);
    ctl.replaceChildren(controls(field('Shape', I.shape), field('Inside diameter Di (mm)', I.Di), st.shape === 'cyl' ? field('Length of the shell (mm)', I.L, 'tangent to tangent') : null, field('Wall thickness (mm)', I.t, 'as ordered'), field('Corrosion and thinning allowance (mm)', I.c),
      field('Design pressure PS (bar)', I.p, 'gauge'), field('Weld joint factor z', I.z), field('Material', I.mat), field('Yield Rp0.2 (MPa)', I.Rp), field('Tensile Rm (MPa)', I.Rm), field('Contents (for the PED)', I.grp)));
    if (c.e <= 0) { out.replaceChildren(verdict('The allowance uses up the whole wall.', 'bad')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Wall needed (EN 13445)', fmt(c.eEN, 2), 'mm', `f = ${fmt(c.f, 0)} MPa, incl. allowance`), tile('Wall needed (ASME VIII-1)', fmt(c.eAS, 2), 'mm', `S = ${fmt(c.S, 0)} MPa`), tile('Hoop stress', fmt(c.sh, 0), 'MPa', st.shape === 'sphere' ? 'pD/4e' : 'pD/2e, thin wall'),
      st.shape === 'cyl' ? tile('Axial stress', fmt(c.sa, 0), 'MPa', 'half the hoop') : null, tile('Lamé at the bore', fmt(c.lt, 0), 'MPa', `von Mises ${fmt(c.vm, 0)} MPa`), tile('Max allowable pressure', fmt(c.mawp, 1), 'bar', 'EN, with this wall'),
      tile('Burst estimate', fmt(c.burst, 0), 'bar', `${fmt(c.burst / st.p, 1)} × design`), tile('Hydrotest', fmt(c.ht, 1), 'bar', `PED 1.43 × PS; ASME 1.3 × MAWP = ${fmt(c.htA, 1)}`), tile('Volume', fmt(c.V, 0), 'L', `PS·V = ${fmt(c.pv, 0)} bar·L`),
      tile('PED category', c.cat.split(' (')[0], '', 'indicative'), c.Eg ? tile('Stored gas energy', fmt(c.Eg / 1e6, c.Eg < 1e6 ? 3 : 1), 'MJ', `about ${fmt(c.tnt, c.tnt < 1 ? 2 : 0)} kg of TNT`) : null),
      verdict(c.ok ? `Wall ${fmt(st.t, 2)} mm meets the EN 13445 thickness ${fmt(c.eEN, 2)} mm for ${fmt(st.p, 1)} bar.` : `Too thin: ${fmt(st.t, 2)} mm against ${fmt(c.eEN, 2)} mm needed. Allowed pressure with this wall is ${fmt(c.mawp, 1)} bar.`, c.ok ? 'good' : 'bad'),
      c.thick ? note('Thick wall (e/D over 0.1): the hoop stress is highest at the bore; use the Lamé values, and the code\'s thick-shell rules.') : null,
      st.grp.startsWith('gas') && c.Eg > 1e5 ? note('Test with water, not gas: a hydrotest stores almost no energy, a pneumatic test stores the energy above. Fit a relief valve set at or below PS.') : null,
      note(`PED: ${c.cat}. Welded air receivers up to 30 bar and 10,000 bar·L may come under the Simple Pressure Vessels Directive 2014/29/EU instead.`));
    fig.replaceChildren(shellSvg(st, c));
  }
  I.mat.addEventListener('change', () => { const M = MATS[I.mat.value]; if (M[1]) [['Rp', M[1]], ['Rm', M[2]], ['E', M[3]]].forEach(([k, v]) => { st[k] = v; I[k].value = v; }); });
  for (const k of ['Rp', 'Rm']) I[k].addEventListener('input', () => { st.mat = 'custom'; I.mat.value = 'custom'; });
  bind('mech.pv', st, I, render); render();
  return card('Pressure vessel shell', 'wall thickness, stresses, test pressure and PED category', presetRow('mech.pv', st, I, VPRE, render, 'Vessel (sets size and pressure; material is chosen below)'), ctl, fig, out,
    note('EN 13445-3: e = p·Di ÷ (2fz − p) for a cylinder, p·Di ÷ (4fz − p) for a sphere, f = min(Rp/1.5, Rm/2.4). ASME VIII-1: t = PR ÷ (SE − 0.6P), sphere PR ÷ (2SE − 0.2P), S = min(Rp/1.5, Rm/3.5). Thin-wall hoop stress pD/2e is twice the axial pD/4e, so cylinders split along their length. Stored energy of a gas: pV/(γ − 1)·[1 − (p_atm/p)^((γ−1)/γ)].'));
}
function shellSvg(st, c) {
  const sph = st.shape === 'sphere', cy = 140, H = 150, R = H / 2, Lp = sph ? 0 : Math.min(260, Math.max(60, H * st.L / st.Di)), tw = Math.max(4, Math.min(16, H * c.e / st.Di * 3)), k = [];
  const cx = Math.max(230, 116 + (sph ? R : R / 2) + tw + Lp / 2);
  k.push(title(16, 20, `${sph ? 'Sphere' : 'Cylinder'} Ø${fmt(st.Di, 0)} × ${fmt(st.t, 1)} mm at ${fmt(st.p, 1)} bar`));
  const x1 = cx - Lp / 2, x2 = cx + Lp / 2, hd = sph ? R : R / 2;
  const outline = (r, h) => `M${x1},${cy - r} L${x2},${cy - r} A${h},${r} 0 0 1 ${x2},${cy + r} L${x1},${cy + r} A${h},${r} 0 0 1 ${x1},${cy - r} Z`;
  k.push(sv('path', { d: outline(R + tw, hd + tw), fill: '#3a4656', stroke: STEEL, 'stroke-width': 1.5 }), sv('path', { d: outline(R, hd), fill: '#16202b', stroke: STEEL }));
  // gas inside: molecules jiggling (faster at higher pressure) push on the wall; the stress arrows breathe with them
  k.push(...MO.jiggle(x1 - hd * 0.6, cy - R * 0.75, Lp + hd * 1.2, R * 1.5, sph ? 10 : 16, MO.lim(6 / Math.sqrt(Math.max(0.1, st.p / 10)), 1.5, 6), '#9fc6ff'));
  if (!sph) k.push(ln(x1 + 10, cy - R - tw / 2, x2 - 10, cy - R - tw / 2, { c: AMBER, d: '6 4', w: 1.2 }));
  k.push(...arrow(cx - 20, cy, cx - 20, cy - R + 8, BLUE, 1.6), ...arrow(cx - 20, cy, cx - 20, cy + R - 8, BLUE, 1.6), T(cx - 10, cy + 4, `p ${fmt(st.p, 1)} bar`, { a: 'start', s: 10.5, c: BLUE, h: 1 }));
  k.push(...dimL(x1 - hd - tw - 18, cy - R, x1 - hd - tw - 18, cy + R, '', {}), T(x1 - hd - tw - 24, cy + 4, `Di ${fmt(st.Di, 0)}`, { a: 'end', s: 10.5, c: INK }));
  const ex = sph ? cx + 30 : x2 - 40; k.push(MO.pulse(sv('g', {}, ...arrow(ex - 30, cy - R - tw - 18, ex + 30, cy - R - tw - 18, RED, 1.6), ...arrow(ex + 30, cy - R - tw - 18, ex - 30, cy - R - tw - 18, RED, 1.6)), 2), T(ex, cy - R - tw - 26, `hoop ${fmt(c.sh, 0)} MPa`, { s: 10.5, c: RED, h: 1 }));
  if (!sph) k.push(...arrow(x2 + hd + tw + 4, cy, x2 + hd + tw + 44, cy, AMBER, 1.8), T(x2 + hd + tw + 8, cy - 10, `axial ${fmt(c.sa, 0)} MPa`, { a: 'start', s: 10.5, c: AMBER, h: 1 }));
  k.push(T(cx, cy + R + tw + 20, `wall ${fmt(st.t, 1)} mm (${fmt(c.e, 1)} after allowance), needs ${fmt(c.eEN, 1)}`, { s: 10.5, c: c.ok ? INK : RED, h: 1 }));
  k.push(ii(ex + 74, cy - R - tw - 30, 'pvhoop'), sph ? null : ii(x2 + hd + tw + 26, cy + 16, 'pvaxial'), ii(cx + 170, cy + R + tw + 16, 'pvwall'), sph ? null : ii(x1 - hd / 2 - 6, cy - R / 2, 'pvhead'), sph ? null : ii(x1 + 26, cy - R - tw - 14, 'pvweld'));
  if (!sph) k.push(T(16, 282, 'Dashed amber: the long weld seam, which carries the hoop stress (joint factor z).', { a: 'start', s: 10 }));
  return mk(600, 292, 'Pressure vessel', k);
}

// ---------- pipes ----------
// NPS: OD (mm), wall for Sch 10, 40, 80, 160 (ASME B36.10M / B36.19M)
const NPS = { '1/2': [21.3, 2.11, 2.77, 3.73, 4.78], '3/4': [26.7, 2.11, 2.87, 3.91, 5.56], '1': [33.4, 2.77, 3.38, 4.55, 6.35], '1 1/4': [42.2, 2.77, 3.56, 4.85, 6.35], '1 1/2': [48.3, 2.77, 3.68, 5.08, 7.14], '2': [60.3, 2.77, 3.91, 5.54, 8.74],
  '2 1/2': [73.0, 3.05, 5.16, 7.01, 9.53], '3': [88.9, 3.05, 5.49, 7.62, 11.13], '4': [114.3, 3.05, 6.02, 8.56, 13.49], '6': [168.3, 3.40, 7.11, 10.97, 18.26], '8': [219.1, 3.76, 8.18, 12.70, 23.01], '10': [273.0, 4.19, 9.27, 15.09, 28.58], '12': [323.8, 4.57, 10.31, 17.48, 33.32] };
const SCH = ['10', '40', '80', '160'];
function pipeCalc(s) {
  const n = NPS[s.nps] || NPS['2'], D = n[0], t = n[1 + SCH.indexOf(s.sch)] ?? n[2], S = sB31(s.Rp, s.Rm), E = s.E, Y = 0.4, P = s.p * 0.1;
  const treq = P * D / (2 * (S * E + P * Y)), tmin = treq + s.c, tnom = tmin / (1 - s.mill / 100), teff = t * (1 - s.mill / 100) - s.c;
  const mawp = teff > 0 ? 2 * S * E * teff / (D - 2 * Y * teff) * 10 : 0;
  const best = SCH.find((x, i) => n[1 + i] * (1 - s.mill / 100) - s.c >= treq - 1e-12) || null;
  return { D, t, ID: D - 2 * t, S, treq, tmin, tnom, teff, mawp, best, ok: teff >= treq - 1e-12, hoop: P * D / (2 * Math.max(teff, 1e-6)) };
}
const PPRE = {
  air: { name: 'Compressed-air main', nps: '2', sch: '40', p: 10, mat: 'a106', Rp: 240, Rm: 415, E: 1, c: 1.0, mill: 12.5 },
  steam: { name: 'Steam line 16 bar', nps: '4', sch: '40', p: 16, mat: 'a106', Rp: 240, Rm: 415, E: 1, c: 1.5, mill: 12.5 },
  hyd: { name: 'Hydraulic hard pipe', nps: '1', sch: '160', p: 250, mat: 'a106', Rp: 240, Rm: 415, E: 1, c: 0, mill: 12.5 },
  water: { name: 'Fire water ring main', nps: '6', sch: '10', p: 16, mat: 'a106', Rp: 240, Rm: 415, E: 0.85, c: 1.5, mill: 12.5 },
  ss: { name: 'Stainless process line', nps: '2', sch: '10', p: 25, mat: 'ss316', Rp: 220, Rm: 520, E: 1, c: 0, mill: 12.5 },
};
function pipeCard() {
  const st = state('mech.pipe', Object.assign({ preset: 'air' }, PPRE.air));
  const I = { nps: sel(st.nps, Object.keys(NPS).map(k => [k, `NPS ${k} (${NPS[k][0]} mm OD)`])), sch: sel(st.sch, SCH.map(s => [s, `Schedule ${s}`])), p: num(st.p, { min: 0 }), mat: sel(st.mat, Object.entries(MATS).map(([k, v]) => [k, v[0]])), Rp: num(st.Rp, { min: 1 }), Rm: num(st.Rm, { min: 1 }),
    E: sel(st.E, [[1, '1.0: seamless'], [0.85, '0.85: electric resistance welded'], [0.6, '0.6: furnace butt welded']]), c: num(st.c, { min: 0 }), mill: num(st.mill, { min: 0, max: 30 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    st.E = +st.E; const c = pipeCalc(st);
    ctl.replaceChildren(controls(field('Pipe size', I.nps), field('Schedule', I.sch), field('Design pressure (bar)', I.p), field('Material', I.mat), field('Yield Rp0.2 (MPa)', I.Rp), field('Tensile Rm (MPa)', I.Rm), field('Quality factor E', I.E), field('Corrosion and thread allowance (mm)', I.c), field('Mill under-tolerance (%)', I.mill, '12.5% for seamless')));
    out.replaceChildren(tiles(tile('Wall for pressure', fmt(c.treq, 2), 'mm', `B31.3, S = ${fmt(c.S, 0)} MPa`), tile('Nominal wall to order', fmt(c.tnom, 2), 'mm', 'with allowance and mill tolerance'), tile(`Schedule ${st.sch} wall`, fmt(c.t, 2), 'mm', `bore ${fmt(c.ID, 1)} mm`),
      tile('Allowed pressure', fmt(c.mawp, 0), 'bar', `Sch ${st.sch}, after allowances`), tile('Lightest schedule that works', c.best ? `Sch ${c.best}` : 'none of 10–160', '')),
      verdict(c.ok ? `Schedule ${st.sch} is good for ${fmt(c.mawp, 0)} bar.` : `Schedule ${st.sch} is too thin for ${fmt(st.p, 0)} bar${c.best ? `: use schedule ${c.best}` : ': use a heavier wall or a stronger material'}.`, c.ok ? 'good' : 'bad'),
      note('Fittings, flanges (pressure class) and valves often limit a line before the pipe does. Threaded pipe loses the thread depth: include it in the allowance.'));
    fig.replaceChildren(pipeSvg(st, c));
  }
  I.mat.addEventListener('change', () => { const M = MATS[I.mat.value]; if (M[1]) [['Rp', M[1]], ['Rm', M[2]]].forEach(([k, v]) => { st[k] = v; I[k].value = v; }); });
  bind('mech.pipe', st, I, render); render();
  return card('Pipe wall thickness', 'ASME B31.3 with NPS schedules', presetRow('mech.pipe', st, I, PPRE, render, 'Line (sets size, schedule and pressure)'), ctl, fig, out,
    note('ASME B31.3: t = P·D ÷ (2(S·E + P·Y)) with Y = 0.4 and S = min(Rp/1.5, Rm/3) at room temperature; then add corrosion or thread allowance and divide by (1 − mill tolerance). Allowed pressure P = 2·S·E·t ÷ (D − 2·Y·t).'));
}
function pipeSvg(st, c) {
  const k = [], cx = 150, cy = 150, R = 105, ri = R * (c.ID / c.D), re = R - (R - ri) * (c.treq / c.t);
  k.push(title(16, 20, `NPS ${st.nps} schedule ${st.sch}`));
  k.push(sv('circle', { cx, cy, r: R, fill: '#3a4656', stroke: STEEL, 'stroke-width': 1.5 }), sv('circle', { cx, cy, r: ri, fill: '#16202b', stroke: STEEL }));
  // fluid in the bore pressing outward: pressure waves leave the centre and fade at the wall
  if (!MO.still()) for (let j = 0; j < 3; j++) { const ring = sv('circle', { cx, cy, r: 4, fill: 'none', stroke: '#6cb4ff', 'stroke-width': 1.4, opacity: 0 }); MO.anim(ring, 'r', [4, ri - 3], 2.4, { begin: `${-j * 0.8}s` }); MO.anim(ring, 'opacity', [0.7, 0], 2.4, { begin: `${-j * 0.8}s` }); k.push(ring); }
  k.push(sv('circle', { cx, cy, r: Math.max(ri, Math.min(R, ri + (R - ri) * c.treq / c.t)), fill: 'none', stroke: c.ok ? GREEN : RED, 'stroke-dasharray': '5 3', 'stroke-width': 1.5 }));
  k.push(...dimL(cx - R, cy + R + 16, cx + R, cy + R + 16, `OD ${fmt(c.D, 1)} mm`, { ly: cy + R + 32 }), ...dimL(cx - ri, cy, cx + ri, cy, `bore ${fmt(c.ID, 1)}`, { ly: cy - 6 }));
  const rx = 320; [['Wall', `${fmt(c.t, 2)} mm`], ['Needed for pressure', `${fmt(c.treq, 2)} mm`], ['After mill tolerance', `${fmt(c.t * (1 - st.mill / 100), 2)} mm`], ['Allowed pressure', `${fmt(c.mawp, 0)} bar`]].forEach(([a, b], i) => k.push(T(rx, 80 + i * 26, a, { a: 'start', s: 11 }), T(590, 80 + i * 26, b, { a: 'end', s: 11, c: INK, w: 600 })));
  k.push(T(rx, 200, 'Dashed ring: wall needed for the pressure alone', { a: 'start', s: 10, c: c.ok ? GREEN : RED }));
  k.push(ii(cx + R + 16, cy - R + 20, 'ppwall'), ii(rx + 140, 128, 'ppmill'), ii(cx + R - 6, cy + R + 30, 'ppod'));
  return mk(600, 296, 'Pipe section', k);
}
// pipe flow and water hammer
const FLUIDS = { water: ['Water 20 °C', 998, 1.0e-3, 2.2e9], hot: ['Water 80 °C', 972, 0.355e-3, 2.3e9], glycol: ['Water-glycol 30%, 10 °C', 1040, 3.0e-3, 2.6e9], oil: ['Hydraulic oil VG 46, 40 °C', 870, 0.040, 1.6e9] };
const ROUGH = { steel: ['Commercial steel', 0.045], ss: ['Stainless or drawn tube', 0.015], pvc: ['PVC, PE, copper', 0.0015], galv: ['Galvanised steel', 0.15], ci: ['Cast iron', 0.26], old: ['Old corroded steel', 1] };
function flowCalc(s) {
  const fl = FLUIDS[s.fl] || FLUIDS.water, D = s.ID / 1000, A = Math.PI * D * D / 4, Q = s.Q / 3600, v = Q / A, Re = fl[1] * v * D / fl[2], eps = (ROUGH[s.rough] || ROUGH.steel)[1] / 1000;
  const f = Re < 2300 ? 64 / Re : 0.25 / Math.log10(eps / (3.7 * D) + 5.74 / Re ** 0.9) ** 2;
  const dp = (f * s.L / D + s.K) * fl[1] * v * v / 2, Ep = s.Ep * 1e9, a = Math.sqrt(fl[3] / fl[1] / (1 + fl[3] * D / (Ep * s.t / 1000))), tc = 2 * s.L / a;
  const dpJ = fl[1] * a * v, dpH = s.tcl <= tc ? dpJ : dpJ * tc / s.tcl;
  return { v, Re, f, dp: dp / 1e5, head: dp / (fl[1] * 9.81), P: Q * dp / 0.7 / 1000, a, tc, dpJ: dpJ / 1e5, dpH: dpH / 1e5, lam: Re < 2300 };
}
function flowCard() {
  const st = state('mech.pflow', { Q: 20, ID: 52.5, L: 100, K: 5, fl: 'water', rough: 'steel', t: 3.9, Ep: 200, tcl: 0.5 });
  const I = { Q: num(st.Q, { min: 0.0001 }), ID: num(st.ID, { min: 1 }), L: num(st.L, { min: 0.1 }), K: num(st.K, { min: 0 }), fl: sel(st.fl, Object.entries(FLUIDS).map(([k, v]) => [k, v[0]])), rough: sel(st.rough, Object.entries(ROUGH).map(([k, v]) => [k, `${v[0]} (${v[1]} mm)`])),
    t: num(st.t, { min: 0.1 }), Ep: num(st.Ep, { min: 0.1 }), tcl: num(st.tcl, { min: 0.001 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    const c = flowCalc(st);
    ctl.replaceChildren(controls(field('Flow (m³/h)', I.Q), field('Pipe bore (mm)', I.ID, '2" Sch 40 = 52.5'), field('Length (m)', I.L), field('Fittings ΣK', I.K, 'elbow 0.3–0.9, open gate valve 0.2, globe valve 6–10'), field('Fluid', I.fl), field('Pipe surface', I.rough),
      field('Pipe wall (mm)', I.t, 'for wave speed'), field('Pipe modulus (GPa)', I.Ep, 'steel 200, PVC 3, PE 1'), field('Valve closing time (s)', I.tcl)));
    out.replaceChildren(tiles(tile('Velocity', fmt(c.v, 2), 'm/s', 'water: 1–3 m/s usual'), tile('Reynolds number', fmt(c.Re, 0), '', c.lam ? 'laminar' : 'turbulent'), tile('Friction factor', fmt(c.f, 4), '', 'Swamee–Jain'), tile('Pressure drop', fmt(c.dp, 3), 'bar', `${fmt(c.head, 2)} m head`), tile('Pumping power', fmt(c.P, 2), 'kW', 'at 70% pump efficiency'),
      tile('Pressure wave speed', fmt(c.a, 0), 'm/s'), tile('Water hammer, sudden stop', fmt(c.dpJ, 1), 'bar', 'Joukowsky ρ·a·Δv'), tile('Water hammer, this valve', fmt(c.dpH, 1), 'bar', st.tcl <= c.tc ? `closes faster than 2L/a = ${fmt(c.tc, 2)} s` : `slower than 2L/a = ${fmt(c.tc, 2)} s`)),
      c.dpH > 10 ? verdict(`A ${fmt(c.dpH, 0)} bar surge on top of the working pressure: close the valve more slowly (over ${fmt(c.tc * 5, 1)} s), or fit a surge tank or accumulator.`, 'warn') : null,
      c.v > 3 && !st.fl.startsWith('oil') ? verdict(`Velocity ${fmt(c.v, 1)} m/s is high for water: noise, erosion and big water hammer. A larger pipe helps.`, 'warn') : null);
  }
  bind('mech.pflow', st, I, render); render();
  return card('Pipe flow and water hammer', 'pressure drop, pumping power and surge', ctl, out,
    note('Darcy–Weisbach: Δp = (f·L/D + ΣK)·ρv²/2, f = 64/Re laminar or Swamee–Jain turbulent. Wave speed a = √((K/ρ) ÷ (1 + K·D/(E·t))). Joukowsky: Δp = ρ·a·Δv when the valve closes in under 2L/a; slower closing reduces it roughly in proportion.'));
}

// ---------- heads, covers and vacuum ----------
function headCalc(s) {
  const P = s.p * 0.1, S = sASME(s.Rp, s.Rm), E = s.z, D = s.Di, R = D / 2, L = D, c = s.c;
  const shell = P * R / (S * E - 0.6 * P) + c, hemi = P * R / (2 * S * E - 0.2 * P) + c, ell = P * D / (2 * S * E - 0.2 * P) + c, tori = 0.885 * P * L / (S * E - 0.1 * P) + c, flat = D * Math.sqrt(0.3 * P / (S * E)) + c;
  // external pressure (vacuum) on a cylinder between stiffeners
  const Do = s.Do, t = s.te, Em = s.E * 1000, nu = 0.3, Lc = 1.11 * Do * Math.sqrt(Do / t), pe = s.pe * 0.1;
  const long = 2 * Em / (1 - nu * nu) * (t / Do) ** 3, short = 2.42 * Em * (t / Do) ** 2.5 / ((1 - nu * nu) ** 0.75 * (s.Ls / Do - 0.45 * Math.sqrt(t / Do)));
  const pcr = s.Ls >= Lc ? long : Math.max(long, short), sy = pe * Do / (2 * t);
  return { S, shell, hemi, ell, tori, flat, Lc, pcr: pcr * 10, sf: pcr / pe, sy, yieldOK: sy <= s.Rp / 1.5, isLong: s.Ls >= Lc };
}
function headCard() {
  const st = state('mech.head', { Di: 1000, p: 10, Rp: 265, Rm: 410, z: 1, c: 1, E: 210, Do: 1000, te: 6, Ls: 2000, pe: 1.013 });
  const I = { Di: num(st.Di, { min: 1 }), p: num(st.p, { min: 0 }), Rp: num(st.Rp, { min: 1 }), Rm: num(st.Rm, { min: 1 }), z: num(st.z, { min: 0.3, max: 1 }), c: num(st.c, { min: 0 }), E: num(st.E, { min: 1 }), Do: num(st.Do, { min: 1 }), te: num(st.te, { min: 0.01 }), Ls: num(st.Ls, { min: 1 }), pe: num(st.pe, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = headCalc(st);
    ctl.replaceChildren(controls(field('Inside diameter (mm)', I.Di), field('Internal pressure (bar)', I.p), field('Yield Rp0.2 (MPa)', I.Rp), field('Tensile Rm (MPa)', I.Rm), field('Joint factor', I.z), field('Allowance (mm)', I.c),
      field('Vacuum shell outside Ø (mm)', I.Do), field('Vacuum shell wall (mm)', I.te), field('Length between stiffeners (mm)', I.Ls), field('External pressure (bar)', I.pe, '1.013 = full vacuum'), field('Modulus E (GPa)', I.E)));
    out.replaceChildren(table(['Part', 'Wall needed (mm)', 'Compared with the shell'], [['Cylindrical shell', fmt(c.shell, 2), '1.0×'], ['Hemispherical head', fmt(c.hemi, 2), `${fmt(c.hemi / c.shell, 2)}×`], ['2:1 ellipsoidal head', fmt(c.ell, 2), `${fmt(c.ell / c.shell, 2)}×`], ['Torispherical head (ASME F&D)', fmt(c.tori, 2), `${fmt(c.tori / c.shell, 2)}×`], ['Flat bolted cover (C = 0.3)', fmt(c.flat, 1), `${fmt(c.flat / c.shell, 1)}×`]]),
      tiles(tile('Buckling pressure (vacuum shell)', fmt(c.pcr, 2), 'bar', c.isLong ? 'long tube: stiffeners too far apart' : 'between stiffeners'), tile('Buckling safety', fmt(c.sf, 1), '', 'aim ≥ 3 for imperfections'), tile('Critical length', fmt(c.Lc, 0), 'mm', 'stiffeners closer than this help'), tile('Compressive hoop stress', fmt(c.sy, 1), 'MPa', c.yieldOK ? 'under Rp/1.5' : 'over Rp/1.5')),
      verdict(c.sf >= 3 ? `Vacuum shell: buckling safety ${fmt(c.sf, 1)}.` : `Vacuum shell may collapse: safety ${fmt(c.sf, 1)}. Thicker wall or stiffening rings closer than ${fmt(Math.min(st.Ls, c.Lc) / 2, 0)} mm.`, c.sf >= 3 ? 'good' : 'bad'),
      note('A shell that is fine under internal pressure can collapse under vacuum: buckling depends on (t/D)³, not on strength. Out-of-roundness lowers it further, hence the safety of 3.'));
    fig.replaceChildren(headSvg(st, c));
  }
  bind('mech.head', st, I, render); render();
  return card('Heads, covers and vacuum', 'end thickness by type, and external pressure buckling', ctl, fig, out,
    note('ASME VIII-1: hemispherical t = PR ÷ (2SE − 0.2P); 2:1 ellipsoidal t = PD ÷ (2SE − 0.2P); torispherical (crown radius = D, knuckle 6%) t = 0.885·PL ÷ (SE − 0.1P); flat cover t = d·√(CP ÷ SE). External pressure: long tube p = 2E/(1 − ν²)·(t/D)³, short tube by Windenburg–Trilling.'));
}
function headSvg(st, c) {
  const k = [], W = 150, gap = 40, y0 = 210, R = W / 2, sc = R / (st.Di / 2), tw = v => Math.max(3, Math.min(14, v * sc * 4));
  k.push(title(16, 20, 'Heads to scale (wall drawn 4× thicker)'));
  const xs = [30, 30 + W + gap, 30 + 2 * (W + gap)];
  const draw = (x, h, t, lab, val, key) => {
    const cx = x + R, d = `M${x},${y0} A${R},${h} 0 0 1 ${x + W},${y0}`, d2 = `M${x - t},${y0} A${R + t},${h + t} 0 0 1 ${x + W + t},${y0}`;
    k.push(sv('path', { d: d2 + ` L${x + W},${y0} A${R},${h} 0 0 0 ${x},${y0} Z`, fill: '#3a4656', stroke: STEEL }), sv('path', { d, fill: 'none', stroke: STEEL }), ln(x - t, y0, x - t, y0 + 30, { c: STEEL, w: 1.5 }), ln(x + W + t, y0, x + W + t, y0 + 30, { c: STEEL, w: 1.5 }));
    k.push(T(cx, y0 + 50, lab, { s: 10.5, c: INK }), T(cx, y0 + 66, `${fmt(val, 1)} mm`, { s: 10.5, c: INK, w: 600 }), ii(cx, y0 - h - t - 14, key));
  };
  draw(xs[0], R, tw(c.hemi), 'hemispherical', c.hemi, 'pvhead');
  draw(xs[1], R / 2, tw(c.ell), '2:1 ellipsoidal', c.ell, 'pvellip');
  draw(xs[2], R * 0.42, tw(c.tori), 'torispherical', c.tori, 'pvknuckle');
  return mk(600, 290, 'Pressure vessel heads', k);
}

function refCard() {
  return card('Pressure vessel reference', 'allowables, PED categories and safety',
    h4('Room-temperature allowables'),
    table(['Material', 'Rp0.2', 'Rm', 'EN f', 'ASME VIII S', 'B31.3 S'], Object.values(MATS).filter(m => m[1]).map(m => [m[0], m[1], m[2], fmt(fEN(m[1], m[2]), 0), fmt(sASME(m[1], m[2]), 0), fmt(sB31(m[1], m[2]), 0)])),
    h4('PED 2014/68/EU vessel categories (indicative, PS·V in bar·L)'),
    table(['Contents', 'Article 4.3', 'Cat I', 'Cat II', 'Cat III', 'Cat IV'], [['Gas group 1', '≤ 25', '≤ 50', '≤ 200', '≤ 1000', 'over 1000'], ['Gas group 2', '≤ 50', '≤ 200', '≤ 1000', '≤ 3000', 'over 3000'], ['Liquid group 2', 'PS ≤ 10 bar or ≤ 10,000', 'above both', '', '', '']]),
    h4('Good practice and safety'),
    list(['Test with water (hydrotest): a burst under water test releases very little energy; a pneumatic test can be lethal.', 'Every vessel needs a relief valve set at or below the design pressure, sized for the largest inflow.', 'Allowables fall with temperature: steels above about 300 °C, aluminium above 100 °C. Use the code tables for hot vessels.',
      'Openings and nozzles need reinforcement (area replacement); local stresses at supports and lugs often govern big vessels.', 'Vacuum and external pressure are a separate check: thin tanks collapse when emptied without a vent.', 'Pressure vessels need periodic inspection: corrosion, cracks at welds, and the relief valve.']),
    note('Formulas from EN 13445-3, ASME BPVC Section VIII Division 1 and ASME B31.3, simplified to room temperature. PED tables summarised from Annex II of Directive 2014/68/EU: check the directive for the real category.'));
}

$('#view-pvessel')?.replaceChildren(grid(col(shellCard(), headCard()), col(pipeCard(), flowCard(), refCard())));
window.CMS.pvessel = { shellCalc, pipeCalc, flowCalc, headCalc, pedCat, fEN, sASME, sB31, NPS };

})();
