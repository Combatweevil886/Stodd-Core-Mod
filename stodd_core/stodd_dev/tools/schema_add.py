"""Insert key entries into stodd_config/schema.json after a given path (keeps the file's exact format).
usage: python3 schema_add.py <schema.json> <after-path> <entries.json>   (entries: list of {path, def, note, pre})"""
import json, sys
p, after, ent = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
raw = open(p).read()
s = json.loads(raw)
assert json.dumps(s, indent=1, ensure_ascii=True) == raw, 'format differs'
have = set()
def walk(o):
    if isinstance(o, dict):
        if o.get('t') == 'key': have.add(o['path'])
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(s)
new = []
for e in ent:
    if e['path'] in have: continue
    new.append({"t": "key", "path": e['path'], "key": e['path'].split('.')[-1], "def": e['def'], "re": False,
                "note": e.get('note', ''), "pre": e.get('pre', [])})
done = [0]
def ins(o):
    if isinstance(o, dict):
        for v in o.values():
            if ins(v): return True
    elif isinstance(o, list):
        for i, v in enumerate(o):
            if isinstance(v, dict) and v.get('t') == 'key' and v.get('path') == after:
                o[i+1:i+1] = new; done[0] = 1; return True
            if ins(v): return True
    return False
if new:
    ins(s)
    assert done[0], 'no ' + after
open(p, 'w').write(json.dumps(s, indent=1, ensure_ascii=True))
print('added', len(new), 'after', after)
