// priority: 561
// THE RUINED SORCERER (STODD Core 3.11) - guardian of Road Poneglyph I
//   A castle that fell a long time ago: broken walls, two towers down, graves in the courtyard, and a throne hall with no
//   roof. Before the cracked throne stands a sealed coffin - the Bride's Coffin - and round it four soul-fire wards,
//   cold. The caged Road Poneglyph waits in the courtyard.
//   THE RITE: light the four wards (flint and steel, a fire charge ...). Each one that catches wakes the castle's dead -
//   a wave of them climbs out of the floor round that ward. When all four burn, the coffin trembles: return what was
//   promised - a PROMISE RING (crafted, or found in chests) - and the Ruined Sorcerer rises from it. The wards go out
//   again when nobody stays near them, and after every fight.
//   What he fights with:
//     DARK MAGIC   Shadow Bolts, Grasp of the Grave (evoker fangs), Soul Drain, Shadow Step, Raise the Fallen
//     VENOM (a devil fruit's poison)   Hydra (venom dragons that chase you), Chloro Ball (poison clouds), and at half
//                  health VENOM DEMON: his whole body poison - hitting him poisons you, his blows wither, Venom Rain falls
//     THE RING     his cursed technique, bound to the Bride, the curse in the coffin: COPY (he answers the hardest blow you
//                  dealt him with your own), CURSED SPEECH ("Don't move." "Blast away." - it costs his throat),
//                  REVERSE CURSED TECHNIQUE (he heals, twice a fight), the Bride's Hand (phase one) and from half health
//                  the Bride herself: a towering curse that fights beside him for half a minute at a time. No blow
//                  touches her; while she is out he is channelling her and takes more damage, and Copy is at full strength.
//     ARMAMENT HAKI only - in bursts: while his arms are black he takes less damage, hits harder, and reaches logia users;
//                  between bursts a logia user's body lets his blows pass.
//   His title and bounty: config/stodd/content/bosses/ruined_sorcerer.json (32_bounty.js); settings in its "tuning".
//   /stodd sorcerer [summon|reset]
//   3.14.4: his entrance (introTick, like Vihitor's and Ryomen-Gyo's): soul fire runs from the wards into the coffin as a
//   heartbeat quickens, the coffin bursts under lightning and he rises out of it with the Bride's hands on his shoulders,
//   his title card with the bounty, and he floats down before the coffin. "intro": false in his tuning skips it; "music"
//   sets what plays.
//   4.0: THE MODS' OWN POWERS. With Jujutsu Craft he casts Yuta Okkotsu's technique as that mod's own mobs do
//   (55_boss_powers.js): a cursed-energy strike (504), Thin Ice Breaker (507), Rika herself (510), Pure Love (515, with
//   Rika out; with the Bride out his own beam) - and his DOMAIN, Authentic Mutual Love (520): Jujutsu Craft's barrier and
//   swords; inside it every domainEvery ticks a copied technique lands on everyone (a Dismantle cut, Cursed Speech's
//   "STOP", a crush of Blue). A domain of your own holds it off, Simple Domain / Falling Blossom Emotion blunt it, and
//   Conqueror's Haki judges it at domainLevel (25_domain_clash.js). Without Jujutsu Craft he draws his own versions.
//   With True Prime Piece his venom is the Doku Doku no Mi's own look: its Hydra splash, Chloro cloud, Venom Demon and
//   VENOM DEMON: HELL'S JUDGEMENT (a new move: a wave of venom down the hall) Photon effects, its sounds and its Doku
//   poison mark (55_boss_powers.js). jjk / domain / tppVenom false in his tuning turn each off.
;(function () {
  let S = global.stodd
  if (!S || !S.ready || !S.fightKit) { console.error('[STODD] 05_util.js / 55_fight_kit.js failed to load - 59_sorcerer.js disabled'); return }
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let C = Object.assign({
    enabled: true, name: 'The Ruined Sorcerer', entity: 'auto', fallbackEntity: 'minecraft:evoker',
    health: 1000, attack: 12, armor: 6, toughness: 2, speed: 0.28, arenaRadius: 32, xpOrbs: 600, loot: [],
    healthPerExtraPlayer: 0.35, damageMultiplier: 1, venomDemonAt: 0.5, venomDemonDamage: 1.15,
    brideTicks: 600, brideCooldown: 700, brideDamageTaken: 1.25, copyCap: 24, copyPartial: 0.6,
    armamentEvery: 360, armamentTicks: 140, armamentGuard: 0.35, armamentDamage: 1.25,
    rct: 0.06, rctAt: [0.7, 0.25], speechCost: 0.01, minions: 6,
    wards: true, wardWave: 2, wardResetTicks: 600, ringItem: 'stodd:promise_ring', cooldownTicks: 6000, leaveAfterTicks: 1800,
    intro: true, music: 'minecraft:music.nether.soul_sand_valley',
    jjk: true, jjkFallback: true, tppVenom: true, domain: true, domainLevel: 12, domainRadius: 26, domainTicks: 400, domainEvery: 70,
    domainDamage: 7, domainBreakTicks: 600, pureLoveDamage: 26
  }, S.cfg.ruined_sorcerer || {})
  if (C.enabled === false) { console.info('[STODD] The Ruined Sorcerer is switched off (bosses/ruined_sorcerer.json)'); return }
  let BOSS = 'ruined_sorcerer', BOSS_ID = 'stodd:ruined_sorcerer', COFFIN = 'stodd:bride_coffin', CAMPFIRE = 'minecraft:soul_campfire'
  let TAG = 'stodd_ruined_sorcerer', BRIDE_TAG = 'stodd_ruined_bride', DEAD = 'stodd_castle_dead'
  let NAME = String(C.name || 'The Ruined Sorcerer')
  let K = S.fightKit({ name: 'The Ruined Sorcerer', radius: () => num(C.arenaRadius, 32), dmg: () => num(C.damageMultiplier, 1), bar: 'stodd:ruined_sorcerer', vRange: 22, darken: true })
  let P = K.P, hd = K.hd, d3 = K.d3
  let BOUNTY = K.bounty(BOSS_ID)
  let BAR_SUB = BOUNTY > 0 ? '\u0E3F' + K.berries(BOUNTY) : ''
  let RB = S.routeBuild
  let ENTITY = (C.entity && C.entity !== 'auto') ? String(C.entity) : BOSS_ID
  // the wards round the coffin in the castle (tools/gen_guard_sites.py): coffin [23 4 13], wards [16|30, 4, 12|20]
  let WARD_AT = [[-7, 0, -1], [7, 0, -1], [-7, 0, 7], [7, 0, 7]]

  // ------------------------------------------------------------------ coffins and wards
  let handCoffins = {}
  function key(pos) { return K.cooldownKey(pos) }
  function sites(server) {
    let out = []
    try { if (S.roadGuardianSites) S.roadGuardianSites(server, BOSS).forEach(r => out.push({ x: r.px, y: r.py, z: r.pz, rec: r })) } catch (e) { }
    Object.keys(handCoffins).forEach(k => { if (!out.some(q => key(q) === k)) out.push(handCoffins[k]) })
    return out
  }
  function recFor(server, pos) {
    let out = null
    try { if (S.roadGuardianSites) S.roadGuardianSites(server, BOSS).forEach(r => { if (r.px === Math.floor(pos.x) && r.py === Math.floor(pos.y) && r.pz === Math.floor(pos.z)) out = r }) } catch (e) { }
    return out
  }
  function idAt(level, x, y, z) { try { return RB.blockIdAt(level, x, y, z) } catch (e) { return '' } }
  function litAt(level, x, y, z) {
    try { let b = level.getBlock(x, y, z); let v = b.properties.get('lit'); if (v != null) return String(v) === 'true' } catch (e) { }
    try { return /lit=true/.test(String(level.getBlockState(new (Java.loadClass('net.minecraft.core.BlockPos'))(x, y, z)))) } catch (e) { return false }
  }
  let wardCache = {}, wardMiss = {}
  function wardsOf(level, coffin) {
    let k = key(coffin)
    if (wardCache[k]) return wardCache[k]
    // 3.14.4: "no wards here" is remembered for 10 s only (3.11 remembered it for ever: a castle first looked at before
    // its chunks were in never had its rite)
    let now = 0
    try { now = Number(level.getGameTime()) } catch (e) { }
    if (wardMiss[k] != null && now - wardMiss[k] < 200) return []
    let out = []
    WARD_AT.forEach(o => { let x = coffin.x + o[0], y = coffin.y + o[1], z = coffin.z + o[2]; if (idAt(level, x, y, z) === CAMPFIRE) out.push({ x: x, y: y, z: z }) })
    if (out.length === 0) {
      for (let dx = -9; dx <= 9 && out.length < 4; dx++) for (let dz = -9; dz <= 9 && out.length < 4; dz++) for (let dy = -1; dy <= 1; dy++) {
        if (idAt(level, coffin.x + dx, coffin.y + dy, coffin.z + dz) === CAMPFIRE) out.push({ x: coffin.x + dx, y: coffin.y + dy, z: coffin.z + dz })
      }
    }
    if (out.length > 0) { wardCache[k] = out; delete wardMiss[k] } else wardMiss[k] = now
    return out
  }
  function litCount(level, coffin) { return wardsOf(level, coffin).filter(w => litAt(level, w.x, w.y, w.z)).length }
  function douse(f0, coffin) {
    wardsOf(f0.level, coffin).forEach(w => S.run(f0.server, 'execute in minecraft:overworld run setblock ' + w.x + ' ' + w.y + ' ' + w.z + ' minecraft:soul_campfire[lit=false,facing=south] replace'))
    let st = rites[key(coffin)]
    if (st) { st.lit = {}; st.ready = false }
  }
  function clearDead(f0, at, r) { S.run(f0.server, 'execute in minecraft:overworld run kill @e[tag=' + DEAD + ',x=' + Math.floor(at.x) + ',y=' + Math.floor(at.y) + ',z=' + Math.floor(at.z) + ',distance=..' + (r || 48) + ']') }
  // the castle's dead: a wave for every ward that catches, stronger each time
  let WAVES = [
    ['minecraft:skeleton', 'minecraft:skeleton'],
    ['minecraft:zombie', 'minecraft:skeleton', 'minecraft:zombie'],
    ['minecraft:wither_skeleton', 'minecraft:skeleton', 'minecraft:stray'],
    ['minecraft:wither_skeleton', 'minecraft:vex', 'minecraft:vex']
  ]
  function summonDead(f0, id, at) {
    let nbt = '{Tags:["' + DEAD + '"],PersistenceRequired:1b' + (/skeleton|stray/.test(id) && id !== 'minecraft:wither_skeleton' ? ',HandItems:[{id:"minecraft:bow",Count:1b},{}]' : '') +
      (id === 'minecraft:wither_skeleton' ? ',HandItems:[{id:"minecraft:stone_sword",Count:1b},{}]' : '') + '}'
    S.run(f0.server, 'execute in minecraft:overworld run summon ' + id + ' ' + K.f1(at.x) + ' ' + K.f1(at.y) + ' ' + K.f1(at.z) + ' ' + nbt)
  }
  function wave(f0, coffin, ward, n, nearPlayers) {
    let list = WAVES[Math.min(n, WAVES.length - 1)].slice()
    for (let i = 1; i < nearPlayers; i++) list.push(i % 2 ? 'minecraft:skeleton' : 'minecraft:zombie')
    list = list.slice(0, Math.max(1, num(C.wardWave, 2) + n + nearPlayers - 1))
    list.forEach((id, i) => {
      let a = i * 2 * 3.141592653589793 / list.length, at = { x: ward.x + 0.5 + Math.cos(a) * 2.5, y: ward.y, z: ward.z + 0.5 + Math.sin(a) * 2.5 }
      K.part(f0, 'minecraft:soul', at, 0.4, 0.6, 0.4, 0.02, 12)
      summonDead(f0, id, at)
    })
    K.sound(f0, 'minecraft:entity.zombie_villager.converted', ward, 2, 0.5)
  }
  // the rite at each coffin: which wards burn, waves raised, when it last saw a player
  let rites = {}
  function riteTick(server, level) {
    if (level == null || C.wards === false) return
    sites(server).forEach(coffin => {
      let k = key(coffin)
      let st = rites[k] || (rites[k] = { lit: {}, n: 0, ready: false, lonelyAt: 0 })
      let ps = []
      try { level.getPlayers().forEach(p => { if (K.alive(p) && d3(P(p), coffin) < 40) ps.push(p) }) } catch (e) { }
      let f0 = { server: server, level: level, c: coffin }
      if (fight != null && fight.key === k) return
      try { if (!level.hasChunk(Math.floor(coffin.x) >> 4, Math.floor(coffin.z) >> 4)) return } catch (e) { }
      let wards = wardsOf(level, coffin)
      if (wards.length === 0) return
      if (ps.length === 0) {
        if (Object.keys(st.lit).length > 0 && (st.lonelyAt += 20) >= num(C.wardResetTicks, 600)) { douse(f0, coffin); clearDead(f0, coffin, 40); st.n = 0; st.lonelyAt = 0 }
        return
      }
      st.lonelyAt = 0
      let lit = 0
      wards.forEach((w, i) => {
        let on = litAt(level, w.x, w.y, w.z)
        if (on) lit++
        if (on && !st.lit[i]) {
          st.lit[i] = true
          wave(f0, coffin, w, st.n, ps.length)
          st.n++
          ps.forEach(p => K.status(p, ['The first ward catches. The castle\'s dead stir.', 'A second ward burns. Bones climb out of the floor.', 'Three wards. Something in the coffin is listening.', 'The last ward burns.'][Math.min(3, st.n - 1)], 'dark_aqua'))
        } else if (!on && st.lit[i]) delete st.lit[i]
      })
      if (lit === wards.length && !st.ready) {
        st.ready = true
        K.part(f0, 'minecraft:soul_fire_flame', { x: coffin.x + 0.5, y: coffin.y + 1, z: coffin.z + 0.5 }, 0.3, 0.6, 0.3, 0.02, 30)
        K.sound(f0, 'minecraft:block.respawn_anchor.charge', coffin, 2, 0.6)
        ps.forEach(p => p.tell(Text.darkPurple('[The Bride\'s Coffin] ').append(Text.white('The coffin trembles. It waits for what was promised: a ring.'))))
      }
      if (lit < wards.length) st.ready = false
    })
  }

  // ------------------------------------------------------------------ the fight
  let fight = null
  function players(f) { return K.players(f) }
  function isSorc(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(TAG) } catch (x) { return false } }
  function isBride(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(BRIDE_TAG) } catch (x) { return false } }
  function bossName(f) { return f.phase === 2 ? '✦ ' + NAME + ' ✦' : NAME }
  function armed(f) { return (f.hakiUntil || 0) > f.t }
  function brideOut(f) { return f.bride != null && f.bride.e != null && f.bride.state === 'out' }
  // what makes his body (start, and again if something takes it away mid-fight)
  function bodyStats(f, health) {
    return { max: f.max, health: health == null ? f.max : health, attack: num(C.attack, 12), armor: num(C.armor, 6), toughness: num(C.toughness, 2),
      speed: num(C.speed, 0.28), name: f.phase === 2 ? Text.green(bossName(f)).bold() : Text.darkPurple(bossName(f)).bold(), yaw: 0, scale: 1.4,
      data: { stodd_ruined_sorcerer: true, stodd_boss_id: BOSS_ID, stodd_boss_name: NAME, stodd_bname: NAME, stodd_blvl: 1, stodd_fixedlvl: true } }
  }
  function start(player, coffin) {
    let server = player.server, level = player.level
    if (fight != null) { K.status(player, 'The coffin is empty.', 'gray'); return false }
    let rec = recFor(server, coffin)
    let c = rec ? { x: rec.ax, y: rec.ay, z: rec.az } : { x: coffin.x + 0.5, y: coffin.y, z: coffin.z + 0.5 }
    let n = 1
    try { level.getPlayers().forEach(p => { if (!K.same(p, player) && K.alive(p) && hd(P(p), c) <= num(C.arenaRadius, 32)) n++ }) } catch (e) { }
    let f = { server: server, level: level, c: c, coffin: coffin, key: key(coffin), rec: rec, phase: 1, t: 0, boss: null, cd: {}, move: null,
      max: Math.round(num(C.health, 1000) * (1 + num(C.healthPerExtraPlayer, 0.35) * (n - 1))), lonely: 0, lock: 0, mult: 1, bolts: [],
      recent: [], rctDone: {}, bride: null, brideNext: 0, hakiNext: 200, hakiUntil: 0, starter: player.username, intro: 0, reforms: 0 }
    fight = f
    // where he fights from (in front of the coffin), and where he rises (out of it)
    f.stand = { x: coffin.x + 0.5, y: coffin.y, z: coffin.z + 2.0 }
    f.top = { x: coffin.x + 0.5, y: coffin.y + 1, z: coffin.z + 0.5 }
    let introOn = C.intro !== false
    // 3.14.4: for his entrance he waits under the floor, out of sight (no gravity, no name showing), until the coffin bursts
    let st = bodyStats(f)
    if (introOn) { st.noGravity = true; st.nameVisible = false }
    let e = null
    try { e = K.makeBody(f, [ENTITY, C.fallbackEntity], introOn ? { x: f.top.x, y: coffin.y - 4, z: f.top.z } : f.stand, st) } catch (x) { K.why = String(x); console.error('[STODD] ' + NAME + ' body: ' + x) }
    if (e == null) { fight = null; K.status(player, NAME + ' could not rise: ' + (K.why || 'see the log') + '.', 'red'); return false }
    f.boss = e
    f.lastPos = f.stand; f.lastHp = f.max
    console.info('[STODD] The Ruined Sorcerer: woken by ' + player.username + ' at ' + Math.floor(coffin.x) + ' ' + Math.floor(coffin.y) + ' ' + Math.floor(coffin.z) + ' (' + n + ' fighter' + (n > 1 ? 's' : '') + ', ' + f.max + ' health)')
    if (!introOn) { fightOn(f); return true }
    try { e.setInvulnerable(true) } catch (x) { }
    try { e.setNoAi(true) } catch (x) { }
    K.barShow(f, bossName(f), 'dark_purple', 'purple', BAR_SUB)
    K.barTick(f, 0)
    K.title(f, 'The ring is accepted...', 'something in the coffin draws breath', 'dark_purple', 'gray', '5 50 15')
    K.say(f, '[The Bride\'s Coffin] ' + player.username + ' lays the Promise Ring on the lid. The four wards flare.', 'light_purple')
    K.sound(f, 'minecraft:block.bell.use', coffin, 2.5, 0.5)
    K.sound(f, 'minecraft:block.respawn_anchor.set_spawn', coffin, 2, 0.6)
    K.players(f).forEach(p => { if (d3(P(p), coffin) < 40) K.effect(p, 'minecraft:darkness', 50, 0) })     // the castle goes dark till the coffin bursts
    return true
  }

  // ------------------------------------------------------------------ his entrance (3.14.4), as Vihitor and Ryomen-Gyo have
  // theirs. INTRO ticks, untouchable and with his AI off, the bar filling: soul fire runs from the four wards into the
  // coffin while a heartbeat quickens and the Bride whispers (0-40), the coffin bursts under a bolt of lightning and he
  // rises out of it (40-88), the Bride's pale hands on his shoulders; then his title card and the music, a wave of cursed
  // energy, and he floats down before his coffin, channelling (88-120). Then the fight.
  let INTRO = 120
  function lerp(a, b, k) { return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k } }
  function wardPoints(f) {
    let w = C.wards === false ? [] : wardsOf(f.level, f.coffin)
    if (w.length > 0) return w.map(q => ({ x: q.x + 0.5, y: q.y + 0.7, z: q.z + 0.5 }))
    return WARD_AT.map(o => ({ x: f.coffin.x + o[0] + 0.5, y: f.coffin.y + 0.7, z: f.coffin.z + o[2] + 0.5 }))
  }
  function reveal(f) {
    K.pose(f, 'ROARING')
    try { f.boss.setCustomNameVisible(true) } catch (e) { }
    K.barShow(f, bossName(f), 'dark_purple', 'purple', BAR_SUB)
    K.title(f, NAME.toUpperCase(), 'Guardian of Road Poneglyph I' + (BOUNTY > 0 ? '  ·  Bounty ฿' + K.berries(BOUNTY) : ''), 'dark_purple', 'light_purple', '8 70 20')
    K.music(f, C.music)
  }
  function introTick(f) {
    let it = ++f.intro, cf = { x: f.coffin.x + 0.5, y: f.coffin.y + 0.6, z: f.coffin.z + 0.5 }
    K.barTick(f, Math.min(1, it / 110))
    if (it < 40) {
      // the rite answers: a bead of soul fire runs from each ward into the coffin, the wards spit flame, the lid rattles
      let k = (it % 20) / 20
      wardPoints(f).forEach(w => {
        K.part(f, 'minecraft:soul_fire_flame', lerp(w, cf, k), 0.03, 0.03, 0.03, 0, 2)
        if (it % 5 === 0) K.part(f, 'minecraft:soul_fire_flame', w, 0.1, 0.4, 0.1, 0.04, 4)
      })
      if (it % 4 === 0) K.part(f, 'minecraft:block minecraft:dark_oak_planks', cf, 0.4, 0.3, 0.4, 0.1, 4)
      if ([2, 14, 24, 31, 36, 39].indexOf(it) >= 0) K.sound(f, 'minecraft:entity.warden.heartbeat', cf, 2.5, 0.8)
      if (it % 9 === 3) K.sound(f, 'minecraft:block.chain.break', cf, 1.5, 0.6)
      if (it === 14) K.say(f, '[The Bride] "...my love...? Is it you...?"', 'gray')
    }
    if (it === 40) {
      // the coffin bursts
      K.lightning(f, cf)
      K.place(f.boss, f.top.x, f.top.y, f.top.z, 0, true)
      try { f.boss.setCustomNameVisible(true) } catch (e) { }
      K.pose(f, 'EMERGING')
      K.sound(f, 'minecraft:entity.zombie.break_wooden_door', cf, 2.5, 0.6)
      K.sound(f, 'minecraft:entity.wither.spawn', cf, 2, 1.4)
      K.sound(f, 'minecraft:block.end_portal.spawn', cf, 1.5, 1.6)
      K.part(f, 'minecraft:explosion', cf, 0.5, 0.4, 0.5, 0, 3)
      K.part(f, 'minecraft:soul', cf, 0.8, 1.2, 0.8, 0.08, 80)
      K.part(f, 'minecraft:sculk_soul', cf, 0.6, 1, 0.6, 0.12, 30)
      K.within(f, cf, 6, p => { K.away(cf, p, 0.8, 0.4); K.shake(p, 14) })
    }
    if (it > 40 && it < 88) {
      // he rises out of it in a spiral of soul fire
      let b = P(f.boss)
      for (let s = 0; s < 3; s++) {
        let a = it * 0.45 + s * 2.0943951023931953
        K.part(f, 'minecraft:soul_fire_flame', { x: b.x + Math.cos(a) * 1.4, y: b.y + (it - 40) * 0.06, z: b.z + Math.sin(a) * 1.4 }, 0.02, 0.02, 0.02, 0, 1)
      }
      if (it % 6 === 0) K.part(f, 'minecraft:soul', { x: b.x, y: b.y + 1, z: b.z }, 0.5, 0.8, 0.5, 0.02, 3)
      if (it >= 62) {
        // the Bride's pale hands on his shoulders
        let l = K.lookVec(f.boss)
        K.part(f, 'minecraft:dust 0.95 0.95 0.98 1.6', { x: b.x - l.z * 0.6 - l.x * 0.5, y: b.y + 2.5, z: b.z + l.x * 0.6 - l.z * 0.5 }, 0.12, 0.12, 0.12, 0, 3)
        K.part(f, 'minecraft:dust 0.95 0.95 0.98 1.6', { x: b.x + l.z * 0.6 - l.x * 0.5, y: b.y + 2.5, z: b.z - l.x * 0.6 - l.z * 0.5 }, 0.12, 0.12, 0.12, 0, 3)
      }
      if (it === 70) K.say(f, '[The Bride] "...don\'t go... not without me..."', 'gray')
    }
    if (it === 88) {
      reveal(f)
      K.say(f, '[' + NAME + '] "...You brought it back. The ring. Then you know what was promised - and what it costs."', 'light_purple')
      K.sound(f, 'minecraft:entity.evoker.prepare_summon', cf, 2.5, 0.6)
      K.sound(f, 'minecraft:entity.warden.roar', cf, 2, 1.6)
      K.within(f, cf, 10, p => { K.away(cf, p, 0.6, 0.3); K.status(p, 'Cursed energy pours out of the coffin', 'dark_purple') })
    }
    if (it > 88 && it <= 100) {
      // a wave of cursed energy rolls out over the floor, and he floats down before his coffin
      K.ring(f, 'minecraft:sculk_soul', { x: cf.x, y: f.coffin.y, z: cf.z }, (it - 88) * 1.1, 10 + (it - 88) * 2, 0.2)
      if (it <= 98) { let p = lerp(f.top, f.stand, (it - 88) / 10); K.place(f.boss, p.x, p.y, p.z, 0, true) }
    }
    if (it > 100 && it < INTRO && it % 3 === 0) {
      let b = P(f.boss), a = it * 0.6
      K.part(f, 'minecraft:dust_color_transition 0.55 0.2 0.9 1.6 0.3 0.85 0.25', { x: b.x + Math.cos(a) * 1.2, y: b.y + 1 + Math.sin(it * 0.3) * 0.8, z: b.z + Math.sin(a) * 1.2 }, 0.1, 0.1, 0.1, 0, 4)
    }
    if (it >= INTRO) fightOn(f)
  }
  // the fight begins: on his feet before the coffin, his AI back on (by command if need be, as Vihitor's), touchable
  function fightOn(f) {
    let wasIntro = f.intro != null && C.intro !== false
    f.intro = null
    if (!wasIntro) reveal(f)
    K.place(f.boss, f.stand.x, f.stand.y, f.stand.z, null, true)
    try { f.boss.setNoGravity(false) } catch (e) { }
    try { f.boss.setNoAi(false) } catch (e) { }
    let still = false
    try { still = !!f.boss.isNoAi() } catch (e) { }
    if (still) K.run(f, 'data merge entity ' + S.uuidOf(f.boss) + ' {NoAI:0b}')
    try { f.boss.setInvulnerable(false) } catch (e) { }
    try { f.boss.setCustomNameVisible(true) } catch (e) { }
    K.pose(f, 'STANDING')
    f.gap = f.t + 10
    K.barTick(f)
  }
  // his blows: in phase two (the Venom Demon) they wither
  function hit(f, p, amount, o) {
    let d = K.hit(f, p, amount, o)
    if (f.phase === 2) K.effect(p, 'minecraft:wither', 60, 0)
    return d
  }

  // ------------------------------------------------------------------ the Bride
  function brideSummon(f) {
    let b = P(f.boss)
    let at = { x: b.x, y: b.y + 1, z: b.z + 3 }
    let e = K.makeBody(f, ['stodd:ruined_bride', 'minecraft:vex'], at, { name: Text.white('The Bride').bold(), noGravity: true, invulnerable: true, noAi: true, scale: 3,
      data: { stodd_ruined_bride: true }, knockback: 1 })
    if (e == null) { f.brideNext = f.t + num(C.brideCooldown, 700); return }
    f.bride = { e: e, state: 'rising', t: 0, until: f.t + num(C.brideTicks, 600), cd: 40, move: null }
    try { e.setPose(K.Pose.EMERGING) } catch (x) { }
    K.title(f, 'THE BRIDE', 'The curse in the coffin answers the ring', 'white')
    K.say(f, '[The Bride] "MY LOVE... WHO HURT YOU? WHO? WHO?"', 'white')
    K.sound(f, 'minecraft:entity.ghast.scream', at, 3, 0.5)
    K.sound(f, 'minecraft:entity.warden.emerge', at, 3, 0.8)
  }
  function brideGone(f, quiet) {
    let br = f.bride
    if (br == null) return
    if (br.e != null) { try { br.e.discard() } catch (e) { } }
    f.bride = null
    f.brideNext = f.t + num(C.brideCooldown, 700)
    if (!quiet) K.say(f, '[' + NAME + '] "Rest, my love. Not yet."', 'light_purple')
  }
  function brideTick(f) {
    let br = f.bride
    if (br == null) {
      if (f.phase === 2 && f.t >= f.brideNext) brideSummon(f)
      return
    }
    if (br.e == null || !br.e.isAlive()) { brideGone(f, true); return }
    br.t++
    if (br.state === 'rising') { if (br.t >= 40) { br.state = 'out'; try { br.e.setPose(K.Pose.STANDING) } catch (e) { } } return }
    if (br.state === 'leaving') { if (br.t >= br.leaveAt + 30) brideGone(f); return }
    if (f.t >= br.until) { br.state = 'leaving'; br.leaveAt = br.t; try { br.e.setPose(K.Pose.CROUCHING) } catch (e) { } K.say(f, '[The Bride] "...don\'t leave me..."', 'gray'); return }
    // she drifts toward her target, a little above the ground
    let ps = players(f), me = P(br.e)
    if (br.target == null || !K.alive(br.target) || br.t % 60 === 0) br.target = K.nearest(ps, me)
    let goal = br.target != null ? P(br.target) : P(f.boss)
    let dx = goal.x - me.x, dz = goal.z - me.z, d = Math.sqrt(dx * dx + dz * dz) || 1
    let step = br.move != null ? 0 : Math.min(0.32, Math.max(0, d - 4) * 0.1)
    let gy = K.ground(f.level, me.x, me.z, f.c.y) + 0.8
    K.place(br.e, me.x + dx / d * step, me.y + (gy - me.y) * 0.15, me.z + dz / d * step, null, true)
    K.faceYaw(br.e, Math.atan2(-dx, dz) * 180 / 3.141592653589793)
    if (br.t % 10 === 0) K.part(f, 'minecraft:soul', { x: me.x, y: me.y + 2, z: me.z }, 1.2, 2, 1.2, 0.01, 4)
    // her moves
    if (br.move != null) {
      let m = br.move
      m.t++
      if (m.k === 'claw' && m.t === 10) {
        let b2 = P(br.e), l = K.lookVec(br.e)
        K.within(f, { x: b2.x + l.x * 3, y: b2.y, z: b2.z + l.z * 3 }, 4.5, p => { hit(f, p, 10); K.away(b2, p, 0.9, 0.4) })
        K.part(f, 'minecraft:sweep_attack', { x: b2.x + l.x * 3, y: b2.y + 2, z: b2.z + l.z * 3 }, 1.5, 0.6, 1.5, 0, 6)
        K.sound(f, 'minecraft:entity.ravager.attack', b2, 2, 1.3)
      }
      if (m.k === 'grab') {
        if (m.t === 14 && K.alive(m.p) && d3(P(m.p), P(br.e)) < 9) { m.held = true; K.status(m.p, 'The Bride has you.', 'white') }
        if (m.held && m.t > 14 && m.t < 34 && K.alive(m.p)) { let b2 = P(br.e); K.place(m.p, b2.x, b2.y + 3.5, b2.z - 1.5, null, true) }
        if (m.held && m.t === 34 && K.alive(m.p)) { hit(f, m.p, 14); K.push(m.p, 0, -1.4, 0); K.sound(f, 'minecraft:entity.generic.big_fall', P(m.p), 2, 0.6) }
      }
      if (m.k === 'wail' && m.t === 12) {
        K.within(f, P(br.e), 14, p => { hit(f, p, 6, { armorless: true }); K.effect(p, 'minecraft:darkness', 80, 0); K.effect(p, 'minecraft:weakness', 80, 0) })
        K.sound(f, 'minecraft:entity.ghast.hurt', P(br.e), 3, 0.4)
        K.part(f, 'minecraft:sonic_boom', P(br.e), 0, 2, 0, 0, 1)
      }
      if (m.k === 'slam' && m.t === 16) {
        let at = m.at
        K.within(f, at, 4.5, p => { hit(f, p, 16); K.away(at, p, 0.8, 0.8) })
        K.part(f, 'minecraft:explosion', at, 1, 0.2, 1, 0, 4)
        K.sound(f, 'minecraft:entity.generic.explode', at, 2, 0.8)
      }
      if (m.t >= (m.k === 'grab' ? 40 : 24)) { br.move = null; br.cd = 30; try { br.e.setPose(K.Pose.STANDING) } catch (e) { } }
      return
    }
    if (--br.cd > 0 || br.target == null) return
    let dt = d3(P(br.target), P(br.e)), r = Math.random()
    let mv = dt < 6 ? (r < 0.6 ? 'claw' : 'grab') : (dt < 12 ? (r < 0.4 ? 'grab' : (r < 0.7 ? 'slam' : 'wail')) : (r < 0.5 ? 'wail' : 'slam'))
    br.move = { k: mv, t: 0, p: br.target, at: P(br.target) }
    if (mv === 'claw') { try { br.e.swing(K.InteractionHand.MAIN_HAND) } catch (e) { } }
    if (mv === 'grab') { try { br.e.setPose(K.Pose.USING_TONGUE) } catch (e) { } }
    if (mv === 'wail') { try { br.e.setPose(K.Pose.ROARING) } catch (e) { } K.say(f, '[The Bride] "AAAAAAAAAH!"', 'white') }
    if (mv === 'slam') { try { br.e.setPose(K.Pose.LONG_JUMPING) } catch (e) { } K.part(f, 'minecraft:dust 0.9 0.9 0.95 2', br.move.at, 1.5, 0.1, 1.5, 0, 30) }
  }

  // ------------------------------------------------------------------ 4.0: the mods' own powers
  // Jujutsu Craft: Yuta Okkotsu's technique, cast the way that mod's own mobs cast it (55_boss_powers.js): 504 a cursed-
  // energy strike, 507 Thin Ice Breaker, 510 Rika, 515 Pure Love (only with Rika out), 520 Authentic Mutual Love - his
  // domain. True Prime Piece: the Doku Doku no Mi's own sounds, particles, poison effect and venom projectiles, found by
  // name. Without either mod (or jjk / tppVenom false in his tuning) he draws his own versions, as before.
  let BP = S.bossPowers
  let JJ = BP ? BP.jjk : null, TPP = BP ? BP.tpp : null
  function jjkOn() { return C.jjk !== false && JJ != null && JJ.on() }
  function tppOn() { return C.tppVenom !== false && TPP != null && TPP.on() }
  // 4.0.5: the Doku Doku no Mi's own moves (tppRealMoves), run as a player with the fruit runs them, aimed at the chest of
  // whoever he means (55_boss_powers.js, TPP.move); false when they cannot run, and his 4.0 drawing is used
  function dokuReal() { return tppOn() && C.tppRealMoves !== false }
  function realMove(f, name, at) {
    if (!dokuReal() || f.boss == null) return false
    return TPP.move(f.boss, name, at == null ? null : { x: at.x, y: at.y + 1.2, z: at.z })
  }
  // the Doku Doku no Mi's own look (True Prime Piece's Photon effects on whoever it lands on), or nothing more than STODD's drawing
  function venomFx(f, e, g, oy) { if (tppOn() && e != null) TPP.fx(f.server, e, g || 'venom', oy == null ? 1 : oy) }
  function venomSound(f, g, alt, at, vol, pitch) { K.sound(f, tppOn() ? TPP.sound(g, TPP.sound('venom', alt)) : alt, at, vol, pitch) }
  // the fruit's poison mark (its Doku-poisoned effect, which only shows) on top of the vanilla poison that does the harm
  function venomOn(p, ticks) { if (tppOn()) TPP.effect(p, 'dokupoisoned', ticks, 0) }
  // what his Jujutsu Craft techniques bring out (their entities, OWNER_UUID = him), and STODD's hit on whoever they catch
  let JJK_KINDS = {
    'jujutsucraft:entity_crack': { kind: 'ice', r: 3.2, once: true, raw: 9 },
    'jujutsucraft:rika': { kind: 'rika' }, 'jujutsucraft:rika_2': { kind: 'rika' }
  }
  function jjkTick(f) {
    if (!jjkOn() || f.boss == null) return
    JJ.track(f, f.boss, JJK_KINDS, players(f), (kind, p) => {
      let T = null
      Object.keys(JJK_KINDS).forEach(k => { if (JJK_KINDS[k].kind === kind) T = JJK_KINDS[k] })
      if (T && T.raw) hit(f, p, T.raw)
    }, num(C.arenaRadius, 32) + 24)
  }
  function rikaOut(f) { return jjkOn() && JJ.seen(f, 'rika', f.t - 40) }
  // a move that casts a technique: did it run? (its entity came out, or Jujutsu Craft's own cooldown is on him)
  function ranJJK(f, m, kind) {
    if (kind != null && JJ.seen(f, kind, m.t0)) return true
    return ['jujutsucraft:cooldown_time_combat', 'jujutsucraft:cooldown_time'].some(id => { let e = K.effectOf(id); try { return e != null && f.boss.hasEffect(e) } catch (x) { return false } })
  }
  function okkotsu(f, m, n, target) {
    if (!jjkOn()) return false
    if (!JJ.cast(f, f.boss, n, target)) return false
    m.jjk = true
    m.t0 = f.t
    return true
  }

  // ---------------------------------------------------------------- Authentic Mutual Love (his domain), 4.0
  // Jujutsu Craft's own domain when it is there (520: its barrier, its swords in the earth); his own drawing otherwise.
  // While it stands, every domainEvery ticks its sure hit lands on everyone inside: a copied technique - a Dismantle cut, a
  // Cursed Speech "STOP", a crush of Blue - picked at random. A domain of your own holds it off; Simple Domain or Falling
  // Blossom Emotion blunt it. Conqueror's Haki judges it at domainLevel (25_domain_clash.js).
  function domainUp(f) {
    if (f.dom == null || f.boss == null || f.dom.held) return false
    if (f.dom.broken > f.t || f.dom.until <= f.t) return false
    // 4.0.6: while Jujutsu Craft's barrier is still rising (about 65 ticks, JJ.domainOpenTicks) it counts as standing
    return f.dom.jjk ? JJ.domainUp(f.boss) || (!f.dom.opened && f.t - f.dom.t < num(f.dom.grace, 60)) : true
  }
  function domainCentre(f) { return f.dom && f.dom.jjk && JJ.domainUp(f.boss) ? JJ.domainCentre(f.boss) : (f.dom ? f.dom.c : P(f.boss)) }
  function domainClose(f) {
    if (f.dom == null) return
    if (f.dom.jjk && f.boss != null) JJ.closeDomain(f, f.boss)
    f.dom.until = 0
  }
  function domainTick(f) {
    let d = f.dom
    if (d == null || f.boss == null) return
    if (d.held) return
    if (d.until <= f.t) { if (!d.closed) { d.closed = true; domainClose(f); K.say(f, '[' + NAME + '] The swords sink back into the earth.', 'gray') } return }
    if (d.broken > f.t) return
    // 4.0.6: Jujutsu Craft's own domain: his time runs from when its barrier stands, and no sure hit before it does
    if (d.jjk) {
      if (!JJ.domainUp(f.boss)) return
      if (!d.opened) { d.opened = true; d.t = f.t; d.until = Math.max(d.until, f.t + num(d.span, num(C.domainTicks, 400))) }
    }
    let c = domainCentre(f), r = num(C.domainRadius, 26)
    if (!d.jjk && f.t % 10 === 0) {
      // his own drawing: a field of swords and crosses, pale light falling
      for (let i = 0; i < 18; i++) {
        let a = Math.random() * 6.283185307179586, q = Math.sqrt(Math.random()) * r
        K.part(f, 'minecraft:end_rod', { x: c.x + Math.cos(a) * q, y: c.y + 0.3, z: c.z + Math.sin(a) * q }, 0.02, 0.6, 0.02, 0, 2)
      }
      K.ring(f, 'minecraft:dust 0.95 0.95 1 2', c, r, 40, 0.5)
    }
    let every = Math.max(30, num(C.domainEvery, 70))
    if ((f.t - d.t) % every !== every - 1) return
    let kinds = ['dismantle', 'speech', 'blue']
    K.within(f, c, r, p => {
      if (K.alive(p) && hasFx(p, 'jujutsucraft:domain_expansion')) { K.status(p, 'Your domain holds his sure hit back', 'gold'); return }
      let blunt = hasFx(p, 'jujutsucraft:simple_domain') || hasFx(p, 'jujutsucraft:falling_blossom_emotion')
      let k = K.pick(kinds), q = P(p), dmg = num(C.domainDamage, 7) * (blunt ? 0.35 : 1)
      if (k === 'dismantle') { K.part(f, 'minecraft:sweep_attack', { x: q.x, y: q.y + 1, z: q.z }, 0.5, 0.6, 0.5, 0, 4); K.sound(f, 'minecraft:entity.player.attack.sweep', q, 1.2, 1.4); hit(f, p, dmg, { armorless: true }) }
      if (k === 'speech') { K.effect(p, 'minecraft:slowness', 30, 9); K.effect(p, 'minecraft:jump_boost', 30, 250); S.run(f.server, 'title ' + p.username + ' actionbar ' + JSON.stringify({ text: '"STOP."', color: 'dark_purple', bold: true })); hit(f, p, dmg * 0.6, { armorless: true }) }
      if (k === 'blue') { K.toward(c, p, 0.8, 0.2); K.part(f, 'minecraft:dust 0.2 0.4 1 2', { x: q.x, y: q.y + 1, z: q.z }, 0.4, 0.6, 0.4, 0, 12); hit(f, p, dmg * 0.8, { armorless: true }) }
      if (blunt) K.status(p, 'Your Simple Domain blunts the sure hit', 'aqua')
    })
  }
  function hasFx(p, id) { let e = K.effectOf(id); try { return e != null && p.hasEffect(e) } catch (x) { return false } }
  function domainShatter(f) {
    if (f.dom == null) return
    domainClose(f)
    f.dom.held = false
    f.dom.broken = f.t + Math.max(100, num(C.domainBreakTicks, 600))
    f.cd.domain = Math.max(f.cd.domain || 0, f.dom.broken)
    let b = P(f.boss)
    K.sound(f, 'minecraft:block.glass.break', b, 3, 0.6)
    K.part(f, 'minecraft:end_rod', { x: b.x, y: b.y + 3, z: b.z }, 4, 3, 4, 0.2, 80)
    K.effect(f.boss, 'minecraft:slowness', 60, 3)
    K.say(f, '[' + NAME + '] "No... not again. Don\'t take her from me again!"', 'light_purple')
  }
  function domainHold(f, on, outcome) {
    if (f.dom == null) return
    if (on) {
      f.dom.left = Math.max(40, f.dom.until - f.t)
      domainClose(f)
      f.dom.held = true
      K.say(f, '[' + NAME + '] "You would test your will against our love? Then come."', 'light_purple')
      return
    }
    f.dom.held = false
    if (outcome === 'won' && f.boss != null && fight === f) {
      f.dom.t = f.t
      f.dom.until = f.t + f.dom.left
      f.dom.closed = false
      f.dom.opened = false          // 4.0.6: its barrier rises again (and then has its time left)
      f.dom.span = f.dom.left
      f.dom.grace = JJ.domainOpenTicks(f.level) + 40
      if (f.dom.jjk && !JJ.cast(f, f.boss, 520, K.nearest(players(f), P(f.boss)))) f.dom.jjk = false
    }
  }
  if (S.registerDomain) {
    S.registerDomain(function (user, range) {
      let f = fight
      if (f == null || f.boss == null || f.dom == null) return []
      if (!domainUp(f) && f.dom.held !== true) return []
      let u = P(user)
      if (d3(u, P(f.boss)) > range && d3(u, domainCentre(f)) > num(C.domainRadius, 26) + 4) return []
      let body = f.boss, dom = f.dom
      return [{
        e: body, level: Math.round(num(C.domainLevel, 12)), name: 'Authentic Mutual Love',
        active: () => fight === f && f.boss === body && f.dom === dom && (domainUp(f) || dom.held === true),
        cancel: () => { if (fight === f) domainShatter(f) },
        hold: (on, outcome) => { if (fight === f) domainHold(f, on, outcome) }
      }]
    })
  }
  function jjkMoves() {
    return {
      // Thin Ice Breaker: a cursed-energy blow that splits the floor towards you
      ice: { phases: [1, 2], cd: 140, weight: 3, when: f => jjkOn() || C.jjkFallback !== false,
        start: (f, m) => {
          m.p = K.nearest(players(f).filter(p => d3(P(p), P(f.boss)) < 14), P(f.boss)); if (m.p == null) return false
          K.pose(f, 'CROUCHING'); K.face(f.boss, P(m.p))
          K.say(f, '[' + NAME + '] "Thin Ice Breaker."', 'light_purple')
          okkotsu(f, m, 507, m.p)
        },
        tick: (f, m) => {
          if (m.jjk) {
            if (m.t >= 40 && !ranJJK(f, m, 'ice')) { JJ.stop(f, f.boss); m.jjk = false; m.t = 0; return false }
            return m.t >= 50 || (m.t >= 20 && !JJ.casting(f.boss))
          }
          // his own: the floor cracks in a line towards you
          if (m.t === 8 && K.alive(m.p)) {
            let b = P(f.boss), q = P(m.p)
            K.line(b, q, 1, a => { K.part(f, 'minecraft:block minecraft:packed_ice', { x: a.x, y: a.y + 0.2, z: a.z }, 0.3, 0.1, 0.3, 0.1, 4) })
            K.sound(f, 'minecraft:block.glass.break', q, 2, 0.6)
            players(f).forEach(p => { if (K.segDist(b, q, P(p)).d < 1.8) { hit(f, p, 10); K.push(p, 0, 0.6, 0) } })
          }
          return m.t >= 16
        } },
      // a strike wrapped in cursed energy (Jujutsu Craft's own when it runs)
      strike: { phases: [1, 2], cd: 90, weight: 3, when: f => players(f).some(p => d3(P(p), P(f.boss)) < 5),
        start: (f, m) => { m.p = K.nearest(players(f), P(f.boss)); if (m.p == null) return false; K.face(f.boss, P(m.p)); okkotsu(f, m, 504, m.p) },
        tick: (f, m) => {
          if (m.t < 10 && K.alive(m.p)) K.face(f.boss, P(m.p))
          if (m.t === 12 && !(m.jjk && ranJJK(f, m, null)) && K.alive(m.p) && d3(P(m.p), P(f.boss)) < 5) {
            if (m.jjk) JJ.stop(f, f.boss)
            K.swing(f); hit(f, m.p, 11)
            K.part(f, 'minecraft:dust 0.2 0.5 1 1.6', P(m.p), 0.4, 0.8, 0.4, 0, 16)
            K.sound(f, 'minecraft:entity.player.attack.strong', P(f.boss), 2, 0.8)
          }
          return m.t >= 18
        } },
      // Rika (Jujutsu Craft): the curse herself, as that mod makes her; between the Bride's appearances
      rika: { phases: [2], cd: 900, weight: 3, when: f => jjkOn() && !brideOut(f) && !rikaOut(f),
        start: (f, m) => {
          if (!okkotsu(f, m, 510, K.nearest(players(f), P(f.boss)))) return false
          K.pose(f, 'ROARING')
          K.say(f, '[' + NAME + '] "Rika... come out. Just for a little while."', 'white')
          K.sound(f, 'minecraft:entity.warden.emerge', P(f.boss), 2, 1.2)
        },
        tick: (f, m) => m.t >= 60 || (m.t >= 20 && JJ.seen(f, 'rika', m.t0)) },
      // Pure Love: with Rika (Jujutsu Craft's beam) or the Bride beside him, a beam of cursed energy that no armour stops
      purelove: { phases: [2], cd: 600, weight: 3, when: f => brideOut(f) || rikaOut(f),
        start: (f, m) => {
          m.p = K.farthest(players(f), P(f.boss)); if (m.p == null) return false
          K.pose(f, 'ROARING')
          K.title(f, 'PURE LOVE', 'He and his curse, together', 'light_purple', 'white', '4 30 10')
          K.say(f, '[' + NAME + '] "I love you, Rika."', 'light_purple')
          m.mod = rikaOut(f) && okkotsu(f, m, 515, m.p)
        },
        tick: (f, m) => {
          let b = P(f.boss)
          if (m.t < 30) { if (K.alive(m.p)) K.face(f.boss, P(m.p)); if (m.t % 3 === 0) K.part(f, 'minecraft:dust 0.95 0.9 1 2.4', { x: b.x, y: b.y + 2, z: b.z }, 0.6, 0.6, 0.6, 0, 10) }
          if (m.t === 30 && K.alive(m.p)) {
            let q = P(m.p), dx = q.x - b.x, dz = q.z - b.z, L = Math.sqrt(dx * dx + dz * dz) || 1
            let to = { x: b.x + dx / L * 30, y: q.y, z: b.z + dz / L * 30 }
            K.line({ x: b.x, y: b.y + 1.6, z: b.z }, { x: to.x, y: to.y + 1, z: to.z }, 0.5, a => { K.part(f, 'minecraft:end_rod', a, 0.15, 0.15, 0.15, 0.01, 2); K.part(f, 'minecraft:dust 1 0.85 1 2.5', a, 0.3, 0.3, 0.3, 0, 2) })
            K.sound(f, 'minecraft:entity.warden.sonic_boom', b, 3, 0.7)
            // with Jujutsu Craft's own beam out, his drawing only lights it (half the blow)
            players(f).forEach(p => { if (K.segDist({ x: b.x, y: b.y, z: b.z }, to, P(p)).d < 2.2) { hit(f, p, (m.mod ? 0.5 : 1) * num(C.pureLoveDamage, 26), { armorless: true }); K.away(b, p, 1.2, 0.5) } })
          }
          return m.t >= 40
        } },
      // DOMAIN EXPANSION: Authentic Mutual Love
      domain: { phases: [2], cd: 1100, weight: 4, when: f => C.domain !== false && (f.dom == null || (f.dom.until <= f.t && f.dom.broken <= f.t && !f.dom.held)),
        start: (f, m) => {
          if (players(f).length === 0) return false
          K.pose(f, 'CROAKING')
          K.say(f, '[' + NAME + '] *his hands meet*', 'gray')
          m.jj = jjkOn() && JJ.cast(f, f.boss, 520, K.nearest(players(f), P(f.boss)))
          m.open = m.jj ? JJ.domainOpenTicks(f.level) : 0      // 4.0.6: how long its barrier takes to rise
        },
        tick: (f, m) => {
          if (m.t === 10) K.title(f, 'DOMAIN EXPANSION', 'Authentic Mutual Love', 'light_purple', 'white', '5 50 15')
          if (m.t === 20) {
            f.dom = { t: f.t, until: f.t + num(C.domainTicks, 400), c: P(f.boss), jjk: !!m.jj, broken: 0, held: false, closed: false,
              grace: (m.open || 65) + 40 - 20 }
            K.sound(f, 'minecraft:block.bell.resonate', P(f.boss), 3, 0.6)
            K.within(f, P(f.boss), num(C.domainRadius, 26), p => K.status(p, 'His domain: a field of swords. Every one a technique he copied.', 'light_purple'))
          }
          // Jujutsu Craft's barrier did not go up (4.0.6: judged once it has had time to rise): his own drawing of it instead
          let judge = Math.max(120, (m.open || 65) + 40)
          if (m.t === judge && f.dom && f.dom.jjk && !JJ.domainUp(f.boss)) { f.dom.jjk = false; f.dom.opened = true; JJ.stop(f, f.boss); console.warn('[STODD] The Ruined Sorcerer: Jujutsu Craft\'s Authentic Mutual Love did not open; drawing his own') }
          return m.t >= (m.jj ? judge : 24)
        } },
      // VENOM DEMON: HELL'S JUDGEMENT (Doku Doku no Mi) - a wave of venom the shape of a demon's hand rolls over the floor
      judgement: { phases: [2], cd: 420, weight: 2, when: f => players(f).length > 0,
        start: (f, m) => {
          m.p = K.nearest(players(f), P(f.boss)); if (m.p == null) return false
          K.pose(f, 'ROARING'); K.face(f.boss, P(m.p))
          K.title(f, 'VENOM DEMON', 'Hell\'s Judgement', 'dark_green', 'green', '4 30 10')
          venomSound(f, 'demon', 'minecraft:entity.ravager.roar', P(f.boss), 2.5, 0.6)
        },
        tick: (f, m) => {
          let b = P(f.boss)
          // 4.0.5: True Prime Piece's own Venom Demon (its demon of venom, its cloud) when it runs; his wave is the blow
          if (m.t === 2) m.real = K.alive(m.p) && realMove(f, 'Venomskill5', P(m.p))
          if (m.t < 20 && m.t % 2 === 0 && !m.real) K.part(f, 'minecraft:dust 0.35 0.75 0.2 3', { x: b.x, y: b.y + 2.5, z: b.z }, 1.2, 1.5, 1.2, 0, 16)
          if (m.t === 2 && !m.real) { venomFx(f, f.boss, 'demon', 1); venomFx(f, f.boss, 'redcloud', 0) }
          if (m.t >= 20 && m.t <= 36 && m.t % 2 === 0) {
            let l = K.lookVec(f.boss), d = (m.t - 18) * 1.4
            let at = { x: b.x + l.x * d, y: b.y, z: b.z + l.z * d }
            if (!m.real) for (let s = -3; s <= 3; s++) K.part(f, 'minecraft:dust 0.3 0.85 0.25 2.8', { x: at.x + l.z * s, y: at.y + 0.8, z: at.z - l.x * s }, 0.3, 0.6, 0.3, 0, 3)
            K.within(f, at, 3.6, p => { if (!m.hit) m.hit = {}; if (m.hit[p.username]) return; m.hit[p.username] = true; hit(f, p, 14); K.effect(p, 'minecraft:poison', 120, 2); venomOn(p, 120); venomFx(f, p, 'bigsplash', 0); K.away(b, p, 0.9, 0.4) })
            if (m.t % 6 === 0) venomSound(f, 'venom', 'minecraft:entity.slime.squish', at, 2, 0.5)
          }
          return m.t >= 40
        } }
    }
  }

  // ------------------------------------------------------------------ his moves
  function shadowBolt(f, p, dmg) {
    let b = P(f.boss), q = P(p)
    K.bolt(f, { at: { x: b.x, y: b.y + 2.2, z: b.z }, target: p, speed: 0.85, life: 50, r: 1.2, trail: 'minecraft:dust 0.55 0.2 0.9 1.8', trailN: 5, spread: 0.15,
      tick: bb => { if (bb.t % 3 === 0) K.part(f, 'minecraft:soul_fire_flame', bb.at, 0.1, 0.1, 0.1, 0.01, 1) },
      onHit: pl => { hit(f, pl, dmg); K.effect(pl, 'minecraft:wither', 40, 0); K.part(f, 'minecraft:witch', P(pl), 0.4, 0.8, 0.4, 0, 12) } })
  }
  // quiet (4.0.5): True Prime Piece's own Hydra is striking - his head is only the blow, unseen
  function hydraHead(f, p, delay, quiet) {
    let b = P(f.boss)
    K.bolt(f, { at: { x: b.x + (Math.random() - 0.5) * 2, y: b.y + 3, z: b.z + (Math.random() - 0.5) * 2 }, target: p, speed: quiet ? 0.9 : 0.55, life: 70, r: 1.5,
      trail: quiet ? null : 'minecraft:dust 0.3 0.85 0.25 2.6', trailN: 7, spread: 0.3,
      tick: bb => { if (!quiet && bb.t % 4 === 0) K.part(f, 'minecraft:item_slime', bb.at, 0.3, 0.3, 0.3, 0.05, 3) },
      onHit: pl => { hit(f, pl, 9); K.effect(pl, 'minecraft:poison', 100, 1); venomOn(pl, 100); if (!quiet) { K.part(f, 'minecraft:dust 0.3 0.85 0.25 3', P(pl), 0.6, 1, 0.6, 0, 30); venomFx(f, pl, 'venom', 1); venomSound(f, 'hydra', 'minecraft:entity.slime.squish', P(pl), 2, 0.6) } } })
  }
  function cloudAt(f, at, r, dur) {
    K.run(f, 'summon minecraft:area_effect_cloud ' + K.f1(at.x) + ' ' + K.f1(at.y + 0.2) + ' ' + K.f1(at.z) + ' {Radius:' + r + 'f,Duration:' + dur + ',RadiusPerTick:0f,WaitTime:5,Potion:"minecraft:strong_poison",Particle:"minecraft:item_slime",Tags:["' + DEAD + '"]}')
  }
  // quiet (4.0.5): True Prime Piece's own Chloro Ball is flying - his is only the blow and the poison where it lands
  function chloro(f, p, quiet) {
    let b = P(f.boss), q = P(p)
    K.bolt(f, { at: { x: b.x, y: b.y + 2.5, z: b.z }, to: { x: q.x, y: q.y, z: q.z }, speed: 0.65, life: Math.max(8, Math.round(d3(b, q) / 0.65)) + 2, r: 1, arc: 0.4,
      trail: quiet ? null : 'minecraft:dust 0.4 0.9 0.3 2.5', trailN: 6, spread: 0.2,
      onEnd: at => { let g = { x: at.x, y: q.y, z: at.z }; if (!quiet) { cloudAt(f, g, 3.2, 140); venomSound(f, 'chloro', 'minecraft:entity.slime.jump', g, 2, 0.5) } K.within(f, g, 2.5, pl => { hit(f, pl, 4); K.effect(pl, 'minecraft:poison', 80, 1); venomOn(pl, 80); if (!quiet) venomFx(f, pl, 'cloud', 0) }) } })
  }
  function fangsAt(f, from, to, n) {
    let own = K.uuidInts(S.uuidOf(f.boss))
    let dx = to.x - from.x, dz = to.z - from.z, d = Math.sqrt(dx * dx + dz * dz) || 1
    for (let i = 1; i <= n; i++) {
      let x = from.x + dx / d * i * 1.25, z = from.z + dz / d * i * 1.25, y = K.ground(f.level, x, z, to.y)
      K.run(f, 'summon minecraft:evoker_fangs ' + K.f1(x) + ' ' + K.f1(y) + ' ' + K.f1(z) + ' {Warmup:' + (i * 2) + (own ? ',Owner:' + own : '') + '}')
    }
  }
  function blinkBehind(f, p) {
    let q = P(p), y = Number(p.getYRot()) * 3.141592653589793 / 180
    let to = { x: q.x + Math.sin(y) * 2.5, y: q.y, z: q.z - Math.cos(y) * 2.5 }
    K.part(f, 'minecraft:large_smoke', P(f.boss), 0.4, 1, 0.4, 0.02, 20)
    K.place(f.boss, to.x, to.y, to.z, null, true)
    K.part(f, 'minecraft:large_smoke', to, 0.4, 1, 0.4, 0.02, 20)
    K.face(f.boss, q)
    K.sound(f, 'minecraft:entity.enderman.teleport', to, 2, 0.6)
  }
  function bestRecent(f) {
    let best = null
    f.recent = f.recent.filter(r => f.t - r.t <= 300)
    f.recent.forEach(r => { if (best == null || r.amount > best.amount) best = r })
    return best
  }
  let MOVES = {
    bolts: { phases: [1, 2], cd: 90, weight: 4, start: (f, m) => { if (players(f).length === 0) return false; K.pose(f, 'USING_TONGUE') },
      tick: (f, m) => {
        if (m.t === 8) { let ps = players(f); if (ps.length === 0) return true; for (let i = 0; i < (f.phase === 2 ? 5 : 3); i++) shadowBolt(f, ps[i % ps.length], 7); K.sound(f, 'minecraft:entity.evoker.cast_spell', P(f.boss), 2, 0.8) }
        return m.t >= 18
      } },
    fangs: { phases: [1, 2], cd: 120, weight: 3, start: (f, m) => { if (players(f).length === 0) return false; K.pose(f, 'USING_TONGUE'); K.sound(f, 'minecraft:entity.evoker.prepare_attack', P(f.boss), 2, 0.6) },
      tick: (f, m) => {
        if (m.t === 10) { players(f).slice(0, f.phase === 2 ? 3 : 2).forEach(p => fangsAt(f, P(f.boss), P(p), 12)); K.say(f, '[' + NAME + '] "Grasp of the Grave."', 'dark_purple') }
        return m.t >= 20
      } },
    hydra: { phases: [1, 2], cd: 200, weight: 3, start: (f, m) => { if (players(f).length === 0) return false; K.pose(f, 'ROARING'); K.say(f, '[' + NAME + '] "Venom... Hydra."', 'green'); K.sound(f, 'minecraft:entity.ender_dragon.growl', P(f.boss), 1.5, 1.6) },
      tick: (f, m) => {
        if (m.t < 20 && m.t % 3 === 0 && !m.real) K.part(f, 'minecraft:dust 0.3 0.85 0.25 2', P(f.boss), 1, 2, 1, 0, 14)
        // 4.0.5: True Prime Piece's own Venom Hydra rises from his back and strikes at the nearest of you
        if (m.t === 8) { let n = K.nearest(players(f), P(f.boss)); if (n != null) m.real = realMove(f, 'Venomskill4', P(n)) }
        if (m.t === 20) { let ps = players(f); if (ps.length === 0) return true; for (let i = 0; i < Math.min(3 + (f.phase === 2 ? 1 : 0), Math.max(2, ps.length + 1)); i++) hydraHead(f, ps[i % ps.length], 0, !!m.real) }
        return m.t >= (m.real ? 40 : 30)
      } },
    chloro: { phases: [1, 2], cd: 140, weight: 3, start: (f, m) => { if (players(f).length === 0) return false; K.pose(f, 'USING_TONGUE'); K.say(f, '[' + NAME + '] "Chloro Ball."', 'green') },
      tick: (f, m) => {
        if (m.t === 8) {
          let ps = players(f); if (ps.length === 0) return true
          // 4.0.5: True Prime Piece's own Chloro Ball, one at each of you he throws at
          for (let i = 0; i < (f.phase === 2 ? 4 : 2); i++) { let p = ps[i % ps.length]; chloro(f, p, realMove(f, 'Venomskill2', P(p))) }
        }
        return m.t >= 16
      } },
    raise: { phases: [1, 2], cd: 420, weight: 2, when: f => deadNear(f) < num(C.minions, 6), start: (f, m) => { K.pose(f, 'DIGGING'); K.say(f, '[' + NAME + '] "Rise. You swore to serve this house."', 'dark_aqua') },
      tick: (f, m) => {
        if (m.t === 24) {
          let b = P(f.boss), n = Math.min(num(C.minions, 6) - deadNear(f), 2 + Math.floor(players(f).length / 2))
          for (let i = 0; i < n; i++) { let a = i * 2.4, at = { x: b.x + Math.cos(a) * 4, y: b.y, z: b.z + Math.sin(a) * 4 }; K.part(f, 'minecraft:soul', at, 0.4, 0.6, 0.4, 0.02, 10); summonDead(f, i % 3 === 2 ? 'minecraft:wither_skeleton' : 'minecraft:skeleton', at) }
          K.sound(f, 'minecraft:entity.zombie_villager.converted', b, 2, 0.6)
        }
        return m.t >= 32
      } },
    step: { phases: [1, 2], cd: 110, weight: 3, start: (f, m) => { m.p = K.pick(players(f)); if (m.p == null) return false; K.pose(f, 'SPIN_ATTACK') },
      tick: (f, m) => {
        if (m.t === 6 && K.alive(m.p)) blinkBehind(f, m.p)
        if (m.t === 10 && K.alive(m.p)) { K.swing(f); if (d3(P(m.p), P(f.boss)) < 4.5) hit(f, m.p, 9); K.sound(f, 'minecraft:entity.player.attack.sweep', P(f.boss), 2, 1.2) }
        return m.t >= 14
      } },
    drain: { phases: [1, 2], cd: 180, weight: 2, start: (f, m) => { m.p = K.nearest(players(f).filter(p => d3(P(p), P(f.boss)) < 13), P(f.boss)); if (m.p == null) return false; K.pose(f, 'SNIFFING'); K.say(f, '[' + NAME + '] "Give me a little of it. Your life."', 'dark_purple') },
      tick: (f, m) => {
        if (!K.alive(m.p) || d3(P(m.p), P(f.boss)) > 15) return true
        K.face(f.boss, P(m.p))
        let b = P(f.boss), q = P(m.p)
        if (m.t % 2 === 0) K.line({ x: b.x, y: b.y + 1.8, z: b.z }, { x: q.x, y: q.y + 1, z: q.z }, 0.8, a => K.part(f, 'minecraft:dust 0.75 0.1 0.25 1.2', a, 0.05, 0.05, 0.05, 0, 1))
        if (m.t % 10 === 0) { let d = hit(f, m.p, 3, { armorless: true }); try { f.boss.heal(d * 2) } catch (e) { } }
        return m.t >= 40
      } },
    lunge: { phases: [1, 2], cd: 80, weight: 3, start: (f, m) => { m.p = K.nearest(players(f), P(f.boss)); if (m.p == null || d3(P(m.p), P(f.boss)) > 9) return false; K.pose(f, 'LONG_JUMPING'); K.face(f.boss, P(m.p)) },
      tick: (f, m) => {
        if (m.t === 6 && K.alive(m.p)) {
          let b = P(f.boss), q = P(m.p), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz) || 1
          K.place(f.boss, q.x - dx / d * 1.5, q.y, q.z - dz / d * 1.5, null, true)
          K.line(b, q, 1, a => K.part(f, 'minecraft:dust 0.6 0.4 0.9 1.4', { x: a.x, y: a.y + 1.2, z: a.z }, 0.1, 0.1, 0.1, 0, 2))
          K.swing(f); hit(f, m.p, 10); K.sound(f, 'minecraft:entity.player.attack.strong', q, 2, 1.1)
        }
        return m.t >= 14
      } },
    speech: { phases: [1, 2], cd: 360, weight: 2, start: (f, m) => { if (!players(f).some(p => d3(P(p), P(f.boss)) < 20)) return false; K.pose(f, 'CROAKING') },
      tick: (f, m) => {
        let b = P(f.boss)
        if (m.t === 4) {
          K.within(f, b, 20, p => {
            K.effect(p, 'minecraft:slowness', 34, 9); K.effect(p, 'minecraft:jump_boost', 34, 250); K.effect(p, 'minecraft:mining_fatigue', 34, 3)
            S.run(f.server, 'title ' + p.username + ' times 0 30 6'); S.run(f.server, 'title ' + p.username + ' title ' + JSON.stringify({ text: 'DON\'T. MOVE.', color: 'dark_purple', bold: true }))
          })
          K.sound(f, 'minecraft:entity.warden.roar', b, 2, 1.6)
        }
        if (m.t === 26) {
          K.within(f, b, 12, p => { hit(f, p, 8); K.away(b, p, 1.6, 0.6); S.run(f.server, 'title ' + p.username + ' title ' + JSON.stringify({ text: 'BLAST AWAY.', color: 'dark_purple', bold: true })) })
          K.part(f, 'minecraft:explosion', b, 1.5, 0.5, 1.5, 0, 4)
          K.sound(f, 'minecraft:entity.generic.explode', b, 2, 1.2)
          // the price of the curse: it tears his throat
          try { let h = Number(f.boss.getHealth()); if (h > f.max * 0.05) f.boss.setHealth(h - f.max * num(C.speechCost, 0.01)) } catch (e) { }
          K.part(f, 'minecraft:dust 0.6 0 0 1', { x: b.x, y: b.y + 2.3, z: b.z }, 0.2, 0.2, 0.2, 0, 12)
          K.say(f, '[' + NAME + '] *coughs blood*', 'dark_red')
        }
        return m.t >= 34
      } },
    mimic: { phases: [1, 2], cd: 160, weight: 3, when: f => { let r = bestRecent(f); return r != null && r.amount >= 6 },
      start: (f, m) => {
        let r = bestRecent(f)
        m.r = r; m.p = (r.player && K.alive(r.player) && players(f).indexOf(r.player) >= 0) ? r.player : K.nearest(players(f), P(f.boss))
        if (m.p == null) return false
        K.pose(f, 'CROUCHING')
        K.say(f, '[' + NAME + '] "Copy." The ring flares - he answers ' + (r.player ? r.player.username + '\'s' : 'your') + ' strike with its own.', 'light_purple')
        K.sound(f, 'minecraft:block.amethyst_block.chime', P(f.boss), 2, 0.6)
      },
      tick: (f, m) => {
        if (m.t === 10 && K.alive(m.p)) {
          let amount = Math.min(num(C.copyCap, 24), m.r.amount * (brideOut(f) ? 1 : num(C.copyPartial, 0.6)))
          let kind = String(m.r.kind || '')
          if (/arrow|trident|projectile|thrown/.test(kind)) {
            let b = P(f.boss)
            for (let i = 0; i < 3; i++) K.bolt(f, { at: { x: b.x, y: b.y + 2, z: b.z }, target: m.p, speed: 1.4, life: 30, r: 1, trail: 'minecraft:crit', trailN: 2, onHit: pl => hit(f, pl, amount / 3) })
          } else if (/magic|wither|sonic|explosion|fireball/.test(kind)) {
            shadowBolt(f, m.p, amount)
          } else {
            blinkBehind(f, m.p); K.swing(f); hit(f, m.p, amount)
          }
          K.part(f, 'minecraft:end_rod', P(m.p), 0.4, 1, 0.4, 0.05, 20)
          f.recent = f.recent.filter(r => r !== m.r)
        }
        return m.t >= 18
      } },
    hand: { phases: [1], cd: 220, weight: 2, start: (f, m) => { m.p = K.pick(players(f)); if (m.p == null) return false; m.at = P(m.p); K.pose(f, 'USING_TONGUE'); K.say(f, '[' + NAME + '] "Lend me your hand, love."', 'white') },
      tick: (f, m) => {
        if (m.t < 22) {
          if (K.alive(m.p) && m.t < 14) m.at = P(m.p)
          for (let k = 0; k < 5; k++) K.part(f, 'minecraft:dust 0.95 0.95 0.98 3', { x: m.at.x + (k - 2) * 0.8, y: m.at.y + 8 - m.t * 0.25, z: m.at.z }, 0.15, 0.6, 0.15, 0, 3)
          K.part(f, 'minecraft:dust 0.95 0.95 0.98 3.5', { x: m.at.x, y: m.at.y + 6 - m.t * 0.25, z: m.at.z }, 1.2, 0.8, 0.6, 0, 8)
        }
        if (m.t === 22) {
          K.within(f, m.at, 3.2, p => { hit(f, p, 12); K.effect(p, 'minecraft:slowness', 40, 2) })
          K.part(f, 'minecraft:explosion', m.at, 0.6, 0.1, 0.6, 0, 3)
          K.sound(f, 'minecraft:entity.iron_golem.attack', m.at, 2, 0.5)
        }
        return m.t >= 28
      } },
    rain: { phases: [2], cd: 260, weight: 3, start: (f, m) => { if (players(f).length === 0) return false; K.pose(f, 'ROARING'); K.say(f, '[' + NAME + '] "Venom Rain."', 'green'); m.at = [] },
      tick: (f, m) => {
        if (m.t === 6) players(f).forEach(p => { let q = P(p); for (let i = 0; i < 2; i++) m.at.push({ x: q.x + (Math.random() - 0.5) * 8, y: q.y, z: q.z + (Math.random() - 0.5) * 8 }) })
        if (m.t > 6 && m.t < 30 && m.t % 3 === 0) m.at.forEach(a => K.part(f, 'minecraft:falling_dust minecraft:slime_block', { x: a.x, y: a.y + 7, z: a.z }, 0.8, 0.3, 0.8, 0, 4))
        if (m.t === 30) m.at.forEach(a => { cloudAt(f, a, 2.6, 100); K.within(f, a, 2.2, p => hit(f, p, 5)) })
        return m.t >= 36
      } },
    heal: { phases: [1, 2], cd: 200, weight: 9, urgent: true, when: f => {
        let at = (C.rctAt || [0.7, 0.25])[f.phase - 1]
        return at != null && !f.rctDone[f.phase] && f.boss != null && Number(f.boss.getHealth()) <= f.max * at
      },
      start: (f, m) => {
        f.rctDone[f.phase] = true
        K.pose(f, 'SITTING')
        K.say(f, '[' + NAME + '] "Reverse Cursed Technique." The wounds close as you watch.', 'light_purple')
        K.sound(f, 'minecraft:block.beacon.power_select', P(f.boss), 2, 1.6)
      },
      tick: (f, m) => {
        if (m.t % 5 === 0) { try { f.boss.heal(f.max * num(C.rct, 0.06) / 8) } catch (e) { } K.part(f, 'minecraft:end_rod', P(f.boss), 0.5, 1.2, 0.5, 0.02, 6) }
        return m.t >= 40
      } }
  }
  // 4.0: Yuta's technique and the Doku Doku no Mi, the mods' own (jjk / domain false in his tuning: without them)
  if (C.jjk !== false || C.domain !== false) { let jm = jjkMoves(); Object.keys(jm).forEach(k => { if ((k === 'domain' && C.domain === false) || (k !== 'domain' && k !== 'judgement' && C.jjk === false)) return; MOVES[k] = jm[k] }) }
  function deadNear(f) {
    let n = 0
    try { f.level.getEntities().forEach(e => { try { if (!e.isPlayer() && e.isAlive() && e.getTags().contains(DEAD) && d3(P(e), f.c) < 48) n++ } catch (x) { } }) } catch (e) { }
    return n
  }

  // ------------------------------------------------------------------ his body gone (3.14.4)
  // Dead: the death event ends the fight (should it never come, this does a moment later). Taken away by something else (a
  // despawn, another mod, his chunk unloading) while the fight is on: made again where he stood with the health he had -
  // three times at most - and with nobody left the fight just ends. 3.11 to 3.14.3 waited for ever instead.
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
    if (f.reforms >= 3 || players(f).length === 0) {
      console.warn('[STODD] The Ruined Sorcerer: his body was taken out of the fight (' + (f.reforms >= 3 ? 'three times' : 'nobody left') + '); the fight ends')
      end(f, false)
      return
    }
    f.reforms++
    let intro = f.intro != null
    let st = bodyStats(f, Math.max(1, num(f.lastHp, f.max)))
    if (intro) st.noGravity = true
    let at = intro ? (f.intro >= 40 ? f.top : { x: f.top.x, y: f.coffin.y - 4, z: f.top.z }) : (f.lastPos || f.stand)
    let e = null
    try { e = K.makeBody(f, [ENTITY, C.fallbackEntity], at, st) } catch (x) { K.why = String(x) }
    if (e == null) { console.warn('[STODD] The Ruined Sorcerer could not come back: ' + K.why); end(f, false); return }
    f.boss = e
    if (intro) { try { e.setInvulnerable(true) } catch (x) { } try { e.setNoAi(true) } catch (x) { } }
    console.warn('[STODD] The Ruined Sorcerer was taken out of his fight - brought back (' + f.reforms + ')')
    K.say(f, '[' + NAME + ' was pulled out of the fight, and rises again]', 'gray')
  }
  // 3.14.4: bodies nobody keeps track of (the Sorcerers the coffin raised into no fight in 3.11 to 3.14.3, a Bride left
  // behind) are thrown out when a player comes near; a restart throws them out as well
  function sweepStrays(level, coffin) {
    let keep = []
    if (fight != null) { if (fight.boss != null) keep.push(fight.boss); if (fight.bride && fight.bride.e) keep.push(fight.bride.e) }
    let n = K.sweep(level, coffin, 40, e => isSorc(e) || isBride(e), keep)
    if (n > 0) console.info('[STODD] The Ruined Sorcerer: ' + n + ' stray bod' + (n === 1 ? 'y' : 'ies') + ' cleared at ' + key(coffin))
    return n
  }
  function sweepTick(server, level) {
    if (level == null) return
    sites(server).forEach(coffin => {
      let near = false
      try { level.getPlayers().forEach(p => { if (d3(P(p), coffin) < 48) near = true }) } catch (e) { }
      if (!near) return
      try { if (!level.hasChunk(Math.floor(coffin.x) >> 4, Math.floor(coffin.z) >> 4)) return } catch (e) { }
      sweepStrays(level, coffin)
    })
  }

  // ------------------------------------------------------------------ the tick
  let riteT = 0
  ServerEvents.tick(event => {
    if (++riteT % 20 === 11) { try { riteTick(event.server, RB && RB.overworld ? RB.overworld(event.server) : null) } catch (e) { S.log('sorcerer rite ' + e) } }
    if (riteT % 200 === 13) { try { sweepTick(event.server, RB && RB.overworld ? RB.overworld(event.server) : null) } catch (e) { S.log('sorcerer sweep ' + e) } }
    let f = fight
    if (f == null) return
    try {
      f.t++
      if (f.boss == null || !f.boss.isAlive()) { bodyGone(f); return }
      f.deadSince = null
      try { if (f.intro == null) { f.lastPos = P(f.boss); f.lastHp = Number(f.boss.getHealth()) } } catch (e) { }
      let ps = players(f)
      if (ps.length === 0) {
        if (++f.lonely >= num(C.leaveAfterTicks, 1800)) { K.say(f, '[' + NAME + '] "...Then I will wait. I am good at waiting." He sinks back into the coffin.', 'gray'); end(f, false); return }
      } else f.lonely = 0
      if (f.intro != null) { introTick(f); return }
      if (f.t % 10 === 0) K.barTick(f)
      try { f.boss.clearFire() } catch (e) { }
      K.boltTick(f)
      brideTick(f)
      try { jjkTick(f) } catch (e) { console.error('[STODD] The Ruined Sorcerer techniques: ' + e) }
      domainTick(f)
      if (f.lock > 0) { if (--f.lock === 0) K.pose(f, 'STANDING'); return }
      let b = P(f.boss), wet = false
      if (f.t % 20 === 0) { try { wet = !!f.boss.isInWater() } catch (e) { } }
      if (wet || hd(b, f.c) > num(C.arenaRadius, 32) + 8 || b.y < f.c.y - 20) K.place(f.boss, f.stand.x, f.stand.y, f.stand.z, null, true)
      // Armament Haki, in bursts
      if (f.t >= f.hakiNext) {
        f.hakiUntil = f.t + num(C.armamentTicks, 140); f.hakiNext = f.t + num(C.armamentEvery, 360)
        K.haki(f.boss, num(C.armamentTicks, 140))
        K.say(f, '[' + NAME + '] His arms blacken to the shoulder: Armament Haki.', 'dark_gray')
        K.sound(f, 'minecraft:item.armor.equip_netherite', b, 2, 0.6)
      }
      if (armed(f) && f.t % 6 === 0) K.part(f, 'minecraft:dust 0.02 0.02 0.02 1.6', { x: b.x, y: b.y + 1.4, z: b.z }, 0.5, 0.6, 0.5, 0, 6)
      if (!armed(f) && f.t === f.hakiUntil) K.unEffect(f.boss, 'trueprimepiecetwo:busohaki')
      if (f.phase === 2 && f.t % 8 === 0) K.part(f, 'minecraft:dust 0.3 0.9 0.25 1.4', { x: b.x, y: b.y + 1.2, z: b.z }, 0.6, 1, 0.6, 0, 6)
      f.mult = (f.phase === 2 ? num(C.venomDemonDamage, 1.15) : 1) * (armed(f) ? num(C.armamentDamage, 1.25) : 1)
      K.moveTick(f, MOVES, f.phase === 2 ? 16 : 22)
      if (f.move == null && ps.length && f.t % 20 === 0) {
        let q = K.nearest(ps, b)
        try { f.boss.setTarget(q) } catch (e) { }
        try { f.boss.getNavigation().moveTo(q, 1.0) } catch (e) { }
      }
    } catch (e) { console.error('[STODD] The Ruined Sorcerer tick: ' + e) }
  })

  // ------------------------------------------------------------------ the coffin
  // 3.12: KubeJS 6's cancel() leaves the handler at once - 3.11 cancelled first, so the coffin never answered and the
  // ring never woke him. The work is done in coffinClick, the click is cancelled last.
  BlockEvents.rightClicked(COFFIN, event => {
    let player = event.player, block = event.block
    if (player == null || block == null) return
    try { if (String(event.hand) !== 'MAIN_HAND') return } catch (e) { }
    try { coffinClick(player, block) } catch (e) { console.error('[STODD] ' + NAME + ' coffin: ' + e); K.status(player, NAME + ': something went wrong (see the log).', 'red') }
    event.cancel()     // last: it leaves the handler
  })
  function coffinClick(player, block) {
    let coffin = { x: Number(block.x), y: Number(block.y), z: Number(block.z) }
    let level = player.level
    if (recFor(player.server, coffin) == null) handCoffins[key(coffin)] = coffin
    if (fight != null) { K.status(player, fight.key === key(coffin) ? 'The coffin is empty.' : NAME + ' is already awake elsewhere.', 'gray'); return }
    let left = K.cooldownLeft(level, BOSS, coffin)
    if (left > 0) { K.status(player, 'The coffin is sealed again. It will open in ' + Math.ceil(left / 1200) + ' min.', 'gray'); return }
    let wards = C.wards === false ? [] : wardsOf(level, coffin), lit = C.wards === false ? 0 : litCount(level, coffin)
    let held = ''
    try { held = String(player.getMainHandItem().getId()) } catch (e) { }
    let ring = String(C.ringItem || 'stodd:promise_ring')
    if (wards.length > 0 && lit < wards.length) {
      K.status(player, (held === ring ? 'The coffin is cold. ' : '') + 'Light the soul-fire wards round it first (' + lit + ' of ' + wards.length + ' burning).', 'dark_aqua')
      return
    }
    if (held !== ring) { K.status(player, 'The coffin trembles. It waits for what was promised: a Promise Ring.', 'light_purple'); return }
    if (start(player, coffin)) {
      try { if (!player.isCreative()) player.getMainHandItem().shrink(1) } catch (e) { }
    }
  }

  // ------------------------------------------------------------------ damage
  let prevHurt = S.bossHurtHook
  S.bossHurtHook = function (event) {
    if (prevHurt) { try { prevHurt(event) } catch (e) { } }
    let v = event.getEntity(), f = fight
    if (f == null) return
    if (isBride(v)) {
      event.setAmount(0)
      let pl = S.responsiblePlayer(event.getSource())
      if (pl != null) K.status(pl, 'Your blow passes through the Bride. Strike the Sorcerer!', 'white')
      return
    }
    if (!isSorc(v) || !K.same(v, f.boss)) return
    if (f.lock > 0 || f.intro != null) { event.setAmount(0); return }     // rising: untouchable
    let a = Number(event.getAmount())
    let src = event.getSource(), pl = S.responsiblePlayer(src)
    if (pl != null && a > 0) {
      let kind = ''
      try { kind = String(src.getMsgId()) } catch (e) { }
      f.recent.push({ t: f.t, amount: a, player: pl, kind: kind })
      if (f.recent.length > 20) f.recent.shift()
      // the Venom Demon: whoever strikes him close up is poisoned
      if (f.phase === 2 && d3(P(pl), P(v)) < 5) { K.effect(pl, 'minecraft:poison', 60, 0); K.status(pl, 'Venom Demon: his body burns your hands', 'green') }
    }
    if (armed(f)) a *= 1 - num(C.armamentGuard, 0.35)
    if (brideOut(f)) a *= num(C.brideDamageTaken, 1.25)
    if (f.move && f.move.k === 'heal') a *= 1.2
    event.setAmount(a)
  }
  let prevDamage = S.bossDamageHook
  S.bossDamageHook = function (event) {
    if (prevDamage) { try { prevDamage(event) } catch (e) { } }
    let v = event.getEntity(), f = fight
    if (!isSorc(v) || f == null || !K.same(v, f.boss) || f.phase !== 1) return
    let left = Number(v.getHealth()) - Number(event.getAmount()), at = f.max * num(C.venomDemonAt, 0.5)
    if (left <= at) {
      event.setAmount(Math.max(0, Number(v.getHealth()) - at))
      f.server.scheduleInTicks(1, () => { try { if (fight === f && f.phase === 1) venomDemon(f) } catch (e) { console.error('[STODD] The Ruined Sorcerer phase two: ' + e) } })
    }
  }
  function venomDemon(f) {
    f.phase = 2
    try { f.boss.setCustomName(Text.green(bossName(f)).bold()) } catch (e) { }
    K.barShow(f, bossName(f), 'green', 'green', BAR_SUB)
    K.title(f, 'VENOM DEMON', 'His body turns to poison. The ring answers.', 'dark_green')
    K.say(f, '[' + NAME + '] "Enough holding back. Come out, my love. Let\'s show them together."', 'green')
    K.sound(f, 'minecraft:entity.wither.ambient', P(f.boss), 2, 0.6)
    venomSound(f, 'demon', 'minecraft:entity.ravager.roar', P(f.boss), 2.5, 0.7)
    venomFx(f, f.boss, 'demon', 1)                         // 4.0: True Prime Piece's own Venom Demon
    f.move = null
    f.lock = 30
    try { f.boss.setPose(K.Pose.ROARING) } catch (e) { }
    f.brideNext = f.t + 20
    console.info('[STODD] The Ruined Sorcerer: Venom Demon')
  }
  EntityEvents.death(event => {
    let v = event.entity, f = fight
    if (!isSorc(v) || f == null || !K.same(v, f.boss)) return
    f.server.scheduleInTicks(2, () => { try { victory(f) } catch (e) { console.error('[STODD] The Ruined Sorcerer victory: ' + e) } })
  })
  function victory(f) {
    if (fight !== f) return
    let at = P(f.boss)
    K.title(f, NAME.toUpperCase() + ' FALLS', 'Road Poneglyph I is free', 'dark_purple')
    K.say(f, '[' + NAME + '] "...Is it over? Then I can keep my promise at last. Wait for me, love..."', 'light_purple')
    if (f.bride != null) { K.say(f, '[The Bride] "...together..."', 'white'); brideGone(f, true) }
    let got = K.dropLoot(f.level, (C.loot || []), num(C.xpOrbs, 600), at)
    K.setCooldown(f.level, BOSS, f.coffin, num(C.cooldownTicks, 6000))
    let freed = false
    try { if (S.roadGuardianBeaten) freed = S.roadGuardianBeaten(f.server, BOSS, f) } catch (e) { console.error('[STODD] The Ruined Sorcerer: freeing the road: ' + e) }
    K.part(f, 'minecraft:soul', at, 1.5, 2, 1.5, 0.05, 120)
    K.sound(f, 'minecraft:ui.toast.challenge_complete', at, 3, 0.8)
    console.info('[STODD] The Ruined Sorcerer: beaten (' + (freed ? 'Road Poneglyph I freed' : 'no locked road here') + '); loot: ' + got.join(', '))
    end(f, true)
  }
  function end(f, won) {
    K.barDrop(f)
    K.stopMusic(f)
    f.bolts = []
    if (f.bride != null) brideGone(f, true)
    if (f.boss != null && JJ != null) { try { domainClose(f); if (JJ.casting(f.boss)) JJ.stop(f, f.boss); JJ.clearOwned(f.level, f.boss, 80) } catch (e) { } }
    f.dom = null
    if (!won && f.boss != null) { try { f.boss.discard() } catch (e) { } }
    douse(f, f.coffin)
    clearDead(f, f.c, 56)
    rites[f.key] = { lit: {}, n: 0, ready: false, lonelyAt: 0 }
    fight = null
  }
  EntityEvents.spawned(event => {
    let e = event.entity
    if (!isSorc(e) && !isBride(e)) return
    if (K.isSpawning()) return     // the body makeBody is adding right now
    if (fight != null && (K.same(e, fight.boss) || (fight.bride && K.same(e, fight.bride.e)))) return
    event.server.scheduleInTicks(2, () => { try { if (fight == null || (!K.same(e, fight.boss) && !(fight.bride && K.same(e, fight.bride.e)))) e.discard() } catch (x) { } })
  })

  // ------------------------------------------------------------------ the Promise Ring, and the katana he drops
  ServerEvents.recipes(event => {
    try { event.shaped('stodd:promise_ring', [' D ', 'GAG', ' G '], { D: 'minecraft:diamond', G: 'minecraft:gold_ingot', A: 'minecraft:amethyst_shard' }).id('stodd:promise_ring') } catch (e) { console.warn('[STODD] promise ring recipe: ' + e) }
  })
  EntityEvents.hurt(event => {
    try {
      let p = event.source.player
      if (p == null || String(p.getMainHandItem().getId()) !== 'stodd:oathbound_katana') return
      K.effect(event.entity, 'minecraft:poison', 80, 1)
    } catch (e) { }
  })

  // ------------------------------------------------------------------ /stodd sorcerer
  ServerEvents.commandRegistry(event => {
    let Cm = event.commands
    event.register(Cm.literal('stodd').then(Cm.literal('sorcerer')
      .executes(ctx => {
        let src = ctx.source, f = fight
        let msg = f == null ? NAME + ' sleeps in his coffin (' + sites(src.server).length + ' known).'
          : bossName(f) + ': ' + (f.boss ? Math.round(Number(f.boss.getHealth())) : f.max) + ' / ' + f.max + (brideOut(f) ? ', the Bride is out' : '') + (armed(f) ? ', Armament Haki' : '') + (f.move ? ' (' + f.move.k + ')' : '')
        src.sendSystemMessage(Text.darkPurple('[' + NAME + '] ').append(Text.white(msg)))
        return 1
      })
      .then(Cm.literal('summon').requires(s => s.hasPermission(2)).executes(ctx => {
        let p = ctx.source.player
        if (p == null) return 0
        let coffin = { x: Math.floor(Number(p.getX())), y: Math.floor(Number(p.getY())), z: Math.floor(Number(p.getZ())) - 3 }
        handCoffins[key(coffin)] = coffin
        start(p, coffin)
        return 1
      }))
      .then(Cm.literal('reset').requires(s => s.hasPermission(2)).executes(ctx => {
        if (fight != null) end(fight, false)
        let lv = RB && RB.overworld ? RB.overworld(ctx.source.server) : (ctx.source.player ? ctx.source.player.level : null)
        let swept = 0
        if (lv != null) sites(ctx.source.server).forEach(c => {
          K.setCooldown(lv, BOSS, c, 0)
          try { if (lv.hasChunk(Math.floor(c.x) >> 4, Math.floor(c.z) >> 4)) swept += sweepStrays(lv, c) } catch (e) { }
        })
        ctx.source.sendSystemMessage(Text.darkPurple('[' + NAME + '] ').append(Text.white('back in his coffin; every coffin can wake him again' + (swept ? ' (' + swept + ' stray bod' + (swept === 1 ? 'y' : 'ies') + ' cleared)' : '') + '.')))
        return 1
      }))))
  })
  S.sorcererTest = { get: () => fight, MOVES: MOVES, start: start, victory: victory, end: end, riteTick: riteTick, rites: () => rites, wardsOf: wardsOf, brideTick: brideTick, venomDemon: venomDemon,
    INTRO: INTRO, sweepStrays: sweepStrays, cfg: C, domainUp: domainUp, domainShatter: domainShatter }
})()
