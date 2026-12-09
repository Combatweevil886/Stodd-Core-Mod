# Builds the standalone chart page (map/grand-line-chart.html) from page.html, gen.js and data.json.
import json, os, sys
d = os.path.dirname(os.path.abspath(__file__))
page = open(os.path.join(d, 'page.html'), encoding='utf-8').read()
gen = open(os.path.join(d, 'gen.js'), encoding='utf-8').read()
data = json.dumps(json.load(open(os.path.join(d, 'data.json'), encoding='utf-8')), separators=(',', ':'))
assert '</script' not in gen and '</script' not in data
out = page.replace('/*GEN*/', gen, 1).replace('/*DATA*/', data, 1)
dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(d, 'grand-line-chart.html')
open(dst, 'w', encoding='utf-8').write(out)
print('wrote', dst, len(out), 'bytes')
