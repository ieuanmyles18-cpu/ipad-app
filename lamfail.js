/* Composite: Laminate failure (Design group). Classical laminate theory with five ply failure criteria side by side
   (maximum stress, maximum strain, Tsai-Hill, Tsai-Wu, Hashin), the reserve factor of every ply, progressive failure by
   ply discount from first-ply to last-ply failure, a failure envelope in Nx–Ny, and a single-ply card with the lamina
   envelope. Layups are typed ([0/±45/90]s) or taken from the Ply builder. First estimates for a design: confirm with
   coupon and element tests and B-basis allowables. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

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
const MATK = new Set(['src', 'mat', 'E1', 'E2', 'G12', 'v12', 'Xt', 'Xc', 'Yt', 'Yc', 'S', 't', 'layup', 'crit', 'lk']);
const presetRow = (key, st, I, P, render) => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets the loads; layup and material are chosen below)' }), chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const uCol = u => u <= 0.8 ? GREEN : u <= 1 ? AMBER : RED;

// UD lamina: name, E1, E2, G12 (GPa), ν12, Xt, Xc, Yt, Yc, S (MPa), cured ply thickness (mm)
const MATS = {
  t300: ['Carbon T300/5208 UD', 181, 10.3, 7.17, 0.28, 1500, 1500, 40, 246, 68, 0.125],
  as4: ['Carbon AS4/3501-6 UD', 126, 11, 6.6, 0.28, 1950, 1480, 48, 200, 79, 0.125],
  im7: ['Carbon IM7/8552 UD', 171.4, 9.08, 5.29, 0.32, 2326, 1200, 62.3, 199.8, 92.3, 0.131],
  eglass: ['E-glass/epoxy UD', 38.6, 8.27, 4.14, 0.26, 1062, 610, 31, 118, 72, 0.15],
  kevlar: ['Aramid (Kevlar 49)/epoxy UD', 80, 5.5, 2.2, 0.34, 1400, 335, 30, 158, 49, 0.125],
  flax: ['Flax/epoxy UD (typical)', 30, 4, 2, 0.35, 280, 140, 25, 100, 40, 0.2],
  custom: ['Type the values below'],
};
const PROPS = ['E1', 'E2', 'G12', 'v12', 'Xt', 'Xc', 'Yt', 'Yc', 'S'];
const CCOL = { ms: '#6cb4ff', me: '#c58cff', th: '#5fd38d', tw: '#fbb315', ha: '#ff8a65' };
const CRIT = { ms: 'Maximum stress', me: 'Maximum strain', th: 'Tsai-Hill', tw: 'Tsai-Wu', ha: 'Hashin' };
const lamina = st => ({ E1: st.E1 * 1000, E2: st.E2 * 1000, G12: st.G12 * 1000, v12: st.v12, Xt: st.Xt, Xc: st.Xc, Yt: st.Yt, Yc: st.Yc, S: st.S });

// "[0/±45/90]s", "0/90/0", "[45/-45]2s", "0_2/90" -> angles
function parseLayup(txt) {
  const q = String(txt || '').replace(/\s+/g, '').match(/^(?:\[([^\]]+)\](\d*)|([^\[\]]+?))([sS]?)$/);
  if (!q) return null;
  const m = [null, q[1] || q[3], q[2], q[4]];
  let out = [];
  for (const tok of m[1].split(/[\/,]/)) {
    const t = tok.match(/^(±|\+-|∓|-\+|[+-]?)(\d+(?:\.\d+)?)°?(?:[_x](\d+))?$/);
    if (!t) return null;
    const a = +t[2], set = t[1] === '±' || t[1] === '+-' ? [a, -a] : t[1] === '∓' || t[1] === '-+' ? [-a, a] : [t[1] === '-' ? -a : a];
    for (let i = 0; i < (+t[3] || 1); i++) out.push(...set);
  }
  const rep = +m[2] || 1; out = Array.from({ length: rep }, () => out).flat();
  if (m[3]) out = out.concat(out.slice().reverse());
  return out.length && out.length <= 200 ? out : null;
}
const layupText = a => { const s = a.map(x => (x > 0 ? '+' : '') + x).join('/'); return a.length > 12 ? `${a.length} plies` : s; };

// ---------- classical laminate theory ----------
function Qmat(m) { const v21 = m.v12 * m.E2 / m.E1, d = 1 - m.v12 * v21; return [m.E1 / d, m.E2 / d, m.v12 * m.E2 / d, m.G12]; }
function Qbar([Q11, Q22, Q12, Q66], deg) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), c2 = c * c, s2 = s * s;
  const a = Q11 * c2 * c2 + 2 * (Q12 + 2 * Q66) * s2 * c2 + Q22 * s2 * s2, b = (Q11 + Q22 - 4 * Q66) * s2 * c2 + Q12 * (c2 * c2 + s2 * s2), d = Q11 * s2 * s2 + 2 * (Q12 + 2 * Q66) * s2 * c2 + Q22 * c2 * c2;
  const e = (Q11 - Q12 - 2 * Q66) * s * c2 * c + (Q12 - Q22 + 2 * Q66) * s2 * s * c, f = (Q11 - Q12 - 2 * Q66) * s2 * s * c + (Q12 - Q22 + 2 * Q66) * s * c2 * c, g = (Q11 + Q22 - 2 * Q12 - 2 * Q66) * s2 * c2 + Q66 * (s2 * s2 + c2 * c2);
  return [[a, b, e], [b, d, f], [e, f, g]];
}
function solve(M, b) { // Gaussian elimination with partial pivoting; null when singular
  const n = b.length, A = M.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null; [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r, i) => r[n] / r[i]);
}
const KD = 0.01; // ply discount: stiffness left in a failed ply
// plies [{a, t, m}], stt[i]: 0 intact, 1 matrix cracked, 2 fibre broken. Returns ABD, engineering constants and, for each
// ply face, the 3×6 matrix P giving material-axis stresses (σ1, σ2, τ12) per unit Nx, Ny, Nxy, Mx, My, Mxy.
function analyse(plies, stt) {
  const h = plies.reduce((s, p) => s + p.t, 0), Z = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]], A = Z(), B = Z(), D = Z();
  let z = -h / 2; const L = plies.map((p, i) => {
    const k = stt ? stt[i] : 0, m = { ...p.m }; if (k >= 1) { m.E2 *= KD; m.G12 *= KD; } if (k === 2) m.E1 *= KD;
    const Qb = Qbar(Qmat(m), p.a), z0 = z, z1 = z + p.t; z = z1;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { A[i][j] += Qb[i][j] * (z1 - z0); B[i][j] += Qb[i][j] * (z1 ** 2 - z0 ** 2) / 2; D[i][j] += Qb[i][j] * (z1 ** 3 - z0 ** 3) / 3; }
    return { Qb, z0, z1, a: p.a };
  });
  const ABD = [0, 1, 2].map(i => [...A[i], ...B[i]]).concat([0, 1, 2].map(i => [...B[i], ...D[i]]));
  const cols = [0, 1, 2, 3, 4, 5].map(j => solve(ABD, [0, 1, 2, 3, 4, 5].map(i => +(i === j))));
  if (cols.some(c => !c)) return null;
  const inv = [0, 1, 2, 3, 4, 5].map(i => cols.map(c => c[i])); // compliance matrix
  const resp = Ld => inv.map(r => r.reduce((s, v, j) => s + v * Ld[j], 0));
  const pts = L.map(l => [l.z0, l.z1].map(zz => {
    const t = l.a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    const P = [[], [], []];
    for (let j = 0; j < 6; j++) {
      const r = cols[j], e = [r[0] + zz * r[3], r[1] + zz * r[4], r[2] + zz * r[5]], sx = l.Qb.map(q => q[0] * e[0] + q[1] * e[1] + q[2] * e[2]);
      P[0][j] = c * c * sx[0] + s * s * sx[1] + 2 * c * s * sx[2]; P[1][j] = s * s * sx[0] + c * c * sx[1] - 2 * c * s * sx[2]; P[2][j] = -c * s * sx[0] + c * s * sx[1] + (c * c - s * s) * sx[2];
    }
    return { z: zz, P };
  }));
  const eng = { Ex: 1 / (h * inv[0][0]), Ey: 1 / (h * inv[1][1]), Gxy: 1 / (h * inv[2][2]), vxy: -inv[0][1] / inv[0][0] };
  const big = Math.max(...A.flat().map(Math.abs)), coupled = B.flat().some(v => Math.abs(v) > 1e-6 * big * h);
  return { h, A, B, D, inv, resp, pts, eng, coupled };
}
const mul = (P, Ld) => P.map(r => r.reduce((s, v, j) => s + v * Ld[j], 0));

// ---------- ply failure criteria: reserve factor R (load can be multiplied by R before failure) ----------
const pick = r => r.reduce((a, b) => b[0] < a[0] ? b : a);
const quadR = (a, b) => a > 1e-30 ? (-b + Math.sqrt(b * b + 4 * a)) / (2 * a) : b > 0 ? 1 / b : Infinity; // a·R² + b·R = 1
function msList(m, s1, s2, t) { return [[s2 > 0 ? m.Yt / s2 : s2 < 0 ? m.Yc / -s2 : Infinity, 'm', s2 >= 0 ? 'matrix tension' : 'matrix compression'], [t ? m.S / Math.abs(t) : Infinity, 'm', 'in-plane shear'], [s1 > 0 ? m.Xt / s1 : s1 < 0 ? m.Xc / -s1 : Infinity, 'f', s1 >= 0 ? 'fibre tension' : 'fibre compression']]; }
function critR(c, m, s1, s2, t) {
  const dom = pick(msList(m, s1, s2, t));
  if (c === 'ms') return { R: dom[0], f: dom[1], mode: dom[2] };
  if (c === 'me') {
    const e1 = s1 / m.E1 - m.v12 * s2 / m.E1, e2 = s2 / m.E2 - m.v12 * s1 / m.E1, g = t / m.G12;
    const r = pick([[e2 > 0 ? m.Yt / m.E2 / e2 : e2 < 0 ? m.Yc / m.E2 / -e2 : Infinity, 'm', e2 >= 0 ? 'matrix tension' : 'matrix compression'], [g ? m.S / m.G12 / Math.abs(g) : Infinity, 'm', 'in-plane shear'], [e1 > 0 ? m.Xt / m.E1 / e1 : e1 < 0 ? m.Xc / m.E1 / -e1 : Infinity, 'f', e1 >= 0 ? 'fibre tension' : 'fibre compression']]);
    return { R: r[0], f: r[1], mode: r[2] };
  }
  if (c === 'th') { const X = s1 >= 0 ? m.Xt : m.Xc, Y = s2 >= 0 ? m.Yt : m.Yc, fi = (s1 / X) ** 2 - s1 * s2 / X ** 2 + (s2 / Y) ** 2 + (t / m.S) ** 2; return { R: fi > 0 ? 1 / Math.sqrt(fi) : Infinity, f: dom[1], mode: dom[2] }; }
  if (c === 'tw') {
    const F1 = 1 / m.Xt - 1 / m.Xc, F2 = 1 / m.Yt - 1 / m.Yc, F11 = 1 / (m.Xt * m.Xc), F22 = 1 / (m.Yt * m.Yc), F66 = 1 / m.S ** 2, F12 = -0.5 * Math.sqrt(F11 * F22);
    return { R: quadR(F11 * s1 * s1 + F22 * s2 * s2 + F66 * t * t + 2 * F12 * s1 * s2, F1 * s1 + F2 * s2), f: dom[1], mode: dom[2] };
  }
  // Hashin (1980), plane stress; transverse shear strength S_T = 0.378·Yc (fracture plane at 53°)
  const ST = 0.378 * m.Yc, r = [];
  if (s2 >= 0) r.push([quadR((s2 / m.Yt) ** 2 + (t / m.S) ** 2, 0), 'm', 'matrix tension']);
  else r.push([quadR((s2 / (2 * ST)) ** 2 + (t / m.S) ** 2, ((m.Yc / (2 * ST)) ** 2 - 1) * s2 / m.Yc), 'm', 'matrix compression']);
  r.push(s1 >= 0 ? [quadR((s1 / m.Xt) ** 2 + (t / m.S) ** 2, 0), 'f', 'fibre tension'] : [quadR((s1 / m.Xc) ** 2, 0), 'f', 'fibre compression']);
  const w = pick(r); return { R: w[0], f: w[1], mode: w[2] };
}
const fibreOnly = (m, s1) => ({ R: s1 > 0 ? m.Xt / s1 : s1 < 0 ? m.Xc / -s1 : Infinity, f: 'f', mode: s1 >= 0 ? 'fibre tension' : 'fibre compression' });

// reserve factor of every ply under every criterion (intact laminate)
function plyTable(plies, an, Ld) {
  return plies.map((p, i) => {
    const faces = an.pts[i].map(pt => mul(pt.P, Ld)), row = { i, a: p.a, s: faces.reduce((a, b) => Math.hypot(...b) > Math.hypot(...a) ? b : a) };
    for (const c of Object.keys(CRIT)) row[c] = faces.map(s => critR(c, p.m, ...s)).reduce((a, b) => b.R < a.R ? b : a);
    return row;
  });
}
// progressive failure by ply discount: fail the weakest ply, soften it, reload, repeat
function progressive(plies, Ld, c) {
  const n = plies.length, stt = Array(n).fill(0), ev = [], h = plies.reduce((s, p) => s + p.t, 0);
  const w = Ld.map((v, i) => Math.abs(v) * (i < 3 ? 1 : 6 / h)), j = w.indexOf(Math.max(...w));
  const curve = [[0, 0]]; let lam = 0, runaway = false;
  for (let it = 0; it < 3 * n + 2 && stt.some(s => s < 2); it++) {
    const an = analyse(plies, stt); if (!an) break;
    const e = an.resp(Ld)[j];
    // once the cracked plies leave next to no stiffness in that direction the strain runs away: the laminate has collapsed, stop the curve there
    const e0 = curve.length > 1 ? Math.abs(curve[1][0]) : 0; if (it && e0 > 0 && Math.abs(lam * e) > 30 * e0) runaway = true;
    if (it && !runaway) curve.push([lam * e, lam]);
    let best = null;
    plies.forEach((p, i) => { if (stt[i] === 2) return; for (const pt of an.pts[i]) { const s = mul(pt.P, Ld), r = stt[i] === 1 ? fibreOnly(p.m, s[0]) : critR(c, p.m, ...s); if (!best || r.R < best.R) best = { ...r, i }; } });
    if (!best || !Number.isFinite(best.R)) break;
    lam = Math.max(lam, best.R); if (!runaway) curve.push([lam * e, lam]);
    stt[best.i] = best.f === 'f' || stt[best.i] === 1 ? 2 : 1;
    ev.push({ lam, i: best.i, a: plies[best.i].a, mode: stt[best.i] === 2 && best.f !== 'f' ? 'fibre (after matrix cracking)' : best.mode, fibre: stt[best.i] === 2 });
  }
  const fpf = ev[0]?.lam ?? Infinity, fff = ev.find(e => e.fibre)?.lam ?? Infinity, lpf = ev.length ? ev[ev.length - 1].lam : Infinity;
  return { ev, curve, fpf, fff, lpf, j };
}
// envelope in Nx–Ny with the other loads held: for each direction, the largest load that every ply survives
function envelope(plies, an, Ld, c, N = 72) {
  const fixed = [0, 0, Ld[2], Ld[3], Ld[4], Ld[5]];
  const R = L => { let r = Infinity; plies.forEach((p, i) => an.pts[i].forEach(pt => { r = Math.min(r, critR(c, p.m, ...mul(pt.P, L)).R); })); return r; };
  if (R(fixed) < 1) return null;
  const out = [];
  for (let k = 0; k <= N; k++) {
    const f = 2 * Math.PI * k / N, d = [Math.cos(f), Math.sin(f)], at = s => [s * d[0], s * d[1], ...fixed.slice(2)];
    let lo = 0, hi = 1; while (R(at(hi)) >= 1 && hi < 1e8) hi *= 2;
    for (let it = 0; it < 40; it++) { const mid = (lo + hi) / 2; if (R(at(mid)) >= 1) lo = mid; else hi = mid; }
    out.push([lo * d[0], lo * d[1]]);
  }
  return out;
}
function laminaEnvelope(m, t12, c, N = 90) {
  const out = [];
  if (critR(c, m, 0, 0, t12).R < 1) return null;
  for (let k = 0; k <= N; k++) {
    const f = 2 * Math.PI * k / N, d = [Math.cos(f), Math.sin(f)];
    let lo = 0, hi = 10; while (critR(c, m, hi * d[0], hi * d[1], t12).R >= 1 && hi < 1e6) hi *= 2;
    for (let it = 0; it < 40; it++) { const mid = (lo + hi) / 2; if (critR(c, m, mid * d[0], mid * d[1], t12).R >= 1) lo = mid; else hi = mid; }
    out.push([lo * d[0], lo * d[1]]);
  }
  return out;
}

// ---------- laminate card ----------
const LPRE = {
  tens: { name: 'Panel in tension', Nx: 400, Ny: 0, Nxy: 0, Mx: 0, My: 0, Mxy: 0 },
  tank: { name: 'Pressure tank wall (hoop 2 : axial 1)', Nx: 200, Ny: 400, Nxy: 0, Mx: 0, My: 0, Mxy: 0 },
  web: { name: 'Shear web', Nx: 0, Ny: 0, Nxy: 150, Mx: 0, My: 0, Mxy: 0 },
  comp: { name: 'Skin in compression with shear', Nx: -300, Ny: 0, Nxy: 80, Mx: 0, My: 0, Mxy: 0 },
  bend: { name: 'Plate in bending', Nx: 0, Ny: 0, Nxy: 0, Mx: 60, My: 0, Mxy: 0 },
  combo: { name: 'Tension, shear and bending', Nx: 250, Ny: 50, Nxy: 60, Mx: 20, My: 0, Mxy: 0 },
};
function matFields(st, I) {
  return [field('Ply material', I.mat), field('E1 (GPa)', I.E1, 'along the fibre'), field('E2 (GPa)', I.E2, 'across'), field('G12 (GPa)', I.G12), field('Poisson ν12', I.v12),
    field('Xt (MPa)', I.Xt, 'fibre tension'), field('Xc (MPa)', I.Xc, 'fibre compression'), field('Yt (MPa)', I.Yt, 'matrix tension'), field('Yc (MPa)', I.Yc, 'matrix compression'), field('S (MPa)', I.S, 'in-plane shear')];
}
function matInputs(st) {
  const I = { mat: sel(st.mat, Object.entries(MATS).map(([k, v]) => [k, v[0]])) };
  for (const k of PROPS) I[k] = num(st[k], { min: k === 'v12' ? 0 : 0.001, max: k === 'v12' ? 0.49 : undefined });
  return I;
}
function matWire(st, I, key, extra) {
  I.mat.addEventListener('change', () => { const M = MATS[I.mat.value]; if (M[1]) { PROPS.forEach((k, i) => { st[k] = M[i + 1]; I[k].value = M[i + 1]; }); if (extra) extra(M); } });
  for (const k of PROPS) I[k].addEventListener('input', () => { st.mat = 'custom'; I.mat.value = 'custom'; store.set(key, st); });
}
const matDef = k => Object.fromEntries(PROPS.map((p, i) => [p, MATS[k][i + 1]]));

function lamCard() {
  const st = state('cmp.lf', Object.assign({ preset: 'tank', src: 'own', mat: 't300', t: 0.125, layup: '[0/±45/90]s', crit: 'tw', lk: null }, matDef('t300'), LPRE.tank));
  const I = Object.assign(matInputs(st), { src: sel(st.src, [['own', 'The layup typed here'], ['ply', 'Ply builder layup (from the link)']]), t: num(st.t, { min: 0.005 }), layup: el('input', { type: 'text', value: st.layup, autocapitalize: 'off', spellcheck: 'false' }),
    crit: sel(st.crit, Object.entries(CRIT)) });
  for (const k of ['Nx', 'Ny', 'Nxy', 'Mx', 'My', 'Mxy']) I[k] = num(st[k]);
  const ctl = el('div'), out = el('div'), fig = figBox(), ch1 = chartBox(), lg1 = el('div'), ch2 = chartBox(), lg2 = el('div'), tbl = el('div'), seq = el('div');
  const link = U.linkRow([['lam', 'Ply builder layup', d => d.plies ? `${d.plies.length} plies, ${fmt(d.h, 2)} mm` : `${d.n} plies (open the Ply builder again to send the layup)`,
    d => { if (!d.plies) return; st.lk = d.plies; st.src = 'ply'; I.src.value = 'ply'; if (d.loads && d.loads.some(v => +v)) ['Nx', 'Ny', 'Nxy', 'Mx', 'My', 'Mxy'].forEach((k, i) => { st[k] = +d.loads[i] || 0; I[k].value = st[k]; }); store.set('cmp.lf', st); render(); }]], 'Use the layup from another page');
  function plies() {
    if (st.src === 'ply' && Array.isArray(st.lk) && st.lk.length) return st.lk.map(r => ({ a: r[0], t: r[1], m: { E1: r[2] * 1000, E2: r[3] * 1000, G12: r[4] * 1000, v12: r[5], Xt: r[6], Xc: r[7], Yt: r[8], Yc: r[9], S: r[10] } }));
    const a = parseLayup(st.layup); if (!a) return null;
    const m = lamina(st); return a.map(x => ({ a: x, t: st.t, m }));
  }
  function render() {
    const fromPly = st.src === 'ply' && Array.isArray(st.lk) && st.lk.length;
    ctl.replaceChildren(controls(field('Plies from', I.src), fromPly ? null : field('Layup', I.layup, 'e.g. [0/±45/90]s, [0/90]2s, 0_2/45/-45'), fromPly ? null : field('Cured ply thickness (mm)', I.t),
      ...(fromPly ? [] : matFields(st, I)), field('Criterion for the figure and progressive failure', I.crit),
      field('Nx (N/mm)', I.Nx, 'force per mm width'), field('Ny (N/mm)', I.Ny), field('Nxy (N/mm)', I.Nxy, 'shear flow'), field('Mx (N·mm/mm)', I.Mx, 'moment per mm width'), field('My (N·mm/mm)', I.My), field('Mxy (N·mm/mm)', I.Mxy)));
    const P = plies();
    if (!P) { out.replaceChildren(verdict('Layup not understood: write angles separated by /, e.g. [0/±45/90]s. A trailing s mirrors the stack, a number repeats it, 0_2 doubles a ply.', 'bad')); fig.replaceChildren(); tbl.replaceChildren(); seq.replaceChildren(); return; }
    const Ld = ['Nx', 'Ny', 'Nxy', 'Mx', 'My', 'Mxy'].map(k => +st[k] || 0), an = analyse(P);
    if (!an) { out.replaceChildren(verdict('The laminate has no stiffness in some direction (all plies at one angle carrying shear across the fibres?): add plies at other angles.', 'bad')); return; }
    const any = Ld.some(v => v), rows = plyTable(P, an, Ld), c = st.crit;
    const fp = Object.fromEntries(Object.keys(CRIT).map(k => [k, rows.reduce((a, r) => r[k].R < a.R ? { R: r[k].R, i: r.i, mode: r[k].mode } : a, { R: Infinity })]));
    const pr = any ? progressive(P, Ld, c) : null, F = fp[c], spread = Object.values(fp).map(x => x.R).filter(Number.isFinite);
    const ang = P.map(p => p.a), share = d => ang.filter(a => Math.abs(((a % 180) + 180) % 180 - d) < 1 || (d === 0 && Math.abs(((a % 180) + 180) % 180 - 180) < 1)).length / ang.length;
    const s0 = share(0), s90 = share(90), s45 = ang.filter(a => Math.abs(Math.abs(((a + 90) % 180 + 180) % 180 - 90) - 45) < 1).length / ang.length;
    const fpfLoads = Number.isFinite(F.R) ? Ld.map(v => v * F.R) : null;
    out.replaceChildren(tiles(tile('Thickness', fmt(an.h, 3), 'mm', `${P.length} plies`), tile('Ex / Ey', `${fmt(an.eng.Ex / 1000, 1)} / ${fmt(an.eng.Ey / 1000, 1)}`, 'GPa', 'in-plane'), tile('Gxy', fmt(an.eng.Gxy / 1000, 1), 'GPa', `νxy ${fmt(an.eng.vxy, 3)}`),
      any ? tile(`First-ply failure (${CRIT[c]})`, Number.isFinite(F.R) ? fmt(F.R, 2) : '∞', '× load', Number.isFinite(F.R) ? `ply ${F.i + 1} at ${ang[F.i]}°: ${F.mode}` : 'no ply fails') : null,
      any && pr ? tile('First fibre failure', Number.isFinite(pr.fff) ? fmt(pr.fff, 2) : '–', '× load', 'usual ultimate for design') : null,
      any && pr ? tile('Last-ply failure', Number.isFinite(pr.lpf) ? fmt(pr.lpf, 2) : '–', '× load', 'ply discount, optimistic') : null,
      any && spread.length ? tile('Spread across criteria', `${fmt(Math.min(...spread), 2)}–${fmt(Math.max(...spread), 2)}`, '× load', 'first-ply failure') : null),
      !any ? note('Enter a load (or pick a load case) to see the ply stresses and reserve factors.') : null,
      any && Number.isFinite(F.R) ? verdict(F.R < 1 ? `Fails at the applied load: ply ${F.i + 1} (${ang[F.i]}°) by ${F.mode} at ${fmt(F.R, 2)} × the load.` : F.R < 1.5 ? `First ply fails at ${fmt(F.R, 2)} × the load: under the usual 1.5 ultimate factor (plus knock-downs for hot/wet, holes and impact).` : `First ply fails at ${fmt(F.R, 2)} × the load (${fpfLoads.map((v, i) => v ? `${['Nx', 'Ny', 'Nxy', 'Mx', 'My', 'Mxy'][i]} ${fmt(v, 0)}` : null).filter(Boolean).join(', ')}).`, F.R < 1 ? 'bad' : F.R < 1.5 ? 'warn' : 'good') : null,
      an.coupled ? verdict('Unsymmetric layup: bending and stretching are coupled, so the laminate warps when cured and under in-plane load. Mirror the stack about the mid-plane (add s).', 'warn') : null,
      P.length >= 4 && (s0 < 0.1 || s90 < 0.1 || s45 < 0.1) ? note(`10% rule: at least 10% of the plies in each of 0°, ±45° and 90° protects against loads you did not expect (here 0° ${fmt(s0 * 100, 0)}%, ±45° ${fmt(s45 * 100, 0)}%, 90° ${fmt(s90 * 100, 0)}%).`) : null);
    fig.replaceChildren(stackSvg(P, rows, c, any));
    tbl.replaceChildren(any ? table(['Ply', 'Angle', 'σ1 (MPa)', 'σ2 (MPa)', 'τ12 (MPa)', ...Object.values(CRIT), 'Hashin mode'], rows.map(r => [r.i + 1, `${r.a}°`, fmt(r.s[0], 1), fmt(r.s[1], 1), fmt(r.s[2], 1), ...Object.keys(CRIT).map(k => Number.isFinite(r[k].R) ? fmt(r[k].R, 2) : '∞'), r.ha.mode])) : '');
    seq.replaceChildren(pr && pr.ev.length ? table(['Step', 'Load factor', 'Ply', 'Angle', 'Failure'], pr.ev.slice(0, 40).map((e, k) => [k + 1, fmt(e.lam, 2), e.i + 1, `${e.a}°`, e.mode])) : '');
    const env = any ? Object.keys(CRIT).map(k => ({ k, pts: envelope(P, an, Ld, k) })).filter(e => e.pts) : [];
    if (any && env.length) lg1.replaceChildren(lineChart(ch1.svg, env.map(e => ({ label: CRIT[e.k], pts: e.pts, color: CCOL[e.k], dash: e.k === c ? null : '5 3' })), { xlab: 'Nx (N/mm)', ylab: 'Ny (N/mm)', H: 300, points: [{ x: Ld[0], y: Ld[1], label: 'applied' }] }) || '');
    else { ch1.svg.replaceChildren(); lg1.replaceChildren(note(any ? 'The shear and moments alone already fail a ply: no envelope.' : 'Enter a load to draw the failure envelope.')); }
    if (pr && pr.curve.length > 2) {
      const sc = pr.j < 3 ? 100 : 1000;
      lg2.replaceChildren(lineChart(ch2.svg, [{ label: 'Load factor', pts: pr.curve.map(p => [p[0] * sc, p[1]]) }], { xlab: pr.j < 3 ? `${['εx', 'εy', 'γxy'][pr.j]} at mid-plane (%)` : `${['κx', 'κy', 'κxy'][pr.j - 3]} (1/m)`, ylab: '× applied load', H: 200, y0: 0,
        hlines: [{ y: pr.fpf, label: 'first ply', color: AMBER, left: true }].concat(Number.isFinite(pr.fff) && pr.fff > pr.fpf * 1.05 ? [{ y: pr.fff, label: 'first fibre', color: RED, left: pr.fff > pr.fpf * 1.3 }] : []) }) || '');
    } else { ch2.svg.replaceChildren(); lg2.replaceChildren(); }
  }
  matWire(st, I, 'cmp.lf', M => { st.t = M[10]; I.t.value = M[10]; });
  bind('cmp.lf', st, I, render); render();
  return card('Laminate failure', 'ply stresses, five criteria and progressive failure', presetRow('cmp.lf', st, I, LPRE, render), link, ctl, fig, out,
    h4('Reserve factor of every ply (× the load before it fails)'), tbl, h4('Failure envelope (other loads held at their values)'), ch1.node, lg1,
    h4('Progressive failure (ply discount)'), ch2.node, lg2, seq,
    note('Classical laminate theory: N = A·ε⁰ + B·κ, M = B·ε⁰ + D·κ; ply stresses rotated to the fibre axes. Reserve factor R: the load can be multiplied by R before the criterion reaches 1. Tsai-Wu with F12 = −½√(F11·F22); Hashin with transverse shear strength 0.378·Yc. Progressive failure: the weakest ply fails, a cracked matrix keeps 1% of E2 and G12, a broken fibre 1% of everything, then the laminate is reloaded. Free-edge, thermal residual and out-of-plane stresses are not included.'));
}
function stackSvg(P, rows, c, any) {
  const n = P.length, rh = Math.max(13, Math.min(22, 240 / n)), top = 46, H = top + n * rh + 28, k = [], b0 = 340, bw = 180, id = 'lf' + Math.random().toString(36).slice(2, 7);
  const fpf = any ? rows.reduce((a, r) => r[c].R < a[c].R ? r : a) : null;
  k.push(title(16, 20, any ? `Ply utilisation by ${CRIT[c]} (1 ÷ reserve factor)` : 'Layup (top ply first)'));
  k.push(T(58, top - 10, 'angle', { a: 'end', s: 10 }), ii(72, top - 14, 'lfply'));
  if (any) k.push(T(b0, top - 10, '0', { s: 10 }), T(b0 + bw, top - 10, '100%', { s: 10 }), ii(b0 + bw + 36, top - 14, 'lfutil'), ln(b0 + bw, top - 4, b0 + bw, top + n * rh, { d: '4 3' }));
  rows.forEach((r, i) => {
    const y = top + i * rh, u = any ? (Number.isFinite(r[c].R) ? 1 / r[c].R : 0) : 0, col = any ? uCol(u) : STEEL;
    k.push(sv('clipPath', { id: `${id}${i}` }, sv('rect', { x: 66, y, width: 240, height: rh - 1 })));
    k.push(sv('rect', { x: 66, y, width: 240, height: rh - 1, fill: col, 'fill-opacity': 0.28 }));
    const t = r.a * Math.PI / 180, dx = Math.cos(t), dy = -Math.sin(t), g = sv('g', { 'clip-path': `url(#${id}${i})` });
    if (Math.abs(dy) < 1e-6) g.append(ln(66, y + rh / 2, 306, y + rh / 2, { c: INK, w: 1 }));
    else for (let x = 54; x <= 318; x += 12) g.append(ln(x - dx * 30, y + rh / 2 - dy * 30, x + dx * 30, y + rh / 2 + dy * 30, { c: INK, w: 1 }));
    k.push(g, T(58, y + rh / 2 + 4, `${r.a > 0 ? '+' : ''}${r.a}°`, { a: 'end', s: Math.min(10.5, rh - 3), c: INK }));
    if (any) {
      const w = Math.min(1.15, u) * bw; k.push(sv('rect', { x: b0, y: y + 1.5, width: Math.max(1, w), height: rh - 4, rx: 2, fill: col }));
      if (rh >= 13) k.push(T(b0 + w + 5, y + rh / 2 + 4, Number.isFinite(r[c].R) ? fmt(u, 2) : '0', { a: 'start', s: Math.min(10, rh - 3), c: INK }));
    }
  });
  if (fpf && Number.isFinite(fpf[c].R)) k.push(ii(322, top + fpf.i * rh + rh / 2, 'lffpf'));
  k.push(T(16, H - 8, any ? 'Green under 0.8, amber 0.8 to 1, red: the ply fails at the applied load.' : 'Lines show the fibre direction of each ply; 0° runs left to right.', { a: 'start', s: 10 }));
  return mk(600, H, 'Laminate plies and their utilisation', k);
}

// ---------- single ply ----------
function plyCard() {
  const st = state('cmp.lfp', Object.assign({ mat: 't300', s1: 600, s2: 20, t12: 30 }, matDef('t300')));
  const I = Object.assign(matInputs(st), { s1: num(st.s1), s2: num(st.s2), t12: num(st.t12) });
  const ctl = el('div'), out = el('div'), ch = chartBox(), lg = el('div');
  function render() {
    ctl.replaceChildren(controls(...matFields(st, I), field('σ1 (MPa)', I.s1, 'along the fibre'), field('σ2 (MPa)', I.s2, 'across the fibre'), field('τ12 (MPa)', I.t12, 'in-plane shear')));
    const m = lamina(st), r = Object.fromEntries(Object.keys(CRIT).map(k => [k, critR(k, m, st.s1, st.s2, st.t12)])), lo = Object.values(r).reduce((a, b) => b.R < a.R ? b : a);
    out.replaceChildren(table(['Criterion', 'Reserve factor', 'Failure index (1/R)', 'Mode'], Object.entries(CRIT).map(([k, nme]) => [nme, Number.isFinite(r[k].R) ? fmt(r[k].R, 3) : '∞', Number.isFinite(r[k].R) ? fmt(1 / r[k].R, 3) : '0', r[k].mode])),
      verdict(lo.R < 1 ? `Fails: ${lo.mode}.` : `Lowest reserve factor ${fmt(lo.R, 2)} (${lo.mode}).`, lo.R < 1 ? 'bad' : lo.R < 1.5 ? 'warn' : 'good'),
      note('The interactive criteria (Tsai-Hill, Tsai-Wu) say little about the mode: the mode shown is the dominant stress ratio. Hashin separates fibre and matrix failure.'));
    const env = Object.keys(CRIT).map(k => ({ k, pts: laminaEnvelope(m, st.t12, k) })).filter(e => e.pts);
    if (env.length) lg.replaceChildren(lineChart(ch.svg, env.map(e => ({ label: CRIT[e.k], pts: e.pts, color: CCOL[e.k] })), { xlab: 'σ1 (MPa)', ylab: 'σ2 (MPa)', H: 260, points: [{ x: st.s1, y: st.s2, label: 'applied' }] }) || '');
    else { ch.svg.replaceChildren(); lg.replaceChildren(note('The shear alone fails the ply: no envelope.')); }
  }
  matWire(st, I, 'cmp.lfp');
  bind('cmp.lfp', st, I, render); render();
  return card('Single ply', 'compare the criteria for one stress state', ctl, out, h4(`Failure envelope in σ1–σ2 at the τ12 entered`), ch.node, lg,
    note('Envelopes are drawn to the same reserve factor of 1. Note the very different scales: the matrix (σ2) fails at a few per cent of the fibre strength, which is why plies at several angles are needed.'));
}

function refCard() {
  return card('Failure criteria reference', 'which criterion, and what they leave out',
    table(['Criterion', 'Interaction between stresses', 'Gives the mode', 'Good for'], [
      ['Maximum stress', 'none', 'yes', 'quick checks; fibre-dominated layups'], ['Maximum strain', 'Poisson only', 'yes', 'aerospace design allowables (strain cut-offs)'],
      ['Tsai-Hill', 'quadratic, one strength per axis', 'no', 'older references; misses tension/compression difference'], ['Tsai-Wu', 'quadratic with linear terms', 'no', 'smooth envelope; widely used in FE codes'],
      ['Hashin', 'per mode', 'yes (fibre / matrix, tension / compression)', 'progressive damage; tells you what breaks'],
      ['Puck, LaRC05', 'fracture plane', 'yes', 'best in the World-Wide Failure Exercise; needs more data']]),
    h4('Typical strain allowables (carbon/epoxy, for design)'),
    table(['Condition', 'Tension', 'Compression'], [['Room temperature, dry, no damage', '6000–8000 µε', '6000–7000 µε'], ['Open hole', '4500–5500 µε', '4000–5000 µε'], ['Hot/wet with barely visible impact damage', '3500–4500 µε', '3000–3500 µε']]),
    h4('Good practice'),
    list(['Symmetric and balanced layups (as many +θ as −θ) stop warping and extension–shear coupling.', 'At least 10% of the plies in each of 0°, ±45° and 90°.', 'No more than 4 plies of one angle together: thick blocks crack early (in-situ strength falls).', '±45° on the outside improves impact and buckling.',
      'First-ply failure is usually matrix cracking: often allowed at ultimate load, but it lets water in and starts delamination.', 'Design with B-basis allowables knocked down for temperature, moisture, holes and impact; check buckling and bonded joints separately.']),
    note('Lamina data: T300/5208 and E-glass from Kaw, Mechanics of Composite Materials; AS4/3501-6 from the World-Wide Failure Exercise (Soden et al.); IM7/8552 from Camanho et al.; Kevlar 49 from Daniel & Ishai. Flax values are typical only.'));
}

$('#view-lamfail')?.replaceChildren(grid(col(lamCard()), col(plyCard(), refCard())));
window.CMS.lamfail = { parseLayup, analyse, critR, plyTable, progressive, envelope, laminaEnvelope, MATS };

})();
