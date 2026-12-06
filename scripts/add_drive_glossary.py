#!/usr/bin/env python3
"""Adds spring, belt/chain and sandwich terms to data/glossary.json. Safe to run again."""
import json, os
SETS = {
 ('mechanical', 'Springs'): '''Spring rate | k | Force per unit deflection: k = G·d⁴ / (8·D³·Na) for a helical compression spring.
Spring index | C | Mean coil diameter ÷ wire diameter; 4–12 is practical, 6–9 is easiest to make.
Wahl factor | Kw | Raises the plain torsion stress to allow for coil curvature and direct shear: (4C − 1)/(4C − 4) + 0.615/C.
Active coils | Na | Coils that deflect under load; the ground end coils do not count.
Solid length | Ls | Length with every coil touching; a spring should not be worked to solid.
Free length | L0 | Length with no load applied.
Initial tension | F0 | Load wound into a close-coiled extension spring that must be overcome before it starts to stretch.
Spring buckling | | A long compression spring bowing sideways; likely when free length exceeds about 2.6 × D ÷ end factor. Guide it on a rod or in a bore.
Surge | Spring surge | Resonance of the coils themselves; keep the first natural frequency well above the operating frequency (valve springs).
Shot peening | | Blasting the wire with small shot to leave compressive surface stress; raises spring fatigue life markedly.
Presetting | Scragging | Compressing a new spring to solid once to take the set out in manufacture, so it does not lose length in service.
Music wire | ASTM A228 | High-carbon cold-drawn spring wire with the highest strength of the common spring wires; for small springs.
Disc spring | Belleville washer | Conical washer spring giving high force in little space; stacked in series or parallel to tune rate and travel.
Gas spring | Gas strut | Sealed cylinder of pressurised nitrogen giving a near-constant force over its stroke.
Torsion spring | | Helical spring loaded by a moment about its axis through its legs; the wire is in bending.
Relaxation | Spring set | Loss of spring load over time at stress and temperature; worse in hot service.
''',
 ('mechanical', 'Belts & chains'): '''V-belt | Wedge belt | Belt with a trapezoid section that wedges into the pulley groove, gripping about three times harder than a flat belt.
Poly-V belt | Ribbed belt | Thin flat belt with small longitudinal V-ribs; flexible, runs on small pulleys and serpentine drives.
Timing belt | Synchronous belt | Toothed belt that meshes with toothed pulleys, so it does not slip; for fixed ratios and positioning.
Pitch length | | Belt length measured at its neutral (pitch) line; the length stamped on the belt.
Wrap angle | θ | Angle of contact on a pulley; less wrap, less grip. Below about 120° on the small pulley, add an idler or increase the centres.
Capstan equation | Euler–Eytelwein | Tight-to-slack tension ratio limit before slip: T1/T2 = e^(μθ).
Tight side | T1 | Belt or chain span being pulled towards the driver; carries the higher tension.
Slack side | T2 | Return span of a belt or chain; lower tension. Put idlers and tensioners here.
Effective pull | Fe | Difference between tight-side and slack-side tension: Fe = T1 − T2 = power ÷ belt speed.
Belt tensioning | Static tension | Tension set at rest so the slack side stays tight under load; checked by deflection force or by frequency meter.
Roller chain | ISO 606 | Chain of pins, bushes and rollers between link plates; European (B) and American (A) series.
Chain pitch | p | Distance between pin centres; 16B is 25.4 mm (1 inch).
Sprocket | | Toothed wheel that meshes with a chain.
Chordal action | Polygon effect | Speed ripple caused by the chain wrapping a sprocket as a polygon; worse with few teeth.
Chain elongation | Chain stretch | Growth of chain pitch from pin and bush wear; replace the chain at about 1–2% (and usually the sprockets).
Offset link | Cranked link | Link that allows an odd number of pitches; it is weaker, so prefer an even link count.
Connecting link | Master link | Removable link closed by a spring clip or split pins for joining a chain.
Idler | Jockey pulley | Free-running pulley or sprocket that guides, tensions or increases wrap on a belt or chain.
''',
 ('composite', 'Sandwich panels'): '''Sandwich skin | Face sheet | Thin, stiff outer layer of a sandwich; carries the bending as tension and compression.
Core shear modulus | Gc | Shear stiffness of the core; sets the shear deflection of a sandwich panel.
Flexural rigidity | D | Bending stiffness of a sandwich: about Ef·tf·d²·b / 2 for thin skins.
Shear stiffness | S | Sandwich resistance to shear deflection: Gc·b·d² / c.
Face wrinkling | Skin wrinkling | Short-wave buckling of a compressed skin into the core: σ ≈ 0.5·∛(Ef·Ec·Gc).
Core crushing | Indentation | Local crushing of the core under a point load or support; spread the load with a pad or insert.
Core shear failure | | Shear fracture of the core near the supports, where shear force is highest.
Honeycomb core | | Hexagonal cell core (aramid paper or aluminium); highest stiffness for its weight, with L and W directions.
Foam core | | Closed-cell polymer foam (PVC, PET, PMI); easy to shape, seals out water better than honeycomb.
Balsa core | End-grain balsa | Wood core with the grain through the thickness; high shear and crush strength at moderate density.
Disbond | Skin–core disbond | Separation of skin from core, often from impact, water or poor bonding; found by tap test or ultrasound.
Potting | Edge fill | Filling honeycomb cells with resin compound locally to carry inserts, fasteners or edge loads.
Core splice | | Joint between core pieces, bonded with foaming adhesive or a splice film.
Fillet | Adhesive fillet | Meniscus of adhesive at the cell walls of a honeycomb that forms the skin–core bond.
Telegraphing | Print-through | Core cells or splices showing through a thin skin as a pattern on the surface.
''',
}
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p)); n = 0
for (sec, cat), src in SETS.items():
    d['terms'] = [t for t in d['terms'] if not (t.get('sec') == sec and t.get('cat') == cat)]
    for ln in src.strip().splitlines():
        t, full, de = [x.strip() for x in ln.split('|')]
        d['terms'].append({'t': t, 'full': full, 'def': de, 'sec': sec, 'cat': cat}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'terms;', len(d['terms']), 'total')
