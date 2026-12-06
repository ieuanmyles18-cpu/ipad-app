#!/usr/bin/env python3
"""Adds nuclear terms (sec 'energy', cat 'Nuclear') to data/glossary.json. Safe to run again."""
import json, os
SRC = '''Fission | | Splitting of a heavy nucleus (U-235, Pu-239) by a neutron into two lighter nuclei, releasing about 200 MeV and 2–3 new neutrons.
Chain reaction | | Fissions releasing neutrons that cause further fissions; steady when exactly one neutron per fission goes on to cause another.
Criticality | k = 1 | State of a steady chain reaction; subcritical (k < 1) dies away, supercritical (k > 1) grows.
Reactivity | ρ | How far a reactor is from critical: ρ = (k − 1)/k, given in pcm (10⁻⁵) or dollars.
Delayed neutrons | β | The small share of fission neutrons (about 0.65% for U-235) released seconds later by fission products; they make reactors controllable.
Prompt critical | | Critical on prompt neutrons alone (ρ ≥ β); power rises in milliseconds. Designs make this impossible in operation.
Reactor period | τ | Time for reactor power to change by a factor of e at a steady rate.
Moderator | | Material (water, heavy water, graphite) that slows fast neutrons so they cause fission in U-235 more easily.
Control rod | | Rod of neutron absorber moved in or out of the core to control or stop the chain reaction.
Scram | Reactor trip | Rapid insertion of all control rods to shut a reactor down.
Decay heat | | Heat from radioactive decay of fission products after shutdown: about 6–7% of full power at once, 1% after hours.
Burnup | GWd/tHM | Thermal energy taken from a tonne of heavy metal in the fuel; how hard the fuel has been used.
Enrichment | | Raising the share of U-235 above the natural 0.711%, usually in gas centrifuges.
Separative work unit | SWU | Measure of the effort needed to enrich uranium.
Tails | Depleted uranium | Uranium left after enrichment, with less U-235 than natural (typically 0.2–0.3%).
LEU | Low-enriched uranium | Uranium enriched to under 20% U-235; power reactors use 3–5%.
HALEU | High-assay LEU | Uranium enriched to 5–20% U-235, for advanced and micro reactors.
Pressurised water reactor | PWR | Reactor cooled and moderated by water kept liquid at about 155 bar; steam is raised in separate steam generators.
Boiling water reactor | BWR | Water reactor in which the coolant boils in the core and the steam drives the turbine directly.
Small modular reactor | SMR | Reactor under about 300 MWe built in factory-made modules.
Steam generator | SG | Heat exchanger passing heat from the reactor's primary coolant to boil secondary water for the turbine.
Pressuriser | | Vessel holding a steam bubble that sets the pressure of a PWR's primary circuit.
Containment | | Steel and concrete building round a reactor that keeps radioactivity in after an accident.
Defence in depth | | Safety approach of several independent barriers and layers of protection, so no single failure releases radioactivity.
Spent fuel | | Fuel removed from a reactor: hot and highly radioactive, cooled in pools then stored in casks.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p)); CAT = 'Nuclear'
d['terms'] = [t for t in d['terms'] if not (t.get('sec') == 'energy' and t.get('cat') == CAT)]
for ln in SRC.strip().splitlines():
    t, full, de = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': de, 'sec': 'energy', 'cat': CAT})
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(SRC.strip().splitlines()), 'nuclear terms;', len(d['terms']), 'total')
