/* Aerodynamics mode: ISA atmosphere and airspeeds, wing geometry, lift and drag, propellers, multirotor hover,
   jet and rocket thrust, and aircraft performance (stall, take-off, turns, V–n, climb, glide, range).
   Standard textbook relations (Anderson, Raymer, McCormick); results are first estimates for sizing. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const G0 = 9.80665, R = 287.05287, GAM = 1.4, P0 = 101325, T0 = 288.15, RHO0 = 1.225, A0 = 340.294;
const D2R = Math.PI / 180;

// ---------- ISA (geopotential altitude, m; dT = deviation from ISA, K) ----------
function isaP(h) {
  if (h <= 11000) return P0 * ((T0 - 0.0065 * h) / T0) ** (G0 / (0.0065 * R));
  if (h <= 20000) return 22632.06 * Math.exp(-G0 * (h - 11000) / (R * 216.65));
  return 5474.889 * (216.65 / (216.65 + 0.001 * (h - 20000))) ** (G0 / (0.001 * R));
}
const isaT = h => h <= 11000 ? T0 - 0.0065 * h : h <= 20000 ? 216.65 : 216.65 + 0.001 * (h - 20000);
function isa(h, dT = 0) {
  h = Math.max(-2000, Math.min(32000, h));
  const T = isaT(h) + dT, p = isaP(h), rho = p / (R * T), a = Math.sqrt(GAM * R * T), mu = 1.458e-6 * T ** 1.5 / (T + 110.4);
  return { h, T, p, rho, a, mu, nu: mu / rho, sigma: rho / RHO0, delta: p / P0, theta: T / T0 };
}
function densityAlt(rho) { let lo = -2000, hi = 32000; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (isa(m).rho > rho) lo = m; else hi = m; } return (lo + hi) / 2; }

// ---------- units ----------
const SPD = { kt: [0.514444, 'kt'], ms: [1, 'm/s'], kmh: [1 / 3.6, 'km/h'], mph: [0.44704, 'mph'] };
const spdSel = v => sel(v, Object.entries(SPD).map(([k, [, n]]) => [k, n]));
const toMS = (v, u) => v * SPD[u][0], fromMS = (v, u) => v / SPD[u][0];
const altM = (v, u) => u === 'ft' ? v * 0.3048 : v;
const altSel = v => sel(v, [['m', 'm'], ['ft', 'ft']]);
const sp = (ms, u) => `${fmt(fromMS(ms, u), fromMS(ms, u) < 10 ? 2 : 1)} ${SPD[u][1]}`;
const kt = ms => `${fmt(ms / 0.514444, 0)} kt`;
const pwr = w => Math.abs(w) >= 1e6 ? `${fmt(w / 1e6, 2)} MW` : Math.abs(w) >= 1000 ? `${fmt(w / 1000, 2)} kW` : `${fmt(w, 0)} W`;
const force = n => Math.abs(n) >= 1e4 ? `${fmt(n / 1000, 2)} kN` : `${fmt(n, n < 10 ? 2 : 0)} N`;
const oswald = AR => Math.min(0.95, Math.max(0.5, 1.78 * (1 - 0.045 * AR ** 0.68) - 0.64)); // Raymer, straight wing
const atmFields = (I, hint) => [field('Altitude', I.alt, hint || 'pressure altitude'), field('Unit', I.au), field('ISA deviation (°C)', I.dT, 'e.g. +15 on a hot day')];
const atmInputs = st => ({ alt: num(st.alt), au: altSel(st.au), dT: num(st.dT) });

// ---------- drawing style: soft gradients, rounded shapes, draw-in on first show ----------
let gid = 0;
function grad(id, c1, c2, vertical = true) { return sv('linearGradient', { id, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 }, sv('stop', { offset: '0%', 'stop-color': c1 }), sv('stop', { offset: '100%', 'stop-color': c2 })); }
const INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';

// ===================== Atmosphere & airspeed =====================
function isaCard() {
  const st = state('aero.isa', { alt: 1500, au: 'm', dT: 0 });
  const I = atmInputs(st), out = el('div'), ch = chartBox();
  function render() {
    const h = altM(+st.alt || 0, st.au), A = isa(h, +st.dT || 0), da = densityAlt(A.rho);
    out.replaceChildren(tiles(
      tile('Temperature', fmt(A.T - 273.15, 1), '°C', `${fmt(A.T, 2)} K · ISA ${fmt(isaT(A.h) - 273.15, 1)} °C`),
      tile('Pressure', fmt(A.p / 100, 1), 'hPa', `${fmt(A.p / 3386.39, 2)} inHg · δ ${fmt(A.delta, 4)}`),
      tile('Density', fmt(A.rho, 4), 'kg/m³', `σ ${fmt(A.sigma, 4)}`),
      tile('Speed of sound', fmt(A.a, 1), 'm/s', kt(A.a)),
      tile('Density altitude', fmt(st.au === 'ft' ? da / 0.3048 : da, 0), st.au, +st.dT ? `${fmt((da - A.h) / (st.au === 'ft' ? 0.3048 : 1), 0)} ${st.au} from pressure altitude` : 'equals pressure altitude in ISA'),
      tile('Kinematic viscosity', fmt(A.nu * 1e5, 3), '×10⁻⁵ m²/s', `μ ${fmt(A.mu * 1e5, 4)} ×10⁻⁵ Pa·s`)),
      h !== altM(+st.alt || 0, st.au) ? verdict('The ISA model here covers −2 to 32 km.', 'warn') : null);
    const pts = k => Array.from({ length: 41 }, (_, i) => { const z = i * 500; return [z / 1000, isa(z, +st.dT || 0)[k]]; });
    const leg = lineChart(ch.svg, [{ label: 'Density ratio σ', pts: pts('sigma') }, { label: 'Pressure ratio δ', pts: pts('delta') }, { label: 'Temperature ratio θ', pts: pts('theta') }],
      { xlab: 'Altitude (km)', ylab: 'Ratio to sea level', ylo: 0, marks: [{ x: A.h / 1000, label: 'you' }], H: 220 });
    ch.node.querySelector('.legend')?.remove(); if (leg) ch.node.append(leg);
  }
  bind('aero.isa', st, I, render); render();
  return card('ISA atmosphere', 'temperature, pressure, density, density altitude', controls(...atmFields(I)), out, ch.node,
    note('International Standard Atmosphere (ICAO / ISO 2533): 15 °C and 1013.25 hPa at sea level, −6.5 °C per km to 11 km. A temperature deviation changes density at the same pressure altitude.'));
}

function airspeedCard() {
  const st = state('aero.as', { v: 120, kind: 'cas', u: 'kt', alt: 5000, au: 'ft', dT: 0 });
  const I = { v: num(st.v, { min: 0 }), kind: sel(st.kind, [['cas', 'IAS / CAS'], ['eas', 'EAS'], ['tas', 'TAS'], ['mach', 'Mach']]), u: spdSel(st.u), ...atmInputs(st) };
  const out = el('div');
  function render() {
    const A = isa(altM(+st.alt || 0, st.au), +st.dT || 0); let M, v = +st.v || 0;
    if (st.kind === 'mach') M = v;
    else {
      const ms = toMS(v, st.u);
      if (st.kind === 'cas') { const qc = P0 * ((1 + 0.2 * (ms / A0) ** 2) ** 3.5 - 1); M = Math.sqrt(5 * ((qc / A.p + 1) ** (2 / 7) - 1)); }
      else if (st.kind === 'eas') M = ms / Math.sqrt(A.sigma) / A.a;
      else M = ms / A.a;
    }
    const tas = M * A.a, eas = tas * Math.sqrt(A.sigma), qc = A.p * ((1 + 0.2 * M * M) ** 3.5 - 1), cas = A0 * Math.sqrt(5 * ((qc / P0 + 1) ** (2 / 7) - 1)), q = 0.5 * A.rho * tas * tas;
    const u = st.u === 'ms' || st.kind === 'mach' ? (st.u === 'ms' ? 'ms' : st.u) : st.u;
    out.replaceChildren(tiles(
      tile('Calibrated (CAS)', fmt(fromMS(cas, u), 1), SPD[u][1], 'IAS with no instrument error'), tile('Equivalent (EAS)', fmt(fromMS(eas, u), 1), SPD[u][1]),
      tile('True airspeed (TAS)', fmt(fromMS(tas, u), 1), SPD[u][1], `${fmt(tas, 1)} m/s · ${fmt(tas * 3.6, 0)} km/h`), tile('Mach number', fmt(M, 3), '', `a = ${fmt(A.a, 1)} m/s`),
      tile('Dynamic pressure q', fmt(q, 0), 'Pa', '½ρV²'), tile('Impact pressure qc', fmt(qc, 0), 'Pa', 'what the pitot senses')),
      M >= 1 ? verdict('Supersonic: these relations assume subsonic flow (a normal shock forms ahead of the pitot).', 'bad') : M > 0.7 ? verdict('Transonic region: compressibility and drag rise become important.', 'warn') : null);
  }
  bind('aero.as', st, I, render); render();
  return card('Airspeed converter', 'IAS / CAS, EAS, TAS, Mach', controls(field('Speed', I.v), field('Type', I.kind), field('Unit', I.u), ...atmFields(I)), out,
    note('Compressible (subsonic) pitot relations. TAS = EAS / √σ. IAS equals CAS once the instrument and position errors are corrected.'));
}

function reynoldsCard() {
  const st = state('aero.re', { v: 25, u: 'ms', L: 250, fluid: 'air', alt: 0, au: 'm', dT: 0, Sw: 0.5 });
  const I = { v: num(st.v, { min: 0 }), u: spdSel(st.u), L: num(st.L, { min: 0.01 }), fluid: sel(st.fluid, [['air', 'Air (ISA)'], ['water', 'Water 20 °C']]), Sw: num(st.Sw, { min: 0 }), ...atmInputs(st) };
  const out = el('div');
  function render() {
    const air = st.fluid === 'air', A = isa(altM(+st.alt || 0, st.au), +st.dT || 0), nu = air ? A.nu : 1.004e-6, rho = air ? A.rho : 998.2;
    const V = toMS(+st.v || 0, st.u), L = (+st.L || 0) / 1000, Re = V * L / nu;
    const cfl = 1.328 / Math.sqrt(Re), cft = 0.455 / Math.log10(Re) ** 2.58, q = 0.5 * rho * V * V;
    const regime = Re < 1e5 ? 'very low Re: thick laminar layers, separation bubbles likely' : Re < 5e5 ? 'low Re (model aircraft, small UAVs): laminar flow, choose a low-Re aerofoil' : Re < 5e6 ? 'transition range: depends on surface finish and turbulence' : 'turbulent boundary layer over most of the surface';
    out.replaceChildren(tiles(
      tile('Reynolds number', Re >= 1e4 ? `${fmt(Re / 1e6, 3)}` : fmt(Re, 0), Re >= 1e4 ? '×10⁶' : '', regime),
      tile('Skin friction Cf (laminar)', fmt(cfl * 1000, 3), '×10⁻³', 'Blasius 1.328/√Re'), tile('Skin friction Cf (turbulent)', fmt(cft * 1000, 3), '×10⁻³', 'Schlichting 0.455/(log Re)^2.58'),
      +st.Sw ? tile('Friction drag (turbulent)', force(cft * q * st.Sw), '', `laminar ${force(cfl * q * st.Sw)} · wetted ${st.Sw} m²`) : null));
  }
  bind('aero.re', st, I, render); render();
  return card('Reynolds number and skin friction', 'flat-plate boundary layer', controls(field('Speed', I.v), field('Unit', I.u), field('Length / chord (mm)', I.L), field('Fluid', I.fluid), field('Wetted area (m²)', I.Sw, 'optional'), ...atmFields(I)), out,
    note('Re = V·L/ν. Flat-plate friction for a smooth surface over the whole length; real surfaces trip to turbulent earlier (roughness, steps, rivets, bugs).'));
}

function pitotCard() {
  const st = state('aero.pitot', { dp: 400, pu: 'pa', Tc: 15, ph: 1013.25 });
  const PU = { pa: [1, 'Pa'], mbar: [100, 'mbar'], mmh2o: [9.80665, 'mm H₂O'], inh2o: [249.089, 'in H₂O'] };
  const I = { dp: num(st.dp, { min: 0 }), pu: sel(st.pu, Object.entries(PU).map(([k, [, n]]) => [k, n])), Tc: num(st.Tc), ph: num(st.ph, { min: 100 }) };
  const out = el('div');
  function render() {
    const dp = (+st.dp || 0) * PU[st.pu][0], p = st.ph * 100, T = st.Tc + 273.15, rho = p / (R * T), a = Math.sqrt(GAM * R * T);
    const vi = Math.sqrt(2 * dp / rho), M = Math.sqrt(5 * ((dp / p + 1) ** (2 / 7) - 1)), vc = M * a;
    out.replaceChildren(tiles(tile('Air speed', fmt(vc, 2), 'm/s', `${fmt(vc * 3.6, 1)} km/h · ${kt(vc)}`), tile('Incompressible estimate', fmt(vi, 2), 'm/s', `√(2Δp/ρ), ${fmt((vi / vc - 1) * 100, 1)}% different`), tile('Air density', fmt(rho, 4), 'kg/m³'), tile('Mach', fmt(M, 3))));
  }
  bind('aero.pitot', st, I, render); render();
  return card('Pitot-static / wind tunnel speed', 'speed from a measured pressure difference', controls(field('Pitot Δp (total − static)', I.dp), field('Unit', I.pu), field('Air temperature (°C)', I.Tc), field('Static pressure (hPa)', I.ph)), out,
    note('For a manometer reading in a wind tunnel or a duct traverse. Above about Mach 0.3 use the compressible value.'));
}

// ===================== Wings, lift & drag =====================
function planformSvg(b, cr, ct, sweep, mac, ymac, xmac) {
  const s = sv('svg', { viewBox: '0 0 600 240', role: 'img', 'aria-label': 'Wing planform', class: 'aero-fig' }), id = 'wg' + (++gid);
  const half = b / 2, xTipLE = half * Math.tan(sweep * D2R), maxX = Math.max(cr, xTipLE + ct), sc = Math.min(520 / half, 190 / maxX), ox = 50, oy = 24;
  const P = (y, x) => `${ox + y * sc},${oy + x * sc}`;
  const k = [sv('defs', {}, grad(id, 'rgba(90,160,255,.38)', 'rgba(90,160,255,.10)'))];
  k.push(sv('line', { x1: ox, y1: 8, x2: ox, y2: 232, stroke: DIM, 'stroke-dasharray': '6 4 1 4', 'stroke-width': 1 }), sv('text', { x: ox - 6, y: 16, 'text-anchor': 'end', fill: DIM, 'font-size': 11, text: '℄' }));
  k.push(sv('polygon', { points: [P(0, 0), P(half, xTipLE), P(half, xTipLE + ct), P(0, cr)].join(' '), fill: `url(#${id})`, stroke: '#7fb2ff', 'stroke-width': 2, 'stroke-linejoin': 'round', class: 'draw', pathLength: 1 }));
  // quarter-chord line and MAC
  k.push(sv('line', { x1: ox, y1: oy + cr / 4 * sc, x2: ox + half * sc, y2: oy + (xTipLE + ct / 4) * sc, stroke: '#fbb315', 'stroke-width': 1.5, 'stroke-dasharray': '7 5' }));
  k.push(sv('line', { x1: ox + ymac * sc, y1: oy + xmac * sc, x2: ox + ymac * sc, y2: oy + (xmac + mac) * sc, stroke: '#5fd38d', 'stroke-width': 3, 'stroke-linecap': 'round' }),
    sv('circle', { cx: ox + ymac * sc, cy: oy + (xmac + mac / 4) * sc, r: 5, fill: '#5fd38d', stroke: 'var(--surface-1)', 'stroke-width': 2 }));
  const lab = (x, y, t, c, a = 'start') => sv('text', { x, y, fill: c || DIM, 'font-size': 11.5, 'text-anchor': a, text: t });
  k.push(lab(ox + 6, oy + cr * sc + 16, `root ${fmt(cr * 1000, 0)} mm`), lab(ox + half * sc, oy + (xTipLE + ct) * sc + 16, `tip ${fmt(ct * 1000, 0)} mm`, DIM, 'end'));
  s.append(...k); return s;
}
function geometryCard() {
  const st = state('aero.geo', { b: 2.4, cr: 300, ct: 180, sw: 5 });
  const I = { b: num(st.b, { min: 0.01 }), cr: num(st.cr, { min: 1 }), ct: num(st.ct, { min: 0 }), sw: num(st.sw, { min: -60, max: 70 }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap' }), legend = el('div', { class: 'legend th-legend' });
  function render() {
    const b = +st.b, cr = st.cr / 1000, ct = st.ct / 1000, lam = ct / cr, S = b * (cr + ct) / 2, AR = b * b / S;
    const mac = 2 / 3 * cr * (1 + lam + lam * lam) / (1 + lam), ymac = b / 6 * (1 + 2 * lam) / (1 + lam), xmac = ymac * Math.tan(st.sw * D2R);
    const swn = n => Math.atan(Math.tan(st.sw * D2R) - 4 * n * (1 - lam) / (AR * (1 + lam))) / D2R;
    out.replaceChildren(tiles(tile('Wing area', fmt(S, 3), 'm²', `${fmt(S * 10.7639, 2)} ft²`), tile('Aspect ratio', fmt(AR, 2), '', 'b²/S'), tile('Taper ratio', fmt(lam, 2), '', '0.4–0.5 gives near-elliptic lift on a straight wing'),
      tile('Mean aerodynamic chord', fmt(mac * 1000, 0), 'mm', `at ${fmt(ymac * 1000, 0)} mm from the centreline`), tile('MAC leading edge', fmt(xmac * 1000, 0), 'mm', 'aft of the root leading edge'),
      tile('Quarter-chord sweep', fmt(swn(0.25), 1), '°', `half-chord ${fmt(swn(0.5), 1)}°`), tile('Oswald factor (estimate)', fmt(oswald(AR), 2), '', 'Raymer, straight wing')));
    const first = !fig.firstChild; fig.replaceChildren(planformSvg(b, cr, ct, +st.sw, mac, ymac, xmac)); if (first) fig.classList.add('animate');
    legend.replaceChildren(el('span', {}, el('i', { class: 'swatch', style: 'border-color:#5fd38d' }), `MAC ${fmt(mac * 1000, 0)} mm`), el('span', {}, el('i', { class: 'swatch dot', style: 'border-color:#5fd38d' }), '25% MAC: typical CG and aerodynamic centre'), el('span', {}, el('i', { class: 'swatch', style: 'border-color:#fbb315;border-top-style:dashed' }), 'quarter-chord line'));
  }
  bind('aero.geo', st, I, render); render();
  return card('Wing geometry', 'area, aspect ratio, MAC, sweep', controls(field('Span (m)', I.b, 'tip to tip'), field('Root chord (mm)', I.cr), field('Tip chord (mm)', I.ct), field('Leading-edge sweep (°)', I.sw)), fig, legend, out);
}

function liftDragCard() {
  const st = state('aero.ld', { m: 12, S: 0.62, AR: 9.3, e: '', cd0: 0.03, v: 22, u: 'ms', alt: 0, au: 'm', dT: 0 });
  const I = { m: num(st.m, { min: 0.01 }), S: num(st.S, { min: 0.001 }), AR: num(st.AR, { min: 1 }), e: num(st.e, { min: 0.3, max: 1, placeholder: 'estimate' }), cd0: num(st.cd0, { min: 0.003 }), v: num(st.v, { min: 0.1 }), u: spdSel(st.u), ...atmInputs(st) };
  const out = el('div'), ch = chartBox();
  function render() {
    const A = isa(altM(+st.alt || 0, st.au), +st.dT || 0), W = st.m * G0, e = +st.e || oswald(st.AR), k = 1 / (Math.PI * e * st.AR), V = toMS(st.v, st.u);
    const at = v => { const q = 0.5 * A.rho * v * v, CL = W / (q * st.S), Di = q * st.S * k * CL * CL, Dp = q * st.S * st.cd0; return { q, CL, Di, Dp, D: Di + Dp }; };
    const r = at(V), LDmax = 0.5 / Math.sqrt(k * st.cd0), Vmd = Math.sqrt(2 * W / (A.rho * st.S) * Math.sqrt(k / st.cd0)), Vmp = Vmd / 3 ** 0.25;
    out.replaceChildren(tiles(tile('Lift coefficient CL', fmt(r.CL, 3), '', 'for level flight at this speed'), tile('Drag', force(r.D), '', `parasite ${force(r.Dp)} · induced ${force(r.Di)}`), tile('L/D', fmt(W / r.D, 1), '', `best ${fmt(LDmax, 1)} at ${sp(Vmd, st.u)}`),
      tile('Power required', pwr(r.D * V), '', 'drag × speed (before propeller losses)'), tile('Min-drag speed', sp(Vmd, st.u), '', 'best glide / best range (jet)'), tile('Min-power speed', sp(Vmp, st.u), '', 'min sink / best endurance (prop)'),
      tile('Oswald factor e', fmt(e, 2), '', st.e ? 'your value' : 'Raymer estimate from AR')),
      r.CL > 1.4 ? verdict(`CL ${fmt(r.CL, 2)} is above what most wings reach without flaps: this speed is probably below the stall.`, 'bad') : null);
    const vs = []; for (let v = Math.max(0.45 * Vmd, 0.5); v <= 2.4 * Vmd; v += Vmd / 40) vs.push(v);
    const leg = lineChart(ch.svg, [{ label: 'Total drag', pts: vs.map(v => [fromMS(v, st.u), at(v).D]) }, { label: 'Induced', pts: vs.map(v => [fromMS(v, st.u), at(v).Di]), dash: '5 4' }, { label: 'Parasite', pts: vs.map(v => [fromMS(v, st.u), at(v).Dp]), dash: '2 3' }],
      { xlab: `Speed (${SPD[st.u][1]})`, ylab: 'Drag (N)', unit: 'N', ylo: 0, marks: [{ x: fromMS(Vmd, st.u), label: 'min drag' }], points: [{ x: fromMS(V, st.u), y: r.D, label: 'you' }], H: 230 });
    ch.node.querySelector('.legend')?.remove(); if (leg) ch.node.append(leg);
  }
  bind('aero.ld', st, I, render); render();
  return card('Lift and drag in level flight', 'drag polar CD = CD0 + CL²/(π·e·AR)', controls(field('Mass (kg)', I.m), field('Wing area (m²)', I.S), field('Aspect ratio', I.AR), field('Oswald e', I.e, 'blank = estimate'), field('CD0 (zero-lift drag)', I.cd0, '0.02 clean – 0.05 draggy'), field('Speed', I.v), field('Unit', I.u), ...atmFields(I)), out, ch.node);
}

function liftCurveCard() {
  const st = state('aero.cl', { AR: 8, sw: 0, M: 0.15, a0: 0.105, alpha0: -2, clmax: 1.4, alpha: 4 });
  const I = { AR: num(st.AR, { min: 1 }), sw: num(st.sw), M: num(st.M, { min: 0, max: 0.9 }), a0: num(st.a0, { min: 0.05, max: 0.13 }), alpha0: num(st.alpha0), clmax: num(st.clmax, { min: 0.3 }), alpha: num(st.alpha) };
  const out = el('div'), ch = chartBox();
  function render() {
    const beta = Math.sqrt(1 - st.M * st.M), kap = st.a0 * 180 / Math.PI / (2 * Math.PI), t = Math.tan(st.sw * D2R);
    const a = 2 * Math.PI * st.AR / (2 + Math.sqrt(4 + (st.AR * beta / kap) ** 2 * (1 + t * t / (beta * beta)))) * D2R; // per degree (DATCOM / Helmbold)
    const CL = a * (st.alpha - st.alpha0), aStall = st.alpha0 + st.clmax / a;
    out.replaceChildren(tiles(tile('Wing lift slope', fmt(a, 4), '/°', `${fmt(a / D2R, 2)} per radian; aerofoil ${fmt(st.a0, 3)}/°`), tile('CL at your angle', fmt(Math.min(CL, st.clmax), 3), '', CL > st.clmax ? 'beyond CLmax: stalled' : ''), tile('Angle at CLmax', fmt(aStall, 1), '°', 'linear estimate; real wings round off 1–3° earlier')));
    const pts = []; for (let al = st.alpha0 - 2; al <= aStall + 4; al += 0.25) { const c = a * (al - st.alpha0); pts.push([al, al <= aStall ? c : st.clmax - 0.12 * (al - aStall) ** 1.4]); }
    lineChart(ch.svg, [{ label: 'CL', pts }], { xlab: 'Angle of attack (°)', ylab: 'Lift coefficient CL', points: [{ x: +st.alpha, y: Math.min(CL, st.clmax), label: 'you' }], hlines: [{ y: +st.clmax, label: 'CLmax', color: '#fbb315' }], H: 210 });
  }
  bind('aero.cl', st, I, render); render();
  return card('Lift curve of a finite wing', 'aspect-ratio and sweep effect', controls(field('Aspect ratio', I.AR), field('Half-chord sweep (°)', I.sw), field('Mach', I.M), field('Aerofoil slope (/°)', I.a0, '≈0.105 (2π/rad) thin aerofoil'), field('Zero-lift angle (°)', I.alpha0, '≈ −2 for 2% camber'), field('CLmax', I.clmax), field('Angle of attack (°)', I.alpha)), out, ch.node,
    note('DATCOM / Helmbold lift-curve slope with Prandtl–Glauert compressibility. The post-stall part of the curve is only indicative.'));
}

const BODIES = [['plate', 'Flat plate, normal to flow', 1.28], ['disc', 'Disc, face on', 1.17], ['cube', 'Cube, face on', 1.05], ['sphere', 'Sphere (Re < 2×10⁵)', 0.47], ['cyl', 'Long cylinder, cross flow', 1.2], ['hemi', 'Hollow hemisphere, open to flow (parachute)', 1.42],
  ['hemi2', 'Hollow hemisphere, back to flow', 0.38], ['stream', 'Streamlined body (fineness 3–4)', 0.04], ['car', 'Car', 0.3], ['truck', 'Truck / van', 0.8], ['cyclist', 'Cyclist, upright', 0.9], ['person', 'Person standing', 1.2], ['custom', 'Custom Cd', 0]];
function bodyDragCard() {
  const st = state('aero.body', { shape: 'cyl', cd: 1, A: 0.05, v: 30, u: 'ms', fluid: 'air', alt: 0, au: 'm', dT: 0 });
  const I = { shape: sel(st.shape, BODIES.map(b => [b[0], b[1]])), cd: num(st.cd, { min: 0 }), A: num(st.A, { min: 0 }), v: num(st.v, { min: 0 }), u: spdSel(st.u), fluid: sel(st.fluid, [['air', 'Air (ISA)'], ['water', 'Water']]), ...atmInputs(st) };
  const out = el('div');
  function render() {
    const b = BODIES.find(x => x[0] === st.shape), Cd = st.shape === 'custom' ? +st.cd : b[2], rho = st.fluid === 'air' ? isa(altM(+st.alt || 0, st.au), +st.dT || 0).rho : 998.2, V = toMS(st.v, st.u), q = 0.5 * rho * V * V, D = q * Cd * st.A;
    I.cd.disabled = st.shape !== 'custom';
    out.replaceChildren(tiles(tile('Drag force', force(D), '', `${fmt(D / G0, 2)} kgf`), tile('Power to overcome', pwr(D * V)), tile('Drag coefficient', fmt(Cd, 2), '', 'on frontal area'), tile('Dynamic pressure', fmt(q, 0), 'Pa')));
  }
  bind('aero.body', st, I, render); render();
  return card('Drag of common shapes', 'fairings, sensors, loads, vehicles', controls(field('Shape', I.shape), field('Custom Cd', I.cd), field('Frontal area (m²)', I.A), field('Speed', I.v), field('Unit', I.u), field('Fluid', I.fluid), ...atmFields(I)), out,
    note('Typical drag coefficients (Hoerner); real values depend on Reynolds number, edges and surroundings. Wind load on a structure: same formula with the design wind speed.'));
}

// ===================== Propellers & thrust =====================
function propSvg(D, P) {
  const s = sv('svg', { viewBox: '0 0 600 190', class: 'aero-fig', role: 'img', 'aria-label': 'Propeller diameter and pitch' }), id = 'pg' + (++gid), cx = 120, cy = 95, r = 82;
  const blade = dir => `M${cx} ${cy} C ${cx + dir * 14} ${cy - 16}, ${cx + dir * 50} ${cy - 22}, ${cx + dir * (r - 4)} ${cy - 10} C ${cx + dir * (r + 2)} ${cy - 6}, ${cx + dir * (r + 2)} ${cy + 4}, ${cx + dir * (r - 4)} ${cy + 6} C ${cx + dir * 50} ${cy + 14}, ${cx + dir * 14} ${cy + 12}, ${cx} ${cy} Z`;
  const k = [sv('defs', {}, grad(id, '#a9cdff', '#3d6fb8'))];
  k.push(sv('circle', { cx, cy, r, fill: 'none', stroke: '#2f3a4d', 'stroke-dasharray': '3 5' }));
  k.push(sv('g', { class: 'spin', style: `transform-origin: ${cx}px ${cy}px` }, sv('path', { d: blade(1), fill: `url(#${id})` }), sv('path', { d: blade(-1), fill: `url(#${id})` })),
    sv('circle', { cx, cy, r: 9, fill: '#2a3a52', stroke: '#a9cdff', 'stroke-width': 2 }));
  k.push(sv('text', { x: cx, y: cy - r - 4, 'text-anchor': 'middle', fill: DIM, 'font-size': 11.5, text: `Ø ${fmt(D, 1)} in (${fmt(D * 25.4, 0)} mm)` }));
  const x0 = 300, x1 = 560, y = 110;
  k.push(sv('path', { d: `M${x0} ${y} C ${x0 + 40} ${y - 70}, ${x0 + 90} ${y - 70}, ${x0 + 130} ${y} S ${x0 + 220} ${y + 70}, ${x1} ${y}`, fill: 'none', stroke: '#fbb315', 'stroke-width': 2, 'stroke-dasharray': '6 5', class: 'flow' }),
    sv('line', { x1: x0, y1: 170, x2: x0 + 130, y2: 170, stroke: DIM }), sv('line', { x1: x0, y1: 164, x2: x0, y2: 176, stroke: DIM }), sv('line', { x1: x0 + 130, y1: 164, x2: x0 + 130, y2: 176, stroke: DIM }),
    sv('text', { x: x0 + 65, y: 186, 'text-anchor': 'middle', fill: DIM, 'font-size': 11.5, text: `pitch ${fmt(P, 1)} in per turn` }),
    sv('text', { x: x0, y: 24, fill: DIM, 'font-size': 11.5, text: 'blade tip path as it moves forward' }));
  s.append(...k); return s;
}
function propCard() {
  const st = state('aero.prop', { D: 10, P: 5, rpm: 9000, v: 0, u: 'ms', ct: 0.11, cp: 0.045, alt: 0, au: 'm', dT: 0 });
  const I = { D: num(st.D, { min: 1 }), P: num(st.P, { min: 0.5 }), rpm: num(st.rpm, { min: 1 }), v: num(st.v, { min: 0 }), u: spdSel(st.u), ct: num(st.ct, { min: 0 }), cp: num(st.cp, { min: 0.001 }), ...atmInputs(st) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap' }), ch = chartBox();
  function render() {
    const A = isa(altM(+st.alt || 0, st.au), +st.dT || 0), D = st.D * 0.0254, n = st.rpm / 60, V = toMS(+st.v || 0, st.u), J = V / (n * D);
    const T = st.ct * A.rho * n * n * D ** 4, P = st.cp * A.rho * n ** 3 * D ** 5, eta = J * st.ct / st.cp, disc = Math.PI * D * D / 4;
    const tipM = Math.hypot(Math.PI * n * D, V) / A.a, pitchSpd = st.P * 0.0254 * n, FM = T ** 1.5 / Math.sqrt(2 * A.rho * disc) / P;
    out.replaceChildren(tiles(tile('Thrust', force(T), '', `${fmt(T / G0 * 1000, 0)} g · ${fmt(T / 4.44822, 2)} lbf`), tile('Shaft power', pwr(P), '', `torque ${fmt(P / (2 * Math.PI * n), 3)} N·m`),
      tile('Advance ratio J', fmt(J, 3), '', 'V / (n·D)'), J > 0 ? tile('Propeller efficiency', fmt(eta * 100, 0), '%', 'J·CT/CP') : tile('Figure of merit', fmt(FM, 2), '', 'static: ideal power / actual (0.5–0.75 typical)'),
      tile('Tip Mach', fmt(tipM, 2), '', `tip speed ${fmt(Math.PI * n * D, 0)} m/s`), tile('Pitch speed', sp(pitchSpd, st.u), '', 'no-slip speed; thrust falls towards zero near here')),
      tipM > 0.8 ? verdict('Tip Mach above 0.8: noise and losses rise sharply. Reduce rpm or diameter.', 'bad') : tipM > 0.65 ? verdict('Tip Mach above 0.65: getting noisy.', 'warn') : null,
      V > 0 && V > pitchSpd * 0.9 ? verdict('Airspeed is close to the pitch speed: use CT and CP read at this J from the propeller data, not the static values.', 'warn') : null);
    const first = !fig.firstChild; fig.replaceChildren(propSvg(+st.D, +st.P)); if (first) fig.classList.add('animate');
    const rs = Array.from({ length: 25 }, (_, i) => st.rpm * (0.2 + i * 1.3 / 24));
    lineChart(ch.svg, [{ label: 'Thrust', pts: rs.map(r => [r, st.ct * A.rho * (r / 60) ** 2 * D ** 4 / G0 * 1000]) }], { xlab: 'rpm', ylab: 'Thrust (g)', unit: 'g', ylo: 0, points: [{ x: +st.rpm, y: T / G0 * 1000, label: 'you' }], H: 200 });
  }
  bind('aero.prop', st, I, render); render();
  return card('Propeller thrust and power', 'from thrust and power coefficients', controls(field('Diameter (in)', I.D), field('Pitch (in)', I.P), field('Speed (rpm)', I.rpm), field('Airspeed', I.v, '0 = static'), field('Unit', I.u), field('CT', I.ct, 'static ≈ 0.08–0.13'), field('CP', I.cp, 'static ≈ 0.03–0.06'), ...atmFields(I)), fig, out, ch.node,
    note('T = CT·ρ·n²·D⁴, P = CP·ρ·n³·D⁵ (n in rev/s). The default CT and CP are typical static values for a small 2-blade propeller with pitch/diameter about 0.5. Use the maker\'s data for your propeller (for example APC performance files) for accurate numbers.'));
}

function hoverCard() {
  const st = state('aero.hover', { m: 1.6, n: 4, D: 10, fm: 0.65, eff: 80, cells: 4, mah: 5000, use: 80, tmax: 1100 });
  const I = { m: num(st.m, { min: 0.01 }), n: sel(st.n, [[3, '3 (tri)'], [4, '4 (quad)'], [6, '6 (hex)'], [8, '8 (octo)'], [1, '1 (single rotor)'], [2, '2 (coaxial / bi)']]), D: num(st.D, { min: 1 }), fm: num(st.fm, { min: 0.3, max: 0.85 }), eff: num(st.eff, { min: 20, max: 100 }),
    cells: num(st.cells, { min: 1, step: 1 }), mah: num(st.mah, { min: 1 }), use: num(st.use, { min: 10, max: 100 }), tmax: num(st.tmax, { min: 0 }) };
  const out = el('div');
  function render() {
    const rho = RHO0, N = +st.n, W = st.m * G0, T = W / N, Ad = Math.PI * (st.D * 0.0254) ** 2 / 4, vi = Math.sqrt(T / (2 * rho * Ad));
    const Pid = W * vi, Psh = Pid / st.fm, Pel = Psh / (st.eff / 100), V = st.cells * 3.7, I_ = Pel / V, E = st.cells * 3.7 * st.mah / 1000 * st.use / 100, t = E / Pel * 60;
    const tw = st.tmax ? st.tmax * N / (st.m * 1000) : 0;
    out.replaceChildren(tiles(tile('Thrust per rotor', fmt(T / G0 * 1000, 0), 'g', `${fmt(T, 2)} N`), tile('Disc loading', fmt(T / Ad, 0), 'N/m²', 'lower is more efficient'), tile('Induced velocity', fmt(vi, 1), 'm/s', 'downwash at the disc'),
      tile('Hover power (electrical)', pwr(Pel), '', `ideal ${pwr(Pid)} · shaft ${pwr(Psh)}`), tile('Hover current', fmt(I_, 1), 'A', `${st.cells}S ≈ ${fmt(V, 1)} V nominal`), tile('Hover time', fmt(t, 1), 'min', `${fmt(E, 0)} Wh usable`),
      tw ? tile('Thrust : weight', fmt(tw, 2), '', `hover throttle ≈ ${fmt(Math.sqrt(1 / tw) * 100, 0)}%`) : null),
      tw && tw < 1.6 ? verdict('Thrust-to-weight below about 2 leaves little margin for control and wind: aim for 2 or more.', tw < 1.2 ? 'bad' : 'warn') : null);
  }
  bind('aero.hover', st, I, render); render();
  return card('Multirotor hover', 'power, current and flight time', controls(field('All-up mass (kg)', I.m), field('Rotors', I.n), field('Prop diameter (in)', I.D), field('Figure of merit', I.fm, '0.55–0.75'), field('Motor + ESC efficiency (%)', I.eff), field('Battery cells (S)', I.cells), field('Capacity (mAh)', I.mah), field('Usable (%)', I.use, 'keep 20% in reserve'), field('Max thrust per motor (g)', I.tmax, 'from the motor test data')), out,
    note('Actuator-disc (momentum) theory at sea level: P = T·√(T/(2ρA)) / FM. Coaxial rotors lose about 20% more. Wind, manoeuvring and battery sag shorten the real flight time.'));
}

function jetCard() {
  const st = state('aero.jet', { kind: 'jet', mdot: 2, ve: 450, v0: 100, dp: 0, ae: 0, isp: 220, T: 500, m0: 25, mf: 15 });
  const I = { mdot: num(st.mdot, { min: 0 }), ve: num(st.ve, { min: 0 }), v0: num(st.v0, { min: 0 }), dp: num(st.dp), ae: num(st.ae, { min: 0 }), isp: num(st.isp, { min: 1 }), T: num(st.T, { min: 0 }), m0: num(st.m0, { min: 0.01 }), mf: num(st.mf, { min: 0.01 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    if (st.kind === 'jet') {
      ctl.replaceChildren(controls(field('Mass flow (kg/s)', I.mdot), field('Jet exit velocity (m/s)', I.ve), field('Flight speed (m/s)', I.v0), field('Exit − ambient pressure (Pa)', I.dp, '0 for a matched nozzle'), field('Nozzle exit area (m²)', I.ae)));
      const T = st.mdot * (st.ve - st.v0) + st.dp * st.ae, Pj = 0.5 * st.mdot * (st.ve ** 2 - st.v0 ** 2), etap = st.v0 > 0 ? 2 / (1 + st.ve / st.v0) : 0;
      out.replaceChildren(tiles(tile('Net thrust', force(T), '', `${fmt(T / G0, 1)} kgf`), tile('Thrust power', pwr(T * st.v0), '', 'thrust × flight speed'), tile('Jet power', pwr(Pj), '', 'kinetic energy added per second'), tile('Propulsive efficiency', fmt(etap * 100, 0), '%', '2 / (1 + Ve/V0)')),
        st.ve <= st.v0 ? verdict('Exit velocity must be above flight speed to make thrust.', 'bad') : null);
    } else {
      ctl.replaceChildren(controls(field('Specific impulse Isp (s)', I.isp, 'solid 180–250, LOX/kerosene 300'), field('Thrust (N)', I.T), field('Lift-off mass (kg)', I.m0), field('Burn-out mass (kg)', I.mf)));
      const ve = st.isp * G0, mdot = st.T / ve, tb = (st.m0 - st.mf) / mdot, dv = ve * Math.log(st.m0 / st.mf);
      out.replaceChildren(tiles(tile('Exhaust velocity', fmt(ve, 0), 'm/s', 'Isp × g0'), tile('Propellant flow', fmt(mdot, 3), 'kg/s'), tile('Burn time', fmt(tb, 1), 's'), tile('Ideal Δv', fmt(dv, 0), 'm/s', 'Tsiolkovsky, no drag or gravity loss'), tile('Lift-off thrust : weight', fmt(st.T / (st.m0 * G0), 2), '', 'needs > 1 to leave the pad; 5+ for model rockets')),
        st.mf >= st.m0 ? verdict('Burn-out mass must be less than lift-off mass.', 'bad') : null);
    }
  }
  bind('aero.jet', st, I, render); render();
  return card('Jet and rocket thrust', 'momentum thrust, propulsive efficiency, Δv', chips(st, 'kind', [['jet', 'Jet / ducted fan'], ['rocket', 'Rocket']], () => { window.CMS.store.set('aero.jet', st); render(); }), ctl, out,
    note('Jet: T = ṁ(Ve − V0) + (pe − p0)·Ae. A fast, small jet makes thrust cheaply in mass flow but wastes energy: efficiency is best when the jet is only a little faster than the aircraft.'));
}


// ---------- electric ducted fan (EDF) ----------
function edfSvg(D, hub, fsa, blades, Ve) {
  const s = sv('svg', { viewBox: '0 0 600 210', class: 'aero-fig', role: 'img', 'aria-label': 'Ducted fan cutaway and front view' }), id = 'ed' + (++gid), id2 = 'ee' + gid;
  const k = [sv('defs', {}, grad(id, '#4b6a95', '#22324a'), grad(id2, '#a9cdff', '#3d6fb8'))];
  // cutaway (side view): duct walls, rotor, stator, motor, tail cone, thrust tube narrowing to the exit
  const y0 = 105, R = 62, x0 = 30, xr = 120, xs = 150, xc = 250, x1 = 400, Re = R * Math.sqrt(Math.max(0.3, fsa / 100) * (1 - hub * hub) + 0) ; // exit radius from exit area
  const wall = (sgn) => `M${x0} ${y0 + sgn * (R + 14)} Q ${x0 + 6} ${y0 + sgn * R}, ${x0 + 34} ${y0 + sgn * R} L ${xc} ${y0 + sgn * R} L ${x1} ${y0 + sgn * Re} L ${x1} ${y0 + sgn * (Re + 7)} L ${xc} ${y0 + sgn * (R + 8)} L ${x0 + 34} ${y0 + sgn * (R + 8)} Q ${x0 + 14} ${y0 + sgn * (R + 10)}, ${x0} ${y0 + sgn * (R + 14)} Z`;
  k.push(sv('path', { d: wall(-1), fill: `url(#${id})`, stroke: '#7fb2ff', 'stroke-width': 1.5, class: 'draw', pathLength: 1 }), sv('path', { d: wall(1), fill: `url(#${id})`, stroke: '#7fb2ff', 'stroke-width': 1.5, class: 'draw', pathLength: 1 }));
  // flow lines: speed of the dashes follows the efflux speed
  const dur = Math.max(0.35, Math.min(3, 60 / Math.max(5, Ve))).toFixed(2) + 's';
  [-0.7, -0.35, 0.35, 0.7].forEach(f => k.push(sv('path', { d: `M${x0 - 20} ${y0 + f * R} L ${xc} ${y0 + f * R} L ${x1 + 70} ${y0 + f * Re * 0.92}`, fill: 'none', stroke: '#5aa0ff', 'stroke-opacity': 0.55, 'stroke-width': 1.5, 'stroke-dasharray': '8 10', class: 'flow', style: `animation-duration:${dur}` })));
  const hr = R * hub;
  k.push(sv('path', { d: `M${xr - 18} ${y0} Q ${xr - 16} ${y0 - hr}, ${xr} ${y0 - hr} L ${xc - 10} ${y0 - hr} Q ${xc + 40} ${y0 - hr * 0.6}, ${xc + 70} ${y0} Q ${xc + 40} ${y0 + hr * 0.6}, ${xc - 10} ${y0 + hr} L ${xr} ${y0 + hr} Q ${xr - 16} ${y0 + hr}, ${xr - 18} ${y0} Z`, fill: '#2a3a52', stroke: '#9cc6ff', 'stroke-width': 1.5 }));
  k.push(sv('rect', { x: xr - 4, y: y0 - R + 2, width: 10, height: 2 * R - 4, rx: 3, fill: `url(#${id2})`, class: 'rotor-blur' }), sv('rect', { x: xs, y: y0 - R + 2, width: 6, height: 2 * R - 4, rx: 2, fill: '#5fd38d', 'fill-opacity': 0.6 }),
    sv('rect', { x: xs + 18, y: y0 - hr * 0.8, width: 60, height: hr * 1.6, rx: 6, fill: '#3b4a60', stroke: '#9cc6ff', 'stroke-width': 1 }));
  const lab = (x, y, t, a = 'middle', c = DIM) => sv('text', { x, y, 'text-anchor': a, fill: c, 'font-size': 11, text: t });
  k.push(lab(x0 + 8, 18, 'inlet lip', 'start'), lab(xr, y0 + R + 30, 'rotor', 'middle', '#a9cdff'), lab(xs + 6, y0 - R - 16, 'stators', 'middle', '#5fd38d'), lab(xs + 48, y0 + 4, 'motor', 'middle', INK), lab(xc + 70, y0 - R - 16, 'tail cone · thrust tube'), lab(x1, y0 + Re + 24, `exit ${fmt(fsa, 0)}% FSA`, 'middle', '#fbb315'));
  // front view: spinning rotor with the chosen blade count
  const fx = 520, fy = 105, fr = 62, bl = [];
  for (let i = 0; i < blades; i++) { const a = i * 360 / blades; bl.push(sv('path', { d: `M${fx} ${fy - fr * hub} C ${fx + 6} ${fy - fr * 0.6}, ${fx + 14} ${fy - fr * 0.85}, ${fx + 10} ${fy - fr + 3} L ${fx - 4} ${fy - fr + 3} C ${fx - 4} ${fy - fr * 0.7}, ${fx - 6} ${fy - fr * 0.5}, ${fx - 5} ${fy - fr * hub} Z`, fill: `url(#${id2})`, transform: `rotate(${a} ${fx} ${fy})` })); }
  k.push(sv('circle', { cx: fx, cy: fy, r: fr + 8, fill: `url(#${id})`, stroke: '#7fb2ff', 'stroke-width': 1.5 }), sv('circle', { cx: fx, cy: fy, r: fr, fill: '#0f1318' }),
    sv('g', { class: 'fan-spin', style: `transform-origin:${fx}px ${fy}px` }, ...bl), sv('circle', { cx: fx, cy: fy, r: fr * hub, fill: '#2a3a52', stroke: '#9cc6ff', 'stroke-width': 1.5 }),
    lab(fx, fy + fr + 26, `Ø${fmt(D, 0)} mm · ${blades} blades`));
  s.append(...k); return s;
}
function edfCard() {
  const st = state('aero.edf', { D: 70, hub: 0.4, fsa: 90, P: 1200, eff: 85, etaf: 70, cells: 6, v: 0, blades: 12, alt: 0, au: 'm', dT: 0 });
  const I = { D: num(st.D, { min: 20 }), hub: num(st.hub, { min: 0.2, max: 0.7, step: 0.05 }), fsa: num(st.fsa, { min: 50, max: 120 }), P: num(st.P, { min: 1 }), eff: num(st.eff, { min: 30, max: 100 }), etaf: num(st.etaf, { min: 30, max: 90 }),
    cells: num(st.cells, { min: 1, step: 1 }), v: num(st.v, { min: 0 }), blades: num(st.blades, { min: 2, max: 16, step: 1 }), ...atmInputs(st) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap' }), ch = chartBox();
  function render() {
    const A = isa(altM(+st.alt || 0, st.au), +st.dT || 0), rho = A.rho, D = st.D / 1000, fsa = Math.PI / 4 * D * D * (1 - st.hub * st.hub), Ae = fsa * st.fsa / 100, Pj = st.P * st.eff / 100 * st.etaf / 100;
    const solve = V0 => { let lo = V0, hi = V0 + 400; for (let i = 0; i < 80; i++) { const Ve = (lo + hi) / 2; if (0.5 * rho * Ae * Ve * (Ve * Ve - V0 * V0) < Pj) lo = Ve; else hi = Ve; } const Ve = (lo + hi) / 2; return { Ve, mdot: rho * Ae * Ve, T: rho * Ae * Ve * (Ve - V0) }; };
    const V0 = +st.v || 0, r = solve(V0), s0 = solve(0), Vbatt = st.cells * 3.7, I_ = st.P / Vbatt;
    const Dp = 3 * D, Tprop = Math.cbrt(2 * rho * Math.PI / 4 * Dp * Dp * (st.P * st.eff / 100 * 0.65) ** 2); // open prop, FM 0.65, same shaft power
    out.replaceChildren(tiles(tile('Thrust', fmt(r.T / G0 * 1000, 0), 'g', `${fmt(r.T, 1)} N${V0 ? ` at ${fmt(V0, 0)} m/s; static ${fmt(s0.T / G0 * 1000, 0)} g` : ' static'}`), tile('Efflux speed', fmt(r.Ve, 0), 'm/s', `${fmt(r.Ve * 3.6, 0)} km/h`),
      tile('Fan swept area (FSA)', fmt(fsa * 1e4, 1), 'cm²', `exit ${fmt(Ae * 1e4, 1)} cm², Ø${fmt(Math.sqrt(4 * Ae / Math.PI) * 1000, 0)} mm if round`), tile('Thrust per watt', fmt(r.T / G0 * 1000 / st.P, 2), 'g/W', 'electrical; open props give 3–8 g/W'),
      tile('Current', fmt(I_, 0), 'A', `${st.cells}S ≈ ${fmt(Vbatt, 1)} V nominal`), tile('Mass flow', fmt(r.mdot, 3), 'kg/s'), tile('Inlet area to aim for', `${fmt(fsa * 1e4, 0)}–${fmt(fsa * 1.2e4, 0)}`, 'cm²', '100–120% FSA; lip rounded'),
      V0 ? tile('Propulsive efficiency', fmt(2 / (1 + r.Ve / V0) * 100, 0), '%') : tile('Open prop, same power', fmt(Tprop / G0 * 1000, 0), 'g', `static, Ø${fmt(Dp * 1000, 0)} mm prop (3 × fan)`)),
      st.fsa > 100 ? verdict('Exit larger than the fan area: more static thrust but a lower efflux speed and top speed; the thrust tube must not diffuse so fast that the flow separates.', 'warn') : st.fsa < 75 ? verdict('Exit below about 75% FSA chokes the fan: high efflux speed but the fan stalls and current rises.', 'warn') : null,
      V0 >= r.Ve * 0.95 ? verdict('Flight speed is close to the efflux speed: thrust is nearly gone.', 'bad') : null);
    const first = !fig.firstChild; fig.replaceChildren(edfSvg(+st.D, +st.hub, +st.fsa, Math.round(+st.blades) || 12, r.Ve)); if (first) fig.classList.add('animate');
    const vs = Array.from({ length: 31 }, (_, i) => i * s0.Ve / 30);
    lineChart(ch.svg, [{ label: 'Thrust', pts: vs.map(v => [v, solve(v).T / G0 * 1000]) }], { xlab: 'Flight speed (m/s)', ylab: 'Thrust (g)', unit: 'g', ylo: 0, points: [{ x: V0, y: r.T / G0 * 1000, label: 'you' }], H: 200 });
  }
  bind('aero.edf', st, I, render); render();
  return card('Electric ducted fan (EDF)', 'thrust, efflux speed, FSA, current', controls(field('Fan diameter (mm)', I.D, '50, 64, 70, 80, 90, 120…'), field('Hub / fan diameter', I.hub, '0.35–0.5'), field('Exit area (% FSA)', I.fsa, '85–100 typical'), field('Electrical power (W)', I.P), field('Motor + ESC efficiency (%)', I.eff), field('Fan + duct efficiency (%)', I.etaf, 'shaft to jet power, 60–75'), field('Battery cells (S)', I.cells), field('Flight speed (m/s)', I.v, '0 = static'), field('Blades (drawing)', I.blades), ...atmFields(I)), fig, out, ch.node,
    el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Fan', 'Battery', 'Power', 'Static thrust'].map(h => el('th', { text: h })))),
      el('tbody', {}, [['50 mm', '3S', '350–450 W', '0.4–0.5 kg'], ['64 mm', '4S', '550–700 W', '0.9–1.1 kg'], ['70 mm', '6S', '1.1–1.4 kW', '1.6–2.0 kg'], ['80 mm', '6S', '1.4–1.8 kW', '2.0–2.5 kg'], ['90 mm', '6–8S', '2.0–2.8 kW', '2.8–3.6 kg'], ['120 mm', '12S', '5–6.5 kW', '6.5–8 kg']].map(r => el('tr', {}, r.map((c, i) => el(i ? 'td' : 'th', { class: i ? 'num' : '', text: c }))))))),
    note('Momentum theory: jet power = ½·ṁ·(Ve² − V0²), thrust = ṁ·(Ve − V0), ṁ = ρ·A_exit·Ve. EDFs trade static thrust for a high efflux speed: good for fast jets, poor for slow flyers. Keep the inlet smooth and generous and the thrust tube free of steps. The table shows typical hobby units; use the maker\'s test data for your fan.'));
}

// ===================== Performance =====================
function stallCard() {
  const st = state('aero.stall', { m: 750, S: 11, clc: 1.4, clt: 1.7, cll: 2.0, T: 1800, mu: 0.03, mub: 0.35, alt: 0, au: 'ft', dT: 0, u: 'kt' });
  const I = { m: num(st.m, { min: 0.01 }), S: num(st.S, { min: 0.01 }), clc: num(st.clc, { min: 0.3 }), clt: num(st.clt, { min: 0.3 }), cll: num(st.cll, { min: 0.3 }), T: num(st.T, { min: 0 }), mu: num(st.mu, { min: 0 }), mub: num(st.mub, { min: 0.05 }), u: spdSel(st.u), ...atmInputs(st) };
  const out = el('div');
  function render() {
    const A = isa(altM(+st.alt || 0, st.au), +st.dT || 0), W = st.m * G0, vs = cl => Math.sqrt(2 * W / (A.rho * st.S * cl));
    const Vc = vs(st.clc), Vt = vs(st.clt), Vl = vs(st.cll), Vlof = 1.2 * Vt, Vref = 1.3 * Vl;
    const sTO = 1.44 * W * W / (G0 * A.rho * st.S * st.clt * Math.max(1, st.T - st.mu * W)); // Anderson, average net thrust ≈ T − μW
    const Vtd = 1.15 * Vl, sL = Vtd * Vtd / (2 * st.mub * G0);
    const eas = v => v * Math.sqrt(A.sigma);
    out.replaceChildren(tiles(tile('Stall, clean', sp(Vc, st.u), '', `EAS ≈ IAS ${sp(eas(Vc), st.u)}`), tile('Stall, take-off flap', sp(Vt, st.u), '', `EAS ${sp(eas(Vt), st.u)}`), tile('Stall, landing flap', sp(Vl, st.u), '', `EAS ${sp(eas(Vl), st.u)}`),
      tile('Lift-off speed', sp(Vlof, st.u), '', '1.2 × take-off stall'), tile('Approach speed', sp(Vref, st.u), '', '1.3 × landing stall'), tile('Wing loading', fmt(W / st.S, 0), 'N/m²', `${fmt(st.m / st.S, 1)} kg/m²`),
      tile('Take-off ground roll', fmt(sTO, 0), 'm', 'estimate, level dry runway, no wind'), tile('Landing ground roll', fmt(sL, 0), 'm', `braking μ ${st.mub}`)),
      st.T - st.mu * W <= 0 ? verdict('Thrust is less than rolling friction: it will not accelerate.', 'bad') : null);
  }
  bind('aero.stall', st, I, render); render();
  return card('Stall, take-off and landing', 'speeds and ground roll estimates', controls(field('Mass (kg)', I.m), field('Wing area (m²)', I.S), field('CLmax clean', I.clc), field('CLmax take-off', I.clt), field('CLmax landing', I.cll), field('Average thrust (N)', I.T, 'during the take-off run'), field('Rolling μ', I.mu, '0.02 tarmac, 0.05–0.1 grass'), field('Braking μ', I.mub), field('Speed unit', I.u), ...atmFields(I)), out,
    note('Stall Vs = √(2W/(ρ·S·CLmax)), in TAS; IAS ≈ EAS at low speed. Ground rolls: textbook first estimates (s = 1.44W²/(gρS·CLmax·T)); add the air distance to clear an obstacle and use the flight manual for real operations.'));
}

function turnCard() {
  const st = state('aero.turn', { v: 100, u: 'kt', bank: 30, vs: 50 });
  const I = { v: num(st.v, { min: 0.1 }), u: spdSel(st.u), bank: num(st.bank, { min: 0, max: 85 }), vs: num(st.vs, { min: 0 }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap' });
  function render() {
    const V = toMS(st.v, st.u), ph = st.bank * D2R, n = 1 / Math.cos(ph), Rr = V * V / (G0 * Math.tan(ph)), w = G0 * Math.tan(ph) / V / D2R, stdBank = Math.atan(3 * D2R * V / G0) / D2R;
    out.replaceChildren(tiles(tile('Load factor', fmt(n, 2), 'g', 'n = 1/cos φ'), tile('Turn radius', Rr < 1e5 ? fmt(Rr, 0) : '∞', 'm', `${fmt(Rr / 1852, 2)} NM`), tile('Turn rate', fmt(w, 2), '°/s', `360° in ${fmt(360 / w, 0)} s`),
      st.vs ? tile('Stall speed in this turn', sp(toMS(st.vs, st.u) * Math.sqrt(n), st.u), '', `level stall × √n`) : null, tile('Rate-one turn bank', fmt(stdBank, 1), '°', '3°/s (2 min turn) at this speed')),
      st.vs && toMS(st.vs, st.u) * Math.sqrt(n) >= V ? verdict('Stall speed in the turn is above your speed: it stalls.', 'bad') : null);
    const s = sv('svg', { viewBox: '0 0 600 170', class: 'aero-fig', role: 'img', 'aria-label': 'Banked turn forces' }), cx = 300, cy = 92, id = 'tg' + (++gid);
    const L = 64, rot = `rotate(${-st.bank} ${cx} ${cy})`;
    s.append(sv('defs', {}, grad(id, '#9cc6ff', '#3d6fb8')),
      sv('line', { x1: 150, y1: cy + 30, x2: 450, y2: cy + 30, stroke: '#2a2e35', 'stroke-dasharray': '4 4' }),
      sv('g', { transform: rot, class: 'bank' }, sv('rect', { x: cx - 120, y: cy - 4, width: 240, height: 8, rx: 4, fill: `url(#${id})` }), sv('ellipse', { cx, cy, rx: 18, ry: 14, fill: '#2a3a52', stroke: '#9cc6ff', 'stroke-width': 2 }),
        sv('line', { x1: cx, y1: cy, x2: cx, y2: cy - L * n * 0.75, stroke: '#5fd38d', 'stroke-width': 3 })),
      sv('line', { x1: cx, y1: cy, x2: cx, y2: cy + L * 0.75, stroke: '#ff8c69', 'stroke-width': 3 }), sv('line', { x1: cx, y1: cy, x2: cx - L * Math.tan(ph) * 0.75, y2: cy, stroke: '#fbb315', 'stroke-width': 3 }),
      sv('text', { x: cx + 8, y: cy + L * 0.75, fill: '#ff8c69', 'font-size': 12, text: 'weight' }), sv('text', { x: cx - 12 - L * Math.min(Math.tan(ph), 3) * 0.75, y: cy + 18, fill: '#fbb315', 'font-size': 12, 'text-anchor': 'end', text: 'towards turn centre' }),
      sv('text', { x: cx - 10 - Math.sin(ph) * L * n * 0.75, y: cy - 8 - Math.cos(ph) * L * n * 0.75, fill: '#5fd38d', 'font-size': 12, 'text-anchor': 'end', text: `lift = ${fmt(n, 2)} × weight` }));
    fig.replaceChildren(s);
  }
  bind('aero.turn', st, I, render); render();
  return card('Turn performance', 'load factor, radius and rate', controls(field('True airspeed', I.v), field('Unit', I.u), field('Bank angle (°)', I.bank), field('Level stall speed', I.vs, 'optional')), fig, out);
}

function vnCard() {
  const st = state('aero.vn', { m: 750, S: 11, clmax: 1.5, clmin: -0.8, cat: 'normal', np: 3.8, nn: -1.52, vc: 120, vd: 165, u: 'kt' });
  const CATS = { normal: [3.8, -1.52, 'Normal (CS-23)'], utility: [4.4, -1.76, 'Utility'], aero: [6, -3, 'Aerobatic'], uav: [4, -2, 'Small UAV (typical)'], custom: [null, null, 'Custom'] };
  const I = { m: num(st.m, { min: 0.01 }), S: num(st.S, { min: 0.01 }), clmax: num(st.clmax, { min: 0.3 }), clmin: num(st.clmin, { max: 0 }), cat: sel(st.cat, Object.entries(CATS).map(([k, v]) => [k, v[2]])), np: num(st.np, { min: 1 }), nn: num(st.nn, { max: 0 }), vc: num(st.vc, { min: 1 }), vd: num(st.vd, { min: 1 }), u: spdSel(st.u) };
  const out = el('div'), ch = chartBox();
  function render() {
    if (st.cat !== 'custom') { st.np = CATS[st.cat][0]; st.nn = CATS[st.cat][1]; I.np.value = st.np; I.nn.value = st.nn; }
    I.np.disabled = I.nn.disabled = st.cat !== 'custom';
    const W = st.m * G0, k = v => 0.5 * RHO0 * v * v * st.S / W, Vs = Math.sqrt(1 / (k(1) * st.clmax)), VA = Vs * Math.sqrt(st.np), VD = toMS(st.vd, st.u), VC = toMS(st.vc, st.u), Vsn = Math.sqrt(st.nn / (k(1) * st.clmin));
    const pos = [], neg = [];
    for (let v = 0; v <= VA; v += VA / 30) pos.push([fromMS(v, st.u), k(v) * st.clmax]);
    pos.push([fromMS(VD, st.u), st.np], [fromMS(VD, st.u), 0]);
    for (let v = 0; v <= Math.min(Vsn, VC); v += Vsn / 30) neg.push([fromMS(v, st.u), k(v) * st.clmin]);
    neg.push([fromMS(VC, st.u), st.nn], [fromMS(VD, st.u), 0]);
    out.replaceChildren(tiles(tile('Stall speed (1 g)', sp(Vs, st.u), '', 'EAS'), tile('Manoeuvring speed VA', sp(VA, st.u), '', 'full control deflection allowed below'), tile('Limit load factors', `+${fmt(st.np, 2)} / ${fmt(st.nn, 2)}`, 'g', 'ultimate = 1.5 × limit')),
      VA > VD ? verdict('VA is above VD: check the inputs.', 'bad') : null);
    const leg = lineChart(ch.svg, [{ label: 'Positive boundary', pts: pos, fill: true }, { label: 'Negative boundary', pts: neg }], { xlab: `Equivalent airspeed (${SPD[st.u][1]})`, ylab: 'Load factor n (g)', unit: 'g', xlo: 0, xhi: fromMS(VD, st.u) * 1.06, marks: [{ x: fromMS(VA, st.u), label: 'VA' }, { x: fromMS(VC, st.u), label: 'VC' }, { x: fromMS(VD, st.u), label: 'VD' }], hlines: [{ y: 1, label: '1 g', color: '#555b64' }], H: 240 });
    ch.node.querySelector('.legend')?.remove(); if (leg) ch.node.append(leg);
  }
  bind('aero.vn', st, I, render); render();
  return card('Manoeuvre envelope (V–n diagram)', 'stall limits and limit load factors', controls(field('Mass (kg)', I.m), field('Wing area (m²)', I.S), field('CLmax', I.clmax), field('CLmin (negative)', I.clmin), field('Category', I.cat), field('n limit +', I.np), field('n limit −', I.nn), field('Cruise speed VC (EAS)', I.vc), field('Dive speed VD (EAS)', I.vd), field('Unit', I.u)), ch.node, out,
    note('Manoeuvre envelope only; gust load lines are not drawn. Category load factors from CS-23 / FAR 23; certification needs the full rules.'));
}

function climbGlideCard() {
  const st = state('aero.climb', { m: 750, S: 11, cd0: 0.028, AR: 7.5, e: '', P: 75, eta: 78, h: 1000, alt: 0, au: 'ft', dT: 0, u: 'kt' });
  const I = { m: num(st.m, { min: 0.01 }), S: num(st.S, { min: 0.01 }), cd0: num(st.cd0, { min: 0.003 }), AR: num(st.AR, { min: 1 }), e: num(st.e, { placeholder: 'estimate' }), P: num(st.P, { min: 0 }), eta: num(st.eta, { min: 10, max: 95 }), h: num(st.h, { min: 0 }), u: spdSel(st.u), ...atmInputs(st) };
  const out = el('div'), ch = chartBox();
  function render() {
    const A = isa(altM(+st.alt || 0, st.au), +st.dT || 0), W = st.m * G0, e = +st.e || oswald(st.AR), k = 1 / (Math.PI * e * st.AR);
    const Preq = v => { const q = 0.5 * A.rho * v * v, CL = W / (q * st.S); return q * st.S * (st.cd0 + k * CL * CL) * v; };
    const LD = 0.5 / Math.sqrt(k * st.cd0), Vmd = Math.sqrt(2 * W / (A.rho * st.S) * Math.sqrt(k / st.cd0)), Vmp = Vmd / 3 ** 0.25, Pav = st.P * 1000 * st.eta / 100;
    let best = { roc: -1e9, v: Vmp }; for (let v = Vmp * 0.7; v <= Vmd * 2.5; v += Vmd / 200) { const roc = (Pav - Preq(v)) / W; if (roc > best.roc) best = { roc, v }; }
    let vmax = 0; for (let v = Vmd; v <= Vmd * 6; v += Vmd / 400) if (Pav >= Preq(v)) vmax = v;
    const sink = Preq(Vmp) / W, hm = altM(+st.h || 0, st.au);
    out.replaceChildren(tiles(tile('Best glide ratio', fmt(LD, 1), ': 1', `at ${sp(Vmd, st.u)} TAS`), tile('Glide distance', fmt(hm * LD / 1000, 2), 'km', `from ${st.h} ${st.au} in still air`), tile('Minimum sink', fmt(sink, 2), 'm/s', `${fmt(sink * 196.85, 0)} ft/min at ${sp(Vmp, st.u)}`),
      st.P ? tile('Best rate of climb', fmt(best.roc, 2), 'm/s', `${fmt(best.roc * 196.85, 0)} ft/min at ${sp(best.v, st.u)} (Vy)`) : null, st.P ? tile('Max level speed', vmax ? sp(vmax, st.u) : '–', '', 'power available = required') : null,
      tile('Oswald e', fmt(e, 2), '', st.e ? 'your value' : 'estimate')),
      st.P && best.roc <= 0 ? verdict('Not enough power to climb at this mass and altitude.', 'bad') : null);
    const vs = []; for (let v = Vmp * 0.75; v <= Vmd * 2.6; v += Vmd / 50) vs.push(v);
    lineChart(ch.svg, [{ label: 'Power required', pts: vs.map(v => [fromMS(v, st.u), Preq(v) / 1000]) }], { xlab: `True airspeed (${SPD[st.u][1]})`, ylab: 'Power (kW)', unit: 'kW', ylo: 0,
      hlines: st.P ? [{ y: Pav / 1000, label: `available ${fmt(Pav / 1000, 1)} kW`, color: '#5fd38d' }] : [], marks: [{ x: fromMS(Vmp, st.u), label: 'min sink' }, { x: fromMS(Vmd, st.u), label: 'best glide' }], H: 220 });
  }
  bind('aero.climb', st, I, render); render();
  return card('Climb and glide', 'power required and available', controls(field('Mass (kg)', I.m), field('Wing area (m²)', I.S), field('CD0', I.cd0), field('Aspect ratio', I.AR), field('Oswald e', I.e, 'blank = estimate'), field('Shaft power (kW)', I.P, '0 = glider'), field('Prop efficiency (%)', I.eta), field('Glide from height', I.h), field('Speed unit', I.u), ...atmFields(I)), out, ch.node,
    note('Parabolic drag polar. Rate of climb = (η·P − P required) / W; power available is taken as constant with speed, a fair assumption for a fixed-pitch propeller near Vy.'));
}

function rangeCard() {
  const st = state('aero.range', { kind: 'elec', m: 12, ld: 12, wh: 400, use: 85, eta: 65, v: 20, sfc: 0.3, etap: 80, fuel: 60, mj: 6000, tsfc: 0.07, vj: 220 });
  const I = { m: num(st.m, { min: 0.01 }), ld: num(st.ld, { min: 1 }), wh: num(st.wh, { min: 0 }), use: num(st.use, { min: 10, max: 100 }), eta: num(st.eta, { min: 10, max: 100 }), v: num(st.v, { min: 0.1 }), sfc: num(st.sfc, { min: 0.01 }), etap: num(st.etap, { min: 10, max: 95 }), fuel: num(st.fuel, { min: 0 }), mj: num(st.mj, { min: 0.01 }), tsfc: num(st.tsfc, { min: 0.001 }), vj: num(st.vj, { min: 1 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    if (st.kind === 'elec') {
      ctl.replaceChildren(controls(field('Mass (kg)', I.m), field('Cruise L/D', I.ld, 'about 85% of best'), field('Battery energy (Wh)', I.wh), field('Usable (%)', I.use), field('Motor × prop efficiency (%)', I.eta, '55–75'), field('Cruise speed (m/s)', I.v)));
      const E = st.wh * 3600 * st.use / 100, Rg = E * st.eta / 100 * st.ld / (st.m * G0), P = st.m * G0 * st.v / st.ld / (st.eta / 100);
      out.replaceChildren(tiles(tile('Range', fmt(Rg / 1000, 1), 'km', 'still air'), tile('Endurance at this speed', fmt(Rg / st.v / 60, 0), 'min'), tile('Battery power in cruise', pwr(P), '', `${fmt(P / (st.wh / 1), 2)} C-rate equivalent`), tile('Energy per km', fmt(P / st.v * 1000 / 3600, 1), 'Wh/km')));
    } else if (st.kind === 'prop') {
      ctl.replaceChildren(controls(field('Take-off mass (kg)', I.m), field('Cruise L/D', I.ld), field('Fuel mass (kg)', I.fuel), field('BSFC (kg/kWh)', I.sfc, 'piston ≈ 0.25–0.3'), field('Prop efficiency (%)', I.etap), field('Cruise speed (m/s)', I.v)));
      const c = st.sfc / 3.6e6, m1 = st.m - st.fuel, Rg = m1 > 0 ? (st.etap / 100) / (G0 * c) * st.ld * Math.log(st.m / m1) : NaN;
      out.replaceChildren(m1 > 0 ? tiles(tile('Range (Breguet)', fmt(Rg / 1000, 0), 'km', `${fmt(Rg / 1852, 0)} NM, no reserve`), tile('Endurance at this speed', fmt(Rg / st.v / 3600, 1), 'h')) : verdict('Fuel mass must be less than take-off mass.', 'bad'));
    } else {
      ctl.replaceChildren(controls(field('Take-off mass (kg)', I.mj), field('Cruise L/D', I.ld), field('Fuel mass (kg)', I.fuel), field('TSFC (kg/(N·h))', I.tsfc, 'turbofan ≈ 0.05–0.07'), field('Cruise speed (m/s)', I.vj)));
      const c = st.tsfc / 3600, m1 = st.mj - st.fuel, Rg = m1 > 0 ? st.vj / (G0 * c) * st.ld * Math.log(st.mj / m1) : NaN, En = m1 > 0 ? 1 / (G0 * c) * st.ld * Math.log(st.mj / m1) : NaN;
      out.replaceChildren(m1 > 0 ? tiles(tile('Range (Breguet)', fmt(Rg / 1000, 0), 'km', `${fmt(Rg / 1852, 0)} NM, no reserve`), tile('Endurance', fmt(En / 3600, 1), 'h', 'at the L/D given')) : verdict('Fuel mass must be less than take-off mass.', 'bad'));
    }
  }
  bind('aero.range', st, I, render); render();
  return card('Range and endurance', 'electric, propeller and jet', chips(st, 'kind', [['elec', 'Electric'], ['prop', 'Propeller (fuel)'], ['jet', 'Jet']], () => { window.CMS.store.set('aero.range', st); render(); }), ctl, out,
    note('Breguet range equations in still air with constant L/D; electric range R = E·η·(L/D) / (m·g). Keep a reserve: 20–30 minutes or 20% for drones.'));
}

// ===================== Reference extras =====================
const TYPICAL = [
  ['Clean wing CLmax', '1.2–1.6', 'plain aerofoil, Re > 10⁶'], ['Plain / split flap CLmax', '1.6–2.0', ''], ['Slotted / Fowler flap CLmax', '2.0–2.6', 'airliners with slats 2.6–3.2'], ['Low-Re model wing CLmax', '0.9–1.3', 'Re 10⁵–3×10⁵'],
  ['CD0 sailplane', '0.008–0.012', ''], ['CD0 clean light aircraft', '0.025–0.035', ''], ['CD0 fixed-gear trainer', '0.035–0.045', ''], ['CD0 fixed-wing UAV / model', '0.03–0.06', ''],
  ['Oswald e', '0.7–0.85', 'straight wing; 0.6–0.75 swept'], ['L/D max sailplane', '35–60', ''], ['L/D max light aircraft', '8–12', ''], ['L/D max airliner', '16–20', ''], ['L/D max multirotor (forward flight)', '3–5', ''],
  ['Propeller efficiency (cruise)', '75–85%', 'fixed pitch, matched'], ['Rotor figure of merit', '0.55–0.75', 'small drone props 0.5–0.65'], ['Motor + ESC efficiency', '75–90%', 'brushless'], ['LiPo specific energy', '150–250 Wh/kg', 'pack level'],
  ['Wing loading model / UAV', '20–80 N/m²', '2–8 kg/m²'], ['Wing loading light aircraft', '400–800 N/m²', ''], ['Disc loading drone', '50–250 N/m²', ''],
];
function isaTableCard() {
  const rows = []; for (let km = 0; km <= 15; km++) { const A = isa(km * 1000); rows.push([km * 1000, fmt(km * 3280.84, 0), fmt(A.T - 273.15, 1), fmt(A.p / 100, 1), fmt(A.rho, 4), fmt(A.sigma, 4), fmt(A.a, 1)]); }
  return card('ISA table', 'calculated from the standard model', el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Altitude (m)', 'ft', 'T (°C)', 'p (hPa)', 'ρ (kg/m³)', 'σ', 'a (m/s)'].map(h => el('th', { text: h })))),
    el('tbody', {}, rows.map(r => el('tr', {}, r.map((c, i) => el(i ? 'td' : 'th', { class: i ? 'num' : '', text: String(c) }))))))));
}
const typicalCard = () => card('Typical values', 'for first sizing', el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('tbody', {}, TYPICAL.map(([a, b, c]) => el('tr', {}, el('th', { text: a }), el('td', { class: 'num', text: b }), el('td', { class: 'cond', text: c })))))),
  note('Typical ranges from aircraft design texts (Raymer, Roskam) and drone component data. Use your own measured or supplier values when you have them.'));

const col = (...k) => el('div', { class: 'tk-col' }, ...k);
const grid = (a, b) => el('div', { class: 'tk-grid' }, a, b);
$('#view-atmos').replaceChildren(grid(col(isaCard(), reynoldsCard()), col(airspeedCard(), pitotCard())));
$('#view-wing').replaceChildren(grid(col(geometryCard(), liftCurveCard()), col(liftDragCard(), bodyDragCard())));
$('#view-thrust').replaceChildren(grid(col(propCard(), jetCard()), col(edfCard(), hoverCard())));
$('#view-perf').replaceChildren(grid(col(stallCard(), vnCard()), col(turnCard(), climbGlideCard(), rangeCard())));
window.CMS.aero = { isa, densityAlt, refCards: () => [isaTableCard(), typicalCard()] };
})();
