// WAYSTONE PLAZAS (STODD Core 3.8.1)
//   The central waystone of every island stands on a small plaza in the island's own style: a paved octagon with a
//   border, four lamp posts and a little foundation under it. Built once, the first time a player comes near the
//   waystone (never while someone stands on the spot). City islands already have their plaza and are left alone.
//   The island's Poneglyph (62_poneglyphs.js) then stands right beside the plaza.
//   /stodd plaza          operators: build the plaza of the nearest island waystone now
// Settings: waystonePlaza in config/stodd/world.toml (defaults below).
(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 69_waystone_plaza.js disabled'); return }
  let WP = Object.assign({
    enabled: true,
    range: 72,          // a plaza is built once a player is this close to its waystone
    radius: 5,          // half the plaza's width (an octagon)
    maxCentreOffset: 48, // only waystones this close to their island's centre count as the island's waystone
    tidyMargin: 4       // 3.9.2: the ground this far round the plaza is blended in, loose leaves cleared (0 = off)
  }, S.cfg.waystonePlaza || {})
  if (WP.enabled === false) return
  let RB = S.routeBuild
  let CompoundTag = S.J.CompoundTag
  let Worlds = null, Brain = null
  try { Worlds = Java.loadClass('stodd.core.mc.Worlds'); Brain = Java.loadClass('stodd.core.gen.LogPoseBrain') } catch (e) { }

  let PAL = {
    one_piece:      { floor: 'smooth_sandstone', ring: 'cut_sandstone', post: 'dark_oak_log[axis=y]', cap: 'dark_oak_slab[type=bottom]', light: 'lantern', base: 'sandstone' },
    jujutsu:        { floor: 'polished_blackstone_bricks', ring: 'blackstone', post: 'crimson_stem[axis=y]', cap: 'red_nether_brick_slab[type=bottom]', light: 'soul_lantern', base: 'blackstone' },
    cyberpunk:      { floor: 'polished_deepslate', ring: 'deepslate_tiles', post: 'polished_blackstone_wall', cap: 'magenta_stained_glass', light: 'sea_lantern', base: 'deepslate' },
    arcane:         { floor: 'calcite', ring: 'amethyst_block', post: 'purpur_pillar[axis=y]', cap: 'purpur_slab[type=bottom]', light: 'end_rod[facing=up]', base: 'calcite' },
    wild:           { floor: 'mossy_stone_bricks', ring: 'stone_bricks', post: 'oak_log[axis=y]', cap: 'oak_slab[type=bottom]', light: 'lantern', base: 'cobblestone' },
    ember:          { floor: 'polished_basalt[axis=y]', ring: 'blackstone', post: 'basalt[axis=y]', cap: 'blackstone_slab[type=bottom]', light: 'shroomlight', base: 'blackstone' },
    sakura:         { floor: 'cherry_planks', ring: 'stripped_cherry_wood[axis=y]', post: 'cherry_log[axis=y]', cap: 'cherry_slab[type=bottom]', light: 'lantern', base: 'stone' },
    ruins:          { floor: 'mossy_cobblestone', ring: 'cracked_stone_bricks', post: 'chiseled_stone_bricks', cap: 'mossy_stone_brick_slab[type=bottom]', light: 'lantern', base: 'cobblestone' },
    crystal:        { floor: 'calcite', ring: 'smooth_basalt', post: 'amethyst_block', cap: 'calcite', light: 'end_rod[facing=up]', base: 'calcite' },
    skull:          { floor: 'bone_block[axis=y]', ring: 'polished_blackstone', post: 'bone_block[axis=y]', cap: 'polished_blackstone_slab[type=bottom]', light: 'soul_lantern', base: 'blackstone' },
    sky:            { floor: 'calcite', ring: 'smooth_quartz', post: 'quartz_pillar[axis=y]', cap: 'quartz_slab[type=bottom]', light: 'end_rod[facing=up]', base: 'calcite' },
    'default':      { floor: 'polished_andesite', ring: 'stone_bricks', post: 'stone_brick_wall', cap: 'stone_brick_slab[type=bottom]', light: 'lantern', base: 'cobblestone' }
  }

  function store(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_wplaza')) pd.put('stodd_wplaza', new CompoundTag())
    return pd.getCompound('stodd_wplaza')
  }
  function run(server, cmd) { S.run(server, 'execute in minecraft:overworld run ' + cmd) }

  // the island a waystone belongs to: { theme, sky, city, centreDist } or null (a player's own waystone, out at sea...)
  function islandOf(level, x, y, z) {
    if (Worlds == null || Brain == null) return null
    try {
      let T = Worlds.of(level), seed = Worlds.seed(level)
      let b = new Brain(T.rules, T.index, seed, 4)
      let i = b.here(x + 0.5, y + 0.5, z + 0.5)
      if (i == null) return null
      let d = Math.hypot(Number(i.x) - x, Number(i.z) - z)
      let city = false
      try { city = T.rules.cityStyleAt(x, z, seed) != null } catch (e) { }
      let theme = 'default'
      if (i.sky) theme = 'sky'
      else { try { theme = String(T.rules.themeAt(x, z, seed).id) } catch (e) { } }
      return { theme: theme, sky: !!i.sky, city: city, centreDist: d, name: String(i.name) }
    } catch (e) { S.log('plaza island ' + e); return null }
  }

  function build(level, w, isl) {
    let server = level.getServer()
    let x = w[0], y = w[2], z = w[1]
    let R = Math.max(3, Math.min(8, Math.round(WP.radius || 5)))
    let P = PAL[isl.theme] || PAL['default']
    let fy = y - 1
    for (let dx = -R; dx <= R; dx++) {
      // one column strip at a time: the floor (octagon), foundation under it, air over it (the waystone's own column kept)
      let span = R
      while (Math.abs(dx) + span > R + Math.floor(R / 2) + 1) span--
      let z0 = z - span, z1 = z + span
      if (span < 0) continue
      run(server, 'fill ' + (x + dx) + ' ' + (fy - 4) + ' ' + z0 + ' ' + (x + dx) + ' ' + (fy - 1) + ' ' + z1 + ' minecraft:' + P.base + ' keep')
      if (dx === 0) {
        run(server, 'fill ' + x + ' ' + fy + ' ' + z0 + ' ' + x + ' ' + fy + ' ' + (z - 1) + ' minecraft:' + P.floor)
        run(server, 'fill ' + x + ' ' + fy + ' ' + (z + 1) + ' ' + x + ' ' + fy + ' ' + z1 + ' minecraft:' + P.floor)
        run(server, 'fill ' + x + ' ' + y + ' ' + z0 + ' ' + x + ' ' + (y + 4) + ' ' + (z - 1) + ' minecraft:air')
        run(server, 'fill ' + x + ' ' + y + ' ' + (z + 1) + ' ' + x + ' ' + (y + 4) + ' ' + z1 + ' minecraft:air')
      } else {
        run(server, 'fill ' + (x + dx) + ' ' + fy + ' ' + z0 + ' ' + (x + dx) + ' ' + fy + ' ' + z1 + ' minecraft:' + P.floor)
        run(server, 'fill ' + (x + dx) + ' ' + y + ' ' + z0 + ' ' + (x + dx) + ' ' + (y + 4) + ' ' + z1 + ' minecraft:air')
      }
      // the border
      run(server, 'setblock ' + (x + dx) + ' ' + fy + ' ' + z0 + ' minecraft:' + P.ring)
      run(server, 'setblock ' + (x + dx) + ' ' + fy + ' ' + z1 + ' minecraft:' + P.ring)
      if (Math.abs(dx) === R) run(server, 'fill ' + (x + dx) + ' ' + fy + ' ' + z0 + ' ' + (x + dx) + ' ' + fy + ' ' + z1 + ' minecraft:' + P.ring)
    }
    // a cross of the border stone leading to the waystone
    run(server, 'fill ' + (x - R + 1) + ' ' + fy + ' ' + z + ' ' + (x - 2) + ' ' + fy + ' ' + z + ' minecraft:' + P.ring)
    run(server, 'fill ' + (x + 2) + ' ' + fy + ' ' + z + ' ' + (x + R - 1) + ' ' + fy + ' ' + z + ' minecraft:' + P.ring)
    run(server, 'fill ' + x + ' ' + fy + ' ' + (z - R + 1) + ' ' + x + ' ' + fy + ' ' + (z - 2) + ' minecraft:' + P.ring)
    run(server, 'fill ' + x + ' ' + fy + ' ' + (z + 2) + ' ' + x + ' ' + fy + ' ' + (z + R - 1) + ' minecraft:' + P.ring)
    // four lamp posts
    let k = R - 2
    ;[[k, k], [-k, k], [k, -k], [-k, -k]].forEach(o => {
      let px = x + o[0], pz = z + o[1]
      run(server, 'fill ' + px + ' ' + y + ' ' + pz + ' ' + px + ' ' + (y + 1) + ' ' + pz + ' minecraft:' + P.post)
      run(server, 'setblock ' + px + ' ' + (y + 2) + ' ' + pz + ' minecraft:' + P.cap)
      run(server, 'setblock ' + px + ' ' + (y + 3) + ' ' + pz + ' minecraft:' + P.light)
    })
    // 3.9.2: no cut walls or bare foundation round it (62_poneglyphs.js: stodd.core.mc.Tidy)
    let tm = typeof WP.tidyMargin === 'number' ? WP.tidyMargin : 4
    if (tm > 0 && RB.tidy) RB.tidy(level, x - R, z - R, x + R, z + R, fy, tm)
    let st = store(server)
    let t = new CompoundTag()
    t.putInt('x', x); t.putInt('y', y); t.putInt('z', z); t.putString('theme', isl.theme)
    st.put(x + ',' + y + ',' + z, t)
    console.info('[STODD] waystone plaza (' + isl.theme + ') built round the waystone at ' + x + ' ' + y + ' ' + z)
    return true
  }

  // 'built' | 'skip' (not an island's waystone, or a city) | 'wait'
  function tryPlaza(level, w, force) {
    let server = level.getServer()
    let key = w[0] + ',' + w[2] + ',' + w[1]
    if (store(server).contains(key)) return 'done'
    let R = Math.max(3, Math.min(8, Math.round(WP.radius || 5)))
    if (!RB.chunksLoaded(level, w[0] - R - 1, w[1] - R - 1, w[0] + R + 1, w[1] + R + 1)) return 'wait'
    if (RB.playerNear(level, w[0] - R, w[1] - R, w[0] + R, w[1] + R, 2, w[2])) return 'wait'
    if (!/waystone/.test(RB.blockIdAt(level, w[0], w[2], w[1]))) return 'skip'
    let isl = islandOf(level, w[0], w[2], w[1])
    if (isl == null || isl.city) { store(server).putBoolean(key, false); return 'skip' }
    if (!force && isl.centreDist > (WP.maxCentreOffset || 48)) { store(server).putBoolean(key, false); return 'skip' }
    if (S.laughZone && S.laughZone(level, w[0], w[2], w[1])) { store(server).putBoolean(key, false); return 'skip' }
    // 4.0.8: one plaza to an island - a second waystone near one that has its plaza gets none
    if (!force && plazaNear(server, w[0], w[1], key, Math.max(24, WP.dupeRange || 48))) { store(server).putBoolean(key, false); return 'skip' }
    return build(level, w, isl) ? 'built' : 'wait'
  }
  S.waystonePlaza = tryPlaza
  function plazaNear(server, x, z, except, r) {
    let st = store(server), found = false
    try {
      st.getAllKeys().forEach(k => {
        if (found || String(k) === except) return
        let t = st.get(k)
        if (t == null || typeof t.getInt !== 'function' || !t.contains('x')) return     // a skipped one (false)
        let dx = Number(t.getInt('x')) - x, dz = Number(t.getInt('z')) - z
        if (dx * dx + dz * dz <= r * r) found = true
      })
    } catch (e) { }
    return found
  }

  let tick = 0, turn = 0
  ServerEvents.tick(event => {
    if (++tick % 60 !== 41) return
    if (!S.knownWaystones || !RB) return
    try {
      let server = event.server, level = RB.overworld(server)
      if (level == null) return
      let ps = RB.playersIn(level)
      if (ps.length === 0) return
      let p = ps[turn++ % ps.length]
      let px = Number(p.getX()), pz = Number(p.getZ())
      let list = S.knownWaystones(server)
      let st = store(server)
      for (let i = 0; i < list.length; i++) {
        let w = list[i]
        if (RB.hd(px, pz, w[0], w[1]) > (WP.range || 72)) continue
        if (st.contains(w[0] + ',' + w[2] + ',' + w[1])) continue
        let res = tryPlaza(level, w, false)
        if (res === 'built') return    // one plaza per turn
      }
    } catch (e) { S.log('waystone plaza ' + e) }
  })

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal('plaza').requires(src => src.hasPermission(2)).executes(ctx => {
      let p = ctx.source.getPlayerOrException(), src = ctx.source
      if (!S.knownWaystones) { src.sendSystemMessage(Text.red('Waystones is not installed.')); return 0 }
      let px = Number(p.getX()), pz = Number(p.getZ()), best = null, bd = 1e9
      S.knownWaystones(p.server).forEach(w => { let d = RB.hd(px, pz, w[0], w[1]); if (d < bd) { bd = d; best = w } })
      if (best == null || bd > 160) { src.sendSystemMessage(Text.yellow('No waystone within 160 blocks.')); return 0 }
      store(p.server).remove(best[0] + ',' + best[2] + ',' + best[1])
      let res = tryPlaza(p.level, best, true)
      src.sendSystemMessage(Text.gold('[Plaza] ').append(Text.white(res === 'built' ? 'Built round the waystone at ' + best[0] + ' ' + best[2] + ' ' + best[1] + '.' :
        res === 'wait' ? 'Not now: its chunks are not loaded or someone stands on the spot. Step back and try again.' : 'That waystone is not an island\'s waystone (or it stands in a city plaza).')))
      return 1
    })))
  })
})()
