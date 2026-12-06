/* Systems mode: batteries, engines and fuel, hybrid and fuel-cell sizing, electrical power budgets, mass and balance,
   and mission energy for drones, aircraft, cars and UGVs. Metric first, imperial in the small print.
   Typical figures are first estimates for sizing; check them against the real component data. */
(() => {
const stepRange = window.CMS.ui.span;
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips, interp } = U;
const $ = s => document.querySelector(s);
const G0 = 9.80665, RHO = 1.225;

// ---------- unit helpers (imperial as secondary text) ----------
const lb = kg => kg < 0.45 ? `${fmt(kg * 35.274, 1)} oz` : `${fmt(kg * 2.20462, kg < 45 ? 2 : 0)} lb`;
const mi = km => `${fmt(km * 0.621371, km < 16 ? 2 : 0)} mi`;
const usgal = L => `${fmt(L / 3.78541, 2)} US gal`;
const mass = kg => kg < 1 ? [fmt(kg * 1000, 0), 'g'] : [fmt(kg, kg < 10 ? 2 : 1), 'kg'];
const pwr = w => Math.abs(w) >= 1e6 ? `${fmt(w / 1e6, 2)} MW` : Math.abs(w) >= 1000 ? `${fmt(w / 1000, 2)} kW` : `${fmt(w, w < 10 ? 2 : 0)} W`;
const hp = w => `${fmt(w / 745.7, w < 7457 ? 2 : 0)} hp`;
const dur = h => !isFinite(h) || h < 0 ? '—' : h < 1 ? `${fmt(h * 60, 0)} min` : h < 48 ? `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')} min` : `${fmt(h / 24, 1)} days`;
const wh = w => w >= 10000 ? `${fmt(w / 1000, 1)} kWh` : `${fmt(w, w < 100 ? 1 : 0)} Wh`;
const INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';
let gid = 0;
const grad = (id, c1, c2, vertical = true) => sv('linearGradient', { id, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 }, sv('stop', { offset: '0%', 'stop-color': c1 }), sv('stop', { offset: '100%', 'stop-color': c2 }));
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const btn = (text, onclick, cls = 'ghost sy-btn') => el('button', { type: 'button', class: cls, text, onclick });
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map((c, i) => i ? el('td', { class: 'num', text: c }) : el('th', { text: c })))))));

// Editable rows: cols [{k, label, type:'text'|'num'|'sel'|'check', opts, w}] — edits update rows in place without rebuilding (keeps focus)
function rowsEditor(rows, cols, onchange, blank) {
  const wrap = el('div', { class: 'sy-rows table-wrap no-swipe' });
  function build() {
    const head = el('tr', {}, cols.map(c => el('th', { text: c.label, style: c.w ? `width:${c.w}` : null })), el('th', { style: 'width:34px' }));
    const body = rows.map((r, i) => el('tr', {}, cols.map(c => {
      let n;
      if (c.type === 'sel') n = sel(r[c.k], c.opts);
      else if (c.type === 'check') n = el('input', { type: 'checkbox', checked: r[c.k] ? true : null });
      else if (c.type === 'num') n = num(r[c.k] ?? '');
      else n = el('input', { type: 'text', value: r[c.k] ?? '' });
      n.setAttribute('aria-label', c.label);
      n.addEventListener(c.type === 'sel' || c.type === 'check' ? 'change' : 'input', () => { r[c.k] = c.type === 'check' ? n.checked : c.type === 'num' ? (n.value === '' ? '' : +n.value) : n.value; onchange(); });
      return el('td', {}, n);
    }), el('td', {}, el('button', { type: 'button', class: 'sy-del', 'aria-label': 'Remove row', text: '×', onclick: () => { rows.splice(i, 1); build(); onchange(); } }))));
    wrap.replaceChildren(el('table', { class: 'data sy-edit' }, el('thead', {}, head), el('tbody', {}, body)),
      btn('+ Add row', () => { rows.push(JSON.parse(JSON.stringify(blank))); build(); onchange(); }, 'ghost addcustom sy-add'));
  }
  build();
  return { node: wrap, rebuild: build };
}

// Horizontal bars with labels, values and a share — used for budgets and group masses
function barsSvg(items, unit, f = v => fmt(v, 1)) {
  const tot = items.reduce((a, b) => a + Math.max(0, b.v), 0) || 1, max = Math.max(...items.map(i => i.v), 1e-9), H = 26, W = 600, top = 30;
  const s = sv('svg', { viewBox: `0 0 ${W} ${items.length * H + 6 + top}`, class: 'aero-fig', role: 'img', 'aria-label': 'Bar chart' });
  items.forEach((it, i) => {
    const y = top + i * H, w = Math.max(2, (W - 290) * Math.max(0, it.v) / max);
    s.append(sv('text', { x: 150, y: y + 15, 'text-anchor': 'end', fill: DIM, 'font-size': 12, text: it.k.length > 22 ? it.k.slice(0, 21) + '…' : it.k }),
      sv('rect', { x: 158, y: y + 3, width: w, height: H - 9, rx: 4, fill: it.c || window.CMS.SERIES[i % window.CMS.SERIES.length], class: 'sy-bar', style: `--d:${i * 40}ms` }),
      sv('text', { x: 164 + w, y: y + 15, fill: INK, 'font-size': 12, text: `${f(it.v)} ${unit} · ${fmt(100 * Math.max(0, it.v) / tot, 0)}%` }));
  });
  return s;
}

// ===================== Batteries =====================
// vn/vmax/vmin per cell, pack-level Wh/kg and Wh/L, continuous C, internal resistance as mΩ·Ah per cell, cycle life
const CHEM = {
  lipo: { name: 'LiPo (RC pouch)', vn: 3.7, vmax: 4.2, vmin: 3.3, whkg: 150, whl: 300, c: 25, rah: 15, cyc: '300–500',
    ocv: [[0, 3.3], [5, 3.5], [10, 3.68], [20, 3.73], [30, 3.77], [40, 3.8], [50, 3.84], [60, 3.87], [70, 3.95], [80, 4.02], [90, 4.11], [95, 4.15], [100, 4.2]] },
  lihv: { name: 'LiHV (high-voltage LiPo)', vn: 3.8, vmax: 4.35, vmin: 3.3, whkg: 160, whl: 320, c: 20, rah: 15, cyc: '200–400',
    ocv: [[0, 3.3], [5, 3.5], [10, 3.68], [20, 3.75], [30, 3.8], [40, 3.84], [50, 3.89], [60, 3.95], [70, 4.03], [80, 4.12], [90, 4.22], [100, 4.35]] },
  liion: { name: 'Li-ion high energy (21700)', vn: 3.6, vmax: 4.2, vmin: 2.5, whkg: 200, whl: 450, c: 3, rah: 75, cyc: '500–1000',
    ocv: [[0, 2.5], [5, 3.2], [10, 3.35], [20, 3.48], [30, 3.56], [40, 3.63], [50, 3.7], [60, 3.79], [70, 3.88], [80, 3.97], [90, 4.06], [100, 4.2]] },
  liionp: { name: 'Li-ion high power (21700)', vn: 3.6, vmax: 4.2, vmin: 2.5, whkg: 185, whl: 420, c: 10, rah: 36, cyc: '500–1000',
    ocv: [[0, 2.5], [5, 3.2], [10, 3.35], [20, 3.48], [30, 3.56], [40, 3.63], [50, 3.7], [60, 3.79], [70, 3.88], [80, 3.97], [90, 4.06], [100, 4.2]] },
  lfp: { name: 'LiFePO₄ (LFP)', vn: 3.2, vmax: 3.65, vmin: 2.5, whkg: 120, whl: 250, c: 3, rah: 40, cyc: '2000–4000',
    ocv: [[0, 2.5], [5, 3.0], [10, 3.15], [20, 3.22], [30, 3.25], [50, 3.28], [70, 3.3], [90, 3.34], [95, 3.38], [100, 3.6]] },
  nimh: { name: 'NiMH', vn: 1.2, vmax: 1.45, vmin: 1.0, whkg: 70, whl: 250, c: 5, rah: 30, cyc: '500–1000',
    ocv: [[0, 1.0], [5, 1.1], [10, 1.15], [20, 1.19], [30, 1.21], [50, 1.24], [70, 1.27], [90, 1.32], [95, 1.36], [100, 1.42]] },
  pb: { name: 'Lead-acid (AGM)', vn: 2.0, vmax: 2.4, vmin: 1.75, whkg: 35, whl: 90, c: 1, rah: 70, cyc: '200–500 deep',
    ocv: [[0, 1.75], [10, 1.93], [20, 1.96], [40, 2.0], [60, 2.04], [80, 2.08], [100, 2.12]] }
};
const chemSel = v => sel(v, Object.entries(CHEM).map(([k, c]) => [k, c.name]));

function packCalc(st) {
  const C = CHEM[st.chem] || CHEM.lipo, s = Math.max(1, Math.round(+st.s || 1)), p = Math.max(1, Math.round(+st.p || 1));
  const Ah = p * (+st.mah || 0) / 1000, Vn = s * C.vn, Wh = Vn * Ah, use = (+st.use || 80) / 100;
  const irCell = +st.ir > 0 ? +st.ir : C.rah / Math.max((+st.mah || 1) / 1000, 0.01);
  const R = s * irCell / p / 1000, cRate = +st.c > 0 ? +st.c : C.c, Imax = Ah * cRate;
  const m = +st.mass > 0 ? +st.mass / 1000 : Wh / C.whkg;
  let I = +st.I || 0, P;
  if (st.lm === 'P') { P = +st.P || 0; const disc = Vn * Vn - 4 * R * P; I = disc >= 0 ? (Vn - Math.sqrt(disc)) / (2 * R || 1e-9) : NaN; if (R === 0) I = P / Vn; }
  else P = I * (Vn - I * R);
  return { C, s, p, Ah, Vn, Vmax: s * C.vmax, Vmin: s * C.vmin, Wh, usable: Wh * use, use, R, irCell, Imax, cRate, m, vol: Wh / C.whl, I, P, sag: I * R, heat: I * I * R, crate: I / (Ah || 1), runtime: Ah * use / I };
}

function cellsSvg(s, p, fillPct) {
  const S = Math.min(s, 12), P = Math.min(p, 6), gx = 12, gy = 10, cw = Math.min(56, (600 - 80) / S - gx), ch = 24, id = 'cl' + (++gid);
  const W = 600, H = P * (ch + gy) + 50;
  const g = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'aero-fig', role: 'img', 'aria-label': `${s}S${p}P cell layout` },
    sv('defs', {}, grad(id, '#5fd38d', '#2c8a57'), grad(id + 'e', '#2a3038', '#1d2127')));
  const x0 = (W - (S * (cw + gx) - gx)) / 2, y0 = 26;
  for (let j = 0; j < P; j++) for (let i = 0; i < S; i++) {
    const x = x0 + i * (cw + gx), y = y0 + j * (ch + gy), f = Math.max(0, Math.min(1, fillPct / 100));
    g.append(sv('rect', { x, y, width: cw, height: ch, rx: 4, fill: `url(#${id}e)`, stroke: '#7fb2ff', 'stroke-width': 1.2, class: 'sy-cell', style: `--d:${(i + j) * 35}ms` }),
      sv('rect', { x: x + 2, y: y + 2, width: (cw - 4) * f, height: ch - 4, rx: 3, fill: `url(#${id})`, opacity: 0.85, class: 'sy-cell', style: `--d:${(i + j) * 35 + 120}ms` }),
      sv('rect', { x: x + cw, y: y + ch / 2 - 4, width: 3, height: 8, rx: 1, fill: '#7fb2ff' }));
    if (i < S - 1) g.append(sv('line', { x1: x + cw + 3, y1: y + ch / 2, x2: x + cw + gx, y2: y + ch / 2, stroke: '#fbb315', 'stroke-width': 2 }));
  }
  // parallel bus bars and current flow
  const yb = y0 + (P - 1) * (ch + gy) + ch / 2;
  g.append(sv('line', { x1: x0 - 10, y1: y0 + ch / 2, x2: x0 - 10, y2: yb, stroke: '#ff6b6b', 'stroke-width': 3, 'stroke-linecap': 'round' }),
    sv('line', { x1: x0 + S * (cw + gx) - gx + 13, y1: y0 + ch / 2, x2: x0 + S * (cw + gx) - gx + 13, y2: yb, stroke: '#7fb2ff', 'stroke-width': 3, 'stroke-linecap': 'round' }));
  for (let j = 0; j < P; j++) { const y = y0 + j * (ch + gy) + ch / 2; g.append(sv('line', { x1: x0 - 10, y1: y, x2: x0, y2: y, stroke: '#ff6b6b', 'stroke-width': 2 }), sv('line', { x1: x0 + S * (cw + gx) - gx + 3, y1: y, x2: x0 + S * (cw + gx) - gx + 13, y2: y, stroke: '#7fb2ff', 'stroke-width': 2 })); }
  g.append(sv('path', { d: `M${x0 - 10} ${H - 10} H${x0 + S * (cw + gx) - gx + 13}`, stroke: '#fbb315', 'stroke-width': 1.5, 'stroke-dasharray': '6 5', fill: 'none', class: 'flow', opacity: 0.7 }),
    sv('text', { x: x0 - 22, y: y0 + ch / 2 + 4, fill: '#ff6b6b', 'font-size': 13, 'font-weight': 600, text: '−' }),
    sv('text', { x: x0 + S * (cw + gx) - gx + 18, y: y0 + ch / 2 + 4, fill: '#7fb2ff', 'font-size': 13, 'font-weight': 600, text: '+' }),
    sv('text', { x: W / 2, y: 15, 'text-anchor': 'middle', fill: DIM, 'font-size': 12, text: `${s} in series × ${p} in parallel${s > S || p > P ? ' (drawing shows the first 12 × 6)' : ''}` }));
  return g;
}

function packCard() {
  const st = state('sys.pack', { chem: 'lipo', s: 6, p: 1, mah: 5000, ir: '', c: '', use: 80, mass: '', lm: 'P', P: 600, I: 20 });
  const I = { chem: chemSel(st.chem), s: num(st.s, { min: 1, step: 1 }), p: num(st.p, { min: 1, step: 1 }), mah: num(st.mah, { min: 1 }), ir: num(st.ir, { placeholder: 'typical' }), c: num(st.c, { placeholder: 'typical' }),
    use: num(st.use, { min: 10, max: 100 }), mass: num(st.mass, { placeholder: 'estimate' }), lm: sel(st.lm, [['P', 'Load power (W)'], ['I', 'Load current (A)']]), P: num(st.P, { min: 0 }), I: num(st.I, { min: 0 }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap' }), ch = chartBox(), leg = el('div'), lf = el('div');
  function render() {
    const r = packCalc(st), C = r.C;
    lf.replaceChildren(st.lm === 'P' ? field('Load power (W)', I.P, 'average draw') : field('Load current (A)', I.I));
    const air = r.Wh <= 100 ? ['Up to 100 Wh: carry-on allowed on most airlines', null] : r.Wh <= 160 ? ['100–160 Wh: airline approval needed, usually 2 spares at most', 'warn'] : ['Over 160 Wh: not allowed on passenger aircraft; ships as dangerous goods', 'bad'];
    out.replaceChildren(tiles(
      tile('Pack voltage', fmt(r.Vn, 1), 'V', `full ${fmt(r.Vmax, 1)} V · empty ${fmt(r.Vmin, 1)} V`),
      tile('Capacity', fmt(r.Ah, 2), 'Ah', `${fmt(r.Ah * 1000, 0)} mAh`),
      tile('Energy', wh(r.Wh), '', `usable ${wh(r.usable)} at ${st.use}% depth`),
      tile('Mass', ...mass(r.m), `${lb(r.m)}${+st.mass > 0 ? '' : ` · estimate at ${C.whkg} Wh/kg`}`),
      tile('Volume', fmt(r.vol, 2), 'L', `${fmt(r.vol * 61.024, 0)} in³ at ${C.whl} Wh/L`),
      tile('Pack resistance', fmt(r.R * 1000, 1), 'mΩ', `${fmt(r.irCell, 1)} mΩ per cell`),
      tile('Max continuous current', fmt(r.Imax, 0), 'A', `${fmt(r.cRate, 0)}C · ${pwr(r.Imax * r.Vn * 0.9)}`),
      isFinite(r.I) ? tile('Load current', fmt(r.I, 1), 'A', `${fmt(r.crate, 1)}C · ${pwr(r.P)}`) : null,
      isFinite(r.I) ? tile('Voltage sag', fmt(r.sag, 2), 'V', `${fmt(r.Vn - r.sag, 1)} V under load · ${fmt(r.heat, 1)} W heat`) : null,
      isFinite(r.I) && r.I > 0 ? tile('Runtime at this load', dur(r.runtime), '', `to ${st.use}% depth of discharge`) : null),
      !isFinite(r.I) ? verdict('The pack cannot deliver this power: its internal resistance limits it below the load.', 'bad') : r.I > r.Imax ? verdict(`Load current is above the ${fmt(r.cRate, 0)}C continuous rating: add cells in parallel or use a higher-C cell.`, 'bad') : r.I > 0.8 * r.Imax ? verdict('Load is above 80% of the continuous rating: expect heat and short cycle life.', 'warn') : null,
      verdict(air[0], air[1]));
    const first = !fig.firstChild; fig.replaceChildren(cellsSvg(r.s, r.p, 100)); if (first) fig.classList.add('animate');
    const rest = C.ocv.map(([q, v]) => [100 - q, v * r.s]), load = isFinite(r.I) ? C.ocv.map(([q, v]) => [100 - q, v * r.s - r.sag]) : [];
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'At rest', pts: rest, dash: '6 4' }, ...(load.length ? [{ label: `Under ${fmt(r.I, 0)} A`, pts: load, fill: true }] : [])],
      { xlab: 'Capacity used (%)', ylab: 'Pack voltage (V)', unit: 'V', xlo: 0, xhi: 100, marks: [{ x: st.use, label: `${st.use}% used` }], hlines: [{ y: r.Vmin, label: 'cut-off' }] }));
  }
  bind('sys.pack', st, I, render); render();
  return card('Battery pack', 'cells in series and parallel', controls(field('Chemistry', I.chem), field('Cells in series (S)', I.s), field('Cells in parallel (P)', I.p), field('Cell capacity (mAh)', I.mah),
    field('Cell resistance (mΩ)', I.ir, 'blank = typical'), field('Cell C rating', I.c, 'continuous; blank = typical'), field('Usable depth (%)', I.use, '80 for long life'), field('Pack mass (g)', I.mass, 'blank = estimate'), field('Load', I.lm), lf), out, fig, ch.node, leg,
    note('Sag uses the DC internal resistance at room temperature; it roughly doubles near 0 °C. Airline limits follow the IATA rules for spare lithium batteries.'));
}

function chargeCard() {
  const st = state('sys.charge', { chem: 'lipo', s: 6, ah: 5, n: 1, crate: 1, cw: 0, eta: 90, mains: 230 });
  const I = { chem: chemSel(st.chem), s: num(st.s, { min: 1, step: 1 }), ah: num(st.ah, { min: 0.01 }), n: num(st.n, { min: 1, step: 1 }), crate: num(st.crate, { min: 0.05 }), cw: num(st.cw, { min: 0 }), eta: num(st.eta, { min: 50, max: 100 }), mains: sel(st.mains, [[230, '230 V'], [120, '120 V'], [12, '12 V DC (field)'], [24, '24 V DC']]) };
  const out = el('div');
  function render() {
    const C = CHEM[st.chem], V = st.s * C.vmax, Ireq = st.ah * st.crate * st.n, Preq = V * Ireq;
    const Pch = +st.cw > 0 ? Math.min(+st.cw, Preq) : Preq, Iact = Pch / V, crate = Iact / (st.ah * st.n);
    const tail = st.chem === 'pb' ? 1.6 : st.chem === 'nimh' ? 1.4 : 1.15, tH = 1 / crate * tail + (st.chem.startsWith('li') || st.chem === 'lipo' ? 0.25 : 0);
    const Pin = Pch / (st.eta / 100);
    out.replaceChildren(tiles(tile('Charge voltage', fmt(V, 2), 'V', `${fmt(C.vmax, 2)} V per cell`), tile('Charge current', fmt(Iact, 1), 'A', `${fmt(crate, 2)}C per pack × ${st.n} pack${st.n > 1 ? 's' : ''}`),
      tile('Charger output power', pwr(Pch), '', +st.cw > 0 && +st.cw < Preq ? `limited by the charger (needs ${pwr(Preq)} for ${st.crate}C)` : ''), tile('Supply draw', pwr(Pin), '', `${fmt(Pin / st.mains, 1)} A at ${st.mains} V`),
      tile('Charge time (empty to full)', dur(tH), '', st.chem === 'pb' ? 'bulk + absorption' : 'constant current then constant voltage tail')),
      crate > (st.chem === 'lfp' ? 1 : st.chem === 'pb' ? 0.3 : 2) ? verdict('Above the usual safe charge rate for this chemistry: check the cell data sheet.', 'warn') : null);
  }
  bind('sys.charge', st, I, render); render();
  return card('Charging', 'time, charger power and supply current', controls(field('Chemistry', I.chem), field('Cells in series', I.s), field('Pack capacity (Ah)', I.ah), field('Packs charged at once', I.n), field('Charge rate (C)', I.crate, '1C normal; 0.5C for long life'), field('Charger power limit (W)', I.cw, '0 = no limit'), field('Charger efficiency (%)', I.eta), field('Supply', I.mains)),
    out, note('Charge lithium packs on a non-flammable surface with a balance lead connected; never charge below 0 °C.'));
}

function cellTableCard() {
  return card('Cell chemistries', 'typical pack-level values', table(['Chemistry', 'V nom', 'V full', 'V empty', 'Wh/kg', 'Wh/L', 'Cont. C', 'Cycles'],
    Object.values(CHEM).map(c => [c.name, fmt(c.vn, 2), fmt(c.vmax, 2), fmt(c.vmin, 2), c.whkg, c.whl, c.c + 'C', c.cyc])), note('Pack values include wiring, BMS and case: about 80–90% of the cell figures.'));
}

// ===================== Engines & fuel =====================
const FUELS = {
  petrol: { name: 'Petrol (gasoline)', rho: 0.745, lhv: 43.4, co2: 3.09 }, avgas: { name: 'Avgas 100LL', rho: 0.72, lhv: 43.5, co2: 3.10 },
  jeta: { name: 'Jet A-1 / kerosene', rho: 0.80, lhv: 43.2, co2: 3.16 }, diesel: { name: 'Diesel', rho: 0.835, lhv: 42.8, co2: 3.17 },
  e85: { name: 'Ethanol (E100)', rho: 0.789, lhv: 26.8, co2: 1.91 }, meoh: { name: 'Methanol', rho: 0.792, lhv: 19.9, co2: 1.37 },
  glow: { name: 'Glow fuel (methanol + nitro + oil)', rho: 0.85, lhv: 19, co2: 1.4 }, lpg: { name: 'LPG (propane/butane)', rho: 0.51, lhv: 46.4, co2: 3.0 },
  h2l: { name: 'Hydrogen, liquid', rho: 0.0708, lhv: 120, co2: 0 }, h2700: { name: 'Hydrogen, 700 bar', rho: 0.040, lhv: 120, co2: 0 }, h2350: { name: 'Hydrogen, 350 bar', rho: 0.024, lhv: 120, co2: 0 }
};
// bsfc kg/kWh at best load, bare specific power kW/kg, installed mass factor, default fuel, piston-like part-load penalty
const ENGINES = {
  glow: { name: 'Glow (model)', bsfc: 1.0, kwkg: 2.5, inst: 1.3, fuel: 'glow', pl: 1 },
  gas2: { name: 'Petrol 2-stroke (UAV / model)', bsfc: 0.55, kwkg: 1.2, inst: 1.3, fuel: 'petrol', pl: 1 },
  gas4: { name: 'Petrol 4-stroke (small)', bsfc: 0.40, kwkg: 0.7, inst: 1.3, fuel: 'petrol', pl: 1 },
  rotary: { name: 'Wankel rotary (UAV)', bsfc: 0.42, kwkg: 1.4, inst: 1.35, fuel: 'petrol', pl: 1 },
  acpiston: { name: 'Aircraft piston (air-cooled)', bsfc: 0.28, kwkg: 1.1, inst: 1.5, fuel: 'avgas', pl: 1 },
  adiesel: { name: 'Aero diesel', bsfc: 0.23, kwkg: 0.8, inst: 1.4, fuel: 'jeta', pl: 1 },
  carpet: { name: 'Car petrol', bsfc: 0.30, kwkg: 0.9, inst: 1.4, fuel: 'petrol', pl: 1 },
  cardsl: { name: 'Car diesel', bsfc: 0.25, kwkg: 0.7, inst: 1.4, fuel: 'diesel', pl: 1 },
  tprop: { name: 'Turboprop / turboshaft', bsfc: 0.36, kwkg: 4, inst: 1.3, fuel: 'jeta', pl: 0.6 },
  uavgen: { name: 'UAV engine-generator', bsfc: 0.55, kwkg: 0.9, inst: 1.2, fuel: 'petrol', pl: 1 },
  genset: { name: 'Inverter genset (portable)', bsfc: 0.6, kwkg: 0.12, inst: 1, fuel: 'petrol', pl: 1 }
};
const engSel = v => sel(v, Object.entries(ENGINES).map(([k, e]) => [k, e.name]));
const fuelSel = (v, liquidOnly) => sel(v, Object.entries(FUELS).filter(([k]) => !liquidOnly || !k.startsWith('h2')).map(([k, f]) => [k, f.name]));
const partLoad = (e, L) => 1 + 0.5 * e.pl * (1 - Math.min(1, Math.max(0.05, L))) ** 2; // BSFC rises at low load

function fuelCard() {
  const st = state('sys.fuel', { eng: 'acpiston', rated: 75, load: 65, bsfc: '', fuel: 'avgas', tank: 100 });
  const I = { eng: engSel(st.eng), rated: num(st.rated, { min: 0.01 }), load: num(st.load, { min: 5, max: 110 }), bsfc: num(st.bsfc, { placeholder: 'typical' }), fuel: fuelSel(st.fuel), tank: num(st.tank, { min: 0 }) };
  const out = el('div'), ch = chartBox();
  let last = st.eng;
  function render() {
    if (st.eng !== last) { st.fuel = ENGINES[st.eng].fuel; I.fuel.value = st.fuel; last = st.eng; store.set('sys.fuel', st); }
    const e = ENGINES[st.eng], f = FUELS[st.fuel], b0 = +st.bsfc > 0 ? +st.bsfc : e.bsfc, L = st.load / 100;
    const b = b0 * partLoad(e, L), P = st.rated * L, kgh = P * b, Lh = kgh / f.rho, eta = 3600 / (b * f.lhv * 1000);
    out.replaceChildren(tiles(tile('Power output', fmt(P, 1), 'kW', hp(P * 1000)), tile('Fuel flow', fmt(kgh, 2), 'kg/h', `${lb(kgh)}/h`), tile('Volume flow', fmt(Lh, 2), 'L/h', `${usgal(Lh)}/h · ${fmt(Lh / 4.54609, 2)} imp gal/h`),
      tile('BSFC at this load', fmt(b, 3), 'kg/kWh', `${fmt(b * 1.644, 3)} lb/(hp·h)`), tile('Thermal efficiency', fmt(eta * 100, 1), '%', 'shaft energy ÷ fuel energy (LHV)'),
      +st.tank > 0 ? tile('Endurance on tank', dur(st.tank / Lh), '', `${st.tank} L = ${fmt(st.tank * f.rho, 1)} kg, no reserve`) : null,
      tile('CO₂', fmt(kgh * f.co2, 2), 'kg/h', f.co2 ? `${fmt(f.co2, 2)} kg per kg fuel` : 'none at the point of use')));
    const pts = k => Array.from({ length: 19 }, (_, i) => { const l = 0.2 + i * 0.05; const bb = b0 * partLoad(e, l); return [l * 100, k === 'f' ? st.rated * l * bb / f.rho : bb]; });
    lineChart(ch.svg, [{ label: 'Fuel flow', pts: pts('f'), fill: true }], { xlab: 'Power setting (% of rated)', ylab: 'Fuel flow (L/h)', unit: 'L/h', ylo: 0, points: [{ x: st.load, y: Lh, label: `${fmt(Lh, 1)} L/h` }] });
  }
  bind('sys.fuel', st, I, render); render();
  return card('Fuel consumption', 'brake specific fuel consumption', controls(field('Engine type', I.eng), field('Rated power (kW)', I.rated, '1 hp = 0.746 kW'), field('Power setting (%)', I.load, 'cruise 55–75%'), field('BSFC at best load (kg/kWh)', I.bsfc, 'blank = typical'), field('Fuel', I.fuel), field('Tank (L)', I.tank)),
    out, ch.node, note('Part-load model: BSFC rises as (1 + 0.5(1 − load)²) for piston engines; turbines suffer more at low power in reality.'));
}

function engineMassCard() {
  const st = state('sys.emass', { eng: 'gas2', kw: 3, hours: 2, load: 70, tankf: 10 });
  const I = { eng: engSel(st.eng), kw: num(st.kw, { min: 0.01 }), hours: num(st.hours, { min: 0 }), load: num(st.load, { min: 5, max: 100 }), tankf: num(st.tankf, { min: 0, max: 60 }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap' });
  function render() {
    const e = ENGINES[st.eng], bare = st.kw / e.kwkg, inst = bare * e.inst, fuel = st.kw * st.load / 100 * st.hours * e.bsfc * partLoad(e, st.load / 100), tank = fuel * st.tankf / 100, tot = inst + fuel + tank;
    out.replaceChildren(tiles(tile('Bare engine', ...mass(bare), `${lb(bare)} at ${fmt(e.kwkg, 2)} kW/kg`), tile('Installed', ...mass(inst), `${lb(inst)}: mounts, exhaust, ignition, cooling (×${e.inst})`),
      tile('Fuel for the duration', ...mass(fuel), `${lb(fuel)} · ${fmt(fuel / FUELS[e.fuel].rho, 2)} L`), tile('Tank and lines', ...mass(tank), lb(tank)), tile('Propulsion system total', ...mass(tot), `${lb(tot)} · ${fmt(st.kw / tot, 2)} kW/kg overall`)));
    fig.replaceChildren(barsSvg([{ k: 'Engine (installed)', v: inst, c: '#7fb2ff' }, { k: 'Fuel', v: fuel, c: '#fbb315' }, { k: 'Tank and lines', v: tank, c: '#8a93a0' }], 'kg', v => fmt(v, 2)));
  }
  bind('sys.emass', st, I, render); render();
  return card('Engine and fuel mass', 'propulsion system weight estimate', controls(field('Engine type', I.eng), field('Rated power (kW)', I.kw), field('Duration (h)', I.hours), field('Average power (%)', I.load), field('Tank mass (% of fuel)', I.tankf, '8–15 typical')), out, fig);
}

function turbineCard() {
  const st = state('sys.turb', { type: 'model', T: 140, tsfc: '', fuel: 'jeta', tank: 3, thr: 70 });
  const TS = { model: ['Model turbojet', 0.15], tj: ['Turbojet (full size)', 0.10], lbf: ['Low-bypass turbofan', 0.075], hbf: ['High-bypass turbofan (cruise)', 0.055] };
  const I = { type: sel(st.type, Object.entries(TS).map(([k, v]) => [k, v[0]])), T: num(st.T, { min: 0.1 }), thr: num(st.thr, { min: 10, max: 100 }), tsfc: num(st.tsfc, { placeholder: 'typical' }), fuel: fuelSel(st.fuel, true), tank: num(st.tank, { min: 0 }) };
  const out = el('div');
  function render() {
    const c = +st.tsfc > 0 ? +st.tsfc : TS[st.type][1], f = FUELS[st.fuel], T = st.T * st.thr / 100, c2 = c * (1 + 0.6 * (1 - st.thr / 100) ** 2), kgh = T * c2, Lh = kgh / f.rho;
    out.replaceChildren(tiles(tile('Thrust', fmt(T, 0), 'N', `${fmt(T / G0, 1)} kgf · ${fmt(T / 4.44822, 1)} lbf`), tile('Fuel flow', fmt(kgh, 2), 'kg/h', `${lb(kgh)}/h`),
      tile('Volume flow', Lh < 60 ? fmt(Lh * 1000 / 60, 0) : fmt(Lh, 1), Lh < 60 ? 'mL/min' : 'L/h', `${usgal(Lh)}/h`), tile('TSFC at this setting', fmt(c2, 3), 'kg/(N·h)', `${fmt(c2 * 9.80665, 3)} lb/(lbf·h)`),
      +st.tank > 0 ? tile('Run time on tank', dur(st.tank / Lh), '', `${st.tank} L, no reserve`) : null));
  }
  bind('sys.turb', st, I, render); render();
  return card('Turbine fuel flow', 'thrust specific fuel consumption', controls(field('Engine', I.type), field('Maximum thrust (N)', I.T), field('Throttle (% thrust)', I.thr), field('TSFC (kg/(N·h))', I.tsfc, 'blank = typical'), field('Fuel', I.fuel), field('Tank (L)', I.tank)), out,
    note('Model turbines usually add 4–5% oil to the kerosene. TSFC rises at part throttle; the curve here is a rough model.'));
}

function fuelTableCard() {
  return card('Fuels', 'density, energy and CO₂', table(['Fuel', 'kg/L', 'MJ/kg', 'kWh/L', 'kg CO₂/kg'], Object.values(FUELS).map(f => [f.name, fmt(f.rho, 3), fmt(f.lhv, 1), fmt(f.rho * f.lhv / 3.6, 2), fmt(f.co2, 2)])),
    note('Lower heating values. Hydrogen densities are for the gas or liquid alone, not counting the tank.'));
}
function engineTableCard() {
  return card('Engines', 'typical figures for sizing', table(['Type', 'BSFC kg/kWh', 'kW/kg bare', 'Efficiency'], Object.values(ENGINES).map(e => [e.name, fmt(e.bsfc, 2), fmt(e.kwkg, 2), fmt(3600 / (e.bsfc * FUELS[e.fuel].lhv * 1000) * 100, 0) + '%'])));
}

// ===================== Hybrid & fuel cells =====================
const H2T = { h350: ['350 bar composite tank', 0.045, 0.024], h700: ['700 bar composite tank', 0.055, 0.040], lh2: ['Liquid H₂ (cryogenic)', 0.15, 0.0708], hyd: ['Metal hydride', 0.015, 0.09] };
function compareCard() {
  const st = state('sys.cmp', { P: 1500, tmax: 6, whkg: 180, use: 80, gkw: 0.8, bsfc: 0.55, fckw: 0.5, fceta: 50, tank: 'h350' });
  const I = { P: num(st.P, { min: 1 }), tmax: num(st.tmax, { min: 0.2 }), whkg: num(st.whkg, { min: 10 }), use: num(st.use, { min: 10, max: 100 }), gkw: num(st.gkw, { min: 0.05 }), bsfc: num(st.bsfc, { min: 0.1 }), fckw: num(st.fckw, { min: 0.05 }), fceta: num(st.fceta, { min: 20, max: 70 }), tank: sel(st.tank, Object.entries(H2T).map(([k, v]) => [k, v[0]])) };
  const out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    const kW = st.P / 1000, wt = H2T[st.tank][1];
    const mb = t => st.P * t / (st.use / 100 * st.whkg), mg = t => kW / st.gkw + kW * t * st.bsfc * 1.1, mf = t => kW / st.fckw + kW * t / (33.33 * st.fceta / 100) / wt;
    const N = 60, xs = Array.from({ length: N + 1 }, (_, i) => st.tmax * i / N);
    const cross = (f, g) => { for (let i = 1; i <= 400; i++) { const t0 = st.tmax * (i - 1) / 400, t1 = st.tmax * i / 400; if ((f(t0) - g(t0)) * (f(t1) - g(t1)) <= 0 && f(t0) !== g(t0)) return t1; } return null; };
    const cg = cross(mb, mg), cf = cross(mb, mf), t1 = Math.min(1, st.tmax), best = [['Battery', mb(t1)], ['Engine-generator', mg(t1)], ['Fuel cell', mf(t1)]].sort((a, b) => a[1] - b[1])[0];
    out.replaceChildren(tiles(tile('Battery, 1 h', ...mass(mb(1)), lb(mb(1))), tile('Engine-generator, 1 h', ...mass(mg(1)), lb(mg(1))), tile('Fuel cell + H₂, 1 h', ...mass(mf(1)), lb(mf(1))),
      tile('Battery = generator at', cg ? dur(cg) : `over ${st.tmax} h`, '', 'beyond this, fuel is lighter'), tile('Battery = fuel cell at', cf ? dur(cf) : `over ${st.tmax} h`, '', `${H2T[st.tank][0]}, ${fmt(wt * 100, 1)} wt% H₂`)),
      verdict(`Lightest for ${dur(t1)}: ${best[0].toLowerCase()}.`));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Battery', pts: xs.map(t => [t, mb(t)]), color: '#5fd38d' }, { label: 'Engine-generator + fuel', pts: xs.map(t => [t, mg(t)]), color: '#fbb315' }, { label: 'Fuel cell + H₂ tank', pts: xs.map(t => [t, mf(t)]), color: '#7fb2ff' }],
      { xlab: 'Duration (h)', ylab: 'Energy system mass (kg)', unit: 'kg', ylo: 0, points: [cg ? { x: cg, y: mb(cg), color: '#fbb315' } : null, cf ? { x: cf, y: mb(cf), color: '#7fb2ff' } : null].filter(Boolean).map((p, i, a) => i === a.length - 1 ? { ...p, label: 'battery heavier from here →' } : p) }));
  }
  bind('sys.cmp', st, I, render); render();
  return card('Battery vs generator vs fuel cell', 'energy system mass against duration', controls(field('Average electrical power (W)', I.P), field('Durations up to (h)', I.tmax), field('Battery pack (Wh/kg)', I.whkg, 'Li-ion 180–220, LiPo 150'), field('Usable battery (%)', I.use),
    field('Generator set (kW/kg)', I.gkw, 'engine + alternator, 0.5–1.2'), field('Generator BSFC (kg/kWh)', I.bsfc, 'electrical output; small units 0.5–0.7'), field('Fuel cell system (kW/kg)', I.fckw, 'stack + BOP, 0.3–1'), field('Fuel cell efficiency (%)', I.fceta), field('H₂ storage', I.tank)),
    out, ch.node, leg, note('Generator line includes 10% for tank and lines. Fuel cells and generators usually also carry a small buffer battery for peaks.'));
}

function seriesHybridCard() {
  const st = state('sys.shy', { peak: 6000, cruise: 2500, pmin: 3, hours: 3, margin: 15, chem: 'liionp', use: 80, gkw: 0.8, bsfc: 0.55 });
  const I = { peak: num(st.peak, { min: 1 }), cruise: num(st.cruise, { min: 1 }), pmin: num(st.pmin, { min: 0 }), hours: num(st.hours, { min: 0.1 }), margin: num(st.margin, { min: 0, max: 100 }), chem: chemSel(st.chem), use: num(st.use, { min: 10, max: 100 }), gkw: num(st.gkw, { min: 0.05 }), bsfc: num(st.bsfc, { min: 0.1 }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap' });
  function render() {
    const C = CHEM[st.chem], gen = st.cruise * (1 + st.margin / 100), def = Math.max(0, st.peak - gen);
    const eNeed = def * st.pmin / 60 / (st.use / 100), ePow = def / C.c, bWh = Math.max(eNeed, ePow), mB = bWh / C.whkg;
    const mG = gen / 1000 / st.gkw, mF = st.cruise / 1000 * st.hours * st.bsfc * 1.1, tot = mB + mG + mF;
    const allB = (st.cruise * st.hours + def * st.pmin / 60) / (st.use / 100) / C.whkg;
    out.replaceChildren(tiles(tile('Generator rating', pwr(gen), '', `cruise + ${st.margin}% margin · ${hp(gen)}`), tile('Peak shortfall from battery', pwr(def), '', `for ${st.pmin} min`),
      tile('Buffer battery', wh(bWh), '', ePow > eNeed ? `sized by power: ${fmt(C.c, 0)}C limit` : 'sized by energy'), tile('Battery mass', ...mass(mB), lb(mB)), tile('Generator mass', ...mass(mG), lb(mG)),
      tile('Fuel for the mission', ...mass(mF), `${lb(mF)} incl. 10% tank`), tile('Hybrid total', ...mass(tot), lb(tot)), tile('All-battery equivalent', ...mass(allB), `${lb(allB)} · ${allB > tot ? 'hybrid saves ' + fmt(allB - tot, 1) + ' kg' : 'battery is lighter'}`)));
    fig.replaceChildren(barsSvg([{ k: 'Buffer battery', v: mB, c: '#5fd38d' }, { k: 'Generator', v: mG, c: '#7fb2ff' }, { k: 'Fuel + tank', v: mF, c: '#fbb315' }, { k: 'All-battery', v: allB, c: '#8a93a0' }], 'kg', v => fmt(v, 2)));
  }
  bind('sys.shy', st, I, render); render();
  return card('Series hybrid sizing', 'generator for cruise, battery for peaks', controls(field('Peak power (W)', I.peak, 'take-off, climb or hover'), field('Cruise power (W)', I.cruise), field('Peak duration (min)', I.pmin), field('Mission duration (h)', I.hours), field('Generator margin (%)', I.margin),
    field('Buffer chemistry', I.chem), field('Usable battery (%)', I.use), field('Generator set (kW/kg)', I.gkw), field('Generator BSFC (kg/kWh)', I.bsfc)), out, fig);
}

function fuelCellCard() {
  const st = state('sys.fc', { P: 800, hours: 4, eta: 50, tank: 'h350', fckw: 0.5 });
  const I = { P: num(st.P, { min: 1 }), hours: num(st.hours, { min: 0.05 }), eta: num(st.eta, { min: 20, max: 70 }), tank: sel(st.tank, Object.entries(H2T).map(([k, v]) => [k, v[0]])), fckw: num(st.fckw, { min: 0.05 }) };
  const out = el('div');
  function render() {
    const T = H2T[st.tank], E = st.P * st.hours / 1000, h2 = E / (33.33 * st.eta / 100), sys = h2 / T[1], tankM = sys - h2, fc = st.P / 1000 / st.fckw, vol = h2 / T[2];
    out.replaceChildren(tiles(tile('Hydrogen needed', h2 < 1 ? fmt(h2 * 1000, 0) : fmt(h2, 2), h2 < 1 ? 'g' : 'kg', `${wh(E * 1000)} electrical at ${st.eta}%`), tile('Storage volume', fmt(vol, 1), 'L', `${fmt(vol * 61.024, 0)} in³ of gas or liquid`),
      tile('Tank mass (empty)', ...mass(tankM), `${lb(tankM)} · ${fmt(T[1] * 100, 1)} wt% system`), tile('Fuel cell system', ...mass(fc), `${lb(fc)} at ${st.fckw} kW/kg`), tile('Total', ...mass(fc + sys), `${lb(fc + sys)} · ${fmt(E * 1000 / (fc + sys), 0)} Wh/kg system`),
      tile('Water produced', fmt(h2 * 9, 2), 'L', '9 kg of water per kg of H₂'), tile('Heat to reject', pwr(st.P * (100 - st.eta) / st.eta), '', 'at the stack')));
  }
  bind('sys.fc', st, I, render); render();
  return card('Fuel cell and hydrogen tank', 'PEM fuel cell sizing', controls(field('Electrical power (W)', I.P), field('Duration (h)', I.hours), field('Stack efficiency (%)', I.eta, 'LHV based, 45–55'), field('Storage', I.tank), field('Fuel cell system (kW/kg)', I.fckw)), out,
    note('33.3 kWh per kg of hydrogen (LHV). Hydrogen tanks need certified fittings, leak detection and venting; follow the supplier\'s rules.'));
}

// ===================== Power budget =====================
const BUDGETS = {
  drone: { name: 'Quadcopter (camera)', v: 22.2, hours: 0.4, rows: [['Motors + ESCs (hover)', 380, 100, 1, true], ['Flight controller', 2, 100, 1], ['GPS + compass', 0.6, 100, 1], ['Receiver', 0.5, 100, 1], ['Video transmitter', 4, 100, 1], ['Camera', 3, 100, 1], ['Gimbal', 4, 100, 1], ['LEDs', 1, 100, 1]] },
  fw: { name: 'Fixed-wing UAV', v: 22.2, hours: 1.5, rows: [['Propulsion (cruise)', 260, 100, 1, true], ['Autopilot', 3, 100, 1], ['Servos', 0.8, 60, 5], ['Telemetry radio', 2, 100, 1], ['Mapping camera', 6, 100, 1], ['Payload computer', 10, 100, 1], ['Nav lights', 2, 100, 1]] },
  ga: { name: 'Light aircraft avionics (14 V)', v: 14, hours: 3, rows: [['Comm radio', 6, 100, 1], ['Comm radio (transmit)', 40, 5, 1], ['Transponder', 15, 100, 1], ['EFIS display', 30, 100, 1], ['Autopilot', 15, 100, 1], ['Fuel pump', 40, 100, 1], ['Nav lights', 25, 100, 1], ['Strobes', 40, 100, 1], ['Landing light', 60, 10, 1], ['Pitot heat', 100, 20, 1]] },
  car: { name: 'Car 12 V system', v: 13.8, hours: 1, rows: [['Engine ECU + sensors', 60, 100, 1], ['Fuel pump', 80, 100, 1], ['Headlights (LED)', 50, 50, 1], ['Cooling fan', 250, 30, 1], ['HVAC blower', 150, 60, 1], ['Infotainment', 40, 100, 1], ['Wipers', 60, 20, 1], ['Heated rear screen', 200, 15, 1]] },
  ugv: { name: 'UGV (electric)', v: 48, hours: 2, rows: [['Drive motors (average)', 600, 100, 1, true], ['Main computer', 30, 100, 1], ['Lidar', 12, 100, 1], ['Cameras', 4, 100, 4], ['Radio link', 8, 100, 1], ['Motor controllers (idle)', 5, 100, 2], ['Lights', 15, 50, 1]] }
};
const budgetRows = p => BUDGETS[p].rows.map(([n, w, d, q, pr]) => ({ n, w, d, q, pr: !!pr }));
function budgetCalc(st) {
  const rows = st.rows || [], peak = rows.reduce((a, r) => a + (+r.w || 0) * (+r.q || 1), 0), avg = rows.reduce((a, r) => a + (+r.w || 0) * (+r.q || 1) * (r.d === '' ? 1 : (+r.d || 0) / 100), 0);
  const hotel = rows.filter(r => !r.pr).reduce((a, r) => a + (+r.w || 0) * (+r.q || 1) * (r.d === '' ? 1 : (+r.d || 0) / 100), 0);
  return { peak, avg, hotel };
}
function budgetCard() {
  const st = state('sys.budget', { preset: 'drone', v: 22.2, hours: 0.4, margin: 20, rows: null });
  if (!Array.isArray(st.rows)) st.rows = budgetRows(st.preset);
  const I = { v: num(st.v, { min: 1 }), hours: num(st.hours, { min: 0 }), margin: num(st.margin, { min: 0 }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap' });
  const save = () => { store.set('sys.budget', st); render(); };
  const ed = rowsEditor(st.rows, [{ k: 'n', label: 'Load', type: 'text' }, { k: 'w', label: 'W each', type: 'num', w: '78px' }, { k: 'd', label: 'Duty %', type: 'num', w: '70px' }, { k: 'q', label: 'Qty', type: 'num', w: '56px' }, { k: 'pr', label: 'Propulsion', type: 'check', w: '74px' }], save, { n: 'New load', w: 1, d: 100, q: 1, pr: false });
  const pre = sel(st.preset, [['', 'Load a preset…'], ...Object.entries(BUDGETS).map(([k, b]) => [k, b.name])]);
  pre.addEventListener('change', () => { if (!pre.value) return; const b = BUDGETS[pre.value]; st.preset = pre.value; st.rows.splice(0, st.rows.length, ...budgetRows(pre.value)); st.v = b.v; st.hours = b.hours; I.v.value = b.v; I.hours.value = b.hours; ed.rebuild(); save(); });
  function render() {
    const r = budgetCalc(st), E = r.avg * st.hours, need = E * (1 + st.margin / 100);
    out.replaceChildren(tiles(tile('Peak (all on)', pwr(r.peak), '', `${fmt(r.peak / st.v, 1)} A at ${st.v} V`), tile('Average', pwr(r.avg), '', `${fmt(r.avg / st.v, 2)} A at ${st.v} V`),
      tile('Hotel load (non-propulsion)', pwr(r.hotel), '', 'used by the mission planner'), tile(`Energy for ${dur(st.hours)}`, wh(E), '', `${fmt(E / st.v, 2)} Ah`), tile('Battery to fit', wh(need), '', `+${st.margin}% margin · ${fmt(need / st.v, 2)} Ah at ${st.v} V`)));
    const items = st.rows.map(x => ({ k: x.n || '—', v: (+x.w || 0) * (+x.q || 1) * (x.d === '' ? 1 : (+x.d || 0) / 100), c: x.pr ? '#fbb315' : '#7fb2ff' })).sort((a, b) => b.v - a.v).slice(0, 12);
    fig.replaceChildren(items.length ? barsSvg(items, 'W', v => fmt(v, v < 10 ? 1 : 0)) : '');
  }
  bind('sys.budget', st, I, render); render();
  return card('Electrical power budget', 'loads, duty cycles and energy', controls(field('Preset', pre), field('Bus voltage (V)', I.v), field('Duration (h)', I.hours), field('Battery margin (%)', I.margin, '20–30 typical')), ed.node, out, fig,
    note('Duty is the share of time each load is on. Tick Propulsion for motors so the planner can separate hotel loads.'));
}

const MM2 = [[0.5, '20 AWG'], [0.75, '18 AWG'], [1, '17 AWG'], [1.5, '16 AWG'], [2.5, '14 AWG'], [4, '12 AWG'], [6, '10 AWG'], [10, '8 AWG'], [16, '6 AWG'], [25, '4 AWG'], [35, '2 AWG'], [50, '1 AWG'], [70, '2/0 AWG'], [95, '3/0 AWG']];
function wireDropCard() {
  const st = state('sys.wire', { I: 30, L: 1, a: 2.5, v: 22.2, mat: 'cu', T: 20 });
  const I = { I: num(st.I, { min: 0 }), L: num(st.L, { min: 0 }), a: sel(st.a, MM2.map(([a, g]) => [a, `${a} mm² (≈${g})`])), v: num(st.v, { min: 0.1 }), mat: sel(st.mat, [['cu', 'Copper'], ['al', 'Aluminium']]), T: num(st.T) };
  const out = el('div');
  function render() {
    const rho20 = st.mat === 'al' ? 0.0282 : 0.0172, alpha = st.mat === 'al' ? 0.00403 : 0.00393, rho = rho20 * (1 + alpha * (st.T - 20));
    const R = 2 * st.L * rho / st.a, dV = st.I * R, loss = st.I * st.I * R, pct = dV / st.v * 100;
    const minA = MM2.find(([a]) => st.I * 2 * st.L * rho / a / st.v * 100 <= 3);
    out.replaceChildren(tiles(tile('Loop resistance', fmt(R * 1000, 2), 'mΩ', `out and back, ${fmt(st.L * 3.28084, 1)} ft each way`), tile('Voltage drop', fmt(dV, 3), 'V', `${fmt(pct, 2)}% of ${st.v} V`), tile('Power lost in wire', pwr(loss), '', 'as heat'),
      tile('Smallest for ≤ 3% drop', minA ? fmt(minA[0], 1) : '> 95', 'mm²', minA ? minA[1] : 'use a higher bus voltage')),
      pct > 5 ? verdict('Over 5% drop: use a thicker wire, shorter run or higher voltage.', 'bad') : pct > 3 ? verdict('Over 3% drop: acceptable for motors, marginal for electronics.', 'warn') : null);
  }
  bind('sys.wire', st, I, render); render();
  return card('Wiring voltage drop', 'two-wire DC run', controls(field('Current (A)', I.I), field('Length one way (m)', I.L), field('Cross-section', I.a), field('Supply voltage (V)', I.v), field('Conductor', I.mat), field('Wire temperature (°C)', I.T)), out,
    note('Check current capacity separately (Electrical → Cables). AWG equivalents are the nearest size.'));
}

function regulatorCard() {
  const st = state('sys.reg', { vin: 22.2, vout: 5, iout: 2, eta: 90 });
  const I = { vin: num(st.vin, { min: 0.1 }), vout: num(st.vout, { min: 0.1 }), iout: num(st.iout, { min: 0 }), eta: num(st.eta, { min: 30, max: 99 }) };
  const out = el('div');
  function render() {
    const Po = st.vout * st.iout, lin = (st.vin - st.vout) * st.iout, buck = Po * (100 / st.eta - 1);
    out.replaceChildren(st.vout >= st.vin ? verdict('Output above input: a linear regulator cannot do this; use a boost converter.', 'warn') : null,
      tiles(tile('Output power', pwr(Po)), tile('Linear regulator loss', pwr(Math.max(0, lin)), '', `efficiency ${fmt(st.vout / st.vin * 100, 0)}% · input ${fmt(st.iout, 2)} A`), tile('Switching (DC-DC) loss', pwr(buck), '', `input ${fmt(Po / (st.eta / 100) / st.vin, 2)} A`),
        tile('Saved by switching', pwr(Math.max(0, lin - buck)), '', 'less heat, longer battery life')));
  }
  bind('sys.reg', st, I, render); render();
  return card('Linear vs switching regulator', 'BEC / DC-DC losses', controls(field('Input (V)', I.vin), field('Output (V)', I.vout), field('Output current (A)', I.iout), field('DC-DC efficiency (%)', I.eta, '85–95')), out);
}

function holdupCard() {
  const st = state('sys.hold', { C: 1, v1: 12, v2: 9, P: 10 });
  const I = { C: num(st.C, { min: 0 }), v1: num(st.v1, { min: 0 }), v2: num(st.v2, { min: 0 }), P: num(st.P, { min: 0.001 }) };
  const out = el('div');
  function render() {
    const E = 0.5 * st.C * (st.v1 ** 2 - st.v2 ** 2), t = E / st.P;
    out.replaceChildren(tiles(tile('Usable energy', fmt(E, 2), 'J', `${fmt(E / 3600 * 1000, 3)} mWh`), tile('Hold-up time', t < 1 ? fmt(t * 1000, 0) : fmt(t, 2), t < 1 ? 'ms' : 's', `at ${pwr(st.P)}`), tile('Share of energy used', fmt((1 - (st.v2 / st.v1) ** 2) * 100, 0), '%', 'between the two voltages')));
  }
  bind('sys.hold', st, I, render); render();
  return card('Supercapacitor hold-up', 'ride-through on power loss', controls(field('Capacitance (F)', I.C), field('Start voltage (V)', I.v1), field('Minimum voltage (V)', I.v2, 'regulator drop-out'), field('Load power (W)', I.P)), out, note('t = ½C(V₁² − V₂²) / P; allow for ESR and converter losses.'));
}

// ===================== Mass & balance =====================
const GROUPS = [['struct', 'Structure'], ['prop', 'Propulsion'], ['energy', 'Energy'], ['sys', 'Systems'], ['pay', 'Payload'], ['cons', 'Fuel / consumable']];
const GCOL = { struct: '#8a93a0', prop: '#7fb2ff', energy: '#5fd38d', sys: '#c084fc', pay: '#fbb315', cons: '#ff8a5b' };
const MPRESETS = {
  quad: { name: 'Quadcopter', kind: 'air', mle: 0, mac: 0, fwd: -15, aft: 15, xf: 0, xr: 0, rows: [['Frame', 'struct', 0.32, 0], ['Motors ×4', 'prop', 0.24, 0], ['ESC + PDB', 'prop', 0.06, 0], ['Props ×4', 'prop', 0.04, 0], ['Battery 6S 5000', 'energy', 0.72, -10], ['Flight controller', 'sys', 0.02, 5], ['GPS mast', 'sys', 0.03, -60], ['Camera + gimbal', 'pay', 0.25, 70]] },
  fw: { name: 'Fixed-wing UAV', kind: 'air', mle: 300, mac: 260, fwd: 20, aft: 32, rows: [['Fuselage', 'struct', 0.9, 450], ['Wing', 'struct', 1.1, 380], ['Tail', 'struct', 0.25, 1150], ['Motor + prop', 'prop', 0.35, 60], ['ESC', 'prop', 0.08, 150], ['Battery', 'energy', 1.4, 260], ['Autopilot + GPS', 'sys', 0.15, 330], ['Servos + wiring', 'sys', 0.25, 600], ['Camera', 'pay', 0.4, 330]] },
  ga: { name: 'Two-seat light aircraft (generic)', kind: 'air', mle: 2000, mac: 1450, fwd: 18, aft: 32, rows: [['Empty aircraft', 'struct', 480, 2380], ['Pilot', 'pay', 86, 2300], ['Passenger', 'pay', 86, 2300], ['Baggage', 'pay', 15, 3300], ['Fuel 100 L', 'cons', 72, 2400, true]] },
  car: { name: 'Small car', kind: 'ground', xf: 0, xr: 2500, rows: [['Body in white + trim', 'struct', 520, 1300], ['Engine + gearbox', 'prop', 190, 150], ['Suspension + wheels', 'struct', 180, 1250], ['Fuel 40 L', 'cons', 30, 2300, true], ['Battery 12 V', 'energy', 15, 100], ['Driver', 'pay', 75, 1400], ['Luggage', 'pay', 30, 3100]] },
  ugv: { name: 'UGV 4×4 (electric)', kind: 'ground', xf: 0, xr: 700, rows: [['Chassis', 'struct', 18, 350], ['Drive motors ×4', 'prop', 8, 350], ['Battery 48 V 40 Ah', 'energy', 12, 300], ['Computer + radios', 'sys', 2.5, 500], ['Lidar mast', 'pay', 3, 150], ['Payload', 'pay', 10, 450]] }
};
const mRows = p => MPRESETS[p].rows.map(([n, g, m, x, c]) => ({ n, g, m, x, c: !!c }));
function massCalc(rows, withCons = true) {
  const rs = rows.filter(r => withCons || !r.c), M = rs.reduce((a, r) => a + (+r.m || 0), 0), Mx = rs.reduce((a, r) => a + (+r.m || 0) * (+r.x || 0), 0);
  return { M, x: M ? Mx / M : 0 };
}
function massSvg(st, full, dry) {
  const rows = st.rows.filter(r => +r.m > 0).slice().sort((a, b) => (+a.x || 0) - (+b.x || 0)), air = st.kind === 'air' && st.mac > 0, gnd = st.kind === 'ground';
  const xs = rows.map(r => +r.x || 0).concat(full.x, air ? [st.mle, st.mle + st.mac] : gnd ? [st.xf, st.xr] : []);
  let lo = Math.min(...xs), hi = Math.max(...xs); const pad = (hi - lo) * 0.06 || 50; lo -= pad; hi += pad;
  const W = 600, L = 170, R = 586, RH = 26, top = 34, n = rows.length, yb = top + n * RH, H = yb + (gnd ? 44 : 30), X = x => L + (x - lo) / (hi - lo) * (R - L);
  const mmax = Math.max(...rows.map(r => +r.m), 1e-9), step = U.niceStep((hi - lo) / 5);
  const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'aero-fig', role: 'img', 'aria-label': 'Component positions and centre of gravity' });
  if (air) {
    const fx = X(st.mle + st.mac * st.fwd / 100), ax = X(st.mle + st.mac * st.aft / 100);
    s.append(sv('rect', { x: X(st.mle), y: top - 6, width: Math.max(2, X(st.mle + st.mac) - X(st.mle)), height: n * RH + 6, rx: 6, fill: 'rgba(127,178,255,.07)', stroke: 'rgba(127,178,255,.35)', 'stroke-dasharray': '4 3' }),
      sv('rect', { x: Math.min(fx, ax), y: top - 6, width: Math.max(2, Math.abs(ax - fx)), height: n * RH + 6, fill: 'rgba(95,211,141,.16)' }));
  }
  for (const v of stepRange(Math.ceil(lo / step) * step, hi, step)) s.append(sv('line', { x1: X(v), x2: X(v), y1: top - 6, y2: yb, stroke: '#23272e' }), sv('text', { x: X(v), y: H - 8, 'text-anchor': 'middle', fill: DIM, 'font-size': 11, text: fmt(v, 0) }));
  if (gnd) for (const [x, t] of [[st.xf, 'front axle'], [st.xr, 'rear axle']]) s.append(sv('line', { x1: X(x), x2: X(x), y1: top - 6, y2: yb + 4, stroke: '#8a93a0', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }), sv('text', { x: X(x), y: yb + 18, 'text-anchor': 'middle', fill: DIM, 'font-size': 11, text: t }));
  rows.forEach((r, i) => {
    const y = top + i * RH + RH / 2, rr = 4 + 7 * Math.sqrt(+r.m / mmax), nm = r.n.length > 18 ? r.n.slice(0, 17) + '…' : r.n;
    s.append(sv('text', { x: L - 12, y: y + 4, 'text-anchor': 'end', fill: INK, 'font-size': 12, text: nm }, sv('tspan', { fill: DIM, text: `  ${fmt(+r.m, +r.m < 10 ? 2 : 0)} kg` })),
      sv('line', { x1: L, x2: R, y1: y, y2: y, stroke: '#2a2e35', 'stroke-width': 1 }),
      sv('circle', { cx: X(+r.x || 0), cy: y, r: rr, fill: GCOL[r.g] || '#8a93a0', stroke: 'var(--surface-1)', 'stroke-width': 2, class: 'sy-dot', style: `--d:${i * 40}ms` }, sv('title', { text: `${r.n}: ${r.m} kg at ${r.x} mm` })));
  });
  if (dry && Math.abs(dry.x - full.x) > (hi - lo) * 0.004) s.append(sv('line', { x1: X(dry.x), x2: X(dry.x), y1: top - 8, y2: yb, stroke: '#ff8a5b', 'stroke-width': 2, 'stroke-dasharray': '5 4' }));
  const cgT = `CG ${fmt(full.x, 0)} mm` + (air ? ` · ${fmt((full.x - st.mle) / st.mac * 100, 1)}% MAC` : '');
  const tx = Math.min(R - 4, Math.max(L + 4, X(full.x))), anc = X(full.x) > R - 90 ? 'end' : X(full.x) < L + 90 ? 'start' : 'middle';
  s.append(sv('line', { x1: X(full.x), x2: X(full.x), y1: top - 10, y2: yb, stroke: '#fbb315', 'stroke-width': 2.5 }), sv('path', { d: `M${X(full.x)} ${top - 8} l-6 -9 h12 z`, fill: '#fbb315' }),
    sv('text', { x: tx, y: 12, 'text-anchor': anc, fill: '#fbb315', 'font-size': 12, 'font-weight': 600, text: cgT }));
  return s;
}
function groupBar(rows) {
  const g = GROUPS.map(([k, n]) => ({ k, n, v: rows.filter(r => r.g === k).reduce((a, r) => a + (+r.m || 0), 0) })).filter(x => x.v > 0), tot = g.reduce((a, b) => a + b.v, 0) || 1;
  const s = sv('svg', { viewBox: '0 0 600 22', class: 'aero-fig', role: 'img', 'aria-label': 'Mass by group' }); let x = 0;
  g.forEach((it, i) => { const w = 600 * it.v / tot; s.append(sv('rect', { x: x + (i ? 1 : 0), y: 2, width: Math.max(1, w - (i ? 2 : 0)), height: 18, rx: 4, fill: GCOL[it.k], class: 'sy-bar', style: `--d:${i * 60}ms` }, sv('title', { text: `${it.n}: ${fmt(it.v, 2)} kg` }))); x += w; });
  return el('div', { class: 'sy-gbar' }, s, el('div', { class: 'legend th-legend' }, g.map(it => el('span', {}, el('i', { class: 'swatch dot', style: `background:${GCOL[it.k]}` }), `${it.n} ${fmt(it.v, it.v < 10 ? 2 : 1)} kg · ${fmt(it.v / tot * 100, 0)}%`))));
}
function massCard() {
  const st = state('sys.mass', { xf: 0, xr: 1000, wingLE: 0, ...JSON.parse(JSON.stringify(MPRESETS.fw)), rows: null });
  if (!Array.isArray(st.rows)) st.rows = mRows('fw');
  const I = { kind: sel(st.kind, [['air', 'Aircraft / drone'], ['ground', 'Ground vehicle']]), mle: num(st.mle), mac: num(st.mac, { min: 0 }), fwd: num(st.fwd), aft: num(st.aft), xf: num(st.xf), xr: num(st.xr), wingLE: num(st.wingLE), name: el('input', { type: 'text', value: st.name || '' }) };
  const out = el('div'), fig = el('div', { class: 'chart-wrap aero-wrap' }), groups = el('div'), lim = el('div'), ch = chartBox(), designs = el('div', { class: 'sy-designs' }), mleg = el('div', { class: 'legend th-legend' });
  const save = () => { store.set('sys.mass', st); render(); };
  const ed = rowsEditor(st.rows, [{ k: 'n', label: 'Item', type: 'text' }, { k: 'g', label: 'Group', type: 'sel', opts: GROUPS, w: '120px' }, { k: 'm', label: 'Mass kg', type: 'num', w: '80px' }, { k: 'x', label: 'Arm mm', type: 'num', w: '80px' }, { k: 'c', label: 'Burns off', type: 'check', w: '70px' }], save, { n: 'Item', g: 'sys', m: 0.1, x: 0, c: false });
  const pre = sel('', [['', 'Load a preset…'], ...Object.entries(MPRESETS).map(([k, p]) => [k, p.name])]);
  pre.addEventListener('change', () => { const p = MPRESETS[pre.value]; if (!p) return; Object.assign(st, { kind: p.kind, mle: p.mle ?? st.mle, mac: p.mac ?? st.mac, fwd: p.fwd ?? st.fwd, aft: p.aft ?? st.aft, xf: p.xf ?? st.xf, xr: p.xr ?? st.xr, name: p.name }); st.rows.splice(0, st.rows.length, ...mRows(pre.value)); syncInputs(); ed.rebuild(); pre.value = ''; save(); });
  function syncInputs() { for (const k of ['kind', 'mle', 'mac', 'fwd', 'aft', 'xf', 'xr', 'wingLE', 'name']) I[k].value = st[k] ?? ''; }
  const fromWing = btn('Take MAC from my wing', () => {
    const W = window.CMS.wing; if (!W) return; const r = W.calc();
    st.mac = Math.round(r.mac * 1000); st.mle = Math.round(r.xmac * 1000 + (+st.wingLE || 0)); syncInputs(); save();
  });
  function designsUi() {
    const all = store.get('sys.designs', {}), names = Object.keys(all).sort();
    const pick = sel('', [['', names.length ? 'Saved designs…' : 'No saved designs'], ...names.map(n => [n, n])]);
    designs.replaceChildren(el('div', { class: 'sy-dbar' }, field('Design name', I.name), btn('Save design', () => { const n = (st.name || '').trim() || 'Untitled'; const a = store.get('sys.designs', {}); a[n] = JSON.parse(JSON.stringify(st)); store.set('sys.designs', a); designsUi(); }),
      pick, btn('Load', () => { const d = JSON.parse(JSON.stringify(store.get('sys.designs', {})[pick.value] || null)); if (!d) return; const rows = st.rows; Object.assign(st, d, { rows }); rows.splice(0, rows.length, ...(d.rows || [])); syncInputs(); ed.rebuild(); save(); }),
      btn('Delete', () => { if (!pick.value) return; const a = store.get('sys.designs', {}); delete a[pick.value]; store.set('sys.designs', a); designsUi(); }),
      btn('Print weight report', printReport)));
  }
  function printReport() {
    const full = massCalc(st.rows), dry = massCalc(st.rows, false);
    const rows = st.rows.map(r => [r.n, GROUPS.find(g => g[0] === r.g)?.[1] || '', fmt(+r.m, 3), fmt(+r.x, 0), fmt(+r.m * +r.x, 0), r.c ? 'yes' : '']);
    const t = el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Item', 'Group', 'Mass (kg)', 'Arm (mm)', 'Moment (kg·mm)', 'Burns off'].map(h => el('th', { text: h })))),
      el('tbody', {}, rows.map(r => el('tr', {}, r.map((c, i) => el(i ? 'td' : 'th', { text: c })))), el('tr', {}, el('th', { text: 'Total' }), el('td'), el('td', { text: fmt(full.M, 3) }), el('td', { text: fmt(full.x, 1) }), el('td', { text: fmt(full.M * full.x, 0) }), el('td'))));
    const sum = el('div', {}, out.cloneNode(true), fig.cloneNode(true), groups.cloneNode(true));
    const pn = window.CMS.book?.print;
    const nodes = [el('h2', { text: st.name || 'Weight report' }), t, el('p', { text: `Empty of consumables: ${fmt(dry.M, 3)} kg at ${fmt(dry.x, 1)} mm.` }), sum];
    if (pn) pn(`Weight report — ${st.name || 'design'}`, nodes);
  }
  function render() {
    const full = massCalc(st.rows), dry = massCalc(st.rows, false), air = st.kind === 'air';
    lim.replaceChildren(air ? controls(field('MAC leading edge (mm from datum)', I.mle), field('MAC length (mm)', I.mac, '0 for a multirotor'), field('Forward limit (% MAC)', I.fwd), field('Aft limit (% MAC)', I.aft), field('Wing root LE (mm from datum)', I.wingLE, 'used by the MAC button'), fromWing)
      : controls(field('Front axle (mm from datum)', I.xf), field('Rear axle (mm from datum)', I.xr)));
    const pct = x => (x - st.mle) / (st.mac || 1) * 100;
    let extra = [], v = null;
    if (air && st.mac > 0) {
      const p1 = pct(full.x), p2 = pct(dry.x);
      extra = [tile('CG, full', fmt(p1, 1), '% MAC', `${fmt(full.x, 0)} mm from datum`), tile('CG, no consumables', fmt(p2, 1), '% MAC', `${fmt(dry.x, 0)} mm`)];
      const bad = [p1, p2].some(p => p < st.fwd || p > st.aft);
      v = bad ? verdict(`CG is outside ${st.fwd}–${st.aft}% MAC: move the battery, payload or ballast.`, 'bad') : verdict(`CG inside the ${st.fwd}–${st.aft}% MAC range, full and empty.`);
    } else if (air) {
      extra = [tile('CG offset', fmt(full.x, 0), 'mm', 'from the frame centre; aim for 0 ± 10 mm on a multirotor')];
      v = Math.abs(full.x) > 15 ? verdict('CG is well off the frame centre: motors will work unevenly.', 'warn') : null;
    } else {
      const wb = st.xr - st.xf, fr = wb ? (st.xr - full.x) / wb : 0.5;
      extra = [tile('Front axle', ...mass(full.M * fr), `${fmt(fr * 100, 1)}% · ${lb(full.M * fr)}`), tile('Rear axle', ...mass(full.M * (1 - fr)), `${fmt((1 - fr) * 100, 1)}% · ${lb(full.M * (1 - fr))}`), tile('Per wheel (4)', fmt(full.M * fr / 2 * G0, 0), 'N front', `${fmt(full.M * (1 - fr) / 2 * G0, 0)} N rear`)];
      v = fr < 0 || fr > 1 ? verdict('CG is outside the wheelbase: the vehicle will tip.', 'bad') : null;
    }
    out.replaceChildren(tiles(tile('Total mass', ...mass(full.M), lb(full.M)), tile('Without consumables', ...mass(dry.M), lb(dry.M)), ...extra), v);
    const first = !fig.firstChild; fig.replaceChildren(massSvg(st, full, dry)); if (first) fig.classList.add('animate');
    groups.replaceChildren(el('h3', { class: 'sy-sub', text: 'Mass by group' }), groupBar(st.rows));
    if (air && st.mac > 0) {
      const xs = [full, dry].map(m => pct(m.x)), lo = Math.min(st.fwd, ...xs) - 5, hi = Math.max(st.aft, ...xs) + 5;
      lineChart(ch.svg, [{ label: 'Burn-off line', pts: [[pct(full.x), full.M], [pct(dry.x), dry.M]].sort((a, b) => a[0] - b[0]), marks: true }], { xlab: 'CG (% MAC)', ylab: 'Mass (kg)', unit: 'kg', xlo: lo, xhi: hi, ylo: 0, marks: [{ x: st.fwd, label: 'fwd limit' }, { x: st.aft, label: 'aft limit' }], H: 200 });
      ch.node.hidden = !st.rows.some(r => r.c && +r.m > 0);
    } else ch.node.hidden = true;
    mleg.replaceChildren(...(air && st.mac > 0 ? [el('span', {}, el('i', { class: 'swatch', style: 'border-color:#7fb2ff;border-top-style:dashed' }), 'MAC'), el('span', {}, el('i', { class: 'swatch', style: 'border-color:#5fd38d;border-top-width:6px' }), `CG limits ${st.fwd}–${st.aft}% MAC`)] : []),
      el('span', {}, el('i', { class: 'swatch', style: 'border-color:#fbb315' }), 'CG'), st.rows.some(r => r.c && +r.m > 0) ? el('span', {}, el('i', { class: 'swatch', style: 'border-color:#ff8a5b;border-top-style:dashed' }), 'CG without consumables') : null, el('span', { text: 'Rows sorted nose to tail; dot size = mass; scale in mm from datum' }));
  }
  bind('sys.mass', st, I, render); designsUi(); render();
  return card('Mass and balance', 'weight build-up and centre of gravity', designs, controls(field('Preset', pre), field('Vehicle', I.kind)), lim, ed.node, out, fig, mleg, groups, ch.node,
    note('Arms are measured from any datum you choose, positive aft. Tick "Burns off" for fuel and other consumables to see the CG shift.'));
}

const MTOWF = { quad: ['Multirotor', 0.55], fwe: ['Fixed-wing UAV, electric', 0.5], fwf: ['Fixed-wing UAV, fuel', 0.55], ga: ['Light aircraft', 0.62], glider: ['Motor glider', 0.65], ugv: ['UGV', 0.6] };
function mtowCard() {
  const st = state('sys.mtow', { type: 'fwe', pay: 1.5, energy: 2, fe: '' });
  const I = { type: sel(st.type, Object.entries(MTOWF).map(([k, v]) => [k, v[0]])), pay: num(st.pay, { min: 0 }), energy: num(st.energy, { min: 0 }), fe: num(st.fe, { placeholder: 'typical' }) };
  const out = el('div');
  function render() {
    const fe = +st.fe > 0 ? +st.fe : MTOWF[st.type][1], W0 = (st.pay + st.energy) / (1 - fe);
    out.replaceChildren(fe >= 1 ? verdict('Empty-mass fraction must be below 1.', 'bad') : tiles(tile('Gross mass estimate', ...mass(W0), lb(W0)), tile('Empty (structure, propulsion, systems)', ...mass(W0 * fe), `${lb(W0 * fe)} · ${fmt(fe * 100, 0)}%`),
      tile('Payload fraction', fmt(st.pay / W0 * 100, 1), '%'), tile('Energy fraction', fmt(st.energy / W0 * 100, 1), '%', 'battery or fuel')));
  }
  bind('sys.mtow', st, I, render); render();
  return card('Gross mass first guess', 'from the empty-mass fraction', controls(field('Vehicle type', I.type), field('Payload (kg)', I.pay), field('Battery or fuel (kg)', I.energy), field('Empty-mass fraction', I.fe, 'blank = typical')), out,
    note('W₀ = (payload + energy) ÷ (1 − We/W₀). Refine with the component list once parts are chosen.'));
}

// ===================== Mission & range =====================
const CRR = [[0.007, 'Low-rolling car tyre on asphalt'], [0.010, 'Car tyre on asphalt'], [0.015, 'Car tyre on concrete, worn'], [0.02, 'Gravel road'], [0.03, 'Hard-packed dirt'], [0.06, 'Grass'], [0.1, 'Soft ground / UGV wheels'], [0.2, 'Sand']];
const CDA = [[0.5, 'Efficient saloon (Cd 0.25)'], [0.65, 'Hatchback (Cd 0.30)'], [0.9, 'SUV (Cd 0.35)'], [1.2, 'Van'], [0.35, 'Small UGV'], [0.15, 'Robot rover'], [0.4, 'Cyclist upright']];
function roadCard() {
  const st = state('sys.road', { m: 1400, crr: 0.010, cda: 0.65, grade: 0, v: 100, eta: 90, src: 'ev', bsfc: 0.25, fuel: 'petrol', wh: 60000, aux: 300, tank: 45 });
  const I = { m: num(st.m, { min: 1 }), crr: sel(st.crr, CRR.map(([v, t]) => [v, `${v} · ${t}`])), cda: sel(st.cda, CDA.map(([v, t]) => [v, `${v} m² · ${t}`])), grade: num(st.grade), v: num(st.v, { min: 0 }), eta: num(st.eta, { min: 10, max: 100 }),
    src: sel(st.src, [['ev', 'Battery electric'], ['ice', 'Combustion engine']]), bsfc: num(st.bsfc, { min: 0.1 }), fuel: fuelSel(st.fuel, true), wh: num(st.wh, { min: 0 }), aux: num(st.aux, { min: 0 }), tank: num(st.tank, { min: 0 }) };
  const out = el('div'), ch = chartBox(), leg = el('div'), srcF = el('div');
  function render() {
    const V = st.v / 3.6, th = Math.atan(st.grade / 100), Fr = st.m * G0 * st.crr * Math.cos(th), Fa = 0.5 * RHO * st.cda * V * V, Fg = st.m * G0 * Math.sin(th), F = Fr + Fa + Fg, Pw = F * V;
    const Pb = Pw >= 0 ? Pw / (st.eta / 100) : Pw * (st.eta / 100) * 0.6, Ptot = Pb + +st.aux;
    srcF.replaceChildren(st.src === 'ev' ? controls(field('Battery usable (Wh)', I.wh, '60 kWh = 60000')) : controls(field('Engine BSFC (kg/kWh)', I.bsfc, 'petrol 0.25–0.35 at part load'), field('Fuel', I.fuel), field('Tank (L)', I.tank)));
    const t = [tile('Rolling resistance', fmt(Fr, 0), 'N', `${fmt(Fr / 4.44822, 0)} lbf`), tile('Aerodynamic drag', fmt(Fa, 0), 'N', `${fmt(Fa / 4.44822, 0)} lbf`), st.grade ? tile('Grade force', fmt(Fg, 0), 'N') : null,
      tile('Power at the wheels', pwr(Pw), '', hp(Pw)), tile(st.src === 'ev' ? 'Battery power' : 'Engine power', pwr(Ptot), '', `incl. ${pwr(+st.aux)} accessories`)];
    if (V > 0) {
      if (st.src === 'ev') { const whkm = Ptot / st.v; t.push(tile('Consumption', fmt(whkm, 0), 'Wh/km', `${fmt(whkm * 1.609, 0)} Wh/mi · ${fmt(whkm / 10, 1)} kWh/100 km`), tile('Range', fmt(st.wh / whkm, 0), 'km', mi(st.wh / whkm))); }
      else { const f = FUELS[st.fuel], Lh = Math.max(Ptot, 0) / 1000 * st.bsfc / f.rho, l100 = Lh / st.v * 100; t.push(tile('Fuel use', fmt(l100, 1), 'L/100 km', `${fmt(235.215 / l100, 1)} mpg US · ${fmt(282.481 / l100, 1)} mpg UK`), tile('Range on tank', fmt(st.tank / l100 * 100, 0), 'km', mi(st.tank / l100 * 100)), tile('CO₂', fmt(l100 * f.rho * f.co2 * 10, 0), 'g/km')); }
    }
    out.replaceChildren(tiles(...t), Pb < 0 ? verdict('Downhill: the vehicle is regenerating or braking at this speed.', null) : null);
    const vmax = Math.max(st.v * 1.5, 40), pts = f => Array.from({ length: 31 }, (_, i) => { const v = vmax * i / 30 / 3.6; return [v * 3.6, f(v) / 1000]; });
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Rolling', pts: pts(v => Fr * v), color: '#8a93a0' }, { label: 'Aerodynamic', pts: pts(v => 0.5 * RHO * st.cda * v ** 3), color: '#7fb2ff' }, { label: 'Total at the wheels', pts: pts(v => (Fr + Fg + 0.5 * RHO * st.cda * v * v) * v), color: '#fbb315', fill: true }],
      { xlab: 'Speed (km/h)', ylab: 'Power (kW)', unit: 'kW', ylo: 0, marks: [{ x: st.v, label: `${st.v} km/h` }] }));
  }
  bind('sys.road', st, I, render); render();
  return card('Road load and range', 'cars and UGVs', controls(field('Mass (kg)', I.m), field('Rolling resistance Crr', I.crr), field('Drag area CdA', I.cda), field('Grade (%)', I.grade), field('Speed (km/h)', I.v), field('Drivetrain efficiency (%)', I.eta), field('Accessories (W)', I.aux), field('Energy source', I.src)), srcF,
    out, ch.node, leg, note('Steady speed on a straight road at sea level; stop-start driving adds 20–40%.'));
}

const SEGS = [['takeoff', 'Take-off'], ['climb', 'Climb'], ['cruise', 'Cruise'], ['loiter', 'Loiter'], ['hover', 'Hover'], ['descent', 'Descent'], ['drive', 'Drive'], ['idle', 'Idle (hotel only)'], ['power', 'Fixed power']];
const MISSIONS = {
  quad: { name: 'Multirotor survey', veh: 'multi', m: 3.2, src: 'batt', wh: 222, bm: 1.35, use: 80, rotors: 4, D: 0.33, fm: 0.6, eta: 80, cda: 0.03, reserve: 20,
    segs: [['takeoff', 0.5, '', '', 30, ''], ['hover', 2, '', '', '', ''], ['cruise', '', 2, 36, '', ''], ['loiter', 5, '', 15, '', ''], ['cruise', '', 2, 36, '', ''], ['descent', 1, '', '', -30, '']] },
  fw: { name: 'Fixed-wing mapping', veh: 'fixed', m: 5.5, src: 'batt', wh: 444, bm: 2.6, use: 80, ld: 12, eta: 60, reserve: 20,
    segs: [['takeoff', 0.5, '', 50, '', ''], ['climb', 3, '', 60, 120, ''], ['cruise', '', 40, 65, '', ''], ['loiter', 20, '', 55, '', ''], ['cruise', '', 40, 65, '', ''], ['descent', 4, '', 55, -120, '']] },
  fwf: { name: 'Fuel UAV long endurance', veh: 'fixed', m: 25, src: 'fuel', fuelkg: 6, bsfc: 0.55, ld: 16, eta: 75, reserve: 10,
    segs: [['takeoff', 1, '', 80, '', ''], ['climb', 8, '', 90, 1000, ''], ['cruise', '', 150, 110, '', ''], ['loiter', 240, '', 95, '', ''], ['cruise', '', 150, 110, '', ''], ['descent', 10, '', 100, -1000, '']] },
  ugv: { name: 'UGV patrol', veh: 'ground', m: 55, src: 'batt', wh: 1920, bm: 12, use: 80, crr: 0.06, cda: 0.35, eta: 75, reserve: 20,
    segs: [['drive', '', 3, 6, '', ''], ['idle', 30, '', '', '', ''], ['drive', '', 2, 4, 15, ''], ['power', 10, '', '', '', 400], ['drive', '', 5, 6, -15, '']] }
};
const SEGC = { takeoff: '#ff6b6b', climb: '#fbb315', cruise: '#7fb2ff', loiter: '#5fd38d', hover: '#c084fc', descent: '#8a93a0', drive: '#7fb2ff', idle: '#555b64', power: '#ff8a5b' };
const segRows = k => MISSIONS[k].segs.map(([t, min, km, v, dh, w]) => ({ t, min, km, v, dh, w }));
function missionCard() {
  const def = { ...MISSIONS.fw, hotel: 15, rotors: 4, D: 0.25, fm: 0.6, cda: 0.03, crr: 0.06, ld: 12, fuelkg: 2, bsfc: 0.55, segs: null };
  const st = state('sys.mission', def);
  if (!Array.isArray(st.segs)) st.segs = segRows('fw');
  const I = {};
  for (const k of ['m', 'wh', 'bm', 'use', 'reserve', 'hotel', 'rotors', 'D', 'fm', 'eta', 'cda', 'crr', 'ld', 'fuelkg', 'bsfc']) I[k] = num(st[k], { min: 0 });
  I.veh = sel(st.veh, [['fixed', 'Fixed-wing'], ['multi', 'Multirotor'], ['ground', 'Ground vehicle']]); I.src = sel(st.src, [['batt', 'Battery'], ['fuel', 'Fuel engine']]);
  const out = el('div'), tbl = el('div'), fig = el('div', { class: 'chart-wrap' }), pf = el('div'), ef = el('div');
  const save = () => { store.set('sys.mission', st); render(); };
  const ed = rowsEditor(st.segs, [{ k: 't', label: 'Segment', type: 'sel', opts: SEGS, w: '130px' }, { k: 'min', label: 'Time min', type: 'num', w: '72px' }, { k: 'km', label: 'Dist. km', type: 'num', w: '72px' }, { k: 'v', label: 'Speed km/h', type: 'num', w: '78px' }, { k: 'dh', label: 'Δh m', type: 'num', w: '66px' }, { k: 'w', label: 'Power W', type: 'num', w: '72px' }], save, { t: 'cruise', min: 10, km: '', v: 50, dh: '', w: '' });
  const pre = sel('', [['', 'Load a preset…'], ...Object.entries(MISSIONS).map(([k, p]) => [k, p.name])]);
  pre.addEventListener('change', () => { const p = MISSIONS[pre.value]; if (!p) return; const { segs, name, ...rest } = p; Object.assign(st, rest); st.segs.splice(0, st.segs.length, ...segRows(pre.value)); for (const k in I) I[k].value = st[k] ?? ''; ed.rebuild(); pre.value = ''; save(); });
  const useBudget = btn('Use Power budget hotel load', () => { const b = store.get('sys.budget', null); if (!b) return; st.hotel = Math.round(budgetCalc(b).hotel * 10) / 10; I.hotel.value = st.hotel; save(); });
  const usePack = btn('Use Batteries pack', () => { const p = store.get('sys.pack', null); if (!p) return; const r = packCalc(Object.assign({ chem: 'lipo', s: 6, p: 1, mah: 5000, use: 80 }, p)); st.wh = Math.round(r.Wh); st.bm = Math.round(r.m * 1000) / 1000; st.use = +p.use || 80; for (const k of ['wh', 'bm', 'use']) I[k].value = st[k]; save(); });
  function propPower(V, m) {
    const W = m * G0, eta = Math.max(0.05, st.eta / 100);
    if (st.veh === 'fixed') return W * V / Math.max(1, st.ld) / eta;
    if (st.veh === 'multi') {
      const A = Math.max(1, st.rotors) * Math.PI * st.D * st.D / 4, vh = Math.sqrt(W / (2 * RHO * A));
      let vi = vh; for (let i = 0; i < 40; i++) vi = vh * vh / Math.sqrt(V * V + vi * vi);
      return (W * vi / Math.max(0.2, st.fm) + 0.5 * RHO * st.cda * V ** 3) / eta;
    }
    return (W * st.crr + 0.5 * RHO * st.cda * V * V) * V / eta;
  }
  function simulate(m0, wh) {
    let m = m0, E = 0, fuel = 0, T = 0, D = 0; const rows = [];
    for (const s of st.segs) {
      const V = (+s.v || 0) / 3.6, dh = +s.dh || 0;
      let t = (+s.min || 0) * 60; if (+s.km > 0 && V > 0) t = s.km * 1000 / V; if (!t) { rows.push(null); continue; }
      const eta = Math.max(0.05, st.eta / 100);
      let P;
      const base = propPower(st.veh === 'multi' || V > 0 ? V : 0, m);
      switch (s.t) {
        case 'takeoff': P = +s.w > 0 ? +s.w : st.veh === 'fixed' ? 2 * propPower(V || 15, m) : st.veh === 'multi' ? 1.3 * propPower(0, m) + m * G0 * dh / t / eta : 2 * base; break;
        case 'hover': P = st.veh === 'multi' ? propPower(0, m) : base; break;
        case 'climb': case 'descent': case 'cruise': case 'loiter': case 'drive': P = base + m * G0 * dh / t / eta; break;
        case 'idle': P = 0; break;
        default: P = +s.w || 0;
      }
      if (s.t === 'descent' || dh < 0) P = Math.max(P, 0.15 * base);
      if (+s.w > 0 && s.t !== 'takeoff') P = +s.w;
      P = Math.max(0, P) + (+st.hotel || 0);
      const e = P * t / 3600; E += e; T += t; D += V * t;
      let f = 0; if (st.src === 'fuel') { f = P / 1000 * t / 3600 * st.bsfc / (s.t === 'idle' ? 0.5 : 1); fuel += f; m -= f; }
      rows.push({ s, t, d: V * t, P, e, f, left: st.src === 'fuel' ? 1 - fuel / (st.fuelkg || 1) : 1 - E / (wh * st.use / 100 || 1) });
    }
    return { E, fuel, T, D, rows };
  }
  function render() {
    pf.replaceChildren(controls(field('Vehicle', I.veh), field('Take-off mass (kg)', I.m), ...(st.veh === 'fixed' ? [field('Cruise L/D', I.ld, 'UAV 8–15, glider 25+'), field('Motor × prop efficiency (%)', I.eta, 'electric 55–70; prop only for fuel')]
      : st.veh === 'multi' ? [field('Rotors', I.rotors), field('Rotor diameter (m)', I.D), field('Figure of merit', I.fm, '0.5–0.7'), field('Motor + ESC efficiency (%)', I.eta), field('Body drag area CdA (m²)', I.cda)]
        : [field('Rolling resistance Crr', I.crr), field('Drag area CdA (m²)', I.cda), field('Drivetrain efficiency (%)', I.eta)]), field('Hotel load (W)', I.hotel, 'avionics, payload'), useBudget));
    ef.replaceChildren(controls(field('Energy source', I.src), ...(st.src === 'batt' ? [field('Battery energy (Wh)', I.wh), field('Battery mass (kg)', I.bm), field('Usable (%)', I.use), usePack] : [field('Fuel mass (kg)', I.fuelkg), field('BSFC (kg/kWh)', I.bsfc, 'shaft; small 2-stroke 0.5–0.6')]), field('Reserve (%)', I.reserve)));
    const R = simulate(+st.m, +st.wh);
    const cap = st.src === 'batt' ? st.wh * st.use / 100 : +st.fuelkg, used = st.src === 'batt' ? R.E : R.fuel, left = cap ? 1 - used / cap : 0;
    const t = [tile('Mission time', dur(R.T / 3600)), tile('Distance', fmt(R.D / 1000, 1), 'km', mi(R.D / 1000)), st.src === 'batt' ? tile('Energy used', wh(R.E), '', `${fmt(used / (st.wh || 1) * 100, 0)}% of the pack`) : tile('Fuel used', ...mass(R.fuel), `${lb(R.fuel)} · ${fmt(R.fuel / 0.745, 2)} L petrol`),
      tile('Remaining', fmt(left * 100, 0), '%', `of usable; reserve target ${st.reserve}%`)];
    let v = left < 0 ? verdict('Not enough energy: the mission runs out before the end.', 'bad') : left < st.reserve / 100 ? verdict(`Below the ${st.reserve}% reserve.`, 'warn') : verdict('Mission fits with the reserve.');
    if (st.src === 'batt' && st.bm > 0 && st.wh > 0) {
      const sE = st.wh / st.bm, need = (m) => simulate(m, 1).E / (st.use / 100) / (1 - st.reserve / 100);
      let m = +st.m, Wn = st.wh, ok = true;
      for (let i = 0; i < 60; i++) { Wn = need(m); const mn = st.m - st.bm + Wn / sE; if (mn > st.m * 6) { ok = false; break; } if (Math.abs(mn - m) < 1e-4) { m = mn; break; } m = mn; }
      t.push(ok ? tile('Battery for this mission', wh(Wn), '', `${fmt(Wn / sE, 2)} kg at ${fmt(sE, 0)} Wh/kg → take-off ${fmt(m, 2)} kg`) : tile('Battery for this mission', '—', '', 'does not converge: the extra battery weighs more than it gives'));
    }
    out.replaceChildren(tiles(...t), v);
    const rr = R.rows.map((r, i) => r && [SEGS.find(s => s[0] === r.s.t)?.[1] || r.s.t, dur(r.t / 3600), fmt(r.d / 1000, 2), pwr(r.P), st.src === 'batt' ? wh(r.e) : `${fmt(r.f * 1000, 0)} g`, `${fmt(r.left * 100, 0)}%`]).filter(Boolean);
    tbl.replaceChildren(table(['Segment', 'Time', 'km', 'Power', st.src === 'batt' ? 'Energy' : 'Fuel', 'Left'], rr));
    fig.replaceChildren(barsSvg(R.rows.filter(Boolean).map((r, i) => ({ k: `${i + 1}. ${SEGS.find(s => s[0] === r.s.t)?.[1]}`, v: st.src === 'batt' ? r.e : r.f * 1000, c: SEGC[r.s.t] })), st.src === 'batt' ? 'Wh' : 'g', v => fmt(v, v < 10 ? 1 : 0)));
  }
  bind('sys.mission', st, I, render); render();
  return card('Mission planner', 'segment-by-segment energy', controls(field('Preset', pre)), pf, ef, ed.node, out, tbl, fig,
    note('Fixed-wing uses constant L/D; multirotor uses momentum theory with body drag; ground uses road load. Climb adds m·g·Δh/t. Fuel burn lowers the mass segment by segment.'));
}

const crrTableCard = () => card('Rolling resistance and drag area', 'typical values', table(['Surface / vehicle', 'Value'], [...CRR.map(([v, t]) => [t, `Crr ${v}`]), ...CDA.map(([v, t]) => [t, `CdA ${v} m²`])]));

// ===================== assemble =====================
// =====================================================================
// Motors & ESC: motor/prop matching, ESC and wire sizing, battery heating in flight
// =====================================================================
// presets: Kv rpm/V, Rm Ω, Io A, Imax A, mass g, cells, prop D × P in, blades (typical catalogue values)
const MOTORS = {
  fpv5: ['5" FPV quad · 2207 1750 Kv, 6S, 5.1×4.3 tri-blade', { kv: 1750, rm: 0.045, io: 1.5, imax: 45, mg: 32, s: 6, d: 5.1, pitch: 4.3, bl: 3, auw: 650, n: 4, mah: 1300, rb: 20 }],
  lr7: ['7" long-range quad · 2806.5 1300 Kv, 6S, 7×4', { kv: 1300, rm: 0.06, io: 1.0, imax: 35, mg: 48, s: 6, d: 7, pitch: 4, bl: 2, auw: 900, n: 4, mah: 3000, rb: 25 }],
  q10: ['10" quad · 2814 700 Kv, 4S, 10×4.5', { kv: 700, rm: 0.08, io: 0.6, imax: 30, mg: 95, s: 4, d: 10, pitch: 4.5, bl: 2, auw: 1600, n: 4, mah: 5000, rb: 15 }],
  hl15: ['15" heavy-lift · 4114 400 Kv, 6S, 15×5', { kv: 400, rm: 0.1, io: 0.5, imax: 30, mg: 150, s: 6, d: 15, pitch: 5, bl: 2, auw: 5000, n: 4, mah: 16000, rb: 12 }],
  fw: ['1.5 kg fixed-wing · 3536 1100 Kv, 3S, 10×6', { kv: 1100, rm: 0.06, io: 1.2, imax: 40, mg: 105, s: 3, d: 10, pitch: 6, bl: 2, auw: 1500, n: 1, mah: 2200, rb: 20 }],
  fwbig: ['6 kg fixed-wing · 5055 400 Kv, 6S, 16×8', { kv: 400, rm: 0.04, io: 1.5, imax: 70, mg: 350, s: 6, d: 16, pitch: 8, bl: 2, auw: 6000, n: 1, mah: 10000, rb: 15 }],
};
// static prop coefficients from pitch/diameter (fitted to typical thin-electric props), with blade-count and advance-ratio corrections
function propCoef(d, pitch, bl, J) {
  const pd = pitch / d, k = bl / 2, ct0 = (0.065 + 0.06 * pd) * k ** 0.7, cp0 = 0.15 * pd ** 1.5 * k ** 0.9, J0 = 1.1 * pd;
  return { ct: ct0 * Math.max(0, 1 - J / J0), cp: cp0 * Math.max(0.15, 1 - 0.6 * (J / J0) ** 2) };
}
// operating point at throttle t (0–1): bisection on rpm where motor torque = prop torque
function motorPoint(st, t) {
  const Vb = st.s * 3.7, Rb = (+st.rb || 0) / 1000 / Math.max(1, st.n), D = st.d * 0.0254, Kt = 60 / (2 * Math.PI * st.kv), V = +st.v || 0;
  const at = rpm => {
    const n = rpm / 60, J = n > 0 ? V / (n * D) : 0, c = propCoef(st.d, st.pitch, st.bl, J);
    const I = (t * Vb - rpm / st.kv) / (st.rm + t * t * Rb * st.n);
    return { I, Qm: Kt * (I - st.io), Qp: c.cp * RHO * n * n * D ** 5 / (2 * Math.PI), T: c.ct * RHO * n * n * D ** 4, n, J };
  };
  let lo = 0, hi = t * Vb * st.kv;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, r = at(m); if (r.Qm > r.Qp) lo = m; else hi = m; }
  const rpm = (lo + hi) / 2, r = at(rpm), I = Math.max(0, r.I), Ib = t * I, Pin = Ib * (Vb - Ib * st.n * Rb), Pshaft = r.Qp * rpm * 2 * Math.PI / 60;
  return { rpm, I, Ib, Pin, Pshaft, Pm: t * (Vb - Ib * st.n * Rb) * I, eta: Pshaft / Math.max(1e-9, t * (Vb - Ib * st.n * Rb) * I), T: r.T, g: r.T / G0 * 1000, tip: Math.PI * D * rpm / 60, Vb };
}
let motorShared = null; // last result, for the ESC card
const motorSubs = new Set();
function motorCard() {
  const st = state('sys.motor', { preset: 'q10', ...MOTORS.q10[1], v: 0 });
  const I = { preset: sel(st.preset, [...Object.entries(MOTORS).map(([k, [n]]) => [k, n]), ['own', 'My own motor']]), kv: num(st.kv, { min: 1 }), rm: num(st.rm, { min: 0.001 }), io: num(st.io, { min: 0 }), imax: num(st.imax, { min: 1 }), mg: num(st.mg, { min: 0 }),
    s: num(st.s, { min: 1, step: 1 }), rb: num(st.rb, { min: 0 }), mah: num(st.mah, { min: 0 }), d: num(st.d, { min: 1 }), pitch: num(st.pitch, { min: 0.5 }), bl: sel(st.bl, [[2, '2 blades'], [3, '3 blades'], [4, '4 blades']]), v: num(st.v, { min: 0 }), auw: num(st.auw, { min: 0 }), n: num(st.n, { min: 1, step: 1 }) };
  I.preset.addEventListener('change', () => { st.preset = I.preset.value; store.set('sys.motor', st); const P = MOTORS[I.preset.value]; if (!P) return; Object.assign(st, P[1]); for (const k in P[1]) if (I[k]) I[k].value = P[1][k]; store.set('sys.motor', st); render(); });
  const out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    for (const k of ['kv', 'rm', 'io', 'imax', 'mg', 's', 'rb', 'd', 'pitch', 'bl', 'v', 'auw', 'n', 'mah']) st[k] = +st[k] || 0;
    if (!(st.kv > 0 && st.rm > 0 && st.d > 0 && st.s > 0)) { out.replaceChildren(verdict('Enter Kv, Rm, cells and prop size.', 'bad')); return; }
    const F = motorPoint(st, 1), need = st.auw / Math.max(1, st.n);
    const ts = Array.from({ length: 21 }, (_, i) => 0.1 + i * 0.045), pts = ts.map(t => [t * 100, motorPoint(st, t).g]);
    let hv = null;
    if (need > 0 && F.g >= need) { let lo = 0.05, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (motorPoint(st, m).g < need) lo = m; else hi = m; } hv = { t: (lo + hi) / 2, ...motorPoint(st, (lo + hi) / 2) }; }
    const tipM = F.tip / 340.3, pitchSpd = F.rpm * st.pitch * 0.0254 / 60, tw = F.g * st.n / Math.max(1, st.auw);
    const hoverAll = hv ? hv.Ib * st.n : null, tFlight = hv && st.mah ? (st.mah / 1000 * 0.8) / hoverAll * 60 : null;
    motorShared = { Imax: F.I, Ihover: hv?.I, s: st.s, n: st.n, Ibat: F.Ib * st.n, mah: st.mah, Ihov: hoverAll }; motorSubs.forEach(f => f());
    out.replaceChildren(tiles(
      tile('Full-throttle thrust', fmt(F.g, 0), 'g', `${fmt(F.T, 1)} N · ${fmt(F.g / 28.35, 1)} oz per motor`),
      tile('Motor current', fmt(F.I, 1), 'A', `battery ${fmt(F.Ib * st.n, 1)} A for ${st.n} motor${st.n > 1 ? 's' : ''}`),
      tile('Power in', pwr(F.Pin), '', `${pwr(F.Pshaft)} at the shaft · ${hp(F.Pshaft)}`),
      tile('Motor efficiency', fmt(F.eta * 100, 0), '%', `at full throttle · ${fmt(F.g / Math.max(1, F.Pin), 2)} g/W`),
      tile('Speed', fmt(F.rpm, 0), 'rpm', `tip ${fmt(F.tip, 0)} m/s (Mach ${fmt(tipM, 2)}) · pitch speed ${fmt(pitchSpd * 3.6, 0)} km/h`),
      need > 0 ? tile('Thrust : weight', fmt(tw, 2), ': 1', `${fmt(st.auw, 0)} g all-up on ${st.n} motor${st.n > 1 ? 's' : ''}`) : null,
      hv ? tile('Hover', fmt(hv.t * 100, 0), '% throttle', `${fmt(hv.I, 1)} A per motor · ${fmt(hv.g / Math.max(1, hv.Pin), 1)} g/W`) : null,
      tFlight ? tile('Hover time', dur(tFlight / 60), '', `${fmt(st.mah, 0)} mAh to 80% · ${fmt(hoverAll, 1)} A total`) : null),
      F.I > st.imax ? verdict(`Full throttle draws ${fmt(F.I, 0)} A, above the motor's ${fmt(st.imax, 0)} A rating: smaller or lower-pitch prop, fewer cells, or a lower Kv.`, 'bad') : F.I > 0.85 * st.imax ? verdict('Within 15% of the motor rating: fine in bursts, keep an eye on motor temperature.', 'warn') : null,
      tipM > 0.7 ? verdict(`Tip Mach ${fmt(tipM, 2)}: above about 0.7 props get loud and lose efficiency fast.`, 'warn') : null,
      need > 0 && st.n > 1 && tw < 2 ? verdict(`Thrust-to-weight ${fmt(tw, 1)}: multirotors want 2:1 or more to stay controllable (4:1+ for sport and FPV).`, tw < 1.3 ? 'bad' : 'warn') : null,
      need > 0 && st.n === 1 && tw < 0.5 && st.auw ? verdict('Under 0.5:1 a fixed-wing will struggle to climb: aim for 0.6–1:1 for trainers, above 1:1 for aerobatics.', 'warn') : null);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Thrust per motor', pts, fill: true }], { xlab: 'Throttle (%)', ylab: 'Thrust (g)', unit: 'g', xlo: 10, xhi: 100, ylo: 0, H: 220,
      hlines: need > 0 && st.n > 1 ? [{ y: need, label: 'hover' }] : [], points: hv ? [{ x: hv.t * 100, y: need, label: `${fmt(hv.t * 100, 0)}%` }] : [] }));
  }
  const { preset, ...rest } = I;
  bind('sys.motor', st, rest, () => { if (st.preset !== 'own') { st.preset = 'own'; I.preset.value = 'own'; store.set('sys.motor', st); } render(); });
  render();
  return card('Motor and prop', 'thrust, current and hover from Kv, Rm and prop size',
    controls(field('Start from', I.preset)),
    el('h3', { class: 'sy-sub', text: 'Motor' }), controls(field('Kv (rpm/V)', I.kv), field('Winding resistance Rm (Ω)', I.rm, 'from the motor data'), field('No-load current Io (A)', I.io), field('Max current (A)', I.imax), field('Motor mass (g)', I.mg)),
    el('h3', { class: 'sy-sub', text: 'Battery and prop' }), controls(field('LiPo cells (S)', I.s), field('Pack resistance (mΩ)', I.rb, 'whole pack'), field('Capacity (mAh)', I.mah), field('Prop diameter (in)', I.d), field('Prop pitch (in)', I.pitch), field('Blades', I.bl), field('Airspeed (m/s)', I.v, '0 = static / hover')),
    el('h3', { class: 'sy-sub', text: 'Aircraft' }), controls(field('All-up mass (g)', I.auw), field('Motors', I.n)),
    out, ch.node, leg,
    note('Brushed-DC motor model (back-EMF from Kv, losses from Rm and Io) driving a prop whose thrust and power coefficients are estimated from pitch ÷ diameter. Expect ±15% against a thrust-stand test; real props vary a lot between makers. Voltage is nominal 3.7 V per cell, so results are mid-pack.'));
}

const ESC_SIZES = [6, 12, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 100, 120, 150, 200, 300];
const AWG = [[22, 0.326, 8], [20, 0.518, 11], [18, 0.823, 16], [16, 1.31, 22], [14, 2.08, 32], [12, 3.31, 41], [10, 5.26, 55], [8, 8.37, 73], [6, 13.3, 101]]; // silicone wire, continuous A in free air (conservative)
function escCard() {
  const st = state('sys.esc', { link: true, imax: 30, s: 4, margin: 25, lead: 15, bec: 0 });
  const I = { link: el('input', { type: 'checkbox', checked: st.link }), imax: num(st.imax, { min: 0 }), s: num(st.s, { min: 1, step: 1 }), margin: num(st.margin, { min: 0 }), lead: num(st.lead, { min: 0 }), bec: num(st.bec, { min: 0 }) };
  const out = el('div');
  function render() {
    I.imax.disabled = I.s.disabled = st.link && !!motorShared;
    if (st.link && motorShared) { I.imax.value = fmt(motorShared.Imax, 1).replace(/,/g, ''); I.s.value = motorShared.s; }
    const Im = st.link && motorShared ? motorShared.Imax : +st.imax, S = st.link && motorShared ? motorShared.s : +st.s, need = Im * (1 + st.margin / 100);
    const esc = ESC_SIZES.find(x => x >= need) || null, w = AWG.find(a => a[2] >= Im) || AWG[AWG.length - 1];
    const nMot = st.link && motorShared ? motorShared.n : 1, Ibat = Im * nMot, wb = AWG.find(a => a[2] >= Ibat) || AWG[AWG.length - 1];
    const cap = st.lead > 15 ? Math.ceil((st.lead - 15) / 10) * 220 : 0;
    out.replaceChildren(tiles(
      tile('ESC rating', esc ? fmt(esc, 0) : '>300', 'A', `${fmt(Im, 1)} A peak + ${fmt(st.margin, 0)}% = ${fmt(need, 1)} A`),
      tile('Voltage rating', `${Math.max(2, S)}S`, '', `${fmt(S * 4.2, 1)} V full; pick an ESC rated ${S <= 4 ? '2–4S' : S <= 6 ? '3–6S' : S <= 8 ? '3–8S' : '6–12S'} or wider`),
      tile('Motor wires', `${w[0]} AWG`, '', `${fmt(w[1], 2)} mm² · up to ${w[2]} A`),
      tile('Battery leads', `${wb[0]} AWG`, '', `${fmt(Ibat, 0)} A for ${nMot} ESC${nMot > 1 ? 's' : ''} · ${fmt(wb[1], 2)} mm²`),
      cap ? tile('Extra low-ESR capacitor', fmt(cap, 0), 'µF', `${fmt(st.lead, 0)} cm battery lead: rated ${fmt(S * 4.2 * 1.25 > 35 ? 50 : 35, 0)} V or more`) : null,
      +st.bec > 0 ? tile('BEC', `${fmt(+st.bec * 1.5, 1)}`, 'A', `${fmt(+st.bec, 1)} A servo/avionics load × 1.5`) : null),
      S >= 6 && +st.bec > 3 ? verdict('Big servo loads on a high-voltage pack: use a separate switching BEC rather than the ESC\'s built-in one.', 'warn') : null);
  }
  I.link.addEventListener('change', () => { st.link = I.link.checked; store.set('sys.esc', st); render(); });
  bind('sys.esc', st, { imax: I.imax, s: I.s, margin: I.margin, lead: I.lead, bec: I.bec }, render);
  motorSubs.add(render); render();
  return card('ESC and wiring', 'current rating, voltage, wire gauge',
    el('label', { class: 'toggle wl-link' }, I.link, el('span', { class: 'wl-row', text: 'Use the motor card' })),
    controls(field('Peak motor current (A)', I.imax), field('LiPo cells (S)', I.s), field('Margin (%)', I.margin, '20–30% for multirotors'), field('Battery lead length (cm)', I.lead, 'ESC to pack'), field('Servo / avionics current (A)', I.bec, '0 = no BEC needed')),
    out, note('Size the ESC on the full-throttle current, not hover: punch-outs and hot days push it there. Long battery leads add inductance that spikes the ESC voltage; extra capacitance at the ESC is a common rule of thumb (about 220 µF per extra 10 cm). Wire ratings are for silicone wire in free air; bundled or enclosed wire needs a size up.'));
}

function battHeatCard() {
  const st = state('sys.bheat', { s: 4, p: 1, mah: 5000, ir: 4, mass: 520, I: 40, min: 6, T0: 25, Ta: 25, cool: 8, cp: 1000 });
  const I = { s: num(st.s, { min: 1, step: 1 }), p: num(st.p, { min: 1, step: 1 }), mah: num(st.mah, { min: 1 }), ir: num(st.ir, { min: 0 }), mass: num(st.mass, { min: 1 }), I: num(st.I, { min: 0 }), min: num(st.min, { min: 0.1 }), T0: num(st.T0), Ta: num(st.Ta),
    cool: sel(st.cool, [[2, 'Sealed inside the airframe'], [8, 'Still air around the pack'], [25, 'Vented, in the airflow'], [50, 'Fully in the propwash']]), cp: num(st.cp, { min: 300 }) };
  const out = el('div'), ch = chartBox(), leg = el('div');
  const useBtn = btn('Use my Batteries pack and motor', () => {
    const P = store.get('sys.pack'); if (P) { const r = packCalc(P); Object.assign(st, { s: r.s, p: r.p, mah: +P.mah || st.mah, ir: Math.round(r.irCell * 10) / 10, mass: Math.round(r.m * 1000) }); }
    if (motorShared?.Ihov) st.I = Math.round(motorShared.Ihov * 10) / 10;
    for (const k of ['s', 'p', 'mah', 'ir', 'mass', 'I']) I[k].value = st[k]; store.set('sys.bheat', st); render();
  });
  function render() {
    const R = st.s * (+st.ir) / 1000 / st.p, Q = st.I * st.I * R, m = st.mass / 1000, V = m / 2000, A = 6 * V ** (2 / 3) * 1.3, hA = +st.cool * A, tEnd = st.min * 60;
    const C = m * st.cp, tau = C / hA, dTss = Q / hA;
    const Tad = t => +st.T0 + Q * t / C, Tc = t => +st.Ta + dTss + (+st.T0 - st.Ta - dTss) * Math.exp(-t / tau);
    const ts = Array.from({ length: 41 }, (_, i) => tEnd * i / 40);
    const t60 = Tc(1e9) > 60 ? -tau * Math.log((60 - st.Ta - dTss) / (st.T0 - st.Ta - dTss)) : null, crate = st.I / (st.mah * st.p / 1000);
    out.replaceChildren(tiles(tile('Heat in the pack', fmt(Q, 1), 'W', `I²R with ${fmt(R * 1000, 1)} mΩ · ${fmt(crate, 1)}C`), tile('End temperature', fmt(Tc(tEnd), 0), '°C', `after ${fmt(st.min, 1)} min with cooling · ${fmt(Tc(tEnd) * 1.8 + 32, 0)} °F`),
      tile('No cooling at all', fmt(Tad(tEnd), 0), '°C', `+${fmt(Tad(tEnd) - st.T0, 1)} °C adiabatic`), tile('Time to 60 °C', t60 != null && t60 > 0 ? dur(t60 / 3600) : 'never', '', t60 ? '' : `settles at ${fmt(Tc(1e9), 0)} °C`)),
      Tc(tEnd) > 60 ? verdict('Above 60 °C: most LiPo packs are rated to 60 °C discharge. Shorten the flight, add cells in parallel or vent the battery bay.', 'bad') : Tc(tEnd) > 50 ? verdict('50–60 °C: allowed, but every hot flight shortens the pack\'s life.', 'warn') : st.T0 < 10 ? verdict('Cold pack: resistance and sag roughly double near 0 °C. Warm it to 20–30 °C before flight.', 'warn') : null);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'With cooling', pts: ts.map(t => [t / 60, Tc(t)]), fill: true }, { label: 'No cooling', pts: ts.map(t => [t / 60, Tad(t)]), dash: '6 4', color: '#ff8a5b' }],
      { xlab: 'Flight time (min)', ylab: 'Pack temperature (°C)', unit: '°C', xlo: 0, H: 220, hlines: [{ y: 60, label: '60 °C limit' }] }));
  }
  bind('sys.bheat', st, I, render); render();
  return card('Battery heating in flight', 'I²R heat against the cooling around the pack', useBtn,
    controls(field('Cells in series', I.s), field('Cells in parallel', I.p), field('Cell capacity (mAh)', I.mah), field('Cell resistance (mΩ)', I.ir, 'DC, warm cell'), field('Pack mass (g)', I.mass), field('Average current (A)', I.I), field('Flight time (min)', I.min),
      field('Start temperature (°C)', I.T0), field('Air temperature (°C)', I.Ta), field('Cooling', I.cool), field('Specific heat (J/kg·K)', I.cp, 'LiPo ≈ 1000')),
    out, ch.node, leg, note('Lumped model: the whole pack at one temperature, heat = I²R, cooling = h × surface area × (T − air). The core of a big pack runs hotter than its skin. Resistance rises as the pack empties and gets cold, so treat this as a best case.'));
}

$('#view-batt')?.replaceChildren(grid(col(packCard()), col(chargeCard(), cellTableCard())));
$('#view-fuel')?.replaceChildren(grid(col(fuelCard(), turbineCard()), col(engineMassCard(), fuelTableCard())));
$('#view-hybrid')?.replaceChildren(grid(col(compareCard()), col(seriesHybridCard(), fuelCellCard())));
$('#view-ebudget')?.replaceChildren(grid(col(budgetCard()), col(wireDropCard(), regulatorCard(), holdupCard())));
$('#view-mass')?.replaceChildren(grid(col(massCard()), col(mtowCard())));
$('#view-mission')?.replaceChildren(grid(col(missionCard()), col(roadCard())));
$('#view-motors')?.replaceChildren(grid(col(motorCard()), col(escCard(), battHeatCard())));

// ---------- system block diagrams: what each part does and how they connect (ⓘ on every block) ----------
const LINK = { power: { c: '#e2554f', w: 3.2 }, hv: { c: '#ff8a00', w: 4.2 }, ac: { c: '#e39a3b', w: 3.2 }, signal: { c: '#5aa0ff', w: 1.6, dash: '5 4' }, rf: { c: '#c58cff', w: 1.8, dash: '2 4' }, fuel: { c: '#d9b23a', w: 3.2 }, cool: { c: '#38c6d9', w: 2.4, dash: '8 4' }, mech: { c: '#9aa3ad', w: 4, dash: '2 5' }, ret: { c: '#d9b23a', w: 1.8, dash: '7 5' } };
const LINK_NAME = { power: 'DC power', hv: 'high voltage', ac: 'AC / motor phases', signal: 'signal / data', rf: 'radio link', fuel: 'fuel', cool: 'coolant', mech: 'shaft / belt', ret: 'fuel return' };
// blocks: [info key, x, y, w, h, title, subtitle]; links: [kind, points, label, label in the detailed view]; spec: typical rating per block (detailed view and parts list)
const SYSDIA = {
  drone: { name: 'GPS multirotor', H: 330, note: 'Power flows from the battery through the main fuse or arming plug to the distribution board, then to one ESC per motor. The flight controller reads the receiver, GPS and its own sensors and sends a throttle signal to each ESC hundreds of times a second.',
    blocks: [['battery', 20, 30, 110, 50, 'Battery', '6S LiPo'], ['mainfuse', 165, 30, 100, 50, 'Fuse / arming', 'plug'], ['pdb', 300, 30, 110, 50, 'Power distribution', 'current sensor'], ['esc', 445, 30, 95, 50, 'ESC × 4'], ['bldc', 575, 30, 90, 50, 'Motor × 4', 'brushless'],
      ['prop', 575, 130, 90, 40, 'Propeller × 4'], ['bms', 20, 130, 110, 40, 'BMS / checker'], ['bec', 300, 130, 110, 40, 'BEC 5 V'], ['fc', 300, 220, 110, 70, 'Flight controller', 'IMU · baro'],
      ['rx', 20, 215, 110, 40, 'RC receiver'], ['telem', 20, 275, 110, 40, 'Telemetry radio'], ['gps', 445, 230, 95, 40, 'GPS + compass']],
    links: [['power', [[130, 55], [165, 55]], '', 'XT90 · 10 AWG'], ['power', [[265, 55], [300, 55]], '', '10 AWG'], ['power', [[410, 55], [445, 55]], '×4', '14 AWG ×4'], ['ac', [[540, 55], [575, 55]], '3φ', '3 × 16 AWG'], ['mech', [[620, 80], [620, 130]]],
      ['signal', [[75, 80], [75, 130]], 'cell taps', 'JST-XH balance'], ['power', [[355, 80], [355, 130]]], ['power', [[355, 170], [355, 220]], '5 V', '5 V 3 A'], ['signal', [[130, 235], [300, 235]], 'SBUS / CRSF', 'CRSF on a UART'],
      ['signal', [[130, 295], [215, 295], [215, 275], [300, 275]], 'MAVLink', 'MAVLink 57600 baud'], ['signal', [[445, 250], [410, 250]], '', 'UART + I²C'], ['signal', [[410, 232], [425, 232], [425, 105], [492, 105], [492, 80]], 'throttle ×4', 'DShot or PWM ×4']],
    spec: { battery: '22.2 V nominal, 10–22 Ah, 25C+', mainfuse: 'rated above full-throttle current; XT90-S anti-spark', pdb: '100–200 A with current sensor', esc: '40–80 A each, 6S rated', bldc: 'kV to suit the prop and voltage', prop: '13–18 in, balanced', bms: 'cell checker or smart battery', bec: '5 V 3 A for FC and peripherals', fc: 'ArduPilot / PX4 controller', rx: '2.4 GHz or 900 MHz', telem: '433 / 868 / 915 MHz, 100 mW–1 W', gps: 'GNSS + compass, away from power wires' } },
  fpv: { name: 'FPV drone', H: 350, note: 'An FPV quad stacks a 4-in-1 ESC under the flight controller. The pilot flies from the goggle video: the camera feeds the video transmitter, which the flight controller overlays with battery voltage and other data (OSD). The radio link and the video link run on different bands so they do not interfere.',
    blocks: [['battery', 20, 30, 110, 50, 'Battery', '6S 1300 mAh'], ['esc', 180, 30, 130, 50, '4-in-1 ESC', '45–60 A'], ['bldc', 360, 30, 110, 50, 'Motor × 4', '2207 1750 kV'], ['prop', 520, 30, 120, 50, 'Props × 4', '5 in tri-blade'],
      ['rx', 20, 140, 110, 44, 'Receiver', 'ELRS 2.4 GHz'], ['fc', 180, 140, 130, 60, 'Flight controller', 'F7 · gyro'], ['gps', 360, 150, 110, 40, 'GPS', 'rescue · optional'],
      ['radio', 20, 250, 110, 44, 'Radio handset'], ['vtx', 180, 260, 130, 44, 'Video transmitter', '5.8 GHz'], ['fpvcam', 360, 260, 110, 44, 'FPV camera'], ['goggles', 520, 260, 120, 44, 'Goggles', 'video receiver']],
    links: [['power', [[130, 55], [180, 55]], 'XT60', 'XT60 · 12–14 AWG · low-ESR cap'], ['ac', [[310, 55], [360, 55]], '3φ', '3 × 20 AWG'], ['mech', [[470, 55], [520, 55]]],
      ['power', [[215, 80], [215, 140]], 'Vbat', 'Vbat + current'], ['signal', [[275, 140], [275, 80]], 'DShot', 'DShot600 ×4 + ESC telemetry'], ['signal', [[130, 162], [180, 162]], 'CRSF', 'CRSF UART 5 V'],
      ['rf', [[75, 250], [75, 184]], '2.4 GHz', 'ELRS / Crossfire control link'], ['signal', [[360, 170], [310, 170]], 'UART', 'UART 5 V'], ['signal', [[245, 200], [245, 260]], 'OSD', 'MSP / SmartAudio + 9 V'],
      ['signal', [[360, 282], [310, 282]], 'video', 'CVBS (analogue) or MIPI (digital)'], ['rf', [[245, 304], [245, 330], [580, 330], [580, 304]], '5.8 GHz video', '5.8 GHz, 25–1000 mW, check the legal limit']],
    spec: { battery: '22.2 V, 1100–1500 mAh, 100C class', esc: '4-in-1 board, BLHeli_32 / AM32, 45–60 A', bldc: '2207 size, 1700–1950 kV on 6S', prop: '5 in, 3-blade', rx: 'ExpressLRS 2.4 GHz', fc: 'F4 / F7 with Betaflight', gps: 'GPS rescue mode', radio: 'handset with ELRS or Crossfire module', vtx: '5.8 GHz analogue or digital, power switchable', fpvcam: 'low-latency camera, 4:3 or 16:9', goggles: 'matching analogue or digital system' } },
  plane: { name: 'Fixed-wing RC aircraft', H: 320, note: 'The ESC drives the motor and its built-in BEC powers the receiver and servos. With a flight controller (stabiliser or autopilot) the receiver feeds the controller, which drives the servos and throttle; without one the receiver drives them directly.',
    blocks: [['battery', 20, 30, 110, 50, 'Battery', '3S–6S LiPo'], ['esc', 180, 30, 120, 50, 'ESC + BEC'], ['bldc', 350, 30, 100, 50, 'Motor'], ['prop', 500, 30, 100, 50, 'Propeller'],
      ['rx', 180, 150, 120, 50, 'RC receiver'], ['fc', 350, 150, 110, 50, 'Flight controller', 'optional'], ['servo', 510, 150, 130, 50, 'Servos', 'aileron · elevator · rudder'],
      ['telem', 180, 255, 120, 40, 'Telemetry radio'], ['gps', 350, 255, 110, 40, 'GPS + compass']],
    links: [['power', [[130, 55], [180, 55]], '', 'XT60 / EC5'], ['ac', [[300, 55], [350, 55]], '3φ', '3 bullet connectors'], ['mech', [[450, 55], [500, 55]]], ['power', [[215, 80], [215, 150]], '5 V', 'BEC 5–6 V'],
      ['signal', [[300, 175], [350, 175]], '', 'SBUS / CRSF'], ['signal', [[460, 175], [510, 175]], 'PWM', 'PWM 50 Hz, 1–2 ms'], ['signal', [[405, 150], [405, 115], [265, 115], [265, 80]], 'throttle', 'PWM throttle'],
      ['signal', [[240, 255], [240, 230], [375, 230], [375, 200]], '', 'MAVLink'], ['signal', [[405, 255], [405, 200]], '', 'UART + I²C']],
    spec: { battery: '3S–6S, sized for flight time', esc: 'current rating 20–30% above the motor maximum; BEC for servos', bldc: 'outrunner sized for the airframe', prop: 'diameter and pitch for the speed range', rx: '2.4 GHz', fc: 'stabiliser or autopilot', servo: 'torque for the control surface, metal gears for large models', telem: '433 / 868 / 915 MHz', gps: 'GNSS + compass' } },
  hybrid: { name: 'Series hybrid', H: 330, note: 'In a series hybrid the engine never drives the propeller or wheels: it turns a generator, and the motors run from the DC bus. The buffer battery covers peaks such as take-off and gives a short reserve if the engine stops, so the engine can be sized for cruise power.',
    blocks: [['tank', 20, 40, 100, 50, 'Fuel tank'], ['engine', 160, 40, 110, 50, 'Engine'], ['generator', 310, 40, 110, 50, 'Generator'], ['rectifier', 460, 40, 110, 50, 'Rectifier', 'AC → DC'],
      ['ecu', 160, 150, 110, 44, 'ECU / controller'], ['buffer', 460, 150, 110, 44, 'Buffer battery'], ['esc', 310, 255, 110, 44, 'ESC / inverter'], ['bldc', 160, 255, 110, 44, 'Motor'], ['prop', 20, 255, 100, 44, 'Prop / wheel']],
    links: [['fuel', [[120, 65], [160, 65]]], ['mech', [[270, 65], [310, 65]]], ['ac', [[420, 65], [460, 65]], 'AC', '3φ AC, frequency follows rpm'], ['power', [[570, 65], [630, 65], [630, 277], [420, 277]], 'DC bus', 'DC bus, e.g. 50 V'], ['power', [[570, 172], [630, 172]]],
      ['signal', [[215, 150], [215, 90]], 'throttle', 'throttle servo / ECU'], ['signal', [[270, 172], [460, 172]], 'charge state', 'bus voltage and current'], ['ac', [[310, 277], [270, 277]], '3φ'], ['mech', [[160, 277], [120, 277]]]],
    spec: { tank: 'fuel for the mission plus reserve', engine: 'sized for cruise power', generator: 'brushless, matched to engine rpm', rectifier: 'active or diode, rated for the bus current', ecu: 'holds bus voltage by engine speed', buffer: 'covers peak power and a short reserve', esc: 'per motor', bldc: 'per prop or wheel', prop: '' } },
  fuel: { name: 'Engine fuel system', H: 300, note: 'Fuel is drawn from the tank through a filter by the pump and metered into the intake air by the carburettor or injectors. The tank needs a vent or it will collapse and starve the engine; pressure-regulated systems send excess fuel back to the tank.',
    blocks: [['tank', 20, 40, 110, 60, 'Fuel tank', 'vent · clunk'], ['filter', 170, 50, 90, 40, 'Filter'], ['pump', 300, 50, 90, 40, 'Pump'], ['carb', 430, 50, 110, 40, 'Carb / injection'], ['engine', 580, 40, 90, 60, 'Engine'],
      ['ecu', 300, 180, 90, 40, 'ECU'], ['ignition', 430, 180, 110, 40, 'Ignition']],
    links: [['fuel', [[130, 70], [170, 70]]], ['fuel', [[260, 70], [300, 70]]], ['fuel', [[390, 70], [430, 70]], '', '3 bar (injection)'], ['fuel', [[540, 70], [580, 70]]], ['ret', [[485, 90], [485, 130], [75, 130], [75, 100]], 'return (regulated systems)'],
      ['signal', [[345, 180], [345, 90]], '', 'pump relay'], ['signal', [[390, 200], [430, 200]], '', 'timing'], ['signal', [[390, 190], [410, 190], [410, 160], [500, 160], [500, 90]], '', 'injector pulse'], ['signal', [[540, 200], [625, 200], [625, 100]], 'spark', 'HT lead']],
    spec: { tank: 'vented; clunk or baffled pickup', filter: 'fine filter before the pump', pump: 'mechanical, pulse or electric', carb: 'carburettor or injectors', engine: '', ecu: 'injection and timing (EFI)', ignition: 'CDI or electronic' } },
  ev: { name: 'Electric car', H: 330, note: 'The high-voltage (HV) battery feeds the traction inverter through contactors that only close when the vehicle control unit says it is safe. A DC-DC converter replaces the alternator to keep the 12 V system charged. AC charging goes through the on-board charger; DC fast charging goes straight to the battery. Orange cables are high voltage: only trained people work on them.',
    blocks: [['chargeport', 20, 30, 100, 50, 'Charge port', 'AC · DC (CCS)'], ['obc', 160, 30, 110, 50, 'On-board charger', 'AC → DC'], ['hvbatt', 310, 30, 120, 60, 'HV battery', '400 V · 60 kWh'], ['contactors', 470, 30, 100, 50, 'Contactors', 'pre-charge · fuse'], ['tractioninv', 590, 30, 80, 50, 'Inverter'],
      ['tractionmotor', 570, 140, 80, 50, 'Motor', 'PMSM'], ['reducer', 570, 240, 80, 44, 'Reducer', '& wheels'],
      ['battery12', 20, 150, 100, 44, '12 V battery'], ['dcdc', 160, 150, 110, 44, 'DC-DC', '400 → 14 V'], ['bms', 310, 150, 120, 44, 'BMS', 'cell monitoring'],
      ['car12loads', 20, 250, 100, 44, '12 V loads'], ['coolant', 160, 250, 110, 44, 'Thermal system', 'pump · chiller'], ['vcu', 310, 250, 120, 50, 'VCU', 'vehicle control']],
    links: [['ac', [[120, 55], [160, 55]], 'AC', 'AC 7–22 kW'], ['hv', [[70, 30], [70, 12], [370, 12], [370, 30]], 'DC fast charge', 'DC 50–350 kW'], ['hv', [[270, 55], [310, 55]]], ['hv', [[430, 55], [470, 55]], '400 V', '400 V, orange HV cable'], ['hv', [[570, 55], [590, 55]]],
      ['ac', [[620, 80], [620, 140]], '3φ', '3φ 200–400 A'], ['mech', [[610, 190], [610, 240]]], ['hv', [[310, 78], [285, 78], [285, 172], [270, 172]]], ['power', [[160, 172], [120, 172]], '14 V', '14 V, 150–250 A'], ['power', [[70, 194], [70, 250]], '', 'fuse box'],
      ['signal', [[370, 90], [370, 150]], '', 'cell voltages, temps'], ['signal', [[370, 194], [370, 250]], 'CAN', 'CAN bus'], ['signal', [[430, 268], [520, 268], [520, 80]], 'close / open', 'contactor coils'], ['signal', [[430, 290], [665, 290], [665, 80]], 'torque', 'torque request (CAN)'],
      ['cool', [[270, 266], [298, 266], [298, 100], [330, 100], [330, 90]], '', 'glycol loop']],
    spec: { chargeport: 'Type 2 / CCS2 (EU, UK), J1772 / CCS1 (US)', obc: '7–22 kW, AC to DC', hvbatt: '350–800 V, 40–100 kWh, liquid cooled', contactors: 'main + and −, pre-charge resistor, pyro fuse', tractioninv: 'IGBT or SiC, 100–300 kW', tractionmotor: 'permanent-magnet synchronous or induction', reducer: 'single-speed, about 9:1', battery12: '12 V AGM or lithium', dcdc: '2–3 kW, isolated', bms: 'every cell voltage and temperature', car12loads: 'lights, ECUs, pumps, infotainment', coolant: 'battery, inverter and motor cooling; heat pump', vcu: 'driver demand, safety, energy management' } },
  ugv: { name: 'Ground robot (UGV)', H: 350, note: 'The safety chain (fuse and emergency stop) sits between the battery and everything that moves. The onboard computer does perception and navigation; a microcontroller handles the real-time motor control and reads the wheel encoders, so a computer crash cannot leave the motors running.',
    blocks: [['battery', 20, 30, 110, 50, 'Battery', '24 V LiFePO₄'], ['ugvestop', 165, 30, 110, 50, 'Fuse + E-stop', 'safety relay'], ['pdb', 310, 30, 110, 50, 'Power distribution'], ['motorctl', 455, 30, 100, 50, 'Motor drivers', '× 2–4'], ['bldc', 590, 30, 80, 50, 'Drive motors'],
      ['wheels', 590, 140, 80, 44, 'Wheels', 'or tracks'], ['encoder', 590, 240, 80, 44, 'Encoders'], ['dcdc', 310, 140, 110, 44, 'DC-DC', '5 V · 12 V'], ['sbc', 310, 240, 110, 60, 'Onboard computer', 'ROS 2'], ['mcu', 455, 250, 100, 44, 'Microcontroller', 'real time'],
      ['lidar', 20, 140, 110, 44, 'Lidar'], ['camera', 20, 210, 110, 44, 'Cameras'], ['gnss', 20, 280, 110, 44, 'GNSS + IMU'], ['telem', 165, 300, 110, 40, 'Radio link']],
    links: [['power', [[130, 55], [165, 55]], '24 V', '24 V, 8 AWG'], ['power', [[275, 55], [310, 55]]], ['power', [[420, 55], [455, 55]]], ['ac', [[555, 55], [590, 55]], '3φ / DC'], ['mech', [[630, 80], [630, 140]], '', 'gearbox'], ['power', [[365, 80], [365, 140]]], ['power', [[365, 184], [365, 240]], '12 V', '12 V / 5 V'],
      ['signal', [[130, 162], [230, 162], [230, 250], [310, 250]], 'Ethernet', 'Ethernet'], ['signal', [[130, 232], [215, 232], [215, 265], [310, 265]], 'USB', 'USB 3 / GMSL'], ['signal', [[130, 302], [200, 302], [200, 282], [310, 282]], '', 'UART / USB'],
      ['signal', [[275, 320], [365, 320], [365, 300]], 'Wi-Fi / radio', 'Wi-Fi, 4G or long-range radio'], ['signal', [[420, 270], [455, 270]], 'serial', 'UART / CAN'], ['signal', [[505, 250], [505, 80]], 'speed', 'PWM / CAN speed commands'], ['signal', [[590, 262], [555, 262]], 'counts', 'quadrature A/B']],
    spec: { battery: '24 or 48 V LiFePO₄ with BMS', ugvestop: 'main fuse, latching E-stop and safety relay cutting motor power', pdb: 'fused outputs per branch', motorctl: 'brushed or BLDC drivers with current limit', bldc: 'geared DC or BLDC motors', wheels: 'wheels, tracks or legs', encoder: 'wheel speed for odometry', dcdc: 'isolated 12 V and 5 V rails for computing', sbc: 'Jetson, NUC or Raspberry Pi class', mcu: 'STM32 / Teensy class, watchdog', lidar: '2D or 3D, 10–100 m', camera: 'RGB and depth', gnss: 'RTK for centimetre positioning outdoors', telem: 'telemetry and video to the operator' } },
  car12: { name: 'Car 12 V electrics', H: 330, note: 'The battery starts the engine; once running, the alternator supplies the loads and recharges the battery at about 14.4 V. Every circuit is fused in the fuse box, and the electronic units share data over the CAN bus. Most faults are a flat battery, a slipping belt, a bad earth or a blown fuse.',
    blocks: [['battery12', 20, 40, 110, 50, '12 V battery', 'lead-acid / AGM'], ['fusebox', 180, 40, 120, 50, 'Fuse box', 'fuses · relays'], ['car12loads', 360, 40, 130, 50, 'Loads', 'lights · wipers · fans'], ['canbus', 540, 100, 120, 50, 'CAN bus', 'body · ABS · dash'],
      ['alternator', 20, 160, 110, 50, 'Alternator', '14.4 V'], ['starter', 180, 160, 120, 44, 'Starter motor', '100–300 A'], ['ecu', 360, 160, 130, 50, 'ECU', 'engine control'],
      ['engine', 20, 270, 110, 44, 'Engine'], ['ignsw', 180, 270, 120, 44, 'Ignition switch'], ['carsensors', 360, 270, 130, 44, 'Sensors', 'crank · MAP · O₂']],
    links: [['power', [[130, 65], [180, 65]], '', 'main fuse, 25 mm²'], ['power', [[300, 65], [360, 65]]], ['power', [[75, 160], [75, 90]], 'charge', '14.4 V charge'], ['mech', [[75, 270], [75, 210]], 'belt', 'drive belt'], ['power', [[110, 90], [110, 130], [240, 130], [240, 160]], 'heavy cable', '25–35 mm², not fused'],
      ['signal', [[240, 270], [240, 204]], 'crank', 'start relay'], ['mech', [[180, 190], [150, 190], [150, 292], [130, 292]]], ['signal', [[490, 185], [600, 185], [600, 150]], 'CAN H / L', 'twisted pair, 120 Ω ends'], ['signal', [[490, 65], [600, 65], [600, 100]]],
      ['signal', [[425, 270], [425, 210]]], ['power', [[270, 90], [270, 120], [425, 120], [425, 160]], '', 'fused feed'], ['signal', [[300, 292], [330, 292], [330, 200], [360, 200]], 'ignition on', 'ignition feed']],
    spec: { battery12: '12.6 V full, 40–95 Ah, CCA for cold starts', fusebox: 'blade fuses and relays per circuit', car12loads: 'lights, wipers, blower, heated screen', canbus: '500 kbit/s high speed, two 120 Ω terminators', alternator: '13.8–14.7 V regulated, 70–180 A', starter: '1–2 kW, 100–300 A while cranking', ecu: 'injection, ignition, diagnostics (OBD-II)', engine: '', ignsw: 'accessory, run and start positions', carsensors: 'crank, cam, MAP/MAF, coolant, O₂' } },
};
const blockAt = (D, [x, y]) => (D.blocks.find(([, bx, by, w, h]) => x >= bx - 6 && x <= bx + w + 6 && y >= by - 6 && y <= by + h + 6) || [])[5] || '…';
function sysDiagram(key, detail, conns = []) {
  const D = SYSDIA[key], W = 680, s = sv('svg', { viewBox: `0 -34 ${W} ${D.H + 74}`, class: 'aero-fig', role: 'img', 'aria-label': D.name + ' block diagram' }), k = [], used = new Set();
  for (const [kind, pts, lab, dlab] of D.links) {
    used.add(kind); const L = LINK[kind], text = detail ? dlab || lab : lab;
    k.push(sv('polyline', { points: pts.map(q => q.join(',')).join(' '), fill: 'none', stroke: L.c, 'stroke-width': L.w, 'stroke-dasharray': L.dash || null, 'stroke-linejoin': 'round' }));
    // power, fuel and signals moving along the links, in the direction of the arrow (shafts and returns stay still)
    if (kind !== 'mech' && kind !== 'ret') k.push(...window.CMS.mo.dash(`M${pts.map(q => q.join(' ')).join(' L')}`, { speed: L.dash ? 40 : 26, w: Math.max(1, L.w * 0.45), op: 0.6, c: '#ffffff', da: L.dash ? '2 7' : '4 14' }));
    const [a, b] = pts.slice(-2); if (kind !== 'mech' && kind !== 'ret') { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; k.push(sv('path', { d: 'M0 0 L-8 -4.5 L-8 4.5 Z', fill: L.c, transform: `translate(${b[0]} ${b[1]}) rotate(${ang})` })); }
    if (text) { const [p0, p1] = pts.length > 2 ? [pts[1], pts[2]] : pts, mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, vert = p0[0] === p1[0];
      if (detail) { // numbered marker; the wording goes in the connections list under the diagram
        const n = conns.length + 1, from = blockAt(D, pts[0]), to = blockAt(D, pts[pts.length - 1]); conns.push([n, `${from} → ${to}`, LINK_NAME[kind], text]);
        k.push(sv('g', { class: 'badge' }, sv('circle', { cx: mx, cy: my, r: 8.5, fill: '#0d0f12', stroke: L.c, 'stroke-width': 1.5 }), sv('text', { x: mx, y: my + 3.8, 'text-anchor': 'middle', fill: INK, 'font-size': 10, 'font-weight': 700, text: String(n) })));
      } else if (vert || text.length * 5.8 < Math.abs(p1[0] - p0[0]) - 6) { // try along the wire and either side of it for a spot clear of every block and inside the figure
        const tw = text.length * 5.8, hit = (x1, y1, x2, y2) => x1 < 4 || x2 > W - 4 || D.blocks.some(([, bx, by, bw, bh]) => x1 < bx + bw + 2 && x2 > bx - 2 && y1 < by + bh + 2 && y2 > by - 2);
        let best = null;
        for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) { const qx = p0[0] + (p1[0] - p0[0]) * f, qy = p0[1] + (p1[1] - p0[1]) * f;
          for (const side of vert ? [1, -1] : [-1, 1]) { const c = vert ? { x: qx + side * 8, y: qy + 4, a: side > 0 ? 'start' : 'end', box: side > 0 ? [qx + 8, qy - 8, qx + 8 + tw, qy + 4] : [qx - 8 - tw, qy - 8, qx - 8, qy + 4] } : { x: qx, y: side < 0 ? qy - 7 : qy + 14, a: 'middle', box: [qx - tw / 2, side < 0 ? qy - 17 : qy + 4, qx + tw / 2, side < 0 ? qy - 5 : qy + 16] };
            if (!hit(...c.box)) { best = c; break; } }
          if (best) break; }
        best = best || { x: vert ? mx + 8 : mx, y: vert ? my + 4 : my - 7, a: vert ? 'start' : 'middle' };
        k.push(sv('text', { x: best.x, y: best.y, 'text-anchor': best.a, class: 'halo', fill: DIM, 'font-size': 10.5, text })); } }
  }
  for (const [id, x, y, w, h, t, sub] of D.blocks) {
    k.push(sv('rect', { x, y, width: w, height: h, rx: 8, fill: 'var(--surface-2, #1d2128)', stroke: id === 'hvbatt' || id === 'contactors' || id === 'tractioninv' ? '#ff8a00' : '#5b6b80', 'stroke-width': 1.4 }),
      sv('text', { x: x + w / 2, y: y + h / 2 + (sub ? -2 : 4), 'text-anchor': 'middle', fill: INK, 'font-size': 12, 'font-weight': 600, text: t }),
      sub ? sv('text', { x: x + w / 2, y: y + h / 2 + 13, 'text-anchor': 'middle', fill: DIM, 'font-size': 10, text: sub }) : null, U.ii(x + w - 2, y + 2, id));
  }
  let lx = 20, ly = D.H + 22;
  for (const kind of Object.keys(LINK).filter(x => used.has(x))) { const L = LINK[kind], t = LINK_NAME[kind], wdt = 40 + t.length * 6.2; if (lx + wdt > W) { lx = 20; ly += 18; }
    k.push(sv('line', { x1: lx, x2: lx + 26, y1: ly, y2: ly, stroke: L.c, 'stroke-width': L.w, 'stroke-dasharray': L.dash || null }), sv('text', { x: lx + 32, y: ly + 4, fill: DIM, 'font-size': 11, text: t })); lx += wdt; }
  if (ly > D.H + 22) s.setAttribute('viewBox', `0 -34 ${W} ${D.H + 92}`);
  const f = k.filter(Boolean), up = e => e.matches?.('text.halo, g.badge'); // link labels and numbers on top of every wire
  s.append(...f.filter(e => !up(e)), ...f.filter(up)); return s;
}
function sysDiagramCard() {
  const st = state('sys.dia', { k: 'drone', detail: false }), wrap = el('div', { class: 'chart-wrap' }), nt = el('div'), parts = el('div');
  if (!SYSDIA[st.k]) st.k = 'drone';
  const draw = () => { store.set('sys.dia', st); const D = SYSDIA[st.k], conns = []; wrap.replaceChildren(sysDiagram(st.k, st.detail, conns)); nt.replaceChildren(note(D.note), st.detail && conns.length ? el('div', {}, el('h3', { class: 'ref-sub', text: 'Connections' }), textTable(['#', 'From → to', 'Type', 'Wire, connector or signal'], conns)) : null);
    const I = U.info, seen = new Set();
    parts.replaceChildren(el('h3', { class: 'ref-sub', text: `Parts list: ${D.name}` }), textTable(['Part', 'Typical', 'What it does'], D.blocks.filter(b => !seen.has(b[0]) && seen.add(b[0])).map(([id, , , , , t]) => [t, D.spec?.[id] || '', I[id]?.use || I[id]?.d || ''])));
  };
  const lvl = chips(st, 'detail', [[false, 'Overview'], [true, 'Detailed: wires, connectors, signals']], draw);
  draw();
  return card('System diagrams', 'how the parts connect: tap ⓘ on any block', chips(st, 'k', Object.entries(SYSDIA).map(([k, d]) => [k, d.name]), draw), lvl, wrap, nt, parts);
}
const textTable = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
$('#view-sdia')?.replaceChildren(grid(el('div', { class: 'tk-col sy-wide' }, sysDiagramCard())));
window.CMS.systems = { CHEM, FUELS, ENGINES, packCalc, rowsEditor, refCards: () => [cellTableCard(), fuelTableCard(), engineTableCard(), crrTableCard()] };
})();
