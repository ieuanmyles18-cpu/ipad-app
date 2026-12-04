#!/usr/bin/env python3
"""Adds the aerodynamics glossary (sec 'aero') to data/glossary.json. Safe to run again: replaces earlier aero terms.
Each line: term | stands for | category | definition"""
import json, os
SRC = '''
ISA | International Standard Atmosphere | Atmosphere & airspeed | Reference atmosphere: 15 °C, 1013.25 hPa, 1.225 kg/m³ at sea level, temperature falling 6.5 °C per km to 11 km.
OAT | Outside air temperature | Atmosphere & airspeed | Static air temperature outside the aircraft.
QNH | Altimeter setting for altitude above sea level | Atmosphere & airspeed | Sea-level pressure setting that makes the altimeter read altitude above mean sea level.
QFE | Altimeter setting for height above the airfield | Atmosphere & airspeed | Pressure setting that makes the altimeter read zero on the runway.
Pressure altitude | | Atmosphere & airspeed | Altitude in the ISA that has the measured pressure (altimeter set to 1013.25 hPa).
Density altitude | | Atmosphere & airspeed | Altitude in the ISA that has the actual air density. Hot, high and humid days give a high density altitude: less lift and less power.
IAS | Indicated airspeed | Atmosphere & airspeed | Airspeed read from the pitot-static instrument, before correction.
CAS | Calibrated airspeed | Atmosphere & airspeed | IAS corrected for instrument and position error.
EAS | Equivalent airspeed | Atmosphere & airspeed | Speed at sea-level density that gives the same dynamic pressure. Loads and stall depend on EAS.
TAS | True airspeed | Atmosphere & airspeed | Actual speed through the air. TAS = EAS / √σ.
GS | Ground speed | Atmosphere & airspeed | Speed over the ground: TAS plus the wind component.
Mach number | M | Atmosphere & airspeed | Ratio of airspeed to the local speed of sound.
Dynamic pressure | q | Atmosphere & airspeed | ½ρV², the pressure that scales every aerodynamic force.
Pitot tube | | Atmosphere & airspeed | Probe facing the flow that measures total pressure; with the static pressure it gives airspeed.
Reynolds number | Re | Aerodynamics | ρVL/μ, the ratio of inertia to viscous forces. Sets boundary-layer behaviour; small drones fly at low Re.
Boundary layer | | Aerodynamics | Thin layer of slowed air next to a surface; laminar (smooth, low friction) or turbulent (mixed, higher friction, resists separation).
Transition | | Aerodynamics | Change from laminar to turbulent boundary layer.
Separation | | Aerodynamics | Boundary layer leaving the surface; causes stall and pressure drag.
Laminar separation bubble | | Aerodynamics | Laminar flow separates and reattaches as turbulent, common at low Re; adds drag.
Aerofoil | Airfoil (US) | Aerodynamics | Wing cross-section shape.
Camber | | Aerodynamics | Curvature of the aerofoil mean line; more camber gives lift at zero angle of attack.
AoA | Angle of attack (α) | Aerodynamics | Angle between the chord line and the oncoming air.
CL | Lift coefficient | Aerodynamics | Lift / (q·S).
CD | Drag coefficient | Aerodynamics | Drag / (q·S) (wing area) or / (q·A) (frontal area for bodies).
CD0 | Zero-lift drag coefficient | Aerodynamics | Drag coefficient with no lift: friction, form and interference drag.
CM | Pitching moment coefficient | Aerodynamics | Pitching moment / (q·S·c).
CLmax | Maximum lift coefficient | Aerodynamics | Highest CL before the stall; sets stall speed.
Stall | | Aerodynamics | Loss of lift when the angle of attack passes the critical angle and the flow separates.
Induced drag | | Aerodynamics | Drag due to lift, from the trailing vortices; falls with speed and with aspect ratio.
Parasite drag | | Aerodynamics | Drag not due to lift: skin friction, form and interference drag; rises with speed squared.
Wave drag | | Aerodynamics | Drag from shock waves at transonic and supersonic speeds.
L/D | Lift-to-drag ratio | Aerodynamics | Aerodynamic efficiency; equals the glide ratio.
Oswald factor | e | Aerodynamics | Span efficiency in the drag polar; 1 for an ideal elliptic lift distribution, 0.7–0.85 typical.
Downwash | | Aerodynamics | Downward flow behind a lifting wing; reduces the tail angle of attack.
Wingtip vortex | | Aerodynamics | Rotating flow at the wing tips caused by the pressure difference between upper and lower surfaces.
Ground effect | | Aerodynamics | Reduced induced drag and extra lift within about one span of the ground.
AR | Aspect ratio | Wing & controls | b²/S: long thin wings have high AR and low induced drag.
MAC | Mean aerodynamic chord | Wing & controls | Chord of an equivalent rectangular wing; CG and aerodynamic centre are quoted in % MAC.
AC | Aerodynamic centre | Wing & controls | Point where the pitching moment does not change with angle of attack; about 25% chord.
CP | Centre of pressure | Wing & controls | Point where the resultant lift acts; moves with angle of attack.
CG | Centre of gravity | Wing & controls | Balance point; must be ahead of the neutral point for stability.
NP | Neutral point | Wing & controls | CG position at which the aircraft is neutrally stable in pitch.
Static margin | | Wing & controls | Distance from CG to neutral point in % MAC; 5–15% typical.
Taper ratio | λ | Wing & controls | Tip chord / root chord.
Sweep | Λ | Wing & controls | Angle of the wing back from the perpendicular; delays compressibility effects.
Dihedral | | Wing & controls | Upward angle of the wings; gives roll stability.
Washout | | Wing & controls | Twist reducing the tip angle of incidence so the root stalls first.
Incidence | | Wing & controls | Angle between the wing chord and the fuselage datum.
Aileron | | Wing & controls | Roll control surface near the wing tip.
Elevator | | Wing & controls | Pitch control surface on the horizontal tail.
Rudder | | Wing & controls | Yaw control surface on the fin.
Flaperon | | Wing & controls | Surface acting as both flap and aileron.
Elevon | | Wing & controls | Combined elevator and aileron on tailless aircraft.
Flutter | | Wing & controls | Self-excited oscillation of a structure or surface in the airflow; can destroy it in seconds.
Fowler flap | | Wing & controls | Flap that moves aft and down, increasing area and camber.
Slat | | Wing & controls | Leading-edge device that delays the stall to a higher angle of attack.
Winglet | | Wing & controls | Tip device that reduces induced drag.
Thrust | | Propulsion | Propulsive force from accelerating air or exhaust.
Static thrust | | Propulsion | Thrust at zero airspeed.
Pitch (propeller) | | Propulsion | Distance a propeller would advance in one revolution with no slip.
J | Advance ratio | Propulsion | V / (n·D) for a propeller.
CT | Thrust coefficient | Propulsion | T / (ρ·n²·D⁴) for a propeller.
CP (propeller) | Power coefficient | Propulsion | P / (ρ·n³·D⁵) for a propeller.
FM | Figure of merit | Propulsion | Hover efficiency of a rotor: ideal power / actual power.
Disc loading | | Propulsion | Thrust / rotor disc area; low disc loading hovers more efficiently.
Isp | Specific impulse | Propulsion | Thrust per weight flow of propellant, in seconds; exhaust velocity / g0.
TSFC | Thrust-specific fuel consumption | Propulsion | Fuel mass flow per unit thrust for jets.
BSFC | Brake-specific fuel consumption | Propulsion | Fuel mass flow per unit shaft power for piston and turboprop engines.
Bypass ratio | BPR | Propulsion | Air through the fan duct / air through the core of a turbofan.
EDF | Electric ducted fan | Propulsion | Electric motor driving a fan in a duct; high exhaust velocity, lower efficiency than a large propeller.
KV | Motor velocity constant | Propulsion | rpm per volt of a brushless motor with no load.
ESC | Electronic speed controller | Propulsion | Drives a brushless motor from the flight controller signal.
Vs | Stall speed | Performance & loads | Minimum steady flight speed; Vs0 landing configuration, Vs1 clean or specified.
VA | Manoeuvring speed | Performance & loads | Speed below which full control deflection will not overstress the aircraft.
VNE | Never-exceed speed | Performance & loads | Red line on the airspeed indicator.
VNO | Maximum structural cruising speed | Performance & loads | Upper limit of the green arc; above it fly only in smooth air.
VC | Design cruising speed | Performance & loads | Design speed for gust and manoeuvre loads.
VD | Design dive speed | Performance & loads | Highest speed in the design envelope.
Vx | Best angle of climb speed | Performance & loads | Most height for distance.
Vy | Best rate of climb speed | Performance & loads | Most height for time.
VR | Rotation speed | Performance & loads | Speed at which the pilot raises the nose on take-off.
Vref | Reference landing approach speed | Performance & loads | Usually 1.3 × landing stall speed.
Load factor | n | Performance & loads | Lift / weight, in g. 1/cos(bank) in a level turn.
V–n diagram | | Performance & loads | Flight envelope of load factor against equivalent airspeed.
Limit load | | Performance & loads | Highest load expected in service; no permanent deformation allowed.
Ultimate load | | Performance & loads | Limit load × 1.5 (factor of safety); must not fail.
MTOW | Maximum take-off weight | Performance & loads | Certified maximum mass at take-off.
MZFW | Maximum zero-fuel weight | Performance & loads | Maximum mass with no usable fuel; limits wing bending.
Glide ratio | | Performance & loads | Distance flown per height lost; equals L/D in still air.
Service ceiling | | Performance & loads | Altitude where the best climb rate falls to 100 ft/min (0.5 m/s).
Endurance | | Performance & loads | Time aloft; best at minimum-power speed for propeller aircraft.
UAV | Unmanned aerial vehicle | Drones & UAV | Aircraft with no pilot on board.
UAS | Unmanned aircraft system | Drones & UAV | The UAV plus its control station and data links.
RPAS | Remotely piloted aircraft system | Drones & UAV | UAS flown by a remote pilot.
VTOL | Vertical take-off and landing | Drones & UAV | Takes off and lands vertically; includes multirotors, tilt-rotors and quad-planes.
BVLOS | Beyond visual line of sight | Drones & UAV | Operation where the pilot cannot see the aircraft; needs extra approvals.
VLOS | Visual line of sight | Drones & UAV | Pilot keeps the aircraft in direct sight.
FPV | First-person view | Drones & UAV | Flying from an on-board camera feed.
AUW | All-up weight | Drones & UAV | Total flying mass including battery and payload.
LiPo | Lithium polymer battery | Drones & UAV | High-power lithium cells, 3.7 V nominal and 4.2 V full per cell (S = cells in series).
C-rate | | Drones & UAV | Battery current relative to capacity: 1C empties the pack in an hour.
IMU | Inertial measurement unit | Drones & UAV | Gyros and accelerometers measuring attitude and motion.
GNSS | Global navigation satellite system | Drones & UAV | GPS, Galileo, GLONASS, BeiDou position fixing.
RTH | Return to home | Drones & UAV | Automatic return when the link or battery is lost.
CS-23 | EASA certification specification for normal-category aeroplanes | Regulation | Airworthiness code for light aircraft (FAR Part 23 in the US).
CS-25 | EASA certification specification for large aeroplanes | Regulation | Airworthiness code for transport aircraft (FAR Part 25).
EASA | European Union Aviation Safety Agency | Regulation | EU aviation regulator.
CAA | Civil Aviation Authority | Regulation | UK aviation regulator.
FAA | Federal Aviation Administration | Regulation | US aviation regulator.
TC | Type certificate | Regulation | Approval of an aircraft design.
CofA | Certificate of airworthiness | Regulation | Shows an individual aircraft conforms to its type design and is safe to fly.
Delta wing | | Shapes & layout | Triangular planform; strong and roomy, good supersonic, high induced drag at low speed.
Cranked delta | Double delta | Shapes & layout | Delta with a highly swept inner panel (strake) and a less swept outer panel.
Ogee wing | Ogival delta | Shapes & layout | Delta with a curved leading edge, very swept at the root.
Forward sweep | | Shapes & layout | Wing swept forward; root stalls first, but needs a stiff wing to avoid divergence.
Variable sweep | Swing wing | Shapes & layout | Wing that pivots to change sweep in flight.
Strake | LERX | Shapes & layout | Small, highly swept surface ahead of the wing root that makes a vortex for lift at high angle (leading-edge root extension).
Canard | | Shapes & layout | Small foreplane ahead of the wing used for pitch control and lift.
T-tail | | Shapes & layout | Tailplane mounted on top of the fin.
V-tail | | Shapes & layout | Two angled tail surfaces doing both pitch and yaw (ruddervators).
Ruddervator | | Shapes & layout | Control surface on a V-tail that works as rudder and elevator.
Deep stall | | Shapes & layout | Stable stalled state where the wing wake blankets a T-tail and the elevator cannot recover.
Gull wing | | Shapes & layout | Wing with a steep inner panel and flatter outer panel.
Polyhedral | | Shapes & layout | Extra dihedral on the outer wing panels only.
Effective dihedral | | Shapes & layout | Total roll stability from geometric dihedral, wing position and sweep.
Dutch roll | | Shapes & layout | Coupled yaw–roll oscillation, worse with too much effective dihedral and too little fin.
Spiral divergence | | Shapes & layout | Slow tightening spiral when roll stability is weak compared with yaw stability.
Blended wing body | BWB | Shapes & layout | Fuselage shaped as a lifting body that blends smoothly into the wing.
Raked tip | | Shapes & layout | Wing tip swept back more than the wing to reduce induced drag.
RCS | Radar cross-section | Stealth | Area of a perfect reflector that would return the same radar echo, in m² or dBsm.
dBsm | Decibels relative to one square metre | Stealth | RCS on a log scale: 0 dBsm = 1 m², −20 dBsm = 0.01 m².
LO | Low observable | Stealth | Designed to be hard to detect by radar, infrared, sound or sight.
RAM | Radar-absorbent material | Stealth | Coating or structure that absorbs radar energy instead of reflecting it.
RAS | Radar-absorbent structure | Stealth | Load-bearing structure (often composite) designed to absorb radar energy.
Planform alignment | | Stealth | Keeping all major edges to a few directions so reflections gather into a few narrow spikes.
Faceting | | Stealth | Building the outer shape from flat panels angled to reflect radar away from the source.
Corner reflector | | Stealth | Surfaces meeting at 90° that send radar straight back; avoided by canting surfaces.
S-duct | | Stealth | Curved intake duct that hides the engine face from view.
Chine | | Stealth | Sharp edge along the side of a fuselage or forebody.
EDF | Electric ducted fan | Propulsion | Electric motor driving a multi-blade fan inside a duct.
FSA | Fan swept area | Propulsion | Area swept by the fan blades: π/4·(D² − d_hub²). Inlet and exit areas are sized against it.
Efflux | | Propulsion | The jet leaving the duct exit; efflux speed sets thrust and top speed.
Thrust tube | | Propulsion | Duct downstream of the fan that leads the flow to the exit nozzle.
Stator vanes | | Propulsion | Fixed blades behind the rotor that remove swirl and recover pressure.
Inlet lip | | Propulsion | Rounded front edge of a duct that lets air in smoothly at low speed.
Hub ratio | | Propulsion | Hub diameter / fan diameter.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
d['terms'] = [t for t in d['terms'] if t.get('sec') != 'aero']
n = 0
for ln in SRC.strip().splitlines():
    t, full, cat, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append(dict(t=t, full=full, def_=defn, sec='aero', cat=cat)); n += 1
for x in d['terms']:
    if 'def_' in x: x['def'] = x.pop('def_')
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'aero terms;', len(d['terms']), 'total')
