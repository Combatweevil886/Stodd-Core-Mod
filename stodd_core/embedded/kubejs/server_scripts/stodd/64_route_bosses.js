// priority: 400
// BOSSES ALONG THE ROUTE (STODD Core 3.8)
//   About every seventh island of each chain is a BOSS ISLAND (Route node with boss > 0): tier 1 near Dawn Island up to
//   tier 5 near the end. The four Road Poneglyph islands are guarded (tier 2-6) and Raftel holds the finale (tier 6).
//   Each boss island has ONE encounter per world: when a player comes within triggerRange of the island's centre, a ring
//   of braziers is raised 20-30 blocks from the waystone, the island is announced and after a short wind-up the boss
//   appears there. Bosses take a STODD boss level from their tier (30_combat.js), so they pay titles and bounties like
//   every other boss (32_bounty.js). Win and a reward chest is left in the ring. A boss that is gone when the server
//   restarts (or despawned) comes back the next time a player sets foot there, until it has been beaten.
//   Vihitor the Strongest waits on his own sky island near the end of the route (56_vihitor.js), and Ryomen-Gyo on
//   one sunken island in fifteen (57_ryomengyo.js): /stodd bosses lists them too.
//   3.9.1 ROAMING BOSSES: the pack's bosses (stodd_content/bosses/route_bosses.json) are also sprinkled over the ORDINARY
//   islands - about one in eight (roamShare) - each on islands whose level (68_island_levels.js: 1 at the start, 20 at
//   Raftel) is in its spawn.levels, and at that island's level. Same ring, wind-up, one fight per world and reward chest
//   (of the tier that level belongs to, at most 5). Not on sky islands, sunken islands, Road Poneglyph islands or the
//   start; city islands only get bosses that prefer them (spawn.prefers). /stodd bosses roaming: who roams which levels.
//   /stodd bosses          the boss islands and roaming bosses ahead of you
//   /stodd bosses spawn    operators: start the encounter of the island you stand on now;   /stodd bosses reset: forget every encounter
// Settings: routeBosses in config/stodd/progression.toml (defaults below). 3.9: a boss in config/stodd/content/bosses with
// spawn.routeTiers joins the pools of those tiers, one with spawn.islandTypes is fought on islands of those types, and
// (3.9.1) one with spawn.levels roams the islands of those levels.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 64_route_bosses.js disabled'); return }
  let RB = S.routeBuild
  if (!RB || !S.routeNow) { console.error('[STODD] 62_poneglyphs.js failed to load - 64_route_bosses.js disabled'); return }
  let BC = Object.assign({
    enabled: true,
    triggerRange: 70,           // a player this close to a boss island's centre starts its encounter
    windUpTicks: 100,           // time between the announcement and the boss (5 s)
    minDistance: 20,            // the ring stands this far from the island's centre (its waystone)...
    maxDistance: 32,            // ...up to this far
    ringSearch: 64,             // 3.9.3: no room there? look out to this far from the waystone
    lightRings: true,           // 3.9.3: still no room (a city, a big centrepiece, cliffs): set the braziers on what is there
    levels: [0, 3, 7, 11, 15, 19, 20],   // boss level by tier (index = tier 1-6)
    leash: 96,                  // a boss further than this from its ring is brought back
    rewards: true,
    // 3.9.1: roaming bosses (every boss in config/stodd/content/bosses with spawn.levels)
    roaming: true,
    roamShare: 0.12,            // share of the ordinary route islands with a roaming boss
    roamFromLevel: 2,           // none on islands below this level (the start island is level 1)
    roamLevelBonus: 0,          // a roaming boss's level = its island's level + this (boss islands: islandLevels.bossBonus)
    roamPreferBoost: 4,         // a boss is this many times as likely on the island types in its spawn.prefers
    // 4.0.3: a boss island's boss is drawn from its tier's pool AND every roaming boss met at the island's level (the
    // pack's bosses from all its mods), never the same as one of the three boss islands before it on its chain.
    // false = 4.0.2's way (its tier's pool only, the first boss whose mod is there)
    islandVariety: true,
    // 4.0.5: who comes with Raftel's (the fake final island's) finale, whatever it draws: each one that is installed joins
    // the fight beside it. [] = the finale alone, as before 4.0.5
    raftelExtras: ['terramity:ultra_sniffer', 'terramity:ultra_sniffer'],
    // 4.0.7: Black Beard (59_blackbeard.js) joins Raftel's finale and commands everyone in it. false = the finale alone
    raftelCommander: true,
    // candidates per tier, tried in a per-island order; the first whose entity exists is used. A list = spawned together.
    pools: {
      1: [['block_factorys_bosses:pirate_captain'], ['mutantmonsters:mutant_zombie'], ['mutantmonsters:mutant_skeleton'], ['minecraft:ravager', 'minecraft:vindicator', 'minecraft:vindicator', 'minecraft:pillager']],
      2: [['meetyourfight:swampjaw'], ['block_factorys_bosses:yeti'], ['mutantmonsters:mutant_creeper'], ['mutantmonsters:mutant_enderman'], ['minecraft:ravager', 'minecraft:evoker', 'minecraft:vindicator', 'minecraft:vindicator']],
      3: [['meetyourfight:bellringer'], ['block_factorys_bosses:sandworm'], ['block_factorys_bosses:underworld_knight'], ['bosses_of_mass_destruction:lich'], ['mutantmonsters:mutant_enderman', 'mutantmonsters:mutant_skeleton']],
      4: [['meetyourfight:dame_fortuna'], ['meetyourfight:rosalyne'], ['bosses_of_mass_destruction:void_blossom'], ['block_factorys_bosses:kraken'], ['block_factorys_bosses:underworld_knight', 'block_factorys_bosses:pirate_captain']],
      5: [['block_factorys_bosses:infernal_dragon'], ['bosses_of_mass_destruction:obsidilith'], ['bosses_of_mass_destruction:gauntlet'], ['meetyourfight:rosalyne', 'meetyourfight:dame_fortuna'], ['minecraft:warden']],
      6: [['block_factorys_bosses:infernal_dragon', 'block_factorys_bosses:underworld_knight'], ['bosses_of_mass_destruction:obsidilith', 'bosses_of_mass_destruction:lich'], ['minecraft:warden', 'minecraft:ravager', 'minecraft:ravager']]
    },
    // reward items per tier (each is given if it exists): [item, count]
    loot: {
      1: [['minecraft:iron_ingot', 16], ['minecraft:gold_ingot', 8], ['minecraft:emerald', 6]],
      2: [['minecraft:diamond', 4], ['minecraft:gold_ingot', 16], ['minecraft:emerald', 12], ['minecraft:golden_apple', 2]],
      3: [['minecraft:diamond', 8], ['minecraft:emerald_block', 2], ['minecraft:golden_apple', 4], ['minecraft:experience_bottle', 16]],
      4: [['minecraft:diamond', 12], ['minecraft:netherite_scrap', 2], ['minecraft:enchanted_golden_apple', 1], ['minecraft:experience_bottle', 32]],
      5: [['minecraft:diamond_block', 2], ['minecraft:netherite_scrap', 4], ['minecraft:enchanted_golden_apple', 2], ['minecraft:totem_of_undying', 1]],
      6: [['minecraft:diamond_block', 4], ['minecraft:netherite_ingot', 2], ['minecraft:enchanted_golden_apple', 3], ['minecraft:totem_of_undying', 2], ['stodd:sacred_charm', 1]]
    }
  }, S.cfg.routeBosses || {})
  if (BC.enabled === false) { console.info('[STODD] route bosses are switched off (routeBosses.enabled = false)'); return }
  let CompoundTag = S.J.CompoundTag
  let ResourceLocation = S.J.ResourceLocation
  let BuiltInRegistries = null
  try { BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries') } catch (e) { }
  let TIER_WORD = ['', 'a strong presence', 'a dangerous presence', 'a great presence', 'a terrible presence', 'a monstrous presence', 'the last guardians of the route']

  function rl(id) { let i = id.indexOf(':'); return new ResourceLocation(id.substring(0, i), id.substring(i + 1)) }
  function entityExists(id) {
    // 3.9: '@id' = a custom boss from config/stodd/content/bosses (71_custom_bosses.js)
    if (String(id).charAt(0) === '@') return !!(S.customBossExists && S.customBossExists(id))
    try { return !!BuiltInRegistries.ENTITY_TYPE.containsKey(rl(id)) } catch (e) { return id.indexOf('minecraft:') === 0 }
  }
  function itemExists(id) { try { return !!BuiltInRegistries.ITEM.containsKey(rl(id)) } catch (e) { return id.indexOf('minecraft:') === 0 } }
  function store(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_rboss')) pd.put('stodd_rboss', new CompoundTag())
    return pd.getCompound('stodd_rboss')
  }
  // state of an island's encounter: '' (untouched), 'ring' (ring built, boss due), 'done'
  function rec(server, id) {
    let s = store(server), k = 'n' + id
    if (!s.contains(k)) s.put(k, new CompoundTag())
    return s.getCompound(k)
  }
  function tellAll(server, t) { try { server.tell(t) } catch (e) { } }
  // the group this island fights: its tier's pool, starting at an island-specific place
  // ------------------------------------------------------------------ 3.9: bosses from config/stodd/content/bosses
  // spawn.routeTiers: the boss joins the candidates of those tiers; spawn.islandTypes: it is fought on (a share of) the
  // islands of those types that are not boss islands already, with the same ring and wind-up
  let TYPE_ENC = []
  let ROAM = []     // 3.9.1: { id, lo, hi, weight, custom, group, prefers, only, name }
  let BAR = {}      // 3.9.1: entity id -> boss bar colour
  ;(function () {
    let defs = S.cfg.bossDefs || {}
    Object.keys(defs).forEach(id => {
      let d = defs[id], sp = d.spawn || {}
      if (d == null || d.enabled === false) return
      if (Array.isArray(sp.routeTiers)) {
        let group = d.kind === 'custom' ? ['@' + id] : [String(d.entity)]
        sp.routeTiers.forEach(t => {
          let k = Math.max(1, Math.min(6, Math.round(Number(t)) || 1))
          BC.pools[k] = (BC.pools[k] || BC.pools[String(k)] || []).concat([group])
        })
      }
      if (d.kind === 'custom' && Array.isArray(sp.islandTypes) && sp.islandTypes.length) TYPE_ENC.push(d)
      // 3.9.1: a mod boss's own boss bar (for mods that draw none), on every route fight it is in
      if (d.kind === 'mod' && d.entity && d.bossBar != null && d.bossBar !== false) BAR[String(d.entity)] = d.bossBar === true ? 'red' : String(d.bossBar)
      if (Array.isArray(sp.levels) && sp.levels.length === 2) {
        let lo = Math.round(Number(sp.levels[0])), hi = Math.round(Number(sp.levels[1]))
        if (!(lo <= hi)) return
        let w = typeof sp.weight === 'number' ? sp.weight : 1
        if (!(w > 0)) return
        let custom = d.kind === 'custom'
        if (!custom && !d.entity) return
        ROAM.push({ id: String(id), lo: lo, hi: hi, weight: w, custom: custom, group: custom ? ['@' + id] : [String(d.entity)],
          prefers: Array.isArray(sp.prefers) ? sp.prefers.map(String) : [], only: sp.onlyPreferred === true, name: d.name || null })
      }
    })
    ROAM.sort((a, b) => a.lo - b.lo || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  })()
  let nodeThemes = new Map()
  function nodeTheme(level, n) {
    let id = Number(n.id)
    if (nodeThemes.has(id)) return nodeThemes.get(id)
    let t = null, failed = false
    try {
      let x = Number(n.bx()), z = Number(n.bz())
      let sky = false
      try { sky = S.API != null && S.API.skyIsland(level, x, z) != null } catch (e) { }
      if (!sky) {
        let isl = S.islandAt(level, x, z)
        if (isl != null && !isl.ocean && isl.theme) t = String(isl.theme.id)
      }
    } catch (e) { failed = true; S.log('route boss island type ' + e) }
    if (!failed) nodeThemes.set(id, t)   // 3.9.3: a lookup that failed is tried again
    return t
  }
  function unit(a, b) {
    let h = S.hash3 ? S.hash3(a | 0, b | 0, 0x2545f491) : (((a * 73856093) ^ (b * 19349663)) >>> 0)
    return (h % 1000003) / 1000003
  }
  // the custom boss fought on this island because of its type (it is no boss island), or null
  function typeEncounter(level, n) {
    if (TYPE_ENC.length === 0 || Number(n.boss) > 0 || n.vihitor) return null
    try { if (n.special()) return null } catch (e) { }
    let th = nodeTheme(level, n)
    if (th == null) return null
    for (let i = 0; i < TYPE_ENC.length; i++) {
      let d = TYPE_ENC[i]
      if (d.spawn.islandTypes.indexOf(th) < 0 || !S.customBossExists(d.id)) continue
      if (unit(Number(n.id), i + 1) < (typeof d.spawn.chance === 'number' ? d.spawn.chance : 1)) return d
    }
    return null
  }
  // ------------------------------------------------------------------ 3.9.1: roaming bosses
  function nodeLevel(n) {
    try { let l = S.islandLevelOfNode ? S.islandLevelOfNode(n) : null; if (l != null) return Number(l) } catch (e) { }
    // island levels switched off: the same scale from how far along the route the island is
    try { let t = S.nodeProgress ? S.nodeProgress(n) : null; if (t != null) return Math.round(1 + 19 * Number(t)) } catch (e) { }
    return null
  }
  // the reward / announcement tier of a level: the tier whose boss level (BC.levels) first reaches it, at most 5
  function levelTier(lvl) {
    for (let t = 1; t <= 6; t++) if (Number(BC.levels[t]) >= lvl) return Math.min(5, t)
    return 5
  }
  let salt = null
  function worldSalt() {
    if (salt != null) return salt
    let r = null
    try { r = S.routeNow() } catch (e) { }
    if (r == null) return 0
    salt = Math.abs(Math.round(Number(r.seed) % 1000003)) | 0
    return salt
  }
  function isCityType(th) {
    try { if (global.stoddKindOf) return global.stoddKindOf({ id: th }) === 'city' } catch (e) { }
    return String(th).indexOf('city') === 0
  }
  let roamCache = new Map()
  // the roaming boss of an ordinary island ({ d, level, tier }), or null
  function roamOf(level, n) {
    if (BC.roaming === false || ROAM.length === 0 || level == null) return null
    let id = Number(n.id)
    if (roamCache.has(id)) return roamCache.get(id)
    let res = roamPick(level, n)
    if (res !== undefined) roamCache.set(id, res)   // undefined: not known yet (the sunken-island index answers in steps)
    return res || null
  }
  // a sunken island (its land under a dome) has no dry ground for the ring: null = not known yet
  function sunken(level, n) {
    // the Log Pose knows (62_poneglyphs.js routeInfo); the sunken-island index otherwise
    try { let i = S.routeInfo ? S.routeInfo(level, n) : null; if (i != null && typeof i.deep === 'boolean') return i.deep } catch (e) { }
    if (!S.API || !S.API.deepNear) return false
    try {
      let x = Math.floor(Number(n.x)), z = Math.floor(Number(n.z)), near = Math.max(64, Number(n.r) || 96)
      let list = S.API.deepNear(level, x, z, 192, 4)
      if (list == null) return null
      for (let k = 0; k < list.length; k++) {
        let dx = Number(list[k][0]) - x, dz = Number(list[k][1]) - z
        if (dx * dx + dz * dz < near * near) return true
      }
      return false
    } catch (e) { return false }
  }
  function roamPick(level, n) {
    if (Number(n.boss) > 0 || n.vihitor || Number(n.road) >= 0) return null
    try { if (n.special()) return null } catch (e) { }
    let id = Number(n.id), s = worldSalt()
    let lvl = nodeLevel(n)
    if (lvl == null || lvl < Number(BC.roamFromLevel)) return null
    if (typeEncounter(level, n) != null) return null
    let th = nodeTheme(level, n)
    if (th == null) return null      // a sky island (or none at all)
    // 4.0: an island type may have its own share (the mixed isles: 0.7); else bosses.roamShare
    let tdef = null
    try { tdef = S.themeById ? S.themeById(th) : null } catch (e) { }
    if (tdef == null) { let all = S.cfg.islandThemes || []; for (let i = 0; i < all.length; i++) if (all[i] && all[i].id === th) tdef = all[i] }
    let share = tdef != null && typeof tdef.bossShare === 'number' ? tdef.bossShare : Number(BC.roamShare)
    if (unit(id ^ s, 0x5241) >= share) return null
    let city = isCityType(th), boost = Math.max(0, Number(BC.roamPreferBoost))
    let cands = [], total = 0
    ROAM.forEach(d => {
      if (lvl < d.lo || lvl > d.hi) return
      let pref = d.prefers.indexOf(th) >= 0
      if ((city || d.only) && !pref) return
      if (!d.group.every(usable)) return
      let w = d.weight * (pref ? boost : 1)
      if (w > 0) { cands.push([d, w]); total += w }
    })
    if (total <= 0) return null
    let sk = sunken(level, n)
    if (sk == null) return undefined
    if (sk) return null
    let u = unit(id ^ s, 0x5242) * total
    for (let i = 0; i < cands.length; i++) {
      u -= cands[i][1]
      if (u < 0 || i === cands.length - 1) return { d: cands[i][0], level: lvl, tier: levelTier(lvl) }
    }
    return null
  }
  // what is fought on this island: { kind: 'boss' | 'type' | 'roam', tier, d? , level? }, or null
  function encounterOf(level, n) {
    if (Number(n.boss) > 0) return { kind: 'boss', tier: Math.max(1, Math.min(6, Number(n.boss))) }
    if (level == null) return null
    let d = typeEncounter(level, n)
    if (d != null) return { kind: 'type', d: d, tier: Math.max(1, Math.min(6, Math.round(Number(d.spawn.tier)) || 3)) }
    let r = roamOf(level, n)
    if (r != null) return { kind: 'roam', d: r.d, tier: r.tier, level: r.level }
    return null
  }
  // the name of a roaming boss: { json (for /title and bars), text (for chat) }
  function roamName(d) {
    if (d.custom || d.name) return { json: { text: String(d.name || d.id) }, text: Text.of(String(d.name || d.id)) }
    let e = String(d.group[0]), i = e.indexOf(':')
    let key = 'entity.' + e.substring(0, i) + '.' + e.substring(i + 1)
    let t = null
    try { t = Text.translate(key) } catch (x) { }
    if (t == null) t = Text.of(e.substring(i + 1).split('_').map(w => w.charAt(0).toUpperCase() + w.substring(1)).join(' '))
    return { json: { translate: key }, text: t }
  }

  // the tier an island's fight is announced (and rewarded) at
  function tierOf(level, n) {
    let enc = encounterOf(level, n)
    return enc != null ? enc.tier : 1
  }
  S.routeTypeEncounter = typeEncounter
  S.routeEncounterOf = encounterOf

  // 3.8.3: a Road Poneglyph island with a custom guardian (70_road_guardians.js) has that fight instead of this one
  function guarded(n) { try { return Number(n.road) >= 0 && !!S.roadGuardianOf && S.roadGuardianOf(Number(n.road)) != null } catch (e) { return false } }
  // 3.9.3: entities that were summoned and did not appear (refused by their mod, or Peaceful): not tried again this session
  let refused = {}
  function usable(id) { return entityExists(id) && !refused[String(id)] }
  // ------------------------------------------------------------------ 4.0.3: varied boss islands
  // Before, a boss island took the first boss of its tier's pool that was installed, from a place set by its id: a
  // handful of bosses (Mutant Monsters, the Pirate Captain...) on every chain. Now every boss met at the island's level
  // joins in (the roaming bosses of config/stodd/content/bosses: Cataclysm, EEEAB's, Terramity, Legendary Monsters...),
  // picked by weight in an order fixed for the island and the world, and never one of the three boss islands' before it
  // on its chain.
  function hashStr(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h }
  let bossPick = new Map()   // node id -> { key, group, d } (d: the roaming boss's definition, or null for a pool group)
  function prevBossNodes(n, k) {
    let out = []
    try {
      let r = S.routeNow(), c = Number(n.chain)
      let l = r.chainNodes[c], at = -1
      for (let i = 0; i < l.length; i++) if (Number(l[i]) === Number(n.id)) at = i
      for (let i = at - 1; i >= 0 && out.length < k; i--) { let m = r.node(Number(l[i])); if (m != null && Number(m.boss) > 0) out.push(m) }
    } catch (e) { }
    return out
  }
  function bossIslandChoice(n, level, depth) {
    let id = Number(n.id)
    if (bossPick.has(id)) return bossPick.get(id)
    let tier = Math.max(1, Math.min(6, Number(n.boss)))
    let pool = BC.pools[tier] || BC.pools[String(tier)] || []
    let cands = [], seen = {}
    function cand(group, w, d) {
      let key = group.join('+')
      if (seen[key] || !(w > 0) || !group.every(usable)) return
      seen[key] = 1
      cands.push({ key: key, group: group, w: w, d: d })
    }
    pool.forEach(g => cand(g, 1.5, null))
    let lvl = nodeLevel(n)
    if (lvl != null && level != null) {
      try { lvl += S.islandBossBonus ? S.islandBossBonus() : 0 } catch (e) { }
      let th = nodeTheme(level, n), city = th != null && isCityType(th)
      ROAM.forEach(d => {
        if (lvl < d.lo || lvl > d.hi) return
        let pref = th != null && d.prefers.indexOf(th) >= 0
        if ((city || d.only) && !pref) return
        cand(d.group, d.weight * (pref ? 2 : 1), d)
      })
    }
    if (cands.length === 0) return null
    let avoid = {}
    if (depth < 6) prevBossNodes(n, 3).forEach(m => { let c = bossIslandChoice(m, level, depth + 1); if (c != null) avoid[c.key] = 1 })
    let s = worldSalt(), best = null, bestK = -1, any = null, anyK = -1
    cands.forEach(c => {
      let k = Math.pow(Math.max(1e-9, unit(id ^ s, hashStr(c.key) & 0x7fffffff)), 1 / c.w)
      if (k > anyK) { anyK = k; any = c }
      if (!avoid[c.key] && k > bestK) { bestK = k; best = c }
    })
    let res = best || any
    bossPick.set(id, res)
    return res
  }
  S.routeBossChoice = bossIslandChoice
  // 4.0.5: Raftel's finale brings routeBosses.raftelExtras with it (two of Terramity's Ultra Sniffers by default)
  function isRaftel(n) { try { let r = S.routeNow(); return r != null && r.fake != null && Number(r.fake.id) === Number(n.id) } catch (e) { return false } }
  function groupFor(n, level) {
    let g = groupBase(n, level)
    if (Array.isArray(BC.raftelExtras) && BC.raftelExtras.length && isRaftel(n)) {
      let more = BC.raftelExtras.map(String).filter(usable)
      if (more.length) g = g.concat(more)
    }
    return g
  }
  function groupBase(n, level) {
    if (Number(n.boss) <= 0 && level != null) {
      let enc = encounterOf(level, n)
      if (enc != null && enc.kind === 'type') return ['@' + enc.d.id]
      if (enc != null && enc.kind === 'roam') return enc.d.group
    }
    if (BC.islandVariety !== false && Number(n.boss) > 0) {
      let c = bossIslandChoice(n, level, 0)
      if (c != null) return c.group
    }
    let tier = Math.max(1, Math.min(6, Number(n.boss)))
    let pool = BC.pools[tier] || BC.pools[String(tier)] || []
    let start = Math.abs(Number(n.id) * 31 + 7) % Math.max(1, pool.length)
    for (let i = 0; i < pool.length; i++) {
      let g = pool[(start + i) % pool.length]
      if (g.every(usable)) return g
    }
    // nothing of this tier will appear: any other tier's, then a ravager
    for (let t = 1; t <= 6; t++) {
      let pl = BC.pools[t] || BC.pools[String(t)] || []
      for (let i = 0; i < pl.length; i++) if (pl[i].every(usable)) return pl[i]
    }
    return ['minecraft:ravager']
  }
  S.routeBossGroup = groupFor

  // ------------------------------------------------------------------ the ring
  let RR = 6
  // 3.9.3: where the ring goes, and builds it. Before 3.9.3 it needed open, flat, dry ground 20-32 blocks from the
  // waystone and otherwise gave up without a word, every time - so on cities, islands with a big centrepiece and hilly
  // islands no boss ever came. Now: there (flatter first), then out to ringSearch, then a LIGHT ring - the braziers set
  // on whatever is there, at the least built-up dry spot - and as a last resort beside the waystone. It only waits
  // while the chunks are not loaded. Returns { spot: { x, y, z }, light } or { why }.
  function columnTop(level, x, z) {
    try { if (RB.surfaceY) { let y = RB.surfaceY(level, x, z); if (y != null) return Number(y) } } catch (e) { }
    return null
  }
  function dryAt(level, x, y, z) { return !/(water|lava|bubble|cloud|stream)/.test(RB.blockIdAt(level, x, y - 1, z)) }
  function buildRing(level, n, r) {
    let server = level.getServer()
    let c = RB.centreOf(level, n)
    let seed = Number(n.id) + 11
    let near = RB.ringSpots(c.x, c.z, BC.minDistance, BC.maxDistance, seed)
    let far = RB.ringSpots(c.x, c.z, BC.maxDistance + 2, Math.max(BC.maxDistance + 2, Number(BC.ringSearch) || 64), seed)
    let why = {}, loaded = 0, best = null
    function look(spots, slope) {
      for (let i = 0; i < spots.length; i++) {
        let s = spots[i]
        if (!RB.chunksLoaded(level, s.x - RR - 1, s.z - RR - 1, s.x + RR + 1, s.z + RR + 1)) { why.unloaded = (why.unloaded || 0) + 1; continue }
        loaded++
        let g = RB.groundOf(level, s.x - RR, s.z - RR, s.x + RR, s.z + RR, 3, null)
        if (!g.ok) { why[g.why] = (why[g.why] || 0) + 1; continue }
        if (g.slope > slope) { why.slope = (why.slope || 0) + 1; continue }
        return { x: s.x, z: s.z, y: g.base + 1 }
      }
      return null
    }
    let passes = [[near, 4], [near, 8], [near, 16], [far, 16]]
    for (let k = 0; k < passes.length && best == null; k++) best = look(passes[k][0], passes[k][1])
    let pre = 'execute in minecraft:overworld run '
    let fire = tierOf(level, n) >= 4 ? 'minecraft:soul_campfire' : 'minecraft:campfire'
    if (best != null) {
      // clear the trees standing in it, then the pillars and braziers
      S.run(server, pre + 'fill ' + (best.x - RR) + ' ' + best.y + ' ' + (best.z - RR) + ' ' + (best.x + RR) + ' ' + (best.y + 14) + ' ' + (best.z + RR) + ' minecraft:air replace #minecraft:logs')
      S.run(server, pre + 'fill ' + (best.x - RR) + ' ' + best.y + ' ' + (best.z - RR) + ' ' + (best.x + RR) + ' ' + (best.y + 14) + ' ' + (best.z + RR) + ' minecraft:air replace #minecraft:leaves')
      for (let k = 0; k < 8; k++) {
        let a = k * 3.141592653589793 / 4
        let px = best.x + Math.round(RR * Math.cos(a)), pz = best.z + Math.round(RR * Math.sin(a))
        S.run(server, pre + 'fill ' + px + ' ' + (best.y - 3) + ' ' + pz + ' ' + px + ' ' + (best.y + 1) + ' ' + pz + ' minecraft:polished_blackstone_bricks')
        S.run(server, pre + 'setblock ' + px + ' ' + (best.y + 2) + ' ' + pz + ' ' + fire)
      }
      S.run(server, pre + 'setblock ' + best.x + ' ' + (best.y - 1) + ' ' + best.z + ' minecraft:crying_obsidian')
      if (RB.tidy) RB.tidy(level, best.x - RR, best.z - RR, best.x + RR, best.z + RR, best.y - 1, 3)
      return { spot: best, light: false }
    }
    if (loaded === 0) return { why: 'its chunks are not loaded yet' }
    let reason = Object.keys(why).map(k => k + ' ' + why[k]).join(', ')
    if (BC.lightRings === false) return { why: 'no open ground for the ring (' + reason + ')' }
    // a light ring: the first spot (nearest first) whose middle is dry land, braziers set on whatever stands there
    let all = near.concat(far), spot = null
    for (let i = 0; i < all.length && spot == null; i++) {
      let s = all[i]
      if (!RB.chunksLoaded(level, s.x - RR - 1, s.z - RR - 1, s.x + RR + 1, s.z + RR + 1)) continue
      let y = columnTop(level, s.x, s.z)
      if (y != null && dryAt(level, s.x, y, s.z)) spot = { x: s.x, z: s.z, y: y }
    }
    // the last resort: beside the waystone
    if (spot == null) {
      let x = c.x + 4, z = c.z, y = columnTop(level, x, z)
      if (y == null || !RB.chunksLoaded(level, x - RR - 1, z - RR - 1, x + RR + 1, z + RR + 1)) return { why: 'no dry land loaded near the waystone (' + reason + ')' }
      spot = { x: x, z: z, y: y }
    }
    for (let k = 0; k < 8; k++) {
      let a = k * 3.141592653589793 / 4
      let px = spot.x + Math.round(RR * Math.cos(a)), pz = spot.z + Math.round(RR * Math.sin(a))
      let py = columnTop(level, px, pz)
      if (py != null && Math.abs(py - spot.y) <= 8) S.run(server, pre + 'setblock ' + px + ' ' + py + ' ' + pz + ' ' + fire + ' keep')
    }
    return { spot: spot, light: true, reason: reason }
  }

  // ------------------------------------------------------------------ the encounter
  let live = new Map()   // node id -> { tag, x, y, z, tier, custom, since, seen, roam }
  let noSpot = new Map() // node id -> game time before which its ring is not tried again (3.9.3: every kind of fight)
  let whyNot = new Map() // 3.9.3: node id -> why its fight has not started (shown by /stodd bosses, logged)
  let told = new Map()   // 3.9.3: node id -> game time it was last logged
  function note(level, n, why) {
    let id = Number(n.id)
    whyNot.set(id, why)
    let now = RB.gameTime(level), last = told.get(id)
    if (last != null && now - last < 6000) return
    told.set(id, now)
    let name = 'island ' + id
    try { name = S.routeInfo(level, n).name } catch (e) { }
    console.info('[STODD] Route boss on ' + name + ' (island ' + id + '): ' + why)
  }
  function spawnGroup(level, n, e, r) {
    let server = level.getServer()
    let enc = encounterOf(level, n)
    let tier = enc != null ? enc.tier : 1
    let group = groupFor(n, level), tag = 'stodd_rb_' + Number(n.id)
    S.run(server, 'kill @e[tag=' + tag + ']')   // a leftover from before a restart
    let custom = false
    group.forEach((id, i) => {
      let a = i * 2 * 3.141592653589793 / group.length
      let x = e.getInt('x') + (group.length > 1 ? Math.round(3 * Math.cos(a)) : 0), z = e.getInt('z') + (group.length > 1 ? Math.round(3 * Math.sin(a)) : 0)
      let def = String(id).charAt(0) === '@' && S.customBossDef ? S.customBossDef(id) : null
      if (def != null) {
        // 3.9: a custom boss (71_custom_bosses.js): its own stats, bar and loot (no reward chest then)
        custom = true
        S.spawnCustomBoss(level, def, x + 0.5, e.getInt('y') + 1, z + 0.5, ['stodd_rb', tag])
        return
      }
      S.run(server, 'execute in minecraft:overworld run summon ' + id + ' ' + x + ' ' + (e.getInt('y') + 1) + ' ' + z + ' {PersistenceRequired:1b,Tags:["stodd_rb","' + tag + '"]}')
    })
    S.run(server, 'execute in minecraft:overworld positioned ' + e.getInt('x') + ' ' + e.getInt('y') + ' ' + e.getInt('z') + ' run summon minecraft:lightning_bolt ~ ~ ~ {Tags:["stodd_fx"]}')
    // level them a tick later (the entities exist then)
    server.scheduleInTicks(4, () => {
      try {
        let lvl = BC.levels[tier] || 1
        // 3.8.1: the island's own level (68_island_levels.js) plus a little, so fights grow with the route; capped at 20
        try { let il = S.islandLevelOfNode ? S.islandLevelOfNode(n) : null; if (il != null) lvl = il + (S.islandBossBonus ? S.islandBossBonus() : 0) } catch (x) { }
        // 3.9.1: a roaming boss has its island's level (+ roamLevelBonus)
        if (enc != null && enc.kind === 'roam') lvl = enc.level + Math.max(0, Math.round(Number(BC.roamLevelBonus) || 0))
        try { lvl = Math.min(lvl, S.bossLevelCap ? S.bossLevelCap() : 20) } catch (x) { }
        let found = 0
        level.getEntities().forEach(en => {
          try {
            if (!en.getTags().contains(tag)) return
            found++
            let pd = en.getPersistentData()
            pd.putInt('stodd_rbn', Number(n.id))
            let type = S.typeId ? String(S.typeId(en)) : ''
            // 3.9.1: a roaming mod boss counts as a boss (bounty, title) even when its mod does not tag it as one
            // (4.0.3: and so does one fought on a boss island)
            let rd = enc != null && enc.kind === 'roam' ? enc.d : (enc != null && enc.kind === 'boss' && bossPick.has(Number(n.id)) ? (bossPick.get(Number(n.id)) || {}).d : null)
            if (rd != null && !rd.custom && type === String(rd.group[0]) && !pd.contains('stodd_boss_id')) pd.putString('stodd_boss_id', type)
            if (BAR[type] && !pd.contains('stodd_cboss')) {
              let i = type.indexOf(':')
              pd.putString('stodd_bar', BAR[type])
              pd.putString('stodd_bar_name', JSON.stringify({ translate: 'entity.' + type.substring(0, i) + '.' + type.substring(i + 1), color: 'gold', bold: true,
                extra: [{ text: '  Lv ' + lvl, color: 'red', bold: false }] }))
              en.addTag('stodd_rbar')
            }
            if (S.scaleBoss && en.isLiving()) S.scaleBoss(en, lvl)
          } catch (x) { }
        })
        // 3.9.3: nothing appeared: say so, and try another boss next time (Peaceful removes every one of them)
        if (found === 0) {
          let peaceful = false
          try { peaceful = String(level.getDifficulty()).toLowerCase().indexOf('peaceful') >= 0 } catch (x) { }
          live.delete(Number(n.id))
          if (peaceful) {
            noSpot.set(Number(n.id), RB.gameTime(level) + 2400)
            note(level, n, group.join(' + ') + ' did not appear: the world is on Peaceful, which removes hostile bosses')
          } else {
            group.forEach(g => { if (String(g).charAt(0) !== '@') refused[String(g)] = true })
            roamCache.delete(Number(n.id))
            bossPick.clear()   // 4.0.3: the boss islands choose again without it
            noSpot.set(Number(n.id), RB.gameTime(level) + 400)
            note(level, n, group.join(' + ') + ' did not appear (its mod refused it here?); another boss is tried in 20 s')
          }
        } else {
          whyNot.delete(Number(n.id))
          console.info('[STODD] Route boss on island ' + Number(n.id) + ': ' + group.join(' + ') + ' at ' + e.getInt('x') + ' ' + e.getInt('y') + ' ' + e.getInt('z') + ', level ' + lvl)
          // 4.0.7: Raftel's finale is Black Beard's: he comes with it and commands it (59_blackbeard.js)
          if (BC.raftelCommander !== false && isRaftel(n) && S.blackbeardRaftel) {
            let why = null
            try { why = S.blackbeardRaftel(level, n, { x: e.getInt('x'), y: e.getInt('y'), z: e.getInt('z') }, tag) } catch (x) { why = String(x) }
            if (why != null) console.warn('[STODD] Raftel: Black Beard did not come (' + why + ')')
          }
        }
      } catch (x) { S.log('route boss scale ' + x) }
    })
    live.set(Number(n.id), { tag: tag, x: e.getInt('x'), y: e.getInt('y'), z: e.getInt('z'), tier: tier, custom: custom, since: RB.gameTime(level), seen: false,
      roam: enc != null && enc.kind === 'roam' ? enc.d.id : null })
  }
  function start(level, n, r, force) {
    let server = level.getServer(), id = Number(n.id), e = rec(server, id)
    if (String(e.getString('s')) === 'done' && !force) return 'done'
    if (live.has(id)) return 'live'
    let enc = encounterOf(level, n)
    let ns = noSpot.get(id)
    if (!force && ns != null && RB.gameTime(level) < ns) return 'waiting'
    if (String(e.getString('s')) !== 'ring') {
      let res = buildRing(level, n, r)
      if (res.spot == null) {
        note(level, n, 'no ring yet: ' + res.why)
        noSpot.set(id, RB.gameTime(level) + (/not loaded/.test(res.why) ? 100 : 600))
        return res.why
      }
      let spot = res.spot
      e.putString('s', 'ring'); e.putInt('x', spot.x); e.putInt('y', spot.y); e.putInt('z', spot.z)
      if (res.light) e.putBoolean('light', true)
      console.info('[STODD] Route boss on island ' + id + ': ' + (res.light ? 'light ring (no open ground: ' + res.reason + ')' : 'ring') + ' at ' + spot.x + ' ' + spot.y + ' ' + spot.z)
    } else if (!RB.chunksLoaded(level, e.getInt('x') - 8, e.getInt('z') - 8, e.getInt('x') + 8, e.getInt('z') + 8)) return 'not loaded'
    let info = S.routeInfo(level, n), tier = enc != null ? enc.tier : 1
    live.set(id, { pending: true })
    let msg, head, sub = { text: info.name + '  -  tier ' + tier, color: 'gray' }
    if (enc != null && enc.kind === 'roam') {
      let nm = roamName(enc.d), lv = Math.min(enc.level + Math.max(0, Math.round(Number(BC.roamLevelBonus) || 0)), S.bossLevelCap ? S.bossLevelCap() : 20)
      msg = Text.darkRed('[Route] ').append(Text.gold(nm.text)).append(Text.white(' has made ')).append(Text.yellow(info.name)).append(Text.white(' its lair... (Lv ' + lv + ')'))
      head = Object.assign({ color: 'dark_red', bold: true }, nm.json)
      sub = { text: 'Roaming boss  -  Lv ' + lv + '  -  ' + info.name, color: 'gray' }
    } else {
      msg = Text.darkRed('[Route] ').append(Text.white(TIER_WORD[tier].charAt(0).toUpperCase() + TIER_WORD[tier].substring(1) + ' stirs on ')).append(Text.yellow(info.name)).append(Text.white('...'))
      head = { text: enc != null && enc.kind === 'type' ? String(enc.d.name || enc.d.id).toUpperCase() : (tier >= 6 ? 'THE LAST GUARDIANS' : 'BOSS ISLAND'), color: 'dark_red', bold: true }
    }
    RB.playersIn(level).forEach(p => {
      if (RB.hd(Number(p.getX()), Number(p.getZ()), Number(n.x), Number(n.z)) > 400) return
      p.tell(msg)
      RB.title(server, p.username, head, sub, '10 60 20')
      RB.sound(server, p.username, 'minecraft:entity.wither.spawn', 0.5, 0.7)
    })
    server.scheduleInTicks(force ? 5 : BC.windUpTicks, () => {
      try { live.delete(id); spawnGroup(level, n, e, r) } catch (x) { live.delete(id); console.error('[STODD] route boss spawn: ' + x) }
    })
    return 'started'
  }
  function win(server, level, n, f) {
    let id = Number(n.id), e = rec(server, id)
    e.putString('s', 'done')
    live.delete(id)
    let info = S.routeInfo(level, n)
    let rd = null
    if (f.roam != null) for (let i = 0; i < ROAM.length && rd == null; i++) if (ROAM[i].id === f.roam) rd = ROAM[i]
    if (rd != null) tellAll(server, Text.gold('[Route] ').append(Text.gold(roamName(rd).text)).append(Text.white(' of ')).append(Text.yellow(info.name)).append(Text.white(' has fallen.')))
    else tellAll(server, Text.gold('[Route] ').append(Text.white('The guardian of ')).append(Text.yellow(info.name)).append(Text.white(' has fallen.')))
    if (BC.rewards !== false && !f.custom) {
      let items = [], list = BC.loot[f.tier] || BC.loot[String(f.tier)] || []
      list.forEach((it, i) => { if (itemExists(String(it[0]))) items.push('{Slot:' + (10 + i) + 'b,id:"' + it[0] + '",Count:' + Math.min(64, it[1]) + 'b}') })
      S.run(server, 'execute in minecraft:overworld run setblock ' + f.x + ' ' + f.y + ' ' + f.z + ' minecraft:chest{Items:[' + items.join(',') + ']}')
      S.run(server, 'execute in minecraft:overworld positioned ' + f.x + ' ' + f.y + ' ' + f.z + ' run particle minecraft:totem_of_undying ~ ~1 ~ 1 1 1 0.4 120 force')
    }
  }
  let centres = new Map()   // 3.9.3: node id -> { x, z, t }: the island's centre (its waystone), looked up once a minute
  function centreNear(level, n) {
    let id = Number(n.id), now = RB.gameTime(level), c = centres.get(id)
    if (c != null && now - c.t < 1200) return c
    try { let o = RB.centreOf(level, n); c = { x: Number(o.x), z: Number(o.z), t: now } } catch (e) { c = null }
    if (c != null) centres.set(id, c)
    return c
  }
  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 40 !== 23) return
    try {
      let r = S.routeNow()
      if (r == null) return
      let server = event.server, level = RB.overworld(server)
      if (level == null) return
      let players = RB.playersIn(level)
      // triggers
      players.forEach(p => {
        let n = r.nodeAt(Number(p.getX()), Number(p.getZ()))
        if (n == null || n.vihitor || guarded(n)) return
        if (encounterOf(level, n) == null) return
        if (RB.hd(Number(p.getX()), Number(p.getZ()), Number(n.x), Number(n.z)) > BC.triggerRange) {
          // 3.9.3: or near the island's waystone, which can stand well away from the route's point on a big island
          let c = centreNear(level, n)
          if (c == null || RB.hd(Number(p.getX()), Number(p.getZ()), c.x, c.z) > BC.triggerRange) return
        }
        try { if (p.isSpectator()) return } catch (x) { }
        start(level, n, r, false)
      })
      // running fights
      if (live.size === 0) return
      let alive = {}
      level.getEntities().forEach(en => {
        try {
          if (!en.getTags().contains('stodd_rb') || !en.isAlive()) return
          let id = en.getPersistentData().getInt('stodd_rbn')
          let f = live.get(id)
          if (f == null || f.pending) return
          alive[id] = (alive[id] || 0) + 1
          f.seen = true
          if (RB.hd(Number(en.getX()), Number(en.getZ()), f.x, f.z) > BC.leash) S.run(server, 'execute in minecraft:overworld run tp ' + S.uuidOf(en) + ' ' + f.x + ' ' + (f.y + 1) + ' ' + f.z)
        } catch (x) { }
      })
      let now = RB.gameTime(level)
      let ended = []
      live.forEach((f, id) => {
        if (f.pending || alive[id] > 0) return
        if (now - f.since < 60) return
        ended.push([id, f])
      })
      ended.forEach(pair => {
        let id = pair[0], f = pair[1], n = r.node(id)
        let near = players.some(p => RB.hd(Number(p.getX()), Number(p.getZ()), f.x, f.z) < 128)
        // nobody left alive: beaten if it was seen alive with players about, otherwise it never arrived or was unloaded
        if (f.seen && near) win(server, level, n, f)
        else live.delete(id)
      })
    } catch (e) { S.log('route bosses ' + e) }
  })

  // ------------------------------------------------------------------ commands
  function listCmd(src, p) {
    let r = S.routeNow()
    if (r == null) { src.sendSystemMessage(Text.red('This world has no route.')); return 0 }
    let px = Number(p.getX()), pz = Number(p.getZ()), server = p.server
    let list = []
    let roams = []
    for (let i = 0; i < Number(r.size()); i++) {
      let n = r.node(i)
      if (n.vihitor || guarded(n)) continue
      let d = RB.hd(px, pz, Number(n.x), Number(n.z))
      if (Number(n.z) < pz - 300 || d > 12000) continue
      if (Number(n.boss) > 0) { list.push({ n: n, d: d }); continue }
      let enc = encounterOf(p.level, n)
      if (enc != null) roams.push({ n: n, d: d, enc: enc })
    }
    list.sort((a, b) => a.d - b.d)
    roams.sort((a, b) => a.d - b.d)
    function state(n) {
      let st = String(rec(server, Number(n.id)).getString('s')), w = whyNot.get(Number(n.id))
      if (st === 'done') return Text.green('  beaten')
      if (live.has(Number(n.id))) return Text.red('  fighting')
      return Text.red('  waiting').append(Text.gray(w ? ' - ' + w : (st === 'ring' ? ' (ring built)' : ' (walk to its waystone)')))
    }
    src.sendSystemMessage(Text.gold('==== Boss islands ahead ===='))
    list.slice(0, 8).forEach(e => {
      let info = S.routeInfo(p.level, e.n)
      src.sendSystemMessage(Text.gray('Tier ' + Number(e.n.boss) + '  ').append(Text.yellow(info.name)).append(Text.gray('  ' + Math.round(e.d) + ' blocks ' + RB.compass(px, pz, info.x, info.z) +
        (Number(e.n.road) >= 0 ? '  (guards a Road Poneglyph)' : '') + (Number(e.n.kind) === 2 ? '  (the finale)' : '')))
        .append(state(e.n)))
    })
    // 3.9.1: roaming bosses (and island-type fights) on the ordinary islands
    if (roams.length) src.sendSystemMessage(Text.gold('==== Roaming bosses ahead ===='))
    roams.slice(0, 8).forEach(e => {
      let info = S.routeInfo(p.level, e.n)
      let who = e.enc.kind === 'roam' ? roamName(e.enc.d).text : Text.of(String(e.enc.d.name || e.enc.d.id))
      let lv = e.enc.kind === 'roam' ? 'Lv ' + Math.min(e.enc.level + Math.max(0, Math.round(Number(BC.roamLevelBonus) || 0)), S.bossLevelCap ? S.bossLevelCap() : 20) : 'Tier ' + e.enc.tier
      src.sendSystemMessage(Text.gray(lv + '  ').append(Text.gold(who)).append(Text.gray(' on ')).append(Text.yellow(info.name))
        .append(Text.gray('  ' + Math.round(e.d) + ' blocks ' + RB.compass(px, pz, info.x, info.z))).append(state(e.n)))
    })
    // 3.8.3: the Road Poneglyph guardians (70_road_guardians.js)
    if (S.roadGuardianList) S.roadGuardianList(p).forEach(t => src.sendSystemMessage(t))
    if (r.vihitor != null && !(S.roadGuardianOn && S.roadGuardianOn(['vihitor']))) src.sendSystemMessage(Text.lightPurple('Vihitor the Strongest: ').append(Text.white('the Sacred Temple on the sky island at ' + Number(r.vihitor.bx()) + ', ' + Number(r.vihitor.bz()) + ' (' + Math.round(RB.hd(px, pz, Number(r.vihitor.x), Number(r.vihitor.z))) + ' blocks). Bring a Sacred Charm.')))
    if (!(S.roadGuardianOn && S.roadGuardianOn(['ryomengyo']))) src.sendSystemMessage(Text.aqua('Ryomen-Gyo the Drowned King: ').append(Text.white('a Drowned Shrine on about one sunken island in fifteen. A Drowned Finger points the way.')))
    return 1
  }
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal('bosses')
      .executes(ctx => listCmd(ctx.source, ctx.source.getPlayerOrException()))
      .then(Commands.literal('spawn').requires(src => src.hasPermission(2)).executes(ctx => {
        let p = ctx.source.getPlayerOrException(), r = S.routeNow()
        if (r == null) { ctx.source.sendSystemMessage(Text.red('This world has no route.')); return 0 }
        let n = r.nodeAt(Number(p.getX()), Number(p.getZ()))
        if (n == null || encounterOf(p.level, n) == null) { ctx.source.sendSystemMessage(Text.yellow('This island has no boss fight. /stodd bosses lists the ones ahead.')); return 0 }
        ctx.source.sendSystemMessage(Text.green('Encounter: ' + start(p.level, n, r, true) + ' (' + groupFor(n, p.level).join(' + ') + ')'))
        return 1
      }))
      .then(Commands.literal('roaming').executes(ctx => roamTable(ctx.source)))
      .then(Commands.literal('reset').requires(src => src.hasPermission(2)).executes(ctx => {
        ctx.source.getServer().persistentData.remove('stodd_rboss')
        live.clear()
        noSpot.clear()
        whyNot.clear()
        refused = {}
        S.run(ctx.source.getServer(), 'kill @e[tag=stodd_rb]')
        ctx.source.sendSystemMessage(Text.green('Every route encounter is forgotten; the bosses will come again.'))
        return 1
      }))))
  })
  // 3.9.1: /stodd bosses roaming - which bosses can be met on islands of each level (and whether this pack has them)
  function roamTable(src) {
    if (BC.roaming === false) { src.sendSystemMessage(Text.yellow('Roaming bosses are switched off (routeBosses.roaming = false).')); return 1 }
    src.sendSystemMessage(Text.gold('==== Roaming bosses (' + Math.round(Number(BC.roamShare) * 100) + '% of the ordinary islands, from level ' + BC.roamFromLevel + ') ===='))
    let have = ROAM.filter(d => d.group.every(entityExists))
    for (let a = 1; a <= 20; a += 4) {
      let b = Math.min(20, a + 3)
      let names = have.filter(d => d.lo <= b && d.hi >= a).map(d => d.id.substring(d.id.indexOf(':') + 1))
      src.sendSystemMessage(Text.gray('Levels ' + a + '-' + b + ': ').append(Text.white(names.length ? names.join(', ') : '-')))
    }
    src.sendSystemMessage(Text.gray(have.length + ' of ' + ROAM.length + ' are in this pack. Change them in config/stodd/content/bosses (spawn.levels).'))
    return 1
  }
  S.routeBossTest = { start: start, groupFor: groupFor, live: live, rec: rec, win: win, typeEncounter: typeEncounter, tierOf: tierOf, pools: BC.pools,
    buildRing: buildRing, whyNot: whyNot, noSpot: noSpot, refused: () => refused,
    roamOf: roamOf, encounterOf: encounterOf, roam: ROAM, bars: BAR, levelTier: levelTier, roamCache: roamCache }
})()
