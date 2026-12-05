/* Mechanical: Inserts & rivnuts (Joints group). Thread insert and blind nut types with step-by-step fitting figures,
   hole and tool sizes, and a thread-stripping check (tapped thread against wire thread and key-locking inserts).
   Sizes are typical: the insert maker's chart and installation instructions take precedence. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b';
const PARENT = '#46536a', METAL = '#c9d3df', TOOL = '#7d8899', PLAST = '#5d6b80', SKIN = '#3f6f94', POT = '#d9a441', ADH = '#e9c46a', COPPER = '#c47a3a';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const rect = (x, y, w, h, fill, o = {}) => sv('rect', { x, y, width: w, height: h, fill, stroke: o.s ?? STEEL, 'stroke-width': o.sw || 1, rx: o.rx || 0, 'fill-opacity': o.op ?? null });

// ---------- drawing parts (cross-sections, centre line cx) ----------
const Y0 = 86, Y1 = 158;                       // solid parent block
const block = (cx, r, hb = 140, c = PARENT, taper = 0) => sv('path', { d: r ? `M${cx - 62} ${Y0} H${cx - r} L${cx - r + taper} ${hb} L${cx} ${hb + r * 0.55} L${cx + r - taper} ${hb} L${cx + r} ${Y0} H${cx + 62} V${Y1} H${cx - 62} Z` : `M${cx - 62} ${Y0} H${cx + 62} V${Y1} H${cx - 62} Z`, fill: c, stroke: STEEL });
const zig = (x, y1, y2, dir, p = 6, c = DIM) => { let d = `M${x} ${y1}`; for (let y = y1; y + p <= y2 + 0.01; y += p) d += ` L${x + dir * 3} ${y + p / 2} L${x} ${y + p}`; return sv('path', { d, fill: 'none', stroke: c, 'stroke-width': 1 }); };
const walls = (cx, r, y1, y2, c) => [zig(cx - r, y1, y2, -1, 6, c), zig(cx + r, y1, y2, 1, 6, c)];
const dia = (x, y, s) => `${x},${y - s} ${x + s},${y} ${x},${y + s} ${x - s},${y}`;
const coil = (cx, r, y1, y2) => { const k = []; for (let y = y1; y + 6 <= y2 + 0.01; y += 6) for (const s of [-1, 1]) k.push(sv('polygon', { points: dia(cx + s * (r - 1), y + 3, 3), fill: METAL, stroke: '#8d99ab', 'stroke-width': 0.6 })); return k; };
const spin = (x, y) => [sv('path', { d: `M${x - 9} ${y} A9 4 0 1 0 ${x + 9} ${y}`, fill: 'none', stroke: AMBER, 'stroke-width': 1.4 }), head(x - 4, y + 4.2, x + 9, y, AMBER, 5)];
function drill(cx, r, yt, yb) { // twist drill with its point at yb
  const tip = yb - r * 0.55, k = [sv('path', { d: `M${cx - r} ${yt} V${tip} L${cx} ${yb} L${cx + r} ${tip} V${yt} Z`, fill: TOOL, stroke: METAL })];
  for (let y = yt + 4; y < tip - 4; y += 9) k.push(ln(cx - r, y + 6, cx + r, y, { c: '#55606f', w: 1.2 }));
  return k.concat(spin(cx, yt - 6));
}
function tap(cx, r, yt, yb) { // tap: threaded flanks, short lead
  return [sv('path', { d: `M${cx - r + 2} ${yt} V${yb - 6} L${cx - r + 5} ${yb} H${cx + r - 5} L${cx + r - 2} ${yb - 6} V${yt} Z`, fill: TOOL, stroke: METAL }), zig(cx - r + 2, yt + 22, yb - 8, -1, 6, METAL), zig(cx + r - 2, yt + 22, yb - 8, 1, 6, METAL), ...spin(cx, yt - 6)];
}
const handle = (cx, y) => [rect(cx - 26, y - 6, 52, 7, TOOL, { rx: 3, s: METAL })];
const sheet = (cx, r, y = 104, t = 8, c = PARENT) => [rect(cx - 62, y, 62 - r, t, c), rect(cx + r, y, 62 - r, t, c)];
// key-locking insert: wall from r-5 to r, two keys
function keyIns(cx, r, yt, yb, keyUp) {
  const k = [rect(cx - r, yt, 5, yb - yt, METAL, { s: '#8d99ab' }), rect(cx + r - 5, yt, 5, yb - yt, METAL, { s: '#8d99ab' }), zig(cx - r + 5, yt + 2, yb - 2, 1, 5, '#55606f'), zig(cx + r - 5, yt + 2, yb - 2, -1, 5, '#55606f')];
  const ky = keyUp ? yt - 16 : yt; for (const s of [-1, 1]) k.push(rect(cx + s * (r - 2.5) - 1.5, ky, 3, 26, AMBER, { s: 'none' }));
  return k;
}
// blind rivet nut: flange on the face, body through the sheet; set = bulge behind
function rivnut(cx, yF, set, petals) {
  const r = 9, k = [rect(cx - 15, yF - 8, 30, 8, METAL, { s: '#8d99ab' })];
  if (!set) { k.push(rect(cx - r, yF, 3, 34, METAL, { s: '#8d99ab' }), rect(cx + r - 3, yF, 3, 34, METAL, { s: '#8d99ab' }), zig(cx - r + 3, yF + 20, yF + 32, 1, 4, '#55606f'), zig(cx + r - 3, yF + 20, yF + 32, -1, 4, '#55606f')); return k; }
  if (petals) { for (const s of [-1, 1]) k.push(rect(cx + s * r - (s < 0 ? 0 : 3), yF, 3, 9, METAL, { s: '#8d99ab' }), sv('path', { d: `M${cx + s * r} ${yF + 9} L${cx + s * 26} ${yF + 11} L${cx + s * 26} ${yF + 14} L${cx + s * (r - 3)} ${yF + 13} Z`, fill: METAL, stroke: '#8d99ab' }), rect(cx + s * r - (s < 0 ? 0 : 3), yF + 13, 3, 12, METAL, { s: '#8d99ab' }));
    k.push(zig(cx - r + 3, yF + 14, yF + 24, 1, 4, '#55606f'), zig(cx + r - 3, yF + 14, yF + 24, -1, 4, '#55606f')); return k; }
  for (const s of [-1, 1]) k.push(sv('path', { d: `M${cx + s * r} ${yF} V${yF + 9} Q${cx + s * 18} ${yF + 14} ${cx + s * r} ${yF + 19} V${yF + 30} H${cx + s * (r - 3)} V${yF + 19} Q${cx + s * 15} ${yF + 14} ${cx + s * (r - 3)} ${yF + 9} V${yF} Z`, fill: METAL, stroke: '#8d99ab' }));
  k.push(zig(cx - r + 3, yF + 20, yF + 28, 1, 4, '#55606f'), zig(cx + r - 3, yF + 20, yF + 28, -1, 4, '#55606f')); return k;
}
const mandrel = (cx, yt, yb) => [rect(cx - 3, yt, 6, yb - yt, TOOL, { s: METAL }), rect(cx - 16, yt - 12, 32, 12, TOOL, { s: METAL, rx: 2 })];
function clinch(cx, yH, set) { // head yH..yH+16, shank below with undercut
  const k = [rect(cx - 14, yH, 28, 16, METAL, { s: '#8d99ab' }), rect(cx - 8, yH + 16, 16, 12, METAL, { s: '#8d99ab' }), zig(cx - 5, yH + 2, yH + 26, 1, 4, '#55606f'), zig(cx + 5, yH + 2, yH + 26, -1, 4, '#55606f')];
  if (set) for (const s of [-1, 1]) k.push(sv('polygon', { points: `${cx + s * 8},${yH + 17} ${cx + s * 12},${yH + 17} ${cx + s * 8},${yH + 22}`, fill: PARENT, stroke: AMBER, 'stroke-width': 1 }));
  return k;
}
function sandwich(cx, rSkin, rCore) {
  const k = [rect(cx - 62, 88, 62 - rSkin, 4, SKIN), rect(cx + rSkin, 88, 62 - rSkin, 4, SKIN), rect(cx - 62, 140, 124, 4, SKIN)];
  for (let x = cx - 58; x <= cx + 58; x += 8) if (Math.abs(x - cx) > rCore) k.push(ln(x, 92, x, 140, { c: '#9b8a5a', w: 1 }));
  return k;
}
const potIns = (cx, top = 84) => [rect(cx - 13, top, 26, 4, METAL, { s: '#8d99ab' }), rect(cx - 8, top + 4, 16, 128 - top, METAL, { s: '#8d99ab' }), rect(cx - 13, 128, 26, 4, METAL, { s: '#8d99ab' }), zig(cx - 4, top + 6, 126, 1, 4, '#55606f'), zig(cx + 4, top + 6, 126, -1, 4, '#55606f'),
  sv('circle', { cx: cx - 10.5, cy: top + 2, r: 1.4, fill: '#222' }), sv('circle', { cx: cx + 10.5, cy: top + 2, r: 1.4, fill: '#222' })];
const potting = (cx, y1 = 92, op = 0.75) => sv('path', { d: `M${cx - 22} ${y1} H${cx - 8} V128 H${cx - 13} V132 H${cx + 13} V128 H${cx + 8} V${y1} H${cx + 22} V140 H${cx - 22} Z`, fill: POT, 'fill-opacity': op, stroke: 'none' });
function knurl(cx, yt, yb, r = 9) { const k = [sv('path', { d: `M${cx - r} ${yt} H${cx + r} V${yb} H${cx - r} Z`, fill: '#c8a86a', stroke: '#8a7040' })]; for (let y = yt + 3; y < yb - 2; y += 5) k.push(ln(cx - r, y, cx - r + 3, y + 3, { c: '#6b5530' }), ln(cx + r, y, cx + r - 3, y + 3, { c: '#6b5530' })); k.push(zig(cx - 4, yt + 2, yb - 2, 1, 4, '#6b5530'), zig(cx + 4, yt + 2, yb - 2, -1, 4, '#6b5530')); return k; }
const press = (cx, y1, y2) => arrow(cx, y1, cx, y2, AMBER, 1.8);

// ---------- insert types: what, where, how to fit (4 drawn steps), tools, checks, faults ----------
const TYPES = {
  wire: { name: 'Wire thread insert', aka: 'Helicoil type, STI', ifo: 'inwire',
    what: 'A coil of diamond-section stainless or phosphor bronze wire wound into an oversize tapped hole. Its inner face forms a standard thread; its outer face spreads the load into the parent over a larger diameter.',
    use: 'Aluminium, magnesium, cast iron and plastics; repairing stripped threads; spark plugs; threads that are taken apart often. Free-running or screw-locking (a polygon coil that grips the bolt).',
    steps: [['Drill the STI tap\ndrill size', cx => [block(cx, 10), ...drill(cx, 10, 34, 140)]],
      ['Tap with the STI tap\n(oversize), clear chips', cx => [block(cx, 10), ...walls(cx, 10, 88, 136), ...tap(cx, 10, 40, 134)]],
      ['Wind in with the tool\nto 0.25–0.5 P below', cx => [block(cx, 10), ...walls(cx, 10, 88, 136), ...coil(cx, 10, 92, 134), rect(cx - 4, 40, 8, 96, TOOL, { s: METAL }), ...handle(cx, 40), ln(cx - 6, 136, cx + 2, 136, { c: AMBER, w: 2.4 })]],
      ['Break off the tang\nwith the punch', cx => [block(cx, 10), ...walls(cx, 10, 88, 136), ...coil(cx, 10, 92, 134), rect(cx - 3, 48, 6, 70, TOOL, { s: METAL }), ...press(cx + 18, 52, 76), ln(cx - 6, 144, cx + 3, 141, { c: AMBER, w: 2.4 }), ii(cx + 26, 140, 'intang')]]],
    tools: 'STI drill, STI tap (hand or machine; plug and bottoming for blind holes), installation tool with prewinder for M8+, tang break-off punch, extraction tool.',
    checks: 'Top coil 0.25–0.5 pitch below the face; no coil sticking up; tang removed (in through holes, or tangless types); standard plug gauge enters freely, or the locking type grips by the stated torque.',
    faults: 'Coil stretches or jumps out: tap too worn or hole oversize. Coil sits proud: hole not deep enough or tap not to depth. Bolt seizes: insert not wound in to depth or coil damaged; extract and refit.' },
  key: { name: 'Key-locking insert', aka: 'Keensert type, solid', ifo: 'inkey',
    what: 'A solid thick-walled bush threaded inside and out. Two or four keys are driven down through slots in its outer thread into the parent, locking it against turning out.',
    use: 'Aluminium, magnesium and composite parts that need a very strong, permanent, repairable thread: aircraft fittings, gearbox cases, vehicle frames. Thin-wall types repair a stripped thread with one size step.',
    steps: [['Drill the outer\nthread tap drill', cx => [block(cx, 13), ...drill(cx, 13, 34, 140)]],
      ['Countersink lightly,\ntap the outer thread', cx => [block(cx, 13), ...walls(cx, 13, 88, 136), ...tap(cx, 13, 40, 134)]],
      ['Screw in to 0.25–0.75\nmm below the face', cx => [block(cx, 13), ...walls(cx, 13, 88, 136), ...keyIns(cx, 13, 92, 132, true), rect(cx - 5, 44, 10, 66, TOOL, { s: METAL }), ...handle(cx, 44)]],
      ['Drive the keys down\nwith the drive tool', cx => [block(cx, 13), ...walls(cx, 13, 88, 136), ...keyIns(cx, 13, 92, 132, false), rect(cx - 13, 60, 6, 32, TOOL, { s: METAL }), rect(cx + 7, 60, 6, 32, TOOL, { s: METAL }), rect(cx - 15, 54, 30, 6, TOOL, { s: METAL }), ...press(cx, 24, 50), ii(cx + 32, 74, 'inkeys')]]],
    tools: 'Drill and standard tap for the outer thread, countersink, installation tool (screws in on the inner thread), key drive tool and hammer; removal by drilling out the inner bore and collapsing the keys.',
    checks: 'Insert below the surface by the stated amount; keys flush with or below the top of the insert and fully driven; inner thread gauges.',
    faults: 'Keys stand proud: insert not deep enough or keys hit the thread bottom; insert turns: keys not driven or hole oversize; cracked boss: wall too thin, keep edge distance about 1 outer diameter.' },
  rivnut: { name: 'Blind rivet nut', aka: 'rivnut, rivet bush', ifo: 'inrivnut',
    what: 'A thin-walled threaded bush fitted from one side. Pulling the thread up with the tool collapses the plain part of the body into a bulge behind the sheet, clamping it to the flange.',
    use: 'Thin sheet, tube and extrusions where there is no access behind: panels, enclosures, vehicle body and frame, furniture. Round, knurled or hexagon bodies resist turning; open or closed ends.',
    steps: [['Drill to the body\nsize, deburr', cx => [...sheet(cx, 9), ...drill(cx, 9, 40, 124)]],
      ['Spin the nut onto\nthe tool mandrel', cx => [...sheet(cx, 9), ...rivnut(cx, 64, false), ...mandrel(cx, 44, 96), ...press(cx + 28, 64, 90)]],
      ['Insert flush and\nsqueeze the tool', cx => [...sheet(cx, 9), ...rivnut(cx, 104, false), ...mandrel(cx, 84, 136), ...arrow(cx + 26, 96, cx + 26, 70, AMBER, 1.8)]],
      ['Bulge clamps behind;\nspin the mandrel out', cx => [...sheet(cx, 9), ...rivnut(cx, 104, true), ...spin(cx, 80), ii(cx + 34, 124, 'inbulge')]]],
    tools: 'Drill to the body size, hand, lever or spin-pull tool (pneumatic or battery for production) with the right mandrel and nose, set by stroke or by force.',
    checks: 'Flange tight on the face; nut does not spin when a bolt is tightened to the stated torque; thread gauges; bulge formed evenly (cut a sample when setting up a new grip or material).',
    faults: 'Spins in the hole: hole oversize, under-set or wrong grip range; use hexagon or knurled bodies. Thread pulled: over-set by stroke. Bulge on the wrong side or flange lifted: sheet beyond the grip range.' },
  split: { name: 'Large-flange or slotted rivnut', aka: 'split body, for plastics and composites', ifo: 'insplit',
    what: 'A blind rivet nut with a wide flange and a body slotted lengthwise. When set, the slotted part folds into petals that spread over the back face instead of a narrow bulge.',
    use: 'Thin or soft sheet that a normal bulge would crush or pull through: fibreglass and carbon panels, plastics, thin aluminium; also oversize or slightly oval holes.',
    steps: [['Drill clean (backing\nboard), no edge damage', cx => [...sheet(cx, 9, 104, 8, SKIN), ...drill(cx, 9, 40, 124)]],
      ['Spin onto the tool;\ncheck the grip range', cx => [...sheet(cx, 9, 104, 8, SKIN), ...rivnut(cx, 64, false), ...mandrel(cx, 44, 96), ...press(cx + 28, 64, 90)]],
      ['Insert, set by force\nnot by stroke', cx => [...sheet(cx, 9, 104, 8, SKIN), ...rivnut(cx, 104, false), ...mandrel(cx, 84, 136), ...arrow(cx + 26, 96, cx + 26, 70, AMBER, 1.8)]],
      ['Petals spread the\nload on the back face', cx => [...sheet(cx, 9, 104, 8, SKIN), ...rivnut(cx, 104, true, true), ...spin(cx, 80), ii(cx + 36, 136, 'inpetal')]]],
    tools: 'As a blind rivet nut; a force-limited setting tool helps in composites. Wet-install with sealant or adhesive where moisture or turning is a concern.',
    checks: 'No cracking or crushing round the hole on either face; flange flat; turning torque above the bolt tightening torque.',
    faults: 'Crushed laminate: setting force too high, use a larger flange or a bonded insert; spins: add adhesive or choose a hexagon body.' },
  clinch: { name: 'Self-clinching nut', aka: 'press nut, clinch nut', ifo: 'inclinch',
    what: 'A nut with a knurled collar and an undercut. Pressed into a punched hole, it pushes the sheet metal into the undercut, locking it permanently and flush on one side.',
    use: 'Sheet metal enclosures, chassis and brackets made in volume, in sheet softer than the nut (steel nuts in aluminium or mild steel, stainless nuts in stainless up to its hardness limit).',
    steps: [['Punch the hole to\nsize, no chamfer', cx => [...sheet(cx, 8), rect(cx - 7, 46, 14, 46, TOOL, { s: METAL }), ...press(cx + 20, 52, 84)]],
      ['Place the shank in\nfrom the punch side', cx => [...sheet(cx, 8), ...clinch(cx, 70, false), ...press(cx + 28, 64, 86)]],
      ['Squeeze between\nflat parallel anvils', cx => [...sheet(cx, 8), ...clinch(cx, 88, false), rect(cx - 30, 72, 60, 14, TOOL, { s: METAL }), rect(cx - 30, 114, 22, 22, TOOL, { s: METAL }), rect(cx + 8, 114, 22, 22, TOOL, { s: METAL }), ...press(cx, 40, 68)]],
      ['Sheet flows into the\nundercut: head flush', cx => [...sheet(cx, 8), ...clinch(cx, 88, true), ii(cx + 32, 124, 'inflow')]]],
    tools: 'Punch and die (or laser-cut hole to tolerance), press with flat parallel anvils: hydraulic or pneumatic press, or an arbor press for a few. Never hammer.',
    checks: 'Head flush with or just above the sheet face and square; no gap under the collar; push-out and torque-out on samples; thread gauges after pressing.',
    faults: 'Falls out or spins: hole oversize, sheet too thin or harder than the nut, or not pressed fully. Distorted thread: over-pressed. Sheet bulges: too near an edge or bend, keep the stated edge distance.' },
  selftap: { name: 'Self-tapping insert', aka: 'thread-cutting bush', ifo: 'inself',
    what: 'A hardened bush with a coarse outer thread and cutting slots or holes that cut its own thread into the parent as it is driven, with a standard thread inside.',
    use: 'Aluminium and zinc castings, wood, and hard plastics where tapping is awkward, especially in assembly lines and for repairs.',
    steps: [['Drill to the stated\nsize, light chamfer', cx => [block(cx, 11), ...drill(cx, 11, 34, 140)]],
      ['Fit on a driver\n(bolt and lock nut)', cx => [block(cx, 11), ...keyIns(cx, 13, 40, 74, false).slice(0, 4), rect(cx - 5, 30, 10, 54, TOOL, { s: METAL }), ...handle(cx, 30)]],
      ['Drive in square,\nslots first', cx => [block(cx, 11), ...walls(cx, 11, 88, 112), ...keyIns(cx, 13, 92, 126, false).slice(0, 4), rect(cx - 5, 56, 10, 56, TOOL, { s: METAL }), ...handle(cx, 56), ...spin(cx, 44)]],
      ['Stop just below the\nface; remove driver', cx => [block(cx, 11), ...walls(cx, 11, 88, 126), ...keyIns(cx, 13, 92, 126, false).slice(0, 4), ln(cx + 10, 118, cx + 13, 126, { c: AMBER, w: 2 }), ii(cx + 32, 118, 'inslot')]]],
    tools: 'Drill, driver (threaded mandrel with a lock nut, or a power driver with a setting tool), cutting oil for aluminium.',
    checks: 'Square to the face and just below it; chips held in the slot or cleared; bolt runs in freely.',
    faults: 'Cracked boss: hole too small or wall too thin; insert runs crooked: start it square, use a guide; insert backs out with the bolt: driver tightened against the insert, or hole too large.' },
  heat: { name: 'Heat-set or ultrasonic insert', aka: 'for thermoplastics', ifo: 'inheat',
    what: 'A knurled brass or stainless bush pressed into a hole in a thermoplastic part with a heated tip (or ultrasonic horn). The plastic melts locally, flows into the knurls and grips it when cool.',
    use: 'Moulded and 3D-printed thermoplastics (ABS, PC, nylon, PP, PETG): housings and covers that are opened often. Not for thermosets.',
    steps: [['Mould or drill the\n(tapered) hole', cx => [block(cx, 8, 140, PLAST, 1), ...drill(cx, 8, 34, 140)]],
      ['Set the insert on\nthe hole; hot tip', cx => [block(cx, 8, 140, PLAST, 1), ...knurl(cx, 64, 86), rect(cx - 6, 40, 12, 24, RED, { s: '#ff9b9b' }), T(cx + 24, 52, 'hot', { s: 10, c: RED })]],
      ['Press slowly: melt\nflows into the knurls', cx => [block(cx, 8, 140, PLAST, 1), ...knurl(cx, 88, 114), rect(cx - 6, 64, 12, 24, RED, { s: '#ff9b9b' }), ...press(cx + 22, 56, 80), sv('path', { d: `M${cx - 9} ${Y0} q-6 -3 -9 0 M${cx + 9} ${Y0} q6 -3 9 0`, fill: 'none', stroke: AMBER })]],
      ['Hold flat until cool;\nflush and square', cx => [block(cx, 8, 140, PLAST, 1), ...knurl(cx, 88, 114), ii(cx + 30, 104, 'inknurl')]]],
    tools: 'Soldering-iron style insertion tool with a tip for the size and a temperature control, or a heat-staking or ultrasonic press for production; a flat plate to hold it flush while it cools.',
    checks: 'Flush (or 0.1–0.3 mm proud and then pressed flat), square, no melt in the thread, no sink marks or cracks on the boss; pull-out and torque-out on samples.',
    faults: 'Melt in the thread: tip too hot or pressed too far; insert lifts later: removed tip before cooling; crooked: use a press or a guide; cracked boss: wall too thin, about 2× the insert outside diameter.' },
  potted: { name: 'Potted insert in sandwich panel', aka: 'honeycomb insert', ifo: 'inpotted',
    what: 'A flanged bush set into a hole through one skin of a honeycomb or foam sandwich panel. Resin potting injected through it fills the cut-back core round it and bonds it to both skins.',
    use: 'Aircraft floor and interior panels, satellite and racing car structure, any sandwich panel that needs a local hard point. Through (both skins) or blind (one skin), flush or proud.',
    steps: [['Drill the skin; undercut\nthe core with the cutter', cx => [...sandwich(cx, 10, 22), rect(cx - 3, 40, 6, 60, TOOL, { s: METAL }), rect(cx - 20, 100, 40, 8, TOOL, { s: METAL }), ...spin(cx, 32)]],
      ['Fit the insert with its\ntab level to the face', cx => [...sandwich(cx, 10, 22), ...potIns(cx), rect(cx - 24, 78, 48, 6, '#7aa7d1', { s: '#a8c8e8', op: 0.8 })]],
      ['Inject potting until\nit comes out the vent', cx => [...sandwich(cx, 10, 22), potting(cx, 112, 0.75), ...potIns(cx), rect(cx - 24, 78, 48, 6, '#7aa7d1', { s: '#a8c8e8', op: 0.8 }), rect(cx - 52, 40, 12, 30, TOOL, { s: METAL, rx: 2 }), ...arrow(cx - 46, 70, cx - 14, 82, AMBER, 1.6)]],
      ['Cure, remove the tab;\ncheck flush, proof test', cx => [...sandwich(cx, 10, 22), potting(cx), ...potIns(cx), ii(cx + 36, 124, 'inpotting')]]],
    tools: 'Drill or end mill for the skin, core undercut tool (bent wire or T-cutter), insert with fixing tab, potting compound in a cartridge or syringe, cure oven or room temperature.',
    checks: 'Potting visible at the vent hole; insert flush within the drawing tolerance and square; no voids (tap test or X-ray on critical inserts); pull-out and shear tests on witness panels.',
    faults: 'Low pull-out: core not undercut, potting voids, or skin contaminated. Insert proud or tilted: tab not seated. Skin cracks: insert too close to an edge or another insert.' },
  bonded: { name: 'Bonded-on stud or nut', aka: 'surface-bonded fastener', ifo: 'inbond',
    what: 'A stud, nut or bracket on a wide perforated base that is bonded to the surface with adhesive, so no hole is drilled through the part.',
    use: 'Composite structures, sealed tanks and pressure hulls, painted panels and cable or pipe clips where a hole would weaken, leak or show.',
    steps: [['Abrade and solvent-\nclean the area', cx => [block(cx, 0), ...[-30, -10, 10, 30].map(x => ln(cx + x - 8, 82, cx + x + 8, 82, { c: AMBER, w: 1.4 }))]],
      ['Apply adhesive to\nthe base', cx => [block(cx, 0), rect(cx - 24, 62, 48, 6, METAL, { s: '#8d99ab' }), rect(cx - 3, 30, 6, 32, METAL, { s: '#8d99ab' }), rect(cx - 22, 68, 44, 4, ADH, { s: 'none' }), ...press(cx + 34, 52, 78)]],
      ['Press on with the\nfixture until cured', cx => [block(cx, 0), rect(cx - 26, 82, 52, 4, ADH, { s: 'none' }), rect(cx - 24, 76, 48, 6, METAL, { s: '#8d99ab' }), rect(cx - 3, 44, 6, 32, METAL, { s: '#8d99ab' }), sv('path', { d: `M${cx - 40} 86 V50 H${cx + 40} V86`, fill: 'none', stroke: TOOL, 'stroke-width': 4 })]],
      ['Remove the fixture;\nfillet all round', cx => [block(cx, 0), rect(cx - 26, 82, 52, 4, ADH, { s: 'none' }), rect(cx - 24, 76, 48, 6, METAL, { s: '#8d99ab' }), rect(cx - 3, 44, 6, 32, METAL, { s: '#8d99ab' }), ii(cx + 38, 72, 'infillet')]]],
    tools: 'Abrasive pad and solvent, adhesive (often a structural acrylic or epoxy, UV-cure for some types), positioning fixture or clip, timer.',
    checks: 'Continuous adhesive fillet all round the base; base fully seated; no load until the stated cure; proof torque or pull on samples or on each part where specified.',
    faults: 'Pops off: poor surface preparation or loaded before cure; low torque strength: base too small for the load, add more fasteners.' },
  nutplate: { name: 'Riveted nutplate', aka: 'anchor nut', ifo: 'innutplate',
    what: 'A self-locking nut held loosely in a small bracket riveted behind a sheet, so a bolt or screw can be fitted from the front without holding the nut. Floating types allow for hole misalignment.',
    use: 'Aircraft and vehicle access panels, fairings and covers removed often; behind skins with no access. Two-lug, one-lug (corner) and gang channel types.',
    steps: [['Drill the bolt hole,\nthen use the jig', cx => [...sheet(cx, 6), rect(cx - 30, 92, 60, 10, TOOL, { s: METAL }), ...drill(cx - 22, 2, 52, 116), rect(cx - 4, 70, 8, 22, TOOL, { s: METAL })]],
      ['Rivet holes drilled;\ncountersink if flush', cx => [...sheet(cx, 6), rect(cx - 24, 104, 4, 8, '#1d2430', { s: 'none' }), rect(cx + 20, 104, 4, 8, '#1d2430', { s: 'none' }), ...[-22, 22].map(x => sv('path', { d: `M${cx + x - 5} 104 L${cx + x - 2} 108 H${cx + x + 2} L${cx + x + 5} 104 Z`, fill: '#1d2430' }))]],
      ['Rivet the nutplate\non the back face', cx => [...sheet(cx, 6), rect(cx - 30, 112, 60, 4, METAL, { s: '#8d99ab' }), rect(cx - 10, 116, 20, 16, METAL, { s: '#8d99ab' }), ...[-22, 22].map(x => [rect(cx + x - 2, 102, 4, 18, METAL, { s: '#8d99ab' }), rect(cx + x - 5, 100, 10, 4, METAL, { s: '#8d99ab' })]), ...press(cx + 46, 70, 96)]],
      ['Bolt starts by hand;\nnut floats', cx => [...sheet(cx, 6), rect(cx - 30, 112, 60, 4, METAL, { s: '#8d99ab' }), rect(cx - 10, 116, 20, 16, METAL, { s: '#8d99ab' }), ...[-22, 22].map(x => rect(cx + x - 5, 100, 10, 4, METAL, { s: '#8d99ab' })), rect(cx - 4, 60, 8, 72, TOOL, { s: METAL }), rect(cx - 9, 54, 18, 6, TOOL, { s: METAL }), ii(cx + 30, 144, 'infloat')]]],
    tools: 'Nutplate drill jig (dummy nut on a pin in the bolt hole), drills for rivet holes, countersink cutter with a microstop, rivet squeezer or gun, sealant if wet installed.',
    checks: 'Nut aligned with the hole and still floating; rivets set to the standard; screw enters by hand, then shows the locking torque in the stated range.',
    faults: 'Bolt cross-threads: nutplate fitted off-centre or misaligned panel; locking torque too low after many uses: replace the nutplate.' },
  weldnut: { name: 'Weld nut', aka: 'projection weld nut', ifo: 'inweld',
    what: 'A steel nut with small projections or a pilot on one face that is resistance welded to sheet steel, leaving a permanent nut on the back.',
    use: 'Steel car bodies, frames, white goods and steel fabrications in volume; where the thread must survive later painting or galvanising.',
    steps: [['Punch the pilot\nhole', cx => [...sheet(cx, 7), rect(cx - 6, 46, 12, 46, TOOL, { s: METAL }), ...press(cx + 20, 52, 84)]],
      ['Locate the nut on\nthe electrode pin', cx => [...sheet(cx, 7), rect(cx - 14, 112, 28, 16, METAL, { s: '#8d99ab' }), rect(cx - 2, 64, 4, 70, TOOL, { s: METAL }), rect(cx - 22, 134, 44, 14, COPPER, { s: '#e0a070' }), ...[-10, 10].map(x => sv('polygon', { points: `${cx + x - 3},112 ${cx + x + 3},112 ${cx + x},108`, fill: METAL }))]],
      ['Weld: projections\nmelt, nut seats', cx => [...sheet(cx, 7), rect(cx - 14, 112, 28, 16, METAL, { s: '#8d99ab' }), rect(cx - 22, 134, 44, 14, COPPER, { s: '#e0a070' }), rect(cx - 22, 80, 44, 24, COPPER, { s: '#e0a070' }), ...press(cx, 52, 76), sv('circle', { cx: cx - 10, cy: 112, r: 2.5, fill: AMBER }), sv('circle', { cx: cx + 10, cy: 112, r: 2.5, fill: AMBER })]],
      ['Gauge the thread;\npush-out on samples', cx => [...sheet(cx, 7), rect(cx - 14, 112, 28, 16, METAL, { s: '#8d99ab' }), zig(cx - 4, 114, 126, 1, 4, '#55606f'), zig(cx + 4, 114, 126, -1, 4, '#55606f'), ii(cx + 32, 120, 'inproj')]]],
    tools: 'Punch, resistance (projection) welder with locating pin electrodes, nut feeder in production; thread protection or a run-through tap after coating.',
    checks: 'Nut square and on centre; weld nugget at every projection (push-out or torque-out on samples); thread clear of spatter.',
    faults: 'Weak weld: wrong current or force, or coated sheet; spatter in the thread: weld settings or a pin not protecting the thread; nut off-centre: worn locating pin.' },
};

// ---------- sizes (typical; check the maker's chart) ----------
const SIZES = [3, 4, 5, 6, 8, 10, 12, 16, 20];
const PITCH = { 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 16: 2, 20: 2.5 };
const TAPD = { 3: 2.5, 4: 3.3, 5: 4.2, 6: 5, 8: 6.8, 10: 8.5, 12: 10.2, 16: 14, 20: 17.5 };
const STID = { 3: 3.2, 4: 4.2, 5: 5.2, 6: 6.3, 8: 8.4, 10: 10.5, 12: 12.5, 16: 16.5, 20: 20.75 };
const RIVH = { 3: 5, 4: 6, 5: 7, 6: 9, 8: 11, 10: 13, 12: 16 };
const CLH = { 3: [4.22, 0.8], 4: [5.41, 0.8], 5: [6.35, 0.8], 6: [8.75, 1.4], 8: [10.5, 1.4], 10: [14, 2.3] };
const stiMajor = d => d + 1.3 * PITCH[d];
const keyOD = d => Math.round(1.6 * d + 1);

// ---------- thread stripping ----------
const PARENTS = { al6: [310, 'Aluminium 6082-T6'], al7: [570, 'Aluminium 7075-T6'], cast: [230, 'Cast aluminium A356-T6'], mg: [250, 'Magnesium AZ91 cast'], gjl: [250, 'Grey iron GJL-250'], s275: [430, 'Steel S275'], ss: [520, 'Stainless 304'], ti: [950, 'Titanium Ti-6Al-4V'], pa: [160, 'Nylon PA66-GF30'] };
const BOLTS = { '4.8': 420, '8.8': 800, '10.9': 1040, '12.9': 1220, 'A2-70': 700 };
const C_STRIP = 0.75; // shear area factor: A ≈ C·π·D·Le at the outer diameter of the thread the parent carries
function stripCalc(s) {
  const d = +s.size, P = PITCH[d], d2 = d - 0.649519 * P, d3 = d - 1.226869 * P, As = Math.PI / 4 * ((d2 + d3) / 2) ** 2;
  const Rm = (PARENTS[s.parent] || PARENTS.al6)[0], tau = 0.6 * Rm, Fb = As * (BOLTS[s.cls] || 800), Le = s.Le;
  const D = { tap: d, wire: stiMajor(d), key: s.De || keyOD(d) };
  const F = k => tau * C_STRIP * Math.PI * D[k] * Le, need = k => Fb / (tau * C_STRIP * Math.PI * D[k]);
  return { d, P, As, Rm, tau, Fb, Le, D, Ft: F('tap'), Fw: F('wire'), Fk: F('key'), Lt: need('tap'), Lw: need('wire'), Lk: need('key'), F };
}

// ---------- cards ----------
const ST = state('mech.insert', { type: 'wire' });
function typeCard() {
  const box = el('div'), fig = figBox();
  function render() {
    const t = TYPES[ST.type] || TYPES.wire, k = [title(14, 18, `${t.name}: fitting steps`)];
    t.steps.forEach(([cap, draw], i) => {
      const x0 = 14 + i * 146, cx = x0 + 66;
      k.push(draw(cx), sv('circle', { cx: x0 + 8, cy: 36, r: 9, fill: '#2b3445', stroke: AMBER }), T(x0 + 8, 40, String(i + 1), { s: 11, c: INK, w: 700 }));
      cap.split('\n').forEach((c, j) => k.push(T(cx, 178 + j * 14, c, { s: 10.5, c: j ? DIM : INK })));
    });
    k.push(ii(586, 14, t.ifo));
    fig.replaceChildren(mk(600, 206, `${t.name} fitting steps`, k));
    box.replaceChildren(el('p', { class: 'muted', text: t.aka }), el('p', { text: t.what }),
      el('p', {}, el('b', { text: 'Used in: ' }), t.use), h4('Fitting'), list(t.steps.map(([c]) => c.replace('\n', ' '))),
      el('p', {}, el('b', { text: 'Tools: ' }), t.tools), el('p', {}, el('b', { text: 'Checks: ' }), t.checks), el('p', {}, el('b', { text: 'Faults: ' }), t.faults));
  }
  render();
  return card('Insert and blind nut types', 'what each is for and how to fit it, step by step', chips(ST, 'type', Object.entries(TYPES).map(([k, t]) => [k, t.name]), () => { store.set('mech.insert', ST); render(); }), fig, box,
    note('Steps are general practice for each type. Follow the insert maker\'s instructions and the drawing or process specification for sizes, depths and setting forces.'));
}
function sizeCard() {
  const st = state('mech.insize', { size: 6 }), I = { size: sel(st.size, SIZES.map(d => [d, `M${d} × ${PITCH[d]}`])) }, out = el('div');
  function render() {
    const d = +st.size, cl = CLH[d];
    out.replaceChildren(controls(field('Thread', I.size)), tiles(tile('Tapped hole drill', fmt(TAPD[d], 2), 'mm', 'coarse thread'), tile('Wire insert drill', fmt(STID[d], 2), 'mm', `STI tap M${d}; major ≈ ${fmt(stiMajor(d), 2)} mm`),
      tile('Wire insert lengths', `${d}–${3 * d}`, 'mm', '1D, 1.5D, 2D, 2.5D, 3D'), tile('Rivnut hole (round)', RIVH[d] ? fmt(RIVH[d], 1) : '–', RIVH[d] ? 'mm' : '', 'body size, +0.1 mm'),
      tile('Clinch nut hole', cl ? fmt(cl[0], 2) : '–', cl ? 'mm' : '', cl ? `sheet ≥ ${cl[1]} mm` : 'not usual'), tile('Key-locking outer thread', `≈ M${keyOD(d)}`, '', 'example only: see the chart')));
  }
  bind('mech.insize', st, I, render); render();
  return card('Hole and tool sizes', 'typical drill and hole sizes by thread', out,
    table(['Thread', 'Tap drill', 'STI drill', 'STI major', 'Rivnut hole', 'Clinch hole', 'Min sheet'], SIZES.map(d => [`M${d}`, TAPD[d], STID[d], fmt(stiMajor(d), 2), RIVH[d] || '–', CLH[d]?.[0] || '–', CLH[d]?.[1] || '–'])),
    note('Typical values only: hole sizes vary between makers, body styles (round, hexagon, knurled) and grip ranges. Always check the supplier\'s chart. Rivnut holes are for round bodies in steel or aluminium sheet; hexagon bodies need a hexagon hole.'));
}
const SPRE = {
  al6: { name: 'M6, 9 mm engaged', size: 6, parent: 'al6', cls: '8.8', Le: 9, De: 0 },
  mg: { name: 'M8, 12 mm engaged', size: 8, parent: 'mg', cls: '10.9', Le: 12, De: 0 },
  pa: { name: 'M5, 10 mm engaged', size: 5, parent: 'pa', cls: '8.8', Le: 10, De: 0 },
  ti: { name: 'M10, 12 mm engaged', size: 10, parent: 'ti', cls: '12.9', Le: 12, De: 0 },
};
function stripCard() {
  const st = state('mech.instrip', Object.assign({ preset: 'al6' }, SPRE.al6));
  const I = { size: sel(st.size, SIZES.map(d => [d, `M${d}`])), parent: sel(st.parent, Object.entries(PARENTS).map(([k, [rm, n]]) => [k, `${n} (Rm ${rm})`])), cls: sel(st.cls, Object.keys(BOLTS).map(c => [c, c])), Le: num(st.Le, { min: 0.5 }), De: num(st.De, { min: 0 }) };
  const ctl = el('div'), out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    for (const k of ['size', 'cls']) st[k] = st[k] + '';
    const c = stripCalc(st), best = c.Ft >= c.Fb ? 'tapped' : c.Fw >= c.Fb ? 'wire' : c.Fk >= c.Fb ? 'key' : 'none';
    ctl.replaceChildren(controls(field('Parent material', I.parent), field('Bolt class', I.cls), field('Thread', I.size), field('Engaged length Le (mm)', I.Le, 'thread or insert length'), field('Key-locking outer Ø (mm)', I.De, `0 = example M${keyOD(c.d)}`)));
    out.replaceChildren(tiles(tile('Bolt breaks at', fmt(c.Fb / 1000, 1), 'kN', `As ${fmt(c.As, 1)} mm² × Rm`), tile('Tapped thread strips at', fmt(c.Ft / 1000, 1), 'kN', `needs Le ${fmt(c.Lt, 1)} mm = ${fmt(c.Lt / c.d, 1)}d`),
      tile('With a wire insert', fmt(c.Fw / 1000, 1), 'kN', `needs ${fmt(c.Lw, 1)} mm = ${fmt(c.Lw / c.d, 1)}d`), tile('With a key-locking insert', fmt(c.Fk / 1000, 1), 'kN', `needs ${fmt(c.Lk, 1)} mm (Ø ${fmt(c.D.key, 1)})`)),
      best === 'tapped' ? verdict(`The bolt breaks before the tapped thread strips (${fmt(c.Ft / c.Fb, 2)} ×): no insert needed for strength.`, 'good')
        : best === 'none' ? verdict('Every option strips before the bolt breaks: lengthen the engagement or use a bigger insert.', 'bad')
        : verdict(`Tapped thread strips first (${fmt(c.Ft / c.Fb, 2)} × bolt). A ${best === 'wire' ? 'wire thread insert' : 'key-locking insert'} of ${fmt(st.Le, 1)} mm makes the bolt the weak link.`, 'warn'),
      c.Rm < 300 ? note('Soft parent: a thread that is taken apart often also wears; an insert keeps the thread fit even where strength is enough.') : null);
    const Ls = Array.from({ length: 41 }, (_, i) => c.d * (0.5 + 2.5 * i / 40)), f = D => Ls.map(L => [L, c.tau * C_STRIP * Math.PI * D * L / 1000]);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Tapped', pts: f(c.D.tap) }, { label: 'Wire insert', pts: f(c.D.wire) }, { label: 'Key-locking insert', pts: f(c.D.key) }],
      { xlab: 'Engaged length (mm)', ylab: 'Stripping force (kN)', unit: 'kN', ylo: 0, H: 200, hlines: [{ y: c.Fb / 1000, label: `bolt ${st.cls} breaks` }], marks: [{ x: st.Le, label: 'yours' }] }) || '');
  }
  bind('mech.instrip', st, I, render); render();
  return card('Thread stripping: tapped or insert', 'will the internal thread strip before the bolt breaks?', el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets size and length; material is chosen below)' }), U.chips(st, 'preset', Object.entries(SPRE).map(([k, p]) => [k, p.name]), () => { for (const [f, v] of Object.entries(SPRE[st.preset])) if (f !== 'name' && f !== 'parent' && f !== 'cls') { st[f] = v; I[f].value = v; } store.set('mech.instrip', st); render(); })),
    ctl, out, h4('Stripping force against engaged length'), ch.node, leg,
    note('Stripping force ≈ 0.6·Rm × 0.75·π·D·Le, where D is the outer diameter of the thread the parent carries: the bolt diameter when tapped, the STI major diameter (≈ d + 1.3P) for a wire insert, and the outer thread for a key-locking insert. A first estimate: VDI 2230 and the insert maker\'s data give better values, and cast metals and plastics scatter widely.'));
}
function refCard() {
  return card('Choosing an insert', 'strength, access and repair',
    table(['Type', 'Best in', 'Access', 'Strength', 'Repair or reuse'], [
      ['Tapped thread', 'steel, titanium', 'one side', 'good if Le ≥ 1–1.5d (steel), 2d (aluminium)', 'oversize or insert'],
      ['Wire thread insert', 'aluminium, magnesium, cast iron, plastics', 'one side', 'high, spreads load', 'extract and refit'],
      ['Key-locking insert', 'aluminium, magnesium, composites', 'one side', 'highest, will not turn out', 'drill out, fit oversize'],
      ['Blind rivet nut', 'thin sheet, tube', 'one side', 'moderate; limited by sheet', 'drill out'],
      ['Slotted or large-flange rivnut', 'composites, plastics, soft sheet', 'one side', 'moderate, low bearing stress', 'drill out'],
      ['Self-clinching nut', 'sheet metal softer than the nut', 'both sides (press)', 'good, flush', 'press out, fit next size'],
      ['Self-tapping insert', 'castings, wood, plastics', 'one side', 'good', 'unscrew'],
      ['Heat-set insert', 'thermoplastics', 'one side', 'moderate', 're-melt'],
      ['Potted insert', 'honeycomb and foam sandwich', 'one side', 'set by core and skin', 'drill out, re-pot'],
      ['Bonded-on stud', 'composites, sealed parts', 'one side, no hole', 'limited by bond area', 'remove and re-bond'],
      ['Nutplate', 'access panels', 'riveted from behind', 'good, self-locking', 'replace nutplate'],
      ['Weld nut', 'sheet steel', 'welded from behind', 'good', 'weld on a new nut']]),
    h4('Good practice'),
    list(['Thread engagement rules of thumb: about 1d in steel, 1.5d in cast iron, 2d in aluminium, 2.5d in plastics; use an insert where that is not possible or the thread is used often.',
      'Keep inserts away from edges: about 1–1.5 outer diameters to the edge for solid inserts, and the maker\'s edge distance for sandwich panels.',
      'Stainless and aluminium: fit wire inserts and key-locking inserts wet with primer or sealant against corrosion; use stainless or coated inserts in magnesium.',
      'Blind rivet nuts and clinch nuts are only as strong as the sheet round them: check pull-through and the turning torque against the bolt tightening torque.',
      'Do not over-torque into inserts in plastics: use the insert maker\'s torque, often well below the bolt\'s.',
      'For composites prefer bonded or potted inserts or large-flange blind nuts; drill with sharp carbide or diamond tools and a backing board to avoid exit delamination.']),
    note('Brand names (Helicoil, Keensert, Rivnut and so on) are trade marks of their owners; the types are made by many suppliers.'));
}

$('#view-insert')?.replaceChildren(grid(col(typeCard(), sizeCard()), col(stripCard(), refCard())));
window.CMS.inserts = { stripCalc, stiMajor, TYPES, TAPD, STID, RIVH, CLH, PITCH };
})();
