"""4.0.2: one switch per island type in config/stodd/world.toml ([islandToggles]), kept in step with the built-in types.

usage: python3 gen_island_toggles.py <tree>

Reads the built-in island types (stodd_content/index.txt, stodd_content/islands/*.json) and (re)writes
  * stodd_config/schema.json: the table `islandToggles` and one key per type, after `islandThemeCell` (exact format kept);
  * embedded/kubejs/server_scripts/stodd/00_config.js: the `islandToggles` block between its marker lines.
Hidden types (One Piece: the route gives it to Raftel and Laugh Tale by name) get no switch. build.sh runs this on every
build, so a new built-in type gets its switch without anyone remembering to add it. Content.applyToggles reads the table.
"""
import json
import re
import sys

tree = sys.argv[1].rstrip('/')
TABLE = 'islandToggles'
AFTER = 'islandThemeCell'

# the mods the built-in types need, by their requiresMod pattern
MODS = {
    '/edgerunner|night ?city|cyberpunk/i': 'Project: Edgerunner',
    '/^twilightforest$/i': 'the Twilight Forest',
    '/^aether$/i': 'the Aether',
    '/^aether_redux$/i': 'Aether Redux',
    '/^threateningly_mobs$/i': 'Threateningly Mobs',
    '/^alexscaves$/i': "Alex's Caves",
}
# a few words more where the name alone does not say it
EXTRA = {
    'wild': 'any climate; also what the open sea counts as',
    'cyberpunk': 'also city.nightCity',
    'city': 'modern cities; city.enabled switches every city',
    'city_future': 'futuristic cities',
    'city_primitive': 'tribal towns',
    'nether': "the Nether's biomes, lava instead of water",
    'end': "the End's biomes, floating",
    'twilight': "the Twilight Forest's forests",
    'twilight_wilds': "the Twilight Forest's far lands",
    'aether': "the Aether's biomes, floating",
    'blight': "Aether Redux's Blight, floating",
    'distortion': "Threateningly Mobs' Distortion",
    'ac_primordial': 'dinosaurs',
    'ac_abyssal': 'sunken',
    'mixed_nether_end': 'the Nether against the End, last quarter of the route only',
    'mixed_twilight_aether': 'the Twilight Forest against the Aether, last quarter of the route only',
    'mixed_nether_twilight': 'the Nether against the Twilight Forest, last quarter of the route only',
    'sky': 'normal islands lifted into the sky. false = none: the Ender, Aether and Blighted isles stay on the ground',
    'deep': 'islands sunk under the sea in a bubble dome. false = none: the Abyssal isle stays on the surface',
}


def lenient(txt):
    """the built-in files are JSON with // comments (and the odd trailing comma)"""
    out = []
    for line in txt.split('\n'):
        q = False
        r = ''
        i = 0
        while i < len(line):
            c = line[i]
            if c == '"' and (i == 0 or line[i - 1] != '\\'):
                q = not q
            if not q and line[i:i + 2] == '//':
                break
            r += c
            i += 1
        out.append(r)
    return json.loads(re.sub(r',(\s*[\]}])', r'\1', '\n'.join(out)))


def types():
    idx = open(tree + '/stodd_content/index.txt').read().split('\n')
    seq = []
    for n, line in enumerate(idx):
        p = line.strip()
        if not p.startswith('islands/'):
            continue
        d = lenient(open(tree + '/stodd_content/' + p).read())
        d.setdefault('id', p[len('islands/'):-len('.json')])
        seq.append((float(d.get('order', 1000)), n, d))
    seq.sort(key=lambda x: (x[0], x[1]))
    return [d for _, _, d in seq if not d.get('hidden')]


def note(d):
    kind = d.get('kind', 'plain')
    name = d.get('name', d['id'])
    if kind == 'sky':
        what = 'sky islands: ' + EXTRA['sky']
    elif kind == 'deep':
        what = 'sunken islands: ' + EXTRA['deep']
    else:
        bits = []
        if d['id'] in EXTRA:
            bits.append(EXTRA[d['id']])
        if kind == 'city' and d['id'] not in EXTRA:
            bits.append('a city')
        mod = d.get('requiresMod')
        if mod:
            bits.append('needs ' + MODS.get(mod, re.sub(r'[\^$/]|/i$', '', mod)))
        if d.get('share') is None and kind != 'city':
            bits.append('ordinary')
        what = name + (' (' + '; '.join(bits) + ')' if bits else '')
    return what


def schema(ts):
    p = tree + '/stodd_config/schema.json'
    raw = open(p).read()
    s = json.loads(raw)
    assert json.dumps(s, indent=1, ensure_ascii=True) == raw, 'schema.json format differs'
    world = next(f for f in s['files'] if f['name'] == 'world')
    items = [it for it in world['items'] if not (it['path'] == TABLE or it['path'].startswith(TABLE + '.'))]
    at = next(i for i, it in enumerate(items) if it['path'] == AFTER) + 1
    new = [{
        't': 'table', 'path': TABLE,
        'pre': [
            '---- ISLAND TYPES ON OR OFF (STODD Core 4.0.2)',
            'One switch per island type (config/stodd/content/islands). false = that type is never made, as "enabled": false',
            'in its file: its islands become other types (a special type\'s share goes to the ordinary ones). true = as its',
            'file says. Only land generated from now on changes (a new world, or islands nobody has reached yet): restart the',
            'server after a change. If every ordinary type is off, Wild stays on. A type whose mod is missing is off whatever',
            'its switch says. "ordinary": rolled by weight among the ordinary types; the others take a share of all islands.',
            'The hidden One Piece type (Raftel and Laugh Tale) has no switch.',
        ],
    }]
    for d in ts:
        new.append({'t': 'key', 'path': TABLE + '.' + d['id'], 'key': d['id'], 'def': True, 're': False,
                    'note': note(d), 'pre': []})
    items[at:at] = new
    world['items'] = items
    out = json.dumps(s, indent=1, ensure_ascii=True)
    if out != raw:
        open(p, 'w').write(out)
        return True
    return False


def config(ts):
    p = tree + '/embedded/kubejs/server_scripts/stodd/00_config.js'
    js = open(p).read()
    start, end = '  // >>> islandToggles (tools/gen_island_toggles.py)', '  // <<< islandToggles'
    w = max(len(d['id']) for d in ts) + 12
    lines = [
        start,
        '  // ---------------------------------------------------------------- ISLAND TYPES ON OR OFF (4.0.2)',
        '  // One switch per island type (world.toml [islandToggles]): false = never made, as "enabled": false in its file in',
        '  // config/stodd/content/islands (its islands become other types); true = as its file says. Read by the Java side',
        '  // (Content.applyToggles) before anything else sees the types. New land only; Wild stays on if every ordinary type is off.',
        '  islandToggles: {',
    ]
    for n, d in enumerate(ts):
        entry = '    ' + d['id'] + ': true' + (',' if n < len(ts) - 1 else '')
        lines.append(entry.ljust(w) + '// ' + note(d))
    lines += ['  },', end]
    block = '\n'.join(lines)
    if start in js:
        a = js.index(start)
        b = js.index(end, a) + len(end)
        out = js[:a] + block + js[b:]
    else:
        anchor = '  islandSyllables: ['
        assert anchor in js, 'no islandSyllables in 00_config.js'
        out = js.replace(anchor, block + '\n' + anchor, 1)
    if out != js:
        open(p, 'w').write(out)
        return True
    return False


ts = types()
a = schema(ts)
b = config(ts)
print('island toggles: %d types%s' % (len(ts), ' (schema.json, 00_config.js rewritten)' if a or b else ''))
