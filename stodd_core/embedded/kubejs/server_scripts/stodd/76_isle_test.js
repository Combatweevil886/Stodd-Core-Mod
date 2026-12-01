// priority: 340
// TEST COMMANDS FOR THE DIMENSION ISLES (STODD Core 3.14.2) - operators only, under /stodd test:
//   /stodd test isles                  the dimension isles of this world (Nether, Ender, Twilight, Twilight Wilds, Aether,
//                                      Blighted, Distortion): how many the route has, the nearest of each - click to go -
//                                      and whether the island biome layer and the ground swap are on
//   /stodd test isles <type>           the nearest islands of one type (any island type); click one to go there
//   /stodd test tp isle <type> [n]     to the nearest (or the n-th nearest) island of that type, set down on its land; the
//                                      island you stand on is skipped, so the same command takes you on to the next one
//   /stodd test isle                   the island under you: its type as the world generator made it, the biome and the
//                                      block under your feet, and whether they are the dimension's own
// The islands come from the world generator itself (the route, and each island's type as the island biome layer asks for
// it), so they are listed whether or not anyone has been there. Nothing here builds or changes anything but where you are.
(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 76_isle_test.js disabled'); return }
  let RB = S.routeBuild
  if (!RB || !S.routeNow) { console.error('[STODD] 62_poneglyphs.js failed to load - 76_isle_test.js disabled'); return }
  let C = S.cfg
  let Worlds = null, WR = null, IB = null, IBS = null, IG = null
  try {
    Worlds = Java.loadClass('stodd.core.mc.Worlds')
    WR = Java.loadClass('stodd.core.gen.WorldRules')
    IB = Java.loadClass('stodd.core.gen.IslandBiomes')
  } catch (e) { console.warn('[STODD] 76_isle_test.js: the STODD Core classes are missing (' + e + ')') }
  try { IBS = Java.loadClass('stodd.core.mc.IslandBiomeSource') } catch (e) { }
  try { IG = Java.loadClass('stodd.core.mc.IslandGround') } catch (e) { }
  let SHOW = 8

  // ------------------------------------------------------------------ helpers
  function say(src, t) { src.sendSystemMessage(t) }
  function head(src, t) { say(src, Text.gold('==== ' + t + ' ====')) }
  function click(line, command, tip) {
    try { return line.clickRunCommand(command).hover(Text.gray(tip || command)) } catch (e) { return line }
  }
  function coloured(s, color) {
    try { return Text.of(s).color(color) } catch (e) { return Text.yellow(s) }
  }
  // every island type the scripts know: id -> its entry (name, colour, ...), in roll order
  function types() {
    let out = {}
    ;(C.islandThemes || []).forEach(t => { if (!t.hidden) out[t.id] = t })
    return out
  }
  function active(id) { return S.themeById ? S.themeById(id) != null : true }
  // the types with a biome list: the dimension isles
  function dimTypes() {
    let out = []
    try { let it = IB.lists().keySet().iterator(); while (it.hasNext()) out.push(String(it.next())) } catch (e) { }
    return out
  }
  function listOf(type) {
    // a biome may come several times (its weight): each once here
    try { let l = IB.listOf(type); if (l == null) return null; let out = []; for (let i = 0; i < l.size(); i++) { let b = String(l.get(i)); if (out.indexOf(b) < 0) out.push(b) } return out } catch (e) { return null }
  }
  function where(isl) { return isl.sky ? 'floating' : (isl.deep ? 'sunken, under a dome' : 'on the ground') }

  // ------------------------------------------------------------------ the islands, as the world generator made them
  let memo = { key: null, list: null }
  // [{ key, type, x, z, px, pz, r, sky, deep, n }] - one per island of the route; null without a route or the Java side
  function islands(level) {
    if (Worlds == null || WR == null || IB == null) return null
    let r = S.routeNow()
    if (r == null) return null
    let T = Worlds.of(level)
    let sf = T == null ? null : T.skyField
    if (sf == null) return null
    let wr = WR.get()
    let seed = WR.scriptSeed(sf.seed)
    let key = String(sf.seed) + '/' + Number(r.size()) + '/' + String(wr)
    if (memo.key === key && memo.list != null) return memo.list
    let raw = sf.rawIslands(), seen = {}, list = []
    let size = Number(r.size())
    for (let i = 0; i < size; i++) {
      let n = r.node(i), isl = null
      try { isl = raw.islandAt(n.bx(), n.bz()) } catch (e) { }
      if (isl == null) continue
      let k = String(isl.key())
      if (seen[k]) continue
      seen[k] = true
      let th = null
      try { th = wr.themeAt(isl.cx, isl.cz, seed) } catch (e) { }
      list.push({ key: k, type: th == null ? '?' : String(th.id), x: Number(isl.cx), z: Number(isl.cz), px: Number(isl.peakX), pz: Number(isl.peakZ),
        r: Number(isl.radius), sky: !!sf.isLifted(isl), deep: !!sf.isSunk(isl), n: n })
    }
    memo.key = key
    memo.list = list
    return list
  }
  function noIslands(src) {
    say(src, Text.red('No route to read: this world was made before STODD Core 3.8, the overworld has not been generated yet, or the STODD Core classes are missing.'))
    return 0
  }
  function nameOf(level, isl) {
    if (isl.name != null) return isl.name
    let nm = null
    try { let i = S.routeInfo ? S.routeInfo(level, isl.n) : null; if (i != null) nm = i.name } catch (e) { }
    isl.name = nm || ('the island at ' + isl.x + ', ' + isl.z)
    return isl.name
  }
  // the islands of one type, nearest to (x, z) first
  function ofType(list, type, x, z) {
    return list.filter(i => i.type === type).map(i => ({ i: i, d: RB.hd(x, z, i.x, i.z) })).sort((a, b) => a.d - b.d)
  }
  function onIt(isl, x, z) { return RB.hd(x, z, isl.x, isl.z) <= isl.r }
  function statusOf(J) { try { return J == null ? 'unknown (the class is missing)' : String(J.status()) } catch (e) { return 'unknown (' + e + ')' } }
  function layerInPlace(level) {
    try { return !!IBS.isIslandSource(level.getChunkSource().getGenerator().getBiomeSource()) } catch (e) { return null }
  }

  // ------------------------------------------------------------------ teleporting (as /stodd test tp does)
  function tpOver(p, x, z, sky) {
    let n = p.username, server = p.server
    let bx = Math.round(x), bz = Math.round(z)
    S.run(server, 'execute in minecraft:overworld run tp ' + n + ' ' + bx + ' ' + (sky ? 318 : 200) + ' ' + bz)
    S.run(server, 'effect give ' + n + ' minecraft:slow_falling 90 0 true')
    S.run(server, 'effect give ' + n + ' minecraft:resistance 20 4 true')
    server.scheduleInTicks(40, () => {
      try { S.run(server, 'execute in minecraft:overworld run spreadplayers ' + bx + ' ' + bz + ' 0 6 false ' + n) } catch (e) { }
    })
  }

  // ------------------------------------------------------------------ the commands
  function summaryCmd(src, p) {
    let list = islands(p.level)
    if (list == null) return noIslands(src)
    let x = Number(p.getX()), z = Number(p.getZ()), T = types()
    head(src, 'Dimension isles of this world')
    let inPlace = layerInPlace(p.level)
    say(src, Text.gray('Island biome layer: ').append(inPlace === false ? Text.red('NOT in place - ') : Text.white('')).append(Text.white(statusOf(IBS))))
    say(src, Text.gray('Ground swap: ').append(Text.white(statusOf(IG))))
    let dims = dimTypes()
    if (dims.length === 0) say(src, Text.red('No island type has a biome list (config/stodd/content/islands): there are no dimension isles.'))
    dims.forEach(type => {
      let t = T[type], label = t != null ? String(t.name) : type
      let all = ofType(list, type, x, z)
      if (!active(type)) {
        say(src, coloured(label, t ? t.color : 'white').append(Text.gray('  switched off' + (t && t.mods ? ' (its mod is not installed)' : '') + ' - none in this world')))
        return
      }
      if (all.length === 0) { say(src, coloured(label, t ? t.color : 'white').append(Text.red('  none on this route'))); return }
      let fl = all.filter(e => e.i.sky).length
      let near = all[0].i
      let line = coloured(label, t ? t.color : 'white').append(Text.gray('  ' + all.length + ' on the route' + (fl > 0 ? ' (' + fl + ' floating)' : '') + ', nearest: '))
        .append(Text.white(nameOf(p.level, near) + '  ' + near.x + ', ' + near.z)).append(Text.gray('  ' + Math.round(all[0].d) + ' blocks ' + RB.compass(x, z, near.x, near.z)))
      say(src, click(line, '/stodd test tp isle ' + type, 'Click: /stodd test tp isle ' + type))
    })
    say(src, Text.gray('/stodd test isles <type> lists more; /stodd test tp isle <type> [n] goes there; /stodd test isle checks the ground under you.'))
    return 1
  }
  function listCmd(src, p, type) {
    let list = islands(p.level)
    if (list == null) return noIslands(src)
    let x = Number(p.getX()), z = Number(p.getZ()), t = types()[type]
    let all = ofType(list, type, x, z)
    head(src, 'Nearest ' + (t != null ? t.name : type) + ' islands (' + all.length + ' on the route)')
    if (all.length === 0) {
      say(src, Text.gray(active(type) ? 'None on this route.' : 'This type is switched off in this pack' + (t && t.mods ? ' (its mod is not installed)' : '') + '.'))
      return 0
    }
    all.slice(0, SHOW).forEach((e, k) => {
      let i = e.i
      let line = Text.gray((k + 1) + '. ').append(Text.yellow(nameOf(p.level, i))).append(Text.white('  ' + i.x + ', ' + i.z))
        .append(Text.gray('  ' + Math.round(e.d) + ' blocks ' + RB.compass(x, z, i.x, i.z) + ', ' + where(i) + ', about ' + i.r + ' blocks across the middle' + (onIt(i, x, z) ? '  (you are on it)' : '')))
      say(src, click(line, '/stodd test tp isle ' + type + ' ' + (k + 1), 'Click to go there'))
    })
    return 1
  }
  function tpCmd(src, p, type, nth) {
    let list = islands(p.level)
    if (list == null) return noIslands(src)
    let x = Number(p.getX()), z = Number(p.getZ()), t = types()[type]
    let all = ofType(list, type, x, z)
    let skipped = false
    // the island you stand on is not where you want to go (unless you asked for it by its number in the list)
    if (nth == null && all.length > 0 && onIt(all[0].i, x, z)) { all = all.slice(1); skipped = true }
    let k = Math.max(1, Math.floor(nth == null ? 1 : nth))
    if (all.length < k) {
      say(src, Text.red(all.length === 0 ? 'No ' + (t != null ? t.name : type) + ' on this route' + (skipped ? ' but the one you are on' : '') + (active(type) ? '.' : ' (the type is switched off in this pack).')
        : 'There are only ' + all.length + ' ' + (t != null ? t.name : type) + ' islands on this route.'))
      return 0
    }
    let i = all[k - 1].i
    tpOver(p, i.px, i.pz, i.sky)
    say(src, Text.green('[Test] ').append(Text.white((t != null ? t.name : type) + ': ' + nameOf(p.level, i) + ' at ' + i.x + ', ' + i.z + ', ' + where(i) + ' (' + Math.round(all[k - 1].d) + ' blocks).'))
      .append(Text.gray((skipped ? ' Skipped the one you are on.' : '') + (i.sky ? ' You are set down on top of it.' : (i.deep ? ' Its dome is under the sea below you.' : ' You are set down on its highest ground.')) +
        ' /stodd test isle checks the biome and ground there.')))
    return 1
  }
  function biomeAt(level, p) {
    try { return String(level.getBiome(p.blockPosition()).unwrapKey().get().location()) } catch (e) { return null }
  }
  function strip(b) { let s = String(b), i = s.indexOf('['); return i < 0 ? s : s.substring(0, i) }
  // the first solid block at or under the player's feet (plants, snow layers and the like are stepped through)
  function groundUnder(level, p) {
    let x = Math.floor(Number(p.getX())), y = Math.floor(Number(p.getY())), z = Math.floor(Number(p.getZ()))
    for (let k = 0; k < 8; k++) {
      let b = null
      try { b = level.getBlock(x, y - k, z) } catch (e) { return null }
      let st = null
      try { st = b.getBlockState() } catch (e) { }
      let air = false, solid = true
      try { air = !!st.isAir() } catch (e) { air = /(^|:)(air|cave_air|void_air)$/.test(String(b.id)) }
      if (air) continue
      try { solid = !!st.isSolid() } catch (e) { }
      if (solid) return { id: String(b.id), y: y - k }
    }
    return null
  }
  function hereCmd(src, p) {
    let level = p.level
    if (String(level.dimension).indexOf('minecraft:overworld') < 0) { say(src, Text.yellow('The islands are in the overworld; you are in ' + String(level.dimension) + '.')); return 0 }
    if (Worlds == null || WR == null || IB == null) return noIslands(src)
    let x = Math.floor(Number(p.getX())), z = Math.floor(Number(p.getZ()))
    let T = null
    try { T = Worlds.of(level) } catch (e) { }
    let sf = T == null ? null : T.skyField
    if (sf == null) return noIslands(src)
    let isl = null
    try { isl = sf.rawIslands().islandAt(x, z) } catch (e) { }
    let type = null, tt = null
    head(src, 'The island under you')
    if (isl == null) say(src, Text.gray('No island at ' + x + ', ' + z + ': you are at sea.'))
    else {
      let th = null
      try { th = WR.get().themeAt(isl.cx, isl.cz, WR.scriptSeed(sf.seed)) } catch (e) { }
      type = th == null ? null : String(th.id)
      tt = type != null ? types()[type] : null
      let lifted = !!sf.isLifted(isl), sunk = !!sf.isSunk(isl)
      say(src, coloured(tt != null ? String(tt.name) : (type || '?'), tt ? tt.color : 'white').append(Text.gray('  (' + type + ')  ' + (lifted ? 'floating' : (sunk ? 'sunken, under a dome' : 'on the ground')) +
        ', centre ' + Number(isl.cx) + ', ' + Number(isl.cz) + ', about ' + Number(isl.radius) + ' blocks across the middle')))
    }
    let list = type != null ? listOf(type) : null
    let biome = biomeAt(level, p)
    if (list != null) {
      let ok = biome != null && list.indexOf(biome) >= 0
      say(src, Text.gray('Biome here: ').append(Text.white(biome || '?')).append(ok ? Text.green('  - one of this isle\'s ' + list.length + ' biomes')
        : Text.red(biome == null ? '' : '  - NOT one of this isle\'s biomes (the sea round it keeps its own; on its land this means the island biome layer is off, or the chunk is older than 3.12)')))
    } else say(src, Text.gray('Biome here: ').append(Text.white(biome || '?')).append(Text.gray(type != null ? '  (this type has no biome list: its biomes come from its climate)' : '')))
    // the ground: is it the dimension's own block (the ground swap, stodd_core:island_ground)?
    let g = null
    try { g = biome != null ? IB.groundByBiome().get(biome) : null } catch (e) { }
    let under = groundUnder(level, p)
    if (g != null) {
      let want = {}, plain = {}
      let it = g.entrySet().iterator()
      while (it.hasNext()) {
        let en = it.next(), k = String(en.getKey())
        if (k === 'depth') continue
        want[strip(en.getValue())] = true
        plain[k] = strip(en.getValue())
      }
      let verdict = under == null ? Text.gray('  (nothing solid under you)')
        : want[under.id] ? Text.green('  - the dimension\'s own ground')
        : plain[under.id] ? Text.red('  - still vanilla: it should be ' + plain[under.id] + ' (the ground swap is off, or this chunk was made before 3.14)')
        : Text.gray('  - not one of the blocks the ground swap changes (it swaps ' + Object.keys(plain).join(', ') + ')')
      say(src, Text.gray('Under your feet: ').append(Text.white(under != null ? under.id + ' (y ' + under.y + ')' : '?')).append(verdict))
    } else if (under != null) say(src, Text.gray('Under your feet: ').append(Text.white(under.id)).append(Text.gray(list != null ? '  (no ground swap for this biome: its ground is vanilla)' : '')))
    if (tt != null && list != null) {
      let ns = (tt.namespaces || []).slice()
      ;(tt.hosts || []).forEach(h => { let o = S.themeById ? S.themeById(h) : null; if (o != null) (o.namespaces || []).forEach(n => ns.push(n)) })
      if (ns.length) say(src, Text.gray('Creatures of ' + ns.join(', ') + ' spawn on this isle (and on no other island).'))
    }
    let inPlace = layerInPlace(level)
    say(src, Text.gray('Island biome layer: ').append(inPlace === false ? Text.red('NOT in place - ') : Text.white('')).append(Text.white(statusOf(IBS))))
    say(src, Text.gray('Ground swap: ').append(Text.white(statusOf(IG))))
    return 1
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let IntArg = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
    let P = ctx => ctx.source.getPlayerOrException()
    let isles = Commands.literal('isles').executes(ctx => summaryCmd(ctx.source, P(ctx)))
    let tpIsle = Commands.literal('isle')
    Object.keys(types()).forEach(type => {
      isles = isles.then(Commands.literal(type).executes(ctx => listCmd(ctx.source, P(ctx), type)))
      tpIsle = tpIsle.then(Commands.literal(type).executes(ctx => tpCmd(ctx.source, P(ctx), type, null))
        .then(Commands.argument('n', IntArg.integer(1)).executes(ctx => tpCmd(ctx.source, P(ctx), type, IntArg.getInteger(ctx, 'n')))))
    })
    event.register(Commands.literal('stodd').then(Commands.literal('test').requires(src => src.hasPermission(2))
      .then(isles)
      .then(Commands.literal('isle').executes(ctx => hereCmd(ctx.source, P(ctx))))
      .then(Commands.literal('tp').then(tpIsle))))
  })

  S.isleTest = { islands: islands, ofType: ofType, summary: summaryCmd, list: listCmd, tp: tpCmd, here: hereCmd }
})()
