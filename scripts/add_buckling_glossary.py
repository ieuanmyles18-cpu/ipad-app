#!/usr/bin/env python3
"""Adds buckling terms (sec 'mechanical', cat 'Buckling & stability') to data/glossary.json. Safe to run again: replaces earlier terms of this category.
Each line: term | stands for | definition"""
import json, os
SRC = '''Critical load | Pcr | The axial load at which a column becomes unstable and buckles.
Effective length | KL | Length of an equivalent pinned–pinned column; K set by the end conditions (1, 0.7, 0.5 or 2 in theory).
Effective length factor | K | Multiplier on the actual length for the end conditions; design values are larger than theory because real ends are not perfectly fixed.
Radius of gyration | r | √(I/A): how far the area of a section sits from its axis, on average; sets slenderness.
Slenderness ratio | λ, KL/r | Effective length divided by radius of gyration; high values buckle elastically.
Johnson formula | | Parabolic buckling stress for short and intermediate columns, limited by yield.
Secant formula | | Peak stress in a column with an eccentric load or initial crookedness.
Eccentricity | e | Distance of the load line from the centroid, or the initial bow of a column.
Weak axis | Minor axis | Axis with the smallest second moment of area, about which a column buckles.
Lateral-torsional buckling | LTB | Sideways twisting and bending of a beam whose compression flange is not restrained.
Local buckling | | Buckling of a thin part of a section (a flange or web) before the whole member buckles.
Section class | Class 1–4 | EN 1993 grouping of steel sections by width-to-thickness ratio: class 4 sections buckle locally before yield.
Plate buckling coefficient | k | Factor in the plate buckling formula set by the edge supports, aspect ratio and type of load.
Effective width | be | Width of a buckled plate near its supported edges that still carries load (von Kármán).
Half-wave | | One bulge of a buckled plate or column between nodal lines.
Tension field | | Diagonal tension carried by a buckled web between stiffeners after shear buckling.
Crippling | | Local crushing and buckling of thin-walled sections or webs under concentrated load.
Shell buckling | | Sudden buckling of a thin curved wall (cylinder, cone or sphere) under compression or external pressure.
Knockdown factor | γ | Reduction applied to classical shell buckling loads for the effect of imperfections.
Collapse pressure | | External pressure at which a cylinder or sphere buckles inwards.
Stiffening ring | | Ring welded or bonded round a shell to shorten its unsupported length under external pressure.
Out-of-roundness | Ovality | Departure of a shell from a true circle; lowers its collapse pressure sharply.
Imperfection sensitivity | | How much small geometric flaws reduce the buckling load; high for thin shells, low for columns.
Bifurcation | | The point where a perfectly straight structure has two possible equilibrium shapes; the theoretical buckling load.
Snap-through | | Sudden jump of a curved panel or shallow arch to an inverted shape under load.
Face wrinkling | | Short-wave buckling of the thin skin of a sandwich panel into its core.
Bracing | | Members that hold a column or flange sideways at intermediate points, shortening its effective length.
Thermal buckling | | Buckling of a restrained member or panel caused by thermal expansion when heated.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
CAT = 'Buckling & stability'
d['terms'] = [t for t in d['terms'] if not (t.get('sec') == 'mechanical' and t.get('cat') == CAT)]
n = 0
for ln in SRC.strip().splitlines():
    t, full, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'mechanical', 'cat': CAT}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'buckling terms;', len(d['terms']), 'total')
