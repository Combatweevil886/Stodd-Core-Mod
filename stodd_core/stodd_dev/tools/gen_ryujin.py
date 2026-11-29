"""STODD Core 3.11: Ryujin, Sovereign of the Last Sea - his three bodies, rebuilt from the ground up (the 3.10 models were
replaced). Writes <tree>/assets/stodd/geo/entity/ryujin*.geo.json, animations/entity/ryujin*.animation.json and
textures/entity/ryujin*.png (+ _glowmask.png).
  ryujin          the Sovereign, about 10 blocks: ash-black skin split by crimson fire, wild white hair, two great black
                  horns, a torn blindfold with burning eyes behind it and a fanged grin, a broken crimson halo; a tattered
                  black coat with a crimson lining and a cape to the ground, a spiked collar and pauldron; the right arm
                  all black chrome with red circuitry and a mantis blade, the left a demon's arm in chains, clawed
  ryujin_hybrid   the Half-Wyrm, about 11 blocks: black dragon scales with burning seams over the giant's body, a dragon's
                  muzzle and jaw, four horns and a crown of spines, a mane of white turning to fire, great bat-winged
                  demon wings, a spiked tail; the cyber arm half swallowed by scales
  ryujin_dragon   the Boundless Dragon: a long black serpent-dragon armoured in plates, a skull-like horned head and a
                  fanged jaw, a mane of black fire along its back, four clawed legs, two enormous ragged wings, a blade
                  on the end of its tail
usage: python3 -I gen_ryujin.py <tree>"""
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geomodel import Model, put, rect, frac, kf, mix, shade, spike, rot

TREE = sys.argv[1]
A = os.path.join(TREE, 'assets/stodd')
SEG = 14

FIRE = (255, 52, 30)
MATS = {
    'skin': {'rgb': (50, 44, 52), 'pat': 'skin', 'seam': FIRE, 'seamDensity': 0.016},
    'skin_face': {'rgb': (56, 50, 58), 'pat': 'skin', 'seam': FIRE, 'seamDensity': 0.004},
    'hair': {'rgb': (228, 228, 236), 'pat': 'hair', 'var': 0.16},
    'mane': {'rgb': (226, 226, 234), 'pat': 'hair', 'ragged': 7, 'var': 0.18},
    'horn': {'rgb': (20, 16, 22), 'pat': 'bone', 'var': 0.14},
    'horn_tip': {'rgb': (255, 60, 34), 'pat': 'flat', 'glow': True, 'var': 0.1},
    'coat': {'rgb': (16, 14, 18), 'pat': 'cloth', 'trim': (170, 24, 34), 'var': 0.14},
    'coat_tail': {'rgb': (16, 14, 18), 'pat': 'cloth', 'trim': (170, 24, 34), 'ragged': 6, 'var': 0.16},
    'lining': {'rgb': (132, 16, 26), 'pat': 'cloth', 'var': 0.14},
    'coat_lapel': {'rgb': (18, 15, 20), 'pat': 'cloth', 'var': 0.12, 'seam': (190, 24, 34), 'seamGlow': False, 'seamDensity': 0.05},
    'cape': {'rgb': (13, 11, 15), 'pat': 'cloth', 'ragged': 10, 'raggedEdge': 3, 'bothEdges': True, 'var': 0.16, 'seam': (200, 30, 30), 'seamDensity': 0.004},
    'belt': {'rgb': (38, 28, 26), 'pat': 'wood'},
    'armor': {'rgb': (30, 28, 34), 'pat': 'metal', 'line': FIRE},
    'cyber': {'rgb': (64, 66, 76), 'pat': 'metal', 'line': (255, 36, 36)},
    'cyber_dark': {'rgb': (30, 30, 36), 'pat': 'metal'},
    'glow': {'rgb': (255, 44, 34), 'pat': 'flat', 'glow': True, 'var': 0.06},
    'mantis': {'rgb': (34, 28, 32), 'pat': 'metal'},
    'claw': {'rgb': (14, 10, 14), 'pat': 'flat', 'var': 0.08},
    'chain': {'rgb': (58, 56, 62), 'pat': 'metal'},
    'rune': {'rgb': (236, 40, 92), 'pat': 'flat', 'glow': True, 'var': 0.08},
    'trousers': {'rgb': (20, 18, 22), 'pat': 'cloth', 'var': 0.12},
    'greave': {'rgb': (28, 26, 32), 'pat': 'metal', 'line': FIRE},
    'halo': {'rgb': (255, 58, 38), 'pat': 'flat', 'glow': True, 'var': 0.1},
    'gold': {'rgb': (184, 140, 56), 'pat': 'metal'},
    'scale': {'rgb': (24, 20, 28), 'pat': 'scales', 'seam': FIRE, 'seamDensity': 0.02},
    'scale_dark': {'rgb': (14, 12, 16), 'pat': 'scales'},
    'belly': {'rgb': (90, 18, 24), 'pat': 'wood', 'seam': (255, 90, 40), 'seamDensity': 0.01},
    'mouth': {'rgb': (90, 8, 14), 'pat': 'flat', 'var': 0.2, 'seam': (255, 120, 40), 'seamDensity': 0.05},
    'teeth': {'rgb': (226, 220, 206), 'pat': 'bone'},
    'membrane': {'rgb': (44, 12, 18), 'pat': 'membrane', 'var': 0.16, 'seam': (120, 20, 26), 'seamGlow': False, 'seamDensity': 0.01},
    'wingbone': {'rgb': (18, 14, 20), 'pat': 'bone', 'seam': FIRE, 'seamDensity': 0.02},
    'flame': {'rgb': (240, 60, 28), 'pat': 'fire', 'glow': True, 'raggedTop': 5, 'var': 0.1},
    'flame_dark': {'rgb': (150, 22, 18), 'pat': 'fire', 'glow': True, 'raggedTop': 4, 'var': 0.1, 'ember': (16, 8, 10)},
}

# ----------------------------------------------------------------------------------------------- detail painters
def ryu_face(tp, gp, u, v, w, h, face, rnd, mats):
    blk, band = (8, 6, 10), (14, 12, 16)
    y0, y1 = frac(h, .34), frac(h, .50)
    for i in range(w):                                     # the blindfold, torn
        for j in range(y0, y1 + 1):
            if rnd.random() < 0.92: put(tp, gp, u + i, v + j, shade(band, 0.8 + rnd.random() * 0.4))
        if rnd.random() < 0.3: put(tp, gp, u + i, v + y1 + 1, band)
    for (x0, x1) in ((.18, .40), (.60, .82)):              # burning eyes through the tears
        rect(tp, gp, u, v, frac(w, x0), frac(h, .38), frac(w, x1) + 1, frac(h, .47) + 1, blk)
        cx = frac(w, (x0 + x1) / 2)
        for dx in (-1, 0, 1):
            for dy in (0, 1):
                put(tp, gp, u + cx + dx, v + frac(h, .41) + dy, (255, 40 + 40 * (dx == 0), 24), True)
        put(tp, gp, u + cx, v + frac(h, .41), (20, 0, 0)); put(tp, gp, u + cx, v + frac(h, .41) + 1, (20, 0, 0))   # slit pupils
        for k in range(4):                                  # fire running down from them
            put(tp, gp, u + cx + (k % 2) * (1 if x0 < .5 else -1), v + frac(h, .51) + k, shade(FIRE, 1 - k * 0.15), True)
    for k in range(5):                                      # brows furrowed down to the band
        put(tp, gp, u + frac(w, .16) + k, v + y0 - 1 - (k // 2), (10, 8, 12)); put(tp, gp, u + frac(w, .84) - k, v + y0 - 1 - (k // 2), (10, 8, 12))
    put(tp, gp, u + frac(w, .44), v + frac(h, .62), (14, 10, 14)); put(tp, gp, u + frac(w, .56), v + frac(h, .62), (14, 10, 14))
    my = frac(h, .76)
    for i in range(frac(w, .18), frac(w, .82) + 1):        # the grin, ear to ear, all fangs
        lift = int(abs(i - w / 2) / (w * 0.32) * 2)
        put(tp, gp, u + i, v + my - lift, (20, 4, 8))
        put(tp, gp, u + i, v + my - lift + 1, (70, 8, 12), True)
        if i % 2 == 0: put(tp, gp, u + i, v + my - lift - 1, (232, 226, 214))
        if i % 3 == 0: put(tp, gp, u + i, v + my - lift + 2, (232, 226, 214))
    for (x, y) in ((.10, .58), (.12, .64), (.88, .58), (.86, .64)):   # demon marks on the cheeks
        put(tp, gp, u + frac(w, x), v + frac(h, y), (255, 60, 40), True)

def chest_core(tp, gp, u, v, w, h, face, rnd, mats):
    edge, trim = mats['coat']['rgb'], (170, 24, 34)
    for j in range(h):                                      # the open coat on both sides
        for i in list(range(0, frac(w, .18))) + list(range(frac(w, .82), w)):
            put(tp, gp, u + i, v + j, shade(edge, 0.85 + rnd.random() * 0.25))
        put(tp, gp, u + frac(w, .18), v + j, trim); put(tp, gp, u + frac(w, .82), v + j, trim)
    cx, cy = w // 2, frac(h, .42)                           # the demon heart: a ring of fire round a slit eye
    r = max(3, w // 6)
    for a in range(0, 360, 10):
        put(tp, gp, u + cx + int(round(math.cos(math.radians(a)) * r)), v + cy + int(round(math.sin(math.radians(a)) * r)), FIRE, True)
    for dy in range(-r + 1, r):
        put(tp, gp, u + cx, v + cy + dy, (255, 200, 120) if abs(dy) < 2 else FIRE, True)
    for k in range(4):                                      # cracks out of it
        a = math.radians(45 + 90 * k + rnd.randint(-15, 15)); x, y = cx, cy
        for s in range(r + 2, r + 2 + rnd.randint(3, 7)):
            x2, y2 = cx + int(math.cos(a) * s), cy + int(math.sin(a) * s)
            if 0 <= x2 < w and 0 <= y2 < h: put(tp, gp, u + x2, v + y2, shade(FIRE, 0.9), True)
    for j in range(frac(h, .62), frac(h, .95), 3):          # the ridges of a belly that is not quite human
        for i in range(frac(w, .30), frac(w, .70)): put(tp, gp, u + i, v + j, shade(mats['skin']['rgb'], 0.6))

def skull_buckle(tp, gp, u, v, w, h, face, rnd, mats):
    cx, cy = w // 2, h // 2
    for dx in range(-2, 3):
        for dy in range(-2, 2): put(tp, gp, u + cx + dx, v + cy + dy, (210, 204, 190))
    put(tp, gp, u + cx - 1, v + cy - 1, FIRE, True); put(tp, gp, u + cx + 1, v + cy - 1, FIRE, True)
    for dy in range(-4, -1): put(tp, gp, u + cx - 3, v + cy + dy, (20, 16, 22)); put(tp, gp, u + cx + 3, v + cy + dy, (20, 16, 22))

def wyrm_face(tp, gp, u, v, w, h, face, rnd, mats):
    for (x0, x1) in ((.10, .34), (.66, .90)):              # slit eyes of fire under a heavy brow ridge, above the muzzle
        rect(tp, gp, u, v, frac(w, x0), frac(h, .20), frac(w, x1) + 1, frac(h, .31) + 1, (255, 60, 30), True)
        cx = frac(w, (x0 + x1) / 2)
        for j in range(frac(h, .20), frac(h, .31) + 1): put(tp, gp, u + cx, v + j, (10, 0, 0))
        rect(tp, gp, u, v, frac(w, x0) - 1, frac(h, .14), frac(w, x1) + 2, frac(h, .18), (10, 8, 12), w=w, h=h)
    for k in range(3):
        put(tp, gp, u + frac(w, .5), v + frac(h, .02) + k * 2, FIRE, True)

def snout(tp, gp, u, v, w, h, face, rnd, mats):
    for x in (frac(w, .28), frac(w, .72)):                 # burning nostrils
        put(tp, gp, u + x, v + frac(h, .35), (255, 110, 40), True); put(tp, gp, u + x, v + frac(h, .35) + 1, FIRE, True)

def teeth_row(tp, gp, u, v, w, h, face, rnd, mats):
    for i in range(w):
        if i % 2 == 0: put(tp, gp, u + i, v, (232, 226, 214)); put(tp, gp, u + i, v + 1, (200, 194, 180))

def belly_plates(tp, gp, u, v, w, h, face, rnd, mats):
    for j in range(h):
        for i in range(frac(w, .2), frac(w, .8)):
            c = (74, 14, 20) if j % 4 else (30, 8, 12)
            put(tp, gp, u + i, v + j, shade(c, 0.9 + rnd.random() * 0.2))
        if j % 4 == 1: put(tp, gp, u + w // 2, v + j, (255, 80, 30), True)

def mem(t0, t1, side, depth0=1.0):
    """the shape of a wing membrane panel: the part of the wing from t0 to t1 (0 = the root, 1 = the tip). Its bottom edge
    rises toward the tip and is cut into scallops between the fingers; everything below is cut away (alpha 0).
    side -1 = the right wing. On the north face u grows with +x, on the south face against it."""
    anchors = (0.0, 0.34, 0.58, 0.8, 1.0)
    def depth(t):
        d = depth0 * (1 - 0.5 * t)
        for a, b in zip(anchors, anchors[1:]):
            if a <= t <= b: d -= 0.30 * math.sin(math.pi * (t - a) / (b - a)) * (0.6 + 0.4 * (1 - t))
        return d
    def f(tp, gp, u, v, w, h, face, rnd, mats):
        if face not in ('north', 'south'): return
        out_right = (side > 0) == (face == 'north')
        for i in range(w):
            q = (i + 0.5) / w
            t = t0 + (t1 - t0) * (q if out_right else 1 - q)
            lim = depth(t) * h
            for j in range(h):
                if j > lim: tp[u + i, v + j] = (0, 0, 0, 0)
                elif j > lim - 1.2: put(tp, gp, u + i, v + j, (24, 6, 10))           # a dark hem
                elif rnd.random() < 0.004: put(tp, gp, u + i, v + j, (255, 50, 34), True)
    return f

DETAILS = {'ryu_face': ryu_face, 'chest_core': chest_core, 'skull_buckle': skull_buckle, 'wyrm_face': wyrm_face, 'snout': snout,
           'teeth': teeth_row, 'belly': belly_plates}
for sd, nm in ((-1, 'r'), (1, 'l')):
    DETAILS['mem_in_' + nm] = mem(0.0, 0.42, sd, 1.0)
    DETAILS['mem_out_' + nm] = mem(0.42, 0.9, sd, 1.0)
    DETAILS['mem_tip_' + nm] = mem(0.86, 1.0, sd, 0.9)

# ----------------------------------------------------------------------------------------------- parts
def horn_pair(m, bone, y, z, x, scale, segs):
    """two curved horns from the temples (x is the distance from the middle); segs for the right one, mirrored"""
    for sd in (-1, 1):
        ss = [(L * scale, t * scale, rx, rz * -sd) for (L, t, rx, rz) in segs]
        spike(m, bone, (sd * x, y, z), ss, 'horn', tip='horn_tip')

def halo(m, bone, center, r, n, missing, size):
    m.bone(bone + '_ring', bone, center)
    for k in range(n):
        if k in missing: continue
        a = math.radians(k * 360 / n)
        m.cube(bone + '_ring', (center[0] + math.cos(a) * r - size / 2, center[1] + math.sin(a) * r - size / 2, center[2]), (size, size, size * 0.6), 'halo')

def wing(m, side, parent, root, scale, rest):
    """a demon's bat wing on the back: the arm and forearm spars, three finger spars fanning down, a ragged membrane between;
    side -1 = the right wing (-x). rest = the folded angle (bone rotation)."""
    s, nm = scale, ('wing_r' if side < 0 else 'wing_l')
    rx, ry, rz = rest
    m.bone(nm, parent, root, rotation=(rx, -ry * side, -rz * side))      # rz > 0 raises the wing, ry > 0 sweeps it back
    L1, L2 = 46 * s, 56 * s
    x0, y0, z0 = root
    # the arm spar runs out along x (and a little up)
    m.cube(nm, (x0 + (0 if side > 0 else -L1), y0 - 3 * s, z0 - 3 * s), (L1, 6 * s, 6 * s), 'wingbone')
    sfx = 'l' if side > 0 else 'r'
    m.cube(nm, (x0 + (0 if side > 0 else -L1 * 0.9), y0 - 60 * s, z0 - 0.4), (L1 * 0.9, 60 * s, 0.8), 'membrane', detail={'north': 'mem_in_' + sfx, 'south': 'mem_in_' + sfx}, dens=1.6 * s, skip=('east', 'west', 'up', 'down'))
    nm2 = nm + '2'
    ex = x0 + side * L1
    m.bone(nm2, nm, (ex, y0, z0), rotation=(0, 0, 30 * side))
    m.cube(nm2, (ex + (0 if side > 0 else -L2), y0 - 2.5 * s, z0 - 2.5 * s), (L2, 5 * s, 5 * s), 'wingbone')
    spike(m, nm2, (ex, y0 + 2 * s, z0), [(8 * s, 3 * s, 0, -30 * side), (6 * s, 2 * s, 0, -10 * side)], 'claw')   # the thumb claw
    m.cube(nm2, (ex + (0 if side > 0 else -L2), y0 - 66 * s, z0 - 0.4), (L2, 66 * s, 0.8), 'membrane', detail={'north': 'mem_out_' + sfx, 'south': 'mem_out_' + sfx}, dens=1.6 * s, skip=('east', 'west', 'up', 'down'))
    tip = ex + side * L2
    for k, (ang, ln) in enumerate(((150, 44), (128, 52), (104, 50))):       # finger spars, fanned down and out
        spike(m, nm2, (tip if k == 0 else ex + side * L2 * (0.66 - k * 0.22), y0, z0), [(ln * s, 2.6 * s, 0, ang * side)], 'wingbone')
    m.cube(nm2, (tip + (0 if side > 0 else -24 * s), y0 - 44 * s, z0 - 0.4), (24 * s, 44 * s, 0.8), 'membrane', detail={'north': 'mem_tip_' + sfx, 'south': 'mem_tip_' + sfx}, dens=1.6 * s, skip=('east', 'west', 'up', 'down'))
    return nm, nm2

def leg(m, side, parent, hip, scale, armoured=True, scales=False):
    s = scale; nm = ('right' if side < 0 else 'left') + '_leg'
    x = side * 11 * s
    m.bone(nm, parent, (x, hip, 0))
    m.cube(nm, (x - 8 * s, hip - 32 * s, -8 * s), (16 * s, 32 * s, 16 * s), 'scale' if scales else 'trousers')
    m.bone(nm.replace('leg', 'shin'), nm, (x, hip - 32 * s, 0))
    sh = nm.replace('leg', 'shin')
    m.cube(sh, (x - 7.5 * s, 4 * s, -7.5 * s), (15 * s, hip - 36 * s, 15 * s), 'scale' if scales else 'greave')
    m.cube(sh, (x - 8.5 * s, 0, -12 * s), (17 * s, 6 * s, 20 * s), 'scale_dark' if scales else 'greave')     # the foot
    for k in range(3):                                      # claws on the toes
        spike(m, sh, (x + (k - 1) * 5 * s, 2 * s, -12 * s), [(5 * s, 3 * s, 80, 0), (5 * s, 2 * s, 110, 0)], 'claw')
    spike(m, sh, (x + side * 2, hip - 34 * s, -7 * s), [(7 * s, 5 * s, 60, 0), (6 * s, 3 * s, 40, 0)], 'horn', tip='horn_tip')   # knee spike

def tail(m, parent, base, n, scale):
    prev, (x, y, z) = parent, base
    names = []
    for k in range(n):
        nm = 'tail%d' % k
        r = (13 - k * 1.5) * scale
        m.bone(nm, prev, (x, y, z + k * 22 * scale))
        m.cube(nm, (x - r / 2, y - r / 2, z + k * 22 * scale), (r, r, 24 * scale), {'*': 'scale', 'down': 'belly'})
        spike(m, nm, (x, y + r / 2 - 1, z + k * 22 * scale + 8 * scale), [(9 * scale - k * 0.5, 3 * scale, -40, 0)], 'horn', tip='horn_tip')
        prev = nm; names.append(nm)
    tz = z + n * 22 * scale
    m.bone('tailtip', prev, (x, y, tz))
    m.cube('tailtip', (x - 1.5 * scale, y - 9 * scale, tz), (3 * scale, 18 * scale, 26 * scale), 'horn')     # the blade at the end
    m.cube('tailtip', (x - 0.6 * scale, y - 6 * scale, tz + 4 * scale), (1.2 * scale, 12 * scale, 20 * scale), 'glow')
    return names

# ----------------------------------------------------------------------------------------------- the Sovereign
def sovereign():
    m = Model('ryujin', 2.4, MATS, vb=(6, 12))
    m.bone('root', None, (0, 0, 0))
    m.bone('body', 'root', (0, 66, 0))
    for sd in (-1, 1): leg(m, sd, 'body', 66, 1.0)
    m.cube('body', (-15, 66, -9), (30, 14, 18), 'skin')
    m.cube('body', (-20, 80, -11), (40, 38, 22), 'skin', detail={'north': 'chest_core'}, dens=2.0)
    m.cube('body', (-21, 78, 9), (42, 40, 3.5), 'coat')                                      # the coat: back, sides, lapels
    for sd in (-1, 1):
        m.cube('body', (sd * 21 - (2.5 if sd > 0 else 0) - (0 if sd > 0 else 0.5), 78, -11.5), (3, 40, 21), {'*': 'coat', 'east' if sd < 0 else 'west': 'lining'})
        m.cube('body', (sd * 17 - 3, 80, -12.5), (6, 38, 2), 'coat_lapel')
    m.cube('body', (-17.5, 74, -10.5), (35, 8, 21), 'belt', detail={'north': 'skull_buckle'})
    m.bone('collar', 'body', (0, 116, 9))
    m.cube('collar', (-22, 108, 11.2), (44, 30, 3), {'*': 'coat', 'north': 'lining'})
    for k, x in enumerate((-18, -9, 0, 9, 18)):
        spike(m, 'collar', (x, 137, 12.7), [(10 - abs(x) * 0.15, 4, -20, x * 1.4), (7, 2.5, -40, x * 1.8)], 'horn', tip='horn_tip')
    m.bone('cape', 'body', (0, 114, 14.4))
    m.cube('cape', (-27, 14, 14.4), (54, 100, 2), 'cape', dens=3.0)
    for sd, nm in ((-1, 'cape_r'), (1, 'cape_l')):                                           # front coat tails
        m.bone(nm, 'body', (sd * 13, 78, -10))
        m.cube(nm, (sd * 13 - 7, 26, -11.5), (14, 52, 2), 'coat_tail')
    m.bone('coat_back', 'body', (0, 78, 12))
    m.cube('coat_back', (-20, 22, 11), (40, 56, 2), 'coat_tail')
    # the head: torn blindfold, burning eyes, the grin; white hair; horns; the broken halo
    m.bone('head', 'body', (0, 118, 0))
    m.cube('head', (-11, 118, -11), (22, 24, 22), {'*': 'skin_face', 'up': 'hair', 'south': 'hair'}, detail={'north': 'ryu_face'}, dens=1.0)
    m.cube('head', (-12, 139, -12), (24, 7, 24), 'hair', dens=2.0)
    m.cube('head', (-13, 98, 12), (26, 46, 8), 'mane', dens=2.0)
    for sd in (-1, 1):
        m.cube('head', (sd * 12.5 - 1.5, 112, -9), (3, 30, 14), 'mane', dens=2.0)
        for k in range(3): spike(m, 'head', (sd * (3 + k * 3.5), 142, -11.5), [(9 - k, 3.5, 150 - k * 10, sd * (8 + k * 6))], 'hair', dens=2.0)   # bangs
    horn_pair(m, 'head', 136, -3, 9.5, 1.0, [(11, 7, -18, -40), (11, 6, -32, -28), (10, 5, -52, -12), (9, 4, -74, 4), (8, 3, -96, 14), (6, 2, -112, 20)])
    horn_pair(m, 'head', 130, 1, 11, 0.55, [(8, 5, -60, -70), (7, 4, -80, -50), (6, 3, -100, -30)])
    halo(m, 'head', (0, 136, 26), 21, 32, (5, 6, 7, 19, 20), 3.2)
    # the cyber arm (right, -x): black chrome, red circuitry, the mantis blade along the forearm, claws
    m.bone('right_arm', 'body', (-25, 114, 0))
    m.cube('right_arm', (-32, 84, -7), (14, 30, 14), 'cyber')
    m.cube('right_arm', (-38, 108, -11), (20, 11, 22), 'cyber_dark'); m.cube('right_arm', (-38.4, 111, -11.4), (20.8, 1.6, 22.8), 'glow')
    m.cube('right_arm', (-32.5, 82, -7.5), (15, 3, 15), 'glow')
    m.bone('right_forearm', 'right_arm', (-25, 84, 0))
    m.cube('right_forearm', (-32, 56, -7), (14, 28, 14), 'cyber')
    m.cube('right_forearm', (-35, 44, -2.5), (2.5, 42, 5), {'*': 'mantis', 'west': 'glow', 'down': 'glow'})
    m.cube('right_forearm', (-31.5, 46, -6.5), (13, 10, 13), 'cyber_dark')
    for k in range(4): spike(m, 'right_forearm', (-29 + k * 3.2, 47, -5), [(6, 2.6, 165, 0), (5, 1.8, 140, 0)], 'cyber_dark', tip='glow')
    # the demon arm (left, +x): cracked skin wrapped in chains, a rune band burning at the wrist, black claws
    m.bone('left_arm', 'body', (25, 114, 0))
    m.cube('left_arm', (18, 84, -7), (14, 30, 14), 'skin')
    for y in (90, 98, 106): m.cube('left_arm', (17.4, y, -7.6), (15.2, 2.2, 15.2), 'chain')
    m.cube('left_arm', (15, 106, -12), (24, 14, 24), 'armor')                                 # the pauldron
    for k, (dx, dz) in enumerate(((4, -6), (8, 2), (4, 9))):
        spike(m, 'left_arm', (15 + 12 + dx, 120, dz), [(8, 5, -10 + dz, 20), (7, 3.5, -10 + dz, 35), (5, 2, -10 + dz, 50)], 'horn', tip='horn_tip')
    m.bone('left_forearm', 'left_arm', (25, 84, 0))
    m.cube('left_forearm', (18.5, 56, -6.5), (13, 28, 13), 'skin')
    m.cube('left_forearm', (18, 60, -7), (14, 3, 14), 'rune'); m.cube('left_forearm', (18, 70, -7), (14, 2.4, 14), 'chain')
    m.cube('left_forearm', (18.5, 46, -6.5), (13, 10, 13), 'skin')
    for k in range(4): spike(m, 'left_forearm', (20.5 + k * 3.2, 47, -5), [(7, 2.6, 168, 0), (6, 1.8, 145, 0), (4, 1.2, 120, 0)], 'claw')
    # chains trailing from the demon arm
    for k in range(5): m.cube('left_forearm', (31, 56 - k * 5, -1), (1.6, 5.4, 1.6), 'chain', rotation=(0, 0, 8 * (k % 2) - 4), pivot=(31.8, 56 - k * 5 + 5, 0))
    return m

# ----------------------------------------------------------------------------------------------- the Half-Wyrm
def wyrm():
    m = Model('ryujin_hybrid', 2.6, MATS, vb=(14, 14))
    m.bone('root', None, (0, 0, 0))
    m.bone('body', 'root', (0, 72, 0))
    for sd in (-1, 1): leg(m, sd, 'body', 72, 1.1, scales=True)
    m.cube('body', (-17, 72, -10), (34, 16, 20), {'*': 'scale', 'north': 'belly'}, detail={'north': 'belly'})
    m.cube('body', (-23, 88, -12), (46, 42, 25), 'scale', detail={'north': 'chest_core'}, dens=2.2)
    m.cube('body', (-19, 80, -11.5), (38, 8, 23), 'belt', detail={'north': 'skull_buckle'})
    for sd, nm in ((-1, 'cape_r'), (1, 'cape_l')):                                           # the coat's ragged tails
        m.bone(nm, 'body', (sd * 14, 84, -10))
        m.cube(nm, (sd * 14 - 8, 30, -12), (16, 54, 2), 'coat_tail')
    m.bone('coat_back', 'body', (0, 84, 13))
    m.cube('coat_back', (-22, 26, 12), (44, 58, 2), 'coat_tail')
    # the head: a dragon's muzzle and jaw on the giant's skull, four horns, a crown of spines, the mane of white fire
    m.bone('head', 'body', (0, 130, 0))
    m.cube('head', (-12, 130, -12), (24, 24, 24), {'*': 'scale', 'up': 'scale_dark'}, detail={'north': 'wyrm_face'}, dens=1.2)
    m.cube('head', (-8.5, 132, -28), (17, 13, 16), {'*': 'scale', 'north': 'scale_dark'}, detail={'north': 'snout'}, dens=1.2)
    for sd in (-1, 1): spike(m, 'head', (sd * 6, 144, -26), [(5, 2.6, 40, sd * 10), (4, 1.6, 20, sd * 10)], 'horn')   # a nose horn pair
    m.bone('jaw', 'head', (0, 134, -10))
    m.cube('jaw', (-8, 125, -27), (16, 7, 18), {'*': 'scale', 'up': 'mouth'}, detail={'up': 'teeth'}, dens=1.2)
    for k in range(5): m.cube('jaw', (-7 + k * 3.2, 131.6, -26.5), (1.6, 3.6, 1.6), 'teeth')
    for k in range(5): m.cube('head', (-7 + k * 3.2 + 1.6, 128.8, -27.5), (1.6, 3.6, 1.6), 'teeth')
    horn_pair(m, 'head', 150, -2, 10, 1.35, [(11, 7, -15, -40), (11, 6, -30, -28), (10, 5, -50, -12), (9, 4, -72, 4), (8, 3, -94, 14), (6, 2, -110, 20)])
    horn_pair(m, 'head', 146, 4, 11, 0.8, [(9, 5, -70, -60), (8, 4, -95, -40), (6, 3, -120, -20)])
    for k in range(5):
        x = (k - 2) * 4.5
        spike(m, 'head', (x, 154, -6 + abs(x) * 0.6), [(7 - abs(k - 2), 3, -25, x * 2.2), (5, 1.8, -45, x * 3)], 'horn', tip='horn_tip')
    m.cube('head', (-13, 100, 10), (26, 50, 8), 'mane', dens=2.2)
    m.cube('head', (-14, 96, 17), (28, 46, 2), 'flame', dens=2.2)
    halo(m, 'head', (0, 150, 30), 27, 36, (4, 5, 6, 20, 21), 3.6)
    # arms: both clawed and scaled; the right still shows chrome plates and the mantis blade
    for sd, nm in ((-1, 'right'), (1, 'left')):
        a = nm + '_arm'; f = nm + '_forearm'
        sx = sd * 28
        m.bone(a, 'body', (sx, 124, 0))
        m.cube(a, (sx - 8, 92, -8), (16, 32, 16), 'scale')
        m.cube(a, (sx - 12, 116, -13), (24, 13, 26), 'cyber_dark' if sd < 0 else 'armor')
        for k in range(3): spike(m, a, (sx + sd * 6, 129, -8 + k * 8), [(10, 5, -10, sd * 30), (8, 3, -10, sd * 55), (5, 2, -10, sd * 75)], 'horn', tip='horn_tip')
        m.bone(f, a, (sx, 92, 0))
        m.cube(f, (sx - 7.5, 62, -7.5), (15, 30, 15), 'scale')
        if sd < 0:
            m.cube(f, (sx - 8, 70, -8), (16, 10, 16), 'cyber'); m.cube(f, (sx - 8.4, 68, -8.4), (16.8, 2, 16.8), 'glow')
            m.cube(f, (sx - 11, 44, -3), (3, 52, 6), {'*': 'mantis', 'west': 'glow', 'down': 'glow'})
        else:
            m.cube(f, (sx - 8, 66, -8), (16, 3, 16), 'rune')
        m.cube(f, (sx - 7, 50, -7), (14, 12, 14), 'scale_dark')
        for k in range(4): spike(m, f, (sx - 5 + k * 3.4, 51, -5.5), [(8, 3, 168, 0), (7, 2, 145, 0), (5, 1.3, 120, 0)], 'claw')
    for sd in (-1, 1): wing(m, sd, 'body', (sd * 12, 124, 13), 1.25, (-10, 30, 22))
    tail(m, 'body', (0, 76, 12), 7, 1.1)
    return m

# ----------------------------------------------------------------------------------------------- the Boundless Dragon
def dragon():
    m = Model('ryujin_dragon', 3.0, MATS, vb=(40, 18))
    m.bone('root', None, (0, 0, 0))
    m.bone('head', 'root', (0, 40, -10))
    m.cube('head', (-15, 30, -48), (30, 24, 38), {'*': 'scale', 'down': 'belly', 'north': 'scale_dark'}, detail={'north': 'wyrm_face'}, dens=2.0)
    m.cube('head', (-10, 30, -70), (20, 15, 24), {'*': 'scale', 'down': 'belly'}, detail={'north': 'snout'}, dens=2.0)
    m.cube('head', (-16, 48, -46), (32, 6, 14), 'scale_dark')                               # the brow ridge
    m.bone('jaw', 'head', (0, 32, -14))
    m.cube('jaw', (-12, 22, -68), (24, 9, 54), {'*': 'scale', 'up': 'mouth', 'down': 'belly'})
    for k in range(7):
        m.cube('jaw', (-11 + k * 3.6, 31, -66), (1.8, 5, 1.8), 'teeth'); m.cube('head', (-10 + k * 3.6, 26.2, -68), (1.8, 5, 1.8), 'teeth')
    for sd in (-1, 1):
        spike(m, 'head', (sd * 10, 52, -24), [(16, 8, -40, sd * 22), (16, 7, -60, sd * 12), (15, 6, -82, sd * -2), (13, 4.5, -102, sd * -12), (10, 3, -118, sd * -18)], 'horn', tip='horn_tip')
        spike(m, 'head', (sd * 13, 46, -16), [(12, 5, -80, sd * 60), (10, 4, -100, sd * 40), (8, 2.6, -118, sd * 20)], 'horn', tip='horn_tip')
        spike(m, 'head', (sd * 15, 34, -40), [(9, 4, -100, sd * 80), (7, 2.5, -120, sd * 60)], 'horn')     # cheek spikes
        spike(m, 'head', (sd * 7, 45, -66), [(6, 3, 10, sd * 10), (5, 2, -10, sd * 10)], 'horn')           # nose horns
    m.cube('head', (-17, 40, -14), (34, 22, 16), 'flame_dark')
    m.cube('head', (-14, 50, -10), (28, 20, 8), 'flame')
    prev = 'root'
    for k in range(SEG):
        nm = 'seg%d' % k
        z0 = -10 + k * 26
        m.bone(nm, prev, (0, 40, z0))
        r = 34 - max(0, k - 5) * 2.2
        m.cube(nm, (-r / 2, 40 - r / 2, z0), (r, r, 28), {'*': 'scale', 'down': 'belly'}, detail={'down': 'belly'})
        spike(m, nm, (0, 40 + r / 2 - 1, z0 + 10), [(10 - k * 0.4, 5, -45, 0), (8 - k * 0.3, 3, -65, 0)], 'horn', tip='horn_tip')
        if k < 9: m.cube(nm, (-r / 2 - 1, 40 + r / 2 - 4, z0 + 2), (r + 2, 10, 16), 'flame_dark' if k % 2 else 'flame')
        if k in (1, 7):
            for sd in (-1, 1):
                ln = 'leg%d_%s' % (k, 'l' if sd > 0 else 'r')
                m.bone(ln, nm, (sd * r / 2, 36, z0 + 12))
                m.cube(ln, (sd * r / 2 - (0 if sd > 0 else 9), 16, z0 + 7), (9, 22, 10), 'scale')
                for c in range(3): spike(m, ln, (sd * r / 2 + sd * 4.5 - 4.5 + c * 4, 16, z0 + 6), [(6, 3, 60, 0), (5, 2, 100, 0)], 'claw')
        if k == 2:
            for sd in (-1, 1): wing(m, sd, nm, (sd * 14, 55, z0 + 14), 1.5, (-6, 10, 18))
        prev = nm
    tz = -10 + SEG * 26
    m.bone('tailtip', prev, (0, 40, tz))
    m.cube('tailtip', (-7, 33, tz), (14, 14, 26), 'scale')
    m.cube('tailtip', (-2, 22, tz + 10), (4, 36, 34), 'horn')
    m.cube('tailtip', (-0.8, 26, tz + 16), (1.6, 28, 26), 'glow')
    return m

# ----------------------------------------------------------------------------------------------- animations
def flap(nm, speed, amp, base=0):
    return {nm: {'rotation': [0, 0, 'math.sin(query.anim_time*%s)*%s + %s' % (speed, amp, base)]},
            nm + '2': {'rotation': [0, 0, 'math.sin(query.anim_time*%s - 40)*%s' % (speed, amp * 0.6)]}}
def flaps(speed, amp, base=0):
    d = {}
    for s, sd in (('wing_r', -1), ('wing_l', 1)):
        d[s] = {'rotation': [0, 'math.sin(query.anim_time*%s - 90)*%s' % (speed, amp * 0.25 * sd), 'math.sin(query.anim_time*%s)*%s + %s' % (speed, -amp * sd, -base * sd)]}
        d[s + '2'] = {'rotation': [0, 0, 'math.sin(query.anim_time*%s - 50)*%s' % (speed, -amp * 0.7 * sd)]}
    return d
def spread(z, y=0):
    return {'wing_r': {'rotation': [0, y, z]}, 'wing_l': {'rotation': [0, -y, -z]}, 'wing_r2': {'rotation': [0, 0, z * 0.4]}, 'wing_l2': {'rotation': [0, 0, -z * 0.4]}}

def humanoid_anims(hybrid):
    an = {}
    tl = {('tail%d' % k): {'rotation': ['math.sin(query.anim_time*80 + %d)*6' % (k * 40), 'math.sin(query.anim_time*110 + %d)*12' % (k * 45), 0]} for k in range(7)} if hybrid else {}
    capes = {'cape_l': {'rotation': ['math.sin(query.anim_time*60)*3 + 5', 0, 0]}, 'cape_r': {'rotation': ['math.sin(query.anim_time*60 + 40)*3 + 5', 0, 0]},
             'coat_back': {'rotation': ['math.sin(query.anim_time*50)*3 + 4', 0, 0]}}
    if not hybrid: capes['cape'] = {'rotation': ['math.sin(query.anim_time*45)*3 + 6', 0, 'math.sin(query.anim_time*30)*2']}
    halo = {'head_ring': {'rotation': [0, 0, 'query.anim_time*12']}}
    wings = flaps(50, 6) if hybrid else {}
    breathe = {'body': {'rotation': ['math.sin(query.anim_time*45)*1.5 + %s' % (6 if hybrid else 2), 0, 0]},
               'head': {'rotation': ['math.sin(query.anim_time*30)*3 - 4', 'math.sin(query.anim_time*20)*6', 0]},
               'right_arm': {'rotation': ['math.sin(query.anim_time*45)*2 - 4', 0, 8]}, 'left_arm': {'rotation': ['math.sin(query.anim_time*45 + 60)*2 - 4', 0, -8]},
               'right_forearm': {'rotation': [-12, 0, 0]}, 'left_forearm': {'rotation': [-16, 0, 0]}}
    an['idle'] = {'loop': True, 'animation_length': 12.0, 'bones': dict(breathe, **capes, **halo, **tl, **wings)}
    for nm, L, amp in (('walk', 2.0, 20), ('run', 1.2, 32)):
        an[nm] = {'loop': True, 'animation_length': L, 'bones': dict({
            'right_leg': {'rotation': kf([(0, [-amp, 0, 0]), (L / 2, [amp, 0, 0]), (L, [-amp, 0, 0])])},
            'left_leg': {'rotation': kf([(0, [amp, 0, 0]), (L / 2, [-amp, 0, 0]), (L, [amp, 0, 0])])},
            'right_shin': {'rotation': kf([(0, [4, 0, 0]), (L * 0.75, [amp * 1.2, 0, 0]), (L, [4, 0, 0])])},
            'left_shin': {'rotation': kf([(0, [amp * 1.2, 0, 0]), (L * 0.25, [4, 0, 0]), (L, [amp * 1.2, 0, 0])])},
            'right_arm': {'rotation': kf([(0, [amp * 0.7, 0, 8]), (L / 2, [-amp * 0.7, 0, 8]), (L, [amp * 0.7, 0, 8])])},
            'left_arm': {'rotation': kf([(0, [-amp * 0.7, 0, -8]), (L / 2, [amp * 0.7, 0, -8]), (L, [-amp * 0.7, 0, -8])])},
            'body': {'rotation': kf([(0, [4 + (8 if nm == 'run' else 0), 4, 0]), (L / 2, [4 + (8 if nm == 'run' else 0), -4, 0]), (L, [4 + (8 if nm == 'run' else 0), 4, 0])])},
            'cape_l': {'rotation': [12 + amp * 0.4, 0, 0]}, 'cape_r': {'rotation': [12 + amp * 0.4, 0, 0]}, 'coat_back': {'rotation': [10 + amp * 0.5, 0, 0]},
            'cape': {'rotation': ['math.sin(query.anim_time*240)*4 + %s' % (14 + amp * 0.6), 0, 0]}}, **halo, **tl,
            **(flaps(240 if nm == 'run' else 120, 22 if nm == 'run' else 10) if hybrid else {}))}
    an['attack'] = {'loop': False, 'animation_length': 0.9, 'bones': dict({
        'right_arm': {'rotation': kf([(0, [0, 0, 8]), (0.3, [-150, 20, 30]), (0.5, [-30, -30, 0]), (0.9, [0, 0, 8])])},
        'right_forearm': {'rotation': kf([(0, [-12, 0, 0]), (0.3, [-40, 0, 0]), (0.5, [0, 0, 0]), (0.9, [-12, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.3, [-6, 20, 0]), (0.5, [12, -20, 0]), (0.9, [0, 0, 0])])}}, **halo, **tl, **wings)}
    an['slam'] = {'loop': False, 'animation_length': 1.4, 'bones': dict({
        'right_arm': {'rotation': kf([(0, [0, 0, 8]), (0.6, [-175, 0, 14]), (0.85, [-40, 0, 8]), (1.4, [0, 0, 8])])},
        'left_arm': {'rotation': kf([(0, [0, 0, -8]), (0.6, [-175, 0, -14]), (0.85, [-40, 0, -8]), (1.4, [0, 0, -8])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.6, [-14, 0, 0]), (0.85, [26, 0, 0]), (1.4, [0, 0, 0])]), 'position': kf([(0, [0, 0, 0]), (0.85, [0, -6, 0]), (1.4, [0, 0, 0])])}},
        **halo, **tl, **(spread(40, 10) if hybrid else {}))}
    an['cast'] = {'loop': False, 'animation_length': 1.2, 'bones': dict({
        'left_arm': {'rotation': kf([(0, [0, 0, -8]), (0.35, [-120, 0, -20]), (0.6, [-90, 0, 0]), (1.2, [0, 0, -8])])},
        'left_forearm': {'rotation': kf([(0, [-16, 0, 0]), (0.35, [-20, 0, 0]), (1.2, [-16, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.35, [-8, -10, 0]), (0.6, [8, 10, 0]), (1.2, [0, 0, 0])])}}, **halo, **tl, **wings)}
    an['aim'] = {'loop': True, 'animation_length': 1.0, 'bones': dict({
        'right_arm': {'rotation': ['math.sin(query.anim_time*720)*3 - 85', 0, 0]}, 'right_forearm': {'rotation': [0, 0, 0]},
        'body': {'rotation': [0, -18, 0]}, 'head': {'rotation': [0, 14, 0]}}, **halo, **tl, **wings)}
    an['blink'] = {'loop': True, 'animation_length': 0.5, 'bones': dict({
        'body': {'rotation': [34, 0, 0]}, 'right_arm': {'rotation': [60, 0, 30]}, 'left_arm': {'rotation': [60, 0, -30]},
        'cape': {'rotation': [60, 0, 0]}, 'cape_l': {'rotation': [50, 0, 0]}, 'cape_r': {'rotation': [50, 0, 0]}, 'coat_back': {'rotation': [50, 0, 0]}},
        **tl, **(spread(-30, 40) if hybrid else {}))}
    an['domain'] = {'loop': True, 'animation_length': 2.0, 'bones': dict({
        'right_arm': {'rotation': [-60, 0, 30]}, 'right_forearm': {'rotation': [-80, 0, 0]},
        'left_arm': {'rotation': [-30, -20, -10]}, 'left_forearm': {'rotation': [-100, 0, 0]},
        'head': {'rotation': [-10, 0, 0]}, 'head_ring': {'rotation': [0, 0, 'query.anim_time*180']}, 'body': {'rotation': [-4, 0, 0]}},
        **tl, **(spread(55, 15) if hybrid else {}))}
    an['roar'] = {'loop': True, 'animation_length': 1.6, 'bones': dict({
        'head': {'rotation': kf([(0, [-34, 0, 0]), (0.8, [-42, 0, 0]), (1.6, [-34, 0, 0])])},
        'jaw': {'rotation': [38, 0, 0]},
        'right_arm': {'rotation': [-20, 0, 50]}, 'left_arm': {'rotation': [-20, 0, -50]}, 'right_forearm': {'rotation': [-40, 0, 0]}, 'left_forearm': {'rotation': [-40, 0, 0]},
        'body': {'rotation': [-14, 0, 0]}, 'head_ring': {'rotation': [0, 0, 'query.anim_time*240']},
        'cape': {'rotation': ['math.sin(query.anim_time*900)*6 + 40', 0, 0]}, 'coat_back': {'rotation': ['math.sin(query.anim_time*900)*6 + 30', 0, 0]}},
        **tl, **(flaps(400, 14, 30) if hybrid else {}))}
    an['kneel'] = {'loop': False, 'animation_length': 2.0, 'bones': dict({
        'root': {'position': kf([(0, [0, 0, 0]), (1.2, [0, -24, 0]), (2.0, [0, -24, 0])])},
        'right_leg': {'rotation': kf([(0, [0, 0, 0]), (1.2, [-80, 0, 0]), (2.0, [-80, 0, 0])])}, 'right_shin': {'rotation': kf([(0, [0, 0, 0]), (1.2, [80, 0, 0]), (2.0, [80, 0, 0])])},
        'left_leg': {'rotation': kf([(0, [0, 0, 0]), (1.2, [-10, 0, 0]), (2.0, [-10, 0, 0])])}, 'left_shin': {'rotation': kf([(0, [0, 0, 0]), (1.2, [90, 0, 0]), (2.0, [90, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (1.2, [24, 0, 0]), (2.0, [24, 0, 0])])}, 'head': {'rotation': [24, 0, 0]}},
        **tl, **(spread(-20, -10) if hybrid else {}))}
    an['breath'] = {'loop': True, 'animation_length': 1.0, 'bones': dict({
        'head': {'rotation': [8, 0, 0]}, 'jaw': {'rotation': kf([(0, [34, 0, 0]), (0.5, [40, 0, 0]), (1.0, [34, 0, 0])])},
        'body': {'rotation': [10, 0, 0]}, 'right_arm': {'rotation': [-20, 0, 30]}, 'left_arm': {'rotation': [-20, 0, -30]}},
        **halo, **tl, **(flaps(300, 8, 24) if hybrid else {}))}
    an['charge'] = {'loop': True, 'animation_length': 1.0, 'bones': dict({
        'right_arm': {'rotation': ['math.sin(query.anim_time*720)*2 - 30', 30, 20]}, 'right_forearm': {'rotation': [-70, 0, 0]},
        'left_arm': {'rotation': ['math.sin(query.anim_time*720)*2 - 30', -30, -20]}, 'left_forearm': {'rotation': [-70, 0, 0]},
        'body': {'rotation': [-6, 0, 0]}, 'head': {'rotation': [-10, 0, 0]}, 'head_ring': {'rotation': [0, 0, 'query.anim_time*360']},
        'root': {'position': ['math.sin(query.anim_time*1800)*0.4', 0, 0]}}, **tl, **(spread(30, 10) if hybrid else {}))}
    an['release'] = {'loop': False, 'animation_length': 0.9, 'bones': dict({
        'right_arm': {'rotation': kf([(0, [-30, 30, 20]), (0.25, [-95, 0, 10]), (0.9, [0, 0, 8])])}, 'right_forearm': {'rotation': kf([(0, [-70, 0, 0]), (0.25, [0, 0, 0]), (0.9, [-12, 0, 0])])},
        'left_arm': {'rotation': kf([(0, [-30, -30, -20]), (0.25, [-95, 0, -10]), (0.9, [0, 0, -8])])}, 'left_forearm': {'rotation': kf([(0, [-70, 0, 0]), (0.25, [0, 0, 0]), (0.9, [-16, 0, 0])])},
        'body': {'rotation': kf([(0, [-6, 0, 0]), (0.25, [12, 0, 0]), (0.9, [0, 0, 0])])}}, **halo, **tl, **wings)}
    return {'format_version': '1.8.0', 'animations': an}

def dragon_anims():
    an = {}
    def seg_wave(speed, ay, ax, base_x=0):
        b = {}
        for k in range(SEG):
            b['seg%d' % k] = {'rotation': ['%s + math.sin(query.anim_time*%d - %d)*%s' % (base_x, speed, k * 32, ax), 'math.sin(query.anim_time*%d - %d)*%s' % (speed, k * 38 + 20, ay), 0]}
        b['tailtip'] = {'rotation': ['math.sin(query.anim_time*%d - 470)*%s' % (speed, ax), 'math.sin(query.anim_time*%d - 550)*%s' % (speed, ay * 1.4), 0]}
        for k in (1, 7):
            for s in ('l', 'r'):
                b['leg%d_%s' % (k, s)] = {'rotation': ['math.sin(query.anim_time*%d + %d)*25' % (speed, k * 30), 0, 0]}
        return b
    def W(speed, amp, base=0): return flaps(speed, amp, base)
    an['idle'] = {'loop': True, 'animation_length': 4.0, 'bones': dict(seg_wave(90, 9, 4), **W(90, 26, 4), jaw={'rotation': kf([(0, [4, 0, 0]), (2, [10, 0, 0]), (4, [4, 0, 0])])})}
    an['walk'] = {'loop': True, 'animation_length': 2.0, 'bones': dict(seg_wave(180, 14, 6), **W(180, 36, 6))}
    an['run'] = {'loop': True, 'animation_length': 1.0, 'bones': dict(seg_wave(360, 16, 8), **W(360, 42, 8))}
    an['attack'] = {'loop': False, 'animation_length': 0.9, 'bones': dict(seg_wave(240, 10, 6), **W(240, 30),
        head={'rotation': kf([(0, [0, 0, 0]), (0.3, [-20, 0, 0]), (0.5, [25, 0, 0]), (0.9, [0, 0, 0])])},
        jaw={'rotation': kf([(0, [4, 0, 0]), (0.3, [40, 0, 0]), (0.55, [0, 0, 0]), (0.9, [4, 0, 0])])})}
    an['breath'] = {'loop': True, 'animation_length': 1.0, 'bones': dict(seg_wave(120, 6, 3), **W(240, 18, 10),
        head={'rotation': [10, 0, 0]}, jaw={'rotation': kf([(0, [42, 0, 0]), (0.5, [48, 0, 0]), (1.0, [42, 0, 0])])})}
    an['roar'] = {'loop': True, 'animation_length': 1.6, 'bones': dict(seg_wave(160, 8, 5), **spread(60, 20),
        head={'rotation': kf([(0, [-30, 0, 0]), (0.8, [-38, 0, 0]), (1.6, [-30, 0, 0])])}, jaw={'rotation': [50, 0, 0]})}
    an['coil'] = {'loop': True, 'animation_length': 2.0, 'bones': dict({('seg%d' % k): {'rotation': [0, 'math.sin(query.anim_time*180 - %d)*4 + 22' % (k * 10), 0]} for k in range(SEG)}, **spread(-20, -30))}
    an['charge'] = {'loop': True, 'animation_length': 1.0, 'bones': dict(seg_wave(60, 4, 2), **spread(45, 10),
        head={'rotation': [-10, 0, 0]}, jaw={'rotation': kf([(0, [30, 0, 0]), (0.5, [36, 0, 0]), (1.0, [30, 0, 0])])})}
    an['slam'] = {'loop': False, 'animation_length': 1.2, 'bones': dict(seg_wave(240, 6, 10), **W(480, 40, 10),
        head={'rotation': kf([(0, [-20, 0, 0]), (0.6, [30, 0, 0]), (1.2, [0, 0, 0])])}, jaw={'rotation': kf([(0, [20, 0, 0]), (0.6, [44, 0, 0]), (1.2, [4, 0, 0])])})}
    an['release'] = an['breath']; an['cast'] = an['charge']; an['aim'] = an['breath']; an['blink'] = an['run']
    an['domain'] = an['roar']; an['kneel'] = an['coil']
    return {'format_version': '1.8.0', 'animations': an}

if __name__ == '__main__':
    out = {}
    os.makedirs(os.path.join(A, 'animations/entity'), exist_ok=True)
    for name, m, an in (('ryujin', sovereign(), humanoid_anims(False)), ('ryujin_hybrid', wyrm(), humanoid_anims(True)), ('ryujin_dragon', dragon(), dragon_anims())):
        names = set(b['name'] for b in m.bones)
        for a in an['animations'].values():                 # only the bones this body has
            for b in [b for b in a['bones'] if b not in names]: del a['bones'][b]
        out[name] = m.build(A, 3110 + len(name), details=DETAILS)
        json.dump(an, open(os.path.join(A, 'animations/entity', name + '.animation.json'), 'w'), indent=1)
    print(out)
