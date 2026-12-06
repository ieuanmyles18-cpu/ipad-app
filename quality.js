/* Mechanical › Quality & testing: process capability (Cp, Cpk, parts out of tolerance), X-bar and R control charts with
   the Western Electric run rules, a measurement uncertainty budget with the test ratio and guard bands, and sampling
   plans (operating characteristic curve, and how many parts prove a defect rate). Normal distribution assumed. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state } = U;
const { C, T, ln, arrow, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow, frame, poly, phi } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);

U.infoDefs({
  qlim: { t: 'Specification limits (LSL, USL)', d: 'The smallest and largest size the drawing allows. Parts outside them are out of tolerance, whatever the process is doing.', use: 'Capability compares the spread of the process with the gap between these limits.', chk: 'Use the limits from the current drawing revision, after any concession.' },
  qsig: { t: 'Process spread (±3σ)', d: 'Six standard deviations of the measured sizes hold 99.73% of the parts when the process is normal and stable.', use: 'Cp = tolerance ÷ 6σ: how many times the spread fits in the tolerance.', chk: 'Work σ out from at least 25–30 parts made in one stable run; a mix of set-ups inflates it.' },
  qtail: { t: 'Parts out of tolerance', d: 'The tails of the bell curve beyond the limits: the share of parts expected to be rejected.', use: 'Cpk = distance from the mean to the nearer limit ÷ 3σ. Cpk 1.33 gives about 63 parts per million out; 1.0 gives 2700.', chk: 'Real distributions often have longer tails than the normal curve: confirm with the measured reject rate.' },
  qcl: { t: 'Centre line and control limits', d: 'The average of the baseline subgroup means, and ±3 standard errors either side (X̄̄ ± A₂R̄).', use: 'They show what the process does by itself. They are not the drawing limits.', chk: 'Work limits out from a stable baseline (here the first 10 subgroups), then hold them fixed.' },
  qzone: { t: 'Zones A, B and C', d: 'Bands one, two and three standard errors from the centre line.', use: 'The run rules look for patterns that a stable process would rarely make, such as two of three points in zone A.', chk: 'A rule firing means look for a cause: tool wear, a new batch, a different operator or a temperature change.' },
  qrule: { t: 'Run rule signal', d: 'The first point where a Western Electric rule fires: beyond a limit, 2 of 3 in zone A, 4 of 5 beyond zone C, 8 on one side, or 6 rising or falling.', use: 'Stop and find the cause before the parts go out of tolerance.', chk: 'Do not adjust a stable process after every point: that adds variation (tampering).' },
  qrng: { t: 'Range chart', d: 'The range (largest − smallest) of each subgroup, with its own limits D₃R̄ and D₄R̄.', use: 'Shows whether the short-term scatter has changed. Read it before the X̄ chart: if R is out of control, the X̄ limits mean little.', chk: 'A jump in R often means a loose fixture, a worn tool or a new gauge.' },
  qbud: { t: 'Uncertainty budget', d: 'Each source of doubt in the reading, as a standard uncertainty: gauge resolution, calibration, repeatability, the operator and temperature.', use: 'They add as the root of the sum of squares; the biggest one is the one to attack.', chk: 'Resolution counts as its step ÷ √12; a calibration certificate quotes U at k = 2, so halve it.' },
  qgb: { t: 'Guard band', d: 'The tolerance pulled in by the expanded uncertainty U at each end, giving acceptance limits.', use: 'Accepting only inside the guard band keeps the chance of passing a bad part below about 2.5% at each limit.', chk: 'Agree the decision rule with the customer (ISO 14253-1): guard bands also reject some good parts.' },
  qtur: { t: 'Test uncertainty ratio', d: 'Half the tolerance divided by the expanded uncertainty of the measurement.', use: '4 : 1 or better is the usual aim; below 3 : 1 the measurement eats a large share of the tolerance.', chk: 'Improve the gauge, control temperature, or repeat readings and average them.' },
  qoc: { t: 'Operating characteristic curve', d: 'The chance that a lot is accepted, plotted against its true defect rate, for a plan of n parts with at most c defects allowed.', use: 'Shows both risks: rejecting a good lot (producer) and accepting a bad one (consumer).', chk: 'A plan with c = 0 is strict on bad lots but rejects some good lots too.' },
  qaql: { t: 'AQL and LTPD', d: 'The acceptable quality level (a defect rate you are happy with) and the lot tolerance percent defective (one you must catch).', use: 'A good plan accepts lots at the AQL about 95% of the time and lots at the LTPD at most 10% of the time.', chk: 'AQL is not a promise of quality: lots worse than the AQL still pass sometimes.' },
});

// seeded normal numbers, so the example charts are the same every time
const rng = seed => { let s = seed; const u = () => (s = (s * 16807) % 2147483647) / 2147483647; return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()); };
const nums = t => String(t).split(/[\s,;]+/).map(Number).filter(Number.isFinite);

// ---------- capability ----------
function capCalc(s) {
  let mu = +s.mu, sd = +s.sd, n = 0;
  if (s.src === 'data') { const v = nums(s.data); n = v.length; if (n >= 2) { mu = v.reduce((a, b) => a + b, 0) / n; sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (n - 1)); } }
  const up = s.side !== 'lower', lo = s.side !== 'upper', Cpu = up ? (s.usl - mu) / (3 * sd) : Infinity, Cpl = lo ? (mu - s.lsl) / (3 * sd) : Infinity;
  const Cp = up && lo ? (s.usl - s.lsl) / (6 * sd) : NaN, Cpk = Math.min(Cpu, Cpl);
  const pOut = (up ? 1 - phi((s.usl - mu) / sd) : 0) + (lo ? phi((s.lsl - mu) / sd) : 0);
  // lower 95% confidence bound on Cpk from n parts (Bissell)
  const CpkL = n >= 2 ? Cpk - 1.645 * Math.sqrt(1 / (9 * n) + Cpk ** 2 / (2 * (n - 1))) : NaN;
  return { mu, sd, n, Cp, Cpk, Cpu, Cpl, ppm: pOut * 1e6, z: 3 * Cpk, CpkL, up, lo };
}
const CAPRE = {
  bore: { name: 'Bearing bore, both limits', src: 'stats', side: 'two', lsl: 35.000, usl: 35.025, mu: 35.014, sd: 0.003 },
  flat: { name: 'Flatness (upper limit only)', src: 'stats', side: 'upper', lsl: 0, usl: 0.05, mu: 0.021, sd: 0.007 },
  data: { name: 'First 30 parts measured', src: 'data', side: 'two', lsl: 9.95, usl: 10.05, mu: 10, sd: 0.01, data: '10.012 10.004 9.998 10.021 10.009 10.015 9.991 10.006 10.018 10.002 10.011 9.996 10.024 10.007 10.013 10.001 10.019 9.994 10.010 10.016 10.003 10.008 10.022 9.999 10.014 10.005 10.017 10.000 10.012 10.009' },
};
function capSvg(s, c) {
  const k = [title(16, 18, s.side === 'two' ? 'Spread of the parts against the tolerance' : 'Spread of the parts against a one-sided limit')];
  const lo = s.side === 'upper' ? Math.min(c.mu - 4.5 * c.sd, s.lsl ?? 0) : s.lsl, hi = s.side === 'lower' ? c.mu + 4.5 * c.sd : s.usl;
  const pad = Math.max((hi - lo) * 0.25, 3.5 * c.sd), xa = Math.min(lo, c.mu - 4 * c.sd) - pad * 0.3, xb = Math.max(hi, c.mu + 4 * c.sd) + pad * 0.3;
  const x0 = 30, w = 400, y0 = 46, h = 128, X = v => x0 + (v - xa) / (xb - xa) * w, pk = 1 / (c.sd * Math.sqrt(2 * Math.PI)), Y = p => y0 + h - p / pk * (h - 14);
  const pts = []; for (let i = 0; i <= 120; i++) { const v = xa + (xb - xa) * i / 120; pts.push([v, Math.exp(-0.5 * ((v - c.mu) / c.sd) ** 2) * pk]); }
  const d = pts.map(([v, p], i) => `${i ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(p).toFixed(1)}`).join(' ');
  k.push(rect(x0, y0, w, h, '#1d232c', { s: '#39424f' }), path(`${d} L${X(xb)} ${y0 + h} L${X(xa)} ${y0 + h} Z`, { f: C.BLUE, op: 0.18, c: 'none' }), path(d, { c: C.BLUE, w: 2 }));
  // tails beyond the limits, in red
  const tail = (a, b) => { const t = pts.filter(([v]) => v >= a && v <= b); if (t.length < 2) return null; return path(`M${X(t[0][0])} ${y0 + h} ${t.map(([v, p]) => `L${X(v).toFixed(1)} ${Y(p).toFixed(1)}`).join(' ')} L${X(t[t.length - 1][0])} ${y0 + h} Z`, { f: C.RED, op: 0.55, c: 'none' }); };
  if (c.up) k.push(tail(s.usl, xb)); if (c.lo) k.push(tail(xa, s.lsl));
  for (const [v, lab, on] of [[s.lsl, 'LSL', c.lo], [s.usl, 'USL', c.up]]) if (on) k.push(ln(X(v), y0 - 4, X(v), y0 + h, { c: C.AMBER, w: 2 }), T(X(v), y0 - 8, lab, { s: 10.5, c: C.AMBER, w: 600 }));
  k.push(ln(X(c.mu), y0 + 10, X(c.mu), y0 + h, { c: C.INK, d: '4 3' }), T(X(c.mu), y0 + h + 14, 'mean', { s: 10, c: C.INK }));
  const ys = y0 + h + 30; k.push(...arrow(X(c.mu), ys, X(c.mu - 3 * c.sd), ys, C.DIM, 1), ...arrow(X(c.mu), ys, X(c.mu + 3 * c.sd), ys, C.DIM, 1), T(X(c.mu) + 3 * c.sd / (xb - xa) * w + 8, ys + 4, '±3σ', { a: 'start', s: 10 }));
  // parts dropping into the distribution: positions at fixed quantiles, red when out of tolerance
  const q = [0.03, 0.5, 0.21, 0.79, 0.36, 0.97, 0.64, 0.12, 0.88, 0.45], zq = p => { let a = -5, b = 5; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; phi(m) < p ? a = m : b = m; } return (a + b) / 2; };
  q.forEach((p, i) => { const v = c.mu + zq(p) * c.sd * 1.25, x = X(v), bad = (c.up && v > s.usl) || (c.lo && v < s.lsl); if (x < x0 || x > x0 + w) return;
    k.push(...MO.dots(`M${x.toFixed(1)} ${y0 + 2} L${x.toFixed(1)} ${y0 + h - 4}`, { n: 1, dur: 5, r: 3.2, c: bad ? C.RED : '#d7e3f4', op: 0.95, off: i * 0.5, fade: '0;1;1;0', kt: null })); });
  k.push(ii(X(c.up ? s.usl : s.lsl) + 12, y0 + 14, 'qlim'), ii(X(c.mu - 3 * c.sd) - 4, ys - 14, 'qsig'), ii(x0 + w - 16, y0 + h - 16, 'qtail'));
  k.push(...results(460, 56, [['Cpk', isFinite(c.Cpk) ? fmt(c.Cpk, 2) : '—', c.Cpk >= 1.33 ? C.GREEN : c.Cpk >= 1 ? C.AMBER : C.RED], [s.side === 'two' ? 'Cp' : 'limit', s.side === 'two' ? fmt(c.Cp, 2) : s.side === 'upper' ? 'upper only' : 'lower only'], ['out of tolerance', c.ppm < 1 ? '< 1 ppm' : `${fmt(c.ppm, c.ppm < 100 ? 1 : 0)} ppm`]]));
  return mk(600, 226, 'Process spread against the tolerance', k);
}
function capCard() {
  const st = state('mech.qcap', Object.assign({ preset: 'bore', data: '' }, CAPRE.bore));
  const I = { src: sel(st.src, [['stats', 'Mean and standard deviation'], ['data', 'Paste measurements']]), side: sel(st.side, [['two', 'Both limits'], ['upper', 'Upper limit only (flatness, runout, roughness)'], ['lower', 'Lower limit only (strength, hardness)']]),
    lsl: num(st.lsl), usl: num(st.usl), mu: num(st.mu), sd: num(st.sd, { min: 1e-9 }), data: el('textarea', { rows: 3, placeholder: 'one value per line, or separated by spaces or commas' }) };
  I.data.value = st.data || '';
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = capCalc(st);
    ctl.replaceChildren(controls(field('Input', I.src), field('Limits', I.side), st.side !== 'upper' ? field('Lower limit LSL', I.lsl) : null, st.side !== 'lower' ? field('Upper limit USL', I.usl) : null,
      st.src === 'stats' ? field('Process mean', I.mu) : null, st.src === 'stats' ? field('Standard deviation σ', I.sd, 'from a stable run of 25+ parts') : null), st.src === 'data' ? field('Measurements', I.data, `${c.n} values read`) : null);
    if (!(c.sd > 0)) { out.replaceChildren(verdict('Enter at least two different measurements.', 'warn')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Cpk', fmt(c.Cpk, 2), '', c.Cpk >= 1.67 ? 'capable (1.67+: safety and critical features)' : c.Cpk >= 1.33 ? 'capable (1.33+ is the usual minimum)' : c.Cpk >= 1 ? 'marginal: just inside' : 'not capable'),
      st.side === 'two' ? tile('Cp', fmt(c.Cp, 2), '', 'spread only, as if centred') : tile('One-sided', st.side === 'upper' ? 'Cpu' : 'Cpl', '', 'only one limit applies, so there is no Cp'),
      tile('Out of tolerance', c.ppm < 1 ? '< 1' : fmt(c.ppm, c.ppm < 100 ? 1 : 0), 'ppm', `${fmt(c.ppm / 1e4, 3)}% of parts`), tile('Sigma level', fmt(c.z, 1), 'σ', 'to the nearer limit'),
      st.src === 'data' ? tile('Mean / σ from data', `${fmt(c.mu, 4)}`, '', `σ = ${fmt(c.sd, 4)} from ${c.n} parts`) : null,
      st.src === 'data' && isFinite(c.CpkL) ? tile('Cpk, 95% sure at least', fmt(c.CpkL, 2), '', `${c.n} parts is a small sample`) : null),
      st.side === 'two' && c.Cp - c.Cpk > 0.25 ? verdict(`The spread would fit (Cp ${fmt(c.Cp, 2)}), but the process is off centre: moving the mean to ${fmt((st.usl + st.lsl) / 2, 4)} raises Cpk to ${fmt(c.Cp, 2)}.`, 'warn') : null,
      c.Cpk < 1 ? verdict('Parts are being made out of tolerance. Sort 100% until the spread is reduced or the mean is moved.', 'bad') : null,
      st.src === 'data' && c.n < 25 ? note('Fewer than 25 parts: the standard deviation, and so Cpk, could be quite different on the next batch.') : null);
    fig.replaceChildren(capSvg(st, c));
  }
  bind('mech.qcap', st, I, render); render();
  return card('Process capability (Cp, Cpk)', 'spread of the process against the tolerance', presetRow('mech.qcap', st, I, CAPRE, render, 'Feature (sets the limits and process)'), ctl, fig, out,
    note('Cp = (USL − LSL) ÷ 6σ; Cpk = the smaller of (USL − mean) ÷ 3σ and (mean − LSL) ÷ 3σ; parts out = the normal tail beyond each limit. These are Cp/Cpk when σ is the short-term (within-subgroup) value, and Pp/Ppk when it comes from all the parts over a long run. The 95% bound uses Bissell\'s approximation.'));
}

// ---------- control chart ----------
const A2 = [0, 0, 1.880, 1.023, 0.729, 0.577, 0.483, 0.419, 0.373, 0.337, 0.308], D3 = [0, 0, 0, 0, 0, 0, 0, 0.076, 0.136, 0.184, 0.223], D4 = [0, 0, 3.267, 2.574, 2.282, 2.114, 2.004, 1.924, 1.864, 1.816, 1.777], d2 = [0, 0, 1.128, 1.693, 2.059, 2.326, 2.534, 2.704, 2.847, 2.970, 3.078];
function spcCalc(s) {
  const n = Math.max(2, Math.min(10, Math.round(s.n))), g = 25, base = 10, r = rng(97), xs = [], rs = [];
  for (let i = 0; i < g; i++) {
    const shift = s.pat === 'shift' && i >= 13 ? 1.6 : 0, drift = s.pat === 'trend' && i >= 9 ? (i - 8) * 0.28 : 0, wide = s.pat === 'spread' && i >= 14 ? 2.2 : 1;
    const v = Array.from({ length: n }, () => s.mu + s.sd * (r() * wide + shift + drift));
    xs.push(v.reduce((a, b) => a + b, 0) / n); rs.push(Math.max(...v) - Math.min(...v));
  }
  const xbb = xs.slice(0, base).reduce((a, b) => a + b, 0) / base, rb = rs.slice(0, base).reduce((a, b) => a + b, 0) / base, se = A2[n] * rb / 3;
  const ucl = xbb + A2[n] * rb, lcl = xbb - A2[n] * rb, rucl = D4[n] * rb, rlcl = D3[n] * rb, sig = rb / d2[n];
  // Western Electric rules on the X-bar chart, and points beyond the R limits
  const z = xs.map(x => (x - xbb) / se); let hit = null;
  for (let i = 0; i < g && !hit; i++) {
    if (Math.abs(z[i]) > 3) hit = [i, 'a point beyond a control limit'];
    else if (rs[i] > rucl) hit = [i, 'a range beyond its upper limit: the scatter has grown'];
    else if (i >= 2 && [0, 1, 2].filter(j => Math.sign(z[i - j]) === Math.sign(z[i]) && Math.abs(z[i - j]) > 2).length >= 2 && Math.abs(z[i]) > 2) hit = [i, '2 of 3 points in zone A (beyond 2σ)'];
    else if (i >= 4 && [0, 1, 2, 3, 4].filter(j => Math.sign(z[i - j]) === Math.sign(z[i]) && Math.abs(z[i - j]) > 1).length >= 4 && Math.abs(z[i]) > 1) hit = [i, '4 of 5 points beyond 1σ on one side'];
    else if (i >= 7 && [0, 1, 2, 3, 4, 5, 6, 7].every(j => Math.sign(z[i - j]) === Math.sign(z[i]))) hit = [i, '8 points in a row on one side of the centre line'];
    else if (i >= 5) { const d = [1, 2, 3, 4, 5].map(j => Math.sign(xs[i - j + 1] - xs[i - j])); if (d.every(v => v === d[0] && v)) hit = [i, '6 points in a row rising or falling']; }
  }
  return { n, g, base, xs, rs, xbb, rb, ucl, lcl, rucl, rlcl, se, sig, hit };
}
const SPRE = {
  stable: { name: 'Stable process', pat: 'stable', n: 5, mu: 25, sd: 0.01 },
  shift: { name: 'Sudden shift (new batch, tool change)', pat: 'shift', n: 5, mu: 25, sd: 0.01 },
  trend: { name: 'Steady drift (tool wear)', pat: 'trend', n: 5, mu: 25, sd: 0.01 },
  spread: { name: 'Scatter grows (loose fixture)', pat: 'spread', n: 5, mu: 25, sd: 0.01 },
};
function spcSvg(s, c) {
  const k = [title(16, 18, 'X̄ chart: subgroup means, with the R chart below')];
  const lo = Math.min(c.lcl, ...c.xs) - c.se * 0.6, hi = Math.max(c.ucl, ...c.xs) + c.se * 0.6, x0 = 56, w = 420;
  const f = frame(x0, 34, w, 118, [0.5, c.g + 0.5], [lo, hi], { xt: [5, 10, 15, 20, 25], yt: [c.lcl, c.xbb, c.ucl], yf: v => fmt(v, 3) });
  k.push(...f.k);
  for (const zz of [-2, -1, 1, 2]) k.push(ln(x0, f.Y(c.xbb + zz * c.se), x0 + w, f.Y(c.xbb + zz * c.se), { c: '#3a4554', d: '2 4' }));
  k.push(rect(x0, f.Y(c.xbb + 3 * c.se), w, f.Y(c.xbb + 2 * c.se) - f.Y(c.xbb + 3 * c.se), C.RED, { op: 0.07 }), rect(x0, f.Y(c.xbb - 2 * c.se), w, f.Y(c.xbb - 3 * c.se) - f.Y(c.xbb - 2 * c.se), C.RED, { op: 0.07 }));
  k.push(ln(x0, f.Y(c.ucl), x0 + w, f.Y(c.ucl), { c: C.RED, w: 1.4 }), ln(x0, f.Y(c.lcl), x0 + w, f.Y(c.lcl), { c: C.RED, w: 1.4 }), ln(x0, f.Y(c.xbb), x0 + w, f.Y(c.xbb), { c: C.GREEN, w: 1.4 }));
  k.push(T(x0 + w + 4, f.Y(c.ucl) + 4, 'UCL', { a: 'start', s: 10, c: C.RED }), T(x0 + w + 4, f.Y(c.lcl) + 4, 'LCL', { a: 'start', s: 10, c: C.RED }), T(x0 + w + 4, f.Y(c.xbb) + 4, 'X̄̄', { a: 'start', s: 10, c: C.GREEN }));
  k.push(rect(x0, 34, f.X(c.base + 0.5) - x0, 118, '#ffffff', { op: 0.04 }), T((x0 + f.X(c.base + 0.5)) / 2, 46, 'baseline sets the limits', { s: 9.5 }));
  k.push(path(poly(c.xs.map((x, i) => [i + 1, x]), f.X, f.Y), { c: '#8fb5e6', w: 1.4 }));
  // points appear one at a time, as they would on the shop floor
  const D = 9;
  c.xs.forEach((x, i) => { const bad = c.hit && i >= c.hit[0], dot = sv('circle', { cx: f.X(i + 1), cy: f.Y(x), r: 3.4, fill: c.hit && i === c.hit[0] ? C.RED : bad ? '#ffb0b0' : '#d7e3f4', stroke: '#0d0f12' });
    const t0 = (i + 1) / (c.g + 3); MO.anim(dot, 'opacity', [0, 0, 1, 1], D, { kt: `0;${t0.toFixed(3)};${(t0 + 0.01).toFixed(3)};1` }); k.push(dot); });
  if (c.hit) { const hx = f.X(c.hit[0] + 1), hy = f.Y(c.xs[c.hit[0]]); k.push(MO.pulse(sv('circle', { cx: hx, cy: hy, r: 8, fill: 'none', stroke: C.RED, 'stroke-width': 2 }), 1.2), ii(Math.min(hx + 14, x0 + w - 10), Math.max(hy - 12, 48), 'qrule')); }
  // R chart
  const rf = frame(x0, 176, w, 40, [0.5, c.g + 0.5], [0, Math.max(c.rucl, ...c.rs) * 1.1], { xt: [], yt: [c.rucl], yf: v => fmt(v, 3) });
  k.push(...rf.k, ln(x0, rf.Y(c.rucl), x0 + w, rf.Y(c.rucl), { c: C.RED, w: 1.2 }), ln(x0, rf.Y(c.rb), x0 + w, rf.Y(c.rb), { c: C.GREEN, w: 1.2 }), path(poly(c.rs.map((r, i) => [i + 1, r]), rf.X, rf.Y), { c: C.VIOLET, w: 1.4 }), T(x0 + w + 4, 200, 'R', { a: 'start', s: 10, c: C.VIOLET }));
  k.push(T(x0 + w / 2, 232, 'subgroup', { s: 10 }), ii(x0 + 14, f.Y(c.ucl) + 14, 'qcl'), ii(x0 + w - 14, f.Y(c.xbb + 2.5 * c.se), 'qzone'), ii(x0 + 14, 196, 'qrng'));
  k.push(...results(510, 50, [['signal', c.hit ? `subgroup ${c.hit[0] + 1}` : 'none', c.hit ? C.RED : C.GREEN], ['σ from R̄/d₂', fmt(c.sig, 4)]]));
  return mk(600, 240, 'X-bar and R control chart', k);
}
function spcCard() {
  const st = state('mech.qspc', Object.assign({ preset: 'stable' }, SPRE.stable));
  const I = { n: num(st.n, { min: 2, max: 10, step: 1 }), mu: num(st.mu), sd: num(st.sd, { min: 1e-9 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = spcCalc(st);
    ctl.replaceChildren(controls(field('Parts per subgroup n', I.n, '4–5 is usual'), field('Nominal mean', I.mu), field('Process σ', I.sd)));
    out.replaceChildren(tiles(tile('Centre line X̄̄', fmt(c.xbb, 4), '', `from subgroups 1–${c.base}`), tile('Control limits', `${fmt(c.lcl, 4)} – ${fmt(c.ucl, 4)}`, '', `X̄̄ ± A₂R̄, A₂ = ${A2[c.n]}`), tile('R̄ and R limit', fmt(c.rb, 4), '', `UCL ${fmt(c.rucl, 4)} (D₄ = ${D4[c.n]})`)),
      c.hit ? verdict(`Out of control at subgroup ${c.hit[0] + 1}: ${c.hit[1]}. Look for a cause from that point on.`, 'bad') : verdict('No rule fires: the process is behaving like itself. Leave it alone; adjusting a stable process adds variation.', 'ok'));
    fig.replaceChildren(spcSvg(st, c));
  }
  bind('mech.qspc', st, I, render); render();
  return card('Control chart (X̄ and R)', 'is the process stable, and when did it change?', presetRow('mech.qspc', st, I, SPRE, render, 'What happens to the process (example data)'), ctl, fig, out,
    note('25 subgroups of simulated measurements (not real data) show what each pattern looks like. Limits come from the first 10: X̄̄ ± A₂R̄ for the means, D₃R̄ to D₄R̄ for the ranges (constants for subgroups of 2–10). Rules: Western Electric (1 beyond 3σ; 2 of 3 beyond 2σ; 4 of 5 beyond 1σ; 8 on one side) plus 6 rising or falling. Control limits describe the process; they are not the drawing tolerance.'));
}

// ---------- measurement uncertainty ----------
function msaCalc(s) {
  const parts = [['Resolution', s.res / Math.sqrt(12)], ['Calibration', s.cal / 2], ['Repeatability', +s.rep], ['Operators', +s.rpd], ['Temperature', s.L * s.dcte * 1e-6 * Math.abs(s.dT) / Math.sqrt(3)]];
  const uc = Math.sqrt(parts.reduce((a, [, u]) => a + u * u, 0)), Ue = 2 * uc, tur = s.tol / 2 / Ue, grr = 6 * Math.hypot(s.rep, s.rpd) / s.tol * 100;
  return { parts, uc, U: Ue, tur, grr, acc: s.tol - 2 * Ue, big: parts.reduce((a, b) => b[1] > a[1] ? b : a) };
}
const MPRE = {
  mic: { name: 'Micrometer on a ground shaft, lab', tol: 0.021, res: 0.001, cal: 0.0015, rep: 0.0007, rpd: 0.0006, L: 25, dcte: 0, dT: 0 },
  shop: { name: 'Long part measured on the shop floor', tol: 0.2, res: 0.001, cal: 0.004, rep: 0.003, rpd: 0.004, L: 800, dcte: 12, dT: 6 },
};
function msaSvg(s, c) {
  const k = [title(16, 18, 'Where the doubt in the reading comes from')], x0 = 120, w = 262, mx = Math.max(...c.parts.map(p => p[1]), c.uc) || 1;
  c.parts.forEach(([n, u], i) => { const y = 36 + i * 22, big = n === c.big[0];
    k.push(T(x0 - 8, y + 11, n, { a: 'end', s: 10.5, c: big ? C.INK : C.DIM }), rect(x0, y, u / mx * w, 15, big ? C.AMBER : C.BLUE, { rx: 2, op: 0.85 }), T(x0 + u / mx * w + 6, y + 11, `${fmt(u * 1000, 2)} µm`, { a: 'start', s: 10 })); });
  const yc = 36 + 5 * 22 + 4; k.push(ln(x0, yc - 3, x0 + w, yc - 3, { c: '#39424f' }), T(x0 - 8, yc + 11, 'combined uc', { a: 'end', s: 10.5, c: C.INK, w: 600 }), rect(x0, yc, c.uc / mx * w, 15, C.TEAL, { rx: 2 }), T(x0 + c.uc / mx * w + 6, yc + 11, `${fmt(c.uc * 1000, 2)} µm`, { a: 'start', s: 10, c: C.INK }));
  k.push(ii(x0 - 100, 46, 'qbud'));
  // tolerance band with guard bands, and a reading wandering by its uncertainty
  const ty = 196, tx = 70, tw = 360, Ux = c.U / s.tol * tw;
  k.push(rect(tx, ty, tw, 16, C.GREEN, { op: 0.25, s: C.GREEN }), rect(tx, ty, Math.min(Ux, tw / 2), 16, C.RED, { op: 0.35 }), rect(tx + tw - Math.min(Ux, tw / 2), ty, Math.min(Ux, tw / 2), 16, C.RED, { op: 0.35 }));
  k.push(T(tx, ty + 30, 'lower limit', { s: 9.5 }), T(tx + tw, ty + 30, 'upper limit', { s: 9.5 }), T(tx + tw / 2, ty - 6, c.acc > 0 ? 'accept only inside the guard bands' : 'the uncertainty is wider than the tolerance', { s: 10, c: c.acc > 0 ? C.INK : C.RED }));
  const rd = sv('g', {}, ln(tx + tw * 0.7 - Ux, ty + 8, tx + tw * 0.7 + Ux, ty + 8, { c: C.INK, w: 1.6 }), sv('circle', { cx: tx + tw * 0.7, cy: ty + 8, r: 4, fill: C.INK }));
  k.push(MO.sway(rd, Math.min(Ux * 0.7, 30), 0, 2.6), ii(tx + Math.max(Ux, 14) + 4, ty + 30, 'qgb'));
  k.push(...results(462, 52, [['expanded U (k = 2)', `±${fmt(c.U * 1000, 1)} µm`], ['test ratio', `${fmt(c.tur, 1)} : 1`, c.tur >= 4 ? C.GREEN : c.tur >= 3 ? C.AMBER : C.RED], ['gauge R&R', `${fmt(c.grr, 0)}% of tol.`, c.grr <= 10 ? C.GREEN : c.grr <= 30 ? C.AMBER : C.RED]]), ii(566, 106, 'qtur'));
  return mk(600, 234, 'Measurement uncertainty budget and guard bands', k);
}
function msaCard() {
  const st = state('mech.qmsa', Object.assign({ preset: 'mic' }, MPRE.mic));
  const I = { tol: num(st.tol, { min: 1e-6 }), res: num(st.res, { min: 0 }), cal: num(st.cal, { min: 0 }), rep: num(st.rep, { min: 0 }), rpd: num(st.rpd, { min: 0 }), L: num(st.L, { min: 0 }), dcte: num(st.dcte, { min: 0 }), dT: num(st.dT) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = msaCalc(st);
    ctl.replaceChildren(controls(field('Total tolerance (mm)', I.tol, 'upper − lower limit'), field('Gauge resolution (mm)', I.res), field('Calibration U, k = 2 (mm)', I.cal, 'from the certificate'), field('Repeatability σ (mm)', I.rep, 'same person, repeated'),
      field('Operator σ (mm)', I.rpd, 'between people'), field('Measured length (mm)', I.L), field('CTE difference part − gauge (µm/m·K)', I.dcte, '0 if both steel'), field('Away from 20 °C (K)', I.dT)));
    out.replaceChildren(tiles(tile('Expanded uncertainty', `±${fmt(c.U * 1000, 1)}`, 'µm', `k = 2, about 95%; uc = ${fmt(c.uc * 1000, 2)} µm`), tile('Test uncertainty ratio', `${fmt(c.tur, 1)} : 1`, '', 'half the tolerance ÷ U; aim for 4 : 1'),
      tile('Gauge R&R', fmt(c.grr, 0), '% of tol.', '6σ of repeatability and operators'), tile('Acceptance zone', c.acc > 0 ? fmt(c.acc * 1000, 1) : '0', 'µm', `${fmt(Math.max(0, c.acc / st.tol * 100), 0)}% of the tolerance after guard bands`)),
      c.tur < 3 || c.grr > 30 ? verdict(`The measurement uses too much of the tolerance. The biggest share is ${c.big[0].toLowerCase()} (${fmt(c.big[1] * 1000, 2)} µm): improve that first.`, 'bad') : c.tur < 4 || c.grr > 10 ? verdict(`Usable with care: ${c.big[0].toLowerCase()} is the largest contribution.`, 'warn') : verdict('The measurement is good enough for this tolerance.', 'ok'));
    fig.replaceChildren(msaSvg(st, c));
  }
  bind('mech.qmsa', st, I, render); render();
  return card('Measurement uncertainty and gauge R&R', 'is the gauge good enough for the tolerance?', presetRow('mech.qmsa', st, I, MPRE, render, 'Measurement (sets the budget)'), ctl, fig, out,
    note('GUM method: standard uncertainties add as √(Σu²); resolution counts as step ÷ √12, calibration as U ÷ 2, temperature as L × ΔCTE × ΔT ÷ √3 (a rectangular spread, after correcting the reading to 20 °C). Expanded U = 2uc. Gauge R&R here is 6√(repeatability² + operators²) ÷ tolerance; a full study (AIAG MSA) uses 10 parts, 3 operators and 2–3 readings each.'));
}

// ---------- sampling ----------
const binCdf = (n, c, p) => { let s = 0, t = (1 - p) ** n; for (let i = 0; i <= c; i++) { s += t; t = t * (n - i) / (i + 1) * p / (1 - p); } return Math.min(1, s); };
function sampCalc(s) {
  const n = Math.max(1, Math.round(s.n)), c = Math.max(0, Math.min(n, Math.round(s.c))), a = s.aql / 100, b = s.ltpd / 100;
  const PaA = binCdf(n, c, a), PaB = binCdf(n, c, b), nz = Math.ceil(Math.log(1 - s.conf / 100) / Math.log(1 - b));
  return { n, c, PaA, PaB, alpha: 1 - PaA, beta: PaB, nz };
}
function sampSvg(s, c) {
  const k = [title(16, 18, 'Chance of accepting a lot against its defect rate')], pmax = Math.max(s.ltpd * 2, s.aql * 4, 2) / 100;
  const f = frame(56, 34, 380, 150, [0, pmax * 100], [0, 1], { yt: [0, 0.25, 0.5, 0.75, 1], yf: v => `${fmt(v * 100, 0)}%`, xl: 'defect rate in the lot (%)' });
  const pts = []; for (let i = 0; i <= 80; i++) { const p = pmax * i / 80; pts.push([p * 100, binCdf(c.n, c.c, p)]); }
  const d = poly(pts, f.X, f.Y);
  k.push(...f.k, path(d, { c: C.BLUE, w: 2.2 }));
  for (const [p, Pa, lab, col] of [[s.aql, c.PaA, 'AQL', C.GREEN], [s.ltpd, c.PaB, 'LTPD', C.RED]]) k.push(ln(f.X(p), 34, f.X(p), 184, { c: col, d: '4 3' }), sv('circle', { cx: f.X(p), cy: f.Y(Pa), r: 4, fill: col }), T(f.X(p) + 4, 46, lab, { a: 'start', s: 10, c: col, w: 600 }));
  k.push(...MO.dots(d, { n: 1, dur: 6, r: 4.5, c: '#ffffff', op: 0.9 }), ii(f.X(pmax * 60), f.Y(binCdf(c.n, c.c, pmax * 0.6)) - 14, 'qoc'), ii(f.X(s.aql) + 16, 64, 'qaql'));
  k.push(...results(462, 52, [['plan', `n = ${c.n}, accept ≤ ${c.c}`], ['good lot rejected', `${fmt(c.alpha * 100, 1)}%`, c.alpha <= 0.05 ? C.GREEN : C.AMBER], ['bad lot accepted', `${fmt(c.beta * 100, 1)}%`, c.beta <= 0.1 ? C.GREEN : C.RED]]));
  return mk(600, 222, 'Operating characteristic curve', k);
}
function sampCard() {
  const st = state('mech.qsamp', { n: 50, c: 1, aql: 1, ltpd: 7.5, conf: 95 });
  const I = { n: num(st.n, { min: 1, step: 1 }), c: num(st.c, { min: 0, step: 1 }), aql: num(st.aql, { min: 0.01, max: 50 }), ltpd: num(st.ltpd, { min: 0.01, max: 90 }), conf: num(st.conf, { min: 50, max: 99.99 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = sampCalc(st);
    ctl.replaceChildren(controls(field('Sample size n', I.n), field('Accept with up to c defects', I.c), field('AQL (%)', I.aql, 'a defect rate you can live with'), field('LTPD (%)', I.ltpd, 'a rate you must catch'), field('Confidence for zero-defect proof (%)', I.conf)));
    out.replaceChildren(tiles(tile('Good lot (at AQL) accepted', fmt(c.PaA * 100, 1), '%', `producer risk ${fmt(c.alpha * 100, 1)}%`), tile('Bad lot (at LTPD) accepted', fmt(c.beta * 100, 1), '%', 'consumer risk; aim for 10% or less'),
      tile('Zero-defect proof', c.nz, 'parts', `all pass ⇒ ${st.conf}% sure the rate is under ${st.ltpd}%`)),
      c.beta > 0.1 ? verdict(`The plan lets ${fmt(c.beta * 100, 0)}% of lots at ${st.ltpd}% defective through. Inspect more parts, or allow fewer defects.`, 'warn') : null,
      c.alpha > 0.1 ? verdict(`${fmt(c.alpha * 100, 0)}% of good lots would be rejected: allow one more defect or take a bigger sample.`, 'warn') : null);
    fig.replaceChildren(sampSvg(st, c));
  }
  bind('mech.qsamp', st, I, render); render();
  return card('Sampling plans', 'how many parts to check, and what a pass proves', ctl, fig, out,
    note('Chance of accepting = binomial probability of c or fewer defects in n parts (lots much bigger than the sample). Zero-defect proof (success run): n = ln(1 − confidence) ÷ ln(1 − rate); 59 parts with none bad give 95% confidence below 5%, 299 below 1%. Standard tables: ISO 2859-1 (attributes), ISO 3951 (variables).'));
}

function refCard() {
  return card('Quality reference', 'capability, control chart constants, gauges and rules',
    h4('Capability and parts out of tolerance (centred, normal)'),
    table(['Cpk', 'Sigma level', 'Out of tolerance', 'Typical use'], [['0.67', '2σ', '45 500 ppm', '—'], ['1.00', '3σ', '2 700 ppm', 'not capable'], ['1.33', '4σ', '63 ppm', 'usual minimum'], ['1.67', '5σ', '0.6 ppm', 'safety and critical features, new processes'], ['2.00', '6σ', '0.002 ppm', 'Six Sigma target (3.4 ppm with a 1.5σ shift)']]),
    h4('Control chart constants'),
    table(['n', 'A₂', 'D₃', 'D₄', 'd₂'], [2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, A2[n], D3[n], D4[n], d2[n]])),
    h4('Gauge acceptance (AIAG MSA)'),
    table(['Gauge R&R (% of tolerance)', 'Verdict'], [['under 10%', 'acceptable'], ['10–30%', 'may be acceptable, depending on the feature and cost'], ['over 30%', 'not acceptable: improve the measurement']]),
    h4('Reading a control chart'),
    list(['Read the range chart first: if the scatter is out of control, the X̄ limits are wrong.', 'A point beyond a limit, 2 of 3 beyond 2σ, 4 of 5 beyond 1σ, 8 on one side, or 6 rising or falling all mean a cause to find.', 'Control limits come from the process; never put drawing limits on an X̄ chart.', 'Recalculate limits only after a deliberate, lasting change to the process.', 'Capability means little until the process is in control.']),
    note('Formulas are standard (ISO 22514, AIAG SPC and MSA manuals, GUM). The example chart data are simulated to show each pattern.'));
}

$('#view-quality')?.replaceChildren(grid(col(capCard(), msaCard()), col(spcCard(), sampCard(), refCard())));
window.CMS.quality = { capCalc, spcCalc, msaCalc, sampCalc, binCdf };
})();
