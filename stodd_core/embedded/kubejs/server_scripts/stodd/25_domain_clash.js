// priority: 660
// CONQUEROR'S HAKI AGAINST DOMAIN EXPANSIONS (STODD Core 3.7.4)
//   When someone lets loose Conqueror's Haki (True Prime Piece: its conqcooldown effect appears on them the moment they do),
//   every Domain Expansion within domainClash.range of them is judged by STODD level:
//     higher level than the domain's user  the domain shatters (Jujutsu Craft's domain_expansion effect is taken off, so
//                                          JJK closes it its own way)
//     the same level                       a CLASH: for clashTicks (60 s) the two fight on; whoever then has more of their
//                                          health left (as a share of their max) wins. Conqueror's wins: the domain
//                                          shatters. The domain's user wins: the domain holds and the Haki user staggers.
//                                          Dying, logging out or running off (leash) loses the clash at once.
//     lower level                          the Haki breaks against the domain; nothing happens
//   Domains (3.13.1: every domain in the pack follows this one rule):
//     any creature with JJK's domain_expansion effect - players by their STODD level, others by stodd_domain_level in their
//       persistent data if set (any script, datapack or command can set it), else their boss level, else mobLevel;
//     any domain a script registers in S.domainSources (S.registerDomain): Ryomen-Gyo's Malevolent Shrine (57_ryomengyo.js)
//       and Ryujin's Unlimited Void / Boundless Void (58_ryujin.js). A script's entry for a creature replaces the plain JJK
//       one, so a boss whose domain is JJK's own is judged by its script's level and closes the way its script says.
//   A registered domain: { e, level, name, active(), cancel(by), hold(on, outcome) } - cancel shatters it; hold(true) suspends
//   it for a clash, hold(false, 'won' | 'lost') ends the clash (lost: cancel has already run).
//   Conqueror's from a script (Vihitor, 56_vihitor.js) goes through S.conquerorsBurst(entity, level, range).
// Settings: domainClash in 00_config.js / config/stodd/progression.toml.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 25_domain_clash.js disabled'); return }
  let X = S.cfg.domainClash || { enabled: false }
  S.domainSources = S.domainSources || []
  S.registerDomain = fn => { if (typeof fn === 'function') S.domainSources.push(fn) }
  if (X.enabled === false) return
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let RANGE = Math.max(4, num(X.range, 24))
  let CLASH = Math.max(100, Math.round(num(X.clashTicks, 1200)))
  let LEASH = Math.max(RANGE, num(X.leash, 64))
  let MOB_LEVEL = Math.max(1, Math.round(num(X.mobLevel, 10)))
  let ResourceLocation = S.J.ResourceLocation
  let BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  let MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
  let Component = null
  try { Component = Java.loadClass('net.minecraft.network.chat.Component$Serializer') } catch (e) { }
  let BossEvent = null, BarColor = null, BarOverlay = null
  try {
    BossEvent = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
    BarColor = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
    BarOverlay = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay')
  } catch (e) { }
  function rl(id) { let i = id.indexOf(':'); return new ResourceLocation(id.substring(0, i), id.substring(i + 1)) }
  function effectOf(id) { try { let k = rl(id); return BuiltInRegistries.MOB_EFFECT.containsKey(k) ? BuiltInRegistries.MOB_EFFECT.get(k) : null } catch (e) { return null } }
  function soundOk(id) { try { return BuiltInRegistries.SOUND_EVENT.containsKey(rl(id)) } catch (e) { return false } }
  let CONQ_CD = effectOf('trueprimepiecetwo:conqcooldown')
  let DOMAIN = effectOf('jujutsucraft:domain_expansion')
  let HAS_PHOTON = false
  try { HAS_PHOTON = Platform.isLoaded('photon') } catch (e) { }
  let CONQ_SOUND = soundOk('trueprimepiecetwo:conqburstsfx') ? 'trueprimepiecetwo:conqburstsfx' : 'minecraft:entity.warden.sonic_boom'
  console.info('[STODD] Domain clash: Conqueror\'s Haki (TPP) ' + (CONQ_CD != null) + ', Domain Expansion (JJK) ' + (DOMAIN != null) + ', range ' + RANGE + ', clash ' + CLASH + ' ticks')

  function P(e) { return { x: Number(e.getX()), y: Number(e.getY()), z: Number(e.getZ()) } }
  function dist(a, b) { let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) }
  function nameOf(e) { try { return String(e.getDisplayName().getString()) } catch (x) { try { return String(e.getName().getString()) } catch (x2) { return '?' } } }
  function isPlayer(e) { try { return !!e.isPlayer() } catch (x) { return false } }
  function hp(e) { try { let m = Number(e.getMaxHealth()); return m > 0 ? Math.max(0, Number(e.getHealth())) / m : 0 } catch (x) { return 0 } }
  function alive(e) { try { return e != null && !e.isRemoved() && e.isAlive() } catch (x) { return false } }
  function levelOfEntity(e) {
    if (isPlayer(e)) { try { return S.getLevel(e) } catch (x) { return 1 } }
    try { let dl = e.getPersistentData().getInt('stodd_domain_level'); if (dl > 0) return dl } catch (x) { }   // 3.13.1
    try { let l = e.getPersistentData().getInt('stodd_blvl'); if (l > 0) return S.bossLevelCap ? Math.min(l, S.bossLevelCap()) : l } catch (x) { }
    return MOB_LEVEL
  }
  function effect(e, id, ticks, amp) {
    let eff = effectOf(id)
    if (eff == null) return
    try { e.addEffect(new MobEffectInstance(eff, ticks, amp, false, true, true)) } catch (x) { }
  }
  function run(server, cmd) { try { S.run(server, cmd) } catch (e) { try { server.runCommandSilent(cmd) } catch (e2) { } } }
  function fxOn(e, id) {
    if (!HAS_PHOTON) return
    try { run(e.getServer(), 'photon fx photon:' + id + ' entity ' + S.uuidOf(e) + ' 0 1 0 0 0 0 0 false true') } catch (x) { }
  }
  function sound(e, id, vol, pitch) {
    let q = P(e)
    try { run(e.getServer(), 'execute in ' + String(e.level.dimension().location()) + ' run playsound ' + id + ' master @a ' + q.x.toFixed(2) + ' ' + q.y.toFixed(2) + ' ' + q.z.toFixed(2) + ' ' + vol + ' ' + pitch) } catch (x) { }
  }
  function tell(e, msg) { if (isPlayer(e)) { try { e.tell(msg) } catch (x) { } } }
  function status(e, msg) { if (isPlayer(e)) { try { e.setStatusMessage(msg) } catch (x) { } } }
  function title(e, t, sub) {
    if (!isPlayer(e)) return
    let s = e.getServer(), u = S.uuidOf(e)
    run(s, 'title ' + u + ' times 5 50 15')
    if (sub) run(s, 'title ' + u + ' subtitle ' + JSON.stringify(sub))
    run(s, 'title ' + u + ' title ' + JSON.stringify(t))
  }
  function component(json) {
    try { if (Component != null) return Component.fromJson(JSON.stringify(json)) } catch (e) { }
    return Text.of(json.text || '')
  }

  // ------------------------------------------------------------------ the domains near someone
  // each: { e, level, name, active(), cancel(by), hold(on) }  (hold: optional, for domains a script runs itself)
  function jjkDomain(e) {
    return {
      e: e, level: levelOfEntity(e), name: 'Domain Expansion',
      active: () => { try { return alive(e) && DOMAIN != null && e.hasEffect(DOMAIN) } catch (x) { return false } },
      cancel: () => { try { e.removeEffect(DOMAIN) } catch (x) { } },
      hold: null
    }
  }
  function domainsNear(user, range) {
    // the scripts' domains first: a creature one of them names is judged by that entry alone, not again as a plain JJK domain
    let out = [], claimed = {}, me = S.uuidOf(user)    // by UUID: KubeJS 6 hands every event a new wrapper of one entity
    S.domainSources.forEach(fn => {
      try {
        (fn(user, range) || []).forEach(d => {
          if (!d || !d.e) return
          let k = S.uuidOf(d.e)
          if (k === me) return
          if (k != null && claimed[k]) return
          if (k != null) claimed[k] = true
          out.push(d)
        })
      } catch (x) { console.warn('[STODD] domain source: ' + x) }
    })
    if (DOMAIN != null) {
      let list = null
      try { list = user.level.getEntitiesWithin(user.boundingBox.inflate(range)) } catch (e) { list = null }
      let arr = list == null ? [] : (typeof list.toArray === 'function' ? list.toArray() : list)
      for (let i = 0; i < arr.length; i++) {
        let e = arr[i]
        try {
          if (e == null || S.uuidOf(e) === me || !e.isLiving() || !alive(e)) continue
          if (!e.hasEffect(DOMAIN)) continue
          if (claimed[S.uuidOf(e)]) continue
          if (dist(P(e), P(user)) > range) continue
          out.push(jjkDomain(e))
        } catch (x) { }
      }
    }
    return out
  }

  // ------------------------------------------------------------------ clashes
  let clashes = []                // { a: Haki user, b: domain user, d: domain, t, bar, from }
  let busy = {}                   // uuid -> true while in a clash
  function inClash(e) { return busy[S.uuidOf(e)] === true }
  function shatter(d, by, how) {
    let wasOn = false
    try { wasOn = d.active() } catch (x) { }
    try { d.cancel(by) } catch (x) { }
    fxOn(d.e, 'conqred')
    sound(d.e, CONQ_SOUND, 3, 0.7)
    sound(d.e, 'minecraft:block.glass.break', 2.5, 0.5)
    effect(d.e, 'minecraft:slowness', 60, 2)
    effect(d.e, 'minecraft:weakness', 100, 1)
    let line = Text.darkRed('[Haki] ').append(Text.yellow(nameOf(by))).append(Text.white("'s Conqueror's Haki " + (wasOn ? 'shatters ' : 'overwhelms ')))
      .append(Text.yellow(nameOf(d.e))).append(Text.white(wasOn ? "'s " + d.name + ' (' + how + ').' : ' - the domain had already closed (' + how + ').'))
    tell(by, line); tell(d.e, line)
    title(d.e, { text: 'DOMAIN SHATTERED', color: 'dark_red', bold: true }, { text: "by " + nameOf(by) + "'s Conqueror's Haki", color: 'gray' })
    title(by, { text: 'DOMAIN SHATTERED', color: 'gold', bold: true }, { text: nameOf(d.e) + "'s " + d.name + ' breaks', color: 'gray' })
  }
  function startClash(a, d) {
    let c = { a: a, b: d.e, d: d, t: 0, from: P(a), bar: null, dim: '' }
    try { c.dim = String(a.level.dimension().location()) } catch (x) { }
    busy[S.uuidOf(a)] = true
    busy[S.uuidOf(d.e)] = true
    if (d.hold) { try { d.hold(true) } catch (x) { } }
    if (BossEvent != null) {
      try {
        c.bar = new BossEvent(component({ text: "Conqueror's Haki vs " + d.name, color: 'gold', bold: true }), BarColor.RED, BarOverlay.NOTCHED_20)
        ;[a, d.e].forEach(p => { if (isPlayer(p)) c.bar.addPlayer(p) })
      } catch (x) { c.bar = null }
    }
    fxOn(a, 'conqclash'); fxOn(d.e, 'conqclash')
    sound(a, CONQ_SOUND, 3, 0.9)
    sound(d.e, 'minecraft:entity.warden.sonic_boom', 2, 0.6)
    let secs = Math.round(CLASH / 20)
    ;[a, d.e].forEach(p => {
      title(p, { text: 'CLASH!', color: 'gold', bold: true }, { text: "Conqueror's Haki vs " + d.name + ' - ' + secs + ' s: the one with more health left wins', color: 'gray' })
      tell(p, Text.gold('[Clash] ').append(Text.yellow(nameOf(a))).append(Text.white("'s Conqueror's Haki meets ")).append(Text.yellow(nameOf(d.e))).append(Text.white("'s " + d.name + ' at the same level. Fight: in ' + secs + ' s, whoever has the larger share of their health left wins.')))
    })
    clashes.push(c)
  }
  function endClash(c, winner, why) {
    clashes = clashes.filter(x => x !== c)
    delete busy[S.uuidOf(c.a)]
    delete busy[S.uuidOf(c.b)]
    try { if (c.bar != null) c.bar.removeAllPlayers() } catch (x) { }
    let pa = Math.round(hp(c.a) * 100), pb = Math.round(hp(c.b) * 100)
    if (winner === c.a) {
      shatter(c.d, c.a, why || (pa + '% to ' + pb + '% health left'))
      if (c.d.hold) { try { c.d.hold(false, 'lost') } catch (x) { } }
    } else {
      if (c.d.hold) { try { c.d.hold(false, 'won') } catch (x) { } }
      if (alive(c.a)) {
        effect(c.a, 'minecraft:slowness', 60, 1)
        effect(c.a, 'minecraft:weakness', 100, 0)
      }
      let line = Text.darkPurple('[Clash] ').append(Text.yellow(nameOf(c.b))).append(Text.white("'s " + c.d.name + " withstands ")).append(Text.yellow(nameOf(c.a)))
        .append(Text.white("'s Conqueror's Haki (" + (why || pb + '% to ' + pa + '% health left') + ').'))
      tell(c.a, line); tell(c.b, line)
      title(c.b, { text: 'THE DOMAIN HOLDS', color: 'dark_purple', bold: true }, { text: nameOf(c.a) + "'s Haki gives way", color: 'gray' })
      title(c.a, { text: 'THE DOMAIN HOLDS', color: 'dark_purple', bold: true }, { text: 'your Conqueror\'s Haki gives way', color: 'gray' })
    }
  }
  function tickClash(c) {
    c.t++
    let aOk = alive(c.a), bOk = alive(c.b)
    if (!aOk || !bOk) { endClash(c, aOk ? c.a : c.b, (aOk ? nameOf(c.b) : nameOf(c.a)) + ' fell'); return }
    let da = '', db = ''
    try { da = String(c.a.level.dimension().location()); db = String(c.b.level.dimension().location()) } catch (x) { }
    if (da !== c.dim || db !== c.dim || dist(P(c.a), P(c.b)) > LEASH) {
      // whoever left the clash's world, or went farther from where it began, ran off
      let runner = da !== c.dim ? c.a : db !== c.dim ? c.b : (dist(P(c.a), c.from) > dist(P(c.b), c.from) ? c.a : c.b)
      endClash(c, runner === c.a ? c.b : c.a, nameOf(runner) + ' fled the clash')
      return
    }
    let pa = hp(c.a), pb = hp(c.b), left = Math.max(0, CLASH - c.t)
    if (c.bar != null && c.t % 5 === 0) {
      try {
        c.bar.setProgress(Math.max(0, Math.min(1, left / CLASH)))
        c.bar.setName(component({ text: nameOf(c.a) + ' ' + Math.round(pa * 100) + '%', color: 'gold', bold: true,
          extra: [{ text: '   vs   ', color: 'gray', bold: false }, { text: nameOf(c.b) + ' ' + Math.round(pb * 100) + '%', color: 'light_purple', bold: true },
                  { text: '   ' + Math.ceil(left / 20) + ' s', color: 'white', bold: false }] }))
      } catch (x) { }
    }
    if (c.t % 40 === 0) { fxOn(c.a, 'conqclash2'); fxOn(c.b, 'conqclash3') }
    if (c.t % 20 === 0) {
      let you = (p, me, them) => status(p, Text.gold('Clash: ').append(Text.white('you ' + Math.round(me * 100) + '%')).append(Text.gray('  vs  ')).append(Text.white(Math.round(them * 100) + '%')).append(Text.gray('  - ' + Math.ceil(left / 20) + ' s left')))
      you(c.a, pa, pb); you(c.b, pb, pa)
    }
    if (c.t >= CLASH) endClash(c, pa > pb ? c.a : c.b, null)
  }

  // ------------------------------------------------------------------ Conqueror's Haki goes out
  S.conquerorsBurst = function (user, level, range) {
    if (user == null || !alive(user) || inClash(user)) return 0
    let lv = level == null ? levelOfEntity(user) : level
    let n = 0
    domainsNear(user, range == null ? RANGE : range).forEach(d => {
      let on = false
      try { on = d.active() } catch (x) { }
      if (!on || inClash(d.e) || inClash(user)) return
      n++
      if (lv > d.level) shatter(d, user, 'level ' + lv + ' over level ' + d.level)
      else if (lv === d.level) startClash(user, d)
      else {
        let line = Text.gray("[Haki] Your Conqueror's Haki breaks against ").append(Text.yellow(nameOf(d.e))).append(Text.gray("'s " + d.name + ' (level ' + lv + ' against ' + d.level + ').'))
        tell(user, line)
        tell(d.e, Text.gray('[Haki] ').append(Text.yellow(nameOf(user))).append(Text.gray("'s Conqueror's Haki breaks against your " + d.name + ' (level ' + lv + ' against ' + d.level + ').')))
      }
    })
    return n
  }
  S.domainClashes = () => clashes
  S.inDomainClash = inClash

  // a player's Conqueror's Haki: True Prime Piece puts its conqcooldown on them the moment it goes out
  let seen = {}
  let tick = 0
  ServerEvents.tick(event => {
    tick++
    if (clashes.length) clashes.slice().forEach(c => { try { tickClash(c) } catch (e) { console.warn('[STODD] clash: ' + e); endClash(c, c.b, 'error') } })
    if (CONQ_CD == null || tick % 2 !== 0) return
    event.server.getPlayerList().getPlayers().forEach(p => {
      try {
        let k = S.uuidOf(p)
        let has = !!p.hasEffect(CONQ_CD)
        let was = seen[k]
        seen[k] = has
        if (has && was === false) S.conquerorsBurst(p, null, RANGE)
      } catch (e) { }
    })
  })
  PlayerEvents.loggedOut(event => { try { delete seen[S.uuidOf(event.player)] } catch (e) { } })
})()
