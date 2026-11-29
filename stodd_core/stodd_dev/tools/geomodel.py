"""STODD Core 3.11: a small GeckoLib model builder shared by gen_guardians.py and gen_ryujin.py.
A Model is bones and cubes (Bedrock geometry 1.12.0, per-face UVs). build() shelf-packs every face into one atlas, paints
each face from its material (base colour, pattern, glow) and an optional detail painter (a face, an emblem, ...), and
writes <name>.geo.json, <name>.png and <name>_glowmask.png (GeckoLib's emissive layer). Texture variants (a second phase)
reuse the same UV layout with other materials or details: <name><suffix>.png (+ its glow mask).
Conventions: the model faces north (-z); its right side is -x (as in the vanilla player model)."""
import json, math, os, random
from PIL import Image

LIT = {'up': 1.12, 'down': 0.68, 'north': 1.0, 'south': 0.88, 'east': 0.95, 'west': 0.84}

def clamp(v): return max(0, min(255, int(v)))
def shade(rgb, k): return tuple(clamp(c * k) for c in rgb)
def mix(a, b, t): return tuple(clamp(a[i] * (1 - t) + b[i] * t) for i in range(3))

class Model:
    def __init__(s, name, density, mats, vb=(4, 4)):
        s.name, s.d, s.mats = name, density, mats
        s.bones, s.faces, s.by = [], [], {}
        s.vbw, s.vbh = vb
    def bone(s, name, parent=None, pivot=(0, 0, 0), rotation=None):
        b = {'name': name, 'pivot': [round(v, 3) for v in pivot]}
        if parent: b['parent'] = parent
        if rotation: b['rotation'] = [round(v, 3) for v in rotation]
        b['cubes'] = []
        s.bones.append(b); s.by[name] = b
        return name
    def cube(s, bone, origin, size, mat, detail=None, inflate=0, rotation=None, pivot=None, skip=(), dens=None):
        """mat: a material name, or {face: name, '*': default}; detail: {face: painter name}; skip: faces left out."""
        c = {'origin': [round(v, 3) for v in origin], 'size': [round(max(v, 0.01), 3) for v in size]}
        if inflate: c['inflate'] = inflate
        if rotation: c['rotation'] = [round(v, 3) for v in rotation]; c['pivot'] = [round(v, 3) for v in (pivot or origin)]
        x, y, z = size
        dims = {'north': (x, y), 'south': (x, y), 'east': (z, y), 'west': (z, y), 'up': (x, z), 'down': (x, z)}
        c['uv'] = {}
        for f, (w, h) in dims.items():
            if f in skip: continue
            m = mat if not isinstance(mat, dict) else mat.get(f, mat.get('*'))
            dd = dens or s.d
            tw, th = max(1, int(math.ceil(w / dd))), max(1, int(math.ceil(h / dd)))
            s.faces.append([c, f, tw, th, m, (detail or {}).get(f)])
        s.by[bone]['cubes'].append(c)
        return c
    def box(s, bone, center, size, mat, **k):
        """a cube by its centre"""
        return s.cube(bone, (center[0] - size[0] / 2, center[1] - size[1] / 2, center[2] - size[2] / 2), size, mat, **k)

    def build(s, assets, seed, variants=None, details=None):
        """variants: {suffix: {'mats': {name: spec}, 'details': {painter: fn}}}; details: {painter name: fn}"""
        W = 256
        order = sorted(range(len(s.faces)), key=lambda i: (-s.faces[i][3], -s.faces[i][2]))
        x = y = rowh = 0
        place = {}
        for i in order:
            c, f, tw, th, m, det = s.faces[i]
            if tw > W: raise ValueError('%s: a face of %d texels is wider than the atlas' % (s.name, tw))
            if x + tw > W: x, y, rowh = 0, y + rowh, 0
            place[i] = (x, y); x += tw; rowh = max(rowh, th)
        H = 1
        while H < y + rowh: H *= 2
        for i, (c, f, tw, th, m, det) in enumerate(s.faces):
            u, v = place[i]
            c['uv'][f] = {'uv': [u, v], 'uv_size': [tw, th]}
        for b in s.bones:
            if not b['cubes']: del b['cubes']
        geo = {'format_version': '1.12.0', 'minecraft:geometry': [{
            'description': {'identifier': 'geometry.' + s.name, 'texture_width': W, 'texture_height': H,
                            'visible_bounds_width': s.vbw, 'visible_bounds_height': s.vbh, 'visible_bounds_offset': [0, s.vbh / 2, 0]},
            'bones': s.bones}]}
        os.makedirs(os.path.join(assets, 'geo/entity'), exist_ok=True)
        os.makedirs(os.path.join(assets, 'textures/entity'), exist_ok=True)
        json.dump(geo, open(os.path.join(assets, 'geo/entity', s.name + '.geo.json'), 'w'), separators=(',', ':'))
        out = {'': (s.mats, details or {})}
        for suf, var in (variants or {}).items():
            mm = dict(s.mats); mm.update(var.get('mats', {}))
            dd = dict(details or {}); dd.update(var.get('details', {}))
            out[suf] = (mm, dd)
        for suf, (mats, dets) in out.items():
            rnd = random.Random(seed)
            tex = Image.new('RGBA', (W, H), (0, 0, 0, 0)); glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            tp, gp = tex.load(), glow.load()
            for i, (c, f, tw, th, m, det) in enumerate(s.faces):
                u, v = place[i]
                spec = mats[m]
                paint(tp, gp, u, v, tw, th, spec, f, rnd)
                if det:
                    fn = dets.get(det)
                    if fn: fn(tp, gp, u, v, tw, th, f, rnd, mats)
            tex.save(os.path.join(assets, 'textures/entity', s.name + suf + '.png'))
            glow.save(os.path.join(assets, 'textures/entity', s.name + suf + '_glowmask.png'))
        return W, H

def put(tp, gp, x, y, rgb, glow=False, a=255):
    tp[x, y] = tuple(rgb) + (a,)
    if glow: gp[x, y] = tuple(rgb) + (255,)

def paint(tp, gp, u, v, w, h, m, face, rnd):
    """m: {'rgb', 'pat', 'glow', 'var', 'trim', 'line', 'ragged', 'seam', ...}"""
    rgb = m['rgb']; pat = m.get('pat', 'flat'); var = m.get('var', 0.12)
    lit = LIT[face] if not m.get('glow') else 1.0
    for i in range(w):
        for j in range(h):
            k = lit * (1 - var / 2 + rnd.random() * var)
            col = rgb
            if pat == 'cloth':
                if (i % 3 == 0) ^ (j % 4 == 0): k *= 0.94
                if m.get('trim') and face in ('north', 'south', 'east', 'west') and (j >= h - 1 or (m.get('trimTop') and j == 0)): col = m['trim']
                if m.get('stripe') and (i // max(1, w // 6)) % 2 == 0 and face in ('north', 'south'): col = mix(col, m['stripe'], 0.35)
            elif pat == 'scales':
                if (i + (j // 2) % 2 * 2) % 4 == 0 or j % 3 == 0: col = shade(rgb, 0.72)
                if (i * 3 + j * 5) % 11 == 0: col = shade(rgb, 1.25)
            elif pat == 'metal':
                k = lit * (0.85 + 0.3 * (j / max(1, h - 1)) * (0.6 if face == 'down' else 1))
                if i % 5 == 0 or j % 6 == 0: col = shade(rgb, 0.7)
                if (i + j) % 9 == 0: col = shade(rgb, 1.3)
            elif pat == 'hair':
                k *= 0.82 + 0.3 * ((i * 7 + j * 3) % 5) / 4
                if i % 2 == 0: k *= 0.93
            elif pat == 'wood':
                if j % 3 == 0: col = shade(rgb, 0.8)
                if (i * 13 + j * 7) % 17 == 0: col = shade(rgb, 0.6)
            elif pat == 'skin':
                k *= 1 - 0.05 * ((i + j) % 3 == 0)
            elif pat == 'membrane':
                if i % 6 == 0 or (i + j) % 13 == 0: col = shade(rgb, 0.65)
            elif pat == 'fire':
                t = (1 - j / max(1, h - 1)) if not m.get('fireDown') else j / max(1, h - 1)
                t = max(0.0, min(1.0, t * (0.75 + rnd.random() * 0.5)))
                col = mix(m.get('ember', (50, 6, 8)), rgb, t)
                if t > 0.82: col = mix(col, (255, 190, 90), (t - 0.82) * 4)
            elif pat == 'bone':
                if (i * 5 + j * 3) % 7 == 0: col = shade(rgb, 0.85)
            a = 255
            if (m.get('ragged') and face == 'down') or (m.get('raggedTop') and face == 'up'):
                tp[u + i, v + j] = (0, 0, 0, 0)        # a torn edge has no flat face
                continue
            if m.get('ragged') and face in ('north', 'south', 'east', 'west'):
                # a torn hem: notches eaten out of the bottom rows
                cut = int(abs(math.sin(i * 1.7 + u * 0.3)) * m['ragged'] + rnd.random() * 1.5)
                if j >= h - cut: a = 0
            if m.get('raggedEdge') and face in ('north', 'south'):
                cut = int(abs(math.sin(j * 1.3 + v * 0.7)) * m['raggedEdge'] + rnd.random() * 1.2)
                if i >= w - cut or (m.get('bothEdges') and i < cut): a = 0
            if m.get('raggedTop') and face in ('north', 'south', 'east', 'west'):
                cut = int(abs(math.sin(i * 1.1 + u * 0.37)) * m['raggedTop'] + rnd.random() * 2)
                if j < cut: a = 0
            if a == 0:
                tp[u + i, v + j] = (0, 0, 0, 0)
                continue
            tp[u + i, v + j] = shade(col, k) + (255,)
            if m.get('glow'):
                if pat == 'fire':
                    if sum(col) > 330: gp[u + i, v + j] = col + (255,)
                else: gp[u + i, v + j] = shade(rgb, 1.0) + (255,)
            if m.get('line') and pat == 'metal' and face != 'up' and face != 'down':
                # circuit traces: a rail every 8 rows, short drops between, a node where they meet
                if (j % 10 == 4 and i % 9 not in (0, 8)) or (i % 9 == 4 and j % 10 == 5):
                    put(tp, gp, u + i, v + j, m['line'], True)
    # glowing seams: cracks that wander over the face (lava veins, cursed runes, scale seams)
    seam = m.get('seam')
    if seam:
        n = max(1, int(w * h * m.get('seamDensity', 0.02)))
        for _ in range(n):
            x, y = rnd.randrange(w), rnd.randrange(h)
            for _ in range(rnd.randint(2, 6)):
                if tp[u + x, v + y][3] == 0: break
                put(tp, gp, u + x, v + y, seam, m.get('seamGlow', True))
                x = max(0, min(w - 1, x + rnd.choice((-1, 0, 1)))); y = max(0, min(h - 1, y + rnd.choice((-1, 0, 1, 1))))
    rune = m.get('rune')
    if rune and face in ('north', 'south', 'east', 'west') and w >= 3 and h >= 4:
        for j in range(1, h - 1, 4):
            for i in range(1 + (j // 4) % 2, w - 1, 3):
                if rnd.random() < 0.5: put(tp, gp, u + i, v + j, rune, True)

# ------------------------------------------------------------------ helpers for detail painters
def rect(tp, gp, u, v, x0, y0, x1, y1, rgb, glow=False, w=None, h=None):
    for i in range(int(x0), int(x1)):
        for j in range(int(y0), int(y1)):
            if w is not None and not (0 <= i < w and 0 <= j < h): continue
            put(tp, gp, u + i, v + j, rgb, glow)

def frac(w, f): return max(0, min(w - 1, int(round(w * f))))

# ------------------------------------------------------------------ animation helpers
def kf(d): return {str(round(t, 3)): {'vector': [round(x, 3) if isinstance(x, (int, float)) else x for x in v]} for t, v in d}
def wave(expr_speed, amp, phase=0, base=0):
    return '%s + math.sin(query.anim_time*%s + %s)*%s' % (base, expr_speed, phase, amp)

def rot(v, r, p):
    """a point turned as GeckoLib turns a Bedrock cube or bone (rotation r in degrees about pivot p), in Bedrock coordinates"""
    x, y, z = v[0] - p[0], v[1] - p[1], v[2] - p[2]
    rx, ry, rz = [math.radians(a) for a in r]
    rx, rz = -rx, -rz
    c, s_ = math.cos(rx), math.sin(rx); y, z = y * c - z * s_, y * s_ + z * c
    c, s_ = math.cos(ry), math.sin(ry); x, z = x * c + z * s_, -x * s_ + z * c
    c, s_ = math.cos(rz), math.sin(rz); x, y = x * c - y * s_, x * s_ + y * c
    return (x + p[0], y + p[1], z + p[2])

def spike(m, bone, base, segs, mat, tip=None, dens=None, overlap=1.18):
    """a curved horn / spike / claw: segs = [(length, thickness, rx, rz), ...]; each segment a square-section cube along
    its own +y from the end of the last, turned (rx, 0, rz) about its base. rx > 0 leans it forward (-z), < 0 back;
    rz > 0 leans it toward +x. The last segment can take another material (a glowing tip). Returns the tip point."""
    p = base
    for k, (L, t, rx, rz) in enumerate(segs):
        mt = tip if (tip and k == len(segs) - 1) else mat
        m.cube(bone, (p[0] - t / 2, p[1], p[2] - t / 2), (t, L * overlap, t), mt, rotation=(rx, 0, rz), pivot=p, dens=dens)
        p = rot((p[0], p[1] + L, p[2]), (rx, 0, rz), p)
    return p
