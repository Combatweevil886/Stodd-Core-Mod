// priority: 590
// TITLES AND BOUNTIES
//   Every player has a title (from the strongest boss they helped kill) and a bounty in Berries. Both are shown on the name tag
//   above their head through a scoreboard team of their own (prefix = the title, coloured by the player's level; suffix = the
//   bounty), or with display = below_name / both as a score line under the name.
//   Bosses raise the bounty; killing a player pays a reward and takes a share of the loser's bounty.
//   Every kind of boss a player has beaten unlocks its title: /stodd title lists them and /stodd title set <title> shows one.
// Settings: bounty in 00_config.js / config/stodd/progression.toml.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 32_bounty.js disabled'); return }
  let B = S.cfg.bounty || { enabled: false }
  if (B.enabled === false) return
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let UUID = S.J.UUID
  let CompoundTag = S.J.CompoundTag

  let DISPLAY = String(B.display || 'suffix').toLowerCase()
  let USE_SUFFIX = DISPLAY === 'suffix' || DISPLAY === 'both'
  let USE_BELOW = DISPLAY === 'below_name' || DISPLAY === 'both'
  let MAX = Math.max(0, num(B.maxBounty, 999000000000))
  let OBJ = 'stodd_bounty'
  let INT_MAX = 2147483647

  let TITLES = {}
  let FIXED = {}      // boss id -> a bounty of its own (Vihitor: 900,000,000), whatever its health
  let STYLE_OF = {}   // title text -> style name (bounty.titleStyles)
  ;(global.stoddBossTitleDefaults || []).concat(B.bossTitles || []).forEach(t => {
    if (!t || !t.boss) return
    let id = String(t.boss)
    if (t.title) TITLES[id] = String(t.title)
    if (typeof t.bounty === 'number' && t.bounty > 0) FIXED[id] = t.bounty
    if (t.style && TITLES[id]) STYLE_OF[TITLES[id]] = String(t.style)
  })
  let STYLES = B.titleStyles || {}
  let Serializer = null
  try { Serializer = Java.loadClass('net.minecraft.network.chat.Component$Serializer') } catch (x) { }
  let COLORS = (B.levelColors || []).slice().filter(c => c && c.color).sort((a, b) => num(a.level, 1) - num(b.level, 1))

  // ------------------------------------------------------------ numbers
  // 30000000 -> "30M", 1250000000 -> "1.25B" (rounded down, so it never shows more than the player has)
  function compact(n) {
    n = Math.max(0, Math.floor(n))
    let units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]
    for (let i = 0; i < units.length; i++) {
      let v = units[i][0]
      if (n < v) continue
      let x = n / v
      let d = x >= 100 ? 0 : (x >= 10 ? 1 : 2)
      let f = Math.pow(10, d)
      let s = String(Math.floor(x * f) / f)
      return s + units[i][1]
    }
    return String(n)
  }
  // 30000000 -> "30,000,000"
  function full(n) {
    let s = String(Math.max(0, Math.floor(n)))
    let out = ''
    while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3) }
    return s + out
  }
  // rewards are rounded to 3 significant figures (123,456,789 -> 123,000,000), like a wanted poster
  function nice(n) {
    n = Math.max(0, Math.floor(n))
    if (n < 1000) return n
    let p = Math.pow(10, Math.floor(Math.log(n) / 2.302585092994046) - 2)
    return Math.floor(n / p) * p
  }
  S.formatBerries = compact
  S.formatBerriesFull = full

  // -------------------------------------------------------------- data
  function bountyOf(p) { return Math.max(0, Number(S.data(p).getLong('bounty'))) }
  function setBounty(p, v) {
    v = Math.max(0, Math.min(MAX, Math.floor(v)))
    S.data(p).putLong('bounty', v)
    record(p)
    return v
  }
  S.getBounty = bountyOf
  S.addBounty = function (p, amount) { return setBounty(p, bountyOf(p) + amount) }

  // Every title a player has earned: one per kind of boss they helped kill (bTitles: boss id -> title, bPows: boss id -> strength)
  function earned(p) {
    let d = S.data(p)
    let out = []
    if (!d.contains('bTitles')) return out
    let ts = d.getCompound('bTitles'), pw = d.getCompound('bPows')
    ts.getAllKeys().forEach(k => out.push({ type: String(k), title: String(ts.getString(k)), power: Number(pw.getDouble(k)) }))
    out.sort((a, b) => b.power - a.power)
    return out
  }
  S.earnedTitles = earned
  // The title shown: the one the player picked (/stodd title set) if they still hold it, otherwise their strongest boss's
  function titleOf(p) {
    let d = S.data(p)
    let chosen = String(d.getString('bChosen'))
    if (chosen !== '' && B.playerChoice !== false) {
      if (chosen === 'none') return ''
      let ts = d.contains('bTitles') ? d.getCompound('bTitles') : null
      if (ts != null) { let hit = false; ts.getAllKeys().forEach(k => { if (String(ts.getString(k)) === chosen) hit = true }); if (hit) return chosen }
    }
    let t = String(d.getString('bTitle'))
    return t !== '' ? t : String(B.noTitle || '')
  }
  S.getTitle = titleOf
  function picked(p) { return B.playerChoice !== false && String(S.data(p).getString('bChosen')) !== '' }

  function levelColor(level) {
    let c = 'white'
    for (let i = 0; i < COLORS.length; i++) if (level >= num(COLORS[i].level, 1)) c = String(COLORS[i].color)
    return c
  }
  S.levelColor = levelColor
  function atMax(p) { return S.getLevel(p) >= S.maxLevelOf(S.getOrigin(p)) }

  // A server-wide record of everyone's bounty, for /stodd bounty top (offline players included)
  function board(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_bounty')) pd.put('stodd_bounty', new CompoundTag())
    return pd.getCompound('stodd_bounty')
  }
  function record(p) {
    try {
      let e = new CompoundTag()
      e.putString('n', String(p.username))
      e.putLong('b', bountyOf(p))
      e.putString('t', titleOf(p))
      e.putInt('l', S.getLevel(p))
      board(p.server).put(S.uuidOf(p), e)
    } catch (x) { S.log('bounty record ' + x) }
  }

  // ------------------------------------------------------- styled titles
  // A title with a style (bossTitles[].style -> titleStyles) is drawn letter by letter in a gradient, bold, between
  // decorations; the brackets round it keep the colour of the player's level.
  function rgb(c) {
    let m = /^#?([0-9a-f]{6})$/i.exec(String(c))
    if (!m) return [255, 255, 255]
    let n = parseInt(m[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  function hex(r, g, b) {
    let h = ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16)
    return '#' + h.substring(1).toUpperCase()
  }
  function gradient(text, colors) {
    let cols = (colors && colors.length ? colors : ['#FFFFFF']).map(rgb)
    let letters = 0
    for (let i = 0; i < text.length; i++) if (text.charAt(i) !== ' ') letters++
    let out = [], k = 0
    for (let i = 0; i < text.length; i++) {
      let ch = text.charAt(i)
      if (ch === ' ') { out.push({ text: ' ' }); continue }
      let f = letters <= 1 ? 0 : k / (letters - 1) * (cols.length - 1)
      let a = Math.min(cols.length - 1, Math.floor(f)), b = Math.min(cols.length - 1, a + 1), u = f - a
      out.push({ text: ch, color: hex(cols[a][0] + (cols[b][0] - cols[a][0]) * u, cols[a][1] + (cols[b][1] - cols[a][1]) * u, cols[a][2] + (cols[b][2] - cols[a][2]) * u) })
      k++
    }
    return out
  }
  function styleOf(t) {
    let s = STYLE_OF[t]
    return s != null && STYLES[s] ? STYLES[s] : null
  }
  // the title as a JSON text component; fmt = titleFormat ('[{title}] ') or null for the bare title
  function titleJson(t, color, bold, fmt) {
    let before = '', after = ''
    if (fmt != null) {
      let i = fmt.indexOf('{title}')
      before = i < 0 ? '' : fmt.substring(0, i)
      after = i < 0 ? fmt : fmt.substring(i + 7)
    }
    let st = styleOf(t)
    if (st == null) return { text: before + t + after, color: color, bold: !!bold }
    let cols = st.colors || ['#FFD54A', '#FFFFFF', '#5CF6FF']
    let extra = []
    if (before !== '') extra.push({ text: before, color: color, bold: !!bold })
    if (st.decor) extra.push({ text: String(st.decor) + ' ', color: st.decorColor || cols[0], bold: true })
    gradient(t, cols).forEach(x => { x.bold = st.bold !== false; extra.push(x) })
    if (st.decor) extra.push({ text: ' ' + String(st.decor), color: st.decorColor || cols[cols.length - 1], bold: true })
    if (after !== '') extra.push({ text: after, color: color, bold: !!bold })
    return { text: '', extra: extra }
  }
  function toText(json) {
    try { if (Serializer != null) return Serializer.fromJson(JSON.stringify(json)) } catch (x) { }
    let plain = json.text || ''
    ;(json.extra || []).forEach(e => { plain += e.text })
    return Text.of(plain).color(json.color || 'white')
  }
  S.titleJson = titleJson
  S.titleComponent = function (t, color, bold) { return toText(titleJson(t, color, bold, null)) }

  // Title text component for chat, coloured by level
  function titleText(p) {
    let t = titleOf(p)
    if (t === '') return Text.of('')
    return toText(titleJson(t, levelColor(S.getLevel(p)), !!(B.boldAtMaxLevel && atMax(p)), null))
  }
  function berries(n) { return Text.of('\u0E3F' + full(n)).color(String(B.bountyColor || 'gold')) }
  function tellAll(server, msg) { if (B.announce !== false) server.tell(msg) }

  // ----------------------------------------------------------- display
  let shown = new Map() // uuid -> what was last sent to the scoreboard
  function teamName(p) { return 'stb_' + S.uuidOf(p).replace(/-/g, '').substring(0, 12) }
  function foreignTeam(p) {
    try {
      let t = p.getTeam()
      if (t == null) return false
      return String(t.getName()).indexOf('stb_') !== 0
    } catch (x) { return false }
  }
  function refresh(p, force) {
    if (p == null || !p.isPlayer()) return
    let server = p.server
    let k = S.uuidOf(p)
    if (B.respectOtherTeams !== false && foreignTeam(p)) { shown.set(k, 'foreign'); return }
    let t = titleOf(p)
    let prefix = { text: '' }
    if (t !== '') prefix = titleJson(t, levelColor(S.getLevel(p)), !!(B.boldAtMaxLevel && atMax(p)), String(B.titleFormat == null ? '[{title}] ' : B.titleFormat))
    let b = bountyOf(p)
    let suffix = USE_SUFFIX ? { text: ' \u0E3F' + compact(b), color: String(B.bountyColor || 'gold'), bold: false } : { text: '' }
    let pj = JSON.stringify(prefix), sj = JSON.stringify(suffix)
    let key = pj + '|' + sj + '|' + (USE_BELOW ? b : '')
    if (!force && shown.get(k) === key) return
    shown.set(k, key)
    let tn = teamName(p), n = p.username
    S.run(server, 'team add ' + tn)
    S.run(server, 'team join ' + tn + ' ' + n)
    S.run(server, 'team modify ' + tn + ' prefix ' + pj)
    S.run(server, 'team modify ' + tn + ' suffix ' + sj)
    if (USE_BELOW) S.run(server, 'scoreboard players set ' + n + ' ' + OBJ + ' ' + Math.min(INT_MAX, b))
  }
  S.refreshBounty = refresh

  ServerEvents.loaded(event => {
    let s = event.server
    if (USE_BELOW) {
      S.run(s, 'scoreboard objectives add ' + OBJ + ' dummy ' + JSON.stringify({ text: '\u0E3F Bounty', color: String(B.bountyColor || 'gold') }))
      S.run(s, 'scoreboard objectives setdisplay belowName ' + OBJ)
    } else S.run(s, 'scoreboard objectives remove ' + OBJ)
  })
  PlayerEvents.loggedIn(event => {
    let p = event.player
    shown.delete(S.uuidOf(p))
    // 3.4.8 kept only the strongest boss's title: carry it into the list of earned titles
    try {
      let d = S.data(p), bb = String(d.getString('bBoss'))
      if (bb !== '') {
        if (!d.contains('bTitles')) d.put('bTitles', new CompoundTag())
        if (!d.contains('bPows')) d.put('bPows', new CompoundTag())
        if (!d.getCompound('bTitles').contains(bb)) { d.getCompound('bTitles').putString(bb, String(d.getString('bTitle'))); d.getCompound('bPows').putDouble(bb, d.getDouble('bPower')) }
      }
    } catch (x) { S.log('bounty migrate ' + x) }
    record(p)
    // after 20_levels.js has set the level up
    event.server.scheduleInTicks(40, () => { try { refresh(event.player, true) } catch (x) { S.log('bounty login ' + x) } })
  })
  PlayerEvents.loggedOut(event => {
    let p = event.player
    shown.delete(S.uuidOf(p))
    if (!foreignTeam(p)) S.run(p.server, 'team remove ' + teamName(p))
  })
  // level changes come from several places (kills, level links, /stodd setlevel): look every 2 s, send only what changed
  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 40 !== 0) return
    try { event.server.getPlayerList().getPlayers().forEach(p => refresh(p, false)) } catch (x) { S.log('bounty tick ' + x) }
  })

  // ------------------------------------------------------ boss credit
  // 3.10: a boss always pays. Before, only a hit whose damage named the player counted, and only the death event paid out:
  // many mods' powers (Devil Fruits, cursed techniques, cyberware) deal damage that names nobody, and many bosses end
  // with a death animation and a plain removal instead of that event - so the title and the bounty never came. Now:
  //   * damage that names nobody counts for the players fighting near the boss (creditRadius);
  //   * the death is caught three ways: KubeJS's death event, Forge's own (startup script), and a sweep of the bosses
  //     players have hurt, for one that is gone with no health left; each boss pays once;
  //   * with no hitter at all, the player nearest the boss when it falls gets it (helpers near it a share).
  let hitters = new Map()   // boss uuid -> Map(player uuid -> game time of their last hit)
  let tracked = new Map()   // boss uuid -> { e: the boss, last: game time it was last hurt }
  let paid = new Map()      // boss uuid -> game time it was credited (each boss pays once)
  let RADIUS = num(B.creditRadius, 40)
  function nearPlayers(v, r) {
    let out = []
    try {
      let r2 = r * r
      v.level.getPlayers().forEach(p => {
        try {
          if (p.isSpectator() || !p.isAlive()) return
          let dx = Number(p.getX()) - Number(v.getX()), dy = Number(p.getY()) - Number(v.getY()), dz = Number(p.getZ()) - Number(v.getZ())
          let d = dx * dx + dy * dy + dz * dz
          if (d <= r2) out.push({ p: p, d: d })
        } catch (x) { }
      })
    } catch (x) { }
    out.sort((a, b) => a.d - b.d)
    return out.map(o => o.p)
  }
  function noteHit(v, src) {
    let id = S.uuidOf(v), now = Number(v.level.getGameTime())
    if (!hitters.has(id)) hitters.set(id, new Map())
    let hs = hitters.get(id)
    let p = S.responsiblePlayer(src)
    if (p != null) hs.set(S.uuidOf(p), now)
    else nearPlayers(v, RADIUS).forEach(q => hs.set(S.uuidOf(q), now))   // a power whose damage names nobody
    tracked.set(id, { e: v, last: now })
  }
  EntityEvents.hurt(event => {
    try {
      let v = event.entity
      if (v == null || v.isPlayer() || !S.isBoss(v)) return
      noteHit(v, event.source)
    } catch (x) { S.log('bounty hurt ' + x) }
  })

  function online(server, uuid) {
    try { return server.getPlayerList().getPlayer(UUID.fromString(uuid)) } catch (x) { return null }
  }
  function bossName(e) {
    try { return String(S.typeObj(e).getDescription().getString()) } catch (x) { }
    try { let pd = e.getPersistentData(); if (pd.contains('stodd_bname')) return String(pd.getString('stodd_bname')) } catch (x) { }
    return S.typeId(e)
  }
  function titleFor(typeId, name) {
    if (TITLES[typeId]) return TITLES[typeId]
    return String(B.autoTitle || '{boss} Slayer').replace('{boss}', name)
  }

  function creditBoss(p, info, share) {
    let d = S.data(p)
    if (!d.contains('bKills')) d.put('bKills', new CompoundTag())
    if (!d.contains('bTitles')) d.put('bTitles', new CompoundTag())
    if (!d.contains('bPows')) d.put('bPows', new CompoundTag())
    let kills = d.getCompound('bKills'), ts = d.getCompound('bTitles'), pw = d.getCompound('bPows')
    let before = kills.getInt(info.type)
    kills.putInt(info.type, before + 1)
    let unlocked = !ts.contains(info.type)
    ts.putString(info.type, info.title)
    if (info.power > pw.getDouble(info.type)) pw.putDouble(info.type, info.power)
    let amount = nice(info.power * num(B.berriesPerHealth, 100000) * share * (before > 0 ? num(B.repeatShare, 0.25) : 1))
    let total = S.addBounty(p, amount)
    let msg = Text.gold('[Bounty] ').append(Text.white(info.name + (share < 1 ? ' (assist)' : '') + ': ')).append(berries(amount))
      .append(Text.gray('  Bounty: ')).append(berries(total))
    p.tell(msg)
    let strongest = info.power > d.getDouble('bPower')
    if (strongest) {
      d.putDouble('bPower', info.power)
      d.putString('bBoss', info.type)
      d.putString('bTitle', info.title)
    }
    record(p)
    let legendary = styleOf(info.title) != null
    if (strongest && !picked(p)) {
      S.run(p.server, 'title ' + p.username + ' times 10 ' + (legendary ? 90 : 50) + ' 20')
      S.run(p.server, 'title ' + p.username + ' subtitle ' + JSON.stringify({ text: legendary ? 'Legendary title' : 'New title', color: legendary ? 'gold' : 'gray' }))
      S.run(p.server, 'title ' + p.username + ' title ' + JSON.stringify(titleJson(info.title, levelColor(S.getLevel(p)), true, null)))
      if (legendary) S.run(p.server, 'execute at ' + p.username + ' run playsound minecraft:ui.toast.challenge_complete master ' + p.username + ' ~ ~ ~ 1 0.8')
      tellAll(p.server, Text.gold('[Title] ').append(Text.yellow(p.username)).append(Text.white(' is now known as ')).append(titleText(p))
        .append(Text.white(' for defeating ' + info.name + '.')))
    } else if (unlocked && B.playerChoice !== false) {
      p.tell(Text.gold('[Title] ').append(Text.white('Unlocked ')).append(toText(titleJson(info.title, levelColor(S.getLevel(p)), false, null)))
        .append(Text.gray('. Show it with /stodd title set ' + info.title)))
    }
    refresh(p, false)
  }

  EntityEvents.death(event => {
    let v = event.entity
    if (v == null) return
    try {
      if (v.isPlayer()) onPlayerDeath(event)
      else if (S.isBoss(v)) onBossDeath(v, event.source)
    } catch (x) { S.log('bounty death ' + x) }
  })
  // 3.10: Forge's own death event (forwarded by the startup script), for a death KubeJS's event did not see
  global.stoddBossDeath = function (e) {
    try {
      let v = e.getEntity()
      if (v == null || v.isPlayer() || !S.isBoss(v)) return
      onBossDeath(v, e.getSource())
    } catch (x) { S.log('bounty forge death ' + x) }
  }

  function infoOf(v) {
    // a boss can carry its own id and name (56_vihitor.js: Vihitor keeps his whatever body he wears)
    let pd = v.getPersistentData()
    let type = pd.contains('stodd_boss_id') ? String(pd.getString('stodd_boss_id')) : S.typeId(v)
    let name = pd.contains('stodd_boss_name') ? String(pd.getString('stodd_boss_name')) : bossName(v)
    // strength = max health, or for a boss with a fixed bounty the health that bounty stands for (900M = 9,000)
    let power = FIXED[type] ? FIXED[type] / num(B.berriesPerHealth, 100000) : Number(v.getMaxHealth())
    return { type: type, name: name, title: titleFor(type, name), power: power }
  }
  // who gets this boss: its hitters of the last helperWindowTicks (a share each), its killer in full; with nobody,
  // whoever the game credits with the kill, else the last hitter, else the player nearest it
  function creditsOf(v, src) {
    let id = S.uuidOf(v), now = Number(v.level.getGameTime())
    let win = num(B.helperWindowTicks, 600), share = num(B.helperShare, 0.5)
    let credit = new Map(), last = null, lastT = -1
    let hs = hitters.get(id)
    if (hs) hs.forEach((t, u) => { if (now - t <= win) { credit.set(u, share); if (t > lastT) { lastT = t; last = u } } })
    let killer = src != null ? S.responsiblePlayer(src) : null
    if (killer == null) { try { let k = v.getKillCredit(); if (k != null && k.isPlayer()) killer = k } catch (x) { } }
    if (killer != null) credit.set(S.uuidOf(killer), 1)
    else if (last != null) credit.set(last, 1)
    if (credit.size === 0) nearPlayers(v, RADIUS).forEach((p, i) => credit.set(S.uuidOf(p), i === 0 ? 1 : share))
    return credit
  }
  function payOut(v, credit) {
    let server = v.getServer(), info = infoOf(v), names = []
    credit.forEach((share, u) => {
      let p = online(server, u)
      if (p == null) return
      try { creditBoss(p, info, share); names.push(p.username + (share < 1 ? ' (assist)' : '')) } catch (x) { S.log('bounty credit ' + x) }
    })
    console.info('[STODD] Bounty: ' + info.name + ' (' + info.type + ') fell; ' + (names.length ? 'credited ' + names.join(', ') : 'no player to credit'))
  }
  function onBossDeath(v, src) {
    let id = S.uuidOf(v), server = v.getServer()
    if (paid.has(id)) return
    let credit = creditsOf(v, src)
    paid.set(id, Number(v.level.getGameTime()))
    // a mod that cancels the death (a totem, a second phase) leaves the boss alive: no credit then
    server.scheduleInTicks(1, () => {
      try {
        if (v.isAlive() && Number(v.getHealth()) > 0) { paid.delete(id); return }
        hitters.delete(id); tracked.delete(id)
        payOut(v, credit)
      } catch (x) { S.log('bounty boss ' + x) }
    })
  }
  // the sweep: a boss players hurt that is now gone with no health left (or removed as killed) died without the event
  let sweep = 0
  ServerEvents.tick(event => {
    if (++sweep % 20 !== 7 || tracked.size === 0) return
    let now = -1, done = []
    tracked.forEach((t, id) => {
      try {
        let e = t.e
        if (now < 0) now = Number(e.level.getGameTime())
        let gone = false
        try { gone = e.isRemoved() || !e.isAlive() } catch (x) { gone = true }
        if (!gone) { if (now - t.last > 12000) done.push(id); return }   // not hurt for 10 minutes: forget it
        done.push(id)
        let reason = ''
        try { reason = String(e.getRemovalReason()) } catch (x) { }
        let dead = false
        try { dead = Number(e.getHealth()) <= 0 } catch (x) { }
        if (reason === 'KILLED') dead = true
        if (/UNLOADED|CHANGED_DIMENSION/.test(reason)) dead = false
        if (!dead || paid.has(id)) return
        paid.set(id, now)
        payOut(e, creditsOf(e, null))
        hitters.delete(id)
      } catch (x) { done.push(id) }
    })
    done.forEach(id => tracked.delete(id))
    if (paid.size > 200) { let keep = []; paid.forEach((t, id) => { if (now - t < 6000) keep.push([id, t]) }); paid.clear(); keep.forEach(k => paid.set(k[0], k[1])) }
  })

  // ----------------------------------------------------------------- PvP
  let lastClaim = new Map() // "winner>loser" -> game time
  function onPlayerDeath(event) {
    let victim = event.entity, server = victim.getServer()
    let killer = S.responsiblePlayer(event.source)
    if (killer == null) { try { let kc = victim.getKillCredit(); if (kc != null && kc.isPlayer()) killer = kc } catch (x) { } }
    if (killer == null || !killer.isPlayer()) return
    let ku = S.uuidOf(killer), vu = S.uuidOf(victim)
    if (ku === vu) return
    let vLevel = S.getLevel(victim)
    server.scheduleInTicks(1, () => {
      try {
        if (victim.isAlive() && victim.getHealth() > 0) return
        let k = online(server, ku)
        if (k == null) return
        let loser = online(server, vu) || victim
        let now = Number(k.level.getGameTime())
        let key = ku + '>' + vu
        let cd = num(B.pvpCooldownTicks, 12000)
        if (lastClaim.has(key) && now - lastClaim.get(key) < cd) {
          k.tell(Text.gold('[Bounty] ').append(Text.gray('No bounty for taking down ' + loser.username + ' again so soon.')))
          return
        }
        lastClaim.set(key, now)
        let vb = bountyOf(loser)
        let steal = Math.floor(vb * Math.max(0, Math.min(1, num(B.stealShare, 0.25))))
        let reward = nice(num(B.pvpBase, 5000000) + num(B.pvpPerLevel, 1000000) * vLevel)
        if (steal > 0) setBounty(loser, vb - steal)
        let total = S.addBounty(k, reward + steal)
        let msg = Text.gold('[Bounty] ').append(Text.yellow(k.username)).append(Text.white(' took down ')).append(Text.yellow(loser.username))
        if (steal > 0) msg = msg.append(Text.white(' and claimed ')).append(berries(steal)).append(Text.white(' of their bounty'))
        msg = msg.append(Text.white(' (+')).append(berries(reward)).append(Text.white('). Bounty now ')).append(berries(total)).append(Text.white('.'))
        if (B.announce !== false) server.tell(msg)
        else { k.tell(msg); loser.tell(msg) }
        refresh(k, false)
        refresh(loser, false)
      } catch (x) { S.log('bounty pvp ' + x) }
    })
  }

  // ------------------------------------------------------------ commands
  function info(src, p) {
    let d = S.data(p)
    src.sendSystemMessage(Text.gold('==== Wanted: ').append(Text.yellow(p.username)).append(Text.gold(' ====')))
    src.sendSystemMessage(Text.gray('Title: ').append(titleOf(p) === '' ? Text.gray('none') : titleText(p))
      .append(Text.gray('  (colour = level ' + S.getLevel(p) + ')')))
    src.sendSystemMessage(Text.gray('Bounty: ').append(berries(bountyOf(p))))
    let boss = String(d.getString('bBoss'))
    if (boss !== '') src.sendSystemMessage(Text.gray('Strongest boss: ').append(Text.white(boss + ' (strength ' + Math.round(d.getDouble('bPower')) + ')')))
    return 1
  }
  function top(src) {
    let bd = board(src.getServer())
    let rows = []
    bd.getAllKeys().forEach(k => { let e = bd.getCompound(k); rows.push({ n: String(e.getString('n')), b: Number(e.getLong('b')), t: String(e.getString('t')), l: e.getInt('l') }) })
    rows.sort((a, b) => b.b - a.b)
    src.sendSystemMessage(Text.gold('==== Most Wanted ===='))
    if (rows.length === 0) src.sendSystemMessage(Text.gray('Nobody has a bounty yet.'))
    rows.slice(0, 10).forEach((r, i) => {
      let line = Text.gray((i + 1) + '. ')
      if (r.t !== '') line = line.append(toText(titleJson(r.t, levelColor(Math.max(1, r.l)), false, '[{title}] ')))
      src.sendSystemMessage(line.append(Text.white(r.n + ' ')).append(berries(r.b)))
    })
    return 1
  }

  // /stodd title: the titles you have earned, strongest boss first; click one (or /stodd title set <title | number>) to show it
  function listTitles(src, p) {
    let list = earned(p), cur = titleOf(p), col = levelColor(S.getLevel(p))
    src.sendSystemMessage(Text.gold('==== Your titles ====').append(Text.gray(picked(p) ? '  (picked)' : '  (automatic: strongest boss)')))
    if (list.length === 0) { src.sendSystemMessage(Text.gray('None yet. Defeat a boss to earn its title.')); return 1 }
    list.forEach((e, i) => {
      let line = Text.gray((i + 1) + '. ').append(toText(titleJson(e.title, col, false, null))).append(Text.gray('  (' + e.type + ')'))
      if (e.title === cur) line = line.append(Text.green('  <- showing'))
      try { line = line.clickRunCommand('/stodd title set ' + e.title).hover(Text.gray('Click to show this title')) } catch (x) { }
      src.sendSystemMessage(line)
    })
    src.sendSystemMessage(Text.gray('/stodd title set <title or number>   /stodd title auto   /stodd title none'))
    return 1
  }
  function chooseTitle(src, p, wanted) {
    if (B.playerChoice === false) { src.sendSystemMessage(Text.red('Choosing titles is turned off on this server.')); return 0 }
    let list = earned(p)
    let w = String(wanted).trim(), hit = null
    if (/^[0-9]+$/.test(w)) hit = list[Number(w) - 1] || null
    if (hit == null) list.forEach(e => { if (hit == null && e.title.toLowerCase() === w.toLowerCase()) hit = e })
    if (hit == null) { src.sendSystemMessage(Text.red('You have not earned "' + w + '". /stodd title lists the ones you have.')); return 0 }
    S.data(p).putString('bChosen', hit.title)
    record(p); refresh(p, true)
    src.sendSystemMessage(Text.green('Now showing ').append(titleText(p)).append(Text.green('.')))
    return 1
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let Arguments = event.arguments
    let LongArg = Java.loadClass('com.mojang.brigadier.arguments.LongArgumentType')
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    event.register(Commands.literal('stodd').then(Commands.literal('title')
      .executes(ctx => listTitles(ctx.source, ctx.source.getPlayerOrException()))
      .then(Commands.literal('set').then(Commands.argument('title', StrArg.greedyString())
        .suggests((ctx, builder) => {
          try { earned(ctx.source.getPlayerOrException()).forEach(e => builder.suggest(e.title)) } catch (x) { }
          return builder.buildFuture()
        })
        .executes(ctx => chooseTitle(ctx.source, ctx.source.getPlayerOrException(), StrArg.getString(ctx, 'title')))))
      .then(Commands.literal('auto').executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        S.data(p).remove('bChosen'); record(p); refresh(p, true)
        ctx.source.sendSystemMessage(Text.green('Your title follows your strongest boss again: ').append(titleText(p)))
        return 1
      }))
      .then(Commands.literal('none').executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        if (B.playerChoice === false) { ctx.source.sendSystemMessage(Text.red('Choosing titles is turned off on this server.')); return 0 }
        S.data(p).putString('bChosen', 'none'); record(p); refresh(p, true)
        ctx.source.sendSystemMessage(Text.green('Title hidden. /stodd title auto brings it back.'))
        return 1
      }))
    ))
    event.register(Commands.literal('stodd').then(Commands.literal('bounty')
      .executes(ctx => info(ctx.source, ctx.source.getPlayerOrException()))
      .then(Commands.literal('top').executes(ctx => top(ctx.source)))
      .then(Commands.literal('set').requires(src => src.hasPermission(2))
        .then(Commands.argument('target', Arguments.PLAYER.create(event))
          .then(Commands.argument('amount', LongArg.longArg(0)).executes(ctx => {
            let p = Arguments.PLAYER.getResult(ctx, 'target')
            let v = setBounty(p, Number(LongArg.getLong(ctx, 'amount')))
            refresh(p, true)
            ctx.source.sendSystemMessage(Text.green('Set the bounty of ' + p.username + ' to ').append(berries(v)))
            return 1
          }))))
      .then(Commands.literal('resettitle').requires(src => src.hasPermission(2))
        .then(Commands.argument('target', Arguments.PLAYER.create(event)).executes(ctx => {
          let p = Arguments.PLAYER.getResult(ctx, 'target')
          let d = S.data(p)
          d.remove('bTitle'); d.remove('bPower'); d.remove('bBoss'); d.remove('bKills'); d.remove('bTitles'); d.remove('bPows'); d.remove('bChosen')
          record(p); refresh(p, true)
          ctx.source.sendSystemMessage(Text.green('Cleared the title and boss record of ' + p.username))
          return 1
        })))
      .then(Commands.argument('target', Arguments.PLAYER.create(event))
        .executes(ctx => info(ctx.source, Arguments.PLAYER.getResult(ctx, 'target'))))
    ))
  })
})()
