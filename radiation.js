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
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 8)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s })];
}
let gid = 0;
const MO = window.CMS.mo;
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
  // a wave that stretches from gamma (short, left) to radio (long, right)
  let wp = '', ph = 0; for (let x = L; x <= 480; x++) { const per = 3 + ((x - L) / (480 - L)) ** 2.2 * 70; ph += 2 * Math.PI / per; wp += `${x === L ? 'M' : 'L'}${x} ${(46 - 7 * Math.sin(ph)).toFixed(1)} `; }
  // a bright pulse runs along the wave: every band travels at the same speed, only the wavelength differs
  k.push(sv('path', { d: wp, fill: 'none', stroke: '#9aa7b8', 'stroke-width': 1.3 }), ...MO.dash(wp, { speed: 90, w: 2.4, op: 0.9, c: '#fff6d8', da: '14 160' }), T(L, 66, '← shorter waves, more energy per photon', { a: 'start', s: 10 }), T(R, 66, 'longer waves, less energy →', { a: 'end', s: 10 }));
  const y0 = 84, hgt = 34;
  for (const b of BANDS) { const x1 = X(b[2]), x2 = X(b[3]); k.push(sv('rect', { x: x1, y: y0, width: x2 - x1, height: hgt, fill: b[4], 'fill-opacity': b[0] === 'bvis' ? 0 : 0.35, stroke: b[4], 'stroke-width': 0.8 })); }
  const gi = 'rb' + (++gid), stops = []; for (let n = 380; n <= 780; n += 20) stops.push(sv('stop', { offset: `${(n - 380) / 4}%`, 'stop-color': lamRGB(n) }));
  k.unshift(sv('defs', {}, sv('linearGradient', { id: gi, x1: 0, x2: 1, y1: 0, y2: 0 }, ...stops)));
  k.push(sv('rect', { x: X(3.8e-7), y: y0, width: X(7.8e-7) - X(3.8e-7), height: hgt, fill: `url(#${gi})` }));
  const lab = { bgamma: 'γ', bxray: 'X-ray', buv: 'UV', bvis: '', bir: 'infrared', bmicro: 'microwave', bradio: 'radio' };
  // ionising boundary
  const xi = X(1e-7); k.push(ln(xi, y0 - 6, xi, y0 + hgt + 6, { c: RED, d: '3 2', w: 1.4 }), T(xi - 3, y0 + 9, '← ionising', { a: 'end', s: 8.5, c: RED }));
  for (const b of BANDS) { const x1 = X(b[2]), x2 = X(b[3]); if (lab[b[0]]) k.push(T((x1 + x2) / 2, y0 + 21, lab[b[0]], { c: INK, s: 11, w: 600, h: 1 })); k.push(ii((x1 + x2) / 2, y0 + hgt + 14, b[0])); }
  for (let e = lo + 3; e <= hi - 3; e += 3) k.push(ln(X(10 ** e), y0 + hgt, X(10 ** e), y0 + hgt + 4, { c: '#5b6676' }), T(X(10 ** e), y0 - 4, len(10 ** e), { s: 10 }));
  for (const [f, t] of [[3e20, '300 EHz'], [3e17, '300 PHz'], [3e14, '300 THz'], [3e11, '300 GHz'], [3e8, '300 MHz'], [3e5, '300 kHz']]) { const x = X(C / f); if (x > L + 20 && x < R) k.push(T(x, y0 + hgt + 32, t, { s: 9.5, c: '#7d8a9c' })); }
  for (const [m, t] of [[1.24e-12, '1 MeV'], [1.24e-9, '1 keV'], [1.24e-6, '1 eV'], [1.24e-3, '1 meV']]) k.push(T(X(m), y0 + hgt + 47, t, { s: 9.5, c: '#a98bff' }));
  k.push(T(L, y0 + hgt + 32, 'f:', { a: 'start', s: 9.5, c: '#7d8a9c' }), T(L, y0 + hgt + 47, 'E:', { a: 'start', s: 9.5, c: '#a98bff' }));
  // things about the size of the wavelength
  const iy = 196, S = STEEL, icons = [
    [3e-14, 'nucleus', x => [[-3, -2], [3, -2], [0, 3], [0, -4]].map(([a, b], i) => sv('circle', { cx: x + a, cy: iy + b, r: 3, fill: i % 2 ? '#ff8a65' : '#5aa0ff' }))],
    [1e-10, 'atom', x => [sv('circle', { cx: x, cy: iy, r: 2.2, fill: '#ff8a65' }), sv('ellipse', { cx: x, cy: iy, rx: 10, ry: 4, fill: 'none', stroke: S }), sv('ellipse', { cx: x, cy: iy, rx: 10, ry: 4, fill: 'none', stroke: S, transform: `rotate(60 ${x} ${iy})` }), sv('ellipse', { cx: x, cy: iy, rx: 10, ry: 4, fill: 'none', stroke: S, transform: `rotate(-60 ${x} ${iy})` })]],
    [1e-7, 'virus', x => [sv('circle', { cx: x - 4, cy: iy, r: 6, fill: '#5fd38d', 'fill-opacity': 0.25, stroke: GREEN }), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return ln(x - 4 + 6 * Math.cos(a), iy + 6 * Math.sin(a), x - 4 + 9.5 * Math.cos(a), iy + 9.5 * Math.sin(a), { c: GREEN }); })]],
    [1e-5, 'cell', x => [sv('ellipse', { cx: x, cy: iy, rx: 12, ry: 8, fill: '#ff8a65', 'fill-opacity': 0.15, stroke: '#ff8a65' }), sv('circle', { cx: x + 2, cy: iy, r: 3, fill: '#ff8a65' })]],
    [1e-3, 'sand grain', x => [sv('polygon', { points: `${x - 6},${iy + 3} ${x - 3},${iy - 5} ${x + 5},${iy - 4} ${x + 7},${iy + 2} ${x + 1},${iy + 6}`, fill: '#d9b77a', stroke: '#b8955a' })]],
    [1.7, 'person', x => [sv('circle', { cx: x, cy: iy - 9, r: 3.5, fill: 'none', stroke: S, 'stroke-width': 1.4 }), ...[[0, -5, 0, 5], [-6, -2, 6, -2], [0, 5, -4, 12], [0, 5, 4, 12]].map(([a, b, c, d]) => ln(x + a, iy + b, x + c, iy + d, { c: S, w: 1.4 }))]],
    [100, 'building', x => [sv('rect', { x: x - 7, y: iy - 12, width: 14, height: 24, fill: '#56657c', stroke: S }), ...[0, 1, 2].flatMap(r => [sv('rect', { x: x - 4, y: iy - 9 + r * 7, width: 3, height: 3, fill: '#ffe28a' }), sv('rect', { x: x + 1, y: iy - 9 + r * 7, width: 3, height: 3, fill: '#ffe28a' })])]],
  ];
  k.push(T(L, 178, 'about the size of:', { a: 'start', s: 10 }));
  for (const [m, t, draw] of icons) { const x = Math.max(L + 12, X(m)); k.push(...draw(x), T(x, iy + 26, t, { s: 10 })); }
  // magnified visible band
  const vy = 252, vx1 = 60, vx2 = 540, VX = nm => vx1 + (nm - 380) / 400 * (vx2 - vx1), xv = (X(3.8e-7) + X(7.8e-7)) / 2;
  k.push(ln(xv, y0 + hgt + 22, xv, vy - 14, { c: '#5b6676', d: '2 3' }), head(xv, vy - 20, xv, vy - 6, '#7d8a9c', 6), sv('rect', { x: vx1, y: vy, width: vx2 - vx1, height: 26, fill: `url(#${gi})`, rx: 3 }));
  for (const nm of [400, 450, 500, 550, 600, 650, 700, 750]) k.push(T(VX(nm), vy + 40, `${nm}`, { s: 10 }));
  k.push(T(vx1 - 6, vy + 17, 'UV', { a: 'end', s: 10.5, c: VIOLET }), T(vx2 + 6, vy + 17, 'IR', { a: 'start', s: 10.5, c: RED }), T(300, vy + 56, 'visible light magnified, nm: violet · blue · green · yellow · orange · red', { s: 10.5 }));
  const mx = X(Math.min(Math.max(lam, 1.01e-14), 0.99e5));
  k.push(sv('polygon', { points: `${mx},${y0 - 2} ${mx - 6},${y0 - 12} ${mx + 6},${y0 - 12}`, fill: INK }), ln(mx, y0, mx, y0 + hgt, { c: INK, w: 2 }));
  const nm = lam * 1e9; if (nm >= 380 && nm <= 780) k.push(sv('polygon', { points: `${VX(nm)},${vy - 2} ${VX(nm) - 6},${vy - 12} ${VX(nm) + 6},${vy - 12}`, fill: INK }));
  return mk(W, 318, 'Electromagnetic spectrum with sizes for scale and the visible band magnified', k);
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
    const lm = st.w * st.eff, th = st.ang * Math.PI / 180, omega = 2 * Math.PI * (1 - Math.cos(th / 2)), cd = lm / omega, Ec = cd / st.d ** 2, r = st.d * Math.tan(th / 2), Eavg = lm / (Math.PI * r * r), Ee = cd / 2 * Math.cos(th / 2) ** 3 / st.d ** 2;
    out.replaceChildren(tiles(tile('Light output', fmt(lm, 0), 'lm', `${st.w} W × ${st.eff} lm/W`), tile('Intensity', fmt(cd, 0), 'cd', `in a ${st.ang}° beam`), tile('At the centre', fmt(Ec, 0), 'lux', `${st.d} m away`), tile('At the spot edge', fmt(Ee, 0), 'lux', 'half intensity, further and slanted'), tile('Spot diameter', fmt(2 * r, 2), 'm', `average ${fmt(Eavg, 0)} lux`)),
      Ec < +st.task ? verdict(`Below the ${st.task} lux suggested for this task: move it closer, narrow the beam or use more light.`, 'warn') : Ee < +st.task ? verdict(`Meets ${st.task} lux at the centre but only ${fmt(Ee, 0)} lux at the edge of the spot: keep the work near the middle or add a second lamp.`, 'warn') : verdict(`Meets the ${st.task} lux suggested for this task across the spot.`, 'good'));
    const k = [], lx = 200, ly = 40, fy = 200, half = Math.min(170, r / st.d * (fy - ly)), gi = 'bm' + (++gid);
    k.push(sv('defs', {}, sv('linearGradient', { id: gi, x1: 0, x2: 1, y1: 0, y2: 0 }, sv('stop', { offset: '0%', 'stop-color': '#fff2b3', 'stop-opacity': 0.05 }), sv('stop', { offset: '50%', 'stop-color': '#fff2b3', 'stop-opacity': 0.35 }), sv('stop', { offset: '100%', 'stop-color': '#fff2b3', 'stop-opacity': 0.05 }))), title(16, 18, 'Beam from the lamp to the work'));
    k.push(sv('rect', { x: 0, y: fy, width: 600, height: 40, fill: GROUND }), ln(0, fy, 600, fy, { c: GROUNDS }));
    k.push(sv('polygon', { points: `${lx - 10},${ly + 6} ${lx + 10},${ly + 6} ${lx + half},${fy} ${lx - half},${fy}`, fill: `url(#${gi})`, stroke: '#ffe28a', 'stroke-dasharray': '4 4' }));
    for (const f of [-0.6, -0.3, 0.3, 0.6]) k.push(ln(lx + f * 8, ly + 8, lx + f * half, fy - 2, { c: '#ffe28a', w: 0.8, d: '1 5' }));
    // light travelling down the beam
    for (const [j, f] of [-0.8, -0.45, 0, 0.45, 0.8].entries()) k.push(...MO.dots(`M${lx + f * 8} ${ly + 8} L${lx + f * half} ${fy - 2}`, { n: 2, dur: 1.6, r: 1.8, c: '#fff2b3', op: 0.9, fade: '0;1;1;0.3', off: j * 0.3 }));
    // brightness strip across the spot: cos³ fall-off towards the edge
    const sw = Math.max(2 * half, 60), nseg = 24; for (let i = 0; i < nseg; i++) { const u = (i + 0.5) / nseg * 2 - 1, a = Math.atan(Math.abs(u) * Math.tan(th / 2) * sw / Math.max(2 * half, 1)), rel = Math.abs(u) * sw / 2 <= half ? (1 - 0.5 * (Math.abs(u) * sw / 2 / Math.max(half, 1)) ** 2) * Math.cos(a) ** 3 : 0; k.push(sv('rect', { x: lx - sw / 2 + i * sw / nseg, y: fy + 1, width: sw / nseg + 0.3, height: 7, fill: '#ffe28a', 'fill-opacity': Math.max(0.03, rel * 0.9) })); }
    k.push(sv('rect', { x: lx - 18, y: ly - 10, width: 36, height: 16, rx: 4, fill: '#56657c', stroke: STEEL }), sv('ellipse', { cx: lx, cy: ly + 7, rx: 10, ry: 3, fill: '#fff2b3' }));
    k.push(T(lx, ly + 50, `${st.ang}°`, { c: AMBER }), ln(lx, ly + 6, lx, fy, { c: '#7d8a9c', d: '2 3' }));
    k.push(dimL(lx + half + 24, ly + 6, lx + half + 24, fy, `${st.d} m`), dimL(lx - half, fy + 20, lx + half, fy + 20, `spot Ø${fmt(2 * r, 2)} m`, { ly: fy + 35, tc: '#e8ecf2' }));
    k.push(T(lx, fy - 8, `${fmt(Ec, 0)} lx`, { c: '#ffe28a', w: 700 }), T(lx - half + 16, fy - 8, `${fmt(Ee, 0)}`, { a: 'start', c: '#c9b26a', s: 10 }), T(lx + half - 16, fy - 8, `${fmt(Ee, 0)}`, { a: 'end', c: '#c9b26a', s: 10 }));
    k.push(T(450, 80, `${fmt(Ec, 0)} lux`, { a: 'start', c: '#ffe28a', w: 700, s: 16 }), T(450, 98, `centre · ${fmt(Ee, 0)} at the edge`, { a: 'start' }), T(450, 124, `${fmt(cd, 0)} cd`, { a: 'start', c: INK }), T(450, 140, `${fmt(lm, 0)} lm in total`, { a: 'start', s: 10.5 }));
    k.push(ii(lx + 30, ly - 4, 'lamp'), ii(lx + 24, ly + 46, 'beamangle'), ii(436, 76, 'lux'));
    fig.replaceChildren(mk(600, 242, 'Lamp beam, spot size and illuminance', k));
    const ds = Array.from({ length: 40 }, (_, i) => st.d * (0.25 + 2.75 * i / 39));
    lineChart(ch.svg, [{ label: 'Centre lux', pts: ds.map(d => [d, cd / d ** 2]) }], { xlab: 'Distance (m)', ylab: 'Illuminance (lux)', unit: 'lx', ylo: 0, H: 190, hlines: [{ y: +st.task, label: `${st.task} lux needed`, color: '#7d8a9c' }], points: [{ x: st.d, y: Ec, label: 'you' }] });
  }
  bind('rad.beam', st, I, render); render();
  return card('Lamp beam and lux', 'lumens, candela, lux and spot size', controls(field('Lamp power (W)', I.w), field('Efficacy (lm/W)', I.eff, 'LED 100–200, halogen 15–25'), field('Beam angle (°)', I.ang), field('Distance (m)', I.d), field('Task', I.task)), fig, out, h4('Lux falls with the square of distance'), ch.node,
    note('Candela = lumens ÷ beam solid angle; lux = candela ÷ distance² on the beam axis. The strip under the spot shows the brightness across it. Suggested task levels are typical of lighting guides (EN 12464-1 and CIBSE): check the standard for your workplace.'));
}
const lerpCol = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t)))).join(',')})`; };
function roomCard() {
  const st = state('rad.room', { L: 10, W: 6, E: 500, lm: 4000, uf: 0.6, mf: 0.8, hm: 2.5 });
  const I = { L: num(st.L, { min: 1 }), W: num(st.W, { min: 1 }), E: num(st.E, { min: 10 }), lm: num(st.lm, { min: 50 }), uf: num(st.uf, { min: 0.1, max: 1 }), mf: num(st.mf, { min: 0.3, max: 1 }), hm: num(st.hm ?? 2.5, { min: 0.5, max: 20 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const hm = st.hm || 2.5, A = st.L * st.W, need = st.E * A / (st.lm * st.uf * st.mf), cols = Math.max(1, Math.round(Math.sqrt(need * st.L / st.W))), rows = Math.max(1, Math.ceil(need / cols)), n = rows * cols, Ereal = n * st.lm * st.uf * st.mf / A;
    const P = []; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) P.push([(i + 0.5) * st.L / cols, (j + 0.5) * st.W / rows]);
    const nx = 40, ny = Math.max(6, Math.min(30, Math.round(nx * st.W / st.L))), g = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + 0.5) * st.L / nx, y = (j + 0.5) * st.W / ny; let e = 0; for (const [px, py] of P) { const r2 = (x - px) ** 2 + (y - py) ** 2 + hm * hm; e += hm * hm / (r2 * r2); } g.push(e); }
    const mean = g.reduce((a, b) => a + b, 0) / g.length, sc = Ereal / mean, emin = Math.min(...g) * sc, emax = Math.max(...g) * sc, U0 = emin / Ereal, sx = st.L / cols, sy = st.W / rows;
    out.replaceChildren(tiles(tile('Fittings needed', String(Math.ceil(need)), '', `${fmt(need, 1)} by calculation`), tile('Layout', `${cols} × ${rows}`, '', `${n} fittings, spacing ${fmt(sx, 2)} × ${fmt(sy, 2)} m`), tile('Average lux', fmt(Ereal, 0), 'lx', `target ${st.E}`), tile('Uniformity U₀', fmt(U0, 2), '', `min ${fmt(emin, 0)} lx ÷ average; 0.4–0.7 by task`), tile('Lighting power density', fmt(n * st.lm / 130 / A, 1), 'W/m²', 'at 130 lm/W')),
      U0 < 0.4 ? verdict(Math.max(sx, sy) > 1.5 * hm ? `Uneven: spacing ${fmt(Math.max(sx, sy), 1)} m is more than 1.5 × the ${hm} m mounting height. Use more, smaller fittings or wider-beam ones.` : 'Dim towards the walls: add a row near the walls or fittings with a wider spread.', 'warn') : null);
    const k = [title(16, 18, `Lux across the work plane: ${cols} × ${rows} fittings`)], s = Math.min(430 / st.L, 160 / st.W), x0 = 50, y0 = 40, w = st.L * s, h = st.W * s;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) k.push(sv('rect', { x: x0 + i * w / nx, y: y0 + j * h / ny, width: w / nx + 0.4, height: h / ny + 0.4, 'shape-rendering': 'crispEdges', fill: lerpCol('#1d232c', '#ffe28a', (g[j * nx + i] * sc - emin * 0.6) / (emax - emin * 0.6)) }));
    k.push(sv('rect', { x: x0, y: y0, width: w, height: h, fill: 'none', stroke: STEEL }));
    for (const [px, py] of P) { const cx = x0 + px * s, cy = y0 + py * s; k.push(sv('rect', { x: cx - 7, y: cy - 2.5, width: 14, height: 5, rx: 2, fill: '#fffbe6', stroke: '#5b4a16', 'stroke-width': 0.6 })); }
    const lx = x0 + w + 30; k.push(sv('defs', {}, sv('linearGradient', { id: 'rl' + (++gid), x1: 0, x2: 0, y1: 1, y2: 0 }, sv('stop', { offset: '0%', 'stop-color': '#1d232c' }), sv('stop', { offset: '100%', 'stop-color': '#ffe28a' }))));
    k.push(sv('rect', { x: lx, y: y0, width: 12, height: h, fill: `url(#rl${gid})`, stroke: '#5b6676' }), T(lx + 18, y0 + 9, `${fmt(emax, 0)} lx`, { a: 'start', s: 10 }), T(lx + 18, y0 + h, `${fmt(emin * 0.6, 0)} lx`, { a: 'start', s: 10 }));
    k.push(dimL(x0, y0 + h + 14, x0 + w, y0 + h + 14, `${st.L} m`, { ly: y0 + h + 30 }), dimL(x0 - 14, y0, x0 - 14, y0 + h, `${st.W} m`, { lx: x0 - 18, a: 'end' }), ii(lx + 6, y0 + h + 16, 'lumenmethod'), ii(x0 + w - 12, y0 + h + 30, 'uniformity'));
    fig.replaceChildren(mk(600, y0 + h + 42, 'Room lighting layout with an illuminance map', k));
  }
  bind('rad.room', st, I, render); render();
  return card('Room lighting', 'lumen method, layout and how even the light is', controls(field('Room length (m)', I.L), field('Room width (m)', I.W), field('Target (lux)', I.E), field('Lumens per fitting', I.lm), field('Utilisation factor', I.uf, '0.4 dark, tall room – 0.7 light, low room'), field('Maintenance factor', I.mf, 'dirt and lamp ageing, 0.7–0.9'), field('Mounting height above the work (m)', I.hm)), fig, out,
    note('N = E·A / (Φ·UF·MF). The map treats each fitting as a downlight (light ∝ cos θ) and scales it to the lumen-method average; it leaves out light reflected from walls, so the edges are a little pessimistic.'));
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
  const out = el('div'), fig = figBox(), fib = figBox();
  function render() {
    const n1 = +st.n1, n2 = +st.n2, a = st.a * Math.PI / 180, s2 = n1 * Math.sin(a) / n2, tir = s2 > 1, b = tir ? NaN : Math.asin(s2), crit = n1 > n2 ? Math.asin(n2 / n1) * 180 / Math.PI : null, R0 = ((n1 - n2) / (n1 + n2)) ** 2, na = n1 > n2 ? Math.sqrt(n1 * n1 - n2 * n2) : null;
    out.replaceChildren(tiles(tile('Refracted angle', tir ? '—' : fmt(b * 180 / Math.PI, 1), tir ? '' : '°', tir ? 'total internal reflection' : 'from the normal'), tile('Critical angle', crit == null ? '—' : fmt(crit, 1), crit == null ? '' : '°', crit == null ? 'only going into a lower index' : 'beyond it, all light reflects'),
      tile('Reflected at normal incidence', fmt(R0 * 100, 1), '%'), na ? tile('Numerical aperture', fmt(Math.min(na, 1), 3), '', `acceptance cone ±${fmt(Math.asin(Math.min(1, na)) * 180 / Math.PI, 1)}° in air`) : null));
    const cx = 300, cy = 120, R = 95, k = [title(16, 18, tir ? 'Total internal reflection' : 'Refraction at the boundary')];
    k.push(sv('rect', { x: 120, y: 30, width: 360, height: 90, fill: '#5aa0ff', 'fill-opacity': 0.06 + Math.min(0.3, (n1 - 1) * 0.25) }), sv('rect', { x: 120, y: 120, width: 360, height: 90, fill: '#5aa0ff', 'fill-opacity': 0.06 + Math.min(0.3, (n2 - 1) * 0.25) }));
    k.push(ln(120, cy, 480, cy, { c: STEEL, w: 1.5 }), ln(cx, 26, cx, 214, { c: '#7d8a9c', d: '4 4' }), T(128, 46, `${MEDIA.find(m => m[0] === n1)?.[1] || ''} n = ${n1}`, { a: 'start', c: INK }), T(128, 204, `${MEDIA.find(m => m[0] === n2)?.[1] || ''} n = ${n2}`, { a: 'start', c: INK }));
    // critical-angle cone
    if (crit != null) { const c = crit * Math.PI / 180; k.push(sv('path', { d: `M${cx} ${cy} L${cx - R * Math.sin(c)} ${cy - R * Math.cos(c)} A${R} ${R} 0 0 1 ${cx + R * Math.sin(c)} ${cy - R * Math.cos(c)} Z`, fill: GREEN, 'fill-opacity': 0.07, stroke: GREEN, 'stroke-opacity': 0.5, 'stroke-dasharray': '3 3' }), T(cx + R * Math.sin(c) + 4, cy - R * Math.cos(c) + 12, `θc ${fmt(crit, 1)}°`, { a: 'start', s: 10, c: GREEN })); }
    const ix = cx - R * Math.sin(a), iy = cy - R * Math.cos(a);
    k.push(arrow(ix, iy, cx, cy, '#ffe28a', 2.4), arrow(cx, cy, cx + R * Math.sin(a), cy - R * Math.cos(a), '#ffe28a', tir ? 2.4 : 1 + R0 * 6));
    // photons: slower in the denser medium (speed c ÷ n), so they bunch up there; a few reflect
    { const L1 = R * n1, L2 = R * (tir ? n1 : n2), kt = `0;${(L1 / (L1 + L2)).toFixed(3)};1`, ex2 = tir ? cx + R * Math.sin(a) : cx + R * Math.sin(b), ey2 = tir ? cy - R * Math.cos(a) : cy + R * Math.cos(b);
      k.push(...MO.dots(`M${ix} ${iy} L${cx} ${cy} L${ex2} ${ey2}`, { n: 5, dur: 3.2 * (n1 + (tir ? n1 : n2)) / 2.5, r: 2.4, c: '#fff2b3', op: 0.95, kt, kp: '0;0.5;1', fade: '0;1;1;1;0' })); }
    if (!tir) k.push(arrow(cx, cy, cx + R * Math.sin(b), cy + R * Math.cos(b), '#ffe28a', 2.4), T(cx + 8, cy + 78, `${fmt(b * 180 / Math.PI, 1)}°`, { a: 'start', c: AMBER }));
    k.push(T(cx - 8, cy - 70, `${st.a}°`, { a: 'end', c: AMBER }), T(cx + 4, 22, 'normal', { a: 'start', s: 10 }));
    k.push(ii(cx - 14, 18, 'normalline'), ii(cx + R * Math.sin(a) + 14, cy - R * Math.cos(a), tir ? 'tir' : 'reflection'), ii(470, cy - 12, 'refindex'));
    fig.replaceChildren(mk(600, 220, 'Snell refraction diagram', k));
    if (crit == null) { fib.replaceChildren(); return; }
    // optical fibre: core n1, cladding n2
    const f = [title(16, 18, `Inside a light guide or fibre: core n = ${n1}, cladding n = ${n2}`)], ex = 150, ey = 120, top = 92, bot = 148, acc = Math.asin(Math.min(1, na)), beta = Math.asin(Math.sin(acc) / n1);
    f.push(sv('rect', { x: ex, y: 62, width: 430, height: 116, rx: 4, fill: '#5aa0ff', 'fill-opacity': 0.07, stroke: '#5b6676' }), sv('rect', { x: ex, y: top, width: 430, height: bot - top, fill: '#5aa0ff', 'fill-opacity': 0.22 }), T(575, 74, 'cladding', { a: 'end', s: 10 }), T(575, top + 14, 'core', { a: 'end', s: 10, c: INK }));
    const ca = Math.min(acc, 0.7), cl = 95; f.push(sv('polygon', { points: `${ex},${ey} ${ex - cl},${ey - cl * Math.tan(ca)} ${ex - cl},${ey + cl * Math.tan(ca)}`, fill: AMBER, 'fill-opacity': 0.1, stroke: AMBER, 'stroke-dasharray': '3 3', 'stroke-opacity': 0.6 }), T(ex - cl + 2, ey + Math.min(56, cl * Math.tan(ca)) + 14, `acceptance ±${fmt(acc * 180 / Math.PI, 0)}°`, { a: 'start', s: 10, c: AMBER }));
    // accepted ray: enters at 85% of the acceptance angle and bounces by TIR
    const a1 = Math.min(acc, 0.7) * 0.85, b1 = Math.asin(Math.sin(a1) / n1), sx = ex - 50, sy = ey - 50 * Math.tan(a1);
    let px = ex, py = ey, dir = -1, pts = `${sx},${sy} ${px},${py}`, bounces = [];
    while (px < 578) { const ty = dir < 0 ? top : bot, dx = Math.abs(ty - py) / Math.tan(Math.max(b1, 0.02)); if (px + dx > 578) { pts += ` 578,${py + dir * (578 - px) * Math.tan(b1)}`; break; } px += dx; py = ty; pts += ` ${px},${py}`; bounces.push([px, py]); dir = -dir; }
    f.push(sv('polyline', { points: pts, fill: 'none', stroke: '#ffe28a', 'stroke-width': 2 }), ...MO.dots(`M${pts.split(' ').join(' L')}`, { n: 4, dur: 4, r: 2.4, c: '#fff8d0', op: 0.95 }));
    // rejected ray: steeper, leaks into the cladding
    const a2 = Math.min(acc + 0.35, 1.3), b2 = Math.asin(Math.min(0.999, Math.sin(a2) / n1)), qx = ex + (ey - top) / Math.tan(b2), inc = Math.PI / 2 - b2, so = n1 / n2 * Math.sin(inc);
    if (so < 1) { const out_ = Math.asin(so), ox = qx + (top - 62) * Math.tan(out_); f.push(sv('polyline', { points: `${ex - 50},${ey + 50 * Math.tan(a2)} ${ex},${ey} ${qx},${top} ${Math.min(ox, 575)},62`, fill: 'none', stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '5 3' }), T(Math.min(ox, 520) + 6, 56, 'too steep: leaks out', { a: 'start', s: 10, c: RED })); }
    f.push(T(360, 196, 'inside the cone: total internal reflection carries the light along', { s: 10.5, c: '#ffe28a' }));
    if (bounces[0]) f.push(ii(bounces[0][0], bounces[0][1] - 14, 'tir'));
    f.push(ii(ex - cl + 10, ey - Math.min(56, cl * Math.tan(ca)) - 10, 'numaperture'));
    fib.replaceChildren(mk(600, 206, 'Light guided along an optical fibre', f));
  }
  bind('rad.snell', st, I, render); render();
  return card('Refraction and fibre optics', 'Snell\'s law, critical angle, numerical aperture', controls(field('Light starts in', I.n1), field('Goes into', I.n2), field('Angle from the normal (°)', I.a)), fig, out, fib,
    note('n₁·sin θ₁ = n₂·sin θ₂. Going from a higher to a lower index beyond the critical angle (green cone edge), all light reflects: that keeps light inside an optical fibre, a light guide or a prism. Try Fibre core into Fibre cladding.'));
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
    for (let i = 0; i < 7; i++) { const x = 140 + i * 37, len_ = 40 + 60 * Math.min(1, Math.log10(1 + Pe / st.A / 100) / 2); k.push(sv('path', { d: `M${x} ${y - 4} q6 ${-len_ / 4} 0 ${-len_ / 2} q-6 ${-len_ / 4} 0 ${-len_ / 2}`, fill: 'none', stroke: RED, 'stroke-width': 1.6 }), head(x, y - len_ + 6, x, y - len_ - 4, RED, 7));
      k.push(...MO.dots(`M${x} ${y - 4} q6 ${-len_ / 4} 0 ${-len_ / 2} q-6 ${-len_ / 4} 0 ${-len_ / 2}`, { n: 1, dur: MO.lim(2.4 - TK / 1500, 0.8, 2.4), r: 2.2, c: '#ffb199', op: 0.95, fade: '0;1;1;0', off: i * 0.37 })); }
    for (let i = 0; i < 3; i++) { const x = 430 + i * 40; k.push(sv('path', { d: `M${x} 40 q-6 18 0 36 q6 18 0 36`, fill: 'none', stroke: BLUE, 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }), head(x, 100, x, 112, BLUE, 6)); k.push(...MO.dots(`M${x} 40 q-6 18 0 36 q6 18 0 36`, { n: 1, dur: 2.6, r: 1.8, c: '#9cc6ff', op: 0.9, fade: '0;1;1;0', off: i * 0.8 })); }
    k.push(T(460, 132, `back from the room at ${st.Ts} °C`, { s: 10.5, c: BLUE }), T(250, 34, `${fmt(Pe / st.A, 0)} W/m² · peak ${fmt(lp, 1)} µm`, { c: '#ff8a65', w: 600 }));
    k.push(ii(395, y + 12, 'emiss'), ii(130, 50, 'wienpeak'), ii(540, 50, 'netrad'));
    fig.replaceChildren(mk(600, 200, 'Thermal radiation from a surface', k));
    const ls = Array.from({ length: 120 }, (_, i) => 0.3 * (100 / 0.3) ** (i / 119)), M = l => Math.PI * planck(l * 1e-6, TK) * 1e-6 * st.e, Ms = l => Math.PI * planck(l * 1e-6, TsK) * 1e-6;
    leg.replaceChildren(lineChart(ch.svg, [{ label: `Surface ${st.T} °C`, pts: ls.map(l => [l, M(l)]), color: 'var(--series-2)', fill: true }, { label: `Room ${st.Ts} °C (ε 1)`, pts: ls.map(l => [l, Ms(l)]), color: 'var(--series-1)', dash: '5 4' }], { xlab: 'Wavelength (µm, log scale)', ylab: 'W/(m²·µm)', unit: 'W/m²µm', logx: true, xticks: [0.3, 0.5, 1, 2, 5, 10, 20, 50, 100], ylo: 0, H: 200, marks: [{ x: lp, label: 'peak' }, { x: 8, label: '8–14 µm camera band', low: 1 }] }) || '');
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
    // infrared from the spot travels back into the lens; from beyond the target edge if the spot spills over
    for (const f of [-0.7, -0.25, 0.25, 0.7]) k.push(...MO.dots(`M${x1 - 1} ${y0 + f * sh} L${x0 + 2} ${y0 + f * 5}`, { n: 2, dur: 1.8, r: 1.8, c: '#ff8a6a', op: 0.85, fade: '0;1;1;0.3', off: (f + 1) * 0.45 }));
    k.push(dimL(x0, y0 + 60, x1, y0 + 60, `${st.d} mm`, { ly: y0 + 76 }), T(x1 + 24, y0 - 22, `target ${st.tgt} mm`, { a: 'start', c: INK }), T(x1 + 24, y0 + 4, `spot ${fmt(spot, 1)} mm`, { a: 'start', c: RED }), T(x0 - 46, y0 + 56, `D:S ${st.ds}:1`, { s: 10.5 }));
    k.push(T(275, 40, `reads ${fmt(app, 1)} °C for a true ${st.Tt} °C`, { c: Math.abs(err) > 5 ? AMBER : GREEN, w: 600 }), T(275, 56, '(spot drawn ×6 for clarity)', { s: 10 }));
    k.push(ii(x0 - 30, y0 - 28, 'irthermo'), ii(240, y0 - 30, 'dsratio'), ii(x1 + 30, Math.min(184, y0 + th + 18), 'emiss'));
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
    for (const f of [-0.7, -0.35, 0, 0.35, 0.7]) k.push(...arrow(lx + f * 18, ly + 6, lx + f * 55, ly + dpx, VIOLET, 1), ...MO.dots(`M${lx + f * 18} ${ly + 6} L${lx + f * 55} ${ly + dpx - 2}`, { n: 2, dur: 1.4, r: 1.8, c: '#d7c8ff', op: 0.9, fade: '1;1;0.2', off: Math.abs(f) * 0.6 }));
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
    k.push(sv('rect', { x: x0, y: 40, width: w, height: 26, rx: 5, fill: '#2c323b' }), sv('rect', { x: x0, y: 40, width: Math.max(3, f * w), height: 26, rx: 5, fill: ok ? GREEN : RED, 'fill-opacity': 0.7 }), (f * w > 130 ? T(x0 + 8, 58, `allowed ${ft(t)}`, { a: 'start', c: '#0d0f12', w: 700 }) : T(x0 + Math.max(3, f * w) + 8, 58, `allowed ${ft(t)}`, { a: 'start', c: ok ? GREEN : RED, w: 700 })), T(x0 + w, 84, `needed ${st.hours} h`, { a: 'end' }), ii(x0 + w + 20, 52, 'uvlimit'));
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
// GAMMA RAYS AND X-RAYS (ionising)
// =====================================================================
// g: dose-rate constant, mSv/h per GBq at 1 m (approximate); half: half-life in days; hvl: broad-beam half-value layers in mm
const ISO = {
  co60: { name: 'Cobalt-60', g: 0.351, half: 5.27 * 365.25, e: '1.17 and 1.33 MeV', use: 'radiography of thick steel, sterilisation, radiotherapy', hvl: { lead: 12, steel: 21, concrete: 62, tungsten: 7.3, water: 140 } },
  cs137: { name: 'Caesium-137', g: 0.092, half: 30.1 * 365.25, e: '0.662 MeV', use: 'level and density gauges, calibration sources', hvl: { lead: 6.5, steel: 16, concrete: 48, tungsten: 4, water: 90 } },
  ir192: { name: 'Iridium-192', g: 0.13, half: 73.8, e: '0.31–0.61 MeV', use: 'site radiography of welds in steel about 10–70 mm', hvl: { lead: 4.8, steel: 13, concrete: 43, tungsten: 3, water: 75 } },
  se75: { name: 'Selenium-75', g: 0.054, half: 119.8, e: '0.12–0.40 MeV', use: 'radiography of thinner steel about 5–30 mm', hvl: { lead: 1, steel: 8, concrete: 30, tungsten: 0.8, water: 60 } },
  i131: { name: 'Iodine-131', g: 0.059, half: 8.02, e: '0.364 MeV', use: 'medical treatment of the thyroid', hvl: { lead: 3, steel: 11, concrete: 41, tungsten: 2, water: 70 } },
  am241: { name: 'Americium-241', g: 0.0031, half: 432.2 * 365.25, e: '0.060 MeV (plus alpha)', use: 'smoke detectors (tiny amounts), thickness gauges', hvl: { lead: 0.12, steel: 0.8, concrete: 11, tungsten: 0.1, water: 34 } },
};
const SHIELD = [['none', 'No shield'], ['lead', 'Lead'], ['tungsten', 'Tungsten'], ['steel', 'Steel'], ['concrete', 'Concrete'], ['water', 'Water']];
const doseRate = (iso, A, d, mat, t) => { const s = ISO[iso], T_ = mat === 'none' || !t ? 1 : 0.5 ** (t / s.hvl[mat]); return { u: s.g * A / (d * d) * 1000, T: T_, r: s.g * A / (d * d) * 1000 * T_ }; }; // µSv/h
const fRate = u => u >= 1000 ? [fmt(u / 1000, u >= 1e4 ? 0 : 2), 'mSv/h'] : [fmt(u, u >= 100 ? 0 : u >= 1 ? 1 : 3), 'µSv/h'];
const fDose = u => u >= 1000 ? [fmt(u / 1000, 2), 'mSv'] : [fmt(u, u >= 100 ? 0 : u >= 1 ? 1 : 3), 'µSv'];
const fDays = d => d < 1 ? `${fmt(d * 24, 1)} h` : d < 365.25 ? `${fmt(d, d < 10 ? 1 : 0)} days` : `${fmt(d / 365.25, d < 3650 ? 1 : 0)} years`;
function person(x, y, s = 1, c = STEEL) { return [sv('circle', { cx: x, cy: y - 26 * s, r: 6 * s, fill: 'none', stroke: c, 'stroke-width': 1.6 }), ...[[0, -20, 0, 2], [-10, -14, 10, -14], [0, 2, -7, 18], [0, 2, 7, 18]].map(([a, b, c2, d]) => ln(x + a * s, y + b * s, x + c2 * s, y + d * s, { c, w: 1.6 }))]; }
function trefoil(x, y, r) { const k = [sv('circle', { cx: x, cy: y, r: r + 3, fill: '#ffd400' }), sv('circle', { cx: x, cy: y, r: r * 0.22, fill: '#111' })]; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3, a1 = a - Math.PI / 6, a2 = a + Math.PI / 6, r1 = r * 0.32, r2 = r; k.push(sv('path', { d: `M${x + r1 * Math.cos(a1)} ${y + r1 * Math.sin(a1)} L${x + r2 * Math.cos(a1)} ${y + r2 * Math.sin(a1)} A${r2} ${r2} 0 0 1 ${x + r2 * Math.cos(a2)} ${y + r2 * Math.sin(a2)} L${x + r1 * Math.cos(a2)} ${y + r1 * Math.sin(a2)} A${r1} ${r1} 0 0 0 ${x + r1 * Math.cos(a1)} ${y + r1 * Math.sin(a1)} Z`, fill: '#111' })); } return k; }
function shieldCard() {
  const st = state('rad.shield', { iso: 'ir192', A: 1000, d: 10, mat: 'lead', t: 10, hrs: 1 });
  const I = { iso: sel(st.iso, Object.entries(ISO).map(([k, s]) => [k, s.name])), A: num(st.A, { min: 0.0001 }), d: num(st.d, { min: 0.05 }), mat: sel(st.mat, SHIELD), t: num(st.t, { min: 0 }), hrs: num(st.hrs, { min: 0 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const s = ISO[st.iso], R_ = doseRate(st.iso, st.A, st.d, st.mat, st.t), nh = st.mat === 'none' ? 0 : st.t / s.hvl[st.mat], dose = R_.r * st.hrs, dAt = lim => Math.sqrt(s.g * st.A * 1000 * R_.T / lim), dc = dAt(7.5), dp = dAt(0.5);
    out.replaceChildren(tiles(tile('Unshielded', ...fRate(R_.u), `${st.A} GBq at ${st.d} m`), tile('With the shield', ...fRate(R_.r), st.mat === 'none' ? 'no shield' : `${st.t} mm ${st.mat}`), tile('Gets through', R_.T >= 0.01 ? fmt(R_.T * 100, 1) : R_.T.toExponential(1), '%', `${fmt(nh, 1)} half-value layers`),
      tile('Dose in that time', ...fDose(dose), `${st.hrs} h at ${st.d} m`), tile('7.5 µSv/h boundary', fmt(dc, dc < 10 ? 1 : 0), 'm', 'controlled area (UK IRR17)'), tile('0.5 µSv/h', fmt(dp, dp < 10 ? 1 : 0), 'm', 'about 1 mSv a year over 2000 h')),
      R_.r > 1000 ? verdict('High dose rate: only classified, trained workers inside a barrier, with dosimeters and a survey meter. Use more distance, shielding and less time.', 'bad') : R_.r > 7.5 ? verdict('Above 7.5 µSv/h: a controlled area. Keep people out with barriers and signs, monitor the boundary.', 'warn') : verdict('Below 7.5 µSv/h at this distance with this shield.', 'good'));
    // diagram: source → shield (half-value layers) → person; distance strip with zones underneath
    const k = [title(16, 18, `${s.name} source, shield and person`)], sx = 70, sy = 100, shx = 200, bw = st.mat === 'none' ? 0 : Math.max(8, Math.min(90, nh * 14)), px = 470;
    k.push(...trefoil(sx, sy, 15), T(sx, sy + 34, `${st.A} GBq`, { c: INK, s: 10.5 }));
    const thick = Math.min(9, 2 + Math.log10(1 + R_.u)), after = Math.max(0.5, thick * Math.sqrt(R_.T));
    for (const dy of [-24, 0, 24]) { k.push(ln(sx + 20, sy + dy * 0.4, shx, sy + dy, { c: VIOLET, w: thick, d: null }), ln(shx + bw, sy + dy, px - 24, sy + dy * 0.6, { c: VIOLET, w: after }));
      // photons: many reach the shield, only the transmitted share carries on (count by the fraction that gets through)
      k.push(...MO.dots(`M${sx + 20} ${sy + dy * 0.4} L${shx} ${sy + dy}`, { n: 3, dur: 1, r: 2, c: '#e3d2ff', op: 0.95, off: (dy + 24) / 60 }));
      const nT = Math.round(3 * Math.sqrt(R_.T)); if (nT > 0) k.push(...MO.dots(`M${shx + bw} ${sy + dy} L${px - 24} ${sy + dy * 0.6}`, { n: nT, dur: 1.6, r: 2, c: '#e3d2ff', op: 0.95, off: (dy + 24) / 50 })); k.push(head(px - 34, sy + dy * 0.6, px - 22, sy + dy * 0.6, VIOLET, 6 + after)); }
    if (bw) { k.push(sv('rect', { x: shx, y: sy - 50, width: bw, height: 100, fill: { lead: '#7c8794', tungsten: '#9aa2ad', steel: '#6d7f95', concrete: '#a69d8a', water: '#4d8fd9' }[st.mat], stroke: STEEL }));
      for (let i = 1; i < Math.min(nh, 40); i++) k.push(ln(shx + i / nh * bw, sy - 50, shx + i / nh * bw, sy + 50, { c: '#0d0f12', w: 0.6, d: '2 2' }));
      k.push(T(shx + bw / 2, sy - 58, `${st.t} mm ${st.mat}`, { c: INK, s: 10.5 }), T(shx + bw / 2, sy + 64, `${fmt(nh, 1)} × HVL ${s.hvl[st.mat]} mm`, { s: 10 }), ii(shx + bw + 12, sy - 44, 'hvl')); }
    k.push(...person(px, sy + 10, 1.2), T(px + 26, sy - 14, fRate(R_.r).join(' '), { a: 'start', c: R_.r > 7.5 ? AMBER : GREEN, w: 700, s: 13 }), T(px + 26, sy + 2, 'at the person', { a: 'start', s: 10 }), T(px + 26, sy + 16, `unshielded ${fRate(R_.u).join(' ')}`, { a: 'start', s: 10 }));
    k.push(ii(sx - 24, sy - 22, 'rsource'), ii(px - 10, sy - 40, 'sievert'));
    // distance strip, log scale 0.1 m – 1 km
    const zy = 186, X = d => 40 + (Math.log10(d) + 1) / 4 * 520, cx = v => Math.max(40, Math.min(560, X(v)));
    k.push(sv('rect', { x: 40, y: zy, width: cx(dc) - 40, height: 14, fill: RED, 'fill-opacity': 0.45 }), sv('rect', { x: cx(dc), y: zy, width: cx(dp) - cx(dc), height: 14, fill: AMBER, 'fill-opacity': 0.4 }), sv('rect', { x: cx(dp), y: zy, width: 560 - cx(dp), height: 14, fill: GREEN, 'fill-opacity': 0.35 }));
    for (const d of [0.1, 1, 10, 100, 1000]) k.push(T(X(d), zy + 28, d >= 1000 ? '1 km' : `${d} m`, { s: 10 }));
    const yx = cx(st.d); k.push(sv('polygon', { points: `${yx},${zy - 1} ${yx - 6},${zy - 11} ${yx + 6},${zy - 11}`, fill: INK }), T(yx, zy - 14, 'person', { s: 10, c: INK }), T(40, zy + 42, 'distance from the source (log scale): red over 7.5 µSv/h · amber over 0.5 µSv/h · green below', { a: 'start', s: 10 }), ii(574, zy + 7, 'controlled'), ii(30, zy - 10, 'invsq'));
    fig.replaceChildren(mk(600, 240, 'Gamma source shielding and controlled area', k));
    const tmax = Math.max(st.t * 2, (st.mat === 'none' ? 5 : 5 * s.hvl[st.mat])), mat = st.mat === 'none' ? 'lead' : st.mat, ts = Array.from({ length: 50 }, (_, i) => tmax * i / 49);
    lineChart(ch.svg, [{ label: `Dose rate behind ${mat}`, pts: ts.map(t => [t, Math.max(1e-6, doseRate(st.iso, st.A, st.d, mat, t).r)]) }], { xlab: `${mat[0].toUpperCase() + mat.slice(1)} thickness (mm)`, ylab: 'µSv/h at the person (log)', unit: 'µSv/h', logy: true, H: 200, hlines: [{ y: 7.5, label: '7.5 µSv/h', color: AMBER }, { y: 0.5, label: '0.5 µSv/h', color: GREEN }], points: st.mat === 'none' ? [] : [{ x: st.t, y: R_.r, label: 'you' }] });
  }
  bind('rad.shield', st, I, render); render();
  return card('Gamma shielding and distance', 'dose rate, half-value layers and the controlled area', controls(field('Source', I.iso), field('Activity (GBq)', I.A, '1 Ci = 37 GBq'), field('Distance to the person (m)', I.d), field('Shield', I.mat), field('Shield thickness (mm)', I.t), field('Time there (h)', I.hrs)),
    fig, out, h4('Each half-value layer halves the dose rate'), ch.node,
    note('Dose rate = Γ × activity ÷ distance², then halved for every half-value layer of shield. Γ and HVL values are approximate broad-beam figures for planning only: a qualified radiation protection adviser sets controlled areas from measured dose rates, and scatter around shields is not included. Time, distance and shielding: keep all three in your favour.'));
}
function decayCard() {
  const st = state('rad.decay', { iso: 'ir192', half: ISO.ir192.half, A0: 3700, t: 60, tu: 'd' });
  const I = { iso: sel(st.iso, [...Object.entries(ISO).map(([k, s]) => [k, s.name]), ['own', 'Your own half-life']]), half: num(st.half, { min: 0.0001 }), A0: num(st.A0, { min: 0.0001 }), t: num(st.t, { min: 0 }), tu: sel(st.tu, [['d', 'days'], ['y', 'years']]) };
  I.iso.addEventListener('change', () => { if (ISO[I.iso.value]) { st.half = +ISO[I.iso.value].half.toFixed(2); I.half.value = st.half; store.set('rad.decay', st); render(); } });
  const out = el('div'), fig = figBox(), ch = chartBox();
  // a fixed shuffle so the same atoms stay decayed as time moves on
  const ORDER = Array.from({ length: 100 }, (_, i) => i); { let s = 7; for (let i = 99; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [ORDER[i], ORDER[j]] = [ORDER[j], ORDER[i]]; } }
  function render() {
    const td = st.t * (st.tu === 'y' ? 365.25 : 1), n = td / st.half, f = 0.5 ** n, A = st.A0 * f;
    out.replaceChildren(tiles(tile('Activity now', A >= 1 ? fmt(A, A >= 100 ? 0 : 1) : fmt(A * 1000, 1), A >= 1 ? 'GBq' : 'MBq', `${fmt(A / 37, 2)} Ci`), tile('Left', f >= 0.01 ? fmt(f * 100, 1) : f.toExponential(1), '%', `${fmt(n, 2)} half-lives`), tile('Half-life', fDays(st.half)), tile('Down to 10%', fDays(st.half * 3.32), '', 'and to 1% in ' + fDays(st.half * 6.64))));
    const k = [title(16, 18, `Radioactive decay after ${fDays(td)}`)], left = Math.round(f * 100), dead = new Set(ORDER.slice(0, 100 - left));
    for (let i = 0; i < 100; i++) { const x = 34 + (i % 20) * 14, y = 44 + Math.floor(i / 20) * 14; k.push(sv('circle', { cx: x, cy: y, r: 5, fill: dead.has(i) ? '#3a414c' : '#ffd400', stroke: dead.has(i) ? '#4b5462' : '#b89a00' })); }
    // now and then a radioactive atom gives off a flash (one decay); which one is pure chance
    if (!MO.still()) ORDER.slice(100 - left).filter((_, j) => j % 9 === 4).slice(0, 6).forEach((i, j) => { const x = 34 + (i % 20) * 14, y = 44 + Math.floor(i / 20) * 14, fl = sv('circle', { cx: x, cy: y, r: 5, fill: 'none', stroke: '#fff6b0', 'stroke-width': 2, opacity: 0 });
      fl.append(sv('animate', { attributeName: 'r', values: '5;5;13', keyTimes: '0;0.9;1', dur: `${3 + j * 0.7}s`, begin: `${-j * 1.3}s`, repeatCount: 'indefinite' }), sv('animate', { attributeName: 'opacity', values: '0;0;0.9;0', keyTimes: '0;0.88;0.92;1', dur: `${3 + j * 0.7}s`, begin: `${-j * 1.3}s`, repeatCount: 'indefinite' })); k.push(fl); });
    k.push(T(34 - 5, 128, `${left} of 100 atoms still radioactive`, { a: 'start', c: INK, s: 11 }), T(34 - 5, 144, 'each one decays at random; half go every half-life', { a: 'start', s: 10 }), ii(320, 48, 'halflife'));
    // half-life staircase
    const bx = 350, by = 130, bw = 210, bh = 80; k.push(ln(bx, by, bx + bw, by, { c: '#5b6676' }), ln(bx, by, bx, by - bh, { c: '#5b6676' }));
    for (let i = 0; i < 5; i++) { const hgt = bh * 0.5 ** i; k.push(sv('rect', { x: bx + 4 + i * 41, y: by - hgt, width: 34, height: hgt, rx: 2, fill: '#ffd400', 'fill-opacity': 0.35 + (n >= i && n < i + 1 ? 0.5 : 0), stroke: n >= i && n < i + 1 ? INK : 'none' }), T(bx + 21 + i * 41, by + 14, `${i}`, { s: 10 }), T(bx + 21 + i * 41, by - hgt - 4, `${100 / 2 ** i}%`, { s: 9.5 })); }
    k.push(T(bx + bw / 2, by + 28, 'half-lives', { s: 10 }), ii(bx + bw + 12, by - bh + 8, 'activity'));
    fig.replaceChildren(mk(600, 164, 'Radioactive decay dots and half-life steps', k));
    const tmax = Math.max(5 * st.half, td * 1.2), ys = st.half >= 730 || st.tu === 'y', sc = ys ? 365.25 : 1, ts = Array.from({ length: 80 }, (_, i) => tmax * i / 79);
    lineChart(ch.svg, [{ label: 'Activity', pts: ts.map(t => [t / sc, st.A0 * 0.5 ** (t / st.half)]), fill: true }], { xlab: `Time (${ys ? 'years' : 'days'})`, ylab: 'Activity (GBq)', unit: 'GBq', ylo: 0, H: 190, marks: [1, 2, 3, 4].filter(i => i * st.half <= tmax).map(i => ({ x: i * st.half / sc, label: `${i} T½` })), points: [{ x: td / sc, y: A, label: 'now' }] });
  }
  bind('rad.decay', st, I, render); render();
  return card('Radioactive decay', 'activity left after a time', controls(field('Isotope', I.iso), field('Half-life (days)', I.half), field('Activity at the start (GBq)', I.A0), field('Time since', I.t), field('Unit', I.tu)), fig, out, h4('Activity over time'), ch.node,
    note('A = A₀ × ½^(t / T½). Industrial radiography sources such as Ir-192 are replaced every few months as they weaken; long-lived sources (Cs-137, Am-241) stay hazardous for decades and must go back to the supplier or a licensed disposal route.'));
}
const DOSES = [[0.1, 'eating a banana'], [5, 'dental X-ray'], [14, 'chest X-ray'], [40, 'long-haul flight'], [1000, 'public limit /yr'], [2700, 'UK background /yr'], [6600, 'CT scan (chest)'], [20000, 'worker limit /yr'], [1e6, 'radiation sickness']];
function doseCard() {
  const st = state('rad.dose', { rate: 2, hrs: 8, days: 1 });
  const I = { rate: num(st.rate, { min: 0 }), hrs: num(st.hrs, { min: 0 }), days: num(st.days, { min: 0 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const D = st.rate * st.hrs * st.days; // µSv
    out.replaceChildren(tiles(tile('Your dose', ...fDose(D), `${st.rate} µSv/h × ${st.hrs} h × ${st.days} days`), tile('Share of the public limit', fmt(D / 1000 * 100, D < 10 ? 2 : 0), '%', '1 mSv a year from work activities'), tile('Share of the worker limit', fmt(D / 20000 * 100, D < 200 ? 2 : 1), '%', '20 mSv a year (classified workers)'), tile('Like', D < 1 ? 'less than a day of background' : `${fmt(D / (2700 / 365), 1)} days`, D < 1 ? '' : '', 'of UK natural background')));
    const k = [title(16, 18, 'Your dose on a scale of everyday doses (log)')], X = u => 30 + (Math.log10(Math.max(u, 0.01)) + 2) / 9 * 540, y = 116;
    const gi = 'dz' + (++gid); k.push(sv('defs', {}, sv('linearGradient', { id: gi, x1: 0, x2: 1, y1: 0, y2: 0 }, sv('stop', { offset: '0%', 'stop-color': GREEN, 'stop-opacity': 0.5 }), sv('stop', { offset: '55%', 'stop-color': AMBER, 'stop-opacity': 0.5 }), sv('stop', { offset: '100%', 'stop-color': RED, 'stop-opacity': 0.6 }))));
    k.push(sv('rect', { x: 30, y, width: 540, height: 12, rx: 6, fill: `url(#${gi})` }));
    for (let e = -2; e <= 7; e++) k.push(ln(X(10 ** e), y + 12, X(10 ** e), y + 16, { c: '#5b6676' }), T(X(10 ** e), y + 27, e < 3 ? `${10 ** e >= 1 ? 10 ** e : (10 ** e).toString()} µSv` : e < 6 ? `${10 ** (e - 3)} mSv` : `${10 ** (e - 6)} Sv`, { s: 9.5 }));
    DOSES.forEach(([u, t], i) => { const x = X(u), lane = -1 - (i % 4), ly = y + lane * 17 - 2; k.push(ln(x, ly + 3, x, y, { c: '#7d8a9c', d: '1 2' }), sv('circle', { cx: x, cy: y + 6, r: 2.5, fill: INK }), T(x, ly, t, { s: 9.5, c: '#c4ccd6' })); });
    const xd = X(D); k.push(sv('polygon', { points: `${xd},${y + 14} ${xd - 7},${y + 44} ${xd + 7},${y + 44}`, fill: '#ffd400' }), T(Math.min(Math.max(xd, 60), 540), y + 60, `you: ${fDose(D).join(' ')}`, { c: '#ffd400', w: 700 }), ii(584 - 14, y + 6, 'sievert'));
    fig.replaceChildren(mk(600, 188, 'Dose comparison scale', k));
  }
  bind('rad.dose', st, I, render); render();
  return card('Dose and what it compares with', 'dose rate × time against everyday doses', controls(field('Dose rate (µSv/h)', I.rate, 'from a survey meter or the shielding card'), field('Hours per day', I.hrs), field('Days', I.days)), fig, out,
    note('Typical published values (UK Health Security Agency); medical doses vary with the machine and the patient. Dose limits do not apply to medical exposure or natural background. Keep doses as low as reasonably practicable (ALARP) even below the limits.'));
}
function penetrationCard() {
  const k = [title(16, 18, 'How far each type of radiation gets')], rows = [['ralpha', 'α alpha', RED, 200], ['rbeta', 'β beta', BLUE, 300], ['rgamma', 'γ gamma, X-ray', VIOLET, null], ['rneutron', 'n neutron', GREEN, 508]];
  const bars = [[196, 6, '#e8e2d0', 'paper'], [294, 12, '#aab6c6', 'aluminium, a few mm'], [390, 24, '#7c8794', 'lead, several cm'], [490, 44, '#a69d8a', 'concrete or water']];
  for (const [x, w, c] of bars) k.push(sv('rect', { x, y: 42, width: w, height: 158, fill: c, 'fill-opacity': 0.75, rx: 2 }));
  rows.forEach(([key, lab, c, stop], i) => {
    const y = 58 + i * 40; k.push(sv('circle', { cx: 32, cy: y, r: 6, fill: c }), T(44, y + 4, lab, { a: 'start', c: INK, s: 11 }), ii(140, y - 10, key));
    if (stop) { const zd = Array.from({ length: Math.floor((stop - 150) / 10) }, (_, j) => `${j ? 'L' : 'M'}${150 + j * 10} ${y + (j % 2 ? -4 : 4)}`).join(' '); k.push(sv('path', { d: zd, fill: 'none', stroke: c, 'stroke-width': 2 }), sv('circle', { cx: stop - 4, cy: y, r: 3, fill: c }), ...MO.dots(zd, { n: 2, dur: (stop - 150) / 120, r: 3, c: '#ffffff', op: 0.9, fade: '1;1;1;0', off: i * 0.3 })); }
    else { k.push(...MO.dots(`M150 ${y} L584 ${y}`, { n: 3, dur: 3.2, r: 3, c: '#ffffff', op: 0.9, fade: '1;1;0.6;0.15', off: 0.2 }), ln(150, y, 390, y, { c, w: 3.5 }), ln(414, y, 490, y, { c, w: 1.8, d: null }), ln(534, y, 584, y, { c, w: 0.9, d: '3 3' }), head(560, y, 584, y, c, 6), T(452, y - 6, 'weaker', { s: 9.5, c }), T(560, y - 6, 'trace', { s: 9.5, c })); }
  });
  for (const [x, w, , t] of bars) k.push(T(x + w / 2, 214, t, { s: 9.5 }));
  const fig = figBox(); fig.append(mk(600, 222, 'Penetration of alpha, beta, gamma and neutron radiation', k));
  return card('Alpha, beta, gamma and neutrons', 'what stops each one', fig,
    table(['Radiation', 'What it is', 'Stopped by', 'Main hazard'], [['Alpha (α)', 'helium nucleus, slow and heavy', 'paper or the outer skin', 'inside the body: breathed in or swallowed'], ['Beta (β)', 'fast electron', 'a few mm of aluminium or plastic (then low-Z first to limit X-rays)', 'skin and eyes; inside the body'], ['Gamma (γ) and X-rays', 'high-energy photons', 'never fully: reduced by lead, tungsten, steel, concrete', 'whole body from outside'], ['Neutron (n)', 'uncharged particle from reactors and some sources', 'water, polyethylene, concrete (hydrogen slows them)', 'whole body; makes materials radioactive']]),
    note('Gamma rays and X-rays are the same kind of radiation as light, just much more energetic: X-rays come from electrons hitting a target in an X-ray tube, gamma rays from the nucleus of a radioactive atom.'));
}
function isoTableCard() { return card('Common gamma sources', 'half-life, energy, dose-rate constant and half-value layers', table(['Isotope', 'Half-life', 'Gamma energy', 'mSv/h per GBq at 1 m', 'HVL lead', 'HVL steel', 'HVL concrete', 'Used for'], Object.values(ISO).map(s => [s.name, fDays(s.half), s.e, s.g, `${s.hvl.lead} mm`, `${s.hvl.steel} mm`, `${s.hvl.concrete} mm`, s.use])), note('Approximate broad-beam values for planning; tenth-value layer TVL ≈ 3.3 × HVL. Use the source certificate and measured dose rates.')); }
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
function budgetSvg(st, L, pr) {
  const steps = [['Transmitter', st.tx, 1], ['Tx antenna', st.gt], ['Cable', -st.loss / 2], ['Path loss', -L], ['Rx antenna', st.gr], ['Cable', -st.loss / 2], ['Received', pr, 1]];
  let run = 0; const vals = steps.map(([n, v, abs]) => { const from = abs ? null : run; run = abs ? v : run + v; return [n, v, abs, from, run]; });
  const all = vals.flatMap(v => [v[4], v[3] ?? v[4]]).concat([st.sens, 0]), vmax = Math.max(...all) + 6, vmin = Math.min(...all) - 8, Y = v => 42 + (vmax - v) / (vmax - vmin) * 150;
  const k = [title(16, 18, 'Link budget: where the signal goes (dBm)')], x0 = 70, cw = 70;
  for (let v = Math.ceil(vmin / 20) * 20; v <= vmax; v += 20) k.push(ln(x0 - 6, Y(v), 580, Y(v), { c: '#2a2e35' }), T(x0 - 10, Y(v) + 4, `${v}`, { a: 'end', s: 10 }));
  k.push(ln(x0 - 6, Y(st.sens), 580, Y(st.sens), { c: AMBER, d: '5 4', w: 1.3 }), T(x0 + 2, Y(st.sens) - 5, `receiver sensitivity ${st.sens} dBm`, { a: 'start', s: 10, c: AMBER }));
  vals.forEach(([n, v, abs, from, to], i) => {
    const x = x0 + 8 + i * cw, y1 = abs ? 0 : Y(Math.max(from, to)), y2 = abs ? 0 : Y(Math.min(from, to)), top = Math.min(y1, y2), hh = Math.max(2, Math.abs(y2 - y1));
    const col = abs ? (i === 0 ? '#ffe28a' : (pr - st.sens >= st.margin ? GREEN : pr >= st.sens ? AMBER : RED)) : v >= 0 ? GREEN : RED;
    k.push(sv('rect', { x, y: abs ? Y(Math.max(to, 0)) : top, width: cw - 18, height: abs ? Math.max(2, Y(Math.min(to, 0)) - Y(Math.max(to, 0))) : hh, rx: 3, fill: col, 'fill-opacity': abs ? 0.75 : 0.55 }));
    if (i < vals.length - 1) k.push(ln(x + cw - 18, Y(to), x + cw, Y(to), { c: '#7d8a9c', d: '2 2' }));
    const lab = abs ? `${fmt(to, 0)}` : `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0)}`, ly = abs ? (to >= 0 ? Y(to) - 5 : Y(to) + 13) : top - 5;
    k.push(T(x + (cw - 18) / 2, ly, lab, { c: INK, s: 10.5, w: 600 }), T(x + (cw - 18) / 2, 210, n, { s: 10 }));
  });
  const xr = x0 + 8 + 6 * cw + cw - 10; if (pr > st.sens) k.push(dimL(xr, Y(pr), xr, Y(st.sens), `${fmt(pr - st.sens, 0)} dB`, { lx: xr + 4, ly: (Y(pr) + Y(st.sens)) / 2 + 4, a: 'start', s: 10 }));
  k.push(ii(x0 + 8 + 3 * cw + cw - 10, Y(vals[3][3]) + 14, 'linkbudget'));
  return mk(600, 222, 'Link budget waterfall', k);
}
function linkCard() {
  const st = state('rad.link', Object.assign({ preset: 'elrs24', d: 2, h1: 1.5, h2: 50, margin: 10 }, LINKS.elrs24));
  const I = { f: num(st.f, { min: 1 }), tx: num(st.tx), gt: num(st.gt), gr: num(st.gr), loss: num(st.loss, { min: 0 }), sens: num(st.sens), d: num(st.d, { min: 0.001 }), h1: num(st.h1, { min: 0 }), h2: num(st.h2, { min: 0 }), margin: num(st.margin, { min: 0 }) };
  const out = el('div'), fig = figBox(), ch = chartBox(), wf = figBox();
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
    k.push(...MO.dots(`M${x0} ${a1} L${x1} ${a2}`, { n: 3, dur: 2.4, r: 2.4, c: '#fff6d8', op: 0.9 }));
    k.push(T(x0, Math.min(a1, gy) - 10, `${st.h1} m`, { c: INK }), T(x1, a2 - 10, `${st.h2} m`, { c: INK }), T(xm, gy + 46, `${st.d} km · ${st.f} MHz · margin ${fmt(m, 0)} dB`, { c: m < 0 ? RED : m < st.margin ? AMBER : GREEN, w: 600 }));
    k.push(dimL(xm + 4, ym, xm + 4, ym - rpx, `r₁ ${fmt(r1, 1)} m`, { lx: xm + 10, ly: ym - rpx / 2 }), T(xm, bulgeY(xm) + 16, `Earth bulge ${fmt(bulgeM, 1)} m`, { s: 10, c: INK }));
    k.push(ii(x0 + 16, a1 - 4, 'antenna'), ii(x0 + (x1 - x0) * 0.3, a1 + (a2 - a1) * 0.3 - 0.917 * rpx - 12, 'fresnel'), ii(xm + 78, bulgeY(xm) + 12, 'earthbulge'), ii(x1 - 16, a2 - 4, 'rxsens'));
    fig.replaceChildren(mk(600, 256, 'Radio link line of sight and Fresnel zone', k));
    wf.replaceChildren(budgetSvg(st, L, pr));
    const ds = Array.from({ length: 50 }, (_, i) => 0.05 * (Math.max(dmax * 3, st.d * 2) / 0.05) ** (i / 49));
    lineChart(ch.svg, [{ label: 'Received', pts: ds.map(d => [d, eirp - fspl(d, st.f) + st.gr - st.loss / 2]) }], { xlab: 'Distance (km, log scale)', ylab: 'Received (dBm)', unit: 'dBm', logx: true, xticks: [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100], H: 200, hlines: [{ y: st.sens, label: 'sensitivity' }, { y: st.sens + st.margin, label: 'with margin', color: AMBER }], points: [{ x: st.d, y: pr, label: 'you' }] });
  }
  bind('rad.link', st, I, render); render();
  return card('Radio link budget', 'range, margin, Fresnel zone and horizon', presetRow('rad.link', st, I, LINKS, render),
    controls(field('Frequency (MHz)', I.f), field('Transmit power (dBm)', I.tx, '20 dBm = 100 mW'), field('Transmit antenna (dBi)', I.gt), field('Receive antenna (dBi)', I.gr), field('Cable and connector loss (dB)', I.loss, 'both ends'), field('Receiver sensitivity (dBm)', I.sens, 'data sheet, at your data rate'),
      field('Distance (km)', I.d), field('Antenna height, ground (m)', I.h1), field('Antenna height, craft (m)', I.h2), field('Margin wanted (dB)', I.margin, '10–20 for reliable links')),
    fig, out, wf, h4('Received power against distance'), ch.node,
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
    // energy leaves broadside (sideways), none off the ends
    for (const sgn of [-1, 1]) for (const dy of [-16, 0, 16]) k.push(...MO.dots(`M${dx + sgn * 8} ${110 + dy * 0.3} L${dx + sgn * 88} ${110 + dy}`, { n: 2, dur: 1.6, r: 2, c: '#d7c8ff', op: 0.9, fade: '1;1;0', off: Math.abs(dy) * 0.03 }));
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
$('#view-gamma').replaceChildren(grid(col(shieldCard(), doseCard()), col(penetrationCard(), decayCard(), isoTableCard())));
$('#view-uv').replaceChildren(grid(col(uvCureCard()), col(uvSafetyCard(), germCard(), uvTableCard())));
$('#view-radio').replaceChildren(grid(col(linkCard()), col(dbmCard(), antennaCard(), rbandsCard())));
window.CMS.radiation = { planck, wien, fspl, kRGB, doseRate, refCards: () => [] };
})();
