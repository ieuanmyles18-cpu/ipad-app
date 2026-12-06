/* Mechanical: Belts & chains (Machine elements group). V-belt, flat and timing belt drives (length, wrap, tensions by
   the capstan equation, number of belts, shaft load) and roller chain drives (ISO 606 B series: sprocket sizes, chain
   speed and pull, safety on breaking load, chain length in links, speed ripple, lubrication). Results feed Shafts &
   bearings. First estimates: size real drives from the belt or chain maker's power ratings. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff', BELT = '#3b3f46', PUL = '#56657c';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null, 'stroke-linecap': o.cap || null });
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
const SF = [[1, 'Smooth (fans, pumps): 1.0–1.1'], [1.2, 'Moderate shock (conveyors, machine tools): 1.2'], [1.4, 'Heavy shock (crushers, compressors): 1.4'], [1.7, 'Severe (mills, single-cylinder engines): 1.7']];

// ---------- belts ----------
// section: [label, kind, mass kg/m, max tension per belt N, min pulley Ø mm, μ effective]
const SECTIONS = {
  spz: ['SPZ wedge belt', 'v', 0.074, 390, 63], spa: ['SPA wedge belt', 'v', 0.123, 590, 90], spb: ['SPB wedge belt', 'v', 0.195, 1000, 140], spc: ['SPC wedge belt', 'v', 0.37, 1780, 224],
  a: ['A classical V-belt', 'v', 0.105, 450, 75], b: ['B classical V-belt', 'v', 0.17, 700, 125], c: ['C classical V-belt', 'v', 0.30, 1200, 200],
  pj: ['PJ poly-V (per 10 ribs)', 'v', 0.09, 450, 20], flat: ['Flat belt, 50 mm polyamide', 'flat', 0.25, 1500, 80],
  htd5: ['HTD 5M timing belt, 15 mm', 'timing', 0.06, 420, 25], htd8: ['HTD 8M timing belt, 30 mm', 'timing', 0.17, 1600, 56],
};
function beltCalc(s) {
  const sec = SECTIONS[s.sec] || SECTIONS.spa, kind = sec[1], d1 = s.d1, d2 = s.d2, C = s.C;
  const i = d2 / d1, a = Math.asin(Math.max(-1, Math.min(1, (d2 - d1) / (2 * C)))), th1 = Math.PI - 2 * a, th2 = Math.PI + 2 * a;
  const L = 2 * C * Math.cos(a) + Math.PI * (d1 + d2) / 2 + a * (d2 - d1); // exact open-belt length
  const v = Math.PI * d1 * s.n1 / 60000, Fe = s.P * 1000 / v, T1m = s.P * 9549 / s.n1, T2m = T1m * i * (kind === 'timing' ? 0.98 : 0.96);
  const mu = kind === 'v' ? s.mu / Math.sin(19 * Math.PI / 180) : s.mu, eq = kind === 'timing' ? 8 : Math.exp(mu * th1); // timing belts: tension set so slack ≈ Fe/7
  const Fd = Fe * s.sf, Tc = sec[2] * v ** 2, Ft = Fd * eq / (eq - 1), Fs_ = Fd / (eq - 1); // tight and slack (above centrifugal)
  const nb = Math.max(1, Math.ceil(Ft / Math.max(1, sec[3] - Tc))), per = Ft / nb + Tc;
  const T1 = Fe * eq / (eq - 1), T2 = Fe / (eq - 1), Fst = (T1 + T2) / 2; // static (running) tensions for the shaft load
  const Fshaft = Math.sqrt(T1 ** 2 + T2 ** 2 - 2 * T1 * T2 * Math.cos(th1)); // all belts together
  const teeth1 = kind === 'timing' ? Math.round(Math.PI * d1 / (s.sec === 'htd5' ? 5 : 8)) : null, mesh = teeth1 ? teeth1 * th1 / (2 * Math.PI) : null;
  return { kind, sec, i, th1, th2, L, v, Fe, T1m, T2m, mu, eq, Ft, Fs: Fs_, Tc, nb, per, T1, T2, Fst, Fshaft, n2: s.n1 / i, teeth1, mesh, tooSmall: d1 < sec[4] };
}
const BPRE = {
  fan: { name: 'Fan drive', sec: 'spa', d1: 125, d2: 250, C: 450, P: 5.5, n1: 1450, mu: 0.25, sf: 1 },
  comp: { name: 'Compressor drive', sec: 'spb', d1: 160, d2: 560, C: 700, P: 15, n1: 1460, mu: 0.25, sf: 1.4 },
  tool: { name: 'Machine-tool spindle', sec: 'pj', d1: 90, d2: 90, C: 300, P: 2.2, n1: 2900, mu: 0.25, sf: 1.2 },
  conv: { name: 'Conveyor head drive', sec: 'spz', d1: 100, d2: 315, C: 500, P: 3, n1: 1450, mu: 0.25, sf: 1.2 },
  axis: { name: 'Linear axis or 3D printer', sec: 'htd5', d1: 30, d2: 30, C: 600, P: 0.1, n1: 600, mu: 0.25, sf: 1.2 },
  flat: { name: 'Flat belt line shaft', sec: 'flat', d1: 200, d2: 400, C: 1500, P: 7.5, n1: 960, mu: 0.4, sf: 1.2 },
};
function beltCard() {
  const st = state('mech.belt', Object.assign({ preset: 'fan' }, BPRE.fan));
  const I = { sec: sel(st.sec, Object.entries(SECTIONS).map(([k, v]) => [k, v[0]])), d1: num(st.d1, { min: 5 }), d2: num(st.d2, { min: 5 }), C: num(st.C, { min: 10 }), P: num(st.P, { min: 0.0001 }), n1: num(st.n1, { min: 0.1 }), mu: num(st.mu, { min: 0.05, max: 1 }), sf: sel(st.sf, SF) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    st.sf = +st.sf; const c = beltCalc(st);
    ctl.replaceChildren(controls(field('Belt', I.sec), field('Driver pulley Ø d1 (mm)', I.d1, 'pitch diameter'), field('Driven pulley Ø d2 (mm)', I.d2), field('Centre distance (mm)', I.C), field('Power (kW)', I.P), field('Driver speed (rpm)', I.n1),
      c.kind === 'timing' ? null : field('Friction μ', I.mu, 'rubber on iron 0.25–0.35'), field('Service factor', I.sf)));
    U.linkPut('belt', { label: `${c.sec[0]}, ${fmt(st.P, 2)} kW`, F: c.Fshaft, Tdrv: c.T1m, Tdvn: c.T2m, n1: st.n1, n2: c.n2 });
    out.replaceChildren(tiles(tile('Ratio', fmt(c.i, 3), ': 1', `${fmt(c.n2, 0)} rpm out`), tile('Belt length', fmt(c.L, 0), 'mm', c.teeth1 ? `${fmt(c.L / (st.sec === 'htd5' ? 5 : 8), 1)} teeth: pick the nearest` : 'pitch length: pick the nearest standard'), tile('Wrap on small pulley', fmt(c.th1 * 180 / Math.PI, 0), '°', 'aim ≥ 120°'),
      tile('Belt speed', fmt(c.v, 1), 'm/s', c.kind === 'v' ? 'V-belts 5–30 m/s' : ''), tile('Effective pull', fmt(c.Fe, 0), 'N', 'P ÷ v = tight − slack'), tile(c.kind === 'timing' ? 'Belts' : 'Belts needed', String(c.nb), '', `${fmt(c.per, 0)} N tight side each`),
      tile('Tight / slack tension', `${fmt(c.T1, 0)} / ${fmt(c.T2, 0)}`, 'N', c.kind === 'timing' ? 'set by installation tension' : `ratio e^μθ = ${fmt(c.eq, 2)}`), tile('Load on each shaft', fmt(c.Fshaft, 0), 'N', 'to Shafts & bearings'),
      tile('Torque in / out', `${fmt(c.T1m, 1)} / ${fmt(c.T2m, 1)}`, 'N·m')),
      c.tooSmall ? verdict(`Driver pulley ${fmt(st.d1, 0)} mm is under the ${c.sec[4]} mm minimum for this belt: it bends the belt too hard and shortens its life.`, 'bad') : null,
      c.th1 < 120 * Math.PI / 180 ? verdict(`Wrap only ${fmt(c.th1 * 180 / Math.PI, 0)}°: the belt slips. Increase the centre distance or add an idler on the slack side.`, 'warn') : null,
      c.kind === 'v' && c.v > 30 ? verdict(`Belt speed ${fmt(c.v, 0)} m/s: centrifugal force lifts the belt; use smaller pulleys or a different drive.`, 'warn') : null,
      c.kind === 'timing' && c.mesh < 6 ? verdict(`Only ${fmt(c.mesh, 1)} teeth in mesh on the small pulley: aim for 6 or more, or the teeth jump.`, 'warn') : null,
      st.C < 0.7 * (st.d1 + st.d2) || st.C > 2 * (st.d1 + st.d2) ? note('Centre distance is usually between 0.7 and 2 × (d1 + d2): shorter cuts the wrap, longer lets the belt flap.') : null);
    fig.replaceChildren(driveSvg(st.d1, st.d2, st.C, c.th1, { T1: c.T1, T2: c.T2, F: c.Fshaft, n1: st.n1, n2: c.n2, belt: true, title: `${c.sec[0]}${c.nb > 1 ? ` × ${c.nb}` : ''}` }));
  }
  bind('mech.belt', st, I, render); render();
  return card('Belt drive', 'length, wrap, tensions and shaft load', presetRow('mech.belt', st, I, BPRE, render, 'Drive (sets pulleys, power and speed)'), ctl, fig, out,
    note('Tight ÷ slack tension = e^(μθ) (capstan equation); for V-belts μ is raised to μ ÷ sin(19°) by the wedge. Effective pull Fe = P ÷ v. Belts needed from the allowed tight-side tension less the centrifugal part m·v². Shaft load = √(T1² + T2² − 2·T1·T2·cos θ). Ratings are typical: size real drives from the belt maker\'s tables, which also correct for length and wrap.'));
}

// ---------- chains ----------
// ISO 606 B series: pitch mm, min tensile strength single strand kN, mass kg/m
const CHAINS = { '06B': [9.525, 8.9, 0.41], '08B': [12.7, 17.8, 0.69], '10B': [15.875, 22.2, 0.93], '12B': [19.05, 28.9, 1.15], '16B': [25.4, 60, 2.71], '20B': [31.75, 95, 3.70], '24B': [38.1, 160, 7.1] };
function chainCalc(s) {
  const [p, Fb1, m1] = CHAINS[s.ch] || CHAINS['08B'], n = s.strands, z1 = Math.round(s.z1), z2 = Math.round(s.z2), i = z2 / z1;
  const d1 = p / Math.sin(Math.PI / z1), d2 = p / Math.sin(Math.PI / z2), v = z1 * p * s.n1 / 60000, F = s.P * 1000 / v, Fc = m1 * n * v ** 2;
  const Fb = Fb1 * n * (n === 1 ? 1 : n === 2 ? 1.7 : 2.5) * 1000, sfB = Fb / (F * s.sf + Fc);
  const Cp = s.C / p, Lraw = 2 * Cp + (z1 + z2) / 2 + ((z2 - z1) / (2 * Math.PI)) ** 2 / Cp, links = 2 * Math.ceil(Lraw / 2);
  const ripple = (1 - Math.cos(Math.PI / z1)) * 100, wrap = Math.PI - 2 * Math.asin(Math.min(1, (d2 - d1) / (2 * s.C)));
  const lub = v < 2 ? 'manual or drip (grease is poor)' : v < 7 ? 'drip or oil bath' : v < 12 ? 'oil bath or disc' : 'pressure (spray) lubrication';
  return { p, z1, z2, i, d1, d2, v, F, Fc, Fb, sfB, Lraw, links, ripple, wrap, lub, T1: s.P * 9549 / s.n1, n2: s.n1 / i, len: links * p, hunt: links % 2 === 0 };
}
const KPRE = {
  conv: { name: 'Conveyor drive', ch: '16B', strands: 1, z1: 17, z2: 51, n1: 120, P: 4, C: 800, sf: 1.2 },
  agri: { name: 'Farm machine', ch: '12B', strands: 1, z1: 15, z2: 45, n1: 300, P: 5.5, C: 600, sf: 1.4 },
  moto: { name: 'Motorcycle final drive', ch: '10B', strands: 1, z1: 15, z2: 42, n1: 3000, P: 25, C: 560, sf: 1.4 },
  lift: { name: 'Hoist, duplex chain', ch: '16B', strands: 2, z1: 19, z2: 57, n1: 60, P: 7.5, C: 700, sf: 1.4 },
  small: { name: 'Small robot drive', ch: '06B', strands: 1, z1: 13, z2: 26, n1: 200, P: 0.2, C: 200, sf: 1.2 },
};
function chainCard() {
  const st = state('mech.chain', Object.assign({ preset: 'conv' }, KPRE.conv));
  const I = { ch: sel(st.ch, Object.entries(CHAINS).map(([k, v]) => [k, `${k} (${v[0]} mm pitch)`])), strands: sel(st.strands, [[1, 'Simplex (1 strand)'], [2, 'Duplex (2)'], [3, 'Triplex (3)']]), z1: num(st.z1, { min: 8, step: 1 }), z2: num(st.z2, { min: 8, step: 1 }),
    n1: num(st.n1, { min: 0.1 }), P: num(st.P, { min: 0.0001 }), C: num(st.C, { min: 20 }), sf: sel(st.sf, SF) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    st.strands = +st.strands; st.sf = +st.sf; const c = chainCalc(st);
    ctl.replaceChildren(controls(field('Chain (ISO 606 B)', I.ch), field('Strands', I.strands), field('Driver teeth z1', I.z1), field('Driven teeth z2', I.z2), field('Driver speed (rpm)', I.n1), field('Power (kW)', I.P), field('Centre distance (mm)', I.C, '30–50 pitches is best'), field('Service factor', I.sf)));
    U.linkPut('chain', { label: `${st.ch}${st.strands > 1 ? ` ×${st.strands}` : ''}, ${fmt(st.P, 2)} kW`, F: c.F + c.Fc, Tdrv: c.T1, Tdvn: c.T1 * c.i * 0.97, n1: st.n1, n2: c.n2 });
    out.replaceChildren(tiles(tile('Ratio', fmt(c.i, 3), ': 1', `${fmt(c.n2, c.n2 < 10 ? 2 : 0)} rpm out`), tile('Sprocket PCD', `${fmt(c.d1, 1)} / ${fmt(c.d2, 1)}`, 'mm', 'p ÷ sin(180°/z)'), tile('Chain speed', fmt(c.v, 2), 'm/s'),
      tile('Chain pull', fmt(c.F, 0), 'N', `+ ${fmt(c.Fc, 0)} N centrifugal`), tile('Safety on breaking load', fmt(c.sfB, 1), '', `breaks at ${fmt(c.Fb / 1000, 1)} kN; aim ≥ 8`), tile('Chain length', String(c.links), 'links', `${fmt(c.len, 0)} mm; even number avoids a cranked link`),
      tile('Speed ripple', fmt(c.ripple, 2), '%', 'polygon effect on the small sprocket'), tile('Lubrication', c.lub, '')),
      c.sfB < 5 ? verdict(`Safety ${fmt(c.sfB, 1)} on the breaking load is low: the chain wears and stretches fast. Larger pitch or more strands.`, 'bad') : c.sfB < 8 ? verdict(`Safety ${fmt(c.sfB, 1)}: acceptable for slow drives, but check the maker's power rating for wear life.`, 'warn') : verdict(`Safety ${fmt(c.sfB, 1)} on the breaking load.`, 'good'),
      c.z1 < 17 ? verdict(`Driver has ${c.z1} teeth: under 17 the chain runs rough (${fmt(c.ripple, 1)}% speed ripple) and wears fast; use 19+ above about 3 m/s.`, 'warn') : null,
      c.i > 7 ? note('Ratios over about 7:1 in one stage give poor wrap on the small sprocket: use two stages.') : null,
      st.C / c.p < 25 || st.C / c.p > 80 ? note(`Centre distance is ${fmt(st.C / c.p, 0)} pitches: 30–50 pitches is best; over 80 needs a guide or tensioner.`) : null);
    fig.replaceChildren(driveSvg(c.d1, c.d2, st.C, c.wrap, { F: c.F + c.Fc, n1: st.n1, n2: c.n2, chain: c.p, title: `${st.ch}${st.strands > 1 ? ` × ${st.strands} strands` : ''}, ${c.links} links`, z1: c.z1, z2: c.z2 }));
  }
  bind('mech.chain', st, I, render); render();
  return card('Roller chain drive', 'sprockets, pull, safety and length', presetRow('mech.chain', st, I, KPRE, render, 'Drive (sets chain, sprockets, power and speed)'), ctl, fig, out,
    note('Chain pull F = P ÷ v, with v = z1·p·n1 ÷ 60000. Length in links L = 2C/p + (z1 + z2)/2 + ((z2 − z1)/2π)²·p/C, rounded up to an even number. Breaking loads are ISO 606 minimums; duplex ≈ 1.7× and triplex ≈ 2.5× simplex. Wear life, not breaking, limits most drives: use the maker\'s power rating chart (ISO 10823).'));
}

// ---------- drawing: two pulleys or sprockets with the belt or chain ----------
function driveSvg(d1, d2, C, th1, o) {
  const k = [title(16, 18, o.title)], sc = Math.min(150 / Math.max(d1, d2), 380 / (C + (d1 + d2) / 2)), r1 = d1 / 2 * sc, r2 = d2 / 2 * sc, cy = 128;
  const cx1 = 70 + r1, cx2 = cx1 + C * sc, a = Math.asin(Math.max(-1, Math.min(1, (r2 - r1) / (C * sc)))), ny = Math.cos(a), nx = Math.sin(a);
  // tangent points: top (slack when the driver turns clockwise… here tight on the bottom, pulling the driven pulley)
  const tTop = [[cx1 - r1 * nx, cy - r1 * ny], [cx2 - r2 * nx, cy - r2 * ny]], tBot = [[cx1 - r1 * nx, cy + r1 * ny], [cx2 - r2 * nx, cy + r2 * ny]];
  // belt surface speed in drawing units per second (slowed to watch); each pulley turns at v ÷ r, so the smaller one is quicker
  const MO = window.CMS.mo, vb = 28;
  const wheel = (cx, r, z) => {
    const g = [sv('circle', { cx, cy, r, fill: PUL, stroke: STEEL, 'stroke-width': 1.2 })];
    // spokes or lightening holes show the turning
    if (r > 16) for (let j = 0; j < 3; j++) { const t = 2 * Math.PI * j / 3 + 0.5; g.push(sv('circle', { cx: cx + r * 0.55 * Math.cos(t), cy: cy + r * 0.55 * Math.sin(t), r: Math.max(2.5, r * 0.17), fill: '#2a3140', stroke: STEEL, 'stroke-width': 0.6 })); }
    else g.push(ln(cx, cy, cx + r * 0.8, cy, { c: STEEL, w: 1.6 }));
    g.push(sv('circle', { cx, cy, r: Math.max(3, r * 0.18), fill: '#2a3140', stroke: STEEL }));
    if (z) for (let j = 0; j < z; j++) { const t = 2 * Math.PI * j / z; g.push(sv('circle', { cx: cx + r * Math.cos(t), cy: cy + r * Math.sin(t), r: Math.max(1.2, Math.min(3, Math.PI * r / z * 0.35)), fill: '#2a3140' })); }
    return MO.spin(sv('g', {}, ...g), cx, cy, 2 * Math.PI * r / vb, 1);
  };
  k.push(wheel(cx1, r1, o.z1), wheel(cx2, r2, o.z2));
  const bw = o.chain ? 4 : 6, col = o.chain ? '#8a96a8' : BELT;
  // belt path: top straight, around the driven pulley on the right, bottom straight, around the driver on the left
  const path = `M${tTop[0][0]} ${tTop[0][1]} L${tTop[1][0]} ${tTop[1][1]} A${r2} ${r2} 0 ${th1 < Math.PI ? 1 : 0} 1 ${tBot[1][0]} ${tBot[1][1]} L${tBot[0][0]} ${tBot[0][1]} A${r1} ${r1} 0 ${th1 < Math.PI ? 0 : 1} 1 ${tTop[0][0]} ${tTop[0][1]} Z`;
  k.push(sv('path', { d: path, fill: 'none', stroke: col, 'stroke-width': bw + 2, 'stroke-linejoin': 'round' }), sv('path', { d: path, fill: 'none', stroke: o.chain ? '#c9d3df' : '#5c6370', 'stroke-width': o.chain ? 1.2 : 1, 'stroke-dasharray': o.chain ? `${Math.max(2, o.chain * sc * 0.5)} ${Math.max(2, o.chain * sc * 0.5)}` : '6 6' }));
  { const per = o.chain ? 2 * Math.max(2, o.chain * sc * 0.5) : 12; MO.anim(k[k.length - 1], 'stroke-dashoffset', [0, -per], (per / vb).toFixed(3)); }
  // rotation and labels
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], mB = mid(...tBot), mT = mid(...tTop);
  if (o.T1 != null) {
    k.push(...arrow(mB[0] + 30, mB[1] + 4, mB[0] - 30, mB[1] + 4, RED, 2), T(mB[0], mB[1] + 22, `tight T1 ${fmt(o.T1, 0)} N`, { c: RED, s: 10.5, w: 600, h: 1 }));
    k.push(T(mT[0], mT[1] - 10, `slack T2 ${fmt(o.T2, 0)} N`, { c: BLUE, s: 10.5, h: 1 }));
  } else k.push(T(mB[0], mB[1] + 22, `tight side ${fmt(o.F, 0)} N`, { c: RED, s: 10.5, w: 600, h: 1 }), ...arrow(mB[0] + 30, mB[1] + 4, mB[0] - 30, mB[1] + 4, RED, 2));
  const rot = (cx, r) => { const R = Math.max(r * 0.55, 9), p = t => [cx + R * Math.cos(t), cy + R * Math.sin(t)], [x0, y0] = p(-2.4), [x1, y1] = p(-0.9); return [sv('path', { d: `M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}`, fill: 'none', stroke: INK, 'stroke-width': 1.4 }), head(...p(-1.05), x1, y1, INK, 6)]; };
  k.push(rot(cx1, r1), rot(cx2, r2));
  k.push(T(cx1, cy + r1 + 34, `driver ${fmt(o.n1, 0)} rpm`, { s: 10.5, c: INK, h: 1 }), T(cx2, cy + r2 + 34 > 250 ? 250 : cy + r2 + 34, `driven ${fmt(o.n2, o.n2 < 10 ? 2 : 0)} rpm`, { s: 10.5, c: INK, h: 1 }));
  k.push(T(cx1, cy - r1 - 14 < 34 ? 34 : cy - r1 - 14, `wrap ${fmt(th1 * 180 / Math.PI, 0)}°`, { s: 10, h: 1 }));
  // shaft load on the driven shaft (toward the driver)
  k.push(...arrow(cx2 + r2 + 44, cy, cx2 + r2 + 10, cy, AMBER, 2), T(cx2 + r2 + 48, cy - 8, `shaft load`, { a: 'start', s: 10, c: AMBER, h: 1 }), T(cx2 + r2 + 48, cy + 6, `${fmt(o.F, 0)} N`, { a: 'start', s: 10.5, c: INK, w: 600, h: 1 }));
  k.push(ii(mT[0] + `slack T2 ${fmt(o.T2, 0)} N`.length * 3.2 + 12, mT[1] - 14, o.chain ? 'bcchain' : 'bcslack'), ii(mB[0] - 4, mB[1] + 42, 'bctight'), ii(cx1 - r1 - 14, cy - 10, 'bcwrap'), ii(cx2 + r2 + 22, cy + 22, 'bcshaft'));
  return mk(600, 262, 'Belt or chain drive', k);
}

function refCard() {
  return card('Belt and chain reference', 'choosing a drive and keeping it running',
    h4('Choosing a drive'),
    table(['Drive', 'Ratio per stage', 'Efficiency', 'Speed', 'Notes'], [['V or wedge belt', 'up to 7 (10)', '93–97%', '5–30 m/s', 'cheap, quiet, slips on overload, needs re-tensioning'], ['Poly-V (ribbed)', 'up to 40', '95–97%', 'to 60 m/s', 'small pulleys, serpentine drives'],
      ['Flat belt', 'up to 5', '96–98%', 'to 100 m/s', 'very high speed; crowned pulleys keep it on'], ['Timing (toothed) belt', 'up to 10', '97–99%', 'to 60 m/s', 'no slip: positioning, camshafts; no lubrication'], ['Roller chain', 'up to 7', '97–98%', 'to 15 m/s', 'high torque at low speed, tolerant of dirt and heat; needs oil'], ['Gears', 'up to 6 per stage', '98–99%', 'any', 'compact, exact, short centres (see Gears)']]),
    h4('Installation'),
    list(['Align pulleys or sprockets within about 0.5° (belts) or 1 mm per metre (chains); misalignment is the commonest cause of wear.', 'Tension V-belts by deflection: about 16 mm per metre of span at the specified force; re-tension after 24 hours of running.',
      'Chains: sag of 2–3% of the centre distance on the slack side; slack side at the bottom on horizontal drives.', 'Replace a chain at 1–2% elongation (3% maximum) and sprockets with hooked teeth at the same time. Replace V-belts as matched sets.']),
    h4('Standard sections'),
    table(['Belt', 'Top width (mm)', 'Smallest pulley (mm)', 'Typical max power per belt'], [['SPZ', '9.7', '63', '≈ 6 kW'], ['SPA', '12.7', '90', '≈ 12 kW'], ['SPB', '16.3', '140', '≈ 25 kW'], ['SPC', '22', '224', '≈ 50 kW'], ['HTD 5M / 8M / 14M', 'pitch 5 / 8 / 14 mm', '14–28 teeth', 'by width']]),
    note('Typical values from ISO 4184 (V-belts), ISO 13050 (HTD timing belts), ISO 606 and ISO 10823 (roller chains) and makers\' catalogues. Use the maker\'s rating tables for the final selection.'));
}

$('#view-belts')?.replaceChildren(grid(col(beltCard(), refCard()), col(chainCard())));
window.CMS.belts = { beltCalc, chainCalc, SECTIONS, CHAINS };
})();
