#!/usr/bin/env python3
"""Build data/fasteners.json and data/materials.json for the Mechanical mode.

Fastener values are the minimum properties in ISO 898-1 (carbon and alloy steel),
ISO 3506-1 (stainless) and ASTM F468 (non-ferrous). Material values are minimum
or typical properties for the standard designation named in each record. They
were compiled from those standards and from typical supplier data, then checked
against RS Components documents (SOURCES below): a property with "source" matches
that RS document, others could not be found in one. Check against the current
standard or the supplier's certificate before design use.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "data"

def P(v, unit, cond, est=False, basis=None, src=None):
    p = {"value": v, "unit": unit, "conditions": cond}
    if src:
        p["source"] = src
    if est:
        p.update(estimate=True, confidence="generic", basis=basis or cond)
    return p

# RS Components documents the values were checked against (hosted on docs.rs-online.com).
# Properties carrying "source" match the RS document; the rest are from the named standard
# and could not be found in an RS document.
RS = "https://docs.rs-online.com/"
SOURCES = {
    "rs-shcs": {"title": "RS PRO high tensile steel black hexagon socket cap screws, grade 12.9 (compares 8.8)", "url": RS + "8ca6/0900766b813696a1.pdf"},
    "rs-shcs-std": {"title": "Socket head cap screws class 12.9 product standard (ISO 4762, ISO 898-1)", "url": RS + "85bc/0900766b8144b83c.pdf"},
    "rs-fischer": {"title": "fischer fixings technical handbook: anchor rod minimum ultimate loads, 5.8 and A4-70", "url": RS + "5036/0900766b8002f01a.pdf"},
    "rs-din931": {"title": "Hexagon head bolt DIN 931 grade 8.8 BZP datasheet", "url": RS + "876d/A700000007030074.pdf"},
    "rs-fastener-guide": {"title": "RS PRO fasteners selection guide (A2 = 304, A4 = 316)", "url": RS + "3d85/0900766b816b073d.pdf"},
    "rs-al-table": {"title": "RS aluminium technical data: typical characteristics and BS EN 755-2 mechanical properties", "url": RS + "8552/0900766b8157f5e0.pdf"},
    "rs-6082": {"title": "RS PRO 6082-T6 aluminium flat bar datasheet (stock 124-3633)", "url": RS + "44a5/0900766b8153e7b5.pdf"},
    "rs-ti64": {"title": "RS PRO titanium grade 5 AMS 4911 sheet (stock 085-1487)", "url": RS + "cf49/A700000015817771.pdf"},
    "rs-peek": {"title": "RS PRO PEEK unfilled natural rod datasheet (stock 514-776)", "url": RS + "39d0/0900766b8157f66a.pdf"},
    "rs-pomh": {"title": "RS PRO POM-H black plate (DuPont Delrin) datasheet (stock 197-4441)", "url": RS + "508b/A700000008781619.pdf"},
    "rs-pomc": {"title": "RS PRO red acetal rod datasheet (stock 511-9187)", "url": RS + "d05e/0900766b81580d5f.pdf"},
    "rs-pa66": {"title": "RS PRO white nylon 66 rod datasheet (stock 770-068)", "url": RS + "5473/0900766b8150d880.pdf"},
    "rs-pa6": {"title": "RS PRO natural cast nylon 6 rod datasheet (stock 184-7080)", "url": RS + "7743/0900766b8157ff3b.pdf"},
    "rs-torque": {"title": "Bosch reference tightening torques for DIN 267 bolts, μ 0.12 (manual on RS, p. 11)", "url": RS + "5dcc/0900766b81002e0d.pdf"},
}

CORR = {1: "uncoated carbon or alloy steel: rusts without plating or coating",
        2: "poor: needs anodising or a sealant in damp air",
        3: "fair: good in dry or indoor air, protect outdoors",
        4: "good: indoor and normal outdoor air",
        5: "excellent: marine and chemical exposure"}

fast = []
def F(id, name, group, std, rm, rp, rpKind, el, elCond, corr, rho, sp=None, notes="", el_est=False, rs=None):
    rs = rs or {}
    def note(k, base):
        return base + (f". RS: {rs[k][1]}" if k in rs else ". Not found in an RS document: value from the standard")
    props = {
        "tensile_MPa": P(rm, "MPa", note("tensile_MPa", f"Minimum tensile strength Rm, {std}"), src=rs.get("tensile_MPa", [None])[0]),
        "yield_MPa": P(rp, "MPa", note("yield_MPa", f"Minimum {rpKind}, {std}"), src=rs.get("yield_MPa", [None])[0]),
        "elongation_pct": P(el, "%", elCond, est=el_est),
        "corrosion": P(corr, "rating 1–5", f"Qualitative rating: {CORR[corr]}. Coatings and galvanic contact change this." + (" RS: " + rs["corrosion"][1] if "corrosion" in rs else ""), src=rs.get("corrosion", [None])[0]),
        "density_gcc": P(rho, "g/cm³", "Typical density of the alloy"),
    }
    if sp:
        props["proof_MPa"] = P(sp, "MPa", note("proof_MPa", f"Proof stress Sp, {std}"), src=rs.get("proof_MPa", [None])[0])
    fast.append({"id": id, "name": name, "group": group, "standard": std, "properties": props, "notes": notes})

F("iso-4.6", "Steel class 4.6", "Carbon steel", "ISO 898-1", 400, 240, "lower yield strength ReL", 22, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 225,
  "Low-carbon general-purpose bolts and studs.")

F("iso-5.6", "Steel class 5.6", "Carbon steel", "ISO 898-1", 500, 300, "lower yield strength ReL", 20, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 280,
  rs={"tensile_MPa": ["rs-fischer", "fischer minimum ultimate loads for class 5.8 rods (same 500 MPa Rm) are 500 MPa × stress area: M8 18.3 kN, M12 42.2 kN, M20 122.5 kN"]})
F("iso-8.8", "Steel class 8.8", "Alloy steel", "ISO 898-1 (d ≤ 16 mm)", 800, 640, "0.2% proof strength Rp0.2", 12, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 580,
  "Quenched and tempered: the default structural and machine bolt. Above M16: Rm 830, Rp0.2 660, Sp 600 MPa. RS screw brochure: heat treated to HRC 22–32.",
  rs={"tensile_MPa": ["rs-shcs", "800 MPa tensile strength for grade 8.8"], "yield_MPa": ["rs-shcs", "640–660 MPa yield depending on size"],
      "proof_MPa": ["rs-shcs", "580–600 MPa proof load depending on size"]})
F("iso-10.9", "Steel class 10.9", "Alloy steel", "ISO 898-1", 1040, 940, "0.2% proof strength Rp0.2", 9, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 830,
  "High-strength preloaded joints. Zinc electroplating risks hydrogen embrittlement: prefer zinc flake coatings.")
F("iso-12.9", "Steel class 12.9", "Alloy steel", "ISO 898-1", 1220, 1100, "0.2% proof strength Rp0.2", 8, "Minimum elongation after fracture A, ISO 898-1", 1, 7.85, 970,
  "Socket head cap screws. Sensitive to hydrogen embrittlement and stress corrosion: avoid electroplating.",
  rs={"tensile_MPa": ["rs-shcs", "states 1,200 MPa; the ISO 898-1 minimum of 1,220 MPa is kept here"], "yield_MPa": ["rs-shcs", "1,100 MPa yield strength"],
      "proof_MPa": ["rs-shcs", "970 MPa proof load"]})
F("iso-a2-50", "Stainless A2-50", "Stainless steel", "ISO 3506-1", 500, 210, "0.2% proof strength Rp0.2", 40, "ISO 3506-1 gives 0.6d (mm) on the bolt, not a percentage; typical for annealed 304", 4, 7.9, None,
  "Austenitic 304-type, annealed (soft). Non-magnetic; good in normal air.", el_est=True)
F("iso-a2-70", "Stainless A2-70", "Stainless steel", "ISO 3506-1", 700, 450, "0.2% proof strength Rp0.2", 25, "ISO 3506-1 gives 0.4d (mm) on the bolt, not a percentage; typical for cold-worked 304", 4, 7.9, None,
  "The usual stainless bolt. Prone to galling: use anti-seize on stainless nuts.", el_est=True,
  rs={"corrosion": ["rs-fastener-guide", "A2 is 304 stainless; A4 has higher corrosion resistance"]})
F("iso-a4-70", "Stainless A4-70", "Stainless steel", "ISO 3506-1", 700, 450, "0.2% proof strength Rp0.2", 25, "ISO 3506-1 gives 0.4d (mm) on the bolt, not a percentage; typical for cold-worked 316", 5, 8.0, None,
  "Molybdenum 316-type: for marine, chloride and food environments.", el_est=True,
  rs={"tensile_MPa": ["rs-fischer", "fischer minimum ultimate loads for A4-70 rods equal 700 MPa × stress area: M8 25.6 kN, M12 59.0 kN, M16 109.9 kN, M20 171.5 kN"],
      "corrosion": ["rs-fastener-guide", "A4 (316) should be chosen for marine conditions"]})
F("iso-a4-80", "Stainless A4-80", "Stainless steel", "ISO 3506-1", 800, 600, "0.2% proof strength Rp0.2", 20, "ISO 3506-1 gives 0.3d (mm) on the bolt, not a percentage; typical for strain-hardened 316", 5, 8.0, None,
  "Highest standard strength for A4 stainless.", el_est=True)
F("f468-ti5", "Titanium Grade 5 (Ti-6Al-4V)", "Titanium", "ASTM F468", 896, 827, "0.2% yield strength", 10, "Minimum elongation, ASTM F468", 5, 4.43, None,
  "Aerospace and racing. 45% lighter than steel; avoid contact with aluminium in wet conditions without insulation.")
F("f468-2024", "Aluminium 2024-T4", "Aluminium", "ASTM F468", 427, 276, "0.2% yield strength", 10, "Typical elongation for 2024-T4 bar (not stated here from F468)", 2, 2.78, None,
  "Light but low corrosion resistance: anodise. Avoid in preloaded joints with steel nuts at high temperature (creep).", el_est=True)
F("f468-7075", "Aluminium 7075-T73", "Aluminium", "ASTM F468", 469, 386, "0.2% yield strength", 8, "Typical elongation for 7075-T73 bar (not stated here from F468)", 3, 2.81, None,
  "Over-aged T73 temper resists stress corrosion cracking better than T6.", el_est=True)

(ROOT / "fasteners.json").write_text(json.dumps({
    "_about": "Fastener materials and property classes. Strengths are the standard minimum values; corrosion is a qualitative 1–5 rating. Values with a source were checked against an RS Components document; the rest are from the standard named. Verify before design use.",
    "sources": SOURCES,
    "items": fast}, indent=1, ensure_ascii=False) + "\n")

mats = []
def M(id, name, group, std, ys, ysKind, uts, e, rho, el, tmax, tmaxNote, notes="", src=None, rs=()):
    """src: RS source key; rs: property keys whose value is from that RS document."""
    def c(k, base):
        return (f"{base}. From RS document" if src and k in rs else base)
    mats.append({"id": id, "name": name, "group": group, "standard": std, "notes": notes, "properties": {
        k: P(v, u, c(k, t), src=src if src and k in rs else None) for k, v, u, t in [
            ("yield_MPa", ys, "MPa", f"{ysKind} ({std})"), ("tensile_MPa", uts, "MPa", f"Tensile strength ({std})"),
            ("modulus_GPa", e, "GPa", "Typical Young's modulus" if "modulus_GPa" not in rs else "Young's modulus"),
            ("density_gcc", rho, "g/cm³", "Typical density" if "density_gcc" not in rs else "Density"),
            ("elongation_pct", el, "%", f"Elongation at break ({std})"), ("tmax_C", tmax, "°C", tmaxNote)]}})

M("s275", "S275JR structural steel", "Steel", "EN 10025-2, t ≤ 16 mm, minimum", 275, "Upper yield ReH", 410, 210, 7.85, 23, 350, "Approximate: structural strength falls off above about 350 °C", "Weldable general structural steel.")
M("s355", "S355J2 structural steel", "Steel", "EN 10025-2, t ≤ 16 mm, minimum", 355, "Upper yield ReH", 470, 210, 7.85, 22, 350, "Approximate: structural strength falls off above about 350 °C", "Higher-strength weldable structural steel.")
M("c45", "C45 / EN8 (normalised)", "Steel", "EN 10083-2 +N, typical", 340, "Yield", 620, 210, 7.85, 14, 350, "Approximate", "Medium-carbon shafting steel; can be induction hardened.")
M("42crmo4", "42CrMo4 / EN19 (Q&T)", "Steel", "EN 10083-3 +QT, 16–40 mm, minimum", 750, "Yield Re", 1000, 210, 7.85, 11, 400, "Approximate: keep below the tempering temperature", "High-tensile alloy steel for shafts, gears and studs.")
M("34crnimo6", "34CrNiMo6 / EN24T (Q&T)", "Steel", "EN 10083-3 +QT, 16–40 mm, minimum", 900, "Yield Re", 1100, 210, 7.85, 10, 400, "Approximate: keep below the tempering temperature", "Tough high-strength alloy steel for heavily loaded parts.")
M("1.4301", "1.4301 / 304 stainless (annealed)", "Stainless steel", "EN 10088-2, cold-rolled strip, minimum", 230, "0.2% proof Rp0.2", 540, 200, 7.9, 45, 800, "Approximate oxidation limit in air; strength is much lower when hot", "General-purpose austenitic stainless.")
M("1.4404", "1.4404 / 316L stainless (annealed)", "Stainless steel", "EN 10088-2, cold-rolled strip, minimum", 240, "0.2% proof Rp0.2", 530, 200, 8.0, 40, 800, "Approximate oxidation limit in air; strength is much lower when hot", "Molybdenum grade for marine and chemical use.")
M("6082-t6", "Aluminium 6082-T6", "Aluminium", "BS EN 755-2 bar, 20–150 mm, minimum", 270, "0.2% proof Rp0.2", 310, 70, 2.70, 8, 150, "Approximate: T6 tempers lose strength with long exposure above about 150 °C", "Common structural extrusion and machining alloy in Europe. Up to 20 mm: Rp0.2 255, Rm 295 MPa. RS bar datasheet: 310 MPa min, 95 HB.", src="rs-al-table", rs=("yield_MPa", "tensile_MPa", "density_gcc", "elongation_pct"))
M("6061-t6", "Aluminium 6061-T6", "Aluminium", "EN 485-2 sheet, minimum", 240, "0.2% proof Rp0.2", 290, 69, 2.70, 10, 150, "Approximate: T6 tempers lose strength with long exposure above about 150 °C", "General machining and structural alloy.")
M("7075-t6", "Aluminium 7075-T6", "Aluminium", "typical sheet and plate values", 500, "0.2% proof Rp0.2", 570, 72, 2.81, 11, 120, "Approximate", "High-strength aerospace alloy; not weldable; susceptible to stress corrosion in T6.")
M("2024-t3", "Aluminium 2024-T3", "Aluminium", "typical sheet values", 345, "0.2% proof Rp0.2", 485, 73, 2.78, 18, 120, "Approximate", "Fatigue-resistant aircraft skin alloy; poor corrosion resistance unless clad.")
M("5083-h111", "Aluminium 5083-O/H111", "Aluminium", "BS EN 755-2, up to 150 mm, minimum", 125, "0.2% proof Rp0.2", 275, 71, 2.66, 14, 65, "Approximate: Mg above 3% risks sensitisation with long exposure above 65 °C", "Marine plate and bar; weldable.", src="rs-al-table", rs=("yield_MPa", "tensile_MPa", "elongation_pct"))
M("ti64", "Ti-6Al-4V (Grade 5, annealed)", "Titanium", "AMS 4911 sheet, minimum", 825, "0.2% proof Rp0.2", 895, 114, 4.43, 10, 350, "Approximate long-term limit; the RS sheet datasheet claims structural integrity up to 400 °C", "Highest strength-to-weight of the common metals; expensive to machine.", src="rs-ti64", rs=("yield_MPa", "tensile_MPa", "modulus_GPa", "elongation_pct"))
M("cw614n", "Brass CW614N (CuZn39Pb3)", "Copper alloy", "typical R430 bar values", 250, "0.2% proof Rp0.2", 430, 97, 8.47, 12, 200, "Approximate", "Free-machining brass for turned parts and fittings.")
M("gjl250", "Grey iron EN-GJL-250", "Cast iron", "EN 1561, minimum", 165, "0.1% proof (no clear yield)", 250, 110, 7.2, 0.5, 350, "Approximate", "Damps vibration; brittle: compressive strength about 3–4× tensile.")
M("gjs400", "Ductile iron EN-GJS-400-15", "Cast iron", "EN 1563, minimum", 250, "0.2% proof Rp0.2", 400, 169, 7.1, 15, 350, "Approximate", "Spheroidal-graphite iron: castable and ductile.")
M("pa66", "Nylon PA66 (dry)", "Plastic", "RS PRO nylon 66 rod", 80, "Tensile strength, dry (60 wet)", 80, 3.0, 1.14, 150, 100, "Approximate continuous use; RS gives 170 °C maximum operating temperature", "Absorbs water (RS: 8.5% at saturation), which lowers strength to about 60 MPa and grows parts.", src="rs-pa66", rs=("yield_MPa", "tensile_MPa", "density_gcc", "elongation_pct"))
M("pa66gf30", "Nylon PA66-GF30 (dry)", "Plastic", "typical 30% glass-filled grade", 180, "Tensile strength (no yield)", 180, 9.5, 1.36, 3, 120, "Approximate continuous use", "Glass fibre roughly triples stiffness; properties are lower across the flow direction.")
M("pom", "Acetal POM-C", "Plastic", "RS PRO acetal copolymer rod", 55, "Tensile strength", 55, 2.8, 1.41, 30, 100, "RS maximum operating temperature", "Stiff, low-friction, dimensionally stable: gears, bushes, rollers. RS water absorption 0.5%.", src="rs-pomc", rs=("yield_MPa", "tensile_MPa", "density_gcc", "elongation_pct", "tmax_C"))
M("pomh", "Acetal POM-H (Delrin)", "Plastic", "RS PRO POM-H, ISO 527-2", 80, "Tensile strength at yield", 80, 3.6, 1.43, 43, 110, "RS long-term service temperature (150 °C short term); not for water above 60 °C", "Homopolymer: stiffer and stronger than POM-C, slightly less chemically resistant. Difficult to bond.", src="rs-pomh", rs=("yield_MPa", "tensile_MPa", "modulus_GPa", "density_gcc", "elongation_pct", "tmax_C"))
M("pa6c", "Cast nylon PA6 (dry)", "Plastic", "RS PRO cast nylon 6 rod", 85, "Tensile strength, dry (60 wet)", 85, 3.0, 1.15, 50, 100, "Approximate continuous use; RS gives 180 °C maximum operating temperature", "Cast, stress-free stock for large machined parts. RS water absorption 6–7%.", src="rs-pa6", rs=("yield_MPa", "tensile_MPa", "density_gcc", "elongation_pct"))
M("peek", "PEEK (unfilled)", "Plastic", "RS PRO PEEK, ISO 527-2", 116, "Tensile strength at yield", 116, 4.2, 1.31, 15, 260, "RS long-term service temperature (300 °C short term)", "High-temperature, chemical-resistant engineering polymer. Tg 150 °C, melts at 341 °C.", src="rs-peek", rs=("yield_MPa", "tensile_MPa", "modulus_GPa", "density_gcc", "elongation_pct", "tmax_C"))
M("uhmwpe", "UHMW-PE", "Plastic", "typical grade", 20, "Yield", 40, 0.7, 0.93, 350, 80, "Approximate continuous use", "Very low friction and wear; creeps under load.")
M("ptfe", "PTFE (virgin)", "Plastic", "typical grade", 10, "Yield (approximate)", 25, 0.5, 2.17, 300, 260, "Approximate continuous use", "Lowest friction, near-universal chemical resistance; creeps (cold flow).")
M("pc", "Polycarbonate", "Plastic", "typical grade", 62, "Yield", 65, 2.35, 1.20, 110, 115, "Approximate continuous use", "Transparent and very impact resistant; sensitive to some solvents.")
M("abs", "ABS", "Plastic", "typical grade", 42, "Yield", 44, 2.3, 1.05, 20, 80, "Approximate continuous use", "Easy to mould and machine; housings.")

# Coefficient of thermal expansion (µm/m·K, about 20–100 °C) and Poisson's ratio for the thermal fit tools.
# Typical handbook values unless an RS document gave one (src).
CTE = {"s275": (12, .3), "s355": (12, .3), "c45": (11.5, .3), "42crmo4": (12, .3), "34crnimo6": (12, .3), "1.4301": (17, .3), "1.4404": (16, .3),
       "6082-t6": (23.4, .33), "6061-t6": (23.6, .33), "7075-t6": (23.4, .33), "2024-t3": (23.2, .33), "5083-h111": (24.2, .33), "ti64": (8.6, .34),
       "cw614n": (20.9, .35), "gjl250": (11, .26), "gjs400": (12.5, .28), "pa66": (80, .4), "pa66gf30": (25, .4), "pom": (110, .38),
       "pomh": (110, .38, "rs-pomh"), "pa6c": (55, .4, "rs-pa6"), "peek": (50, .4, "rs-peek"), "uhmwpe": (200, .45), "ptfe": (120, .46), "pc": (65, .37), "abs": (85, .35)}
for m in mats:
    c = CTE[m["id"]]
    src = c[2] if len(c) > 2 else None
    m["properties"]["cte_umK"] = P(c[0], "µm/m·K", ("CLTE from RS datasheet (ISO 11359)" if src else "Typical CTE, 20–100 °C (handbook value)"), src=src)
    m["properties"]["poisson"] = P(c[1], "", "Typical Poisson's ratio")

(ROOT / "materials.json").write_text(json.dumps({
    "_about": "Engineering materials for mechanical design. Values with a source are from an RS Components document; the rest are minimum values from the standard named, or typical values. Verify before design use.",
    "sources": SOURCES,
    "items": mats}, indent=1, ensure_ascii=False) + "\n")
print(len(fast), "fasteners,", len(mats), "materials")
