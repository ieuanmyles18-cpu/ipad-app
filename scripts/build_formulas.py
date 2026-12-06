#!/usr/bin/env python3
"""Builds data/formulas.json, the formula book. Each line: section | topic | name | formula | variables | note."""
import json, os
SRC = r'''
mechanical | Stress & strain | Direct stress | σ = F / A | F force (N), A area (mm²) → σ (MPa) |
mechanical | Stress & strain | Strain | ε = ΔL / L | ΔL change in length, L original length |
mechanical | Stress & strain | Young's modulus | E = σ / ε | elastic range only |
mechanical | Stress & strain | Shear stress | τ = F / A | A area in shear |
mechanical | Stress & strain | Shear modulus | G = E / (2(1 + ν)) | ν Poisson's ratio | isotropic materials
mechanical | Stress & strain | Poisson contraction | ε_lat = −ν·ε | |
mechanical | Stress & strain | Von Mises (plane stress) | σv = √(σx² − σxσy + σy² + 3τxy²) | | compare with yield strength
mechanical | Stress & strain | Factor of safety | FOS = strength / stress | |
mechanical | Stress & strain | Margin of safety | MS = allowable / (applied × FOS) − 1 | | MS ≥ 0 passes
mechanical | Bending | Bending stress | σ = M·y / I = M / Z | M moment (N·mm), y distance from neutral axis, I second moment (mm⁴), Z section modulus (mm³) |
mechanical | Bending | Rectangle I | I = b·h³ / 12 | b width, h depth (bending about the width) |
mechanical | Bending | Solid round I | I = π·d⁴ / 64 | d diameter |
mechanical | Bending | Tube I | I = π(D⁴ − d⁴) / 64 | D outside, d inside |
mechanical | Bending | Hollow rectangle I | I = (B·H³ − b·h³) / 12 | outer B × H, inner b × h |
mechanical | Bending | Section modulus | Z = I / y_max | y_max distance to outer fibre |
mechanical | Bending | Parallel axis theorem | I = I_c + A·d² | I_c about own centroid, d distance between axes |
mechanical | Beams | Cantilever, end load | δ = P·L³ / (3EI),  M = P·L | at the free end / root |
mechanical | Beams | Cantilever, UDL | δ = w·L⁴ / (8EI),  M = w·L² / 2 | w load per length |
mechanical | Beams | Simply supported, central load | δ = P·L³ / (48EI),  M = P·L / 4 | at mid-span |
mechanical | Beams | Simply supported, UDL | δ = 5w·L⁴ / (384EI),  M = w·L² / 8 | at mid-span |
mechanical | Beams | Fixed both ends, central load | δ = P·L³ / (192EI),  M = P·L / 8 | at ends and centre |
mechanical | Beams | Fixed both ends, UDL | δ = w·L⁴ / (384EI),  M = w·L² / 12 | max moment at ends |
mechanical | Torsion | Shear stress in a shaft | τ = T·r / J | T torque, r radius, J polar moment |
mechanical | Torsion | Polar moment, solid | J = π·d⁴ / 32 | |
mechanical | Torsion | Polar moment, tube | J = π(D⁴ − d⁴) / 32 | |
mechanical | Torsion | Angle of twist | θ = T·L / (G·J) | θ in radians |
mechanical | Torsion | Shaft diameter for torque | d = ∛(16T / (π·τ_allow)) | |
mechanical | Buckling | Euler critical load | P_cr = π²·E·I / (K·L)² | K = 1 pinned–pinned, 0.5 fixed–fixed, 0.7 fixed–pinned, 2 fixed–free |
mechanical | Buckling | Slenderness ratio | λ = K·L / r,  r = √(I / A) | | Euler applies for slender struts only
mechanical | Pressure vessels | Thin cylinder hoop stress | σh = p·r / t | p pressure, r mean radius, t wall | valid for r/t > 10
mechanical | Pressure vessels | Thin cylinder axial stress | σa = p·r / (2t) | |
mechanical | Pressure vessels | Thin sphere | σ = p·r / (2t) | |
mechanical | Pressure vessels | Thick cylinder (Lamé), bore | σh = p(ro² + ri²) / (ro² − ri²) | internal pressure only |
mechanical | Fasteners | Tensile stress area | As = (π/4)(d − 0.9382·p)² | d nominal diameter, p pitch |
mechanical | Fasteners | Torque–preload | T = K·F·d | K ≈ 0.2 dry, 0.15 lubricated |
mechanical | Fasteners | Preload target | F ≈ 0.75 × proof load | | for reusable joints
mechanical | Fasteners | Thread engagement (rule) | Le ≈ 1 × d steel, 1.5 × d cast iron, 2 × d aluminium | | tapped holes
mechanical | Springs | Helical spring rate | k = G·d⁴ / (8·D³·n) | d wire, D mean coil diameter, n active coils |
mechanical | Springs | Spring shear stress | τ = K_w · 8F·D / (π·d³) | K_w Wahl factor = (4C−1)/(4C−4) + 0.615/C, C = D/d |
mechanical | Thermal | Thermal expansion | ΔL = α·L·ΔT | α CTE (1/K) |
mechanical | Thermal | Restrained thermal stress | σ = E·α·ΔT | fully restrained |
mechanical | Thermal | Heat to raise temperature | Q = m·c·ΔT | c specific heat (J/kg·K) |
mechanical | Thermal | Conduction | Q̇ = k·A·ΔT / t | k conductivity, t thickness |
mechanical | Thermal | Convection | Q̇ = h·A·ΔT | h ≈ 5–25 W/m²K still air, 10–100 forced air |
mechanical | Thermal | Radiation | Q̇ = ε·σ·A(T⁴ − T∞⁴) | σ = 5.67×10⁻⁸ W/m²K⁴, T in kelvin |
mechanical | Dynamics | Newton's second law | F = m·a | |
mechanical | Dynamics | Kinetic energy | KE = ½·m·v² | |
mechanical | Dynamics | Potential energy | PE = m·g·h | g = 9.81 m/s² |
mechanical | Dynamics | Rotational power | P = T·ω,  ω = 2π·n / 60 | P (W), T (N·m), n (rpm) |
mechanical | Dynamics | Torque from power | T (N·m) = 9550 · P (kW) / n (rpm) | |
mechanical | Dynamics | Centripetal force | F = m·v² / r = m·ω²·r | |
mechanical | Dynamics | Moment of inertia, disc | J = ½·m·r² | |
mechanical | Dynamics | Friction | F = μ·N | |
mechanical | Gears & drives | Gear ratio | i = z2 / z1 = n1 / n2 | z teeth, n speed |
mechanical | Gears & drives | Pitch diameter | d = m·z | m module (mm) |
mechanical | Gears & drives | Centre distance | a = m(z1 + z2) / 2 | |
mechanical | Gears & drives | Belt length (open) | L ≈ 2C + π(D + d)/2 + (D − d)² / (4C) | C centre distance |
mechanical | Gears & drives | Pulley ratio | n1·d1 = n2·d2 | |
mechanical | Fluids | Hydrostatic pressure | p = ρ·g·h | |
mechanical | Fluids | Continuity | Q = A·v | |
mechanical | Fluids | Bernoulli | p + ½ρv² + ρgh = constant | along a streamline, no losses |
mechanical | Fluids | Reynolds number | Re = ρ·v·D / μ | laminar < 2300 < turbulent (pipes) |
mechanical | Fluids | Darcy–Weisbach | Δp = f·(L/D)·½ρv² | f = 64/Re laminar |
mechanical | Fluids | Cylinder force | F = p·A | 1 bar = 0.1 N/mm² |
mechanical | Machining | Spindle speed | n = 1000·Vc / (π·D) | Vc m/min, D mm |
mechanical | Machining | Feed rate (milling) | vf = fz · z · n | |
mechanical | Machining | Material removal rate | Q = ap · ae · vf / 1000 | cm³/min |
mechanical | Machining | Turning finish | Ra ≈ f² / (32·r) | f feed/rev, r nose radius |
composite | Micromechanics | Rule of mixtures (fibre direction) | E1 = Ef·Vf + Em(1 − Vf) | |
composite | Micromechanics | Transverse modulus (inverse ROM) | 1/E2 = Vf/Ef + (1 − Vf)/Em | | underestimates; Halpin–Tsai is better
composite | Micromechanics | Density | ρc = ρf·Vf + ρm(1 − Vf) | |
composite | Micromechanics | Vf from resin content | Vf = (1 − Wr)/ρf ÷ [(1 − Wr)/ρf + Wr/ρm] | Wr resin weight fraction |
composite | Micromechanics | Cured ply thickness | CPT = FAW / (ρf · Vf · 1000) | FAW g/m², ρf g/cm³ → mm |
composite | Micromechanics | Laminate thickness | t = n · CPT | |
composite | Micromechanics | Areal mass | m = FAW / (1 − Wr) | g/m², prepreg |
composite | Laminates | Ply off-axis modulus | 1/Ex = cos⁴θ/E1 + (1/G12 − 2ν12/E1)sin²θcos²θ + sin⁴θ/E2 | |
composite | Laminates | Laminate stiffness | A = Σ Q̄k·tk,  B = ½Σ Q̄k(zk² − zk−1²),  D = ⅓Σ Q̄k(zk³ − zk−1³) | classical laminate theory |
composite | Laminates | Hot matrix knock-down | F = √((Tg − T)/(Tg − T0)) | Chamis, empirical |
composite | Laminates | Spring-in (estimate) | Δθ = θ·(α_T − α_L)·ΔT / (1 + α_T·ΔT) | through-thickness vs in-plane CTE |
composite | Bonding | Average lap shear | τ = F / (b · L) | b width, L overlap |
composite | Bonding | Volkersen parameter | λ² = (G_a / t_a) · (1/(E1·t1) + 1/(E2·t2)) | peak / average shear rises with λL |
composite | Process | Arrhenius rate | k = A·e^(−Ea / RT) | rule of thumb: rate doubles per 10 °C |
composite | Process | Vacuum pressure | p = p_atm − p_bag | full vacuum ≈ 1 bar consolidation |
electrical | Circuits | Ohm's law | V = I·R | |
electrical | Circuits | Power | P = V·I = I²R = V²/R | |
electrical | Circuits | Series resistance | R = R1 + R2 + … | |
electrical | Circuits | Parallel resistance | 1/R = 1/R1 + 1/R2 + … | two: R1R2/(R1+R2) |
electrical | Circuits | Voltage divider | Vout = Vin · R2 / (R1 + R2) | unloaded |
electrical | Circuits | Resistance of a wire | R = ρ·L / A | ρ Ω·mm²/m: Cu 0.0172, Al 0.0282 |
electrical | Circuits | Resistance with temperature | R = R20(1 + α(T − 20)) | Cu α = 0.00393 /K |
electrical | AC | Reactance | XL = 2πfL,  XC = 1 / (2πfC) | |
electrical | AC | Impedance (series RLC) | Z = √(R² + (XL − XC)²) | |
electrical | AC | Resonance | f0 = 1 / (2π√(LC)) | |
electrical | AC | RMS of a sine | Vrms = Vpk / √2 | |
electrical | AC | Single-phase power | P = V·I·cos φ | |
electrical | AC | Three-phase power | P = √3 · VL · IL · cos φ | VL line voltage |
electrical | AC | Star voltages | Vph = VL / √3,  Iph = IL | |
electrical | AC | Delta currents | Iph = IL / √3,  Vph = VL | |
electrical | AC | Apparent power | S = √(P² + Q²) | kVA |
electrical | AC | PF correction capacitor | Q = P(tan φ1 − tan φ2),  C = Q / (2πf·V²) | single-phase; per phase for three-phase |
electrical | Transients | RC time constant | τ = R·C | 63% in 1τ, 99% in 5τ |
electrical | Transients | RL time constant | τ = L / R | |
electrical | Transients | Capacitor energy | E = ½·C·V² | |
electrical | Transients | Inductor energy | E = ½·L·I² | |
electrical | Installation | Voltage drop | Vd = (mV/A/m) · I · L / 1000 | from cable tables |
electrical | Installation | Earth fault current | If = U0 / Zs | |
electrical | Installation | Adiabatic CPC check | S = √(I²t) / k | k = 115 PVC copper |
electrical | Motors | Motor full-load current | I = P / (√3 · V · cos φ · η) | |
electrical | Motors | Synchronous speed | ns = 120·f / p | p poles |
electrical | Motors | Slip | s = (ns − n) / ns | |
electrical | Electronics | LED series resistor | R = (Vs − Vf) / If | |
electrical | Electronics | Rectifier ripple | ΔV ≈ I / (2·f·C) | full-wave |
electrical | Electronics | Battery runtime | t = C·DoD·V·η / P | |
electrical | Electronics | Decibels | dB = 20·log10(V2/V1) = 10·log10(P2/P1) | |
aero | Atmosphere | ISA temperature (troposphere) | T = 288.15 − 0.0065·h | h in m, T in K | to 11 km
aero | Atmosphere | ISA pressure (troposphere) | p = 101325·(T / 288.15)^5.2559 | | to 11 km
aero | Atmosphere | Ideal gas density | ρ = p / (R·T) | R = 287.05 J/(kg·K) |
aero | Atmosphere | Speed of sound | a = √(γ·R·T) | γ = 1.4 for air | 340.3 m/s at 15 °C
aero | Atmosphere | Sutherland viscosity | μ = 1.458×10⁻⁶·T^1.5 / (T + 110.4) | T in K → Pa·s |
aero | Airspeed | Dynamic pressure | q = ½·ρ·V² | |
aero | Airspeed | Mach number | M = V / a | |
aero | Airspeed | TAS from EAS | V_TAS = V_EAS / √σ | σ = ρ / ρ0 |
aero | Airspeed | Pitot (incompressible) | V = √(2·Δp / ρ) | Δp total − static | below about Mach 0.3
aero | Airspeed | Impact pressure (subsonic) | qc = p·[(1 + 0.2·M²)^3.5 − 1] | |
aero | Airspeed | Reynolds number | Re = ρ·V·L / μ = V·L / ν | L chord or length |
aero | Lift & drag | Lift | L = q·S·CL | S wing area |
aero | Lift & drag | Drag | D = q·S·CD | |
aero | Lift & drag | Drag polar | CD = CD0 + CL² / (π·e·AR) | e Oswald factor |
aero | Lift & drag | Induced drag coefficient | CDi = CL² / (π·e·AR) | |
aero | Lift & drag | Best lift-to-drag | (L/D)max = ½·√(π·e·AR / CD0) | | where CD0 = CDi
aero | Lift & drag | Minimum-drag speed | V_md = √(2W / (ρ·S)) · (k / CD0)^¼ | k = 1/(π·e·AR) |
aero | Lift & drag | Thin aerofoil lift slope | a0 = 2π per rad ≈ 0.11 per ° | |
aero | Lift & drag | Finite wing lift slope | a = a0 / (1 + a0 / (π·e·AR)) | a0 per rad | straight wing, low speed
aero | Lift & drag | Laminar skin friction | Cf = 1.328 / √Re | flat plate |
aero | Lift & drag | Turbulent skin friction | Cf = 0.455 / (log10 Re)^2.58 | flat plate |
aero | Wing geometry | Aspect ratio | AR = b² / S | b span |
aero | Wing geometry | Taper ratio | λ = c_tip / c_root | |
aero | Wing geometry | Mean aerodynamic chord | MAC = ⅔·c_root·(1 + λ + λ²) / (1 + λ) | | straight-tapered wing
aero | Wing geometry | Spanwise MAC position | y = (b/6)·(1 + 2λ) / (1 + λ) | from centreline |
aero | Wing geometry | Wing loading | W/S | N/m² or kg/m² |
aero | Propulsion | Propeller thrust | T = CT·ρ·n²·D⁴ | n rev/s, D m |
aero | Propulsion | Propeller power | P = CP·ρ·n³·D⁵ | |
aero | Propulsion | Advance ratio | J = V / (n·D) | |
aero | Propulsion | Propeller efficiency | η = J·CT / CP = T·V / P | |
aero | Propulsion | Ideal hover power | P = T·√(T / (2·ρ·A)) | A disc area | momentum theory
aero | Propulsion | Figure of merit | FM = P_ideal / P_actual | | 0.55–0.75
aero | Propulsion | Jet thrust | T = ṁ·(Ve − V0) + (pe − p0)·Ae | |
aero | Propulsion | Propulsive efficiency | ηp = 2 / (1 + Ve / V0) | |
aero | Propulsion | Rocket equation | Δv = Isp·g0·ln(m0 / mf) | |
aero | Performance | Stall speed | Vs = √(2W / (ρ·S·CLmax)) | |
aero | Performance | Load factor in a level turn | n = 1 / cos φ | φ bank angle |
aero | Performance | Turn radius | R = V² / (g·tan φ) | |
aero | Performance | Turn rate | ω = g·tan φ / V | rad/s |
aero | Performance | Rate of climb | RoC = (P_avail − P_req) / W | |
aero | Performance | Glide distance | d = h·(L/D) | still air |
aero | Performance | Take-off ground roll | s ≈ 1.44·W² / (g·ρ·S·CLmax·T) | | first estimate
aero | Performance | Breguet range (propeller) | R = (ηp / (g·c))·(L/D)·ln(W0 / W1) | c fuel per power per time |
aero | Performance | Breguet range (jet) | R = (V / (g·ct))·(L/D)·ln(W0 / W1) | ct fuel per thrust per time |
aero | Performance | Electric range | R = E·η·(L/D) / (m·g) | E battery energy (J) |
aero | Performance | Manoeuvring speed | VA = Vs·√n_max | |
aero | Propulsion | Fan swept area | FSA = (π/4)·(D² − d_hub²) | D fan, d_hub hub diameter |
aero | Propulsion | Ducted fan static thrust | T = ρ·Ae·Ve²,  P_jet = ½·ρ·Ae·Ve³ | Ae exit area, Ve efflux speed |
aero | Wing geometry | Effective dihedral (rule of thumb) | Γ_eff ≈ Γ + Λ_LE/10 + (high +1…2°, low −2…3°) | degrees |
aero | Wing geometry | Critical Mach with sweep | M_crit ≈ M_crit,0 / cos Λ¼ | | simple sweep theory
aero | Stealth | Radar range and RCS | R ∝ σ^¼ | σ radar cross-section |
aero | Stealth | RCS in dBsm | σ_dB = 10·log10(σ / 1 m²) | |
systems | Batteries | Pack voltage and capacity | V = S·V_cell,  Ah = P·Ah_cell | S series, P parallel |
systems | Batteries | Pack energy | E = V_nom·Ah | Wh |
systems | Batteries | C-rate | C = I / Ah | | 1C empties the pack in 1 h
systems | Batteries | Pack resistance | R = S·R_cell / P | |
systems | Batteries | Voltage sag and heat | ΔV = I·R,  P_heat = I²·R | |
systems | Batteries | Current for a power load | I = (V − √(V² − 4·R·P)) / (2R) | V open-circuit, R pack | from P = I(V − IR)
systems | Batteries | Runtime | t = Ah·DoD / I | DoD usable fraction |
systems | Engines | Fuel flow from BSFC | ṁ = BSFC·P | kg/h with BSFC in kg/kWh, P in kW |
systems | Engines | Thermal efficiency | η = 3600 / (BSFC·LHV) | BSFC in g/kWh, LHV in MJ/kg |
systems | Engines | Turbine fuel flow | ṁ = TSFC·T | kg/h with TSFC in kg/(N·h) |
systems | Engines | Volume flow | Q = ṁ / ρ_fuel | |
systems | Hybrid | Hydrogen for an energy | m_H₂ = E / (33.33·η) | E kWh, m kg | LHV basis
systems | Hybrid | Hydrogen system mass | m_sys = m_H₂ / wt% | wt% gravimetric capacity |
systems | Hybrid | Water from a fuel cell | m_water = 9·m_H₂ | |
systems | Electrical | Wire voltage drop (DC, two-wire) | ΔV = I·2·L·ρ / A | ρ Cu 0.0172 Ω·mm²/m |
systems | Electrical | Linear regulator loss | P = (Vin − Vout)·I | |
systems | Electrical | Switching converter loss | P = Pout·(1/η − 1) | |
systems | Electrical | Capacitor hold-up time | t = ½·C·(V1² − V2²) / P | |
systems | Mass & balance | Centre of gravity | x_cg = Σ(m·x) / Σm | arms from one datum |
systems | Mass & balance | CG as % MAC | %MAC = (x_cg − x_LEMAC) / MAC·100 | |
systems | Mass & balance | Axle loads | F_front = W·(x_rear − x_cg) / wheelbase | |
systems | Mass & balance | Gross mass first estimate | W0 = (W_payload + W_energy) / (1 − We/W0) | |
systems | Mission | Road load | F = m·g·Crr + ½·ρ·CdA·V² + m·g·sin θ | |
systems | Mission | Fixed-wing cruise power | P = W·V / ((L/D)·η) | |
systems | Mission | Forward-flight induced velocity | vi = vh² / √(V² + vi²) | vh hover induced velocity | Glauert, iterate
systems | Mission | Climb power | ΔP = m·g·RoC / η | |
systems | Mission | Fuel economy | mpg(US) = 235.2 / (L/100 km) | UK: 282.5 / (L/100 km) |
energy | Wind | Wind power in the swept area | P = ½·ρ·A·v³ | ρ air density (kg/m³), A swept area (m²), v wind speed (m/s) | energy goes with v cubed
energy | Wind | Turbine power | P = ½·ρ·A·Cp·v³ | Cp power coefficient | Betz limit Cp ≤ 16/27 = 0.593
energy | Wind | Swept area | A = π·D²/4 | D rotor diameter |
energy | Wind | Wind shear (log law) | v₂ = v₁·ln(h₂/z₀) / ln(h₁/z₀) | z₀ roughness length (m) | neutral conditions, flat ground
energy | Wind | Wind shear (power law) | v₂ = v₁·(h₂/h₁)^α | α ≈ 0.14 open land, 0.25 woodland |
energy | Wind | Tip speed ratio | λ = ω·R / v | ω rad/s, R rotor radius | 6–8 for three blades
energy | Wind | Weibull scale from the mean | c = v̄ / Γ(1 + 1/k) | k shape, about 2 inland |
energy | Wind | Mean wind power density | P/A = ½·ρ·c³·Γ(1 + 3/k) | W/m² |
energy | Wind | Capacity factor | CF = E / (P_rated·8760) | E kWh per year |
energy | Hydro | Hydro power | P = ρ·g·Q·H·η | Q flow (m³/s), H net head (m), η water-to-wire | ≈ 7·Q·H kW for small schemes (η ≈ 0.7)
energy | Hydro | Net head | H_net = H_gross − h_f − h_m | h_f pipe friction, h_m fittings |
energy | Hydro | Pipe friction (Darcy–Weisbach) | h_f = f·(L/D)·v²/(2g) | f friction factor |
energy | Hydro | Swamee–Jain friction factor | f = 0.25 / [log₁₀(ε/(3.7D) + 5.74/Re^0.9)]² | turbulent flow |
energy | Hydro | Fitting losses | h_m = K·v²/(2g) | K sum of loss coefficients |
energy | Hydro | Water hammer (Joukowsky) | Δh = a·Δv / g | a pressure wave speed (m/s) | closures slower than 2L/a reduce it
energy | Hydro | 90° V-notch weir | Q = 1.38·h^2.5 | h head over the notch (m) → Q (m³/s) |
energy | Hydro | Rectangular weir (contracted) | Q = 1.84·(b − 0.2h)·h^1.5 | b width, h head (m) |
energy | Hydro | Float method | Q = k·A·L / t | k 0.7–0.85 for the slower water near the bed |
energy | Solar | Array peak power | kWp = n·W_panel / 1000 | |
energy | Solar | Yearly energy | E = kWp·PSH·365·f_tilt·(1 − losses) | PSH peak sun hours per day |
energy | Solar | Best fixed tilt (approx.) | β ≈ 0.76·|φ| + 3.1° | φ latitude |
energy | Solar | Noon sun height | α = 90° − |φ| ± 23.45° | + midsummer, − midwinter |
energy | Solar | Row pitch for no noon shade | p = L·sinβ / tanα_w + L·cosβ | L panel slope length, α_w midwinter noon height |
energy | Solar | Cold string voltage | Voc_max = n·Voc·(1 + β_V·(T_min − 25)) | β_V per °C (negative) |
energy | Solar | Cell temperature (NOCT) | T_c = T_a + (NOCT − 20)·G/800 | G irradiance W/m² |
energy | Storage | Usable battery energy | E_use = E_nom·DoD | DoD depth of discharge |
energy | Storage | Battery capacity in Ah | Ah = E·1000 / V | E kWh, V system voltage |
energy | Storage | C-rate | C = P / E | P kW, E kWh |
energy | Cost | Simple payback | years = cost / yearly saving | |
energy | Cost | Net present value | NPV = −C₀ + Σ CFₜ/(1 + r)ᵗ | r discount rate |
energy | Cost | Levelised cost of energy | LCOE = Σ costₜ/(1 + r)ᵗ ÷ Σ Eₜ/(1 + r)ᵗ | |
energy | Cost | CO₂ avoided | t = E·intensity / 1000 | intensity kg CO₂ per kWh |
radiation | Spectrum | Wavelength and frequency | λ = c / f | c 299 792 458 m/s | 2.4 GHz → 125 mm
radiation | Spectrum | Photon energy | E = h·f = 1239.8 / λ(nm) eV | h 6.626 × 10⁻³⁴ J·s | above about 10 eV is ionising
radiation | Spectrum | Inverse square law | E₂ = E₁·(d₁ / d₂)² | E irradiance or illuminance, d distance | point sources only
radiation | Light | Luminous flux | Φ = P·η | P lamp power (W), η efficacy (lm/W) |
radiation | Light | Beam solid angle | Ω = 2π·(1 − cos(θ/2)) | θ full beam angle | steradians
radiation | Light | Luminous intensity | I = Φ / Ω | I candela | for an even beam
radiation | Light | Illuminance on axis | E = I / d² | E lux, d distance (m) |
radiation | Light | Lumen method | N = E·A / (Φ·UF·MF) | N fittings, A area (m²), UF utilisation, MF maintenance | average illuminance
radiation | Light | Snell's law | n₁·sin θ₁ = n₂·sin θ₂ | n refractive index, θ angle from the normal |
radiation | Light | Critical angle | θc = asin(n₂ / n₁) | n₁ > n₂ | beyond it, total internal reflection
radiation | Light | Fibre numerical aperture | NA = √(n₁² − n₂²) | n₁ core, n₂ cladding | acceptance half-angle = asin(NA)
radiation | Light | Reflection at normal incidence | R = ((n₁ − n₂) / (n₁ + n₂))² | | about 4% per glass face
radiation | Infrared | Stefan–Boltzmann | P = ε·σ·A·T⁴ | σ 5.67 × 10⁻⁸ W/(m²·K⁴), T kelvin |
radiation | Infrared | Net radiation exchange | P = ε·σ·A·(T⁴ − Ts⁴) | Ts surroundings (K) | small body in large surroundings
radiation | Infrared | Wien displacement | λmax = 2898 / T µm | T kelvin | 300 K → 9.7 µm
radiation | Infrared | Radiative heat transfer coefficient | hr ≈ 4·ε·σ·Tm³ | Tm mean temperature (K) | about 6 W/(m²·K) near room temperature
radiation | Infrared | IR thermometer spot | spot = distance / (D:S) | D:S distance-to-spot ratio | keep spot ≤ half the target
radiation | Ultraviolet | UV dose | H = E·t | H mJ/cm², E mW/cm², t s |
radiation | Ultraviolet | Allowed UV exposure time | t = 30 / Eeff s | Eeff actinic-weighted W/m² | ICNIRP daily limit 30 J/m²
radiation | Ultraviolet | Germicidal dose | H = D₉₀ × log reduction | D₉₀ dose per log (mJ/cm²) |
radiation | Radio | dBm | P(dBm) = 10·log₁₀(P / 1 mW) | | +3 dB doubles, +10 dB ×10
radiation | Radio | EIRP | EIRP = Ptx + Gtx − Lcable | dBm, dBi, dB |
radiation | Radio | Free-space path loss | FSPL = 20·log₁₀(d) + 20·log₁₀(f) + 32.44 | d km, f MHz | +6 dB margin doubles range
radiation | Radio | Received power | Prx = EIRP − FSPL + Grx − Lrx | dBm |
radiation | Radio | Link margin | M = Prx − sensitivity | dB | 10–20 dB for reliable links
radiation | Radio | First Fresnel zone radius | r = 17.32·√(d₁·d₂ / (d·f)) | d km, f GHz, r m | midpoint: 8.66·√(d / f)
radiation | Radio | Earth bulge | h = d₁·d₂ / 17 | d km, h m, k = 4/3 | midpoint d² / 68
radiation | Radio | Radio horizon | d = 4.12·(√h₁ + √h₂) | h m, d km | k = 4/3 refraction
radiation | Radio | Quarter-wave antenna | L = 0.95·c / (4f) | 0.95 end correction for thin wire | 868 MHz → 82 mm
radiation | Ionising | Gamma dose rate from a source | Ḣ = Γ·A / d² | Γ dose-rate constant (mSv/h per GBq at 1 m), A activity (GBq), d distance (m) | Ir-192 0.13, Co-60 0.35
radiation | Ionising | Shield transmission | T = ½^(x / HVL) | x thickness, HVL half-value layer (same units) | TVL ≈ 3.32 × HVL
radiation | Ionising | Attenuation coefficient | μ = ln 2 / HVL | T = e^(−μx) | narrow beam; broad beams need a build-up factor
radiation | Ionising | Radioactive decay | A = A₀·½^(t / T½) | T½ half-life | 10 half-lives leave 0.1%
radiation | Ionising | Dose | H = Ḣ·t | Ḣ dose rate (µSv/h), t time (h) |
radiation | Ionising | Distance to a dose-rate boundary | d = √(Γ·A·T / Ḣlimit) | Ḣlimit e.g. 7.5 µSv/h | with the shield transmission T
radiation | Light | Illuminance off-axis (point source) | E = I(θ)·cos³θ / h² | h height above the plane, θ angle from vertical | edge of a beam
heat | Conduction | Conduction through a layer | Q = k·A·ΔT / t | k conductivity (W/m·K), A area (m²), ΔT temperature difference (K), t thickness (m) | R = t / (k·A)
heat | Conduction | Resistances in series (wall) | U = 1 / (1/hᵢ + Σ tⱼ/kⱼ + 1/hₒ) | h film coefficients (W/m²K), t/k each layer | Q = U·A·ΔT
heat | Conduction | Pipe insulation resistance | R = ln(r₂/r₁) / (2π·k·L) | r₁ inner, r₂ outer radius, L length | per metre: set L = 1
heat | Conduction | Contact / interface resistance | R = r″ / A | r″ interface resistance (K·cm²/W), A contact area (cm²) | paste ≈ 0.2, pad ≈ 1.2
heat | Convection | Newton's law of cooling | Q = h·A·(Ts − T∞) | h film coefficient (W/m²K) | still air 5–10, water 500–10 000
heat | Convection | Reynolds number | Re = V·L / ν | V velocity (m/s), L length (m), ν kinematic viscosity (m²/s) | air ν ≈ 1.5 × 10⁻⁵
heat | Convection | Flat plate, laminar | Nu = 0.664·Re^½·Pr^⅓ | Nu = h·L / k | Re < 5 × 10⁵
heat | Convection | Pipe flow, turbulent (Dittus–Boelter) | Nu = 0.023·Re^0.8·Pr^n | n = 0.4 heating, 0.3 cooling | Re > 10 000; laminar Nu ≈ 3.66
heat | Convection | Natural convection | Ra = g·β·ΔT·L³ / (ν·α) | β = 1/T (K) for gases | vertical plate: Nu = 0.59·Ra^¼ for Ra < 10⁹
heat | Convection | Fin efficiency | η = tanh(m·Lc) / (m·Lc), m = √(2h / (k·t)) | t fin thickness, Lc = L + t/2 | heat = h·η·A_fin·ΔT
heat | Convection | Junction temperature | Tj = Ta + P·(Rjc + Rcs + Rsa) | P power (W), R thermal resistances (K/W) | keep Tj well under Tj max
heat | Exchangers | Log mean temperature difference | LMTD = (ΔT₁ − ΔT₂) / ln(ΔT₁/ΔT₂) | ΔT at each end | Q = U·A·F·LMTD
heat | Exchangers | Heat duty | Q = ṁ·cp·ΔT | ṁ mass flow (kg/s), cp (J/kg·K) | the same Q on both sides
heat | Exchangers | Effectiveness–NTU | NTU = U·A / Cmin, ε = Q / (Cmin·(Th,in − Tc,in)) | C = ṁ·cp, Cr = Cmin/Cmax | counter-flow, Cr = 1: ε = NTU / (1 + NTU)
heat | Exchangers | Overall U with fouling | 1/U = 1/hᵢ + Rfᵢ + t/k + Rfₒ + 1/hₒ | Rf fouling resistance (m²K/W) | water 0.0001–0.0005
heat | Thermodynamics | Ideal gas law | p·V = m·R·T | absolute p (Pa), T (K), R air 287 J/kg·K | gauge + 1.013 bar = absolute
heat | Thermodynamics | Adiabatic compression | T₂ = T₁·(p₂/p₁)^((γ−1)/γ) = T₁·r^(γ−1) | γ air 1.4, r volume ratio | p·V^γ = constant
heat | Thermodynamics | Otto cycle efficiency | η = 1 − 1 / r^(γ−1) | r compression ratio | r = 10 → 60% ideal
heat | Thermodynamics | Carnot limit | η = 1 − Tc / Th | temperatures in kelvin | no engine can beat it
heat | Thermodynamics | Heat pump COP | COP = Q_hot / W ≤ Th / (Th − Tc) | kelvin | real ≈ 45–55% of Carnot
heat | Air & steam | Dew point (Magnus) | Td = b·γ / (a − γ), γ = ln(RH/100) + a·T / (b + T) | a 17.62, b 243.12 °C | ±0.35 K from −45 to 60 °C
heat | Air & steam | Moisture content | w = 0.622·pv / (p − pv) | pv vapour pressure = RH × psat | kg water per kg dry air
heat | Air & steam | Steam needed | ṁ = Q / hfg | hfg latent heat (kJ/kg) | 7 bar g: about 2050 kJ/kg
heat | Air & steam | Flash steam fraction | x = (hf₁ − hf₂) / hfg₂ | hf liquid enthalpy at each pressure | 7 bar g to 0 bar g ≈ 13%
heat | Air & steam | Coolant flow | ṁ = Q / (cp·ΔT) | water cp 4180 J/kg·K | 1 kW at 5 K rise ≈ 2.9 L/min
heat | Transient | Biot number | Bi = h·Lc / k | Lc = volume / surface area | Bi < 0.1: lumped (heats evenly)
heat | Transient | Lumped heating | T = T∞ + (T₀ − T∞)·e^(−t/τ), τ = ρ·cp·V / (h·A) | τ time constant | 63% of the way after τ
heat | Transient | Diffusion time | t ≈ L² / α, α = k / (ρ·cp) | L half-thickness, α diffusivity (m²/s) | twice as thick: four times as long
heat | Transient | Thermal shock stress | σ = E·α·ΔT / (1 − ν) | E modulus, α expansion, ν Poisson's ratio | fully restrained surface
heat | Transient | Energy to heat a part | E = m·cp·ΔT | m mass (kg) | power = E / time + losses
mechanical | Buckling | Johnson short-column formula | σcr = σy − (σy / 2π)²·(KL/r)² / E | for KL/r below Cc = √(2π²E / σy) | Euler above Cc
mechanical | Buckling | Secant formula (offset load) | σmax = P/A·[1 + (e·c / r²)·sec((KL / 2r)·√(P / EA))] | e offset or crookedness, c extreme fibre distance | crooked struts yield early
mechanical | Buckling | Plate buckling in compression | σcr = k·π²E / (12(1 − ν²))·(t / b)² | k 4 (edges simply supported), 6.97 (long edges clamped), 0.425 (one edge free) | b loaded width, t thickness
mechanical | Buckling | Plate buckling in shear | τcr = k·π²E / (12(1 − ν²))·(t / b)², k = 5.35 + 4(b/a)² | b shorter side, a longer side | clamped: 8.98 + 5.6(b/a)²
mechanical | Buckling | Effective width after buckling (von Kármán) | be = 1.9·t·√(E / σedge) | σedge stress at the supported edges | thin skins still carry load
mechanical | Buckling | Cylinder, axial (classical) | σcl = E·t / (R·√(3(1 − ν²))) ≈ 0.605·E·t / R | R mean radius, t wall | multiply by the knockdown factor
mechanical | Buckling | Shell knockdown factor (NASA SP-8007) | γ = 1 − 0.901·(1 − e^(−φ)), φ = √(R/t) / 16 | R/t radius to thickness | 0.58 at R/t = 100
mechanical | Buckling | Long cylinder, external pressure | pcr = 2E / (1 − ν²)·(t / D)³ | D mean diameter | longer than Lc = 1.11·D·√(D/t)
mechanical | Buckling | Short cylinder, external pressure (Windenburg–Trilling) | pcr = 2.42·E·(t/D)^2.5 / ((1 − ν²)^0.75·(L/D − 0.45·√(t/D))) | L length between stiffeners | full vacuum ≈ 0.101 MPa
mechanical | Fasteners | Shear stress in fasteners | τ = F / (n·m·A) | n fasteners, m shear planes (1 single, 2 double), A shank area or As in the thread | shear strength ≈ 0.6 × tensile
mechanical | Fasteners | Bearing stress | σb = F / (n·d·t) | d fastener diameter, t plate thickness | thin sheet usually governs
mechanical | Fasteners | Bolt shear resistance (EN 1993-1-8) | Fv,Rd = αv·fub·A / γM2 | αv 0.6 (0.5 for 10.9 with thread in the plane), γM2 1.25 | per shear plane
mechanical | Fasteners | Bearing resistance (EN 1993-1-8) | Fb,Rd = k1·αb·fu·d·t / γM2 | αb = min(e1/3d0, p1/3d0 − ¼, fub/fu, 1), k1 = min(2.8·e2/d0 − 1.7, 2.5) | e1 end distance, d0 hole
mechanical | Fasteners | Tear-out (shear-out) | F ≈ 2·t·(e1 − d0/2)·0.6·fu | two shear lines from the hole to the plate end | keep e1 ≥ 2·d0
mechanical | Fasteners | Net section in tension | Nu,Rd = 0.9·(w − n·d0)·t·fu / γM2 | n holes across the section | EN 1993-1-8 3.10
mechanical | Fasteners | Eccentric fastener group (elastic) | R = √((P/n + M·x/Σr²)² + (M·y/Σr²)²), M = P·e | x, y from the group centre, Σr² = Σ(x² + y²) | worst fastener furthest from the centre
mechanical | Fasteners | Shear and tension interaction (EN 1993-1-8) | Fv,Ed/Fv,Rd + Ft,Ed/(1.4·Ft,Rd) ≤ 1 | Ft,Rd = 0.9·fub·As / γM2 (0.63 countersunk) | elliptical (Fv/Fvu)² + (Ft/Ftu)² ≤ 1 elsewhere
mechanical | Fasteners | Long joint reduction | βLf = 1 − (Lj − 15d) / (200d), 0.75 to 1 | Lj distance between end fasteners | for Lj > 15d
mechanical | Fatigue | Fatigue notch factor | Kf = 1 + q·(Kt − 1), q = 1 / (1 + a/r) | a Peterson constant (steel 0.0254·(2070/Su)^1.8 mm), r notch radius | q ≤ 1
mechanical | Fatigue | Plate with a hole in tension (Heywood) | Kt = 2 + (1 − d/W)³ | on the net section F / ((W − d)·t) | d hole, W width
mechanical | Fatigue | Elliptical hole | Kt = 1 + 2a/b | a half-width across the load, b along it | cracks: b → 0
mechanical | Fatigue | Endurance limit (Marin) | Se = ka·kb·kc·ke·Se′, Se′ ≈ 0.5·Su (steel, Su ≤ 1,400 MPa) | ka surface, kb size, kc load (axial 0.85), ke reliability | aluminium: 0.4·Su at 5 × 10⁸
mechanical | Fatigue | Surface factor | ka = a·Su^b | ground 1.58, −0.085; machined 4.51, −0.265; hot-rolled 57.7, −0.718; forged 272, −0.995 | Su in MPa
mechanical | Fatigue | Size factor (bending, torsion) | kb = 1.24·d^−0.107 (2.8–51 mm), 1.51·d^−0.157 (51–254 mm) | d diameter in mm | axial kb = 1
mechanical | Fatigue | Goodman criterion | σa/Se + σm/Su = 1/n | σa alternating, σm mean stress | Soderberg uses Sy in place of Su
mechanical | Fatigue | Gerber criterion | n·σa/Se + (n·σm/Su)² = 1 | | fits ductile steel tests
mechanical | Fatigue | S–N line (Basquin) | σa = a·N^b, through f·Su at 10³ and Se at 10⁶ | f ≈ 0.9 (Su ≤ 490 MPa) | N = (σa/a)^(1/b)
mechanical | Fatigue | Miner's rule | D = Σ nᵢ / Nᵢ | nᵢ cycles applied at level i, Nᵢ cycles to failure | failure near D = 1
mechanical | Shafts & bearings | Shaft diameter (DE-Goodman) | 1/n = 16/(πd³)·[√(4(Kf·Ma)² + 3(Kfs·Ta)²)/Se + √(4(Kf·Mm)² + 3(Kfs·Tm)²)/Su] | rotating bending fully alternating | Shigley
mechanical | Shafts & bearings | Critical speed of a shaft | ω = (π/L)²·√(EI/(ρA)); mass at mid-span ω = √(48EI/(mL³)) | combine by Dunkerley 1/ω² = Σ 1/ωᵢ² | keep running under 0.7 × critical
mechanical | Shafts & bearings | Parallel key side pressure | p = 2T / (d·(h − t1)·l) | t1 keyway depth in the shaft, l bearing length | steel hub about 100–150 MPa
mechanical | Shafts & bearings | Bearing rating life | L10 = (C/P)^p million rev, p = 3 ball, 10/3 roller | L10h = L10·10⁶ / (60·n) | P = X·Fr + Y·Fa
mechanical | Welds | Fillet weld resistance (simplified) | Fw,Rd = fvw,d·a·L, fvw,d = fu / (√3·βw·γM2) | a throat, L effective length, βw 0.8 (S235) to 1.0 (S420+) | γM2 1.25
mechanical | Welds | Fillet weld (directional method) | √(σ⊥² + 3(τ⊥² + τ∥²)) ≤ fu / (βw·γM2) and σ⊥ ≤ 0.9·fu / γM2 | loaded across: σ⊥ = τ⊥ = F / (√2·a·L) | EN 1993-1-8 4.5.3
mechanical | Welds | Fillet throat from leg | a = 0.707·z | z leg length | equal legs
mechanical | Welds | Weld group with an eccentric load | f = √((P/Lw + M·x/Ju)² + (M·y/Ju)²) | Lw total weld length, Ju = Σ r²·ds about the centroid | throat a = f / fvw,d
mechanical | Fasteners | Assembly preload (VDI 2230) | FM,zul = ν·Rp0.2·As / √(1 + 3[1.5·(d2/ds)·(P/(π·d2) + 1.155·μG)]²) | ν 0.9, ds = (d2 + d3)/2 | FM,min = FM,zul / αA
mechanical | Fasteners | Load factor of a bolted joint | Φn = n·δP / (δS + δP) | δS bolt, δP plate resilience (mm/N), n load introduction | FSA = Φn·FA
mechanical | Fasteners | Residual clamp force | FKR = FM,min − FZ − (1 − Φn)·FA | FZ = fZ / (δS + δP), fZ ≈ 3.29·(lk/d)^0.34 µm | must stay above zero
mechanical | Fasteners | Bolt fatigue limit (VDI 2230) | σASV = 0.85·(150/d + 45) MPa | rolled before heat treatment, d in mm | σa = FSA / (2·As)
mechanical | Fasteners | Thread stripping force | Fs ≈ 0.6·Rm·C·π·D·Le, C ≈ 0.75 | D outer diameter of the thread the parent carries, Le engaged length | tapped: D = d; wire insert: D ≈ d + 1.3P
mechanical | Fasteners | Engagement length for bolt failure first | Le = As·Rm,bolt / (0.6·Rm,parent·C·π·D) | As stress area of the bolt | rule of thumb 1d steel, 2d aluminium
mechanical | Composites | Bolted laminate bearing strength | Pbr = Fbr·d·teff·ks | teff = t − countersink depth/2, ks 0.8 single shear | bearing should govern
mechanical | Composites | Bolted laminate net tension | Pnt = σOHT·w·t | σOHT open-hole tension (gross), w pitch or width | aim w/d 4–6
mechanical | Composites | Bolted laminate shear-out | Pso = 2·(e − d/2)·t·τso | e edge distance in the load direction | aim e/d ≥ 3
mechanical | Composites | Washer clamp-up pressure | p = (T / (K·d)) / (π/4·(Dw² − dh²)) | T torque, K nut factor, Dw washer outer Ø | keep under the through-thickness allowable
mechanical | Gears & drives | Helical pitch diameter | d = m·z / cos β | m normal module, β helix angle |
mechanical | Gears & drives | Tip and root diameter | da = d + 2m; df = d − 2.5m | standard teeth, no profile shift |
mechanical | Gears & drives | Base circle | db = d·cos αt | αt transverse pressure angle; tan αt = tan α / cos β |
mechanical | Gears & drives | Contact ratio | εα = (√(ra1² − rb1²) + √(ra2² − rb2²) − a·sin αt) / (π·mt·cos αt) | ra tip radius, rb base radius | aim ≥ 1.4
mechanical | Gears & drives | Gear tooth forces | Ft = 2T / d; Fr = Ft·tan αt; Fa = Ft·tan β | T torque on the gear, d pitch diameter |
mechanical | Gears & drives | Minimum teeth (no undercut) | zmin = 2·cos β / sin² αt | 17 for 20° spur |
mechanical | Gears & drives | Lewis bending stress | σ = Kv·Ft / (b·m·Y) | b face width, Y Lewis form factor, Kv dynamic factor | first estimate
mechanical | Gears & drives | Gear contact stress | σH = ZE·ZH·√(Ft/(b·d1) · (u + 1)/u) | ZE 189.8 √MPa steel, ZH 2.5 for 20° spur, u = z2/z1 |
mechanical | Gears & drives | Backlash from centre distance | jn = 2·Δa·sin α | Δa centre distance above nominal |
mechanical | Gears & drives | Normal and circular backlash | jt = jn / (cos αt·cos βb) | jt along the pitch circle |
mechanical | Gears & drives | Angular backlash | θ = jt / (d/2) rad | × 3438 for arcmin |
mechanical | Gears & drives | Minimum backlash | jn,min = ⅔(0.06 + 0.0005·a + 0.03·m) mm | a centre distance, m module (mm) | ISO/TR 10064-2
mechanical | Gears & drives | Thermal change of centre distance | Δa = a(αh·ΔTh − αg·ΔTg) | h housing, g gears | positive opens backlash
mechanical | Gears & drives | Compound train ratio | i = Π(z driven / z driver) | each external mesh reverses direction |
mechanical | Gears & drives | Planetary ratio (ring held) | i = 1 + zr / zs | sun in, carrier out |
mechanical | Gears & drives | Planetary assembly | zp = (zr − zs)/2; (zs + zr)/n whole number | n planets equally spaced |
mechanical | Gears & drives | Worm efficiency | η = tan γ / tan(γ + φ) | γ lead angle, φ = atan(μ / cos αn) | self-locking when γ ≤ φ
mechanical | Gears & drives | Worm lead angle | tan γ = z1·m / d1 | z1 starts, d1 worm pitch Ø |
energy | Nuclear | Electric output | Pe = Pt·η | Pt thermal power (MWt), η plant efficiency | water reactors η ≈ 0.33
energy | Nuclear | Energy per fission | ≈ 200 MeV; 1 g fissioned ≈ 0.95 MWd | | 82 TJ per kg of U-235
energy | Nuclear | Fuel used per year | m = Pt·365·CF / burnup | burnup in MWd per tonne of heavy metal, CF capacity factor |
energy | Nuclear | Enrichment feed | F = P·(xp − xt) / (xf − xt) | P product, x assays (U-235 fraction) | natural feed xf = 0.711%
energy | Nuclear | Separative work | SWU = P·V(xp) + W·V(xt) − F·V(xf) | V(x) = (2x − 1)·ln(x/(1 − x)), W = F − P tails |
energy | Nuclear | Decay heat (Way–Wigner) | P/P₀ = 0.0622·[t^−0.2 − (t + T)^−0.2] | t seconds after shutdown, T seconds at power | ±30%, 10 s to 100 days
energy | Nuclear | Reactivity | ρ = (k − 1) / k | k multiplication factor | 1 pcm = 10⁻⁵; 1 $ = β
energy | Nuclear | Reactor period | τ ≈ (β − ρ) / (λ·ρ) | β delayed fraction (U-235 ≈ 0.0065), λ ≈ 0.08 /s | for 0 < ρ < β
energy | Nuclear | Prompt jump | P₁/P₀ = β / (β − ρ) | |
energy | Nuclear | Start-up rate | SUR = 26.06 / τ decades per minute | τ period (s) |
mechanical | Springs | Compression spring rate | k = G·d⁴ / (8·D³·Na) | G shear modulus, d wire, D mean coil diameter, Na active coils | steel G ≈ 79 GPa
mechanical | Springs | Spring index | C = D / d | | 4 to 12; 6 to 9 easiest to make
mechanical | Springs | Wahl factor | Kw = (4C − 1)/(4C − 4) + 0.615/C | C spring index |
mechanical | Springs | Spring shear stress | τ = Kw · 8·F·D / (π·d³) | |
mechanical | Springs | Solid length (ground ends) | Ls = Nt · d | Nt total coils |
mechanical | Springs | Wire tensile strength | Rm ≈ A / d^m | A, m from the wire grade (music wire A ≈ 2211, m ≈ 0.145) | d in mm, Rm in MPa
mechanical | Springs | Spring surge frequency | f = (d / (2π·Na·D²))·√(G / (2ρ)) | both ends fixed | keep ≥ 13 × the operating frequency
mechanical | Springs | Torsion spring rate | k = d⁴·E / (10.8·D·N) per turn | E Young's modulus, N body turns | N·mm per turn; ÷ 360 for per degree
mechanical | Belts & chains | Belt length (exact, open) | L = 2C·cos φ + π(D + d)/2 + φ(D − d) | sin φ = (D − d)/(2C) | φ in radians
mechanical | Belts & chains | Wrap on small pulley | θ = π − 2·asin((D − d)/(2C)) | | keep above 120°
mechanical | Belts & chains | Capstan equation | T1 / T2 = e^(μθ) | μ friction, θ wrap (rad) | V-belt: use μ/sin(19°)
mechanical | Belts & chains | Effective pull | Fe = T1 − T2 = P / v | P power, v belt speed |
mechanical | Belts & chains | Centrifugal tension | Fc = m·v² | m mass per metre | adds to both spans
mechanical | Belts & chains | Shaft load | Fs = √(T1² + T2² − 2·T1·T2·cos θ) | |
mechanical | Belts & chains | Sprocket pitch diameter | d = p / sin(180° / z) | p chain pitch, z teeth |
mechanical | Belts & chains | Chain length in pitches | L/p = 2C/p + (z1 + z2)/2 + ((z2 − z1)/(2π))²·p/C | round up to an even number |
mechanical | Belts & chains | Chordal speed ripple | Δv/v = 1 − cos(180° / z) | z teeth on the small sprocket | 17 teeth ≈ 1.7%
composite | Sandwich panels | Flexural rigidity | D = Ef·tf·d²·b / 2 + Ef·tf³·b / 6 | tf skin, d skin centre spacing, b width | thin skins: first term
composite | Sandwich panels | Shear stiffness | S = Gc·b·d² / c | c core thickness |
composite | Sandwich panels | Sandwich deflection | δ = P·L³ / (kb·D) + P·L / (ks·S) | simply supported centre load kb = 48, ks = 4 |
composite | Sandwich panels | Skin stress | σf = M / (tf·d·b) | M bending moment |
composite | Sandwich panels | Core shear stress | τc = V / (d·b) | V shear force |
composite | Sandwich panels | Face wrinkling | σwr ≈ 0.5·∛(Ef·Ec·Gc) | Ec, Gc core moduli | lower bound
composite | Sandwich panels | Core indentation | P ≤ σc·a·b | a load pad length, σc crush strength |
composite | Laminate failure | Maximum stress | RF = min(X/σ1, Y/σ2, S/abs(τ12)) | X, Y by sign: tension Xt, Yt or compression Xc, Yc | no interaction
composite | Laminate failure | Tsai-Hill | (σ1/X)² − σ1σ2/X² + (σ2/Y)² + (τ12/S)² = 1 at failure | X, Y by sign of stress |
composite | Laminate failure | Tsai-Wu | F1σ1 + F2σ2 + F11σ1² + F22σ2² + F66τ12² + 2F12σ1σ2 = 1 | F1 = 1/Xt − 1/Xc, F11 = 1/(Xt·Xc), F66 = 1/S², F12 ≈ −½√(F11F22) | solve the quadratic for RF
composite | Laminate failure | Hashin fibre tension | (σ1/Xt)² + (τ12/S)² = 1 | σ1 > 0 |
composite | Laminate failure | Hashin matrix tension | (σ2/Yt)² + (τ12/S)² = 1 | σ2 > 0 |
composite | Laminate failure | Ply stresses from laminate strains | {σ}k = Q̄k ({ε0} + z{κ}) | ε0, κ from ABD⁻¹ · {N; M} | then rotate into fibre axes
mechanical | Linkages & cams | Grashof condition | s + l ≤ p + q | s shortest, l longest, p, q the others | shortest link turns fully
mechanical | Linkages & cams | Time ratio | Q = (180° + α) / (180° − α) | α crank angle between the two toggle positions |
mechanical | Linkages & cams | Transmission angle | cos μ = (b² + c² − a² − d² + 2ad·cos θ2) / 2bc | a crank, b coupler, c rocker, d ground | keep 40–140°
mechanical | Linkages & cams | Slider position | x = r cos θ + √(l² − (r sin θ − e)²) | r crank, l rod, e offset |
mechanical | Linkages & cams | Piston acceleration (approx.) | a ≈ rω²(cos θ + (r/l) cos 2θ) | no offset |
mechanical | Linkages & cams | Cam peak velocity | vmax = Cv · h·ω / β | h lift, β rise angle (rad); Cv 2 cycloidal, 1.875 3-4-5, 1.571 SHM |
mechanical | Linkages & cams | Cam peak acceleration | amax = Ca · h·ω² / β² | Ca 6.283 cycloidal, 5.774 3-4-5, 4.935 SHM |
mechanical | Linkages & cams | Pressure angle | tan φ = (dy/dθ) / (Rb + Rr + y) | Rb base radius, Rr roller radius | under 30° translating
mechanical | Tolerance stack-up | Worst-case stack | Tgap = Σ ti | ti each dimension's ± tolerance (as positive values) |
mechanical | Tolerance stack-up | RSS stack | Tgap = √(Σ ti²) | parts centred, independent, normal |
mechanical | Tolerance stack-up | Gap nominal | G = Σ (+ dims) − Σ (− dims) | signs from the loop direction |
mechanical | Tolerance stack-up | Capability | Cpk = min(USL − μ, μ − LSL) / 3σ | σ ≈ T/3 per part at ±3σ |
mechanical | Tolerance stack-up | Floating fastener | T = H − F | H hole MMC, F fastener MMC; T diameter of position |
mechanical | Tolerance stack-up | Fixed fastener | T1 + T2 = H − F | split between the parts |
mechanical | Hydraulics & pneumatics | Cylinder force | F = p · A · η | A = πD²/4 extend, π(D² − d²)/4 retract | 1 bar on 1 cm² = 10 N
mechanical | Hydraulics & pneumatics | Cylinder speed | v = Q / A | Q in m³/s | Q[L/min]/(6·A[cm²]) gives m/s
mechanical | Hydraulics & pneumatics | Pump flow | Q = Vg · n · ηv / 1000 | Vg cm³/rev, n rpm, Q L/min |
mechanical | Hydraulics & pneumatics | Hydraulic power | P = p · Q / 600 | p bar, Q L/min, P kW |
mechanical | Hydraulics & pneumatics | Motor torque | T = Δp · Vg / (20π) | Δp bar, Vg cm³/rev, T N·m |
mechanical | Hydraulics & pneumatics | Rod buckling | Fk = π²·E·I / (K·L)² | I = πd⁴/64; K end factor 0.5–2 | safety ≥ 3.5
mechanical | Hydraulics & pneumatics | Accumulator volume | V0 = ΔV / (p0^(1/n) · (p1^(−1/n) − p2^(−1/n))) | p absolute; n 1 isothermal, 1.4 adiabatic |
mechanical | Hydraulics & pneumatics | Pneumatic air use | Q = A · s · 2 · (p + 1.013)/1.013 · cycles | double-acting, free air |
mechanical | Vibration & resonance | Natural frequency | fn = (1/2π)√(k/m) | ≈ 15.76/√δst[mm] Hz |
mechanical | Vibration & resonance | Magnification | X/Xst = 1 / √((1 − r²)² + (2ζr)²) | r = f/fn | peak ≈ 1/(2ζ)
mechanical | Vibration & resonance | Transmissibility | T = √(1 + (2ζr)²) / √((1 − r²)² + (2ζr)²) | isolates only for r > √2 |
mechanical | Vibration & resonance | Beam natural frequency | fn = (λ²/2πL²)√(EI/ρA) | λ 1.875 cantilever, π simply supported, 4.730 fixed-fixed |
mechanical | Vibration & resonance | Unbalance force | F = m·e·ω² | m·e unbalance in kg·m |
mechanical | Vibration & resonance | Permissible unbalance | Uper = 9549 · G · M / n | U g·mm, G mm/s, M kg, n rpm |
mechanical | Pressure vessels & pipes | Hoop stress | σθ = p·D / 2e | thin wall, D mean diameter |
mechanical | Pressure vessels & pipes | Axial stress | σx = p·D / 4e | |
mechanical | Pressure vessels & pipes | Shell thickness (EN 13445) | e = p·Di / (2f·z − p) | f = min(Rp/1.5, Rm/2.4), z joint factor | plus allowances
mechanical | Pressure vessels & pipes | Shell thickness (ASME VIII-1) | t = P·R / (S·E − 0.6P) | R inside radius |
mechanical | Pressure vessels & pipes | 2:1 head (ASME) | t = P·D / (2S·E − 0.2P) | |
mechanical | Pressure vessels & pipes | Hemispherical head | t = P·R / (2S·E − 0.2P) | about half the shell |
mechanical | Pressure vessels & pipes | Pipe wall (B31.3) | t = P·D / 2(S·E + P·Y) | D outside diameter, Y 0.4 | divide by 0.875 for mill tolerance
mechanical | Pressure vessels & pipes | Lamé hoop stress | σθ = p·ri²(ro² + r²) / (r²(ro² − ri²)) | highest at the bore |
mechanical | Pressure vessels & pipes | Water hammer | Δp = ρ · a · Δv | a wave speed; slow closure t > 2L/a reduces it |
mechanical | Pressure vessels & pipes | Friction factor (Swamee–Jain) | f = 0.25 / [log10(ε/3.7D + 5.74/Re^0.9)]² | turbulent |
mechanical | Pressure vessels & pipes | Stored gas energy | E = p·V/(γ − 1) · (1 − (pa/p)^((γ−1)/γ)) | p absolute | why gas tests are dangerous
'''
F = []
for ln in SRC.strip().splitlines():
    p = [x.strip() for x in ln.split('|')]
    while len(p) < 6: p.append('')
    F.append(dict(sec=p[0], cat=p[1], name=p[2], f=p[3], v=p[4], n=p[5]))
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'formulas.json')
json.dump(dict(_about='Formula book: standard engineering relations, compiled for quick reference.', formulas=F), open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(F), 'formulas')
