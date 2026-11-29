// priority: 402
// CUSTOM BOSSES (STODD Core 3.9): a boss of your own is ONE file in config/stodd/content/bosses with kind "custom" - any
// entity, with its own name, health, attack, armour, speed, effects, boss bar, loot, XP, title and bounty. No script needed.
//   Where it is fought (its file's "spawn"):
//     routeTiers   [1-6]   one of the candidates of the route's boss islands of those tiers (64_route_bosses.js)
//     islandTypes  [ids]   on islands of those types (a share of them: chance), with the same ring of braziers round the
//                          waystone as a route boss island (64_route_bosses.js)
//   /stodd boss list                 every boss the content defines (scripted, custom, other mods')
//   /stodd boss summon <id>          operators: one of your custom bosses here and now (to try it out)
//   /stodd boss remove               operators: removes the custom bosses within 64 blocks
// A custom boss pays its title and bounty like every other boss (32_bounty.js reads stodd_boss_id), whatever its health.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 71_custom_bosses.js disabled'); return }
  let C = S.cfg
  let DEFS = {}
  Object.keys(C.bossDefs || {}).forEach(id => {
    let d = C.bossDefs[id]
    if (d && d.kind === 'custom' && d.enabled !== false && d.entity) DEFS[id] = d
  })
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let ResourceLocation = S.J.ResourceLocation
  let BuiltInRegistries = S.J.BuiltInRegistries
  let ItemEntity = null, Vec3 = null, ExperienceOrb = null, BossEvent = null, BarColor = null, BarOverlay = null, Serializer = null
  try { ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity') } catch (e) { }
  try { Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3') } catch (e) { }
  try { ExperienceOrb = Java.loadClass('net.minecraft.world.entity.ExperienceOrb') } catch (e) { }
  try {
    BossEvent = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
    BarColor = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
    BarOverlay = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay')
  } catch (e) { BossEvent = null }
  try { Serializer = Java.loadClass('net.minecraft.network.chat.Component$Serializer') } catch (e) { }

  function rl(id) { let i = id.indexOf(':'); return new ResourceLocation(id.substring(0, i), id.substring(i + 1)) }
  function entityExists(id) { try { return !!BuiltInRegistries.ENTITY_TYPE.containsKey(rl(String(id))) } catch (e) { return String(id).indexOf('minecraft:') === 0 } }
  function itemExists(id) { try { return !!BuiltInRegistries.ITEM.containsKey(rl(String(id))) } catch (e) { return String(id).indexOf('minecraft:') === 0 } }
  function quote(s) { return JSON.stringify(String(s)) }
  function titleKey(d) { return String(d.titleKey || ('stodd:' + d.id)) }

  S.customBossDefs = DEFS
  S.customBossDef = function (id) { return DEFS[String(id).replace(/^@/, '')] || null }
  S.customBossExists = function (id) { let d = S.customBossDef(id); return d != null && entityExists(d.entity) }

  // ------------------------------------------------------------------ spawning
  let ATTR = [
    ['health', 'minecraft:generic.max_health'], ['attack', 'minecraft:generic.attack_damage'], ['armor', 'minecraft:generic.armor'],
    ['toughness', 'minecraft:generic.armor_toughness'], ['speed', 'minecraft:generic.movement_speed'],
    ['knockbackResistance', 'minecraft:generic.knockback_resistance'], ['followRange', 'minecraft:generic.follow_range']
  ]
  let serial = 0
  // summons a custom boss at x, y, z; tags = extra entity tags (the route encounters' own); returns the spawn tag
  S.spawnCustomBoss = function (level, def, x, y, z, tags) {
    let server = level.getServer()
    let tag = 'stodd_cbnew_' + (++serial) + '_' + Number(level.getGameTime() % 100000)
    let parts = ['PersistenceRequired:1b']
    let attrs = []
    ATTR.forEach(a => { if (typeof def[a[0]] === 'number') attrs.push('{Name:"' + a[1] + '",Base:' + def[a[0]] + 'd}') })
    if (attrs.length) parts.push('Attributes:[' + attrs.join(',') + ']')
    if (typeof def.health === 'number') parts.push('Health:' + def.health + 'f')
    parts.push('CustomName:' + quote(JSON.stringify({ text: String(def.name || def.id), color: 'gold' })))
    parts.push('Tags:[' + ['stodd_cboss', 'stodd_cb_' + def.id, tag].concat(tags || []).map(quote).join(',') + ']')
    let extra = String(def.nbt || '').trim()
    if (extra.charAt(0) === '{' && extra.charAt(extra.length - 1) === '}' && extra.length > 2) parts.push(extra.substring(1, extra.length - 1))
    S.run(server, 'execute in ' + String(level.dimension().location()) + ' run summon ' + def.entity + ' ' + x + ' ' + y + ' ' + z + ' {' + parts.join(',') + '}')
    server.scheduleInTicks(2, () => {
      try {
        level.getEntities().forEach(e => {
          try {
            if (!e.getTags().contains(tag)) return
            e.getTags().remove(tag)
            setUp(e, def)
          } catch (x) { S.log('custom boss setup ' + x) }
        })
      } catch (x) { S.log('custom boss find ' + x) }
    })
    return tag
  }
  function setUp(e, def) {
    let pd = e.getPersistentData()
    pd.putString('stodd_cboss', String(def.id))
    pd.putString('stodd_boss_id', titleKey(def))
    pd.putString('stodd_boss_name', String(def.name || def.id))
    if (String(def.level || 'fixed') !== 'island') pd.putBoolean('stodd_fixedlvl', true)
    try { e.setHealth(e.getMaxHealth()) } catch (x) { }
    try { e.setCustomNameVisible(true) } catch (x) { }
    effects(e, def)
  }
  function effects(e, def) {
    ;(def.effects || []).forEach(f => {
      if (!f || !f.id) return
      S.run(e.getServer(), 'effect give ' + S.uuidOf(e) + ' ' + f.id + ' infinite ' + Math.max(0, Math.floor(num(f.amplifier, 0))) + ' true')
    })
  }

  // ------------------------------------------------------------------ boss bars (one per living custom boss, and per route boss
  // whose mod draws none, for the players near it)
  let bars = new Map()   // uuid -> { bar, seen }
  function component(json) {
    try { if (Serializer != null) return Serializer.fromJson(JSON.stringify(json)) } catch (e) { }
    return Text.of(json.text || '')
  }
  function barColor(c) {
    try { return BarColor.valueOf(String(c || 'red').toUpperCase()) } catch (e) { return BarColor.RED }
  }
  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 20 !== 7) return
    if (BossEvent == null) return
    try {
      let server = event.server
      let alive = new Set()
      let levels = []
      try { server.getAllLevels().forEach(l => levels.push(l)) } catch (x) { try { levels = [server.overworld()] } catch (y) { } }
      levels.forEach(level => {
        level.getEntities().forEach(e => {
          try {
            let tags = e.getTags(), cb = tags.contains('stodd_cboss')
            // 3.9.1: 'stodd_rbar' = a route boss from a mod that draws no bar of its own (64_route_bosses.js, bossBar in its definition)
            if ((!cb && !tags.contains('stodd_rbar')) || !e.isAlive()) return
            let name, color, r
            if (cb) {
              let def = DEFS[String(e.getPersistentData().getString('stodd_cboss'))]
              if (def == null || def.bossBar === false) return
              name = { text: String(def.name || def.id), color: 'gold', bold: true }
              color = def.bossBar
              r = num(def.arenaRadius, 48) + 16
            } else {
              let pd = e.getPersistentData()
              try { name = JSON.parse(String(pd.getString('stodd_bar_name'))) } catch (x) { name = { text: String(S.typeId ? S.typeId(e) : 'Boss'), color: 'gold' } }
              color = String(pd.getString('stodd_bar') || 'red')
              r = 64
            }
            let id = S.uuidOf(e)
            alive.add(id)
            let b = bars.get(id)
            if (b == null) {
              let bar = new BossEvent(component(name), barColor(color), BarOverlay.PROGRESS)
              b = { bar: bar }
              bars.set(id, b)
            }
            b.bar.setProgress(Math.max(0, Math.min(1, Number(e.getHealth()) / Math.max(1, Number(e.getMaxHealth())))))
            let near = new Set()
            level.getPlayers().forEach(p => {
              let dx = p.getX() - e.getX(), dz = p.getZ() - e.getZ(), dy = p.getY() - e.getY()
              if (dx * dx + dz * dz <= r * r && Math.abs(dy) <= 64) { near.add(S.uuidOf(p)); b.bar.addPlayer(p) }
            })
            let gone = []
            b.bar.getPlayers().forEach(p => { if (!near.has(S.uuidOf(p))) gone.push(p) })
            gone.forEach(p => b.bar.removePlayer(p))
          } catch (x) { }
        })
      })
      bars.forEach((b, id) => { if (!alive.has(id)) { try { b.bar.removeAllPlayers() } catch (x) { } bars.delete(id) } })
    } catch (e) { S.log('custom boss bars ' + e) }
  })

  // ------------------------------------------------------------------ the loot
  function countOf(entry) {
    let lo = Math.max(1, num(entry.min, num(entry.count, 1)))
    let hi = Math.max(lo, num(entry.max, lo))
    return lo + Math.floor(Math.random() * (hi - lo + 1))
  }
  function idsOf(entry) {
    let id = String(entry.item || '')
    if (id.indexOf('auto:') === 0) {
      try { return S.vihitorLootIds ? S.vihitorLootIds(entry).map(String) : [] } catch (e) { return [] }
    }
    if (id.charAt(0) === '#') {
      try {
        let arr = []
        Ingredient.of(id).getItemIds().forEach(x => arr.push(String(x)))
        arr.sort()
        return arr.length ? [arr[0]] : []
      } catch (e) { return [] }
    }
    if (id.indexOf('|') >= 0) {
      let live = id.split('|').map(x => x.trim()).filter(itemExists)
      return live.length ? [live[Math.floor(Math.random() * live.length)]] : []
    }
    return itemExists(id) ? [id] : []
  }
  function dropLoot(level, def, x, y, z) {
    ;(def.loot || []).forEach(entry => {
      if (entry == null || Math.random() > num(entry.chance, 1)) return
      let auto = String(entry.item || '').indexOf('auto:cyberware') === 0
      idsOf(entry).forEach(id => {
        let n = auto ? 1 : countOf(entry)
        while (n > 0) {
          let k = Math.min(n, 64)
          n -= k
          try {
            let ie = new ItemEntity(level, x, y + 1, z, Item.of(id, k))
            try { ie.setDeltaMovement(new Vec3((Math.random() - 0.5) * 0.3, 0.4 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3)) } catch (e) { }
            try { ie.setGlowingTag(true) } catch (e) { }
            try { ie.setExtendedLifetime() } catch (e) { }
            level.addFreshEntity(ie)
          } catch (e) { S.log('custom boss loot ' + id + ' ' + e) }
        }
      })
    })
    let xp = num(def.xp, 0)
    if (xp > 0 && ExperienceOrb != null && Vec3 != null) { try { ExperienceOrb.award(level, new Vec3(x, y + 1, z), xp) } catch (e) { } }
  }
  EntityEvents.death(event => {
    let e = event.entity
    try {
      let pd = e.getPersistentData()
      if (!pd.contains('stodd_cboss')) return
      let def = DEFS[String(pd.getString('stodd_cboss'))]
      if (def == null) return
      let level = e.level, x = Number(e.getX()), y = Number(e.getY()), z = Number(e.getZ())
      let server = e.getServer()
      // a totem or a second phase can cancel the death: only a boss that stays dead drops anything
      server.scheduleInTicks(1, () => {
        try {
          if (e.isAlive() && e.getHealth() > 0) return
          if (pd.getBoolean('stodd_cb_dropped')) return
          pd.putBoolean('stodd_cb_dropped', true)
          dropLoot(level, def, x, y, z)
          if (def.announce !== false) server.tell(Text.gold('[Boss] ').append(Text.yellow(String(def.name || def.id))).append(Text.white(' has fallen.')))
        } catch (x) { S.log('custom boss death ' + x) }
      })
    } catch (x) { S.log('custom boss death ' + x) }
  })

  // ------------------------------------------------------------------ commands
  function whereOf(d) {
    let s = d.spawn || {}, w = []
    if (s.routeTiers && s.routeTiers.length) w.push('route tiers ' + s.routeTiers.join(', '))
    if (s.islandTypes && s.islandTypes.length) w.push(Math.round(num(s.chance, 1) * 100) + '% of ' + s.islandTypes.join(', ') + ' islands')
    if (d.guardsRoad) w.push('guards Road Poneglyph ' + d.guardsRoad)
    return w.length ? w.join('; ') : 'only by command'
  }
  S.listBosses = function (src) {
    let ctx = { source: src }
        let all = []
        try { all = JSON.parse(String(Java.loadClass('stodd.core.content.Content').list('bosses'))) } catch (e) { }
        ctx.source.sendSystemMessage(Text.gold('==== Bosses (config/stodd/content/bosses) ===='))
        all.forEach(b => {
          if (b.kind === 'mod' && !b.spawn) return
          let line = Text.yellow(String(b.name || b.id)).append(Text.gray('  ' + b.kind + (b.enabled === false ? ', off' : '') + '  '))
          if (b.title) line = line.append(Text.white('"' + b.title + '"  '))
          ctx.source.sendSystemMessage(line.append(Text.darkGray(b.kind === 'custom' || b.spawn || b.guardsRoad ? whereOf(b) : b.id)))
        })
        let mods = all.filter(b => b.kind === 'mod').length
        ctx.source.sendSystemMessage(Text.gray('+ titles for ' + mods + ' bosses of other mods (bosses/other_mods.json). /stodd content show <id> shows one.'))
    return 1
  }
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    event.register(Commands.literal('stodd').then(Commands.literal('boss')
      .then(Commands.literal('list').executes(ctx => S.listBosses(ctx.source)))
      .then(Commands.literal('summon').requires(src => src.hasPermission(2))
        .then(Commands.argument('id', StrArg.word())
          .suggests((ctx, b) => { Object.keys(DEFS).forEach(k => b.suggest(k)); return b.buildFuture() })
          .executes(ctx => {
            let id = String(StrArg.getString(ctx, 'id'))
            let def = DEFS[id]
            if (def == null) { ctx.source.sendSystemMessage(Text.red('No custom boss "' + id + '" (kind custom, in config/stodd/content/bosses). /stodd boss list')); return 0 }
            if (!entityExists(def.entity)) { ctx.source.sendSystemMessage(Text.red('Its entity ' + def.entity + ' does not exist in this pack.')); return 0 }
            let p = ctx.source.getPlayerOrException()
            S.spawnCustomBoss(p.level, def, Math.floor(p.getX()) + 0.5, Math.floor(p.getY()), Math.floor(p.getZ()) + 0.5, [])
            ctx.source.sendSystemMessage(Text.green('Summoned ' + (def.name || id) + '.'))
            return 1
          })))
      .then(Commands.literal('remove').requires(src => src.hasPermission(2)).executes(ctx => {
        let p = ctx.source.getPlayerOrException(), n = 0
        p.level.getEntities().forEach(e => {
          try {
            if (!e.getTags().contains('stodd_cboss')) return
            let dx = e.getX() - p.getX(), dz = e.getZ() - p.getZ()
            if (dx * dx + dz * dz > 64 * 64) return
            e.discard()
            n++
          } catch (x) { }
        })
        ctx.source.sendSystemMessage(Text.green('Removed ' + n + ' custom boss(es).'))
        return 1
      }))))
  })
  let n = Object.keys(DEFS).length
  if (n) console.info('[STODD] custom bosses: ' + Object.keys(DEFS).join(', '))
})()
