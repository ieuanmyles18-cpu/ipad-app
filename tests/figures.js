// Figure layout check: text overlapping text, ⓘ markers or graph lines, or leaving its figure, on every tab of every mode.
// Run: NODE_PATH=$(npm root -g) node tests/figures.js [mode,mode] [--presets]   (prints each problem; exits 1 if any)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ALL = process.argv.includes('--presets'), ONLY = process.argv.slice(2).find(a => !a.startsWith('--')) || '';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, serviceWorkers: 'block' }); const p = await ctx.newPage();
  const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' };
  await p.route('http://app.test/**', r => { let f = new URL(r.request().url()).pathname; if (f === '/') f = '/index.html'; const fp = path.join(__dirname, '..', f); fs.existsSync(fp) ? r.fulfill({ body: fs.readFileSync(fp), contentType: T[fp.split('.').pop()] || 'text/plain' }) : r.fulfill({ status: 404 }); });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://app.test/'); await p.waitForTimeout(900);
  const modes = await p.evaluate(() => [...document.querySelectorAll('.modes [data-mode]')].map(b => b.dataset.mode));
  let total = 0;
  for (const m of modes) {
    if (ONLY && !ONLY.split(',').includes(m)) continue;
    await p.click(`.modes [data-mode=${m}]`); await p.waitForTimeout(300);
    const views = await p.evaluate(m => [...document.querySelectorAll(`button[role=tab][data-mode=${m}]:not([data-group])`)].map(b => b.dataset.view), m);
    for (const v of views) {
      if (/^gl/.test(v)) continue;
      await p.evaluate(v => document.querySelector(`.tabs button[data-view="${v}"]`).click(), v); await p.waitForTimeout(400);
      const check = () => p.evaluate(v => {
        const out = [], sec = document.querySelector('#view-' + v);
        const R = e => e.getBoundingClientRect();
        const inter = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
        const svgs = [...sec.querySelectorAll('svg')].filter(s => s.closest('.card') && R(s).width > 120 && !s.closest('.ifo') && !s.parentElement.closest('svg'));
        svgs.forEach((s, si) => {
          const card = s.closest('.card'), title = (card.querySelector('h2,h3,.card-title')?.innerText || '').slice(0, 40), sr = R(s);
          if (!sr.width) return;
          const texts = [...s.querySelectorAll('text')].filter(t => !t.closest('.ifo') && t.textContent.trim() && getComputedStyle(t).display !== 'none' && t.getAttribute('opacity') !== '0').map(t => ({ t: t.textContent.trim().slice(0, 30), r: R(t), halo: t.classList.contains('halo') || !!t.closest('g.badge') })).filter(o => o.r.width > 0);
          const ifos = [...s.querySelectorAll('.ifo')].map(g => ({ k: g.dataset.k, r: R(g.querySelector('circle:not(.ifo-hit)')) }));
          const wrap = s.closest('.chart-wrap, .cnc-wrap'), sk = wrap ? [...wrap.querySelectorAll('button')].find(x => /Sketch/.test(x.innerText)) : null, skr = sk ? R(sk) : null;
          const sh = (a) => { const pad = 1; return { left: a.left + pad, right: a.right - pad, top: a.top + a.height * 0.18, bottom: a.bottom - a.height * 0.18 }; }; // trim font ascent/descent
          for (let i = 0; i < texts.length; i++) {
            const a = sh(texts[i].r);
            for (let j = i + 1; j < texts.length; j++) { const c = sh(texts[j].r), ar = inter(a, c); if (ar > 6) out.push(`${title} #${si}: text "${texts[i].t}" × "${texts[j].t}"`); }
            for (const f of ifos) if (inter(a, f.r) > 10) out.push(`${title} #${si}: text "${texts[i].t}" × ⓘ ${f.k}`);
            if (skr && inter(a, skr) > 4) out.push(`${title} #${si}: text "${texts[i].t}" × Sketch button`);
            if (a.left < sr.left - 2 || a.right > sr.right + 2 || a.top < sr.top - 2 || a.bottom > sr.bottom + 2) out.push(`${title} #${si}: text "${texts[i].t}" outside figure`);
          }
          // text lying across a thick data line (series, profiles, flows): sample each segment
          const segs = [];
          const sw = e => parseFloat(e.getAttribute('stroke-width') || getComputedStyle(e).strokeWidth) || 1;
          const M = s.getScreenCTM();
          const pt = (x, y, e) => { const m = e.getScreenCTM(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; };
          for (const e of s.querySelectorAll('polyline, line')) { if (e.closest('.ifo') || sw(e) < 1.8 || getComputedStyle(e).stroke === 'none' || e.getAttribute('stroke') === 'none') continue;
            const P = e.tagName === 'line' ? [[+e.getAttribute('x1'), +e.getAttribute('y1')], [+e.getAttribute('x2'), +e.getAttribute('y2')]] : (e.getAttribute('points') || '').trim().split(/\s+/).map(q => q.split(',').map(Number));
            for (let q = 1; q < P.length; q++) segs.push([pt(...P[q - 1], e), pt(...P[q], e)]); }
          for (const tx of texts.filter(q => !q.halo)) { const a = { left: tx.r.left + 2, right: tx.r.right - 2, top: tx.r.top + tx.r.height * 0.3, bottom: tx.r.bottom - tx.r.height * 0.3 };
            const hit = segs.some(([u, w]) => { for (let q = 0; q <= 20; q++) { const x = u[0] + (w[0] - u[0]) * q / 20, y = u[1] + (w[1] - u[1]) * q / 20; if (x > a.left && x < a.right && y > a.top && y < a.bottom) return true; } return false; });
            if (hit) out.push(`${title} #${si}: text "${tx.t}" across a line`); }
          for (let i = 0; i < ifos.length; i++) { for (let j = i + 1; j < ifos.length; j++) if (inter(ifos[i].r, ifos[j].r) > 10) out.push(`${title} #${si}: ⓘ ${ifos[i].k} × ⓘ ${ifos[j].k}`); if (skr && inter(ifos[i].r, skr) > 4) out.push(`${title} #${si}: ⓘ ${ifos[i].k} × Sketch button`); }
        });
        return out;
      }, v);
      const rep = await check();
      if (ALL) { const chips = p.locator(`#view-${v} .card .chip`), nc = await chips.count();
        for (let c = 0; c < nc; c++) { const ch = chips.nth(c); if (!(await ch.isVisible())) continue; const lab = (await ch.innerText()).slice(0, 24); await ch.click(); await p.waitForTimeout(120);
          if (await p.evaluate(v => document.querySelector('#view-' + v).hidden, v)) { await p.click(`.modes [data-mode=${m}]`); await p.waitForTimeout(150); await p.evaluate(v => document.querySelector(`.tabs button[data-view="${v}"]`).click(), v); await p.waitForTimeout(150); continue; } // a link chip jumped to another tab
          for (const x of await check()) if (!rep.includes(x)) rep.push(`[${lab}] ${x}`); } }
      if (rep.length) { console.log(`== ${m}/${v} (${rep.length})`); rep.forEach(x => console.log('  ' + x)); total += rep.length; }
    }
  }
  console.log(total ? `${total} figure layout problems` : 'figures: no overlaps', errs.length ? errs : ''); await b.close(); process.exit(total || errs.length ? 1 : 0);
})();
