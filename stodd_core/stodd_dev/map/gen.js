// STODD Core route map: the island generator in JavaScript.
// A line-for-line port of stodd.core.gen.Route, RouteWeave, IslandFinder, SkyField (lifted / sunken), WorldRules (types and
// names) and Variety, for the default settings (route, sky, island types baked in map/data.json by test/MapDump meta).
// Checked against the mod itself by test/map_check.js (the Java dump of the same seeds must match node for node).
// Works in the browser (window.StoddGen) and in Node (module.exports).
;(function (root) {
  'use strict'

  // ------------------------------------------------------------------ Java arithmetic
  const M64 = (1n << 64n) - 1n
  const GOLDEN = 0x9e3779b97f4a7c15n
  const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer), u64 = new BigUint64Array(f64.buffer)
  function hiWord(x) { f64[0] = x; return u32[1] | 0 }
  function loWord(x) { f64[0] = x; return u32[0] }
  function withHi(x, h) { f64[0] = x; u32[1] = h >>> 0; return f64[0] }
  function bitsOf(x) { f64[0] = x; return u64[0] }

  // java.util.SplittableRandom
  function SR(seed) { this.s = BigInt.asUintN(64, seed) }
  SR.prototype.nextSeed = function () { this.s = (this.s + GOLDEN) & M64; return this.s }
  function mix64(z) {
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & M64
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & M64
    return z ^ (z >> 31n)
  }
  function mix32(z) {
    z = ((z ^ (z >> 33n)) * 0x62a9d9ed799705f5n) & M64
    return Number(BigInt.asIntN(32, (((z ^ (z >> 28n)) * 0xcb24d0a5c88c35b3n) & M64) >> 32n))
  }
  SR.prototype.nextDouble = function () { return Number(mix64(this.nextSeed()) >> 11n) * 1.1102230246251565e-16 }
  SR.prototype.nextInt = function (bound) {
    let r = mix32(this.nextSeed())
    const m = bound - 1
    if ((bound & m) === 0) r &= m
    else for (let u = r >>> 1; ((u + m - (r = u % bound)) | 0) < 0; u = mix32(this.nextSeed()) >>> 1);
    return r
  }

  // StrictMath.hypot (fdlibm e_hypot.c), which Math.hypot is in Java
  function hypot(x, y) {
    let a, b, t1, t2, y1, y2, w, j, k = 0
    let ha = hiWord(x) & 0x7fffffff, hb = hiWord(y) & 0x7fffffff
    if (hb > ha) { a = y; b = x; j = ha; ha = hb; hb = j } else { a = x; b = y }
    a = withHi(a, ha); b = withHi(b, hb)
    if ((ha - hb) > 0x3c00000) return a + b
    if (ha > 0x5f300000) {
      if (ha >= 0x7ff00000) {
        w = a + b
        if (((ha & 0xfffff) | loWord(a)) === 0) w = a
        if (((hb ^ 0x7ff00000) | loWord(b)) === 0) w = b
        return w
      }
      ha -= 0x25800000; hb -= 0x25800000; k += 600
      a = withHi(a, ha); b = withHi(b, hb)
    }
    if (hb < 0x20b00000) {
      if (hb <= 0x000fffff) {
        if ((hb | loWord(b)) === 0) return a
        t1 = withHi(0, 0x7fd00000)
        b *= t1; a *= t1; k -= 1022
        ha = hiWord(a); hb = hiWord(b)
      } else {
        ha += 0x25800000; hb += 0x25800000; k -= 600
        a = withHi(a, ha); b = withHi(b, hb)
      }
    }
    w = a - b
    if (w > b) {
      t1 = withHi(0, ha)
      t2 = a - t1
      w = Math.sqrt(t1 * t1 - (b * (-b) - t2 * (a + t1)))
    } else {
      a = a + a
      y1 = withHi(0, hb)
      y2 = b - y1
      t1 = withHi(0, ha + 0x00100000)
      t2 = a - t1
      w = Math.sqrt(t1 * y1 - (w * (-w) - (t1 * y2 + t2 * b)))
    }
    if (k !== 0) { t1 = withHi(1.0, hiWord(1.0) + (k << 20)); return t1 * w }
    return w
  }
  // Math.round(double) as an int
  function jround(x) { return Math.round(x) | 0 }
  function floorDiv(a, b) { return Math.floor(a / b) }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v }
  function cellKey(i, j) { return i + ',' + j }
  // stodd.core.gen.Hash.hash3: an unsigned 32-bit hash (a Number)
  function hash3(a, b, c) {
    let h = Math.imul(a | 0, 668265261) ^ Math.imul(b | 0, 374761393) ^ (c | 0)
    h = Math.imul(h ^ (h >>> 15), -2048144789)
    h = Math.imul(h ^ (h >>> 13), -1028477387)
    return (h ^ (h >>> 16)) >>> 0
  }
  function scriptSeed(seed) { return Math.trunc(Number(BigInt.asIntN(64, seed)) % 2147483647.0) | 0 }
  // Minecraft's seed box: a whole number is the seed itself, anything else its String.hashCode
  function parseSeed(text) {
    let s = String(text == null ? '' : text).trim()
    if (/^[+-]?\d+$/.test(s)) {
      let v = BigInt(s)
      if (v >= -(1n << 63n) && v < (1n << 63n)) return v
    }
    let h = 0
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0
    return BigInt(h)
  }

  // ------------------------------------------------------------------ the route (stodd.core.gen.Route)
  const START = 0, CHAIN = 1, FAKE = 2, LAUGH = 3
  const HARM = [2, 3, 4, 5, 7, 9, 11]
  const CLIMATES = [[-0.85, -0.55, 0], [-0.7, 0.5, 0], [-0.32, 0.2, 1], [-0.3, -0.6, 1], [0, -0.6, 2], [0.02, 0.22, 2], [0.08, 0.75, 2],
    [0.4, -0.6, 3], [0.4, 0.45, 3], [0.85, -0.85, 4], [0.8, -0.2, 4], [0.85, 0.75, 4]]
  const CLIMATE_NAMES = ['frozen', 'snowy forest', 'cold forest', 'cold rock', 'grassland', 'forest', 'wet forest', 'savanna', 'warm forest', 'desert', 'badlands', 'jungle']

  function Node(id, kind, chain, index, x, z, r) {
    this.id = id; this.kind = kind; this.chain = chain; this.index = index; this.x = x; this.z = z; this.r = r
    this.amp = new Array(7).fill(0); this.ph = new Array(7).fill(0)
    this.wa = 0; this.wb = 0; this.wl = 0; this.peak = 0; this.fall = 0; this.reach = 0
    this.prev = -1; this.next = []; this.poneglyph = false; this.road = -1; this.boss = 0; this.vihitor = false
    this.name = null; this.theme = null; this.depth = 0; this.climate = -1; this.temp = NaN; this.hum = NaN
  }
  Node.prototype.special = function () { return this.kind !== CHAIN || this.road >= 0 }
  Node.prototype.fixed = function () { return this.special() || this.vihitor }
  Node.prototype.bx = function () { return jround(this.x) }
  Node.prototype.bz = function () { return jround(this.z) }

  function Route(seed, p, weave) {
    this.seed = BigInt.asIntN(64, seed)
    this.p = p
    this.grid = new Map()
    this.xMin = -(p.width / 2 | 0); this.xMax = p.width / 2 | 0; this.zMin = -p.back; this.zMax = p.length - p.back
    const rng = new SR(this.seed ^ 406529754273n)
    const nodes = []
    const zEnd = this.zMax - 1500, zLast = zEnd - 4000
    const add = (list, kind, chain, index, x, z, r) => addNode(list, kind, chain, index, x, z, r, rng)
    const start = add(nodes, START, -1, 0, 0, 0, p.startRadius)
    start.peak = 0.42; start.name = p.startName; start.theme = 'wild'
    const n = p.chains, w = p.width / n
    const z0 = Math.min(9000, (zLast - 0) * 0.15), z1 = Math.max(z0 + 2000, zLast - 9000)
    const fan = 1300, appr = 1500
    const chains = [], starts = new Array(n).fill(0)
    const W = weaveCtx(this, weave)
    for (let i = 0; i < n; i++) {
      const ang = n === 1 ? 0 : (-72 + 144 * i / (n - 1)) * 0.017453292519943295
      const lane = this.xMin + (i + 0.5) * w
      const ax = fan * Math.sin(ang), az = fan * Math.cos(ang), dx = appr * Math.sin(ang), dz = zLast - appr * Math.cos(ang)
      const p1 = rng.nextDouble() * 3.141592653589793 * 2, p2 = rng.nextDouble() * 3.141592653589793 * 2
      const w1 = Math.min(200, w * 0.15), w2 = Math.min(90, w * 0.07)
      const path = { ax: ax, az: az, lane: lane, z0: z0, z1: z1, dx: dx, dz: dz, w1: w1, w2: w2, p1: p1, p2: p2 }
      const X = zz => pathX(W, path, zz)
      const list = []
      let z = az
      const first = add(nodes, CHAIN, i, 0, ax, az, this.radius(rng, true))
      list.push(first); starts[i] = first.id
      for (;;) {
        const gap = p.gapMin + rng.nextDouble() * (p.gapMax - p.gapMin)
        let len = 0, px = X(z), pz = z, zz = z
        while (len < gap && zz < dz) {
          zz += 8
          const nx = X(zz)
          len += hypot(nx - px, zz - pz)
          px = nx; pz = zz
        }
        if (zz >= dz - 0.55 * p.gapMin) break
        z = zz
        const t = X(z + 4) - X(z - 4), e = 8, h = hypot(t, e)
        const mid = z > z0 && z < z1
        const off = (rng.nextDouble() * 2 - 1) * (mid ? Math.min(150, w * 0.11) : 50)
        const nx = X(z) + off * (e / h), nz = z - off * (t / h)
        const rad = this.radius(rng, !mid)
        list.push(weaveAdd(W, this, nodes, CHAIN, i, list.length, nx, nz, rad, rng))
      }
      list.push(add(nodes, CHAIN, i, list.length, dx, dz, this.radius(rng, true)))
      chains.push(list)
    }
    const fake = add(nodes, FAKE, -1, 0, 0, zLast, p.fakeRadius)
    fake.peak = 0.62; fake.name = p.fakeName; fake.theme = 'one_piece'
    const laugh = add(nodes, LAUGH, -1, 0, 0, zEnd, p.laughRadius)
    laugh.peak = 0.3
    for (let k = 0; k < laugh.amp.length; k++) laugh.amp[k] *= 0.3
    laugh.name = p.laughName; laugh.theme = 'one_piece'
    start.next = starts.slice()
    for (const l of chains) for (let j = 0; j < l.length; j++) {
      const nd = l[j]
      nd.prev = j === 0 ? start.id : l[j - 1].id
      nd.next = [j + 1 < l.length ? l[j + 1].id : fake.id]
    }
    fake.next = [laugh.id]; fake.prev = -1; laugh.prev = fake.id
    weaveLink(W, chains)
    // the Road Poneglyphs
    const roads = new Array(p.roads).fill(null)
    const perm = []
    for (let k = 0; k < n; k++) perm.push(k)
    for (let k = n - 1; k > 0; k--) { const j = rng.nextInt(k + 1), t = perm[k]; perm[k] = perm[j]; perm[j] = t }
    const at = [0.22, 0.42, 0.62, 0.8]
    for (let j = 0; j < p.roads; j++) {
      const l = chains[perm[j % n]]
      let idx = jround((at[j] + rng.nextDouble() * 0.04) * (l.length - 1))
      idx = Math.max(2, Math.min(l.length - 2, idx))
      let nd = l[idx]
      if (nd.road >= 0) nd = l[Math.min(l.length - 2, idx + 1)]
      nd.road = j
      nd.peak = Math.max(nd.peak, 0.5)
      nd.r = Math.max(nd.r, Math.min(p.radiusMax, 170))
      roads[j] = nd
    }
    if (p.poneglyphEvery > 0) for (const l of chains) {
      const off = 2 + rng.nextInt(p.poneglyphEvery)
      for (let i = 2; i < l.length - 1; i++) {
        const nd = l[i]
        if ((i - off) % p.poneglyphEvery === 0 && i >= off && nd.road < 0) nd.poneglyph = true
      }
    }
    let vih = null
    {
      const l = chains[rng.nextInt(n)]
      for (let k = 4; k < l.length - 2 && vih == null; k++) {
        const nd = l[l.length - 1 - k]
        if (nd.road < 0 && !nd.poneglyph) vih = nd
      }
      if (vih != null) { vih.vihitor = true; vih.r = Math.max(vih.r, Math.min(p.radiusMax, 160)) }
    }
    for (const l of chains) {
      const bo = 3 + rng.nextInt(4)
      for (let i = 1; i < l.length - 1; i++) {
        const nd = l[i], f = i / Math.max(1, l.length - 1)
        if (nd.road >= 0) nd.boss = Math.min(6, 2 + Math.trunc(f * 5))
        else if (!nd.poneglyph && !nd.vihitor && i >= bo && (i - bo) % 7 === 0) nd.boss = Math.min(5, 1 + Math.trunc(f * 5))
      }
    }
    fake.boss = 6
    const lim = p.width / 2.0 - p.calmBelt - 120.0
    for (const nd of nodes) {
      if (Math.abs(nd.x) + 1.45 * nd.r <= lim) continue
      nd.r = Math.max(90, Math.min(nd.r, (lim - Math.abs(nd.x)) / 1.45))
      const ex = Math.abs(nd.x) + 1.45 * nd.r - lim
      if (ex > 0) nd.x = nd.x - Math.sign(nd.x) * ex
    }
    separate(nodes)
    for (const nd of nodes) { nd.fall = 170.0 + 0.55 * nd.r; nd.reach = nd.r * 1.5699999999999998 + nd.fall + 8.0 }
    this.nodes = nodes; this.start = start; this.fake = fake; this.laugh = laugh; this.roads = roads
    this.chainNodes = chains.map(l => l.map(nd => nd.id))
    this.fogRadius = jround(laugh.r * 1.45 + 450.0)
    this.barrierZ = jround(laugh.z - this.fogRadius)
    this.vihitor = vih
    const span = Math.max(1.0, laugh.z - start.z)
    for (const nd of nodes) nd.depth = clamp01((nd.z - start.z) / span)
    for (const nd of nodes) this.index(nd)
    this.climates()
    this.summary = W.summary
    this.woven = W.summary.indexOf('woven') === 0
  }
  Route.prototype.radius = function (rng, cap) {
    const u = rng.nextDouble()
    let r = this.p.radiusMin + (this.p.radiusMax - this.p.radiusMin) * Math.pow(u, 1.3)
    if (rng.nextDouble() < 0.1) r *= 1.32
    if (cap) r = Math.min(r, 175.0)
    return Math.min(r, 340.0)
  }
  function addNode(list, kind, chain, index, x, z, r, rng) {
    const nd = new Node(list.length, kind, chain, index, x, z, r)
    const base = [0.16, 0.09, 0.05, 0.035, 0.022, 0.016, 0.012]
    for (let k = 0; k < 7; k++) {
      nd.amp[k] = base[k] * (k === 0 ? 0.15 + 0.85 * rng.nextDouble() : 0.35 + 0.65 * rng.nextDouble())
      nd.ph[k] = rng.nextDouble() * 3.141592653589793 * 2.0
    }
    nd.wa = rng.nextDouble() * 3.141592653589793 * 2.0
    nd.wb = rng.nextDouble() * 3.141592653589793 * 2.0
    nd.wl = 0.55 + 0.25 * rng.nextDouble()
    const t = (r - 100.0) / 230.0
    nd.peak = 0.22 + 0.45 * clamp01(t) + 0.12 * rng.nextDouble()
    list.push(nd)
    return nd
  }
  function separate(a) {
    for (let pass = 0; pass < 4; pass++) {
      let moved = false
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
        const A = a[i], B = a[j]
        const d = hypot(A.x - B.x, A.z - B.z), need = 1.45 * (A.r + B.r) + 140.0
        if (!(d < need)) continue
        const m = Math.max(0, (d - 140.0) / 1.45)
        const fa = A.fixed(), fb = B.fixed()
        if (fa && fb) continue
        if (fa) B.r = Math.max(70.0, Math.min(B.r, m - A.r))
        else if (fb) A.r = Math.max(70.0, Math.min(A.r, m - B.r))
        else { const f = m / (A.r + B.r); A.r = Math.max(70.0, A.r * f); B.r = Math.max(70.0, B.r * f) }
        moved = true
      }
      if (!moved) break
    }
  }
  Route.prototype.index = function (nd) {
    const i0 = floorDiv(Math.floor(nd.x - nd.reach) | 0, 512), i1 = floorDiv(Math.ceil(nd.x + nd.reach) | 0, 512)
    const j0 = floorDiv(Math.floor(nd.z - nd.reach) | 0, 512), j1 = floorDiv(Math.ceil(nd.z + nd.reach) | 0, 512)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = cellKey(i, j)
      const l = this.grid.get(k)
      if (l == null) this.grid.set(k, [nd.id]); else l.push(nd.id)
    }
  }
  Route.prototype.climates = function () {
    const rng = new SR(this.seed ^ 1441264056408702n)
    const set = (nd, c) => { nd.climate = c; nd.temp = CLIMATES[c][0]; nd.hum = CLIMATES[c][1] }
    set(this.start, 5)
    if (this.fake) set(this.fake, 10)
    if (this.laugh) set(this.laugh, 7)
    for (const l of this.chainNodes) {
      let prev = 5
      for (const id of l) {
        const nd = this.nodes[id]
        let c = -1
        for (let t = 0; t < 40 && c < 0; t++) {
          const k = rng.nextInt(CLIMATES.length)
          if (k === prev) continue
          if (t < 30 && CLIMATES[k][2] === CLIMATES[prev][2]) continue
          c = k
        }
        if (c < 0) c = (prev + 5) % CLIMATES.length
        set(nd, c)
        prev = c
      }
    }
  }
  function coast(nd, dx, dz) {
    const a = Math.atan2(dz, dx)
    let s = 1.0
    for (let k = 0; k < 7; k++) s += nd.amp[k] * Math.sin(HARM[k] * a + nd.ph[k])
    return nd.r * s
  }
  function value(nd, x, z) {
    const dx = x - nd.x, dz = z - nd.z
    if (Math.abs(dx) > nd.reach || Math.abs(dz) > nd.reach) return -1.0
    const L = nd.r * nd.wl
    const wx = dx + 0.12 * nd.r * Math.sin(dz / L + nd.wa)
    const wz = dz + 0.12 * nd.r * Math.sin(dx / L + nd.wb)
    const d = hypot(wx, wz)
    if (d >= nd.reach) return -1.0
    const c = coast(nd, wx, wz)
    if (d <= c) return -0.19 + (nd.peak - -0.19) * (1 - Math.pow(d / c, 1.7))
    const u = (d - c) / nd.fall
    if (u >= 1.0) return -1.0
    return -0.19 + -0.81 * (u * (2.0 - u))
  }
  Route.prototype.at = function (x, z) {
    const l = this.grid.get(cellKey(floorDiv(x, 512), floorDiv(z, 512)))
    if (l == null) return -1.0
    let best = -1.0
    for (const id of l) { const v = value(this.nodes[id], x, z); if (v > best) best = v }
    return best
  }
  Route.prototype.nodeAt = function (x, z) {
    const l = this.grid.get(cellKey(floorDiv(Math.floor(x) | 0, 512), floorDiv(Math.floor(z) | 0, 512)))
    if (l == null) return null
    let best = null, bd = Number.MAX_VALUE
    for (const id of l) {
      const nd = this.nodes[id]
      const d = hypot(x - nd.x, z - nd.z)
      if (d <= nd.r * 1.55 + 40.0 && d / nd.r < bd) { bd = d / nd.r; best = nd }
    }
    return best
  }
  // the coast of a route island at angle a (radians, from east towards south), unwarped: for drawing
  Route.prototype.coastAt = function (nd, a) { return coast(nd, Math.cos(a), Math.sin(a)) }
  Route.prototype.node = function (i) { return i >= 0 && i < this.nodes.length ? this.nodes[i] : null }
  Route.prototype.liftOverride = function (isl) {
    const nd = this.nodeAt(isl.cx, isl.cz)
    if (nd == null) return -1
    if (nd.vihitor) return 1
    if (nd.kind === LAUGH) return 1
    if (nd.special()) return 0
    return -1
  }
  Route.prototype.maySinkBase = function (isl) {
    const nd = this.nodeAt(isl.cx, isl.cz)
    return nd == null || !(nd.special() || nd.poneglyph || nd.vihitor || nd.boss > 0)
  }
  Route.prototype.forcedTheme = function (rules, x, z) {
    const nd = this.nodeAt(x, z)
    if (nd == null || nd.theme == null || hypot(x - nd.x, z - nd.z) > nd.r) return null
    return rules.byId[nd.theme] || null
  }
  Route.prototype.forcedName = function (x, z) {
    const nd = this.nodeAt(x, z)
    if (nd == null || nd.name == null || hypot(x - nd.x, z - nd.z) > nd.r) return null
    return nd.name
  }

  // ------------------------------------------------------------------ woven routes (stodd.core.gen.RouteWeave)
  function weaveCtx(route, weave) {
    const p = route.p
    const c = { route: route, on: !!weave, z0: NaN, z1: NaN, paths: new Map(), shared: new Set(), lastMerge: new Map(), merged: 0, pushed: 0, last: new Map(), summary: 'straight' }
    const half = p.width / 2.0, margin = p.calmBelt + 120 + 1.45 * p.radiusMax
    c.lo = -half + margin; c.hi = half - margin
    c.merge = Math.max(200, 0.4 * p.gapMin); c.gap = p.gapMin
    if (c.hi - c.lo < 600) c.on = false
    return c
  }
  function straightX(p, z) {
    let b
    if (z <= p.z0) { const t = clamp01((z - p.az) / Math.max(1, p.z0 - p.az)); b = p.ax + (p.lane - p.ax) * (1 - (1 - t) * (1 - t)) }
    else if (z >= p.z1) { const t = clamp01((z - p.z1) / Math.max(1, p.dz - p.z1)); b = p.lane + (p.dx - p.lane) * t * t * (3 - 2 * t) }
    else b = p.lane
    return b + clamp01((z - p.z0) / 3000) * clamp01((p.z1 - z) / 3000) * (p.w1 * Math.sin(z / 7300 + p.p1) + p.w2 * Math.sin(z / 2300 + p.p2))
  }
  function pathX(c, p, z) {
    if (!c.on) return straightX(p, z)
    let k = c.paths.get(p)
    if (k == null) { k = shape(c, p); c.paths.set(p, k) }
    if (z <= p.z0) {
      const m0 = mid(c, k, p, p.z0)
      const t = clamp01((z - p.az) / Math.max(1, p.z0 - p.az))
      return p.ax + (m0 - p.ax) * (1 - (1 - t) * (1 - t))
    }
    if (z >= p.z1) {
      const m1 = mid(c, k, p, p.z1)
      const t = clamp01((z - p.z1) / Math.max(1, p.dz - p.z1))
      return m1 + (p.dx - m1) * t * t * (3 - 2 * t)
    }
    return mid(c, k, p, z)
  }
  function shape(c, p) {
    if (Number.isNaN(c.z0)) { c.z0 = p.z0; c.z1 = p.z1 }
    const s = BigInt.asUintN(64, c.route.seed * 0x9E3779B97F4A7C15n) ^ bitsOf(p.p1) ^ (bitsOf(p.p2) >> 7n)
    const r = new SR(s)
    const P = c.route.p
    const n = Math.max(1, P.chains)
    const lane = Math.floor((p.lane + P.width / 2.0) / Math.max(1.0, P.width / n)) | 0
    const dir = (lane % 2 === 0 ? 1 : -1) * (r.nextDouble() < 0.25 ? -1 : 1)
    const slope = dir * (0.3 + 0.55 * r.nextDouble())
    const a = 250 + 650 * r.nextDouble(), pa = 2600 + 2400 * r.nextDouble(), ph = r.nextDouble() * 6.283185307179586
    const b = 90 + 120 * r.nextDouble(), pb = 700 + 500 * r.nextDouble(), pq = r.nextDouble() * 6.283185307179586
    return [slope, a, pa, ph, b, pb, pq]
  }
  function mid(c, k, p, z) {
    const v = p.lane + k[0] * (z - p.z0) + k[1] * Math.sin(z / k[2] + k[3]) + k[4] * Math.sin(z / k[5] + k[6])
    return fold(v, c.lo, c.hi)
  }
  function fold(v, lo, hi) {
    const span = hi - lo
    if (span <= 0) return (lo + hi) / 2
    let u = (v - lo) % (2 * span)
    if (u < 0) u += 2 * span
    if (u > span) u = 2 * span - u
    return lo + u
  }
  function weaveAdd(c, r, nodes, kind, chain, index, x, z, radius, rng) {
    if (c.on && kind === 1 && index >= 2 && !Number.isNaN(c.z0) && z > c.z0 + 1500 && z < c.z1 - 1500) {
      const last = c.lastMerge.get(chain)
      if (last == null || last < index - 3) {
        let best = null, bd = c.merge
        for (const nd of nodes) {
          if (nd.kind !== 1 || nd.chain === chain || c.shared.has(nd)) continue
          const d = hypot(nd.x - x, nd.z - z)
          if (d < bd) { bd = d; best = nd }
        }
        if (best != null) {
          c.shared.add(best); c.lastMerge.set(chain, index); c.last.set(chain, best); c.merged++
          return best
        }
      }
    }
    if (c.on && kind === 1) {
      let from = c.last.get(chain)
      if (from == null) for (const nd of nodes) if (nd.kind === 1 && nd.chain === chain) from = nd
      const ownGap = 0.75 * c.gap
      let worst = shortfall(nodes, chain, x, z, radius, ownGap)
      if (worst > 0) {
        let ux = 0, uz = 1
        if (from != null) { const d = hypot(x - from.x, z - from.z); if (d > 1) { ux = (x - from.x) / d; uz = (z - from.z) / d } }
        let bx = x, bz = z, clear = false
        const nx = -uz, nz = ux
        for (let k = 1; k <= 24 && !clear; k++) {
          for (let side = -1; side <= 1 && !clear; side += 2) {
            const tx = x + side * nx * 40 * k, tz = z + side * nz * 40 * k
            if (tx < c.lo || tx > c.hi) continue
            const f = shortfall(nodes, chain, tx, tz, radius, ownGap)
            if (f < worst) { worst = f; bx = tx; bz = tz; clear = f <= 0 }
          }
        }
        let px = bx, pz = bz
        for (let pass = 0; pass < 4 && !clear; pass++) {
          const nd = crowded(nodes, chain, px, pz, radius)
          if (nd == null) break
          let dx = px - nd.x, dz = pz - nd.z, d = hypot(dx, dz)
          const sep = 1.45 * (radius + nd.r) + 140
          if (d < 1) { dx = ux; dz = uz; d = 1 }
          px = Math.max(c.lo, Math.min(c.hi, nd.x + dx / d * sep))
          pz = nd.z + dz / d * sep
          const f = shortfall(nodes, chain, px, pz, radius, ownGap)
          if (f < worst) { worst = f; bx = px; bz = pz; clear = f <= 0 }
        }
        x = bx; z = bz
        c.pushed++
      }
      const own = addNode(nodes, kind, chain, index, x, z, radius, rng)
      c.last.set(chain, own)
      return own
    }
    return addNode(nodes, kind, chain, index, x, z, radius, rng)
  }
  function shortfall(nodes, chain, x, z, radius, own) {
    let most = -1e18
    for (const nd of nodes) {
      const d = hypot(x - nd.x, z - nd.z)
      let sep = 1.45 * (radius + nd.r) + 140
      if (nd.kind === 1 && nd.chain === chain) {
        if (own < 0) continue
        sep = Math.min(sep, own)
      }
      most = Math.max(most, sep - d)
    }
    return most
  }
  function crowded(nodes, chain, x, z, radius) {
    let worst = null, most = 0
    for (const nd of nodes) {
      if (nd.kind === 1 && nd.chain === chain) continue
      const d = hypot(x - nd.x, z - nd.z), sep = 1.45 * (radius + nd.r) + 140
      if (d < sep && sep - d > most) { most = sep - d; worst = nd }
    }
    return worst
  }
  function weaveLink(c, chains) {
    if (!c.on) { c.summary = 'straight'; return }
    const next = new Map(), prev = new Map()
    for (let ci = 0; ci < chains.length; ci++) {
      const l = chains[ci]
      for (let i = 0; i < l.length; i++) {
        const nd = l[i]
        if (!c.shared.has(nd)) continue
        let s = next.get(nd)
        if (s == null) { s = []; next.set(nd, s) }
        const to = i + 1 < l.length ? l[i + 1].id : (nd.next != null && nd.next.length > 0 ? nd.next[0] : -1)
        if (to < 0) continue
        if (ci === nd.chain) {
          const o = [to]
          for (const v of s) if (o.indexOf(v) < 0) o.push(v)
          s.length = 0
          for (const v of o) s.push(v)
          prev.set(nd, i === 0 ? -1 : l[i - 1].id)
        } else if (s.indexOf(to) < 0) s.push(to)
      }
    }
    for (const [nd, s] of next) {
      if (s.length > 0) nd.next = s.slice()
      const pv = prev.get(nd)
      if (pv != null && pv >= 0) nd.prev = pv
    }
    c.summary = 'woven, ' + c.merged + ' shared island' + (c.merged === 1 ? '' : 's') + ', ' + c.pushed + ' moved clear where chains cross'
  }
  Route.prototype.before = function (nd) {
    const out = []
    if (nd.prev >= 0) out.push(nd.prev)
    const seen = new Set(out)
    for (const m of this.nodes) {
      if (m == null || m.next == null || m.id === nd.id) continue
      for (const k of m.next) if (k === nd.id && m.kind === 1 && !seen.has(m.id)) { seen.add(m.id); out.push(m.id) }
    }
    return out
  }

  // ------------------------------------------------------------------ islands (stodd.core.gen.IslandFinder)
  function pack(x, z) { return x + ',' + z }
  function Island(cx, cz, peakX, peakZ, lattice) {
    this.cx = cx; this.cz = cz; this.peakX = peakX; this.peakZ = peakZ; this.lattice = lattice
    this.radius = jround(Math.sqrt(lattice.size * 32.0 * 32.0 / 3.141592653589793))
    this.key = cx + ',' + cz
  }
  Island.prototype.contains = function (x, z) {
    const gx = floorDiv(x, 32) * 32, gz = floorDiv(z, 32) * 32
    const L = this.lattice
    return L.has(pack(gx, gz)) || L.has(pack(gx + 32, gz)) || L.has(pack(gx, gz + 32)) || L.has(pack(gx + 32, gz + 32))
  }
  function Finder(field, thr, peakStep, cell) {
    this.field = field; this.thr = thr; this.peakStep = Math.max(8, peakStep); this.cell = cell; this.byLattice = new Map()
  }
  Finder.prototype.climb = function (x, z, step) {
    let bx = x, bz = z, best = this.field(x, z)
    for (let it = 0; it < 200; it++) {
      let moved = false
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dz === 0) continue
        const v = this.field(bx + dx * step, bz + dz * step)
        if (v > best + 1.0E-5) { best = v; bx += dx * step; bz += dz * step; moved = true }
      }
      if (!moved) { if (step <= 8) break; step = step / 2 | 0 }
    }
    return [bx, bz]
  }
  const r32 = v => Math.round(Math.fround(Math.fround(v) / 32))
  Finder.prototype.islandAt = function (x, z) {
    if (!(this.field(x, z) >= this.thr)) return null
    const gx = r32(x) * 32, gz = r32(z) * 32
    let isl = this.byLattice.get(pack(gx, gz))
    if (isl != null) return isl
    let start = null
    if (this.field(gx, gz) >= this.thr) start = [gx, gz]
    else {
      const c = this.climb(x, z, this.peakStep)
      const px = r32(c[0]) * 32, pz = r32(c[1]) * 32
      outer: for (let rr = 0; rr <= 2; rr++) for (let i = -rr; i <= rr; i++) for (let j = -rr; j <= rr; j++) {
        const tx = px + i * 32, tz = pz + j * 32
        if (this.field(tx, tz) >= this.thr) { start = [tx, tz]; break outer }
      }
      if (start == null) return null
      isl = this.byLattice.get(pack(start[0], start[1]))
      if (isl != null) return isl
    }
    const f = this.flood(start[0], start[1])
    if (this.byLattice.size > 400000) this.byLattice.clear()
    for (const k of f.lattice) if (!this.byLattice.has(k)) this.byLattice.set(k, f)
    const got = this.byLattice.get(pack(start[0], start[1]))
    return got != null ? got : f
  }
  Finder.prototype.flood = function (x0, z0) {
    const seen = new Set([pack(x0, z0)]), val = new Map(), queue = [[x0, z0]]
    let qh = 0
    let bestX = x0, bestZ = z0, best = this.field(x0, z0)
    val.set(pack(x0, z0), best)
    const lattice = new Set()
    const N = [[32, 0], [-32, 0], [0, 32], [0, -32]]
    while (qh < queue.length && lattice.size < 6000) {
      const q = queue[qh++], qx = q[0], qz = q[1], qk = pack(qx, qz)
      lattice.add(qk)
      const v = val.get(qk)
      if (v > best || (v === best && (qx < bestX || (qx === bestX && qz < bestZ)))) { best = v; bestX = qx; bestZ = qz }
      for (const o of N) {
        const nx = qx + o[0], nz = qz + o[1]
        if (Math.abs(nx - x0) > 1800 || Math.abs(nz - z0) > 1800) continue
        const k = pack(nx, nz)
        if (seen.has(k)) continue
        seen.add(k)
        const fv = this.field(nx, nz)
        if (fv < this.thr) continue
        val.set(k, fv)
        queue.push([nx, nz])
      }
    }
    const half = this.cell / 2 | 0
    const c = this.climb(bestX, bestZ, 16)
    const cx = floorDiv(c[0], this.cell) * this.cell + half, cz = floorDiv(c[1], this.cell) * this.cell + half
    return new Island(cx, cz, c[0], c[1], lattice)
  }

  // ------------------------------------------------------------------ island types and names (WorldRules, Variety, TypeRules)
  // off: the island types whose mod is missing (06_discover.js): never rolled, and their band never wins
  function Rules(data, off) {
    const R = data.rules
    const nul = v => (v === 'null' || v == null ? null : v)
    this.themes = R.themes.map(t => ({ id: t.id, name: t.name, color: t.color, weight: t.weight, chance: t.chance, hidden: t.hidden, active: t.active, minOriginDistance: nul(t.minOriginDistance) }))
    this.byId = {}
    for (const t of this.themes) this.byId[t.id] = t
    off = off || new Set()
    this.rolled = R.rolled.map(t => this.byId[t.id]).filter(t => !off.has(t.id))
    this.bands = R.bands.map(b => ({ id: b.id, lo: b.lo, hi: b.hi, minOriginDistance: nul(b.minOriginDistance), on: b.on && !off.has(b.id) }))
    this.cityMin = R.cityMinOriginDistance
    this.names = data.names
    this.syllables = data.syllables
    this.types = data.types       // id -> { sky, sunken, city } (null = the world's own chance)
  }
  Rules.prototype.roll = function (x, z, s) { return (hash3(x - 31337, z + 4177, s ^ 739982445) % 10000) / 10000.0 }
  Rules.prototype.pickRolled = function (h) {
    if (this.rolled.length === 0) return this.byId.wild || this.themes[0]
    let W = 0
    for (const t of this.rolled) W += t.weight
    let v = h % Math.max(1, Math.round(W))
    for (const t of this.rolled) { v -= t.weight; if (v < 0) return t }
    return this.rolled[0]
  }
  Rules.prototype.rawTheme = function (route, x, z, s) {
    const f = route.forcedTheme(this, x, z)
    if (f != null) return f
    let t = this.pickRolled(hash3(x, z, s))
    const v = this.roll(x, z, s)
    const d = Math.sqrt(x * x + z * z)
    for (const b of this.bands) {
      if (v < b.lo || v >= b.hi) continue
      const bt = this.byId[b.id]
      const min = b.minOriginDistance != null ? b.minOriginDistance : this.cityMin
      if (bt != null && b.on && d >= min) t = bt
      break
    }
    return t
  }
  Rules.prototype.islandName = function (type, h) {
    const S = this.syllables, n = S.length
    const a = S[h % n], b = S[Math.floor(h / 32) % n]
    const c = Math.floor(h / 1024) % 3 === 0 ? S[Math.floor(h / 8192) % n] : ''
    const base = a + b + c
    const word = base.charAt(0).toUpperCase() + base.substring(1)
    let l = this.names[type]
    if (l == null || l.length === 0) l = this.names.wild
    if (l == null || l.length === 0) return word
    return word + ' ' + l[Math.floor(h / 262144) % l.length]
  }
  Rules.prototype.shares = function (id) { const t = this.types[id]; return t == null ? null : [t.sky == null ? NaN : t.sky, t.sunken == null ? NaN : t.sunken] }
  Rules.prototype.isCity = function (id) { if (id == null) return false; const t = this.types[id]; return t != null ? !!t.city : id.indexOf('city') === 0 }
  Rules.prototype.category = function (t) { return t == null ? '' : this.isCity(t.id) ? 'city' : t.id }
  Rules.prototype.floats = function (t) { if (t == null) return false; const s = this.shares(t.id); return s != null && !Number.isNaN(s[0]) && s[0] >= 0.999 }
  Rules.prototype.grounded = function (t) { if (t == null) return false; const s = this.shares(t.id); return s != null && s[0] === 0 && s[1] === 0 }

  // ------------------------------------------------------------------ the world: route + islands + types + lifted / sunken
  function World(seed, data, weave, off) {
    this.seed = BigInt.asIntN(64, seed)
    this.data = data
    this.ss = scriptSeed(this.seed)
    this.rules = new Rules(data, off)
    this.route = new Route(this.seed, data.route, weave)
    this.sky = data.sky
    const r = this.route
    this.finder = new Finder((x, z) => r.at(x, z), data.sky.landThreshold, data.sky.peakStep, data.sky.cell)
    this.hseed = (Number(BigInt.asIntN(32, this.seed ^ (BigInt.asUintN(64, this.seed) >> 32n))) ^ 1374101373) | 0
    this.themeMemo = new Map(); this.liftMemo = new Map(); this.domeMemo = new Map(); this.sinkMemo = new Map()
  }
  World.prototype.clash = function (t, prev, lifted) {
    const R = this.rules
    if (t == null) return false
    if (lifted && R.grounded(t)) return true
    if (prev == null) return false
    if (R.category(t) === R.category(prev)) return true
    return R.floats(t) && R.floats(prev)
  }
  World.prototype.nodeTheme = function (nd, depth) {
    const R = this.rules, r = this.route
    if (nd == null) return null
    if (nd.theme != null) return R.byId[nd.theme] || null
    const memo = this.themeMemo.get(nd.id)
    if (memo != null) return memo
    const bx = nd.bx(), bz = nd.bz()
    let t = R.rawTheme(r, bx, bz, this.ss)
    let prev = null
    if (nd.prev >= 0 && depth < 4000) prev = this.nodeTheme(r.node(nd.prev), depth + 1)
    let other = null
    if (depth < 4000 && r.woven) for (const b of r.before(nd)) if (b !== nd.prev) { other = this.nodeTheme(r.node(b), depth + 1); break }
    const up = nd.vihitor
    for (let i = 1; i <= 24 && (this.clash(t, prev, up) || this.clash(t, other, up)); i++) {
      const c = R.rawTheme(r, bx + i * 37, bz - i * 53, this.ss)
      if (c != null && !this.clash(c, prev, up) && !this.clash(c, other, up)) { t = c; break }
    }
    if (t == null) return null
    this.themeMemo.set(nd.id, t)
    return t
  }
  World.prototype.themeAt = function (x, z) {
    const R = this.rules, r = this.route
    const rt = R.rawTheme(r, x, z, this.ss)
    const nd = r.nodeAt(x, z)
    if (nd == null || nd.theme != null || nd.kind === LAUGH) return rt
    const t = this.nodeTheme(nd, 0)
    return t == null ? rt : t
  }
  World.prototype.typeOf = function (isl) { return isl == null ? null : this.themeAt(isl.cx, isl.cz) }
  World.prototype.unit = function (isl, k) {
    return (hash3(isl.cx + Math.imul(k, 7919), isl.cz - Math.imul(k, 104729), this.hseed ^ Math.imul(k, -1640531527)) & 0xFFFFFF) / 1.6777216E7
  }
  World.prototype.nodeOf = function (isl) {
    if (isl == null) return null
    const nd = this.route.nodeAt(isl.cx, isl.cz)
    if (nd == null) return null
    const own = this.finder.islandAt(nd.bx(), nd.bz())
    return own != null && own.key === isl.key ? nd : null
  }
  World.prototype.islandOfNode = function (nd) { return nd == null ? null : this.finder.islandAt(nd.bx(), nd.bz()) }
  World.prototype.lift = function (v, isl) {
    if (v === 0) return 0
    const R = this.rules, r = this.route
    const nd = this.nodeOf(isl)
    if (nd == null) return v
    if (R.floats(this.typeOf(isl))) return v
    if (nd.next != null) for (const k of nd.next) {
      if (r.node(k).vihitor) return 0
      const ni = this.islandOfNode(r.node(k))
      if (ni != null && ni.key !== isl.key && R.floats(this.typeOf(ni))) return 0
    }
    if (nd.prev < 0) return v
    const p = this.islandOfNode(r.node(nd.prev))
    if (p != null && p.key !== isl.key && this.isLifted(p)) return 0
    return v
  }
  World.prototype.skyShare = function (isl) {
    const t = this.typeOf(isl), s = t == null ? null : this.rules.shares(t.id)
    return s == null || Number.isNaN(s[0]) ? this.sky.chance : s[0]
  }
  World.prototype.deepShare = function (isl) {
    const t = this.typeOf(isl), s = t == null ? null : this.rules.shares(t.id)
    return s == null || Number.isNaN(s[1]) ? this.sky.deepChance : s[1]
  }
  World.prototype.isLifted = function (isl) {
    const P = this.sky
    if (isl == null || !P.enabled || !(P.chance > 0)) return false
    const o = this.route.liftOverride(isl)
    if (o >= 0) return o === 1
    const m = this.liftMemo.get(isl.key)
    if (m != null) return m
    const v = isl.radius >= P.minRadius && hypot(isl.cx, isl.cz) >= P.minSpawnDistance && !isl.contains(0, 0) && this.unit(isl, 1) < this.skyShare(isl) ? 1 : 0
    const res = this.lift(v, isl) !== 0
    this.liftMemo.set(isl.key, res)
    return res
  }
  World.prototype.maySink = function (isl) {
    if (isl == null) return this.route.maySinkBase(isl)
    if (!this.route.maySinkBase(isl)) return false
    const m = this.sinkMemo.get(isl.key)
    if (m != null) return m
    let ok = true
    const nd = this.nodeOf(isl)
    if (nd != null && nd.prev >= 0) {
      const p = this.islandOfNode(this.route.node(nd.prev))
      if (p != null && p.key !== isl.key && this.isSunk(p)) ok = false
    }
    this.sinkMemo.set(isl.key, ok)
    return ok
  }
  World.prototype.deepOn = function () { return this.sky.deepEnabled && this.sky.deepChance > 0 }
  World.prototype.reach = function () { const P = this.sky; return Math.max(P.deepReach, P.deepMargin + 128 + Math.max(0, P.deepRing)) }
  World.prototype.isSunk = function (isl) {
    if (!this.maySink(isl)) return false
    if (isl == null || !this.deepOn()) return false
    const m = this.domeMemo.get(isl.key)
    if (m != null) return m
    const P = this.sky
    let ok = false
    if (isl.radius >= P.minRadius && hypot(isl.cx, isl.cz) >= P.minSpawnDistance && !isl.contains(0, 0) && !this.isLifted(isl) &&
        this.unit(isl, 5) < this.deepShare(isl)) {
      let far = 0
      for (const k of isl.lattice) {
        const i = k.indexOf(','), lx = +k.substring(0, i), lz = +k.substring(i + 1)
        far = Math.max(far, hypot(lx - isl.cx, lz - isl.cz))
      }
      const R = far + 32.0 + P.deepMargin, ring = Math.max(0, P.deepRing)
      ok = R + ring <= this.reach() - 16
      for (let s = 0; s < 64 && ok; s++) {
        const a = s * 3.141592653589793 / 32.0
        for (const rr of [R + ring + 4.0, R + ring * 0.5, R + 4.0, R * 0.75]) {
          const x = jround(isl.cx + rr * Math.cos(a)), z = jround(isl.cz + rr * Math.sin(a))
          if (this.route.at(x, z) >= P.landThreshold) {
            const o = this.finder.islandAt(x, z)
            if (o != null && o.key !== isl.key) { ok = false; break }
          }
        }
      }
    }
    this.domeMemo.set(isl.key, ok)
    return ok
  }
  World.prototype.groundName = function (t, x, z) {
    const f = this.route.forcedName(x, z)
    if (f != null) return f
    return this.rules.islandName(t.id, hash3(x + 7919, z - 104729, this.ss ^ 1540483477))
  }
  World.prototype.skyName = function (x, z) { return this.rules.islandName('sky', hash3(x + 5, z - 9, this.ss ^ 524114809)) }
  World.prototype.deepName = function (x, z) { return this.rules.islandName('deep', hash3(x - 11, z + 3, this.ss ^ 625341585)) }

  // ------------------------------------------------------------------ levels and bosses (68_island_levels.js, 64_route_bosses.js)
  // Pools, levels and guardians are those scripts' defaults; mods = the boss mods installed (a boss whose mod is missing
  // never appears, exactly as in the game, and the pick moves on to the next).
  const POOLS = {
    1: [['block_factorys_bosses:pirate_captain'], ['mutantmonsters:mutant_zombie'], ['mutantmonsters:mutant_skeleton'], ['minecraft:ravager', 'minecraft:vindicator', 'minecraft:vindicator', 'minecraft:pillager']],
    2: [['meetyourfight:swampjaw'], ['block_factorys_bosses:yeti'], ['mutantmonsters:mutant_creeper'], ['mutantmonsters:mutant_enderman'], ['minecraft:ravager', 'minecraft:evoker', 'minecraft:vindicator', 'minecraft:vindicator']],
    3: [['meetyourfight:bellringer'], ['block_factorys_bosses:sandworm'], ['block_factorys_bosses:underworld_knight'], ['bosses_of_mass_destruction:lich'], ['mutantmonsters:mutant_enderman', 'mutantmonsters:mutant_skeleton']],
    4: [['meetyourfight:dame_fortuna'], ['meetyourfight:rosalyne'], ['bosses_of_mass_destruction:void_blossom'], ['block_factorys_bosses:kraken'], ['block_factorys_bosses:underworld_knight', 'block_factorys_bosses:pirate_captain']],
    5: [['block_factorys_bosses:infernal_dragon'], ['bosses_of_mass_destruction:obsidilith'], ['bosses_of_mass_destruction:gauntlet'], ['meetyourfight:rosalyne', 'meetyourfight:dame_fortuna'], ['minecraft:warden']],
    6: [['block_factorys_bosses:infernal_dragon', 'block_factorys_bosses:underworld_knight'], ['bosses_of_mass_destruction:obsidilith', 'bosses_of_mass_destruction:lich'], ['minecraft:warden', 'minecraft:ravager', 'minecraft:ravager']]
  }
  const TIER_LEVELS = [0, 3, 7, 11, 15, 19, 20]
  // 4.0.5: routeBosses.raftelExtras, who come with Raftel's finale whatever it draws
  const RAFTEL_EXTRAS = ['terramity:ultra_sniffer', 'terramity:ultra_sniffer']
  // 4.0.7: routeBosses.raftelCommander - Black Beard (59_blackbeard.js) commands Raftel's finale
  const RAFTEL_COMMANDER = 'Black Beard'
  const GUARDIANS = [
    { key: 'ruined_sorcerer', name: 'The Ruined Sorcerer', site: 'Ruined Castle', unlock: 'a Promise Ring (once the four wards burn)' },
    { key: 'drunken_captain', name: 'The Drunken Captain', site: "Captain's Wreck", unlock: 'some booze (a bottle of rum)' },
    { key: 'ryomengyo', name: 'Ryomen-Gyo the Drowned King', site: 'Drowned Shrine', unlock: 'a Drowned Finger' },
    { key: 'vihitor', name: 'Vihitor the Strongest', site: 'Sacred Temple', unlock: 'a Sacred Charm' }
  ]
  function bossUnit(a, b) { return (hash3(a | 0, b | 0, 0x2545f491) % 1000003) / 1000003 }
  function hashStr(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h }
  function entityName(id) {
    const i = id.indexOf(':')
    return id.substring(i + 1).split('_').map(w => w.charAt(0).toUpperCase() + w.substring(1)).join(' ')
  }
  World.prototype.levelOf = function (nd) {
    const r = this.route
    if (nd.kind === FAKE || nd.kind === LAUGH) return 20
    const t = Math.max(0, Math.min(1, (nd.z - r.start.z) / Math.max(1, r.fake.z - r.start.z)))
    return Math.max(1, Math.min(20, Math.round(1 + 19 * t)))
  }
  // the island type the boss scripts see at a route island: none on a sky island or open sea
  World.prototype.bossTheme = function (nd) {
    const isl = this.islandOfNode(nd)
    if (isl == null || this.isLifted(isl)) return null
    const t = this.typeOf(isl)
    return t == null ? null : t.id
  }
  World.prototype.bossPlan = function (mods) {
    const r = this.route, data = this.data
    const salt = Math.abs(Math.round(Number(this.seed) % 1000003)) | 0
    const usable = id => { const ns = id.substring(0, id.indexOf(':')); return ns === 'minecraft' || ns === 'stodd' || mods == null || mods.has(ns) }
    const roam = data.roam
    const city = th => th != null && this.rules.isCity(th)
    const pick = new Map()
    const self = this
    function choice(nd, depth) {
      if (pick.has(nd.id)) return pick.get(nd.id)
      const tier = Math.max(1, Math.min(6, nd.boss))
      const cands = [], seen = {}
      const cand = (group, w, d) => {
        const key = group.join('+')
        if (seen[key] || !(w > 0) || !group.every(usable)) return
        seen[key] = 1
        cands.push({ key: key, group: group, w: w, d: d })
      }
      for (const g of POOLS[tier] || []) cand(g, 1.5, null)
      const lvl = self.levelOf(nd) + 1
      const th = self.bossTheme(nd), c = city(th)
      for (const d of roam) {
        if (lvl < d.lo || lvl > d.hi) continue
        const pref = th != null && d.prefers.indexOf(th) >= 0
        if ((c || d.only) && !pref) continue
        cand(d.group, d.weight * (pref ? 2 : 1), d)
      }
      if (cands.length === 0) { pick.set(nd.id, null); return null }
      const avoid = {}
      if (depth < 6 && nd.chain >= 0) {
        const l = r.chainNodes[nd.chain]
        let at = -1
        for (let i = 0; i < l.length; i++) if (l[i] === nd.id) at = i
        const prevs = []
        for (let i = at - 1; i >= 0 && prevs.length < 3; i--) { const m = r.node(l[i]); if (m != null && m.boss > 0) prevs.push(m) }
        for (const m of prevs) { const ch = choice(m, depth + 1); if (ch != null) avoid[ch.key] = 1 }
      }
      let best = null, bestK = -1, any = null, anyK = -1
      for (const cd of cands) {
        const k = Math.pow(Math.max(1e-9, bossUnit(nd.id ^ salt, hashStr(cd.key) & 0x7fffffff)), 1 / cd.w)
        if (k > anyK) { anyK = k; any = cd }
        if (!avoid[cd.key] && k > bestK) { bestK = k; best = cd }
      }
      const res = best || any
      pick.set(nd.id, res)
      return res
    }
    const tierOfLevel = lvl => { for (let t = 1; t <= 6; t++) if (TIER_LEVELS[t] >= lvl) return Math.min(5, t); return 5 }
    const out = new Map()
    for (const nd of r.nodes) {
      const lvl = this.levelOf(nd)
      if (nd.road >= 0 && nd.road < GUARDIANS.length) {
        const g = GUARDIANS[nd.road]
        out.set(nd.id, { kind: 'guardian', name: g.name, site: g.site, unlock: g.unlock, tier: Math.max(1, Math.min(6, nd.boss)), level: Math.min(20, lvl + 1) })
        continue
      }
      if (nd.boss > 0) {
        const ch = choice(nd, 0)
        const tier = Math.max(1, Math.min(6, nd.boss))
        let group = ch ? ch.group : null
        if (group == null) {
          const pool = POOLS[tier] || [], st = Math.abs(nd.id * 31 + 7) % Math.max(1, pool.length)
          for (let i = 0; i < pool.length && group == null; i++) if (pool[(st + i) % pool.length].every(usable)) group = pool[(st + i) % pool.length]
          for (let t = 1; t <= 6 && group == null; t++) for (const g of POOLS[t]) if (group == null && g.every(usable)) group = g
        }
        group = group || ['minecraft:ravager']
        const names = group.map(e => (ch && ch.d && ch.d.name) || entityName(e))
        if (nd === r.fake) for (const e of RAFTEL_EXTRAS) if (usable(e)) { group = group.concat([e]); names.push(entityName(e)) }
        if (nd === r.fake && RAFTEL_COMMANDER) names.unshift(RAFTEL_COMMANDER + ' (commands them)')
        out.set(nd.id, { kind: 'boss', tier: tier, level: Math.min(20, lvl + 1), group: group, names: names, title: ch && ch.d ? ch.d.title : null })
        continue
      }
      if (nd.vihitor || nd.special() || lvl < 2) continue
      const th = this.bossTheme(nd)
      if (th == null) continue
      const share = data.bossShare[th] != null ? data.bossShare[th] : 0.12
      if (bossUnit(nd.id ^ salt, 0x5241) >= share) continue
      const cands = []
      let total = 0
      for (const d of roam) {
        if (lvl < d.lo || lvl > d.hi) continue
        const pref = d.prefers.indexOf(th) >= 0
        if ((city(th) || d.only) && !pref) continue
        if (!d.group.every(usable)) continue
        const w = d.weight * (pref ? 4 : 1)
        if (w > 0) { cands.push([d, w]); total += w }
      }
      if (total <= 0) continue
      const isl = this.islandOfNode(nd)
      if (isl != null && this.isSunk(isl)) continue
      let u = bossUnit(nd.id ^ salt, 0x5242) * total
      for (let i = 0; i < cands.length; i++) {
        u -= cands[i][1]
        if (u < 0 || i === cands.length - 1) {
          const d = cands[i][0]
          out.set(nd.id, { kind: 'roam', tier: tierOfLevel(lvl), level: lvl, group: d.group, names: d.group.map(e => d.name || entityName(e)), title: d.title })
          break
        }
      }
    }
    return out
  }

  const api = {
    parseSeed: parseSeed, scriptSeed: scriptSeed, hash3: hash3, hypot: hypot, SR: SR,
    World: World, Route: Route, CLIMATE_NAMES: CLIMATE_NAMES, KIND: { START: START, CHAIN: CHAIN, FAKE: FAKE, LAUGH: LAUGH }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.StoddGen = api
})(typeof window !== 'undefined' ? window : this)
