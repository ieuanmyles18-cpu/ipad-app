#!/usr/bin/env python3
"""Build data/fasteners.json and data/materials.json for the Mechanical mode.

Fastener values are the minimum properties in ISO 898-1 (carbon and alloy steel),
ISO 3506-1 (stainless) and ASTM F468 (non-ferrous). Material values are minimum
or typical properties for the standard designation named in each record. They
were compiled from those standards and from typical supplier data, not
transcribed from a document stored with this app: check them against the
current standard or the supplier's certificate before design use.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "data"

def P(v, unit, cond, est=False, basis=None):
    p = {"value": v, "unit": unit, "conditions": cond}
    if est:
        p.update(estimate=True, confidence="generic", basis=basis or cond)
    return p

CORR = {1: "uncoated carbon or alloy steel: rusts without plating or coating",
        2: "poor: needs anodising or a sealant in damp air",
        3: "fair: good in dry or indoor air, protect outdoors",
        4: "good: indoor and normal outdoor air",
        5: "excellent: marine and chemical exposure"}

fast = []
def F(id, name, group, std, rm, rp, rpKind, el, elCond, corr, rho, sp=None, notes="", el_est=False):
    props = {
        "tensile_MPa": P(rm, "MPa", f"Minimum tensile strength Rm, {std}"),
        "yield_MPa": P(rp, "MPa", f"Minimum {rpKind}, {std}"),
        "elongation_pct": P(el, "%", elCond, est=el_est),
        "corrosion": P(corr, "rating 1–5", f"Qualitative rating: {CORR[corr]}. Coatings and galvanic contact change this."),
        "density_gcc": P(rho, "g/cm³", "Typical density of the alloy"),
    }
    if sp:
        props["proof_MPa"] = P(sp, "MPa", f"Proof stress Sp, {std}")
    fast.append({"id": id, "name": name, "group": group, "standard": std, "properties": props, "notes": notes})

F("iso-4.6", "Steel class 4.6", "Carbon steel", "ISO 898-1", 400, 240, "lower yield strength ReL", 22, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 225,
  "Low-carbon general-purpose bolts and studs.")
F("iso-5.6", "Steel class 5.6", "Carbon steel", "ISO 898-1", 500, 300, "lower yield strength ReL", 20, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 280)
F("iso-8.8", "Steel class 8.8", "Alloy steel", "ISO 898-1 (d ≤ 16 mm)", 800, 640, "0.2% proof strength Rp0.2", 12, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 580,
  "Quenched and tempered: the default structural and machine bolt. Above M16: Rm 830, Rp0.2 660, Sp 600 MPa.")
F("iso-10.9", "Steel class 10.9", "Alloy steel", "ISO 898-1", 1040, 940, "0.2% proof strength Rp0.2", 9, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 830,
  "High-strength preloaded joints. Zinc electroplating risks hydrogen embrittlement: prefer zinc flake coatings.")
F("iso-12.9", "Steel class 12.9", "Alloy steel", "ISO 898-1", 1220, 1100, "0.2% proof strength Rp0.2", 8, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 970,
  "Socket head cap screws. Sensitive to hydrogen embrittlement and stress corrosion: avoid electroplating.")
F("iso-a2-50", "Stainless A2-50", "Stainless steel", "ISO 3506-1", 500, 210, "0.2% proof strength Rp0.2", 40, "ISO 3506-1 gives 0.6d (mm) on the bolt, not a percentage; typical for annealed 304", 4, 7.9, None,
  "Austenitic 304-type, annealed (soft). Non-magnetic; good in normal air.", el_est=True)
F("iso-a2-70", "Stainless A2-70", "Stainless steel", "ISO 3506-1", 700, 450, "0.2% proof strength Rp0.2", 25, "ISO 3506-1 gives 0.4d (mm) on the bolt, not a percentage; typical for cold-worked 304", 4, 7.9, None,
  "The usual stainless bolt. Prone to galling: use anti-seize on stainless nuts.", el_est=True)
F("iso-a4-70", "Stainless A4-70", "Stainless steel", "ISO 3506-1", 700, 450, "0.2% proof strength Rp0.2", 25, "ISO 3506-1 gives 0.4d (mm) on the bolt, not a percentage; typical for cold-worked 316", 5, 8.0, None,
  "Molybdenum 316-type: for marine, chloride and food environments.", el_est=True)
F("iso-a4-80", "Stainless A4-80", "Stainless steel", "ISO 3506-1", 800, 600, "0.2% proof strength Rp0.2", 20, "ISO 3506-1 gives 0.3d (mm) on the bolt, not a percentage; typical for strain-hardened 316", 5, 8.0, None,
  "Highest standard strength for A4 stainless.", el_est=True)
F("f468-ti5", "Titanium Grade 5 (Ti-6Al-4V)", "Titanium", "ASTM F468", 896, 827, "0.2% yield strength", 10, "Minimum elongation, ASTM F468", 5, 4.43, None,
  "Aerospace and racing. 45% lighter than steel; avoid contact with aluminium in wet conditions without insulation.")
F("f468-2024", "Aluminium 2024-T4", "Aluminium", "ASTM F468", 427, 276, "0.2% yield strength", 10, "Typical elongation for 2024-T4 bar (not stated here from F468)", 2, 2.78, None,
  "Light but low corrosion resistance: anodise. Avoid in preloaded joints with steel nuts at high temperature (creep).", el_est=True)
F("f468-7075", "Aluminium 7075-T73", "Aluminium", "ASTM F468", 469, 386, "0.2% yield strength", 8, "Typical elongation for 7075-T73 bar (not stated here from F468)", 3, 2.81, None,
  "Over-aged T73 temper resists stress corrosion cracking better than T6.", el_est=True)

(ROOT / "fasteners.json").write_text(json.dumps({
    "_about": "Fastener materials and property classes. Strengths are the standard minimum values; corrosion is a qualitative 1–5 rating. Compiled from the standards named; verify before design use.",
    "items": fast}, indent=1, ensure_ascii=False) + "\n")

mats = []
def M(id, name, group, std, ys, ysKind, uts, e, rho, el, tmax, tmaxNote, notes=""):
    mats.append({"id": id, "name": name, "group": group, "standard": std, "notes": notes, "properties": {
        "yield_MPa": P(ys, "MPa", f"{ysKind} ({std})"),
        "tensile_MPa": P(uts, "MPa", f"Tensile strength ({std})"),
        "modulus_GPa": P(e, "GPa", "Typical Young's modulus"),
        "density_gcc": P(rho, "g/cm³", "Typical density"),
        "elongation_pct": P(el, "%", f"Elongation at break ({std})"),
        "tmax_C": P(tmax, "°C", tmaxNote),
    }})

M("s275", "S275JR structural steel", "Steel", "EN 10025-2, t ≤ 16 mm, minimum", 275, "Upper yield ReH", 410, 210, 7.85, 23, 350, "Approximate: structural strength falls off above about 350 °C", "Weldable general structural steel.")
M("s355", "S355J2 structural steel", "Steel", "EN 10025-2, t ≤ 16 mm, minimum", 355, "Upper yield ReH", 470, 210, 7.85, 22, 350, "Approximate: structural strength falls off above about 350 °C", "Higher-strength weldable structural steel.")
M("c45", "C45 / EN8 (normalised)", "Steel", "EN 10083-2 +N, typical", 340, "Yield", 620, 210, 7.85, 14, 350, "Approximate", "Medium-carbon shafting steel; can be induction hardened.")
M("42crmo4", "42CrMo4 / EN19 (Q&T)", "Steel", "EN 10083-3 +QT, 16–40 mm, minimum", 750, "Yield Re", 1000, 210, 7.85, 11, 400, "Approximate: keep below the tempering temperature", "High-tensile alloy steel for shafts, gears and studs.")
M("34crnimo6", "34CrNiMo6 / EN24T (Q&T)", "Steel", "EN 10083-3 +QT, 16–40 mm, minimum", 900, "Yield Re", 1100, 210, 7.85, 10, 400, "Approximate: keep below the tempering temperature", "Tough high-strength alloy steel for heavily loaded parts.")
M("1.4301", "1.4301 / 304 stainless (annealed)", "Stainless steel", "EN 10088-2, cold-rolled strip, minimum", 230, "0.2% proof Rp0.2", 540, 200, 7.9, 45, 800, "Approximate oxidation limit in air; strength is much lower when hot", "General-purpose austenitic stainless.")
M("1.4404", "1.4404 / 316L stainless (annealed)", "Stainless steel", "EN 10088-2, cold-rolled strip, minimum", 240, "0.2% proof Rp0.2", 530, 200, 8.0, 40, 800, "Approximate oxidation limit in air; strength is much lower when hot", "Molybdenum grade for marine and chemical use.")
M("6082-t6", "Aluminium 6082-T6", "Aluminium", "EN 755-2 extrusion, minimum", 260, "0.2% proof Rp0.2", 310, 70, 2.70, 10, 150, "Approximate: T6 tempers lose strength with long exposure above about 150 °C", "Common structural extrusion and machining alloy in Europe.")
M("6061-t6", "Aluminium 6061-T6", "Aluminium", "EN 485-2 sheet, minimum", 240, "0.2% proof Rp0.2", 290, 69, 2.70, 10, 150, "Approximate: T6 tempers lose strength with long exposure above about 150 °C", "General machining and structural alloy.")
M("7075-t6", "Aluminium 7075-T6", "Aluminium", "typical sheet and plate values", 500, "0.2% proof Rp0.2", 570, 72, 2.81, 11, 120, "Approximate", "High-strength aerospace alloy; not weldable; susceptible to stress corrosion in T6.")
M("2024-t3", "Aluminium 2024-T3", "Aluminium", "typical sheet values", 345, "0.2% proof Rp0.2", 485, 73, 2.78, 18, 120, "Approximate", "Fatigue-resistant aircraft skin alloy; poor corrosion resistance unless clad.")
M("5083-h111", "Aluminium 5083-H111", "Aluminium", "EN 485-2, minimum", 125, "0.2% proof Rp0.2", 275, 71, 2.66, 16, 65, "Approximate: Mg above 3% risks sensitisation with long exposure above 65 °C", "Marine plate; weldable.")
M("ti64", "Ti-6Al-4V (Grade 5, annealed)", "Titanium", "typical annealed bar values", 880, "0.2% proof Rp0.2", 950, 114, 4.43, 14, 350, "Approximate long-term limit", "Highest strength-to-weight of the common metals; expensive to machine.")
M("cw614n", "Brass CW614N (CuZn39Pb3)", "Copper alloy", "typical R430 bar values", 250, "0.2% proof Rp0.2", 430, 97, 8.47, 12, 200, "Approximate", "Free-machining brass for turned parts and fittings.")
M("gjl250", "Grey iron EN-GJL-250", "Cast iron", "EN 1561, minimum", 165, "0.1% proof (no clear yield)", 250, 110, 7.2, 0.5, 350, "Approximate", "Damps vibration; brittle: compressive strength about 3–4× tensile.")
M("gjs400", "Ductile iron EN-GJS-400-15", "Cast iron", "EN 1563, minimum", 250, "0.2% proof Rp0.2", 400, 169, 7.1, 15, 350, "Approximate", "Spheroidal-graphite iron: castable and ductile.")
M("pa66", "Nylon PA66 (dry)", "Plastic", "typical unfilled grade", 85, "Yield", 85, 3.0, 1.14, 40, 100, "Approximate continuous use", "Absorbs up to about 2.5% water in normal air, which lowers strength and stiffness and grows parts.")
M("pa66gf30", "Nylon PA66-GF30 (dry)", "Plastic", "typical 30% glass-filled grade", 180, "Tensile strength (no yield)", 180, 9.5, 1.36, 3, 120, "Approximate continuous use", "Glass fibre roughly triples stiffness; properties are lower across the flow direction.")
M("pom", "Acetal POM-C", "Plastic", "typical copolymer grade", 65, "Yield", 65, 2.8, 1.41, 30, 100, "Approximate continuous use", "Stiff, low-friction, dimensionally stable: gears, bushes, rollers.")
M("peek", "PEEK (unfilled)", "Plastic", "typical unfilled grade", 100, "Yield", 100, 3.8, 1.30, 40, 250, "Approximate continuous use", "High-temperature, chemical-resistant engineering polymer.")
M("uhmwpe", "UHMW-PE", "Plastic", "typical grade", 20, "Yield", 40, 0.7, 0.93, 350, 80, "Approximate continuous use", "Very low friction and wear; creeps under load.")
M("ptfe", "PTFE (virgin)", "Plastic", "typical grade", 10, "Yield (approximate)", 25, 0.5, 2.17, 300, 260, "Approximate continuous use", "Lowest friction, near-universal chemical resistance; creeps (cold flow).")
M("pc", "Polycarbonate", "Plastic", "typical grade", 62, "Yield", 65, 2.35, 1.20, 110, 115, "Approximate continuous use", "Transparent and very impact resistant; sensitive to some solvents.")
M("abs", "ABS", "Plastic", "typical grade", 42, "Yield", 44, 2.3, 1.05, 20, 80, "Approximate continuous use", "Easy to mould and machine; housings.")

(ROOT / "materials.json").write_text(json.dumps({
    "_about": "Engineering materials for mechanical design. Metal strengths are minimum values from the standard named where stated, otherwise typical; plastics are typical unfilled-grade values that vary by supplier. Verify before design use.",
    "items": mats}, indent=1, ensure_ascii=False) + "\n")
print(len(fast), "fasteners,", len(mats), "materials")
