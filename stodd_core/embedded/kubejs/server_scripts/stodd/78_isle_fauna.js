// priority: 345
// ISLE FAUNA (STODD Core 4.0.3): an island type with a "fauna" (config/stodd/content/islands; the six Alex's Caves isles
// have one) gets its creatures topped up round every player on one of its islands.
//
// The isles' biomes spawn their creatures on their own, but the caves' creatures were made for caves: most spawn only
// at chunk generation or in the dark, so an island in the sun stayed empty (and 4.0's spawn gate turned Alex's Caves'
// creatures away from five of the six isles: 40_islands.js, fixed in 4.0.3). Every dimensions.isleFaunaEvery ticks each
// player on such an island is looked at: if fewer of the type's creatures than its cap are within
// dimensions.isleFaunaRadius blocks, one group of them (picked by weight) is brought in a little way off, on the
// island's own ground ("in": "land") or in its water ("in": "water"), never on another island.
//
//   "fauna": { "cap": 8, "mobs": [ { "id": "alexscaves:grottoceratops", "weight": 5, "group": [1, 3] },
//                                  { "id": "alexscaves:trilocaris", "weight": 3, "group": [2, 4], "in": "water" },
//                                  { "id": "alexscaves:watcher", "weight": 1, "max": 1, "night": true } ] }
//
// "max" = most of that creature in the area (default: the cap); "night" = only at night or in the dark. A creature
// whose mod is not installed is left out. Hostile ones are never brought in on Peaceful.
(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 78_isle_fauna.js disabled'); return }
  let C = S.cfg
  let D = C.dimensions || {}
  if (D.isleFauna === false) { console.info('[STODD] isle fauna: off (dimensions.isleFauna = false)'); return }
  let EVERY = Math.max(20, Math.floor(D.isleFaunaEvery || 200))
  let RADIUS = Math.max(16, Math.min(96, Math.floor(D.isleFaunaRadius || 48)))
  let NEAR = Math.min(24, RADIUS - 8)

  let BuiltInRegistries = null, ResourceLocation = null, LivingEntityJ = null, AABBJ = null, HM = null, BlockPosJ = null, MobCategory = null
  try { BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries') } catch (e) { }
  try { ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation') } catch (e) { }
  try { LivingEntityJ = Java.loadClass('net.minecraft.world.entity.LivingEntity') } catch (e) { }
  try { AABBJ = Java.loadClass('net.minecraft.world.phys.AABB') } catch (e) { }
  try { HM = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types') } catch (e) { }
  try { BlockPosJ = Java.loadClass('net.minecraft.core.BlockPos') } catch (e) { }
  if (LivingEntityJ == null || AABBJ == null || HM == null || BlockPosJ == null) {
    console.warn('[STODD] isle fauna: a Minecraft class is missing - off'); return
  }

  function rl(id) { let i = id.indexOf(':'); return new ResourceLocation(id.substring(0, i), id.substring(i + 1)) }
  function exists(id) {
    try { return !!BuiltInRegistries.ENTITY_TYPE.containsKey(rl(id)) } catch (e) { return false }
  }
  function hostile(id) {
    try { return String(BuiltInRegistries.ENTITY_TYPE.get(rl(id)).getCategory()).toUpperCase() === 'MONSTER' } catch (e) { return false }
  }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d }

  // a type's fauna, with the creatures that are not in this pack left out (null = none)
  let lists = {}
  S.isleFaunaOf = function (typeId) {
    if (Object.prototype.hasOwnProperty.call(lists, typeId)) return lists[typeId]
    let t = S.islandType ? S.islandType(typeId) : null
    let f = t && t.fauna
    let out = null
    if (f && f.mobs && typeof f.mobs.forEach === 'function') {
      let cap = Math.max(1, Math.min(40, Math.floor(num(f.cap, 8))))
      let mobs = []
      f.mobs.forEach(m => {
        if (m == null || typeof m.id !== 'string' || !exists(m.id)) return
        let g = m.group && m.group.length === 2 ? [Math.max(1, Math.floor(num(m.group[0], 1))), Math.max(1, Math.floor(num(m.group[1], 1)))] : [1, 1]
        if (g[1] < g[0]) g[1] = g[0]
        mobs.push({ id: m.id, weight: Math.max(0, num(m.weight, 1)), group: g, max: Math.max(1, Math.floor(num(m.max, cap))),
          water: m['in'] === 'water', night: m.night === true, hostile: hostile(m.id) })
      })
      mobs = mobs.filter(m => m.weight > 0)
      if (mobs.length > 0) out = { cap: cap, mobs: mobs, ids: mobs.map(m => m.id) }
      let missing = f.mobs.length - mobs.length
      console.info('[STODD] isle fauna: ' + typeId + ' - ' + mobs.length + ' creature' + (mobs.length === 1 ? '' : 's') +
        (missing > 0 ? ' (' + missing + ' not in this pack or weight 0)' : '') + ', cap ' + cap)
    }
    lists[typeId] = out
    return out
  }

  function blockAt(level, x, y, z) { return level.getBlockState(new BlockPosJ(x, y, z)) }
  function isAir(st) { try { return st.isAir() } catch (e) { return false } }
  function fluidOf(st) { try { let f = st.getFluidState(); return f.isEmpty() ? null : String(f.getType()) } catch (e) { return null } }
  function solid(st) { try { return !st.isAir() && st.getFluidState().isEmpty() && st.blocksMotion() } catch (e) { return false } }
  function height(level, type, x, z) { try { return Number(level.getHeight(type, x, z)) } catch (e) { return -999 } }

  // a place for a creature at (x, z), or null: on dry ground with two blocks of air, or in a liquid that is not lava
  function spotAt(level, x, z, water) {
    if (!water) {
      let y = height(level, HM.MOTION_BLOCKING_NO_LEAVES, x, z)
      if (y < -60 || y > 318) return null
      if (!solid(blockAt(level, x, y - 1, z)) || !isAir(blockAt(level, x, y, z)) || !isAir(blockAt(level, x, y + 1, z))) return null
      return [x, y, z]
    }
    let top = height(level, HM.WORLD_SURFACE, x, z), floor = height(level, HM.OCEAN_FLOOR, x, z)
    if (top - floor < 3) return null
    let y = floor + 1 + Math.floor(Math.random() * Math.min(20, top - floor - 2))
    let f = fluidOf(blockAt(level, x, y, z)), f2 = fluidOf(blockAt(level, x, y + 1, z))
    if (f == null || f2 == null || /lava/i.test(f) || /lava/i.test(f2)) return null
    return [x, y, z]
  }
  function dark(level, x, y, z) {
    try { if (level.isNight()) return true } catch (e) { }
    try { return Number(level.getMaxLocalRawBrightness(new BlockPosJ(x, y, z))) < 8 } catch (e) { return false }
  }
  function peaceful(level) { try { return String(level.getDifficulty()).toUpperCase().indexOf('PEACEFUL') >= 0 } catch (e) { return false } }

  function pick(list) {
    let total = 0
    list.forEach(m => { total += m.weight })
    let r = Math.random() * total
    for (let i = 0; i < list.length; i++) { r -= list[i].weight; if (r < 0) return list[i] }
    return list[list.length - 1]
  }

  // one try for one player: count, choose, place. Returns what was brought in (for the test), or null.
  S.isleFaunaTick = function (p) {
    let level = p.level
    if (level == null || String(level.dimension).indexOf('minecraft:overworld') < 0) return null
    let type = S.dimIsleAt(level, p.x, p.z)
    if (type == null) return null
    let F = S.isleFaunaOf(type)
    if (F == null) return null
    let px = p.x, py = p.y, pz = p.z
    let count = {}, total = 0
    let near = level.getEntitiesOfClass(LivingEntityJ, new AABBJ(px - RADIUS, py - 48, pz - RADIUS, px + RADIUS, py + 48, pz + RADIUS))
    for (let i = 0; i < near.size(); i++) {
      let id = S.typeId(near.get(i))
      if (F.ids.indexOf(id) < 0) continue
      count[id] = (count[id] || 0) + 1
      total++
    }
    if (total >= F.cap) return null
    let calm = peaceful(level)
    let open = F.mobs.filter(m => (count[m.id] || 0) < m.max && !(calm && m.hostile))
    if (open.length === 0) return null
    let m = pick(open)
    for (let tries = 0; tries < 10; tries++) {
      let a = Math.random() * 6.283185307179586, d = NEAR + Math.random() * (RADIUS - NEAR)
      let x = Math.floor(px + Math.cos(a) * d), z = Math.floor(pz + Math.sin(a) * d)
      if (S.dimIsleAt(level, x, z) !== type) continue
      let s = spotAt(level, x, z, m.water)
      if (s == null) continue
      if (m.night && !dark(level, s[0], s[1], s[2])) return null
      let n = m.group[0] + Math.floor(Math.random() * (m.group[1] - m.group[0] + 1))
      n = Math.min(n, F.cap - total, m.max - (count[m.id] || 0))
      let placed = []
      for (let k = 0; k < n; k++) {
        let q = k === 0 ? s : spotAt(level, s[0] + Math.floor(Math.random() * 5) - 2, s[2] + Math.floor(Math.random() * 5) - 2, m.water)
        if (q == null) q = s
        S.run(p.server, 'execute in minecraft:overworld run summon ' + m.id + ' ' + (q[0] + 0.5) + ' ' + q[1] + ' ' + (q[2] + 0.5) + ' {Tags:["stodd_fauna"]}')
        placed.push(q)
      }
      return { type: type, id: m.id, at: placed }
    }
    return null
  }

  // spread the players over the interval, so a crowd on one island is not all looked at in one tick
  function slot(p) {
    let s = S.uuidOf(p), h = 0
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
    return Math.abs(h) % EVERY
  }
  PlayerEvents.tick(event => {
    let p = event.player
    if (p.age % EVERY !== slot(p)) return
    try { if (p.isSpectator()) return } catch (e) { }
    try { S.isleFaunaTick(p) } catch (e) { S.log('isle fauna: ' + e) }
  })
})()
