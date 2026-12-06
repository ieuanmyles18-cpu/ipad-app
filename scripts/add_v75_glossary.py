#!/usr/bin/env python3
"""Adds laminate failure, linkages & cams, tolerance stack-up, fluid power, vibration and pressure vessel terms to data/glossary.json.
Safe to run again: replaces earlier terms of these categories and skips a term already defined elsewhere.
Each line: term | stands for | definition"""
import json, os
SETS = {
('composite', 'Laminate failure'): '''Failure criterion | | Rule that says whether a ply fails under a combined stress state, from its strengths along and across the fibres and in shear.
Maximum stress criterion | | Ply fails when any one stress (along fibre, across fibre, in-plane shear) reaches its own strength; no interaction between them.
Maximum strain criterion | | As maximum stress but compares strains with the failure strains; differs from max stress through Poisson effects.
Tsai-Hill criterion | | Quadratic interaction criterion from Hill's yield theory; one smooth envelope, uses tension or compression strengths by sign.
Tsai-Wu criterion | | Quadratic criterion with linear terms, so tension and compression strengths differ in one smooth envelope; the usual default.
Hashin criterion | | Criterion with separate equations for fibre and matrix failure in tension and compression, so it names the failure mode.
Reserve factor | RF | Load multiplier that would just cause failure: RF 2 means the load could double. Utilisation is 1/RF.
First-ply failure | FPF | Load at which the first ply fails by any mode; usually matrix cracking in plies across the load.
First fibre failure | FFF | Load at which fibres first break in any ply; close to the laminate's real ultimate strength.
Last-ply failure | LPF | Load at which every ply has failed; an upper bound, often unconservative.
Progressive failure | Ply discount | Analysis that removes the stiffness of failed plies step by step and reloads the laminate to find later failures.
Failure envelope | | Boundary of safe combined loads, for example Nx against Ny, inside which no ply fails.
Matrix cracking | Transverse cracking | Cracks running along the fibres through the resin of a ply loaded across its fibres; reduces stiffness and lets in moisture.
Fibre kinking | Microbuckling | Compression failure of fibres buckling together in a band; why compressive strength is lower than tensile for carbon.
Knock-down factor | | Factor reducing allowables for hot/wet conditions, holes, impact damage and scatter.
In-plane shear strength | S12 | Shear strength of a ply in its own plane, usually from a ±45° tension test.
Extension-bending coupling | B matrix | Unsymmetric laminates bend or twist when pulled; zero for a symmetric layup.''',
('mechanical', 'Linkages & cams'): '''Four-bar linkage | | Four links joined in a loop by pin joints, one fixed; the simplest closed linkage.
Grashof condition | | s + l ≤ p + q: the shortest link can turn fully relative to the others.
Crank-rocker | | Four-bar where the input crank turns fully and the output rocks back and forth.
Double crank | Drag link | Four-bar with the shortest link fixed: both side links turn fully.
Double rocker | | Four-bar where neither side link can turn fully.
Toggle position | Dead centre | Position where two links line up; the mechanism gives large force but the output speed is zero.
Transmission angle | μ | Angle between coupler and output link; keep within 40–140°.
Time ratio | Q | Time of the working stroke divided by the time of the return; above 1 means a quick return.
Coupler curve | | Path traced by a point on the coupler link.
Slider-crank | | Crank, connecting rod and slider: turns rotation into straight-line motion, as in engines and pumps.
Cam | | Shaped disc or drum that moves a follower in a set motion as it turns.
Follower | | Part pressed onto the cam that carries out the motion: knife, flat-faced or roller.
Rise, dwell, return | | The parts of a cam's motion: going up, staying still and coming back down.
Cycloidal motion | | Cam law with zero acceleration at the ends of the rise, so no jump in force; smooth at speed.
3-4-5 polynomial | | Cam law from a fifth-order polynomial with zero velocity and acceleration at both ends.
Simple harmonic motion | SHM | Cam law following a cosine: smooth velocity but steps in acceleration at the ends.
Jerk | | Rate of change of acceleration; steps in acceleration cause shocks and vibration.
Pitch curve | | Path of the roller centre around the cam; the cam surface lies one roller radius inside it.
Undercutting (cam) | | When the roller is larger than the pitch curve's convex radius the cam profile folds over itself and the motion is lost.
Follower jump | | Follower leaving the cam because the return spring cannot provide the needed deceleration force.''',
('mechanical', 'Tolerance stack-up'): '''Tolerance stack-up | | Adding the tolerances of a chain of dimensions to find how much a gap or position can vary.
Stack-up loop | Dimension chain | The path of dimensions from one face of a gap, through the parts, to the other face.
Worst case | Arithmetic stack | Tolerances added directly: every part at its limit together; always safe, often too tight.
Root sum square | RSS | Statistical stack: total = √(Σt²), assuming independent, centred, normal parts.
Monte Carlo simulation | | Random sampling of each dimension to build up the distribution of the gap.
Mean shift | | Process running off-centre; makes the RSS estimate optimistic unless included.
Process capability | Cp, Cpk | Width of the tolerance compared with ±3σ of the process; Cpk also accounts for being off centre.
Parts per million | ppm | Expected rate of assemblies outside the limits.
Floating fastener | | Bolt passing through clearance holes in both parts: positional tolerance T = H − F.
Fixed fastener | | Bolt or stud fixed in one part (tapped hole or press fit): T = (H − F)/2 per part.
Bonus tolerance | | Extra positional tolerance gained when a feature is made away from maximum material, with the Ⓜ modifier.
Contributor | | One dimension in the stack; its share of the variance shows where tightening pays off.''',
('mechanical', 'Hydraulics & pneumatics'): '''Annulus area | | Piston area minus rod area: the area the oil pushes on when retracting.
Area ratio | φ | Full-bore area over annulus area; also the speed ratio between retract and extend.
Pressure intensification | | Pressure on the rod side reaching cap pressure × φ when its outlet is blocked.
Regenerative circuit | | Rod-side oil sent back into the cap side to extend faster with less force.
Volumetric efficiency | ηv | Actual pump flow divided by displacement × speed; falls with wear and pressure.
Displacement | Vg | Volume a pump or motor moves per revolution, cm³/rev.
Viscosity grade | ISO VG | Oil viscosity in cSt at 40 °C: VG 32, 46 and 68 are common hydraulic grades.
Viscosity index | VI | How little an oil's viscosity changes with temperature; higher is better.
Cavitation | | Vapour bubbles forming at low pressure, usually at the pump inlet, then collapsing violently: noise and erosion.
Accumulator | | Pressure store with a gas charge, for energy storage, shock damping or emergency flow.
Pre-charge pressure | p0 | Gas pressure in an empty accumulator; usually about 0.9 × the lowest working pressure.
Pressure-compensated pump | | Variable pump that reduces its flow as pressure reaches the set point, saving heat.
Load-sensing | LS | System where the pump gives just the pressure the highest load needs plus a margin.
Counterbalance valve | | Holds a load and stops it running away when lowering.
Pilot-operated check valve | | Check valve that a pilot pressure can open, to hold a cylinder without leakage.
Case drain | | Leakage line from a pump or motor housing back to tank; its flow shows internal wear.
Free air | Normal air | Volume of compressed air expressed at atmospheric conditions, Nl or Nm³.
FRL unit | | Filter, regulator and lubricator set feeding a pneumatic machine.
Air consumption | | Free air a pneumatic cylinder uses per minute: volume per stroke × compression ratio × cycles.''',
('mechanical', 'Vibration & resonance'): '''Natural frequency | fn | Frequency at which a system vibrates on its own after a knock: fn = (1/2π)√(k/m).
Resonance | | Large vibration when the forcing frequency is near a natural frequency.
Damping ratio | ζ | Damping as a fraction of critical damping; steel structures 0.01–0.02, rubber mounts 0.05–0.1.
Critical damping | | Damping that returns the system to rest fastest without overshoot.
Frequency ratio | r | Forcing frequency over natural frequency.
Dynamic magnification | | Ratio of dynamic to static deflection; peaks at about 1/(2ζ) at resonance.
Transmissibility | T | Force (or motion) passed through mounts divided by force applied; below 1 only when r > √2.
Isolation efficiency | | 1 − T as a percentage: how much of the force the mounts stop.
Static deflection | δst | How far mounts squash under the weight; fn ≈ 15.8/√δst(mm) Hz.
Mode shape | | Pattern of motion at one natural frequency.
Rayleigh method | | Energy estimate of the lowest natural frequency, used to add point masses to a beam.
Unbalance | | Mass off the rotation axis, giving a force once per revolution: F = m·e·ω².
Balance quality grade | G | ISO 21940 grade: G = e·ω in mm/s; G 6.3 for general machinery, G 2.5 for fast rotors.
Critical speed | | Shaft speed equal to a natural frequency of the rotor; run well away from it.
Vibration severity | ISO 10816 | Zones A–D for RMS vibration velocity of machines; D can cause damage.
Tuned mass damper | | Small mass on a spring tuned to the troublesome frequency, absorbing the vibration.''',
('mechanical', 'Pressure vessels & pipes'): '''Design pressure | | The pressure used to size the vessel: at least the highest working pressure plus a margin to the relief setting.
Maximum allowable working pressure | MAWP | Highest pressure the vessel as built may run at, from its actual thickness less allowances.
Joint efficiency | z, E | Factor for weld seam strength from the extent of inspection: 1.0 full radiography, 0.85 spot, 0.7 visual.
Corrosion allowance | c | Extra wall added to allow for metal loss over the design life.
Lamé equations | | Exact stresses in a thick-walled cylinder; needed when the wall is more than about a tenth of the radius.
Hydrostatic test | Hydrotest | Pressure test with water at 1.25–1.43 × design pressure, before service.
Pressure Equipment Directive | PED | EU rules for pressure equipment; category I–IV by pressure × volume and fluid group.
Pressure-volume product | PS·V | Pressure times volume in bar·L; with the fluid group, sets the PED category.
Ellipsoidal head | 2:1 head | Head a quarter of the diameter deep; needs about the shell thickness.
Torispherical head | Klöpper | Dished head with crown radius ≈ diameter and a small knuckle radius; shallow and cheap.
Hemispherical head | | Half-sphere head: half the hoop stress of the shell, so the thinnest.
Nominal pipe size | NPS, DN | Pipe size designation; the outside diameter is fixed for each size.
Pipe schedule | Sch | Wall thickness series for each NPS: Sch 10, 40, 80, 160.
Mill tolerance | | Allowed under-thickness of pipe wall, usually 12.5%.
Water hammer | Surge | Pressure spike when flow stops suddenly: Δp = ρ·a·Δv (Joukowsky).
Wave speed | a | Speed of a pressure wave in a pipe; about 1000–1400 m/s for water in steel pipe.
External pressure collapse | | Buckling of a thin shell under outside pressure or vacuum; needs stiffening rings or thicker walls.
Burst pressure | | Pressure at which a vessel ruptures: roughly 2·e·Rm/D for a thin cylinder.''',
}
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
d['terms'] = [t for t in d['terms'] if (t.get('sec'), t.get('cat')) not in SETS]
have = {t['t'].lower() for t in d['terms']}
n = skip = 0
for (sec, cat), src in SETS.items():
    for ln in src.strip().splitlines():
        t, full, defn = [x.strip() for x in ln.split('|')]
        if t.lower() in have: skip += 1; print('skip', t); continue
        have.add(t.lower())
        d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': sec, 'cat': cat}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'terms added,', skip, 'skipped;', len(d['terms']), 'total')
