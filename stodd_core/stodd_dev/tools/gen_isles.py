"""STODD Core 3.10: builds the landmark templates (data/stodd/structures/isle/*.nbt), the chest loot tables and the island
type files (stodd_content/islands/*.json) of the 3.10 island types. Run from the jar tree: python3 -I gen_isles.py <tree>
Templates follow the jar's convention: three full ground layers (y 0-2, y 2 = the surface), the building from y 3; a
centrepiece is 47 x 47 with an open 5 x 5 at the middle for the waystone."""
import json, math, os, random, sys, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbt

TREE = sys.argv[1]
OUT = os.path.join(TREE, 'data/stodd/structures/isle')
DV = 3465

class B:
    def __init__(s, sx, sy, sz):
        s.sx, s.sy, s.sz = sx, sy, sz
        s.b = {}
        s.nbt = {}
    def set(s, x, y, z, st, data=None, keep=False):
        if not (0 <= x < s.sx and 0 <= y < s.sy and 0 <= z < s.sz): return
        if keep and (x, y, z) in s.b: return
        if st is None: s.b.pop((x, y, z), None); s.nbt.pop((x, y, z), None); return
        s.b[(x, y, z)] = st
        if data is not None: s.nbt[(x, y, z)] = data
        else: s.nbt.pop((x, y, z), None)
    def get(s, x, y, z): return s.b.get((x, y, z))
    def fill(s, x0, y0, z0, x1, y1, z1, st, hollow=False):
        for x in range(min(x0, x1), max(x0, x1) + 1):
            for y in range(min(y0, y1), max(y0, y1) + 1):
                for z in range(min(z0, z1), max(z0, z1) + 1):
                    if hollow and not (x in (x0, x1) or y in (y0, y1) or z in (z0, z1)): continue
                    s.set(x, y, z, st)
    def ground(s, top, sub, deep=None):
        for x in range(s.sx):
            for z in range(s.sz):
                s.set(x, 0, z, deep or sub); s.set(x, 1, z, sub); s.set(x, 2, z, top)
    def save(s, name):
        pal, idx, blocks = [], {}, []
        for (x, y, z), st in sorted(s.b.items(), key=lambda kv: (kv[0][1], kv[0][2], kv[0][0])):
            k = json.dumps(st, sort_keys=True)
            if k not in idx:
                idx[k] = len(pal); pal.append(st)
            e = {'pos': nbt.Tag(nbt.LIST, (nbt.INT, [x, y, z])), 'state': nbt.Tag(nbt.INT, idx[k])}
            if (x, y, z) in s.nbt: e['nbt'] = nbt.Tag(nbt.COMP, tagify(s.nbt[(x, y, z)]))
            blocks.append(e)
        def ptag(st):
            d = {'Name': nbt.Tag(nbt.STR, st['Name'])}
            if st.get('Properties'): d['Properties'] = nbt.Tag(nbt.COMP, {k: nbt.Tag(nbt.STR, str(v)) for k, v in st['Properties'].items()})
            return d
        root = {
            'size': nbt.Tag(nbt.LIST, (nbt.INT, [s.sx, s.sy, s.sz])),
            'entities': nbt.Tag(nbt.LIST, (nbt.COMP, [])),
            'blocks': nbt.Tag(nbt.LIST, (nbt.COMP, blocks)),
            'palette': nbt.Tag(nbt.LIST, (nbt.COMP, [ptag(p) for p in pal])),
            'DataVersion': nbt.Tag(nbt.INT, DV)}
        nbt.write(os.path.join(OUT, name + '.nbt'), root)
        return [s.sx, s.sy, s.sz]

def tagify(d):
    out = {}
    for k, v in d.items():
        if isinstance(v, str): out[k] = nbt.Tag(nbt.STR, v)
        elif isinstance(v, bool): out[k] = nbt.Tag(nbt.BYTE, 1 if v else 0)
        elif isinstance(v, int): out[k] = nbt.Tag(nbt.INT, v)
        elif isinstance(v, dict): out[k] = nbt.Tag(nbt.COMP, tagify(v))
        elif isinstance(v, list): out[k] = nbt.Tag(nbt.LIST, (nbt.STR, v))
    return out

def S(name, **props):
    if ':' not in name: name = 'minecraft:' + name
    return {'Name': name, 'Properties': {k: (str(v).lower() if isinstance(v, bool) else str(v)) for k, v in props.items()}} if props else {'Name': name}

def chest(tier, facing='north'): return S('chest', facing=facing, type='single', waterlogged=False), {'id': 'minecraft:chest', 'LootTable': 'stodd:chests/isle_' + tier}

# ------------------------------------------------------------------------------------------------ shapes
G = 3   # first layer above the ground

def put_chest(b, x, y, z, tier, facing='north'):
    st, d = chest(tier, facing); b.set(x, y, z, st, d)

def tower(b, cx, cz, r, h, P, tier, roof=True, y0=G):
    for y in range(y0, y0 + h):
        for x in range(cx - r, cx + r + 1):
            for z in range(cz - r, cz + r + 1):
                d = math.hypot(x - cx, z - cz)
                if r - 0.6 <= d <= r + 0.4:
                    win = (y - y0) % 5 == 3 and ((x == cx) or (z == cz))
                    b.set(x, y, z, P.get('glass', S('glass_pane')) if win else (P['wall'] if (y - y0) % 7 else P['accent']))
                elif d < r - 0.6:
                    b.set(x, y, z, P['floor'] if (y - y0) % 7 == 0 and y > y0 else None)
    # door
    for y in (y0, y0 + 1): b.set(cx, y, cz - r, None)
    b.set(cx, y0 + 2, cz - r, P['accent'])
    top = y0 + h
    if roof:
        for i in range(r + 2):
            rr = r + 1 - i
            for x in range(cx - rr, cx + rr + 1):
                for z in range(cz - rr, cz + rr + 1):
                    if math.hypot(x - cx, z - cz) <= rr + 0.3: b.set(x, top + i, z, P['roof'])
        b.set(cx, top + r + 2, cz, P['light'])
    else:
        for x in range(cx - r, cx + r + 1):
            for z in range(cz - r, cz + r + 1):
                d = math.hypot(x - cx, z - cz)
                if d <= r + 0.4: b.set(x, top, z, P['floor'])
                if r - 0.6 <= d <= r + 0.4 and (x + z) % 2 == 0: b.set(x, top + 1, z, P['accent'])
    put_chest(b, cx, y0, cz + max(1, r - 2), tier)
    b.set(cx, y0 + 3, cz, P['light'])

def hut(b, x0, z0, w, d, h, P, tier, y0=G, facing='north'):
    b.fill(x0, y0 - 1, z0, x0 + w - 1, y0 - 1, z0 + d - 1, P['floor'])
    b.fill(x0, y0, z0, x0 + w - 1, y0 + h - 1, z0 + d - 1, P['wall'], hollow=True)
    for y in range(y0, y0 + h):
        for (x, z) in ((x0, z0), (x0 + w - 1, z0), (x0, z0 + d - 1), (x0 + w - 1, z0 + d - 1)): b.set(x, y, z, P['pillar'])
    for x in range(x0 + 1, x0 + w - 1):
        for z in range(z0 + 1, z0 + d - 1):
            for y in range(y0, y0 + h - 1): b.set(x, y, z, None)
    mx = x0 + w // 2
    b.set(mx, y0, z0, None); b.set(mx, y0 + 1, z0, None)
    b.set(x0 + 1, y0 + 1, z0 + d // 2, P.get('glass', S('glass_pane'))); b.set(x0 + w - 2 + 1, y0 + 1, z0 + d // 2, P.get('glass', S('glass_pane')))
    # pitched roof
    for i in range((w + 1) // 2 + 1):
        for z in range(z0 - 1, z0 + d + 1):
            for x in (x0 - 1 + i, x0 + w - i):
                if x0 - 1 + i <= x0 + w - i: b.set(x, y0 + h + i - 1, z, P['roof'])
        if x0 - 1 + i > x0 + w - i: break
    put_chest(b, x0 + w - 2, y0, z0 + d - 2, tier)
    b.set(x0 + 1, y0 + h - 2, z0 + 1, P['light'])

def ring(b, cx, cz, r, n, h, P, y0=G):
    for i in range(n):
        a = 2 * math.pi * i / n
        x, z = int(round(cx + r * math.cos(a))), int(round(cz + r * math.sin(a)))
        hh = h - (i % 3 == 1)
        for y in range(y0, y0 + hh): b.set(x, y, z, P['pillar'])
        b.set(x, y0 + hh, z, P['accent'] if i % 2 else P['light'])

def obelisk(b, cx, cz, h, P, y0=G):
    b.fill(cx - 2, y0, cz - 2, cx + 2, y0, cz + 2, P['floor'])
    b.fill(cx - 1, y0 + 1, cz - 1, cx + 1, y0 + 2, cz + 1, P['wall'])
    for y in range(y0 + 3, y0 + h): b.set(cx, y, cz, P['pillar'] if y < y0 + h - 1 else P['light'])
    for (dx, dz) in ((1, 0), (-1, 0), (0, 1), (0, -1)): b.set(cx + dx, y0 + 3, cz + dz, P['accent'])

def arch(b, cx, cz, w, h, P, y0=G):
    for y in range(y0, y0 + h):
        b.set(cx - w // 2, y, cz, P['pillar']); b.set(cx + w // 2, y, cz, P['pillar'])
    for x in range(cx - w // 2, cx + w // 2 + 1):
        b.set(x, y0 + h, cz, P['wall'])
        if abs(x - cx) < w // 2 - 1: b.set(x, y0 + h + 1, cz, P['roof'])
    b.set(cx, y0 + h - 1, cz, P['light'])

def well(b, cx, cz, P, liquid, y0=G):
    for x in range(cx - 2, cx + 3):
        for z in range(cz - 2, cz + 3):
            edge = abs(x - cx) == 2 or abs(z - cz) == 2
            b.set(x, y0 - 1, z, P['wall'] if edge else liquid)
            if edge: b.set(x, y0, z, P['wall'])
    for (dx, dz) in ((-2, -2), (2, -2), (-2, 2), (2, 2)):
        for y in (y0 + 1, y0 + 2): b.set(cx + dx, y, cz + dz, P['pillar'])
    b.fill(cx - 2, y0 + 3, cz - 2, cx + 2, y0 + 3, cz + 2, P['roof'])
    b.set(cx, y0 + 2, cz, P['light'])

def pool(b, cx, cz, rx, rz, P, liquid, y0=G):
    for x in range(cx - rx - 1, cx + rx + 2):
        for z in range(cz - rz - 1, cz + rz + 2):
            d = ((x - cx) / (rx + 0.5)) ** 2 + ((z - cz) / (rz + 0.5)) ** 2
            if d <= 1:
                b.set(x, y0 - 1, z, liquid); b.set(x, y0 - 2, z, liquid if d < 0.5 else P['wall'])
            elif d <= 1.45: b.set(x, y0 - 1, z, P['floor'])

def tree(b, cx, cz, h, log, leaves, y0=G, crown=4):
    for y in range(y0, y0 + h): b.set(cx, y, cz, log)
    for dx in (-1, 1):
        b.set(cx + dx, y0 + h - 3, cz, log); b.set(cx, y0 + h - 4, cz + dx, log)
    top = y0 + h
    for x in range(cx - crown, cx + crown + 1):
        for z in range(cz - crown, cz + crown + 1):
            for y in range(top - 3, top + 3):
                d = math.sqrt((x - cx) ** 2 + (z - cz) ** 2 + ((y - top) * 1.4) ** 2)
                if d <= crown + 0.2 and b.get(x, y, z) is None: b.set(x, y, z, leaves)

def mushroom(b, cx, cz, h, cap, stem, y0=G, r=4):
    for y in range(y0, y0 + h): b.set(cx, y, cz, stem)
    top = y0 + h
    for x in range(cx - r, cx + r + 1):
        for z in range(cz - r, cz + r + 1):
            d = math.hypot(x - cx, z - cz)
            if d <= r + 0.3: b.set(x, top, z, cap)
            if r - 1 <= d <= r + 0.3: b.set(x, top - 1, z, cap)
    b.set(cx, top - 1, cz, S('shroomlight'))

def spikes(b, cx, cz, n, hmax, mat, tip, seed, y0=G, spread=5):
    rnd = random.Random(seed)
    for i in range(n):
        x, z = cx + rnd.randint(-spread, spread), cz + rnd.randint(-spread, spread)
        h = rnd.randint(hmax // 2, hmax)
        for y in range(y0, y0 + h):
            w = 1 if y > y0 + h * 0.6 else (2 if y > y0 + h * 0.3 else 3)
            for dx in range(-w // 2 - (w > 1), w // 2 + 1):
                for dz in range(-w // 2 - (w > 1), w // 2 + 1):
                    if abs(dx) + abs(dz) <= w: b.set(x + dx, y, z + dz, mat)
        b.set(x, y0 + h, z, tip)

def bones(b, cx, cz, length, P, y0=G):
    bone = S('bone_block', axis='x')
    for x in range(cx - length // 2, cx + length // 2):
        b.set(x, y0, cz, bone)
        if (x - cx) % 3 == 0 and abs(x - cx) < length // 2 - 2:
            for k in range(1, 5):
                b.set(x, y0 + k, cz - (3 - abs(k - 2)), S('bone_block', axis='y'))
                b.set(x, y0 + k, cz + (3 - abs(k - 2)), S('bone_block', axis='y'))
            b.set(x, y0 + 5, cz, S('bone_block', axis='x'))
    sx = cx + length // 2
    b.fill(sx, y0, cz - 2, sx + 4, y0 + 3, cz + 2, S('bone_block'), hollow=True)
    b.set(sx + 2, y0 + 2, cz - 2, S('soul_lantern')); b.set(sx + 2, y0 + 2, cz + 2, S('soul_lantern'))
    for y in range(y0 + 4, y0 + 8): b.set(sx + 1, y, cz - 2 - (y - y0 - 4) // 2, S('bone_block', axis='y')); b.set(sx + 1, y, cz + 2 + (y - y0 - 4) // 2, S('bone_block', axis='y'))

def camp(b, cx, cz, P, tier, y0=G):
    for (dx, dz) in ((-4, -3), (4, -3), (0, 4)):
        tx, tz = cx + dx, cz + dz
        for i in range(3):
            for x in range(tx - 2 + i, tx + 3 - i): b.set(x, y0 + i, tz - 1, P['wool']); b.set(x, y0 + i, tz + 1, P['wool'])
        b.set(tx, y0 + 3, tz, P['pillar'])
    b.set(cx, y0, cz, S('campfire', lit=True))
    for (dx, dz) in ((-1, 0), (1, 0), (0, -1)): b.set(cx + dx, y0, cz + dz, P['seat'])
    put_chest(b, cx + 2, y0, cz + 1, tier)

def pagoda(b, cx, cz, tiers, P, tier, y0=G):
    y = y0
    for t in range(tiers):
        r = 4 - t if tiers <= 4 else max(1, 5 - t)
        b.fill(cx - r, y, cz - r, cx + r, y + 2, cz + r, P['wall'], hollow=True)
        for yy in range(y, y + 3):
            for (x, z) in ((cx - r, cz - r), (cx + r, cz - r), (cx - r, cz + r), (cx + r, cz + r)): b.set(x, yy, z, P['pillar'])
        for x in range(cx - r + 1, cx + r):
            for z in range(cz - r + 1, cz + r):
                for yy in range(y, y + 3): b.set(x, yy, z, None)
        b.set(cx, y, cz - r, None); b.set(cx, y + 1, cz - r, None)
        rr = r + 2
        b.fill(cx - rr, y + 3, cz - rr, cx + rr, y + 3, cz + rr, P['roof'])
        for (x, z) in ((cx - rr, cz - rr), (cx + rr, cz - rr), (cx - rr, cz + rr), (cx + rr, cz + rr)): b.set(x, y + 4, z, P['roof'])
        b.set(cx - rr, y + 2, cz, S('lantern', hanging=True)); b.set(cx + rr, y + 2, cz, S('lantern', hanging=True))
        y += 4
    for k in range(3): b.set(cx, y + k, cz, P['pillar'])
    b.set(cx, y + 3, cz, P['light'])
    put_chest(b, cx, y0, cz + 1, tier)

def windmill(b, cx, cz, P, tier, y0=G):
    tower(b, cx, cz, 3, 10, P, tier, roof=True, y0=y0)
    hub = (cx, y0 + 9, cz - 4)
    b.set(*hub, P['pillar'])
    for k in range(1, 6):
        for (dx, dy) in ((k, 0), (-k, 0), (0, k), (0, -k)):
            b.set(hub[0] + dx, hub[1] + dy, hub[2], P['wool'] if k > 1 else P['pillar'])

def statue(b, cx, cz, P, y0=G):
    b.fill(cx - 3, y0, cz - 3, cx + 3, y0 + 1, cz + 3, P['wall'])
    b.fill(cx - 1, y0 + 2, cz - 1, cx + 1, y0 + 7, cz, P['accent'])          # body
    b.fill(cx - 2, y0 + 2, cz - 1, cx - 2, y0 + 4, cz, P['accent']); b.fill(cx + 2, y0 + 2, cz - 1, cx + 2, y0 + 4, cz, P['accent'])
    b.fill(cx - 1, y0 + 8, cz - 1, cx + 1, y0 + 10, cz + 1, P['accent'])     # head
    b.set(cx - 1, y0 + 9, cz - 2, P['light']); b.set(cx + 1, y0 + 9, cz - 2, P['light'])
    b.fill(cx - 3, y0 + 6, cz - 1, cx - 2, y0 + 7, cz, P['accent']); b.fill(cx + 2, y0 + 6, cz - 1, cx + 3, y0 + 7, cz, P['accent'])

def ruin(b, x0, z0, w, d, h, P, tier, seed, y0=G):
    rnd = random.Random(seed)
    for x in range(x0, x0 + w):
        for z in range(z0, z0 + d):
            edge = x in (x0, x0 + w - 1) or z in (z0, z0 + d - 1)
            b.set(x, y0 - 1, z, P['floor'])
            if edge:
                hh = rnd.randint(0, h)
                for y in range(y0, y0 + hh): b.set(x, y, z, P['wall'] if rnd.random() > 0.25 else P['accent'])
    for i in range(4): b.set(x0 + rnd.randint(1, w - 2), y0, z0 + rnd.randint(1, d - 2), P['accent'])
    put_chest(b, x0 + w // 2, y0, z0 + d // 2, tier)

def plaza(b, P, r=4):
    c = b.sx // 2
    for x in range(c - r, c + r + 1):
        for z in range(c - r, c + r + 1):
            if math.hypot(x - c, z - c) <= r + 0.4: b.set(x, 2, z, P['plaza'])
    for (dx, dz) in ((r, r), (-r, r), (r, -r), (-r, -r)):
        b.set(c + dx, 3, c + dz, P['pillar']); b.set(c + dx, 4, c + dz, P['light'])
    return c

def path(b, x0, z0, x1, z1, P):
    n = max(abs(x1 - x0), abs(z1 - z0), 1)
    for i in range(n + 1):
        x = int(round(x0 + (x1 - x0) * i / n)); z = int(round(z0 + (z1 - z0) * i / n))
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1): b.set(x + dx, 2, z + dz, P['plaza'])

def clear_mid(b, r=2):
    c = b.sx // 2
    for x in range(c - r, c + r + 1):
        for z in range(c - r, c + r + 1):
            for y in range(3, b.sy): b.set(x, y, z, None)

# ------------------------------------------------------------------------------------------------ palettes
def pal(top, sub, wall, accent, roof, pillar, floor, light, plaza, wool='white_wool', glass='glass_pane', seat='oak_slab'):
    return {'top': S(top) if isinstance(top, str) else top, 'sub': S(sub), 'wall': S(wall), 'accent': S(accent), 'roof': S(roof),
            'pillar': S(pillar, axis='y') if pillar.endswith(('_log', '_wood', '_stem', 'basalt', 'bone_block')) else S(pillar),
            'floor': S(floor), 'light': S(light), 'plaza': S(plaza), 'wool': S(wool), 'glass': S(glass), 'seat': S(seat)}

# ------------------------------------------------------------------------------------------------ the island types
# id, name, colour, biome, requiresMod, minDistance, weight, waystone, names, paint, palette, centre builders, scatter builders,
# chest tier, foundation, description
TYPES = []
def T(**k): TYPES.append(k)

BOP = '/biomesoplenty|biomes ?o.? ?plenty/i'
BWG = '/biomeswevegone|biomes ?we.?ve ?gone|oh the biomes/i'
NS = "/natures_spirit|nature.?s spirit/i"
TGO = '/the_great_outdoors|great outdoors/i'
SWASH = '/swashbucklers/i'

T(id='lavender', name='Lavender Isle', color='light_purple', biome='biomesoplenty:lavender_field', req=BOP, dist=0, weight=4,
  waystone='waystones:waystone', names=['Meadow', 'Fields', 'Bloom', 'Haze', 'Glade', 'Hearth'],
  paint=[], tier='early', found='minecraft:stone_bricks',
  P=pal('grass_block', 'dirt', 'white_terracotta', 'purple_terracotta', 'purple_concrete', 'birch_log', 'birch_planks', 'lantern', 'mud_bricks', wool='purple_wool'),
  centre=['windmill', 'gazebo'], scatter=['hut', 'well', 'ring', 'tree'],
  about='Purple fields as far as the eye can see, beehives and windmills: a gentle first stop.')
T(id='orchard', name='Orchard Isle', color='green', biome='biomeswevegone:orchard', req=BWG, dist=0, weight=4,
  waystone='waystones:mossy_waystone', names=['Orchard', 'Grove', 'Harvest', 'Bough', 'Cider', 'Glen'],
  paint=[], tier='early', found='minecraft:cobblestone',
  P=pal('grass_block', 'dirt', 'oak_planks', 'stripped_oak_log', 'spruce_planks', 'oak_log', 'oak_planks', 'lantern', 'dirt_path', wool='red_wool'),
  centre=['farmstead', 'windmill'], scatter=['hut', 'tree', 'well', 'camp'],
  about='Fruit trees in tidy rows, a farmstead and a cider press.')
T(id='tropics', name='Palm Atoll', color='aqua', biome='biomesoplenty:tropics', req=BOP, dist=0, weight=4,
  waystone='waystones:sandy_waystone', names=['Atoll', 'Lagoon', 'Shoal', 'Palms', 'Reef', 'Sands'],
  paint=[['minecraft:grass_block', 'minecraft:sand']], tier='early', found='minecraft:sandstone',
  P=pal('sand', 'sandstone', 'bamboo_planks', 'stripped_jungle_log', 'bamboo_mosaic', 'jungle_log', 'bamboo_planks', 'lantern', 'smooth_sandstone', wool='orange_wool', seat='bamboo_slab'),
  centre=['tiki', 'lighthouse'], scatter=['hut', 'camp', 'tree', 'well'],
  about='White sand, palms and tiki huts round a turquoise lagoon.')
T(id='maple', name='Maple Isle', color='gold', biome='biomesoplenty:maple_woods', req=BOP, dist=4000, weight=3,
  waystone='waystones:mossy_waystone', names=['Maples', 'Amber', 'Rustwood', 'Hollow', 'Embers', 'Copse'],
  paint=[], tier='early', found='minecraft:mossy_cobblestone',
  P=pal('grass_block', 'dirt', 'spruce_planks', 'orange_terracotta', 'dark_oak_planks', 'spruce_log', 'spruce_planks', 'lantern', 'coarse_dirt', wool='orange_wool'),
  centre=['lodge', 'ringwood'], scatter=['hut', 'camp', 'ring', 'tree'],
  about='Red and orange maples, hunting lodges and a harvest shrine.')
T(id='bayou', name='Bayou', color='dark_green', biome='biomesoplenty:bayou', req=BOP, dist=6000, weight=3,
  waystone='waystones:mossy_waystone', names=['Bayou', 'Mire', 'Backwater', 'Fen', 'Sloughs', 'Hollows'],
  paint=[['minecraft:grass_block', 'minecraft:mud']], tier='early', found='minecraft:mud_bricks',
  P=pal('mud', 'mud', 'mangrove_planks', 'stripped_mangrove_log', 'mangrove_roots', 'mangrove_log', 'mangrove_planks', 'soul_lantern', 'muddy_mangrove_roots', wool='green_wool', seat='mangrove_slab'),
  centre=['stilts', 'coven'], scatter=['hut', 'camp', 'well', 'tree'],
  about='Cypress swamp, stilt shacks and a witch who knows what she is doing.')
T(id='redwood', name='Redwood Isle', color='red', biome='natures_spirit:redwood_forest', req=NS, dist=8000, weight=3,
  waystone='waystones:mossy_waystone', names=['Redwoods', 'Giants', 'Timberhold', 'Canopy', 'Sequoia', 'Heartwood'],
  paint=[], tier='early', found='minecraft:cobblestone',
  P=pal('podzol', 'dirt', 'spruce_planks', 'stripped_spruce_log', 'spruce_planks', 'spruce_log', 'spruce_planks', 'lantern', 'coarse_dirt', wool='brown_wool'),
  centre=['treehouse', 'lodge'], scatter=['camp', 'hut', 'tree', 'ring'],
  about='Giant red trees, a lumber camp and a house in the canopy.')
T(id='fungal', name='Mushroom Reach', color='light_purple', biome='biomesoplenty:fungal_jungle', req=BOP, dist=10000, weight=3,
  waystone='waystones:deepslate_waystone', names=['Spores', 'Caps', 'Mycel', 'Toadstool', 'Gills', 'Sporefall'],
  paint=[['minecraft:grass_block', 'minecraft:mycelium']], tier='early', found='minecraft:mud_bricks',
  P=pal('mycelium', 'dirt', 'mushroom_stem', 'red_mushroom_block', 'brown_mushroom_block', 'mushroom_stem', 'mushroom_stem', 'shroomlight', 'moss_block', wool='red_wool'),
  centre=['shroomgrove', 'shroomtower'], scatter=['shroom', 'shroomb', 'ring', 'camp'],
  about='Mushrooms the size of towers glowing over a spore-thick jungle.')
T(id='pumpkin', name='Pumpkin Hollow', color='gold', biome='biomesoplenty:pumpkin_patch', req=BOP, dist=12000, weight=3,
  waystone='waystones:mossy_waystone', names=['Hollow', 'Patch', 'Gourds', 'Harvest Moon', 'Scarecrow', 'Lantern'],
  paint=[], tier='mid', found='minecraft:cobblestone',
  P=pal('podzol', 'dirt', 'dark_oak_planks', 'carved_pumpkin', 'dark_oak_planks', 'dark_oak_log', 'spruce_planks', 'jack_o_lantern', 'coarse_dirt', wool='orange_wool'),
  centre=['scarecrows', 'barn'], scatter=['hut', 'ring', 'statue', 'camp'],
  about='Endless pumpkins, scarecrows that watch you and lanterns lit at noon.')
T(id='jade', name='Jade Peaks', color='green', biome='biomesoplenty:jade_cliffs', req=BOP, dist=16000, weight=3,
  waystone='waystones:waystone', names=['Peaks', 'Terrace', 'Monastery', 'Jade', 'Summit', 'Crane'],
  paint=[], tier='mid', found='minecraft:stone_bricks',
  P=pal('grass_block', 'stone', 'red_terracotta', 'gold_block', 'green_terracotta', 'stripped_dark_oak_log', 'dark_oak_planks', 'lantern', 'polished_andesite', wool='red_wool'),
  centre=['pagoda_big', 'monastery'], scatter=['pagoda', 'arch', 'ring', 'statue'],
  about='Sheer green cliffs, pagodas and a monastery of masters.')
T(id='geyser', name='Geyser Isle', color='white', biome='the_great_outdoors:grand_geyser_fields', req=TGO, dist=18000, weight=2,
  waystone='waystones:waystone', names=['Geysers', 'Springs', 'Steam', 'Vents', 'Thermae', 'Boil'],
  paint=[['minecraft:grass_block', 'minecraft:calcite']], tier='mid', found='minecraft:calcite',
  P=pal('calcite', 'stone', 'calcite', 'dripstone_block', 'smooth_quartz', 'quartz_pillar', 'smooth_stone', 'sea_lantern', 'smooth_quartz', wool='light_blue_wool'),
  centre=['springs', 'bathhouse'], scatter=['pool', 'spikes', 'well', 'ring'],
  about='Hot springs and roaring geysers; the bathhouse is open.')
T(id='dunes', name='Dune Isle', color='yellow', biome='natures_spirit:scorched_dunes', req=NS, dist=20000, weight=3,
  waystone='waystones:sandy_waystone', names=['Dunes', 'Mirage', 'Oasis', 'Sandsea', 'Sirocco', 'Sphinx'],
  paint=[['minecraft:grass_block', 'minecraft:sand'], ['minecraft:dirt', 'minecraft:sandstone']], tier='mid', found='minecraft:sandstone',
  P=pal('sand', 'sandstone', 'sandstone', 'chiseled_sandstone', 'cut_sandstone', 'smooth_sandstone', 'smooth_sandstone', 'lantern', 'cut_sandstone', wool='yellow_wool', seat='sandstone_slab'),
  centre=['pyramid', 'oasis'], scatter=['obelisk', 'statue', 'ruin', 'camp'],
  about='Rolling dunes, a buried pyramid and an oasis that might be a mirage.')
T(id='pirate', name='Pirate Haven', color='dark_red', biome=None, req=SWASH, dist=20000, weight=3,
  waystone='waystones:waystone', names=['Haven', 'Smugglers', 'Rumport', 'Blackflag', 'Cutthroat', 'Tortuga'],
  paint=[], tier='mid', found='minecraft:spruce_planks',
  P=pal('grass_block', 'dirt', 'spruce_planks', 'stripped_dark_oak_log', 'dark_oak_planks', 'dark_oak_log', 'spruce_planks', 'lantern', 'gravel', wool='black_wool'),
  centre=['op_pirate_port', 'op_tavern'], scatter=['op_cannon_battery', 'op_bounty_board', 'op_crows_nest', 'op_wreck', 'op_x_marks'],
  about='A free port of the swashbucklers: taverns, cannons and buried gold.', reuse=True)
T(id='mesa', name='Red Rock Mesa', color='red', biome='biomeswevegone:red_rock_peaks', req=BWG, dist=24000, weight=3,
  waystone='waystones:sandy_waystone', names=['Mesa', 'Canyon', 'Butte', 'Gulch', 'Redrock', 'Outpost'],
  paint=[['minecraft:grass_block', 'minecraft:red_sand'], ['minecraft:dirt', 'minecraft:terracotta']], tier='mid', found='minecraft:terracotta',
  P=pal('red_sand', 'terracotta', 'stripped_acacia_log', 'orange_terracotta', 'acacia_planks', 'acacia_log', 'acacia_planks', 'lantern', 'packed_mud', wool='brown_wool', seat='acacia_slab'),
  centre=['saloon', 'fort'], scatter=['watchtower', 'ruin', 'camp', 'bones'],
  about='Red canyons, a frontier saloon and the bones of something big.')
T(id='frost', name='Frostfang Isle', color='aqua', biome='biomeswevegone:shattered_glacier', req=BWG, dist=28000, weight=3,
  waystone='waystones:deepslate_waystone', names=['Frostfang', 'Rime', 'Glacier', 'Hoarfrost', 'Icefall', 'Winterhold'],
  paint=[['minecraft:grass_block', 'minecraft:snow_block'], ['minecraft:dirt', 'minecraft:packed_ice']], tier='mid', found='minecraft:packed_ice',
  P=pal('snow_block', 'packed_ice', 'spruce_planks', 'blue_ice', 'packed_ice', 'stripped_spruce_log', 'spruce_planks', 'soul_lantern', 'packed_ice', wool='light_blue_wool'),
  centre=['icespire', 'frostcamp'], scatter=['spikes_ice', 'hut', 'camp', 'obelisk'],
  about='Shattered glaciers, ice spires and the camps of those who survived the storm.')
T(id='mystic', name='Mystic Grove', color='light_purple', biome='biomesoplenty:mystic_grove', req=BOP, dist=30000, weight=3,
  waystone='waystones:mossy_waystone', names=['Faewood', 'Glimmer', 'Wisp', 'Moonglade', 'Dreaming', 'Elder'],
  paint=[], tier='mid', found='minecraft:mossy_stone_bricks',
  P=pal('grass_block', 'dirt', 'amethyst_block', 'purpur_block', 'purple_stained_glass', 'stripped_cherry_log', 'moss_block', 'end_rod', 'moss_block', wool='magenta_wool', glass='purple_stained_glass_pane'),
  centre=['fairy', 'moontower'], scatter=['ring', 'shroom', 'arch', 'tree'],
  about='Pink trees, fairy rings and a moon tower that hums at night.')
T(id='aurora', name='Aurora Isle', color='aqua', biome='biomesoplenty:auroral_garden', req=BOP, dist=32000, weight=2,
  waystone='waystones:waystone', names=['Aurora', 'Lights', 'Northlight', 'Starfall', 'Glow', 'Polaris'],
  paint=[], tier='mid', found='minecraft:snow_block',
  P=pal('snow_block', 'dirt', 'white_concrete', 'light_blue_concrete', 'cyan_stained_glass', 'quartz_pillar', 'smooth_quartz', 'sea_lantern', 'packed_ice', wool='cyan_wool', glass='light_blue_stained_glass_pane'),
  centre=['observatory', 'icespire'], scatter=['obelisk', 'ring', 'spikes_ice', 'hut'],
  about='Pastel snow under a sky that never stops shimmering; the observatory watches it.')
T(id='spider', name='Spider Hollow', color='dark_gray', biome='biomesoplenty:dead_forest', req=BOP, dist=40000, weight=2,
  waystone='waystones:deepslate_waystone', names=['Silkwood', 'Webs', 'Brood', 'Cocoon', 'Widow', 'Lurk'],
  paint=[['minecraft:grass_block', 'minecraft:coarse_dirt']], tier='late', found='minecraft:deepslate_bricks',
  P=pal('coarse_dirt', 'dirt', 'deepslate_bricks', 'cobweb', 'cobbled_deepslate', 'dark_oak_log', 'deepslate_tiles', 'soul_lantern', 'rooted_dirt', wool='gray_wool'),
  centre=['nest', 'deadtower'], scatter=['webs', 'ruin', 'bones', 'ring'],
  about='Dead trees strung with silk. Something in the middle is still spinning.')
T(id='witchwood', name='Witchwood', color='dark_purple', biome='biomeswevegone:weeping_witch_forest', req=BWG, dist=38000, weight=3,
  waystone='waystones:deepslate_waystone', names=['Coven', 'Hex', 'Witchwood', 'Cauldron', 'Thornwick', 'Nightshade'],
  paint=[], tier='late', found='minecraft:deepslate_bricks',
  P=pal('grass_block', 'dirt', 'dark_oak_planks', 'crying_obsidian', 'purple_terracotta', 'dark_oak_log', 'dark_oak_planks', 'soul_lantern', 'podzol', wool='purple_wool'),
  centre=['witchtower', 'coven'], scatter=['witchhut', 'ring', 'statue', 'ruin'],
  about='A coven lives here. The trees weep; do not ask why.')
T(id='blackforest', name='Black Forest', color='dark_gray', biome='biomeswevegone:black_forest', req=BWG, dist=48000, weight=3,
  waystone='waystones:deepslate_waystone', names=['Blackwood', 'Gloom', 'Hunter', 'Ravens', 'Thicket', 'Grim'],
  paint=[], tier='late', found='minecraft:cobbled_deepslate',
  P=pal('podzol', 'dirt', 'deepslate_bricks', 'cracked_deepslate_bricks', 'deepslate_tiles', 'dark_oak_log', 'dark_oak_planks', 'soul_lantern', 'coarse_dirt', wool='black_wool'),
  centre=['chapel', 'deadtower'], scatter=['ruin', 'camp', 'ring', 'statue'],
  about='A forest so thick the sun gives up. A chapel stands where no one prays any more.')
T(id='tangle', name='Enchanted Tangle', color='blue', biome='biomeswevegone:enchanted_tangle', req=BWG, dist=54000, weight=2,
  waystone='waystones:waystone', names=['Tangle', 'Rune', 'Enchanted', 'Arcanum', 'Glyph', 'Spellwood'],
  paint=[], tier='late', found='minecraft:prismarine_bricks',
  P=pal('grass_block', 'dirt', 'prismarine_bricks', 'lapis_block', 'dark_prismarine', 'warped_stem', 'prismarine', 'sea_lantern', 'warped_wart_block', wool='blue_wool', glass='blue_stained_glass_pane'),
  centre=['moontower', 'fairy'], scatter=['obelisk', 'arch', 'ring', 'tree'],
  about='Blue woods alive with old enchantments, runestones and a tower of the moon.')
T(id='wasteland', name='Cursed Wastes', color='dark_red', biome='biomesoplenty:wasteland', req=BOP, dist=60000, weight=3,
  waystone='waystones:blackstone_waystone', names=['Wastes', 'Blight', 'Ruin', 'Barrens', 'Desolation', 'Graves'],
  paint=[['minecraft:grass_block', 'minecraft:coarse_dirt'], ['minecraft:sand', 'minecraft:gravel']], tier='late', found='minecraft:cracked_stone_bricks',
  P=pal('coarse_dirt', 'gravel', 'cracked_stone_bricks', 'cracked_polished_blackstone_bricks', 'blackstone', 'polished_basalt', 'cobbled_deepslate', 'soul_lantern', 'gravel', wool='gray_wool'),
  centre=['citadel', 'graveyard'], scatter=['ruin', 'bones', 'obelisk', 'statue'],
  about='Nothing grows. The dead are restless and the old citadel is not empty.')
T(id='skyris', name='Skyris Heights', color='white', biome='biomeswevegone:skyris_vale', req=BWG, dist=64000, weight=2,
  waystone='waystones:waystone', names=['Heights', 'Vale', 'Spires', 'Highreach', 'Crown', 'Zenith'],
  paint=[], tier='late', found='minecraft:smooth_quartz',
  P=pal('grass_block', 'stone', 'smooth_quartz', 'gold_block', 'quartz_bricks', 'quartz_pillar', 'smooth_quartz', 'sea_lantern', 'smooth_stone', wool='white_wool', glass='white_stained_glass_pane'),
  centre=['temple', 'observatory'], scatter=['arch', 'obelisk', 'statue', 'pagoda'],
  about='White spires among the clouds of a high vale: a temple to those who climbed first.')
T(id='dragon', name="Dragon's Rest", color='gold', biome='biomesoplenty:volcanic_plains', req=BOP, dist=70000, weight=2,
  waystone='waystones:blackstone_waystone', names=['Dragonrest', 'Wyrmfall', 'Scale', 'Pyre', 'Hoard', 'Cinderwing'],
  paint=[['minecraft:grass_block', 'minecraft:basalt'], ['minecraft:dirt', 'minecraft:blackstone']], tier='late', found='minecraft:blackstone',
  P=pal('basalt', 'blackstone', 'polished_blackstone_bricks', 'gold_block', 'blackstone', 'polished_basalt', 'polished_blackstone', 'soul_lantern', 'smooth_basalt', wool='red_wool'),
  centre=['dragonskull', 'hoard'], scatter=['bones', 'spikes_fire', 'obelisk', 'ruin'],
  about='Where old dragons came to die: their bones, their hoard, and a warning of what waits at the end.')

# ------------------------------------------------------------------------------------------------ builders
def mk(kind, P, tier, seed):
    rnd = random.Random(seed)
    if kind in ('hut', 'witchhut'):
        b = B(15, 14, 15); b.ground(P['top'], P['sub'])
        hut(b, 3, 3, 9, 8, 5 if kind == 'hut' else 6, P, tier)
        if kind == 'witchhut': b.set(7, 3, 12, S('cauldron')); b.set(8, 3, 12, S('brewing_stand'))
        return b
    if kind == 'well':
        b = B(11, 9, 11); b.ground(P['top'], P['sub']); well(b, 5, 5, P, S('water', level=0)); return b
    if kind == 'pool':
        b = B(17, 6, 15); b.ground(P['top'], P['sub']); pool(b, 8, 7, 5, 4, P, S('water', level=0))
        for (x, z) in ((2, 2), (14, 12)): b.set(x, 3, z, P['light'])
        return b
    if kind == 'ring':
        b = B(17, 9, 17); b.ground(P['top'], P['sub']); ring(b, 8, 8, 6, 8, 4, P); b.set(8, 3, 8, P['accent']); return b
    if kind == 'obelisk':
        b = B(9, 16, 9); b.ground(P['top'], P['sub']); obelisk(b, 4, 4, 12, P); return b
    if kind == 'arch':
        b = B(13, 12, 7); b.ground(P['top'], P['sub']); arch(b, 6, 3, 8, 7, P); return b
    if kind == 'tree':
        b = B(15, 16, 15); b.ground(P['top'], P['sub'])
        log = P['pillar']
        leaves = {'Name': 'minecraft:oak_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}
        if 'cherry' in log['Name'] or 'mystic' in str(P['light']): leaves = {'Name': 'minecraft:cherry_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}
        if 'spruce' in log['Name']: leaves = {'Name': 'minecraft:spruce_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}
        if 'jungle' in log['Name']: leaves = {'Name': 'minecraft:jungle_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}
        if 'warped' in log['Name']: leaves = S('warped_wart_block')
        if 'mangrove' in log['Name']: leaves = {'Name': 'minecraft:mangrove_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}
        if 'quartz' in log['Name'] or 'basalt' in log['Name']: log, leaves = S('oak_log', axis='y'), {'Name': 'minecraft:azalea_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}
        tree(b, 7, 7, 8, log, leaves, crown=4)
        return b
    if kind == 'camp':
        b = B(15, 8, 15); b.ground(P['top'], P['sub']); camp(b, 7, 7, P, tier); return b
    if kind == 'statue':
        b = B(9, 16, 9); b.ground(P['top'], P['sub']); statue(b, 4, 4, P); return b
    if kind == 'ruin':
        b = B(15, 9, 15); b.ground(P['top'], P['sub']); ruin(b, 2, 2, 11, 11, 5, P, tier, seed); return b
    if kind == 'bones':
        b = B(23, 12, 11); b.ground(P['top'], P['sub']); bones(b, 9, 5, 14, P); return b
    if kind in ('shroom', 'shroomb'):
        b = B(13, 16, 13); b.ground(P['top'], P['sub'])
        mushroom(b, 6, 6, 9, S('red_mushroom_block') if kind == 'shroom' else S('brown_mushroom_block'), S('mushroom_stem'), r=4); return b
    if kind == 'pagoda':
        b = B(13, 20, 13); b.ground(P['top'], P['sub']); pagoda(b, 6, 6, 3, P, tier); return b
    if kind == 'watchtower':
        b = B(11, 18, 11); b.ground(P['top'], P['sub']); tower(b, 5, 5, 2, 11, P, tier, roof=False); return b
    if kind in ('spikes', 'spikes_ice', 'spikes_fire'):
        b = B(17, 18, 17); b.ground(P['top'], P['sub'])
        mat, tip = {'spikes': (S('dripstone_block'), S('pointed_dripstone', thickness='tip', vertical_direction='up', waterlogged=False)),
                    'spikes_ice': (S('packed_ice'), S('blue_ice')), 'spikes_fire': (S('magma_block'), S('blackstone'))}[kind]
        spikes(b, 8, 8, 6, 12, mat, tip, seed); return b
    if kind == 'webs':
        b = B(15, 10, 15); b.ground(P['top'], P['sub'])
        for i in range(30): b.set(rnd.randint(1, 13), rnd.randint(3, 8), rnd.randint(1, 13), S('cobweb'))
        for (x, z) in ((3, 3), (11, 4), (7, 11)):
            for y in range(3, 8): b.set(x, y, z, P['pillar'])
        b.set(7, 3, 7, S('spawner'), {'id': 'minecraft:mob_spawner', 'SpawnData': {'entity': {'id': 'minecraft:cave_spider'}}})
        put_chest(b, 8, 3, 7, tier); return b
    raise ValueError(kind)

def mk_centre(kind, P, tier, seed):
    b = B(47, 34, 47); b.ground(P['top'], P['sub'])
    c = plaza(b, P)
    rnd = random.Random(seed)
    def side(x, z): path(b, c, c, x, z, P)
    if kind in ('windmill', 'farmstead', 'lodge', 'barn', 'saloon', 'bathhouse', 'coven', 'chapel', 'monastery', 'stilts', 'frostcamp', 'tiki', 'gazebo'):
        # a main building to the north, two small ones and a feature to the south
        side(c, 10); side(10, c); side(36, c)
        if kind == 'windmill': windmill(b, c, 9, P, tier)
        elif kind == 'gazebo':
            for (dx, dz) in ((-3, -3), (3, -3), (-3, 3), (3, 3)):
                for y in range(3, 7): b.set(c + dx, y, 9 + dz, P['pillar'])
            b.fill(c - 4, 7, 5, c + 4, 7, 13, P['roof']); b.fill(c - 2, 8, 7, c + 2, 8, 11, P['roof']); b.set(c, 6, 9, S('lantern', hanging=True))
            put_chest(b, c, 3, 9, tier)
        elif kind == 'stilts':
            for (x0, z0) in ((c - 6, 3), (c + 2, 4)):
                for (dx, dz) in ((0, 0), (6, 0), (0, 6), (6, 6)):
                    for y in range(3, 7): b.set(x0 + dx, y, z0 + dz, P['pillar'])
                hut(b, x0, z0, 7, 7, 4, P, tier, y0=8)
                for y in range(3, 8): b.set(x0 + 3, y, z0 - 1, S('ladder', facing='north'))
        elif kind == 'monastery': pagoda(b, c, 10, 4, P, tier); hut(b, 4, 4, 9, 9, 5, P, tier); hut(b, 34, 4, 9, 9, 5, P, tier)
        elif kind == 'frostcamp': camp(b, c, 10, P, tier); spikes(b, 8, 8, 4, 10, S('packed_ice'), S('blue_ice'), seed)
        elif kind == 'tiki':
            hut(b, c - 5, 3, 11, 9, 5, P, tier)
            for (x, z) in ((6, 6), (40, 8)): tree(b, x, z, 9, S('jungle_log', axis='y'), {'Name': 'minecraft:jungle_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}, crown=3)
        else:
            hut(b, c - 7, 2, 15, 11, 7 if kind in ('barn', 'chapel', 'saloon') else 6, P, tier)
            if kind == 'chapel': tower(b, c + 9, 6, 2, 14, P, tier)
            if kind == 'bathhouse': pool(b, 10, 36, 6, 5, P, S('water', level=0)); pool(b, 36, 36, 6, 5, P, S('water', level=0))
            if kind == 'coven': ring(b, c, 36, 6, 7, 4, P); b.set(c, 3, 36, S('cauldron'))
        hut(b, 4, 18, 8, 8, 4, P, tier); hut(b, 35, 18, 8, 8, 4, P, tier)
        if kind not in ('bathhouse', 'coven'): well(b, c, 37, P, S('water', level=0))
    elif kind in ('ringwood', 'fairy', 'scarecrows', 'graveyard', 'springs', 'oasis', 'nest', 'shroomgrove', 'treehouse', 'hoard'):
        if kind == 'ringwood': ring(b, c, c, 13, 12, 5, P); [tree(b, x, z, 7, P['pillar'], {'Name': 'minecraft:oak_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}, crown=3) for (x, z) in ((6, 6), (40, 6), (6, 40), (40, 40))]
        if kind == 'fairy':
            ring(b, c, c, 9, 10, 3, P); ring(b, c, c, 16, 14, 2, P)
            for (x, z) in ((7, 7), (39, 9), (8, 38), (38, 38)): mushroom(b, x, z, 6, S('red_mushroom_block'), S('mushroom_stem'), r=3)
        if kind == 'scarecrows':
            for i in range(8):
                x, z = rnd.randint(4, 42), rnd.randint(4, 42)
                if abs(x - c) < 7 and abs(z - c) < 7: continue
                for y in range(3, 5): b.set(x, y, z, P['pillar'])
                b.set(x - 1, 5, z, S('stick') if False else P['pillar']); b.set(x + 1, 5, z, P['pillar']); b.set(x, 5, z, S('hay_block')); b.set(x, 6, z, S('carved_pumpkin', facing='south'))
            for x in range(3, 44, 3):
                for z in range(3, 44, 5):
                    if abs(x - c) > 6 or abs(z - c) > 6: b.set(x, 3, z, S('pumpkin'), keep=True)
            hut(b, 4, 4, 9, 9, 5, P, tier)
        if kind == 'graveyard':
            for x in range(6, 41, 4):
                for z in range(6, 41, 5):
                    if abs(x - c) < 7 and abs(z - c) < 7: continue
                    b.set(x, 3, z, S('cobblestone_wall', up=True)); b.set(x, 4, z, S('stone_brick_wall', up=True)) if (x + z) % 3 else None
            tower(b, 9, 9, 3, 16, P, tier); bones(b, 34, 36, 12, P)
        if kind == 'springs':
            for (x, z, rx, rz) in ((10, 10, 5, 4), (36, 12, 4, 5), (12, 36, 5, 5), (35, 35, 6, 4)): pool(b, x, z, rx, rz, P, S('water', level=0))
            spikes(b, c, 8, 3, 8, S('dripstone_block'), S('calcite'), seed, spread=3)
        if kind == 'oasis':
            pool(b, c, 10, 8, 5, P, S('water', level=0))
            for (x, z) in ((10, 6), (36, 8), (12, 16)): tree(b, x, z, 8, S('jungle_log', axis='y'), {'Name': 'minecraft:jungle_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}, crown=3)
            camp(b, 34, 34, P, tier); obelisk(b, 10, 36, 11, P)
        if kind == 'nest':
            for i in range(80): b.set(rnd.randint(2, 44), rnd.randint(3, 14), rnd.randint(2, 44), S('cobweb'))
            for (x, z) in ((8, 8), (38, 8), (8, 38), (38, 38), (c, 6)):
                for y in range(3, 15): b.set(x, y, z, P['pillar'])
            for (x, z) in ((12, 12), (34, 34)):
                b.set(x, 3, z, S('spawner'), {'id': 'minecraft:mob_spawner', 'SpawnData': {'entity': {'id': 'minecraft:spider'}}})
                put_chest(b, x + 1, 3, z, tier)
        if kind == 'shroomgrove':
            for (x, z, h) in ((8, 8, 12), (38, 9, 14), (9, 37, 10), (37, 36, 13), (c, 7, 9)):
                mushroom(b, x, z, h, S('red_mushroom_block') if (x + z) % 2 else S('brown_mushroom_block'), S('mushroom_stem'), r=5)
            camp(b, c, 36, P, tier)
        if kind == 'treehouse':
            tree(b, 10, 10, 16, P['pillar'], {'Name': 'minecraft:spruce_leaves', 'Properties': {'persistent': 'true', 'distance': '1', 'waterlogged': 'false'}}, crown=5)
            hut(b, 6, 15, 9, 7, 4, P, tier, y0=13)
            for y in range(3, 13): b.set(10, y, 14, S('ladder', facing='south'))
            camp(b, 35, 34, P, tier)
        if kind == 'hoard':
            for i in range(140):
                x, z = c + rnd.randint(-10, 10), 10 + rnd.randint(-6, 6)
                h = max(0, 4 - int(math.hypot(x - c, (z - 10) * 1.5) / 3))
                for y in range(3, 3 + h): b.set(x, y, z, S('gold_block') if rnd.random() < 0.4 else S('raw_gold_block'))
            put_chest(b, c, 8, 10, tier); bones(b, c - 4, 36, 16, P)
        if kind in ('ringwood', 'fairy', 'scarecrows', 'graveyard'): well(b, c, 37, P, S('water', level=0)) if kind == 'ringwood' else None
    elif kind in ('lighthouse', 'shroomtower', 'icespire', 'moontower', 'witchtower', 'deadtower', 'observatory', 'fort', 'citadel', 'temple', 'pyramid', 'pagoda_big', 'dragonskull'):
        if kind == 'lighthouse': tower(b, c, 9, 4, 20, P, tier); b.set(c, 26, 9, S('glowstone'))
        if kind == 'shroomtower': mushroom(b, c, 10, 18, S('red_mushroom_block'), S('mushroom_stem'), r=7); hut(b, 4, 30, 8, 8, 4, P, tier)
        if kind == 'icespire': spikes(b, c, 10, 7, 22, S('packed_ice'), S('blue_ice'), seed, spread=6); camp(b, 36, 34, P, tier)
        if kind in ('moontower', 'witchtower', 'deadtower'): tower(b, c, 9, 4, 18 if kind != 'deadtower' else 14, P, tier, roof=(kind != 'deadtower'))
        if kind == 'witchtower': ring(b, c, 37, 6, 7, 3, P)
        if kind == 'observatory':
            tower(b, c, 9, 4, 12, P, tier, roof=False)
            for x in range(c - 4, c + 5):
                for z in range(5, 14):
                    for y in range(16, 21):
                        d = math.sqrt((x - c) ** 2 + (z - 9) ** 2 + (y - 16) ** 2)
                        if 3.6 <= d <= 4.5: b.set(x, y, z, P['glass'] if y > 17 else P['roof'])
        if kind in ('fort', 'citadel'):
            b.fill(4, 3, 3, 42, 3, 3, P['wall']); b.fill(4, 4, 3, 42, 6, 3, P['wall'])
            b.fill(4, 3, 3, 4, 6, 18, P['wall']); b.fill(42, 3, 3, 42, 6, 18, P['wall'])
            for x in range(4, 43, 2): b.set(x, 7, 3, P['accent'])
            for (x, z) in ((4, 3), (42, 3)): tower(b, x, z + 2, 2, 11, P, tier, roof=(kind == 'fort'))
            hut(b, c - 6, 6, 13, 9, 6, P, tier)
        if kind == 'temple':
            b.fill(c - 9, 3, 4, c + 9, 3, 16, P['floor'])
            for x in range(c - 8, c + 9, 4):
                for z in (5, 15):
                    for y in range(4, 11): b.set(x, y, z, P['pillar'])
            b.fill(c - 9, 11, 4, c + 9, 11, 16, P['wall']); b.fill(c - 7, 12, 6, c + 7, 12, 14, P['roof'])
            statue(b, c, 10, P, y0=4); put_chest(b, c + 3, 4, 10, tier)
        if kind == 'pyramid':
            for i in range(10):
                b.fill(c - 11 + i, 3 + i, 1 + i, c + 11 - i, 3 + i, 21 - i, P['wall'] if i % 3 else P['accent'])
            b.fill(c - 2, 3, 1, c + 2, 6, 6, None); put_chest(b, c, 3, 10, tier)
            b.set(c, 3, 9, S('tnt')) if False else None
        if kind == 'pagoda_big': pagoda(b, c, 10, 5, P, tier)
        if kind == 'dragonskull':
            bones(b, c - 6, 9, 22, P)
            b.fill(c + 6, 3, 5, c + 14, 9, 13, S('bone_block'), hollow=True)
            for (x, z) in ((c + 9, 5), (c + 11, 13)): b.set(x, 6, z, S('soul_lantern'))
            put_chest(b, c + 10, 4, 9, tier)
        # two small buildings to the south whatever the tower
        side(c, 36)
        if kind not in ('shroomtower', 'icespire'): hut(b, 6, 32, 8, 8, 4, P, tier)
        if kind not in ('icespire',): ring(b, 37, 36, 5, 6, 3, P)
    else:
        raise ValueError(kind)
    clear_mid(b)
    return b

def main():
    os.makedirs(OUT, exist_ok=True)
    tiers_used = set()
    islands = []
    for t in TYPES:
        P = t['P']
        templates, centre, scatter = {}, [], []
        if t.get('reuse'):
            centre, scatter = t['centre'], [{'id': s, 'weight': 10} for s in t['scatter']]
        else:
            for i, k in enumerate(t['centre']):
                name = t['id'] + '_' + k
                templates[name] = {'size': mk_centre(k, P, t['tier'], zlib.crc32((t['id'] + '/' + k).encode()) & 0xffff).save(name)}
                centre.append(name)
            for i, k in enumerate(t['scatter']):
                name = t['id'] + '_' + k
                templates[name] = {'size': mk(k, P, t['tier'], zlib.crc32((t['id'] + '/' + k).encode()) & 0xffff).save(name)}
                scatter.append({'id': name, 'weight': 10})
        tiers_used.add(t['tier'])
        islands.append((t, templates, centre, scatter))
    return islands

if __name__ == '__main__':
    random.seed(310)
    os.environ['PYTHONHASHSEED'] = '0'
    res = main()
    order = 140
    idx_lines = []
    for t, templates, centre, scatter in res:
        d = {'id': t['id'], 'order': order, 'kind': 'dressed', 'name': t['name'], 'color': t['color'], 'weight': t['weight'],
             'minDistance': t['dist'], 'requiresMod': t['req'], 'mobs': {'namespaces': []}, 'elevation': 'any', 'names': t['names'],
             'waystone': t['waystone'], 'biome': t['biome'], 'foundation': t['found'], 'paint': t['paint'],
             'landmarks': {'density': 1, 'center': centre, 'scatter': scatter}}
        if templates: d['templates'] = templates
        order += 1
        head = '// %s (STODD Core 3.10): %s\n//\n// Built into STODD Core. Do not edit this copy: put a file with the same "id" (only the fields you want to\n// change) in config/stodd/content/islands/. Field reference: config/stodd/content/README.md\n' % (t['name'], t['about'])
        body = json.dumps(d, indent=2)
        open(os.path.join(TREE, 'stodd_content/islands', t['id'] + '.json'), 'w').write(head + body + '\n')
        idx_lines.append('islands/' + t['id'] + '.json')
    print('\n'.join(idx_lines))
    print(len(res), 'island types')
