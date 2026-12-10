// priority: 590
// BOSS POWERS (STODD Core 4.0) - the other mods' own techniques for the scripted bosses, in one place.
//   Before 4.0 only Ryujin (58_ryujin.js) cast Jujutsu Craft's techniques, and only Vihitor used True Prime Piece's sounds
//   and effects; every other boss drew its own version. This file lets any boss script do both:
//
//   S.bossPowers.jjk  Jujutsu Craft, cast the way that mod's own mobs cast: its counters reset, `skill` = the technique's
//                     number, its Cursed Technique effect on the caster; the effect's tick then runs the technique with
//                     Mob.getTarget() as the target. Numbers (JujutsuCraft ver51, CursedTechnique*Procedure):
//                       Sukuna 105 Dismantle, 106 Cleave, 107 Open (Fuga), 120 Malevolent Shrine
//                       Gojo 206 Blue, 207 Red, 215 Hollow Purple, 220 Unlimited Void
//                       Okkotsu 503 Speed strike, 504 Strong strike, 507 Thin Ice Breaker, 510 Rika, 515 Pure Love,
//                       520 Authentic Mutual Love (Yuta's domain)
//     .on()                         Jujutsu Craft is there (its Cursed Technique effect and an entity of its own)
//     .cast(st, body, n, target)    cast technique n; st is any plain object the boss keeps (st.jj holds the state)
//     .casting(body) / .stop(st, body)
//     .track(st, body, kinds, players, fn)  (st.level: the level to look in) every 2 ticks: the technique entities `body` owns (OWNER_UUID) of the types in
//                                   kinds ({ 'jujutsucraft:projectile_slash': { kind, r, every|once } }); fn(kind, p) for
//                                   each player one catches (once, or every `every` ticks while caught)
//     .seen(st, kind, since)        did a technique entity of that kind come out since `since`?
//     .wait(st, body, m, kind, t)   for a move that cast: true when it is done; false and m.jjk = false when nothing came
//                                   out within 40 ticks (the boss then draws its own version)
//     .domainUp(body) / .domainCentre(body) / .closeDomain(st, body)
//     .domainOpenTicks(level) / .domainOpening(body)   4.0.6: how long Jujutsu Craft's domain takes to go up (about 65 ticks)
//     .clearOwned(level, body, r)   what the caster summoned (Rika, slashes ...) taken away at the end of a fight
//   S.bossPowers.tpp  True Prime Piece (trueprimepiecetwo; ids read from its jar): the Ope Ope and Doku Doku fruits' own
//                     Photon effects, sounds and harmless status effects, and (4.0.5) the moves themselves.
//     .on()                         the mod is there
//     .sound(group, alt)            its sound for room, roomclose, shambles, takt, mes, counter, gamma, injection, radio,
//                                   venom, hydra, chloro, demon ... (alt when missing)
//     .fx(server, entity, name, oy) its Photon effect on an entity: room, roomopen, shambles, takt, mes, counter, gamma,
//                                   radio, injection, venom, cloud, cloudbig, puddle, redcloud, bigsplash, demon ...
//     .effect(e, name, ticks, amp)  shamblesed, gammashocked, messcreen, gammaknifescreen, countershockimpacteffect,
//                                   dokupoisoned, dokucowl, screen_shake_effect (only those: they only show or slow)
//     .canMove / .move / .rooms / .closeRoom / .equip / .ride   4.0.5: the fruits' own moves (see below)
//   S.bossPowers.ramp(share, from, to, lo, hi)  a value going from lo (health share `from`) to hi (share `to`), clamped:
//                     the "stronger the closer he is to death" of 4.0's Vihitor and Drunken Captain.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 55_boss_powers.js disabled'); return }
  let BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  let ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
  let MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
  let rl = id => new ResourceLocation(id)
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  function effectOf(id) { try { let k = rl(id); return BuiltInRegistries.MOB_EFFECT.containsKey(k) ? BuiltInRegistries.MOB_EFFECT.get(k) : null } catch (e) { return null } }
  function P(e) { return { x: Number(e.getX()), y: Number(e.getY()), z: Number(e.getZ()) } }
  function uuid(e) { try { return e == null ? null : String(e.getStringUUID()) } catch (x) { return null } }
  function typeOf(e) { try { return String(S.typeId(e)) } catch (x) { return '' } }

  // ------------------------------------------------------------------ Jujutsu Craft
  let JJ_ON = null
  let J = {}
  J.on = function () {
    if (JJ_ON != null) return JJ_ON
    JJ_ON = false
    try { JJ_ON = effectOf('jujutsucraft:cursed_technique') != null && BuiltInRegistries.ENTITY_TYPE.containsKey(rl('jujutsucraft:blue')) } catch (e) { JJ_ON = false }
    console.info('[STODD] Boss powers: Jujutsu Craft ' + (JJ_ON ? 'found - the bosses cast its own techniques' : 'not found - the bosses draw their own'))
    return JJ_ON
  }
  function jj(st) { if (st.jj == null) st.jj = { cast: null, seen: {}, techs: {}, t: 0 }; return st.jj }
  function now(st) { return num(st.t, 0) }
  J.reset = function () { JJ_ON = null }
  J.casting = function (body) {
    let ct = effectOf('jujutsucraft:cursed_technique')
    try { return body != null && ct != null && body.hasEffect(ct) && Number(body.getPersistentData().getDouble('skill')) !== 0 } catch (e) { return false }
  }
  J.stop = function (st, body) {
    let ct = effectOf('jujutsucraft:cursed_technique')
    try { if (ct != null && body != null) body.removeEffect(ct) } catch (e) { }
    try { if (body != null) body.getPersistentData().putDouble('skill', 0) } catch (e) { }
    jj(st).cast = null
  }
  J.cast = function (st, body, n, target) {
    if (!J.on() || body == null) return false
    let ct = effectOf('jujutsucraft:cursed_technique')
    if (ct == null) return false
    let s = jj(st)
    if (J.casting(body)) {
      if (s.cast && now(st) - s.cast.t > 240) J.stop(st, body)      // a technique that never finished
      else return false
    }
    try {
      let pd = body.getPersistentData()
      for (let i = 1; i <= 10; i++) pd.putDouble('cnt' + i, 0)
      pd.putDouble('Damage', 0)
      pd.putDouble('COOLDOWN_TICKS', 10)
      pd.putBoolean('attack', false)
      pd.putBoolean('betrayal', false)
      pd.putBoolean('PRESS_Z', false)
      pd.putDouble('skill', n)
      if (n % 100 === 20) {                                         // a domain: clear what a last one left, so JJC opens the right one
        pd.putDouble('skill_domain', 0)
        pd.putBoolean('Failed', false)
        pd.putBoolean('Cover', false)
      }
    } catch (e) { return false }
    if (target != null) { try { body.setTarget(target) } catch (e) { } }
    try { body.addEffect(new MobEffectInstance(ct, 2147483647, 0, false, false)) } catch (e) { return false }
    s.cast = { n: n, t: now(st) }
    return true
  }
  J.owned = function (body, e) { try { let o = String(e.getPersistentData().getString('OWNER_UUID')); return o !== '' && o === uuid(body) } catch (x) { return false } }
  J.track = function (st, body, kinds, players, fn, range) {
    if (body == null || !J.on() || now(st) % 2 !== 0) return
    let list = null
    // the fight's own level (st.level, as 56/58 do); a body's .level is only the fallback
    try { list = (st.level || body.level).getEntitiesWithin(body.boundingBox.inflate(num(range, 60))) } catch (e) { return }
    if (list == null) return
    let s = jj(st)
    list.forEach(e => {
      let T = kinds[typeOf(e)]
      if (T == null || !J.owned(body, e)) return
      let id = uuid(e) || T.kind
      let mem = s.techs[id] || (s.techs[id] = { kind: T.kind, hit: {} })
      mem.last = now(st)
      s.seen[T.kind] = now(st)
      if (!(T.r > 0) || fn == null) return
      let at = P(e)
      players.forEach(p => {
        let q = P(p), dx = q.x - at.x, dy = q.y + 1 - at.y, dz = q.z - at.z
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) > T.r) return
        let pid = uuid(p), h = mem.hit[pid]
        if (T.once ? h != null : (h != null && now(st) - h < num(T.every, 10))) return
        mem.hit[pid] = now(st)
        try { fn(T.kind, p, e) } catch (x) { console.error('[STODD] Boss powers track: ' + x) }
      })
    })
    Object.keys(s.techs).forEach(k => { if (now(st) - s.techs[k].last > 200) delete s.techs[k] })
  }
  J.seen = function (st, kind, since) { let s = jj(st); return s.seen[kind] != null && s.seen[kind] >= num(since, 0) }
  // a move that cast: done when its technique has come and gone; nothing within 40 ticks -> m.jjk = false (draw your own)
  J.wait = function (st, body, m, kind, who) {
    let seen = kind == null ? true : J.seen(st, kind, m.t0)
    if (!seen && now(st) - m.t0 >= 40) {
      let s = jj(st)
      if (!s.miss) { s.miss = {} }
      if (!s.miss[kind]) { s.miss[kind] = true; console.warn('[STODD] ' + (who || 'A boss') + ': Jujutsu Craft\'s ' + kind + ' did not appear when cast; drawing its own') }
      J.stop(st, body)
      m.jjk = false
      m.t = 0
      return false
    }
    return now(st) - m.t0 >= 120 || (seen && !J.casting(body) && now(st) - m.t0 >= 30)
  }
  // 4.0.6: HOW LONG A DOMAIN TAKES TO OPEN. Read from Jujutsu Craft (DomainExpansionCreateBarrierProcedure): a caster that
  // is not a player charges for 20 ticks (cnt3, +1 a tick), then the barrier grows a tick at a time (cnt1) and only once it
  // reaches max(34, radius x 2 + 1) does the caster get its domain_expansion effect - the radius is the world's
  // DomainExpansionRadius (22 unless changed: 45 ticks), so about 65 ticks in all. Up to 4.0.5 Ryomen-Gyo judged his
  // Malevolent Shrine failed at 40 ticks and closed it while it was still going up, and the domains were all shut after a
  // few seconds: so a boss's domain never looked like Jujutsu Craft's. Scripts now wait openTicks + 40 before judging.
  J.domainRadius = function (level) {
    try {
      let MV = Java.loadClass('net.mcreator.jujutsucraft.network.JujutsucraftModVariables$MapVariables')
      let r = Number(MV.get(level).DomainExpansionRadius)
      if (isFinite(r) && r > 0) return r
    } catch (e) { }
    return 22
  }
  J.domainOpenTicks = function (level) { return 20 + Math.max(34, Math.ceil(J.domainRadius(level) * 2 + 1)) }
  // casting a domain (skill x20) and not yet up: its barrier is still going up
  J.domainOpening = function (body) {
    if (!J.casting(body) || J.domainUp(body)) return false
    try { return Number(body.getPersistentData().getDouble('skill')) % 100 === 20 } catch (e) { return false }
  }
  J.domainUp = function (body) {
    let de = effectOf('jujutsucraft:domain_expansion')
    try { return body != null && de != null && body.hasEffect(de) } catch (e) { return false }
  }
  J.domainCentre = function (body) {
    try {
      let pd = body.getPersistentData()
      let x = Number(pd.getDouble('x_pos_doma')), y = Number(pd.getDouble('y_pos_doma')), z = Number(pd.getDouble('z_pos_doma'))
      if (x !== 0 || z !== 0) return { x: x, y: y, z: z }
    } catch (e) { }
    return body != null ? P(body) : null
  }
  J.closeDomain = function (st, body) {
    let s = jj(st)
    if (s.cast != null && (s.cast.n === 120 || s.cast.n === 220 || s.cast.n === 520)) J.stop(st, body)
    let de = effectOf('jujutsucraft:domain_expansion')
    try { if (de != null && body != null && body.hasEffect(de)) body.removeEffect(de) } catch (e) { }   // JJK closes it its own way
  }
  J.clearOwned = function (level, body, r) {
    let n = 0
    if (level == null || body == null) return 0
    try {
      level.getEntitiesWithin(body.boundingBox.inflate(num(r, 80))).forEach(e => {
        try { if (!e.isPlayer() && J.owned(body, e)) { e.discard(); n++ } } catch (x) { }
      })
    } catch (e) { }
    return n
  }

  // ------------------------------------------------------------------ True Prime Piece (namespace trueprimepiecetwo)
  // Read from its jar (trueprimepiecetwo-infusedrocknroll): the Ope Ope and Doku Doku fruits have no projectiles and no
  // particle types of their own - their look is Photon effects (assets/photon/fx/*.fx, played with `photon fx ... entity`),
  // their sounds, and a few status effects. 4.0 showed only those (fx, sound, effect below) and kept the damage the boss's
  // own. 4.0.5: the moves themselves run too (T.move), and a boss keeps its damage on top: a hit landing in the same tick
  // as the move's own only adds what it has over it (vanilla's hurt cooldown). Every id is checked at run time.
  let TPP_NS = 'trueprimepiecetwo'
  let SOUNDS = {          // group -> its sound in sounds.json
    room: 'roomopen', roomclose: 'roomclose', shambles: 'sorudash', takt: 'reverbrumble', mes: 'heartbeat',
    counter: 'countershocks', gamma: 'gammaknifepower', injection: 'sterban1', radio: 'sterban2', teleport: 'pteleport',
    venom: 'sizzle', hydra: 'seabeastgrowl', chloro: 'sizzle', demon: 'venomdemonroar', smoke: 'smokesfx'
  }
  let FX = {              // Photon effects in its jar (the names its own procedures play)
    room: 'proom50x50v1', roomopen: 'roomopen', shambles: 'shambles', takt: 'groundcrack', thorn: 'opethorn', mes: 'mesfx',
    counter: 'countershock', gamma: 'gammaknife', radio: 'radioslash', injection: 'sterben',
    venom: 'venomsplash', cloud: 'venomcloud', cloudbig: 'venomcloudlarge', puddle: 'venompuddle', redpuddle: 'venompuddlered',
    redcloud: 'redvenomcloudbig', bigsplash: 'venombigsplash', demon: 'venomdemon', trail: 'demontrail'
  }
  // status effects that only show (a screen overlay, a Photon effect on the one who has it) or slow: safe on anyone
  let SAFE = { shamblesed: 1, gammashocked: 1, messcreen: 1, gammaknifescreen: 1, countershockimpacteffect: 1, dokupoisoned: 1, dokucowl: 1, screen_shake_effect: 1 }
  let TPP_ON = null
  let T = {}
  T.on = function () {
    if (TPP_ON != null) return TPP_ON
    TPP_ON = false
    try { TPP_ON = BuiltInRegistries.MOB_EFFECT.containsKey(rl(TPP_NS + ':shamblesed')) || BuiltInRegistries.SOUND_EVENT.containsKey(rl(TPP_NS + ':roomopen')) } catch (e) { TPP_ON = false }
    console.info('[STODD] Boss powers: True Prime Piece ' + (TPP_ON ? 'found - the Ope Ope and Doku Doku bosses use its effects and sounds' : 'not found - the bosses draw their own'))
    return TPP_ON
  }
  T.reset = function () { TPP_ON = null }
  // the fruit's sound for a group (or alt when the mod or the sound is missing)
  T.sound = function (g, alt) {
    let n = SOUNDS[g]
    if (n == null || !T.on()) return alt
    try { return BuiltInRegistries.SOUND_EVENT.containsKey(rl(TPP_NS + ':' + n)) ? TPP_NS + ':' + n : alt } catch (e) { return alt }
  }
  // no particle types of its own: always the vanilla stand-in (kept so callers need not care)
  T.particle = function (g, alt) { return alt }
  // the fruit's Photon effect played on an entity (it follows it); oy: height above its feet. false when not played.
  T.fx = function (server, e, g, oy) {
    let n = FX[g] || g
    if (!T.on() || server == null || e == null) return false
    let id = null
    try { id = String(e.getStringUUID()) } catch (x) { return false }
    try { S.run(server, 'photon fx photon:' + n + ' entity ' + id + ' 0 ' + (num(oy, 0)).toFixed(2) + ' 0 0 0 0 0 false true'); return true } catch (x) { return false }
  }
  // one of the fruit's harmless status effects (SAFE) on an entity, for ticks
  T.effect = function (e, name, ticks, amp) {
    if (!SAFE[name] || !T.on() || e == null) return false
    let eff = effectOf(TPP_NS + ':' + name)
    if (eff == null) return false
    try { e.addEffect(new MobEffectInstance(eff, Math.max(1, Math.round(num(ticks, 20))), Math.max(0, num(amp, 0) | 0), false, true)); return true } catch (x) { return false }
  }
  T.SOUNDS = SOUNDS
  T.FX = FX
  T.SAFE = SAFE

  // ------------------------------------------------------------------ 4.0.5: the fruits' OWN moves
  // True Prime Piece runs every fruit move as a static procedure (net.mcreator.trueprimepiecetwo.procedures.<Name>
  // Procedure) called with whoever uses it. For anyone but a player its fruit data (a capability only players carry)
  // reads as defaults: mastery 0, no cooldowns, not transformed. The Ope Ope and Doku Doku moves need nothing else (the
  // Ope Ope ones only that the user stands in a ROOM, which its ROOM grants to everyone inside), find their targets along
  // the user's look and spawn the mod's own entities - so a boss turned to look at you uses the very move a player uses.
  // (The Uo Uo dragon moves also need its zoan transformation, which only a player can take: Ryujin keeps 4.0's use of
  // its projectiles, plus its Bolo Breath beam, T.ride.) stodd.core.mc.ModMoves calls them; a missing move, or one that
  // throws, returns false (logged once) and the boss draws its own.
  //   .canMove(name)                  the procedure <name>Procedure is there
  //   .move(body, name, at, opts)     turn body to look at `at` ({x, y, z}, its eyes to there), then run it. opts.n /
  //                                   opts.text fill a number / text argument. Passengers it puts on him (the Venom Hydra)
  //                                   get NoAI so they do not steer him. true when it ran
  //   .rooms(body) / .closeRoom(body) the ROOM entities he opened (their Roomowner = his), taken away
  //   .equip(body, item)              an item in his main hand that he never drops (its moves that need a sword)
  //   .ride(server, body, type, ticks, tag) one of its entities summoned on him as a passenger (NoAI) for ticks
  let MM = null
  try { MM = Java.loadClass('stodd.core.mc.ModMoves') } catch (e) { console.warn('[STODD] Boss powers: stodd.core.mc.ModMoves not found: ' + e) }
  let PROC = 'net.mcreator.trueprimepiecetwo.procedures.'
  let moveTold = {}
  T.canMove = function (name) {
    if (MM == null || !T.on()) return false
    try { return !!MM.has(PROC + name + 'Procedure') } catch (e) { return false }
  }
  function levelOf(body) { try { let l = body.level; if (l != null && typeof l !== 'function') return l } catch (e) { } try { return body.level() } catch (e) { } try { return body.getLevel() } catch (e) { } return null }
  T.move = function (body, name, at, opts) {
    if (body == null || !T.canMove(name)) return false
    opts = opts || {}
    if (at != null) { try { MM.aim(body, Number(at.x), Number(at.y), Number(at.z)) } catch (e) { } }
    let r = null
    try {
      r = MM.run(PROC + name + 'Procedure', levelOf(body), body, Number(body.getX()), Number(body.getY()), Number(body.getZ()), num(opts.n, 0), opts.text == null ? null : String(opts.text))
    } catch (e) { r = String(e) }
    if (r != null) {
      if (!moveTold[name]) { moveTold[name] = true; console.warn('[STODD] Boss powers: True Prime Piece\'s ' + name + ' failed for ' + typeOf(body) + ' (' + r + '); he draws his own') }
      return false
    }
    try { body.getPassengers().forEach(p => { try { if (p.setNoAi) p.setNoAi(true) } catch (x) { } }) } catch (e) { }
    return true
  }
  function roomOwner(e) { try { return Number(e.getPersistentData().getDouble('Roomowner')) } catch (x) { return 0 } }
  T.rooms = function (body) {
    let out = [], own = roomOwner(body), lv = levelOf(body)
    if (own === 0 || lv == null) return out
    try {
      lv.getEntitiesWithin(body.boundingBox.inflate(80)).forEach(e => {
        try { if (typeOf(e) === TPP_NS + ':room' && roomOwner(e) === own) out.push(e) } catch (x) { }
      })
    } catch (e) { }
    return out
  }
  T.closeRoom = function (body) {
    let n = 0
    T.rooms(body).forEach(e => { try { e.discard(); n++ } catch (x) { } })
    try { let eff = effectOf(TPP_NS + ':roomeffect'); if (eff != null) body.removeEffect(eff) } catch (e) { }
    return n
  }
  T.equip = function (body, item) {
    if (body == null || !T.on()) return false
    try {
      if (!BuiltInRegistries.ITEM.containsKey(rl(item))) return false
      let EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
      let cur = body.getItemBySlot(EquipmentSlot.MAINHAND)
      if (cur != null && !cur.isEmpty() && String(BuiltInRegistries.ITEM.getKey(cur.getItem())) === item) return true
      body.setItemSlot(EquipmentSlot.MAINHAND, Item.of(item))
      try { body.setDropChance(EquipmentSlot.MAINHAND, 0) } catch (x) { }
      return true
    } catch (e) { return false }
  }
  T.ride = function (server, body, type, ticks, tag) {
    if (server == null || body == null || !T.on()) return false
    try { if (!BuiltInRegistries.ENTITY_TYPE.containsKey(rl(type))) return false } catch (e) { return false }
    let id = uuid(body)
    if (id == null) return false
    let tg = tag || ('stodd_tppride_' + Math.floor(Math.random() * 1e9))
    try {
      S.run(server, 'execute as ' + id + ' at @s run summon ' + type + ' ~ ~ ~ {NoAI:1b,Silent:1b,PersistenceRequired:0b,Tags:["stodd_tppride","' + tg + '"]}')
      S.run(server, 'ride @e[tag=' + tg + ',limit=1,sort=nearest] mount ' + id)
      server.scheduleInTicks(Math.max(1, Math.round(num(ticks, 40))), () => { try { S.run(server, 'kill @e[tag=' + tg + ']') } catch (x) { } })
      return true
    } catch (e) { return false }
  }

  S.bossPowers = {
    jjk: J, tpp: T, effectOf: effectOf,
    // lo at share `from` (and above), hi at share `to` (and below)
    ramp: function (share, from, to, lo, hi) {
      if (!(share < from)) return lo
      if (share <= to) return hi
      let k = (from - share) / Math.max(0.0001, from - to)
      return lo + (hi - lo) * k
    }
  }
})()
