// Offline cache. Bump VERSION when files change so iPads pick up the new data.
const VERSION = 'cms-v87';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'mech.js', 'thermal.js', 'electrical.js', 'kit.js', 'motion.js', 'info.js', 'process.js', 'struct.js', 'buckling.js', 'fshear.js', 'cjoint.js', 'gears.js', 'nuclear.js', 'belts.js', 'springs.js', 'sandwich.js', 'lamfail.js', 'linkage.js', 'tstack.js', 'fluid.js', 'vib.js', 'pvessel.js', 'plating.js', 'heattreat.js', 'gdt.js', 'rigging.js', 'sheet.js', 'print3d.js', 'procx.js', 'fans.js', 'noise.js', 'mould.js', 'linear.js', 'infuse.js', 'reliab.js', 'ndt.js', 'figkit.js', 'quality.js', 'inserts.js', 'weld.js', 'btens.js', 'fatigue.js', 'cnc.js', 'aero.js', 'shapes.js', 'systems.js', 'energy.js', 'radiation.js', 'heat.js', 'symbols.js', 'reference.js', 'glossary.js', 'shell.js', 'book.js', 'sketch.js', 'tds.js', 'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs', 'vendor/anthropic/anthropic.min.mjs', 'manifest.webmanifest',
  'data/adhesives.json', 'data/prepregs.json', 'data/fasteners.json', 'data/materials.json', 'data/tooling.json', 'data/adhesive_curves.json', 'data/glossary.json', 'data/reference.json', 'data/formulas.json', 'data/troubleshoot.json', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (fresh data when online), cache fallback (works offline).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // cache: 'no-cache' revalidates with the server every time, so the browser's HTTP cache can never serve a stale file
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
    if (!res.ok) return res;
    const copy = res.clone();
    caches.open(VERSION).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match(e.request, { ignoreSearch: true }))));
});
