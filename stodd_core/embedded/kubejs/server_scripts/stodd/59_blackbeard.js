// priority: 558
// BLACK BEARD (STODD Core 4.0.7) - the emperor of Raftel
//   Raftel's finale (the route's fake final island, 64_route_bosses.js) is his: the bosses it brings are HIS CREW, and he
//   commands them. A huge pirate with two Devil Fruits, weaker than Ryujin on Laugh Tale but the hardest fight before it.
//   THE LOGIA (Pika Pika no Mi): only Armament Haki touches him (True Prime Piece's busohaki; Jujutsu Craft's Domain
//     Amplification; a seastone weapon) - every other blow passes through light. He is touchable by anyone while he
//     grieves a fallen man, while he has LOST CONTROL, and for a moment after his biggest moves in phase two.
//   HIS CREW: every commandEvery ticks he points one at a fighter: it is brought there in a flash of light (he never
//     brings back the dead: a fallen man stays fallen) and told which of its attacks to use - a Warden's Sonic Boom, a
//     dragon's breath, a knight's cleave, a caster's volley, a beast's stampede, a giant's slam, a burrower's eruption...
//     "Crew, to me!" brings them all round one fighter. Lines of light tie him to each one while he holds them.
//   MAN DOWN: when one of them falls the bell tolls, the arena reads MAN DOWN, and he goes to his knee for it (anyone can
//     strike him then); he gets up angrier (manDownRage each).
//   LIGHT (True Prime Piece's own Pika Pika moves where they run, with its animations): Light Kick, Mirror of Light (a
//     step through light behind you), Mirror Kick (bouncing between fighters), Light Barrage (lasers from the sky), Sacred
//     Jewels (a storm of light bullets), Light Clones, the Sword of Light.
//   QUAKE (its Gura Gura moves): Quake Punch (the air itself cracks), Tectonic Stomp, Devastate (an uppercut into the
//     sky), Heaven Tilt (the world pulls you to him), Sea Quake.
//   And the PRISM WHIRL: a full turn, a circle of light rays from both fists (he turns the whole way round to whoever
//     he fights, too: 60 degrees a tick).
//   LOST CONTROL (at lostAt of his health, or when his whole crew is down): the two fruits tear at each other - his body
//     flickers, quakes burst round him at random, the lines of light snap and his crew turns on anyone, him included.
//     Anyone can hit him. Then TWIN AWAKENED (phase two): the halo burns, his Conqueror's Haki, and he takes the moves of
//     the crew he commanded (their animations from True Prime Piece's own moves), and at cataclysmAt the TWIN CATACLYSM.
//   His settings: config/stodd/content/bosses/blackbeard.json ("tuning"). /stodd blackbeard [summon|reset|lose|awaken]
;(function () {
  let S = global.stodd
  if (!S || !S.ready || !S.fightKit) { console.error('[STODD] 05_util.js / 55_fight_kit.js failed to load - 59_blackbeard.js disabled'); return }
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let C = Object.assign({
    enabled: true, name: 'Black Beard', entity: 'auto', fallbackEntity: 'minecraft:vindicator',
    health: 3000, attack: 22, armor: 18, toughness: 10, speed: 0.28, arenaRadius: 40, xpOrbs: 1800, loot: [],
    healthPerExtraPlayer: 0.4, damageMultiplier: 1, intro: true, music: 'minecraft:music_disc.pigstep',
    hakiOnly: true, touchWords: ['seastone', 'kairoseki', 'sea_prism'],
    commandEvery: 140, testCrew: ['minecraft:ravager', 'minecraft:evoker', 'minecraft:vindicator'],
    manDownTicks: 60, manDownRage: 0.08,
    lostAt: 0.6, lostTicks: 500, lostBreak: 0.15, twinDamage: 1.2, overloadTicks: 50, cataclysmAt: 0.25,
    desperation: true, desperateTo: 0.05, desperateDamage: 1.25, desperateCooldown: 0.75,
    tppRealMoves: true, leaveAfterTicks: 1800
  }, S.cfg.blackbeard || {})
  if (C.enabled === false) { console.info('[STODD] Black Beard is switched off (bosses/blackbeard.json)'); return }
  if (typeof C.xp === 'number' && C.xpOrbs === 1800) C.xpOrbs = C.xp
  let BOSS_ID = 'stodd:blackbeard', TAG = 'stodd_blackbeard'
  let NAME = String(C.name || 'Black Beard')
  let K = S.fightKit({ name: NAME, radius: () => num(C.arenaRadius, 40), dmg: () => num(C.damageMultiplier, 1), bar: 'stodd:blackbeard', vRange: 24, turnRate: 60 })
  let P = K.P, hd = K.hd, d3 = K.d3
  let ENTITY = (C.entity && C.entity !== 'auto') ? String(C.entity) : BOSS_ID
  let BOUNTY = K.bounty(BOSS_ID)
  let BAR_SUB = BOUNTY > 0 ? '฿' + K.berries(BOUNTY) : ''
  let PI = 3.141592653589793
  let EquipmentSlot = null, Hand = null
  try { EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot') } catch (e) { }
  try { Hand = Java.loadClass('net.minecraft.world.InteractionHand') } catch (e) { }

  // ------------------------------------------------------------------ his animations: the count of light blocks in his head
  // slot is 1 + the place of the one he plays in this list (stodd_startup.js STODD_BB_ANIMS: the same list, checked by the
  // build); none: walk / idle / his blow, as the client works out
  let ANIMS = [
    ['crossed', 'loop'], ['laugh', 'loop'], ['command', 'play'], ['summon', 'play'], ['man_down', 'play'], ['lost', 'loop'],
    ['awaken', 'play'], ['spin', 'loop'], ['cataclysm', 'play'], ['combo', 'loop'], ['defeat', 'play'],
    ['tpp_lightkick', 'play'], ['tpp_atemarasu', 'play'], ['tpp_mirrorkick', 'play'], ['tpp_lightepic', 'play'], ['tpp_lightepic2', 'play'],
    ['tpp_sacredjewels', 'play'], ['tpp_lightclones', 'play'], ['tpp_pikaswordmake', 'play'], ['tpp_gura1', 'play'], ['tpp_gura2', 'play'],
    ['tpp_gurauppercut2', 'play'], ['tpp_seaquake', 'play'], ['tpp_conqinitiate', 'play'], ['tpp_dragonblaze', 'play'],
    ['tpp_fiercetigersword', 'play'], ['tpp_moguradrill', 'play'], ['tpp_spincharge', 'play'], ['tpp_pawbarrage', 'play'], ['tpp_pawslam', 'play'],
    ['tpp_rokupunch1', 'play'], ['tpp_venomdischarge', 'play'], ['tpp_haki2', 'play'], ['tpp_downslam', 'play']
  ]
  let AN = {}
  ANIMS.forEach((a, i) => { AN[a[0]] = i + 1 })
  function anim(f, name) {
    let n = name != null && AN[name] ? AN[name] : 0
    if (f.boss == null || f.animN === n) return
    f.animN = n
    try { f.boss.setItemSlot(EquipmentSlot.HEAD, Item.of(n > 0 ? 'minecraft:light' : 'minecraft:air', Math.max(1, n))) } catch (e) { }
  }

  // ------------------------------------------------------------------ his crew: who they are, what he can tell them to do
  // family by the entity's id; each has an attack he orders (and, in phase two, does himself with the given animation)
  let FAMILIES = [
    ['sonic', /warden/],
    ['breath', /dragon|drake|wyvern|kraken|hydra|serpent|leviathan|infernal|blaze|ghast/],
    ['burrow', /sniffer|worm|mole|burrow|digger|drill/],
    ['charge', /ravager|hoglin|zoglin|bull|beast|minotaur|rhino|boar|charger|stampede/],
    ['fist', /golem|gauntlet|obsidilith|construct|sentinel|automaton/],
    ['slam', /giant|titan|colossus|ogre|yeti|troll|mutant|cyclops/],
    ['volley', /lich|evoker|witch|mage|sorcer|wizard|illusioner|necromancer|caster|fortuna|rosalyne|bellringer|priest/],
    ['bloom', /blossom|spore|bloom|plant|fung|shroom|swamp/],
    ['cleave', /knight|captain|samurai|warrior|king|lord|vindicator|brute|pirate|sword|blade|duelist|reaper/]
  ]
  function familyOf(id) {
    let s = String(id || '').toLowerCase()
    for (let i = 0; i < FAMILIES.length; i++) if (FAMILIES[i][1].test(s)) return FAMILIES[i][0]
    return 'stomp'
  }
  // what each family's attack is called, the animation he uses for it in phase two, and how it is said
  let CREW_MOVES = {
    sonic: { name: 'Sonic Boom', anim: 'tpp_haki2', order: 'Boom!' },
    breath: { name: 'Burning Breath', anim: 'tpp_dragonblaze', order: 'Burn!' },
    burrow: { name: 'Eruption', anim: 'tpp_moguradrill', order: 'Dig in and take him from below!' },
    charge: { name: 'Stampede', anim: 'tpp_spincharge', order: 'Run him down!' },
    fist: { name: 'Rocket Fist', anim: 'tpp_rokupunch1', order: 'Knock his teeth in!' },
    slam: { name: 'Pillar Slam', anim: 'tpp_pawslam', order: 'Flatten him!' },
    volley: { name: 'Spell Volley', anim: 'tpp_pawbarrage', order: 'Light him up!' },
    bloom: { name: 'Rot Bloom', anim: 'tpp_venomdischarge', order: 'Choke him!' },
    cleave: { name: 'Cleave', anim: 'tpp_fiercetigersword', order: 'Cut him down!' },
    stomp: { name: 'Shockwave', anim: 'tpp_downslam', order: 'Crush him!' }
  }
  function typeOf(e) { try { return S.typeId ? String(S.typeId(e)) : String(e.getType()) } catch (x) { return '' } }
  function nameOf(e, id) {
    try { let n = e.getName(); if (n != null) { let s = String(n.getString()); if (s && s !== 'null') return s } } catch (x) { }
    let s = String(id || 'crewman'), i = s.indexOf(':')
    s = s.substring(i + 1).replace(/_/g, ' ')
    return s.charAt(0).toUpperCase() + s.substring(1)
  }
  function crewAlive(f) { return f.crew.filter(c => c.alive && c.e != null && liveEntity(c.e)) }
  function liveEntity(e) { try { return e.isAlive() && !e.isRemoved() } catch (x) { return false } }

  // ------------------------------------------------------------------ the fight
  let fight = null
  function players(f) { return K.players(f) }
  function bossName(f) { return f.lost ? '✖ ' + NAME + ' ✖' : (f.phase === 2 ? '✦ ' + NAME + ' ✦' : NAME) }
  function setName(f) {
    let t = f.lost ? Text.white(bossName(f)).bold() : (f.phase === 2 ? Text.gold(bossName(f)).bold() : Text.yellow(bossName(f)).bold())
    try { f.boss.setCustomName(t) } catch (e) { }
    try { f.boss.setCustomNameVisible(true) } catch (e) { }
  }
  function bodyStats(f, health) {
    return { max: f.max, health: health == null ? f.max : health, attack: num(C.attack, 22), armor: num(C.armor, 18), toughness: num(C.toughness, 10),
      speed: num(C.speed, 0.28), name: Text.yellow(bossName(f)).bold(), yaw: 0, knockback: 1,
      data: { stodd_blackbeard: true, stodd_boss_id: BOSS_ID, stodd_boss_name: NAME, stodd_bname: NAME, stodd_blvl: 20, stodd_fixedlvl: true } }
  }
  function fighters(level, c) {
    let n = 0
    try { level.getPlayers().forEach(p => { if (K.alive(p) && hd(P(p), c) <= num(C.arenaRadius, 40)) n++ }) } catch (e) { }
    return Math.max(1, n)
  }
  // start: at c (the middle of the arena), with these crew entities (already in the world); raftel: { tag, id } or null
  function start(level, c, crew, raftel, why) {
    if (fight != null) return 'already'
    let server = level.getServer()
    let n = fighters(level, c)
    let f = { server: server, level: level, c: c, phase: 1, t: 0, boss: null, cd: {}, move: null, bolts: [], lost: false,
      max: Math.round(num(C.health, 3000) * (1 + num(C.healthPerExtraPlayer, 0.4) * (n - 1))), lonely: 0, rage: 0, mult: 1,
      crew: [], roster: [], dead: 0, touchUntil: 0, intro: 0, reforms: 0, raftel: raftel, test: raftel == null, animN: -1, told: {}, cataclysm: false }
    fight = f
    let tags = raftel != null ? ['stodd_rb', raftel.tag] : []
    let e = null
    try { e = K.makeBody(f, [ENTITY, C.fallbackEntity], c, bodyStats(f)) } catch (x) { K.why = String(x) }
    if (e == null) { fight = null; console.error('[STODD] Black Beard could not take form: ' + K.why); return 'no body: ' + K.why }
    f.boss = e
    tags.forEach(t => { try { e.addTag(t) } catch (x) { } })
    if (raftel != null) { try { e.getPersistentData().putInt('stodd_rbn', Number(raftel.id)) } catch (x) { } }
    try { e.setDropChance(EquipmentSlot.HEAD, 0) } catch (x) { }
    f.lastPos = P(e); f.lastHp = f.max
    crew.forEach(x => addCrew(f, x))
    console.info('[STODD] Black Beard: ' + (why || 'summoned') + ' at ' + Math.floor(c.x) + ' ' + Math.floor(c.y) + ' ' + Math.floor(c.z) + ', ' + f.max + ' health, crew: ' +
      (f.crew.length ? f.crew.map(q => q.id).join(', ') : 'none'))
    if (C.intro === false) { fightOn(f); return 'started' }
    try { e.setInvulnerable(true) } catch (x) { }
    try { e.setNoAi(true) } catch (x) { }
    f.crew.forEach(q => { try { q.e.setNoAi(true) } catch (x) { } })
    anim(f, 'crossed')
    K.barShow(f, bossName(f), 'gold', 'yellow', BAR_SUB)
    K.barTick(f, 0)
    return 'started'
  }
  function addCrew(f, e) {
    if (e == null || K.same(e, f.boss)) return
    let id = typeOf(e), fam = familyOf(id)
    let c = { e: e, id: id, name: nameOf(e, id), family: fam, alive: true, uid: K.idOf(e) }
    f.crew.push(c)
    f.roster.push(c)
    try { e.getPersistentData().putBoolean('stodd_bb_crew', true) } catch (x) { }
  }

  // ------------------------------------------------------------------ his entrance: a pillar of light out of the sky, the ground
  // cracks, a word for whoever made it this far, the light that ties him to his crew, his laugh, his name and his Haki
  let INTRO = 130
  function introTick(f) {
    let it = ++f.intro, b = P(f.boss), top = { x: b.x, y: b.y + 40, z: b.z }
    K.barTick(f, Math.min(1, it / 110))
    if (it <= 24 && it % 2 === 0) {
      K.line(top, { x: b.x, y: b.y + 0.5, z: b.z }, 2.5, a => K.part(f, 'minecraft:end_rod', a, 0.15, 0.4, 0.15, 0.01, 1))
      if (it % 6 === 0) K.sound(f, 'minecraft:block.beacon.power_select', b, 3, 0.5 + it * 0.02)
    }
    if (it === 2) { K.sound(f, 'minecraft:entity.lightning_bolt.thunder', b, 4, 0.6); K.part(f, 'minecraft:flash', b, 0, 1, 0, 0, 3) }
    if (it === 20) K.say(f, '[' + NAME + '] "Hoo... so somebody finally sailed every sea between here and nowhere."', 'gold')
    if (it >= 36 && it <= 56 && it % 4 === 0) {
      let r = 2 + (it - 36) * 0.5
      K.ring(f, 'minecraft:dust 0.85 0.95 1 1.8', b, r, 24, 0.1)
      if (it % 8 === 0) { K.sound(f, 'minecraft:entity.generic.explode', b, 2, 0.5); K.players(f).forEach(p => K.shake(p, 10)) }
    }
    if (it === 58) K.say(f, '[' + NAME + '] "And here\'s Raftel. Funny thing - no treasure on it. Just me." He spreads his arms. "And my crew."', 'gold')
    if (it >= 60 && it <= 80 && it % 5 === 0) f.crew.forEach(q => tether(f, q, 'minecraft:dust 1 0.85 0.3 1.2'))
    if (it === 82) {
      anim(f, 'laugh')
      K.say(f, '[' + NAME + '] "Hahahaha! HAAAHAHAHA!"', 'yellow')
      K.sound(f, 'minecraft:entity.evoker.celebrate', b, 3, 0.45)
      K.sound(f, 'minecraft:entity.ravager.roar', b, 2, 0.5)
    }
    if (it === 104) {
      anim(f, 'tpp_conqinitiate')
      K.title(f, NAME.toUpperCase(), 'Emperor of Raftel  ·  Light and Quake' + (BOUNTY > 0 ? '  ·  Bounty ฿' + K.berries(BOUNTY) : ''), 'gold', 'yellow', '10 70 20')
      K.music(f, C.music)
      conquerorBurst(f, 10)
    }
    if (it >= INTRO) fightOn(f)
  }
  function fightOn(f) {
    f.intro = null
    try { f.boss.setNoAi(false) } catch (e) { }
    let still = false
    try { still = !!f.boss.isNoAi() } catch (e) { }
    if (still) K.run(f, 'data merge entity ' + S.uuidOf(f.boss) + ' {NoAI:0b}')
    try { f.boss.setInvulnerable(false) } catch (e) { }
    f.crew.forEach(q => { try { q.e.setNoAi(false) } catch (x) { } aimCrew(f, q, null) })
    if (C.intro === false) {
      K.barShow(f, bossName(f), 'gold', 'yellow', BAR_SUB)
      K.title(f, NAME.toUpperCase(), 'Emperor of Raftel' + (BOUNTY > 0 ? '  ·  Bounty ฿' + K.berries(BOUNTY) : ''), 'gold', 'yellow')
      K.music(f, C.music)
    }
    anim(f, null)
    K.haki(f.boss, 140)
    f.gap = f.t + 20
    f.cd.order = f.t + 60
    K.barTick(f)
  }

  // ------------------------------------------------------------------ light and quake, drawn
  let TPP = S.bossPowers ? S.bossPowers.tpp : null
  function tppOn() { return TPP != null && TPP.on() }
  // True Prime Piece's own move, run as a player with the fruit runs it, aimed at q (its look; the damage is his own)
  function real(f, name, q) {
    if (C.tppRealMoves === false || !tppOn() || f.boss == null) return false
    try { return TPP.move(f.boss, name, q == null ? null : { x: q.x, y: q.y + 1.2, z: q.z }) } catch (e) { return false }
  }
  function chest(e) { let q = P(e); return { x: q.x, y: q.y + 1.6, z: q.z } }
  function tether(f, c, dust) {
    if (c == null || !liveEntity(c.e) || f.boss == null) return
    K.line({ x: P(f.boss).x, y: P(f.boss).y + 2.2, z: P(f.boss).z }, chest(c.e), 1.6, a => K.part(f, dust, a, 0, 0, 0, 0, 1))
  }
  function flashAt(f, at) {
    K.part(f, 'minecraft:flash', { x: at.x, y: at.y + 1, z: at.z }, 0, 0, 0, 0, 1)
    K.part(f, 'minecraft:end_rod', { x: at.x, y: at.y + 1, z: at.z }, 0.4, 0.9, 0.4, 0.06, 24)
  }
  function lightStepTo(f, to) {
    let from = P(f.boss)
    K.line({ x: from.x, y: from.y + 1.2, z: from.z }, { x: to.x, y: to.y + 1.2, z: to.z }, 1.2, a => K.part(f, 'minecraft:end_rod', a, 0.05, 0.05, 0.05, 0, 1))
    flashAt(f, from)
    K.place(f.boss, to.x, to.y, to.z, null, true)
    flashAt(f, to)
    K.sound(f, tppOn() ? TPP.sound('teleport', 'minecraft:entity.enderman.teleport') : 'minecraft:entity.enderman.teleport', to, 2, 1.6)
  }
  // a spot 'back' blocks behind q as seen from the boss (the far side of the fighter)
  function behind(f, q, back) {
    let b = P(f.boss), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz) || 1
    return { x: q.x + dx / d * back, y: q.y, z: q.z + dz / d * back }
  }
  function crack(f, at, r) {
    K.ring(f, 'minecraft:dust 0.85 0.95 1 2', at, r, Math.max(12, Math.round(r * 5)), 0.2)
    K.part(f, 'minecraft:explosion', at, r * 0.3, 0.3, r * 0.3, 0, Math.max(1, Math.round(r / 3)))
  }
  function quakeHit(f, p, dmg, h, up) { K.hit(f, p, dmg); K.away(P(f.boss), p, h, up); K.shake(p, 12) }
  function conquerorBurst(f, r) {
    let b = P(f.boss)
    if (tppOn()) K.run(f, 'photon fx photon:conqstartup entity ' + S.uuidOf(f.boss) + ' 0 1 0 0 0 0 0 false true')
    K.part(f, 'minecraft:dust 0.1 0 0 2.5', { x: b.x, y: b.y + 2, z: b.z }, 2, 1.5, 2, 0, 50)
    K.ring(f, 'minecraft:electric_spark', b, 4, 20, 0.8)
    K.sound(f, 'minecraft:entity.warden.sonic_charge', b, 3, 0.6)
    K.within(f, b, r, p => { K.away(b, p, 0.9, 0.4); K.effect(p, 'minecraft:slowness', 40, 1); K.shake(p, 20); K.status(p, 'Conqueror\'s Haki: his will presses you to the ground', 'dark_red') })
  }

  // ------------------------------------------------------------------ an attack of the crew's: from src (a crewman, or himself in
  // phase two) at p. Returns how many ticks it runs; step(f, m, k) is called with k = ticks since it began
  function famAttack(f, fam, src, p, k, own, m) {
    m.hit = m.hit || {}
    let s = liveEntity(src) ? P(src) : P(f.boss), q = K.alive(p) ? P(p) : null
    let mult = own ? 1 : 0.85
    switch (fam) {
      case 'sonic': {
        if (k === 0) { evt(f, src, 62); K.sound(f, 'minecraft:entity.warden.sonic_charge', s, 3, 1) }
        if (k === 18 && q != null) {
          K.line({ x: s.x, y: s.y + 1.6, z: s.z }, { x: q.x, y: q.y + 1, z: q.z }, 1.4, a => K.part(f, 'minecraft:sonic_boom', a, 0, 0, 0, 0, 1))
          K.sound(f, 'minecraft:entity.warden.sonic_boom', s, 3, 1)
          K.hit(f, p, 15 * mult, { armorless: true }); K.away(s, p, 1.4, 0.4)
        }
        return 24
      }
      case 'breath': {
        if (q != null && k >= 6 && k <= 26 && k % 3 === 0) {
          let dx = q.x - s.x, dz = q.z - s.z, d = Math.sqrt(dx * dx + dz * dz) || 1
          for (let t = 1; t < Math.min(12, d + 2); t += 1.5) K.part(f, 'minecraft:flame', { x: s.x + dx / d * t, y: s.y + 1.4, z: s.z + dz / d * t }, 0.3 * t / 4, 0.3, 0.3 * t / 4, 0.02, 3)
          K.sound(f, 'minecraft:entity.blaze.shoot', s, 2, 0.6)
          players(f).forEach(pl => {
            let r = P(pl), ex = r.x - s.x, ez = r.z - s.z, e = Math.sqrt(ex * ex + ez * ez)
            if (e < 12 && e > 0.1 && (ex * dx + ez * dz) / (e * d) > 0.85) K.hit(f, pl, 3 * mult, { fire: 4 })
          })
        }
        return 30
      }
      case 'burrow': {
        if (k === 0) { K.part(f, 'minecraft:block minecraft:dirt', s, 1, 0.3, 1, 0.1, 30); K.sound(f, 'minecraft:block.rooted_dirt.break', s, 2, 0.6); if (!own && src != null) setInvis(src, true) }
        if (q != null && k >= 6 && k <= 18 && k % 3 === 0) { K.part(f, 'minecraft:block minecraft:dirt', q, 0.8, 0.1, 0.8, 0.05, 12); K.sound(f, 'minecraft:block.gravel.break', q, 1.5, 0.5) }
        if (k === 20) {
          if (!own && src != null) { setInvis(src, false); if (q != null) K.place(src, q.x + 1, q.y, q.z + 1, null, true) }
          if (q != null) {
            K.part(f, 'minecraft:block minecraft:stone', q, 1.4, 0.6, 1.4, 0.3, 60)
            K.sound(f, 'minecraft:entity.generic.explode', q, 2, 0.7)
            K.within(f, q, 3.2, pl => { K.hit(f, pl, 13 * mult); K.push(pl, 0, 1.25, 0) })
          }
        }
        return 26
      }
      case 'charge': {
        if (k === 0) { evt(f, src, 39); K.sound(f, 'minecraft:entity.ravager.roar', s, 2.5, 0.8) }
        if (q != null && k >= 8 && k <= 20) {
          let mover = own ? f.boss : src
          let dx = q.x - s.x, dz = q.z - s.z, d = Math.sqrt(dx * dx + dz * dz) || 1
          if (d > 1.5 && mover != null) K.push(mover, dx / d * 1.0, 0.02, dz / d * 1.0)
          K.part(f, 'minecraft:cloud', s, 0.4, 0.2, 0.4, 0, 2)
          players(f).forEach(pl => { if (d3(P(pl), s) < 2.6 && !m.hit['c' + pl.username]) { m.hit['c' + pl.username] = 1; K.hit(f, pl, 11 * mult); K.away(s, pl, 1.3, 0.6) } })
        }
        return 24
      }
      case 'fist': {
        if (k === 4) evt(f, src, 4)
        if (q != null && k === 10) {
          K.bolt(f, { at: { x: s.x, y: s.y + 1.6, z: s.z }, to: { x: q.x, y: q.y + 1, z: q.z }, speed: 1.1, life: 40, r: 1.4, trail: 'minecraft:large_smoke', trailN: 2,
            onHit: (pl, at) => { K.hit(f, pl, 14 * mult); K.away(at, pl, 1.6, 0.6); K.part(f, 'minecraft:explosion', at, 0, 0, 0, 0, 1); K.sound(f, 'minecraft:entity.generic.explode', at, 2, 1.1) } })
          K.sound(f, 'minecraft:entity.iron_golem.attack', s, 2, 0.6)
        }
        return 18
      }
      case 'slam': {
        let mover = own ? f.boss : src
        if (k === 0 && mover != null) { K.push(mover, 0, 1.1, 0); K.sound(f, 'minecraft:entity.ravager.step', s, 2, 0.5) }
        if (k === 4 && q != null && mover != null) K.place(mover, q.x, q.y + 4, q.z, null, true)
        if (k === 14 && q != null) {
          if (mover != null) K.place(mover, q.x + 0.5, q.y, q.z + 0.5, null, true)
          crack(f, q, 5)
          K.sound(f, 'minecraft:entity.generic.explode', q, 3, 0.6)
          K.within(f, q, 5, pl => { K.hit(f, pl, 14 * mult); K.away(q, pl, 1.2, 0.7) })
        }
        return 20
      }
      case 'volley': {
        if (k === 0) { evt(f, src, 4); K.sound(f, 'minecraft:entity.evoker.prepare_attack', s, 2, 0.8) }
        if (q != null && k >= 8 && k <= 24 && k % 4 === 0) {
          K.bolt(f, { at: { x: s.x, y: s.y + 2, z: s.z }, target: p, speed: 0.9, life: 50, r: 1.2, trail: 'minecraft:witch', trailN: 3,
            onHit: (pl, at) => { K.hit(f, pl, 5 * mult); K.effect(pl, 'minecraft:slowness', 40, 1); K.part(f, 'minecraft:witch', at, 0.4, 0.4, 0.4, 0, 12) } })
          K.sound(f, 'minecraft:entity.evoker.cast_spell', s, 1.5, 1.2)
        }
        return 30
      }
      case 'bloom': {
        if (q != null && k === 8) {
          K.part(f, 'minecraft:spore_blossom_air', q, 3, 1, 3, 0, 80)
          K.sound(f, 'minecraft:block.big_dripleaf.tilt_down', q, 2, 0.5)
          f.blooms = (f.blooms || []).concat([{ at: q, until: f.t + 100 }])
        }
        return 16
      }
      case 'cleave': {
        if (k === 6) evt(f, src, 4)
        if (k === 10) {
          let mover = own ? f.boss : src
          if (!own && q != null && src != null && d3(s, q) > 4) K.place(src, behind(f, q, -1.8).x, q.y, behind(f, q, -1.8).z, null, true)
          let at = mover != null && liveEntity(mover) ? P(mover) : s
          for (let a = 0; a < 360; a += 30) K.part(f, 'minecraft:sweep_attack', { x: at.x + Math.cos(a * PI / 180) * 2.6, y: at.y + 1.2, z: at.z + Math.sin(a * PI / 180) * 2.6 }, 0, 0, 0, 0, 1)
          K.sound(f, 'minecraft:entity.player.attack.sweep', at, 2.5, 0.6)
          K.within(f, at, 4.5, pl => { K.hit(f, pl, 12 * mult); K.away(at, pl, 0.9, 0.3) })
        }
        return 18
      }
      default: {     // stomp: a shockwave round itself (or, ordered, round you)
        let at = own || q == null ? s : q
        if (k === 0) evt(f, src, 4)
        if (k === 10) { crack(f, at, 4); K.sound(f, 'minecraft:entity.generic.explode', at, 2, 0.8); K.within(f, at, 4.5, pl => { K.hit(f, pl, 10 * mult); K.away(at, pl, 1, 0.6) }) }
        return 16
      }
    }
  }
  function evt(f, e, id) { if (e == null || K.same(e, f.boss)) return; try { f.level.broadcastEntityEvent(e, id) } catch (x) { } try { e.swing(Hand.MAIN_HAND) } catch (x) { } }
  function setInvis(e, on) { try { e.setInvisible(on) } catch (x) { } }
  function bloomTick(f) {
    if (!f.blooms || f.blooms.length === 0) return
    f.blooms = f.blooms.filter(b => {
      if (f.t % 10 === 0) { K.part(f, 'minecraft:spore_blossom_air', b.at, 2.5, 0.5, 2.5, 0, 12); K.within(f, b.at, 3.5, pl => { K.effect(pl, 'minecraft:poison', 60, 1); K.hit(f, pl, 1) }) }
      return f.t < b.until
    })
  }
  // a crewman's target: p, else the fighter nearest to it
  function aimCrew(f, c, p) {
    if (!liveEntity(c.e)) return
    let to = p
    if (to == null) to = K.nearest(players(f), P(c.e))
    if (to == null) return
    try { c.e.setTarget(to) } catch (x) { }
  }

  // ------------------------------------------------------------------ his moves
  function pickFoe(f, how) {
    let ps = players(f)
    if (ps.length === 0) return null
    if (how === 'far') return K.farthest(ps, P(f.boss))
    if (how === 'near') return K.nearest(ps, P(f.boss))
    return K.pick(ps)
  }
  function within(f, r) { return players(f).some(p => d3(P(p), P(f.boss)) <= r) }
  let MOVES = {
    // ---- his crew
    order: { phases: [1, 2], cd: 140, weight: 9, when: f => !f.lost && crewAlive(f).length > 0,
      start: (f, m) => {
        let cs = crewAlive(f), ps = players(f)
        if (cs.length === 0 || ps.length === 0) return false
        // the fighter furthest from his crew gets the order (no hiding at the back), by whichever crewman's attack suits best
        m.c = K.pick(cs)
        m.p = K.farthest(ps, P(m.c.e))
        if (m.p == null) return false
        m.cm = CREW_MOVES[m.c.family] || CREW_MOVES.stomp
        anim(f, 'command')
        K.say(f, '[' + NAME + '] "' + m.c.name + '! ' + m.cm.order + '" (' + m.cm.name + ' on ' + m.p.username + ')', 'gold')
        K.sound(f, 'minecraft:entity.evoker.prepare_summon', P(f.boss), 2, 0.7)
        K.status(m.p, NAME + ' points his crew at you: ' + m.c.name + ' - ' + m.cm.name, 'red')
      },
      tick: (f, m) => {
        if (!m.c.alive || !liveEntity(m.c.e)) return m.t >= 10
        if (m.t <= 12 && m.t % 3 === 0) tether(f, m.c, 'minecraft:dust 1 0.85 0.3 1.4')
        if (m.t === 12 && K.alive(m.p)) {
          // brought to the fighter in a flash of light, if it is not already there
          let q = P(m.p)
          if (d3(P(m.c.e), q) > 6) {
            let to = behind(f, q, 3)
            flashAt(f, P(m.c.e))
            K.place(m.c.e, to.x, q.y, to.z, null, true)
            flashAt(f, to)
            K.sound(f, 'minecraft:entity.enderman.teleport', to, 2, 0.8)
          }
          aimCrew(f, m.c, m.p)
        }
        if (m.t >= 14) {
          let k = m.t - 14
          let len = famAttack(f, m.c.family, m.c.e, m.p, k, false, m)
          return k >= len
        }
        return false
      } },
    rally: { phases: [1, 2], cd: 700, weight: 2, when: f => !f.lost && crewAlive(f).length >= 2,
      start: (f, m) => {
        m.p = pickFoe(f, 'far'); if (m.p == null) return false
        anim(f, 'summon')
        K.say(f, '[' + NAME + '] "CREW! To me - and bring me ' + m.p.username + '\'s head!"', 'gold')
        K.sound(f, 'minecraft:event.raid.horn', P(f.boss), 3, 0.9)
      },
      tick: (f, m) => {
        if (m.t === 16 && K.alive(m.p)) {
          let cs = crewAlive(f), q = P(m.p)
          cs.forEach((c, i) => {
            let a = i * 2 * PI / cs.length, to = { x: q.x + Math.cos(a) * 4, y: q.y, z: q.z + Math.sin(a) * 4 }
            flashAt(f, P(c.e))
            K.place(c.e, to.x, to.y, to.z, null, true)
            flashAt(f, to)
            aimCrew(f, c, m.p)
          })
          K.sound(f, 'minecraft:entity.enderman.teleport', q, 3, 0.6)
          K.status(m.p, 'His whole crew lands round you in a flash of light!', 'red')
        }
        return m.t >= 26
      } },
    // ---- light
    lightKick: { phases: [1, 2], cd: 90, weight: 4, start: (f, m) => { m.p = pickFoe(f, 'far'); if (m.p == null) return false; anim(f, 'tpp_lightkick'); K.say(f, '[' + NAME + '] "Ever been kicked at the speed of light?"', 'yellow') },
      tick: (f, m) => {
        if (m.t === 6 && K.alive(m.p)) {
          let q = P(m.p)
          real(f, 'Light1skill', q)
          let to = behind(f, q, -1.6)
          lightStepTo(f, to)
          K.hit(f, m.p, 12); K.away(P(f.boss), m.p, 1.8, 0.6)
          K.sound(f, 'minecraft:entity.player.attack.knockback', q, 2, 0.6)
        }
        return m.t >= 18
      } },
    lightStep: { phases: [1, 2], cd: 120, weight: 3, start: (f, m) => { m.p = pickFoe(f, 'far'); if (m.p == null || d3(P(m.p), P(f.boss)) < 6) return false; anim(f, 'tpp_atemarasu'); K.sound(f, 'minecraft:block.amethyst_block.chime', P(f.boss), 2, 0.6) },
      tick: (f, m) => {
        if (m.t === 5 && K.alive(m.p)) { real(f, 'Light2skill', P(m.p)); lightStepTo(f, behind(f, P(m.p), 2)); K.face(f.boss, P(m.p)); K.status(m.p, 'Mirror of Light: he is behind you', 'yellow') }
        if (m.t === 10 && K.alive(m.p) && d3(P(m.p), P(f.boss)) < 4.5) { K.swing(f); K.hit(f, m.p, 11); K.away(P(f.boss), m.p, 1, 0.4) }
        return m.t >= 16
      } },
    mirrorKick: { phases: [1, 2], cd: 200, weight: 2, when: f => players(f).length > 0,
      start: (f, m) => { m.list = players(f).slice(0, 4); if (m.list.length < 2) m.list = m.list.concat(m.list); anim(f, 'tpp_mirrorkick'); K.say(f, '[' + NAME + '] "Mirror Kick!"', 'yellow') },
      tick: (f, m) => {
        if (m.t % 6 === 0 && m.t <= 6 * m.list.length) {
          let p = m.list[m.t / 6 - 1]
          if (p != null && K.alive(p)) {
            if (m.t === 6) real(f, 'Light3skill', P(p))
            lightStepTo(f, behind(f, P(p), -1.4))
            K.hit(f, p, 8); K.away(P(f.boss), p, 1.2, 0.7)
          }
        }
        return m.t >= 6 * m.list.length + 6
      } },
    lightBarrage: { phases: [1, 2], cd: 240, weight: 3, when: f => players(f).length > 0,
      start: (f, m) => { anim(f, 'tpp_lightepic'); K.say(f, '[' + NAME + '] "Look up."', 'yellow'); real(f, 'Light4skill', P(pickFoe(f, 'near'))); m.marks = [] },
      tick: (f, m) => {
        if (m.t <= 30 && m.t % 3 === 0) {
          let p = K.pick(players(f))
          if (p != null) {
            let q = P(p), at = { x: q.x + (Math.random() - 0.5) * 4, y: q.y, z: q.z + (Math.random() - 0.5) * 4 }
            m.marks.push({ at: at, t: m.t + 10 })
            K.ring(f, 'minecraft:dust 1 0.9 0.4 1', at, 1.4, 8, 0.1)
          }
        }
        if (m.t === 28) anim(f, 'tpp_lightepic2')
        m.marks.filter(x => x.t === m.t).forEach(x => {
          K.line({ x: x.at.x, y: x.at.y + 18, z: x.at.z }, x.at, 1.5, a => K.part(f, 'minecraft:end_rod', a, 0.05, 0.05, 0.05, 0, 1))
          K.part(f, 'minecraft:flash', x.at, 0, 0, 0, 0, 1)
          K.sound(f, 'minecraft:entity.firework_rocket.blast', x.at, 1.6, 1.4)
          K.within(f, x.at, 2.2, pl => K.hit(f, pl, 7, { fire: 2 }))
        })
        return m.t >= 44
      } },
    sacredJewels: { phases: [1, 2], cd: 320, weight: 2, start: (f, m) => { if (players(f).length === 0) return false; anim(f, 'tpp_sacredjewels'); K.say(f, '[' + NAME + '] "Sacred Jewels!"', 'yellow'); K.sound(f, 'minecraft:block.beacon.activate', P(f.boss), 2, 1.6) },
      tick: (f, m) => {
        if (m.t === 8) real(f, 'Light5skill', null)
        if (m.t >= 10 && m.t <= 40 && m.t % 2 === 0) {
          let p = K.pick(players(f)); if (p == null) return m.t >= 40
          let b = P(f.boss), q = P(p)
          K.bolt(f, { at: { x: b.x + (Math.random() - 0.5) * 2, y: b.y + 2 + Math.random(), z: b.z + (Math.random() - 0.5) * 2 }, to: { x: q.x + (Math.random() - 0.5) * 3, y: q.y + 1, z: q.z + (Math.random() - 0.5) * 3 },
            speed: 1.6, life: 30, r: 1.1, trail: 'minecraft:end_rod', trailN: 1,
            onHit: (pl, at) => { K.hit(f, pl, 5); K.part(f, 'minecraft:flash', at, 0, 0, 0, 0, 1) },
            onEnd: at => K.part(f, 'minecraft:firework', at, 0.2, 0.2, 0.2, 0.05, 4) })
          if (m.t % 6 === 0) K.sound(f, 'minecraft:entity.firework_rocket.launch', b, 1.5, 1.5)
        }
        if (m.t === 42) overload(f)
        return m.t >= 46
      } },
    lightClones: { phases: [1, 2], cd: 300, weight: 2, start: (f, m) => { m.p = pickFoe(f, 'near'); if (m.p == null) return false; anim(f, 'tpp_lightclones'); K.say(f, '[' + NAME + '] "Which one\'s me? Hah!"', 'yellow') },
      tick: (f, m) => {
        if (m.t === 8) real(f, 'Light6skill', K.alive(m.p) ? P(m.p) : null)
        if (m.t >= 10 && m.t <= 34 && m.t % 8 === 2) {
          players(f).forEach(p => {
            let q = P(p), a = Math.random() * 2 * PI, from = { x: q.x + Math.cos(a) * 7, y: q.y + 1, z: q.z + Math.sin(a) * 7 }
            K.part(f, 'minecraft:end_rod', from, 0.3, 0.8, 0.3, 0.02, 10)
            K.bolt(f, { at: from, to: { x: q.x - Math.cos(a) * 3, y: q.y + 1, z: q.z - Math.sin(a) * 3 }, speed: 1.5, life: 12, r: 1.3, pierce: true, trail: 'minecraft:dust 1 0.95 0.6 2', trailN: 3,
              onHit: (pl, at) => { K.hit(f, pl, 6); K.sound(f, 'minecraft:entity.player.attack.crit', at, 1.5, 1.3) } })
          })
        }
        return m.t >= 40
      } },
    lightSword: { phases: [1, 2], cd: 110, weight: 3, when: f => within(f, 8),
      start: (f, m) => { m.p = pickFoe(f, 'near'); if (m.p == null) return false; anim(f, 'tpp_pikaswordmake'); real(f, 'Lightspecial', P(m.p)); K.say(f, '[' + NAME + '] "Sword of Light."', 'yellow'); K.sound(f, 'minecraft:item.trident.return', P(f.boss), 2, 0.6) },
      tick: (f, m) => {
        if (m.t === 12) anim(f, 'combo')
        if (m.t >= 14 && m.t <= 34 && m.t % 7 === 0) {
          if (K.alive(m.p)) { K.face(f.boss, P(m.p)); if (d3(P(m.p), P(f.boss)) > 4) lightStepTo(f, behind(f, P(m.p), -1.8)) }
          K.swing(f)
          K.cone(f, 6, 140, p => K.hit(f, p, 9))
          let b = P(f.boss), l = K.lookVec(f.boss)
          K.part(f, 'minecraft:end_rod', { x: b.x + l.x * 2.5, y: b.y + 1.5, z: b.z + l.z * 2.5 }, 1.2, 0.2, 1.2, 0.02, 14)
          K.sound(f, 'minecraft:entity.player.attack.sweep', b, 2, 1.4)
          if (f.phase === 2) K.bolt(f, { at: { x: b.x, y: b.y + 1.4, z: b.z }, to: { x: b.x + l.x * 14, y: b.y + 1.4, z: b.z + l.z * 14 }, speed: 1.3, life: 14, r: 1.6, pierce: true, trail: 'minecraft:end_rod', trailN: 3, onHit: (pl) => K.hit(f, pl, 7) })
        }
        return m.t >= 38
      } },
    combo: { phases: [1, 2], cd: 50, weight: 4, when: f => within(f, 5),
      start: (f, m) => { m.p = pickFoe(f, 'near'); if (m.p == null || d3(P(m.p), P(f.boss)) > 5.5) return false; anim(f, 'combo') },
      tick: (f, m) => {
        if (m.t % 6 === 2 && m.t <= 16) {
          K.swing(f)
          K.cone(f, 5, 120, p => { K.hit(f, p, 9); K.away(P(f.boss), p, 0.6, 0.2) })
          K.part(f, 'minecraft:dust 0.85 0.95 1 1.4', chest(f.boss), 1, 0.4, 1, 0, 8)
          K.sound(f, 'minecraft:entity.player.attack.strong', P(f.boss), 1.8, 0.7)
        }
        return m.t >= 20
      } },
    // ---- quake
    quakePunch: { phases: [1, 2], cd: 130, weight: 4, start: (f, m) => { m.p = pickFoe(f, 'near'); if (m.p == null) return false; anim(f, 'tpp_gura1'); K.say(f, '[' + NAME + '] "Quake!"', 'white'); K.sound(f, tppOn() ? TPP.sound('charge', 'minecraft:block.respawn_anchor.charge') : 'minecraft:block.respawn_anchor.charge', P(f.boss), 2, 0.6) },
      tick: (f, m) => {
        if (m.t < 14) { if (K.alive(m.p)) K.face(f.boss, P(m.p)); if (m.t % 3 === 0) K.part(f, 'minecraft:dust 0.85 0.95 1 1.6', chest(f.boss), 0.6, 0.6, 0.6, 0, 6) }
        if (m.t === 14) {
          real(f, 'Quakeskill', K.alive(m.p) ? P(m.p) : null)
          let b = P(f.boss), l = K.lookVec(f.boss)
          for (let t = 2; t <= 12; t += 2) K.part(f, 'minecraft:explosion', { x: b.x + l.x * t, y: b.y + 1.4, z: b.z + l.z * t }, 0.3 * t / 4, 0.3, 0.3 * t / 4, 0, 1)
          K.sound(f, 'minecraft:entity.generic.explode', b, 3, 0.5)
          K.cone(f, 12, 70, p => quakeHit(f, p, 14, 1.8, 0.5))
          players(f).forEach(p => { if (d3(P(p), b) < 24) K.shake(p, 14) })
        }
        return m.t >= 24
      } },
    stomp: { phases: [1, 2], cd: 180, weight: 3, when: f => within(f, 14),
      start: (f, m) => { anim(f, 'tpp_gura2'); K.push(f.boss, 0, 1.15, 0); K.sound(f, 'minecraft:entity.ravager.step', P(f.boss), 2, 0.5); K.say(f, '[' + NAME + '] "Tectonic Stomp!"', 'white') },
      tick: (f, m) => {
        if (m.t === 14) { m.at = P(f.boss); real(f, 'Rampageskill', null); K.sound(f, 'minecraft:entity.generic.explode', m.at, 3, 0.6) }
        if (m.at != null && m.t >= 14 && m.t <= 26 && m.t % 2 === 0) {
          let r = 2 + (m.t - 14)
          crack(f, m.at, r)
          players(f).forEach(p => {
            let d = hd(P(p), m.at)
            if (Math.abs(d - r) < 1.4 && Math.abs(P(p).y - m.at.y) < 2.5 && !(m.hit && m.hit[p.username])) { m.hit = m.hit || {}; m.hit[p.username] = 1; K.hit(f, p, 11); K.push(p, 0, 0.9, 0); K.shake(p, 10) }
          })
        }
        return m.t >= 30
      } },
    devastate: { phases: [1, 2], cd: 160, weight: 3, when: f => within(f, 6),
      start: (f, m) => { m.p = pickFoe(f, 'near'); if (m.p == null || d3(P(m.p), P(f.boss)) > 6) return false; anim(f, 'tpp_gurauppercut2'); K.say(f, '[' + NAME + '] "Up you go!"', 'white') },
      tick: (f, m) => {
        if (m.t === 10 && K.alive(m.p) && d3(P(m.p), P(f.boss)) < 6.5) {
          real(f, 'Devastateskill', P(m.p))
          K.hit(f, m.p, 15); K.push(m.p, 0, 1.7, 0); K.shake(m.p, 16)
          K.part(f, 'minecraft:explosion_emitter', P(m.p), 0, 0, 0, 0, 1)
          K.sound(f, 'minecraft:entity.generic.explode', P(m.p), 3, 0.5)
        }
        if (m.t === 26 && K.alive(m.p)) {
          let q = P(m.p)
          crack(f, { x: q.x, y: q.y - 1, z: q.z }, 3)
          K.part(f, 'minecraft:dust 0.85 0.95 1 2', q, 0.6, 0.6, 0.6, 0, 20)
          K.hit(f, m.p, 8); K.push(m.p, 0, -1.4, 0)
        }
        return m.t >= 32
      } },
    heavenTilt: { phases: [1, 2], cd: 260, weight: 2, when: f => players(f).length > 0,
      start: (f, m) => { anim(f, 'tpp_gura1'); real(f, 'Guraspecial', null); K.say(f, '[' + NAME + '] "Come here. All of you."', 'white'); K.sound(f, 'minecraft:block.end_portal.spawn', P(f.boss), 2, 0.6) },
      tick: (f, m) => {
        if (m.t >= 6 && m.t <= 16 && m.t % 2 === 0) {
          players(f).forEach(p => { K.toward(P(f.boss), p, 0.7, 0.1); K.effect(p, 'minecraft:nausea', 80, 0) })
          K.part(f, 'minecraft:reverse_portal', chest(f.boss), 3, 1, 3, 0.4, 30)
        }
        if (m.t === 20) { K.sound(f, 'minecraft:entity.generic.explode', P(f.boss), 3, 0.5); crack(f, P(f.boss), 6); K.within(f, P(f.boss), 6.5, p => quakeHit(f, p, 13, 1.6, 0.6)) }
        return m.t >= 26
      } },
    seaQuake: { phases: [1, 2], cd: 520, weight: 1, when: f => players(f).length > 0,
      start: (f, m) => { anim(f, 'tpp_seaquake'); K.say(f, '[' + NAME + '] "The sea itself is mine to shake - SEA QUAKE!"', 'white'); K.sound(f, 'minecraft:ambient.underwater.enter', P(f.boss), 3, 0.5); m.at = P(f.boss) },
      tick: (f, m) => {
        if (m.t === 12) real(f, 'SeaQuakeSkill', null)
        if (m.t >= 14 && m.t <= 44 && m.t % 2 === 0) {
          let r = 2 + (m.t - 14) * 0.8
          K.ring(f, 'minecraft:splash', m.at, r, Math.round(r * 4), 0.4)
          K.ring(f, 'minecraft:dust 0.85 0.95 1 2', m.at, r, Math.round(r * 3), 0.1)
          if (m.t % 6 === 0) K.sound(f, 'minecraft:entity.generic.splash', m.at, 3, 0.5)
          players(f).forEach(p => {
            let d = hd(P(p), m.at)
            if (Math.abs(d - r) < 1.6 && !(m.hit && m.hit[p.username])) { m.hit = m.hit || {}; m.hit[p.username] = 1; K.hit(f, p, 12, { armorless: true }); K.away(m.at, p, 1.3, 0.8); K.effect(p, 'minecraft:nausea', 120, 0); K.effect(p, 'minecraft:slowness', 60, 1); K.shake(p, 30) }
          })
        }
        if (m.t === 46) overload(f)
        return m.t >= 50
      } },
    // ---- the full turn: a circle of light rays from both fists
    prismWhirl: { phases: [1, 2], cd: 260, weight: 3, when: f => within(f, 12),
      start: (f, m) => { anim(f, 'spin'); m.noFace = true; m.yaw = 0; K.say(f, '[' + NAME + '] "Prism Whirl!"', 'yellow'); K.sound(f, 'minecraft:item.trident.riptide_3', P(f.boss), 2, 0.8) },
      tick: (f, m) => {
        m.yaw = (m.yaw + 36) % 360
        K.faceYaw(f.boss, m.yaw)
        let b = P(f.boss)
        if (m.t % 4 === 0) {
          for (let k = 0; k < (f.phase === 2 ? 8 : 6); k++) {
            let a = (m.yaw + k * 360 / (f.phase === 2 ? 8 : 6)) * PI / 180, dir = { x: -Math.sin(a), z: Math.cos(a) }
            for (let t = 1.5; t <= 10; t += 1.5) K.part(f, 'minecraft:end_rod', { x: b.x + dir.x * t, y: b.y + 1.5, z: b.z + dir.z * t }, 0, 0, 0, 0, 1)
            players(f).forEach(p => {
              let q = P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz)
              if (d > 10 || d < 0.1) return
              let cross = Math.abs(dx * dir.z - dz * dir.x), along = dx * dir.x + dz * dir.z
              if (along > 0 && cross < 1.2 && !(m.hit && m.hit[p.username + (m.t >> 3)])) { m.hit = m.hit || {}; m.hit[p.username + (m.t >> 3)] = 1; K.hit(f, p, 5, { fire: 2 }) }
            })
          }
          K.sound(f, 'minecraft:entity.player.attack.sweep', b, 1.4, 1.6)
        }
        K.within(f, b, 3.5, p => { if (m.t % 8 === 0) { K.hit(f, p, 6); K.away(b, p, 0.9, 0.3) } })
        return m.t >= 40
      } },
    conqueror: { phases: [2], cd: 600, weight: 1, start: (f, m) => { anim(f, 'tpp_conqinitiate'); K.say(f, '[' + NAME + '] "KNEEL."', 'dark_red') },
      tick: (f, m) => { if (m.t === 10) conquerorBurst(f, 14); return m.t >= 24 } },
    // ---- phase two: what his crew could do, done by himself (their animations from True Prime Piece's own moves)
    crewMove: { phases: [2], cd: 150, weight: 5, when: f => !f.lost && (f.borrowed || []).length > 0,
      start: (f, m) => {
        m.fam = K.pick(f.borrowed); m.p = pickFoe(f, m.fam === 'cleave' || m.fam === 'stomp' ? 'near' : 'far')
        if (m.p == null) return false
        m.cm = CREW_MOVES[m.fam]
        anim(f, m.cm.anim)
        K.say(f, '[' + NAME + '] "' + m.cm.name + ' - I took that from my crew."', 'gold')
        if (m.fam === 'cleave' || m.fam === 'stomp' || m.fam === 'fist') { if (d3(P(m.p), P(f.boss)) > 5) lightStepTo(f, behind(f, P(m.p), -2)) }
      },
      tick: (f, m) => { let len = famAttack(f, m.fam, f.boss, m.p, m.t - 1, true, m); return m.t - 1 >= len } },
    // ---- the Twin Cataclysm: once, at cataclysmAt of his health
    cataclysm: { phases: [2], cd: 99999, weight: 9, urgent: true, when: f => !f.cataclysm && !f.lost && f.boss != null && Number(f.boss.getHealth()) <= f.max * num(C.cataclysmAt, 0.25),
      start: (f, m) => {
        f.cataclysm = true
        anim(f, 'cataclysm')
        m.at = P(f.boss)
        K.title(f, 'TWIN CATACLYSM', 'Light from above, the quake from below - get out of the circle!', 'gold', 'white', '5 50 10')
        K.say(f, '[' + NAME + '] "Light and Quake together - the sky falls and the ground breaks! TWIN CATACLYSM!"', 'gold')
        K.sound(f, 'minecraft:block.beacon.activate', m.at, 3, 0.5)
        K.run(f, 'weather thunder 600')
      },
      tick: (f, m) => {
        if (m.t <= 24) { K.push(f.boss, 0, 0.18, 0); if (m.t % 4 === 0) K.ring(f, 'minecraft:dust 1 0.85 0.3 2', m.at, 10, 40, 0.2) }
        if (m.t >= 10 && m.t <= 30 && m.t % 3 === 0) {
          let p = K.pick(players(f))
          if (p != null) { let q = P(p); K.line({ x: q.x, y: q.y + 20, z: q.z }, q, 1.5, a => K.part(f, 'minecraft:end_rod', a, 0, 0, 0, 0, 1)); K.within(f, q, 2.4, pl => K.hit(f, pl, 6, { fire: 2 })) }
        }
        if (m.t === 32) {
          real(f, 'SeaQuakeSkill', null)
          K.place(f.boss, m.at.x, m.at.y, m.at.z, null, true)
          K.part(f, 'minecraft:explosion_emitter', m.at, 2, 0.5, 2, 0, 4)
          K.part(f, 'minecraft:flash', m.at, 0, 1, 0, 0, 3)
          crack(f, m.at, 10); crack(f, m.at, 6)
          K.sound(f, 'minecraft:entity.generic.explode', m.at, 4, 0.4)
          K.sound(f, 'minecraft:entity.lightning_bolt.thunder', m.at, 4, 0.7)
          K.within(f, m.at, 10, p => { K.hit(f, p, 20, { armorless: true }); K.away(m.at, p, 2, 1); K.shake(p, 40) })
          players(f).forEach(p => K.shake(p, 30))
        }
        if (m.t === 40) overload(f, num(C.overloadTicks, 50) + 40)
        return m.t >= 52
      } },
    // ---- set pieces (never chosen: started by what happens)
    mourn: { phases: [1, 2], cd: 0, weight: 0, when: () => false, start: (f, m) => { anim(f, 'man_down') },
      tick: (f, m) => {
        if (m.t === 44) { K.sound(f, 'minecraft:entity.ravager.roar', P(f.boss), 3, 0.5); K.say(f, '[' + NAME + '] "' + K.pick(['You\'ll PAY for that!', 'Nobody touches my crew!', 'That was one of MINE!']) + '"', 'red') }
        return m.t >= num(C.manDownTicks, 60)
      } },
    lostTick: { phases: [1, 2], cd: 0, weight: 0, when: () => false, start: (f, m) => { anim(f, 'lost'); m.noFace = true },
      tick: (f, m) => {
        let b = P(f.boss)
        if (m.t % 5 === 0) { K.part(f, 'minecraft:end_rod', chest(f.boss), 0.8, 1.2, 0.8, 0.1, 6); K.part(f, 'minecraft:dust 0.9 0.1 0.1 1.5', chest(f.boss), 0.8, 1.2, 0.8, 0, 6) }
        if (m.t % 25 === 12) {
          let a = Math.random() * 2 * PI, r = 3 + Math.random() * 6, at = { x: b.x + Math.cos(a) * r, y: b.y, z: b.z + Math.sin(a) * r }
          crack(f, at, 3)
          K.sound(f, 'minecraft:entity.generic.explode', at, 2, 0.6)
          K.within(f, at, 3.5, p => { K.hit(f, p, 8); K.away(at, p, 1, 0.6) })
        }
        if (m.t % 45 === 30) {
          let a = Math.random() * 2 * PI, to = { x: f.c.x + Math.cos(a) * 6, y: b.y, z: f.c.z + Math.sin(a) * 6 }
          lightStepTo(f, to)
        }
        if (m.t % 20 === 0) K.faceYaw(f.boss, Math.random() * 360)
        return f.lost === false
      } },
    awaken: { phases: [2], cd: 0, weight: 0, when: () => false, start: (f, m) => { anim(f, 'awaken'); m.noFace = true },
      tick: (f, m) => {
        if (m.t === 22) conquerorBurst(f, 14)
        if (m.t === 24) { K.ring(f, 'minecraft:end_rod', P(f.boss), 5, 30, 1); K.ring(f, 'minecraft:dust 0.85 0.95 1 2', P(f.boss), 8, 40, 0.1) }
        return m.t >= 48
      } }
  }
  // big moves in phase two leave him overloaded: anyone can strike him for a moment
  function overload(f, ticks) {
    if (f.phase !== 2) return
    f.touchUntil = Math.max(f.touchUntil, f.t + num(ticks, num(C.overloadTicks, 50)))
    K.part(f, 'minecraft:end_rod', chest(f.boss), 0.8, 1, 0.8, 0.15, 20)
    K.say(f, '[' + NAME + ' flickers - the light in him is spent for a moment: anyone can strike him now!]', 'aqua')
  }
  function fury(f) {
    if (C.desperation === false || f == null || f.phase !== 2 || f.boss == null) return { dmg: 1, cd: 1 }
    let share = 1
    try { share = Number(f.boss.getHealth()) / Math.max(1, f.max) } catch (e) { return { dmg: 1, cd: 1 } }
    let R = S.bossPowers ? S.bossPowers.ramp : (s0, a, b, lo, hi) => (s0 >= a ? lo : (s0 <= b ? hi : lo + (hi - lo) * (a - s0) / Math.max(0.0001, a - b)))
    let from = num(C.lostAt, 0.6) - num(C.lostBreak, 0.15), to = num(C.desperateTo, 0.05)
    return { dmg: R(share, from, to, 1, Math.max(1, num(C.desperateDamage, 1.25))), cd: R(share, from, to, 1, Math.min(1, Math.max(0.3, num(C.desperateCooldown, 0.75)))) }
  }

  // ------------------------------------------------------------------ man down, lost control, twin awakened
  function manDown(f, c, how) {
    if (!c.alive) return
    c.alive = false
    if (how === 'gone') { console.info('[STODD] Black Beard: ' + c.id + ' left the fight'); return }
    f.dead++
    f.rage += num(C.manDownRage, 0.08)
    let at = c.e != null ? (function () { try { return P(c.e) } catch (x) { return P(f.boss) } })() : P(f.boss)
    K.title(f, 'MAN DOWN', c.name + ' has fallen - and the fallen never come back', 'red', 'gray', '5 50 15')
    K.say(f, '[' + NAME + '\'s crew] ' + c.name + ' is down. (' + crewAlive(f).length + ' of ' + f.roster.length + ' left)', 'red')
    for (let i = 0; i < 3; i++) f.server.scheduleInTicks(i * 14 + 1, () => { try { if (fight === f) K.sound(f, 'minecraft:block.bell.use', P(f.boss), 3, 0.5) } catch (e) { } })
    K.sound(f, 'minecraft:block.bell.resonate', P(f.boss), 2, 0.6)
    K.part(f, 'minecraft:soul', at, 0.5, 1, 0.5, 0.02, 20)
    console.info('[STODD] Black Beard: man down - ' + c.id + ' (' + crewAlive(f).length + ' left)')
    if (f.intro != null || f.lost || f.boss == null) return
    // he goes to his knee for his man: open to any blow while he grieves
    f.touchUntil = Math.max(f.touchUntil, f.t + num(C.manDownTicks, 60))
    f.move = { k: 'mourn', t: 0 }
    MOVES.mourn.start(f, f.move)
    if (f.phase === 1 && crewAlive(f).length === 0) {
      f.server.scheduleInTicks(num(C.manDownTicks, 60), () => { try { if (fight === f && f.phase === 1 && !f.lost) loseControl(f, 'his whole crew is down') } catch (e) { console.error('[STODD] Black Beard lost control: ' + e) } })
    }
  }
  function loseControl(f, why) {
    if (f.lost || f.phase !== 1) return
    f.lost = true
    f.lostSince = f.t
    f.lostTaken = 0
    setName(f)
    K.barShow(f, bossName(f), 'white', 'white', BAR_SUB)
    K.title(f, 'HE\'S LOST CONTROL', 'Light and quake tear at each other - anyone can strike him now!', 'white', 'red', '5 60 15')
    K.say(f, '[' + NAME + '] "Gh- GRAAAH! Not now... NOT NOW!" (' + why + ')', 'white')
    K.sound(f, 'minecraft:entity.elder_guardian.curse', P(f.boss), 3, 0.5)
    K.sound(f, 'minecraft:block.glass.break', P(f.boss), 3, 0.5)
    // the lines of light snap; his crew turns on anyone near - him too
    crewAlive(f).forEach(c => {
      K.line({ x: P(f.boss).x, y: P(f.boss).y + 2.2, z: P(f.boss).z }, chest(c.e), 2, a => K.part(f, 'minecraft:electric_spark', a, 0.1, 0.1, 0.1, 0.1, 2))
      if (Math.random() < 0.5) { try { c.e.setTarget(f.boss) } catch (x) { } } else aimCrew(f, c, null)
    })
    f.move = { k: 'lostTick', t: 0 }
    MOVES.lostTick.start(f, f.move)
    console.info('[STODD] Black Beard: lost control (' + why + ')')
  }
  function awaken(f) {
    if (!f.lost) return
    f.lost = false
    f.phase = 2
    f.borrowed = []
    f.roster.forEach(c => { if (f.borrowed.indexOf(c.family) < 0) f.borrowed.push(c.family) })
    setName(f)
    K.barShow(f, bossName(f), 'gold', 'yellow', BAR_SUB)
    let taken = f.borrowed.map(k => CREW_MOVES[k].name)
    K.title(f, 'TWIN AWAKENED', taken.length ? 'He takes what his crew could do: ' + taken.join(', ') : 'Light and quake, as one', 'gold', 'yellow', '5 60 15')
    K.say(f, '[' + NAME + '] "...Hahaha. HAHAHAHA! Light AND quake - and everything my crew ever did! NOW I\'m complete!"', 'gold')
    K.sound(f, 'minecraft:entity.wither.spawn', P(f.boss), 2, 0.8)
    crewAlive(f).forEach(c => aimCrew(f, c, null))
    f.move = { k: 'awaken', t: 0 }
    MOVES.awaken.start(f, f.move)
    f.cd.conqueror = f.t + 300
    console.info('[STODD] Black Beard: twin awakened (crew moves: ' + (f.borrowed.join(', ') || 'none') + ')')
  }

  // ------------------------------------------------------------------ the logia: who can touch him
  function touchable(f) { return C.hakiOnly === false || f.lost || f.t < f.touchUntil }
  function heldId(p) { try { return String(p.getMainHandItem().getId()) } catch (e) { return '' } }
  function hakiTouch(p) {
    if (p == null) return false
    if (K.hasHaki(p)) return true
    try { let eff = K.effectOf('jujutsucraft:domain_amplification'); if (eff != null && p.hasEffect(eff)) return true } catch (e) { }
    let held = heldId(p).toLowerCase()
    return (C.touchWords || []).some(w => held.indexOf(String(w).toLowerCase()) >= 0)
  }
  function isBlackbeard(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(TAG) } catch (x) { return false } }
  function crewOf(f, e) { if (f == null || e == null) return null; let id = K.idOf(e); for (let i = 0; i < f.crew.length; i++) if (f.crew[i].uid === id) return f.crew[i]; return null }
  function attackerOf(event) { try { return event.getSource().getEntity() } catch (x) { return null } }
  let prevHurt = S.bossHurtHook
  S.bossHurtHook = function (event) {
    if (prevHurt) { try { prevHurt(event) } catch (e) { } }
    let v = event.getEntity(), f = fight
    if (f == null) return
    // his own blows (and True Prime Piece's quakes run by him) spare the crew he holds
    let c = crewOf(f, v)
    if (c != null) { if (!f.lost && K.same(attackerOf(event), f.boss)) event.setAmount(0); return }
    if (!isBlackbeard(v) || !K.same(v, f.boss)) return
    if (f.intro != null) { event.setAmount(0); return }
    let p = S.responsiblePlayer(event.getSource()), by = attackerOf(event)
    if (p == null && by == null) { event.setAmount(0); return }          // falls, walls, his own fire: nothing
    if (touchable(f)) return
    if (p != null && hakiTouch(p)) return
    event.setAmount(0)
    K.part(f, 'minecraft:end_rod', chest(v), 0.6, 0.9, 0.6, 0.08, 10)
    if (p != null && (f.told[p.username] || -999) + 60 < f.t) {
      f.told[p.username] = f.t
      K.status(p, 'Your blow passes through light. Only Armament Haki touches a Logia - or catch him off guard', 'yellow')
      K.sound(f, 'minecraft:block.amethyst_block.resonate', P(v), 1, 1.8)
    }
  }
  let prevDamage = S.bossDamageHook
  S.bossDamageHook = function (event) {
    if (prevDamage) { try { prevDamage(event) } catch (e) { } }
    let v = event.getEntity(), f = fight
    if (!isBlackbeard(v) || f == null || !K.same(v, f.boss)) return
    let hp = Number(v.getHealth()), a = Number(event.getAmount())
    if (f.phase === 1 && !f.lost) {
      let at = f.max * num(C.lostAt, 0.6)
      if (hp - a <= at) {
        event.setAmount(Math.max(0, hp - at))
        f.server.scheduleInTicks(1, () => { try { if (fight === f) loseControl(f, 'his strength fails him') } catch (e) { console.error('[STODD] Black Beard lost control: ' + e) } })
      }
      return
    }
    if (f.lost) {
      let floor = f.max * Math.max(0.05, num(C.lostAt, 0.6) - num(C.lostBreak, 0.15))
      f.lostTaken += Math.min(a, Math.max(0, hp - floor))
      if (hp - a <= floor) event.setAmount(Math.max(0, hp - floor))
      if (f.lostTaken >= f.max * num(C.lostBreak, 0.15) || hp - a <= floor) f.server.scheduleInTicks(1, () => { try { if (fight === f) awaken(f) } catch (e) { console.error('[STODD] Black Beard awaken: ' + e) } })
    }
  }

  // ------------------------------------------------------------------ deaths: his crew's and his own
  EntityEvents.death(event => {
    let v = event.entity, f = fight
    if (f == null) return
    let c = crewOf(f, v)
    if (c != null) { manDown(f, c, 'died'); return }
    if (!isBlackbeard(v) || !K.same(v, f.boss)) return
    f.server.scheduleInTicks(2, () => { try { victory(f) } catch (e) { console.error('[STODD] Black Beard victory: ' + e) } })
  })
  function victory(f) {
    if (fight !== f) return
    let at = P(f.boss)
    anim(f, 'defeat')
    K.title(f, NAME.toUpperCase() + ' FALLS', 'The emperor of Raftel is dethroned', 'gold', 'yellow')
    K.say(f, '[' + NAME + '] "Hah... hahaha... the sea really did send someone... Go on, then. Laugh Tale\'s past the fog. Tell the dragon I said hello."', 'gold')
    let got = K.dropLoot(f.level, (C.loot || []), num(C.xpOrbs, 1800), at)
    K.part(f, 'minecraft:totem_of_undying', at, 1.5, 2, 1.5, 0.3, 120)
    K.part(f, 'minecraft:end_rod', at, 1, 3, 1, 0.2, 80)
    K.sound(f, 'minecraft:ui.toast.challenge_complete', at, 3, 0.8)
    // his crew falters without him
    crewAlive(f).forEach(c => { K.effect(c.e, 'minecraft:weakness', 1200, 1); K.effect(c.e, 'minecraft:slowness', 1200, 0) })
    console.info('[STODD] Black Beard: beaten (' + f.dead + ' of his crew down); loot: ' + got.join(', '))
    end(f, true)
  }
  function end(f, won) {
    K.barDrop(f)
    K.stopMusic(f)
    f.bolts = []
    f.crew.forEach(c => { try { c.e.getPersistentData().remove('stodd_bb_crew') } catch (x) { } })
    if (!won && f.boss != null) { try { f.boss.discard() } catch (e) { } }
    if (!won && f.test) f.crew.forEach(c => { if (c.alive) { try { c.e.discard() } catch (x) { } } })
    fight = null
  }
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
    if (f.reforms >= 3 || players(f).length === 0 || f.lastPos == null) { console.warn('[STODD] Black Beard: his body was taken out of the fight; the fight ends'); end(f, false); return }
    f.reforms++
    let e = null
    try { e = K.makeBody(f, [ENTITY, C.fallbackEntity], f.lastPos, bodyStats(f, Math.max(1, num(f.lastHp, f.max)))) } catch (x) { K.why = String(x) }
    if (e == null) { console.warn('[STODD] Black Beard could not come back: ' + K.why); end(f, false); return }
    f.boss = e
    f.animN = -1
    if (f.raftel != null) { try { e.addTag('stodd_rb'); e.addTag(f.raftel.tag); e.getPersistentData().putInt('stodd_rbn', Number(f.raftel.id)) } catch (x) { } }
    setName(f)
    console.warn('[STODD] Black Beard was taken out of his fight - brought back (' + f.reforms + ')')
  }

  // ------------------------------------------------------------------ the tick
  ServerEvents.tick(event => {
    let f = fight
    if (f == null) return
    try {
      f.t++
      if (f.boss == null || !f.boss.isAlive()) { bodyGone(f); return }
      f.deadSince = null
      try { f.lastPos = P(f.boss); f.lastHp = Number(f.boss.getHealth()) } catch (e) { }
      // his crew: a fallen man is mourned (if the death event missed it), one taken away is simply gone
      f.crew.forEach(c => {
        if (!c.alive) return
        let hp = 1, gone = false
        try { hp = Number(c.e.getHealth()) } catch (x) { }
        try { gone = !!c.e.isRemoved() } catch (x) { gone = true }
        if (hp <= 0) manDown(f, c, 'died')
        else if (gone) manDown(f, c, 'gone')
      })
      let ps = players(f)
      if (ps.length === 0) {
        if (++f.lonely >= num(C.leaveAfterTicks, 1800)) { K.say(f, '[' + NAME + '] "Hmph. Nobody left. Raftel keeps its emperor."', 'gray'); end(f, false); return }
      } else f.lonely = 0
      if (f.intro != null) { introTick(f); return }
      if (f.t % 10 === 0) K.barTick(f)
      if (f.t % 100 === 1) K.haki(f.boss, 140)
      try { f.boss.clearFire() } catch (e) { }
      K.boltTick(f)
      bloomTick(f)
      // the lines of light to the crew he holds
      if (!f.lost && f.t % 30 === 0) crewAlive(f).forEach(c => tether(f, c, 'minecraft:dust 1 0.85 0.3 0.7'))
      // his aura: light round his right fist, the cracked air round his left
      if (f.t % 8 === 0) {
        let b = P(f.boss)
        K.part(f, f.lost ? 'minecraft:dust 0.9 0.1 0.1 1' : 'minecraft:end_rod', { x: b.x, y: b.y + 1.6, z: b.z }, 0.7, 0.9, 0.7, 0.01, f.phase === 2 ? 3 : 1)
        if (f.phase === 2 && f.t % 24 === 0) K.ring(f, 'minecraft:dust 0.85 0.95 1 1', b, 2.2, 12, 0.1)
      }
      if (f.touchUntil > f.t && f.t % 6 === 0) K.part(f, 'minecraft:electric_spark', chest(f.boss), 0.6, 0.9, 0.6, 0.1, 4)
      // out of his arena, or in the water: back to its middle
      let b = P(f.boss)
      if (hd(b, f.c) > num(C.arenaRadius, 40) + 8 || b.y < f.c.y - 20) K.place(f.boss, f.c.x, f.c.y, f.c.z, null, true)
      if (f.lost && f.t - f.lostSince >= num(C.lostTicks, 500)) awaken(f)
      let fu = fury(f)
      f.mult = (f.phase === 2 ? num(C.twinDamage, 1.2) : 1) * (1 + f.rage) * fu.dmg
      let before = f.move
      K.moveTick(f, MOVES, Math.round((f.phase === 2 ? 14 : 20) * fu.cd))
      if (f.move == null) anim(f, null)
      if (f.move != null && f.move !== before && MOVES[f.move.k]) {
        let cd = f.move.k === 'order' ? num(C.commandEvery, 140) : MOVES[f.move.k].cd
        f.cd[f.move.k] = f.t + Math.round(cd * fu.cd)
      }
      if (f.move == null && ps.length && f.t % 20 === 0) {
        let q = K.nearest(ps, b)
        try { f.boss.setTarget(q) } catch (e) { }
        try { f.boss.getNavigation().moveTo(q, 1.0) } catch (e) { }
      }
    } catch (e) { console.error('[STODD] Black Beard tick: ' + e) }
  })
  // a body of his left in the world with no fight (a restart mid-fight): gone
  EntityEvents.spawned(event => {
    let e = event.entity
    if (K.isSpawning()) return
    if (!isBlackbeard(e)) return
    if (fight != null && K.same(e, fight.boss)) return
    event.server.scheduleInTicks(2, () => { try { if (fight == null || !K.same(e, fight.boss)) e.discard() } catch (x) { } })
  })

  // ------------------------------------------------------------------ Raftel: 64_route_bosses.js calls this once the finale's
  // bosses stand (tag: the fight's tag; centre: the ring). Returns why not, or null when he is there
  S.blackbeardRaftel = function (level, n, centre, tag) {
    if (fight != null) return 'already fighting'
    let crew = []
    try { level.getEntities().forEach(en => { try { if (en.getTags().contains(tag) && en.isAlive() && !isBlackbeard(en)) crew.push(en) } catch (x) { } }) } catch (e) { }
    let r = start(level, { x: centre.x + 0.5, y: centre.y + 1, z: centre.z + 0.5 }, crew, { tag: tag, id: Number(n.id) }, 'commands Raftel\'s finale')
    return r === 'started' ? null : r
  }

  // ------------------------------------------------------------------ /stodd blackbeard
  function testSummon(p) {
    let lvl = p.level, q = P(p), y = Number(p.getYRot()) * PI / 180
    let c = { x: q.x - Math.sin(y) * 10, y: q.y, z: q.z + Math.cos(y) * 10 }
    let f0 = { server: p.server, level: lvl }
    let crew = []
    ;(C.testCrew || []).forEach((id, i) => {
      let a = i * 2 * PI / Math.max(1, C.testCrew.length), at = { x: c.x + Math.cos(a) * 4, y: c.y, z: c.z + Math.sin(a) * 4 }
      let e = null
      try { e = K.makeBody(f0, [String(id)], at, { name: null }) } catch (x) { }
      if (e != null) crew.push(e)
    })
    return start(lvl, c, crew, null, 'summoned by ' + p.username)
  }
  ServerEvents.commandRegistry(event => {
    let Cm = event.commands
    event.register(Cm.literal('stodd').then(Cm.literal('blackbeard')
      .executes(ctx => {
        let f = fight
        let msg = f == null ? NAME + ' waits on Raftel.'
          : bossName(f) + ': ' + (f.boss ? Math.round(Number(f.boss.getHealth())) : f.max) + ' / ' + f.max + ', phase ' + (f.lost ? 'LOST' : f.phase) + ', crew ' + crewAlive(f).length + '/' + f.roster.length + (f.move ? ' (' + f.move.k + ')' : '')
        ctx.source.sendSystemMessage(Text.gold('[' + NAME + '] ').append(Text.white(msg)))
        return 1
      })
      .then(Cm.literal('summon').requires(s => s.hasPermission(2)).executes(ctx => {
        let p = ctx.source.player
        if (p == null) return 0
        let r = testSummon(p)
        ctx.source.sendSystemMessage(Text.gold('[' + NAME + '] ').append(Text.white(r)))
        return 1
      }))
      .then(Cm.literal('lose').requires(s => s.hasPermission(2)).executes(ctx => { if (fight != null) loseControl(fight, 'a command'); return 1 }))
      .then(Cm.literal('awaken').requires(s => s.hasPermission(2)).executes(ctx => { if (fight != null) { if (!fight.lost) loseControl(fight, 'a command'); awaken(fight) } return 1 }))
      .then(Cm.literal('reset').requires(s => s.hasPermission(2)).executes(ctx => {
        if (fight != null) end(fight, false)
        ctx.source.sendSystemMessage(Text.gold('[' + NAME + '] ').append(Text.white('fight ended.')))
        return 1
      }))))
  })
  S.blackbeardTest = { get: () => fight, MOVES: MOVES, ANIMS: ANIMS, CREW_MOVES: CREW_MOVES, familyOf: familyOf, start: start, testSummon: testSummon,
    loseControl: loseControl, awaken: awaken, manDown: manDown, victory: victory, end: end, touchable: touchable, hakiTouch: hakiTouch, INTRO: INTRO, cfg: C }
})()
