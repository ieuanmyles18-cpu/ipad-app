# The Engineer Handbook

A digital engineering black book: reference data, calculators and a glossary for composite, mechanical, electrical, aerodynamics and vehicle systems engineers. A dark-themed web app made for the iPad (works on any browser).

- **Adhesives**: compare up to three structural adhesives (3M Scotch-Weld, Huntsman Araldite, Henkel Loctite, including cyanoacrylates) on a
  pentagon of lap shear, peel, elongation, cure speed and heat resistance (Tg); rank them by your own priorities.
- **Adhesive info sheets** (the ⓘ button) now include graphs where the data exists:
  - Cure speed against temperature, from the data sheet table for Araldite 2011, 2012, 2014-2, 2021-1 and 2031-1. Other 2-part adhesives get a dashed estimate from their room-temperature handling time, with the data-sheet point marked.
  - Strength build-up against cure time at each cure temperature for Loctite EA 9461, 9466, 9497, 9483, 3430 and E-120HP, traced from the data-sheet graphs by `scripts/digitise_cure.py` (approximate; marked as such).
  - Lap shear against test temperature (3M selection-guide points), or hot strength retention for cyanoacrylates.
  - Tensile stress–strain for 13 adhesives with bulk tensile data (data/adhesive_curves.json), drawn through the data-sheet points.
  Data sheets more than three years old get an amber flag next to the source.
  Material info sheets in Mechanical show an idealised stress–strain curve from yield, tensile strength, modulus and elongation.
- **Ply builder**: set an operating temperature to see the laminate knocked down for heat (matrix properties scaled by √((Tg − T)/(Tg − 23)), with a stiffness-against-temperature chart).
  Stack Toray and SHD prepreg plies at any angle; get cured thickness, areal mass, in-plane and
  flexural stiffness (classical lamination theory) and first-ply failure under your loads (Tsai-Wu or max stress).
- **Prepregs & resins**: ply material data plus SHD and Delta Preg resin-system catalogues.
- **Tooling fits**: thermal expansion between room temperature and cure for a bush bonded into a composite tool (pin clearance in the bore, bondline strain, adhesive Tg against the tool temperature) and for a pin in a machined hole (any pin and hole material, oval holes in directional layups), plus datum pin spacing, slot length and tool scale factor. Laminate CTE comes from the Ply builder layup (micromechanics + CLT, marked as an estimate).

- **Cure & heat**: cure cycle planner (resin-system presets, ramps and dwells, with estimated tool and part lag, time at cure temperature, exotherm warning, cycle time and energy) and a heater blanket designer (heat-up and hold power, W/cm², zones, element length and run spacing) that opens its result in the Heating elements tab with a wiring diagram.
- **Laminate**: cured ply thickness and ply count for a target thickness, ply drop-off ramp and stagger with a section sketch, materials and consumables quantities and cost for a bagged part, and corner spring-in with the tool angle to compensate.

A **Composite / Mechanical / Electrical** switch at the top changes the tabs. Mechanical has:

- **Fasteners**: pentagon comparison of bolt grades (ISO 898-1, ISO 3506-1, ASTM F468) and loads by size.
- **Materials**: pentagon comparison of steels, stainless, aluminium, titanium, copper alloys, cast irons and plastics.
- **Toolkit**: thread dimensions and hardware (metric coarse/fine, UNC/UNF) with a dimensioned drawing of the bolt, clearance or counterbored hole and tapped hole, ISO 286 fits with a shaft-in-hole drawing and the fit at temperature (hole and shaft materials, press-fit pressure, holding torque and hub stress), bolt preload and torque (VDI 2230) and slip-resistant joints (EN 1993-1-8).
- **Beams & joints**: beam deflection and stress for six standard load cases and five section shapes (with self-weight and a deflection limit), and bonded single-lap joints (Volkersen shear distribution, effective overlap, safety factor from the adhesive library).
- **CNC**: milling speeds and feeds (chip thinning, Kienzle cutting force, spindle power and torque, removal rate), ball-nose effective diameter and scallop height, drilling (torque, thrust, power, cycle time), tapping (tap drill, rigid-tapping feed), turning (power, theoretical finish) and machining time and cost per part. Cutting data are typical carbide starting values; the tool maker's data take precedence.
- **Units**: converter for 27 quantities, including length, area, volume, mass/weight, force, torque, stress/pressure, vacuum and absolute pressure (gauge ↔ absolute with your own atmospheric pressure), strain (%, µε, mm/m, in/in), temperature, density, speed, angle, flow, viscosity, energy, power, thermal conductivity, CTE and areal mass; plus approximate hardness conversion for steels (HV, HB, HRC, tensile strength).

An **Electrical** mode has:

- **Basics**: Ohm's law and power from any two values, series and parallel networks, voltage divider (with the nearest E-series resistor pair), E6–E96 standard values with the colour code, RC/RL time constants, cut-off, LC resonance and reactance.
- **Heating elements**: resistive element design from supply voltage and power for NiCr, FeCrAl, Constantan, nickel, stainless, copper, tungsten and carbon-fibre tow: hot and cold resistance, length, surface load, switch-on current, heated-area power density, a wire-diameter table and a wiring diagram (AC or DC; switch, thermostat or SSR + PID; over-temperature cut-out) with first-estimate fuse, cable and SSR ratings.
- **Wire & cable**: cable size from current rating (BS 7671 Table 4D1A methods A/B/C, ambient and grouping factors) and voltage drop; AWG/mm²/diameter conversion with resistance and Onderdonk fusing current; IPC-2221 PCB trace width.
- **Power**: single and three-phase P/S/Q, motor full-load and starting current, power factor correction capacitors, energy and running cost.
- **Sensors & control**: thermocouple mV ↔ °C (types K, J, T, N, E) with cold-junction compensation and colour codes, Pt100/Pt1000 RTDs with tolerance classes and lead error, battery pack runtime and charging, and **PID tuning suggestions** for a heated tool or oven (from heater power and thermal mass, or from a step test: SIMC, Ziegler–Nichols or Cohen–Coon) with a simulated warm-up.
- **Diagrams**: three-phase heater bank (star or delta), direct-on-line, star-delta and reversing motor starters, 4–20 mA loop (2- and 4-wire, with loop resistance check), NPN/PNP sensor wiring, 2/3/4-wire RTD wiring, consumer unit / distribution board, linear power supply (ripple and regulator dissipation), transistor relay driver with flyback diode, and an earth fault loop (Zs) check.

An **Aerodynamics** mode has:

- **Atmosphere & airspeed**: ISA atmosphere with temperature deviation and density altitude, IAS/CAS ↔ EAS ↔ TAS ↔ Mach converter (compressible), Reynolds number with flat-plate skin friction, and pitot / wind-tunnel speed from a measured pressure difference.
- **One shared wing**: the **Your wing** card (Wings tab) and the Shapes & layout designer edit the same wing: planform, span, root chord, taper, sweep, aerofoil (NACA 2412, 4412, 23015, 0012, Clark Y, Eppler 387, MH 60 reflex, Selig S1223, flat plate) and washout. Lift and drag, the lift curve, stall, V–n and climb cards follow it while **Use my wing** is ticked (untick to type your own values), and Systems › Mass & balance can take its MAC.
- **Wings, lift & drag**: your wing with an animated planform (area, aspect ratio, MAC and its position, sweep, Oswald factor, lift slope, wing CLmax, zero-lift angle), lift and drag in level flight with the drag-against-speed curve and minimum-drag and minimum-power speeds, the finite-wing lift curve (aspect ratio, sweep, Mach), and drag of common shapes.
- **Shapes & layout**: a wing layout designer (rectangular, tapered, elliptical, high aspect ratio, swept, forward swept, delta, cranked delta, ogee, flying wing; span, chord, taper, sweep, dihedral, gull and polyhedral styles, wing position) with animated top and front views, area, MAC, Oswald factor, lift slope and effective dihedral; a tap-to-explore gallery of planforms, dihedral and wing positions, tails, wing tips and stealth shaping (planform alignment, faceting, sawtooth edges, chines, canted fins, serrated edges, hidden fan faces); and a radar cross-section card (reflection diagram, range ∝ RCS^¼).
- **Propellers & thrust**: electric ducted fan (EDF) calculator with an animated duct cutaway and spinning front view (thrust, efflux speed, FSA, inlet area, current, thrust against airspeed, typical fan sizes), propeller thrust, power, efficiency, tip Mach and pitch speed from CT/CP; multirotor hover power, current, flight time and thrust-to-weight; jet / ducted-fan momentum thrust and propulsive efficiency; rocket Isp, burn time and Δv.
- **Performance**: stall, take-off and landing speeds and ground rolls, turn performance with a force diagram, V–n manoeuvre envelope by category, climb and glide (power required and available), and range and endurance (electric, propeller, jet).
- Reference (aero formulas, drone and fixed-wing fault finding, ISA table, typical values) and a glossary of 146 aerodynamics terms.

A **Systems** mode sizes the energy, power and weight of drones, aircraft, cars and UGVs (metric first, imperial in the small print):

- **Batteries**: pack builder for LiPo, LiHV, Li-ion (energy or power cells), LiFePO₄, NiMH and lead-acid. Gives voltage, Wh, mass, volume, pack resistance, current for a power load, voltage sag, heat, runtime and C-rate checks, and the airline limit (100 / 160 Wh). Also an animated S×P cell drawing, discharge curves at rest and under load, charging time and charger power, and a chemistry table.
- **Engines & fuel**: fuel flow from BSFC with a part-load model, for glow, two- and four-stroke, Wankel, aircraft piston, aero diesel, car petrol and diesel, turboprop and generator engines. Shows kg/h, L/h, US gal/h, thermal efficiency, endurance and CO₂. Also engine and fuel mass, turbine fuel flow from TSFC (model jets in mL/min), and fuel and engine tables.
- **Hybrid & fuel cells**: battery vs engine-generator vs hydrogen fuel cell mass against duration, with the crossover times. Also series hybrid sizing (generator for cruise, buffer battery for peaks, compared with all-battery), and fuel cell and hydrogen tank sizing (350/700 bar, liquid, metal hydride; water and heat produced).
- **Power budget**: editable load list with duty cycles and presets (quadcopter, fixed-wing UAV, light aircraft avionics, car 12 V, UGV). Gives peak, average and hotel load, energy and the battery to fit. Also two-wire voltage drop with the smallest wire for 3%, linear vs switching regulator losses, and supercapacitor hold-up.
- **Mass & balance**: component list with groups, arms and burn-off items. For aircraft it gives CG in % MAC with limits (MAC can be taken from your wing); for multirotors, the CG offset; for cars and UGVs, the axle split. Includes a nose-to-tail position chart (one row per item, dot size by mass, MAC and CG limits shaded, CG line), a mass-by-group bar and a CG burn-off chart. Designs can be saved under a name and printed as a weight report, and there is a gross-mass first guess from the empty-mass fraction.
- **Mission & range**: segment-by-segment mission planner for multirotor, fixed-wing or ground vehicles on battery or fuel (take-off, climb, cruise, loiter, hover, descent, drive, idle, fixed power). It pulls the hotel load from the power budget and the pack from Batteries. It shows a table and bars per segment and the battery needed with reserve, iterated for its own weight. Also road load and range for cars and UGVs: Crr and CdA presets, Wh/km or L/100 km and mpg, and a power-against-speed chart.
- Reference (systems formulas, battery, engine, electrical, balance and mission fault finding, chemistry, fuel, engine and rolling-resistance tables) and a glossary of 83 systems terms.

Each section also has a **Reference** tab (the black book pages):

- **Formula book**: 193 formulas by topic (stress, beams, torsion, buckling, pressure vessels, fasteners, springs, thermal, dynamics, gears, fluids, machining, electrical, composites) with a copy button.
- **Mechanical**: thread and tap-drill charts (metric coarse/fine, UNC/UNF, BSP/NPT, number and letter drills), standard parts (keys, circlips, bearings, AS568 and metric O-rings, preferred numbers), stock and sheet gauges, ISO 2768 general tolerances, surface finish (Ra/Rz/N grades by process), steel, stainless and aluminium equivalents with Al tempers, how to read a drawing (line types, first/third angle projection, a feature control frame explained), fastener installation (rivet, insert) and machining faults.
- **Composite**: moisture and temperature in bonding (dew-point check, hot/wet Tg margin, cold-cure slow-down; every bonding fault also lists its moisture and temperature causes), stacking-notation decoder ([0/±45/90]2s expanded, with symmetry and balance checks), warp clock, vacuum bag stack, typical autoclave cure cycle and composite defect fault finding (porosity, dry spots, delamination, wrinkles…).
- **Electrical**: protection devices (fuse classes, MCB curves B/C/D), IP and NEMA ratings, cable colour codes (harmonised, old UK, US), resistor and capacitor marking decoder (including EIA-96 and SMD), connector pinouts and electrical fault finding.
- **Galvanic compatibility** for metals and carbon fibre (anodic index difference against the environment), in Mechanical and Composite.
- **Quick conversions** at the top of the Units tab.

Each section has a **Glossary** tab (741 terms, including 141 drawing symbols drawn in place: GD&T, surface texture, welding, general drawing, electrical, fluid power and composite ply symbols; composite, mechanical and electrical terms and abbreviations such as OML, IML, CPT, GD&T, MMC, SSR, RCD, plus general engineering and quality terms such as RCA, ECO, ECR, NCR, FAI, FMEA and 8D), searchable and filterable by topic. Abbreviations in the section's pages are underlined with dots: tap one for its meaning in that field.

The **Sketch** button opens a full-screen sketch pad for rough sketches with a finger or Apple Pencil (pressure-sensitive pen, highlighter, lines, arrows, boxes, circles, text, eraser, move and resize, undo and redo, grid, dot or isometric paper). Every graph and diagram has a **✎ Sketch** button and every formula a ✎ button that copies it onto the page to annotate. Sketches save automatically on the device and export as PNG.

**My book** (the Book button) is your own layer on top: tap ☆ on any card to make it a favourite or ✎ to pin a note to it; keep free notes, your own glossary terms (they show in the glossary and as tap-to-explain abbreviations) and your own values table (company materials, settings, part numbers, all searchable); fill in **8D**, **5 Whys** and **fishbone** quality records on the iPad; print your favourites as one reference sheet or print a quality record (or save either as a PDF). It stays on the device; export and import it as a file to back it up.

Across the app: **search** (⌘K or the magnifier) finds any tab, calculator, material, adhesive or resin; **Jobs** saves every input under a name, reopens it later, exports or imports it as a file and prints the current page (or saves it as a PDF); the **in** button shows imperial equivalents under metric inputs and results; tap a calculator card's title to collapse it. Swipe left or right on a page to move between tabs; when space is short the tab bar shows short names for the other tabs and keeps the selected one in full. **Data** opens the register of how each data set was checked (verified, sourced, partly verified, not verified, typical values or model). If a script fails or a tab draws nothing, a banner says so instead of leaving a blank page.

Mechanical values were checked against RS Components documents on docs.rs-online.com: properties that match an RS document are tagged **RS** and link to it in the detail sheet; the rest come from the standard named. The bolt toolkit also shows the Bosch reference torque table (μ 0.12) hosted by RS next to the VDI 2230 calculation.

Reference tables, formulas and fault-finding guides are generated by `scripts/build_reference.py`, `scripts/build_formulas.py` and `scripts/build_troubleshoot.py`; they are compiled from the standards named but not yet checked against the documents (see Data checks).

Every value lives in `data/*.json` with its source document, revision and test conditions.
Supplier data is typical, not design allowables: confirm against current data sheets before design use.

## Use it on the iPad
1. On GitHub: Settings → Pages → Build and deployment → Source "Deploy from a branch", pick this branch and `/ (root)`.
2. Open the Pages URL in Safari, then Share → Add to Home Screen. It opens full screen and works offline.

No build step and no dependencies: `index.html`, `styles.css`, `app.js`, `sw.js` and the JSON data.
To try it locally: `python3 -m http.server` in this folder and open http://localhost:8000.
After changing files, run `python3 scripts/bump.py`: it bumps `VERSION` in `sw.js` and stamps `?v=N` on every script and stylesheet so installed iPads load the new files together (the version shows next to the title).

Checks: `NODE_PATH=$(npm root -g) node tests/check.js` (unit factors and calculator results against hand values, needs Playwright) and `python3 scripts/check_curves.py` (adhesive curve values against the local data-sheet text).
