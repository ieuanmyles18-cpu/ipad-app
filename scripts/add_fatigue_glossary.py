#!/usr/bin/env python3
"""Adds fatigue and shaft terms (sec 'mechanical', cat 'Fatigue & shafts') to data/glossary.json. Safe to run again: replaces earlier terms of this category.
Each line: term | stands for | definition"""
import json, os
SRC = '''Fatigue | | Cracking and failure under repeated loads well below the static strength.
Stress amplitude | σa | Half the stress range in a load cycle: (max − min)/2.
Mean stress | σm | The average stress in a load cycle: (max + min)/2. Tensile mean stress shortens fatigue life.
Stress ratio | R | Minimum ÷ maximum stress in a cycle: −1 fully reversed, 0 pulsating from zero.
Stress concentration factor | Kt | Peak ÷ nominal stress at a notch, from the shape alone (elastic).
Fatigue notch factor | Kf | The effective stress concentration in fatigue: 1 + q(Kt − 1).
Notch sensitivity | q | How much of Kt a material feels in fatigue, from 0 (none) to 1 (all).
Marin factors | ka, kb, kc… | Factors that reduce a test-bar endurance limit for surface finish, size, load type, reliability and temperature.
Goodman diagram | | Plot of alternating against mean stress with a straight line from the endurance limit to the tensile strength; points inside are safe.
Haigh diagram | | Another name for the constant-life diagram of alternating against mean stress.
Gerber parabola | | A curved mean-stress line between the endurance limit and tensile strength; closer to test data for ductile steels than Goodman.
Soderberg line | | A conservative mean-stress line from the endurance limit to the yield strength.
Miner's rule | Palmgren–Miner | Fatigue damage adds up as Σ n/N; failure is predicted when it reaches 1.
Low-cycle fatigue | LCF | Fatigue under about 1,000–10,000 cycles with plastic strain each cycle; uses strain–life methods.
Beach marks | Clamshell marks | Curved bands on a fatigue fracture face showing how the crack grew; they point back to the origin.
Shot peening | | Blasting a surface with small shot to leave compressive stress, which raises fatigue strength.
Fretting fatigue | | Fatigue started by tiny repeated slip between clamped surfaces, such as hubs on shafts.
Critical speed | | Shaft speed at which whirl matches the bending natural frequency and vibration grows sharply.
Whirl | | Bowing of a rotating shaft so it spins in a bent shape about the bearing line.
Keyseat | Keyway | Slot in a shaft or hub for a key.
Spline | | Several keys formed on the shaft and in the hub, carrying more torque than one key.
Relief groove | Undercut | Groove at a shoulder so a mating part seats square while the fillet stays generous.
Basic rating life | L10 | Life in revolutions or hours that 90% of identical bearings will reach or exceed.
Dynamic load rating | C | Bearing load giving a basic rating life of one million revolutions.
Static load rating | C0 | Bearing load giving a permanent dent of 1/10,000 of the rolling element diameter.
Brinelling | | Dents in bearing races from static overload or impact; false brinelling is wear from vibration while stationary.
Locating bearing | | The bearing that holds the shaft axially; the other one floats to allow thermal growth.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
CAT = 'Fatigue & shafts'
d['terms'] = [t for t in d['terms'] if not (t.get('sec') == 'mechanical' and t.get('cat') == CAT)]
n = 0
for ln in SRC.strip().splitlines():
    t, full, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'mechanical', 'cat': CAT}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'fatigue terms;', len(d['terms']), 'total')
