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
//   4.0: THE OPE OPE NO MI. He ate the Op-Op Fruit decades ago and has been drunk ever since, so he uses it the way he
//   fights: sloppily. Every trick needs a ROOM first (a blue dome he draws round himself - sometimes lopsided, sometimes
//   a tiny one that pops); inside it: SHAMBLES (swaps places - with you, between two of you, or you with a barrel up in
//   the air, and now and then himself with nothing, so he ends up somewhere silly), TAKT (lifts you, or the wreck's junk,
//   and drops it - or himself), MES (a heart-cube out of you: weak and slow until you hit him - or, drunk enough, his own
//   flask), INJECTION SHOT (a lunge straight through the room), and at Last Call COUNTER SHOCK (a jolt that can go back
//   through himself) and GAMMA KNIFE (a cut inside you that no armour stops, wherever his wandering aim puts it). A
//   hiccup can break any of them off. With True Prime Piece, its own Ope Ope look: the ROOM dome, Shambles, Takt's ground
//   crack, the Mes cube, Counter Shock, Gamma Knife and Radio Knife Photon effects, its sounds and its screen effects
//   (55_boss_powers.js; tppOpe: false for STODD's drawing only). The damage is always his own. And the closer he is to the bottom of the bottle in Last Call, the harder and
//   faster he swings (desperate* in his tuning: a gentler version of Vihitor's). opeOpe: false keeps him to sword and Haki.
//   3.14.4: his entrance (introTick, like Vihitor's and Ryomen-Gyo's): the rum pours into him in his sleep, a hiccup that
//   shakes the cabin, he wakes and stretches, his Conqueror's Haki and his title card with the bounty, and he bursts out of
//   the cabin onto the deck. "intro": false in his tuning skips it; "music" sets what plays.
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
    intro: true, music: 'minecraft:music.dragon',
    desperation: true, desperateTo: 0.05, desperateDamage: 1.2, desperateCooldown: 0.75,
    opeOpe: true, tppOpe: true, roomRadius: 15, roomRadiusTwo: 20, roomTicks: 420, mesTicks: 120, misfire: 0.15, misfirePerDrunk: 0.07, hiccupBreak: 0.08,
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
  let BOUNTY = K.bounty(BOSS_ID)
  let BAR_SUB = BOUNTY > 0 ? '฿' + K.berries(BOUNTY) : ''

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
  let sleepBackoff = {}  // keg key -> game time before which no sleeper is tried there again (one that would not come)
  function isSleeper(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(SLEEP_TAG) } catch (x) { return false } }
  function isCaptain(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(TAG) } catch (x) { return false } }
  // 3.14.4: bodies nobody keeps track of - the sleeping captains 3.11 to 3.14.3 made again every two seconds, and the
  // captains the keg woke into no fight - are thrown out when a player comes near (a restart throws them out as well)
  function sweepStrays(level, keg) {
    let keep = Object.keys(sleepers).map(k => sleepers[k]).filter(x => x != null), key = K.cooldownKey(keg)
    if (fight != null && fight.boss != null) keep.push(fight.boss)
    let n = K.sweep(level, keg, 40, e => isSleeper(e) || isCaptain(e), keep)
    if (n > 0) console.info('[STODD] The Drunken Captain: ' + n + ' stray bod' + (n === 1 ? 'y' : 'ies') + ' cleared at ' + key)
    return n
  }
  let sweptAt = {}
  function sleepTick(server, level) {
    if (level == null) return
    let now = 0
    try { now = Number(level.getGameTime()) } catch (e) { }
    kegs(server).forEach(keg => {
      let key = K.cooldownKey(keg), s = sleepers[key]
      let near = false, close = false
      try { level.getPlayers().forEach(p => { let d = d3(P(p), keg); if (d < 48) near = true; if (d < 28) close = true }) } catch (e) { }
      if (near && (sweptAt[key] == null || now - sweptAt[key] >= 200)) {
        sweptAt[key] = now
        try { if (level.hasChunk(Math.floor(keg.x) >> 4, Math.floor(keg.z) >> 4)) sweepStrays(level, keg) } catch (e) { S.log('captain sweep ' + e) }
      }
      if (C.sleeper === false) return
      let busy = fight != null && fight.kegKey === key
      if (s != null && (!near || busy || !s.isAlive())) { try { s.discard() } catch (e) { } delete sleepers[key]; s = null }
      if (s != null || busy || !close) return
      if ((sleepBackoff[key] || 0) > now) return
      if (K.cooldownLeft(level, BOSS, keg) > 0) return
      try { if (!level.hasChunk(Math.floor(keg.x) >> 4, Math.floor(keg.z) >> 4)) return } catch (e) { }
      if (S.routeBuild && S.routeBuild.blockIdAt && S.routeBuild.blockIdAt(level, keg.x, keg.y, keg.z) !== KEG) return
      let f0 = { server: server, level: level, c: keg }
      let at = seat(keg)
      let e = null
      try {
        e = K.makeBody(f0, [ENTITY, C.fallbackEntity], at, { name: Text.gray(NAME + ' (asleep)'), noAi: true, invulnerable: true, silent: true, yaw: -90,
          data: { stodd_captain_sleeper: true }, knockback: 1 })
      } catch (x) { console.error('[STODD] The Drunken Captain sleeper: ' + x) }
      if (e == null) {
        // never try again every two seconds: half a minute, and say why once
        sleepBackoff[key] = now + 600
        console.warn('[STODD] The Drunken Captain could not lie down at ' + key + ': ' + (K.why || 'unknown') + ' (trying again in 30 s)')
        return
      }
      sleepers[key] = e
      try { e.setPose(K.Pose.SITTING) } catch (x) { }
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
  // what makes his body (start, and again if something takes it away mid-fight)
  function bodyStats(f, health) {
    return { max: f.max, health: health == null ? f.max : health, attack: num(C.attack, 18), armor: num(C.armor, 12), toughness: num(C.toughness, 6),
      speed: num(C.speed, 0.3), name: f.phase === 2 ? Text.red(bossName(f)).bold() : Text.gold(bossName(f)).bold(), yaw: -90, scale: 1.3,
      data: { stodd_drunken_captain: true, stodd_boss_id: BOSS_ID, stodd_boss_name: NAME, stodd_bname: NAME, stodd_blvl: 1, stodd_fixedlvl: true } }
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
      max: Math.round(num(C.health, 1600) * (1 + num(C.healthPerExtraPlayer, 0.35) * (n - 1))), lonely: 0, lock: 0, drunk: 0, mult: 1, bolts: [],
      swig: false, starter: player.username, intro: 0, reforms: 0 }
    fight = f
    let s = sleepers[f.kegKey]
    let at = s != null && s.isAlive() ? P(s) : seat(keg)
    if (s != null) { try { s.discard() } catch (e) { } delete sleepers[f.kegKey] }
    let e = null
    try { e = K.makeBody(f, [ENTITY, C.fallbackEntity], at, bodyStats(f)) } catch (x) { K.why = String(x); console.error('[STODD] ' + NAME + ' body: ' + x) }
    if (e == null) { fight = null; K.status(player, NAME + ' could not wake: ' + (K.why || 'see the log') + '.', 'red'); return false }
    f.boss = e
    f.seat = at
    f.lastPos = P(e); f.lastHp = f.max
    console.info('[STODD] The Drunken Captain: woken by ' + player.username + ' at ' + Math.floor(keg.x) + ' ' + Math.floor(keg.y) + ' ' + Math.floor(keg.z) + ' (' + n + ' fighter' + (n > 1 ? 's' : '') + ', ' + f.max + ' health)')
    if (C.intro === false) { fightOn(f); return true }
    // the entrance (introTick): he goes on sleeping a moment, untouchable and still, while the bar fills
    try { e.setInvulnerable(true) } catch (x) { }
    try { e.setNoAi(true) } catch (x) { }
    K.pose(f, 'SITTING')
    K.barShow(f, bossName(f), 'gold', 'yellow', BAR_SUB)
    K.barTick(f, 0)
    let kt = kegTop(f)
    K.title(f, 'The keg sloshes...', 'and the snoring in the cabin stops', 'gold', 'gray', '5 50 15')
    K.say(f, '[Captain\'s Keg] ' + player.username + ' pours a drink. Somewhere in the cabin, the snoring stops.', 'gray')
    K.sound(f, 'minecraft:item.bucket.empty', kt, 1.6, 0.7)
    K.sound(f, 'minecraft:block.barrel.open', kt, 1.6, 0.6)
    K.part(f, 'minecraft:dust 0.55 0.27 0.07 1.4', kt, 0.25, 0.2, 0.25, 0, 20)
    return true
  }

  // ------------------------------------------------------------------ his entrance (3.14.4), as Vihitor and Ryomen-Gyo have
  // theirs. INTRO ticks, untouchable and with his AI off, the bar filling: the rum pours from the keg into him (0-28), a
  // hiccup that shakes the cabin and he wakes and stretches (28-68), his Conqueror's Haki roars out with his title card and
  // the music (68-92), and he bursts out of the cabin door and jumps down onto the deck (92-104). Then the fight.
  let INTRO = 110
  function kegTop(f) { return { x: Math.floor(f.keg.x) + 0.5, y: Math.floor(f.keg.y) + 0.9, z: Math.floor(f.keg.z) + 0.5 } }
  function lerp(a, b, k) { return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k } }
  // his way out: along the cabin floor and out of the door (the wreck's door is 5 blocks east of the keg), then a jump down
  // onto the deck; without a wreck (a keg set down by hand) a single hop
  function leapPath(f) {
    let a = f.seat || P(f.boss), out = []
    if (f.rec) {
      let door = { x: Math.floor(f.keg.x) + 6.5, y: a.y, z: Math.floor(f.keg.z) + 0.5 }
      for (let i = 1; i <= 5; i++) out.push(lerp(a, door, i / 5))
      for (let i = 1; i <= 7; i++) { let p = lerp(door, f.deck, i / 7); p.y += Math.sin(i / 7 * 3.141592653589793) * 3.2; out.push(p) }
    } else {
      for (let i = 1; i <= 12; i++) { let p = lerp(a, f.deck, i / 12); p.y += Math.sin(i / 12 * 3.141592653589793) * 2.4; out.push(p) }
    }
    return out
  }
  function reveal(f) {
    K.pose(f, 'ROARING')
    K.barShow(f, bossName(f), 'gold', 'yellow', BAR_SUB)
    K.title(f, NAME.toUpperCase(), 'Guardian of Road Poneglyph II' + (BOUNTY > 0 ? '  ·  Bounty ฿' + K.berries(BOUNTY) : ''), 'gold', 'yellow', '8 70 20')
    K.music(f, C.music)
  }
  function introTick(f) {
    let it = ++f.intro, b = P(f.boss), head = { x: b.x, y: b.y + 1.7, z: b.z }, kt = kegTop(f)
    K.barTick(f, Math.min(1, it / 92))
    if (it < 28) {
      // a ribbon of rum from the keg to his mouth, and he gulps it down in his sleep
      if (it % 2 === 0) for (let k = 0; k < 3; k++) K.part(f, 'minecraft:dust 0.55 0.27 0.07 1.1', lerp(kt, head, ((it / 2 + k * 3) % 10) / 10), 0.04, 0.04, 0.04, 0, 2)
      if (it % 7 === 1) K.sound(f, 'minecraft:entity.generic.drink', b, 1.4, 0.6 + it * 0.015)
      if (it === 12) K.say(f, '[' + NAME + '] "...mmh? ...rum?"', 'gray')
    }
    if (it === 28) {
      K.pose(f, 'EMERGING')
      K.say(f, '[' + NAME + '] "*HIC*"', 'yellow')
      K.sound(f, 'minecraft:entity.player.burp', b, 2.5, 0.5)
      K.sound(f, 'minecraft:entity.generic.explode', b, 1.2, 1.8)
      K.part(f, 'minecraft:bubble_pop', head, 0.6, 0.6, 0.6, 0.1, 40)
      K.part(f, 'minecraft:cloud', head, 0.8, 0.4, 0.8, 0.05, 12)
      K.players(f).forEach(p => { if (d3(P(p), b) < 20) K.shake(p, 16) })
    }
    if (it > 28 && it < 68) {
      // the old wreck shakes as he stretches: creaks, and dust from the beams of the cabin
      if (it % 8 === 4) {
        let a = it * 2.4, sp = { x: b.x + Math.cos(a) * 3, y: b.y + 3.2, z: b.z + Math.sin(a) * 3 }
        K.sound(f, 'minecraft:block.wood.break', sp, 1.4, 0.5)
        K.part(f, 'minecraft:falling_dust minecraft:spruce_planks', sp, 1.5, 0.1, 1.5, 0, 10)
      }
      if (it === 44) K.say(f, '[' + NAME + '] "...Who\'s pouring? ...Ahh. That\'s the good stuff."', 'gold')
    }
    if (it === 68) {
      // Conqueror's Haki: a black-and-red burst that knocks everyone near back a step (no damage yet), and his title card
      reveal(f)
      K.say(f, '[' + NAME + '] "Now then. Who wants to dance?"', 'gold')
      K.sound(f, 'minecraft:entity.ravager.roar', b, 3, 0.6)
      K.sound(f, 'minecraft:entity.warden.sonic_charge', b, 2, 0.7)
      K.run(f, 'photon fx photon:conqstartup entity ' + S.uuidOf(f.boss) + ' 0 1 0 0 0 0 0 false true')
      K.part(f, 'minecraft:dust 0.1 0 0 2.5', head, 2, 1.5, 2, 0, 50)
      K.ring(f, 'minecraft:electric_spark', b, 3.5, 18, 0.6)
      K.within(f, b, 8, p => { K.away(b, p, 0.7, 0.35); K.effect(p, 'minecraft:slowness', 30, 1); K.shake(p, 20); K.status(p, 'Conqueror\'s Haki: the air goes heavy', 'dark_red') })
    }
    if (it > 68 && it < 92 && it % 3 === 0) {
      let a = it * 0.7
      K.part(f, 'minecraft:dust_color_transition 1 0.8 0.2 1.6 0.1 0.05 0.05', { x: b.x + Math.cos(a) * 1.3, y: b.y + 0.3 + (it - 68) * 0.08, z: b.z + Math.sin(a) * 1.3 }, 0.1, 0.1, 0.1, 0, 4)
      K.part(f, 'minecraft:dust_color_transition 1 0.8 0.2 1.6 0.1 0.05 0.05', { x: b.x - Math.cos(a) * 1.3, y: b.y + 0.3 + (it - 68) * 0.08, z: b.z - Math.sin(a) * 1.3 }, 0.1, 0.1, 0.1, 0, 4)
    }
    if (it === 92) {
      f.path = leapPath(f)
      K.pose(f, 'LONG_JUMPING')
      K.sound(f, 'minecraft:entity.goat.long_jump', b, 2, 0.6)
      K.face(f.boss, f.deck)
    }
    if (it > 92 && it <= 104 && f.path && f.path.length) {
      let p = f.path[Math.min(f.path.length - 1, it - 93)]
      K.place(f.boss, p.x, p.y, p.z, null, true)
      K.face(f.boss, f.deck)
      K.part(f, 'minecraft:cloud', { x: p.x, y: p.y + 1, z: p.z }, 0.25, 0.4, 0.25, 0, 3)
      K.part(f, 'minecraft:sweep_attack', { x: p.x, y: p.y + 1.2, z: p.z }, 0.2, 0.2, 0.2, 0, 1)
    }
    if (it === 104) land(f)
    if (it >= INTRO) fightOn(f)
  }
  // he lands on the deck: the planks jump, and anyone standing there takes the blow
  function land(f) {
    let at = f.deck
    K.place(f.boss, at.x, at.y, at.z, null, true)
    K.pose(f, 'CROUCHING')
    K.part(f, 'minecraft:explosion', at, 1, 0.2, 1, 0, 3)
    K.part(f, 'minecraft:block minecraft:spruce_planks', at, 2, 0.3, 2, 0.2, 40)
    K.ring(f, 'minecraft:cloud', at, 3, 16, 0.3)
    K.sound(f, 'minecraft:entity.generic.explode', at, 2, 1.3)
    K.sound(f, 'minecraft:block.wood.break', at, 2, 0.5)
    K.within(f, at, 4, p => { K.hit(f, p, 6); K.away(at, p, 0.9, 0.5) })
    K.players(f).forEach(p => { if (d3(P(p), at) < 14) K.shake(p, 12) })
  }
  // the fight begins: his AI back on (by command if need be, as Vihitor's), touchable, standing
  function fightOn(f) {
    f.intro = null
    f.path = null
    try { f.boss.setNoAi(false) } catch (e) { }
    let still = false
    try { still = !!f.boss.isNoAi() } catch (e) { }
    if (still) K.run(f, 'data merge entity ' + S.uuidOf(f.boss) + ' {NoAI:0b}')
    try { f.boss.setInvulnerable(false) } catch (e) { }
    K.pose(f, 'STANDING')
    if (C.intro === false) { reveal(f); K.pose(f, 'STANDING') }
    K.haki(f.boss, 140)      // Armament Haki from his first blow (the tick keeps it up)
    f.gap = f.t + 10
    K.barTick(f)
  }

  // ------------------------------------------------------------------ 4.0: the closer to the bottom of the bottle
  // In Last Call, from lastCallAt of his health down to desperateTo: blows x1 -> x desperateDamage, cooldowns and rests
  // x1 -> x desperateCooldown (a gentler version of Vihitor's)
  function fury(f) {
    if (C.desperation === false || f == null || f.phase !== 2 || f.boss == null) return { dmg: 1, cd: 1, k: 0 }
    let share = 1
    try { share = Number(f.boss.getHealth()) / Math.max(1, f.max) } catch (e) { return { dmg: 1, cd: 1, k: 0 } }
    let R = S.bossPowers ? S.bossPowers.ramp : (s0, a, b, lo, hi) => (s0 >= a ? lo : (s0 <= b ? hi : lo + (hi - lo) * (a - s0) / Math.max(0.0001, a - b)))
    let from = num(C.lastCallAt, 0.5), to = num(C.desperateTo, 0.05)
    return { k: R(share, from, to, 0, 1), dmg: R(share, from, to, 1, Math.max(1, num(C.desperateDamage, 1.2))), cd: R(share, from, to, 1, Math.min(1, Math.max(0.3, num(C.desperateCooldown, 0.75)))) }
  }

  // ------------------------------------------------------------------ 4.0: the Ope Ope no Mi, drunk
  let TPP = S.bossPowers ? S.bossPowers.tpp : null
  function opeOn() { return C.tppOpe !== false && TPP != null && TPP.on() }
  function opeSound(f, g, alt, at, vol, pitch) { K.sound(f, opeOn() ? TPP.sound(g, alt) : alt, at, vol, pitch) }
  function opePart(f, g, alt, at, dx, dy, dz, sp, n) { K.part(f, alt, at, dx, dy, dz, sp, n) }
  // True Prime Piece's own Ope Ope look: its Photon effect on someone, and its harmless status effects (55_boss_powers.js)
  function opeFx(f, e, g, oy) { if (opeOn() && e != null) TPP.fx(f.server, e, g, oy) }
  function opeMark(e, name, ticks) { if (opeOn() && e != null) TPP.effect(e, name, ticks, 0) }
  // 4.0.5: True Prime Piece's own Ope Ope moves (tppRealMoves): run as a player with the fruit runs them, aimed at the
  // chest of whoever he means (55_boss_powers.js, TPP.move). False when they cannot run: then his 4.0 look-alikes.
  function opeReal() { return opeOn() && C.tppRealMoves !== false }
  function realMove(f, name, at) {
    if (!opeReal() || f.boss == null) return false
    return TPP.move(f.boss, name, at == null ? null : { x: at.x, y: at.y + 1.2, z: at.z })
  }
  function roomUp(f) { return f.room != null && f.room.until > f.t }
  function inRoom(f, q) { return roomUp(f) && d3(q, f.room.c) <= f.room.r }
  function roomPlayers(f) { return roomUp(f) ? players(f).filter(p => inRoom(f, P(p))) : [] }
  // a drunk's chance to botch a trick: misfire + misfirePerDrunk x how drunk he is
  function botch(f) { return Math.random() < num(C.misfire, 0.15) + f.drunk * num(C.misfirePerDrunk, 0.07) }
  function roomTick(f) {
    if (f.room == null) return
    if (f.room.until <= f.t) {
      if (!f.room.gone) {
        f.room.gone = true
        opeSound(f, 'roomclose', 'minecraft:block.beacon.deactivate', f.room.c, 2, 1.2)
        if (f.room.real) TPP.closeRoom(f.boss)
        else K.ring(f, 'minecraft:end_rod', f.room.c, f.room.r, 24, 0.3)
      }
      return
    }
    // 4.0.5: the real ROOM follows nothing and draws itself; while it is up he stands in it (its ROOM effect)
    if (f.room.real) return
    if (f.t % 8 !== 0) return
    let c = f.room.c, r = f.room.r
    // the dome: light blue specks over a half sphere round him (True Prime Piece's ROOM particle on top when it has one)
    for (let i = 0; i < 26; i++) {
      let u = Math.random(), th = Math.random() * 2 * 3.141592653589793, sq = Math.sqrt(1 - u * u)
      K.part(f, 'minecraft:dust 0.45 0.8 1 1.6', { x: c.x + r * sq * Math.cos(th), y: c.y + r * u, z: c.z + r * sq * Math.sin(th) }, 0.05, 0.05, 0.05, 0, 1)
    }
  }
  function hic(f, why) {
    let b = P(f.boss)
    K.say(f, '[' + NAME + '] "*HIC*" ' + (why || ''), 'yellow')
    K.part(f, 'minecraft:bubble_pop', { x: b.x, y: b.y + 2, z: b.z }, 0.4, 0.4, 0.4, 0.05, 12)
    K.sound(f, 'minecraft:entity.player.burp', b, 2, 0.6 + Math.random() * 0.3)
  }
  // a hiccup mid-cast breaks a trick off (more likely the drunker he is); asked once per trick
  function hiccupBreak(f, m) {
    if (m.hicChecked) return false
    m.hicChecked = true
    if (Math.random() >= num(C.hiccupBreak, 0.08) + f.drunk * 0.04) return false
    hic(f, '- the trick slips through his fingers.')
    K.pose(f, 'STANDING')
    f.lock = 12
    return true
  }
  // a random spot in his ROOM, on the ground
  function roomSpot(f) {
    let c = f.room.c, r = Math.max(3, f.room.r - 2), a = Math.random() * 2 * 3.141592653589793, d = Math.sqrt(Math.random()) * r
    let x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d
    let y = K.ground(f.level, x, z, c.y)
    return { x: x, y: Math.abs(y - c.y) > 4 ? c.y : y, z: z }
  }
  function swapFx(f, a, b) {
    opeSound(f, 'shambles', 'minecraft:entity.enderman.teleport', a, 2, 1.4)
    opePart(f, 'shambles', 'minecraft:reverse_portal', { x: a.x, y: a.y + 1, z: a.z }, 0.4, 0.8, 0.4, 0.05, 20)
    opePart(f, 'shambles', 'minecraft:reverse_portal', { x: b.x, y: b.y + 1, z: b.z }, 0.4, 0.8, 0.4, 0.05, 20)
    K.part(f, 'minecraft:dust 0.45 0.8 1 1.2', { x: b.x, y: b.y + 1, z: b.z }, 0.5, 0.8, 0.5, 0, 12)
  }
  function giveHeartBack(f) {
    if (f.mesHeld == null) return
    let hp = f.mesHeld.p
    f.mesHeld = null
    try { ['minecraft:weakness', 'minecraft:slowness', 'minecraft:mining_fatigue'].forEach(id => K.unEffect(hp, id)) } catch (e) { }
    try { K.status(hp, 'He fumbles the cube: your heart is back where it belongs', 'green') } catch (e) { }
  }
  function opeMoves() {
    return {
      // ROOM: everything else of the fruit needs it. Drunk, it comes out lopsided - or as a tiny bubble that pops.
      room: { phases: [1, 2], cd: 200, weight: 5, when: f => !roomUp(f),
        start: (f, m) => {
          if (players(f).length === 0) return false
          K.pose(f, 'ROARING')
          m.flop = botch(f)
          K.say(f, '[' + NAME + '] ' + (m.flop ? '"Rooo... ROOM! ...wait. That\'s not right."' : '"ROOM."'), 'aqua')
          opeSound(f, 'room', 'minecraft:block.beacon.activate', P(f.boss), 2, m.flop ? 1.6 : 0.9)
        },
        tick: (f, m) => {
          let b = P(f.boss)
          if (m.t < 12 && m.t % 2 === 0) K.ring(f, 'minecraft:dust 0.45 0.8 1 1.4', b, 1 + m.t * 0.6, 16, 0.2)
          if (m.t === 12) {
            let r = f.phase === 2 ? num(C.roomRadiusTwo, 20) : num(C.roomRadius, 15)
            let c = { x: b.x + (Math.random() - 0.5) * f.drunk * 3, y: b.y, z: b.z + (Math.random() - 0.5) * f.drunk * 3 }
            if (m.flop) r = 5
            // 4.0.5: the real ROOM (its own dome, 25 blocks round, centred on him)
            let real = !m.flop && realMove(f, 'Opespecial', null)
            if (real) { c = P(f.boss); r = num(C.realRoomRadius, 25) }
            f.room = { c: c, r: r, until: f.t + (m.flop ? 60 : num(C.roomTicks, 420)), real: real }
            if (!real) {
              opePart(f, 'room', 'minecraft:end_rod', { x: c.x, y: c.y + 1, z: c.z }, r * 0.5, 1, r * 0.5, 0.01, 40)
              K.ring(f, 'minecraft:dust 0.45 0.8 1 2', c, r, 48, 0.2)
            }
            K.within(f, c, r, p => K.status(p, m.flop ? 'A wobbly little ROOM. It will not last.' : 'You are inside his ROOM: in here he moves anything he likes', 'aqua'))
            if (m.flop) hic(f, '')
            else if (!real) { opeFx(f, f.boss, 'roomopen', 0); opeFx(f, f.boss, 'room', 0) }      // True Prime Piece's own ROOM's look
          }
          return m.t >= 16
        } },
      // SHAMBLES: swaps places. With you (and a cut); between two of you; you with a barrel up in the air; or himself with nothing.
      shambles: { phases: [1, 2], cd: 110, weight: 4, when: f => roomPlayers(f).length > 0,
        start: (f, m) => { m.p = K.pick(roomPlayers(f)); if (m.p == null) return false; K.pose(f, 'CROUCHING'); K.say(f, '[' + NAME + '] "Shambles!"', 'aqua'); aimAt(f, P(m.p)) },
        tick: (f, m) => {
          if (m.t === 4 && hiccupBreak(f, m)) return true
          if (m.t === 8 && K.alive(m.p)) {
            let b = P(f.boss), q = P(m.p), roll = Math.random(), ps = roomPlayers(f).filter(p => !K.same(p, m.p))
            if (botch(f)) {
              // he swaps himself with a barrel that is not there: somewhere silly in his room, dizzy
              let to = roomSpot(f)
              swapFx(f, b, to)
              K.place(f.boss, to.x, to.y, to.z, null, true)
              opeMark(f.boss, 'shamblesed', 20)
              K.say(f, '[' + NAME + '] "...Where\'d the barrel go? Where\'d *I* go?"', 'gray')
              K.effect(f.boss, 'minecraft:slowness', 30, 2)
              f.lock = 20
            } else if (roll < 0.45) {
              // with you: he is where you were, you are where he was, and he is already cutting
              // (4.0.5: True Prime Piece's own Shambles when it runs - it swaps him with whoever he looks at)
              if (!realMove(f, 'Shamblesskill', q)) {
                swapFx(f, b, q)
                K.place(f.boss, q.x, q.y, q.z, null, true)
                K.place(m.p, b.x, b.y, b.z, null, true)
                opeMark(f.boss, 'shamblesed', 20); opeMark(m.p, 'shamblesed', 20)
              }
              m.cut = true
            } else if (roll < 0.7 && ps.length > 0) {
              let o = K.pick(ps), r = P(o)
              swapFx(f, q, r)
              K.place(m.p, r.x, r.y, r.z, null, true)
              K.place(o, q.x, q.y, q.z, null, true)
              opeMark(m.p, 'shamblesed', 20); opeMark(o, 'shamblesed', 20)
              K.status(m.p, 'Shambles: you and ' + o.username + ' trade places', 'aqua')
              K.status(o, 'Shambles: you and ' + m.p.username + ' trade places', 'aqua')
            } else {
              // you with a barrel high over the room: the barrel lands where you stood, you fall
              let to = roomSpot(f)
              to.y += 9
              swapFx(f, q, to)
              K.place(m.p, to.x, to.y, to.z, null, true)
              opeMark(m.p, 'shamblesed', 20)
              K.part(f, 'minecraft:block minecraft:barrel', q, 0.4, 0.4, 0.4, 0.2, 30)
              K.sound(f, 'minecraft:block.barrel.close', q, 2, 0.6)
              K.status(m.p, 'Shambles: you swapped places with a barrel up in the air', 'aqua')
            }
          }
          if (m.cut && m.t === 12 && K.alive(m.p)) { aimAt(f, P(m.p)); K.swing(f); if (!opeReal()) opeFx(f, f.boss, 'radio', 1.3); opeSound(f, 'radio', 'minecraft:entity.player.attack.sweep', P(f.boss), 2, 1); if (d3(P(m.p), P(f.boss)) < 5) K.hit(f, m.p, 9); K.sound(f, 'minecraft:entity.player.attack.sweep', P(f.boss), 2, 1.1) }
          return m.t >= 16
        } },
      // TAKT: up you go - or up goes the wreck's junk, and down it comes on you. Drunk, sometimes it is him that goes up.
      takt: { phases: [1, 2], cd: 150, weight: 3, when: f => roomPlayers(f).length > 0,
        start: (f, m) => { m.ps = roomPlayers(f).slice(0, f.phase === 2 ? 4 : 2); if (m.ps.length === 0) return false; K.pose(f, 'USING_TONGUE'); K.say(f, '[' + NAME + '] "Takt."', 'aqua'); m.junk = Math.random() < 0.5; m.self = botch(f) },
        tick: (f, m) => {
          if (m.t === 4 && hiccupBreak(f, m)) return true
          if (m.t === 8) {
            opeSound(f, 'takt', 'minecraft:entity.illusioner.cast_spell', P(f.boss), 2, 0.8)
            if (!m.self && K.alive(m.ps[0]) && realMove(f, 'Taktskill', P(m.ps[0]))) {
              // 4.0.5: True Prime Piece's own Takt (its rocks, the ground torn up); his blow lands where it falls
              m.real = true; m.junk = true
              m.drops = m.ps.filter(K.alive).map(p => P(p))
            } else if (m.self) {
              K.push(f.boss, 0, 1.1, 0)
              K.say(f, '[' + NAME + '] "Whoa - whoa - not ME -"', 'gray')
            } else if (m.junk) {
              m.drops = m.ps.filter(K.alive).map(p => P(p))
              m.drops.forEach(q => K.part(f, 'minecraft:block minecraft:spruce_planks', { x: q.x, y: q.y + 8, z: q.z }, 0.8, 0.3, 0.8, 0, 20))
            } else {
              m.ps.forEach(p => { if (K.alive(p)) { opeFx(f, p, 'takt', 0); K.push(p, 0, 1.25, 0); K.effect(p, 'minecraft:levitation', 14, 1); K.status(p, 'Takt: he lifts you into the air', 'aqua') } })
            }
          }
          if (m.junk && !m.self && m.t === 20 && m.drops) {
            m.drops.forEach(q => {
              let at = { x: q.x + (Math.random() - 0.5) * f.drunk, y: q.y, z: q.z + (Math.random() - 0.5) * f.drunk }
              if (!m.real) {
                K.part(f, 'minecraft:block minecraft:barrel', at, 1, 0.3, 1, 0.2, 30)
                K.part(f, 'minecraft:explosion', at, 0.3, 0.1, 0.3, 0, 1)
                K.within(f, at, 3, p => opeFx(f, p, 'takt', 0))
                K.sound(f, 'minecraft:block.wood.break', at, 2, 0.6)
              }
              K.within(f, at, 2.6, p => { K.hit(f, p, 10); K.effect(p, 'minecraft:slowness', 30, 1) })
            })
          }
          if (!m.junk && !m.self && m.t === 22) m.ps.forEach(p => { if (K.alive(p)) { K.unEffect(p, 'minecraft:levitation'); K.push(p, 0, -1.6, 0); K.hit(f, p, 6) } })
          if (m.self && m.t === 22) { K.within(f, P(f.boss), 3, p => K.hit(f, p, 5)); f.lock = 16; hic(f, '"...meant to do that."') }
          return m.t >= 26
        } },
      // MES: a heart in a little cube, out of your chest. While he holds it you are weak and slow - hit him and he drops it.
      // Drunk enough, he pulls out his own flask instead.
      mes: { phases: [1, 2], cd: 260, weight: 2, when: f => f.mesHeld == null && roomPlayers(f).some(p => d3(P(p), P(f.boss)) < 10),
        start: (f, m) => { m.p = K.nearest(roomPlayers(f), P(f.boss)); if (m.p == null) return false; K.pose(f, 'LONG_JUMPING'); aimAt(f, P(m.p)); K.say(f, '[' + NAME + '] "Mes!"', 'aqua') },
        tick: (f, m) => {
          if (m.t === 4 && hiccupBreak(f, m)) return true
          if (m.t === 8 && K.alive(m.p)) {
            if (f.drunk > 0 && botch(f)) {
              K.say(f, '[' + NAME + '] He pulls a cube out of the air... it is his own flask. He drinks it.', 'gray')
              try { f.boss.heal(f.max * 0.02) } catch (e) { }
              f.drunk = Math.min(num(C.maxDrunk, 3), f.drunk + 1)
              return true
            }
            let q = P(m.p), l = K.lookVec(f.boss)
            // 4.0.5: True Prime Piece's own Mes (its lunge, its heart in a cube, its screen) when it runs
            let real = realMove(f, 'MESSkill', q)
            if (!real) {
              K.place(f.boss, q.x - l.x * 1.5, q.y, q.z - l.z * 1.5, null, true)
              K.swing(f)
              opeSound(f, 'mes', 'minecraft:block.amethyst_block.break', q, 2, 0.7)
              K.part(f, 'minecraft:dust 0.45 0.8 1 1.6', { x: q.x, y: q.y + 1.2, z: q.z }, 0.25, 0.25, 0.25, 0, 20)
              K.part(f, 'minecraft:heart', { x: q.x, y: q.y + 1.4, z: q.z }, 0.2, 0.2, 0.2, 0, 3)
            }
            K.hit(f, m.p, 6, { armorless: true })
            if (!real) { opeFx(f, m.p, 'mes', 1); opeMark(m.p, 'messcreen', 20) }
            let t = num(C.mesTicks, 120)
            K.effect(m.p, 'minecraft:weakness', t, 1); K.effect(m.p, 'minecraft:slowness', t, 1); K.effect(m.p, 'minecraft:mining_fatigue', t, 1)
            K.status(m.p, 'Mes: he has your heart in a cube. Hit him to get it back.', 'red')
            f.mesHeld = { p: m.p, until: f.t + t }
          }
          return m.t >= 14
        } },
      // INJECTION SHOT: straight through the room, blade first
      injection: { phases: [1, 2], cd: 130, weight: 3, when: f => roomPlayers(f).some(p => d3(P(p), P(f.boss)) >= 5),
        start: (f, m) => {
          m.p = K.farthest(roomPlayers(f), P(f.boss)); if (m.p == null) return false
          K.pose(f, 'CROUCHING'); aimAt(f, P(m.p))
          K.say(f, '[' + NAME + '] "Injection... *hic* ...Shot!"', 'aqua')
          // 4.0.5: True Prime Piece's own Injection Shot needs a sword in his hand: its Kikoku (unseen on his model)
          if (opeReal()) TPP.equip(f.boss, 'trueprimepiecetwo:kikoku')
          if (!opeReal()) opeSound(f, 'injection', 'minecraft:item.trident.riptide_2', P(f.boss), 2, 1.2)
        },
        tick: (f, m) => {
          if (m.t === 6 && hiccupBreak(f, m)) return true
          if (m.t < 10 && K.alive(m.p)) aimAt(f, P(m.p))
          if (m.t === 10) {
            let b = P(f.boss), l = K.lookVec(f.boss), to = { x: b.x + l.x * 16, y: b.y, z: b.z + l.z * 16 }
            if (roomUp(f) && d3(to, f.room.c) > f.room.r) { let k = Math.max(2, f.room.r - 1) / Math.max(1, d3(to, f.room.c)); to = { x: f.room.c.x + (to.x - f.room.c.x) * k, y: b.y, z: f.room.c.z + (to.z - f.room.c.z) * k } }
            // 4.0.5: True Prime Piece's own Injection Shot (its charge and lunge) when it runs; his blow along the way stays
            let real = K.alive(m.p) && realMove(f, 'Injectionshotskill', P(m.p))
            if (!real) K.line(b, to, 0.8, a => K.part(f, 'minecraft:dust 0.45 0.8 1 1.2', { x: a.x, y: a.y + 1.2, z: a.z }, 0.05, 0.05, 0.05, 0, 1))
            players(f).forEach(p => { if (K.segDist(b, to, P(p)).d < 1.6) { K.hit(f, p, 12); K.away(b, p, 0.6, 0.3) } })
            if (!real) {
              K.place(f.boss, to.x, to.y, to.z, null, true)
              opeFx(f, f.boss, 'injection', 1)
              K.sound(f, 'minecraft:entity.player.attack.strong', to, 2, 1.2)
            }
          }
          return m.t >= 16
        } },
      // COUNTER SHOCK (Last Call): a jolt through you - or, with a hiccup at the wrong moment, back through himself
      counter: { phases: [2], cd: 220, weight: 3, when: f => roomPlayers(f).some(p => d3(P(p), P(f.boss)) < 7),
        start: (f, m) => { m.p = K.nearest(roomPlayers(f), P(f.boss)); if (m.p == null) return false; K.pose(f, 'SNIFFING'); aimAt(f, P(m.p)); K.say(f, '[' + NAME + '] "Counter Shock!"', 'aqua'); m.self = botch(f) },
        tick: (f, m) => {
          if (m.t < 10 && m.t % 2 === 0) K.part(f, 'minecraft:electric_spark', P(f.boss), 0.4, 0.8, 0.4, 0.2, 8)
          if (m.t === 10) {
            let b = P(f.boss)
            opeSound(f, 'counter', 'minecraft:entity.lightning_bolt.impact', b, 2, 1.4)
            if (m.self) {
              K.part(f, 'minecraft:electric_spark', b, 0.6, 1.2, 0.6, 0.4, 40)
              opeFx(f, f.boss, 'counter', 1)
              try { f.boss.setHealth(Math.max(1, Number(f.boss.getHealth()) - f.max * 0.02)) } catch (e) { }
              K.say(f, '[' + NAME + '] "*HIC*-ZZZT! ...ow."', 'yellow')
              f.lock = 30
            } else if (K.alive(m.p) && d3(P(m.p), b) < 8) {
              let q = P(m.p), l = K.lookVec(f.boss)
              K.place(f.boss, q.x - l.x * 1.2, q.y, q.z - l.z * 1.2, null, true)
              // 4.0.5: True Prime Piece's own Counter Shock (its lightning, its impact screen) when it runs
              let real = realMove(f, 'Countershockskill', q)
              if (!real) K.part(f, 'minecraft:electric_spark', q, 0.5, 1, 0.5, 0.4, 40)
              K.hit(f, m.p, 16, { armorless: true })
              if (!real) { opeFx(f, m.p, 'counter', 1); opeMark(m.p, 'countershockimpacteffect', 20) }
              K.effect(m.p, 'minecraft:slowness', 40, 4); K.effect(m.p, 'minecraft:mining_fatigue', 40, 2)
              K.shake(m.p, 20)
              K.status(m.p, 'Counter Shock: your heart skips', 'red')
            }
          }
          return m.t >= 16
        } },
      // GAMMA KNIFE (Last Call): a blade of light that cuts inside you - armour does nothing. His aim wanders: it marks a
      // spot near you, and whoever stands there when it fires takes it
      gamma: { phases: [2], cd: 300, weight: 2, when: f => roomPlayers(f).length > 0,
        start: (f, m) => {
          let p = K.pick(roomPlayers(f)); if (p == null) return false
          let q = P(p), w = 1 + f.drunk * 1.2
          m.at = { x: q.x + (Math.random() - 0.5) * w, y: q.y, z: q.z + (Math.random() - 0.5) * w }
          K.pose(f, 'CROUCHING'); aimAt(f, m.at)
          K.say(f, '[' + NAME + '] "Gamma... Knife."', 'light_purple')
          opeSound(f, 'gamma', 'minecraft:block.beacon.power_select', P(f.boss), 2, 1.6)
        },
        tick: (f, m) => {
          if (m.t === 6 && hiccupBreak(f, m)) return true
          if (m.t < 22 && m.t % 2 === 0) K.ring(f, 'minecraft:dust 0.8 0.5 1 1.2', m.at, 1.8, 14, 0.1)
          if (m.t === 22) {
            let b = P(f.boss)
            // 4.0.5: True Prime Piece's own Gamma Knife (its blade, its slow-motion cut, its screens) when it runs
            let real = realMove(f, 'GammaSkill', m.at)
            if (!real) K.line({ x: b.x, y: b.y + 1.4, z: b.z }, { x: m.at.x, y: m.at.y + 1, z: m.at.z }, 0.6, a => K.part(f, 'minecraft:end_rod', a, 0, 0, 0, 0, 1))
            K.within(f, m.at, 2, p => { K.hit(f, p, 18, { armorless: true }); if (!real) { opeFx(f, p, 'gamma', 1); opeMark(p, 'gammashocked', 60); opeMark(p, 'gammaknifescreen', 20) } K.effect(p, 'minecraft:wither', 60, 1); K.status(p, 'Gamma Knife: it cuts you from the inside', 'light_purple') })
            K.sound(f, 'minecraft:entity.warden.sonic_boom', m.at, 1.4, 1.8)
          }
          return m.t >= 28
        } }
    }
  }

  // ------------------------------------------------------------------ his moves
  function wobble(f) { return (Math.random() - 0.5) * f.drunk * 16 }       // a drunk's aim, in degrees
  function aimAt(f, q) {
    let b = P(f.boss), a = Math.atan2(-(q.x - b.x), q.z - b.z) * 180 / 3.141592653589793 + wobble(f)
    K.faceYaw(f.boss, a)
  }
  function crescent(f, yawOff, dmg) {
    let b = P(f.boss), y = (Number(f.boss.getYRot()) + yawOff) * 3.141592653589793 / 180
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
        let b = P(f.boss), y = Number(f.boss.getYRot()) * 3.141592653589793 / 180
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
          for (let a = 0; a < 360; a += 45) K.part(f, 'minecraft:sweep_attack', { x: b.x + Math.cos(a * 3.141592653589793 / 180) * 3, y: b.y + 1.2, z: b.z + Math.sin(a * 3.141592653589793 / 180) * 3 }, 0, 0, 0, 0, 1)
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
  // 4.0: the Ope Ope no Mi moves (opeOpe: false in his tuning keeps him to his sword and Haki)
  if (C.opeOpe !== false) { let om = opeMoves(); Object.keys(om).forEach(k => { MOVES[k] = om[k] }) }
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
        K.near(f.level, b, 24).forEach(e => {
          try {
            if (e.isPlayer() || K.same(e, f.boss) || !e.isLiving() || e.getPersistentData().contains('stodd_boss_id')) return
            if (Number(e.getMaxHealth()) > 40) return
            K.effect(e, 'minecraft:slowness', 200, 6); K.effect(e, 'minecraft:weakness', 200, 4)
            K.effect(e, 'trueprimepiecetwo:sleepeffect', 200, 0)
          } catch (x) { }
        })
      } catch (e) { }
      for (let a = 0; a < 360; a += 20) K.part(f, 'minecraft:electric_spark', { x: b.x + Math.cos(a * 3.141592653589793 / 180) * 5, y: b.y + 1, z: b.z + Math.sin(a * 3.141592653589793 / 180) * 5 }, 0.4, 1.2, 0.4, 0.3, 6)
      K.part(f, 'minecraft:dust 0 0 0 3', b, 4, 2, 4, 0, 80)
      K.sound(f, 'minecraft:entity.lightning_bolt.thunder', b, 3, 1.3)
      K.run(f, 'photon fx photon:conqred entity ' + S.uuidOf(f.boss) + ' 0 1 0 0 0 0 0 false true')
      K.run(f, 'playsound trueprimepiecetwo:conqburstsfx hostile @a ' + K.f1(b.x) + ' ' + K.f1(b.y) + ' ' + K.f1(b.z) + ' 3 1')
    }
    return m.t >= 30
  }

  // ------------------------------------------------------------------ his body gone (3.14.4)
  // Not alive: dead (the death event ends the fight; should it never come, this does a moment later), or taken away by
  // something else (a despawn, another mod, his chunk unloading) while the fight is on. Then, as Vihitor does, he is made
  // again where he stood with the health he had - three times at most - and with nobody left the fight just ends.
  // 3.11 to 3.14.3 waited for ever instead: no bar, no moves, and the keg answered "already fighting" until a restart.
  function bodyGone(f) {
    let dead = false, removed = false
    try { dead = f.boss != null && Number(f.boss.getHealth()) <= 0 } catch (e) { }
    try { removed = f.boss == null || !!f.boss.isRemoved() } catch (e) { removed = true }
    if (dead) {
      if (f.deadSince == null) f.deadSince = f.t
      else if (f.t - f.deadSince >= 6) victory(f)
      return
    }
    if (!removed) return
    if (f.reforms >= 3 || players(f).length === 0 || f.lastPos == null) {
      console.warn('[STODD] The Drunken Captain: his body was taken out of the fight (' + (f.reforms >= 3 ? 'three times' : 'nobody left') + '); the fight ends')
      end(f, false)
      return
    }
    f.reforms++
    let e = null
    try { e = K.makeBody(f, [ENTITY, C.fallbackEntity], f.lastPos, bodyStats(f, Math.max(1, num(f.lastHp, f.max)))) } catch (x) { K.why = String(x) }
    if (e == null) { console.warn('[STODD] The Drunken Captain could not come back: ' + K.why); end(f, false); return }
    f.boss = e
    if (f.intro != null) { try { e.setInvulnerable(true) } catch (x) { } try { e.setNoAi(true) } catch (x) { } }
    console.warn('[STODD] The Drunken Captain was taken out of his fight - brought back (' + f.reforms + ')')
    K.say(f, '[' + NAME + ' was pulled out of the fight, and staggers back in]', 'gray')
  }

  // ------------------------------------------------------------------ the tick
  let sleepT = 0
  ServerEvents.tick(event => {
    if (++sleepT % 40 === 7) { try { sleepTick(event.server, S.routeBuild && S.routeBuild.overworld ? S.routeBuild.overworld(event.server) : null) } catch (e) { S.log('captain sleepers ' + e) } }
    let f = fight
    if (f == null) return
    try {
      f.t++
      if (f.boss == null || !f.boss.isAlive()) { bodyGone(f); return }
      f.deadSince = null
      try { f.lastPos = P(f.boss); f.lastHp = Number(f.boss.getHealth()) } catch (e) { }
      let ps = players(f)
      if (ps.length === 0) {
        if (++f.lonely >= num(C.leaveAfterTicks, 1800)) { K.say(f, '[' + NAME + '] "Pfah. Nobody left to drink with." He staggers back to his cabin.', 'gray'); end(f, false); return }
      } else f.lonely = 0
      if (f.intro != null) { introTick(f); return }
      if (f.t % 10 === 0) K.barTick(f)
      if (f.t % 100 === 1) K.haki(f.boss, 140)
      try { f.boss.clearFire() } catch (e) { }
      K.boltTick(f)
      if (f.lock > 0) { if (--f.lock === 0) K.pose(f, 'STANDING'); return }
      let b = P(f.boss), wet = false
      if (f.t % 20 === 0) { try { wet = !!f.boss.isInWater() } catch (e) { } }      // (a zombie's body would drown into something else)
      if (wet || hd(b, f.c) > num(C.arenaRadius, 32) + 8 || b.y < f.c.y - 20) K.place(f.boss, f.deck.x, f.deck.y, f.deck.z, null, true)
      let fu = fury(f)
      f.mult = (f.phase === 2 ? num(C.lastCallDamage, 1.2) : 1) * (1 + f.drunk * num(C.drunkDamage, 0.1)) * fu.dmg
      roomTick(f)
      if (f.mesHeld != null && (f.mesHeld.until <= f.t || !K.alive(f.mesHeld.p))) f.mesHeld = null
      let before = f.move
      K.moveTick(f, MOVES, Math.round((f.phase === 2 ? 16 : 24) * fu.cd))
      if (f.move != null && f.move !== before && MOVES[f.move.k]) f.cd[f.move.k] = f.t + Math.round(MOVES[f.move.k].cd * fu.cd)    // 4.0: faster near the end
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
    if (f.intro != null) { K.status(player, 'He is still waking up. Give him a moment.', 'gold'); event.cancel(); return }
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
    if (f.lock > 0 || f.intro != null || (f.move && (f.move.k === 'gulp' || f.move.k === 'swig'))) return false
    let pl = S.responsiblePlayer(event.getSource())
    if (pl == null) return false
    let chance = (f.phase === 2 ? num(C.observationLastCall, 0.18) : num(C.observation, 0.1)) + f.drunk * num(C.drunkDodge, 0.04)
    if (f.t < (f.kenUntil || 0) || Math.random() >= chance) return false
    f.kenUntil = f.t + 30
    event.setCanceled(true)
    let b = P(f.boss), q = P(pl), dx = b.x - q.x, dz = b.z - q.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz)), side = Math.random() < 0.5 ? 1 : -1
    K.place(f.boss, b.x - dz / d * 2.2 * side, b.y, b.z + dx / d * 2.2 * side, null, true)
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
    if (f.lock > 0 || f.intro != null) { event.setAmount(0); return }     // waking up: untouchable
    let a = Number(event.getAmount())
    giveHeartBack(f)                                         // 4.0: hit him and he drops the heart he took with Mes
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
    K.barShow(f, bossName(f), 'red', 'red', BAR_SUB)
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
    K.stopMusic(f)
    f.bolts = []
    if (f.room != null && f.room.real && f.boss != null) { try { TPP.closeRoom(f.boss) } catch (e) { } }      // 4.0.5
    f.room = null
    giveHeartBack(f)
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
        let lv = S.routeBuild && S.routeBuild.overworld ? S.routeBuild.overworld(ctx.source.server) : (ctx.source.player ? ctx.source.player.level : null)
        let swept = 0
        kegs(ctx.source.server).forEach(k => {
          try { K.setCooldown(lv, BOSS, k, 0) } catch (e) { }
          try { if (lv != null && lv.hasChunk(Math.floor(k.x) >> 4, Math.floor(k.z) >> 4)) swept += sweepStrays(lv, k) } catch (e) { }
          sleepBackoff[K.cooldownKey(k)] = 0
        })
        ctx.source.sendSystemMessage(Text.gold('[' + NAME + '] ').append(Text.white('back to sleep; every keg can wake him again' + (swept ? ' (' + swept + ' stray bod' + (swept === 1 ? 'y' : 'ies') + ' cleared)' : '') + '.')))
        return 1
      }))))
  })
  S.captainTest = { get: () => fight, MOVES: MOVES, start: start, offer: offer, isBooze: isBooze, victory: victory, end: end, sleepTick: sleepTick, sleepers: () => sleepers, lastCall: lastCall,
    INTRO: INTRO, sweepStrays: sweepStrays, cfg: C, fury: fury, roomUp: roomUp }
})()
