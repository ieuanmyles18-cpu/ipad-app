"""Bump the app version: stamps ?v=N on every local script and stylesheet in index.html,
the header label and the service-worker cache name, so iPads never mix old and new files."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
sw = (root / 'sw.js').read_text()
n = int(re.search(r"cms-v(\d+)", sw).group(1)) + 1
(root / 'sw.js').write_text(re.sub(r"cms-v\d+", f"cms-v{n}", sw))
html = (root / 'index.html').read_text()
html = re.sub(r'(src|href)="([\w./-]+\.(?:js|css))(?:\?v=\d+)?"', lambda m: f'{m.group(1)}="{m.group(2)}?v={n}"', html)
html = re.sub(r'<span class="ver">v\d+</span>', f'<span class="ver">v{n}</span>', html)
(root / 'index.html').write_text(html)
print('version', n)
