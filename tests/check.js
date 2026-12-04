// Headless checks: loads the app in Chromium (files served from disk), then compares unit factors with exact
// definitions and a few calculator results with hand calculations. Run: node tests/check.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ serviceWorkers: 'block' });
  const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
  await p.route('http://app.test/**', r => { let f = new URL(r.request().url()).pathname; if (f === '/') f = '/index.html'; const fp = path.join(ROOT, f); fs.existsSync(fp) ? r.fulfill({ body: fs.readFileSync(fp), contentType: T[fp.split('.').pop()] }) : r.fulfill({ status: 404 }); });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://app.test/'); await p.waitForTimeout(1200);
  let fail = 0; const ok = (name, got, want, tol = 1e-4) => { const good = Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)); if (!good) fail++; console.log(good ? 'OK  ' : 'FAIL', name, got, good ? '' : `(want ${want})`); };
  // unit converter: drive the card
  await p.click('.modes [data-mode=mechanical]'); await p.locator('button[data-view=units]').click();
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
  await p.locator('button[data-view=struct]').click();
  ok('Beam 40×80 I (cm⁴)', await tileVal('struct', 'Second moment I'), 170.67, 1e-3);
  await p.click('.modes [data-mode=electrical]'); await p.locator('button[data-view=sensors]').click();
  ok('Pt100 at 120 °C (Ω)', await tileVal('sensors', 'Resistance'), 146.068, 1e-4);
  { const v = await tileVal('sensors', 'EMF (0 °C reference)'), d = Math.abs(v - 4.920), good = d < 0.02; if (!good) fail++; console.log(good ? 'OK  ' : 'FAIL', 'Type K EMF at 120 °C', v, `mV vs NIST 4.920 (${(d / 0.0407).toFixed(2)} °C, limit 0.5 °C)`); }
  await p.locator('button[data-view=heaters]').click();
  console.log(errs.length ? `PAGE ERRORS: ${errs.join(' | ')}` : 'no page errors'); if (errs.length) fail++;
  await b.close(); console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
})();
