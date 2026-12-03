#!/usr/bin/env python3
"""Fill pentagon gaps in data/adhesives.json with clearly marked estimates.

Each estimate carries "estimate": true, a "confidence" (derived / peer / generic)
and a "basis" sentence. Measured values are never overwritten. Re-running the
script removes earlier estimates first, so it is safe to run after rebuilding
the data.

  derived  read from the product's own data sheet (e.g. hot-strength curve)
  modelled calculated from the product's own data with a simple model (3M hot strength)
  peer     median of measured values for comparable products in this library
  generic  no comparable product here: a typical value for the chemistry class
"""
import json, math, statistics, sys
from pathlib import Path

PATH = Path(__file__).resolve().parent.parent / "data" / "adhesives.json"
AXES = {"lapShear_MPa": "MPa", "peel_Nmm": "N/mm", "elongation_pct": "%", "handlingTime_h": "h", "tg_C": "°C"}

d = json.loads(PATH.read_text())
A = {a["id"]: a for a in d["adhesives"]}

# 1. strip earlier estimates
for a in d["adhesives"]:
    for k in list(a["properties"]):
        if a["properties"][k].get("estimate"):
            del a["properties"][k]

def val(i, k):
    p = A[i]["properties"].get(k)
    return p["value"] if p and not p.get("estimate") else None

def name(i):
    a = A[i]; return f'{a["product"]}'

def est(i, k, v, confidence, basis):
    if val(i, k) is not None:
        return
    A[i]["properties"][k] = {"value": round(v) if k == "tg_C" else (round(v, 1) if v >= 10 else round(v, 2)), "unit": AXES[k], "estimate": True,
                             "confidence": confidence, "basis": basis, "conditions": "Estimate, not from a data sheet test"}

def peer(i, k, peers, why):
    vals = [(p, val(p, k)) for p in peers if val(p, k) is not None]
    if not vals:
        sys.exit(f"no peer values for {i} {k}")
    m = statistics.median(v for _, v in vals)
    lst = ", ".join(f"{name(p)} {v:g}" for p, v in vals)
    est(i, k, m, "peer", f"Median of {why} in this library ({lst}).")

# 2. Tg from 3M hot lap shear retention (selection guide gives 24 C and 82/66 C values).
#    Strength falls along a logistic step centred near Tg; with a rubbery floor f and width w:
#    r = f + (1 - f) / (1 + exp((T - T50) / w))  ->  T50 = T - w ln((1 - f)/(r - f) - 1)
F, W = 0.05, 12.0
for i, a in A.items():
    if a["brand"] != "3M" or val(i, "tg_C") is not None:
        continue
    rt, hot = val(i, "lapShear_MPa"), a["properties"].get("lapShearHot_MPa")
    if not rt or not hot:
        continue
    T = 82 if "82 C" in hot["conditions"] else 66
    r = hot["value"] / rt
    if r <= F + 0.01:
        t50 = T - W * math.log((1 - F) / 0.01 - 1)
        note = "below the model floor, so treat as an upper bound"
    else:
        t50 = T - W * math.log((1 - F) / (r - F) - 1)
        note = "roughly ±20 °C"
    est(i, "tg_C", t50, "modelled",
        f"From strength retention at {T} °C in the 3M selection guide ({hot['value']:g} of {rt:g} MPa = {r:.0%}), "
        f"taking Tg as the half-strength temperature of a logistic fall-off; {note}.")

# 3. Tg read from Henkel hot-strength curves (temperature where shear strength halves)
est("loctite-ea9461", "tg_C", 40, "derived",
    "Read from the TDS hot-strength curve: shear strength halves from 25 MPa at about 40 °C. Roughly ±10 °C.")
est("loctite-ea9492", "tg_C", 100, "derived",
    "Read from the TDS hot-strength curve: a sharp step from 20 to 3 MPa centred near 100 °C. Roughly ±10 °C.")

# 4. peer medians
flexible = ["3m-dp110"]
toughened = ["3m-dp410", "3m-dp420", "3m-dp460", "3m-dp490", "loctite-ea9466", "loctite-ea9461",
             "loctite-eae120hp", "huntsman-2015-1", "huntsman-2031-1"]
rigid = ["loctite-ea9497", "loctite-ea9492", "loctite-ea9483", "loctite-ea3430", "huntsman-2014-2"]
general_rt = ["huntsman-2011", "loctite-ea9483", "loctite-ea3430"]
mma = ["loctite-aah8000", "loctite-aah8500", "huntsman-2021-1"]

for i in ["3m-dp100-plus", "3m-dp105", "3m-dp125", "3m-dp190", "3m-2216"]:
    peer(i, "elongation_pct", flexible, "flexible 2-part epoxies with a measured elongation")
for i in ["3m-dp410", "3m-dp420", "3m-dp460", "3m-dp490"]:
    peer(i, "elongation_pct", toughened, "toughened 2-part epoxies with a measured elongation")
for i in ["huntsman-2011", "huntsman-2012"]:
    peer(i, "elongation_pct", rigid, "rigid room-cure epoxies with a measured elongation")
est("3m-dp8005", "elongation_pct", val("3m-dp8010-blue", "elongation_pct"), "peer",
    f"Taken from its sister low-surface-energy acrylic DP8010 Blue ({val('3m-dp8010-blue', 'elongation_pct'):g}%). Low confidence: DP8005 is the more rigid of the two.")
est("3m-dp6310ns", "elongation_pct", 30, "generic",
    "No polyurethane with a measured elongation in this library; typical semi-rigid structural urethanes fall between 20 and 50%. Low confidence.")

peer("huntsman-2015-1", "peel_Nmm", ["huntsman-2031-1"], "Huntsman toughened epoxies tested to the same roller-peel method")
peer("loctite-eae120hp", "peel_Nmm", ["loctite-ea9466", "loctite-ea9461"], "Henkel toughened epoxies tested to the same 180° peel method")
peer("loctite-ea9497", "peel_Nmm", ["loctite-ea9492", "loctite-ea9483", "loctite-ea3430"], "rigid Henkel epoxies")
peer("huntsman-2014-2", "peel_Nmm", ["loctite-ea9492", "loctite-ea9483"], "rigid epoxies with elongation below 4%")
peer("huntsman-2021-1", "peel_Nmm", ["loctite-aah8000", "loctite-aah8500"], "methacrylates")
for i in ["3m-dp8005", "3m-dp8010-blue"]:
    peer(i, "peel_Nmm", ["loctite-aah8000", "loctite-aah8500"],
         "methacrylates (no low-surface-energy acrylic peel data in the library; low confidence)")

peer("huntsman-2012", "tg_C", general_rt, "general-purpose room-cure epoxies")
peer("huntsman-2021-1", "tg_C", ["loctite-aah8000", "loctite-aah8500"], "methacrylates")

# 4b. cyanoacrylates
CA = [i for i in A if i.startswith(("loctite-ca-", "3m-ca-"))]
TOUGH = {"loctite-ca-480", "loctite-ca-435", "loctite-ca-4204", "loctite-ca-4210"}
FLEX = {"loctite-ca-4850"}
STD_LOCTITE = [i for i in CA if i.startswith("loctite-ca-") and i not in TOUGH | FLEX and A[i].get("caBase") == "Ethyl cyanoacrylate"]
for i in CA:
    kind = "toughened" if i in TOUGH else "flexible" if i in FLEX else "standard"
    if kind == "standard":
        peer(i, "peel_Nmm", ["loctite-ca-416", "loctite-ca-495"], "standard cyanoacrylates with a T-peel result (both <0.5 N/mm)")
    else:
        peer(i, "peel_Nmm", ["loctite-ca-435", "loctite-ca-4204"],
             "toughened cyanoacrylates" + (" (flexible grade: low confidence)" if kind == "flexible" else ""))
    el = {"standard": 2, "toughened": 6, "flexible": 30}[kind]
    est(i, "elongation_pct", el, "generic", {
        "standard": "No cyanoacrylate data sheet here gives elongation; cured ethyl cyanoacrylate is glassy and brittle, typically about 2%. Low confidence.",
        "toughened": "No elongation in the data sheet; rubber-toughened cyanoacrylates typically reach about 6%, against about 2% for standard grades. Low confidence.",
        "flexible": "No elongation in the data sheet; Shore A 80–90 and a 515–675 MPa modulus suggest a flexible but not rubbery bondline. Low confidence."}[kind])
    half = A[i]["properties"].get("hotStrengthHalf_C")
    if half:
        est(i, "tg_C", half["value"], "derived", f"No Tg in the data sheet: taken as the temperature where strength tested hot halves ({half['value']} °C), read from its hot-strength curve.")
    else:
        halves = [(j, A[j]["properties"]["hotStrengthHalf_C"]["value"]) for j in STD_LOCTITE if "hotStrengthHalf_C" in A[j]["properties"]]
        m = statistics.median(v for _, v in halves)
        est(i, "tg_C", m, "peer", "No Tg or hot-strength curve: median half-strength temperature of standard ethyl cyanoacrylates (" +
            ", ".join(f"{name(j)} {v} °C" for j, v in halves) + ")." + (" 3M rates it to 82 °C." if i.startswith("3m") else ""))
    if i.startswith("3m-ca-"):
        peer(i, "lapShear_MPa", STD_LOCTITE, "standard Loctite ethyl cyanoacrylates on grit-blasted steel")

# 5. handling time from work life, using the library's median handling/work-life ratio
ratios = [val(i, "handlingTime_h") * 60 / val(i, "workLife_min") for i in A
          if val(i, "handlingTime_h") and val(i, "workLife_min")]
k = statistics.median(ratios)
wl = val("loctite-eae120hp", "workLife_min")
est("loctite-eae120hp", "handlingTime_h", wl * k / 60, "peer",
    f"Work life {wl:g} min × the library's median ratio of handling time to work life ({k:.1f}, from {len(ratios)} products).")

# 6. report
missing = []
for i, a in A.items():
    if a["status"] != "collected":
        continue
    for ax in AXES:
        if ax not in a["properties"]:
            missing.append((i, ax))
d["_estimates"] = ("Where a data sheet gives no value for a pentagon axis, an estimate is stored with "
                   "estimate=true, a confidence (derived, modelled, peer or generic) and its basis. Estimates are for "
                   "comparison only. Generated by scripts/estimate_adhesives.py.")
PATH.write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
n = sum(1 for a in d["adhesives"] for p in a["properties"].values() if p.get("estimate"))
print(f"{n} estimates written; still missing: {missing or 'none'}")
