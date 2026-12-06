#!/usr/bin/env python3
"""Adds glossary terms for the pages added in v84 and later (quality, NDT, reliability, infusion, linear motion, moulding,
noise, fans and process). Safe to run again: replaces earlier terms of these categories. Lines: section | category | term | full name | definition."""
import json, os
SRC = '''
mechanical | Quality & metrology | Cp | Process capability index | Tolerance width divided by six standard deviations of the process: how many times the spread fits in the tolerance, ignoring centring.
mechanical | Quality & metrology | Cpk | Process capability index (centred) | Distance from the process mean to the nearer limit divided by three standard deviations. 1.33 is the usual minimum, 1.67 for critical features.
mechanical | Quality & metrology | Pp, Ppk | Process performance | Like Cp and Cpk but using the overall standard deviation of all parts over a long run, not the short-term within-subgroup spread.
mechanical | Quality & metrology | Control limits | | Lines three standard errors either side of the centre line of a control chart, set from the process itself. Not the drawing tolerance.
mechanical | Quality & metrology | Western Electric rules | | Run rules that flag a control chart pattern a stable process would rarely make: a point beyond a limit, 2 of 3 beyond 2σ, 4 of 5 beyond 1σ, 8 on one side.
mechanical | Quality & metrology | Measurement uncertainty | | The range within which the true value is believed to lie, built from the gauge, calibration, repeatability, operator and temperature (GUM method).
mechanical | Quality & metrology | TUR | Test uncertainty ratio | Half the tolerance divided by the expanded uncertainty of the measurement. 4 : 1 or better is the usual aim.
mechanical | Quality & metrology | Guard band | | The tolerance reduced by the measurement uncertainty at each end, giving the acceptance limits that keep bad parts from passing.
mechanical | Quality & metrology | AQL | Acceptable quality level | The defect rate a sampling plan should accept most of the time (about 95%).
mechanical | Quality & metrology | LTPD | Lot tolerance percent defective | A defect rate that a sampling plan should reject most of the time (about 90%).
mechanical | Quality & metrology | OC curve | Operating characteristic curve | Probability of accepting a lot against its true defect rate, for a given sample size and acceptance number.
mechanical | Quality & metrology | ppm | Parts per million | Defect rate per million parts; Cpk 1.33 on a centred normal process gives about 63 ppm.
mechanical | NDT | NDT | Non-destructive testing | Inspection that finds defects without damaging the part: visual, tap, ultrasound, thermography, X-ray, penetrant, magnetic particle, eddy current.
mechanical | NDT | Pulse-echo | | Ultrasonic testing with one probe that sends a pulse and listens for echoes from defects and the back wall; gives depth.
mechanical | NDT | Through-transmission | | Ultrasonic testing with a probe each side; a defect shows as a drop in the signal that gets through. Suits sandwich and thick composites.
mechanical | NDT | A-scan | | Display of ultrasonic echo amplitude against time at one probe position.
mechanical | NDT | C-scan | | Plan-view map of ultrasonic signal (amplitude or time) over a surface, showing the outline of defects.
mechanical | NDT | Near field | | The zone close to an ultrasonic probe, D²/4λ long, where echo heights fluctuate and sizing by amplitude is unreliable.
mechanical | NDT | Couplant | | Gel, oil or water between the probe and the part; air would reflect nearly all the sound.
mechanical | NDT | Flash thermography | | A short intense flash heats the surface; an infrared camera sees warm spots over delaminations and disbonds as the heat soaks in.
mechanical | NDT | Eddy current testing | | An AC coil induces currents in a conductor; cracks, thinning and conductivity changes alter the coil impedance.
mechanical | NDT | Depth of penetration | Standard depth of penetration δ | Depth at which eddy currents fall to 37% of their surface value, 1/√(πfμσ). Lower frequency reaches deeper.
mechanical | NDT | IACS | International Annealed Copper Standard | Conductivity scale: 100% IACS = 58 MS/m (annealed copper). Aluminium alloys are about 30–50%.
mechanical | NDT | Kissing bond | | Adhesive and adherend in contact but not bonded; almost invisible to NDT, so controlled by process and coupons.
mechanical | NDT | Tap test | | Tapping a composite or bonded skin with a coin or small hammer: a dull note shows a disbond or delamination near the surface.
mechanical | NDT | Shearography | | Laser interferometry that shows surface strain under a small load or vacuum; finds disbonds and delaminations in composites.
mechanical | Reliability | MTBF | Mean time between failures | Mean operating time between failures of a repaired system; with a constant failure rate it is 1/λ.
mechanical | Reliability | MTTF | Mean time to failure | Mean life of a part that is not repaired; for a Weibull distribution η·Γ(1 + 1/β).
mechanical | Reliability | MTTR | Mean time to repair | Average time to diagnose, repair and return a failed system to service.
mechanical | Reliability | Weibull distribution | | Life distribution with shape β and characteristic life η; β below 1 means early failures, 1 random, above 1 wear-out.
mechanical | Reliability | B10 life | | Age at which 10% of a population has failed; L10 for bearings.
mechanical | Reliability | Bathtub curve | | Failure rate against age: falling (infant mortality), flat (random), rising (wear-out).
mechanical | Reliability | FIT | Failures in time | Failures per 10⁹ device-hours; 1 failure per million hours is 1000 FIT.
mechanical | Reliability | Redundancy | | Extra units so the system works if one fails; active (all running) or standby.
mechanical | Reliability | Availability | | Share of time a system can operate: MTBF ÷ (MTBF + MTTR).
mechanical | Reliability | Success run test | | Reliability demonstration in which a number of units must all pass a test time with no failures.
mechanical | Reliability | Median rank | | Estimate of the fraction failed at the i-th of n failures, (i − 0.3)/(n + 0.4), used to plot life data.
composite | Resin infusion & RTM | Vacuum infusion | VARTM, resin infusion | Dry fabric under a vacuum bag; atmospheric pressure compacts it and pushes resin in from an inlet to a vent.
composite | Resin infusion & RTM | RTM | Resin transfer moulding | Resin injected under pressure into dry fabric held in a closed, rigid two-part mould. Light RTM uses a semi-rigid upper half and vacuum clamping.
composite | Resin infusion & RTM | Permeability | K | How easily resin flows through a fabric, in m². Darcy: flow speed = K·pressure gradient ÷ viscosity. Falls steeply as the fabric is compacted.
composite | Resin infusion & RTM | Darcy's law | | Flow through a porous medium is proportional to the pressure gradient and permeability and inversely to viscosity; gives fill time ∝ L².
composite | Resin infusion & RTM | Flow medium | Distribution mesh | A coarse mesh on top of the peel ply that lets resin race across the surface and then soak down through the thickness.
composite | Resin infusion & RTM | Race-tracking | | Resin running fast along a gap at an edge or corner where the fabric does not fill the mould, trapping dry spots.
composite | Resin infusion & RTM | Dry spot | | An area the flow fronts closed around before it wetted out, leaving dry fibre. Prevent with vent placement and controlled flow.
composite | Resin infusion & RTM | Compaction curve | | Fibre volume fraction against compaction pressure for a fabric; sets laminate thickness under the bag.
mechanical | Linear motion & servos | Ballscrew | | Screw and nut running on recirculating balls: efficient (about 90%), precise, and back-drives under load, so a vertical axis needs a brake.
mechanical | Linear motion & servos | Leadscrew | | Sliding screw and nut: cheap and quiet but less efficient (30–60%); with a fine lead it self-locks and holds a load without power.
mechanical | Linear motion & servos | Critical speed | Whirl speed | The screw speed at which it whirls like a skipping rope; depends on diameter, unsupported length and end fixing. Run below 80% of it.
mechanical | Linear motion & servos | dn value | | Ballscrew diameter (mm) × speed (rpm); the nut's recirculation limits it, typically 50 000–150 000.
mechanical | Linear motion & servos | Inertia ratio | Load-to-motor inertia ratio | Reflected load inertia divided by the motor rotor inertia. Under about 10 : 1 for a stiff, well-tuned servo axis.
mechanical | Linear motion & servos | RMS torque | | Root-mean-square motor torque over the move cycle; must be within the motor's continuous rating, while the peak sits within its peak rating.
mechanical | Linear motion & servos | Trapezoidal profile | | Move with constant acceleration, constant speed and constant deceleration, often in thirds of the move time.
mechanical | Linear motion & servos | Profile rail | Linear guide | Hardened rail with recirculating ball or roller carriages. Life L = (C ÷ P)³ × 50 km for balls, (C ÷ P)^(10/3) × 100 km for rollers.
mechanical | Moulding & casting | Clamp force | | Force holding an injection mould shut: cavity pressure × projected area of cavities and runners, usually quoted in tonnes.
mechanical | Moulding & casting | Flow length ratio | | Longest flow path from the gate divided by the wall thickness; above 150–250 : 1 the melt may not fill.
mechanical | Moulding & casting | Shot size | | Volume or mass of melt injected per cycle; keep within 20–80% of the barrel capacity.
mechanical | Moulding & casting | Mould shrinkage | | Reduction in size as the part cools after moulding; the mould is cut oversize by this amount. High and directional for semi-crystalline plastics.
mechanical | Moulding & casting | Sink mark | | Dent on the surface over a thick section where the core shrank after the skin froze. Avoid thick sections; core them out.
mechanical | Moulding & casting | Draft | | Taper on faces parallel to the mould opening so the part releases; 1° per side is a common minimum.
mechanical | Moulding & casting | Chvorinov's rule | | Solidification time of a casting ∝ (volume ÷ cooling area)², the modulus squared.
mechanical | Moulding & casting | Riser | Feeder | Reservoir of liquid metal that feeds the casting as it shrinks; it must freeze after the section it feeds.
mechanical | Moulding & casting | Pattern allowance | | Amount the pattern is made oversize to allow for the metal's contraction from freezing to room temperature.
mechanical | Acoustics & noise | dB(A) | A-weighted decibel | Sound pressure level weighted to the ear's sensitivity, used for hearing risk and most noise limits.
mechanical | Acoustics & noise | Sound power level | Lw | Acoustic power radiated by a source, independent of distance or room.
mechanical | Acoustics & noise | LEX,8h | Daily personal noise exposure | Steady level over 8 hours with the same energy as the real day. UK action values 80 and 85 dB(A), limit 87 dB(A) at the ear.
mechanical | Acoustics & noise | SNR | Single number rating | Attenuation rating of hearing protection; take about 4 dB off for real-world use.
mechanical | Acoustics & noise | Mass law | | Sound transmission loss of a single panel rises 6 dB per doubling of its mass per area or of frequency.
mechanical | Acoustics & noise | Insertion loss | | How much a barrier, enclosure or silencer reduces the level at the listener compared with not having it.
mechanical | Acoustics & noise | Room constant | | Sα ÷ (1 − α): total absorption of a room, setting the reverberant level that does not fall with distance.
heat | Fans, pumps & ducts | System curve | | Pressure or head needed to move each flow through ducts or pipes: static lift plus friction rising with flow squared.
heat | Fans, pumps & ducts | Operating point | Duty point | Where a fan or pump curve crosses the system curve; the flow it actually delivers.
heat | Fans, pumps & ducts | BEP | Best efficiency point | Flow at which a pump or fan is most efficient; aim to run within about 80–110% of it.
heat | Fans, pumps & ducts | Affinity laws | Fan laws | For one machine: flow ∝ speed, pressure ∝ speed², power ∝ speed³.
heat | Fans, pumps & ducts | NPSH | Net positive suction head | Margin of inlet pressure above vapour pressure. Available must exceed required or the pump cavitates.
heat | Fans, pumps & ducts | Cavitation | | Vapour bubbles forming at low pressure in a pump and collapsing violently: noise, lost head, pitting.
heat | Fans, pumps & ducts | Velocity pressure | VP | ρv²/2, the pressure equivalent of the air speed; fitting losses are counted in multiples of it.
heat | Fans, pumps & ducts | LEV | Local exhaust ventilation | Extraction that captures a contaminant at its source with a hood, duct, filter and fan.
heat | Fans, pumps & ducts | Capture velocity | | Air speed at the source needed to draw the contaminant into the hood against its own motion and draughts.
heat | Fans, pumps & ducts | Transport velocity | | Duct air speed that keeps dust airborne: about 10 m/s for vapour and smoke, 15–20 m/s for most dusts.
heat | Process engineering | Mass balance | | Input = output + accumulation, written for the total mass and for each component.
heat | Process engineering | Energy balance | | Energy in = energy out + accumulation, counting sensible heat, latent heat, reaction heat, work and losses.
heat | Process engineering | Lever rule | Blending rule | Fraction of stock A in a blend = (target − B) ÷ (A − B), for properties that mix by mass.
heat | Process engineering | Latent heat | Enthalpy of vaporisation | Energy to evaporate a liquid without changing its temperature; 2257 kJ/kg for water at 100 °C.
heat | Process engineering | Exotherm | | Heat given off by a reaction such as a resin cure; in a large mass it raises the temperature and speeds the reaction further.
heat | Process engineering | Adiabatic temperature rise | | Heat of reaction ÷ specific heat: the rise if none of the heat escaped. About 200–280 K for epoxies.
heat | Process engineering | Thermal runaway | Semenov criterion | Heat generation rising faster with temperature than heat removal, so no stable temperature exists.
heat | Process engineering | Arrhenius equation | | Rate constant k = A·e^(−Ea/RT); a typical cure rate roughly doubles every 10 °C.
heat | Process engineering | WEL | Workplace exposure limit | UK limit (EH40) on the airborne concentration of a substance averaged over 8 hours or 15 minutes.
heat | Process engineering | LEL | Lower explosive limit | Lowest vapour concentration in air that can ignite; keep below 25% of it.
heat | Process engineering | Dilution ventilation | General ventilation | Fresh air that lowers the room concentration of a contaminant; for low-toxicity vapour from small, spread-out sources.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
rows = [[x.strip() for x in ln.split('|')] for ln in SRC.strip().splitlines()]
cats = {(r[0], r[1]) for r in rows}
d['terms'] = [t for t in d['terms'] if (t.get('sec'), t.get('cat')) not in cats]
for sec, cat, t, full, defn in rows: d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': sec, 'cat': cat})
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'terms;', len(d['terms']), 'total')
