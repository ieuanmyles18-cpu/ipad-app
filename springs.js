/* Mechanical: Springs (Machine elements group). Helical compression springs (rate, Wahl-corrected stress, solid
   length, buckling, surge frequency and fatigue), extension springs (initial tension and hook stress), torsion springs
   and a reference card. Wire strength from Rm = A / d^m (Shigley Table 10-4). First estimates: confirm with the spring
   maker, EN 13906 or the SMI handbook for a real design. */
(() => {
'use strict';
const MO = window.CMS.mo;
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff', WIRE = '#9fb3cc';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s || 10.5, h: 1 })];
}
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const MATK = new Set(['wire', 'A', 'mexp', 'G', 'E', 'rho']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets sizes and loads; wire material is chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const sfCol = s => s >= 1.3 ? 'good' : s >= 1 ? 'warn' : 'bad';

// wire: name, A (MPa·mm^m), m, G (MPa), E (MPa), density (kg/m³)
const WIRES = {
  music: ['Music wire (EN 10270-1 DH)', 2211, 0.145, 81700, 206000, 7850], oil: ['Oil-tempered (EN 10270-2)', 1855, 0.187, 77200, 203000, 7850],
  hd: ['Hard-drawn (EN 10270-1 SL/SM)', 1783, 0.190, 80000, 203000, 7850], crv: ['Chrome-vanadium (valve springs)', 2005, 0.168, 77200, 203000, 7850],
  crsi: ['Chrome-silicon (high stress)', 1974, 0.108, 77200, 203000, 7850], ss: ['Stainless 1.4310 / 302', 1867, 0.146, 69000, 193000, 7900],
  pb: ['Phosphor bronze CuSn6', 1000, 0.028, 41400, 103000, 8860], custom: ['Type the values below'],
};
const Rm = (s, d) => s.A / d ** s.mexp;
const wahl = C => (4 * C - 1) / (4 * C - 4) + 0.615 / C;
const ENDS = { cg: ['Closed and ground', 2, 0], c: ['Closed, not ground', 2, 1], og: ['Open and ground', 1, 0], o: ['Open, not ground', 0, 1] }; // extra inactive coils, extra wire in the solid stack
const SEATS = { ff: ['Both ends flat on parallel plates', 0.5], fp: ['One flat end, one pivoted', 0.707], pp: ['Both ends pivoted', 1], fc: ['One end fixed, one free', 2] };

// ---------- compression ----------
function compCalc(s) {
  const d = s.d, D = s.D, na = s.na, C = D / d, K = wahl(C), G = s.G, k = G * d ** 4 / (8 * D ** 3 * na); // N/mm
  const e = ENDS[s.ends] || ENDS.cg, nt = na + e[1], Ls = (nt + e[2]) * d, rm = Rm(s, d), Ssy = 0.45 * rm, Ssu = 0.67 * rm;
  const x1 = s.L0 - s.L1, x2 = s.L0 - s.L2, F1 = k * x1, F2 = k * x2, Fs = k * (s.L0 - Ls), tau = F => K * 8 * F * D / (Math.PI * d ** 3);
  const t1 = tau(F1), t2 = tau(F2), ts = tau(Fs), ta = (t2 - t1) / 2, tm = (t2 + t1) / 2;
  // fatigue: Zimmerli unpeened (or peened) endurance with Gerber
  const Sa = s.peen === 'yes' ? 398 : 241, Sm = s.peen === 'yes' ? 534 : 379, Sse = Sa / (1 - (Sm / Ssu) ** 2);
  const nf = ta <= 0 ? Infinity : tm <= 0 ? Sse / ta : 0.5 * (Ssu / tm) ** 2 * (ta / Sse) * (-1 + Math.sqrt(1 + (2 * tm * Sse / (Ssu * ta)) ** 2));
  const nu = (SEATS[s.seat] || SEATS.ff)[1], slender = s.L0 / D, stable = s.L0 < 2.63 * D / nu;
  const m = Math.PI ** 2 * d ** 2 * D * na * s.rho / 4 * 1e-9, f = 0.5 * Math.sqrt(k * 1000 / m); // kg, Hz (fixed–fixed)
  const clash = (s.L2 - Ls) / (x2 || 1); // fractional clash allowance
  return { C, K, k, nt, Ls, rm, Ssy, Ssu, x1, x2, F1, F2, Fs, t1, t2, ts, ta, tm, Sse, nf, ns: Ssy / ts, n2: Ssy / t2, slender, stable, nu, m, f, clash, Do: D + d, Di: D - d, pitch: (s.L0 - (e[2] + e[1]) * d) / na };
}
const CPRE = {
  valve: { name: 'Engine valve spring', d: 4.2, D: 28, na: 5.5, L0: 52, L1: 42, L2: 32, ends: 'cg', seat: 'ff', peen: 'yes', fr: 50 },
  push: { name: 'Push-button return', d: 0.6, D: 6, na: 8, L0: 18, L1: 15, L2: 11, ends: 'cg', seat: 'ff', peen: 'no', fr: 0 },
  clamp: { name: 'Fixture clamp', d: 2.5, D: 18, na: 9, L0: 60, L1: 50, L2: 40, ends: 'cg', seat: 'ff', peen: 'no', fr: 0 },
  die: { name: 'Heavy press return', d: 6, D: 38, na: 7, L0: 110, L1: 95, L2: 80, ends: 'cg', seat: 'ff', peen: 'yes', fr: 5 },
  long: { name: 'Long spring on a rod', d: 1.5, D: 12, na: 30, L0: 90, L1: 70, L2: 55, ends: 'c', seat: 'pp', peen: 'no', fr: 0 },
};
function compCard() {
  const st = state('mech.spc', Object.assign({ preset: 'clamp', wire: 'music', A: 2211, mexp: 0.145, G: 81700, E: 206000, rho: 7850 }, CPRE.clamp));
  const I = { wire: sel(st.wire, Object.entries(WIRES).map(([k, v]) => [k, v[0]])), A: num(st.A, { min: 100 }), mexp: num(st.mexp, { min: 0, max: 0.5 }), G: num(st.G, { min: 1000 }),
    d: num(st.d, { min: 0.05 }), D: num(st.D, { min: 0.3 }), na: num(st.na, { min: 1 }), L0: num(st.L0, { min: 0.5 }), L1: num(st.L1, { min: 0 }), L2: num(st.L2, { min: 0 }),
    ends: sel(st.ends, Object.entries(ENDS).map(([k, v]) => [k, v[0]])), seat: sel(st.seat, Object.entries(SEATS).map(([k, v]) => [k, v[0]])), peen: sel(st.peen, [['no', 'Not shot-peened'], ['yes', 'Shot-peened']]), fr: num(st.fr, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = compCalc(st);
    ctl.replaceChildren(controls(field('Wire material', I.wire), field('Strength constant A (MPa·mm^m)', I.A, 'Rm = A ÷ d^m'), field('Exponent m', I.mexp), field('Shear modulus G (MPa)', I.G),
      field('Wire diameter d (mm)', I.d), field('Mean coil diameter D (mm)', I.D, 'outside Ø − d'), field('Active coils', I.na), field('Ends', I.ends), field('Free length L0 (mm)', I.L0), field('Fitted length L1 (mm)', I.L1, 'preload'), field('Working length L2 (mm)', I.L2, 'fully compressed in use'),
      field('Seating (buckling)', I.seat), field('Surface', I.peen), field('Running frequency (Hz)', I.fr, 'for surge; 0 = static')));
    const ok = st.L1 <= st.L0 && st.L2 <= st.L1;
    out.replaceChildren(tiles(tile('Rate', fmt(c.k, c.k < 10 ? 3 : 1), 'N/mm', 'G·d⁴ ÷ (8·D³·na)'), tile('Force at L1 / L2', `${fmt(c.F1, c.F2 < 100 ? 1 : 0)} / ${fmt(c.F2, c.F2 < 100 ? 1 : 0)}`, 'N'), tile('Spring index C', fmt(c.C, 1), '', 'D ÷ d, aim 4–12'),
      tile('Stress at L2', fmt(c.t2, 0), 'MPa', `Wahl K ${fmt(c.K, 2)}`), tile('Allowable (static)', fmt(c.Ssy, 0), 'MPa', `0.45·Rm; Rm ${fmt(c.rm, 0)} MPa`), tile('Solid length', fmt(c.Ls, 1), 'mm', `${fmt(c.nt, 1)} coils in total`),
      tile('Safety at solid', fmt(c.ns, 2), '', 'never takes a set if ≥ 1'), tile('Fatigue safety', Number.isFinite(c.nf) ? fmt(c.nf, 2) : '∞', '', `Zimmerli, Gerber; ${st.peen === 'yes' ? 'peened' : 'unpeened'}`), tile('Surge frequency', fmt(c.f, 0), 'Hz', 'both ends fixed'), tile('Outside / inside Ø', `${fmt(c.Do, 2)} / ${fmt(c.Di, 2)}`, 'mm', 'grows slightly when compressed')),
      !ok ? verdict('Lengths must go L0 ≥ L1 ≥ L2.', 'bad') : null,
      st.L2 <= c.Ls ? verdict(`Goes solid: the working length ${fmt(st.L2, 1)} mm is at or below the solid length ${fmt(c.Ls, 1)} mm.`, 'bad') : c.clash < 0.1 ? verdict(`Only ${fmt(st.L2 - c.Ls, 1)} mm before solid: keep at least 10–15% of the stroke as clash allowance.`, 'warn') : null,
      c.n2 < 1 ? verdict(`Overstressed at L2: ${fmt(c.t2, 0)} MPa against ${fmt(c.Ssy, 0)} MPa allowed. Thicker wire, bigger D or more coils.`, 'bad') : c.ns < 1 ? verdict('Takes a permanent set if pressed solid: allowable for a fitted spring only if it can never reach solid, otherwise preset (scrag) it or lower the stress.', 'warn') : null,
      st.fr > 0 && c.nf < 1.2 ? verdict(`Fatigue safety ${fmt(c.nf, 2)}: aim for 1.2–1.5 for long life. Shot peening raises the endurance limit by about 60%.`, c.nf < 1 ? 'bad' : 'warn') : null,
      !c.stable ? verdict(`May buckle: L0/D = ${fmt(c.slender, 1)} is over ${fmt(2.63 / c.nu, 1)} for this seating. Guide it on a rod or in a tube, or shorten it.`, 'warn') : null,
      c.C < 4 ? verdict(`Index ${fmt(c.C, 1)} is under 4: hard to coil and highly stressed on the inside.`, 'warn') : c.C > 12 ? note(`Index ${fmt(c.C, 1)} is over 12: the spring tangles and its diameter varies.`) : null,
      st.fr > 0 && c.f < 13 * st.fr ? verdict(`Surge ${fmt(c.f, 0)} Hz is under 13 × the running frequency: coils can resonate. Raise it with fewer coils or a smaller D.`, 'warn') : null);
    fig.replaceChildren(compSvg(st, c));
    const xs = Array.from({ length: 21 }, (_, i) => i * (st.L0 - c.Ls) / 20);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Force', pts: xs.map(x => [x, c.k * x]) }], { xlab: 'Deflection (mm)', ylab: 'Force (N)', unit: 'N', ylo: 0, H: 170,
      hlines: [{ y: c.Ssy * Math.PI * st.d ** 3 / (8 * c.K * st.D), label: 'stress limit', color: AMBER, left: true }], points: [{ x: c.x1, y: c.F1, label: 'L1' }, { x: c.x2, y: c.F2, label: 'L2' }, { x: st.L0 - c.Ls, y: c.Fs, label: 'solid' }] }) || '');
  }
  I.wire.addEventListener('change', () => { const W = WIRES[I.wire.value]; if (W[1]) [['A', W[1]], ['mexp', W[2]], ['G', W[3]], ['E', W[4]], ['rho', W[5]]].forEach(([k, v]) => { st[k] = v; if (I[k]) I[k].value = v; }); });
  for (const k of ['A', 'mexp', 'G']) I[k].addEventListener('input', () => { st.wire = 'custom'; I.wire.value = 'custom'; });
  bind('mech.spc', st, I, render); render();
  return card('Compression spring', 'rate, stress, solid length, buckling and fatigue', presetRow('mech.spc', st, I, CPRE, render), ctl, fig, out, h4('Force against deflection'), ch.node, leg,
    note('Rate k = G·d⁴ ÷ (8·D³·na). Stress τ = K·8FD ÷ (πd³), with the Wahl factor K = (4C − 1)/(4C − 4) + 0.615/C. Wire strength Rm = A ÷ d^m (thinner wire is stronger); static allowable 0.45·Rm with set not removed. Fatigue uses the Zimmerli endurance (241/379 MPa unpeened, 398/534 peened) with a Gerber line. Buckling: stable when L0 < 2.63·D/ν.'));
}
function coil(x0, x1, cy, R, n, wire, col = WIRE) { // side view of a helical spring: front strokes bold, back strokes faint
  const k = [], N = Math.max(2, Math.round(n)), p = (x1 - x0) / N;
  for (let i = 0; i < N; i++) {
    const a = x0 + i * p;
    k.push(ln(a + p / 2, cy + R, a + p, cy - R, { c: col, w: wire * 0.6 }), ln(a, cy - R, a + p / 2, cy + R, { c: col, w: wire }));
  }
  return k;
}
function compSvg(st, c) {
  const k = [title(16, 18, 'Free, fitted, working and solid lengths')], xs = 330 / st.L0, R = Math.max(7, Math.min(15, st.D / 2 * xs)), w = Math.max(1.4, Math.min(4, st.d * xs * 0.8));
  const x0 = 110, rows = [['free L0', st.L0, 0], ['fitted L1', st.L1, c.F1], ['working L2', st.L2, c.F2], ['solid', c.Ls, c.Fs]];
  rows.forEach(([lab, L, F], i) => {
    const cy = 56 + i * 46, x1 = x0 + Math.max(4, L) * xs, n = Math.min(Math.round(st.na + 2), Math.max(2, Math.floor((x1 - x0) / Math.max(2, w * 1.1))));
    const plate = ln(x1 + 4, cy - R - 5, x1 + 4, cy + R + 5, { c: STEEL, w: 3 }), cl = coil(x0, x1, cy, R, n, w, i === 3 ? (st.L2 <= c.Ls ? RED : AMBER) : WIRE);
    k.push(ln(x0 - 4, cy - R - 5, x0 - 4, cy + R + 5, { c: STEEL, w: 3 }));
    // the fitted spring works through its stroke: pressed from L1 to L2 and released, again and again
    const f = i === 1 && st.L1 > st.L2 && st.L2 > 0 ? Math.max(4, st.L2) / Math.max(4, st.L1) : 1;
    if (f < 1 && !MO.still()) { const gs = sv('g', {}, sv('g', { transform: `translate(${-x0} 0)` }, ...cl)); gs.append(sv('animateTransform', { attributeName: 'transform', type: 'scale', values: `1 1;${f.toFixed(4)} 1;1 1`, keyTimes: '0;0.45;1', calcMode: 'spline', keySplines: '0.4 0 0.2 1;0.4 0 0.2 1', dur: '2.4s', repeatCount: 'indefinite' }));
      k.push(sv('g', { transform: `translate(${x0} 0)` }, gs), MO.tug(plate, -(x1 - x0) * (1 - f), 0, 2.4)); }
    else k.push(...cl, plate);
    k.push(T(x0 - 14, cy + 4, lab, { a: 'end', s: 10.5, c: INK }), T(x1 + 14, cy - 2, `${fmt(L, 1)} mm`, { a: 'start', s: 10, c: INK, h: 1 }), T(x1 + 14, cy + 12, i ? `${fmt(F, F < 100 ? 1 : 0)} N` : '0 N', { a: 'start', s: 10, h: 1 }));
  });
  k.push(...dimL(x0, 236, x0 + st.L0 * xs, 236, `stroke L1 → L2: ${fmt(st.L1 - st.L2, 1)} mm`, { ly: 230 }));
  k.push(ii(x0 + 26, 56 - R - 12, 'spwire'), ii(x0 + c.Ls * xs + 70, 194 + 14, 'spsolid'));
  return mk(600, 252, 'Compression spring lengths', k);
}

// ---------- extension ----------
function extCalc(s) {
  const d = s.d, D = s.D, C = D / d, K = wahl(C), k = s.G * d ** 4 / (8 * D ** 3 * s.na), F = s.Fi + k * s.x, rm = Rm(s, d);
  const ti = 8 * s.Fi * D / (Math.PI * d ** 3), tiRange = [33500 / Math.exp(0.105 * C) - 1000 * (4 - (C - 3) / 6.5), 33500 / Math.exp(0.105 * C) + 1000 * (4 - (C - 3) / 6.5)].map(v => v * 0.006895);
  const tb = K * 8 * F * D / (Math.PI * d ** 3), C1 = C, K1 = (4 * C1 ** 2 - C1 - 1) / (4 * C1 * (C1 - 1)), sA = F * (K1 * 16 * D / (Math.PI * d ** 3) + 4 / (Math.PI * d ** 2));
  const L0 = (s.na + 1) * d + 2 * (D - d); // body plus two full loops
  return { C, K, k, F, rm, ti, tiRange, tb, sA, nb: 0.45 * rm / tb, nh: 0.75 * rm / sA, L0 };
}
function extCard() {
  const st = state('mech.spe', { wire: 'music', A: 2211, mexp: 0.145, G: 81700, d: 1.6, D: 12, na: 24, Fi: 15, x: 25 });
  const I = { wire: sel(st.wire, Object.entries(WIRES).map(([k, v]) => [k, v[0]])), A: num(st.A, { min: 100 }), mexp: num(st.mexp, { min: 0 }), G: num(st.G, { min: 1000 }), d: num(st.d, { min: 0.05 }), D: num(st.D, { min: 0.3 }), na: num(st.na, { min: 1 }), Fi: num(st.Fi, { min: 0 }), x: num(st.x, { min: 0 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    const c = extCalc(st);
    ctl.replaceChildren(controls(field('Wire material', I.wire), field('Wire diameter d (mm)', I.d), field('Mean coil diameter D (mm)', I.D), field('Body coils', I.na), field('Initial tension Fi (N)', I.Fi, 'force before it starts to stretch'), field('Extension in use (mm)', I.x)));
    out.replaceChildren(tiles(tile('Rate', fmt(c.k, c.k < 10 ? 3 : 1), 'N/mm'), tile('Force at extension', fmt(c.F, 1), 'N', 'Fi + k·x'), tile('Body stress', fmt(c.tb, 0), 'MPa', `safety ${fmt(c.nb, 2)}`), tile('Hook bending stress', fmt(c.sA, 0), 'MPa', `safety ${fmt(c.nh, 2)} (0.75·Rm)`),
      tile('Initial tension stress', fmt(c.ti, 0), 'MPa', `easy to wind ${fmt(c.tiRange[0], 0)}–${fmt(c.tiRange[1], 0)} MPa`), tile('Length inside hooks', fmt(c.L0, 1), 'mm', 'body + two full loops')),
      verdict(c.nh < 1 || c.nb < 1 ? 'Overstressed: thicker wire or larger hook radius.' : c.nh < c.nb ? `The hook is the weak point (safety ${fmt(c.nh, 2)}): most extension springs break at the hook.` : `Safety ${fmt(Math.min(c.nb, c.nh), 2)}.`, sfCol(Math.min(c.nb, c.nh))),
      c.ti < c.tiRange[0] || c.ti > c.tiRange[1] ? note('Initial tension is outside the range easily wound for this index: check with the spring maker.') : null);
  }
  I.wire.addEventListener('change', () => { const W = WIRES[I.wire.value]; if (W[1]) [['A', W[1]], ['mexp', W[2]], ['G', W[3]]].forEach(([k, v]) => { st[k] = v; I[k].value = v; }); render(); });
  bind('mech.spe', st, I, render); render();
  return card('Extension spring', 'initial tension, body and hook stress', ctl, out,
    note('Force = initial tension + k·x. The hook bends: σA = F·[K1·16D ÷ (πd³) + 4 ÷ (πd²)], K1 = (4C² − C − 1) ÷ (4C(C − 1)). Use a safety device where a broken extension spring could release a load: extension springs fail without warning, compression springs keep some load.'));
}

// ---------- torsion ----------
function torCalc(s) {
  const d = s.d, D = s.D, C = D / d, k = d ** 4 * s.E / (10.8 * D * s.na) / 360, M = k * s.th / 1000, Ki = (4 * C ** 2 - C - 1) / (4 * C * (C - 1)), sig = Ki * 32 * M * 1000 / (Math.PI * d ** 3), rm = Rm(s, d); // k N·mm per degree, M N·m
  const Dp = D * s.na / (s.na + s.th / 360); // mean diameter when wound up
  return { C, k, M, Ki, sig, rm, sf: 0.78 * rm / sig, Dp, Dip: Dp - d };
}
function torCard() {
  const st = state('mech.spt', { wire: 'music', A: 2211, mexp: 0.145, E: 206000, d: 2, D: 16, na: 6.25, th: 90, arbor: 10 });
  const I = { wire: sel(st.wire, Object.entries(WIRES).map(([k, v]) => [k, v[0]])), d: num(st.d, { min: 0.05 }), D: num(st.D, { min: 0.3 }), na: num(st.na, { min: 1 }), th: num(st.th, { min: 0 }), arbor: num(st.arbor, { min: 0 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    const c = torCalc(st);
    ctl.replaceChildren(controls(field('Wire material', I.wire), field('Wire diameter d (mm)', I.d), field('Mean coil diameter D (mm)', I.D), field('Body turns', I.na), field('Wind-up angle (°)', I.th), field('Arbor (pin) diameter (mm)', I.arbor)));
    out.replaceChildren(tiles(tile('Rate', fmt(c.k, c.k < 10 ? 2 : 1), 'N·mm/°', 'd⁴E ÷ (10.8·D·N) per turn'), tile('Torque at the angle', fmt(c.M, c.M < 1 ? 3 : 2), 'N·m'), tile('Bending stress', fmt(c.sig, 0), 'MPa', `Ki ${fmt(c.Ki, 2)}, safety ${fmt(c.sf, 2)}`), tile('Inside Ø when wound', fmt(c.Dip, 2), 'mm', `free ${fmt(st.D - st.d, 2)} mm`)),
      verdict(c.sf < 1 ? 'Overstressed: thicker wire or more turns.' : `Safety ${fmt(c.sf, 2)} against 0.78·Rm.`, sfCol(c.sf)),
      st.arbor > 0.9 * c.Dip ? verdict(`Binds on the arbor: the coils close to ${fmt(c.Dip, 2)} mm inside; keep the pin under about 90% of that (${fmt(0.9 * c.Dip, 2)} mm).`, 'bad') : null);
  }
  I.wire.addEventListener('change', () => { const W = WIRES[I.wire.value]; if (W[1]) [['A', W[1]], ['mexp', W[2]], ['E', W[4]]].forEach(([k, v]) => { st[k] = v; }); store.set('mech.spt', st); render(); });
  bind('mech.spt', st, I, render); render();
  return card('Torsion spring', 'torque, bending stress and wind-up', ctl, out,
    note('Rate per turn k = d⁴E ÷ (10.8·D·N) (the 10.8 allows for coil friction). Stress σ = Ki·32M ÷ (πd³) on the inside of the coil. Always load a torsion spring so it winds up (diameter closes), never unwinds, and support it on a pin.'));
}

// ---------- reference ----------
function refCard() {
  return card('Spring reference', 'wire, ends and good practice',
    h4('Wire materials'),
    table(['Wire', 'Rm at 2 mm (MPa)', 'G (GPa)', 'Max temperature', 'Use'], Object.entries(WIRES).filter(([k]) => k !== 'custom').map(([, w]) => [w[0], fmt(w[1] / 2 ** w[2], 0), fmt(w[3] / 1000, 1), { 'Music wire (EN 10270-1 DH)': '120 °C', 'Oil-tempered (EN 10270-2)': '150 °C', 'Hard-drawn (EN 10270-1 SL/SM)': '120 °C', 'Chrome-vanadium (valve springs)': '220 °C', 'Chrome-silicon (high stress)': '250 °C', 'Stainless 1.4310 / 302': '260 °C', 'Phosphor bronze CuSn6': '90 °C' }[w[0]], { 'Music wire (EN 10270-1 DH)': 'small high-quality springs', 'Oil-tempered (EN 10270-2)': 'general, larger wire', 'Hard-drawn (EN 10270-1 SL/SM)': 'low cost, static', 'Chrome-vanadium (valve springs)': 'fatigue and shock', 'Chrome-silicon (high stress)': 'highest stress, shock', 'Stainless 1.4310 / 302': 'corrosion, food', 'Phosphor bronze CuSn6': 'electrical contacts, non-magnetic' }[w[0]]])),
    h4('Compression spring ends'),
    table(['Ends', 'Total coils', 'Solid length', 'Notes'], [['Closed and ground', 'na + 2', 'nt·d', 'square, stands upright; most common'], ['Closed, not ground', 'na + 2', '(nt + 1)·d', 'cheaper; for thin wire'], ['Open and ground', 'na + 1', 'nt·d', 'rare'], ['Open, not ground', 'na', '(nt + 1)·d', 'cheapest; tilts under load']]),
    h4('Design rules'),
    list(['Spring index C = D/d between 4 and 12 (6–9 is easiest to make).', 'Use 15–85% of the available deflection; keep 10–15% before solid.', 'Free length over about 4 × D needs a guide rod or tube to stop buckling (allow 10% clearance).',
      'Shot peening adds about 60% to fatigue strength; presetting (scragging) removes set by pressing solid once.', 'Specify two forces at two lengths, the outside or inside diameter limit and the wire material; let the maker set coils and free length.', 'Hot springs relax: above about 120 °C for carbon steel use chrome-silicon, stainless or Inconel.']),
    note('Wire strength constants from Shigley\'s Mechanical Engineering Design, Table 10-4; design practice from EN 13906-1 and the SMI handbook.'));
}

$('#view-springs')?.replaceChildren(grid(col(compCard(), torCard()), col(extCard(), refCard())));
window.CMS.springs = { compCalc, extCalc, torCalc, wahl, Rm };
})();
