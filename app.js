/* The Engineer Handbook - no build step, no dependencies.
   Data: data/adhesives.json, data/prepregs.json (values transcribed from supplier data sheets). */
(() => {
'use strict';

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const SVGNS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
}
function sv(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c) n.append(c);
  return n;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function fmt(v, d) {
  if (v == null || Number.isNaN(v)) return '–';
  if (Math.abs(v) < 0.005) v = 0;
  if (d == null) d = Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
  return Number(v).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 });
}
function fmtHours(h) {
  if (h == null) return '–';
  if (h < 1 / 60) return fmt(h * 3600, 0) + ' s';
  if (h < 1) return fmt(h * 60, 0) + ' min';
  return fmt(h, h < 10 ? 1 : 0) + ' h';
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('cms.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('cms.' + k, JSON.stringify(v)); } catch {} },
};
const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'];

// tooltip (enhances; values are also in the tables)
const tip = $('#tip');
function showTip(evt, rows) {
  tip.replaceChildren(...rows);
  tip.hidden = false;
  const x = (evt.clientX ?? 0) + 14, y = (evt.clientY ?? 0) + 14;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(x, innerWidth - w - 8) + 'px';
  tip.style.top = Math.min(y, innerHeight - h - 8) + 'px';
}
function hideTip() { tip.hidden = true; }
document.addEventListener('scroll', hideTip, { passive: true });

// ---------- tabs ----------
const tabs = document.querySelectorAll('.tabs button');
const MODES = { composite: ['adhesives', 'catalog', 'plies', 'laminate', 'lamfail', 'sandwich', 'cjoint', 'process', 'tooling', 'infuse', 'refc', 'glc'], mechanical: ['materials', 'plating', 'heattreat', 'fasteners', 'toolkit', 'tstack', 'gdt', 'fshear', 'btens', 'insert', 'struct', 'buck', 'fatigue', 'weld', 'vib', 'noise', 'pvessel', 'rigging', 'gears', 'belts', 'springs', 'linkage', 'shaft', 'linear', 'fluid', 'cnc', 'sheet', 'print3d', 'mould', 'quality', 'ndt', 'reliab', 'refm', 'units', 'glm'], electrical: ['ebasics', 'diagrams', 'power', 'cables', 'heaters', 'sensors', 'refe', 'gle'], radiation: ['spectrum', 'light', 'infrared', 'uv', 'gamma', 'radio', 'refr', 'glr'], heat: ['cond', 'conv', 'trans', 'hx', 'psy', 'thermo', 'fans', 'procx', 'reft', 'glt'], aero: ['shapes', 'atmos', 'thrust', 'perf', 'refa', 'gla'], systems: ['batt', 'motors', 'fuel', 'hybrid', 'ebudget', 'sdia', 'mass', 'mission', 'refs', 'gls'], energy: ['wind', 'hydro', 'solar', 'nuclear', 'store', 'payback', 'refn', 'gln'] };
let mode = MODES[store.get('mode')] ? store.get('mode') : 'composite';
// tab groups: one tab in the bar opens a strip of sub-tabs (each still its own view, so search, favourites and swipe work as before)
const GROUPS = { gcmat: ['Materials', [['adhesives', 'Adhesives'], ['catalog', 'Prepregs & resins']]], gcdes: ['Design', [['plies', 'Ply builder'], ['laminate', 'Laminate'], ['lamfail', 'Laminate failure'], ['sandwich', 'Sandwich panels'], ['cjoint', 'Composite joints']]], gcman: ['Manufacture', [['process', 'Cure & heat'], ['tooling', 'Tooling fits'], ['infuse', 'Resin infusion & RTM']]], gcref: ['Reference', [['refc', 'Reference'], ['glc', 'Glossary']]], gmat: ['Materials & finishes', [['materials', 'Materials'], ['plating', 'Plating & finishes'], ['heattreat', 'Heat treatment']]], gfast: ['Fasteners & fits', [['fasteners', 'Choosing fasteners'], ['toolkit', 'Threads, fits & torque'], ['tstack', 'Tolerance stack-up'], ['gdt', 'GD&T & position'], ['fshear', 'Fastener shear'], ['btens', 'Bolts in tension'], ['insert', 'Inserts & rivnuts']]], gstruct: ['Structures', [['struct', 'Beams & bonded joints'], ['buck', 'Buckling'], ['fatigue', 'Fatigue'], ['weld', 'Welds'], ['vib', 'Vibration & resonance'], ['noise', 'Acoustics & noise'], ['pvessel', 'Pressure vessels & pipes'], ['rigging', 'Lifting & rigging']]], gmake: ['Making', [['cnc', 'CNC machining'], ['sheet', 'Sheet metal'], ['print3d', '3D printing'], ['mould', 'Moulding & casting']]], gdrive: ['Machine elements', [['gears', 'Gears'], ['belts', 'Belts & chains'], ['springs', 'Springs'], ['linkage', 'Linkages & cams'], ['shaft', 'Shafts & bearings'], ['linear', 'Linear motion & servos']]], gqual: ['Quality & testing', [['quality', 'Quality & metrology'], ['ndt', 'NDT'], ['reliab', 'Reliability']]], gmref: ['Reference', [['refm', 'Reference'], ['units', 'Units'], ['glm', 'Glossary']]], gecir: ['Circuits', [['ebasics', 'Basics'], ['diagrams', 'Diagrams']]], gepow: ['Power & wiring', [['power', 'Power'], ['cables', 'Wire & cable'], ['heaters', 'Heating elements']]], geref: ['Reference', [['refe', 'Reference'], ['gle', 'Glossary']]], grlight: ['Light, IR & UV', [['light', 'Light'], ['infrared', 'Infrared'], ['uv', 'UV']]], grref: ['Reference', [['refr', 'Reference'], ['glr', 'Glossary']]], ghtr: ['Heat transfer', [['cond', 'Conduction & insulation'], ['conv', 'Convection & heatsinks'], ['trans', 'Warm-up & cool-down']]], ghex: ['Exchangers & cooling', [['hx', 'Heat exchangers'], ['psy', 'Air, steam & cooling']]], gflow: ['Fluids & process', [['fans', 'Fans, pumps & ducts'], ['procx', 'Process engineering']]], ghref: ['Reference', [['reft', 'Reference'], ['glt', 'Glossary']]], garef: ['Reference', [['refa', 'Reference'], ['gla', 'Glossary']]], gypow: ['Power & propulsion', [['batt', 'Batteries'], ['motors', 'Motors & ESC'], ['fuel', 'Engines & fuel'], ['hybrid', 'Hybrid & fuel cells']]], gyel: ['Electrical', [['ebudget', 'Power budget'], ['sdia', 'Diagrams']]], gymass: ['Mass & mission', [['mass', 'Mass & balance'], ['mission', 'Mission & range']]], gyref: ['Reference', [['refs', 'Reference'], ['gls', 'Glossary']]], gnsrc: ['Sources', [['wind', 'Wind'], ['hydro', 'Hydro'], ['solar', 'Solar'], ['nuclear', 'Nuclear']]], gnref: ['Reference', [['refn', 'Reference'], ['gln', 'Glossary']]] };
const GROUP_OF = {}; for (const [g, [, list]] of Object.entries(GROUPS)) for (const [v] of list) GROUP_OF[v] = g;
const subnav = el('div', { class: 'seg subnav', role: 'tablist', hidden: true }); $('main').prepend(subnav);
function showSub(v) {
  const g = GROUP_OF[v]; subnav.hidden = !g; if (!g) return;
  store.set('sub.' + g, v);
  subnav.replaceChildren(...GROUPS[g][1].map(([k, t]) => el('button', { type: 'button', 'data-sv': k, 'aria-pressed': String(k === v), text: t, onclick: () => { if (k !== store.get('view.' + mode)) { setView(k); fadeView(k); } } })));
}
function setView(v) {
  tabs.forEach(b => b.setAttribute('aria-selected', String(b.dataset.view === v || (!!b.dataset.group && GROUP_OF[v] === b.dataset.group))));
  showSub(v);
  document.querySelectorAll('.view').forEach(s => { s.hidden = s.dataset.view !== v; });
  store.set('view.' + mode, v);
  hideTip();
  window.scrollTo(0, 0);
  document.dispatchEvent(new CustomEvent('cms:view', { detail: v }));
}
function setMode(m) {
  mode = m; store.set('mode', m);
  document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  tabs.forEach(b => { b.hidden = b.dataset.mode !== m || !!b.dataset.sub; });
  const v = store.get('view.' + m);
  setView(MODES[m].includes(v) ? v : MODES[m][0]);
}
const SHORT = { gcmat: 'Materials', gcdes: 'Design', gcman: 'Make', gcref: 'Ref', gfast: 'Fasteners', gstruct: 'Struct.', gmat: 'Materials', gmake: 'Making', gdrive: 'Elements', gqual: 'Quality', gmref: 'Ref', gecir: 'Circuits', gepow: 'Power', geref: 'Ref', grlight: 'Light', grref: 'Ref', ghtr: 'Transfer', ghex: 'Exchangers', gflow: 'Fluids', ghref: 'Ref', garef: 'Ref', gypow: 'Power', gyel: 'Electrical', gymass: 'Mass', gyref: 'Ref', gnsrc: 'Sources', gnref: 'Ref',
  adhesives: 'Adhesive', plies: 'Plies', catalog: 'Prepregs', tooling: 'Tooling', process: 'Cure', laminate: 'Laminate', refc: 'Ref', glc: 'Glossary',
  fasteners: 'Bolts', materials: 'Material', plating: 'Plating', heattreat: 'Heat treat', gdt: 'GD&T', rigging: 'Lifting', sheet: 'Sheet', print3d: '3D print', procx: 'Process', fans: 'Fans & ducts', noise: 'Noise', mould: 'Moulding', linear: 'Linear', infuse: 'Infusion', reliab: 'Reliability', ndt: 'NDT', quality: 'Quality', toolkit: 'Toolkit', units: 'Units', cnc: 'CNC', refm: 'Ref', glm: 'Glossary',
  ebasics: 'Basics', heaters: 'Heaters', cables: 'Cable', power: 'Power', sensors: 'Sensors', diagrams: 'Diagrams', refe: 'Ref', gle: 'Glossary',
  atmos: 'Air', wing: 'Wing', shapes: 'Wing', thrust: 'Thrust', perf: 'Perf.', refa: 'Ref', gla: 'Glossary',
  batt: 'Battery', motors: 'Motor', fuel: 'Fuel', hybrid: 'Hybrid', ebudget: 'Power', mass: 'Mass', mission: 'Mission', sdia: 'Diagrams', refs: 'Ref', gls: 'Glossary',
  wind: 'Wind', hydro: 'Hydro', solar: 'Solar', store: 'Storage', payback: 'Payback', refn: 'Ref', gln: 'Glossary',
  spectrum: 'Spectrum', light: 'Light', infrared: 'IR', uv: 'UV', gamma: 'Gamma', radio: 'Radio', refr: 'Ref', glr: 'Glossary',
  cond: 'Conduction', conv: 'Convection', hx: 'Exchangers', thermo: 'Thermo', psy: 'Air & steam', trans: 'Warm-up', reft: 'Ref', glt: 'Glossary' };
tabs.forEach(b => { b.title = b.textContent; if (SHORT[b.dataset.view] && SHORT[b.dataset.view] !== b.textContent) b.dataset.short = SHORT[b.dataset.view]; b.addEventListener('click', () => { const was = store.get('view.' + mode), g = b.dataset.group, last = g && store.get('sub.' + g), to = g ? (GROUP_OF[last] === g ? last : GROUPS[g][1][0][0]) : b.dataset.view; setView(to); if (was !== to) fadeView(to); }); });
const MSHORT = { composite: 'Comp.', mechanical: 'Mech.', electrical: 'Elec.', aero: 'Aero', systems: 'Sys.', energy: 'Energy', radiation: 'Rad.', heat: 'Therm.' };
document.querySelectorAll('.modes button').forEach(b => { b.title = b.textContent; b.dataset.short = MSHORT[b.dataset.mode]; });
const fadeView = v => { const s = $('#view-' + v); if (!s) return; s.classList.remove('fade-in', 'swipe-l', 'swipe-r'); void s.offsetWidth; s.classList.add('fade-in'); };
// sliding highlight under the selected tab / mode, and short names when the full ones do not fit
const tabBar = $('.tabs'), modeBar = $('.modes');
const indT = el('div', { class: 'tab-ind', 'aria-hidden': 'true' }), indM = el('div', { class: 'tab-ind', 'aria-hidden': 'true' });
tabBar.prepend(indT); modeBar.prepend(indM);
let firstLayout = true;
function layoutTabs() {
  tabBar.classList.remove('compact', 'scrolls');
  const b0 = tabBar.querySelector('button:not([hidden])'); if (b0) tabBar.style.setProperty('--tab-fs', getComputedStyle(b0).fontSize);
  if (tabBar.scrollWidth > tabBar.clientWidth) tabBar.classList.add('compact');
  if (tabBar.scrollWidth > tabBar.clientWidth) tabBar.classList.add('scrolls');
  modeBar.classList.remove('compact', 'scrolls'); const m0 = modeBar.querySelector('button'); if (m0) modeBar.style.setProperty('--tab-fs', getComputedStyle(m0).fontSize);
  if (modeBar.scrollWidth > modeBar.clientWidth) modeBar.classList.add('compact');
  if (modeBar.scrollWidth > modeBar.clientWidth) modeBar.classList.add('scrolls');
  const place = (bar, ind, b) => { if (!b) return; if (firstLayout) ind.classList.add('no-anim'); ind.style.width = b.offsetWidth + 'px'; ind.style.height = b.offsetHeight + 'px'; ind.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`; if (firstLayout) requestAnimationFrame(() => ind.classList.remove('no-anim')); };
  const sel = tabBar.querySelector('button[aria-selected="true"]:not([hidden])');
  place(tabBar, indT, sel); place(modeBar, indM, modeBar.querySelector('button[aria-pressed="true"]'));
  const msel = modeBar.querySelector('button[aria-pressed="true"]'); if (msel && modeBar.classList.contains('scrolls')) modeBar.scrollTo({ left: Math.max(0, msel.offsetLeft - (modeBar.clientWidth - msel.offsetWidth) / 2) });
  if (sel && tabBar.classList.contains('scrolls')) { const l = sel.offsetLeft - (tabBar.clientWidth - sel.offsetWidth) / 2; tabBar.scrollTo({ left: Math.max(0, l) }); }
  if (sel && getComputedStyle(tabBar).flexDirection === 'column') { const tb = $('.topbar'), r = sel.getBoundingClientRect(), R = tb.getBoundingClientRect(); if (r.bottom > R.bottom || r.top < R.top) tb.scrollTo({ top: tb.scrollTop + r.top - R.top - R.height / 2 }); } // side bar in landscape
  firstLayout = false;
}
new ResizeObserver(() => layoutTabs()).observe(tabBar.parentElement);
document.addEventListener('cms:view', () => layoutTabs());
document.fonts?.ready.then(() => layoutTabs());
// swipe left / right on the page to move to the next / previous tab in this section
{
  let sx = 0, sy = 0, st = 0, ok = false;
  const NO = 'input, textarea, select, canvas, .table-wrap, .chart-wrap, .no-swipe, dialog, [contenteditable]';
  const scrollsX = n => { for (; n && n !== document.body; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false; };
  const main = $('main');
  main.addEventListener('touchstart', e => { const t = e.touches[0]; ok = e.touches.length === 1 && !e.target.closest(NO) && !scrollsX(e.target); sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  main.addEventListener('touchend', e => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.5 || Date.now() - st > 700 || getSelection().toString()) return;
    const list = MODES[mode], cur = list.indexOf(store.get('view.' + mode)), nx = cur + (dx < 0 ? 1 : -1);
    if (nx < 0 || nx >= list.length) return;
    setView(list[nx]);
    const v = $('#view-' + list[nx]); v.classList.remove('swipe-l', 'swipe-r', 'fade-in'); void v.offsetWidth; v.classList.add(dx < 0 ? 'swipe-l' : 'swipe-r');
  }, { passive: true });
}
document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => { if (b.dataset.mode !== mode) { setMode(b.dataset.mode); fadeView(store.get('view.' + mode)); } }));

// ---------- sheet ----------
const sheet = $('#sheet');
$('#sheet-close').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
function openSheet(...content) { $('#sheet-content').replaceChildren(...content); sheet.showModal(); }

// =====================================================================
// ADHESIVES
// =====================================================================
const AXES = [
  { key: 'lapShear_MPa', label: 'Lap shear', unit: 'MPa', min: 0, max: 40, scale: 'lin', better: 'high', show: v => fmt(v) + ' MPa' },
  { key: 'peel_Nmm', label: 'Peel', unit: 'N/mm', min: 0, max: 16, scale: 'lin', better: 'high', show: v => fmt(v) + ' N/mm' },
  { key: 'elongation_pct', label: 'Elongation', unit: '%', min: 0.5, max: 100, scale: 'log', better: 'high', show: v => fmt(v) + ' %' },
  { key: 'handlingTime_h', label: 'Speed', unit: 'time to handle', range: '3 s – 24 h, log', min: 0.001, max: 24, scale: 'log', better: 'low', show: fmtHours },
  { key: 'tg_C', label: 'Heat resistance', unit: 'Tg °C', range: 'Tg 20–160 °C', min: 20, max: 160, scale: 'lin', better: 'high', show: v => fmt(v, 0) + ' °C' },
];
const AXIS_RANGE = a => a.range ? a.range : a.scale === 'log' ? `${a.min}–${a.max} ${a.unit === 'time to handle' ? 'h' : a.unit}, log` : `${a.min}–${a.max} ${a.unit}`;
const PROP_LABEL = {
  lapShear_MPa: 'Lap shear (pentagon)', lapShearLow_MPa: 'Lap shear, cold', lapShearHot_MPa: 'Lap shear, hot', lapShearTDS_MPa: 'Lap shear (full TDS)',
  lapShearAl_MPa: 'Lap shear, aluminium', peel_Nmm: 'Peel (pentagon)', tPeel_Nmm: 'T-peel', elongation_pct: 'Elongation',
  workLife_min: 'Work life', handlingTime_h: 'Handling / fixture time', tg_C: 'Glass transition (Tg)', serviceTempMax_C: 'Max service temperature', serviceTempMin_C: 'Min service temperature', hotStrengthHalf_C: 'Strength halves at',
};
function score(axis, v) {
  if (v == null) return null;
  let t = axis.scale === 'log'
    ? (Math.log(v) - Math.log(axis.min)) / (Math.log(axis.max) - Math.log(axis.min))
    : (v - axis.min) / (axis.max - axis.min);
  t = clamp(t, 0, 1);
  return axis.better === 'low' ? 1 - t : t;
}
const adhOpt = { est: store.get('adh.est', true) };
const prop = (a, key) => { const p = a.properties?.[key]; return p && (!p.estimate || adhOpt.est) ? p : null; };
const val = (a, key) => prop(a, key)?.value ?? null;
const isEst = (a, key) => !!prop(a, key)?.estimate;
const CONF = { derived: 'read from its data sheet', modelled: 'modelled from its data sheet', peer: 'from similar adhesives', generic: 'typical for its chemistry' };
const estNote = p => `Estimate, ${CONF[p.confidence] || p.confidence}: ${p.basis}`;

let ADH = [], SOURCES_A = {};
const adhState = {
  q: '', brand: 'All', chem: 'All',
  sel: store.get('adh.sel', null),
  w: store.get('adh.w', Object.fromEntries(AXES.map(a => [a.key, 2]))),
};
const brandOf = a => a.imported ? 'Mine' : a.brand === 'Henkel' ? 'Loctite' : a.brand === 'Huntsman' ? 'Araldite' : '3M';
const chemOf = a => (a.chemistry || '').split(' ')[0];

function matchScore(a) {
  let s = 0, w = 0, n = 0, e = 0;
  for (const ax of AXES) {
    const sc = score(ax, val(a, ax.key));
    if (sc == null) continue;
    n++; if (isEst(a, ax.key)) e++;
    s += sc * adhState.w[ax.key]; w += adhState.w[ax.key];
  }
  return { score: w ? s / w : null, n, e };
}

function miniRadar(a) {
  const R = 20, c = 24, n = AXES.length;
  const svg = sv('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' });
  const pt = (i, r) => [c + r * Math.cos(-Math.PI / 2 + i * 2 * Math.PI / n), c + r * Math.sin(-Math.PI / 2 + i * 2 * Math.PI / n)];
  svg.append(sv('polygon', { points: AXES.map((_, i) => pt(i, R).join(',')).join(' '), fill: 'none', stroke: '#3a3f47', 'stroke-width': 1 }));
  const pts = AXES.map((ax, i) => pt(i, R * (score(ax, val(a, ax.key)) ?? 0)).join(','));
  svg.append(sv('polygon', { points: pts.join(' '), fill: 'rgba(51,140,237,.35)', stroke: '#338ced', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }));
  return svg;
}

function renderAdhFilters() {
  const brands = ['All', '3M', 'Araldite', 'Loctite', ...(ADH.some(a => a.imported) ? ['Mine'] : [])];
  $('#adh-brands').replaceChildren(...brands.map(b => el('button', { class: 'chip', 'aria-pressed': String(adhState.brand === b), text: b,
    onclick: () => { adhState.brand = b; renderAdhFilters(); renderAdhList(); } })));
  const chems = ['All', ...new Set(ADH.map(chemOf).filter(Boolean))];
  $('#adh-chem').replaceChildren(...chems.map(c => el('button', { class: 'chip', 'aria-pressed': String(adhState.chem === c), text: c,
    onclick: () => { adhState.chem = c; renderAdhFilters(); renderAdhList(); } })));
}

function renderAdhList() {
  const q = adhState.q.toLowerCase();
  let items = ADH.filter(a =>
    (adhState.brand === 'All' || brandOf(a) === adhState.brand) &&
    (adhState.chem === 'All' || chemOf(a) === adhState.chem) &&
    (!q || `${a.brand} ${a.series} ${a.product} ${a.chemistry} ${a.notes || ''}`.toLowerCase().includes(q)));
  items = items.map(a => ({ a, m: a.status === 'collected' ? matchScore(a) : { score: null, n: 0 } }))
    .sort((x, y) => (y.m.score ?? -1) - (x.m.score ?? -1));
  $('#adh-count').textContent = `${items.length} adhesives`;
  $('#adh-list').replaceChildren(...items.map(({ a, m }) => {
    const idx = adhState.sel.indexOf(a.id);
    const pending = a.status !== 'collected';
    const li = el('li', { class: 'item' + (idx >= 0 ? ' sel' : '') + (pending ? ' pending' : ''), tabindex: pending ? null : 0, role: 'button',
      'aria-pressed': String(idx >= 0),
      onclick: e => { if (e.target.closest('.info')) return; if (!pending) toggleAdh(a.id); },
      onkeydown: e => { if ((e.key === 'Enter' || e.key === ' ') && !pending) { e.preventDefault(); toggleAdh(a.id); } } },
      pending ? el('div') : miniRadar(a),
      el('div', {}, el('div', { class: 'name', text: `${a.series} ${a.product}` }),
        el('div', { class: 'meta', text: pending ? `${a.brand} · data sheet still needed` : `${a.brand} · ${a.chemistry} · ${a.form}` })),
      pending ? el('span') : null,
      pending ? el('button', { class: 'info', 'aria-label': 'Details', text: 'i', onclick: () => openAdhSheet(a) })
        : el('div', { class: 'score' }, el('b', { text: m.score == null ? '–' : fmt(m.score * 100, 0) }), m.e ? `${m.n - m.e} data + ${m.e} est.` : `${m.n}/5 axes`),
      pending ? null : el('button', { class: 'info', 'aria-label': `Details for ${a.product}`, text: 'i', onclick: () => openAdhSheet(a) }));
    if (idx >= 0) li.style.setProperty('--sel', SERIES[idx]);
    return li;
  }));
}

function toggleAdh(id) {
  const i = adhState.sel.indexOf(id);
  if (i >= 0) adhState.sel.splice(i, 1);
  else { if (adhState.sel.length >= 3) adhState.sel.shift(); adhState.sel.push(id); }
  store.set('adh.sel', adhState.sel);
  renderAdh();
}

function renderRadar() {
  const svg = $('#adh-radar');
  const W = 600, H = 470, cx = 300, cy = 245, R = 160, n = AXES.length;
  const ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
  const pt = (i, r) => [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))];
  svg.replaceChildren();
  for (const f of [0.25, 0.5, 0.75, 1]) {
    svg.append(sv('polygon', { points: AXES.map((_, i) => pt(i, R * f).join(',')).join(' '), fill: 'none', stroke: 'var(--grid)', 'stroke-width': f === 1 ? 1.2 : 0.8 }));
  }
  AXES.forEach((ax, i) => {
    const [x, y] = pt(i, R);
    svg.append(sv('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: 'var(--grid)', 'stroke-width': 0.8 }));
    const [lx, ly] = pt(i, R + 26);
    const c = Math.cos(ang(i));
    const anchor = Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end';
    const dy = Math.sin(ang(i)) < -0.5 ? -14 : 0;
    svg.append(sv('text', { x: lx, y: ly + dy, 'text-anchor': anchor, fill: 'var(--text-primary)', 'font-size': 15, 'font-weight': 600, text: ax.label }));
    svg.append(sv('text', { x: lx, y: ly + dy + 17, 'text-anchor': anchor, fill: 'var(--text-secondary)', 'font-size': 12, text: AXIS_RANGE(ax) + (ax.better === 'low' ? ' (shorter = out)' : '') }));
  });
  const sel = adhState.sel.map(id => ADH.find(a => a.id === id)).filter(Boolean);
  if (!sel.length) {
    svg.append(sv('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 15, text: 'Tap adhesives in the list to compare' }));
  }
  sel.forEach((a, si) => {
    const color = SERIES[si];
    const pts = AXES.map((ax, i) => pt(i, R * (score(ax, val(a, ax.key)) ?? 0)));
    svg.append(sv('polygon', { points: pts.map(p => p.join(',')).join(' '), fill: color, 'fill-opacity': 0.12, stroke: 'none' }));
    // edges: dashed when either end has no data
    AXES.forEach((ax, i) => {
      const j = (i + 1) % n;
      const missing = val(a, ax.key) == null || val(a, AXES[j].key) == null;
      svg.append(sv('line', { x1: pts[i][0], y1: pts[i][1], x2: pts[j][0], y2: pts[j][1], stroke: color, 'stroke-width': 2,
        'stroke-dasharray': missing ? '5 5' : null, 'stroke-linecap': 'round' }));
    });
    AXES.forEach((ax, i) => {
      const v = val(a, ax.key);
      const [x, y] = pts[i];
      const est = isEst(a, ax.key);
      if (v != null) svg.append(est
        ? sv('circle', { cx: x, cy: y, r: 5, fill: 'var(--surface-1)', stroke: color, 'stroke-width': 2.5 })
        : sv('circle', { cx: x, cy: y, r: 5, fill: color, stroke: 'var(--surface-1)', 'stroke-width': 2 }));
      const shown = v == null ? 'No data' : (est ? '≈ ' : '') + ax.show(v);
      const hit = sv('circle', { cx: x, cy: y, r: 14, fill: 'transparent', tabindex: 0, 'aria-label': `${a.product} ${ax.label}: ${shown}${est ? ' (estimate)' : ''}` });
      const show = e => showTip(e.clientX ? e : { clientX: hit.getBoundingClientRect().x, clientY: hit.getBoundingClientRect().y }, [
        el('div', { class: 'tv', text: shown }),
        el('div', { class: 'tl' }, el('span', { class: 'tk', style: `border-color:${color}` }), `${a.series} ${a.product} · ${ax.label}`),
        est ? el('div', { class: 'tl', text: `Estimate, ${CONF[prop(a, ax.key).confidence]}` }) : null]);
      hit.addEventListener('pointerenter', show); hit.addEventListener('pointerdown', show);
      hit.addEventListener('pointerleave', hideTip); hit.addEventListener('focus', show); hit.addEventListener('blur', hideTip);
      svg.append(hit);
    });
  });
  $('#adh-legend').replaceChildren(...sel.map((a, i) => el('span', { class: 'key' },
    el('i', { style: `border-color:${SERIES[i]}` }), `${a.series} ${a.product}`,
    el('button', { 'aria-label': `Remove ${a.product}`, text: '✕', onclick: () => toggleAdh(a.id) }))));
}

const wTxt = v => v <= 0 ? 'off' : (+v).toFixed(1); // priority weight 0–3, slides smoothly
function renderWeights() {
  $('#adh-weights').replaceChildren(...AXES.map(ax => {
    const out = el('output', { text: wTxt(adhState.w[ax.key]) });
    const r = el('input', { type: 'range', min: 0, max: 3, step: 0.05, value: adhState.w[ax.key], 'aria-label': `${ax.label} weight`,
      oninput: e => { adhState.w[ax.key] = +e.target.value; out.textContent = wTxt(+e.target.value); store.set('adh.w', adhState.w); renderAdhList(); } });
    return el('div', { class: 'weight' }, el('span', { text: ax.label }), r, out);
  }));
}
$('#adh-reset').addEventListener('click', () => { AXES.forEach(a => adhState.w[a.key] = 2); store.set('adh.w', adhState.w); renderWeights(); renderAdhList(); });

function renderAdhTable() {
  const sel = adhState.sel.map(id => ADH.find(a => a.id === id)).filter(Boolean);
  const t = $('#adh-table');
  if (!sel.length) { t.replaceChildren(el('tbody', {}, el('tr', {}, el('td', { class: 'na', text: 'Select adhesives to compare.' })))); return; }
  const head = el('tr', {}, el('th', { text: 'Property' }), ...sel.map((a, i) => el('th', {}, el('span', { class: 'swatch', style: `border-color:${SERIES[i]}` }),
    el('button', { class: 'link', text: `${a.series} ${a.product}`, onclick: () => openAdhSheet(a) }))));
  const rows = [];
  for (const ax of AXES) {
    const vals = sel.map(a => val(a, ax.key));
    const present = vals.filter(v => v != null);
    const best = present.length > 1 ? (ax.better === 'low' ? Math.min(...present) : Math.max(...present)) : null;
    rows.push(el('tr', {}, el('th', { text: `${ax.label} (${ax.unit})` }), ...sel.map((a, i) => {
      const p = prop(a, ax.key);
      const cls = vals[i] == null ? 'na' : [vals[i] === best ? 'best' : '', p.estimate ? 'est' : ''].join(' ').trim();
      return el('td', {}, el('div', { class: cls, text: vals[i] == null ? 'no data' : (p.estimate ? '≈ ' : '') + ax.show(vals[i]) }),
        p ? el('div', { class: 'cond', style: 'color:var(--text-secondary);font-size:12px', text: p.estimate ? estNote(p) : p.conditions }) : null);
    })));
  }
  const extra = [['workLife_min', v => fmt(v) + ' min'], ['lapShearHot_MPa', v => fmt(v) + ' MPa'], ['tPeel_Nmm', v => fmt(v) + ' N/mm'],
    ['hotStrengthHalf_C', v => fmt(v, 0) + ' °C'], ['serviceTempMax_C', v => fmt(v, 0) + ' °C'], ['serviceTempMin_C', v => fmt(v, 0) + ' °C']];
  for (const [k, f] of extra) {
    if (!sel.some(a => a.properties[k])) continue;
    rows.push(el('tr', {}, el('th', { text: PROP_LABEL[k] }), ...sel.map(a => {
      const p = a.properties[k];
      return el('td', {}, el('div', { class: p ? '' : 'na', text: p ? f(p.value) : '–' }), p ? el('div', { style: 'color:var(--text-secondary);font-size:12px', text: p.conditions }) : null);
    })));
  }
  rows.push(el('tr', {}, el('th', { text: 'Chemistry / form' }), ...sel.map(a => el('td', { text: `${a.chemistry} · ${a.form}` }))));
  t.replaceChildren(el('thead', {}, head), el('tbody', {}, rows));
}

// Data age: data sheets older than 3 years get a flag to check for a newer revision.
function dataAge(rev) {
  const y = String(rev || '').match(/(19|20)\d\d/g); if (!y) return null;
  const year = Math.max(...y.map(Number)), age = new Date().getFullYear() - year;
  return age > 3 ? el('span', { class: 'age-flag', title: 'Check the manufacturer for a newer revision', text: `${age} years old: check for a newer revision` }) : el('span', { class: 'age-ok', text: `${year}` });
}
function srcLine(s) {
  if (!s) return null;
  return el('div', { class: 'meta' }, `${s.title} (${s.revision}) · ${s.host} `, dataAge(s.revision), s.url ? el('span', {}, ' · ', el('a', { href: s.url, target: '_blank', rel: 'noopener', text: 'open PDF' })) : null);
}

// ---------- info-sheet graphs: cure speed against temperature, strength against test temperature, stress–strain ----------
const CURVES = fetch('data/adhesive_curves.json').then(r => r.json()).catch(() => ({ cure: {}, tensile: {} }));
const fmtMin = m => m < 1 ? '<1 min' : m < 60 ? `${fmt(m, 0)} min` : m < 1440 ? `${fmt(m / 60, m < 600 ? 1 : 0)} h` : m >= 10080 && m < 10081 ? '1 week' : `${fmt(m / 1440, 1)} d`;
const tempOf = c => { const m = /(?:at|@)\s*(-?\d+)\s*°?\s*C/i.exec(c || ''); return m ? +m[1] : null; };
function graphBlock(title, legendNote) {
  const svg = sv('svg', { role: 'img', 'aria-label': title });
  const wrap = el('div', { class: 'sheet-graph' }, el('h4', { text: title }), el('div', { class: 'chart-wrap' }, svg));
  return { svg, wrap, add: (...n) => wrap.append(...n) };
}
function adhGraphs(a) {
  const box = el('div', { class: 'sheet-graphs' });
  CURVES.then(C => {
    const U = window.CMS.ui, kids = [];
    // 1. cure speed
    const cure = C.cure[a.id], ca = /cyanoacrylate/i.test(a.chemistry || '');
    const hp = a.properties.handlingTime_h;
    if (cure) {
      const g = graphBlock('Cure speed against temperature');
      const leg = U.lineChart(g.svg, [{ pts: cure.temps.map((T, i) => [T, cure.t1[i]]), label: 'to 1 MPa lap shear', marks: true }, { pts: cure.temps.map((T, i) => [T, cure.t10[i]]), label: 'to 10 MPa lap shear', marks: true }],
        { xlab: 'Cure temperature (°C)', ylab: 'Time (log scale)', logy: true, yfmt: fmtMin, yticks: [1, 10, 60, 600, 1440, 10080], H: 230 });
      g.add(leg, el('p', { class: 'note', text: `Data sheet table "typical times to minimum shear strength". ${cure.note || ''} Time to full properties is longer: follow the data sheet's recommended cure.` }), srcLine(SOURCES_A[cure.source]));
      kids.push(g.wrap);
    }
    const bld = (C.build || {})[a.id];
    if (bld) {
      const g = graphBlock('Strength build-up with time at each cure temperature');
      // colour follows temperature: one hue, darker = cooler (5-step ramp, spread evenly over the curves shown)
      const n = bld.curves.length, ser = bld.curves.map((c, i) => ({ pts: c.pts, label: `${c.T} °C`, color: `var(--heat-${n === 1 ? 3 : 5 - Math.round(i * 4 / (n - 1))})` }));
      const leg = U.lineChart(g.svg, ser, { xlab: 'Cure time (log scale)', ylab: '% of full strength', unit: '%', logx: true, xlo: 1, xhi: Math.max(...bld.curves.map(c => c.pts[c.pts.length - 1][0])) > 10080 ? 43200 : 10080,
        xticks: [1, 5, 10, 30, 60, 180, 360, 1440, 4320, 10080, 43200], xfmt: m => ({ 1: '1 min', 5: '5 min', 10: '10 min', 30: '30 min', 60: '1h', 180: '3h', 360: '6h', 1440: '24h', 4320: '3d', 10080: '1wk', 43200: '1mth' })[m] || fmtMin(m), yfmt: v => `${fmt(v, 0)}%`,
        ylo: 0, yhi: bld.ymax, H: 240, hlines: [{ y: 100, label: 'full room-temperature strength', color: 'var(--text-secondary)' }] });
      g.add(leg || el('div', { class: 'legend th-legend' }, el('span', {}, el('i', { class: 'swatch', style: `border-color:${ser[0].color}` }), ser[0].label)),
        el('p', { class: 'note', text: `Read from the data sheet's "cure speed vs time/temperature" graph by tracing the plotted lines (scripts/digitise_cure.py): approximate, good to a few % and about ±10% in time. Lap shears on ${bld.basis}. Over 100% means the heat cure ends stronger than the room-temperature reference.` }),
        srcLine(SOURCES_A[bld.source]));
      kids.push(g.wrap);
    } else if (!cure && hp && !hp.estimate && !ca) {
      const T0 = tempOf(hp.conditions) ?? 23, t0 = hp.value * 60, temps = [10, 15, 23, 30, 40, 50, 60, 70, 80].filter(T => T >= 10);
      const g = graphBlock('Cure speed against temperature (estimate)');
      const leg = U.lineChart(g.svg, [{ pts: temps.map(T => [T, t0 * 2 ** (-(T - T0) / 10)]), label: 'estimated time to handling / fixture strength', dash: '6 4' }],
        { xlab: 'Cure temperature (°C)', ylab: 'Time (log scale)', logy: true, yfmt: fmtMin, yticks: [1, 10, 60, 600, 1440, 10080], H: 210, points: [{ x: T0, y: t0, label: `data sheet: ${fmtMin(t0)} at ${T0} °C` }] });
      g.add(leg, el('p', { class: 'note', text: 'Only the room-temperature point is from the data sheet. The curve assumes the cure rate doubles for every 10 °C rise, a common rule of thumb for 2-part epoxies, acrylics and polyurethanes: real behaviour varies by product, and some must not be heated. Check the data sheet before heat-curing.' }));
      kids.push(g.wrap);
    }
    // 2. strength against test temperature
    const pts = ['lapShearLow_MPa', 'lapShear_MPa', 'lapShearHot_MPa'].map(k => a.properties[k]).filter(p => p && !p.estimate && /tested at/i.test(p.conditions)).map(p => [tempOf(p.conditions), p.value]).filter(p => p[0] != null).sort((x, y) => x[0] - y[0]);
    const half = a.properties.hotStrengthHalf_C;
    if (pts.length >= 2) {
      const g = graphBlock('Lap shear against test temperature');
      const tg = a.properties.tg_C;
      g.add(U.lineChart(g.svg, [{ pts, label: 'Overlap shear', marks: true }], { xlab: 'Test temperature (°C)', ylab: 'Lap shear (MPa)', unit: 'MPa', H: 210, ylo: 0, marks: tg ? [{ x: tg.value, label: `Tg ${tg.estimate ? '≈ ' : ''}${fmt(tg.value)} °C` }] : [], xlo: Math.min(pts[0][0], tg ? tg.value : 1e9) - 5, xhi: Math.max(pts[pts.length - 1][0], tg ? tg.value : -1e9) + 5 }),
        el('p', { class: 'note', text: `Points from the data sheet (${a.properties.lapShear_MPa?.conditions?.split(',')[0] || 'overlap shear'}); straight lines between them are only a guide.` }));
      kids.push(g.wrap);
    } else if (half && !half.estimate) {
      const g = graphBlock('Strength retention when hot');
      g.add(U.lineChart(g.svg, [{ pts: [[22, 100], [half.value, 50]], label: 'Strength tested hot', marks: true, dash: '6 4' }], { xlab: 'Test temperature (°C)', ylab: 'Strength (% of 22 °C)', unit: '%', H: 200, ylo: 0, yhi: 110, xlo: 0, xhi: Math.max(150, half.value + 20) }),
        el('p', { class: 'note', text: `The data sheet gives the temperature at which strength falls to half its room-temperature value (${fmt(half.value)} °C). The line between the two points is only a guide: the real curve is not straight.` }));
      kids.push(g.wrap);
    }
    // 3. stress–strain
    const t = C.tensile[a.id];
    if (t) {
      const g = graphBlock('Tensile stress–strain (bulk adhesive)'), curve = U.stressStrain(t);
      const p = [{ x: t.eu, y: t.su, label: `break ${fmt(t.su)} MPa at ${t.euMore ? '>' : ''}${fmt(t.eu)}%`, a: 'end' }];
      if (t.sy) p.push({ x: t.ey, y: t.sy, label: `yield ${fmt(t.sy)} MPa at ${fmt(t.ey)}%` });
      g.add(U.lineChart(g.svg, [{ pts: curve, label: 'Idealised curve' }], { xlab: 'Strain (%)', ylab: 'Stress (MPa)', unit: 'MPa', H: 220, ylo: 0, xlo: 0, points: p }),
        el('div', { class: 'tiles', style: 'margin-top:8px' }, [['Tensile strength', fmt(t.su), 'MPa'], ['Modulus', fmt(t.E, 0), 'MPa'], ['Elongation', `${t.euMore ? '>' : ''}${fmt(t.eu)}`, '%']].map(([k, v, u]) => el('div', { class: 'tile' }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, el('small', { text: u }))))),
        el('p', { class: 'note', text: `${t.cond}. The data sheet gives these points, not a full curve: the line starts at the tensile modulus and passes through them. Bulk tensile values describe the adhesive itself, not a bonded joint.` }), srcLine(SOURCES_A[t.source]));
      kids.push(g.wrap);
    }
    if (!kids.length) kids.push(el('p', { class: 'note', text: 'No cure-speed, temperature or stress–strain data in this data sheet.' }));
    box.replaceChildren(...kids);
  });
  return box;
}
function openAdhSheet(a) {
  const props = Object.entries(a.properties || {});
  const used = [...new Set(props.map(([, p]) => p.source).filter(Boolean))];
  openSheet(
    el('h3', { text: `${a.brand} ${a.series} ${a.product}` }),
    el('div', { class: 'meta', text: [a.chemistry, a.form, a.variant].filter(Boolean).join(' · ') }),
    a.notes ? el('p', { class: 'note', text: a.notes }) : null,
    a.status === 'collected' ? adhGraphs(a) : null,
    props.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'data' },
      el('thead', {}, el('tr', {}, el('th', { text: 'Property' }), el('th', { text: 'Value' }), el('th', { text: 'Conditions' }))),
      el('tbody', {}, props.map(([k, p]) => el('tr', {}, el('td', { text: PROP_LABEL[k] || k }),
        el('td', { class: 'num' + (p.estimate ? ' est' : ''), text: (p.estimate ? '≈ ' : '') + (k === 'handlingTime_h' ? fmtHours(p.value) : `${fmt(p.value)} ${p.unit === 'C' ? '°C' : p.unit}`) }),
        el('td', { class: 'cond', text: p.estimate ? estNote(p) : p.conditions })))))) : el('p', { class: 'note', text: 'No values collected yet: the data sheet is still needed.' }),
    el('h4', { text: 'Sources', style: 'margin:16px 0 4px' }),
    ...used.map(s => srcLine(SOURCES_A[s])),
    el('p', { class: 'note', text: 'Typical manufacturer values, not for specification. Confirm against the current data sheet before design use.' }));
}

function renderAdh() { renderAdhList(); renderRadar(); renderAdhTable(); }
$('#adh-est').checked = adhOpt.est;
$('#adh-est').addEventListener('change', e => { adhOpt.est = e.target.checked; store.set('adh.est', adhOpt.est); renderAdh(); });
$('#adh-import').addEventListener('click', () => window.CMS.tds?.open('adh'));
$('#cat-import').addEventListener('click', () => window.CMS.tds?.open('ply'));
$('#adh-search').addEventListener('input', e => { adhState.q = e.target.value; renderAdhList(); });

// =====================================================================
// PLY BUILDER (classical lamination theory)
// =====================================================================
let PLIES = [], SOURCES_P = {};
const plyState = {
  mat: store.get('ply.mat', null), angle: 0,
  stack: store.get('ply.stack', null), sym: store.get('ply.sym', true),
  loads: store.get('ply.loads', { Nx: 100, Ny: 0, Nxy: 0, Mx: 0, My: 0, Mxy: 0 }),
  crit: store.get('ply.crit', 'tsaiwu'),
  T: store.get('ply.T', 23),
};
// Hot properties: matrix-dominated lamina values fall as the temperature approaches Tg.
// Chamis' empirical retention F = √((Tg − T)/(Tg − T0)), T0 = 23 °C, applied to E2, G12, Yt, Yc, S12 and Xc (matrix-supported).
const plyTg = p => p.tgDry_C || p.custom?.resinObj?.tgOnsetMax_C || null;
function retention(p, T) { const Tg = plyTg(p) || 120; return T <= 23 ? 1 : Math.sqrt(Math.max(0, (Tg - T) / (Tg - 23))); }
function lamAt(p, T) {
  const F = Math.max(0.02, retention(p, T)), L = p.lamina;
  return { ...L, E2_GPa: L.E2_GPa * F, G12_GPa: L.G12_GPa * F, Yt_MPa: L.Yt_MPa * F, Yc_MPa: L.Yc_MPa * F, S12_MPa: L.S12_MPa * F, Xc_MPa: L.Xc_MPa * F };
}
const matById = id => PLIES.find(p => p.id === id);
const shortName = p => p.custom ? p.custom.name : `${p.resinSystem} ${p.reinforcement.fibre} ${p.reinforcement.form.split(' ')[0]}`;

function plyThickness(p) {
  if (p.custom) return { t: p.curedPlyThickness_mm, how: `calculated from ${fmt(p.reinforcement.faw_gsm, 0)} gsm, ${fmt(p.resinContent_wt_pct, 1)}% resin and densities` };
  if (p.curedPlyThickness_mm) return { t: p.curedPlyThickness_mm, how: 'measured (TDS)' };
  const r = p.reinforcement, vf = p.fibreVolume_pct?.value;
  if (r.faw_gsm && r.fibreDensity_gcc && vf) return { t: r.faw_gsm / (r.fibreDensity_gcc * 1000 * vf / 100), how: `FAW / (ρf·Vf) at ${vf}% Vf (${p.fibreVolume_pct.basis})` };
  return { t: null, how: 'not available' };
}
function plyArealMass(p, t) { // cured g/m2
  const r = p.reinforcement;
  if (p.resinContent_wt_pct) return { m: r.faw_gsm / (1 - p.resinContent_wt_pct / 100), how: 'FAW / (1 − resin content)' };
  if (p.resinDensity_gcc && r.fibreDensity_gcc && t) {
    const vf = r.faw_gsm / (r.fibreDensity_gcc * 1000 * t);
    return { m: r.faw_gsm + p.resinDensity_gcc * 1000 * t * (1 - vf), how: 'FAW + resin filling the cured ply (no voids)' };
  }
  return { m: null, how: '' };
}

// Ply thermal expansion (1/K) from micromechanics: no prepreg data sheet here gives CTE, so this is an estimate.
// Fibre: axial modulus Ef (GPa), axial and transverse CTE (µm/m·K, published for T300/T700/IM7/AS4; others assumed),
// transverse modulus Ef2, Poisson. Matrix: cured epoxy Em 3.2 GPa, αm 55 µm/m·K, νm 0.35.
const FIBRE_CTE = {
  T300: [230, -0.41, 7, 15, 0.2], T700: [230, -0.38, 7, 15, 0.2], HTS: [240, -0.1, 7, 15, 0.2], HTS40: [240, -0.1, 7, 15, 0.2],
  TR50S: [240, -0.4, 7, 15, 0.2], IM7: [276, -0.64, 7, 15, 0.2], AS4C: [231, -0.63, 7, 15, 0.2], 'E-glass': [73, 5.0, 5.0, 73, 0.22] };
const MATRIX = { Em: 3.2, am: 55, vm: 0.35 };
function plyCTE(p) {
  const f = p.reinforcement.fibre, F = FIBRE_CTE[f] || (/glass/i.test(f) ? FIBRE_CTE['E-glass'] : FIBRE_CTE.T300);
  let vf = p.fibreVolume_pct?.value / 100;
  if (!vf && p.curedPlyThickness_mm && p.reinforcement.faw_gsm) vf = p.reinforcement.faw_gsm / (p.reinforcement.fibreDensity_gcc * 1000 * p.curedPlyThickness_mm);
  if (!vf) vf = /glass/i.test(f) ? 0.5 : 0.55;
  const [Ef, af1, af2, Ef2, vf_] = F, { Em, am, vm } = MATRIX, Vm = 1 - vf;
  const E1 = Ef * vf + Em * Vm, a1 = (Ef * af1 * vf + Em * am * Vm) / E1;
  const xi = 2, eta = (Ef2 / Em - 1) / (Ef2 / Em + xi), E2 = Em * (1 + xi * eta * vf) / (1 - eta * vf);
  const v12 = vf_ * vf + vm * Vm, a2 = (1 + vf_) * af2 * vf + (1 + vm) * am * Vm - a1 * v12; // Schapery
  const woven = !/UD/i.test(p.reinforcement.form);
  if (woven) { const a = (E1 * a1 + E2 * a2) / (E1 + E2); return { a1: a, a2: a, woven, vf }; } // balanced 0/90 equivalent
  return { a1, a2, woven, vf };
}
function Qmat(L) { // MPa
  const E1 = L.E1_GPa * 1000, E2 = L.E2_GPa * 1000, G = L.G12_GPa * 1000, v12 = L.v12, v21 = v12 * E2 / E1, d = 1 - v12 * v21;
  return { Q11: E1 / d, Q22: E2 / d, Q12: v12 * E2 / d, Q66: G };
}
function Qbar(Q, deg) {
  const t = deg * Math.PI / 180, m = Math.cos(t), n = Math.sin(t), m2 = m * m, n2 = n * n;
  const { Q11, Q22, Q12, Q66 } = Q;
  return [
    [Q11 * m2 * m2 + 2 * (Q12 + 2 * Q66) * m2 * n2 + Q22 * n2 * n2, (Q11 + Q22 - 4 * Q66) * m2 * n2 + Q12 * (m2 * m2 + n2 * n2), (Q11 - Q12 - 2 * Q66) * m2 * m * n + (Q12 - Q22 + 2 * Q66) * m * n2 * n],
    [0, Q11 * n2 * n2 + 2 * (Q12 + 2 * Q66) * m2 * n2 + Q22 * m2 * m2, (Q11 - Q12 - 2 * Q66) * m * n2 * n + (Q12 - Q22 + 2 * Q66) * m2 * m * n],
    [0, 0, (Q11 + Q22 - 2 * Q12 - 2 * Q66) * m2 * n2 + Q66 * (m2 * m2 + n2 * n2)],
  ].map((r, i, M) => r.map((v, j) => j < i ? M[j][i] : v));
}
function solve(M, b) { // Gaussian elimination with partial pivoting
  const n = b.length, A = M.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r, i) => r[n] / r[i]);
}
function inv3(M) { return [0, 1, 2].map(j => solve(M, [0, 1, 2].map(i => +(i === j)))).reduce((acc, col, j) => { col.forEach((v, i) => { acc[i][j] = v; }); return acc; }, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]); }

function fullStack() {
  const base = plyState.stack.map(s => ({ ...s }));
  return plyState.sym ? base.concat(base.slice().reverse().map(s => ({ ...s, mirror: true }))) : base;
}

function analyse() {
  const layers = fullStack().map(s => {
    const p = matById(s.mat);
    return { ...s, p, t: p ? plyThickness(p).t : null };
  }).filter(l => l.p && l.t && l.p.status === 'complete');
  if (!layers.length) return null;
  const h = layers.reduce((s, l) => s + l.t, 0);
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = A.map(r => r.slice()), D = A.map(r => r.slice());
  let z = -h / 2;
  for (const l of layers) {
    l.z0 = z; l.z1 = z + l.t; z = l.z1;
    l.lam = lamAt(l.p, plyState.T); l.Q = Qmat(l.lam); l.Qb = Qbar(l.Q, l.angle);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      A[i][j] += l.Qb[i][j] * (l.z1 - l.z0);
      B[i][j] += l.Qb[i][j] * (l.z1 ** 2 - l.z0 ** 2) / 2;
      D[i][j] += l.Qb[i][j] * (l.z1 ** 3 - l.z0 ** 3) / 3;
    }
  }
  const a = inv3(A), d = inv3(D);
  // laminate CTE: alpha = A^-1 · Σ Qbar·alpha_ply(θ)·t  (free expansion, per kelvin)
  const NT = [0, 0, 0];
  for (const l of layers) {
    const c = plyCTE(l.p), t = l.angle * Math.PI / 180, m = Math.cos(t), n = Math.sin(t);
    const ax = [c.a1 * m * m + c.a2 * n * n, c.a1 * n * n + c.a2 * m * m, 2 * (c.a1 - c.a2) * m * n];
    for (let i = 0; i < 3; i++) NT[i] += (l.Qb[i][0] * ax[0] + l.Qb[i][1] * ax[1] + l.Qb[i][2] * ax[2]) * l.t;
  }
  const cte = [0, 1, 2].map(i => a[i][0] * NT[0] + a[i][1] * NT[1] + a[i][2] * NT[2]); // µm/m·K
  const eng = { ax: cte[0], ay: cte[1], Ex: 1 / (h * a[0][0]), Ey: 1 / (h * a[1][1]), Gxy: 1 / (h * a[2][2]), vxy: -a[0][1] / a[0][0], Efx: 12 / (h ** 3 * d[0][0]), Efy: 12 / (h ** 3 * d[1][1]) };
  const ABD = [0, 1, 2].map(i => [...A[i], ...B[i]]).concat([0, 1, 2].map(i => [...B[i], ...D[i]]));
  const L = plyState.loads;
  const loadVec = [L.Nx, L.Ny, L.Nxy, L.Mx, L.My, L.Mxy].map(Number);
  const hasLoad = loadVec.some(v => v);
  const sol = hasLoad ? solve(ABD, loadVec) : null;
  const bCoupled = B.flat().some(v => Math.abs(v) > 1e-6 * Math.max(...A.flat().map(Math.abs)));
  let fpf = null;
  if (sol) {
    const e0 = sol.slice(0, 3), k = sol.slice(3);
    for (const l of layers) {
      l.points = [l.z0, l.z1].map(zz => {
        const e = [e0[0] + zz * k[0], e0[1] + zz * k[1], e0[2] + zz * k[2]];
        const s = l.Qb.map(r => r[0] * e[0] + r[1] * e[1] + r[2] * e[2]);
        const t = l.angle * Math.PI / 180, m = Math.cos(t), n = Math.sin(t);
        const s1 = m * m * s[0] + n * n * s[1] + 2 * m * n * s[2];
        const s2 = n * n * s[0] + m * m * s[1] - 2 * m * n * s[2];
        const t12 = -m * n * s[0] + m * n * s[1] + (m * m - n * n) * s[2];
        return { z: zz, s1, s2, t12, ...rf(l.lam, s1, s2, t12) };
      });
      l.worst = l.points.reduce((x, y) => (y.R < x.R ? y : x));
      if (!fpf || l.worst.R < fpf.R) fpf = { R: l.worst.R, layer: l, mode: l.worst.mode };
    }
  }
  return { layers, h, A, B, D, a, eng, hasLoad, fpf, bCoupled };
}
function rf(L, s1, s2, t12) {
  const { Xt_MPa: Xt, Xc_MPa: Xc, Yt_MPa: Yt, Yc_MPa: Yc, S12_MPa: S } = L;
  const ms = [
    [s1 > 0 ? Xt / s1 : s1 < 0 ? Xc / -s1 : Infinity, s1 >= 0 ? 'fibre tension' : 'fibre compression'],
    [s2 > 0 ? Yt / s2 : s2 < 0 ? Yc / -s2 : Infinity, s2 >= 0 ? 'matrix tension' : 'matrix compression'],
    [t12 ? S / Math.abs(t12) : Infinity, 'in-plane shear'],
  ].sort((x, y) => x[0] - y[0]);
  if (plyState.crit === 'maxstress') return { R: ms[0][0], mode: ms[0][1] };
  const F1 = 1 / Xt - 1 / Xc, F2 = 1 / Yt - 1 / Yc, F11 = 1 / (Xt * Xc), F22 = 1 / (Yt * Yc), F66 = 1 / (S * S), F12 = -0.5 * Math.sqrt(F11 * F22);
  const a = F11 * s1 * s1 + F22 * s2 * s2 + F66 * t12 * t12 + 2 * F12 * s1 * s2, b = F1 * s1 + F2 * s2;
  let R = Infinity;
  if (a > 1e-18) R = (-b + Math.sqrt(b * b + 4 * a)) / (2 * a); else if (b > 0) R = 1 / b;
  return { R, mode: ms[0][1] + ' (dominant)' };
}

function angleGlyph(deg, color = 'var(--text-primary)') {
  const t = -deg * Math.PI / 180, r = 11;
  return sv('svg', { viewBox: '0 0 30 30', width: 30, height: 30, 'aria-hidden': 'true' },
    sv('rect', { x: 2, y: 2, width: 26, height: 26, rx: 5, fill: '#23272e' }),
    ...[-6, 0, 6].map(o => sv('line', { x1: 15 - r * Math.cos(t) - o * Math.sin(t), y1: 15 + r * Math.sin(t) - o * Math.cos(t), x2: 15 + r * Math.cos(t) - o * Math.sin(t), y2: 15 - r * Math.sin(t) - o * Math.cos(t), stroke: color, 'stroke-width': 1.6, 'stroke-linecap': 'round' })));
}
const angleLabel = a => (a > 0 ? '+' : '') + a + '°';
const stackCode = () => {
  const s = plyState.stack.map(x => x.angle === 0 || x.angle === 90 ? String(x.angle) : (x.angle > 0 ? '+' : '−') + Math.abs(x.angle));
  return s.length ? `[${s.join('/')}]${plyState.sym ? 's' : ''}` : '';
};

// ---------- material picker: supplier library + custom materials ----------
const plyUI = { src: 'lib', editing: null, draft: null };
const isComplete = p => p.status === 'complete';
const RHO_RESIN_DEFAULT = 1.20; // typical cured epoxy, g/cm3
const refVf = p => p.curedPlyThickness_mm ? p.reinforcement.faw_gsm / (p.reinforcement.fibreDensity_gcc * 1000 * p.curedPlyThickness_mm) * 100 : p.fibreVolume_pct?.value;
const resinKey = r => `${r.supplier}|${r.resin}`;
const resinTg = r => r ? (r.tgOnsetMax_C ? `${r.tgOnsetMax_C} °C onset (max)` : r.tgRange_C ? `${r.tgRange_C} °C` : '–') : '–';

function libName(p) { return p.custom ? p.custom.name : `${p.supplier} ${p.resinSystem}${p.imported ? ' (mine)' : ''}`; }
function libSub(p) {
  const r = p.reinforcement, th = plyThickness(p);
  const cure = p.custom ? '' : (p.cure || '').split(',')[0].replace(/\s*\(\d+ F\)/, '').replace(/ C\b/, ' °C');
  return `${r.fibre} ${r.form} · ${fmt(r.faw_gsm, 0)} gsm` + (p.resinContent_wt_pct ? ` · ${fmt(p.resinContent_wt_pct, 1)}% RC` : '') + (th.t ? ` · ${fmt(th.t, 3)} mm` : '') + (cure ? ` · ${cure}` : '');
}

// Build a ply from a custom recipe. Vf from FAW, resin content and densities (no voids, no bleed);
// fibre-dominated properties scale with Vf from the reference ply (fibre-volume normalisation),
// matrix-dominated properties are kept at the reference values.
function buildCustom(c) {
  const ref = matById(c.ref); if (!ref) return null;
  const r = ref.reinforcement, rf = r.fibreDensity_gcc, rr = c.rho;
  const vFib = c.faw / rf, vRes = c.faw * (c.rc / (100 - c.rc)) / rr;
  const vf = vFib / (vFib + vRes);
  const t = c.faw / (rf * 1000 * vf);
  const vf0 = refVf(ref) / 100, k = vf / vf0;
  const L = ref.lamina, ud = /UD/i.test(r.form);
  const sc = v => v == null ? null : v * k;
  const lamina = { ...L, E1_GPa: sc(L.E1_GPa), Xt_MPa: sc(L.Xt_MPa), Xc_MPa: sc(L.Xc_MPa) };
  if (!ud) Object.assign(lamina, { E2_GPa: sc(L.E2_GPa), Yt_MPa: sc(L.Yt_MPa), Yc_MPa: sc(L.Yc_MPa) });
  const resin = c.resin === 'ref' ? null : RESINS.find(x => resinKey(x) === c.resin);
  return {
    id: c.id, supplier: 'My materials', status: 'complete',
    resinSystem: resin ? resin.resin : ref.resinSystem,
    reinforcement: { ...r, faw_gsm: c.faw },
    resinContent_wt_pct: c.rc, resinDensity_gcc: rr,
    fibreVolume_pct: { value: vf * 100, basis: 'calculated' }, curedPlyThickness_mm: t,
    cure: resin ? `${resin.cureTemp_C} °C cure (${resin.supplier})` : ref.cure, tgDry_C: resin ? null : ref.tgDry_C,
    lamina, condition: ref.condition, source: ref.source, v12Source: ref.v12Source,
    notes: `Custom material. Fibre and weave data from ${ref.supplier} ${ref.resinSystem} at ${fmt(vf0 * 100, 1)}% Vf; fibre-dominated properties scaled ×${fmt(k, 3)} to ${fmt(vf * 100, 1)}% Vf.`,
    custom: { ...c, vf, k, vf0, ud, refName: `${ref.supplier} ${ref.resinSystem}`, resinObj: resin, resinChanged: !!resin },
  };
}
// data imported from the user's own data sheets (tds.js): kept in the store, merged into the library lists
function mergeImports() {
  ADH = ADH.filter(a => !a.imported); PLIES = PLIES.filter(p => !p.imported);
  for (const a of store.get('tds.adh', [])) { ADH.push(a); SOURCES_A[a.id] = a.sourceInfo; }
  for (const p of store.get('tds.ply', [])) { PLIES.push(p); SOURCES_P[p.id] = p.sourceInfo; }
}
function reloadMaterials() {
  mergeImports(); loadCustoms();
  adhState.sel = adhState.sel.filter(id => ADH.some(a => a.id === id));
  renderAdhFilters(); renderAdh(); renderMatSelect(); renderCatalog();
  document.dispatchEvent(new CustomEvent('cms:materials'));
}
function loadCustoms() {
  PLIES = PLIES.filter(p => !p.custom);
  for (const c of store.get('ply.custom', [])) { const m = buildCustom(c); if (m) PLIES.push(m); }
}
function saveCustoms() { store.set('ply.custom', PLIES.filter(p => p.custom).map(p => { const { id, name, ref, faw, rc, resin, rho } = p.custom; return { id, name, ref, faw, rc, resin, rho }; })); }

function selectMat(id) { plyState.mat = id; store.set('ply.mat', id); renderMatList(); renderMatInfo(); }
function renderMatSelect() { // library list
  if (!matById(plyState.mat) || !isComplete(matById(plyState.mat))) plyState.mat = PLIES.find(isComplete)?.id;
  renderMatList(); renderMatInfo(); renderSrc();
}
function renderMatList() {
  const groups = {};
  PLIES.forEach(p => (groups[p.supplier] ||= []).push(p));
  const order = Object.keys(groups).sort((a, b) => (a === 'My materials') - (b === 'My materials'));
  const rows = [];
  for (const g of order) {
    rows.push(el('li', { class: 'group', text: g }));
    for (const p of groups[g]) {
      const ok = isComplete(p), sel = p.id === plyState.mat;
      rows.push(el('li', { class: 'mat' + (sel ? ' sel' : '') + (ok ? '' : ' pending'), role: 'button', tabindex: ok ? 0 : null, 'aria-pressed': String(sel),
        onclick: e => { if (e.target.closest('button')) return; if (ok) selectMat(p.id); },
        onkeydown: e => { if (ok && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectMat(p.id); } } },
        el('div', {}, el('div', { class: 'name', text: libName(p) }), el('div', { class: 'meta', text: ok ? libSub(p) : `${p.reinforcement.fibre} ${p.reinforcement.form} · incomplete data, not usable yet` })),
        p.custom ? el('button', { class: 'ghost sm', text: 'Edit', onclick: () => editCustom(p.id) })
          : el('button', { class: 'info', 'aria-label': `Details for ${libName(p)}`, text: 'i', onclick: () => openPlySheet(p) })));
    }
  }
  rows.push(el('li', {}, el('button', { class: 'ghost addcustom', text: '+ New custom material', onclick: () => editCustom(null) })));
  rows.push(el('li', {}, el('button', { class: 'ghost addcustom', text: '+ Import a prepreg data sheet', onclick: () => window.CMS.tds?.open('ply') })));
  $('#ply-matlist').replaceChildren(...rows);
}
function renderMatInfo() {
  const p = matById(plyState.mat); if (!p) { $('#ply-mat-info').replaceChildren(); return; }
  const th = plyThickness(p), L = p.lamina;
  $('#ply-mat-info').replaceChildren(
    el('div', { class: 'mi-head' }, el('span', { class: 'hint', text: 'Adding' }), el('b', { text: libName(p) })),
    el('div', { class: 'mi-grid' },
      el('div', {}, el('span', { text: 'Ply' }), el('b', { text: `${fmt(th.t, 3)} mm` })),
      el('div', {}, el('span', { text: 'Vf' }), el('b', { text: p.fibreVolume_pct ? `${fmt(p.fibreVolume_pct.value, 1)}%` : '–' })),
      el('div', {}, el('span', { text: 'E1 / E2' }), el('b', { text: `${fmt(L.E1_GPa, 0)} / ${fmt(L.E2_GPa, 1)} GPa` })),
      el('div', {}, el('span', { text: 'Tg' }), el('b', { text: p.tgDry_C ? `${p.tgDry_C} °C` : p.custom?.resinObj ? resinTg(p.custom.resinObj) : '–' }))));
}
function renderSrc() {
  document.querySelectorAll('#ply-src button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === plyUI.src)));
  $('#ply-lib').hidden = plyUI.src !== 'lib';
  $('#ply-custom').hidden = plyUI.src !== 'custom';
  $('#ply-mat-info').hidden = plyUI.src !== 'lib';
  if (plyUI.src === 'custom' && !plyUI.draft) editCustom(null);
}
$('#ply-src').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; plyUI.src = b.dataset.s; renderSrc(); });

// ----- custom editor -----
function defaultDraft() {
  const cur = matById(plyState.mat);
  const ref = cur && !cur.custom && isComplete(cur) ? cur : PLIES.find(p => isComplete(p) && !p.custom);
  return { id: null, name: '', ref: ref.id, faw: ref.reinforcement.faw_gsm, rc: ref.resinContent_wt_pct ?? 38, resin: 'ref', rho: ref.resinDensity_gcc ?? RHO_RESIN_DEFAULT };
}
function editCustom(id) {
  const p = id ? matById(id) : null;
  plyUI.editing = id;
  plyUI.draft = p ? (({ id, name, ref, faw, rc, resin, rho }) => ({ id, name, ref, faw, rc, resin, rho }))(p.custom) : defaultDraft();
  plyUI.src = 'custom';
  fillCustomForm(); renderSrc();
  $('#ply-custom').scrollIntoView?.({ block: 'nearest' });
}
function fillCustomForm() {
  const d = plyUI.draft;
  const refs = PLIES.filter(p => isComplete(p) && !p.custom);
  $('#cu-ref').replaceChildren(...refs.map(p => el('option', { value: p.id, text: `${p.reinforcement.fibre} ${p.reinforcement.form} (${p.supplier} ${p.resinSystem}${p.cure ? ', ' + p.cure.split(',')[0] : ''})` })));
  $('#cu-ref').value = d.ref;
  const ref = matById(d.ref);
  const bySup = {};
  RESINS.forEach(r => (bySup[r.supplier] ||= []).push(r));
  $('#cu-resin').replaceChildren(el('option', { value: 'ref', text: `${ref.resinSystem} (same as reference, ${ref.supplier})` }),
    ...Object.entries(bySup).map(([sup, list]) => el('optgroup', { label: sup }, list.map(r => el('option', { value: resinKey(r), text: `${r.resin} · ${r.cureTemp_C} °C cure · Tg ${resinTg(r)}` })))));
  $('#cu-resin').value = d.resin;
  for (const [k, ids] of [['faw', ['#cu-faw', '#cu-faw-r']], ['rc', ['#cu-rc', '#cu-rc-r']]]) ids.forEach(q => { $(q).value = d[k]; });
  $('#cu-rho').value = d.rho;
  $('#cu-name').value = d.name;
  $('#cu-delete').hidden = !plyUI.editing;
  $('#cu-save').textContent = plyUI.editing ? 'Update & use' : 'Save & use';
  renderCustomOut();
}
function autoName(d, m) {
  const ref = matById(d.ref);
  return `${m.resinSystem} ${ref.reinforcement.fibre} ${/UD/i.test(ref.reinforcement.form) ? 'UD' : ref.reinforcement.form.split(' ')[0]} ${fmt(d.faw, 0)} gsm ${fmt(d.rc, 1)}% RC`;
}
function renderCustomOut() {
  const d = plyUI.draft, m = buildCustom({ ...d, id: 'draft' });
  if (!m) return;
  const c = m.custom, L = m.lamina, ref = matById(d.ref);
  $('#cu-name').placeholder = autoName(d, m);
  const prepreg = d.faw / (1 - d.rc / 100);
  const row = (k, v, sub) => el('div', {}, el('span', { text: k }), el('b', { text: v }), sub ? el('small', { text: sub }) : null);
  $('#cu-out').replaceChildren(
    row('Fibre volume', `${fmt(c.vf * 100, 1)}%`, `reference ${fmt(c.vf0 * 100, 1)}%`),
    row('Cured ply', `${fmt(m.curedPlyThickness_mm, 3)} mm`),
    row('Prepreg weight', `${fmt(prepreg, 0)} g/m²`, 'FAW + resin'),
    row('E1 / E2', `${fmt(L.E1_GPa, 0)} / ${fmt(L.E2_GPa, 1)} GPa`),
    row('Xt / Xc', `${fmt(L.Xt_MPa, 0)} / ${fmt(L.Xc_MPa, 0)} MPa`),
    row('Tg', m.tgDry_C ? `${m.tgDry_C} °C` : resinTg(c.resinObj)));
  const w = [];
  if (c.vf > 0.68) w.push('⚠ Fibre volume above 68% is hard to achieve: check the resin content.');
  if (c.vf < 0.35) w.push('⚠ Fibre volume below 35%: very resin-rich.');
  if (c.resinChanged) w.push(`Resin changed from the reference: E2, G12 and matrix strengths are still those of ${ref.resinSystem}. Ask the supplier for data on ${c.resinObj.resin} with this fibre.`);
  if (ref.fibreVolume_pct?.basis === 'normalised') w.push(`${ref.supplier} data is normalised to ${fmt(c.vf0 * 100, 0)}% Vf, so the library ply is an idealised one; this recipe gives the real Vf for your resin content.`);
  w.push(`Assumes no voids and no resin bleed. Fibre-dominated properties scale with Vf (×${fmt(c.k, 3)}); matrix-dominated ones stay at the reference values.`);
  $('#cu-warn').textContent = w.filter(Boolean).join(' ');
  const resinRef = d.resin === 'ref' && ref.resinDensity_gcc;
  $('#cu-rho-note').textContent = resinRef ? `From the ${ref.resinSystem} data sheet.` : 'Typical cured epoxy is 1.15–1.30. Use the supplier figure if you have it.';
}
function setDraft(k, v) {
  const d = plyUI.draft;
  if (!Number.isFinite(v) && k !== 'ref' && k !== 'resin' && k !== 'name') return;
  d[k] = v;
  if (k === 'ref') { const ref = matById(v); d.resin = 'ref'; d.rho = ref.resinDensity_gcc ?? RHO_RESIN_DEFAULT; fillCustomForm(); return; }
  if (k === 'resin') { const ref = matById(d.ref); d.rho = v === 'ref' ? ref.resinDensity_gcc ?? RHO_RESIN_DEFAULT : RHO_RESIN_DEFAULT; $('#cu-rho').value = d.rho; }
  renderCustomOut();
}
$('#cu-ref').addEventListener('change', e => setDraft('ref', e.target.value));
$('#cu-resin').addEventListener('change', e => setDraft('resin', e.target.value));
for (const [k, a, b, lo, hi] of [['faw', '#cu-faw', '#cu-faw-r', 20, 2000], ['rc', '#cu-rc', '#cu-rc-r', 10, 80]]) {
  $(a).addEventListener('input', e => { const v = +e.target.value; if (e.target.value === '' || v < lo || v > hi) return; $(b).value = v; setDraft(k, v); });
  $(b).addEventListener('input', e => { $(a).value = e.target.value; setDraft(k, +e.target.value); });
}
$('#cu-rho').addEventListener('input', e => { const v = +e.target.value; if (v >= 0.9 && v <= 2) setDraft('rho', v); });
$('#cu-name').addEventListener('input', e => { plyUI.draft.name = e.target.value; });
$('#cu-save').addEventListener('click', () => {
  const d = { ...plyUI.draft };
  if (!d.id) d.id = 'custom-' + Date.now().toString(36);
  const m0 = buildCustom(d); d.name = d.name.trim() || autoName(d, m0);
  const m = buildCustom(d);
  const i = PLIES.findIndex(p => p.id === d.id);
  if (i >= 0) PLIES[i] = m; else PLIES.push(m);
  saveCustoms();
  plyUI.editing = null; plyUI.draft = null; plyUI.src = 'lib';
  selectMat(d.id); renderSrc(); renderPly(); renderCatalog();
});
$('#cu-cancel').addEventListener('click', () => { plyUI.editing = null; plyUI.draft = null; plyUI.src = 'lib'; renderSrc(); });
$('#cu-delete').addEventListener('click', () => {
  const id = plyUI.editing; if (!id) return;
  const used = plyState.stack.filter(s => s.mat === id).length;
  if (used && !$('#cu-delete').dataset.confirm) { $('#cu-delete').dataset.confirm = '1'; $('#cu-delete').textContent = `Delete and remove ${used} plies?`; return; }
  delete $('#cu-delete').dataset.confirm; $('#cu-delete').textContent = 'Delete';
  PLIES = PLIES.filter(p => p.id !== id); saveCustoms();
  plyState.stack = plyState.stack.filter(s => s.mat !== id); savePly();
  plyUI.editing = null; plyUI.draft = null; plyUI.src = 'lib';
  renderMatSelect(); renderPly(); renderCatalog();
});
function renderAngleButtons() {
  document.querySelectorAll('#ply-angles button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.a === plyState.angle)));
  $('#ply-add').textContent = `Add ${angleLabel(plyState.angle)} ply`;
}
$('#ply-angles').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; plyState.angle = +b.dataset.a; $('#ply-angle-custom').value = ''; renderAngleButtons(); });
$('#ply-angle-custom').addEventListener('input', e => { const v = clamp(Math.round(+e.target.value), -90, 90); if (!Number.isNaN(v) && e.target.value !== '') { plyState.angle = v; renderAngleButtons(); } });
$('#ply-add').addEventListener('click', () => { plyState.stack.push({ mat: plyState.mat, angle: plyState.angle }); savePly(); renderPly(); });
$('#ply-sym').addEventListener('change', e => { plyState.sym = e.target.checked; savePly(); renderPly(); });
$('#ply-presets').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const m = plyState.mat, P = a => a.map(angle => ({ mat: m, angle }));
  const presets = { qi: [P([0, 45, -45, 90]), true], cross: [P([0, 90, 0, 90]), true], pm45: [P([45, -45, 45, -45]), true], ud: [P([0, 0, 0, 0]), true], clear: [[], plyState.sym] };
  [plyState.stack, plyState.sym] = presets[b.dataset.p];
  savePly(); renderPly();
});
$('#ply-crit').addEventListener('change', e => { plyState.crit = e.target.value; store.set('ply.crit', plyState.crit); renderPlyResults(); });
function savePly() { store.set('ply.stack', plyState.stack); store.set('ply.sym', plyState.sym); }

function renderLoads() {
  const defs = [['Nx', 'Nx (N/mm)'], ['Ny', 'Ny (N/mm)'], ['Nxy', 'Nxy (N/mm)'], ['Mx', 'Mx (N·mm/mm)'], ['My', 'My (N·mm/mm)'], ['Mxy', 'Mxy (N·mm/mm)']];
  $('#ply-loads').replaceChildren(...defs.map(([k, lab]) => el('label', {}, lab, el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: plyState.loads[k],
    oninput: e => { plyState.loads[k] = e.target.value === '' ? 0 : +e.target.value; store.set('ply.loads', plyState.loads); renderPlyResults(); } }))),
    el('label', { class: 'ply-temp-in' }, 'Temperature (°C)', el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: plyState.T,
      oninput: e => { plyState.T = e.target.value === '' ? 23 : +e.target.value; store.set('ply.T', plyState.T); renderPlyResults(); } })));
}

function renderStack() {
  const list = $('#ply-stack');
  const rows = plyState.stack.map((s, i) => {
    const p = matById(s.mat), th = p ? plyThickness(p) : { t: null };
    return el('li', { class: 'ply' },
      el('span', { class: 'idx', text: i + 1 }), angleGlyph(s.angle),
      el('div', {}, el('div', { class: 'ang', text: angleLabel(s.angle) }), el('div', { class: 'sub2', text: p ? `${shortName(p)} · ${fmt(th.t, 3)} mm` : 'unknown material' })),
      el('div', { class: 'btns' },
        el('button', { 'aria-label': 'Move up', text: '↑', disabled: i === 0 ? true : null, onclick: () => { [plyState.stack[i - 1], plyState.stack[i]] = [plyState.stack[i], plyState.stack[i - 1]]; savePly(); renderPly(); } }),
        el('button', { 'aria-label': 'Move down', text: '↓', disabled: i === plyState.stack.length - 1 ? true : null, onclick: () => { [plyState.stack[i + 1], plyState.stack[i]] = [plyState.stack[i], plyState.stack[i + 1]]; savePly(); renderPly(); } }),
        el('button', { 'aria-label': 'Remove ply', text: '✕', onclick: () => { plyState.stack.splice(i, 1); savePly(); renderPly(); } })));
  });
  if (plyState.sym && plyState.stack.length) {
    rows.push(el('li', { class: 'mirror-sep', text: '— mid-plane (mirrored plies below) —' }));
    plyState.stack.slice().reverse().forEach((s, i) => {
      const p = matById(s.mat);
      rows.push(el('li', { class: 'ply mirror' }, el('span', { class: 'idx', text: plyState.stack.length + i + 1 }), angleGlyph(s.angle),
        el('div', {}, el('div', { class: 'ang', text: angleLabel(s.angle) }), el('div', { class: 'sub2', text: p ? shortName(p) : '' })), el('div')));
    });
  }
  if (!plyState.stack.length) rows.push(el('li', { class: 'note', text: 'No plies yet. Choose a prepreg and angle, then Add ply, or pick a preset.' }));
  list.replaceChildren(...rows);
  const n = fullStack().length;
  $('#ply-count').textContent = `${n} plies${plyState.sym ? ' (symmetric)' : ''}`;
  $('#ply-sym').checked = plyState.sym;
  $('#ply-code').textContent = stackCode();
}

function tile(k, v, unit, d, cls) { return el('div', { class: 'tile' + (cls ? ' ' + cls : '') }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, unit ? el('small', { text: unit }) : null), d ? el('div', { class: 'd', text: d }) : null); }

function renderPlyResults() {
  const r = analyse();
  const tiles = $('#ply-tiles'), warn = $('#ply-warn');
  if (!r) {
    tiles.replaceChildren(tile('Thickness', '–', 'mm'));
    warn.textContent = 'Add plies to see laminate properties.';
    $('#ply-polar').replaceChildren(); $('#ply-table').replaceChildren(); $('#ply-fi-chart').replaceChildren();
    return;
  }
  let mass = 0, massOk = true;
  for (const l of r.layers) { const m = plyArealMass(l.p, l.t).m; if (m == null) massOk = false; else mass += m; }
  const fpfTxt = r.fpf ? (r.fpf.R === Infinity ? '∞' : fmt(r.fpf.R, 2)) : '–';
  const L = plyState.loads;
  const scaleTxt = r.fpf && Number.isFinite(r.fpf.R) ? `First-ply failure at ${fmt(r.fpf.R * (+L.Nx || 0))} N/mm Nx${+L.Ny ? `, ${fmt(r.fpf.R * L.Ny)} Ny` : ''}${+L.Nxy ? `, ${fmt(r.fpf.R * L.Nxy)} Nxy` : ''}` : '';
  window.CMS.ui?.linkPut?.('lam', { Ex: r.eng.Ex, Ey: r.eng.Ey, h: r.h, n: r.layers.length, mass: massOk ? mass : null, loads: [L.Nx, L.Ny, L.Nxy, L.Mx, L.My, L.Mxy].map(v => +v || 0),
    plies: r.layers.map(l => [l.angle, +l.t.toFixed(4), l.lam.E1_GPa, l.lam.E2_GPa, l.lam.G12_GPa, l.lam.v12, l.lam.Xt_MPa, l.lam.Xc_MPa, l.lam.Yt_MPa, l.lam.Yc_MPa, l.lam.S12_MPa]) });
  tiles.replaceChildren(
    tile('Thickness', fmt(r.h, 3), 'mm', `${r.layers.length} plies`),
    plyState.T > 23 ? tile('At temperature', fmt(plyState.T), '°C', `matrix properties ×${fmt(Math.min(...r.layers.map(l => retention(l.p, plyState.T))), 2)}`) : null,
    tile('Areal mass', massOk ? fmt(mass, 0) : '–', 'g/m²', massOk ? 'cured, estimated' : 'resin content not given for every ply'),
    tile('Ex', fmt(r.eng.Ex / 1000, 1), 'GPa', 'in-plane'),
    tile('Ey', fmt(r.eng.Ey / 1000, 1), 'GPa', 'in-plane'),
    tile('Gxy', fmt(r.eng.Gxy / 1000, 1), 'GPa', 'in-plane'),
    tile('νxy', fmt(r.eng.vxy, 3), '', 'in-plane'),
    tile('Flexural Ex', fmt(r.eng.Efx / 1000, 1), 'GPa', 'from D matrix'),
    tile('CTE αx / αy', `≈ ${fmt(r.eng.ax, 1)} / ${fmt(r.eng.ay, 1)}`, 'µm/m·K', 'estimate: micromechanics + CLT, no TDS value'),
    r.hasLoad ? tile('First-ply failure RF', fpfTxt, '', r.fpf ? `ply ${r.layers.indexOf(r.fpf.layer) + 1} (${angleLabel(r.fpf.layer.angle)}) · ${r.fpf.mode}` : '', r.fpf && r.fpf.R < 1 ? 'status-fail' : '')
      : tile('First-ply failure RF', '–', '', 'enter a load'),
    r.hasLoad && r.fpf && Number.isFinite(r.fpf.R) && +L.Nx ? tile('FPF stress (Nx)', fmt(r.fpf.R * L.Nx / r.h, 0), 'MPa', 'laminate average') : null,
  );
  const notes = [];
  if (r.hasLoad && r.fpf) notes.push(r.fpf.R < 1 ? '⚠ The applied load exceeds first-ply failure (RF < 1). ' : '✓ Applied load is below first-ply failure. ', scaleTxt + '.');
  if (r.bCoupled) notes.push(' Note: the stack is unsymmetric, so in-plane loads also bend and twist it (B ≠ 0); stiffness tiles assume no bending.');
  const mixed = new Set(r.layers.map(l => l.p.id)).size > 1;
  if (mixed) notes.push(' Mixed materials: each ply keeps its own thickness and properties.');
  if (r.layers.some(l => l.p.v12Source)) notes.push(' ν12 = 0.30 assumed where the TDS gives none.');
  warn.textContent = notes.join('');
  renderPolar(r);
  renderPlyTable(r);
  renderPlyTemp(r);
}
function renderPlyTemp(r) {
  const box = $('#ply-temp'); if (!box || !window.CMS?.ui) return;
  const U = window.CMS.ui, tgs = r.layers.map(l => plyTg(l.p)).filter(Boolean), Tg = tgs.length ? Math.min(...tgs) : 120, assumed = tgs.length < r.layers.length;
  const T0 = plyState.T, pts = { Ex: [], Ey: [], Gxy: [] };
  for (let T = 23; T <= Tg; T += Math.max(1, (Tg - 23) / 40)) { plyState.T = T; const q = analyse(); pts.Ex.push([T, q.eng.Ex / 1000]); pts.Ey.push([T, q.eng.Ey / 1000]); pts.Gxy.push([T, q.eng.Gxy / 1000]); }
  plyState.T = T0;
  const svg = sv('svg', { role: 'img', 'aria-label': 'Laminate stiffness against temperature' });
  const leg = U.lineChart(svg, [{ pts: pts.Ex, label: 'Ex' }, { pts: pts.Ey, label: 'Ey' }, { pts: pts.Gxy, label: 'Gxy' }], { xlab: 'Temperature (°C)', ylab: 'Modulus (GPa)', unit: 'GPa', H: 200, ylo: 0, marks: [{ x: T0, label: `${fmt(T0)} °C` }] });
  const F = Math.min(...r.layers.map(l => retention(l.p, T0)));
  box.replaceChildren(el('h3', { class: 'th-sub', text: 'Stiffness against temperature' }), el('div', { class: 'chart-wrap' }, svg), leg || '',
    el('p', { class: 'note', text: `${T0 > 23 ? `At ${fmt(T0)} °C the matrix-dominated properties are at ${fmt(F * 100, 0)}% of room temperature; the tiles and first-ply failure above use these hot values. ` : 'Set a temperature under Loads to see hot properties in the tiles and failure check. '}Knock-down F = √((Tg − T)/(Tg − 23)) (Chamis, empirical) on E2, G12, Yt, Yc, S12 and Xc, dry Tg ${fmt(Tg)} °C${assumed ? ' (120 °C assumed where a ply has no Tg)' : ''}. Fibre-dominated E1 and Xt are kept. Moisture lowers Tg further. An estimate: use hot/wet test data for design.` }));
}

function renderPolar(r) {
  const svg = $('#ply-polar'); svg.replaceChildren();
  const cx = 220, cy = 220, R = 170;
  const a = r.a, h = r.h;
  const Ex = th => { const t = th * Math.PI / 180, m = Math.cos(t), n = Math.sin(t);
    const s11 = a[0][0] * m ** 4 + (2 * a[0][1] + a[2][2]) * m * m * n * n + a[1][1] * n ** 4 + 2 * a[0][2] * m ** 3 * n + 2 * a[1][2] * m * n ** 3;
    return 1 / (h * s11) / 1000; };
  const pts = []; for (let th = 0; th <= 360; th += 2) pts.push([th, Ex(th)]);
  const maxE = Math.max(...pts.map(p => p[1]));
  const nice = [5, 10, 20, 25, 50, 75, 100, 150, 200, 250].find(v => v >= maxE) || Math.ceil(maxE / 50) * 50;
  const rings = [0.25, 0.5, 0.75, 1].map(f => f * nice);
  for (const v of rings) {
    svg.append(sv('circle', { cx, cy, r: R * v / nice, fill: 'none', stroke: 'var(--grid)', 'stroke-width': 0.8 }));
    svg.append(sv('text', { x: cx + 4, y: cy - R * v / nice - 3, fill: 'var(--text-secondary)', 'font-size': 11, text: fmt(v, 0) + (v === nice ? ' GPa' : '') }));
  }
  for (const d of [0, 45, 90, 135]) {
    const t = d * Math.PI / 180;
    svg.append(sv('line', { x1: cx - R * Math.cos(t), y1: cy + R * Math.sin(t), x2: cx + R * Math.cos(t), y2: cy - R * Math.sin(t), stroke: 'var(--grid)', 'stroke-width': 0.8 }));
    svg.append(sv('text', { x: cx + (R + 18) * Math.cos(t), y: cy - (R + 18) * Math.sin(t) + 4, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 12, text: d + '°' }));
  }
  const XY = ([th, e]) => [cx + R * e / nice * Math.cos(th * Math.PI / 180), cy - R * e / nice * Math.sin(th * Math.PI / 180)];
  svg.append(sv('path', { d: 'M' + pts.map(p => XY(p).map(v => v.toFixed(1)).join(',')).join('L') + 'Z', fill: 'var(--series-1)', 'fill-opacity': 0.12, stroke: 'var(--series-1)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  const dot = sv('circle', { r: 5, fill: 'var(--series-1)', stroke: 'var(--surface-1)', 'stroke-width': 2, visibility: 'hidden' });
  svg.append(dot);
  const hit = sv('rect', { x: 0, y: 0, width: 440, height: 440, fill: 'transparent' });
  const move = e => {
    const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * 440 / b.width - cx, y = cy - (e.clientY - b.top) * 440 / b.height;
    let th = Math.round(Math.atan2(y, x) * 180 / Math.PI); if (th < 0) th += 360;
    const e1 = Ex(th), [px, py] = XY([th, e1]);
    dot.setAttribute('cx', px); dot.setAttribute('cy', py); dot.setAttribute('visibility', 'visible');
    showTip(e, [el('div', { class: 'tv', text: `${fmt(e1, 1)} GPa` }), el('div', { class: 'tl', text: `Ex at ${th > 180 ? th - 360 : th}° to the laminate x-axis` })]);
  };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { hideTip(); dot.setAttribute('visibility', 'hidden'); });
  svg.append(hit);
}

function renderPlyTable(r) {
  const t = $('#ply-table'), chart = $('#ply-fi-chart');
  if (!r.hasLoad) { t.replaceChildren(); chart.replaceChildren(el('p', { class: 'note', text: 'Enter a load (for example Nx = 100 N/mm) to see ply stresses and reserve factors.' })); return; }
  const fi = r.layers.map(l => 1 / l.worst.R);
  const maxFi = Math.max(1.2, ...fi.filter(Number.isFinite));
  chart.replaceChildren(el('div', { class: 'note', style: 'margin:0 0 6px', text: 'Failure index (1 / reserve factor) per ply - failure at 1.0' }),
    ...r.layers.map((l, i) => {
      const f = fi[i], w = clamp(f / maxFi, 0, 1) * 100, fail = f >= 1;
      const bar = sv('svg', { viewBox: '0 0 100 14', preserveAspectRatio: 'none', style: 'height:14px;width:100%', role: 'img', 'aria-label': `Ply ${i + 1} failure index ${fmt(f, 2)}` },
        sv('rect', { x: 0, y: 0, width: 100, height: 14, rx: 2, fill: '#1f2329' }),
        sv('rect', { x: 0, y: 1, width: Math.max(w, 0.5), height: 12, rx: 2, fill: fail ? 'var(--critical)' : 'var(--series-1)' }),
        sv('line', { x1: 100 / maxFi, x2: 100 / maxFi, y1: 0, y2: 14, stroke: 'var(--text-primary)', 'stroke-width': 0.6, 'vector-effect': 'non-scaling-stroke' }));
      const row = el('div', { class: 'fi-row' }, el('span', { class: 'lab', text: `${i + 1} · ${angleLabel(l.angle)}` }), bar, el('span', { class: 'val', text: (fail ? '⚠ ' : '') + fmt(f, 2) }));
      const show = e => showTip(e, [el('div', { class: 'tv', text: `FI ${fmt(f, 2)} · RF ${fmt(l.worst.R, 2)}` }), el('div', { class: 'tl', text: `Ply ${i + 1} (${angleLabel(l.angle)}) · ${l.worst.mode}` })]);
      row.addEventListener('pointerenter', show); row.addEventListener('pointerdown', show); row.addEventListener('pointerleave', hideTip);
      return row;
    }));
  const head = el('tr', {}, ...['Ply', 'Angle', 'Material', 't (mm)', 'σ1 (MPa)', 'σ2 (MPa)', 'τ12 (MPa)', 'RF', 'Governing'].map(h => el('th', { text: h })));
  const rows = r.layers.map((l, i) => {
    const w = l.worst;
    return el('tr', { class: w.R < 1 ? 'fail' : '' },
      el('td', { text: i + 1 + (l.mirror ? ' (m)' : '') }), el('td', { text: angleLabel(l.angle) }), el('td', { text: shortName(l.p) }),
      el('td', { class: 'num', text: fmt(l.t, 3) }), el('td', { class: 'num', text: fmt(w.s1, 0) }), el('td', { class: 'num', text: fmt(w.s2, 1) }),
      el('td', { class: 'num', text: fmt(w.t12, 1) }), el('td', { class: 'num' }, w.R < 1 ? el('span', { class: 'badge fail', text: '⚠ ' + fmt(w.R, 2) }) : fmt(w.R, 2)),
      el('td', { class: 'cond', text: w.mode }));
  });
  t.replaceChildren(el('thead', {}, head), el('tbody', {}, rows));
}

function renderPly() { renderStack(); renderPlyResults(); }

// =====================================================================
// CATALOGUE
// =====================================================================
let RESINS = [];
const catState = { q: '', sup: 'All' };
function renderCatalog() {
  const ph = el('tr', {}, ...['Supplier', 'Resin', 'Reinforcement', 'FAW (gsm)', 'RC (wt%)', 'Vf (%)', 'Ply t (mm)', 'E1 / E2 (GPa)', 'Xt (MPa)', 'Tg dry (°C)', 'Status'].map(h => el('th', { text: h })));
  $('#cat-plies').replaceChildren(el('thead', {}, ph), el('tbody', {}, PLIES.map(p => {
    const th = plyThickness(p), L = p.lamina;
    return el('tr', {}, el('td', { text: p.supplier }),
      el('td', {}, el('button', { class: 'link', text: p.custom ? p.custom.name : p.resinSystem, onclick: () => openPlySheet(p) }), el('div', { class: 'cond', text: p.cure.split(',')[0] })),
      el('td', { text: `${p.reinforcement.fibre} ${p.reinforcement.form}` }), el('td', { class: 'num', text: p.reinforcement.faw_gsm }),
      el('td', { class: 'num', text: p.resinContent_wt_pct ?? '–' }), el('td', { class: 'num', text: p.fibreVolume_pct ? `${fmt(p.fibreVolume_pct.value)} ${({ measured: '(meas.)', calculated: '(calc.)' })[p.fibreVolume_pct.basis] || '(norm.)'}` : '–' }),
      el('td', { class: 'num', text: th.t ? fmt(th.t, 3) + (p.curedPlyThickness_mm ? '' : '*') : '–' }),
      el('td', { class: 'num', text: `${fmt(L.E1_GPa)} / ${fmt(L.E2_GPa)}` }), el('td', { class: 'num', text: fmt(L.Xt_MPa) }),
      el('td', { class: 'num', text: p.tgDry_C ?? '–' }),
      el('td', {}, el('span', { class: 'badge ' + (p.status === 'complete' ? 'ok' : 'fail'), text: p.custom ? '✓ custom' : p.imported ? (p.status === 'complete' ? '✓ imported' : 'imported, incomplete') : p.status === 'complete' ? '✓ ply builder' : 'incomplete' })));
  })), el('tfoot', {}, el('tr', {}, el('td', { colspan: 11, class: 'cond', text: '* calculated from FAW, fibre density and normalised fibre volume. Toray values are normalised to the stated Vf; SHD values are actual test results with measured ply thickness.' }))));
  renderResins();
  const all = { ...SOURCES_A, ...SOURCES_P };
  $('#cat-sources').replaceChildren(...Object.values(all).map(s => el('li', {}, `${s.title} - ${s.revision} - ${s.host}`, s.url ? el('span', {}, ' · ', el('a', { href: s.url, target: '_blank', rel: 'noopener', text: 'link' })) : null)));
}
function renderResins() {
  const sups = ['All', ...new Set(RESINS.map(r => r.supplier))];
  $('#cat-suppliers').replaceChildren(...sups.map(s => el('button', { class: 'chip', 'aria-pressed': String(catState.sup === s), text: s, onclick: () => { catState.sup = s; renderResins(); } })));
  const q = catState.q.toLowerCase();
  const list = RESINS.filter(r => (catState.sup === 'All' || r.supplier === catState.sup) &&
    (!q || JSON.stringify(r).toLowerCase().includes(q)));
  const head = el('tr', {}, ...['Supplier', 'Resin', 'Description / use', 'Cure (°C)', 'Tg (°C)', 'Process', 'Out-life (days)'].map(h => el('th', { text: h })));
  $('#cat-resins').replaceChildren(el('thead', {}, head), el('tbody', {}, list.map(r => el('tr', {},
    el('td', { text: r.supplier }), el('td', { text: r.resin }),
    el('td', { class: 'cond', text: r.description || [r.category, ...(r.applications || [])].join(' · ') + (r.markets ? ' - ' + r.markets.join(', ') : '') }),
    el('td', { class: 'num', text: r.cureTemp_C }), el('td', { class: 'num', text: r.tgOnsetMax_C ? `${r.tgOnsetMax_C} onset / ${r.tgPeakMax_C} peak (max)` : r.tgRange_C }),
    el('td', { text: r.process }), el('td', { class: 'num', text: r.outlife_days_20C ?? '–' })))));
}
$('#cat-search').addEventListener('input', e => { catState.q = e.target.value; renderResins(); });
function openPlySheet(p) {
  const L = p.lamina, th = plyThickness(p);
  const rows = [['E1', L.E1_GPa, 'GPa'], ['E2', L.E2_GPa, 'GPa'], ['G12', L.G12_GPa, 'GPa'], ['ν12', L.v12, p.v12Source ? 'assumed' : ''],
    ['Xt', L.Xt_MPa, 'MPa'], ['Xc', L.Xc_MPa, 'MPa'], ['Yt', L.Yt_MPa, 'MPa'], ['Yc', L.Yc_MPa, 'MPa'], ['S12', L.S12_MPa, 'MPa'],
    ['Cured ply thickness', th.t, `mm, ${th.how}`]];
  openSheet(el('h3', { text: `${p.supplier} ${p.resinSystem} · ${p.reinforcement.fibre} ${p.reinforcement.form}` }),
    el('div', { class: 'meta', text: `${p.reinforcement.faw_gsm} gsm FAW${p.resinContent_wt_pct ? ` · ${p.resinContent_wt_pct}% resin` : ''} · ${p.cure} · ${p.condition}` }),
    p.notes ? el('p', { class: 'note', text: p.notes }) : null,
    el('table', { class: 'data' }, el('tbody', {}, rows.map(([k, v, u]) => el('tr', {}, el('th', { text: k }), el('td', { class: 'num', text: v == null ? 'not given' : fmt(v, 3) }), el('td', { class: 'cond', text: u }))))),
    el('h4', { text: 'Source', style: 'margin:16px 0 4px' }), srcLine(SOURCES_P[p.source]),
    el('div', { class: 'meta', text: `Fibre density ${p.reinforcement.fibreDensity_gcc ?? '–'} g/cm³: typical value for the fibre grade, not from the prepreg TDS.` }));
}

// =====================================================================
// boot
// =====================================================================
Promise.all([fetch('data/adhesives.json').then(r => r.json()), fetch('data/prepregs.json').then(r => r.json())]).then(([ad, pp]) => {
  ADH = ad.adhesives; SOURCES_A = ad.sources;
  PLIES = pp.plies; SOURCES_P = pp.sources; RESINS = pp.resinSystems;
  mergeImports(); loadCustoms();
  if (!Array.isArray(adhState.sel)) adhState.sel = ['3m-dp420', 'loctite-ea9466', 'huntsman-2015-1'].filter(id => ADH.some(a => a.id === id));
  adhState.sel = adhState.sel.filter(id => ADH.some(a => a.id === id && a.status === 'collected')).slice(0, 3);
  AXES.forEach(a => { if (adhState.w[a.key] == null) adhState.w[a.key] = 2; });
  renderAdhFilters(); renderWeights(); renderAdh();
  renderMatSelect();
  if (!Array.isArray(plyState.stack)) plyState.stack = [0, 45, -45, 90].map(angle => ({ mat: plyState.mat, angle }));
  plyState.stack = plyState.stack.filter(s => matById(s.mat));
  $('#ply-crit').value = plyState.crit;
  renderAngleButtons(); renderLoads(); renderPly();
  renderCatalog();
  document.dispatchEvent(new CustomEvent('cms:materials'));
  // Start page: the app always opens on Composite → Tooling fits; other tabs still remember their last view.
  const boot = store.get('boot'); // set when a saved job is opened
  if (boot && MODES[boot.mode]) { store.set('boot', null); store.set('view.' + boot.mode, boot.view); setMode(boot.mode); }
  else { store.set('view.composite', 'tooling'); setMode('composite'); }
}).catch(err => {
  document.querySelector('main').prepend(el('div', { class: 'card', text: 'Could not load the material data: ' + err.message }));
});

window.CMS = { materials: { reload: reloadMaterials, adhesives: () => ADH, plies: () => PLIES }, laminate: () => { const r = analyse(); return r ? { ax: r.eng.ax, ay: r.eng.ay, h: r.h, n: r.layers.length, label: `Ply builder layup (${r.layers.length} plies, ${fmt(r.h, 2)} mm)` } : null; }, el, sv, fmt, store, showTip, hideTip, openSheet, setView, clamp, SERIES };

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
