"""A rough preview of a GeckoLib model at rest (no animation): front, three-quarter and back views side by side.
Each texel of each face is drawn as a small quad (painter's algorithm), the glow mask added on top. For checking a
generated model's shape and paint; not exact (GeckoLib's own rotation order and UV orientation may differ slightly).
usage: python3 -I preview_geo.py <geo.json> <texture.png> <out.png> [height px]"""
import json, math, sys
from PIL import Image, ImageDraw

def rot(v, r, p):
    x, y, z = v[0] - p[0], v[1] - p[1], v[2] - p[2]
    rx, ry, rz = [math.radians(a) for a in r]
    # GeckoLib mirrors x and negates the x and y rotations; back in Bedrock coordinates that is x and z negated
    rx, rz = -rx, -rz
    c, s = math.cos(rx), math.sin(rx); y, z = y * c - z * s, y * s + z * c
    c, s = math.cos(ry), math.sin(ry); x, z = x * c + z * s, -x * s + z * c
    c, s = math.cos(rz), math.sin(rz); x, y = x * c - y * s, x * s + y * c
    return (x + p[0], y + p[1], z + p[2])

def main(geo_p, tex_p, out_p, H=520):
    g = json.load(open(geo_p))['minecraft:geometry'][0]
    tex = Image.open(tex_p).convert('RGBA'); tp = tex.load()
    gm = None
    try: gm = Image.open(tex_p[:-4] + '_glowmask.png').convert('RGBA').load()
    except Exception: pass
    bones = {b['name']: b for b in g['bones']}
    def chain(bn):
        out = []
        while bn:
            out.append(bones[bn]); bn = bones[bn].get('parent')
        return out
    quads = []
    for b in g['bones']:
        ch = chain(b['name'])
        for c in b.get('cubes', []):
            o, s = c['origin'], c['size']; inf = c.get('inflate', 0)
            x0, y0, z0 = o[0] - inf, o[1] - inf, o[2] - inf; x1, y1, z1 = o[0] + s[0] + inf, o[1] + s[1] + inf, o[2] + s[2] + inf
            def P(x, y, z):
                v = (x, y, z)
                if 'rotation' in c: v = rot(v, c['rotation'], c.get('pivot', o))
                for bb in ch:
                    if 'rotation' in bb: v = rot(v, bb['rotation'], bb['pivot'])
                return v
            faces = {
                'north': lambda a, bq: P(x0 + (x1 - x0) * a, y1 - (y1 - y0) * bq, z0),
                'south': lambda a, bq: P(x1 - (x1 - x0) * a, y1 - (y1 - y0) * bq, z1),
                'east': lambda a, bq: P(x1, y1 - (y1 - y0) * bq, z0 + (z1 - z0) * a),
                'west': lambda a, bq: P(x0, y1 - (y1 - y0) * bq, z1 - (z1 - z0) * a),
                'up': lambda a, bq: P(x0 + (x1 - x0) * a, y1, z0 + (z1 - z0) * bq),
                'down': lambda a, bq: P(x0 + (x1 - x0) * a, y0, z1 - (z1 - z0) * bq)}
            for f, fn in faces.items():
                uv = c.get('uv', {}).get(f)
                if not uv: continue
                (u, v), (w, h) = uv['uv'], uv['uv_size']
                for i in range(int(w)):
                    for j in range(int(h)):
                        col = tp[int(u + i), int(v + j)]
                        if col[3] == 0: continue
                        if gm and gm[int(u + i), int(v + j)][3]:
                            col = tuple(min(255, int(col[k] * 1.25 + 30)) for k in range(3)) + (255,)
                        a0, a1, b0, b1 = i / w, (i + 1) / w, j / h, (j + 1) / h
                        quads.append(((fn(a0, b0), fn(a1, b0), fn(a1, b1), fn(a0, b1)), col, f))
    xs = [p[0] for q in quads for p in q[0]]; ys = [p[1] for q in quads for p in q[0]]; zs = [p[2] for q in quads for p in q[0]]
    span = max(max(ys) - min(ys), max(xs) - min(xs), max(zs) - min(zs)) * 1.05
    sc = H / span
    views = [('front', 180), ('3/4', 215), ('side', 270), ('back', 0)]
    img = Image.new('RGB', (H * len(views), H), (34, 38, 46)); d = ImageDraw.Draw(img)
    cy = (max(ys) + min(ys)) / 2
    for vi, (nm, ang) in enumerate(views):
        a = math.radians(ang)
        def pr(p):
            x, z = p[0] * math.cos(a) - p[2] * math.sin(a), p[0] * math.sin(a) + p[2] * math.cos(a)
            return (vi * H + H / 2 - x * sc, H / 2 - (p[1] - cy) * sc, z)
        dq = []
        for pts, col, f in quads:
            pp = [pr(p) for p in pts]
            dq.append((sum(p[2] for p in pp) / 4, pp, col))
        dq.sort(key=lambda t: t[0])
        for depth, pp, col in dq:
            d.polygon([(p[0], p[1]) for p in pp], fill=col[:3])
        d.text((vi * H + 6, 6), nm, fill=(200, 200, 200))
    img.save(out_p)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 520)
