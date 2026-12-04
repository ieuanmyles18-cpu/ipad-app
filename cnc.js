/* CNC tab (Mechanical): speeds and feeds for milling, ball-nose finishing, drilling, turning and tapping, plus
   cutting power (Kienzle) and machining time. Cutting data are typical starting values for good carbide tooling:
   always check the tool maker's data and adjust on the machine. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

// vc: carbide milling m/min · fz10: feed per tooth for a Ø10 end mill (mm) · kc: specific cutting force kc1.1 (N/mm²) · mc: Kienzle exponent
// dvc, df10: drilling m/min and mm/rev for Ø10 · tvc: turning m/min · hss: allowed with HSS · note
const MATS = [
  { id: 'al6082', g: 'Aluminium', name: 'Aluminium 6082 / 6061', vc: 400, fz10: 0.08, kc: 700, mc: 0.25, dvc: 150, df10: 0.25, tvc: 400 },
  { id: 'al7075', g: 'Aluminium', name: 'Aluminium 7075 / 2024', vc: 350, fz10: 0.07, kc: 800, mc: 0.25, dvc: 120, df10: 0.22, tvc: 350 },
  { id: 'cast-al', g: 'Aluminium', name: 'Cast aluminium (high Si)', vc: 250, fz10: 0.06, kc: 750, mc: 0.25, dvc: 100, df10: 0.2, tvc: 250 },
  { id: 'mild', g: 'Steel', name: 'Mild / structural steel (S275, S355)', vc: 180, fz10: 0.06, kc: 1800, mc: 0.25, dvc: 80, df10: 0.2, tvc: 200 },
  { id: 'alloy', g: 'Steel', name: 'Alloy steel, Q&T (42CrMo4, 30 HRC)', vc: 130, fz10: 0.05, kc: 2100, mc: 0.26, dvc: 60, df10: 0.18, tvc: 150 },
  { id: 'p20', g: 'Steel', name: 'Tool steel P20 / 1.2311 (pre-hard)', vc: 120, fz10: 0.05, kc: 2100, mc: 0.26, dvc: 55, df10: 0.16, tvc: 140 },
  { id: 'hard', g: 'Steel', name: 'Hardened steel 45–55 HRC', vc: 70, fz10: 0.03, kc: 3500, mc: 0.24, dvc: 25, df10: 0.08, tvc: 90, note: 'Use coated carbide for hard milling with light radial engagement.' },
  { id: 'ss304', g: 'Stainless', name: 'Stainless 304 / 316', vc: 100, fz10: 0.04, kc: 2300, mc: 0.21, dvc: 40, df10: 0.12, tvc: 120, note: 'Work hardens: keep the feed up and never rub; use plenty of coolant.' },
  { id: 'invar', g: 'Nickel alloy', name: 'Invar 36', vc: 60, fz10: 0.03, kc: 2400, mc: 0.25, dvc: 20, df10: 0.08, tvc: 60, note: 'Gummy and work hardening, like austenitic stainless: sharp tools, positive rake, rigid set-up.' },
  { id: 'ti64', g: 'Titanium', name: 'Titanium Ti-6Al-4V', vc: 50, fz10: 0.04, kc: 1600, mc: 0.23, dvc: 25, df10: 0.1, tvc: 50, note: 'Low speed, high coolant pressure; heat goes into the tool.' },
  { id: 'gjl', g: 'Cast iron', name: 'Grey cast iron GJL-250', vc: 150, fz10: 0.07, kc: 1100, mc: 0.23, dvc: 70, df10: 0.25, tvc: 180 },
  { id: 'brass', g: 'Copper alloy', name: 'Brass CW614N (free cutting)', vc: 250, fz10: 0.07, kc: 700, mc: 0.25, dvc: 100, df10: 0.25, tvc: 250 },
  { id: 'cfrp', g: 'Composite', name: 'CFRP (diamond-coated tool)', vc: 200, fz10: 0.04, kc: 400, mc: 0.3, dvc: 100, df10: 0.04, tvc: 150, comp: true, note: 'Use diamond-coated or PCD tools, compression routers for trimming, dust extraction (conductive dust: protect electrics). Drill with a backing plate and reduce feed at break-out to avoid delamination.' },
  { id: 'gfrp', g: 'Composite', name: 'GFRP (diamond-coated tool)', vc: 250, fz10: 0.05, kc: 350, mc: 0.3, dvc: 80, df10: 0.05, tvc: 150, comp: true, note: 'Very abrasive: diamond-coated or PCD tools. Extract the dust.' },
  { id: 'board-ep', g: 'Tooling board', name: 'Epoxy tooling board (BE769 type)', vc: 500, fz10: 0.15, kc: 150, mc: 0.3, dvc: 150, df10: 0.2, tvc: 300, comp: true, note: 'High speeds and feeds; the filled epoxy is abrasive, so carbide or diamond-coated tools last far longer. Extract the dust; keep the board dry.' },
  { id: 'board-pu', g: 'Tooling board', name: 'PU modelling board', vc: 800, fz10: 0.2, kc: 80, mc: 0.3, dvc: 200, df10: 0.3, tvc: 400, comp: true },
  { id: 'pom', g: 'Plastic', name: 'Acetal (POM), nylon (PA)', vc: 300, fz10: 0.1, kc: 300, mc: 0.3, dvc: 100, df10: 0.15, tvc: 300, note: 'Sharp, polished single or two-flute tools; clear chips so they do not re-weld.' },
  { id: 'pmma', g: 'Plastic', name: 'Acrylic (PMMA), polycarbonate', vc: 250, fz10: 0.08, kc: 300, mc: 0.3, dvc: 80, df10: 0.12, tvc: 250, note: 'Single-flute O-flute cutters; air blast. Too slow a feed melts the edge.' },
];
const TOOLS = { carbide: { name: 'Solid carbide', k: 1 }, hss: { name: 'HSS / HSS-Co', k: 0.3 }, diamond: { name: 'Diamond-coated / PCD', k: 1.4 } };
const matSel = val => { const groups = [...new Set(MATS.map(m => m.g))]; const s = el('select', {}, ...groups.map(g => el('optgroup', { label: g }, MATS.filter(m => m.g === g).map(m => U.opt(m.id, m.name, m.id === val))))); return s; };
const toolK = (m, t) => t === 'diamond' && !m.comp && !/^al|brass|cast-al/.test(m.id) ? 0 : TOOLS[t].k;
const mmin = v => v >= 1000 ? `${fmt(v / 1000, 2)} m/min` : `${fmt(v, 0)} mm/min`;
const time = min => min < 1 ? `${fmt(min * 60, 0)} s` : min < 60 ? `${fmt(min, 1)} min` : `${fmt(min / 60, 2)} h`;

// ---------- milling ----------
function millCard() {
  const st = state('cnc.mill', { mat: 'al6082', tool: 'carbide', D: 10, z: 3, vc: '', fz: '', ap: 10, ae: 3, nmax: 18000, pmax: 7.5, eff: 80, path: 1000 });
  const I = { mat: matSel(st.mat), tool: sel(st.tool, Object.entries(TOOLS).map(([k, t]) => [k, t.name])), D: num(st.D, { min: 0.1 }), z: num(st.z, { min: 1, step: 1 }), vc: num(st.vc, { min: 1, placeholder: 'recommended' }), fz: num(st.fz, { min: 0.001, placeholder: 'recommended' }),
    ap: num(st.ap, { min: 0.01 }), ae: num(st.ae, { min: 0.01 }), nmax: num(st.nmax, { min: 100 }), pmax: num(st.pmax, { min: 0.1 }), eff: num(st.eff, { min: 10, max: 100 }), path: num(st.path, { min: 0 }) };
  const out = el('div');
  function render() {
    const m = MATS.find(x => x.id === st.mat), k = toolK(m, st.tool);
    if (!k) { out.replaceChildren(verdict(`Diamond coatings react with iron and titanium: use carbide for ${m.name}.`, 'bad')); return; }
    const D = st.D, ae = Math.min(st.ae, D), vcRec = m.vc * k, fzRec = m.fz10 * Math.min(2, Math.max(0.25, D / 10)) * (st.tool === 'hss' ? 0.8 : 1);
    const vc = +st.vc || vcRec, fzBase = +st.fz || fzRec;
    // radial chip thinning: below half the diameter the chip is thinner than fz, so raise fz to keep the chip load
    const rctf = ae < D / 2 ? 1 / Math.sqrt(1 - (1 - 2 * ae / D) ** 2) : 1, fz = st.fz ? fzBase : fzBase * Math.min(rctf, 3);
    let n = 1000 * vc / (Math.PI * D); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vcAct = Math.PI * D * n / 1000, vf = n * st.z * fz, Q = st.ap * ae * vf / 1000; // cm³/min
    const phi = Math.acos(1 - 2 * ae / D); // engagement angle (rad)
    const hmean = Math.max(0.005, (360 / (Math.PI * phi * 180 / Math.PI)) * fz * ae / D); // Sandvik: hm = 360·fz·ae / (π·D·φ°)
    const kc = m.kc * hmean ** -m.mc, P = Q * kc / (60e3 * st.eff / 100), T = P * 1000 * 60 / (2 * Math.PI * n);
    out.replaceChildren(tiles(tile('Spindle speed', fmt(n, 0), 'rpm', capped ? `capped at machine max; Vc ${fmt(vcAct, 0)} m/min` : `Vc ${fmt(vcAct, 0)} m/min`), tile('Feed rate', fmt(vf, 0), 'mm/min', `${fmt(vf / 25.4, 1)} in/min`),
      tile('Feed per tooth', fmt(fz, 3), 'mm', rctf > 1.01 && !st.fz ? `${fmt(fzBase, 3)} raised ×${fmt(Math.min(rctf, 3), 2)} for chip thinning` : `recommended ${fmt(fzRec, 3)}`), tile('Mean chip thickness', fmt(hmean * 1000, 0), 'µm'),
      tile('Removal rate', fmt(Q, 1), 'cm³/min'), tile('Cutting power', fmt(P, 2), 'kW', `kc ${fmt(kc, 0)} N/mm² at ${fmt(st.eff)}% machine efficiency`), tile('Spindle torque', fmt(T, 1), 'N·m'),
      tile('Time per path', time(st.path / vf), '', `${fmt(st.path)} mm at cutting feed`)),
      P > st.pmax ? verdict(`Needs ${fmt(P, 1)} kW: more than the ${st.pmax} kW spindle. Reduce depth or width of cut.`, 'bad') : null,
      st.ap > 3 * D ? verdict(`Depth ${st.ap} mm is over 3 × D: use a long-reach tool, reduce feed and watch for chatter.`, 'bad') : null,
      m.note ? note(m.note) : null);
  }
  bind('cnc.mill', st, I, render); render();
  return card('Milling', 'end mill speeds and feeds', controls(field('Material', I.mat), field('Tool', I.tool), field('Diameter (mm)', I.D), field('Flutes', I.z), field('Vc (m/min)', I.vc, 'blank = recommended'), field('Feed per tooth (mm)', I.fz, 'blank = recommended'),
    field('Axial depth ap (mm)', I.ap), field('Radial width ae (mm)', I.ae), field('Max spindle (rpm)', I.nmax), field('Spindle power (kW)', I.pmax), field('Machine efficiency (%)', I.eff), field('Path length (mm)', I.path)), out,
    note('n = 1000·Vc / (π·D); vf = n·z·fz. With a radial width below half the diameter the chip thins, so the feed per tooth is raised to keep the chip load (up to ×3). Power from the Kienzle law kc = kc1.1·hm^−mc. Starting values only: tool makers\' data take precedence.'));
}

// ---------- ball-nose finishing ----------
function ballCard() {
  const st = state('cnc.ball', { D: 10, ap: 0.3, step: 0.5, h: '', vc: 300, z: 2, fz: 0.06, nmax: 18000, area: 0.1 });
  const I = { D: num(st.D, { min: 0.1 }), ap: num(st.ap, { min: 0.001 }), step: num(st.step, { min: 0.001 }), h: num(st.h, { min: 0, placeholder: 'optional' }), vc: num(st.vc, { min: 1 }), z: num(st.z, { min: 1, step: 1 }), fz: num(st.fz, { min: 0.001 }), nmax: num(st.nmax, { min: 100 }), area: num(st.area, { min: 0 }) };
  const out = el('div');
  function render() {
    const R = st.D / 2, ap = Math.min(st.ap, R), Deff = 2 * Math.sqrt(ap * (st.D - ap));
    const step = +st.h ? 2 * Math.sqrt(2 * R * +st.h - (+st.h) ** 2) : st.step, h = R - Math.sqrt(Math.max(0, R * R - (step / 2) ** 2));
    let n = 1000 * st.vc / (Math.PI * Deff); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vf = n * st.z * st.fz, t = st.area * 1e6 / step / vf;
    out.replaceChildren(tiles(tile('Effective diameter', fmt(Deff, 2), 'mm', `cutting at ${fmt(ap, 2)} mm depth`), tile('Spindle speed', fmt(n, 0), 'rpm', capped ? 'capped at machine max' : `for Vc ${st.vc} m/min at Deff`), tile('Feed rate', fmt(vf, 0), 'mm/min'),
      tile('Stepover', fmt(step, 3), 'mm', +st.h ? `for ${st.h} mm scallop` : ''), tile('Scallop height', fmt(h * 1000, 1), 'µm', `cusp ≈ Ra ${fmt(h * 1000 / 4, 1)} µm`), tile('Finishing time', time(t), '', `${fmt(st.area)} m² by raster`)),
      Deff < 0.3 * st.D ? verdict('Very shallow cut: the centre of the ball barely moves. Tilt the tool or the part so it cuts off-centre.', 'bad') : null);
  }
  bind('cnc.ball', st, I, render); render();
  return card('Ball-nose finishing', 'effective diameter and scallop', controls(field('Ball Ø (mm)', I.D), field('Depth of cut (mm)', I.ap), field('Stepover (mm)', I.step), field('Or target scallop (mm)', I.h), field('Vc (m/min)', I.vc), field('Flutes', I.z), field('Feed per tooth (mm)', I.fz), field('Max spindle (rpm)', I.nmax), field('Surface area (m²)', I.area)), out,
    note('Deff = 2·√(ap·(D − ap)); scallop h = R − √(R² − (s/2)²). Base the speed on the effective diameter, not the ball diameter.'));
}

// ---------- drilling ----------
function drillCard() {
  const st = state('cnc.drill', { mat: 'al6082', tool: 'carbide', D: 8.5, vc: '', f: '', depth: 20, holes: 10, nmax: 18000 });
  const I = { mat: matSel(st.mat), tool: sel(st.tool, Object.entries(TOOLS).map(([k, t]) => [k, t.name])), D: num(st.D, { min: 0.1 }), vc: num(st.vc, { min: 1, placeholder: 'recommended' }), f: num(st.f, { min: 0.001, placeholder: 'recommended' }), depth: num(st.depth, { min: 0 }), holes: num(st.holes, { min: 1, step: 1 }), nmax: num(st.nmax, { min: 100 }) };
  const out = el('div');
  function render() {
    const m = MATS.find(x => x.id === st.mat), k = toolK(m, st.tool);
    if (!k) { out.replaceChildren(verdict(`Use carbide for ${m.name}.`, 'bad')); return; }
    const fRec = m.df10 * Math.min(2, Math.max(0.2, st.D / 10)), vc = +st.vc || m.dvc * k, f = +st.f || fRec;
    let n = 1000 * vc / (Math.PI * st.D); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vf = n * f, kc = m.kc * (f / 2 * Math.sin(59 * Math.PI / 180)) ** -m.mc, Mc = kc * f * st.D ** 2 / 8000, P = Mc * 2 * Math.PI * n / 60 / 1000, Ff = 0.5 * kc * st.D / 2 * f * Math.sin(59 * Math.PI / 180);
    const t = (st.depth + 0.3 * st.D) / vf * st.holes;
    out.replaceChildren(tiles(tile('Spindle speed', fmt(n, 0), 'rpm', capped ? 'capped at machine max' : `Vc ${fmt(vc, 0)} m/min`), tile('Feed', fmt(f, 3), 'mm/rev', `recommended ${fmt(fRec, 3)}`), tile('Feed rate', fmt(vf, 0), 'mm/min'),
      tile('Torque', fmt(Mc, 2), 'N·m'), tile('Thrust (estimate)', fmt(Ff, 0), 'N'), tile('Power', fmt(P, 2), 'kW'), tile('Drilling time', time(t), '', `${st.holes} holes, ${st.depth} mm deep + tip`)),
      st.depth > 5 * st.D ? verdict(`Depth ${fmt(st.depth / st.D, 1)} × D: use a through-coolant drill or peck in steps of about 1 × D.`, 'bad') : st.depth > 3 * st.D ? verdict(`Depth ${fmt(st.depth / st.D, 1)} × D: peck (about 1–2 × D steps) unless the drill has through-coolant.`, '') : null,
      m.note ? note(m.note) : null);
  }
  bind('cnc.drill', st, I, render); render();
  return card('Drilling', 'twist drill', controls(field('Material', I.mat), field('Tool', I.tool), field('Drill Ø (mm)', I.D), field('Vc (m/min)', I.vc, 'blank = recommended'), field('Feed (mm/rev)', I.f, 'blank = recommended'), field('Hole depth (mm)', I.depth), field('Holes', I.holes), field('Max spindle (rpm)', I.nmax)), out,
    note('Torque Mc = kc·f·D²/8000 (N·m), 118° point; thrust is a rough estimate excluding the chisel edge, which adds a lot on drills without a split point.'));
}

// ---------- turning ----------
function turnCard() {
  const st = state('cnc.turn', { mat: 'mild', D: 50, vc: '', f: 0.2, ap: 2, r: 0.8, L: 100, nmax: 4000, eff: 80 });
  const I = { mat: matSel(st.mat), D: num(st.D, { min: 0.1 }), vc: num(st.vc, { min: 1, placeholder: 'recommended' }), f: num(st.f, { min: 0.001 }), ap: num(st.ap, { min: 0.01 }), r: sel(st.r, [[0.2, 'r 0.2'], [0.4, 'r 0.4'], [0.8, 'r 0.8'], [1.2, 'r 1.2'], [1.6, 'r 1.6']]), L: num(st.L, { min: 0 }), nmax: num(st.nmax, { min: 100 }), eff: num(st.eff, { min: 10, max: 100 }) };
  const out = el('div');
  function render() {
    const m = MATS.find(x => x.id === st.mat), vc = +st.vc || m.tvc;
    let n = 1000 * vc / (Math.PI * st.D); const capped = n > st.nmax; if (capped) n = st.nmax;
    const vcA = Math.PI * st.D * n / 1000, Q = vcA * st.ap * st.f, h = st.f * Math.sin(95 * Math.PI / 180), kc = m.kc * h ** -m.mc, P = Q * kc / (60e3 * st.eff / 100);
    const Rt = st.f ** 2 / (8 * +st.r) * 1000, Ra = st.f ** 2 / (32 * +st.r) * 1000;
    out.replaceChildren(tiles(tile('Spindle speed', fmt(n, 0), 'rpm', capped ? `capped: Vc ${fmt(vcA, 0)} m/min` : `Vc ${fmt(vcA, 0)} m/min`), tile('Feed rate', fmt(n * st.f, 0), 'mm/min'), tile('Removal rate', fmt(Q, 1), 'cm³/min'),
      tile('Cutting power', fmt(P, 2), 'kW', `kc ${fmt(kc, 0)} N/mm²`), tile('Surface finish', fmt(Ra, 2), 'µm Ra', `Rt ${fmt(Rt, 1)} µm (theoretical)`), tile('Pass time', time(st.L / (n * st.f)), '', `${st.L} mm`)),
      st.f > 0.8 * +st.r ? verdict('Feed is high for this nose radius: keep f below about half to two-thirds of r for a good finish.', '') : null, m.note ? note(m.note) : null);
  }
  bind('cnc.turn', st, I, render); render();
  return card('Turning', 'speed, finish and power', controls(field('Material', I.mat), field('Diameter (mm)', I.D), field('Vc (m/min)', I.vc, 'blank = recommended'), field('Feed (mm/rev)', I.f), field('Depth of cut (mm)', I.ap), field('Nose radius', I.r), field('Length of cut (mm)', I.L), field('Max spindle (rpm)', I.nmax), field('Machine efficiency (%)', I.eff)), out,
    note('Theoretical Ra = f²/(32·r), Rt = f²/(8·r). Real finish is worse with tool wear, vibration or built-up edge.'));
}

// ---------- tapping and thread milling ----------
const COARSE = [[3, 0.5], [4, 0.7], [5, 0.8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [14, 2], [16, 2], [20, 2.5], [24, 3], [30, 3.5]];
function tapCard() {
  const st = state('cnc.tap', { size: 8, P: '', vc: 10, kind: 'cut' });
  const I = { size: sel(st.size, COARSE.map(([d, p]) => [d, `M${d} × ${p}`])), P: num(st.P, { min: 0.2, placeholder: 'coarse' }), vc: num(st.vc, { min: 1 }), kind: sel(st.kind, [['cut', 'Cutting tap'], ['form', 'Forming (roll) tap']]) };
  const out = el('div');
  function render() {
    const d = +st.size, P = +st.P || COARSE.find(c => c[0] === d)[1], drill = st.kind === 'form' ? d - 0.45 * P : d - P, n = 1000 * st.vc / (Math.PI * d);
    out.replaceChildren(tiles(tile('Tap drill', fmt(drill, 2), 'mm', st.kind === 'form' ? 'forming tap: about d − 0.45·P' : 'cutting tap: d − P (≈ 75% thread)'), tile('Spindle speed', fmt(n, 0), 'rpm', `Vc ${st.vc} m/min`),
      tile('Feed (rigid tapping)', fmt(n * P, 0), 'mm/min', `= rpm × pitch ${P} mm`), tile('Minor Ø (internal)', fmt(d - 1.0825 * P, 3), 'mm', 'ISO 68-1 basic D1')),
      note('Tap speed: about 5–15 m/min in steel with HSS-E, 20–30 in aluminium; forming taps need lubricant and do not suit brittle materials, cast iron or composites. Use thread inserts in tooling board and composites.'));
  }
  bind('cnc.tap', st, I, render); render();
  return card('Tapping', 'tap drill and feed', controls(field('Thread', I.size), field('Pitch override (mm)', I.P, 'blank = coarse'), field('Tap Vc (m/min)', I.vc), field('Tap type', I.kind)), out);
}

// ---------- job time and cost ----------
function costCard() {
  const st = state('cnc.cost', { cut: 30, rapid: 2, tools: 6, change: 8, setup: 45, qty: 10, rate: 75, prog: 60 });
  const I = { cut: num(st.cut, { min: 0 }), rapid: num(st.rapid, { min: 0 }), tools: num(st.tools, { min: 0, step: 1 }), change: num(st.change, { min: 0 }), setup: num(st.setup, { min: 0 }), qty: num(st.qty, { min: 1, step: 1 }), rate: num(st.rate, { min: 0 }), prog: num(st.prog, { min: 0 }) };
  const out = el('div');
  function render() {
    const cycle = st.cut + st.rapid + st.tools * st.change / 60, batch = cycle * st.qty + st.setup + st.prog, cost = batch / 60 * st.rate;
    out.replaceChildren(tiles(tile('Cycle time', time(cycle), '', 'cutting + rapids + tool changes'), tile('Batch time', time(batch), '', `${st.qty} parts + set-up + programming`), tile('Batch cost', fmt(cost, 0), '', `at ${st.rate} per hour`), tile('Per part', fmt(cost / st.qty, 2), '', `${fmt(st.setup + st.prog, 0)} min one-off spread over ${st.qty}`)));
  }
  bind('cnc.cost', st, I, render); render();
  return card('Machining time and cost', '', controls(field('Cutting time per part (min)', I.cut, 'from the CAM estimate'), field('Rapids per part (min)', I.rapid), field('Tool changes per part', I.tools), field('Per change (s)', I.change), field('Set-up (min)', I.setup), field('Programming (min)', I.prog), field('Quantity', I.qty), field('Machine rate (per hour)', I.rate)), out);
}

$('#view-cnc').replaceChildren(el('div', { class: 'tk-grid' }, el('div', { class: 'tk-col' }, millCard(), drillCard(), tapCard()), el('div', { class: 'tk-col' }, ballCard(), turnCard(), costCard())));
})();
