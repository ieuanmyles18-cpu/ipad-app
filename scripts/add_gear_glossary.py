#!/usr/bin/env python3
"""Adds gear terms (sec 'mechanical', cat 'Gears') to data/glossary.json. Safe to run again."""
import json, os
SRC = '''Module | m | Pitch diameter ÷ number of teeth (mm); sets tooth size. Mating gears must have the same module and pressure angle.
Pitch circle | | Circle on which two meshing gears roll without slip; diameter d = m·z.
Pressure angle | α | Angle between the tooth force and the common tangent at the pitch point; 20° is standard.
Involute | | Curve traced by the end of a string unwound from the base circle; the shape of almost all gear teeth, giving a constant ratio.
Base circle | db | Circle from which the involute is generated: db = d·cos α.
Pinion | | The smaller of two meshing gears, usually the driver.
Addendum | ha | Tooth height above the pitch circle: 1 × m for standard teeth.
Dedendum | hf | Tooth depth below the pitch circle: 1.25 × m for standard teeth, leaving clearance for the mating tip.
Backlash | j | Play between the non-working flanks of meshing teeth; room for oil, errors and heat.
Contact ratio | εα | Average number of tooth pairs in contact; under 1.2 runs rough, 1.4–1.8 is normal for spur gears.
Helix angle | β | Angle of helical teeth to the gear axis; smoother and stronger than spur, with axial thrust.
Undercut | | Root cut away by the generating tool when a gear has too few teeth; weakens the tooth.
Profile shift | x·m | Moving the cutter out (or in) when cutting the teeth: avoids undercut and tunes centre distance and strength.
Hunting tooth | | Tooth numbers with no common factor, so every tooth meets every tooth of the mate and wear evens out.
Line of action | | Straight path of the contact point, tangent to both base circles; the tooth force acts along it.
Planetary gear | Epicyclic | Gear set with a sun, planets on a carrier and a ring; coaxial and compact for its torque.
Worm drive | | Screw-like worm meshing with a wheel at 90°; high ratio in one stage, sliding contact, may self-lock.
Lead angle | γ | Angle of the worm thread to a plane normal to its axis; sets worm efficiency and self-locking.
Self-locking | | A drive the load cannot turn backwards because friction exceeds the driving component; typical of single-start worms.
Pitting | | Small craters on gear flanks from contact fatigue, usually starting just below the pitch line.
Scuffing | Scoring | Welding and tearing of tooth flanks when the oil film breaks down under high load and sliding speed.
Strain-wave gear | Harmonic drive | Reducer with a flexible toothed cup inside a rigid ring, deformed by an elliptical wave generator; near-zero backlash.
Anti-backlash gear | Split gear | Gear made of two halves sprung apart so both flanks touch the mate and the play is taken up.
Gear quality grade | ISO 1328 | Accuracy class for pitch, profile, lead and run-out errors; lower numbers are more accurate.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p)); CAT = 'Gears'
d['terms'] = [t for t in d['terms'] if not (t.get('sec') == 'mechanical' and t.get('cat') == CAT)]
for ln in SRC.strip().splitlines():
    t, full, de = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': de, 'sec': 'mechanical', 'cat': CAT})
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(SRC.strip().splitlines()), 'gear terms;', len(d['terms']), 'total')
