#!/usr/bin/env python3
"""Read the 'cure speed vs time/temperature' graphs off the local Loctite data sheets.

The PDFs stay local (gitignored). For each graph this renders page 1 at 200 dpi,
crops the plot, finds the grid lines, traces each coloured curve and samples it
at fixed times. The time axis is read piecewise between labelled grid lines
(log-time inside each gap), so every grid line lands exactly on its label.

Usage:  python3 scripts/digitise_cure.py            # prints JSON for adhesive_curves.json 'build'
        python3 scripts/digitise_cure.py --write    # writes it into data/adhesive_curves.json
Needs pdftoppm (poppler), numpy and Pillow.
"""
import json, math, os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = {'1min': 1, '5min': 5, '10min': 10, '20min': 20, '30min': 30, '1h': 60, '3h': 180, '6h': 360,
     '24h': 1440, '72h': 4320, '168h': 10080, '1wk': 10080, '1mth': 43200, '0': 1}
# '0' on two graphs sits where 1 min would be; treated as 1 min (curves there are read as approximate).

BLACK, RED, BLUE, NAVY, GREY = (0, 0, 0), (255, 0, 0), (0, 0, 255), (0, 0, 128), (128, 128, 128)
G = {
  'loctite-ea9461': dict(pdf='loctite-ea-9461', box=(860, 1230, 1580, 1640), basis='grit-blasted steel, ISO 4587',
     x=[122, 216, 262, 332, 379, 426, 472, 542, 612, 682], xl='1min 5min 10min 30min 1h 3h 6h 24h 72h 168h',
     y=[24, 344], yl=[125, 0], curves=[(150, NAVY), (120, GREY), (80, RED), (60, BLUE), (22, BLACK)]),
  'loctite-ea9466': dict(pdf='loctite-ea-9466', box=(840, 600, 1560, 1020), basis='grit-blasted steel, ISO 4587',
     x=[110, 175, 239, 320, 384, 464, 512, 609, 689], xl='1min 5min 10min 30min 1h 3h 6h 24h 72h',
     y=[16, 348], yl=[125, 0], curves=[('80–100', BLACK), (40, BLUE), (22, RED)]),
  'loctite-ea9497': dict(pdf='loctite-ea-9497', box=(845, 650, 1560, 1060), basis='grit-blasted steel, ISO 4587',
     x=[110, 211, 293.5, 376.5, 426, 527, 609.5, 677], xl='5min 20min 1h 3h 6h 24h 72h 168h',
     y=[16.5, 341.5], yl=[100, 0], curves=[(120, BLACK), (80, RED), (40, (35, 0, 130)), (22, (79, 0, 255))]),
  'loctite-ea9483': dict(pdf='loctite-ea-9483', box=(893, 1333, 1605, 1845), basis='grit-blasted steel, ISO 4587',
     x=[110, 187, 226, 284, 322, 380, 419, 497, 554, 593, 670], xl='0 5min 10min 30min 1h 3h 6h 24h 72h 1wk 1mth',
     y=[39, 359], yl=[125, 0], curves=[('80–100', RED), (40, BLUE), (22, BLACK)]),
  'loctite-ea3430': dict(pdf='loctite-ea-3430', box=(904, 851, 1602, 1240), basis='grit-blasted steel, ISO 4587',
     x=[103, 142, 200, 258, 315, 373, 412, 490, 547, 586, 663], xl='0 5min 10min 30min 1h 3h 6h 24h 72h 1wk 1mth',
     y=[14, 334], yl=[125, 0], curves=[(40, BLUE), (22, RED)]),
  'loctite-eae120hp': dict(pdf='loctite-ea-e-120hp', box=(840, 793, 1567, 1205), basis='abraded, acid-etched aluminium, ISO 4587',
     x=[111.5, 175.5, 239, 318.5, 382.5, 462, 510.5, 605.5, 685], xl='1min 5min 10min 30min 1h 3h 6h 24h 72h',
     y=[19, 348], yl=[100, 0], curves=[(22, BLACK)]),
}
SAMPLE = [1, 2, 3, 5, 7, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720, 1080, 1440, 2160, 2880, 4320, 7200, 10080]


def px_to_min(px, g):
    xs, ts = g['x'], [M[s] for s in g['xl'].split()]
    for i in range(len(xs) - 1):
        if xs[i] <= px <= xs[i + 1] or (i == 0 and px < xs[0]) or (i == len(xs) - 2 and px > xs[-1]):
            f = (px - xs[i]) / (xs[i + 1] - xs[i])
            a, b = math.log10(ts[i]), math.log10(ts[i + 1])
            if a == b:  # '0' and 1min collapse; fall back to the neighbouring gap's scale
                a = b - math.log10(ts[i + 2] / ts[i + 1]) * (xs[i + 1] - xs[i]) / (xs[i + 2] - xs[i + 1])
            return 10 ** (a + f * (b - a))


def min_to_px(t, g):
    lo, hi = g['x'][0] - 40, g['x'][-1] + 40
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if px_to_min(mid, g) < t else (lo, mid)
    return (lo + hi) / 2


def py_to_pct(py, g):
    (y0, y1), (v0, v1) = g['y'], g['yl']
    return v0 + (py - y0) / (y1 - y0) * (v1 - v0)


def trace(a, col, g, grey):
    H, W, _ = a.shape
    d = np.sqrt(((a - np.array(col)) ** 2).sum(2))
    m = d < 60
    if grey:  # don't take grid lines for the grey curve
        for x in g['x']:
            m[:, int(x) - 1:int(x) + 2] = False
        for y in g['y'][:1] + list(np.linspace(g['y'][0], g['y'][1], 6)):
            m[int(y) - 1:int(y) + 2, :] = False
    top, bot = int(min(g['y'])) - 6, int(max(g['y'])) + 6
    x0, x1 = int(g['x'][0]) - 30, int(g['x'][-1]) + 30
    m[:top, :] = False; m[bot:, :] = False; m[:, :max(x0, 0)] = False; m[:, x1:] = False
    if grey:  # the axis tick labels are grey too
        m[:, :int(g['x'][0]) + 3] = False
    runs = {}
    for x in range(W):
        ys = np.where(m[:, x])[0]
        if len(ys):
            groups = np.split(ys, np.where(np.diff(ys) > 2)[0] + 1)
            runs[x] = [(int(gr.min()), int(gr.max())) for gr in groups if len(gr) >= 2]
    # start: the lowest run in the leftmost 25 columns that hold this colour
    xs = sorted(x for x in runs if runs[x])
    if not xs:
        return []
    cand = [(r[1], x, r) for x in xs[:25] for r in runs[x]]
    _, sx, sr = max(cand)
    path, last, prev = [], sx, sr
    top_y = (sr[0] + sr[1]) / 2
    for x in range(sx, W):
        if not runs.get(x):
            if x - last > 25: break
            continue
        best = min(runs[x], key=lambda r: abs((r[0] + r[1]) / 2 - (prev[0] + prev[1]) / 2) if not (r[1] >= prev[0] - 3 and r[0] <= prev[1] + 3) else -1)
        cy, py = (best[0] + best[1]) / 2, (prev[0] + prev[1]) / 2
        if abs(cy - py) > 12 * (x - last) and not (best[1] >= prev[0] - 3 and best[0] <= prev[1] + 3):
            if x - last > 25: break
            continue
        # once on the plateau the line is flat: a step there means we have run into a temperature label
        if path and best[1] - best[0] < 8 and (prev[1] - prev[0]) < 8 and cy - py > 5 and py <= top_y + 3:
            break
        path.append((x, best)); prev, last = best, x
        top_y = min(top_y, cy)
    return path


def curve_points(path, g):
    """Monotone % against time: at each column the curve's highest point so far (lines are ~4 px thick, so use the run centre)."""
    if not path: return []
    xs = np.array([p[0] for p in path], float)
    yc = np.array([(p[1][0] + p[1][1]) / 2 for p in path])
    ytop = np.array([p[1][0] + 2 for p in path])  # top edge of a steep run, minus half the line width
    y = np.where(np.array([p[1][1] - p[1][0] for p in path]) > 8, ytop, yc)
    pct = np.maximum.accumulate(np.array([py_to_pct(v, g) for v in y]))
    t0, t1 = px_to_min(xs[0], g), px_to_min(xs[-1], g)
    out = [[round(t0, 1 if t0 < 10 else 0), max(0, round(float(pct[0])))]]
    for t in SAMPLE:
        if t0 < t < t1:
            out.append([t, max(0, round(float(np.interp(min_to_px(t, g), xs, pct))))])
    out.append([round(t1, 0), round(float(pct[-1]))])
    # drop repeated plateau points, keep the first and last of a plateau
    keep = [out[0]] + [p for i, p in enumerate(out[1:-1], 1) if not (p[1] == out[i - 1][1] == out[i + 1][1])] + [out[-1]]
    return keep


def main():
    res = {}
    tmp = tempfile.mkdtemp()
    for aid, g in G.items():
        pdf = os.path.join(ROOT, 'data', 'tds', g['pdf'] + '.pdf')
        if not os.path.exists(pdf):
            print('missing', pdf, file=sys.stderr); continue
        base = os.path.join(tmp, aid)
        subprocess.run(['pdftoppm', '-f', '1', '-l', '1', '-r', '200', '-png', pdf, base], check=True)
        png = [f for f in os.listdir(tmp) if f.startswith(aid + '-')][0]
        a = np.array(Image.open(os.path.join(tmp, png)).convert('RGB').crop(g['box'])).astype(int)
        curves = []
        for T, col in g['curves']:
            pts = curve_points(trace(a, col, g, col == GREY), g)
            curves.append({'T': T, 'pts': pts})
            print(aid, T, pts, file=sys.stderr)
        res[aid] = {'source': 'l-' + aid.split('-', 1)[1], 'basis': g['basis'], 'ymax': g['yl'][0], 'curves': curves}
    if '--write' in sys.argv:
        p = os.path.join(ROOT, 'data', 'adhesive_curves.json')
        d = json.load(open(p))
        d['build'] = res
        if ' build:' not in d['_about']: d['_about'] += (" build: strength build-up curves (% of full lap-shear strength against cure time, per cure temperature),"
                        " digitised by scripts/digitise_cure.py from the 'cure speed vs time/temperature' graphs: approximate, read from the plotted lines.")
        txt = json.dumps(d, indent=1, ensure_ascii=False)
        txt = re.sub(r'\[\s+([-\d.]+),\s+([-\d.]+)\s+\]', r'[\1, \2]', txt)  # keep [t, %] pairs on one line
        txt = re.sub(r'\[\s+((?:[-\d.]+|"[^"]*")(?:,\s+(?:[-\d.]+|"[^"]*"))*)\s+\]', lambda m: '[' + re.sub(r'\s+', ' ', m.group(1)) + ']', txt)
        txt = re.sub(r'"pts": \[\s+((?:\[[^\]]*\],?\s*)+)\]', lambda m: '"pts": [' + re.sub(r'\s+', ' ', m.group(1)).strip() + ']', txt)
        open(p, 'w').write(txt + '\n')
        print('wrote', p)
    else:
        print(json.dumps(res, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
