#!/usr/bin/env python3
"""Adds insert and composite joint terms (sec 'mechanical', cat 'Inserts & composite joints') to data/glossary.json. Safe to run again: replaces earlier terms of this category.
Each line: term | stands for | definition"""
import json, os
SRC = '''Wire thread insert | Helicoil type | Diamond-section wire coil wound into an oversize tapped hole to give a strong, wear-resistant standard thread in soft material.
STI | Screw thread insert | The oversize thread tapped to receive a wire thread insert; its major diameter is about d + 1.3P.
Tang | | Bent-in end of a wire thread insert that the tool drives; snapped off after fitting.
Key-locking insert | Keensert type | Solid insert threaded inside and out, held against turning by keys driven into the parent.
Blind rivet nut | Rivnut, rivet bush | Threaded bush set from one side: pulling its thread collapses the body into a bulge that clamps the sheet.
Grip range | | Range of sheet thickness a blind rivet nut or rivet is made to clamp.
Self-tapping insert | | Hard bush with cutting slots that cuts its own thread into the parent as it is driven.
Heat-set insert | | Knurled metal insert pressed into thermoplastic with a heated tip or ultrasonics.
Moulded-in insert | | Threaded insert placed in the mould so the plastic or resin forms round it.
Potted insert | | Insert set into a sandwich panel with resin potting bonded to the skins and core.
Potting | | Filled resin injected round an insert to replace the core and spread load into the skins.
Nutplate | Anchor nut | Self-locking nut held in a bracket riveted behind a sheet, so screws fit from the front.
Weld nut | | Steel nut resistance welded to sheet steel by projections on its face.
Thread stripping | | Shear failure of the threads of the nut or parent along the outer diameter, so the bolt pulls out.
Thread engagement | Le | Length over which the bolt and internal thread are in full contact.
Bearing strength (composite) | Fbr | Bearing stress at which a laminate crushes in front of a fastener, P/(d·t) at failure or at a set hole elongation.
Open-hole tension | OHT | Tensile strength of a laminate coupon with an unloaded hole, usually quoted on the gross section.
Shear-out | | Failure where a plug of material between a hole and the edge shears out along two lines.
Net-tension failure | | Fracture across the section through a hole, at right angles to the load.
Bearing–bypass | | Interaction in a multi-row joint between load taken in bearing at a hole and load passing by it.
Knife edge | | A countersink so deep that it leaves no straight-sided hole wall; it cracks and loses strength.
Clamp-up | | The clamping force a tightened fastener puts through a joint; in laminates it delays bearing failure.
Cleavage (joint) | | Splitting of a laminate from a hole towards the edge, a mix of shear-out and net tension.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
CAT = 'Inserts & composite joints'
d['terms'] = [t for t in d['terms'] if not (t.get('sec') == 'mechanical' and t.get('cat') == CAT)]
n = 0
for ln in SRC.strip().splitlines():
    t, full, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'mechanical', 'cat': CAT}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'insert/composite joint terms;', len(d['terms']), 'total')
