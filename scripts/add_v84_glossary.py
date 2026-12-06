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
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
rows = [[x.strip() for x in ln.split('|')] for ln in SRC.strip().splitlines()]
cats = {(r[0], r[1]) for r in rows}
d['terms'] = [t for t in d['terms'] if (t.get('sec'), t.get('cat')) not in cats]
for sec, cat, t, full, defn in rows: d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': sec, 'cat': cat})
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'terms;', len(d['terms']), 'total')
