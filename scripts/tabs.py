#!/usr/bin/env python3
"""Tab layout for every section: plain tabs and group tabs (a group opens a strip of sub-tabs).
Regenerates the tab bar in index.html and MODES / GROUPS / short names in app.js. Run after changing LAYOUT."""
import os, re, html
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# each entry: view id, or (group id, label, short label, [view ids])
LAYOUT = {
 'composite': [('gcmat', 'Materials', 'Materials', ['adhesives', 'catalog']), ('gcdes', 'Design', 'Design', ['plies', 'laminate', 'lamfail', 'sandwich', 'cjoint']),
               ('gcman', 'Manufacture', 'Make', ['process', 'tooling']), ('gcref', 'Reference', 'Ref', ['refc', 'glc'])],
 'mechanical': ['materials', ('gfast', 'Fasteners & fits', 'Fasteners', ['fasteners', 'toolkit', 'tstack', 'fshear', 'btens', 'insert']), ('gstruct', 'Structures', 'Struct.', ['struct', 'buck', 'fatigue', 'weld', 'vib', 'pvessel']),
                ('gdrive', 'Machine elements', 'Elements', ['gears', 'belts', 'springs', 'linkage', 'shaft']), 'fluid', 'cnc', ('gmref', 'Reference', 'Ref', ['refm', 'units', 'glm'])],
 'electrical': [('gecir', 'Circuits', 'Circuits', ['ebasics', 'diagrams']), ('gepow', 'Power & wiring', 'Power', ['power', 'cables', 'heaters']), 'sensors', ('geref', 'Reference', 'Ref', ['refe', 'gle'])],
 'radiation': ['spectrum', ('grlight', 'Light, IR & UV', 'Light', ['light', 'infrared', 'uv']), 'gamma', 'radio', ('grref', 'Reference', 'Ref', ['refr', 'glr'])],
 'heat': [('ghtr', 'Heat transfer', 'Transfer', ['cond', 'conv', 'trans']), ('ghex', 'Exchangers & cooling', 'Exchangers', ['hx', 'psy']), 'thermo', ('ghref', 'Reference', 'Ref', ['reft', 'glt'])],
 'aero': ['shapes', 'atmos', 'thrust', 'perf', ('garef', 'Reference', 'Ref', ['refa', 'gla'])],
 'systems': [('gypow', 'Power & propulsion', 'Power', ['batt', 'motors', 'fuel', 'hybrid']), ('gyel', 'Electrical', 'Electrical', ['ebudget', 'sdia']), ('gymass', 'Mass & mission', 'Mass', ['mass', 'mission']), ('gyref', 'Reference', 'Ref', ['refs', 'gls'])],
 'energy': [('gnsrc', 'Sources', 'Sources', ['wind', 'hydro', 'solar', 'nuclear']), 'store', 'payback', ('gnref', 'Reference', 'Ref', ['refn', 'gln'])],
}
RENAME = {'lamfail': 'Laminate failure', 'linkage': 'Linkages & cams', 'tstack': 'Tolerance stack-up', 'fluid': 'Hydraulics & pneumatics', 'vib': 'Vibration & resonance', 'pvessel': 'Pressure vessels & pipes', 'gears': 'Gears', 'belts': 'Belts & chains', 'springs': 'Springs', 'sandwich': 'Sandwich panels', 'nuclear': 'Nuclear', 'fasteners': 'Choosing fasteners', 'toolkit': 'Threads, fits & torque', 'struct': 'Beams & bonded joints', 'cnc': 'CNC machining'}
ORDER = ['composite', 'mechanical', 'electrical', 'radiation', 'heat', 'aero', 'systems', 'energy']
s = open('index.html').read()
nav = re.search(r'(    <nav class="tabs" role="tablist">\n)(.*?)(    </nav>)', s, re.S)
label = {}
for m in re.finditer(r'<button role="tab" data-view="([^"]+)"(?: data-(?:sub|group)="[^"]*")? data-mode="[^"]+"[^>]*>([^<]*)</button>', nav.group(2)):
    if not m.group(1).startswith('g') or m.group(1) in ('gla', 'glc', 'glm', 'gle', 'gls', 'gln', 'glr', 'glt', 'gamma'): label[m.group(1)] = html.unescape(m.group(2))
label.update(RENAME)
seen = [v for mode in LAYOUT.values() for e in mode for v in (e[3] if isinstance(e, tuple) else [e])]
missing = set(label) - set(seen); assert not missing, missing
assert len(seen) == len(set(seen)), 'view listed twice'
E = lambda t: html.escape(t, quote=False)
out, modes, groups, short = [], {}, {}, {}
for mode in ORDER:
    first = mode == 'composite'
    hid = '' if first else ' hidden'
    modes[mode] = []
    for i, e in enumerate(LAYOUT[mode]):
        sel = 'true' if first and i == 0 else 'false'
        if isinstance(e, tuple):
            g, lab, sh, mem = e
            out.append(f'      <button role="tab" data-view="{g}" data-group="{g}" data-mode="{mode}" aria-selected="{sel}"{hid}>{E(lab)}</button>')
            for v in mem: out.append(f'      <button role="tab" data-view="{v}" data-sub="{g}" data-mode="{mode}" aria-selected="false" hidden>{E(label[v])}</button>')
            groups[g] = (lab, [(v, label[v]) for v in mem]); short[g] = sh; modes[mode] += mem
        else:
            out.append(f'      <button role="tab" data-view="{e}" data-mode="{mode}" aria-selected="{sel}"{hid}>{E(label[e])}</button>'); modes[mode].append(e)
s = s[:nav.start(2)] + '\n'.join(out) + '\n' + s[nav.end(2):]
open('index.html', 'w').write(s)
a = open('app.js').read()
js = lambda x: "'" + x.replace("'", "\\'") + "'"
a = re.sub(r'const MODES = \{.*?\};', lambda _: 'const MODES = { ' + ', '.join(f"{m}: [" + ', '.join(js(v) for v in modes[m]) + ']' for m in ORDER) + ' };', a, count=1, flags=re.S)
a = re.sub(r'const GROUPS = \{.*?\};', lambda _: 'const GROUPS = { ' + ', '.join(f"{g}: [{js(l)}, [" + ', '.join(f'[{js(v)}, {js(t)}]' for v, t in mem) + ']]' for g, (l, mem) in groups.items()) + ' };', a, count=1, flags=re.S)
a = re.sub(r"const SHORT = \{ (?:g\w+: '[^']*', )*g\w+: '[^']*',\n  ", lambda m: 'const SHORT = { ' + ', '.join(f'{g}: {js(t)}' for g, t in short.items()) + ',\n  ', a, count=1)
a = re.sub(r"gstruct: 'Struct\.', gjoints: 'Joints', ", '', a)
open('app.js', 'w').write(a)
print({m: len(LAYOUT[m]) for m in ORDER}, len(groups), 'groups')
