#!/usr/bin/env python3
"""Rewrites data.json's "roam" (the roaming bosses) from `MapDump <root> - weave content`, the way 64_route_bosses.js
builds its ROAM list.  python3 -I build_roam.py <content.json> <data.json>"""
import json, sys
from functools import cmp_to_key
content = json.load(open(sys.argv[1]))['set']
roam = []
for bid, d in content.get('bossDefs', {}).items():
    if d is None or d.get('enabled') is False: continue
    sp = d.get('spawn') or {}
    lv = sp.get('levels')
    if not (isinstance(lv, list) and len(lv) == 2): continue
    lo, hi = round(float(lv[0])), round(float(lv[1]))
    if not lo <= hi: continue
    w = sp.get('weight', 1)
    if not isinstance(w, (int, float)) or not w > 0: continue
    custom = d.get('kind') == 'custom'
    if not custom and not d.get('entity'): continue
    roam.append({'id': str(bid), 'lo': lo, 'hi': hi, 'weight': w, 'custom': custom,
                 'group': ['@' + bid] if custom else [str(d['entity'])],
                 'prefers': [str(x) for x in sp.get('prefers', [])] if isinstance(sp.get('prefers'), list) else [],
                 'only': sp.get('onlyPreferred') is True, 'name': d.get('name'), 'title': d.get('title')})
roam.sort(key=cmp_to_key(lambda a, b: (a['lo'] - b['lo']) or ((a['id'] > b['id']) - (a['id'] < b['id']))))
p = sys.argv[2]
data = json.load(open(p))
data['roam'] = roam
raw = open(p).read()
json.dump(data, open(p, 'w'), separators=(',', ':') if '\n' not in raw.strip() else None, indent=None if '\n' not in raw.strip() else 1)
print('roam: %d bosses' % len(roam))
