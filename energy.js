/* Energy mode: renewable energy from wind, hydro and solar, with storage, the energy balance and cost and payback.
   Every calculator has a scale switch (home, farm and community, utility) that loads typical values to start from.
   The models are standard first estimates for sizing (actuator-disc power, Weibull wind spread, Darcy–Weisbach pipe
   losses, peak-sun-hours yield): use measured site data and supplier figures before buying or building anything. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const G = 9.80665, RHOW = 1000;

// ---------- formatting ----------
const pwr = kw => Math.abs(kw) >= 1000 ? [fmt(kw / 1000, kw >= 1e5 ? 0 : 2), 'MW'] : Math.abs(kw) >= 1 ? [fmt(kw, kw >= 100 ? 0 : 2), 'kW'] : [fmt(kw * 1000, 0), 'W'];
const nrg = kwh => Math.abs(kwh) >= 1e6 ? [fmt(kwh / 1e6, kwh >= 1e8 ? 0 : kwh >= 1e7 ? 1 : 2), 'GWh'] : Math.abs(kwh) >= 1000 ? [fmt(kwh / 1000, kwh >= 1e5 ? 0 : 1), 'MWh'] : [fmt(kwh, kwh >= 100 ? 0 : 1), 'kWh'];
const ptxt = kw => pwr(kw).join(' '), etxt = kwh => nrg(kwh).join(' ');
const money = v => Math.abs(v) >= 1e6 ? `${fmt(v / 1e6, 2)} M` : Math.abs(v) >= 1e4 ? `${fmt(v / 1000, 0)} k` : fmt(v, 0);
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map((c, i) => el('td', { class: i ? 'num' : null, text: String(c) })))))));
// results the other tabs can use (balance and payback)
const OUT = Object.assign({ wind: null, hydro: null, pv: null, nuc: null }, store.get('en.out', {}));
const publish = (k, v) => { OUT[k] = v; store.set('en.out', OUT); document.dispatchEvent(new CustomEvent('en:out', { detail: k })); };

// scale presets: chips that load typical values into the card's inputs
const SCALES = [['home', 'Home'], ['farm', 'Farm & community'], ['utility', 'Utility']];
function scaleRow(key, st, I, P, render) {
  return chips(st, 'scale', SCALES, () => { Object.assign(st, P[st.scale]); for (const [k, n] of Object.entries(I)) if (k in P[st.scale]) n.value = st[k]; store.set(key, st); render(); });
}

// ---------- drawing helpers ----------
const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', BLUE = '#5aa0ff', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', WATER = '#3d7fd1', GROUND = '#3a4556', GROUNDS = '#6b7a90';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 8)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s, h: 1 })];
}
const mk = (W, H, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
// load bars against limits (green under 80 %, amber to 100 %, red over), the figures written beside each bar
function meters(rows, head = 'Against the limits') {
  const W = 600, rh = 30, Tp = 40, H = Tp + rows.length * rh, L = 170, bw = 250, full = 1.25, lim = L + bw / full, k = [T(lim, 34, 'limit', { s: 10.5 }), title(16, 18, head)];
  rows.forEach((r, i) => {
    const y = Tp + i * rh, f = r.max > 0 ? r.v / r.max : 0, bad = r.min ? f < 1 : f > 1, warn = r.min ? f < 1.1 : f > (r.warn ?? 0.8), c = bad ? RED : warn ? AMBER : GREEN;
    k.push(T(L - 10, y + 15, r.label, { a: 'end', c: INK }), sv('rect', { x: L, y: y + 4, width: bw, height: 14, rx: 4, fill: 'var(--surface-2, #1d2128)', stroke: '#2a2e35' }),
      sv('rect', { x: L, y: y + 4, width: Math.max(3, Math.min(f, full) / full * bw), height: 14, rx: 4, fill: c }), ln(lim, y + 1, lim, y + 21, { c: INK, d: '3 2' }),
      T(L + bw + 12, y + 15, `${bad ? '⚠ ' : warn ? '! ' : '✓ '}${r.text}`, { a: 'start', c: INK }));
  });
  return el('div', { class: 'chart-wrap cnc-wrap' }, mk(W, H, head, k));
}
const MONTHS = 'JFMAMJJASOND';

// ---------- maths ----------
function gamma(z) { // Lanczos approximation
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  z -= 1; let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5; return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * x;
}
const weibull = (v, k, c) => v <= 0 ? 0 : (k / c) * (v / c) ** (k - 1) * Math.exp(-((v / c) ** k));
const isaRho = (alt, tC) => { const a = window.CMS.aero?.isa; if (!a) return 1.225 * Math.exp(-alt / 8500); const base = a(alt); return a(alt, (tC + 273.15) - base.T).rho; };

// =====================================================================
// WIND
// =====================================================================
const ROUGH = [[0.0002, 'Open sea, lakes'], [0.03, 'Open flat land, grass'], [0.1, 'Farmland, few hedges'], [0.4, 'Villages, many hedges'], [1, 'Suburbs, forest']];
const WIND_P = {
  home: { D: 3.5, hub: 15, rated: 3, cp: 0.35, n: 1, v: 5, zref: 10 },
  farm: { D: 30, hub: 40, rated: 300, cp: 0.4, n: 1, v: 6, zref: 10 },
  utility: { D: 150, hub: 120, rated: 6000, cp: 0.45, n: 20, v: 5.5, zref: 10 },
};
function windCalc(st) {
  const z0 = +st.z0, vh = st.v * Math.log(st.hub / z0) / Math.log(st.zref / z0), rho = isaRho(st.alt, st.tC), A = Math.PI * st.D ** 2 / 4;
  const vr = (st.rated * 1000 / (0.5 * rho * A * st.cp)) ** (1 / 3), P = v => v < st.vin || v >= st.vout ? 0 : Math.min(st.rated, 0.5 * rho * A * st.cp * v ** 3 / 1000);
  const k = st.k, c = vh / gamma(1 + 1 / k), dv = 0.25, bins = [];
  let aep = 0; for (let v = dv / 2; v < 35; v += dv) { const h = weibull(v, k, c) * dv * 8760, e = h * P(v); bins.push([v, h, e]); aep += e; }
  const net = aep * (1 - st.loss / 100) * st.n, cf = net / (st.rated * st.n * 8760), dens = 0.5 * rho * c ** 3 * gamma(1 + 3 / k), rpm = st.tsr * vr / (st.D / 2) * 60 / (2 * Math.PI);
  return { vh, rho, A, vr, P, c, bins, net, cf, dens, rpm, tip: st.tsr * vr };
}
const MO = window.CMS.mo;
function windSvg(st, r) {
  const k = [], gy = 226, top = 34, Htot = st.hub + st.D / 2, sc = (gy - top) / Math.max(Htot, 14), x = 200, hy = gy - st.hub * sc, R = st.D / 2 * sc;
  k.push(title(16, 18, `Turbine to scale: hub ${fmt(st.hub, 0)} m, rotor Ø${fmt(st.D, 1)} m`));
  k.push(sv('rect', { x: 0, y: gy, width: 600, height: 20, fill: GROUND }), ln(0, gy, 600, gy, { c: GROUNDS }));
  // house for scale (8 m)
  const hh = 8 * sc, hw = Math.min(10 * sc, 70), hx = 360; // only the height is to scale
  if (hh > 3) k.push(sv('path', { d: `M${hx} ${gy} L${hx} ${gy - hh * 0.6} L${hx + hw / 2} ${gy - hh} L${hx + hw} ${gy - hh * 0.6} L${hx + hw} ${gy} Z`, fill: '#56657c', stroke: STEEL }), T(hx + hw / 2, gy + 14, 'house 8 m', { s: 10, c: '#d4dbe5' }));
  // swept disc, tower, nacelle, blades
  k.push(sv('circle', { cx: x, cy: hy, r: R, fill: BLUE, 'fill-opacity': 0.08, stroke: BLUE, 'stroke-dasharray': '4 4' }));
  const tw = Math.max(2, Math.min(10, st.D * sc * 0.05));
  k.push(sv('path', { d: `M${x - tw} ${gy} L${x - tw * 0.55} ${hy} L${x + tw * 0.55} ${hy} L${x + tw} ${gy} Z`, fill: '#c9d2de', stroke: STEEL }));
  const bl = a => { const ar = a * Math.PI / 180, ex = x + R * Math.cos(ar), ey = hy + R * Math.sin(ar), nx = -Math.sin(ar), ny = Math.cos(ar), w = Math.max(1.5, R * 0.07);
    return sv('path', { d: `M${x + nx * w * 0.5} ${hy + ny * w * 0.5} Q${x + (ex - x) * 0.3 + nx * w} ${hy + (ey - hy) * 0.3 + ny * w} ${ex} ${ey} L${x - nx * w * 0.4} ${hy - ny * w * 0.4} Z`, fill: '#e8ecf2', stroke: STEEL, 'stroke-width': 0.8 }); };
  k.push(sv('g', { class: 'spin', style: `transform-origin:${x}px ${hy}px` }, bl(-90), bl(30), bl(150)), sv('rect', { x: x - Math.max(4, R * 0.12), y: hy - Math.max(3, R * 0.06), width: Math.max(10, R * 0.3), height: Math.max(6, R * 0.12), rx: 3, fill: '#c9d2de', stroke: STEEL }), sv('circle', { cx: x, cy: hy, r: Math.max(2.5, R * 0.05), fill: '#465161' }));
  // wind shear profile
  const px = 30, z0 = +st.z0, vAt = h => st.v * Math.log(Math.max(h, z0 * 1.5) / z0) / Math.log(st.zref / z0), vmax = vAt(Htot) || 1, ws = 70 / vmax, pts = [];
  for (let i = 1; i <= 24; i++) { const h = Htot * i / 24; pts.push(`${px + vAt(h) * ws},${gy - h * sc}`); }
  // wind streaks: faster higher up, as the shear profile says
  for (let j = 1; j <= 5; j++) { const h = Htot * (j - 0.4) / 5, yy = gy - h * sc, v = vAt(h) / vmax; if (yy < top + 4) continue;
    k.push(...MO.dots(`M${px + 84} ${yy.toFixed(1)} L318 ${yy.toFixed(1)}`, { n: 3, dur: MO.lim(2.6 / Math.max(0.2, v), 2, 10), r: 1.5, c: '#cfe3ff', op: 0.55, fade: '0;1;1;0', off: j * 0.7 })); }
  k.push(sv('polyline', { points: `${px},${gy} ${pts.join(' ')}`, fill: 'none', stroke: GREEN, 'stroke-width': 1.5 }), ln(px, gy, px, top, { c: '#5b6676' }));
  for (const h of [st.zref, st.hub]) if (h <= Htot) k.push(arrow(px, gy - h * sc, px + vAt(h) * ws, gy - h * sc, GREEN, 1.4));
  k.push(T(px + vAt(st.hub) * ws + 6, hy + 4, `${fmt(r.vh, 1)} m/s at hub`, { a: 'start', c: GREEN, s: 11 }), T(px + vAt(st.zref) * ws + 6, gy - st.zref * sc + 4, `${fmt(st.v, 1)} m/s at ${st.zref} m`, { a: 'start', c: GREEN, s: 10.5 }));
  // dimensions
  k.push(ln(x + 4, hy, 330, hy, { d: '2 3' }), dimL(326, hy, 326, gy, `hub ${fmt(st.hub, 0)} m`, { lx: 332, a: 'start', ly: (hy + gy) / 2 }));
  k.push(dimL(x - R, hy + R + 8 > gy - 4 ? hy - R - 8 : hy + R + 8, x + R, hy + R + 8 > gy - 4 ? hy - R - 8 : hy + R + 8, `Ø${fmt(st.D, 1)} m`, R < 40 ? { lx: x - R - 8, a: 'end', ly: (hy + R + 8 > gy - 4 ? hy - R - 8 : hy + R + 8) + 4 } : { ly: (hy + R + 8 > gy - 4 ? hy - R - 8 : hy + R + 8) - 5 })); // small rotor: label beside it, clear of the tower
  // result panel
  const rx = Math.max(420, hh > 3 ? hx + hw + 14 : 0); k.push(T(rx, 70, 'Rated', { a: 'start' }), T(rx, 88, `${ptxt(st.rated)} × ${st.n}`, { a: 'start', c: INK, w: 600 }), T(rx, 114, 'Each year', { a: 'start' }), T(rx, 132, etxt(r.net), { a: 'start', c: GREEN, w: 700, s: 14 }),
    T(rx, 158, 'Capacity factor', { a: 'start' }), T(rx, 176, `${fmt(r.cf * 100, 0)}%`, { a: 'start', c: INK, w: 600 }), T(rx, 202, `${fmt(r.rpm, 0)} rpm at rated wind`, { a: 'start', s: 10.5 }));
  k.push(R < 40 ? ii(x + R + 16, hy - 20, 'wblade') : ii(x + R * 0.55, hy - R * 0.55 - 4, 'wblade'), ii(R < 40 ? x + R + 16 : x + Math.max(14, R * 0.2) + 8, R < 40 ? hy + 2 : hy + 12, 'nacelle'), ii(x + tw + 12, gy - 18, 'wtower'), ii(px + 12, top + 8, 'windshear'), R < 40 ? ii(x + R + 16, hy + 24, 'swept') : ii(x - R * 0.7 - 6, hy + R * 0.7, 'swept'));
  return mk(600, 246, 'Wind turbine to scale with the wind speed profile', k);
}
function windCard() {
  const st = state('en.wind', Object.assign({ scale: 'farm', z0: 0.03, vin: 3, vout: 25, k: 2, loss: 12, alt: 0, tC: 10, tsr: 7, home: 2700 }, WIND_P.farm));
  const I = { D: num(st.D, { min: 0.5 }), hub: num(st.hub, { min: 2 }), rated: num(st.rated, { min: 0.1 }), cp: num(st.cp, { min: 0.05, max: 0.593 }), n: num(st.n, { min: 1, step: 1 }), v: num(st.v, { min: 0.5 }), zref: num(st.zref, { min: 1 }),
    z0: sel(st.z0, ROUGH), vin: num(st.vin, { min: 0 }), vout: num(st.vout, { min: 5 }), k: num(st.k, { min: 1, max: 4 }), loss: num(st.loss, { min: 0, max: 60 }), alt: num(st.alt), tC: num(st.tC), tsr: num(st.tsr, { min: 1, max: 14 }), home: num(st.home, { min: 100 }) };
  const out = el('div'), fig = figBox(), ch1 = chartBox(), ch2 = chartBox();
  function render() {
    const r = windCalc(st), [ev, eu] = nrg(r.net);
    publish('wind', { kwh: r.net, kw: st.rated * st.n, label: `Wind ${ptxt(st.rated * st.n)}` });
    out.replaceChildren(tiles(tile('Wind at hub height', fmt(r.vh, 2), 'm/s', `mean, from ${st.v} m/s at ${st.zref} m`), tile('Air density', fmt(r.rho, 3), 'kg/m³', `${st.alt} m, ${st.tC} °C`), tile('Swept area', fmt(r.A, r.A < 100 ? 1 : 0), 'm²', `${fmt(r.dens, 0)} W/m² in the wind`),
      tile('Rated power reached at', fmt(r.vr, 1), 'm/s', `tip speed ${fmt(r.tip, 0)} m/s`), tile('Energy per year', ev, eu, `after ${st.loss}% losses, ${st.n} turbine${st.n > 1 ? 's' : ''}`), tile('Capacity factor', fmt(r.cf * 100, 1), '%', 'average ÷ rated'),
      tile('Homes supplied', fmt(r.net / st.home, r.net / st.home < 10 ? 1 : 0), '', `at ${fmt(st.home)} kWh per home per year`)),
      r.vh < 4.5 ? verdict(`A mean of ${fmt(r.vh, 1)} m/s at the hub is a poor wind site: most small turbines need over 5 m/s to be worthwhile. Go higher, or measure the site for a year first.`, 'bad') : r.vh < 6 ? verdict('Moderate site: fine for small turbines; large wind farms usually look for over 7 m/s at hub height.', 'warn') : null,
      st.cp > 0.5 ? verdict('Cp above 0.5 is optimistic: the Betz limit is 0.593 and real rotors reach about 0.45–0.5 at best, less once the generator is included.', 'warn') : null,
      r.tip > 80 && st.scale === 'home' ? verdict('Tip speed over 80 m/s: small turbines at this speed are noisy near houses.', 'warn') : null);
    fig.replaceChildren(windSvg(st, r));
    const vs = Array.from({ length: 61 }, (_, i) => i * 0.5);
    lineChart(ch1.svg, [{ label: 'Power', pts: vs.map(v => [v, r.P(v)]) }], { xlab: 'Wind speed at hub (m/s)', ylab: 'Power (kW)', unit: 'kW', ylo: 0, H: 200, marks: [{ x: r.vh, label: 'site mean' }, { x: r.vr, label: 'rated' }] });
    const by = []; for (let i = 0; i < r.bins.length; i += 4) { const g = r.bins.slice(i, i + 4); by.push([g[0][0] - 0.125 + 0.5, g.reduce((a, b) => a + b[2], 0) * (1 - st.loss / 100) * st.n]); }
    const big = r.net >= 1e6 ? 1000 : 1;
    lineChart(ch2.svg, [{ label: 'Energy', pts: by.filter(p => p[0] <= 30).map(([v, e]) => [v, e / big]), fill: true, color: 'var(--series-3)' }], { xlab: 'Wind speed (m/s)', ylab: big > 1 ? 'MWh per year' : 'kWh per year', unit: big > 1 ? 'MWh' : 'kWh', ylo: 0, H: 190, marks: [{ x: r.vh, label: 'site mean' }] });
  }
  bind('en.wind', st, I, render); render();
  return card('Wind turbine', 'power, wind at height and energy per year', scaleRow('en.wind', st, I, WIND_P, render),
    controls(field('Rotor diameter (m)', I.D), field('Hub height (m)', I.hub), field('Rated power each (kW)', I.rated), field('Number of turbines', I.n), field('Mean wind speed (m/s)', I.v, 'measured or from a wind map'), field('Measured at height (m)', I.zref),
      field('Ground around the site', I.z0), field('Power coefficient Cp', I.cp, 'rotor × drive train, 0.3–0.45'), field('Cut-in (m/s)', I.vin), field('Cut-out (m/s)', I.vout), field('Weibull shape k', I.k, '2 = typical inland; 1.5 gusty; 3 steady'), field('Losses (%)', I.loss, 'wake, electrical, downtime'),
      field('Altitude (m)', I.alt), field('Mean temperature (°C)', I.tC), field('Tip speed ratio', I.tsr, '6–8 for three blades'), field('Use per home (kWh/yr)', I.home)),
    fig, out, h4('Power curve'), ch1.node, h4('Where the energy comes from'), ch2.node,
    note('P = ½·ρ·A·Cp·v³ up to the rated power. Wind at height from the log law v₂ = v₁·ln(h₂/z₀)/ln(h₁/z₀). The year is spread over wind speeds with a Weibull distribution of the mean (shape k). A first estimate: use the maker\'s power curve and measured site data before deciding.'));
}

// =====================================================================
// HYDRO
// =====================================================================
const PIPES = { hdpe: { name: 'HDPE / PVC (plastic)', e: 0.007, a: 350 }, grp: { name: 'GRP', e: 0.03, a: 450 }, steel: { name: 'Steel (welded)', e: 0.045, a: 1000 }, ductile: { name: 'Ductile iron (lined)', e: 0.1, a: 1100 }, concrete: { name: 'Concrete', e: 0.3, a: 1100 } };
// head and flow ranges where each turbine is commonly used (approximate envelopes), and typical peak efficiency
const TURB = [
  { id: 'pelton', name: 'Pelton', eff: 0.88, h: [50, 1500], q: [0.002, 30], c: '#5aa0ff' },
  { id: 'turgo', name: 'Turgo', eff: 0.85, h: [30, 300], q: [0.01, 10], c: '#c58cff' },
  { id: 'francis', name: 'Francis', eff: 0.9, h: [10, 400], q: [0.3, 300], c: '#5fd38d' },
  { id: 'crossflow', name: 'Crossflow', eff: 0.78, h: [3, 200], q: [0.02, 10], c: '#fbb315' },
  { id: 'kaplan', name: 'Kaplan / propeller', eff: 0.9, h: [2, 50], q: [0.3, 600], c: '#ff8a65' },
  { id: 'screw', name: 'Archimedes screw', eff: 0.8, h: [1, 10], q: [0.1, 15], c: '#7fd6d0' },
];
const HYDRO_P = {
  home: { H: 30, Q: 15, L: 120, d: 150, pipe: 'hdpe', run: 70, turb: 'auto' },
  farm: { H: 50, Q: 250, L: 350, d: 500, pipe: 'hdpe', run: 60, turb: 'auto' },
  utility: { H: 120, Q: 25000, L: 800, d: 3500, pipe: 'steel', run: 55, turb: 'auto' },
};
function pickTurbine(H, q) { const ok = TURB.filter(t => H >= t.h[0] && H <= t.h[1] && q >= t.q[0] && q <= t.q[1]); return ok.sort((a, b) => b.eff - a.eff)[0] || TURB.slice().sort((a, b) => Math.abs(Math.log(H / Math.sqrt(a.h[0] * a.h[1]))) - Math.abs(Math.log(H / Math.sqrt(b.h[0] * b.h[1]))))[0]; }
function hydroCalc(st, dOver) {
  const q = st.Q / 1000, d = (dOver ?? st.d) / 1000, A = Math.PI * d * d / 4, v = q / A, pp = PIPES[st.pipe], Re = v * d / 1.0e-6;
  const f = Re < 2300 ? 64 / Math.max(Re, 1) : 0.25 / Math.log10(pp.e / 1000 / (3.7 * d) + 5.74 / Re ** 0.9) ** 2;
  const hf = f * st.L / d * v * v / (2 * G), hm = st.K * v * v / (2 * G), Hn = st.H - hf - hm, t = st.turb === 'auto' ? pickTurbine(Math.max(Hn, 0.5), q) : TURB.find(x => x.id === st.turb);
  const eta = t.eff * st.gen / 100, P = Math.max(0, RHOW * G * q * Hn * eta / 1000), E = P * 8760 * st.run / 100, surge = pp.a * v / G, tc = 2 * st.L / pp.a;
  return { q, d, v, f, Re, hf, hm, Hn, t, eta, P, E, surge, tc, pp };
}
function hydroSvg(st, r) {
  const k = [], x0 = 40, y0 = 66, x1 = 430, y1 = 206, Hp = y1 - y0, lossP = Math.max(0, Math.min(Hp * 0.9, (r.hf + r.hm) / st.H * Hp));
  k.push(title(16, 18, 'Scheme in elevation (not to scale)'));
  // hillside and stream
  k.push(sv('path', { d: `M0 ${y0 + 6} L${x0 + 40} ${y0 + 6} L${x1 - 20} ${y1 + 6} L600 ${y1 + 12} L600 246 L0 246 Z`, fill: GROUND, stroke: GROUNDS }));
  k.push(sv('path', { d: `M0 ${y0 + 4} L${x0 + 34} ${y0 + 4} L${x0 + 34} ${y0 - 6} L0 ${y0 - 6} Z`, fill: WATER, 'fill-opacity': 0.7 }), T(8, y0 - 12, 'stream', { a: 'start', s: 10.5, c: '#9cc6ff' }));
  // intake and forebay
  k.push(sv('rect', { x: x0 + 30, y: y0 - 20, width: 26, height: 26, fill: '#56657c', stroke: STEEL }), sv('rect', { x: x0 + 32, y: y0 - 10, width: 22, height: 14, fill: WATER, 'fill-opacity': 0.8 }), T(x0 + 43, y0 - 26, 'intake', { s: 10.5 }));
  // penstock
  k.push(ln(x0 + 56, y0, x1 - 30, y1 - 8, { c: '#c9d2de', w: 6 }), ln(x0 + 56, y0, x1 - 30, y1 - 8, { c: WATER, w: 2.5 }));
  // water moving: stream into the intake, fast down the penstock, out along the tailrace
  k.push(...MO.dash(`M4 ${y0 - 1} L${x0 + 32} ${y0 - 1}`, { speed: 14, w: 1.2, op: 0.5, c: '#cfe3ff' }), ...MO.dots(`M${x0 + 56} ${y0} L${x1 - 30} ${y1 - 8}`, { n: 5, dur: MO.lim(3 / Math.max(0.3, r.v), 0.8, 4), r: 1.8, c: '#e6f2ff', op: 0.9 }),
    ...MO.dash(`M${x1 + 28} ${y1 + 5} L598 ${y1 + 11}`, { speed: 18, w: 1.2, op: 0.5, c: '#cfe3ff' }));
  // powerhouse
  k.push(sv('path', { d: `M${x1 - 34} ${y1 + 6} L${x1 - 34} ${y1 - 24} L${x1 - 4} ${y1 - 40} L${x1 + 26} ${y1 - 24} L${x1 + 26} ${y1 + 6} Z`, fill: '#56657c', stroke: STEEL }), sv('circle', { cx: x1 - 4, cy: y1 - 8, r: 9, fill: '#2a3a52', stroke: AMBER, 'stroke-width': 2 }), MO.rotor(x1 - 4, y1 - 8, 7, AMBER, { blades: 5, dur: 1 }), T(x1 - 4, y1 - 46, r.t.name, { s: 10.5, c: AMBER }));
  // tailrace
  k.push(sv('path', { d: `M${x1 + 26} ${y1 + 2} L600 ${y1 + 8} L600 ${y1 + 14} L${x1 + 26} ${y1 + 8} Z`, fill: WATER, 'fill-opacity': 0.7 }), T(560, y1 + 26, 'tailrace', { a: 'end', s: 10.5, c: '#9cc6ff' }));
  // heads
  k.push(ln(x0 + 56, y0 - 6, 520, y0 - 6, { d: '2 3' }), ln(x1 + 26, y1, 520, y1, { d: '2 3' }), dimL(512, y0 - 6, 512, y1, `gross head ${fmt(st.H, 1)} m`, { lx: 506, ly: y0 + 20, a: 'end' }));
  k.push(ln(x0 + 56, y0 - 6, x1 - 4, y0 - 6 + lossP, { c: AMBER, d: '6 4', w: 1.4 }), T(x0 + 90, y0 - 14, `energy line: −${fmt(r.hf + r.hm, 2)} m lost before the turbine`, { a: 'start', c: AMBER, s: 10.5 }));
  k.push(dimL(470, y0 - 6 + lossP, 470, y1, `net ${fmt(r.Hn, 1)} m`, { lx: 476, ly: (y0 + lossP + y1) / 2 }));
  k.push(T(150, 168, `penstock ${fmt(st.L, 0)} m, Ø${fmt(st.d, 0)} mm`, { c: INK, s: 11 }), T(150, 184, `${fmt(r.v, 2)} m/s · ${fmt(st.Q, st.Q < 10 ? 1 : 0)} L/s`, { s: 10.5, c: '#d4dbe5' }));
  k.push(T(24, 226, ptxt(r.P), { a: 'start', c: GREEN, w: 700, s: 15 }), T(24, 241, `${etxt(r.E)} a year`, { a: 'start', c: GREEN, s: 11 }));
  k.push(ii(x0 + 43, y0 + 18, 'intake'), ii(300, 134, 'penstock'), ii(x1 + 4, y1 + 22, 'powerhouse'), ii(586, y1 - 4, 'tailrace'), ii(x0 + 76, y0 - 18, 'headloss'));
  return mk(600, 246, 'Hydro scheme: intake, penstock, powerhouse and heads', k);
}
// turbine selection chart: head against flow on log scales with the usual ranges, and this site
function turbSvg(H, q, pick) {
  const W = 600, Hh = 300, L = 56, R = 16, Tp = 30, B = 40, lx = v => Math.log10(v), X = v => L + (lx(v) - -3) / 6 * (W - L - R), Y = v => Tp + (lx(2000) - lx(v)) / (lx(2000) - 0) * (Hh - Tp - B), k = [title(16, 18, 'Which turbine suits the site')];
  for (const v of [0.001, 0.01, 0.1, 1, 10, 100, 1000]) k.push(ln(X(v), Tp, X(v), Hh - B, { c: '#2a2e35' }), T(X(v), Hh - B + 16, v < 1 ? `${v * 1000} L/s` : `${v} m³/s`, { s: 10.5, a: v === 0.001 ? 'start' : v === 1000 ? 'end' : 'middle' }));
  for (const v of [1, 10, 100, 1000]) k.push(ln(L, Y(v), W - R, Y(v), { c: '#2a2e35' }), T(L - 6, Y(v) + 4, `${v} m`, { a: 'end', s: 10.5 }));
  k.push(T((L + W - R) / 2, Hh - 6, 'Flow (log scale)', { s: 11 }), T(14, (Tp + Hh - B) / 2, 'Head', { s: 11 }));
  for (const t of TURB) { const x = X(Math.max(t.q[0], 0.001)), x2 = X(Math.min(t.q[1], 1000)), y = Y(Math.min(t.h[1], 2000)), y2 = Y(t.h[0]);
    k.push(sv('rect', { x, y, width: x2 - x, height: y2 - y, rx: 6, fill: t.c, 'fill-opacity': t === pick ? 0.28 : 0.1, stroke: t.c, 'stroke-width': t === pick ? 2 : 1 })); }
  const lab = { pelton: [0.004, 900], turgo: [0.015, 55], francis: [1, 250], crossflow: [0.03, 5], kaplan: [40, 3.5], screw: [0.15, 1.6] };
  for (const t of TURB) k.push(T(X(lab[t.id][0]), Y(lab[t.id][1]), t.name, { a: 'start', c: t.c, s: 11, w: 600 }));
  const px = X(Math.min(Math.max(q, 0.001), 1000)), py = Y(Math.min(Math.max(H, 1), 2000));
  k.push(sv('circle', { cx: px, cy: py, r: 6, fill: INK, stroke: 'var(--surface-1)', 'stroke-width': 2 }), T(px + (px > W * 0.6 ? -10 : 10), py + 20, `this site: ${pick.name}`, { a: px > W * 0.6 ? 'end' : 'start', c: INK, s: 11, w: 600 }));
  k.push(ii(W - R - 14, Hh - B - 14, 'turbines'));
  return mk(W, Hh, 'Turbine selection by head and flow', k);
}
const hooks = {};
function hydroCard() {
  const st = state('en.hydro', Object.assign({ scale: 'home', K: 1.5, gen: 85, home: 2700 }, HYDRO_P.home));
  const I = { H: num(st.H, { min: 0.5 }), Q: num(st.Q, { min: 0.1 }), L: num(st.L, { min: 1 }), d: num(st.d, { min: 10 }), pipe: sel(st.pipe, Object.entries(PIPES).map(([k, p]) => [k, p.name])), turb: sel(st.turb, [['auto', 'Choose for me'], ...TURB.map(t => [t.id, t.name])]),
    K: num(st.K, { min: 0 }), gen: num(st.gen, { min: 30, max: 100 }), run: num(st.run, { min: 1, max: 100 }), home: num(st.home, { min: 100 }) };
  const out = el('div'), fig = figBox(), tfig = figBox(), ch = chartBox();
  function render() {
    const r = hydroCalc(st), [pv, pu] = pwr(r.P), [ev, eu] = nrg(r.E);
    publish('hydro', { kwh: r.E, kw: r.P, label: `Hydro ${ptxt(r.P)}` });
    out.replaceChildren(tiles(tile('Power', pv, pu, `${fmt(r.eta * 100, 0)}% water to wire`), tile('Energy per year', ev, eu, `running ${st.run}% of the year`), tile('Net head', fmt(r.Hn, 2), 'm', `${fmt((st.H - r.Hn) / st.H * 100, 1)}% lost in the pipe`),
      tile('Pipe velocity', fmt(r.v, 2), 'm/s', `friction factor ${fmt(r.f, 4)}`), tile('Turbine', r.t.name, '', `peak efficiency about ${fmt(r.t.eff * 100, 0)}%`), tile('Surge if stopped fast', fmt(r.surge, 0), 'm head', `${fmt(r.surge * 9.81 / 100, 1)} bar: close slower than ${fmt(r.tc, 1)} s`),
      tile('Homes supplied', fmt(r.E / st.home, r.E / st.home < 10 ? 1 : 0), '', `at ${fmt(st.home)} kWh per home per year`)),
      r.Hn <= 0 ? verdict('The pipe loses all the head: use a larger diameter.', 'bad') : (st.H - r.Hn) / st.H > 0.15 ? verdict(`The pipe loses ${fmt((st.H - r.Hn) / st.H * 100, 0)}% of the head: a larger pipe usually pays back (aim for 5–10%).`, 'warn') : null,
      r.v > 3.5 ? verdict('Velocity over 3.5 m/s: high losses, wear and surge. Use a larger pipe.', 'warn') : null,
      st.turb !== 'auto' && !(st.H >= r.t.h[0] && st.H <= r.t.h[1] && r.q >= r.t.q[0] && r.q <= r.t.q[1]) ? verdict(`${r.t.name} turbines are not usually used at this head and flow: see the chart below.`, 'warn') : null);
    fig.replaceChildren(hydroSvg(st, r)); tfig.replaceChildren(turbSvg(st.H, r.q, r.t));
    const ds = Array.from({ length: 40 }, (_, i) => st.d * (0.4 + 1.8 * i / 39)), conv = r.P >= 1000 ? 1000 : 1;
    lineChart(ch.svg, [{ label: 'Power', pts: ds.map(d => [d, hydroCalc(st, d).P / conv]) }], { xlab: 'Pipe inside diameter (mm)', ylab: conv > 1 ? 'Power (MW)' : 'Power (kW)', unit: conv > 1 ? 'MW' : 'kW', ylo: 0, H: 200, points: [{ x: st.d, y: r.P / conv, label: 'you' }] });
  }
  hooks.setQ = q => { st.Q = Math.round(q * 10) / 10; I.Q.value = st.Q; store.set('en.hydro', st); render(); I.Q.closest('.card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  bind('en.hydro', st, I, render); render();
  return card('Hydro power', 'head, flow, pipe and turbine', scaleRow('en.hydro', st, I, HYDRO_P, render),
    controls(field('Gross head (m)', I.H, 'height from intake to turbine'), field('Flow used (L/s)', I.Q, '1 m³/s = 1000 L/s'), field('Penstock length (m)', I.L), field('Pipe inside Ø (mm)', I.d), field('Pipe material', I.pipe), field('Turbine', I.turb),
      field('Fitting losses K', I.K, 'intake, bends, valves: 1–3'), field('Generator & drive (%)', I.gen), field('Running time (% of year)', I.run, 'from the flow record'), field('Use per home (kWh/yr)', I.home)),
    fig, out, tfig, h4('Power against pipe size'), ch.node,
    note('P = ρ·g·Q·H_net·η. Pipe friction from Darcy–Weisbach with the Swamee–Jain friction factor; surge from Joukowsky Δh = a·v/g. Turbine ranges are approximate: the maker matches the runner to the site.'));
}
function flowCard() {
  const st = state('en.flow', { m: 'bucket', V: 20, t: 8, w: 1.5, dep: 0.25, dist: 10, ft: 12, fk: 0.8, h: 120, b: 1, leave: 30 });
  const I = { V: num(st.V, { min: 0.1 }), t: num(st.t, { min: 0.1 }), w: num(st.w, { min: 0.05 }), dep: num(st.dep, { min: 0.01 }), dist: num(st.dist, { min: 0.5 }), ft: num(st.ft, { min: 0.1 }), fk: num(st.fk, { min: 0.5, max: 1 }), h: num(st.h, { min: 1 }), b: num(st.b, { min: 0.1 }), leave: num(st.leave, { min: 0, max: 100 }) };
  const out = el('div'), fig = figBox(), ctl = el('div');
  const calc = () => st.m === 'bucket' ? st.V / st.t : st.m === 'float' ? st.w * st.dep * st.dist / st.ft * st.fk * 1000 : st.m === 'vnotch' ? 1.38 * (st.h / 1000) ** 2.5 * 1000 : 1.84 * (st.b - 0.2 * st.h / 1000) * (st.h / 1000) ** 1.5 * 1000;
  function figure() {
    const k = [], W = 600, Hh = 150;
    if (st.m === 'bucket') k.push(title(16, 18, 'Bucket and stopwatch'), sv('path', { d: 'M240 50 L260 130 L340 130 L360 50 Z', fill: '#56657c', stroke: STEEL }), MO.anim(sv('polygon', { points: '246,74 354,74 340,129 260,129', fill: WATER, 'fill-opacity': 0.6 }), 'points', ['259,128 341,128 340,129 260,129', '246,74 354,74 340,129 260,129', '246,74 354,74 340,129 260,129'], MO.lim(st.t, 2, 12) + 1, { kt: `0;${(MO.lim(st.t, 2, 12) / (MO.lim(st.t, 2, 12) + 1)).toFixed(3)};1` }), sv('path', { d: 'M150 30 L300 30 L300 60', fill: 'none', stroke: WATER, 'stroke-width': 6 }), ...MO.dash('M150 30 L300 30 L300 128', { speed: 60, w: 2, op: 0.7, c: '#dff0ff', da: '4 12' }), T(390, 80, `${st.V} L in ${st.t} s`, { a: 'start', c: INK }), T(390, 98, 'small streams, to about 20 L/s', { a: 'start', s: 10.5 }));
    else if (st.m === 'float') k.push(title(16, 18, 'Float method: cross-section and timed run'), sv('path', { d: 'M120 50 L160 120 L440 120 L480 50 Z', fill: WATER, 'fill-opacity': 0.5, stroke: WATER }), ln(110, 50, 490, 50, { c: '#9cc6ff' }), dimL(120, 40, 480, 40, `width ${st.w} m`), dimL(500, 50, 500, 120, `depth ${st.dep} m`), MO.anim(sv('circle', { cx: 300, cy: 50, r: 6, fill: AMBER }), 'cx', [140, 460], MO.lim(st.ft, 2, 15)), T(300, 140, `float covers ${st.dist} m in ${st.ft} s; × ${st.fk} for the slower water near the bed`, { s: 10.5 }));
    else if (st.m === 'vnotch') k.push(title(16, 18, '90° V-notch weir plate'), sv('path', { d: 'M150 30 L450 30 L450 130 L150 130 Z M260 30 L300 100 L340 30 Z', fill: '#56657c', stroke: STEEL, 'fill-rule': 'evenodd' }), sv('path', { d: `M${300 - Math.min(40, st.h / 4)} ${100 - Math.min(70, st.h / 2.8)} L300 100 L${300 + Math.min(40, st.h / 4)} ${100 - Math.min(70, st.h / 2.8)} Z`, fill: WATER, 'fill-opacity': 0.7 }), dimL(370, 100 - Math.min(70, st.h / 2.8), 370, 100, `h ${st.h} mm`), T(300, 146, 'measure h well upstream of the plate (about 4 × h back)', { s: 10.5 }));
    else k.push(title(16, 18, 'Rectangular weir (end contractions)'), sv('path', { d: 'M150 30 L450 30 L450 130 L150 130 Z M230 30 L230 80 L370 80 L370 30 Z', fill: '#56657c', stroke: STEEL, 'fill-rule': 'evenodd' }), sv('rect', { x: 230, y: 50, width: 140, height: 30, fill: WATER, 'fill-opacity': 0.7 }), dimL(230, 92, 370, 92, `b ${st.b} m`, { ly: 108 }), dimL(390, 50, 390, 80, `h ${st.h} mm`), T(300, 146, 'measure h well upstream of the crest', { s: 10.5 }));
    if (st.m === 'vnotch' || st.m === 'rect') k.push(ii(W - 120, 60, 'weir'));
    return mk(W, Hh, 'Flow measurement method', k);
  }
  function render() {
    const q = calc(), use = q * (1 - st.leave / 100);
    ctl.replaceChildren(controls(...(st.m === 'bucket' ? [field('Bucket volume (L)', I.V), field('Time to fill (s)', I.t)] : st.m === 'float' ? [field('Stream width (m)', I.w), field('Mean depth (m)', I.dep), field('Float distance (m)', I.dist), field('Float time (s)', I.ft), field('Bed factor', I.fk, '0.85 smooth, 0.7 rocky')] : st.m === 'vnotch' ? [field('Head over notch h (mm)', I.h)] : [field('Notch width b (m)', I.b), field('Head over crest h (mm)', I.h)]), field('Leave in the stream (%)', I.leave, 'for fish and the river: ask the regulator')));
    out.replaceChildren(tiles(tile('Stream flow', fmt(q, q < 10 ? 2 : 0), 'L/s', `${(q / 1000).toPrecision(3)} m³/s`), tile('Usable flow', fmt(use, use < 10 ? 2 : 0), 'L/s', `after leaving ${st.leave}%`)),
      el('button', { type: 'button', class: 'ghost sy-btn', text: 'Use this flow in Hydro power', onclick: () => hooks.setQ?.(use) }), note('Measure at low, normal and high flow over the seasons: the dry-season flow sets what a scheme can rely on.'));
    fig.replaceChildren(figure());
  }
  bind('en.flow', st, I, render);
  const ch = chips(st, 'm', [['bucket', 'Bucket'], ['float', 'Float'], ['vnotch', 'V-notch weir'], ['rect', 'Rectangular weir']], () => { store.set('en.flow', st); render(); });
  render();
  return card('Measure the stream flow', 'bucket, float or weir', ch, ctl, fig, out);
}

// =====================================================================
// SOLAR
// =====================================================================
const LOCS = [['uk-s', 'UK south', 51, 2.9], ['uk-n', 'UK north / Scotland', 56, 2.5], ['n-eu', 'Northern Europe', 52, 2.9], ['c-eu', 'Central Europe', 48, 3.3], ['s-eu', 'Southern Europe', 38, 4.6], ['us-n', 'USA north', 45, 4.2], ['us-s', 'USA south-west', 34, 6.0], ['aus', 'Australia', -30, 5.4], ['me', 'Middle East / N Africa', 27, 6.2], ['eq', 'Tropics', 5, 4.8], ['custom', 'Custom', null, null]];
const PV_P = {
  home: { pw: 430, np: 10, area: 1.95, mount: 'roof', tilt: 35, az: 0, loss: 14, shade: 3 },
  farm: { pw: 450, np: 500, area: 2.0, mount: 'roof', tilt: 15, az: 0, loss: 14, shade: 2 },
  utility: { pw: 550, np: 90000, area: 2.6, mount: 'ground', tilt: 25, az: 0, loss: 12, shade: 1 },
};
const optTilt = lat => 0.76 * Math.abs(lat) + 3.1;
// tilt and orientation factor relative to the best fixed tilt facing the equator (an estimate)
const orient = (tilt, az, lat) => Math.max(0.3, (1 - 1.2e-4 * (tilt - optTilt(lat)) ** 2) * (1 - (1 - Math.cos(az * Math.PI / 180)) * 0.35 * Math.sin(tilt * Math.PI / 180)));
// seasonal shape: more variation further from the equator, peaking in the local summer
const monthShape = (lat, m) => { const A = Math.min(0.72, Math.abs(lat) / 72), ph = lat >= 0 ? 6 : 12; return 1 + A * Math.cos(2 * Math.PI * (m - ph) / 12); };
function pvCalc(st) {
  const kwp = st.pw * st.np / 1000, f = orient(st.tilt, st.az, st.lat), E = kwp * st.psh * 365 * f * (1 - st.loss / 100) * (1 - st.shade / 100), area = st.np * st.area;
  const months = Array.from({ length: 12 }, (_, i) => monthShape(st.lat, i + 1)), mSum = months.reduce((a, b) => a + b, 0);
  const elevW = 90 - Math.abs(st.lat) - 23.45, elevS = Math.min(90, 90 - Math.abs(st.lat) + 23.45), Lp = Math.sqrt(st.area * 1.7); // panel slope length ≈ long side
  const pitch = elevW > 2 ? Lp * Math.sin(st.tilt * Math.PI / 180) / Math.tan(elevW * Math.PI / 180) + Lp * Math.cos(st.tilt * Math.PI / 180) : NaN, gcr = isFinite(pitch) ? Lp / pitch : 0.4;
  return { kwp, f, E, area, land: st.mount === 'ground' ? area / gcr : area, monthly: months.map(m => E * m / mSum), elevW, elevS, pitch, gcr, Lp, y25: E * (1 - st.deg / 100) ** 24 };
}
function pvSvg(st, r) {
  // panels rise to the left, so they face the sun on the right (the equator side)
  const k = [], gy = 200, W = 600, tr = st.tilt * Math.PI / 180, L = 110, c = Math.cos(tr), s = Math.sin(tr);
  k.push(title(16, 18, `${st.mount === 'ground' ? 'Ground-mounted rows' : 'Roof array'}: tilt ${st.tilt}°, noon sun angles`));
  k.push(sv('rect', { x: 0, y: gy, width: W, height: 46, fill: GROUND }), ln(0, gy, W, gy, { c: GROUNDS }));
  const panel = (x, y) => [sv('line', { x1: x, y1: y, x2: x - L * c, y2: y - L * s, stroke: '#2f6fd6', 'stroke-width': 7, 'stroke-linecap': 'round' }), ln(x - L * c * 0.75, y - L * s * 0.75, x - L * c * 0.75, gy, { c: STEEL, w: 2 }), ln(x, y, x, gy, { c: STEEL, w: 2 })];
  let lx, ly;
  if (st.mount === 'roof') { lx = 250; ly = gy - 64; const x2 = 250 - 150 * c;
    k.push(sv('path', { d: `M${x2 - 6} ${gy} L${x2 - 6} ${gy - 60 - 150 * s} L256 ${gy - 60} L256 ${gy} Z`, fill: '#56657c', stroke: STEEL }), sv('line', { x1: lx, y1: ly, x2: lx - L * c, y2: ly - L * s, stroke: '#2f6fd6', 'stroke-width': 7, 'stroke-linecap': 'round' }), T(x2 + 40, gy - 20, 'building', { s: 10.5, c: '#d4dbe5' })); }
  else { const ps = isFinite(r.pitch) ? Math.max(L * c + 8, Math.min(200, r.pitch / r.Lp * L)) : L * 2; lx = 120 + ps; ly = gy - 14;
    k.push(panel(120, gy - 14), panel(120 + ps, gy - 14)); if (isFinite(r.pitch)) k.push(dimL(120 - L * c, gy + 18, 120 - L * c + ps, gy + 18, `row pitch ${fmt(r.pitch, 1)} m`, { ly: gy + 36, tc: '#e8ecf2' })); }
  // tilt angle at the low edge
  k.push(ln(lx, ly, lx - 64, ly, { d: '2 3' }), sv('path', { d: `M${lx - 38} ${ly} A38 38 0 0 1 ${lx - 38 * c} ${ly - 38 * s}`, fill: 'none', stroke: AMBER }), T(lx - 44, ly - 6, `${st.tilt}°`, { a: 'end', c: AMBER, h: 1 }));
  // noon sun at midsummer and midwinter, shining onto the middle of the panel
  const ox = lx - L * c / 2, oy = ly - L * s / 2;
  for (const [e, lab, col] of [[r.elevS, 'midsummer', '#ffd166'], [r.elevW, 'midwinter', '#ff9e6b']]) { if (e <= 0) continue; const er = e * Math.PI / 180, R = Math.min(230, (oy - 40) / Math.sin(er), (430 - ox) / Math.cos(er)), sx = ox + R * Math.cos(er), sy = oy - R * Math.sin(er);
    k.push(...MO.glow('circle', { cx: sx, cy: sy, r: 13 }, col, { blur: 5, op: 0.5 }), ...MO.dots(`M${sx} ${sy} L${ox} ${oy}`, { n: 4, dur: 2.2, r: 2, c: col, op: 0.95, fade: '0;1;1;0.2' }));
    k.push(ln(sx, sy, ox, oy, { c: col, d: '5 4', w: 1.5 }), sv('circle', { cx: sx, cy: sy, r: 9, fill: col }), T(sx + 12, sy + 24, `${lab} ${fmt(e, 0)}°`, { a: 'start', c: col, s: 10.5, h: 1 })); }
  // compass
  const cx = 540, cy = 146, cr = 20, a = (st.az + (st.lat >= 0 ? 180 : 0)) * Math.PI / 180;
  k.push(sv('circle', { cx, cy, r: cr, fill: 'none', stroke: '#5b6676' }), T(cx, cy - cr - 4, 'N', { s: 10 }), T(cx, cy + cr + 12, 'S', { s: 10 }), arrow(cx, cy, cx + (cr - 2) * Math.sin(a), cy - (cr - 2) * Math.cos(a), AMBER, 2), T(cx, cy + cr + 26, `faces ${Math.abs(st.az) < 1 ? (st.lat >= 0 ? 'south' : 'north') : `${Math.abs(st.az)}° ${st.az > 0 ? 'W' : 'E'} of ${st.lat >= 0 ? 'S' : 'N'}`}`, { s: 10.5, c: INK }));
  k.push(T(588, 222, `${ptxt(r.kwp)}p · ${etxt(r.E)} a year`, { a: 'end', c: GREEN, w: 700, s: 13 }), T(588, 238, `tilt & direction ${fmt(r.f * 100, 0)}% of the best`, { a: 'end', s: 10.5, c: '#d4dbe5' }));
  k.push(ii(lx - L * c - 14, ly - L * s - 6, 'pvpanel'), ii(lx - 80, ly - 12, 'pvtilt'), ii(cx + cr + 14, cy - cr, 'pvazimuth'), ii(ox + 24, oy + 6, 'sunpath'));
  if (st.mount === 'ground') k.push(ii(120 - L * c - 16, gy + 26, 'rowpitch'));
  return mk(W, 246, 'Solar array tilt, direction and noon sun angles', k);
}
function pvCard() {
  const st = state('en.pv', Object.assign({ scale: 'home', loc: 'uk-s', lat: 51, psh: 2.9, deg: 0.5, home: 2700 }, PV_P.home));
  const I = { pw: num(st.pw, { min: 10 }), np: num(st.np, { min: 1, step: 1 }), area: num(st.area, { min: 0.1 }), mount: sel(st.mount, [['roof', 'Roof'], ['ground', 'Ground rows']]), tilt: num(st.tilt, { min: 0, max: 90 }), az: num(st.az, { min: -180, max: 180 }),
    loc: sel(st.loc, LOCS.map(l => [l[0], l[1]])), lat: num(st.lat, { min: -70, max: 70 }), psh: num(st.psh, { min: 0.5, max: 8 }), loss: num(st.loss, { min: 0, max: 50 }), shade: num(st.shade, { min: 0, max: 90 }), deg: num(st.deg, { min: 0, max: 3 }), home: num(st.home, { min: 100 }) };
  I.loc.addEventListener('change', () => { const l = LOCS.find(x => x[0] === st.loc); if (l && l[2] != null) { st.lat = l[2]; st.psh = l[3]; I.lat.value = l[2]; I.psh.value = l[3]; store.set('en.pv', st); render(); } });
  const out = el('div'), fig = figBox(), ch = chartBox(), tch = chartBox(), leg = el('div');
  function render() {
    const r = pvCalc(st), [ev, eu] = nrg(r.E), cf = r.E / (r.kwp * 8760);
    publish('pv', { kwh: r.E, kw: r.kwp, label: `Solar ${ptxt(r.kwp)}p`, lat: st.lat });
    out.replaceChildren(tiles(tile('Array size', ...pwr(r.kwp).map((x, i) => i ? x + 'p' : x), `${fmt(st.np)} × ${st.pw} W panels`), tile('Energy per year', ev, eu, `${fmt(r.E / r.kwp, 0)} kWh per kWp`), tile('Capacity factor', fmt(cf * 100, 1), '%', 'average ÷ peak'),
      tile(st.mount === 'ground' ? 'Land needed' : 'Panel area', ...(r.land >= 10000 ? [fmt(r.land / 10000, 2), 'ha'] : [fmt(r.land, 0), 'm²']), st.mount === 'ground' ? `panels ${fmt(r.area, 0)} m², ground cover ${fmt(r.gcr * 100, 0)}%` : `${fmt(r.kwp * 1000 / r.area, 0)} W/m²`),
      tile('Tilt & direction', fmt(r.f * 100, 0), '%', `of the best (about ${fmt(optTilt(st.lat), 0)}° facing ${st.lat >= 0 ? 'south' : 'north'})`), tile('After 25 years', ...nrg(r.y25), `at ${st.deg}% a year loss`),
      tile('Homes supplied', fmt(r.E / st.home, r.E / st.home < 10 ? 1 : 0), '', `at ${fmt(st.home)} kWh per home per year`)),
      st.shade > 10 ? verdict('Shading over 10%: one shaded panel can pull down a whole string. Consider optimisers or micro-inverters, or move the array.', 'warn') : null,
      r.f < 0.8 ? verdict('This tilt and direction gives under 80% of the best: fine if the roof is free, but check the cost per kWh.', 'warn') : null);
    fig.replaceChildren(pvSvg(st, r));
    const big = r.E >= 1e5 ? 1000 : 1;
    lineChart(ch.svg, [{ label: 'Energy', pts: r.monthly.map((e, i) => [i + 1, e / big]), fill: true, marks: true, color: 'var(--series-1)' }], { xlab: 'Month', ylab: big > 1 ? 'MWh' : 'kWh', unit: big > 1 ? 'MWh' : 'kWh', ylo: 0, H: 190, xfmt: m => MONTHS[Math.round(m) - 1] || '' });
    const ts = Array.from({ length: 19 }, (_, i) => i * 5);
    leg.replaceChildren(lineChart(tch.svg, [{ label: 'Facing the equator', pts: ts.map(t => [t, orient(t, 0, st.lat) * 100]) }, { label: 'Facing east or west', pts: ts.map(t => [t, orient(t, 90, st.lat) * 100]), dash: '5 4' }], { xlab: 'Tilt (°)', ylab: '% of best', unit: '%', ylo: 0, yhi: 100, H: 190, points: [{ x: st.tilt, y: r.f * 100, label: 'you' }] }) || '');
  }
  bind('en.pv', st, I, render); render();
  return card('Solar PV array', 'size, yield, area and orientation', scaleRow('en.pv', st, I, PV_P, render),
    controls(field('Panel power (W)', I.pw), field('Number of panels', I.np), field('Panel area (m²)', I.area), field('Mounting', I.mount), field('Tilt (°)', I.tilt, '0 = flat'), field('Direction (°)', I.az, '0 = facing the equator, −90 east, +90 west'),
      field('Location', I.loc), field('Latitude (°)', I.lat, 'negative = southern'), field('Peak sun hours / day', I.psh, 'yearly average at the best tilt'), field('System losses (%)', I.loss, 'inverter, cables, heat, dirt: 10–16'), field('Shading (%)', I.shade), field('Ageing (% per year)', I.deg)),
    fig, out, h4('Energy by month (approximate seasonal shape)'), ch.node, h4('How tilt and direction change the yield'), tch.node, leg,
    note('Energy = kWp × peak sun hours × 365 × tilt factor × (1 − losses) × (1 − shading). Peak sun hours are typical yearly averages; for a real site use a solar database such as PVGIS. Row pitch keeps rows clear of shade at noon in midwinter.'));
}
function stringCard() {
  const st = state('en.str', { voc: 49.5, vmp: 41.5, isc: 13.9, imp: 13.1, bv: -0.26, bvmp: -0.34, tmin: -10, tcell: 70, ns: 10, np: 1, vmax: 1000, mpmin: 160, mpmax: 850, imax: 20, ac: 3.6, pw: 430 });
  const I = Object.fromEntries(Object.keys(st).map(k => [k, num(st[k])]));
  const out = el('div'), fig = figBox(), mtr = el('div');
  function render() {
    const vocC = st.voc * (1 + st.bv / 100 * (st.tmin - 25)) * st.ns, vmpH = st.vmp * (1 + st.bvmp / 100 * (st.tcell - 25)) * st.ns, vmpC = st.vmp * (1 + st.bvmp / 100 * (st.tmin - 25)) * st.ns, isc = st.isc * 1.25 * st.np, dc = st.pw * st.ns * st.np / 1000;
    out.replaceChildren(tiles(tile('String Voc when cold', fmt(vocC, 0), 'V', `${st.ns} panels at ${st.tmin} °C`), tile('String Vmp when hot', fmt(vmpH, 0), 'V', `cells at ${st.tcell} °C`), tile('DC array', fmt(dc, 2), 'kWp', `${st.np} string${st.np > 1 ? 's' : ''}`),
      tile('DC / AC ratio', fmt(dc / st.ac, 2), '', '1.1–1.3 is usual'), tile('Design current', fmt(isc, 1), 'A', 'Isc × 1.25 × strings: cables and fuses')),
      vocC > st.vmax ? verdict(`Cold Voc ${fmt(vocC, 0)} V is over the inverter's ${st.vmax} V: fewer panels per string, or the inverter can be damaged.`, 'bad') : null,
      vmpH < st.mpmin ? verdict('Hot Vmp falls below the MPPT range: the inverter loses output on hot days. Add panels per string.', 'warn') : null,
      vmpC > st.mpmax ? verdict('Cold Vmp is above the MPPT range: output is clipped on cold bright days.', 'warn') : null);
    mtr.replaceChildren(meters([{ label: 'Cold Voc / inverter max', v: vocC, max: st.vmax, text: `${fmt(vocC, 0)} of ${st.vmax} V` }, { label: 'Hot Vmp / MPPT minimum', v: vmpH, max: st.mpmin, min: true, text: `${fmt(vmpH, 0)} V, minimum ${st.mpmin} V` },
      { label: 'Isc / input max', v: st.isc * st.np, max: st.imax, text: `${fmt(st.isc * st.np, 1)} of ${st.imax} A` }, { label: 'DC / AC ratio', v: dc / st.ac, max: 1.35, warn: 0.97, text: `${fmt(dc / st.ac, 2)} (aim 1.1–1.3)` }]));
    fig.replaceChildren(stringSvg(st, vocC));
  }
  bind('en.str', st, I, render); render();
  return card('Strings and inverter', 'cold and hot voltage checks', controls(field('Panel Voc (V)', I.voc), field('Panel Vmp (V)', I.vmp), field('Panel Isc (A)', I.isc), field('Panel power (W)', I.pw), field('Voc temp. coeff. (%/°C)', I.bv), field('Vmp temp. coeff. (%/°C)', I.bvmp),
    field('Coldest site temp. (°C)', I.tmin), field('Hottest cell temp. (°C)', I.tcell), field('Panels per string', I.ns), field('Strings in parallel', I.np), field('Inverter max DC (V)', I.vmax), field('MPPT min (V)', I.mpmin), field('MPPT max (V)', I.mpmax), field('Input max Isc (A)', I.imax), field('Inverter AC (kW)', I.ac)),
    fig, out, mtr, note('Voc rises as panels get cold, so the coldest morning sets the maximum string length; Vmp falls as they get hot, setting the minimum. Use the panel and inverter data sheets.'));
}
function stringSvg(st, vocC) {
  const k = [title(16, 18, 'From panels to the grid')], y = 92, n = Math.min(st.ns, 6);
  for (let i = 0; i < n; i++) { const x = 20 + i * 40; k.push(sv('rect', { x, y: y - 26, width: 32, height: 52, rx: 2, fill: '#1f4f9e', stroke: '#6fa1ee' }), ln(x + 16, y - 26, x + 16, y + 26, { c: '#6fa1ee' }), ln(x, y, x + 32, y, { c: '#6fa1ee' })); if (i) k.push(ln(x - 8, y + 30, x, y + 30, { c: AMBER, w: 2 })); }
  if (st.ns > 6) k.push(T(20 + 6 * 40 + 4, y + 4, `… ${st.ns}`, { a: 'start', c: INK }));
  k.push(T(20, y + 48, `${st.ns} in series × ${st.np} string${st.np > 1 ? 's' : ''} · cold Voc ${fmt(vocC, 0)} V`, { a: 'start', s: 10.5, c: INK }));
  const ix = 340; k.push(...MO.dots(`M300 ${y} L${ix - 8} ${y}`, { n: 2, dur: 1, r: 2.2, c: AMBER }), ...MO.dots(`M${ix + 74} ${y} L${ix + 118} ${y}`, { n: 2, dur: 0.8, r: 2.2, c: GREEN }), ...MO.dots(`M${ix + 166} ${y} L${ix + 210} ${y}`, { n: 2, dur: 0.8, r: 2.2, c: GREEN }));
  k.push(arrow(300, y, ix - 8, y, AMBER, 2), T(318, y - 8, 'DC', { c: AMBER, s: 10.5 }), sv('rect', { x: ix, y: y - 26, width: 74, height: 52, rx: 6, fill: '#465161', stroke: STEEL }), T(ix + 37, y + 4, 'inverter', { c: INK, s: 11 }),
    arrow(ix + 74, y, ix + 118, y, GREEN, 2), T(ix + 96, y - 8, 'AC', { c: GREEN, s: 10.5 }), sv('rect', { x: ix + 120, y: y - 18, width: 46, height: 36, rx: 4, fill: '#56657c', stroke: STEEL }), T(ix + 143, y + 4, 'meter', { s: 10.5, c: INK }),
    arrow(ix + 166, y, ix + 210, y, GREEN, 2), T(ix + 236, y + 4, 'grid', { c: INK }));
  k.push(ii(36, y - 40, 'pvpanel'), ii(260, y + 30, 'pvstring'), ii(ix + 37, y - 40, 'inverter'), ii(ix + 143, y - 32, 'meter'), ii(ix + 240, y - 18, 'grid'));
  return mk(600, 160, 'PV string, inverter and grid connection', k);
}

// =====================================================================
// STORAGE AND THE ENERGY BALANCE
// =====================================================================
const LOAD_P = {
  home: [{ n: 'Fridge-freezer', w: 150, h: 10, q: 1 }, { n: 'Lighting (LED)', w: 10, h: 5, q: 10 }, { n: 'Cooking', w: 2000, h: 1, q: 1 }, { n: 'Washing machine', w: 2000, h: 0.5, q: 1 }, { n: 'TV and computers', w: 120, h: 5, q: 2 }, { n: 'Heat pump (average)', w: 1200, h: 6, q: 0 }],
  farm: [{ n: 'Milking and cooling', w: 15000, h: 6, q: 1 }, { n: 'Workshop', w: 5000, h: 3, q: 1 }, { n: 'Lighting', w: 1500, h: 8, q: 1 }, { n: 'Pumps', w: 4000, h: 6, q: 2 }, { n: 'Houses', w: 400, h: 24, q: 4 }],
  utility: [{ n: 'Homes (average)', w: 310, h: 24, q: 20000 }, { n: 'Businesses', w: 8000, h: 10, q: 300 }],
};
const SEASON = { nuc: () => () => 1, wind: lat => m => 1 + 0.3 * Math.cos(2 * Math.PI * (m - (lat >= 0 ? 1 : 7)) / 12), hydro: lat => m => 1 + 0.35 * Math.cos(2 * Math.PI * (m - (lat >= 0 ? 1.5 : 7.5)) / 12), pv: lat => m => monthShape(lat, m) };
function balanceCard() {
  const st = state('en.bal', { scale: 'home', rows: LOAD_P.home.map(r => ({ ...r })), wind: false, hydro: false, pv: true, heat: 0 });
  const out = el('div'), ch = chartBox(), leg = el('div'), fig = figBox();
  const save = () => { store.set('en.bal', st); render(); };
  const ed = window.CMS.systems.rowsEditor(st.rows, [{ k: 'n', label: 'Load', type: 'text' }, { k: 'w', label: 'W each', type: 'num', w: '84px' }, { k: 'h', label: 'Hours/day', type: 'num', w: '78px' }, { k: 'q', label: 'Qty', type: 'num', w: '70px' }], save, { n: 'New load', w: 100, h: 1, q: 1 });
  const srcBox = el('div', { class: 'chips' });
  function srcChips() { srcBox.replaceChildren(...['pv', 'wind', 'hydro', 'nuc'].map(k => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(!!st[k]), text: `${{ pv: 'Solar', wind: 'Wind', hydro: 'Hydro', nuc: 'Nuclear' }[k]}${OUT[k] ? ': ' + etxt(OUT[k].kwh) + '/yr' : ''}`, onclick: () => { st[k] = !st[k]; srcChips(); save(); } }))); }
  function render() {
    const day = st.rows.reduce((a, r) => a + (+r.w || 0) * (+r.h || 0) * (+r.q || 0), 0) / 1000, year = day * 365, lat = OUT.pv?.lat ?? 51;
    const src = ['pv', 'wind', 'hydro', 'nuc'].filter(k => st[k] && OUT[k]), gen = src.reduce((a, k) => a + OUT[k].kwh, 0);
    const mo = m => src.reduce((a, k) => { const s = SEASON[k](lat), tot = Array.from({ length: 12 }, (_, i) => s(i + 1)).reduce((x, y) => x + y, 0); return a + OUT[k].kwh * s(m) / tot; }, 0);
    const months = Array.from({ length: 12 }, (_, i) => mo(i + 1)), dem = year / 12, short = months.filter(g => g < dem).length, worst = Math.min(...months.map(g => g - dem));
    store.set('en.daily', day);
    out.replaceChildren(tiles(tile('Demand', ...nrg(day), 'per day'), tile('Demand per year', ...nrg(year)), tile('Generation per year', ...nrg(gen), src.length ? src.map(k => OUT[k].label).join(' + ') : 'tick a source above'),
      tile('Cover', fmt(year ? gen / year * 100 : 0, 0), '%', 'generation ÷ demand over the year'), tile('Months short', String(short), 'of 12', short ? `worst month ${etxt(-worst)} short` : 'surplus every month')),
      !src.length ? note('Set up the Wind, Hydro or Solar tabs, then tick them here to compare with the demand.') : gen < year ? verdict('Generation is below demand over the year: the grid or another source must make up the rest.', 'warn') : short ? verdict('Enough over the year, but not every month: export the summer surplus and import in winter, or add a source that peaks in winter (wind, hydro).', 'warn') : verdict('Generation covers demand every month (on average): storage then only has to bridge days and nights.', 'good'));
    const big = Math.max(year, gen) >= 1e5 ? 1000 : 1, COL = { pv: 'var(--series-1)', wind: 'var(--series-3)', hydro: '#c58cff', nuc: '#ffb84d' };
    leg.replaceChildren(lineChart(ch.svg, [...src.map(k => { const s = SEASON[k](lat), tot = Array.from({ length: 12 }, (_, i) => s(i + 1)).reduce((x, y) => x + y, 0); return { label: { pv: 'Solar', wind: 'Wind', hydro: 'Hydro', nuc: 'Nuclear' }[k], color: COL[k], dash: '5 4', pts: Array.from({ length: 12 }, (_, i) => [i + 1, OUT[k].kwh * s(i + 1) / tot / big]) }; }),
      ...(src.length > 1 ? [{ label: 'All sources', color: GREEN, pts: months.map((g, i) => [i + 1, g / big]) }] : []), { label: 'Demand', color: 'var(--series-2)', pts: months.map((_, i) => [i + 1, dem / big]) }],
      { xlab: 'Month', ylab: big > 1 ? 'MWh per month' : 'kWh per month', unit: big > 1 ? 'MWh' : 'kWh', ylo: 0, H: 210, xfmt: m => MONTHS[Math.round(m) - 1] || '' }) || '');
    fig.replaceChildren(systemSvg(src, gen, year));
  }
  const sc = chips(st, 'scale', SCALES, () => { st.rows.splice(0, st.rows.length, ...LOAD_P[st.scale].map(r => ({ ...r }))); ed.rebuild(); save(); });
  document.addEventListener('en:out', () => { srcChips(); render(); });
  srcChips(); render();
  return card('Energy balance', 'demand against generation through the year', sc, h4('Loads'), ed.node, h4('Sources (from the other tabs)'), srcBox, fig, out, h4('Month by month'), ch.node, leg,
    note('Seasonal shapes are typical (solar peaks in summer; wind and hydro usually in winter in temperate climates): use your own monthly data where you have it.'));
}
function systemSvg(src, gen, year) {
  const k = [title(16, 18, 'How the parts connect')], y = 110, has = s => src.includes(s);
  const box = (x, yy, w, h, t, c = '#465161') => [sv('rect', { x, y: yy, width: w, height: h, rx: 8, fill: c, stroke: STEEL }), T(x + w / 2, yy + h / 2 + 4, t, { c: INK, s: 11 })];
  const srcs = [['pv', 'Solar', 44], ['wind', 'Wind', 104], ['hydro', 'Hydro', 164]];
  for (const [s, t, yy] of srcs) { k.push(box(20, yy - 18, 90, 36, t, has(s) ? '#2a4a70' : '#2c323b'), arrow(110, yy, 196, y, has(s) ? AMBER : '#4a515c', 1.6)); if (has(s)) k.push(...MO.dots(`M110 ${yy} L196 ${y}`, { n: 2, dur: 1.4, r: 2.2, c: AMBER })); }
  // energy flowing: to the loads always; to or from the grid by the balance; the battery charges and discharges in turn
  k.push(...MO.dots(`M310 ${y} L380 ${y}`, { n: 2, dur: 1.1, r: 2.2, c: GREEN }), ...MO.dots(gen > year ? `M310 ${y - 14} L380 50` : `M380 50 L310 ${y - 14}`, { n: 2, dur: 1.4, r: 2.2, c: BLUE }), ...MO.dots(`M249 ${y + 30} L249 ${y + 58} M261 ${y + 58} L261 ${y + 30}`, { n: 2, dur: 2.4, r: 2, c: GREEN }));
  k.push(box(200, y - 28, 110, 56, 'hybrid inverter'), box(220, y + 62, 70, 40, 'battery', '#3d5a3d'), arrow(255, y + 28, 255, y + 60, GREEN, 1.6), arrow(255, y + 60, 255, y + 28, GREEN, 1.6));
  k.push(arrow(310, y, 380, y, GREEN, 2), box(384, y - 22, 80, 44, 'loads'), arrow(310, y - 14, 380, 50, BLUE, 1.6), box(384, 30, 80, 40, 'grid / meter'), T(486, 54, gen > year ? 'export the surplus' : 'import the shortfall', { a: 'start', s: 10.5 }), T(486, y + 4, `${etxt(year)} a year`, { a: 'start', s: 10.5, c: INK }));
  k.push(ii(196, y - 40, 'hybridinv'), ii(306, y + 70, 'battbank'), ii(470, 22, 'grid'), ii(470, y - 28, 'loads'));
  return mk(600, 222, 'Energy system: sources, inverter, battery, loads and grid', k);
}
const BCHEM = { lfp: { name: 'LFP (lithium iron phosphate)', dod: 90, eff: 95, whkg: 110, cyc: 6000 }, nmc: { name: 'NMC (lithium-ion)', dod: 90, eff: 94, whkg: 150, cyc: 3500 }, lead: { name: 'Lead-acid (AGM / gel)', dod: 50, eff: 80, whkg: 35, cyc: 800 }, flow: { name: 'Flow battery (vanadium)', dod: 100, eff: 72, whkg: 15, cyc: 15000 } };
const BATT_P = { home: { day: 8, aut: 1, peak: 5, V: 48, chem: 'lfp' }, farm: { day: 150, aut: 1, peak: 60, V: 400, chem: 'lfp' }, utility: { day: 200000, aut: 0.5, peak: 50000, V: 1200, chem: 'lfp' } };
function batteryCard() {
  const st = state('en.batt', Object.assign({ scale: 'home', dod: '', eff: '' }, BATT_P.home));
  const I = { day: num(st.day, { min: 0.1 }), aut: num(st.aut, { min: 0.1 }), peak: num(st.peak, { min: 0.1 }), V: num(st.V, { min: 6 }), chem: sel(st.chem, Object.entries(BCHEM).map(([k, c]) => [k, c.name])), dod: num(st.dod, { min: 10, max: 100, placeholder: 'typical' }), eff: num(st.eff, { min: 50, max: 100, placeholder: 'typical' }) };
  const out = el('div'), fig = figBox();
  function render() {
    const c = BCHEM[st.chem], dod = +st.dod || c.dod, eff = +st.eff || c.eff, use = st.day * st.aut, nom = use / (dod / 100) / Math.sqrt(eff / 100), ah = nom * 1000 / st.V, crate = st.peak / nom, mass = nom * 1000 / c.whkg, years = c.cyc / 365 / Math.max(1, st.aut);
    out.replaceChildren(tiles(tile('Usable energy needed', ...nrg(use), `${st.aut} day${st.aut === 1 ? '' : 's'} of ${etxt(st.day)}`), tile('Nameplate capacity', ...nrg(nom), `at ${dod}% depth of discharge, ${eff}% round trip`), tile('Capacity at system voltage', fmt(ah, ah < 1000 ? 0 : 0), 'Ah', `at ${st.V} V`),
      tile('Peak power', ...pwr(st.peak), `${fmt(crate, 2)} C`), tile('Battery mass', ...(mass >= 1000 ? [fmt(mass / 1000, 1), 't'] : [fmt(mass, 0), 'kg']), `${c.whkg} Wh/kg pack`), tile('Life', fmt(Math.min(years, 25), 0), 'years', `about ${fmt(c.cyc)} cycles at this depth`)),
      crate > 1 ? verdict(`Peak power is ${fmt(crate, 1)} times the capacity per hour (C-rate): check the battery and inverter can deliver it, or add capacity.`, 'warn') : null,
      st.chem === 'lead' && dod > 50 ? verdict('Lead-acid cycled below 50% wears out quickly.', 'warn') : null);
    const k = [title(16, 18, 'Bank: usable and reserved capacity')], W = 600, bx = 30, bw = 440, by = 50, bh = 52, uw = bw * dod / 100;
    k.push(sv('rect', { x: bx, y: by, width: bw, height: bh, rx: 8, fill: '#2c323b', stroke: STEEL }), sv('rect', { x: bx, y: by, width: uw, height: bh, rx: 8, fill: GREEN, 'fill-opacity': 0.55 }), sv('rect', { x: bx + bw, y: by + 16, width: 10, height: 20, rx: 2, fill: STEEL }),
      T(bx + uw / 2, by + 31, `usable ${etxt(nom * dod / 100)}`, { c: '#0d0f12', w: 700 }), T(bx + uw + (bw - uw) / 2, by + 31, bw - uw > 96 ? 'kept in reserve' : '', { c: INK, s: 10.5 }), bw - uw <= 96 && dod < 100 ? T(bx + bw, by - 8, `${100 - dod}% kept in reserve`, { a: 'end', s: 10.5 }) : null, T(bx, by + bh + 22, `nameplate ${etxt(nom)} · ${fmt(ah, 0)} Ah at ${st.V} V · ${fmt(crate, 2)} C at peak`, { a: 'start', c: INK }), T(bx, by + bh + 40, `round trip: ${eff}% of what goes in comes back out`, { a: 'start', s: 10.5 }));
    k.push(ii(bx + bw + 30, by + 26, 'battbank'), ii(bx + 14, by - 14, 'dod'));
    fig.replaceChildren(mk(W, 150, 'Battery bank capacity', k));
  }
  bind('en.batt', st, I, render); render();
  const useBal = el('button', { type: 'button', class: 'ghost sy-btn', text: 'Use the daily demand from Energy balance', onclick: () => { const d = store.get('en.daily', null); if (d) { st.day = Math.round(d * 10) / 10; I.day.value = st.day; store.set('en.batt', st); render(); } } });
  return card('Battery storage', 'capacity, power and life', scaleRow('en.batt', st, I, BATT_P, render), useBal,
    controls(field('Energy to store per day (kWh)', I.day), field('Days of autonomy', I.aut, '0.5 = overnight only'), field('Peak power (kW)', I.peak), field('System voltage (V)', I.V), field('Chemistry', I.chem), field('Depth of discharge (%)', I.dod, 'blank = typical'), field('Round-trip efficiency (%)', I.eff, 'blank = typical')),
    fig, out, note('Nameplate = usable ÷ depth of discharge, with half the round-trip loss on the way out. Cycle life is typical at the stated depth; heat and high C-rates shorten it.'));
}

// =====================================================================
// COST AND PAYBACK
// =====================================================================
const COST_P = {
  home: { capex: 7500, om: 1, price: 0.25, self: 50, exp: 0.12, infl: 3, disc: 4, life: 25, deg: 0.5, co2: 0.2 },
  farm: { capex: 250000, om: 1.5, price: 0.2, self: 70, exp: 0.08, infl: 3, disc: 6, life: 25, deg: 0.5, co2: 0.2 },
  utility: { capex: 40000000, om: 2, price: 0.07, self: 0, exp: 0.07, infl: 2, disc: 7, life: 30, deg: 0.4, co2: 0.2 },
};
function costCard() {
  const st = state('en.cost', Object.assign({ scale: 'home', src: 'pv', kwh: 3500 }, COST_P.home));
  const I = { kwh: num(st.kwh, { min: 0 }), capex: num(st.capex, { min: 0 }), om: num(st.om, { min: 0 }), price: num(st.price, { min: 0 }), self: num(st.self, { min: 0, max: 100 }), exp: num(st.exp, { min: 0 }), infl: num(st.infl), disc: num(st.disc, { min: 0 }), life: num(st.life, { min: 1, step: 1 }), deg: num(st.deg, { min: 0, max: 5 }), co2: num(st.co2, { min: 0 }) };
  const out = el('div'), ch = chartBox(), srcBox = el('div');
  const energy = () => st.src !== 'own' && OUT[st.src] ? OUT[st.src].kwh : st.kwh;
  function render() {
    const E0 = energy(), flows = [], cum = [[0, -st.capex]]; let c = -st.capex, npv = -st.capex, pay = null, disE = 0, disC = st.capex;
    for (let y = 1; y <= st.life; y++) {
      const E = E0 * (1 - st.deg / 100) ** (y - 1), g = (1 + st.infl / 100) ** (y - 1), val = E * (st.self / 100 * st.price + (1 - st.self / 100) * st.exp) * g, om = st.capex * st.om / 100 * g, cf = val - om, d = (1 + st.disc / 100) ** y;
      flows.push(cf); const prev = c; c += cf; cum.push([y, c]); npv += cf / d; disE += E / d; disC += om / d; if (pay == null && c >= 0) pay = y - 1 + (-prev) / (c - prev || 1);
    }
    const irrF = r => -st.capex + flows.reduce((a, f, i) => a + f / (1 + r) ** (i + 1), 0); let lo = -0.99, hi = 1, irr = null; if (irrF(lo) > 0 && irrF(hi) < 0) { for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; irrF(m) > 0 ? lo = m : hi = m; } irr = (lo + hi) / 2; }
    const lcoe = disC / disE, co2y = E0 * st.co2 / 1000;
    out.replaceChildren(tiles(tile('Energy in year 1', ...nrg(E0), st.src !== 'own' && OUT[st.src] ? OUT[st.src].label : 'entered'), tile('Saving in year 1', money(flows[0] || 0), '', `${st.self}% used on site, the rest exported`), tile('Simple payback', pay == null ? 'never' : fmt(pay, 1), pay == null ? '' : 'years', `within ${st.life} years`),
      tile('Net present value', money(npv), '', `at ${st.disc}% discount rate`), tile('Return (IRR)', irr == null ? '—' : fmt(irr * 100, 1), irr == null ? '' : '%'), tile('Cost per kWh (LCOE)', fmt(lcoe, 3), '', 'lifetime cost ÷ lifetime energy, discounted'),
      tile('CO₂ avoided', fmt(co2y, co2y < 10 ? 2 : 0), 't per year', `${fmt(co2y * st.life, 0)} t over ${st.life} years at ${st.co2} kg/kWh`)),
      pay == null ? verdict('It does not pay back within its life at these figures.', 'bad') : npv < 0 ? verdict('Pays back, but the return is below the discount rate (negative NPV).', 'warn') : verdict(`Pays back in about ${fmt(pay, 1)} years with a positive NPV.`, 'good'));
    const big = Math.abs(st.capex) >= 1e6 ? 1e6 : Math.abs(st.capex) >= 1e4 ? 1000 : 1;
    lineChart(ch.svg, [{ label: 'Cumulative cash', pts: cum.map(([y, v]) => [y, v / big]), fill: true, color: 'var(--series-3)' }], { xlab: 'Year', ylab: big === 1e6 ? 'Cash (millions)' : big === 1000 ? 'Cash (thousands)' : 'Cash', ylo: Math.min(...cum.map(p => p[1])) / big, H: 210, hlines: [{ y: 0, label: 'break-even', color: '#7d8a9c' }], points: pay != null ? [{ x: pay, y: 0, label: `payback ${fmt(pay, 1)} yr` }] : [] });
    srcBox.replaceChildren(controls(st.src === 'own' ? field('Energy per year (kWh)', I.kwh) : null, field('Install cost', I.capex, 'any currency'), field('Running cost (% of install / yr)', I.om), field('Electricity price (per kWh)', I.price), field('Used on site (%)', I.self), field('Export price (per kWh)', I.exp),
      field('Price rise (% / yr)', I.infl), field('Discount rate (%)', I.disc), field('Life (years)', I.life), field('Output loss (% / yr)', I.deg), field('Grid CO₂ (kg/kWh)', I.co2, 'UK about 0.2')));
  }
  bind('en.cost', st, I, render);
  const src = chips(st, 'src', [['pv', 'Solar tab'], ['wind', 'Wind tab'], ['hydro', 'Hydro tab'], ['nuc', 'Nuclear tab'], ['own', 'Enter energy']], () => { store.set('en.cost', st); render(); });
  document.addEventListener('en:out', render);
  render();
  return card('Cost and payback', 'savings, payback, NPV, cost per kWh and CO₂', scaleRow('en.cost', st, I, COST_P, render), src, srcBox, out, h4('Cumulative cash flow'), ch.node,
    note('Saving = energy × (share used on site × electricity price + share exported × export price), rising with prices and falling with output loss. NPV and LCOE discount future years. Grants, tax and finance costs are not included.'));
}
function compareCard() {
  return card('Typical figures by source', 'for a first comparison', table(['Source', 'Capacity factor', 'Life (yr)', 'Typical scale'], [
    ['Solar PV (UK)', '9–11%', '25–35', '3 kW roof to 100 MW+'], ['Solar PV (sunny regions)', '18–25%', '25–35', ''], ['Onshore wind', '25–35%', '20–25', '1 kW to 6 MW per turbine'], ['Offshore wind', '40–50%', '25', '8–15 MW per turbine'],
    ['Small wind (urban)', '5–15%', '15–20', ''], ['Run-of-river hydro', '35–60%', '40–80', '1 kW to 50 MW'], ['Storage hydro / dam', '30–50%', '80+', 'to GW'], ['Nuclear (large)', '80–93%', '60–80', '1–1.6 GW per reactor'], ['Nuclear (small modular)', '90–95%', '60', '50–300 MW'], ['Battery (LFP)', 'n/a', '10–15', 'kWh to GWh']]),
    note('Ranges from published industry statistics; individual sites vary widely.'));
}

// ---------- reference cards ----------
function roughCard() {
  return card('Ground roughness for wind', 'roughness length z₀', table(['Terrain', 'z₀ (m)', 'Wind at 50 m from 10 m'], ROUGH.map(([z, n]) => [n, z, `× ${fmt(Math.log(50 / z) / Math.log(10 / z), 2)}`])), note('Log wind profile over flat, uniform ground; hills, buildings and trees near the turbine add turbulence that the log law does not capture.'));
}
function beaufortCard() {
  const B = [[0, 'Calm', 0, 0.2], [1, 'Light air', 0.3, 1.5], [2, 'Light breeze', 1.6, 3.3], [3, 'Gentle breeze', 3.4, 5.4], [4, 'Moderate breeze', 5.5, 7.9], [5, 'Fresh breeze', 8, 10.7], [6, 'Strong breeze', 10.8, 13.8], [7, 'Near gale', 13.9, 17.1], [8, 'Gale', 17.2, 20.7], [9, 'Strong gale', 20.8, 24.4], [10, 'Storm', 24.5, 28.4], [11, 'Violent storm', 28.5, 32.6], [12, 'Hurricane force', 32.7, '']];
  return card('Beaufort scale', 'wind speed at 10 m', table(['Force', 'Description', 'm/s', 'mph'], B.map(([f, d, a, b]) => [f, d, b === '' ? `≥ ${a}` : `${a}–${b}`, b === '' ? `≥ ${fmt(a * 2.237, 0)}` : `${fmt(a * 2.237, 0)}–${fmt(b * 2.237, 0)}`])));
}
function turbineTableCard() {
  return card('Hydro turbines', 'usual head, flow and efficiency', table(['Turbine', 'Head (m)', 'Flow (m³/s)', 'Peak efficiency'], TURB.map(t => [t.name, `${t.h[0]}–${t.h[1]}`, `${t.q[0]}–${t.q[1]}`, `${fmt(t.eff * 100, 0)}%`])), note('Envelopes overlap: the maker chooses the runner from the specific speed. Small machines are a few points less efficient.'));
}
function sunTableCard() {
  return card('Peak sun hours', 'yearly average at the best fixed tilt', table(['Region', 'Latitude', 'Sun hours / day', 'kWh per kWp / yr (after 14% losses)'], LOCS.filter(l => l[2] != null).map(l => [l[1], `${l[2]}°`, fmt(l[3], 1), fmt(l[3] * 365 * 0.86, 0)])), note('Regional typical values; local figures vary with climate and altitude. Use PVGIS or a similar database for a real site.'));
}
function pipeTableCard() {
  return card('Penstock pipe materials', 'roughness and pressure wave speed', table(['Material', 'Roughness ε (mm)', 'Wave speed a (m/s)'], Object.values(PIPES).map(p => [p.name, p.e, p.a])), note('Wave speed sets the surge pressure when flow is stopped: Δh = a·v/g. Plastic pipes have lower wave speeds, so lower surge.'));
}

// ---------- assemble ----------
$('#view-wind').replaceChildren(grid(col(windCard()), col(roughCard(), beaufortCard())));
$('#view-hydro').replaceChildren(grid(col(hydroCard()), col(flowCard())));
$('#view-solar').replaceChildren(grid(col(pvCard()), col(stringCard())));
$('#view-store').replaceChildren(grid(col(balanceCard()), col(batteryCard())));
$('#view-payback').replaceChildren(grid(col(costCard()), col(compareCard())));
window.CMS.energy = { publish, OUT, windCalc, hydroCalc, pvCalc, gamma, refCards: () => [turbineTableCard(), pipeTableCard(), sunTableCard()] };
})();
