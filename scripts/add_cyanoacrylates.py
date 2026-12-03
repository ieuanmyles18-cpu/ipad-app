#!/usr/bin/env python3
"""Add cyanoacrylate (instant) adhesives to data/adhesives.json.

Values transcribed from the Henkel Loctite technical data sheets (read page by
page) and the 3M Scotch-Weld EMEA selection guide. Ranges are stored as their
midpoint with the range in the conditions. Safe to re-run: earlier
cyanoacrylate records are replaced. Run scripts/estimate_adhesives.py after it.
"""
import json
from pathlib import Path

PATH = Path(__file__).resolve().parent.parent / "data" / "adhesives.json"
d = json.loads(PATH.read_text())
d["adhesives"] = [a for a in d["adhesives"] if not a["id"].startswith(("loctite-ca-", "3m-ca-"))]

HENKEL = "https://datasheets.tdx.henkel.com/LOCTITE-{}-en_GL.pdf"
REV = {"401": "February 2012", "406": "February 2012", "416": "January 2010", "454": "February 2012",
       "460": "August 2012", "480": "July 2024", "435": "December 2020", "4204": "March 2010",
       "4210": "May 2004", "4850": "January 2008", "495": "February 2012", "4062": "May 2004"}
for n, rev in REV.items():
    d["sources"][f"l-ca-{n}"] = {"title": f"LOCTITE {n} Technical Data Sheet", "revision": rev,
                                "host": "datasheets.tdx.henkel.com", "url": HENKEL.format(n)}

def P(v, unit, cond, src):
    return {"value": v, "unit": unit, "conditions": cond, "source": src}

def ca(n, kind, visc, fix, fixCond, lss, lssCond, notes, peel=None, peelCond=None, tg=None, tgCond=None,
       half=None, hot=None, hotCond=None, chem="Ethyl cyanoacrylate"):
    s = f"l-ca-{n}"
    p = {
        "lapShear_MPa": P(lss, "MPa", f"Lap shear ISO 4587, grit-blasted steel, {lssCond}", s),
        "handlingTime_h": P(round(fix / 3600, 5), "h", f"Fixture time on steel, {fixCond} (time to 0.1 MPa at 22 °C / 50% RH)", s),
    }
    if peel is not None: p["peel_Nmm"] = P(peel, "N/mm", peelCond, s)
    if tg is not None: p["tg_C"] = P(tg, "°C", tgCond, s)
    if half is not None: p["hotStrengthHalf_C"] = P(half, "°C", "Temperature where strength tested hot falls to 50% of its 22 °C value, read from the TDS hot-strength curve (±5 °C)", s)
    if hot is not None: p["lapShearHot_MPa"] = P(hot, "MPa", hotCond, s)
    d["adhesives"].append({"id": f"loctite-ca-{n}", "brand": "Henkel", "series": "Loctite", "product": n, "variant": None,
                           "chemistry": f"Cyanoacrylate ({kind})", "form": f"1-part, {visc}", "status": "collected",
                           "caBase": chem, "properties": p, "notes": notes})

ca("401", "surface insensitive", "low viscosity 70–110 mPa·s", 5, "<5 s", 20, "72 h at 22 °C",
   "General-purpose surface-insensitive instant adhesive for metals, plastics, elastomers, wood, paper and leather.", half=133)
ca("406", "plastics & rubber", "low viscosity 12–22 mPa·s", 32.5, "20 to 45 s (degreased)", 15.5, "24 h at 22 °C",
   "Very fast fixturing on plastics and elastomers (<5 s on most).", half=130)
ca("416", "high viscosity", "high viscosity 900–1,500 mPa·s", 35, "20 to 50 s (degreased mild steel)", 22, "range 18 to 26 MPa",
   "Gap-filling grade for metals and porous surfaces.", peel=0.5, peelCond="T-peel ISO 11339, degreased steel: <0.5 N/mm (stored as the upper bound)")
ca("454", "gel, surface insensitive", "thixotropic gel", 45, "30 to 60 s", 20.9, "72 h at 22 °C",
   "Gel that will not run on vertical surfaces; surface insensitive.", half=128)
ca("460", "low odour, low bloom", "low viscosity 25–55 mPa·s", 20, "10 to 30 s", 21, "72 h at 22 °C",
   "Alkoxyethyl cyanoacrylate: low odour and no white bloom, for cosmetic joints and enclosed spaces. Loses strength quickly above 40 °C.",
   half=57, chem="Alkoxyethyl cyanoacrylate")
ca("480", "toughened, black", "low viscosity 100–200 mPa·s", 90, "60 to 120 s (degreased)", 26, "range 22 to 30 MPa, 24 h at 22 °C",
   "Rubber-toughened for peel and impact. TDS Tg is 150 °C, but strength tested hot halves at about 82 °C.",
   tg=150, tgCond="Tg, ISO 11359-2 (TMA)", half=82, hot=18.0, hotCond="Lap shear after 24 h at 22 °C + 48 h at 120 °C, tested at 22 °C (≥18 MPa)")
ca("435", "toughened, clear", "low viscosity 100–250 mPa·s", 37.5, "30 to 45 s (degreased)", 19, "24 h at 22 °C",
   "Clear rubber-toughened grade with better peel and shock resistance.",
   peel=4, peelCond="180° peel ISO 8510-2, grit-blasted steel", tg=130, tgCond="Tg, ISO 11359-2 (TMA)", half=122)
ca("4204", "high temperature, toughened", "high viscosity 2,000–6,000 mPa·s", 135, "120 to 150 s (degreased)", 18.3, "range 17.2 to 19.3 MPa, 24 h at 22 °C",
   "Thermally resistant and toughened: keeps strength after long ageing at 100–120 °C.",
   peel=2.3, peelCond="180° peel ISO 8510-2, grit-blasted steel", half=102,
   hot=5.6, hotCond="Lap shear after 24 h at 22 °C + 24 h at 121 °C, tested at 121 °C (≥5.6 MPa)")
ca("4210", "high temperature, toughened, black", "low viscosity 110–210 mPa·s", 120, "90 to 150 s (degreased)", 25, "range 23 to 27 MPa, 24 h at 22 °C",
   "Toughened and thermally resistant (holds 50–90% strength through 1,500 h at 80–121 °C). TDS Tg is 165 °C, but strength tested hot drops sharply above 50 °C.",
   tg=165, tgCond="Tg, ASTM E228 (TMA)", half=57, hot=6.9, hotCond="Lap shear after 24 h at 22 °C + 24 h at 121 °C, tested at 121 °C (≥6.9 MPa)")
ca("4850", "flexible", "medium viscosity 250–500 mPa·s", 10, "5 to 15 s (grit-blasted)", 13, "range 11 to 15 MPa, 7 days at 22 °C",
   "Flexible bondline (Shore A 80–90, tensile modulus 515–675 MPa) for leather, fabric, rubber and other flexing parts.",
   tg=60, tgCond="Tg, ASTM E228 (TMA)", half=48, chem="Ethyl / butyl cyanoacrylate")
ca("495", "general purpose", "low viscosity 20–45 mPa·s", 7.5, "5 to 10 s (degreased mild steel)", 14.2, "24 h at 22 °C",
   "General-purpose low-viscosity grade for rubber, plastics and metals.",
   peel=0.5, peelCond="T-peel ISO 11339, degreased steel: <0.5 N/mm (stored as the upper bound)")
ca("4062", "wicking, very low viscosity", "very low viscosity 1–4 mPa·s", 11.5, "3 to 20 s (degreased)", 16, "range 12 to 20 MPa, 24 h at 22 °C",
   "Wicks into pre-assembled parts and tight gaps.", tg=120, tgCond="Tg, ASTM E228 (TMA)")

# 3M Scotch-Weld instant adhesives (selection guide: viscosity, temperature range, time to handling only)
for n, kind, visc, lo, hi, feat in [("PR100", "plastics & rubber", "low viscosity 100 mPa·s", 10, 20, "General-purpose low-viscosity plastic bonder."),
                                     ("PR1500", "high viscosity", "high viscosity 1,500 mPa·s", 20, 60, "General-purpose high-viscosity grade for gap filling."),
                                     ("SI Gel", "gel, surface insensitive", "gel", 20, 60, "Fast-curing surface-insensitive gel for maximum gap filling.")]:
    d["adhesives"].append({"id": "3m-ca-" + n.lower().replace(" ", ""), "brand": "3M", "series": "Scotch-Weld", "product": n, "variant": None,
        "chemistry": f"Cyanoacrylate ({kind})", "form": f"1-part, {visc}", "status": "collected", "caBase": "Cyanoacrylate",
        "properties": {
            "handlingTime_h": P(round((lo + hi) / 2 / 3600, 5), "h", f"Time to handling {lo}–{hi} s (selection guide)", "3m-guide"),
            "serviceTempMax_C": P(82, "°C", "Temperature range −54 to 82 °C (selection guide)", "3m-guide"),
            "serviceTempMin_C": P(-54, "°C", "Temperature range −54 to 82 °C (selection guide)", "3m-guide")},
        "notes": feat + " The 3M guide gives no strength data for instant adhesives, so lap shear, peel, elongation and Tg are estimates."})

PATH.write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
print(sum(1 for a in d["adhesives"] if "Cyanoacrylate" in a["chemistry"]), "cyanoacrylates")
