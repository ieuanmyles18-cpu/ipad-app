/* Mechanical: Fastener shear tab. Bolts, rivets and pins in single or double shear, bearing and tear-out in the plates,
   net section, eccentric bolt groups (elastic vector method) and shear combined with tension.
   Bolt resistances follow EN 1993-1-8 (Table 3.4); rivet shear strengths are typical MMPDS values for driven solid rivets.
   First estimates: the governing code, the fastener supplier's ratings and tests take precedence. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

// ---------- drawing helpers (same look as the other modes) ----------
const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#5aa0ff';
const PLATE = ['#46536a', '#3a4556', '#52617a'];
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const MO = window.CMS.mo;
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
const MATK = new Set(['mat', 'fu']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets geometry and loads; material is chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f) && !(f === 'ft' && FT[st.ft]?.kind === FT[v]?.kind)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const sfCol = sf => sf >= 2 ? GREEN : sf >= 1.5 ? AMBER : RED;
const kN = n => [fmt(n / 1000, Math.abs(n) >= 1e5 ? 0 : Math.abs(n) >= 1e4 ? 1 : 2), 'kN'];

// ---------- fasteners ----------
// tau: ultimate shear strength used for the shear area (MPa). Bolts: αv·fub (EN 1993-1-8 Table 3.4: αv 0.6, or 0.5 for 4.8, 5.8, 6.8, 10.9 with threads in the plane).
// Rivets: typical MMPDS Fsu for driven solid rivets. Pins: 0.6 × Rm, estimated.
const FT = {
  b46: { name: 'Bolt 4.6', kind: 'bolt', fub: 400, en: true, av: 0.6 }, b56: { name: 'Bolt 5.6', kind: 'bolt', fub: 500, en: true, av: 0.6 },
  b88: { name: 'Bolt 8.8', kind: 'bolt', fub: 800, en: true, av: 0.6 }, b109: { name: 'Bolt 10.9', kind: 'bolt', fub: 1000, en: true, av: 0.5 },
  b129: { name: 'Bolt 12.9 (outside EN 1993-1-8)', kind: 'bolt', fub: 1200, av: 0.5 },
  a270: { name: 'Stainless A2-70 / A4-70', kind: 'bolt', fub: 700, av: 0.5, ss: true }, a480: { name: 'Stainless A4-80', kind: 'bolt', fub: 800, av: 0.5, ss: true },
  r2117: { name: 'Rivet 2117-T4 (AD)', kind: 'rivet', fub: 260, tau: 207 }, r2017: { name: 'Rivet 2017-T4 (D)', kind: 'rivet', fub: 380, tau: 262 },
  r2024: { name: 'Rivet 2024-T4 (DD)', kind: 'rivet', fub: 425, tau: 283 }, r5056: { name: 'Rivet 5056-H32 (B)', kind: 'rivet', fub: 290, tau: 193 },
  r7050: { name: 'Rivet 7050-T73 (E)', kind: 'rivet', fub: 485, tau: 296 }, rmonel: { name: 'Rivet Monel (M)', kind: 'rivet', fub: 550, tau: 338 },
  pdowel: { name: 'Dowel pin, hardened (ISO 8734)', kind: 'pin', fub: 1500, tau: 900, est: true }, pclevis: { name: 'Clevis pin, steel (ISO 2341)', kind: 'pin', fub: 500, tau: 300, est: true },
  custom: { name: 'Other: type its tensile strength', kind: 'pin', fub: 0 },
};
const PITCH = { 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 20: 2.5, 24: 3, 27: 3, 30: 3.5, 36: 4 };
const As = d => PITCH[d] ? Math.PI / 4 * (d - 0.9382 * PITCH[d]) ** 2 : 0.78 * Math.PI / 4 * d * d;
const holeOf = (kind, d) => kind !== 'bolt' ? d : d <= 10 ? d + 1 : d <= 24 ? d + 2 : d + 3; // EN 1090-2 normal clearance; rivets fill the hole, pins are close fit
function tauOf(s) { const f = FT[s.ft] || FT.b88; if (s.ft === 'custom') return 0.6 * s.fu_f; if (f.tau) return f.tau; return (s.thr === 'yes' ? f.av : 0.6) * f.fub; }
function fubOf(s) { return s.ft === 'custom' ? s.fu_f : (FT[s.ft] || FT.b88).fub; }

// one fastener and the joint: nominal (ultimate) resistances in N; EN design values ÷ γM2 1.25
function jointCalc(s) {
  const f = FT[s.ft] || FT.b88, d = +s.d, n = Math.max(1, Math.round(s.n)), planes = +s.planes, thread = f.kind === 'bolt' && s.thr === 'yes';
  const A = thread ? As(d) : Math.PI / 4 * d * d, tau = tauOf(s), fub = fubOf(s), d0 = holeOf(f.kind, d);
  const Lj = (n - 1) * s.p1, bLf = Lj > 15 * d ? Math.min(1, Math.max(0.75, 1 - (Lj - 15 * d) / (200 * d))) : 1; // long joint (EN 1993-1-8 3.8)
  const Fv = planes * tau * A * bLf;
  // bearing in the governing plate: single shear the thinner plate; double shear the middle plate or the two outer plates together
  const tb = planes === 2 ? Math.min(2 * s.t1, s.t2) : Math.min(s.t1, s.t2), e2 = s.w / 2;
  const ab = { end: s.e1 / (3 * d0), pitch: n > 1 ? s.p1 / (3 * d0) - 0.25 : Infinity, mat: fub / s.fu, one: 1 }, abv = Math.min(...Object.values(ab)), abBy = Object.keys(ab).find(k => ab[k] === abv);
  const k1 = Math.min(2.8 * e2 / d0 - 1.7, 2.5), Fb = Math.max(0, k1) * abv * s.fu * d * tb;
  const tn = tb, Nu = 0.9 * Math.max(0, s.w - d0) * tn * s.fu; // net section at the first hole (one line of fasteners)
  const per = Math.min(Fv, Fb), P = s.F * 1000, cap = Math.min(n * per, Nu), sf = cap / P;
  const modes = [['Fastener shear', n * Fv], ['Bearing / tear-out', n * Fb], ['Net section of plate', Nu]], gov = modes.reduce((a, b) => b[1] < a[1] ? b : a)[0];
  const tauA = P / (n * planes * A), sb = P / (n * d * tb);
  const chk = { e1: s.e1 / d0, p1: n > 1 ? s.p1 / d0 : null, e2: e2 / d0 };
  return { f, d, n, planes, thread, A, tau, fub, d0, bLf, Lj, Fv, tb, ab, abv, abBy, k1, Fb, Nu, per, P, cap, sf, modes, gov, tauA, sb, chk, FvRd: Fv / 1.25, FbRd: Fb / 1.25 };
}

// eccentric bolt group, elastic (vector) method: direct shear P/n plus M·r/Σr² at right angles to the radius
function groupCalc(s, e = s.e) {
  const rows = Math.max(1, Math.round(s.rows)), cols = Math.max(1, Math.round(s.cols)), pts = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) pts.push([(j - (cols - 1) / 2) * s.px, ((rows - 1) / 2 - i) * s.py]);
  const n = pts.length, P = s.P * 1000, M = P * e, J = pts.reduce((a, [x, y]) => a + x * x + y * y, 0);
  const F = pts.map(([x, y]) => { const fx = J ? M * y / J : 0, fy = -P / n - (J ? M * x / J : 0); return { x, y, fx, fy, R: Math.hypot(fx, fy) }; });
  const Rmax = Math.max(...F.map(b => b.R)), imax = F.findIndex(b => b.R === Rmax);
  return { n, P, M, J, F, Rmax, imax, C: P / Rmax, direct: P / n };
}

// shear with tension, EN 1993-1-8 Table 3.4: Fv,Ed/Fv,Rd + Ft,Ed/(1.4·Ft,Rd) ≤ 1 and Ft,Ed ≤ Ft,Rd
function interCalc(a, s) {
  const c = jointCalc(a), fub = c.fub, Ft = (s.cs === 'yes' ? 0.63 : 0.9) * fub * As(c.d) / 1.25, Fv = c.planes * c.tau * c.A / 1.25;
  const v = s.V * 1000 / Fv, t = s.Tn * 1000 / Ft, u = v + t / 1.4, ell = Math.hypot(v, t);
  return { FvRd: Fv, FtRd: Ft, v, t, u, ell, ok: u <= 1 && t <= 1 };
}

// ---------- shared state between the cards: the group and interaction cards use the fastener chosen in the first ----------
const subs = [];
const JPRE = {
  bracket: { name: 'Bracket', ft: 'b88', d: 12, planes: 1, thr: 'no', n: 2, t1: 8, t2: 10, mat: 's275', fu: 410, e1: 30, p1: 40, w: 60, F: 40 },
  splice: { name: 'Double-cover splice', ft: 'b109', d: 20, planes: 2, thr: 'no', n: 3, t1: 10, t2: 16, mat: 's355', fu: 470, e1: 40, p1: 70, w: 100, F: 450 },
  clevis: { name: 'Clevis pin', ft: 'pclevis', d: 16, planes: 2, thr: 'no', n: 1, t1: 8, t2: 12, mat: 's355', fu: 470, e1: 30, p1: 50, w: 50, F: 40 },
  rivet: { name: 'Riveted lap', ft: 'r2117', d: 4, planes: 1, thr: 'no', n: 4, t1: 1, t2: 1.2, mat: '2024-t3', fu: 485, e1: 8, p1: 16, w: 20, F: 2.5 },
  alu: { name: 'Thin plates, thread in shear', ft: 'a270', d: 8, planes: 1, thr: 'yes', n: 2, t1: 5, t2: 5, mat: '6082-t6', fu: 310, e1: 16, p1: 24, w: 30, F: 8 },
};
const JST = state('mech.fsh', Object.assign({ preset: 'bracket', fu_f: 600 }, JPRE.bracket));

let MATS = [];
const ready = fetch('data/materials.json').then(r => r.json()).then(m => { MATS = m.items.map(i => ({ id: i.id, name: i.name, group: i.group, fu: i.properties.tensile_MPa?.value })).filter(x => x.fu); }).catch(() => {});

// ---------- drawings ----------
function jointSvg(s, c) {
  const k = [title(16, 18, c.planes === 2 ? 'Double shear: two shear planes' : 'Single shear: one shear plane')];
  const kind = c.f.kind, X = 160, stackMM = c.planes === 2 ? 2 * s.t1 + s.t2 : s.t1 + s.t2;
  const th = t => Math.max(12, Math.min(40, t / stackMM * 96)); // schematic thickness in px
  const layers = c.planes === 2 ? [[s.t1, 'L'], [s.t2, 'R'], [s.t1, 'L']] : [[s.t1, 'L'], [s.t2, 'R']];
  const hs = layers.map(l => th(l[0])), H = hs.reduce((a, b) => a + b, 0), y0 = 128 - H / 2, bw = Math.max(16, Math.min(34, c.d * 1.6));
  let y = y0; const planesY = [];
  layers.forEach(([t, side], i) => { const h = hs[i], x1 = side === 'L' ? 40 : X - 60, x2 = side === 'L' ? X + 60 : 290;
    k.push(sv('rect', { x: x1, y, width: x2 - x1, height: h, fill: PLATE[i % 3], stroke: STEEL }));
    const lx = side === 'L' ? 46 : 284; k.push(T(lx, y + h / 2 + 4, `t ${t}`, { a: side === 'L' ? 'start' : 'end', s: 10, c: INK, h: 1 }));
    const F = c.planes === 2 && side === 'L' ? 'F/2' : 'F';
    k.push(side === 'L' ? MO.tug(arrow(x1 - 2, y + h / 2, x1 - 28, y + h / 2, RED, 1.8), -4, 0) : MO.tug(arrow(x2 + 2, y + h / 2, x2 + 28, y + h / 2, RED, 1.8), 4, 0), T(side === 'L' ? x1 - 16 : x2 + 16, y + h / 2 - 7, F, { s: 10, c: RED, h: 1 }));
    y += h; if (i < layers.length - 1) planesY.push(y); });
  const yb = y0 + H; // bottom of the stack
  // fastener: shank, threads, heads
  k.push(sv('rect', { x: X - bw / 2, y: y0 - 2, width: bw, height: H + 4, fill: '#8d99ab', stroke: '#c9d2de' }));
  if (kind === 'bolt') { const top = c.thread ? planesY[0] - 8 : Math.max(planesY[planesY.length - 1] + 6, yb - hs[hs.length - 1] * 0.6);
    for (let yy = top; yy < yb + 14; yy += 4) k.push(ln(X - bw / 2, yy, X + bw / 2, yy + 3, { c: '#5b6676' }));
    k.push(sv('rect', { x: X - bw * 0.85, y: y0 - 14, width: bw * 1.7, height: 12, fill: '#a7b2c2', stroke: '#c9d2de' }), sv('rect', { x: X - bw * 0.85, y: yb + 2, width: bw * 1.7, height: 12, fill: '#a7b2c2', stroke: '#c9d2de' }),
      sv('rect', { x: X - bw / 2, y: yb + 14, width: bw, height: 6, fill: '#8d99ab', stroke: '#c9d2de' }));
    k.push(T(X + bw * 0.85 + 6, yb + 24, c.thread ? 'thread in the shear plane' : 'plain shank in the shear plane', { a: 'start', s: 10, c: c.thread ? AMBER : DIM, h: 1 })); }
  else if (kind === 'rivet') k.push(sv('path', { d: `M${X - bw} ${y0 - 1} A ${bw} 11 0 0 1 ${X + bw} ${y0 - 1} Z`, fill: '#a7b2c2', stroke: '#c9d2de' }), sv('rect', { x: X - bw * 0.75, y: yb + 1, width: bw * 1.5, height: 8, rx: 3, fill: '#a7b2c2', stroke: '#c9d2de' }), T(X + bw + 6, y0 - 6, 'driven rivet fills the hole', { a: 'start', s: 10 }));
  else k.push(sv('rect', { x: X - bw * 0.8, y: y0 - 10, width: bw * 1.6, height: 8, rx: 2, fill: '#a7b2c2', stroke: '#c9d2de' }), sv('rect', { x: X - bw / 2, y: yb + 2, width: bw, height: 12, fill: '#8d99ab', stroke: '#c9d2de' }), sv('circle', { cx: X, cy: yb + 8, r: 2.5, fill: '#2b3340' }));
  for (const py of planesY) k.push(ln(X - bw / 2 - 26, py, X + bw / 2 + 26, py, { c: RED, w: 2.6, d: '7 3' }), ...MO.dash(`M${X - bw / 2 - 26} ${py} L${X + bw / 2 + 26} ${py}`, { speed: 18, w: 1.2, op: 0.8, c: '#ffd0c8', da: '3 10' }));
  k.push(T(X, y0 - 22 - (kind === 'rivet' ? 4 : 0), `${c.f.kind === 'bolt' ? 'M' + c.d : 'Ø' + c.d} · ${c.n} off`, { c: INK, s: 11, w: 600 }));
  k.push(ii(X + bw / 2 + 36, planesY[0], c.planes === 2 ? 'fsdouble' : 'fsplane'));
  if (kind === 'bolt') k.push(ii(X - bw * 0.85 - 14, yb + 8, 'fsthread')); else if (kind === 'rivet') k.push(ii(X - bw - 14, y0 - 4, 'fsrivet')); else k.push(ii(X - bw - 12, y0 - 6, 'fspin'));
  // plan view of the plate that bears: holes along the load, end distance, pitch, width
  const shown = Math.min(c.n, 5), L = s.e1 + (shown - 1) * s.p1 + Math.max(s.p1, s.e1) * 0.8, sc = Math.min(190 / L, 100 / s.w), px0 = 374, pw = L * sc, ph = s.w * sc, py0 = 132 - ph / 2;
  k.push(T(px0, 50, 'Plan of the plate that bears', { a: 'start', s: 10.5, c: INK }));
  k.push(sv('rect', { x: px0, y: py0, width: pw, height: ph, fill: PLATE[1], stroke: STEEL }), sv('line', { x1: px0 + pw, y1: py0, x2: px0 + pw, y2: py0 + ph, stroke: PLATE[1], 'stroke-width': 2 }));
  const r = Math.max(3, c.d0 / 2 * sc), hx = i => px0 + (s.e1 + i * s.p1) * sc, cy = 132;
  for (let i = 0; i < shown; i++) k.push(sv('circle', { cx: hx(i), cy, r, fill: '#15181d', stroke: '#c9d2de' }));
  if (c.n > shown) k.push(T(px0 + pw - 4, py0 - 6, `${c.n} in all`, { a: 'end', s: 10 }));
  k.push(ln(px0, cy - r, hx(0), cy - r, { c: AMBER, w: 1.6, d: '4 3' }), ln(px0, cy + r, hx(0), cy + r, { c: AMBER, w: 1.6, d: '4 3' }));
  k.push(ln(hx(0), py0, hx(0), py0 + ph, { c: BLUE, w: 1.2, d: '3 3' }));
  k.push(MO.tug(arrow(px0 + pw + 4, cy, px0 + pw + 30, cy, RED, 1.8), 4, 0));
  k.push(...dimL(px0, py0 + ph + 14, hx(0), py0 + ph + 14, `e1 ${fmt(s.e1, 0)}`, { ly: py0 + ph + 28 }));
  if (shown > 1) k.push(...dimL(hx(0), py0 + ph + 14, hx(1), py0 + ph + 14, `p1 ${fmt(s.p1, 0)}`, { ly: py0 + ph + 28 }));
  k.push(...dimL(px0 - 12, py0, px0 - 12, py0 + ph, `w ${fmt(s.w, 0)}`, { lx: px0 - 16, a: 'end' }));
  k.push(T(px0, py0 + ph + 50, 'amber: tear-out · blue: net section', { a: 'start', s: 10 }));
  k.push(ii(px0 + 10, py0 - 12, 'fsedge'), ii(hx(0) + 14, py0 + ph + 2 + 0, 'fsnet'), ii(hx(0) + r + 12, cy - r - 10, 'fsbear'));
  return mk(600, Math.max(232, py0 + ph + 62), 'Fastener in shear: joint section and plate plan', k);
}
function barsSvg(c) {
  const rows = c.modes, W = 600, L = 150, R = 70, top = Math.max(...rows.map(r => r[1]), c.P) * 1.08, X = v => L + v / top * (W - L - R), k = [];
  rows.forEach(([name, v], i) => { const y = 14 + i * 32, gov = name === c.gov;
    k.push(T(L - 8, y + 15, name, { a: 'end', s: 11, c: gov ? INK : DIM, w: gov ? 600 : null }), sv('rect', { x: L, y, width: Math.max(2, X(v) - L), height: 20, rx: 4, fill: gov ? sfCol(c.sf) : '#56657c', 'fill-opacity': gov ? 0.85 : 0.7 }),
      T(X(v) + 6, y + 15, `${kN(v).join(' ')}${gov ? '  governs' : ''}`, { a: 'start', s: 10.5, c: INK, h: 1 })); });
  const lx = X(c.P), H = 14 + rows.length * 32 + 22;
  k.push(ln(lx, 8, lx, H - 18, { c: RED, w: 2, d: '5 3' }), T(lx, H - 4, `load ${kN(c.P).join(' ')}`, { c: RED, s: 10.5, h: 1 }));
  return mk(W, H, 'Capacity of each failure mode against the load', k);
}

// ---------- cards ----------
function jointCard() {
  const st = JST;
  const boltSizes = Object.keys(PITCH).map(Number).filter(d => d >= 3);
  const I = { ft: sel(st.ft, Object.entries(FT).map(([k, v]) => [k, v.name])), d: num(st.d, { min: 0.5 }), planes: sel(st.planes, [[1, 'Single shear (lap joint)'], [2, 'Double shear (clevis, double cover)']]),
    thr: sel(st.thr, [['no', 'No: plain shank in the shear plane'], ['yes', 'Yes: thread in the shear plane']]), n: num(st.n, { min: 1, step: 1 }), t1: num(st.t1, { min: 0.1 }), t2: num(st.t2, { min: 0.1 }),
    fu: num(st.fu, { min: 1 }), fu_f: num(st.fu_f, { min: 1 }), e1: num(st.e1, { min: 0.1 }), p1: num(st.p1, { min: 0.1 }), w: num(st.w, { min: 0.1 }), F: num(st.F, { min: 0.0001 }) };
  const dm = sel(st.d, boltSizes.map(d => [d, `M${d}`])), mat = sel(st.mat || 'custom', [['custom', 'Type its tensile strength below']]);
  ready.then(() => { const groups = [...new Set(MATS.map(m => m.group))]; mat.replaceChildren(U.opt('custom', 'Type its tensile strength below', st.mat === 'custom'), ...groups.map(g => el('optgroup', { label: g }, MATS.filter(m => m.group === g).map(m => U.opt(m.id, `${m.name} · ${m.fu} MPa`, m.id === st.mat))))); });
  dm.addEventListener('change', () => { st.d = +dm.value; I.d.value = st.d; store.set('mech.fsh', st); render(); });
  mat.addEventListener('change', () => { st.mat = mat.value; const m = MATS.find(x => x.id === mat.value); if (m) { st.fu = m.fu; I.fu.value = m.fu; } store.set('mech.fsh', st); render(); });
  I.ft.addEventListener('change', () => { const k = FT[I.ft.value]?.kind; if (k === 'bolt' && !PITCH[+st.d]) { st.d = boltSizes.reduce((a, b) => Math.abs(b - st.d) < Math.abs(a - st.d) ? b : a); I.d.value = st.d; } });
  const ctl = el('div'), out = el('div'), fig = figBox(), bars = el('div', { class: 'chart-wrap cnc-wrap' });
  function render() {
    const c = jointCalc(st), bolt = c.f.kind === 'bolt';
    if (I.ft.value !== st.ft) I.ft.value = st.ft; if (bolt) dm.value = String(st.d); if (mat.value !== (st.mat || 'custom')) mat.value = st.mat || 'custom';
    ctl.replaceChildren(controls(field('Fastener', I.ft, c.f.est ? 'strength estimated: use the supplier\'s shear rating' : ''), st.ft === 'custom' ? field('Fastener tensile strength (MPa)', I.fu_f, 'shear taken as 0.6 ×') : null, field('Plate material', mat), field('Plate tensile strength fu (MPa)', I.fu),
      bolt ? field('Size', dm) : field('Diameter (mm)', I.d), field('Shear planes', I.planes), bolt ? field('Thread in the shear plane?', I.thr) : null,
      field('Number of fasteners in line', I.n, 'sharing the load equally'), field(c.planes === 2 ? 'Outer plates, each t1 (mm)' : 'Plate 1, t1 (mm)', I.t1), field(c.planes === 2 ? 'Middle plate t2 (mm)' : 'Plate 2, t2 (mm)', I.t2),
      field('End distance e1 (mm)', I.e1, 'hole centre to the plate end'), c.n > 1 ? field('Pitch p1 (mm)', I.p1, 'between fasteners') : null,
      field('Plate width w (mm)', I.w), field('Load on the joint (kN)', I.F)));
    const tips = [];
    if (c.chk.e1 < 1.2) tips.push(`end distance ${fmt(c.chk.e1, 2)} × d0 is below the 1.2 × d0 minimum`);
    if (c.chk.p1 != null && c.chk.p1 < 2.2) tips.push(`pitch ${fmt(c.chk.p1, 2)} × d0 is below the 2.2 × d0 minimum`);
    if (c.chk.e2 < 1.2) tips.push(`edge distance (w/2) ${fmt(c.chk.e2, 2)} × d0 is below 1.2 × d0`);
    out.replaceChildren(tiles(tile('Joint capacity', ...kN(c.cap), `governed by ${c.gov.toLowerCase()}`), tile('Safety factor', fmt(c.sf, 2), '', `on ultimate, load ${kN(c.P).join(' ')}`),
      tile('Shear per fastener', fmt(c.Fv / 1000, 2), 'kN', `${c.planes} plane${c.planes > 1 ? 's' : ''} × ${fmt(c.tau, 0)} MPa × ${fmt(c.A, 1)} mm²${c.bLf < 1 ? ` × βLf ${fmt(c.bLf, 2)}` : ''}`),
      tile('Bearing per fastener', fmt(c.Fb / 1000, 2), 'kN', `${c.abBy === 'end' ? 'end distance limits it (tear-out)' : c.abBy === 'pitch' ? 'pitch limits it' : c.abBy === 'mat' ? 'fastener strength limits it' : 'full bearing'} · t ${fmt(c.tb, 1)} mm`),
      tile('Shear stress', fmt(c.tauA, 0), 'MPa', `${fmt(c.tauA / c.tau * 100, 0)}% of the ${fmt(c.tau, 0)} MPa shear strength`), tile('Bearing stress', fmt(c.sb, 0), 'MPa', `on ${bolt ? 'hole' : 'Ø'} ${fmt(c.d, 1)} × ${fmt(c.tb, 1)} mm`),
      c.f.en ? tile('EN 1993-1-8 design', fmt(Math.min(c.n * Math.min(c.FvRd, c.FbRd), c.Nu / 1.25) / 1000, 1), 'kN', 'γM2 1.25; compare with the factored load') : null),
      c.sf < 1 ? verdict(`Fails: the load is ${fmt(1 / c.sf, 2)} × the capacity (${c.gov.toLowerCase()}). ${c.gov === 'Fastener shear' ? 'Use more or larger fasteners, double shear, or keep the thread out of the shear plane.' : c.gov === 'Net section of plate' ? 'Widen or thicken the plate.' : 'Increase the end distance or plate thickness, or add a doubler.'}`, 'bad')
        : c.sf < 1.5 ? verdict(`Safety factor ${fmt(c.sf, 2)} on ultimate: too little for a working load.`, 'warn')
        : c.sf < 2 ? verdict(`Safety factor ${fmt(c.sf, 2)}: enough for a static load you know well (code checks use about 1.35–1.5 on load and 1.25 on resistance).`, 'warn')
        : verdict(`Safety factor ${fmt(c.sf, 2)} on ultimate; ${c.gov.toLowerCase()} governs.`, 'good'),
      tips.length ? verdict('Spacing: ' + tips.join('; ') + ' (EN 1993-1-8 Table 3.3).', 'warn') : null,
      c.thread ? note(`The thread is in the shear plane: shear area falls from ${fmt(Math.PI / 4 * c.d * c.d, 0)} to ${fmt(c.A, 0)} mm²${c.f.av === 0.5 ? ' and the factor from 0.6 to 0.5' : ''}. A bolt with a longer plain shank, or a washer under the nut, often moves the thread out of the plane.`) : null,
      c.bLf < 1 ? note(`Long joint: ${fmt(c.Lj, 0)} mm between end fasteners is over 15 d, so the end fasteners carry more than their share. Shear is reduced by βLf ${fmt(c.bLf, 2)} (EN 1993-1-8 3.8).`) : null,
      c.f.kind === 'bolt' ? note('Bolts in clearance holes slip by up to the clearance before they bear. Where slip matters (reversing or vibrating loads, alignment) use fitted bolts, dowels or a preloaded friction-grip joint (Toolkit → Bolt torque & slip).') : null);
    fig.replaceChildren(jointSvg(st, c)); bars.replaceChildren(barsSvg(c));
    subs.forEach(f => f());
  }
  bind('mech.fsh', st, I, render); render();
  return card('Fastener in shear', 'bolts, rivets and pins: shear, bearing, tear-out and net section', presetRow('mech.fsh', st, I, JPRE, render), ctl, fig, out, h4('Capacity of each way it can fail'), bars,
    note('Nominal (ultimate) resistances per EN 1993-1-8 Table 3.4: shear αv·fub·A per plane (A is the stress area As when the thread is in the plane); bearing k1·αb·fu·d·t, where αb = min(e1/3d0, p1/3d0 − ¼, fub/fu, 1) and k1 = min(2.8·e2/d0 − 1.7, 2.5); net section 0.9·(w − d0)·t·fu. Rivet shear strengths are typical MMPDS values for driven rivets. Divide by γM2 = 1.25 and compare with factored loads for a code check.'));
}

const GPRE = {
  bracket: { name: 'Bracket on a column', rows: 2, cols: 2, px: 80, py: 80, P: 30, e: 200 },
  plate: { name: 'Gusset plate', rows: 3, cols: 2, px: 70, py: 70, P: 60, e: 250 },
  line: { name: 'Single line', rows: 4, cols: 1, px: 60, py: 60, P: 20, e: 150 },
  central: { name: 'Load through the centre', rows: 2, cols: 3, px: 60, py: 80, P: 60, e: 0 },
};
function groupCard() {
  const st = state('mech.fshg', Object.assign({ preset: 'bracket' }, GPRE.bracket));
  const I = { rows: num(st.rows, { min: 1, max: 8, step: 1 }), cols: num(st.cols, { min: 1, max: 6, step: 1 }), px: num(st.px, { min: 1 }), py: num(st.py, { min: 1 }), P: num(st.P, { min: 0.0001 }), e: num(st.e, { min: 0 }) };
  const ctl = controls(field('Rows', I.rows), field('Columns', I.cols), field('Column spacing (mm)', I.px), field('Row spacing (mm)', I.py), field('Load P (kN)', I.P, 'acting downwards'), field('Eccentricity e (mm)', I.e, 'from the centre of the group to the load line'));
  const out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const g = groupCalc(st), a = jointCalc(JST), per = a.per, sf = per / g.Rmax;
    out.replaceChildren(tiles(tile('Most loaded fastener', fmt(g.Rmax / 1000, 2), 'kN', `${fmt(g.Rmax / (g.P / g.n), 2)} × the even share`), tile('Safety factor', fmt(sf, 2), '', `fastener above: ${fmt(per / 1000, 2)} kN each`),
      tile('Direct share P/n', fmt(g.direct / 1000, 2), 'kN', `${g.n} fasteners`), tile('Moment P·e', fmt(g.M / 1e6, 2), 'kN·m', `Σr² ${fmt(g.J, 0)} mm²`),
      tile('Group capacity', fmt(per * g.C / 1000, 1), 'kN', `acts like ${fmt(g.C, 2)} fasteners`)),
      sf < 1 ? verdict(`The most loaded fastener is overloaded ${fmt(1 / sf, 2)} ×. Spread the fasteners further from the centre, add more, or bring the load closer.`, 'bad') : sf < 1.5 ? verdict(`Safety factor ${fmt(sf, 2)} on the most loaded fastener: too little for a working load.`, 'warn') : verdict(`Safety factor ${fmt(sf, 2)} on the most loaded fastener.`, 'good'),
      st.e > 0 && Math.round(st.cols) === 1 ? note('A single line resists the moment only through its length: a second column of fasteners, spaced well apart, takes moment far more effectively.') : null);
    // figure
    const rows = Math.max(1, Math.round(st.rows)), cols = Math.max(1, Math.round(st.cols)), hx = (cols - 1) / 2 * st.px, hy = (rows - 1) / 2 * st.py, m = Math.max(st.px, st.py) * 0.55;
    const xmin = -hx - m, xmax = Math.max(hx + m, st.e + 20), sc = Math.min(330 / (xmax - xmin), 150 / (2 * hy + 2 * m)), cx = 40 - xmin * sc, cy = 128, X = x => cx + x * sc, Y = y => cy - y * sc;
    const k = [title(16, 18, 'Eccentric load on a fastener group')];
    k.push(sv('path', { d: `M${X(-hx - m)} ${Y(hy + m)} H${X(Math.max(hx + m, st.e + 14))} V${Y(-hy - m)} H${X(-hx - m)} Z`, fill: '#3a4556', stroke: STEEL, 'stroke-linejoin': 'round' }));
    const Lmax = 38, rr = Math.max(4, Math.min(9, Math.min(st.px, st.py) * sc * 0.18));
    g.F.forEach((b, i) => { const mx = i === g.imax, x = X(b.x), y = Y(b.y), sx = b.fx / g.Rmax * Lmax, sy = -b.fy / g.Rmax * Lmax;
      k.push(sv('circle', { cx: x, cy: y, r: rr, fill: mx ? RED : '#8d99ab', stroke: '#c9d2de' }));
      if (b.R > g.Rmax * 0.04) k.push(MO.tug(arrow(x, y, x + sx, y + sy, mx ? RED : AMBER, mx ? 2.2 : 1.5), sx * 0.14, sy * 0.14)); });
    k.push(ln(X(0) - 7, Y(0), X(0) + 7, Y(0), { c: INK }), ln(X(0), Y(0) - 7, X(0), Y(0) + 7, { c: INK }));
    const lx = X(st.e), yTop = Y(hy + m);
    k.push(MO.tug(arrow(lx, yTop - 36, lx, yTop - 2, RED, 2.2), 0, 4), T(lx + 8, yTop - 26, `P ${fmt(st.P, 1)} kN`, { a: 'start', s: 11, c: INK, w: 600, h: 1 }));
    if (st.e > 0) k.push(...dimL(X(0), Y(-hy - m) + 18, lx, Y(-hy - m) + 18, `e ${fmt(st.e, 0)}`, { ly: Y(-hy - m) + 32 }), ln(X(0), Y(0) + 8, X(0), Y(-hy - m) + 22, { c: '#5b6676', d: '3 3' }), ln(lx, yTop, lx, Y(-hy - m) + 22, { c: '#5b6676', d: '3 3' }));
    const b = g.F[g.imax], rx = 420;
    k.push(T(rx, 60, 'Most loaded fastener', { a: 'start', s: 10.5 }), T(rx, 80, `${fmt(g.Rmax / 1000, 2)} kN`, { a: 'start', c: sfCol(sf), s: 15, w: 700 }),
      T(rx, 102, `direct ${fmt(g.direct / 1000, 2)} kN`, { a: 'start', s: 10.5 }), T(rx, 118, `from moment ${fmt(Math.hypot(b.fx, b.fy + g.direct) / 1000, 2)} kN`, { a: 'start', s: 10.5 }),
      T(rx, 140, 'arrows: force on each fastener', { a: 'start', s: 10 }), T(rx, 154, 'red: the most loaded one', { a: 'start', s: 10 }));
    k.push(ii(X(0) - 14, Y(0) - 14, 'fscentroid'), ii(lx + 14, yTop - 8, 'fsecc'), ii(rx + 120, 76, 'fsmax'), ii(rx + 168, 136, 'fsgroup'));
    fig.replaceChildren(mk(600, Math.max(220, Y(-hy - m) + 44), 'Eccentric fastener group', k));
    const emax = Math.max(3 * st.e, 200), es = Array.from({ length: 50 }, (_, i) => i * emax / 49);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Most loaded fastener', pts: es.map(e => [e, groupCalc(st, e).Rmax / 1000]) }],
      { xlab: 'Eccentricity e (mm)', ylab: 'Force on the most loaded fastener (kN)', unit: 'kN', ylo: 0, H: 190, hlines: [{ y: per / 1000, label: 'one fastener\'s capacity', color: AMBER }], points: [{ x: st.e, y: g.Rmax / 1000, label: 'yours' }] }) || '');
  }
  bind('mech.fshg', st, I, render); subs.push(render); render();
  return card('Fastener group with an eccentric load', 'brackets and gussets: the moment loads the outer fasteners most', presetRow('mech.fshg', st, I, GPRE, render), ctl, fig, out, h4('How eccentricity loads the worst fastener'), ch.node, leg,
    note('Elastic (vector) method: each fastener takes P/n in the load direction plus M·r/Σr² at right angles to its radius from the centre of the group, where M = P·e. Uses the fastener, plates and spacing from the card above for the capacity. The instantaneous-centre method (AISC Manual Part 7) gives about 10–30% more capacity for steel bolts; the elastic method is conservative.'));
}

function interCard() {
  const st = state('mech.fshi', { V: 20, Tn: 15, cs: 'no' });
  const I = { V: num(st.V, { min: 0 }), Tn: num(st.Tn, { min: 0 }), cs: sel(st.cs, [['no', 'Hex or cap head'], ['yes', 'Countersunk head']]) };
  const ctl = controls(field('Shear per bolt Fv,Ed (kN)', I.V, 'factored load'), field('Tension per bolt Ft,Ed (kN)', I.Tn, 'including prying'), field('Head', I.cs));
  const out = el('div'), ch = chartBox(), leg = el('div'), part = el('div', {}, h4('Interaction'), ch.node, leg);
  function render() {
    const f = FT[JST.ft] || FT.b88; part.hidden = f.kind !== 'bolt';
    if (f.kind !== 'bolt') { out.replaceChildren(verdict(`${f.name} is chosen above. Rivets and pins are for shear only: carry tension with bolts, or check the supplier's tension rating.`, 'warn')); return; }
    const r = interCalc(JST, st), c = jointCalc(JST);
    out.replaceChildren(tiles(tile('Interaction', fmt(r.u, 2), '', 'Fv/Fv,Rd + Ft/(1.4 Ft,Rd) ≤ 1'), tile('Shear resistance Fv,Rd', fmt(r.FvRd / 1000, 1), 'kN', `M${c.d} ${f.name.replace('Bolt ', '')}, ${c.planes} plane${c.planes > 1 ? 's' : ''}${c.thread ? ', thread' : ''}`),
      tile('Tension resistance Ft,Rd', fmt(r.FtRd / 1000, 1), 'kN', `${st.cs === 'yes' ? '0.63' : '0.9'} × fub × As ÷ 1.25`), tile('Tension alone', fmt(r.t * 100, 0), '%', 'of Ft,Rd')),
      r.ok ? verdict(`OK: interaction ${fmt(r.u, 2)} (EN 1993-1-8 Table 3.4).`, r.u > 0.9 ? 'warn' : 'good') : verdict(r.t > 1 ? 'Tension alone is over the bolt\'s resistance: larger or stronger bolts, or more of them.' : `Fails: interaction ${fmt(r.u, 2)}. Reduce the shear on the bolts (more bolts, double shear) or the tension (shorter lever, less prying).`, 'bad'),
      !f.en ? note(`${f.name.replace(' (outside EN 1993-1-8)', '')} is not in EN 1993-1-8 Table 3.1: the same formulas are used with its tensile strength as a guide.`) : null);
    const xs = Array.from({ length: 41 }, (_, i) => i / 40);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'EN 1993-1-8 (straight line)', pts: [[0, 1], [1, 1 - 1 / 1.4], [1, 0]] }, { label: 'Elliptical (AISC, aerospace)', pts: xs.map(x => [x, Math.sqrt(1 - x * x)]), dash: '5 4' }],
      { xlab: 'Tension ÷ tension resistance', ylab: 'Shear ÷ shear resistance', ylo: 0, yhi: 1.3, H: 200, points: [{ x: Math.min(1.3, r.t), y: Math.min(1.3, r.v), label: 'your bolt', color: r.ok ? GREEN : RED }] }) || '');
  }
  bind('mech.fshi', st, I, render); subs.push(render); render();
  return card('Shear and tension together', 'bolts loaded both ways at once', ctl, out, part,
    note('Uses the bolt chosen in the first card. Inside the line is safe. Prying (the flange levering on the bolt) adds tension: thin end plates can add 20–50%. Enter factored (design) loads.'));
}

function refCard() {
  const boltRow = (k, ds) => { const f = FT[k]; return [f.name.replace(' (outside EN 1993-1-8)', ''), fmt(0.6 * f.fub, 0) + (f.av === 0.5 ? ` / ${fmt(0.5 * f.fub, 0)}` : ''), ...ds.map(d => fmt(0.6 * f.fub * Math.PI / 4 * d * d / 1000, 1))]; };
  const rivRow = (k, ds) => { const f = FT[k]; return [f.name, fmt(f.tau, 0), ...ds.map(d => fmt(f.tau * Math.PI / 4 * d * d / 1000, 2))]; };
  return card('Fastener shear reference', 'strengths, spacing and good practice',
    h4('Bolts: shear strength and single-shear capacity, plain shank (kN)'),
    table(['Bolt', 'τ MPa (shank / thread)', 'M6', 'M8', 'M10', 'M12', 'M16'], ['b46', 'b88', 'b109', 'b129', 'a270', 'a480'].map(k => boltRow(k, [6, 8, 10, 12, 16]))),
    h4('Solid rivets: shear strength and single-shear capacity (kN)'),
    table(['Rivet', 'τ MPa', 'Ø2.4', 'Ø3.2', 'Ø4.0', 'Ø4.8'], ['r5056', 'r2117', 'r2017', 'r2024', 'r7050', 'rmonel'].map(k => rivRow(k, [2.4, 3.2, 4, 4.8]))),
    h4('Spacing (EN 1993-1-8 Table 3.3; d0 hole diameter)'),
    table(['Distance', 'Minimum', 'Usual'], [['End distance e1 (in the load direction)', '1.2 d0', '2 d0'], ['Edge distance e2 (across the load)', '1.2 d0', '1.5 d0'], ['Pitch p1 (in the load direction)', '2.2 d0', '3 d0'], ['Gauge p2 (across the load)', '2.4 d0', '3 d0'], ['Rivets in sheet (aircraft practice)', 'edge 2 d, pitch 3 d', 'edge 2–2.5 d, pitch 4–6 d']]),
    h4('Making a joint stronger in shear'),
    el('ul', { class: 'th-list' }, ...['Double shear: a clevis or double cover plate halves the load on each shear plane.', 'Keep the thread out of the shear plane: choose the bolt length so the plain shank passes through the joint.', 'More or larger fasteners, but keep the joint shorter than about 15 d so the load shares evenly.',
      'Thin sheet fails in bearing first: thicken locally with a doubler, or use a larger diameter.', 'Keep end distance at least 2 d0 so the fastener cannot tear out of the plate end.', 'For reversing loads or alignment use fitted bolts, dowels or preloaded friction-grip bolts so nothing slips in its hole.',
      'Do not count on bolts in clearance holes sharing load with welds or adhesive: the stiffer path takes it all.', 'Spread fasteners away from the centre of a group that carries a moment.'].map(t => el('li', { text: t }))),
    note('Shear strength of steel is about 0.6 × its tensile strength. Rivet values are typical for driven rivets (MMPDS); blind rivets, Hi-Loks and lockbolts have supplier ratings, which take precedence.'));
}

$('#view-fshear')?.replaceChildren(grid(col(jointCard(), refCard()), col(groupCard(), interCard())));
window.CMS.fshear = { jointCalc, groupCalc, interCalc, As, holeOf };
})();
