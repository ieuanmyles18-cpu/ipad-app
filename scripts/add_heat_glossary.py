#!/usr/bin/env python3
"""Adds the thermal glossary (sec 'heat') to data/glossary.json. Safe to run again: replaces earlier thermal terms.
Each line: term | stands for | category | definition"""
import json, os
SRC = '''Thermal conductivity | k, λ | Conduction | How well a material conducts heat, W/(m·K). Copper about 390, steel 50, glass 1, foam 0.03.
Thermal resistance | R | Conduction | Temperature difference per watt (K/W) or per W/m² (m²·K/W); resistances in series add.
U-value | U | Conduction | Overall heat transfer coefficient of a build-up, W/(m²·K); the lower, the better insulated.
R-value | | Conduction | Thermal resistance of insulation per area, m²·K/W (the reciprocal of U for a single layer).
Thermal bridge | Cold bridge | Conduction | A path of higher conductivity through insulation (fixings, studs, lintels) that raises heat loss and causes cold spots.
Critical insulation radius | | Conduction | For small pipes and wires, thin insulation can increase heat loss because it adds surface area; beyond r = k/h it reduces it.
Lagging | | Conduction | Insulation wrapped round pipes, vessels and ducts.
Thermal interface material | TIM | Conduction | Paste, pad or phase-change film filling the air gaps between a component and a heatsink.
Thermal contact resistance | | Conduction | Extra resistance where two solids touch, from the small real contact area.
Film coefficient | h | Convection | Convective heat transfer coefficient between a surface and a fluid, W/(m²·K).
Natural convection | Free convection | Convection | Fluid motion driven by buoyancy from temperature differences.
Forced convection | | Convection | Fluid motion driven by a fan, pump or relative movement.
Boundary layer | | Convection | The thin slow-moving layer next to a surface through which heat and momentum must pass.
Reynolds number | Re | Convection | Inertia ÷ viscous forces; sets laminar or turbulent flow.
Prandtl number | Pr | Convection | Momentum diffusivity ÷ thermal diffusivity of a fluid: air 0.7, water 7, oils 100+.
Nusselt number | Nu | Convection | Dimensionless heat transfer coefficient, h·L/k.
Grashof number | Gr | Convection | Buoyancy ÷ viscous forces in natural convection.
Rayleigh number | Ra | Convection | Gr × Pr; sets the strength of natural convection.
Laminar flow | | Convection | Smooth, layered flow with low mixing and lower heat transfer.
Turbulent flow | | Convection | Chaotic, mixing flow with much higher heat transfer and pressure drop.
Heatsink | | Convection | Finned metal part that spreads heat and passes it to air; rated in K/W.
Fin efficiency | η_f | Convection | Actual fin heat ÷ heat if the whole fin were at the base temperature.
Junction temperature | Tj | Convection | Temperature of the semiconductor die; must stay below the data-sheet maximum.
Heat exchanger | HX | Exchangers | Device passing heat between two fluids without mixing them.
Counter-flow | | Exchangers | Fluids flowing in opposite directions; the most effective arrangement.
Parallel flow | Co-current | Exchangers | Fluids flowing the same way; the outlets approach each other but cannot cross.
Cross-flow | | Exchangers | Fluids flowing at right angles, as in car radiators and air coils.
Shell and tube | | Exchangers | Tube bundle inside a cylindrical shell, with baffles; robust and cleanable.
Plate heat exchanger | PHE | Exchangers | Stack of corrugated plates, gasketed or brazed; compact with a high U.
Double pipe | Tube in tube | Exchangers | One pipe inside another; simple, for small duties.
LMTD | Log mean temperature difference | Exchangers | Effective average temperature difference for an exchanger.
Effectiveness | ε | Exchangers | Actual heat transferred ÷ the maximum possible.
NTU | Number of transfer units | Exchangers | U·A ÷ Cmin: the exchanger's thermal size.
Heat capacity rate | C | Exchangers | Mass flow × specific heat, W/K.
Approach temperature | | Exchangers | Smallest temperature difference between the two streams.
Fouling factor | Rf | Exchangers | Allowance for the thermal resistance of dirt and scale, m²·K/W.
Duty | Q | Exchangers | Heat transferred by an exchanger, kW.
First law of thermodynamics | | Thermodynamics | Energy is conserved: heat in = change in internal energy + work out.
Second law of thermodynamics | | Thermodynamics | Heat flows by itself only from hot to cold; no engine turns all heat into work.
Enthalpy | h | Thermodynamics | Internal energy plus pressure × volume; heat content of a flowing fluid, kJ/kg.
Entropy | s | Thermodynamics | Measure of energy dispersal; rises in every real process.
Adiabatic | | Thermodynamics | A process with no heat exchanged; fast compression is nearly adiabatic.
Isothermal | | Thermodynamics | A process at constant temperature.
Isentropic | | Thermodynamics | Adiabatic and reversible: the ideal for compressors and turbines.
Ratio of specific heats | γ | Thermodynamics | cp ÷ cv: 1.4 for air.
Absolute pressure | bar a | Thermodynamics | Pressure measured from vacuum: gauge pressure + atmospheric.
Compression ratio | r | Thermodynamics | Largest ÷ smallest cylinder volume.
Carnot efficiency | | Thermodynamics | 1 − Tc/Th: the maximum efficiency between two temperatures.
Otto cycle | | Thermodynamics | Ideal spark-ignition engine cycle with constant-volume heat addition.
Diesel cycle | | Thermodynamics | Ideal compression-ignition cycle with constant-pressure heat addition.
Brayton cycle | | Thermodynamics | Ideal gas-turbine cycle.
Rankine cycle | | Thermodynamics | Steam power cycle: pump, boiler, turbine, condenser.
Heat pump | | Thermodynamics | Machine using work to move heat from a cold source to a warmer sink.
COP | Coefficient of performance | Thermodynamics | Heat moved ÷ work input for a heat pump or refrigerator.
SCOP | Seasonal coefficient of performance | Thermodynamics | COP averaged over a heating season including defrost and cold spells.
Refrigerant | | Thermodynamics | Working fluid of a vapour-compression cycle (R32, R290, R744, R1234yf).
Superheat | | Thermodynamics | Temperature of a vapour above its boiling point at that pressure.
Subcooling | | Thermodynamics | Temperature of a liquid below its boiling point at that pressure.
Intercooler | | Thermodynamics | Cooler between compressor stages or after a turbocharger.
Relative humidity | RH | Air & steam | Vapour pressure ÷ saturation vapour pressure at that temperature, %.
Dew point | Td | Air & steam | Temperature at which air becomes saturated and condensation starts.
Wet-bulb temperature | | Air & steam | Temperature of a wetted thermometer in moving air; the lowest temperature evaporative cooling can reach.
Moisture content | Humidity ratio, w | Air & steam | Mass of water vapour per kilogram of dry air, g/kg.
Psychrometric chart | | Air & steam | Chart of air temperature against moisture with RH, wet-bulb and enthalpy lines.
Saturated steam | | Air & steam | Steam at the boiling temperature for its pressure.
Superheated steam | | Air & steam | Steam heated above its saturation temperature; dry, used in turbines.
Latent heat | hfg | Air & steam | Heat to change phase without changing temperature; steam gives it up as it condenses.
Sensible heat | | Air & steam | Heat that changes temperature.
Steam trap | | Air & steam | Valve that discharges condensate and air but holds steam.
Flash steam | | Air & steam | Steam formed when hot condensate is released to a lower pressure.
Dryness fraction | x | Air & steam | Share of steam by mass in wet steam (1 = dry saturated).
Glycol | MEG, MPG | Air & steam | Antifreeze added to water loops: ethylene (MEG) or less toxic propylene (MPG) glycol.
Chiller | | Air & steam | Refrigeration machine that cools a water or glycol loop.
Dry cooler | | Air & steam | Fan-cooled coil rejecting loop heat to air without evaporation; cannot cool below the air temperature.
Cooling tower | | Air & steam | Evaporates part of the water to cool the rest towards the wet-bulb temperature; needs Legionella control.
Transient conduction | | Transient | Heat flow with temperatures changing in time.
Biot number | Bi | Transient | Internal ÷ surface thermal resistance, h·L/k.
Fourier number | Fo | Transient | Dimensionless time, α·t/L².
Thermal diffusivity | α | Transient | k/(ρ·cp): how fast temperature changes spread, m²/s.
Time constant | τ | Transient | Time to go 63% of the way to the final temperature for an evenly heating body.
Lumped capacitance | | Transient | Treating a body as one uniform temperature, valid for Bi < 0.1.
Thermal mass | | Transient | Mass × specific heat: the heat stored per degree.
Specific heat capacity | cp | Transient | Energy to raise 1 kg by 1 K, J/(kg·K).
Thermal shock | | Transient | Cracking or yielding from a sudden temperature change.
Soak | Dwell | Transient | Holding at temperature so the thickest section catches up.
Ramp rate | | Transient | Rate of temperature rise or fall, K/min; limited to keep thick parts even.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
d['terms'] = [t for t in d['terms'] if t.get('sec') != 'heat']
n = 0
for ln in SRC.strip().splitlines():
    t, full, cat, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'heat', 'cat': cat}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'thermal terms;', len(d['terms']), 'total')
