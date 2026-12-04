// Drawing symbol library: each entry is SVG markup for a 48 × 32 box, drawn in currentColor so it follows the theme.
// Used by the glossary (symbol entries carry "sym": key). Drawn as graphics so no special font is needed.
(() => {
const L = (x1, y1, x2, y2, w = 1.8) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${w}"/>`;
const C = (cx, cy, r, f) => `<circle cx="${cx}" cy="${cy}" r="${r}"${f ? ' fill="currentColor"' : ''}/>`;
const P = (d, f) => `<path d="${d}"${f ? ' fill="currentColor"' : ''}/>`;
const R = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const T = (x, y, t, s = 11, a = 'middle') => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${a}" fill="currentColor" stroke="none" font-weight="600">${t}</text>`;
const circled = t => C(24, 16, 11) + T(24, 20.5, t, 12);
const arrowHead = (x, y, ang) => { const a = ang * Math.PI / 180, l = 6, s = 0.45; return P(`M${x} ${y} L${x - l * Math.cos(a - s)} ${y - l * Math.sin(a - s)} L${x - l * Math.cos(a + s)} ${y - l * Math.sin(a + s)} Z`, true); };
const refLine = (other) => L(4, 22, 44, 22) + L(4, 22, 0, 30, 1.4) + (other ? L(4, 26, 44, 26, 1) .replace('/>', ' stroke-dasharray="3 2"/>') : '');
const resRect = (x, y) => R(x - 9, y - 4, 18, 8);
const zigzag = (x1, x2, y) => { let d = `M${x1} ${y}`; const n = 6, w = (x2 - x1) / n; for (let i = 0; i < n; i++) d += ` L${x1 + w * (i + 0.5)} ${y + (i % 2 ? 5 : -5)}`; return P(d + ` L${x2} ${y}`); };
const coil = (x1, x2, y) => { let d = `M${x1} ${y}`; const n = 4, w = (x2 - x1) / n; for (let i = 0; i < n; i++) d += ` a${w / 2} ${w / 2} 0 0 1 ${w} 0`; return P(d); };
const diode = (x, y) => P(`M${x - 5} ${y - 6} L${x - 5} ${y + 6} L${x + 5} ${y} Z`, true) + L(x + 5, y - 6, x + 5, y + 6, 2);
const leads = (y = 16) => L(2, y, 14, y) + L(34, y, 46, y);
const noContact = (y = 20) => L(2, y, 16, y) + L(16, y, 32, y - 9, 2) + L(32, y, 46, y);
const ncContact = (y = 20) => L(2, y, 16, y) + L(16, y, 34, y - 4, 2) + L(32, y, 46, y) + L(32, y, 32, y - 6, 1.6);
const valveBox = (x, w = 14) => R(x, 8, w, 16);
const S = {
  // ---- GD&T characteristics (ASME Y14.5 / ISO 1101) ----
  straight: L(10, 16, 38, 16, 2.2),
  flat: P('M14 22 L36 22 L40 10 L18 10 Z'),
  circ: C(24, 16, 9),
  cyl: C(24, 16, 8) + L(12, 26, 22, 4) + L(26, 28, 36, 6),
  profLine: P('M12 22 A12 12 0 0 1 36 22'),
  profSurf: P('M12 22 A12 12 0 0 1 36 22 Z'),
  angular: L(12, 24, 38, 24) + L(12, 24, 32, 8),
  perp: L(12, 24, 36, 24) + L(24, 24, 24, 6),
  parallel: L(16, 26, 26, 6) + L(24, 26, 34, 6),
  position: C(24, 16, 8) + L(12, 16, 36, 16) + L(24, 4, 24, 28),
  concentric: C(24, 16, 10) + C(24, 16, 5),
  symmetry: L(12, 10, 36, 10) + L(8, 16, 40, 16) + L(12, 22, 36, 22),
  runout: L(16, 26, 30, 10) + arrowHead(32, 8, -48.8),
  totalRunout: L(12, 26, 34, 26) + L(14, 26, 24, 10) + L(26, 26, 36, 10) + arrowHead(25.5, 8, -58) + arrowHead(37.5, 8, -58),
  // ---- GD&T modifiers and dimension symbols ----
  mmc: circled('M'), lmc: circled('L'), proj: circled('P'), free: circled('F'), tangent: circled('T'), unequal: circled('U'), rfs: circled('S'), envelope: circled('E'),
  dia: C(24, 16, 8) + L(14, 26, 34, 6),
  sdia: T(14, 21, 'S', 13) + C(30, 16, 7) + L(22, 25, 38, 7),
  radius: T(24, 21, 'R', 14), sradius: T(24, 21, 'SR', 13), cradius: T(24, 21, 'CR', 13),
  square: R(16, 8, 16, 16),
  cbore: P('M14 8 L14 24 L34 24 L34 8'),
  csk: P('M12 8 L24 26 L36 8'),
  depth: L(24, 6, 24, 26) + arrowHead(24, 27, 90) + L(16, 26, 32, 26),
  arcLen: P('M12 14 A14 14 0 0 1 36 14') + T(24, 27, '50', 10),
  basic: R(10, 7, 28, 18) + T(24, 20.5, '50', 11),
  refDim: T(24, 20.5, '(50)', 12),
  datum: R(16, 2, 16, 13) + T(24, 12.5, 'A', 10) + L(24, 15, 24, 22) + P('M18 30 L30 30 L24 22 Z', true),
  datumTarget: C(24, 13, 10) + L(14, 13, 34, 13, 1.4) + T(24, 10.5, 'A1', 7) + T(24, 21, '6', 7) + L(17, 20, 6, 30, 1.2),
  allAround: L(6, 26, 22, 26) + C(22, 26, 3.5) + L(22, 26, 38, 8) + arrowHead(39, 7, -48),
  between: L(10, 16, 38, 16) + arrowHead(8, 16, 180) + arrowHead(40, 16, 0),
  taper: P('M12 10 L36 16 L12 22 Z'),
  slope: P('M12 24 L36 24 L36 10 Z'),
  stat: P('M14 16 L19 8 L29 8 L34 16 L29 24 L19 24 Z') + T(24, 19.5, 'ST', 8),
  // ---- surface texture (ISO 1302 / ISO 21920) ----
  surfBasic: P('M10 18 L16 26 L28 4'),
  surfRemove: P('M10 18 L16 26 L28 4') + L(10, 18, 20.4, 18),
  surfNoRemove: P('M10 18 L16 26 L28 4') + C(16, 19.5, 4.2),
  surfRa: P('M10 18 L16 26 L28 4 L44 4') + T(36, 15, '1.6', 8),
  surfAllAround: P('M8 18 L14 26 L26 4 L42 4') + C(26, 4, 2.6),
  lay: T(9, 21, '=', 12) + T(18, 21, '⊥', 11) + T(26, 21, 'X', 10) + T(34, 21, 'M', 10) + T(42, 21, 'C', 10),
  // ---- welding (ISO 2553 / AWS A2.4); symbol below the reference line = arrow side ----
  weldRef: refLine(true) + T(28, 14, 'ISO', 7),
  weldFillet: refLine() + P('M18 22 L18 30 L28 22 Z'),
  weldSquare: refLine() + L(21, 22, 21, 30) + L(27, 22, 27, 30),
  weldV: refLine() + P('M18 30 L24 22 L30 30'),
  weldBevel: refLine() + L(21, 22, 21, 30) + L(21, 22, 29, 30),
  weldU: refLine() + P('M18 30 L18 28 Q18 22 24 22 Q30 22 30 28 L30 30'),
  weldJ: refLine() + L(21, 22, 21, 30) + P('M21 22 Q29 22 29 30'),
  weldPlug: refLine() + R(19, 22, 10, 6),
  weldSpot: refLine() + C(24, 22, 4.5),
  weldSeam: refLine() + C(24, 22, 4.5) + L(16, 19.5, 32, 19.5, 1.2) + L(16, 24.5, 32, 24.5, 1.2),
  weldBack: refLine() + P('M18 22 A6 6 0 0 0 30 22'),
  weldAllAround: refLine() + C(4, 22, 3.2),
  weldField: refLine() + L(4, 22, 4, 6) + P('M4 6 L14 9 L4 12 Z', true),
  weldFlush: refLine() + P('M18 30 L24 22 L30 30') + L(17, 31, 31, 31, 1.4),
  // ---- general drawing conventions ----
  // cone viewed from its small end: third angle puts that end view on the left, first angle on the right
  first: P('M8 10 L20 7 L20 25 L8 22 Z') + C(36, 16, 7) + C(36, 16, 3.5),
  third: P('M20 10 L32 7 L32 25 L20 22 Z') + C(10, 16, 7) + C(10, 16, 3.5),
  revision: P('M24 5 L37 27 L11 27 Z') + T(24, 24, 'B', 10),
  flagNote: P('M14 6 L34 6 L34 26 L14 26 Z').replace('<path', '<path') + T(24, 20.5, '3', 11),
  section: L(6, 16, 42, 16, 1).replace('/>', ' stroke-dasharray="8 3 2 3"/>') + L(6, 16, 14, 16, 2.6) + L(34, 16, 42, 16, 2.6) + L(10, 16, 10, 6) + arrowHead(10, 4, -90) + L(38, 16, 38, 6) + arrowHead(38, 4, -90) + T(4, 10, 'A', 8) + T(44, 10, 'A', 8),
  detail: C(18, 16, 9).replace('/>', ' stroke-dasharray="3 2"/>') + L(25, 10, 34, 6, 1.2) + T(39, 9, 'B', 9),
  hatch: R(10, 6, 28, 20) + L(10, 16, 20, 6, 1) + L(10, 26, 30, 6, 1) + L(20, 26, 38, 8, 1) + L(30, 26, 38, 18, 1),
  centre: L(4, 16, 44, 16, 1).replace('/>', ' stroke-dasharray="10 3 2 3"/>') + L(24, 4, 24, 28, 1).replace('/>', ' stroke-dasharray="6 3 2 3"/>'),
  thread: L(6, 10, 42, 10, 2.2) + L(6, 22, 42, 22, 2.2) + L(6, 12.5, 42, 12.5, 1) + L(6, 19.5, 42, 19.5, 1),
  threadEnd: C(24, 16, 6, false).replace('/>', ' stroke-width="2.2"/>') + P('M24 7 A9 9 0 1 1 15 16', false).replace('/>', ' stroke-width="1"/>'),
  fastenerLoc: C(24, 16, 8) + L(16, 16, 32, 16, 1.4) + L(24, 8, 24, 24, 1.4),
  // ---- electrical (IEC 60617, with ANSI alternatives) ----
  resIEC: leads() + resRect(24, 16),
  resANSI: L(2, 16, 10, 16) + zigzag(10, 38, 16) + L(38, 16, 46, 16),
  pot: leads() + resRect(24, 16) + L(24, 4, 24, 11) + arrowHead(24, 12, 90),
  varRes: leads() + resRect(24, 16) + L(14, 26, 34, 6) + arrowHead(35, 5, -45),
  cap: L(2, 16, 21, 16) + L(21, 7, 21, 25, 2.4) + L(27, 7, 27, 25, 2.4) + L(27, 16, 46, 16),
  capPol: L(2, 16, 21, 16) + L(21, 7, 21, 25, 2.4) + P('M29 7 Q25 16 29 25').replace('/>', ' stroke-width="2.4"/>') + L(27, 16, 46, 16) + T(16, 10, '+', 9),
  inductor: L(2, 16, 10, 16) + coil(10, 38, 16) + L(38, 16, 46, 16),
  transformer: coil(6, 22, 10).replace('/>', ' transform="rotate(90 14 14)"/>') + coil(26, 42, 10).replace('/>', ' transform="rotate(-90 34 18)"/>') + L(22.5, 4, 22.5, 28, 1.4) + L(25.5, 4, 25.5, 28, 1.4),
  diode: L(2, 16, 19, 16) + diode(24, 16) + L(29, 16, 46, 16),
  led: L(2, 16, 19, 16) + diode(24, 16) + L(29, 16, 46, 16) + L(26, 8, 32, 2, 1.2) + arrowHead(33, 1, -45) + L(31, 10, 37, 4, 1.2) + arrowHead(38, 3, -45),
  zener: L(2, 16, 19, 16) + diode(24, 16) + L(29, 16, 46, 16) + L(29, 10, 26, 8, 2) + L(29, 22, 32, 24, 2),
  npn: C(26, 16, 12) + L(4, 16, 21, 16) + L(21, 9, 21, 23, 2.4) + L(21, 12, 31, 5) + L(21, 20, 31, 27) + arrowHead(31, 27, 35) + L(31, 5, 31, 0) + L(31, 27, 31, 32),
  pnp: C(26, 16, 12) + L(4, 16, 21, 16) + L(21, 9, 21, 23, 2.4) + L(21, 12, 31, 5) + L(21, 20, 31, 27) + arrowHead(22, 19.5, -145) + L(31, 5, 31, 0) + L(31, 27, 31, 32),
  nmos: L(4, 22, 18, 22) + L(18, 10, 18, 22, 2) + L(22, 8, 22, 12, 2.2) + L(22, 14, 22, 18, 2.2) + L(22, 20, 22, 24, 2.2) + L(22, 10, 34, 10) + L(22, 22, 34, 22) + L(22, 16, 34, 16) + arrowHead(23, 16, 180) + L(34, 2, 34, 10) + L(34, 16, 34, 30) + L(34, 22, 34, 22),
  fuse: leads() + R(14, 11, 20, 10) + L(14, 16, 34, 16, 1.2),
  breaker: L(2, 22, 14, 22) + L(14, 22, 32, 12, 2) + L(32, 22, 46, 22) + P('M26 7 L30 11 M30 7 L26 11', false).replace('/>', ' stroke-width="1.6"/>') + C(14, 22, 1.6, true),
  rcd: L(2, 22, 14, 22) + L(14, 22, 32, 12, 2) + L(32, 22, 46, 22) + C(24, 26, 4) + L(24, 22, 24, 15, 1).replace('/>', ' stroke-dasharray="2 2"/>') + T(40, 12, 'IΔ', 7),
  isolator: L(2, 22, 14, 22) + L(14, 22, 32, 12, 2) + L(32, 22, 46, 22) + L(32, 18, 32, 26, 1.6),
  switchNO: noContact(),
  switchNC: ncContact(),
  pushNO: noContact(22) + L(24, 17.5, 24, 6, 1).replace('/>', ' stroke-dasharray="2 2"/>') + P('M18 4 L30 4 M18 4 L18 7 M30 4 L30 7'),
  pushNC: ncContact(22) + L(25, 19.5, 25, 6, 1).replace('/>', ' stroke-dasharray="2 2"/>') + P('M19 4 L31 4 M19 4 L19 7 M31 4 L31 7'),
  estop: ncContact(24) + L(25, 21, 25, 10, 1).replace('/>', ' stroke-dasharray="2 2"/>') + P('M15 10 A10 7 0 0 1 35 10 Z', true),
  coil: L(24, 0, 24, 9) + R(14, 9, 20, 14) + L(24, 23, 24, 32),
  contactor: L(2, 22, 14, 22) + L(14, 22, 32, 12, 2) + L(32, 22, 46, 22) + P('M28 22 A4 4 0 0 1 36 22'),
  changeover: L(2, 18, 14, 18) + L(14, 18, 34, 10, 2) + L(34, 8, 46, 8) + L(34, 26, 46, 26) + L(34, 26, 34, 20, 1.4),
  overload: leads() + R(14, 8, 20, 16) + P('M18 20 L18 12 L24 12 L24 20 L30 20 L30 12', false).replace('/>', ' stroke-width="1.4"/>'),
  lamp: leads() + C(24, 16, 10) + L(17, 9, 31, 23, 1.6) + L(31, 9, 17, 23, 1.6),
  motor: leads() + C(24, 16, 10) + T(24, 20.5, 'M', 12),
  gen: leads() + C(24, 16, 10) + T(24, 20.5, 'G', 12),
  cell: L(2, 16, 21, 16) + L(21, 6, 21, 26, 2) + L(27, 11, 27, 21, 3) + L(27, 16, 46, 16) + T(16, 9, '+', 9),
  battery: L(2, 16, 14, 16) + L(14, 6, 14, 26, 2) + L(19, 11, 19, 21, 3) + L(29, 6, 29, 26, 2) + L(34, 11, 34, 21, 3) + L(34, 16, 46, 16) + L(21, 16, 27, 16, 1).replace('/>', ' stroke-dasharray="2 2"/>'),
  dcSource: leads() + C(24, 16, 10) + T(19, 20, '+', 9) + T(29, 20, '−', 10),
  acSource: leads() + C(24, 16, 10) + P('M17 16 Q20.5 9 24 16 T31 16'),
  earth: L(24, 2, 24, 16) + L(12, 16, 36, 16, 2) + L(16, 21, 32, 21, 2) + L(20, 26, 28, 26, 2),
  pe: C(24, 18, 12) + L(24, 4, 24, 15) + L(16, 15, 32, 15, 2) + L(18.5, 19.5, 29.5, 19.5, 2) + L(21, 24, 27, 24, 2),
  chassis: L(24, 2, 24, 16) + L(12, 16, 36, 16, 2) + L(12, 16, 8, 24) + L(24, 16, 20, 24) + L(36, 16, 32, 24),
  sigGnd: L(24, 2, 24, 14) + P('M12 14 L36 14 L24 26 Z'),
  junction: L(4, 16, 44, 16) + L(24, 4, 24, 28) + C(24, 16, 3.2, true),
  crossing: L(4, 16, 44, 16) + L(24, 4, 24, 28),
  terminal: L(2, 16, 18, 16) + C(24, 16, 5) + L(30, 16, 46, 16),
  plugSocket: L(2, 16, 16, 16) + P('M16 10 L16 22') + L(22, 16, 30, 16, 2.6) + P('M34 9 A7 7 0 0 0 34 23') + L(36, 16, 46, 16),
  heater: leads() + R(14, 10, 20, 12) + L(18, 10, 18, 22, 1) + L(22, 10, 22, 22, 1) + L(26, 10, 26, 22, 1) + L(30, 10, 30, 22, 1),
  thermocouple: L(4, 10, 24, 22) + L(4, 26, 24, 22, 2.6) + C(24, 22, 2.4, true) + T(36, 16, '+ −', 8),
  rtd: leads() + resRect(24, 16) + L(14, 26, 34, 6, 1.4) + T(40, 10, 't°', 8),
  thermostat: noContact(22) + T(24, 9, 't°', 10),
  ammeter: leads() + C(24, 16, 10) + T(24, 20.5, 'A', 12),
  voltmeter: leads() + C(24, 16, 10) + T(24, 20.5, 'V', 12),
  opamp: P('M14 4 L14 28 L38 16 Z') + T(18, 13, '−', 9) + T(18, 25, '+', 9) + L(4, 10, 14, 10) + L(4, 22, 14, 22) + L(38, 16, 46, 16),
  // ---- fluid power (ISO 1219) ----
  pumpHyd: C(24, 16, 11) + P('M24 6 L19 14 L29 14 Z', true) + L(24, 27, 24, 32),
  compressor: C(24, 16, 11) + P('M24 6 L19 14 L29 14 Z') + L(24, 27, 24, 32),
  cylSingle: R(8, 9, 32, 14) + L(20, 9, 20, 23, 2.2) + L(20, 16, 46, 16, 2.2) + P('M24 12 l2 -3 l2 6 l2 -6 l2 6 l2 -6 l2 3', false).replace('/>', ' stroke-width="1"/>'),
  cylDouble: R(8, 9, 32, 14) + L(20, 9, 20, 23, 2.2) + L(20, 16, 46, 16, 2.2) + L(12, 23, 12, 30) + L(36, 23, 36, 30),
  valve32: valveBox(10) + valveBox(24) + L(17, 22, 17, 10, 1.2) + arrowHead(17, 10, -90) + L(28, 10, 28, 15, 1.2) + L(26, 15, 30, 15, 1.4) + L(34, 22, 34, 10, 1.2) + arrowHead(34, 10, -90),
  valve52: valveBox(6, 18) + valveBox(24, 18) + L(10, 22, 18, 10, 1.2) + arrowHead(18, 10, -56) + L(20, 22, 12, 10, 1.2) + arrowHead(12, 10, -124) + L(28, 22, 28, 10, 1.2) + arrowHead(28, 10, -90) + L(38, 22, 38, 10, 1.2) + arrowHead(38, 22, 90),
  check: L(4, 16, 16, 16) + C(22, 16, 5) + P('M28 9 L22 16 L28 23') + L(28, 16, 44, 16),
  flowCtrl: L(4, 16, 18, 16) + P('M18 8 Q24 16 18 24 M30 8 Q24 16 30 24') + L(30, 16, 44, 16) + L(14, 26, 34, 6, 1.2) + arrowHead(35, 5, -45),
  relief: R(14, 6, 20, 20) + L(24, 26, 24, 32) + L(24, 22, 24, 10, 1.2) + arrowHead(24, 9, -90) + P('M34 16 l4 -3 l2 6 l2 -6 l2 3', false).replace('/>', ' stroke-width="1"/>'),
  filter: P('M24 4 L36 16 L24 28 L12 16 Z') + L(24, 4, 24, 28, 1).replace('/>', ' stroke-dasharray="3 2"/>'),
  gauge: C(24, 16, 10) + L(18, 22, 30, 10, 1.6) + arrowHead(31, 9, -45) + L(24, 26, 24, 32),
  tank: P('M10 8 L10 26 L38 26 L38 8') + L(24, 2, 24, 22, 1.4),
  // ---- composites ----
  rosette: L(8, 24, 40, 24) + arrowHead(42, 24, 0) + L(10, 26, 10, 4) + arrowHead(10, 3, -90) + L(10, 24, 28, 6, 1.4) + T(43, 18, '0', 7) + T(16, 6, '90', 7) + T(32, 9, '45', 7),
  fibreDir: L(6, 16, 40, 16, 2) + arrowHead(42, 16, 0) + L(6, 10, 34, 10, 0.8) + L(6, 22, 34, 22, 0.8),
  plyDrop: L(4, 24, 44, 24, 1.4) + L(4, 18, 30, 18, 1.4) + L(30, 18, 34, 24, 1.4) + L(4, 12, 20, 12, 1.4) + L(20, 12, 24, 18, 1.4) + T(38, 14, '↘', 9),
  plyFlag: C(16, 16, 9) + T(16, 20, '12', 9) + L(25, 16, 42, 16, 1.2) + arrowHead(44, 16, 0),
  ribbon: P('M10 12 l4 -4 h6 l4 4 l-4 4 h-6 Z M24 12 l4 -4 h6 l4 4 l-4 4 h-6 Z', false).replace('/>', ' stroke-width="1.2"/>') + L(8, 26, 38, 26) + arrowHead(40, 26, 0) + T(44, 29, 'L', 8),
  coreChamfer: P('M6 24 L42 24 L42 14 L22 14 Z') + T(16, 30, '20°', 7),
  toolSide: L(6, 20, 42, 20, 2.4) + P('M6 20 l3 5 M12 20 l3 5 M18 20 l3 5 M24 20 l3 5 M30 20 l3 5 M36 20 l3 5', false).replace('/>', ' stroke-width="1"/>') + T(24, 13, 'TOOL SIDE', 7),
  zone: R(8, 6, 32, 20).replace('/>', ' stroke-dasharray="6 3" stroke-width="2.4"/>') + T(24, 20, 'Z3', 9),
};
window.CMS.SYM = S;
window.CMS.symSvg = (key, cls = 'gl-sym') => {
  if (!S[key]) return null;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 48 32'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true');
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.innerHTML = S[key];
  return s;
};
})();
