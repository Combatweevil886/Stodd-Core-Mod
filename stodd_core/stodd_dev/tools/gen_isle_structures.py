#!/usr/bin/env python3
"""4.0: the dimension isles' structures in the overworld.

Writes, from the island types' "biomes" lists (stodd_content/islands/*.json):
  data/stodd/tags/worldgen/biome/isle/<type>.json      the type's biomes (required: false)
  data/stodd/worldgen/structure/isle_*.json            vanilla structures set up for an island in the sea
  data/stodd/worldgen/structure_set/isle_*.json        tight spreads, so a small island gets some (the mods' own sets
                                                       are spaced for a whole dimension); a mod's set carries
                                                       forge:conditions mod_loaded, so it is skipped without the mod
Usage: gen_isle_structures.py <tree> [--check]   (--check: fail if a file would change)
"""
import json, os, re, sys

tree = sys.argv[1]
check = '--check' in sys.argv

def lenient(path):
    t = open(path, encoding='utf-8').read()
    t = re.sub(r'(?m)^\s*//.*$', '', t)
    return json.loads(t)

def biomes_of(tid):
    d = lenient(os.path.join(tree, 'stodd_content/islands/%s.json' % tid))
    out = []
    for b in d.get('biomes') or []:
        out.append(b['id'] if isinstance(b, dict) else b)
    return out

files = {}
def put(rel, obj):
    files[rel] = json.dumps(obj, indent=2) + '\n'

def tag(tid, extra=()):
    vals = [{'id': b, 'required': False} for b in biomes_of(tid) + list(extra)]
    put('data/stodd/tags/worldgen/biome/isle/%s.json' % tid, {'replace': False, 'values': vals})

tag('nether')
tag('end')

# a Bastion that stands on the island (vanilla starts it at y 33: under the sea floor in the overworld)
put('data/stodd/worldgen/structure/isle_bastion.json', {
    'type': 'minecraft:jigsaw', 'biomes': '#stodd:isle/nether', 'start_pool': 'minecraft:bastion/starts', 'size': 6,
    'max_distance_from_center': 80, 'start_height': {'absolute': -1}, 'project_start_to_heightmap': 'WORLD_SURFACE_WG',
    'terrain_adaptation': 'beard_box', 'use_expansion_hack': False, 'step': 'surface_structures', 'spawn_overrides': {}})
# an End city on any End isle biome (vanilla's tag names only the End highlands); it wants ground at y 60 or more,
# which a floating Ender isle has
put('data/stodd/worldgen/structure/isle_end_city.json', {
    'type': 'minecraft:end_city', 'biomes': '#stodd:isle/end', 'terrain_adaptation': 'none',
    'step': 'surface_structures', 'spawn_overrides': {}})

def sset(name, salt, spacing, separation, structs, mod=None):
    o = {'structures': [{'structure': s, 'weight': w} for s, w in structs],
         'placement': {'type': 'minecraft:random_spread', 'salt': salt, 'spacing': spacing, 'separation': separation}}
    if mod:
        o['forge:conditions'] = [{'type': 'forge:mod_loaded', 'modid': mod}]
    put('data/stodd/worldgen/structure_set/%s.json' % name, o)

sset('isle_nether', 40011, 10, 4, [('stodd:isle_bastion', 1)])
sset('isle_end', 40012, 11, 4, [('stodd:isle_end_city', 1)])
# Better Nether's ruins find their own floor (BCLib "floor" / "lava" placements); its tags hold every Nether biome
sset('isle_nether_betternether', 40013, 6, 2, [('betternether:altars', 3), ('betternether:gardens', 2),
     ('betternether:jungle_temples', 2), ('betternether:pillars', 2), ('betternether:portals', 1), ('betternether:pyramid', 2)],
     mod='betternether')
# Moog's End Structures: jigsaws projected to the surface (min y 45); its biome tag is #minecraft:is_end
MES = ['manuscript_shrine', 'enderbloom_grove', 'ender_spire', 'mythic_garden', 'enderpin_spikes', 'monolith',
       'enderkeep_courtyard', 'endscraps', 'enderskog', 'ruined_pillar', 'astral_meteorite', 'astral_hideaway',
       'enderwatch_tower', 'mega_ship_crashed', 'phantom_citadel']
sset('isle_end_moogs', 40014, 7, 3, [('mes:' + s, 1) for s in MES], mod='mes')
# so Moog's structures (and anything else asking #minecraft:is_end) count STODD's own chorus highlands as the End
put('data/minecraft/tags/worldgen/biome/is_end.json', {'replace': False, 'values': [{'id': 'stodd:chorus_highlands', 'required': False}]})

bad = []
for rel, text in sorted(files.items()):
    p = os.path.join(tree, rel)
    old = open(p, encoding='utf-8').read() if os.path.exists(p) else None
    if old != text:
        if check:
            bad.append(rel)
        else:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, 'w', encoding='utf-8').write(text)
            print('wrote', rel)
if bad:
    print('FAIL isle structures out of date (run stodd_dev/tools/gen_isle_structures.py):', bad)
    sys.exit(1)
print('   OK isle structures: %d files' % len(files))
