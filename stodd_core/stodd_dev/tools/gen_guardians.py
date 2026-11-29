"""STODD Core 3.11: the models, animations and textures of the new Road Poneglyph guardians, and the 16 x 16 textures of
their blocks and items. Writes into <tree>/assets/stodd/ (geo/entity, animations/entity, textures/entity) and
<tree>/embedded/kubejs/assets/stodd/ (textures/block, textures/item, models/block, models/item).
  drunken_captain   a scarred old captain: tricorn, crimson coat, eye patch, beard, a black-steel cutlass in his right
                    hand, a chrome left forearm with a pistol barrel and a glowing wrist ring, a rum bottle on his belt.
                    _p2 (Last Call): the patch is gone and the red optic he hid under it burns; his blade edge glows red
  ruined_sorcerer   a gaunt sorcerer in a tattered hooded robe with violet runes, a cracked crown on the hood, a katana in
                    his right hand, the ring on his left, runes orbiting him. _p2 (Venom Demon): everything turns venom green
  ruined_bride      the Bride, the cursed spirit bound to his ring: a towering pale figure, black hair and a torn veil, a
                    mouth too wide, long clawed arms, a golden ring for a halo, her gown fraying into a tail of rags
usage: python3 -I gen_guardians.py <tree>"""
import json, math, os, random, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geomodel import Model, put, rect, frac, kf, mix, shade

TREE = sys.argv[1]
A = os.path.join(TREE, 'assets/stodd')
K = os.path.join(TREE, 'embedded/kubejs/assets/stodd')

def anim_file(name, an):
    os.makedirs(os.path.join(A, 'animations/entity'), exist_ok=True)
    json.dump({'format_version': '1.8.0', 'animations': an}, open(os.path.join(A, 'animations/entity', name + '.animation.json'), 'w'), indent=1)

def walk_cycle(L, amp, legs=('right_leg', 'left_leg'), shins=('right_shin', 'left_shin'), arms=('right_arm', 'left_arm'), arm_amp=None, extra=None):
    a = arm_amp if arm_amp is not None else amp * 0.7
    b = {
        legs[0]: {'rotation': kf([(0, [-amp, 0, 0]), (L / 2, [amp, 0, 0]), (L, [-amp, 0, 0])])},
        legs[1]: {'rotation': kf([(0, [amp, 0, 0]), (L / 2, [-amp, 0, 0]), (L, [amp, 0, 0])])},
        shins[0]: {'rotation': kf([(0, [3, 0, 0]), (L * 0.75, [amp * 1.1, 0, 0]), (L, [3, 0, 0])])},
        shins[1]: {'rotation': kf([(0, [amp * 1.1, 0, 0]), (L * 0.25, [3, 0, 0]), (L, [amp * 1.1, 0, 0])])},
    }
    if arms:
        b[arms[0]] = {'rotation': kf([(0, [a, 0, 3]), (L / 2, [-a, 0, 3]), (L, [a, 0, 3])])}
        b[arms[1]] = {'rotation': kf([(0, [-a, 0, -3]), (L / 2, [a, 0, -3]), (L, [-a, 0, -3])])}
    if extra: b.update(extra)
    return b

# =========================================================================================== the Drunken Captain
CAP_MATS = {
    'skin': {'rgb': (190, 142, 104), 'pat': 'skin', 'var': 0.10},
    'hand': {'rgb': (182, 134, 98), 'pat': 'skin', 'var': 0.10, 'seam': (228, 196, 170), 'seamGlow': False, 'seamDensity': 0.05},
    'hair': {'rgb': (60, 52, 48), 'pat': 'hair'},
    'beard': {'rgb': (84, 72, 64), 'pat': 'hair', 'ragged': 2},
    'coat': {'rgb': (112, 20, 30), 'pat': 'cloth', 'trim': (200, 162, 72), 'var': 0.14},
    'coat_tail': {'rgb': (104, 18, 28), 'pat': 'cloth', 'trim': (200, 162, 72), 'ragged': 3, 'var': 0.16},
    'shirt': {'rgb': (212, 200, 176), 'pat': 'cloth'},
    'pants': {'rgb': (60, 46, 38), 'pat': 'cloth'},
    'boot': {'rgb': (34, 26, 24), 'pat': 'flat', 'var': 0.08},
    'belt': {'rgb': (66, 42, 26), 'pat': 'wood'},
    'gold': {'rgb': (214, 172, 66), 'pat': 'metal'},
    'hat': {'rgb': (26, 22, 26), 'pat': 'cloth', 'trim': (200, 162, 72), 'trimTop': False},
    'brim': {'rgb': (30, 26, 30), 'pat': 'cloth'},
    'feather': {'rgb': (186, 38, 36), 'pat': 'hair'},
    'chrome': {'rgb': (152, 160, 172), 'pat': 'metal', 'line': (90, 205, 255)},
    'chrome_dark': {'rgb': (88, 94, 106), 'pat': 'metal'},
    'cyan': {'rgb': (90, 215, 255), 'pat': 'flat', 'glow': True, 'var': 0.05},
    'gunmetal': {'rgb': (58, 60, 66), 'pat': 'metal'},
    'blade': {'rgb': (24, 22, 30), 'pat': 'metal'},
    'blade_edge': {'rgb': (196, 198, 210), 'pat': 'flat', 'var': 0.06},
    'glass': {'rgb': (44, 112, 60), 'pat': 'flat', 'var': 0.2},
    'cork': {'rgb': (150, 110, 70), 'pat': 'wood'},
}
CAP_P2 = {'blade_edge': {'rgb': (255, 52, 40), 'pat': 'flat', 'glow': True, 'var': 0.05},
          'blade': {'rgb': (22, 18, 26), 'pat': 'metal', 'seam': (255, 40, 40), 'seamDensity': 0.04},
          'coat': {'rgb': (112, 20, 30), 'pat': 'cloth', 'trim': (255, 120, 60), 'var': 0.14, 'seam': (255, 90, 40), 'seamDensity': 0.008}}

def cap_face(p2):
    def f(tp, gp, u, v, w, h, face, rnd, mats):
        sk = mats['skin']['rgb']
        dark, white, scar = (30, 22, 20), (230, 224, 214), (226, 170, 150)
        # brows, eyes: his right eye (image left) is a narrow dark eye; his left is under the patch (p2: the red optic)
        rect(tp, gp, u, v, frac(w, .14), frac(h, .30), frac(w, .42), frac(h, .30) + 1, (52, 40, 34))
        put(tp, gp, u + frac(w, .22), v + frac(h, .40), white); put(tp, gp, u + frac(w, .30), v + frac(h, .40), dark)
        if not p2:
            rect(tp, gp, u, v, frac(w, .56), frac(h, .30), frac(w, .86) + 1, frac(h, .50) + 1, (16, 14, 16))
            for i in range(w):                               # the strap, across the brow to the ear
                j = int(frac(h, .30) - (i - frac(w, .56)) * 0.35) if i < frac(w, .56) else frac(h, .32)
                if 0 <= j < h and (i < frac(w, .56) or i > frac(w, .86)): put(tp, gp, u + i, v + j, (16, 14, 16))
        else:
            rect(tp, gp, u, v, frac(w, .56), frac(h, .32), frac(w, .86) + 1, frac(h, .50) + 1, (40, 30, 34))
            put(tp, gp, u + frac(w, .66), v + frac(h, .40), (255, 40, 30), True); put(tp, gp, u + frac(w, .74), v + frac(h, .40), (255, 90, 60), True)
            put(tp, gp, u + frac(w, .70), v + frac(h, .44), (200, 20, 20), True)
            for k in range(3): put(tp, gp, u + frac(w, .60) + k, v + frac(h, .52) + k, (255, 60, 40), True)
        # the scars: one down over the right eye, one across the nose and cheek
        for k in range(4): put(tp, gp, u + frac(w, .26) + (k % 2), v + frac(h, .22) + k * 2 // 1 % h, scar)
        for k in range(5): put(tp, gp, u + frac(w, .38) + k, v + frac(h, .56) + k // 2, scar)
        put(tp, gp, u + frac(w, .50), v + frac(h, .52), shade(sk, 0.75))           # the nose
        rect(tp, gp, u, v, frac(w, .36), frac(h, .76), frac(w, .66), frac(h, .76) + 1, (70, 30, 26))   # a crooked grin
        put(tp, gp, u + frac(w, .58), v + frac(h, .76), (230, 190, 80))           # the gold tooth
    return f

def coat_front(tp, gp, u, v, w, h, face, rnd, mats):
    sh = mats['shirt']['rgb']
    for i in range(frac(w, .36), frac(w, .64) + 1):
        for j in range(0, h):
            c = sh if rnd.random() > 0.08 else (150, 110, 70)
            put(tp, gp, u + i, v + j, shade(c, 0.9 + rnd.random() * 0.12))
    for j in range(h):                                     # the lapels, gold-edged
        put(tp, gp, u + frac(w, .34), v + j, (200, 162, 72)); put(tp, gp, u + frac(w, .66), v + j, (200, 162, 72))
    for k in range(min(w, h)):                             # a bandolier across the chest
        i, j = frac(w, .15) + k, frac(h, .10) + k
        if 0 <= i < w and 0 <= j < h: put(tp, gp, u + i, v + j, (54, 34, 22));
        if 0 <= i + 1 < w and 0 <= j < h: put(tp, gp, u + i + 1, v + j, (64, 40, 26))

def buckle(tp, gp, u, v, w, h, face, rnd, mats):
    rect(tp, gp, u, v, frac(w, .40), 0, frac(w, .60) + 1, h, (222, 182, 70))

def skull(tp, gp, u, v, w, h, face, rnd, mats):
    cx, cy = w // 2, h // 2
    for (dx, dy) in ((-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (0, 0), (-1, 1), (1, 1), (0, 1)):
        put(tp, gp, u + cx + dx, v + cy + dy - 1, (224, 220, 206))
    put(tp, gp, u + cx - 1, v + cy - 1, (20, 18, 20)); put(tp, gp, u + cx + 1, v + cy - 1, (20, 18, 20))
    for d in (-2, 2): put(tp, gp, u + cx + d, v + cy + 1, (224, 220, 206)); put(tp, gp, u + cx - d, v + cy + 2, (224, 220, 206))

def captain():
    m = Model('drunken_captain', 1.0, CAP_MATS, vb=(3, 4))
    m.bone('root', None, (0, 0, 0))
    m.bone('body', 'root', (0, 14, 0))
    m.cube('body', (-5, 14, -3), (10, 15, 6), 'coat', detail={'north': 'coat_front'})
    m.cube('body', (-5.3, 14, -3.3), (10.6, 2.2, 6.6), 'belt', detail={'north': 'buckle'})
    m.cube('body', (-5, 26.5, 2.8), (10, 4.5, 1.2), 'coat')                       # the high collar
    for sd in (-1, 1):
        m.cube('body', (sd * 6.4 - 2.4, 28.2, -2.6), (4.8, 1.4, 5.2), 'gold')    # epaulettes
        for k in range(3): m.cube('body', (sd * 6.4 - 2.2 + k * 1.6, 26.4, -2.6), (0.6, 1.8, 0.6), 'gold')
    m.bone('bottle', 'body', (3.6, 14, -3.4))
    m.cube('bottle', (2.8, 10.4, -4.6), (1.6, 3.6, 1.6), 'glass'); m.cube('bottle', (3.1, 14.0, -4.3), (1.0, 1.0, 1.0), 'cork')
    for sd, nm in ((-1, 'cape_r'), (1, 'cape_l')):
        m.bone(nm, 'body', (sd * 2.5, 15, 3))
        m.cube(nm, (sd * 2.5 - 2.5, 1.5, 3), (5, 13.5, 0.9), 'coat_tail')
    m.bone('head', 'body', (0, 29, 0))
    m.cube('head', (-4.5, 29, -4.5), (9, 9, 9), {'*': 'skin', 'south': 'hair', 'up': 'hair'}, detail={'north': 'face'})
    m.cube('head', (-4.8, 26, 3.6), (9.6, 7, 2.2), 'hair')
    m.cube('head', (-4, 27.4, -5.4), (8, 4.6, 2), 'beard')
    m.bone('hat', 'head', (0, 38, 0))
    m.cube('hat', (-4.9, 37.6, -4.9), (9.8, 4.6, 9.8), 'hat', detail={'north': 'skull'})
    m.cube('hat', (-7.6, 37.2, -7.6), (15.2, 1.0, 15.2), 'brim', rotation=(0, 45, 0), pivot=(0, 37.6, 0))
    for r in (0, 120, 240):                                # three upturned flaps: the tricorn
        m.cube('hat', (-5.5, 37.8, -8.4), (11, 3.2, 0.9), 'brim', rotation=(-16, r + 60, 0), pivot=(0, 37.8, 0))
    m.cube('hat', (3.4, 40.5, 1.5), (1, 7, 2.4), 'feather', rotation=(-24, 0, -12), pivot=(3.9, 40.5, 2.7))
    # the sword arm (right, -x): a coat sleeve, a gold cuff, the cutlass
    m.bone('right_arm', 'body', (-6.6, 27.6, 0))
    m.cube('right_arm', (-8.7, 20.4, -2.1), (4.2, 8.4, 4.2), 'coat')
    m.bone('right_forearm', 'right_arm', (-6.6, 20.4, 0))
    m.cube('right_forearm', (-8.6, 14, -2), (4, 6.6, 4), 'coat'); m.cube('right_forearm', (-8.8, 14, -2.2), (4.4, 1.4, 4.4), 'gold')
    m.cube('right_forearm', (-8.4, 10.8, -1.8), (3.6, 3.2, 3.6), 'hand')
    m.bone('sword', 'right_forearm', (-6.6, 12.2, 0))
    m.cube('sword', (-7.1, 11.7, -4.6), (1, 1.1, 4.4), 'belt')                    # the grip
    m.cube('sword', (-8.7, 11.2, -5.4), (4.2, 2.0, 0.9), 'gold')                  # the guard
    m.cube('sword', (-7.0, 11.0, -27.2), (0.8, 2.6, 21.8), {'*': 'blade', 'down': 'blade_edge'})
    m.cube('sword', (-7.05, 10.6, -27.2), (0.9, 0.5, 21.8), 'blade_edge')         # the edge, under the blade
    # the chrome arm (left, +x): a coat sleeve, then chrome; a pistol barrel on the forearm, a glowing wrist ring
    m.bone('left_arm', 'body', (6.6, 27.6, 0))
    m.cube('left_arm', (4.5, 20.4, -2.1), (4.2, 8.4, 4.2), 'coat')
    m.bone('left_forearm', 'left_arm', (6.6, 20.4, 0))
    m.cube('left_forearm', (4.7, 14, -1.9), (3.8, 6.6, 3.8), 'chrome')
    m.cube('left_forearm', (4.5, 14.6, -2.1), (4.2, 0.8, 4.2), 'cyan'); m.cube('left_forearm', (4.5, 19.2, -2.1), (4.2, 0.8, 4.2), 'cyan')
    m.cube('left_forearm', (4.8, 10.8, -1.8), (3.6, 3.2, 3.6), 'chrome_dark')
    m.cube('left_forearm', (6.0, 18.0, -6.4), (1.3, 1.3, 6.0), 'gunmetal')
    m.cube('left_forearm', (6.25, 18.25, -6.6), (0.8, 0.8, 0.3), 'cyan')
    for sd, nm in ((-1, 'right'), (1, 'left')):
        m.bone(nm + '_leg', 'body', (sd * 2.6, 14, 0))
        m.cube(nm + '_leg', (sd * 2.6 - 2.3, 7, -2.3), (4.6, 7, 4.6), 'pants')
        m.bone(nm + '_shin', nm + '_leg', (sd * 2.6, 7, 0))
        m.cube(nm + '_shin', (sd * 2.6 - 2.4, 0, -2.6), (4.8, 7.4, 5.0), 'boot')
        m.cube(nm + '_shin', (sd * 2.6 - 2.6, 6.4, -2.8), (5.2, 1.4, 5.4), 'boot')
    return m

def captain_anims():
    an = {}
    sway = {'body': {'rotation': ['math.sin(query.anim_time*70)*2', 0, 'math.sin(query.anim_time*45)*5']},
            'head': {'rotation': ['math.sin(query.anim_time*60)*4 + 4', 'math.sin(query.anim_time*30)*6', 'math.sin(query.anim_time*45)*-4']}}
    hold = {'right_arm': {'rotation': [-18, 0, 6]}, 'right_forearm': {'rotation': [-22, 0, 0]}}
    an['idle'] = {'loop': True, 'animation_length': 8.0, 'bones': dict(sway, **hold,
        left_arm={'rotation': ['math.sin(query.anim_time*45)*4', 0, -6]},
        cape_l={'rotation': ['math.sin(query.anim_time*60)*4 + 6', 0, 0]}, cape_r={'rotation': ['math.sin(query.anim_time*60 + 40)*4 + 6', 0, 0]})}
    an['walk'] = {'loop': True, 'animation_length': 1.4, 'bones': walk_cycle(1.4, 22, extra=dict(
        body={'rotation': [4, 'math.sin(query.anim_time*257)*4', 'math.sin(query.anim_time*128)*7']},   # a stagger
        right_arm={'rotation': kf([(0, [-10, 0, 8]), (0.7, [-26, 0, 8]), (1.4, [-10, 0, 8])])}, right_forearm={'rotation': [-20, 0, 0]},
        cape_l={'rotation': [16, 0, 0]}, cape_r={'rotation': [16, 0, 0]}))}
    an['run'] = {'loop': True, 'animation_length': 0.8, 'bones': walk_cycle(0.8, 38, extra=dict(
        body={'rotation': [14, 'math.sin(query.anim_time*450)*5', 'math.sin(query.anim_time*225)*6']},
        right_arm={'rotation': [30, 0, 20]}, right_forearm={'rotation': [-50, 0, 0]}, cape_l={'rotation': [38, 0, 0]}, cape_r={'rotation': [38, 0, 0]}))}
    an['attack'] = {'loop': False, 'animation_length': 0.7, 'bones': {
        'right_arm': {'rotation': kf([(0, [-18, 0, 6]), (0.2, [-150, 30, 20]), (0.42, [-30, -40, -10]), (0.7, [-18, 0, 6])])},
        'right_forearm': {'rotation': kf([(0, [-22, 0, 0]), (0.2, [-40, 0, 0]), (0.42, [0, 0, 0]), (0.7, [-22, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.2, [-6, 20, 0]), (0.42, [10, -25, 0]), (0.7, [0, 0, 0])])}}}
    an['combo'] = {'loop': True, 'animation_length': 0.9, 'bones': {
        'right_arm': {'rotation': kf([(0, [-140, 40, 20]), (0.15, [-20, -50, -10]), (0.3, [-90, -60, -50]), (0.45, [-80, 70, 40]), (0.6, [-160, 0, 0]), (0.75, [10, 0, 0]), (0.9, [-140, 40, 20])])},
        'right_forearm': {'rotation': [-10, 0, 0]},
        'body': {'rotation': kf([(0, [0, 25, 0]), (0.15, [8, -25, 0]), (0.45, [0, 30, 0]), (0.75, [16, 0, 0]), (0.9, [0, 25, 0])])},
        'left_arm': {'rotation': [-20, 0, -20]}}}
    an['iai'] = {'loop': False, 'animation_length': 1.4, 'bones': {
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.6, [10, 50, 0]), (0.8, [6, -60, 0]), (1.4, [0, 0, 0])]), 'position': kf([(0, [0, 0, 0]), (0.6, [0, -2.5, 0]), (0.8, [0, -1, -4]), (1.4, [0, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [-18, 0, 6]), (0.6, [10, 60, 70]), (0.8, [-90, -80, -30]), (1.4, [-18, 0, 6])])},
        'right_forearm': {'rotation': kf([(0, [-22, 0, 0]), (0.6, [-30, 0, 0]), (0.8, [0, 0, 0]), (1.4, [-22, 0, 0])])},
        'left_arm': {'rotation': kf([(0, [0, 0, 0]), (0.6, [-40, 0, -30]), (1.4, [0, 0, 0])])},
        'right_leg': {'rotation': kf([(0, [0, 0, 0]), (0.6, [-30, 0, 0]), (1.4, [0, 0, 0])])}, 'left_leg': {'rotation': kf([(0, [0, 0, 0]), (0.6, [24, 0, 0]), (1.4, [0, 0, 0])])}}}
    an['lunge'] = {'loop': True, 'animation_length': 0.5, 'bones': {
        'body': {'rotation': [32, 0, 'math.sin(query.anim_time*720)*8']},
        'right_arm': {'rotation': [-80, 0, 10]}, 'right_forearm': {'rotation': [0, 0, 0]}, 'left_arm': {'rotation': [40, 0, -30]},
        'right_leg': {'rotation': kf([(0, [-50, 0, 0]), (0.25, [40, 0, 0]), (0.5, [-50, 0, 0])])}, 'left_leg': {'rotation': kf([(0, [40, 0, 0]), (0.25, [-50, 0, 0]), (0.5, [40, 0, 0])])},
        'cape_l': {'rotation': [60, 0, 0]}, 'cape_r': {'rotation': [60, 0, 0]}}}
    an['whirl'] = {'loop': True, 'animation_length': 0.5, 'bones': {
        'root': {'rotation': [0, 'query.anim_time*1440', 0]}, 'right_arm': {'rotation': [-90, 0, 80]}, 'right_forearm': {'rotation': [0, 0, 0]},
        'left_arm': {'rotation': [-20, 0, -60]}, 'cape_l': {'rotation': [50, 0, 20]}, 'cape_r': {'rotation': [50, 0, -20]}, 'body': {'rotation': [6, 0, 0]}}}
    an['aim'] = {'loop': True, 'animation_length': 0.6, 'bones': dict(hold,
        left_arm={'rotation': kf([(0, [-88, -6, 0]), (0.1, [-100, -6, 0]), (0.3, [-88, -6, 0]), (0.6, [-88, -6, 0])])}, left_forearm={'rotation': [0, 0, 0]},
        body={'rotation': [0, 18, 0]}, head={'rotation': [0, -14, 0]})}
    an['grapple'] = {'loop': False, 'animation_length': 1.0, 'bones': dict(hold,
        left_arm={'rotation': kf([(0, [0, 0, 0]), (0.25, [-95, 0, 0]), (0.6, [-95, 0, 0]), (0.9, [-20, 0, 0]), (1.0, [0, 0, 0])])},
        left_forearm={'position': kf([(0, [0, 0, 0]), (0.25, [0, 0, 0]), (0.4, [0, -10, 0]), (0.6, [0, -10, 0]), (0.8, [0, 0, 0])])},
        body={'rotation': kf([(0, [0, 0, 0]), (0.25, [0, 20, 0]), (0.9, [0, -10, 0]), (1.0, [0, 0, 0])])})}
    an['conqueror'] = {'loop': True, 'animation_length': 1.2, 'bones': {
        'body': {'rotation': [-8, 0, 0]}, 'head': {'rotation': [-22, 0, 0]},
        'right_arm': {'rotation': [-10, 0, 40]}, 'right_forearm': {'rotation': [-10, 0, 0]},
        'left_arm': {'rotation': [-10, 0, -40]}, 'left_forearm': {'rotation': [-10, 0, 0]},
        'cape_l': {'rotation': ['math.sin(query.anim_time*900)*10 + 40', 0, 0]}, 'cape_r': {'rotation': ['math.sin(query.anim_time*900 + 60)*10 + 40', 0, 0]},
        'root': {'position': [0, 0, 0]}}}
    an['drink'] = {'loop': True, 'animation_length': 1.2, 'bones': dict(hold,
        left_arm={'rotation': [-150, 0, -30]}, left_forearm={'rotation': [-30, 0, 0]},
        head={'rotation': kf([(0, [-20, 0, 0]), (0.6, [-36, 0, 0]), (1.2, [-20, 0, 0])])}, body={'rotation': [-6, 0, 'math.sin(query.anim_time*300)*3']})}
    an['throw'] = {'loop': False, 'animation_length': 0.8, 'bones': dict(hold,
        left_arm={'rotation': kf([(0, [0, 0, 0]), (0.3, [-170, 0, -10]), (0.5, [-40, 0, 0]), (0.8, [0, 0, 0])])},
        body={'rotation': kf([(0, [0, 0, 0]), (0.3, [-8, -20, 0]), (0.5, [10, 15, 0]), (0.8, [0, 0, 0])])})}
    an['sleep'] = {'loop': True, 'animation_length': 4.0, 'bones': {
        'root': {'position': [0, -6.5, 0]},
        'right_leg': {'rotation': [-88, 12, 0]}, 'left_leg': {'rotation': [-86, -10, 0]}, 'right_shin': {'rotation': [70, 0, 0]}, 'left_shin': {'rotation': [74, 0, 0]},
        'body': {'rotation': kf([(0, [14, 0, 6]), (2, [17, 0, 6]), (4, [14, 0, 6])])},
        'head': {'rotation': kf([(0, [30, 10, 10]), (2, [36, 10, 12]), (4, [30, 10, 10])])},
        'right_arm': {'rotation': [8, 0, 12]}, 'right_forearm': {'rotation': [-10, 0, 0]},
        'left_arm': {'rotation': [-40, 0, -10]}, 'left_forearm': {'rotation': [-40, 0, 0]}, 'cape_l': {'rotation': [70, 0, 0]}, 'cape_r': {'rotation': [70, 0, 0]}}}
    an['wake'] = {'loop': False, 'animation_length': 2.0, 'bones': {
        'body': {'rotation': kf([(0, [10, 0, 0]), (0.8, [-14, 0, 0]), (1.4, [-4, 0, 8]), (2.0, [0, 0, 0])])},
        'head': {'rotation': kf([(0, [30, 0, 0]), (0.8, [-30, 0, 0]), (1.4, [-10, 0, 0]), (2.0, [0, 0, 0])])},
        'left_arm': {'rotation': kf([(0, [0, 0, 0]), (0.6, [-150, 0, -20]), (1.2, [-150, 0, -20]), (2.0, [0, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [0, 0, 0]), (1.0, [-170, 20, 30]), (1.6, [-40, -30, 0]), (2.0, [-18, 0, 6])])}}}
    an['kneel'] = {'loop': False, 'animation_length': 2.0, 'bones': {
        'root': {'position': kf([(0, [0, 0, 0]), (1.0, [0, -5, 0]), (2.0, [0, -5, 0])])},
        'right_leg': {'rotation': kf([(0, [0, 0, 0]), (1.0, [-80, 0, 0]), (2.0, [-80, 0, 0])])}, 'right_shin': {'rotation': kf([(0, [0, 0, 0]), (1.0, [80, 0, 0]), (2.0, [80, 0, 0])])},
        'left_leg': {'rotation': kf([(0, [0, 0, 0]), (1.0, [-10, 0, 0]), (2.0, [-10, 0, 0])])}, 'left_shin': {'rotation': kf([(0, [0, 0, 0]), (1.0, [90, 0, 0]), (2.0, [90, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (1.0, [24, 0, 0]), (2.0, [24, 0, 0])])}, 'head': {'rotation': [26, 0, 0]},
        'right_arm': {'rotation': [-50, 0, 0]}, 'right_forearm': {'rotation': [-30, 0, 0]}}}
    return an

# =========================================================================================== the Ruined Sorcerer
SOR_MATS = {
    'skin': {'rgb': (178, 176, 172), 'pat': 'skin', 'seam': (176, 96, 255), 'seamDensity': 0.012},
    'robe': {'rgb': (30, 22, 38), 'pat': 'cloth', 'trim': (116, 70, 168), 'rune': (160, 96, 255), 'var': 0.16},
    'robe_hem': {'rgb': (28, 20, 36), 'pat': 'cloth', 'trim': (116, 70, 168), 'ragged': 4, 'var': 0.18},
    'mantle': {'rgb': (22, 16, 28), 'pat': 'cloth', 'ragged': 3, 'var': 0.16},
    'hood': {'rgb': (24, 18, 30), 'pat': 'cloth', 'var': 0.14},
    'shadow': {'rgb': (8, 6, 10), 'pat': 'flat', 'var': 0.05},
    'sash': {'rgb': (92, 42, 126), 'pat': 'cloth'},
    'crown': {'rgb': (124, 112, 92), 'pat': 'metal'},
    'claw': {'rgb': (38, 34, 40), 'pat': 'flat'},
    'grip': {'rgb': (74, 32, 112), 'pat': 'cloth'},
    'tsuba': {'rgb': (150, 120, 50), 'pat': 'metal'},
    'katana': {'rgb': (194, 198, 210), 'pat': 'metal'},
    'katana_edge': {'rgb': (196, 120, 255), 'pat': 'flat', 'glow': True, 'var': 0.05},
    'sheath': {'rgb': (20, 18, 24), 'pat': 'wood', 'seam': (120, 60, 180), 'seamGlow': False, 'seamDensity': 0.06},
    'ring': {'rgb': (236, 196, 84), 'pat': 'flat', 'glow': True, 'var': 0.05},
    'rune_glow': {'rgb': (176, 104, 255), 'pat': 'flat', 'glow': True, 'var': 0.08},
    'venom': {'rgb': (96, 224, 92), 'pat': 'flat', 'glow': True, 'var': 0.1},
    'bone': {'rgb': (196, 190, 176), 'pat': 'bone'},
}
SOR_P2 = {
    'skin': {'rgb': (150, 168, 140), 'pat': 'skin', 'seam': (110, 240, 90), 'seamDensity': 0.03},
    'robe': {'rgb': (22, 30, 22), 'pat': 'cloth', 'trim': (90, 200, 80), 'rune': (110, 240, 90), 'var': 0.16},
    'robe_hem': {'rgb': (20, 28, 20), 'pat': 'cloth', 'trim': (90, 200, 80), 'ragged': 5, 'var': 0.18, 'seam': (110, 240, 90), 'seamDensity': 0.01},
    'sash': {'rgb': (40, 110, 40), 'pat': 'cloth'},
    'katana_edge': {'rgb': (120, 255, 100), 'pat': 'flat', 'glow': True, 'var': 0.05},
    'rune_glow': {'rgb': (110, 250, 90), 'pat': 'flat', 'glow': True, 'var': 0.08},
}

def sor_face(p2):
    eye = (120, 255, 100) if p2 else (190, 110, 255)
    def f(tp, gp, u, v, w, h, face, rnd, mats):
        sk = mats['skin']['rgb']
        for (x0, x1) in ((.14, .42), (.58, .86)):              # hollow sockets, a burning pupil in each
            rect(tp, gp, u, v, frac(w, x0), frac(h, .30), frac(w, x1) + 1, frac(h, .48) + 1, (14, 10, 18))
            put(tp, gp, u + frac(w, (x0 + x1) / 2), v + frac(h, .40), eye, True)
            put(tp, gp, u + frac(w, (x0 + x1) / 2), v + frac(h, .56), shade(eye, 0.7), True)   # a tear of light
        for j in range(frac(h, .58), frac(h, .80)):           # sunken cheeks
            put(tp, gp, u + frac(w, .12), v + j, shade(sk, 0.62)); put(tp, gp, u + frac(w, .88), v + j, shade(sk, 0.62))
        rect(tp, gp, u, v, frac(w, .32), frac(h, .80), frac(w, .70) + 1, frac(h, .80) + 1, (40, 20, 40))
        for x in (frac(w, .26), frac(w, .74)):               # the marks at the corners of his mouth
            put(tp, gp, u + x, v + frac(h, .80), eye, True); put(tp, gp, u + x, v + frac(h, .86), shade(eye, 0.6), True)
        for k in range(3): put(tp, gp, u + frac(w, .50) + (k % 2), v + frac(h, .06) + k * 2, eye, True)   # a crack down the brow
    return f

def robe_front(tp, gp, u, v, w, h, face, rnd, mats):
    rn = mats['rune_glow']['rgb']
    for j in range(h):
        put(tp, gp, u + w // 2, v + j, shade(mats['sash']['rgb'], 0.9))
        if j % 3 == 1: put(tp, gp, u + w // 2, v + j, rn, True)
    cx, cy = w // 2, frac(h, .28)                              # a ring sigil on the chest
    for a in range(0, 360, 45):
        put(tp, gp, u + cx + int(round(math.cos(math.radians(a)) * 2)), v + cy + int(round(math.sin(math.radians(a)) * 2)), rn, True)

def venom_hand(tp, gp, u, v, w, h, face, rnd, mats):
    vn = mats['venom']['rgb']
    for i in range(w):
        for j in range(h // 2, h):
            if rnd.random() < 0.45: put(tp, gp, u + i, v + j, vn, True)

def sorcerer():
    m = Model('ruined_sorcerer', 1.0, SOR_MATS, vb=(3, 4))
    m.bone('root', None, (0, 0, 0))
    m.bone('body', 'root', (0, 15, 0))
    m.cube('body', (-4, 15, -2.6), (8, 15, 5.2), 'robe', detail={'north': 'robe_front'})
    m.cube('body', (-4.4, 15, -2.9), (8.8, 2, 5.8), 'sash')
    m.bone('mantle', 'body', (0, 30, 0))
    m.cube('mantle', (-6.2, 24.5, -3.4), (12.4, 6, 6.8), 'mantle')
    for nm, piv, org, size in (('skirt_f', (0, 15, -2.6), (-4.6, 0.4, -3.4), (9.2, 14.6, 0.8)), ('skirt_b', (0, 15, 2.6), (-5, -0.4, 2.6), (10, 15.4, 0.9)),
                               ('skirt_r', (-4, 15, 0), (-5.2, 0.6, -3), (0.8, 14.4, 6)), ('skirt_l', (4, 15, 0), (4.4, 0.6, -3), (0.8, 14.4, 6))):
        m.bone(nm, 'body', piv); m.cube(nm, org, size, 'robe_hem')
    m.bone('sheath', 'body', (4.6, 15.5, 0))
    m.cube('sheath', (4.4, 14.6, -2.6), (1.2, 1.6, 15), 'sheath', rotation=(-28, 0, 0), pivot=(5, 15.4, 0))
    m.bone('head', 'body', (0, 30, 0))
    m.cube('head', (-3.6, 30.2, -3.6), (7.2, 8, 7.2), 'skin', detail={'north': 'face'})
    m.cube('head', (-5, 38.2, -5.2), (10, 1.8, 10.4), 'hood')                     # the hood: top, back, sides, the brow
    m.cube('head', (-5, 29.4, 3.4), (10, 10.6, 1.6), 'hood')
    m.cube('head', (-5, 29.4, -5.2), (1.4, 10.6, 8.6), 'hood'); m.cube('head', (3.6, 29.4, -5.2), (1.4, 10.6, 8.6), 'hood')
    m.cube('head', (-5, 37.0, -5.8), (10, 1.4, 1.4), 'hood')
    m.cube('head', (-3.6, 37.0, -3.7), (7.2, 1.0, 0.4), 'shadow')
    for k, (x, z, hh) in enumerate(((-3.6, -3.6, 3.2), (-1.0, -4.2, 2.2), (1.6, -3.8, 3.6), (3.2, -1.0, 2.4), (-3.8, 1.4, 1.6), (0.6, 3.2, 2.8))):
        m.cube('head', (x - 0.6, 39.8, z - 0.6), (1.2, hh, 1.2), 'crown', rotation=(0, 0, (-1) ** k * 8), pivot=(x, 39.8, z))
    m.cube('head', (-4.2, 39.8, -4.6), (8.4, 0.9, 8.8), 'crown')
    # the katana arm (right, -x)
    m.bone('right_arm', 'body', (-5.2, 28.6, 0))
    m.cube('right_arm', (-7, 20.6, -1.8), (3.6, 8.4, 3.6), 'robe')
    m.bone('right_forearm', 'right_arm', (-5.2, 20.6, 0))
    m.cube('right_forearm', (-7.5, 13.2, -2.4), (4.6, 7.6, 4.6), 'robe_hem')
    m.cube('right_forearm', (-6.6, 10.4, -1.4), (2.8, 3.2, 2.8), 'skin')
    for k in range(3): m.cube('right_forearm', (-6.4 + k * 1.0, 8.2, -1.6), (0.5, 2.4, 0.5), 'claw')
    m.bone('katana', 'right_forearm', (-5.2, 11.6, 0))
    m.cube('katana', (-5.75, 11.1, -4.8), (1, 1.2, 4.2), 'grip')
    m.cube('katana', (-6.6, 10.8, -5.4), (2.8, 1.8, 0.6), 'tsuba')
    m.cube('katana', (-5.6, 11.2, -25.2), (0.7, 1.3, 19.8), {'*': 'katana', 'down': 'katana_edge'})
    m.cube('katana', (-5.62, 10.8, -25.2), (0.74, 0.4, 19.8), 'katana_edge')
    # the ring hand (left, +x): venom pooling in the palm, the gold ring
    m.bone('left_arm', 'body', (5.2, 28.6, 0))
    m.cube('left_arm', (3.4, 20.6, -1.8), (3.6, 8.4, 3.6), 'robe')
    m.bone('left_forearm', 'left_arm', (5.2, 20.6, 0))
    m.cube('left_forearm', (2.9, 13.2, -2.4), (4.6, 7.6, 4.6), 'robe_hem')
    m.cube('left_forearm', (3.8, 10.4, -1.4), (2.8, 3.2, 2.8), 'skin', detail={'north': 'venom_hand', 'west': 'venom_hand', 'down': 'venom_hand'})
    for k in range(3): m.cube('left_forearm', (4.0 + k * 1.0, 8.2, -1.6), (0.5, 2.4, 0.5), 'claw')
    m.cube('left_forearm', (5.2, 9.6, -1.8), (1.0, 0.7, 1.0), 'ring', inflate=0.15)
    m.cube('left_forearm', (4.6, 6.0, -0.8), (0.5, 2.2, 0.5), 'venom'); m.cube('left_forearm', (5.8, 4.6, -0.4), (0.4, 1.4, 0.4), 'venom')
    for sd, nm in ((-1, 'right'), (1, 'left')):
        m.bone(nm + '_leg', 'body', (sd * 2.0, 15, 0))
        m.cube(nm + '_leg', (sd * 2.0 - 1.5, 7.5, -1.5), (3, 7.5, 3), 'hood')
        m.bone(nm + '_shin', nm + '_leg', (sd * 2.0, 7.5, 0))
        m.cube(nm + '_shin', (sd * 2.0 - 1.4, 0, -1.4), (2.8, 7.5, 2.8), 'bone')
    m.bone('orbit', 'root', (0, 22, 0))
    for k in range(5):
        a = k * 72
        x, z = math.cos(math.radians(a)) * 10, math.sin(math.radians(a)) * 10
        m.cube('orbit', (x - 0.8, 22 + (k % 2) * 6, z - 0.8), (1.6, 1.6, 0.3), 'rune_glow', rotation=(0, -a + 90, 0), pivot=(x, 22, z))
    return m

def sorcerer_anims():
    an = {}
    float_ = {'root': {'position': [0, 'math.sin(query.anim_time*90)*0.8 + 1.0', 0]}, 'orbit': {'rotation': [0, 'query.anim_time*60', 0]}}
    robes = {'skirt_f': {'rotation': ['math.sin(query.anim_time*80)*4 - 3', 0, 0]}, 'skirt_b': {'rotation': ['math.sin(query.anim_time*80 + 50)*4 + 4', 0, 0]},
             'skirt_r': {'rotation': [0, 0, 'math.sin(query.anim_time*70)*3 - 3']}, 'skirt_l': {'rotation': [0, 0, 'math.sin(query.anim_time*70 + 40)*3 + 3']},
             'mantle': {'rotation': ['math.sin(query.anim_time*60)*2', 0, 0]}}
    hold = {'right_arm': {'rotation': [-12, 0, 6]}, 'right_forearm': {'rotation': [-26, 0, 0]}}
    an['idle'] = {'loop': True, 'animation_length': 12.0, 'bones': dict(float_, **robes, **hold,
        left_arm={'rotation': ['math.sin(query.anim_time*45)*4 - 6', 0, -6]}, left_forearm={'rotation': [-20, 0, 0]},
        head={'rotation': ['math.sin(query.anim_time*30)*3 + 6', 'math.sin(query.anim_time*20)*8', 0]})}
    an['walk'] = {'loop': True, 'animation_length': 2.0, 'bones': dict(walk_cycle(2.0, 14, arms=None), **float_, **hold,
        skirt_f={'rotation': kf([(0, [-14, 0, 0]), (1, [6, 0, 0]), (2, [-14, 0, 0])])}, skirt_b={'rotation': [12, 0, 0]},
        body={'rotation': [8, 0, 0]}, left_arm={'rotation': [-10, 0, -8]})}
    an['run'] = {'loop': True, 'animation_length': 1.0, 'bones': dict(walk_cycle(1.0, 26, arms=None), **float_,
        body={'rotation': [22, 0, 0]}, skirt_f={'rotation': [-30, 0, 0]}, skirt_b={'rotation': [34, 0, 0]}, mantle={'rotation': [20, 0, 0]},
        right_arm={'rotation': [40, 0, 14]}, right_forearm={'rotation': [-30, 0, 0]}, left_arm={'rotation': [40, 0, -14]})}
    an['attack'] = {'loop': False, 'animation_length': 0.8, 'bones': dict(float_, **{
        'right_arm': {'rotation': kf([(0, [-12, 0, 6]), (0.25, [-160, 40, 30]), (0.45, [-20, -50, -20]), (0.8, [-12, 0, 6])])},
        'right_forearm': {'rotation': kf([(0, [-26, 0, 0]), (0.25, [-30, 0, 0]), (0.45, [0, 0, 0]), (0.8, [-26, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.25, [-8, 25, 0]), (0.45, [12, -25, 0]), (0.8, [0, 0, 0])])}})}
    an['cast'] = {'loop': False, 'animation_length': 1.0, 'bones': dict(float_, **robes, **hold, **{
        'left_arm': {'rotation': kf([(0, [0, 0, 0]), (0.3, [-130, 0, -10]), (0.55, [-95, 0, 0]), (1.0, [0, 0, 0])])},
        'left_forearm': {'rotation': kf([(0, [-20, 0, 0]), (0.3, [-10, 0, 0]), (1.0, [-20, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.3, [-6, 0, 0]), (0.55, [8, 0, 0]), (1.0, [0, 0, 0])])}})}
    an['channel'] = {'loop': True, 'animation_length': 2.0, 'bones': dict(robes, **{
        'root': {'position': [0, 'math.sin(query.anim_time*180)*0.6 + 3.5', 0]}, 'orbit': {'rotation': [0, 'query.anim_time*300', 0]},
        'right_arm': {'rotation': [-150, 0, 26]}, 'right_forearm': {'rotation': [-10, 0, 0]},
        'left_arm': {'rotation': [-150, 0, -26]}, 'left_forearm': {'rotation': [-10, 0, 0]},
        'head': {'rotation': [-24, 0, 0]}, 'body': {'rotation': [-6, 0, 0]}})}
    an['summon'] = {'loop': True, 'animation_length': 1.6, 'bones': dict(robes, **{
        'root': {'position': [0, 'math.sin(query.anim_time*225)*0.6 + 2', 0]}, 'orbit': {'rotation': [0, 'query.anim_time*200', 0]},
        'right_arm': {'rotation': [-40, 0, 70]}, 'left_arm': {'rotation': [-40, 0, -70]}, 'right_forearm': {'rotation': [-30, 0, 0]}, 'left_forearm': {'rotation': [-30, 0, 0]},
        'head': {'rotation': kf([(0, [-10, 0, 0]), (0.8, [-30, 0, 0]), (1.6, [-10, 0, 0])])}})}
    an['speech'] = {'loop': False, 'animation_length': 1.2, 'bones': dict(float_, **hold, **{
        'head': {'rotation': kf([(0, [0, 0, 0]), (0.3, [14, 0, 0]), (0.5, [-18, 0, 0]), (1.2, [0, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.3, [-4, 0, 0]), (0.5, [14, 0, 0]), (1.2, [0, 0, 0])])},
        'left_arm': {'rotation': kf([(0, [0, 0, 0]), (0.3, [-60, 0, -40]), (0.5, [-80, 0, 20]), (1.2, [0, 0, 0])])}})}
    an['drain'] = {'loop': True, 'animation_length': 1.0, 'bones': dict(float_, **hold, **{
        'left_arm': {'rotation': ['math.sin(query.anim_time*720)*3 - 88', 0, 0]}, 'left_forearm': {'rotation': [0, 0, 0]},
        'body': {'rotation': [-4, 14, 0]}, 'head': {'rotation': [-6, -10, 0]}})}
    an['blink'] = {'loop': True, 'animation_length': 0.5, 'bones': {
        'root': {'position': [0, -12, 0]}, 'body': {'rotation': [30, 0, 0]}, 'orbit': {'rotation': [0, 'query.anim_time*900', 0]},
        'right_arm': {'rotation': [50, 0, 30]}, 'left_arm': {'rotation': [50, 0, -30]}}}
    an['mimic'] = {'loop': False, 'animation_length': 0.9, 'bones': dict(float_, **{
        'right_arm': {'rotation': kf([(0, [-12, 0, 6]), (0.35, [-100, 0, 60]), (0.55, [-80, -80, -10]), (0.9, [-12, 0, 6])])},
        'left_arm': {'rotation': kf([(0, [0, 0, 0]), (0.35, [-90, 0, -30]), (0.9, [0, 0, 0])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.35, [0, 30, 0]), (0.55, [10, -30, 0]), (0.9, [0, 0, 0])])}})}
    an['heal'] = {'loop': True, 'animation_length': 2.0, 'bones': dict(robes, **{
        'root': {'position': [0, 'math.sin(query.anim_time*180)*0.4 + 2', 0]}, 'orbit': {'rotation': [0, 'query.anim_time*-120', 0]},
        'right_arm': {'rotation': [-30, -30, 0]}, 'left_arm': {'rotation': [-30, 30, 0]}, 'right_forearm': {'rotation': [-80, 0, 0]}, 'left_forearm': {'rotation': [-80, 0, 0]},
        'head': {'rotation': [18, 0, 0]}})}
    an['rise'] = {'loop': False, 'animation_length': 2.4, 'bones': {
        'root': {'position': kf([(0, [0, -40, 0]), (1.4, [0, -4, 0]), (2.0, [0, 2, 0]), (2.4, [0, 1, 0])])},
        'head': {'rotation': kf([(0, [40, 0, 0]), (1.6, [30, 0, 0]), (2.0, [-20, 0, 0]), (2.4, [0, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [-170, 0, 10]), (1.6, [-170, 0, 10]), (2.4, [-12, 0, 6])])},
        'left_arm': {'rotation': kf([(0, [-170, 0, -10]), (1.6, [-170, 0, -10]), (2.4, [0, 0, 0])])}}}
    an['lunge'] = {'loop': False, 'animation_length': 0.7, 'bones': dict(float_, **{
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.2, [30, 0, 0]), (0.7, [0, 0, 0])])},
        'right_arm': {'rotation': kf([(0, [-12, 0, 6]), (0.2, [-90, 0, 0]), (0.7, [-12, 0, 6])])}, 'right_forearm': {'rotation': [0, 0, 0]},
        'skirt_f': {'rotation': [-30, 0, 0]}, 'skirt_b': {'rotation': [40, 0, 0]}})}
    an['kneel'] = {'loop': False, 'animation_length': 2.0, 'bones': {
        'root': {'position': kf([(0, [0, 0, 0]), (1.2, [0, -6, 0]), (2.0, [0, -6, 0])])}, 'orbit': {'rotation': [0, 0, 0], 'position': [0, -20, 0]},
        'body': {'rotation': kf([(0, [0, 0, 0]), (1.2, [30, 0, 0]), (2.0, [30, 0, 0])])}, 'head': {'rotation': [30, 0, 0]},
        'right_arm': {'rotation': [-20, 0, 10]}, 'left_arm': {'rotation': [-20, 0, -10]}}}
    return an

# =========================================================================================== the Bride
BRIDE_MATS = {
    'skin': {'rgb': (190, 190, 198), 'pat': 'skin', 'seam': (40, 26, 52), 'seamGlow': False, 'seamDensity': 0.06},
    'shroud': {'rgb': (128, 122, 132), 'pat': 'cloth', 'ragged': 5, 'var': 0.2, 'seam': (60, 50, 66), 'seamGlow': False, 'seamDensity': 0.03},
    'shroud_body': {'rgb': (104, 98, 110), 'pat': 'cloth', 'var': 0.16},
    'hair': {'rgb': (14, 12, 18), 'pat': 'hair', 'ragged': 4},
    'hair_top': {'rgb': (14, 12, 18), 'pat': 'hair'},
    'veil': {'rgb': (238, 236, 232), 'pat': 'cloth', 'ragged': 6, 'raggedEdge': 2, 'var': 0.1},
    'ring': {'rgb': (255, 214, 116), 'pat': 'flat', 'glow': True, 'var': 0.06},
    'claw': {'rgb': (18, 16, 22), 'pat': 'flat'},
    'mouth': {'rgb': (70, 10, 24), 'pat': 'flat', 'var': 0.2},
}

def bride_face(tp, gp, u, v, w, h, face, rnd, mats):
    white = (255, 255, 250)
    for (x0, x1) in ((.16, .40), (.60, .84)):                  # great empty eyes, light pouring from them
        rect(tp, gp, u, v, frac(w, x0), frac(h, .26), frac(w, x1) + 1, frac(h, .48) + 1, (12, 10, 16))
        rect(tp, gp, u, v, frac(w, x0) + 1, frac(h, .30), frac(w, x1), frac(h, .44), white, True, w, h)
        for j in range(frac(h, .48), frac(h, .80)):           # black tears
            if rnd.random() < 0.8: put(tp, gp, u + frac(w, (x0 + x1) / 2), v + j, (20, 14, 26))
    put(tp, gp, u + frac(w, .46), v + frac(h, .62), (90, 80, 90)); put(tp, gp, u + frac(w, .54), v + frac(h, .62), (90, 80, 90))
    for i in range(frac(w, .08), frac(w, .92) + 1):            # the corners of the mouth, cut too wide
        put(tp, gp, u + i, v + h - 1, (70, 10, 24))
        if i % 2 == 0: put(tp, gp, u + i, v + h - 2, (236, 232, 220))

def bride_jaw(tp, gp, u, v, w, h, face, rnd, mats):
    for i in range(w):
        put(tp, gp, u + i, v, (70, 10, 24))
        if i % 2 == 0: put(tp, gp, u + i, v + 1, (236, 232, 220))

def ribs(tp, gp, u, v, w, h, face, rnd, mats):
    for j in range(frac(h, .30), frac(h, .80), 3):
        for i in range(frac(w, .15), frac(w, .85)):
            if abs(i - w / 2) > 1: put(tp, gp, u + i, v + j, (150, 148, 156))

def bride():
    m = Model('ruined_bride', 1.0, BRIDE_MATS, vb=(5, 7))
    m.bone('root', None, (0, 0, 0))
    m.bone('body', 'root', (0, 40, 0))
    m.cube('body', (-8, 40, -5), (16, 26, 10), {'*': 'shroud_body', 'north': 'skin'}, detail={'north': 'ribs'})
    m.cube('body', (-10, 60, -6), (20, 6, 12), 'shroud')                          # the shoulders of the shroud
    m.bone('tail', 'body', (0, 40, 0)); m.cube('tail', (-9, 22, -6), (18, 18, 12), 'shroud')
    m.bone('tail2', 'tail', (0, 22, 0)); m.cube('tail2', (-7, 8, -4), (14, 14, 8), 'shroud')
    m.bone('tail3', 'tail2', (0, 8, 0)); m.cube('tail3', (-4.5, -2, -2.5), (9, 10, 5), 'shroud')
    m.bone('head', 'body', (0, 66, 0))
    m.cube('head', (-6.5, 67, -6.5), (13, 14, 13), 'skin', detail={'north': 'face'})
    m.cube('head', (-7, 80.8, -7), (14, 2.2, 14), 'hair_top')
    m.cube('head', (-7.6, 44, 5.4), (15.2, 37, 3), 'hair')
    m.cube('head', (-7.8, 52, -5.4), (1.4, 29, 11), 'hair'); m.cube('head', (6.4, 52, -5.4), (1.4, 29, 11), 'hair')
    m.cube('head', (-8.2, 46, 8.4), (16.4, 36, 0.6), 'veil')
    m.cube('head', (-7.0, 54, -7.4), (2.6, 26, 0.9), 'hair'); m.cube('head', (4.4, 54, -7.4), (2.6, 26, 0.9), 'hair')   # strands over the face
    m.bone('jaw', 'head', (0, 68, -2))
    m.cube('jaw', (-6, 62.4, -7.2), (12, 5, 8), {'*': 'skin', 'up': 'mouth'}, detail={'north': 'jaw'})
    m.bone('halo', 'head', (0, 84, 4))
    for k in range(12):
        a = math.radians(k * 30)
        m.cube('halo', (math.cos(a) * 8 - 1, 84 + math.sin(a) * 8 - 1, 10.0), (2, 2, 1), 'ring')
    for sd, nm in ((-1, 'right'), (1, 'left')):
        m.bone(nm + '_arm', 'body', (sd * 9.5, 62, 0))
        m.cube(nm + '_arm', (sd * 9.5 - 2.5, 44, -2.5), (5, 18, 5), 'skin')
        m.bone(nm + '_forearm', nm + '_arm', (sd * 9.5, 44, 0))
        m.cube(nm + '_forearm', (sd * 9.5 - 2.2, 26, -2.2), (4.4, 18, 4.4), 'skin')
        m.cube(nm + '_forearm', (sd * 9.5 - 3, 18, -3.5), (6, 8, 7), 'skin')
        for k in range(4): m.cube(nm + '_forearm', (sd * 9.5 - 2.6 + k * 1.6, 9.5, -3.2), (1, 8.5, 1), 'claw')
    return m

def bride_anims():
    an = {}
    flo = {'root': {'position': [0, 'math.sin(query.anim_time*60)*2', 0]},
           'tail': {'rotation': ['math.sin(query.anim_time*70)*6', 0, 'math.sin(query.anim_time*50)*4']},
           'tail2': {'rotation': ['math.sin(query.anim_time*70 + 50)*9', 0, 'math.sin(query.anim_time*50 + 40)*6']},
           'tail3': {'rotation': ['math.sin(query.anim_time*70 + 100)*12', 0, 'math.sin(query.anim_time*50 + 80)*9']},
           'halo': {'rotation': [0, 0, 'query.anim_time*30']}}
    arms_idle = {'right_arm': {'rotation': ['math.sin(query.anim_time*40)*6 - 16', 0, 24]}, 'left_arm': {'rotation': ['math.sin(query.anim_time*40 + 90)*6 - 16', 0, -24]},
                 'right_forearm': {'rotation': [-38, 0, 0]}, 'left_forearm': {'rotation': [-38, 0, 0]},
                 'head': {'rotation': ['math.sin(query.anim_time*25)*4 + 8', 'math.sin(query.anim_time*15)*10', 'math.sin(query.anim_time*20)*6']},
                 'jaw': {'rotation': ['math.sin(query.anim_time*30)*5 + 14', 0, 0]}}
    an['idle'] = {'loop': True, 'animation_length': 12.0, 'bones': dict(flo, **arms_idle)}
    an['walk'] = {'loop': True, 'animation_length': 3.0, 'bones': dict(flo, **arms_idle, body={'rotation': [14, 0, 0]})}
    an['run'] = {'loop': True, 'animation_length': 1.5, 'bones': dict(flo, body={'rotation': [30, 0, 0]}, right_arm={'rotation': [50, 0, 20]}, left_arm={'rotation': [50, 0, -20]},
                                                                      head={'rotation': [-20, 0, 0]}, jaw={'rotation': [20, 0, 0]})}
    an['attack'] = {'loop': False, 'animation_length': 0.9, 'bones': dict(flo, **{
        'right_arm': {'rotation': kf([(0, [-10, 0, 10]), (0.35, [-150, 0, 40]), (0.55, [-40, 0, -20]), (0.9, [-10, 0, 10])])},
        'left_arm': {'rotation': kf([(0, [-10, 0, -10]), (0.45, [-150, 0, -40]), (0.65, [-40, 0, 20]), (0.9, [-10, 0, -10])])},
        'jaw': {'rotation': kf([(0, [6, 0, 0]), (0.5, [34, 0, 0]), (0.9, [6, 0, 0])])}})}
    an['grab'] = {'loop': False, 'animation_length': 1.4, 'bones': dict(flo, **{
        'right_arm': {'rotation': kf([(0, [-10, 0, 10]), (0.5, [-100, -30, 30]), (0.9, [-90, 30, -10]), (1.4, [-10, 0, 10])])},
        'left_arm': {'rotation': kf([(0, [-10, 0, -10]), (0.5, [-100, 30, -30]), (0.9, [-90, -30, 10]), (1.4, [-10, 0, -10])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.5, [24, 0, 0]), (1.4, [0, 0, 0])])}, 'jaw': {'rotation': kf([(0, [6, 0, 0]), (0.8, [40, 0, 0]), (1.4, [6, 0, 0])])}})}
    an['wail'] = {'loop': True, 'animation_length': 1.0, 'bones': dict(flo, **{
        'head': {'rotation': [-36, 'math.sin(query.anim_time*720)*4', 0]}, 'jaw': {'rotation': [48, 0, 0]}, 'body': {'rotation': [-12, 0, 0]},
        'right_arm': {'rotation': [-20, 0, 70]}, 'left_arm': {'rotation': [-20, 0, -70]}, 'right_forearm': {'rotation': [-40, 0, 0]}, 'left_forearm': {'rotation': [-40, 0, 0]}})}
    an['slam'] = {'loop': False, 'animation_length': 1.2, 'bones': dict(flo, **{
        'right_arm': {'rotation': kf([(0, [-10, 0, 10]), (0.5, [-190, 0, 10]), (0.75, [-30, 0, 10]), (1.2, [-10, 0, 10])])},
        'left_arm': {'rotation': kf([(0, [-10, 0, -10]), (0.5, [-190, 0, -10]), (0.75, [-30, 0, -10]), (1.2, [-10, 0, -10])])},
        'body': {'rotation': kf([(0, [0, 0, 0]), (0.5, [-14, 0, 0]), (0.75, [30, 0, 0]), (1.2, [0, 0, 0])])}})}
    an['emerge'] = {'loop': False, 'animation_length': 2.0, 'bones': dict(flo, **{
        'root': {'position': kf([(0, [0, -60, 0]), (1.4, [0, 4, 0]), (2.0, [0, 0, 0])])},
        'head': {'rotation': kf([(0, [50, 0, 0]), (1.2, [40, 0, 0]), (1.6, [-30, 0, 0]), (2.0, [8, 0, 0])])}, 'jaw': {'rotation': kf([(0, [6, 0, 0]), (1.6, [44, 0, 0]), (2.0, [6, 0, 0])])}})}
    an['vanish'] = {'loop': False, 'animation_length': 1.5, 'bones': dict(flo, **{
        'root': {'position': kf([(0, [0, 0, 0]), (1.5, [0, -70, 0])])}, 'head': {'rotation': [20, 0, 0]}})}
    return an

# =========================================================================================== blocks and items (16 x 16)
def px16(fn, path):
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0)); p = im.load(); rnd = random.Random(path)
    fn(p, rnd)
    os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path)

def tex_rum(p, rnd):
    glass, dark, label, cork = (52, 120, 66), (30, 76, 40), (226, 206, 150), (150, 110, 70)
    for y in range(5, 15):
        for x in range(5, 11): p[x, y] = (glass if x not in (5, 10) else dark) + (255,)
    for y in range(1, 5):
        for x in (7, 8): p[x, y] = glass + (255,)
    p[7, 0] = cork + (255,); p[8, 0] = cork + (255,); p[7, 1] = cork + (255,); p[8, 1] = cork + (255,)
    for y in range(8, 12):
        for x in range(6, 10): p[x, y] = label + (255,)
    p[7, 9] = (40, 30, 30, 255); p[8, 9] = (40, 30, 30, 255); p[7, 10] = (120, 30, 30, 255)   # a skull on the label
    p[6, 6] = (150, 220, 170, 255)
    for x in range(5, 11): p[x, 15] = dark + (255,)

def tex_ring(p, rnd):
    gold, dgold, gem, ggem = (236, 196, 84), (170, 128, 40), (170, 90, 240), (110, 40, 170)
    for a in range(0, 360, 6):
        x, y = 8 + math.cos(math.radians(a)) * 4.6, 9.5 + math.sin(math.radians(a)) * 4.0
        p[int(x), int(y)] = (gold if a < 180 else dgold) + (255,)
    for (x, y) in ((7, 3), (8, 3), (7, 4), (8, 4), (6, 4), (9, 4), (7, 2), (8, 2)):
        p[x, y] = (gem if y < 4 else ggem) + (255,)
    p[7, 2] = (230, 200, 255, 255)

def tex_sword(blade, edge, guard, grip, pommel):
    def f(p, rnd):
        for k in range(10):                                     # a blade from the top right toward the hilt
            x, y = 14 - k, 1 + k
            p[x, y] = blade + (255,); p[x - 1, y] = edge + (255,)
            if k < 9: p[x, y + 1] = shade(blade, 0.7) + (255,)
        for (x, y) in ((3, 10), (4, 11), (5, 12), (6, 13), (2, 11), (6, 9), (7, 10)):   # the guard
            p[x, y] = guard + (255,)
        for (x, y) in ((3, 12), (2, 13)): p[x, y] = grip + (255,)
        p[1, 14] = pommel + (255,); p[2, 14] = shade(pommel, 0.8) + (255,)
    return f

def tex_keg_side(p, rnd):
    for x in range(16):
        for y in range(16):
            c = (104, 70, 38) if x % 4 else (78, 52, 28)
            if y in (2, 3, 12, 13): c = (60, 60, 66)
            p[x, y] = shade(c, 0.9 + rnd.random() * 0.15) + (255,)
    for (x, y) in ((7, 7), (8, 7), (7, 8), (8, 8)): p[x, y] = (150, 110, 60, 255)   # the tap
    p[8, 9] = (60, 60, 66, 255)
def tex_keg_top(p, rnd):
    for x in range(16):
        for y in range(16):
            d = math.hypot(x - 7.5, y - 7.5)
            c = (60, 60, 66) if d > 6.8 else ((118, 82, 46) if (x + y) % 5 else (96, 66, 36))
            p[x, y] = shade(c, 0.9 + rnd.random() * 0.12) + (255,)
    for (x, y) in ((6, 6), (9, 6), (7, 8), (8, 8), (6, 10), (7, 10), (8, 10), (9, 10)): p[x, y] = (226, 220, 200, 255)
def tex_coffin_side(p, rnd):
    for x in range(16):
        for y in range(16):
            c = (34, 26, 36) if x % 5 else (24, 18, 26)
            p[x, y] = shade(c, 0.9 + rnd.random() * 0.15) + (255,)
    for y in range(3, 14): p[7, y] = (150, 100, 220, 255); p[8, y] = (120, 70, 190, 255)   # a cross of violet light
    for x in range(4, 12): p[x, 6] = (150, 100, 220, 255)
    for a in range(0, 360, 30):                                 # the ring at its heart
        p[int(7.5 + math.cos(math.radians(a)) * 2), int(6 + math.sin(math.radians(a)) * 2)] = (236, 196, 84, 255)
def tex_coffin_top(p, rnd):
    for x in range(16):
        for y in range(16):
            c = (30, 22, 32) if (x + y) % 6 else (20, 14, 22)
            p[x, y] = shade(c, 0.9 + rnd.random() * 0.12) + (255,)
    for x in range(16): p[x, 0] = (88, 62, 120, 255); p[x, 15] = (88, 62, 120, 255)

def block_model(path, elements, textures, parent='block/block'):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump({'parent': parent, 'textures': textures, 'elements': elements}, open(path, 'w'), indent=1)

def el(fr, to, tex):
    faces = {f: {'texture': tex.get(f, tex.get('*')), 'cullface': None} for f in ('north', 'south', 'east', 'west', 'up', 'down')}
    for f in faces:
        del faces[f]['cullface']
        if f in ('north', 'south'): faces[f]['uv'] = [fr[0], 16 - to[1], to[0], 16 - fr[1]]
        elif f in ('east', 'west'): faces[f]['uv'] = [fr[2], 16 - to[1], to[2], 16 - fr[1]]
        else: faces[f]['uv'] = [fr[0], fr[2], to[0], to[2]]
    return {'from': fr, 'to': to, 'faces': faces}

def blocks_items():
    T = os.path.join(K, 'textures')
    px16(tex_rum, os.path.join(T, 'item/rum.png'))
    px16(tex_ring, os.path.join(T, 'item/promise_ring.png'))
    px16(tex_sword((24, 22, 30), (200, 60, 50), (214, 172, 66), (66, 42, 26), (214, 172, 66)), os.path.join(T, 'item/captains_cutlass.png'))
    px16(tex_sword((196, 200, 212), (170, 100, 255), (150, 120, 50), (74, 32, 112), (40, 30, 50)), os.path.join(T, 'item/oathbound_katana.png'))
    px16(tex_keg_side, os.path.join(T, 'block/captains_keg_side.png')); px16(tex_keg_top, os.path.join(T, 'block/captains_keg_top.png'))
    px16(tex_coffin_side, os.path.join(T, 'block/bride_coffin_side.png')); px16(tex_coffin_top, os.path.join(T, 'block/bride_coffin_top.png'))
    M = os.path.join(K, 'models')
    block_model(os.path.join(M, 'block/captains_keg.json'), [el([3, 0, 3], [13, 12, 13], {'*': '#side', 'up': '#top', 'down': '#top'})],
                {'side': 'stodd:block/captains_keg_side', 'top': 'stodd:block/captains_keg_top', 'particle': 'stodd:block/captains_keg_side'})
    block_model(os.path.join(M, 'block/bride_coffin.json'), [el([2, 0, 4], [14, 16, 12], {'*': '#side', 'up': '#top', 'down': '#top'}),
                                                             el([1, 13, 3], [15, 15, 13], {'*': '#top'})],
                {'side': 'stodd:block/bride_coffin_side', 'top': 'stodd:block/bride_coffin_top', 'particle': 'stodd:block/bride_coffin_side'})
    for it, parent in (('rum', 'item/generated'), ('promise_ring', 'item/generated'), ('captains_cutlass', 'item/handheld'), ('oathbound_katana', 'item/handheld')):
        os.makedirs(os.path.join(M, 'item'), exist_ok=True)
        json.dump({'parent': parent, 'textures': {'layer0': 'stodd:item/' + it}}, open(os.path.join(M, 'item', it + '.json'), 'w'), indent=1)
    for b in ('captains_keg', 'bride_coffin'):
        # KubeJS writes a plain cube of its own at stodd:block/<b>; the block names the same model under <b>_shape too
        json.dump(json.load(open(os.path.join(M, 'block', b + '.json'))), open(os.path.join(M, 'block', b + '_shape.json'), 'w'), indent=1)
        json.dump({'parent': 'stodd:block/' + b}, open(os.path.join(M, 'item', b + '.json'), 'w'), indent=1)
        os.makedirs(os.path.join(K, 'blockstates'), exist_ok=True)
        json.dump({'variants': {'': {'model': 'stodd:block/' + b}}}, open(os.path.join(K, 'blockstates', b + '.json'), 'w'), indent=1)

if __name__ == '__main__':
    out = {}
    out['drunken_captain'] = captain().build(A, 31101, variants={'_p2': {'mats': CAP_P2, 'details': {'face': cap_face(True)}}},
                                             details={'face': cap_face(False), 'coat_front': coat_front, 'buckle': buckle, 'skull': skull})
    out['ruined_sorcerer'] = sorcerer().build(A, 31102, variants={'_p2': {'mats': SOR_P2, 'details': {'face': sor_face(True)}}},
                                              details={'face': sor_face(False), 'robe_front': robe_front, 'venom_hand': venom_hand})
    out['ruined_bride'] = bride().build(A, 31103, details={'face': bride_face, 'jaw': bride_jaw, 'ribs': ribs})
    anim_file('drunken_captain', captain_anims()); anim_file('ruined_sorcerer', sorcerer_anims()); anim_file('ruined_bride', bride_anims())
    blocks_items()
    print(out)
