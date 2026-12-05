#!/usr/bin/env python3
"""Adds fastener shear terms (sec 'mechanical', cat 'Joints & fastener shear') to data/glossary.json. Safe to run again: replaces earlier terms of this category.
Each line: term | stands for | definition"""
import json, os
SRC = '''Single shear | | A fastener joining two layers, cut across one plane; it carries the whole load across that plane.
Double shear | | A fastener through three layers (clevis or double cover plate), cut across two planes; each takes half the load.
Shear plane | | The surface between joined parts where the fastener would be cut across.
Bearing failure | | The hole stretching into an oval as the fastener presses on its side; common in thin sheet.
Tear-out | Shear-out | Failure where the fastener pushes a slug out of the plate end along two lines; prevented by enough end distance.
Net section | Anet | The plate area left across a line of holes, which carries the tension there.
End distance | e1 | Distance from a hole centre to the end of the part, in the direction of the load.
Edge distance | e2 | Distance from a hole centre to the side edge of the part, across the load.
Fastener pitch | p1 | Spacing between fastener centres along the load direction.
Gauge (fasteners) | p2 | Spacing between lines of fasteners across the load direction.
Bearing-type joint | | Bolted joint that carries shear by the bolts bearing on their holes; it slips by up to the hole clearance first.
Slip-critical joint | Friction grip | Preloaded bolted joint that carries shear by friction between the plates, so it does not slip.
Fitted bolt | Body-fit bolt | Bolt with a ground shank in a reamed close-fit hole, so it bears without slip.
Shank | | The plain unthreaded part of a bolt between the head and the thread.
Eccentric fastener group | | Fasteners carrying a load whose line misses the group centre, so a moment adds force to the outer fasteners.
Instantaneous centre of rotation | ICR | Point about which an eccentrically loaded bolt group is taken to rotate in the ultimate (AISC) method.
Prying | | Extra bolt tension from a flexible flange levering about its edge.
Long joint | | Joint whose end fasteners are more than about 15 d apart, so the end ones carry more than their share.
Fretting | | Wear and oxide debris from small repeated slip between clamped surfaces; a sign of a joint working loose.
Doubler | | Extra plate bonded, riveted or bolted round a hole or joint to raise bearing strength or stiffness.
Hole clearance | d0 − d | Difference between hole and fastener diameters; normal for M12–M24 bolts is 2 mm (EN 1090-2).
Shear–tension interaction | | Check that a fastener carrying both shear and tension stays inside the combined limit.
Clevis pin | | Headed pin through a forked fitting (clevis), loaded in double shear and retained by a split pin.
Dowel pin | | Hardened close-fit pin that locates parts and carries shear; it does not clamp.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
CAT = 'Joints & fastener shear'
d['terms'] = [t for t in d['terms'] if not (t.get('sec') == 'mechanical' and t.get('cat') == CAT)]
n = 0
for ln in SRC.strip().splitlines():
    t, full, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'mechanical', 'cat': CAT}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'fastener shear terms;', len(d['terms']), 'total')
