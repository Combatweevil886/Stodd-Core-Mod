// priority: 370
// THE ROAD PONEGLYPH GUARDIANS (STODD Core 3.8.3)
//   Each of the four Road Poneglyphs is guarded by one of the custom bosses (roadGuardians.bosses, Road I to IV):
//     3.11: the Ruined Sorcerer (his Ruined Castle, 59_sorcerer.js), the Drunken Captain (his Wreck, 59_captain.js),
//     Ryomen-Gyo the Drowned King and Vihitor the Strongest. (Before 3.11 Roads I and II had the Drowned Prince and the
//     Pretender, the bigger two retextured: a world that already built their shrine / temple keeps them there.)
//   The road's island gets its guardian's structure: a Vihitor's Sacred Temple or a Ryomen-Gyo's Drowned Shrine, a little
//   way off the island's waystone. 3.8.8: the world generator builds it with the island's chunks (structure
//   stodd_core:road_guardian, Java GuardianSites / GuardianStructure), on cells no city block or island dressing may use;
//   this script only finds it when a player comes near and keeps its cage. Land generated before 3.8.8 still gets it the
//   old way, built by commands the first time a player comes near. The Road Poneglyph is built into the battle arena
//   under it, against the arena wall, locked in a cage of iron bars. Nobody can read it through the bars (broken bars grow
//   back while the guardian lives). Wake the guardian as always - a Sacred Charm on the temple's pedestal, a Drowned Finger
//   on the shrine's altar - and when he falls the bars fall with him.
//   A Road Poneglyph that was already standing by the waystone (a world from before 3.8.3) moves into the arena.
//   If no spot on the island fits the structure, the road keeps a plain stone by the waystone (62_poneglyphs.js).
//   /stodd guardians                    where the four guardians are and how they stand
//   /stodd guardians build|lock|unlock  operators: find (or, on old land, build) the nearest now; lock or free its cage
// Settings: roadGuardians in config/stodd/progression.toml; which boss guards which road is `guardsRoad` in config/stodd/content/bosses (3.9).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 70_road_guardians.js disabled'); return }
  let RB = S.routeBuild
  if (!RB || !S.routeNow) { console.error('[STODD] 62_poneglyphs.js failed to load - 70_road_guardians.js disabled'); return }
  let RG = Object.assign({
    enabled: true,
    bosses: ['ruined_sorcerer', 'drunken_captain', 'ryomengyo', 'vihitor'],
    buildRange: 140,
    keepBars: true,
    moveOldStone: true
  }, S.cfg.roadGuardians || {})
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let CompoundTag = S.J.CompoundTag
  let HM = null
  try { HM = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types') } catch (e) { }
  // 3.8.8: where the world generator puts each road's structure
  let GS = null
  try { GS = Java.loadClass('stodd.core.mc.GuardianSites') } catch (e) { }
  let ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
  function roman(k) { return ROMAN[k] || String(k + 1) }
  function run(server, cmd) { S.run(server, cmd) }
  let D = 'execute in minecraft:overworld run '

  // ------------------------------------------------------------------ the guardians and their structures
  function cfgName(c, d) { let v = S.cfg[c]; return v && v.name ? String(v.name) : d }
  let BOSS = {
    vihitor: { name: cfgName('vihitor', 'Vihitor the Strongest'), kind: 'temple', key: 'a Sacred Charm', color: 'gold', cfg: 'vihitor' },
    vihitor_lesser: { name: cfgName('vihitorLesser', 'Vihitor the Pretender'), kind: 'temple', key: 'a Sacred Charm', color: 'green', cfg: 'vihitorLesser' },
    ryomengyo: { name: cfgName('ryomengyo', 'Ryomen-Gyo the Drowned King'), kind: 'shrine', key: 'a Drowned Finger', color: 'darkAqua', cfg: 'ryomengyo' },
    ryomengyo_lesser: { name: cfgName('ryomengyoLesser', 'Ryomen-Gyo the Drowned Prince'), kind: 'shrine', key: 'a Drowned Finger', color: 'lightPurple', cfg: 'ryomengyoLesser' },
    // 3.11
    drunken_captain: { name: cfgName('drunken_captain', 'The Drunken Captain'), kind: 'wreck', key: 'some booze (a bottle of rum)', color: 'gold', cfg: 'drunken_captain' },
    ruined_sorcerer: { name: cfgName('ruined_sorcerer', 'The Ruined Sorcerer'), kind: 'castle', key: 'a Promise Ring (once the four wards burn)', color: 'darkPurple', cfg: 'ruined_sorcerer' }
  }
  // the templates (tools/gen_shrine.py, the 3.5 temple): ground layer, pedestal / altar, the arena's middle and the cage
  // (a 5 x 5 ring of bars, 4 high, with a roof, against the arena's east wall; the stone is the 3 x 3 x 3 inside it)
  let SPEC = {
    temple: { tpl: 'stodd:isle/sky_temple', size: 95, foot: 34, ped: [47, 42, 31], pedBlock: 'stodd:vihitor_pedestal',
      arena: [47, 3, 47], cage: [68, 3, 45], ringStep: 18, label: 'Sacred Temple', blockName: 'pedestal', clearAbove: 50, maxSlope: 24 },
    shrine: { tpl: 'stodd:isle/drowned_shrine', size: 47, foot: 24, ped: [23, 30, 10], pedBlock: 'stodd:drowned_altar',
      arena: [23, 3, 23], cage: [37, 3, 21], ringStep: 14, label: 'Drowned Shrine', blockName: 'altar', clearAbove: 40, maxSlope: 16 },
    // 3.11 (tools/gen_guard_sites.py; the same numbers as stodd.core.gen.GuardianSpecs)
    wreck: { tpl: 'stodd:isle/guard_wreck', size: 47, foot: 3, ped: [9, 10, 23], pedBlock: 'stodd:captains_keg', cageTpl: 'stodd:isle/guard_cage_shrine',
      arena: [23, 3, 23], cage: [23, 3, 21], ringStep: 14, label: 'Captain\'s Wreck', blockName: 'keg in the captain\'s cabin', clearAbove: 40, maxSlope: 16,
      where: 'in the hold of the Captain\'s Wreck' },
    castle: { tpl: 'stodd:isle/guard_castle', size: 47, foot: 3, ped: [23, 4, 13], pedBlock: 'stodd:bride_coffin', cageTpl: 'stodd:isle/guard_cage_shrine',
      arena: [23, 3, 20], cage: [15, 3, 29], ringStep: 14, label: 'Ruined Castle', blockName: 'coffin before the throne', clearAbove: 40, maxSlope: 16,
      where: 'in the courtyard of the Ruined Castle' }
  }
  let ROAD = 'stodd:road_poneglyph', BARS = 'minecraft:iron_bars', ROOF = 'minecraft:polished_blackstone_bricks'

  function route() { return S.routeNow() }
  // a boss's name in its colour (Text.gold, Text.green ...)
  function named(b) {
    let t = null
    if (b.color === 'gold') t = Text.gold(b.name)
    else if (b.color === 'green') t = Text.green(b.name)
    else if (b.color === 'darkAqua') t = Text.darkAqua(b.name)
    else if (b.color === 'lightPurple') t = Text.lightPurple(b.name)
    else if (b.color === 'darkPurple') t = Text.darkPurple(b.name)
    else t = Text.white(b.name)
    return t.bold()
  }
  // the guardian of Road k ('vihitor' ...), or null: none set, switched off, or its structure found no room
  function guardianOf(k) {
    if (RG.enabled === false || k < 0) return null
    let l = RG.bosses || []
    let g = l[k] == null ? null : String(l[k])
    if (g == null || BOSS[g] == null) return null
    let c = S.cfg[BOSS[g].cfg]
    if (c && c.enabled === false) return null
    if (g.indexOf('_lesser') > 0) { let base = S.cfg[g.replace('_lesser', '')]; if (base && base.enabled === false) return null }
    let r = route()
    if (r == null || k >= Number(r.roads.length)) return null
    if (failed[Number(r.roads[k].id)]) return null
    return g
  }
  S.roadGuardianOf = guardianOf
  S.roadGuardianOn = function (keys) {
    let r = route()
    if (r == null) return false
    for (let k = 0; k < Number(r.roads.length); k++) {
      let g = guardianOf(k)
      if (g != null && keys.some(x => g === x || g === x + '_lesser')) return true
    }
    return false
  }
  // the guardian of the Road Poneglyph island at (x, z), or null (56 / 57: which boss a pedestal or altar wakes)
  // 3.11: the boss its structure was built for, once it is built (a world from before 3.11 keeps the Prince and the
  // Pretender in the shrine and temple they already have)
  S.roadGuardianAt = function (level, x, z) {
    let r = route()
    if (r == null) return null
    let n = null
    try { n = r.nodeAt(x, z) } catch (e) { }
    if (n == null || Number(n.road) < 0) return null
    if (RB.hd(x, z, Number(n.x), Number(n.z)) > Number(n.r) * 1.6 + 120) return null
    try {
      let server = level.getServer(), t = recOf(server, Number(n.id))
      if (t != null && String(t.getString('state')) === 'built' && BOSS[String(t.getString('boss'))] != null) return String(t.getString('boss'))
    } catch (e) { }
    return guardianOf(Number(n.road))
  }
  S.roadGuardianClaims = function (server, n) { return Number(n.road) >= 0 && guardianOf(Number(n.road)) != null }

  // ------------------------------------------------------------------ records
  let SERVER = null        // the running server (for the guides, which only know a position)
  let failed = {}          // node id -> true: no room for the structure (the road keeps a plain stone)
  function store(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_roadguard')) pd.put('stodd_roadguard', new CompoundTag())
    return pd.getCompound('stodd_roadguard')
  }
  function recOf(server, nodeId) {
    try { let s = store(server), k = 'n' + nodeId; return s.contains(k) ? s.getCompound(k) : null } catch (e) { return null }
  }
  function recOfRoad(server, k) {
    let r = route()
    if (r == null || k < 0 || k >= Number(r.roads.length)) return null
    return recOf(server, Number(r.roads[k].id))
  }
  ServerEvents.loaded(event => {
    try {
      let s = store(event.server), retry = []
      s.getAllKeys().forEach(k => {
        let t = s.getCompound(k)
        if (String(t.getString('state')) !== 'failed') return
        // 3.8.3 - 3.8.5 gave up on islands their strict ground rules disliked, and 3.11 on some it could not finish (its
        // keg / coffin not yet registered, chunks that would not load): those get another go, once
        if (t.getInt('v') < 3120) retry.push(String(k))
        else failed[t.getInt('node')] = true
      })
      retry.forEach(k => s.remove(k))
      if (retry.length > 0) console.info('[STODD] Road Poneglyph guardians: trying again on ' + retry.length + ' road island(s) an older version gave up on')
    } catch (e) { }
  })
  // the name of the boss that still holds Road k behind bars, or null (62_poneglyphs.js refuses to read it then)
  S.roadGuardianLock = function (server, k) {
    let t = recOfRoad(server, k)
    // 3.8.8: a guarded road whose structure has not been found / built yet is locked too
    if (t == null) { let g0 = guardianOf(k); return g0 != null ? BOSS[g0].name : null }
    if (String(t.getString('state')) !== 'built' || !t.getBoolean('locked')) return null
    let b = BOSS[String(t.getString('boss'))]
    return b ? b.name : 'Its guardian'
  }

  // ------------------------------------------------------------------ the ground
  let SOFT = /(air|leaves|_log$|_wood$|_stem$|hyphae|grass$|fern|flower|tulip|orchid|allium|bluet|daisy|poppy|dandelion|lily|vine|sapling|bush|mushroom|_carpet|snow$|bamboo|azalea|moss_carpet|roots|sprouts|dripleaf|petals|sugar_cane|cactus|pumpkin|melon)/
  let WET = /(water|lava|bubble|ice$|kelp|seagrass)/
  function topAt(level, x, z) {
    let h = null
    if (HM != null) { try { h = Number(level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, x, z)) } catch (e) { } }
    if (h == null || !(h > -60 && h < 320)) h = 200
    for (let y = h - 1; y > -60; y--) {
      let id = RB.blockIdAt(level, x, y, z)
      if (WET.test(id)) return { y: y, wet: true, id: id }
      if (SOFT.test(id.split(':')[1] || '')) continue
      return { y: y, wet: false, id: id }
    }
    return null
  }
  // is the chunk holding (x, z) loaded? (never load one just to look at it)
  function loadedAt(level, x, z) {
    try { return !!level.hasChunk(x >> 4, z >> 4) } catch (e) { return RB.chunksLoaded(level, x, z, x, z) }
  }
  // how the ground under a footprint centred on (x, z) suits the structure, judged from the columns that are loaded.
  // 3.8.6: nothing but the waystone rules a spot out - water, slopes, low ground and buildings only make it score worse,
  // so a road island always gets its structure (over the sea if it must). seen = the share of columns that were loaded.
  function siteCheck(level, sp, x, z) {
    let half = Math.floor(sp.size / 2), step = sp.size > 60 ? 16 : 8
    let ys = [], wet = 0, n = 0, built = 0, all = 0
    for (let i = -half; i <= half; i += step) {
      for (let j = -half; j <= half; j += step) {
        all++
        if (!loadedAt(level, x + i, z + j)) continue
        n++
        let g = topAt(level, x + i, z + j)
        if (g == null || g.wet) { wet++; continue }
        if (/waystone/.test(g.id)) return { ok: false, why: 'waystone' }
        if (/(bricks|planks|_slab|_stairs|glass|concrete|polished|chest|_bars)/.test(g.id)) built++
        ys.push(g.y)
      }
    }
    if (n === 0) return { ok: false, why: 'unloaded', seen: 0 }
    ys.sort((a, b) => a - b)
    let foot = ys.length > 0 ? ys[Math.floor(ys.length / 2)] : 64
    let slope = ys.length > 1 ? ys[Math.floor((ys.length - 1) * 0.9)] - ys[Math.floor((ys.length - 1) * 0.1)] : 0
    foot = Math.max(65, Math.min(foot, 200))          // the courtyard never sits in the sea
    return { ok: true, foot: foot, slope: slope, wet: wet / n, built: built / n, seen: n / all,
      good: wet <= n * 0.15 && built <= n * 0.15 && slope <= sp.maxSlope }
  }
  // where a structure may stand: two square rings round the waystone, far enough that its footprint never covers the
  // waystone or its plaza
  function spotsFor(sp, c) {
    let half = Math.floor(sp.size / 2), out = []
    ;[half + 10, half + 10 + sp.ringStep].forEach((m, ring) => {
      ;[0, -0.25, 0.25, -0.5, 0.5].forEach(f => {
        let t = Math.round(f * half)
        out.push({ x: c.x + m, z: c.z + t, ring: ring, t: t }, { x: c.x - m, z: c.z - t, ring: ring, t: t },
          { x: c.x - t, z: c.z + m, ring: ring, t: t }, { x: c.x + t, z: c.z - m, ring: ring, t: t })
      })
    })
    return out
  }
  function box(sp, q) {
    let half = Math.floor(sp.size / 2)
    return { x0: q.x - half - 4, z0: q.z - half - 4, x1: q.x + half + 4, z1: q.z + half + 4 }
  }
  // the chunks under a chosen spot are kept loaded (forceload) until it is built, so a short render distance cannot stop it
  function forceLoad(server, b, on) {
    run(server, D + 'forceload ' + (on ? 'add ' : 'remove ') + b.x0 + ' ' + b.z0 + ' ' + b.x1 + ' ' + b.z1)
  }

  // ------------------------------------------------------------------ building one
  // 'built' | 'wait' (loading its chunks, a player in the way) | 'bad' (it could not be placed)
  // opts.force: build now; opts.patient: the island has been waited on long enough; opts.spot: the spot chosen before
  let why = {}                // node id -> the last reason it was not built (for /stodd guardians and the log)
  function tryBuild(level, n, opts) {
    opts = opts || {}
    let server = level.getServer()
    let k = Number(n.road), g = guardianOf(k)
    if (g == null) return { state: 'bad', why: 'no guardian' }
    let sp = SPEC[BOSS[g].kind]
    if (!RB.blockExists(sp.pedBlock) || !RB.blockExists(ROAD)) return { state: 'bad', why: sp.pedBlock + ' or ' + ROAD + ' is not registered' }
    let c = RB.centreOf(level, n)
    let half = Math.floor(sp.size / 2)
    let best = null, seenAny = false, blocked = 0, spots = opts.spot ? [opts.spot] : spotsFor(sp, c)
    spots.forEach(q => {
      if (RB.playerNear(level, q.x - half - 2, q.z - half - 2, q.x + half + 2, q.z + half + 2, 0, null)) { blocked++; return }
      let r = siteCheck(level, sp, q.x, q.z)
      if (!r.ok) return
      seenAny = true
      if (r.seen < 0.3 && !opts.spot) return          // too little of it loaded to judge
      let score = r.wet * 120 + r.built * 120 + Math.max(0, r.slope - sp.maxSlope) * 3 + r.slope * 0.6 + (q.ring || 0) * 4 + Math.abs(q.t || 0) * 0.02 + (1 - r.seen) * 10
      if (best == null || score < best.score) best = { x: q.x, z: q.z, ring: q.ring, t: q.t, foot: q.foot != null ? q.foot : r.foot, slope: r.slope, wet: r.wet, built: r.built, good: r.good, seen: r.seen, score: score }
    })
    if (best == null) {
      return { state: 'wait', why: blocked > 0 && !seenAny ? 'a player is standing where it goes' : 'its chunks are not loaded yet (come closer to the waystone)' }
    }
    let full = RB.chunksLoaded(level, box(sp, best).x0, box(sp, best).z0, box(sp, best).x1, box(sp, best).z1)
    if (!full) {
      // keep the spot's chunks loaded and build there once they are in
      if (opts.force || opts.patient || best.good) return { state: 'load', spot: best, why: 'loading the chunks under its spot (' + Math.round(best.wet * 100) + '% water, slope ' + best.slope + ')' }
      return { state: 'wait', why: 'looking for a spot (the best so far is ' + Math.round(best.wet * 100) + '% water, slope ' + best.slope + ')' }
    }
    if (!best.good && !opts.force && !opts.patient && !opts.spot) {
      return { state: 'wait', why: 'looking for a better spot (the best so far is ' + Math.round(best.wet * 100) + '% water, slope ' + best.slope + ')' }
    }
    let x0 = best.x - half, z0 = best.z - half, x1 = x0 + sp.size - 1, z1 = z0 + sp.size - 1
    let ox = x0, oy = best.foot - sp.foot, oz = z0
    // clear what stands above the ground (trees, hills) so nothing is left hanging over the courtyard
    for (let y = best.foot + 1; y <= best.foot + sp.clearAbove; y += 3) {
      run(server, D + 'fill ' + (x0 - 2) + ' ' + y + ' ' + (z0 - 2) + ' ' + (x1 + 2) + ' ' + Math.min(best.foot + sp.clearAbove, y + 2) + ' ' + (z1 + 2) + ' minecraft:air')
    }
    run(server, D + 'place template ' + sp.tpl + ' ' + ox + ' ' + oy + ' ' + oz)
    let ped = { x: ox + sp.ped[0], y: oy + sp.ped[1], z: oz + sp.ped[2] }
    if (RB.blockIdAt(level, ped.x, ped.y, ped.z) !== sp.pedBlock) return { state: 'bad', why: 'the ' + sp.label + ' did not appear at ' + ox + ' ' + oy + ' ' + oz + ' (place template ' + sp.tpl + ' refused?)' }
    // 3.9.2: blend the hills cut back round the courtyard into the island, clear the leaves of the trees that stood there
    if (RB.tidy) RB.tidy(level, x0 - 2, z0 - 2, x1 + 2, z1 + 2, best.foot, (S.cfg.tidy && typeof S.cfg.tidy.templeMargin === 'number') ? S.cfg.tidy.templeMargin : 10)
    // the cage and the stone in the arena
    let cx0 = ox + sp.cage[0], cy = oy + sp.cage[1], cz0 = oz + sp.cage[2], cx1 = cx0 + 4, cz1 = cz0 + 4
    run(server, D + 'fill ' + cx0 + ' ' + cy + ' ' + cz0 + ' ' + cx1 + ' ' + (cy + 3) + ' ' + cz1 + ' ' + BARS)
    run(server, D + 'fill ' + cx0 + ' ' + (cy + 4) + ' ' + cz0 + ' ' + cx1 + ' ' + (cy + 4) + ' ' + cz1 + ' ' + ROOF)
    run(server, D + 'fill ' + (cx0 + 1) + ' ' + (cy + 3) + ' ' + (cz0 + 1) + ' ' + (cx1 - 1) + ' ' + (cy + 3) + ' ' + (cz1 - 1) + ' minecraft:air')
    // an older stone by the waystone moves in here
    let old = S.poneglyphBuilt ? S.poneglyphBuilt(server, Number(n.id)) : null
    if (old != null && RG.moveOldStone !== false) {
      run(server, D + 'fill ' + old.getInt('x0') + ' ' + old.getInt('y0') + ' ' + old.getInt('z0') + ' ' + old.getInt('x1') + ' ' + old.getInt('y1') + ' ' + old.getInt('z1') + ' minecraft:air replace ' + ROAD)
    }
    run(server, D + 'fill ' + (cx0 + 1) + ' ' + cy + ' ' + (cz0 + 1) + ' ' + (cx1 - 1) + ' ' + (cy + 2) + ' ' + (cz1 - 1) + ' ' + ROAD)
    if (RB.blockIdAt(level, cx0 + 1, cy, cz0 + 1) !== ROAD) return { state: 'bad', why: 'the stone did not appear in the arena at ' + (cx0 + 1) + ' ' + cy + ' ' + (cz0 + 1) }
    console.info('[STODD] Road Poneglyph ' + roman(k) + ': built by commands (its land is older than the structure), ' + Math.round(best.wet * 100) + '% water, slope ' + best.slope)
    return remember(level, n, k, g, sp, ox, oy, oz, { x: best.x, z: best.z }, false)
  }
  // the records for a structure that stands (built above, or generated with the world): the stone (62_poneglyphs.js reads
  // it there) and the guardian, its cage locked; then the players nearby hear of it
  function remember(level, n, k, g, sp, ox, oy, oz, mid, gen) {
    let server = level.getServer()
    let ped = { x: ox + sp.ped[0], y: oy + sp.ped[1], z: oz + sp.ped[2] }
    let cx0 = ox + sp.cage[0], cy = oy + sp.cage[1], cz0 = oz + sp.cage[2], cx1 = cx0 + 4, cz1 = cz0 + 4
    let c = RB.centreOf(level, n)
    // an older stone by the waystone (a world from before 3.8.3) moves into the arena
    if (gen) {
      let old = S.poneglyphBuilt ? S.poneglyphBuilt(server, Number(n.id)) : null
      if (old != null && RG.moveOldStone !== false) {
        run(server, D + 'fill ' + old.getInt('x0') + ' ' + old.getInt('y0') + ' ' + old.getInt('z0') + ' ' + old.getInt('x1') + ' ' + old.getInt('y1') + ' ' + old.getInt('z1') + ' minecraft:air replace ' + ROAD)
      }
    }
    try {
      let t = new CompoundTag()
      t.putString('kind', 'road'); t.putInt('node', Number(n.id)); t.putInt('road', k)
      t.putInt('x0', cx0 + 1); t.putInt('y0', cy); t.putInt('z0', cz0 + 1)
      t.putInt('x1', cx1 - 1); t.putInt('y1', cy + 2); t.putInt('z1', cz1 - 1)
      t.putInt('px0', cx0); t.putInt('pz0', cz0); t.putInt('px1', cx1); t.putInt('pz1', cz1); t.putInt('base', cy - 1)
      t.putInt('cx', c.x); t.putInt('cz', c.z); t.putBoolean('arena', true)
      S.poneglyphStore(server).put('n' + Number(n.id), t)
    } catch (e) { S.log('road guardian stone record ' + e) }
    let gt = new CompoundTag()
    gt.putString('state', 'built'); gt.putString('boss', g); gt.putString('kind', BOSS[g].kind)
    gt.putInt('node', Number(n.id)); gt.putInt('road', k)
    gt.putInt('ox', ox); gt.putInt('oy', oy); gt.putInt('oz', oz)
    gt.putInt('px', ped.x); gt.putInt('py', ped.y); gt.putInt('pz', ped.z)
    gt.putDouble('ax', ox + sp.arena[0] + 0.5); gt.putInt('ay', oy + sp.arena[1]); gt.putDouble('az', oz + sp.arena[2] + 0.5)
    gt.putInt('cx0', cx0); gt.putInt('cy', cy); gt.putInt('cz0', cz0); gt.putInt('cx1', cx1); gt.putInt('cz1', cz1)
    gt.putBoolean('locked', true)
    gt.putBoolean('gen', !!gen)
    gt.putLong('cdSeen', cooldownAt(server, gt))
    store(server).put('n' + Number(n.id), gt)
    let info = S.routeInfo(level, n), b = BOSS[g]
    delete why[Number(n.id)]
    console.info('[STODD] Road Poneglyph ' + roman(k) + ': ' + sp.label + ' of ' + b.name + (gen ? ' found (generated with the world)' : ' built') + ' on ' + info.name + ' at ' + ox + ' ' + oy + ' ' + oz + ' (stone in the arena at ' + (cx0 + 1) + ' ' + cy + ' ' + (cz0 + 1) + ')')
    RB.playersIn(level).forEach(p => {
      if (RB.hd(Number(p.getX()), Number(p.getZ()), mid.x, mid.z) > 260) return
      try {
        p.tell(Text.darkRed('[Road Poneglyph ' + roman(k) + '] ').append(Text.white('lies locked behind iron bars ' + (sp.where || 'in the arena under the ' + sp.label) + ' of ' + info.name + '. '))
          .append(named(b)).append(Text.white(' guards it: offer ' + b.key + ' at the ' + sp.blockName + ' to wake him.')))
      } catch (e) { }
    })
    return { state: 'built', x: ped.x, y: ped.y, z: ped.z, name: info.name, label: sp.label, gen: !!gen }
  }

  // ------------------------------------------------------------------ 3.8.8: found where the world generator put it
  // GuardianSites.info: [1, kind (0 temple / 1 shrine), ox, oy, oz, ped x y z, cage x y z, area x z size, courtyard y, node, city]
  function genSite(level, k) {
    if (GS == null || level == null) return null
    let a = null
    try { a = GS.info(level, k) } catch (e) { return null }
    if (a == null) return null
    let v = []
    for (let i = 0; i < 17; i++) v.push(Number(a[i]))
    // 3.11: the index only tells the temple from the rest; the boss the generator built it for names the kind
    let kind = v[1] === 0 ? 'temple' : 'shrine'
    try { let g = String(GS.boss(level, k)); if (BOSS[g] != null) kind = BOSS[g].kind } catch (e) { }
    return { kind: kind, ox: v[2], oy: v[3], oz: v[4], px: v[5], py: v[6], pz: v[7], cx: v[8], cy: v[9], cz: v[10],
      ax: v[11], az: v[12], area: v[13], foot: v[14], node: v[15], city: v[16] === 1 }
  }
  // 'built' (found and recorded) | 'wait' (its chunks are not loaded) | 'legacy' (not there: land generated before 3.8.8)
  // | 'partial' (only part of it: some of its chunks were generated before 3.8.8 - completed by commands on the same spot)
  function findGenerated(level, n, k) {
    let g = guardianOf(k), site = genSite(level, k)
    if (g == null) return { state: 'legacy', why: 'no guardian' }
    if (site == null) return { state: 'legacy', why: GS == null ? 'this STODD Core has no world-generation sites' : 'the world generator has no site for it' }
    let sp = SPEC[BOSS[g].kind]
    if (site.kind !== BOSS[g].kind) return { state: 'legacy', why: 'the world generator made a ' + site.kind + ' for it, not a ' + BOSS[g].kind + ' (roadGuardians.bosses changed since?)' }
    if (!loadedAt(level, site.px, site.pz)) return { state: 'wait', why: 'its chunks are not loaded yet (come closer)' }
    if (RB.blockIdAt(level, site.px, site.py, site.pz) === sp.pedBlock) {
      // all of it, or only the chunks generated since 3.8.8? the stone in the cage and the four corners of the ground plate
      let e = sp.size - 1, probes = [[site.cx + 1, site.cy, site.cz + 1, ROAD], [site.ox, site.foot - 1, site.oz], [site.ox + e, site.foot - 1, site.oz],
        [site.ox, site.foot - 1, site.oz + e], [site.ox + e, site.foot - 1, site.oz + e]]
      let missing = 0
      for (let i = 0; i < probes.length; i++) {
        let q = probes[i]
        if (!loadedAt(level, q[0], q[2])) return { state: 'wait', why: 'its chunks are not loaded yet (come closer)' }
        let id = RB.blockIdAt(level, q[0], q[1], q[2])
        if (q[3] ? id !== q[3] : (id === 'minecraft:air' || WET.test(id))) missing++
      }
      if (missing > 0) {
        return { state: 'partial', why: 'only part of the ' + sp.label + ' at ' + site.ox + ' ' + site.oy + ' ' + site.oz + ' was generated (some of its chunks are older than 3.8.8)',
          spot: { x: site.ox + Math.floor(sp.size / 2), z: site.oz + Math.floor(sp.size / 2), ring: 0, t: 0, foot: site.foot } }
      }
      return remember(level, n, k, g, sp, site.ox, site.oy, site.oz, { x: site.ax + site.area / 2, z: site.az + site.area / 2 }, true)
    }
    return { state: 'legacy', why: 'no ' + sp.label + ' at ' + site.px + ' ' + site.py + ' ' + site.pz + ': that land was generated before 3.8.8' }
  }

  // ------------------------------------------------------------------ build as players come near
  // node id -> { since: game time a player first came near, logged: last log time, fails: placements that failed,
  //              spot: the spot whose chunks are being force-loaded, loadSince: when that started }
  let pend = {}
  let turn = 0, tick = 0
  function note(k, n, text, now) {
    let id = Number(n.id), q = pend[id]
    why[id] = text
    if (q != null && now - (q.logged || -99999) < 600) return
    if (q != null) q.logged = now
    console.info('[STODD] Road Poneglyph ' + roman(k) + ' (' + BOSS[guardianOf(k)].name + '): not built yet - ' + text)
  }
  function unforce(server, k, q) {
    if (q == null || q.spot == null) return
    try { forceLoad(server, box(SPEC[BOSS[guardianOf(k)].kind], q.spot), false) } catch (e) { }
    try { store(server).remove('force' + k) } catch (e) { }
    q.spot = null
  }
  // forced chunks outlive a restart: let go of any a stopped server left behind
  ServerEvents.loaded(event => {
    try {
      let s = store(event.server)
      s.getAllKeys().forEach(key => {
        if (String(key).indexOf('force') !== 0) return
        let t = s.getCompound(key)
        run(event.server, D + 'forceload remove ' + t.getInt('x0') + ' ' + t.getInt('z0') + ' ' + t.getInt('x1') + ' ' + t.getInt('z1'))
      })
      ;['force0', 'force1', 'force2', 'force3', 'force4', 'force5', 'force6', 'force7'].forEach(key => s.remove(key))
    } catch (e) { }
  })
  function step(server, level, k, n, now, opts) {
    let id = Number(n.id)
    let q = pend[id] || (pend[id] = { since: now, logged: -99999, fails: 0, next: 0, spot: null, loadSince: 0 })
    if (now < q.next && !opts.force) return { state: 'wait', why: why[id] || 'waiting' }
    // 3.8.8: the world generator built it with the island: find it. Only land generated before 3.8.8 gets it by commands.
    if (!q.legacy) {
      let f = findGenerated(level, n, k)
      if (f.state === 'built') { delete pend[id]; return f }
      if (f.state === 'wait') { note(k, n, f.why, now); return f }
      if (f.state === 'partial') {
        // finish it by commands on the very same spot: its chunks are kept loaded until it is placed
        q.legacy = true
        q.spot = f.spot
        q.loadSince = now
        let b = box(SPEC[BOSS[guardianOf(k)].kind], f.spot)
        forceLoad(server, b, true)
        try { let t = new CompoundTag(); t.putInt('x0', b.x0); t.putInt('z0', b.z0); t.putInt('x1', b.x1); t.putInt('z1', b.z1); store(server).put('force' + k, t) } catch (e) { }
        console.info('[STODD] Road Poneglyph ' + roman(k) + ': ' + f.why + ' - completing it by commands')
        note(k, n, f.why, now)
        return { state: 'wait', why: f.why }
      }
      q.legacy = true
      q.since = now
      console.info('[STODD] Road Poneglyph ' + roman(k) + ': ' + f.why + ' - building it by commands instead')
    }
    let res = null
    if (q.spot != null) {
      let sp = SPEC[BOSS[guardianOf(k)].kind], b = box(sp, q.spot)
      if (!RB.chunksLoaded(level, b.x0, b.z0, b.x1, b.z1)) {
        if (now - q.loadSince > 1200) { unforce(server, k, q); res = { state: 'bad', why: 'its chunks would not load' } }
        else res = { state: 'wait', why: 'loading the chunks under its spot' }
      } else {
        res = tryBuild(level, n, { spot: q.spot, force: true })
        if (res.state !== 'wait') unforce(server, k, q)
      }
    } else {
      res = tryBuild(level, n, { patient: now - q.since >= 1200, force: !!opts.force })
      if (res.state === 'load') {
        q.spot = res.spot
        q.loadSince = now
        let b = box(SPEC[BOSS[guardianOf(k)].kind], res.spot)
        forceLoad(server, b, true)
        try { let t = new CompoundTag(); t.putInt('x0', b.x0); t.putInt('z0', b.z0); t.putInt('x1', b.x1); t.putInt('z1', b.z1); store(server).put('force' + k, t) } catch (e) { }
        res = { state: 'wait', why: res.why }
      }
    }
    if (res.state === 'built') { delete pend[id]; return res }
    if (res.state === 'wait') { note(k, n, res.why, now); return res }
    // 'bad': it would not place
    q.fails++
    q.next = now + 1200
    q.logged = -99999
    note(k, n, res.why + ' (attempt ' + q.fails + ' of 3)', now)
    if (q.fails >= 3) {
      // it will not place: the road keeps a plain stone by the waystone, and the usual boss fight
      let t = new CompoundTag()
      t.putString('state', 'failed'); t.putInt('node', id); t.putInt('road', k); t.putString('why', res.why); t.putInt('v', 3120)
      store(server).put('n' + id, t)
      failed[id] = true
      delete pend[id]
      console.error('[STODD] Road Poneglyph ' + roman(k) + ': its guardian\'s structure could not be placed (' + res.why + '); it stands by the waystone instead. /stodd guardians build (operators) tries again.')
    }
    return res
  }
  ServerEvents.tick(event => {
    SERVER = event.server
    if (++tick % 40 !== 29 || RG.enabled === false) return
    let r = route()
    if (r == null) return
    let level = RB.overworld(event.server)
    if (level == null) return
    let ps = RB.playersIn(level).filter(p => { try { return !p.isSpectator() } catch (e) { return true } })
    if (ps.length === 0) return
    let p = ps[turn++ % ps.length]
    let px = Number(p.getX()), pz = Number(p.getZ())
    let range = Math.max(64, num(RG.buildRange, 140))
    try {
      for (let k = 0; k < Number(r.roads.length); k++) {
        let n = r.roads[k], id = Number(n.id)
        let old = staleRec(event.server, k)
        if (old != null) {
          if (RB.hd(px, pz, Number(n.x), Number(n.z)) > range + 100) continue
          if (retire(event.server, level, k, old) === 'wait') continue
          return     // built from the next turn on
        }
        if (RB.hd(px, pz, Number(n.x), Number(n.z)) <= range + 100 && sweepOld(event.server, level, k, n) === 'busy') continue
        if (guardianOf(k) == null || recOf(event.server, id) != null) continue
        // a spot whose chunks are being loaded is finished even if the player has moved off
        if (pend[id] == null || pend[id].spot == null) { if (RB.hd(px, pz, Number(n.x), Number(n.z)) > range + 100) continue }
        step(event.server, level, k, n, RB.gameTime(level), {})
        return     // one island per turn
      }
    } catch (e) { console.warn('[STODD] road guardians: ' + e) }
  })

  // ------------------------------------------------------------------ 3.12: older worlds get the new guardians
  // A world from before 3.11 built the Drowned Prince's shrine and the Pretender's temple on Roads I and II. 3.11 gave
  // those roads the Ruined Sorcerer and the Drunken Captain but kept the old records, and the lesser bosses' scripts only
  // wake for a road that lists them - so those roads stayed locked for good, and their new guardians never came. Now a
  // road whose record names a guardian it no longer has, and that nobody has beaten, is handed over: the old cage and
  // pedestal go, the record too, and the road is built again for its guardian (by commands where the land is older).
  // A road that was beaten stays as it is.
  function staleRec(server, k) {
    let t = recOfRoad(server, k), g = guardianOf(k)
    if (t == null || g == null || String(t.getString('state')) !== 'built' || !t.getBoolean('locked')) return null
    return String(t.getString('boss')) === g ? null : t
  }
  let OLD_PEDESTALS = ['stodd:vihitor_pedestal', 'stodd:drowned_altar', 'stodd:captains_keg', 'stodd:bride_coffin']
  // 'done' | 'wait' (its chunks are not loaded)
  function retire(server, level, k, t) {
    let b = cageBox(t), px = t.getInt('px'), py = t.getInt('py'), pz = t.getInt('pz')
    if (!RB.chunksLoaded(level, b.x0, b.z0, b.x1, b.z1) || !loadedAt(level, px, pz)) return 'wait'
    let was = String(t.getString('boss')), n = route().roads[k]
    // 3.12.1: first the old Drowned Shrine / Sacred Temple itself comes down (a few fills a tick); the road waits for it
    let oldKind = BOSS[was] ? BOSS[was].kind : null
    if (RG.razeOld !== false && OLDK[oldKind] && t.contains('ox')) {
      let key = 'r' + Number(n.id), st = razeState(key)
      if (st == null) { startRaze(server, level, key, oldKind, t.getInt('ox'), t.getInt('oy'), t.getInt('oz'), null, 'Road Poneglyph ' + roman(k)); return 'wait' }
      if (st !== 'done') return 'wait'
      delete razing[key]
    }
    // the stone moves with the new structure (tryBuild / remember take the old one out of its cage); the cage goes now
    run(server, D + 'fill ' + b.x0 + ' ' + b.y + ' ' + b.z0 + ' ' + b.x1 + ' ' + (b.y + 4) + ' ' + b.z1 + ' minecraft:air replace ' + BARS)
    run(server, D + 'fill ' + b.x0 + ' ' + (b.y + 4) + ' ' + b.z0 + ' ' + b.x1 + ' ' + (b.y + 4) + ' ' + b.z1 + ' minecraft:air replace ' + ROOF)
    // the old pedestal / altar: nothing it could wake guards this road now
    let id = RB.blockIdAt(level, px, py, pz)
    if (OLD_PEDESTALS.indexOf(id) >= 0) run(server, D + 'setblock ' + px + ' ' + py + ' ' + pz + ' minecraft:cracked_stone_bricks')
    store(server).remove('n' + Number(n.id))
    delete pend[Number(n.id)]
    delete failed[Number(n.id)]
    let g = guardianOf(k)
    console.info('[STODD] Road Poneglyph ' + roman(k) + ': ' + (BOSS[was] ? BOSS[was].name : was) + ' (from an older version) gives the road up to ' + BOSS[g].name + ' - building the ' + SPEC[BOSS[g].kind].label)
    try {
      RB.playersIn(level).forEach(p => {
        if (RB.hd(Number(p.getX()), Number(p.getZ()), Number(n.x), Number(n.z)) > 300) return
        p.tell(Text.darkRed('[Road Poneglyph ' + roman(k) + '] ').append(Text.white('The old guardian is gone. ')).append(named(BOSS[g])).append(Text.white(' has taken the road.')))
      })
    } catch (e) { }
    return 'done'
  }
  S.roadGuardianStale = staleRec

  // ------------------------------------------------------------------ 3.12.1: the old structure comes down too
  // 3.12 handed a road over but left the old guardian's Drowned Shrine or Sacred Temple standing beside the new lair, so
  // the Drowned Prince's shrine still stood on Road I. Now it is razed: everything above its ground goes, its underground
  // arena is filled, the top becomes the island's own ground and the edges are blended in - a few fills a tick, never
  // while a player stands in it. On a road 3.12 already handed over (its new lair built by commands), the old structure
  // is found by its seal floor once, the first time a player comes near. roadGuardians.razeOld = false keeps them.
  let OLDK = {
    shrine: { size: 47, height: 52, ground: 23, seal: 'stodd:shrine_seal', sealY: 27, mid: 23, across: 11, label: 'Drowned Shrine' },
    temple: { size: 95, height: 80, ground: 34, seal: 'stodd:temple_seal', sealY: 38, mid: 47, across: 13, label: 'Sacred Temple' }
  }
  let razing = {}          // job key -> { cmds, i, box, foot, done }
  function surfaceNear(level, x0, z0, x1, z1) {
    let seen = {}, best = null
    let mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1
    ;[[x0 - 4, z0 - 4], [x1 + 4, z0 - 4], [x0 - 4, z1 + 4], [x1 + 4, z1 + 4], [mx, z0 - 4], [mx, z1 + 4], [x0 - 4, mz], [x1 + 4, mz]].forEach(q => {
      if (!loadedAt(level, q[0], q[1])) return
      let g = topAt(level, q[0], q[1])
      if (g == null || g.wet) return
      if (!/(grass_block|dirt|podzol|mycelium|sand$|snow_block|moss_block|mud$|gravel|terracotta|clay$|netherrack|nylium|end_stone|soul_soil)/.test(g.id)) return
      seen[g.id] = (seen[g.id] || 0) + 1
      if (best == null || seen[g.id] > seen[best]) best = g.id
    })
    return best || 'minecraft:grass_block'
  }
  function underOf(top) {
    if (/red_sand$/.test(top)) return 'minecraft:red_sandstone'
    if (/sand$/.test(top)) return 'minecraft:sandstone'
    if (/(grass_block|podzol|mycelium|snow_block|moss_block|dirt)/.test(top)) return 'minecraft:dirt'
    if (/nylium/.test(top)) return 'minecraft:netherrack'
    return top
  }
  // the fills that raze one old structure (its template origin ox oy oz), leaving the box `keep` (the new lair) alone
  function razeCommands(level, kind, ox, oy, oz, keep) {
    let K = OLDK[kind]
    let x0 = ox, z0 = oz, x1 = ox + K.size - 1, z1 = oz + K.size - 1, gy = oy + K.ground
    let top = surfaceNear(level, x0, z0, x1, z1), under = underOf(top)
    let rects = [[x0, z0, x1, z1]]
    if (keep && keep.x0 <= x1 && keep.x1 >= x0 && keep.z0 <= z1 && keep.z1 >= z0) {
      rects = []
      if (keep.x0 > x0) rects.push([x0, z0, keep.x0 - 1, z1])
      if (keep.x1 < x1) rects.push([keep.x1 + 1, z0, x1, z1])
      let ax = Math.max(x0, keep.x0), bx = Math.min(x1, keep.x1)
      if (keep.z0 > z0) rects.push([ax, z0, bx, keep.z0 - 1])
      if (keep.z1 < z1) rects.push([ax, keep.z1 + 1, bx, z1])
    }
    let out = []
    rects.forEach(r => {
      let area = (r[2] - r[0] + 1) * (r[3] - r[1] + 1)
      let per = Math.max(1, Math.floor(32000 / area))
      let layer = (ya, yb, block) => {
        for (let y = ya; y <= yb; y += per) out.push(D + 'fill ' + r[0] + ' ' + y + ' ' + r[1] + ' ' + r[2] + ' ' + Math.min(yb, y + per - 1) + ' ' + r[3] + ' ' + block)
      }
      layer(gy + 1, oy + K.height + 2, 'minecraft:air')
      layer(oy, gy - 4, 'minecraft:stone')
      layer(gy - 3, gy - 1, under)
      layer(gy, gy, top)
    })
    return { cmds: out, box: { x0: x0, z0: z0, x1: x1, z1: z1 }, foot: gy, kind: kind, at: [ox, oy, oz] }
  }
  function startRaze(server, level, key, kind, ox, oy, oz, keep, why) {
    if (razing[key]) return razing[key]
    let j = razeCommands(level, kind, ox, oy, oz, keep)
    j.i = 0
    j.why = why
    forceLoad(server, j.box, true)
    razing[key] = j
    console.info('[STODD] ' + why + ': the old ' + OLDK[kind].label + ' at ' + ox + ' ' + oy + ' ' + oz + ' comes down (' + j.cmds.length + ' fills)')
    return j
  }
  function razeState(key) { let j = razing[key]; return j == null ? null : (j.done ? 'done' : 'busy') }
  function razeStep(server, level) {
    Object.keys(razing).forEach(key => {
      let j = razing[key]
      if (j.done) return
      if (!RB.chunksLoaded(level, j.box.x0, j.box.z0, j.box.x1, j.box.z1)) return       // the forceload is on its way
      if (RB.playerNear && RB.playerNear(level, j.box.x0, j.box.z0, j.box.x1, j.box.z1, 2, null)) {
        if (!j.warned) {
          j.warned = true
          RB.playersIn(level).forEach(p => {
            let px = Number(p.getX()), pz = Number(p.getZ())
            if (px >= j.box.x0 - 3 && px <= j.box.x1 + 3 && pz >= j.box.z0 - 3 && pz <= j.box.z1 + 3) p.tell(Text.gray('The old ' + OLDK[j.kind].label + ' is crumbling. Step out of it.'))
          })
        }
        return
      }
      for (let n = 0; n < 2 && j.i < j.cmds.length; n++) run(server, j.cmds[j.i++])
      if (j.i < j.cmds.length) return
      j.done = true
      try { if (RB.tidy) RB.tidy(level, j.box.x0 - 2, j.box.z0 - 2, j.box.x1 + 2, j.box.z1 + 2, j.foot, 10) } catch (e) { }
      forceLoad(server, j.box, false)
      console.info('[STODD] ' + j.why + ': the old ' + OLDK[j.kind].label + ' is gone')
    })
  }
  // the old structure of a road 3.12 handed over: its seal floor (a disc of seal blocks under the dais) is looked for
  // round the island, once; the template's origin follows from the disc's middle
  let sweeps = {}          // node id -> { cols, later, i, found, kinds }
  function sweepWanted(server, k, n) {
    if (RG.razeOld === false) return null
    let t = recOf(server, Number(n.id)), g = guardianOf(k)
    if (t == null || g == null || String(t.getString('state')) !== 'built' || String(t.getString('boss')) !== g) return null
    if (t.getBoolean('gen') || t.getInt('razed') >= 1) return null
    let kinds = Object.keys(OLDK).filter(q => q !== BOSS[g].kind)
    return kinds.length > 0 ? { t: t, kinds: kinds } : null
  }
  function sealAt(level, x, z, kinds) {
    let h = null
    if (HM != null) { try { h = Number(level.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, x, z)) } catch (e) { } }
    if (h == null || !(h > -60 && h < 320)) h = 175
    let hi = Math.min(h, 160), lo = Math.max(40, hi - 100)   // ground-level lairs only (never a sky island's temple)
    for (let y = hi; y >= lo; y--) {
      let id = RB.blockIdAt(level, x, y, z)
      for (let q = 0; q < kinds.length; q++) if (id === OLDK[kinds[q]].seal) return { kind: kinds[q], y: y }
    }
    return null
  }
  // from one seal block: the disc's middle, then the template's origin (null if it is not the old structure)
  function oldFrom(level, x, y, z, kind) {
    let K = OLDK[kind]
    let run1 = (sx, sz, dx, dz) => { let i = 0; while (i < 30 && RB.blockIdAt(level, sx + dx * (i + 1), y, sz + dz * (i + 1)) === K.seal) i++; return i }
    let xa = x - run1(x, z, -1, 0), xb = x + run1(x, z, 1, 0), mx = Math.round((xa + xb) / 2)
    let za = z - run1(mx, z, 0, -1), zb = z + run1(mx, z, 0, 1), mz = Math.round((za + zb) / 2)
    let ox = mx - K.mid, oy = y - K.sealY, oz = mz - K.mid
    let sp = SPEC[kind]
    let ped = RB.blockIdAt(level, ox + sp.ped[0], oy + sp.ped[1], oz + sp.ped[2])
    let wide = zb - za + 1 >= K.across - 2 && xb - xa + 1 >= 3
    if (ped !== sp.pedBlock && ped !== 'minecraft:cracked_stone_bricks' && !wide) return null
    return { kind: kind, ox: ox, oy: oy, oz: oz }
  }
  // 'busy' while it looks or razes, else 'idle'
  function sweepOld(server, level, k, n) {
    let id = Number(n.id)
    let w = sweepWanted(server, k, n)
    if (w == null) { delete sweeps[id]; return 'idle' }
    let sw = sweeps[id]
    if (sw == null) {
      let c = RB.centreOf(level, n), cols = []
      for (let dx = -150; dx <= 150; dx += 6) for (let dz = -150; dz <= 150; dz += 6) if (dx * dx + dz * dz <= 150 * 150) cols.push([c.x + dx, c.z + dz])
      // the nearest columns first: the old structure stood close to the waystone
      cols.sort((a, b) => ((a[0] - c.x) * (a[0] - c.x) + (a[1] - c.z) * (a[1] - c.z)) - ((b[0] - c.x) * (b[0] - c.x) + (b[1] - c.z) * (b[1] - c.z)))
      sw = sweeps[id] = { cols: cols, later: [], i: 0, found: null, kinds: w.kinds, k: k }
    }
    return 'busy'
  }
  function sweepStep(server, level) {
    Object.keys(sweeps).forEach(idk => {
      let sw = sweeps[idk], id = Number(idk)
      let t = recOf(server, id)
      if (t == null) { delete sweeps[idk]; return }
      if (sw.found != null) {
        let st = razeState('s' + id)
        if (st === 'done') { delete razing['s' + id]; t.putInt('razed', 1); delete sweeps[idk] }
        return
      }
      for (let m = 0; m < 16 && sw.i < sw.cols.length; m++) {
        let q = sw.cols[sw.i++]
        if (!loadedAt(level, q[0], q[1])) { sw.later.push(q); continue }
        let hit = sealAt(level, q[0], q[1], sw.kinds)
        if (hit == null) continue
        let o = oldFrom(level, q[0], hit.y, q[1], hit.kind)
        if (o == null) continue
        sw.found = o
        let ns = SPEC[String(t.getString('kind'))] || SPEC[BOSS[String(t.getString('boss'))].kind]
        let size = ns ? ns.size : 47
        let keep = { x0: t.getInt('ox') - 2, z0: t.getInt('oz') - 2, x1: t.getInt('ox') + size + 1, z1: t.getInt('oz') + size + 1 }
        startRaze(server, level, 's' + id, o.kind, o.ox, o.oy, o.oz, keep, 'Road Poneglyph ' + roman(sw.k) + ' (handed over by 3.12)')
        return
      }
      if (sw.i < sw.cols.length) return
      if (sw.later.length > 0) {
        // the columns that were not loaded: again, from the start of the list, when they are
        sw.waited = (sw.waited || 0) + 1
        if (sw.waited < 600) { sw.cols = sw.later; sw.later = []; sw.i = 0; return }
      }
      t.putInt('razed', 1)            // nothing (more) to find
      delete sweeps[idk]
    })
  }
  ServerEvents.tick(event => {
    if (Object.keys(razing).length === 0 && Object.keys(sweeps).length === 0) return
    let level = RB.overworld(event.server)
    if (level == null) return
    try { razeStep(event.server, level) } catch (e) { console.warn('[STODD] road guardians, razing an old structure: ' + e) }
    try { sweepStep(event.server, level) } catch (e) { console.warn('[STODD] road guardians, looking for an old structure: ' + e) }
  })

  // ------------------------------------------------------------------ the bars
  function cageBox(t) { return { x0: t.getInt('cx0'), y: t.getInt('cy'), z0: t.getInt('cz0'), x1: t.getInt('cx1'), z1: t.getInt('cz1') } }
  function inCage(t, x, y, z) {
    let b = cageBox(t)
    return x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && y >= b.y && y <= b.y + 4
  }
  function setLocked(server, t, on, who) {
    let b = cageBox(t)
    t.putBoolean('locked', on)
    if (on) {
      t.putLong('cdSeen', cooldownAt(server, t))
      run(server, D + 'fill ' + b.x0 + ' ' + b.y + ' ' + b.z0 + ' ' + b.x1 + ' ' + (b.y + 3) + ' ' + b.z1 + ' ' + BARS + ' replace minecraft:air')
      run(server, D + 'fill ' + (b.x0 + 1) + ' ' + (b.y + 3) + ' ' + (b.z0 + 1) + ' ' + (b.x1 - 1) + ' ' + (b.y + 3) + ' ' + (b.z1 - 1) + ' minecraft:air replace ' + BARS)
      return
    }
    t.putString('beatenBy', String(who || ''))
    run(server, D + 'fill ' + b.x0 + ' ' + b.y + ' ' + b.z0 + ' ' + b.x1 + ' ' + (b.y + 3) + ' ' + b.z1 + ' minecraft:air replace ' + BARS)
    let mx = (b.x0 + b.x1) / 2 + 0.5, mz = (b.z0 + b.z1) / 2 + 0.5
    run(server, D + 'playsound minecraft:block.iron_door.open master @a ' + mx + ' ' + (b.y + 1) + ' ' + mz + ' 3 0.6')
    run(server, D + 'playsound minecraft:block.chain.break master @a ' + mx + ' ' + (b.y + 1) + ' ' + mz + ' 3 0.8')
    run(server, D + 'particle minecraft:crit ' + mx + ' ' + (b.y + 1.5) + ' ' + mz + ' 1.4 1 1.4 0.3 60 normal')
  }
  // free Road k: the bars come down, the server hears of it
  function freeRoad(server, k, t, why) {
    if (!t.getBoolean('locked')) return false
    let names = []
    try {
      let level = RB.overworld(server)
      RB.playersIn(level).forEach(p => { if (RB.hd(Number(p.getX()), Number(p.getZ()), t.getDouble('ax'), t.getDouble('az')) < 80) names.push(String(p.username)) })
    } catch (e) { }
    setLocked(server, t, false, names.join(', '))
    let b = BOSS[String(t.getString('boss'))]
    console.info('[STODD] Road Poneglyph ' + roman(k) + ' is free (' + why + ')')
    try {
      server.tell(Text.darkRed('[Road Poneglyph ' + roman(k) + '] ').append(named(b))
        .append(Text.white(' has fallen: the bars round Road Poneglyph ' + roman(k) + ' are gone. Read it.')))
    } catch (e) { }
    return true
  }
  // the road islands whose guardian is this boss key, still locked
  function lockedFor(server, key) {
    let r = route(), out = []
    if (r == null) return out
    for (let k = 0; k < Number(r.roads.length); k++) {
      let t = recOfRoad(server, k)
      if (t == null || String(t.getString('state')) !== 'built' || !t.getBoolean('locked')) continue
      if (key != null && String(t.getString('boss')) !== key) continue
      out.push({ k: k, t: t })
    }
    return out
  }
  // 3.11: every built structure of one boss (59_captain.js / 59_sorcerer.js find their kegs and coffins here):
  // [{ k, px, py, pz, ax, ay, az, ox, oy, oz, locked }]
  S.roadGuardianSites = function (server, key) {
    let r = route(), out = []
    if (r == null || server == null) return out
    for (let k = 0; k < Number(r.roads.length); k++) {
      let t = recOfRoad(server, k)
      if (t == null || String(t.getString('state')) !== 'built' || String(t.getString('boss')) !== key) continue
      out.push({ k: k, px: t.getInt('px'), py: t.getInt('py'), pz: t.getInt('pz'), ax: t.getDouble('ax'), ay: t.getInt('ay'), az: t.getDouble('az'),
        ox: t.getInt('ox'), oy: t.getInt('oy'), oz: t.getInt('oz'), locked: t.getBoolean('locked') })
    }
    return out
  }
  // 56 / 57 call this when a boss falls: if it was a road's guardian, in (or near) that road's arena, the bars fall
  S.roadGuardianBeaten = function (server, key, f) {
    let freed = false
    lockedFor(server, key).forEach(q => {
      if (f != null && f.c != null && RB.hd(Number(f.c.x), Number(f.c.z), q.t.getDouble('ax'), q.t.getDouble('az')) > 64) return
      if (freeRoad(server, q.k, q.t, 'its guardian fell')) freed = true
    })
    return freed
  }
  // proof of a win that does not depend on the call above: the boss scripts put a cooldown on a pedestal / altar only
  // when its boss is beaten (56 / 57 setCooldown in victory). A cooldown that changed since the cage was locked = a win.
  function cooldownAt(server, t) {
    try {
      let pd = server.persistentData, tag = 'stodd_' + String(t.getString('boss'))
      if (!pd.contains(tag)) return 0
      let c = pd.getCompound(tag)
      if (!c.contains('cooldowns')) return 0
      return Number(c.getCompound('cooldowns').getLong('minecraft:overworld|' + t.getInt('px') + '|' + t.getInt('py') + '|' + t.getInt('pz')))
    } catch (e) { return 0 }
  }
  function wonSinceLock(server, t) {
    let cd = cooldownAt(server, t)
    return cd > 0 && cd !== Number(t.getLong('cdSeen'))
  }
  // and when a guardian's body dies near its own arena (another safety net: whatever the boss script does after)
  let GTAGS = ['stodd_vihitor', 'stodd_vihitor_lesser', 'stodd_ryomengyo', 'stodd_ryomengyo_lesser', 'stodd_drunken_captain', 'stodd_ruined_sorcerer']
  EntityEvents.death(event => {
    let e = event.entity
    if (e == null) return
    let key = null
    try {
      if (e.isPlayer()) return
      let pd = e.getPersistentData()
      GTAGS.forEach(tg => { if (key == null && pd.contains(tg)) key = tg.substring(6) })
    } catch (x) { return }
    if (key == null) return
    let server = null, x0 = 0, z0 = 0
    try { server = e.getServer(); x0 = Number(e.getX()); z0 = Number(e.getZ()) } catch (x) { return }
    if (server == null) return
    server.scheduleInTicks(3, () => {
      try {
        if (e.isAlive() && Number(e.getHealth()) > 0) return     // a Second Heart caught him
        lockedFor(server, key).forEach(q => {
          if (RB.hd(x0, z0, q.t.getDouble('ax'), q.t.getDouble('az')) <= 64) freeRoad(server, q.k, q.t, 'its guardian died in its arena')
        })
      } catch (x) { console.warn('[STODD] road guardian death: ' + x) }
    })
  })
  // the bars grow back while the guardian lives; nobody breaks them meanwhile (operators in creative excepted)
  let barTick = 0
  ServerEvents.tick(event => {
    if (RG.keepBars === false || ++barTick % 100 !== 51) return
    let r = route()
    if (r == null) return
    let level = RB.overworld(event.server)
    if (level == null) return
    try {
      for (let k = 0; k < Number(r.roads.length); k++) {
        let t = recOfRoad(event.server, k)
        if (t == null || String(t.getString('state')) !== 'built' || !t.getBoolean('locked')) continue
        // 3.8.7: the boss was beaten here (its pedestal / altar went on cooldown) but the bars never fell - drop them now
        if (wonSinceLock(event.server, t)) { freeRoad(event.server, k, t, 'its pedestal shows a win'); continue }
        let ax = t.getDouble('ax'), az = t.getDouble('az')
        if (!RB.playersIn(level).some(p => RB.hd(Number(p.getX()), Number(p.getZ()), ax, az) < 64)) continue
        let b = cageBox(t)
        if (!RB.chunksLoaded(level, b.x0, b.z0, b.x1, b.z1)) continue
        ;[[b.x0, b.z0, b.x1, b.z0], [b.x0, b.z1, b.x1, b.z1], [b.x0, b.z0, b.x0, b.z1], [b.x1, b.z0, b.x1, b.z1]].forEach(w => {
          run(event.server, D + 'fill ' + w[0] + ' ' + b.y + ' ' + w[1] + ' ' + w[2] + ' ' + (b.y + 3) + ' ' + w[3] + ' ' + BARS + ' replace minecraft:air')
        })
        run(event.server, D + 'fill ' + b.x0 + ' ' + (b.y + 4) + ' ' + b.z0 + ' ' + b.x1 + ' ' + (b.y + 4) + ' ' + b.z1 + ' ' + ROOF + ' replace minecraft:air')
      }
    } catch (e) { S.log('road guardian bars ' + e) }
  })
  BlockEvents.broken(event => {
    let p = event.player
    let id = String(event.block.id)
    if (p == null || (id !== BARS && id !== ROOF)) return
    let r = route()
    if (r == null) return
    let server = p.server
    let x = Number(event.block.x), y = Number(event.block.y), z = Number(event.block.z)
    let hold = null
    try {
      for (let k = 0; k < Number(r.roads.length); k++) {
        let t = recOfRoad(server, k)
        if (t == null || String(t.getString('state')) !== 'built' || !t.getBoolean('locked')) continue
        if (inCage(t, x, y, z)) { hold = { k: k, t: t } ; break }
      }
      if (hold != null) {
        let creative = false
        try { creative = !!p.isCreative() && p.hasPermissions(2) } catch (e) { }
        if (creative) hold = null
        else { try { p.setStatusMessage(Text.darkRed('The bars do not give. ').append(Text.gray(BOSS[String(hold.t.getString('boss'))].name + ' still guards Road Poneglyph ' + roman(hold.k) + '.'))) } catch (e) { } }
      }
    } catch (e) { hold = null }
    if (hold != null) event.cancel()     // last: KubeJS 6's cancel() leaves the handler
  })

  // ------------------------------------------------------------------ where they are (the charm / finger guides, /stodd bosses)
  // [x, z] of the nearest guardian structure of one of these bosses (its pedestal once built, the island before)
  S.roadGuardianTarget = function (x, z, keys) {
    let r = route()
    if (r == null) return null
    let server = SERVER
    let best = null, bd = 1e18
    for (let k = 0; k < Number(r.roads.length); k++) {
      let g = guardianOf(k)
      if (g == null || keys.indexOf(g) < 0) continue
      let n = r.roads[k], t = server != null ? recOf(server, Number(n.id)) : null
      let at = t != null && String(t.getString('state')) === 'built' ? [t.getInt('px'), t.getInt('pz')] : [Math.round(Number(n.x)), Math.round(Number(n.z))]
      if (t == null && server != null) { let q = genSite(RB.overworld(server), k); if (q != null) at = [q.px, q.pz] }
      let d = (x == null || isNaN(x)) ? k : RB.hd(x, z, at[0], at[1])
      if (d < bd) { bd = d; best = at }
    }
    return best
  }
  function lines(p) {
    let r = route(), out = []
    if (r == null) return out
    let px = Number(p.getX()), pz = Number(p.getZ())
    for (let k = 0; k < Number(r.roads.length); k++) {
      let g = guardianOf(k)
      if (g == null) continue
      let n = r.roads[k], b = BOSS[g], t = recOf(p.server, Number(n.id)), info = S.routeInfo(p.level, n)
      let stale = t != null && staleRec(p.server, k) === t
      let st = stale ? Text.yellow('  still held by ' + (BOSS[String(t.getString('boss'))] ? BOSS[String(t.getString('boss'))].name : t.getString('boss')) + ' from an older version: handed over when you come near')
        : t == null ? Text.gray('  not found yet' + (why[Number(n.id)] ? ': ' + why[Number(n.id)] : ''))
        : String(t.getString('state')) === 'failed' ? Text.yellow('  no structure (' + t.getString('why') + '): a plain stone by the waystone')
        : (t.getBoolean('locked') ? Text.red('  locked') : Text.green('  beaten' + (String(t.getString('beatenBy')) ? ' by ' + t.getString('beatenBy') : '')))
      out.push(Text.darkRed('Road Poneglyph ' + roman(k) + ': ').append(named(b))
        .append(Text.gray('  ' + SPEC[b.kind].label + ' on ' + info.name + ', ' + Math.round(RB.hd(px, pz, info.x, info.z)) + ' blocks ' + RB.compass(px, pz, info.x, info.z) + ' (bring ' + b.key + ')'))
        .append(st))
    }
    return out
  }
  S.roadGuardianList = lines

  // ------------------------------------------------------------------ commands
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    function nearestRoad(p) {
      let r = route()
      if (r == null) return null
      let px = Number(p.getX()), pz = Number(p.getZ()), best = null, bd = 1e18
      for (let k = 0; k < Number(r.roads.length); k++) {
        let n = r.roads[k], d = RB.hd(px, pz, Number(n.x), Number(n.z))
        if (d < bd) { bd = d; best = n }
      }
      return best
    }
    event.register(Commands.literal('stodd').then(Commands.literal('guardians')
      .executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        if (route() == null) { ctx.source.sendSystemMessage(Text.red('This world has no route.')); return 0 }
        ctx.source.sendSystemMessage(Text.darkRed('==== The Road Poneglyph guardians ===='))
        let l = lines(p)
        if (l.length === 0) ctx.source.sendSystemMessage(Text.gray('None: roadGuardians is off (every road has a plain stone).'))
        l.forEach(t => ctx.source.sendSystemMessage(t))
        return 1
      })
      .then(Commands.literal('build').requires(src => src.hasPermission(2)).executes(ctx => {
        let p = ctx.source.getPlayerOrException(), n = nearestRoad(p)
        if (n == null) { ctx.source.sendSystemMessage(Text.red('This world has no route.')); return 0 }
        let t = recOf(p.server, Number(n.id))
        if (t != null && staleRec(p.server, Number(n.road)) === t) {
          if (retire(p.server, p.level, Number(n.road), t) === 'wait') { ctx.source.sendSystemMessage(Text.yellow('Its old cage is in chunks that are not loaded: stand on the island.')); return 0 }
          t = null
        }
        if (t != null && String(t.getString('state')) === 'built') { ctx.source.sendSystemMessage(Text.green('Already built: pedestal at ' + t.getInt('px') + ' ' + t.getInt('py') + ' ' + t.getInt('pz'))); return 1 }
        if (t != null) { store(p.server).remove('n' + Number(n.id)); delete failed[Number(n.id)] }
        delete pend[Number(n.id)]
        let res = step(p.server, p.level, Number(n.road), n, RB.gameTime(p.level), { force: true })
        if (res.state === 'wait' && pend[Number(n.id)] && pend[Number(n.id)].spot) { ctx.source.sendSystemMessage(Text.yellow('Loading the chunks under its spot; it is built in a moment.')); return 1 }
        if (res.state === 'built') { ctx.source.sendSystemMessage(Text.green((res.gen ? 'Found the ' : 'Built the ') + res.label + ' on ' + res.name + ': ' + 'pedestal at ' + res.x + ' ' + res.y + ' ' + res.z)); return 1 }
        ctx.source.sendSystemMessage(Text.yellow('Not built: ' + res.why + '. Stand on the island (its chunks must be loaded).'))
        return 0
      }))
      .then(Commands.literal('unlock').requires(src => src.hasPermission(2)).executes(ctx => {
        let p = ctx.source.getPlayerOrException(), n = nearestRoad(p), t = n == null ? null : recOf(p.server, Number(n.id))
        if (t == null || String(t.getString('state')) !== 'built') { ctx.source.sendSystemMessage(Text.yellow('The nearest road has no cage.')); return 0 }
        setLocked(p.server, t, false, 'an operator')
        ctx.source.sendSystemMessage(Text.green('Road Poneglyph ' + roman(Number(n.road)) + ' is free.'))
        return 1
      }))
      .then(Commands.literal('lock').requires(src => src.hasPermission(2)).executes(ctx => {
        let p = ctx.source.getPlayerOrException(), n = nearestRoad(p), t = n == null ? null : recOf(p.server, Number(n.id))
        if (t == null || String(t.getString('state')) !== 'built') { ctx.source.sendSystemMessage(Text.yellow('The nearest road has no cage.')); return 0 }
        setLocked(p.server, t, true)
        ctx.source.sendSystemMessage(Text.green('Road Poneglyph ' + roman(Number(n.road)) + ' is locked again.'))
        return 1
      }))))
  })

  S.roadGuardTest = { razing: razing, sweeps: sweeps, razeCommands: razeCommands, sweepOld: sweepOld, OLDK: OLDK, findGenerated: findGenerated, genSite: genSite, tryBuild: tryBuild, siteCheck: siteCheck, spotsFor: spotsFor, why: why, pend: pend, topAt: topAt, setLocked: setLocked, recOf: recOf, SPEC: SPEC, BOSS: BOSS, failed: failed,
    staleRec: staleRec, retire: retire, step: step, store: store }
})()
