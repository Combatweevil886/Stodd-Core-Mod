// priority: 670
// HAKI AND SORCERY, THROUGH THE MODS' OWN SYSTEMS (STODD Core 3.7)
//   The level (22_mastery.js stages) drives True Prime Piece's own Haki and Jujutsu Craft's own cursed technique system, by
//   writing the same player variables and granting the same advancements those mods use when a player earns them there.
//   Nothing is ever taken away; every write only raises a value. Settings: powerMastery.haki (system, tpp) and
//   powerMastery.jjk in 00_config.js / config/stodd/progression.toml.
//
//   TRUE PRIME PIECE (trueprimepiecetwo, its PlayerVariables capability):
//     Observation  its kenhaki effect kept on, and its hakidodges charges refilled (TPP's PlayerhurtProcedure cancels one
//                  blow per charge while the effect is on). Nothing in TPP itself ever gives either.
//     Armament     busounlocked (TPP: busoexperiance >= busoexperianceneed while hurt), and the experience to match: its Haki
//                  key then hardens (busohaki: hits logia users)
//     Ryou         busoexperiance >= 15000 (TPP's RyouexpneedProcedure then sets hasryou itself) and hasryou
//     Conqueror's  TPP's WillpowerlevelProcedure re-derives willpower from its own bounty every tick (1M -> 2 ... 1B -> 11)
//                  and sets hasconq at 10M, so the bounty is raised to the floor of the willpower the level earns
//     (kenunlocked / haounlocked / foresight are set too: TPP keeps them but never sets them)
//   JUJUTSU CRAFT (jujutsucraft, its PlayerVariables capability and advancements):
//     grade        its sorcerer_grade_* advancements (CompletedAdvancementProcedure then sets PlayerLevel and its cursed
//                  energy); 24_links.js keeps the Fame at the matching floor so JJK never demotes
//     unlocks      Simple Domain, Reverse Cursed Technique 1/2, Falling Blossom Emotion, Domain Amplification, Domain
//                  Expansion (and the barrierless form and its counter), Black Flash, Observation of the Soul by stage
//     full stage   every skill advancement JJK's technique selection asks for; Heavenly Restriction's and Six Eyes' own
//     no technique JJK's own random roll (SelectRandomProcedure) at rollAtLevel
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 23_haki_sorcery.js disabled'); return }
  let M = S.cfg.powerMastery
  if (!M || M.enabled === false || !S.masteryStageFor) return
  let HK = M.haki || {}
  let TP = HK.tpp || {}
  let JK = M.jjk || { enabled: false }
  let LV = M.stageLevels
  let LAST = LV.length - 1
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)

  // ------------------------------------------------------------------ the mods' player variables
  // STODD Core's Java side (S.API.varGet / varSet: it syncs to the client) or the capability itself
  let CLS = {}
  function capOf(player, mod, cls) {
    try {
      if (CLS[mod] === undefined) { try { CLS[mod] = Java.loadClass(cls) } catch (e) { CLS[mod] = null } }
      if (CLS[mod] == null) return null
      let opt = player.getCapability(CLS[mod].PLAYER_VARIABLES_CAPABILITY, null).resolve()
      return opt.isPresent() ? opt.get() : null
    } catch (e) { return null }
  }
  let TPP_CLS = TP.variablesClass || 'net.mcreator.trueprimepiecetwo.network.TrueprimepiecetwoModVariables'
  let JJK_CLS = S.cfg.jjcVariablesClass || 'net.mcreator.jujutsucraft.network.JujutsucraftModVariables'
  function vget(player, mod, cls, name) {
    if (S.API != null) {
      try { let v = S.API.varGet(player, mod, name); if (v != null) return v } catch (e) { }
    }
    let c = capOf(player, mod, cls)
    if (c == null) return null
    try { return c[name] } catch (e) { return null }
  }
  function vset(player, mod, cls, name, value) {
    if (S.API != null) {
      try { if (S.API.varSet(player, mod, name, value)) return true } catch (e) { }
    }
    let c = capOf(player, mod, cls)
    if (c == null) return false
    try { c[name] = value; c.syncPlayerVariables(player); return true } catch (e) { return false }
  }
  let tget = (p, n) => vget(p, 'trueprimepiecetwo', TPP_CLS, n)
  let tset = (p, n, v) => vset(p, 'trueprimepiecetwo', TPP_CLS, n, v)
  let jget = (p, n) => vget(p, 'jujutsucraft', JJK_CLS, n)
  let jset = (p, n, v) => vset(p, 'jujutsucraft', JJK_CLS, n, v)
  function n0(v) { let x = Number(v); return isFinite(x) ? x : 0 }
  function truthy(v) { return v === true || String(v) === 'true' }
  // raise a number to at least `v`; true when it changed
  function atLeast(p, setter, getter, name, v) {
    let cur = getter(p, name)
    if (cur != null && n0(cur) >= v) return false
    return setter(p, name, v)
  }
  function turnOn(p, setter, getter, name) {
    if (truthy(getter(p, name))) return false
    return setter(p, name, true)
  }

  // ------------------------------------------------------------------ True Prime Piece's Haki
  let OBS = TP.observation || { fromStage: 1, charges: [1, 2, 3, 5], rechargeTicks: [400, 300, 200, 120] }
  let ARM = TP.armament || { fromStage: 2 }
  let RYOU = TP.ryou || { fromStage: 3 }
  let CONQ = TP.conqueror || { fromStage: 3, from: 6, to: 11 }
  // TPP's WillpowerlevelProcedure: the bounty each willpower needs
  let WILL_BOUNTY = { 1: 0, 2: 1e6, 3: 5e6, 4: 1e7, 5: 2.5e7, 6: 5e7, 7: 1e8, 8: 2.5e8, 9: 5e8, 10: 7.5e8, 11: 1e9 }
  let RYOU_EXP = 15000
  function pickAt(arr, i, d) { if (!arr || arr.length === 0) return d; return arr[Math.max(0, Math.min(arr.length - 1, i))] }
  function tppOn(player) { return S.hakiSystem && S.hakiSystem() === 'tpp' && S.masteryHas(player, 'haki') }
  function hakiStage(player) { return S.masteryStageFor(player, 'haki') }
  function obsCharges(stage) { return stage < OBS.fromStage ? 0 : Math.round(num(pickAt(OBS.charges, stage - OBS.fromStage, 1), 1)) }
  function obsRecharge(stage) { return Math.max(20, Math.round(num(pickAt(OBS.rechargeTicks, stage - OBS.fromStage, 400), 400))) }
  function willFor(player, stage) {
    if (stage < CONQ.fromStage) return 0
    let from = num(CONQ.from, 6), to = num(CONQ.to, 11)
    if (stage >= LAST) return to
    let lv = S.getLevel(player)
    return Math.max(from, Math.min(to - 1, from + (lv - LV[CONQ.fromStage])))
  }
  function obsOff(player) { return S.data(player).getBoolean('tpp_ken_off') }

  // brings the player's TPP Haki up to their stage; cheap when nothing changed (each write syncs the client)
  S.tppSync = function (player, force) {
    if (!tppOn(player)) return 0
    let st = hakiStage(player)
    let changed = 0
    if (st >= OBS.fromStage) {
      if (turnOn(player, tset, tget, 'kenunlocked')) changed++
      if (st >= LAST && turnOn(player, tset, tget, 'foresight')) changed++
    }
    if (st >= ARM.fromStage) {
      let need = n0(tget(player, 'busoexperianceneed'))
      if (need <= 0) need = 3500
      if (atLeast(player, tset, tget, 'busoexperiance', need)) changed++
      if (turnOn(player, tset, tget, 'busounlocked')) changed++
      let ch = tget(player, 'currenthaki')
      if (ch == null || String(ch) === '') { if (tset(player, 'currenthaki', 'buso')) changed++ }
    }
    if (st >= RYOU.fromStage) {
      if (atLeast(player, tset, tget, 'busoexperiance', RYOU_EXP)) changed++
      if (turnOn(player, tset, tget, 'hasryou')) changed++
    }
    let w = willFor(player, st)
    if (w > 0) {
      let floor = WILL_BOUNTY[Math.min(11, Math.max(1, w))] || 0
      if (TP.mirrorBounty === true && S.getBounty) { try { floor = Math.max(floor, Number(S.getBounty(player)) || 0) } catch (e) { } }
      if (atLeast(player, tset, tget, 'bounty', floor)) changed++
      if (turnOn(player, tset, tget, 'hasconq')) changed++
      if (turnOn(player, tset, tget, 'haounlocked')) changed++
      if (atLeast(player, tset, tget, 'willpower', w)) changed++
    }
    if (force && changed > 0) S.log('tpp haki ' + player.username + ': ' + changed + ' value(s) raised')
    return changed
  }
  // Observation: TPP's kenhaki effect kept on, a charge back every rechargeTicks up to the stage's charges
  function observationTick(player) {
    if (!tppOn(player)) return
    let st = hakiStage(player)
    let cap = obsCharges(st)
    if (cap <= 0) return
    let name = player.username
    if (obsOff(player)) return
    let d = S.data(player)
    let now = Number(player.age)
    if (now - (d.getInt('tpp_ken_fx') || -9999) >= 200 || now < d.getInt('tpp_ken_fx')) {
      d.putInt('tpp_ken_fx', now)
      S.run(player.server, 'effect give ' + name + ' trueprimepiecetwo:kenhaki 30 0 true')
    }
    let have = n0(tget(player, 'hakidodges'))
    if (have >= cap) { d.putInt('tpp_ken_t', now); return }
    let last = d.contains('tpp_ken_t') ? d.getInt('tpp_ken_t') : now - 99999
    if (now < last) last = now
    if (now - last >= obsRecharge(st)) {
      tset(player, 'hakidodges', Math.min(cap, Math.floor(have) + 1))
      d.putInt('tpp_ken_t', now)
    }
  }
  function partsAt(stage) {
    let out = []
    if (stage >= OBS.fromStage) out.push('Observation (' + obsCharges(stage) + ' dodge' + (obsCharges(stage) === 1 ? '' : 's') + (stage >= LAST ? ', Future Sight' : '') + ')')
    if (stage >= ARM.fromStage) out.push('Armament')
    if (stage >= RYOU.fromStage) out.push('Ryou')
    if (stage >= CONQ.fromStage) out.push("Conqueror's" + (stage >= LAST ? ' (willpower ' + num(CONQ.to, 11) + ')' : ''))
    return out
  }
  S.tppHakiLine = function (stage) {
    let p = partsAt(stage)
    return p.length ? 'True Prime Piece Haki: ' + p.join(', ') : 'True Prime Piece Haki: nothing yet'
  }
  S.tppHakiSummary = function (player) {
    let st = hakiStage(player)
    let bits = []
    if (st >= OBS.fromStage) bits.push('Observation ' + Math.floor(n0(tget(player, 'hakidodges'))) + '/' + obsCharges(st) + (obsOff(player) ? ' (off)' : ''))
    if (truthy(tget(player, 'busounlocked'))) bits.push('Armament')
    if (truthy(tget(player, 'hasryou'))) bits.push('Ryou')
    if (truthy(tget(player, 'hasconq'))) bits.push("Conqueror's, willpower " + Math.floor(n0(tget(player, 'willpower'))))
    return 'TPP Haki: ' + (bits.length ? bits.join(', ') : 'none yet')
  }

  // ------------------------------------------------------------------ Jujutsu Craft
  let JJK_ON = JK.enabled !== false
  let GRADES = (JK.grades || []).slice().sort((a, b) => a.level - b.level)
  let queue = []                                  // [playerName, advancement id]
  let queued = new Set()
  function grant(player, id) {
    let k = player.username + '|' + id
    if (queued.has(k)) return
    queued.add(k)
    queue.push([player.username, id])
  }
  let jjkPresent = null
  function capOfAny() {
    if (jjkPresent == null) {
      let mod = false
      try { mod = !!Platform.isLoaded('jujutsucraft') } catch (e) { }
      try { Java.loadClass(JJK_CLS); jjkPresent = true } catch (e) { jjkPresent = mod && S.API != null }
    }
    return jjkPresent
  }
  function jjkOn(player) { return JJK_ON && capOfAny() && S.masteryHas(player, 'sorcery') }
  function gradeFor(level) {
    let g = null
    GRADES.forEach(x => { if (level >= x.level) g = x })
    return g
  }
  function technique(player) { let t = jget(player, 'PlayerCurseTechnique'); return t == null ? null : n0(t) }
  S.jjkSync = function (player, force) {
    if (!jjkOn(player)) return 0
    let d = S.data(player)
    let lv = S.getLevel(player)
    let st = S.masteryStageFor(player, 'sorcery')
    let n = 0
    // a Cursed Energy origin still without a technique gets Jujutsu Craft's own roll
    let roll = num(JK.rollAtLevel, 0)
    let tech = technique(player)
    if (roll > 0 && lv >= roll && tech != null && tech === 0 && !d.getBoolean('jjk_rolled')) {
      d.putBoolean('jjk_rolled', true)
      try {
        Java.loadClass('net.mcreator.jujutsucraft.procedures.SelectRandomProcedure').execute(player.level, player.getX(), player.getY(), player.getZ(), player)
        player.tell(Text.darkPurple('[Cursed Energy] ').append(Text.white('Your cursed technique has awakened.')))
        n++
      } catch (e) { S.log('jjk roll ' + e) }
      tech = technique(player)
    }
    // the grade (and every grade under it, in order: JJK sets its level from each)
    let gi = -1
    GRADES.forEach((g, i) => { if (lv >= g.level) gi = i })
    let had = d.contains('jjk_grade') ? d.getInt('jjk_grade') : -1
    if (gi > had || force) {
      for (let i = 0; i <= gi; i++) grant(player, 'jujutsucraft:' + GRADES[i].id)
      if (gi > had) { d.putInt('jjk_grade', gi); n++; if (JK.refill !== false) d.putBoolean('jjk_refill', true) }
    }
    // the stage unlocks
    let hadSt = d.contains('jjk_stage') ? d.getInt('jjk_stage') : -1
    if (st > hadSt || force) {
      ;(JK.unlocks || []).forEach(u => { if (u.stage <= st) u.ids.forEach(id => grant(player, 'jujutsucraft:' + id)) })
      if (st >= num(JK.fullStage, LAST)) {
        ;(JK.fullGrants || []).forEach(id => grant(player, 'jujutsucraft:' + id))
        if (tech === -1) (JK.heavenly || []).forEach(id => grant(player, 'jujutsucraft:' + id))
        let six = String(JK.sixEyes || 'gojo')
        if (six === 'all' || (six === 'gojo' && tech === 2)) {
          if (!truthy(jget(player, 'FlagSixEyes'))) jset(player, 'FlagSixEyes', true)
          grant(player, 'jujutsucraft:advancement_six_eyes')
        }
      }
      if (st > hadSt) { d.putInt('jjk_stage', st); n++ }
    }
    return n
  }
  S.jjkStageLine = function (player, stage) {
    if (!jjkOn(player)) return null
    let g = gradeFor(S.getLevel(player))
    let bits = [g ? g.name : 'no grade yet']
    let names = { mastery_simple_domain: 'Simple Domain', reverse_cursed_technique_1: 'Reverse Cursed Technique', reverse_cursed_technique_2: 'RCT 2',
      mastery_falling_blossom_emotion: 'Falling Blossom Emotion', mastery_domain_amplification: 'Domain Amplification', mastery_domain_expansion: 'Domain Expansion',
      black_flash: 'Black Flash', observation_of_the_soul: 'Observation of the Soul' }
    ;(JK.unlocks || []).forEach(u => { if (u.stage === stage) u.ids.forEach(id => { if (names[id]) bits.push(names[id]) }) })
    if (stage >= num(JK.fullStage, LAST)) bits.push('every skill of your technique')
    return 'Jujutsu Craft: ' + bits.join(', ')
  }
  S.jjkSummary = function (player) {
    if (!jjkOn(player)) return null
    let g = gradeFor(S.getLevel(player))
    let ce = jget(player, 'PlayerCursePower'), mx = jget(player, 'PlayerCursePowerMAX')
    let t = technique(player)
    return 'JJK ' + (g ? g.name : 'ungraded') + ' (its level ' + Math.floor(n0(jget(player, 'PlayerLevel'))) + '), cursed energy ' + Math.floor(n0(ce)) + '/' + Math.floor(n0(mx)) +
      ', technique ' + (t == null ? '?' : t === 0 ? 'none yet' : t === -1 ? 'Heavenly Restriction' : '#' + t)
  }

  // ------------------------------------------------------------------ when
  ServerEvents.tick(event => {
    let per = Math.max(1, num(JK.grantsPerTick, 2))
    for (let i = 0; i < per && queue.length > 0; i++) {
      let q = queue.shift()
      queued.delete(q[0] + '|' + q[1])
      S.run(event.server, 'advancement grant ' + q[0] + ' only ' + q[1])
    }
  })
  PlayerEvents.tick(event => {
    let p = event.player
    let age = Number(p.age)
    try { if (age % 20 === 3) observationTick(p) } catch (e) { S.log('tpp observation ' + e) }
    if (age % 40 !== 17) return
    try { S.tppSync(p, false) } catch (e) { S.log('tpp haki ' + e) }
    try { S.jjkSync(p, false) } catch (e) { S.log('jjk ' + e) }
    // after a new grade JJK recomputes the maximum: fill it once that has happened
    try {
      let d = S.data(p)
      if (d.getBoolean('jjk_refill') && jjkOn(p)) {
        let mx = jget(p, 'PlayerCursePowerMAX')
        if (mx != null && n0(mx) > 0) { jset(p, 'PlayerCursePower', n0(mx)); d.putBoolean('jjk_refill', false) }
      }
    } catch (e) { }
  })
  function both(p, force) {
    try { S.tppSync(p, force) } catch (e) { S.log('tpp haki ' + e) }
    try { S.jjkSync(p, force) } catch (e) { S.log('jjk ' + e) }
  }
  PlayerEvents.loggedIn(event => { let p = event.player; event.server.scheduleInTicks(120, () => both(p, true)) })
  PlayerEvents.respawned(event => { let p = event.player; event.server.scheduleInTicks(40, () => both(p, false)) })
  // a level change (S.applyStats, wrapped by 22_mastery.js) brings both up at once
  let baseApply = S.applyStats
  if (typeof baseApply === 'function') {
    S.applyStats = function (player) { baseApply(player); both(player, false) }
  }

  // ------------------------------------------------------------------ /stodd haki
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let status = ctx => {
      let p = ctx.source.getPlayerOrException()
      ctx.source.sendSystemMessage(Text.red('[Haki] ').append(Text.white(S.hakiSystem ? S.hakiSystem() : '?')).append(Text.gray('  ' + (tppOn(p) ? S.tppHakiSummary(p) : 'True Prime Piece Haki is not in use'))))
      let js = S.jjkSummary(p)
      if (js) ctx.source.sendSystemMessage(Text.darkPurple('[Cursed Energy] ').append(Text.gray(js)))
      return 1
    }
    let setObs = (off) => ctx => {
      let p = ctx.source.getPlayerOrException()
      S.data(p).putBoolean('tpp_ken_off', off)
      if (off) S.run(p.server, 'effect clear ' + p.username + ' trueprimepiecetwo:kenhaki')
      else S.data(p).putInt('tpp_ken_fx', -99999)
      ctx.source.sendSystemMessage(Text.red('[Haki] ').append(Text.white('Observation Haki ' + (off ? 'off' : 'on') + '.')))
      return 1
    }
    event.register(Commands.literal('stodd').then(Commands.literal('haki').executes(status)
      .then(Commands.literal('observation').then(Commands.literal('off').executes(setObs(true))).then(Commands.literal('on').executes(setObs(false))))
      .then(Commands.literal('sync').requires(src => src.hasPermission(2)).executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        both(p, true)
        ctx.source.sendSystemMessage(Text.green('Haki and cursed energy re-applied for your level.'))
        return 1
      }))))
  })
})()
