"""Compares the final script config (and the world rules handed to Java) of two runs of load_cfg.js.
usage: check_equivalence.py old.json new.json   - exits 1 on a difference that is not an intended 3.9 addition."""
import json, sys

old = json.load(open(sys.argv[1]))
new = json.load(open(sys.argv[2]))
# what 3.9 adds on purpose (new keys only; every old value must be unchanged)
ADDED = {
    'cfg.islandTypes', 'cfg.bossDefs', 'cfg.vihitor.name', 'cfg.ryomengyo.name',
}
ADDED_PATTERNS = ['cfg.islandThemes[*].kind']
bad = []


def added(p):
    if p in ADDED:
        return True
    import re
    for pat in ADDED_PATTERNS:
        if re.fullmatch(re.escape(pat).replace(r'\[\*\]', r'\[\d+\]'), p):
            return True
    return False


def diff(a, b, p):
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool) and not isinstance(b, bool):
        if abs(a - b) > 1e-9:
            bad.append(f'VALUE {p}: {a!r} -> {b!r}')
        return
    if type(a) != type(b):
        bad.append(f'TYPE {p}: {json.dumps(a)[:100]} -> {json.dumps(b)[:100]}')
        return
    if isinstance(a, dict):
        for k in a:
            if k not in b:
                bad.append(f'MISSING {p}.{k}')
            else:
                diff(a[k], b[k], f'{p}.{k}')
        for k in b:
            if k not in a and not added(f'{p}.{k}'):
                bad.append(f'EXTRA {p}.{k} = {json.dumps(b[k])[:100]}')
    elif isinstance(a, list):
        if len(a) != len(b):
            bad.append(f'LENGTH {p}: {len(a)} -> {len(b)}')
            return
        for i, (x, y) in enumerate(zip(a, b)):
            diff(x, y, f'{p}[{i}]')
    elif a != b:
        bad.append(f'VALUE {p}: {json.dumps(a)[:100]} -> {json.dumps(b)[:100]}')


diff(old['cfg'], new['cfg'], 'cfg')
diff(old['world'], new['world'], 'world')
for b in bad[:60]:
    print(b)
print(f'{len(bad)} difference(s)')
sys.exit(1 if bad else 0)
