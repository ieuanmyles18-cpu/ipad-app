/* Mechanical › Quality & testing › Reliability: Weibull life (B10, MTTF, hazard; fitted from failure times by median ranks),
   system reliability of series, parallel and k-out-of-n arrangements with MTBF and availability, and how long or how many
   parts to test to demonstrate a life (zero-failure success run, or an MTBF test with failures allowed). */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);

U.infoDefs({
  rlbath: { t: 'Bathtub curve', d: 'Failure rate over a product\'s life: falling early (infant mortality, β < 1), flat in the useful life (random, β = 1), rising at the end (wear-out, β > 1).', use: 'Burn-in and process control remove early failures; maintenance and replacement intervals deal with wear-out.' },
  rlbeta: { t: 'Weibull shape β', d: 'Sets how the failure rate changes with age.', use: 'β < 1: failures come early (poor manufacture, assembly). β ≈ 1: random, age does not matter, so preventive replacement is useless. β > 1: wear-out; replacing before the B-life pays.' },
  rleta: { t: 'Characteristic life η', d: 'The age by which 63.2% of the parts have failed, whatever β is.', use: 'Scales the whole curve. With β = 1, η is the MTBF.' },
  rlb10: { t: 'B10 life', d: 'The age by which 10% of the parts have failed (90% survive).', use: 'Used for bearings, seals and mechanical parts; L10 bearing life is the same idea.' },
  rlser: { t: 'Series system', d: 'Every block must work: R = R₁ × R₂ × … and the failure rates add.', use: 'Ten parts at 99% each give only 90%. Fewer parts, or better ones, is the only fix.' },
  rlpar: { t: 'Redundancy', d: 'Parallel blocks: the system works while enough of them work. Active redundancy: all running and sharing load.', use: 'Raises reliability for a mission, but each extra unit fails too and needs checking, otherwise a dormant failure leaves no backup.' },
  rlavail: { t: 'Availability', d: 'The share of time the system can work: MTBF ÷ (MTBF + MTTR).', use: 'Faster repair (spares, access, diagnostics) raises it as much as fewer failures do.' },
  rltest: { t: 'Units on test', d: 'Parts run at the use conditions, or at a known acceleration, for the test time.', use: 'With no failures allowed (success run), more parts or longer running both build confidence; Weibull β sets the trade.' },
  rlconf: { t: 'Confidence', d: 'How sure the test makes you that the true reliability is at least the target.', use: '90% or 95% is usual. A passed test with few parts proves less than it seems.' },
});

// gamma function (Lanczos)
function gamma(z) { if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z)); z -= 1; const g = 7, p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; let x = p[0]; for (let i = 1; i < 9; i++) x += p[i] / (z + i); const t = z + g + 0.5; return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * x; }
const nums = t => String(t).split(/[\s,;]+/).map(Number).filter(v => Number.isFinite(v) && v > 0);

// ---------- Weibull ----------
const WPRE = {
  wear: { name: 'Wear-out (bearings, seals, fatigue)', src: 'param', beta: 2.2, eta: 12000, t: 4000 },
  random: { name: 'Random failures (electronics in use)', src: 'param', beta: 1, eta: 50000, t: 8760 },
  data: { name: 'Fit from failure times', src: 'data', beta: 2, eta: 1000, t: 500, data: '410 620 790 905 1040 1180 1320 1550' },
};
// median-rank regression (Bernard), y on x: ln ln(1/(1−F)) = β ln t − β ln η
function wfit(times) {
  const t = [...times].sort((a, b) => a - b), n = t.length, pts = t.map((v, i) => { const F = (i + 1 - 0.3) / (n + 0.4); return [Math.log(v), Math.log(-Math.log(1 - F)), v, F]; });
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n, sxy = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0), syy = pts.reduce((a, p) => a + (p[1] - my) ** 2, 0);
  const beta = sxy / sxx, eta = Math.exp(mx - my / beta), r2 = sxy * sxy / (sxx * syy);
  return { beta, eta, r2, pts, n };
}
function wbCalc(s) {
  let beta = +s.beta, eta = +s.eta, fit = null;
  if (s.src === 'data') { const v = nums(s.data); if (v.length >= 3) { fit = wfit(v); beta = fit.beta; eta = fit.eta; } }
  const R = t => Math.exp(-((t / eta) ** beta)), h = t => beta / eta * (t / eta) ** (beta - 1), B = p => eta * (-Math.log(1 - p)) ** (1 / beta);
  return { beta, eta, fit, R, h, Rt: R(s.t), ht: h(s.t), B10: B(0.1), B1: B(0.01), mttf: eta * gamma(1 + 1 / beta) };
}
function wbSvg(s, c) {
  const k = [title(16, 18, 'Where this sits on the bathtub curve')];
  const x0 = 40, w = 380, y0 = 40, h = 120, X = f => x0 + f * w, by = y0 + h, curve = f => by - 18 - 70 * Math.exp(-f * 12) - 80 * Math.max(0, f - 0.68) ** 2 * 6;
  k.push(rect(x0, y0, w, h, '#1d232c', { s: '#39424f' }));
  const zone = c.beta < 0.95 ? [0, 0.22, 'early failures'] : c.beta <= 1.05 ? [0.22, 0.68, 'useful life: random'] : [0.68, 1, 'wear-out'];
  k.push(rect(X(zone[0]), y0, (zone[1] - zone[0]) * w, h, C.AMBER, { op: 0.13 }), T(X((zone[0] + zone[1]) / 2), y0 + 14, zone[2], { s: 10.5, c: C.AMBER, w: 600 }));
  k.push(path(Array.from({ length: 81 }, (_, i) => `${i ? 'L' : 'M'}${X(i / 80).toFixed(1)} ${curve(i / 80).toFixed(1)}`).join(' '), { c: C.BLUE, w: 2.2 }));
  k.push(T(x0 + w / 2, by + 14, 'age', { s: 10 }), T(x0 - 6, y0 + h / 2, 'failure rate', { s: 10, r: -90 }));
  [['β < 1', 0.11], ['β = 1', 0.45], ['β > 1', 0.84]].forEach(([t, f]) => k.push(T(X(f), by - 4, t, { s: 9.5 })));
  // a fleet of parts: each fades out at its failure age (quantiles of the Weibull)
  const q = [0.08, 0.2, 0.33, 0.47, 0.6, 0.72, 0.84, 0.94];
  q.forEach((p, i) => { const tf = c.eta * (-Math.log(1 - p)) ** (1 / c.beta), share = Math.min(0.95, tf / (c.B1 * 0 + c.eta * 2.2)), x = 460 + (i % 4) * 30, y = 54 + Math.floor(i / 4) * 30;
    const node = rect(x, y, 20, 20, '#8fb7e8', { rx: 3 }); if (!window.CMS.mo.still()) node.append(sv('animate', { attributeName: 'fill', values: '#8fb7e8;#8fb7e8;#ff6b6b;#ff6b6b', keyTimes: `0;${share.toFixed(3)};${Math.min(0.99, share + 0.02).toFixed(3)};1`, dur: '8s', repeatCount: 'indefinite' }));
    k.push(node); });
  k.push(T(520, 46, 'parts failing with age', { s: 10 }));
  k.push(...results(460, 130, [['B10 life', `${fmt(c.B10, 0)} h`], ['survive the mission', `${fmt(c.Rt * 100, c.Rt > 0.99 ? 2 : 1)}%`, c.Rt >= 0.9 ? C.GREEN : c.Rt >= 0.5 ? C.AMBER : C.RED]], 16));
  k.push(ii(x0 + 12, y0 + 22, 'rlbath'), ii(X((zone[0] + zone[1]) / 2) + 60, y0 + 10, 'rlbeta'), ii(560, 124, 'rlb10'));
  return mk(600, 210, 'Bathtub curve and Weibull life', k);
}
function wbCard() {
  const st = state('mech.rlwb', Object.assign({ preset: 'wear', data: '' }, WPRE.wear));
  const I = { src: sel(st.src, [['param', 'Shape and life known'], ['data', 'Paste failure times']]), beta: num(st.beta, { min: 0.1, step: 0.1 }), eta: num(st.eta, { min: 1e-6 }), t: num(st.t, { min: 0 }),
    data: el('textarea', { rows: 3, placeholder: 'hours (or cycles) at failure, one per line or separated by spaces' }) };
  I.data.value = st.data || '';
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = wbCalc(st);
    ctl.replaceChildren(controls(field('Input', I.src), st.src === 'param' ? field('Shape β', I.beta) : null, st.src === 'param' ? field('Characteristic life η (h)', I.eta, '63.2% failed') : null, field('Mission or service time (h)', I.t)),
      st.src === 'data' ? field('Failure times', I.data, c.fit ? `${c.fit.n} failures` : 'at least 3 needed') : null);
    if (st.src === 'data' && !c.fit) { out.replaceChildren(verdict('Paste at least three failure times.', 'warn')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Survive the mission', fmt(c.Rt * 100, c.Rt > 0.99 ? 3 : 1), '%', `R(t) = exp(−(t/η)^β) at ${fmt(st.t, 0)} h`), tile('B10 life', fmt(c.B10, 0), 'h', `B1 ${fmt(c.B1, 0)} h`),
      tile('Mean life (MTTF)', fmt(c.mttf, 0), 'h', `η·Γ(1 + 1/β)`), tile('Failure rate now', fmt(c.ht * 1e6, c.ht * 1e6 < 10 ? 2 : 0), 'per million h', c.beta > 1.05 ? 'rising with age' : c.beta < 0.95 ? 'falling with age' : 'constant'),
      c.fit ? tile('Fitted', `β ${fmt(c.beta, 2)}`, '', `η ${fmt(c.eta, 0)} h · r² ${fmt(c.fit.r2, 3)}`) : null),
      c.beta > 1.05 ? verdict(`Wear-out: replacing at the B10 life (${fmt(c.B10, 0)} h) avoids most failures in service.`, 'good') : c.beta < 0.95 ? verdict('Infant mortality: failures come from manufacture or assembly. Burn-in, inspection or process fixes help; preventive replacement makes it worse.', 'warn') : note('Random failures: age does not matter, so replacing early buys nothing. MTBF = η.'),
      c.fit && c.fit.r2 < 0.9 ? verdict('The points do not lie on a straight Weibull line: there may be two failure modes mixed. Split the data by cause.', 'warn') : null);
    fig.replaceChildren(wbSvg(st, c));
    const tmax = Math.max(st.t * 1.3, c.eta * 2.2), ts = Array.from({ length: 80 }, (_, i) => tmax * (i + 0.5) / 80), series = [{ label: 'Survival R(t)', pts: ts.map(t => [t, c.R(t) * 100]) }];
    if (c.fit) series.push({ label: 'Failure data (median ranks, as survival)', pts: c.fit.pts.map(p => [p[2], (1 - p[3]) * 100]), marks: true, dash: '1 6' });
    leg.replaceChildren(lineChart(ch.svg, series, { xlab: 'Age (h)', ylab: 'Surviving (%)', unit: '%', ylo: 0, yhi: 100, H: 180, marks: [{ x: c.B10, label: 'B10', low: 1 }], points: [{ x: st.t, y: c.Rt * 100, label: 'mission' }] }) || '');
  }
  bind('mech.rlwb', st, I, render); render();
  return card('Weibull life', 'B10, mean life and survival from shape and life, or from failures', presetRow('mech.rlwb', st, I, WPRE, render, 'Failure pattern'), ctl, fig, out, ch.node, leg,
    note('R(t) = exp(−(t/η)^β), h(t) = (β/η)(t/η)^(β−1), Bp = η(−ln(1−p))^(1/β). Fitting uses median ranks (i − 0.3)/(n + 0.4) and least squares on the Weibull plot; it assumes every part ran to failure. With suspensions (parts removed unfailed) use a Weibull tool with maximum likelihood.'));
}

// ---------- system ----------
const SPRE = {
  series: { name: 'Series (all must work)', arr: 'series', n: 4, k: 4, lam: 20, t: 1000, mttr: 4 },
  par: { name: 'Parallel, active redundancy', arr: 'par', n: 2, k: 1, lam: 200, t: 1000, mttr: 8 },
  kofn: { name: 'k out of n must work', arr: 'kofn', n: 4, k: 3, lam: 100, t: 1000, mttr: 6 },
};
const choose = (n, r) => { let c = 1; for (let i = 1; i <= r; i++) c = c * (n - r + i) / i; return c; };
function sysCalc(s) {
  const n = Math.max(1, Math.min(8, Math.round(s.n))), k = s.arr === 'series' ? n : s.arr === 'par' ? 1 : Math.max(1, Math.min(n, Math.round(s.k))), lam = s.lam * 1e-6; // failures per hour from per million hours
  const Rk = R => { let sum = 0; for (let i = k; i <= n; i++) sum += choose(n, i) * R ** i * (1 - R) ** (n - i); return sum; };
  const Ru = t => Math.exp(-lam * t), Rs = t => Rk(Ru(t));
  let mttf = 0; for (let i = k; i <= n; i++) mttf += 1 / (i * lam); // identical exponential units, no repair
  return { n, k, lam, Rk, Ru, Rs, Rt: Rs(s.t), Rut: Ru(s.t), mttf, avail: mttf / (mttf + s.mttr) };
}
function sysSvg(s, c) {
  const k = [title(16, 18, s.arr === 'series' ? 'Blocks in series: one path' : s.arr === 'par' ? 'Redundant blocks: any one will do' : `${c.k} of ${c.n} must work`)];
  const y0 = 40, x0 = 40, x1 = 400, bw = 54, bh = 26, n = c.n;
  if (s.arr === 'series') {
    const gap = (x1 - x0 - n * bw) / (n + 1); let x = x0;
    const d = `M${x0 - 20} ${y0 + 70} L${x1 + 20} ${y0 + 70}`; k.push(path(d, { c: C.DIM, w: 1.6 }), ...MO.dots(d, { n: 4, dur: 3, r: 2.6, c: C.GREEN }));
    for (let i = 0; i < n; i++) { x += gap; k.push(rect(x, y0 + 57, bw, bh, '#3a4f6b', { s: C.STEEL, rx: 4 }), T(x + bw / 2, y0 + 74, `R ${fmt(c.Rut, 3)}`, { s: 10, c: C.INK })); x += bw; }
    k.push(ii(x0 + gap + bw / 2 - 8, y0 + 34, 'rlser'));
  } else {
    const h = Math.min(30, 120 / n), xm = (x0 + x1) / 2, top = y0 + 70 - (n - 1) * h / 2;
    k.push(path(`M${x0 - 20} ${y0 + 70} L${x0 + 40} ${y0 + 70} M${x1 - 40} ${y0 + 70} L${x1 + 20} ${y0 + 70}`, { c: C.DIM, w: 1.6 }));
    for (let i = 0; i < n; i++) { const y = top + i * h, d = `M${x0 + 40} ${y0 + 70} L${x0 + 70} ${y} L${x1 - 70} ${y} L${x1 - 40} ${y0 + 70}`, failed = i === n - 1 && n > c.k;
      k.push(path(d, { c: failed ? '#5b6676' : C.DIM, w: 1.4, d: failed ? '4 3' : null }), rect(xm - bw / 2, y - bh / 2 + 2, bw, bh - 4, failed ? '#4a2b2b' : '#3a4f6b', { s: failed ? C.RED : C.STEEL, rx: 4 }), T(xm, y + 4, failed ? 'failed' : `R ${fmt(c.Rut, 3)}`, { s: 10, c: failed ? C.RED : C.INK }));
      if (!failed) k.push(...MO.dots(d, { n: 2, dur: 3, r: 2.4, c: C.GREEN, off: i * 0.4 })); }
    k.push(ii(xm + bw / 2 + 8, top - 12, 'rlpar'));
  }
  k.push(...results(460, 40, [['system', `${fmt(c.Rt * 100, c.Rt > 0.999 ? 3 : 2)}%`, c.Rt >= c.Rut ? C.GREEN : C.AMBER], ['one block', `${fmt(c.Rut * 100, 2)}%`], ['MTBF', `${fmt(c.mttf, 0)} h`], ['availability', `${fmt(c.avail * 100, 3)}%`]], 15));
  k.push(ii(570, 136, 'rlavail'));
  return mk(600, 180, 'System reliability block diagram', k);
}
function sysCard() {
  const st = state('mech.rlsys', Object.assign({ preset: 'series' }, SPRE.series));
  const I = { arr: sel(st.arr, [['series', 'Series'], ['par', 'Parallel (1 of n)'], ['kofn', 'k out of n']]), n: num(st.n, { min: 1, max: 8, step: 1 }), k: num(st.k, { min: 1, max: 8, step: 1 }), lam: num(st.lam, { min: 0 }), t: num(st.t, { min: 0 }), mttr: num(st.mttr, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = sysCalc(st);
    ctl.replaceChildren(controls(field('Arrangement', I.arr), field('Number of blocks n', I.n), st.arr === 'kofn' ? field('Needed k', I.k) : null, field('Failure rate of one block (per million h)', I.lam, '1 FIT = 0.001'), field('Mission time (h)', I.t), field('Mean time to repair (h)', I.mttr)));
    out.replaceChildren(tiles(tile('System reliability', fmt(c.Rt * 100, c.Rt > 0.999 ? 4 : 2), '%', `over ${fmt(st.t, 0)} h`), tile('One block alone', fmt(c.Rut * 100, 2), '%', `exp(−λt)`),
      tile('System MTBF', fmt(c.mttf, 0), 'h', st.arr === 'series' ? '1 ÷ Σλ' : `Σ 1/(iλ), i = ${c.k}…${c.n}`), tile('Availability', fmt(c.avail * 100, 3), '%', 'MTBF ÷ (MTBF + MTTR)')),
      st.arr !== 'series' && st.t > c.mttf ? verdict('The mission is longer than the system MTBF: redundancy helps short missions far more than long ones, unless failed units are repaired.', 'warn') : null,
      st.arr === 'series' && c.n > 1 ? note(`Failure rates add: ${c.n} × ${st.lam} = ${fmt(c.n * st.lam, 1)} per million hours.`) : null);
    fig.replaceChildren(sysSvg(st, c));
    const tmax = Math.max(st.t * 1.5, 2 / (c.lam * c.n || 1e-9)) * 1.04, ts = Array.from({ length: 80 }, (_, i) => tmax * i / 79);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'System', pts: ts.map(t => [t, c.Rs(t) * 100]) }, { label: 'One block', pts: ts.map(t => [t, c.Ru(t) * 100]), dash: '5 4' }], { xlab: 'Time (h)', ylab: 'Reliability (%)', unit: '%', ylo: 0, yhi: 100, H: 180, points: [{ x: st.t, y: c.Rt * 100, label: 'mission' }] }) || '');
  }
  bind('mech.rlsys', st, I, render); render();
  return card('System reliability and MTBF', 'series, redundant and k-out-of-n arrangements', presetRow('mech.rlsys', st, I, SPRE, render, 'Arrangement (changes the maths)'), ctl, fig, out, ch.node, leg,
    note('Identical blocks with a constant failure rate, failing independently, no repair during the mission. Common causes (one supply, one software fault, one contamination) can fail all redundant units together; keep them separate. MTBF here is the mean time to the first system failure.'));
}

// ---------- demonstration test ----------
const DPRE = {
  zero: { name: 'Zero failures allowed (Weibull success run)', mode: 'zero', R: 90, C: 90, tm: 1000, tt: 1000, beta: 2, mtbf: 5000, r: 0 },
  mtbf: { name: 'MTBF test, failures allowed (exponential)', mode: 'mtbf', R: 90, C: 90, tm: 1000, tt: 1000, beta: 1, mtbf: 5000, r: 1 },
};
const poissCdf = (r, m) => { let s = 0, t = Math.exp(-m); for (let i = 0; i <= r; i++) { s += t; t *= m / (i + 1); } return s; };
// chi-square quantile for 2(r+1) degrees of freedom at confidence C: P(Poisson(x/2) <= r) = 1 − C
const chi2 = (C, r) => { let a = 0, b = 200 + 20 * r; for (let i = 0; i < 100; i++) { const m = (a + b) / 2; poissCdf(r, m / 2) > 1 - C ? a = m : b = m; } return (a + b) / 2; };
function demoCalc(s) {
  const Cf = s.C / 100, Rr = s.R / 100;
  if (s.mode === 'zero') { const n = Math.log(1 - Cf) / ((s.tt / s.tm) ** s.beta * Math.log(Rr)); return { n: Math.ceil(n - 1e-9), nexact: n, base: Math.ceil(Math.log(1 - Cf) / Math.log(Rr) - 1e-9) }; }
  const r = Math.max(0, Math.round(s.r)), x = chi2(Cf, r), Ttot = s.mtbf * x / 2; return { r, x, Ttot, units: Ttot / s.tt };
}
function demoSvg(s, c) {
  const k = [title(16, 18, s.mode === 'zero' ? 'Parts on test, none may fail' : 'Total unit-hours on test')];
  const n = s.mode === 'zero' ? Math.min(c.n, 21) : Math.min(Math.ceil(c.units), 21), cols = 7;
  for (let i = 0; i < n; i++) { const x = 40 + (i % cols) * 44, y = 44 + Math.floor(i / cols) * 40, bad = s.mode === 'mtbf' && i < c.r;
    k.push(rect(x, y, 30, 26, bad ? '#4a2b2b' : '#3a4f6b', { s: bad ? C.RED : C.STEEL, rx: 4 }));
    const bar = rect(x + 4, y + 18, 22, 4, bad ? C.RED : C.GREEN); if (!window.CMS.mo.still()) bar.append(sv('animate', { attributeName: 'width', values: '0;22;22', keyTimes: '0;0.85;1', dur: '4s', repeatCount: 'indefinite' })); k.push(bar); }
  if ((s.mode === 'zero' ? c.n : Math.ceil(c.units)) > 21) k.push(T(190, 178, `… ${s.mode === 'zero' ? c.n : Math.ceil(c.units)} in all`, { s: 10.5 }));
  k.push(MO.pulse(sv('circle', { cx: 410, cy: 70, r: 18, fill: 'none', stroke: C.AMBER, 'stroke-width': 2 }), 1), ln(410, 70, 410, 58, { c: C.AMBER, w: 2 }), ln(410, 70, 419, 74, { c: C.AMBER, w: 2 }), T(410, 104, `${fmt(s.tt, 0)} h each`, { s: 10.5, c: C.INK }));
  k.push(...results(460, 44, s.mode === 'zero' ? [['units needed', `${c.n}`], ['at equal time', `${c.base}`], ['shape β', fmt(s.beta, 1)]] : [['unit-hours', fmt(c.Ttot, 0)], ['failures allowed', `${c.r}`], ['units at this time', fmt(Math.ceil(c.units), 0)]]));
  k.push(ii(48, 36, 'rltest'), ii(434, 54, 'rlconf'));
  return mk(600, 186, 'Demonstration test', k);
}
function demoCard() {
  const st = state('mech.rldemo', Object.assign({ preset: 'zero' }, DPRE.zero));
  const I = { mode: sel(st.mode, [['zero', 'Zero failures (success run)'], ['mtbf', 'MTBF with failures allowed']]), R: num(st.R, { min: 1, max: 99.99 }), C: num(st.C, { min: 1, max: 99.9 }), tm: num(st.tm, { min: 1e-6 }), tt: num(st.tt, { min: 1e-6 }), beta: num(st.beta, { min: 0.2, step: 0.1 }), mtbf: num(st.mtbf, { min: 1e-6 }), r: num(st.r, { min: 0, step: 1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = demoCalc(st);
    ctl.replaceChildren(controls(field('Test type', I.mode), field('Confidence (%)', I.C), st.mode === 'zero' ? field('Reliability to show (%)', I.R) : field('MTBF to show (h)', I.mtbf), st.mode === 'zero' ? field('Mission life (h)', I.tm) : field('Failures allowed', I.r),
      field('Test time per unit (h)', I.tt), st.mode === 'zero' ? field('Weibull shape β (known)', I.beta, 'from earlier data or the failure mode') : null));
    if (st.mode === 'zero') {
      out.replaceChildren(tiles(tile('Units to test', c.n, '', `none may fail, each for ${fmt(st.tt, 0)} h`), tile('Units at one mission life', c.base, '', `ln(1−C) ÷ ln R`), tile('Test time ratio', fmt(st.tt / st.tm, 2), '× mission', `units scale as ratio^−β`)),
        st.tt / st.tm < 1 && st.beta > 1 ? verdict('Testing shorter than the mission with wear-out (β > 1) needs many more units; testing longer (extended life test) needs far fewer.', 'warn') : null,
        note('One failure fails the test; you then learn more from the failure than the test would have shown.'));
    } else {
      out.replaceChildren(tiles(tile('Total test time', fmt(c.Ttot, 0), 'unit-hours', `MTBF × χ²(${fmt(st.C, 0)}%, ${2 * c.r + 2}) ÷ 2`), tile('Units at this test time', fmt(Math.ceil(c.units), 0), '', `${fmt(st.tt, 0)} h each`), tile('Multiple of the MTBF', fmt(c.x / 2, 2), '×', `${c.r} failure${c.r === 1 ? '' : 's'} allowed`)),
        note('Allowing failures costs test time but lowers the risk of rejecting a good design. Only valid for a constant failure rate (β = 1); failed units can be repaired and keep running.'));
    }
    fig.replaceChildren(demoSvg(st, c));
    if (st.mode === 'zero') { const rs = Array.from({ length: 60 }, (_, i) => 0.25 + i * 2.75 / 59); leg.replaceChildren(lineChart(ch.svg, [{ label: 'Units needed', pts: rs.map(r => [r, Math.log(1 - st.C / 100) / (r ** st.beta * Math.log(st.R / 100))]) }], { xlab: 'Test time ÷ mission life', ylab: 'Units on test', logy: true, H: 180, points: [{ x: st.tt / st.tm, y: c.nexact, label: 'you' }] }) || ''); }
    else { const rr = [0, 1, 2, 3, 4, 5, 6]; leg.replaceChildren(lineChart(ch.svg, [{ label: 'Test time ÷ MTBF', pts: rr.map(r => [r, chi2(st.C / 100, r) / 2]), marks: true }], { xlab: 'Failures allowed', ylab: 'Test time ÷ MTBF', ylo: 0, H: 180, points: [{ x: c.r, y: c.x / 2, label: 'you' }] }) || ''); }
  }
  bind('mech.rldemo', st, I, render); render();
  return card('Demonstration testing', 'how many parts, how long, to prove a life', presetRow('mech.rldemo', st, I, DPRE, render, 'Test plan (changes the maths)'), ctl, fig, out, ch.node, leg,
    note('Success run: R^(n·(t/T)^β) = 1 − C (Lipson extension of the binomial with β known). MTBF test: lower bound MTBF = 2T ÷ χ²(C, 2r + 2), time-terminated. Accelerated tests need a proven acceleration factor (Arrhenius, Coffin–Manson, inverse power) for the same failure mode.'));
}

function refCard() {
  return card('Reliability reference', 'Weibull shapes, terms and FMEA',
    h4('Typical Weibull shape by failure mode'),
    table(['Failure mode', 'β', 'What to do'], [['Manufacturing or assembly defects', '0.5–0.8', 'burn-in, inspection, fix the process'], ['Electronics in service, random overloads', '0.9–1.2', 'redundancy, derating; no preventive replacement'],
      ['Rolling bearings', '1.1–1.5', 'replace on condition or at B10'], ['Fatigue cracking', '2–4', 'inspection interval below the crack growth life'], ['Wear, corrosion', '2–4', 'scheduled replacement'], ['Very consistent wear-out (belts, brushes)', '3–6', 'replace at a fixed interval']]),
    h4('Terms'),
    table(['Term', 'Meaning'], [['MTBF', 'mean operating time between failures of a repaired system'], ['MTTF', 'mean time to failure of a part that is not repaired'], ['FIT', 'failures per 10⁹ device-hours (1 per million hours = 1000 FIT)'], ['B10 / L10', 'age at which 10% have failed'], ['MTTR', 'mean time to repair, including diagnosis and spares']]),
    h4('FMEA in brief'),
    list(['List each function, how it can fail (mode), the effect, and the cause.', 'Score severity S, occurrence O and detection D from 1 to 10; tackle high severity first, then high S × O, not just the largest RPN = S × O × D.', 'Actions should remove causes or add detection; rescore after.', 'MTBF of 50 000 h does not mean a unit lasts 50 000 h: with β = 1, only 37% survive that long.']),
    note('Weibull shapes are typical ranges from published reliability handbooks; use your own failure data where you have it.'));
}

$('#view-reliab')?.replaceChildren(grid(col(wbCard(), demoCard()), col(sysCard(), refCard())));
window.CMS.reliab = { wbCalc, wfit, sysCalc, demoCalc, chi2, gamma };
})();
