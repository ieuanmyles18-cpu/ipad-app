/* Import a technical data sheet (TDS): read a PDF on the device with pdf.js (vendor/pdfjs, Apache-2.0) or take pasted
   text, find adhesive or prepreg properties with their units and conditions, and show a check screen before saving
   the material into the library. Nothing leaves the device unless the user adds their own Anthropic API key and asks the AI
   to read a sheet (vendor/anthropic, the official SDK, MIT/Apache-2.0); only the confirmed values are kept, not the document. */
(() => {
'use strict';
const { el, fmt, store } = window.CMS, { field, controls, note } = window.CMS.ui;

// ---------- PDF → text lines (table cells kept apart with " | ") ----------
let pdfjs = null;
async function loadPdfjs() {
  if (pdfjs) return pdfjs;
  pdfjs = await import('./vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', location.href).href;
  return pdfjs;
}
async function pdfText(buf) {
  const lib = await loadPdfjs(), doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise;
  const lines = [], meta = await doc.getMetadata().catch(() => null);
  let title = meta?.info?.Title || '', big = { fs: 0, t: '' };
  for (let n = 1; n <= Math.min(doc.numPages, 12); n++) {
    const page = await doc.getPage(n), tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, fs: Math.hypot(i.transform[2], i.transform[3]) || 10 }));
    // two-column pages (Loctite style): if almost nothing crosses the middle, read the left column, then the right
    const W = page.getViewport({ scale: 1 }).width, mid = W / 2, cross = items.filter(i => i.x < mid - 4 && i.x + i.w > mid + 4).length;
    // a second column shows as many prose lines starting at the same x near the middle of the page
    const starts = {}; for (const i of items) if (i.x > W * 0.38 && i.x < W * 0.62) { const k = Math.round(i.x / 3); (starts[k] = starts[k] || []).push(i); }
    const colX = Object.values(starts).map(g => g.concat(starts[Math.round(g[0].x / 3) + 1] || [])).sort((a, b) => b.length - a.length)[0] || [];
    const prose = colX.filter(i => i.s.length > 14).length;
    const right = items.filter(i => i.x > mid).length / items.length;
    const twoCol = items.length > 30 && ((cross / items.length < 0.03 && right > 0.25) || (colX.length > items.length * 0.15 && prose > colX.length * 0.4 && cross / items.length < 0.16));
    if (window.__tdsDebug) window.__tdsDebug.push([n, items.length, colX.length, prose, cross, twoCol]);
    const cx = twoCol && colX.length > items.length * 0.15 ? Math.min(...colX.map(i => i.x)) - 2 : mid, groups = twoCol ? [items.filter(i => i.x < cx), items.filter(i => i.x >= cx)] : [items];
    for (const grp of groups) {
    grp.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const it of grp) { const r = rows.find(r => Math.abs(r.y - it.y) < Math.max(2, it.fs * 0.45)); if (r) r.k.push(it); else rows.push({ y: it.y, k: [it] }); }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.k.sort((a, b) => a.x - b.x); let s = '', end = null;
      for (const it of r.k) { if (end != null) { const gap = it.x - end; s += gap > it.fs * 1.2 ? ' | ' : gap > it.fs * 0.12 ? ' ' : ''; } s += it.s; end = it.x + it.w; }
      s = s.replace(/\s+/g, ' ').trim(); if (s) lines.push(s);
      if (n === 1) for (const it of r.k) if (it.fs > big.fs && /[A-Za-z]{2}/.test(it.s)) big = { fs: it.fs, t: r.k.filter(k => Math.abs(k.fs - it.fs) < 0.5).map(k => k.s).join(' ').trim() };
    }
    }
  }
  return { lines, title: big.t || title, pages: doc.numPages };
}


// ---------- units: each class converts to the library's unit ----------
const F2C = f => (f - 32) / 1.8;
const UNITS = {
  stress: { to: 'MPa', u: [[/^(mpa|n\/mm²|n\/mm2|n\/mm\^2|n\/mm 2)$/, 1], [/^ksi$/, 6.89476], [/^(psi|lb\/in²|lb\/in2|lbf\/in²|lbf\/in2|lb\/sq\.?in)$/, 0.00689476], [/^gpa$/, 1000], [/^kpa$/, 0.001]] },
  modulus: { to: 'GPa', u: [[/^gpa$/, 1], [/^msi$/, 6.89476], [/^mpa$/, 0.001], [/^(n\/mm²|n\/mm2)$/, 0.001], [/^ksi$/, 0.00689476], [/^psi$/, 6.89476e-6]] },
  peel: { to: 'N/mm', u: [[/^(n\/mm|kn\/m)$/, 1], [/^n\/25 ?mm$/, 0.04], [/^n\/cm$/, 0.1], [/^n\/m$/, 0.001], [/^(piw|lb\/in|lbf\/in|lb\/in width|lb\/in\. width|pli)$/, 0.175127]] },
  pct: { to: '%', u: [[/^%$/, 1]] },
  temp: { to: '°C', u: [[/^(°c|ºc|c|° c|deg ?c)$/, 1], [/^(°f|ºf|f|° f|deg ?f)$/, 'F']] },
  minutes: { to: 'min', u: [[/^(min|mins|minute|minutes)$/, 1], [/^(h|hr|hrs|hour|hours)$/, 60], [/^(s|sec|secs|second|seconds)$/, 1 / 60], [/^(d|day|days)$/, 1440]] },
  hours: { to: 'h', u: [[/^(h|hr|hrs|hour|hours)$/, 1], [/^(min|mins|minute|minutes)$/, 1 / 60], [/^(s|sec|secs|second|seconds)$/, 1 / 3600], [/^(d|day|days)$/, 24]] },
  days: { to: 'days', u: [[/^(d|day|days)$/, 1], [/^(week|weeks)$/, 7], [/^(month|months)$/, 30], [/^(h|hr|hrs|hour|hours)$/, 1 / 24]] },
  months: { to: 'months', u: [[/^(month|months)$/, 1], [/^(year|years)$/, 12], [/^(week|weeks)$/, 0.23], [/^(d|day|days)$/, 1 / 30]] },
  gsm: { to: 'g/m²', u: [[/^(g\/m²|g\/m2|gsm|g\/sqm)$/, 1], [/^(oz\/yd²|oz\/yd2|oz\/sq ?yd)$/, 33.906]] },
  mm: { to: 'mm', u: [[/^mm$/, 1], [/^(in|inch|")$/, 25.4], [/^(µm|μm|micron|microns)$/, 0.001], [/^mils?$/, 0.0254]] },
  density: { to: 'g/cm³', u: [[/^(g\/cm³|g\/cm3|g\/cc|g\/ml|g\/cm\^3)$/, 1], [/^(kg\/m³|kg\/m3)$/, 0.001], [/^lb\/gal$/, 0.119826]] },
  none: { to: '', u: [] },
};
const UNIT_RX = /(n\/mm²|n\/mm2|n\/mm\^2|n\/mm 2|n\/25 ?mm|n\/mm|n\/cm|kn\/m|n\/m\b|mpa|gpa|kpa|msi|ksi|psi|lbf?\/in²|lbf?\/in2|lb\/in width|lbf?\/in|piw|pli|g\/m²|g\/m2|gsm|oz\/yd²|oz\/yd2|g\/cm³|g\/cm3|g\/cc|g\/ml|kg\/m³|kg\/m3|lb\/gal|°\s?c|ºc|°\s?f|ºf|deg ?[cf]|minutes|minute|mins|min|hours|hour|hrs|hr|h|seconds|secs|sec|s|days|day|d|weeks|week|months|month|years|year|mm|µm|μm|microns?|mils?|inch|in|%)(?![a-z0-9²])/i;
function convert(cls, unit, v) {
  const u = (unit || '').toLowerCase().replace(/\s+/g, ' ').trim(), C = UNITS[cls];
  if (cls === 'none') return unit ? null : v;
  for (const [rx, f] of C.u) if (rx.test(u)) return f === 'F' ? F2C(v) : v * f;
  return null;
}
// numbers: "3,500", "45-55", "9–14", "5 — 10", ">150", "0.237"
const NUM = /([<>≥≤~≈]?)\s*(-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d*\.?\d+)(?:\s*(?:-|–|—|to)\s*(\d{1,3}(?:,\d{3})+|\d*\.?\d+))?/g;
const toN = t => +String(t).replace(/,/g, '');

// ---------- property definitions ----------
// re: label; cls: unit class; not: labels to skip; dir: needs 0° or 90°; unitless values allowed with lo/hi range
const ADH_PROPS = [
  { key: 'lapShear_MPa', name: 'Lap shear strength', re: /(lap|overlap|single[- ]lap|tensile lap)[\s-]*shear|lapshear|\blss\b/i, cls: 'stress', alt: /n\/mm\b/, lo: 0.3, hi: 80 },
  { key: 'peel_Nmm', name: 'Peel strength', re: /peel/i, not: /peel ply/i, cls: 'peel', lo: 0.05, hi: 60 },
  { key: 'elongation_pct', name: 'Elongation at break', re: /elongation/i, cls: 'pct', lo: 0.1, hi: 1000 },
  { key: 'tg_C', name: 'Glass transition (Tg)', re: /\btg\b|glass transition/i, cls: 'temp', lo: -80, hi: 350 },
  { key: 'workLife_min', name: 'Work life / pot life', re: /work\s*life|working\s*life|pot\s*life|open\s*time|gel\s*time|worklife/i, cls: 'minutes', lo: 0.05, hi: 10080 },
  { key: 'handlingTime_h', name: 'Handling / fixture time', re: /handling\s*(strength|time)|fixture\s*time|time to handling|set time|fixturing/i, not: /full(y)?\s*cur|full strength|service load/i, cls: 'hours', lo: 0.0005, hi: 200 },
  { key: 'tensile_MPa', name: 'Tensile strength (bulk)', re: /tensile strength/i, not: /lap|shear/i, cls: 'stress', lo: 1, hi: 200 },
  { key: 'serviceTempMax_C', name: 'Max service temperature', re: /(service|operating|use)\s*temperature/i, cls: 'temp', lo: 20, hi: 400, pick: 'max' },
  { key: 'serviceTempMin_C', name: 'Min service temperature', re: /(service|operating|use)\s*temperature/i, cls: 'temp', lo: -273, hi: 20, pick: 'min' },
];
const NOT_LAMINA = /open[- ]hole|flex|interlaminar|ilss|short[- ]beam|bearing|cai|after impact|filled[- ]hole|sbs/i;
const PLY_PROPS = [
  { key: 'faw_gsm', name: 'Fibre areal weight', re: /areal weight|\bfaw\b|fabric weight|fibre weight|fiber weight|gsm/i, cls: 'gsm', lo: 15, hi: 2000 },
  { key: 'resinContent_wt_pct', name: 'Resin content', re: /resin content|\brc\b|resin weight|%\s*rw\b|resin\s*%/i, cls: 'pct', lo: 15, hi: 70 },
  { key: 'fibreVolume_pct', name: 'Fibre volume', re: /fib(re|er) volume|\bvf\b/i, not: /resin content|%\s*rc\b/i, cls: 'pct', lo: 25, hi: 75 },
  { key: 'curedPlyThickness_mm', name: 'Cured ply thickness', re: /cured ply thickness|\bcpt\b|ply thickness|thickness per ply/i, cls: 'mm', lo: 0.02, hi: 2 },
  { key: 'resinDensity_gcc', name: 'Resin density', re: /resin density|density|specific gravity/i, not: /fib(re|er) density|areal|laminate density/i, cls: 'density', lo: 0.9, hi: 1.8, unitless: true },
  { key: 'tgDry_C', name: 'Tg (dry)', re: /\btg\b|glass transition/i, not: /wet/i, cls: 'temp', lo: 40, hi: 400 },
  { key: 'tgWet_C', name: 'Tg (wet)', re: /\btg\b.*wet|wet.*\btg\b|wet tg/i, cls: 'temp', lo: 30, hi: 350 },
  { key: 'outlife_days', name: 'Out life at room temperature', re: /out[- ]?life|out[- ]time|work life at|tack life|working life/i, cls: 'days', lo: 0.1, hi: 365 },
  { key: 'shelf_months', name: 'Freezer storage life', re: /storage life|shelf life|frozen storage/i, cls: 'months', lo: 0.5, hi: 60 },
  { key: 'gel_min', name: 'Gel time', re: /gel time/i, cls: 'minutes', lo: 0.5, hi: 600 },
  { key: 'E1_GPa', name: 'E1 tensile modulus 0°', re: /tensile modulus|tension modulus/i, not: NOT_LAMINA, dir: 0, cls: 'modulus', lo: 5, hi: 400 },
  { key: 'E2_GPa', name: 'E2 tensile modulus 90°', re: /tensile modulus|tension modulus/i, not: NOT_LAMINA, dir: 90, cls: 'modulus', lo: 3, hi: 400 },
  { key: 'G12_GPa', name: 'G12 in-plane shear modulus', re: /(in[- ]plane )?shear modulus|g12/i, not: NOT_LAMINA, cls: 'modulus', lo: 1, hi: 30 },
  { key: 'v12', name: 'ν12 Poisson’s ratio', re: /poisson/i, dir0ok: true, cls: 'none', lo: 0.01, hi: 0.6 },
  { key: 'Xt_MPa', name: 'Xt tensile strength 0°', re: /tensile strength|tension strength/i, not: NOT_LAMINA, dir: 0, cls: 'stress', lo: 50, hi: 4500 },
  { key: 'Yt_MPa', name: 'Yt tensile strength 90°', re: /tensile strength|tension strength/i, not: NOT_LAMINA, dir: 90, cls: 'stress', lo: 10, hi: 4500 },
  { key: 'Xc_MPa', name: 'Xc compressive strength 0°', re: /compressi(ve|on) strength/i, not: NOT_LAMINA, dir: 0, cls: 'stress', lo: 50, hi: 3000 },
  { key: 'Yc_MPa', name: 'Yc compressive strength 90°', re: /compressi(ve|on) strength/i, not: NOT_LAMINA, dir: 90, cls: 'stress', lo: 30, hi: 3000 },
  { key: 'S12_MPa', name: 'S12 in-plane shear strength', re: /(in[- ]plane )?shear strength|s12|iss\b/i, not: /interlaminar|ilss|short[- ]beam|lap|open[- ]hole|sbs/i, cls: 'stress', lo: 10, hi: 300 },
];
const BRANDS = [[/\b3m\b|scotch-?weld/i, '3M'], [/loctite|henkel|hysol/i, 'Loctite'], [/araldite|huntsman/i, 'Araldite'], [/permabond/i, 'Permabond'], [/\bsika/i, 'Sika'], [/plexus|itw/i, 'Plexus'], [/scigrip/i, 'Scigrip'], [/bostik/i, 'Bostik'], [/master ?bond/i, 'Master Bond'], [/\blord\b|parker/i, 'LORD'],
  [/gurit/i, 'Gurit'], [/toray/i, 'Toray'], [/hexcel|hexply/i, 'Hexcel'], [/solvay|cytec|syensqo/i, 'Solvay'], [/\bshd\b|shdcomposites/i, 'SHD'], [/park aerospace|nelcote/i, 'Park'], [/mitsubishi|pyrofil/i, 'Mitsubishi'], [/teijin|tenax/i, 'Teijin'], [/axiom/i, 'Axiom'], [/easy ?composites/i, 'Easy Composites'], [/delta[- ]?tech/i, 'Delta-Tech'], [/cipatex|sigmatex/i, 'Sigmatex']];
const FIBRES = [[/t1100/i, 'T1100', 1.79], [/t1000/i, 'T1000', 1.80], [/t800/i, 'T800S', 1.80], [/t700/i, 'T700S', 1.80], [/t300/i, 'T300', 1.76], [/im7\b/i, 'IM7', 1.78], [/im10/i, 'IM10', 1.79], [/as4/i, 'AS4', 1.79], [/hts ?40|hts\b/i, 'HTS40', 1.77], [/sts ?40/i, 'STS40', 1.78], [/tr ?50s/i, 'TR50S', 1.82], [/tr ?30s/i, 'TR30S', 1.79], [/m46j/i, 'M46J', 1.84], [/m55j/i, 'M55J', 1.91], [/m40j/i, 'M40J', 1.77], [/s-?glass|s2-?glass/i, 'S-glass', 2.46], [/e-?glass|glass fib/i, 'E-glass', 2.58], [/aramid|kevlar|twaron/i, 'Aramid', 1.44], [/basalt/i, 'Basalt', 2.65], [/carbon/i, 'Carbon (standard modulus)', 1.78]];
const FORMS = [[/\bud\b|unidirectional|uni-directional/i, 'UD tape'], [/2\s*x\s*2 twill|2x2|twill/i, 'Twill'], [/plain( weave)?/i, 'Plain weave'], [/satin|5hs|8hs|4hs/i, 'Satin'], [/ncf|non[- ]crimp|biaxial|multiaxial/i, 'NCF'], [/qiso|quasi/i, 'Quasi-isotropic fabric']];
const CHEMS = [[/cyanoacrylate|instant adhesive|super ?glue/i, 'Cyanoacrylate'], [/methacrylate|\bmma\b|acrylic/i, 'Methacrylate (MMA)'], [/polyurethane|\bpu\b|urethane/i, 'Polyurethane'], [/silicone/i, 'Silicone'], [/epoxy|epoxide/i, 'Epoxy'], [/anaerobic/i, 'Anaerobic'], [/bismaleimide|\bbmi\b/i, 'BMI'], [/cyanate ester/i, 'Cyanate ester'], [/phenolic/i, 'Phenolic']];

const tempIn = t => { const m = /(-?\d+(?:\.\d+)?)\s*(°|º|deg)\s*([CF])\b/i.exec(t) || /\b(?:at|@)\s*(-?\d+)\s*([CF])\b/i.exec(t); if (!m) return null; const v = +m[1], u = (m[3] || m[2]).toUpperCase(); return u === 'F' ? F2C(v) : v; };
const dirIn = t => /\b90\s*°|\b90 ?deg|transverse|weft|\b90\b(?=\s*\|)/i.test(t) ? 90 : /(^|[^0-9.])0\s*°|\b0 ?deg|longitudinal|warp|\b0°/i.test(t) ? 0 : null;

// find value tokens in a line: [{v, v2, unit, cmp, raw, cell}] (cell = index of the " | " cell)
const UNIT_ONLY = new RegExp('^\\(?\\s*' + UNIT_RX.source.replace('(?![a-z0-9²])', '') + '\\s*\\)?\\s*:?$', 'i');
function tokens(line) {
  const out = [], cells = line.split(' | ');
  cells.forEach((cell, ci) => {
    NUM.lastIndex = 0; let m;
    while ((m = NUM.exec(cell))) {
      const start = m.index + (m[0].length - m[0].trimStart().length), before = cell.slice(0, start), rest = cell.slice(m.index + m[0].length);
      if (/[a-z]$/i.test(before) && !/[°º]$/.test(before)) continue;                       // part of a code like D3039, T300, CP50
      if (/(iso|astm|din|en|bs|sae|ams|ipc|mil|tm|no\.?)[\s-]*[a-z]?\s*-?$/i.test(before.slice(-9))) continue; // standard numbers
      if (/[×x]\s*$/.test(before) || /^\s*[×x]\s*10/.test(rest) || /^\s*-0?\d\b/.test(rest) && /10$/.test(m[2])) continue; // 98×10-06
      if (/\(\s*[≥≤<>~]?\s*$/.test(before) && /^\s*\)/.test(rest)) continue;                // (2,900): imperial duplicate in brackets
      const um = /^\s*([^\s|,;)(]*(?:\s(?:width|mm))?)/.exec(rest), ux = UNIT_RX.exec((um && um[1]) || '');
      let unit = ux && um[1].toLowerCase().startsWith(ux[1].toLowerCase()) ? ux[1] : '';
      if (!unit && /^[a-z]/.test(rest)) continue;                                             // 100g, 12k
      if (!unit) { const ub = new RegExp('(' + UNIT_RX.source.replace('(?![a-z0-9²])', '') + ')\\s*[≥≤<>~]?\\s*$', 'i').exec(before); if (ub && !/\d$/.test(before.slice(0, ub.index).trim())) unit = ub[1]; }
      if (!unit && ci > 0 && UNIT_ONLY.test(cells[ci - 1].trim())) unit = cells[ci - 1].trim().replace(/[():]/g, '').trim();
      out.push({ v: toN(m[2]), v2: m[3] != null ? toN(m[3]) : null, unit, cmp: m[1], raw: m[0].trim() + (unit ? ' ' + unit : ''), cell: ci, before });
    }
  });
  return out;
}
const unitInLabel = t => {
  for (const m of t.matchAll(/\(([^)]*)\)/g)) if (UNIT_ONLY.test(m[1].trim())) return m[1].trim();
  const parts = t.split(/,|\s-\s/).map(x => x.replace(/:$/, '').trim()), last = parts[parts.length - 1];
  return parts.length > 1 && UNIT_ONLY.test(last) ? last : '';
};
const lineTemp = t => { const m = /tested at\s*(-?\d+)\s*(°|º)?\s*([CF])/i.exec(t); if (m) return m[3].toUpperCase() === 'F' ? F2C(+m[1]) : +m[1]; return tempIn(t.replace(/cur(e|ed|ing)[^,;|.]*?-?\d+\s*(°|º)\s*[CF]/ig, '')); };
const isHeading = t => !/\d/.test(t) && t.split(' ').length <= 7 && /propert|characteristic|information|performance|resistance|storage|handling|electrical|thermal|directions|physical|general|cure speed|chemical|health|safety|description|features|viscosity|instructions/i.test(t);

function extract(lines, kind) {
  const PROPS = kind === 'ply' ? PLY_PROPS : ADH_PROPS, cands = Object.fromEntries(PROPS.map(p => [p.key, []]));
  let ctx = null, ctxAt = -99, ctxUnit = '', temp = null, tempAt = -99, dir = null, dirAt = -99, cond = '', condAt = -99, header = null;
  lines.forEach((line, i) => {
    const cells = line.split(' | ');
    if (isHeading(line)) { ctx = null; }
    const tl = /(tested at|temperature|test temp)\s*:?\s*(-?\d+)\s*(°|º)\s*([CF])/i.exec(line); if (tl) { temp = tl[4].toUpperCase() === 'F' ? F2C(+tl[2]) : +tl[2]; tempAt = i; }
    const cd = /\b(RTD|ETD|ETW|CTD|RTW)\b/.exec(line); if (cd) { cond = cd[1]; condAt = i; }
    const d = dirIn(cells[0]); if (d != null) { dir = d; dirAt = i; }
    if (/^(property|test|attribute|substrate|time|temperature)\b/i.test(cells[0]) && cells.length > 2) header = { cells, at: i };
    const labelProps = PROPS.filter(p => p.re.test(line) && !(p.not && p.not.test(line)));
    const labelCell = labelProps.length ? (cells.find(c => labelProps.some(p => p.re.test(c))) || cells[0]) : '';
    if (labelProps.length) { ctx = labelProps; ctxAt = i; ctxUnit = unitInLabel(labelCell); }
    const otherKey = !labelProps.length && /^[A-Za-z][^:|]{2,40}:\s*\S/.test(cells[0]);
    const props = labelProps.length ? labelProps : (i - ctxAt <= 14 && ctx && (!otherKey || (i - ctxAt <= 2 && /^cur/i.test(cells[0]))) ? ctx.filter(p => p.cls !== 'temp' || i - ctxAt <= 2) : []);
    if (!props.length) return;
    const nums = tokens(line), lt = lineTemp(line), lineDir = dirIn(line) ?? (i - dirAt <= 3 ? dir : null);
    const nextUnit = UNIT_ONLY.test((lines[i + 1] || '').trim()) ? lines[i + 1].trim() : '';
    for (const p of props) {
      if (p.not && p.not.test(line)) continue;
      if (p.dir != null && lineDir !== p.dir && !(p.dir === 0 && lineDir == null && kind === 'ply')) continue;
      const toks = nums.filter(t => !(t.unit && /°|º|deg/.test(t.unit) && p.cls !== 'temp') && !(p.cls === 'temp' && /cur(e|ed|ing)/i.test(t.before.slice(-12))));
      const metric = [];
      for (const t of toks) {
        let unit = t.unit || (labelProps.includes(p) ? unitInLabel(labelCell) : '') || (!labelProps.length ? ctxUnit : '') || nextUnit;
        if (p.cls === 'stress' && /^n\/mm$/i.test(unit) && p.alt) unit = 'MPa';
        if (p.unitless && !unit) unit = 'g/cm³';
        if (p.cls === 'none' && t.unit) continue;
        let v = convert(p.cls, unit, t.v); if (v == null) continue;
        if (t.v2 != null) { const v2 = convert(p.cls, unit, t.v2); if (v2 != null) v = p.pick === 'max' ? Math.max(v, v2) : p.pick === 'min' ? Math.min(v, v2) : (v + v2) / 2; }
        if (!(v >= p.lo && v <= p.hi)) continue;
        if (p.key.startsWith('service') && !(t.v2 != null || /max|up to|min|to\b/i.test(line))) continue;
        metric.push({ t, v, unit });
      }
      const hdr = header && i - header.at < 40 ? header.cells.filter(c => /cure|°c|rtd|etd|temp|value|result/i.test(c)) : [];
      metric.forEach(({ t, v }, k) => {
        const col = metric.length > 1 && hdr.length >= metric.length ? hdr[hdr.length - metric.length + k] : metric.length > 1 ? `value ${k + 1} of ${metric.length}` : '';
        const T = lt ?? (i - tempAt <= 25 ? temp : null), C = /\b(RTD|ETD|ETW)\b/.exec(line)?.[1] || (i - condAt <= 2 ? cond : '');
        const first = cells[0].trim().replace(/^\*\s*/, ''), sub = first.length < 60 && !p.re.test(first) && !/^\d/.test(first) && !UNIT_ONLY.test(first) ? first : '';
        const note = [sub, C, T != null && p.cls !== 'temp' ? `at ${fmt(T, 0)} °C` : '', col, t.cmp ? `value ${t.cmp}${t.v}` : '', t.v2 != null ? `range ${t.v}–${t.v2}` : ''].filter(Boolean).join(', ');
        cands[p.key].push({ v: +v.toPrecision(4), raw: t.raw, line: i, text: line, T, C, sub, note, unitGuess: !t.unit });
      });
    }
  });
  for (const k in cands) { const seen = new Set(); cands[k] = cands[k].filter(c => { const id = c.line + ':' + c.v; if (seen.has(id)) return false; seen.add(id); return true; }); }
  return cands;
}
const isRT = c => c.C === 'RTD' || (c.T == null && !c.C) || (c.T >= 15 && c.T <= 30);
// choose a default for each property and split lap shear into room / low / hot temperature values
function choose(cands, kind, lines) {
  const pick = {};
  const best = (list, score) => list.slice().sort((a, b) => score(b) - score(a))[0];
  for (const [k, list] of Object.entries(cands)) {
    if (!list.length) continue;
    if (k === 'lapShear_MPa') {
      const rt = list.filter(isRT), sub = c => c.sub || (lines[c.line + 1] || '').split(' | ')[0], metal = c => /alumin/i.test(sub(c)) ? 3 : /steel|gbms/i.test(sub(c)) ? 2 : /brass|copper|zinc|metal/i.test(sub(c)) ? 1 : 0, et = c => /etch|abrad|grit|primed|blast/i.test(c.text + ' ' + sub(c)) ? 0.5 : 0;
      if (rt.length) pick.lapShear_MPa = best(rt, c => metal(c) + et(c) - list.indexOf(c) / 1000);
      const low = list.filter(c => c.T != null && c.T <= -20), hot = list.filter(c => c.T != null && c.T >= 60 && !/aged|ageing|aging|after/i.test(c.text));
      if (low.length) pick.lapShearLow_MPa = { ...best(low, c => metal(c) - Math.abs(c.T + 55) / 100), derived: 'low' };
      if (hot.length) pick.lapShearHot_MPa = { ...best(hot, c => metal(c) - Math.abs(c.T - 82) / 100), derived: 'hot' };
      continue;
    }
    if (k === 'peel_Nmm') { const rt = list.filter(isRT); pick[k] = best(rt.length ? rt : list, c => (/alumin|steel|metal/i.test(c.text) ? 1 : 0) + c.v / 100); continue; }
    if (k === 'tgDry_C' || k === 'tg_C') { pick[k] = best(list, c => (/onset|e'|e’|dma/i.test(c.text) ? 2 : 0) + (/dry/i.test(c.text) ? 1 : 0) - (/peak|tan/i.test(c.text) ? 1 : 0) - (/wet/i.test(c.text) ? 3 : 0) - (/hold for|\/min|out life/i.test(c.text) ? 3 : 0)); continue; }
    if (kind === 'ply' && /_MPa$|_GPa$/.test(k)) { pick[k] = best(list, c => (isRT(c) ? 2 : 0) - (c.C === 'ETW' ? 2 : 0) - list.indexOf(c) / 100); continue; }
    if (k === 'workLife_min') { pick[k] = best(list, c => (/100 ?g|work|pot/i.test(c.text) ? 1 : 0) - list.indexOf(c) / 100); continue; }
    pick[k] = list[0];
  }
  return pick;
}
// mix ratio and part densities for two-part adhesives
function mixInfo(lines) {
  const out = { w: null, v: null, rhoA: null, rhoB: null };
  lines.forEach((l, i) => {
    if (!/mix(ing)?\s*ratio/i.test(l)) return;
    const basis = /weight|wt|mass|pbw/i.test(l) ? 'w' : /vol/i.test(l) ? 'v' : null; if (!basis || out[basis]) return;
    const look = [l, lines[i + 1] || '', lines[i + 2] || ''].join(' | ');
    let m = /(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)/.exec(look.replace(/\(\s*[ab]\s*:\s*[ab]\s*\)/i, ''));
    let r = m ? [+m[1], +m[2]] : null;
    if (!r) { const n = tokens(l.replace(/mix(ing)?\s*ratio[^|]*/i, '')).filter(t => !t.unit).map(t => t.v); if (n.length >= 2) r = [n[0], n[1]]; }
    if (!r) return;
    if (/\(\s*b\s*:\s*a\s*\)|hardener\s*:\s*resin|accelerator\s*:\s*base/i.test(l)) r = [r[1], r[0]];
    out[basis] = r;
  });
  // densities: specific gravity / density lines, or "net weight lb/gal" (3M base / accelerator)
  const dens = [];
  lines.forEach(l => {
    if (!/specific gravity|density|net weight/i.test(l) || /fib(re|er)|areal/i.test(l)) return;
    const part = /accelerator|hardener|part b|\bb\b(?= )/i.test(l) ? 'B' : /base|resin|part a/i.test(l) ? 'A' : '';
    const ts = tokens(l).filter(t => !/°|º/.test(t.unit)).map(t => { const v = t.unit ? convert('density', t.unit, t.v2 != null ? (t.v + t.v2) / 2 : t.v) : t.v; return v; }).filter(v => v >= 0.6 && v <= 3);
    if (ts.length >= 2 && !part) { dens.push(['A', ts[0]], ['B', ts[1]]); return; }
    if (ts.length) dens.push([part, ts[0]]);
  });
  out.rhoA = (dens.find(d => d[0] === 'A') || dens[0] || [])[1] || null;
  out.rhoB = (dens.find(d => d[0] === 'B') || dens.find(d => d !== dens[0]) || [])[1] || null;
  return out;
}
function docInfo(lines, title, kind) {
  const all = lines.join('\n');
  const brand = (BRANDS.find(([rx]) => rx.test(title + '\n' + all.slice(0, 4000))) || [])[1] || '';
  const mr = /(?:last revision date|revision date|revised|revision|rev\.?|issue date|date)\s*:?\s*([0-9]{1,2}(?:st|nd|rd|th)?\s+[a-z]+\s+\d{4}|[a-z]+,?\s+\d{4}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2})/i.exec(all);
  const rev = mr ? mr[1] : ((/\b(january|february|march|april|may|june|july|august|september|october|november|december),?\s+\d{4}\b/i.exec(all) || /_(\d{4}-\d{2}-\d{2})\b/.exec(all) || [])[0] || '').replace(/^_/, '');
  const head = all.slice(0, 3000), chem = (CHEMS.map(([rx, n]) => [n, (rx.test(title) ? 10 : 0) + (head.match(new RegExp(rx.source, 'gi')) || []).length]).sort((a, b) => b[1] - a[1]).find(c => c[1] > 0) || [])[0] || '';
  const clean = t => t.replace(/[™®]/g, '').replace(/\s+/g, ' ').trim();
  const generic = /^(technical data ?sheet|product data sheet|technical datasheet|advanced materials|data sheet|tds|scotch\s*-?\s*w\s*el\s*d)$/i;
  const brandRx = (BRANDS.find(([, n]) => n === brand) || [])[0];
  const named = lines.slice(0, 40).filter(l => l.length < 80 && /\d/.test(l) && !/date|revision|supersed|page|www|tel\b|@|issue|\bunit\b/i.test(l) && (brandRx ? brandRx.test(l) : true) && /[A-Za-z]{2}/.test(l));
  let product = !generic.test(clean(title)) && clean(title).length > 2 ? clean(title) : named.length ? clean(named[0].split(' | ')[0]) : '';
  if (product.length > 70) product = product.slice(0, 70);
  const out = { brand, rev, chem, product };
  if (kind === 'ply') {
    out.fibre = FIBRES.find(([rx]) => rx.test(all)) || null;
    out.form = (FORMS.find(([rx]) => rx.test(all)) || [])[1] || '';
    const fa = /(\d{2,4})\s*(?:gsm|g\/m²|g\/m2)/i.exec(all), rc = /(\d{2}(?:\.\d)?)\s*%\s*(?:rc|rw|resin)/i.exec(all) || /resin content[^0-9]{0,20}(\d{2}(?:\.\d)?)\s*%/i.exec(all);
    out.fawText = fa ? +fa[1] : null; out.rcText = rc ? +rc[1] : null;
    const cure = lines.find(l => /\d+\s*°\s*C.*\b(for|hold)\b.*\d+\s*(min|hour|hr|h)\b/i.test(l) && l.length < 110) || lines.find(l => /cure[ds]?\b.*\d+\s*°\s*C/i.test(l) && l.length < 110);
    out.cure = cure ? cure.replace(/\s*\|\s*/g, ' ').trim() : '';
  } else {
    out.form = /one[- ]part|1[- ]part|single[- ]component|one[- ]component/i.test(all) ? '1-part' : /two[- ]part|2[- ]part|two[- ]component|2k\b|resin\s*(&|and)\s*hardener|part a/i.test(all) ? '2-part' : '';
  }
  return out;
}
function analyse(lines, title, kind) {
  const cands = extract(lines, kind), pick = choose(cands, kind, lines), info = docInfo(lines, title || '', kind);
  if (kind === 'adh') info.mix = mixInfo(lines);
  return { cands, pick, info, lines };
}


// =====================================================================
// AI reading with the user's own key (bring your own key). The key stays in this browser's storage and goes only
// to the Anthropic API, straight from the device. The AI returns values in the app's units; they still go to the check screen.
// =====================================================================
const AI_KEY = 'ai.key', AI_MODEL = 'claude-opus-5-5';
const aiKey = () => store.get(AI_KEY, '');
let sdk = null;
async function aiClient() {
  if (!sdk) sdk = (await import('./vendor/anthropic/anthropic.min.mjs')).default;
  // browser use is opt-in in the SDK because a key in a web page can be read by that page; here it is the user's own key on their own device
  return new sdk({ apiKey: aiKey(), dangerouslyAllowBrowser: true, maxRetries: 2 });
}
function aiError(e) {
  const st = e?.status;
  if (st === 401) return 'The API key was not accepted. Check it in AI settings.';
  if (st === 403) return 'This key is not allowed to use that model or feature.';
  if (st === 429) return 'Rate limit or spending limit reached on your API account. Wait a moment, or check your limits in the Claude Console.';
  if (st === 413) return 'The file is too big to send. Try pasting the text of the property pages instead.';
  if (st >= 500) return 'The AI service is busy or having a problem. Try again in a minute.';
  if (e?.name === 'APIConnectionError' || /fetch|network/i.test(e?.message || '')) return 'Could not reach the AI service: check the internet connection.';
  return e?.message || String(e);
}
async function aiTest() {
  const c = await aiClient(); await c.models.list({ limit: 1 }); return true;
}
const NUMN = { type: ['number', 'null'] }, STR = { type: 'string' };
function aiSchema(k) {
  const PROPS = k === 'ply' ? PLY_PROPS : ADH_PROPS;
  const doc = k === 'ply' ? ['supplier', 'product', 'fibre', 'form', 'cure', 'revision'] : ['brand', 'product', 'chemistry', 'form', 'revision'];
  const sc = { type: 'object', additionalProperties: false, required: ['document', 'properties'], properties: {
    document: { type: 'object', additionalProperties: false, required: doc, properties: Object.fromEntries(doc.map(d => [d, STR])) },
    properties: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['key', 'value', 'conditions', 'quote'], properties: {
      key: { type: 'string', enum: PROPS.map(p => p.key) }, value: { type: 'number' }, conditions: STR, quote: STR } } },
  } };
  if (k === 'adh') { sc.required.push('mix'); sc.properties.mix = { type: 'object', additionalProperties: false, required: ['basis', 'a', 'b', 'densityA', 'densityB'],
    properties: { basis: { type: 'string', enum: ['volume', 'weight', 'none'] }, a: NUMN, b: NUMN, densityA: NUMN, densityB: NUMN } }; }
  return sc;
}
function aiPrompt(k) {
  const PROPS = k === 'ply' ? PLY_PROPS : ADH_PROPS;
  return [`Read this technical data sheet for ${k === 'ply' ? 'a prepreg (fibre reinforced resin)' : 'an adhesive'} and pull out the values below.`,
    'Report each value in the unit shown, converting if the sheet uses another unit (psi, ksi, °F, lb/in, hours, oz/yd² and so on). Give a single number: for a range give the typical or mid value and say so in the conditions.',
    ...PROPS.map(p => `- ${p.key}: ${p.name}${UNIT_OF[p.cls] ? ` (${UNIT_OF[p.cls]})` : ''}`),
    'Only include a property if the sheet states it; never estimate or use typical values from elsewhere. If a property is given several times (different temperatures, substrates or cure cycles), include the one at room temperature on the most common substrate or standard cure, and mention the alternatives briefly in its conditions.',
    k === 'ply' ? 'Lamina values (E1, E2, G12, ν12, Xt, Yt, Xc, Yc, S12) must be unidirectional lamina properties at 0° or 90°, not open-hole, flexural, interlaminar or laminate values. Use dry room-temperature (RTD) values.' : 'For the mix ratio give part A : part B by volume or by weight as the sheet gives it (prefer volume if both), with part densities in g/cm³ if stated; basis "none" for a one-part adhesive.',
    'conditions: test method, temperature, substrate, cure or other notes in a few words (empty if none). quote: a short exact piece of the sheet text the value came from, copied verbatim, so the user can find it.',
    'document: the names as printed; empty strings for anything not given. form is ' + (k === 'ply' ? 'the reinforcement form, e.g. UD tape or 2x2 twill.' : '"1-part" or "2-part".')].join('\n');
}
// src: { pdf: base64 } or { text }
async function aiRead(src, k, onStatus) {
  const c = await aiClient();
  const content = [src.pdf ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: src.pdf } } : { type: 'text', text: `<datasheet>\n${src.text}\n</datasheet>` }, { type: 'text', text: aiPrompt(k) }];
  onStatus?.('Sending to the AI…');
  const stream = c.beta.messages.stream({
    model: AI_MODEL, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    system: 'You extract engineering property values from manufacturer data sheets for an engineer, who checks every value before use. Be exact and never invent values.',
    output_config: { format: { type: 'json_schema', schema: aiSchema(k) } },
    messages: [{ role: 'user', content }],
  });
  let n = 0; stream.on('text', () => { if (++n % 20 === 0) onStatus?.('The AI is reading the sheet…'); });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'refusal') throw new Error('The AI declined to read this document.');
  if (msg.stop_reason === 'max_tokens') throw new Error('The answer was cut off. Try pasting just the property tables.');
  const txt = msg.content.filter(x => x.type === 'text').map(x => x.text).join('');
  let out; try { out = JSON.parse(txt); } catch { throw new Error('The AI reply could not be read. Try again.'); }
  out.model = msg.model; out.usage = msg.usage;
  return out;
}
function bytesToB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }

// settings panel: enter, test, remove the key
function aiPanel(onChange) {
  const box = el('details', { class: 'ti-ai' });
  const draw = (said = '') => {
    const has = !!aiKey(), key = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: 'sk-ant-…', class: 'ti-key', 'aria-label': 'Anthropic API key' });
    const msg = el('p', { class: 'hint', text: said });
    box.className = 'ti-ai' + (has ? ' on' : '');
    box.replaceChildren(el('summary', {}, el('b', { text: 'AI reading (your own API key)' }), el('span', { class: 'hint', text: has ? ` · key saved ••••${aiKey().slice(-4)}` : ' · off' })),
      note('Optional. With your own Anthropic API key the AI can read the data sheet, including scanned PDFs, and suggest values for the check screen. When you tap "Read with AI" the PDF or text is sent from this device straight to Anthropic and charged to your API account. Nothing goes to the app’s author. The key is kept only in this browser on this device.'),
      has ? el('div', { class: 'ti-row' }, b('Test key', async () => { msg.textContent = 'Testing…'; try { await aiTest(); msg.textContent = '✓ The key works.'; } catch (e) { msg.textContent = aiError(e); } }),
        b('Remove key', () => { if (!confirm('Remove the API key from this device?')) return; store.set(AI_KEY, ''); draw(); onChange?.(); }, 'ti-del'), msg)
        : el('div', {}, el('div', { class: 'ti-row' }, key, b('Save on this device', async () => {
          const v = key.value.trim(); if (!v) return;
          if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(v)) { msg.textContent = 'That does not look like an Anthropic API key (it starts with sk-ant-).'; return; }
          store.set(AI_KEY, v); msg.textContent = 'Checking the key…';
          try { await aiTest(); draw('✓ Key saved and working.'); }
          catch (e) { if (e?.status === 401) { store.set(AI_KEY, ''); draw('Not saved: ' + aiError(e)); } else draw('Saved, but the check failed: ' + aiError(e)); }
          onChange?.();
        }, 'primary')), el('ol', { class: 'ti-steps' },
          el('li', {}, 'Get a key: ', el('a', { href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noopener noreferrer', text: 'Claude Console → API keys' }), '. Setting a monthly spend limit on the account is a good idea.'),
          el('li', { text: 'Paste it above and tap “Save on this device”: the app checks it with a small free request (it lists the models, which uses no tokens).' }),
          el('li', { text: 'Open a data sheet, then tap “✦ Read with AI” on the check screen.' })), msg));
  };
  draw();
  return box;
}

// =====================================================================
// Import dialog: choose a file or paste text → check screen → save into the library (values only, never the PDF)
// =====================================================================
const UNIT_OF = { stress: 'MPa', modulus: 'GPa', peel: 'N/mm', pct: '%', temp: '°C', minutes: 'min', hours: 'h', days: 'days', months: 'months', gsm: 'gsm', mm: 'mm', density: 'g/cm³', none: '' };
const LAMINA = ['E1_GPa', 'E2_GPa', 'G12_GPa', 'v12', 'Xt_MPa', 'Xc_MPa', 'Yt_MPa', 'Yc_MPa', 'S12_MPa'];
const FIBRE_DOM = ['E1_GPa', 'Xt_MPa', 'Xc_MPa'];
const saved = kind => store.get(kind === 'ply' ? 'tds.ply' : 'tds.adh', []);
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const b = (t, f, cls = '', title) => el('button', { class: 'sk-btn ' + cls, type: 'button', text: t, title: title || t, onclick: f });
const inp = (v, o = {}) => el('input', { type: 'text', value: v ?? '', ...o });
const nin = (v, o = {}) => el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: v ?? '', ...o });

const body = el('div', { class: 'ti-body' });
const titleEl = el('b', { class: 'ti-title', text: 'Import a data sheet' });
const dlg = el('dialog', { id: 'tds-import', class: 'sk-dialog ti-dialog' },
  el('div', { class: 'sk-top' }, b('Close', () => dlg.close(), 'ti-close'), titleEl, el('div', { class: 'sk-spacer' }), el('span', { class: 'ti-actions' })), body);
document.body.append(dlg);
const actions = dlg.querySelector('.ti-actions');
let kind = 'adh', fileName = '', lastSrc = null; // lastSrc: what the AI would read, { pdf } or { text }

function openImport(k) { kind = k || kind; showStart(); if (!dlg.open) dlg.showModal(); }
function showStart(msg) {
  titleEl.textContent = 'Import a data sheet'; actions.replaceChildren();
  const fileIn = el('input', { type: 'file', accept: 'application/pdf,.pdf,text/plain,.txt', hidden: true, onchange: () => fileIn.files[0] && readFile(fileIn.files[0]) });
  const ta = el('textarea', { class: 'ti-paste', rows: 10, placeholder: 'Or paste the data sheet text here. On iPad, Live Text can copy text from a photo of a printed sheet.' });
  const kinds = el('div', { class: 'chips' }, [['adh', 'Adhesive'], ['ply', 'Prepreg']].map(([v, t]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(kind === v), text: t,
    onclick: e => { kind = v; [...e.currentTarget.parentNode.children].forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget))); renderSaved(); } })));
  const list = el('div', { class: 'ti-saved' });
  function renderSaved() {
    const L = saved(kind);
    list.replaceChildren(el('h3', { class: 'sy-sub', text: `Imported ${kind === 'ply' ? 'prepregs' : 'adhesives'} (${L.length})` }),
      L.length ? el('ul', { class: 'ti-list' }, L.map(x => el('li', {}, el('div', {}, el('b', { text: kind === 'ply' ? `${x.supplier} ${x.resinSystem}` : `${x.brand} ${x.product}` }),
        el('div', { class: 'meta', text: `${x.importedFrom || 'pasted text'} · imported ${x.importedOn}${kind === 'ply' && x.status !== 'complete' ? ' · lamina data incomplete, not in the ply builder' : ''}` })),
        b('Delete', () => { if (!confirm('Delete this imported entry?')) return; store.set(kind === 'ply' ? 'tds.ply' : 'tds.adh', saved(kind).filter(y => y.id !== x.id)); window.CMS.materials?.reload(); renderSaved(); }, 'ti-del')))) :
        el('p', { class: 'note', text: 'Nothing imported yet.' }));
  }
  renderSaved();
  body.replaceChildren(el('div', { class: 'ti-start' },
    el('p', { class: 'note', text: 'The app reads the data sheet on this iPad: nothing is uploaded unless you choose “Read with AI”. It suggests values with their units and test conditions, then you check each one before it goes into your library. Only the values are kept, not the file.' }),
    msg ? el('p', { class: 'th-verdict warn', text: msg }) : null,
    el('h3', { class: 'sy-sub', text: 'What is it?' }), kinds,
    el('h3', { class: 'sy-sub', text: 'Data sheet' }),
    el('div', { class: 'ti-row' }, b('Choose PDF…', () => fileIn.click(), 'primary'), fileIn, el('span', { class: 'hint', text: 'Text-based PDFs work best; scanned images have no text to read.' })),
    ta, el('div', { class: 'ti-row' }, b('Read pasted text', () => { if (!ta.value.trim()) return; fileName = ''; lastSrc = { text: ta.value }; review(ta.value.split(/\r?\n/).map(l => l.replace(/\t+/g, ' | ').trim()).filter(Boolean), '', ''); }, 'primary')),
    aiPanel(), list));
}
async function readFile(f) {
  fileName = f.name;
  body.replaceChildren(el('div', { class: 'ti-start' }, el('p', { class: 'note', text: `Reading ${f.name}…` })));
  try {
    if (/\.txt$/i.test(f.name) || f.type === 'text/plain') { const t = await f.text(); lastSrc = { text: t }; review(t.split(/\r?\n/).filter(l => l.trim()), '', f.name); return; }
    const buf = await f.arrayBuffer(); lastSrc = { pdf: bytesToB64(new Uint8Array(buf)) }; // copied before pdf.js takes the buffer
    const r = await pdfText(buf);
    if (r.lines.length < 5) {
      if (aiKey()) { runAi([], r.title, f.name); return; } // a scan: the AI can read the page images
      showStart('No text found in that PDF: it is probably a scan. Try Live Text on the iPad and paste the text instead, or add your own API key under AI reading so the AI can read the scan.'); return;
    }
    review(r.lines, r.title, f.name);
  } catch (e) { showStart('Could not read that file: ' + e.message); }
}

async function runAi(lines, title, fname) {
  if (!lastSrc) return;
  const st = el('p', { class: 'note', text: 'Starting…' });
  actions.replaceChildren();
  body.replaceChildren(el('div', { class: 'ti-start' }, el('h3', { class: 'sy-sub', text: 'Reading with AI' }), st,
    el('p', { class: 'hint', text: 'This usually takes under a minute. The sheet goes from this device to Anthropic using your key.' })));
  try {
    const ai = await aiRead(lastSrc, kind, t => { st.textContent = t; });
    if (!lines.length) lines = ai.properties.map(p => p.quote).filter(Boolean); // a scan: the quotes are the only text there is
    review(lines, title, fname, ai);
  } catch (e) {
    if (lines.length) { review(lines, title, fname); body.querySelector('.ti-form')?.prepend(el('p', { class: 'th-verdict bad', text: 'AI reading failed: ' + aiError(e) })); }
    else showStart('AI reading failed: ' + aiError(e));
  }
}

// find the line a quote came from (whitespace and case ignored), else the first line holding the number
function lineOf(lines, quote, v) {
  const nz = t => String(t).toLowerCase().replace(/\s+/g, ' ').trim(), q = nz(quote || '');
  if (q.length > 3) { let i = lines.findIndex(l => nz(l).includes(q)); if (i >= 0) return i; const part = q.slice(0, 24); i = lines.findIndex(l => nz(l).includes(part)); if (i >= 0) return i; }
  const ns = String(v); return Math.max(-1, lines.findIndex(l => l.includes(ns)));
}

// ---------- check screen ----------
function review(lines, title, fname, ai) {
  const A = analyse(lines, title, kind), PROPS = kind === 'ply' ? PLY_PROPS : ADH_PROPS, I = A.info;
  if (ai) { // AI values go first in each list and become the pick; the app's own finds stay as alternatives
    for (const q of ai.properties || []) {
      if (!PROPS.some(p => p.key === q.key) || !Number.isFinite(q.value) || A.cands[q.key]?.some(c => c.ai)) continue;
      const c = { v: q.value, note: ['AI', q.conditions].filter(Boolean).join(': '), line: lineOf(lines, q.quote, q.value), ai: true, quote: q.quote };
      A.cands[q.key] = [c, ...(A.cands[q.key] || [])]; A.pick[q.key] = c;
    }
    const d = ai.document || {}, set = (k, v) => { if (v && String(v).trim()) I[k] = String(v).trim(); };
    if (kind === 'ply') { set('brand', d.supplier); set('product', d.product); set('form', d.form); set('cure', d.cure); set('rev', d.revision); if (d.fibre) { const f = FIBRES.find(x => x[0].test(d.fibre)); I.fibre = [null, d.fibre, f ? f[2] : (I.fibre?.[2] ?? '')]; } }
    else { set('brand', d.brand); set('product', d.product); set('chem', d.chemistry); set('form', d.form); set('rev', d.revision);
      const m = ai.mix; if (m && m.basis !== 'none' && m.a > 0 && m.b > 0) { const k = m.basis === 'weight' ? 'w' : 'v'; I.mix = { ...(I.mix || {}), [k]: [m.a, m.b], rhoA: m.densityA ?? I.mix?.rhoA, rhoB: m.densityB ?? I.mix?.rhoB }; if (k === 'v') delete I.mix.w; else delete I.mix.v; }
      else if (m && m.basis === 'none') I.form = I.form || '1-part'; }
  }
  titleEl.textContent = 'Check the values';
  const textPane = el('div', { class: 'ti-text no-swipe' }, lines.map((l, i) => el('div', { class: 'ti-line', 'data-i': i, text: l })));
  const show = i => { textPane.querySelectorAll('.ti-line.hl').forEach(x => x.classList.remove('hl')); const n = textPane.children[i]; if (n) { n.classList.add('hl'); textPane.scrollTo({ top: n.offsetTop - textPane.clientHeight / 3, behavior: 'smooth' }); } };
  // document fields
  const D = kind === 'ply' ? {
    supplier: inp(I.brand), product: inp(I.brand && I.product.toLowerCase().startsWith(I.brand.toLowerCase() + ' ') ? I.product.slice(I.brand.length + 1) : I.product), fibre: inp(I.fibre ? I.fibre[1] : ''), rhof: nin(I.fibre ? I.fibre[2] : ''), form: inp(I.form), cure: inp(I.cure), rev: inp(I.rev),
  } : {
    brand: inp(I.brand), product: inp(I.product), chem: inp(I.chem), form: inp(I.form), rev: inp(I.rev),
  };
  const docFields = kind === 'ply' ? [field('Supplier', D.supplier), field('Resin system / product', D.product), field('Fibre', D.fibre, 'grade, e.g. T700S'), field('Fibre density (g/cm³)', D.rhof, 'typical for the grade; often not in the prepreg TDS'),
    field('Form', D.form, 'UD tape, Twill…'), field('Cure', D.cure), field('Revision / date', D.rev)]
    : [field('Brand', D.brand), field('Product', D.product), field('Chemistry', D.chem), field('Form', D.form, '1-part or 2-part'), field('Revision / date', D.rev)];
  // property rows
  const rows = PROPS.map(p => {
    const list = A.cands[p.key] || [], pk = A.pick[p.key];
    let v0 = pk ? pk.v : null;
    if (kind === 'ply' && p.key === 'faw_gsm' && v0 == null) v0 = I.fawText; if (kind === 'ply' && p.key === 'resinContent_wt_pct' && v0 == null) v0 = I.rcText;
    const on = el('input', { type: 'checkbox', checked: v0 != null, 'aria-label': `Include ${p.name}` });
    const val = nin(v0, { 'aria-label': p.name, oninput: () => { on.checked = val.value !== ''; } });
    const condOf = c => c.ai ? [c.note.replace(/^AI:? ?/, ''), 'from TDS, read by AI'].filter(Boolean).join(', ') : [c.note, 'from TDS'].filter(Boolean).join(', ');
    const cond = inp(pk ? condOf(pk) : '', { placeholder: 'test conditions', class: 'ti-cond' });
    const pickSel = list.length > 1 ? el('select', { class: 'ti-pick', 'aria-label': `Other values for ${p.name}`, onchange: () => { const c = list[+pickSel.value]; val.value = c.v; on.checked = true; cond.value = condOf(c); show(c.line); } },
      list.slice(0, 40).map((c, i) => el('option', { value: i, selected: c === pk ? true : null, text: `${c.ai ? '✦ ' : ''}${fmt(c.v)} ${UNIT_OF[p.cls]}${c.note ? ' · ' + c.note : ''}`.slice(0, 90) }))) : null;
    const srcBtn = pk && pk.line >= 0 ? el('button', { class: 'ti-src', type: 'button', title: 'Show in the text', text: '¶', onclick: () => show(pickSel ? list[+pickSel.value].line : pk.line) }) : null;
    val.addEventListener('focus', () => { const c = pickSel ? list[+pickSel.value] : pk; if (c) show(c.line); });
    const row = el('div', { class: 'ti-prop' + (v0 == null ? ' missing' : '') }, el('label', { class: 'ti-name' }, on, el('span', { text: p.name })),
      el('div', { class: 'ti-val' }, val, el('small', { text: UNIT_OF[p.cls] }), srcBtn),
      el('div', { class: 'ti-meta' }, pickSel || el('span', { class: 'hint', text: list.length ? (pk?.ai ? `AI: “${(pk.quote || '').slice(0, 60)}”` : 'one value found') : 'not found: type it if the sheet gives it' }), cond));
    return { p, on, val, cond, row };
  });
  // adhesive extras
  let extra = null, mix = null, fill = null;
  if (kind === 'adh') {
    const M = I.mix || {}, basis = M.v ? 'v' : M.w ? 'w' : 'v', r = M[basis] || [1, 1];
    mix = { basis: el('select', {}, ...[['v', 'by volume'], ['w', 'by weight']].map(([v, t]) => el('option', { value: v, text: t, selected: v === basis ? true : null }))),
      a: nin(r[0]), b: nin(r[1]), ra: nin(M.rhoA), rb: nin(M.rhoB), on: el('input', { type: 'checkbox', checked: I.form !== '1-part' }) };
    mix.basis.onchange = () => { const q = M[mix.basis.value]; if (q) { mix.a.value = q[0]; mix.b.value = q[1]; } };
    extra = el('div', {}, el('h3', { class: 'sy-sub', text: 'Mix ratio (for the mix calculator)' }), el('label', { class: 'toggle' }, mix.on, ' Two-part: save the mix ratio'),
      controls(field('Ratio basis', mix.basis), field('Part A', mix.a), field('Part B', mix.b), field('Density A (g/cm³)', mix.ra), field('Density B (g/cm³)', mix.rb)),
      M.w && M.v ? note(`The sheet gives both: ${M.w.join(':')} by weight and ${M.v.join(':')} by volume.`) : null);
  } else {
    const lib = (window.CMS.materials?.plies() || []).filter(p => p.status === 'complete' && !p.imported && !p.custom);
    fill = { on: el('input', { type: 'checkbox' }), ref: el('select', {}, lib.map(p => el('option', { value: p.id, text: `${p.supplier} ${p.resinSystem} · ${p.reinforcement.fibre} ${p.reinforcement.form}` }))), lib };
    extra = el('div', {}, el('h3', { class: 'sy-sub', text: 'Missing lamina values' }),
      note('The ply builder needs E1, E2, G12, ν12 and the five strengths. If the sheet leaves some out you can fill them from a library ply: fibre-dominated values (E1, Xt, Xc) are scaled by fibre volume, the rest are copied. Filled values are marked as estimates.'),
      el('label', { class: 'toggle' }, fill.on, ' Fill missing values from'), fill.ref);
  }
  const count = el('span', { class: 'hint' });
  const recount = () => { const n = rows.filter(r => r.on.checked && r.val.value !== '').length; count.textContent = `${n} of ${rows.length} values ticked`; };
  rows.forEach(r => { r.on.addEventListener('change', recount); r.val.addEventListener('input', recount); }); recount();
  const aiBtn = lastSrc ? b(ai ? '✦ Read again with AI' : '✦ Read with AI', () => { if (!aiKey()) { showStart('Add your Anthropic API key under “AI reading” first.'); setTimeout(() => body.querySelector('.ti-ai')?.setAttribute('open', ''), 0); return; } runAi(lines, title, fname); }, '', 'Send this sheet to the AI with your own API key') : null;
  actions.replaceChildren(b('‹ Back', () => showStart()), aiBtn || '', b('Save to library', () => save(), 'primary'));
  body.replaceChildren(el('div', { class: 'ti-check' },
    el('div', { class: 'ti-form' },
      el('p', { class: 'th-verdict warn', text: 'Suggested values, not verified. Check each one against the sheet: tap ¶ to see where it came from. Untick anything wrong or not relevant.' }),
      ai ? el('p', { class: 'note ti-aiinfo', text: `✦ Values marked AI were read by the AI (${ai.model || AI_MODEL}) with your key${ai.usage ? `: ${ai.usage.input_tokens + (ai.usage.output_tokens || 0)} tokens` : ''}. The AI can misread tables or units: check them as carefully as the others. The app’s own finds are still in each list.` }) : null,
      el('h3', { class: 'sy-sub', text: fname ? `Document: ${fname}` : 'Document' }), controls(...docFields),
      el('div', { class: 'ti-head' }, el('h3', { class: 'sy-sub', text: 'Properties' }), count), ...rows.map(r => r.row), extra),
    el('div', { class: 'ti-pane' }, el('div', { class: 'ti-pane-head' }, el('b', { text: 'Text read from the sheet' }), el('span', { class: 'hint', text: `${lines.length} lines` })), textPane)));

  function save() {
    const id = 'tds-' + Date.now().toString(36), src = { title: fname || 'Pasted text', revision: D.rev.value || 'no revision given', host: `Your file, imported ${today()} · not verified` };
    const got = {}; rows.forEach(r => { if (r.on.checked && r.val.value !== '' && isFinite(+r.val.value)) got[r.p.key] = { value: +r.val.value, unit: UNIT_OF[r.p.cls] === '°C' ? '°C' : UNIT_OF[r.p.cls], conditions: r.cond.value, source: id }; });
    if (!Object.keys(got).length) { alert('Tick at least one value.'); return; }
    let rec;
    if (kind === 'adh') {
      const ratio = mix.on.checked && +mix.a.value > 0 && +mix.b.value > 0 ? { basis: mix.basis.value, a: +mix.a.value, b: +mix.b.value, rhoA: +mix.ra.value || null, rhoB: +mix.rb.value || null } : null;
      const form = (D.form.value || (ratio ? '2-part' : '1-part')) + (ratio ? ` ${fmt(ratio.a)}:${fmt(ratio.b)} by ${ratio.basis === 'w' ? 'weight' : 'volume'}` : '');
      rec = { id, brand: D.brand.value || 'Unknown', series: '', product: D.product.value || fname || 'Imported adhesive', variant: '', chemistry: D.chem.value || 'Unknown', form, status: 'collected', imported: true, mix: ratio,
        notes: 'Imported from your data sheet on this iPad. Values were picked automatically and checked by you: they are not verified by the app.', properties: got };
    } else {
      const P = k => got[k]?.value ?? null, lam = Object.fromEntries(LAMINA.map(k => [k, P(k)])), est = [];
      const vf = P('fibreVolume_pct'), faw = P('faw_gsm'), rhof = +D.rhof.value || null, cpt = P('curedPlyThickness_mm');
      const rc = P('resinContent_wt_pct'), rhor = P('resinDensity_gcc') || 1.2;
      const vfCalc = !vf && !cpt && rc && rhof ? +(100 * ((100 - rc) / rhof) / ((100 - rc) / rhof + rc / rhor)).toPrecision(3) : null; // void-free, from resin content
      const vfUse = vf || vfCalc || (faw && rhof && cpt ? faw / (rhof * 1000 * cpt) * 100 : null);
      if (fill.on.checked) {
        const ref = fill.lib.find(p => p.id === fill.ref.value);
        if (ref) { const vr = ref.curedPlyThickness_mm ? ref.reinforcement.faw_gsm / (ref.reinforcement.fibreDensity_gcc * 1000 * ref.curedPlyThickness_mm) * 100 : ref.fibreVolume_pct?.value, k = vfUse && vr ? vfUse / vr : 1;
          for (const key of LAMINA) if (lam[key] == null && ref.lamina[key] != null) { lam[key] = +(ref.lamina[key] * (FIBRE_DOM.includes(key) ? k : 1)).toPrecision(4); est.push(key.split('_')[0]); }
          if (est.length) est.ref = `${ref.supplier} ${ref.resinSystem}${k !== 1 ? `, fibre values ×${fmt(k, 3)}` : ''}`; }
      }
      const complete = LAMINA.every(k => lam[k] != null) && faw && rhof && (vfUse || cpt);
      rec = { id, supplier: D.supplier.value || 'Imported', resinSystem: D.product.value || fname || 'Imported prepreg',
        reinforcement: { fibre: D.fibre.value || 'unknown fibre', form: D.form.value || '', faw_gsm: faw, fibreDensity_gcc: rhof, fibreDensitySource: 'typical value for the grade, entered at import' },
        resinDensity_gcc: P('resinDensity_gcc'), resinContent_wt_pct: P('resinContent_wt_pct'), fibreVolume_pct: vf ? { value: vf, basis: 'normalised' } : vfCalc ? { value: vfCalc, basis: 'calculated' } : null, curedPlyThickness_mm: cpt,
        cure: D.cure.value || 'cure not given', tgDry_C: P('tgDry_C'), lamina: lam, condition: 'RTD, from your data sheet', source: id, imported: true, props: got,
        notes: `Imported from your data sheet on this iPad, not verified by the app.${vfCalc ? ` Fibre volume ${vfCalc}% calculated from ${rc}% resin content (no voids, resin density ${rhor} g/cm³).` : ''}${est.length ? ` Estimated from ${est.ref}: ${est.join(', ')}.` : ''}`, status: complete ? 'complete' : 'incomplete' };
    }
    if (ai && rows.some(r => r.on.checked && r.cond.value.includes('read by AI'))) rec.notes += ' Some values were suggested by AI reading the sheet.';
    rec.importedOn = today(); rec.importedFrom = fname || ''; rec.sourceInfo = src;
    store.set(kind === 'ply' ? 'tds.ply' : 'tds.adh', [...saved(kind), rec]);
    window.CMS.materials?.reload();
    showStart(); body.querySelector('.ti-start').prepend(el('p', { class: 'th-verdict good', text: kind === 'ply' && rec.status !== 'complete' ? `Saved ${rec.supplier} ${rec.resinSystem}. It needs all nine lamina values, FAW, fibre density and Vf or ply thickness before the ply builder can use it.` : `Saved. It is now in your ${kind === 'ply' ? 'prepreg' : 'adhesive'} library under "Mine".` }));
  }
}

window.CMS.tds = { pdfText, analyse, ADH_PROPS, PLY_PROPS, open: openImport, saved, ai: { schema: aiSchema, prompt: aiPrompt, read: aiRead, key: aiKey, lineOf } };
})();
