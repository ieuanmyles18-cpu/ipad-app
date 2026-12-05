// Reference tabs (one per section): look-up tables, formula book, quick conversions, galvanic checker,
// code decoders, drawing practice, ply notation, process diagrams and fault-finding guides.
(() => {
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui;
const $ = s => document.querySelector(s);
const INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';
const VIEW = { composite: 'refc', mechanical: 'refm', electrical: 'refe', aero: 'refa', systems: 'refs', energy: 'refn', radiation: 'refr', heat: 'reft' };
const norm = s => String(s).toLowerCase();

// ---------- generic pieces ----------
function dataTable(t, q = '') {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const rows = t.rows.filter(r => !words.length || words.every(w => norm(r.join(' ')).includes(w)));
  return el('div', { class: 'table-wrap' }, el('table', { class: 'data ref-table' },
    el('thead', {}, el('tr', {}, t.cols.map(c => el('th', { text: c })))),
    el('tbody', {}, rows.length ? rows.map(r => el('tr', {}, r.map((c, i) => el(i ? 'td' : 'th', { text: c, class: i ? (/^[\d.±−–\- ]+$/.test(c) ? 'num' : '') : '' })))) : [el('tr', {}, el('td', { colspan: t.cols.length, class: 'cond', text: 'No matching rows' }))])));
}
// a card holding one or more tables, with chips to switch and a filter box for long tables
function tableGroup(title, hint, tables, key, extra = []) {
  const st = U.state('ref.' + key, { i: 0, q: '' });
  if (!tables[st.i]) st.i = 0;
  const body = el('div'), q = el('input', { type: 'search', class: 'ref-q', placeholder: 'Filter rows', value: st.q, 'aria-label': 'Filter rows' });
  const draw = () => {
    const t = tables[st.i]; store.set('ref.' + key, st);
    body.replaceChildren(tables.length > 1 ? el('h3', { class: 'ref-sub', text: t.title }) : null, el('p', { class: 'meta', text: t.hint }), dataTable(t, st.q),
      t.note ? U.note(t.note) : null);
  };
  q.addEventListener('input', () => { st.q = q.value; draw(); });
  const chips = tables.length > 1 ? U.chips(st, 'i', tables.map((t, i) => [i, t.short || t.title]), () => { draw(); }) : null;
  draw();
  return U.card(title, hint, chips, el('div', { class: 'ref-tools' }, q), body, ...extra);
}
const tile = (k, v, u, d) => el('div', { class: 'tile' }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, u ? el('small', { text: u }) : null), d ? el('div', { class: 'd', text: d }) : null);
const field = window.CMS.ui.field; // shared: redraws never move the box being typed in

// ---------- formula book ----------
function formulaCard(sec, F) {
  const st = U.state('ref.f.' + sec, { scope: 'sec', q: '', cat: '' });
  const q = el('input', { type: 'search', class: 'ref-q', placeholder: 'Search formulas, e.g. hoop, deflection, reactance', value: st.q }), cat = el('select', { 'aria-label': 'Topic' }), list = el('div', { class: 'fx-list' }), count = el('span', { class: 'hint' });
  const pool = () => F.filter(f => st.scope === 'all' || f.sec === sec);
  const fill = () => { const c = [...new Set(pool().map(f => f.cat))]; if (!c.includes(st.cat)) st.cat = ''; cat.replaceChildren(el('option', { value: '', text: 'All topics' }), ...c.map(x => el('option', { value: x, text: x, selected: x === st.cat }))); };
  function draw() {
    store.set('ref.f.' + sec, st);
    const w = norm(st.q).split(/\s+/).filter(Boolean), hits = pool().filter(f => (!st.cat || f.cat === st.cat) && w.every(x => norm(`${f.name} ${f.f} ${f.v} ${f.n} ${f.cat}`).includes(x)));
    count.textContent = `${hits.length} formulas`;
    let last = '';
    list.replaceChildren(...hits.flatMap(f => {
      const head = f.cat !== last ? el('div', { class: 'gl-letter', text: (st.scope === 'all' ? f.sec[0].toUpperCase() + f.sec.slice(1) + ' · ' : '') + f.cat }) : null; last = f.cat;
      return [head, el('div', { class: 'fx-row' },
        el('div', { class: 'fx-name', text: f.name }),
        el('div', { class: 'fx-f' }, el('code', { text: f.f }), el('button', { class: 'icon-btn fx-copy', type: 'button', title: 'Copy formula', text: 'Copy', onclick: e => { navigator.clipboard?.writeText(`${f.name}: ${f.f}`); e.currentTarget.textContent = 'Copied'; } })),
        f.v ? el('div', { class: 'fx-v', text: f.v }) : null, f.n ? el('div', { class: 'fx-n', text: f.n }) : null)];
    }).filter(Boolean));
  }
  q.addEventListener('input', () => { st.q = q.value; draw(); });
  cat.addEventListener('change', () => { st.cat = cat.value; draw(); });
  fill(); draw();
  return el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Formula book' }), count),
    el('div', { class: 'gl-controls' }, q, cat), U.chips(st, 'scope', [['sec', 'This section'], ['all', 'All sections']], () => { fill(); draw(); }), list,
    U.note('Standard textbook relations in consistent units (N, mm, MPa unless stated). Check the assumptions before use.'));
}

// ---------- quick conversions (Units tab) ----------
const QUICK = [['1 in', '25.4 mm'], ['1 ft', '0.3048 m'], ['1 mil (thou)', '25.4 µm'], ['1 lb', '0.4536 kg'], ['1 oz', '28.35 g'], ['1 lbf', '4.448 N'], ['1 kgf', '9.807 N'],
  ['1 psi', '6.895 kPa = 0.06895 bar'], ['1 bar', '14.50 psi = 100 kPa'], ['1 MPa', '1 N/mm² = 145.0 psi'], ['1 ksi', '6.895 MPa'], ['1 lbf·ft', '1.356 N·m'], ['1 lbf·in', '0.1130 N·m'],
  ['°F', '°C × 9/5 + 32'], ['°C', '(°F − 32) × 5/9'], ['1 hp', '745.7 W'], ['1 kW', '1.341 hp'], ['1 BTU', '1055 J'], ['1 US gal', '3.785 L'], ['1 UK gal', '4.546 L'],
  ['1 inHg', '33.86 mbar'], ['1 Torr', '1.333 mbar'], ['1 g/cm³', '62.43 lb/ft³'], ['1 oz/yd²', '33.91 g/m²'], ['1 W/m·K', '0.5778 BTU/h·ft·°F']];
function quickCard() {
  return U.card('Quick conversions', 'the ones used most', el('div', { class: 'quick' }, QUICK.map(([a, b]) => el('div', { class: 'qc' }, el('b', { text: a }), el('span', { text: '= ' + b })))));
}

// ---------- galvanic compatibility ----------
function galvanicCard(G, def, key) {
  const st = U.state(key, def), a = U.sel(st.a, G.map((g, i) => [i, g[0]])), b = U.sel(st.b, G.map((g, i) => [i, g[0]])), env = U.sel(st.env, [['0.15', 'Harsh: marine, outdoor, humid'], ['0.25', 'Normal: indoor, uncontrolled'], ['0.5', 'Controlled: dry, indoor']]);
  const out = el('div'), box = el('div', { class: 'chart-wrap' });
  function draw() {
    const A = G[st.a], B = G[st.b], d = Math.abs(A[1] - B[1]), lim = +st.env, anode = A[1] > B[1] ? A : B, cath = anode === A ? B : A;
    out.replaceChildren(U.tiles(tile('Potential difference', fmt(d, 2), 'V', 'anodic index'), tile('Corrodes (anode)', anode[0].split(/[,(]/)[0].trim(), '', d === 0 ? 'same metal' : 'the more active metal'), tile('Limit for environment', fmt(lim, 2), 'V')),
      d <= lim ? U.verdict(`${fmt(d, 2)} V ≤ ${fmt(lim, 2)} V: acceptable for this environment.`, 'good') : U.verdict(`${fmt(d, 2)} V > ${fmt(lim, 2)} V: ${anode[0]} will corrode against ${cath[0]}. Isolate them (glass ply, sealant, barrier coat, nylon washers) or change one material.`, 'bad'));
    const H = 18 * G.length + 30, s = sv('svg', { viewBox: `0 0 600 ${H}`, role: 'img', 'aria-label': 'Galvanic series' }), k = [];
    k.push(sv('text', { x: 8, y: 14, fill: DIM, 'font-size': 11, text: 'noble (cathodic) ↑' }), sv('text', { x: 8, y: H - 4, fill: DIM, 'font-size': 11, text: 'active (anodic) ↓' }));
    G.forEach((g, i) => { const y = 26 + i * 18, on = i === +st.a || i === +st.b;
      k.push(sv('rect', { x: 250, y: y - 10, width: Math.max(2, g[1] / 1.8 * 300), height: 12, rx: 2, fill: on ? 'var(--series-2)' : '#3a3f47' }),
        sv('text', { x: 244, y, 'text-anchor': 'end', fill: on ? INK : DIM, 'font-size': 11, 'font-weight': on ? 700 : null, text: g[0] }),
        sv('text', { x: 256 + Math.max(2, g[1] / 1.8 * 300), y, fill: DIM, 'font-size': 10, text: fmt(g[1], 2) + ' V' })); });
    s.append(...k); box.replaceChildren(s);
  }
  U.bind(key, st, { a, b, env }, draw); draw();
  return U.card('Galvanic compatibility', 'dissimilar metals and carbon fibre', U.controls(field('Material A', a), field('Material B', b), field('Environment', env)), out, box,
    U.note('Anodic index in volts (MIL-STD-889 style grouping). Carbon fibre acts like a noble metal: in contact with aluminium or steel it drives corrosion of the metal, so add a glass ply or barrier. A small anode against a large cathode is worst. Approximate values for seawater-type electrolytes.'));
}

// ---------- ISO 2768 lookup ----------
function iso2768Card(T) {
  const st = U.state('ref.2768', { d: 50, cls: 'm' }), d = U.num(st.d, { min: 0.5 }), cls = U.sel(st.cls, [['f', 'f fine'], ['m', 'm medium'], ['c', 'c coarse'], ['v', 'v very coarse']]), out = el('div');
  const lin = T.find(t => t.id === 'iso2768'), ang = T.find(t => t.id === 'iso2768-ang');
  const lim = [3, 6, 30, 120, 400, 1000, 2000, 4000], ci = { f: 1, m: 2, c: 3, v: 4 };
  function draw() {
    const i = lim.findIndex(x => +st.d <= x), r = i >= 0 ? lin.rows[i] : null, tol = r ? r[ci[st.cls]] : '–';
    out.replaceChildren(U.tiles(tile('Size range', r ? r[0] : '> 4000', 'mm'), tile(`ISO 2768-${st.cls}`, tol, tol === '–' ? '' : 'mm', tol === '–' ? 'not defined: give a tolerance' : ''), tile('Limits', tol === '–' ? '–' : `${fmt(+st.d - parseFloat(tol.slice(1)), 2)} – ${fmt(+st.d + parseFloat(tol.slice(1)), 2)}`, 'mm')));
  }
  U.bind('ref.2768', st, { d, cls }, draw); draw();
  return tableGroup('General tolerances', 'ISO 2768-1', [Object.assign({}, lin, { short: 'Linear' }), Object.assign({}, ang, { short: 'Angles' })], '2768', [U.controls(field('Dimension (mm)', d), field('Class', cls)), out]);
}

// ---------- code decoders ----------
const E96 = Array.from({ length: 96 }, (_, i) => Math.round(10 ** (i / 96) * 100));
const EIAM = { Z: 0.001, Y: 0.01, R: 0.01, X: 0.1, S: 0.1, A: 1, B: 10, H: 10, C: 100, D: 1e3, E: 1e4, F: 1e5 };
function eng(v, u) { const p = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]; for (const [f, s] of p) if (Math.abs(v) >= f * 0.9999) return `${+(v / f).toPrecision(4)} ${s}${u}`; return `${v} ${u}`; }
function decode(code, kind) {
  const c = code.trim().toUpperCase().replace(/\s+/g, '');
  if (!c) return null;
  const unit = kind === 'cap' ? 'F' : 'Ω', base = kind === 'cap' ? 1e-12 : 1;
  let m;
  if ((m = /^(\d*)([RPNUMK])(\d*)$/.exec(c)) && (m[1] || m[3])) { // 4R7, 4N7, R47, 2K2
    const mult = kind === 'cap' ? { P: 1e-12, N: 1e-9, U: 1e-6, M: 1e-3, R: 1 }[m[2]] : { R: 1, K: 1e3, M: 1e6 }[m[2]];
    if (mult != null) return { v: parseFloat(`${m[1] || 0}.${m[3] || 0}`) * mult, how: `letter ${m[2]} marks the decimal point` };
  }
  if (kind === 'res' && (m = /^(\d\d)([ZYRXSABHCDEF])$/.exec(c)) && +m[1] >= 1 && +m[1] <= 96) return { v: E96[+m[1] - 1] * EIAM[m[2]], how: `EIA-96: code ${m[1]} = ${E96[+m[1] - 1]}, ${m[2]} = × ${EIAM[m[2]]}` };
  if ((m = /^(\d{2,3})(\d)$/.exec(c))) return { v: +m[1] * 10 ** +m[2] * base, how: `${m[1]} × 10^${m[2]}${kind === 'cap' ? ' pF' : ' Ω'}` };
  if (/^\d{1,2}$/.test(c)) return { v: +c * base, how: kind === 'cap' ? 'value in pF' : 'value in Ω' };
  return { err: true };
}
function decoderCard() {
  const st = U.state('ref.dec', { kind: 'cap', code: '104' }), code = el('input', { type: 'text', value: st.code, autocomplete: 'off', spellcheck: 'false', style: 'text-transform:uppercase' }), out = el('div');
  function draw() {
    store.set('ref.dec', st);
    const r = decode(st.code, st.kind);
    out.replaceChildren(!r ? U.note('Type a code, e.g. 104, 4n7, 4R7, 1002 or 01C.') : r.err ? U.verdict('Not a recognised code for this part type.', 'bad')
      : U.tiles(tile('Value', eng(r.v, st.kind === 'cap' ? 'F' : 'Ω'), ''), tile('How it reads', r.how, '')));
  }
  code.addEventListener('input', () => { st.code = code.value; draw(); });
  draw();
  return U.card('Marking decoder', 'capacitor and SMD resistor codes', U.chips(st, 'kind', [['cap', 'Capacitor'], ['res', 'Resistor']], draw), U.controls(field('Code', code)), out);
}
function bearingCard(T) {
  const st = U.state('ref.brg', { code: '6205-2RS C3' }), code = el('input', { type: 'text', value: st.code, autocomplete: 'off', spellcheck: 'false' }), out = el('div');
  const tab = T.find(t => t.id === 'bearings');
  const SUF = [[/2RS|2RSH|2RS1|LLU|DDU/, 'rubber seals both sides'], [/(?<!2)RS|LU|DU/, 'rubber seal one side'], [/ZZ|2Z/, 'metal shields both sides'], [/(?<!Z)Z(?!Z)/, 'metal shield one side'], [/C3/, 'C3: greater than normal internal clearance'], [/C4/, 'C4: much greater clearance'], [/NR/, 'snap ring groove with ring'], [/\bN\b|N$/, 'snap ring groove']];
  function draw() {
    store.set('ref.brg', st);
    const c = st.code.toUpperCase().replace(/\s+/g, ' '), m = /^(\d{3,4})/.exec(c.replace(/^\s+/, ''));
    if (!m) { out.replaceChildren(U.note('Type a bearing number, e.g. 6205-2RS C3.')); return; }
    const row = tab.rows.find(r => r[0] === m[1]), rest = c.slice(m[1].length);
    let bore = row ? +row[1] : null;
    if (!row && m[1].length === 4) { const bc = +m[1].slice(2); bore = bc === 0 ? 10 : bc === 1 ? 12 : bc === 2 ? 15 : bc === 3 ? 17 : bc * 5; }
    const suf = SUF.filter(([r]) => r.test(rest)).map(([, t]) => t);
    out.replaceChildren(U.tiles(tile('Bore', bore != null ? String(bore) : '?', 'mm', row ? '' : 'from the bore code'), tile('Outside Ø', row ? row[2] : '–', row ? 'mm' : '', row ? '' : 'not in table'), tile('Width', row ? row[3] : '–', row ? 'mm' : '')),
      suf.length ? U.note('Suffix: ' + suf.join('; ') + '.') : null);
  }
  code.addEventListener('input', () => { st.code = code.value; draw(); });
  draw();
  return [U.controls(field('Decode a bearing number', code)), out];
}
function oringCard() {
  const st = U.state('ref.or', { cs: 2.62, app: 'radial' }), cs = U.num(st.cs, { min: 0.5 }), app = U.sel(st.app, [['radial', 'Static radial (piston/rod)'], ['face', 'Static face seal'], ['dynamic', 'Dynamic (reciprocating)']]), out = el('div');
  const SQ = { radial: [0.15, 0.30], face: [0.20, 0.30], dynamic: [0.10, 0.20] };
  function draw() {
    const [lo, hi] = SQ[st.app], c = +st.cs, dHi = c * (1 - lo), dLo = c * (1 - hi), d = (dHi + dLo) / 2, area = Math.PI / 4 * c * c, w = area / (d * 0.75);
    out.replaceChildren(U.tiles(tile('Groove depth', `${fmt(dLo, 2)}–${fmt(dHi, 2)}`, 'mm', `${lo * 100}–${hi * 100}% squeeze`), tile('Groove width', fmt(w, 2), 'mm', '≈ 75% gland fill'),
      tile('Surface finish', st.app === 'dynamic' ? '0.2–0.4' : '0.8–1.6', 'µm Ra', st.app === 'dynamic' ? 'seal running face' : 'groove and seal face')),
      U.note('First estimate from squeeze and gland fill (keep fill under 85% so the ring has room to swell). Add a back-up ring above about 100 bar or with large clearances. The seal maker\'s design guide gives exact gland sizes and tolerances.'));
  }
  U.bind('ref.or', st, { cs, app }, draw); draw();
  return [U.controls(field('O-ring cross-section (mm)', cs), field('Application', app)), out];
}

// ---------- drawing practice ----------
function lineTypesSvg() {
  const L = [['Continuous thick', null, 2.4, 'visible edges and outlines'], ['Continuous thin', null, 1, 'dimension, leader, hatching, projection lines'], ['Dashed thin', '8 4', 1.2, 'hidden edges'],
    ['Chain thin (long dash–dot)', '18 4 2 4', 1, 'centre lines, pitch circles, lines of symmetry'], ['Chain thick ends, thin elsewhere', '18 4 2 4', 1, 'cutting planes (section lines)'], ['Chain thick', '18 4 2 4', 2.4, 'surfaces with special requirements (e.g. hardened area)'],
    ['Chain thin double-dash', '18 4 2 4 2 4', 1, 'phantom: adjacent parts, extreme positions'], ['Continuous thin freehand / zigzag', 'zig', 1, 'break lines']];
  const s = sv('svg', { viewBox: `0 0 600 ${L.length * 30 + 6}`, role: 'img', 'aria-label': 'Line types' }), k = [];
  L.forEach(([n, d, w, use], i) => { const y = 20 + i * 30;
    if (d === 'zig') k.push(sv('polyline', { points: `10,${y} 60,${y} 66,${y - 8} 74,${y + 8} 80,${y} 140,${y}`, fill: 'none', stroke: INK, 'stroke-width': w }));
    else if (i === 4) k.push(sv('line', { x1: 10, x2: 140, y1: y, y2: y, stroke: INK, 'stroke-width': 1, 'stroke-dasharray': d }), sv('line', { x1: 10, x2: 26, y1: y, y2: y, stroke: INK, 'stroke-width': 2.6 }), sv('line', { x1: 124, x2: 140, y1: y, y2: y, stroke: INK, 'stroke-width': 2.6 }), sv('path', { d: `M14 ${y} v-12 m-4 4 l4 -4 l4 4`, stroke: INK, fill: 'none', 'stroke-width': 1.4 }));
    else k.push(sv('line', { x1: 10, x2: 140, y1: y, y2: y, stroke: INK, 'stroke-width': w, 'stroke-dasharray': d }));
    k.push(sv('text', { x: 156, y: y - 2, fill: INK, 'font-size': 12, 'font-weight': 600, text: n }), sv('text', { x: 156, y: y + 11, fill: DIM, 'font-size': 11, text: use })); });
  s.append(...k); return s;
}
function projSvg() {
  const s = sv('svg', { viewBox: '0 0 600 90', role: 'img', 'aria-label': 'First and third angle projection symbols' });
  const sym = (x, third) => { const cone = [sv('path', { d: `M${x} 30 L${x + 50} 22 L${x + 50} 58 L${x} 50 Z`, fill: 'none', stroke: INK, 'stroke-width': 1.6 })];
    const circ = [sv('circle', { cx: 0, cy: 40, r: 18, fill: 'none', stroke: INK, 'stroke-width': 1.6 }), sv('circle', { cx: 0, cy: 40, r: 10, fill: 'none', stroke: INK, 'stroke-width': 1.6 })];
    const cx = third ? x - 30 : x + 80; // end view (seen from the small end) goes left in third angle, right in first circ.forEach(c => c.setAttribute('cx', cx));
    return [...cone, ...circ, sv('line', { x1: x - 54, x2: x + 106, y1: 40, y2: 40, stroke: DIM, 'stroke-dasharray': '10 3 2 3' })]; };
  s.append(...sym(70, false), sv('text', { x: 50, y: 84, fill: INK, 'font-size': 12, 'font-weight': 600, text: 'First angle (ISO E)' }),
    ...sym(390, true), sv('text', { x: 370, y: 84, fill: INK, 'font-size': 12, 'font-weight': 600, text: 'Third angle (ISO A, US/UK)' }));
  return s;
}
function fcfSvg() {
  const s = sv('svg', { viewBox: '0 0 600 200', role: 'img', 'aria-label': 'Feature control frame example' }), x = 150, y = 40, h = 30, ws = [36, 84, 30, 30, 30];
  const k = []; let cx = x;
  const parts = ['⌖', 'Ø0.10 Ⓜ', 'A', 'B', 'C'];
  ws.forEach((w, i) => { k.push(sv('rect', { x: cx, y, width: w, height: h, fill: 'none', stroke: INK, 'stroke-width': 1.6 }), sv('text', { x: cx + w / 2, y: y + 20, 'text-anchor': 'middle', fill: INK, 'font-size': 15, text: parts[i] })); cx += w; });
  // draw the position symbol as graphics too (font independent)
  k[1] = sv('g', {}, sv('circle', { cx: x + 18, cy: y + 15, r: 8, fill: 'none', stroke: INK, 'stroke-width': 1.5 }), sv('line', { x1: x + 6, x2: x + 30, y1: y + 15, y2: y + 15, stroke: INK, 'stroke-width': 1.5 }), sv('line', { x1: x + 18, x2: x + 18, y1: y + 3, y2: y + 27, stroke: INK, 'stroke-width': 1.5 }));
  const lab = [[x + 18, 'characteristic: position'], [x + 78, 'tolerance zone Ø0.10 at MMC'], [x + 135, 'primary datum'], [x + 165, 'secondary'], [x + 195, 'tertiary']];
  lab.forEach(([lx, t], i) => { const ly = 92 + (lab.length - 1 - i) * 22; // elbow leaders: rightmost cell on the top row, so no leader crosses another
    k.push(sv('polyline', { points: `${lx},${y + h} ${lx},${ly} ${x + 250},${ly}`, fill: 'none', stroke: DIM, 'stroke-width': 1 }), sv('circle', { cx: lx, cy: y + h, r: 2, fill: DIM }), sv('text', { x: x + 256, y: ly + 4, fill: DIM, 'font-size': 11, text: t })); });
  k.push(sv('text', { x: 20, y: 20, fill: INK, 'font-size': 12, 'font-weight': 600, text: 'Reading a feature control frame' }));
  s.append(...k); return s;
}
function drawingCard() {
  return U.card('How to read a drawing', 'lines, views, title block, tolerances',
    el('h3', { class: 'ref-sub', text: 'Line types (ISO 128)' }), el('div', { class: 'chart-wrap' }, lineTypesSvg()),
    el('h3', { class: 'ref-sub', text: 'Projection' }), el('div', { class: 'chart-wrap' }, projSvg()),
    U.note('The projection symbol in the title block tells you where views sit. Third angle: the view from the right is drawn on the right. First angle: it is drawn on the left. Check the symbol before reading any view.'),
    el('h3', { class: 'ref-sub', text: 'Views' }),
    el('ul', { class: 'ref-ul' }, [['Section view', 'the part cut along the cutting plane (A–A); cut material is hatched at 45°. Arrows show the viewing direction.'], ['Detail view', 'an enlarged circle of a small area, labelled with a letter and its scale (DETAIL B, 5:1).'],
      ['Auxiliary view', 'a view square to an inclined face, to show its true shape.'], ['Half section / broken-out section', 'part of the view cut away to show inside detail.'], ['Isometric', 'a 3D picture for orientation: not for measuring.']].map(([a, b]) => el('li', {}, el('b', { text: a + ': ' }), b))),
    el('h3', { class: 'ref-sub', text: 'Title block and notes' }),
    el('ul', { class: 'ref-ul' }, [['Part number and revision', 'the revision letter must match the parts and documents you are using.'], ['Material and finish', 'specification, temper, heat treatment and coating.'],
      ['General tolerances', 'e.g. "ISO 2768-mK" or a block such as X.X ±0.2, X.XX ±0.05: they apply to every dimension without its own tolerance.'], ['Scale', 'never scale from a print: use the dimensions.'],
      ['Projection symbol and units', 'mm unless stated; the symbol sets first or third angle.'], ['Revision table', 'each change with its letter, description, ECO/ECN number, date and approval. A triangle with the letter (Δ B) marks changed features on the drawing.'],
      ['Notes', 'numbered general notes (deburr, break sharp edges 0.2–0.5, marking) and flag notes referenced by a number in a triangle.']].map(([a, b]) => el('li', {}, el('b', { text: a + ': ' }), b))),
    el('h3', { class: 'ref-sub', text: 'GD&T' }), el('div', { class: 'chart-wrap' }, fcfSvg()),
    U.note('Read left to right: "the axis of this hole must lie within a Ø0.10 cylinder at its exact position relative to datums A, B and C; the zone grows as the hole departs from its smallest size (MMC)". Basic dimensions (boxed) locate the exact position. The glossary lists every symbol.'));
}

// ---------- ply notation (composite) ----------
const SUBS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
function splitTop(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === '/' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.filter(x => x !== ''); }
function seq(s) {
  const plies = [];
  for (const part of splitTop(s)) {
    let m;
    if ((m = /^\((.*)\)_?(\d+)?$/.exec(part))) { const inner = seq(m[1]); for (let i = 0; i < (+m[2] || 1); i++) plies.push(...inner.map(p => ({ ...p }))); continue; }
    if (!(m = /^([±∓]?)(-?\d+(?:\.\d+)?)(\*?)(?:_(\d+))?$/.exec(part))) throw new Error(`cannot read "${part}"`);
    const a = +m[2], n = +m[4] || 1, mid = !!m[3];
    for (let i = 0; i < n; i++) {
      if (m[1] === '±') plies.push({ a }, { a: -a }); else if (m[1] === '∓') plies.push({ a: -a }, { a }); else plies.push({ a, mid });
    }
  }
  return plies;
}
function parseLayup(txt) {
  let s = txt.replace(/\s|°/g, '').replace(/\+-|\+\/-/g, '±').replace(/-\+/g, '∓').replace(/[₀-₉]+/g, m => '_' + [...m].map(c => SUBS[c]).join('')).replace(/̄/g, '*');
  let m = /^\[(.*)\](?:_?(\d+))?([sS])?(?:_?(\d+))?[tT]?$/.exec(s), inner = s, rep = 1, sym = false, rep2 = 1;
  if (m) { inner = m[1]; rep = +m[2] || 1; sym = !!m[3]; rep2 = +m[4] || 1; }
  const one = seq(inner); let p = [];
  for (let i = 0; i < rep; i++) p.push(...one.map(x => ({ ...x })));
  if (sym) { const mir = p.filter((x, i) => !(i === p.length - 1 && x.mid)).reverse(); p = [...p, ...mir.map(x => ({ ...x }))]; }
  let q = []; for (let i = 0; i < rep2; i++) q.push(...p); return q.map(x => x.a);
}
function plyNotationCard() {
  const st = U.state('ref.ply', { s: '[0/±45/90]2s' }), inp = el('input', { type: 'text', value: st.s, autocomplete: 'off', spellcheck: 'false' }), out = el('div'), box = el('div', { class: 'chart-wrap' });
  function draw() {
    store.set('ref.ply', st);
    let a; try { a = parseLayup(st.s); } catch (e) { out.replaceChildren(U.verdict(e.message + '. Use e.g. [0/±45/90]2s, [(0/90)3]s, [0/45/90*]s for a mid-plane ply.', 'bad')); box.replaceChildren(); return; }
    const n = a.length, cnt = {}, w = x => ((x % 180) + 180) % 180;
    a.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
    const off = Object.keys(cnt).map(Number).filter(x => w(x) !== 0 && w(x) !== 90), bal = off.every(x => (cnt[x] || 0) === (cnt[-x] || 0) || (cnt[x] || 0) === (cnt[180 - x] || 0));
    const sym = a.every((x, i) => x === a[n - 1 - i]), pct = t => fmt(100 * a.filter(x => w(x) === t).length / n, 0);
    out.replaceChildren(el('p', { class: 'ply-seq' }, el('b', { text: `${n} plies: ` }), a.map(x => (x > 0 && w(x) !== 90 ? '+' : '') + x).join(' / ')),
      U.tiles(tile('Plies', String(n), ''), tile('Balanced', bal ? 'Yes' : 'No', '', bal ? 'every +θ has a −θ' : 'shear–extension coupling'), tile('Symmetric', sym ? 'Yes' : 'No', '', sym ? 'no warp on cure' : 'will warp (B ≠ 0)'),
        tile('0 / ±45 / 90', `${pct(0)} / ${fmt(100 * a.filter(x => w(x) === 45 || w(x) === 135).length / n, 0)} / ${pct(90)}`, '%')));
    const H = Math.min(18, 300 / n), s = sv('svg', { viewBox: `0 0 600 ${n * H + 20}`, role: 'img', 'aria-label': 'Ply stack' }), k = [], col = { 0: 'var(--series-1)', 90: 'var(--series-3)', 45: 'var(--series-2)', 135: '#b98bd8' };
    a.forEach((x, i) => { const y = 10 + i * H, c = col[w(x)] || '#8a8f98';
      k.push(sv('rect', { x: 60, y, width: 340, height: H - 2, rx: 2, fill: c, 'fill-opacity': 0.35, stroke: c }), sv('text', { x: 52, y: y + H / 2 + 4, 'text-anchor': 'end', fill: DIM, 'font-size': Math.min(11, H), text: String(i + 1) }),
        sv('text', { x: 410, y: y + H / 2 + 4, fill: INK, 'font-size': Math.min(12, H), text: `${x > 0 && w(x) !== 90 ? '+' : ''}${x}°` }));
      if (sym && i === Math.floor(n / 2) - (n % 2 ? 0 : 1) && n > 1) k.push(sv('line', { x1: 40, x2: 460, y1: y + H - 1 + (n % 2 ? -H / 2 : 0), y2: y + H - 1 + (n % 2 ? -H / 2 : 0), stroke: DIM, 'stroke-dasharray': '6 4' }), sv('text', { x: 468, y: y + H + 3 + (n % 2 ? -H / 2 : 0), fill: DIM, 'font-size': 10, text: 'mid-plane' }));
    });
    s.append(...k); box.replaceChildren(s);
  }
  inp.addEventListener('input', () => { st.s = inp.value; draw(); });
  draw();
  return U.card('Stacking notation decoder', 'read a ply table code',
    U.controls(field('Layup code', inp, 'tool side first')), out, box,
    el('ul', { class: 'ref-ul' }, [['[ ]', 'plies listed from the tool side outwards'], ['/', 'separates plies'], ['±45', 'a +45 ply then a −45 ply (∓ is the reverse)'], ['subscript n', 'repeat the ply or group n times: 0₂ = 0/0; [0/90]₂ = 0/90/0/90'],
      ['s', 'symmetric: mirror the list about the mid-plane, so [0/90]s = 0/90/90/0'], ['overbar (or *)', 'mid-plane ply not repeated: [0/45/9̄0]s = 0/45/90/45/0'], ['T', 'total laminate written out in full'], ['( )', 'a group, e.g. [(0/90)₃]s']].map(([a, b]) => el('li', {}, el('b', { text: a + ': ' }), b))));
}
function warpClockSvg() {
  const s = sv('svg', { viewBox: '0 0 600 210', role: 'img', 'aria-label': 'Warp clock' }), cx = 140, cy = 105, k = [];
  k.push(sv('circle', { cx, cy, r: 80, fill: 'none', stroke: DIM, 'stroke-width': 1 }));
  const arm = (deg, lab, c) => { const r = deg * Math.PI / 180, x = cx + 78 * Math.cos(r), y = cy - 78 * Math.sin(r);
    k.push(sv('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: c, 'stroke-width': 2.2 }), sv('circle', { cx: x, cy: y, r: 3, fill: c }), sv('text', { x: cx + 96 * Math.cos(r), y: cy - 96 * Math.sin(r) + 4, 'text-anchor': 'middle', fill: INK, 'font-size': 12, 'font-weight': 600, text: lab })); };
  arm(0, '0°', 'var(--series-1)'); arm(45, '+45°', 'var(--series-2)'); arm(90, '90°', 'var(--series-3)'); arm(-45, '−45°', '#b98bd8');
  k.push(sv('text', { x: 280, y: 60, fill: INK, 'font-size': 12, 'font-weight': 600, text: 'Warp clock (ply rosette)' }));
  ['0° is the reference direction, usually along', 'the part\'s main load or a tool datum.', 'The drawing states which face it is viewed', 'from: ±45 flips when seen from the other side.', 'Woven plies: angle is the warp direction.', 'Honeycomb: ribbon direction L, transverse W.'].forEach((t, i) => k.push(sv('text', { x: 280, y: 82 + i * 18, fill: DIM, 'font-size': 11, text: t })));
  s.append(...k); return s;
}
const ii = (...a) => window.CMS.ui.ii(...a);
function bagStackSvg() {
  // layers from the tool up: [label, colour, thickness, inset from each side]
  const L = [['Tool', '#6b6f76', 26, 0], ['Release agent or release film', '#b98bd8', 4, 40], ['Peel ply (optional, for bonding)', '#d4b483', 5, 70], ['Laminate (prepreg plies)', '#30343a', 26, 74],
    ['Peel ply', '#d4b483', 5, 70], ['Release film (perforated or solid)', '#b98bd8', 4, 64], ['Breather (polyester felt)', '#8a8f98', 14, 52], ['Vacuum bag (nylon film)', '#3d7fe0', 4, 30]];
  const s = sv('svg', { viewBox: '0 0 640 270', role: 'img', 'aria-label': 'Vacuum bag stack' }), k = [], x0 = 20, x1 = 400; let y = 250;
  const mids = [];
  L.forEach(([n, c, h, ins], i) => {
    y -= h;
    if (i === L.length - 1) { // the bag drapes over the stack and down to the sealant tape on the tool
      const top = y, base = 250 - 26;
      k.push(sv('path', { d: `M${x0 + 30} ${base} L${x0 + 30} ${base - 8} Q${x0 + 40} ${top} ${x0 + 70} ${top} L${x1 - 70} ${top} Q${x1 - 40} ${top} ${x1 - 30} ${base - 8} L${x1 - 30} ${base}`, fill: 'none', stroke: c, 'stroke-width': h }));
    } else k.push(sv('rect', { x: x0 + ins, y, width: x1 - x0 - 2 * ins, height: h, fill: c, stroke: i === 3 ? '#5b616a' : 'none', 'stroke-width': 1 }));
    if (i === 3) for (let p = 1; p < 6; p++) k.push(sv('line', { x1: x0 + ins, x2: x1 - ins, y1: y + p * h / 6, y2: y + p * h / 6, stroke: '#4a4f57', 'stroke-width': 0.8 }));
    mids.push([n, y + h / 2, i === L.length - 1 ? x1 - 70 : x1 - ins - 8]);
  });
  const base = 250 - 26;
  k.push(sv('rect', { x: x0 + 22, y: base - 12, width: 16, height: 12, rx: 2, fill: '#e3c21f' }), sv('rect', { x: x1 - 38, y: base - 12, width: 16, height: 12, rx: 2, fill: '#e3c21f' }),
    sv('text', { x: x0 + 30, y: 266, 'text-anchor': 'middle', fill: DIM, 'font-size': 10, text: 'sealant tape' }), sv('line', { x1: x0 + 30, x2: x0 + 30, y1: base, y2: 256, stroke: DIM, 'stroke-width': 0.8 }));
  const py = mids[7][1];
  k.push(sv('rect', { x: 300, y: py - 22, width: 24, height: 18, rx: 3, fill: '#a0a5ad' }), sv('rect', { x: 307, y: py - 40, width: 10, height: 18, fill: '#a0a5ad' }),
    sv('text', { x: 312, y: py - 46, 'text-anchor': 'middle', fill: DIM, 'font-size': 10, text: 'vacuum port (on breather, off the part)' }),
    sv('rect', { x: 92, y: mids[3][1] - 3, width: 8, height: 6, fill: '#e2554f' }), sv('text', { x: 96, y: py - 10, 'text-anchor': 'middle', fill: DIM, 'font-size': 10, text: 'thermocouple' }), sv('line', { x1: 96, x2: 96, y1: py - 6, y2: mids[3][1] - 4, stroke: DIM, 'stroke-width': 0.8 }));
  const LK = ['bag', 'breather', 'relfilm', 'peelply', 'laminate', 'peelply', 'release', 'tool'];
  k.push(ii(92, 262, 'sealant'), ii(338, py - 14, 'vport'), ii(144, py - 14, 'tcbag'));
  [...mids].reverse().forEach(([n, yy, xx], i) => { const ty = 22 + i * 28;
    k.push(ii(x1 + 46, ty - 4, LK[i]), sv('polyline', { points: `${xx},${yy} ${x1 + 40},${ty - 4} ${x1 + 52},${ty - 4}`, fill: 'none', stroke: DIM, 'stroke-width': 0.8 }), sv('circle', { cx: xx, cy: yy, r: 2, fill: DIM }), sv('text', { x: x1 + 56, y: ty, fill: INK, 'font-size': 12, text: n })); });
  s.append(...k); return s;
}
function bagCard() {
  return U.card('Vacuum bag stack', 'cross-section, tool at the bottom', el('div', { class: 'chart-wrap' }, bagStackSvg()),
    U.note('Layers are not to scale. Keep the breather continuous from the part to the vacuum port and put the port off the part (or on extra breather) so it does not mark it. Add edge dams or tacky tape around the laminate to stop resin bleeding sideways, and pleats in the bag at inside corners so it can reach without bridging. Thermocouples go under the bag at the thickest and thinnest areas.'));
}
function cureProfileCard() {
  const t1 = (180 - 20) / 2, t2 = t1 + 120, t3 = t2 + (180 - 60) / 3, T = [[0, 20], [t1, 180], [t2, 180], [t3, 60]], P = [[0, 0], [10, 7], [t3, 7], [t3 + 5, 0]], V = [[0, -1], [12, -1], [12.1, 0], [t3 + 5, 0]];
  const a = sv('svg', { role: 'img', 'aria-label': 'Typical cure: temperature' }), b = sv('svg', { role: 'img', 'aria-label': 'Typical cure: pressure' });
  U.lineChart(a, [{ pts: T, label: 'Part temperature' }], { xlab: 'Time (min)', ylab: '°C', unit: '°C', H: 190, ylo: 0, marks: [{ x: t1, label: 'start dwell when lagging TC reaches 180 °C' }] });
  const leg = U.lineChart(b, [{ pts: P, label: 'Autoclave pressure (bar g)' }, { pts: V, label: 'Bag vacuum (bar, −1 = full)', dash: '6 4' }], { xlab: 'Time (min)', ylab: 'bar', unit: 'bar', H: 170, marks: [{ x: 12, label: 'vent bag at ~1.4 bar' }] });
  return U.card('Typical autoclave cure cycle', 'a 180 °C epoxy prepreg', el('div', { class: 'chart-wrap' }, a), el('div', { class: 'chart-wrap' }, b), leg,
    U.note('Example only: full vacuum, 7 bar applied at the start, bag vented to atmosphere at about 1.4 bar, ramp 2 °C/min, 120 min dwell at 180 °C, cool at 3 °C/min to 60 °C under pressure. The resin\'s cure specification governs ramp rates, dwell, pressure and venting. Plan your own in Cure & heat.'));
}

// ---------- fastener installation (mechanical) ----------
function rivetSvg() {
  const s = sv('svg', { viewBox: '0 0 640 170', role: 'img', 'aria-label': 'Blind rivet installation' }), k = [];
  const plates = x => [sv('rect', { x: x, y: 70, width: 130, height: 12, fill: '#555b64' }), sv('rect', { x: x, y: 82, width: 130, height: 12, fill: '#6b6f76' })];
  const steps = ['1. Drill (rivet Ø + 0.1)', '2. Insert rivet', '3. Pull mandrel', '4. Mandrel snaps'];
  steps.forEach((t, i) => { const x = 10 + i * 158, c = x + 65; k.push(...plates(x), sv('text', { x: c, y: 160, 'text-anchor': 'middle', fill: INK, 'font-size': 11, 'font-weight': 600, text: t }));
    k.push(sv('rect', { x: c - 7, y: 70, width: 14, height: 24, fill: 'var(--surface-1, #191919)' }));
    if (i === 0) k.push(sv('path', { d: `M${c - 6} 20 v40 l6 8 l6 -8 v-40 z`, fill: '#9aa0a8' }));
    if (i >= 1) { const bulge = i >= 2;
      k.push(sv('rect', { x: c - 14, y: 62, width: 28, height: 8, rx: 2, fill: '#c7ccd3' }), sv('rect', { x: c - 6, y: 70, width: 12, height: bulge ? 28 : 38, fill: '#c7ccd3' }));
      if (bulge) k.push(sv('ellipse', { cx: c, cy: 102, rx: 12, ry: 7, fill: '#c7ccd3' }));
      if (i < 3) k.push(sv('rect', { x: c - 2, y: i === 1 ? 30 : 18, width: 4, height: i === 1 ? 84 : 84, fill: '#8a8f98' }), sv('circle', { cx: c, cy: i === 1 ? 112 : 102, r: 4, fill: '#8a8f98' }));
      if (i === 2) k.push(sv('path', { d: `M${c + 18} 40 v-18 m-5 5 l5 -5 l5 5`, stroke: INK, fill: 'none', 'stroke-width': 1.5 }));
      if (i === 3) k.push(sv('rect', { x: c - 2, y: 70, width: 4, height: 30, fill: '#8a8f98' }));
    } });
  s.append(...k); return s;
}
function fastenerInstallCard() {
  return U.card('Fastener installation', 'blind rivets and helical inserts', el('h3', { class: 'ref-sub', text: 'Blind rivet' }), el('div', { class: 'chart-wrap' }, rivetSvg()),
    el('div', { class: 'table-wrap' }, el('table', { class: 'data ref-table' }, el('thead', {}, el('tr', {}, ['Rivet Ø (mm)', 'Hole (mm)', 'Imperial'].map(t => el('th', { text: t })))),
      el('tbody', {}, [['2.4', '2.5', '3/32'], ['3.2', '3.3', '1/8'], ['4.0', '4.1', '5/32'], ['4.8', '4.9', '3/16'], ['6.4', '6.5', '1/4']].map(r => el('tr', {}, r.map((c, i) => el(i ? 'td' : 'th', { text: c }))))))),
    U.note('Choose the rivet length from its grip range: total thickness of the parts must fall within it. Clamp the sheets together while setting. Use structural (locked-mandrel) rivets for load-bearing joints; match the rivet material to avoid galvanic corrosion (aluminium rivets in aluminium, monel or stainless in stainless).'),
    el('h3', { class: 'ref-sub', text: 'Helical (wire) thread insert' }),
    el('ol', { class: 'ref-ul' }, ['Drill with the insert drill size (larger than a normal tap drill).', 'Tap with the matching STI tap (marked for inserts).', 'Wind the insert in with the installation tool until it sits 0.25–0.5 pitch below the surface.', 'Break off the tang with the tang-break tool (tanged inserts); remove it.'].map(t => el('li', { text: t }))),
    el('div', { class: 'table-wrap' }, el('table', { class: 'data ref-table' }, el('thead', {}, el('tr', {}, ['Thread', 'Insert drill (mm)'].map(t => el('th', { text: t })))),
      el('tbody', {}, [['M3', '3.2'], ['M4', '4.2'], ['M5', '5.2'], ['M6', '6.3'], ['M8', '8.4'], ['M10', '10.5']].map(r => el('tr', {}, r.map((c, i) => el(i ? 'td' : 'th', { text: c }))))))),
    U.note('Typical drill sizes for coarse-pitch inserts: check the insert maker\'s chart for the length and class you use.'));
}

// ---------- fault finding ----------
// ---------- moisture and temperature in bonding ----------
function bondEnvCard() {
  const st = U.state('ref.benv', { T: 21, RH: 60, Ts: 17, tg: 120, m: 1.0, svc: 70, shop: 18 });
  const I = { T: U.num(st.T), RH: U.num(st.RH, { min: 1, max: 100 }), Ts: U.num(st.Ts), tg: U.num(st.tg), m: U.sel(st.m, [[0.2, 'Dry (desiccated) ≈ 0.2%'], [0.6, 'Indoor, 50% RH ≈ 0.6%'], [1.0, 'Humid shop / outdoor ≈ 1%'], [2.0, '85% RH saturated ≈ 2%'], [3.0, 'Water immersion ≈ 3%']]), svc: U.num(st.svc), shop: U.num(st.shop) };
  const out = el('div');
  function render() {
    const g = Math.log(st.RH / 100) + 17.62 * st.T / (243.12 + st.T), Td = 243.12 * g / (17.62 - g), margin = st.Ts - Td;
    const wet = st.tg - 17 * st.m, tgm = wet - st.svc, slow = 2 ** ((23 - st.shop) / 10);
    out.replaceChildren(U.tiles(U.tile('Dew point', fmt(Td, 1), '°C', `air ${st.T} °C at ${st.RH}% RH`), U.tile('Surface above dew point', fmt(margin, 1), '°C', margin >= 3 ? 'OK to bond (≥ 3 °C)' : 'condensation risk'),
      U.tile('Estimated wet Tg', fmt(wet, 0), '°C', `dry ${st.tg} °C − ≈17 °C per 1% moisture`), U.tile('Hot/wet margin', fmt(tgm, 0), '°C', 'wet Tg − service temperature; aim ≥ 20–30 °C'),
      U.tile('Cure time at shop temperature', '×' + fmt(slow, slow < 10 ? 1 : 0), '', `vs 23 °C (time roughly doubles per 10 °C colder)`)),
      margin < 3 ? U.verdict(margin <= 0 ? 'The surface is at or below the dew point: water is condensing on it now. Do not bond.' : 'Less than 3 °C above the dew point: warm the parts or dry the air before bonding.', margin <= 0 ? 'bad' : 'warn') : null,
      tgm < 20 ? U.verdict(tgm < 0 ? 'Service temperature is above the estimated wet Tg: the adhesive will be soft and weak hot/wet.' : 'Less than 20 °C between the wet Tg and service temperature: expect a large hot/wet strength loss.', tgm < 0 ? 'bad' : 'warn') : null,
      st.shop < 15 ? U.verdict('Below about 15 °C many room-temperature epoxies stop curing properly: heat the joint or post-cure.', 'warn') : null);
  }
  U.bind('ref.benv', st, I, render); render();
  return U.card('Moisture and temperature in bonding', 'dew point, hot/wet Tg, cold cure', U.controls(U.field('Air temperature (°C)', I.T), U.field('Relative humidity (%)', I.RH), U.field('Part surface temperature (°C)', I.Ts, 'IR thermometer'), U.field('Adhesive dry Tg (°C)', I.tg, 'from the data sheet'), U.field('Moisture condition', I.m), U.field('Max service temperature (°C)', I.svc), U.field('Shop / cure temperature (°C)', I.shop, 'for RT-cure adhesives')), out,
    el('ul', { class: 'ref-ul' }, [
      'Condensation: parts brought from a cold store or vehicle, or adhesive taken from a freezer, collect water until they warm above the dew point. Leave sealed bags closed until at room temperature.',
      'Composite parts absorb water from the air. In a hot cure it turns to steam at the bond face and causes porosity: dry the parts first and bond soon after.',
      'Absorbed water lowers the adhesive Tg and its hot strength (plasticisation). Check data sheets for hot/wet values, not only room-temperature dry values.',
      'Strength falls steadily as temperature approaches Tg; above Tg the adhesive is rubbery. Thermal cycling and humidity together are the hardest test for a bond.',
      'Typical shop limits for structural bonding: 18–27 °C and below 60–65% RH. Check your process specification.'].map(t => el('li', { text: t }))),
    U.note('Dew point from the Magnus formula. The wet Tg and cure-time rules are rules of thumb for epoxies; use the adhesive data sheet and your process specification for real limits.'));
}

// step-by-step check flow: each check on the left, "yes" goes right to the action, "no" goes down to the next check
function wrapText(t, n) { const out = []; let line = ''; for (const w of t.split(' ')) { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out; }
function flowSvg(flow) {
  const W = 660, qx = 16, qw = 318, ax = 392, aw = 252, LH = 15, k = [];
  const tx = (x, y, lines, o = {}) => lines.map((l, i) => sv('text', { x, y: y + i * LH, 'text-anchor': o.a || 'middle', fill: o.c || 'var(--text-primary)', 'font-size': 12, 'font-weight': o.fw || null, text: l }));
  let y = 8;
  k.push(sv('rect', { x: qx + qw / 2 - 40, y, width: 80, height: 24, rx: 12, fill: '#24364f', stroke: '#5b7aa6' }), ...tx(qx + qw / 2, y + 16, ['Start'], { fw: 600 }));
  y += 24;
  flow.forEach(([q, a, key], i) => {
    const ql = wrapText(q, 44), al = wrapText(a, 36), h = Math.max(ql.length, al.length) * LH + 18;
    k.push(sv('line', { x1: qx + qw / 2, x2: qx + qw / 2, y1: y, y2: y + 16, stroke: '#7d8a9c', 'stroke-width': 1.5 }), sv('path', { d: `M${qx + qw / 2 - 4} ${y + 10} l4 6 l4 -6`, fill: 'none', stroke: '#7d8a9c', 'stroke-width': 1.5 }));
    if (i) k.push(sv('text', { x: qx + qw / 2 + 8, y: y + 12, fill: 'var(--text-secondary)', 'font-size': 11, text: 'No' }));
    y += 16;
    const yq = y, ym = y + h / 2;
    k.push(sv('rect', { x: qx, y: yq, width: qw, height: h, rx: 6, fill: 'var(--surface-2, #1d2128)', stroke: '#5aa0ff', 'stroke-width': 1.4 }),
      sv('text', { x: qx + 10, y: yq + 15, fill: '#5aa0ff', 'font-size': 11, 'font-weight': 700, text: String(i + 1) }),
      ...tx(qx + qw / 2 + 6, ym - (ql.length - 1) * LH / 2 + 4, ql),
      sv('line', { x1: qx + qw, x2: ax, y1: ym, y2: ym, stroke: '#5fd38d', 'stroke-width': 1.5 }), sv('path', { d: `M${ax - 7} ${ym - 4} l7 4 l-7 4`, fill: 'none', stroke: '#5fd38d', 'stroke-width': 1.5 }),
      sv('text', { x: (qx + qw + ax) / 2, y: ym - 6, 'text-anchor': 'middle', fill: '#5fd38d', 'font-size': 11, 'font-weight': 600, text: 'Yes' }),
      sv('rect', { x: ax, y: yq, width: aw, height: h, rx: 6, fill: 'rgba(95, 211, 141, 0.10)', stroke: '#5fd38d', 'stroke-width': 1.2 }),
      ...tx(ax + aw / 2, ym - (al.length - 1) * LH / 2 + 4, al));
    if (key && window.CMS.ui.info[key]) k.push(U.ii(ax + aw - 2, yq + 2, key));
    y += h;
  });
  const el_ = wrapText('None of these: work through the causes list, then the equipment manual or process specification.', 50), h = el_.length * LH + 14;
  k.push(sv('line', { x1: qx + qw / 2, x2: qx + qw / 2, y1: y, y2: y + 16, stroke: '#7d8a9c', 'stroke-width': 1.5 }), sv('text', { x: qx + qw / 2 + 8, y: y + 12, fill: 'var(--text-secondary)', 'font-size': 11, text: 'No' }));
  y += 16;
  k.push(sv('rect', { x: qx, y, width: qw, height: h, rx: 12, fill: 'none', stroke: '#7d8a9c', 'stroke-dasharray': '5 4' }), ...tx(qx + qw / 2, y + 18, el_, { c: 'var(--text-secondary)' }));
  y += h + 6;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${y}`, role: 'img', 'aria-label': 'Step-by-step checks' }); svg.append(...k); return svg;
}
const guideText = i => [i.problem, '', 'Likely causes:', ...i.causes.map(c => '• ' + c), '', 'What to do:', ...i.fixes.map(c => '• ' + c),
  ...(i.flow ? ['', 'Checks (work down; act on the first yes):', ...i.flow.map(([q, a], n) => `${n + 1}. ${q} → ${a}`)] : [])].flatMap(l => { const w = wrapText(l, 78); return w.length ? w.map((x, j) => j ? '   ' + x : x) : ['']; }).join('\n');

function troubleCard(sec, items) {
  const mine = items.filter(i => i.sec === sec), areas = [...new Set(mine.map(i => i.area))];
  const st = U.state('ref.tr.' + sec, { a: areas[0], q: '' }), list = el('div');
  if (!areas.includes(st.a)) st.a = areas[0];
  const q = el('input', { type: 'search', class: 'tr-q', placeholder: `Search ${mine.length} ${sec} faults…`, value: st.q || '', 'aria-label': 'Search faults' });
  const one = i => {
    const d = el('details', { class: 'tr' }, el('summary', {}, i.problem, i.flow ? el('span', { class: 'tr-flag', text: 'step-by-step' }) : null, st.q ? el('span', { class: 'tr-area', text: i.area }) : null));
    d.addEventListener('toggle', () => {
      if (!d.open || d.dataset.built) return; d.dataset.built = '1';
      d.append(el('div', { class: 'tr-cols' }, el('div', {}, el('h4', { text: 'Likely causes' }), el('ul', {}, i.causes.map(c => el('li', { text: c })))), el('div', {}, el('h4', { text: 'What to do' }), el('ul', {}, i.fixes.map(c => el('li', { text: c }))))),
        i.flow ? el('div', {}, el('h4', { class: 'tr-fh', text: 'Step-by-step checks' }), el('div', { class: 'chart-wrap tr-flow' }, flowSvg(i.flow))) : null,
        i.env ? el('div', { class: 'tr-env' }, el('h4', {}, el('span', { class: 'tr-ico', 'aria-hidden': 'true', text: '💧🌡' }), 'Moisture and temperature'), el('ul', {}, i.env.map(c => el('li', { text: c })))) : null,
        el('div', { class: 'tr-acts' }, el('button', { class: 'sk-tcopy', type: 'button', text: '✎ Guide to sketch', title: 'Copy this guide to the sketch pad as text', onclick: () => window.CMS.sketch?.addText(guideText(i), false, 20) })));
    });
    return d;
  };
  const draw = () => { store.set('ref.tr.' + sec, st); const t = (st.q || '').trim().toLowerCase();
    const shown = t ? mine.filter(i => [i.problem, i.area, ...i.causes, ...i.fixes, ...(i.flow || []).flat()].join(' ').toLowerCase().includes(t)) : mine.filter(i => i.area === st.a);
    chipRow.hidden = !!t;
    list.replaceChildren(...(shown.length ? shown.map(one) : [el('p', { class: 'note', text: 'No matching faults.' })])); };
  q.addEventListener('input', () => { st.q = q.value; draw(); });
  const chipRow = areas.length > 1 ? U.chips(st, 'a', areas.map(a => [a, a]), draw) : el('div');
  draw();
  return U.card('Fault finding', `${mine.length} common problems: causes, fixes and step-by-step checks`, q, chipRow, list,
    U.note('General practice, as a starting point: the process specification and equipment manuals take precedence. Isolate and prove dead before working on electrical equipment.'));
}

// ---------- assemble ----------
Promise.all(['data/reference.json', 'data/formulas.json', 'data/troubleshoot.json'].map(u => fetch(u).then(r => r.json()))).then(([R, Fm, Tr]) => {
  const T = R.tables, t = id => T.find(x => x.id === id), F = Fm.formulas, short = (id, s) => Object.assign({}, t(id), { short: s });
  const col = (...k) => el('div', { class: 'tk-col' }, ...k.flat());
  $('#view-refm').replaceChildren(el('div', { class: 'tk-grid' },
    col(formulaCard('mechanical', F),
      tableGroup('Threads and holes', 'tap drills, clearance, counterbores', [short('metric-threads', 'Metric coarse'), short('metric-fine', 'Metric fine'), short('unified', 'UNC / UNF'), short('pipe', 'Pipe BSP / NPT'), short('drills', 'Number & letter drills')], 'threads'),
      tableGroup('Standard parts', 'keys, circlips, bearings, O-rings', [short('keys', 'Keys'), short('circlips', 'Circlips'), short('bearings', 'Bearings'), short('oring-as568', 'O-rings')], 'parts', [el('h3', { class: 'ref-sub', text: 'Bearing number decoder' }), ...bearingCard(T), el('h3', { class: 'ref-sub', text: 'O-ring groove' }), ...oringCard()]),
      tableGroup('Stock sizes', 'sheet gauges, preferred numbers', [short('sheet', 'Sheet gauges'), short('preferred', 'Preferred sizes')], 'stock'),
      troubleCard('mechanical', Tr.items)),
    col(drawingCard(), iso2768Card(T), tableGroup('Surface finish', 'Ra, N grades and processes', [t('finish')], 'finish'),
      tableGroup('Material equivalents', 'EN, BS, AISI, JIS', [short('equiv-steel', 'Steels'), short('equiv-stainless', 'Stainless'), short('equiv-al', 'Aluminium & others'), short('al-tempers', 'Al tempers')], 'equiv'),
      galvanicCard(R.galvanic, { a: 13, b: 7, env: '0.25' }, 'ref.galvm'), fastenerInstallCard())));
  $('#view-refe').replaceChildren(el('div', { class: 'tk-grid' },
    col(formulaCard('electrical', F), tableGroup('Protection devices', 'MCB curves, RCD types, fuses', [t('protection')], 'prot'), tableGroup('Enclosure ratings', 'IP and NEMA', [short('ip', 'IP code'), short('nema', 'NEMA types')], 'encl'), troubleCard('electrical', Tr.items)),
    col(tableGroup('Cable colours', 'UK, EU, US, DC, control', [t('colours')], 'colours'), tableGroup('Component markings', 'capacitor and resistor codes', [t('cap-codes')], 'marks'), decoderCard(), tableGroup('Connector pinouts', 'sensors, Ethernet, serial, USB, mains', [t('pinouts')], 'pins'))));
  $('#view-refc').replaceChildren(el('div', { class: 'tk-grid' },
    col(formulaCard('composite', F), plyNotationCard(), U.card('Warp clock', 'ply orientation convention', el('div', { class: 'chart-wrap' }, warpClockSvg())), troubleCard('composite', Tr.items)),
    col(bondEnvCard(), bagCard(), cureProfileCard(), galvanicCard(R.galvanic, { a: 0, b: 13, env: '0.15' }, 'ref.galvc'))));
  const ac = window.CMS.aero?.refCards() || [];
  $('#view-refa')?.replaceChildren(el('div', { class: 'tk-grid' }, col(formulaCard('aero', F), troubleCard('aero', Tr.items)), col(...ac)));
  const yc = window.CMS.systems?.refCards() || [];
  $('#view-refs')?.replaceChildren(el('div', { class: 'tk-grid' }, col(formulaCard('systems', F), troubleCard('systems', Tr.items)), col(...yc)));
  const nc = window.CMS.energy?.refCards() || [];
  $('#view-refn')?.replaceChildren(el('div', { class: 'tk-grid' }, col(formulaCard('energy', F), troubleCard('energy', Tr.items)), col(...nc)));
  const rc = window.CMS.radiation?.refCards() || [];
  const hc = window.CMS.heat?.refCards() || [];
  $('#view-reft')?.replaceChildren(el('div', { class: 'tk-grid' }, col(formulaCard('heat', F), troubleCard('heat', Tr.items)), col(...hc)));
  $('#view-refr')?.replaceChildren(el('div', { class: 'tk-grid' }, col(formulaCard('radiation', F), troubleCard('radiation', Tr.items)), col(...rc)));
  const units = $('#view-units'); if (units) units.prepend(quickCard());
  window.CMS.reference = { tables: T, formulas: F, trouble: Tr.items };
}).catch(e => { (window.__errs = window.__errs || []).push('Reference: ' + e.message); });
})();
