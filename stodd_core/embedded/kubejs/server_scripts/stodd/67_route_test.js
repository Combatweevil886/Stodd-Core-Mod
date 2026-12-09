// priority: 390
// TEST COMMANDS FOR THE ROUTE (STODD Core 3.8.1) - operators only. Everything under /stodd test:
//   /stodd test                         this list
//   /stodd test map                     the key places of this world with their coordinates (click a line to go there)
//   /stodd test where                   everything about the island you stand on (or the nearest one)
//   /stodd test poneglyphs              the nearest Poneglyph islands and where their stones stand
//   /stodd test roads                   the four Road Poneglyphs: island, coordinates, built, read by you
//   /stodd test bosses [tier]           the nearest boss islands (of one tier), with their state
//   /stodd test find <word>             the nearest route islands whose kind or name holds the word (sky, sunken, city, ember...)
//   /stodd test tp <place>              start | village | raftel | laughtale | chest | ring | stream | fog | vihitor | poneglyph | next |
//                                       road <1-4> | boss [tier] | island <id> | chain <1-6> <number>
//   /stodd test read <1-4|all|none>     set which Road Poneglyphs YOU have read
//   /stodd test fog                     where you are in the fog round Laugh Tale, and whether it lets you through
//   /stodd test fogpass <on|off>        on = the fog never turns you back (to look around Laugh Tale)
//   /stodd test build                   build now whatever belongs on this island (Poneglyph, Road Poneglyph, the One Piece's chest)
//   /stodd test boss [reset]            start this island's boss fight now / let it happen again
//   /stodd test onepiece <give|reset>   a One Piece in your hand / the chest and the crown are free again
//   /stodd test king, /stodd test unking   crown yourself now / give the crown back (level, cap and title)
//   /stodd test record                  record this island in your Log Pose now;  /stodd test logpose: its raw data
//   /stodd test isles [type], /stodd test tp isle <type> [n], /stodd test isle   the dimension isles (76_isle_test.js, 3.14.2)
// Nothing here is needed to play: the same places are reached by sailing. See also /stodd locate, /stodd poneglyph,
// /stodd bosses, /stodd onepiece, /stodd vihitor locate and /stodd ryomengyo locate.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 67_route_test.js disabled'); return }
  let RB = S.routeBuild
  if (!RB || !S.routeNow) { console.error('[STODD] 62_poneglyphs.js failed to load - 67_route_test.js disabled'); return }
  let Worlds = null, Brain = null, ListTag = null, StringTag = null
  try { Worlds = Java.loadClass('stodd.core.mc.Worlds'); Brain = Java.loadClass('stodd.core.gen.LogPoseBrain') } catch (e) { }
  try { ListTag = Java.loadClass('net.minecraft.nbt.ListTag'); StringTag = Java.loadClass('net.minecraft.nbt.StringTag') } catch (e) { }
  let ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']
  let FOGPASS = 'stodd_fogpass'

  // ------------------------------------------------------------------ helpers
  function say(src, t) { src.sendSystemMessage(t) }
  function head(src, t) { say(src, Text.gold('==== ' + t + ' ====')) }
  function click(line, command, tip) {
    try { return line.clickRunCommand(command).hover(Text.gray(tip || command)) } catch (e) { return line }
  }
  function pos(p) { return { x: Number(p.getX()), y: Number(p.getY()), z: Number(p.getZ()) } }
  function route(src) {
    let r = S.routeNow()
    if (r == null) say(src, Text.red('This world has no route (it was made before STODD Core 3.8, or the overworld has not been generated yet).'))
    return r
  }
  let memo = { tools: null, brain: null }
  let infoMemo = new Map()
  function brainOf(level) {
    try {
      let T = Worlds.of(level)
      if (memo.brain == null || memo.tools !== T) { memo.tools = T; memo.brain = new Brain(T.rules, T.index, Worlds.seed(level), 4); infoMemo.clear() }
      return memo.brain
    } catch (e) { return null }
  }
  // { key, name, kind, x, z, sky, deep } of a route island as the Log Pose sees it (kind = its theme and what stands on it)
  function info(level, n) {
    let id = Number(n.id)
    if (infoMemo.has(id)) return infoMemo.get(id)
    let out = null
    let b = brainOf(level)
    if (b != null) {
      try {
        let i = b.infoOf(n)
        if (i != null) out = { key: String(i.key), name: String(i.name), kind: String(i.kind), x: Number(i.x), z: Number(i.z), sky: !!i.sky, deep: !!i.deep }
      } catch (e) { S.log('test info ' + e) }
    }
    if (out == null) { let ri = S.routeInfo(level, n); out = { key: ri.key, name: ri.name, kind: '?', x: ri.x, z: ri.z, sky: false, deep: false } }
    if (infoMemo.size > 2000) infoMemo.clear()
    infoMemo.set(id, out)
    return out
  }
  function label(n) {
    let c = Number(n.chain)
    if (c >= 0) return 'chain ' + (c + 1) + ' #' + (Number(n.index) + 1)
    return String(n.kindName())
  }
  // 3.9.2: which islands carry a Poneglyph is 62_poneglyphs.js's call (every island with a boss)
  function isStone(n, lvl) { try { return S.poneglyphKindOf ? S.poneglyphKindOf(n, lvl) === 'stone' : !!n.poneglyph } catch (e) { return false } }
  function flags(n, lvl) {
    let f = []
    if (Number(n.road) >= 0) f.push('Road Poneglyph ' + ROMAN[Number(n.road)])
    else if (isStone(n, lvl)) f.push('Poneglyph')
    if (n.vihitor && !guardOn()) f.push('Vihitor\'s temple')
    if (Number(n.road) >= 0 && S.roadGuardianOf && S.roadGuardianOf(Number(n.road)) != null) f.push('guardian ' + S.roadGuardianOf(Number(n.road)))
    if (Number(n.boss) > 0) f.push('boss tier ' + Number(n.boss))
    return f
  }
  // 3.8.3: Vihitor guards a Road Poneglyph (70_road_guardians.js) - his old sky island has no temple then
  function guardOn() { return !!(S.roadGuardianOn && S.roadGuardianOn(['vihitor'])) }
  function vihitorRoad(r) { for (let k = 0; k < Number(r.roads.length); k++) if (S.roadGuardianOf && S.roadGuardianOf(k) === 'vihitor') return r.roads[k]; return null }
  function guardState(server, k, n) {
    let g = S.roadGuardianOf ? S.roadGuardianOf(k) : null
    if (g == null) return bossState(server, n)
    return g + (S.roadGuardianLock(server, k) != null ? ' (locked)' : ' (free)')
  }
  function dist(a, n) { return RB.hd(a.x, a.z, Number(n.x), Number(n.z)) }
  // every node of the route, nearest to (x, z) first, that passes the test
  function nearestNodes(r, a, test, max) {
    let list = []
    let size = Number(r.size())
    for (let i = 0; i < size; i++) { let n = r.node(i); if (test == null || test(n)) list.push({ n: n, d: dist(a, n) }) }
    list.sort((p, q) => p.d - q.d)
    return max ? list.slice(0, max) : list
  }
  function whereLine(a, x, z) { return Math.round(RB.hd(a.x, a.z, x, z)) + ' blocks ' + RB.compass(a.x, a.z, x, z) }
  function stoneOf(server, n) { try { return S.poneglyphBuilt ? S.poneglyphBuilt(server, Number(n.id)) : null } catch (e) { return null } }
  function court(server) {
    try { let st = S.laughTaleTest.store(server); return st.getBoolean('built') ? { x: st.getInt('x'), y: st.getInt('y'), z: st.getInt('z'), st: st } : { st: st } } catch (e) { return {} }
  }
  function bossState(server, n) {
    try {
      let id = Number(n.id)
      if (S.routeBossTest.live.has(id)) return 'fighting'
      let s = String(S.routeBossTest.rec(server, id).getString('s'))
      return s === 'done' ? 'beaten' : (s === 'ring' ? 'ring built, boss due' : 'waiting')
    } catch (e) { return '?' }
  }

  // ------------------------------------------------------------------ teleporting
  // exact = { x, y, z } puts the player right there; otherwise they are put high over (x, z) with slow falling and, two seconds
  // later (the chunks are there by then), set down on the highest block near it
  function tpExact(p, x, y, z) {
    S.run(p.server, 'execute in minecraft:overworld run tp ' + p.username + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + z.toFixed(1))
  }
  function tpOver(p, x, z, sky) {
    let n = p.username, server = p.server
    let bx = Math.round(x), bz = Math.round(z)
    S.run(server, 'execute in minecraft:overworld run tp ' + n + ' ' + bx + ' ' + (sky ? 300 : 200) + ' ' + bz)
    S.run(server, 'effect give ' + n + ' minecraft:slow_falling 90 0 true')
    S.run(server, 'effect give ' + n + ' minecraft:resistance 20 4 true')
    server.scheduleInTicks(40, () => {
      try { S.run(server, 'execute in minecraft:overworld run spreadplayers ' + bx + ' ' + bz + ' 0 6 false ' + n) } catch (e) { }
    })
  }
  function tpNode(src, p, r, n, what) {
    let i = info(p.level, n)
    if (inFog(r, i.x, i.z) && !passes(p)) {
      p.addTag(FOGPASS)
      say(src, Text.gray('[Test] Fog pass switched ON for you, or the fog would send you straight back. /stodd test fogpass off ends it.'))
    }
    tpOver(p, i.x, i.z, i.sky)
    say(src, Text.green('[Test] ').append(Text.white((what ? what + ': ' : '') + i.name + ' (' + i.kind + ', ' + label(n) + ') at ' + i.x + ', ' + i.z + '.'))
      .append(Text.gray(i.deep ? ' It is a sunken island: the dome is under the sea below you.' : (i.sky ? ' A sky island: you are set down on top of it.' : ''))))
    return 1
  }
  function inFog(r, x, z) { return RB.hd(x, z, Number(r.laugh.x), Number(r.laugh.z)) < Number(r.fogRadius) - 40 }
  function passes(p) {
    try { if (p.getTags().contains(FOGPASS)) return true } catch (e) { }
    try { return !!S.roadsComplete(p) } catch (e) { return false }
  }

  // ------------------------------------------------------------------ the lists
  function mapCmd(src, p) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), server = p.server, level = p.level
    head(src, 'Key places of this world')
    let row = function (name, x, z, extra, cmd) {
      let line = Text.yellow(name).append(Text.white('  ' + Math.round(x) + ', ' + Math.round(z))).append(Text.gray('  ' + whereLine(a, x, z) + (extra ? '  ' + extra : '')))
      say(src, cmd ? click(line, cmd, 'Click: ' + cmd) : line)
    }
    row(String(r.start.name), Number(r.start.x), Number(r.start.z), 'the start island', '/stodd test tp start')
    try {
      let st = server.persistentData.getCompound('stodd_route')
      if (st.getBoolean('village')) row('  its village', st.getInt('vx'), st.getInt('vz'), '', '/stodd test tp village')
      else say(src, Text.gray('  its village: not placed yet (placed when a player is on the island)'))
    } catch (e) { }
    for (let k = 0; k < Number(r.roads.length); k++) {
      let n = r.roads[k], i = info(level, n), b = stoneOf(server, n)
      row('Road Poneglyph ' + ROMAN[k], i.x, i.z, i.name + ', ' + label(n) + (b != null ? ', stone at ' + b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0') : ', stone not built yet') +
        ', guard: ' + guardState(server, k, n), '/stodd test tp road ' + (k + 1))
    }
    if (r.vihitor != null && !guardOn()) { let i = info(level, r.vihitor); row('Vihitor\'s Sacred Temple', i.x, i.z, i.name + ', ' + label(r.vihitor) + ', a sky island', '/stodd test tp vihitor') }
    row(String(r.fake.name), Number(r.fake.x), Number(r.fake.z), 'the fake final island, finale: ' + bossState(server, r.fake), '/stodd test tp raftel')
    row(String(r.laugh.name), Number(r.laugh.x), Number(r.laugh.z), 'fog ring ' + Number(r.fogRadius) + ' blocks out', '/stodd test tp laughtale')
    let c = court(server)
    if (c.x != null) row('  its chest', c.x, c.z, 'y ' + c.y, '/stodd test tp chest')
    else say(src, Text.gray('  its chest: found when a player first comes near Laugh Tale (/stodd test build there)'))
    say(src, Text.gray('World: x ' + Number(r.xMin) + ' to ' + Number(r.xMax) + ', z ' + Number(r.zMin) + ' to ' + Number(r.zMax) + '; ' + Number(r.size()) + ' islands, ' +
      Number(r.poneglyphCount()) + ' Poneglyphs. Road Poneglyph guardians: /stodd guardians. Themes: /stodd test find <word>.'))
    return 1
  }
  function whereCmd(src, p) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), level = p.level, server = p.server
    let on = r.nodeAt(a.x, a.z)
    let n = on != null ? on : r.nearest(a.x, a.z)
    let i = info(level, n)
    head(src, on != null ? 'You are on' : 'Nearest island (you are at sea)')
    say(src, Text.yellow(i.name).append(Text.white('  ' + i.kind)).append(Text.gray('  ' + label(n) + ', island id ' + Number(n.id) + ', ' + Math.round(Number(n.depth) * 100) + '% of the way')))
    say(src, Text.gray('Centre ' + i.x + ', ' + i.z + ' (' + whereLine(a, i.x, i.z) + '), land radius about ' + Math.round(Number(n.r)) + (i.sky ? ', lifted into the sky' : (i.deep ? ', sunk under a dome' : ''))))
    let f = flags(n, level)
    say(src, Text.gray('Carries: ').append(Text.white(f.length ? f.join(', ') : 'nothing special')))
    let b = stoneOf(server, n)
    if (Number(n.road) >= 0 || isStone(n, level)) say(src, Text.gray('Stone: ').append(Text.white(b != null ? b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0') : 'not built yet (/stodd test build)')))
    if (Number(n.boss) > 0 && !n.vihitor) {
      let g = []
      try { let arr = S.routeBossGroup(n); for (let k = 0; k < arr.length; k++) g.push(String(arr[k])) } catch (e) { }
      say(src, Text.gray('Boss: ').append(Text.white(bossState(server, n) + '  (' + g.join(' + ') + ')')))
    }
    let nx = []
    for (let k = 0; k < n.next.length; k++) { let m = r.node(Number(n.next[k])); if (m != null) nx.push(info(level, m).name + ' (' + Math.round(dist(a, m)) + ')') }
    say(src, Text.gray('Next: ').append(Text.white(nx.length ? nx.join(', ') : 'nothing: this is the end of the route')))
    return 1
  }
  function poneglyphsCmd(src, p) {
    let r = route(src); if (r == null) return 0
    let a = pos(p)
    head(src, 'Nearest Poneglyphs')
    nearestNodes(r, a, n => isStone(n, p.level), 8).forEach(e => {
      let i = info(p.level, e.n), b = stoneOf(p.server, e.n)
      let line = Text.yellow(i.name).append(Text.gray('  ' + label(e.n) + '  ' + i.x + ', ' + i.z + '  ' + whereLine(a, i.x, i.z) + (i.sky ? '  (sky)' : '')))
        .append(b != null ? Text.green('  stone at ' + b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0')) : Text.gray('  stone not built yet'))
      say(src, click(line, '/stodd test tp island ' + Number(e.n.id), 'Click to go there'))
    })
    say(src, Text.gray('A stone is built when a player comes within 128 blocks of its island\'s centre. /stodd test build builds this island\'s now.'))
    return 1
  }
  function roadsCmd(src, p) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), have = S.roadsOf(p)
    head(src, 'Road Poneglyphs (you have read ' + have.length + '/' + Number(r.roads.length) + ')')
    for (let k = 0; k < Number(r.roads.length); k++) {
      let n = r.roads[k], i = info(p.level, n), b = stoneOf(p.server, n)
      let line = Text.red(ROMAN[k] + '  ').append(Text.yellow(i.name)).append(Text.gray('  ' + label(n) + '  ' + i.x + ', ' + i.z + '  ' + whereLine(a, i.x, i.z)))
        .append(b != null ? Text.green('  stone at ' + b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0')) : Text.gray('  not built yet'))
        .append(have.indexOf(k) >= 0 ? Text.green('  READ') : Text.gray('  unread'))
        .append(Text.gray('  guard: ' + bossState(p.server, n)))
      say(src, click(line, '/stodd test tp road ' + (k + 1), 'Click to go there'))
    }
    say(src, Text.gray('/stodd test read <1-4|all|none> sets which ones you have read.'))
    return 1
  }
  function bossesCmd(src, p, tier) {
    let r = route(src); if (r == null) return 0
    let a = pos(p)
    head(src, tier ? 'Nearest tier ' + tier + ' boss islands' : 'Nearest boss islands')
    let list = nearestNodes(r, a, n => Number(n.boss) > 0 && !n.vihitor && (!tier || Number(n.boss) === tier), 10)
    if (list.length === 0) say(src, Text.gray('None.'))
    list.forEach(e => {
      let i = info(p.level, e.n), g = []
      try { let arr = S.routeBossGroup(e.n); for (let k = 0; k < arr.length; k++) g.push(String(arr[k]).replace(/^[a-z_0-9]+:/, '')) } catch (x) { }
      let line = Text.darkRed('T' + Number(e.n.boss) + '  ').append(Text.yellow(i.name)).append(Text.gray('  ' + label(e.n) + '  ' + i.x + ', ' + i.z + '  ' + whereLine(a, i.x, i.z) + '  ' + g.join(' + ') + '  '))
        .append(Text.white(bossState(p.server, e.n)))
      say(src, click(line, '/stodd test tp island ' + Number(e.n.id), 'Click to go there'))
    })
    if (r.vihitor != null && !guardOn()) { let i = info(p.level, r.vihitor); say(src, click(Text.lightPurple('Vihitor  ').append(Text.gray(i.name + '  ' + i.x + ', ' + i.z + '  ' + whereLine(a, i.x, i.z))), '/stodd test tp vihitor', 'Click to go there')) }
    return 1
  }
  function findCmd(src, p, word) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), w = String(word).toLowerCase().trim()
    let near = nearestNodes(r, a, null, 160), hits = []
    for (let k = 0; k < near.length && hits.length < 6; k++) {
      let i = info(p.level, near[k].n)
      let text = (i.kind + ' ' + i.name + ' ' + (i.sky ? 'sky ' : '') + (i.deep ? 'sunken deep ' : '') + flags(near[k].n, p.level).join(' ')).toLowerCase()
      if (text.indexOf(w) >= 0) hits.push({ n: near[k].n, i: i })
    }
    head(src, 'Nearest islands matching "' + w + '"')
    if (hits.length === 0) { say(src, Text.gray('None among the 160 nearest islands. Kinds look like: Wild, Frostbound, Boreal, Old Growth, Gloomwood, Woodland, Meadow, Highland, Jungle, Savanna, Desert, Nether, Ender, Night City, City, Neo City, Tribal Town, Sky, Sunken. The dimension isles (floating ones too): /stodd test isles.')); return 0 }
    hits.forEach(h => {
      let line = Text.yellow(h.i.name).append(Text.white('  ' + h.i.kind)).append(Text.gray('  ' + label(h.n) + '  ' + h.i.x + ', ' + h.i.z + '  ' + whereLine(a, h.i.x, h.i.z)))
      say(src, click(line, '/stodd test tp island ' + Number(h.n.id), 'Click to go there'))
    })
    return 1
  }

  // ------------------------------------------------------------------ going places
  function tpPlace(src, p, place, arg) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), server = p.server
    if (place === 'start') return tpNode(src, p, r, r.start, 'Start island')
    if (place === 'raftel') return tpNode(src, p, r, r.fake, 'Fake final island')
    if (place === 'laughtale') return tpNode(src, p, r, r.laugh, 'The last island')
    if (place === 'vihitor' && guardOn() && vihitorRoad(r) != null) return tpNode(src, p, r, vihitorRoad(r), 'Vihitor guards this Road Poneglyph: his Sacred Temple stands off the waystone (/stodd guardians)')
    if (place === 'vihitor') { if (r.vihitor == null) { say(src, Text.red('This route has no Vihitor island.')); return 0 } return tpNode(src, p, r, r.vihitor, 'Vihitor\'s Sacred Temple (bring a Sacred Charm: /stodd vihitor charm)') }
    if (place === 'village') {
      let st = server.persistentData.getCompound('stodd_route')
      if (!st.getBoolean('village')) { say(src, Text.yellow('The village has not been placed yet: stand on the start island for a few seconds (/stodd test tp start).')); return 0 }
      tpOver(p, st.getInt('vx'), st.getInt('vz'), false)
      say(src, Text.green('[Test] ').append(Text.white('Dawn Island\'s village at ' + st.getInt('vx') + ', ' + st.getInt('vz') + '.')))
      return 1
    }
    if (place === 'ring' || place === 'stream') {
      let g = S.laughGeo ? S.laughGeo(p.level) : null
      if (g == null) { say(src, Text.red('Laugh Tale\'s ring is not known (LaughTaleFeature missing).')); return 0 }
      if (!p.getTags().contains(FOGPASS)) { p.addTag(FOGPASS); say(src, Text.gray('(fog pass switched on for you: /stodd test fogpass off)')) }
      let mid = (g.ringIn + g.ringOut) / 2
      if (place === 'ring') {
        S.run(server, 'execute in minecraft:overworld run tp ' + p.username + ' ' + Math.round(g.x + mid) + ' ' + (g.ringTop + 2) + ' ' + g.z)
        say(src, Text.green('[Test] On the cloud ring of Laugh Tale (the bridges lead inwards).'))
      } else {
        let a = []
        try { a = S.laughStreams ? S.laughStreams(p.level) : [] } catch (e) { }
        if (a.length < 5) { say(src, Text.yellow('Laugh Tale has no Knock-Up Streams (laughTale.streams = 0).')); return 0 }
        S.run(server, 'execute in minecraft:overworld run tp ' + p.username + ' ' + a[0] + ' 64 ' + (a[1] + a[2] + 3))
        say(src, Text.green('[Test] At sea next to a Knock-Up Stream: step into it to be carried up to the ring.'))
      }
      return 1
    }
    if (place === 'altar' || place === 'chest') {
      let c = court(server)
      if (c.x == null) { say(src, Text.yellow('The chest has not been found yet. /stodd test tp laughtale, then /stodd test build.')); return 0 }
      if (!passes(p)) { p.addTag(FOGPASS); say(src, Text.gray('[Test] Fog pass switched ON for you. /stodd test fogpass off ends it.')) }
      tpExact(p, c.x + 3.5, c.y - 1, c.z + 0.5)
      say(src, Text.green('[Test] ').append(Text.white('The Altar of Laugh Tale at ' + c.x + ' ' + c.y + ' ' + c.z + '. Right-click it (you need all four Road Poneglyphs: /stodd test read all).')))
      return 1
    }
    if (place === 'fog') {
      // on the Raftel side of the ring, just outside the fog belt
      let lx = Number(r.laugh.x), lz = Number(r.laugh.z), R = Number(r.fogRadius)
      let out = 170
      try { out = Number(S.laughFogTest.cfg.beltOutside) + 20 } catch (e) { }
      tpOver(p, lx, lz - R - out, false)
      say(src, Text.green('[Test] ').append(Text.white('Just outside the fog, ' + (R + out) + ' blocks from Laugh Tale. Sail +z (south) into it. /stodd test fog shows what it makes of you.')))
      return 1
    }
    if (place === 'poneglyph') {
      let list = nearestNodes(r, a, n => isStone(n, p.level), 1)
      if (list.length === 0) { say(src, Text.red('No Poneglyph islands on this route.')); return 0 }
      return tpStone(src, p, r, list[0].n, 'Poneglyph')
    }
    if (place === 'road') {
      let k = Math.floor(Number(arg)) - 1
      if (!(k >= 0 && k < Number(r.roads.length))) { say(src, Text.red('Road Poneglyphs are numbered 1 to ' + Number(r.roads.length) + '.')); return 0 }
      return tpStone(src, p, r, r.roads[k], 'Road Poneglyph ' + ROMAN[k])
    }
    if (place === 'boss') {
      let tier = arg == null ? 0 : Math.floor(Number(arg))
      let list = nearestNodes(r, a, n => Number(n.boss) > 0 && !n.vihitor && (!tier || Number(n.boss) === tier) && r.nodeAt(a.x, a.z) !== n, 1)
      if (list.length === 0) { say(src, Text.red('No such boss island.')); return 0 }
      return tpNode(src, p, r, list[0].n, 'Boss island, tier ' + Number(list[0].n.boss) + ' (' + bossState(server, list[0].n) + ')')
    }
    if (place === 'next') {
      let on = r.nodeAt(a.x, a.z)
      let n = on != null ? on : r.nearest(a.x, a.z)
      if (n.next.length === 0) { say(src, Text.yellow('This is the end of the route.')); return 0 }
      let best = null
      for (let k = 0; k < n.next.length; k++) { let m = r.node(Number(n.next[k])); if (m != null && (best == null || dist(a, m) < dist(a, best))) best = m }
      return tpNode(src, p, r, best, 'Next island')
    }
    if (place === 'island') {
      let n = r.node(Math.floor(Number(arg)))
      if (n == null) { say(src, Text.red('Island ids run from 0 to ' + (Number(r.size()) - 1) + '.')); return 0 }
      if (Number(n.road) >= 0 || isStone(n, p.level)) return tpStone(src, p, r, n, Number(n.road) >= 0 ? 'Road Poneglyph ' + ROMAN[Number(n.road)] : 'Poneglyph')
      return tpNode(src, p, r, n, null)
    }
    say(src, Text.red('Unknown place.'))
    return 0
  }
  // onto the stone itself when it is built, otherwise over the island (the stone is built as you arrive)
  function tpStone(src, p, r, n, what) {
    let b = stoneOf(p.server, n)
    if (b == null) {
      tpNode(src, p, r, n, what)
      say(src, Text.gray('[Test] Its stone is not built yet; it is built within a few seconds of your arriving (or /stodd test build). Then /stodd test where gives its place.'))
      return 1
    }
    let i = info(p.level, n)
    tpExact(p, b.getInt('x0') + 0.5, b.getInt('y1') + 1, b.getInt('z0') + 0.5)
    say(src, Text.green('[Test] ').append(Text.white(what + ' on ' + i.name + ': you stand on top of the stone at ' + b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0') + '. Step down and right-click it.')))
    return 1
  }
  function chainCmd(src, p, c, idx) {
    let r = route(src); if (r == null) return 0
    if (!(c >= 1 && c <= Number(r.chainCount()))) { say(src, Text.red('Chains are numbered 1 to ' + Number(r.chainCount()) + '.')); return 0 }
    let len = Number(r.chainLength(c - 1))
    if (!(idx >= 1 && idx <= len)) { say(src, Text.red('Chain ' + c + ' has islands 1 to ' + len + '.')); return 0 }
    return tpNode(src, p, r, r.node(Number(r.chainNodes[c - 1][idx - 1])), null)
  }

  // ------------------------------------------------------------------ Road Poneglyphs, the fog, Laugh Tale
  function readCmd(src, p, what) {
    let r = route(src); if (r == null) return 0
    let total = Number(r.roads.length), w = String(what).toLowerCase()
    let have = S.roadsOf(p)
    if (w === 'all') { have = []; for (let k = 0; k < total; k++) have.push(k) }
    else if (w === 'none') have = []
    else {
      let k = Math.floor(Number(w)) - 1
      if (!(k >= 0 && k < total)) { say(src, Text.red('Use 1 to ' + total + ', all or none.')); return 0 }
      if (have.indexOf(k) < 0) have.push(k)
    }
    have = S.setRoads(p, have)
    say(src, Text.green('[Test] ').append(Text.white('Road Poneglyphs read: ' + have.length + '/' + total + (have.length ? ' (' + have.map(k => ROMAN[k]).join(', ') + ')' : '') + '.'))
      .append(Text.gray(have.length >= total ? ' The fog lets you through, the chest opens for you and on Raftel your Log Pose finds Laugh Tale.' : '')))
    return 1
  }
  function fogCmd(src, p) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), lx = Number(r.laugh.x), lz = Number(r.laugh.z), R = Number(r.fogRadius)
    let d = RB.hd(a.x, a.z, lx, lz)
    let zone = '?', cfg = null
    try { zone = String(S.laughFogZone(d, R)); cfg = S.laughFogTest.cfg } catch (e) { }
    let words = { out: 'outside the fog', belt: 'in the fog belt', wall: 'past the wall (the unworthy are turned back here)', 'in': 'inside, clear of the fog' }
    head(src, 'The fog round Laugh Tale')
    say(src, Text.gray('Laugh Tale ' + Math.round(lx) + ', ' + Math.round(lz) + '; ring at ' + R + ' blocks' + (cfg ? '; fog from ' + (R + Number(cfg.beltOutside)) + ' in to ' + (R - Number(cfg.beltInside)) + '; wall at ' + (R - Number(cfg.wall)) : '')))
    say(src, Text.gray('You: ').append(Text.white(Math.round(d) + ' blocks from its centre, ' + (words[zone] || zone))))
    let have = S.roadsOf(p).length, tag = false
    try { tag = !!p.getTags().contains(FOGPASS) } catch (e) { }
    say(src, Text.gray('Road Poneglyphs: ').append(Text.white(have + '/' + Number(r.roads.length))).append(Text.gray('   fog pass: ')).append(Text.white(tag ? 'ON' : 'off'))
      .append(Text.gray('   -> ')).append(have >= Number(r.roads.length) || tag ? Text.green('the fog lets you through') : Text.red('the fog turns you back')))
    let ships = 0
    try { if (S.routeShips.present) ships = S.routeShips.list(p.level).filter(s => RB.hd(s.x, s.z, lx, lz) < R + 400).length } catch (e) { }
    say(src, Text.gray('Valkyrien Skies: ' + (S.routeShips && S.routeShips.present ? 'found, ' + ships + ' ship(s) near the ring' : 'not found (only players are turned back)')))
    return 1
  }
  function buildCmd(src, p) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), n = r.nodeAt(a.x, a.z)
    if (n == null) { say(src, Text.yellow('You are at sea. Stand on the island.')); return 0 }
    let did = false
    if (Number(n.road) >= 0 || isStone(n, p.level)) {
      did = true
      let b = stoneOf(p.server, n)
      if (b != null) say(src, Text.green('Stone already built at ' + b.getInt('x0') + ' ' + b.getInt('y0') + ' ' + b.getInt('z0') + '.'))
      else {
        if (!S.poneglyphTest) { say(src, Text.red('Poneglyphs are switched off (poneglyphs.enabled).')); return 0 }
        let res = S.poneglyphTest.tryBuild(p.level, n, Number(n.road) >= 0 ? 'road' : 'stone', 'force')
        say(src, res.state === 'built' ? Text.green('Built the stone at ' + res.x + ' ' + res.y + ' ' + res.z + '.') : Text.yellow('Not built: ' + res.why + '.'))
      }
    }
    if (Number(n.kind) === 3) {
      did = true
      let c = court(p.server)
      if (c.x != null) say(src, Text.green('The chest of the One Piece stands at ' + c.x + ' ' + c.y + ' ' + c.z + '.'))
      else {
        if (!S.laughTaleTest) { say(src, Text.red('Laugh Tale is switched off (laughTale.enabled).')); return 0 }
        let res = S.laughTaleTest.build(p.level, n, true)
        c = court(p.server)
        say(src, res != null && c.x != null ? Text.green('The chest of the One Piece: ' + c.x + ' ' + c.y + ' ' + c.z + '.') : Text.yellow('The centre of Laugh Tale is not loaded yet. Walk to the middle of the island and try again.'))
      }
    }
    if (!did) say(src, Text.gray('Nothing is built on this island by the route scripts' + (Number(n.boss) > 0 ? ' (its boss: /stodd test boss).' : '.')))
    return 1
  }
  function bossCmd(src, p, reset) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), n = r.nodeAt(a.x, a.z)
    if (n == null || Number(n.boss) <= 0 || n.vihitor) { say(src, Text.yellow('You are not on a boss island. /stodd test bosses lists them; /stodd test tp boss goes to the nearest.')); return 0 }
    let id = Number(n.id)
    if (!S.routeBossTest) { say(src, Text.red('Route bosses are switched off (routeBosses.enabled).')); return 0 }
    if (reset) {
      S.run(p.server, 'kill @e[tag=stodd_rb_' + id + ']')
      S.routeBossTest.live.delete(id)
      S.routeBossTest.rec(p.server, id).putString('s', S.routeBossTest.rec(p.server, id).getString('s') === '' ? '' : 'ring')
      say(src, Text.green('This island\'s fight can happen again (its ring stays).'))
      return 1
    }
    let g = []
    try { let arr = S.routeBossGroup(n); for (let k = 0; k < arr.length; k++) g.push(String(arr[k])) } catch (e) { }
    say(src, Text.green('Tier ' + Number(n.boss) + ' encounter: ' + S.routeBossTest.start(p.level, n, r, true) + '  (' + g.join(' + ') + ')'))
    return 1
  }
  function unking(src, p) {
    let d = S.data(p), st = null
    try { st = S.laughTaleTest.store(p.server) } catch (e) { }
    d.putBoolean('king', false); d.putInt('lvlCap', 0)
    try {
      if (d.contains('bTitles')) d.getCompound('bTitles').remove('stodd:king_of_the_pirates')
      if (d.contains('bPows')) d.getCompound('bPows').remove('stodd:king_of_the_pirates')
      if (String(d.getString('bBoss')) === 'stodd:king_of_the_pirates') { d.putString('bBoss', ''); d.putString('bTitle', ''); d.putDouble('bPower', 0) }
      d.putString('bChosen', '')
    } catch (e) { }
    let cap = S.maxLevelOf(S.getOrigin(p))
    if (S.getLevel(p) > cap) S.setLevel(p, cap, 0)
    if (st != null && String(st.getString('kingId')) === S.uuidOf(p)) { st.putString('king', ''); st.putString('kingId', '') }
    // 3.8.5: the crown goes too
    d.putBoolean('crownGiven', false)
    S.run(p.server, 'clear ' + p.username + ' stodd:pirate_king_crown')
    try { if (S.refreshBounty) S.refreshBounty(p, true) } catch (e) { }
    say(src, Text.green('[Test] ').append(Text.white('You are no longer King: level ' + S.getLevel(p) + ', the title and the crown are gone, and a King can be crowned again. (The bounty is kept: /stodd bounty set.)')))
    return 1
  }
  function recordCmd(src, p) {
    let r = route(src); if (r == null) return 0
    let a = pos(p), n = r.nodeAt(a.x, a.z)
    if (n == null) { say(src, Text.yellow('You are at sea.')); return 0 }
    let i = info(p.level, n), lp = S.poseData(p)
    let keys = []
    try { let lt = lp.getList('Seen', 8); for (let k = 0; k < lt.size(); k++) keys.push(String(lt.getString(k))) } catch (e) { }
    if (keys.indexOf(i.key) >= 0) { say(src, Text.gray('Already recorded: ' + i.name + '.')); return 1 }
    keys.push(i.key)
    let nl = new ListTag()
    keys.forEach(k => nl.add(StringTag.valueOf(k)))
    lp.put('Seen', nl)
    say(src, Text.green('[Test] ').append(Text.white('Recorded ' + i.name + ' (' + keys.length + ' islands). The needle moves on within a second.')))
    return 1
  }
  function poseCmd(src, p) {
    let lp = S.poseData(p), keys = []
    try { let lt = lp.getList('Seen', 8); for (let k = 0; k < lt.size(); k++) keys.push(String(lt.getString(k))) } catch (e) { }
    head(src, 'Log Pose data')
    say(src, Text.gray('Recorded (' + keys.length + '): ').append(Text.white(keys.slice(-12).join('  ') + (keys.length > 12 ? '  ...' : ''))))
    say(src, Text.gray('Set on: ').append(Text.white(String(lp.getString('Lock')) || 'nothing (next island)')).append(Text.gray('   Road Poneglyphs: ')).append(Text.white('[' + S.roadsOf(p).map(k => ROMAN[k]).join(', ') + ']')))
    return 1
  }
  let HELP = [
    ['map', 'key places and their coordinates'], ['where', 'the island you are on'], ['poneglyphs', 'nearest Poneglyphs'], ['roads', 'the four Road Poneglyphs'],
    ['bosses [tier]', 'nearest boss islands'], ['find <word>', 'nearest islands of a kind (sky, sunken, city...)'],
    ['tp start|village|raftel|laughtale|chest|ring|stream|fog|vihitor|poneglyph|next', 'go there'], ['tp road <1-4> | boss [tier] | island <id> | chain <1-6> <n>', 'go there'],
    ['read <1-4|all|none>', 'your Road Poneglyphs'], ['fog', 'what the fog makes of you'], ['fogpass on|off', 'never turned back'],
    ['build', 'build this island\'s stone / find the chest now'], ['boss [reset]', 'this island\'s fight now'], ['onepiece give|reset', 'the treasure'],
    ['king | unking', 'the crown'], ['record', 'record this island'], ['logpose', 'raw Log Pose data'],
    ['sky', 'the lifted island, cloud sea, Knock-Up Streams and bubble dome round you (3.12.1)'],
    ['isles [type]', 'the dimension isles (Nether, Ender, Twilight, Aether, Blighted, Distortion...): how many, the nearest (3.14.2)'],
    ['tp isle <type> [n]', 'to the nearest (n-th) island of a type, e.g. tp isle aether'], ['isle', 'the island, biome and ground under you']
  ]

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let IntArg = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    let P = ctx => ctx.source.getPlayerOrException()
    let tp = Commands.literal('tp')
    ;['start', 'village', 'raftel', 'laughtale', 'altar', 'chest', 'ring', 'stream', 'fog', 'vihitor', 'poneglyph', 'next'].forEach(place => {
      tp = tp.then(Commands.literal(place).executes(ctx => tpPlace(ctx.source, P(ctx), place, null)))
    })
    tp = tp.then(Commands.literal('road').then(Commands.argument('number', IntArg.integer(1, 4)).executes(ctx => tpPlace(ctx.source, P(ctx), 'road', IntArg.getInteger(ctx, 'number')))))
      .then(Commands.literal('boss').executes(ctx => tpPlace(ctx.source, P(ctx), 'boss', null))
        .then(Commands.argument('tier', IntArg.integer(1, 6)).executes(ctx => tpPlace(ctx.source, P(ctx), 'boss', IntArg.getInteger(ctx, 'tier')))))
      .then(Commands.literal('island').then(Commands.argument('id', IntArg.integer(0)).executes(ctx => tpPlace(ctx.source, P(ctx), 'island', IntArg.getInteger(ctx, 'id')))))
      .then(Commands.literal('chain').then(Commands.argument('chain', IntArg.integer(1, 12)).then(Commands.argument('number', IntArg.integer(1))
        .executes(ctx => chainCmd(ctx.source, P(ctx), IntArg.getInteger(ctx, 'chain'), IntArg.getInteger(ctx, 'number'))))))
    let read = Commands.literal('read')
    ;['1', '2', '3', '4', 'all', 'none'].forEach(w => { read = read.then(Commands.literal(w).executes(ctx => readCmd(ctx.source, P(ctx), w))) })
    let test = Commands.literal('test').requires(src => src.hasPermission(2))
      .executes(ctx => {
        head(ctx.source, '/stodd test ... (operators)')
        HELP.forEach(h => say(ctx.source, Text.yellow('/stodd test ' + h[0]).append(Text.gray('  ' + h[1]))))
        return 1
      })
      .then(Commands.literal('map').executes(ctx => mapCmd(ctx.source, P(ctx))))
      .then(Commands.literal('where').executes(ctx => whereCmd(ctx.source, P(ctx))))
      .then(Commands.literal('poneglyphs').executes(ctx => poneglyphsCmd(ctx.source, P(ctx))))
      .then(Commands.literal('roads').executes(ctx => roadsCmd(ctx.source, P(ctx))))
      .then(Commands.literal('bosses').executes(ctx => bossesCmd(ctx.source, P(ctx), 0))
        .then(Commands.argument('tier', IntArg.integer(1, 6)).executes(ctx => bossesCmd(ctx.source, P(ctx), IntArg.getInteger(ctx, 'tier')))))
      .then(Commands.literal('find').then(Commands.argument('word', StrArg.greedyString()).executes(ctx => findCmd(ctx.source, P(ctx), StrArg.getString(ctx, 'word')))))
      .then(tp)
      .then(read)
      .then(Commands.literal('fog').executes(ctx => fogCmd(ctx.source, P(ctx))))
      .then(Commands.literal('fogpass')
        .then(Commands.literal('on').executes(ctx => { P(ctx).addTag(FOGPASS); say(ctx.source, Text.green('[Test] Fog pass ON: the fog never turns you back (others near you are not covered).')); return 1 }))
        .then(Commands.literal('off').executes(ctx => { P(ctx).removeTag(FOGPASS); say(ctx.source, Text.green('[Test] Fog pass off: the fog treats you like anyone else.')); return 1 })))
      .then(Commands.literal('build').executes(ctx => buildCmd(ctx.source, P(ctx))))
      .then(Commands.literal('boss').executes(ctx => bossCmd(ctx.source, P(ctx), false))
        .then(Commands.literal('reset').executes(ctx => bossCmd(ctx.source, P(ctx), true))))
      .then(Commands.literal('onepiece')
        .then(Commands.literal('give').executes(ctx => { P(ctx).give(Item.of('stodd:one_piece')); say(ctx.source, Text.green('[Test] A One Piece. Use it (right-click) to be crowned; /stodd test onepiece reset frees the crown first if someone holds it.')); return 1 }))
        .then(Commands.literal('reset').executes(ctx => {
          if (!S.laughTaleTest) { say(ctx.source, Text.red('Laugh Tale is switched off (laughTale.enabled).')); return 0 }
          let st = S.laughTaleTest.store(ctx.source.getServer())
          st.putString('taker', ''); st.putString('king', ''); st.putString('kingId', '')
          try { if (S.laughTaleTest.restock) S.laughTaleTest.restock(ctx.source.getServer()) } catch (e) { }
          say(ctx.source, Text.green('[Test] The chest holds the One Piece again and nobody is King (an old King keeps their level: /stodd test unking).'))
          return 1
        })))
      .then(Commands.literal('king').executes(ctx => {
        let p = P(ctx)
        if (S.getOrigin(p) == null) { say(ctx.source, Text.red('Choose an origin first.')); return 0 }
        if (!S.crownKing) { say(ctx.source, Text.red('Laugh Tale is switched off (laughTale.enabled).')); return 0 }
        let lvl = S.crownKing(p)
        say(ctx.source, Text.green('[Test] Crowned: level ' + lvl + '. /stodd test unking gives it back.'))
        return 1
      }))
      .then(Commands.literal('unking').executes(ctx => unking(ctx.source, P(ctx))))
      .then(Commands.literal('record').executes(ctx => recordCmd(ctx.source, P(ctx))))
      .then(Commands.literal('logpose').executes(ctx => poseCmd(ctx.source, P(ctx))))
    event.register(Commands.literal('stodd').then(test))
  })
  S.routeTestCmds = { info: info, nearestNodes: nearestNodes }
})()
