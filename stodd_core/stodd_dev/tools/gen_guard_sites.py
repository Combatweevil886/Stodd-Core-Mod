"""STODD Core 3.11: the structures of the new Road Poneglyph guardians (data/stodd/structures/isle/):
   guard_wreck    the Captain's Wreck (the Drunken Captain, Road II): a galleon run aground in the sand, its fore mast still
                  standing, the main mast snapped and lying on the beach, a breach in its side showing the hold (where the
                  caged Road Poneglyph stands); the captain sleeps in his cabin at the stern, the Captain's Keg by his chair
   guard_castle   the Ruined Castle (the Ruined Sorcerer, Road I): broken curtain walls, four corner towers (two fallen), a
                  gatehouse, graves and dead trees in the courtyard, a roofless throne hall; the Bride's Coffin on the dais
                  before a cracked throne, four unlit soul-fire wards round it, the caged Road Poneglyph in the courtyard
                  before the hall
Both 47 x 47, three ground layers (y 0-2), the courtyard (foot) at y 3, as GuardianSpecs.java and SPEC in
70_road_guardians.js say. Checks the pedestal, the cage's room and the wards and fails loudly if they are off.
usage: python3 -I gen_guard_sites.py <tree>"""
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_isles as gi
from gen_isles import B, S

TREE = sys.argv[1]
N = 47
# the numbers GuardianSpecs.java / 70_road_guardians.js use
WRECK = {'ped': (9, 10, 23), 'cage': (23, 3, 21), 'arena': (23, 3, 23), 'pedBlock': 'stodd:captains_keg'}
CASTLE = {'ped': (23, 4, 13), 'cage': (15, 3, 29), 'arena': (23, 3, 20), 'pedBlock': 'stodd:bride_coffin',
          'wards': [(16, 4, 12), (30, 4, 12), (16, 4, 20), (30, 4, 20)]}

def pick(rnd, opts):
    t = sum(w for _, w in opts); r = rnd.random() * t
    for v, w in opts:
        r -= w
        if r <= 0: return v
    return opts[-1][0]

def chest_at(b, x, y, z, table, facing='north'):
    b.set(x, y, z, S('chest', facing=facing, type='single', waterlogged=False), {'id': 'minecraft:chest', 'LootTable': table})

def barrel_at(b, x, y, z, table):
    b.set(x, y, z, S('barrel', facing='up', open=False), {'id': 'minecraft:barrel', 'LootTable': table})

def clear(b, x0, y0, z0, x1, y1, z1):
    b.fill(x0, y0, z0, x1, y1, z1, S('air'))

# =============================================================================================== the Captain's Wreck
def wreck():
    rnd = random.Random(3111)
    b = B(N, 34, N)
    for x in range(N):
        for z in range(N):
            b.set(x, 0, z, S('sandstone')); b.set(x, 1, z, S('sand'))
            b.set(x, 2, z, pick(rnd, [(S('sand'), 14), (S('gravel'), 2), (S('coarse_dirt'), 1)]))
    CZ = 23
    HULL, DECK, TRIM, RIB = S('dark_oak_planks'), S('spruce_planks'), S('stripped_dark_oak_log', axis='x'), S('dark_oak_log', axis='x')
    def hw(x):                                    # half width of the hull at x (stern 5 ... bow tip 41)
        if x < 5 or x > 41: return -1
        if x <= 30: return 6 if x >= 8 else 5
        return int(round(6 * (1 - ((x - 30) / 11.0) ** 1.6)))
    def deck_y(x):                                # the deck rises a little toward the bow
        return 9 + (1 if x >= 34 else 0) + (1 if x >= 38 else 0)
    # the hull: plank sides from y 2 (buried in the sand) up to the deck, the floor of the hold at y 2
    for x in range(5, 42):
        w = hw(x)
        if w < 0: continue
        dy = deck_y(x)
        for y in range(2, dy + 1):
            ww = w - (1 if y == 2 else 0) - (1 if y == 3 and w > 3 else 0) * 0
            for z in range(CZ - ww, CZ + ww + 1):
                edge = abs(z - CZ) == ww or x == 5 or (w == 0)
                if y == 2: b.set(x, y, z, HULL)                    # the floor of the hold
                elif y == dy: b.set(x, y, z, DECK if not edge else TRIM)
                elif edge: b.set(x, y, z, HULL if (y + x) % 7 else RIB)
                else: b.set(x, y, z, S('air'))
        # the gunwale rail
        for z in (CZ - w, CZ + w):
            if x % 2 == 0 or x < 15: b.set(x, dy + 1, z, S('dark_oak_fence'))
        if x == 5:
            for z in range(CZ - w, CZ + w + 1): b.set(x, dy + 1, z, S('dark_oak_fence'))
    # the keel runs out under the bow, the bowsprit over it
    for k in range(6):
        b.set(41 + min(k, 2), 2 + (1 if k > 2 else 0), CZ, RIB)
        b.set(41 + k, 11 + k // 2, CZ, S('stripped_spruce_log', axis='x'))
    b.set(46, 14, CZ, S('dark_oak_fence'))
    # the stern castle: the captain's cabin (y 10-13 inside), its roof the poop deck (y 14) with the helm
    for x in range(5, 15):
        w = hw(x)
        for z in range(CZ - w, CZ + w + 1):
            edge = abs(z - CZ) == w or x in (5, 14)
            for y in range(10, 14):
                b.set(x, y, z, (S('dark_oak_log', axis='y') if (x in (5, 14) and abs(z - CZ) in (0, w)) else S('spruce_planks')) if edge else S('air'))
            b.set(x, 14, z, DECK if not edge else TRIM)
            if edge and (x + z) % 2 == 0: b.set(x, 15, z, S('dark_oak_fence'))
    # cabin windows, the door onto the main deck
    for z in (CZ - 3, CZ - 2, CZ + 2, CZ + 3): b.set(5, 12, z, S('glass_pane'))
    for x in (8, 11): b.set(x, 12, CZ - hw(x), S('glass_pane')); b.set(x, 12, CZ + hw(x), S('glass_pane'))
    b.set(14, 10, CZ, S('dark_oak_door', facing='east', half='lower', hinge='left', open=True, powered=False))
    b.set(14, 11, CZ, S('dark_oak_door', facing='east', half='upper', hinge='left', open=True, powered=False))
    # inside the cabin: his chair, the Captain's Keg beside it, a table of empty bottles, his chest, his maps
    px, py, pz = WRECK['ped']
    b.set(7, 10, CZ, S('dark_oak_stairs', facing='west', half='bottom', shape='straight', waterlogged=False))   # the chair (he sits facing the bow)
    b.set(px, py, pz, S(WRECK['pedBlock']))
    for z in (CZ - 2, CZ + 2):
        b.set(9, 10, z, S('dark_oak_fence')); b.set(9, 11, z, S('dark_oak_pressure_plate', powered=False))
    b.set(10, 10, CZ - 1, S('dark_oak_fence')); b.set(10, 11, CZ - 1, S('flower_pot'))
    b.set(10, 10, CZ + 1, S('dark_oak_fence')); b.set(10, 11, CZ + 1, S('candle', candles=3, lit=False, waterlogged=False))
    chest_at(b, 6, 10, CZ + 4, 'stodd:chests/captains_cabin', 'east')
    b.set(6, 10, CZ - 4, S('bookshelf')); b.set(6, 11, CZ - 4, S('bookshelf'))
    b.set(12, 10, CZ - 4, S('barrel', facing='up', open=False)); b.set(12, 10, CZ + 4, S('barrel', facing='up', open=False))
    b.set(7, 10, CZ - 3, S('red_carpet')); b.set(8, 10, CZ - 3, S('red_carpet'))
    for x in (7, 11):
        b.set(x, 13, CZ, S('lantern', hanging=True, waterlogged=False))
    # the helm on the poop deck
    b.set(12, 15, CZ, S('dark_oak_fence'))
    for dz, dy in ((-1, 16), (1, 16), (0, 17), (-1, 17), (1, 17)): b.set(12, dy, CZ + dz, S('dark_oak_fence'))
    b.set(12, 16, CZ, S('lodestone'))
    # masts: the fore mast stands (yard, torn sail, crow's nest, a black flag), the main mast is snapped, the mizzen too
    def mast(x, top):
        for y in range(3, top + 1): b.set(x, y, CZ, S('stripped_spruce_log', axis='y'))
    mast(33, 29); mast(19, 17); mast(10, 21)
    for y in (18, 19):                            # the jagged end of the main mast
        if y == 18: b.set(19, y, CZ, S('spruce_fence'))
    for z in range(CZ - 7, CZ + 8): b.set(33, 24, z, S('stripped_spruce_log', axis='z'))      # the yard
    for y in range(14, 24):                       # the torn sail under it
        for z in range(CZ - 6, CZ + 7):
            if rnd.random() < 0.18 + 0.05 * (24 - y) / 10: continue
            b.set(34, y, z, S(pick(rnd, [('white_wool', 6), ('light_gray_wool', 3), ('gray_wool', 1)])))
    for x in range(31, 36):                       # the crow's nest
        for z in range(CZ - 2, CZ + 3):
            if x in (31, 35) or z in (CZ - 2, CZ + 2): b.set(x, 27, z, S('spruce_fence'))
            b.set(x, 26, z, S('spruce_slab', type='top', waterlogged=False))
    b.set(33, 26, CZ, S('stripped_spruce_log', axis='y')); b.set(33, 27, CZ, S('stripped_spruce_log', axis='y'))
    b.set(32, 27, CZ + 1, S('skeleton_skull', rotation=12))
    for y in (29, 30):
        for z in (CZ + 1, CZ + 2, CZ + 3): b.set(33, y, z, S('black_wool'))
    b.set(33, 30, CZ + 2, S('white_wool'))       # a pale mark on the flag
    # the fallen top of the main mast, across the sand on the starboard side, its sail half buried
    for k in range(16):
        x, z = 19 + k // 5, CZ + 8 + k
        if z < N: b.set(x, 3, z, S('stripped_spruce_log', axis='z'))
    for k in range(10):
        for d in range(-2, 3):
            if rnd.random() < 0.55: b.set(20 + d + k // 4, 3, CZ + 12 + k, S(pick(rnd, [('white_wool', 4), ('light_gray_wool', 2)])), keep=True)
    # the breach in the starboard side: planks torn out over the hold, wreckage on the sand
    for x in range(21, 30):
        for y in range(3, 9):
            if y <= 7 or rnd.random() < 0.6: b.set(x, y, CZ + 6, S('air'))
        if rnd.random() < 0.6: b.set(x, 9, CZ + 6, S('air'))
    for k in range(26):
        x, z = 20 + rnd.randint(0, 11), CZ + 7 + rnd.randint(0, 6)
        b.set(x, 3, z, S(pick(rnd, [('dark_oak_slab', 4), ('dark_oak_planks', 2), ('spruce_slab', 2), ('dark_oak_fence', 1)])), keep=True)
    # holes in the deck
    for (x, z) in ((25, CZ - 3), (26, CZ - 3), (25, CZ - 2), (29, CZ + 2), (16, CZ + 1)):
        b.set(x, deck_y(x), z, S('air'))
    # the hold: the space for the cage (5 x 5 x 5 from the cage corner) stays empty; barrels, chests, bones
    chest_at(b, 30, 3, CZ - 4, 'stodd:chests/isle_early', 'south')
    chest_at(b, 15, 3, CZ + 4, 'stodd:chests/isle_early', 'north')
    for (x, z) in ((32, CZ - 3), (32, CZ - 2), (33, CZ - 3), (17, CZ - 4), (17, CZ - 3), (30, CZ + 4)):
        barrel_at(b, x, 3, z, 'stodd:chests/captains_stash')
    b.set(33, 4, CZ - 3, S('barrel', facing='up', open=False))
    for (x, z) in ((20, CZ + 3), (14, CZ - 2), (36, CZ + 1)):
        b.set(x, 3, z, S('bone_block', axis='x'))
    b.set(21, 3, CZ - 4, S('skeleton_skull', rotation=4)); b.set(13, 3, CZ + 3, S('skeleton_skull', rotation=9))
    for (x, y, z) in ((12, 8, CZ - 5), (36, 7, CZ + 2), (28, 8, CZ - 5), (8, 13, CZ - 4)):
        b.set(x, y, z, S('cobweb'))
    for x in (13, 28, 36):
        b.set(x, 8, CZ, S('chain', axis='y')); b.set(x, 7, CZ, S('lantern', hanging=True, waterlogged=False))
    # the main deck: cannons, crates, a skeleton crew
    for x in (17, 27):
        for side in (-1, 1):
            z = CZ + side * 5
            b.set(x, 10, z, S('polished_blackstone_wall', up=True, north='none', south='none', east='none', west='none', waterlogged=False))
            b.set(x, 11, z, S('anvil', facing='north' if side < 0 else 'south'))
    for (x, z) in ((22, CZ - 4), (23, CZ - 4), (30, CZ + 3)):
        b.set(x, 10, z, S('barrel', facing='up', open=False))
    b.set(24, 10, CZ + 3, S('skeleton_skull', rotation=2)); b.set(31, 10, CZ - 2, S('skeleton_skull', rotation=14))
    b.set(20, 10, CZ - 1, S('chain', axis='x')); b.set(21, 10, CZ - 1, S('chain', axis='x'))
    # dunes piled against the hull, driftwood and rocks on the beach
    for x in range(1, N - 1):
        for z in range(1, N - 1):
            if b.get(x, 3, z) is not None: continue
            if 20 <= x <= 30 and z > CZ: continue       # the way in through the breach stays open
            w = hw(x)
            dzz = abs(z - CZ) - max(w, 0) if w >= 0 else 99
            dxx = (5 - x) if x < 5 else ((x - 41) if x > 41 else 0)
            d = math.hypot(max(0, dzz), max(0, dxx)) if w >= 0 or dxx else 99
            if w < 0: d = math.hypot(dxx, abs(z - CZ))
            if 0 < d <= 3.2: b.set(x, 3, z, S('sand'))
            if 0 < d <= 1.5 and rnd.random() < 0.7: b.set(x, 4, z, S('sand'))
    for k in range(9):
        x, z = rnd.randint(2, N - 3), rnd.choice([rnd.randint(2, 12), rnd.randint(34, N - 3)])
        if b.get(x, 3, z) is None: b.set(x, 3, z, S(pick(rnd, [('stripped_oak_log', 3), ('mossy_cobblestone', 2), ('cobblestone', 2), ('dead_bush', 3)])))
    cx, cy, cz = WRECK['cage']                    # the hold keeps the room for the cage (placed after the wreck)
    clear(b, cx, cy, cz, cx + 4, cy + 4, cz + 4)
    return b

# =============================================================================================== the Ruined Castle
def castle():
    rnd = random.Random(3112)
    b = B(N, 34, N)
    for x in range(N):
        for z in range(N):
            b.set(x, 0, z, S('deepslate', axis='y')); b.set(x, 1, z, S('cobbled_deepslate'))
            b.set(x, 2, z, pick(rnd, [(S('deepslate_tiles'), 5), (S('cobbled_deepslate'), 3), (S('gravel'), 2), (S('coarse_dirt'), 2), (S('soul_soil'), 1.2)]))
    def stone():
        return S(pick(rnd, [('deepslate_bricks', 10), ('cracked_deepslate_bricks', 5), ('polished_blackstone_bricks', 3), ('cracked_polished_blackstone_bricks', 2), ('cobbled_deepslate', 1)]))
    def rubble(x, z, n, y=3):
        for k in range(n):
            xx, zz = x + rnd.randint(-2, 2), z + rnd.randint(-2, 2)
            if 0 <= xx < N and 0 <= zz < N and b.get(xx, y, zz) is None:
                b.set(xx, y, zz, S(pick(rnd, [('cobbled_deepslate', 4), ('cracked_deepslate_bricks', 3), ('cobbled_deepslate_slab', 3), ('blackstone', 1)])))
    # the curtain wall: two thick, eroded tops, breaches with rubble
    def wall_h(x, z):
        h = 11 - int(rnd.random() * 3)
        for (bx0, bx1, bz0, bz1, hh) in ((6, 12, 43, 44, 1), (43, 44, 26, 33, 3), (2, 3, 14, 19, 2), (30, 36, 2, 3, 4)):
            if bx0 <= x <= bx1 and bz0 <= z <= bz1: h = hh + rnd.randint(0, 1)
        return h
    for x in range(2, 45):
        for z in range(2, 45):
            if not (x in (2, 3, 43, 44) or z in (2, 3, 43, 44)): continue
            if 20 <= x <= 26 and z >= 43: continue           # the gate
            h = wall_h(x, z)
            for y in range(3, 3 + h): b.set(x, y, z, stone())
            if h >= 9 and (x + z) % 2 == 0 and (x in (2, 44) or z in (2, 44)): b.set(x, 3 + h, z, stone())
            if h <= 4: rubble(x + (2 if x < 10 else -2 if x > 36 else 0), z + (2 if z < 10 else -2 if z > 36 else 0), 2)
    # the gatehouse: two towers, the arch, the portcullis rusted half up
    for gx in (17, 27):
        for x in range(gx, gx + 3):
            for z in range(41, 46):
                for y in range(3, 17): b.set(x, y, z, stone() if (x in (gx, gx + 2) or z in (41, 45) or y == 16) else S('air'))
        for y in (9, 13): b.set(gx + 1, y, 41, S('iron_bars', north=False, south=False, east=True, west=True, waterlogged=False))
    for x in range(20, 27):
        for y in range(9, 13): b.set(x, y, 43, stone()); b.set(x, y, 44, stone())
    for x in range(21, 26):
        b.set(x, 8, 43, S('iron_bars', north=False, south=False, east=True, west=True, waterlogged=False))
        if x % 2: b.set(x, 7, 43, S('iron_bars', north=False, south=False, east=False, west=False, waterlogged=False))
    b.set(20, 8, 44, S('soul_lantern', hanging=False, waterlogged=False)); b.set(26, 8, 44, S('soul_lantern', hanging=False, waterlogged=False))
    # the corner towers: round, hollow; two still tall, one broken, one fallen into rubble
    for (cx, cz, h, tier) in ((6, 6, 22, 'mid'), (40, 6, 13, 'early'), (6, 40, 25, 'early'), (40, 40, 6, None)):
        r = 4
        for y in range(3, 3 + h):
            for x in range(cx - r, cx + r + 1):
                for z in range(cz - r, cz + r + 1):
                    d = math.hypot(x - cx, z - cz)
                    if r - 0.7 <= d <= r + 0.4:
                        top = 3 + h - (rnd.randint(0, 3) if y > 3 + h - 4 else 0)
                        if y < top:
                            slit = (y - 3) % 6 == 4 and (x == cx or z == cz)
                            b.set(x, y, z, S('iron_bars', north=False, south=False, east=False, west=False, waterlogged=False) if slit else stone())
                    elif d < r - 0.7:
                        b.set(x, y, z, S('air') if (y - 3) % 8 else S('polished_blackstone_bricks'))
        for y in (3, 4): b.set(cx + (r if cx < 23 else -r), y, cz, S('air'))
        if h < 8: rubble(cx, cz, 18); rubble(cx - 3, cz - 3, 8)
        if tier: chest_at(b, cx, 3, cz + 1, 'stodd:chests/isle_' + tier, 'south')
        if h > 12: b.set(cx, 3 + h, cz, S('soul_lantern', hanging=False, waterlogged=False))
    # the throne hall: x 12-34, z 7-27 (walls two thick, to y 16), its roof fallen in: two beams left, chains hanging
    for x in range(12, 35):
        for z in range(7, 28):
            wall = x in (12, 13, 33, 34) or z in (7, 8, 26, 27)
            if wall:
                h = 14 - (rnd.randint(0, 4) if rnd.random() < 0.35 else 0)
                if 19 <= x <= 27 and z >= 26: h = 0           # the great arch
                for y in range(3, 3 + h): b.set(x, y, z, stone())
            else:
                b.set(x, 2, z, S(pick(rnd, [('polished_blackstone_bricks', 6), ('cracked_polished_blackstone_bricks', 3), ('blackstone', 1)])))
                for y in range(3, 18): b.set(x, y, z, S('air'))
    for x in range(19, 28):                       # the arch over the entrance
        top = 11 + (1 if 21 <= x <= 25 else 0) + (1 if 22 <= x <= 24 else 0)
        for y in range(top, 17):
            for z in (26, 27): b.set(x, y, z, stone())
    for z in (13, 21):                            # tall window slits, their glass broken
        for y in range(6, 11):
            for x in (12, 13, 33, 34):
                b.set(x, y, z, S('purple_stained_glass_pane', north=True, south=True, east=False, west=False, waterlogged=False) if (y + x) % 3 else S('air'))
    for z in (11, 22):
        for x in range(12, 35):
            if rnd.random() < 0.88: b.set(x, 17, z, S('dark_oak_log', axis='x'))
    for (x, z, n) in ((16, 11, 5), (30, 11, 7), (19, 22, 4), (27, 22, 6)):
        for y in range(17 - n, 17): b.set(x, y, z, S('chain', axis='y'))
    # pillars, one broken and fallen across the floor
    for x in (16, 30):
        for z in (16, 23):
            h = 13 if not (x == 30 and z == 23) else 4
            for y in range(3, 3 + h): b.set(x, y, z, S('polished_basalt', axis='y') if (y % 4) else S('polished_blackstone_bricks'))
    for k in range(5): b.set(29 - k, 3, 24, S('polished_basalt', axis='x'))
    for z in range(15, 26): b.set(23, 3, z, S('purple_carpet'))
    # the dais (x 18-28, z 9-14, one step up), the cracked throne, the Bride's Coffin before it
    for x in range(18, 29):
        for z in range(9, 15): b.set(x, 3, z, S('polished_blackstone'))
        b.set(x, 3, 14, S('polished_blackstone_stairs', facing='north', half='bottom', shape='straight', waterlogged=False))
    b.set(23, 4, 10, S('polished_blackstone_stairs', facing='south', half='bottom', shape='straight', waterlogged=False))
    for dx in (-1, 1): b.set(23 + dx, 4, 10, S('polished_blackstone_wall', up=True, north='none', south='none', east='none', west='none', waterlogged=False))
    for y in range(4, 10):
        b.set(23, y, 9, S('crying_obsidian') if y in (6, 8) else S('polished_blackstone_bricks'))
        if y < 8: b.set(22, y, 9, S('polished_blackstone_bricks')); b.set(24, y, 9, S('cracked_polished_blackstone_bricks') if y != 6 else S('air'))
    b.set(23, 10, 9, S('wither_skeleton_skull', rotation=8))
    px, py, pz = CASTLE['ped']
    b.set(px, py, pz, S(CASTLE['pedBlock']))
    for x in (21, 25): b.set(x, 4, 12, S('purple_candle', candles=rnd.randint(2, 4), lit=False, waterlogged=False))
    for x in (22, 24): b.set(x, 4, 13, S('amethyst_cluster', facing='up', waterlogged=False))
    for y in (15, 16): b.set(23, y, 13, S('chain', axis='y'))
    chest_at(b, 27, 4, 10, 'stodd:chests/sorcerers_hoard', 'west')
    # the four wards: unlit soul campfires on plinths
    for (x, y, z) in CASTLE['wards']:
        b.set(x, y - 1, z, S('polished_blackstone_bricks'))
        b.set(x, y, z, S('soul_campfire', facing='south', lit=False, signal_fire=False, waterlogged=False))
    # the courtyard: graves, dead trees, soul fire, wither roses, a green pool, cobwebs, rubble
    for (gx, gz) in ((8, 30), (11, 31), (13, 30), (8, 34), (11, 35), (13, 34), (32, 33), (35, 34), (38, 32)):
        b.set(gx, 3, gz, S(pick(rnd, [('cobbled_deepslate_wall', 3), ('polished_blackstone_wall', 2)]), up=True, north='none', south='none', east='none', west='none', waterlogged=False))
        b.set(gx, 2, gz + 1, S('coarse_dirt'))
        if rnd.random() < 0.4: b.set(gx, 4, gz, S('skeleton_skull', rotation=rnd.randint(0, 15)))
    for (tx, tz, th) in ((30, 38, 6), (21, 37, 5), (39, 20, 4)):
        for y in range(3, 3 + th): b.set(tx, y, tz, S('dark_oak_log', axis='y'))
        b.set(tx + 1, 2 + th, tz, S('dark_oak_log', axis='x')); b.set(tx - 1, 1 + th, tz, S('dark_oak_log', axis='x')); b.set(tx, 2 + th, tz + 1, S('dark_oak_log', axis='z'))
    for x in range(24, 30):                       # the venom pool
        for z in range(30, 34):
            edge = x in (24, 29) or z in (30, 33)
            b.set(x, 2, z, S('polished_blackstone_bricks') if edge else S('water', level=0))
            if not edge: b.set(x, 1, z, S('lime_stained_glass'))
            if edge: b.set(x, 3, z, S('polished_blackstone_slab', type='bottom', waterlogged=False))
    cx, cy, cz = CASTLE['cage']
    def in_cage(x, z, m=1): return cx - m <= x <= cx + 4 + m and cz - m <= z <= cz + 4 + m
    for k in range(18):
        x, z = rnd.randint(5, 41), rnd.randint(29, 41)
        if b.get(x, 3, z) is not None or in_cage(x, z) or b.get(x, 2, z) == S('water', level=0): continue
        if k < 6: b.set(x, 2, z, S('soul_soil')); b.set(x, 3, z, S('soul_fire'))
        elif k < 10: b.set(x, 2, z, S('soul_soil')); b.set(x, 3, z, S('wither_rose'))
        else: b.set(x, 3, z, S('dead_bush')); b.set(x, 2, z, S('coarse_dirt'))
    for (x, y, z) in ((14, 13, 9), (32, 12, 25), (14, 5, 25), (7, 8, 43), (4, 12, 4), (42, 6, 8), (31, 3, 9)):
        b.set(x, y, z, S('cobweb'), keep=True)
    for (x, z) in ((10, 26), (37, 28), (29, 41)): rubble(x, z, 5)
    clear(b, cx, cy, cz, cx + 4, cy + 4, cz + 4)  # the room for the cage (placed after the castle), in the courtyard
    return b

def check(b, spec, name):
    px, py, pz = spec['ped']
    assert b.get(px, py, pz) == S(spec['pedBlock']), name + ': no ' + spec['pedBlock'] + ' at the pedestal'
    cx, cy, cz = spec['cage']
    for x in range(cx, cx + 5):
        for y in range(cy, cy + 5):
            for z in range(cz, cz + 5):
                st = b.get(x, y, z)
                assert st is None or st['Name'] == 'minecraft:air', name + ': something in the cage space at %d %d %d: %s' % (x, y, z, st)
    ax, ay, az = spec['arena']
    assert 0 <= ax < N and 0 <= az < N and ay == 3, name + ': arena'
    for (x, y, z) in spec.get('wards', []):
        st = b.get(x, y, z)
        assert st and st['Name'] == 'minecraft:soul_campfire' and st['Properties']['lit'] == 'false', name + ': ward at %d %d %d' % (x, y, z)

if __name__ == '__main__':
    w = wreck(); check(w, WRECK, 'guard_wreck'); print('guard_wreck', w.save('guard_wreck'), len(w.b), 'blocks')
    c = castle(); check(c, CASTLE, 'guard_castle'); print('guard_castle', c.save('guard_castle'), len(c.b), 'blocks')
