# Engineering Material Selector

A dark-themed web app (opens on Composite → Tooling fits) for composite and mechanical engineers, made for the iPad (works on any browser).

- **Adhesives**: compare up to three structural adhesives (3M Scotch-Weld, Huntsman Araldite, Henkel Loctite, including cyanoacrylates) on a
  pentagon of lap shear, peel, elongation, cure speed and heat resistance (Tg); rank them by your own priorities.
- **Ply builder**: stack Toray and SHD prepreg plies at any angle; get cured thickness, areal mass, in-plane and
  flexural stiffness (classical lamination theory) and first-ply failure under your loads (Tsai-Wu or max stress).
- **Prepregs & resins**: ply material data plus SHD and Delta Preg resin-system catalogues.
- **Tooling fits**: thermal expansion between room temperature and cure for a bush bonded into a composite tool (pin clearance in the bore, bondline strain, adhesive Tg against the tool temperature) and for a pin in a machined hole (any pin and hole material, oval holes in directional layups), plus datum pin spacing, slot length and tool scale factor. Laminate CTE comes from the Ply builder layup (micromechanics + CLT, marked as an estimate).

A **Composite / Mechanical / Electrical** switch at the top changes the tabs. Mechanical has:

- **Fasteners**: pentagon comparison of bolt grades (ISO 898-1, ISO 3506-1, ASTM F468) and loads by size.
- **Materials**: pentagon comparison of steels, stainless, aluminium, titanium, copper alloys, cast irons and plastics.
- **Toolkit**: thread dimensions and hardware (metric coarse/fine, UNC/UNF) with a dimensioned drawing of the bolt, clearance or counterbored hole and tapped hole, ISO 286 fits with a shaft-in-hole drawing and the fit at temperature (hole and shaft materials, press-fit pressure, holding torque and hub stress), bolt preload and torque (VDI 2230) and slip-resistant joints (EN 1993-1-8).

An **Electrical** mode has:

- **Basics**: Ohm's law and power from any two values, series and parallel networks, voltage divider (with the nearest E-series resistor pair), E6–E96 standard values with the colour code, RC/RL time constants, cut-off, LC resonance and reactance.
- **Heating elements**: resistive element design from supply voltage and power for NiCr, FeCrAl, Constantan, nickel, stainless, copper, tungsten and carbon-fibre tow: hot and cold resistance, length, surface load, switch-on current, heated-area power density, a wire-diameter table and a wiring diagram (AC or DC; switch, thermostat or SSR + PID; over-temperature cut-out) with first-estimate fuse, cable and SSR ratings.
- **Wire & cable**: cable size from current rating (BS 7671 Table 4D1A methods A/B/C, ambient and grouping factors) and voltage drop; AWG/mm²/diameter conversion with resistance and Onderdonk fusing current; IPC-2221 PCB trace width.
- **Power**: single and three-phase P/S/Q, motor full-load and starting current, power factor correction capacitors, energy and running cost.

Mechanical values were checked against RS Components documents on docs.rs-online.com: properties that match an RS document are tagged **RS** and link to it in the detail sheet; the rest come from the standard named. The bolt toolkit also shows the Bosch reference torque table (μ 0.12) hosted by RS next to the VDI 2230 calculation.

Every value lives in `data/*.json` with its source document, revision and test conditions.
Supplier data is typical, not design allowables: confirm against current data sheets before design use.

## Use it on the iPad
1. On GitHub: Settings → Pages → Build and deployment → Source "Deploy from a branch", pick this branch and `/ (root)`.
2. Open the Pages URL in Safari, then Share → Add to Home Screen. It opens full screen and works offline.

No build step and no dependencies: `index.html`, `styles.css`, `app.js`, `sw.js` and the JSON data.
To try it locally: `python3 -m http.server` in this folder and open http://localhost:8000.
After changing files, bump `VERSION` in `sw.js` so installed copies refresh.
