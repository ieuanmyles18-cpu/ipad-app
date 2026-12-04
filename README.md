# Engineering Material Selector

A dark-themed web app (opens on Composite → Tooling fits) for composite and mechanical engineers, made for the iPad (works on any browser).

- **Adhesives**: compare up to three structural adhesives (3M Scotch-Weld, Huntsman Araldite, Henkel Loctite, including cyanoacrylates) on a
  pentagon of lap shear, peel, elongation, cure speed and heat resistance (Tg); rank them by your own priorities.
- **Adhesive info sheets** (the ⓘ button) now include graphs where the data exists:
  - Cure speed against temperature, from the data sheet table for Araldite 2011, 2012, 2014-2, 2021-1 and 2031-1. Other 2-part adhesives get a dashed estimate from their room-temperature handling time, with the data-sheet point marked.
  - Lap shear against test temperature (3M selection-guide points), or hot strength retention for cyanoacrylates.
  - Tensile stress–strain for 13 adhesives with bulk tensile data (data/adhesive_curves.json), drawn through the data-sheet points.
  Material info sheets in Mechanical show an idealised stress–strain curve from yield, tensile strength, modulus and elongation.
- **Ply builder**: stack Toray and SHD prepreg plies at any angle; get cured thickness, areal mass, in-plane and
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
- **Units**: unit converter (length, force, torque, stress, mass, areal mass, energy, power, CTE, temperature) and approximate hardness conversion for steels (HV, HB, HRC, tensile strength).

An **Electrical** mode has:

- **Basics**: Ohm's law and power from any two values, series and parallel networks, voltage divider (with the nearest E-series resistor pair), E6–E96 standard values with the colour code, RC/RL time constants, cut-off, LC resonance and reactance.
- **Heating elements**: resistive element design from supply voltage and power for NiCr, FeCrAl, Constantan, nickel, stainless, copper, tungsten and carbon-fibre tow: hot and cold resistance, length, surface load, switch-on current, heated-area power density, a wire-diameter table and a wiring diagram (AC or DC; switch, thermostat or SSR + PID; over-temperature cut-out) with first-estimate fuse, cable and SSR ratings.
- **Wire & cable**: cable size from current rating (BS 7671 Table 4D1A methods A/B/C, ambient and grouping factors) and voltage drop; AWG/mm²/diameter conversion with resistance and Onderdonk fusing current; IPC-2221 PCB trace width.
- **Power**: single and three-phase P/S/Q, motor full-load and starting current, power factor correction capacitors, energy and running cost.
- **Sensors & DC**: thermocouple mV ↔ °C (types K, J, T, N, E) with cold-junction compensation and colour codes, Pt100/Pt1000 RTDs with tolerance classes and lead error, and battery pack runtime and charging.
- **Diagrams**: three-phase heater bank (star or delta), direct-on-line motor starter with emergency stop, and an earth fault loop (Zs) check.

Across the app: **search** (⌘K or the magnifier) finds any tab, calculator, material, adhesive or resin; **Jobs** saves every input under a name, reopens it later, exports or imports it as a file and prints the current page (or saves it as a PDF); the **in** button shows imperial equivalents under metric inputs and results; tap a calculator card's title to collapse it.

Mechanical values were checked against RS Components documents on docs.rs-online.com: properties that match an RS document are tagged **RS** and link to it in the detail sheet; the rest come from the standard named. The bolt toolkit also shows the Bosch reference torque table (μ 0.12) hosted by RS next to the VDI 2230 calculation.

Every value lives in `data/*.json` with its source document, revision and test conditions.
Supplier data is typical, not design allowables: confirm against current data sheets before design use.

## Use it on the iPad
1. On GitHub: Settings → Pages → Build and deployment → Source "Deploy from a branch", pick this branch and `/ (root)`.
2. Open the Pages URL in Safari, then Share → Add to Home Screen. It opens full screen and works offline.

No build step and no dependencies: `index.html`, `styles.css`, `app.js`, `sw.js` and the JSON data.
To try it locally: `python3 -m http.server` in this folder and open http://localhost:8000.
After changing files, bump `VERSION` in `sw.js` so installed copies refresh.
