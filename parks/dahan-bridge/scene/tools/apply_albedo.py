# Moves the fitted albedo corrections into blender/mats.py (run once after tools/fit_light.py --write)
import json, re, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); k = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
F = json.load(open(ROOT + '/data/light_fit.json')); p = ROOT + '/blender/mats.py'; s = open(p).read()
lin = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4; enc = lambda c: c * 12.92 if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055
for n, m in F['albedo'].items():
    r = re.search(r'\b%s=\(\'([0-9a-f]{6})\'' % n, s)
    if not r: print('skip', n); continue
    h = r.group(1); v = [min(.80, max(.004, lin(int(h[i:i + 2], 16) / 255) * m[j] ** k)) for j, i in enumerate((0, 2, 4))]; new = ''.join('%02x' % round(enc(x) * 255) for x in v); s = s[:r.start(1)] + new + s[r.end(1):]; print('%-10s %s -> %s' % (n, h, new))
open(p, 'w').write(s)
