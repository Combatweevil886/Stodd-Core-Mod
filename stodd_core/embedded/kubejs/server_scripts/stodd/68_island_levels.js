// priority: 380
// ISLAND LEVELS AND THE VOYAGE BAR (STODD Core 3.8.1)
//   Every island of the route has a level: the start island is level 1 and the islands grow stronger the further along
//   the route they lie, up to level 20 on Raftel (the fake final island) and on Laugh Tale. At sea the level follows how
//   far along the route you are. Monsters and bosses that appear there take that level (more health, harder hits, more
//   XP) - never above bossMaxLevel (20), whatever the level of the players round them.
//   The VOYAGE BAR: while you hold your Log Pose a bar at the top of the screen shows how far you are on the way to Raftel
//   and the level of the waters you are in.
//   /stodd route           also shows the island's level
// Settings: islandLevels in config/stodd/progression.toml (defaults below).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 68_island_levels.js disabled'); return }
  let C = S.cfg
  let IL = Object.assign({
    enabled: true,          // monsters and bosses take the level of the island they appear on
    startLevel: 1,          // the start island
    endLevel: 20,           // Raftel and Laugh Tale (never above bossMaxLevel)
    monsters: true,         // ordinary monsters get the level too (bosses always do)
    mobHealthPerLevel: 0.08, // an ordinary monster's extra health per level above 1 (level 20 = 2.5x); bosses use bossHealthPerLevel
    bossBonus: 1,           // the route's boss fights are this many levels above their island (still capped)
    voyageBar: true,        // the bar while holding the Log Pose
    barAlways: false        // true = show the bar all the time, not only with the Log Pose in hand
  }, C.islandLevels || {})
  let Route = null
  try { Route = Java.loadClass('stodd.core.gen.Route') } catch (e) { }
  function route() { try { return S.routeNow ? S.routeNow() : (Route == null ? null : Route.current()) } catch (e) { return null } }
  function cap() { return S.bossLevelCap ? S.bossLevelCap() : 20 }
  function dimOf(level) { try { return S.routeBuild ? S.routeBuild.dimOf(level) : 'minecraft:overworld' } catch (e) { return 'minecraft:overworld' } }
  function lo() { return Math.max(1, Math.round(IL.startLevel || 1)) }
  function hi() { return Math.max(lo(), Math.min(cap(), Math.round(IL.endLevel || 20))) }

  // how far along the route (0 = the start island, 1 = Raftel) a point is
  function progressZ(r, z) {
    let z0 = Number(r.start.z), z1 = Number(r.fake.z)
    return Math.max(0, Math.min(1, (z - z0) / Math.max(1, z1 - z0)))
  }
  function progressAt(r, x, z) {
    try {
      let n = r.nodeAt(x, z)
      if (n != null) { let k = Number(n.kind); if (k === 2 || k === 3) return 1; return progressZ(r, Number(n.z)) }
      return progressZ(r, z)
    } catch (e) { return 0 }
  }
  function levelOfProgress(t) { return Math.max(lo(), Math.min(hi(), Math.round(lo() + (hi() - lo()) * t))) }
  S.islandLevelsOn = function () { return IL.enabled !== false && route() != null }
  // the level of the waters at (x, z), or null without the route
  S.islandLevelXZ = function (x, z) {
    let r = route()
    if (r == null || IL.enabled === false) return null
    return levelOfProgress(progressAt(r, x, z))
  }
  S.islandLevelAt = function (e) {
    try { return S.islandLevelXZ(Number(e.getX()), Number(e.getZ())) } catch (x) { return null }
  }
  // a route node's level (the boss fights use it)
  S.islandLevelOfNode = function (n) {
    let r = route()
    if (r == null || n == null || IL.enabled === false) return null
    let k = Number(n.kind)
    if (k === 2 || k === 3) return hi()
    return levelOfProgress(progressZ(r, Number(n.z)))
  }
  S.islandBossBonus = function () { return Math.max(0, Math.round(IL.bossBonus || 0)) }
  S.routeProgress = function (x, z) { let r = route(); return r == null ? null : progressAt(r, x, z) }
  S.nodeProgress = function (n) { let r = route(); if (r == null || n == null) return null; let k = Number(n.kind); return k === 2 || k === 3 ? 1 : progressZ(r, Number(n.z)) }

  // ordinary monsters: health and damage (the damage comes from stodd_blvl in 30_combat.js), no name tag (named mobs never despawn)
  function scaleMob(e, level) {
    let pd = e.getPersistentData()
    if (pd.contains('stodd_blvl') || pd.getBoolean('stodd_fixedlvl')) return
    level = Math.max(1, Math.min(cap(), level))
    pd.putInt('stodd_blvl', level)
    if (level <= 1) return
    let ratio = e.getMaxHealth() > 0 ? e.getHealth() / e.getMaxHealth() : 1
    S.setModifier(e, S.J.Attributes.MAX_HEALTH, S.UUIDS.bossHealth, 'stodd_boss_level', (IL.mobHealthPerLevel || 0) * (level - 1), 'mul_total')
    e.setHealth(Math.max(1, e.getMaxHealth() * ratio))
  }
  S.scaleMob = scaleMob

  function monster(e) {
    try { if (e.isMonster && e.isMonster()) return true } catch (x) { }
    try { return String(S.typeObj(e).getCategory()) === 'monster' } catch (x) { return false }
  }
  if (IL.enabled !== false && IL.monsters !== false) {
    EntityEvents.spawned(event => {
      let e = event.entity
      if (e == null || !e.isLiving() || e.isPlayer()) return
      if (!monster(e)) return
      event.server.scheduleInTicks(6, () => {
        try {
          if (!e.isAlive() || S.isBoss(e)) return     // bosses: 30_combat.js
          if (e.getPersistentData().contains('stodd_blvl')) return
          try { if (e.getOwnerUUID && e.getOwnerUUID() != null) return } catch (x) { }
          if (dimOf(e.level) !== 'minecraft:overworld') return
          let lv = S.islandLevelAt(e)
          if (lv != null) scaleMob(e, lv)
        } catch (x) { S.log('island level ' + x) }
      })
    })
  }

  // ------------------------------------------------------------------ the voyage bar
  let ServerBossEvent = null, Color = null, Overlay = null
  try {
    ServerBossEvent = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
    Color = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
    Overlay = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay')
  } catch (e) { console.warn('[STODD] voyage bar: boss bar classes not found: ' + e) }
  let bars = new Map()   // uuid -> ServerBossEvent
  function holdsPose(p) {
    try {
      let a = String(p.getMainHandItem().id), b = String(p.getOffhandItem().id)
      return a === 'stodd_core:log_pose' || b === 'stodd_core:log_pose'
    } catch (e) { return false }
  }
  function barOf(p) {
    let k = S.uuidOf(p)
    let b = bars.get(k)
    if (b == null && ServerBossEvent != null) {
      b = new ServerBossEvent(Text.gold('Voyage'), Color.YELLOW, Overlay.NOTCHED_10)
      bars.set(k, b)
    }
    return b
  }
  function hide(p) {
    let b = bars.get(S.uuidOf(p))
    if (b != null) { try { b.removePlayer(p) } catch (e) { } }
  }
  function show(p) {
    let r = route()
    if (r == null) { hide(p); return }
    let x = Number(p.getX()), z = Number(p.getZ())
    let t = progressAt(r, x, z), lv = levelOfProgress(t)
    let past = false
    try { past = z > Number(r.fake.z) + Number(r.fake.r) * 1.6 } catch (e) { }
    let b = barOf(p)
    if (b == null) return
    let name
    if (past) name = Text.gold(String(r.laugh.name) + ' waters').append(Text.gray('  -  level ' + hi()))
    else name = Text.gold('Voyage to ' + String(r.fake.name) + ': ').append(Text.yellow(Math.round(t * 100) + '%')).append(Text.gray('  -  these waters: level ' + lv))
    try { b.setName(name) } catch (e) { }
    try { b.setProgress(Math.max(0, Math.min(1, t))) } catch (e) { }
    try { b.setColor(past ? Color.RED : t >= 0.75 ? Color.PURPLE : Color.YELLOW) } catch (e) { }
    try { if (!b.getPlayers().contains(p)) b.addPlayer(p) } catch (e) { try { b.addPlayer(p) } catch (x) { } }
  }
  if (IL.voyageBar !== false && ServerBossEvent != null) {
    PlayerEvents.tick(event => {
      let p = event.player
      if (p.age % 20 !== 13) return
      try {
        let ow = dimOf(p.level) === 'minecraft:overworld'
        if (ow && (IL.barAlways || holdsPose(p))) show(p)
        else hide(p)
      } catch (e) { S.log('voyage bar ' + e) }
    })
    PlayerEvents.loggedOut(event => { try { hide(event.player); bars.delete(S.uuidOf(event.player)) } catch (e) { } })
  }
  S.voyageTest = { progressAt: progressAt, levelOfProgress: levelOfProgress, scaleMob: scaleMob, show: show, hide: hide, bars: bars }
})()
