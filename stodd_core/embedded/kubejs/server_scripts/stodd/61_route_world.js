// priority: 412
// THE ROUTE'S WORLD (STODD Core 3.8): the world border, the Calm Belt, Dawn Island's village and the Log Pose commands
//   * WORLD BORDER: the world is the route's strip (8,000 x 100,000 by default). A vanilla border is square, so it is set to
//     the long side (it closes the two ends); the two long sides are closed by the CALM BELT: inside its width players are
//     warned, and nobody passes the edge - players (and Valkyrien Skies ships) are put back inside.
//   * DAWN ISLAND: the start island gets a vanilla village, placed once, about 100 blocks from its waystone.
//   * /stodd logpose list            your recorded islands, newest first
//     /stodd logpose set <number>    point the Log Pose at one of them until you arrive
//     /stodd logpose next            back to the next island of the route
//   * /stodd route                   where you are on the route;  /stodd route info (operators): the layout
// Settings: routeWorld in config/stodd/world.toml (defaults below). The sizes come from [route].
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 61_route_world.js disabled'); return }
  let RB = S.routeBuild
  if (!RB || !S.routeNow) { console.error('[STODD] 62_poneglyphs.js failed to load - 61_route_world.js disabled'); return }
  let RW = Object.assign({
    border: true,               // set the vanilla world border to the route's length
    calmBelt: true,             // close the long sides
    calmBeltDamage: 0,          // damage per second inside the Calm Belt (0 = warnings only)
    village: true,              // place a village on the start island
    villageDistance: 100,       // how far from the island's centre
    villageType: 'auto',        // auto = by biome; or plains / desert / savanna / snowy / taiga
    villagePaths: true          // 4.0.4: put the village's streets back on the ground once it is placed (82_village_paths.js)
  }, S.cfg.routeWorld || {})
  let CompoundTag = S.J.CompoundTag
  let BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
  let Worlds = null, Brain = null
  try { Worlds = Java.loadClass('stodd.core.mc.Worlds'); Brain = Java.loadClass('stodd.core.gen.LogPoseBrain') } catch (e) { }

  function store(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_route')) pd.put('stodd_route', new CompoundTag())
    return pd.getCompound('stodd_route')
  }
  function overworldOf(p) { return RB.dimOf(p.level) === 'minecraft:overworld' }

  // ------------------------------------------------------------------ ships (Valkyrien Skies), shared with 66_laugh_fog.js
  let VS = null
  try { VS = Java.loadClass('org.valkyrienskies.mod.common.VSGameUtilsKt') } catch (e) { }
  // every loaded ship of the level as { slug, x, y, z }
  function ships(level) {
    let out = []
    if (VS == null) return out
    try {
      let all = VS.getAllShips(level)
      let it = all.iterator()
      while (it.hasNext()) {
        let sh = it.next()
        try {
          let pos = sh.getTransform().getPositionInWorld()
          let slug = sh.getSlug()
          if (slug != null) out.push({ slug: String(slug), x: Number(pos.x()), y: Number(pos.y()), z: Number(pos.z()) })
        } catch (e) { }
      }
    } catch (e) { S.log('ships ' + e) }
    return out
  }
  // moves a ship (and stops it) with Valkyrien Skies' own command; true if the command was sent
  function moveShip(server, ship, x, y, z) {
    if (!/^[A-Za-z0-9_.-]+$/.test(ship.slug)) return false
    S.run(server, 'execute in minecraft:overworld run vs teleport ' + ship.slug + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + z.toFixed(1))
    return true
  }
  S.routeShips = { list: ships, move: moveShip, present: VS != null }

  // ------------------------------------------------------------------ the border
  function setBorder(server) {
    let r = S.routeNow()
    if (r == null || RW.border === false) return
    let st = store(server)
    let size = Number(r.zMax) - Number(r.zMin), cz = Math.round((Number(r.zMax) + Number(r.zMin)) / 2)
    let key = size + '@' + cz
    if (String(st.getString('border')) === key) return
    S.run(server, 'execute in minecraft:overworld run worldborder center 0 ' + cz)
    S.run(server, 'worldborder set ' + size)
    st.putString('border', key)
    console.info('[STODD] world border: ' + size + ' blocks, centred on 0, ' + cz + ' (the long sides are the Calm Belt at x = ' + Number(r.xMin) + ' and ' + Number(r.xMax) + ')')
  }

  // ------------------------------------------------------------------ the Calm Belt
  let warned = new Map()
  function calmBelt(p, r, now) {
    let x = Number(p.getX()), z = Number(p.getZ())
    let edge = Number(r.xMax), belt = Number(r.p.calmBelt)
    let ax = Math.abs(x)
    if (ax < edge - belt) return
    let server = p.server, n = p.username, k = S.uuidOf(p)
    if (ax > edge) {
      let sx = (x < 0 ? -1 : 1) * (edge - 12)
      try { if (p.isPassenger()) p.stopRiding() } catch (e) { }
      S.run(server, 'execute in minecraft:overworld run tp ' + n + ' ' + sx.toFixed(1) + ' ' + Number(p.getY()).toFixed(1) + ' ' + z.toFixed(1))
      p.tell(Text.aqua('[Calm Belt] ').append(Text.white('The Sea Kings turn you back. There is no way through the Calm Belt.')))
      S.run(server, 'execute at ' + n + ' run playsound minecraft:entity.elder_guardian.curse master ' + n + ' ~ ~ ~ 0.7 0.6')
      return
    }
    if (now - (warned.get(k) || -9999) >= 200) {
      warned.set(k, now)
      S.run(server, 'title ' + n + ' actionbar ' + JSON.stringify({ text: 'The wind dies. This is the Calm Belt, where Sea Kings nest - turn back. (' + Math.round(edge - ax) + ' blocks to the edge)', color: 'aqua' }))
    }
    if (RW.calmBeltDamage > 0) { try { p.attack(RW.calmBeltDamage) } catch (e) { } }
  }
  function calmBeltShips(server, level, r) {
    let edge = Number(r.xMax)
    ships(level).forEach(sh => {
      if (Math.abs(sh.x) <= edge - 4) return
      moveShip(server, sh, (sh.x < 0 ? -1 : 1) * (edge - 40), sh.y, sh.z)
    })
  }

  // ------------------------------------------------------------------ Dawn Island's village
  function villageType(level, x, y, z) {
    let t = String(RW.villageType || 'auto')
    if (t !== 'auto') return t
    let id = ''
    try { id = String(level.getBiome(new BlockPos(x, y, z)).unwrapKey().get().location()) } catch (e) { }
    if (/desert|badlands/.test(id)) return 'desert'
    if (/savanna/.test(id)) return 'savanna'
    if (/snow|ice|frozen/.test(id)) return 'snowy'
    if (/taiga|grove|pine/.test(id)) return 'taiga'
    return 'plains'
  }
  // 4.0.4: /place structure fails unless every chunk the village reaches is loaded (its pieces lie within 80 blocks of its
  // centre); before, only 40 blocks round the spot were checked, and a failed command still counted as placed. A spot
  // whose chunks are not loaded yet is waited for, not counted as a try. Once placed, its streets are put back on the
  // ground (82_village_paths.js: /place lays them on the island's grass and flowers).
  let VILLAGE_REACH = 96
  function placeVillage(server, level, r) {
    let st = store(server)
    if (st.getBoolean('village') || st.getInt('villageTries') >= 6) return
    let c = RB.centreOf(level, r.start)
    let d = Math.max(60, Math.min(Number(r.start.r) * 0.55, RW.villageDistance))
    let spots = RB.ringSpots(c.x, c.z, Math.round(d), Math.round(d) + 8, st.getInt('villageTries') * 3 + 1)
    let looked = false, failed = 0
    for (let i = 0; i < spots.length && failed < 3; i++) {
      let s = spots[i]
      if (!RB.chunksLoaded(level, s.x - VILLAGE_REACH, s.z - VILLAGE_REACH, s.x + VILLAGE_REACH, s.z + VILLAGE_REACH)) continue
      looked = true
      let g = RB.groundOf(level, s.x - 12, s.z - 12, s.x + 12, s.z + 12, 6, null)
      if (!g.ok || g.slope > 8) continue
      let type = villageType(level, s.x, g.base, s.z)
      let cmd = 'execute in minecraft:overworld run place structure minecraft:village_' + type + ' ' + s.x + ' ' + (g.base + 1) + ' ' + s.z
      let res = 1
      try { res = server.runCommandSilent(cmd) } catch (e) { S.log('command failed: ' + cmd + ' ' + e); res = 0 }
      if (typeof res === 'number' && res <= 0) { S.log('village: ' + cmd + ' placed nothing'); failed++; continue }
      st.putBoolean('village', true); st.putInt('vx', s.x); st.putInt('vz', s.z)
      console.info('[STODD] ' + String(r.start.name) + ': village (' + type + ') placed at ' + s.x + ', ' + s.z)
      if (RW.villagePaths !== false && S.villagePathsRepair) {
        server.scheduleInTicks(5, () => { try { S.villagePathsRepair(level, s.x, s.z, null, true) } catch (e) { S.log('village streets ' + e) } })
      }
      return
    }
    if (looked) st.putInt('villageTries', st.getInt('villageTries') + 1)
  }

  let tick = 0
  ServerEvents.loaded(event => { event.server.scheduleInTicks(100, () => { try { setBorder(event.server) } catch (e) { console.error('[STODD] border: ' + e) } }) })
  ServerEvents.tick(event => {
    tick++
    if (tick % 20 !== 7) return
    try {
      let r = S.routeNow()
      if (r == null) return
      let server = event.server, level = RB.overworld(server)
      if (level == null) return
      if (tick % 200 === 7) setBorder(server)
      let now = RB.gameTime(level)
      let players = RB.playersIn(level)
      if (RW.calmBelt !== false) {
        players.forEach(p => { try { calmBelt(p, r, now) } catch (e) { S.log('calm belt ' + e) } })
        if (tick % 100 === 7 && players.length > 0) calmBeltShips(server, level, r)
      }
      if (RW.village !== false && tick % 100 === 47 && !store(server).getBoolean('village')) {
        let near = players.some(p => RB.hd(Number(p.getX()), Number(p.getZ()), Number(r.start.x), Number(r.start.z)) < 200)
        if (near) placeVillage(server, level, r)
      }
    } catch (e) { S.log('route world ' + e) }
  })

  // ------------------------------------------------------------------ Log Pose commands
  function brainOf(level) {
    try { let T = Worlds.of(level); return new Brain(T.rules, T.index, Worlds.seed(level), 4) } catch (e) { return null }
  }
  // recorded islands, newest first: [{ key, name, kind, x, z }]
  function recorded(p) {
    let out = []
    let lp = S.poseData(p)
    let b = brainOf(p.level)
    try {
      let lt = lp.getList('Seen', 8)
      for (let i = lt.size() - 1; i >= 0; i--) {
        let key = String(lt.getString(i))
        if (key === '' || key.charAt(0) === '@') continue
        let d = null
        try { d = b == null ? null : b.describe(key) } catch (e) { }
        if (d != null) out.push({ key: key, name: String(d[1]), kind: String(d[2]), x: Number(d[4]), z: Number(d[5]) })
        else {
          let m = /(-?\d+),(-?\d+)$/.exec(key)
          out.push({ key: key, name: 'an island', kind: '?', x: m ? Number(m[1]) : 0, z: m ? Number(m[2]) : 0 })
        }
      }
    } catch (e) { S.log('logpose list ' + e) }
    return out
  }
  S.logPoseRecorded = recorded
  function listCmd(src, p) {
    let list = recorded(p)
    src.sendSystemMessage(Text.gold('==== Log Pose: recorded islands (' + list.length + ') ===='))
    if (list.length === 0) { src.sendSystemMessage(Text.gray('None yet. Stand on an island for 30 seconds, or 3 seconds at its waystone.')); return 1 }
    let lock = String(S.poseData(p).getString('Lock'))
    let px = Number(p.getX()), pz = Number(p.getZ())
    list.slice(0, 40).forEach((e, i) => {
      let line = Text.gray((i + 1) + '. ').append(Text.yellow(e.name)).append(Text.gray(' (' + e.kind + ')  ' + Math.round(RB.hd(px, pz, e.x, e.z)) + ' blocks ' + RB.compass(px, pz, e.x, e.z)))
      if (e.key === lock) line = line.append(Text.green('  <- set'))
      try { line = line.clickRunCommand('/stodd logpose set ' + (i + 1)).hover(Text.gray('Click to point your Log Pose here')) } catch (x) { }
      src.sendSystemMessage(line)
    })
    if (list.length > 40) src.sendSystemMessage(Text.gray('... and ' + (list.length - 40) + ' older ones (set works with their numbers too)'))
    src.sendSystemMessage(Text.gray('/stodd logpose set <number>   /stodd logpose next'))
    return 1
  }
  function setCmd(src, p, n) {
    let list = recorded(p)
    let e = list[n - 1]
    if (e == null) { src.sendSystemMessage(Text.red('No recorded island number ' + n + '. /stodd logpose list shows them.')); return 0 }
    S.poseData(p).putString('Lock', e.key)
    src.sendSystemMessage(Text.gold('[Log Pose] ').append(Text.white('Set on ')).append(Text.yellow(e.name)).append(Text.white(' until you arrive. /stodd logpose next goes back to the next island.')))
    S.run(p.server, 'execute at ' + p.username + ' run playsound minecraft:block.note_block.chime master ' + p.username + ' ~ ~ ~ 0.7 1.2')
    return 1
  }
  function routeCmd(src, p) {
    let r = S.routeNow()
    if (r == null) { src.sendSystemMessage(Text.red('This world has no route (it was made before STODD Core 3.8).')); return 0 }
    let px = Number(p.getX()), pz = Number(p.getZ())
    let n = r.nodeAt(px, pz)
    let near = n != null ? n : r.nearest(px, pz)
    let roads = S.roadsOf ? S.roadsOf(p).length : 0
    src.sendSystemMessage(Text.gold('==== The route ===='))
    let where = String(near.kindName())
    let label = Number(near.chain) >= 0 ? 'chain ' + (Number(near.chain) + 1) + ', island ' + (Number(near.index) + 1) + ' of ' + Number(r.chainLength(near.chain)) : (near.name != null ? String(near.name) : where)
    let lvl = S.islandLevelOfNode ? S.islandLevelOfNode(near) : null
    src.sendSystemMessage(Text.gray(n != null ? 'You are on: ' : 'Nearest island: ').append(Text.white(label)).append(Text.gray('  (' + Math.round((S.nodeProgress ? S.nodeProgress(near) : Number(near.depth)) * 100) + '% of the way to ' + String(r.fake.name) + (lvl != null ? ', island level ' + lvl : '') + ')')))
    src.sendSystemMessage(Text.gray('Islands recorded: ').append(Text.white(String(recorded(p).length))).append(Text.gray('   Road Poneglyphs read: ')).append(Text.white(roads + '/' + Number(r.roads.length))))
    if (S.routeShowMine) { try { S.routeShowMine(src, p) } catch (e) { S.log('route show ' + e) } }   // 4.0: your route (77_routes.js)
    return 1
  }
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let IntArg = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
    event.register(Commands.literal('stodd').then(Commands.literal('logpose')
      .then(Commands.literal('list').executes(ctx => listCmd(ctx.source, ctx.source.getPlayerOrException())))
      .then(Commands.literal('set').then(Commands.argument('number', IntArg.integer(1)).executes(ctx => setCmd(ctx.source, ctx.source.getPlayerOrException(), IntArg.getInteger(ctx, 'number')))))
      .then(Commands.literal('next').executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        S.poseData(p).putString('Lock', '')
        ctx.source.sendSystemMessage(Text.gold('[Log Pose] ').append(Text.white('Back on the next island of the route.')))
        return 1
      }))))
    event.register(Commands.literal('stodd').then(Commands.literal('route')
      .executes(ctx => routeCmd(ctx.source, ctx.source.getPlayerOrException()))
      .then(Commands.literal('info').requires(src => src.hasPermission(2)).executes(ctx => {
        let r = S.routeNow(), src = ctx.source
        if (r == null) { src.sendSystemMessage(Text.red('This world has no route.')); return 0 }
        src.sendSystemMessage(Text.white(String(r.summary())))
        // 4.0.3: woven or straight chains (route.style; a new world weaves, an older one keeps its straight lanes)
        try {
          let RW = Java.loadClass('stodd.core.gen.RouteWeave')
          src.sendSystemMessage(Text.gray('Chains: ' + String(RW.summary(r)) + ' - ' + String(RW.status())))
        } catch (e) { }
        src.sendSystemMessage(Text.gray(String(r.fake.name) + ': ' + Number(r.fake.bx()) + ', ' + Number(r.fake.bz()) + '   ' + String(r.laugh.name) + ': ' + Number(r.laugh.bx()) + ', ' + Number(r.laugh.bz()) +
          (r.vihitor != null ? '   Vihitor: ' + Number(r.vihitor.bx()) + ', ' + Number(r.vihitor.bz()) : '')))
        let st = store(src.getServer())
        src.sendSystemMessage(Text.gray('Village: ' + (st.getBoolean('village') ? st.getInt('vx') + ', ' + st.getInt('vz') : 'not placed yet') + '   Ships (Valkyrien Skies): ' + (VS != null ? 'handled' : 'mod not found')))
        return 1
      }))))
  })
  S.routeWorldTest = { calmBelt: calmBelt, setBorder: setBorder, recorded: recorded, setCmd: setCmd, placeVillage: placeVillage }
})()
