#!/usr/bin/env python3
"""STODD Core 4.0.5: the bosses' technique and Devil Fruit moves, animated with the players' own animations from
Jujutsu Craft (cursed techniques) and True Prime Piece (Devil Fruits).

    python3 -I stodd_dev/tools/import_move_anims.py <stodd_core tree> <jjc player_animation dir> <tpp player_animation dir>

Both mods animate players with playerAnimator, in Blockbench's bedrock format (the same one GeckoLib reads), on the
player's bones: body (the whole player, pivot at the hips), torso, head, right_arm, left_arm, right_leg, left_leg. Each
move below copies one of those animations into the boss's own animation file as "jjc_<move>" or "tpp_<move>":

  - head / arms / legs go to the bones of the same name; the player's whole-body bone goes to the boss's bone that holds
    his legs (his "body" where the legs hang from it, else "root"); the torso is left out (on our models the arms and head
    hang from the torso, so turning it would turn them twice);
  - the whole-body turn (yaw) is dropped: a player's camera keeps him aimed, a boss must keep facing whoever he fights;
  - offsets are scaled by the model's size (its hip height against a player's 12 pixels);
  - Ryomen-Gyo's second pair of arms follows the first, spread a little wider;
  - the long "hold" animations (Jujutsu Craft keeps a pose for 300 s until the move ends) are cut to their last key and
    hold it (loop "hold_on_last_frame"), and the startup script plays them once (thenPlay, so the file's loop setting
    counts), so a move's pose stays while the move lasts.

The elbows, knees, blades, tails and coat stay at rest in these moves. The ryujin_dragon (no arms or legs) is left alone.
Re-running replaces what an earlier run wrote. The mods are not part of STODD Core: this only reads their files.
"""
import json, os, sys

# model -> [(new name, source ('jjc' | 'tpp'), source file, animation inside it or None for the first)]
MOVES = {
    'vihitor': [
        ('jjc_quake_charge', 'jjc', 'energy_charge', None),  # winds up the Quake Fist
        ('tpp_quake_release', 'tpp', 'gurauppercut2', None),  # the Gura uppercut that sets it off
        ('tpp_slam', 'tpp', 'tectonicstomp', None),           # Seismic Slam
        ('tpp_heaven', 'tpp', 'seaquake', None),               # Heaven Shatter: Whitebeard's sea quake
        ('tpp_grab', 'tpp', 'gura1', None),                    # Air Grab
    ],
    'ryomengyo': [
        ('jjc_dismantle', 'jjc', 'kaishin1', None),
        ('jjc_cleave', 'jjc', 'kaishin3', None),
        ('jjc_fuga_charge', 'jjc', 'open', None),             # "Open": Fuga
        ('jjc_fuga_release', 'jjc', 'right_arm_front2', None),
        ('jjc_domain', 'jjc', 'domain_expansion1', None),     # Malevolent Shrine
    ],
    'ryujin': [
        ('jjc_cast', 'jjc', 'red', None),                     # Blue / Red
        ('jjc_domain', 'jjc', 'domain_expansion1', None),
        ('jjc_charge', 'jjc', 'charge2', None),               # Hollow Purple, gathering
        ('jjc_release', 'jjc', 'wifi', None),                 # Hollow Purple, let go
        ('jjc_aim', 'jjc', 'right_arm_front', None),
        ('tpp_breath', 'tpp', 'dragonblaze', None),            # Bolo Breath
    ],
    'ruined_sorcerer': [
        ('tpp_cast', 'tpp', 'chloro', None),                   # bolts, fangs, Chloro Ball, the hand
        ('tpp_channel', 'tpp', 'venomdischarge', None),        # Hydra, Venom Rain, Venom Demon, Rika, Pure Love
        ('jjc_domain', 'jjc', 'domain_expansion1', None),     # Authentic Mutual Love (and his speech)
        ('jjc_strike', 'jjc', 'punch_right', None),           # Thin Ice Breaker
    ],
    'drunken_captain': [
        ('tpp_room', 'tpp', 'roomstill', None),                # ROOM
        ('tpp_takt', 'tpp', 'taktdirect', None),               # Takt
        ('tpp_counter_shock', 'tpp', 'countershock', None),    # Counter Shock
    ],
    # 4.0.7: Black Beard - the Pika Pika no Mi and the Gura Gura no Mi as True Prime Piece animates them, his Conqueror's
    # Haki, and the moves he takes from the crew he commanded (59_blackbeard.js, CREW_MOVES)
    'blackbeard': [
        ('tpp_lightkick', 'tpp', 'lightkick', None),           # Light Kick (Light1skill)
        ('tpp_atemarasu', 'tpp', 'atemarasu', None),           # Mirror of Light (Light2skill): his light-step
        ('tpp_mirrorkick', 'tpp', 'mirrorkick', None),         # Mirror Kick (Light3skill)
        ('tpp_lightepic', 'tpp', 'lightepic', None),           # Light Barrage (Light4skill)
        ('tpp_lightepic2', 'tpp', 'lightepic2', None),         # its finish
        ('tpp_sacredjewels', 'tpp', 'sacredjewels', None),     # Sacred Jewels (Light5skill)
        ('tpp_lightclones', 'tpp', 'lightclones', None),       # Light Clones (Light6skill)
        ('tpp_pikaswordmake', 'tpp', 'pikaswordmake', None),   # Sword of Light (Lightspecial)
        ('tpp_gura1', 'tpp', 'gura1', None),                   # Quake Punch (Quakeskill)
        ('tpp_gura2', 'tpp', 'gura2', None),                   # Tectonic Stomp (Rampageskill)
        ('tpp_gurauppercut2', 'tpp', 'gurauppercut2', None),   # Devastate (Devastateskill)
        ('tpp_seaquake', 'tpp', 'seaquake', None),             # Sea Quake (SeaQuakeSkill)
        ('tpp_conqinitiate', 'tpp', 'conqinitiate', None),     # Conqueror's Haki
        ('tpp_dragonblaze', 'tpp', 'dragonblaze', None),       # taken from a dragon: its breath
        ('tpp_fiercetigersword', 'tpp', 'fiercetigersword', None),   # from a knight or a captain: the cleave
        ('tpp_moguradrill', 'tpp', 'moguradrill', None),       # from a burrower: up out of the ground
        ('tpp_spincharge', 'tpp', 'spincharge', None),         # from a charger: the stampede
        ('tpp_pawbarrage', 'tpp', 'pawbarrage', None),         # from a caster: the volley
        ('tpp_pawslam', 'tpp', 'pawslam', None),               # from a giant: the pillar slam
        ('tpp_rokupunch1', 'tpp', 'rokupunch1', None),         # from a golem: the rocket fist
        ('tpp_venomdischarge', 'tpp', 'venomdischarge', None), # from a spore-bloom or a witch: the bloom
        ('tpp_haki2', 'tpp', 'haki2', None),                   # from the Warden: the sonic roar
        ('tpp_downslam', 'tpp', 'downslam', None),             # anything else: the slam
    ],
}
MOVES['ryujin_hybrid'] = MOVES['ryujin']

PLAYER_HIP = 12.0
LIMBS = ('head', 'right_arm', 'left_arm', 'right_leg', 'left_leg')


def load_src(dirs, src, fname, anim):
    path = os.path.join(dirs[src], fname + '.json')
    d = json.load(open(path))
    a = d['animations'][anim] if anim else list(d['animations'].values())[0]
    return a


def times(ch):
    if isinstance(ch, dict) and 'vector' not in ch and 'post' not in ch and 'pre' not in ch:
        out = []
        for t in ch:
            try: out.append(float(t))
            except ValueError: pass
        return out
    return [0.0]


def map_vecs(ch, fn):
    """Applies fn to every vector of a channel (static or keyed, vector / pre / post / bare list)."""
    def one(k):
        if isinstance(k, list): return fn(k)
        if isinstance(k, dict):
            k = dict(k)
            for f in ('vector', 'pre', 'post'):
                if f in k:
                    v = k[f]
                    if isinstance(v, dict) and 'vector' in v: k[f] = dict(v, vector=fn(v['vector']))
                    elif isinstance(v, list): k[f] = fn(v)
            return k
        return k
    if isinstance(ch, list) or (isinstance(ch, dict) and ('vector' in ch or 'pre' in ch or 'post' in ch)):
        return one(ch)
    return {t: one(k) for t, k in ch.items()}


def num_scale(s):
    return lambda v: [round(x * s, 4) if isinstance(x, (int, float)) else x for x in v]


def no_yaw(v):
    return [v[0], 0, v[2]] if len(v) == 3 else v


def spread(dz):
    return lambda v: [v[0], v[1], (v[2] + dz) if isinstance(v[2], (int, float)) else v[2]] if len(v) == 3 else v


def geo_bones(tree, model):
    g = json.load(open(os.path.join(tree, 'assets/stodd/geo/entity', model + '.geo.json')))['minecraft:geometry'][0]
    return {b['name']: b for b in g['bones']}


def convert(a, bones):
    hold_parent = bones['right_leg'].get('parent', 'root')       # the bone his legs hang from
    hip = float(bones[hold_parent]['pivot'][1]) if hold_parent != 'root' else float(bones['right_leg']['pivot'][1])
    scale = max(1.0, hip / PLAYER_HIP)
    out = {}
    for name, ch in a.get('bones', {}).items():
        if name == 'torso' or name not in LIMBS + ('body',): continue
        dst = hold_parent if name == 'body' else name
        if dst not in bones: continue
        nb = {}
        if 'rotation' in ch:
            # a player turns his whole body in some of these (the camera keeps him aimed); a boss must stay facing his foe
            nb['rotation'] = map_vecs(ch['rotation'], no_yaw) if name == 'body' else ch['rotation']
        if 'position' in ch: nb['position'] = map_vecs(ch['position'], num_scale(scale))
        if nb: out[dst] = nb
    # Ryomen-Gyo's lower arms (they hang at +-16 degrees from the shoulders)
    for arm, arm2, dz in (('right_arm', 'right_arm2', 12), ('left_arm', 'left_arm2', -12)):
        if arm2 in bones and arm in out and 'rotation' in out[arm]:
            out[arm2] = {'rotation': map_vecs(out[arm]['rotation'], spread(dz))}
    last = max([t for ch in a.get('bones', {}).values() for c in ch.values() for t in times(c)] + [0.0])
    length = float(a.get('animation_length', last) or last)
    res = {}
    if length > last + 1.0:                                    # a "hold this pose" animation
        res['loop'] = 'hold_on_last_frame'
        res['animation_length'] = round(max(last, 0.25) + 0.05, 4)
    else:
        res['loop'] = 'hold_on_last_frame'
        res['animation_length'] = round(max(length, 0.25), 4)
    res['bones'] = out
    return res


def main():
    tree, jjc, tpp = sys.argv[1], sys.argv[2], sys.argv[3]
    dirs = {'jjc': jjc, 'tpp': tpp}
    for model, moves in sorted(MOVES.items()):
        bones = geo_bones(tree, model)
        for ns in ('stodd', 'kubejs'):
            path = os.path.join(tree, 'assets', ns, 'animations/entity', model + '.animation.json')
            if not os.path.exists(path): continue
            d = json.load(open(path))
            anims = {k: v for k, v in d['animations'].items() if not (k.startswith('jjc_') or k.startswith('tpp_'))}
            for new, src, fname, anim in moves:
                anims[new] = convert(load_src(dirs, src, fname, anim), bones)
            d['animations'] = anims
            with open(path, 'w') as f:
                json.dump(d, f, indent=1)
                f.write('\n')
            print('   %-24s %-6s %s' % (model, ns, ' '.join(m[0] for m in moves)))


if __name__ == '__main__':
    main()
