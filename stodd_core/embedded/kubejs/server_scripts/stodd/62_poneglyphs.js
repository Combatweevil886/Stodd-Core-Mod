// priority: 415
// PONEGLYPHS AND ROAD PONEGLYPHS (STODD Core 3.8)
//   3.9.2: every island with a boss gets a Poneglyph - the boss islands of the route and the islands a roaming boss has
//   made its lair (64_route_bosses.js) - instead of every fifth island (poneglyphs.onBossIslands = false: the old rule).
//   A Poneglyph is a 3 x 3 x 3 cube of dark stone carved with red glyphs (stodd:poneglyph) beside the island's waystone:
//   8-14 blocks out, further when that ground is built on, under water or too steep (out to searchDistance). The four Road
//   Poneglyph islands get a red one (stodd:road_poneglyph). Each is built ONCE (remembered in the server's data) when a
//   player first comes near and its chunks are loaded; the ground round it is then smoothed (stodd.core.mc.Tidy).
//   READ (right-click) a Poneglyph: it speaks of the nearest Road Poneglyph ahead you have not read yet - its number, its
//   island, how far and which way - and (4.0, 77_routes.js) sets your Log Pose along the chain that Road Poneglyph is on.
//   4.0: a Road Poneglyph read after its guardian fell (or read again) leads the Log Pose on to the next one the same way.
//   READ a Road Poneglyph: it is added to the Road Poneglyphs you have read (PlayerPersisted.stodd_logpose.Roads, an int
//   array the Java Log Pose and the fog round Laugh Tale read). With all four read, the Log Pose on Raftel points at Laugh
//   Tale and the deep fog lets you (and your ship) through.
//   /stodd poneglyph                        the Road Poneglyphs you have read
//   /stodd poneglyph grant <player> <0-3|all>, reset <player>, locate, build   (operators)
// Settings: poneglyphs in config/stodd/world.toml (defaults below).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 62_poneglyphs.js disabled'); return }
  let PC = Object.assign({
    enabled: true,
    buildRange: 64,           // a stone is built once a player is this close to its island's centre (and its chunks are loaded)
    minDistance: 8,           // a Poneglyph stands this far from the island's waystone (just outside its plaza)...
    maxDistance: 14,          // ...up to this far
    roadMinDistance: 9,       // the same for a Road Poneglyph
    roadMaxDistance: 16,
    waitForWaystone: 20,      // tries (every few seconds) to wait for the island's waystone before building without it
    maxSlope: 2,              // the most the ground under a platform may rise and fall (blocks); later tries allow more
    retryTicks: 6000,         // after tries that found no spot, wait at most this long before the next (3.9.2: 30 s first, doubling)
    onBossIslands: true,      // 3.9.2: a Poneglyph on every island with a boss (boss islands, roaming bosses); false = every fifth island
    searchDistance: 48,       // 3.9.2: when nothing fits by the waystone, look this far out from it
    tidyMargin: 3,            // 3.9.2: the ground this far round a new stone is blended in (0 = off; see also [tidy])
    readCooldownTicks: 60,    // one reading per player per stone this often
    setLock: true,            // reading a Poneglyph sets the Log Pose on the Road Poneglyph's island
    announce: true,           // tell the server when someone has read all four Road Poneglyphs
    assignRoutes: true,       // 4.0 (77_routes.js): every player is given one of the six chains (their route) on first join
    routeAssign: 'balanced',  // 4.0: balanced = at random among the least used routes, random = any route
    leadAlongRoutes: true     // 4.0: Poneglyphs (and Road Poneglyphs read after their guardian) set the Log Pose along the next Road Poneglyph's chain
  }, S.cfg.poneglyphs || {})
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)

  // ------------------------------------------------------------------ Java
  let CompoundTag = S.J.CompoundTag
  let ResourceLocation = S.J.ResourceLocation
  let BuiltInRegistries = S.J.BuiltInRegistries
  let BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
  let TagParser = null
  try { TagParser = Java.loadClass('net.minecraft.nbt.TagParser') } catch (e) { }
  let Route = null, Worlds = null, Brain = null, HM = null
  try { Route = Java.loadClass('stodd.core.gen.Route') } catch (e) { console.warn('[STODD] Poneglyphs: stodd.core.gen.Route not found (STODD Core 3.8 Java side missing): no route, no stones') }
  try { Worlds = Java.loadClass('stodd.core.mc.Worlds'); Brain = Java.loadClass('stodd.core.gen.LogPoseBrain') } catch (e) { }
  try { HM = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types') } catch (e) { }

  let STONE = 'stodd:poneglyph'
  let ROAD = 'stodd:road_poneglyph'
  let ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
  // 3.8.2: every Poneglyph is a solid 3 x 3 x 3 cube standing on the island's surface (a Road Poneglyph too, in red)
  let STONE_LAYOUT = { w: 3, h: 3, t: 3, margin: 0 }
  let ROAD_LAYOUT = { w: 3, h: 3, t: 3, margin: 0 }

  // ------------------------------------------------------------------ small helpers
  function rl(id) { let i = id.indexOf(':'); return new ResourceLocation(id.substring(0, i), id.substring(i + 1)) }
  function blockExists(id) { try { return !!BuiltInRegistries.BLOCK.containsKey(rl(id)) } catch (e) { return true } }
  function dimOf(level) {
    try { return String(level.dimension().location()) } catch (e) { }
    let s = String(level.dimension)
    let m = /([a-z0-9_.-]+:[a-z0-9_/.-]+)\]?$/.exec(s)
    return m ? m[1] : 'minecraft:overworld'
  }
  function overworld(server) {
    let out = null
    try { server.getAllLevels().forEach(l => { if (out == null && dimOf(l) === 'minecraft:overworld') out = l }) } catch (e) { }
    if (out == null) { try { out = server.overworld() } catch (e) { } }
    return out
  }
  function playersIn(level) {
    let out = []
    try { level.players().forEach(p => out.push(p)) } catch (e) { try { level.getPlayers().forEach(p => out.push(p)) } catch (e2) { } }
    return out
  }
  function gameTime(level) { try { return Number(level.getGameTime()) } catch (e) { return 0 } }
  function hd(ax, az, bx, bz) { let dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz) }
  function full(n) {
    let s = String(Math.max(0, Math.floor(n)))
    let out = ''
    while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3) }
    return s + out
  }
  function roman(k) { return ROMAN[k] || String(k + 1) }
  // which way (x, z) lies from (fx, fz): north is -z, east is +x
  let DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
  function compass(fx, fz, tx, tz) {
    let a = Math.atan2(tx - fx, -(tz - fz)) * 180 / 3.141592653589793
    a = ((a % 360) + 360) % 360
    return DIRS[Math.floor((a + 22.5) / 45) % 8]
  }
  function run(server, cmd) { S.run(server, cmd) }
  function title(server, name, json, sub, times) {
    run(server, 'title ' + name + ' times ' + (times || '10 70 20'))
    if (sub != null) run(server, 'title ' + name + ' subtitle ' + JSON.stringify(sub))
    run(server, 'title ' + name + ' title ' + JSON.stringify(json))
  }
  function sound(server, name, id, vol, pitch) {
    run(server, 'execute at ' + name + ' run playsound ' + id + ' master ' + name + ' ~ ~ ~ ' + vol + ' ' + pitch)
  }
  function particles(server, name, spec, count) {
    run(server, 'execute at ' + name + ' run particle ' + spec + ' ~ ~1 ~ 1 1 1 0.5 ' + count + ' normal')
  }

  // ------------------------------------------------------------------ the route and the Log Pose's names
  function route() { try { return Route == null ? null : Route.current() } catch (e) { return null } }
  function roadsTotal() { let r = route(); try { return r != null ? Number(r.roads.length) : 4 } catch (e) { return 4 } }
  let brainMemo = { tools: null, brain: null }
  function brainOf(level) {
    if (Worlds == null || Brain == null || level == null) return null
    try {
      let T = Worlds.of(level)
      if (T == null) return null
      if (brainMemo.brain == null || brainMemo.tools !== T) {
        brainMemo.tools = T
        brainMemo.brain = new Brain(T.rules, T.index, Worlds.seed(level), 4)
      }
      return brainMemo.brain
    } catch (e) { S.log('poneglyph brain ' + e); return null }
  }
  // { key, name, x, z } of a route island as the Log Pose knows it (its key is what Lock takes)
  function infoOf(level, node) {
    let b = brainOf(level)
    if (b != null) {
      try {
        let i = b.infoOf(node)
        if (i != null) return { key: String(i.key), name: String(i.name), x: Number(i.x), z: Number(i.z), sky: !!i.sky, deep: !!i.deep }
      } catch (e) { S.log('poneglyph info ' + e) }
    }
    let nm = null
    try { if (node.name != null) nm = String(node.name) } catch (e) { }
    return { key: 'route:' + Number(node.id), name: nm || ('the island at ' + Number(node.bx()) + ', ' + Number(node.bz())), x: Number(node.bx()), z: Number(node.bz()) }
  }
  function describeKey(level, key) {
    let b = brainOf(level)
    if (b == null || key === '') return null
    try { let d = b.describe(key); return d == null ? null : String(d[1]) } catch (e) { return null }
  }

  // ------------------------------------------------------------------ the player's Log Pose data
  // Forge persistent data . PlayerPersisted (Forge keeps it through death) . stodd_logpose { Seen, Lock, Roads }: the compound
  // the Java Log Pose records into. NOTE: in KubeJS p.getPersistentData() is KubeJS's OWN compound, not Forge's - 3.8.0 read
  // and wrote that one, so /stodd logpose list stayed empty and Road Poneglyphs / set never reached the needle. The Java
  // helper hands over the right compound; getForgePersistentData() is the KubeJS name of Forge's method, as a fallback.
  let PoseList = null
  try { PoseList = Java.loadClass('stodd.core.mc.PoseList') } catch (e) { console.warn('[STODD] PoseList not found: ' + e) }
  function poseData(p) {
    if (PoseList != null) { try { return PoseList.data(p) } catch (e) { S.log('pose data ' + e) } }
    let pd = null
    try { pd = p.getForgePersistentData() } catch (e) { pd = p.getPersistentData() }
    if (!pd.contains('PlayerPersisted')) pd.put('PlayerPersisted', new CompoundTag())
    let pp = pd.getCompound('PlayerPersisted')
    if (!pp.contains('stodd_logpose')) pp.put('stodd_logpose', new CompoundTag())
    return pp.getCompound('stodd_logpose')
  }
  // 3.8.0 kept Lock / Roads in KubeJS's compound: carry Road Poneglyphs already read over to the right place once
  function migratePose(p) {
    try {
      let kd = p.getPersistentData()
      if (!kd.contains('PlayerPersisted')) return
      let old = kd.getCompound('PlayerPersisted').getCompound('stodd_logpose')
      if (old.contains('Roads')) {
        let add = []
        let b = old.getIntArray('Roads')
        for (let i = 0; b != null && i < b.length; i++) add.push(Number(b[i]))
        if (add.length > 0) setRoads(p, roadsOf(p).concat(add))
      }
      if (old.contains('Lock') && String(lockOf(p)) === '') setLock(p, String(old.getString('Lock')))
      kd.remove('PlayerPersisted')
    } catch (e) { S.log('pose migrate ' + e) }
  }
  PlayerEvents.loggedIn(event => { try { migratePose(event.player) } catch (e) { } })
  // the Road Poneglyph numbers (0..3) this player has read, unique and sorted
  function roadsOf(p) {
    let out = []
    try {
      let lp = poseData(p)
      if (lp.contains('Roads')) {
        let a = lp.getIntArray('Roads')
        for (let i = 0; a != null && i < a.length; i++) { let v = Number(a[i]); if (v >= 0 && v < 32 && out.indexOf(v) < 0) out.push(v) }
      }
    } catch (e) { S.log('poneglyph roads ' + e) }
    out.sort((a, b) => a - b)
    return out
  }
  // writes Roads as a real int array (TagParser builds it, so no Java overload has to be guessed); returns what was written
  function setRoads(p, list) {
    let clean = []
    list.forEach(v => { v = Math.floor(Number(v)); if (v >= 0 && v < 32 && clean.indexOf(v) < 0) clean.push(v) })
    clean.sort((a, b) => a - b)
    let lp = poseData(p)
    if (clean.length === 0) { lp.remove('Roads'); return clean }
    let ok = false
    if (TagParser != null) {
      try { let t = TagParser.parseTag('{R:[I;' + clean.join(',') + ']}'); lp.put('Roads', t.get('R')); ok = true } catch (e) { S.log('poneglyph roads parse ' + e) }
    }
    if (!ok) { try { lp.putIntArray('Roads', clean); ok = true } catch (e) { console.warn('[STODD] Poneglyphs: could not write Roads: ' + e) } }
    return clean
  }
  function lockOf(p) { try { return String(poseData(p).getString('Lock')) } catch (e) { return '' } }
  function setLock(p, key) { try { poseData(p).putString('Lock', key == null ? '' : String(key)) } catch (e) { S.log('poneglyph lock ' + e) } }

  S.poseData = poseData
  S.roadsOf = roadsOf
  S.setRoads = setRoads
  S.roadsTotal = roadsTotal
  S.roadsComplete = function (p) { return roadsOf(p).filter(v => v < roadsTotal()).length >= roadsTotal() }
  S.routeNow = route
  S.routeInfo = infoOf
  S.describeLogPoseKey = describeKey

  // ------------------------------------------------------------------ the server's record of the stones
  function store(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_pg')) pd.put('stodd_pg', new CompoundTag())
    return pd.getCompound('stodd_pg')
  }
  function builtStore(server) {
    let s = store(server)
    if (!s.contains('built')) s.put('built', new CompoundTag())
    return s.getCompound('built')
  }
  function builtOf(server, nodeId) {
    try { let b = builtStore(server), k = 'n' + nodeId; return b.contains(k) ? b.getCompound(k) : null } catch (e) { return null }
  }
  S.poneglyphBuilt = builtOf
  S.poneglyphStore = builtStore     // 3.8.3: 70_road_guardians.js records the stones it builds in the arenas here

  // ------------------------------------------------------------------ ground (shared with 63_laugh_tale.js)
  let WET = /(water|lava|bubble|cloud|stream|(^|:)ice$|packed_ice|blue_ice|frosted_ice|powder_snow|magma)/
  let BUILT = /(waystone|stodd|planks|brick|_slab|_stairs|_wall$|fence|door|glass|wool|carpet|_log$|_wood$|_stem$|hyphae|leaves|chest|barrel|spawner|lantern|torch|_bed$|bookshelf|concrete|polished|chiseled|cut_|_tiles$|pillar|_bars$|chain|lectern|furnace|crafting|anvil|bell$|hay_block|dirt_path|farmland|rail|scaffolding|sign|banner|campfire|cobblestone|obsidian|bedrock|slime|honey|beacon|portal|shulker|bamboo|cactus|pumpkin|melon|mushroom_block|bone_block|quartz|purpur|prismarine|glazed)/
  function blockIdAt(level, x, y, z) { try { return String(level.getBlock(x, y, z).id) } catch (e) { return 'minecraft:air' } }
  // y of the first free block above the ground (leaves are not ground), or null
  // 3.9.2: tree trunks and plants are not ground either: below them is (a stone may stand where a tree did)
  let STANDING = /(_log$|_wood$|_stem$|hyphae|leaves|grass$|fern|flower|tulip|orchid|allium|bluet|daisy|poppy|dandelion|lily|vine|sapling|bush|(^|:)snow$|bamboo$|azalea$|moss_carpet|roots|sprouts|dripleaf|petals|sugar_cane|cactus|mushroom$|lichen|bee_nest|cocoa)/
  function surfaceY(level, x, z) {
    let h = null
    if (HM != null) {
      try { let v = Number(level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, x, z)); if (v > -60 && v < 320) h = v } catch (e) { }
    }
    if (h == null) {
      for (let y = 318; y > -60 && h == null; y--) {
        let id = blockIdAt(level, x, y, z)
        if (!/(air|leaves|grass$|fern|flower|snow$)/.test(id)) h = y + 1
      }
      if (h == null) return null
    }
    for (let k = 0; k < 40 && h > -60 && STANDING.test(blockIdAt(level, x, h - 1, z)); k++) h--
    return h
  }
  function chunksLoaded(level, x0, z0, x1, z1) {
    for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) {
      for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) {
        let ok = false
        try { ok = !!level.hasChunk(cx, cz) } catch (e) {
          try { ok = !!level.isLoaded(new BlockPos(cx * 16 + 8, 64, cz * 16 + 8)) } catch (e2) { ok = false }
        }
        if (!ok) return false
      }
    }
    return true
  }
  function steps(a0, a1, step) {
    let out = []
    for (let a = a0; a < a1; a += step) out.push(a)
    out.push(a1)
    return out
  }
  // The ground under a rectangle: { ok, why, min, max, base (the middle height), slope }
  function groundOf(level, x0, z0, x1, z1, step, inside) {
    let ys = []
    let xs = steps(x0, x1, step), zs = steps(z0, z1, step)
    for (let i = 0; i < xs.length; i++) {
      for (let j = 0; j < zs.length; j++) {
        let x = xs[i], z = zs[j]
        if (inside != null && !inside(x, z)) continue
        let h = surfaceY(level, x, z)
        if (h == null) return { ok: false, why: 'void' }
        let id = blockIdAt(level, x, h - 1, z)
        if (WET.test(id)) return { ok: false, why: 'water' }
        if (BUILT.test(id)) return { ok: false, why: 'built' }
        ys.push(h - 1)
      }
    }
    if (ys.length === 0) return { ok: false, why: 'void' }
    ys.sort((a, b) => a - b)
    let min = ys[0], max = ys[ys.length - 1]
    return { ok: true, min: min, max: max, base: ys[Math.floor(ys.length / 2)], slope: max - min }
  }
  function playerNear(level, x0, z0, x1, z1, pad, y) {
    return playersIn(level).some(p => {
      let px = Number(p.getX()), pz = Number(p.getZ()), py = Number(p.getY())
      return px >= x0 - pad && px <= x1 + 1 + pad && pz >= z0 - pad && pz <= z1 + 1 + pad && (y == null || Math.abs(py - y) < 16)
    })
  }
  // candidate spots on rings round (cx, cz), from minD out; every island starts at its own angle
  function ringSpots(cx, cz, minD, maxD, seed) {
    let out = []
    let off = (Math.abs(Math.floor(seed) * 7919) % 16) * 3.141592653589793 / 8
    for (let d = minD; d <= maxD; d += 2) {
      for (let a = 0; a < 16; a++) {
        let ang = off + a * 3.141592653589793 / 8 + (d % 4 === 0 ? 3.141592653589793 / 16 : 0)
        out.push({ x: cx + Math.round(d * Math.cos(ang)), z: cz + Math.round(d * Math.sin(ang)), d: d })
      }
    }
    return out
  }
  // the island's centre: its waystone when one is known near the route centre, otherwise where the Log Pose puts it
  function centreOf(level, n) {
    let info = infoOf(level, n)
    let c = { x: Math.round(info.x), z: Math.round(info.z), name: info.name, key: info.key }
    try {
      if (S.waystoneNear) {
        let w = S.waystoneNear(level.getServer(), c.x, c.z, 40, null)
        if (w != null) { c.x = Number(w[0]); c.z = Number(w[1]); c.ws = true }
      }
    } catch (e) { }
    return c
  }
  // ------------------------------------------------------------------ 3.9.2: smoothing the ground round what the scripts build
  let Tidy = null
  try { Tidy = Java.loadClass('stodd.core.mc.Tidy') } catch (e) { console.warn('[STODD] stodd.core.mc.Tidy not found: the ground round new stones is not smoothed') }
  // blends the ground round [x0, x1] x [z0, z1] (its top at y) over margin blocks and clears leaves left floating there,
  // if the chunks round it are loaded; returns the blocks changed, or -1
  function tidy(level, x0, z0, x1, z1, y, margin) {
    if (Tidy == null || !(margin > 0)) return -1
    let pad = margin + 13
    if (!chunksLoaded(level, Math.min(x0, x1) - pad, Math.min(z0, z1) - pad, Math.max(x0, x1) + pad, Math.max(z0, z1) + pad)) return -1
    try { return Number(Tidy.area(level, x0, z0, x1, z1, y, margin)) } catch (e) { S.log('tidy ' + e); return -1 }
  }
  S.tidyGround = tidy
  S.routeBuild = { dimOf: dimOf, overworld: overworld, playersIn: playersIn, chunksLoaded: chunksLoaded, groundOf: groundOf,
    playerNear: playerNear, ringSpots: ringSpots, centreOf: centreOf, blockIdAt: blockIdAt, blockExists: blockExists, gameTime: gameTime,
    hd: hd, compass: compass, full: full, title: title, sound: sound, particles: particles, tidy: tidy, surfaceY: surfaceY }

  if (PC.enabled === false) { console.info('[STODD] Poneglyphs are switched off (poneglyphs.enabled = false)'); return }

  // ------------------------------------------------------------------ building one stone
  // The platform and stone of a spot: the broad face of the stone looks back at the island's centre.
  function rectFor(s, c, lay) {
    let dx = c.x - s.x, dz = c.z - s.z
    let faceX = Math.abs(dx) >= Math.abs(dz)        // looks along x: its width runs along z
    let pw = lay.w + 2 * lay.margin, pt = lay.t + 2 * lay.margin
    let sx = faceX ? pt : pw, sz = faceX ? pw : pt
    let x0 = s.x - Math.floor(sx / 2), z0 = s.z - Math.floor(sz / 2)
    let mw = faceX ? lay.t : lay.w, md = faceX ? lay.w : lay.t
    let mx0 = x0 + Math.floor((sx - mw) / 2), mz0 = z0 + Math.floor((sz - md) / 2)
    return { x0: x0, z0: z0, x1: x0 + sx - 1, z1: z0 + sz - 1, mx0: mx0, mz0: mz0, mx1: mx0 + mw - 1, mz1: mz0 + md - 1, faceX: faceX }
  }
  function placeStone(level, kind, R, g, lay) {
    let server = level.getServer()
    let D = 'execute in ' + dimOf(level) + ' run '
    let base = g.base, top = base + lay.h
    let depth = Math.min(8, Math.max(3, base - g.min + 1))
    let road = kind === 'road'
    let fill = road ? 'minecraft:blackstone' : 'minecraft:cobblestone'
    let box = (x0, y0, z0, x1, y1, z1, what) => run(server, D + 'fill ' + x0 + ' ' + y0 + ' ' + z0 + ' ' + x1 + ' ' + y1 + ' ' + z1 + ' ' + what)
    // trees leaning over the spot, then solid ground under the cube, then open air where it stands
    box(R.x0 - 2, base + 1, R.z0 - 2, R.x1 + 2, top + 8, R.z1 + 2, 'minecraft:air replace #minecraft:leaves')
    box(R.x0, base + 1, R.z0, R.x1, top + 12, R.z1, 'minecraft:air replace #minecraft:logs')
    box(R.x0, base - depth, R.z0, R.x1, base, R.z1, fill + ' replace #minecraft:replaceable')
    box(R.x0, base - depth, R.z0, R.x1, base - 1, R.z1, fill + ' keep')
    box(R.x0, base + 1, R.z0, R.x1, Math.max(top + 2, g.max + 2), R.z1, 'minecraft:air')
    // the cube: 3 x 3 x 3, its bottom on the surface
    box(R.mx0, base + 1, R.mz0, R.mx1, top, R.mz1, road ? ROAD : STONE)
    // 3.9.2: no foundation standing out of a slope, no leaves of the tree that stood here left in the air
    tidy(level, R.x0, R.z0, R.x1, R.z1, base, num(PC.tidyMargin, 3))
    return { base: base, top: top }
  }
  // 'built' | 'wait' (chunks not loaded, a player in the way) | 'bad' (no ground fits); mode: normal | relaxed | force
  function tryBuild(level, n, kind, mode) {
    let blk = kind === 'road' ? ROAD : STONE
    if (!blockExists(blk)) return { state: 'bad', why: blk + ' is not registered (is startup_scripts/stodd_route_startup.js installed?)' }
    let lay = kind === 'road' ? ROAD_LAYOUT : STONE_LAYOUT
    let c = centreOf(level, n)
    // 3.8.1: right beside the island's waystone (and its plaza, 69_waystone_plaza.js) - wait a little for the waystone
    if (!c.ws && mode === 'normal') {
      let k = 'w' + Number(n.id)
      waits[k] = (waits[k] || 0) + 1
      if (waits[k] <= num(PC.waitForWaystone, 20)) return { state: 'wait', why: 'waiting for the island\'s waystone' }
    }
    let minD = Math.max(6, num(kind === 'road' ? PC.roadMinDistance : PC.minDistance, kind === 'road' ? 9 : 8))
    let maxD = Math.max(minD, num(kind === 'road' ? PC.roadMaxDistance : PC.maxDistance, kind === 'road' ? 16 : 14))
    let far = Math.max(maxD + 16, num(PC.searchDistance, 48))
    let s0 = num(PC.maxSlope, 2)
    // 3.9.2: by the waystone first; then further out, a little steeper; then (after a few tries, or forced) out to
    // searchDistance on any slope. Never on buildings (a dressed island's centrepiece, a city), water or the plaza.
    let passes = [[minD, maxD, mode === 'force' ? 99 : s0], [maxD + 2, maxD + 16, mode === 'force' ? 99 : s0 + 2]]
    if (mode !== 'normal') passes.push([maxD + 18, far, mode === 'force' ? 99 : s0 + 6])
    let why = {}, pick = null, unloaded = 0
    for (let ps = 0; ps < passes.length && pick == null; ps++) {
      let spots = ringSpots(c.x, c.z, passes[ps][0], passes[ps][1], Number(n.id))
      let slopeMax = passes[ps][2]
      for (let i = 0; i < spots.length && pick == null; i++) {
        let R = rectFor(spots[i], c, lay)
        // never on the waystone's plaza (69_waystone_plaza.js: an octagon 5 blocks round the waystone)
        if (c.ws && R.x1 >= c.x - 6 && R.x0 <= c.x + 6 && R.z1 >= c.z - 6 && R.z0 <= c.z + 6) { why.plaza = (why.plaza || 0) + 1; continue }
        if (!chunksLoaded(level, R.x0 - 2, R.z0 - 2, R.x1 + 2, R.z1 + 2)) { unloaded++; continue }
        if (playerNear(level, R.x0, R.z0, R.x1, R.z1, 2, null)) { why.busy = (why.busy || 0) + 1; continue }
        let g = groundOf(level, R.x0, R.z0, R.x1, R.z1, 1, null)
        if (!g.ok) { why[g.why] = (why[g.why] || 0) + 1; continue }
        if (g.slope > slopeMax) { why.slope = (why.slope || 0) + 1; continue }
        pick = { R: R, g: g }
      }
    }
    if (pick == null) {
      let parts = Object.keys(why).map(k => k + ' ' + why[k])
      if (unloaded > 0) parts.push('not loaded ' + unloaded)
      let waiting = (why.busy && Object.keys(why).length === 1) || (unloaded > 0 && mode !== 'normal')
      return { state: waiting ? 'wait' : 'bad', why: 'no spot fits (' + parts.join(', ') + ')' }
    }
    let at = placeStone(level, kind, pick.R, pick.g, lay)
    let R = pick.R
    let mid = blockIdAt(level, R.mx0, at.base + 1, R.mz0)
    if (mid !== blk) { console.warn('[STODD] Poneglyphs: the ' + kind + ' stone at ' + R.mx0 + ' ' + (at.base + 1) + ' ' + R.mz0 + ' did not appear (found ' + mid + ')'); return { state: 'wait', why: 'the fill command did not take' } }
    try {
      let t = new CompoundTag()
      t.putString('kind', kind); t.putInt('node', Number(n.id)); t.putInt('road', Number(n.road))
      t.putInt('x0', R.mx0); t.putInt('y0', at.base + 1); t.putInt('z0', R.mz0)
      t.putInt('x1', R.mx1); t.putInt('y1', at.top); t.putInt('z1', R.mz1)
      t.putInt('px0', R.x0); t.putInt('pz0', R.z0); t.putInt('px1', R.x1); t.putInt('pz1', R.z1); t.putInt('base', at.base)
      t.putInt('cx', c.x); t.putInt('cz', c.z)
      builtStore(level.getServer()).put('n' + Number(n.id), t)
    } catch (e) { S.log('poneglyph record ' + e) }
    console.info('[STODD] ' + (kind === 'road' ? 'Road Poneglyph ' + roman(Number(n.road)) : 'Poneglyph') + ' built on ' + c.name + ' at ' + R.mx0 + ' ' + (at.base + 1) + ' ' + R.mz0)
    return { state: 'built', x: R.mx0, y: at.base + 1, z: R.mz0, name: c.name }
  }
  // 'road', 'stone' or null. 3.9.2: a stone on every island with a boss (level: for the roaming bosses, 64_route_bosses.js)
  function kindOf(n, level) {
    try {
      if (Number(n.road) >= 0) return 'road'
      if (PC.onBossIslands === false) return n.poneglyph ? 'stone' : null
      try { if (n.special() || n.vihitor) return null } catch (e) { }
      if (Number(n.boss) > 0) return 'stone'
      if (level != null && S.routeEncounterOf && S.routeEncounterOf(level, n) != null) return 'stone'
    } catch (e) { }
    return null
  }
  S.poneglyphKindOf = kindOf

  // ------------------------------------------------------------------ build as players come near
  let tried = {}     // 'n' + node id -> game time of the last try that found no spot
  let waits = {}     // 'w' + node id -> tries spent waiting for the island's waystone
  let fails = {}     // 'n' + node id -> how many tries found no spot (the third try on relaxes the rules, the sixth forces it)
  let reshaped = {}  // 'n' + node id -> true once an older stone was looked at this session
  // 3.8.2: stones built by 3.8.1 or older (thin slabs) are rebuilt as 3x3x3 cubes in the same place, once
  function isCube(b) {
    return b.getInt('x1') - b.getInt('x0') === 2 && b.getInt('y1') - b.getInt('y0') === 2 && b.getInt('z1') - b.getInt('z0') === 2
  }
  function reshape(level, kind, b) {
    let blk = kind === 'road' ? ROAD : STONE
    let x0 = b.getInt('x0'), y0 = b.getInt('y0'), z0 = b.getInt('z0'), x1 = b.getInt('x1'), y1 = b.getInt('y1'), z1 = b.getInt('z1')
    if (!chunksLoaded(level, Math.min(x0, x1) - 3, Math.min(z0, z1) - 3, Math.max(x0, x1) + 3, Math.max(z0, z1) + 3)) return 'wait'
    if (blockIdAt(level, x0, y0, z0) !== blk) return 'gone'
    let cx = Math.round((x0 + x1) / 2), cz = Math.round((z0 + z1) / 2)
    let nx0 = cx - 1, nz0 = cz - 1, nx1 = cx + 1, nz1 = cz + 1, ny1 = y0 + 2
    if (playerNear(level, nx0, nz0, nx1, nz1, 1, null)) return 'wait'
    let server = level.getServer()
    let D = 'execute in ' + dimOf(level) + ' run '
    let box = (a, b2, c, d, e, f, what) => run(server, D + 'fill ' + a + ' ' + b2 + ' ' + c + ' ' + d + ' ' + e + ' ' + f + ' ' + what)
    let under = kind === 'road' ? 'minecraft:blackstone' : 'minecraft:cobblestone'
    box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), 'minecraft:air replace ' + blk)
    box(nx0, y0 - 3, nz0, nx1, y0 - 1, nz1, under + ' replace #minecraft:replaceable')
    box(nx0, y0, nz0, nx1, ny1, nz1, blk)
    if (blockIdAt(level, nx0, y0, nz0) !== blk) return 'wait'
    b.putInt('x0', nx0); b.putInt('z0', nz0); b.putInt('x1', nx1); b.putInt('y1', ny1); b.putInt('z1', nz1)
    console.info('[STODD] ' + (kind === 'road' ? 'Road Poneglyph' : 'Poneglyph') + ' at ' + nx0 + ' ' + y0 + ' ' + nz0 + ' rebuilt as a 3x3x3 cube')
    return 'done'
  }
  function buildNear(level, r, p) {
    let px = Number(p.getX()), pz = Number(p.getZ())
    let range = Math.max(48, num(PC.buildRange, 128))
    let list = r.near(px, pz, range + 60)
    let server = level.getServer()
    let now = gameTime(level)
    for (let i = 0; i < list.length; i++) {
      let n = list[i], kind = kindOf(n, level)
      if (kind == null) continue
      let k = 'n' + Number(n.id)
      // 3.8.3: a Road Poneglyph with a guardian is built in that guardian's arena (70_road_guardians.js), not here
      if (kind === 'road' && S.roadGuardianClaims && S.roadGuardianClaims(server, n)) continue
      let old = builtOf(server, Number(n.id))
      if (old != null) {
        if (reshaped[k] || isCube(old) || hd(px, pz, Number(n.x), Number(n.z)) > range) continue
        let rs = 'wait'
        try { rs = reshape(level, kind, old) } catch (e) { rs = 'error'; console.warn('[STODD] Poneglyph reshape: ' + e) }
        if (rs !== 'wait') reshaped[k] = true
        return     // one island per turn
      }
      // 3.9.2: after a try that found no spot: 30 s, then a minute, two... (at most retryTicks)
      if (tried[k] != null && now - tried[k] < Math.min(num(PC.retryTicks, 6000), 600 * Math.pow(2, Math.max(0, (fails[k] || 1) - 1)))) continue
      if (hd(px, pz, Number(n.x), Number(n.z)) > range) continue
      let f = fails[k] || 0
      let res = tryBuild(level, n, kind, f >= 4 ? 'force' : (f >= 1 ? 'relaxed' : 'normal'))
      if (res.state === 'bad') {
        tried[k] = now; fails[k] = f + 1
        console.info('[STODD] Poneglyphs: island ' + Number(n.id) + ' (' + kind + '): ' + res.why + '; trying again later')
      }
      return     // one island per turn
    }
  }
  let turn = 0, tick = 0
  ServerEvents.tick(event => {
    if (++tick % 40 !== 13) return
    let r = route()
    if (r == null) return
    let level = overworld(event.server)
    if (level == null) return
    let ps = playersIn(level).filter(p => { try { return !p.isSpectator() } catch (e) { return true } })
    if (ps.length === 0) return
    let p = ps[turn++ % ps.length]
    try { buildNear(level, r, p) } catch (e) { console.warn('[STODD] Poneglyph builder: ' + e) }
  })

  // ------------------------------------------------------------------ reading
  let lastRead = {}  // player uuid + '|' + stone -> game time
  function cooled(p, stoneKey) {
    let k = S.uuidOf(p) + '|' + stoneKey, now = gameTime(p.level)
    if (lastRead[k] != null && now - lastRead[k] >= 0 && now - lastRead[k] < num(PC.readCooldownTicks, 60)) return false
    lastRead[k] = now
    return true
  }
  function roadList(list) { return list.length === 0 ? 'none' : list.map(v => roman(v)).join(', ') }

  function readStone(p, x, y, z) {
    let server = p.server, level = p.level, name = p.username
    let r = route()
    if (r == null) { p.tell(Text.gray('The glyphs are an old script nobody can read here (this world has no route).')); return }
    let node = null
    try { node = r.nodeAt(x, z) } catch (e) { }
    if (!cooled(p, node != null ? 'n' + Number(node.id) : 'b' + (x >> 3) + ',' + (y >> 3) + ',' + (z >> 3))) return
    let read = roadsOf(p), total = roadsTotal()
    // 4.0: 77_routes.js picks the Road Poneglyph (the nearest one ahead) and leads the Log Pose along its chain
    let lead = null
    try { if (S.routeLeadFromStone) lead = S.routeLeadFromStone(p, x, z) } catch (e) { S.log('route lead ' + e) }
    let best = -1, bd = 1e18
    if (lead != null) best = lead.road
    else for (let i = 0; i < total; i++) {
      if (read.indexOf(i) >= 0) continue
      let n = r.roads[i]
      let d = hd(x, z, Number(n.x), Number(n.z))
      if (d < bd) { bd = d; best = i }
    }
    if (best < 0) {
      title(server, name, { text: 'Poneglyph', color: 'dark_aqua' }, { text: 'The way to Laugh Tale lies past ' + String(r.p.fakeName), color: 'gold' })
      p.tell(Text.darkAqua('[Poneglyph] ').append(Text.white('You have read all ' + total + ' Road Poneglyphs. The way to ' + String(r.p.laughName) + ' lies past '))
        .append(Text.gold(String(r.p.fakeName))).append(Text.white(': sail there, and your Log Pose points on into the fog.')))
      sound(server, name, 'minecraft:block.enchantment_table.use', 1, 0.6)
      try { if (S.routeLeadOn) { let l = S.routeLeadOn(p); if (l != null && l.res != null && S.routeTellLead) S.routeTellLead(p, l.res, 'On to ' + String(r.p.fakeName) + '.') } } catch (e) { S.log('route lead ' + e) }
      return
    }
    let road = r.roads[best]
    let info = infoOf(level, road)
    let px = Number(p.getX()), pz = Number(p.getZ())
    let dist = Math.round(hd(px, pz, info.x, info.z))
    let dir = compass(px, pz, info.x, info.z)
    if (PC.setLock !== false && (lead == null || lead.plain)) setLock(p, info.key)
    title(server, name, { text: 'Poneglyph', color: 'dark_aqua' }, { text: 'It speaks of Road Poneglyph ' + roman(best) + ' of ' + roman(total - 1), color: 'red' })
    sound(server, name, 'minecraft:block.enchantment_table.use', 1, 0.6)
    sound(server, name, 'minecraft:ambient.cave', 0.6, 1.4)
    particles(server, name, 'minecraft:enchant', 60)
    p.tell(Text.darkAqua('[Poneglyph] ').append(Text.white('The glyphs speak of ')).append(Text.red('Road Poneglyph ' + roman(best) + ' of ' + roman(total - 1)))
      .append(Text.white(', on ')).append(Text.yellow(info.name)).append(Text.white(': ' + full(dist) + ' blocks to the ' + dir + '.')))
    if (lead != null && lead.res != null && S.routeTellLead) S.routeTellLead(p, lead.res, 'The glyphs set your course.')
    else if (PC.setLock !== false) p.tell(Text.darkAqua('[Poneglyph] ').append(Text.gray('Your Log Pose points at ' + info.name + ' until you get there.')))
    p.tell(Text.darkAqua('[Poneglyph] ').append(Text.gray('Road Poneglyphs read: ' + read.length + ' of ' + total + ' (' + roadList(read) + ').')))
  }

  // which of the four this Road Poneglyph block belongs to: -1 none, -2 the last stone on Laugh Tale
  function roadAt(server, r, x, y, z) {
    let hit = -1
    try {
      let b = builtStore(server)
      b.getAllKeys().forEach(k => {
        let t = b.getCompound(k)
        if (String(t.getString('kind')) !== 'road') return
        if (x >= t.getInt('x0') - 1 && x <= t.getInt('x1') + 1 && z >= t.getInt('z0') - 1 && z <= t.getInt('z1') + 1 && y >= t.getInt('y0') - 2 && y <= t.getInt('y1') + 2) hit = t.getInt('road')
      })
    } catch (e) { }
    if (hit >= 0) return hit
    if (S.laughTaleStoneAt && S.laughTaleStoneAt(server, x, y, z)) return -2
    let n = null
    try { n = r.nodeAt(x, z) } catch (e) { }
    if (n != null && Number(n.road) >= 0) return Number(n.road)
    if (n != null && Number(n.kind) === Number(Route.LAUGH)) return -2
    return -1
  }

  function readRoad(p, x, y, z) {
    let server = p.server, level = p.level, name = p.username
    let r = route()
    if (r == null) { p.tell(Text.gray('The red glyphs are an old script nobody can read here (this world has no route).')); return }
    let k = roadAt(server, r, x, y, z)
    if (k === -2) {
      if (!cooled(p, 'laugh')) return
      if (S.laughTaleRead) S.laughTaleRead(p)
      else p.tell(Text.gold('[Laugh Tale] ').append(Text.white('The last stone. Its glyphs tell of the treasure on the altar.')))
      return
    }
    if (k < 0) {
      if (!cooled(p, 'b' + (x >> 3) + ',' + (y >> 3) + ',' + (z >> 3))) return
      p.tell(Text.darkRed('[Road Poneglyph] ').append(Text.gray('The glyphs of this stone are worn away: it is not one of the four.')))
      return
    }
    // 3.8.3: locked behind iron bars until its guardian falls (70_road_guardians.js)
    let lock = S.roadGuardianLock ? S.roadGuardianLock(server, k) : null
    if (lock != null) {
      if (!cooled(p, 'L' + k)) return
      p.tell(Text.darkRed('[Road Poneglyph ' + roman(k) + '] ').append(Text.gray('Iron bars hold it fast. ')).append(Text.gold(lock)).append(Text.gray(' guards it: beat him and the bars fall.')))
      sound(server, name, 'minecraft:block.iron_door.close', 0.8, 0.7)
      return
    }
    if (!cooled(p, 'r' + k)) return
    let total = roadsTotal()
    let info = infoOf(level, r.roads[k])
    let read = roadsOf(p)
    if (read.indexOf(k) >= 0) {
      p.setStatusMessage(Text.darkRed('Road Poneglyph ' + roman(k) + ' of ' + roman(total - 1) + ': ').append(Text.gray('already read (' + read.length + ' of ' + total + ': ' + roadList(read) + ')')))
      sound(server, name, 'minecraft:block.enchantment_table.use', 0.6, 0.8)
      leadOn(p, r, k, total)   // 4.0: reading it again points the Log Pose on again
      return
    }
    read.push(k)
    read = setRoads(p, read)
    if (lockOf(p) === info.key) setLock(p, '')
    let done = read.filter(v => v < total).length >= total
    title(server, name, { text: 'Road Poneglyph ' + roman(k) + ' of ' + roman(total - 1), color: 'dark_red', bold: true },
      done ? { text: 'All ' + total + ' read: the way to ' + String(r.p.laughName) + ' is open', color: 'gold' } : { text: read.length + ' of ' + total + ' read', color: 'gold' }, '10 90 25')
    sound(server, name, 'minecraft:block.beacon.activate', 1, 0.6)
    sound(server, name, 'minecraft:ui.toast.challenge_complete', 1, done ? 0.8 : 1.2)
    particles(server, name, 'minecraft:enchant', 120)
    p.tell(Text.darkRed('[Road Poneglyph] ').append(Text.white('You read the red stone of ')).append(Text.yellow(info.name)).append(Text.white(': ')).append(Text.red('Road Poneglyph ' + roman(k) + ' of ' + roman(total - 1)))
      .append(Text.white('. Read: ' + read.length + ' of ' + total + ' (' + roadList(read) + ').')))
    if (done) {
      p.tell(Text.gold('[Road Poneglyph] ').append(Text.white('Sail on to ')).append(Text.gold(String(r.p.fakeName))).append(Text.white(': from there your Log Pose points at ' + String(r.p.laughName) + ', and its deep fog lets you and your ship through.')))
      if (PC.announce !== false) {
        server.tell(Text.gold('[Road Poneglyph] ').append(Text.yellow(name)).append(Text.white(' has read all four Road Poneglyphs. The way to ' + String(r.p.laughName) + ' is open to them.')))
        run(server, 'execute as @a at @s run playsound minecraft:block.bell.resonate master @s ~ ~ ~ 0.8 0.6')
      }
    }
    leadOn(p, r, k, total)
  }

  // 4.0: a Road Poneglyph read (or read again) after its guardian fell points the Log Pose on to the next one, along the
  // chain it stands on (77_routes.js), or - all read - along the player's route to Raftel
  function leadOn(p, r, k, total) {
    let lead = null
    try { if (S.routeLeadFromRoad) lead = S.routeLeadFromRoad(p, k) } catch (e) { S.log('route lead ' + e) }
    if (lead == null) {
      if (lockOf(p) === infoOf(p.level, r.roads[k]).key) setLock(p, '')
      p.tell(Text.darkRed('[Road Poneglyph] ').append(Text.gray('Any Poneglyph will tell you where the nearest of the others lies.')))
      return
    }
    if (lead.road >= 0) {
      let ni = infoOf(p.level, r.roads[lead.road])
      p.tell(Text.darkRed('[Road Poneglyph] ').append(Text.white('Its glyphs name the next stone: ')).append(Text.red('Road Poneglyph ' + roman(lead.road) + ' of ' + roman(total - 1)))
        .append(Text.white(', on ')).append(Text.yellow(ni.name)).append(Text.white('.')))
      if (S.routeTellLead) S.routeTellLead(p, lead.res, 'Course set for it.')
    } else if (S.routeTellLead && lead.res != null) S.routeTellLead(p, lead.res, 'All four read.')
  }

  BlockEvents.rightClicked(event => {
    let p = event.player
    if (p == null) return
    let id = String(event.block.id)
    if (id !== STONE && id !== ROAD) return
    try { if (String(event.hand) !== 'MAIN_HAND') return } catch (e) { }
    let x = Number(event.block.x), y = Number(event.block.y), z = Number(event.block.z)
    try {
      if (id === STONE) readStone(p, x, y, z)
      else readRoad(p, x, y, z)
    } catch (e) {
      console.error('[STODD] Poneglyph reading: ' + e)
      try { p.tell(Text.red('[STODD] The Poneglyph failed: ' + e + ' (see the log)')) } catch (e2) { }
    }
    event.cancel()     // KubeJS 6: cancel() also leaves the handler, so it comes last
  })

  // ------------------------------------------------------------------ commands
  function progress(src, p) {
    let r = route(), total = roadsTotal(), read = roadsOf(p)
    src.sendSystemMessage(Text.darkRed('==== Road Poneglyphs: ').append(Text.yellow(p.username)).append(Text.darkRed(' ====')))
    if (r == null) { src.sendSystemMessage(Text.gray('This world has no route (not a STODD Core 3.8 world): there are no Road Poneglyphs to read.')); return 1 }
    src.sendSystemMessage(Text.gray('Read ').append(Text.gold(read.length + ' of ' + total)).append(Text.gray(read.length ? ':' : ' yet.')))
    read.forEach(k => {
      if (k >= total) return
      let info = infoOf(p.level, r.roads[k])
      src.sendSystemMessage(Text.gray('  ').append(Text.red(roman(k))).append(Text.gray(' - ')).append(Text.yellow(info.name)))
    })
    let left = []
    for (let i = 0; i < total; i++) if (read.indexOf(i) < 0) left.push(roman(i))
    if (left.length > 0) src.sendSystemMessage(Text.gray('Not read: ' + left.join(', ') + '. Read any Poneglyph: it names the nearest of them and sets your Log Pose on it.'))
    else src.sendSystemMessage(Text.gold('All four read: the way to ' + String(r.p.laughName) + ' (past ' + String(r.p.fakeName) + ') is open to you.'))
    let lock = lockOf(p)
    if (lock !== '') src.sendSystemMessage(Text.gray('Your Log Pose is set on: ').append(Text.yellow(describeKey(p.level, lock) || lock)))
    return 1
  }
  function parseRoads(word, total) {
    let w = String(word).trim().toUpperCase()
    if (w === 'ALL') { let a = []; for (let i = 0; i < total; i++) a.push(i); return a }
    if (/^[0-9]+$/.test(w)) { let v = Number(w); return v >= 0 && v < total ? [v] : null }
    let i = ROMAN.indexOf(w)
    return i >= 0 && i < total ? [i] : null
  }
  function nearestOf(r, x, z, kind, level) {
    let best = null, bd = 1e18
    for (let i = 0; i < r.nodes.length; i++) {
      let n = r.nodes[i]
      if (kind === 'stone' && Number(n.boss) <= 0 && hd(x, z, Number(n.x), Number(n.z)) > Math.min(bd, 20000)) continue   // roaming checks are dearer: only near ones
      if (kindOf(n, level) !== kind) continue
      let d = hd(x, z, Number(n.x), Number(n.z))
      if (d < bd) { bd = d; best = n }
    }
    return best == null ? null : { n: best, d: bd }
  }
  function locateLine(src, level, label, hit, px, pz) {
    if (hit == null) { src.sendSystemMessage(Text.gray(label + ': none in this world.')); return }
    let n = hit.n, info = infoOf(level, n)
    let b = builtOf(level.getServer(), Number(n.id))
    let where = b != null ? ('stone at ' + b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0')) : 'not built yet'
    let dir = compass(px, pz, info.x, info.z)
    src.sendSystemMessage(Text.gold(label + ': ').append(Text.yellow(info.name)).append(Text.gray(' (island ' + Number(n.id) + ', centre ' + info.x + ', ' + info.z + ') ' +
      full(hit.d) + ' blocks ' + dir + '; ' + where)))
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let Arguments = event.arguments
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    event.register(Commands.literal('stodd').then(Commands.literal('poneglyph')
      .executes(ctx => progress(ctx.source, ctx.source.getPlayerOrException()))
      .then(Commands.literal('grant').requires(src => src.hasPermission(2))
        .then(Commands.argument('target', Arguments.PLAYER.create(event))
          .then(Commands.argument('road', StrArg.word())
            .suggests((ctx, builder) => { ['0', '1', '2', '3', 'all'].forEach(s => builder.suggest(s)); return builder.buildFuture() })
            .executes(ctx => {
              let p = Arguments.PLAYER.getResult(ctx, 'target')
              let total = roadsTotal()
              let add = parseRoads(StrArg.getString(ctx, 'road'), total)
              if (add == null) { ctx.source.sendSystemMessage(Text.red('Give a Road Poneglyph number 0-' + (total - 1) + ' (or I-' + roman(total - 1) + '), or all.')); return 0 }
              let had = roadsOf(p).length
              let now = setRoads(p, roadsOf(p).concat(add))
              ctx.source.sendSystemMessage(Text.green(p.username + ' has now read ' + now.length + ' of ' + total + ' Road Poneglyphs (' + roadList(now) + ').'))
              if (now.length > had) p.tell(Text.darkRed('[Road Poneglyph] ').append(Text.white('An operator granted you Road Poneglyph ' + add.map(v => roman(v)).join(', ') + '. Read: ' + now.length + ' of ' + total + '.')))
              return 1
            }))))
      .then(Commands.literal('reset').requires(src => src.hasPermission(2))
        .then(Commands.argument('target', Arguments.PLAYER.create(event)).executes(ctx => {
          let p = Arguments.PLAYER.getResult(ctx, 'target')
          setRoads(p, [])
          let lock = lockOf(p), r = route(), wasRoad = false
          if (r != null && lock !== '') { for (let i = 0; i < r.roads.length; i++) if (infoOf(p.level, r.roads[i]).key === lock) wasRoad = true }
          if (wasRoad) setLock(p, '')
          ctx.source.sendSystemMessage(Text.green(p.username + ' has read no Road Poneglyphs now' + (wasRoad ? ' (and their Log Pose lock on a Road Poneglyph island is gone).' : '.')))
          return 1
        })))
      .then(Commands.literal('locate').requires(src => src.hasPermission(2)).executes(ctx => {
        let src = ctx.source, p = src.getPlayerOrException(), r = route()
        if (r == null) { src.sendSystemMessage(Text.red('This world has no route.')); return 0 }
        let px = Number(p.getX()), pz = Number(p.getZ())
        locateLine(src, p.level, 'Nearest Poneglyph', nearestOf(r, px, pz, 'stone', p.level), px, pz)
        locateLine(src, p.level, 'Nearest Road Poneglyph', nearestOf(r, px, pz, 'road', p.level), px, pz)
        for (let i = 0; i < r.roads.length; i++) {
          let n = r.roads[i], info = infoOf(p.level, n), b = builtOf(p.server, Number(n.id))
          src.sendSystemMessage(Text.gray('  Road ' + roman(i) + ': ' + info.name + ' (chain ' + (Number(n.chain) + 1) + ', centre ' + info.x + ', ' + info.z + ')' +
            (b != null ? ' stone at ' + b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0') : ' not built yet')))
        }
        return 1
      }))
      .then(Commands.literal('build').requires(src => src.hasPermission(2)).executes(ctx => {
        let src = ctx.source, p = src.getPlayerOrException(), r = route()
        if (r == null) { src.sendSystemMessage(Text.red('This world has no route.')); return 0 }
        let px = Number(p.getX()), pz = Number(p.getZ())
        let a = nearestOf(r, px, pz, 'stone', p.level), b = nearestOf(r, px, pz, 'road', p.level)
        let hit = a == null ? b : (b == null ? a : (b.d < a.d ? b : a))
        if (hit == null || hit.d > 600) { src.sendSystemMessage(Text.yellow('No Poneglyph island within 600 blocks.')); return 0 }
        let n = hit.n, kind = kindOf(n, p.level)
        let have = builtOf(p.server, Number(n.id))
        if (have != null) { src.sendSystemMessage(Text.green('Already built: stone at ' + have.getInt('x0') + ' ' + have.getInt('y0') + ' ' + have.getInt('z0'))); return 1 }
        let res = tryBuild(p.level, n, kind, 'force')
        if (res.state === 'built') { src.sendSystemMessage(Text.green('Built the ' + (kind === 'road' ? 'Road Poneglyph ' + roman(Number(n.road)) : 'Poneglyph') + ' of ' + res.name + ' at ' + res.x + ' ' + res.y + ' ' + res.z)); return 1 }
        src.sendSystemMessage(Text.yellow('Not built: ' + res.why + '. Stand closer to the island (its chunks must be loaded).'))
        return 0
      }))))
  })

  S.poneglyphTest = { tryBuild: tryBuild, buildNear: buildNear, reshape: reshape, isCube: isCube, readStone: readStone, readRoad: readRoad, roadAt: roadAt, rectFor: rectFor, parseRoads: parseRoads, lastRead: lastRead,
    kindOf: kindOf, nearestOf: nearestOf, surfaceY: surfaceY, tidy: tidy, tried: tried, fails: fails, waits: waits }
})()
