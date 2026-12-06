/* Mechanical: Linkages & cams (Machine elements group). Four-bar linkages (Grashof type, position, transmission angle,
   rocker swing, time ratio, output speed, coupler-point path), slider-cranks (stroke, piston speed and acceleration,
   inertia force, quick return with offset) and disc cams with a translating roller follower (rise–dwell–return laws,
   velocity and acceleration, pressure angle, radius of curvature and undercutting, spring force to keep contact). */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;
// a part that moves through a list of poses: attrs(f) gives its attributes for pose f; attributes that change are animated
function mover(tag, frames, attrs, dur, fixed = {}) {
  const A = frames.map(attrs), node = sv(tag, { ...fixed, ...A[0] });
  for (const key of Object.keys(A[0])) { const vals = A.map(a => typeof a[key] === 'number' ? +a[key].toFixed(1) : a[key]); if (vals.some(v => v !== vals[0])) MO.anim(node, key, vals, dur.toFixed(2), { mode: 'linear' }); }
  return node;
}
// crank angles to step through: a full turn when the input can rotate, otherwise back and forth across the range it can reach
function sweepAngles(okTh, th0, full, n = 72) {
  if (full) return Array.from({ length: n + 1 }, (_, i) => th0 + 360 * i / n);
  const runs = []; for (const t of okTh) { const r = runs[runs.length - 1]; if (r && t - r[r.length - 1] < 0.6) r.push(t); else runs.push([t]); }
  if (runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1].slice(-1)[0] === 360) { runs[0] = runs.pop().concat(runs[0].map(t => t + 360)); }
  const w = ((th0 % 360) + 360) % 360, run = runs.find(r => r.some(t => Math.abs(t - w) < 0.6 || Math.abs(t - w - 360) < 0.6)) || runs[0] || [th0];
  const a = run[0] + 0.5, b = run[run.length - 1] - 0.5, m = Math.max(8, Math.round(n * (b - a) / 360)), fwd = Array.from({ length: m + 1 }, (_, i) => a + (b - a) * i / m);
  return fwd.concat(fwd.slice(0, -1).reverse());
}

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff';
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
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: label }), chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const R2D = 180 / Math.PI, D2R = Math.PI / 180;
const wrap = a => ((a % 360) + 360) % 360;

// ---------- four-bar ----------
// a ground (O2–O4), b input crank (O2–A), c coupler (A–B), d output rocker (O4–B); coupler point P at px along A→B and py to its left
function grashof(a, b, c, d) {
  const L = [a, b, c, d], s = Math.min(...L), l = Math.max(...L), pq = a + b + c + d - s - l, cp = Math.abs(s + l - pq) < 1e-9 * l, G = s + l < pq || cp;
  const sh = L.indexOf(s);
  const type = !G ? 'triple rocker (non-Grashof): no link turns fully' : cp ? 'change point: can flip between open and crossed' : ['double crank (drag link)', 'crank-rocker', 'double rocker (coupler turns fully)', 'rocker-crank: the output turns, the input rocks'][sh];
  return { s, l, pq, G, cp, type, crank: G && (sh === 0 || sh === 1) };
}
function fbPos(L, th2, branch = 1) {
  const t = th2 * D2R, A = [L.b * Math.cos(t), L.b * Math.sin(t)], O4 = [L.a, 0], f = Math.hypot(O4[0] - A[0], O4[1] - A[1]);
  const cg = (L.c ** 2 + f ** 2 - L.d ** 2) / (2 * L.c * f); if (!(Math.abs(cg) <= 1)) return null;
  const be = Math.atan2(O4[1] - A[1], O4[0] - A[0]), t3 = be + branch * Math.acos(cg), B = [A[0] + L.c * Math.cos(t3), A[1] + L.c * Math.sin(t3)];
  const t4 = Math.atan2(B[1], B[0] - L.a), mu = Math.acos(Math.max(-1, Math.min(1, (L.c ** 2 + L.d ** 2 - f ** 2) / (2 * L.c * L.d)))) * R2D;
  const P = [A[0] + L.px * Math.cos(t3) - L.py * Math.sin(t3), A[1] + L.px * Math.sin(t3) + L.py * Math.cos(t3)];
  const w = L.b * Math.sin(t3 - t) / (L.d * Math.sin(t3 - t4)); // ω4 / ω2
  return { A, B, P, t3: t3 * R2D, t4: t4 * R2D, mu, w, f };
}
function fbCalc(L) {
  const g = grashof(L.a, L.b, L.c, L.d), br = L.branch === 'crossed' ? -1 : 1, now = fbPos(L, L.th2, br);
  const sweep = []; for (let k = 0; k <= 720; k++) { const th = k / 2, p = fbPos(L, th, br); sweep.push({ th, p }); }
  const ok = sweep.filter(s => s.p);
  let t4u = [], last = null; for (const s of ok) { let v = s.p.t4; if (last != null) while (v - last > 180) v -= 360; while (last != null && v - last < -180) v += 360; t4u.push(v); last = v; }
  const muMin = (L.c ** 2 + L.d ** 2 - (L.a - L.b) ** 2) / (2 * L.c * L.d), muMax = (L.c ** 2 + L.d ** 2 - (L.a + L.b) ** 2) / (2 * L.c * L.d);
  const mu1 = Math.acos(Math.max(-1, Math.min(1, muMin))) * R2D, mu2 = Math.acos(Math.max(-1, Math.min(1, muMax))) * R2D, worst = Math.min(mu1, 180 - mu2);
  let swing = null, Q = null;
  if (g.G && L.b === g.s && !g.cp) { // crank-rocker: toggles where crank and coupler line up
    const ce = (L.a ** 2 + L.d ** 2 - (L.c + L.b) ** 2) / (2 * L.a * L.d), cf = (L.a ** 2 + L.d ** 2 - (L.c - L.b) ** 2) / (2 * L.a * L.d);
    swing = (Math.acos(ce) - Math.acos(cf)) * R2D;
    const p1 = Math.acos((L.a ** 2 + (L.c + L.b) ** 2 - L.d ** 2) / (2 * L.a * (L.c + L.b))) * R2D, p2 = Math.acos((L.a ** 2 + (L.c - L.b) ** 2 - L.d ** 2) / (2 * L.a * (L.c - L.b))) * R2D;
    const bt = Math.abs(p2 - p1); Q = (180 + bt) / (180 - bt);
  }
  const wmax = ok.length ? Math.max(...ok.map(s => Math.abs(s.p.w))) : null;
  return { g, now, sweep, ok, t4u, mu1, mu2, worst, swing, Q, wmax, full: ok.length === sweep.length, w2: L.rpm * 2 * Math.PI / 60 };
}
const FPRE = {
  wiper: { name: 'Windscreen wiper drive', a: 100, b: 25, c: 95, d: 60, px: 50, py: 20, th2: 60, rpm: 45, branch: 'open' },
  pump: { name: 'Beam pump (nodding donkey)', a: 150, b: 45, c: 160, d: 110, px: 80, py: -40, th2: 120, rpm: 10, branch: 'open' },
  drag: { name: 'Drag link (double crank)', a: 30, b: 80, c: 90, d: 85, px: 45, py: 30, th2: 45, rpm: 60, branch: 'open' },
  hinge: { name: 'Folding hinge (double rocker)', a: 100, b: 70, c: 40, d: 80, px: 20, py: 25, th2: 80, rpm: 10, branch: 'open' },
  para: { name: 'Parallel motion (parallelogram)', a: 100, b: 50, c: 100, d: 50, px: 50, py: 25, th2: 60, rpm: 30, branch: 'open' },
  tri: { name: 'Toggle clamp (non-Grashof)', a: 100, b: 60, c: 70, d: 80, px: 35, py: 0, th2: 75, rpm: 10, branch: 'open' },
};
function fourCard() {
  const st = state('mech.fb', Object.assign({ preset: 'wiper' }, FPRE.wiper));
  const I = { a: num(st.a, { min: 0.1 }), b: num(st.b, { min: 0.1 }), c: num(st.c, { min: 0.1 }), d: num(st.d, { min: 0.1 }), px: num(st.px), py: num(st.py), th2: num(st.th2), rpm: num(st.rpm, { min: 0 }), branch: sel(st.branch, [['open', 'Open (B above)'], ['crossed', 'Crossed (B below)']]) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), lg = el('div');
  function render() {
    const c = fbCalc(st), n = c.now;
    ctl.replaceChildren(controls(field('Ground a (mm)', I.a, 'between the fixed pivots'), field('Input crank b (mm)', I.b), field('Coupler c (mm)', I.c), field('Output rocker d (mm)', I.d),
      field('Crank angle θ2 (°)', I.th2, 'from the ground line'), field('Input speed (rpm)', I.rpm), field('Coupler point along A→B (mm)', I.px), field('Coupler point offset (mm)', I.py, 'to the left of A→B'), field('Assembly', I.branch)));
    out.replaceChildren(tiles(tile('Type', c.g.G ? 'Grashof' : 'Non-Grashof', '', c.g.type), tile('s + l / p + q', `${fmt(c.g.s + c.g.l, 1)} / ${fmt(c.g.pq, 1)}`, 'mm', 's + l ≤ p + q lets a link turn fully'),
      n ? tile('Output angle θ4', fmt(wrap(n.t4), 1), '°', `coupler at ${fmt(wrap(n.t3), 1)}°`) : null, n ? tile('Transmission angle', fmt(n.mu, 1), '°', 'aim 40–140°') : null,
      tile('Worst transmission angle', fmt(c.worst, 1), '°', `over the cycle ${fmt(c.mu1, 0)}–${fmt(c.mu2, 0)}°`),
      c.swing != null ? tile('Rocker swing', fmt(c.swing, 1), '°') : null, c.Q != null ? tile('Time ratio', fmt(c.Q, 3), '', 'slow stroke ÷ quick stroke') : null,
      n ? tile('Output speed', fmt(n.w * st.rpm, 1), 'rpm', `ω4/ω2 = ${fmt(n.w, 3)}; torque × ${fmt(Math.abs(1 / n.w), 2)}`) : null),
      !n ? verdict(`Cannot be assembled at θ2 = ${fmt(st.th2, 0)}°: the coupler and rocker cannot reach. ${c.full ? '' : 'This input does not turn fully: it rocks between the limits in the chart.'}`, 'bad') : null,
      n && !c.full ? verdict('The input link does not turn a full circle with these lengths: drive it as a rocker, or make the input the shortest link with s + l < p + q.', 'warn') : null,
      c.worst < 40 ? verdict(`Transmission angle falls to ${fmt(c.worst, 0)}°: the coupler pushes almost along the rocker, forces rise and the linkage may jam. Aim for at least 40°.`, c.worst < 20 ? 'bad' : 'warn') : null,
      c.g.cp ? note('Change point: at two positions all links line up and the linkage can flip to the crossed form. Add a stop or a second linkage out of phase.') : null);
    fig.replaceChildren(fbSvg(st, c));
    const pts = c.ok.map((s, i) => [s.th, c.t4u[i]]), wp = c.ok.map(s => [s.th, s.p.w]);
    lg.replaceChildren(lineChart(ch.svg, [{ label: 'Output angle θ4 (°)', pts }], { xlab: 'Crank angle θ2 (°)', ylab: 'θ4 (°)', H: 180, xlo: 0, xhi: 360, marks: [{ x: wrap(st.th2), label: 'now' }] }) || '');
  }
  bind('mech.fb', st, I, render); render();
  return card('Four-bar linkage', 'Grashof type, transmission angle, swing and coupler path', presetRow('mech.fb', st, I, FPRE, render, 'Linkage (sets link lengths)'), ctl, fig, out, h4('Output angle through one turn of the crank'), ch.node, lg,
    note('Grashof: with s the shortest and l the longest link, s + l ≤ p + q lets the shortest link turn fully. Position from the vector loop; transmission angle μ between coupler and rocker: cos μ = (c² + d² − f²) ÷ 2cd with f the diagonal A–O4. Crank-rocker swing and time ratio from the two toggle positions where crank and coupler line up. ω4/ω2 = b·sin(θ3 − θ2) ÷ (d·sin(θ3 − θ4)).'));
}
function fbSvg(st, c) {
  const n = c.now, k = [], all = [[0, 0], [st.a, 0], [-st.b, -st.b], [st.b, st.b]].concat(c.ok.map(s => s.p.P), c.ok.map(s => s.p.B));
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sc = Math.min(470 / (x1 - x0 || 1), 196 / (y1 - y0 || 1)), ox = 300 - (x0 + x1) / 2 * sc, oy = 166 + (y0 + y1) / 2 * sc;
  const X = p => ox + p[0] * sc, Y = p => oy - p[1] * sc, P = p => [X(p), Y(p)];
  k.push(title(16, 20, `Four-bar linkage: ${c.g.type.split(':')[0]}`));
  const gnd = (p) => { const [x, y] = P(p); return [sv('polygon', { points: `${x},${y} ${x - 9},${y + 13} ${x + 9},${y + 13}`, fill: 'none', stroke: DIM }), ln(x - 12, y + 13, x + 12, y + 13, { c: DIM })]; };
  k.push(ln(X([0, 0]), Y([0, 0]), X([st.a, 0]), Y([0, 0]), { c: DIM, d: '5 4' }), gnd([0, 0]), gnd([st.a, 0]));
  k.push(sv('circle', { cx: X([0, 0]), cy: Y([0, 0]), r: st.b * sc, fill: 'none', stroke: '#3a3f47', 'stroke-dasharray': '2 4' }));
  if (c.ok.length > 2) k.push(sv('polyline', { points: c.ok.map(s => P(s.p.P).join(',')).join(' '), fill: 'none', stroke: BLUE, 'stroke-width': 1.3, 'stroke-dasharray': '5 3' }));
  // labels first, then markers, each at the first candidate spot that is free (title, footer and joints already taken)
  const taken = [[10, 6, 330, 26], [380, 280, 590, 298]], free = b => !taken.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const tbox = (x, y, t, a) => { const w = t.length * 5.9 + 4, x0 = a === 'start' ? x : a === 'end' ? x - w : x - w / 2; return [x0, y - 11, x0 + w, y + 3]; };
  const putT = (cands, t, o) => { const c = cands.find(([x, y, a]) => free(tbox(x, y, t, a))) || cands[0]; taken.push(tbox(c[0], c[1], t, c[2])); k.push(T(c[0], c[1], t, { ...o, a: c[2], h: 1 })); return c; };
  const putI = (cands, key) => { const c = cands.find(([x, y]) => free([x - 9, y - 9, x + 9, y + 9])) || cands[0]; taken.push([c[0] - 9, c[1] - 9, c[0] + 9, c[1] + 9]); k.push(ii(c[0], c[1], key)); };
  const near = (c, t) => { const w = t.length * 5.9, x0 = c[2] === 'start' ? c[0] : c[2] === 'end' ? c[0] - w : c[0] - w / 2; return [[x0 + w + 11, c[1] - 4], [x0 - 11, c[1] - 4], [x0 + w / 2, c[1] - 20], [x0 + w / 2, c[1] + 13], [x0 + w + 11, c[1] + 12], [x0 - 11, c[1] + 12]]; };
  const gx = (X([0, 0]) + X([st.a, 0])) / 2, gy = Y([0, 0]);
  if (n) {
    const [Ax, Ay] = P(n.A), [Bx, By] = P(n.B), [Px, Py] = P(n.P), [Ox, Oy] = P([0, 0]), [Qx, Qy] = P([st.a, 0]);
    const r = 22, t2 = st.th2 * D2R, still = [];
    still.push(sv('polygon', { points: `${Ax},${Ay} ${Bx},${By} ${Px},${Py}`, fill: STEEL, 'fill-opacity': 0.18, stroke: 'none' }));
    still.push(ln(Ox, Oy, Ax, Ay, { c: AMBER, w: 5 }), ln(Ax, Ay, Bx, By, { c: STEEL, w: 5 }), ln(Qx, Qy, Bx, By, { c: GREEN, w: 5 }));
    for (const [x, y] of [[Ax, Ay], [Bx, By]]) { still.push(sv('circle', { cx: x, cy: y, r: 4.5, fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.5 })); taken.push([x - 6, y - 6, x + 6, y + 6]); }
    still.push(sv('circle', { cx: Px, cy: Py, r: 4, fill: BLUE }));
    still.push(sv('path', { d: `M${Ox + r},${Oy} A${r},${r} 0 ${wrap(st.th2) > 180 ? 1 : 0} 0 ${Ox + r * Math.cos(t2)},${Oy - r * Math.sin(t2)}`, fill: 'none', stroke: AMBER }));
    // Run: the linkage moves through its cycle (crank turning, or rocking across its range)
    const br = st.branch === 'crossed' ? -1 : 1, full = c.ok.length === 721, ths = sweepAngles(c.ok.map(s => s.th), full ? st.th2 : st.th2, full);
    const fr = ths.map(t => fbPos(st, t, br) || n).map(p => ({ A: P(p.A), B: P(p.B), Q: P(p.P) })), dur = full ? 4 : MO.lim(ths.length / 72 * 4, 2, 6);
    const run = MO.still() ? [] : [mover('polygon', fr, f => ({ points: `${f.A.join(',')} ${f.B.join(',')} ${f.Q.join(',')}` }), dur, { fill: STEEL, 'fill-opacity': 0.18 }),
      mover('line', fr, f => ({ x1: Ox, y1: Oy, x2: f.A[0], y2: f.A[1] }), dur, { stroke: AMBER, 'stroke-width': 5 }), mover('line', fr, f => ({ x1: f.A[0], y1: f.A[1], x2: f.B[0], y2: f.B[1] }), dur, { stroke: STEEL, 'stroke-width': 5 }),
      mover('line', fr, f => ({ x1: Qx, y1: Qy, x2: f.B[0], y2: f.B[1] }), dur, { stroke: GREEN, 'stroke-width': 5 }),
      ...['A', 'B'].map(j => mover('circle', fr, f => ({ cx: f[j][0], cy: f[j][1] }), dur, { r: 4.5, fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.5 })),
      mover('circle', fr, f => ({ cx: f.Q[0], cy: f.Q[1] }), dur, { r: 4.5, fill: BLUE })];
    k.push(MO.stillLayer(still), run.length ? MO.runLayer(run) : null);
    for (const [x, y] of [[Ox, Oy], [Qx, Qy]]) { k.push(sv('circle', { cx: x, cy: y, r: 4.5, fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.5 })); taken.push([x - 6, y - 6, x + 6, y + 6]); }
    const cx = (Ox + Qx) / 2, cy = Math.min(Oy, Ay, By) + 40;
    const side = (x1, y1, x2, y2, d) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, L = Math.hypot(x2 - x1, y2 - y1) || 1; let nx = -(y2 - y1) / L, ny = (x2 - x1) / L; if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const out = []; for (const f of [0.5, 0.3, 0.7]) for (const s of [1, -1]) { const x = x1 + (x2 - x1) * f + s * nx * d, y = y1 + (y2 - y1) * f + s * ny * d + 4; out.push([x, y, Math.abs(nx) < 0.35 ? 'middle' : s * nx > 0 ? 'start' : 'end']); } return out; };
    const links = [[Ox, Oy, Ax, Ay, `crank b ${fmt(st.b, 0)}`, AMBER, 'lkcrank'], [Ax, Ay, Bx, By, `coupler c ${fmt(st.c, 0)}`, INK, 'lkcoupler'], [Qx, Qy, Bx, By, `rocker d ${fmt(st.d, 0)}`, GREEN, 'lkrocker']];
    const placed = links.map(([x1, y1, x2, y2, t, col]) => putT(side(x1, y1, x2, y2, 12), t, { c: col, s: 10.5 }));
    const gt = `ground a ${fmt(st.a, 0)}`, gp = putT([[gx, gy + 30, 'middle'], [gx, gy + 44, 'middle'], [gx, gy - 10, 'middle']], gt, { s: 10.5 });
    const mt = `μ ${fmt(n.mu, 0)}°`, mp = putT([[Bx + 14, By - 12, 'start'], [Bx - 14, By - 12, 'end'], [Bx + 14, By + 18, 'start'], [Bx - 14, By + 18, 'end']], mt, { c: n.mu < 40 || n.mu > 140 ? RED : INK, s: 10.5 });
    links.forEach((l, i) => putI(near(placed[i], l[4]), l[6]));
    putI(near(gp, gt), 'lkground'); putI(near(mp, mt), 'lktrans');
    const pc = c.ok.reduce((a, s) => s.p.P[0] > a[0] ? s.p.P : a, [-Infinity, 0]); if (Number.isFinite(pc[0])) putI([[X(pc) + 13, Y(pc)], [X(pc) + 13, Y(pc) - 18], [X(pc) + 13, Y(pc) + 18], [X(pc) - 14, Y(pc) - 14]], 'lkpath');
  } else putT([[gx, gy + 30, 'middle']], `ground a ${fmt(st.a, 0)}`, { s: 10.5 });
  k.push(T(584, 292, 'dashed: path of the coupler point', { a: 'end', s: 10, c: BLUE }));
  return mk(600, 300, 'Four-bar linkage', k);
}

// ---------- slider-crank ----------
function scPos(s, th) { // crank r, rod l, offset e; slider moves along x at height e
  const t = th * D2R, u = s.r * Math.sin(t) - s.e, w = Math.sqrt(Math.max(0, s.l ** 2 - u * u)), up = s.r * Math.cos(t), upp = -s.r * Math.sin(t);
  const x = s.r * Math.cos(t) + w, wp = -u * up / w, wpp = -(up * up + u * upp) / w - (u * up) ** 2 / w ** 3;
  return { x, xp: -s.r * Math.sin(t) + wp, xpp: -s.r * Math.cos(t) + wpp, phi: Math.asin(u / s.l) * R2D };
}
function scCalc(s) {
  const om = s.rpm * 2 * Math.PI / 60, xT = Math.sqrt((s.l + s.r) ** 2 - s.e ** 2), xB = Math.sqrt((s.l - s.r) ** 2 - s.e ** 2), stroke = xT - xB;
  const tT = Math.asin(s.e / (s.l + s.r)) * R2D, tB = 180 + Math.asin(s.e / (s.l - s.r)) * R2D, back = tB - tT, Q = Math.max(back, 360 - back) / Math.min(back, 360 - back);
  const sw = []; for (let k = 0; k <= 360; k++) { const p = scPos(s, k); sw.push({ th: k, v: p.xp * om / 1000, a: p.xpp * om * om / 1000 }); }
  const vmax = Math.max(...sw.map(p => Math.abs(p.v))), amax = Math.max(...sw.map(p => Math.abs(p.a))), now = scPos(s, s.th);
  return { om, stroke, xT, xB, Q, sw, vmax, amax, now, vm: 2 * stroke * s.rpm / 60000, F: s.m * amax, phim: Math.asin(Math.min(1, (s.r + Math.abs(s.e)) / s.l)) * R2D, lam: s.r / s.l, ok: s.l > s.r + Math.abs(s.e) };
}
const SPRE = {
  engine: { name: 'Car engine', r: 43, l: 145, e: 0, rpm: 6000, m: 0.45, th: 60 },
  comp: { name: 'Air compressor', r: 30, l: 110, e: 0, rpm: 1450, m: 0.6, th: 60 },
  pump: { name: 'Reciprocating pump', r: 20, l: 90, e: 0, rpm: 300, m: 1.5, th: 60 },
  shaper: { name: 'Offset quick-return', r: 60, l: 200, e: 50, rpm: 60, m: 8, th: 60 },
  press: { name: 'Small crank press', r: 15, l: 120, e: 0, rpm: 120, m: 20, th: 150 },
};
function sliderCard() {
  const st = state('mech.sc', Object.assign({ preset: 'engine' }, SPRE.engine));
  const I = { r: num(st.r, { min: 0.1 }), l: num(st.l, { min: 0.1 }), e: num(st.e), rpm: num(st.rpm, { min: 0 }), m: num(st.m, { min: 0 }), th: num(st.th) };
  const ctl = el('div'), out = el('div'), fig = figBox(), c1 = chartBox(), l1 = el('div'), c2 = chartBox(), l2 = el('div');
  function render() {
    const c = scCalc(st);
    ctl.replaceChildren(controls(field('Crank radius r (mm)', I.r, 'half the stroke'), field('Connecting rod l (mm)', I.l, 'centre to centre'), field('Offset e (mm)', I.e, 'slider line above the crank centre'), field('Speed (rpm)', I.rpm), field('Reciprocating mass (kg)', I.m, 'piston, pin and ⅓ of the rod'), field('Crank angle (°)', I.th, 'from the slider line')));
    if (!c.ok) { out.replaceChildren(verdict('The rod must be longer than the crank radius plus the offset.', 'bad')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Stroke', fmt(c.stroke, 1), 'mm', st.e ? 'a little over 2r with offset' : '2r'), tile('Mean slider speed', fmt(c.vm, 2), 'm/s', 'engines under about 25 m/s'), tile('Peak slider speed', fmt(c.vmax, 2), 'm/s'),
      tile('Peak acceleration', fmt(c.amax, 0), 'm/s²', `${fmt(c.amax / 9.81, 0)} g`), tile('Peak inertia force', fmt(c.F, 0), 'N', 'mass × peak acceleration'), tile('Rod ratio r/l', fmt(c.lam, 3), '', `rod angle up to ${fmt(c.phim, 1)}°`),
      st.e ? tile('Time ratio', fmt(c.Q, 3), '', 'offset gives a quick return') : null, tile('At this angle', `${fmt(c.now.xp * c.om / 1000, 2)} m/s`, '', `${fmt(c.now.xpp * c.om * c.om / 1000, 0)} m/s², slider at ${fmt(c.now.x, 1)} mm`)),
      c.lam > 0.35 ? verdict(`Short rod (r/l = ${fmt(c.lam, 2)}): large side thrust on the slider and uneven acceleration. 0.25–0.33 is usual.`, 'warn') : null,
      c.vm > 25 ? verdict(`Mean slider speed ${fmt(c.vm, 1)} m/s is very high: piston and ring wear and inertia loads rise fast.`, 'warn') : null);
    fig.replaceChildren(scSvg(st, c));
    const mk_ = [{ x: wrap(st.th), label: 'now' }];
    l1.replaceChildren(lineChart(c1.svg, [{ label: 'Slider speed', pts: c.sw.map(p => [p.th, p.v]) }], { xlab: 'Crank angle (°)', ylab: 'Speed (m/s)', H: 160, marks: mk_ }) || '');
    l2.replaceChildren(lineChart(c2.svg, [{ label: 'Slider acceleration', pts: c.sw.map(p => [p.th, p.a]), color: RED }], { xlab: 'Crank angle (°)', ylab: 'Acceleration (m/s²)', H: 160, marks: mk_ }) || '');
  }
  bind('mech.sc', st, I, render); render();
  return card('Slider-crank', 'stroke, piston speed, acceleration and inertia force', presetRow('mech.sc', st, I, SPRE, render, 'Machine (sets sizes and speed)'), ctl, fig, out, h4('Slider speed'), c1.node, l1, h4('Slider acceleration'), c2.node, l2,
    note('Slider position x = r·cos θ + √(l² − (r·sin θ − e)²), differentiated exactly for speed and acceleration. With no offset the acceleration is close to r·ω²·(cos θ + (r/l)·cos 2θ): the second term is the second-order shaking force. An offset makes the forward and return strokes take different times.'));
}
function scSvg(st, c) {
  const k = [], span = c.xT + st.r + 30, sc = Math.min(470 / span, 120 / (2 * st.r + Math.abs(st.e) + 10)), ox = 70 + st.r * sc, oy = 170, X = x => ox + x * sc, Y = y => oy - y * sc;
  const t = st.th * D2R, A = [st.r * Math.cos(t), st.r * Math.sin(t)], Bx = c.now.x, By = st.e;
  k.push(title(16, 20, 'Slider-crank'));
  k.push(sv('circle', { cx: X(0), cy: Y(0), r: st.r * sc, fill: 'none', stroke: '#3a3f47', 'stroke-dasharray': '2 4' }));
  k.push(ln(X(c.xB) - 30, Y(By) + 16, X(c.xT) + 40, Y(By) + 16, { c: DIM, w: 1.5 }), ln(X(c.xB) - 30, Y(By) - 16, X(c.xT) + 40, Y(By) - 16, { c: DIM, w: 1.5 }));
  const still = [sv('rect', { x: X(Bx) - 22, y: Y(By) - 14, width: 44, height: 28, rx: 3, fill: '#2a3340', stroke: STEEL })];
  still.push(ln(X(0), Y(0), X(A[0]), Y(A[1]), { c: AMBER, w: 5 }), ln(X(A[0]), Y(A[1]), X(Bx), Y(By), { c: STEEL, w: 5 }));
  for (const [x, y] of [A, [Bx, By]]) still.push(sv('circle', { cx: X(x), cy: Y(y), r: 4.5, fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.5 }));
  // Run: one crank turn; the slider lingers at each dead centre and rushes through mid-stroke
  const fr = Array.from({ length: 73 }, (_, i) => { const th = st.th + 5 * i, tt = th * D2R; return { Ax: X(st.r * Math.cos(tt)), Ay: Y(st.r * Math.sin(tt)), Bx: X(scPos(st, th).x) }; });
  const run = MO.still() ? [] : [mover('rect', fr, f => ({ x: f.Bx - 22 }), 3, { y: Y(By) - 14, width: 44, height: 28, rx: 3, fill: '#2a3340', stroke: STEEL }),
    mover('line', fr, f => ({ x1: X(0), y1: Y(0), x2: f.Ax, y2: f.Ay }), 3, { stroke: AMBER, 'stroke-width': 5 }), mover('line', fr, f => ({ x1: f.Ax, y1: f.Ay, x2: f.Bx, y2: Y(By) }), 3, { stroke: STEEL, 'stroke-width': 5 }),
    mover('circle', fr, f => ({ cx: f.Ax, cy: f.Ay }), 3, { r: 4.5, fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.5 }), mover('circle', fr, f => ({ cx: f.Bx, cy: Y(By) }), 3, { r: 4.5, fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.5 })];
  k.push(MO.stillLayer(still), run.length ? MO.runLayer(run) : null, sv('circle', { cx: X(0), cy: Y(0), r: 4.5, fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.5 }));
  k.push(...dimL(X(c.xB), 252, X(c.xT), 252, `stroke ${fmt(c.stroke, 1)} mm`, { ly: 246 }), ln(X(c.xB), Y(By) + 18, X(c.xB), 258, { c: DIM, d: '3 3' }), ln(X(c.xT), Y(By) + 18, X(c.xT), 258, { c: DIM, d: '3 3' }));
  k.push(T(X(c.xB) - 4, 270, 'BDC', { s: 10 }), T(X(c.xT) + 4, 270, 'TDC', { s: 10 }));
  k.push(T(X(Bx), Y(By) - 24, 'slider', { s: 10.5, c: INK, h: 1 }), ii(X(Bx) + 34, Y(By) - 28, 'lkslider'), ii((X(A[0]) + X(Bx)) / 2, (Y(A[1]) + Y(By)) / 2 + 16, 'lkrod'), ii(X(c.xT) + 30, 252, 'lkstroke'));
  k.push(T(X(0), Y(0) + st.r * sc + 18, `crank r ${fmt(st.r, 0)}`, { c: AMBER, s: 10.5, h: 1 }));
  return mk(600, 282, 'Slider-crank', k);
}

// ---------- cam ----------
// normalised rise laws f(u), f'(u), f''(u) for u = 0..1
const LAWS = {
  cyc: ['Cycloidal', u => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI), u => 1 - Math.cos(2 * Math.PI * u), u => 2 * Math.PI * Math.sin(2 * Math.PI * u), 2, 2 * Math.PI, 'smooth: no jump in acceleration; best for speed'],
  p345: ['3-4-5 polynomial', u => 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5, u => 30 * u ** 2 - 60 * u ** 3 + 30 * u ** 4, u => 60 * u - 180 * u ** 2 + 120 * u ** 3, 1.875, 10 / Math.sqrt(3), 'smooth acceleration, a lower peak than cycloidal'],
  shm: ['Simple harmonic', u => (1 - Math.cos(Math.PI * u)) / 2, u => Math.PI / 2 * Math.sin(Math.PI * u), u => Math.PI ** 2 / 2 * Math.cos(Math.PI * u), Math.PI / 2, Math.PI ** 2 / 2, 'acceleration jumps at the ends: noisy with dwells'],
  para: ['Constant acceleration (parabolic)', u => u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, u => u < 0.5 ? 4 * u : 4 * (1 - u), u => u < 0.5 ? 4 : -4, 2, 4, 'lowest peak acceleration, but it jumps: shock'],
};
// lift s (mm), s' (mm/rad), s'' (mm/rad²) at cam angle θ (°)
function camLift(c, th) {
  const L = LAWS[c.law] || LAWS.cyc, t = wrap(th), b1 = c.b1, b2 = c.b2, b3 = c.b3, B1 = b1 * D2R, B3 = b3 * D2R;
  if (t < b1) { const u = t / b1; return { s: c.h * L[1](u), s1: c.h * L[2](u) / B1, s2: c.h * L[3](u) / B1 ** 2, seg: 'rise' }; }
  if (t < b1 + b2) return { s: c.h, s1: 0, s2: 0, seg: 'dwell high' };
  if (t < b1 + b2 + b3) { const u = (t - b1 - b2) / b3; return { s: c.h * (1 - L[1](u)), s1: -c.h * L[2](u) / B3, s2: -c.h * L[3](u) / B3 ** 2, seg: 'return' }; }
  return { s: 0, s1: 0, s2: 0, seg: 'dwell low' };
}
function camCalc(c) {
  const om = c.rpm * 2 * Math.PI / 60, R0 = c.Rb + c.Rr, N = 720, pts = [];
  for (let k = 0; k <= N; k++) {
    const th = k * 360 / N, l = camLift(c, th), r = R0 + l.s, phi = Math.atan2(l.s1, r) * R2D, den = r * r + 2 * l.s1 ** 2 - r * l.s2, rho = (r * r + l.s1 ** 2) ** 1.5 / den;
    pts.push({ th, ...l, v: l.s1 * om / 1000, a: l.s2 * om * om / 1000, phi, rho, r });
  }
  const conv = pts.filter(p => p.rho > 0), rhoMin = conv.length ? Math.min(...conv.map(p => p.rho)) : Infinity, concave = pts.filter(p => p.rho < 0);
  const vmax = Math.max(...pts.map(p => Math.abs(p.v))), amax = Math.max(...pts.map(p => p.a)), amin = Math.min(...pts.map(p => p.a)), phimax = Math.max(...pts.map(p => Math.abs(p.phi)));
  const prof = pts.map((p, i) => { // cam surface: pitch curve moved in by the roller radius
    const q = j => { const pp = pts[(j + N) % N], a = (90 + pp.th) * D2R; return [pp.r * Math.cos(a), pp.r * Math.sin(a)]; };
    const P = q(i), A = q(i - 1), B = q(i + 1), tx = B[0] - A[0], ty = B[1] - A[1], L = Math.hypot(tx, ty) || 1;
    return [P[0] - c.Rr * ty / L, P[1] + c.Rr * tx / L];
  });
  const L = LAWS[c.law] || LAWS.cyc;
  return { om, R0, pts, rhoMin, concave: concave.length ? Math.min(...concave.map(p => -p.rho)) : null, vmax, amax, amin, phimax, prof, Fsp: c.m * Math.max(0, -amin), now: camLift(c, c.th), law: L, rest: 360 - c.b1 - c.b2 - c.b3 };
}
const CPRE = {
  pack: { name: 'Packaging machine pusher', h: 25, b1: 120, b2: 60, b3: 120, law: 'cyc', rpm: 120, Rb: 40, Rr: 10, m: 0.8, th: 60 },
  valve: { name: 'Engine valve (high speed)', h: 9, b1: 70, b2: 0, b3: 70, law: 'p345', rpm: 3000, Rb: 18, Rr: 6, m: 0.12, th: 35 },
  index: { name: 'Indexing feed (slow)', h: 40, b1: 90, b2: 90, b3: 90, law: 'shm', rpm: 30, Rb: 50, Rr: 12, m: 2, th: 45 },
  lift: { name: 'Lift-and-dwell table', h: 15, b1: 100, b2: 80, b3: 100, law: 'para', rpm: 60, Rb: 45, Rr: 10, m: 3, th: 50 },
  tight: { name: 'Compact cam (check undercut)', h: 20, b1: 60, b2: 30, b3: 60, law: 'cyc', rpm: 200, Rb: 20, Rr: 12, m: 0.4, th: 30 },
};
function camCard() {
  const st = state('mech.cam', Object.assign({ preset: 'pack' }, CPRE.pack));
  const I = { h: num(st.h, { min: 0.01 }), b1: num(st.b1, { min: 1, max: 358 }), b2: num(st.b2, { min: 0, max: 358 }), b3: num(st.b3, { min: 1, max: 358 }), law: sel(st.law, Object.entries(LAWS).map(([k, v]) => [k, v[0]])),
    rpm: num(st.rpm, { min: 0 }), Rb: num(st.Rb, { min: 1 }), Rr: num(st.Rr, { min: 0 }), m: num(st.m, { min: 0 }), th: num(st.th) };
  const ctl = el('div'), out = el('div'), fig = figBox(), c1 = chartBox(), l1 = el('div'), c2 = chartBox(), l2 = el('div');
  function render() {
    ctl.replaceChildren(controls(field('Lift h (mm)', I.h), field('Rise over (°)', I.b1), field('Dwell at top (°)', I.b2), field('Return over (°)', I.b3), field('Motion law', I.law), field('Cam speed (rpm)', I.rpm),
      field('Base circle radius Rb (mm)', I.Rb, 'smallest cam radius'), field('Roller radius Rr (mm)', I.Rr, '0 = knife edge'), field('Follower mass (kg)', I.m, 'moving parts'), field('Cam angle now (°)', I.th)));
    if (st.b1 + st.b2 + st.b3 > 360) { out.replaceChildren(verdict('Rise + dwell + return must not exceed 360°.', 'bad')); fig.replaceChildren(); return; }
    const c = camCalc(st), under = Number.isFinite(c.rhoMin) && c.rhoMin <= st.Rr;
    out.replaceChildren(tiles(tile('Peak follower speed', fmt(c.vmax, 3), 'm/s', `Cv ${fmt(c.law[4], 3)} × h·ω/β`), tile('Peak acceleration', `${fmt(c.amax, 1)} / ${fmt(c.amin, 1)}`, 'm/s²', `Ca ${fmt(c.law[5], 3)} × h·ω²/β²`),
      tile('Largest pressure angle', fmt(c.phimax, 1), '°', 'aim ≤ 30° for a sliding follower'), tile('Smallest cam radius of curvature', Number.isFinite(c.rhoMin) ? fmt(c.rhoMin - st.Rr, 1) : '–', 'mm', `pitch curve ${fmt(c.rhoMin, 1)} mm − roller`),
      tile('Spring force to keep contact', fmt(c.Fsp, 1), 'N', 'mass × largest deceleration; add 25–50%'), tile('Low dwell', fmt(c.rest, 0), '°', 'rest of the turn'),
      tile('Now', `${fmt(c.now.s, 2)} mm`, '', c.now.seg)),
      under ? verdict(`Undercut: the pitch curve bends tighter (${fmt(c.rhoMin, 1)} mm) than the roller radius ${fmt(st.Rr, 1)} mm, so the cam cannot be cut to give this motion. Bigger base circle, smaller roller or a longer rise angle.`, 'bad')
        : Number.isFinite(c.rhoMin) && c.rhoMin - st.Rr < 0.3 * st.Rr ? verdict('Sharp nose on the cam: high contact stress. A larger base circle or smaller roller helps.', 'warn') : null,
      c.phimax > 30 ? verdict(`Pressure angle reaches ${fmt(c.phimax, 0)}°: the side load on the follower guide grows with tan φ and it may jam. Larger base circle or longer rise angle.`, c.phimax > 45 ? 'bad' : 'warn') : null,
      c.concave != null ? note(`The cam has a concave part (radius ${fmt(c.concave, 1)} mm): the cutter must be smaller than that.`) : null,
      st.law === 'shm' && st.b2 + (360 - st.b1 - st.b2 - st.b3) > 0 ? note('Simple harmonic motion with dwells has a step in acceleration at each end: fine slowly, noisy and wearing at speed. Use cycloidal or 3-4-5.') : null);
    fig.replaceChildren(camSvg(st, c));
    const mk_ = [{ x: wrap(st.th), label: 'now' }];
    l1.replaceChildren(lineChart(c1.svg, [{ label: 'Lift', pts: c.pts.map(p => [p.th, p.s]) }], { xlab: 'Cam angle (°)', ylab: 'Lift (mm)', H: 150, ylo: 0, xlo: 0, xhi: 360, marks: mk_ }) || '');
    l2.replaceChildren(lineChart(c2.svg, [{ label: 'Acceleration', pts: c.pts.map(p => [p.th, p.a]), color: RED }], { xlab: 'Cam angle (°)', ylab: 'Acceleration (m/s²)', H: 150, xlo: 0, xhi: 360, marks: mk_ }) || '');
  }
  bind('mech.cam', st, I, render); render();
  return card('Cam and roller follower', 'motion law, pressure angle, undercut and spring force', presetRow('mech.cam', st, I, CPRE, render, 'Duty (sets lift, angles and speed)'), ctl, fig, out, h4('Follower lift'), c1.node, l1, h4('Follower acceleration'), c2.node, l2,
    note('In-line translating roller follower. Speed = ds/dθ·ω, acceleration = d²s/dθ²·ω². Pressure angle tan φ = (ds/dθ) ÷ (Rb + Rr + s). Radius of curvature of the pitch curve ρ = (r² + r′²)^1.5 ÷ (r² + 2r′² − r·r″); the cam surface radius is ρ − Rr and must stay positive. The spring must hold the follower on the cam where the cam decelerates it.'));
}
function camSvg(st, c) {
  const k = [], rmax = c.R0 + st.h + st.Rr, sc = 112 / rmax, cx = 150, cy = 166, t0 = st.th * D2R;
  const rot = p => { const a = Math.atan2(p[1], p[0]) - t0, r = Math.hypot(p[0], p[1]); return [cx + r * Math.cos(a) * sc, cy - r * Math.sin(a) * sc]; };
  k.push(title(16, 20, `${c.law[0]} cam, ${fmt(st.h, 1)} mm lift`));
  const now = camLift(st, st.th), ry = cy - (c.R0 + now.s) * sc, prof = { points: c.prof.map(p => rot(p).join(',')).join(' '), fill: '#2a3340', stroke: STEEL, 'stroke-width': 1.5 };
  // Run: the cam turns clockwise once every 4 s and the follower rises, dwells and returns with it
  const fr = Array.from({ length: 91 }, (_, i) => { const l = camLift(st, st.th + 4 * i); return { y: cy - (c.R0 + l.s) * sc, s: l.s, th: wrap(st.th + 4 * i) }; });
  const runK = MO.still() ? [] : [MO.spin(sv('g', {}, sv('polygon', prof), sv('circle', { cx: cx + st.Rb * sc * 0.45, cy, r: 2.5, fill: STEEL })), cx, cy, 4, 1),
    mover('line', fr, f => ({ y1: f.y - st.Rr * sc }), 4, { x1: cx, x2: cx, y2: 34, stroke: STEEL, 'stroke-width': 6 }), mover('circle', fr, f => ({ cy: f.y }), 4, { cx, r: Math.max(2, st.Rr * sc), fill: '#3b4655', stroke: INK, 'stroke-width': 1.5 })];
  k.push(MO.stillLayer(sv('polygon', prof), ln(cx, ry - st.Rr * sc, cx, 34, { c: STEEL, w: 6 }), sv('circle', { cx, cy: ry, r: Math.max(2, st.Rr * sc), fill: '#3b4655', stroke: INK, 'stroke-width': 1.5 })), runK.length ? MO.runLayer(runK) : null);
  k.push(sv('circle', { cx, cy, r: st.Rb * sc, fill: 'none', stroke: DIM, 'stroke-dasharray': '4 3' }), sv('circle', { cx, cy, r: 5, fill: INK }));
  k.push(ln(cx - 16, 52, cx - 16, 92, { c: DIM, w: 2 }), ln(cx + 16, 52, cx + 16, 92, { c: DIM, w: 2 }));
  const ph = Math.atan2(now.s1, c.R0 + now.s); k.push(MO.stillLayer(ln(cx, ry, cx - Math.sin(ph) * 48, ry + Math.cos(ph) * 48, { c: AMBER, d: '4 3' }), ln(cx, ry, cx, ry + 48, { c: DIM, d: '2 3' })));
  k.push(T(cx + 26, ry + 40, `φ ${fmt(ph * R2D, 0)}°`, { a: 'start', c: AMBER, s: 10.5, h: 1 }));
  k.push(ii(cx - Math.SQRT1_2 * st.Rb * sc - 8, cy + Math.SQRT1_2 * st.Rb * sc + 8, 'cmbase'), ii(cx + st.Rr * sc + 16, ry - 4, 'cmroller'), ii(cx + 74, ry + 36, 'cmpress'));
  k.push(T(cx, cy + rmax * sc + 2 > 290 ? 290 : cy + rmax * sc + 2, `base circle Rb ${fmt(st.Rb, 0)}`, { s: 10, h: 1 }));
  // lift diagram on the right
  const gx = 330, gw = 250, gy = 70, gh = 150, Xg = t => gx + t / 360 * gw, Yg = s => gy + gh - s / st.h * (gh - 20);
  k.push(T(gx, gy - 14, 'Lift through one turn', { a: 'start', c: INK, s: 11, w: 600 }), ln(gx, gy + gh, gx + gw, gy + gh, { c: DIM }), ln(gx, gy, gx, gy + gh, { c: DIM }));
  k.push(sv('polyline', { points: c.pts.filter((p, i) => i % 4 === 0).map(p => `${Xg(p.th)},${Yg(p.s)}`).join(' '), fill: 'none', stroke: BLUE, 'stroke-width': 2 }));
  const segs = [[0, st.b1, 'rise'], [st.b1, st.b1 + st.b2, 'dwell'], [st.b1 + st.b2, st.b1 + st.b2 + st.b3, 'return'], [st.b1 + st.b2 + st.b3, 360, 'dwell']];
  segs.forEach(([a, b, t]) => { if (b - a < 30) return; k.push(T((Xg(a) + Xg(b)) / 2, gy + gh + 16, t, { s: 10 })); k.push(ln(Xg(b), gy + gh - 4, Xg(b), gy + gh + 4, { c: DIM })); });
  k.push(MO.stillLayer(ln(Xg(wrap(st.th)), gy, Xg(wrap(st.th)), gy + gh, { c: AMBER, d: '4 3' }), sv('circle', { cx: Xg(wrap(st.th)), cy: Yg(now.s), r: 4, fill: AMBER })));
  if (!MO.still()) { const kt = [], cxs = [], cys = []; fr.forEach((f, i) => { kt.push(i / 90); cxs.push(+Xg(f.th).toFixed(1)); cys.push(+Yg(f.s).toFixed(1)); });
    // the marker jumps back to the start at 360°: discrete step there so it does not slide backwards across the chart
    const mk1 = sv('circle', { cx: cxs[0], cy: cys[0], r: 4, fill: AMBER }), ln1 = sv('line', { x1: cxs[0], x2: cxs[0], y1: gy, y2: gy + gh, stroke: AMBER, 'stroke-dasharray': '4 3' });
    const wrapI = fr.findIndex((f, i) => i && f.th < fr[i - 1].th);
    const vals = a => wrapI > 0 ? a.slice(0, wrapI).concat([a[wrapI]], a.slice(wrapI)) : a, kts = wrapI > 0 ? kt.slice(0, wrapI).concat([kt[wrapI] - 1e-4], kt.slice(wrapI)) : kt;
    const ktS = kts.map(v => v.toFixed(4)).join(';'), cx2 = wrapI > 0 ? cxs.slice(0, wrapI).concat([Xg(360)], cxs.slice(wrapI)) : cxs, cy2 = vals(cys);
    MO.anim(mk1, 'cx', cx2, 4, { kt: ktS, mode: 'linear' }); MO.anim(mk1, 'cy', cy2, 4, { kt: ktS, mode: 'linear' }); MO.anim(ln1, 'x1', cx2, 4, { kt: ktS, mode: 'linear' }); MO.anim(ln1, 'x2', cx2, 4, { kt: ktS, mode: 'linear' });
    k.push(MO.runLayer(ln1, mk1)); }
  k.push(...dimL(gx + gw + 8, Yg(st.h), gx + gw + 8, gy + gh, '', {}), T(gx + gw + 4, Yg(st.h) - 6, `h ${fmt(st.h, 1)}`, { a: 'end', s: 10, c: INK }), ii(gx + gw - 46, Yg(st.h) - 10, 'cmlift'));
  k.push(T(gx, gy + gh + 34, 'Amber: where the follower is now', { a: 'start', s: 10 }));
  return mk(600, 300, 'Cam and roller follower', k);
}

function refCard() {
  return card('Linkage and cam reference', 'types, laws and design rules',
    h4('Four-bar types (s shortest, l longest)'),
    table(['Condition', 'Shortest link is', 'Type'], [['s + l < p + q', 'the ground', 'double crank (drag link)'], ['s + l < p + q', 'a side link', 'crank-rocker'], ['s + l < p + q', 'the coupler', 'double rocker'], ['s + l = p + q', 'any', 'change point (parallelogram, kite)'], ['s + l > p + q', 'any', 'triple rocker: nothing turns fully']]),
    h4('Cam motion laws (rise h over β, cam speed ω)'),
    table(['Law', 'Peak speed ÷ (h·ω/β)', 'Peak acceleration ÷ (h·ω²/β²)', 'Notes'], Object.values(LAWS).map(L => [L[0], fmt(L[4], 3), fmt(L[5], 3), L[6]])),
    h4('Design rules'),
    list(['Transmission angle between 40° and 140° through the whole cycle; 45–135° for fast machines.', 'Pressure angle under 30° for a translating follower, under 45° for a swinging arm.', 'Pick the motion law first, then grow the base circle until the pressure angle and curvature are acceptable.',
      'Roller radius smaller than the smallest convex radius of the pitch curve, or the cam undercuts.', 'At high speed use cycloidal or polynomial laws: a step in acceleration means an impact every revolution.', 'Toggle positions (links in line) give huge mechanical advantage: used on clamps, presses and over-centre latches.']),
    note('Formulas from Norton, Design of Machinery, and Shigley, Theory of Machines and Mechanisms.'));
}

$('#view-linkage')?.replaceChildren(grid(col(fourCard(), camCard()), col(sliderCard(), refCard())));
window.CMS.linkage = { grashof, fbPos, fbCalc, scPos, scCalc, camLift, camCalc, LAWS };

})();
