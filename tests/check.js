// Headless checks: loads the app in Chromium (files served from disk), then compares unit factors with exact
// definitions and a few calculator results with hand calculations. Run: node tests/check.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ serviceWorkers: 'block' });
  const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', mjs: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
  await p.route('http://app.test/**', r => { let f = new URL(r.request().url()).pathname; if (f === '/') f = '/index.html'; const fp = path.join(ROOT, f); fs.existsSync(fp) ? r.fulfill({ body: fs.readFileSync(fp), contentType: T[fp.split('.').pop()] }) : r.fulfill({ status: 404 }); });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://app.test/'); await p.waitForTimeout(1200);
  const tab = v => p.evaluate(v => document.querySelector(`.tabs button[data-view="${v}"]`).click(), v); // sub-tabs sit in a strip, not the tab bar
  let fail = 0; const ok = (name, got, want, tol = 1e-4) => { const good = Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)); if (!good) fail++; console.log(good ? 'OK  ' : 'FAIL', name, got, good ? '' : `(want ${want})`); };
  // unit converter: drive the card
  await p.click('.modes [data-mode=mechanical]'); await tab('units');
  const card = p.locator('#view-units .card', { has: p.locator('select') }).first();
  const conv = async (cat, from, v, to) => { await card.locator('select').nth(0).selectOption(cat); await card.locator('select').nth(1).selectOption(from); await card.locator('input[type=number]').first().fill(String(v));
    const t = await card.locator('.tile', { has: p.locator('.k', { hasText: new RegExp(`^${to.replace(/[()|.*+?^$[\]\\]/g, '\\$&')}$`) }) }).locator('.v').innerText(); return parseFloat(t.replace(/,/g, '')); };
  ok('1 in = 25.4 mm', await conv('Length', 'in', 1, 'mm'), 25.4);
  ok('1 psi in MPa', await conv('Stress / pressure', 'psi', 1000, 'MPa'), 6.894757, 1e-4);
  ok('1 lbf in N', await conv('Force', 'lbf', 1, 'N'), 4.448222, 1e-5);
  ok('1 lbf·ft in N·m', await conv('Torque', 'lbf·ft', 1, 'N·m'), 1.355818, 1e-5);
  ok('100 °C in °F', await conv('Temperature', '°C', 100, '°F'), 212);
  ok('−40 °C in °F', await conv('Temperature', '°C', -40, '°F'), -40);
  ok('0 °C in K', await conv('Temperature', '°C', 0, 'K'), 273.15);
  ok('29.92 inHg vacuum = 0 mbar abs (approx)', await conv('Vacuum / absolute pressure', 'inHg vacuum (below atmosphere)', 29.921, 'mbar abs'), 0, 0.5);
  ok('760 Torr in mbar abs', await conv('Vacuum / absolute pressure', 'Torr (mmHg)', 760, 'mbar abs'), 1013.25, 1e-4);
  ok('1% strain in µε', await conv('Strain', '%', 1, 'µε (microstrain)'), 10000);
  ok('1 lb in kg', await conv('Mass / weight', 'lb', 1, 'kg'), 0.45359237, 1e-6);
  ok('1 lb/in³ in g/cm³', await conv('Density', 'lb/in³', 1, 'g/cm³'), 27.679905, 1e-5);
  ok('1 ksi√in in MPa√m', await conv('Fracture toughness', 'ksi√in', 1, 'MPa√m'), 1.098843, 1e-5);
  ok('1 W/m·K in BTU/h·ft·°F', await conv('Thermal conductivity', 'W/m·K', 1, 'BTU/h·ft·°F'), 0.577789, 1e-4);
  // calculators against hand values
  const tileVal = async (view, key) => parseFloat((await p.locator(`#view-${view} .tile`, { has: p.locator('.k', { hasText: key }) }).first().locator('.v').innerText()).replace(/,/g, ''));
  await tab('struct');
  ok('Beam 40×80 I (cm⁴)', await tileVal('struct', 'Second moment I'), 170.67, 1e-3);
  await p.click('.modes [data-mode=electrical]'); await tab('sensors');
  ok('Pt100 at 120 °C (Ω)', await tileVal('sensors', 'Resistance'), 146.068, 1e-4);
  { const v = await tileVal('sensors', 'EMF (0 °C reference)'), d = Math.abs(v - 4.920), good = d < 0.02; if (!good) fail++; console.log(good ? 'OK  ' : 'FAIL', 'Type K EMF at 120 °C', v, `mV vs NIST 4.920 (${(d / 0.0407).toFixed(2)} °C, limit 0.5 °C)`); }
  await tab('heaters');
  // ISA against the standard table (ICAO / ISO 2533, geopotential altitude)
  const isa = (h, k) => p.evaluate(([h, k]) => window.CMS.aero.isa(h)[k], [h, k]);
  ok('ISA 0 m pressure (Pa)', await isa(0, 'p'), 101325); ok('ISA 0 m density', await isa(0, 'rho'), 1.225, 1e-4); ok('ISA 0 m speed of sound', await isa(0, 'a'), 340.294, 1e-5);
  ok('ISA 5000 m temperature (K)', await isa(5000, 'T'), 255.65); ok('ISA 5000 m pressure (Pa)', await isa(5000, 'p'), 54019.9, 1e-4); ok('ISA 5000 m density', await isa(5000, 'rho'), 0.73612, 1e-4);
  ok('ISA 11000 m pressure (Pa)', await isa(11000, 'p'), 22632.1, 1e-4); ok('ISA 20000 m pressure (Pa)', await isa(20000, 'p'), 5474.89, 1e-4);
  await p.click('.modes [data-mode=aero]'); await tab('perf');
  const wg = await p.evaluate(() => { const w = window.CMS.wing.calc(); return { S: w.S, CL: w.CLmax, CLt: w.CLtrim }; });
  ok('Stall 750 kg on my wing (kt)', await tileVal('perf', 'Stall, clean'), Math.sqrt(2 * 750 * 9.80665 / (1.225 * wg.S * wg.CLt)) / 0.514444, 3e-3);
  ok('Trimmed CLmax = wing CLmax × 0.95 (conventional tail)', wg.CLt, wg.CL * 0.95, 1e-6);
  ok('Linked wing CLmax = 0.9 × 1.6 × cos Λ¼', wg.CL, 0.9 * 1.6 * Math.cos(Math.atan(Math.tan(3 * Math.PI / 180) - (1 - 0.45) / (9.195 * (1 + 0.45))) ), 1e-2);
  // the cards always follow the wing: an 11 m × 1 m rectangular wing gives 11 m²
  const w2 = await p.evaluate(() => { window.CMS.wing.set({ type: 'rect', b: 11, cr: 1 }); const w = window.CMS.wing.calc(); return { S: w.S, CLt: w.CLtrim }; }); await p.waitForTimeout(100);
  ok('Rectangular 11 m × 1 m wing area (m²)', w2.S, 11, 1e-6);
  ok('Stall follows the wing (kt)', await tileVal('perf', 'Stall, clean'), Math.sqrt(2 * 750 * 9.80665 / (1.225 * 11 * w2.CLt)) / 0.514444, 3e-3);
  ok('Wing boxes are locked', await p.locator('#view-perf .card', { hasText: 'Stall, take-off' }).locator('label.field', { hasText: 'Wing area' }).locator('input').isDisabled() ? 1 : 0, 1);
  await p.evaluate(() => window.CMS.wing.set({ type: 'taper', b: 10, cr: 1.5, lam: 0.45, sw: 3 }));
  ok('Turn radius 100 kt, 30° (m)', await tileVal('perf', 'Turn radius'), 467.1, 2e-3);
  // tail and tip fudge factors through the shared wing: winglets raise e by 7%, a V-tail scales CD0 by 0.97 (with winglets ×1.01)
  { const r = await p.evaluate(() => { const W = window.CMS.wing, w0 = W.calc(); W.set({ tail: 'v', tip: 'winglet' }); const w1 = W.calc(); W.set({ tail: 'conv', tip: 'round' }); return { e0: w0.e, e1: w1.e, k: w1.cd0k, cl: w1.CLtrim / w1.CLmax }; });
    ok('Winglets: Oswald e × 1.07', r.e1 / r.e0, 1.07, 1e-6); ok('V-tail + winglets: CD0 × 0.9797', r.k, 0.97 * 1.01, 1e-6); ok('V-tail: trimmed CLmax × 0.94', r.cl, 0.94, 1e-6); }
  await tab('thrust');
  ok('Hover induced velocity 1.6 kg quad 10 in (m/s)', await tileVal('thrust', 'Induced velocity'), 5.6, 1e-2);
  // 70 mm EDF, hub 0.4, exit 90% FSA, 1200 W × 0.85 × 0.70 → Ve = (2P/ρAe)^⅓ = 73.7 m/s, T = ρ·Ae·Ve² = 19.4 N
  ok('EDF 70 mm static thrust (g)', await tileVal('thrust', 'Thrust per watt') * 1200, 1975, 5e-3);
  await tab('shapes');
  ok('Default wing area 10 m × 1.5 m, λ 0.45 (m²)', await tileVal('shapes', 'Wing area'), 10.875, 3e-3);
  console.log(errs.length ? `PAGE ERRORS: ${errs.join(' | ')}` : 'no page errors'); if (errs.length) fail++;
  // Systems
  await p.click('.modes [data-mode=systems]'); await tab('batt');
  ok('6S 5000 mAh LiPo energy (Wh)', await tileVal('batt', 'Energy'), 111, 1e-3);
  ok('6S pack resistance (mΩ)', await tileVal('batt', 'Pack resistance'), 18, 1e-3);
  await tab('fuel');
  // 75 kW at 65%: BSFC 0.28 × (1 + 0.5·0.35²) = 0.2972 kg/kWh × 48.75 kW
  ok('Piston fuel flow at 65% (kg/h)', await tileVal('fuel', 'Fuel flow'), 14.49, 2e-3);
  await tab('hybrid');
  ok('Hydrogen for 800 W × 4 h at 50% (g)', await tileVal('hybrid', 'Hydrogen needed'), 192, 3e-3);
  await tab('ebudget');
  ok('Wire drop 30 A, 1 m, 2.5 mm² (V)', await tileVal('ebudget', 'Voltage drop'), 0.413, 2e-3);
  await tab('mission');
  ok('Car 100 km/h consumption (Wh/km)', await tileVal('mission', 'Consumption'), 140, 4e-3);
  await tab('mass');
  ok('Fixed-wing CG (% MAC)', await tileVal('mass', 'CG, full'), 29.6, 3e-3);
  await p.locator('#view-mass button', { hasText: 'Save design' }).click();
  ok('Design saved', await p.evaluate(() => Object.keys(window.CMS.store.get('sys.designs', {})).length), 1, 0);
  // Motors & ESC: 2814 700 Kv on 4S, 10×4.5 (hand check: rpm where Kt·(I−Io) = Cp·ρ·n²·D⁵/2π)
  await tab('motors');
  { const r = await p.evaluate(() => { const t = [...document.querySelectorAll('#view-motors .tile')].map(x => [x.querySelector('.k').textContent, parseFloat(x.querySelector('.v').textContent.replace(/,/g, ''))]); return Object.fromEntries(t); });
    const kv = 700, Rm = 0.08, Io = 0.6, Vb = 14.8, Rb = 0.015 / 4, D = 0.254, pd = 0.45, ct = 0.065 + 0.06 * pd, cp = 0.15 * pd ** 1.5, Kt = 60 / (2 * Math.PI * kv);
    let lo = 0, hi = Vb * kv; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, n = m / 60, I = (Vb - m / kv) / (Rm + Rb * 4); if (Kt * (I - Io) > cp * 1.225 * n * n * D ** 5 / (2 * Math.PI)) lo = m; else hi = m; }
    const n = lo / 60; ok('Motor 2814 700 Kv 10×4.5 thrust (g)', r['Full-throttle thrust'], ct * 1.225 * n * n * D ** 4 / 9.80665 * 1000, 5e-3);
    ok('ESC rating from motor current (A)', r['ESC rating'], 25, 0); }
  // Adhesive mix: 2:1 by volume, densities 1.2 / 1.0 → by weight 2.4:1, 50 g → A 35.29 g
  await p.click('.modes [data-mode=composite]'); await tab('process');
  { const c = p.locator('#view-process .card', { hasText: 'Adhesive mix' }), f = l => c.locator('label.field', { hasText: l }).locator('input');
    await f('Part A').fill('2'); await f('Part B').fill('1'); await f('Density A').fill('1.2'); await f('Density B').fill('1.0'); await f('Total mixed').fill('50');
    ok('Mix 2:1 by volume, part A (g)', parseFloat(await c.locator('.tile', { hasText: 'Part A' }).locator('.v').innerText()), 35.29, 2e-3); }
  // TDS parser on pasted text
  { const r = await p.evaluate(() => { const L = ['ACME Bond 300 Technical Data Sheet', 'Two-part epoxy adhesive', 'Mix ratio by volume 2:1', 'Typical Properties', 'Lap shear strength, ISO 4587 | Aluminium (abraded) | 3,000 psi', 'Tested at 23 °C', 'Glass transition temperature (DMA onset) | 68 °C', 'Pot life (100 g at 25 °C) | 45 minutes'];
      const a = window.CMS.tds.analyse(L, '', 'adh'); return { ls: a.pick.lapShear_MPa?.v, tg: a.pick.tg_C?.v, wl: a.pick.workLife_min?.v, mix: a.info.mix.v }; });
    ok('TDS paste: lap shear 3,000 psi → MPa', r.ls, 20.68, 2e-3); ok('TDS paste: Tg (°C)', r.tg, 68, 0); ok('TDS paste: pot life (min)', r.wl, 45, 0); ok('TDS paste: mix ratio A', r.mix?.[0], 2, 0); }
  // Typing must never move the focused box (iPad hides the keyboard when it does): cards that redraw their own fields
  for (const [m, v, lab] of [['electrical', 'cables', 'Load current Ib'], ['electrical', 'sensors', 'Heater power'], ['systems', 'mission', 'Take-off mass'], ['aero', 'thrust', 'Mass flow'], ['mechanical', 'struct', 'Depth h'], ['energy', 'wind', 'Rotor diameter'], ['energy', 'hydro', 'Gross head'], ['radiation', 'radio', 'Distance (km)'], ['radiation', 'infrared', 'Surface temperature'], ['radiation', 'gamma', 'Activity (GBq)'], ['heat', 'cond', 'Thickness 1 (mm)'], ['heat', 'conv', 'Power dissipated (W)'], ['heat', 'psy', 'Air temperature (°C)'], ['heat', 'trans', 'Target (°C)'], ['mechanical', 'buck', 'Length L (mm)'], ['mechanical', 'fshear', 'Load on the joint (kN)'], ['mechanical', 'fatigue', 'Maximum nominal stress (MPa)'], ['mechanical', 'shaft', 'Bending moment M (N·m)'], ['mechanical', 'weld', 'Design load F (kN)'], ['mechanical', 'btens', 'Axial working load FA per bolt (kN)'], ['mechanical', 'insert', 'Engaged length Le (mm)'], ['composite', 'cjoint', 'Laminate thickness t (mm)'], ['mechanical', 'gears', 'Face width b (mm)'], ['energy', 'nuclear', 'Thermal power (MWt)'], ['mechanical', 'springs', 'Wire diameter d (mm)'], ['mechanical', 'belts', 'Centre distance (mm)'], ['composite', 'sandwich', 'Core thickness c (mm)'], ['composite', 'lamfail', 'Nx (N/mm)'], ['mechanical', 'linkage', 'Coupler c (mm)'], ['mechanical', 'tstack', 'Smallest gap allowed (mm)'], ['mechanical', 'fluid', 'Bore D (mm)'], ['mechanical', 'vib', 'Mass m (kg)'], ['mechanical', 'pvessel', 'Inside diameter Di (mm)']]) {
    await p.click(`.modes [data-mode=${m}]`); await tab(v); await p.waitForTimeout(150);
    const box = p.locator(`#view-${v} label.field`, { hasText: lab }).first().locator('input'); await box.focus(); await p.keyboard.press('End'); await p.keyboard.press('1'); await p.keyboard.press('Backspace');
    ok(`Keeps focus while typing: ${lab}`, +(await box.evaluate(i => document.activeElement === i)), 1, 0);
  }
  // ⓘ markers: every marker on every diagram has an explanation; tables copy to the sketch; fault guides load with their flows
  { await p.click('.modes [data-mode=electrical]'); await tab('diagrams'); await p.waitForTimeout(300);
    await p.click('.modes [data-mode=systems]'); await tab('refs'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const all = [...document.querySelectorAll('.ifo')], I = window.CMS.ui.info;
      const tbl = document.createElement('table'); tbl.innerHTML = '<thead><tr><th>A</th><th>B</th></tr></thead><tbody>' + Array.from({ length: 45 }, (_, i) => `<tr><td>${i}</td><td>x</td></tr>`).join('') + '</tbody>';
      const t = window.CMS.sketch.tableSvgs(tbl), tr = window.CMS.reference.trouble;
      return { n: all.length, missing: all.filter(g => !I[g.dataset.k]).length, blocks: t.svgs.length, rows: t.rows, guides: tr.length, flows: tr.filter(i => i.flow).length, badFlow: tr.flatMap(i => i.flow || []).filter(f => /^No\b/.test(f[1]) || !f[0].endsWith('?')).length,
        badKey: tr.flatMap(i => i.flow || []).filter(f => f[2] && !I[f[2]]).length }; });
    ok('ⓘ markers drawn on diagrams', +(r.n >= 60), 1, 0); ok('ⓘ markers without an explanation', r.missing, 0, 0);
    ok('Table to sketch: 45 rows in blocks of 30', r.blocks, 2, 0); ok('Table to sketch: body rows', r.rows, 45, 0);
    ok('Fault guides loaded', +(r.guides >= 80), 1, 0); ok('Fault guides with step-by-step flows', +(r.flows >= 25), 1, 0); ok('Flow steps: question → yes action', r.badFlow, 0, 0); ok('Flow ⓘ keys defined', r.badKey, 0, 0); }
  // CNC diagrams: drawn live from the inputs, every marker explained, typing keeps focus while they redraw
  { await p.click('.modes [data-mode=mechanical]'); await tab('cnc'); await p.waitForTimeout(200);
    const mill = p.locator('#view-cnc .card', { hasText: 'end mill speeds and feeds' }).first(), box = mill.locator('label.field', { hasText: 'Radial width ae' }).locator('input');
    const phi = () => mill.locator('.cnc-fig text', { hasText: 'φ' }).first().textContent();
    const before = await phi(); await box.focus(); await p.keyboard.press('End'); await p.keyboard.press('Backspace'); await p.keyboard.press('5'); await p.waitForTimeout(100);
    const r = await p.evaluate(() => { const v = document.querySelector('#view-cnc'), all = [...v.querySelectorAll('.ifo')], I = window.CMS.ui.info; return { figs: v.querySelectorAll('.cnc-fig').length, missing: all.filter(g => !I[g.dataset.k]).length, n: all.length }; });
    ok('CNC diagrams drawn', +(r.figs >= 8), 1, 0); ok('CNC ⓘ markers explained', r.missing, 0, 0); ok('CNC ⓘ markers', +(r.n >= 30), 1, 0);
    ok('Milling diagram follows ae (3 → 5 mm on Ø10: φ 66° → 90°)', +(before.includes('66') && (await phi()).includes('90')), 1, 0);
    ok('Keeps focus while typing: milling ae', +(await box.evaluate(i => document.activeElement === i)), 1, 0);
    await p.keyboard.press('Backspace'); await p.keyboard.press('3'); }
  // Energy: hand checks of the wind, hydro and solar models, scale presets, every marker explained
  { await p.click('.modes [data-mode=energy]'); await tab('wind'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const E = window.CMS.energy;
      const w = E.windCalc({ z0: 0.03, v: 8, hub: 10, zref: 10, alt: 0, tC: 15, D: 10, cp: 0.4, rated: 1e9, vin: 0, vout: 99, k: 2, loss: 0, n: 1, tsr: 7 });
      const h = E.hydroCalc({ Q: 100, d: 400, L: 50, H: 50, pipe: 'hdpe', K: 0, turb: 'pelton', gen: 90, run: 100 });
      const s = E.pvCalc({ pw: 400, np: 10, area: 2, mount: 'roof', tilt: 0.76 * 51 + 3.1, az: 0, lat: 51, psh: 3, loss: 14, shade: 0, deg: 0.5 });
      const v = [...document.querySelectorAll('#view-wind .ifo, #view-hydro .ifo, #view-solar .ifo, #view-store .ifo')];
      return { g5: E.gamma(5), p10: w.P(10), rho: w.rho, hP: h.P, hRef: 9.80665 * 0.1 * h.Hn * 0.88 * 0.9, f: h.f, pv: s.E, n: v.length, miss: v.filter(g => !window.CMS.ui.info[g.dataset.k]).length }; });
    ok('Gamma function Γ(5)', r.g5, 24, 1e-6); ok('ISA sea-level density for wind', r.rho, 1.225, 2e-3); ok('Wind: ½ρACpv³ at 10 m/s, Ø10, Cp 0.4 (kW)', r.p10, 19.24, 3e-3);
    ok('Hydro: P = ρgQHη (kW)', r.hP, r.hRef, 1e-9); ok('Hydro: Swamee–Jain friction factor in range', +(r.f > 0.01 && r.f < 0.02), 1, 0);
    ok('Solar: 4 kWp × 3 h × 365 × 0.86 at the best tilt (kWh)', r.pv, 4 * 3 * 365 * 0.86, 1e-6); ok('Energy ⓘ markers explained', r.miss, 0, 0); ok('Energy ⓘ markers', +(r.n >= 25), 1, 0);
    const card = p.locator('#view-wind .card', { hasText: 'Wind turbine' }).first(); await card.locator('.chip', { hasText: 'Utility' }).click(); await p.waitForTimeout(100);
    ok('Scale preset loads utility rotor (m)', +(await card.locator('label.field', { hasText: 'Rotor diameter' }).locator('input').inputValue()), 150, 0);
    await card.locator('.chip', { hasText: 'Farm' }).click(); }
  // Radiation: Wien, Planck, free-space loss and colour by hand; every marker explained on every tab
  { await p.click('.modes [data-mode=radiation]'); await tab('spectrum'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const R = window.CMS.radiation, h = 6.62607015e-34, c = 299792458, k = 1.380649e-23, l = 500e-9, T = 5778;
      const v = [...document.querySelectorAll('#view-spectrum .ifo, #view-light .ifo, #view-infrared .ifo, #view-uv .ifo, #view-gamma .ifo, #view-radio .ifo')];
      return { w: R.wien(T) * 1e6, pl: R.planck(l, T), plRef: 2 * h * c * c / l ** 5 / (Math.exp(h * c / (l * k * T)) - 1), f: R.fspl(1, 2400), k1: R.kRGB(6600), k2: R.kRGB(1900), n: v.length, miss: v.filter(g => !window.CMS.ui.info[g.dataset.k]).length, refs: document.querySelectorAll('#view-refr .card').length, g0: R.doseRate('co60', 1, 1, 'none', 0).r, g1: R.doseRate('co60', 1, 1, 'lead', 12).r, g2: R.doseRate('ir192', 100, 2, 'lead', 0).r }; });
    ok('Wien peak of the sun, 5778 K (µm)', r.w, 0.5015, 1e-3); ok('Planck radiance at 500 nm, 5778 K', r.pl, r.plRef, 1e-12); ok('Free-space loss, 1 km at 2400 MHz (dB)', r.f, 100.04, 1e-3);
    ok('Black body near 6600 K is white', +(r.k1 === 'rgb(255,255,255)'), 1, 0); ok('Black body at 1900 K is orange-red', +(/^rgb\(255,1\d\d,\d{1,2}\)$/.test(r.k2)), 1, 0);
    ok('Radiation ⓘ markers explained', r.miss, 0, 0); ok('Radiation ⓘ markers', +(r.n >= 30), 1, 0); ok('Radiation reference links to its tables on the topic tabs', await p.evaluate(() => document.querySelectorAll('#view-refr .ref-links li').length), 6, 0);
    ok('Gamma: Co-60 1 GBq at 1 m (µSv/h)', r.g0, 351, 1e-9); ok('Gamma: one half-value layer halves it', r.g1, 175.5, 1e-9); ok('Gamma: inverse square, Ir-192 100 GBq at 2 m', r.g2, 0.13 * 100 / 4 * 1000, 1e-9); }
  // Thermal: wall U, ε-NTU, dew point, steam, adiabatic and Otto by hand; every marker explained
  { await p.click('.modes [data-mode=heat]'); await tab('cond'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const H = window.CMS.heat, v = [...document.querySelectorAll('#view-cond .ifo, #view-conv .ifo, #view-hx .ifo, #view-thermo .ifo, #view-psy .ifo, #view-trans .ifo')];
      const w = H.wallCalc({ geo: 'flat', m1: 'alu', t1: 20, m2: 'none', t2: 0, m3: 'none', t3: 0, m4: 'none', t4: 0, Ti: 30, To: 10, hi: 10, ho: 10, A: 1, d: 50 });
      const g = H.gasProc({ gas: 'air', proc: 'adiab', p1: 1, T1: 20, V1: 1, r: 8, n: 1.3 }), o = H.cycCalc({ cyc: 'otto', T1: 25, p1: 1, r: 10, Tmax: 2000 });
      return { n: v.length, miss: v.filter(x => !window.CMS.ui.info[x.dataset.k]).length, refs: document.querySelectorAll('#view-reft .card').length,
        U: w.U, Q: w.Q, e1: H.hxEps('counter', 2, 1), e0: H.hxEps('parallel', 1.5, 0), dew: H.dewOf(20, 60), st: H.steamAt(8).T, T2: g.T2, oe: o.eta }; });
    ok('Thermal: wall U, 20 mm aluminium between two h = 10 films', r.U, 1 / (0.1 + 0.02 / 167 + 0.1), 1e-9); ok('Thermal: wall heat flow = U·A·ΔT', r.Q, 20 / (0.2 + 0.02 / 167), 1e-9);
    ok('Thermal: counter-flow ε at Cr = 1 is N/(1+N)', r.e1, 2 / 3, 1e-6); ok('Thermal: Cr = 0 gives 1 − e^−N for any type', r.e0, 1 - Math.exp(-1.5), 1e-6);
    ok('Thermal: dew point of 20 °C, 60% RH', r.dew, 12.0, 0.01); ok('Thermal: saturated steam at 8 bar abs (°C)', r.st, 170.4, 2e-3);
    ok('Thermal: adiabatic compression 8:1 from 20 °C (K)', r.T2, 293.15 * 8 ** 0.4, 1e-9); ok('Thermal: Otto efficiency at r = 10', r.oe, 1 - 1 / 10 ** 0.4, 1e-6);
    ok('Thermal ⓘ markers explained', r.miss, 0, 0); ok('Thermal ⓘ markers', +(r.n >= 40), 1, 0); ok('Thermal reference cards', +(r.refs >= 5), 1, 0); }
  // No repeats: a Reference tab never shows a card that is already on one of its own mode's topic tabs; one galvanic calculator in the app
  { const r = await p.evaluate(() => { const ref = { composite: 'refc', mechanical: 'refm', electrical: 'refe', aero: 'refa', systems: 'refs', energy: 'refn', radiation: 'refr', heat: 'reft' }, dup = [];
      const skip = new Set(['Formula book', 'Fault finding', 'Glossary', 'Tables on the topic tabs']), titles = v => [...document.querySelectorAll(`#view-${v} .card h2`)].map(h => h.textContent).filter(t => !skip.has(t));
      for (const [m, rv] of Object.entries(ref)) { const tabs = [...document.querySelectorAll(`.tabs button[data-mode=${m}][data-view]:not([data-group])`)].map(b => b.dataset.view).filter(v => v !== rv);
        const onTabs = new Set(tabs.flatMap(titles)); for (const t of titles(rv)) if (onTabs.has(t)) dup.push(`${rv}: ${t}`); }
      const galv = [...document.querySelectorAll('.view .card')].filter(c => /Galvanic/.test(c.querySelector('h2')?.textContent) && c.querySelector('select')).length;
      return { dup, galv }; });
    ok('No repeats: Reference tabs link to topic-tab tables instead of showing them again', r.dup.length, 0, 0); if (r.dup.length) console.log('  repeated:', r.dup.join('; '));
    ok('No repeats: one galvanic calculator in the app', r.galv, 1, 0); }
  // Starred cards: reorder with ↑ and ↓ in My book; the order is kept
  { const r = await p.evaluate(async () => { const s = window.CMS.store, list = [{ k: 'a', title: 'A', view: 'cond', mode: 'heat' }, { k: 'b', title: 'B', view: 'conv', mode: 'heat' }, { k: 'c', title: 'C', view: 'hx', mode: 'heat' }];
      s.set('book.fav', list); window.CMS.book.open('fav'); await new Promise(r => setTimeout(r, 60));
      const downs = document.querySelectorAll('.bk-favs .bk-down'); downs[0]?.click(); await new Promise(r => setTimeout(r, 40));
      const order = window.CMS.book.favs().map(f => f.k).join(''), firstUpDisabled = document.querySelector('.bk-favs .bk-up')?.disabled;
      s.set('book.fav', []); document.querySelector('dialog[open]')?.close(); return { n: downs.length, order, firstUpDisabled }; });
    ok('Starred cards: each has ↑ and ↓', r.n, 3, 0); ok('Starred cards: ↓ on the first moves it below the second', +(r.order === 'bac'), 1, 0); ok('Starred cards: ↑ is off for the top card', +!!r.firstUpDisabled, 1, 0); }
  // Conduction & insulation: one calculator (no repeated touch-safe card); the touch target solves the insulation thickness
  { await p.click('.modes [data-mode=heat]'); await tab('cond'); await p.waitForTimeout(200);
    const r = await p.evaluate(async () => { [...document.querySelectorAll('#view-cond .chip')].find(b => b.textContent.trim() === 'Heated tool').click(); await new Promise(r => setTimeout(r, 80));
      const tl = [...document.querySelectorAll('#view-cond .tile')].find(t => /for 50 °C/.test(t.textContent)), t = tl ? parseFloat(tl.querySelector('.v').textContent) : NaN;
      const w = window.CMS.heat.wallCalc({ geo: 'flat', m1: 'alu', t1: 20, m2: 'cfb', t2: t, m3: 'none', t3: 0, m4: 'none', t4: 0, Ti: 180, To: 20, hi: 1000, ho: 8, A: 1, d: 50 });
      const titles = [...document.querySelectorAll('#view-cond .card h2')].map(h => h.textContent);
      return { t, Ts: w.temps[w.temps.length - 2], dup: titles.some(x => /safe surface/.test(x)) }; });
    ok('Conduction: touch-safe target gives the thickness for a 50 °C outer surface (°C)', r.Ts, 50, 0.03); ok('Conduction: the repeated touch-safe card is gone', +r.dup, 0, 0); }
  // Buckling: Euler, Johnson, plate k, shell knockdown and long-cylinder collapse by hand; every marker explained
  { await p.click('.modes [data-mode=mechanical]'); await tab('buck'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const B = window.CMS.buckling, v = [...document.querySelectorAll('#view-buck .ifo')], col = { shape: 'round', d: 20, E: 200, sy: 250, ends: 'pp', kb: 'theory', P: 5, e: 0 };
      return { n: v.length, miss: v.filter(x => !window.CMS.ui.info[x.dataset.k]).length, eu: B.colCalc({ ...col, L: 1000 }), jo: B.colCalc({ ...col, L: 200 }),
        k1: B.kPlate('ss', 'comp', 1), k2: B.kPlate('ss', 'shear', 1), k3: B.kPlate('ss', 'comp', 2.5), kd: B.cylCalc({ load: 'axial', D: 200, t: 1, E: 200, nu: 0.3, sy: 250, F: 10 }).gam,
        pl: B.cylCalc({ load: 'ext', D: 1000, t: 5, L: 20000, E: 200, nu: 0.3, sy: 250, p: 101 }) }; });
    ok('Buckling: Euler, 20 mm steel rod 1 m pinned (N)', r.eu.Pcr, Math.PI ** 2 * 200000 * (Math.PI * 20 ** 4 / 64) / 1000 ** 2, 1e-9); ok('Buckling: 1 m rod is in the Euler range', +r.eu.euler, 1, 0);
    ok('Buckling: Johnson at KL/r 40 (MPa)', r.jo.scr, 250 - 250 ** 2 / (4 * Math.PI ** 2 * 200000) * 40 ** 2, 1e-9); ok('Buckling: short rod uses Johnson', +r.jo.euler, 0, 0);
    ok('Buckling: square plate, simply supported, compression k', r.k1, 4, 1e-9); ok('Buckling: square plate in shear k', r.k2, 9.35, 1e-9); ok('Buckling: a/b 2.5 takes the lowest half-wave count', r.k3, Math.min((2 / 2.5 + 2.5 / 2) ** 2, (3 / 2.5 + 2.5 / 3) ** 2), 1e-9);
    ok('Buckling: knockdown at R/t 100', r.kd, 1 - 0.901 * (1 - Math.exp(-10 / 16)), 1e-9);
    ok('Buckling: long cylinder collapse 2E/(1−ν²)·(t/D)³ (MPa)', r.pl.pcr, 2 * 200000 / 0.91 * 0.005 ** 3, 1e-9); ok('Buckling: 20 m is longer than the critical length', +r.pl.long, 1, 0);
    ok('Buckling ⓘ markers explained', r.miss, 0, 0); ok('Buckling ⓘ markers', +(r.n >= 12), 1, 0); }
  // Fastener shear: bolt shear in shank and thread, bearing with end distance, net section, eccentric group, shear–tension interaction
  { await p.click('.modes [data-mode=mechanical]'); await tab('fshear'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const S = window.CMS.fshear, v = [...document.querySelectorAll('#view-fshear .ifo')];
      const j = { ft: 'b88', d: 12, planes: 1, thr: 'no', n: 1, t1: 8, t2: 10, fu: 410, e1: 30, p1: 40, w: 60, F: 20 };
      const a = S.jointCalc(j), b = S.jointCalc({ ...j, thr: 'yes' }), c = S.jointCalc({ ...j, ft: 'b109', thr: 'yes', planes: 2 }), d = S.jointCalc({ ...j, e1: 16.8 });
      const g = S.groupCalc({ rows: 2, cols: 2, px: 80, py: 80, P: 30, e: 200 }), g0 = S.groupCalc({ rows: 2, cols: 3, px: 60, py: 80, P: 60, e: 0 });
      const it = S.interCalc(j, { V: 20, Tn: 15, cs: 'no' });
      return { n: v.length, miss: v.filter(x => !window.CMS.ui.info[x.dataset.k]).length, a, b, c, d, g, g0, it }; });
    ok('Fastener shear: M12 8.8 single shear, plain shank (N)', r.a.Fv, 0.6 * 800 * Math.PI / 4 * 144, 1e-9);
    ok('Fastener shear: thread in the plane uses As', r.b.Fv, 0.6 * 800 * Math.PI / 4 * (12 - 0.9382 * 1.75) ** 2, 1e-9);
    ok('Fastener shear: 10.9 in the thread, double shear, αv 0.5', r.c.Fv, 2 * 0.5 * 1000 * Math.PI / 4 * (12 - 0.9382 * 1.75) ** 2, 1e-9);
    ok('Fastener shear: bearing 2.5·αb·fu·d·t with αb = e1/3d0', r.a.Fb, 2.5 * (30 / 42) * 410 * 12 * 8, 1e-9); ok('Fastener shear: short end distance governs bearing', r.d.abBy === 'end' ? 1 : 0, 1, 0);
    ok('Fastener shear: net section 0.9·(w − d0)·t·fu', r.a.Nu, 0.9 * (60 - 14) * 8 * 410, 1e-9);
    ok('Fastener shear: eccentric 2 × 2 group, worst bolt (N)', r.g.Rmax, Math.hypot(30000 * 200 * 40 / 12800, 7500 + 30000 * 200 * 40 / 12800), 1e-9); ok('Fastener shear: central load shares equally', r.g0.Rmax, 10000, 1e-9);
    ok('Fastener shear: EN interaction Fv/FvRd + Ft/(1.4 FtRd)', r.it.u, 20000 / (0.6 * 800 * Math.PI / 4 * 144 / 1.25) + 15000 / (1.4 * 0.9 * 800 * Math.PI / 4 * (12 - 0.9382 * 1.75) ** 2 / 1.25), 1e-9);
    ok('Fastener shear ⓘ markers explained', r.miss, 0, 0); ok('Fastener shear ⓘ markers', +(r.n >= 9), 1, 0); }
  // Tab groups: Structures and Joints open a strip of sub-tabs; the group tab remembers the last one
  { await p.click('.modes [data-mode=mechanical]'); await p.click('.tabs button[data-group=gstruct]'); await p.waitForTimeout(150);
    const sub = await p.evaluate(() => [...document.querySelectorAll('.subnav button')].map(b => b.dataset.sv));
    ok('Structures group has its sub-tabs', +(['struct', 'buck', 'fatigue', 'weld'].every(v => sub.includes(v))), 1, 0);
    await p.click('.subnav button[data-sv=fatigue]'); await p.waitForTimeout(150); await p.click('.tabs button[data-group=gfast]'); await p.waitForTimeout(150);
    ok('Fasteners group opens one of its sub-tabs', +(await p.evaluate(() => ['fasteners', 'toolkit', 'fshear', 'btens', 'insert'].some(v => !document.querySelector('#view-' + v).hidden))), 1, 0);
    ok('Inserts sit under Fasteners', +(await p.evaluate(() => document.querySelector('.tabs button[data-view=insert]').dataset.sub === 'gfast')), 1, 0);
    ok('Composite joints sit under Composite › Design', +(await p.evaluate(() => { const b = document.querySelector('.tabs button[data-view=cjoint]'); return b.dataset.mode === 'composite' && b.dataset.sub === 'gcdes'; })), 1, 0);
    ok('Every section has a Reference group', await p.evaluate(() => ['composite', 'mechanical', 'electrical', 'radiation', 'heat', 'aero', 'systems', 'energy'].filter(m => ![...document.querySelectorAll(`.tabs button[data-group][data-mode=${m}]`)].some(b => b.textContent === 'Reference')).length), 0, 0);
    ok('Reference pages have section headings', await p.evaluate(() => document.querySelectorAll('#view-refm .sec-h').length), 4, 0);
    await p.click('.tabs button[data-group=gstruct]'); await p.waitForTimeout(150);
    ok('Group tab returns to the last sub-tab', +(await p.evaluate(() => !document.querySelector('#view-fatigue').hidden && document.querySelector('.tabs button[data-group=gstruct]').getAttribute('aria-selected') === 'true')), 1, 0);
    ok('Sub-tabs hidden from the tab bar', await p.evaluate(() => [...document.querySelectorAll('.tabs button[data-sub]')].filter(b => !b.hidden).length), 0, 0); }
  // Fatigue and shafts: Kt, notch sensitivity, Marin endurance, Goodman, DE-Goodman shaft and key pressure by hand
  { await tab('fatigue'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const F = window.CMS.fatigue, v = [...document.querySelectorAll('#view-fatigue .ifo, #view-shaft .ifo')];
      const m = { fam: 'steel', su: 1000, sy: 750, surf: 'machined', rel: 90, size: 30, load: 'bend' };
      return { n: v.length, miss: v.filter(x => !window.CMS.ui.info[x.dataset.k]).length, kts: F.shoulderKt(36, 30, 1.5, 'bend').kt, kth: F.ktCalc({ geo: 'hole', W: 40, hd: 10 }).kt, q: F.qOf('steel', 1000, 1.5, 'bend'),
        se: F.endurance(m, 30, 'bend').Se, g: F.fatCalc({ ...m, smax: 300, smin: 100 }, 1), sh: F.shaftCalc({ fam: 'steel', su: 1000, sy: 750, surf: 'machined', rel: 90, d: 35, M: 250, T: 400, Ta: 0, kf: 1.7, kfs: 1.5 }), key: F.keyCalc({ d: 35, T: 400, l: 65, form: 'A', pa: 150 }) }; });
    const se = 500 * 4.51 * 1000 ** -0.265 * 1.24 * 30 ** -0.107 * 0.897, se35 = 500 * 4.51 * 1000 ** -0.265 * 1.24 * 35 ** -0.107 * 0.897;
    ok('Fatigue: shoulder fillet D/d 1.2, r/d 0.05, bending (Peterson ≈ 1.96)', r.kts, 1.96, 0.01); ok('Fatigue: hole d/W 0.25, Kt = 2 + 0.75³', r.kth, 2 + 0.75 ** 3, 1e-9);
    ok('Fatigue: Peterson q for Su 1,000 MPa, r 1.5 mm', r.q, 1 / (1 + 0.0254 * (2070 / 1000) ** 1.8 / 1.5), 1e-9); ok('Fatigue: Marin endurance, machined, 30 mm, 90%', r.se, se, 1e-9);
    ok('Fatigue: Goodman factor, σa 100, σm 200', r.g.good, 1 / (100 / se + 200 / 1000), 1e-9);
    ok('Shaft: DE-Goodman factor, d 35, M 250, T 400 N·m', r.sh.nf, 1 / (16 / (Math.PI * 35 ** 3) * (2 * 1.7 * 250000 / se35 + Math.sqrt(3) * 1.5 * 400000 / 1000)), 1e-9);
    ok('Shaft: key 10 × 8 side pressure (MPa)', r.key.p, 2 * 400000 / 35 / (3 * 55), 1e-9);
    ok('Fatigue and shaft ⓘ markers explained', r.miss, 0, 0); ok('Fatigue and shaft ⓘ markers', +(r.n >= 10), 1, 0); }
  // Welds and bolted joints in tension: EN 1993-1-8 fillet weld, weld group, VDI 2230 preload, load factor and fatigue limit by hand
  { await tab('weld'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const W = window.CMS.weld, v = [...document.querySelectorAll('#view-weld .ifo')];
      const w = { grade: 'S355', size: 'throat', a: 5, z: 7, L: 120, ends: 'no', n: 2, dir: 'trans', F: 100 };
      return { n: v.length, miss: v.filter(x => !window.CMS.ui.info[x.dataset.k]).length, fvw: W.fvwOf('S355'), s: W.weldCalc(w), t: W.weldCalc(w), g: W.wgroupCalc({ shape: 'box', b: 120, d: 120, P: 40, e: 0 }) }; });
    const fvw = 490 / (Math.sqrt(3) * 0.9 * 1.25);
    ok('Weld: fvw for S355 (MPa)', r.fvw, fvw, 1e-9); ok('Weld: simplified resistance = fvw·a·(L − 2a)·n', r.s.simp, fvw * 5 * 110 * 2, 1e-6);
    ok('Weld: transverse directional / simplified = √1.5', r.t.dir / r.t.simp, Math.sqrt(1.5), 1e-9);
    ok('Weld group: central load spreads evenly (N/mm)', r.g.fmax, r.g.P / r.g.Lw, 1e-6);
    ok('Weld ⓘ markers explained', r.miss, 0, 0);
    await tab('btens'); await p.waitForTimeout(200);
    const b = await p.evaluate(() => { const B = window.CMS.btens, v = [...document.querySelectorAll('#view-btens .ifo')];
      const s = { size: 12, cls: '8.8', mu: 0.12, muK: 0.12, nu: 90, method: 'torque', ls: 0, lk: 30, plate: 'steel', head: 'hex', DA: 40, n: 0.5, FA: 10, cyc: 'yes', Fk: 5, pG: 0 };
      return { n: v.length, miss: v.filter(x => !window.CMS.ui.info[x.dataset.k]).length, c: B.btCalc(s) }; });
    const P = 1.75, d2 = 12 - 0.649519 * P, d3 = 12 - 1.226869 * P, ds = (d2 + d3) / 2, As = Math.PI / 4 * ds * ds, k = 1.5 * d2 / ds * (P / (Math.PI * d2) + 1.155 * 0.12);
    ok('Bolt: M12 stress area (mm²)', b.c.As, 84.3, 0.1); ok('Bolt: VDI FMzul, M12 8.8, µ 0.12, ν 0.9 (N)', b.c.FMzul, 0.9 * 640 * As / Math.sqrt(1 + 3 * k * k), 1e-6);
    ok('Bolt: load factor between 0 and 1', +(b.c.phi > 0 && b.c.phi < 1), 1, 0); ok('Bolt: residual clamp FKR = FV − (1 − Φ)·FA', b.c.FKR, b.c.FV - (1 - b.c.phi) * 10000, 1e-6);
    ok('Bolt: fatigue limit σASV, M12 rolled (MPa)', b.c.sASV, 0.85 * (150 / 12 + 45), 1e-9);
    ok('Bolt ⓘ markers explained', b.miss, 0, 0); ok('Weld and bolt ⓘ markers', +(r.n + b.n >= 10), 1, 0); }
  // Inserts and composite joints: thread stripping by hand, every insert type has four drawn steps, bearing / net tension / shear-out
  { await tab('insert'); await p.waitForTimeout(200);
    const r = await p.evaluate(async () => { const N = window.CMS.inserts, C = window.CMS.cjoint, miss = new Set(), steps = [];
      for (const b of document.querySelector('#view-insert .card').querySelectorAll('.chip')) { b.click(); await new Promise(r => setTimeout(r, 30)); const f = document.querySelector('#view-insert svg.cnc-fig'); steps.push(f.querySelectorAll('circle[r="9"]').length); f.querySelectorAll('.ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k)); }
      document.querySelectorAll('#view-insert .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      return { types: Object.keys(N.TYPES).length, steps, miss: [...miss], s: N.stripCalc({ size: '6', parent: 'al6', cls: '8.8', Le: 9, De: 0 }), sti: N.stiMajor(8),
        c: C.cjCalc({ t: 4, d: 6.35, w: 32, e: 19, P: 7, Fbr: 700, Foht: 320, tau: 150, kf: 0.8, shear: 'double', cs: 0 }), cs: C.cjCalc({ t: 4, d: 6.35, w: 32, e: 19, P: 7, Fbr: 700, Foht: 320, tau: 150, kf: 1, shear: 'single', cs: 2 }), cl: C.clampCalc({ d: 6, dh: 6.4, Dw: 12, T: 6, K: 0.2, pz: 250 }) }; });
    const P = 1, As = Math.PI / 4 * ((6 - 0.649519 + 6 - 1.226869) / 2) ** 2, tau = 0.6 * 310;
    ok('Inserts: every type drawn in four steps', +(r.steps.length === r.types && r.steps.every(n => n === 4)), 1, 0);
    ok('Inserts: tapped M6 in 6082 strips at 0.6·Rm·0.75·π·d·Le (N)', r.s.Ft, tau * 0.75 * Math.PI * 6 * 9, 1e-6); ok('Inserts: engagement for bolt failure first (mm)', r.s.Lt, As * 800 / (tau * 0.75 * Math.PI * 6), 1e-9);
    ok('Inserts: STI major diameter M8 ≈ d + 1.3P', r.sti, 8 + 1.3 * 1.25, 1e-9);
    ok('Composite joint: bearing = Fbr·d·t·kf (N)', r.c.Pbr, 700 * 6.35 * 4 * 0.8, 1e-6); ok('Composite joint: net tension = σOHT·w·t·kf', r.c.Pnt, 320 * 32 * 4 * 0.8, 1e-6);
    ok('Composite joint: shear-out = 2(e − d/2)·t·τ·kf', r.c.Pso, 2 * (19 - 3.175) * 4 * 150 * 0.8, 1e-6); ok('Composite joint: countersunk single shear bearing', r.cs.Pbr, 700 * 6.35 * 3 * 0.8, 1e-6);
    ok('Composite joint: washer pressure (MPa)', r.cl.p, 6000 / (0.2 * 6) / (Math.PI / 4 * (144 - 6.4 ** 2)), 1e-9);
    ok('Insert and composite joint ⓘ markers explained', r.miss.length, 0, 0); }
  // Gears: geometry, contact ratio, forces, backlash, trains, planetary and worm by hand; Drives group; every ⓘ explained
  { await tab('gears'); await p.waitForTimeout(200);
    const r = await p.evaluate(async () => { const G = window.CMS.gears, miss = new Set();
      for (const b of document.querySelectorAll('#view-gears .chip')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-gears .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      const g = { m: 2, z1: 20, z2: 50, alpha: 20, beta: 0, b: 20, n1: 1000, P: 2, q: 'hobbed', sFP: 260, sHP: 720, E: 206000, cte: 11.5 };
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=gears]').dataset.sub, c: G.gearCalc(g), h: G.gearCalc({ ...g, beta: 15 }),
        bl: G.backlashCalc(g, { ds1: 50, ds2: 50, da: 20, cteH: 23, dTh: 0, dTg: 0 }), bt: G.backlashCalc(g, { ds1: 0, ds2: 0, da: 0, cteH: 23, dTh: 40, dTg: 40 }),
        tr: G.trainCalc({ n: 2, za1: 17, zb1: 59, t1: 'ext', za2: 19, zb2: 64, t2: 'ext', nin: 1450, Tin: 20, eta: 0.98 }), pl: G.planCalc({ zs: 24, zr: 72, np: 3, fix: 'ring', nin: 3000, Tin: 2 }),
        pc: G.planCalc({ zs: 30, zr: 78, np: 4, fix: 'carrier', nin: 1500, Tin: 10 }), w: G.wormCalc({ z1: 1, z2: 40, m: 2.5, d1: 25, an: 20, mu: 0.05, n1: 1400, T1: 4 }), y: G.lewisY(20) }; });
    const a20 = 20 * Math.PI / 180, ea = (Math.sqrt(22 ** 2 - (20 * Math.cos(a20)) ** 2) + Math.sqrt(52 ** 2 - (50 * Math.cos(a20)) ** 2) - 70 * Math.sin(a20)) / (Math.PI * 2 * Math.cos(a20));
    ok('Gears sit under Mechanical › Drives', +(r.grp === 'gdrive'), 1, 0);
    ok('Gears: ratio z2/z1', r.c.u, 2.5, 1e-12); ok('Gears: centre distance m(z1 + z2)/2 (mm)', r.c.a, 70, 1e-9); ok('Gears: helical pitch Ø m·z/cos β', r.h.d1, 40 / Math.cos(15 * Math.PI / 180), 1e-9);
    ok('Gears: contact ratio', r.c.ea, ea, 1e-9); ok('Gears: Ft = 2T/d (N)', r.c.Ft, 2000 * (2000 / (2 * Math.PI * 1000 / 60)) / 40, 1e-9); ok('Gears: Fr = Ft·tan α', r.c.Fr, r.c.Ft * Math.tan(a20), 1e-9);
    ok('Gears: undercut limit 2/sin²α', r.c.zmin, 2 / Math.sin(a20) ** 2, 1e-9); ok('Gears: Lewis Y at 20 teeth', r.y, 0.322, 1e-12); ok('Gears: ZE for steel ≈ 189.8', r.c.ZE, 189.8, 0.5);
    ok('Backlash: thinning·cos α + 2Δa·sin α (mm)', r.bl.jn, 0.1 * Math.cos(a20) + 0.04 * Math.sin(a20), 1e-12); ok('Backlash: minimum ⅔(0.06 + 0.0005a + 0.03m)', r.bl.jmin, 2 / 3 * (0.06 + 0.035 + 0.06), 1e-12);
    ok('Backlash: aluminium case opens the mesh when warm (mm)', r.bt.jn, 2 * 70 * (23 - 11.5) * 40e-6 * Math.sin(a20), 1e-12); ok('Backlash: arcmin at the wheel', r.bl.arc, r.bl.jt / 50 * 180 / Math.PI * 60, 1e-9);
    ok('Gear train: ratio is the product', r.tr.i, 59 / 17 * 64 / 19, 1e-12); ok('Gear train: two external meshes turn the same way', r.tr.sign, 1, 0);
    ok('Planetary: ring held 1 + zr/zs', r.pl.ratio, 4, 1e-12); ok('Planetary: planet teeth (zr − zs)/2', r.pl.zp, 24, 0); ok('Planetary: equal spacing check', +r.pl.asmOK, 1, 0); ok('Planetary: carrier held reverses', r.pc.ratio, -78 / 30, 1e-12);
    const g = Math.atan(2.5 / 25), ph = Math.atan(0.05 / Math.cos(a20));
    ok('Worm: efficiency tan γ / tan(γ + φ)', r.w.eta, Math.tan(g) / Math.tan(g + ph), 1e-12); ok('Worm: not self-locking at γ 5.7°, μ 0.05', +r.w.lock, 0, 0);
    ok('Gear ⓘ markers explained', r.miss.length, 0, 0); }
  // Springs: compression rate, Wahl, solid length, buckling, extension and torsion by hand; under Machine elements; every ⓘ explained
  { await tab('springs'); await p.waitForTimeout(200);
    const r = await p.evaluate(async () => { const S = window.CMS.springs, miss = new Set();
      for (const b of document.querySelectorAll('#view-springs .chip')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-springs .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      const w = { A: 2211, mexp: 0.145, G: 81700, E: 206000, rho: 7850 };
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=springs]').dataset.sub,
        c: S.compCalc({ ...w, d: 2, D: 16, na: 8, ends: 'cg', L0: 50, L1: 40, L2: 30, peen: 'no', seat: 'ff' }), lng: S.compCalc({ ...w, d: 2, D: 16, na: 30, ends: 'cg', L0: 150, L1: 140, L2: 130, peen: 'no', seat: 'pp' }),
        e: S.extCalc({ ...w, d: 1.6, D: 12, na: 24, Fi: 15, x: 25 }), t: S.torCalc({ ...w, d: 2, D: 20, na: 6, th: 90 }), wa: S.wahl(8) }; });
    const k = 81700 * 16 / (8 * 4096 * 8), K = (31 / 28) + 0.615 / 8;
    ok('Springs sit under Mechanical › Machine elements', +(r.grp === 'gdrive'), 1, 0);
    ok('Springs: Wahl factor at C = 8', r.wa, K, 1e-12); ok('Springs: rate Gd⁴/(8D³Na) (N/mm)', r.c.k, k, 1e-9);
    ok('Springs: solid length (Na + 2)·d, closed and ground', r.c.Ls, 20, 1e-9); ok('Springs: working force k·(L0 − L2) (N)', r.c.F2, k * 20, 1e-9);
    ok('Springs: stress Kw·8FD/(πd³) (MPa)', r.c.t2, K * 8 * k * 20 * 16 / (Math.PI * 8), 1e-9); ok('Springs: wire strength A/d^m', r.c.rm, 2211 / 2 ** 0.145, 1e-9);
    ok('Springs: short spring on flat plates is stable', +r.c.stable, 1, 0); ok('Springs: long pivoted spring buckles (L0 > 2.63D/ν)', +r.lng.stable, 0, 0);
    ok('Extension spring: force = Fi + k·x (N)', r.e.F, 15 + 81700 * 1.6 ** 4 / (8 * 1728 * 24) * 25, 1e-9);
    ok('Torsion spring: rate d⁴E/(10.8DN) per turn ÷ 360 (N·mm/°)', r.t.k, 16 * 206000 / (10.8 * 20 * 6) / 360, 1e-12); ok('Torsion spring: moment at 90° (N·m)', r.t.M, r.t.k * 90 / 1000, 1e-12);
    ok('Spring ⓘ markers explained', r.miss.length, 0, 0); }
  // Belts & chains: belt length, wrap, capstan tensions, shaft load; chain sprocket size, links, ripple; every ⓘ explained
  { await tab('belts'); await p.waitForTimeout(200);
    const r = await p.evaluate(async () => { const B = window.CMS.belts, miss = new Set();
      for (const b of document.querySelectorAll('#view-belts .chip')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-belts .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=belts]').dataset.sub,
        b: B.beltCalc({ sec: 'flat', d1: 200, d2: 400, C: 1500, P: 7.5, n1: 960, mu: 0.4, sf: 1 }), v: B.beltCalc({ sec: 'spa', d1: 125, d2: 125, C: 450, P: 5.5, n1: 1450, mu: 0.25, sf: 1 }),
        c: B.chainCalc({ ch: '16B', strands: 1, z1: 17, z2: 51, C: 800, P: 4, n1: 120, sf: 1 }) }; });
    const a = Math.asin(200 / 3000), th = Math.PI - 2 * a, v = Math.PI * 0.2 * 960 / 60, Fe = 7500 / v, q = Math.exp(0.4 * th), T1 = Fe * q / (q - 1), T2 = Fe / (q - 1);
    ok('Belts & chains sit under Mechanical › Machine elements', +(r.grp === 'gdrive'), 1, 0);
    ok('Belt: exact open length (mm)', r.b.L, 3000 * Math.cos(a) + Math.PI * 300 + a * 200, 1e-9); ok('Belt: wrap π − 2·asin((D − d)/2C)', r.b.th1, th, 1e-12);
    ok('Belt: effective pull P/v (N)', r.b.Fe, Fe, 1e-9); ok('Belt: capstan T1/T2 = e^μθ', r.b.T1 / r.b.T2, q, 1e-9);
    ok('Belt: shaft load √(T1² + T2² − 2T1T2cos θ) (N)', r.b.Fshaft, Math.sqrt(T1 ** 2 + T2 ** 2 - 2 * T1 * T2 * Math.cos(th)), 1e-9);
    ok('V-belt: wedge raises μ to μ/sin 19°', r.v.mu, 0.25 / Math.sin(19 * Math.PI / 180), 1e-12); ok('V-belt: equal pulleys give 180° wrap and shaft load T1 + T2', r.v.Fshaft, r.v.T1 + r.v.T2, 1e-6);
    const Cp = 800 / 25.4, Lr = 2 * Cp + 34 + (34 / (2 * Math.PI)) ** 2 / Cp;
    ok('Chain: sprocket PCD p/sin(180°/z) (mm)', r.c.d1, 25.4 / Math.sin(Math.PI / 17), 1e-9); ok('Chain: links rounded up to even', r.c.links, 2 * Math.ceil(Lr / 2), 0);
    ok('Chain: speed ripple 1 − cos(180°/z) (%)', r.c.ripple, (1 - Math.cos(Math.PI / 17)) * 100, 1e-12); ok('Chain: pull P/v (N)', r.c.F, 4000 / (17 * 25.4 * 120 / 60000), 1e-9);
    ok('Belt and chain ⓘ markers explained', r.miss.length, 0, 0); }
  // Linking: results from Gears fill the shaft card when its link chip is tapped
  { await tab('gears'); await p.waitForTimeout(150); const g = await p.evaluate(() => window.CMS.ui.linkGet('gear'));
    await tab('shaft'); await p.waitForTimeout(150);
    ok('Link: gear results offered on Shafts & bearings', await p.locator('#view-shaft .link-chip', { hasText: 'Gears, pinion shaft' }).count() >= 1 ? 1 : 0, 1, 0);
    await p.locator('#view-shaft .link-chip', { hasText: 'Gears, pinion shaft' }).first().click(); await p.waitForTimeout(100);
    const T = await p.locator('#view-shaft label.field', { hasText: 'Steady torque T' }).first().locator('input').inputValue();
    ok('Link: tapping the chip copies the pinion torque (N·m)', +T, g.T1, Math.max(0.06, g.T1 * 0.002)); }
  // Sandwich panels: rigidity, shear stiffness, deflection, skin and core stress, wrinkling; under Composite › Design; ⓘ explained
  { await p.click('.modes [data-mode=composite]'); await tab('sandwich'); await p.waitForTimeout(200);
    const r = await p.evaluate(async () => { const W = window.CMS.sandwich, miss = new Set();
      for (const b of document.querySelectorAll('#view-sandwich .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-sandwich .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=sandwich]').dataset.sub,
        c: W.swCalc({ tf: 1, c: 20, b: 100, L: 500, P: 1000, sup: 'ss3', Ef: 60000, sf: 450, rf: 1550, Gc: 40, tc: 1.2, Ec: 140, sc: 2.2, rc: 48, pad: 50 }) }; });
    const d = 21, D = 60000 * d * d * 100 / 2 + 60000 * 100 / 6, S = 40 * 100 * d * d / 20;
    ok('Sandwich panels sit under Composite › Design', +(r.grp === 'gcdes'), 1, 0);
    ok('Sandwich: D = Ef·tf·d²·b/2 + Ef·tf³·b/6', r.c.D, D, 1e-6); ok('Sandwich: S = Gc·b·d²/c', r.c.S, S, 1e-9);
    ok('Sandwich: deflection PL³/48D + PL/4S (mm)', r.c.defl, 1000 * 500 ** 3 / (48 * D) + 1000 * 500 / (4 * S), 1e-12);
    ok('Sandwich: skin stress M/(tf·d·b) (MPa)', r.c.sf, 1000 * 500 / 4 / (d * 100), 1e-9); ok('Sandwich: core shear V/(d·b) (MPa)', r.c.tau, 500 / (d * 100), 1e-12);
    ok('Sandwich: wrinkling 0.5·∛(Ef·Ec·Gc) (MPa)', r.c.swr, 0.5 * Math.cbrt(60000 * 140 * 40), 1e-9); ok('Sandwich: areal mass (kg/m²)', r.c.mass, (2 * 1550 + 48 * 20) / 1000, 1e-12);
    ok('Sandwich: far stiffer than a solid skin of the same mass', +(r.c.gain > 10), 1, 0);
    ok('Sandwich ⓘ markers explained', r.miss.length, 0, 0); }
  // Laminate failure: CLT single ply and cross-ply, criteria by hand, layup parser, presets; under Composite › Design; every ⓘ explained
  { await p.click('.modes [data-mode=composite]'); await tab('lamfail'); await p.waitForTimeout(250);
    const r = await p.evaluate(async () => { const F = window.CMS.lamfail, miss = new Set();
      for (const b of document.querySelectorAll('#view-lamfail .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-lamfail .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      const m = { E1: 181000, E2: 10300, G12: 7170, v12: 0.28, Xt: 1500, Xc: 1500, Yt: 40, Yc: 246, S: 68 }, one = [{ a: 0, t: 0.125, m }];
      const a1 = F.analyse(one), cp = a => a.map(x => ({ a: x, t: 0.125, m }));
      const ms = F.plyTable(one, a1, [100, 0, 0, 0, 0, 0])[0];
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=lamfail]').dataset.sub, Ex: a1.eng.Ex, ms: ms.ms.R, tw: ms.tw.R, th: F.critR('th', m, 0, 20, 0).R,
        sym: F.analyse(cp([0, 90, 90, 0])).coupled, uns: F.analyse(cp([0, 90])).coupled, n: F.parseLayup('[0/±45/90]s').length, rep: F.parseLayup('[0/90]2s').join(','),
        pr: (({ fpf, fff }) => ({ fpf, fff }))(F.progressive(cp([0, 90, 90, 0]), [100, 0, 0, 0, 0, 0], 'ms')) }; });
    const s1 = 100 / 0.125, F1 = 0, F11 = 1 / 1500 ** 2;
    ok('Laminate failure sits under Composite › Design', +(r.grp === 'gcdes'), 1, 0);
    ok('CLT: single 0° ply Ex = E1 (MPa)', r.Ex, 181000, 1e-9); ok('Max stress: 0° ply under Nx, R = Xt·t/Nx', r.ms, 1500 / s1, 1e-9);
    ok('Tsai-Wu: pure σ1 with Xt = Xc gives R = X/σ1', r.tw, (-F1 + Math.sqrt(F1 * F1 + 4 * F11 * s1 * s1)) / (2 * F11 * s1 * s1), 1e-9); ok('Tsai-Hill: pure σ2 gives R = Yt/σ2', r.th, 2, 1e-12);
    ok('Symmetric [0/90]s has no bending coupling', +r.sym, 0, 0); ok('Unsymmetric [0/90] is coupled', +r.uns, 1, 0);
    ok('Layup parser: [0/±45/90]s is 8 plies', r.n, 8, 0); ok('Layup parser: [0/90]2s', +(r.rep === '0,90,0,90,90,0,90,0'), 1, 0);
    ok('Cross-ply in tension: 90° plies crack before the fibres break', +(r.pr.fpf > 0 && r.pr.fpf < r.pr.fff), 1, 0);
    ok('Laminate failure ⓘ markers explained', r.miss.length, 0, 0); }
  // Linkages & cams: Grashof, crank-rocker swing and time ratio against a sweep, slider-crank stroke, cam peak speed and acceleration; every ⓘ explained
  { await p.click('.modes [data-mode=mechanical]'); await tab('linkage'); await p.waitForTimeout(250);
    const r = await p.evaluate(async () => { const K = window.CMS.linkage, miss = new Set();
      for (const b of document.querySelectorAll('#view-linkage .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-linkage .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      const L = { a: 100, b: 25, c: 95, d: 60, px: 50, py: 20, th2: 60, rpm: 45, branch: 'open' }, c = K.fbCalc(L);
      const i4 = c.t4u.indexOf(Math.max(...c.t4u)), j4 = c.t4u.indexOf(Math.min(...c.t4u)), d = Math.abs(c.ok[i4].th - c.ok[j4].th);
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=linkage]').dataset.sub, g: K.grashof(100, 25, 95, 60), tr: K.grashof(100, 70, 60, 50).G,
        swing: c.swing, sw: Math.max(...c.t4u) - Math.min(...c.t4u), Q: c.Q, Qs: Math.max(d, 360 - d) / Math.min(d, 360 - d),
        sc: K.scCalc({ r: 43, l: 145, e: 0, rpm: 6000, m: 0.45, th: 60 }), cam: K.camCalc({ h: 25, b1: 120, b2: 60, b3: 120, law: 'cyc', rpm: 120, Rb: 40, Rr: 10, m: 0.8, th: 60 }) }; });
    ok('Linkages & cams sit under Mechanical › Machine elements', +(r.grp === 'gdrive'), 1, 0);
    ok('Grashof: 25 + 100 ≤ 95 + 60, crank-rocker', +(r.g.G && r.g.crank), 1, 0); ok('Grashof: 50 + 100 > 70 + 60 is a triple rocker', +r.tr, 0, 0);
    ok('Four-bar: rocker swing matches a sweep (°)', r.swing, r.sw, 0.01); ok('Four-bar: time ratio matches a sweep', r.Q, r.Qs, 0.01);
    ok('Slider-crank: stroke 2r with no offset (mm)', r.sc.stroke, 86, 1e-9); ok('Slider-crank: mean speed 2·s·n (m/s)', r.sc.vm, 2 * 86 * 6000 / 60000, 1e-12);
    const w = 4 * Math.PI, B = 2 * Math.PI / 3;
    ok('Cam cycloidal: vmax 2hω/β (m/s)', r.cam.vmax, 2 * 25 * w / B / 1000, 1e-3); ok('Cam cycloidal: amax 2πhω²/β² (m/s²)', r.cam.amax, 2 * Math.PI * 25 * w * w / B / B / 1000, 1e-3);
    ok('Linkage and cam ⓘ markers explained', r.miss.length, 0, 0); }
  // Tolerance stack-up: worst case, RSS, mean shift, Monte Carlo against RSS, floating fastener; under Fasteners & fits; every ⓘ explained
  { await tab('tstack'); await p.waitForTimeout(250);
    const r = await p.evaluate(async () => { const T = window.CMS.tstack, miss = new Set();
      for (const b of document.querySelectorAll('#view-tstack .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-tstack .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      const rows = [['Housing bore depth', 41, 0.1, 0, 1], ['Bearing width', 12, 0, -0.12, -1], ['Spacer', 15, 0.05, -0.05, -1], ['Bearing width', 12, 0, -0.12, -1], ['Circlip thickness', 1.5, 0, -0.06, -1]].map(r => ({ n: r[0], nom: r[1], up: r[2], lo: r[3], dir: r[4] }));
      const o = { gmin: 0.1, gmax: 0.9, cp: 1, dist: 'normal' };
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=tstack]').dataset.sub, c: T.stackCalc(rows, o), mc: T.monteCarlo(rows, o), fl: window.CMS.gdt.posCalc({ mode: 'floating', F: 8, H: 9, Hmax: 9.2, T2: 0.2 }), fx: window.CMS.gdt.posCalc({ mode: 'fixed', F: 8, H: 9, Hmax: 9.2, T2: 0.2 }) }; });
    ok('Tolerance stack-up sits under Mechanical › Fasteners & fits', +(r.grp === 'gfast'), 1, 0);
    ok('Stack: nominal gap 41 − 12 − 15 − 12 − 1.5 (mm)', r.c.nom, 0.5, 1e-12); ok('Stack: mean gap with the deviations (mm)', r.c.mean, 0.7, 1e-12);
    ok('Stack: worst case Σt (mm)', r.c.wc, 0.25, 1e-12); ok('Stack: RSS √Σt² (mm)', r.c.rss, Math.sqrt(0.0131), 1e-12); ok('Stack: σ = RSS/3 at Cp 1 (mm)', r.c.sig, Math.sqrt(0.0131) / 3, 1e-12);
    ok('Monte Carlo: spread matches RSS σ', r.mc.sd, r.c.sig, 0.02); ok('Floating fastener: T = H − F (mm)', r.fl.T, 1, 1e-12); ok('Fixed fastener: T = H − F − T2 (mm)', r.fx.T, 0.8, 1e-12);
    ok('Stack-up ⓘ markers explained', r.miss.length, 0, 0); }
  // Hydraulics & pneumatics: cylinder forces and speeds, buckling, pump and motor, oil viscosity, accumulator, pneumatic air use; top-level tab; every ⓘ explained
  { await tab('fluid'); await p.waitForTimeout(250);
    const r = await p.evaluate(async () => { const H = window.CMS.fluid, miss = new Set();
      for (const b of document.querySelectorAll('#view-fluid .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-fluid .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      const b = document.querySelector('.tabs button[data-view=fluid]');
      return { miss: [...miss], top: !b.dataset.sub, c: H.cylCalc({ D: 100, d: 50, p: 200, Q: 40, stroke: 600, L: 1500, mount: 'pp', eta: 1, E: 206 }),
        pu: H.pumpCalc({ Vp: 28, n: 1450, p: 160, etv: 0.92, etm: 0.9, Vm: 80, mtv: 0.95, mtm: 0.9, ID: 16, Lm: 4, vg: 46, T: 45, line: 'pressure' }),
        v40: H.visc(46, 40), v100: H.visc(46, 100), a: H.accCalc({ dV: 1.5, p1: 120, p2: 200, p0: 105, proc: 'iso' }), n: H.pneuCalc({ D: 50, d: 20, p: 6, stroke: 300, cpm: 4, load: 400, t: 2, act: 'double', tube: 6, tl: 3, hours: 2000, price: 0.25 }) }; });
    const A = Math.PI * 2500, Aa = A - Math.PI * 625, I = Math.PI * 50 ** 4 / 64;
    ok('Hydraulics & pneumatics is its own Mechanical tab', +r.top, 1, 0);
    ok('Cylinder: push p·A (N)', r.c.Fp, 20 * A, 1e-9); ok('Cylinder: pull p·(A − a) (N)', r.c.Fr, 20 * Aa, 1e-9); ok('Cylinder: area ratio φ', r.c.phi, 4 / 3, 1e-12);
    ok('Cylinder: extend speed Q/A (m/s)', r.c.ve, 40e6 / 60 / A / 1000, 1e-12); ok('Cylinder: Euler buckling π²EI/(KL)² (N)', r.c.Pcr, Math.PI ** 2 * 206000 * I / 1500 ** 2, 1e-9);
    ok('Pump: flow Vg·n·ηv (L/min)', r.pu.Q, 28 * 1450 * 0.92 / 1000, 1e-12); ok('Motor: torque Δp·Vg·ηm/20π (N·m)', r.pu.Tm, 160 * 80 * 0.9 / (20 * Math.PI), 1e-12);
    ok('Oil: VG 46 is 46 cSt at 40 °C', r.v40, 46, 0.01); ok('Oil: VG 46 about 6.8 cSt at 100 °C', r.v100, 6.8, 0.05);
    const P0 = 106.013, P1 = 121.013, P2 = 201.013; ok('Accumulator: isothermal V0 = ΔV/(P0/P1 − P0/P2) (L)', r.a.V0, 1.5 / (P0 / P1 - P0 / P2), 1e-12);
    ok('Pneumatic: compressor about 7 kW per Nm³/min at 7 bar', r.n.kWper, 7.32, 0.01);
    ok('Hydraulics ⓘ markers explained', r.miss.length, 0, 0); }
  // Vibration & resonance: natural frequency, magnification, transmissibility, mounts, beam frequencies, unbalance; under Structures; every ⓘ explained
  { await tab('vib'); await p.waitForTimeout(250);
    const r = await p.evaluate(async () => { const V = window.CMS.vib, miss = new Set();
      for (const b of document.querySelectorAll('#view-vib .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-vib .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      const mo = V.mountCalc({ m: 300, n: 4, rpm: 1450, iso: 90, z: 0.05 });
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=vib]').dataset.sub, s: V.sdofCalc({ m: 150, k: 600, z: 0.06, f: 24.2, exc: 'force', F0: 60, Y: 0.1 }),
        mo, tmo: V.trans(mo.r, 0.05), b: V.beamCalc({ sup: 'cant', sec: 'rect', b: 40, h: 6, D: 20, t: 2, L: 400, E: 206, rho: 7850, M: 0, fx: 0 }), u: V.unbCalc({ M: 25, rpm: 2950, G: 6.3, mu: 2, r: 120 }) }; });
    const fn = Math.sqrt(600000 / 150) / (2 * Math.PI), rr = 24.2 / fn, M = 1 / Math.sqrt((1 - rr * rr) ** 2 + (2 * 0.06 * rr) ** 2);
    ok('Vibration & resonance sits under Mechanical › Structures', +(r.grp === 'gstruct'), 1, 0);
    ok('SDOF: fn = √(k/m)/2π (Hz)', r.s.fn, fn, 1e-12); ok('SDOF: magnification 1/√((1 − r²)² + (2ζr)²)', r.s.M, M, 1e-12);
    ok('SDOF: transmissibility', r.s.Tr, Math.sqrt(1 + (2 * 0.06 * rr) ** 2) * M, 1e-12); ok('SDOF: static deflection mg/k (mm)', r.s.dst, 150 * 9.81 / 600, 1e-12);
    ok('Mounts: chosen frequency ratio gives 90% isolation', r.tmo, 0.1, 1e-6);
    const I = 40 * 216 / 12, f1 = 1.8751 ** 2 / (2 * Math.PI * 400 ** 2) * Math.sqrt(206000 * 1000 * I / (7850e-9 * 240));
    ok('Beam: cantilever f1 = (1.875²/2πL²)√(EI/ρA) (Hz)', r.b.f1, f1, 1e-4); ok('Beam: second mode about 6.27 × the first', r.b.f[1] / r.b.f[0], (4.69409 / 1.8751) ** 2, 1e-4);
    ok('Unbalance: permissible U = 9549·G·M/n (g·mm)', r.u.U, 9549 * 6.3 * 25 / 2950, 1e-12);
    ok('Vibration ⓘ markers explained', r.miss.length, 0, 0); }
  // Pressure vessels & pipes: EN 13445 and ASME thickness, MAWP, PED category, B31.3 pipe wall, water hammer; under Structures; every ⓘ explained
  { await tab('pvessel'); await p.waitForTimeout(250);
    const r = await p.evaluate(async () => { const P = window.CMS.pvessel, miss = new Set();
      for (const b of document.querySelectorAll('#view-pvessel .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-pvessel .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=pvessel]').dataset.sub,
        s: P.shellCalc({ shape: 'cyl', Di: 600, L: 1500, t: 6, c: 1, p: 11, z: 0.85, Rp: 265, Rm: 410, E: 210, grp: 'gas2' }),
        pi: P.pipeCalc({ nps: '2', sch: '40', p: 10, Rp: 240, Rm: 415, E: 1, c: 0, mill: 12.5 }),
        fl: P.flowCalc({ fl: 'water', ID: 100, Q: 30, L: 200, K: 5, rough: 'steel', Ep: 200, t: 5, tcl: 0.1 }) }; });
    const f = Math.min(265 / 1.5, 410 / 2.4), S = Math.min(265 / 1.5, 410 / 3.5);
    ok('Pressure vessels & pipes sit under Mechanical › Structures', +(r.grp === 'gstruct'), 1, 0);
    ok('Shell: EN 13445 e = pDi/(2fz − p) + c (mm)', r.s.eEN, 1.1 * 600 / (2 * f * 0.85 - 1.1) + 1, 1e-12); ok('Shell: ASME t = PR/(SE − 0.6P) + c (mm)', r.s.eAS, 1.1 * 300 / (S * 0.85 - 0.66) + 1, 1e-12);
    ok('Shell: MAWP 2fze/(Di + e) (bar)', r.s.mawp, 2 * f * 0.85 * 5 / 605 * 10, 1e-12); ok('Shell: 11 bar × 500 L air receiver is PED Category IV', +(r.s.cat === 'Category IV'), 1, 0);
    const Sp = Math.min(160, 415 / 3), tr = 1 * 60.3 / (2 * (Sp + 0.4)), te = 3.91 * 0.875;
    ok('Pipe: B31.3 t = PD/2(SE + PY) (mm)', r.pi.treq, tr, 1e-12); ok('Pipe: 2" Sch 40 MAWP after mill tolerance (bar)', r.pi.mawp, 2 * Sp * te / (60.3 - 0.8 * te) * 10, 1e-12);
    const v = 30 / 3600 / (Math.PI * 0.01 / 4);
    ok('Water hammer: Joukowsky ρ·a·v (bar)', r.fl.dpJ, 998 * r.fl.a * v / 1e5, 1e-12); ok('Water hammer: steel pipe wave speed 1000–1450 m/s', +(r.fl.a > 1000 && r.fl.a < 1450), 1, 0);
    ok('Pressure vessel ⓘ markers explained', r.miss.length, 0, 0); }
  // Plating & finishes: Faraday plating rate, anodise time and build-up, sacrificial anode mass, galvanic couple, thread allowance; under Materials & finishes
  { await tab('plating'); await p.waitForTimeout(250);
    const r = await p.evaluate(async () => { const P = window.CMS.plating, miss = new Set();
      for (const b of document.querySelectorAll('#view-plating .chip:not(.link-chip)')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-plating .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=plating]').dataset.sub, mat: document.querySelector('.tabs button[data-view=materials]').dataset.sub,
        pl: P.plateCalc({ metal: 'nickel', th: 10, J: 4, eff: 95, A: 1 }), an: P.anodCalc({ proc: 't2', th: 15, J: 1.5, A: 1, alloy: 'a6' }),
        cp: P.cpCalc({ env: 'sea', A: 100, fc: 20, life: 10, L: 500, d: 100, an: 'zn', str: 'steel' }), g: P.galvCalc({ a: 6, b: 12, ra: 0.05, env: '0.25' }), gname: [P.GALV[6][0], P.GALV[12][0]],
        th: P.threadAllow(1.25, 'g'), h: P.threadAllow(1.25, 'h').tmax, svgs: document.querySelectorAll('#view-plating .cnc-wrap svg').length }; });
    ok('Plating & finishes sit under Mechanical › Materials & finishes, with Materials', +(r.grp === 'gmat' && r.mat === 'gmat'), 1, 0);
    ok('Plating: nickel at 4 A/dm², 95% efficient deposits J·η·M/(nFρ) ≈ 0.78 µm/min', r.pl.rate, 400 * 0.95 * 0.05869 / (2 * 96485 * 8900) * 1e6 * 60, 1e-3);
    ok('Plating: time = thickness ÷ rate (min)', r.pl.tmin, 10 / r.pl.rate, 1e-12);
    ok('Anodise: Type II time = t ÷ (0.31·J·alloy factor) (min)', r.an.tmin, 15 / (0.31 * 1.5 * r.an.A[1]), 1e-12); ok('Anodise: about a third of a Type II film builds outward', r.an.build, 15 * 0.33, 1e-12); ok('Anodise: shaft Ø grows 2 × build, thread pitch Ø 4 × build', r.an.dPitch / r.an.dShaft, 2, 1e-12);
    ok('Cathodic protection: anode mass = I × life × 8760 ÷ (u × capacity) (kg)', r.cp.M, r.cp.I * 10 * 8760 / (r.cp.An[2] * r.cp.An[1]), 1e-12); ok('Cathodic protection: 100 m² at 80 mA/m², 20% breakdown needs 1.6 A', r.cp.I, 1.6, 1e-9);
    ok('Galvanic: stainless in aluminium is 0.4 V apart and too much for 0.25 V', +(Math.abs(r.g.d - 0.4) < 1e-9 && !r.g.ok && /Stainless/.test(r.gname[0]) && /Aluminium/.test(r.gname[1])), 1, 0);
    ok('Thread: M8 6g allowance es = 15 + 11P = 28.75 µm, coating ≤ es/4', r.th.tmax, 28.75 / 4, 1e-12); ok('Thread: 6h leaves no room for a coating', r.h, 0, 0);
    ok('Plating page draws six figures', r.svgs, 6, 0); ok('Plating ⓘ markers explained', r.miss.length, 0, 0); }
  // New mechanical pages: sheet metal, lifting & rigging, GD&T & position, heat treatment; each in its group, presets work, every ⓘ explained
  { const pages = { sheet: 'gmake', rigging: 'gstruct', gdt: 'gfast', heattreat: 'gmat', print3d: 'gmake' }, R = {};
    for (const [v, g] of Object.entries(pages)) { await tab(v); await p.waitForTimeout(250);
      R[v] = await p.evaluate(async ([v]) => { const miss = new Set();
        for (const b of document.querySelectorAll(`#view-${v} .chip:not(.link-chip)`)) { b.click(); await new Promise(r => setTimeout(r, 20)); }
        document.querySelectorAll(`#view-${v} .ifo`).forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
        return { miss: [...miss], grp: document.querySelector(`.tabs button[data-view=${v}]`).dataset.sub, figs: document.querySelectorAll(`#view-${v} .cnc-wrap svg`).length, ifo: document.querySelectorAll(`#view-${v} .ifo`).length }; }, [v]);
      ok(`${v}: sits in its group (${g})`, +(R[v].grp === g), 1, 0); ok(`${v}: ⓘ markers explained`, R[v].miss.length, 0, 0); ok(`${v}: has diagrams with ⓘ markers`, +(R[v].figs >= 2 && R[v].ifo >= 3), 1, 0); }
    const c = await p.evaluate(() => { const S = window.CMS.sheet, G = window.CMS.rigging, D = window.CMS.gdt, H = window.CMS.heattreat;
      return { b: S.bendCalc({ mat: 'mild', t: 2, R: 2, A: 90, L1: 40, L2: 30, kmode: 'din', K: 0.4 }), k1: S.kDin(1, 1), k5: S.kDin(10, 1), br: S.brakeCalc({ mat: 'mild', t: 3, L: 150, vmode: 'auto', V: 0, how: 'air' }), bb: S.brakeCalc({ mat: 'mild', t: 3, L: 150, vmode: 'auto', V: 0, how: 'bottom' }),
        sl: G.slingCalc({ W: 1200, n: 2, beta: 30, hitch: 'straight' }), s4: G.slingCalc({ W: 3500, n: 4, beta: 50, hitch: 'choke' }), s70: G.slingCalc({ W: 1000, n: 2, beta: 65, hitch: 'straight' }), cg: G.cogCalc({ W: 2000, a: 600, b: 1400, h: 1500 }), ey: G.eyeCalc({ W: 500, n: 2, beta: 30, size: 2 }), ey0: G.eyeCalc({ W: 500, n: 2, beta: 0, size: 2 }),
        tp: D.posCheck({ feat: 'hole', lo: 8.4, hi: 8.6, act: 8.52, tol: 0.2, mod: 'M', dx: 0.09, dy: -0.12 }), tpin: D.posCheck({ feat: 'pin', lo: 5.99, hi: 6.0, act: 5.995, tol: 0.02, mod: 'M', dx: 0, dy: 0 }), tps: D.posCheck({ feat: 'hole', lo: 8.4, hi: 8.6, act: 8.52, tol: 0.2, mod: 'S', dx: 0.09, dy: -0.12 }),
        st: H.steelCalc({ steel: 'c4140', q: 'oil', sec: 40, temp: 550 }), thick: H.steelCalc({ steel: 'c45', q: 'oil', sec: 60, temp: 550 }), wq: H.steelCalc({ steel: 'c4140', q: 'water', sec: 20, temp: 550 }), al: H.ageCalc({ alloy: 'a6082', at: 170, ah: 9 }), un: H.ageCalc({ alloy: 'a7075', at: 120, ah: 4 }), ov: H.ageCalc({ alloy: 'a6082', at: 200, ah: 24 }) }; });
    const q = await p.evaluate(() => { const P = window.CMS.print3d, b = { b: 20, h: 10, walls: 2, noz: 0.4, inf: 0, Tw: 23, sf: 3 };
      return { xy: P.strengthCalc({ ...b, mat: 'pla', dir: 'xy' }), z: P.strengthCalc({ ...b, mat: 'pla', dir: 'z' }), hot: P.strengthCalc({ ...b, mat: 'pla', dir: 'xy', Tw: 60 }), sls: P.strengthCalc({ ...b, mat: 'pa12', dir: 'z' }),
        fit: P.fitCalc({ mat: 'petg', D: 6, fit: 'slide', axis: 'v', L: 100 }), c1: P.costCalc({ mat: 'pla', V: 10, A: 1000, H: 10, walls: 4, noz: 0.4, lh: 0.2, inf: 20, v: 50, sup: 0, rate: 0 }), c2: P.costCalc({ mat: 'pla', V: 100, A: 100, H: 10, walls: 4, noz: 0.4, lh: 0.2, inf: 20, v: 50, sup: 0, rate: 0 }) }; });
    const effP = (200 - 18.24 * 8.24) / 200;
    ok('3D printing: hollow bar keeps only its shell, 50 MPa × shell share (MPa)', q.xy.sig, 50 * effP, 1e-9); ok('3D printing: across the layers PLA keeps 55%', q.z.sig / q.xy.sig, 0.55, 1e-9);
    ok('3D printing: 60 °C is past the PLA heat deflection temperature', +(q.hot.margin < 0), 1, 0); ok('3D printing: SLS nylon is fully dense, 90% across layers (MPa)', q.sls.sig, 48 * 0.9, 1e-9);
    ok('3D printing: hole to model = (6 + 0.15 slide + 0.15 undersize) ÷ (1 − 0.4%)', q.fit.holeM, 6.3 / 0.996, 1e-9); ok('3D printing: 100 mm datum modelled at 100 ÷ 0.996', q.fit.Lm, 100 / 0.996, 1e-9);
    ok('3D printing: a thin part is all shell, mass = volume × density (g)', q.c1.mass, 12.4, 1e-9); ok('3D printing: shell area × walls × line width plus core × infill (cm³)', q.c2.ext, 17.6 + 82.4 * 0.2, 1e-9);
    const BA = Math.PI / 2 * (2 + 0.325 * 2);
    ok('Sheet: DIN 6935 K at R/t = 1 is 0.325, capped at 0.5 for large radii', c.k1 + c.k5, 0.825, 1e-9); ok('Sheet: bend allowance θ(R + Kt) (mm)', c.b.BA, BA, 1e-9);
    ok('Sheet: flat length = L1 + L2 − (2·OSSB − BA) (mm)', c.b.flat, 70 - (2 * 4 - BA), 1e-9); ok('Sheet: air bending force 1.33·Rm·t²·L/V with V = 8t (N)', c.br.F, 1.33 * 400 * 9 * 150 / 24, 1e-9); ok('Sheet: bottoming about 4 × air bending', c.bb.F / c.br.F, 4, 1e-9);
    ok('Rigging: 2-leg leg tension W/(2 cos β) (kg)', c.sl.T, 1200 / (2 * Math.cos(Math.PI / 6)), 1e-9); ok('Rigging: 2 legs within 45° mode factor 1.4, WLL each ≥ W/1.4', c.sl.need, 1200 / 1.4, 1e-9);
    ok('Rigging: 4-leg choke between 45° and 60° is 1.5 × 0.8', c.s4.M, 1.2, 1e-9); ok('Rigging: over 60° from vertical is not allowed', c.s70.M, 0, 0);
    ok('Rigging: off-centre load, vertical share of the near leg = W·b/(a+b)', c.cg.T1 * Math.cos(c.cg.t1), 1400, 1e-9); ok('Rigging: off-centre legs balance sideways', c.cg.T1 * Math.sin(c.cg.t1) - c.cg.T2 * Math.sin(c.cg.t2), 0, 1e-9);
    ok('Rigging: M12 pair at an angle allowed 0.7 × 340 kg, straight 2 × 340 kg', c.ey.allow + c.ey0.allow, 0.7 * 340 + 680, 1e-9);
    ok('GD&T: position = 2√(dx² + dy²)', c.tp.pos, 0.3, 1e-9); ok('GD&T: hole bonus at MMC = actual − smallest size', c.tp.bonus, 0.12, 1e-9); ok('GD&T: hole virtual condition = MMC − tol', c.tp.vc, 8.2, 1e-9);
    ok('GD&T: pin virtual condition = MMC + tol', c.tpin.vc, 6.02, 1e-9); ok('GD&T: no modifier, no bonus: 0.3 fails a Ø0.2 zone', +(!c.tps.posOk && c.tps.bonus === 0), 1, 0);
    ok('Heat treatment: 4140 tempered at 550 °C ≈ 36 HRC', c.st.hrc, 36, 1e-9); ok('Heat treatment: soak 1 h per 25 mm (min)', c.st.soak, 96, 1e-9);
    ok('Heat treatment: 60 mm C45 in oil does not through-harden', +c.thick.core, 1, 0); ok('Heat treatment: water quench of an alloy steel is flagged', +c.wq.crack, 1, 0);
    ok('Heat treatment: 6082 at 170 °C for 9 h reaches T6 yield', c.al.y, 260, 1e-9); ok('Heat treatment: 7075 for 4 h at 120 °C is under-aged', +(c.un.state === 'under-aged'), 1, 0); ok('Heat treatment: 6082 for 24 h at 200 °C is over-aged', +(c.ov.state === 'over-aged'), 1, 0); }
  // Pages added in v84 (quality, NDT, reliability, infusion, linear motion, moulding, noise, fans, process): each in its group, presets work, every ⓘ explained
  { const pages = { quality: 'gqual', ndt: 'gqual', reliab: 'gqual', infuse: 'gcman', linear: 'gdrive', mould: 'gmake', noise: 'gstruct', fans: 'gflow', procx: 'gflow' }, R = {};
    for (const [v, g] of Object.entries(pages)) { await p.click(`.modes [data-mode=${await p.evaluate(v => document.querySelector(`.tabs button[data-view=${v}]`).dataset.mode, v)}]`); await tab(v); await p.waitForTimeout(250);
      R[v] = await p.evaluate(async ([v]) => { const miss = new Set();
        for (const b of document.querySelectorAll(`#view-${v} .chip:not(.link-chip)`)) { b.click(); await new Promise(r => setTimeout(r, 20)); }
        document.querySelectorAll(`#view-${v} .ifo`).forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
        return { miss: [...miss], grp: document.querySelector(`.tabs button[data-view=${v}]`).dataset.sub, figs: document.querySelectorAll(`#view-${v} .cnc-wrap svg`).length, ifo: document.querySelectorAll(`#view-${v} .ifo`).length, cards: document.querySelectorAll(`#view-${v} .card`).length }; }, [v]);
      ok(`${v}: sits in its group (${g})`, +(R[v].grp === g), 1, 0); ok(`${v}: ⓘ markers explained`, R[v].miss.length, 0, 0); ok(`${v}: has diagrams with ⓘ markers`, +(R[v].figs >= 2 && R[v].ifo >= 3), 1, 0); }
    await p.click('.modes [data-mode=mechanical]');
    const q = await p.evaluate(() => { const Q = window.CMS.quality;
      return { c: Q.capCalc({ src: 'stats', side: 'two', lsl: 35, usl: 35.025, mu: 35.014, sd: 0.003 }), u: Q.capCalc({ src: 'stats', side: 'upper', lsl: 0, usl: 0.05, mu: 0.02, sd: 0.01 }), d: Q.capCalc({ src: 'data', side: 'two', lsl: 0, usl: 10, data: '4 5 6' }),
        st: Q.spcCalc({ pat: 'stable', n: 5, mu: 25, sd: 0.01 }), sh: Q.spcCalc({ pat: 'shift', n: 5, mu: 25, sd: 0.01 }), m: Q.msaCalc({ tol: 0.2, res: 0.001, cal: 0.004, rep: 0.003, rpd: 0.004, L: 800, dcte: 12, dT: 6 }),
        s: Q.sampCalc({ n: 50, c: 1, aql: 1, ltpd: 8, conf: 95 }), b: Q.binCdf(10, 0, 0.1) }; });
    ok('Quality: Cp = tolerance ÷ 6σ', q.c.Cp, 0.025 / 0.018, 1e-9); ok('Quality: Cpk = nearer limit distance ÷ 3σ', q.c.Cpk, 0.011 / 0.009, 1e-9);
    ok('Quality: one-sided limit has no Cp, Cpk from the upper side only', +(Number.isNaN(q.u.Cp)) + q.u.Cpk, 1 + 1, 1e-9); ok('Quality: Cpk 1 one-sided leaves 1350 ppm', q.u.ppm, 1350, 2);
    ok('Quality: pasted data give mean and sample σ (n−1)', q.d.mu + q.d.sd, 5 + 1, 1e-9);
    ok('Quality: X̄ limits = X̄̄ ± A₂R̄ (n = 5, A₂ 0.577)', (q.st.ucl - q.st.xbb) / q.st.rb, 0.577, 1e-9); ok('Quality: a stable process fires no rule', +(q.st.hit === null), 1, 0); ok('Quality: a 1.6σ shift is caught after it happens', +(q.sh.hit && q.sh.hit[0] >= 13), 1, 0);
    ok('Quality: temperature term L·ΔCTE·ΔT ÷ √3 (mm)', q.m.parts[4][1], 800 * 12e-6 * 6 / Math.sqrt(3), 1e-12); ok('Quality: U = 2·uc and TUR = (tol/2) ÷ U', q.m.tur, 0.1 / q.m.U, 1e-12);
    ok('Quality: gauge R&R = 6√(rep² + rpd²) ÷ tol', q.m.grr, 6 * 0.005 / 0.2 * 100, 1e-9); ok('Quality: binomial, no defect in 10 at 10%', q.b, 0.9 ** 10, 1e-12);
    ok('Quality: zero-failure sample to show < 8% with 95% confidence = ⌈ln 0.05 ÷ ln 0.92⌉', q.s.nz, Math.ceil(Math.log(0.05) / Math.log(0.92)), 0);
    const n = await p.evaluate(() => { const N = window.CMS.ndt, R = window.CMS.reliab, F = [0, 1, 2, 3, 4, 5].map(i => (i + 0.7) / 6.4);
      return { ut: N.utCalc({ mode: 'pe', mat: 'steel', d: 20, f: 5, D: 10, z: 12 }), tt: N.utCalc({ mode: 'tt', mat: 'cfrp', d: 6, f: 2.25, D: 12.7, z: 0 }), ec: N.ecCalc({ mat: 'al2024', f: 10, t: 3, z: 1.6 }), th: N.thCalc({ mat: 'cfrp', z: 1, L: 4, Dd: 10 }), th2: N.thCalc({ mat: 'cfrp', z: 3, L: 4, Dd: 3 }),
        wb: R.wbCalc({ src: 'param', beta: 2, eta: 1000, t: 500 }), fit: R.wfit(F.map(f => 800 * (-Math.log(1 - f)) ** (1 / 2.5))), g: R.gamma(5),
        par: R.sysCalc({ arr: 'par', n: 2, k: 1, lam: 200, t: 1000, mttr: 8 }), ser: R.sysCalc({ arr: 'series', n: 4, k: 4, lam: 20, t: 1000, mttr: 4 }), kn: R.sysCalc({ arr: 'kofn', n: 4, k: 3, lam: 100, t: 1000, mttr: 6 }),
        z: R.demoCalc({ mode: 'zero', R: 90, C: 90, tm: 1000, tt: 1000, beta: 2 }), z2: R.demoCalc({ mode: 'zero', R: 90, C: 90, tm: 1000, tt: 2000, beta: 2 }), m0: R.demoCalc({ mode: 'mtbf', C: 90, mtbf: 5000, r: 0, tt: 1000 }), m1: R.demoCalc({ mode: 'mtbf', C: 90, mtbf: 5000, r: 1, tt: 1000 }) }; });
    ok('NDT: pulse-echo back-wall time = 2d ÷ v (µs)', n.ut.t, 40 / 5920 * 1000, 1e-9); ok('NDT: wavelength v ÷ f, smallest defect λ/2 (mm)', n.ut.small, 5920 / 5000 / 2, 1e-12);
    ok('NDT: near field D² ÷ 4λ (mm)', n.ut.N, 100 / (4 * 1.184), 1e-9); ok('NDT: through-transmission path is one thickness', n.tt.path, 6, 0);
    ok('NDT: eddy-current δ = 1/√(πfμσ) in 2024 at 10 kHz (mm)', n.ec.d, 1000 / Math.sqrt(Math.PI * 1e4 * 4e-7 * Math.PI * 0.3 * 58e6), 1e-9); ok('NDT: flaw signal e^(−z/δ)', n.ec.rel, Math.exp(-1.6 / n.ec.d), 1e-12);
    ok('NDT: thermography peak comes near z² ÷ α', +(n.th.tp > 0.3 * n.th.ts && n.th.tp < 30 * n.th.ts), 1, 0); ok('NDT: a small deep defect barely shows', +(n.th2.cp < n.th.cp / 5), 1, 0);
    ok('Reliability: B10 = η(−ln 0.9)^(1/β)', n.wb.B10, 1000 * Math.sqrt(-Math.log(0.9)), 1e-9); ok('Reliability: MTTF = η·Γ(1 + 1/β)', n.wb.mttf, 1000 * Math.sqrt(Math.PI) / 2, 1e-6); ok('Reliability: Γ(5) = 24', n.g, 24, 1e-9);
    ok('Reliability: median-rank fit recovers β from exact quantiles', n.fit.beta, 2.5, 1e-9); ok('Reliability: and η', n.fit.eta, 800, 1e-6);
    ok('Reliability: two active redundant units, MTBF = 1.5 ÷ λ (h)', n.par.mttf, 1.5 / 2e-4, 1e-6); ok('Reliability: series failure rates add (h)', n.ser.mttf, 1 / 80e-6, 1e-6);
    { const r = Math.exp(-0.1); ok('Reliability: 3 of 4 = 4R³(1−R) + R⁴', n.kn.Rt, 4 * r ** 3 * (1 - r) + r ** 4, 1e-12); }
    ok('Reliability: success run, 90% at 90% confidence needs 22 units', n.z.n, 22, 0); ok('Reliability: twice the test time with β 2 needs a quarter (6)', n.z2.n, 6, 0);
    ok('Reliability: no failures, test time = MTBF × ln(1/(1−C))', n.m0.Ttot, 5000 * Math.log(10), 1e-3); ok('Reliability: one failure allowed, χ²(0.9, 4) ÷ 2 = 3.89', n.m1.x / 2, 3.8897, 1e-3); }
  // v85 calculators: infusion, linear motion, moulding and casting, noise, fans and ducts, process balances
  { const r = await p.evaluate(() => { const I = window.CMS.infuse, L = window.CMS.linear, M = window.CMS.mould, N = window.CMS.noise, F = window.CMS.fans, X = window.CMS.procx;
      const lin = { mode: 'linear', K: 3e-11, mu: 300, Vf: 52, L: 250, P: 0.95, gel: 60, W: 300, r0: 6, Pinj: 3 }, slope = 2 * 3e-11 * 0.95e5 / (0.48 * 0.3);
      const data = [1, 2, 4, 8].map(t => `${t} ${Math.sqrt(slope * t * 60) * 1000}`).join('\n'), fan = { ...F.OPRE.fan }, op = F.opCalc(fan);
      return { opd: op.curve(op.Q) - op.sys(op.Q), fill: I.fillCalc(lin), rtm: I.fillCalc({ ...lin, mode: 'rtm', Pinj: 4, L: 500 }), comp: I.compCalc({ fab: 'wc', n: 8, gsm: 300, P: 0.95, A: 0.5, waste: 25 }), perm: I.permCalc({ data, mu: 300, Vf: 52, P: 0.95 }),
        rail: L.railCalc({ type: 'ball', C: 8000, C0: 13500, n: 4, m: 120, F: 0, e: 60, D: 150, fw: 1.5, stroke: 400, cpm: 10 }),
        lead: L.axisCalc({ drive: 'lead', m: 15, orient: 'v', mu: 0.01, Fx: 0, s: 150, t: 3, dwell: 2, prof: 'trap', lead: 4, d: 12, L: 400, fix: 'fs', mu_s: 0.15, r: 20, Jm: 0.9 }),
        ball: L.axisCalc({ drive: 'ball', m: 40, orient: 'h', mu: 0.01, Fx: 0, s: 300, t: 0.6, dwell: 0.4, prof: 'trap', lead: 16, d: 16, L: 600, fix: 'fs', mu_s: 0.15, r: 20, Jm: 0.9 }),
        clamp: M.clampCalc({ mat: 'abs', A: 80, cav: 2, run: 15, t: 2, Lf: 150, V: 30, barrel: 150 }), cast: M.castCalc({ metal: 'al', mould: 'sand', L: 200, W: 120, T: 25, sleeve: 'no' }),
        cool: M.coolCalc({ mat: 'abs', t: 2, Tm: 240, Tw: 60, Te: 90, fill: 1, hold: 3, open: 4, cav: 2, D: 100 }),
        two: N.lvlCalc({ mode: 'free', list: '90 90', r: 1, Q: 1, S: 600, a: 0.1 }), ex: N.expCalc({ tasks: '88 4', snr: 25 }), enc: N.barCalc({ mode: 'enc', f: 1000, m: 1000, a: 1, open: 1 }),
        op, opN: F.opCalc({ ...fan, speed: op.nNeed }), duct: F.ductCalc({ fl: 'oil', mat: 'steel', shape: 'round', Q: 1, D: 25, L: 10, nb: 0, Kb: 0.3, nt: 0, Kx: 0 }),
        lev: F.levCalc({ hood: 'flange', x: 0.2, A: 0.05, Ls: 1, Af: 2, Vc: 0.5, dust: 'fume', Ld: 10, nb: 3, filt: 600 }),
        mix: X.mixCalc({ mode: 'mix', ma: 200, ca: 30, ta: 60, cpa: 3.6, mb: 300, cb: 0, tb: 15, cpb: 4.18 }), blend: X.mixCalc({ mode: 'blend', ca: 30, cb: 0, ct: 10, M: 50 }),
        dry: X.dryCalc({ F: 500, xi: 40, xo: 90, T0: 15, Tb: 100, cp: 2.8, hfg: 2260, eff: 60, price: 0.07 }),
        layer: X.exoCalc({ geo: 'layer', m: 0.5, rho: 1.15, dH: 450, cp: 1.8, Ea: 60, th: 120, Tref: 25, Ta: 22, h: 10, t: 3, htool: 100 }), pot: X.exoCalc({ geo: 'pot', m: 0.5, rho: 1.15, dH: 450, cp: 1.8, Ea: 60, th: 120, Tref: 25, Ta: 22, h: 10, t: 3, htool: 100 }),
        vent: X.ventCalc({ sol: 'acetone', use: 0.5, evap: 100, K: 3, target: 50, Vr: 300, Qin: 2000 }) }; });
    ok('Infusion: linear fill time = φμL² ÷ 2KΔP (s)', r.fill.t, 0.48 * 0.3 * 0.25 ** 2 / (2 * 3e-11 * 0.95e5), 1e-6); ok('Infusion: RTM clamp force = injection pressure × area (N)', r.rtm.clamp, 4e5 * 0.5 * 0.3, 1e-6);
    ok('Infusion: thickness × Vf × fibre density = areal fibre mass', r.comp.h * r.comp.Vf * r.comp.rf * 1000, 2400, 1e-9); ok('Infusion: permeability recovered from a flow-front log', r.perm.K, 3e-11, 1e-16);
    ok('Linear: rail life = (C ÷ fw·P)³ × 50 km', r.rail.Lkm, (8000 / (1.5 * r.rail.Pmax)) ** 3 * 50, 1e-9); ok('Linear: offset load P = W/n + 2We/(nD) (N)', r.rail.Pmax, 120 * 9.81 / 4 + 2 * 120 * 9.81 * 60 / (4 * 150), 1e-9);
    ok('Linear: a 4 mm lead on Ø12 leadscrew self-locks', +r.lead.self, 1, 0); ok('Linear: a horizontal ballscrew needs no holding torque', r.ball.Th, 0, 0);
    ok('Moulding: clamp = cavity pressure × projected area (kN)', r.clamp.F, 40 * 80 * 2 * 1.15 * 100 / 1000, 1e-9);
    ok('Moulding: cooling time s²/(π²α)·ln(8/π²·ΔT ratio) (s)', r.cool.tc, 4 / (Math.PI ** 2 * 0.09) * Math.log(8 / Math.PI ** 2 * 180 / 30), 1e-9); ok('Casting: Chvorinov t = B·(V/A)² (s)', r.cast.tc, 2.2 * (600000 / 64000) ** 2, 1e-9);
    ok('Noise: two equal sources add 3 dB', r.two.Lw, 90 + 10 * Math.log10(2), 1e-9); ok('Noise: 88 dB(A) for 4 h is LEX,8h 88 + 10 log(4/8) ≈ 85', r.ex.lex, 88 + 10 * Math.log10(0.5), 1e-9); ok('Noise: 1% open area caps an enclosure near 20 dB', r.enc.IL, 20, 0.1);
    ok('Fans: operating point lies on both curves', r.opd, 0, 1e-6); ok('Fans: the affinity-law speed lands on the duty flow', r.opN.Q, 2500, 1e-6); ok('Fans: shaft power = Δp·Q ÷ η (W)', r.op.P, r.op.H * r.op.Q / 3600 / r.op.eta, 1e-9);
    ok('Ducts: laminar friction f = 64 ÷ Re', r.duct.f * r.duct.Re, 64, 1e-9); ok('Ducts: Δp = f·L/D·ρv²/2 (Pa)', r.duct.dp, r.duct.f * 10 / 0.025 * r.duct.vp, 1e-9);
    ok('LEV: flanged hood Q = 0.75V(10x² + A) (m³/h)', r.lev.Q, 0.75 * 0.5 * (10 * 0.04 + 0.05) * 3600, 1e-9); ok('LEV: duct sized to keep transport velocity', +(r.lev.v >= r.lev.Vt), 1, 0);
    ok('Process: mixed strength by mass balance (%)', r.mix.c, 12, 1e-9); ok('Process: mixed temperature by energy balance (°C)', r.mix.Tm, (200 * 3.6 * 60 + 300 * 4.18 * 15) / (200 * 3.6 + 300 * 4.18), 1e-9);
    ok('Process: blend fraction = (target − B) ÷ (A − B) (kg)', r.blend.ma, 50 / 3, 1e-9); ok('Process: water removed = F(1 − x_in/x_out) (kg/h)', r.dry.W, 500 * (1 - 40 / 90), 1e-9);
    ok('Process: adiabatic rise = ΔH ÷ cp (K)', r.pot.dTad, 250, 1e-9); ok('Process: thin laminate on a metal tool stays stable, the same mass in a pot runs away', +(!r.layer.run && r.pot.run && r.pot.base.Tmax > r.layer.base.Tmax + 100), 1, 0);
    ok('Process: dilution airflow Q = K·G ÷ C (m³/s)', r.vent.Qw, 3 * (0.5e6 / 3600) / (500 * 58.1 / 24.45 * 0.5), 1e-9); }
  // Thermal figures move: flow dots, heat-loss waves and spinning rotors on every heat tab; still drawings in sketches
  { await p.click('.modes [data-mode=heat]'); const cnt = {};
    for (const v of ['cond', 'conv', 'trans', 'hx', 'psy', 'thermo']) { await tab(v); await p.waitForTimeout(250);
      cnt[v] = await p.evaluate(v => document.querySelectorAll(`#view-${v} .cnc-wrap svg :is(.th-dot, .th-rise, .th-spin, .th-flow, .th-glow, animate)`).length, v); }
    ok('Thermal: every heat tab has moving flow or heat in its figures', Object.values(cnt).filter(n => n > 0).length, 6, 0);
    const still = await p.evaluate(() => { const svg = document.querySelector('#view-thermo .cnc-wrap svg'), cl = svg.cloneNode(true); cl.querySelectorAll('.th-dot, animate, animateMotion').forEach(n => n.remove()); return cl.querySelectorAll('.th-dot').length; });
    ok('Thermal: sketches drop the moving dots', still, 0, 0); }
  // App-wide motion: figures on these tabs move; mechanisms get a Run button that swaps the still drawing for the moving one
  { const SEL = ':is(.th-dot, .th-rise, .th-spin, .th-flow, .th-glow, .spin, .fan-spin, animate, animateMotion, animateTransform)', moving = [];
    for (const [m, views] of [['mechanical', ['gears', 'belts', 'linkage', 'fluid', 'vib', 'pvessel', 'plating', 'cnc', 'sheet', 'rigging', 'gdt', 'heattreat', 'print3d', 'quality', 'ndt', 'reliab', 'linear', 'mould', 'noise']], ['composite', ['infuse']], ['heat', ['fans', 'procx']], ['electrical', ['diagrams']], ['radiation', ['light', 'infrared', 'gamma']], ['energy', ['wind', 'hydro', 'solar', 'nuclear', 'store']], ['systems', ['sdia']]]) {
      await p.click(`.modes [data-mode=${m}]`);
      for (const v of views) { await tab(v); await p.waitForTimeout(250); moving.push([v, await p.evaluate(([v, S]) => document.querySelectorAll(`#view-${v} svg ${S}`).length, [v, SEL])]); } }
    ok('Motion: every animated tab has moving parts in its figures', moving.filter(([, n]) => !n).map(([v]) => v).length, 0, 0);
    await p.click('.modes [data-mode=mechanical]'); await tab('linkage'); await p.waitForTimeout(300);
    const run = await p.evaluate(async () => { const w = [...document.querySelectorAll('#view-linkage .chart-wrap')].filter(w => w.querySelector('svg .mo-run')), b = w.map(x => x.querySelector(':scope > .sk-run')).filter(Boolean);
      const vis = sel => getComputedStyle(w[0].querySelector(sel)).display !== 'none', before = [vis('svg .mo-run'), vis('svg .mo-still')]; b[0].click(); await new Promise(r => setTimeout(r, 50));
      const after = [vis('svg .mo-run'), vis('svg .mo-still')], txt = b[0].textContent; b[0].click(); return { n: w.length, b: b.length, before, after, txt }; });
    ok('Motion: linkage, slider-crank and cam each have a Run / Stop button', run.b, 3, 0); ok('Motion: mechanisms start running; Stop shows the labelled still drawing', +(run.before[0] && !run.before[1] && !run.after[0] && run.after[1]), 1, 0);
    ok('Motion: button reads Run once stopped', +run.txt.includes('Run'), 1, 0);
    await tab('gears'); await p.waitForTimeout(250);
    const gr = await p.evaluate(() => { const svg = document.querySelector('#view-gears .cnc-wrap svg'), d = [...svg.querySelectorAll('animateTransform')].slice(0, 2).map(a => parseFloat(a.getAttribute('dur'))), z = t => +([...svg.querySelectorAll('text')].map(x => x.textContent).find(x => x.startsWith(t)) || '').replace(/\D+/g, '');
      return { d, z1: z('pinion z'), z2: z('wheel z') }; });
    ok('Motion: gear pair turns at the tooth ratio (wheel period ÷ pinion period = z2 ÷ z1)', gr.d.length === 2 ? gr.d[0] / gr.d[1] : 0, gr.z2 / gr.z1, 0.02);
    const sk = await p.evaluate(() => { const svg = document.querySelector('#view-gears .cnc-wrap svg'), cl = svg.cloneNode(true); cl.querySelectorAll('.th-dot, .mo-run, animate, animateMotion, animateTransform').forEach(n => n.remove()); return cl.querySelectorAll('animateTransform, .mo-run').length; });
    ok('Motion: sketches drop the animation', sk, 0, 0); }
  // Nuclear: plant output and fuel, enrichment balance and SWU, decay heat, kinetics; under Energy › Sources; every ⓘ explained
  { await p.click('.modes [data-mode=energy]'); await tab('nuclear'); await p.waitForTimeout(200);
    const r = await p.evaluate(async () => { const N = window.CMS.nuclear, miss = new Set();
      for (const b of document.querySelectorAll('#view-nuclear .chip')) { b.click(); await new Promise(r => setTimeout(r, 20)); }
      document.querySelectorAll('#view-nuclear .ifo').forEach(x => !window.CMS.ui.info[x.dataset.k] && miss.add(x.dataset.k));
      return { miss: [...miss], grp: document.querySelector('.tabs button[data-view=nuclear]').dataset.sub, pc: N.plantCalc({ Pt: 3000, eta: 33, cf: 90, bu: 50, enr: 4.5, tails: 0.25 }),
        e: N.enrichCalc(1, 4.5, 0.25), d: N.decay(3600, 365 * 86400), k: N.kinCalc({ rho: 100, beta: 650, l: 20, lam: 0.08 }), kp: N.kinCalc({ rho: 700, beta: 650, l: 20, lam: 0.08 }), v: N.Vf(0.045) }; });
    const V = x => (2 * x - 1) * Math.log(x / (1 - x)), F = (0.045 - 0.0025) / (0.00711 - 0.0025);
    ok('Nuclear sits under Energy › Sources', +(r.grp === 'gnsrc'), 1, 0);
    ok('Nuclear: electric = thermal × efficiency (MWe)', r.pc.Pe, 990, 1e-9); ok('Nuclear: fuel per year = MWd ÷ burnup (t)', r.pc.fuel, 3000 * 365 * 0.9 / 50000, 1e-12);
    ok('Nuclear: fissioned mass at 0.95 MWd/g (kg)', r.pc.fiss, 3000 * 365 * 0.9 / 0.95 / 1000, 1e-9);
    ok('Enrichment: feed per kg 4.5% at 0.25% tails', r.e.F, F, 1e-12); ok('Enrichment: SWU per kg', r.e.swu, V(0.045) + (F - 1) * V(0.0025) - F * V(0.00711), 1e-12); ok('Enrichment: SWU per kg ≈ 6.9', r.e.swu, 6.9, 0.1);
    ok('Decay heat 1 h after a year at power (Way–Wigner)', r.d, 0.0622 * (3600 ** -0.2 - (3600 + 365 * 86400) ** -0.2), 1e-15); ok('Decay heat 1 h ≈ 1%', r.d * 100, 1.0, 0.1);
    ok('Kinetics: 100 pcm period (β − ρ)/(λρ) + l/ρ (s)', r.k.tau, 550e-5 / (0.08 * 100e-5) + 20e-6 / 100e-5, 1e-9); ok('Kinetics: prompt jump β/(β − ρ)', r.k.jump, 650 / 550, 1e-12); ok('Kinetics: 700 pcm is prompt critical', +r.kp.prompt, 1, 0);
    ok('Nuclear ⓘ markers explained', r.miss.length, 0, 0); }
  // Figures: the Sketch and enlarge buttons sit in their own strip above the figure; enlarge opens and closes; ⓘ pop-up never covers its marker
  { await p.click('.modes [data-mode=heat]'); await tab('hx'); await p.waitForTimeout(250);
    const r = await p.evaluate(() => { const w = document.querySelector('#view-hx .chart-wrap.has-sk'), s = w.querySelector('svg').getBoundingClientRect(), b = [...w.querySelectorAll('.sk-copy, .sk-zoom')].map(x => x.getBoundingClientRect());
      return { n: b.length, clear: b.every(x => x.bottom <= s.top + 1) }; });
    ok('Figure buttons present', r.n, 2, 0); ok('Figure buttons clear of the figure', +r.clear, 1, 0);
    await p.locator('#view-hx .sk-zoom').first().click(); await p.waitForTimeout(150);
    ok('Enlarge opens a full-screen figure', await p.locator('.zoom-view .zoom-svg').count(), 1, 0);
    await p.keyboard.press('Escape'); ok('Enlarge closes with Escape', await p.locator('.zoom-view').count(), 0, 0);
    const g = p.locator('#view-hx .ifo').first(); await g.scrollIntoViewIfNeeded(); await g.click(); await p.waitForTimeout(150);
    ok('ⓘ pop-up clear of its marker', await p.evaluate(() => { const a = document.querySelector('.ifo.on circle:not(.ifo-hit)').getBoundingClientRect(), c = document.querySelector('.ifo-pop').getBoundingClientRect(); return +(a.right < c.left || a.left > c.right || a.bottom < c.top || a.top > c.bottom); }), 1, 0);
    await p.keyboard.press('Escape'); }
  // System diagrams: all vehicles drawn, markers explained, detailed view lists numbered connections
  { await p.click('.modes [data-mode=systems]'); await tab('sdia'); await p.waitForTimeout(200);
    const v = p.locator('#view-sdia'), rows = () => v.locator('tbody tr').count(), before = await rows();
    await v.locator('.chip', { hasText: 'Detailed' }).first().click(); await p.waitForTimeout(150);
    const after = await rows(), r = await p.evaluate(() => { const all = [...document.querySelectorAll('#view-sdia .ifo')]; return { n: all.length, miss: all.filter(g => !window.CMS.ui.info[g.dataset.k]).length, marks: document.querySelectorAll('#view-sdia .cnc-fig circle').length }; });
    ok('System diagram ⓘ markers explained', r.miss, 0, 0); ok('System diagram ⓘ markers', +(r.n >= 8), 1, 0); ok('Detailed view adds the connections table', +(after > before), 1, 0);
    await v.locator('.chip', { hasText: 'Overview' }).first().click(); }
  // search: card words, aliases and spellings land on the calculator, in the top three
  { const top = q => p.evaluate(q => window.CMS.search.find(q).slice(0, 3).map(h => h.t), q);
    for (const [q, want] of [['bolt preload', 'Bolted joint in tension'], ['euler', 'Columns and struts'], ['bend allowance', 'Bend allowance and flat pattern'], ['anodize thickness', 'Anodising aluminium'],
      ['hoop stress', 'Pressure vessel shell'], ['press fit', 'Fits & tolerances'], ['sling angle', 'Multi-leg sling'], ['heat sink', 'Heatsinks and electronics cooling'], ['bearing life', 'Rolling bearing life'],
      ['k factor', 'Bend allowance and flat pattern'], ['four bar', 'Four-bar linkage'], ['voltage drop', 'Wiring voltage drop'], ['mass and balance', 'Mass and balance']])
      ok(`search "${q}" finds ${want}`, +(await top(q)).includes(want), 1, 0);
    ok('search: nonsense finds nothing', (await p.evaluate(() => window.CMS.search.find('zzqx').length)), 0, 0); }
  // AI reading (own key): the schema lists every property and is strict; quotes map back to their line
  { const r = await p.evaluate(() => { const A = window.CMS.tds.ai, sa = A.schema('adh'), sp = A.schema('ply'), it = sa.properties.properties.items;
      return { na: it.properties.key.enum.length, np: sp.properties.properties.items.properties.key.enum.length, strict: sa.additionalProperties === false && it.additionalProperties === false, mix: !!sa.properties.mix && !sp.properties.mix,
        line: A.lineOf(['Title', 'Lap  shear strength (Al)   4570 psi', 'Tg 149 F'], 'lap shear strength (al) 4570 psi', 31.5), key: A.key() }; });
    ok('AI schema: adhesive properties', r.na, 9, 0); ok('AI schema: prepreg properties', r.np, 19, 0); ok('AI schema strict + mix for adhesives only', +(r.strict && r.mix), 1, 0); ok('AI quote finds its line', r.line, 1, 0); ok('No API key stored by default', +(r.key === ''), 1, 0); }
  await b.close(); console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
})();
