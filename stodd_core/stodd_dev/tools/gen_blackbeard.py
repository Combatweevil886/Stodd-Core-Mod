"""STODD Core 4.0.7: the model, textures and own animations of Black Beard, the twin-fruit emperor of Raftel's finale
(59_blackbeard.js). Writes into <tree>/assets/stodd/ (geo/entity, animations/entity, textures/entity):
  blackbeard        a huge, barrel-chested pirate: a red bandana over wild black hair, a thick black beard down his chest,
                    a gap-toothed grin; a long black captain's coat with gold trim and a red lining, open over a hairy
                    chest and belly; a red sash. His right fist is wrapped in light (the Pika Pika no Mi), his left ringed
                    with shards of shattered air (the Gura Gura no Mi). Behind his back hangs a ring of light, his halo.
  _p2               Twin Awakened: gold light runs through his coat's seams, white quake cracks over his skin, the halo
                    and his eyes burn gold
  _lost             Lost Control: black and red cracks, the halo dark, his eyes blank white
The move animations from True Prime Piece (tpp_*) are added by import_move_anims.py, after this.
usage: python3 -I gen_blackbeard.py <tree>"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geomodel import Model, put, rect, frac, kf, shade

TREE = sys.argv[1]
A = os.path.join(TREE, 'assets/stodd')

MATS = {
    'skin': {'rgb': (196, 146, 108), 'pat': 'skin', 'var': 0.10},
    'hand': {'rgb': (188, 138, 100), 'pat': 'skin', 'var': 0.10},
    'hair': {'rgb': (22, 18, 20), 'pat': 'hair'},
    'beard': {'rgb': (26, 20, 22), 'pat': 'hair', 'ragged': 3},
    'bandana': {'rgb': (150, 26, 30), 'pat': 'cloth', 'var': 0.12},
    'coat': {'rgb': (20, 18, 24), 'pat': 'cloth', 'trim': (214, 172, 66), 'var': 0.12},
    'coat_tail': {'rgb': (18, 16, 22), 'pat': 'cloth', 'trim': (214, 172, 66), 'ragged': 2, 'var': 0.14},
    'lining': {'rgb': (126, 18, 26), 'pat': 'cloth'},
    'fur': {'rgb': (40, 34, 36), 'pat': 'hair', 'ragged': 1},
    'sash': {'rgb': (168, 30, 36), 'pat': 'cloth', 'trim': (214, 172, 66)},
    'pants': {'rgb': (52, 40, 34), 'pat': 'cloth'},
    'boot': {'rgb': (28, 22, 20), 'pat': 'flat', 'var': 0.08},
    'gold': {'rgb': (222, 180, 70), 'pat': 'metal'},
    'light': {'rgb': (255, 226, 120), 'pat': 'flat', 'glow': True, 'var': 0.08},
    'quake': {'rgb': (214, 236, 255), 'pat': 'flat', 'glow': True, 'var': 0.06},
    'halo': {'rgb': (178, 146, 70), 'pat': 'metal'},
}
P2 = {
    'coat': {'rgb': (22, 18, 20), 'pat': 'cloth', 'trim': (255, 214, 90), 'var': 0.12, 'seam': (255, 214, 90), 'seamDensity': 0.012},
    'coat_tail': {'rgb': (20, 16, 18), 'pat': 'cloth', 'trim': (255, 214, 90), 'ragged': 2, 'var': 0.14, 'seam': (255, 214, 90), 'seamDensity': 0.012},
    'skin': {'rgb': (198, 148, 110), 'pat': 'skin', 'var': 0.10, 'seam': (226, 240, 255), 'seamDensity': 0.02},
    'hand': {'rgb': (190, 140, 102), 'pat': 'skin', 'var': 0.10, 'seam': (226, 240, 255), 'seamDensity': 0.04},
    'halo': {'rgb': (255, 222, 110), 'pat': 'flat', 'glow': True, 'var': 0.06},
    'light': {'rgb': (255, 240, 170), 'pat': 'flat', 'glow': True, 'var': 0.05},
}
LOST = {
    'coat': {'rgb': (16, 12, 14), 'pat': 'cloth', 'trim': (120, 20, 20), 'var': 0.16, 'seam': (200, 30, 30), 'seamDensity': 0.01},
    'coat_tail': {'rgb': (14, 10, 12), 'pat': 'cloth', 'trim': (120, 20, 20), 'ragged': 3, 'var': 0.16, 'seam': (200, 30, 30), 'seamDensity': 0.01},
    'skin': {'rgb': (150, 112, 92), 'pat': 'skin', 'var': 0.14, 'seam': (20, 8, 10), 'seamGlow': False, 'seamDensity': 0.03},
    'hand': {'rgb': (150, 108, 88), 'pat': 'skin', 'var': 0.14, 'seam': (230, 40, 30), 'seamDensity': 0.05},
    'halo': {'rgb': (40, 24, 26), 'pat': 'metal'},
    'light': {'rgb': (255, 120, 80), 'pat': 'flat', 'glow': True, 'var': 0.3},
    'quake': {'rgb': (255, 90, 70), 'pat': 'flat', 'glow': True, 'var': 0.2},
}


def face_painter(mode):
    def f(tp, gp, u, v, w, h, face, rnd, mats):
        sk = mats['skin']['rgb']
        brow, dark, white = (20, 16, 18), (18, 12, 14), (236, 230, 220)
        rect(tp, gp, u, v, frac(w, .10), frac(h, .26), frac(w, .44), frac(h, .26) + 2, brow)       # heavy brows
        rect(tp, gp, u, v, frac(w, .56), frac(h, .26), frac(w, .90), frac(h, .26) + 2, brow)
        for x0 in (.16, .60):
            ex = frac(w, x0)
            if mode == 'lost':
                rect(tp, gp, u, v, ex, frac(h, .38), ex + 3, frac(h, .38) + 1, (250, 250, 250), True)
            elif mode == 'p2':
                rect(tp, gp, u, v, ex, frac(h, .38), ex + 3, frac(h, .38) + 1, (255, 214, 90), True)
                put(tp, gp, u + ex + 1, v + frac(h, .38), (255, 250, 210), True)
            else:
                rect(tp, gp, u, v, ex, frac(h, .38), ex + 3, frac(h, .38) + 1, white)
                put(tp, gp, u + ex + 1, v + frac(h, .38), dark)
        rect(tp, gp, u, v, frac(w, .44), frac(h, .44), frac(w, .56) + 1, frac(h, .58), shade(sk, 0.8))   # a big nose
        put(tp, gp, u + frac(w, .44), v + frac(h, .58), shade(sk, 0.62)); put(tp, gp, u + frac(w, .56), v + frac(h, .58), shade(sk, 0.62))
        # the mustache over a huge, gap-toothed grin
        rect(tp, gp, u, v, frac(w, .18), frac(h, .62), frac(w, .82) + 1, frac(h, .62) + 1, mats['hair']['rgb'])
        y0, y1 = frac(h, .68), frac(h, .80)
        rect(tp, gp, u, v, frac(w, .20), y0, frac(w, .80) + 1, y1 + 1, (60, 16, 18))
        for i in range(frac(w, .22), frac(w, .79) + 1):
            if (i - frac(w, .22)) % 3 != 2 and i not in (frac(w, .40), frac(w, .58)):          # missing teeth
                put(tp, gp, u + i, v + y0, white)
        put(tp, gp, u + frac(w, .30), v + y1, (230, 190, 80))                                    # a gold tooth below
        for k in range(10):                                                                     # stubble
            put(tp, gp, u + rnd.randrange(w), v + frac(h, .84) + rnd.randrange(max(1, h - frac(h, .84))), shade(sk, 0.7))
    return f


def chest(tp, gp, u, v, w, h, face, rnd, mats):
    """the coat open over a hairy chest: a skin V down to the sash, gold-edged lapels"""
    sk, hr = mats['skin']['rgb'], mats['hair']['rgb']
    for j in range(h):
        half = int((w * 0.36) * (1 - j / max(1, h)) + 2)
        for i in range(w // 2 - half, w // 2 + half + 1):
            if 0 <= i < w:
                c = sk if rnd.random() > 0.05 else shade(hr, 1.6)
                put(tp, gp, u + i, v + j, shade(c, 0.92 + rnd.random() * 0.12))
        for i in (w // 2 - half - 1, w // 2 + half + 1):
            if 0 <= i < w: put(tp, gp, u + i, v + j, (222, 180, 70))
    for k in range(3):                                                                         # scars across the chest
        x, y = frac(w, .3) + k * 2, frac(h, .25) + k
        for d in range(5):
            if 0 <= x + d < w and 0 <= y + d // 2 < h: put(tp, gp, u + x + d, v + y + d // 2, (226, 160, 140))


def belly(tp, gp, u, v, w, h, face, rnd, mats):
    hr = mats['hair']['rgb']
    for _ in range(w * h // 20): put(tp, gp, u + rnd.randrange(w), v + rnd.randrange(h), shade(hr, 1.8))
    put(tp, gp, u + w // 2, v + frac(h, .55), shade(mats['skin']['rgb'], 0.55))


def emblem(tp, gp, u, v, w, h, face, rnd, mats):
    """his flag on the coat's back: a cracked skull before a sun of light"""
    cx, cy = w // 2, frac(h, .40)
    sun = mats['light']['rgb']
    for a in range(0, 360, 30):
        for r in range(4, 7):
            x, y = cx + int(round(math.cos(math.radians(a)) * r)), cy + int(round(math.sin(math.radians(a)) * r * 0.9))
            if 0 <= x < w and 0 <= y < h: put(tp, gp, u + x, v + y, sun, True)
    bone = (232, 226, 210)
    for dx in range(-2, 3):
        for dy in range(-2, 3):
            if abs(dx) + abs(dy) <= 3: put(tp, gp, u + cx + dx, v + cy + dy, bone)
    put(tp, gp, u + cx - 1, v + cy - 1, (16, 12, 14)); put(tp, gp, u + cx + 1, v + cy - 1, (16, 12, 14))
    for k in range(5): put(tp, gp, u + cx + (k % 2), v + cy - 3 + k, (16, 12, 14))            # the crack
    for d in (-3, 3):
        for k in range(3): put(tp, gp, u + cx + d + (k if d < 0 else -k), v + cy + 3 + k, bone)


def knot(tp, gp, u, v, w, h, face, rnd, mats):
    rect(tp, gp, u, v, frac(w, .35), frac(h, .2), frac(w, .65) + 1, frac(h, .8) + 1, shade(mats['bandana']['rgb'], 0.7))


def blackbeard():
    m = Model('blackbeard', 1.0, MATS, vb=(5, 5))
    m.bone('root', None, (0, 0, 0))
    m.bone('body', 'root', (0, 17, 0))
    m.cube('body', (-7, 17, -4.5), (14, 17, 9), 'coat', detail={'north': 'chest', 'south': 'emblem'})
    m.cube('body', (-6, 18.5, -6.6), (12, 9, 2.4), 'skin', detail={'north': 'belly'})          # the belly
    m.cube('body', (-7.3, 17, -4.8), (14.6, 2.6, 9.6), 'sash')
    m.cube('body', (-7.4, 30, 3.8), (14.8, 7.5, 1.8), {'*': 'coat', 'north': 'lining'})       # the high collar
    for sd in (-1, 1):
        m.cube('body', (sd * 7.6 - 3.4, 31.6, -3.4), (6.8, 3.2, 7.4), 'fur')                 # fur on the shoulders
        m.cube('body', (sd * 7.3 - 0.4, 3.0, -4.9), (0.8, 14.5, 3.6), 'coat_tail')            # the coat's front edges
    for sd, nm in ((-1, 'cape_r'), (1, 'cape_l')):
        m.bone(nm, 'body', (sd * 3.6, 20, 4.6))
        m.cube(nm, (sd * 3.6 - 3.6, 2.0, 4.6), (7.2, 18, 1.0), {'*': 'coat_tail', 'north': 'lining'})
    # the halo of light behind his back
    m.bone('halo', 'body', (0, 31, 9))
    for k in range(14):
        a = math.radians(k * 360 / 14)
        x, y = math.cos(a) * 9.5, 31 + math.sin(a) * 9.5
        m.cube('halo', (x - 0.9, y - 0.9, 8.6), (1.8, 1.8, 0.8), 'halo', rotation=(0, 0, k * 360 / 14), pivot=(x, y, 9))
    # the head: bandana, wild hair, the beard
    m.bone('head', 'body', (0, 34, 0))
    m.cube('head', (-5, 34, -5), (10, 10, 10), {'*': 'skin', 'south': 'hair', 'up': 'hair'}, detail={'north': 'face'})
    m.cube('head', (-5.4, 40.6, -5.4), (10.8, 3.0, 10.8), 'bandana', detail={'south': 'knot'})
    m.cube('head', (-5.6, 33.6, 4.0), (11.2, 8.6, 2.6), 'hair')
    for k, (x, z, hh, rz) in enumerate(((-4.6, -2, 3.4, -26), (-4.8, 2.4, 4.0, -18), (4.6, -2, 3.2, 24), (4.8, 2.6, 4.2, 16), (-2.4, 4.6, 3.6, -8), (2.4, 4.6, 3.4, 10))):
        m.cube('head', (x - 0.9, 42.4, z - 0.9), (1.8, hh, 1.8), 'hair', rotation=(10 if z > 0 else -6, 0, rz), pivot=(x, 42.4, z))
    m.bone('bandana_tail', 'head', (0, 42, 5.4))
    m.cube('bandana_tail', (-1.6, 36.0, 5.4), (3.2, 6.0, 0.8), 'bandana')
    for sd in (-1, 1): m.cube('head', (sd * 5.0 - 0.6, 35.2, -4.4), (1.2, 5.6, 5.0), 'beard')       # sideburns
    m.bone('beard', 'head', (0, 37.5, -5))
    m.cube('beard', (-4.8, 26.6, -6.6), (9.6, 9.0, 2.6), 'beard')      # from under his grin down his chest
    m.cube('beard', (-3.2, 24.2, -6.2), (6.4, 3.0, 2.0), 'beard')
    # the arms: huge; the right fist wrapped in light, the left ringed by shards of shattered air
    for sd, nm in ((-1, 'right'), (1, 'left')):
        sx = sd * 8.4
        m.bone(nm + '_arm', 'body', (sx, 32, 0))
        m.cube(nm + '_arm', (sx - 2.9, 23.6, -2.9), (5.8, 9.4, 5.8), 'coat')
        m.bone(nm + '_forearm', nm + '_arm', (sx, 23.6, 0))
        m.cube(nm + '_forearm', (sx - 2.7, 16.4, -2.7), (5.4, 7.4, 5.4), 'coat')
        m.cube(nm + '_forearm', (sx - 3.0, 16.2, -3.0), (6.0, 1.8, 6.0), 'gold')
        m.cube(nm + '_forearm', (sx - 2.6, 11.8, -2.7), (5.2, 4.6, 5.4), 'hand')
    m.cube('right_forearm', (-8.4 - 2.9, 11.4, -3.0), (5.8, 5.4, 6.0), 'light', inflate=0.1)
    m.bone('shards', 'left_forearm', (8.4, 14, 0))
    for k, (rx, ry, rz) in enumerate(((0, 0, 0), (0, 60, 90), (90, 30, 0))):
        m.cube('shards', (8.4 - 4.2, 13.8, -0.15), (8.4, 0.6, 0.6), 'quake', rotation=(rx, ry, rz), pivot=(8.4, 14, 0))
        m.cube('shards', (8.4 - 0.15, 13.8 - 4.0, -0.15), (0.6, 8.0, 0.6), 'quake', rotation=(rx, ry + 30, rz), pivot=(8.4, 14, 0))
    for sd, nm in ((-1, 'right'), (1, 'left')):
        sx = sd * 3.6
        m.bone(nm + '_leg', 'body', (sx, 17, 0))
        m.cube(nm + '_leg', (sx - 2.9, 9, -2.9), (5.8, 8, 5.8), 'pants')
        m.bone(nm + '_shin', nm + '_leg', (sx, 9, 0))
        m.cube(nm + '_shin', (sx - 3.0, 0, -3.3), (6.0, 9.2, 6.4), 'boot')
        m.cube(nm + '_shin', (sx - 3.2, 7.8, -3.5), (6.4, 1.6, 6.8), 'boot')
        m.cube(nm + '_shin', (sx - 1.0, 3.0, -3.6), (2.0, 1.6, 0.4), 'gold')
    return m


def walk_cycle(L, amp, arm_amp, extra=None):
    b = {
        'right_leg': {'rotation': kf([(0, [-amp, 0, 0]), (L / 2, [amp, 0, 0]), (L, [-amp, 0, 0])])},
        'left_leg': {'rotation': kf([(0, [amp, 0, 0]), (L / 2, [-amp, 0, 0]), (L, [amp, 0, 0])])},
        'right_shin': {'rotation': kf([(0, [3, 0, 0]), (L * 0.75, [amp * 1.1, 0, 0]), (L, [3, 0, 0])])},
        'left_shin': {'rotation': kf([(0, [amp * 1.1, 0, 0]), (L * 0.25, [3, 0, 0]), (L, [amp * 1.1, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [arm_amp, 0, 8]), (L / 2, [-arm_amp, 0, 8]), (L, [arm_amp, 0, 8])])},
        'left_arm': {'rotation': kf([(0, [-arm_amp, 0, -8]), (L / 2, [arm_amp, 0, -8]), (L, [-arm_amp, 0, -8])])},
    }
    if extra: b.update(extra)
    return b


HALO_SPIN = {'rotation': [0, 0, 'query.anim_time*40']}


def anims():
    an = {}
    breathe = {'body': {'rotation': ['math.sin(query.anim_time*90)*1.5', 0, 0], 'position': [0, 'math.sin(query.anim_time*90)*0.3', 0]},
               'head': {'rotation': ['math.sin(query.anim_time*90 + 30)*2', 'math.sin(query.anim_time*25)*6', 0]},
               'beard': {'rotation': ['math.sin(query.anim_time*90 + 60)*3', 0, 0]},
               'halo': HALO_SPIN, 'shards': {'rotation': [0, 'query.anim_time*180', 'query.anim_time*90']}}
    an['idle'] = {'loop': True, 'animation_length': 8.0, 'bones': dict(breathe,
        right_arm={'rotation': ['math.sin(query.anim_time*90)*2 - 6', 0, 12]}, left_arm={'rotation': ['math.sin(query.anim_time*90 + 40)*2 - 6', 0, -12]},
        right_forearm={'rotation': [-14, 0, 0]}, left_forearm={'rotation': [-14, 0, 0]},
        cape_l={'rotation': ['math.sin(query.anim_time*60)*3 + 4', 0, 0]}, cape_r={'rotation': ['math.sin(query.anim_time*60 + 40)*3 + 4', 0, 0]})}
    an['walk'] = {'loop': True, 'animation_length': 1.6, 'bones': walk_cycle(1.6, 20, 16, extra=dict(
        body={'rotation': [4, 'math.sin(query.anim_time*225)*6', 'math.sin(query.anim_time*225)*4']}, halo=HALO_SPIN,
        cape_l={'rotation': [14, 0, 0]}, cape_r={'rotation': [14, 0, 0]}, beard={'rotation': ['math.sin(query.anim_time*450)*4', 0, 0]}))}
    an['run'] = {'loop': True, 'animation_length': 0.9, 'bones': walk_cycle(0.9, 36, 34, extra=dict(
        body={'rotation': [14, 'math.sin(query.anim_time*400)*6', 0]}, halo=HALO_SPIN,
        cape_l={'rotation': [40, 0, 0]}, cape_r={'rotation': [40, 0, 0]}, beard={'rotation': [24, 0, 0]}))}
    an['attack'] = {'loop': False, 'animation_length': 0.7, 'bones': {
        'right_arm': {'rotation': kf([(0, [-6, 0, 12]), (0.22, [-40, 40, 40]), (0.4, [-95, -10, 0]), (0.7, [-6, 0, 12])])},
        'right_forearm': {'rotation': kf([(0, [-14, 0, 0]), (0.22, [-80, 0, 0]), (0.4, [0, 0, 0]), (0.7, [-14, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.22, [-4, 30, 0]), (0.4, [10, -25, 0]), (0.7, [0, 0, 0])])}}}
    an['combo'] = {'loop': True, 'animation_length': 0.8, 'bones': {
        'right_arm': {'rotation': kf([(0, [-20, 30, 30]), (0.2, [-95, -10, 0]), (0.4, [-6, 0, 12]), (0.8, [-20, 30, 30])])},
        'left_arm': {'rotation': kf([(0, [-6, 0, -12]), (0.4, [-20, -30, -30]), (0.6, [-95, 10, 0]), (0.8, [-6, 0, -12])])},
        'body': {'rotation': kf([(0, [0, 20, 0]), (0.2, [8, -20, 0]), (0.4, [0, -20, 0]), (0.6, [8, 20, 0]), (0.8, [0, 20, 0])])}, 'halo': HALO_SPIN}}
    an['crossed'] = {'loop': True, 'animation_length': 4.0, 'bones': dict(breathe,
        right_arm={'rotation': [-52, 34, 0]}, right_forearm={'rotation': [-84, 0, 0]},
        left_arm={'rotation': [-46, -36, 0]}, left_forearm={'rotation': [-80, 0, 0]},
        head={'rotation': [-8, 'math.sin(query.anim_time*45)*10', 0]})}
    an['laugh'] = {'loop': True, 'animation_length': 0.6, 'bones': {
        'body': {'rotation': ['-10 + math.sin(query.anim_time*1200)*3', 0, 0]}, 'head': {'rotation': ['-30 + math.sin(query.anim_time*1200)*5', 0, 0]},
        'beard': {'rotation': ['math.sin(query.anim_time*1200)*6', 0, 0]},
        'right_arm': {'rotation': [-20, 0, 34]}, 'left_arm': {'rotation': [-20, 0, -34]},
        'right_forearm': {'rotation': [-60, 0, 0]}, 'left_forearm': {'rotation': [-60, 0, 0]}, 'halo': HALO_SPIN}}
    an['command'] = {'loop': False, 'animation_length': 1.2, 'bones': {
        'right_arm': {'rotation': kf([(0, [-6, 0, 12]), (0.3, [-100, -10, 0]), (1.0, [-96, -10, 0]), (1.2, [-6, 0, 12])])},
        'right_forearm': {'rotation': kf([(0, [-14, 0, 0]), (0.3, [0, 0, 0]), (1.2, [-14, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.3, [-4, 14, 0]), (1.2, [0, 0, 0])])},
        'head': {'rotation': kf([(0, [0, 0, 0]), (0.3, [6, -10, 0]), (1.2, [0, 0, 0])])}, 'halo': {'rotation': [0, 0, 'query.anim_time*160']}}}
    an['summon'] = {'loop': False, 'animation_length': 1.4, 'bones': {
        'right_arm': {'rotation': kf([(0, [-6, 0, 12]), (0.5, [-170, 0, 20]), (1.1, [-170, 0, 20]), (1.4, [-6, 0, 12])])},
        'left_arm': {'rotation': kf([(0, [-6, 0, -12]), (0.5, [-170, 0, -20]), (1.1, [-170, 0, -20]), (1.4, [-6, 0, -12])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.5, [-10, 0, 0]), (1.4, [0, 0, 0])])}, 'head': {'rotation': kf([(0, [0, 0, 0]), (0.5, [-30, 0, 0]), (1.4, [0, 0, 0])])},
        'halo': {'rotation': [0, 0, 'query.anim_time*360']}}}
    an['man_down'] = {'loop': False, 'animation_length': 3.0, 'bones': {
        'root': {'position': kf([(0, [0, 0, 0]), (0.6, [0, -6, 0]), (2.0, [0, -6, 0]), (2.6, [0, 0, 0])])},
        'right_leg': {'rotation': kf([(0, [0, 0, 0]), (0.6, [-80, 0, 0]), (2.0, [-80, 0, 0]), (2.6, [0, 0, 0])])},
        'right_shin': {'rotation': kf([(0, [0, 0, 0]), (0.6, [80, 0, 0]), (2.0, [80, 0, 0]), (2.6, [0, 0, 0])])},
        'left_leg': {'rotation': kf([(0, [0, 0, 0]), (0.6, [-6, 0, 0]), (2.0, [-6, 0, 0]), (2.6, [0, 0, 0])])},
        'left_shin': {'rotation': kf([(0, [0, 0, 0]), (0.6, [90, 0, 0]), (2.0, [90, 0, 0]), (2.6, [0, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.6, [22, 0, 0]), (2.0, [22, 0, 0]), (2.3, [-26, 0, 0]), (2.6, [-22, 0, 0]), (3.0, [0, 0, 0])])},
        'head': {'rotation': kf([(0, [0, 0, 0]), (0.6, [34, 0, 0]), (2.0, [30, 0, 0]), (2.3, [-55, 0, 0]), (2.8, [-50, 0, 0]), (3.0, [0, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [-6, 0, 12]), (0.6, [-60, 30, 0]), (2.0, [-60, 30, 0]), (2.3, [-150, 0, 40]), (2.8, [-150, 0, 40]), (3.0, [-6, 0, 12])])},
        'right_forearm': {'rotation': kf([(0, [-14, 0, 0]), (0.6, [-80, 0, 0]), (2.0, [-80, 0, 0]), (2.3, [-10, 0, 0]), (3.0, [-14, 0, 0])])},
        'left_arm': {'rotation': kf([(0, [-6, 0, -12]), (0.6, [10, 0, -10]), (2.0, [10, 0, -10]), (2.3, [-150, 0, -40]), (2.8, [-150, 0, -40]), (3.0, [-6, 0, -12])])},
        'beard': {'rotation': kf([(0, [0, 0, 0]), (2.3, [30, 0, 0]), (3.0, [0, 0, 0])])}}}
    an['lost'] = {'loop': True, 'animation_length': 1.0, 'bones': {
        'body': {'rotation': ['math.sin(query.anim_time*1700)*6 + 10', 'math.sin(query.anim_time*900)*18', 'math.sin(query.anim_time*1300)*8']},
        'head': {'rotation': ['math.sin(query.anim_time*2100)*14 - 10', 'math.sin(query.anim_time*700)*30', 'math.sin(query.anim_time*1500)*10']},
        'right_arm': {'rotation': ['math.sin(query.anim_time*1100)*50 - 60', 0, 'math.sin(query.anim_time*800)*30 + 30']},
        'left_arm': {'rotation': ['math.sin(query.anim_time*1300 + 50)*50 - 60', 0, 'math.sin(query.anim_time*900)*30 - 30']},
        'right_forearm': {'rotation': ['math.sin(query.anim_time*1900)*30 - 30', 0, 0]}, 'left_forearm': {'rotation': ['math.sin(query.anim_time*1700)*30 - 30', 0, 0]},
        'halo': {'rotation': ['math.sin(query.anim_time*2500)*20', 'math.sin(query.anim_time*2000)*20', 'query.anim_time*-720']},
        'shards': {'rotation': ['query.anim_time*900', 'query.anim_time*600', 0]},
        'beard': {'rotation': ['math.sin(query.anim_time*1900)*12', 0, 0]}}}
    an['awaken'] = {'loop': False, 'animation_length': 2.4, 'bones': {
        'root': {'position': kf([(0, [0, 0, 0]), (0.8, [0, -3, 0]), (1.4, [0, 2, 0]), (2.4, [0, 0, 0])])},
        'body': {'rotation': kf([(0, [20, 0, 0]), (0.8, [30, 0, 0]), (1.4, [-22, 0, 0]), (2.0, [-18, 0, 0]), (2.4, [0, 0, 0])])},
        'head': {'rotation': kf([(0, [30, 0, 0]), (0.8, [40, 0, 0]), (1.4, [-50, 0, 0]), (2.0, [-45, 0, 0]), (2.4, [0, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [-20, 0, 20]), (0.8, [-10, 0, 10]), (1.4, [-90, 0, 90]), (2.0, [-90, 0, 90]), (2.4, [-6, 0, 12])])},
        'left_arm': {'rotation': kf([(0, [-20, 0, -20]), (0.8, [-10, 0, -10]), (1.4, [-90, 0, -90]), (2.0, [-90, 0, -90]), (2.4, [-6, 0, -12])])},
        'halo': {'rotation': [0, 0, 'query.anim_time*720'], 'scale': kf([(0, [0.4, 0.4, 0.4]), (1.4, [1.6, 1.6, 1.0]), (2.4, [1, 1, 1])])},
        'cape_l': {'rotation': kf([(0, [0, 0, 0]), (1.4, [60, 0, 20]), (2.4, [6, 0, 0])])}, 'cape_r': {'rotation': kf([(0, [0, 0, 0]), (1.4, [60, 0, -20]), (2.4, [6, 0, 0])])}}}
    # the full turn: arms out, light trailing from both fists, a whole circle every half second
    an['spin'] = {'loop': True, 'animation_length': 0.5, 'bones': {
        'root': {'rotation': [0, 'query.anim_time*720', 0]},
        'right_arm': {'rotation': [-90, 0, 90]}, 'left_arm': {'rotation': [-90, 0, -90]}, 'right_forearm': {'rotation': [0, 0, 0]}, 'left_forearm': {'rotation': [0, 0, 0]},
        'body': {'rotation': [4, 0, 0]}, 'cape_l': {'rotation': [55, 0, 25]}, 'cape_r': {'rotation': [55, 0, -25]}, 'beard': {'rotation': [20, 0, 0]},
        'halo': {'rotation': [0, 0, 'query.anim_time*-1440']}}}
    an['cataclysm'] = {'loop': False, 'animation_length': 2.6, 'bones': {
        'root': {'position': kf([(0, [0, 0, 0]), (1.2, [0, 14, 0]), (1.7, [0, 16, 0]), (2.0, [0, 0, 0]), (2.6, [0, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (1.2, [-20, 0, 0]), (1.7, [-26, 0, 0]), (2.0, [30, 0, 0]), (2.6, [0, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [-6, 0, 12]), (1.2, [-175, 0, 10]), (1.7, [-180, 0, 6]), (2.0, [-40, 0, 6]), (2.6, [-6, 0, 12])])},
        'left_arm': {'rotation': kf([(0, [-6, 0, -12]), (1.2, [-175, 0, -10]), (1.7, [-180, 0, -6]), (2.0, [-40, 0, -6]), (2.6, [-6, 0, -12])])},
        'right_leg': {'rotation': kf([(0, [0, 0, 0]), (1.2, [-30, 0, 0]), (2.0, [-40, 0, 0]), (2.6, [0, 0, 0])])},
        'left_leg': {'rotation': kf([(0, [0, 0, 0]), (1.2, [20, 0, 0]), (2.0, [30, 0, 0]), (2.6, [0, 0, 0])])},
        'halo': {'rotation': [0, 0, 'query.anim_time*900'], 'scale': kf([(0, [1, 1, 1]), (1.7, [2.2, 2.2, 1]), (2.0, [1, 1, 1])])}}}
    an['defeat'] = {'loop': 'hold_on_last_frame', 'animation_length': 2.0, 'bones': {
        'root': {'position': kf([(0, [0, 0, 0]), (1.2, [0, -6, 0]), (2.0, [0, -6, 0])])},
        'right_leg': {'rotation': kf([(0, [0, 0, 0]), (1.2, [-84, 0, 0])])}, 'right_shin': {'rotation': kf([(0, [0, 0, 0]), (1.2, [84, 0, 0])])},
        'left_leg': {'rotation': kf([(0, [0, 0, 0]), (1.2, [-84, 0, 0])])}, 'left_shin': {'rotation': kf([(0, [0, 0, 0]), (1.2, [84, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (1.2, [10, 0, 0]), (2.0, [-6, 0, 0])])}, 'head': {'rotation': kf([(0, [0, 0, 0]), (2.0, [-30, 0, 0])])},
        'right_arm': {'rotation': [-10, 0, 30]}, 'left_arm': {'rotation': [-10, 0, -30]},
        'halo': {'scale': kf([(0, [1, 1, 1]), (2.0, [0.01, 0.01, 0.01])])}}}
    return an


if __name__ == '__main__':
    W, H = blackbeard().build(A, 40701,
        variants={'_p2': {'mats': P2, 'details': {'face': face_painter('p2')}}, '_lost': {'mats': LOST, 'details': {'face': face_painter('lost')}}},
        details={'face': face_painter(''), 'chest': chest, 'belly': belly, 'emblem': emblem, 'knot': knot})
    os.makedirs(os.path.join(A, 'animations/entity'), exist_ok=True)
    json.dump({'format_version': '1.8.0', 'animations': anims()}, open(os.path.join(A, 'animations/entity', 'blackbeard.animation.json'), 'w'), indent=1)
    print('blackbeard', W, H)
