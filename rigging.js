/* Mechanical: Lifting & rigging (Structures group). Multi-leg slings by the uniform load method (mode factors for
   2-, 3- and 4-leg slings, choke and basket hitches, 45° and 60° limits) with the leg tension from statics; a two-leg
   lift with the centre of gravity off-centre; collar eyebolts with the angled-pull de-rating; and a reference of
   chain and textile sling ratings, safety factors and inspection. A check for planning, not a lift plan: lifts are
   planned and supervised by a competent person, and the marked WLL on the gear always governs. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, chips } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, label ? el('div', { class: 'chips-label', text: label }) : null, chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } window.CMS.store.set(key, st); render(); }));
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const tn = kg => kg >= 1000 ? `${fmt(kg / 1000, kg >= 10000 ? 1 : 2)} t` : `${fmt(kg, 0)} kg`;
// a gentle swing about the hook
const swing = (node, x, y, a = 1.4, p = 4.2) => { if (!MO.still()) node.append(sv('animateTransform', { attributeName: 'transform', type: 'rotate', values: `0 ${x} ${y};${a} ${x} ${y};0 ${x} ${y};${-a} ${x} ${y};0 ${x} ${y}`, dur: `${p}s`, repeatCount: 'indefinite', calcMode: 'spline', keySplines: '0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1', keyTimes: '0;0.25;0.5;0.75;1' })); return node; };
function hookSvg(x, y) { return [sv('rect', { x: x - 3, y: y - 34, width: 6, height: 20, fill: '#5d6878' }), sv('path', { d: `M${x} ${y - 14} L${x} ${y - 6} A8 8 0 1 1 ${x - 8} ${y + 2}`, fill: 'none', stroke: '#c9d2de', 'stroke-width': 4, 'stroke-linecap': 'round' }), sv('circle', { cx: x, cy: y, r: 4, fill: AMBER })]; }

// Grade 8 chain (EN 818-2) single-leg WLL by size, tonnes; textile slings by colour (EN 1492-1/-2), tonnes
const CHAIN = [[6, 1.12], [7, 1.5], [8, 2], [10, 3.15], [13, 5.3], [16, 8], [18, 10], [20, 12.5], [22, 15], [26, 21.2], [32, 31.5]];
const TEXTILE = [['Violet', 1], ['Green', 2], ['Yellow', 3], ['Grey', 4], ['Red', 5], ['Brown', 6], ['Blue', 8], ['Orange', 10]];
// uniform load method: mode factor by legs and angle from vertical
function modeFactor(n, beta, hitch) {
  if (beta > 60) return 0;
  let M = n === 1 ? 1 : n === 2 ? (beta <= 45 ? 1.4 : 1) : (beta <= 45 ? 2.1 : 1.5);
  if (n === 1 && hitch === 'basket') M = beta <= 1 ? 2 : beta <= 45 ? 1.4 : 1;
  if (hitch === 'choke') M *= 0.8;
  return M;
}

// =====================================================================
// MULTI-LEG SLING
// =====================================================================
const SPRE = {
  pallet: { name: 'Crate with a 2-leg chain', W: 1200, n: 2, beta: 30, hitch: 'straight' },
  mould: { name: 'Mould tool, 4-leg', W: 3500, n: 4, beta: 40, hitch: 'straight' },
  pipe: { name: 'Pipe bundle, choked', W: 800, n: 2, beta: 25, hitch: 'choke' },
  motor: { name: 'Motor on one leg', W: 450, n: 1, beta: 0, hitch: 'straight' },
  wide: { name: 'Wide frame, flat legs', W: 2000, n: 2, beta: 55, hitch: 'straight' },
  basket: { name: 'Drum in a basket', W: 600, n: 1, beta: 20, hitch: 'basket' },
};
function slingCalc(s) {
  const n = +s.n, b = Math.max(0, s.beta), M = modeFactor(n, b, s.hitch), share = n === 1 ? (s.hitch === 'basket' ? 2 : 1) : n === 4 ? 3 : n;
  const legs = s.hitch === 'basket' && n === 1 ? 2 : n, c = Math.cos(rad(b));
  const T = s.W / (share * c), T2 = n === 4 ? s.W / (2 * c) : T, need = M > 0 ? s.W / M : Infinity; // kg force per leg; WLL needed on each leg
  const chain = CHAIN.find(([, w]) => w * 1000 >= need), tex = TEXTILE.find(([, w]) => w * 1000 * (s.hitch === 'choke' ? 1 : 1) >= need);
  return { n, legs, b, M, T, T2, need, chain, tex, incl: 2 * b, over: b > 60, steep: b > 45 };
}
function slingSvg(s, c) {
  const k = [title(16, 18, `${tn(s.W)} on ${c.n === 1 ? (s.hitch === 'basket' ? 'one sling in a basket' : 'one leg') : c.n + ' legs'} at ${fmt(c.b, 0)}° from vertical`)];
  const hx = 210, hy = 62, ly = 220, b = rad(Math.min(c.b, 75)), Lv = ly - hy - 24, half = Math.tan(b) * Lv;
  const lw = Math.max(120, Math.min(300, 2 * half + 60)), lh = 46, ax = c.n === 1 && s.hitch !== 'basket' ? [hx] : [hx - half, hx + half];
  const g = sv('g', {});
  // 60° limit: a short sector under the hook
  const r6 = 118, ex = Math.sin(rad(60)) * r6, ey = Math.cos(rad(60)) * r6, lim = ex;
  k.push(sv('path', { d: `M${hx} ${hy} L${hx - ex} ${hy + ey} A${r6} ${r6} 0 0 0 ${hx + ex} ${hy + ey} Z`, fill: GREEN, 'fill-opacity': 0.06, stroke: GREEN, 'stroke-dasharray': '3 4', 'stroke-opacity': 0.8 }), T(hx + ex + 4, hy + ey + 4, '60° max', { a: 'start', s: 10, c: GREEN }));
  // load and legs (a 4-leg sling shows a back pair behind)
  const col = c.over ? RED : c.steep ? AMBER : '#c9d2de';
  if (c.n >= 3) for (const x of ax) g.append(ln(hx, hy, x + (x < hx ? 26 : -26), ly - lh / 2 + 4, { c: '#8a96a8', w: 2, d: '6 3' }));
  g.append(sv('rect', { x: hx - lw / 2, y: ly - lh / 2, width: lw, height: lh, rx: 4, fill: '#5d6878', stroke: INK, 'stroke-width': 0.8 }), sv('circle', { cx: hx, cy: ly, r: 5, fill: 'none', stroke: AMBER, 'stroke-width': 1.6 }), ln(hx - 7, ly, hx + 7, ly, { c: AMBER }), ln(hx, ly - 7, hx, ly + 7, { c: AMBER }));
  if (s.hitch === 'basket' && c.n === 1) g.append(sv('path', { d: `M${hx - half} ${hy + Lv} Q${hx} ${ly + lh / 2 + 26} ${hx + half} ${hy + Lv}`, fill: 'none', stroke: col, 'stroke-width': 4 }));
  for (const x of ax) { g.append(ln(hx, hy, x, ly - lh / 2, { c: col, w: 3.2 }), sv('circle', { cx: x, cy: ly - lh / 2, r: 3.4, fill: STEEL }));
    if (s.hitch === 'choke') g.append(sv('ellipse', { cx: x, cy: ly - lh / 2 + 2, rx: 10, ry: 5, fill: 'none', stroke: col, 'stroke-width': 2.4 })); }
  // tension on each leg: an arrow along the leg towards the hook
  for (const x of ax) { const ux = hx - x, uy = hy - (ly - lh / 2), L = Math.hypot(ux, uy) || 1, mx = x + ux * 0.42, my = (ly - lh / 2) + uy * 0.42;
    g.append(...arrow(mx, my, mx + ux / L * 30, my + uy / L * 30, RED, 2)); }
  swing(g, hx, hy); k.push(g, ...hookSvg(hx, hy));
  if (c.b > 0) k.push(sv('path', { d: `M${hx} ${hy + 42} A42 42 0 0 0 ${hx + Math.sin(b) * 42} ${hy + Math.cos(b) * 42}`, fill: 'none', stroke: INK, 'stroke-width': 1 }), ln(hx, hy, hx, hy + 52, { c: DIM, d: '2 3' }), T(hx + 14, hy + 62, `β ${fmt(c.b, 0)}°`, { a: 'start', s: 10.5, c: INK, h: 1 }));
  k.push(T(hx, ly + lh / 2 + 16, `${tn(s.W)} · centre of gravity under the hook`, { s: 10.5, c: INK, h: 1 }));
  const x2 = 420;
  k.push(T(x2, 60, 'Each leg pulls', { a: 'start', s: 10 }), T(x2, 78, tn(c.T), { a: 'start', s: 13, c: INK, w: 600 }), c.n === 4 ? T(x2, 94, `${tn(c.T2)} if only 2 legs take it`, { a: 'start', s: 9.5, c: AMBER }) : null,
    T(x2, 120, 'Mode factor', { a: 'start', s: 10 }), T(x2, 138, c.M ? fmt(c.M, 2) : 'not allowed', { a: 'start', s: 13, c: c.M ? INK : RED, w: 600 }),
    T(x2, 164, 'Each leg rated at least', { a: 'start', s: 10 }), T(x2, 182, isFinite(c.need) ? tn(c.need) : '—', { a: 'start', s: 13, c: isFinite(c.need) ? INK : RED, w: 600 }));
  k.push(ii(hx - 28, hy - 18, 'rghook'), ii(x2 + 120, 64, 'rgtension'), ii(x2 + 100, 124, 'rgmode'), ii(hx - ex - 14, hy + ey, 'rgangle'), ii(hx + lw / 2 + 12, ly, 'rgcog'));
  return mk(600, 266, 'Multi-leg sling with leg angle, tension and the 60° limit', k);
}
function slingCard() {
  const st = state('mech.sling', Object.assign({ preset: 'pallet' }, SPRE.pallet));
  const I = { W: num(st.W, { min: 1 }), n: sel(st.n, [[1, '1 leg'], [2, '2 legs'], [3, '3 legs'], [4, '4 legs']]), beta: num(st.beta, { min: 0, max: 89 }), hitch: sel(st.hitch, [['straight', 'Straight (hooked or shackled)'], ['choke', 'Choke hitch'], ['basket', 'Basket (one sling under the load)']]) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = slingCalc(st);
    ctl.replaceChildren(controls(field('Load (kg)', I.W, 'include rigging and anything inside'), field('Legs', I.n), field('Leg angle from vertical β (°)', I.beta, 'half the included angle'), field('Hitch', I.hitch)));
    out.replaceChildren(tiles(tile('Leg tension', tn(c.T), '', c.n === 4 ? `${tn(c.T2)} if a rigid load sits on 2 legs` : 'statics, legs sharing equally'), tile('Mode factor', c.M ? fmt(c.M, 2) : '—', '', 'uniform load method'), tile('WLL on each leg', isFinite(c.need) ? tn(c.need) : '—', '', 'marked WLL at least this'),
      tile('Grade 8 chain', c.chain ? `${c.chain[0]} mm` : '—', '', c.chain ? `${fmt(c.chain[1], 2)} t single leg` : 'beyond the table'), tile('Webbing / roundsling', c.tex ? c.tex[0] : '—', '', c.tex ? `${c.tex[1]} t vertical` : 'beyond the table')),
      c.over ? verdict('More than 60° from vertical: not allowed. Use longer legs or a spreader beam.', 'bad') : c.steep ? verdict(`Between 45° and 60° the rating drops (mode factor ${fmt(c.M, 1)}). Longer legs bring the angle down and the tension with it.`, 'warn') : verdict(`Within 45°: each leg pulls ${tn(c.T)}.`, 'good'),
      c.n === 4 ? note('A 4-leg sling is rated as if only three legs share the load. On a stiff load, one leg often goes slack and two carry it: check the two-leg figure, or use a load-equalising sling.') : null);
    fig.replaceChildren(slingSvg(st, c));
  }
  bind('mech.sling', st, I, render); render();
  return card('Multi-leg sling', 'leg tension, mode factor and the rating each leg needs', presetRow('mech.sling', st, I, SPRE, render), ctl, fig, out,
    note('Leg tension T = W ÷ (n·cos β). Rated by the uniform load method (EN 818-4, EN 13414-1, LEEA): mode factor 1.4 for 2 legs and 2.1 for 3 or 4 legs up to 45°, 1.0 and 1.5 up to 60°; × 0.8 for a choke hitch. A check for planning: the marked WLL on the gear governs.'));
}

// =====================================================================
// OFF-CENTRE CENTRE OF GRAVITY (2 legs)
// =====================================================================
function cogCalc(s) {
  const t1 = Math.atan2(s.a, s.h), t2 = Math.atan2(s.b, s.h), sum = Math.sin(t1 + t2);
  const T1 = s.W * Math.sin(t2) / sum, T2 = s.W * Math.sin(t1) / sum; // kg force: the leg nearer the centre of gravity carries more
  return { t1, t2, T1, T2, b1: deg(t1), b2: deg(t2), L1: Math.hypot(s.a, s.h), L2: Math.hypot(s.b, s.h), Tmax: Math.max(T1, T2), share: Math.max(T1, T2) / (T1 + T2) };
}
function cogSvg(s, c) {
  const k = [title(16, 18, `Off-centre load: ${tn(s.W)}`)];
  const span = s.a + s.b, sc = Math.min(340 / span, 150 / s.h), cx = 230, hy = 50, ay = hy + s.h * sc, xa = cx - s.a * sc, xb = cx + s.b * sc;
  const g = sv('g', {}), bw = Math.max(xb - xa + 50, 160), lx = Math.min(xa - 25, cx - 80);
  g.append(sv('rect', { x: lx, y: ay, width: Math.max(bw, xb + 25 - lx), height: 40, rx: 4, fill: '#5d6878', stroke: INK, 'stroke-width': 0.8 }));
  const w1 = 1.6 + 3.4 * c.T1 / c.Tmax, w2 = 1.6 + 3.4 * c.T2 / c.Tmax;
  g.append(ln(cx, hy, xa, ay, { c: c.T1 >= c.T2 ? AMBER : '#c9d2de', w: w1 }), ln(cx, hy, xb, ay, { c: c.T2 > c.T1 ? AMBER : '#c9d2de', w: w2 }), sv('circle', { cx: xa, cy: ay, r: 3.4, fill: STEEL }), sv('circle', { cx: xb, cy: ay, r: 3.4, fill: STEEL }));
  const cg = MO.pulse(sv('g', {}, sv('circle', { cx, cy: ay + 20, r: 6, fill: 'none', stroke: AMBER, 'stroke-width': 1.8 }), ln(cx - 9, ay + 20, cx + 9, ay + 20, { c: AMBER }), ln(cx, ay + 11, cx, ay + 29, { c: AMBER })), 1.8);
  g.append(cg, ln(cx, hy, cx, ay + 12, { c: DIM, d: '2 4' }));
  swing(g, cx, hy, 0.9, 5); k.push(g, ...hookSvg(cx, hy));
  k.push(T((xa + cx) / 2 - 8, (hy + ay) / 2, tn(c.T1), { a: 'end', s: 11.5, c: INK, w: 600, h: 1 }), T((xb + cx) / 2 + 8, (hy + ay) / 2, tn(c.T2), { a: 'start', s: 11.5, c: INK, w: 600, h: 1 }));
  k.push(ln(xa, ay + 52, cx, ay + 52, { c: DIM }), ln(cx, ay + 52, xb, ay + 52, { c: DIM }), T((xa + cx) / 2, ay + 66, `a ${fmt(s.a, 0)}`, { s: 10 }), T((xb + cx) / 2, ay + 66, `b ${fmt(s.b, 0)}`, { s: 10 }), T(cx, ay + 80, 'hook over the centre of gravity', { s: 10, c: INK }));
  k.push(ii(cx + 20, ay + 20, 'rgcog'), ii(Math.max(xa, 40) - 14, ay - 12, 'rgshort'));
  return mk(600, Math.max(220, ay + 90), 'Two-leg lift with the centre of gravity off-centre', k);
}
function cogCard() {
  const st = state('mech.cog', { W: 2000, a: 600, b: 1400, h: 1500, wll: 1500 });
  const I = { W: num(st.W, { min: 1 }), a: num(st.a, { min: 1 }), b: num(st.b, { min: 1 }), h: num(st.h, { min: 1 }), wll: num(st.wll, { min: 1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = cogCalc(st), bad = Math.max(c.b1, c.b2) > 60;
    ctl.replaceChildren(controls(field('Load (kg)', I.W), field('Centre of gravity to lifting point A (mm)', I.a, 'horizontal'), field('Centre of gravity to lifting point B (mm)', I.b), field('Hook height above the lifting points (mm)', I.h), field('WLL of each leg (kg)', I.wll)));
    out.replaceChildren(tiles(tile('Leg A', tn(c.T1), '', `${fmt(c.b1, 0)}° from vertical · ${fmt(c.L1, 0)} mm long`), tile('Leg B', tn(c.T2), '', `${fmt(c.b2, 0)}° · ${fmt(c.L2, 0)} mm long`), tile('Worst leg carries', fmt(c.share * 100, 0), '%', 'of the vertical load')),
      bad ? verdict('A leg is more than 60° from vertical: raise the hook or use a spreader beam.', 'bad') : c.Tmax > st.wll ? verdict(`The ${c.T1 >= c.T2 ? 'A' : 'B'} leg pulls ${tn(c.Tmax)}, more than its ${tn(st.wll)} rating. Use a heavier leg or move the lifting points.`, 'bad') : verdict(`Both legs within ${tn(st.wll)}.`, 'good'),
      note('The leg nearer the centre of gravity is steeper and carries more. Legs of different length are needed to keep the load level: with equal legs the load tilts until the centre of gravity is under the hook.'));
    fig.replaceChildren(cogSvg(st, c));
  }
  bind('mech.cog', st, I, render); render();
  return card('Off-centre centre of gravity', 'two legs to a hook over the centre of gravity', ctl, fig, out,
    note('T_A = W·sin β_B ÷ sin(β_A + β_B), T_B = W·sin β_A ÷ sin(β_A + β_B), with tan β = horizontal ÷ hook height.'));
}

// =====================================================================
// EYEBOLTS (collar eyebolts to DIN 580)
// =====================================================================
const EYE = [['M8', 140], ['M10', 230], ['M12', 340], ['M16', 700], ['M20', 1200], ['M24', 1800], ['M30', 3200], ['M36', 4600], ['M42', 6300], ['M48', 8600]];
function eyeCalc(s) {
  const W1 = (EYE[s.size] || EYE[2])[1], n = +s.n, b = s.beta, carry = n === 1 ? 1 : 2; // with 4 eyebolts, 2 are taken to carry
  const allow = b > 45 ? 0 : n === 1 ? (b > 0 ? 0 : W1) : b === 0 ? carry * W1 : 0.7 * W1; // total load the group may lift (kg)
  const per = s.W / (carry * Math.cos(rad(b)));
  return { W1, allow, per, ok: s.W <= allow + 1e-9, use: allow > 0 ? s.W / allow : Infinity };
}
function eyeSvg(s, c) {
  const k = [title(16, 18, `${(EYE[s.size] || EYE[2])[0]} collar eyebolts, ${s.n === 1 || s.n === '1' ? 'one' : s.n} on the load`)];
  const cx = 200, ly = 200, b = rad(Math.min(70, s.beta)), Lv = 120, half = +s.n === 1 ? 0 : Math.tan(b) * Lv + 0, hy = ly - 24 - Lv;
  const px = +s.n === 1 ? [cx] : [cx - Math.max(46, half), cx + Math.max(46, half)];
  k.push(sv('rect', { x: cx - 150, y: ly, width: 300, height: 48, rx: 3, fill: '#5d6878', stroke: INK, 'stroke-width': 0.8 }));
  for (const x of px) {
    const ang = Math.atan2(x - cx, Lv), bend = Math.abs(deg(ang)) > 1, colr = Math.abs(deg(ang)) > 45 ? RED : bend ? AMBER : '#c9d2de';
    k.push(sv('rect', { x: x - 3, y: ly - 10, width: 6, height: 10, fill: '#9aa5b3' }), sv('rect', { x: x - 10, y: ly - 13, width: 20, height: 4, rx: 1.5, fill: '#9aa5b3' }));
    const eye = sv('ellipse', { cx: x, cy: ly - 24, rx: 10, ry: 11, fill: 'none', stroke: colr, 'stroke-width': 4 });
    k.push(eye, ln(x, ly - 35, cx, hy, { c: '#c9d2de', w: 2.6 }));
    if (bend) k.push(MO.pulse(sv('path', { d: `M${x - 12} ${ly - 4} Q${x} ${ly - 18} ${x + 12} ${ly - 4}`, fill: 'none', stroke: colr, 'stroke-width': 2 }), 1.4));
  }
  k.push(...hookSvg(cx, hy));
  if (s.beta > 0 && +s.n > 1) k.push(T(cx + 16, hy + 46, `β ${fmt(s.beta, 0)}°`, { a: 'start', s: 10.5, c: INK, h: 1 }));
  // allowed against actual, to scale
  const x2 = 390, w = 180, mx = Math.max(s.W, c.allow, 1), bar = (y, v, colr, lab) => [T(x2, y - 4, lab, { a: 'start', s: 10 }), sv('rect', { x: x2, y, width: Math.max(2, w * v / mx), height: 10, rx: 3, fill: colr, 'fill-opacity': 0.85 })];
  k.push(...bar(70, s.W, c.ok ? GREEN : RED, `load ${tn(s.W)}`), ...bar(108, c.allow, BLUE, c.allow ? `allowed ${tn(c.allow)}` : 'allowed: not at this angle'));
  k.push(T(x2, 150, `each eyebolt pulls ${tn(c.per)}`, { a: 'start', s: 10.5, c: INK }), T(x2, 168, `rated ${tn(c.W1)} straight up`, { a: 'start', s: 10 }));
  k.push(ii(px[px.length - 1] + 22, ly - 30, 'rgeye'), ii(x2 + w + 10, 112, 'rgderate'));
  return mk(600, 262, 'Eyebolts in a load with the angled-pull de-rating', k);
}
function eyeCard() {
  const st = state('mech.eye', { W: 500, n: 2, beta: 30, size: 2 });
  const I = { W: num(st.W, { min: 1 }), n: sel(st.n, [[1, '1 eyebolt'], [2, '2 eyebolts'], [4, '4 eyebolts']]), beta: num(st.beta, { min: 0, max: 89 }), size: sel(st.size, EYE.map((e, i) => [i, `${e[0]} (${e[1]} kg straight)`])) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    st.size = +st.size; const c = eyeCalc(st);
    ctl.replaceChildren(controls(field('Load (kg)', I.W), field('Eyebolts', I.n), field('Leg angle from vertical β (°)', I.beta), field('Size', I.size)));
    const big = EYE.find(e => (+st.n === 1 ? (st.beta > 0 ? Infinity : e[1]) : st.beta === 0 ? 2 * e[1] : st.beta <= 45 ? 0.7 * e[1] : 0) >= st.W);
    out.replaceChildren(tiles(tile('Allowed on the group', c.allow ? tn(c.allow) : '—', '', st.beta === 0 ? 'straight pull' : st.beta <= 45 ? 'angled pull up to 45°' : 'over 45°: not allowed'), tile('Used', isFinite(c.use) ? fmt(c.use * 100, 0) : '—', '%', 'of the allowed load'), tile('Smallest size that works', big ? big[0] : '—', '', big ? 'collar eyebolt, fully seated' : 'use rotating lifting points')),
      +st.n === 1 && st.beta > 0 ? verdict('A single collar eyebolt must only be pulled straight along its axis.', 'bad') : st.beta > 45 ? verdict('Collar eyebolts must not be pulled more than 45° from their axis: use rotating lifting points rated for the angle.', 'bad') : c.ok ? verdict(`${tn(st.W)} is within the ${tn(c.allow)} allowed.`, 'good') : verdict(`${tn(st.W)} is more than the ${tn(c.allow)} allowed: use a larger size or rotating lifting points.`, 'bad'),
      note('Screw the eyebolt fully home so the collar sits flat on the face, with the eye lined up with the pull. A pair pulled at an angle is rated at only about 0.7 × one eyebolt straight up (DIN 580); with four eyebolts count two. Never pull sideways across the eye.'));
    fig.replaceChildren(eyeSvg(st, c));
  }
  bind('mech.eye', st, I, render); render();
  return card('Eyebolts', 'collar eyebolts and the angled-pull de-rating', ctl, fig, out);
}

// =====================================================================
// REFERENCE
// =====================================================================
function refCard() {
  return card('Lifting reference', 'sling ratings, mode factors, safety factors and inspection',
    h4('Mode factors (uniform load method)'),
    table(['Sling', 'Up to 45°', '45° to 60°'], [['1 leg, straight', '1.0', '—'], ['1 leg, choke', '0.8', '—'], ['1 sling, basket (vertical legs)', '2.0', '—'], ['2 legs', '1.4', '1.0'], ['3 or 4 legs', '2.1', '1.5'], ['Any, choke hitch', '× 0.8', '× 0.8']]),
    h4('Grade 8 chain, single leg (EN 818-2)'),
    table(['Chain (mm)', 'WLL (t)'], CHAIN.map(([d, w]) => [d, fmt(w, 2)])),
    h4('Webbing and roundslings by colour (EN 1492)'),
    table(['Colour', 'WLL straight (t)', 'Choke (t)', 'Basket, vertical (t)'], TEXTILE.map(([c, w]) => [c, w, fmt(w * 0.8, 1), w * 2])),
    h4('Safety factors built into the WLL'),
    table(['Gear', 'Breaking load ÷ WLL'], [['Alloy chain (grade 8, 10)', '4'], ['Wire rope slings', '5'], ['Webbing and roundslings', '7'], ['Shackles and hooks', '4–6'], ['Fibre rope', '7']]),
    h4('Before every lift'),
    list(['Check the marked WLL and the date of the last thorough examination (6-monthly for lifting accessories under LOLER).', 'Discard chain with stretched, bent, nicked or worn links; webbing with cuts, burns, chemical damage or a missing label.', 'Protect slings from sharp edges with sleeves or corner pads.', 'Know the weight and the centre of gravity before lifting; lift a few centimetres and check balance first.', 'Never stand under a suspended load; use tag lines to control swing.']),
    note('A planning check, not a lift plan: lifting operations are planned by a competent person, and the marked WLL on each item of gear governs over any table here.'));
}

$('#view-rigging')?.replaceChildren(grid(col(slingCard(), eyeCard()), col(cogCard(), refCard())));
window.CMS.rigging = { slingCalc, cogCalc, eyeCalc, modeFactor, CHAIN, TEXTILE, EYE };
})();
