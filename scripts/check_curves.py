"""Re-check data/adhesive_curves.json against the text of the local data sheets (data/tds, not in git).
Every number must appear in the PDF text. Run: python3 scripts/check_curves.py"""
import json, subprocess, re, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
C = json.loads((root / 'data/adhesive_curves.json').read_text())
PDF = {'huntsman-2011': 'huntsman-2011', 'huntsman-2012': 'huntsman-2012', 'huntsman-2014-2': 'huntsman-2014-2', 'huntsman-2015-1': 'huntsman-2015-1', 'huntsman-2021-1': 'huntsman-2021-1',
       'huntsman-2031-1': 'huntsman-2031-1', 'loctite-aah8000': 'loctite-aa-h8000', 'loctite-aah8500': 'loctite-aa-h8500', 'loctite-ea3430': 'loctite-ea-3430', 'loctite-ea9461': 'loctite-ea-9461',
       'loctite-ea9466': 'loctite-ea-9466', 'loctite-ea9492': 'loctite-ea-9492', 'loctite-ea9483': 'loctite-ea-9483', 'loctite-ea9497': 'loctite-ea-9497', '3m-dp8010-blue': '3m-dp8010-blue'}
def text(i): return subprocess.run(['pdftotext', '-layout', str(root / f'data/tds/{PDF[i]}.pdf'), '-'], capture_output=True, text=True).stdout
def nums(t): return {float(x.replace(',', '')) for x in re.findall(r'\d[\d,]*\.?\d*', t.replace('0,9', '0.9'))}
bad = 0
for kind in ('cure', 'tensile'):
    for i, d in C[kind].items():
        t = text(i); N = nums(t)
        if kind == 'cure':
            # times in the table are hours below 60 °C and minutes at 60/100 °C for the slow grades
            vals = [v for k in ('t1', 't10') for v in d[k]]
            miss = [v for v in vals if v not in N and v / 60 not in N and v / 1440 not in N and not (v == 1 and '<1' in t)]
        else:
            conv = {'E': [d['E'], round(d['E'] / 6.89476, -3), round(d['E'] / 0.00689476 / 1000) * 1000]}
            miss = [k for k in ('su', 'eu', 'sy', 'ey') if k in d and d[k] not in N and not (k == 'su' and round(d[k] / 0.00689476, -2) in N)]
            if not any(abs(x - y) <= max(1, 0.002 * y) for x in conv['E'] for y in N) and not any(abs(d['E'] / 0.00689476 - y) < 500 for y in N): miss.append('E')
        print(('OK  ' if not miss else 'MISS'), kind, i, miss or ''); bad += bool(miss)
sys.exit(1 if bad else 0)
