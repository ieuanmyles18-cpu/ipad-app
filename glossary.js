// Glossary: one tab per section (its own terms + general engineering/quality terms), plus tap-to-explain
// for abbreviations that appear anywhere in the section's pages.
(() => {
const { el, store, showTip, hideTip } = window.CMS;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const VIEW = { composite: 'glc', mechanical: 'glm', electrical: 'gle', aero: 'gla', systems: 'gls', energy: 'gln', radiation: 'glr', heat: 'glt' };
const SEC_NAME = { composite: 'Composite', mechanical: 'Mechanical', electrical: 'Electrical', aero: 'Aerodynamics', systems: 'Systems', energy: 'Energy', radiation: 'Radiation', heat: 'Thermal', general: 'General engineering & quality' };
let TERMS = [], BASE = [];

const modeNow = () => Object.keys(VIEW).find(m => $(`.modes [data-mode=${m}]`)?.getAttribute('aria-pressed') === 'true' || $(`.modes [data-mode=${m}]`)?.getAttribute('aria-selected') === 'true')
  || (store.get('mode') in VIEW ? store.get('mode') : 'composite');
const norm = s => s.toLowerCase().replace(/[^a-z0-9&µ]+/g, ' ').trim();

function render(sec) {
  const host = $(`#view-${VIEW[sec]}`);
  if (!host) return;
  const st = Object.assign({ scope: 'sec', q: '', cat: '' }, store.get('gl.' + sec, {}));
  const save = () => store.set('gl.' + sec, st);
  const q = el('input', { type: 'search', placeholder: 'Search terms, e.g. OML, preload, RCD', value: st.q, class: 'gl-q', 'aria-label': 'Search the glossary' });
  const cat = el('select', { 'aria-label': 'Topic' });
  const list = el('div', { class: 'gl-list' }), count = el('span', { class: 'hint' });
  const scopes = [['sec', SEC_NAME[sec]], ['sym', 'Symbols'], ['general', 'General & quality'], ['all', 'All sections']];
  const chipRow = el('div', { class: 'chips' }, scopes.map(([v, t]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(st.scope === v), text: t,
    onclick: e => { st.scope = v; st.cat = ''; [...e.currentTarget.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); fillCats(); draw(); } })));
  const pool = () => TERMS.filter(t => st.scope === 'all' ? true : st.scope === 'general' ? t.sec === 'general' : st.scope === 'sym' ? t.sym && (t.sec === sec || t.sec === 'general') : t.sec === sec || t.sec === 'general');
  function fillCats() {
    const cats = [...new Set(pool().map(t => (st.scope === 'all' || (st.scope === 'sec' && t.sec === 'general') ? (t.sec === 'general' ? 'General · ' : SEC_NAME[t.sec] + ' · ') : '') + t.cat))].sort();
    cat.replaceChildren(el('option', { value: '', text: 'All topics' }), ...cats.map(c => el('option', { value: c, text: c, selected: c === st.cat })));
    if (!cats.includes(st.cat)) st.cat = '';
  }
  const catOf = t => (st.scope === 'all' || (st.scope === 'sec' && t.sec === 'general') ? (t.sec === 'general' ? 'General · ' : SEC_NAME[t.sec] + ' · ') : '') + t.cat;
  function draw() {
    save();
    const words = norm(st.q).split(' ').filter(Boolean);
    const hits = pool().filter(t => (!st.cat || catOf(t) === st.cat) && words.every(w => norm(`${t.t} ${t.full} ${t.def} ${t.cat}`).includes(w)))
      .sort((a, b) => {
        // an exact abbreviation match first, then A–Z
        const ex = x => words.length === 1 && norm(x.t).split(' ').includes(words[0]) ? 0 : 1;
        return ex(a) - ex(b) || a.t.localeCompare(b.t, 'en', { sensitivity: 'base' });
      });
    count.textContent = `${hits.length} of ${pool().length} terms`;
    let letter = '';
    const rows = [];
    for (const t of hits) {
      const L = /^[a-z]/i.test(t.t) ? t.t[0].toUpperCase() : '#';
      if (!words.length && L !== letter) { letter = L; rows.push(el('div', { class: 'gl-letter', text: L })); }
      rows.push(el('div', { class: 'gl-row', id: `gl-${sec}-${slug(t)}` },
        el('div', { class: 'gl-term' + (t.sym ? ' has-sym' : '') }, t.sym ? window.CMS.symSvg?.(t.sym) : null, el('div', {}, el('b', { text: t.t }), t.full ? el('span', { class: 'gl-full', text: t.full }) : null)),
        el('div', { class: 'gl-def' }, t.def ? el('span', { text: t.def }) : null,
          el('span', { class: 'gl-cat', text: st.scope === 'all' || t.sec === 'general' ? `${SEC_NAME[t.sec]} · ${t.cat}` : t.cat }))));
    }
    list.replaceChildren(...(rows.length ? rows : [el('p', { class: 'note', text: 'No matching terms. Try "All sections".' })]));
  }
  q.addEventListener('input', () => { st.q = q.value; draw(); });
  cat.addEventListener('change', () => { st.cat = cat.value; draw(); });
  fillCats();
  host.replaceChildren(el('div', { class: 'card gl-card' },
    el('div', { class: 'card-head' }, el('h2', { text: 'Glossary' }), count),
    el('div', { class: 'gl-controls' }, q, cat), chipRow,
    el('p', { class: 'note', text: 'Abbreviations used in this section\'s pages are underlined with dots: tap one to see what it means. Some abbreviations mean different things in different fields (RTD, IP, CSA); each section shows its own meaning.' }),
    list));
  draw();
  host._gl = { st, q, draw, chipRow, fillCats };
}
const slug = t => norm(t.t).replace(/ /g, '-');

// open a term in the current section's glossary (from search or a tapped abbreviation)
function show(term) {
  const sec = term.sec === 'general' ? modeNow() : term.sec;
  const host = $(`#view-${VIEW[sec]}`);
  if (modeNow() !== sec) $(`.modes [data-mode=${sec}]`)?.click();
  window.CMS.setView(VIEW[sec]);
  const g = host._gl; if (!g) return;
  g.st.scope = term.sec === 'general' && sec !== modeNow() ? 'general' : 'sec';
  [...g.chipRow.children].forEach((b, i) => b.setAttribute('aria-pressed', String(['sec', 'sym', 'general', 'all'][i] === g.st.scope)));
  g.st.q = term.t.split(' / ')[0]; g.q.value = g.st.q; g.st.cat = ''; g.fillCats(); g.draw();
  requestAnimationFrame(() => { const r = $(`#gl-${sec}-${slug(term)}`); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.add('gl-flash'); setTimeout(() => r.classList.remove('gl-flash'), 1600); } });
}

// ---------- tap-to-explain abbreviations in the section's pages ----------
// Only abbreviation-like tokens (two or more capitals, or a few well-known mixed-case symbols) are linked,
// and only to the meaning used in the current section or the general list.
const MIXED = new Set(['Tg', 'Vf', 'Vc', 'Ra', 'Rz', 'Cpk']);
let RX = {}, MAP = {};
function buildIndex() {
  for (const sec of Object.keys(VIEW)) {
    const m = new Map();
    for (const t of TERMS) {
      if ((t.sec !== sec && t.sec !== 'general') || t.sym) continue;
      for (const tok of t.t.split(/\s*\/\s*|\s+\(|\)/).map(s => s.trim())) {
        if (!/^[A-Z][A-Za-z0-9&+]{1,6}$/.test(tok)) continue;
        if ((tok.match(/[A-Z]/g) || []).length < 2 && !MIXED.has(tok)) continue;
        if (!m.has(tok) || t.sec === sec) m.set(tok, t); // section meaning wins over general
      }
    }
    MAP[sec] = m;
    const keys = [...m.keys()].sort((a, b) => b.length - a.length).map(k => k.replace(/[&+]/g, '\\$&'));
    RX[sec] = keys.length ? new RegExp(`(^|[^A-Za-z0-9])(${keys.join('|')})(?![A-Za-z0-9])`, 'g') : null;
  }
}
const SKIP = 'input,textarea,select,option,button,abbr,a,script,style,svg,h2,code,.tile .v,.gl-card,dialog,.problem';
let busy = false;
function link() {
  const sec = modeNow(), rx = RX[sec];
  if (!rx || busy) return;
  const view = $('.view:not([hidden])');
  if (!view || view.id === `view-${VIEW[sec]}`) return;
  busy = true;
  const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT, { acceptNode: n => !n.nodeValue.trim() || n.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; for (let n; (n = walker.nextNode());) { rx.lastIndex = 0; if (rx.test(n.nodeValue)) nodes.push(n); }
  for (const n of nodes) {
    const s = n.nodeValue, frag = document.createDocumentFragment(); let i = 0; rx.lastIndex = 0;
    for (let m; (m = rx.exec(s));) {
      const at = m.index + m[1].length, t = MAP[sec].get(m[2]);
      frag.append(s.slice(i, at), el('abbr', { class: 'gl', tabindex: 0, 'data-t': m[2], title: t.full || t.def, text: m[2] }));
      i = at + m[2].length;
    }
    frag.append(s.slice(i));
    // a label laid out as a grid would put each piece on its own row: keep the linked text together in one span
    if (n.parentElement.matches('.field, .tile .k, .tile .d')) { const sp = document.createElement('span'); sp.append(frag); n.replaceWith(sp); } else n.replaceWith(frag);
  }
  busy = false;
}
let timer = 0;
const soon = () => { clearTimeout(timer); timer = setTimeout(link, 250); };
document.addEventListener('click', e => {
  const a = e.target.closest('abbr.gl');
  if (!a) { if (!e.target.closest('#tip, svg')) hideTip(); return; }
  e.preventDefault(); e.stopPropagation();
  const t = MAP[modeNow()].get(a.dataset.t); if (!t) return;
  const r = a.getBoundingClientRect();
  showTip({ clientX: r.left, clientY: r.bottom - 6 }, [el('div', { class: 'tl', text: t.full ? `${a.dataset.t} · ${t.full}` : a.dataset.t }), t.def ? el('div', { class: 'tv gl-tipdef', text: t.def }) : null,
    el('div', { class: 'tv gl-tipsec', text: `${SEC_NAME[t.sec]} glossary · ${t.cat}` })].filter(Boolean));
}, true);

fetch('data/glossary.json').then(r => r.json()).then(d => {
  BASE = d.terms;
  const refresh = () => {
    TERMS = [...BASE, ...(store.get('book.terms', []) || []).map(t => ({ ...t, cat: 'My terms' }))];
    for (const sec of Object.keys(VIEW)) render(sec);
    buildIndex();
  };
  refresh();
  window.CMS.glossary = { terms: () => TERMS, show, refresh };
  new MutationObserver(soon).observe($('main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  link();
}).catch(e => { (window.__errs = window.__errs || []).push('Glossary: ' + e.message); });
})();
