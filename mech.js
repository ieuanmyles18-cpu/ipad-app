/* Mechanical mode: fastener and material comparison (pentagons) and the engineer's toolkit
   (threads and hardware, ISO 286 fits, bolt preload, torque and slip). Uses helpers from app.js. */
(() => {
'use strict';
const { el, sv, fmt, store, showTip, hideTip, openSheet, clamp, SERIES } = window.CMS;
const $ = (s, r = document) => r.querySelector(s);
const opt = (v, t, sel) => el('option', { value: v, text: t, selected: sel ? true : null });

// =====================================================================
// Generic pentagon comparison (same look as the adhesive page)
// =====================================================================
function scoreOf(ax, v) {
  if (v == null) return null;
  let t = ax.scale === 'log' ? (Math.log(v) - Math.log(ax.min)) / (Math.log(ax.max) - Math.log(ax.min)) : (v - ax.min) / (ax.max - ax.min);
  t = clamp(t, 0, 1);
  return ax.better === 'low' ? 1 - t : t;
}
const rangeText = ax => ax.range || `${ax.min}–${ax.max} ${ax.unit}${ax.scale === 'log' ? ', log' : ''}`;

function compare(root, cfg) {
  const S = {
    q: '', group: 'All',
    sel: store.get(cfg.key + '.sel', null),
    w: store.get(cfg.key + '.w', Object.fromEntries(cfg.axes.map(a => [a.key, 2]))),
    est: store.get(cfg.key + '.est', true),
  };
  const items = cfg.items;
  if (!Array.isArray(S.sel)) S.sel = cfg.defaults.slice();
  S.sel = S.sel.filter(id => items.some(i => i.id === id)).slice(0, 3);
  cfg.axes.forEach(a => { if (S.w[a.key] == null) S.w[a.key] = 2; });
  const prop = (it, k) => { const p = it.properties[k]; return p && (!p.estimate || S.est) ? p : null; };
  const val = (it, k) => prop(it, k)?.value ?? null;
  const isEst = (it, k) => !!prop(it, k)?.estimate;
  const ui = {};

  // ----- layout -----
  ui.search = el('input', { type: 'search', placeholder: cfg.searchText, autocomplete: 'off', oninput: e => { S.q = e.target.value; renderList(); } });
  ui.chips = el('div', { class: 'chips' });
  ui.count = el('span');
  ui.list = el('ul', { class: 'list' });
  ui.svg = sv('svg', { viewBox: '0 0 600 470', role: 'img', 'aria-label': cfg.title });
  ui.legend = el('div', { class: 'legend' });
  ui.estBox = el('input', { type: 'checkbox', checked: S.est ? true : null, onchange: e => { S.est = e.target.checked; store.set(cfg.key + '.est', S.est); renderAll(); } });
  ui.weights = el('div', { class: 'weights' });
  ui.table = el('table', { class: 'data' });
  ui.extra = el('div', { class: 'stage-extra wide' });
  const hasEst = items.some(i => Object.values(i.properties).some(p => p.estimate));
  root.replaceChildren(
    el('aside', { class: 'side card' }, ui.search, ui.chips,
      el('div', { class: 'list-head' }, ui.count, el('span', { class: 'hint', text: 'Tap to compare (max 3)' })), ui.list),
    el('div', { class: 'stage' },
      el('div', { class: 'card prio-card' },
        el('div', { class: 'card-head' }, el('h2', { text: 'Your priorities' }),
          el('button', { class: 'ghost', text: 'Reset', onclick: () => { cfg.axes.forEach(a => { S.w[a.key] = 2; }); store.set(cfg.key + '.w', S.w); renderWeights(); renderList(); } })),
        el('p', { class: 'note', text: 'Weight each property. The list is ranked by the weighted score.' }), ui.weights),
      el('div', { class: 'card chart-card' },
        el('div', { class: 'card-head' }, el('h2', { text: cfg.title }), ui.legend),
        el('div', { class: 'chart-wrap' }, ui.svg),
        hasEst ? el('div', { class: 'chart-foot' }, el('label', { class: 'toggle' }, ui.estBox, ' Fill gaps with estimates'),
          el('span', { class: 'dotkey' }, el('i', { class: 'dot' }), 'standard / data ', el('i', { class: 'dot hollow' }), 'estimate')) : null,
        el('p', { class: 'note', text: cfg.chartNote })),
      el('div', { class: 'card wide' }, el('div', { class: 'card-head' }, el('h2', { text: 'Comparison table' })), el('div', { class: 'table-wrap' }, ui.table)),
      ui.extra));

  function matchScore(it) {
    let s = 0, w = 0, n = 0;
    for (const ax of cfg.axes) { const sc = scoreOf(ax, val(it, ax.key)); if (sc == null) continue; n++; s += sc * S.w[ax.key]; w += S.w[ax.key]; }
    return w ? s / w : null;
  }
  function mini(it) {
    const R = 20, c = 24, n = cfg.axes.length, svg = sv('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' });
    const pt = (i, r) => [c + r * Math.cos(-Math.PI / 2 + i * 2 * Math.PI / n), c + r * Math.sin(-Math.PI / 2 + i * 2 * Math.PI / n)];
    svg.append(sv('polygon', { points: cfg.axes.map((_, i) => pt(i, R).join(',')).join(' '), fill: 'none', stroke: '#3a3f47', 'stroke-width': 1 }));
    svg.append(sv('polygon', { points: cfg.axes.map((ax, i) => pt(i, R * (scoreOf(ax, val(it, ax.key)) ?? 0)).join(',')).join(' '), fill: 'rgba(51,140,237,.35)', stroke: '#338ced', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }));
    return svg;
  }
  function renderChips() {
    const groups = ['All', ...new Set(items.map(i => i.group))];
    ui.chips.replaceChildren(...groups.map(g => el('button', { class: 'chip', 'aria-pressed': String(S.group === g), text: g, onclick: () => { S.group = g; renderChips(); renderList(); } })));
  }
  function toggle(id) {
    const i = S.sel.indexOf(id);
    if (i >= 0) S.sel.splice(i, 1); else { if (S.sel.length >= 3) S.sel.shift(); S.sel.push(id); }
    store.set(cfg.key + '.sel', S.sel); renderAll();
  }
  function renderList() {
    const q = S.q.toLowerCase();
    const list = items.filter(i => (S.group === 'All' || i.group === S.group) && (!q || `${i.name} ${i.group} ${i.standard} ${i.notes}`.toLowerCase().includes(q)))
      .map(i => ({ i, s: matchScore(i) })).sort((a, b) => (b.s ?? -1) - (a.s ?? -1));
    ui.count.textContent = `${list.length} ${cfg.noun}`;
    ui.list.replaceChildren(...list.map(({ i, s }) => {
      const idx = S.sel.indexOf(i.id);
      const li = el('li', { class: 'item' + (idx >= 0 ? ' sel' : ''), tabindex: 0, role: 'button', 'aria-pressed': String(idx >= 0),
        onclick: e => { if (!e.target.closest('.info')) toggle(i.id); },
        onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(i.id); } } },
        mini(i), el('div', {}, el('div', { class: 'name', text: i.name }), el('div', { class: 'meta', text: `${i.group} · ${i.standard}` })),
        el('div', { class: 'score' }, el('b', { text: s == null ? '–' : fmt(s * 100, 0) }), 'score'),
        el('button', { class: 'info', 'aria-label': `Details for ${i.name}`, text: 'i', onclick: () => openItem(i) }));
      if (idx >= 0) li.style.setProperty('--sel', SERIES[idx]);
      return li;
    }));
  }
  function renderRadar() {
    const svg = ui.svg, cx = 300, cy = 245, R = 160, n = cfg.axes.length;
    const ang = i => -Math.PI / 2 + i * 2 * Math.PI / n, pt = (i, r) => [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))];
    svg.replaceChildren();
    for (const f of [0.25, 0.5, 0.75, 1]) svg.append(sv('polygon', { points: cfg.axes.map((_, i) => pt(i, R * f).join(',')).join(' '), fill: 'none', stroke: 'var(--grid)', 'stroke-width': f === 1 ? 1.2 : 0.8 }));
    cfg.axes.forEach((ax, i) => {
      const [x, y] = pt(i, R); svg.append(sv('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: 'var(--grid)', 'stroke-width': 0.8 }));
      const [lx, ly] = pt(i, R + 26), c = Math.cos(ang(i)), anchor = Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end', dy = Math.sin(ang(i)) < -0.5 ? -14 : 0;
      svg.append(sv('text', { x: lx, y: ly + dy, 'text-anchor': anchor, fill: 'var(--text-primary)', 'font-size': 15, 'font-weight': 600, text: ax.label }));
      svg.append(sv('text', { x: lx, y: ly + dy + 17, 'text-anchor': anchor, fill: 'var(--text-secondary)', 'font-size': 12, text: rangeText(ax) }));
    });
    const sel = S.sel.map(id => items.find(i => i.id === id)).filter(Boolean);
    if (!sel.length) svg.append(sv('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 15, text: `Tap ${cfg.noun} in the list to compare` }));
    sel.forEach((it, si) => {
      const color = SERIES[si], pts = cfg.axes.map((ax, i) => pt(i, R * (scoreOf(ax, val(it, ax.key)) ?? 0)));
      svg.append(sv('polygon', { points: pts.map(p => p.join(',')).join(' '), fill: color, 'fill-opacity': 0.12, stroke: 'none' }));
      cfg.axes.forEach((ax, i) => {
        const j = (i + 1) % n, miss = val(it, ax.key) == null || val(it, cfg.axes[j].key) == null;
        svg.append(sv('line', { x1: pts[i][0], y1: pts[i][1], x2: pts[j][0], y2: pts[j][1], stroke: color, 'stroke-width': 2, 'stroke-dasharray': miss ? '5 5' : null, 'stroke-linecap': 'round' }));
      });
      cfg.axes.forEach((ax, i) => {
        const v = val(it, ax.key), est = isEst(it, ax.key), [x, y] = pts[i];
        if (v != null) svg.append(est ? sv('circle', { cx: x, cy: y, r: 5, fill: 'var(--surface-1)', stroke: color, 'stroke-width': 2.5 })
          : sv('circle', { cx: x, cy: y, r: 5, fill: color, stroke: 'var(--surface-1)', 'stroke-width': 2 }));
        const shown = v == null ? 'No data' : (est ? '≈ ' : '') + ax.show(v);
        const hit = sv('circle', { cx: x, cy: y, r: 14, fill: 'transparent', tabindex: 0, 'aria-label': `${it.name} ${ax.label}: ${shown}` });
        const show = e => showTip(e.clientX ? e : { clientX: hit.getBoundingClientRect().x, clientY: hit.getBoundingClientRect().y },
          [el('div', { class: 'tv', text: shown }), el('div', { class: 'tl' }, el('span', { class: 'tk', style: `border-color:${color}` }), `${it.name} · ${ax.label}`), est ? el('div', { class: 'tl', text: 'Estimate' }) : null]);
        hit.addEventListener('pointerenter', show); hit.addEventListener('pointerdown', show); hit.addEventListener('pointerleave', hideTip);
        hit.addEventListener('focus', show); hit.addEventListener('blur', hideTip);
        svg.append(hit);
      });
    });
    ui.legend.replaceChildren(...sel.map((it, i) => el('span', { class: 'key' }, el('i', { style: `border-color:${SERIES[i]}` }), it.name,
      el('button', { 'aria-label': `Remove ${it.name}`, text: '✕', onclick: () => toggle(it.id) }))));
  }
  function renderWeights() {
    ui.weights.replaceChildren(...cfg.axes.map(ax => {
      const wTxt = v => v <= 0 ? 'off' : (+v).toFixed(1), out = el('output', { text: wTxt(S.w[ax.key]) });
      return el('div', { class: 'weight' }, el('span', { text: ax.label }),
        el('input', { type: 'range', min: 0, max: 3, step: 0.05, value: S.w[ax.key], 'aria-label': `${ax.label} weight`,
          oninput: e => { S.w[ax.key] = +e.target.value; out.textContent = wTxt(+e.target.value); store.set(cfg.key + '.w', S.w); renderList(); } }), out);
    }));
  }
  function renderTable() {
    const sel = S.sel.map(id => items.find(i => i.id === id)).filter(Boolean);
    if (!sel.length) { ui.table.replaceChildren(el('tbody', {}, el('tr', {}, el('td', { class: 'na', text: `Select ${cfg.noun} to compare.` })))); return; }
    const head = el('tr', {}, el('th', { text: 'Property' }), ...sel.map((it, i) => el('th', {}, el('span', { class: 'swatch', style: `border-color:${SERIES[i]}` }),
      el('button', { class: 'link', text: it.name, onclick: () => openItem(it) }))));
    const rows = cfg.axes.map(ax => {
      const vals = sel.map(it => val(it, ax.key)), present = vals.filter(v => v != null);
      const best = present.length > 1 ? (ax.better === 'low' ? Math.min(...present) : Math.max(...present)) : null;
      return el('tr', {}, el('th', { text: `${ax.label} (${ax.unit})` }), ...sel.map((it, i) => {
        const p = prop(it, ax.key);
        return el('td', {}, el('div', { class: vals[i] == null ? 'na' : [vals[i] === best ? 'best' : '', p.estimate ? 'est' : ''].join(' ').trim(), text: vals[i] == null ? 'no data' : (p.estimate ? '≈ ' : '') + ax.show(vals[i]) }),
          p ? el('div', { class: 'cond', style: 'color:var(--text-secondary);font-size:12px', text: p.estimate ? `Estimate: ${p.basis}` : p.conditions }, p && p.source ? el('span', { class: 'rs-tag', text: 'RS' }) : null) : null);
      }));
    });
    for (const [label, f] of cfg.extraRows || []) rows.push(el('tr', {}, el('th', { text: label }), ...sel.map(it => el('td', { class: 'num', text: f(it) }))));
    rows.push(el('tr', {}, el('th', { text: 'Notes' }), ...sel.map(it => el('td', { class: 'cond', text: it.notes || '' }))));
    ui.table.replaceChildren(el('thead', {}, head), el('tbody', {}, rows));
  }
  function openItem(it) {
    openSheet(el('h3', { text: it.name }), el('div', { class: 'meta', text: `${it.group} · ${it.standard}` }),
      it.notes ? el('p', { class: 'note', text: it.notes }) : null,
      el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('tbody', {}, Object.entries(it.properties).map(([k, p]) =>
        el('tr', {}, el('th', { text: cfg.labels[k] || k }), el('td', { class: 'num' + (p.estimate ? ' est' : ''), text: `${p.estimate ? '≈ ' : ''}${fmt(p.value)} ${p.unit}` }),
          el('td', { class: 'cond' }, p.estimate ? `Estimate: ${p.basis}` : p.conditions, p.source ? el('span', { class: 'rs-tag', text: 'RS' }) : null)))))),
      ssGraph(it), srcList(it), el('p', { class: 'note', text: cfg.sheetNote }));
  }
  function ssGraph(it) { // idealised stress–strain from yield, tensile strength, modulus and elongation, when all are given
    const v = k => it.properties[k] && !it.properties[k].estimate ? it.properties[k].value : null;
    const sy = v('yield_MPa'), su = v('tensile_MPa'), E = v('modulus_GPa'), eu = v('elongation_pct');
    if (!(sy && su && E && eu) || !window.CMS.ui) return null;
    const U = window.CMS.ui, svg = sv('svg', { role: 'img', 'aria-label': 'Stress–strain curve' });
    const legend = U.lineChart(svg, [{ pts: U.stressStrain({ E: E * 1000, su, eu, sy, metal: !/plastic/i.test(it.group) }), label: 'Idealised curve' }],
      { xlab: 'Strain (%)', ylab: 'Stress (MPa)', unit: 'MPa', H: 220, ylo: 0, xlo: 0, points: [{ x: (sy / (E * 1000) + 0.002) * 100, y: sy, label: `yield ${fmt(sy)} MPa` }, { x: eu, y: su * (/plastic/i.test(it.group) ? 1 : 0.88), label: `break at ${fmt(eu)}%`, a: 'end' }] });
    return el('div', { class: 'sheet-graph' }, el('h4', { text: 'Engineering stress–strain (idealised)' }), el('div', { class: 'chart-wrap' }, svg), legend,
      el('p', { class: 'note', text: `Drawn through the yield (0.2% proof), tensile strength, modulus and elongation above${/plastic/i.test(it.group) ? '' : ' (Ramberg–Osgood, tensile strength reached at about half the elongation, then necking)'}. A guide to the shape, not a test curve: use the standard's minimum values for design.` }));
  }
  function srcList(it) {
    const keys = [...new Set(Object.values(it.properties).map(p => p.source).filter(Boolean))];
    if (!keys.length || !cfg.sources) return el('p', { class: 'note', text: 'Not found in an RS Components document: values are from the standard named.' });
    return el('div', { class: 'rs-sources' }, el('h4', { text: 'RS Components sources' }), el('ul', {}, keys.map(k => el('li', {},
      el('a', { href: cfg.sources[k].url, target: '_blank', rel: 'noopener', text: cfg.sources[k].title })))),
      el('p', { class: 'note', text: 'Properties tagged RS match these documents; the rest are from the standard named.' }));
  }
  function renderAll() { renderList(); renderRadar(); renderTable(); cfg.onChange?.(S.sel.map(id => items.find(i => i.id === id)).filter(Boolean), ui.extra); }
  renderChips(); renderWeights(); renderAll();
}

// =====================================================================
// Thread and hardware data (ISO 261/262, ISO 724, ASME B1.1, ISO 273, ISO 4017, ISO 4762, ISO 4032, ISO 7089)
// =====================================================================
const COARSE = [[1.6, 0.35], [2, 0.4], [2.5, 0.45], [3, 0.5], [4, 0.7], [5, 0.8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [14, 2], [16, 2], [18, 2.5], [20, 2.5],
  [22, 2.5], [24, 3], [27, 3], [30, 3.5], [33, 3.5], [36, 4], [42, 4.5], [48, 5], [56, 5.5], [64, 6]];
const FINE = [[8, 1], [10, 1.25], [10, 1], [12, 1.5], [12, 1.25], [14, 1.5], [16, 1.5], [18, 1.5], [20, 1.5], [22, 1.5], [24, 2], [27, 2], [30, 2], [33, 2], [36, 3], [42, 3], [48, 3]];
const UNC = [['#2-56', 0.086, 56], ['#4-40', 0.112, 40], ['#6-32', 0.138, 32], ['#8-32', 0.164, 32], ['#10-24', 0.19, 24], ['1/4-20', 0.25, 20], ['5/16-18', 0.3125, 18],
  ['3/8-16', 0.375, 16], ['7/16-14', 0.4375, 14], ['1/2-13', 0.5, 13], ['9/16-12', 0.5625, 12], ['5/8-11', 0.625, 11], ['3/4-10', 0.75, 10], ['7/8-9', 0.875, 9], ['1-8', 1, 8]];
const UNF = [['#2-64', 0.086, 64], ['#4-48', 0.112, 48], ['#6-40', 0.138, 40], ['#8-36', 0.164, 36], ['#10-32', 0.19, 32], ['1/4-28', 0.25, 28], ['5/16-24', 0.3125, 24],
  ['3/8-24', 0.375, 24], ['7/16-20', 0.4375, 20], ['1/2-20', 0.5, 20], ['9/16-18', 0.5625, 18], ['5/8-18', 0.625, 18], ['3/4-16', 0.75, 16], ['7/8-14', 0.875, 14], ['1-12', 1, 12]];
// ISO 273 clearance holes: fine / medium / coarse (mm)
const CLEAR = { 1.6: [1.7, 1.8, 2], 2: [2.2, 2.4, 2.6], 2.5: [2.7, 2.9, 3.1], 3: [3.2, 3.4, 3.6], 4: [4.3, 4.5, 4.8], 5: [5.3, 5.5, 5.8], 6: [6.4, 6.6, 7], 8: [8.4, 9, 10],
  10: [10.5, 11, 12], 12: [13, 13.5, 14.5], 14: [15, 15.5, 16.5], 16: [17, 17.5, 18.5], 18: [19, 20, 21], 20: [21, 22, 24], 22: [23, 24, 26], 24: [25, 26, 28],
  27: [28, 30, 32], 30: [31, 33, 35], 33: [34, 36, 38], 36: [37, 39, 42], 42: [43, 45, 48], 48: [50, 52, 56], 56: [58, 62, 66], 64: [66, 70, 74] };
// hex head (ISO 4017: across flats s, head height k), socket head cap (ISO 4762: head dia dk, key), nut height (ISO 4032), washer (ISO 7089: d1, d2, h)
const HW = { 3: [5.5, 2, 5.5, 2.5, 2.4, [3.2, 7, 0.5]], 4: [7, 2.8, 7, 3, 3.2, [4.3, 9, 0.8]], 5: [8, 3.5, 8.5, 4, 4.7, [5.3, 10, 1]], 6: [10, 4, 10, 5, 5.2, [6.4, 12, 1.6]],
  8: [13, 5.3, 13, 6, 6.8, [8.4, 16, 1.6]], 10: [16, 6.4, 16, 8, 8.4, [10.5, 20, 2]], 12: [18, 7.5, 18, 10, 10.8, [13, 24, 2.5]], 14: [21, 8.8, 21, 12, 12.8, [15, 28, 2.5]],
  16: [24, 10, 24, 14, 14.8, [17, 30, 3]], 20: [30, 12.5, 30, 17, 18, [21, 37, 3]], 24: [36, 15, 36, 19, 21.5, [25, 44, 4]] };

// DIN 931 hex heads that differ from ISO 4017 (across flats, head height), from the RS DIN 931 grade 8.8 datasheet
const DIN931 = { 10: [17, 6.4], 12: [19, 7.5], 14: [22, 8.8], 20: [30, 13] };
// Reference tightening torques (N·m), μ 0.12, 90% yield: Bosch table for DIN 267 bolts, hosted by RS (rs-torque source)
const REF_SIZES = [6, 8, 10, 12, 14, 16, 18, 20];
const REF_TORQUE = { '4.6': [3.61, 8.7, 17.5, 30, 48, 73, 101, 143], '8.8': [9.7, 23, 47, 80, 130, 196, 270, 385],
  '10.9': [13.6, 33, 65, 113, 180, 275, 380, 540], '12.9': [16.2, 39, 78, 135, 215, 330, 450, 635] };
const REF_URL = 'https://docs.rs-online.com/5dcc/0900766b81002e0d.pdf';
function thread(d, P) { // metric geometry, mm
  const d2 = d - 0.649519 * P, d3 = d - 1.226869 * P, D1 = d - 1.082532 * P, ds = (d2 + d3) / 2;
  return { d, P, d2, d3, D1, ds, As: Math.PI / 4 * ds * ds, tap: d - P };
}
function unThread(name, D, n) { // inch -> report in both
  const P = 1 / n, d2 = D - 0.649519 * P, d3 = D - 1.226869 * P, D1 = D - 1.082532 * P;
  const As = 0.7854 * (D - 0.9743 / n) ** 2; // in²
  return { name, D, n, P, d2, d3, D1, As, tap: D - 0.9743 / n }; // 75% thread ≈ D − 0.974/n
}
const mm = x => x * 25.4;
const sizeLabel = (d, P, fine) => fine ? `M${d}×${P}` : `M${d}`;

// bolt property classes for loads and torque (ISO 898-1, ISO 3506-1)
const CLASSES = {
  '4.6': { rp: () => 240, rm: () => 400, sp: 225 }, '8.8': { rp: d => d <= 16 ? 640 : 660, rm: d => d <= 16 ? 800 : 830, sp: d => d <= 16 ? 580 : 600 },
  '10.9': { rp: () => 940, rm: () => 1040, sp: 830 }, '12.9': { rp: () => 1100, rm: () => 1220, sp: 970 },
  'A2-70': { rp: () => 450, rm: () => 700 }, 'A4-80': { rp: () => 600, rm: () => 800 },
};
const spOf = (c, d) => typeof CLASSES[c].sp === 'function' ? CLASSES[c].sp(d) : CLASSES[c].sp;

// =====================================================================
// FASTENERS page
// =====================================================================
const FAX = [
  { key: 'tensile_MPa', label: 'Tensile', unit: 'MPa', min: 0, max: 1300, better: 'high', show: v => fmt(v, 0) + ' MPa' },
  { key: 'yield_MPa', label: 'Yield / proof', unit: 'MPa', min: 0, max: 1200, better: 'high', show: v => fmt(v, 0) + ' MPa' },
  { key: 'elongation_pct', label: 'Ductility', unit: '%', min: 0, max: 45, better: 'high', show: v => fmt(v, 0) + ' %', range: 'elongation 0–45 %' },
  { key: 'corrosion', label: 'Corrosion', unit: 'rating', min: 1, max: 5, better: 'high', show: v => `${fmt(v, 0)} / 5`, range: 'rating 1–5' },
  { key: 'density_gcc', label: 'Lightness', unit: 'g/cm³', min: 2, max: 9, better: 'low', show: v => fmt(v, 2) + ' g/cm³', range: 'density 9 → 2 g/cm³' },
];
const LABELS_F = { tensile_MPa: 'Tensile strength', yield_MPa: 'Yield / 0.2% proof', proof_MPa: 'Proof stress Sp', elongation_pct: 'Elongation', corrosion: 'Corrosion rating', density_gcc: 'Density' };
const CLASS_OF = { 'iso-4.6': '4.6', 'iso-8.8': '8.8', 'iso-10.9': '10.9', 'iso-12.9': '12.9', 'iso-a2-70': 'A2-70', 'iso-a4-80': 'A4-80' };

function fastenerLoads(sel, box) {
  if (!sel.length) { box.replaceChildren(); return; }
  const sizes = [4, 5, 6, 8, 10, 12, 16, 20, 24];
  const loadRow = (it, d) => {
    const t = thread(d, COARSE.find(c => c[0] === d)[1]);
    const cls = CLASS_OF[it.id];
    const rm = cls ? CLASSES[cls].rm(d) : it.properties.tensile_MPa.value, rp = cls ? CLASSES[cls].rp(d) : it.properties.yield_MPa.value;
    const sp = cls && CLASSES[cls].sp ? spOf(cls, d) : it.properties.proof_MPa?.value;
    return [t, sp ? t.As * sp / 1000 : null, t.As * rp / 1000, t.As * rm / 1000];
  };
  box.replaceChildren(el('div', { class: 'card' },
    el('div', { class: 'card-head' }, el('h2', { text: 'Loads by size (metric coarse)' }), el('span', { class: 'hint', text: 'stress area × standard minimum stress' })),
    el('div', { class: 'table-wrap' }, el('table', { class: 'data' },
      el('thead', {}, el('tr', {}, el('th', { text: 'Size' }), el('th', { text: 'As (mm²)' }), ...sel.flatMap((it, i) => [
        el('th', {}, el('span', { class: 'swatch', style: `border-color:${SERIES[i]}` }), `${it.name}: proof (kN)`), el('th', { text: 'yield (kN)' }), el('th', { text: 'break (kN)' })]))),
      el('tbody', {}, sizes.map(d => {
        const cells = sel.map(it => loadRow(it, d));
        return el('tr', {}, el('td', { text: `M${d}` }), el('td', { class: 'num', text: fmt(cells[0][0].As, 1) }),
          ...cells.flatMap(([, p, y, b]) => [el('td', { class: 'num', text: p == null ? '–' : fmt(p, 1) }), el('td', { class: 'num', text: fmt(y, 1) }), el('td', { class: 'num', text: fmt(b, 1) })]));
      })))),
    el('p', { class: 'note', text: 'Proof load is the test load the bolt must carry without permanent set (ISO 898-1 classes only). Use the Toolkit for preload and tightening torque.' })));
}

// =====================================================================
// MATERIALS page
// =====================================================================
const MAX = [
  { key: 'yield_MPa', label: 'Strength', unit: 'MPa', min: 10, max: 1500, scale: 'log', better: 'high', show: v => fmt(v, 0) + ' MPa', range: 'yield 10–1,500 MPa, log' },
  { key: 'modulus_GPa', label: 'Stiffness', unit: 'GPa', min: 0.3, max: 250, scale: 'log', better: 'high', show: v => fmt(v, v < 10 ? 1 : 0) + ' GPa', range: 'E 0.3–250 GPa, log' },
  { key: 'density_gcc', label: 'Lightness', unit: 'g/cm³', min: 0.9, max: 9, better: 'low', show: v => fmt(v, 2) + ' g/cm³', range: 'density 9 → 0.9 g/cm³' },
  { key: 'elongation_pct', label: 'Ductility', unit: '%', min: 0.5, max: 400, scale: 'log', better: 'high', show: v => fmt(v, v < 10 ? 1 : 0) + ' %', range: 'elongation 0.5–400 %, log' },
  { key: 'tmax_C', label: 'Heat', unit: '°C', min: 0, max: 800, better: 'high', show: v => fmt(v, 0) + ' °C', range: 'max service 0–800 °C' },
];
const LABELS_M = { cte_umK: 'Thermal expansion (CTE)', poisson: "Poisson's ratio", yield_MPa: 'Yield / proof strength', tensile_MPa: 'Tensile strength', modulus_GPa: "Young's modulus", density_gcc: 'Density', elongation_pct: 'Elongation at break', tmax_C: 'Max service temperature' };

// =====================================================================
// TOOLKIT
// =====================================================================
const T = { tab: store.get('tk.tab', 'thread') };
function toolkit(root) {
  const tabs = [['thread', 'Threads & hardware'], ['fits', 'Fits & tolerances'], ['bolt', 'Bolt torque & slip']];
  const nav = el('div', { class: 'seg tk-nav', role: 'tablist' }, ...tabs.map(([k, t]) => el('button', { 'data-k': k, 'aria-pressed': String(T.tab === k), text: t,
    onclick: () => { T.tab = k; store.set('tk.tab', k); nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k))); show(); } })));
  const body = el('div', { class: 'tk-body' });
  root.replaceChildren(el('div', { class: 'card wide tk-head' }, el('div', { class: 'card-head' }, el('h2', { text: "Engineer's toolkit" }), nav)), body);
  function show() { body.replaceChildren(T.tab === 'thread' ? threadTool() : T.tab === 'fits' ? fitsTool() : boltTool()); }
  show();
}
const tileM = (k, v, unit, d) => el('div', { class: 'tile' }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, unit ? el('small', { text: unit }) : null), d ? el('div', { class: 'd', text: d }) : null);
const field = window.CMS.ui.field; // shared: redraws never move the box being typed in

// ----- threads -----
function threadSeries(sys) {
  if (sys === 'coarse') return COARSE.map(([d, P]) => ({ id: `M${d}`, label: `M${d} × ${P}`, t: thread(d, P), metric: true }));
  if (sys === 'fine') return FINE.map(([d, P]) => ({ id: `M${d}x${P}`, label: `M${d} × ${P}`, t: thread(d, P), metric: true }));
  return (sys === 'unc' ? UNC : UNF).map(([name, D, n]) => ({ id: name, label: `${name} ${sys.toUpperCase()}`, t: unThread(name, D, n), metric: false }));
}
// ----- dimensioned reference drawings (bolt, holes, shaft in hole) -----
// DIN 974-1 counterbore diameters for ISO 4762 socket head cap screws (medium series)
const CBORE = { 3: 6.5, 4: 8, 5: 10, 6: 11, 8: 15, 10: 18, 12: 20, 14: 24, 16: 26, 20: 33, 24: 40 };
const INK = 'var(--text-primary)', DIM = 'var(--text-secondary)', ACC = 'var(--series-1)';
let hatchN = 0;
function hatchDefs() {
  const id = 'hatch' + (++hatchN);
  return [id, sv('defs', {}, sv('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
    sv('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: '#5b616b', 'stroke-width': 1.2 })))];
}
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || INK, 'stroke-width': o.w || 1.8, 'stroke-dasharray': o.dash || null, 'stroke-linecap': 'round' });
const pl = (pts, o = {}) => sv('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: o.fill || 'none', stroke: o.c || INK, 'stroke-width': o.w || 1.8, 'stroke-linejoin': 'round' });
const tx = (x, y, s, o = {}) => sv('text', { x, y, 'text-anchor': o.a || 'middle', fill: o.c || INK, 'font-size': o.fs || 12, 'font-weight': o.fw || null, text: s });
function arrow(x, y, dx, dy) { // arrowhead at (x,y) pointing along (dx,dy)
  const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, a = 7, b = 3;
  return sv('polygon', { points: `${x},${y} ${x - ux * a - uy * b},${y - uy * a + ux * b} ${x - ux * a + uy * b},${y - uy * a - ux * b}`, fill: DIM });
}
// horizontal dimension between x1 and x2 at height y; ext lines down/up to y0 (or none)
function dimH(x1, x2, y, label, y0 = null, o = {}) {
  const g = [ln(x1, y, x2, y, { c: DIM, w: 1 }), arrow(x1, y, x1 - x2, 0), arrow(x2, y, x2 - x1, 0)];
  if (y0 != null) g.push(ln(x1, y0, x1, y + (y > y0 ? 4 : -4), { c: DIM, w: 0.8 }), ln(x2, y0, x2, y + (y > y0 ? 4 : -4), { c: DIM, w: 0.8 }));
  g.push(tx((x1 + x2) / 2 + (o.dx || 0), y + (o.below ? 15 : -6), label, { c: o.c || INK, fs: 12, fw: 600 }));
  return g;
}
function dimV(y1, y2, x, label, x0 = null, o = {}) {
  const g = [ln(x, y1, x, y2, { c: DIM, w: 1 }), arrow(x, y1, 0, y1 - y2), arrow(x, y2, 0, y2 - y1)];
  if (x0 != null) g.push(ln(x0, y1, x + (x > x0 ? 4 : -4), y1, { c: DIM, w: 0.8 }), ln(x0, y2, x + (x > x0 ? 4 : -4), y2, { c: DIM, w: 0.8 }));
  const left = o.left ?? x < x0;
  g.push(tx(x + (left ? -6 : 6), (y1 + y2) / 2 + 4, label, { a: left ? 'end' : 'start', c: o.c || INK, fs: 12, fw: 600 }));
  return g;
}
// hardware sizes for any metric d: ISO table where held, else proportional estimates
// sizes outside HW: ISO 4017 across flats and head height, ISO 4762 head dia and key (RS product standard confirms 4762 values)
const HW_X = { 1.6: [3.2, 1.1, 3, 1.5], 2: [4, 1.4, 3.8, 1.5], 2.5: [5, 1.7, 4.5, 2], 18: [27, 11.5, 27, 14], 22: [34, 14, 33, 17], 27: [41, 17, 40, 19],
  30: [46, 18.7, 45, 22], 33: [50, 21, 50, 24], 36: [55, 22.5, 54, 27], 42: [65, 26, 63, 32], 48: [75, 30, 72, 36] };
function hwFor(d) {
  const h = HW[d] || HW_X[d];
  return h ? { s: h[0], k: h[1], dk: h[2], key: h[3], est: false } : { s: Math.round(1.6 * d), k: Math.round(0.65 * d * 10) / 10, dk: Math.round(1.55 * d), key: Math.round(0.8 * d), est: true };
}

window.CMS.draw = { hatchDefs: () => hatchDefs(), ln, pl, tx, dimH, dimV, arrow };
function boltDrawing(t, view, head) {
  const W = 640, Hh = 300, [hid, defs] = hatchDefs(), g = [defs];
  const d = t.d, P = t.P, hw = hwFor(d), cl = CLEAR[d] || [d * 1.05, d * 1.1, d * 1.2];
  const e = hw.s / Math.cos(Math.PI / 6), mmf = v => fmt(v, v < 10 ? 2 : 1);
  if (view === 'bolt') {
    const L = Math.max(4 * d, 12), b = Math.min(L, 2 * d + (L <= 125 ? 6 : L <= 200 ? 12 : 25)), hk = head === 'hex' ? hw.k : d, hH = head === 'hex' ? e : hw.dk;
    const sc = Math.min(300 / (hk + L), 170 / hH), cy = 150, x0 = 225, X = v => x0 + v * sc, R = v => v / 2 * sc;
    // end view
    const ex = 95, rr = R(hH);
    if (head === 'hex') {
      const pts = [...Array(6)].map((_, i) => [ex + rr * Math.cos(Math.PI / 6 + i * Math.PI / 3), cy + rr * Math.sin(Math.PI / 6 + i * Math.PI / 3)]);
      g.push(sv('polygon', { points: pts.map(p => p.join(',')).join(' '), fill: '#23272e', stroke: INK, 'stroke-width': 1.8 }),
        sv('circle', { cx: ex, cy, r: R(d), fill: 'none', stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '4 3' }),
        ...dimH(ex - R(hw.s), ex + R(hw.s), cy + rr + 22, `${fmt(hw.s)} AF`, cy + rr * 0.5, { below: true }));
    } else {
      const kr = R(hw.key) / Math.cos(Math.PI / 6);
      g.push(sv('circle', { cx: ex, cy, r: rr, fill: '#23272e', stroke: INK, 'stroke-width': 1.8 }),
        sv('polygon', { points: [...Array(6)].map((_, i) => [ex + kr * Math.cos(i * Math.PI / 3), cy + kr * Math.sin(i * Math.PI / 3)].join(',')).join(' '), fill: 'var(--surface-1)', stroke: INK, 'stroke-width': 1.4 }),
        ...dimH(ex - rr, ex + rr, cy + rr + 22, `Ø${fmt(hw.dk)}`, cy, { below: true }),
        tx(ex, cy - rr - 10, `${fmt(hw.key)} key`, { c: DIM, fs: 11 }));
    }
    g.push(tx(ex, 32, 'End view', { c: DIM, fs: 11 }), tx(x0 + (hk + L) * sc / 2, 32, 'Side view', { c: DIM, fs: 11 }));
    // head side view
    const hx1 = X(0), hx2 = X(hk);
    if (head === 'hex') {
      g.push(sv('rect', { x: hx1, y: cy - rr, width: hx2 - hx1, height: 2 * rr, fill: '#23272e', stroke: INK, 'stroke-width': 1.8, rx: 1.5 }),
        ln(hx1, cy - rr / 2, hx2, cy - rr / 2, { w: 1.2 }), ln(hx1, cy + rr / 2, hx2, cy + rr / 2, { w: 1.2 }));
    } else {
      const ks = Math.min(hk * 0.55, hw.key * 0.9) * sc, kr = R(hw.key);
      g.push(sv('rect', { x: hx1, y: cy - rr, width: hx2 - hx1, height: 2 * rr, fill: '#23272e', stroke: INK, 'stroke-width': 1.8, rx: 3 }),
        pl([[hx1, cy - kr], [hx1 + ks, cy - kr], [hx1 + ks + kr * 0.6, cy], [hx1 + ks, cy + kr], [hx1, cy + kr]], { c: DIM, w: 1 }));
    }
    // shank + thread
    const r = R(d), r3 = R(t.d3), xs = hx2, xt = X(hk + L - b), xe = X(hk + L), ch = Math.min(P * sc, r - r3 + 2);
    g.push(sv('path', { d: `M${xs},${cy - r} L${xe - ch},${cy - r} L${xe},${cy - r + ch} L${xe},${cy + r - ch} L${xe - ch},${cy + r} L${xs},${cy + r} Z`, fill: '#2b3038', stroke: INK, 'stroke-width': 1.8 }),
      ln(xt, cy - r, xt, cy + r, { w: 1.4 }), ln(xt, cy - r3, xe - ch * 0.4, cy - r3, { c: ACC, w: 1.2 }), ln(xt, cy + r3, xe - ch * 0.4, cy + r3, { c: ACC, w: 1.2 }),
      ln(hx1 - 12, cy, xe + 14, cy, { c: DIM, w: 0.8, dash: '10 3 2 3' }));
    // dimensions
    g.push(...dimH(hx1, hx2, cy - rr - 20, `k ${mmf(hk)}`, cy - rr),
      ...dimH(xt, xe, cy - Math.max(rr, r) - 20, `b ${fmt(b)}`, cy - r),
      ...dimH(hx2, xe, cy + Math.max(rr, r + 18) + 30, `L ${fmt(L)} (length as ordered)`, cy + r, { below: true }),
      ...dimV(cy - r, cy + r, xe + 24, `Ø${fmt(d)}`, xe),
      ln(xe - ch - 14, cy - r3 + 1, xe - ch - 14, cy + r3 - 1, { c: ACC, w: 1 }), arrow(xe - ch - 14, cy - r3, 0, -1), arrow(xe - ch - 14, cy + r3, 0, 1),
      tx(xt + 6, cy + r + 15, `minor d3 Ø${mmf(t.d3)}`, { a: 'start', c: ACC, fs: 11, fw: 600 }),
      tx(xe - 4, cy - r - 6, `P ${fmt(P, 2)}`, { a: 'end', c: DIM, fs: 11 }));
    const note = `${head === 'hex' ? 'Hex head ISO 4014 (part thread) / ISO 4017 (full thread)' : 'Socket head cap ISO 4762'}${hw.est ? ' · head proportions estimated for this size' : ''} · thread length b = 2d + 6 (L ≤ 125), 2d + 12 (L ≤ 200), 2d + 25 (longer) · blue = thread minor diameter.`;
    return [W, Hh, g, note];
  }
  if (view === 'clear') {
    const T = Math.max(1.5 * d, 8), cb = head === 'socket', cbD = CBORE[d] || Math.round(hw.dk + 2), cbH = cb ? d + 0.4 : 0;
    const sc = Math.min(200 / (T + cbH), 400 / (cbD * 3.2)), cx = 320, top = 60, X = v => cx + v / 2 * sc, Y = v => top + v * sc, half = Math.max(cbD * 1.4, cl[1] * 2.4);
    const hole = cl[1];
    // section halves (left and right of hole)
    for (const sgn of [-1, 1]) {
      const pts = cb ? [[sgn * half, 0], [sgn * cbD, 0], [sgn * cbD, cbH], [sgn * hole, cbH], [sgn * hole, cbH + T], [sgn * half, cbH + T]]
        : [[sgn * half, 0], [sgn * hole, 0], [sgn * hole, T], [sgn * half, T]];
      g.push(sv('polygon', { points: pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' '), fill: `url(#${hid})`, stroke: INK, 'stroke-width': 1.8 }));
    }
    g.push(ln(cx, top - 16, cx, Y(T + cbH) + 16, { c: DIM, w: 0.8, dash: '10 3 2 3' }),
      ...dimH(X(-hole), X(hole), Y(T + cbH) + 26, `Ø${fmt(hole)} (ISO 273 medium)`, Y(T + cbH), { below: true }),
      tx(cx, Y(T + cbH) + 62, `fine Ø${fmt(cl[0])} · coarse Ø${fmt(cl[2])}`, { c: DIM, fs: 11 }));
    if (cb) g.push(...dimH(X(-cbD), X(cbD), top - 18, `Ø${fmt(cbD)} counterbore`, top), ...dimV(Y(0), Y(cbH), X(half) + 26, `${fmt(cbH, 1)} deep`, X(cbD)));
    g.push(...dimV(Y(cbH), Y(cbH + T), X(-half) - 26, 'plate', X(-half), { left: true }));
    const note = cb ? `Counterbore from DIN 974-1 for ISO 4762 heads (head Ø${fmt(hw.dk)}, height ${fmt(d)}), depth = head height + 0.4 mm so the head sits just below flush.`
      : `Through clearance hole, ISO 273. Use medium for general work, fine where the bolt locates parts, coarse for site assembly. Switch Head to socket to see a counterbore.`;
    return [W, Hh, g, note];
  }
  // tapped blind hole
  const eng = 1.5 * d, depth = eng + 3 * P, tip = t.tap / 2 * Math.tan(31 * Math.PI / 180), Tblk = depth + tip + d * 0.6;
  const sc = Math.min(200 / Tblk, 300 / (d * 4)), cx = 320, top = 46, X = v => cx + v / 2 * sc, Y = v => top + v * sc, half = d * 2;
  for (const sgn of [-1, 1]) g.push(sv('polygon', { points: [[sgn * half, 0], [sgn * t.tap, 0], [sgn * t.tap, depth], [0, depth + tip], [0, Tblk], [sgn * half, Tblk]].map(([x, y]) => `${X(x)},${Y(y)}`).join(' '), fill: `url(#${hid})`, stroke: INK, 'stroke-width': 1.8 }));
  g.push(ln(X(-d), Y(0), X(-d), Y(eng), { c: ACC, w: 1.4 }), ln(X(d), Y(0), X(d), Y(eng), { c: ACC, w: 1.4 }), ln(X(-d), Y(eng), X(d), Y(eng), { c: ACC, w: 1.4 }),
    ln(cx, top - 14, cx, Y(Tblk) + 10, { c: DIM, w: 0.8, dash: '10 3 2 3' }),
    ...dimH(X(-d), X(d), top - 18, `M${fmt(d)}${t.P !== (COARSE.find(c => c[0] === d) || [])[1] ? ' × ' + fmt(P, 2) : ''} thread`, top, { c: ACC }),
    ...dimV(Y(0), Y(eng), X(half) + 26, `${fmt(eng, 1)} full thread (1.5d)`, X(d)),
    ...dimV(Y(0), Y(depth), X(-half) - 26, `${fmt(depth, 1)} drill depth`, X(-t.tap), { left: true }),
    ...dimH(X(-t.tap), X(t.tap), Y(Tblk) + 22, `Ø${fmt(t.tap, 2)} tap drill`, Y(depth), { below: true }),
    tx(X(t.tap) + 10, Y(depth) + 14, '118°', { a: 'start', c: DIM, fs: 11 }));
  return [W, Hh, g, 'Blind tapped hole. Engagement guide: 1d in steel, 1.5d in cast iron or for the full bolt strength, 2d in aluminium. Drill depth adds about 3 pitches for tap lead-in. Blue = thread major diameter.'];
}

function drawingCard(getThread) {
  const st = store.get('tk.draw', { view: 'bolt', head: 'hex' });
  const svg = sv('svg', { viewBox: '0 0 640 300', role: 'img', 'aria-label': 'Dimensioned drawing' }), note = el('p', { class: 'note' });
  const seg = (k, opts) => el('div', { class: 'chips' }, opts.map(([v, t]) => el('button', { class: 'chip', 'aria-pressed': String(st[k] === v), text: t,
    onclick: e => { st[k] = v; [...e.target.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.target))); draw(); } })));
  const wrap = el('div', { class: 'chart-wrap' }, svg);
  function draw() {
    store.set('tk.draw', st);
    const t = getThread();
    if (!t) { svg.replaceChildren(tx(320, 150, 'Drawings are for metric threads', { c: DIM, fs: 14 })); note.textContent = ''; return; }
    const [, , g, n] = boltDrawing(t, st.view, st.head);
    svg.replaceChildren(...g); note.textContent = n + ' Drawn to scale for this size; dimensions in mm.';
  }
  const card = el('div', { class: 'card chart-card drawing' },
    el('div', { class: 'card-head' }, el('h2', { text: 'Reference drawing' })),
    el('div', { class: 'draw-controls' }, seg('view', [['bolt', 'Bolt'], ['clear', 'Clearance hole'], ['tap', 'Tapped hole']]), seg('head', [['hex', 'Hex head'], ['socket', 'Socket head']])),
    wrap, note);
  return { card, draw };
}

function fitDrawing(D, hole, shaft, cMin, cMax, label) {
  const [hid, defs] = hatchDefs(), g = [defs], cy = 150, R = 70, hubL = 190, hx = 190, gap = cMin >= 0 ? 5 : cMax <= 0 ? -4 : 1.5;
  const rs = R - gap; // exaggerated radial gap
  // shaft (extends left beyond hub)
  g.push(sv('rect', { x: 30, y: cy - rs, width: hx + hubL + 20 - 30, height: 2 * rs, fill: '#2b3038', stroke: 'var(--series-2)', 'stroke-width': 2, rx: 3 }));
  // hub section, top and bottom
  for (const sgn of [-1, 1]) {
    const y1 = cy + sgn * R, y2 = cy + sgn * (R + 50);
    g.push(sv('rect', { x: hx, y: Math.min(y1, y2), width: hubL, height: 50, fill: `url(#${hid})`, stroke: ACC, 'stroke-width': 2 }));
  }
  if (gap < 0) g.push(tx(hx + hubL / 2, cy - R + 16, 'interference (overlap)', { c: 'var(--text-primary)', fs: 11 }));
  g.push(ln(14, cy, hx + hubL + 34, cy, { c: DIM, w: 0.8, dash: '10 3 2 3' }),
    ...dimV(cy - R, cy + R, hx + hubL + 44, `Hole ${hole}`, hx + hubL),
    ...dimV(cy - rs, cy + rs, 64, `Shaft ${shaft}`, 30, { left: false }),
    tx(hx + hubL / 2, cy - R - 62, 'Hub (section)', { c: DIM, fs: 11 }), tx(110, cy - rs - 10, 'Shaft', { c: DIM, fs: 11 }),
    tx(320, 290, label, { c: DIM, fs: 11 }));
  return g;
}

function threadTool() {
  const st = store.get('tk.thread', { sys: 'coarse', id: 'M8' });
  const sysSel = el('select', {}, opt('coarse', 'ISO metric coarse', st.sys === 'coarse'), opt('fine', 'ISO metric fine', st.sys === 'fine'), opt('unc', 'Unified coarse (UNC)', st.sys === 'unc'), opt('unf', 'Unified fine (UNF)', st.sys === 'unf'));
  const sizeSel = el('select', {});
  const out = el('div'), tableBox = el('div', { class: 'table-wrap' });
  const dr = drawingCard(() => { const c = threadSeries(st.sys).find(x => x.id === st.id); return c && c.metric ? c.t : null; });
  function fillSizes() {
    const list = threadSeries(st.sys);
    if (!list.some(x => x.id === st.id)) st.id = list[Math.min(7, list.length - 1)].id;
    sizeSel.replaceChildren(...list.map(x => opt(x.id, x.label, x.id === st.id)));
  }
  function render() {
    store.set('tk.thread', st);
    const list = threadSeries(st.sys), cur = list.find(x => x.id === st.id), t = cur.t;
    if (cur.metric) {
      const cl = CLEAR[t.d], hw = st.sys === 'coarse' ? HW[t.d] : null;
      out.replaceChildren(el('div', { class: 'tiles' },
        tileM('Pitch', fmt(t.P, 2), 'mm'), tileM('Pitch dia. d2', fmt(t.d2, 3), 'mm'), tileM('Minor dia. (bolt) d3', fmt(t.d3, 3), 'mm'), tileM('Minor dia. (nut) D1', fmt(t.D1, 3), 'mm'),
        tileM('Stress area As', fmt(t.As, 1), 'mm²'), tileM('Tap drill', fmt(t.tap, 2), 'mm', 'd − P (about 77% thread)'),
        cl ? tileM('Clearance hole', `${fmt(cl[0])} / ${fmt(cl[1])} / ${fmt(cl[2])}`, 'mm', 'ISO 273 fine / medium / coarse') : null),
        hw ? el('div', { class: 'tiles', style: 'margin-top:10px' },
          tileM('Hex head (ISO 4017)', `${fmt(hw[0])} AF`, 'mm', `head height ${fmt(hw[1])} mm` + (DIN931[t.d] ? ` · DIN 931 (as sold by RS): ${DIN931[t.d][0]} AF, k ${DIN931[t.d][1]}` : '')), tileM('Socket head (ISO 4762)', `Ø${fmt(hw[2])}`, 'mm', `head height ${t.d} mm · ${fmt(hw[3])} mm hex key`),
          tileM('Hex nut (ISO 4032)', `${fmt(hw[0])} AF`, 'mm', `height ${fmt(hw[4])} mm`), tileM('Washer (ISO 7089)', `${fmt(hw[5][0])} × ${fmt(hw[5][1])}`, 'mm', `thickness ${fmt(hw[5][2])} mm`)) : null);
    } else {
      out.replaceChildren(el('div', { class: 'tiles' },
        tileM('Threads per inch', t.n, ''), tileM('Major dia.', fmt(t.D, 4), 'in', `${fmt(mm(t.D), 2)} mm`), tileM('Pitch dia.', fmt(t.d2, 4), 'in', `${fmt(mm(t.d2), 2)} mm`),
        tileM('Minor dia. (bolt)', fmt(t.d3, 4), 'in', `${fmt(mm(t.d3), 2)} mm`), tileM('Stress area As', fmt(t.As, 4), 'in²', `${fmt(t.As * 645.16, 1)} mm²`),
        tileM('Tap drill (75%)', fmt(t.D - 0.9743 / t.n, 3), 'in', `${fmt(mm(t.D - 0.9743 / t.n), 2)} mm`)));
    }
    const hdr = cur.metric ? ['Size', 'Pitch', 'd2', 'd3', 'D1', 'As (mm²)', 'Tap drill', 'Clearance (medium)'] : ['Size', 'TPI', 'Major (in)', 'Pitch dia (in)', 'Minor (in)', 'As (in²)', 'Tap drill (in)', 'Major (mm)'];
    tableBox.replaceChildren(el('table', { class: 'data' }, el('thead', {}, el('tr', {}, hdr.map(h => el('th', { text: h })))),
      el('tbody', {}, list.map(x => {
        const u = x.t, cells = x.metric ? [x.label, fmt(u.P, 2), fmt(u.d2, 3), fmt(u.d3, 3), fmt(u.D1, 3), fmt(u.As, 1), fmt(u.tap, 2), CLEAR[u.d] ? fmt(CLEAR[u.d][1]) : '–']
          : [x.label, u.n, fmt(u.D, 4), fmt(u.d2, 4), fmt(u.d3, 4), fmt(u.As, 4), fmt(u.D - 0.9743 / u.n, 3), fmt(mm(u.D), 2)];
        return el('tr', { class: x.id === st.id ? 'hl' : '', onclick: () => { st.id = x.id; sizeSel.value = x.id; render(); } }, cells.map((c, i) => el('td', { class: i ? 'num' : '', text: c })));
      }))));
    dr.draw();
  }
  sysSel.addEventListener('change', e => { st.sys = e.target.value; fillSizes(); render(); });
  sizeSel.addEventListener('change', e => { st.id = e.target.value; render(); });
  fillSizes(); render();
  return el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' }, el('div', { class: 'card' }, el('div', { class: 'tk-controls' }, field('Thread system', sysSel), field('Size', sizeSel)), out,
      el('p', { class: 'note', text: 'Basic dimensions from the ISO 68 / UN thread profile formulas: d2 = d − 0.6495P, d3 = d − 1.2269P, D1 = d − 1.0825P, As = π/4·((d2 + d3)/2)². Tolerance classes (6g/6H, 2A/2B) make real parts slightly smaller (bolt) or larger (nut).' })),
      dr.card),
    el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Whole series' }), el('span', { class: 'hint', text: 'tap a row to select' })), tableBox));
}

// ----- fits (ISO 286) -----
const STEPS = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500];
const IT = { 5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25, 27], 6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40], 7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63],
  8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97], 9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155], 10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230, 250],
  11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400] };
const SUB = [3, 6, 10, 18, 30, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500];
const DEV = { // shaft fundamental deviations, µm: es for c–h, ei for k–u
  c: { steps: [3, 6, 10, 18, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500],
    v: [-60, -70, -80, -95, -110, -120, -130, -140, -150, -170, -180, -200, -210, -230, -240, -260, -280, -300, -330, -360, -400, -440, -480] },
  d: { steps: STEPS, v: [-20, -30, -40, -50, -65, -80, -100, -120, -145, -170, -190, -210, -230] },
  e: { steps: STEPS, v: [-14, -20, -25, -32, -40, -50, -60, -72, -85, -100, -110, -125, -135] },
  f: { steps: STEPS, v: [-6, -10, -13, -16, -20, -25, -30, -36, -43, -50, -56, -62, -68] },
  g: { steps: STEPS, v: [-2, -4, -5, -6, -7, -9, -10, -12, -14, -15, -17, -18, -20] },
  h: { steps: STEPS, v: STEPS.map(() => 0) },
  k: { steps: STEPS, v: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5] },
  m: { steps: STEPS, v: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23] },
  n: { steps: STEPS, v: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40] },
  p: { steps: STEPS, v: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68] },
  r: { steps: SUB, v: [10, 15, 19, 23, 28, 34, 41, 43, 51, 54, 63, 65, 68, 77, 80, 84, 94, 98, 108, 114, 126, 132] },
  s: { steps: SUB, v: [14, 19, 23, 28, 35, 43, 53, 59, 71, 79, 92, 100, 108, 122, 130, 140, 158, 170, 190, 208, 232, 252] },
  u: { steps: [3, 6, 10, 14, 18, 24, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500],
    v: [18, 23, 28, 33, 33, 41, 48, 60, 70, 87, 102, 124, 144, 170, 190, 210, 236, 258, 284, 315, 350, 390, 435, 490, 540] },
};
const LETTERS = ['c', 'd', 'e', 'f', 'g', 'h', 'js', 'k', 'm', 'n', 'p', 'r', 's', 'u'];
const UPPER = new Set(['c', 'd', 'e', 'f', 'g', 'h']);
const idx = (steps, D) => { const i = steps.findIndex(s => D <= s); return i < 0 ? steps.length - 1 : i; };
const itv = (g, D) => IT[g][idx(STEPS, D)];
function shaftLimits(letter, g, D) { // µm
  const it = itv(g, D);
  if (letter === 'js') { const h = (g >= 7 && it % 2) ? (it - 1) / 2 : it / 2; return { es: h, ei: -h }; }
  let dev = DEV[letter].v[idx(DEV[letter].steps, D)];
  if (letter === 'k' && (g < 4 || g > 7)) dev = 0;
  return UPPER.has(letter) ? { es: dev, ei: dev - it } : { ei: dev, es: dev + it };
}
window.CMS.fits = { itv, shaftLimits, LETTERS };
const PRESETS = [
  ['H11', 'c', 11, 'Loose running', 'Wide commercial tolerances; loose pins and pivots.'],
  ['H9', 'd', 9, 'Free running', 'Large clearance for high speeds, temperature changes or heavy journal pressure.'],
  ['H8', 'f', 7, 'Close running', 'Accurate running on machine tools and moderate-speed bearings.'],
  ['H7', 'g', 6, 'Sliding (slip fit)', 'Moves and turns freely by hand with precise location; not for running.'],
  ['H7', 'h', 6, 'Locational clearance', 'Snug fit for stationary parts that can be assembled and removed freely.'],
  ['H7', 'k', 6, 'Locational transition', 'Accurate location; light press or tap fit, small clearance or interference.'],
  ['H7', 'n', 6, 'Locational transition, tight', 'More accurate location where greater interference is acceptable.'],
  ['H7', 'p', 6, 'Locational interference', 'Press fit for rigid, accurate location without special bore pressure needs.'],
  ['H7', 's', 6, 'Medium drive', 'Ordinary steel parts or shrink fits on light sections; tightest usable with cast iron.'],
  ['H7', 'u', 6, 'Force fit', 'Highly stressed parts, or shrink fits where heavy pressing is impractical.'],
];
function fitsTool() {
  const st = store.get('tk.fit', { D: 25, hole: 7, letter: 'g', g: 6 });
  const dIn = el('input', { type: 'number', inputmode: 'decimal', min: 1, max: 500, step: 'any', value: st.D });
  const holeSel = el('select', {}, ...[6, 7, 8, 9, 10, 11].map(g => opt(g, `H${g}`, g === st.hole)));
  const letSel = el('select', {}, ...LETTERS.map(l => opt(l, l, l === st.letter)));
  const gSel = el('select', {}, ...[5, 6, 7, 8, 9, 10, 11].map(g => opt(g, g, g === st.g)));
  const chips = el('div', { class: 'chips' }), out = el('div'), svg = sv('svg', { viewBox: '0 0 520 260', role: 'img', 'aria-label': 'Tolerance zone diagram' }), notes = el('p', { class: 'note' });
  const fsvg = sv('svg', { viewBox: '0 0 640 300', role: 'img', 'aria-label': 'Shaft in hole drawing' });
  const thermal = window.THERM ? window.THERM.fitTempBlock() : null;
  function renderChips() {
    chips.replaceChildren(...PRESETS.map(([h, l, g, name]) => el('button', { class: 'chip', 'aria-pressed': String(st.hole === +h.slice(1) && st.letter === l && st.g === g),
      text: `${h}/${l}${g} · ${name}`, onclick: () => { st.hole = +h.slice(1); st.letter = l; st.g = g; holeSel.value = st.hole; letSel.value = l; gSel.value = g; render(); } })));
  }
  function render() {
    store.set('tk.fit', st); renderChips();
    const D = st.D;
    if (!(D > 0 && D <= 500)) { out.replaceChildren(el('p', { class: 'note', text: 'Enter a nominal size from 1 to 500 mm.' })); svg.replaceChildren(); return; }
    const H = { EI: 0, ES: itv(st.hole, D) }, s = shaftLimits(st.letter, st.g, D);
    const cMax = H.ES - s.ei, cMin = H.EI - s.es; // + clearance, − interference (µm)
    const type = cMin >= 0 ? 'Clearance fit' : cMax <= 0 ? 'Interference fit' : 'Transition fit';
    const mmv = (x) => (D + x / 1000).toFixed(3);
    const preset = PRESETS.find(p => +p[0].slice(1) === st.hole && p[1] === st.letter && p[2] === st.g);
    const fitName = `Ø${fmt(D)} H${st.hole}/${st.letter}${st.g}`;
    out.replaceChildren(el('div', { class: 'tiles' },
      tileM('Fit', type, '', preset ? preset[3] : 'custom combination'),
      tileM(`Hole H${st.hole}`, `${mmv(H.ES)} / ${mmv(H.EI)}`, 'mm', `+${H.ES} / ${H.EI} µm`),
      tileM(`Shaft ${st.letter}${st.g}`, `${mmv(s.es)} / ${mmv(s.ei)}`, 'mm', `${s.es >= 0 ? '+' : ''}${s.es} / ${s.ei >= 0 ? '+' : ''}${s.ei} µm`),
      tileM(cMax >= 0 ? 'Max clearance' : 'Min interference', fmt(Math.abs(cMax) / 1000, 3), 'mm', `${Math.abs(cMax)} µm`),
      tileM(cMin >= 0 ? 'Min clearance' : 'Max interference', fmt(Math.abs(cMin) / 1000, 3), 'mm', `${Math.abs(cMin)} µm`)));
    // zone diagram
    const lo = Math.min(0, s.ei, H.EI) - 5, hi = Math.max(H.ES, s.es, 0) + 5, Y = v => 220 - (v - lo) / (hi - lo) * 190;
    svg.replaceChildren(
      sv('line', { x1: 40, x2: 500, y1: Y(0), y2: Y(0), stroke: 'var(--text-secondary)', 'stroke-width': 1.2 }),
      sv('text', { x: 500, y: Y(0) + 16, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 12, text: `zero line = Ø${fmt(D)} mm` }),
      sv('rect', { x: 120, width: 120, y: Y(H.ES), height: Math.max(2, Y(H.EI) - Y(H.ES)), fill: 'var(--series-1)', 'fill-opacity': 0.35, stroke: 'var(--series-1)', 'stroke-width': 2, rx: 4 }),
      sv('text', { x: 180, y: Y(H.ES) - 8, 'text-anchor': 'middle', fill: 'var(--text-primary)', 'font-size': 14, 'font-weight': 600, text: `Hole H${st.hole}` }),
      sv('rect', { x: 300, width: 120, y: Y(s.es), height: Math.max(2, Y(s.ei) - Y(s.es)), fill: 'var(--series-2)', 'fill-opacity': 0.35, stroke: 'var(--series-2)', 'stroke-width': 2, rx: 4 }),
      sv('text', { x: 360, y: Math.min(Y(s.es) - 8, 250), 'text-anchor': 'middle', fill: 'var(--text-primary)', 'font-size': 14, 'font-weight': 600, text: `Shaft ${st.letter}${st.g}` }),
      ...[[H.ES, 120], [H.EI, 120], [s.es, 300], [s.ei, 300]].map(([v, x]) => sv('text', { x: x - 6, y: Y(v) + 4, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11, text: `${v > 0 ? '+' : ''}${v}` })));
    fsvg.replaceChildren(...fitDrawing(D, `H${st.hole}  Ø${mmv(H.EI)}–${mmv(H.ES)}`, `${st.letter}${st.g}  Ø${mmv(s.ei)}–${mmv(s.es)}`, cMin, cMax,
      (cMin >= 0 ? `Clearance fit: ${(cMin / 1000).toFixed(3)} to ${(cMax / 1000).toFixed(3)} mm` : cMax <= 0 ? `Interference fit: ${(-cMax / 1000).toFixed(3)} to ${(-cMin / 1000).toFixed(3)} mm` : `Transition fit: up to ${(-cMin / 1000).toFixed(3)} mm interference or ${(cMax / 1000).toFixed(3)} mm clearance`) + ' · gap exaggerated'));
    if (thermal) thermal.update({ D, hole: H, shaft: s, name: `Ø${fmt(D)} H${st.hole}/${st.letter}${st.g}` });
    const parts = [preset ? `${fitName}: ${preset[4]}` : `${fitName}.`];
    if (cMin < 0) {
      const dT = (Math.abs(cMin) / 1000 + 0.001 * D) / (11.5e-6 * D);
      parts.push(` Shrink fit: heat a steel hub about ${fmt(dT, 0)} °C above the shaft to clear the maximum interference plus 0.001·D assembly gap (α = 11.5×10⁻⁶ /K).`);
    }
    notes.textContent = parts.join('');
  }
  dIn.addEventListener('input', e => { st.D = +e.target.value; render(); });
  holeSel.addEventListener('change', e => { st.hole = +e.target.value; render(); });
  letSel.addEventListener('change', e => { st.letter = e.target.value; render(); });
  gSel.addEventListener('change', e => { st.g = +e.target.value; render(); });
  render();
  return el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' }, el('div', { class: 'card' },
      el('div', { class: 'card-head' }, el('h2', { text: 'ISO 286 hole-basis fits' })),
      el('div', { class: 'tk-controls' }, field('Nominal size (mm)', dIn), field('Hole', holeSel), field('Shaft deviation', letSel), field('Shaft grade (IT)', gSel)),
      el('div', { class: 'field', style: 'margin:10px 0' }, 'Preferred fits', chips), out, notes), thermal ? thermal.node : null),
    el('div', { class: 'tk-col' }, el('div', { class: 'card chart-card drawing' }, el('div', { class: 'card-head' }, el('h2', { text: 'Shaft and hole' })), el('div', { class: 'chart-wrap' }, fsvg)),
    el('div', { class: 'card chart-card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Tolerance zones (µm)' })), el('div', { class: 'chart-wrap' }, svg),
      el('p', { class: 'note', text: 'Limits from the ISO 286-1 IT grades and ISO 286-2 fundamental deviations, for sizes up to 500 mm. Check against the standard tables before releasing a drawing.' }))));
}

// ----- bolt torque and slip (VDI 2230 simplified, EN 1993-1-8 slip resistance) -----
const MU = [[0.08, 'Molybdenum disulphide paste'], [0.10, 'Oiled, black oxide'], [0.12, 'Light oil or zinc flake (typical)'], [0.14, 'Zinc plated, dry'], [0.18, 'Stainless, dry (galling risk)']];
const SLIP = [['A', 0.5, 'Class A: blasted, no loose rust'], ['B', 0.4, 'Class B: blasted and spray-metallised or painted with alkali-zinc silicate'], ['C', 0.3, 'Class C: wire-brushed or flame cleaned'], ['D', 0.2, 'Class D: untreated']];
function boltTool() {
  const st = store.get('tk.bolt', { size: 'M10', cls: '8.8', muG: 0.12, muK: 0.12, nu: 90, head: 'hex', nb: 4, nf: 1, slip: 'B', ks: 1, load: 20 });
  const sizes = [...COARSE.filter(c => c[0] >= 3 && c[0] <= 36).map(([d, P]) => ({ id: `M${d}`, d, P })), ...FINE.map(([d, P]) => ({ id: `M${d}x${P}`, d, P }))];
  const sizeSel = el('select', {}, el('optgroup', { label: 'Coarse' }, sizes.filter(s => !s.id.includes('x')).map(s => opt(s.id, s.id, s.id === st.size))),
    el('optgroup', { label: 'Fine' }, sizes.filter(s => s.id.includes('x')).map(s => opt(s.id, s.id.replace('x', ' × '), s.id === st.size))));
  const clsSel = el('select', {}, ...Object.keys(CLASSES).map(c => opt(c, c, c === st.cls)));
  const muSel = (k) => el('select', {}, ...MU.map(([m, t]) => opt(m, `${m} · ${t}`, m === st[k])));
  const muGSel = muSel('muG'), muKSel = muSel('muK');
  const nuOut = el('output', { text: st.nu + '%' });
  const nuIn = el('input', { type: 'range', min: 50, max: 90, step: 5, value: st.nu, 'aria-label': 'Yield utilisation' });
  const headSel = el('select', {}, opt('hex', 'Hex head / nut (ISO 4017)', st.head === 'hex'), opt('socket', 'Socket head cap (ISO 4762)', st.head === 'socket'));
  const nbIn = el('input', { type: 'number', inputmode: 'numeric', min: 1, step: 1, value: st.nb });
  const nfSel = el('select', {}, opt(1, '1 (single lap)', st.nf === 1), opt(2, '2 (double lap)', st.nf === 2));
  const slipSel = el('select', {}, ...SLIP.map(([k, m, t]) => opt(k, `${t} · μ ${m}`, k === st.slip)));
  const ksSel = el('select', {}, opt(1, 'Normal holes (ks 1.0)', st.ks === 1), opt(0.85, 'Oversized or short slotted (ks 0.85)', st.ks === 0.85), opt(0.7, 'Long slotted, load across slot (ks 0.7)', st.ks === 0.7));
  const loadIn = el('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', value: st.load });
  const out = el('div'), slipOut = el('div'), note = el('p', { class: 'note' }), refBox = el('div');
  const thermalBolt = window.THERM ? window.THERM.boltTempBlock() : null;
  function refTile(sz, t) {
    const i = REF_SIZES.indexOf(sz.d), ref = REF_TORQUE[st.cls];
    if (i < 0 || !ref || sz.P !== t.P || !COARSE.some(c => c[0] === sz.d && c[1] === sz.P)) return tileM('RS reference torque', '–', '', 'table covers M6–M20 coarse, classes 4.6, 8.8, 10.9, 12.9');
    if (st.muG !== 0.12 || st.muK !== 0.12 || st.nu !== 90) return tileM('RS reference torque', fmt(ref[i], 1), 'N·m', 'for μ 0.12 and 90% yield: set both to compare');
    return tileM('RS reference torque', fmt(ref[i], 1), 'N·m', `Bosch table (μ 0.12): calculation is ${fmt((calcAt(sz) / ref[i] - 1) * 100, 0)}% different`);
  }
  function calcAt(sz) { // VDI torque at μ 0.12, 90% yield, current head choice
    const t = thread(sz.d, sz.P), C = CLASSES[st.cls], k = 1.5 * (t.d2 / t.ds) * (t.P / (Math.PI * t.d2) + 1.155 * 0.12);
    const FM = 0.9 * C.rp(sz.d) * t.As / Math.sqrt(1 + 3 * k * k), hw = HW[sz.d], cl = CLEAR[sz.d];
    const dw = st.head === 'hex' ? (hw ? 0.9 * hw[0] : 1.5 * sz.d) : (hw ? hw[2] : 1.5 * sz.d), dh = cl ? cl[1] : 1.1 * sz.d;
    return FM * (0.16 * t.P + 0.58 * t.d2 * 0.12 + (dw + dh) / 4 * 0.12) / 1000;
  }
  function refTable(sz) {
    const rows = Object.entries(REF_TORQUE).map(([c, v]) => el('tr', { class: c === st.cls ? 'hl' : '' }, el('th', { text: c }),
      ...v.map((x, i) => el('td', { class: 'num' + (REF_SIZES[i] === sz.d && c === st.cls ? ' best' : ''), text: fmt(x, x < 10 ? 1 : 0) }))));
    return el('div', { class: 'table-wrap' }, el('table', { class: 'data' },
      el('thead', {}, el('tr', {}, el('th', { text: 'Class' }), ...REF_SIZES.map(d => el('th', { class: 'num', text: 'M' + d })))), el('tbody', {}, rows)));
  }
  function render() {
    store.set('tk.bolt', st);
    const sz = sizes.find(s => s.id === st.size) || sizes[7], t = thread(sz.d, sz.P), C = CLASSES[st.cls];
    const rp = C.rp(sz.d), rm = C.rm(sz.d), nu = st.nu / 100;
    const k = 1.5 * (t.d2 / t.ds) * (t.P / (Math.PI * t.d2) + 1.155 * st.muG);
    const FM = nu * rp * t.As / Math.sqrt(1 + 3 * k * k); // N
    const hw = HW[sz.d], cl = CLEAR[sz.d];
    const dw = st.head === 'hex' ? (hw ? 0.9 * hw[0] : 1.5 * sz.d) : (hw ? hw[2] : 1.5 * sz.d), dh = cl ? cl[1] : 1.1 * sz.d;
    const Dkm = (dw + dh) / 2;
    const Mthread = FM * (0.16 * t.P + 0.58 * t.d2 * st.muG), Mhead = FM * Dkm / 2 * st.muK, MA = (Mthread + Mhead) / 1000;
    const sp = C.sp ? spOf(st.cls, sz.d) : null;
    out.replaceChildren(el('div', { class: 'tiles' },
      tileM('Preload FM', fmt(FM / 1000, 1), 'kN', `${st.nu}% of yield under tightening (VDI 2230)`),
      tileM('Tightening torque', fmt(MA, MA < 10 ? 2 : 1), 'N·m', `${fmt(Mthread / 1000 / MA * 100, 0)}% thread, ${fmt(Mhead / 1000 / MA * 100, 0)}% under head`),
      tileM('Bolt stress', fmt(FM / t.As, 0), 'MPa', `As ${fmt(t.As, 1)} mm²`),
      tileM('Torque coefficient K', fmt(MA * 1000 / (FM * sz.d), 3), '', 'T = K·F·d equivalent'),
      sp ? tileM('Proof load', fmt(sp * t.As / 1000, 1), 'kN', `preload is ${fmt(FM / (sp * t.As) * 100, 0)}% of proof`) : tileM('Yield load', fmt(rp * t.As / 1000, 1), 'kN', 'stainless: no proof load in ISO 3506'),
      tileM('Minimum breaking load', fmt(rm * t.As / 1000, 1), 'kN'),
      refTile(sz, t)));
    // slip
    const mu = SLIP.find(s => s[0] === st.slip)[1];
    const slipOwn = st.nb * st.nf * mu * FM / 1000;
    const en = st.cls === '8.8' || st.cls === '10.9';
    const FpC = 0.7 * rm * t.As, FsRd = st.ks * st.nf * mu * FpC / 1.25 * st.nb / 1000;
    slipOut.replaceChildren(el('div', { class: 'tiles' },
      tileM('Slip load at this preload', fmt(slipOwn, 1), 'kN', `${st.nb} bolts × ${st.nf} surface${st.nf > 1 ? 's' : ''} × μ ${mu} × FM`),
      st.load > 0 ? tileM('Safety against slip', fmt(slipOwn / st.load, 2), '', `for ${fmt(st.load)} kN shear load`) : null,
      en ? tileM('EN 1993-1-8 design slip resistance', fmt(FsRd, 1), 'kN', `ks ${st.ks} · Fp,C = 0.7·fub·As = ${fmt(FpC / 1000, 1)} kN/bolt · γM3 1.25`)
        : tileM('EN 1993-1-8', '–', '', 'preloaded bolts must be class 8.8 or 10.9'),
      en && st.load > 0 ? tileM('Design check', st.load <= FsRd ? 'OK' : 'Slips', '', `${fmt(st.load / FsRd * 100, 0)}% utilised`) : null));
    refBox.replaceChildren(refTable(sz));
    if (thermalBolt) thermalBolt.update({ d: sz.d, As: t.As, dw, dh, FM, rp, slipN: st.nb * st.nf * mu, load: st.load, cls: st.cls });
    note.textContent = `Thread friction μG ${st.muG}, head friction μK ${st.muK}; bearing diameter ${fmt(dw, 1)} mm, clearance hole ${fmt(dh, 1)} mm. Torque tools scatter ±20–25%, so the minimum preload can be well below FM: size slip-critical joints on the minimum.`;
  }
  const bind = (n, k, f) => n.addEventListener(n.tagName === 'SELECT' ? 'change' : 'input', e => { const v = f(e.target.value); if (v === v && v !== null) { st[k] = v; render(); } });
  bind(sizeSel, 'size', v => v); bind(clsSel, 'cls', v => v); bind(muGSel, 'muG', Number); bind(muKSel, 'muK', Number); bind(headSel, 'head', v => v);
  nuIn.addEventListener('input', e => { st.nu = +e.target.value; nuOut.textContent = st.nu + '%'; render(); });
  bind(nbIn, 'nb', v => Math.max(1, Math.round(+v) || 1)); bind(nfSel, 'nf', Number); bind(slipSel, 'slip', v => v); bind(ksSel, 'ks', Number);
  bind(loadIn, 'load', v => v === '' ? 0 : +v);
  render();
  return el('div', { class: 'tk-grid' },
    el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Preload and tightening torque' })),
      el('div', { class: 'tk-controls' }, field('Size', sizeSel), field('Property class', clsSel), field('Head', headSel),
        field('Thread friction μG', muGSel), field('Head friction μK', muKSel),
        el('div', { class: 'field' }, 'Yield utilisation', el('div', { class: 'weight', style: 'grid-template-columns:1fr 48px' }, nuIn, nuOut))),
      out, note),
    el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Reference tightening torques (N·m)' }), el('span', { class: 'hint', text: 'μ 0.12 · 90% yield · coarse thread' })),
      refBox,
      el('p', { class: 'note' }, 'Bosch reference table for DIN 267 bolts, from a manual hosted by RS Components (page 11): ',
        el('a', { href: REF_URL, target: '_blank', rel: 'noopener', text: 'docs.rs-online.com' }),
        '. The calculator above runs about 2–10% higher than this table at the same friction, mainly because it takes a larger bearing diameter under the head. Use the lower value when in doubt.')),
    el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Slip-resistant (friction grip) joint' })),
      el('div', { class: 'tk-controls' }, field('Number of bolts', nbIn), field('Friction surfaces', nfSel), field('Surface class', slipSel), field('Holes', ksSel), field('Shear load (kN)', loadIn)),
      slipOut,
      el('p', { class: 'note', text: 'Slip resistance = bolts × friction surfaces × μ × preload. The EN 1993-1-8 value uses the code preload Fp,C = 0.7·fub·As and partial factor γM3 = 1.25 (category C, ultimate). Uses the bolt size and class above.' })),
    thermalBolt ? thermalBolt.node : null);
}

// =====================================================================
// boot
// =====================================================================
Promise.all([fetch('data/fasteners.json').then(r => r.json()), fetch('data/materials.json').then(r => r.json())]).then(([fa, ma]) => {
  compare($('#view-fasteners'), {
    key: 'fas', items: fa.items, sources: fa.sources, axes: FAX, labels: LABELS_F, noun: 'fasteners', title: 'Fastener pentagon', searchText: 'Search grades, e.g. stainless, 10.9',
    defaults: ['iso-8.8', 'iso-a4-70', 'f468-ti5'],
    chartNote: 'Further out is better on every axis. Strengths are standard minimum values (ISO 898-1, ISO 3506-1, ASTM F468). Corrosion is a qualitative rating for the base material without coating. Stainless elongation is an estimate because ISO 3506 states it as a length, not a percentage.',
    sheetNote: 'Standard minimum values. Coatings, size and temperature change real performance: check the standard and supplier certificate.',
    extraRows: [['Proof stress Sp', it => it.properties.proof_MPa ? fmt(it.properties.proof_MPa.value, 0) + ' MPa' : '–'],
      ['Strength-to-weight', it => fmt(it.properties.tensile_MPa.value / it.properties.density_gcc.value, 0) + ' kN·m/kg']],
    onChange: fastenerLoads,
  });
  compare($('#view-materials'), {
    key: 'mat', items: ma.items, sources: ma.sources, axes: MAX, labels: LABELS_M, noun: 'materials', title: 'Material pentagon', searchText: 'Search, e.g. aluminium, PEEK, EN24',
    defaults: ['s355', '6082-t6', 'ti64'],
    chartNote: 'Further out is better on every axis. Strength, stiffness and ductility use log scales so metals and plastics fit on one chart. Max service temperature is approximate.',
    sheetNote: 'Minimum values where a standard is named, otherwise typical. Plastics vary widely by grade and supplier. Verify before design use.',
    extraRows: [['Tensile strength', it => fmt(it.properties.tensile_MPa.value, 0) + ' MPa'],
      ['Specific strength', it => fmt(it.properties.yield_MPa.value / it.properties.density_gcc.value, 0) + ' kN·m/kg'],
      ['Specific stiffness', it => fmt(it.properties.modulus_GPa.value / it.properties.density_gcc.value, 1) + ' MN·m/kg']],
  });
  toolkit($('#view-toolkit'));
}).catch(err => { $('#view-fasteners').append(el('div', { class: 'card', text: 'Could not load mechanical data: ' + err.message })); });
})();
