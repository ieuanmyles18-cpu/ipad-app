/* Aerodynamics › Shapes & layout: a wing layout designer (planform type, sweep, taper, dihedral, wing position)
   and a gallery of planforms, dihedral and wing positions, tails, wing tips and low-observable (stealth) shaping,
   each with what it is good and bad at. Drawings are generic shapes, not any particular aircraft. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, chips } = U;
const $ = s => document.querySelector(s);
const D2R = Math.PI / 180, INK = 'var(--text-primary)', DIM = 'var(--text-secondary)', BLUE = '#7fb2ff';
let gid = 0;
const grad = (id, c1, c2) => sv('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, sv('stop', { offset: '0%', 'stop-color': c1 }), sv('stop', { offset: '100%', 'stop-color': c2 }));
const fillDefs = () => { const id = 'sh' + (++gid); return [id, sv('defs', {}, grad(id, 'rgba(110,170,255,.42)', 'rgba(70,120,210,.12)'))]; };

// ---------- parametric planforms: half wing, y = spanwise, x = chordwise (aft positive) ----------
const TYPES = {
  rect: { name: 'Rectangular', b: 10, cr: 1.6, lam: 1, sw: 0 },
  taper: { name: 'Tapered', b: 10, cr: 2, lam: 0.45, sw: 3 },
  ellipse: { name: 'Elliptical', b: 10, cr: 2, lam: 0, sw: 0 },
  glider: { name: 'High aspect ratio', b: 16, cr: 1.1, lam: 0.4, sw: 1 },
  swept: { name: 'Swept back', b: 10, cr: 2.6, lam: 0.3, sw: 35 },
  fwd: { name: 'Forward swept', b: 10, cr: 2.4, lam: 0.4, sw: -25 },
  delta: { name: 'Delta', b: 7, cr: 5.5, lam: 0, sw: 0 },
  cranked: { name: 'Cranked (double) delta', b: 8, cr: 6, lam: 0.12, sw: 45 },
  ogive: { name: 'Ogee / ogival delta', b: 6.5, cr: 7, lam: 0, sw: 0 },
  flying: { name: 'Flying wing', b: 12, cr: 3.2, lam: 0.25, sw: 30 },
};
function half(type, { b, cr, lam, sw }) {
  const N = 48, le = [], te = [], h = b / 2, t = Math.tan(sw * D2R);
  for (let i = 0; i <= N; i++) {
    const n = i / N, y = n * h; let x, c;
    if (type === 'rect') { x = 0; c = cr; }
    else if (type === 'ellipse') { c = cr * Math.sqrt(Math.max(0, 1 - n * n)); x = 0.25 * (cr - c) + y * t; }
    else if (type === 'delta') { c = Math.max(cr * 0.02, cr * (1 - n)); x = cr - c; }
    else if (type === 'ogive') { x = cr * 0.92 * (1 - (1 - n) ** 1.8); c = Math.max(cr * 0.03, cr - x); }
    else if (type === 'cranked') {
      const nk = 0.4, yk = nk * h, t1 = Math.tan(Math.min(80, sw + 22) * D2R), xk = yk * t1, xt = xk + (h - yk) * t, tet = xt + lam * cr;
      if (n <= nk) { x = y * t1; c = cr - x; } else { x = xk + (y - yk) * t; const tex = cr + (tet - cr) * (y - yk) / (h - yk); c = Math.max(0.02 * cr, tex - x); }
    }
    else { c = cr * (1 - (1 - lam) * n); x = y * t; }
    le.push([y, x]); te.push([y, x + c]);
  }
  return { le, te };
}
function props(type, p) {
  const { le, te } = half(type, p), n = le.length; let S = 0, M = 0, Y = 0, X = 0;
  for (let i = 1; i < n; i++) { const dy = le[i][0] - le[i - 1][0], c0 = te[i - 1][1] - le[i - 1][1], c1 = te[i][1] - le[i][1], c = (c0 + c1) / 2, y = (le[i][0] + le[i - 1][0]) / 2, xl = (le[i][1] + le[i - 1][1]) / 2; S += c * dy; M += c * c * dy; Y += c * y * dy; X += xl * c * dy; }
  S *= 2; const mac = 2 * M / S, ymac = 2 * Y / S, xmac = 2 * X / S, b = p.b, AR = b * b / S;
  const tip = n - 1, swLE = Math.atan((le[tip][1] - le[0][1]) / (b / 2)) / D2R;
  const q = f => Math.atan(((le[tip][1] + f * (te[tip][1] - le[tip][1])) - (le[0][1] + f * (te[0][1] - le[0][1]))) / (b / 2)) / D2R;
  return { S, AR, mac, ymac, xmac, swLE, sw25: q(0.25), sw50: q(0.5), lam: (te[tip][1] - le[tip][1]) / (te[0][1] - le[0][1]) };
}
function oswaldFor(type, AR, swLE) {
  const straight = 1.78 * (1 - 0.045 * AR ** 0.68) - 0.64, swept = 4.61 * (1 - 0.045 * AR ** 0.68) * Math.cos(Math.abs(swLE) * D2R) ** 0.15 - 3.1;
  const e = Math.abs(swLE) > 30 ? swept : straight;
  return Math.min(0.95, Math.max(0.4, e + (type === 'ellipse' ? 0.04 : 0)));
}

// ---------- the shared wing: one definition used by Shapes & layout, Wings lift & drag, Performance and Mass & balance ----------
const AF = {
  naca2412: { name: 'NACA 2412 (general aviation)', a0: 0.105, z: -2.1, clmax: 1.6, tc: 12 },
  naca4412: { name: 'NACA 4412 (high camber)', a0: 0.105, z: -4, clmax: 1.65, tc: 12 },
  naca23015: { name: 'NACA 23015 (thick, low moment)', a0: 0.104, z: -1.1, clmax: 1.65, tc: 15 },
  naca0012: { name: 'NACA 0012 (symmetric)', a0: 0.105, z: 0, clmax: 1.45, tc: 12 },
  clarky: { name: 'Clark Y (flat bottom)', a0: 0.1, z: -3.5, clmax: 1.4, tc: 11.7 },
  e387: { name: 'Eppler 387 (low Re, RC / UAV)', a0: 0.1, z: -3.2, clmax: 1.25, tc: 9.1 },
  mh60: { name: 'MH 60 (reflexed, flying wing)', a0: 0.1, z: -0.8, clmax: 1.0, tc: 10.1 },
  s1223: { name: 'Selig S1223 (high lift, low Re)', a0: 0.1, z: -8, clmax: 2.1, tc: 12.1 },
  flat: { name: 'Flat plate / foam sheet', a0: 0.09, z: 0, clmax: 0.8, tc: 3 },
};
const WDEF = { type: 'taper', b: 10, cr: 1.5, lam: 0.45, sw: 3, dih: 4, pos: 'low', style: 'straight', af: 'naca2412', twist: 2, tail: 'conv', tip: 'round' };
// fudge factors (typical first-estimate values): tails change zero-lift drag and the trimmed CLmax (tail download or reflex),
// tips change the span efficiency (Oswald e) and add a little parasite drag
const TAILS = {
  conv: { name: 'Conventional tail', cd0: 1, cl: 0.95, why: 'tail download to trim costs about 5% of CLmax' },
  t: { name: 'T-tail', cd0: 0.99, cl: 0.96, why: 'cleaner air and fin endplate; check for deep stall' },
  cross: { name: 'Cruciform tail', cd0: 1, cl: 0.95, why: 'like a conventional tail' },
  v: { name: 'V-tail', cd0: 0.97, cl: 0.94, why: 'less wetted area; slightly more trim loss' },
  iv: { name: 'Inverted V-tail', cd0: 0.97, cl: 0.94, why: 'less wetted area; slightly more trim loss' },
  h: { name: 'H-tail / twin fin', cd0: 1.02, cl: 0.95, why: 'extra fin area and junctions' },
  canard: { name: 'Canard', cd0: 0.99, cl: 0.97, why: 'foreplane lifts up, but must stall before the wing' },
  none: { name: 'Tailless', cd0: 0.92, cl: 0.88, why: 'no tail drag, but reflex or elevon trim and no flaps cut CLmax' },
};
const TIPS = {
  square: { name: 'Square tips', e: 0.96, cd0: 1, why: 'stronger tip vortex' },
  round: { name: 'Rounded tips', e: 1, cd0: 1, why: 'baseline' },
  raked: { name: 'Raked tips', e: 1.05, cd0: 1, why: 'higher effective span' },
  revrake: { name: 'Reverse-raked tips', e: 1.02, cd0: 1, why: 'tip vortex moved forward and outboard; gentler tip stall' },
  winglet: { name: 'Winglets', e: 1.07, cd0: 1.01, why: 'lower induced drag, some extra wetted area' },
  blended: { name: 'Blended winglets', e: 1.09, cd0: 1.01, why: 'lower induced drag, smooth junction' },
  fence: { name: 'Tip fences', e: 1.03, cd0: 1.005, why: 'small induced-drag gain' },
};
const wing = state('aero.layout', WDEF);
if (!AF[wing.af]) wing.af = 'naca2412';
if (!TAILS[wing.tail]) wing.tail = 'conv'; if (!TIPS[wing.tip]) wing.tip = 'round';
const subs = new Set();
function wingCalc(w = wing) {
  const p = { b: +w.b, cr: +w.cr, lam: +w.lam, sw: +w.sw }, r = props(w.type, p), e = oswaldFor(w.type, r.AR, r.swLE), af = AF[w.af] || AF.naca2412;
  const kap = af.a0 * 180 / Math.PI / (2 * Math.PI), th = Math.tan(r.sw50 * D2R), a = 2 * Math.PI * r.AR / (2 + Math.sqrt(4 + (r.AR / kap) ** 2 * (1 + th * th))) * D2R;
  const CLmax = 0.9 * af.clmax * Math.cos(r.sw25 * D2R), alpha0 = af.z + 0.4 * (+w.twist || 0);
  const tail = TAILS[w.tail] || TAILS.conv, tip = TIPS[w.tip] || TIPS.round;
  return { ...r, p, eWing: e, e: Math.min(0.98, e * tip.e), a, af, CLmax, CLtrim: CLmax * tail.cl, cd0k: tail.cd0 * tip.cd0, tail, tip, alpha0, b: p.b, cr: p.cr, ct: p.cr * r.lam };
}
function setWing(patch, from) { Object.assign(wing, patch); window.CMS.store.set('aero.layout', wing); subs.forEach(f => f !== from && f()); }
const notify = from => { window.CMS.store.set('aero.layout', wing); subs.forEach(f => f !== from && f()); };
const afSel = v => sel(v, Object.entries(AF).map(([k, a]) => [k, a.name]));
const wingInputs = () => ({ type: sel(wing.type, Object.entries(TYPES).map(([k, t]) => [k, t.name])), b: num(wing.b, { min: 0.1 }), cr: num(wing.cr, { min: 0.01 }), lam: num(wing.lam, { min: 0, max: 1, step: 0.05 }), sw: num(wing.sw, { min: -45, max: 75 }),
  af: afSel(wing.af), twist: num(wing.twist, { min: -5, max: 8 }) });
// keep a card's inputs in step with the shared wing; type change resets taper and sweep to the planform's typical values
function wireWing(I, render) {
  let lastType = wing.type;
  const sync = () => { for (const k in I) if (k in wing && document.activeElement !== I[k]) I[k].value = wing[k]; const uses = { lam: !['rect', 'ellipse', 'delta', 'ogive'].includes(wing.type), sw: !['rect', 'delta', 'ogive'].includes(wing.type) }; if (I.lam) I.lam.disabled = !uses.lam; if (I.sw) I.sw.disabled = !uses.sw; };
  const self = () => { lastType = wing.type; sync(); render(); };
  subs.add(self);
  for (const [k, n] of Object.entries(I)) n.addEventListener(n.tagName === 'SELECT' ? 'change' : 'input', () => {
    wing[k] = n.type === 'number' ? (n.value === '' ? '' : +n.value) : n.value;
    if (k === 'type' && wing.type !== lastType) { const t = TYPES[wing.type]; Object.assign(wing, { lam: t.lam, sw: t.sw }); lastType = wing.type; }
    sync(); render(); notify(self);
  });
  sync();
}

// top view of an aircraft built on a planform: nose up, wing mirrored about the centreline
function topView({ type, p, W = 160, H = 120, fuselage = true, tail = true, tailKind, tipKind, extra, highlight }) {
  if (tailKind) tail = tailKind !== 'none';
  const [id, defs] = fillDefs(), s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'aero-fig sh-fig', role: 'img', 'aria-label': TYPES[type]?.name || type });
  const { le, te } = half(type, p), h = p.b / 2, xmin = Math.min(...le.map(q => q[1])), xmax = Math.max(...te.map(q => q[1]));
  const deltaLike = ['delta', 'ogive', 'cranked'].includes(type), fl = fuselage ? (deltaLike ? [xmin - (tailKind === 'canard' ? 0.5 : 0.12) * p.cr, xmax + 0.05 * p.cr] : [xmin - 0.35 * p.cr - 0.06 * p.b, xmax + (tail ? 0.6 * p.cr + 0.1 * p.b : 0.2 * p.cr)]) : [xmin, xmax];
  const ext = tipKind === 'raked' ? 1.14 : tipKind === 'revrake' ? 1.1 : tipKind === 'round' ? 1.06 : 1;
  const lo = Math.min(fl[0], xmin), hi = Math.max(fl[1], xmax), pad = 10, sc = Math.min((W - 2 * pad) / (p.b * ext), (H - 2 * pad) / (hi - lo));
  const cx = W / 2, oy = H / 2 - (lo + hi) / 2 * sc, P = (y, x) => `${(cx + y * sc).toFixed(1)},${(oy + x * sc).toFixed(1)}`;
  // tip shape: extra points between the leading- and trailing-edge tip (right half; mirrored for the left)
  const tl = le[le.length - 1], tt = te[te.length - 1], ctip = tt[1] - tl[1], tipPts = [];
  if (tipKind === 'round' && ctip > 0.01 * p.cr) { const ry = Math.min(0.45 * ctip, 0.04 * p.b), xm = (tl[1] + tt[1]) / 2; for (let i = 1; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 12; tipPts.push([h + ry * Math.cos(a), xm + ctip / 2 * Math.sin(a)]); } }
  if (tipKind === 'raked') { const rk = Math.max(0.06 * p.b, 0.4 * ctip); tipPts.push([h + rk, tt[1] + 0.15 * ctip]); }
  if (tipKind === 'revrake') { const rk = Math.max(0.045 * p.b, 0.3 * ctip); tipPts.push([h + rk, tl[1] - 0.05 * ctip]); }
  const right = [...le, ...tipPts, ...te.slice().reverse()];
  const outline = [...right.map(q => P(q[0], q[1])), ...right.slice().reverse().map(q => P(-q[0], q[1]))];
  const k = [defs];
  if (fuselage) {
    const fw = Math.max(3, 0.055 * p.b * sc);
    k.push(sv('rect', { x: cx - fw / 2, y: oy + fl[0] * sc, width: fw, height: (fl[1] - fl[0]) * sc, rx: fw / 2, fill: '#2a3a52', stroke: '#9cc6ff', 'stroke-width': 1 }));
    const surf = (x0, span, sweep = 0.17, d = 0.18) => sv('path', { d: `M${P(0, x0 - 0.12 * p.cr)} L${P(span, x0 + sweep * p.cr - 0.12 * p.cr)} L${P(span, x0 + (sweep + d) * p.cr - 0.12 * p.cr)} L${P(0, x0 + 0.25 * p.cr)} L${P(-span, x0 + (sweep + d) * p.cr - 0.12 * p.cr)} L${P(-span, x0 + sweep * p.cr - 0.12 * p.cr)} Z`, fill: `url(#${id})`, stroke: BLUE, 'stroke-width': 1 });
    const fin = (y, x0, len) => sv('line', { x1: +P(y, x0).split(',')[0], y1: +P(y, x0).split(',')[1], x2: +P(y, x0 + len).split(',')[0], y2: +P(y, x0 + len).split(',')[1], stroke: '#9cc6ff', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
    const tk = tailKind || (tail ? 'conv' : 'none'), tx = fl[1] - 0.3 * p.cr, ts = 0.13 * p.b;
    if (['conv', 't', 'cross'].includes(tk)) k.push(surf(tx, ts), fin(0, tx - 0.2 * p.cr, 0.42 * p.cr));
    else if (tk === 'v' || tk === 'iv') k.push(surf(tx, ts * 0.8, 0.28, 0.16), tk === 'iv' ? fin(0, tx - 0.05 * p.cr, 0.25 * p.cr) : null);
    else if (tk === 'h') k.push(surf(tx, ts), fin(ts, tx - 0.05 * p.cr, 0.3 * p.cr), fin(-ts, tx - 0.05 * p.cr, 0.3 * p.cr));
    else if (tk === 'canard') k.push(surf(deltaLike ? fl[0] + 0.2 * p.cr : fl[0] + 0.32 * p.cr + 0.04 * p.b, deltaLike ? ts * 0.6 : ts * 0.8, 0.12, deltaLike ? 0.1 : 0.16), fin(0, fl[1] - 0.45 * p.cr, 0.4 * p.cr));
  }
  k.push(sv('polygon', { points: outline.join(' '), fill: `url(#${id})`, stroke: highlight || BLUE, 'stroke-width': 1.6, 'stroke-linejoin': 'round', class: 'draw', pathLength: 1 }));
  // winglets and fences seen from above: a thin plate along the tip chord
  if (['winglet', 'blended', 'fence'].includes(tipKind) && ctip > 0.01 * p.cr) for (const sg of [1, -1]) {
    const x0 = tipKind === 'fence' ? tl[1] - 0.15 * ctip : tl[1] + (tipKind === 'blended' ? 0.15 : 0.35) * ctip, x1 = tipKind === 'fence' ? tt[1] + 0.15 * ctip : tt[1], y = sg * (h + (tipKind === 'blended' ? 0.012 * p.b : 0));
    k.push(sv('line', { x1: +P(y, x0).split(',')[0], y1: +P(y, x0).split(',')[1], x2: +P(y, x1).split(',')[0], y2: +P(y, x1).split(',')[1], stroke: '#fbb315', 'stroke-width': 3, 'stroke-linecap': 'round' }));
  }
  if (extra) k.push(...extra({ P, sc, cx, oy, id }));
  s.append(...k); return s;
}

// front view: fuselage, wing position and dihedral style
function frontView({ pos = 'low', dih = 5, style = 'straight', W = 160, H = 90, span = 140, tailKind = 'fin', tipKind = 'round', fuselage = true }) {
  const [id, defs] = fillDefs(), s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'aero-fig sh-fig', role: 'img', 'aria-label': 'Front view' }), cx = W / 2, cy = H / 2 + 6, r = Math.min(13, H * 0.16), h = span / 2;
  const yAttach = { high: cy - r + 2, mid: cy, low: cy + r - 2, parasol: cy - r - 16 }[pos];
  const g = dih * D2R, wing = sgn => {
    let pts;
    const gi = Math.max(14 * D2R, 3 * Math.abs(g));
    if (style === 'gull') pts = [[0, 0], [0.28 * h, -0.28 * h * Math.tan(gi)], [h, -0.28 * h * Math.tan(gi) - 0.72 * h * Math.tan(g * 0.3)]];
    else if (style === 'invgull') pts = [[0, 0], [0.28 * h, 0.28 * h * Math.tan(gi)], [h, 0.28 * h * Math.tan(gi) - 0.72 * h * Math.tan(Math.max(g, 6 * D2R) * 1.4)]];
    else if (style === 'poly') pts = [[0, 0], [0.65 * h, -0.65 * h * Math.tan(g * 0.4)], [h, -0.65 * h * Math.tan(g * 0.4) - 0.35 * h * Math.tan(g * 2.6)]];
    else pts = [[0, 0], [h, -h * Math.tan(g)]];
    return pts.map(([x, y]) => `${(cx + sgn * x).toFixed(1)},${(yAttach + y).toFixed(1)}`).join(' ');
  };
  const tipAt = sgn => { const q = wing(sgn).split(' ').pop().split(',').map(Number); return q; };
  const thin = (d, c = '#9cc6ff', w = 3) => sv('path', { d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const k = [defs, sv('line', { x1: 6, x2: W - 6, y1: H - 6, y2: H - 6, stroke: '#2a2e35', 'stroke-dasharray': '3 4' })];
  if (pos === 'parasol') k.push(sv('line', { x1: cx - 4, y1: cy - r + 1, x2: cx - 8, y2: yAttach, stroke: '#9cc6ff', 'stroke-width': 1.2 }), sv('line', { x1: cx + 4, y1: cy - r + 1, x2: cx + 8, y2: yAttach, stroke: '#9cc6ff', 'stroke-width': 1.2 }), sv('line', { x1: cx - r, y1: cy, x2: cx - 36, y2: yAttach + 2, stroke: '#9cc6ff', 'stroke-width': 1 }), sv('line', { x1: cx + r, y1: cy, x2: cx + 36, y2: yAttach + 2, stroke: '#9cc6ff', 'stroke-width': 1 }));
  k.push(sv('polyline', { points: wing(1), fill: 'none', stroke: BLUE, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'draw', pathLength: 1 }), sv('polyline', { points: wing(-1), fill: 'none', stroke: BLUE, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'draw', pathLength: 1 }));
  // tail seen from the front, behind the fuselage (scaled to the drawing)
  const tsp = Math.min(h * 0.32, 60), fh = Math.min(26, r * 2);
  const T = { conv: [`M${cx - tsp} ${cy} L${cx + tsp} ${cy}`, `M${cx} ${cy - r} L${cx} ${cy - r - fh}`], t: [`M${cx} ${cy - r} L${cx} ${cy - r - fh}`, `M${cx - tsp * 0.8} ${cy - r - fh} L${cx + tsp * 0.8} ${cy - r - fh}`],
    cross: [`M${cx} ${cy - r} L${cx} ${cy - r - fh}`, `M${cx - tsp * 0.85} ${cy - r - fh * 0.45} L${cx + tsp * 0.85} ${cy - r - fh * 0.45}`], v: [`M${cx - 3} ${cy - r + 3} L${cx - tsp * 0.7} ${cy - r - fh}`, `M${cx + 3} ${cy - r + 3} L${cx + tsp * 0.7} ${cy - r - fh}`],
    iv: [`M${cx - 4} ${cy + r - 3} L${cx - tsp * 0.7} ${cy + r + fh * 0.6}`, `M${cx + 4} ${cy + r - 3} L${cx + tsp * 0.7} ${cy + r + fh * 0.6}`, `M${cx} ${cy - r} L${cx} ${cy - r - fh * 0.6}`],
    h: [`M${cx - tsp} ${cy} L${cx + tsp} ${cy}`, `M${cx - tsp} ${cy + 8} L${cx - tsp} ${cy - fh}`, `M${cx + tsp} ${cy + 8} L${cx + tsp} ${cy - fh}`], canard: [`M${cx - tsp * 0.8} ${cy - 3} L${cx + tsp * 0.8} ${cy - 3}`, `M${cx} ${cy - r} L${cx} ${cy - r - fh}`], none: [], fin: [`M${cx} ${cy - r - 8} L${cx} ${cy - r - 22}`] };
  k.push(...(T[tailKind] || T.fin).map(d => thin(d, tailKind === 'canard' ? '#fbb315' : '#9cc6ff')));
  if (fuselage) k.push(sv('circle', { cx, cy, r, fill: `url(#${id})`, stroke: '#9cc6ff', 'stroke-width': 1.4 }));
  // tip devices
  for (const sg of [1, -1]) { const [x, y] = tipAt(sg), o = sg * 1;
    if (tipKind === 'winglet') k.push(thin(`M${x} ${y} L${x + o * 3} ${y - 4} L${x + o * 4} ${y - 18}`, '#fbb315', 3.5));
    if (tipKind === 'blended') k.push(thin(`M${x - o * 6} ${y} Q ${x + o * 4} ${y - 1} ${x + o * 5} ${y - 18}`, '#fbb315', 3.5));
    if (tipKind === 'fence') k.push(thin(`M${x} ${y - 9} L${x} ${y + 9}`, '#fbb315', 3)); }
  s.append(...k); return s;
}

// ---------- wing layout designer ----------
function designerCard() {
  const st = wing;
  const I = { ...wingInputs(), dih: num(st.dih, { min: -15, max: 15 }),
    pos: sel(st.pos, [['low', 'Low wing'], ['mid', 'Mid wing'], ['high', 'High wing'], ['parasol', 'Parasol']]), style: sel(st.style, [['straight', 'Straight'], ['poly', 'Polyhedral'], ['gull', 'Gull'], ['invgull', 'Inverted gull']]) };
  const out = el('div'), top = el('div', { class: 'chart-wrap aero-wrap sh-big' }), front = el('div', { class: 'chart-wrap aero-wrap sh-front' });
  function render() {
    const r = wingCalc(), p = r.p, e = r.e, a = r.a;
    const posAdd = { low: -2.5, mid: 0, high: 1.5, parasol: 2 }[st.pos], sweepAdd = r.swLE / 10, effDih = +st.dih + posAdd + sweepAdd;
    const mcr = 1 / Math.cos(r.sw25 * D2R);
    out.replaceChildren(tiles(tile('Wing area', fmt(r.S, 2), 'm²'), tile('Aspect ratio', fmt(r.AR, 2)), tile('Taper (tip / root)', fmt(r.lam, 2)), tile('Mean aerodynamic chord', fmt(r.mac, 3), 'm', `at ${fmt(r.ymac, 2)} m from centreline`),
      tile('Sweep', `${fmt(r.swLE, 1)}°`, '', `leading edge · quarter chord ${fmt(r.sw25, 1)}°`), tile('Oswald factor e', fmt(e, 2), '', `Raymer estimate × ${r.tip.name.toLowerCase()}`), tile('Lift slope', fmt(a, 3), '/°', 'low speed, DATCOM'), tile('Wing CLmax (clean)', fmt(r.CLmax, 2), '', `${r.af.name.split(' (')[0]} ${fmt(r.af.clmax, 2)} × 0.9 × cos Λ¼`),
      tile('Trimmed CLmax', fmt(r.CLtrim, 2), '', `${r.tail.name} ×${r.tail.cl}`), tile('Oswald e with tips', fmt(r.e, 2), '', `${r.tip.name} ×${r.tip.e} · CD0 ×${fmt(r.cd0k, 3)}`),
      tile('Critical Mach gain', '×' + fmt(mcr, 2), '', 'roughly 1/cos(quarter-chord sweep)'), tile('Effective dihedral', fmt(effDih, 1), '°', `geometric ${fmt(+st.dih, 1)}° · wing position ${posAdd >= 0 ? '+' : ''}${posAdd}° · sweep ${sweepAdd >= 0 ? '+' : ''}${fmt(sweepAdd, 1)}°`)),
      effDih < 1 ? verdict('Little effective dihedral: weak roll stability and a tendency to spiral. Pick more dihedral or a higher wing in the gallery, or rely on the autopilot.', 'warn') : effDih > 9 ? verdict('A lot of effective dihedral: strong roll stability but likely Dutch roll and sluggish roll response. Swept high wings often use anhedral for this reason.', 'warn') : null,
      st.type === 'fwd' ? verdict('Forward sweep: the tips twist up under load (divergence) unless the wing is very stiff, typically aeroelastically tailored composite skins.', 'warn') : null);
    const firstT = !top.firstChild;
    top.replaceChildren(topView({ type: st.type, p, W: 600, H: 260, fuselage: st.type !== 'flying' || st.tail !== 'none', tailKind: st.tail, tipKind: st.tip,
      extra: ({ P }) => { const lx = r.xmac, mac = r.mac; return [sv('line', { x1: +P(r.ymac, lx).split(',')[0], y1: +P(r.ymac, lx).split(',')[1], x2: +P(r.ymac, lx + mac).split(',')[0], y2: +P(r.ymac, lx + mac).split(',')[1], stroke: '#5fd38d', 'stroke-width': 3, 'stroke-linecap': 'round' }),
        sv('circle', { cx: +P(r.ymac, lx + mac / 4).split(',')[0], cy: +P(r.ymac, lx + mac / 4).split(',')[1], r: 4.5, fill: '#5fd38d', stroke: 'var(--surface-1)', 'stroke-width': 2 })]; } }));
    if (firstT) top.classList.add('animate');
    front.replaceChildren(frontView({ pos: st.pos, dih: +st.dih, style: st.style, W: 600, H: 150, span: 480, tailKind: st.tail, tipKind: st.tip, fuselage: st.type !== 'flying' || st.tail !== 'none' }));
  }
  wireWing(I, render); render();
  const { type: _t, ...rest } = I; Object.keys(I).forEach(k => k in rest || delete I[k]);
  return card('Wing layout designer', 'pick the planform in the gallery above; size it here', controls(field('Span (m)', I.b), field('Root chord (m)', I.cr), field('Taper ratio', I.lam), field('Leading-edge sweep (°)', I.sw, 'negative = forward'), field('Aerofoil', I.af), field('Washout (°)', I.twist, 'tip nose-down twist'), ),
    top, el('div', { class: 'legend th-legend' }, el('span', {}, el('i', { class: 'swatch', style: 'border-color:#5fd38d' }), 'mean aerodynamic chord'), el('span', {}, el('i', { class: 'swatch dot' }), '25% MAC: typical CG / aerodynamic centre')), front, out,
    note('This is the same wing as Wings, lift & drag: change it in either place. Effective dihedral rules of thumb: a high wing adds about 1–2°, a low wing removes 2–3°, and every 10° of leading-edge sweep adds about 1°. Light aircraft aim for roughly 3–7° effective. Area, MAC and sweep are integrated from the drawn planform.'));
}

// ---------- gallery ----------
const T = (type, o = {}) => () => topView({ type, p: TYPES[type], fuselage: type !== 'flying', tail: !['flying', 'delta', 'ogive', 'cranked'].includes(type), ...o });
const F = o => () => frontView(o);
function rear(kind) {
  return () => {
    const s = sv('svg', { viewBox: '0 0 160 110', class: 'aero-fig sh-fig', role: 'img', 'aria-label': 'Tail, rear view' }), [id, defs] = fillDefs(), cx = 80, cy = 72, k = [defs];
    const ln = (x1, y1, x2, y2, w = 4) => sv('line', { x1, y1, x2, y2, stroke: BLUE, 'stroke-width': w, 'stroke-linecap': 'round', class: 'draw', pathLength: 1 });
    k.push(sv('circle', { cx, cy, r: 10, fill: `url(#${id})`, stroke: '#9cc6ff', 'stroke-width': 1.4 }));
    if (kind === 'conv') k.push(ln(cx - 45, cy, cx + 45, cy), ln(cx, cy - 10, cx, cy - 50));
    if (kind === 't') k.push(ln(cx, cy - 10, cx, cy - 52), ln(cx - 38, cy - 52, cx + 38, cy - 52));
    if (kind === 'cross') k.push(ln(cx, cy - 10, cx, cy - 52), ln(cx - 40, cy - 30, cx + 40, cy - 30));
    if (kind === 'v') k.push(ln(cx - 4, cy - 8, cx - 42, cy - 46), ln(cx + 4, cy - 8, cx + 42, cy - 46));
    if (kind === 'iv') k.push(ln(cx - 6, cy + 6, cx - 40, cy + 30), ln(cx + 6, cy + 6, cx + 40, cy + 30), ln(cx, cy - 10, cx, cy - 34, 3));
    if (kind === 'h') k.push(ln(cx - 45, cy, cx + 45, cy), ln(cx - 45, cy + 12, cx - 45, cy - 30), ln(cx + 45, cy + 12, cx + 45, cy - 30));
    if (kind === 'canted') k.push(ln(cx - 46, cy, cx + 46, cy), ln(cx - 14, cy - 6, cx - 30, cy - 48), ln(cx + 14, cy - 6, cx + 30, cy - 48));
    s.append(...k); return s;
  };
}
function tip(kind) {
  return () => {
    const s = sv('svg', { viewBox: '0 0 160 110', class: 'aero-fig sh-fig', role: 'img', 'aria-label': 'Wing tip' }), [id, defs] = fillDefs(), k = [defs];
    const poly = (pts, cls = 'draw') => sv('polygon', { points: pts, fill: `url(#${id})`, stroke: BLUE, 'stroke-width': 1.6, 'stroke-linejoin': 'round', class: cls, pathLength: 1 });
    const front = d => sv('path', { d, fill: 'none', stroke: BLUE, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'draw', pathLength: 1 });
    const lab = t => sv('text', { x: 8, y: 104, fill: DIM, 'font-size': 10, text: t });
    if (kind === 'square') k.push(poly('10,30 130,36 130,78 10,84'), lab('top view'));
    if (kind === 'round') k.push(sv('path', { d: 'M10 30 L118 36 Q 142 40 140 57 Q 138 74 118 78 L10 84 Z', fill: `url(#${id})`, stroke: BLUE, 'stroke-width': 1.6, class: 'draw', pathLength: 1 }), lab('top view'));
    if (kind === 'raked') k.push(poly('10,30 112,38 150,82 10,84'), lab('top view'));
    if (kind === 'revrake') k.push(poly('10,30 146,28 116,80 10,84'), lab('top view'));
    if (kind === 'winglet') k.push(front('M8 80 L120 72 L132 66 Q 138 62 140 50 L 146 18'), lab('front view'));
    if (kind === 'blended') k.push(front('M8 80 L110 72 Q 140 68 146 22'), lab('front view'));
    if (kind === 'fence') k.push(front('M8 72 L136 66'), front('M136 46 L136 88'), lab('front view'));
    s.append(...k); return s;
  };
}
// stealth shaping drawings (generic)
function stealth(kind) {
  return () => {
    const s = sv('svg', { viewBox: '0 0 160 120', class: 'aero-fig sh-fig', role: 'img', 'aria-label': 'Low-observable shaping' }), [id, defs] = fillDefs(), k = [defs];
    const poly = (pts, st = BLUE) => sv('polygon', { points: pts, fill: `url(#${id})`, stroke: st, 'stroke-width': 1.5, 'stroke-linejoin': 'round', class: 'draw', pathLength: 1 });
    const edge = (x1, y1, x2, y2, c) => sv('line', { x1, y1, x2, y2, stroke: c, 'stroke-width': 2.6, 'stroke-linecap': 'round' });
    if (kind === 'align') { // diamond-type wing with tails parallel to the wing edges
      k.push(poly('80,10 132,74 112,84 80,74 48,84 28,74'), poly('62,80 52,98 68,96'), poly('98,80 108,98 92,96'));
      const A = '#fbb315', B = '#5fd38d'; k.push(edge(80, 10, 132, 74, A), edge(80, 10, 28, 74, B), edge(98, 80, 108, 98, A), edge(62, 80, 52, 98, B), edge(112, 84, 132, 74, B), edge(28, 74, 48, 84, A));
    }
    if (kind === 'facet') { k.push(poly('80,8 120,70 150,96 80,84 10,96 40,70'), sv('path', { d: 'M80 8 L80 84 M40 70 L80 52 L120 70 M80 52 L80 84', stroke: BLUE, 'stroke-width': 1, fill: 'none', 'stroke-opacity': .7 })); }
    if (kind === 'saw') { k.push(poly('80,18 150,70 136,80 122,72 108,82 94,74 80,84 66,74 52,82 38,72 24,80 10,70')); }
    if (kind === 'chine') { k.push(sv('ellipse', { cx: 80, cy: 60, rx: 66, ry: 18, fill: 'none', stroke: '#2f3a4d', 'stroke-dasharray': '3 4' }), poly('14,62 50,44 110,44 146,62 110,78 50,78'), sv('text', { x: 80, y: 108, 'text-anchor': 'middle', fill: DIM, 'font-size': 10, text: 'fuselage cross-section' })); }
    if (kind === 'canted') { return rear('canted')(); }
    if (kind === 'serrate') { k.push(sv('rect', { x: 20, y: 22, width: 120, height: 76, rx: 6, fill: `url(#${id})`, stroke: '#2f3a4d' }), sv('polyline', { points: '40,40 52,52 64,40 76,52 88,40 100,52 112,40 120,48 120,84 40,84 40,40', fill: 'rgba(0,0,0,.25)', stroke: '#fbb315', 'stroke-width': 1.6, class: 'draw', pathLength: 1 }), sv('text', { x: 80, y: 112, 'text-anchor': 'middle', fill: DIM, 'font-size': 10, text: 'panel / door edges' })); }
    if (kind === 'sduct') { k.push(sv('path', { d: 'M10 40 L60 40 C 90 40, 90 76, 120 76 L150 76 L150 96 L120 96 C 80 96, 80 60, 60 60 L10 60 Z', fill: `url(#${id})`, stroke: BLUE, 'stroke-width': 1.5, class: 'draw', pathLength: 1 }), sv('rect', { x: 132, y: 78, width: 8, height: 16, rx: 2, fill: '#5fd38d' }), sv('text', { x: 136, y: 72, 'text-anchor': 'middle', fill: '#5fd38d', 'font-size': 10, text: 'fan face' }), sv('text', { x: 14, y: 32, fill: DIM, 'font-size': 10, text: 'intake (side view)' })); }
    s.append(...k); return s;
  };
}
const GALLERY = {
  planform: { name: 'Planforms', items: [
    ['Rectangular', T('rect'), 'Constant chord. Cheap and simple to build; gentle root-first stall.', 'Easy to make, docile stall, room for fuel and flaps', 'Heavier and more induced drag than a tapered wing', 'Trainers, light aircraft, UAVs, models', { type: 'rect' }],
    ['Tapered', T('taper'), 'Chord reduces to the tip. A taper ratio of 0.4–0.5 gives nearly elliptic lift with a straight spar.', 'Low induced drag, lighter structure (bending moment moves inboard)', 'Tips stall earlier: add washout', 'Most light and transport aircraft', { type: 'taper' }],
    ['Elliptical', T('ellipse'), 'Elliptic chord gives elliptic lift: the theoretical minimum induced drag for a span.', 'Lowest induced drag for a given span', 'Complex curved structure; stalls everywhere at once', 'Classic fighters, gliders, racing models', { type: 'ellipse' }],
    ['High aspect ratio', T('glider'), 'Long, slender wing (AR 15–40).', 'Very high L/D, low induced drag, good climb and endurance', 'Heavy and flexible; slow roll rate; hard to transport', 'Sailplanes, HALE drones, motor-gliders', { type: 'glider' }],
    ['Swept back', T('swept'), 'Wing swept aft to delay compressibility drag.', 'Higher critical Mach, adds roll stability, some yaw stability', 'Tip stall and pitch-up; lower lift slope and CLmax; heavier', 'Jet transports, fighters, flying wings', { type: 'swept' }],
    ['Forward swept', T('fwd'), 'Swept forward: the root stalls first, so ailerons keep working.', 'Good low-speed handling and high-angle control', 'Aeroelastic divergence needs a very stiff, tailored (composite) wing', 'Research aircraft, some gliders and business jets', { type: 'fwd' }],
    ['Delta', T('delta'), 'Triangular wing: long root chord, very thin in percent but deep in absolute terms.', 'Strong, light, room for fuel; vortex lift at high angle; good supersonic', 'High induced drag at low speed; landing at high angle and speed', 'Supersonic fighters and interceptors', { type: 'delta' }],
    ['Cranked (double) delta', T('cranked'), 'Highly swept inner panel (strake) with a less swept outer panel.', 'Inner vortex adds lift at high angle; better low-speed L/D than a plain delta', 'Complex flows, pitch-up risk if the vortex bursts', 'Supersonic fighters, supersonic demonstrators', { type: 'cranked' }],
    ['Ogee / ogival delta', T('ogive'), 'Curved leading edge: very swept at the root, curving out to the tip.', 'Smooth vortex lift; low supersonic drag', 'Complex to build; poor low-speed L/D', 'Supersonic transport designs', { type: 'ogive' }],
    ['Flying wing', T('flying'), 'No separate tail: the wing does it all, with sweep and twist (or computers) for pitch stability.', 'Lowest wetted area and drag for its size; low radar signature', 'Small CG range, weak yaw stability; often needs fly-by-wire', 'Bombers, UAVs, gliders, models', { type: 'flying' }],
  ] },
  dihedral: { name: 'Dihedral & wing position', items: [
    ['Dihedral', F({ dih: 6 }), 'Wings angled up from root to tip.', 'Roll stability: the aircraft levels itself', 'Too much causes Dutch roll and slow roll response', 'Low-wing light aircraft (5–7°)', { dih: 6, pos: 'low', style: 'straight' }],
    ['Anhedral', F({ dih: -5, pos: 'high' }), 'Wings angled down.', 'Cancels excess roll stability from a high or swept wing; more agile', 'Less self-levelling', 'Swept high-wing transports, fighters', { dih: -5, pos: 'high', style: 'straight' }],
    ['Polyhedral', F({ dih: 7, style: 'poly' }), 'Extra dihedral only on the outer panels.', 'Roll stability with a flat centre section (easier to build)', 'Kinks add interference drag', 'Gliders, rudder-elevator models', { dih: 7, style: 'poly' }],
    ['Gull wing', F({ dih: 6, style: 'gull', pos: 'high' }), 'Steep inner panel, flatter outer.', 'Raises the wing clear of the fuselage; good visibility', 'Complex structure', 'Gliders, flying boats', { dih: 6, style: 'gull', pos: 'high' }],
    ['Inverted gull', F({ dih: 6, style: 'invgull' }), 'Inner panel angled down, outer up.', 'Short landing gear with a large propeller; low root drag', 'Complex structure', 'Carrier-based piston fighters, dive bombers', { dih: 6, style: 'invgull', pos: 'low' }],
    ['High wing', F({ pos: 'high', dih: 1 }), 'Wing on top of the fuselage.', 'Pendulum-like roll stability, ground clearance, good downward view, easy loading', 'Heavier gear or sponsons; tall', 'Transports, trainers, survey UAVs', { pos: 'high', dih: 1, style: 'straight' }],
    ['Mid wing', F({ pos: 'mid', dih: 3 }), 'Wing through the fuselage centre.', 'Lowest interference drag, neutral roll effect', 'Spar runs through the cabin or bay', 'Aerobatic aircraft, fighters, gliders', { pos: 'mid', dih: 3, style: 'straight' }],
    ['Low wing', F({ pos: 'low', dih: 6 }), 'Wing under the fuselage.', 'Short, light gear; spar under the cabin; ditching floats the fuselage', 'Needs more dihedral; poorer downward view', 'Light aircraft, airliners', { pos: 'low', dih: 6, style: 'straight' }],
    ['Parasol', F({ pos: 'parasol', dih: 2 }), 'Wing raised above the fuselage on struts.', 'Very stable, good visibility, clears a propeller or fan', 'Strut drag', 'Light sport aircraft, amphibians, models', { pos: 'parasol', dih: 2, style: 'straight' }],
  ] },
  tail: { name: 'Tails', items: [
    ['Conventional', rear('conv'), 'Horizontal tail on the fuselage, fin above.', 'Light, simple, well understood', 'Tailplane can sit in the wing wake', 'Most aircraft', { tail: 'conv' }],
    ['T-tail', rear('t'), 'Tailplane on top of the fin.', 'Clean air for the tailplane, endplate effect makes the fin more effective', 'Heavier fin; deep-stall risk when the wing wake blankets the tail', 'Gliders, regional jets, rear-engine jets', { tail: 't' }],
    ['Cruciform', rear('cross'), 'Tailplane part way up the fin.', 'Keeps the tail out of the jet or propeller wash', 'Fin carries bending from the tailplane', 'Some business jets and turboprops', { tail: 'cross' }],
    ['V-tail', rear('v'), 'Two surfaces do pitch and yaw (ruddervators).', 'Less wetted area and drag, fewer parts', 'Mixed controls; less effective per area', 'UAVs, light aircraft, gliders', { tail: 'v' }],
    ['Inverted V', rear('iv'), 'V pointing down, often with a small fin.', 'Favourable roll with yaw; ground clearance for a propeller', 'Tips close to the ground', 'UAVs', { tail: 'iv' }],
    ['H-tail / twin fin', rear('h'), 'Fins at the ends of the tailplane.', 'Short fins, endplate effect, fins out of the propeller wash', 'Heavier tailplane', 'Transports, flying boats', { tail: 'h' }],
    ['Canard', T('swept', { extra: ({ P }) => [sv('polygon', { points: [P(0, -1.8), P(1.3, -1.1), P(1.3, -0.8), P(-1.3, -0.8), P(-1.3, -1.1)].join(' '), fill: 'rgba(251,179,21,.35)', stroke: '#fbb315', 'stroke-width': 1.4 })], tail: false }), 'Foreplane ahead of the wing.', 'Both surfaces lift upwards; canard stalls first, protecting the wing', 'Wing CLmax limited; downwash on the wing', 'Fighters, homebuilts, business aircraft', { tail: 'canard' }],
    ['Tailless', T('flying'), 'No horizontal tail; pitch from wing sweep, twist and reflexed sections.', 'Least drag and weight', 'Narrow CG range; weak yaw damping', 'Flying wings, deltas', { tail: 'none' }],
  ] },
  tip: { name: 'Wing tips', items: [
    ['Square', tip('square'), 'Cut off square.', 'Simple', 'Slightly more tip vortex drag', 'Models, simple UAVs', { tip: 'square' }],
    ['Rounded', tip('round'), 'Rounded in plan and section.', 'Smooth flow, low drag at low speed', 'More work to make', 'Light aircraft', { tip: 'round' }],
    ['Raked', tip('raked'), 'Tip swept back more than the wing.', 'Effective span increase, lower induced drag; less weight than a winglet', 'Adds span (hangar and gate limits)', 'Long-range transports', { tip: 'raked' }],
    ['Reverse rake', tip('revrake'), 'Tip edge slopes forward: the leading edge reaches further out than the trailing edge.', 'Tip vortex sits further from the ailerons; softer tip stall, good roll response', 'Smaller induced-drag gain than raked tips', 'Aerobatic and racing aircraft, models, hydrofoils', { tip: 'revrake' }],
    ['Winglet', tip('winglet'), 'Near-vertical surface at the tip.', 'Lower induced drag without more span; 3–6% fuel saving on long flights', 'Weight, wing bending, flutter checks', 'Airliners, business jets, gliders', { tip: 'winglet' }],
    ['Blended winglet', tip('blended'), 'Smooth curve from wing into winglet.', 'Less interference drag at the junction', 'Complex shape', 'Airliners, business jets', { tip: 'blended' }],
    ['Tip fence', tip('fence'), 'Small surfaces above and below the tip.', 'Some induced drag benefit in a small size', 'Smaller gain than winglets', 'Some airliners', { tip: 'fence' }],
  ] },
  stealth: { name: 'Stealth shaping', items: [
    ['Planform alignment', stealth('align'), 'All major edges are kept to a few directions, so radar reflections concentrate into a few narrow spikes instead of spreading in all directions.', 'Large reduction across most viewing angles', 'Limits the choice of wing and tail shapes', 'Low-observable aircraft and drones'],
    ['Faceting', stealth('facet'), 'Flat panels angled so reflections go away from the radar rather than back.', 'Works with simple computing tools; easy to predict', 'Poor aerodynamics: needs fly-by-wire and more power', 'First-generation low-observable designs'],
    ['Sawtooth trailing edge', stealth('saw'), 'Trailing edge broken into segments parallel to the leading edges.', 'Keeps edge alignment on a flying wing', 'More complex control surfaces', 'Low-observable flying wings and UAVs'],
    ['Chines and blended body', stealth('chine'), 'Sharp side edges and smooth blending instead of round sections and right-angle joins.', 'Removes strong corner (dihedral) reflectors; chines add vortex lift', 'Internal volume and packaging', 'Modern fighters, UAV fuselages'],
    ['Canted twin fins', stealth('canted'), 'Fins tilted away from vertical, never at 90° to the tailplane.', 'Avoids a corner reflector between fin and tail', 'Less directional effectiveness per area', 'Modern fighters'],
    ['Serrated edges', stealth('serrate'), 'Doors, panel joints and openings with zig-zag edges aligned to the planform.', 'Gaps and steps do not give bright returns', 'Manufacturing tolerance and sealing', 'Access panels, landing gear and weapon bay doors'],
    ['Hidden fan face (S-duct)', stealth('sduct'), 'Curved intake so the engine face is not visible from the front; often with radar absorbent lining.', 'The engine face is a very strong reflector: hiding it removes a major source', 'Pressure loss and distortion at the engine face', 'Low-observable jets and UAVs'],
  ] },
};
// a gallery item that sets the wing: {type} picks the planform (taper, sweep and root chord reset to its typical proportions), the rest copies over
const TAILLESS = ['flying', 'delta', 'ogive', 'cranked'];
const pickWing = set => { if (!set.type) return setWing({ ...set }); const t = TYPES[set.type], b = +wing.b || t.b; setWing({ type: set.type, lam: t.lam, sw: t.sw, cr: +(b * t.cr / t.b).toPrecision(3), ...(TAILLESS.includes(set.type) ? (wing.tail === 'canard' && set.type !== 'flying' ? {} : { tail: 'none' }) : TAILLESS.includes(wing.type) && wing.tail === 'none' ? { tail: 'conv' } : {}) }); }; // keeps your span, root chord in the shape's proportions
const inUse = set => !!set && (set.type ? wing.type === set.type : Object.entries(set).every(([k, v]) => k === 'dih' || wing[k] === v));
function galleryCard() {
  const st = state('aero.gal', { cat: 'planform', i: 0 });
  const grid = el('div', { class: 'sh-grid' }), detail = el('div', { class: 'sh-detail' });
  function marks() { const items = GALLERY[st.cat].items; [...grid.children].forEach((c, j) => c.classList.toggle('in-use', inUse(items[j][6]))); }
  function show(i, apply) {
    st.i = i; window.CMS.store.set('aero.gal', st);
    [...grid.children].forEach((c, j) => c.setAttribute('aria-pressed', String(j === i)));
    const [n, f, d, pro, con, use, set] = GALLERY[st.cat].items[i];
    if (apply && set) pickWing(set);
    const big = el('div', { class: 'chart-wrap aero-wrap animate sh-detail-fig' }, f());
    detail.replaceChildren(big, el('div', { class: 'sh-detail-text' }, el('h3', { text: n }), el('p', { text: d }),
      el('div', { class: 'sh-pc' }, el('div', {}, el('h4', { text: 'Good at' }), el('p', { text: pro })), el('div', {}, el('h4', { text: 'Watch out for' }), el('p', { text: con }))), el('p', { class: 'meta', text: 'Typical use: ' + use }),
      set?.tail ? el('p', { class: 'sh-fudge', text: `In the results: CD0 ×${TAILS[set.tail].cd0} · trimmed CLmax ×${TAILS[set.tail].cl} (${TAILS[set.tail].why})` }) : null,
      set?.tip ? el('p', { class: 'sh-fudge', text: `In the results: Oswald e ×${TIPS[set.tip].e}${TIPS[set.tip].cd0 !== 1 ? ` · CD0 ×${TIPS[set.tip].cd0}` : ''} (${TIPS[set.tip].why})` }) : null,
      set ? el('p', { class: 'sh-applied' }, inUse(set) ? '✓ This is your wing now. ' : '', el('button', { class: 'link', type: 'button', text: inUse(set) ? 'Adjust span, chord and sweep ↓' : 'Use this for my wing', onclick: () => { if (!inUse(set)) show(i, true); else $('#view-shapes .sh-designer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } })) : null));
    detail.classList.remove('in'); void detail.offsetWidth; detail.classList.add('in'); marks();
  }
  function draw() {
    const items = GALLERY[st.cat].items; if (st.i >= items.length) st.i = 0;
    const cur = items.findIndex(it => it[6]?.type && inUse(it[6])); if (st.cat === 'planform' && cur >= 0) st.i = cur;
    grid.replaceChildren(...items.map(([n, f, , , , , set], i) => el('button', { class: 'sh-tile', type: 'button', style: `--i:${i}`, 'aria-pressed': String(i === st.i), onclick: () => show(i, true) }, f(), el('span', { text: n }), set ? el('em', { class: 'sh-badge', text: 'Your wing' }) : null)));
    show(st.i);
  }
  let was = ''; subs.add(() => { const key = GALLERY[st.cat].items.map(it => inUse(it[6]) ? 1 : 0).join(''); if (key === was) return; was = key; marks(); if (GALLERY[st.cat].items[st.i]?.[6]) show(st.i); });
  draw();
  return card('Shapes gallery', 'tap a shape to use it for your wing', chips(st, 'cat', Object.entries(GALLERY).map(([k, g]) => [k, g.name]), () => { st.i = 0; draw(); }), grid, detail,
    note('Planforms, dihedral & wing position, tails and wing tips all set your wing (the same wing as the Wings tab). Tails and tips add correction factors: tails scale CD0 and the trimmed CLmax, tips scale the Oswald factor e. Stealth shaping is for reference. Generic drawings to show the idea, not any particular aircraft. Stealth shaping is described at the level found in public textbooks.'));
}
// compact row of planform tiles for the Wings tab, in place of a drop-down
function planformStrip() {
  const row = el('div', { class: 'sh-strip no-swipe', role: 'group', 'aria-label': 'Planform' });
  const draw = () => row.replaceChildren(...Object.entries(TYPES).map(([k, t]) => el('button', { class: 'sh-tile sh-mini', type: 'button', title: t.name, 'aria-pressed': String(wing.type === k), onclick: () => pickWing({ type: k }) }, T(k, { fuselage: false, tail: false })(), el('span', { text: t.name.replace(' (double) delta', ' delta').replace('Ogee / ogival delta', 'Ogee delta') }))));
  let last = wing.type; subs.add(() => { if (wing.type !== last) { last = wing.type; draw(); } }); draw(); return row;
}
// tail or tip chips for the Wings tab, kept in step with the gallery
function pickRow(label, key, opts) {
  const row = el('div', { class: 'chips sh-pick no-swipe', role: 'group', 'aria-label': label });
  const draw = () => row.replaceChildren(el('span', { class: 'sh-pick-lab', text: label }), ...Object.entries(opts).map(([k, o]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(wing[key] === k), text: o.name.replace(/ tips?$| tail$/i, '').replace('Tip fences', 'Fences'), title: `${o.name}: ${o.why}`, onclick: () => setWing({ [key]: k }) })));
  let last = wing[key]; subs.add(() => { if (wing[key] !== last) { last = wing[key]; draw(); } }); draw(); return row;
}

// ---------- radar reflection and RCS ----------
function radarSvg() {
  const s = sv('svg', { viewBox: '0 0 600 200', class: 'aero-fig', role: 'img', 'aria-label': 'Reflections from a flat face and from a tilted facet' }), k = [];
  const radar = (x, y) => [sv('path', { d: `M${x} ${y - 16} A 22 22 0 0 1 ${x} ${y + 16} Z`, fill: '#2a3a52', stroke: '#9cc6ff', 'stroke-width': 1.5 }), sv('line', { x1: x - 8, y1: y, x2: x - 8, y2: y + 30, stroke: '#9cc6ff', 'stroke-width': 2 })];
  // left: face-on plate, energy comes straight back
  k.push(...radar(30, 90), sv('rect', { x: 230, y: 40, width: 10, height: 100, rx: 2, fill: '#5d7699' }));
  [70, 90, 110].forEach(y => k.push(sv('line', { x1: 56, y1: y, x2: 228, y2: y, stroke: '#5aa0ff', 'stroke-width': 1.6, 'stroke-dasharray': '7 7', class: 'flow' }), sv('line', { x1: 228, y1: y + 4, x2: 56, y2: y + 4, stroke: '#ff6b6b', 'stroke-width': 1.6, 'stroke-dasharray': '7 7', class: 'flow' })));
  k.push(sv('text', { x: 140, y: 180, 'text-anchor': 'middle', fill: '#ff8c8c', 'font-size': 12, text: 'Face-on: strong echo back to the radar' }));
  // right: tilted facet, energy goes away
  k.push(...radar(330, 90), sv('line', { x1: 500, y1: 40, x2: 560, y2: 140, stroke: '#5d7699', 'stroke-width': 10, 'stroke-linecap': 'round' }));
  [70, 90, 110].forEach((y, i) => { const xh = 500 + (y - 40) * 0.6; k.push(sv('line', { x1: 356, y1: y, x2: xh - 4, y2: y, stroke: '#5aa0ff', 'stroke-width': 1.6, 'stroke-dasharray': '7 7', class: 'flow' }), sv('line', { x1: xh - 4, y1: y, x2: xh - 60 - i * 6, y2: y - 70 - i * 10, stroke: '#5fd38d', 'stroke-width': 1.6, 'stroke-dasharray': '7 7', class: 'flow' })); });
  k.push(sv('text', { x: 450, y: 180, 'text-anchor': 'middle', fill: '#7fe0a6', 'font-size': 12, text: 'Tilted facet: echo sent away' }));
  s.append(...k); return s;
}
function stealthCard() {
  const st = state('aero.rcs', { r0: 100, s0: 5, s1: 0.1 });
  const I = { r0: num(st.r0, { min: 0.1 }), s0: num(st.s0, { min: 1e-6 }), s1: num(st.s1, { min: 1e-6 }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap animate' }, radarSvg());
  function render() {
    const r1 = st.r0 * (st.s1 / st.s0) ** 0.25, db = x => 10 * Math.log10(x);
    out.replaceChildren(tiles(tile('Detection range', fmt(r1, r1 < 10 ? 2 : 1), 'km', `was ${fmt(+st.r0)} km`), tile('Range ratio', fmt(r1 / st.r0 * 100, 0), '%', 'range ∝ RCS^¼'), tile('RCS change', fmt(db(st.s1) - db(st.s0), 1), 'dB', `${fmt(db(st.s0), 1)} → ${fmt(db(st.s1), 1)} dBsm`), tile('RCS reduction to halve range', '×16', '', '−12 dB')));
  }
  bind('aero.rcs', st, I, render); render();
  return card('Radar cross-section and shaping', 'why shape matters, and how range scales with RCS', fig,
    el('ul', { class: 'ref-ul' }, ['Radar cross-section (RCS, σ, in m² or dBsm) is the area of a perfect reflector that would return the same echo.', 'The strongest echoes come from flat faces seen square-on, corners where two or three surfaces meet at 90° (corner reflectors), cavities such as intakes and engine faces, and edges and gaps.', 'Shaping (alignment, facets, canted surfaces, hidden engine faces) does most of the work; radar-absorbent materials and coatings deal with what is left. Composite structures need conductive layers or meshes where reflection is wanted, and lightning protection either way.', 'Detection range varies with the fourth root of RCS: reducing RCS by 10× cuts range by only 44%.'].map(t => el('li', { text: t }))),
    controls(field('Reference range (km)', I.r0), field('Reference RCS (m²)', I.s0), field('New RCS (m²)', I.s1)), out,
    el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Object', 'RCS (order of magnitude)'].map(h => el('th', { text: h })))),
      el('tbody', {}, [['Large airliner', '10–100 m²'], ['Conventional fighter', '1–10 m²'], ['Light aircraft', '1–5 m²'], ['Person', '≈ 1 m²'], ['Small drone (quadcopter)', '0.01–0.1 m²'], ['Bird', '≈ 0.01 m²'], ['Insect', '≈ 0.00001 m²']].map(r => el('tr', {}, el('th', { text: r[0] }), el('td', { class: 'num', text: r[1] })))))),
    note('Radar equation: received power ∝ σ / R⁴. RCS varies strongly with frequency and viewing angle; the table shows commonly quoted orders of magnitude for microwave radar.'));
}

const col = (...k) => el('div', { class: 'tk-col' }, ...k);
// ---------- "Your wing" card for Wings, lift & drag: edits the same shared wing ----------
function wingCard() {
  const I = wingInputs(), out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap' }), front = el('div', { class: 'chart-wrap aero-wrap sh-front' }), leg = el('div', { class: 'legend th-legend' });
  function render() {
    const r = wingCalc(), ft2 = r.S * 10.7639;
    out.replaceChildren(tiles(tile('Wing area', fmt(r.S, r.S < 10 ? 3 : 2), 'm²', `${fmt(ft2, 2)} ft²`), tile('Aspect ratio', fmt(r.AR, 2), '', 'b²/S'), tile('Taper (tip / root)', fmt(r.lam, 2), '', `tip chord ${fmt(r.ct * 1000, 0)} mm`),
      tile('Mean aerodynamic chord', fmt(r.mac * 1000, 0), 'mm', `at ${fmt(r.ymac * 1000, 0)} mm from the centreline`), tile('MAC leading edge', fmt(r.xmac * 1000, 0), 'mm', 'aft of the root leading edge'),
      tile('Sweep', `${fmt(r.swLE, 1)}°`, '', `leading edge · quarter chord ${fmt(r.sw25, 1)}°`), tile('Oswald factor e', fmt(r.e, 2), '', `Raymer ${fmt(r.eWing, 2)} × ${r.tip.name.toLowerCase()} ${r.tip.e}`),
      tile('Lift slope', fmt(r.a, 4), '/°', `aerofoil ${fmt(r.af.a0, 3)}/°`), tile('Wing CLmax (clean)', fmt(r.CLmax, 2), '', `aerofoil ${fmt(r.af.clmax, 2)} × 0.9 × cos Λ¼`), tile('Trimmed CLmax', fmt(r.CLtrim, 2), '', `${r.tail.name} ×${r.tail.cl}: used for stall and V–n`), tile('CD0 factor', '×' + fmt(r.cd0k, 3), '', `${r.tail.name} × ${r.tip.name.toLowerCase()}: applied to your CD0`), tile('Zero-lift angle', fmt(r.alpha0, 1), '°', `aerofoil ${fmt(r.af.z, 1)}° + 0.4 × washout`),
      tile('Thickness', fmt(r.af.tc, 1), '% chord', `${fmt(r.cr * r.af.tc * 10, 0)} mm at the root`)));
    const first = !fig.firstChild;
    const fus = wing.type !== 'flying' || wing.tail !== 'none', hq = half(wing.type, r.p), ext = Math.max(...hq.te.map(v => v[1])) - Math.min(...hq.le.map(v => v[1])) + (fus ? 0.95 * r.p.cr + 0.16 * r.p.b : 0), FH = Math.round(Math.min(340, Math.max(120, 520 / r.p.b * ext + 30)));
    fig.replaceChildren(topView({ type: wing.type, p: r.p, W: 600, H: FH, fuselage: fus, tailKind: wing.tail, tipKind: wing.tip,
      extra: ({ P }) => { const pt = (y, x) => P(y, x).split(',').map(Number); const [a1, b1] = pt(r.ymac, r.xmac), [a2, b2] = pt(r.ymac, r.xmac + r.mac), [a3, b3] = pt(r.ymac, r.xmac + r.mac / 4);
        const { le, te } = half(wing.type, r.p), tip = le.length - 1, qc = f => pt(f[0], f[1]);
        const [q1x, q1y] = qc([0, le[0][1] + 0.25 * (te[0][1] - le[0][1])]), [q2x, q2y] = qc([le[tip][0], le[tip][1] + 0.25 * (te[tip][1] - le[tip][1])]);
        return [sv('line', { x1: q1x, y1: q1y, x2: q2x, y2: q2y, stroke: '#fbb315', 'stroke-width': 1.5, 'stroke-dasharray': '7 5' }), sv('line', { x1: 2 * 300 - q1x, y1: q1y, x2: 2 * 300 - q2x, y2: q2y, stroke: '#fbb315', 'stroke-width': 1.5, 'stroke-dasharray': '7 5' }),
          sv('line', { x1: a1, y1: b1, x2: a2, y2: b2, stroke: '#5fd38d', 'stroke-width': 3, 'stroke-linecap': 'round' }), sv('circle', { cx: a3, cy: b3, r: 5, fill: '#5fd38d', stroke: 'var(--surface-1)', 'stroke-width': 2 })]; } }));
    front.replaceChildren(frontView({ pos: wing.pos, dih: +wing.dih, style: wing.style, W: 600, H: 150, span: 480, tailKind: wing.tail, tipKind: wing.tip, fuselage: fus }));
    if (first) { fig.classList.add('animate'); front.classList.add('animate'); }
    leg.replaceChildren(el('span', {}, el('i', { class: 'swatch', style: 'border-color:#5fd38d' }), `MAC ${fmt(r.mac * 1000, 0)} mm`), el('span', {}, el('i', { class: 'swatch dot', style: 'background:#5fd38d' }), '25% MAC: typical CG and aerodynamic centre'), el('span', {}, el('i', { class: 'swatch', style: 'border-color:#fbb315;border-top-style:dashed' }), 'quarter-chord line'));
  }
  wireWing(I, render); render();
  delete I.type;
  return card('Your wing', 'shared with Shapes & layout', planformStrip(), pickRow('Tail', 'tail', TAILS), pickRow('Wing tips', 'tip', TIPS), controls(field('Span (m)', I.b, 'tip to tip'), field('Root chord (m)', I.cr), field('Taper ratio', I.lam), field('Leading-edge sweep (°)', I.sw), field('Aerofoil', I.af), field('Washout (°)', I.twist, 'tip nose-down twist')),
    fig, leg, front, out, note('One wing for the whole app: planform, tail and tips picked here or in Shapes & layout carry through; lift and drag, the lift curve, stall, V–n and climb use it when "Use my wing" is ticked; Systems › Mass & balance can take its MAC.'));
}
window.CMS.wing = { TYPES, AF, get: () => wing, calc: wingCalc, set: setWing, on: f => subs.add(f), card: wingCard };

$('#view-shapes').replaceChildren(el('div', { class: 'sh-page' }, galleryCard(), el('div', { class: 'tk-grid' }, col((() => { const c = designerCard(); c.classList.add('sh-designer'); return c; })()), col(stealthCard()))));
})();
