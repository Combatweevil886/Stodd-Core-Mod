// priority: 562
// THE DRUNKEN CAPTAIN (STODD Core 3.11) - guardian of Road Poneglyph II
//   His ship ran aground long ago in the middle of an island and he never left it: the Captain's Wreck (a galleon half
//   buried in sand, the caged Road Poneglyph in its hold). He sleeps in his cabin at the stern, snoring at his chair by
//   the Captain's Keg. OFFER HIM SOME BOOZE - right-click the keg, or the snoring captain, with a bottle of rum (or any
//   booze another mod adds: ale, beer, wine, mead, sake, grog ...) - and he wakes up for a fight.
//   A scarred old swordsman, one eye gone under a patch, a chrome forearm with a pistol in it. Haki is his whole art:
//     ARMAMENT  his black blade reaches logia users (True Prime Piece's Armament Haki stays on him the whole fight)
//     OBSERVATION  he sways out of the way of blows like a drunk falling over (more the drunker he is); his cyber reflexes
//               sometimes answer with a riposte
//     CONQUEROR'S  at LAST CALL (half health) and now and then after: weak creatures faint, everyone near reels
//   Sword: a three-cut combo, Iai: Black Crescent (flying slashes), the Drunken Lunge, the Maelstrom spin.
//   Small cyberware: the Flintlock Arm (shots from his forearm), the Chain Hook (fires his hand on a chain to drag you in).
//   And bottles: Last Round (he throws burning rum). At LAST CALL his patch tears off - a red optic burns in the empty
//   socket - and once he takes a long swig from his flask (break it off by hitting him hard enough).
//   Booze during the fight: right-click him with it. He drinks it - a moment he cannot defend - and gets drunker: he hits
//   harder and dodges more, but his aim wanders.
//   His title and bounty: config/stodd/content/bosses/drunken_captain.json (32_bounty.js). His settings are in the same
//   file ("tuning"). /stodd captain [summon|reset]
;(function () {
  let S = global.stodd
  if (!S || !S.ready || !S.fightKit) { console.error('[STODD] 05_util.js / 55_fight_kit.js failed to load - 59_captain.js disabled'); return }
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let C = Object.assign({
    enabled: true, name: 'The Drunken Captain', entity: 'auto', fallbackEntity: 'minecraft:vindicator',
    health: 1600, attack: 18, armor: 12, toughness: 6, speed: 0.3, arenaRadius: 32, xpOrbs: 1000, loot: [],
    healthPerExtraPlayer: 0.35, damageMultiplier: 1, lastCallAt: 0.5, lastCallDamage: 1.2,
    observation: 0.10, observationLastCall: 0.18, drunkDodge: 0.04, drunkDamage: 0.10, maxDrunk: 3, riposte: 0.5,
    swigAt: 0.35, swigHeal: 0.06, swigBreak: 0.05, cooldownTicks: 6000, leaveAfterTicks: 1800, sleeper: true,
    boozeItems: ['stodd:rum'],
    boozeWords: ['rum', 'grog', 'ale', 'beer', 'lager', 'stout', 'wine', 'mead', 'sake', 'vodka', 'whiskey', 'whisky', 'cider', 'brandy', 'liquor', 'booze', 'tequila', 'gin', 'soju', 'moonshine', 'spirits', 'cocktail']
  }, S.cfg.drunken_captain || {})
  if (C.enabled === false) { console.info('[STODD] The Drunken Captain is switched off (bosses/drunken_captain.json)'); return }
  let BOSS = 'drunken_captain', BOSS_ID = 'stodd:drunken_captain', KEG = 'stodd:captains_keg'
  let TAG = 'stodd_drunken_captain', SLEEP_TAG = 'stodd_captain_sleeper'
  let NAME = String(C.name || 'The Drunken Captain')
  let K = S.fightKit({ name: 'The Drunken Captain', radius: () => num(C.arenaRadius, 32), dmg: () => num(C.damageMultiplier, 1), bar: 'stodd:drunken_captain', vRange: 20 })
  let P = K.P, hd = K.hd, d3 = K.d3
  let ENTITY = (C.entity && C.entity !== 'auto') ? String(C.entity) : BOSS_ID

  // ------------------------------------------------------------------ booze
  function isBooze(id) {
    id = String(id || '')
    if (!id || id === 'minecraft:air') return false
    if ((C.boozeItems || []).indexOf(id) >= 0) return true
    let path = id.split(':')[1] || id
    let words = path.split(/[_\/]/)
    return (C.boozeWords || []).some(w => words.indexOf(w) >= 0)
  }
  function refusal(id) {
    id = String(id || '')
    if (/potion/.test(id)) return '"Medicine? Do I look sick to you?" He rolls over.'
    if (/water|milk/.test(id)) return '"Water?! Do I look like a fish?" He goes back to snoring.'
    if (/honey|juice|tea|coffee|cocoa|soup|stew/.test(id)) return '"That\'s not a drink, that\'s a dessert." Snore.'
    return 'The captain snores, one hand on the empty keg. Maybe a drink would wake him.'
  }
  function heldId(player) { try { return String(player.getMainHandItem().getId()) } catch (e) { return '' } }
  function useOne(player) {
    try { if (player.isCreative()) return } catch (e) { }
    try { player.getMainHandItem().shrink(1) } catch (e) { }
    try { player.give(Item.of('minecraft:glass_bottle')) } catch (e) { }
  }

  // ------------------------------------------------------------------ where he sleeps
  // the kegs: those of the road records (70_road_guardians.js) and any clicked this session (a keg set down by hand)
  let handKegs = {}
  function kegs(server) {
    let out = []
    try { if (S.roadGuardianSites) S.roadGuardianSites(server, BOSS).forEach(r => out.push({ x: r.px, y: r.py, z: r.pz, rec: r })) } catch (e) { }
    Object.keys(handKegs).forEach(k => { if (!out.some(q => K.cooldownKey(q) === k)) out.push(handKegs[k]) })
    return out
  }
  function recFor(server, pos) {
    let out = null
    try { if (S.roadGuardianSites) S.roadGuardianSites(server, BOSS).forEach(r => { if (r.px === Math.floor(pos.x) && r.py === Math.floor(pos.y) && r.pz === Math.floor(pos.z)) out = r }) } catch (e) { }
    return out
  }
  // his chair is two blocks west of the keg (the wreck is never turned); he sits facing it
  function seat(keg) { return { x: keg.x - 1.5, y: keg.y, z: keg.z + 0.5 } }
  let sleepers = {}    // keg key -> the sleeping body
  function isSleeper(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(SLEEP_TAG) } catch (x) { return false } }
  function isCaptain(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(TAG) } catch (x) { return false } }
  function sleepTick(server, level) {
    if (C.sleeper === false || level == null) return
    kegs(server).forEach(keg => {
      let key = K.cooldownKey(keg), s = sleepers[key]
      let near = false, close = false
      try { level.getPlayers().forEach(p => { let d = d3(P(p), keg); if (d < 48) near = true; if (d < 28) close = true }) } catch (e) { }
      let busy = fight != null && fight.kegKey === key
      if (s != null && (!near || busy || !s.isAlive())) { try { s.discard() } catch (e) { } delete sleepers[key]; s = null }
      if (s != null || busy || !close) return
      if (K.cooldownLeft(level, BOSS, keg) > 0) return
      try { if (!level.hasChunk(Math.floor(keg.x) >> 4, Math.floor(keg.z) >> 4)) return } catch (e) { }
      if (S.routeBuild && S.routeBuild.blockIdAt && S.routeBuild.blockIdAt(level, keg.x, keg.y, keg.z) !== KEG) return
      let f0 = { server: server, level: level, c: keg }
      let at = seat(keg)
      let e = K.makeBody(f0, [ENTITY, C.fallbackEntity], at, { name: Text.gray(NAME + ' (asleep)'), noAi: true, invulnerable: true, silent: true, yaw: -90,
        data: { stodd_captain_sleeper: true }, knockback: 1 })
      if (e == null) return
      try { e.setPose(K.Pose.SITTING) } catch (x) { }
      sleepers[key] = e
    })
    // snoring
    Object.keys(sleepers).forEach(key => {
      let s = sleepers[key]
      if (s == null || !s.isAlive()) return
      let q = P(s)
      try { s.setPose(K.Pose.SITTING) } catch (x) { }
      K.run({ server: server }, 'particle minecraft:cloud ' + K.f1(q.x) + ' ' + K.f1(q.y + 2.2) + ' ' + K.f1(q.z) + ' 0.2 0.1 0.2 0.01 2 force')
      K.run({ server: server }, 'playsound minecraft:entity.fox.sleep hostile @a ' + K.f1(q.x) + ' ' + K.f1(q.y) + ' ' + K.f1(q.z) + ' 0.7 0.5')
    })
  }

  // ------------------------------------------------------------------ the fight
  let fight = null
  function players(f) { return K.players(f) }
  function bossName(f) { return f.phase === 2 ? '✦ ' + NAME + ' ✦' : NAME }
  function setName(f) {
    try { f.boss.setCustomName(f.phase === 2 ? Text.red(bossName(f)).bold() : Text.gold(bossName(f)).bold()) } catch (e) { }
    try { f.boss.setCustomNameVisible(true) } catch (e) { }
  }
  function start(player, keg) {
    let server = player.server, level = player.level
    if (fight != null) { K.status(player, NAME + ' is already fighting.', 'gold'); return false }
    let left = K.cooldownLeft(level, BOSS, keg)
    if (left > 0) { K.status(player, 'He is still sleeping off the last fight (' + Math.ceil(left / 1200) + ' min).', 'gray'); return false }
    let rec = recFor(server, keg)
    let c = rec ? { x: rec.ax, y: rec.ay, z: rec.az } : { x: keg.x + 0.5, y: keg.y, z: keg.z + 0.5 }
    let deck = rec ? { x: keg.x + 14.5, y: keg.y, z: keg.z + 0.5 } : { x: keg.x + 0.5, y: keg.y, z: keg.z + 2.5 }
    let n = 1
    try { level.getPlayers().forEach(p => { if (!K.same(p, player) && K.alive(p) && hd(P(p), c) <= num(C.arenaRadius, 32)) n++ }) } catch (e) { }
    let f = { server: server, level: level, c: c, keg: keg, kegKey: K.cooldownKey(keg), deck: deck, rec: rec, phase: 1, t: 0, boss: null, cd: {}, move: null,
      max: Math.round(num(C.health, 1600) * (1 + num(C.healthPerExtraPlayer, 0.35) * (n - 1))), lonely: 0, lock: 44, drunk: 0, mult: 1, bolts: [],
      swig: false, starter: player.username }
    fight = f
    let s = sleepers[f.kegKey]
    let at = s != null && s.isAlive() ? P(s) : seat(keg)
    if (s != null) { try { s.discard() } catch (e) { } delete sleepers[f.kegKey] }
    let e = null
    try { e = K.makeBody(f, [ENTITY, C.fallbackEntity], at, { max: f.max, health: f.max, attack: num(C.attack, 18), armor: num(C.armor, 12), toughness: num(C.toughness, 6),
      speed: num(C.speed, 0.3), name: Text.gold(NAME).bold(), yaw: -90, scale: 1.3,
      data: { stodd_drunken_captain: true, stodd_boss_id: BOSS_ID, stodd_boss_name: NAME, stodd_bname: NAME, stodd_blvl: 1, stodd_fixedlvl: true } }) } catch (x) { console.error('[STODD] ' + NAME + ' body: ' + x) }
    if (e == null) { fight = null; K.status(player, NAME + ' could not wake (see the log).', 'red'); return false }
    f.boss = e
    K.pose(f, 'EMERGING')
    K.barShow(f, bossName(f), 'gold', 'yellow')
    K.title(f, NAME.toUpperCase(), 'Guardian of Road Poneglyph II', 'gold')
    K.say(f, '[' + NAME + '] "*hic* ...who\'s pouring? ...Ahh. That\'s the good stuff. Now - who wants to dance?"', 'gold')
    K.sound(f, 'minecraft:entity.generic.drink', at, 2, 0.7)
    K.sound(f, 'minecraft:entity.villager.celebrate', at, 2, 0.5)
    console.info('[STODD] The Drunken Captain: woken by ' + player.username + ' at ' + Math.floor(keg.x) + ' ' + Math.floor(keg.y) + ' ' + Math.floor(keg.z) + ' (' + n + ' fighter' + (n > 1 ? 's' : '') + ', ' + f.max + ' health)')
    return true
  }
  // he wakes, stretches, and jumps out onto the deck
  function leap(f) {
    let from = P(f.boss)
    try { f.boss.teleportTo(f.deck.x, f.deck.y, f.deck.z) } catch (e) { }
    K.line(from, f.deck, 1.5, a => K.part(f, 'minecraft:cloud', { x: a.x, y: a.y + 1.5, z: a.z }, 0.2, 0.2, 0.2, 0, 2))
    K.part(f, 'minecraft:explosion', f.deck, 1, 0.2, 1, 0, 3)
    K.sound(f, 'minecraft:entity.generic.explode', f.deck, 2, 1.3)
    K.within(f, f.deck, 4, p => { K.hit(f, p, 6); K.away(f.deck, p, 0.9, 0.5) })
  }

  // ------------------------------------------------------------------ his moves
  function wobble(f) { return (Math.random() - 0.5) * f.drunk * 16 }       // a drunk's aim, in degrees
  function aimAt(f, q) {
    let b = P(f.boss), a = Math.atan2(-(q.x - b.x), q.z - b.z) * 180 / Math.PI + wobble(f)
    K.faceYaw(f.boss, a)
  }
  function crescent(f, yawOff, dmg) {
    let b = P(f.boss), y = (Number(f.boss.getYRot()) + yawOff) * Math.PI / 180
    let dir = { x: -Math.sin(y), z: Math.cos(y) }
    K.bolt(f, { at: { x: b.x + dir.x, y: b.y + 1.3, z: b.z + dir.z }, to: { x: b.x + dir.x * 26, y: b.y + 1.3, z: b.z + dir.z * 26 }, speed: 1.3, life: 22, r: 2.2, pierce: true,
      trail: 'minecraft:sweep_attack', trailN: 1, spread: 0.1,
      tick: bb => { if (bb.t % 2 === 0) K.part(f, 'minecraft:dust 0.05 0.02 0.05 2.2', bb.at, 0.9, 0.3, 0.9, 0, 8) },
      onHit: (p) => { K.hit(f, p, dmg); K.effect(p, 'minecraft:slowness', 30, 1); K.part(f, 'minecraft:crit', P(p), 0.4, 0.8, 0.4, 0.2, 10) } })
  }
  function shoot(f, p) {
    let b = P(f.boss), l = K.lookVec(f.boss)
    let from = { x: b.x + l.x * 0.8 + l.z * 0.5, y: b.y + 1.9, z: b.z + l.z * 0.8 - l.x * 0.5 }, q = P(p)
    let to = { x: q.x + (Math.random() - 0.5) * f.drunk * 0.8, y: q.y + 1.1, z: q.z + (Math.random() - 0.5) * f.drunk * 0.8 }
    K.bolt(f, { at: from, to: to, speed: 2.4, life: 16, r: 0.9, trail: 'minecraft:smoke', trailN: 1, spread: 0.02,
      onHit: pl => { K.hit(f, pl, 5); K.part(f, 'minecraft:crit', P(pl), 0.3, 0.5, 0.3, 0.1, 6) } })
    K.part(f, 'minecraft:flash', from, 0, 0, 0, 0, 1)
    K.sound(f, 'minecraft:entity.firework_rocket.blast', from, 2, 0.6)
  }
  function bottle(f, p) {
    let b = P(f.boss), q = P(p)
    let to = { x: q.x + (Math.random() - 0.5) * (2 + f.drunk), y: q.y, z: q.z + (Math.random() - 0.5) * (2 + f.drunk) }
    K.bolt(f, { at: { x: b.x, y: b.y + 2.2, z: b.z }, to: to, speed: 0.7, life: Math.max(8, Math.round(d3(b, to) / 0.7)) + 2, r: 0.8, arc: 0.45,
      trail: 'minecraft:item minecraft:glass_bottle', trailN: 1, spread: 0,
      onEnd: at => {
        let g = { x: at.x, y: to.y, z: at.z }
        K.part(f, 'minecraft:flame', g, 1.4, 0.3, 1.4, 0.03, 40)
        K.part(f, 'minecraft:item minecraft:glass', g, 0.3, 0.2, 0.3, 0.1, 10)
        K.sound(f, 'minecraft:block.glass.break', g, 2, 0.8)
        K.sound(f, 'minecraft:item.firecharge.use', g, 2, 1)
        K.within(f, g, 2.8, pl => K.hit(f, pl, 5, { fire: 5 }))
      } })
  }
  let MOVES = {
    combo: { phases: [1, 2], cd: 50, weight: 4, start: (f, m) => { m.p = K.nearest(players(f), P(f.boss)); if (m.p == null || d3(P(m.p), P(f.boss)) > 5.5) return false },
      tick: (f, m) => {
        if (m.t % 7 === 1 && m.t <= 15) {
          if (K.alive(m.p)) aimAt(f, P(m.p))
          K.swing(f)
          K.cone(f, 5, 130, p => K.hit(f, p, 7))
          let b = P(f.boss), l = K.lookVec(f.boss)
          K.part(f, 'minecraft:sweep_attack', { x: b.x + l.x * 2, y: b.y + 1.3, z: b.z + l.z * 2 }, 0.6, 0.2, 0.6, 0, 2)
          K.sound(f, 'minecraft:entity.player.attack.sweep', b, 1.6, 0.8 + m.t * 0.02)
        }
        return m.t >= 20
      } },
    iai: { phases: [1, 2], cd: 130, weight: 3, start: (f, m) => {
        m.p = K.pick(players(f)); if (m.p == null) return false
        K.pose(f, 'CROUCHING'); aimAt(f, P(m.p))
        K.say(f, '[' + NAME + '] "Iai... Black Crescent."', 'dark_gray')
        K.sound(f, 'minecraft:item.armor.equip_iron', P(f.boss), 2, 0.5)
      },
      tick: (f, m) => {
        if (m.t < 16 && K.alive(m.p)) aimAt(f, P(m.p))
        if (m.t < 16 && m.t % 3 === 0) K.part(f, 'minecraft:dust 0.05 0.02 0.05 1.6', P(f.boss), 0.6, 1, 0.6, 0, 10)
        if (m.t === 16) {
          let dmg = 13
          crescent(f, 0, dmg)
          if (f.phase === 2) { crescent(f, -22, dmg); crescent(f, 22, dmg) }
          K.sound(f, 'minecraft:entity.player.attack.sweep', P(f.boss), 3, 0.5)
          K.sound(f, 'minecraft:item.trident.riptide_1', P(f.boss), 2, 1.4)
        }
        return m.t >= 26
      } },
    lunge: { phases: [1, 2], cd: 110, weight: 3, start: (f, m) => {
        m.p = K.farthest(players(f), P(f.boss)); if (m.p == null || d3(P(m.p), P(f.boss)) < 5) return false
        K.pose(f, 'LONG_JUMPING'); aimAt(f, P(m.p))
        let b = P(f.boss), y = Number(f.boss.getYRot()) * Math.PI / 180
        m.to = { x: b.x - Math.sin(y) * 11, y: b.y, z: b.z + Math.cos(y) * 11 }
        K.sound(f, 'minecraft:entity.goat.long_jump', b, 2, 0.6)
      },
      tick: (f, m) => {
        let b = P(f.boss), dx = m.to.x - b.x, dz = m.to.z - b.z, d = Math.sqrt(dx * dx + dz * dz)
        if (d > 1.2 && m.t <= 12) {
          K.push(f.boss, dx / d * 1.1, 0.05, dz / d * 1.1)
          K.part(f, 'minecraft:cloud', b, 0.3, 0.2, 0.3, 0, 2)
          K.within(f, b, 2.4, p => { if (!m.hit) m.hit = {}; if (m.hit[p.username]) return; m.hit[p.username] = true; K.hit(f, p, 11); K.away(b, p, 1.0, 0.45) })
        }
        return m.t >= 16
      } },
    whirl: { phases: [1, 2], cd: 140, weight: 2, start: (f, m) => { if (!players(f).some(p => d3(P(p), P(f.boss)) < 7)) return false; K.pose(f, 'SPIN_ATTACK'); K.say(f, '[' + NAME + '] "Maelstrom!"', 'aqua') },
      tick: (f, m) => {
        let b = P(f.boss)
        if (m.t % 6 === 0) {
          K.within(f, b, 5.2, p => { K.hit(f, p, 5); K.toward(b, p, 0.25, 0.1) })
          for (let a = 0; a < 360; a += 45) K.part(f, 'minecraft:sweep_attack', { x: b.x + Math.cos(a * Math.PI / 180) * 3, y: b.y + 1.2, z: b.z + Math.sin(a * Math.PI / 180) * 3 }, 0, 0, 0, 0, 1)
          K.sound(f, 'minecraft:entity.player.attack.sweep', b, 1.5, 1.2)
        }
        return m.t >= 30
      } },
    pistol: { phases: [1, 2], cd: 120, weight: 3, start: (f, m) => {
        m.p = K.farthest(players(f), P(f.boss)); if (m.p == null) return false
        K.pose(f, 'SNIFFING'); aimAt(f, P(m.p))
        K.sound(f, 'minecraft:block.piston.extend', P(f.boss), 2, 1.6)
      },
      tick: (f, m) => {
        if (K.alive(m.p)) aimAt(f, P(m.p))
        if (m.t >= 8 && m.t <= 26 && m.t % 6 === 2 && K.alive(m.p)) shoot(f, m.p)
        return m.t >= 30
      } },
    grapple: { phases: [1, 2], cd: 160, weight: 2, start: (f, m) => {
        let b = P(f.boss)
        m.p = K.farthest(players(f).filter(p => d3(P(p), b) >= 6 && d3(P(p), b) <= 24), b); if (m.p == null) return false
        K.pose(f, 'USING_TONGUE'); aimAt(f, P(m.p))
        K.say(f, '[' + NAME + '] "Come here, you!"', 'gold')
      },
      tick: (f, m) => {
        let b = P(f.boss)
        if (m.t === 8 && K.alive(m.p)) {
          let q = P(m.p)
          K.line({ x: b.x, y: b.y + 1.8, z: b.z }, { x: q.x, y: q.y + 1, z: q.z }, 0.6, a => K.part(f, 'minecraft:dust 0.6 0.65 0.75 1', a, 0, 0, 0, 0, 1))
          K.sound(f, 'minecraft:block.chain.place', b, 2, 0.6)
          let dx = b.x - q.x, dz = b.z - q.z, d = Math.sqrt(dx * dx + dz * dz) || 1
          K.push(m.p, dx / d * Math.min(2.6, d * 0.22), 0.45, dz / d * Math.min(2.6, d * 0.22))
          K.status(m.p, 'The chain hook has you!', 'red')
        }
        if (m.t === 18 && K.alive(m.p) && d3(P(m.p), b) < 6) { aimAt(f, P(m.p)); K.swing(f); K.hit(f, m.p, 10); K.sound(f, 'minecraft:entity.player.attack.strong', b, 2, 0.8) }
        return m.t >= 24
      } },
    bottles: { phases: [1, 2], cd: 150, weight: 2, start: (f, m) => { if (players(f).length === 0) return false; K.pose(f, 'CROAKING'); K.say(f, '[' + NAME + '] "Last round\'s on me!"', 'gold') },
      tick: (f, m) => {
        if (m.t === 10) { let ps = players(f); if (ps.length === 0) return true; for (let i = 0; i < Math.min(4, 1 + ps.length + (f.phase === 2 ? 1 : 0)); i++) bottle(f, ps[i % ps.length]) }
        return m.t >= 18
      } },
    conqueror: { phases: [2], cd: 600, weight: 1, start: (f, m) => conquerorStart(f), tick: (f, m) => conquerorTick(f, m) },
    swig: { phases: [2], cd: 99999, weight: 6, urgent: true, when: f => !f.swig && f.boss != null && Number(f.boss.getHealth()) <= f.max * num(C.swigAt, 0.35),
      start: (f, m) => {
        f.swig = true; m.taken = 0
        K.pose(f, 'DIGGING')
        K.say(f, '[' + NAME + '] "Hold on... hold on. Captain needs a drink."', 'gold')
        K.sound(f, 'minecraft:entity.generic.drink', P(f.boss), 2, 0.6)
      },
      tick: (f, m) => {
        if (m.broken) return true
        if (m.t % 8 === 0) {
          try { f.boss.heal(f.max * num(C.swigHeal, 0.06) / 5) } catch (e) { }
          K.part(f, 'minecraft:heart', P(f.boss), 0.4, 1, 0.4, 0, 1)
          K.sound(f, 'minecraft:entity.generic.drink', P(f.boss), 1.5, 0.8)
        }
        if (m.t === 40) { f.drunk = Math.min(num(C.maxDrunk, 3), f.drunk + 1); hiccup(f) }
        return m.t >= 40
      } },
    gulp: { phases: [1, 2], cd: 0, weight: 0, when: () => false, start: (f, m) => { K.pose(f, 'DIGGING') },
      tick: (f, m) => {
        if (m.t % 10 === 0) K.sound(f, 'minecraft:entity.generic.drink', P(f.boss), 1.5, 0.9)
        if (m.t === 30) { f.drunk = Math.min(num(C.maxDrunk, 3), f.drunk + 1); hiccup(f) }
        return m.t >= 30
      } }
  }
  function hiccup(f) {
    K.say(f, '[' + NAME + '] "*HIC*" (drunk: ' + f.drunk + '/' + num(C.maxDrunk, 3) + ')', 'yellow')
    K.part(f, 'minecraft:bubble_pop', P(f.boss), 0.5, 1.2, 0.5, 0.05, 14)
  }
  function conquerorStart(f) {
    K.pose(f, 'ROARING')
    K.title(f, 'CONQUEROR\'S HAKI', NAME + ' lets it out', 'dark_red')
    K.sound(f, 'minecraft:entity.warden.sonic_charge', P(f.boss), 3, 0.6)
    K.run(f, 'photon fx photon:conqstartup entity ' + S.uuidOf(f.boss) + ' 0 1 0 0 0 0 0 false true')
  }
  function conquerorTick(f, m) {
    let b = P(f.boss)
    if (m.t < 20 && m.t % 4 === 0) K.part(f, 'minecraft:dust 0.1 0 0 2', b, 1.5, 1.5, 1.5, 0, 20)
    if (m.t === 20) {
      K.within(f, b, num(C.arenaRadius, 32), p => {
        K.hit(f, p, 6)
        K.effect(p, 'minecraft:slowness', 50, 2); K.effect(p, 'minecraft:nausea', 90, 0); K.effect(p, 'minecraft:weakness', 70, 0)
        K.status(p, 'Conqueror\'s Haki: your knees buckle', 'dark_red')
        K.run(f, 'photon fx photon:conqhakiimpactt entity ' + S.uuidOf(p) + ' 0 1 0 0 0 0 0 false true')
      })
      // creatures too weak to stand it faint
      try {
        f.level.getEntities().forEach(e => {
          try {
            if (e.isPlayer() || K.same(e, f.boss) || !e.isLiving() || e.getPersistentData().contains('stodd_boss_id')) return
            if (d3(P(e), b) > 24 || Number(e.getMaxHealth()) > 40) return
            K.effect(e, 'minecraft:slowness', 200, 6); K.effect(e, 'minecraft:weakness', 200, 4)
            K.effect(e, 'trueprimepiecetwo:sleepeffect', 200, 0)
          } catch (x) { }
        })
      } catch (e) { }
      for (let a = 0; a < 360; a += 20) K.part(f, 'minecraft:electric_spark', { x: b.x + Math.cos(a * Math.PI / 180) * 5, y: b.y + 1, z: b.z + Math.sin(a * Math.PI / 180) * 5 }, 0.4, 1.2, 0.4, 0.3, 6)
      K.part(f, 'minecraft:dust 0 0 0 3', b, 4, 2, 4, 0, 80)
      K.sound(f, 'minecraft:entity.lightning_bolt.thunder', b, 3, 1.3)
      K.run(f, 'photon fx photon:conqred entity ' + S.uuidOf(f.boss) + ' 0 1 0 0 0 0 0 false true')
      K.run(f, 'playsound trueprimepiecetwo:conqburstsfx hostile @a ' + K.f1(b.x) + ' ' + K.f1(b.y) + ' ' + K.f1(b.z) + ' 3 1')
    }
    return m.t >= 30
  }

  // ------------------------------------------------------------------ the tick
  let sleepT = 0
  ServerEvents.tick(event => {
    if (++sleepT % 40 === 7) { try { sleepTick(event.server, S.routeBuild && S.routeBuild.overworld ? S.routeBuild.overworld(event.server) : null) } catch (e) { S.log('captain sleepers ' + e) } }
    let f = fight
    if (f == null) return
    try {
      f.t++
      if (f.boss == null || !f.boss.isAlive()) return
      if (f.t % 10 === 0) K.barTick(f)
      if (f.t % 100 === 1) K.haki(f.boss, 140)
      try { f.boss.clearFire() } catch (e) { }
      K.boltTick(f)
      let ps = players(f)
      if (ps.length === 0) {
        if (++f.lonely >= num(C.leaveAfterTicks, 1800)) { K.say(f, '[' + NAME + '] "Pfah. Nobody left to drink with." He staggers back to his cabin.', 'gray'); end(f, false); return }
      } else f.lonely = 0
      if (f.lock > 0) {
        f.lock--
        if (f.lock === 4) leap(f)
        if (f.lock === 0) K.pose(f, 'STANDING')
        return
      }
      let b = P(f.boss), wet = false
      if (f.t % 20 === 0) { try { wet = !!f.boss.isInWater() } catch (e) { } }      // (a zombie's body would drown into something else)
      if (wet || hd(b, f.c) > num(C.arenaRadius, 32) + 8 || b.y < f.c.y - 20) { try { f.boss.teleportTo(f.deck.x, f.deck.y, f.deck.z) } catch (e) { } }
      f.mult = (f.phase === 2 ? num(C.lastCallDamage, 1.2) : 1) * (1 + f.drunk * num(C.drunkDamage, 0.1))
      K.moveTick(f, MOVES, f.phase === 2 ? 16 : 24)
      if (f.move == null && ps.length && f.t % 20 === 0) {
        let q = K.nearest(ps, b)
        try { f.boss.setTarget(q) } catch (e) { }
        try { f.boss.getNavigation().moveTo(q, 1.0) } catch (e) { }
      }
    } catch (e) { console.error('[STODD] The Drunken Captain tick: ' + e) }
  })

  // ------------------------------------------------------------------ waking him, and booze in the fight
  function offer(player, keg, how) {
    let id = heldId(player)
    if (!isBooze(id)) { K.status(player, refusal(id), 'gray'); return }
    if (start(player, keg)) useOne(player)
  }
  BlockEvents.rightClicked(KEG, event => {
    let player = event.player, block = event.block
    if (player == null || block == null) return
    try { if (String(event.hand) !== 'MAIN_HAND') return } catch (e) { }
    let keg = { x: Number(block.x), y: Number(block.y), z: Number(block.z) }
    if (recFor(player.server, keg) == null) handKegs[K.cooldownKey(keg)] = keg
    try { offer(player, keg, 'keg') } catch (e) { console.error('[STODD] ' + NAME + ' keg: ' + e); K.status(player, NAME + ': something went wrong (see the log).', 'red') }
    event.cancel()     // last: KubeJS 6's cancel() leaves the handler
  })
  ItemEvents.entityInteracted(event => {
    let player = event.player, e = event.target
    if (player == null || e == null) return
    try { if (String(event.hand) !== 'MAIN_HAND') return } catch (x) { }
    if (isSleeper(e)) {
      let keg = null
      Object.keys(sleepers).forEach(k => { if (K.same(sleepers[k], e)) { let a = k.split('|'); keg = { x: Number(a[1]), y: Number(a[2]), z: Number(a[3]) } } })
      if (keg != null) offer(player, keg, 'sleeper')
      event.cancel()
      return
    }
    let f = fight
    if (f == null || !K.same(e, f.boss) || !isBooze(heldId(player))) return
    if (f.drunk >= num(C.maxDrunk, 3)) { K.status(player, '"No more... I can\'t feel my legs. Brilliant."', 'gold'); event.cancel(); return }
    useOne(player)
    f.move = { k: 'gulp', t: 0 }
    MOVES.gulp.start(f, f.move)
    K.say(f, '[' + NAME + '] "Oho! Don\'t mind if I do!" He snatches the bottle out of ' + player.username + '\'s hand.', 'gold')
    event.cancel()
  })

  // ------------------------------------------------------------------ Haki: Observation dodges, and the damage hooks
  let prevAttacked = S.bossAttackedHook
  S.bossAttackedHook = function (event) {
    let v = event.getEntity(), f = fight
    if (!isCaptain(v) || f == null || !K.same(v, f.boss)) return prevAttacked ? prevAttacked(event) : false
    if (f.lock > 0 || (f.move && (f.move.k === 'gulp' || f.move.k === 'swig'))) return false
    let pl = S.responsiblePlayer(event.getSource())
    if (pl == null) return false
    let chance = (f.phase === 2 ? num(C.observationLastCall, 0.18) : num(C.observation, 0.1)) + f.drunk * num(C.drunkDodge, 0.04)
    if (f.t < (f.kenUntil || 0) || Math.random() >= chance) return false
    f.kenUntil = f.t + 30
    event.setCanceled(true)
    let b = P(f.boss), q = P(pl), dx = b.x - q.x, dz = b.z - q.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz)), side = Math.random() < 0.5 ? 1 : -1
    try { f.boss.teleportTo(b.x - dz / d * 2.2 * side, b.y, b.z + dx / d * 2.2 * side) } catch (e) { }
    K.part(f, 'minecraft:cloud', b, 0.3, 0.8, 0.3, 0.01, 6)
    K.sound(f, 'minecraft:entity.illusioner.mirror_move', b, 1.5, 1.3)
    K.status(pl, 'Observation Haki: he sways out of the way like a drunk falling over' + (f.drunk > 0 ? ' (*hic*)' : ''), 'aqua')
    if (Math.random() < num(C.riposte, 0.5) && d < 5) {
      f.server.scheduleInTicks(3, () => { try { if (fight === f && K.alive(pl)) { K.face(f.boss, P(pl)); K.swing(f); K.hit(f, pl, 8); K.status(pl, 'Kerenzikov: his chrome reflexes answer with a riposte', 'red') } } catch (e) { } })
    }
    return true
  }
  let prevHurt = S.bossHurtHook
  S.bossHurtHook = function (event) {
    if (prevHurt) { try { prevHurt(event) } catch (e) { } }
    let v = event.getEntity(), f = fight
    if (!isCaptain(v) || f == null || !K.same(v, f.boss)) return
    if (f.lock > 0) { event.setAmount(0); return }
    let a = Number(event.getAmount())
    if (f.move && f.move.k === 'gulp') a *= 1.25            // he is busy drinking
    if (f.move && f.move.k === 'swig') {
      f.move.taken = (f.move.taken || 0) + a
      if (!f.move.broken && f.move.taken >= f.max * num(C.swigBreak, 0.05)) {
        f.move.broken = true
        K.say(f, '[' + NAME + '] "MY RUM!" The flask goes flying out of his hand.', 'red')
        K.sound(f, 'minecraft:block.glass.break', P(v), 2, 0.7)
      }
    }
    event.setAmount(a)
  }
  let prevDamage = S.bossDamageHook
  S.bossDamageHook = function (event) {
    if (prevDamage) { try { prevDamage(event) } catch (e) { } }
    let v = event.getEntity(), f = fight
    if (!isCaptain(v) || f == null || !K.same(v, f.boss) || f.phase !== 1) return
    let left = Number(v.getHealth()) - Number(event.getAmount()), at = f.max * num(C.lastCallAt, 0.5)
    if (left <= at) {
      event.setAmount(Math.max(0, Number(v.getHealth()) - at))
      f.server.scheduleInTicks(1, () => { try { if (fight === f && f.phase === 1) lastCall(f) } catch (e) { console.error('[STODD] The Drunken Captain last call: ' + e) } })
    }
  }
  function lastCall(f) {
    f.phase = 2
    setName(f)
    K.barShow(f, bossName(f), 'red', 'red')
    K.title(f, 'LAST CALL', 'The patch tears away. Something red burns in the empty socket.', 'red')
    K.say(f, '[' + NAME + '] "Lost this eye to a better man than you. Got a better one now. Let\'s see you up close."', 'red')
    K.sound(f, 'minecraft:block.beacon.activate', P(f.boss), 2, 0.5)
    f.move = { k: 'conqueror', t: 0 }
    conquerorStart(f)
    f.cd.conqueror = f.t + MOVES.conqueror.cd
    console.info('[STODD] The Drunken Captain: last call')
  }
  EntityEvents.death(event => {
    let v = event.entity, f = fight
    if (!isCaptain(v) || f == null || !K.same(v, f.boss)) return
    f.server.scheduleInTicks(2, () => { try { victory(f) } catch (e) { console.error('[STODD] The Drunken Captain victory: ' + e) } })
  })
  function victory(f) {
    if (fight !== f) return
    let at = P(f.boss)
    K.title(f, NAME.toUpperCase() + ' FALLS', 'Road Poneglyph II is free', 'gold')
    K.say(f, '[' + NAME + '] "Hah... haha... now THAT was a fight. Pour one out for me, would you..."', 'gold')
    let got = K.dropLoot(f.level, (C.loot || []), num(C.xpOrbs, 1000), at)
    K.setCooldown(f.level, BOSS, f.keg, num(C.cooldownTicks, 6000))
    let freed = false
    try { if (S.roadGuardianBeaten) freed = S.roadGuardianBeaten(f.server, BOSS, f) } catch (e) { console.error('[STODD] The Drunken Captain: freeing the road: ' + e) }
    K.part(f, 'minecraft:totem_of_undying', at, 1.5, 2, 1.5, 0.3, 120)
    K.sound(f, 'minecraft:ui.toast.challenge_complete', at, 3, 0.8)
    console.info('[STODD] The Drunken Captain: beaten (' + (freed ? 'Road Poneglyph II freed' : 'no locked road here') + '); loot: ' + got.join(', '))
    end(f, true)
  }
  function end(f, won) {
    K.barDrop(f)
    f.bolts = []
    if (!won && f.boss != null) { try { f.boss.discard() } catch (e) { } }
    fight = null
  }
  // a captain left in the world with no fight (a restart mid-fight), or a sleeper from before the restart: gone
  EntityEvents.spawned(event => {
    let e = event.entity
    if (K.isSpawning()) return     // the body makeBody is adding right now
    if (isSleeper(e)) {
      if (Object.keys(sleepers).some(k => K.same(sleepers[k], e))) return
      event.server.scheduleInTicks(2, () => { try { if (!Object.keys(sleepers).some(k => K.same(sleepers[k], e))) e.discard() } catch (x) { } })
      return
    }
    if (!isCaptain(e)) return
    if (fight != null && K.same(e, fight.boss)) return
    event.server.scheduleInTicks(2, () => { try { if (fight == null || !K.same(e, fight.boss)) e.discard() } catch (x) { } })
  })

  // ------------------------------------------------------------------ rum, and the cutlass he drops
  ServerEvents.recipes(event => {
    try { event.shapeless('stodd:rum', ['minecraft:glass_bottle', 'minecraft:sugar_cane', 'minecraft:sugar_cane', 'minecraft:sugar_cane', 'minecraft:sugar']).id('stodd:rum') } catch (e) { console.warn('[STODD] rum recipe: ' + e) }
  })
  EntityEvents.hurt(event => {
    try {
      let p = event.source.player
      if (p == null || String(p.getMainHandItem().getId()) !== 'stodd:captains_cutlass') return
      K.effect(event.entity, 'minecraft:slowness', 25, 1)
    } catch (e) { }
  })

  // ------------------------------------------------------------------ /stodd captain
  ServerEvents.commandRegistry(event => {
    let Cm = event.commands
    event.register(Cm.literal('stodd').then(Cm.literal('captain')
      .executes(ctx => {
        let src = ctx.source, f = fight
        let msg = f == null ? NAME + ' is asleep (' + kegs(src.server).length + ' keg' + (kegs(src.server).length === 1 ? '' : 's') + ' known).'
          : bossName(f) + ': ' + (f.boss ? Math.round(Number(f.boss.getHealth())) : f.max) + ' / ' + f.max + ', drunk ' + f.drunk + (f.move ? ' (' + f.move.k + ')' : '')
        src.sendSystemMessage(Text.gold('[' + NAME + '] ').append(Text.white(msg)))
        return 1
      })
      .then(Cm.literal('summon').requires(s => s.hasPermission(2)).executes(ctx => {
        let p = ctx.source.player
        if (p == null) return 0
        let keg = { x: Math.floor(Number(p.getX())) + 2, y: Math.floor(Number(p.getY())), z: Math.floor(Number(p.getZ())) }
        handKegs[K.cooldownKey(keg)] = keg
        K.setCooldown(p.level, BOSS, keg, 0)
        start(p, keg)
        return 1
      }))
      .then(Cm.literal('reset').requires(s => s.hasPermission(2)).executes(ctx => {
        if (fight != null) end(fight, false)
        kegs(ctx.source.server).forEach(k => { try { K.setCooldown(ctx.source.player ? ctx.source.player.level : null, BOSS, k, 0) } catch (e) { } })
        ctx.source.sendSystemMessage(Text.gold('[' + NAME + '] ').append(Text.white('back to sleep; every keg can wake him again.')))
        return 1
      }))))
  })
  S.captainTest = { get: () => fight, MOVES: MOVES, start: start, offer: offer, isBooze: isBooze, victory: victory, end: end, sleepTick: sleepTick, sleepers: () => sleepers, lastCall: lastCall }
})()
