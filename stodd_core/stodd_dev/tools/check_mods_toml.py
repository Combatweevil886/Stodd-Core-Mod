# 4.0.1: STODD Core's jar holds several mods (stodd_core, stodd_chrome, smoothsailing), but Forge sorts mod FILES:
# every entry's BEFORE / AFTER counts for the whole jar. A target that one entry wants BEFORE and another AFTER is a
# cycle, and Forge stops at load ("Mod Sorting failed. Detected Cycles"); 4.0.0 did exactly that with kubejs.
# Only stodd_core may order itself; the built-in mods must use NONE.
import re, sys
s = open(sys.argv[1], encoding='utf-8').read()
order, bad = {}, []
for blk in re.split(r'\n(?=\[\[)', s):
    m = re.match(r'\s*\[\[dependencies\.([a-z0-9_]+)\]\]', blk)
    if not m: continue
    owner = m.group(1)
    tid = re.search(r'modId\s*=\s*"([^"]+)"', blk).group(1)
    o = (re.search(r'ordering\s*=\s*"([A-Z]+)"', blk) or [None, 'NONE'])[1]
    if o == 'NONE': continue
    if owner != 'stodd_core': bad.append('%s orders itself %s %s (built-in mods must use NONE)' % (owner, o, tid))
    order.setdefault(tid, set()).add(o)
for tid, os_ in order.items():
    if len(os_) > 1: bad.append('both BEFORE and AFTER %s: a cycle for Forge' % tid)
if bad:
    print('FAIL META-INF/mods.toml load order:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('   mods.toml: load order without cycles (' + ', '.join('%s %s' % (k, '/'.join(v)) for k, v in sorted(order.items())) + ')')
