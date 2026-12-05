#!/usr/bin/env python3
"""Adds weld and bolted-joint-in-tension terms (sec 'mechanical', cat 'Welds & bolted joints') to data/glossary.json. Safe to run again: replaces earlier terms of this category.
Each line: term | stands for | definition"""
import json, os
SRC = '''Throat thickness | a | Height of the largest triangle that fits inside a fillet weld; the size used in strength checks. About 0.7 × leg length for an equal-leg weld.
Leg length | z | Distance from the root of a fillet weld to its toe along each plate.
Butt weld | Groove weld | Weld joining two parts edge to edge, filling a prepared groove; full penetration matches the plate strength.
Effective weld length | Leff | Weld length used in design: the full-size length, with the craters at each end left out.
Directional method | | Eurocode fillet-weld check that splits the stress on the throat into normal and shear parts and combines them.
Correlation factor | βw | Eurocode factor that sets weld strength against the parent plate's ultimate strength: 0.8 for S235 up to 1.0 for S460.
Weld group | | Several weld runs treated together, like a bolt group, to resist an eccentric load.
Heat-affected zone | HAZ | Parent metal beside a weld that was not melted but whose structure and strength were changed by the heat.
Undercut (weld) | | Groove melted into the parent metal at the weld toe and left unfilled; a notch that cuts fatigue life.
Lack of fusion | | Weld metal that has not bonded to the parent metal or to an earlier run; a planar defect.
Lamellar tearing | | Step-shaped cracking in a plate loaded through its thickness under a weld, caused by flat inclusions.
Hydrogen cracking | Cold cracking | Cracks in the HAZ hours after welding, from hydrogen, a hard structure and stress; prevented by low-hydrogen consumables and preheat.
Weld symbol | ISO 2553 / AWS A2.4 | Drawing symbol on an arrow and reference line giving the weld type, size, length and side.
Clamp length | lk | Total thickness of the parts clamped by a bolt, between the head and the nut.
Joint diagram | | Plot of force against stretch for the bolt and the clamped parts, showing how a working load shares between them.
Joint load factor | Φ | Share of the external axial load that goes into the bolt; the rest unloads the clamped parts.
Bolt stiffness | | Axial stiffness of the bolt from head to nut, the inverse of its elastic resilience δS.
Compression cone | | Region of clamped material that carries the bolt preload, spreading out from under the head at about 30°.
Embedding | Settling | Flattening of surface roughness under the head, nut and joint faces after tightening, which loses some preload.
Tightening factor | αA | Ratio of the highest to the lowest preload a tightening method gives: about 1.6–2.0 with a torque wrench, 1.2 with angle or yield control.
Residual clamp force | FKR | Clamp force left on the joint faces when the working load acts; must stay above what sealing or friction needs.
Joint opening | Gapping | The joint faces separating once the working load removes all the clamp force; bolt load then rises sharply.
Torque-angle tightening | | Tightening to a snug torque and then turning a set angle, so preload depends less on friction.
Yield-controlled tightening | | Tightening that stops when the torque–angle curve shows the bolt starting to yield, for tight preload scatter.
Under-head pressure | pG | Contact pressure under a bolt head or nut; above the limit for the material the joint embeds and loses preload.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
CAT = 'Welds & bolted joints'
d['terms'] = [t for t in d['terms'] if not (t.get('sec') == 'mechanical' and t.get('cat') == CAT)]
n = 0
for ln in SRC.strip().splitlines():
    t, full, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'mechanical', 'cat': CAT}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'weld/bolt terms;', len(d['terms']), 'total')
