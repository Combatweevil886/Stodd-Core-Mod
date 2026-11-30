# Offline check of a new dimension isle's biomes (STODD Core 3.14): would their features fit one order with the
# overworld's, and does sorting them the way IslandBiomeSource.agree does make them fit?
#   python3 -I featorder_fix.py --base <overworld mod jar>[=<biome id regex>] ... --add <dimension mod jar> ...
# The overworld's biomes are stood in for by overworld biome mods' jars (BOP, BWG, Regions Unexplored, Nature's Spirit,
# The Great Outdoors: they keep vanilla's order). Prints the conflicts before and after sorting.
import sys, re, io, contextlib, collections, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import featorder as F
base, extra, mode = {}, {}, None
for a in sys.argv[1:]:
    if a in ('--base', '--add'): mode = a; continue
    jar, *pat = a.split('=')
    rx = re.compile(pat[0]) if pat else None
    lists = F.biome_lists(jar, (lambda b, rx=rx: rx.search(b)) if rx else None)
    if mode == '--base': base[os.path.basename(jar)] = lists
    else: extra.update(lists)
def order(step):
    edges = collections.defaultdict(set); indeg = collections.Counter(); nodes = set()
    for g in base.values():
        for st in g.values():
            if step >= len(st): continue
            seq = st[step]; nodes.update(seq)
            for a, b in zip(seq, seq[1:]):
                if b not in edges[a]: edges[a].add(b); indeg[b] += 1
    q = sorted(n for n in nodes if indeg[n] == 0); out = []
    while q:
        n = q.pop(0); out.append(n)
        for m in sorted(edges[n]):
            indeg[m] -= 1
            if indeg[m] == 0: q.append(m)
    return {f: i for i, f in enumerate(out)}
idx = [order(s) for s in range(11)]
fixed = {b: [sorted(seq, key=lambda f, s=s: idx[s].get(f, 1 << 30)) if s < 11 else seq for s, seq in enumerate(st)] for b, st in extra.items()}
def conflicts(x):
    g = dict(base); g['x'] = x
    with contextlib.redirect_stdout(io.StringIO()): return sum(F.check(g).values())
print(len(extra), 'biomes; conflicts as they are:', conflicts(extra), ' sorted:', conflicts(fixed))
