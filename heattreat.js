/* Mechanical: Heat treatment (Materials & finishes group). Hardening and tempering of common carbon, alloy, spring and
   tool steels: austenitising temperature, quench, soak time, hardness after tempering, through-hardening section and
   embrittlement ranges; solution treatment and ageing of aluminium alloys (O, T4, T6, T73) with the ageing curve; and a
   reference of processes and temper colours. Typical values for planning: the steel or alloy supplier's data sheet and
   the heat treater's specification govern. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, chips, lineChart, chartBox, interp } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, label ? el('div', { class: 'chips-label', text: label }) : null, chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } window.CMS.store.set(key, st); render(); }));
const lerp = (pts, x) => { if (interp) return interp(pts, x); if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + (q - p) * (x - a) / (b - a); } return pts[pts.length - 1][1]; };
const fdur = m => m >= 90 ? `${fmt(m / 60, m >= 600 ? 0 : 1)} h` : `${fmt(m, 0)} min`;
// glow colour of hot steel by temperature
const glowOf = t => t >= 1000 ? '#ffe08a' : t >= 900 ? '#ffc04d' : t >= 800 ? '#ff9a3c' : t >= 700 ? '#ff6b3a' : t >= 600 ? '#d94a30' : t >= 400 ? '#8a5a4a' : '#7f8b99';

// =====================================================================
// STEEL: harden and temper
// =====================================================================
// name, austenitise °C, usual quench, as-quenched HRC, tempering curve [°C, HRC], through-hardening section (mm) by quench, embrittlement band, use
const STEELS = {
  c45: ['C45 / EN8 / 1045 (medium carbon)', 840, 'water', 57, [[150, 57], [200, 55], [300, 50], [400, 44], [500, 35], [600, 26], [650, 22]], { water: 15, oil: 8, air: 0 }, [250, 400], 'shafts, pins, gears needing moderate strength'],
  c4140: ['42CrMo4 / EN19 / 4140 (chromium-molybdenum)', 850, 'oil', 55, [[150, 54], [200, 53], [300, 50], [400, 46], [500, 40], [550, 36], [600, 32], [650, 27]], { water: 60, oil: 40, air: 0 }, [250, 400], 'high-tensile shafts, bolts, axles'],
  c4340: ['34CrNiMo6 / EN24 / 4340 (nickel-chromium-molybdenum)', 840, 'oil', 55, [[150, 55], [200, 54], [300, 51], [400, 47], [500, 42], [550, 38], [600, 34], [650, 29]], { water: 150, oil: 100, air: 25 }, [250, 400], 'heavy sections, landing gear-type parts, highly stressed shafts'],
  spring: ['51CrV4 / EN47 / 6150 (spring steel)', 860, 'oil', 58, [[200, 56], [300, 52], [400, 48], [450, 45], [500, 42], [600, 35]], { water: 40, oil: 30, air: 0 }, [250, 350], 'springs, clips, wear strips'],
  o1: ['O1 / 1.2510 (oil-hardening tool steel)', 800, 'oil', 64, [[150, 64], [200, 62], [250, 60], [300, 58], [400, 54], [500, 48]], { water: 0, oil: 25, air: 0 }, null, 'punches, gauges, short-run dies, knives'],
  d2: ['D2 / 1.2379 (air-hardening die steel)', 1020, 'air', 62, [[150, 61], [200, 60], [300, 58], [400, 57], [450, 57], [500, 58], [525, 57], [550, 54], [600, 46]], { water: 0, oil: 150, air: 150 }, null, 'blanking and forming dies, wear parts'],
};
const QUENCH = { water: 'Water or brine', oil: 'Oil', air: 'Still air or gas' };
const SPRE = {
  shaft: { name: 'Toughened shaft', steel: 'c4140', q: 'oil', sec: 40, temp: 550 },
  pin: { name: 'Hard wearing pin', steel: 'c45', q: 'water', sec: 12, temp: 200 },
  spring: { name: 'Spring clip', steel: 'spring', q: 'oil', sec: 4, temp: 430 },
  punch: { name: 'Punch', steel: 'o1', q: 'oil', sec: 20, temp: 200 },
  die: { name: 'Blanking die', steel: 'd2', q: 'air', sec: 60, temp: 525 },
  thick: { name: 'Heavy section', steel: 'c45', q: 'oil', sec: 60, temp: 550 },
};
// hardness: HRC to HV (ASTM E140, rounded), and an estimate of tensile strength from HV
const HRC_HV = [[20, 238], [25, 266], [30, 302], [35, 345], [40, 392], [45, 446], [50, 513], [55, 595], [60, 697], [65, 832]];
function steelCalc(s) {
  const S = STEELS[s.steel] || STEELS.c4140, hrc = lerp(S[4], s.temp), hv = lerp(HRC_HV, hrc), rule = S[5][s.q] || 0;
  const soak = Math.max(30, s.sec / 25 * 60), temper = Math.max(60, s.sec / 25 * 60), uts = hrc <= 50 ? 3.3 * hv : null;
  const emb = S[6] && s.temp >= S[6][0] && s.temp <= S[6][1], core = rule > 0 && s.sec > rule, none = rule === 0, crack = s.q === 'water' && s.steel !== 'c45';
  return { S, hrc, hv, uts, rule, soak, temper, emb, core, none, crack, tool: s.steel === 'o1' || s.steel === 'd2' };
}
function steelSvg(s, c) {
  const k = [title(16, 18, `${c.S[0].split(' (')[0]}: harden at ${c.S[1]} °C, temper at ${fmt(s.temp, 0)} °C`)];
  // temperature against time: heat, soak, quench, temper, cool; a dot follows it round
  const x0 = 50, x1 = 560, y0 = 214, y1 = 70, Y = t => y0 - (t - 20) / (1100 - 20) * (y0 - y1);
  const xs = [x0, x0 + 70, x0 + 150, x0 + 172, x0 + 230, x0 + 290, x0 + 400, x1];
  const pts = [[xs[0], Y(20)], [xs[1], Y(c.S[1])], [xs[2], Y(c.S[1])], [xs[3], Y(s.q === 'air' ? 300 : 60)], [xs[3] + (s.q === 'air' ? 40 : 0), Y(30)], [xs[5], Y(s.temp)], [xs[6], Y(s.temp)], [xs[7], Y(30)]];
  for (const t of [200, 400, 600, 800, 1000]) k.push(ln(x0, Y(t), x1, Y(t), { c: '#2b323c' }), T(x0 - 6, Y(t) + 4, String(t), { a: 'end', s: 9.5 }));
  k.push(ln(x0, y0, x1, y0, { c: DIM }), ln(x0, y0, x0, y1 - 8, { c: DIM }), T(x0 - 6, y1 - 12, '°C', { a: 'end', s: 10 }), T(x1, y0 + 14, 'time →', { a: 'end', s: 10 }));
  // coloured phases under the line
  const band = (xa, xb, colr, op) => sv('rect', { x: xa, y: y1 - 6, width: xb - xa, height: y0 - y1 + 6, fill: colr, 'fill-opacity': op });
  k.push(band(xs[1], xs[2], '#ff9a3c', 0.08), band(xs[2], xs[3] + 30, BLUE, 0.07), band(xs[5], xs[6], AMBER, 0.07));
  const d = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L');
  k.push(sv('path', { d, fill: 'none', stroke: '#0d0f12', 'stroke-opacity': 0.5, 'stroke-width': 4.4 }), sv('path', { d, fill: 'none', stroke: '#ffe28a', 'stroke-width': 2.2 }));
  k.push(...MO.dots(d, { n: 1, dur: 7, r: 5, c: '#ff8a3c', op: 1 }));
  k.push(T((xs[1] + xs[2]) / 2, Y(c.S[1]) - 10, `soak ${fdur(c.soak)}`, { s: 10, c: INK, h: 1 }), T(xs[3] + 22, y0 - 26, `quench: ${QUENCH[s.q].toLowerCase()}`, { a: 'start', s: 10, c: BLUE, h: 1 }),
    T((xs[5] + xs[6]) / 2, Y(s.temp) - 10, `temper ${fdur(c.temper)}${c.tool ? ' × 2' : ''}`, { s: 10, c: INK, h: 1 }), T((xs[5] + xs[6]) / 2, Y(s.temp) + 18, `→ ${fmt(c.hrc, 0)} HRC`, { s: 12, c: AMBER, w: 600, h: 1 }));
  // the part: glowing in the furnace, steaming in the quench
  const px = xs[1] + 24, py = Y(c.S[1]) + 26, part = sv('rect', { x: px, y: py, width: 40, height: 16, rx: 2, fill: glowOf(c.S[1]) });
  MO.anim(part, 'fill', [glowOf(c.S[1]), glowOf(c.S[1] - 60), glowOf(c.S[1])], 2.4);
  k.push(...MO.glow('rect', { x: px - 4, y: py - 4, width: 48, height: 24 }, '#ff9a3c', { blur: 6, op: 0.45 }), part, T(px + 20, py + 30, 'austenite', { s: 9.5, h: 1 }));
  if (s.q !== 'air') for (let j = 0; j < 4; j++) k.push(...MO.dots(`M${xs[3] + 6 + j * 6} ${y0 - 6} L${xs[3] + 2 + j * 7} ${y0 - 46}`, { n: 1, dur: 1.6, r: 2, c: '#e6f2ff', op: 0.7, off: j * 0.4, fade: '1;0.6;0' }));
  if (c.emb) k.push(sv('rect', { x: xs[5] - 4, y: Y(c.S[6][1]), width: xs[6] - xs[5] + 8, height: Y(c.S[6][0]) - Y(c.S[6][1]), fill: RED, 'fill-opacity': 0.14, stroke: RED, 'stroke-dasharray': '3 3' }), T(xs[6] + 8, Y((c.S[6][0] + c.S[6][1]) / 2) + 4, 'brittle range', { a: 'start', s: 9.5, c: RED }));
  k.push(ii(xs[1] + 4, Y(c.S[1]) - 12, 'htaust'), ii(xs[3] + 10, y0 - 60, 'htquench'), ii(xs[6] - 6, Y(s.temp) - 24, 'httemper'));
  return mk(600, 236, 'Harden and temper cycle: temperature against time', k);
}
function steelCard() {
  const st = state('mech.htsteel', Object.assign({ preset: 'shaft' }, SPRE.shaft));
  const I = { steel: sel(st.steel, Object.entries(STEELS).map(([k, v]) => [k, v[0]])), q: sel(st.q, Object.entries(QUENCH)), sec: num(st.sec, { min: 0.5 }), temp: num(st.temp, { min: 100, max: 700 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const c = steelCalc(st);
    ctl.replaceChildren(controls(field('Steel', I.steel), field('Quench', I.q, `usual for this steel: ${QUENCH[c.S[2]].toLowerCase()}`), field('Ruling section (mm)', I.sec, 'thickest part, or bar diameter'), field('Tempering temperature (°C)', I.temp)));
    out.replaceChildren(tiles(tile('Hardness after tempering', `≈ ${fmt(c.hrc, 0)}`, 'HRC', `≈ ${fmt(c.hv, 0)} HV`), tile('Tensile strength', c.uts ? `≈ ${fmt(Math.round(c.uts / 10) * 10, 0)}` : '—', c.uts ? 'MPa' : '', c.uts ? 'estimate from hardness' : 'too hard to estimate'), tile('Austenitise', fmt(c.S[1], 0), '°C', `soak ${fdur(c.soak)} once through`),
      tile('Temper', fmt(st.temp, 0), '°C', `${fdur(c.temper)}${c.tool ? ', twice' : ''}`), tile('Through-hardens to', c.rule ? fmt(c.rule, 0) : '—', c.rule ? 'mm' : '', c.rule ? `in ${QUENCH[st.q].toLowerCase()}` : 'not in this quench')),
      c.none ? verdict(`${c.S[0].split(' (')[0]} does not harden properly in ${QUENCH[st.q].toLowerCase()}: use ${QUENCH[c.S[2]].toLowerCase()}.`, 'bad')
        : c.crack ? verdict('Water quenching an alloy steel risks cracking and distortion: use oil unless the heat treater says otherwise.', 'bad')
          : c.core ? verdict(`A ${fmt(st.sec, 0)} mm section is thicker than this steel through-hardens in ${QUENCH[st.q].toLowerCase()} (about ${fmt(c.rule, 0)} mm): the core stays softer than the surface. Choose a more hardenable steel or a faster quench.`, 'warn')
            : c.emb ? verdict(`Tempering at ${fmt(st.temp, 0)} °C sits in the tempered-martensite embrittlement range (${c.S[6][0]}–${c.S[6][1]} °C): toughness drops. Temper below or above it.`, 'warn')
              : verdict(`About ${fmt(c.hrc, 0)} HRC after tempering at ${fmt(st.temp, 0)} °C. Good for: ${c.S[7]}.`, 'good'),
      note('Temper straight after quenching, before the part cools fully, to avoid cracking. Higher tempering temperatures trade hardness for toughness.'));
    fig.replaceChildren(steelSvg(st, c));
    lineChart(ch.svg, [{ label: 'Hardness', pts: c.S[4] }], { xlab: 'Tempering temperature (°C)', ylab: 'Hardness (HRC)', unit: 'HRC', H: 180, points: [{ x: st.temp, y: c.hrc, label: 'you' }] });
  }
  bind('mech.htsteel', st, I, render); render();
  return card('Hardening and tempering steel', 'austenitise, quench, temper and the hardness you end up with', presetRow('mech.htsteel', st, I, SPRE, render), ctl, fig, out, h4('Hardness against tempering temperature'), ch.node,
    note('Typical values for small sections quenched as shown; the steel maker\'s tempering chart for the exact cast governs. Soak about 1 h per 25 mm once the centre is at temperature (at least 30 min); temper at least 1 h per 25 mm. Tensile strength ≈ 3.3 × HV is only a rough guide.'));
}

// =====================================================================
// ALUMINIUM: solution treat and age
// =====================================================================
// name, solution °C, recommended ageing °C, ageing h, [Rm, Rp0.2] for O, T4, T6, extra temper [label, Rm, Rp, note]
const ALUS = {
  a6061: ['6061', 530, 160, 18, [124, 55], [241, 145], [310, 276], null],
  a6082: ['6082', 535, 170, 9, [110, 60], [205, 110], [310, 260], null],
  a7075: ['7075', 480, 120, 24, [228, 103], [324, 214], [572, 503], ['T73', 505, 435, 'two-step: 107 °C 7 h then 163 °C 24 h; resists stress corrosion']],
  a2024: ['2024', 495, 190, 12, [186, 76], [469, 324], [483, 448], ['T3', 483, 345, 'stretched and aged at room temperature; the usual sheet temper']],
};
const APRE = { a6061: { name: '6061 bracket to T6', alloy: 'a6061', at: 160, ah: 18 }, a6082: { name: '6082 extrusion to T6', alloy: 'a6082', at: 170, ah: 9 }, a7075: { name: '7075 to T6', alloy: 'a7075', at: 120, ah: 24 }, over: { name: 'Over-aged 6082', alloy: 'a6082', at: 200, ah: 24 }, under: { name: 'Under-aged 7075', alloy: 'a7075', at: 120, ah: 4 } };
function ageCalc(s) {
  const A = ALUS[s.alloy] || ALUS.a6082, Tr = A[2] + 273.15, Tk = s.at + 273.15, Q = 120000, R = 8.314;
  const tp = A[3] * Math.exp(Q / R * (1 / Tk - 1 / Tr)), peak = A[6][1] - 0.8 * Math.max(0, s.at - A[2]);
  const g = x => x <= 1 ? (1 - Math.exp(-3 * x)) / (1 - Math.exp(-3)) : Math.max(0, 1 - 0.35 * Math.log10(x));
  const at = t => A[5][1] + (peak - A[5][1]) * g(t / tp), y = at(s.ah), x = s.ah / tp;
  return { A, tp, peak, at, y, x, state: x < 0.6 ? 'under-aged' : x <= 2 ? 'near peak' : 'over-aged', hot: s.at > A[2] + 40 };
}
function ageSvg(s, c) {
  const k = [title(16, 18, `${c.A[0]}: solution treat, quench, age at ${fmt(s.at, 0)} °C`)];
  // three steps with the part moving through: furnace, quench tank, ageing oven
  const st = [[60, 'solution furnace', `${c.A[1]} °C`, '#ff9a3c'], [230, 'water quench', 'within 15 s', BLUE], [400, 'ageing oven', `${fmt(s.at, 0)} °C · ${fmt(s.ah, s.ah < 10 ? 1 : 0)} h`, AMBER]];
  for (const [x, a, b, colr] of st) k.push(sv('rect', { x, y: 44, width: 130, height: 74, rx: 6, fill: '#1c222b', stroke: colr, 'stroke-width': 1.6 }), T(x + 65, 136, a, { s: 10.5, c: INK }), T(x + 65, 150, b, { s: 10, c: colr }));
  k.push(...MO.glow('rect', { x: 66, y: 50, width: 118, height: 62 }, '#ff9a3c', { blur: 8, op: 0.25 }));
  for (let j = 0; j < 5; j++) k.push(...MO.dots(`M${246 + j * 22} 112 L${244 + j * 22} 54`, { n: 1, dur: 1.8, r: 2, c: '#e6f2ff', op: 0.6, off: j * 0.35, fade: '1;0.7;0' }));
  const part = sv('rect', { x: 0, y: 74, width: 40, height: 16, rx: 2, fill: '#c9d2de', stroke: INK, 'stroke-width': 0.6 });
  if (MO.still()) part.setAttribute('x', 445); else part.append(sv('animate', { attributeName: 'x', values: '105;105;275;275;445;445;105', keyTimes: '0;0.22;0.3;0.5;0.58;0.92;1', dur: '7s', repeatCount: 'indefinite' }));
  k.push(part, ...[[190, 230], [360, 400]].map(([a, b]) => [ln(a, 82, b - 4, 82, { c: DIM, d: '3 3' })]));
  // strength ladder O → T4 → aged
  const tempers = [['O', c.A[4][1]], ['T4', c.A[5][1]], ['T6', c.A[6][1]]].concat(c.A[7] ? [[c.A[7][0], c.A[7][2]]] : []).concat([['you', c.y]]), mx = Math.max(...tempers.map(t => t[1])), bx = 140, bw = 300;
  k.push(T(16, 178, 'Yield strength Rp0.2 (MPa)', { a: 'start', s: 10.5, c: INK, w: 600 }));
  tempers.forEach(([lab, v], i) => { const y = 190 + i * 18, you = lab === 'you';
    k.push(T(bx - 8, y + 9, you ? 'your age' : lab, { a: 'end', s: 10, c: you ? AMBER : INK }), sv('rect', { x: bx, y, width: Math.max(2, bw * v / mx), height: 11, rx: 3, fill: you ? AMBER : '#6b7787', 'fill-opacity': 0.9 }), T(bx + bw * v / mx + 6, y + 9, fmt(v, 0), { a: 'start', s: 10 })); });
  k.push(ii(48, 60, 'htsol'), ii(388, 60, 'htage'), ii(bx + bw + 46, 190 + 18 * (tempers.length - 1) + 5, 'htover'));
  return mk(600, 196 + 18 * tempers.length + 10, 'Solution treatment, quench and ageing of aluminium with the strength reached', k);
}
function ageCard() {
  const st = state('mech.htalu', Object.assign({ preset: 'a6082' }, APRE.a6082));
  const I = { alloy: sel(st.alloy, Object.entries(ALUS).map(([k, v]) => [k, v[0]])), at: num(st.at, { min: 20, max: 260 }), ah: num(st.ah, { min: 0.1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const c = ageCalc(st);
    ctl.replaceChildren(controls(field('Alloy', I.alloy), field('Ageing temperature (°C)', I.at, `usual: ${c.A[2]} °C`), field('Ageing time (h)', I.ah, `usual: ${c.A[3]} h`)));
    out.replaceChildren(tiles(tile('Yield after ageing', `≈ ${fmt(c.y, 0)}`, 'MPa', c.state), tile('Peak at this temperature', fmt(c.tp, c.tp < 10 ? 1 : 0), 'h', `≈ ${fmt(c.peak, 0)} MPa`), tile('Solution treat', fmt(c.A[1], 0), '°C', 'then quench in water within about 15 s'), tile('T6 yield', fmt(c.A[6][1], 0), 'MPa', `T4 ${c.A[5][1]}, O ${c.A[4][1]}`)),
      c.state === 'over-aged' ? verdict(`Over-aged: the precipitates have grown past their best and strength is falling. ${c.A[7] && c.A[7][0] === 'T73' ? 'Deliberate over-ageing (T73) trades strength for stress-corrosion resistance.' : 'Age for less time or at a lower temperature.'}`, c.A[7] && c.A[7][0] === 'T73' ? 'warn' : 'bad')
        : c.state === 'under-aged' ? verdict(`Under-aged: about ${fmt((c.tp - st.ah), c.tp - st.ah < 10 ? 1 : 0)} h more at ${fmt(st.at, 0)} °C reaches the peak.`, 'warn') : verdict(`Near peak strength (T6) at about ${fmt(c.y, 0)} MPa yield.`, 'good'),
      c.hot ? note('Ageing hotter than usual reaches the peak sooner but the peak itself is lower.') : null,
      c.A[7] ? note(`${c.A[7][0]}: ${c.A[7][3]} (Rm ${c.A[7][1]}, Rp0.2 ${c.A[7][2]} MPa).`) : null);
    fig.replaceChildren(ageSvg(st, c));
    const ts = Array.from({ length: 50 }, (_, i) => 0.1 * Math.pow(10, i / 49 * 3.3));
    lineChart(ch.svg, [{ label: 'Yield strength', pts: ts.map(t => [t, c.at(t)]) }], { xlab: 'Ageing time (h, log scale)', ylab: 'Rp0.2 (MPa)', unit: 'MPa', logx: true, xlo: 0.1, H: 180, points: [{ x: st.ah, y: c.y, label: 'you' }].concat(Math.abs(Math.log10(st.ah / c.tp)) > 0.3 ? [{ x: c.tp, y: c.peak, label: 'peak' }] : []) });
  }
  bind('mech.htalu', st, I, render); render();
  return card('Aluminium: solution treatment and ageing', 'T4, T6 and over-ageing for the heat-treatable alloys', presetRow('mech.htalu', st, I, APRE, render), ctl, fig, out, h4('Strength against ageing time (shape of the curve)'), ch.node,
    note('Tensile values are typical minimums for extrusions and plate (EN 755 / EN 485, ASTM B209). The curve uses an activation energy of about 120 kJ/mol to move the peak with temperature; it shows the shape, not certified values. The temper designations are listed on the Reference tab under Material equivalents.'));
}

// =====================================================================
// REFERENCE
// =====================================================================
function refCard() {
  return card('Heat treatment reference', 'processes, temper colours and checks',
    h4('Processes for steel'),
    table(['Process', 'Typical temperature', 'Cooling', 'What it does'], [
      ['Full anneal', 'above Ac3 (≈ 830–870 °C)', 'slowly in the furnace', 'softest condition for machining or forming'], ['Normalise', '≈ 30–50 °C above Ac3', 'still air', 'refines grain, evens out a forging or weld'],
      ['Stress relieve', '550–650 °C', 'slowly', 'removes machining and welding stresses, little change in hardness'], ['Harden', '780–1050 °C by grade', 'water, oil, polymer, air', 'martensite: hard and brittle until tempered'],
      ['Temper', '150–650 °C', 'air (fast from 450 °C+ for alloy steels)', 'trades hardness for toughness'], ['Case harden (carburise)', '900–930 °C, then harden', 'oil', 'hard case 0.5–1.5 mm on a tough core (EN36, 16MnCr5)'],
      ['Nitride', '500–570 °C', 'slowly', 'very hard thin case, little distortion (EN40B, 4140)'], ['Induction harden', 'surface to ≈ 900 °C in seconds', 'water spray', 'hard surface on journals and gear teeth']]),
    h4('Temper colours on bright steel (a guide only)'),
    table(['Colour', '≈ °C', 'Typical use'], [['Pale straw', '220', 'scrapers, lathe tools'], ['Straw', '240', 'drills, punches'], ['Brown', '255', 'taps, dies, shear blades'], ['Purple', '270', 'knives, axes'], ['Dark blue', '300', 'springs, screwdrivers'], ['Pale blue', '320', 'saws needing toughness']]),
    h4('Checks'),
    list(['Check hardness after treatment on a ground spot, away from edges, and record the scale (HRC, HV, HB).', 'Decarburisation softens the surface: allow grinding stock or use a protective atmosphere or vacuum.', 'Thin, uneven sections distort in the quench: rough machine, stress relieve, then finish after hardening.', 'Plated high-strength parts (over about 39 HRC) need an embrittlement bake: see Plating & finishes.']),
    note('Typical values. The steel maker\'s data sheet and the heat treater\'s procedure govern; hardness conversions are on the Units tab.'));
}

$('#view-heattreat')?.replaceChildren(grid(col(steelCard()), col(ageCard(), refCard())));
window.CMS.heattreat = { steelCalc, ageCalc, STEELS, ALUS, HRC_HV };
})();
