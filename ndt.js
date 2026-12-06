/* Mechanical › Quality & testing › NDT: ultrasonic thickness and flaw checks (pulse-echo and through-transmission, with an
   A-scan), flash thermography (when and whether a delamination shows), eddy-current depth of penetration, and which method
   finds which defect in metals, composites and bonded joints. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);

U.infoDefs({
  utprobe: { t: 'Ultrasonic probe', d: 'A piezoelectric crystal that sends a short pulse of sound (1–15 MHz) into the part through a couplant (gel, water) and listens for echoes.', use: 'Pulse-echo uses one probe for both. Through-transmission uses one each side and only sees how much sound gets through.', chk: 'No couplant, no signal: air reflects nearly all the sound.' },
  utnear: { t: 'Near field', d: 'The zone in front of the probe, N = D² ÷ 4λ, where the beam interferes with itself and echo heights rise and fall.', use: 'Sizing defects by echo height only works beyond the near field. A delay line or water path moves it out of the part.' },
  utflaw: { t: 'Defect echo', d: 'Sound reflected by a crack, delamination, void or inclusion before it reaches the back wall.', use: 'Its time gives the depth; its height grows with the size of the reflector (up to the beam size). A delamination also shadows the back-wall echo.' },
  utback: { t: 'Back-wall echo', d: 'The reflection from the far surface. Its time gives the thickness: d = v·t ÷ 2.', use: 'Loss of the back-wall echo with no defect echo means sound is being scattered or absorbed: porosity, a disbond at an angle, or too high a frequency.' },
  utascan: { t: 'A-scan', d: 'Echo amplitude against time for one probe position.', use: 'Read left to right: the initial pulse, any defect echoes, then the back wall and its repeats. Set the gate on the region of interest.' },
  thflash: { t: 'Flash lamp', d: 'A few milliseconds of intense light heats the surface evenly.', use: 'The heat soaks into the part; where a delamination or disbond stops it, the surface above stays warmer for a while.' },
  thdelam: { t: 'Delamination or disbond', d: 'An air gap parallel to the surface: it blocks heat almost completely.', use: 'It shows as a warm spot after a time about z² ÷ α. The deeper it is, the later and fainter it appears.' },
  thcam: { t: 'Infrared camera', d: 'Records the surface temperature many times a second after the flash.', use: 'Frame rate must be fast enough to catch shallow defects in metals (milliseconds); composites are slow (seconds).' },
  eccoil: { t: 'Eddy-current coil', d: 'An AC coil whose field induces circulating currents in a conducting part.', use: 'Cracks, thinning or a change of alloy or temper disturb the currents and change the coil impedance.' },
  ecdepth: { t: 'Standard depth of penetration δ', d: 'The depth where the eddy current falls to 37% (1/e) of its surface value: δ = 1 ÷ √(π f μ σ).', use: 'Sensitivity is good to about δ and useful to about 3δ. Lower the frequency to reach a second layer or hidden corrosion.' },
  ecflaw: { t: 'Hidden flaw', d: 'A crack or corrosion below the surface or in a second layer.', use: 'The signal from it falls as e^(−z/δ) and lags in phase by z/δ radians, which is how depth is judged on the impedance plane.' },
});

// ---------- ultrasonic ----------
// longitudinal velocity (m/s), attenuation at 5 MHz (dB/mm), frequency exponent (scattering in metals rises faster)
const UTM = {
  steel: ['Carbon steel', 5920, 0.02, 2], ss: ['Stainless steel (austenitic)', 5740, 0.06, 2], al: ['Aluminium alloy', 6320, 0.01, 2], ti: ['Titanium alloy', 6070, 0.03, 2],
  cfrp: ['Carbon fibre laminate (through thickness)', 2950, 0.6, 1], gfrp: ['Glass fibre laminate', 2800, 1.0, 1], epoxy: ['Epoxy adhesive / resin', 2600, 0.6, 1], pmma: ['Acrylic (PMMA)', 2730, 0.5, 1], pa: ['Nylon', 2600, 1.0, 1],
};
const UTPRE = {
  pe: { name: 'Pulse-echo thickness and flaw check', mode: 'pe', mat: 'steel', d: 20, f: 5, D: 10, z: 12 },
  tt: { name: 'Through-transmission (probe each side)', mode: 'tt', mat: 'cfrp', d: 6, f: 2.25, D: 12.7, z: 3 },
};
function utCalc(s) {
  const [name, v, a5, m] = UTM[s.mat] || UTM.steel, lam = v / (s.f * 1000), N = s.D ** 2 / (4 * lam), alpha = a5 * (s.f / 5) ** m;
  const path = s.mode === 'pe' ? 2 * s.d : s.d, loss = alpha * path, t = path / v * 1000, tz = s.z > 0 && s.z < s.d ? 2 * s.z / v * 1000 : null;
  const fmax = 5 * (40 / (a5 * path)) ** (1 / m); // frequency where the path loss reaches 40 dB
  return { name, v, lam, N, alpha, loss, t, tz, small: lam / 2, fmax, path };
}
function utSvg(s, c) {
  const k = [title(16, 18, s.mode === 'pe' ? 'Pulse-echo: one probe sends and listens' : 'Through-transmission: probe each side')];
  const x0 = 40, x1 = 300, y0 = 70, th = 90, sc = th / s.d, px = 150, zf = s.z > 0 && s.z < s.d ? y0 + s.z * sc : null;
  k.push(rect(x0, y0, x1 - x0, th, C.PANEL, { s: C.STEEL }), T(x1 - 6, y0 + 14, c.name.split(' (')[0], { a: 'end', s: 10 }));
  if (zf) k.push(rect(px - 24, zf - 2, 48, 4, '#11151b', { s: C.RED }));
  // probe(s)
  const probe = (y, up) => [rect(px - 16, up ? y - 26 : y, 32, 26, '#56657c', { s: C.STEEL, rx: 3 }), rect(px - 12, up ? y - 4 : y, 24, 4, C.AMBER)];
  k.push(...probe(y0, true)); if (s.mode === 'tt') k.push(...probe(y0 + th, false));
  // the pulse: down and back for pulse-echo, straight through for through-transmission
  const down = `M${px - 6} ${y0 + 2} L${px - 6} ${(zf || y0 + th) - 2}`, back = `M${px + 6} ${(zf || y0 + th) - 2} L${px + 6} ${y0 + 2}`;
  if (s.mode === 'pe') { k.push(...MO.dots(down + ' ' + back.replace('M', 'L'), { n: 3, dur: 2.4, r: 2.6, c: '#9fd3ff' })); if (zf) k.push(...MO.dots(`M${px + 14} ${y0 + 2} L${px + 14} ${y0 + th - 2} L${px + 20} ${y0 + 2}`, { n: 2, dur: 2.4, r: 2, c: '#9fd3ff', op: 0.35 })); }
  else k.push(...MO.dots(`M${px} ${y0 + 2} L${px} ${y0 + th - 2}`, { n: 4, dur: 1.6, r: 2.6, c: '#9fd3ff', op: zf ? 0.35 : 0.9 }));
  k.push(...dimL(x0 - 14, y0, x0 - 14, y0 + th), T(x0 - 18, y0 + th / 2 + 4, `${s.d}`, { a: 'end', s: 10.5, c: C.INK }));
  if (zf) k.push(T(px + 30, zf + 4, `defect at ${s.z} mm`, { a: 'start', s: 10, c: C.RED }));
  const nf = Math.min(th, c.N * sc); if (c.N > 0.5) k.push(ln(px - 22, y0 + nf, px + 22, y0 + nf, { c: C.TEAL, d: '3 3' }), T(px + 26, y0 + nf + (c.N > s.d ? -4 : 4), c.N > s.d ? `near field ${fmt(c.N, 0)} mm (past the part)` : `near field ${fmt(c.N, 1)} mm`, { a: 'start', s: 9.5, c: C.TEAL }));
  // A-scan
  const ax = 330, aw = 250, ay = 46, ah = 120, tmax = (s.mode === 'pe' ? 2.2 : 1.3) * c.t, X = t => ax + t / tmax * aw, base = ay + ah;
  k.push(rect(ax, ay, aw, ah, '#1d232c', { s: '#39424f' }), T(ax + aw / 2, base + 14, 'time (µs)', { s: 9.5 }), T(ax, base + 14, '0', { s: 9.5 }), T(ax + aw, base + 14, fmt(tmax, tmax < 10 ? 1 : 0), { s: 9.5, a: 'end' }));
  const H = dB => Math.max(2, (ah - 16) * 10 ** (-Math.max(0, dB) / 40)), spike = (t, h, c2) => path(`M${X(t) - 5} ${base} L${X(t) - 2} ${base - h} L${X(t) + 1} ${base - h * 0.2} L${X(t) + 3} ${base - h * 0.7} L${X(t) + 6} ${base}`, { c: c2, w: 1.6 });
  const shadow = zf ? 14 : 0, bw = [];
  if (s.mode === 'pe') {
    k.push(spike(0.02 * tmax, ah - 16, C.DIM));
    if (zf) k.push(spike(c.tz, H(c.alpha * 2 * s.z + 4), C.RED), T(X(c.tz), base - H(c.alpha * 2 * s.z + 4) - 6, 'defect', { s: 9.5, c: C.RED }));
    for (const n of [1, 2]) if (n * c.t < tmax) bw.push(spike(n * c.t, H(n * c.loss + shadow + (n - 1) * 6), C.BLUE));
    k.push(...bw, T(X(c.t), base - H(c.loss + shadow) - 6, 'back wall', { s: 9.5, c: C.BLUE }));
  } else {
    k.push(spike(c.t, H(c.loss + (zf ? 20 : 0)), C.BLUE), T(X(c.t), base - H(c.loss + (zf ? 20 : 0)) - 6, zf ? 'through signal (dropped)' : 'through signal', { s: 9.5, c: C.BLUE }));
  }
  k.push(MO.pulse(ln(X(s.mode === 'pe' ? c.t : c.t) - 10, ay + 6, X(c.t) + 10, ay + 6, { c: C.AMBER, w: 2 }), 1.4), T(X(c.t) + 12, ay + 10, 'gate', { a: 'start', s: 9.5, c: C.AMBER }));
  k.push(T(ax, ay - 8, 'A-scan', { a: 'start', s: 11, c: C.INK, w: 600 }));
  k.push(ii(px + 22, y0 - 22, 'utprobe'), ii(px - 36, y0 + nf - 8, 'utnear'), ii(ax + aw - 12, ay + 14, 'utascan'), ii(s.mode === 'pe' ? X(c.t) + 14 : X(c.t) - 34, base - (s.mode === 'pe' ? 30 : 18), 'utback'));
  if (zf) k.push(ii(px - 40, zf, 'utflaw'));
  return mk(600, 200, 'Ultrasonic test and A-scan', k);
}
function utCard() {
  const st = state('mech.ndtut', Object.assign({ preset: 'pe' }, UTPRE.pe));
  const I = { mode: sel(st.mode, [['pe', 'Pulse-echo (one probe)'], ['tt', 'Through-transmission (two probes)']]), mat: sel(st.mat, Object.entries(UTM).map(([k, m]) => [k, m[0]])),
    d: num(st.d, { min: 0.1 }), f: num(st.f, { min: 0.1, step: 0.25 }), D: num(st.D, { min: 1 }), z: num(st.z, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = utCalc(st);
    ctl.replaceChildren(controls(field('Method', I.mode), field('Material', I.mat), field('Thickness (mm)', I.d), field('Frequency (MHz)', I.f, '1–2.25 composites, 5–10 metals'), field('Probe diameter (mm)', I.D), field('Defect depth (mm)', I.z, '0 for none')));
    out.replaceChildren(tiles(tile(st.mode === 'pe' ? 'Back-wall echo at' : 'Signal arrives at', fmt(c.t, 2), 'µs', `${st.mode === 'pe' ? 'there and back' : 'one way'} at ${fmt(c.v, 0)} m/s`),
      tile('Wavelength', fmt(c.lam, 2), 'mm', `smallest defect ≈ λ/2 = ${fmt(c.small, 2)} mm`), tile('Near field', fmt(c.N, 1), 'mm', 'D² ÷ 4λ'),
      tile('Sound lost on the way', fmt(c.loss, 1), 'dB', `${fmt(c.alpha, 3)} dB/mm × ${fmt(c.path, 1)} mm`),
      st.mode === 'pe' && c.tz ? tile('Defect echo at', fmt(c.tz, 2), 'µs', `depth = v·t ÷ 2 = ${fmt(st.z, 1)} mm`) : null),
      c.loss > 40 ? verdict(`Over 40 dB lost: the signal is near the noise. Use a lower frequency (below about ${fmt(c.fmax, 1)} MHz) or ${st.mode === 'pe' ? 'through-transmission' : 'test from both sides'}.`, 'bad') : null,
      st.mode === 'pe' && c.N > st.d ? verdict('The whole part is in the near field: echo heights are unreliable for sizing. Use a smaller or lower-frequency probe, or a delay line.', 'warn') : null,
      st.mode === 'tt' ? note('Through-transmission shows that something blocks the sound, not how deep it is. It suits sandwich panels and thick, lossy composites; map the drop in signal (C-scan) to outline the defect.') : null);
    fig.replaceChildren(utSvg(st, c));
    const fs = Array.from({ length: 60 }, (_, i) => 0.5 + i * 14.5 / 59), [, , a5, m] = UTM[st.mat] || UTM.steel;
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Sound lost on the path', pts: fs.map(f => [f, a5 * (f / 5) ** m * c.path]) }], { xlab: 'Frequency (MHz)', ylab: 'Loss on the path (dB)', unit: 'dB', ylo: 0, yhi: Math.max(60, c.loss * 1.2), H: 180,
      hlines: [{ y: 40, label: 'near the noise', color: C.RED }], points: [{ x: st.f, y: c.loss, label: `you: λ/2 = ${fmt(c.small, 2)} mm` }] }) || '');
  }
  bind('mech.ndtut', st, I, render); render();
  return card('Ultrasonic testing', 'thickness, defect depth and how small a defect shows', presetRow('mech.ndtut', st, I, UTPRE, render, 'Method (changes the sound path)'), ctl, fig, out, ch.node, leg,
    note('Velocities are typical longitudinal values; calibrate on a step wedge of the same material (composites vary with fibre content and lay-up). Higher frequency finds smaller defects but loses more sound, much faster in coarse-grained metals and in composites. Defects are found most reliably when they lie square to the beam.'));
}

// ---------- flash thermography ----------
// through-thickness and in-plane diffusivity (m²/s)
const THM = { cfrp: ['Carbon fibre laminate', 0.42e-6, 3e-6], gfrp: ['Glass fibre laminate', 0.2e-6, 0.35e-6], al: ['Aluminium alloy', 70e-6, 70e-6], steel: ['Carbon steel', 12e-6, 12e-6], ss: ['Stainless steel', 4e-6, 4e-6], ti: ['Titanium alloy', 2.9e-6, 2.9e-6] };
// surface temperature of a plate of thickness L (insulated back) after an instant flash, relative to a semi-infinite body
const plate = (L, a, t) => { let s = 1; for (let n = 1; n < 60; n++) { const e = Math.exp(-n * n * L * L / (a * t)); s += 2 * e; if (e < 1e-12) break; } return s; };
function thCalc(s) {
  const [name, a, ai] = THM[s.mat] || THM.cfrp, z = s.z / 1000, L = s.L / 1000, ts = z * z / a, R = s.Dd / 2000;
  // 1-D contrast (plate of depth z against the full thickness), faded by heat flowing in from round the edge of the defect
  const C = t => (plate(z, a, t) / plate(L, a, t) - 1) * Math.exp(-ai * t / (R * R)), grid = Array.from({ length: 120 }, (_, i) => ts * 10 ** (-2 + i * 4 / 119));
  let tp = grid[0], cp = 0; for (const t of grid) { const v = C(t); if (v > cp) { cp = v; tp = t; } }
  const tv = grid.find(t => C(t) > Math.max(0.02, cp * 0.1)) ?? tp;
  return { name, a, ai, ts, tp, cp, tv, C, grid, ratio: s.Dd / s.z, fps: 10 / ts };
}
function thSvg(s, c) {
  const k = [title(16, 18, 'Flash thermography: the heat pulse soaks in')];
  const x0 = 40, x1 = 360, y0 = 96, th = 76, sc = th / s.L, zd = y0 + Math.min(s.z, s.L * 0.95) * sc, half = Math.min(80, s.Dd / s.L * th / 2), cx = 200;
  k.push(rect(x0, y0, x1 - x0, th, C.PANEL, { s: C.STEEL }), rect(cx - half, zd - 1.5, 2 * half, 3, '#11151b', { s: C.RED }));
  // lamp and camera
  k.push(rect(90, 34, 60, 16, '#56657c', { s: C.STEEL, rx: 3 }), T(120, 30, 'flash', { s: 10 }), rect(250, 30, 34, 22, '#56657c', { s: C.STEEL, rx: 3 }), rect(260, 52, 14, 8, '#3a4556', { s: C.STEEL }), T(267, 26, 'IR camera', { s: 10 }));
  k.push(MO.pulse(path(`M100 52 L${x0 + 30} ${y0 - 2} M140 52 L${x1 - 80} ${y0 - 2}`, { c: C.AMBER, w: 1.2, d: '3 4' }), 1.2));
  // heat soaking down, stopped above the defect
  k.push(...MO.waves(x0 + 20, y0 + 6, cx - half - 20, y0 + 6, 4, 90, { len: th - 16, c: '#ff8a5c', op: 0.6 }), ...MO.waves(cx + half + 20, y0 + 6, x1 - 20, y0 + 6, 4, 90, { len: th - 16, c: '#ff8a5c', op: 0.6 }));
  k.push(...MO.waves(cx - half * 0.6, y0 + 6, cx + half * 0.6, y0 + 6, 2, 90, { len: Math.max(6, zd - y0 - 12), c: '#ff8a5c', op: 0.6 }));
  k.push(MO.pulse(rect(cx - half, y0 - 4, 2 * half, 4, '#ff6b3d', { op: 0.9 }), 2.4), T(cx, y0 + th + 16, `warm spot clearest about ${tfmt(c.tp)} after the flash`, { s: 10.5, c: C.INK }));
  k.push(...dimL(x1 + 14, y0, x1 + 14, zd), T(x1 + 20, (y0 + zd) / 2 + 4, `z ${s.z} mm`, { a: 'start', s: 10, c: C.INK }), T(x1 + 20, y0 + th - 4, `${s.L} mm thick`, { a: 'start', s: 10 }));
  k.push(...results(460, 50, [['peak contrast', `${fmt(c.cp * 100, c.cp < 0.1 ? 1 : 0)}%`, c.cp >= 0.05 ? C.GREEN : c.cp >= 0.02 ? C.AMBER : C.RED], ['clearest at', tfmt(c.tp)], ['diameter ÷ depth', fmt(c.ratio, 1), c.ratio >= 2 ? C.GREEN : C.RED]]));
  k.push(ii(76, 40, 'thflash'), ii(cx + half + 10, zd - 14, 'thdelam'), ii(294, 36, 'thcam'));
  return mk(600, 200, 'Flash thermography', k);
}
const tfmt = t => t < 1e-3 ? `${fmt(t * 1e6, 0)} µs` : t < 1 ? `${fmt(t * 1000, t < 0.01 ? 1 : 0)} ms` : t < 120 ? `${fmt(t, t < 10 ? 1 : 0)} s` : `${fmt(t / 60, 1)} min`;
function thCard() {
  const st = state('mech.ndtth', { mat: 'cfrp', z: 1, L: 4, Dd: 10 });
  const I = { mat: sel(st.mat, Object.entries(THM).map(([k, m]) => [k, m[0]])), z: num(st.z, { min: 0.05, step: 0.1 }), L: num(st.L, { min: 0.1, step: 0.5 }), Dd: num(st.Dd, { min: 0.5 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    ctl.replaceChildren(controls(field('Material', I.mat), field('Defect depth z (mm)', I.z), field('Part thickness (mm)', I.L), field('Defect diameter (mm)', I.Dd)));
    if (st.z >= st.L) { out.replaceChildren(verdict('The defect must be shallower than the part is thick.', 'warn')); fig.replaceChildren(); return; }
    const c = thCalc(st);
    out.replaceChildren(tiles(tile('Clearest at', tfmt(c.tp), '', `first visible about ${tfmt(c.tv)}; z² ÷ α = ${tfmt(c.ts)}`), tile('Peak contrast', fmt(c.cp * 100, 1), '%', 'warmer than the sound area'),
      tile('Camera frame rate', fmt(Math.max(1, c.fps), 0), 'Hz', 'at least, for 10 frames before it shows'), tile('Diffusivity', fmt(c.a * 1e6, 2), 'mm²/s', c.name)),
      c.cp < 0.02 || c.ratio < 2 ? verdict(`Diameter ÷ depth is ${fmt(c.ratio, 1)} and the peak contrast ${fmt(c.cp * 100, 1)}%: heat flows round a defect this small and it barely shows (the usual limit is a ratio of about 2). Use ultrasound for small, deep defects.`, 'bad') : null,
      c.fps > 400 ? verdict('Metals conduct so fast that shallow defects appear in milliseconds: a high-speed camera and a short flash are needed.', 'warn') : null);
    fig.replaceChildren(thSvg(st, c));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Contrast over the defect', pts: c.grid.map(t => [t, c.C(t) * 100]) }], { logx: true, xlab: 'Time after the flash (s, log scale)', ylab: 'Contrast (%)', unit: '%', ylo: 0, H: 170,
      xfmt: t => t < 1 ? fmt(t, Math.min(4, Math.ceil(-Math.log10(t) - 1e-9))) : fmt(t, 0), marks: [{ x: c.ts, label: 'z² ÷ α' }], points: [{ x: c.tp, y: c.cp * 100, label: 'peak' }] }) || '');
  }
  bind('mech.ndtth', st, I, render); render();
  return card('Flash thermography', 'when, and whether, a delamination or disbond shows', ctl, fig, out, ch.node, leg,
    note('Approximate model: the surface above an air gap at depth z cools like a plate of thickness z, the sound area like the full thickness, and the contrast fades as heat flows in from round the edge of the defect (in-plane diffusivity over the radius squared). Rule of thumb: the diameter must be at least twice the depth. Through-thickness diffusivity of composites is typical; it varies with fibre content.'));
}

// ---------- eddy current ----------
const ECM = { al2024: ['Aluminium 2024-T3', 30, 1], al6061: ['Aluminium 6061-T6', 43, 1], al7075: ['Aluminium 7075-T6', 33, 1], cu: ['Copper', 100, 1], ss: ['Stainless steel 304', 2.5, 1], ti: ['Titanium Ti-6Al-4V', 1, 1], steel: ['Carbon steel (magnetic)', 10, 100] };
function ecCalc(s) {
  const [name, iacs, mu] = ECM[s.mat] || ECM.al2024, sig = iacs / 100 * 58e6, m = 4e-7 * Math.PI * mu, w = s.f * 1000;
  const d = 1 / Math.sqrt(Math.PI * w * m * sig) * 1000, fz = s.z > 0 ? 1 / (Math.PI * m * sig * (s.z / 1000) ** 2) / 1000 : null;
  return { name, iacs, mu, sig, d, eff: 3 * d, rel: Math.exp(-s.z / d), phase: s.z / d * 180 / Math.PI, fz };
}
function ecSvg(s, c) {
  const k = [title(16, 18, 'Eddy currents fade with depth')];
  const x0 = 40, x1 = 380, y0 = 92, th = 92, depth = Math.max(s.t, s.z * 1.3, 0.5), sc = th / depth, cx = 170;
  // shading: current density e^(−z/δ) in bands
  for (let i = 0; i < 12; i++) { const z0 = i * depth / 12, op = Math.exp(-(z0 + depth / 24) / c.d); k.push(rect(x0, y0 + z0 * sc, x1 - x0, th / 12 + 0.5, C.BLUE, { op: 0.08 + 0.6 * op })); }
  k.push(rect(x0, y0, x1 - x0, th, 'none', { s: C.STEEL }));
  const dd = Math.min(th, c.d * sc); k.push(ln(x0, y0 + dd, x1, y0 + dd, { c: C.TEAL, d: '4 3' }), T(x1 - 4, y0 + dd - 4, `δ ${fmt(c.d, 2)} mm`, { a: 'end', s: 10, c: C.TEAL }));
  if (3 * c.d * sc < th) k.push(ln(x0, y0 + 3 * dd, x1, y0 + 3 * dd, { c: C.TEAL, d: '2 4' }), T(x1 - 4, y0 + 3 * dd - 4, '3δ', { a: 'end', s: 10, c: C.TEAL }));
  // coil and current loops (ellipses that pulse with the AC)
  k.push(rect(cx - 30, y0 - 46, 60, 30, '#56657c', { s: C.STEEL, rx: 4 }), T(cx, y0 - 52, `${s.f} kHz coil`, { s: 10 }));
  for (let i = 0; i < 4; i++) k.push(sv('ellipse', { cx, cy: y0 - 31, rx: 22 - i * 2, ry: 4, fill: 'none', stroke: C.AMBER, 'stroke-width': 1 }));
  [0.2, 0.9, 1.8].forEach((f, i) => { const y = y0 + Math.min(th - 4, f * c.d * sc); k.push(MO.pulse(sv('ellipse', { cx, cy: y, rx: 60 - i * 6, ry: 5, fill: 'none', stroke: '#ffd479', 'stroke-width': 2 * Math.exp(-f), opacity: Math.exp(-f * 0.7) }), 1 + i * 0.15)); });
  if (s.z > 0 && s.z <= depth) { const y = y0 + s.z * sc; k.push(path(`M${cx + 70} ${y} l12 -6 l10 8 l14 -5`, { c: C.RED, w: 2.2 }), T(cx + 112, y + 4, `flaw at ${s.z} mm: ${fmt(c.rel * 100, 0)}% signal`, { a: 'start', s: 10, c: C.RED })); }
  k.push(T(x0 + 4, y0 + th + 14, `${s.t} mm wall`, { a: 'start', s: 10 }));
  k.push(...results(460, 50, [['δ', `${fmt(c.d, 2)} mm`], ['useful to 3δ', `${fmt(c.eff, 1)} mm`], ['conductivity', `${c.iacs}% IACS`]]));
  k.push(ii(cx + 40, y0 - 36, 'eccoil'), ii(x0 + 14, y0 + dd - 12, 'ecdepth'));
  if (s.z > 0 && s.z <= depth) k.push(ii(cx + 96, y0 + s.z * sc - 18, 'ecflaw'));
  return mk(600, 210, 'Eddy-current depth of penetration', k);
}
function ecCard() {
  const st = state('mech.ndtec', { mat: 'al2024', f: 10, t: 3, z: 1.6 });
  const I = { mat: sel(st.mat, Object.entries(ECM).map(([k, m]) => [k, m[0]])), f: num(st.f, { min: 0.05 }), t: num(st.t, { min: 0.1 }), z: num(st.z, { min: 0, step: 0.1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = ecCalc(st);
    ctl.replaceChildren(controls(field('Material', I.mat), field('Frequency (kHz)', I.f, 'surface cracks 100 kHz–2 MHz, second layer 0.5–10 kHz'), field('Wall or stack thickness (mm)', I.t), field('Flaw depth below the surface (mm)', I.z, '0 for a surface crack')));
    out.replaceChildren(tiles(tile('Depth of penetration δ', fmt(c.d, 3), 'mm', '37% of the surface current'), tile('Useful depth', fmt(c.eff, 2), 'mm', '3δ, about 5% left'),
      st.z > 0 ? tile('Signal from the flaw', fmt(c.rel * 100, 0), '%', `phase lag ${fmt(c.phase, 0)}°`) : null, st.z > 0 ? tile('Frequency for δ = flaw depth', fmt(c.fz, c.fz < 10 ? 2 : 0), 'kHz', 'lower than this to see deeper') : null),
      st.z > 2 * c.d ? verdict(`The flaw is ${fmt(st.z / c.d, 1)}δ down: its signal is weak. Drop the frequency towards ${fmt(c.fz, c.fz < 10 ? 2 : 0)} kHz.`, 'warn') : null,
      c.mu > 1 ? note('Magnetic steel: permeability varies with stress and heat treatment and keeps δ tiny, so eddy currents only test the surface. Use a saturation probe or MPI for steel.') : null,
      c.d > st.t ? note('δ is more than the wall: the reading also depends on the thickness, which is how eddy currents gauge thin sheet and find thinning.') : null);
    fig.replaceChildren(ecSvg(st, c));
    const zs = Array.from({ length: 50 }, (_, i) => i * Math.max(st.t, 3 * c.d) / 49);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Eddy current density', pts: zs.map(z => [z, Math.exp(-z / c.d) * 100]) }], { xlab: 'Depth below the coil (mm)', ylab: 'Current (% of surface)', unit: '%', ylo: 0, yhi: 100, H: 170,
      marks: [{ x: c.d, label: 'δ' }], points: st.z > 0 ? [{ x: st.z, y: c.rel * 100, label: 'flaw' }] : [] }) || '');
  }
  bind('mech.ndtec', st, I, render); render();
  return card('Eddy current: how deep it sees', 'depth of penetration and frequency choice', ctl, fig, out, ch.node, leg,
    note('δ = 1 ÷ √(π f μ₀ μr σ), conductivity from % IACS (100% = 58 MS/m). Conductivity changes with alloy and temper, which eddy currents also measure (heat damage, wrong temper). Carbon fibre conducts a little along the fibres; eddy currents can find fibre damage but not delaminations.'));
}

// ---------- reference ----------
function refCard() {
  const Y = '✓', P = '~', N = '–';
  return card('NDT reference', 'which method finds what',
    h4('Methods against defects (✓ good, ~ sometimes, – no)'),
    table(['Method', 'Delam / disbond', 'Porosity', 'Surface crack', 'Inside crack', 'Inclusion / FOD', 'Kissing bond', 'Materials'], [
      ['Visual (with light, magnifier)', N, N, P, N, N, N, 'all'], ['Tap test (coin or hammer)', P, N, N, N, N, N, 'thin composite skins, bonds'],
      ['Ultrasound, pulse-echo', Y, Y, P, Y, Y, P, 'metals, composites'], ['Ultrasound, through-transmission', Y, Y, N, P, P, N, 'composites, sandwich'],
      ['Flash thermography', Y, P, N, N, P, N, 'thin composites, bonds'], ['Shearography', Y, N, N, N, N, N, 'composites, sandwich'],
      ['X-ray / CT', N, Y, P, Y, Y, N, 'all (water in honeycomb)'], ['Dye penetrant', N, N, Y, N, N, N, 'non-porous surfaces'],
      ['Magnetic particle', N, N, Y, P, N, N, 'ferromagnetic steel only'], ['Eddy current', N, N, Y, P, N, N, 'conductive metals']]),
    h4('Rules of thumb'),
    list(['Tap test: a dull note over a disbond or delamination about 20–25 mm or larger, within about 1–2 mm of the surface. Quick, but not proof.', 'X-ray sees a defect only along the beam: flat delaminations square to the beam are invisible. Angle the shot or use ultrasound.',
      'Kissing bonds (surfaces in contact but not bonded) defeat almost every method; control the surface preparation and test coupons from the same batch.', 'Dye penetrant: clean, dwell 10–30 min, remove excess, develop. It only finds cracks open to a clean surface; etch smeared machined aluminium first.',
      'Ultrasound needs a reference standard of the same material and lay-up with known flat-bottom holes or inserts to set the gain.', 'Personnel performing acceptance NDT need certification (EN ISO 9712 or NAS 410 in aerospace) and an approved written procedure.']),
    note('The table is a general guide; what a method finds depends on the part, access, defect orientation and the procedure.'));
}

$('#view-ndt')?.replaceChildren(grid(col(utCard(), ecCard()), col(thCard(), refCard())));
window.CMS.ndt = { utCalc, thCalc, ecCalc, UTM, THM, ECM };
})();
