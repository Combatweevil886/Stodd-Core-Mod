// priority: 413
// ROUTES (STODD Core 4.0): every player sails their own route, and the Poneglyphs really lead.
//
//   The Grand Line is six island chains side by side, from Dawn Island to Raftel (stodd.core.gen.Route). The four Road
//   Poneglyphs stand on four of them. Before 4.0 everyone's Log Pose took the nearest chain off Dawn Island, and a
//   Poneglyph only set the needle straight at a Road Poneglyph island tens of thousands of blocks away.
//
//   * YOUR ROUTE. The first time you join (and on the next join in an older world) you are given one of the six chains,
//     at random among the least used ones, so players are split up. On Dawn Island your Log Pose points at the first
//     island of your route; from there it follows the chain island by island. A player who has already sailed keeps the
//     chain they are on.
//   * A PONEGLYPH (the dark stones on boss islands) names the Road Poneglyph you should read next and SETS your Log Pose
//     along the way: if that Road Poneglyph is on another chain, the needle points at the island of that chain just
//     ahead of you; once you are there it follows that chain to the Road Poneglyph. Your route becomes that chain.
//   * A ROAD PONEGLYPH, read after its guardian has fallen (and read again any time), points your Log Pose on to the
//     next Road Poneglyph you have not read - onto its chain, the same way. With all four read it follows your chain on
//     to Raftel, and from Raftel into the fog of Laugh Tale.
//   The needle itself is the Java Log Pose: this script only writes the player's Lock (PlayerPersisted.stodd_logpose.Lock,
//   the island it points at until you arrive) and RouteChain / RouteGoal beside it.
//
//   /stodd route                        your route, where the Log Pose leads you and the next Road Poneglyph
//   /stodd route lead                   point the Log Pose along your route again
//   /stodd route choose <1-6>           pick another route while you are still on Dawn Island
//   /stodd route follow <player>        sail with someone: at once with a crewmate, otherwise they must /stodd route accept you
//   /stodd route accept <player>        let them follow your route
//   /stodd route set <player> <1-6>     (operators)        /stodd route list   (operators) everyone's route
// Settings: [poneglyphs] in config/stodd/world.toml - assignRoutes, routeAssign, leadAlongRoutes.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 77_routes.js disabled'); return }
  let PC = Object.assign({ assignRoutes: true, routeAssign: 'balanced', leadAlongRoutes: true, setLock: true }, S.cfg.poneglyphs || {})
  let ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
  function roman(i) { return ROMAN[i] || String(i + 1) }
  function hd(ax, az, bx, bz) { let dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz) }
  function full(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') }
  let DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
  function compass(fx, fz, tx, tz) {
    let a = Math.atan2(tx - fx, -(tz - fz)) * 180 / 3.141592653589793
    return DIRS[((Math.round(a / 45) % 8) + 8) % 8]
  }

  function route() { try { return S.routeNow ? S.routeNow() : null } catch (e) { return null } }
  function chains(r) { try { return Number(r.chainCount()) } catch (e) { return 0 } }
  function chainNode(r, c, i) { try { return r.node(Number(r.chainNodes[c][i])) } catch (e) { return null } }
  function chainLen(r, c) { try { return Number(r.chainNodes[c].length) } catch (e) { return 0 } }
  function info(level, n) { return S.routeInfo(level, n) }
  function pd(p) { return S.poseData(p) }
  function lockOf(p) { try { return String(pd(p).getString('Lock')) } catch (e) { return '' } }
  function setLock(p, key) { try { pd(p).putString('Lock', key == null ? '' : String(key)) } catch (e) { S.log('route lock ' + e) } }
  function chainOf(p) { try { let d = pd(p); return d.contains('RouteChain') ? Number(d.getInt('RouteChain')) : -1 } catch (e) { return -1 } }
  function setChain(server, p, c) {
    try { pd(p).putInt('RouteChain', c) } catch (e) { S.log('route chain ' + e) }
    try {
      let st = store(server)
      st.putInt(S.uuidOf(p), c)
      st.putString('n:' + S.uuidOf(p), String(p.username))
    } catch (e) { }
  }
  function goalOf(p) { try { let d = pd(p); return d.contains('RouteGoal') ? Number(d.getInt('RouteGoal')) : -1 } catch (e) { return -1 } }
  function setGoal(p, k) { try { pd(p).putInt('RouteGoal', k) } catch (e) { } }
  function store(server) {
    let root = server.persistentData
    if (!root.contains('stodd_routes')) root.put('stodd_routes', new S.J.CompoundTag())
    return root.getCompound('stodd_routes')
  }
  function px(p) { return Number(p.getX()) }
  function pz(p) { return Number(p.getZ()) }

  // the route island the player stands on (or null): a chain node, the start, Raftel, Laugh Tale
  function nodeHere(r, x, z) { try { return r.nodeAt(x, z) } catch (e) { return null } }

  // which chain to give a new player: the least used chains, one of them at random ('random': any chain)
  function pickChain(server, r) {
    let n = chains(r)
    if (n <= 0) return -1
    if (String(PC.routeAssign) === 'random') return Math.floor(Math.random() * n)
    let count = []
    for (let i = 0; i < n; i++) count.push(0)
    try {
      let st = store(server)
      st.getAllKeys().forEach(k => { k = String(k); if (k.indexOf('n:') === 0) return; let c = Number(st.getInt(k)); if (c >= 0 && c < n) count[c]++ })
    } catch (e) { }
    let least = Math.min.apply(null, count)
    let pool = []
    for (let i = 0; i < n; i++) if (count[i] === least) pool.push(i)
    return pool[Math.floor(Math.random() * pool.length)]
  }

  // The island of chain c a ship at (x, z) should make for to follow that chain up to its island `upto` (an index into
  // the chain; -1 = to its end): the nearest island of the chain that is not behind the ship. If the ship is past `upto`,
  // that island itself. null when (x, z) already stands on that stretch of the chain (the Log Pose follows it unaided).
  function entryOf(r, c, upto, x, z, here) {
    let len = chainLen(r, c)
    if (len === 0) return null
    let last = upto < 0 || upto >= len ? len - 1 : upto
    if (here != null && Number(here.kind) === 1 && Number(here.chain) === c && Number(here.index) <= last) return null
    let best = null, bd = 1e18
    for (let i = 0; i <= last; i++) {
      let n = chainNode(r, c, i)
      if (n == null) continue
      if (Number(n.z) < z - 600 && i < last) continue      // behind the ship: not worth sailing back to
      let d = hd(x, z, Number(n.x), Number(n.z))
      if (d < bd) { bd = d; best = n }
    }
    return best != null ? best : chainNode(r, c, last)
  }

  // Point p's Log Pose along the chain of Road Poneglyph k (null k: along their own chain, to its end). Returns
  // { road, chain, entry: info|null (the island the needle now points at), target: info (the Road Poneglyph's island) }.
  function leadTo(p, k, chainHint) {
    let r = route()
    if (r == null) return null
    let level = p.level, x = px(p), z = pz(p), here = nodeHere(r, x, z)
    let c, upto = -1, target = null
    if (k != null && k >= 0 && k < Number(r.roads.length)) {
      let rn = r.roads[k]
      c = Number(rn.chain); upto = Number(rn.index)
      target = info(level, rn)
      setGoal(p, k)
    } else {
      c = chainHint != null && chainHint >= 0 ? chainHint : chainOf(p)
      if (c < 0 && here != null && Number(here.kind) === 1) c = Number(here.chain)
      if (c < 0) return null
      setGoal(p, -1)
    }
    setChain(p.server, p, c)
    let e = entryOf(r, c, upto, x, z, here)
    let ei = e == null ? null : info(level, e)
    if (PC.setLock !== false) setLock(p, ei == null ? '' : ei.key)
    return { road: k, chain: c, entry: ei, target: target }
  }

  // the Road Poneglyph to read after k: the next one ahead not read yet, else the first one not read; -1 none left
  function nextRoad(p, k) {
    let r = route()
    if (r == null) return -1
    let read = S.roadsOf(p), total = Number(r.roads.length)
    for (let i = (k == null ? 0 : k + 1); i < total; i++) if (read.indexOf(i) < 0) return i
    for (let i = 0; i < total; i++) if (read.indexOf(i) < 0) return i
    return -1
  }
  // the unread Road Poneglyph a Poneglyph at (x, z) speaks of: the nearest one ahead (further along the Grand Line) if
  // there is one, else the nearest one
  function roadFor(p, x, z) {
    let r = route()
    if (r == null) return -1
    let read = S.roadsOf(p), total = Number(r.roads.length)
    let ahead = -1, ad = 1e18, any = -1, bd = 1e18
    for (let i = 0; i < total; i++) {
      if (read.indexOf(i) >= 0) continue
      let n = r.roads[i], d = hd(x, z, Number(n.x), Number(n.z))
      if (d < bd) { bd = d; any = i }
      if (Number(n.z) >= z - 300 && d < ad) { ad = d; ahead = i }
    }
    return ahead >= 0 ? ahead : any
  }

  function routeName(r, c) { return 'Route ' + roman(c) }
  function tellLead(p, res, why) {
    if (res == null) return
    let r = route()
    let x = px(p), z = pz(p)
    let head = Text.gold('[Log Pose] ')
    if (res.entry != null) {
      let d = Math.round(hd(x, z, res.entry.x, res.entry.z))
      p.tell(head.append(Text.white(why + ' Your Log Pose points at ')).append(Text.yellow(res.entry.name)).append(Text.white(', ' + full(d) + ' blocks to the ' + compass(x, z, res.entry.x, res.entry.z) + ' - '))
        .append(Text.aqua(routeName(r, res.chain))).append(Text.white(res.target != null ? ', the route of the Road Poneglyph.' : '.')))
    } else {
      p.tell(head.append(Text.white(why + ' You are on ')).append(Text.aqua(routeName(r, res.chain))).append(Text.white(': your Log Pose follows it island by island' +
        (res.target != null ? ' to ' : ' to the end of the Grand Line.'))).append(res.target != null ? Text.yellow(res.target.name + '.') : Text.white('')))
    }
  }

  // ------------------------------------------------------------------ what the Poneglyph scripts call
  // a Poneglyph read at (x, z): returns the Road Poneglyph number it speaks of (and leads the Log Pose there), or -1
  S.routeLeadFromStone = function (p, x, z) {
    let k = roadFor(p, x, z)
    if (k < 0) return { road: -1 }
    if (PC.leadAlongRoutes === false) return { road: k, plain: true }
    let res = leadTo(p, k)
    return { road: k, res: res }
  }
  // a Road Poneglyph k read (or read again) after its guardian fell: lead on to the next one
  S.routeLeadFromRoad = function (p, k) {
    if (PC.leadAlongRoutes === false) return null
    let n = nextRoad(p, k)
    if (n < 0) {
      // all read: on along the chain the Road Poneglyph stands on (the one the player is on), to Raftel
      let r = route(), hint = -1
      try { if (k != null && k >= 0 && k < Number(r.roads.length)) hint = Number(r.roads[k].chain) } catch (e) { }
      return { road: -1, res: leadTo(p, null, hint) }
    }
    return { road: n, res: leadTo(p, n) }
  }
  // nothing left to read: on along the chain the player stands on (else their route), to Raftel
  S.routeLeadOn = function (p) {
    if (PC.leadAlongRoutes === false) return null
    let r = route(), here = r == null ? null : nodeHere(r, px(p), pz(p))
    return { road: -1, res: leadTo(p, null, here != null && Number(here.kind) === 1 ? Number(here.chain) : -1) }
  }
  S.routeTellLead = tellLead
  S.routeShowMine = function (src, p) { return show(src, p, true) }
  S.routeChainOf = chainOf

  // ------------------------------------------------------------------ giving every player a route
  function onStart(r, p) {
    let h = nodeHere(r, px(p), pz(p))
    return h != null && Number(h.kind) === 0
  }
  function sailedChain(r, p) {
    // a player who has already sailed keeps the chain they are on (or the one of the newest route island they recorded)
    let h = nodeHere(r, px(p), pz(p))
    if (h != null && Number(h.kind) === 1) return Number(h.chain)
    try {
      let seen = pd(p).getList('Seen', 8)
      for (let i = seen.size() - 1; i >= 0; i--) {
        let n = r.nodeOfKey(String(seen.getString(i)))
        if (n != null && Number(n.kind) === 1) return Number(n.chain)
      }
    } catch (e) { }
    return -1
  }
  function assign(p, quiet) {
    let r = route()
    if (r == null || PC.assignRoutes === false) return -1
    if (chainOf(p) >= 0) return chainOf(p)
    let c = sailedChain(r, p), fresh = c < 0
    if (fresh) c = pickChain(p.server, r)
    if (c < 0) return -1
    setChain(p.server, p, c)
    if (fresh && onStart(r, p)) {
      let first = chainNode(r, c, 0)
      if (first != null && lockOf(p) === '') setLock(p, info(p.level, first).key)
    }
    if (!quiet) {
      let first = chainNode(r, c, 0)
      p.tell(Text.gold('[Log Pose] ').append(Text.white('Your route on the Grand Line is ')).append(Text.aqua(routeName(r, c)))
        .append(Text.white(fresh ? ', starting at ' : ' (the chain you have been sailing).')).append(fresh && first != null ? Text.yellow(info(p.level, first).name + '.') : Text.white('')))
      p.tell(Text.gold('[Log Pose] ').append(Text.gray('Every player is given one of the ' + chains(r) + ' routes, so you may meet nobody for a while. The Poneglyphs on boss islands lead you to the Road Poneglyphs. /stodd route shows yours; /stodd route follow <player> sails with a friend.')))
    }
    return c
  }
  S.routeAssign = assign

  PlayerEvents.loggedIn(event => {
    let p = event.player
    event.server.scheduleInTicks(100, () => { try { assign(p, false) } catch (e) { S.log('route assign: ' + e) } })
  })
  // on Dawn Island with nothing to point at, the needle points at the first island of the player's route
  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 100 !== 37) return
    let r = route()
    if (r == null || PC.assignRoutes === false) return
    let ps = []
    try { event.server.getPlayerList().getPlayers().forEach(p => ps.push(p)) } catch (e) { try { event.server.players.forEach(p => ps.push(p)) } catch (e2) { return } }
    ps.forEach(p => {
      try {
        if (String(p.level.dimension).indexOf('overworld') < 0) return
        let c = chainOf(p)
        if (c < 0) { assign(p, false); return }
        if (lockOf(p) !== '' || !onStart(r, p)) return
        let first = chainNode(r, c, 0)
        if (first != null) setLock(p, info(p.level, first).key)
      } catch (e) { S.log('route tick ' + e) }
    })
  })

  // ------------------------------------------------------------------ commands
  let requests = {}   // target uuid -> { from uuid: game time }
  function findPlayer(server, name) {
    let out = null
    try { server.getPlayerList().getPlayers().forEach(q => { if (String(q.username).toLowerCase() === String(name).toLowerCase()) out = q }) } catch (e) { }
    return out
  }
  function sameCrew(a, b) {
    try { if (typeof S.sameCrew === 'function') return !!S.sameCrew(a, b) } catch (e) { }
    try {
      if (typeof S.crewOf === 'function') {
        let ca = S.crewOf(a), cb = S.crewOf(b)
        if (ca == null || cb == null) return false
        let ia = typeof ca === 'object' ? (ca.id || ca.name) : ca, ib = typeof cb === 'object' ? (cb.id || cb.name) : cb
        return ia != null && String(ia) === String(ib)
      }
    } catch (e) { }
    return false
  }
  function follow(p, q) {
    let r = route()
    let c = chainOf(q)
    if (c < 0) c = assign(q, true)
    if (c < 0) return false
    setChain(p.server, p, c)
    let g = goalOf(q)
    let res = g >= 0 && S.roadsOf(p).indexOf(g) < 0 ? leadTo(p, g) : leadTo(p, null)
    tellLead(p, res, 'You sail with ' + q.username + '.')
    q.tell(Text.gold('[Log Pose] ').append(Text.yellow(p.username)).append(Text.white(' now sails your route, ')).append(Text.aqua(routeName(r, c))).append(Text.white('.')))
    return true
  }
  function show(src, p, sub) {
    let r = route()
    if (r == null) { src.sendSystemMessage(Text.gray('This world has no route.')); return 0 }
    let c = chainOf(p)
    if (sub) src.sendSystemMessage(Text.gray('Your route: ').append(Text.aqua(c >= 0 ? routeName(r, c) : 'none yet')).append(Text.gray(' (of ' + chains(r) + '; /stodd route follow <player> to sail with someone)')))
    else src.sendSystemMessage(Text.gold('==== Your route: ').append(Text.aqua(c >= 0 ? routeName(r, c) : 'none yet')).append(Text.gold(' (of ' + chains(r) + ') ====')))
    let lock = lockOf(p)
    if (lock !== '') {
      let d = null
      try { d = S.describeLogPoseKey ? S.describeLogPoseKey(p.level, lock) : null } catch (e) { }
      src.sendSystemMessage(Text.gray('Your Log Pose points at: ').append(Text.yellow(d || lock)).append(Text.gray(' until you get there.')))
    } else src.sendSystemMessage(Text.gray('Your Log Pose follows your route island by island.'))
    let read = S.roadsOf(p), total = Number(r.roads.length)
    let g = goalOf(p)
    if (g < 0 || read.indexOf(g) >= 0) g = nextRoad(p, -1)
    if (g >= 0) {
      let rn = r.roads[g], ri = info(p.level, rn)
      src.sendSystemMessage(Text.gray('Next Road Poneglyph: ').append(Text.red(roman(g))).append(Text.gray(' on ')).append(Text.yellow(ri.name)).append(Text.gray(', ' + routeName(r, Number(rn.chain)) +
        ', ' + full(hd(px(p), pz(p), ri.x, ri.z)) + ' blocks to the ' + compass(px(p), pz(p), ri.x, ri.z) + '. Read ' + read.length + ' of ' + total + '.')))
    } else src.sendSystemMessage(Text.gold('All ' + total + ' Road Poneglyphs read: follow your route to ' + String(r.p.fakeName) + ', then into the fog.'))
    let mates = []
    try {
      let st = store(p.server)
      st.getAllKeys().forEach(k => { k = String(k); if (k.indexOf('n:') === 0 || k === S.uuidOf(p)) return; if (Number(st.getInt(k)) === c) mates.push(String(st.getString('n:' + k))) })
    } catch (e) { }
    if (c >= 0) src.sendSystemMessage(Text.gray(mates.length ? 'Also on this route: ' + mates.join(', ') + '.' : 'Nobody else sails this route.'))
    return 1
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let Arguments = event.arguments
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    function chainArg(ctx, r) {
      let w = String(StrArg.getString(ctx, 'route')).trim().toUpperCase()
      let i = /^[0-9]+$/.test(w) ? Number(w) - 1 : ROMAN.indexOf(w)
      return i >= 0 && i < chains(r) ? i : -1
    }
    let sugg = (ctx, b) => { for (let i = 1; i <= 6; i++) b.suggest(String(i)); return b.buildFuture() }
    // plain /stodd route is 61_route_world.js's (where you are); it ends with show() through S.routeShowMine
    event.register(Commands.literal('stodd').then(Commands.literal('route')
      .then(Commands.literal('lead').executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        if (chainOf(p) < 0) assign(p, true)
        let g = goalOf(p)
        let res = g >= 0 && S.roadsOf(p).indexOf(g) < 0 ? leadTo(p, g) : leadTo(p, null)
        if (res == null) { ctx.source.sendSystemMessage(Text.red('This world has no route.')); return 0 }
        tellLead(p, res, 'Back on course.')
        return 1
      }))
      .then(Commands.literal('choose').then(Commands.argument('route', StrArg.word()).suggests(sugg).executes(ctx => {
        let p = ctx.source.getPlayerOrException(), r = route()
        if (r == null) return 0
        let c = chainArg(ctx, r)
        if (c < 0) { ctx.source.sendSystemMessage(Text.red('Give a route 1-' + chains(r) + '.')); return 0 }
        if (!onStart(r, p) && !ctx.source.hasPermission(2)) { ctx.source.sendSystemMessage(Text.red('You can only choose your route on ' + String(r.start.name) + '. Out at sea, /stodd route follow <player> sails with someone.')); return 0 }
        setChain(p.server, p, c)
        let first = chainNode(r, c, 0)
        let res = onStart(r, p) && first != null ? (setLock(p, info(p.level, first).key), { chain: c, entry: info(p.level, first), target: null }) : leadTo(p, null)
        tellLead(p, res, 'Route changed.')
        return 1
      })))
      .then(Commands.literal('follow').then(Commands.argument('player', StrArg.word()).executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        let q = findPlayer(p.server, StrArg.getString(ctx, 'player'))
        if (q == null || S.uuidOf(q) === S.uuidOf(p)) { ctx.source.sendSystemMessage(Text.red('No such player online.')); return 0 }
        if (sameCrew(p, q) || ctx.source.hasPermission(2)) return follow(p, q) ? 1 : 0
        let id = S.uuidOf(q)
        requests[id] = requests[id] || {}
        requests[id][S.uuidOf(p)] = Number(p.level.getGameTime())
        ctx.source.sendSystemMessage(Text.gold('[Log Pose] ').append(Text.white('Asked ' + q.username + ' to share their route.')))
        q.tell(Text.gold('[Log Pose] ').append(Text.yellow(p.username)).append(Text.white(' wants to sail your route. ')).append(Text.green('/stodd route accept ' + p.username)).append(Text.white(' to let them.')))
        return 1
      })))
      .then(Commands.literal('accept').then(Commands.argument('player', StrArg.word()).executes(ctx => {
        let q = ctx.source.getPlayerOrException()
        let p = findPlayer(q.server, StrArg.getString(ctx, 'player'))
        let req = requests[S.uuidOf(q)] || {}
        if (p == null || req[S.uuidOf(p)] == null || Number(q.level.getGameTime()) - req[S.uuidOf(p)] > 6000) { ctx.source.sendSystemMessage(Text.red('No request from that player (requests last 5 minutes).')); return 0 }
        delete req[S.uuidOf(p)]
        return follow(p, q) ? 1 : 0
      })))
      .then(Commands.literal('set').requires(src => src.hasPermission(2))
        .then(Commands.argument('target', Arguments.PLAYER.create(event)).then(Commands.argument('route', StrArg.word()).suggests(sugg).executes(ctx => {
          let p = Arguments.PLAYER.getResult(ctx, 'target'), r = route()
          if (r == null) return 0
          let c = chainArg(ctx, r)
          if (c < 0) { ctx.source.sendSystemMessage(Text.red('Give a route 1-' + chains(r) + '.')); return 0 }
          setChain(p.server, p, c)
          let res = leadTo(p, null)
          tellLead(p, res, 'An operator set your route.')
          ctx.source.sendSystemMessage(Text.green(p.username + ' now sails ' + routeName(r, c) + '.'))
          return 1
        }))))
      .then(Commands.literal('list').requires(src => src.hasPermission(2)).executes(ctx => {
        let r = route()
        if (r == null) return 0
        let by = []
        for (let i = 0; i < chains(r); i++) by.push([])
        try {
          let st = store(ctx.source.getServer())
          st.getAllKeys().forEach(k => { k = String(k); if (k.indexOf('n:') === 0) return; let c = Number(st.getInt(k)); if (c >= 0 && c < by.length) by[c].push(String(st.getString('n:' + k)) || k) })
        } catch (e) { }
        by.forEach((names, i) => {
          let roads = []
          for (let k = 0; k < r.roads.length; k++) if (Number(r.roads[k].chain) === i) roads.push(roman(k))
          ctx.source.sendSystemMessage(Text.aqua(routeName(r, i)).append(Text.gray((roads.length ? ' (Road ' + roads.join(', ') + ')' : '') + ': ' + (names.length ? names.join(', ') : 'nobody'))))
        })
        return 1
      }))))
  })

  S.routeTest = { entryOf: entryOf, leadTo: leadTo, nextRoad: nextRoad, roadFor: roadFor, pickChain: pickChain, assign: assign, follow: follow, show: show, requests: requests }
})()
