# Offline stand-in for Minecraft's FeatureSorter: per decoration step, every biome's feature list must fit one order.
import zipfile, json, re, sys, collections
def biome_lists(jar, want=None):
    z = zipfile.ZipFile(jar); out = {}
    for n in z.namelist():
        m = re.match(r'data/([^/]+)/worldgen/biome/(.+)\.json$', n)
        if not m: continue
        bid = m.group(1) + ':' + m.group(2)
        if want and not want(bid): continue
        try: d = json.loads(z.read(n))
        except Exception: continue
        f = d.get('features')
        if isinstance(f, list): out[bid] = [[x if isinstance(x, str) else json.dumps(x) for x in (s if isinstance(s, list) else [s])] for s in f]
    return out
def check(groups):
    # groups: name -> {biome: steps}; return conflicts found when adding each group to the base
    allb = {}
    for g, bl in groups.items():
        for b, st in bl.items(): allb[b] = (g, st)
    problems = collections.Counter()
    for step in range(11):
        edges = collections.defaultdict(set); who = {}
        for b, (g, st) in allb.items():
            if step >= len(st): continue
            seq = st[step]
            for i in range(len(seq) - 1):
                edges[seq[i]].add(seq[i + 1]); who.setdefault((seq[i], seq[i + 1]), set()).add(g)
        # find cycles via DFS
        color = {}; cyc = []
        def dfs(u, path):
            color[u] = 1; path.append(u)
            for v in edges.get(u, ()):
                if color.get(v) == 1:
                    i = path.index(v); cyc.append(path[i:] + [v])
                elif color.get(v) is None: dfs(v, path)
            path.pop(); color[u] = 2
        sys.setrecursionlimit(100000)
        for u in list(edges):
            if color.get(u) is None: dfs(u, [])
        for c in cyc[:3]:
            gs = set()
            for a, bnode in zip(c, c[1:]): gs |= who.get((a, bnode), set())
            problems[tuple(sorted(gs))] += 1
            print('step', step, 'cycle', ' -> '.join(c[:6]), 'groups', sorted(gs))
    return problems
if __name__ == '__main__':
    groups = {}
    for spec in sys.argv[1:]:
        name, jar, *pat = spec.split('=')
        rx = re.compile(pat[0]) if pat else None
        groups[name] = biome_lists(jar, (lambda b, rx=rx: rx.search(b)) if rx else None)
        print(name, len(groups[name]), 'biomes')
    print(check(groups))
