// My book: favourites and notes on any calculator or table card, your own glossary terms and reference values,
// quality tools (8D, 5 Whys, fishbone) and printing. Everything is kept on this device (localStorage, cms.book.*)
// and has its own export/import (jobs do not touch it).
(() => {
const { el, sv, store, openSheet } = window.CMS;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const U = window.CMS.ui;
const get = (k, d) => store.get('book.' + k, d), set = (k, v) => store.set('book.' + k, v);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toISOString().slice(0, 10);
const keyOf = c => `${c.closest('.view')?.dataset.view}:${c.querySelector(':scope > .card-head h2')?.textContent || ''}`;
const modeOf = view => $(`.tabs button[data-view="${view}"]`)?.dataset.mode;
const tabName = view => $(`.tabs button[data-view="${view}"]`)?.textContent || view;

// ---------- star and note buttons on every card ----------
function decorate() {
  const fav = new Set(get('fav', []).map(f => f.k)), notes = get('notes', {});
  for (const c of $$('.view.tool .card')) {
    const head = c.querySelector(':scope > .card-head'); if (!head || !head.querySelector('h2')) continue;
    const k = keyOf(c);
    let bar = head.querySelector(':scope > .bk-bar');
    if (!bar) {
      bar = el('span', { class: 'bk-bar' },
        el('button', { class: 'bk-star', type: 'button', title: 'Add to favourites', 'aria-label': 'Favourite', onclick: e => { e.stopPropagation(); toggleFav(c); } }),
        el('button', { class: 'bk-note', type: 'button', title: 'Add a note to this card', 'aria-label': 'Note', text: '✎', onclick: e => { e.stopPropagation(); editNote(c); } }));
      head.append(bar);
    }
    const on = fav.has(k), star = bar.querySelector('.bk-star');
    if (star.textContent !== (on ? '★' : '☆')) { star.textContent = on ? '★' : '☆'; star.setAttribute('aria-pressed', String(on)); }
    const txt = notes[k], shown = c.querySelector(':scope > .bk-cardnote');
    if (txt && (!shown || shown.dataset.t !== txt)) { shown?.remove(); head.after(el('div', { class: 'bk-cardnote', 'data-t': txt, title: 'Tap to edit', onclick: () => editNote(c) }, el('b', { text: 'My note: ' }), txt)); }
    else if (!txt && shown && !shown.classList.contains('editing')) shown.remove();
  }
}
function toggleFav(c) {
  const k = keyOf(c), list = get('fav', []), i = list.findIndex(f => f.k === k), view = c.closest('.view').dataset.view;
  if (i >= 0) list.splice(i, 1); else list.push({ k, view, title: c.querySelector('.card-head h2').textContent, mode: modeOf(view), at: today() });
  set('fav', list); decorate();
}
function editNote(c) {
  const k = keyOf(c), notes = get('notes', {}), old = c.querySelector(':scope > .bk-cardnote'); old?.remove();
  const ta = el('textarea', { rows: 3, placeholder: 'Your note: values you use, supplier, where it applies…' }); ta.value = notes[k] || '';
  const save = () => { const v = ta.value.trim(); const n = get('notes', {}); if (v) n[k] = v; else delete n[k]; set('notes', n); box.remove(); decorate(); };
  const box = el('div', { class: 'bk-cardnote editing' }, ta, el('div', { class: 'bk-row' }, el('button', { class: 'chip primary', type: 'button', text: 'Save', onclick: save }), el('button', { class: 'chip', type: 'button', text: 'Cancel', onclick: () => { box.remove(); decorate(); } })));
  c.classList.remove('collapsed'); c.querySelector(':scope > .card-head').after(box); ta.focus();
}
function goTo(view, title) {
  const tab = $(`.tabs button[data-view="${view}"]`); if (!tab) return;
  const m = $(`.modes button[data-mode="${tab.dataset.mode}"]`); if (m.getAttribute('aria-pressed') !== 'true') m.click();
  tab.click(); $('#sheet').close();
  const card = [...$$(`#view-${view} .card`)].find(c => c.querySelector(':scope > .card-head h2')?.textContent === title);
  if (card) requestAnimationFrame(() => { card.classList.remove('collapsed'); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1400); });
}

// ---------- printing (favourites, a quality record) ----------
function printNodes(title, nodes) {
  let area = $('#print-area'); area?.remove();
  area = el('div', { id: 'print-area' }, el('h1', { text: title }), el('p', { class: 'meta', text: `The Engineer Handbook · printed ${today()}` }), ...nodes);
  document.body.append(area); document.body.classList.add('print-area-on');
  $('#sheet').close();
  const done = () => { document.body.classList.remove('print-area-on'); area.remove(); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  setTimeout(() => window.print(), 80);
}
function cloneCard(c) {
  const k = c.cloneNode(true);
  const si = c.querySelectorAll('input, select, textarea'), ki = k.querySelectorAll('input, select, textarea');
  si.forEach((s, i) => { const d = ki[i]; if (!d) return; if (s.tagName === 'SELECT') [...d.options].forEach((o, j) => o.toggleAttribute('selected', j === s.selectedIndex)); else if (s.type === 'checkbox') d.toggleAttribute('checked', s.checked); else d.setAttribute('value', s.value); });
  k.classList.remove('collapsed'); k.querySelectorAll('.bk-bar').forEach(b => b.remove());
  return k;
}
function printFavourites() {
  const list = get('fav', []); if (!list.length) return;
  const cards = list.map(f => [...$$(`#view-${f.view} .card`)].find(c => c.querySelector(':scope > .card-head h2')?.textContent === f.title)).filter(Boolean).map(cloneCard);
  printNodes('My favourites', cards);
}

// ---------- quality tools ----------
const D8 = [['D0', 'Plan and emergency response'], ['D1', 'Team'], ['D2', 'Describe the problem (what, where, when, how many: IS / IS NOT)'], ['D3', 'Containment actions'], ['D4', 'Root cause (and why it escaped)'], ['D5', 'Permanent corrective actions chosen'], ['D6', 'Implement and verify'], ['D7', 'Prevent recurrence (FMEA, procedures, lessons learned)'], ['D8', 'Close and recognise the team']];
const BONES = ['Man (people)', 'Machine', 'Method', 'Material', 'Measurement', 'Environment'];
const QTYPES = { '8d': '8D report', 'why': '5 Whys', 'fish': 'Fishbone (Ishikawa)' };
function blankQA(type) { return { id: uid(), type, title: '', date: today(), owner: '', ref: '', f: {} }; }
function fishSvg(q) {
  const s = sv('svg', { viewBox: '0 0 760 300', role: 'img', 'aria-label': 'Fishbone diagram' }), k = [], INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';
  k.push(sv('line', { x1: 30, y1: 150, x2: 600, y2: 150, stroke: INK, 'stroke-width': 3 }), sv('rect', { x: 605, y: 115, width: 145, height: 70, rx: 6, fill: 'none', stroke: INK, 'stroke-width': 2 }));
  const prob = (q.f.problem || 'Problem').slice(0, 60), words = prob.split(' '); let lines = [''];
  for (const w of words) { if ((lines[lines.length - 1] + ' ' + w).length > 20) lines.push(w); else lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + w; }
  lines.slice(0, 3).forEach((t, i) => k.push(sv('text', { x: 677, y: 145 + (i - (Math.min(lines.length, 3) - 1) / 2) * 16, 'text-anchor': 'middle', fill: INK, 'font-size': 13, 'font-weight': 600, text: t })));
  BONES.forEach((b, i) => { const top = i < 3, x = 180 + (i % 3) * 160, y2 = top ? 40 : 260;
    k.push(sv('line', { x1: x, y1: y2, x2: x + 70, y2: 150, stroke: INK, 'stroke-width': 2 }), sv('text', { x, y: top ? y2 - 10 : y2 + 20, 'text-anchor': 'middle', fill: INK, 'font-size': 12, 'font-weight': 700, text: b }));
    (q.f['b' + i] || '').split('\n').map(t => t.trim()).filter(Boolean).slice(0, 4).forEach((t, j) => { const f = (j + 1) / 5, bx = x + 70 * f, by = y2 + (150 - y2) * f;
      k.push(sv('line', { x1: bx - 60, y1: by, x2: bx, y2: by, stroke: DIM, 'stroke-width': 1 }), sv('text', { x: bx - 62, y: by + 4, 'text-anchor': 'end', fill: DIM, 'font-size': 10.5, text: t.length > 22 ? t.slice(0, 21) + '…' : t })); }); });
  s.append(...k); return s;
}
function qaForm(q, back) {
  const list = get('qa', []);
  const inp = (k, ph, rows) => { const n = rows ? el('textarea', { rows, placeholder: ph || '' }) : el('input', { type: 'text', placeholder: ph || '' }); n.value = q.f[k] || ''; n.addEventListener('input', () => { q.f[k] = n.value; if (k.startsWith('b') || k === 'problem') redraw(); }); return n; };
  const head = (k, ph) => { const n = el('input', { type: 'text', placeholder: ph }); n.value = q[k] || ''; n.addEventListener('input', () => { q[k] = n.value; }); return n; };
  const fish = el('div', { class: 'chart-wrap' }), redraw = () => { if (q.type === 'fish') fish.replaceChildren(fishSvg(q)); };
  let body;
  if (q.type === '8d') body = D8.map(([d, t]) => el('label', { class: 'field qa-field' }, el('span', {}, el('b', { text: d + ' ' }), t), inp(d, '', 3)));
  else if (q.type === 'why') body = [el('label', { class: 'field qa-field' }, 'Problem statement', inp('problem', 'What happened, where, when, how much', 2)),
    ...[1, 2, 3, 4, 5].map(i => el('label', { class: 'field qa-field' }, `Why ${i}?`, inp('w' + i, i === 1 ? 'Why did the problem happen?' : `Why did answer ${i - 1} happen?`, 2))),
    el('label', { class: 'field qa-field' }, 'Root cause', inp('root', '', 2)), el('label', { class: 'field qa-field' }, 'Corrective action (owner, date)', inp('action', '', 2)),
    U.note('Stop when the answer is a cause you can act on and that would prevent recurrence; it may take fewer or more than five. Check each step with evidence.')];
  else body = [el('label', { class: 'field qa-field' }, 'Problem (the fish head)', inp('problem', 'Effect to explain', 2)), fish,
    el('div', { class: 'qa-bones' }, BONES.map((b, i) => el('label', { class: 'field qa-field' }, b, inp('b' + i, 'One possible cause per line', 3)))),
    el('label', { class: 'field qa-field' }, 'Most likely causes to test', inp('likely', '', 2))];
  redraw();
  const save = () => { const all = get('qa', []), i = all.findIndex(x => x.id === q.id); q.saved = today(); if (i >= 0) all[i] = q; else all.unshift(q); set('qa', all); back(); };
  const printOne = () => { save(); const v = el('div', { class: 'qa-print' }, el('h2', { text: `${QTYPES[q.type]}: ${q.title || 'untitled'}` }), el('p', { class: 'meta', text: `Ref ${q.ref || '–'} · owner ${q.owner || '–'} · ${q.date}` }),
      q.type === 'fish' ? fishSvg(q) : null,
      ...(q.type === '8d' ? D8.map(([d, t]) => [d + ' ' + t, q.f[d]]) : q.type === 'why' ? [['Problem', q.f.problem], ...[1, 2, 3, 4, 5].map(i => ['Why ' + i, q.f['w' + i]]), ['Root cause', q.f.root], ['Corrective action', q.f.action]] : [['Problem', q.f.problem], ...BONES.map((b, i) => [b, q.f['b' + i]]), ['Most likely causes', q.f.likely]])
        .filter(([, v]) => v).map(([k, v]) => el('div', { class: 'qa-p' }, el('h4', { text: k }), el('p', { text: v }))));
    printNodes(QTYPES[q.type], [v]); };
  return [el('div', { class: 'bk-row' }, el('button', { class: 'chip', type: 'button', text: '‹ Back', onclick: back }), el('b', { text: QTYPES[q.type] })),
    el('div', { class: 'tk-controls' }, el('label', { class: 'field' }, 'Title', head('title', 'e.g. Porosity on skin panel 4471')), el('label', { class: 'field' }, 'Reference (NCR / ECO)', head('ref', 'NCR-0123')), el('label', { class: 'field' }, 'Owner', head('owner', '')), el('label', { class: 'field' }, 'Date', (() => { const n = head('date', ''); n.type = 'date'; return n; })())),
    ...body, el('div', { class: 'bk-row' }, el('button', { class: 'chip primary', type: 'button', text: 'Save', onclick: save }), el('button', { class: 'chip', type: 'button', text: 'Print / PDF', onclick: printOne }),
      list.some(x => x.id === q.id) ? el('button', { class: 'chip', type: 'button', text: 'Delete', onclick: () => { if (confirm('Delete this record?')) { set('qa', get('qa', []).filter(x => x.id !== q.id)); back(); } } }) : null)];
}

// ---------- the Book sheet ----------
let section = 'fav';
function openBook(sec) {
  if (sec) section = sec;
  const body = el('div', { class: 'bk-body' });
  const tabs = [['fav', 'Favourites'], ['notes', 'Notes'], ['terms', 'My terms'], ['values', 'My values'], ['qa', 'Quality tools']];
  const st = { s: section };
  const chips = U.chips(st, 's', tabs, () => { section = st.s; draw(); });
  // favourites keep the order you give them: it is also the order they print in
  function moveFav(i, d) { const l = get('fav', []), j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; set('fav', l); draw(); }
  function draw() {
    const S = section;
    if (S === 'fav') {
      const list = get('fav', []);
      body.replaceChildren(list.length ? el('div', { class: 'bk-row' }, el('button', { class: 'chip primary', type: 'button', text: 'Print favourites / save as PDF', onclick: printFavourites })) : null,
        list.length ? el('ul', { class: 'list bk-favs' }, list.map((f, i) => el('li', { class: 'item search-hit', onclick: () => goTo(f.view, f.title) }, el('div', {}, el('div', { class: 'name', text: '★ ' + f.title }), el('div', { class: 'meta', text: `${f.mode || ''} › ${tabName(f.view)}` })),
          el('div', { class: 'bk-ord' },
            el('button', { class: 'chip bk-up', type: 'button', text: '↑', title: 'Move up', 'aria-label': `Move ${f.title} up`, disabled: i === 0 ? '' : null, onclick: e => { e.stopPropagation(); moveFav(i, -1); } }),
            el('button', { class: 'chip bk-down', type: 'button', text: '↓', title: 'Move down', 'aria-label': `Move ${f.title} down`, disabled: i === list.length - 1 ? '' : null, onclick: e => { e.stopPropagation(); moveFav(i, 1); } }),
            el('button', { class: 'chip', type: 'button', text: 'Remove', onclick: e => { e.stopPropagation(); set('fav', get('fav', []).filter(x => x.k !== f.k)); decorate(); draw(); } })))))
          : U.note('Tap ☆ on any calculator or table card to add it here. Favourites can be printed together as your own reference sheet; use ↑ and ↓ to put them in the order you want.'));
    } else if (S === 'notes') {
      const notes = get('notes', {}), free = get('free', []);
      const t = el('input', { type: 'text', placeholder: 'Title' }), b = el('textarea', { rows: 4, placeholder: 'Note: values, settings, contacts, lessons learned…' });
      body.replaceChildren(el('h4', { text: 'New note' }), t, b, el('div', { class: 'bk-row' }, el('button', { class: 'chip primary', type: 'button', text: 'Add note', onclick: () => { if (!b.value.trim() && !t.value.trim()) return; set('free', [{ id: uid(), title: t.value.trim() || 'Note', body: b.value.trim(), at: today() }, ...get('free', [])]); draw(); } })),
        free.length ? el('h4', { text: 'My notes' }) : null,
        ...free.map(n => el('details', { class: 'bk-note-item' }, el('summary', {}, el('b', { text: n.title }), el('span', { class: 'meta', text: '  ' + n.at })), el('p', { class: 'bk-pre', text: n.body }),
          el('button', { class: 'chip', type: 'button', text: 'Delete', onclick: () => { if (confirm('Delete this note?')) { set('free', get('free', []).filter(x => x.id !== n.id)); draw(); } } }))),
        Object.keys(notes).length ? el('h4', { text: 'Notes on cards' }) : null,
        ...Object.entries(notes).map(([k, v]) => { const [view, ...tt] = k.split(':'), title = tt.join(':'); return el('div', { class: 'item search-hit', onclick: () => goTo(view, title) }, el('div', {}, el('div', { class: 'name', text: title }), el('div', { class: 'meta', text: tabName(view) }), el('p', { class: 'bk-pre', text: v }))); }));
    } else if (S === 'terms') {
      const terms = get('terms', []);
      const I = { t: el('input', { type: 'text', placeholder: 'Term or abbreviation, e.g. KTL' }), full: el('input', { type: 'text', placeholder: 'Stands for (optional)' }), def: el('textarea', { rows: 2, placeholder: 'Meaning' }),
        sec: U.sel('general', [['general', 'All sections'], ['composite', 'Composite'], ['mechanical', 'Mechanical'], ['electrical', 'Electrical'], ['aero', 'Aerodynamics'], ['systems', 'Systems'], ['energy', 'Energy'], ['radiation', 'Radiation'], ['heat', 'Thermal']]) };
      body.replaceChildren(U.note('Your own terms appear in the glossary (topic "My terms"), in search, and as tap-to-explain abbreviations.'),
        el('div', { class: 'tk-controls' }, el('label', { class: 'field' }, 'Term', I.t), el('label', { class: 'field' }, 'Stands for', I.full), el('label', { class: 'field' }, 'Section', I.sec)), I.def,
        el('div', { class: 'bk-row' }, el('button', { class: 'chip primary', type: 'button', text: 'Add term', onclick: () => { if (!I.t.value.trim()) return; set('terms', [...get('terms', []), { id: uid(), t: I.t.value.trim(), full: I.full.value.trim(), def: I.def.value.trim(), sec: I.sec.value, cat: 'My terms', mine: true }]); window.CMS.glossary?.refresh(); draw(); } })),
        terms.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('tbody', {}, terms.map(x => el('tr', {}, el('th', { text: x.t }), el('td', { text: x.full }), el('td', { class: 'cond', text: x.def }), el('td', { text: x.sec }),
          el('td', {}, el('button', { class: 'chip', type: 'button', text: 'Delete', onclick: () => { set('terms', get('terms', []).filter(y => y.id !== x.id)); window.CMS.glossary?.refresh(); draw(); } }))))))) : null);
    } else if (S === 'values') {
      const vals = get('values', []);
      const I = { cat: el('input', { type: 'text', placeholder: 'Group, e.g. Company adhesives' }), item: el('input', { type: 'text', placeholder: 'Item, e.g. AB-120 lap shear' }), value: el('input', { type: 'text', placeholder: 'Value' }), unit: el('input', { type: 'text', placeholder: 'Unit' }), src: el('input', { type: 'text', placeholder: 'Source / spec / date' }) };
      const q = el('input', { type: 'search', class: 'ref-q', placeholder: 'Filter my values' });
      const table = el('div');
      const drawT = () => { const w = q.value.toLowerCase(), rows = get('values', []).filter(v => !w || `${v.cat} ${v.item} ${v.value} ${v.unit} ${v.src}`.toLowerCase().includes(w)).sort((a, b) => (a.cat || '').localeCompare(b.cat || '') || a.item.localeCompare(b.item));
        table.replaceChildren(rows.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Group', 'Item', 'Value', 'Source', ''].map(h => el('th', { text: h })))),
          el('tbody', {}, rows.map(v => el('tr', {}, el('td', { text: v.cat }), el('th', { text: v.item }), el('td', { class: 'num', text: `${v.value} ${v.unit}` }), el('td', { class: 'cond', text: v.src }),
            el('td', {}, el('button', { class: 'chip', type: 'button', text: 'Delete', onclick: () => { set('values', get('values', []).filter(y => y.id !== v.id)); drawT(); } })))))))
          : U.note(vals.length ? 'No matches.' : 'Add your company\'s materials, adhesives, standard parts, machine settings or any value you look up often. They are searchable from ⌘K.')); };
      q.addEventListener('input', drawT);
      body.replaceChildren(el('div', { class: 'tk-controls' }, ...Object.entries({ cat: 'Group', item: 'Item', value: 'Value', unit: 'Unit', src: 'Source' }).map(([k, l]) => el('label', { class: 'field' }, l, I[k]))),
        el('div', { class: 'bk-row' }, el('button', { class: 'chip primary', type: 'button', text: 'Add value', onclick: () => { if (!I.item.value.trim()) return; set('values', [...get('values', []), { id: uid(), ...Object.fromEntries(Object.entries(I).map(([k, n]) => [k, n.value.trim()])) }]); Object.values(I).forEach(n => { if (n !== I.cat) n.value = ''; }); drawT(); } })),
        q, table);
      drawT();
    } else if (S === 'qa') {
      const all = get('qa', []);
      const back = () => draw();
      body.replaceChildren(el('div', { class: 'bk-row' }, ...Object.entries(QTYPES).map(([t, n]) => el('button', { class: 'chip primary', type: 'button', text: '+ ' + n, onclick: () => body.replaceChildren(...qaForm(blankQA(t), back)) }))),
        all.length ? el('ul', { class: 'list' }, all.map(q => el('li', { class: 'item search-hit', onclick: () => body.replaceChildren(...qaForm(JSON.parse(JSON.stringify(q)), back)) },
          el('div', {}, el('div', { class: 'name', text: q.title || 'Untitled' }), el('div', { class: 'meta', text: `${QTYPES[q.type]} · ${q.ref || 'no ref'} · ${q.date}` })))))
          : U.note('Fill in an 8D report, a 5 Whys or a fishbone diagram on the iPad, save it here and print it or save it as a PDF. See the glossary for RCA, 8D and FMEA.'));
    }
  }
  draw();
  const file = el('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async () => {
    try { const d = JSON.parse(await file.files[0].text()); if (d.kind !== 'engineer-handbook-book') throw new Error('not a book file');
      if (!confirm('Merge this book into yours? Items with the same id are replaced.')) return;
      for (const k of ['fav', 'free', 'terms', 'values', 'qa']) { const mine = get(k, []), key = k === 'fav' ? 'k' : 'id', ids = new Set((d[k] || []).map(x => x[key])); set(k, [...(d[k] || []), ...mine.filter(x => !ids.has(x[key]))]); }
      set('notes', { ...get('notes', {}), ...(d.notes || {}) }); window.CMS.glossary?.refresh(); decorate(); draw();
    } catch (e) { alert('Could not import: ' + e.message); } } });
  const exp = () => { const d = { kind: 'engineer-handbook-book', at: new Date().toISOString() }; for (const k of ['fav', 'free', 'terms', 'values', 'qa']) d[k] = get(k, []); d.notes = get('notes', {});
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })), download: `my-book-${today()}.json` }); document.body.append(a); a.click(); a.remove(); };
  openSheet(el('h3', { text: 'My book' }), el('p', { class: 'meta', text: 'Kept on this device only. Export it to back it up or move it to another iPad.' }), chips, body,
    el('div', { class: 'chips', style: 'margin-top:14px' }, el('button', { class: 'chip', type: 'button', text: 'Export my book', onclick: exp }), el('button', { class: 'chip', type: 'button', text: 'Import a book', onclick: () => file.click() }), file));
}

// ---------- hooks ----------
const btn = el('button', { class: 'icon-btn', title: 'My book: favourites, notes, own data, quality tools', text: 'Book', onclick: () => openBook() });
const actions = $('.topbar .actions'); if (actions) actions.insertBefore(btn, actions.children[1] || null);
let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(decorate, 300); }).observe($('main'), { childList: true, subtree: true });
decorate();
window.CMS.book = { open: openBook, values: () => get('values', []), terms: () => get('terms', []), favs: () => get('fav', []), print: printNodes };
})();
