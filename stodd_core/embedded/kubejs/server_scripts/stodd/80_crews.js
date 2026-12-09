// priority: 585
// CREWS (STODD Core 4.0)
//   Players band together as pirate crews, with their own command, /crew (not under /stodd):
//     /crew create <name>          found a crew and captain it ("Straw Hat" -> The Straw Hat Pirates)
//     /crew invite <player>        captain or vice captain; invite only
//     /crew accept [crew] | /crew deny [crew]
//     /crew leave                  a captain who leaves hands the crew to the next in line (the last one out disbands it)
//     /crew kick <name>            captain
//     /crew promote <name>         captain: one place up the line (never past the vice captain)
//     /crew transfer <name>        captain: make them captain, you become vice captain
//     /crew rename <name> | /crew disband    captain
//     /crew info [crew] | /crew list | /crew say <message>
//   The captain's title is "Captain of the <name> Pirates" (32_bounty.js asks S.crewCaptainTitle). Crewmates cannot hurt
//   each other: a hit whose attacker - or the owner of the summon, projectile or technique that dealt it - is a crewmate is
//   stopped before it lands (Forge's LivingAttackEvent, forwarded through global.stoddAttacked).
//   Every bounty a member EARNS (32_bounty.js S.gainBounty) is multiplied by their place: x1.5 captain, x1.25, x1.2, x1.15,
//   x1.1, then 0.05 less each, never below 1. /crew list ranks every crew by its members' combined bounty.
//   Saved in the server's persistent data (stodd_crews, JSON). Others may call S.crewOf(player) and S.sameCrew(a, b).
// Settings: crews in 00_config.js / config/stodd/progression.toml.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 80_crews.js disabled'); return }
  let CR = S.cfg.crews || {}
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let ON = CR.enabled !== false
  let UUID = S.J.UUID
  let KEY = 'stodd_crews'

  // ------------------------------------------------------------------ store
  // db = { next: n, crews: { id: { id, name, members: [ { u: uuid, n: name } ], made: time } } }
  let db = null
  let byPlayer = {}           // uuid -> crew id (rebuilt from db)
  let invites = {}            // target uuid -> [ { c: crew id, from: name, until: ms } ]
  function empty() { return { next: 1, crews: {} } }
  function reindex() {
    byPlayer = {}
    Object.keys(db.crews).forEach(id => db.crews[id].members.forEach(m => { byPlayer[m.u] = id }))
  }
  function load(server) {
    db = empty()
    try {
      let pd = server.persistentData
      if (pd.contains(KEY)) {
        let o = JSON.parse(String(pd.getString(KEY)))
        if (o && o.crews) db = o
        if (!db.next) db.next = 1
      }
    } catch (x) { console.error('[STODD] Crews: the saved crews could not be read (' + x + '); starting with none') }
    Object.keys(db.crews).forEach(id => { let c = db.crews[id]; if (!c.members || c.members.length === 0) delete db.crews[id] })
    reindex()
  }
  function save(server) {
    try { server.persistentData.putString(KEY, JSON.stringify(db)) } catch (x) { console.error('[STODD] Crews: saving: ' + x) }
  }
  function ensure(server) { if (db == null) load(server) }
  S.crewReset = function () { db = null; byPlayer = {}; invites = {} }

  // ------------------------------------------------------------------ names
  function cleanName(raw) {
    let n = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim()
    n = n.replace(/^the\s+/i, '').replace(/\s+pirates?$/i, '').trim()
    return n
  }
  function validName(n) {
    if (n.length < 2) return 'A crew name needs at least 2 letters.'
    if (n.length > num(CR.nameMax, 24)) return 'A crew name can be at most ' + num(CR.nameMax, 24) + ' letters long.'
    if (!/^[A-Za-z0-9' -]+$/.test(n)) return "A crew name can only have letters, numbers, spaces, ' and -."
    return null
  }
  function full(c) { return 'The ' + c.name + ' Pirates' }
  function findByName(raw) {
    let n = cleanName(raw).toLowerCase()
    if (n === '') return null
    let hit = null
    Object.keys(db.crews).forEach(id => { if (hit == null && db.crews[id].name.toLowerCase() === n) hit = db.crews[id] })
    return hit
  }

  // ------------------------------------------------------------------ numbers
  // 2350000000 -> "2.35 Billion", 355000000 -> "355 Million", 186400000 -> "186.4 Million"
  function words(n) {
    n = Math.max(0, Math.floor(Number(n) || 0))
    let units = [[1e12, 'Trillion'], [1e9, 'Billion'], [1e6, 'Million']]
    for (let i = 0; i < units.length; i++) {
      if (n < units[i][0]) continue
      let x = n / units[i][0]
      let d = x >= 100 ? 0 : (x >= 10 ? 1 : 2)
      let f = Math.pow(10, d)
      return String(Math.floor(x * f) / f) + ' ' + units[i][1]
    }
    let s = String(n), out = ''
    while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3) }
    return s + out
  }
  S.formatBerriesWords = words

  // ------------------------------------------------------------------ who
  function online(server, u) { try { return server.getPlayerList().getPlayer(UUID.fromString(u)) } catch (x) { return null } }
  function crewOfUuid(u) { if (db == null) return null; let id = byPlayer[u]; return id != null ? db.crews[id] || null : null }
  function placeIn(c, u) { for (let i = 0; i < c.members.length; i++) if (c.members[i].u === u) return i; return -1 }
  S.crewOf = function (p) {
    if (!ON || p == null) return null
    try { ensure(p.server) } catch (x) { }
    let u = S.uuidOf(p), c = crewOfUuid(u)
    if (c == null) return null
    return { id: c.id, name: c.name, full: full(c), place: placeIn(c, u), captain: c.members[0].n, members: c.members.map(m => m.n) }
  }
  S.sameCrew = function (a, b) {
    if (!ON || a == null || b == null) return false
    let ua = S.uuidOf(a), ub = S.uuidOf(b)
    if (ua === ub || db == null) return false
    let ca = byPlayer[ua]
    return ca != null && ca === byPlayer[ub]
  }
  S.crewCaptainTitle = function (p) {
    if (!ON || CR.captainTitle === false || p == null || db == null) return null
    let u = S.uuidOf(p), c = crewOfUuid(u)
    if (c == null || c.members[0].u !== u) return null
    return 'Captain of the ' + c.name + ' Pirates'
  }
  // the bounty multiplier of a place in the crew: 0 = captain
  function multAt(i) {
    let list = []
    try { for (let k = 0; k < CR.multipliers.length; k++) { let v = Number(CR.multipliers[k]); if (isFinite(v)) list.push(v) } } catch (x) { }
    if (list.length === 0) list = [1.5, 1.25, 1.2, 1.15, 1.1]
    let floor = num(CR.multiplierFloor, 1), step = num(CR.multiplierStep, 0.05)
    let m = i < list.length ? Number(list[i]) : Number(list[list.length - 1]) - step * (i - list.length + 1)
    if (!isFinite(m)) m = 1
    return Math.max(floor, Math.round(m * 1000) / 1000)
  }
  S.crewMultiplierAt = multAt
  S.crewMultiplier = function (p) {
    if (!ON || p == null || db == null) return 1
    let u = S.uuidOf(p), c = crewOfUuid(u)
    if (c == null) return 1
    let i = placeIn(c, u)
    return i < 0 ? 1 : multAt(i)
  }
  function bountyOfMember(server, m) {
    let p = online(server, m.u)
    if (p != null && S.getBounty) { try { return Number(S.getBounty(p)) || 0 } catch (x) { } }
    let e = S.bountyBoardEntry ? S.bountyBoardEntry(server, m.u) : null
    return e != null ? e.b : 0
  }
  function crewBounty(server, c) { let t = 0; c.members.forEach(m => { t += bountyOfMember(server, m) }); return t }
  S.crewBounty = function (server, id) { ensure(server); let c = db.crews[id]; return c ? crewBounty(server, c) : 0 }

  // a member's name tag and the bounty board follow every change
  function touch(server, u) {
    let p = online(server, u)
    if (p == null) return
    try { if (S.recordBounty) S.recordBounty(p) } catch (x) { }
    try { if (S.refreshBounty) S.refreshBounty(p, true) } catch (x) { }
  }
  function touchAll(server, c) { c.members.forEach(m => touch(server, m.u)) }
  function tellCrew(server, c, msg) { c.members.forEach(m => { let p = online(server, m.u); if (p != null) p.tell(msg) }) }
  let tag = () => Text.gold('[Crew] ')
  function crewText(c) { return Text.yellow(full(c)) }

  // ------------------------------------------------------------------ friendly fire
  function ownerPlayer(server, e) {
    if (e == null) return null
    try { if (e.isPlayer()) return e } catch (x) { }
    try { let o = e.getOwner ? e.getOwner() : null; if (o != null && o.isPlayer && o.isPlayer()) return o } catch (x) { }
    // Jujutsu Craft's techniques, domains and shikigami name their owner in their persistent data
    try {
      let pd = e.getPersistentData()
      let u = pd.contains('OWNER_UUID') ? String(pd.getString('OWNER_UUID')) : ''
      if (u !== '') { let p = online(server, u); if (p != null) return p }
    } catch (x) { }
    return null
  }
  function attackerOf(src, server) {
    let p = null
    try { p = S.responsiblePlayer(src) } catch (x) { }
    if (p != null) return p
    p = ownerPlayer(server, S.attacker(src))
    if (p != null) return p
    return ownerPlayer(server, S.directAttacker(src))
  }
  // true when the hit must not land
  S.crewBlocks = function (victim, src) {
    if (!ON || CR.friendlyFire === true || db == null || victim == null) return false
    try { if (!victim.isPlayer()) return false } catch (x) { return false }
    let server = victim.server
    let a = attackerOf(src, server)
    if (a == null) return false
    return S.sameCrew(a, victim)
  }
  // wraps 22_mastery.js's handler (Observation Haki); a /reload that left our own wrapper in place wraps what it wrapped
  let prevAttacked = global.stoddAttacked
  if (typeof prevAttacked === 'function' && prevAttacked.stoddCrewWrap === true) prevAttacked = prevAttacked.stoddInner
  let crewAttacked = function (event) {
    try {
      if (S.crewBlocks(event.getEntity(), event.getSource())) { event.setCanceled(true); return }
    } catch (x) { S.log('crew friendly fire ' + x) }
    if (typeof prevAttacked === 'function') prevAttacked(event)
  }
  crewAttacked.stoddCrewWrap = true
  crewAttacked.stoddInner = prevAttacked
  global.stoddAttacked = crewAttacked

  // ------------------------------------------------------------------ the commands
  function fail(src, msg) { src.sendSystemMessage(tag().append(Text.red(msg))); return 0 }
  function ok(src, msg) { src.sendSystemMessage(tag().append(msg)); return 1 }
  function mine(src, p) {
    let c = crewOfUuid(S.uuidOf(p))
    if (c == null) { fail(src, 'You are not in a crew. /crew create <name> founds one; a captain can invite you.'); return null }
    return c
  }
  function isCaptain(c, p) { return c.members[0].u === S.uuidOf(p) }

  function create(src, p, raw) {
    if (!ON) return fail(src, 'Crews are turned off on this server.')
    if (crewOfUuid(S.uuidOf(p)) != null) return fail(src, 'You are already in a crew. /crew leave first.')
    let n = cleanName(raw), bad = validName(n)
    if (bad) return fail(src, bad)
    if (findByName(n) != null) return fail(src, 'The ' + n + ' Pirates already sail these seas. Pick another name.')
    let id = 'c' + db.next++
    db.crews[id] = { id: id, name: n, members: [{ u: S.uuidOf(p), n: String(p.username) }], made: Date.now() }
    reindex(); save(p.server)
    touch(p.server, S.uuidOf(p))
    p.server.tell(tag().append(Text.yellow(String(p.username))).append(Text.white(' has raised the flag of ')).append(crewText(db.crews[id])).append(Text.white('!')))
    src.sendSystemMessage(Text.gray('Invite your crew with /crew invite <player>.'))
    return 1
  }
  function invite(src, p, t) {
    let c = mine(src, p)
    if (c == null) return 0
    if (placeIn(c, S.uuidOf(p)) > 1) return fail(src, 'Only the captain and the vice captain can invite.')
    if (t == null) return fail(src, 'No such player online.')
    let tu = S.uuidOf(t)
    if (tu === S.uuidOf(p)) return fail(src, 'You are already aboard.')
    let tc = crewOfUuid(tu)
    if (tc != null) return fail(src, String(t.username) + (tc.id === c.id ? ' is already in your crew.' : ' already sails with ' + full(tc) + '.'))
    if (c.members.length >= num(CR.maxMembers, 12)) return fail(src, full(c) + ' is full (' + num(CR.maxMembers, 12) + ' members).')
    let list = (invites[tu] || []).filter(i => i.until > Date.now() && i.c !== c.id)
    list.push({ c: c.id, from: String(p.username), until: Date.now() + num(CR.inviteSeconds, 300) * 1000 })
    invites[tu] = list
    let acc = Text.green('[Accept]'), den = Text.red('[Deny]')
    try { acc = acc.clickRunCommand('/crew accept ' + c.name).hover(Text.gray('Join ' + full(c))) } catch (x) { }
    try { den = den.clickRunCommand('/crew deny ' + c.name).hover(Text.gray('Turn the invitation down')) } catch (x) { }
    t.tell(tag().append(Text.yellow(String(p.username))).append(Text.white(' invites you to join ')).append(crewText(c))
      .append(Text.white('. ')).append(acc).append(Text.white(' ')).append(den))
    t.tell(Text.gray('/crew accept ' + c.name + '   (the invitation lasts ' + Math.round(num(CR.inviteSeconds, 300) / 60) + ' minutes)'))
    return ok(src, Text.white('Invitation sent to ' + String(t.username) + '.'))
  }
  function pending(u) {
    let list = (invites[u] || []).filter(i => i.until > Date.now() && db.crews[i.c] != null)
    invites[u] = list
    return list
  }
  function pickInvite(src, p, raw) {
    let list = pending(S.uuidOf(p))
    if (list.length === 0) { fail(src, 'You have no invitation. A captain can send you one with /crew invite.'); return null }
    if (raw == null || String(raw).trim() === '') {
      if (list.length > 1) { fail(src, 'You have ' + list.length + ' invitations: /crew accept <crew> (' + list.map(i => db.crews[i.c].name).join(', ') + ').'); return null }
      return list[0]
    }
    let c = findByName(raw)
    let hit = c == null ? null : list.filter(i => i.c === c.id)[0]
    if (hit == null) { fail(src, 'You have no invitation from ' + (c ? full(c) : '"' + raw + '"') + '.'); return null }
    return hit
  }
  function accept(src, p, raw) {
    if (crewOfUuid(S.uuidOf(p)) != null) return fail(src, 'You are already in a crew. /crew leave first.')
    let inv = pickInvite(src, p, raw)
    if (inv == null) return 0
    let c = db.crews[inv.c]
    if (c.members.length >= num(CR.maxMembers, 12)) return fail(src, full(c) + ' is full.')
    c.members.push({ u: S.uuidOf(p), n: String(p.username) })
    delete invites[S.uuidOf(p)]
    reindex(); save(p.server)
    let place = c.members.length - 1
    tellCrew(p.server, c, tag().append(Text.yellow(String(p.username))).append(Text.white(' joins ')).append(crewText(c))
      .append(Text.gray(' as ' + placeName(place) + ' (bounty x' + multAt(place) + ').')))
    touchAll(p.server, c)
    return 1
  }
  function deny(src, p, raw) {
    let inv = pickInvite(src, p, raw)
    if (inv == null) return 0
    let c = db.crews[inv.c]
    invites[S.uuidOf(p)] = pending(S.uuidOf(p)).filter(i => i !== inv)
    let from = p.server.getPlayerList().getPlayerByName(inv.from)
    if (from != null) from.tell(tag().append(Text.gray(String(p.username) + ' turned down the invitation to ' + full(c) + '.')))
    return ok(src, Text.gray('Invitation from ' + full(c) + ' turned down.'))
  }
  function removeMember(server, c, u, why) {
    let i = placeIn(c, u)
    if (i < 0) return
    let m = c.members[i]
    c.members.splice(i, 1)
    if (c.members.length === 0) {
      delete db.crews[c.id]
      server.tell(tag().append(Text.yellow(full(c))).append(Text.gray(' have disbanded.')))
    } else {
      tellCrew(server, c, tag().append(Text.yellow(m.n)).append(Text.white(why)))
      if (i === 0) tellCrew(server, c, tag().append(Text.yellow(c.members[0].n)).append(Text.white(' is now captain of ')).append(crewText(c)).append(Text.white('.')))
    }
    reindex(); save(server)
    touch(server, u)
    if (db.crews[c.id]) touchAll(server, c)
  }
  function leave(src, p) {
    let c = mine(src, p)
    if (c == null) return 0
    let lone = c.members.length === 1
    removeMember(p.server, c, S.uuidOf(p), ' has left the crew.')
    return ok(src, Text.white(lone ? 'You lowered the flag: ' + full(c) + ' are no more.' : 'You left ' + full(c) + '.'))
  }
  function memberByName(c, raw) {
    let n = String(raw).toLowerCase(), hit = null
    c.members.forEach(m => { if (hit == null && m.n.toLowerCase() === n) hit = m })
    return hit
  }
  function kick(src, p, raw) {
    let c = mine(src, p)
    if (c == null) return 0
    if (!isCaptain(c, p)) return fail(src, 'Only the captain can kick.')
    let m = memberByName(c, raw)
    if (m == null) return fail(src, raw + ' is not in your crew.')
    if (m.u === S.uuidOf(p)) return fail(src, 'You cannot kick yourself: /crew leave.')
    removeMember(p.server, c, m.u, ' was thrown overboard by the captain.')
    let t = online(p.server, m.u)
    if (t != null) t.tell(tag().append(Text.red('You were kicked from ' + full(c) + '.')))
    return 1
  }
  function promote(src, p, raw) {
    let c = mine(src, p)
    if (c == null) return 0
    if (!isCaptain(c, p)) return fail(src, 'Only the captain can promote.')
    let m = memberByName(c, raw), i = m ? placeIn(c, m.u) : -1
    if (i < 0) return fail(src, raw + ' is not in your crew.')
    if (i === 0) return fail(src, 'That is you.')
    if (i === 1) return fail(src, m.n + ' is already vice captain. /crew transfer ' + m.n + ' makes them captain.')
    let other = c.members[i - 1]
    c.members[i - 1] = m; c.members[i] = other
    save(p.server)
    tellCrew(p.server, c, tag().append(Text.yellow(m.n)).append(Text.white(' is now ' + placeName(i - 1) + ' (bounty x' + multAt(i - 1) + ').')))
    return 1
  }
  function transfer(src, p, raw) {
    let c = mine(src, p)
    if (c == null) return 0
    if (!isCaptain(c, p)) return fail(src, 'Only the captain can hand over the crew.')
    let m = memberByName(c, raw), i = m ? placeIn(c, m.u) : -1
    if (i < 0) return fail(src, raw + ' is not in your crew.')
    if (i === 0) return fail(src, 'You are already the captain.')
    let me = c.members[0]
    c.members.splice(i, 1)
    c.members.splice(0, 1, m)
    c.members.splice(1, 0, me)
    save(p.server)
    tellCrew(p.server, c, tag().append(Text.yellow(m.n)).append(Text.white(' is now captain of ')).append(crewText(c)).append(Text.white('; ' + me.n + ' is vice captain.')))
    touchAll(p.server, c)
    return 1
  }
  function rename(src, p, raw) {
    let c = mine(src, p)
    if (c == null) return 0
    if (!isCaptain(c, p)) return fail(src, 'Only the captain can rename the crew.')
    let n = cleanName(raw), bad = validName(n)
    if (bad) return fail(src, bad)
    let other = findByName(n)
    if (other != null && other.id !== c.id) return fail(src, 'The ' + n + ' Pirates already sail these seas.')
    let old = full(c)
    c.name = n
    save(p.server)
    p.server.tell(tag().append(Text.yellow(old)).append(Text.white(' now sail as ')).append(crewText(c)).append(Text.white('.')))
    touchAll(p.server, c)
    return 1
  }
  function disband(src, p) {
    let c = mine(src, p)
    if (c == null) return 0
    if (!isCaptain(c, p)) return fail(src, 'Only the captain can disband the crew.')
    let us = c.members.map(m => m.u)
    delete db.crews[c.id]
    reindex(); save(p.server)
    p.server.tell(tag().append(Text.yellow(full(c))).append(Text.gray(' have disbanded.')))
    us.forEach(u => touch(p.server, u))
    return 1
  }
  function placeName(i) { return i === 0 ? 'captain' : (i === 1 ? 'vice captain' : 'crewmate #' + (i + 1)) }
  function info(src, server, c) {
    src.sendSystemMessage(Text.gold('==== ').append(crewText(c)).append(Text.gold(' ====')))
    src.sendSystemMessage(Text.gray('Combined bounty: ').append(Text.gold('฿' + words(crewBounty(server, c)))))
    c.members.forEach((m, i) => {
      let p = online(server, m.u)
      src.sendSystemMessage(Text.gray((i + 1) + '. ').append(Text.white(m.n)).append(Text.gray(' - ' + placeName(i) + ', x' + multAt(i) + ', '))
        .append(Text.gold('฿' + words(bountyOfMember(server, m)))).append(p != null ? Text.green(' (online)') : Text.darkGray(' (offline)')))
    })
    return 1
  }
  function list(src, server) {
    let rows = Object.keys(db.crews).map(id => { let c = db.crews[id]; return { c: c, b: crewBounty(server, c) } })
    rows.sort((a, b) => b.b - a.b || (a.c.made || 0) - (b.c.made || 0))
    src.sendSystemMessage(Text.gold('==== The crews on the sea ===='))
    if (rows.length === 0) { src.sendSystemMessage(Text.gray('No crew sails yet. /crew create <name> raises the first flag.')); return 1 }
    rows.forEach((r, i) => {
      let line = Text.gray((i + 1) + '. ').append(Text.yellow(full(r.c))).append(Text.white(', ')).append(Text.gold(words(r.b)))
        .append(Text.white(', captain ' + r.c.members[0].n))
      try { line = line.clickRunCommand('/crew info ' + r.c.name).hover(Text.gray(r.c.members.length + ' member' + (r.c.members.length === 1 ? '' : 's') + ': ' + r.c.members.map(m => m.n).join(', '))) } catch (x) { }
      src.sendSystemMessage(line)
    })
    return 1
  }
  S.crewListLines = function (server) {
    ensure(server)
    let rows = Object.keys(db.crews).map(id => { let c = db.crews[id]; return { c: c, b: crewBounty(server, c) } })
    rows.sort((a, b) => b.b - a.b || (a.c.made || 0) - (b.c.made || 0))
    return rows.map(r => full(r.c) + ', ' + words(r.b) + ', captain ' + r.c.members[0].n)
  }
  function say(src, p, msg) {
    let c = mine(src, p)
    if (c == null) return 0
    tellCrew(p.server, c, Text.gold('[' + c.name + '] ').append(Text.yellow(String(p.username) + ': ')).append(Text.white(String(msg))))
    return 1
  }
  function help(src, p) {
    let c = p != null ? crewOfUuid(S.uuidOf(p)) : null
    if (c != null) info(src, p.server, c)
    else src.sendSystemMessage(tag().append(Text.white('You sail alone. ')).append(Text.gray(pending(S.uuidOf(p)).length ? 'You have an invitation: /crew accept' : '')))
    src.sendSystemMessage(Text.gray('/crew create <name> | invite <player> | accept | deny | leave | kick | promote | transfer | rename | disband | info [crew] | list | say <msg>'))
    return 1
  }

  ServerEvents.loaded(event => { try { load(event.server) } catch (x) { console.error('[STODD] Crews: ' + x) } })
  PlayerEvents.loggedIn(event => {
    try {
      let p = event.player
      ensure(p.server)
      let c = crewOfUuid(S.uuidOf(p))
      if (c != null) {
        let m = c.members[placeIn(c, S.uuidOf(p))]
        if (m && m.n !== String(p.username)) { m.n = String(p.username); save(p.server) }   // a new username
      }
      if (pending(S.uuidOf(p)).length) p.tell(tag().append(Text.white('You have an invitation waiting: /crew accept')))
    } catch (x) { S.log('crew login ' + x) }
  })

  ServerEvents.commandRegistry(event => {
    if (!ON) return
    let Commands = event.commands
    let Arguments = event.arguments
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    let me = ctx => { let p = ctx.source.getPlayerOrException(); ensure(p.server); return p }
    let crewNames = (ctx, b) => { try { ensure(ctx.source.getServer()); Object.keys(db.crews).forEach(id => b.suggest(db.crews[id].name)) } catch (x) { } return b.buildFuture() }
    let inviteNames = (ctx, b) => { try { let p = ctx.source.getPlayerOrException(); ensure(p.server); pending(S.uuidOf(p)).forEach(i => b.suggest(db.crews[i.c].name)) } catch (x) { } return b.buildFuture() }
    let memberNames = (ctx, b) => { try { let p = ctx.source.getPlayerOrException(); ensure(p.server); let c = crewOfUuid(S.uuidOf(p)); if (c) c.members.forEach(m => b.suggest(m.n)) } catch (x) { } return b.buildFuture() }
    let memberArg = (name, fn) => Commands.literal(name).then(Commands.argument('member', StrArg.word()).suggests(memberNames)
      .executes(ctx => fn(ctx.source, me(ctx), StrArg.getString(ctx, 'member'))))
    event.register(Commands.literal('crew')
      .executes(ctx => help(ctx.source, me(ctx)))
      .then(Commands.literal('create').then(Commands.argument('name', StrArg.greedyString())
        .executes(ctx => create(ctx.source, me(ctx), StrArg.getString(ctx, 'name')))))
      .then(Commands.literal('invite').then(Commands.argument('player', Arguments.PLAYER.create(event))
        .executes(ctx => invite(ctx.source, me(ctx), Arguments.PLAYER.getResult(ctx, 'player')))))
      .then(Commands.literal('accept').executes(ctx => accept(ctx.source, me(ctx), null))
        .then(Commands.argument('crew', StrArg.greedyString()).suggests(inviteNames).executes(ctx => accept(ctx.source, me(ctx), StrArg.getString(ctx, 'crew')))))
      .then(Commands.literal('deny').executes(ctx => deny(ctx.source, me(ctx), null))
        .then(Commands.argument('crew', StrArg.greedyString()).suggests(inviteNames).executes(ctx => deny(ctx.source, me(ctx), StrArg.getString(ctx, 'crew')))))
      .then(Commands.literal('leave').executes(ctx => leave(ctx.source, me(ctx))))
      .then(memberArg('kick', kick))
      .then(memberArg('promote', promote))
      .then(memberArg('transfer', transfer))
      .then(Commands.literal('rename').then(Commands.argument('name', StrArg.greedyString())
        .executes(ctx => rename(ctx.source, me(ctx), StrArg.getString(ctx, 'name')))))
      .then(Commands.literal('disband').executes(ctx => disband(ctx.source, me(ctx))))
      .then(Commands.literal('list').executes(ctx => { ensure(ctx.source.getServer()); return list(ctx.source, ctx.source.getServer()) }))
      .then(Commands.literal('info').executes(ctx => { let p = me(ctx), c = mine(ctx.source, p); return c ? info(ctx.source, p.server, c) : 0 })
        .then(Commands.argument('crew', StrArg.greedyString()).suggests(crewNames).executes(ctx => {
          ensure(ctx.source.getServer())
          let c = findByName(StrArg.getString(ctx, 'crew'))
          return c ? info(ctx.source, ctx.source.getServer(), c) : fail(ctx.source, 'No crew by that name sails these seas.')
        })))
      .then(Commands.literal('say').then(Commands.argument('message', StrArg.greedyString())
        .executes(ctx => say(ctx.source, me(ctx), StrArg.getString(ctx, 'message')))))
    )
  })
})()
