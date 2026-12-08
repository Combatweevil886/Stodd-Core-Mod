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
//     .clearOwned(level, body, r)   what the caster summoned (Rika, slashes ...) taken away at the end of a fight
//   S.bossPowers.tpp  True Prime Piece (trueprimepiecetwo; ids read from its jar): the Ope Ope and Doku Doku fruits' own
//                     Photon effects, sounds and harmless status effects. Their creatures are never summoned (see below).
//     .on()                         the mod is there
//     .sound(group, alt)            its sound for room, roomclose, shambles, takt, mes, counter, gamma, injection, radio,
//                                   venom, hydra, chloro, demon ... (alt when missing)
//     .fx(server, entity, name, oy) its Photon effect on an entity: room, roomopen, shambles, takt, mes, counter, gamma,
//                                   radio, injection, venom, cloud, cloudbig, puddle, redcloud, bigsplash, demon ...
//     .effect(e, name, ticks, amp)  shamblesed, gammashocked, messcreen, gammaknifescreen, countershockimpacteffect,
//                                   dokupoisoned, dokucowl, screen_shake_effect (only those: they only show or slow)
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
  // their sounds, and a few status effects. Their creatures (Room, Takt rocks, venom hydras ...) are NOT summoned: several
  // hurt whoever is near on their own or read the casting player's fruit data. So a boss shows the fruit's own effects and
  // sounds and keeps its damage its own. Every id is checked in the registry at run time; a missing one falls back.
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
