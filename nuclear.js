/* Energy mode: Nuclear. Fission power plant output, fuel and cooling (with a plant diagram for each reactor type),
   uranium enrichment (feed, tails and separative work), decay heat after shutdown, reactor kinetics (period and
   prompt jump) and a reference card. Teaching-level first estimates: reactor design and safety cases use validated
   codes, measured data and the regulator's rules. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#5aa0ff', HOT = '#ff7a59', COLD = '#4f9de8', STEAM = '#c9d3df', CONC = '#3a4556';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const MO = window.CMS.mo;
// a pipe run; thick runs carry a moving dash so the loops visibly circulate
const pl = (pts, c, w = 3, d) => [sv('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round', 'stroke-dasharray': d || null }),
  ...(w >= 2.5 && !d ? MO.dash(`M${pts.map(p => p.join(' ')).join(' L')}`, { speed: 26, w: Math.max(1, w * 0.4), op: 0.55 }) : [])];
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: label }), chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const MWD_PER_G = 0.950; // 200 MeV recoverable per fission: 1 g of heavy metal fissioned ≈ 0.95 MWd of heat
const XN = 0.711; // natural uranium, wt% U-235

// ---------- enrichment: mass balance and separative work ----------
const Vf = x => (2 * x - 1) * Math.log(x / (1 - x)); // value function, x as a fraction
function enrichCalc(P, xp, xt, xf = XN) { // kg product, assays in wt%
  const p = xp / 100, t = xt / 100, f = xf / 100, F = P * (p - t) / (f - t), W = F - P;
  return { F, W, swu: P * Vf(p) + W * Vf(t) - F * Vf(f), fp: F / P };
}

// ---------- plant ----------
function plantCalc(s) {
  const Pe = s.Pt * s.eta / 100, waste = s.Pt - Pe, cf = s.cf / 100, Eth = s.Pt * 24 * 365 * cf, Ee = Pe * 8760 * cf; // MWh per year
  const mwd = s.Pt * 365 * cf, fuel = mwd / (s.bu * 1000); // t heavy metal per year
  const fiss = mwd / MWD_PER_G / 1000; // kg heavy metal fissioned per year
  const nat = s.enr <= XN + 1e-9 ? { F: fuel * 1000, W: 0, swu: 0 } : enrichCalc(fuel * 1000, s.enr, s.tails);
  const coal = Ee * 3.6 / (0.38 * 24) / 1000, gas = Ee * 3.6 / (0.55 * 50) / 1000; // kt of coal or gas for the same electricity
  const co2coal = Ee * 0.9 / 1000, co2gas = Ee * 0.37 / 1000; // kt CO2
  const once = waste * 1e6 / (4186 * 10) / 1000, evap = waste * 1e6 * 0.8 / 2.4e6 / 1000; // m³/s once-through at 10 K rise; evaporated in a tower
  return { Pe, waste, Eth, Ee, fuel, fiss, natU: nat.F / 1000, u3o8: nat.F * 1.179 / 1000, swu: nat.swu, coal, gas, co2coal, co2gas, once, evap, homes: Ee * 1000 / 3500 };
}
const RPRE = {
  pwr: { name: 'Large pressurised water reactor', type: 'pwr', Pt: 3400, eta: 33, cf: 92, bu: 50, enr: 4.5, tails: 0.25, tHot: 325, pPrim: 155, tSteam: 285 },
  bwr: { name: 'Boiling water reactor', type: 'bwr', Pt: 3900, eta: 34, cf: 90, bu: 45, enr: 4.2, tails: 0.25, tHot: 286, pPrim: 70, tSteam: 286 },
  phwr: { name: 'Heavy water reactor, natural uranium', type: 'phwr', Pt: 2060, eta: 32, cf: 88, bu: 7.5, enr: 0.711, tails: 0.25, tHot: 310, pPrim: 100, tSteam: 260 },
  smr: { name: 'Small modular reactor', type: 'pwr', Pt: 250, eta: 31, cf: 95, bu: 35, enr: 4.95, tails: 0.25, tHot: 320, pPrim: 140, tSteam: 290 },
  htgr: { name: 'High-temperature gas reactor', type: 'htgr', Pt: 250, eta: 40, cf: 90, bu: 90, enr: 15.5, tails: 0.25, tHot: 750, pPrim: 70, tSteam: 540 },
  micro: { name: 'Microreactor, remote site', type: 'htgr', Pt: 15, eta: 30, cf: 95, bu: 60, enr: 19.75, tails: 0.25, tHot: 640, pPrim: 50, tSteam: 450 },
};
const TYPES = [['pwr', 'Pressurised water (PWR)'], ['bwr', 'Boiling water (BWR)'], ['phwr', 'Heavy water (PHWR, CANDU type)'], ['htgr', 'Gas-cooled, high temperature']];
const PST = state('en.nuc', Object.assign({ preset: 'pwr' }, RPRE.pwr));
let decayRedraw = () => {};
function plantCard() {
  const st = PST;
  const I = { type: sel(st.type, TYPES), Pt: num(st.Pt, { min: 0.1 }), eta: num(st.eta, { min: 5, max: 60 }), cf: num(st.cf, { min: 1, max: 100 }), bu: num(st.bu, { min: 0.5, max: 200 }), enr: num(st.enr, { min: 0.711, max: 20 }), tails: num(st.tails, { min: 0.05, max: 0.7 }),
    tHot: num(st.tHot, { min: 50 }), pPrim: num(st.pPrim, { min: 1 }), tSteam: num(st.tSteam, { min: 50 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = plantCalc(st);
    ctl.replaceChildren(controls(field('Reactor type', I.type), field('Thermal power (MWt)', I.Pt, 'heat from the core'), field('Plant efficiency (%)', I.eta, 'electric ÷ thermal'), field('Capacity factor (%)', I.cf, 'share of the year at full power'),
      field('Fuel burnup (GWd/tHM)', I.bu, 'heat per tonne of heavy metal'), field('Enrichment (% U-235)', I.enr, '0.711 = natural'), field('Enrichment tails (% U-235)', I.tails), field('Coolant out of the core (°C)', I.tHot), field('Primary pressure (bar)', I.pPrim), field('Steam to the turbine (°C)', I.tSteam)));
    out.replaceChildren(tiles(tile('Electric output', fmt(c.Pe, c.Pe < 100 ? 1 : 0), 'MWe', `${fmt(st.Pt, 0)} MWt × ${fmt(st.eta, 1)}%`), tile('Electricity per year', fmt(c.Ee / 1e6, c.Ee < 1e6 ? 3 : 2), 'TWh', `about ${fmt(c.homes, 0)} homes at 3.5 MWh`),
      tile('Waste heat', fmt(c.waste, 0), 'MW', 'to the condenser and cooling'), tile('Fuel loaded', fmt(c.fuel, c.fuel < 1 ? 3 : 1), 't/yr', 'heavy metal (uranium)'), tile('Heavy metal fissioned', fmt(c.fiss, 0), 'kg/yr', 'the mass actually used up'),
      tile('Natural uranium', fmt(c.natU, c.natU < 10 ? 2 : 0), 't/yr', `${fmt(c.u3o8, c.u3o8 < 10 ? 2 : 0)} t as U₃O₈`), tile('Separative work', fmt(c.swu / 1000, 1), 'tSWU/yr', st.enr <= XN ? 'natural fuel: none' : 'enrichment effort'),
      tile('Same electricity from coal', fmt(c.coal, 0), 'kt/yr', `${fmt(c.co2coal, 0)} kt CO₂ avoided`), tile('…or from gas', fmt(c.gas, 0), 'kt/yr', `${fmt(c.co2gas, 0)} kt CO₂ avoided`),
      tile('Cooling water', fmt(c.once, 1), 'm³/s', `once-through at 10 K rise; a tower evaporates ${fmt(c.evap, 2)} m³/s`)),
      st.enr > 20 ? verdict('Above 20% U-235 is highly enriched uranium (HEU): not used for civil power reactors.', 'bad') : st.enr > 5 ? note(`${fmt(st.enr, 2)}% is HALEU (high-assay low-enriched uranium, 5–20%): used by many advanced and micro reactors; supply is limited and licensing stricter.`) : null,
      st.enr <= XN + 1e-9 && st.type !== 'phwr' ? verdict('Natural uranium only stays critical with a heavy water or graphite moderator, not in a light water reactor.', 'warn') : null,
      st.type !== 'htgr' && st.tHot > 345 ? verdict('Water-cooled reactors run below about 345 °C: hotter needs supercritical pressures or a gas, metal or salt coolant.', 'warn') : null,
      note(`Efficiency is limited by the steam temperature: the Carnot limit at ${fmt(st.tSteam, 0)} °C with a 30 °C condenser is ${fmt((1 - 303.15 / (st.tSteam + 273.15)) * 100, 0)}%.`));
    fig.replaceChildren(plantSvg(st, c));
    window.CMS.energy?.publish('nuc', { kwh: c.Ee * 1000, kw: c.Pe * 1000, label: `Nuclear ${fmt(c.Pe, c.Pe < 100 ? 1 : 0)} MWe` });
    decayRedraw();
  }
  bind('en.nuc', st, I, render); render();
  return card('Nuclear power plant', 'output, fuel, uranium and cooling', presetRow('en.nuc', st, I, RPRE, render, 'Reactor (sets type, size, fuel and temperatures)'), ctl, fig, out,
    note('Fuel loaded per year = thermal energy (MWd) ÷ burnup. One gram of heavy metal fissioned gives about 0.95 MWd of heat (200 MeV per fission). Natural uranium and separative work come from the enrichment balance below. Comparisons use 24 MJ/kg coal at 38% and 50 MJ/kg gas at 55% efficiency, with 0.9 and 0.37 t CO₂/MWh.'));
}
function plantSvg(s, c) {
  const k = [title(16, 18, `${TYPES.find(t => t[0] === s.type)?.[1] || 'Reactor'}`)], bwr = s.type === 'bwr', gas = s.type === 'htgr', pwr = s.type === 'pwr' || s.type === 'phwr';
  // containment
  k.push(sv('path', { d: 'M24 272 V112 A102 70 0 0 1 228 112 V272 Z', fill: 'none', stroke: CONC, 'stroke-width': 7 }));
  // vessel and core
  const vx = 52, vy = 132, vw = 62, vh = 118;
  k.push(sv('rect', { x: vx, y: vy, width: vw, height: vh, rx: 26, fill: '#232a35', stroke: STEEL, 'stroke-width': 2 }));
  k.push(...MO.glow('rect', { x: vx + 8, y: vy + 50, width: 46, height: 54, rx: 6 }, '#6fb6ff', { blur: 6, op: 0.45 }));
  for (let i = 0; i < 6; i++) k.push(sv('rect', { x: vx + 10 + i * 7.5, y: vy + 52, width: 5, height: 50, fill: s.type === 'phwr' ? '#c4a35a' : '#d9a441' }));
  for (let i = 0; i < 3; i++) k.push(ln(vx + 18 + i * 13, vy - 22, vx + 18 + i * 13, vy + 62, { c: '#9aa4b5', w: 2.5 }));
  k.push(T(vx + vw / 2, vy + vh + 16, `core ${fmt(s.Pt, 0)} MWt`, { s: 10.5, c: AMBER, w: 600, h: 1 }));
  const cool = gas ? '#d8c27a' : HOT;
  if (bwr) {
    // steam straight from the vessel; feedwater back
    k.push(pl([[vx + vw - 10, vy + 10], [vx + vw - 10, 70], [292, 70]], STEAM, 4), head(280, 70, 292, 70, STEAM, 8));
    k.push(pl([[320, 178], [320, 228], [vx + vw, 228]], COLD, 3), head(vx + vw + 14, 228, vx + vw, 228, COLD, 7), sv('circle', { cx: 250, cy: 228, r: 8, fill: '#2a3140', stroke: COLD, 'stroke-width': 2 }), MO.rotor(250, 228, 6, COLD, { blades: 4, dur: 0.9 }));
    k.push(T(160, 60, `steam ${fmt(s.tSteam, 0)} °C, ${fmt(s.pPrim, 0)} bar`, { s: 10, c: INK, h: 1 }));
  } else {
    // primary loop to the steam generator (or gas circulator)
    const gx = 160, gy = 92, gw = 38, gh = 150;
    k.push(sv('rect', { x: gx, y: gy, width: gw, height: gh, rx: 18, fill: '#232a35', stroke: STEEL, 'stroke-width': 2 }));
    for (let y = gy + 40; y < gy + gh - 20; y += 12) k.push(sv('path', { d: `M${gx + 8} ${y} q11 -8 22 0`, fill: 'none', stroke: cool, 'stroke-width': 1.5 }));
    k.push(pl([[vx + vw, vy + 40], [gx, vy + 40]], cool, 4), pl([[gx, gy + gh - 18], [140, gy + gh - 18], [140, vy + 92], [vx + vw, vy + 92]], gas ? '#a8955a' : COLD, 4));
    k.push(sv('circle', { cx: 140, cy: gy + gh - 18, r: 8, fill: '#2a3140', stroke: COLD, 'stroke-width': 2 }), MO.rotor(140, gy + gh - 18, 6, COLD, { blades: 4, dur: 0.9 }));
    if (pwr) k.push(sv('rect', { x: 122, y: 92, width: 22, height: 40, rx: 10, fill: '#232a35', stroke: STEEL, 'stroke-width': 1.5 }), ln(133, 132, 133, vy + 40, { c: cool, w: 2 }));
    k.push(pl([[gx + gw / 2, gy], [gx + gw / 2, 70], [292, 70]], STEAM, 4), head(280, 70, 292, 70, STEAM, 8));
    k.push(pl([[320, 178], [320, 210], [gx + gw, 210]], COLD, 3), head(gx + gw + 14, 210, gx + gw, 210, COLD, 7), sv('circle', { cx: 250, cy: 210, r: 8, fill: '#2a3140', stroke: COLD, 'stroke-width': 2 }), MO.rotor(250, 210, 6, COLD, { blades: 4, dur: 0.9 }));
    k.push(T(95, 286, `${gas ? 'helium' : s.type === 'phwr' ? 'heavy water' : 'water'} ${fmt(s.tHot, 0)} °C, ${fmt(s.pPrim, 0)} bar`, { s: 10, c: cool, h: 1, a: 'start' }), T(256, 60, `steam ${fmt(s.tSteam, 0)} °C`, { s: 10, c: INK, h: 1 }));
  }
  // turbine, generator, condenser
  k.push(sv('polygon', { points: '292,58 362,46 362,96 292,84', fill: '#3b4658', stroke: STEEL }), ln(362, 71, 380, 71, { c: STEEL, w: 4 }));
  k.push(sv('rect', { x: 380, y: 54, width: 52, height: 34, rx: 6, fill: '#2f3a4a', stroke: STEEL }), T(406, 76, 'G', { c: INK, w: 600, s: 13 }));
  k.push(T(406, 108, `${fmt(c.Pe, c.Pe < 100 ? 1 : 0)} MWe`, { c: GREEN, w: 600, s: 12, h: 1 }));
  k.push(ln(327, 90, 327, 138, { c: STEAM, w: 3 }), sv('rect', { x: 296, y: 138, width: 62, height: 40, rx: 4, fill: '#2a3140', stroke: STEEL }), T(292, 172, 'condenser', { s: 10, a: 'end', h: 1 }));
  // cooling tower and its loop
  k.push(sv('path', { d: 'M472 268 C482 220 486 196 478 150 L548 150 C540 196 544 220 554 268 Z', fill: '#2f3a4a', stroke: STEEL }));
  for (let i = 0; i < 3; i++) k.push(sv('g', { transform: `rotate(-90 ${496 + i * 12} 144)` }, sv('g', MO.still() ? {} : { class: 'th-rise', style: `animation-duration:3s;animation-delay:${-i}s` }, sv('g', { transform: `rotate(90 ${496 + i * 12} 144)` }, sv('path', { d: `M${496 + i * 12} 144 q-8 -14 2 -26 q8 -12 -2 -24`, fill: 'none', stroke: STEAM, 'stroke-width': 1.4, opacity: 0.6 })))));
  k.push(MO.rotor(327, 71, 10, '#aab6c6', { blades: 6, dur: 0.8 }));
  k.push(pl([[358, 150], [470, 150], [470, 170]], HOT, 2.5), pl([[477, 252], [410, 252], [410, 168], [358, 168]], COLD, 2.5));
  k.push(T(513, 286, `${fmt(c.waste, 0)} MW waste heat`, { s: 10, c: INK, h: 1 }));
  // markers
  k.push(ii(vx - 2, vy + 78, 'nkcore'), ii(vx + 31, vy - 30, 'nkrods'), ii(214, 108, 'nkcontain'), ii(328, 34, 'nkturb'), ii(444, 64, 'nkgen'), ii(370, 192, 'nkcond'), ii(560, 196, 'nktower'));
  if (!bwr) k.push(ii(208, 160, gas ? 'nksgas' : 'nksg'));
  if (pwr) k.push(ii(112, 82, 'nkpress'));
  return mk(600, 296, 'Nuclear power plant schematic', k);
}

// ---------- enrichment ----------
function enrichCard() {
  const st = state('en.nucenr', { P: 1000, xp: 4.5, xt: 0.25, xf: 0.711 });
  const I = { P: num(st.P, { min: 0.001 }), xp: num(st.xp, { min: 0.72, max: 95 }), xt: num(st.xt, { min: 0.01, max: 0.7 }), xf: num(st.xf, { min: 0.2, max: 5 }) };
  const ctl = el('div'), out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    const bad = !(st.xt < st.xf && st.xf < st.xp);
    ctl.replaceChildren(controls(field('Enriched product (kg)', I.P, 'uranium out'), field('Product assay (% U-235)', I.xp), field('Tails assay (% U-235)', I.xt, 'left in the depleted uranium'), field('Feed assay (% U-235)', I.xf, '0.711 natural')));
    if (bad) { out.replaceChildren(verdict('Needs tails < feed < product.', 'bad')); leg.replaceChildren(); return; }
    const c = enrichCalc(st.P, st.xp, st.xt, st.xf);
    out.replaceChildren(tiles(tile('Feed', fmt(c.F, 0), 'kg', `${fmt(c.fp, 2)} kg per kg of product`), tile('Depleted tails', fmt(c.W, 0), 'kg'), tile('Separative work', fmt(c.swu, 0), 'SWU', `${fmt(c.swu / st.P, 2)} SWU per kg`)),
      note('Lower tails assay uses less natural uranium but more separative work: the cheapest tails depend on the price ratio of uranium to SWU, usually 0.2–0.3%.'));
    const xs = Array.from({ length: 27 }, (_, i) => 0.08 + i * 0.01).filter(x => x < st.xf - 0.02);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Feed per kg product', pts: xs.map(x => [x, enrichCalc(1, st.xp, x, st.xf).F]) }, { label: 'SWU per kg product', dash: '6 4', pts: xs.map(x => [x, enrichCalc(1, st.xp, x, st.xf).swu]) }],
      { xlab: 'Tails assay (% U-235)', ylab: 'kg or SWU per kg', ylo: 0, H: 180, points: [{ x: st.xt, y: c.fp, label: 'yours' }] }) || '');
  }
  bind('en.nucenr', st, I, render); render();
  return card('Uranium enrichment', 'feed, tails and separative work', ctl, out, h4('Feed and work against tails assay'), ch.node, leg,
    note('Mass balance: F = P·(xp − xt) ÷ (xf − xt), W = F − P. Separative work SWU = P·V(xp) + W·V(xt) − F·V(xf), with V(x) = (2x − 1)·ln(x ÷ (1 − x)). Modern centrifuges use about 50 kWh per SWU; old gaseous diffusion used about 2,500.'));
}

// ---------- decay heat ----------
const decay = (t, T) => 0.0622 * (t ** -0.2 - (t + T) ** -0.2); // Way–Wigner: fraction of the operating power, t and T in seconds
function decayCard() {
  const st = state('en.nucdh', { useP: 'yes', Pt: 3400, days: 500, after: 3600, unit: 3600 });
  const I = { useP: sel(st.useP, [['yes', 'Use the plant above'], ['no', 'Type the power']]), Pt: num(st.Pt, { min: 0.01 }), days: num(st.days, { min: 0.01 }), after: num(st.after / st.unit, { min: 0.0001 }), unit: sel(st.unit, [[1, 'seconds'], [60, 'minutes'], [3600, 'hours'], [86400, 'days']]) };
  const ctl = el('div'), out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    const P = st.useP === 'yes' ? PST.Pt : st.Pt, T = st.days * 86400, t = Math.max(1, (+I.after.value || 1) * st.unit), f = decay(t, T), Pd = P * f;
    const boil = Pd * 1e6 / ((2257 + 293) * 1000); // kg/s of water from 30 °C boiled off
    ctl.replaceChildren(controls(field('Reactor power', I.useP), st.useP === 'yes' ? null : field('Thermal power before shutdown (MWt)', I.Pt), field('Time at power (days)', I.days), field('Time after shutdown', I.after), field('Unit', I.unit)));
    const at = [[1, '1 s'], [60, '1 min'], [3600, '1 h'], [86400, '1 day'], [7 * 86400, '1 week'], [30 * 86400, '1 month'], [365 * 86400, '1 year']];
    out.replaceChildren(tiles(tile('Decay heat', Pd >= 1 ? fmt(Pd, Pd < 10 ? 2 : 1) : fmt(Pd * 1000, 0), Pd >= 1 ? 'MW' : 'kW', `${fmt(f * 100, f < 0.01 ? 3 : 2)}% of ${fmt(P, 0)} MWt`), tile('Water boiled off', fmt(boil, boil < 1 ? 3 : 1), 'kg/s', `${fmt(boil * 3.6, 1)} t/h if cooling is lost`)),
      table(['After shutdown', 'Share of power', 'Heat'], at.map(([s, n]) => { const x = decay(s, T); return [n, `${fmt(x * 100, x < 0.01 ? 3 : 2)}%`, P * x >= 1 ? `${fmt(P * x, 1)} MW` : `${fmt(P * x * 1000, 0)} kW`]; })),
      note('The chain reaction stops within seconds of a shutdown, but the fission products keep decaying: about 6–7% of full power at once, 1% after a few hours. Cooling must keep running for days, which is why reactors have backup and passive cooling.'));
    const ts = Array.from({ length: 40 }, (_, i) => 10 ** (i * 7.5 / 39));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Decay heat', pts: ts.map(x => [x, decay(x, T) * 100]) }], { logx: true, xlab: 'Time after shutdown (log scale)', ylab: '% of power', unit: '%', ylo: 0, H: 180, points: [{ x: t, y: f * 100, label: 'yours' }],
      xticks: [1, 60, 3600, 86400, 30 * 86400, 365 * 86400], xfmt: x => ({ 1: '1 s', 60: '1 min', 3600: '1 h', 86400: '1 day', 2592000: '1 month', 31536000: '1 year' })[Math.round(x)] || fmt(x, 0) }) || '');
  }
  I.after.addEventListener('input', () => { const v = +I.after.value; if (v > 0) { st.after = v * st.unit; store.set('en.nucdh', st); render(); } });
  I.unit.addEventListener('change', () => { st.unit = +I.unit.value; st.after = (+I.after.value || 1) * st.unit; store.set('en.nucdh', st); render(); });
  const J = { useP: I.useP, Pt: I.Pt, days: I.days };
  bind('en.nucdh', st, J, render); decayRedraw = render; render();
  return card('Decay heat after shutdown', 'the heat that keeps coming', ctl, out, h4('Decay heat against time'), ch.node, leg,
    note('Way–Wigner fit: P/P₀ = 0.0622·[t^−0.2 − (t + T)^−0.2], t seconds after shutdown, T seconds at power. Good to about ±30% from 10 s to 100 days; design uses ANS-5.1 or ISO 10645 curves.'));
}

// ---------- kinetics ----------
function kinCalc(s) {
  const b = s.beta / 1e5, r = s.rho / 1e5, l = s.l * 1e-6, lam = s.lam;
  let tau, prompt = r >= b;
  if (Math.abs(r) < 1e-9) tau = Infinity;
  else if (prompt) tau = l / (r - b);
  else if (r > 0) tau = (b - r) / (lam * r) + l / r;
  else tau = -Math.max(80, Math.abs((b - r) / (lam * r)));
  const jump = prompt ? Infinity : b / (b - r);
  const P = t => r === 0 ? 1 : prompt ? Math.exp(t / tau) : jump * Math.exp(t / tau) - (r / (b - r)) * Math.exp(-(b - r) * t / l);
  return { tau, jump, prompt, dollars: s.rho / s.beta, dbl: tau * Math.LN2, sur: 26.06 / tau, P };
}
function kinCard() {
  const st = state('en.nuckin', { rho: 100, beta: 650, l: 20, lam: 0.08, t: 30, preset: 'small' });
  const KP = { small: { name: 'Small step up (start-up)', rho: 100 }, rod: { name: 'Control rod withdrawn', rho: 300 }, down: { name: 'Small step down', rho: -100 }, trip: { name: 'Reactor trip (scram)', rho: -5000 }, prompt: { name: 'Prompt critical', rho: 700 } };
  const I = { rho: num(st.rho), beta: num(st.beta, { min: 100, max: 1000 }), l: num(st.l, { min: 0.1 }), lam: num(st.lam, { min: 0.01, max: 1 }), t: num(st.t, { min: 0.1 }) };
  const ctl = el('div'), out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    const c = kinCalc(st);
    ctl.replaceChildren(controls(field('Reactivity step ρ (pcm)', I.rho, '1 pcm = 10⁻⁵'), field('Delayed neutron fraction β (pcm)', I.beta, 'U-235 ≈ 650, Pu-239 ≈ 210'), field('Prompt neutron lifetime (µs)', I.l, 'water reactors ≈ 20'), field('Delayed decay constant λ (1/s)', I.lam, 'one group ≈ 0.08'), field('Time shown (s)', I.t)));
    const per = !Number.isFinite(c.tau) ? '∞' : Math.abs(c.tau) < 1 ? `${fmt(c.tau * 1000, 1)} ms` : `${fmt(c.tau, 1)} s`;
    out.replaceChildren(tiles(tile('Reactivity', fmt(c.dollars, 2), '$', 'ρ ÷ β (dollars)'), tile('Stable period', per, '', c.tau > 0 ? 'power × e in this time' : 'power falls'), tile('Doubling time', c.tau > 0 && Number.isFinite(c.tau) ? (c.dbl < 1 ? `${fmt(c.dbl * 1000, 1)} ms` : `${fmt(c.dbl, 1)} s`) : '–', ''),
      tile('Prompt jump', c.prompt ? '–' : fmt(c.jump, 3), '×', 'immediate change'), tile('Power after the time shown', fmt(c.P(st.t), c.P(st.t) < 10 ? 3 : 0), '×'), tile('Start-up rate', Number.isFinite(c.tau) ? fmt(c.sur, 2) : '0', 'decades/min', '26 ÷ period')),
      c.prompt ? verdict('Prompt critical: the chain reaction runs on prompt neutrons alone, the period is milliseconds and control rods cannot act in time. Reactors are designed and operated so this can never happen.', 'bad')
        : c.tau > 0 && c.tau < 20 ? verdict(`Period ${per}: faster than most operating limits; a period trip typically acts below 10–20 s.`, 'warn') : null,
      c.tau < 0 ? note('After a trip the power drops at once to a few per cent (prompt drop), then falls with a period no shorter than about 80 s, set by the longest-lived delayed neutron group. Decay heat then dominates.') : null);
    const tt = Array.from({ length: 61 }, (_, i) => i * st.t / 60);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Power ÷ starting power', pts: tt.map(x => [x, Math.min(1e6, c.P(x))]) }], { xlab: 'Time (s)', ylab: 'P ÷ P₀', ylo: 0, H: 180 }) || '');
  }
  bind('en.nuckin', st, I, render); render();
  return card('Reactor kinetics', 'what a reactivity change does to power', presetRow('en.nuckin', st, I, KP, render, 'Change (sets the reactivity)'), ctl, out, h4('Power after the change'), ch.node, leg,
    note('One delayed group: period τ ≈ (β − ρ) ÷ (λ·ρ) for ρ below β; prompt jump P₁/P₀ = β ÷ (β − ρ). Delayed neutrons (about 0.65% of neutrons from U-235, released seconds after fission) are what make a reactor controllable. Negative temperature and void feedback then bring power back down on their own.'));
}

// ---------- reference ----------
function refCard() {
  return card('Nuclear reference', 'reactor types, fuel, units and safety',
    h4('Reactor types'),
    table(['Type', 'Coolant / moderator', 'Fuel', 'Notes'], [['PWR', 'water / water, 155 bar', 'UO₂, 3–5% U-235', 'most common; steam generators keep the turbine non-radioactive'], ['BWR', 'water / water, 70 bar', 'UO₂, 3–5%', 'boils in the core; steam to the turbine directly'],
      ['PHWR (CANDU type)', 'heavy water / heavy water', 'natural UO₂', 'refuels at power; no enrichment needed'], ['AGR / Magnox', 'CO₂ / graphite', 'UO₂ 2.5–3.5% / natural metal', 'UK gas-cooled fleet'], ['HTGR', 'helium / graphite', 'TRISO particles, 8–20%', '750 °C+ outlet; heat for industry and hydrogen'],
      ['SFR', 'liquid sodium / none (fast)', 'U–Pu oxide or metal', 'breeds fuel; burns long-lived actinides'], ['MSR', 'molten salt / graphite or none', 'fuel dissolved in salt', 'low pressure; development stage'], ['SMR', 'mostly water, some gas or metal', 'UO₂ ≤ 5% or HALEU', 'under 300 MWe, factory built, passive cooling']]),
    h4('Fuel and enrichment'),
    table(['Term', 'Value'], [['Natural uranium', '0.711% U-235, 99.3% U-238'], ['LEU (low enriched)', 'under 20%; power reactors 3–5%'], ['HALEU', '5–20%; advanced and micro reactors'], ['HEU', '20% and above; not used for civil power'],
      ['Burnup', 'PWR 45–60 GWd/t; PHWR 7–8 GWd/t; HTGR 80–160 GWd/t'], ['Fuel life in the core', 'PWR 3–6 years in 12–24 month cycles']]),
    h4('Energy density'),
    table(['Source', 'Heat per kg', 'Compared with coal'], [['Coal', '24 MJ', '1'], ['Natural gas', '50 MJ', '2'], ['Uranium in a PWR (50 GWd/t)', '4.3 TJ', 'about 180,000'], ['U-235 fully fissioned', '82 TJ', 'about 3.4 million']]),
    h4('Units'),
    list(['MWt is heat from the core; MWe is electricity sent out (about one third for water reactors).', 'GWd/tHM: thermal energy per tonne of heavy metal in the fuel.', 'SWU: separative work unit, the effort of enrichment (kg of product × value change).',
      'pcm: per cent mille, 10⁻⁵ of reactivity; a dollar ($) is reactivity equal to β.', 'Becquerel (Bq) is one decay per second; sievert (Sv) is dose to people: see Radiation › Gamma for shielding and dose.']),
    h4('Safety principles'),
    list(['Defence in depth: fuel pellet, cladding, reactor vessel and primary circuit, containment building, and emergency plans.', 'The three safety functions: control the reaction, cool the fuel (including decay heat), contain the radioactivity.',
      'Negative feedback: power or temperature rises reduce reactivity, so the reactor is self-limiting.', 'Spent fuel stays hot and highly radioactive: years in a cooling pool, then dry casks, then reprocessing or a geological repository.']),
    note('Typical figures from IAEA and World Nuclear Association references and standard reactor physics texts. Nuclear facilities are licensed by the national regulator (in the UK the ONR) and rely on validated safety analysis, not estimates like these.'));
}

$('#view-nuclear')?.replaceChildren(grid(col(plantCard(), enrichCard()), col(decayCard(), kinCard(), refCard())));
window.CMS.nuclear = { plantCalc, enrichCalc, decay, kinCalc, Vf };
})();
