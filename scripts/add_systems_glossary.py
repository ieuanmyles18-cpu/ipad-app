#!/usr/bin/env python3
"""Adds the systems glossary (sec 'systems') to data/glossary.json. Safe to run again: replaces earlier systems terms.
Each line: term | stands for | category | definition"""
import json, os
SRC = '''
LiPo | Lithium polymer | Batteries | Lithium-ion cell in a soft pouch with high discharge rates; 3.7 V nominal, 4.2 V full. Common in drones and RC.
LiHV | High-voltage lithium polymer | Batteries | LiPo charged to 4.35 V per cell for a little more energy; shorter cycle life.
Li-ion | Lithium-ion | Batteries | Rechargeable lithium chemistry family; usually cylindrical cells (18650, 21700) with higher energy than LiPo but lower discharge rates.
LFP | Lithium iron phosphate (LiFePO₄) | Batteries | Lithium chemistry at 3.2 V nominal with very long cycle life and good thermal safety; lower energy density.
NiMH | Nickel–metal hydride | Batteries | 1.2 V rechargeable cell; robust and cheap but heavy.
SLA | Sealed lead-acid | Batteries | 2 V per cell lead-acid battery (AGM or gel); heavy, cheap, used for 12 V vehicle systems.
Cell | | Batteries | Single electrochemical unit; packs are built from cells in series and parallel.
S | Series count | Batteries | Number of cells in series: sets the pack voltage (6S = six cells in series).
P | Parallel count | Batteries | Number of cells in parallel: multiplies capacity and current capability.
mAh | Milliamp-hour | Batteries | Charge capacity: a 5000 mAh pack supplies 5 A for one hour.
Wh | Watt-hour | Batteries | Energy: voltage × amp-hours. Airline limits and range use Wh, not mAh.
C-rate | | Batteries | Current as a multiple of capacity. 1C on a 5 Ah pack is 5 A; 20C is 100 A.
DoD | Depth of discharge | Batteries | Share of capacity used. Limiting DoD to about 80% extends cycle life.
SoC | State of charge | Batteries | Remaining charge as a percentage of full capacity.
SoH | State of health | Batteries | Remaining capacity of an aged battery compared with when new.
IR | Internal resistance | Batteries | Resistance inside a cell. It causes voltage sag and heat under load, and rises with age and cold.
Voltage sag | | Batteries | Drop in pack voltage under load, equal to current × internal resistance.
OCV | Open-circuit voltage | Batteries | Cell voltage at rest with no load; tracks state of charge.
Cut-off voltage | | Batteries | Minimum safe cell voltage under load (about 3.3–3.5 V for LiPo, 2.5 V for Li-ion).
Storage voltage | | Batteries | Partial charge for storage (3.8 V per cell for LiPo) that slows ageing.
BMS | Battery management system | Batteries | Electronics that monitor cell voltage, current and temperature, balance cells and protect the pack.
Balancing | | Batteries | Equalising cell voltages in a series pack during or after charging.
CC-CV | Constant current, constant voltage | Batteries | Lithium charging method: constant current to the full voltage, then constant voltage while the current tapers.
Thermal runaway | | Batteries | Self-heating failure of a lithium cell that can lead to venting, fire or explosion.
Specific energy | | Batteries | Energy per mass (Wh/kg).
Energy density | | Batteries | Energy per volume (Wh/L).
BSFC | Brake specific fuel consumption | Engines & fuel | Fuel used per unit of shaft energy, kg/kWh or g/kWh. Lower is more efficient.
TSFC | Thrust specific fuel consumption | Engines & fuel | Fuel flow per unit of thrust, kg/(N·h); used for jets.
LHV | Lower heating value | Engines & fuel | Energy released by burning fuel, not counting the heat in condensed water vapour.
Two-stroke | | Engines & fuel | Engine with a power stroke every revolution; light and simple but thirstier and oil-burning.
Four-stroke | | Engines & fuel | Engine with a power stroke every second revolution; more efficient and cleaner than a two-stroke.
Wankel | Rotary engine | Engines & fuel | Engine with a triangular rotor; very smooth and light for its power, used in some UAVs.
Glow engine | | Engines & fuel | Model engine using a heated glow plug and methanol-nitromethane fuel.
Turboshaft | | Engines & fuel | Gas turbine delivering shaft power, used in helicopters and turboprops.
Avgas | Aviation gasoline | Engines & fuel | Leaded petrol for aircraft piston engines (100LL).
Jet A-1 | | Engines & fuel | Kerosene jet fuel; also used by aero diesels and model turbines.
Mixture | | Engines & fuel | Fuel-to-air ratio. Rich gives more fuel than ideal; lean gives less.
Stoichiometric | | Engines & fuel | Chemically exact air-fuel ratio, about 14.7:1 by mass for petrol.
Thermal efficiency | | Engines & fuel | Shaft energy out divided by fuel energy in.
Series hybrid | | Hybrid & fuel cells | Engine drives a generator only; electric motors drive the vehicle, with a battery for peaks.
Parallel hybrid | | Hybrid & fuel cells | Engine and electric motor can both drive the propeller or wheels directly.
Range extender | | Hybrid & fuel cells | Small generator that recharges the battery to extend range.
Fuel cell | | Hybrid & fuel cells | Device that turns hydrogen and oxygen into electricity, water and heat without combustion.
PEM | Proton exchange membrane | Hybrid & fuel cells | Common low-temperature fuel cell type for vehicles and drones.
BOP | Balance of plant | Hybrid & fuel cells | Fuel cell support equipment: blowers, valves, humidifiers, cooling and controls.
Gravimetric capacity | wt% | Hybrid & fuel cells | Hydrogen mass as a percentage of the full storage system mass.
Genset | Generator set | Hybrid & fuel cells | Engine coupled to an electrical generator.
Power budget | | Power budget | List of electrical loads with power and duty cycle, used to size batteries and supplies.
Duty cycle | | Power budget | Share of time a load is on.
Hotel load | | Power budget | Non-propulsion electrical load: avionics, payload, lights and computers.
Bus voltage | | Power budget | Nominal voltage of a vehicle's electrical distribution.
BEC | Battery eliminator circuit | Power budget | Regulator that supplies the receiver and servos from the flight battery.
DC-DC converter | | Power budget | Switching regulator that changes DC voltage efficiently (buck down, boost up).
LDO | Low-dropout regulator | Power budget | Linear regulator; simple and quiet but wastes (Vin − Vout) × I as heat.
Hold-up time | | Power budget | Time a capacitor or battery keeps a load running after the supply fails.
Supercapacitor | | Power budget | High-capacitance capacitor for short bursts of power and hold-up.
Brown-out | | Power budget | Supply voltage dipping low enough to reset electronics.
CG | Centre of gravity | Mass & balance | Point where the total weight acts; Σ(m·x) / Σm.
Datum | | Mass & balance | Reference point all arms are measured from.
Arm | | Mass & balance | Distance from the datum to an item's centre of mass.
Moment | | Mass & balance | Mass × arm; moments add up to give the CG.
MAC | Mean aerodynamic chord | Mass & balance | Chord of the equivalent rectangular wing; aircraft CG limits are given as % MAC.
MTOW | Maximum take-off weight | Mass & balance | Highest certified or design mass at take-off.
Empty weight | | Mass & balance | Vehicle mass without payload, crew and usable fuel.
Empty-weight fraction | We/W0 | Mass & balance | Empty mass divided by gross mass; used for first sizing.
Payload fraction | | Mass & balance | Payload mass divided by gross mass.
Axle load | | Mass & balance | Share of vehicle weight carried by each axle.
Wheelbase | | Mass & balance | Distance between the front and rear axles.
Ballast | | Mass & balance | Added mass to move the CG into limits.
Road load | | Mission & range | Force needed to drive at steady speed: rolling resistance + aerodynamic drag + grade.
Crr | Rolling resistance coefficient | Mission & range | Rolling resistance force divided by the normal load.
CdA | Drag area | Mission & range | Drag coefficient × frontal area; the single number that sets aerodynamic drag.
Grade | | Mission & range | Road slope as rise over run in percent.
Regen | Regenerative braking | Mission & range | Using the motor as a generator to recover energy when slowing or descending.
Endurance | | Mission & range | Time a vehicle can operate on its energy store.
Range | | Mission & range | Distance a vehicle can travel on its energy store.
Reserve | | Mission & range | Energy kept back for the unexpected; 20–30% for batteries, 30–45 min fuel for aircraft.
Mission segment | | Mission & range | One phase of a mission (take-off, climb, cruise, loiter, hover, descent) with its own power and time.
Loiter | | Mission & range | Flying at a speed for endurance rather than range, usually near minimum power.
Wh/km | | Mission & range | Electric vehicle energy use per kilometre.
L/100 km | | Mission & range | Fuel use per 100 km; mpg (US) = 235.2 ÷ L/100 km.
UGV | Unmanned ground vehicle | Mission & range | Remotely driven or autonomous ground robot.
UAV | Unmanned aerial vehicle | Mission & range | Drone: aircraft flown without a pilot on board.
Kv | Motor velocity constant | Motors & ESC | No-load speed per volt of a brushless motor (rpm/V). High Kv suits small props and low voltage; low Kv swings big props.
Kt | Torque constant | Motors & ESC | Torque per amp: Kt (N·m/A) = 60 / (2π × Kv). The same physics as Kv seen from the shaft.
Rm | Motor winding resistance | Motors & ESC | Resistance of the motor windings; I²Rm is the main heat loss at high current.
Io | No-load current | Motors & ESC | Current the motor draws spinning with no prop: covers bearing, iron and eddy losses.
Back-EMF | Back electromotive force | Motors & ESC | Voltage the spinning motor generates against the supply: rpm / Kv. Current = (supply − back-EMF) / Rm.
PWM | Pulse-width modulation | Motors & ESC | Switching the full voltage on and off quickly; the duty cycle sets the average voltage (throttle).
Advance ratio | J | Motors & ESC | Airspeed ÷ (prop revs per second × diameter). Thrust falls as J rises toward the pitch speed.
Pitch speed | | Motors & ESC | Prop pitch × rpm: the speed at which the prop would screw through the air with no slip; thrust is near zero there.
Tip Mach | | Motors & ESC | Prop tip speed ÷ speed of sound. Keep under about 0.7 for efficiency and noise.
Thrust-to-weight | T/W | Motors & ESC | Total static thrust ÷ weight. Multirotors want at least 2:1; trainers fly at 0.6:1 or less.
Hover throttle | | Motors & ESC | Throttle at which thrust equals weight; about 40–60% is a healthy multirotor setup.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
d['terms'] = [t for t in d['terms'] if t.get('sec') != 'systems']
n = 0
for ln in SRC.strip().splitlines():
    t, full, cat, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'systems', 'cat': cat}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'systems terms;', len(d['terms']), 'total')
