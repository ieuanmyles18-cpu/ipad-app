#!/usr/bin/env python3
"""Adds the energy glossary (sec 'energy') to data/glossary.json. Safe to run again: replaces earlier energy terms.
Each line: term | stands for | category | definition"""
import json, os
SRC = '''Capacity factor | | Basics | Average output ÷ rated output over a year. Solar in the UK about 10%, onshore wind 25–35%, hydro 35–60%.
kWp | Kilowatt peak | Solar | Panel output at standard test conditions (1000 W/m², 25 °C cells). Real output is usually lower.
Peak sun hours | PSH | Solar | Daily solar energy on the panel expressed as hours of 1000 W/m² sunshine.
MPPT | Maximum power point tracking | Solar | Inverter control that keeps panels at the voltage giving the most power.
STC | Standard test conditions | Solar | 1000 W/m² irradiance, 25 °C cell temperature, air mass 1.5: the basis of panel ratings.
NOCT | Nominal operating cell temperature | Solar | Cell temperature at 800 W/m², 20 °C air and 1 m/s wind; used to estimate hot-day output.
Irradiance | | Solar | Solar power arriving per square metre (W/m²). Insolation or irradiation is the energy over time (kWh/m²).
Bifacial | | Solar | Panels that also collect light reflected onto their rear side, adding a few to 15% over light ground.
Optimiser | | Solar | Box on each panel that tracks its own maximum power point so shading on one panel does not drag down the string.
DC/AC ratio | | Solar | Array peak DC power ÷ inverter AC rating; 1.1–1.3 is common because panels rarely reach their peak.
Clipping | | Solar | Output lost when the array could produce more than the inverter's rating.
Betz limit | | Wind | The most any rotor can take from the wind: 16/27 (59.3%) of the power in the swept area.
Cp | Power coefficient | Wind | Fraction of the wind's power a rotor turns into shaft (or electrical) power.
Tip speed ratio | TSR, λ | Wind | Blade tip speed ÷ wind speed; three-bladed rotors work best around 6–8.
Cut-in speed | | Wind | Wind speed at which a turbine starts producing, usually 2.5–4 m/s.
Cut-out speed | | Wind | Wind speed at which the turbine shuts down to protect itself, often around 25 m/s.
Rated wind speed | | Wind | Wind speed at which the turbine first reaches its rated power; above it the blades are pitched or stalled.
Weibull distribution | | Wind | Statistical spread of wind speeds over time, set by a scale c and shape k.
Roughness length | z₀ | Wind | Height that characterises the ground's drag on the wind; larger over towns and forests.
Wake loss | | Wind | Energy lost because turbines downstream sit in the slower, turbulent air behind others.
Yaw | | Wind | Rotation of the nacelle to face the rotor into the wind.
Pitch control | | Wind | Turning the blades about their length to limit power and stop the rotor.
Head | | Hydro | Vertical height the water falls from intake to turbine. Gross head before losses, net head after.
Penstock | | Hydro | Pressure pipe carrying water to the turbine.
Run-of-river | | Hydro | Hydro scheme using the river's natural flow without a large storage reservoir.
Pumped storage | | Hydro | Hydro plant that pumps water uphill when power is cheap and generates when it is needed.
Pelton wheel | | Hydro | Impulse turbine with buckets hit by water jets; suits high heads and small flows.
Kaplan turbine | | Hydro | Propeller turbine with adjustable blades for low heads and large flows.
Francis turbine | | Hydro | Reaction turbine for medium heads; the most common large hydro turbine.
Crossflow turbine | Banki, Ossberger | Hydro | Drum-shaped impulse turbine that copes well with varying flow; popular for small schemes.
Archimedes screw | | Hydro | Screw-shaped turbine for very low heads, fish-friendly and tolerant of debris.
Compensation flow | Hands-off flow | Hydro | Flow that must be left in the river past the intake, set by the regulator.
Flow duration curve | FDC | Hydro | How often each flow is equalled or exceeded over a year; used to size hydro schemes.
Water hammer | Surge | Hydro | Pressure rise when flow in a pipe is stopped quickly.
Dump load | Ballast load | Hydro | Resistive load that takes surplus power so an off-grid generator stays at the right speed.
Depth of discharge | DoD | Storage | Share of a battery's capacity used in a cycle.
State of charge | SoC | Storage | How full a battery is, as a percentage.
State of health | SoH | Storage | Remaining capacity compared with new; batteries are often replaced around 70–80%.
Round-trip efficiency | | Storage | Energy out ÷ energy in for a storage system, including charging and inverter losses.
C-rate | | Storage | Charge or discharge power ÷ capacity: 1C empties the battery in one hour.
Autonomy | | Storage | How many days a battery can supply the loads with no generation.
Islanding | | Grid | A generator continuing to power part of the network after the grid has failed; prevented by loss-of-mains protection.
Export limitation | | Grid | Control that caps the power sent to the grid at an agreed value.
G98 / G99 | | Grid | Great Britain rules for connecting generators to the distribution network (small and larger systems).
Feed-in tariff | FiT | Cost | Payment per kWh generated or exported, set by a scheme or supplier.
PPA | Power purchase agreement | Cost | Long-term contract to sell electricity at an agreed price; common for large projects.
LCOE | Levelised cost of energy | Cost | Lifetime cost ÷ lifetime energy, both discounted: a fair way to compare sources.
NPV | Net present value | Cost | Today's value of all future cash flows minus the investment, at a chosen discount rate.
IRR | Internal rate of return | Cost | Discount rate at which the NPV is zero.
Payback | | Cost | Years until the savings add up to the investment.
Carbon intensity | | Cost | kg of CO₂ emitted per kWh of grid electricity; falls as the grid gets cleaner.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
d['terms'] = [t for t in d['terms'] if t.get('sec') != 'energy']
n = 0
for ln in SRC.strip().splitlines():
    t, full, cat, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'energy', 'cat': cat}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'energy terms;', len(d['terms']), 'total')
