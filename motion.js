/* Shared motion for diagrams: moving flow (dots and dashes), heat leaving surfaces (waves), spinning rotors, soft glows,
   rotation and back-and-forth motion of parts, and replays. Animations are small and slow; with Reduce Motion switched on
   only the still drawing is shown. Mechanism motion that would carry labels away sits in a .mo-run layer, shown from the
   start in place of the labelled .mo-still layer; the figure's Stop button swaps them back. Exposed as window.CMS.mo. */
(() => {
'use strict';
const { sv } = window.CMS;
const HOT = '#ff6b4a';
let gid = 0;
// ---------- motion: flow, heat travelling, heat leaving, spinning parts ----------
// Small slow animations; with "reduce motion" switched on only the still drawing is shown.
const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const lim = (x, a, b) => Math.max(a, Math.min(b, isFinite(x) ? x : a));
// linear gradient in drawing units: stops [[offset 0..1, colour, opacity?]]
function lgrad(stops, x1, y1, x2, y2) {
  const id = 'mg' + (++gid);
  return [sv('defs', {}, sv('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1, y1, x2, y2 }, ...stops.map(([o, c, a]) => sv('stop', { offset: `${(o * 100).toFixed(1)}%`, 'stop-color': c, 'stop-opacity': a ?? 1 })))), `url(#${id})`];
}
// soft glow behind a hot (or cold) part: a blurred copy that breathes
function glow(tag, attrs, c, o = {}) {
  const id = 'mb' + (++gid);
  return [sv('defs', {}, sv('filter', { id, x: '-60%', y: '-60%', width: '220%', height: '220%' }, sv('feGaussianBlur', { stdDeviation: o.blur ?? 6 }))), sv(tag, { ...attrs, fill: c, stroke: 'none', filter: `url(#${id})`, opacity: o.op ?? 0.55, class: still() ? null : 'th-glow' })];
}
// dots travelling along a path; kt/kp time them (slower where the path resists), fade/fill change them on the way
function dots(d, o = {}) {
  if (still()) return [];
  const n = o.n ?? 4, dur = o.dur ?? 3, out = [];
  for (let i = 0; i < n; i++) {
    const begin = `${(-(i * dur / n) - (o.off || 0)).toFixed(2)}s`, am = { dur: `${dur}s`, repeatCount: 'indefinite', begin, path: d };
    if (o.kt) Object.assign(am, { keyTimes: o.kt, keyPoints: o.kp, calcMode: 'linear' });
    const kids = [sv('animateMotion', am)];
    if (o.fade) kids.push(sv('animate', { attributeName: 'opacity', values: o.fade, dur: `${dur}s`, begin, repeatCount: 'indefinite' }));
    if (o.fill) kids.push(sv('animate', { attributeName: 'fill', values: o.fill, dur: `${dur}s`, begin, repeatCount: 'indefinite' }));
    out.push(sv('circle', { r: o.r ?? 2.4, fill: o.c ?? '#ffffff', 'fill-opacity': o.op ?? 0.85, class: 'th-dot' }, ...kids));
  }
  return out;
}
// a moving dash along a path: shows the direction and speed of a flow (speed in drawing units per second)
const dash = (d, o = {}) => still() ? [] : [sv('path', { d, fill: 'none', stroke: o.c ?? '#ffffff', 'stroke-opacity': o.op ?? 0.5, 'stroke-width': o.w ?? 1.6, 'stroke-linecap': 'round', 'stroke-dasharray': o.da ?? '5 13', class: 'th-flow', style: `animation-duration:${(18 / lim(o.speed ?? 30, 2, 300)).toFixed(2)}s${o.rev ? ';animation-direction:reverse' : ''}` })];
// a pipe or stream: dark casing, coloured core and a moving dash inside
function pipe(d, c, o = {}) {
  const w = o.w ?? 5, base = { d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  return [sv('path', { ...base, stroke: '#0d0f12', 'stroke-opacity': 0.6, 'stroke-width': w + 3 }), sv('path', { ...base, stroke: c, 'stroke-width': w }), ...dash(d, { speed: o.speed, w: Math.max(1.2, w * 0.4), op: o.dop ?? 0.5 })];
}
// a wavy arrow for heat leaving or entering a surface; it drifts along its direction and fades
function wave(x, y, ang = -90, o = {}) {
  const L = o.len ?? 20, a = o.amp ?? 2.4, c = o.c ?? HOT, n = Math.max(2, Math.round(L / 6)), s = L / n;
  let d = 'M0 0'; for (let i = 0; i < n; i++) d += ` Q${((i + 0.5) * s).toFixed(1)} ${i % 2 ? a * 2 : -a * 2} ${((i + 1) * s).toFixed(1)} 0`;
  const g = sv('g', still() ? {} : { class: 'th-rise', style: `animation-duration:${o.dur ?? 2.4}s;animation-delay:${(-(o.delay ?? 0)).toFixed(2)}s` },
    sv('path', { d, fill: 'none', stroke: c, 'stroke-width': o.w ?? 1.6, 'stroke-linecap': 'round' }), sv('path', { d: `M${L + 5} 0 L${L - 1} -3.4 L${L - 1} 3.4 Z`, fill: c }));
  return sv('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang})`, opacity: o.op ?? 0.95 }, g);
}
// several waves spread along a line
function waves(x1, y1, x2, y2, n, ang, o = {}) { const out = []; for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) : 0.5; out.push(wave(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, ang, { ...o, delay: (o.dur ?? 2.4) * ((i * 0.38) % 1) })); } return out; }
// a spinning rotor: fan or pump impeller of radius r
function rotor(cx, cy, r, c, o = {}) {
  const nb = o.blades ?? 4, bl = [];
  for (let i = 0; i < nb; i++) { const a = i * 2 * Math.PI / nb, b = a + 0.9, p = (rr, t) => `${(cx + rr * Math.cos(t)).toFixed(1)} ${(cy + rr * Math.sin(t)).toFixed(1)}`; bl.push(sv('path', { d: `M${p(r * 0.18, a)} Q${p(r * 0.75, a - 0.15)} ${p(r, b - 0.35)} L${p(r * 0.62, b)} Q${p(r * 0.4, a + 0.6)} ${p(r * 0.18, a + 0.5)} Z`, fill: c, 'fill-opacity': 0.85 })); }
  return sv('g', still() ? {} : { class: 'th-spin', style: `animation-duration:${(o.dur ?? 1.2).toFixed(2)}s` }, sv('circle', { cx, cy, r: r + 0.01, fill: 'none', stroke: 'none' }), ...bl, sv('circle', { cx, cy, r: r * 0.2, fill: '#2b2f36', stroke: c }));
}
// heat packets crossing resistances in series: the time spent in each part is its share of the resistance
function packets(xs, Rs, y, o = {}) {
  const tot = Rs.reduce((a, b) => a + b, 0); if (!(tot > 0)) return [];
  let t = 0; const kt = [0], X = xs[xs.length - 1] - xs[0]; for (const r of Rs) { t += r / tot; kt.push(Math.min(1, t)); } kt[kt.length - 1] = 1;
  const kp = xs.map(x => (x - xs[0]) / X); let ktS = kt, kpS = kp, d = `M${xs[0]} ${y} L${xs[xs.length - 1]} ${y}`;
  if (o.rev) { ktS = kt.map(v => 1 - v).reverse(); kpS = kp.map(v => 1 - v).reverse(); d = `M${xs[xs.length - 1]} ${y} L${xs[0]} ${y}`; ktS = ktS.map(v => v); kpS = kpS.map(v => v); }
  const fix = a => { for (let i = 1; i < a.length; i++) a[i] = Math.max(a[i], a[i - 1]); return a.map(v => v.toFixed(4)).join(';'); };
  return dots(d, { n: o.n ?? 3, dur: o.dur ?? 6, r: o.r ?? 3, c: o.c ?? '#ffd27a', op: 0.9, kt: fix(ktS), kp: fix(kpS), off: o.off });
}
// molecules jiggling inside a box: faster when hotter
function jiggle(x, y, w, h, n, dur, c = '#ffffff') {
  if (still() || w < 8 || h < 8) return [];
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, out = [];
  for (let i = 0; i < n; i++) { const pts = Array.from({ length: 6 }, () => `${(x + 3 + rnd() * (w - 6)).toFixed(1)} ${(y + 3 + rnd() * (h - 6)).toFixed(1)}`); out.push(...dots(`M${pts.join(' L')} Z`, { n: 1, dur: dur * (0.8 + rnd() * 0.4), r: 1.8, c, op: 0.75, off: rnd() * dur })); }
  return out;
}
// a falling drop (condensate)
const drip = (x, y, c = '#7fb6ff', delay = 0) => sv('path', { d: `M${x} ${y} q3 5 0 7 q-3 -2 0 -7 Z`, fill: c, class: still() ? null : 'th-drip', style: still() ? null : `animation-delay:${-delay}s` });
// spin a group about (cx, cy): one turn per `period` seconds, dir −1 for the other way
function spin(node, cx, cy, period, dir = 1) {
  if (!still() && isFinite(period) && period > 0) node.append(sv('animateTransform', { attributeName: 'transform', type: 'rotate', from: `0 ${cx} ${cy}`, to: `${dir < 0 ? -360 : 360} ${cx} ${cy}`, dur: `${lim(period, 0.3, 120).toFixed(2)}s`, repeatCount: 'indefinite', additive: 'sum' }));
  return node;
}
// animate one attribute through a list of values (a replay or a cycle); keyTimes optional
function anim(node, attr, values, dur, o = {}) {
  if (!still()) node.append(sv('animate', { attributeName: attr, values: values.join(';'), dur: `${dur}s`, repeatCount: 'indefinite', keyTimes: o.kt || null, calcMode: o.mode || null, keySplines: o.mode === 'spline' ? Array(values.length - 1).fill('0.45 0 0.55 1').join(';') : null, begin: o.begin || null }));
  return node;
}
// move a group back and forth by (dx, dy), e.g. a vibrating mass or a pulsing load
function sway(node, dx, dy, period, o = {}) {
  if (!still() && isFinite(period) && period > 0) node.append(sv('animateTransform', { attributeName: 'transform', type: 'translate', values: o.values || `0 0;${dx} ${dy};0 0;${-dx} ${-dy};0 0`, dur: `${lim(period, 0.2, 20).toFixed(2)}s`, repeatCount: 'indefinite', additive: 'sum', calcMode: o.mode || 'spline', keySplines: o.mode ? null : '0.37 0 0.63 1;0.37 0 0.63 1;0.37 0 0.63 1;0.37 0 0.63 1', keyTimes: o.mode ? null : '0;0.25;0.5;0.75;1' }));
  return node;
}
// layers for mechanisms: the moving copy (shown while running) and the labelled still drawing (shown otherwise)
const runLayer = (...k) => sv('g', { class: 'mo-run' }, ...k.flat(9).filter(Boolean));
const stillLayer = (...k) => sv('g', { class: 'mo-still' }, ...k.flat(9).filter(Boolean));
// a pulsing load arrow or marker
const pulse = (node, period = 1.6) => { if (!still()) node.append(sv('animate', { attributeName: 'opacity', values: '1;0.45;1', dur: `${period}s`, repeatCount: 'indefinite' })); return node; };

// a load arrow (or any group) that tugs in its own direction and eases back: shows a force being applied, cycle by cycle
function tug(nodes, dx, dy, period = 1.8, o = {}) {
  const g = sv('g', {}, ...[nodes].flat(9).filter(Boolean));
  if (!still()) g.append(sv('animateTransform', { attributeName: 'transform', type: 'translate', values: `0 0;${dx} ${dy};0 0`, keyTimes: o.kt || '0;0.45;1', calcMode: 'spline', keySplines: '0.4 0 0.2 1;0.4 0 0.2 1', dur: `${lim(period, 0.3, 20).toFixed(2)}s`, begin: o.begin || null, repeatCount: 'indefinite' }));
  return g;
}
// a group that turns back and forth about (cx, cy) by ±deg degrees (rocking teeth, a swinging part)
function rock(node, cx, cy, deg, period = 2) {
  if (!still()) node.append(sv('animateTransform', { attributeName: 'transform', type: 'rotate', values: `0 ${cx} ${cy};${deg} ${cx} ${cy};0 ${cx} ${cy};${-deg} ${cx} ${cy};0 ${cx} ${cy}`, dur: `${lim(period, 0.3, 20).toFixed(2)}s`, repeatCount: 'indefinite' }));
  return node;
}
// morph a path between shapes (d strings with the same commands), there and back
function morph(node, ds, period = 2.4) {
  if (!still()) node.append(sv('animate', { attributeName: 'd', values: [...ds, ...ds.slice(0, -1).reverse()].join(';'), dur: `${lim(period, 0.3, 20).toFixed(2)}s`, repeatCount: 'indefinite', calcMode: 'spline', keySplines: Array(ds.length * 2 - 2).fill('0.45 0 0.55 1').join(';') }));
  return node;
}
window.CMS.mo = { tug, rock, morph, still, lim, lgrad, glow, dots, dash, pipe, wave, waves, rotor, packets, jiggle, drip, spin, anim, sway, runLayer, stillLayer, pulse, HOT };
})();
