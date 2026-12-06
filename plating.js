/* Mechanical: Plating & finishes (Materials & finishes group). Electroplating by Faraday's law (thickness, time,
   current, mass, cathode efficiency and hydrogen, substrate preparation and embrittlement baking), anodising of
   aluminium (Types I, II and III and phosphoric pre-treatment: time, build-up and penetration, size change,
   breakdown voltage), cathodic protection with sacrificial anodes (current demand, anode mass, anode output from
   the electrolyte resistivity, protection and over-protection potentials), galvanic couples with a finish that
   bridges them, plating allowance on threads, and a reference table of finishes. First estimates and typical values:
   specify finishes by their standard and agree thickness, bake and test with the plater. */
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
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: label }), chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } window.CMS.store.set(key, st); render(); }));
const F = 96485; // C/mol
const fmin = m => m >= 120 ? `${fmt(m / 60, m >= 600 ? 0 : 1)} h` : m >= 1 ? `${fmt(m, m >= 10 ? 0 : 1)} min` : `${fmt(m * 60, 0)} s`;

// =====================================================================
// ELECTROPLATING (Faraday's law)
// =====================================================================
// metal: name, molar mass g/mol, electrons per ion, density g/cm³, anode, bath colour, deposit colour, ion label
const METALS = {
  zinc: ['Zinc (alkaline non-cyanide)', 65.38, 2, 7.14, 'zinc (soluble)', '#5d6b7a', '#c7ccd3', 'Zn²⁺'],
  znni: ['Zinc–nickel, 12–15% Ni', 64.4, 2, 7.4, 'nickel/steel (insoluble) + zinc dissolver', '#5d6b7a', '#b9c0c9', 'Zn²⁺ Ni²⁺'],
  nickel: ['Nickel (Watts)', 58.69, 2, 8.9, 'nickel (soluble)', '#3f7a5c', '#c9cdb8', 'Ni²⁺'],
  hardcr: ['Hard chrome', 52.0, 6, 7.19, 'lead alloy (insoluble)', '#8a6a24', '#d8dde6', 'Cr⁶⁺'],
  decocr: ['Decorative chrome', 52.0, 6, 7.19, 'lead alloy (insoluble)', '#8a6a24', '#e6ebf2', 'Cr⁶⁺'],
  copper: ['Copper (acid sulphate)', 63.55, 2, 8.96, 'phosphorised copper (soluble)', '#2f5d8a', '#d98a5b', 'Cu²⁺'],
  cucn: ['Copper strike (cyanide)', 63.55, 1, 8.96, 'copper (soluble)', '#3c5f7a', '#d98a5b', 'Cu⁺'],
  tin: ['Tin (acid, matte)', 118.71, 2, 7.29, 'tin (soluble)', '#56606e', '#d4d8de', 'Sn²⁺'],
  silver: ['Silver (cyanide)', 107.87, 1, 10.49, 'silver (soluble)', '#56606e', '#eef1f5', 'Ag⁺'],
  gold: ['Hard gold (acid, cobalt)', 196.97, 1, 19.3, 'platinised titanium (insoluble)', '#6a5a2a', '#f1c94a', 'Au⁺'],
  cad: ['Cadmium (aerospace only)', 112.41, 2, 8.65, 'cadmium (soluble)', '#5d6b7a', '#c9ccc2', 'Cd²⁺'],
};
const PPRE = {
  fast: { name: 'Zinc on steel fasteners', metal: 'zinc', th: 8, J: 2, eff: 70, A: 5 },
  deco: { name: 'Bright nickel under chrome', metal: 'nickel', th: 15, J: 4, eff: 95, A: 2 },
  rod: { name: 'Hard chrome on a hydraulic rod', metal: 'hardcr', th: 25, J: 40, eff: 18, A: 3 },
  conn: { name: 'Gold on connector contacts', metal: 'gold', th: 1.27, J: 0.5, eff: 50, A: 0.5 },
  bus: { name: 'Silver on a copper busbar', metal: 'silver', th: 8, J: 1, eff: 99, A: 4 },
  sold: { name: 'Tin for soldering', metal: 'tin', th: 8, J: 2, eff: 95, A: 2 },
  pcb: { name: 'Copper building up a circuit board', metal: 'copper', th: 25, J: 2, eff: 98, A: 10 },
};
// substrate: name, note, bake needed
const SUBS = {
  mild: ['Low-carbon steel', 'Clean, pickle and plate. Low strength: no embrittlement bake needed.', 0],
  hss: ['High-strength steel (over 39 HRC, 12.9 bolts, springs)', 'Hydrogen embrittlement risk: bake at 190–220 °C for 8–24 h within 4 h of plating (ISO 9588, ASTM B850); avoid acid pickling, prefer mechanical cleaning.', 1],
  ss: ['Stainless steel', 'Its passive film stops adhesion: activate and give a Wood\'s nickel strike first.', 0],
  al: ['Aluminium alloy', 'Oxide re-forms at once: zincate (double zincate), then a nickel or copper strike before the main deposit; or electroless nickel.', 0],
  cu: ['Copper or brass', 'Plates easily after cleaning and acid dip; nickel underneath gold or tin stops copper diffusing through.', 0],
  zd: ['Zinc die-casting', 'Copper cyanide strike first (acid baths attack zinc), then copper, nickel and chrome.', 0],
};
function plateCalc(s) {
  const M = METALS[s.metal] || METALS.nickel, eff = s.eff / 100, Jm2 = s.J * 100; // A/m²
  const rate = Jm2 * eff * (M[1] / 1000) / (M[2] * F * M[3] * 1000) * 1e6 * 60; // µm/min
  const tmin = s.th / rate, I = s.J * s.A, mass = M[3] * s.A * 100 * s.th * 1e-4; // g: ρ g/cm³ × area cm² × thickness cm
  const Ah = I * tmin / 60, h2 = (1 - eff) * Ah * 3600 / (2 * F) * 22.4; // litres of hydrogen at 0 °C from the wasted charge
  return { M, rate, tmin, I, mass, Ah, h2, eff };
}
function plateCard() {
  const st = state('mech.plate', Object.assign({ preset: 'fast', sub: 'mild' }, PPRE.fast));
  const I = { metal: sel(st.metal, Object.entries(METALS).map(([k, v]) => [k, v[0]])), th: num(st.th, { min: 0.01 }), J: num(st.J, { min: 0.01 }), eff: num(st.eff, { min: 1, max: 100 }), A: num(st.A, { min: 0.001 }),
    sub: sel(st.sub, Object.entries(SUBS).map(([k, v]) => [k, v[0]])) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = plateCalc(st), S = SUBS[st.sub] || SUBS.mild;
    ctl.replaceChildren(controls(field('Deposit', I.metal), field('Thickness wanted (µm)', I.th), field('Current density (A/dm²)', I.J, 'cathode, on the part'), field('Cathode efficiency (%)', I.eff, 'the rest makes hydrogen'), field('Area plated (dm²)', I.A, '1 dm² = 100 cm²'), field('Part made of', I.sub)));
    out.replaceChildren(tiles(tile('Time in the tank', fmin(c.tmin), '', `${fmt(c.rate, 2)} µm/min`), tile('Current', fmt(c.I, c.I < 10 ? 2 : 0), 'A', `${fmt(st.J, 1)} A/dm² × ${fmt(st.A, 2)} dm²`), tile('Metal deposited', fmt(c.mass, c.mass < 10 ? 2 : 0), 'g', `${fmt(c.Ah, 1)} A·h`),
      tile('Hydrogen made', fmt(c.h2, c.h2 < 1 ? 2 : 1), 'L', `${fmt(100 - st.eff, 0)}% of the charge`)),
      S[2] ? verdict(S[1], 'warn') : note(`${S[0]}: ${S[1]}`),
      st.metal === 'hardcr' || st.metal === 'decocr' ? note('Chromic acid (hexavalent chromium) baths are restricted under REACH and need extraction and authorisation; trivalent chrome suits decorative work, and thermal spray or electroless nickel can replace hard chrome.') : null,
      st.metal === 'cad' ? note('Cadmium is restricted (REACH, RoHS): only for aerospace and defence parts where the drawing calls it up; zinc–nickel is the usual replacement.') : null,
      st.metal === 'gold' ? note('Gold over copper needs a nickel barrier (1–3 µm) underneath, or copper diffuses through and the contact resistance rises.') : null,
      st.metal === 'tin' ? note('Bright pure tin can grow whiskers that short circuits: use matte tin over nickel, reflow it, or add lead where allowed.') : null,
      note('Edges and corners take more current than recesses, so the thickness is only the average: a deep hole may get a third of it. Use shields, robbers or conforming anodes, or electroless nickel where it must be even.'));
    fig.replaceChildren(plateSvg(st, c));
  }
  bind('mech.plate', st, I, render); render();
  return card('Electroplating', 'Faraday\'s law: thickness, time, current and hydrogen', presetRow('mech.plate', st, I, PPRE, render, 'Job (sets the deposit and bath; the part material is chosen below)'), ctl, fig, out,
    note('Faraday: mass = I·t·M ÷ (n·F) × efficiency, F = 96,485 C/mol. Thickness rate = J·η·M ÷ (n·F·ρ). The part is the cathode (−): metal ions take electrons there and become metal. Soluble anodes dissolve to replace the metal; insoluble anodes (chrome, gold) make oxygen and the bath is topped up with salts.'));
}
function plateSvg(st, c) {
  const M = c.M, k = [title(16, 18, `${M[0]}: ${fmt(st.th, st.th < 2 ? 2 : 0)} µm at ${fmt(st.J, 1)} A/dm²`)], ty = 78, tb = 250, ax = 66, px = 290;
  // tank and bath
  k.push(sv('rect', { x: 30, y: ty - 8, width: 340, height: tb - ty + 8, rx: 6, fill: '#1c222b', stroke: STEEL, 'stroke-width': 2 }), sv('rect', { x: 33, y: ty, width: 334, height: tb - ty - 3, fill: M[5], 'fill-opacity': 0.45 }));
  k.push(...MO.dash(`M36 ${ty + 2} L364 ${ty + 2}`, { speed: 8, w: 1, op: 0.35, c: '#cfe3ff', da: '6 12' }));
  // rectifier and leads: electrons leave the anode, go round to the part
  k.push(sv('rect', { x: 160, y: 22, width: 80, height: 32, rx: 5, fill: '#2a3340', stroke: STEEL }), T(200, 36, 'rectifier', { s: 10.5, c: INK }), T(200, 49, `${fmt(c.I, c.I < 10 ? 1 : 0)} A DC`, { s: 10, c: AMBER }));
  const wA = `M${ax + 10} ${ty + 12} L${ax + 10} 38 L160 38`, wC = `M240 38 L${px + 25} 38 L${px + 25} ${ty + 22}`;
  k.push(sv('path', { d: wA, fill: 'none', stroke: RED, 'stroke-width': 2.2 }), sv('path', { d: wC, fill: 'none', stroke: '#8fa3bf', 'stroke-width': 2.2 }), ...MO.dash(wA, { speed: 30, w: 1.1, op: 0.7, da: '3 15' }), ...MO.dash(wC, { speed: 30, w: 1.1, op: 0.7, da: '3 15' }));
  k.push(T(150, 32, '+', { c: RED, s: 13, w: 700 }), T(250, 32, '−', { c: '#8fa3bf', s: 14, w: 700 }), T(118, 32, 'e⁻', { c: INK, s: 10.5 }));
  // anode
  const insol = /insoluble/.test(M[4]);
  k.push(sv('rect', { x: ax, y: ty + 12, width: 20, height: 150, rx: 2, fill: insol ? '#6b7280' : M[6], stroke: STEEL }), T(ax + 10, tb + 16, 'anode (+)', { s: 10.5, c: RED }));
  // the part (cathode): a block with a slot; deposit thicker at corners, thinner in the slot
  const py = ty + 22, ph = 130, pw = 56, sy = py + 52, sd = 22, dep = MO.lim(st.th / 6, 2, 6);
  const outline = `M${px} ${py} L${px + pw} ${py} L${px + pw} ${py + ph} L${px} ${py + ph} L${px} ${sy + 24} L${px + sd} ${sy + 24} L${px + sd} ${sy} L${px} ${sy} Z`;
  k.push(sv('path', { d: outline, fill: 'none', stroke: M[6], 'stroke-width': dep * 2, 'stroke-linejoin': 'round' }), sv('path', { d: outline, fill: '#4a5566', stroke: INK, 'stroke-width': 0.8 }));
  for (const [x, y] of [[px, py], [px + pw, py], [px + pw, py + ph], [px, py + ph]]) k.push(sv('circle', { cx: x, cy: y, r: dep * 1.8, fill: M[6] }));
  k.push(T(px + pw / 2, tb + 16, 'part = cathode (−)', { s: 10.5, c: '#9fb4cf' }));
  // metal ions drifting from the anode to the part
  for (const [j, y] of [ty + 32, ty + 64, sy + 12, ty + 128, ty + 150].entries()) k.push(...MO.dots(`M${ax + 22} ${y} L${y === sy + 12 ? px + sd - 3 : px - 3} ${y}`, { n: 2, dur: 3.2, r: 2.4, c: M[6], op: 0.95, off: j * 0.6 }));
  k.push(T(180, ty + 20, `${M[7]} ions → part`, { s: 10.5, c: INK, h: 1 }));
  // hydrogen from the wasted current at the part; oxygen at an insoluble anode
  const nb = Math.round(MO.lim((1 - c.eff) * 10, 0, 7)); for (let j = 0; j < nb; j++) k.push(...MO.dots(`M${px + pw + 6 + (j % 3) * 4} ${py + ph - 10 - j * 14} L${px + pw + 10 + (j % 2) * 6} ${ty + 4}`, { n: 1, dur: 2.2, r: 2.2, c: '#e6f2ff', op: 0.7, off: j * 0.45 }));
  if (insol) for (let j = 0; j < 3; j++) k.push(...MO.dots(`M${ax - 4} ${ty + 140 - j * 30} L${ax - 6} ${ty + 4}`, { n: 1, dur: 2.6, r: 2, c: '#e6f2ff', op: 0.6, off: j * 0.8 }));
  if (nb) k.push(T(px + pw + 14, ty + 18, 'H₂', { a: 'start', s: 10.5, c: '#cfe3ff' }));
  k.push(T(40, tb - 8, M[4].split(' (')[0] + (insol ? ' (insoluble: O₂)' : ''), { a: 'start', s: 9.5, c: INK, h: 1 }));
  // close-up: the deposit is thicker at the edge than in the recess
  const zx = 400, zy = 110;
  k.push(T(zx, 76, 'Close-up of the deposit', { a: 'start', s: 11, c: INK, w: 600 }));
  k.push(sv('path', { d: `M${zx} ${zy + 80} L${zx} ${zy} L${zx + 120} ${zy} L${zx + 120} ${zy + 30} L${zx + 170} ${zy + 30} L${zx + 170} ${zy + 80} Z`, fill: '#4a5566', stroke: INK, 'stroke-width': 0.8 }));
  k.push(sv('path', { d: `M${zx - 9} ${zy + 80} L${zx - 9} ${zy - 3} Q${zx - 9} ${zy - 12} ${zx} ${zy - 12} L${zx + 120} ${zy - 12} Q${zx + 132} ${zy - 12} ${zx + 132} ${zy} L${zx + 132} ${zy + 26} L${zx + 170} ${zy + 27} L${zx + 170} ${zy + 30} L${zx + 120} ${zy + 30} L${zx + 120} ${zy} L${zx} ${zy} L${zx} ${zy + 80} Z`, fill: M[6], 'fill-opacity': 0.9 }));
  k.push(T(zx + 60, zy - 18, 'edge: thick', { s: 10, c: INK, h: 1 }), T(zx + 150, zy + 50, 'recess: thin', { s: 10, c: INK, h: 1 }));
  k.push(T(zx, zy + 104, `average ${fmt(st.th, st.th < 2 ? 2 : 0)} µm in ${fmin(c.tmin)}`, { a: 'start', s: 10.5, c: AMBER, w: 600 }), T(zx, zy + 120, `${fmt(c.rate, 2)} µm/min · ${fmt(st.eff, 0)}% efficient`, { a: 'start', s: 10 }));
  k.push(ii(196, 66, 'plrect'), ii(ax + 34, ty + 98, 'planode'), ii(px + pw + 20, py + 70, 'plcathode'), ii(52, ty + 24, 'plbath'), ii(126, ty + 52, 'plions'), nb ? ii(px + pw + 40, ty + 14, 'plh2') : null, ii(zx + 104, zy - 22, 'pledge'), ii(zx + 146, zy + 68, 'plrecess'));
  return mk(600, 272, 'Electroplating tank with anode, part and deposit', k);
}

// =====================================================================
// ANODISING (aluminium)
// =====================================================================
// process: name, µm per (A/dm² · min), voltage, build-up share, hardness, colour/dye, standard
const APROC = {
  t1: ['Type I chromic acid', 0.2, '40 V (voltage held)', 0.33, 'soft, ~ 250 HV', 'grey, dyes poorly', 'MIL-A-8625 Type I; tartaric–sulphuric (TSA) replaces it'],
  t2: ['Type II sulphuric acid', 0.31, '15–21 V', 0.33, '200–350 HV', 'clear or dyed any colour', 'MIL-A-8625 Type II, ISO 7599'],
  t3: ['Type III hard anodise', 0.25, '25–60 V, rising', 0.5, '400–600 HV', 'grey to bronze; dyes dark only', 'MIL-A-8625 Type III, ISO 10074'],
  paa: ['Phosphoric acid (bonding pre-treatment)', 0, '10–15 V (voltage held), 20–25 min', 0.5, 'thin, porous', 'not dyed or sealed', 'ASTM D3933, BAC 5555'],
};
// alloy: name, growth factor, note
const ALLOYS = {
  a6: ['6061 / 6082', 1, 'Anodises evenly and clear: the best choice for cosmetic and hard anodise.'],
  a5: ['5083 / 5754', 0.95, 'Good: slightly yellow tint; hard anodise works well.'],
  a7: ['7075', 0.95, 'Good, a little darker; hard anodise lowers fatigue strength a lot: check the stress.'],
  a2: ['2024 (high copper)', 0.8, 'Copper makes the film soft and patchy and the part may burn: keep hard coats thin and use a 2xxx process.'],
  cast: ['Cast Al-Si (A356, LM25)', 0.7, 'Silicon stays in the film: grey, blotchy, thinner coat. Fine for protection, poor for looks.'],
  die: ['High-silicon die-casting (ADC12, LM24)', 0.55, 'Not recommended: dark, uneven and porous; paint or powder-coat instead.'],
};
const APRE = {
  cos: { name: 'Dyed housing for looks', proc: 't2', th: 15, J: 1.5, A: 5 },
  wear: { name: 'Wear surface', proc: 't3', th: 50, J: 3, A: 3 },
  fat: { name: 'Fatigue-critical aircraft part', proc: 't1', th: 3, J: 0.4, A: 5 },
  bond: { name: 'Before structural bonding', proc: 'paa', th: 0.4, J: 0.5, A: 2 },
  ins: { name: 'Electrically insulated heatsink', proc: 't3', th: 25, J: 2.5, A: 4 },
};
function anodCalc(s) {
  const P = APROC[s.proc] || APROC.t2, A = ALLOYS[s.alloy] || ALLOYS.a6, paa = s.proc === 'paa';
  const tmin = paa ? 22 : s.th / (P[1] * s.J * A[1]), build = s.th * P[3], pen = s.th - build;
  return { P, A, tmin, build, pen, dShaft: 2 * build, dBore: -2 * build, dPitch: 4 * build, Vbd: (s.proc === 't3' ? 25 : 20) * s.th, Ah: s.J * s.A * tmin / 60, I: s.J * s.A };
}
function anodCard() {
  const st = state('mech.anod', Object.assign({ preset: 'cos', alloy: 'a6' }, APRE.cos));
  const I = { proc: sel(st.proc, Object.entries(APROC).map(([k, v]) => [k, v[0]])), th: num(st.th, { min: 0.1, max: 150 }), J: num(st.J, { min: 0.05 }), A: num(st.A, { min: 0.001 }), alloy: sel(st.alloy, Object.entries(ALLOYS).map(([k, v]) => [k, v[0]])) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = anodCalc(st), paa = st.proc === 'paa';
    ctl.replaceChildren(controls(field('Process', I.proc), field('Coating thickness (µm)', I.th), paa ? null : field('Current density (A/dm²)', I.J), field('Area (dm²)', I.A), field('Alloy', I.alloy)));
    out.replaceChildren(tiles(tile('Time', fmin(c.tmin), '', paa ? 'voltage held' : c.P[2]), tile('Grows out', fmt(c.build, 1), 'µm', `and ${fmt(c.pen, 1)} µm into the metal`), tile('Shaft Ø grows', `+${fmt(c.dShaft, 1)}`, 'µm', `bore Ø −${fmt(-c.dBore, 1)} µm`),
      tile('Thread pitch Ø', `+${fmt(c.dPitch, 0)}`, 'µm', '4 × build-up: mask or allow'), tile('Breakdown', fmt(c.Vbd, 0), 'V', 'roughly, sealed film'), paa ? null : tile('Current', fmt(c.I, 1), 'A', `${fmt(c.Ah, 1)} A·h`), tile('Hardness', c.P[4].replace(' HV', ''), c.P[4].includes('HV') ? 'HV' : '', c.P[5])),
      note(`${c.A[0]}: ${c.A[2]}`),
      st.proc === 't3' && st.th > 60 ? verdict('Over about 60 µm hard coats get rough and soft on top and crack at sharp edges: radius edges to at least 0.5 mm and grind or hone after if the fit matters.', 'warn') : null,
      st.proc === 't1' ? note('Chromic acid is restricted (hexavalent chromium): tartaric–sulphuric (TSA) or thin sulphuric films are the usual replacements. Chosen for aircraft because it cuts fatigue strength least and penetrates joints harmlessly.') : null,
      paa ? note('Leave unsealed and prime or bond within the time on the process sheet: the open pores give the adhesive and primer their grip.') : note('Seal after anodising (hot water, nickel acetate or mid-temperature) for corrosion resistance; leave unsealed for bonding, painting or maximum wear resistance.'),
      note('The film is an electrical insulator: mask earth points, threads and bearing seats, or machine the coat off after.'));
    fig.replaceChildren(anodSvg(st, c));
  }
  bind('mech.anod', st, I, render); render();
  return card('Anodising aluminium', 'Types I, II and III: time, build-up and size change', presetRow('mech.anod', st, I, APRE, render, 'Purpose (sets the process; the alloy is chosen below)'), ctl, fig, out,
    note('Here the part is the anode (+): oxygen from the acid turns the surface into aluminium oxide, so the film grows into the metal as well as out. Sulphuric "720 rule": time (min) = thickness (mil) × 720 ÷ current density (A/ft²), about 0.3 µm per A/dm² per minute. Hard anodise runs cold (0–5 °C) at higher current density.'));
}
function anodSvg(st, c) {
  const k = [title(16, 18, `${c.P[0]}: ${fmt(st.th, st.th < 2 ? 1 : 0)} µm`)], ty = 76, tb = 264, cx = 150, paa = st.proc === 'paa';
  k.push(sv('rect', { x: 26, y: ty - 8, width: 248, height: tb - ty + 8, rx: 6, fill: '#1c222b', stroke: STEEL, 'stroke-width': 2 }), sv('rect', { x: 29, y: ty, width: 242, height: tb - ty - 3, fill: '#6b6a3a', 'fill-opacity': 0.35 }));
  k.push(sv('rect', { x: 110, y: 22, width: 80, height: 30, rx: 5, fill: '#2a3340', stroke: STEEL }), T(150, 36, 'rectifier', { s: 10.5, c: INK }), T(150, 48, c.P[2].split(' (')[0].split(',')[0], { s: 9.5, c: AMBER }));
  const wP = `M150 52 L150 ${ty + 14}`, wL = `M110 37 L50 37 L50 ${ty + 16}`, wR = `M190 37 L250 37 L250 ${ty + 16}`;
  k.push(sv('path', { d: wP, fill: 'none', stroke: RED, 'stroke-width': 2.2 }), sv('path', { d: wL, fill: 'none', stroke: '#8fa3bf', 'stroke-width': 2 }), sv('path', { d: wR, fill: 'none', stroke: '#8fa3bf', 'stroke-width': 2 }));
  k.push(...MO.dash('M150 ' + (ty + 14) + ' L150 52', { speed: 26, w: 1.1, op: 0.7, da: '3 15' }), ...MO.dash(`M110 37 L50 37 L50 ${ty + 16}`, { speed: 26, w: 1.1, op: 0.7, da: '3 15' }), ...MO.dash(`M190 37 L250 37 L250 ${ty + 16}`, { speed: 26, w: 1.1, op: 0.7, da: '3 15' }));
  // cathodes either side, the part in the middle as the anode, its oxide skin
  for (const x of [42, 242]) k.push(sv('rect', { x, y: ty + 16, width: 16, height: 140, rx: 2, fill: '#6b7280', stroke: STEEL }));
  const ow = MO.lim(st.th / 8, 1.5, 7);
  k.push(sv('rect', { x: cx - 22 - ow, y: ty + 14 - ow, width: 44 + 2 * ow, height: 130 + 2 * ow, rx: 4, fill: '#cfc6a8', 'fill-opacity': 0.85 }), sv('rect', { x: cx - 22, y: ty + 14, width: 44, height: 130, rx: 3, fill: '#b9c3cf', stroke: INK, 'stroke-width': 0.8 }));
  k.push(T(cx, tb + 16, 'aluminium part = anode (+)', { s: 10.5, c: RED }), T(50, tb + 16, 'cathode (−)', { s: 10, c: '#9fb4cf' }), T(250, tb + 16, 'cathode (−)', { s: 10, c: '#9fb4cf' }));
  // oxygen-bearing ions to the part, hydrogen off the cathodes
  for (const [j, y] of [ty + 40, ty + 80, ty + 120].entries()) { k.push(...MO.dots(`M60 ${y} L${cx - 24 - ow} ${y}`, { n: 2, dur: 2.6, r: 2.2, c: '#ffd27a', off: j * 0.5 }), ...MO.dots(`M240 ${y + 14} L${cx + 24 + ow} ${y + 14}`, { n: 2, dur: 2.6, r: 2.2, c: '#ffd27a', off: j * 0.5 + 0.3 })); }
  for (let j = 0; j < 4; j++) for (const x of [61, 238]) k.push(...MO.dots(`M${x + (j % 2) * 3} ${ty + 150 - j * 30} L${x + 2} ${ty + 4}`, { n: 1, dur: 2.2, r: 2, c: '#e6f2ff', op: 0.7, off: j * 0.5 + (x > 100 ? 0.25 : 0) }));
  k.push(T(cx, ty + 168, 'O²⁻ → part · H₂ at cathodes', { s: 10, c: INK, h: 1 }));
  k.push(T(36, tb - 8, st.proc === 't1' ? 'chromic acid' : paa ? 'phosphoric acid' : st.proc === 't3' ? 'sulphuric acid, 0–5 °C' : 'sulphuric acid, 18–22 °C', { a: 'start', s: 9.5, c: INK, h: 1 }));
  // magnified section: cells with pores, barrier layer, original surface
  const zx = 318, zw = 260, s0 = 158, sc = 70 / Math.max(st.th, 1), bu = Math.max(6, c.build * Math.min(sc, 3)), pe = Math.max(6, c.pen * Math.min(sc, 3)), top = s0 - bu, bot = s0 + pe;
  k.push(T(zx, 72, 'Section through the film (magnified)', { a: 'start', s: 11, c: INK, w: 600 }));
  k.push(sv('rect', { x: zx, y: bot, width: zw, height: 264 - bot, fill: '#b9c3cf' }), sv('rect', { x: zx, y: top, width: zw, height: bot - top, fill: '#cfc6a8' }));
  const nc = 9, cw = zw / nc;
  for (let i = 0; i < nc; i++) { const x = zx + i * cw; k.push(ln(x, top, x, bot - 3, { c: '#9b9276', w: 0.8 }), sv('rect', { x: x + cw / 2 - 2, y: top, width: 4, height: bot - top - 5, fill: st.proc === 't2' ? '#3b6fb6' : '#5d5a4c', 'fill-opacity': st.proc === 't2' ? 0.6 : 0.8 }));
    if (i % 2 === 0) k.push(...MO.dots(`M${x + cw / 2} ${top + 2} L${x + cw / 2} ${bot - 6}`, { n: 1, dur: 2.4, r: 1.6, c: '#ffd27a', op: 0.95, fade: '0;1;1;0', off: i * 0.3 })); }
  k.push(sv('rect', { x: zx, y: bot - 4, width: zw, height: 4, fill: '#8a826a' }), ln(zx - 6, s0, zx + zw + 6, s0, { c: RED, d: '5 4', w: 1.2 }));
  k.push(T(zx + zw, s0 - 4, 'original surface', { a: 'end', s: 10, c: RED, h: 1 }), T(zx + 4, 256, 'aluminium', { a: 'start', s: 10, c: '#1c222b', w: 600 }));
  k.push(T(zx + zw - 4, top - 6, `build-up ${fmt(c.build, 1)} µm`, { a: 'end', s: 10, c: INK }), T(zx + zw - 4, bot + 14, `penetration ${fmt(c.pen, 1)} µm`, { a: 'end', s: 10, c: '#1c222b', w: 600 }));
  k.push(ii(196, 64, 'alrect'), ii(cx + 40, ty + 30, 'alpart'), ii(226, ty + 26, 'alcath'), ii(zx + cw / 2, top - 14, 'alpore'), ii(zx + cw * 2.5, bot + 12, 'albarrier'), ii(zx + zw + 11, s0, 'albuild'));
  return mk(600, 284, 'Anodising tank and section through the oxide film', k);
}

// =====================================================================
// CATHODIC PROTECTION (sacrificial anodes)
// =====================================================================
// environment: name, mean current density for bare steel (mA/m²), resistivity (Ω·m)
const ENVS = { sea: ['Seawater', 80, 0.3], brack: ['Brackish water (estuary)', 60, 2], fresh: ['Fresh water', 30, 50], wet: ['Wet soil or clay', 20, 30], dry: ['Dry sandy soil', 10, 200] };
// anode: name, capacity A·h/kg, utilisation, closed-circuit potential V (Ag/AgCl), density kg/m³, where it works
const ANODES = {
  zn: ['Zinc', 780, 0.9, -1.03, 7140, ['sea', 'brack', 'wet']],
  al: ['Aluminium–zinc–indium', 2000, 0.9, -1.05, 2700, ['sea', 'brack']],
  mg: ['Magnesium', 1230, 0.85, -1.5, 1770, ['fresh', 'wet', 'dry']],
};
// structure: name, protection potential, over-protection limit, free corrosion potential (V, Ag/AgCl)
const STRUCTS = { steel: ['Carbon steel', -0.8, -1.1, -0.65], hss: ['High-strength steel (yield over 700 MPa)', -0.8, -0.95, -0.65], alu: ['Aluminium alloy (boat hull)', -0.9, -1.2, -0.75] };
const CPRE = {
  hull: { name: 'Painted steel boat hull, seawater', env: 'sea', A: 40, fc: 10, life: 1, L: 250, d: 70 },
  pile: { name: 'Bare harbour sheet piling', env: 'sea', A: 500, fc: 100, life: 20, L: 1500, d: 200 },
  jacket: { name: 'Offshore jacket', env: 'sea', A: 5000, fc: 100, life: 25, L: 2500, d: 250 },
  pipe: { name: 'Buried coated pipeline', env: 'wet', A: 2000, fc: 5, life: 30, L: 1000, d: 100 },
  tank: { name: 'Water heater tank (glass-lined)', env: 'fresh', A: 1.5, fc: 10, life: 8, L: 800, d: 22 },
  lake: { name: 'Outdrive leg in a lake', env: 'fresh', A: 1, fc: 50, life: 2, L: 150, d: 40 },
};
function cpCalc(s) {
  const E = ENVS[s.env] || ENVS.sea, An = ANODES[s.an] || ANODES.zn, S = STRUCTS[s.str] || STRUCTS.steel;
  const i = E[1] * (s.str === 'alu' ? 0.5 : 1), I = s.A * i / 1000 * s.fc / 100; // A, mean demand
  const M = I * s.life * 8760 / (An[2] * An[1]); // kg (DNV-RP-B401 form)
  const L = s.L / 1000, r = s.d / 2000, mEach = Math.PI * r * r * L * An[4];
  const R = E[2] / (2 * Math.PI * L) * (Math.log(4 * L / r) - 1); // Dwight, slender anode
  const dV = S[1] - An[3], Ia = dV > 0 ? dV / R : 0;
  const nMass = Math.ceil(M / mEach), nCur = Ia > 0 ? Math.ceil(1.5 * I / Ia) : Infinity, n = Math.max(1, nMass, nCur);
  return { E, An, S, i, I, M, mEach, R, dV, Ia, nMass, nCur, n, over: An[3] < S[2], fits: An[5].includes(s.env) };
}
function cpCard() {
  const st = state('mech.cp', Object.assign({ preset: 'hull', an: 'zn', str: 'steel' }, CPRE.hull));
  const I = { env: sel(st.env, Object.entries(ENVS).map(([k, v]) => [k, v[0]])), A: num(st.A, { min: 0.01 }), fc: num(st.fc, { min: 0.1, max: 100 }), life: num(st.life, { min: 0.1 }), L: num(st.L, { min: 10 }), d: num(st.d, { min: 5 }),
    an: sel(st.an, Object.entries(ANODES).map(([k, v]) => [k, v[0]])), str: sel(st.str, Object.entries(STRUCTS).map(([k, v]) => [k, v[0]])) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = cpCalc(st);
    ctl.replaceChildren(controls(field('Surroundings', I.env), field('Structure', I.str), field('Wetted area (m²)', I.A), field('Bare share (%)', I.fc, '100 bare; coating damage, life average'), field('Design life (years)', I.life), field('Anode metal', I.an), field('Anode length (mm)', I.L), field('Anode diameter (mm)', I.d, 'or equivalent')));
    out.replaceChildren(tiles(tile('Current needed', c.I >= 1 ? fmt(c.I, 2) : fmt(c.I * 1000, 0), c.I >= 1 ? 'A' : 'mA', `${fmt(c.i, 0)} mA/m² on ${fmt(st.A * st.fc / 100, 1)} m² bare`), tile('Anode metal for the life', fmt(c.M, c.M < 10 ? 2 : 0), 'kg', `${fmt(c.An[1], 0)} A·h/kg, ${fmt(c.An[2] * 100, 0)}% used`),
      tile('Each anode', fmt(c.mEach, c.mEach < 10 ? 2 : 1), 'kg', `gives ${c.Ia >= 1 ? fmt(c.Ia, 2) + ' A' : fmt(c.Ia * 1000, 0) + ' mA'}`), tile('Driving voltage', fmt(c.dV, 2), 'V', `${fmt(c.An[3], 2)} V to ${fmt(c.S[1], 2)} V`), tile('Anodes', Number.isFinite(c.n) ? String(c.n) : '—', '', `${c.nMass} for mass, ${Number.isFinite(c.nCur) ? c.nCur : '∞'} for current`)),
      !c.fits ? verdict(st.an === 'mg' ? 'Magnesium in seawater or brackish water wastes away in months and drives the potential too far: use zinc or aluminium anodes.' : `${c.An[0]} anodes passivate or cannot push enough current in ${c.E[0].toLowerCase()} (resistivity ${fmt(c.E[2], 1)} Ω·m): use magnesium.`, 'bad')
        : c.over ? verdict(`Over-protection risk: the anode sits at ${fmt(c.An[3], 2)} V, beyond the ${fmt(c.S[2], 2)} V limit for ${c.S[0].toLowerCase()}. ${st.str === 'hss' ? 'Hydrogen made at the steel can crack it: use low-voltage anodes or a diode.' : st.str === 'alu' ? 'Aluminium corrodes in the alkali made at its surface below about −1.2 V.' : 'Coatings blister and lift off below about −1.1 V.'}`, 'warn')
        : verdict(`${c.An[0]} anodes suit ${c.E[0].toLowerCase()}: about ${c.n} of this size hold the structure near ${fmt(c.S[1], 2)} V for ${fmt(st.life, 0)} years.`, 'good'),
      note('Check by measuring: the structure should read more negative than the protection potential with a reference electrode close to it (silver/silver chloride in water, copper/copper sulphate in soil, where the same level reads about −0.85 V). Never paint the anodes; keep the bond to the structure clean and tight.'));
    fig.replaceChildren(cpSvg(st, c));
  }
  bind('mech.cp', st, I, render); render();
  return card('Cathodic protection', 'sacrificial anodes: current, mass, number and potentials', presetRow('mech.cp', st, I, CPRE, render, 'Structure (sets area, life and surroundings; anode metal and structure material below)'), ctl, fig, out,
    note('A more active metal joined to the structure corrodes in its place: its electrons flow through the bond and make the structure the cathode of the cell. Mass = I × years × 8760 ÷ (utilisation × capacity), after DNV-RP-B401. Anode output = driving voltage ÷ resistance, R = ρ ÷ (2πL) × (ln(4L/r) − 1) for a slender anode; the start-up demand is taken as 1.5 × the mean. Big systems use impressed current from a rectifier and inert anodes instead.'));
}
function cpSvg(st, c) {
  const k = [title(16, 18, `${c.An[0]} anodes protecting ${c.S[0].toLowerCase().split(' (')[0]} in ${c.E[0].toLowerCase().split(' (')[0]}`)], wy = 70, wb = 250, soil = /soil/.test(c.E[0]);
  k.push(sv('rect', { x: 14, y: wy, width: 370, height: wb - wy, fill: soil ? '#5a4632' : '#1d4a73', 'fill-opacity': soil ? 0.65 : 0.55 }), ln(14, wy, 384, wy, { c: soil ? '#8a6d4c' : '#6cb4ff', w: 1.5 }));
  if (!soil) k.push(...MO.dash(`M16 ${wy + 1} L382 ${wy + 1}`, { speed: 10, w: 1.2, op: 0.4, c: '#cfe3ff', da: '8 10' }));
  // structure (cathode): a steel pile or plate
  const sx = 290, colS = st.str === 'alu' ? '#b9c3cf' : '#7d8794';
  k.push(sv('rect', { x: sx, y: 36, width: 26, height: wb - 30, fill: colS, stroke: INK, 'stroke-width': 0.8 }), T(sx + 13, 30, 'structure (cathode)', { s: 10.5, c: INK }));
  // anode on a stand-off, bonded to the structure above the water line
  const ax = 110, ay = 150, aw = Math.max(46, Math.min(120, st.L / 20)), ah = Math.max(12, Math.min(30, st.d / 6)), col = { zn: '#c7ccd3', al: '#d8dde6', mg: '#e3e6ea' }[st.an] || '#ccc';
  const anode = sv('rect', { x: ax, y: ay, width: aw, height: ah, rx: 3, fill: col, stroke: STEEL });
  MO.anim(anode, 'height', [ah, ah * 0.6, ah], 8, { mode: 'linear' }); MO.anim(anode, 'y', [ay, ay + ah * 0.2, ay], 8, { mode: 'linear' });
  k.push(anode, T(ax + aw / 2, ay + ah + 16, `${c.An[0].split('–')[0].toLowerCase()} anode (wastes away)`, { s: 10.5, c: INK, h: 1 }));
  const bond = `M${ax + aw / 2} ${ay} L${ax + aw / 2} 48 L${sx} 48`;
  k.push(sv('path', { d: bond, fill: 'none', stroke: '#c58a4a', 'stroke-width': 2.4 }), ...MO.dash(bond, { speed: 26, w: 1.1, op: 0.75, da: '3 15' }), T((ax + aw / 2 + sx) / 2, 42, 'bond: e⁻ → structure', { s: 10, c: INK, h: 1 }));
  // current through the water: ions from the anode to the structure, metal ions leaving the anode
  for (const [j, dy] of [-50, -15, 20, 60].entries()) k.push(...MO.dots(`M${ax + aw + 4} ${ay + ah / 2} Q${(ax + aw + sx) / 2} ${ay + ah / 2 + dy} ${sx - 3} ${ay + ah / 2 + dy * 1.4}`, { n: 2, dur: 2.8, r: 2.2, c: '#ffd27a', op: 0.9, off: j * 0.6 }));
  for (let j = 0; j < 4; j++) k.push(...MO.dots(`M${ax + 8 + j * (aw - 16) / 3} ${ay + ah} l${-6 + j * 4} 26`, { n: 1, dur: 1.8, r: 1.8, c: col, op: 0.8, fade: '1;1;0', off: j * 0.4 }));
  k.push(T(200, wb - 12, `current ${c.I >= 1 ? fmt(c.I, 2) + ' A' : fmt(c.I * 1000, 0) + ' mA'} through the ${soil ? 'soil' : 'water'}`, { s: 10.5, c: '#ffd27a', h: 1 }));
  // potential scale (Ag/AgCl)
  const px = 430, Y = v => 64 + (-0.4 - v) / 1.3 * 180, zone = (a, b, colr) => sv('rect', { x: px, y: Y(a), width: 16, height: Y(b) - Y(a), fill: colr, 'fill-opacity': 0.55 });
  k.push(T(px - 6, 50, 'Potential, V (Ag/AgCl)', { a: 'start', s: 10.5, c: INK, w: 600 }), zone(-0.4, c.S[1], RED), zone(c.S[1], c.S[2], GREEN), zone(c.S[2], -1.7, AMBER));
  for (const v of [-0.4, -0.8, -1.2, -1.6]) k.push(ln(px - 4, Y(v), px, Y(v), { c: DIM }), T(px - 6, Y(v) + 4, fmt(v, 1), { a: 'end', s: 9.5 }));
  // labels kept at least 13 px apart so close potentials (anode and limit) never overprint
  const mks = [[c.S[3], `${c.S[0].split(' (')[0].toLowerCase()} bare ${fmt(c.S[3], 2)}`, INK], [c.S[1], `protected ${fmt(c.S[1], 2)}`, GREEN], [c.S[2], `limit ${fmt(c.S[2], 2)}`, AMBER], [c.An[3], `anode ${fmt(c.An[3], 2)}`, BLUE]].sort((a, b) => b[0] - a[0]);
  let ly = -Infinity;
  for (const [v, t, colr] of mks) { const yy = Math.max(Y(v), ly + 13); ly = yy; k.push(ln(px + 16, Y(v), px + 22, Y(v), { c: colr, w: 2 }), ln(px + 22, Y(v), px + 27, yy, { c: colr, w: 1 }), T(px + 30, yy + 4, t, { a: 'start', s: 10, c: colr })); }
  k.push(T(px + 8, Y(-0.55) + 4, 'corrodes', { s: 9.5, c: INK }), T(px + 8, 262, 'over-protected below', { s: 9.5, c: INK }));
  k.push(ii(ax + aw + 12, ay - 10, 'cpanode'), ii(sx + 40, 120, 'cpstruct'), ii(ax + aw / 2 + 14, 70, 'cpbond'), ii(px + 160, 50, 'cpref'), ii(px + 8, Y(-1.45), 'cpover'));
  return mk(600, 272, 'Sacrificial anode cathodic protection and potential scale', k);
}

// =====================================================================
// GALVANIC COUPLES AND A FINISH TO BRIDGE THEM
// =====================================================================
// anodic index (V), MIL-STD-889 style grouping; finishes marked
const GALV = [
  ['Gold, plated or solid', 0, 1], ['Carbon fibre (CFRP), graphite', 0, 0], ['Silver, plated or solid', 0.15, 1], ['Nickel, plated or electroless; titanium; Monel', 0.3, 1],
  ['Copper; low brasses and bronzes', 0.35, 1], ['Brass and bronze', 0.4, 0], ['Stainless steel 304/316 (passive)', 0.5, 0], ['Chromium plate; 12% Cr stainless (410, 17-4)', 0.6, 1],
  ['Tin plate; tin–lead solder', 0.65, 1], ['Lead', 0.7, 0], ['Aluminium 2000 series (2024)', 0.75, 0], ['Carbon and low-alloy steel; cast iron', 0.85, 0],
  ['Aluminium 5000, 6000, 7000 series; cast Al-Si', 0.9, 0], ['Cadmium plate; cast aluminium (non-silicon)', 0.95, 1], ['Zinc–nickel plate (approx.)', 1.05, 1], ['Hot-dip galvanised steel', 1.2, 1],
  ['Zinc plate; zinc die-casting', 1.25, 1], ['Magnesium alloys', 1.75, 0],
];
const GENV = [['0.15', 'Harsh: outdoors, salt spray, marine'], ['0.25', 'Normal: indoors without humidity control, sheltered'], ['0.5', 'Controlled: dry, temperature and humidity controlled']];
const GPRE = {
  ss: { name: 'Stainless screws in an aluminium panel', a: 6, b: 12, ra: 0.05 },
  cf: { name: 'Carbon fibre bolted to aluminium', a: 1, b: 12, ra: 3 },
  cu: { name: 'Copper pipe into a galvanised tank', a: 4, b: 15, ra: 0.5 },
  zn: { name: 'Zinc-plated bolt in a stainless bracket', a: 16, b: 6, ra: 0.1 },
  br: { name: 'Brass fitting on a steel pipe', a: 5, b: 11, ra: 0.3 },
};
function galvCalc(s) {
  const A = GALV[s.a] || GALV[0], B = GALV[s.b] || GALV[0], lim = +s.env, d = Math.abs(A[1] - B[1]), aIsAnode = A[1] >= B[1];
  const an = aIsAnode ? A : B, ca = aIsAnode ? B : A, ratio = aIsAnode ? 1 / s.ra : s.ra; // cathode area ÷ anode area
  const fin = GALV.filter(g => g[2]), bridge = fin.filter(g => Math.abs(g[1] - A[1]) <= lim && Math.abs(g[1] - B[1]) <= lim).map(g => g[0]);
  const forB = fin.filter(g => Math.abs(g[1] - A[1]) <= lim && g !== A).map(g => g[0]), forA = fin.filter(g => Math.abs(g[1] - B[1]) <= lim && g !== B).map(g => g[0]);
  return { A, B, lim, d, an, ca, ratio, ok: d <= lim, bridge, forA, forB };
}
// the whole series as bars, with the chosen pair picked out and the allowed band around the anode
function galvSeriesSvg(st, c) {
  const n = GALV.length, H = 18 * n + 40, k = [title(16, 18, 'The galvanic series (anodic index)')], X = v => 300 + v / 1.8 * 250;
  k.push(T(16, 36, 'noble (cathodic) ↑', { a: 'start', s: 10 }), T(16, H - 6, 'active (anodic) ↓', { a: 'start', s: 10 }));
  const lo = c.an[1] - c.lim; k.push(sv('rect', { x: X(Math.max(0, lo)), y: 26, width: X(c.an[1]) - X(Math.max(0, lo)), height: 18 * n + 2, fill: GREEN, 'fill-opacity': 0.08 }));
  GALV.forEach((g, i) => { const y = 42 + i * 18, on = i === st.a || i === st.b;
    k.push(sv('rect', { x: 300, y: y - 10, width: Math.max(2, X(g[1]) - 300), height: 12, rx: 2, fill: on ? (g === c.an ? RED : BLUE) : '#3a3f47' }),
      T(292, y, g[0].length > 44 ? g[0].slice(0, 42) + '…' : g[0], { a: 'end', s: 10, c: on ? INK : '#9aa4b2', w: on ? 700 : null }), T(X(g[1]) + 6, y, fmt(g[1], 2), { a: 'start', s: 9.5 })); });
  return mk(600, H, 'Galvanic series with the chosen pair', k);
}
function galvCard() {
  const st = state('mech.galvp', Object.assign({ preset: 'ss', env: '0.25' }, GPRE.ss));
  const opts = GALV.map((g, i) => [i, `${g[0]} (${fmt(g[1], 2)} V)`]);
  const I = { a: sel(st.a, opts), b: sel(st.b, opts), ra: num(st.ra, { min: 0.001 }), env: sel(st.env, GENV) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ser = figBox();
  function render() {
    st.a = +st.a; st.b = +st.b; const c = galvCalc(st), nm = g => g[0].split(/[;(,]/)[0].trim();
    ctl.replaceChildren(controls(field('Metal or finish A', I.a), field('Metal or finish B', I.b), field('Wetted area A ÷ B', I.ra, 'a screw in a sheet is about 0.05'), field('Environment', I.env)));
    out.replaceChildren(tiles(tile('Difference', fmt(c.d, 2), 'V', `limit ${fmt(c.lim, 2)} V`), tile('Corrodes', c.d === 0 ? 'neither' : nm(c.an), '', 'the more active one'), tile('Cathode ÷ anode area', fmt(c.ratio, c.ratio < 1 ? 2 : 1), '', c.ratio > 10 ? 'small anode: fast attack' : c.ratio < 1 ? 'large anode: spread thin' : 'similar areas')),
      c.ok ? verdict(`Compatible for this environment (${fmt(c.d, 2)} V ≤ ${fmt(c.lim, 2)} V).`, 'good') : verdict(`Not compatible: ${fmt(c.d, 2)} V apart. ${nm(c.an)} will corrode${c.ratio > 3 ? ', quickly because the cathode is much larger' : ''}.`, c.ratio > 3 ? 'bad' : 'warn'),
      !c.ok ? note(c.bridge.length ? `A finish within ${fmt(c.lim, 2)} V of both: ${c.bridge.join('; ')}.` : `No single finish is within ${fmt(c.lim, 2)} V of both. Plate B to match A with: ${c.forB.join('; ') || 'none'}. Or plate A to match B with: ${c.forA.join('; ') || 'none'}. Otherwise insulate the joint (sleeves, washers, sealant, primer) and keep water out.`) : null,
      note('Make the fastener the noble (cathodic) part and the big sheet the anode, never the reverse. Paint or seal the cathode too: painting only the anode concentrates the attack at its scratches.'));
    fig.replaceChildren(galvSvg(st, c)); ser.replaceChildren(galvSeriesSvg(st, c));
  }
  bind('mech.galvp', st, I, render); render();
  return card('Galvanic corrosion and finish choice', 'dissimilar metals, area ratio and a coating that bridges them', presetRow('mech.galvp', st, I, GPRE, render, 'Joint (sets both metals and the area ratio; the environment is chosen below)'), ctl, fig, out, ser,
    note('The green band shows the metals within the allowed difference of the anode. Carbon fibre behaves like a noble metal: against aluminium or steel add a glass ply or barrier film, and wet-install the fasteners. Anodic index in volts, MIL-STD-889 style grouping, for seawater-type electrolytes. Allowed difference: 0.15 V harsh, 0.25 V normal, 0.50 V controlled. The anode loses metal at a rate set by the current the cathode can draw, so a large cathode on a small anode is the worst case.'));
}
function galvSvg(st, c) {
  const k = [title(16, 18, `Wet joint: ${c.d === 0 ? 'same potential' : `${c.an[0].split(/[;(,]/)[0].trim()} is the anode`}`)], y = 130, x0 = 40, x1 = 560;
  const fa = MO.lim(1 / (1 + c.ratio), 0.12, 0.88), xm = x0 + (x1 - x0) * fa, aCol = '#9aa6b5', cCol = '#d9c27a';
  k.push(sv('rect', { x: x0, y, width: xm - x0, height: 40, fill: aCol, stroke: INK, 'stroke-width': 0.8 }), sv('rect', { x: xm, y, width: x1 - xm, height: 40, fill: cCol, stroke: INK, 'stroke-width': 0.8 }));
  // the electrolyte droplet across the joint
  k.push(sv('path', { d: `M${x0 + 10} ${y} Q${x0 + 20} ${y - 66} ${(x0 + x1) / 2} ${y - 70} Q${x1 - 20} ${y - 66} ${x1 - 10} ${y} Z`, fill: '#6cb4ff', 'fill-opacity': 0.22, stroke: '#6cb4ff', 'stroke-opacity': 0.6 }));
  // metal ions leaving the anode; oxygen taken up at the cathode; electrons through the metal
  const nI = Math.round(MO.lim(2 + Math.log10(Math.max(c.ratio, 0.1)) * 2, 1, 6));
  for (let j = 0; j < nI; j++) { const x = x0 + 18 + j * (xm - x0 - 30) / Math.max(1, nI - 1); k.push(...MO.dots(`M${x} ${y - 2} L${x + 8} ${y - 46}`, { n: 1, dur: 1.6, r: 2.2, c: '#ffb199', op: 0.95, fade: '1;1;0', off: j * 0.3 })); }
  for (let j = 0; j < 4; j++) { const x = xm + 20 + j * (x1 - xm - 40) / 3; k.push(...MO.dots(`M${x} ${y - 46} L${x - 4} ${y - 2}`, { n: 1, dur: 1.8, r: 2, c: '#cfe3ff', op: 0.9, fade: '0;1;1', off: j * 0.4 })); }
  k.push(...MO.dash(`M${x0 + 20} ${y + 30} L${x1 - 20} ${y + 30}`, { speed: 30, w: 1.2, op: 0.7, c: '#1c222b', da: '3 15' }));
  k.push(T((x0 + xm) / 2, y + 24, xm - x0 > 170 ? 'anode: metal dissolves' : 'anode', { s: 10.5, c: '#1c222b', w: 600 }), T((xm + x1) / 2, y + 24, x1 - xm > 170 ? 'cathode: O₂ + H₂O → OH⁻' : 'cathode', { s: 10.5, c: '#1c222b', w: 600 }));
  k.push(T((x0 + x1) / 2, y + 58, `electrons flow through the metal: anode → cathode · ${fmt(c.d, 2)} V`, { s: 10.5, c: INK }));
  k.push(T((x0 + x1) / 2, y - 52, 'water, salt or condensation', { s: 10, c: '#9cc6ff', h: 1 }));
  k.push(ii(x0 + 12, y + 54, 'gvanode'), ii(x1 - 12, y + 54, 'gvcathode'), ii((x0 + x1) / 2 + 92, y - 56, 'gvdrop'), ii(xm, y - 12, 'gvarea'));
  return mk(600, 206, 'Galvanic cell at a wet joint between two metals', k);
}

// =====================================================================
// PLATING ON THREADS
// =====================================================================
const THREADS = [['M3', 0.5], ['M4', 0.7], ['M5', 0.8], ['M6', 1], ['M8', 1.25], ['M10', 1.5], ['M12', 1.75], ['M16', 2], ['M20', 2.5], ['M24', 3]];
const TCLS = { h: ['6h / 4h (no allowance)', 0, 0], g: ['6g (standard bolt)', 15, 11], f: ['6f', 30, 11], e: ['6e (for thick coatings)', 50, 11] };
function threadAllow(P, cls) { const C = TCLS[cls] || TCLS.g; const es = C[1] ? C[1] + C[2] * P : 0; return { es, tmax: es / 4 }; } // µm, ISO 965-1 and ISO 4042
function threadCard() {
  const st = state('mech.pthr', { th: 4, cls: 'g', t: 8 });
  const I = { th: sel(st.th, THREADS.map((t, i) => [i, `${t[0]} × ${t[1]}`])), cls: sel(st.cls, Object.entries(TCLS).map(([k, v]) => [k, v[0]])), t: num(st.t, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    st.th = +st.th; const [nm, P] = THREADS[st.th] || THREADS[4], a = threadAllow(P, st.cls), ok = st.t <= a.tmax + 1e-9;
    ctl.replaceChildren(controls(field('Thread', I.th), field('Bolt tolerance class', I.cls), field('Coating thickness (µm)', I.t, 'local, on the flanks')));
    out.replaceChildren(tiles(tile('Allowance es', fmt(a.es, 0), 'µm', 'on the pitch diameter'), tile('Coating that fits', fmt(a.tmax, 1), 'µm', 'es ÷ 4 on the flanks'), tile('Pitch Ø grows', `+${fmt(4 * st.t, 0)}`, 'µm', '4 × coating thickness')),
      st.cls === 'h' ? verdict('6h and 4h threads have no room for a coating: order 6g (or 6e for thick zinc–nickel and galvanising), or the plated bolt will not enter a 6H nut.', st.t > 0 ? 'bad' : 'warn')
        : verdict(ok ? `${fmt(st.t, 1)} µm fits a ${nm} ${st.cls === 'g' ? '6g' : '6' + st.cls} thread (up to ${fmt(a.tmax, 1)} µm).` : `${fmt(st.t, 1)} µm is too thick for ${nm} 6${st.cls}: the limit is ${fmt(a.tmax, 1)} µm. Use a larger allowance (6f, 6e) or a thinner coat.`, ok ? 'good' : 'bad'),
      note('Coating builds up on both flanks, and on a 60° thread each micrometre on a flank adds four on the pitch diameter. Galvanised bolts are cut undersize and the nuts tapped oversize (ISO 10684). Internal threads are seldom plated inside: plate the bolt.'));
    fig.replaceChildren(threadSvg(P, a, st.t));
  }
  bind('mech.pthr', st, I, render); render();
  return card('Plating on threads', 'how thick a coat a bolt thread can take', ctl, fig, out, note('Fundamental deviation for external threads (ISO 965-1): g = −(15 + 11P), f = −(30 + 11P), e = −(50 + 11P) µm, P in mm. ISO 4042 limits the local coating on 6g threads to about es ÷ 4.'));
}
function threadSvg(P, a, t) {
  const k = [title(16, 18, 'Thread flank: the basic profile, the bolt and its coating (gap exaggerated)')], x0 = 40, n = 4, pw = 120, y0 = 70, h = 70, gap = MO.lim(a.es / 3, 0, 22), ct = MO.lim(t / 3, 0, 26);
  const pts = dy => { const q = []; for (let i = 0; i <= n; i++) { const x = x0 + i * pw; q.push([x, y0 + dy], [x + pw / 2, y0 + h + dy]); } return q; };
  const prof = dy => 'M' + pts(dy).map(p => p.join(' ')).join(' L');
  const area = (dy1, dy2) => 'M' + pts(dy1).concat(pts(dy2).reverse()).map(p => p.join(' ')).join(' L') + ' Z';
  k.push(sv('path', { d: `${prof(gap)} L${x0 + n * pw + pw / 2} 200 L${x0} 200 Z`, fill: '#56657c', stroke: STEEL }));
  const coat = sv('path', { d: area(gap - ct, gap), fill: ct > gap + 0.5 ? RED : AMBER, 'fill-opacity': 0.75 });
  k.push(coat, sv('path', { d: prof(0), fill: 'none', stroke: GREEN, 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }));
  k.push(T(x0 + 4, y0 - 8, 'basic profile (where a 6H nut starts)', { a: 'start', s: 10.5, c: GREEN }), T(x0 + 4, 192, 'bolt', { a: 'start', s: 10.5, c: INK }));
  k.push(T(560, y0 + h + gap + 26, ct > gap + 0.5 ? 'coating too thick: binds' : 'coating fits in the allowance', { a: 'end', s: 10.5, c: ct > gap + 0.5 ? RED : AMBER, w: 600 }));
  k.push(T(560, 40, `allowance ${fmt(a.es, 0)} µm on Ø · P ${P} mm`, { a: 'end', s: 10.5, c: INK }));
  k.push(ii(x0 + 2 * pw + 40, y0 + 18, 'thbasic'), ii(x0 + 3 * pw + 70, y0 + h / 2 + gap + 14, 'thcoat'), ii(x0 + 30, 160, 'thpd'));
  return mk(600, 210, 'Coating on a thread flank inside the tolerance allowance', k);
}

// =====================================================================
// REFERENCE
// =====================================================================
function refCard() {
  return card('Finishes reference', 'what to specify, typical thickness and protection',
    h4('Platings and coatings (typical values: specify by standard)'),
    table(['Finish', 'On', 'Thickness', 'Neutral salt spray (ISO 9227)', 'Hardness', 'Notes'], [
      ['Zinc + trivalent passivate', 'steel', '5–12 µm', '24–72 h white rust, 96–200 h red at 8 µm', 'soft', 'cheapest; ISO 2081, fasteners ISO 4042'],
      ['Zinc + thick passivate + sealer', 'steel', '8–12 µm', '120–240 h white, 500+ h red', 'soft', 'better for outdoor hardware'],
      ['Zinc–nickel 12–15% + passivate', 'steel', '8–12 µm', '240+ h white, 720–1000+ h red', '~ 450 HV', 'replaces cadmium; ISO 19598'],
      ['Cadmium + chromate', 'steel (aerospace)', '8–13 µm', '96–500 h', 'soft, lubricious', 'restricted; AMS-QQ-P-416 only where called up'],
      ['Hot-dip galvanising', 'steel', '45–85+ µm', 'decades outdoors (1–2 µm/yr rural)', '—', 'ISO 1461; threads per ISO 10684'],
      ['Electroless nickel, mid-phosphorus', 'steel, Al, Cu', '10–50 µm, even', '96–1000 h (thickness, P content)', '500–600 HV; 900+ after 400 °C', 'coats holes evenly; ASTM B733, AMS 2404'],
      ['Bright nickel + chrome', 'steel, brass, zinc die-cast', 'Ni 10–30 + Cr 0.3 µm', 'by Ni thickness', 'Cr ~ 800 HV', 'decorative; ISO 1456'],
      ['Hard chrome', 'steel', '10–250 µm, ground', 'poor alone (micro-cracked)', '850–1000 HV', 'rods, rolls, wear; ISO 6158, AMS 2460; bake'],
      ['Silver', 'copper', '3–25 µm', 'tarnishes (harmless)', '80–130 HV', 'busbars, RF, low contact resistance'],
      ['Hard gold over nickel', 'connectors', '0.25–2.5 µm', '—', '130–200 HV', 'MIL-DTL-45204; nickel barrier underneath'],
      ['Matte tin', 'copper, steel', '5–15 µm', '—', 'soft', 'solderable; nickel under it against whiskers'],
      ['Anodise Type II, sealed', 'aluminium', '10–25 µm', '336 h (MIL-A-8625)', '200–350 HV', 'dyeable; insulating'],
      ['Hard anodise Type III', 'aluminium', '25–75 µm', '336 h sealed', '400–600 HV', 'wear, insulation; lowers fatigue strength'],
      ['Chromate conversion (Alodine)', 'aluminium', 'under 1 µm', '168 h (MIL-DTL-5541 Class 1A)', '—', 'Class 3 stays conductive; paint base; trivalent types now'],
      ['Passivation (citric or nitric)', 'stainless steel', 'none', 'restores the passive film', '—', 'removes free iron; ASTM A967, AMS 2700'],
      ['Black oxide + oil', 'steel', '~ 1 µm', '2–24 h', '—', 'looks and run-in; no size change'],
      ['Zinc or manganese phosphate + oil', 'steel', '5–15 g/m²', '24–96 h oiled', '—', 'paint base, anti-galling on threads and gears'],
      ['PVD: TiN, CrN, DLC', 'tool steel, carbide', '1–5 µm', '—', '2000–3000+ HV', 'below 500 °C; DLC is low friction'],
    ]),
    h4('Hydrogen embrittlement'),
    list(['Acid cleaning and electroplating put hydrogen into steel. Above about 39 HRC (or 1000 MPa, property class 10.9 and up, springs) it can crack the part hours or days later, under load and without warning.', 'Bake within 4 hours of plating: 190–220 °C for 8 to 24 hours depending on strength (ISO 9588, ASTM B850). Bake before chromate passivation, which a bake would damage.', 'Avoid electroplating high-strength fasteners where possible: mechanical zinc, zinc flake (Geomet, Delta-Protekt; ISO 10683) or zinc–nickel with a bake.', 'Test with sustained-load tests (ASTM F519) for critical parts.']),
    h4('Process steps for a plated part'),
    list(['Degrease (solvent or hot alkaline), electroclean, rinse.', 'Pickle or activate (acid dip; zincate on aluminium; Wood\'s nickel strike on stainless), rinse.', 'Strike: a thin, high-current first layer that grips, then the main deposit.', 'Rinse, passivate or seal, rinse, dry; bake if the steel is hard.', 'Check thickness (XRF, magnetic or eddy current), adhesion (bend or file test, ISO 2819) and salt spray as the drawing asks.']),
    h4('On the drawing'),
    list(['Name the finish and its standard, thickness and class, e.g. "Zn-Ni 8 µm + black passivate + sealer to ISO 19598, bake 4 h at 200 °C".', 'Say which surfaces are significant (minimum thickness applies there) and which must be masked: threads, bearing seats, earth points.', 'Give the dimensions as after plating (or before, and say so); allow for build-up on fits and threads.', 'Note restrictions: RoHS and REACH limit hexavalent chromium, cadmium and lead.']),
    note('Salt spray hours compare coatings in a test cabinet; they do not convert into years outdoors. Values are typical of good practice: the standard, the plater\'s process and the part shape decide the real result.'));
}

$('#view-plating')?.replaceChildren(grid(col(plateCard(), anodCard(), threadCard()), col(cpCard(), galvCard(), refCard())));
window.CMS.plating = { plateCalc, anodCalc, cpCalc, galvCalc, threadAllow, METALS, APROC, ANODES, ENVS, GALV };
})();
