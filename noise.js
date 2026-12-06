/* Mechanical › Structures › Acoustics & noise: adding sound levels and how they fall with distance (point source outdoors,
   in a room with absorption, or a line source), daily noise exposure LEX,8h against the action values with hearing
   protection, and what a barrier or an enclosure (mass law, absorption and leaks) takes off. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow, dB, undB, sect } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);

U.infoDefs({
  nssrc: { t: 'Sound power level Lw', d: 'The acoustic power a machine radiates, in dB re 1 pW. It does not depend on where you stand.', use: 'Data sheets give Lw (or Lp at 1 m). Two equal sources add 3 dB; ten equal sources add 10 dB.' },
  nsrec: { t: 'Sound pressure level Lp', d: 'What a microphone or ear hears at one place, in dB re 20 µPa. It depends on distance and the room.', use: 'A-weighted dB(A) follows the ear\'s sensitivity and is used for hearing risk.' },
  nsdist: { t: 'Fall-off with distance', d: 'Outdoors a point source loses 6 dB per doubling of distance (inverse square); a long line source 3 dB.', use: 'In a room the level stops falling once the reverberant sound dominates: past that distance, only absorption helps.' },
  nsroom: { t: 'Room absorption', d: 'Room constant R = Sα ÷ (1 − α) from the surface area S and average absorption coefficient α.', use: 'Doubling the absorption lowers the reverberant level 3 dB. Bare concrete and steel α ≈ 0.02–0.05; acoustic panels 0.6–0.9.' },
  nsday: { t: 'Daily exposure LEX,8h', d: 'The steady level that would give the same sound energy over 8 hours as the real day.', use: 'Every 3 dB more halves the time allowed. 85 dB(A) for 8 h equals 88 dB(A) for 4 h.' },
  nsprot: { t: 'Hearing protection', d: 'Ear muffs or plugs rated by SNR (single number rating).', use: 'In practice they give less than the label: take 4 dB off the SNR. Aim for 70–80 dB(A) at the ear; too much protection isolates people.' },
  nsbar: { t: 'Barrier', d: 'A solid screen that breaks the line of sight; sound bends over the top, more easily at low frequency.', use: 'Works when close to the source or the listener, solid (10 kg/m² or more) and well past the line of sight. 5–15 dB is typical, about 20 dB at most.' },
  nsenc: { t: 'Enclosure', d: 'A box around the machine: its walls block sound by mass, absorbent lining stops it building up inside.', use: 'Gaps and openings dominate: 1% open area limits it to about 20 dB whatever the walls are. Seal, and use lined ducts for air.' },
});

// a machine on a skid (motor, fan grille), humming; and a person, optionally in ear defenders
function machine(cx, by, sc = 1) {
  const w = 46 * sc, h = 34 * sc, x = cx - w / 2, y = by - h, gx = x + w * 0.72, gy = y + h * 0.44;
  const g = sv('g', {}, rect(x - 4 * sc, by - 4 * sc, w + 8 * sc, 4 * sc, '#3a4556'), rect(x, y, w, h - 4 * sc, '#56657c', { s: '#aab6c6', sw: 1, rx: 3 * sc }), rect(x + 4 * sc, y + 5 * sc, w * 0.4, h - 14 * sc, '#3f4b5e', { rx: 2 * sc }),
    ...[0, 1, 2].map(i => ln(x + 7 * sc, y + (9 + i * 6) * sc, x + w * 0.4, y + (9 + i * 6) * sc, { c: '#2a313c', w: 1.2 })), sv('circle', { cx: gx, cy: gy, r: 9 * sc, fill: '#1d232c', stroke: '#aab6c6', 'stroke-width': 1 }), MO.rotor(gx, gy, 7 * sc, '#8d99ab', { blades: 5, dur: 0.4 }));
  return MO.sway(g, 0.7, 0, 0.2, { mode: 'linear' });
}
function person(x, fy, sc = 1, muffs = false) {
  const c = '#c9d2de', hy = fy - 58 * sc, out = [sv('circle', { cx: x, cy: hy, r: 7 * sc, fill: c }), path(`M${x} ${fy - 49 * sc} L${x} ${fy - 22 * sc} M${x} ${fy - 22 * sc} L${x - 7 * sc} ${fy} M${x} ${fy - 22 * sc} L${x + 7 * sc} ${fy} M${x - 11 * sc} ${fy - 30 * sc} L${x} ${fy - 45 * sc} L${x + 11 * sc} ${fy - 30 * sc}`, { c, w: 4.5 * sc })];
  if (muffs) out.push(path(`M${x - 8 * sc} ${hy} A8.5 ${9 * sc} 0 0 1 ${x + 8 * sc} ${hy}`, { c: C.AMBER, w: 2 * sc }), rect(x - 10 * sc, hy - 3 * sc, 4 * sc, 8 * sc, C.AMBER, { rx: 1.5 * sc }), rect(x + 6 * sc, hy - 3 * sc, 4 * sc, 8 * sc, C.AMBER, { rx: 1.5 * sc }));
  return out;
}

// ---------- levels and distance ----------
const LPRE = {
  free: { name: 'Outdoors, point source', mode: 'free', list: '92 88 85', r: 10, Q: 2, S: 600, a: 0.1 },
  room: { name: 'In a room (reverberant)', mode: 'room', list: '92 88 85', r: 10, Q: 2, S: 600, a: 0.1 },
  line: { name: 'Line source (conveyor, road, pipe)', mode: 'line', list: '85', r: 10, Q: 2, S: 600, a: 0.1 },
};
const nums = t => String(t).split(/[\s,;]+/).map(Number).filter(Number.isFinite);
function lvlCalc(s) {
  const Ls = nums(s.list), Lw = Ls.length ? dB(Ls.reduce((a, L) => a + undB(L), 0)) : -Infinity, Rc = s.S * s.a / (1 - Math.min(0.99, s.a));
  const at = r => s.mode === 'free' ? Lw + dB(s.Q / (4 * Math.PI * r * r)) : s.mode === 'room' ? Lw + dB(s.Q / (4 * Math.PI * r * r) + 4 / Rc) : Lw - dB(2 * Math.PI * r) ; // line: Lw per metre
  const rc = s.mode === 'room' ? Math.sqrt(s.Q * Rc / (16 * Math.PI)) : NaN; // where direct = reverberant
  return { Ls, Lw, Rc, at, Lp: at(s.r), rc, Lp1: at(1) };
}
function lvlSvg(s, c) {
  const k = [title(16, 18, s.mode === 'room' ? 'In a room the reflections add a floor' : s.mode === 'line' ? 'A line source spreads as a cylinder' : 'A point source spreads as a sphere')];
  const sx = 70, y = 110, rx = 360, still = MO.still();
  if (s.mode === 'room') k.push(rect(30, 34, 400, 150, 'none', { s: '#5b6676', sw: 2 }), T(36, 178, `room: S ${s.S} m², α ${s.a}`, { a: 'start', s: 9.5 }));
  if (s.mode === 'line') k.push(rect(sx - 6, 40, 12, 140, '#56657c', { s: C.STEEL }));
  else k.push(machine(sx, y + 16, 0.9));
  k.push(T(sx, s.mode === 'line' ? 194 : y + 30, `Lw ${fmt(c.Lw, 1)} dB`, { s: 10, c: C.INK }));
  // expanding wavefronts, clipped to the drawing area
  const cid = 'nsw' + Math.random().toString(36).slice(2, 8), wg = sv('g', { 'clip-path': `url(#${cid})` }); k.push(sv('defs', {}, sv('clipPath', { id: cid }, sv('rect', { x: 26, y: 30, width: 408, height: 158 }))), wg);
  for (let i = 0; i < 4; i++) { const w = s.mode === 'line' ? sv('rect', { x: sx, y: 40, width: 10, height: 140, rx: 4, fill: 'none', stroke: '#9fd3ff', 'stroke-width': 1.4 }) : sv('circle', { cx: sx, cy: y, r: 20, fill: 'none', stroke: '#9fd3ff', 'stroke-width': 1.4 });
    if (!still) { const begin = `${-i * 0.75}s`; if (s.mode === 'line') w.append(sv('animate', { attributeName: 'width', values: '10;280', dur: '3s', begin, repeatCount: 'indefinite' })); else w.append(sv('animate', { attributeName: 'r', values: '20;290', dur: '3s', begin, repeatCount: 'indefinite' })); w.append(sv('animate', { attributeName: 'stroke-opacity', values: '0.9;0', dur: '3s', begin, repeatCount: 'indefinite' })); }
    else if (s.mode !== 'line') w.setAttribute('r', 40 + i * 60);
    wg.append(w); }
  if (s.mode === 'room' && !still) for (const [x1, y1, x2, y2] of [[sx, y, 200, 34], [200, 34, 330, 184], [sx, y, 160, 184], [160, 184, rx, y]]) k.push(...MO.dots(`M${x1} ${y1} L${x2} ${y2}`, { n: 1, dur: 1.6, r: 2, c: '#9fd3ff', op: 0.6 }));
  // listener with a level meter
  k.push(...person(rx, y + 26, 0.85), ...dimL(sx + 22, y + 46, rx, y + 46), T((sx + rx) / 2, y + 60, `${s.r} m`, { s: 10, c: C.INK }));
  const lv = Math.max(0, Math.min(1, (c.Lp - 40) / 70)), bar = rect(rx + 24, y + 22 - 60 * lv, 10, 60 * lv, c.Lp >= 85 ? C.RED : c.Lp >= 80 ? C.AMBER : C.GREEN);
  k.push(rect(rx + 24, y - 38, 10, 60, '#1d232c', { s: '#39424f' }), MO.pulse(bar, 1.2), T(rx + 40, y - 26, `${fmt(c.Lp, 1)} dB`, { a: 'start', s: 11, c: C.INK, w: 600 }));
  k.push(...results(450, 44, [['sources combined', `${fmt(c.Lw, 1)} dB`], ['at the listener', `${fmt(c.Lp, 1)} dB`, c.Lp >= 85 ? C.RED : c.Lp >= 80 ? C.AMBER : C.GREEN], s.mode === 'room' ? ['room critical distance', `${fmt(c.rc, 1)} m`] : ['at 1 m', `${fmt(c.Lp1, 1)} dB`]]));
  k.push(ii(sx + 14, y - 34, 'nssrc'), ii(rx + 12, y - 40, 'nsrec'), ii((sx + rx) / 2 + 30, y + 36, 'nsdist'));
  if (s.mode === 'room') k.push(ii(410, 42, 'nsroom'));
  return mk(600, 200, 'Sound levels and distance', k);
}
function lvlCard() {
  const st = state('mech.nslvl', Object.assign({ preset: 'free' }, LPRE.free));
  const I = { mode: sel(st.mode, [['free', 'Point source, open air'], ['room', 'Point source in a room'], ['line', 'Line source, open air']]), list: el('textarea', { rows: 2, placeholder: 'sound power levels in dB, separated by spaces' }), r: num(st.r, { min: 0.1 }), Q: sel(String(st.Q), [['1', 'In free space (Q 1)'], ['2', 'On the floor (Q 2)'], ['4', 'Floor and a wall (Q 4)'], ['8', 'In a corner (Q 8)']]), S: num(st.S, { min: 1 }), a: num(st.a, { min: 0.01, max: 0.99, step: 0.05 }) };
  I.list.value = st.list;
  I.Q.addEventListener('change', () => { st.Q = +I.Q.value; window.CMS.store.set('mech.nslvl', st); render(); });
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    st.Q = +st.Q; const c = lvlCalc(st);
    ctl.replaceChildren(controls(field('Situation', I.mode), field('Distance to the listener (m)', I.r), st.mode !== 'line' ? field('Where the source sits', I.Q) : null, st.mode === 'room' ? field('Room surface area (m²)', I.S) : null, st.mode === 'room' ? field('Average absorption α', I.a) : null),
      field(st.mode === 'line' ? 'Sound power per metre of line (dB)' : 'Sound power levels Lw (dB)', I.list, `${c.Ls.length} source${c.Ls.length === 1 ? '' : 's'}`));
    if (!c.Ls.length) { out.replaceChildren(verdict('Enter at least one level.', 'warn')); return; }
    out.replaceChildren(tiles(tile('Combined Lw', fmt(c.Lw, 1), 'dB', '10 log Σ 10^(L/10)'), tile('Level at the listener', fmt(c.Lp, 1), 'dB', `at ${st.r} m`), tile('Twice as far', fmt(c.at(st.r * 2) - c.Lp, 1), 'dB', st.mode === 'room' ? 'less once reverberant' : st.mode === 'line' ? '−3 dB per doubling' : '−6 dB per doubling'),
      st.mode === 'room' ? tile('Critical distance', fmt(c.rc, 1), 'm', 'beyond it the room dominates') : null),
      c.Ls.length > 1 ? note(`Removing the loudest source alone takes it to ${fmt(dB(c.Ls.slice().sort((a, b) => b - a).slice(1).reduce((a, L) => a + undB(L), 0)), 1)} dB: always quieten the loudest first.`) : null,
      st.mode === 'room' && st.r > c.rc * 1.5 ? note('Most of what the listener hears is reflected sound: absorbent panels on the ceiling and walls help more than moving further away.') : null);
    fig.replaceChildren(lvlSvg(st, c));
    const rs = Array.from({ length: 60 }, (_, i) => 10 ** (-0.3 + i * 2.3 / 59));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Sound level', pts: rs.map(r => [r, c.at(r)]) }], { logx: true, xlab: 'Distance (m, log scale)', ylab: 'Sound level (dB)', unit: 'dB', H: 180, xticks: [0.5, 1, 2, 5, 10, 20, 50, 100], hlines: [{ y: 85, label: '85 dB(A)', color: C.RED }], points: [{ x: st.r, y: c.Lp, label: 'listener' }] }) || '');
  }
  bind('mech.nslvl', st, I, render); render();
  return card('Adding levels and distance', 'what several machines make, and how it falls away', presetRow('mech.nslvl', st, I, LPRE, render, 'Situation (changes how sound spreads)'), ctl, fig, out, ch.node, leg,
    note('Lp = Lw + 10 log(Q ÷ 4πr²) outdoors; in a room + 10 log(Q ÷ 4πr² + 4 ÷ R); a line source Lp = Lw′ − 10 log(2πr) per metre. Levels add as energies, never arithmetically. A-weighted levels in, A-weighted levels out; for detail work in octave bands.'));
}

// ---------- daily exposure ----------
function expCalc(s) {
  const tasks = String(s.tasks).split(/\n|;/).map(l => l.trim().split(/[\s,]+/).map(Number)).filter(p => p.length >= 2 && p.every(Number.isFinite) && p[1] > 0);
  const E = tasks.reduce((a, [L, h]) => a + h / 8 * undB(L), 0), lex = tasks.length ? dB(E) : -Infinity, hours = tasks.reduce((a, [, h]) => a + h, 0);
  const share = tasks.map(([L, h]) => h / 8 * undB(L) / E), ear = lex - Math.max(0, s.snr - 4);
  return { tasks, lex, hours, share, ear, allow: L => 8 * 10 ** ((85 - L) / 10) };
}
function expSvg(s, c) {
  const k = [title(16, 18, 'Where the day\'s noise dose comes from')];
  const x0 = 30, w = 380, y = 50, H = 30;
  let x = x0; const col = L => L >= 87 ? C.RED : L >= 85 ? '#ff8a5c' : L >= 80 ? C.AMBER : C.GREEN;
  c.tasks.forEach(([L, h], i) => { const ww = h / Math.max(8, c.hours) * w; k.push(rect(x, y, ww - 1, H, col(L), { op: 0.75 }), T(x + ww / 2, y + 19, ww > 46 ? `${L} dB` : '', { s: 10, c: '#111' }), T(x + ww / 2, y + H + 14, ww > 40 ? `${h} h` : '', { s: 9.5 })); x += ww; });
  k.push(T(x0, y - 6, 'time at each level', { a: 'start', s: 10 }));
  x = x0; k.push(T(x0, y + 72, 'share of the dose', { a: 'start', s: 10 }));
  c.tasks.forEach(([L], i) => { const ww = c.share[i] * w; const r = rect(x, y + 78, Math.max(0, ww - 1), H, col(L), { op: 0.9 }); k.push(r, T(x + ww / 2, y + 97, ww > 40 ? `${fmt(c.share[i] * 100, 0)}%` : '', { s: 10, c: '#111' })); x += ww; });
  // ear with and without protection
  k.push(...person(462, 176, 0.95, true), ...MO.waves(500, 108, 500, 132, 2, 180, { len: 14, c: '#9fd3ff', op: 0.8 }));
  k.push(...results(450, 40, [['LEX,8h', `${fmt(c.lex, 1)} dB(A)`, c.lex >= 85 ? C.RED : c.lex >= 80 ? C.AMBER : C.GREEN], ['at the ear, protected', `${fmt(c.ear, 1)} dB(A)`, c.ear >= 87 ? C.RED : c.ear > 80 ? C.AMBER : C.GREEN]]));
  k.push(ii(x0 + w - 16, y - 18, 'nsday'), ii(490, 136, 'nsprot'));
  return mk(600, 180, 'Daily noise exposure', k);
}
function expCard() {
  const st = state('mech.nsexp', { tasks: '95 1.5\n88 2\n78 4', snr: 25 });
  const I = { tasks: el('textarea', { rows: 4, placeholder: 'level dB(A) and hours on each line' }), snr: num(st.snr, { min: 0 }) };
  I.tasks.value = st.tasks;
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = expCalc(st);
    ctl.replaceChildren(field('Tasks: level dB(A) and hours', I.tasks, `${c.tasks.length} tasks, ${fmt(c.hours, 1)} h`), controls(field('Hearing protector SNR (dB)', I.snr, '0 if none')));
    if (!c.tasks.length) { out.replaceChildren(verdict('Enter each task as level and hours.', 'warn')); fig.replaceChildren(); return; }
    const big = c.tasks[c.share.indexOf(Math.max(...c.share))];
    out.replaceChildren(tiles(tile('Daily exposure LEX,8h', fmt(c.lex, 1), 'dB(A)', c.lex >= 85 ? 'over the upper action value' : c.lex >= 80 ? 'over the lower action value' : 'below the action values'), tile('At the ear, protected', fmt(c.ear, 1), 'dB(A)', `SNR ${st.snr} − 4 dB real-world`),
      tile('Biggest share', fmt(Math.max(...c.share) * 100, 0), '%', `${big[0]} dB(A) for ${big[1]} h`)),
      c.ear >= 87 ? verdict('Over the 87 dB(A) exposure limit even with protection: reduce the noise or the time.', 'bad') : c.lex >= 85 ? verdict('Upper action value (85 dB(A)): hearing protection must be worn, a hearing protection zone marked, a noise control programme and health surveillance in place.', 'bad') : c.lex >= 80 ? verdict('Lower action value (80 dB(A)): assess the risk, provide protection on request, and train the people exposed.', 'warn') : verdict('Below the lower action value.', 'good'),
      c.ear < 70 && st.snr > 0 ? note('Over-protected (below 70 dB(A) at the ear): people take protectors off to hear warnings and each other. Choose a lower rating.') : null);
    fig.replaceChildren(expSvg(st, c));
    const Ls = Array.from({ length: 41 }, (_, i) => 80 + i * 0.5 * 1);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Time allowed to reach 85 dB(A) LEX,8h', pts: Ls.map(L => [L, c.allow(L)]) }], { xlab: 'Steady level (dB(A))', ylab: 'Hours', logy: true, H: 170, points: c.tasks.filter(([L]) => L >= 80 && L <= 100).map(([L]) => ({ x: L, y: c.allow(L), label: `${L}` })) }) || '');
  }
  bind('mech.nsexp', st, I, render); render();
  return card('Daily noise exposure', 'LEX,8h, action values and hearing protection', ctl, fig, out, ch.node, leg,
    note('LEX,8h = 10 log Σ (t ÷ 8 h)·10^(L/10). Action values from the Control of Noise at Work Regulations 2005 (EU Directive 2003/10/EC): 80 and 85 dB(A), limit 87 dB(A) at the ear with protection; peaks 135, 137 and 140 dB(C). Protection at the ear estimated as level − (SNR − 4), as UK HSE guidance suggests for real-world use.'));
}

// ---------- barrier and enclosure ----------
const BPRE = {
  barrier: { name: 'Barrier (screen) between machine and people', mode: 'barrier', f: 1000, hs: 1, hb: 3, hr: 1.6, ds: 2, dr: 6, m: 10, a: 0.7, open: 0.5 },
  enc: { name: 'Enclosure round the machine', mode: 'enc', f: 1000, hs: 1, hb: 3, hr: 1.6, ds: 2, dr: 6, m: 10, a: 0.7, open: 0.5 },
};
function barCalc(s) {
  const lam = 343 / s.f;
  if (s.mode === 'barrier') { const A = Math.hypot(s.ds, s.hb - s.hs) + Math.hypot(s.dr, s.hb - s.hr), d = Math.hypot(s.ds + s.dr, s.hr - s.hs), delta = A - d, N = 2 * delta / lam, IL = N > -0.1 ? Math.min(20, dB(3 + 20 * Math.max(0, N))) : 0;
    const TL = Math.max(0, 20 * Math.log10(s.m * s.f) - 47); return { lam, delta, N, IL: -dB(undB(-IL) + undB(-TL)), ILd: IL, TL }; } // over the top and through the panel add as energies
  const TL = Math.max(0, 20 * Math.log10(s.m * s.f) - 47), tau = (1 - s.open / 100) * undB(-TL) + s.open / 100, TLe = -dB(tau), IL = Math.max(0, TLe + dB(Math.min(1, s.a)));
  return { lam, TL, TLe, IL, leak: dB(1 / (s.open / 100 || 1e-9)) };
}
function barSvg(s, c) {
  const k = [title(16, 18, s.mode === 'barrier' ? 'Sound bends over a barrier: path difference counts' : 'Enclosure: walls block, lining absorbs, gaps leak')];
  if (s.mode === 'barrier') {
    const sc = Math.min(28, 330 / (s.ds + s.dr)), gy = 176, X = x => 50 + x * sc, Y = h => gy - h * sc * 0.9, sx = X(0), bx = X(s.ds), rx = X(s.ds + s.dr);
    k.push(ln(30, gy, 430, gy, { c: C.STEEL, w: 2 }), machine(sx, gy, Math.max(0.5, (gy - Y(s.hs)) / 34)), rect(bx - 4, Y(s.hb), 8, gy - Y(s.hb), '#8d97a6', { s: '#c3ccd8', sw: 0.8 }), ...person(rx, gy, Math.max(0.4, (gy - Y(s.hr)) / 58)));
    for (let yy = Y(s.hb) + 6; yy < gy; yy += 10) k.push(ln(bx - 4, yy, bx + 4, yy - 4, { c: '#5b6676', w: 0.8 }));
    k.push(path(`M${sx} ${Y(s.hs)} L${rx} ${Y(s.hr)}`, { c: '#5b6676', d: '4 4', w: 1.2 }), path(`M${sx} ${Y(s.hs)} L${bx} ${Y(s.hb)} L${rx} ${Y(s.hr)}`, { c: '#9fd3ff', w: 1.6 }));
    k.push(...MO.dots(`M${sx} ${Y(s.hs)} L${bx} ${Y(s.hb)} L${rx} ${Y(s.hr)}`, { n: 3, dur: 2.2, r: 2.4, c: '#9fd3ff' }));
    k.push(T(bx + 8, Y(s.hb) - 4, `barrier ${s.hb} m`, { a: 'start', s: 10, c: C.INK }), T((sx + rx) / 2, gy + 14, `δ = ${fmt(c.delta * 1000, 0)} mm path difference · λ = ${fmt(c.lam * 1000, 0)} mm`, { s: 10 }));
    k.push(ii(bx + 6, Y(s.hb) + 14, 'nsbar'));
  } else {
    const x0 = 60, y0 = 46, w = 250, h = 124, gap = Math.max(2, Math.min(30, s.open * 6)), still = MO.still();
    k.push(ln(30, y0 + h + 4, 430, y0 + h + 4, { c: C.STEEL, w: 2 }), ...sect(x0, y0, w, 8, '#7e8a9c'), ...sect(x0, y0, 8, h, '#7e8a9c'), ...sect(x0 + w - 8, y0, 8, 40, '#7e8a9c'), ...sect(x0 + w - 8, y0 + 40 + gap, 8, h - 40 - gap, '#7e8a9c'));
    const foam = (x1, y1, x2, y2, n) => path(Array.from({ length: n + 1 }, (_, i) => { const f = i / n, px = x1 + (x2 - x1) * f, py = y1 + (y2 - y1) * f, o = i % 2 ? 4 : 0; return `${i ? 'L' : 'M'}${(px + (x1 === x2 ? o : 0)).toFixed(1)} ${(py + (y1 === y2 ? o : 0)).toFixed(1)}`; }).join(' '), { c: '#c8b48a', w: 1.4 });
    k.push(rect(x0 + 8, y0 + 8, w - 16, 6, '#6a5b42'), rect(x0 + 8, y0 + 8, 6, h - 8, '#6a5b42'), rect(x0 + w - 14, y0 + 8, 6, h - 8, '#6a5b42'), foam(x0 + 8, y0 + 14, x0 + w - 8, y0 + 14, 40), foam(x0 + 14, y0 + 14, x0 + 14, y0 + h, 18));
    k.push(T(x0 + w / 2, y0 + 30, 'absorbent lining', { s: 9.5, c: '#c8b48a' }), machine(x0 + w / 2, y0 + h, 1.4), rect(x0 + w - 8, y0 + 40, 8, gap, '#1d232c'));
    k.push(...person(390, y0 + h + 4, 0.85), ...MO.dots(`M${x0 + w / 2 + 20} ${y0 + 76} L${x0 + w + 4} ${y0 + 40 + gap / 2} L380 ${y0 + 70}`, { n: 3, dur: 1.8, r: 2.4, c: '#ffb35c' }));
    // sound inside bounces and is soaked up by the lining
    k.push(...MO.dots(`M${x0 + w / 2 - 20} ${y0 + 80} L${x0 + 16} ${y0 + 50} L${x0 + w / 2} ${y0 + 16}`, { n: 2, dur: 2, r: 2, c: '#9fd3ff', op: 0.6, fade: '1;1;0' }), T(x0 + w + 12, y0 + 30, `gap ${s.open}%`, { a: 'start', s: 10, c: '#ffb35c' }), T(x0 + w / 2, y0 + h + 20, `walls ${s.m} kg/m²: ${fmt(c.TL, 0)} dB alone`, { s: 10 }));
    k.push(ii(x0 - 14, y0 + 4, 'nsenc'));
  }
  k.push(...results(450, 44, [['takes off', `${fmt(c.IL, 0)} dB`, c.IL >= 10 ? C.GREEN : C.AMBER], s.mode === 'barrier' ? ['Fresnel number', fmt(c.N, 2)] : ['walls alone', `${fmt(c.TL, 0)} dB`], s.mode === 'barrier' ? ['frequency', `${s.f} Hz`] : ['with the gap', `${fmt(c.TLe, 0)} dB`]]));
  return mk(600, 200, s.mode === 'barrier' ? 'Noise barrier' : 'Noise enclosure', k);
}
function barCard() {
  const st = state('mech.nsbar', Object.assign({ preset: 'barrier' }, BPRE.barrier));
  const I = { mode: sel(st.mode, [['barrier', 'Barrier'], ['enc', 'Enclosure']]), f: sel(String(st.f), [125, 250, 500, 1000, 2000, 4000].map(f => [String(f), `${f} Hz`])), hs: num(st.hs, { min: 0 }), hb: num(st.hb, { min: 0.1 }), hr: num(st.hr, { min: 0 }), ds: num(st.ds, { min: 0.1 }), dr: num(st.dr, { min: 0.1 }), m: num(st.m, { min: 0.5 }), a: num(st.a, { min: 0.02, max: 1, step: 0.05 }), open: num(st.open, { min: 0, max: 100, step: 0.1 }) };
  I.f.addEventListener('change', () => { st.f = +I.f.value; window.CMS.store.set('mech.nsbar', st); render(); });
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    st.f = +st.f; const c = barCalc(st);
    ctl.replaceChildren(controls(field('Treatment', I.mode), field('Frequency', I.f, 'the band that matters most'), st.mode === 'barrier' ? field('Source height (m)', I.hs) : field('Wall surface mass (kg/m²)', I.m, '1 mm steel 7.9, 12 mm plasterboard 10'),
      st.mode === 'barrier' ? field('Barrier height (m)', I.hb) : field('Lining absorption α', I.a), st.mode === 'barrier' ? field('Listener ear height (m)', I.hr) : field('Open area, gaps (%)', I.open),
      st.mode === 'barrier' ? field('Source to barrier (m)', I.ds) : null, st.mode === 'barrier' ? field('Barrier to listener (m)', I.dr) : null));
    out.replaceChildren(tiles(tile('Reduction', fmt(c.IL, 1), 'dB', st.mode === 'barrier' ? '10 log(3 + 20N), at most 20' : 'TL with leaks + 10 log α'), st.mode === 'barrier' ? tile('Path difference', fmt(c.delta * 1000, 0), 'mm', `N = 2δ/λ = ${fmt(c.N, 2)}`) : tile('Walls alone (mass law)', fmt(c.TL, 0), 'dB', '20 log(m·f) − 47'),
      st.mode === 'enc' ? tile('With the gaps', fmt(c.TLe, 0), 'dB', `${st.open}% open caps it near ${fmt(c.leak, 0)} dB`) : tile('Wavelength', fmt(c.lam * 1000, 0), 'mm', 'long waves bend round more easily')),
      st.mode === 'barrier' && c.N <= 0 ? verdict('The barrier does not break the line of sight: it does almost nothing. Make it taller or move it closer to the source.', 'bad') : null,
      st.mode === 'enc' && c.TLe < c.TL - 6 ? verdict('Leaks limit this enclosure. Seal gaps, fit gaskets to doors, and pass air and cables through lined ducts or baffles.', 'warn') : null,
      st.mode === 'enc' && st.a < 0.3 ? note('Without absorbent lining the sound builds up inside and much of the wall\'s benefit is lost.') : null);
    fig.replaceChildren(barSvg(st, c));
    const fs = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
    const curve = f => barCalc(Object.assign({}, st, { f })).IL;
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Reduction', pts: fs.map(f => [f, curve(f)]), marks: true }], { logx: true, xlab: 'Frequency (Hz, log scale)', ylab: 'Reduction (dB)', unit: 'dB', ylo: 0, H: 170, xticks: fs, points: [{ x: st.f, y: c.IL, label: 'you' }] }) || '');
  }
  bind('mech.nsbar', st, I, render); render();
  return card('Barriers and enclosures', 'how much a screen or a box takes off', presetRow('mech.nsbar', st, I, BPRE, render, 'Treatment (changes the physics)'), ctl, fig, out, ch.node, leg,
    note('Barrier: Maekawa\'s chart as 10 log(3 + 20N), N = 2δ ÷ λ, for a long barrier with no reflections; flanking round the ends and reflections from nearby walls reduce it. Enclosure: field-incidence mass law, transmission through gaps added by area, and the build-up inside approximated by 10 log α. Low frequencies are the hardest to stop.'));
}

function refCard() {
  return card('Noise reference', 'typical levels, rules and fan noise',
    h4('Typical sound pressure levels'),
    table(['Source', 'dB(A)'], [['Quiet office', '40–50'], ['Conversation at 1 m', '60'], ['CNC mill at 1 m', '75–85'], ['Compressor (unenclosed) at 1 m', '85–95'], ['Angle grinder at the operator', '95–105'], ['Hammering steel plate', '105–115'], ['Riveting gun', '110–120']]),
    h4('Rules of thumb'),
    list(['+3 dB: twice the energy (two equal sources). +10 dB: sounds about twice as loud.', 'Point source outdoors −6 dB per doubling of distance; line source −3 dB; in a room the level levels off.', 'Treat the source first (balance, isolate, slow fans, quieter nozzles), then the path (enclosure, barrier, absorption), then the person (time, protection).',
      'Fan sound power, roughly: Lw ≈ 40 + 10 log Q + 20 log Δp dB (Q in m³/s, Δp in Pa); halving the speed cuts it by about 15 dB. Blade pass frequency = rpm × blades ÷ 60.', 'Vibration isolation of the machine stops structure-borne noise that an enclosure cannot.']),
    note('Levels are typical ranges; measure with a class 1 or 2 sound level meter for an assessment.'));
}

$('#view-noise')?.replaceChildren(grid(col(lvlCard(), barCard()), col(expCard(), refCard())));
window.CMS.noise = { lvlCalc, expCalc, barCalc };
})();
