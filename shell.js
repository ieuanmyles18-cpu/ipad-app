/* App-wide features: search across all modes, saved jobs (save, load, export, import, print), imperial
   equivalents shown next to metric inputs and results, and collapsible calculator cards. */
(() => {
'use strict';
const { el, fmt, store, openSheet } = window.CMS;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- navigation ----------
function go(view, target) {
  const tab = $(`.tabs button[data-view="${view}"]`); if (!tab) return;
  const m = $(`.modes button[data-mode="${tab.dataset.mode}"]`);
  if (m.getAttribute('aria-pressed') !== 'true') m.click();
  tab.click();
  $('#sheet').close();
  if (target) requestAnimationFrame(() => { target.classList.remove('collapsed'); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); target.classList.add('flash'); setTimeout(() => target.classList.remove('flash'), 1400); });
}

// ---------- search ----------
// Spelling variants and the words engineers use for a thing that a card names differently. Both the query
// and the index pass through norm(), so "anodize", "aluminum" or "preload" still land on the right card.
const SPELL = { anodize: 'anodise', anodized: 'anodised', anodizing: 'anodising', aluminum: 'aluminium', color: 'colour', meter: 'metre', meters: 'metres', liter: 'litre',
  center: 'centre', fiber: 'fibre', fibers: 'fibres', tire: 'tyre', tires: 'tyres', mold: 'mould', molds: 'moulds', molding: 'moulding', vulcanize: 'vulcanise', galvanize: 'galvanise',
  galvanized: 'galvanised', sulfur: 'sulphur', gray: 'grey', modeling: 'modelling', analyze: 'analyse', optimize: 'optimise', ionizing: 'ionising' };
const ALIAS = { // query word → other words a matching card may use instead (any one is enough)
  preload: 'clamp tension tightening bolted', euler: 'buckling column strut', kfactor: 'bend allowance', hoop: 'pressure vessel cylinder pipe',
  vdi: 'bolted tension preload', rpm: 'speed', sfm: 'cutting speed', resonance: 'natural frequency vibration', eigen: 'natural frequency',
  interference: 'shrink fit', shrink: 'interference fit', deflection: 'beam stiffness', torsion: 'shaft twist',
  stripping: 'thread engagement', rivnut: 'insert', helicoil: 'insert thread', sling: 'rigging lifting', lifting: 'rigging sling lug',
  crane: 'rigging lifting', cg: 'centre gravity balance', battery: 'cell pack', ohm: 'resistance', ohms: 'resistance', cable: 'wire', wire: 'cable conductor', awg: 'wire gauge',
  propeller: 'prop thrust', prop: 'propeller thrust', ram: 'cylinder actuator', actuator: 'cylinder', autoclave: 'cure vessel', vacuum: 'bag',
  layup: 'ply laminate stack', clt: 'laminate', anodise: 'anodising', electroplate: 'plating', corrosion: 'galvanic anode', stackup: 'stack tolerance',
  gdt: 'position datum', mmc: 'position', lmc: 'position', goodman: 'fatigue', endurance: 'fatigue', sn: 'fatigue', cte: 'expansion thermal', expansion: 'cte',
  harden: 'hardness quench temper heat treatment', hardening: 'quench temper heat treatment', quench: 'heat treatment', temper: 'heat treatment', ageing: 'age heat treatment', aging: 'age heat treatment',
  '3d': 'print fdm', fdm: '3d print', sls: '3d print', sla: '3d print resin', printing: 'print', sprocket: 'chain', pulley: 'belt', keyway: 'key shaft',
  heatsink: 'heat sink fin', pv: 'solar', turbine: 'wind hydro', reactor: 'nuclear', bend: 'brake sheet', fourbar: 'linkage four-bar', crank: 'linkage slider',
  follower: 'cam', helical: 'gear', spur: 'gear', planetary: 'gear epicyclic', worm: 'gear', coil: 'spring', moment: 'bending beam', inertia: 'second moment section',
  shear: 'shear', bolt: 'bolt fastener screw', screw: 'bolt fastener thread', thermocouple: 'thermocouple', dewpoint: 'dew', humidity: 'dew moisture' };
const STOP = new Set(['of', 'the', 'a', 'an', 'and', 'for', 'to', 'in', 'on', 'how', 'what', 'is', 'my', 'with']);
const TOOLKW = { thread: 'thread tap drill size pitch clearance hole washer nut hex key spanner metric unc unf', fits: 'fit press interference shrink clearance transition limits iso 286 h7 g6 hole shaft thermal expansion temperature',
  bolt: 'bolt torque preload tightening slip friction joint' };
const norm = w => SPELL[w] || w;
const words = t => t.toLowerCase().replace(/[‐–—]/g, '-').replace(/k[ -]factor/g, 'kfactor').replace(/four[ -]bar/g, 'fourbar').replace(/s[ -]n curve/g, 'sn').replace(/heat[ -]?sinks?/g, 'heatsink')
  .split(/[^a-z0-9µ°&+\-]+/).filter(w => w && !STOP.has(w)).map(norm);
const cardWords = c => { // what a card is about: its labels, chips, notes, table heads and the ⓘ names on its diagram
  const bits = [];
  for (const n of c.querySelectorAll('label, .chips-label, .chip, .k, h3, th, summary, .hint, .note, .verdict, p, legend')) bits.push(n.textContent);
  for (const g of c.querySelectorAll('.ifo[data-k]')) { const d = window.CMS.ui.info[g.dataset.k]; if (d) bits.push(d.t); }
  return ' ' + [...new Set(words(bits.join(' ')).filter(w => w.length > 1 && !/^[\d.\-+]+$/.test(w)))].join(' ') + ' ';
};
function buildIndex() {
  const idx = [];
  for (const b of $$('.tabs button')) {
    const mode = $(`.modes button[data-mode="${b.dataset.mode}"]`).textContent;
    idx.push({ t: b.textContent, sub: `${mode} tab`, view: b.dataset.view, tab: true });
    for (const h of $$(`#view-${b.dataset.view} .card-head h2`)) { const c = h.closest('.card'); idx.push({ t: h.textContent, sub: `${mode} › ${b.textContent}`, view: b.dataset.view, node: c, kw: cardWords(c) }); }
    for (const k of $$(`#view-${b.dataset.view} .tk-nav button[data-k]`)) { const c = k.closest('.card'); // tools behind the toolkit's switch
      idx.push({ t: k.textContent, sub: `${mode} › ${b.textContent} › ${c.querySelector('h2').textContent}`, node: c, kw: ' ' + words(TOOLKW[k.dataset.k] || '').join(' ') + ' ',
        open: () => { go(b.dataset.view, c); if (k.getAttribute('aria-pressed') !== 'true') k.click(); } }); }
  }
  const T = window.THERM;
  if (T) for (const m of T.mats()) idx.push({ t: m.name, sub: `${m.group} · CTE ${fmt(m.cte, 1)} µm/m·K`, view: m.group === 'Tooling board' || /tool|bush|invar|cfrp|gfrp|graphite|nickel/i.test(m.id) ? 'tooling' : 'materials' });
  idx.push({ t: 'Data checks', sub: 'How each data set has been verified', open: openChecks });
  const G = window.CMS.glossary;
  if (G) for (const g of G.terms()) idx.push({ t: g.t, sub: `Glossary · ${g.full ? g.full + ' · ' : ''}${g.sec === 'general' ? 'general' : g.sec}`, open: () => { $('#sheet').close(); G.show(g); } });
  const B = window.CMS.book;
  if (B) { for (const v of B.values()) idx.push({ t: v.item, sub: `My values · ${v.cat ? v.cat + ' · ' : ''}${v.value} ${v.unit}`, open: () => B.open('values') });
    idx.push({ t: 'My book', sub: 'Favourites, notes, my terms, my values, 8D / 5 Whys / fishbone', open: () => B.open() }); }
  if (T) for (const a of T.adhesives()) idx.push({ t: `${a.brand} ${a.product}${a.variant ? ' ' + a.variant : ''}`, sub: `Adhesive · ${a.chemistry || ''}`, view: 'adhesives' });
  for (const r of $$('#cat-resins tbody tr')) { const c = r.children; if (c.length > 1) idx.push({ t: `${c[0].textContent} ${c[1].textContent}`, sub: 'Resin system', view: 'catalog' }); }
  for (const i of idx) { i.tw = ' ' + words(i.t).join(' ') + ' '; i.sw = ' ' + words(i.sub).join(' ') + ' '; }
  return idx;
}
// Every query word must be found, as typed or as one of its aliases. A title hit outranks the tab path, which
// outranks words inside the card; a whole word outranks a word that only starts the same way.
function find(idx, q) {
  const qw = words(q); if (!qw.length) return [];
  const out = [], exact = q.trim().toLowerCase();
  for (const i of idx) {
    let score = 0, why = null;
    for (const w of qw) {
      const alts = [w, ...(ALIAS[w] ? ALIAS[w].split(' ').map(norm) : [])];
      let best = 0, hit = null;
      alts.forEach((a, k) => {
        const f = k ? 0.6 : 1, whole = ` ${a} `, pre = ` ${a}`, long = a.length > 2;
        const sc = i.tw.includes(whole) ? 12 : i.tw.includes(pre) && long ? 9 : i.tw.includes(a) && a.length > 3 ? 5
          : i.sw.includes(whole) ? 4 : i.sw.includes(pre) && long ? 3 : i.kw?.includes(whole) ? 2.5 : i.kw?.includes(pre) && long ? 1.5 : 0;
        if (sc * f > best) { best = sc * f; hit = sc < 3 ? a : null; }
      });
      if (!best) { score = 0; break; }
      score += best; if (hit && !why) why = hit;
      if (i.node && i.kw?.includes(` ${w} `)) score += 2.5; // a word typed (not an alias) that the card itself uses
    }
    if (!score) continue;
    if (i.node) score += 1.5; // a calculator card is usually what was meant
    if (i.t.toLowerCase() === exact) score += 20;
    const ph = ' ' + qw.join(' '); if (qw.length > 1 && (i.tw.includes(ph) || i.kw?.includes(ph + ' '))) score += 8; // the words together, in order
    if (/reference$/i.test(i.t)) score -= 4; // the calculator before its reference card
    out.push({ i, score, why });
  }
  return out.sort((a, b) => b.score - a.score);
}
function openSearch() {
  const idx = buildIndex(), input = el('input', { type: 'search', placeholder: 'Search calculators, terms, materials, adhesives (e.g. preload, Euler, K factor)', autocomplete: 'off' }), list = el('ul', { class: 'list search-list' });
  const render = () => {
    const hits = input.value.trim() ? find(idx, input.value).slice(0, 60) : idx.filter(i => i.tab).map(i => ({ i }));
    list.replaceChildren(...hits.map(({ i, why }) => el('li', { class: 'item search-hit', onclick: () => i.open ? i.open() : go(i.view, i.node) },
      el('div', {}, el('div', { class: 'name', text: i.t }), el('div', { class: 'meta', text: i.sub + (why ? ` · mentions “${why}”` : '') })))),
      hits.length ? '' : el('li', { class: 'hint', text: 'No matches. Try one word, or what it works out (stress, speed, life, size).' }));
  };
  input.addEventListener('input', render); render();
  input.addEventListener('keydown', e => { if (e.key === 'Enter') list.querySelector('.search-hit')?.click(); });
  openSheet(el('h3', { text: 'Search' }), input, list);
  setTimeout(() => input.focus(), 50);
}
window.CMS.search = { find: q => find(buildIndex(), q).map(h => ({ t: h.i.t, sub: h.i.sub, view: h.i.view, score: +h.score.toFixed(1), why: h.why })) };

// ---------- jobs ----------
const snapshot = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('cms.') && !k.startsWith('cms.book.') && k !== 'cms.jobs' && k !== 'cms.boot') o[k] = localStorage.getItem(k); } return o; };
const jobs = () => store.get('jobs', []);
function restore(job) {
  for (const k of Object.keys(snapshot())) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(job.data)) localStorage.setItem(k, v);
  store.set('boot', { mode: job.mode, view: job.view });
  location.reload();
}
function download(name, text, type = 'application/json') { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); a.remove(); }
function openJobs() {
  const name = el('input', { type: 'text', placeholder: 'Job name, e.g. Tool 4471 datum pins' }), list = el('div', { class: 'jobs' });
  const curMode = store.get('mode', 'composite'), curView = store.get('view.' + curMode);
  const render = () => {
    const J = jobs();
    list.replaceChildren(...(J.length ? J.map((j, i) => el('div', { class: 'job' },
      el('div', {}, el('div', { class: 'name', text: j.name }), el('div', { class: 'meta', text: `${new Date(j.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · opens ${$(`.tabs button[data-view="${j.view}"]`)?.textContent || j.view}` })),
      el('button', { class: 'chip', text: 'Open', onclick: () => restore(j) }),
      el('button', { class: 'chip', text: 'Export', onclick: () => download(`${j.name.replace(/[^\w-]+/g, '_')}.json`, JSON.stringify(j, null, 1)) }),
      el('button', { class: 'chip', text: 'Delete', onclick: () => { if (confirm(`Delete “${j.name}”?`)) { const K = jobs(); K.splice(i, 1); store.set('jobs', K); render(); } } }))) : [el('p', { class: 'hint', text: 'No saved jobs yet.' })]));
  };
  const file = el('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async () => {
    try { const j = JSON.parse(await file.files[0].text()); const arr = Array.isArray(j) ? j : [j]; if (!arr.every(x => x.name && x.data)) throw new Error('not a job file'); store.set('jobs', [...arr, ...jobs()]); render(); } catch (e) { alert('Could not import: ' + e.message); }
  } });
  render();
  openSheet(el('h3', { text: 'Jobs' }), el('p', { class: 'meta', text: 'A job saves every input in every tab, and reopens on the tab you are on now.' }),
    el('div', { class: 'job-save' }, name, el('button', { class: 'chip primary', text: 'Save current inputs', onclick: () => {
      const n = name.value.trim() || `Job ${new Date().toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}`;
      store.set('jobs', [{ name: n, at: Date.now(), mode: curMode, view: curView, data: snapshot() }, ...jobs()]); name.value = ''; render();
    } })), list,
    el('div', { class: 'chips', style: 'margin-top:14px' },
      el('button', { class: 'chip', text: 'Print / PDF this page', onclick: () => { $('#sheet').close(); setTimeout(() => window.print(), 200); } }),
      el('button', { class: 'chip', text: 'Export all jobs', onclick: () => download('engineering-jobs.json', JSON.stringify(jobs(), null, 1)) }),
      el('button', { class: 'chip', text: 'Import jobs…', onclick: () => file.click() }), file));
}

// ---------- imperial equivalents ----------
const CONV = { mm: [1 / 25.4, 'in', 3], m: [3.28084, 'ft', 2], 'm²': [10.7639, 'ft²', 2], MPa: [0.145038, 'ksi', 2], GPa: [145.038, 'ksi', 0], N: [0.224809, 'lbf', 1], kN: [224.809, 'lbf', 0],
  'N·m': [0.737562, 'lbf·ft', 2], kg: [2.20462, 'lb', 2], 'kg/m': [0.671969, 'lb/ft', 2], 'kg/m²': [0.204816, 'lb/ft²', 3], kW: [1.34102, 'hp', 2], 'g/m²': [0.0294935, 'oz/yd²', 2], 'mm²': [0.00155, 'in²', 4], 'cm⁴': [0.024025, 'in⁴', 3], 'cm³': [0.0610237, 'in³', 3], 'W/m²': [0.317, 'BTU/h·ft²', 1] };
let imperial = store.get('imperial', false);
const parseNum = s => { const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?(e-?\d+)?/i); return m ? +m[0] : NaN; };
function annotate() {
  for (const t of $$('.tile')) {
    const u = t.querySelector('.v small'), old = t.querySelector('.imp');
    if (!imperial || !u || !CONV[u.textContent.trim()]) { if (old) old.remove(); continue; }
    const [f, iu, dp] = CONV[u.textContent.trim()], v = parseNum(t.querySelector('.v').firstChild?.textContent);
    if (new RegExp(`\\d\\s*${iu.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`).test(t.querySelector('.d')?.textContent || '')) { if (old) old.remove(); continue; } // already shown
    const txt = Number.isFinite(v) ? `≈ ${fmt(v * f, dp)} ${iu}` : '';
    if (old) { if (old.textContent !== txt) old.textContent = txt; } else if (txt) t.querySelector('.v').after(el('div', { class: 'imp', text: txt }));
  }
  for (const lab of $$('label.field')) {
    const m = lab.firstChild?.textContent?.match(/\(([^)]+)\)\s*$/), inp = lab.querySelector('input[type=number]');
    let sp = lab.querySelector(':scope > .imp');
    if (!imperial || !m || !inp || !CONV[m[1]]) { if (sp) sp.remove(); continue; }
    const [f, iu, dp] = CONV[m[1]], txt = inp.value === '' ? '' : `= ${fmt(+inp.value * f, dp)} ${iu}`;
    if (!sp) { sp = el('span', { class: 'imp' }); inp.after(sp); }
    if (sp.textContent !== txt) sp.textContent = txt;
  }
}

// ---------- collapsible cards ----------
const collapsed = new Set(store.get('collapsed', []));
const cardKey = c => `${c.closest('.view')?.dataset.view}:${c.querySelector(':scope > .card-head h2')?.textContent}`;
function applyCollapsed() { for (const c of $$('.view.tool .card')) { const k = cardKey(c); if (!c.dataset.ck) { c.dataset.ck = '1'; c.classList.toggle('collapsed', collapsed.has(k)); } } }
document.addEventListener('click', e => {
  const h = e.target.closest('.view.tool .card > .card-head h2'); if (!h) return;
  const c = h.closest('.card'), k = cardKey(c); c.classList.toggle('collapsed');
  c.classList.contains('collapsed') ? collapsed.add(k) : collapsed.delete(k); store.set('collapsed', [...collapsed]);
});

let queued = false;
const tick = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; annotate(); applyCollapsed(); }); };
new MutationObserver(tick).observe($('main'), { childList: true, subtree: true });
document.addEventListener('input', tick);


// ---------- data checks register ----------
const CHECKS = [
  ['verified', 'Adhesive cure-speed and tensile curves', 'Every value found in the data-sheet text by scripts/check_curves.py.'],
  ['verified', 'Unit conversion factors', 'Compared with exact definitions (inch 25.4 mm, lb 0.45359237 kg, g 9.80665 m/s²) by tests/check.js.'],
  ['verified', 'Pt100 / Pt1000 equation', 'IEC 60751 Callendar–Van Dusen; 146.07 Ω at 120 °C matches the standard table.'],
  ['verified', 'Calculator hand checks', 'Beam second moment, fits, bolt preload change, element length and voltage drop match hand calculations (tests/check.js and earlier checks).'],
  ['sourced', 'Adhesive, prepreg and resin properties', 'Transcribed from the manufacturer data sheets linked in each info sheet, with conditions; estimates are marked ≈.'],
  ['sourced', 'Mechanical materials and fasteners', 'From the standard named; values tagged RS match RS Components documents.'],
  ['partial', 'Loctite strength build-up curves (EA 9461, 9466, 9497, 9483, 3430, E-120HP)', 'Traced from the data-sheet graphs by scripts/digitise_cure.py and overlaid on the originals to check the trace. Approximate: a few % in strength, about ±10% in time.'],
  ['partial', 'Tooling boards (Base, Sika)', 'Values quoted from the supplier data sheets as found in search results: the supplier sites were not reachable to read the sheets directly.'],
  ['partial', 'Thermocouple tables (K, J, T, N, E)', 'Entered at 100 °C steps without access to the NIST tables (the site is blocked here). Spot check: type K at 120 °C is 0.32 °C from NIST. Within about ±0.5 °C; not for calibration.'],
  ['unverified', 'BS 7671 cable ratings (Table 4D1A)', 'Entered from the standard\'s table without the document to hand. Check against your current edition before relying on them.'],
  ['unverified', 'Hardness conversion table', 'Approximate ISO 18265 / ASTM E140 values for steels, entered without the standard to hand.'],
  ['unverified', 'Reference tables (threads, drills, sheet gauges, keys, circlips, bearings, O-rings, ISO 2768, finish, IP / NEMA, fuse curves, colour codes, pinouts)', 'Compiled from the named standards and common catalogue tables without the documents to hand (scripts/build_reference.py). Good for a quick look-up; confirm critical sizes against the standard or the part maker.'],
  ['unverified', 'Material equivalents', 'Nearest common equivalents across EN, AISI/SAE, UNS and JIS. Equivalent grades are similar, not identical: check the specification before substituting.'],
  ['unverified', 'Formula book', 'Standard textbook relations written out by hand (scripts/build_formulas.py), with the Volkersen bond formula re-derived. Not yet cross-checked line by line against a handbook.'],
  ['guide', 'Galvanic series', 'Typical potentials in flowing sea water from published galvanic series; real behaviour depends on electrolyte, area ratio and finish.'],
  ['guide', 'Fault-finding guides', 'Common causes and fixes from general shop practice. A starting list for root cause analysis, not a procedure.'],
  ['guide', 'Drawing symbols', 'Drawn to show the shape of each symbol (ISO 1101 / ASME Y14.5, ISO 2553 / AWS A2.4, ISO 1302, IEC 60617, ISO 1219). Not to drawing-standard proportions.'],
  ['verified', 'ISA atmosphere (Aerodynamics)', 'Standard ISA equations; pressure, temperature and density at 0, 5, 11 and 20 km match the ICAO / ISO 2533 table (tests/check.js).'],
  ['model', 'Aerodynamics calculators', 'Textbook relations (parabolic drag polar, DATCOM lift slope, momentum theory, Breguet range, Anderson take-off roll). First estimates for sizing; hand checks of stall speed, turn radius and hover induced velocity in tests/check.js.'],
  ['model', 'Energy calculators', 'Wind (actuator-disc power capped at rating, log-law wind shear, Weibull spread of the mean speed), hydro (Darcy–Weisbach with Swamee–Jain, Joukowsky surge, approximate turbine envelopes), solar (peak sun hours with an estimated tilt and direction factor and a typical seasonal shape), storage and payback (simple, NPV, IRR, LCOE). First estimates: use measured site data, PVGIS-type solar data and supplier figures before investing.'],
  ['model', 'Radiation calculators', 'Spectrum (λ = c/f, E = hf), lighting (lumens to candela over the beam solid angle, inverse-square lux, the lumen method), refraction (Snell, critical angle, numerical aperture), thermal radiation (Stefan–Boltzmann, Wien, Planck), IR thermometer error (total-radiation T⁴ model with reflected background), UV dose (irradiance × time with point, line or flat fall-off), ICNIRP / EU 2006/25/EC daily UV limits, germicidal log reduction, and radio links (Friis free-space loss, first Fresnel zone, 4/3-Earth bulge and radio horizon). First estimates: lamp, sensor and radio data sheets, local regulations and measured values take precedence.'],
  ['model', 'Thermal calculators', 'Conduction through layered walls and pipes (series resistances, ln(r₂/r₁) for cylinders), convection (Churchill–Chu natural convection, flat-plate laminar/turbulent, Churchill–Bernstein cross-flow, Gnielinski pipe flow), plate-fin heatsinks (Bar-Cohen–Rohsenow channel convection, fin efficiency, envelope radiation), heat exchangers by ε-NTU (counter, parallel, 1-2 shell-and-tube, cross-flow unmixed), ideal-gas processes and air-standard cycles, compressor discharge temperature, heat-pump COP as a share of Carnot, Magnus dew point and Stull wet bulb, saturated steam from tables, and one-dimensional transient conduction (series solutions for a plate, cylinder and sphere). Fluid properties are fitted for typical temperatures. First estimates: manufacturer data, codes and measurements take precedence.'],
  ['model', 'Your imported data sheets', 'Values read from your own PDF or pasted text are suggestions picked by pattern matching, then checked by you on the check screen. The app marks them "not verified" and keeps only the numbers, never the file. Check them against the current sheet before design use.'],
  ['model', 'Motor and prop estimates', 'Motor current, thrust and hover come from a simple DC motor model (Kv, Rm, Io) and prop coefficients estimated from pitch ÷ diameter: expect ±15% against a thrust stand. ESC, wire and capacitor sizes are common rules of thumb.'],
  ['model', 'Systems calculators', 'Battery, fuel, hybrid, power budget, mass and balance and mission figures use standard relations (Ohm\'s law, BSFC, momentum theory, road load) with typical chemistry, engine and fuel values from common textbook and supplier ranges. Good for first sizing; replace with your component data.'],
  ['guide', 'Wing shapes, stealth shaping and EDF table', 'Qualitative pros and cons from aircraft design texts; RCS figures are commonly quoted orders of magnitude; EDF sizes are typical hobby specifications. The EDF calculator uses momentum theory with your efficiencies.'],
  ['guide', 'Aerodynamics typical values and default propeller coefficients', 'Typical ranges from aircraft design texts and drone component data; use measured or supplier values (propeller CT/CP from the maker) for real work.'],
  ['guide', 'Bonding moisture and temperature guidance', 'Dew point from the Magnus formula (verified to ±0.1 °C); wet-Tg drop and cure-time rules are rules of thumb for epoxies, not data-sheet values.'],
  ['guide', 'CNC cutting data', 'Typical starting values for good carbide tooling from general handbook ranges: the tool maker\'s data take precedence.'],
  ['guide', 'Heater element alloys, tool thermal properties', 'Typical handbook values; supplier resistance–temperature tables are more accurate.'],
  ['guide', 'Glossary', 'Short working definitions written for this app, not quoted from standards. Where a standard defines a term (ASME Y14.5, BS 7671, AS9102), the standard governs.'],
  ['model', 'Cure lag, blanket power, spring-in, PID, hot laminate properties', 'Simplified engineering models for planning. Each card states its assumptions.'],
];
const CHECK_LABEL = { verified: 'Verified', sourced: 'Sourced', partial: 'Partly verified', unverified: 'Not verified', guide: 'Typical values', model: 'Model / estimate' };
function openChecks() {
  openSheet(el('h3', { text: 'Data checks' }), el('p', { class: 'meta', text: 'How each data set and calculation in the app has been checked. Data sheets older than three years are flagged in the info sheets.' }),
    el('div', { class: 'table-wrap' }, el('table', { class: 'data checks' }, el('tbody', {}, CHECKS.map(([k, t, d]) => el('tr', {}, el('td', {}, el('span', { class: `chk chk-${k}`, text: CHECK_LABEL[k] })), el('th', { text: t }), el('td', { class: 'cond', text: d })))))));
}

// ---------- header buttons ----------
const impBtn = el('button', { class: 'icon-btn', 'aria-pressed': String(imperial), title: 'Show imperial equivalents', text: 'in', onclick: () => { imperial = !imperial; store.set('imperial', imperial); impBtn.setAttribute('aria-pressed', String(imperial)); annotate(); } });
$('.topbar').append(el('div', { class: 'actions' },
  (() => { const b = el('button', { class: 'icon-btn', title: 'Search (⌘K)', 'aria-label': 'Search', onclick: openSearch }); b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; return b; })(),
  el('button', { class: 'icon-btn', title: 'Saved jobs, export and print', text: 'Jobs', onclick: openJobs }),
  el('button', { class: 'icon-btn', title: 'How the data has been checked', text: 'Data', onclick: openChecks }), impBtn));
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); openSearch(); } });
tick();

// ---------- problems banner: shows script errors and tabs that failed to draw, instead of a blank page ----------
const errs = window.__errs || [];
function banner() {
  let b = $('#problem'); if (!b) { b = el('div', { id: 'problem', class: 'problem', role: 'alert' }); document.body.prepend(b); }
  b.replaceChildren(el('b', { text: 'Something did not load. ' }), errs.slice(-3).join(' · '), ' ', el('button', { class: 'chip', text: 'Reload', onclick: () => location.reload() }));
}
window.addEventListener('error', () => banner()); // the inline script in <head> records the message
window.addEventListener('unhandledrejection', e => { errs.push(String(e.reason?.message || e.reason)); banner(); });
if (errs.length) banner();
setTimeout(() => { const empty = $$('.view.tool').filter(v => !v.children.length).map(v => $(`.tabs button[data-view="${v.dataset.view}"]`)?.textContent); if (empty.length) { errs.push(`Empty tabs: ${empty.join(', ')}. Reload; if it stays, note the version (${$('.ver')?.textContent}).`); banner(); } }, 4000);
})();
