/* Radiation mode: the electromagnetic spectrum, visible light, infrared, ultraviolet and radio / telemetry.
   Standard physics (Planck, Stefan–Boltzmann, Wien, inverse square, Snell, Friis free-space loss, Fresnel zones) as
   first estimates: lamp, sensor and radio data sheets, and the exposure limits that apply where you work, take precedence. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const H = 6.62607015e-34, C = 299792458, KB = 1.380649e-23, QE = 1.602176634e-19, SIGMA = 5.670374419e-8, HC_EVNM = 1239.84198;

// ---------- drawing helpers ----------
const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', BLUE = '#5aa0ff', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', VIOLET = '#b388ff', GROUND = '#3a4556', GROUNDS = '#6b7a90';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 8)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s })];
}
let gid = 0;
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const presetRow = (key, st, I, P, render, k = 'preset') => chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { for (const [f, v] of Object.entries(P[st[k]])) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); });
const sci = (v, unit) => { if (!isFinite(v)) return '—'; const P = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']]; const a = Math.abs(v); const [m, p] = P.find(([m]) => a >= m) || P[P.length - 1]; return `${fmt(v / m, v / m >= 100 ? 0 : v / m >= 10 ? 1 : 2)} ${p}${unit}`; };
const len = m => m >= 1000 ? `${fmt(m / 1000, 2)} km` : m >= 1 ? `${fmt(m, 2)} m` : m >= 1e-3 ? `${fmt(m * 1000, 2)} mm` : m >= 1e-6 ? `${fmt(m * 1e6, 2)} µm` : m >= 1e-9 ? `${fmt(m * 1e9, 1)} nm` : m >= 1e-12 ? `${fmt(m * 1e12, 1)} pm` : `${m.toExponential(2)} m`;

// ---------- physics ----------
const planck = (lamM, TK) => 2 * H * C * C / lamM ** 5 / (Math.exp(H * C / (lamM * KB * TK)) - 1); // spectral radiance W/(m²·sr·m)
const wien = TK => 2.897771955e-3 / TK; // m
// approximate colour of a wavelength (380–780 nm) for drawing
function lamRGB(nm) {
  let r = 0, g = 0, b = 0;
  if (nm >= 380 && nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else if (nm <= 780) r = 1;
  const f = nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? 0.3 + 0.7 * (780 - nm) / 80 : 1, c = v => Math.round(255 * Math.max(0, v * f) ** 0.8);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
// colour of a black body at T kelvin (Tanner Helland approximation)
function kRGB(K) {
  const t = K / 100, cl = v => Math.max(0, Math.min(255, Math.round(v)));
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592, g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492, b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return `rgb(${cl(r)},${cl(g)},${cl(b)})`;
}

// =====================================================================
// SPECTRUM
// =====================================================================
const BANDS = [ // [key, name, from m, to m, colour, sources, uses, hazards]
  ['bgamma', 'Gamma rays', 1e-14, 1e-11, '#e05bd0', 'radioactive decay, nuclear reactions', 'sterilisation, radiotherapy, industrial radiography', 'ionising: dose limits and shielding apply'],
  ['bxray', 'X-rays', 1e-11, 1e-8, '#9b6bff', 'X-ray tubes, synchrotrons', 'medical imaging, NDT of welds and composites, CT', 'ionising: controlled areas, dosimetry'],
  ['buv', 'Ultraviolet', 1e-8, 3.8e-7, '#7c6bff', 'sun, mercury and LED UV lamps, welding arcs', 'curing adhesives and coatings, sterilising, fluorescent inspection', 'skin and eye damage; below about 124 nm ionising'],
  ['bvis', 'Visible light', 3.8e-7, 7.8e-7, '#ffffff', 'sun, lamps, LEDs, lasers', 'seeing, lighting, cameras, fibre and laser measurement', 'bright sources and lasers damage the eye'],
  ['bir', 'Infrared', 7.8e-7, 1e-3, '#ff5a3c', 'everything warm, heaters, IR LEDs and lasers', 'thermal imaging, IR thermometers, heating and curing, remote controls, fibre comms', 'burns and eye damage from intense sources'],
  ['bmicro', 'Microwaves', 1e-3, 1, '#ffb347', 'magnetrons, radar, Wi-Fi, phones', 'radar, satellite links, Wi-Fi, 2.4 and 5.8 GHz control and video, microwave heating', 'heating at high power density: RF exposure limits'],
  ['bradio', 'Radio waves', 1, 1e5, '#ffd166', 'transmitters, lightning', 'broadcast, telemetry (433, 868, 915 MHz), RFID, navigation', 'RF burns near high-power antennas'],
];
const UNITS = { nm: ['nm', 1e-9, 'l'], um: ['µm', 1e-6, 'l'], mm: ['mm', 1e-3, 'l'], m: ['m', 1, 'l'], hz: ['Hz', 1, 'f'], khz: ['kHz', 1e3, 'f'], mhz: ['MHz', 1e6, 'f'], ghz: ['GHz', 1e9, 'f'], thz: ['THz', 1e12, 'f'], ev: ['eV', 1, 'e'] };
const toLam = (v, u) => { const [, k, t] = UNITS[u]; return t === 'l' ? v * k : t === 'f' ? C / (v * k) : HC_EVNM / v * 1e-9; };
const bandOf = lam => BANDS.find(b => lam >= b[2] && lam < b[3]) || (lam < 1e-14 ? BANDS[0] : BANDS[BANDS.length - 1]);
function spectrumSvg(lam) {
  const W = 600, L = 20, R = 580, lo = -14, hi = 5, X = m => L + (Math.log10(m) - lo) / (hi - lo) * (R - L), k = [title(16, 18, 'The electromagnetic spectrum (wavelength, log scale)')];
  const y0 = 40, hgt = 34;
  for (const b of BANDS) { const x1 = X(b[2]), x2 = X(b[3]); k.push(sv('rect', { x: x1, y: y0, width: x2 - x1, height: hgt, fill: b[4], 'fill-opacity': b[0] === 'bvis' ? 0.0 : 0.35, stroke: b[4], 'stroke-width': 0.8 })); }
  // visible band as a rainbow
  const gi = 'rb' + (++gid), stops = []; for (let n = 380; n <= 780; n += 20) stops.push(sv('stop', { offset: `${(n - 380) / 4}%`, 'stop-color': lamRGB(n) }));
  const gdef = sv('defs', {}, sv('linearGradient', { id: gi, x1: 0, x2: 1, y1: 0, y2: 0 }, ...stops)); k.unshift(gdef);
  k.push(sv('rect', { x: X(3.8e-7), y: y0, width: X(7.8e-7) - X(3.8e-7), height: hgt, fill: `url(#${gi})` }));
  const lab = { bgamma: 'γ', bxray: 'X-ray', buv: 'UV', bvis: '', bir: 'infrared', bmicro: 'microwave', bradio: 'radio' };
  for (const b of BANDS) { const x1 = X(b[2]), x2 = X(b[3]); if (lab[b[0]]) k.push(T((x1 + x2) / 2, y0 + 21, lab[b[0]], { c: INK, s: 11, w: 600 })); k.push(ii((x1 + x2) / 2, y0 + hgt + 14, b[0])); }
  for (let e = lo + 3; e <= hi - 3; e += 3) k.push(ln(X(10 ** e), y0 + hgt, X(10 ** e), y0 + hgt + 4, { c: '#5b6676' }), T(X(10 ** e), y0 - 4, len(10 ** e), { s: 10 }));
  // frequency scale
  for (const [f, t] of [[3e20, '300 EHz'], [3e17, '300 PHz'], [3e14, '300 THz'], [3e11, '300 GHz'], [3e8, '300 MHz'], [3e5, '300 kHz']]) { const x = X(C / f); if (x > L && x < R) k.push(T(x, y0 + hgt + 32, t, { s: 9.5, c: '#7d8a9c' })); }
  k.push(T(L, y0 + hgt + 32, 'f:', { a: 'start', s: 9.5, c: '#7d8a9c' }));
  // marker
  const mx = X(Math.min(Math.max(lam, 1.01e-14), 0.99e5));
  k.push(sv('polygon', { points: `${mx},${y0 - 2} ${mx - 6},${y0 - 12} ${mx + 6},${y0 - 12}`, fill: INK }), ln(mx, y0, mx, y0 + hgt, { c: INK, w: 2 }));
  // magnified visible band
  const vy = 140, vx1 = 60, vx2 = 540, VX = nm => vx1 + (nm - 380) / 400 * (vx2 - vx1);
  k.push(ln(X(3.8e-7), y0 + hgt, vx1, vy, { c: '#5b6676', d: '2 3' }), ln(X(7.8e-7), y0 + hgt, vx2, vy, { c: '#5b6676', d: '2 3' }), sv('rect', { x: vx1, y: vy, width: vx2 - vx1, height: 26, fill: `url(#${gi})`, rx: 3 }));
  for (const nm of [400, 450, 500, 550, 600, 650, 700, 750]) k.push(T(VX(nm), vy + 40, `${nm}`, { s: 10 }));
  k.push(T(vx1 - 6, vy + 17, 'UV', { a: 'end', s: 10.5, c: VIOLET }), T(vx2 + 6, vy + 17, 'IR', { a: 'start', s: 10.5, c: RED }), T(300, vy + 56, 'visible light, nm: violet · blue · green · yellow · orange · red', { s: 10.5 }));
  const nm = lam * 1e9; if (nm >= 380 && nm <= 780) k.push(sv('polygon', { points: `${VX(nm)},${vy - 2} ${VX(nm) - 6},${vy - 12} ${VX(nm) + 6},${vy - 12}`, fill: INK }));
  return mk(W, 210, 'Electromagnetic spectrum with the visible band magnified', k);
}
function spectrumCard() {
  const st = state('rad.spec', { v: 550, u: 'nm' });
  const I = { v: num(st.v, { min: 1e-30 }), u: sel(st.u, Object.entries(UNITS).map(([k, u]) => [k, u[0]])) };
  const out = el('div'), fig = figBox();
  function render() {
    const lam = toLam(st.v, st.u), f = C / lam, eV = HC_EVNM / (lam * 1e9), b = bandOf(lam), nm = lam * 1e9;
    out.replaceChildren(tiles(tile('Wavelength', len(lam)), tile('Frequency', sci(f, 'Hz')), tile('Photon energy', eV >= 0.01 ? fmt(eV, eV < 10 ? 3 : 0) : eV.toExponential(2), 'eV', `${(eV * QE).toExponential(2)} J`), tile('Band', b[1], '', nm >= 380 && nm <= 780 ? 'visible colour shown on the scale' : '')),
      eV >= 12.4 ? verdict('Ionising radiation (photon energy above about 10–12 eV): it can break chemical bonds and damage DNA. Dose limits, shielding and trained people apply.', 'bad') : nm >= 100 && nm < 400 ? verdict('Ultraviolet: non-ionising, but damages skin and eyes. See the UV tab for exposure limits.', 'warn') : null,
      note(`Used for: ${b[6]}. Hazards: ${b[7]}.`));
    fig.replaceChildren(spectrumSvg(lam));
  }
  bind('rad.spec', st, I, render); render();
  const quick = el('div', { class: 'chips' }, [['Gamma (Co-60)', 1.17, 'ev'], ['Dental X-ray', 0.03, 'nm'], ['UV-C germicidal', 254, 'nm'], ['UV LED cure', 365, 'nm'], ['Green', 532, 'nm'], ['Red', 650, 'nm'], ['IR LED', 940, 'nm'], ['Fibre comms', 1550, 'nm'], ['Thermal camera', 10, 'um'], ['5.8 GHz video', 5.8, 'ghz'], ['2.4 GHz', 2.4, 'ghz'], ['868 MHz telemetry', 868, 'mhz'], ['FM radio', 100, 'mhz']].map(([t, v, u]) =>
    el('button', { class: 'chip', type: 'button', text: t, onclick: () => { st.v = v; st.u = u; I.v.value = v; I.u.value = u; store.set('rad.spec', st); render(); } })));
  return card('Electromagnetic spectrum', 'wavelength, frequency, photon energy and band', controls(field('Value', I.v), field('Unit', I.u)), quick, fig, out,
    note('All are the same thing, light in the widest sense: λ = c / f and E = h·f = 1239.8 / λ(nm) eV. Shorter wavelength means higher frequency and more energy per photon.'));
}
function bandsCard() {
  return card('Bands of the spectrum', 'wavelength, frequency, energy, uses and hazards', table(['Band', 'Wavelength', 'Frequency', 'Photon energy', 'Uses', 'Hazards'],
    BANDS.map(b => [b[1], `${len(b[2])} – ${len(b[3])}`, `${sci(C / b[3], 'Hz')} – ${sci(C / b[2], 'Hz')}`, `${(HC_EVNM / (b[3] * 1e9)).toPrecision(2)} – ${(HC_EVNM / (b[2] * 1e9)).toPrecision(2)} eV`, b[6], b[7]])),
    note('Band edges are conventions; neighbouring bands overlap (for example far infrared and microwaves, soft X-rays and extreme UV).'));
}

// =====================================================================
// VISIBLE LIGHT
// =====================================================================
const TASKS = [[50, 'Store room, car park'], [100, 'Corridor, stairs'], [300, 'Assembly, rough work'], [500, 'Office, general workshop, layup room'], [750, 'Fine work, machining, wiring'], [1000, 'Precision assembly, inspection'], [2000, 'Fine inspection, colour matching']];
function beamCard() {
  const st = state('rad.beam', { w: 50, eff: 130, ang: 60, d: 3, task: 500 });
  const I = { w: num(st.w, { min: 0.1 }), eff: num(st.eff, { min: 1, max: 250 }), ang: num(st.ang, { min: 1, max: 179 }), d: num(st.d, { min: 0.05 }), task: sel(st.task, TASKS.map(([v, t]) => [v, `${v} lx: ${t}`])) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const lm = st.w * st.eff, th = st.ang * Math.PI / 180, omega = 2 * Math.PI * (1 - Math.cos(th / 2)), cd = lm / omega, Ec = cd / st.d ** 2, r = st.d * Math.tan(th / 2), Eavg = lm / (Math.PI * r * r);
    out.replaceChildren(tiles(tile('Light output', fmt(lm, 0), 'lm', `${st.w} W × ${st.eff} lm/W`), tile('Intensity', fmt(cd, 0), 'cd', `in a ${st.ang}° beam`), tile('At the centre', fmt(Ec, 0), 'lux', `${st.d} m away`), tile('Spot diameter', fmt(2 * r, 2), 'm', `average ${fmt(Eavg, 0)} lux`)),
      Ec < +st.task ? verdict(`Below the ${st.task} lux suggested for this task: move it closer, narrow the beam or use more light.`, 'warn') : verdict(`Meets the ${st.task} lux suggested for this task at the centre of the spot.`, 'good'));
    const k = [title(16, 18, 'Beam from the lamp to the work')], lx = 200, ly = 40, fy = 200, sc = Math.min(1, 140 / Math.max(r, 0.01) / ((fy - ly) / st.d)), half = Math.min(260, r / st.d * (fy - ly));
    k.push(sv('rect', { x: 0, y: fy, width: 600, height: 40, fill: GROUND }), ln(0, fy, 600, fy, { c: GROUNDS }));
    k.push(sv('polygon', { points: `${lx - 10},${ly + 6} ${lx + 10},${ly + 6} ${lx + half},${fy} ${lx - half},${fy}`, fill: '#fff2b3', 'fill-opacity': 0.14, stroke: '#ffe28a', 'stroke-dasharray': '4 4' }));
    k.push(sv('rect', { x: lx - 18, y: ly - 10, width: 36, height: 16, rx: 4, fill: '#56657c', stroke: STEEL }), sv('ellipse', { cx: lx, cy: ly + 7, rx: 10, ry: 3, fill: '#fff2b3' }));
    k.push(sv('path', { d: `M${lx} ${ly + 40} m${-Math.sin(th / 2) * 34} ${Math.cos(th / 2) * 34 - 34} A34 34 0 0 0 ${lx + Math.sin(th / 2) * 34} ${ly + 6 + Math.cos(th / 2) * 34}`, fill: 'none', stroke: AMBER, opacity: 0 }));
    k.push(T(lx, ly + 50, `${st.ang}°`, { c: AMBER }), ln(lx, ly + 6, lx, fy, { c: '#7d8a9c', d: '2 3' }));
    k.push(dimL(lx + half + 20 > 580 ? 40 : lx + half + 20, ly + 6, lx + half + 20 > 580 ? 40 : lx + half + 20, fy, `${st.d} m`), dimL(lx - half, fy + 18, lx + half, fy + 18, `spot Ø${fmt(2 * r, 2)} m`, { ly: fy + 34, tc: '#e8ecf2' }));
    k.push(T(450, 80, `${fmt(Ec, 0)} lux`, { a: 'start', c: '#ffe28a', w: 700, s: 16 }), T(450, 98, 'at the centre', { a: 'start' }), T(450, 124, `${fmt(cd, 0)} cd`, { a: 'start', c: INK }), T(450, 140, `${fmt(lm, 0)} lm in total`, { a: 'start', s: 10.5 }));
    k.push(ii(lx + 30, ly - 4, 'lamp'), ii(lx + 24, ly + 46, 'beamangle'), ii(436, 76, 'lux'));
    fig.replaceChildren(mk(600, 240, 'Lamp beam, spot size and illuminance', k));
    const ds = Array.from({ length: 40 }, (_, i) => st.d * (0.25 + 2.75 * i / 39));
    lineChart(ch.svg, [{ label: 'Centre lux', pts: ds.map(d => [d, cd / d ** 2]) }], { xlab: 'Distance (m)', ylab: 'Illuminance (lux)', unit: 'lx', ylo: 0, H: 190, hlines: [{ y: +st.task, label: `${st.task} lux needed`, color: '#7d8a9c' }], points: [{ x: st.d, y: Ec, label: 'you' }] });
  }
  bind('rad.beam', st, I, render); render();
  return card('Lamp beam and lux', 'lumens, candela, lux and spot size', controls(field('Lamp power (W)', I.w), field('Efficacy (lm/W)', I.eff, 'LED 100–200, halogen 15–25'), field('Beam angle (°)', I.ang), field('Distance (m)', I.d), field('Task', I.task)), fig, out, h4('Lux falls with the square of distance'), ch.node,
    note('Candela = lumens ÷ beam solid angle; lux = candela ÷ distance² on the beam axis. Suggested task levels are typical of lighting guides (EN 12464-1 and CIBSE): check the standard for your workplace.'));
}
function roomCard() {
  const st = state('rad.room', { L: 10, W: 6, E: 500, lm: 4000, uf: 0.6, mf: 0.8 });
  const I = { L: num(st.L, { min: 1 }), W: num(st.W, { min: 1 }), E: num(st.E, { min: 10 }), lm: num(st.lm, { min: 50 }), uf: num(st.uf, { min: 0.1, max: 1 }), mf: num(st.mf, { min: 0.3, max: 1 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const A = st.L * st.W, need = st.E * A / (st.lm * st.uf * st.mf), cols = Math.max(1, Math.round(Math.sqrt(need * st.L / st.W))), rows = Math.max(1, Math.ceil(need / cols)), n = rows * cols, Ereal = n * st.lm * st.uf * st.mf / A;
    out.replaceChildren(tiles(tile('Fittings needed', String(Math.ceil(need)), '', `${fmt(need, 1)} by calculation`), tile('Layout', `${cols} × ${rows}`, '', `${n} fittings, spacing ${fmt(st.L / cols, 2)} × ${fmt(st.W / rows, 2)} m`), tile('Average lux', fmt(Ereal, 0), 'lx', `target ${st.E}`), tile('Lighting power density', fmt(n * st.lm / 130 / A, 1), 'W/m²', 'at 130 lm/W')));
    const k = [title(16, 18, `Plan of the room: ${cols} × ${rows} fittings`)], sc = Math.min(500 / st.L, 150 / st.W), x0 = 50, y0 = 40, w = st.L * sc, h = st.W * sc;
    k.push(sv('rect', { x: x0, y: y0, width: w, height: h, fill: '#232a33', stroke: STEEL }));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const cx = x0 + (i + 0.5) * w / cols, cy = y0 + (j + 0.5) * h / rows; k.push(sv('circle', { cx, cy, r: Math.min(16, w / cols / 2.2, h / rows / 2.2), fill: '#ffe28a', 'fill-opacity': 0.12 }), sv('rect', { x: cx - 8, y: cy - 3, width: 16, height: 6, rx: 2, fill: '#fff2b3' })); }
    k.push(dimL(x0, y0 + h + 14, x0 + w, y0 + h + 14, `${st.L} m`, { ly: y0 + h + 30 }), dimL(x0 - 14, y0, x0 - 14, y0 + h, `${st.W} m`, { lx: x0 - 18, a: 'end' }), ii(x0 + w + 16, y0 + 10, 'lumenmethod'));
    fig.replaceChildren(mk(600, y0 + h + 40, 'Room lighting layout', k));
  }
  bind('rad.room', st, I, render); render();
  return card('Room lighting', 'lumen method: how many fittings', controls(field('Room length (m)', I.L), field('Room width (m)', I.W), field('Target (lux)', I.E), field('Lumens per fitting', I.lm), field('Utilisation factor', I.uf, '0.4 dark, tall room – 0.7 light, low room'), field('Maintenance factor', I.mf, 'dirt and lamp ageing, 0.7–0.9')), fig, out,
    note('N = E·A / (Φ·UF·MF). Keep spacing below about 1.5 × the mounting height above the work for even light.'));
}
function colourCard() {
  const st = state('rad.cct', { K: 4000 });
  const I = { K: el('input', { type: 'range', min: 1500, max: 10000, step: 100, value: st.K, 'aria-label': 'Colour temperature' }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const K = +st.K, peak = wien(K) * 1e9, kind = K < 3000 ? 'warm white (homes, halogen)' : K < 4500 ? 'neutral white (offices, workshops)' : K < 6500 ? 'cool white / daylight (inspection)' : 'cold, bluish (overcast sky)';
    out.replaceChildren(tiles(tile('Colour temperature', fmt(K, 0), 'K', kind), tile('Black-body peak', fmt(peak, 0), 'nm', peak > 780 ? 'in the infrared: most energy is heat' : 'in the visible')));
    const k = [title(16, 18, 'What that colour temperature looks like')], scale = [1800, 2700, 3000, 4000, 5000, 6500, 9000];
    k.push(sv('rect', { x: 20, y: 34, width: 180, height: 90, rx: 10, fill: kRGB(K), stroke: '#5b6676' }), T(110, 140, `${fmt(K, 0)} K`, { c: INK, w: 600 }));
    scale.forEach((t, i) => k.push(sv('rect', { x: 230 + i * 50, y: 52, width: 44, height: 44, rx: 6, fill: kRGB(t), stroke: Math.abs(t - K) < 300 ? INK : 'none', 'stroke-width': 2 }), T(252 + i * 50, 112, `${t}`, { s: 10 })));
    k.push(T(230, 40, 'candle · warm LED · halogen · neutral · daylight · overcast', { a: 'start', s: 10 }), ii(210, 40, 'cct'));
    fig.replaceChildren(mk(600, 150, 'Colour temperature swatch', k));
    const ls = Array.from({ length: 90 }, (_, i) => 200 + i * 20), mx = Math.max(...ls.map(l => planck(l * 1e-9, K)));
    lineChart(ch.svg, [{ label: 'Relative output', pts: ls.map(l => [l, planck(l * 1e-9, K) / mx * 100]), fill: true, color: 'var(--series-2)' }], { xlab: 'Wavelength (nm)', ylab: 'Relative (%)', unit: '%', ylo: 0, H: 190, marks: [{ x: 380, label: 'visible from' }, { x: 780, label: 'to' }] });
  }
  I.K.addEventListener('input', () => { st.K = +I.K.value; store.set('rad.cct', st); render(); });
  render();
  return card('Colour temperature', 'warm to cool white, and the black-body spectrum', field('Colour temperature (K)', I.K), fig, out, h4('Black-body spectrum at this temperature'), ch.node,
    note('Hot objects glow with a black-body spectrum; LEDs and fluorescent lamps are rated by the colour temperature they look like (CCT). Colour rendering (CRI, Ra) is separate: use CRI 90+ for colour matching and inspection.'));
}
const MEDIA = [[1, 'Air'], [1.333, 'Water'], [1.49, 'Acrylic (PMMA)'], [1.52, 'Glass (crown)'], [1.55, 'Epoxy resin'], [1.586, 'Polycarbonate'], [1.468, 'Fibre core (silica)'], [1.462, 'Fibre cladding'], [1.77, 'Sapphire'], [2.42, 'Diamond']];
function refractCard() {
  const st = state('rad.snell', { n1: 1.52, n2: 1, a: 30 });
  const I = { n1: sel(st.n1, MEDIA), n2: sel(st.n2, MEDIA), a: num(st.a, { min: 0, max: 89.9 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const n1 = +st.n1, n2 = +st.n2, a = st.a * Math.PI / 180, s2 = n1 * Math.sin(a) / n2, tir = s2 > 1, b = tir ? NaN : Math.asin(s2), crit = n1 > n2 ? Math.asin(n2 / n1) * 180 / Math.PI : null, R0 = ((n1 - n2) / (n1 + n2)) ** 2, na = n1 > n2 ? Math.sqrt(n1 * n1 - n2 * n2) : null;
    out.replaceChildren(tiles(tile('Refracted angle', tir ? '—' : fmt(b * 180 / Math.PI, 1), tir ? '' : '°', tir ? 'total internal reflection' : 'from the normal'), tile('Critical angle', crit == null ? '—' : fmt(crit, 1), crit == null ? '' : '°', crit == null ? 'only going into a lower index' : 'beyond it, all light reflects'),
      tile('Reflected at normal incidence', fmt(R0 * 100, 1), '%'), na ? tile('Numerical aperture', fmt(na, 3), '', `acceptance cone ±${fmt(Math.asin(Math.min(1, na)) * 180 / Math.PI, 1)}° in air`) : null));
    const cx = 300, cy = 120, R = 95, k = [title(16, 18, tir ? 'Total internal reflection' : 'Refraction at the boundary')];
    k.push(sv('rect', { x: 120, y: 30, width: 360, height: 90, fill: '#5aa0ff', 'fill-opacity': 0.06 + Math.min(0.3, (n1 - 1) * 0.25) }), sv('rect', { x: 120, y: 120, width: 360, height: 90, fill: '#5aa0ff', 'fill-opacity': 0.06 + Math.min(0.3, (n2 - 1) * 0.25) }));
    k.push(ln(120, cy, 480, cy, { c: STEEL, w: 1.5 }), ln(cx, 26, cx, 214, { c: '#7d8a9c', d: '4 4' }), T(128, 46, `${MEDIA.find(m => m[0] === n1)?.[1] || ''} n = ${n1}`, { a: 'start', c: INK }), T(128, 204, `${MEDIA.find(m => m[0] === n2)?.[1] || ''} n = ${n2}`, { a: 'start', c: INK }));
    const ix = cx - R * Math.sin(a), iy = cy - R * Math.cos(a);
    k.push(arrow(ix, iy, cx, cy, '#ffe28a', 2.4), arrow(cx, cy, cx + R * Math.sin(a), cy - R * Math.cos(a), '#ffe28a', tir ? 2.4 : 1));
    if (!tir) k.push(arrow(cx, cy, cx + R * Math.sin(b), cy + R * Math.cos(b), '#ffe28a', 2.4), T(cx + 8, cy + 78, `${fmt(b * 180 / Math.PI, 1)}°`, { a: 'start', c: AMBER }));
    k.push(T(cx - 8, cy - 70, `${st.a}°`, { a: 'end', c: AMBER }), T(cx + 4, 22, 'normal', { a: 'start', s: 10 }));
    k.push(ii(cx - 14, 18, 'normalline'), ii(cx + R * Math.sin(a) + 14, cy - R * Math.cos(a), tir ? 'tir' : 'reflection'), ii(470, cy - 12, 'refindex'));
    fig.replaceChildren(mk(600, 220, 'Snell refraction diagram', k));
  }
  bind('rad.snell', st, I, render); render();
  return card('Refraction and fibre optics', 'Snell\'s law, critical angle, numerical aperture', controls(field('Light starts in', I.n1), field('Goes into', I.n2), field('Angle from the normal (°)', I.a)), fig, out,
    note('n₁·sin θ₁ = n₂·sin θ₂. Going from a higher to a lower index beyond the critical angle, all light reflects: that keeps light inside an optical fibre, a light guide or a prism.'));
}

// =====================================================================
// INFRARED
// =====================================================================
const EMISS = [['Polished aluminium', 0.05], ['Anodised aluminium', 0.8], ['Polished stainless steel', 0.1], ['Oxidised steel', 0.8], ['Polished copper', 0.03], ['Oxidised copper', 0.65], ['Polished brass', 0.05], ['Gold (plated)', 0.02], ['Matt paint (any colour)', 0.93], ['Black paint', 0.95], ['Carbon fibre (CFRP)', 0.88], ['Epoxy, resin, plastics', 0.9], ['Glass', 0.9], ['Water', 0.96], ['Human skin', 0.98], ['Concrete, brick', 0.92], ['Wood', 0.9], ['Rubber', 0.95], ['Release film, vacuum bag (thin)', 0.85], ['Electrical tape (black)', 0.95]];
const EMISS_OPTS = EMISS.map(([n, e]) => [e, `${n} (${e})`]);
function thermalCard() {
  const st = state('rad.therm', { T: 180, e: 0.9, A: 1, Ts: 20 });
  const I = { T: num(st.T, { min: -270 }), e: num(st.e, { min: 0.01, max: 1 }), A: num(st.A, { min: 0.0001 }), Ts: num(st.Ts, { min: -270 }), pick: sel('', [['', 'Pick a surface…'], ...EMISS_OPTS]) };
  I.pick.addEventListener('change', () => { if (I.pick.value) { st.e = +I.pick.value; I.e.value = st.e; store.set('rad.therm', st); render(); } });
  const out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const TK = st.T + 273.15, TsK = st.Ts + 273.15, Pe = st.e * SIGMA * st.A * TK ** 4, Pn = st.e * SIGMA * st.A * (TK ** 4 - TsK ** 4), lp = wien(TK) * 1e6, hr = 4 * st.e * SIGMA * ((TK + TsK) / 2) ** 3;
    out.replaceChildren(tiles(tile('Radiated', ...(Math.abs(Pe) >= 1000 ? [fmt(Pe / 1000, 2), 'kW'] : [fmt(Pe, 1), 'W']), `${fmt(Pe / st.A, 0)} W/m²`), tile('Net to surroundings', ...(Math.abs(Pn) >= 1000 ? [fmt(Pn / 1000, 2), 'kW'] : [fmt(Pn, 1), 'W']), `surroundings at ${st.Ts} °C`), tile('Peak wavelength', fmt(lp, 2), 'µm', lp > 0.78 ? 'infrared' : 'visible glow'),
      tile('Radiative coefficient', fmt(hr, 1), 'W/(m²·K)', 'compare with convection 5–25')),
      TK > 800 ? note('Above about 525 °C a surface starts to glow dull red as part of its radiation reaches the visible band.') : null);
    const k = [title(16, 18, 'Heat radiated from a surface')], y = 150;
    k.push(sv('rect', { x: 120, y, width: 260, height: 24, rx: 3, fill: kRGB(Math.max(1000, Math.min(TK, 6000))), 'fill-opacity': TK > 800 ? 0.9 : 0.25, stroke: '#ff8a65' }), T(250, y + 40, `surface ${st.T} °C, ε = ${st.e}`, { c: INK }));
    for (let i = 0; i < 7; i++) { const x = 140 + i * 37, len_ = 40 + 60 * Math.min(1, Math.log10(1 + Pe / st.A / 100) / 2); k.push(sv('path', { d: `M${x} ${y - 4} q6 ${-len_ / 4} 0 ${-len_ / 2} q-6 ${-len_ / 4} 0 ${-len_ / 2}`, fill: 'none', stroke: RED, 'stroke-width': 1.6 }), head(x, y - len_ + 6, x, y - len_ - 4, RED, 7)); }
    for (let i = 0; i < 3; i++) { const x = 430 + i * 40; k.push(sv('path', { d: `M${x} 40 q-6 18 0 36 q6 18 0 36`, fill: 'none', stroke: BLUE, 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }), head(x, 100, x, 112, BLUE, 6)); }
    k.push(T(460, 132, `back from the room at ${st.Ts} °C`, { s: 10.5, c: BLUE }), T(250, 34, `${fmt(Pe / st.A, 0)} W/m² · peak ${fmt(lp, 1)} µm`, { c: '#ff8a65', w: 600 }));
    k.push(ii(395, y + 12, 'emiss'), ii(130, 50, 'wienpeak'), ii(540, 50, 'netrad'));
    fig.replaceChildren(mk(600, 200, 'Thermal radiation from a surface', k));
    const ls = Array.from({ length: 120 }, (_, i) => 0.3 * (100 / 0.3) ** (i / 119)), M = l => Math.PI * planck(l * 1e-6, TK) * 1e-6 * st.e, Ms = l => Math.PI * planck(l * 1e-6, TsK) * 1e-6;
    leg.replaceChildren(lineChart(ch.svg, [{ label: `Surface ${st.T} °C`, pts: ls.map(l => [l, M(l)]), color: 'var(--series-2)', fill: true }, { label: `Room ${st.Ts} °C (ε 1)`, pts: ls.map(l => [l, Ms(l)]), color: 'var(--series-1)', dash: '5 4' }], { xlab: 'Wavelength (µm, log scale)', ylab: 'W/(m²·µm)', unit: 'W/m²µm', logx: true, xticks: [0.3, 0.5, 1, 2, 5, 10, 20, 50, 100], ylo: 0, H: 200, marks: [{ x: lp, label: 'peak' }, { x: 8, label: '8–14 µm camera band' }] }) || '');
  }
  bind('rad.therm', st, I, render); render();
  return card('Thermal radiation', 'Stefan–Boltzmann, Wien and the Planck curve', controls(field('Surface temperature (°C)', I.T), field('Emissivity ε', I.e), field('Surface', I.pick), field('Area (m²)', I.A), field('Surroundings (°C)', I.Ts)), fig, out, h4('Spectrum emitted'), ch.node, leg,
    note('P = ε·σ·A·T⁴ (T in kelvin); net exchange with large surroundings ε·σ·A·(T⁴ − Ts⁴). Peak wavelength λ = 2898 / T µm (Wien). Shiny metals emit little, which is why they are hard to read with an IR thermometer.'));
}
function irThermoCard() {
  const st = state('rad.irt', { ds: 12, d: 250, tgt: 50, Tt: 120, et: 0.1, es: 0.95, Tr: 20 });
  const I = { ds: num(st.ds, { min: 1 }), d: num(st.d, { min: 1 }), tgt: num(st.tgt, { min: 1 }), Tt: num(st.Tt), et: num(st.et, { min: 0.01, max: 1 }), es: num(st.es, { min: 0.1, max: 1 }), Tr: num(st.Tr) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function reading(Tt, et, es, Tr) { const W = et * Tt ** 4 + (1 - et) * Tr ** 4, x = (W - (1 - es) * Tr ** 4) / es; return x > 0 ? x ** 0.25 : NaN; }
  function render() {
    const spot = st.d / st.ds, TtK = st.Tt + 273.15, TrK = st.Tr + 273.15, app = reading(TtK, st.et, st.es, TrK) - 273.15, err = app - st.Tt, maxd = st.tgt * st.ds / 2;
    out.replaceChildren(tiles(tile('Spot diameter', fmt(spot, 1), 'mm', `at ${st.d} mm with D:S ${st.ds}:1`), tile('Furthest for this target', fmt(maxd, 0), 'mm', 'spot no more than half the target'), tile('Instrument reads', fmt(app, 1), '°C', `true ${st.Tt} °C`), tile('Error', `${err > 0 ? '+' : ''}${fmt(err, 1)}`, '°C', `ε set ${st.es}, true ${st.et}`)),
      spot > st.tgt / 2 ? verdict('The spot is more than half the target: the reading averages in the background. Move closer.', 'bad') : null,
      Math.abs(err) > 5 ? verdict(`Reading is ${fmt(Math.abs(err), 0)} °C ${err < 0 ? 'low' : 'high'}: set the emissivity to the surface, or put matt black tape or paint (ε ≈ 0.95) on it and measure that.`, 'warn') : null);
    const k = [title(16, 18, 'Measuring spot and the target')], x0 = 110, y0 = 110, x1 = 440, ppm = (x1 - x0) / st.d, sh = Math.min(70, spot / 2 * ppm * 6), th = Math.min(80, st.tgt / 2 * ppm * 6);
    k.push(sv('path', { d: `M${x0 - 40} ${y0 - 14} L${x0} ${y0 - 10} L${x0} ${y0 + 10} L${x0 - 40} ${y0 + 14} L${x0 - 40} ${y0 + 40} L${x0 - 52} ${y0 + 40} L${x0 - 52} ${y0 - 14} Z`, fill: '#56657c', stroke: STEEL }));
    k.push(sv('polygon', { points: `${x0},${y0 - 6} ${x1},${y0 - sh} ${x1},${y0 + sh} ${x0},${y0 + 6}`, fill: RED, 'fill-opacity': 0.12, stroke: RED, 'stroke-dasharray': '4 4' }));
    k.push(sv('rect', { x: x1, y: y0 - th, width: 16, height: 2 * th, fill: '#c9d2de', 'fill-opacity': 0.5, stroke: STEEL }), sv('rect', { x: x1, y: y0 - sh, width: 6, height: 2 * sh, fill: RED, 'fill-opacity': 0.7 }));
    k.push(dimL(x0, y0 + 60, x1, y0 + 60, `${st.d} mm`, { ly: y0 + 76 }), T(x1 + 24, y0 - 22, `target ${st.tgt} mm`, { a: 'start', c: INK }), T(x1 + 24, y0 + 4, `spot ${fmt(spot, 1)} mm`, { a: 'start', c: RED }), T(x0 - 46, y0 + 56, `D:S ${st.ds}:1`, { s: 10.5 }));
    k.push(T(275, 40, `reads ${fmt(app, 1)} °C for a true ${st.Tt} °C`, { c: Math.abs(err) > 5 ? AMBER : GREEN, w: 600 }), T(275, 56, '(spot drawn ×6 for clarity)', { s: 10 }));
    k.push(ii(x0 - 30, y0 - 28, 'irthermo'), ii(240, y0 - 30, 'dsratio'), ii(x1 + 8, y0 + th + 18, 'emiss'));
    fig.replaceChildren(mk(600, 200, 'IR thermometer distance-to-spot', k));
    const es = Array.from({ length: 40 }, (_, i) => 0.05 + 0.95 * i / 39);
    lineChart(ch.svg, [{ label: 'Reading', pts: es.map(e => [e, reading(TtK, st.et, e, TrK) - 273.15]) }], { xlab: 'Emissivity set on the instrument', ylab: 'Reading (°C)', unit: '°C', H: 190, hlines: [{ y: st.Tt, label: 'true temperature', color: '#7d8a9c' }], points: [{ x: st.es, y: app, label: 'you' }, { x: st.et, y: st.Tt, label: 'set to the real ε', color: GREEN }] });
  }
  bind('rad.irt', st, I, render); render();
  return card('IR thermometer and thermal camera', 'spot size and emissivity error', controls(field('Distance-to-spot ratio D:S', I.ds, 'e.g. 12 for 12:1'), field('Distance (mm)', I.d), field('Target size (mm)', I.tgt), field('True temperature (°C)', I.Tt), field('True emissivity', I.et), field('Emissivity set on the instrument', I.es), field('Reflected (room) temp. (°C)', I.Tr)),
    fig, out, h4('Reading against the emissivity setting'), ch.node,
    note('The instrument sees emitted plus reflected radiation. This uses the total-radiation (T⁴) model; band-limited instruments (8–14 µm) differ somewhat, but the trend is the same: shiny metals read far too low unless taped or painted.'));
}
function irHeaterCard() {
  const st = state('rad.heat', { Te: 900, e: 0.9, A: 0.05 });
  const I = { Te: num(st.Te, { min: 50 }), e: num(st.e, { min: 0.05, max: 1 }), A: num(st.A, { min: 0.0001 }) };
  const out = el('div');
  function render() {
    const TK = st.Te + 273.15, lp = wien(TK) * 1e6, P = st.e * SIGMA * st.A * (TK ** 4 - 293.15 ** 4), cat = lp < 2 ? ['Short wave', 'quartz-tungsten lamps (1800–2400 °C): instant on, penetrates and heats metal and dark surfaces'] : lp < 4 ? ['Medium wave', 'quartz or carbon (800–1200 °C): good for water, paints and many resins'] : ['Long wave', 'ceramic or panel (300–700 °C): gentle, even heat; absorbed well by plastics, resins and glass'];
    out.replaceChildren(tiles(tile('Peak wavelength', fmt(lp, 2), 'µm', cat[0]), tile('Radiated power', fmt(P, 0), 'W', `${fmt(P / st.A / 1000, 1)} kW/m² of element`)), note(`${cat[0]}: ${cat[1]}. Epoxies and most polymers absorb strongly from about 3 to 10 µm.`));
  }
  bind('rad.heat', st, I, render); render();
  return card('Infrared heaters', 'element temperature, wavelength and power', controls(field('Element temperature (°C)', I.Te), field('Emissivity', I.e), field('Radiating area (m²)', I.A)), out);
}

// =====================================================================
// ULTRAVIOLET
// =====================================================================
const UVB = [['UV-A', 315, 400, 'curing adhesives and inks (365, 395, 405 nm LEDs), fluorescent (black-light) inspection, tanning', 'skin ageing, eye (cataract) with long exposure'], ['UV-B', 280, 315, 'vitamin D, some phototherapy, accelerated weathering tests', 'sunburn, skin cancer, photokeratitis (arc eye)'], ['UV-C', 100, 280, 'germicidal lamps (254 nm, 265–280 nm LEDs), water and air disinfection', 'severe burns to skin and eyes in seconds to minutes; makes ozone below about 240 nm']];
function uvBandsSvg(nm) {
  const k = [title(16, 18, 'Ultraviolet bands')], X = v => 40 + (v - 100) / 350 * 520, y = 44;
  const cols = { 'UV-C': '#6a5acd', 'UV-B': '#8a6bff', 'UV-A': '#a98bff' };
  for (const [n, a, b] of UVB) k.push(sv('rect', { x: X(a), y, width: X(b) - X(a) - 2, height: 30, rx: 4, fill: cols[n], 'fill-opacity': 0.5 }), T((X(a) + X(b)) / 2, y + 20, n, { c: INK, w: 600 }), ii((X(a) + X(b)) / 2, y + 46, n === 'UV-A' ? 'uva' : n === 'UV-B' ? 'uvb' : 'uvc'));
  k.push(sv('rect', { x: X(400), y, width: X(450) - X(400), height: 30, rx: 4, fill: lamRGB(420) }), T((X(400) + X(450)) / 2, y + 20, 'violet', { c: '#0d0f12', s: 10.5 }));
  for (const v of [100, 200, 280, 315, 400]) k.push(T(X(v), y - 6, `${v}`, { s: 10 }));
  for (const [v, t] of [[254, '254 germicidal'], [365, '365 LED'], [395, '395 LED']]) k.push(ln(X(v), y + 30, X(v), y + 70, { c: '#7d8a9c', d: '2 3' }), T(X(v), y + 82, t, { s: 10 }));
  if (nm) k.push(sv('polygon', { points: `${X(nm)},${y - 1} ${X(nm) - 6},${y - 13} ${X(nm) + 6},${y - 13}`, fill: INK }));
  return mk(600, 140, 'UV bands', k);
}
const UVLAMPS = { led365: { name: '365 nm LED spot', E0: 2000, d0: 10, fall: 'point', nm: 365 }, led395: { name: '395 nm LED flood', E0: 400, d0: 50, fall: 'line', nm: 395 }, mercury: { name: 'Mercury arc lamp', E0: 150, d0: 100, fall: 'line', nm: 365 }, uvc: { name: 'UV-C tube (254 nm)', E0: 1, d0: 1000, fall: 'line', nm: 254 } };
function uvCureCard() {
  const st = state('rad.uvc', Object.assign({ preset: 'led365', d: 20, dose: 3000 }, UVLAMPS.led365));
  const I = { E0: num(st.E0, { min: 0.001 }), d0: num(st.d0, { min: 1 }), fall: sel(st.fall, [['point', 'Point source (1/d²)'], ['line', 'Long lamp or array (1/d)'], ['flat', 'Collimated (constant)']]), d: num(st.d, { min: 1 }), dose: num(st.dose, { min: 1 }) };
  const out = el('div'), fig = figBox(), ch = chartBox(), bands = figBox();
  const Eat = d => st.fall === 'point' ? st.E0 * (st.d0 / d) ** 2 : st.fall === 'line' ? st.E0 * (st.d0 / d) : st.E0;
  function render() {
    const E = Eat(st.d), t = st.dose / E;
    out.replaceChildren(tiles(tile('Irradiance at the part', fmt(E, E < 10 ? 2 : 0), 'mW/cm²', `${fmt(E * 10, 0)} W/m²`), tile('Time for the dose', t < 120 ? fmt(t, 1) : fmt(t / 60, 1), t < 120 ? 's' : 'min', `${st.dose} mJ/cm²`)),
      note('Dose (mJ/cm²) = irradiance (mW/cm²) × time (s). Use the adhesive maker\'s dose and wavelength, and measure the irradiance with a radiometer at the part: lamps fade with age and dirty windows.'));
    const k = [title(16, 18, 'Lamp, distance and the cure spot')], lx = 160, ly = 44, py = 190, dpx = Math.min(130, 20 + st.d * 1.2);
    k.push(sv('rect', { x: lx - 30, y: ly - 14, width: 60, height: 18, rx: 4, fill: '#56657c', stroke: STEEL }), sv('polygon', { points: `${lx - 20},${ly + 4} ${lx + 20},${ly + 4} ${lx + 60},${ly + 4 + dpx} ${lx - 60},${ly + 4 + dpx}`, fill: VIOLET, 'fill-opacity': 0.2, stroke: VIOLET, 'stroke-dasharray': '4 4' }));
    k.push(sv('rect', { x: lx - 90, y: ly + 4 + dpx, width: 180, height: 12, fill: '#c9d2de', 'fill-opacity': 0.4, stroke: STEEL }), T(lx, ly + 34 + dpx, 'part and adhesive', { s: 10.5 }));
    k.push(dimL(lx + 110, ly + 4, lx + 110, ly + 4 + dpx, `${st.d} mm`));
    const bx = 330, bw = 240; k.push(T(bx, 60, 'Dose builds up with time', { a: 'start', c: INK }), sv('rect', { x: bx, y: 74, width: bw, height: 22, rx: 4, fill: '#2c323b' }), sv('rect', { x: bx, y: 74, width: bw, height: 22, rx: 4, fill: VIOLET, 'fill-opacity': 0.6 }), T(bx + bw / 2, 89, `${st.dose} mJ/cm² after ${t < 120 ? fmt(t, 1) + ' s' : fmt(t / 60, 1) + ' min'}`, { c: '#0d0f12', w: 700 }),
      T(bx, 124, `${fmt(E, E < 10 ? 2 : 0)} mW/cm² at the part`, { a: 'start', c: VIOLET, w: 600 }), T(bx, 142, 'double the distance: ' + (st.fall === 'point' ? '¼ of the irradiance' : st.fall === 'line' ? '½ of the irradiance' : 'about the same'), { a: 'start', s: 10.5 }));
    k.push(ii(lx + 40, ly - 6, 'uvlamp'), ii(bx + bw + 14, 84, 'uvdose'));
    fig.replaceChildren(mk(600, Math.max(160, ly + 50 + dpx), 'UV curing lamp and dose', k));
    bands.replaceChildren(uvBandsSvg(UVLAMPS[st.preset]?.nm));
    const ds = Array.from({ length: 40 }, (_, i) => Math.max(1, st.d * (0.25 + 2.75 * i / 39)));
    lineChart(ch.svg, [{ label: 'Cure time', pts: ds.map(d => [d, st.dose / Eat(d)]) }], { xlab: 'Distance (mm)', ylab: 'Time (s)', unit: 's', ylo: 0, H: 190, points: [{ x: st.d, y: t, label: 'you' }] });
  }
  bind('rad.uvc', st, I, render); render();
  return card('UV curing', 'irradiance, dose and time', presetRow('rad.uvc', st, I, UVLAMPS, render), controls(field('Lamp irradiance (mW/cm²)', I.E0, 'from the data sheet'), field('Measured at (mm)', I.d0), field('How it falls off', I.fall), field('Working distance (mm)', I.d), field('Dose needed (mJ/cm²)', I.dose, 'from the adhesive data sheet')),
    bands, fig, out, h4('Cure time against distance'), ch.node);
}
function uvSafetyCard() {
  const st = state('rad.uvs', { eff: 0.05, uva: 5, hours: 8 });
  const I = { eff: num(st.eff, { min: 0 }), uva: num(st.uva, { min: 0 }), hours: num(st.hours, { min: 0.01, max: 24 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const t1 = st.eff > 0 ? 30 / st.eff : Infinity, t2 = st.uva > 0 ? 1e4 / st.uva : Infinity, t = Math.min(t1, t2), want = st.hours * 3600, ok = t >= want, ft = s => !isFinite(s) ? 'no limit' : s < 120 ? `${fmt(s, 0)} s` : s < 7200 ? `${fmt(s / 60, 0)} min` : `${fmt(s / 3600, 1)} h`;
    out.replaceChildren(tiles(tile('Limit from effective UV', ft(t1), '', '30 J/m² per day (weighted 180–400 nm)'), tile('Limit from UV-A to the eye', ft(t2), '', '10 kJ/m² per day (315–400 nm)'), tile('Allowed exposure', ft(t), '', `you need ${st.hours} h`)),
      ok ? verdict('Within the daily limits for the time needed.', 'good') : verdict(`Over the limit after ${ft(t)}: shield the source, increase the distance, or wear UV-rated face shield, glasses and gloves, and cover skin.`, 'bad'));
    const k = [title(16, 18, 'Allowed time against a working day')], x0 = 40, w = 520, f = Math.min(1, t / Math.max(want, 1));
    k.push(sv('rect', { x: x0, y: 40, width: w, height: 26, rx: 5, fill: '#2c323b' }), sv('rect', { x: x0, y: 40, width: Math.max(3, f * w), height: 26, rx: 5, fill: ok ? GREEN : RED, 'fill-opacity': 0.7 }), T(x0 + 8, 58, `allowed ${ft(t)}`, { a: 'start', c: '#0d0f12', w: 700 }), T(x0 + w, 84, `needed ${st.hours} h`, { a: 'end' }), ii(x0 + w + 20, 52, 'uvlimit'));
    fig.replaceChildren(mk(600, 100, 'UV exposure time', k));
  }
  bind('rad.uvs', st, I, render); render();
  return card('UV exposure limits', 'how long skin and eyes can be exposed', controls(field('Effective irradiance Eeff (W/m²)', I.eff, 'actinic-weighted, from a meter or supplier'), field('UV-A irradiance (W/m²)', I.uva), field('Time needed (h per day)', I.hours)), fig, out,
    note('Limits from ICNIRP guidelines and the EU Artificial Optical Radiation Directive (2006/25/EC) for workers. They do not cover people with photosensitivity. UV-C sources should be fully enclosed or interlocked.'));
}
const GERMS = [['E. coli (bacteria)', 3], ['Influenza (virus)', 2], ['SARS-CoV-2 (virus)', 3.7], ['Legionella (bacteria)', 3.5], ['Bacillus spores', 25], ['Mould spores', 60]];
function germCard() {
  const st = state('rad.germ', { d90: 3, logs: 3, E: 100 });
  const I = { d90: sel(st.d90, GERMS.map(([n, d]) => [d, `${n}: ${d} mJ/cm² per log`])), logs: num(st.logs, { min: 0.1, max: 8 }), E: num(st.E, { min: 0.1 }) };
  const out = el('div');
  function render() { const dose = st.d90 * st.logs, t = dose / (st.E / 1000);
    out.replaceChildren(tiles(tile('Dose needed', fmt(dose, 1), 'mJ/cm²', `${st.logs} log = ${fmt(100 * (1 - 10 ** -st.logs), st.logs > 3 ? 3 : 1)}% killed`), tile('Time', t < 120 ? fmt(t, 0) : fmt(t / 60, 1), t < 120 ? 's' : 'min', `at ${st.E} µW/cm²`))); }
  bind('rad.germ', st, I, render); render();
  return card('Germicidal UV-C', 'dose for a log reduction', controls(field('Organism', I.d90), field('Log reduction', I.logs, '1 log = 90%, 3 log = 99.9%'), field('UV-C irradiance (µW/cm²)', I.E, 'at the surface')), out,
    note('Doses per log reduction at 254 nm are approximate published values; shadows, dust and distance cut the dose. Never expose people to UV-C.'));
}

// =====================================================================
// RADIO AND TELEMETRY
// =====================================================================
const dBm2mW = d => 10 ** (d / 10), mW2dBm = m => 10 * Math.log10(m);
const fspl = (dkm, fMHz) => 20 * Math.log10(dkm) + 20 * Math.log10(fMHz) + 32.44;
const LINKS = {
  elrs24: { name: 'ELRS 2.4 GHz', f: 2440, tx: 20, gt: 2, gr: 2, loss: 1, sens: -105 },
  elrs900: { name: 'ELRS / Crossfire 868–915', f: 868, tx: 24, gt: 2, gr: 2, loss: 1, sens: -120 },
  sik: { name: 'SiK telemetry 433 MHz', f: 433, tx: 20, gt: 2, gr: 2, loss: 1, sens: -117 },
  lora: { name: 'LoRa 868 MHz (SF12)', f: 868, tx: 14, gt: 2, gr: 5, loss: 1, sens: -137 },
  vid58: { name: '5.8 GHz analogue video', f: 5800, tx: 25.4, gt: 2, gr: 8, loss: 1, sens: -90 },
  wifi: { name: 'Wi-Fi 2.4 GHz', f: 2437, tx: 20, gt: 2, gr: 2, loss: 2, sens: -80 },
};
function linkCard() {
  const st = state('rad.link', Object.assign({ preset: 'elrs24', d: 2, h1: 1.5, h2: 50, margin: 10 }, LINKS.elrs24));
  const I = { f: num(st.f, { min: 1 }), tx: num(st.tx), gt: num(st.gt), gr: num(st.gr), loss: num(st.loss, { min: 0 }), sens: num(st.sens), d: num(st.d, { min: 0.001 }), h1: num(st.h1, { min: 0 }), h2: num(st.h2, { min: 0 }), margin: num(st.margin, { min: 0 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const eirp = st.tx + st.gt - st.loss / 2, L = fspl(st.d, st.f), pr = eirp - L + st.gr - st.loss / 2, m = pr - st.sens, budget = st.tx + st.gt + st.gr - st.loss - st.sens - st.margin, dmax = 10 ** ((budget - 20 * Math.log10(st.f) - 32.44) / 20);
    const fG = st.f / 1000, r1 = 8.657 * Math.sqrt(st.d / fG), bulgeM = st.d * st.d / 67.97, losMid = (st.h1 + st.h2) / 2 - bulgeM, clear = losMid / r1, horiz = 4.12 * (Math.sqrt(st.h1) + Math.sqrt(st.h2));
    out.replaceChildren(tiles(tile('Transmitted (EIRP)', fmt(eirp, 1), 'dBm', `${fmt(dBm2mW(eirp), dBm2mW(eirp) < 10 ? 1 : 0)} mW`), tile('Path loss', fmt(L, 1), 'dB', `free space, ${st.d} km at ${st.f} MHz`), tile('Received', fmt(pr, 1), 'dBm', `sensitivity ${st.sens} dBm`), tile('Link margin', fmt(m, 1), 'dB', `want ${st.margin} dB or more`),
      tile('Range with that margin', dmax >= 1 ? fmt(dmax, 1) : fmt(dmax * 1000, 0), dmax >= 1 ? 'km' : 'm', 'free space, line of sight'), tile('Fresnel zone at midpoint', fmt(r1, 1), 'm', clear >= 1 ? 'fully clear of the ground' : `${fmt(Math.max(0, clear) * 100, 0)}% clear (want 60%+)`), tile('Radio horizon', fmt(horiz, 1), 'km', `antennas at ${st.h1} m and ${st.h2} m`)),
      m < 0 ? verdict('Below the receiver sensitivity: the link will not work at this distance.', 'bad') : m < st.margin ? verdict('Margin is thin: expect drop-outs with antenna orientation, bodies and terrain. Raise antennas, add gain or reduce distance.', 'warn') : null,
      clear < 0.6 ? verdict('The first Fresnel zone is blocked by the ground or the Earth\'s curvature: real range will be much shorter. Raise the antennas.', 'warn') : null, st.d > horiz ? verdict('Beyond the radio horizon: no line of sight.', 'bad') : null);
    // diagram
    const k = [title(16, 18, 'Line of sight, Fresnel zone and Earth bulge (heights exaggerated)')], x0 = 60, x1 = 540, gy = 200, hmax = Math.max(st.h1, st.h2, r1 + bulgeM, 1) * 1.3, Ys = v => gy - v / hmax * 140;
    const bulgeY = x => { const fr = (x - x0) / (x1 - x0), d1 = fr * st.d, d2 = st.d - d1; return Ys(d1 * d2 / 16.99); };
    let gp = `M${x0 - 40} ${gy + 30} L${x0 - 40} ${gy}`; for (let i = 0; i <= 40; i++) { const x = x0 + (x1 - x0) * i / 40; gp += ` L${x} ${bulgeY(x)}`; } gp += ` L${x1 + 40} ${gy} L${x1 + 40} ${gy + 30} Z`;
    k.push(sv('path', { d: gp, fill: GROUND, stroke: GROUNDS }));
    const a1 = Ys(st.h1), a2 = Ys(st.h2), xm = (x0 + x1) / 2, ym = (a1 + a2) / 2, rpx = r1 / hmax * 140, ang = Math.atan2(a2 - a1, x1 - x0) * 180 / Math.PI;
    k.push(sv('ellipse', { cx: xm, cy: ym, rx: (x1 - x0) / 2, ry: Math.max(2, rpx), fill: VIOLET, 'fill-opacity': 0.12, stroke: VIOLET, 'stroke-dasharray': '4 4', transform: `rotate(${ang} ${xm} ${ym})` }));
    k.push(ln(x0, gy, x0, a1, { c: STEEL, w: 3 }), ln(x1, gy, x1, a2, { c: STEEL, w: 3 }), ln(x0, a1, x1, a2, { c: '#ffe28a', w: 1.6 }), sv('circle', { cx: x0, cy: a1, r: 4, fill: '#ffe28a' }), sv('circle', { cx: x1, cy: a2, r: 4, fill: '#ffe28a' }));
    k.push(T(x0, Math.min(a1, gy) - 10, `${st.h1} m`, { c: INK }), T(x1, a2 - 10, `${st.h2} m`, { c: INK }), T(xm, gy + 46, `${st.d} km · ${st.f} MHz · margin ${fmt(m, 0)} dB`, { c: m < 0 ? RED : m < st.margin ? AMBER : GREEN, w: 600 }));
    k.push(dimL(xm + 4, ym, xm + 4, ym - rpx, `r₁ ${fmt(r1, 1)} m`, { lx: xm + 10, ly: ym - rpx / 2 }), T(xm, bulgeY(xm) + 16, `Earth bulge ${fmt(bulgeM, 1)} m`, { s: 10, c: INK }));
    k.push(ii(x0 + 16, a1 - 4, 'antenna'), ii(x0 + (x1 - x0) * 0.3, a1 + (a2 - a1) * 0.3 - 0.917 * rpx - 12, 'fresnel'), ii(xm + 78, bulgeY(xm) + 12, 'earthbulge'), ii(x1 - 16, a2 - 4, 'rxsens'));
    fig.replaceChildren(mk(600, 256, 'Radio link line of sight and Fresnel zone', k));
    const ds = Array.from({ length: 50 }, (_, i) => 0.05 * (Math.max(dmax * 3, st.d * 2) / 0.05) ** (i / 49));
    lineChart(ch.svg, [{ label: 'Received', pts: ds.map(d => [d, eirp - fspl(d, st.f) + st.gr - st.loss / 2]) }], { xlab: 'Distance (km, log scale)', ylab: 'Received (dBm)', unit: 'dBm', logx: true, xticks: [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100], H: 200, hlines: [{ y: st.sens, label: 'sensitivity' }, { y: st.sens + st.margin, label: 'with margin', color: AMBER }], points: [{ x: st.d, y: pr, label: 'you' }] });
  }
  bind('rad.link', st, I, render); render();
  return card('Radio link budget', 'range, margin, Fresnel zone and horizon', presetRow('rad.link', st, I, LINKS, render),
    controls(field('Frequency (MHz)', I.f), field('Transmit power (dBm)', I.tx, '20 dBm = 100 mW'), field('Transmit antenna (dBi)', I.gt), field('Receive antenna (dBi)', I.gr), field('Cable and connector loss (dB)', I.loss, 'both ends'), field('Receiver sensitivity (dBm)', I.sens, 'data sheet, at your data rate'),
      field('Distance (km)', I.d), field('Antenna height, ground (m)', I.h1), field('Antenna height, craft (m)', I.h2), field('Margin wanted (dB)', I.margin, '10–20 for reliable links')),
    fig, out, h4('Received power against distance'), ch.node,
    note('Free-space loss = 20·log₁₀(d km) + 20·log₁₀(f MHz) + 32.44 dB. Every 6 dB of extra margin doubles the free-space range. Ground, trees, bodies and antenna nulls add loss, so keep a healthy margin and check the legal power limit for your band and country.'));
}
function dbmCard() {
  const st = state('rad.dbm', { dbm: 20 });
  const I = { dbm: num(st.dbm), mw: num(+dBm2mW(st.dbm).toPrecision(4), { min: 1e-9 }) };
  const out = el('div');
  function render() { const mw = dBm2mW(st.dbm);
    out.replaceChildren(tiles(tile('Power', mw >= 1000 ? fmt(mw / 1000, 3) : fmt(mw, mw < 1 ? 4 : 2), mw >= 1000 ? 'W' : 'mW'), tile('dBW', fmt(st.dbm - 30, 1), 'dBW'), tile('Voltage on 50 Ω', fmt(Math.sqrt(mw / 1000 * 50), 3), 'V rms')),
      table(['dBm', 'Power'], [[0, '1 mW'], [10, '10 mW'], [14, '25 mW'], [20, '100 mW'], [27, '500 mW'], [30, '1 W'], [-90, '1 pW (weak video)'], [-120, '1 fW (LoRa-class receiver)']])); }
  I.dbm.addEventListener('input', () => { if (I.dbm.value === '') return; st.dbm = +I.dbm.value; I.mw.value = +dBm2mW(st.dbm).toPrecision(4); store.set('rad.dbm', st); render(); });
  I.mw.addEventListener('input', () => { if (!(+I.mw.value > 0)) return; st.dbm = mW2dBm(+I.mw.value); I.dbm.value = +st.dbm.toFixed(2); store.set('rad.dbm', st); render(); });
  render();
  return card('dBm and milliwatts', 'radio power converter', controls(field('Power (dBm)', I.dbm), field('Power (mW)', I.mw)), out, note('dBm = 10·log₁₀(P / 1 mW). +3 dB doubles the power, +10 dB is ten times. Antenna gain in dBi adds to the transmitter power to give EIRP.'));
}
function antennaCard() {
  const st = state('rad.ant', { f: 868, vf: 0.95 });
  const I = { f: num(st.f, { min: 1 }), vf: num(st.vf, { min: 0.5, max: 1 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const lam = C / (st.f * 1e6), q = lam / 4 * st.vf, hw = lam / 2 * st.vf;
    out.replaceChildren(tiles(tile('Wavelength', len(lam)), tile('Quarter-wave whip', fmt(q * 1000, 1), 'mm', `× ${st.vf} end correction`), tile('Half-wave dipole', fmt(hw * 1000, 1), 'mm', 'tip to tip'), tile('Ground plane', `≥ ${fmt(q * 1000, 0)}`, 'mm', 'radius under a quarter-wave')));
    const k = [title(16, 18, 'Antenna lengths for this frequency')], sc = Math.min(1, 150 / (hw * 1000)) * 1, px = mm => mm * Math.min(150 / (hw * 1000), 2);
    const qx = 140, gy = 190, ql = px(q * 1000);
    k.push(ln(qx - 70, gy, qx + 70, gy, { c: STEEL, w: 4 }), ln(qx, gy, qx, gy - ql, { c: '#ffe28a', w: 3 }), sv('circle', { cx: qx, cy: gy, r: 4, fill: AMBER }), T(qx, gy + 18, 'quarter-wave over a ground plane', { s: 10.5 }), dimL(qx + 16, gy - ql, qx + 16, gy, `${fmt(q * 1000, 0)} mm`));
    const dx = 370, dl = px(hw * 1000);
    // radiation pattern: a doughnut round the dipole, seen side-on as two lobes
    for (const sgn of [-1, 1]) k.push(sv('path', { d: `M${dx} 110 C${dx + sgn * 30} 62 ${dx + sgn * 92} 70 ${dx + sgn * 92} 110 C${dx + sgn * 92} 150 ${dx + sgn * 30} 158 ${dx} 110 Z`, fill: VIOLET, 'fill-opacity': 0.12, stroke: VIOLET }));
    k.push(ln(dx, 110 - dl / 2, dx, 106, { c: '#ffe28a', w: 3 }), ln(dx, 114, dx, 110 + dl / 2, { c: '#ffe28a', w: 3 }), sv('rect', { x: dx - 5, y: 105, width: 10, height: 10, fill: AMBER }), dimL(dx + 108, 110 - dl / 2, dx + 108, 110 + dl / 2, `${fmt(hw * 1000, 0)} mm`));
    k.push(T(dx, 210, 'half-wave dipole: strongest broadside, null off the ends', { s: 10.5 }));
    k.push(ii(qx - 60, gy - 14, 'groundplane'), ii(dx + 16, Math.max(30, 110 - dl / 2 + 6), 'dipole'), ii(dx - 104, 110, 'antpattern'));
    fig.replaceChildren(mk(600, 220, 'Quarter-wave and dipole antennas', k));
  }
  bind('rad.ant', st, I, render); render();
  return card('Antennas', 'wavelength, whip and dipole lengths', controls(field('Frequency (MHz)', I.f), field('Velocity / end factor', I.vf, '0.95 for thin wire')), fig, out,
    note('Point dipoles and whips at right angles to the line to the craft, and keep both antennas the same polarisation (both vertical): a 90° mismatch can cost 20 dB. Keep antennas clear of carbon fibre and metal, which block and detune them.'));
}
const RBANDS = [['433 MHz', 'Telemetry (SiK), remote controls', '10 mW ERP (UK/EU)', 'licence-exempt in ITU region 1'], ['868 MHz', 'LoRa, ELRS, Crossfire, telemetry', '25 mW ERP (some sub-bands 500 mW)', 'EU/UK; duty-cycle limits'], ['915 MHz', 'LoRa, ELRS, Crossfire, telemetry', 'up to 1 W (US)', 'Americas, Australia'], ['1575.42 MHz', 'GPS L1 / Galileo E1 (receive only)', '—', 'never transmit here'], ['2.4 GHz', 'RC control, Wi-Fi, Bluetooth', '100 mW EIRP (EU/UK)', 'US allows more'], ['5.8 GHz', 'FPV video, Wi-Fi', '25 mW EIRP licence-exempt (UK)', 'higher power needs an amateur licence'], ['13.56 MHz', 'NFC, RFID', 'low power', ''], ['1.2–1.3 GHz', 'Long-range analogue video', 'amateur licence', 'interferes with GPS harmonics']];
function rbandsCard() { return card('Common radio bands', 'for drones, telemetry and sensors', table(['Band', 'Used for', 'Typical power limit', 'Notes'], RBANDS), note('Limits differ by country and change: check the national regulator (Ofcom in the UK, the FCC in the US, CEPT/ETSI in Europe) before choosing power or band.')); }
function emissCard() { return card('Emissivity of common surfaces', 'for IR thermometers and thermal imaging (8–14 µm)', table(['Surface', 'Emissivity'], EMISS), note('Typical values; emissivity changes with surface finish, oxidation, temperature and viewing angle. When in doubt, tape or paint a spot matt black.')); }
function uvTableCard() { return card('UV bands', 'wavelengths, uses and hazards', table(['Band', 'Wavelength', 'Uses', 'Hazards'], UVB.map(b => [b[0], `${b[1]}–${b[2]} nm`, b[3], b[4]]))); }
function luxTableCard() { return card('Suggested light levels', 'maintained illuminance by task', table(['Lux', 'Task'], TASKS.map(([v, t]) => [v, t])), note('Typical of EN 12464-1 / CIBSE guidance. Older people and fine or low-contrast work need more light.')); }

// ---------- assemble ----------
$('#view-spectrum').replaceChildren(grid(col(spectrumCard()), col(bandsCard())));
$('#view-light').replaceChildren(grid(col(beamCard(), colourCard()), col(roomCard(), refractCard(), luxTableCard())));
$('#view-infrared').replaceChildren(grid(col(thermalCard(), irHeaterCard()), col(irThermoCard(), emissCard())));
$('#view-uv').replaceChildren(grid(col(uvCureCard()), col(uvSafetyCard(), germCard(), uvTableCard())));
$('#view-radio').replaceChildren(grid(col(linkCard()), col(dbmCard(), antennaCard(), rbandsCard())));
window.CMS.radiation = { planck, wien, fspl, kRGB, refCards: () => [bandsCard(), emissCard(), uvTableCard(), luxTableCard(), rbandsCard()] };
})();
