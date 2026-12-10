// priority: 410
// THE GRAND LINE CHART ON XAERO'S WORLD MAP (STODD Core 4.0.6)
//   Xaero's World Map (and the minimap, where it draws from the world map) shows each player THEIR OWN route the way the
//   Grand Line chart draws it (stodd_dev/map):
//     * the route you have sailed: a gold line from Dawn Island, the islands on it ringed in gold (a Road Poneglyph's
//       island marked red, a Poneglyph's grey);
//     * the island your Log Pose points at: ringed in coral, the leg to it dashed - even off your chain, when a Poneglyph
//       sent you to another one;
//     * the next chartMap.fogAhead islands after it: banks of fog over them and the sea round them (hover: "Fog");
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

  // the player's route as a list of nodes: Dawn Island, their chain, Raftel
  function nodesOf(r, c) {
    let out = []
    try { if (r.start != null) out.push(r.start) } catch (e) { }
    try {
      let ids = r.chainNodes[c]
      for (let i = 0; i < ids.length; i++) { let n = r.node(Number(ids[i])); if (n != null) out.push(n) }
    } catch (e) { }
    try { if (r.fake != null) out.push(r.fake) } catch (e) { }
    return out
  }

  function recordedOf(p) {
    let keys = {}, spots = []
    try { (S.logPoseRecorded ? S.logPoseRecorded(p) : []).forEach(e => { keys[String(e.key)] = true; spots.push(e) }) } catch (e) { }
    return { keys: keys, spots: spots }
  }
  function lockOf(p) { try { return String(S.poseData(p).getString('Lock')) } catch (e) { return '' } }

  // the chart as ChartMap reads it (one shape a line, tab separated); null when there is nothing to draw
  function chartText(p) {
    let r = route()
    if (r == null) return null
    let lines = []
    if (CM.hideLaughTale !== false) {
      try { if (r.laugh != null) lines.push(['H', num(r.laugh.x), num(r.laugh.z), num(Number(r.fogRadius) + 160)].join('\t')) } catch (e) { }
    }
    let c = S.routeChainOf ? S.routeChainOf(p) : -1
    if (c < 0) return lines.join('\n')
    let level = p.level
    let list = nodesOf(r, c).map(n => {
      let inf = S.routeInfo(level, n)
      return { n: n, key: String(inf.key), name: clean(inf.name), x: Number(inf.x), z: Number(inf.z), r: Math.max(16, Number(n.r) || 60),
        mark: Number(n.road) >= 0 ? 'R' + (Number(n.road) + 1) : n.poneglyph ? 'P' : '-' }
    })
    if (list.length === 0) return lines.join('\n')
    let rec = recordedOf(p)
    let isRec = e => rec.keys[e.key] === true || rec.spots.some(s => Math.hypot(s.x - e.x, s.z - e.z) <= e.r + 60)
    let progress = 0                                    // Dawn Island counts as sailed
    for (let i = 1; i < list.length; i++) if (isRec(list[i])) progress = i
    let lock = lockOf(p), next = -1, off = null
    if (lock !== '') {
      for (let i = 1; i < list.length; i++) if (list[i].key === lock && !isRec(list[i])) { next = i; break }
      if (next < 0) {
        // a Poneglyph sent the Log Pose to an island of another chain
        try {
          let ln = r.nodeOfKey(lock)
          if (ln != null) { let inf = S.routeInfo(level, ln); off = { key: String(inf.key), name: clean(inf.name), x: Number(inf.x), z: Number(inf.z), r: Math.max(16, Number(ln.r) || 60), mark: Number(ln.road) >= 0 ? 'R' + (Number(ln.road) + 1) : ln.poneglyph ? 'P' : '-' } }
        } catch (e) { }
      }
    }
    if (next < 0 && off == null) next = progress + 1 < list.length ? progress + 1 : -1
    let fog = Math.max(0, Math.round(Number(CM.fogAhead)))
    let last = off != null ? progress : next < 0 ? progress : next + fog
    let stateOf = i => i <= progress ? (i === 0 || isRec(list[i]) ? 'done' : 'plain') : i === next ? 'next' : 'fog'
    for (let i = 0; i <= Math.min(last, list.length - 1); i++) {
      let e = list[i], st = stateOf(i)
      lines.push(['I', num(e.x), num(e.z), num(e.r), st, st === 'fog' ? 'Fog' : e.name, st === 'fog' ? '-' : e.mark].join('\t'))
      if (i > 0) {
        let a = list[i - 1], ls = i <= progress ? 'done' : i === next ? 'next' : 'fog'
        lines.push(['L', num(a.x), num(a.z), num(e.x), num(e.z), num(a.r), num(e.r), ls].join('\t'))
      }
    }
    if (off != null) {
      let a = list[progress]
      lines.push(['I', num(off.x), num(off.z), num(off.r), 'next', off.name, off.mark].join('\t'))
      lines.push(['L', num(a.x), num(a.z), num(off.x), num(off.z), num(a.r), num(off.r), 'next'].join('\t'))
    }
    return lines.join('\n')
  }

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
    PlayerEvents.tick(event => {
      let p = event.player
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
