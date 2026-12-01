// priority: 590
// TITLES AND BOUNTIES
//   Every player has a title (from the strongest boss they helped kill) and a bounty in Berries. Both are shown on the name tag
//   above their head through a scoreboard team of their own (prefix = the title, coloured by the player's level; suffix = the
//   bounty), or with display = below_name / both as a score line under the name.
//   Bosses raise the bounty; killing a player pays a reward and takes a share of the loser's bounty.
//   Every kind of boss a player has beaten unlocks its title: /titles (or /stodd title) lists them, numbered, and /titles <n>
//   shows one.
//   4.0: every boss pays each fighter its title and its bounty, whatever ends it (the death event, Forge's, a body that is
//   only removed); the title is given first and on its own, so nothing in the bounty can keep it back. Levelling up pays
//   (levelBounty), and so do the big moments (milestones): a Devil Fruit eaten, a new cursed technique, a new ability or
//   Haki, a new implant. A crew member's gains are multiplied by their place in the crew (80_crews.js); a captain shows
//   "Captain of the <name> Pirates".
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
    n = Number(n)
    if (!isFinite(n)) return 0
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
  S.addBounty = function (p, amount) {
    amount = Number(amount)
    if (!isFinite(amount)) amount = 0
    return setBounty(p, bountyOf(p) + amount)
  }
  // 4.0: a bounty EARNED (a boss, a level, a milestone, a player taken down): the crew multiplier (80_crews.js) on top,
  // rounded like a wanted poster. Returns { amount, total, mult }.
  function gain(p, amount) {
    let mult = 1
    try { if (S.crewMultiplier) mult = Number(S.crewMultiplier(p)) || 1 } catch (x) { S.log('crew multiplier ' + x) }
    let a = Number(amount) * mult
    if (!isFinite(a) || a < 0) a = 0
    a = nice(a)
    return { amount: a, total: S.addBounty(p, a), mult: mult }
  }
  S.gainBounty = gain
  function multText(g) { return g.mult > 1.0001 ? Text.aqua('  (crew x' + (Math.round(g.mult * 100) / 100) + ')') : Text.of('') }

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
    // 4.0: a crew's captain is "Captain of the <name> Pirates" (80_crews.js)
    try { if (S.crewCaptainTitle) { let ct = S.crewCaptainTitle(p); if (ct) return String(ct) } } catch (x) { S.log('captain title ' + x) }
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
  S.recordBounty = record
  // the bounty board's entry of a player who may be offline: { n, b, t, l } or null
  S.bountyBoardEntry = function (server, uuid) {
    try {
      let bd = board(server)
      if (!bd.contains(uuid)) return null
      let e = bd.getCompound(uuid)
      return { n: String(e.getString('n')), b: Number(e.getLong('b')), t: String(e.getString('t')), l: e.getInt('l') }
    } catch (x) { return null }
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
  // 4.0: Forge's LivingDamageEvent too (30_combat.js calls this): a hit KubeJS's hurt event did not see still makes a fighter
  S.bountyNoteHit = function (v, src) {
    try { if (v != null && !v.isPlayer() && S.isBoss(v)) noteHit(v, src) } catch (x) { S.log('bounty note hit ' + x) }
  }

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

  // 4.0: the title first and on its own, then the bounty: a failure in one can no longer keep the other back (before 3.14.3
  // the bounty's rounding came out NaN, the bounty threw, and the title - only made the shown one after it - never came).
  function creditBoss(p, info, share) {
    let d = S.data(p)
    if (!d.contains('bKills')) d.put('bKills', new CompoundTag())
    if (!d.contains('bTitles')) d.put('bTitles', new CompoundTag())
    if (!d.contains('bPows')) d.put('bPows', new CompoundTag())
    let kills = d.getCompound('bKills'), ts = d.getCompound('bTitles'), pw = d.getCompound('bPows')
    let before = kills.getInt(info.type)
    kills.putInt(info.type, before + 1)
    let unlocked = !ts.contains(info.type)
    let strongest = false
    try {
      ts.putString(info.type, info.title)
      if (info.power > pw.getDouble(info.type)) pw.putDouble(info.type, info.power)
      strongest = info.power > d.getDouble('bPower') || String(d.getString('bTitle')) === ''
      if (strongest) {
        d.putDouble('bPower', info.power)
        d.putString('bBoss', info.type)
        d.putString('bTitle', info.title)
      }
    } catch (x) { console.error('[STODD] Bounty: the title of ' + info.name + ' for ' + p.username + ': ' + x) }
    let g = { amount: 0, total: bountyOf(p), mult: 1 }
    try {
      g = gain(p, info.power * num(B.berriesPerHealth, 100000) * share * (before > 0 ? num(B.repeatShare, 0.25) : 1))
      p.tell(Text.gold('[Bounty] ').append(Text.white(info.name + (share < 1 ? ' (assist)' : '') + ': +')).append(berries(g.amount))
        .append(multText(g)).append(Text.gray('  Bounty: ')).append(berries(g.total)))
    } catch (x) { console.error('[STODD] Bounty: the bounty of ' + info.name + ' for ' + p.username + ': ' + x) }
    record(p)
    try {
      let legendary = styleOf(info.title) != null
      if (strongest && !picked(p)) {
        S.run(p.server, 'title ' + p.username + ' times 10 ' + (legendary ? 90 : 50) + ' 20')
        S.run(p.server, 'title ' + p.username + ' subtitle ' + JSON.stringify({ text: legendary ? 'Legendary title' : 'New title', color: legendary ? 'gold' : 'gray' }))
        S.run(p.server, 'title ' + p.username + ' title ' + JSON.stringify(titleJson(info.title, levelColor(S.getLevel(p)), true, null)))
        if (legendary) S.run(p.server, 'execute at ' + p.username + ' run playsound minecraft:ui.toast.challenge_complete master ' + p.username + ' ~ ~ ~ 1 0.8')
        tellAll(p.server, Text.gold('[Title] ').append(Text.yellow(p.username)).append(Text.white(' is now known as '))
          .append(toText(titleJson(info.title, levelColor(S.getLevel(p)), false, null))).append(Text.white(' for defeating ' + info.name + '.')))
      } else if (unlocked) {
        let n = 0
        earned(p).forEach((e, i) => { if (e.type === info.type) n = i + 1 })
        p.tell(Text.gold('[Title] ').append(Text.white('Unlocked ')).append(toText(titleJson(info.title, levelColor(S.getLevel(p)), false, null)))
          .append(Text.gray(B.playerChoice !== false ? '. Show it with /titles ' + n : '.')))
      }
    } catch (x) { S.log('bounty title message ' + x) }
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
    // a mod that cancels the death (a totem, a second phase) leaves the boss alive: no credit then; nor when the boss goes on
    // in another body (4.0: Ryujin's forms - a blow past a threshold kills one body and the next takes over)
    server.scheduleInTicks(3, () => {
      try {
        if (v.isAlive() && Number(v.getHealth()) > 0) { paid.delete(id); return }
        if (nextForm(v)) { paid.delete(id); console.info('[STODD] Bounty: ' + infoOf(v).name + ' goes on in another form - paid when it falls for good'); return }
        hitters.delete(id); tracked.delete(id)
        payOut(v, credit)
      } catch (x) { S.log('bounty boss ' + x) }
    })
  }
  // another living body of the same boss (stodd_boss_id) in another form (stodd_bname) near the one that fell
  function nextForm(v) {
    let pd = v.getPersistentData()
    if (!pd.contains('stodd_boss_id') || !pd.contains('stodd_bname')) return false
    let bid = String(pd.getString('stodd_boss_id')), form = String(pd.getString('stodd_bname'))
    let found = false
    try {
      v.level.getEntities().forEach(e => {
        if (found) return
        try {
          if (e == null || !e.isLiving() || !e.isAlive() || S.uuidOf(e) === S.uuidOf(v)) return
          let q = e.getPersistentData()
          if (!q.contains('stodd_boss_id') || String(q.getString('stodd_boss_id')) !== bid) return
          if (String(q.getString('stodd_bname')) === form) return
          let dx = Number(e.getX()) - Number(v.getX()), dz = Number(e.getZ()) - Number(v.getZ())
          if (dx * dx + dz * dz <= 160 * 160) found = true
        } catch (x) { }
      })
    } catch (x) { }
    return found
  }
  // 4.0: a fight script's own victory pays too (once): a boss its script ends without a death this file saw
  S.bossFell = function (v, src) {
    try {
      if (v == null) return false
      let id = S.uuidOf(v)
      if (paid.has(id)) return false
      paid.set(id, Number(v.level.getGameTime()))
      hitters.delete(id); tracked.delete(id)
      payOut(v, creditsOf(v, src || null))
      return true
    } catch (x) { S.log('bounty boss fell ' + x); return false }
  }
  // the road guardians' victories (59_captain.js, 59_sorcerer.js) call S.roadGuardianBeaten(server, boss, fight): that call
  // pays the fight's body too, if nothing paid it yet. Wrapped lazily, as 70_road_guardians.js loads after this file.
  function wrapGuardians() {
    let g = S.roadGuardianBeaten
    if (typeof g !== 'function' || g.stoddPays === true) return
    let w = function (server, boss, f) {
      server.scheduleInTicks(5, () => { try { if (f && f.boss) S.bossFell(f.boss, null) } catch (x) { S.log('bounty guardian ' + x) } })
      return g(server, boss, f)
    }
    w.stoddPays = true
    S.roadGuardianBeaten = w
  }
  // the sweep: a boss players hurt that is now gone with no health left (or removed as killed) died without the event
  let sweep = 0
  ServerEvents.tick(event => {
    if (sweep % 100 === 0) wrapGuardians()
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

  // ------------------------------------------------------- 4.0: levelling up
  // Reaching a level pays level x low (up to lowUpTo) or level x high (above it), once per level per player. The highest
  // level paid is kept (bLvlPaid): a level lost and gained again pays nothing, and so does an operator setting it back.
  let LB = B.levelBounty || {}
  function levelWorth(l) { return l <= num(LB.lowUpTo, 10) ? l * num(LB.low, 100000) : l * num(LB.high, 10000000) }
  S.levelBountyOf = levelWorth
  function payLevels(p) {
    if (LB.enabled === false) return 0
    let d = S.data(p), lvl = S.getLevel(p)
    if (!d.contains('bLvlPaid')) d.putInt('bLvlPaid', LB.retroactive === false ? lvl : 1)
    let paidTo = d.getInt('bLvlPaid')
    if (lvl <= paidTo) return 0
    let sum = 0
    for (let l = paidTo + 1; l <= lvl; l++) sum += levelWorth(l)
    d.putInt('bLvlPaid', lvl)
    let g = gain(p, sum)
    if (g.amount > 0) {
      p.tell(Text.gold('[Bounty] ').append(Text.white(lvl - paidTo > 1 ? 'Levels ' + (paidTo + 1) + '-' + lvl + ': +' : 'Level ' + lvl + ': +'))
        .append(berries(g.amount)).append(multText(g)).append(Text.gray('  Bounty: ')).append(berries(g.total)))
      if (lvl > num(LB.lowUpTo, 10) && paidTo <= num(LB.lowUpTo, 10))
        tellAll(p.server, Text.gold('[Bounty] ').append(Text.yellow(p.username)).append(Text.white(' has become a real threat: bounty raised to ')).append(berries(g.total)).append(Text.white('.')))
    }
    return g.amount
  }
  S.payLevelBounty = payLevels

  // ------------------------------------------------------- 4.0: milestones
  // Each player's big moments, each paid once (bSeen keeps what was already counted):
  //   fruit      True Prime Piece's own player data (ForgeCaps trueprimepiecetwo:player_variables): `devilfruit` ("Ope",
  //              "Gomu"...); without it, 10_origins.js's held-power reader
  //   technique  Jujutsu Craft's PlayerCurseTechnique / PlayerCurseTechnique2
  //   haki       True Prime Piece's busounlocked / kenunlocked / haounlocked
  //   ability    a True Prime Piece move in any of its move slots (move1-8, savemove1-7, twosavemove1-7), and the
  //              advancements matched by milestones.advancements (Jujutsu Craft's skill_ / mastery_ ones, Black Flash,
  //              Reverse Cursed Technique; True Prime Piece's Geppo, Soru, Sixth Sense ...), paid the moment they are earned
  //   implant    Edgerunner's installed body slots (an implant never installed before)
  // On a player's first look, the abilities and Haki they already have are only remembered (what they unlocked before 4.0 is
  // not known to be new); a fruit, a technique and implants already held are paid then, once.
  let MS = B.milestones || {}
  let EMPTY = /^(|""|none|null|empty|nothing|0|false)$/i
  let ADV = []
  ;(MS.advancements || []).forEach(r => { try { ADV.push(new RegExp(String(r))) } catch (x) { console.error('[STODD] Bounty: bad milestones.advancements entry ' + r) } })
  let HAKI = { busounlocked: 'Armament Haki', kenunlocked: 'Observation Haki', haounlocked: "Conqueror's Haki" }
  let MOVE_KEYS = []
  for (let i = 1; i <= 8; i++) MOVE_KEYS.push('move' + i)
  for (let i = 1; i <= 7; i++) { MOVE_KEYS.push('savemove' + i); MOVE_KEYS.push('twosavemove' + i) }
  function seenTag(p) {
    let d = S.data(p)
    if (!d.contains('bSeen')) d.put('bSeen', new CompoundTag())
    return d.getCompound('bSeen')
  }
  function capOf(p, re) {
    try {
      let caps = p.getNbt().getCompound('ForgeCaps')
      let keys = caps.getAllKeys().toArray()
      for (let i = 0; i < keys.length; i++) { let k = String(keys[i]); if (re.test(k)) return caps.getCompound(k) }
    } catch (x) { }
    return null
  }
  function strOf(tag, k) {
    try {
      if (!tag.contains(k)) return ''
      let v = String(tag.getString(k)).trim().replace(/^"+|"+$/g, '').trim()
      return EMPTY.test(v) ? '' : v
    } catch (x) { return '' }
  }
  // what the player holds now: { fruit, technique, haki, ability, implant } -> [ { id, name } ]
  function holdings(p) {
    let h = { fruit: [], technique: [], haki: [], ability: [], implant: [] }
    let add = (kind, id, name) => { if (!h[kind].some(e => e.id === id)) h[kind].push({ id: id, name: name }) }
    let tpp = capOf(p, /^trueprimepiece/i)
    try {
      let fruit = tpp != null ? strOf(tpp, 'devilfruit') : ''
      if (fruit === '' && S.heldPower) {
        let f = S.heldPower(p, 'fruit')
        if (f != null) {
          let m = /([a-z0-9_]+_no_mi)/i.exec(String(f)) || /:\s*"([^"]+)"/.exec(String(f))
          fruit = m ? String(m[1]) : String(f)
          if (EMPTY.test(fruit)) fruit = ''
        }
      }
      if (fruit !== '') add('fruit', fruit.toLowerCase(), fruit.replace(/_no_mi$/i, '').replace(/_/g, ' ') + ' no Mi')
    } catch (x) { S.log('milestone fruit ' + x) }
    try {
      let t = S.jjcTechnique ? Number(S.jjcTechnique(p)) : 0
      if (t > 0) add('technique', String(Math.floor(t)), '')
      let t2 = S.jjcVarGet ? S.jjcVarGet(p, 'PlayerCurseTechnique2') : null
      if (t2 != null && Number(t2) > 0) add('technique', String(Math.floor(Number(t2))), '')
    } catch (x) { S.log('milestone technique ' + x) }
    if (tpp != null) {
      try { Object.keys(HAKI).forEach(k => { if (tpp.contains(k) && tpp.getBoolean(k)) add('haki', k, HAKI[k]) }) } catch (x) { S.log('milestone haki ' + x) }
      try { MOVE_KEYS.forEach(k => { let v = strOf(tpp, k); if (v !== '') add('ability', 'tpp:' + v.toLowerCase(), v) }) } catch (x) { S.log('milestone moves ' + x) }
    }
    try {
      let data = S.chromeData ? S.chromeData(p) : null
      if (data != null) {
        ;['installed_body_slots', 'installed_physical', 'installed_components'].forEach(k => {
          let m = data[k]
          if (m == null || typeof m !== 'object') return
          Object.keys(m).forEach(slot => {
            let id = String(m[slot] || '')
            if (/^[a-z0-9_.-]+:[a-z0-9_/.-]+$/.test(id) && !/(^minecraft:air$|empty)/.test(id)) add('implant', id, prettyId(id))
          })
        })
      }
    } catch (x) { S.log('milestone implants ' + x) }
    return h
  }
  S.bountyHoldings = holdings
  let MS_TEXT = { fruit: 'Devil Fruit eaten', technique: 'Cursed technique awakened', haki: 'Haki awakened', ability: 'New ability', implant: 'New implant' }
  function prettyId(id) {
    let s = String(id).replace(/^[a-z0-9_.-]+:/, '').replace(/[_/.]+/g, ' ').trim()
    return s.replace(/\b([a-z])/g, (m, c) => c.toUpperCase())
  }
  // pays a list of new [kind, name] moments in one message
  function payMoments(p, list) {
    let total = 0, lines = []
    list.forEach(m => {
      let worth = num(MS[m.kind], 0)
      if (worth <= 0) return
      total += worth
      lines.push(MS_TEXT[m.kind] + (m.name ? ': ' + m.name : ''))
    })
    if (total <= 0) return 0
    let g = gain(p, total)
    if (g.amount > 0) {
      p.tell(Text.gold('[Bounty] ').append(Text.white(lines.slice(0, 3).join(', ') + (lines.length > 3 ? ' and ' + (lines.length - 3) + ' more' : '') + ': +'))
        .append(berries(g.amount)).append(multText(g)).append(Text.gray('  Bounty: ')).append(berries(g.total)))
      record(p); refresh(p, false)
    }
    return g.amount
  }
  function scanMilestones(p) {
    if (MS.enabled === false) return 0
    let seen = seenTag(p)
    let first = !seen.contains('_init')
    let h = holdings(p)
    let fresh = []
    Object.keys(h).forEach(kind => {
      h[kind].forEach(e => {
        let key = kind + '|' + e.id
        if (seen.contains(key)) return
        seen.putBoolean(key, true)
        if (first && (kind === 'ability' || kind === 'haki')) return   // unlocked before 4.0: not known to be new
        fresh.push({ kind: kind, name: e.name })
      })
    })
    if (first) seen.putBoolean('_init', true)
    return fresh.length ? payMoments(p, fresh) : 0
  }
  S.scanBountyMilestones = scanMilestones
  // an advancement that stands for a new ability, paid the moment it is earned (once: bSeen 'adv|<id>')
  function advancementEarned(p, id, title) {
    if (MS.enabled === false || p == null) return 0
    id = String(id)
    if (!ADV.some(r => r.test(id))) return 0
    let seen = seenTag(p), key = 'adv|' + id
    if (seen.contains(key)) return 0
    seen.putBoolean(key, true)
    let name = title == null ? '' : String(title).trim()
    if (name === '' || /^advancements\./.test(name)) name = prettyId(id).replace(/^(Skill|Mastery|Advancement) /, '')
    return payMoments(p, [{ kind: 'ability', name: name }])
  }
  S.bountyAdvancement = advancementEarned
  PlayerEvents.advancement(event => {
    try {
      let a = event.advancement, id = null
      try { id = a.id() } catch (x) { }
      if (id == null) { try { id = a.getId() } catch (x) { } }
      if (id == null) { try { id = event.getAdvancement().getId() } catch (x) { } }
      let title = null
      try { title = a.getTitle().getString() } catch (x) { }
      if (id != null) advancementEarned(event.player, String(id), title)
    } catch (x) { S.log('bounty advancement ' + x) }
  })
  let msTick = 0
  ServerEvents.tick(event => {
    let every = Math.max(20, num(MS.scanTicks, 100))
    if (++msTick % 40 === 13) {
      try { event.server.getPlayerList().getPlayers().forEach(p => { try { if (payLevels(p) > 0) { record(p); refresh(p, false) } } catch (x) { S.log('level bounty ' + x) } }) } catch (x) { }
    }
    if (msTick % every !== 29 % every) return
    try { event.server.getPlayerList().getPlayers().forEach(p => { try { if (!p.isSpectator()) scanMilestones(p) } catch (x) { S.log('milestones ' + x) } }) } catch (x) { }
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
        let mates = false
        try { mates = !!(S.sameCrew && S.sameCrew(k, loser)) } catch (x) { }
        if (mates) { k.tell(Text.gold('[Bounty] ').append(Text.gray('No bounty for taking down your own crewmate.'))); return }
        if (steal > 0) setBounty(loser, vb - steal)
        let g = gain(k, num(B.pvpBase, 5000000) + num(B.pvpPerLevel, 1000000) * vLevel)
        let reward = g.amount
        let total = S.addBounty(k, steal)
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

  // /titles (or /stodd title): the titles you have earned, numbered, strongest boss first; /titles <number> (or a click) shows one
  function listTitles(src, p) {
    let list = earned(p), cur = titleOf(p), col = levelColor(S.getLevel(p))
    src.sendSystemMessage(Text.gold('==== Your titles ====').append(Text.gray(picked(p) ? '  (picked)' : '  (automatic: strongest boss)')))
    let cap = null
    try { if (S.crewCaptainTitle) cap = S.crewCaptainTitle(p) } catch (x) { }
    if (cap) src.sendSystemMessage(Text.gray('*. ').append(toText(titleJson(String(cap), col, false, null))).append(Text.green('  <- showing while you captain your crew')))
    if (list.length === 0) { src.sendSystemMessage(Text.gray('None yet. Defeat a boss to earn its title.')); return 1 }
    list.forEach((e, i) => {
      let line = Text.gray((i + 1) + '. ').append(toText(titleJson(e.title, col, false, null))).append(Text.gray('  (' + e.type + ')'))
      if (e.title === cur) line = line.append(Text.green('  <- showing'))
      try { line = line.clickRunCommand('/titles ' + (i + 1)).hover(Text.gray('Click to show this title')) } catch (x) { }
      src.sendSystemMessage(line)
    })
    src.sendSystemMessage(Text.gray('/titles <number> shows that title   /titles auto = your strongest boss   /titles none = no title'))
    return 1
  }
  function chooseTitle(src, p, wanted) {
    if (B.playerChoice === false) { src.sendSystemMessage(Text.red('Choosing titles is turned off on this server.')); return 0 }
    let list = earned(p)
    let w = String(wanted).trim(), hit = null
    if (/^[0-9]+$/.test(w)) hit = list[Number(w) - 1] || null
    if (hit == null) list.forEach(e => { if (hit == null && e.title.toLowerCase() === w.toLowerCase()) hit = e })
    if (hit == null) { src.sendSystemMessage(Text.red(/^[0-9]+$/.test(w) ? 'You have no title number ' + w + '. /titles lists the ones you have.' : 'You have not earned "' + w + '". /titles lists the ones you have.')); return 0 }
    S.data(p).putString('bChosen', hit.title)
    record(p); refresh(p, true)
    let capNow = null
    try { if (S.crewCaptainTitle) capNow = S.crewCaptainTitle(p) } catch (x) { }
    src.sendSystemMessage(Text.green('Now showing ').append(toText(titleJson(hit.title, levelColor(S.getLevel(p)), false, null)))
      .append(Text.green(capNow ? ' once you are no longer a captain.' : '.')))
    return 1
  }

  function titleAuto(src, p) {
    S.data(p).remove('bChosen'); record(p); refresh(p, true)
    src.sendSystemMessage(Text.green('Your title follows your strongest boss again: ').append(titleText(p)))
    return 1
  }
  function titleNone(src, p) {
    if (B.playerChoice === false) { src.sendSystemMessage(Text.red('Choosing titles is turned off on this server.')); return 0 }
    S.data(p).putString('bChosen', 'none'); record(p); refresh(p, true)
    src.sendSystemMessage(Text.green('Title hidden. /titles auto brings it back.'))
    return 1
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let Arguments = event.arguments
    let LongArg = Java.loadClass('com.mojang.brigadier.arguments.LongArgumentType')
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    let IntArg = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
    // 4.0: /titles - the numbered list; /titles <n> picks one (/title is the game's own command)
    event.register(Commands.literal('titles')
      .executes(ctx => listTitles(ctx.source, ctx.source.getPlayerOrException()))
      .then(Commands.literal('auto').executes(ctx => titleAuto(ctx.source, ctx.source.getPlayerOrException())))
      .then(Commands.literal('none').executes(ctx => titleNone(ctx.source, ctx.source.getPlayerOrException())))
      .then(Commands.literal('list').executes(ctx => listTitles(ctx.source, ctx.source.getPlayerOrException())))
      .then(Commands.argument('number', IntArg.integer(1))
        .executes(ctx => chooseTitle(ctx.source, ctx.source.getPlayerOrException(), String(IntArg.getInteger(ctx, 'number'))))))
    event.register(Commands.literal('stodd').then(Commands.literal('title')
      .executes(ctx => listTitles(ctx.source, ctx.source.getPlayerOrException()))
      .then(Commands.literal('set').then(Commands.argument('title', StrArg.greedyString())
        .suggests((ctx, builder) => {
          try { earned(ctx.source.getPlayerOrException()).forEach(e => builder.suggest(e.title)) } catch (x) { }
          return builder.buildFuture()
        })
        .executes(ctx => chooseTitle(ctx.source, ctx.source.getPlayerOrException(), StrArg.getString(ctx, 'title')))))
      .then(Commands.literal('auto').executes(ctx => titleAuto(ctx.source, ctx.source.getPlayerOrException())))
      .then(Commands.literal('none').executes(ctx => titleNone(ctx.source, ctx.source.getPlayerOrException())))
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
