// priority: 410
// THE GRAND LINE CHART ON XAERO'S WORLD MAP (STODD Core 4.0.6)
//   Xaero's World Map (and the minimap, where it draws from the world map) shows each player THEIR OWN route the way the
//   Grand Line chart draws it (stodd_dev/map):
//     * the route you have sailed: a gold line from Dawn Island, the islands on it ringed in gold (a Road Poneglyph's
//       island marked red, a Poneglyph's grey);
//     * the island your Log Pose points at: ringed in coral, the leg to it dashed from the last island you sailed - and when
//       a Poneglyph sends the needle to another chain, the chart follows it there at once (4.0.8: checked every second);
//     * the next chartMap.fogAhead islands after it, along ITS chain: banks of fog over them and the sea round them (hover: "Fog");
//     * nothing further on, and NOTHING of Laugh Tale: its island and its fog ring are painted over as open sea, even
//       where you have explored it (chartMap.hideLaughTale).
//   Islands of other routes are left as the map has them. Hovering an island on the map names it.
//   How: this script works the chart out from the route (stodd.core.gen.Route, 77_routes.js's chains, the Log Pose's
//   record and lock) and sends it to the player's game (KubeJS's sendData, channel stodd_chart) whenever it changes;
//   client_scripts/stodd_chart.js gives it to stodd.core.mc.ChartMap, which adds two highlighters to Xaero's World Map's
//   session (as Open Parties and Claims draws its claims). Nothing of Xaero's mods is changed. Without Xaero's World Map
//   (or KubeJS) on a player's game nothing happens there.
//   /stodd chart           send your chart again and say what is on it
// Settings: chartMap in config/stodd/world.toml - enabled, fogAhead, hideLaughTale, refreshSeconds.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 83_chart_map.js disabled'); return }
  let CM = Object.assign({ enabled: true, fogAhead: 3, hideLaughTale: true, refreshSeconds: 10 }, S.cfg.chartMap || {})
  let CHANNEL = 'stodd_chart'

  function route() { try { return S.routeNow ? S.routeNow() : null } catch (e) { return null } }
  function num(v) { return Math.round(Number(v)) }
  function clean(s) { return String(s == null ? '' : s).replace(/[\t\n\r]/g, ' ') }

  // 4.0.8: the chart follows the Log Pose. What you sailed is the way you really went (Dawn Island, then every route island
  // your Log Pose recorded, in the order it recorded them); what lies ahead is the island the needle points at NOW - wherever
  // a Poneglyph sent it, on your chain or another - and the islands after it along that island's own chain, under fog.
  function infoOf(level, n) {
    let inf = S.routeInfo(level, n)
    return { n: n, key: String(inf.key), name: clean(inf.name), x: Number(inf.x), z: Number(inf.z), r: Math.max(16, Number(n.r) || 60),
      mark: Number(n.road) >= 0 ? 'R' + (Number(n.road) + 1) : n.poneglyph ? 'P' : '-' }
  }
  function sameNode(a, b) { try { return a != null && b != null && Number(a.id) === Number(b.id) } catch (e) { return false } }
  function onChain(n) { try { return n != null && Number(n.chain) >= 0 && Number(n.index) >= 0 } catch (e) { return false } }
  // the route island after n along its chain (the last of a chain leads on to Raftel); null after Raftel
  function after(r, n) {
    if (n == null || sameNode(n, r.fake) || sameNode(n, r.laugh)) return null
    try {
      if (sameNode(n, r.start)) return null
      if (!onChain(n)) return null
      let ids = r.chainNodes[Number(n.chain)], i = Number(n.index)
      if (i + 1 < ids.length) return r.node(Number(ids[i + 1]))
      return r.fake
    } catch (e) { return null }
  }
  function chainNode(r, c, i) { try { let ids = r.chainNodes[c]; return i >= 0 && i < ids.length ? r.node(Number(ids[i])) : null } catch (e) { return null } }
  function lockOf(p) { try { return String(S.poseData(p).getString('Lock')) } catch (e) { return '' } }
  function goalOf(p) { try { let d = S.poseData(p); return d.contains('RouteGoal') ? Number(d.getInt('RouteGoal')) : -1 } catch (e) { return -1 } }
  function seenCount(p) { try { return Number(S.poseData(p).getList('Seen', 8).size()) } catch (e) { return 0 } }

  // the chart as ChartMap reads it (one shape a line, tab separated); null when there is nothing to draw
  function chartText(p) {
    let r = route()
    if (r == null) return null
    let lines = []
    if (CM.hideLaughTale !== false) {
      try { if (r.laugh != null) lines.push(['H', num(r.laugh.x), num(r.laugh.z), num(Number(r.fogRadius) + 160)].join('\t')) } catch (e) { }
    }
    let level = p.level
    let c = S.routeChainOf ? S.routeChainOf(p) : -1
    // the way sailed: Dawn Island, then the route islands recorded, oldest first (a return visit is not drawn twice)
    let path = [], had = {}
    let push = n => { if (n == null || sameNode(n, r.laugh)) return; let e = infoOf(level, n); if (had[e.key]) { path.push(path.splice(path.findIndex(q => q.key === e.key), 1)[0]); return } had[e.key] = true; path.push(e) }
    try { if (r.start != null) push(r.start) } catch (e) { }
    let rec = []
    try { rec = (S.logPoseRecorded ? S.logPoseRecorded(p) : []).slice().reverse() } catch (e) { }
    rec.forEach(e => { let n = null; try { n = r.nodeOfKey(String(e.key)) } catch (x) { } if (n != null) push(n) })
    if (c < 0 && path.length <= 1) return lines.join('\n')       // no route yet: nothing but Laugh Tale hidden
    // what lies ahead: the island the Log Pose points at (if not sailed yet), else the next one along their chain
    let next = null
    let lock = lockOf(p)
    if (lock !== '') { try { next = r.nodeOfKey(lock) } catch (e) { } if (next != null && had[infoOf(level, next).key]) next = null }
    if (next == null && c >= 0) {
      let best = -1
      path.forEach(e => { if (onChain(e.n) && Number(e.n.chain) === c) best = Math.max(best, Number(e.n.index)) })
      let n = chainNode(r, c, best + 1)
      if (n == null && best >= 0) n = r.fake
      if (n != null && !had[infoOf(level, n).key]) next = n
    }
    if (next != null && sameNode(next, r.laugh)) next = null
    let ahead = []
    if (next != null) {
      ahead.push(infoOf(level, next))
      let fog = Math.max(0, Math.round(Number(CM.fogAhead))), n = next
      for (let k = 0; k < fog; k++) { n = after(r, n); if (n == null || sameNode(n, r.laugh)) break; ahead.push(infoOf(level, n)) }
    }
    path.forEach((e, i) => {
      lines.push(['I', num(e.x), num(e.z), num(e.r), 'done', e.name, e.mark].join('\t'))
      if (i > 0) { let a = path[i - 1]; lines.push(['L', num(a.x), num(a.z), num(e.x), num(e.z), num(a.r), num(e.r), 'done'].join('\t')) }
    })
    ahead.forEach((e, i) => {
      let st = i === 0 ? 'next' : 'fog'
      lines.push(['I', num(e.x), num(e.z), num(e.r), st, st === 'fog' ? 'Fog' : e.name, st === 'fog' ? '-' : e.mark].join('\t'))
      let a = i === 0 ? path[path.length - 1] : ahead[i - 1]
      if (a != null) lines.push(['L', num(a.x), num(a.z), num(e.x), num(e.z), num(a.r), num(e.r), st].join('\t'))
    })
    return lines.join('\n')
  }
  // what the chart depends on, cheap to read: checked every second so a Poneglyph's redirect shows at once
  function signature(p) { return lockOf(p) + '|' + seenCount(p) + '|' + (S.routeChainOf ? S.routeChainOf(p) : -1) + '|' + goalOf(p) }

  let sent = {}             // uuid -> the text last sent
  function send(p, force) {
    if (CM.enabled === false) return false
    let text = null
    try { text = chartText(p) } catch (e) { S.log('chart ' + e); return false }
    if (text == null) return false
    let id = S.uuidOf(p)
    if (!force && sent[id] === text) return false
    sent[id] = text
    try {
      let tag = new S.J.CompoundTag()
      tag.putString('d', text)
      p.sendData(CHANNEL, tag)
    } catch (e) { S.log('chart send ' + e); return false }
    return true
  }
  S.chartSend = send
  S.chartText = chartText

  if (CM.enabled !== false) {
    PlayerEvents.loggedIn(event => {
      let p = event.player
      delete sent[S.uuidOf(p)]
      try { p.server.scheduleInTicks(60, () => { try { send(p, true) } catch (e) { } }) } catch (e) { }
    })
    PlayerEvents.loggedOut(event => { try { delete sent[S.uuidOf(event.player)] } catch (e) { } })
    let every = Math.max(20, Math.round(Number(CM.refreshSeconds) * 20) || 200)
    let sig = {}
    PlayerEvents.tick(event => {
      let p = event.player
      // 4.0.8: a change of the Log Pose (a Poneglyph's redirect, a new island recorded, /stodd logpose set) is sent within
      // a second; the full check runs every refreshSeconds as before
      if (p.age % 20 === 13) {
        let id = S.uuidOf(p), now = signature(p)
        if (sig[id] !== now) { sig[id] = now; send(p, false); return }
      }
      if (p.age % every !== 7) return
      send(p, false)
    })
    // the player's game asks for it (its world map session started after the first send)
    NetworkEvents.dataReceived(CHANNEL + '_req', event => { try { send(event.player, true) } catch (e) { } })
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal('chart').executes(ctx => {
      let src = ctx.source, p = src.getPlayerOrException()
      if (CM.enabled === false) { src.sendSystemMessage(Text.gray('The chart on the map is switched off (chartMap.enabled in world.toml).')); return 0 }
      send(p, true)
      let t = String(sent[S.uuidOf(p)] || '').split('\n').filter(l => l !== '')
      let isl = t.filter(l => l.charAt(0) === 'I')
      let done = isl.filter(l => l.split('\t')[4] === 'done').length, fogged = isl.filter(l => l.split('\t')[4] === 'fog').length
      let nx = isl.filter(l => l.split('\t')[4] === 'next').map(l => l.split('\t')[5])
      src.sendSystemMessage(Text.gold('[STODD] ').append(Text.white('Your chart is on Xaero\'s World Map: ' + done + ' islands sailed, ' +
        (nx.length ? 'the Log Pose on ' + nx[0] + ', ' : '') + fogged + ' under fog ahead.')))
      return 1
    })))
  })

  S.chartMapTest = { chartText: chartText, send: send, sent: sent, cfg: CM }
})()
