"""One-off: turns STODD Core 3.8.8's defaults (00_config.js + 01_content.js, run by load_cfg.js) into the 3.9.0 content
definition files. The Java compiler (stodd.core.content.Content) must turn these files back into exactly the same settings;
tools/check_equivalence.py checks that."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from jsonfmt import dump

base = json.load(open(sys.argv[1]))
out = sys.argv[2]
C = base['cfg']
os.makedirs(out + '/islands', exist_ok=True)
os.makedirs(out + '/bosses', exist_ok=True)


def re_text(m):
    if m is None:
        return None
    return '/' + m['$re'] + '/' + ('i' if m.get('i') else '')


ABOUT = {
    'one_piece': ['One Piece islands: True Prime Piece\'s mobs live here (only when True Prime Piece is installed).',
                  'Dressed with marine bases, pirate ports, wrecks, taverns and tangerine groves.'],
    'jujutsu': ['Jujutsu islands: Jujutsu Craft\'s curses live here (only when a Jujutsu mod is installed).',
                'Dressed with the Malevolent Shrine, Jujutsu High, torii paths, hokora and cursed wells.'],
    'cyberpunk': ['Night City islands: Project Edgerunner / Night City mobs live here (only when one of those mods is installed).',
                  'Natural terrain. With city.nightCity = true (config/stodd/world.toml) they are built up as Night City streets',
                  'from the "city" block below.'],
    'arcane': ['Arcane islands: Malum\'s spirits live here (only when Malum is installed). Natural terrain.'],
    'wild': ['Wild islands: the ordinary island. Always on, no power-system mobs, natural terrain.'],
    'city': ['City islands: a modern metropolis, built in 48 x 48 city blocks round a central plaza where the waystone stands.',
             'The middle gets the towers, the outskirts the farms and warehouses (zones). Night City\'s mobs walk its streets.'],
    'city_future': ['Neo City: spires, domes, maglev lines and hab stacks.'],
    'city_primitive': ['Tribal Town: huts, longhouses and totems in three wood / wall styles.'],
    'ember': ['Ember Isle: a volcano island. Ground repainted to basalt and blackstone, its own biome, a volcano or caldera',
              'in the middle and vents, forges and lava lakes round it.'],
    'sakura': ['Sakura Isle: a shrine garden under cherry blossom.'],
    'ruins': ['Overgrown Ruins: a jungle temple and its fallen colonnades.'],
    'crystal': ['Crystal Isle: amethyst spires, geodes and crystal pools.'],
    'skull': ['Skull Cove: a giant skull, a pirate camp and wrecks.'],
    'sky': ['SKY ISLANDS (raising): one of the normal islands lifted into the sky, with a cloud sea round its shore.',
            'Which islands: `share` of all islands (a word or 0-1), and per island type its `elevation` (see the other files).',
            'Everything here applies to worlds created afterwards.'],
    'deep': ['SUNKEN ISLANDS (lowering): one of the normal islands sunk deep under the sea inside a dome of bubble.',
             'Which islands: `share` of all islands (a word or 0-1), and per island type its `elevation` (see the other files).',
             'Everything here applies to worlds created afterwards.'],
}
KIND = {'one_piece': 'dressed', 'jujutsu': 'dressed', 'cyberpunk': 'plain', 'arcane': 'plain', 'wild': 'plain'}
LOCATE = {'city': ['modern'], 'city_future': ['neocity', 'future'], 'city_primitive': ['tribal', 'primitive']}

themes = C['islandThemes']
mk = C['makeover']
lm = mk['landmarks']
used_by = {}


def templates_for(ids):
    t = {}
    for i in ids:
        if i in lm:
            e = {'size': lm[i]['size']}
            if lm[i].get('foot', 3) != 3:
                e['foot'] = lm[i]['foot']
            t[i] = e
            used_by[i] = True
    return t


files = {}
for n, t in enumerate(themes):
    tid = t['id']
    d = {'id': tid, 'order': (n + 1) * 10}
    if tid.startswith('city'):
        d['kind'] = 'city'
    else:
        d['kind'] = KIND.get(tid, 'dressed')
    d['name'] = t['name']
    d['color'] = t['color']
    if t.get('chance'):
        d['share'] = t['chance']
    else:
        d['weight'] = t['weight']
    if t.get('minOriginDistance') is not None:
        d['minDistance'] = t['minOriginDistance']
    d['requiresMod'] = re_text(t.get('mods'))
    mobs = {'namespaces': t.get('namespaces', [])}
    if t.get('hosts'):
        mobs['alsoFrom'] = t['hosts']
    d['mobs'] = mobs
    d['elevation'] = 'any'
    d['names'] = C['islandNames'][tid]
    d['waystone'] = C['waystones']['styleByTheme'][tid]
    if tid in LOCATE:
        d['locate'] = LOCATE[tid]
    st = C['city']['styles'].get(tid)
    if st is not None:
        d['biome'] = st['biome']
        d['foundation'] = st['foundation']
        d['city'] = {'plazas': st['plazas'], 'plazaHeights': st['plazaHeights'], 'templates': st['templates'], 'zones': st['zones']}
        if 'plazaHeight' in st:
            d['city']['plazaHeight'] = st['plazaHeight']
    th = mk['themes'].get(tid)
    if th is not None:
        d['biome'] = th['biome']
        d['foundation'] = th['foundation']
        d['paint'] = th['paint']
        lmk = {'density': th['density'], 'center': th['center']['ids']}
        if 'rot' in th['center']:
            lmk['centerRotation'] = th['center']['rot']
        lmk['scatter'] = th['scatter']
        d['landmarks'] = lmk
        d['templates'] = templates_for(th['center']['ids'] + [s['id'] for s in th['scatter']])
    files[tid] = d

# ---- sky
si = C['skyIslands']
sk = mk['sky']
share = si['rarity'] if si['chance'] < 0 else si['chance']
sky = {
    'id': 'sky', 'kind': 'sky', 'name': 'Sky', 'color': 'aqua', 'enabled': si['enabled'], 'share': share,
    'minDistance': si['minSpawnDistance'], 'minRadius': si['minRadius'],
    'names': C['islandNames']['sky'], 'waystone': C['waystones']['styleByTheme']['sky'],
    'terrain': {k: si[k] for k in ['height', 'heightVariation', 'thickness', 'spikes', 'relief', 'maxHeight', 'beaches', 'biome']},
    'clouds': {'enabled': si['cloudSea'], 'width': si['cloudWidth'], 'edge': si['cloudEdge'], 'depth': si['cloudDepth'], 'sinkers': si['cloudSinkers']},
    'streams': {'count': si['streams'], 'radius': si['streamRadius']},
    'dressing': {'landmarks': si['landmarks'], 'density': si['landmarkDensity'], 'extraPlants': si['extraPlants'],
                 'foundation': sk['foundation'], 'styles': sk['styles'], 'scatter': sk['scatter']},
}
sky['templates'] = templates_for([s['id'] for s in sk['scatter']] + ['sky_temple'])
files['sky'] = sky
# ---- deep
di = C['deepIslands']
share = di['rarity'] if di['chance'] < 0 else di['chance']
files['deep'] = {
    'id': 'deep', 'kind': 'deep', 'name': 'Sunken', 'color': 'dark_aqua', 'enabled': di['enabled'], 'share': share,
    'names': C['islandNames']['deep'], 'waystone': C['waystones']['styleByTheme']['deep'],
    'terrain': {'relief': di['relief']},
    'dome': {'base': di['domeBase'], 'coastDepth': di['coastDepth'], 'waterAbove': di['waterAbove'], 'margin': di['margin'],
             'depthBelow': di['depthBelow'], 'slope': di['slope'], 'lighting': di['lighting'], 'light': di['bubbleLight'],
             'breakable': di['bubbleBreakable']},
    'shafts': {'stream': di['stream'], 'tube': di['tube'], 'radius': di['streamRadius']},
    'village': {'share': di['villages'], 'style': di['villageStyle'], 'radius': di['villageRadius']},
}
left = [k for k in lm if k not in used_by]
assert not left, left

for tid, d in files.items():
    hdr = ABOUT.get(tid, []) + ['', 'Built into STODD Core. Do not edit this copy: put a file with the same "id" (only the fields you want to',
                                'change) in config/stodd/content/islands/. Field reference: config/stodd/content/README.md']
    open(f'{out}/islands/{tid}.json', 'w').write(dump(d, hdr))

# ---- bosses
titles = {t['boss']: t for t in C['bounty']['bossTitles']}
roads = C['roadGuardians']['bosses']
SCRIPTED = [('vihitor', 'vihitor', 'Vihitor the Strongest', 100), ('ryomengyo', 'ryomengyo', 'Ryomen-Gyo the Drowned King', 110),
            ('vihitor_lesser', 'vihitorLesser', None, 120), ('ryomengyo_lesser', 'ryomengyoLesser', None, 130)]
COMMON = [('enabled', 'enabled'), ('name', 'name'), ('entity', 'entity'), ('fallbackEntity', 'fallbackEntity'), ('health', 'health'),
          ('attack', 'attack'), ('armor', 'armor'), ('toughness', 'toughness'), ('speed', 'speed'), ('arenaRadius', 'arenaRadius'),
          ('music', 'music'), ('announce', 'announce'), ('xp', 'xpOrbs')]
BOSS_ABOUT = {
    'vihitor': ['Vihitor the Strongest (56_vihitor.js): sleeps under his Sacred Temple on one sky island near the end of the route.',
                'Offer a Sacred Charm at the Pedestal of the Strongest. His strength is fixed: boss levels do not apply to him.'],
    'ryomengyo': ['Ryomen-Gyo the Drowned King (57_ryomengyo.js): sleeps under a Drowned Shrine on sunken islands.',
                  'Offer a Drowned Finger at the Drowned Altar. Boss levels do not apply to him.'],
    'vihitor_lesser': ['Vihitor the Pretender: the same body in ash, black and emerald. Every setting he does not have here is',
                       'Vihitor\'s own (bosses/vihitor.json).'],
    'ryomengyo_lesser': ['Ryomen-Gyo the Drowned Prince: violet, a sea-green robe and gold, no Malevolent Shrine. Every setting he',
                         'does not have here is Ryomen-Gyo\'s own (bosses/ryomengyo.json).'],
}
seen_titles = set()
for bid, sec, name, order in SCRIPTED:
    s = dict(C[sec])
    d = {'id': bid, 'order': order, 'kind': 'scripted'}
    if bid.endswith('_lesser'):
        d['base'] = bid[:-len('_lesser')]
    if name is not None and 'name' not in s:
        s['name'] = name
    for f, k in COMMON:
        if k in s:
            d[f] = s.pop(k)
    t = titles.get('stodd:' + bid)
    if t:
        seen_titles.add(t['boss'])
        d['title'] = t['title']
        if 'bounty' in t:
            d['bounty'] = t['bounty']
        if 'style' in t:
            d['titleStyle'] = t['style']
    if bid in roads:
        d['guardsRoad'] = roads.index(bid) + 1
    if bid == 'vihitor':
        d['lair'] = {'enabled': C['skyIslands']['temples'], 'every': C['skyIslands']['templeEvery'], 'minRadius': C['skyIslands']['templeMinRadius']}
    if bid == 'ryomengyo':
        d['lair'] = {'enabled': s.pop('shrines'), 'every': s.pop('shrineEvery'), 'buildRange': s.pop('buildRange')}
    d['loot'] = s.pop('loot')
    d['tuning'] = s
    hdr = BOSS_ABOUT[bid] + ['', 'Built into STODD Core. Do not edit this copy: put a file with the same "id" (only the fields you want to',
                             'change) in config/stodd/content/bosses/. Field reference: config/stodd/content/README.md']
    open(f'{out}/bosses/{bid}.json', 'w').write(dump(d, hdr))

mods = []
king = None
for t in C['bounty']['bossTitles']:
    if t['boss'] in seen_titles:
        continue
    if t['boss'] == 'stodd:king_of_the_pirates':
        king = t
        continue
    e = {'id': t['boss'], 'kind': 'mod', 'entity': t['boss'], 'title': t['title']}
    if 'bounty' in t:
        e['bounty'] = t['bounty']
    if 'style' in t:
        e['titleStyle'] = t['style']
    mods.append(e)
open(f'{out}/bosses/other_mods.json', 'w').write(dump({'order': 10, 'bosses': mods}, [
    'Bosses from other mods: the title (and bounty) a player earns for beating each one. A boss id from a mod that is',
    'not installed is simply never seen. Add one with a file in config/stodd/content/bosses/ (kind "mod"); a mod boss can',
    'also join the route boss fights (spawn.routeTiers). Field reference: config/stodd/content/README.md']))
open(f'{out}/bosses/king_of_the_pirates.json', 'w').write(dump(
    {'id': 'king_of_the_pirates', 'order': 200, 'kind': 'title', 'titleKey': king['boss'], 'title': king['title'], 'titleStyle': king['style']},
    ['Not a boss: the title the One Piece gives on Laugh Tale (63_laugh_tale.js).']))
print('wrote', len(files), 'island types and', len(SCRIPTED) + len(mods) + 1, 'bosses')
