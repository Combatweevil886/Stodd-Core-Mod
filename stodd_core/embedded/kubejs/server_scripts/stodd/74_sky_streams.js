// priority: 360
// SKY ISLANDS' KNOCK-UP STREAMS (STODD Core 3.12.1)
//   Since 3.12.1 a sky island's Knock-Up Stream rises from the sea outside its cloud sea, skyIslands.streamGap blocks clear
//   of the clouds (world generation: stodd.core.gen.SkyStreams), so a big ship no longer sticks under the dense clouds.
//   The top of a stream is open air beside the cloud sea, so this script carries whoever gets there across the gap:
//   - a Valkyrien Skies ship that sails into a stream is carried up in steps with everyone on its deck, then set down on
//     the cloud sea (Laugh Tale's ships, 63_laugh_tale.js, work the same way);
//   - a player at the top (swimming, flying or in a boat) is thrown onto the clouds; a boat is moved too and remounted.
//   Streams built inside the clouds by an older version are left as they were.
// Settings (config/stodd/content/islands/sky.json, "streams"): gap, ships, players.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 74_sky_streams.js disabled'); return }
  let RB = S.routeBuild
  if (!RB) { console.error('[STODD] 62_poneglyphs.js failed to load - 74_sky_streams.js disabled'); return }
  let SK = Object.assign({ enabled: true, cloudSea: true, streamShips: true, streamPlayers: true }, S.cfg.skyIslands || {})
  if (SK.enabled === false || SK.cloudSea === false) return
  let Worlds = null, SkyStreams = null
  try {
    Worlds = Java.loadClass('stodd.core.mc.Worlds')
    SkyStreams = Java.loadClass('stodd.core.gen.SkyStreams')
  } catch (e) { console.warn('[STODD] sky streams: STODD Core\'s classes not found (' + e + ') - ships are not carried'); return }

  // the streams round x z: [{ x, z, r, y0, y1, lx, ly, lz, out }] (l = where the top sets you down on the clouds)
  function streamsNear(level, x, z, R) {
    let a = null
    try {
      let t = Worlds.of(level)
      let f = t == null ? null : t.skyField
      if (f == null) return []
      a = SkyStreams.near(f, Math.floor(x), Math.floor(z), Math.max(8, Math.floor(R)))
    } catch (e) { S.log('sky streams ' + e); return [] }
    let out = []
    if (a == null) return out
    for (let k = 0; k + 8 < a.length; k += 9) {
      out.push({ x: Number(a[k]), z: Number(a[k + 1]), r: Number(a[k + 2]), y0: Number(a[k + 3]), y1: Number(a[k + 4]),
        lx: Number(a[k + 5]), ly: Number(a[k + 6]), lz: Number(a[k + 7]), out: Number(a[k + 8]) === 1 })
    }
    return out
  }

  let carried = new Map()      // player -> server tick of the last carry (not twice in 3 s)
  function tickNow(server) { try { return Number(server.getTickCount()) } catch (e) { return 0 } }
  function at(x, y, z) { return x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + z.toFixed(2) }

  // ------------------------------------------------------------------ ships
  function liftShips(server, level) {
    let SH = S.routeShips
    if (SK.streamShips === false || SH == null || !SH.present) return 0
    let ships = SH.list(level)
    if (ships.length === 0) return 0
    let players = RB.playersIn(level)
    let moved = 0
    ships.forEach(sh => {
      let st = streamsNear(level, sh.x, sh.z, 32)
      for (let i = 0; i < st.length; i++) {
        let s = st[i]
        if (!s.out) continue          // an older stream inside the clouds: as before
        if (RB.hd(sh.x, sh.z, s.x, s.z) > s.r + 4 || sh.y < s.y0 - 14 || sh.y > s.y1 + 30) continue
        let nx = sh.x, ny = sh.y, nz = sh.z, top = false
        if (sh.y < s.y1 - 1) ny = Math.min(s.y1 + 3, sh.y + 6)
        else {
          // at the top: across the gap onto the clouds, a little deeper in than a player is set down
          let dx = s.lx - s.x, dz = s.lz - s.z, d = Math.max(1, Math.sqrt(dx * dx + dz * dz))
          nx = s.x + dx / d * (d + 12); nz = s.z + dz / d * (d + 12); ny = s.ly + 3
          top = true
        }
        let riders = players.filter(p => RB.hd(Number(p.getX()), Number(p.getZ()), sh.x, sh.z) <= Math.max(s.r + 6, 20) && Math.abs(Number(p.getY()) - sh.y) <= 16)
        if (!SH.move(server, sh, nx, ny, nz)) return
        moved++
        let now = tickNow(server)
        riders.forEach(p => {
          S.run(server, 'execute in minecraft:overworld run tp ' + p.username + ' ' + at(Number(p.getX()) + nx - sh.x, Number(p.getY()) + ny - sh.y + 0.2, Number(p.getZ()) + nz - sh.z))
          S.run(server, 'effect give ' + p.username + ' minecraft:slow_falling 4 0 true')
          carried.set(S.uuidOf(p), now)
          if (top) RB.title(server, p.username, { text: '' }, { text: 'The Knock-Up Stream sets your ship down on the clouds.', color: 'aqua' }, '5 50 15')
        })
        return
      }
    })
    return moved
  }

  // ------------------------------------------------------------------ players (and their boats)
  function carryOff(server, level) {
    if (SK.streamPlayers === false) return 0
    let now = tickNow(server), n = 0
    RB.playersIn(level).forEach(p => {
      let id = S.uuidOf(p)
      let last = carried.get(id)
      if (last != null && now - last < 60) return
      let px = Number(p.getX()), py = Number(p.getY()), pz = Number(p.getZ())
      let st = streamsNear(level, px, pz, 24)
      for (let i = 0; i < st.length; i++) {
        let s = st[i]
        if (!s.out) continue
        if (RB.hd(px, pz, s.x, s.z) > s.r + 2 || py < s.y1 - 3 || py > s.y1 + 14) continue
        let veh = null, vid = null
        try { if (p.isPassenger() && p.getVehicle() != null) veh = p.getVehicle() } catch (e) { }
        try {
          if (veh != null && !veh.isPlayer()) {
            let tn = String(S.typeId ? S.typeId(veh) : veh.getType())
            tn = tn.substring(Math.max(tn.lastIndexOf(':'), tn.lastIndexOf('.')) + 1)
            if (/boat|raft|canoe/i.test(tn)) vid = String(veh.getStringUUID())
          }
        } catch (e) { }
        if (veh != null && vid == null) return    // a ship's seat, a mount: not this script's business
        // the same offset from the stream's middle, so a crew does not land in one block
        let ox = Math.max(-2, Math.min(2, px - s.x)), oz = Math.max(-2, Math.min(2, pz - s.z))
        let to = at(s.lx + ox, s.ly + 1, s.lz + oz)
        let who = p.username
        if (vid != null) {
          S.run(server, 'ride ' + who + ' dismount')
          S.run(server, 'execute in minecraft:overworld run tp ' + vid + ' ' + to)
          S.run(server, 'execute in minecraft:overworld run tp ' + who + ' ' + to)
          S.run(server, 'ride ' + who + ' mount ' + vid)
        } else {
          S.run(server, 'execute in minecraft:overworld run tp ' + who + ' ' + to)
        }
        S.run(server, 'effect give ' + who + ' minecraft:slow_falling 5 0 true')
        carried.set(id, now)
        n++
        RB.title(server, who, { text: '' }, { text: 'The Knock-Up Stream throws you onto the clouds.', color: 'aqua' }, '5 40 15')
        return
      }
    })
    return n
  }

  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 10 !== 3) return
    let level = null
    try { level = RB.overworld(event.server) } catch (e) { }
    if (level == null) return
    try { liftShips(event.server, level) } catch (e) { S.log('sky stream ships ' + e) }
    try { carryOff(event.server, level) } catch (e) { S.log('sky stream players ' + e) }
  })

  // ------------------------------------------------------------------ /stodd test sky (operators): what the world generator
  // puts round you - the lifted island, its cloud sea, its streams and where their tops set you down, the sunken dome
  function skyCmd(src, p) {
    let say = t => src.sendSystemMessage(t)
    let level = p.level, x = Math.floor(Number(p.getX())), z = Math.floor(Number(p.getZ()))
    let f = null
    try { let t = Worlds.of(level); f = t == null ? null : t.skyField } catch (e) { }
    if (f == null) { say(Text.red('[Sky] No sky-island field in this dimension (STODD Core\'s overworld noise is not in use here).')); return 0 }
    let isl = null
    try {
      let list = f.liftedNear(x - 400, z - 400, x + 400, z + 400)
      let best = null, bd = 1e9
      for (let i = 0; i < list.size(); i++) { let q = list.get(i), d = Math.hypot(Number(q.cx) - x, Number(q.cz) - z); if (d < bd) { bd = d; best = q } }
      isl = best
    } catch (e) { say(Text.red('[Sky] ' + e)) }
    if (isl == null) say(Text.gray('[Sky] No lifted island within 400 blocks.'))
    else {
      let top = -1, land = -1
      try { top = Number(f.cloudTop(isl)); land = Math.round(Number(f.distanceToLand(isl, x, z))) } catch (e) { }
      say(Text.aqua('[Sky] Lifted island at ' + isl.cx + ' ' + isl.cz + ' (radius ' + isl.radius + '), cloud sea top y ' + top + '; you are ' + land + ' blocks from its land.'))
      let cc = null
      try { cc = f.cloudCell(x, z, 1) } catch (e) { }
      say(Text.white('  Cloud sea here: ' + (cc == null || Number(cc.topAt(0)) <= 0 ? 'none' : 'top at y ' + cc.topAt(0) + ' (' + cc.yMin + '-' + cc.yMax + ')')))
      let st = streamsNear(level, Number(isl.cx), Number(isl.cz), Number(isl.radius) * 3 + 300)
      if (st.length === 0) say(Text.white('  No Knock-Up Stream.'))
      st.forEach(s => say(Text.white('  Stream at ' + s.x + ' ' + s.z + ' (radius ' + s.r + ', y ' + s.y0 + '-' + s.y1 + '), ' + Math.round(RB.hd(x, z, s.x, s.z)) + ' blocks away, ' +
        (s.out ? 'outside the clouds; its top sets you down at ' + s.lx + ' ' + s.ly + ' ' + s.lz : 'inside the clouds (an older one)'))))
    }
    try {
      let d = f.domeAt(x, z)
      if (d != null) say(Text.darkAqua('[Sky] You are under a sunken island\'s bubble dome (its coast at y ' + Math.round(Number(d.coast)) + ').'))
    } catch (e) { }
    return 1
  }
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal('test').requires(src => src.hasPermission(2))
      .then(Commands.literal('sky').executes(ctx => skyCmd(ctx.source, ctx.source.getPlayerOrException())))))
  })

  S.skyStreamsNear = streamsNear
  S.skyStreamsTest = { liftShips: liftShips, carryOff: carryOff, near: streamsNear, carried: carried }
})()
