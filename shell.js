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
function buildIndex() {
  const idx = [];
  for (const b of $$('.tabs button')) {
    const mode = $(`.modes button[data-mode="${b.dataset.mode}"]`).textContent;
    idx.push({ t: b.textContent, sub: `${mode} tab`, view: b.dataset.view });
    for (const h of $$(`#view-${b.dataset.view} .card-head h2`)) idx.push({ t: h.textContent, sub: `${mode} › ${b.textContent}`, view: b.dataset.view, node: h.closest('.card') });
  }
  const T = window.THERM;
  if (T) for (const m of T.mats()) idx.push({ t: m.name, sub: `${m.group} · CTE ${fmt(m.cte, 1)} µm/m·K`, view: m.group === 'Tooling board' || /tool|bush|invar|cfrp|gfrp|graphite|nickel/i.test(m.id) ? 'tooling' : 'materials' });
  if (T) for (const a of T.adhesives()) idx.push({ t: `${a.brand} ${a.product}${a.variant ? ' ' + a.variant : ''}`, sub: `Adhesive · ${a.chemistry || ''}`, view: 'adhesives' });
  for (const r of $$('#cat-resins tbody tr')) { const c = r.children; if (c.length > 1) idx.push({ t: `${c[0].textContent} ${c[1].textContent}`, sub: 'Resin system', view: 'catalog' }); }
  return idx;
}
function openSearch() {
  const idx = buildIndex(), input = el('input', { type: 'search', placeholder: 'Search tabs, calculators, materials, adhesives, resins', autocomplete: 'off' }), list = el('ul', { class: 'list search-list' });
  const render = () => {
    const q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = (q.length ? idx.filter(i => q.every(w => (i.t + ' ' + i.sub).toLowerCase().includes(w))) : idx.filter(i => !i.node && /tab$/.test(i.sub))).slice(0, 60);
    list.replaceChildren(...hits.map(i => el('li', { class: 'item search-hit', onclick: () => go(i.view, i.node) }, el('div', {}, el('div', { class: 'name', text: i.t }), el('div', { class: 'meta', text: i.sub })))),
      hits.length ? '' : el('li', { class: 'hint', text: 'No matches' }));
  };
  input.addEventListener('input', render); render();
  openSheet(el('h3', { text: 'Search' }), input, list);
  setTimeout(() => input.focus(), 50);
}

// ---------- jobs ----------
const snapshot = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('cms.') && k !== 'cms.jobs' && k !== 'cms.boot') o[k] = localStorage.getItem(k); } return o; };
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

// ---------- header buttons ----------
const impBtn = el('button', { class: 'icon-btn', 'aria-pressed': String(imperial), title: 'Show imperial equivalents', text: 'in', onclick: () => { imperial = !imperial; store.set('imperial', imperial); impBtn.setAttribute('aria-pressed', String(imperial)); annotate(); } });
$('.topbar').append(el('div', { class: 'actions' },
  (() => { const b = el('button', { class: 'icon-btn', title: 'Search (⌘K)', 'aria-label': 'Search', onclick: openSearch }); b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; return b; })(),
  el('button', { class: 'icon-btn', title: 'Saved jobs, export and print', text: 'Jobs', onclick: openJobs }), impBtn));
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); openSearch(); } });
tick();
})();
