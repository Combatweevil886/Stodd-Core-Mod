// priority: 580
// VIHITOR THE STRONGEST
//   One sky island in fifteen carries his Sacred Temple (generated with the chunks by STODD Core, makeover.sky.temple).
//   Right-click the Pedestal of the Strongest on the dais with a Sacred Charm: the secret floor in the middle of the hall
//   crumbles, everyone standing on it drifts down the shaft (Slow Falling), and Vihitor rises in the arena below.
//   He fights with the Gura Gura no Mi (Quake Fist, Seismic Slam, Air Grab, Heaven Shatter), a Sandevistan (time slows,
//   he blinks behind you and strikes) and military cyberware (Monowire, Smart-Link guns, Kiroshi optics, subdermal armour,
//   and a Second Heart that brings him back once). He has all three Haki: Armament (True Prime Piece's own busohaki, so
//   logia users cannot slip his blows), Observation (he sometimes sidesteps a hit) and Conqueror's (bursts that rattle
//   players and knock weak creatures out).
//   With True Prime Piece installed his quakes are drawn with its own Photon effects and sounds; with Project: Edgerunner
//   his Sandevistan uses its sounds, and leaves Edgerunner-style afterimages (stodd:vihitor_echo). Without them he falls
//   back to vanilla particles and sounds. His bounty is fixed at 900,000,000 Berries and his title is in
//   bounty.bossTitles. When he falls he drops his Devil Fruit, his chrome and his treasure, and a pillar of light at the
//   middle of the arena lifts everyone back up. He only ever exists through his pedestal.
//   /stodd vihitor (operators): status | reset | locate | charm
// Settings: config/stodd/content/bosses/vihitor.json and vihitor_lesser.json (STODD Core 3.9; read here as cfg.vihitor / cfg.vihitorLesser).
;(function () {
  let S0 = global.stodd
  if (!S0 || !S0.ready) { console.error('[STODD] 05_util.js failed to load - 56_vihitor.js disabled'); return }
  // 3.8.3: everything below runs once per boss: Vihitor the Strongest, and Vihitor the Pretender - the lesser Road Poneglyph guardian,
  // the same body retextured and weaker (settings vihitorLesser, laid over vihitor). Each copy keeps its own fights, records
  // and command; a pedestal belongs to the boss of the Road Poneglyph island it stands on (70_road_guardians.js),
  // anywhere else to Vihitor himself.
  function lesserCfg(base, over) {
    base = base || {}
    over = over || {}
    let c = Object.assign({}, base, over)
    c.abilities = Object.assign({}, base.abilities || {}, over.abilities || {})
    c.loot = over.loot || base.loot
    c.enabled = base.enabled !== false && over.enabled !== false
    return c
  }
  // 3.8.3: are these bosses the Road Poneglyph guardians (roadGuardians, 70_road_guardians.js) in this world?
  let RouteCls0 = null
  try { RouteCls0 = Java.loadClass('stodd.core.gen.Route') } catch (e) { }
  function roadOn(keys) {
    let RG = S0.cfg.roadGuardians || {}
    if (RG.enabled === false) return false
    let l = RG.bosses || []
    if (!keys.some(k => l.indexOf(k) >= 0)) return false
    try { return RouteCls0 != null && RouteCls0.current() != null } catch (e) { return false }
  }
  function owner(PR, level, x, z) {
    let who = null
    try { who = S0.roadGuardianAt ? S0.roadGuardianAt(level, x, z) : null } catch (e) { }
    if (who === 'vihitor' || who === 'vihitor_lesser') return who === PR.key
    return PR.main
  }
  function boss(PR) {
  let S = S0
  let V = PR.cfg
  if (V.enabled === false) return
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)

  // ------------------------------------------------------------------ Java
  let ResourceLocation = S.J.ResourceLocation
  let BuiltInRegistries = S.J.BuiltInRegistries
  let Attributes = S.J.Attributes
  let CompoundTag = S.J.CompoundTag
  let ListTag = Java.loadClass('net.minecraft.nbt.ListTag')
  let UUID = S.J.UUID
  let AttributeModifier = S.J.AttributeModifier
  let Operation = S.J.Operation
  let Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
  let BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
  let MutablePos = null
  try { MutablePos = Java.loadClass('net.minecraft.core.BlockPos$MutableBlockPos') } catch (e) { }
  // a reusable position for scans (a plain BlockPos per check when the mutable one is not reachable or its set()
  // is one of the methods Rhino cannot resolve; tested once)
  let mutableOk = null
  function scanPos() {
    if (MutablePos != null && mutableOk !== false) {
      try {
        let m = new MutablePos()
        if (mutableOk == null) { m.set(3, 5, 7); mutableOk = Number(m.getX()) === 3 && Number(m.getY()) === 5 && Number(m.getZ()) === 7 }
        if (mutableOk) return m
      } catch (e) { mutableOk = false; console.warn('[STODD] Vihitor: MutableBlockPos unusable, plain positions instead (' + e + ')') }
    }
    return { set: function (x, y, z) { this.p = new BlockPos(x, y, z); return this } }
  }
  function stateAt(level, mp) { return level.getBlockState(mp.p != null ? mp.p : mp) }
  let MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
  let Pose = Java.loadClass('net.minecraft.world.entity.Pose')
  let InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
  let ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
  let ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
  let DefaultAttributes = null
  try { DefaultAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.DefaultAttributes') } catch (e) { }
  let ExperienceOrb = null
  try { ExperienceOrb = Java.loadClass('net.minecraft.world.entity.ExperienceOrb') } catch (e) { }
  let Component = null
  try { Component = Java.loadClass('net.minecraft.network.chat.Component$Serializer') } catch (e) { }
  let BossEvent = null, BarColor = null, BarOverlay = null
  try {
    BossEvent = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
    BarColor = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
    BarOverlay = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay')
  } catch (e) { console.warn('[STODD] Vihitor: no boss bar (' + e + ')') }
  let MotionPacket = null
  try { MotionPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetEntityMotionPacket') } catch (e) { }
  let TempleFinder = null
  try { TempleFinder = Java.loadClass('stodd.core.mc.TempleFinder') } catch (e) { }

  // ------------------------------------------------------------------ settings
  let BOSS_ID = PR.id
  let NAME = String(V.name || 'Vihitor the Strongest')
  let CHARM = 'stodd:sacred_charm'
  let PEDESTAL = 'stodd:vihitor_pedestal'
  let SEAL = 'stodd:temple_seal'
  let RA = num(V.arenaRadius, 26)
  let HP = num(V.health, 4000)
  let DMG = num(V.damageMultiplier, 1)
  let RESET = num(V.resetTicks, 6000)
  let COOLDOWN = num(V.cooldownTicks, 6000)
  let SLOWFALL = num(V.slowFallTicks, 120)
  let PROJ = Math.max(0, Math.min(1, num(V.projectileFactor, 0.65)))
  let SECOND = V.secondHeart !== false
  let SECOND_HP = Math.max(0.05, Math.min(1, num(V.secondHeartHealth, 0.5)))
  let MUSIC = String(V.music == null ? 'minecraft:music.dragon' : V.music)
  let BOUNTY = num(V.bounty, PR.main ? 900000000 : 300000000)
  ;((S.cfg.bounty && S.cfg.bounty.bossTitles) || []).concat(global.stoddBossTitleDefaults || []).forEach(t => { if (t && t.boss === BOSS_ID && t.bounty) BOUNTY = t.bounty })
  let FX = V.modVisuals !== false                    // True Prime Piece / Edgerunner effects and sounds when installed
  let HAKI = V.haki !== false                        // Armament Haki: True Prime Piece's busohaki on him
  let KEN = Math.max(0, Math.min(0.9, num(V.observationDodge, 0.15)))
  let KEN2 = Math.max(0, Math.min(0.9, num(V.observationDodgeTwo, 0.25)))
  let CONQ = V.conquerorsHaki !== false
  let ECHOES = V.afterimages !== false
  let SCREEN = V.screenEffects !== false             // True Prime Piece's screen shake / upside-down on the players he quakes
  let BONES = V.brokenBones !== false                // True Prime Piece's broken bones from a direct Heaven Shatter hit

  // ------------------------------------------------------------------ small helpers
  function rl(id) { let i = id.indexOf(':'); return new ResourceLocation(id.substring(0, i), id.substring(i + 1)) }
  function blockOf(id) { try { let k = rl(id); return BuiltInRegistries.BLOCK.containsKey(k) ? BuiltInRegistries.BLOCK.get(k) : null } catch (e) { return null } }
  function itemExists(id) { try { return BuiltInRegistries.ITEM.containsKey(rl(id)) } catch (e) { return false } }
  function itemId(stack) {
    if (stack == null || stack.isEmpty()) return ''
    try { return String(BuiltInRegistries.ITEM.getKey(stack.getItem())) } catch (e) { }
    try { return String(stack.id) } catch (e) { }
    return ''
  }
  function blockId(state) { try { return String(BuiltInRegistries.BLOCK.getKey(state.getBlock())) } catch (e) { return '' } }
  function dimOf(level) {
    try { return String(level.dimension().location()) } catch (e) { }
    let s = String(level.dimension)
    let m = /([a-z0-9_.-]+:[a-z0-9_/.-]+)\]?$/.exec(s)
    return m ? m[1] : 'minecraft:overworld'
  }
  function levelOf(server, dim) {
    let out = null
    try { server.getAllLevels().forEach(l => { if (out == null && dimOf(l) === dim) out = l }) } catch (e) { }
    return out
  }
  function f1(v) { return (Math.round(v * 100) / 100).toFixed(2) }
  function run(server, cmd) { S.run(server, cmd) }
  function inDim(f, cmd) { run(f.server, 'execute in ' + f.dim + ' run ' + cmd) }
  function particle(f, spec, x, y, z, dx, dy, dz, speed, count) {
    inDim(f, 'particle ' + spec + ' ' + f1(x) + ' ' + f1(y) + ' ' + f1(z) + ' ' + f1(dx) + ' ' + f1(dy) + ' ' + f1(dz) + ' ' + f1(speed) + ' ' + Math.max(1, Math.round(count)) + ' force')
  }
  function sound(f, id, x, y, z, vol, pitch) {
    inDim(f, 'playsound ' + id + ' hostile @a ' + f1(x) + ' ' + f1(y) + ' ' + f1(z) + ' ' + f1(vol) + ' ' + f1(pitch))
  }
  function line(f, spec, a, b, step, count) {
    let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
    let len = Math.sqrt(dx * dx + dy * dy + dz * dz)
    let n = Math.max(1, Math.min(48, Math.floor(len / (step || 1))))
    for (let i = 0; i <= n; i++) particle(f, spec, a.x + dx * i / n, a.y + dy * i / n, a.z + dz * i / n, 0.05, 0.05, 0.05, 0, count || 1)
  }
  function P(e) { return { x: Number(e.getX()), y: Number(e.getY()), z: Number(e.getZ()) } }
  function eye(e) { let p = P(e); p.y += Number(e.getBbHeight()) * 0.85; return p }
  function hdist(a, b) { let dx = a.x - b.x, dz = a.z - b.z; return Math.sqrt(dx * dx + dz * dz) }
  function dist3(a, b) { let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) }
  // ------------------------------------------------------------------ moving things safely
  // KubeJS's Rhino cannot always resolve Minecraft methods that come in several versions under one name. In game,
  // moveTo(x, y, z, yaw, pitch) failed with "Can't find method Entity.m_6027_(number x5)". Moving an entity or changing
  // a block therefore goes through these helpers: KubeJS's own methods first (compiled inside KubeJS, nothing for
  // Rhino to look up), then the plain Minecraft methods, then a command, checking after each that it worked.
  function at(e, x, y, z) {
    try { let p = P(e); return Math.abs(p.x - x) < 0.05 && Math.abs(p.y - y) < 0.05 && Math.abs(p.z - z) < 0.05 } catch (err) { return false }
  }
  // inWorld: the entity is already in the level (allows the tp command as the last way)
  function place(e, x, y, z, yaw, pitch, inWorld) {
    x = Number(x); y = Number(y); z = Number(z)
    let turn = yaw != null
    yaw = turn ? Number(yaw) : 0; pitch = pitch == null ? 0 : Number(pitch)
    let ways = []
    if (turn) ways.push(() => e.setPositionAndRotation(x, y, z, yaw, pitch))
    ways.push(() => e.setPosition(x, y, z))
    ways.push(() => e.teleportTo(x, y, z))
    ways.push(() => e.moveTo(x, y, z, turn ? yaw : Number(e.getYRot()), pitch))
    ways.push(() => e.moveTo(x, y, z))
    ways.push(() => e.setPos(x, y, z))
    let errs = []
    for (let i = 0; i < ways.length && !at(e, x, y, z); i++) { try { ways[i]() } catch (err) { errs.push(String(err).substring(0, 120)) } }
    if (!at(e, x, y, z) && inWorld) {
      try { S.run(e.getServer(), 'execute in ' + dimOf(e.level) + ' run tp ' + S.uuidOf(e) + ' ' + x + ' ' + y + ' ' + z) } catch (err) { errs.push('tp: ' + err) }
    }
    if (turn) faceYaw(e, yaw)
    if (at(e, x, y, z)) return null
    return errs.length ? errs[errs.length - 1] : 'it did not move'
  }
  function faceYaw(e, yaw) {
    let done = false
    try { e.setYRot(yaw); done = true } catch (x) { }
    if (!done) { try { e.setRotation(yaw, 0) } catch (x) { } }
    try { e.setYHeadRot(yaw) } catch (x) { }
    try { e.yBodyRot = yaw } catch (x) { }
  }
  function isBlock(state, block) {
    try { return !!state.is(block) } catch (x) { }
    try { return state.getBlock() === block || String(BuiltInRegistries.BLOCK.getKey(state.getBlock())) === String(BuiltInRegistries.BLOCK.getKey(block)) } catch (x) { }
    return false
  }
  // problems during a fight: the log always, nearby chat once per kind, so one screenshot shows what failed
  let toldOnce = {}
  function oops(f, where, err) {
    let msg = where + ': ' + String(err).substring(0, 200)
    console.warn('[STODD] Vihitor ' + msg)
    if (toldOnce[where]) return
    toldOnce[where] = true
    try { if (f != null && f.level != null) tellNear(f, 90, Text.red('[STODD] Vihitor problem (' + msg + '). The fight goes on; please send this line.')) } catch (x) { }
  }

  function push(e, vx, vy, vz) {
    try {
      try { e.setDeltaMovement(new Vec3(vx, vy, vz)) } catch (x) { e.setMotion(vx, vy, vz) }
      try { e.hurtMarked = true } catch (x) { }
      if (e.isPlayer() && MotionPacket != null) { try { e.connection.send(new MotionPacket(e)) } catch (x) { } }
    } catch (x) { console.warn('[STODD] Vihitor push ' + x) }
  }
  function effectOf(id) { try { let k = rl(id); return BuiltInRegistries.MOB_EFFECT.containsKey(k) ? BuiltInRegistries.MOB_EFFECT.get(k) : null } catch (e) { return null } }
  function effect(e, id, ticks, amp) {
    let eff = effectOf(id)
    if (eff == null) return
    try { e.addEffect(new MobEffectInstance(eff, ticks, amp, false, false, true)) } catch (x) {
      try { e.potionEffects.add(id, ticks, amp, false, false) } catch (x2) { }
    }
  }
  function unEffect(e, id) { let eff = effectOf(id); if (eff != null) { try { e.removeEffect(eff) } catch (x) { } } }
  function grounded(e) {
    try { return !!e.onGround() } catch (x) { }
    try { return !!e.isOnGround() } catch (x) { }
    return true
  }
  function alivePlayer(p) {
    try { return p != null && p.isAlive() && !p.isSpectator() && !p.isCreative() } catch (e) { return false }
  }
  function playersIn(level) {
    let out = []
    try { level.players().forEach(p => out.push(p)) } catch (e) { try { level.getPlayers().forEach(p => out.push(p)) } catch (e2) { } }
    return out
  }
  function tellNear(f, radius, text) {
    playersIn(f.level).forEach(p => { if (hdist(P(p), f.c) <= radius && Math.abs(Number(p.getY()) - f.floorY) <= radius) p.tell(text) })
  }
  function titleNear(f, radius, title, subtitle, times) {
    let sel = '@a[x=' + Math.round(f.c.x) + ',y=' + Math.round(f.floorY) + ',z=' + Math.round(f.c.z) + ',distance=..' + radius + ']'
    inDim(f, 'title ' + sel + ' times ' + (times || '10 60 20'))
    if (subtitle) inDim(f, 'title ' + sel + ' subtitle ' + JSON.stringify(subtitle))
    inDim(f, 'title ' + sel + ' title ' + JSON.stringify(title))
  }
  function say(f, line2) {
    tellNear(f, 90, Text.gold(NAME + ': ').append(Text.white('"' + line2 + '"')))
  }
  function component(json) {
    try { if (Component != null) return Component.fromJson(JSON.stringify(json)) } catch (e) { }
    return Text.of(json.text || '')
  }
  function berries(n) { return S.formatBerriesFull ? S.formatBerriesFull(n) : String(n) }

  // ------------------------------------------------------------------ the mods' own tech
  // True Prime Piece draws its Devil Fruit moves with Photon effects; its NPCs run them as
  // '/photon fx photon:<id> entity @s 0 1 0 0 0 0 0 false true' (offset, rotation, delay, force death, allow multi).
  // The ids below are all in True Prime Piece's assets/photon/fx. Edgerunner's Sandevistan sounds are its own.
  function registered(reg, id) { try { return !!reg.containsKey(rl(id)) } catch (e) { return false } }
  let HAS_TPP = registered(BuiltInRegistries.MOB_EFFECT, 'trueprimepiecetwo:busohaki')
  let HAS_EDGE = false
  try { HAS_EDGE = registered(BuiltInRegistries.SOUND_EVENT, 'project_edgerunner:sandevistan_activation') } catch (e) { }
  let HAS_PHOTON = HAS_TPP
  try { HAS_PHOTON = !!Platform.isLoaded('photon') } catch (e) { }
  let ECHO = 'stodd:vihitor_echo'
  let HAS_ECHO = registered(BuiltInRegistries.ENTITY_TYPE, ECHO)
  console.info('[STODD] Vihitor tech: True Prime Piece ' + HAS_TPP + ', Photon ' + HAS_PHOTON + ', Edgerunner ' + HAS_EDGE + ', afterimages ' + HAS_ECHO)
  function fxOn(f, e, id, dy) {
    if (!FX || !HAS_PHOTON || e == null) return
    run(f.server, 'photon fx photon:' + id + ' entity ' + S.uuidOf(e) + ' 0 ' + f1(dy == null ? 1 : dy) + ' 0 0 0 0 0 false true')
  }
  function fxAt(f, id, x, y, z) {
    if (!FX || !HAS_PHOTON) return
    let bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z)
    inDim(f, 'photon fx photon:' + id + ' block ' + bx + ' ' + by + ' ' + bz + ' ' + f1(x - bx) + ' ' + f1(y - by) + ' ' + f1(z - bz) + ' 0 0 0 0 false true false')
  }
  function modsOn() { return FX && HAS_PHOTON }
  // a sound from True Prime Piece or Edgerunner, or the vanilla one when that mod is not installed
  function modSound(f, id, alt, x, y, z, vol, pitch) {
    let ok = FX && ((id.indexOf('trueprimepiecetwo:') === 0 && HAS_TPP) || (id.indexOf('project_edgerunner:') === 0 && HAS_EDGE))
    sound(f, ok ? id : alt, x, y, z, vol, pitch)
  }
  function shake(p, ticks) { if (SCREEN) effect(p, 'trueprimepiecetwo:screen_shake_effect', ticks, 0) }

  // ------------------------------------------------------------------ 4.0: the closer to death, the more of the fruit
  // In his second phase (after the Second Heart) he grows stronger and swings the Gura Gura more often as his health runs
  // out: from desperateFrom of his health down to desperateTo his blows go from x1 to x desperateDamage, his cooldowns and
  // the rest between moves from x1 to x desperateCooldown, and his quake moves weigh up to desperateFruitWeight times more.
  function fury(f) {
    let none = { dmg: 1, cd: 1, fruit: 1, k: 0 }
    if (V.desperation === false || f == null || f.phase !== 2 || f.boss == null) return none
    let share = 1
    try { share = Number(f.boss.getHealth()) / Math.max(1, Number(f.boss.getMaxHealth())) } catch (e) { return none }
    let from = num(V.desperateFrom, 0.5), to = num(V.desperateTo, 0.05)
    let R = S.bossPowers ? S.bossPowers.ramp : (s, a, b, lo, hi) => (s >= a ? lo : (s <= b ? hi : lo + (hi - lo) * (a - s) / Math.max(0.0001, a - b)))
    let k = R(share, from, to, 0, 1)
    return { k: k, dmg: R(share, from, to, 1, Math.max(1, num(V.desperateDamage, 1.5))), cd: R(share, from, to, 1, Math.min(1, Math.max(0.2, num(V.desperateCooldown, 0.45)))),
      fruit: R(share, from, to, 1, Math.max(1, num(V.desperateFruitWeight, 3))) }
  }
  let FRUIT_MOVES = { quake_fist: true, seismic_slam: true, air_grab: true, heaven_shatter: true }
  // said once a fight as he passes each mark
  function furyLines(f) {
    let fu = fury(f)
    f.furyMark = f.furyMark || 0
    let marks = [[0.34, 'The tremors in his arms will not stop. Every blow shakes the sky now.'], [0.67, 'Cracks spread through the air around him. He has stopped holding the fruit back.'], [0.95, 'The whole island groans. He laughs - and the sea answers.']]
    while (f.furyMark < marks.length && fu.k >= marks[f.furyMark][0]) {
      let line2 = marks[f.furyMark][1]
      f.furyMark++
      try { tellNear(f, RA + 30, Text.darkRed('[' + NAME + '] ').append(Text.red(line2))) } catch (e) { }
      if (f.boss != null) { let q = P(f.boss); sound(f, 'minecraft:entity.warden.roar', q.x, q.y, q.z, 3, 0.6); shakeAll(f, 20) }
    }
  }
  function shakeAll(f, ticks) { try { fighters(f).forEach(p => shake(p, ticks)) } catch (e) { } }

  // ------------------------------------------------------------------ damage from Vihitor
  function srcFrom(boss) {
    try { return boss.damageSources().mobAttack(boss) } catch (e) { }
    try { return boss.level.damageSources().mobAttack(boss) } catch (e) { }
    return null
  }
  function hit(f, target, amount) {
    if (target == null || f.boss == null) return
    let src = srcFrom(f.boss)
    if (src == null) return
    amount = amount * DMG * (f.phase === 2 ? num(V.phaseTwoDamage, 1.2) : 1) * fury(f).dmg
    let done = false
    try { target.attack(src, amount); done = true } catch (e) { }
    if (!done) { try { target.hurt(src, amount) } catch (e) { oops(f, 'hit', e) } }
    hakiMark(f, target)
  }
  // Armament Haki: True Prime Piece lets a blow through any logia (Mera, Pika, Magu, Goro, Tori) when the attacker
  // has its busohaki effect, so he keeps it up for the whole fight; each player is told once
  function keepHaki(f) { if (HAKI && HAS_TPP && f.boss != null) effect(f.boss, 'trueprimepiecetwo:busohaki', 300, 0) }
  function hakiMark(f, target) {
    try { if (target == null || !target.isPlayer()) return } catch (e) { return }
    if (f.t - (f.shockAt == null ? -99 : f.shockAt) > 8) { f.shockAt = f.t; fxOn(f, target, 'hakishock', 1) }
    if (!HAKI || !HAS_TPP) return
    f.hakiTold = f.hakiTold || {}
    let k = S.uuidOf(target)
    if (f.hakiTold[k]) return
    f.hakiTold[k] = true
    try { target.tell(Text.darkGray('[Haki] ').append(Text.gray(NAME + "'s fists are coated in Armament Haki: no logia body can slip them."))) } catch (e) { }
  }

  // ------------------------------------------------------------------ the temples: seal, arena, records
  // A string-keyed map that finds a key however Rhino made the string. A real Map can miss when the key was built
  // by joining text (a ConsString) and looked up with the Java string read back from NBT; that miss made the spawn
  // guard below turn his own body away. Plain object property names always become the same Java string.
  function KeyMap() { this.o = {}; this.size = 0 }
  KeyMap.prototype.has = function (k) { return Object.prototype.hasOwnProperty.call(this.o, '#' + k) }
  KeyMap.prototype.get = function (k) { return this.has(k) ? this.o['#' + k] : undefined }
  KeyMap.prototype.set = function (k, v) { if (!this.has(k)) this.size++; this.o['#' + k] = v; return this }
  KeyMap.prototype['delete'] = function (k) { if (!this.has(k)) return false; delete this.o['#' + k]; this.size--; return true }
  KeyMap.prototype.forEach = function (fn) { let o = this.o, self = this; Object.keys(o).forEach(n => fn(o[n], n.substring(1), self)) }
  KeyMap.prototype.values = function () { let o = this.o; return Object.keys(o).map(n => o[n]) }
  let fights = new KeyMap()   // pedestal key -> fight
  let spawnGate = null        // the fight whose body is being added to the world this very moment
  let F = PR.tag     // server persistent data: fights and pedestal cooldowns
  function store(server) {
    let pd = server.persistentData
    if (!pd.contains(F)) pd.put(F, new CompoundTag())
    return pd.getCompound(F)
  }
  function keyOf(dim, x, y, z) { return dim + '|' + x + '|' + y + '|' + z }

  // The secret floor (every temple_seal block near the pedestal) and the arena floor under it
  function findTemple(level, px, py, pz) {
    let seal = blockOf(SEAL)
    if (seal == null) return null
    let R = num(V.sealSearch, 26)
    let mp = scanPos()
    let list = [], sx = 0, sz = 0, ys = {}
    for (let dy = -7; dy <= 1; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        for (let dz = -R; dz <= R; dz++) {
          mp.set(px + dx, py + dy, pz + dz)
          if (!isBlock(stateAt(level, mp), seal)) continue
          list.push([px + dx, py + dy, pz + dz])
          sx += px + dx; sz += pz + dz
          ys[py + dy] = (ys[py + dy] || 0) + 1
        }
      }
    }
    if (list.length < 4) return null
    let sealY = 0, best = -1
    Object.keys(ys).forEach(k => { if (ys[k] > best) { best = ys[k]; sealY = Number(k) } })
    let cx = sx / list.length + 0.5, cz = sz / list.length + 0.5
    // down the shaft to the arena floor
    let floorTop = null
    for (let y = sealY - 1; y > sealY - 80; y--) {
      mp.set(Math.floor(cx), y, Math.floor(cz))
      let st = stateAt(level, mp)
      if (!st.isAir()) { floorTop = y; break }
    }
    if (floorTop == null || sealY - floorTop < 8) return null
    return { seals: list, c: { x: cx, y: floorTop + 1, z: cz }, sealY: sealY, floorY: floorTop + 1 }
  }

  // no temple: the pedestal itself is the middle of the arena and he steps out next to it
  function openGround(level, x, y, z) {
    let c = { x: x + 0.5, y: y, z: z + 0.5 }
    let spawn = { x: x + 0.5, y: y + 1, z: z + 0.5 }
    let mp = scanPos()
    let free = (bx, by, bz) => { try { return stateAt(level, mp.set(bx, by, bz)).isAir() && stateAt(level, mp.set(bx, by + 1, bz)).isAir() && stateAt(level, mp.set(bx, by + 2, bz)).isAir() } catch (e) { return false } }
    let found = false
    ;[[0, 4], [4, 0], [0, -4], [-4, 0], [3, 3], [-3, 3], [3, -3], [-3, -3]].forEach(o => {
      if (found) return
      for (let dy = 2; dy >= -3 && !found; dy--) {
        if (free(x + o[0], y + dy, z + o[1]) && !stateAt(level, mp.set(x + o[0], y + dy - 1, z + o[1])).isAir()) {
          spawn = { x: x + o[0] + 0.5, y: y + dy, z: z + o[1] + 0.5 }
          found = true
        }
      }
    })
    return { seals: [], c: c, sealY: y + 64, floorY: y, spawn: spawn, open: true }
  }

  // returns null when the block is right, otherwise the last error; remembers which way works
  let sealWay = 0
  function setSeal(level, pos, on) {
    let id = on ? SEAL : 'minecraft:air'
    let block = blockOf(id)
    let bp = new BlockPos(pos[0], pos[1], pos[2])
    let right = () => { try { let s = level.getBlockState(bp); return on ? isBlock(s, block) : !!s.isAir() } catch (e) { return false } }
    if (right()) return null
    let st = block.defaultBlockState()
    let ways = [
      () => level.setBlockAndUpdate(bp, st),
      () => level.setBlock(bp, st, 3),
      () => level.getBlock(pos[0], pos[1], pos[2]).set(id),
      () => S.run(level.getServer(), 'execute in ' + dimOf(level) + ' run setblock ' + pos[0] + ' ' + pos[1] + ' ' + pos[2] + ' ' + id)
    ]
    let err = null
    for (let n = 0; n < ways.length; n++) {
      let i = (sealWay + n) % ways.length
      try { ways[i]() } catch (e) { err = e; continue }
      if (right()) { sealWay = i; return null }
    }
    console.warn('[STODD] Vihitor seal at ' + pos.join(' ') + ': ' + (err || 'did not change'))
    return String(err || 'the block did not change')
  }

  function saveFight(f) {
    try {
      let t = new CompoundTag()
      t.putString('dim', f.dim)
      let l = new ListTag()
      f.seals.forEach(s => { let c = new CompoundTag(); c.putInt('x', s[0]); c.putInt('y', s[1]); c.putInt('z', s[2]); l.add(c) })
      t.put('seals', l)
      t.putDouble('cx', f.c.x); t.putDouble('cz', f.c.z); t.putInt('floor', f.floorY); t.putInt('sealY', f.sealY)
      store(f.server).put(f.key, t)
    } catch (e) { S.log('vihitor save ' + e) }
  }
  function forget(server, key) { try { store(server).remove(key) } catch (e) { } }
  function setCooldown(server, key, until) {
    try {
      let s = store(server)
      if (!s.contains('cooldowns')) s.put('cooldowns', new CompoundTag())
      s.getCompound('cooldowns').putLong(key, until)
    } catch (e) { }
  }
  function cooldownLeft(server, level, key) {
    try {
      let s = store(server)
      if (!s.contains('cooldowns')) return 0
      return Math.max(0, Number(s.getCompound('cooldowns').getLong(key)) - Number(level.getGameTime()))
    } catch (e) { return 0 }
  }
  // remember every temple that was ever opened, so anyone left in an arena (logged out, a crash) can always be lifted out
  let known = new KeyMap()
  function remember(server, f) {
    known.set(f.key, { dim: f.dim, c: { x: f.c.x, z: f.c.z }, floorY: f.floorY, sealY: f.sealY, seals: f.seals.slice() })
    try {
      let s = store(server)
      if (!s.contains('temples')) s.put('temples', new CompoundTag())
      let t = new CompoundTag()
      t.putString('dim', f.dim); t.putDouble('cx', f.c.x); t.putDouble('cz', f.c.z); t.putInt('floor', f.floorY); t.putInt('sealY', f.sealY)
      let l = new ListTag()
      f.seals.forEach(p => { let c = new CompoundTag(); c.putInt('x', p[0]); c.putInt('y', p[1]); c.putInt('z', p[2]); l.add(c) })
      t.put('seals', l)
      s.getCompound('temples').put(f.key, t)
    } catch (e) { }
  }
  function readSeals(t) {
    let out = []
    try { let l = t.getList('seals', 10); for (let i = 0; i < l.size(); i++) { let c = l.getCompound(i); out.push([c.getInt('x'), c.getInt('y'), c.getInt('z')]) } } catch (e) { }
    return out
  }

  // ------------------------------------------------------------------ Vihitor himself
  let bodyType = undefined
  let bodies = undefined
  function bodyList() {
    if (bodies !== undefined) return bodies
    bodies = []
    let wanted = String(V.entity || 'auto')
    let ids = wanted === 'auto' ? PR.bodies.slice() : [wanted]
    ids.push(String(V.fallbackEntity || 'minecraft:husk'))
    if (ids.indexOf('minecraft:husk') < 0) ids.push('minecraft:husk')
    for (let i = 0; i < ids.length; i++) {
      try {
        let k = rl(ids[i])
        if (!BuiltInRegistries.ENTITY_TYPE.containsKey(k)) continue
        let type = BuiltInRegistries.ENTITY_TYPE.get(k)
        // a custom body without its attributes would crash the server when it is made: use the next one then
        if (DefaultAttributes != null && ids[i].indexOf('minecraft:') !== 0) {
          let ok = false
          try { ok = !!DefaultAttributes.hasSupplier(type) } catch (e) { ok = true }
          if (!ok) { console.warn('[STODD] Vihitor: ' + ids[i] + ' has no attributes, using the next body'); continue }
        }
        bodies.push({ id: ids[i], type: type, custom: ids[i].indexOf('minecraft:') !== 0 })
      } catch (e) { }
    }
    if (bodies.length === 0) console.error('[STODD] Vihitor: no entity type to give him a body')
    else console.info('[STODD] Vihitor bodies, best first: ' + bodies.map(b => b.id).join(', '))
    return bodies
  }
  function entityTypeFor() { let l = bodyList(); return bodyType != null ? bodyType : (l.length ? l[0] : null) }
  function isVihitor(e) {
    try { return e != null && !e.isPlayer() && e.getPersistentData().contains(PR.tag) } catch (x) { return false }
  }
  function setBase(e, attr, v) { try { let a = e.getAttribute(attr); if (a != null) a.setBaseValue(v) } catch (x) { } }
  let SANDE_UUID = UUID.fromString('a7b93c1e-5d2f-4e60-9a11-7c0de5a4d900')
  let P2_UUID = UUID.fromString('a7b93c1e-5d2f-4e60-9a11-7c0de5a4d901')
  function modifier(e, attr, uuid, name, amount) {
    try {
      let inst = e.getAttribute(attr)
      if (inst == null) return
      if (inst.getModifier(uuid) != null) inst.removeModifier(uuid)
      if (amount !== 0) inst.addTransientModifier(new AttributeModifier(uuid, name, amount, Operation.MULTIPLY_TOTAL))
    } catch (x) { }
  }
  function equipFallback(e) {
    // the vanilla body gets the look as far as vanilla allows: a white captain's coat, gold, and a netherite fist
    try {
      let coat = Item.of('minecraft:leather_chestplate', '{display:{color:15790320}}')
      e.setItemSlot(Java.loadClass('net.minecraft.world.entity.EquipmentSlot').CHEST, coat)
      e.setItemSlot(Java.loadClass('net.minecraft.world.entity.EquipmentSlot').HEAD, Item.of('minecraft:golden_helmet'))
      e.setItemSlot(Java.loadClass('net.minecraft.world.entity.EquipmentSlot').MAINHAND, Item.of('minecraft:netherite_axe'))
      ;['CHEST', 'HEAD', 'MAINHAND'].forEach(s => { try { e.setDropChance(Java.loadClass('net.minecraft.world.entity.EquipmentSlot')[s], 0) } catch (x) { } })
    } catch (x) { }
    try { run(e.getServer(), 'scale set pehkui:base 1.35 ' + S.uuidOf(e)) } catch (x) { }
  }
  function makeBoss(f) {
    let list = bodyList()
    let why = []
    for (let i = 0; i < list.length; i++) {
      let r = null
      try { r = makeBody(f, list[i]) } catch (x) { r = { why: 'error: ' + x } }
      if (r != null && r.e != null) {
        if (bodyType !== list[i]) { bodyType = list[i]; console.info('[STODD] Vihitor uses ' + list[i].id) }
        return r.e
      }
      let w = list[i].id + ' - ' + (r != null && r.why ? r.why : 'unknown')
      why.push(w)
      console.error('[STODD] Vihitor body ' + w)
    }
    f.formWhy = list.length ? why.join('; ') : 'no usable entity type is registered'
    return null
  }
  function makeBody(f, bt) {
    let e = bt.type.create(f.level)
    if (e == null) return { why: 'the game could not create it' }
    let pd = e.getPersistentData()
    pd.putString(PR.tag, f.key)
    pd.putString('stodd_boss_id', BOSS_ID)
    pd.putString('stodd_boss_name', NAME)
    pd.putString('stodd_bname', NAME)
    pd.putInt('stodd_blvl', 1)
    pd.putBoolean('stodd_fixedlvl', true)
    let misplaced = place(e, f.spawn.x, f.spawn.y, f.spawn.z, 180, 0, false)
    if (misplaced != null) return { why: 'could not put it in place: ' + misplaced }
    setBase(e, Attributes.MAX_HEALTH, HP)
    setBase(e, Attributes.ATTACK_DAMAGE, num(V.attack, 30))
    setBase(e, Attributes.ARMOR, num(V.armor, 20))
    setBase(e, Attributes.ARMOR_TOUGHNESS, num(V.toughness, 12))
    setBase(e, Attributes.MOVEMENT_SPEED, num(V.speed, 0.32))
    setBase(e, Attributes.KNOCKBACK_RESISTANCE, 1)
    setBase(e, Attributes.FOLLOW_RANGE, 64)
    try { setBase(e, Attributes.ATTACK_KNOCKBACK, 1.5) } catch (x) { }
    try { setBase(e, Attributes.SPAWN_REINFORCEMENTS_CHANCE, 0) } catch (x) { }
    try { e.setHealth(HP) } catch (x) { }
    try { e.setCustomName(Text.gold(NAME).bold()) } catch (x) { try { e.setCustomName(Text.of(NAME)) } catch (x2) { } }
    try { e.setCustomNameVisible(true) } catch (x) { }
    try { e.setPersistenceRequired() } catch (x) { }
    try { e.setBaby(false) } catch (x) { }
    try { e.setCanPickUpLoot(false) } catch (x) { }
    if (!bt.custom) equipFallback(e)
    let added = null
    spawnGate = f
    try { added = f.level.addFreshEntity(e) } finally { spawnGate = null }
    if (added === false || String(added) === 'false') return { why: 'the spawn was cancelled (a mod or script refused it)' }
    let gone = false
    try { gone = !!e.isRemoved() } catch (x) { }
    if (gone) return { why: 'it was removed right after spawning' }
    if (!bt.custom) equipFallback(e)
    return { e: e }
  }

  // ------------------------------------------------------------------ the boss bar
  function makeBar(f) {
    if (BossEvent == null) return null
    try {
      let b = new BossEvent(component({ text: NAME, color: 'gold', bold: true, extra: [{ text: '   \u0E3F' + berries(BOUNTY), color: 'yellow', bold: false }] }),
        BarColor.YELLOW, BarOverlay.NOTCHED_10)
      try { b.setDarkenScreen(true) } catch (e) { }
      return b
    } catch (e) { S.log('vihitor bar ' + e); return null }
  }
  function updateBar(f) {
    if (f.bar == null) return
    try {
      if (f.boss != null && f.boss.isAlive()) f.bar.setProgress(Math.max(0, Math.min(1, Number(f.boss.getHealth()) / Number(f.boss.getMaxHealth()))))
      let near = new Set()
      playersIn(f.level).forEach(p => {
        if (hdist(P(p), f.c) <= RA + 40 && Math.abs(Number(p.getY()) - f.floorY) <= 64) { near.add(S.uuidOf(p)); f.bar.addPlayer(p) }
      })
      let gone = []
      f.bar.getPlayers().forEach(p => { if (!near.has(S.uuidOf(p))) gone.push(p) })
      gone.forEach(p => f.bar.removePlayer(p))
    } catch (e) { oops(f, 'boss bar', e) }
  }
  function dropBar(f) { try { if (f.bar != null) f.bar.removeAllPlayers() } catch (e) { } f.bar = null }

  // ------------------------------------------------------------------ who is fighting
  function inArena(f, p) {
    let q = P(p)
    return hdist(q, f.c) <= RA + 1.5 && q.y >= f.floorY - 2 && q.y <= f.floorY + 30
  }
  function inTemple(f, p) {
    let q = P(p)
    return hdist(q, f.c) <= RA + 30 && q.y >= f.floorY - 4 && q.y <= f.sealY + 40
  }
  function fighters(f) { return playersIn(f.level).filter(p => alivePlayer(p) && inArena(f, p)) }
  function watchers(f) { return playersIn(f.level).filter(p => alivePlayer(p) && inTemple(f, p)) }
  function pick(list) { return list.length === 0 ? null : list[Math.floor(Math.random() * list.length)] }
  function nearest(f, list) {
    let best = null, bd = 1e9, b = P(f.boss)
    list.forEach(p => { let d = dist3(P(p), b); if (d < bd) { bd = d; best = p } })
    return best
  }

  // ------------------------------------------------------------------ abilities
  // Each one: { phase, cd: [phase one, phase two] ticks, ready(f) -> target or true, start(f, c), tick(f, c) -> true when done }
  function face(boss, to) {
    let b = P(boss)
    let yaw = Math.atan2(-(to.x - b.x), to.z - b.z) * 180 / 3.141592653589793
    faceYaw(boss, yaw)
  }
  function root(f) {
    try { f.boss.getNavigation().stop() } catch (e) { }
    try { let v = f.boss.getDeltaMovement(); f.boss.setDeltaMovement(new Vec3(0, Number(v.y()), 0)) } catch (e) { }
  }
  // Between his moves the Zombie AI walks him to a fighter. engage() keeps that honest: the target is always a player in
  // his arena (the nearest, re-checked every 2 s), the path is renewed every half second, a stall (no headway while still out
  // of reach) has him walk there by hand, and close up he turns to face whoever he is fighting.
  // His AI is switched off only for the intro: if it is still off afterwards, it is switched back on (by command if need be).
  // living creatures in the arena other than players, his own afterimages and other bosses of his kind (checked once a second)
  function otherPrey(f) {
    if (f.preyAt != null && f.t - f.preyAt < 20) return f.prey || []
    f.preyAt = f.t
    let out = []
    if (V.targetMobs === false) return (f.prey = out)
    let list = null
    try { list = f.level.getEntitiesWithin(f.boss.boundingBox.inflate(RA + 4)) } catch (e) { return (f.prey = out) }
    let arr = list == null ? [] : (typeof list.toArray === 'function' ? list.toArray() : list)
    for (let i = 0; i < arr.length && out.length < 12; i++) {
      let e = arr[i]
      try {
        if (e == null || e === f.boss || e.isPlayer() || !e.isLiving() || !e.isAlive() || isVihitor(e)) continue
        let id = S.typeId ? String(S.typeId(e)) : ''
        if (/armor_stand|_echo$/.test(id)) continue
        try { if (e.isInvulnerable()) continue } catch (x) { }
        if (!inArena(f, e)) continue
        out.push(e)
      } catch (x) { }
    }
    return (f.prey = out)
  }
  function engage(f, live) {
    let b = f.boss
    if (b == null) return
    if (live.length === 0 && otherPrey(f).length === 0) return
    let me = P(b)
    if (f.t % 40 === 0) {
      let off = false
      try { off = !!b.isNoAi() } catch (e) { }
      if (off) {
        try { b.setNoAi(false) } catch (e) { }
        try { off = !!b.isNoAi() } catch (e) { off = false }
        if (off) inDim(f, 'data merge entity ' + S.uuidOf(b) + ' {NoAI:0b}')
      }
    }
    // players first; other creatures in his arena (pets, mobs, golems) are fair game too
    let prey = live.concat(otherPrey(f))
    let tgt = null
    try { tgt = b.getTarget() } catch (e) { }
    let tid = tgt == null ? '' : S.uuidOf(tgt)
    let valid = tgt != null && prey.some(p => S.uuidOf(p) === tid)
    if (!valid || f.t % 40 === 0) {
      let n = nearest(f, prey)
      if (n != null && (!valid || (S.uuidOf(n) !== tid && dist3(P(n), me) + 4 < dist3(P(tgt), me)))) {
        try { b.setTarget(n) } catch (e) { }
        tgt = n
        f.engagePath = -100
      }
    }
    if (tgt == null) return
    let q = P(tgt), d = hdist(q, me)
    if (d <= 2.8) {
      face(b, q)
      f.engageFrom = null
      f.engageManual = null
      return
    }
    // running at it: turned to it (the walk would otherwise keep whatever way the path last pointed)
    if (f.t % 2 === 0) face(b, q)
    if (f.t - (f.engagePath || -100) >= 10) {
      f.engagePath = f.t
      let nav = null
      try { nav = b.getNavigation() } catch (e) { }
      if (nav != null) {
        let went = false
        try { went = !!nav.moveTo(tgt, 1.0) } catch (e) { }
        if (!went) { try { nav.moveTo(q.x, q.y, q.z, 1.0) } catch (e) { } }
      }
    }
    // stalled (no headway for half a second while still out of reach): he walks there by hand for up to 3 s, stepping up
    // when the target stands higher, until the pathfinder gets going again
    if (f.engageFrom == null || f.t - f.engageFrom.t >= 10) {
      if (f.engageFrom != null && hdist(me, f.engageFrom) < 0.5) f.engageManual = f.t + 60
      f.engageFrom = { x: me.x, z: me.z, t: f.t }
    }
    if (f.engageManual != null && f.t < f.engageManual) {
      face(b, q)
      let k = 0.28 / Math.max(0.001, d)
      let up = 0
      try { up = q.y > me.y + 0.6 && b.onGround() && f.t % 10 === 0 ? 0.42 : 0 } catch (e) { }
      try { let v = b.getDeltaMovement(); b.setDeltaMovement(new Vec3((q.x - me.x) * k, up > 0 ? up : Number(v.y()), (q.z - me.z) * k)) } catch (e) { }
    }
  }
  // the pose for each move: the client plays the matching animation (stodd_startup.js, STODD_VIHITOR_POSES)
  let MOVE_POSE = { quake_charge: 'ROARING', quake_release: 'CROUCHING', slam: 'LONG_JUMPING', heaven: 'CROAKING', roar: 'EMERGING',
    kneel: 'SITTING', sprint: 'SPIN_ATTACK', whip: 'USING_TONGUE', aim: 'SNIFFING', grab: 'DIGGING', none: 'STANDING' }
  function pose(f, move) { try { f.boss.setPose(Pose[MOVE_POSE[move] || move]) } catch (e) { } }
  function yawOf(e) { try { return Number(e.getYRot()) } catch (x) { return 0 } }

  // ------------------------------------------------------------------ Sandevistan afterimages
  // Edgerunner-style: tinted see-through copies of him (stodd:vihitor_echo, marker armour stands that are never saved),
  // a new hue each one; each lives about 12 ticks (made in groups of 4 ticks, a group is killed 3 groups later)
  function leaveEcho(f, at, yaw) {
    if (!ECHOES) return
    if (!HAS_ECHO) { particle(f, 'minecraft:dust 0.1 1 0.6 1.2', at.x, at.y + 1.2, at.z, 0.25, 0.6, 0.25, 0, 10); return }
    let g = Math.floor(f.t / 4) % 8
    inDim(f, 'summon ' + ECHO + ' ' + f1(at.x) + ' ' + f1(at.y) + ' ' + f1(at.z) + ' {Marker:1b,NoGravity:1b,Invulnerable:1b,Silent:1b,Rotation:[' +
      f1(yaw) + 'f,0f],Tags:["stodd_echo","stodd_echo_' + g + '"]}')
    f.echoes = true
    f.echoUntil = f.t + 16
  }
  function echoLine(f, a, b, yaw, n) {
    for (let i = 0; i < n; i++) {
      let k = (i + 0.5) / n
      leaveEcho(f, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }, yaw)
    }
  }
  function ageEchoes(f) {
    if (!f.echoes || !HAS_ECHO) return
    if (f.t > (f.echoUntil || 0)) { clearEchoes(f); return }
    if (f.t % 4 === 0) inDim(f, 'kill @e[type=' + ECHO + ',tag=stodd_echo_' + ((Math.floor(f.t / 4) + 5) % 8) + ']')
  }
  function clearEchoes(f) {
    if (!f.echoes || !HAS_ECHO) return
    inDim(f, 'kill @e[type=' + ECHO + ',tag=stodd_echo]')
    f.echoes = false
  }
  // Edgerunner's lightning sparks (its palladium layer: core #067D00, glow #28850C)
  function sparks(f, q, n) {
    particle(f, 'minecraft:dust 0.03 0.49 0 1.3', q.x, q.y + 1.3, q.z, 0.35, 0.8, 0.35, 0, n)
    particle(f, 'minecraft:dust 0.16 0.52 0.05 0.9', q.x, q.y + 1.3, q.z, 0.45, 0.9, 0.45, 0, n)
    particle(f, 'minecraft:electric_spark', q.x, q.y + 1.2, q.z, 0.4, 0.8, 0.4, 0.05, Math.max(1, n >> 1))
  }

  // ------------------------------------------------------------------ Haki
  // Conqueror's: True Prime Piece's burst effects; players reel (its Conqueror's screen), weak creatures drop
  function conquer(f, strong) {
    if (!CONQ || f.boss == null) return
    // his Conqueror's Haki judges every Domain Expansion near him by level (25_domain_clash.js): his is vihitor.hakiLevel
    if (S.conquerorsBurst && V.breaksDomains !== false) { try { S.conquerorsBurst(f.boss, num(V.hakiLevel, 20), RA + 12) } catch (e) { } }
    let b = P(f.boss)
    fxOn(f, f.boss, 'conqstartup', 1)
    fxOn(f, f.boss, strong ? 'conqred' : 'conqclash', 1)
    if (!modsOn()) {
      particle(f, 'minecraft:dust 0.6 0 0.1 2', b.x, b.y + 1.4, b.z, 3, 1.5, 3, 0, 60)
      particle(f, 'minecraft:sonic_boom', b.x, b.y + 1.4, b.z, 0, 0, 0, 0, 1)
    }
    modSound(f, 'trueprimepiecetwo:conqburstsfx', 'minecraft:entity.warden.sonic_boom', b.x, b.y, b.z, 3, 0.8)
    watchers(f).forEach(p => {
      effect(p, 'trueprimepiecetwo:conqhakiimpactt', strong ? 40 : 24, 0)
      effect(p, 'minecraft:slowness', strong ? 50 : 30, 1)
      shake(p, strong ? 24 : 12)
      try { p.setStatusMessage(Text.red("Conqueror's Haki").append(Text.gray(' - the air itself bows to ' + NAME))) } catch (e) { }
    })
    let list = null
    try { list = f.level.getEntitiesWithin(f.boss.boundingBox.inflate(RA + 8)) } catch (e) { return }
    let arr = list == null ? [] : (typeof list.toArray === 'function' ? list.toArray() : list)
    let n = 0
    for (let i = 0; i < arr.length && n < 24; i++) {
      let e = arr[i]
      try {
        if (e == null || e.isPlayer() || !e.isLiving() || isVihitor(e) || S.typeId(e) === ECHO) continue
        if ((S.isBoss && S.isBoss(e)) || Number(e.getMaxHealth()) > 40) continue
        effect(e, 'trueprimepiecetwo:sleepeffect', 160, 0)
        effect(e, 'minecraft:slowness', 160, 5)
        effect(e, 'minecraft:weakness', 160, 2)
        n++
      } catch (x) { }
    }
  }
  // Observation: called from 22_mastery.js (LivingAttackEvent) before the blow lands; returns true when he slipped it
  let prevAttacked = S.bossAttackedHook
  S.bossAttackedHook = function (event) {
    let v = event.getEntity()
    if (!isVihitor(v)) return prevAttacked ? prevAttacked(event) : false
    let f = fights.get(String(v.getPersistentData().getString(PR.tag)))
    if (f == null || f.state !== 'fight' || f.heartAt >= 0 || f.boss == null) return false
    let pl = S.responsiblePlayer(event.getSource())
    if (pl == null) return false
    let chance = f.phase === 2 ? KEN2 : KEN
    if (chance <= 0 || f.t < (f.kenUntil || 0) || Math.random() >= chance) return false
    if (f.cast != null && (f.cast.name === 'heaven_shatter' || f.cast.name === 'seismic_slam' || f.cast.name === 'conquerors_haki')) return false
    f.kenUntil = f.t + 50
    event.setCanceled(true)
    sidestep(f, pl)
    return true
  }
  function sidestep(f, pl) {
    let b = P(f.boss), q = P(pl)
    let dx = b.x - q.x, dz = b.z - q.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz))
    let side = Math.random() < 0.5 ? 1 : -1
    let tx = b.x - dz / d * 2.4 * side, tz = b.z + dx / d * 2.4 * side
    if (hdist({ x: tx, z: tz }, f.c) > RA - 1) { tx = b.x + dz / d * 2.4 * side; tz = b.z - dx / d * 2.4 * side }
    leaveEcho(f, b, yawOf(f.boss))
    place(f.boss, tx, b.y, tz, null, null, true)
    face(f.boss, q)
    particle(f, 'minecraft:end_rod', b.x, b.y + 1.2, b.z, 0.3, 0.7, 0.3, 0.02, 8)
    sound(f, 'minecraft:entity.illusioner.mirror_move', b.x, b.y, b.z, 2, 1.4)
    try { pl.setStatusMessage(Text.aqua('Observation Haki: ').append(Text.white(NAME + ' saw it coming'))) } catch (e) { }
  }
  function swing(f) { try { f.boss.swing(InteractionHand.MAIN_HAND, true) } catch (e) { try { f.boss.swing(InteractionHand.MAIN_HAND) } catch (e2) { } } }

  let A = {}
  // GURA GURA: Quake Fist - the fist cocked, orbs of tremor round it (True Prime Piece's Gura charge), then the air cracks
  A.quake_fist = {
    cd: [120, 90],
    ready: f => { let t = nearest(f, fighters(f)); return t != null && dist3(P(t), P(f.boss)) <= 8 ? t : null },
    start: (f, c) => {
      pose(f, 'quake_charge')
      fxOn(f, f.boss, 'guracharge1', 1)
      modSound(f, 'trueprimepiecetwo:guracharge', 'minecraft:block.respawn_anchor.charge', c.b.x, c.b.y + 2, c.b.z, 2, 0.8)
    },
    tick: (f, c) => {
      let b = P(f.boss)
      if (c.t < 14) {
        root(f)
        if (c.target != null && c.target.isAlive()) face(f.boss, P(c.target))
        if (c.t === 5) {
          fxOn(f, f.boss, 'pguracharge7', 1)
          modSound(f, 'trueprimepiecetwo:guraorbform', 'minecraft:block.beacon.power_select', b.x, b.y + 1.5, b.z, 1.6, 1.0)
        }
        if (!modsOn() || c.t % 3 === 0) particle(f, 'minecraft:electric_spark', b.x, b.y + 1.8, b.z, 0.6, 0.6, 0.6, 0.1, modsOn() ? 2 : 6)
        return false
      }
      if (c.t === 14) {
        pose(f, 'quake_release')
        swing(f)
        let yaw = (yawOf(f.boss) + 90) * 3.141592653589793 / 180
        let dir = { x: Math.cos(yaw), z: Math.sin(yaw) }
        fxOn(f, f.boss, 'guraglass1', 1.4)
        fxOn(f, f.boss, 'gurashocks', 1)
        if (!modsOn()) {
          for (let k = 1; k <= 3; k++) particle(f, 'minecraft:sonic_boom', b.x + dir.x * k * 2.2, b.y + 1.6, b.z + dir.z * k * 2.2, 0, 0, 0, 0, 1)
          particle(f, 'minecraft:explosion', b.x + dir.x * 2, b.y + 1.4, b.z + dir.z * 2, 0.4, 0.4, 0.4, 0, 3)
        } else particle(f, 'minecraft:sonic_boom', b.x + dir.x * 2.2, b.y + 1.6, b.z + dir.z * 2.2, 0, 0, 0, 0, 1)
        modSound(f, 'trueprimepiecetwo:gurasmashlong', 'minecraft:entity.warden.sonic_boom', b.x, b.y, b.z, 3, 0.9)
        sound(f, 'minecraft:entity.generic.explode', b.x, b.y, b.z, 2, 0.6)
        fighters(f).forEach(p => {
          let q = P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz)
          if (d > 10 || d < 0.01) return
          let dot = (dx * dir.x + dz * dir.z) / d
          if (dot < 0.55 && d > 2.5) return
          hit(f, p, 24)
          push(p, dx / d * 2.4, 0.55, dz / d * 2.4)
          fxOn(f, p, 'impact', 1)
          shake(p, 15)
        })
      }
      return c.t >= 24
    }
  }
  // GURA GURA: Seismic Slam - he coils, leaps, and hammers the floor; a quake races out over it (jump over the ring)
  A.seismic_slam = {
    cd: [320, 230],
    ready: f => fighters(f).length > 0,
    start: (f, c) => {
      pose(f, 'slam')
      modSound(f, 'trueprimepiecetwo:guracharge', 'minecraft:entity.ravager.roar', c.b.x, c.b.y, c.b.z, 3, 0.6)
      fxOn(f, f.boss, 'guracharge1', 1)
      c.hitSet = new Set()
    },
    tick: (f, c) => {
      let b = P(f.boss)
      if (c.t < 22) {
        root(f)
        particle(f, 'minecraft:cloud', b.x, b.y + 0.2, b.z, 1.2, 0.1, 1.2, 0.02, modsOn() ? 2 : 6)
        if (c.t % 5 === 0) sound(f, 'minecraft:block.stone.break', b.x, b.y, b.z, 2, 0.5)
        return false
      }
      if (c.t === 22) {
        push(f.boss, 0, 0.95, 0)
        fxOn(f, f.boss, 'guraupboomy', 0)
        modSound(f, 'trueprimepiecetwo:gurajump', 'minecraft:entity.ravager.roar', b.x, b.y, b.z, 3, 0.7)
        return false
      }
      if (c.t < 32) return false
      if (c.t === 32) {
        c.o = { x: b.x, z: b.z }
        modSound(f, 'trueprimepiecetwo:gslamheavy', 'minecraft:entity.generic.explode', b.x, b.y, b.z, 3, 0.6)
        modSound(f, 'trueprimepiecetwo:ghugeexplosion', 'minecraft:entity.warden.sonic_boom', b.x, b.y, b.z, 3, 0.6)
        fxAt(f, 'mediumgroundboomshakalaka', b.x, f.floorY + 0.1, b.z)
        fxAt(f, 'groundcrack', b.x, f.floorY + 0.1, b.z)
        fxOn(f, f.boss, 'gurashocks', 0.2)
        particle(f, 'minecraft:explosion_emitter', b.x, f.floorY + 0.5, b.z, 0, 0, 0, 0, 1)
        c.r = 1.5
      }
      if (c.t === 38) pose(f, 'none')
      c.r += 1.4
      let n = Math.max(8, Math.min(20, Math.round(c.r * 1.2)))
      for (let i = 0; i < n; i++) {
        let a = i / n * 3.141592653589793 * 2 + c.t * 0.3
        let x = c.o.x + Math.cos(a) * c.r, z = c.o.z + Math.sin(a) * c.r
        if (hdist({ x: x, z: z }, f.c) > RA) continue
        particle(f, 'minecraft:block minecraft:polished_blackstone', x, f.floorY + 0.3, z, 0.3, 0.3, 0.3, 0.2, modsOn() ? 2 : 4)
        if (i % 4 === 0) particle(f, 'minecraft:poof', x, f.floorY + 0.4, z, 0.2, 0.1, 0.2, 0.02, 2)
      }
      if (c.t % 4 === 0) {
        for (let k = 0; k < 3; k++) {
          let a = Math.random() * 3.141592653589793 * 2
          let x = c.o.x + Math.cos(a) * c.r, z = c.o.z + Math.sin(a) * c.r
          if (hdist({ x: x, z: z }, f.c) <= RA) fxAt(f, 'groundcrack', x, f.floorY + 0.1, z)
        }
      }
      fighters(f).forEach(p => {
        let k = S.uuidOf(p)
        if (c.hitSet.has(k)) return
        let q = P(p), d = hdist(q, c.o)
        if (Math.abs(d - c.r) > 1.6) return
        if (!grounded(p) && q.y - f.floorY > 0.7) return
        c.hitSet.add(k)
        hit(f, p, 20)
        let dx = q.x - c.o.x, dz = q.z - c.o.z, dd = Math.max(0.1, Math.sqrt(dx * dx + dz * dz))
        push(p, dx / dd * 0.6, 1.15, dz / dd * 0.6)
        shake(p, 15)
      })
      return c.r > RA + 3
    }
  }
  // room for him (2.6 blocks tall) at x y z: three blocks he can stand in. Unknown = room (never stops the move)
  let ROOMY = /(^minecraft:(air|cave_air|void_air|light)$|grass$|fern$|flower|torch|^minecraft:snow$|carpet|vine|button|rail|sign|banner|tulip|poppy|dandelion|orchid|allium|bluet|daisy|cornflower|lily_of|rose$|bush$|sapling|mushroom$|cobweb|lantern$|chain$)/
  function roomy(f, x, y, z) {
    try {
      for (let k = 0; k < 3; k++) {
        let id = String(f.level.getBlock(Math.floor(x), Math.floor(y) + k, Math.floor(z)).id)
        if (id !== '' && id !== 'undefined' && !ROOMY.test(id)) return false
      }
    } catch (e) { }
    return true
  }
  // SANDEVISTAN (QianT Warp Dancer): time slows for everyone else; he sprints in Edgerunner's afterimages, blinks behind
  // his targets and strikes
  A.sandevistan = {
    cd: [460, 330],
    ready: f => fighters(f).length > 0,
    start: (f, c) => {
      c.len = f.phase === 2 ? 130 : 95
      c.last = P(f.boss)
      pose(f, 'sprint')
      modSound(f, 'project_edgerunner:sandevistan_activation', 'minecraft:block.beacon.activate', c.b.x, c.b.y, c.b.z, 3, HAS_EDGE ? 1 : 1.8)
      sound(f, 'minecraft:entity.illusioner.mirror_move', c.b.x, c.b.y, c.b.z, 3, 0.6)
      sparks(f, c.b, 10)
      fighters(f).forEach(p => {
        effect(p, 'minecraft:slowness', c.len, f.phase === 2 ? 2 : 1)
        effect(p, 'minecraft:mining_fatigue', c.len, 1)
        try { p.setStatusMessage(Text.green('SANDEVISTAN ').append(Text.white('- time slows around you...'))) } catch (e) { }
      })
      modifier(f.boss, Attributes.MOVEMENT_SPEED, SANDE_UUID, 'stodd vihitor sandevistan', 1.4)
    },
    tick: (f, c) => {
      let b = P(f.boss)
      if (c.t % 2 === 0) {
        sparks(f, b, 2)
        if (dist3(b, c.last) > 0.35) { leaveEcho(f, c.last, yawOf(f.boss)); c.last = b }
      }
      if (c.t > 8 && c.t % 18 === 0) {
        let t = pick(fighters(f))
        if (t != null) {
          let q = P(t)
          let yaw = yawOf(t) * 3.141592653589793 / 180
          // 3.11: behind you if there is room for him there (3 blocks of air), else beside you, else in front, else where
          // you stand - before, a player with their back to a wall put him inside it
          let y0 = Math.max(f.floorY, q.y), tx = q.x, tz = q.z
          let ways = [[Math.sin(yaw), -Math.cos(yaw)], [Math.cos(yaw), Math.sin(yaw)], [-Math.cos(yaw), -Math.sin(yaw)], [-Math.sin(yaw), Math.cos(yaw)]]
          for (let k = 0; k < ways.length; k++) {
            let x = q.x + ways[k][0] * 1.6, z = q.z + ways[k][1] * 1.6
            if (hdist({ x: x, z: z }, f.c) > RA - 1 || !roomy(f, x, y0, z)) continue
            tx = x; tz = z
            break
          }
          let from = { x: b.x, y: b.y, z: b.z }
          let to = { x: tx, y: y0, z: tz }
          echoLine(f, from, to, yawOf(f.boss), Math.max(2, Math.min(6, Math.round(dist3(from, to) / 2.2))))
          let bad = place(f.boss, to.x, to.y, to.z, null, null, true)
          if (bad != null) oops(f, 'sandevistan dash', bad)
          // no run-up carried through the blink, and no path left from before it
          try { f.boss.setDeltaMovement(new Vec3(0, 0, 0)) } catch (e) { }
          try { f.boss.getNavigation().stop() } catch (e) { }
          c.last = P(f.boss)
          if (!HAS_ECHO || !ECHOES) line(f, 'minecraft:dust 0.2 1 0.7 1.5', { x: from.x, y: from.y + 1.2, z: from.z }, { x: tx, y: q.y + 1.2, z: tz }, 0.8, 1)
          sound(f, 'minecraft:entity.enderman.teleport', tx, q.y, tz, 2, 1.6)
          sound(f, 'minecraft:entity.player.attack.sweep', tx, q.y, tz, 2, 0.7)
          face(f.boss, q)
          swing(f)
          hit(f, t, 12)
          effect(t, 'minecraft:slowness', 12, 4)
        }
      }
      return c.t >= c.len
    },
    end: f => {
      modifier(f.boss, Attributes.MOVEMENT_SPEED, SANDE_UUID, '', 0)
      pose(f, 'none')
      let b = P(f.boss)
      modSound(f, 'project_edgerunner:sandevistan_exit', 'minecraft:block.beacon.deactivate', b.x, b.y, b.z, 2, HAS_EDGE ? 1 : 1.6)
    }
  }
  // CYBERWARE: Monowire - the Gorilla Arm lashes the one furthest away (or out of the arena) and drags them in
  A.monowire = {
    cd: [140, 110],
    ready: f => {
      let b = P(f.boss), best = null, bd = 0
      watchers(f).forEach(p => {
        let q = P(p), d = dist3(q, b)
        // out of the arena the wire only reaches those who hit him in the last 10 s (not friends waiting in the hall)
        if (!inArena(f, p) && f.t - (f.lastHit[S.uuidOf(p)] || -9999) > 200) return
        let away = !inArena(f, p) || q.y - f.floorY > 7
        let score = away ? d + 100 : d
        if (d >= 7 && d <= 48 && score > bd) { bd = score; best = p }
      })
      return best
    },
    start: (f, c) => { pose(f, 'whip'); sound(f, 'minecraft:entity.fishing_bobber.throw', c.b.x, c.b.y, c.b.z, 2, 0.5) },
    tick: (f, c) => {
      let t = c.target
      if (t == null || !t.isAlive()) return true
      let a = eye(f.boss), q = P(t)
      face(f.boss, q)
      if (c.t < 10) { root(f); if (c.t % 2 === 0) line(f, 'minecraft:dust 1 0.1 0.25 1', a, { x: q.x, y: q.y + 1, z: q.z }, 1.2, 1); return false }
      if (c.t === 10) {
        line(f, 'minecraft:crit', a, { x: q.x, y: q.y + 1, z: q.z }, 0.7, 1)
        sound(f, 'minecraft:item.trident.riptide_1', q.x, q.y, q.z, 2, 0.6)
        sound(f, 'minecraft:entity.fishing_bobber.retrieve', a.x, a.y, a.z, 2, 0.5)
        hit(f, t, 10)
        effect(t, 'minecraft:slowness', 30, 1)
        if (!inArena(f, t)) {
          // out of reach above or around the arena: the wire drags them down to him
          let bad = place(t, a.x + (Math.random() - 0.5) * 3, f.floorY + 0.2, a.z + (Math.random() - 0.5) * 3, null, null, true)
          if (bad != null) oops(f, 'monowire drag', bad)
          try { t.setStatusMessage(Text.red('The monowire drags you down into the arena!')) } catch (e) { }
        } else {
          let dx = a.x - q.x, dz = a.z - q.z, d = Math.max(0.5, Math.sqrt(dx * dx + dz * dz))
          push(t, dx / d * Math.min(2.4, d * 0.22), 0.45, dz / d * Math.min(2.4, d * 0.22))
        }
      }
      return c.t >= 16
    }
  }
  // CYBERWARE: Smart-Link guns - a laser lock, then a burst that only hits with a clear line of sight (hide behind the pillars)
  A.smart_link = {
    cd: [210, 160],
    ready: f => { let l = fighters(f).filter(p => dist3(P(p), P(f.boss)) > 5); return pick(l) },
    start: (f, c) => { pose(f, 'aim'); c.shots = f.phase === 2 ? 8 : 6; sound(f, 'minecraft:block.note_block.bit', c.b.x, c.b.y, c.b.z, 2, 0.6) },
    tick: (f, c) => {
      let t = c.target
      if (t == null || !t.isAlive()) return true
      let a = eye(f.boss), q = P(t), aim = { x: q.x, y: q.y + 1.1, z: q.z }
      face(f.boss, q)
      if (c.t < 20) {
        root(f)
        if (c.t % 3 === 0) { line(f, 'minecraft:dust 1 0 0 0.8', a, aim, 1.0, 1); sound(f, 'minecraft:block.note_block.bit', a.x, a.y, a.z, 1.5, 0.6 + c.t / 20) }
        return false
      }
      let k = c.t - 20
      if (k % 3 === 0 && k / 3 < c.shots) {
        let clear = true
        try { clear = !!f.boss.hasLineOfSight(t) } catch (e) { }
        line(f, 'minecraft:electric_spark', a, aim, 0.9, 1)
        sound(f, 'minecraft:entity.firework_rocket.blast', a.x, a.y, a.z, 2, 1.6)
        if (clear) hit(f, t, 6)
        else particle(f, 'minecraft:crit', aim.x, aim.y, aim.z, 0.3, 0.3, 0.3, 0.2, 6)
      }
      return k / 3 >= c.shots
    }
  }
  // GURA GURA (phase two): Air Grab - he seizes the air, the arena tilts towards him, then the sky cracks and a quake
  // bursts out in every direction
  A.air_grab = {
    phase: 2,
    cd: [999999, 360],
    ready: f => fighters(f).length > 0,
    start: (f, c) => {
      pose(f, 'grab')
      fxOn(f, f.boss, 'pgurachargecirc5', 1)
      modSound(f, 'trueprimepiecetwo:guracharge', 'minecraft:entity.evoker.prepare_summon', c.b.x, c.b.y, c.b.z, 3, 0.6)
    },
    tick: (f, c) => {
      let b = P(f.boss)
      root(f)
      if (c.t < 16) {
        fighters(f).forEach(p => {
          let q = P(p), dx = b.x - q.x, dz = b.z - q.z, d = Math.max(0.5, Math.sqrt(dx * dx + dz * dz))
          if (d > 3) push(p, dx / d * 0.55, 0.05, dz / d * 0.55)
          if (c.t % 4 === 0) line(f, 'minecraft:cloud', { x: q.x, y: q.y + 1, z: q.z }, { x: b.x, y: b.y + 1, z: b.z }, 2, 1)
        })
        return false
      }
      if (c.t === 16) {
        swing(f)
        fxOn(f, f.boss, 'guraglass', 1.5)
        fxOn(f, f.boss, 'gurafinalblim', 1)
        modSound(f, 'trueprimepiecetwo:gurasmashloud', 'minecraft:entity.warden.sonic_boom', b.x, b.y, b.z, 3, 0.6)
        sound(f, 'minecraft:entity.generic.explode', b.x, b.y, b.z, 3, 0.7)
        if (!modsOn()) {
          for (let i = 0; i < 8; i++) {
            let a = i * 3.141592653589793 / 4
            particle(f, 'minecraft:sonic_boom', b.x + Math.cos(a) * 3, b.y + 1.4, b.z + Math.sin(a) * 3, 0, 0, 0, 0, 1)
          }
        }
        fighters(f).forEach(p => {
          let q = P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz))
          if (d > 7) return
          hit(f, p, 24)
          push(p, dx / d * 2.6, 0.6, dz / d * 2.6)
          fxOn(f, p, 'impact', 1)
          shake(p, 20)
        })
      }
      return c.t >= 26
    }
  }
  // GURA GURA (phase two): Heaven Shatter - he grips the sky and drags it down; the ceiling cracks and comes down where
  // you stand, and the whole floor quakes (True Prime Piece's Heaven and Earth: the world shakes and turns over)
  A.heaven_shatter = {
    phase: 2,
    cd: [999999, 560],
    ready: f => fighters(f).length > 0,
    start: (f, c) => {
      pose(f, 'heaven')
      fxOn(f, f.boss, 'heavencharge2', 1)
      fxOn(f, f.boss, 'heavencharge', 1)
      modSound(f, 'trueprimepiecetwo:guracharge', 'minecraft:entity.ender_dragon.growl', c.b.x, c.b.y, c.b.z, 4, 0.5)
      modSound(f, 'trueprimepiecetwo:earthquake', 'minecraft:entity.ender_dragon.growl', c.b.x, c.b.y, c.b.z, 4, 0.8)
      say(f, pick(['Feel the heavens split!', 'This whole island trembles at my word!', 'Kneel before the strongest!']))
      c.spots = []
      fighters(f).forEach(p => { let q = P(p); c.spots.push({ x: q.x, z: q.z }) })
      for (let i = 0; i < 5; i++) {
        let a = Math.random() * 3.141592653589793 * 2, r = Math.random() * (RA - 4)
        c.spots.push({ x: f.c.x + Math.cos(a) * r, z: f.c.z + Math.sin(a) * r })
      }
    },
    tick: (f, c) => {
      root(f)
      if (c.t < 34) {
        if (c.t === 8) c.spots.forEach(sp => fxAt(f, 'gurastuff3', sp.x, f.floorY + 0.1, sp.z))
        if (c.t % 3 === 0) c.spots.forEach(sp => {
          for (let i = 0; i < 8; i++) {
            let a = i / 8 * 3.141592653589793 * 2
            particle(f, 'minecraft:dust 0.7 0.2 1 1.5', sp.x + Math.cos(a) * 3, f.floorY + 0.15, sp.z + Math.sin(a) * 3, 0.05, 0, 0.05, 0, 1)
          }
          particle(f, 'minecraft:falling_dust minecraft:deepslate', sp.x, f.floorY + 12, sp.z, 1.2, 2, 1.2, 0, 6)
        })
        return false
      }
      if (c.t === 34) {
        let b = P(f.boss)
        fxOn(f, f.boss, 'pgoroimpact1', 1)
        fxOn(f, f.boss, 'gurafinalblim', 1)
        modSound(f, 'trueprimepiecetwo:ghugeexplosion', 'minecraft:entity.generic.explode', b.x, b.y, b.z, 4, 0.5)
        modSound(f, 'trueprimepiecetwo:gurasmashloud', 'minecraft:entity.generic.explode', b.x, b.y, b.z, 4, 0.4)
        c.spots.forEach(sp => {
          fxAt(f, 'medgroundboom', sp.x, f.floorY + 0.1, sp.z)
          particle(f, 'minecraft:explosion_emitter', sp.x, f.floorY + 1, sp.z, 0, 0, 0, 0, 1)
          particle(f, 'minecraft:block minecraft:deepslate_bricks', sp.x, f.floorY + 1, sp.z, 1.5, 1, 1.5, 0.2, modsOn() ? 16 : 40)
        })
        fighters(f).forEach(p => {
          let q = P(p), struck = false
          c.spots.forEach(sp => { if (hdist(q, sp) <= 3.3) struck = true })
          if (struck) {
            hit(f, p, 26); push(p, 0, 1.2, 0)
            if (BONES) effect(p, 'trueprimepiecetwo:broken_bones', 30, 0)
          }
          if (grounded(p) || q.y - f.floorY < 0.7) { hit(f, p, 10); push(p, 0, 0.7, 0) }
          shake(p, 30)
          if (SCREEN) effect(p, 'trueprimepiecetwo:upside_down_effect', 30, 0)
        })
      }
      if (c.t === 40) pose(f, 'none')
      return c.t >= 44
    }
  }
  // HAKI (phase two): Conqueror's Haki - he roars, and the will of the strongest crashes over the arena
  A.conquerors_haki = {
    phase: 2,
    cd: [999999, 520],
    ready: f => fighters(f).length > 0,
    start: (f, c) => {
      pose(f, 'roar')
      sound(f, 'minecraft:entity.ravager.roar', c.b.x, c.b.y, c.b.z, 4, 0.5)
      say(f, pick(['KNEEL!', 'Do you feel it? This is the will of the strongest!', 'The weak should not even stand before me.']))
    },
    tick: (f, c) => {
      root(f)
      if (c.t === 12) {
        conquer(f, true)
        let b = P(f.boss)
        fighters(f).forEach(p => {
          let q = P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz))
          if (d < 10) push(p, dx / d * 1.6, 0.4, dz / d * 1.6)
        })
      }
      return c.t >= 30
    }
  }
  let ORDER = ['quake_fist', 'seismic_slam', 'sandevistan', 'monowire', 'smart_link', 'air_grab', 'heaven_shatter', 'conquerors_haki']
  let WEIGHT = { quake_fist: 3, seismic_slam: 2, sandevistan: 2, monowire: 1, smart_link: 2, air_grab: 2, heaven_shatter: 2, conquerors_haki: 1 }

  function chooseAbility(f) {
    let now = f.t
    let opts = []
    // anyone hiding outside the arena or above the floor gets the wire first
    let wire = A.monowire.ready(f)
    if (wire != null && (f.cd.monowire || 0) <= now && (!inArena(f, wire) || P(wire).y - f.floorY > 7)) return { name: 'monowire', target: wire }
    ORDER.forEach(name => {
      let a = A[name]
      if (a.phase && f.phase < a.phase) return
      if ((f.cd[name] || 0) > now) return
      if ((V.abilities || {})[name] === false) return
      let r = a.ready(f)
      if (!r) return
      let w = WEIGHT[name] || 1
      if (FRUIT_MOVES[name]) w = Math.round(w * fury(f).fruit)      // 4.0: more of the fruit the closer he is to death
      for (let i = 0; i < w; i++) opts.push({ name: name, target: r === true ? null : r })
    })
    return pick(opts)
  }
  function startCast(f, choice) {
    let a = A[choice.name]
    f.cast = { name: choice.name, t: 0, target: choice.target, b: P(f.boss) }
    f.cd[choice.name] = f.t + Math.round(a.cd[f.phase === 2 ? 1 : 0] * fury(f).cd)
    try { a.start(f, f.cast) } catch (e) { oops(f, choice.name + ' (start)', e) }
  }
  function endCast(f) {
    if (f.cast == null) return
    let a = A[f.cast.name]
    if (a && a.end) { try { a.end(f) } catch (e) { } }
    pose(f, 'STANDING')
    f.cast = null
    f.nextCast = f.t + Math.round((f.phase === 2 ? num(V.castGapTwo, 20) : num(V.castGap, 34)) * fury(f).cd)
    if (f.phase === 2) furyLines(f)
  }

  // ------------------------------------------------------------------ the fight
  function newFight(server, level, ped, temple, player) {
    let dim = dimOf(level)
    let f = {
      key: keyOf(dim, ped.x, ped.y, ped.z), server: server, level: level, dim: dim, ped: ped,
      c: temple.c, floorY: temple.floorY, sealY: temple.sealY, seals: temple.seals.slice(), open: !!temple.open,
      spawn: temple.spawn || { x: temple.c.x, y: temple.floorY + 0.1, z: temple.c.z },
      boss: null, phase: 1, revived: false, state: 'opening', t: 0, cast: null, cd: {}, nextCast: 0, empty: 0, lastHit: {},
      bar: null, starter: player.username, heartAt: -1, victoryAt: -1
    }
    let o = f.c
    f.seals.sort((a, b) => hdist({ x: a[0] + 0.5, z: a[2] + 0.5 }, o) - hdist({ x: b[0] + 0.5, z: b[2] + 0.5 }, o))
    f.opened = 0
    fights.set(f.key, f)
    if (!f.open) { saveFight(f); remember(server, f) }
    return f
  }

  function openSeal(f) {
    // crumble outwards from the middle, a ring a tick
    let r = f.t * 0.45 + 0.6
    while (f.opened < f.seals.length) {
      let s = f.seals[f.opened]
      if (hdist({ x: s[0] + 0.5, z: s[2] + 0.5 }, f.c) > r) break
      let bad = setSeal(f.level, s, false)
      if (bad != null) oops(f, 'opening the floor', bad)
      if (f.opened % 3 === 0) particle(f, 'minecraft:block minecraft:quartz_block', s[0] + 0.5, s[1] + 0.5, s[2] + 0.5, 0.3, 0.3, 0.3, 0.1, 6)
      f.opened++
    }
    return f.opened >= f.seals.length
  }
  function closeSeal(f) {
    f.seals.forEach(s => { let bad = setSeal(f.level, s, true); if (bad != null) oops(f, 'closing the floor', bad) })
    particle(f, 'minecraft:end_rod', f.c.x, f.sealY + 0.6, f.c.z, 4, 0.1, 4, 0.02, 40)
    sound(f, 'minecraft:block.beacon.deactivate', f.c.x, f.sealY, f.c.z, 2, 0.8)
  }
  function slowFallers(f) {
    // anyone in the shaft (or on the crumbling floor) drifts down instead of falling
    playersIn(f.level).forEach(p => {
      let q = P(p)
      if (hdist(q, f.c) <= 9 && q.y > f.floorY + 11 && q.y <= f.sealY + 4) effect(p, 'minecraft:slow_falling', SLOWFALL, 0)
    })
  }

  function begin(f) {
    f.state = 'intro'     // never back to 'opening', even if what follows fails
    f.t = 0
    let b = null
    f.spawning = true
    try { b = makeBoss(f) } catch (e) { console.error('[STODD] Vihitor: ' + e) }
    f.spawning = false
    if (b == null) {
      tellNear(f, 90, Text.red('[STODD] Vihitor could not take form. ' + (f.formWhy || 'No entity type would spawn.')))
      endFight(f, 'broken')
      return
    }
    f.boss = b
    f.bossUuid = S.uuidOf(b)
    try { b.setInvulnerable(true) } catch (e) { }
    try { b.setNoAi(true) } catch (e) { }
    pose(f, 'roar')
    keepHaki(f)
    f.bar = makeBar(f)
    updateBar(f)
    try {
      let bolt = f.level.createEntity('minecraft:lightning_bolt')
      try { bolt.setVisualOnly(true) } catch (e) { }
      if (place(bolt, f.c.x, f.floorY, f.c.z, 0, 0, false) == null) f.level.addFreshEntity(bolt)
    } catch (e) { }
    particle(f, 'minecraft:explosion_emitter', f.c.x, f.floorY + 1, f.c.z, 0, 0, 0, 0, 1)
    particle(f, 'minecraft:end_rod', f.c.x, f.floorY + 2, f.c.z, 1, 2, 1, 0.3, 120)
    sound(f, 'minecraft:entity.wither.spawn', f.c.x, f.floorY, f.c.z, 3, 0.6)
    titleNear(f, RA + 40, { text: NAME.toUpperCase(), color: 'gold', bold: true },
      { text: 'Bounty \u0E3F' + berries(BOUNTY), color: 'yellow' }, '10 70 20')
    if (MUSIC !== '') inDim(f, 'playsound ' + MUSIC + ' music @a[x=' + Math.round(f.c.x) + ',y=' + f.floorY + ',z=' + Math.round(f.c.z) + ',distance=..' + (RA + 40) + '] ' + f1(f.c.x) + ' ' + f1(f.floorY) + ' ' + f1(f.c.z) + ' 1 1')
    say(f, pick(PR.intro || ['So... another challenger climbs all the way to the heavens. Show me you are stronger than the strongest!',
      'Nine hundred million on my head, and still they come. Good. Entertain me!',
      'You woke me for this? Then let the sky itself shake!']))
  }

  function secondHeart(f) {
    f.revived = true
    f.phase = 2
    endCast(f)
    let b = f.boss
    try { b.setHealth(Number(b.getMaxHealth()) * SECOND_HP) } catch (e) { }
    try { b.setInvulnerable(true) } catch (e) { }
    f.heartAt = f.t
    pose(f, 'kneel')
    clearEchoes(f)
    try { b.setCustomName(Text.red('\u2726 ' + NAME + ' \u2726').bold()) } catch (e) { try { b.setCustomName(Text.of('\u2726 ' + NAME + ' \u2726')) } catch (e2) { } }
    keepHaki(f)
    modifier(b, Attributes.MOVEMENT_SPEED, P2_UUID, 'stodd vihitor unbound', 0.15)
    let q = P(b)
    sound(f, 'minecraft:item.totem.use', q.x, q.y, q.z, 3, 0.6)
    sound(f, 'minecraft:block.beacon.power_select', q.x, q.y, q.z, 3, 0.5)
    particle(f, 'minecraft:totem_of_undying', q.x, q.y + 1.5, q.z, 1, 1.5, 1, 0.6, 120)
    particle(f, 'minecraft:explosion_emitter', q.x, q.y + 1, q.z, 0, 0, 0, 0, 1)
    fighters(f).forEach(p => {
      let r = P(p), dx = r.x - q.x, dz = r.z - q.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz))
      if (d < 12) push(p, dx / d * 1.8, 0.6, dz / d * 1.8)
    })
    titleNear(f, RA + 40, { text: 'SECOND HEART ONLINE', color: 'red', bold: true }, { text: NAME + ' is UNBOUND', color: 'gold' }, '5 50 15')
    say(f, pick(['Hah... HAHAHA! My heart is made of steel, and so is my will!', 'Did you think one heart was all I had?']))
    try {
      if (f.bar != null) {
        f.bar.setColor(BarColor.RED)
        f.bar.setName(component({ text: NAME + ' \u2014 UNBOUND', color: 'red', bold: true, extra: [{ text: '   \u0E3F' + berries(BOUNTY), color: 'yellow', bold: false }] }))
      }
    } catch (e) { }
  }

  function endFight(f, why) {
    dropBar(f)
    clearEchoes(f)
    if (MUSIC !== '') inDim(f, 'stopsound @a[x=' + Math.round(f.c.x) + ',y=' + f.floorY + ',z=' + Math.round(f.c.z) + ',distance=..' + (RA + 60) + '] music ' + MUSIC)
    if (why === 'reset' || why === 'broken') {
      if (f.boss != null && f.boss.isAlive()) {
        let q = P(f.boss)
        particle(f, 'minecraft:end_rod', q.x, q.y + 1.3, q.z, 0.6, 1.2, 0.6, 0.15, 60)
        sound(f, 'minecraft:block.beacon.deactivate', q.x, q.y, q.z, 2, 0.5)
        try { f.boss.discard() } catch (e) { try { f.boss.remove('discarded') } catch (e2) { } }
      }
      if (why === 'reset') tellNear(f, 120, Text.gold(NAME + ' ').append(Text.gray('returns to his slumber. He waits for a worthy challenger.')))
      f.state = 'closing'
      f.t = 0
      return
    }
  }

  function victory(f, deathPos) {
    f.state = 'victory'
    // 3.8.3 / 3.8.7: the Road Poneglyph this boss guarded (70_road_guardians.js) comes out from behind its bars -
    // first, so nothing later in the victory can stop it
    try { if (S.roadGuardianBeaten) S.roadGuardianBeaten(f.server, PR.key, f) } catch (e) { console.warn('[STODD] road guardian beaten: ' + e) }
    endCast(f)
    clearEchoes(f)
    f.t = 0
    dropBar(f)
    if (MUSIC !== '') inDim(f, 'stopsound @a[x=' + Math.round(f.c.x) + ',y=' + f.floorY + ',z=' + Math.round(f.c.z) + ',distance=..' + (RA + 60) + '] music ' + MUSIC)
    let q = deathPos
    sound(f, 'minecraft:entity.wither.death', q.x, q.y, q.z, 3, 0.7)
    sound(f, 'minecraft:ui.toast.challenge_complete', q.x, q.y, q.z, 3, 1)
    particle(f, 'minecraft:explosion_emitter', q.x, q.y + 1, q.z, 0, 0, 0, 0, 2)
    particle(f, 'minecraft:totem_of_undying', q.x, q.y + 1.5, q.z, 1.5, 2, 1.5, 0.8, 200)
    say(f, pick(PR.last || ['Hah... so this is what it feels like... to meet someone stronger. The heavens are yours.',
      'Stronger... than the strongest. Carry that name with pride.']))
    let names = fighters(f).map(p => String(p.username))
    let msg = Text.gold('[Bounty] ').append(Text.yellow(names.length ? names.join(', ') : 'Someone'))
      .append(Text.white(' defeated ')).append(Text.gold(NAME).bold()).append(Text.white('! The \u0E3F' + berries(BOUNTY) + ' bounty is claimed.'))
    if (V.announce !== false) f.server.tell(msg)
    else tellNear(f, 120, msg)
    dropLoot(f, q)
    titleNear(f, RA + 40, { text: 'VICTORY', color: 'gold', bold: true }, { text: f.open ? PR.won : 'The pillar of light at the centre lifts you back up', color: 'white' }, '10 70 20')
    setCooldown(f.server, f.key, Number(f.level.getGameTime()) + COOLDOWN)
  }

  // ------------------------------------------------------------------ the loot
  let lootCache = null
  function scanRegistry() {
    if (lootCache != null) return lootCache
    let gura = [], sande = [], cyber = new Set()
    let fruitNs = (S.cfg.detect && S.cfg.detect.fruit && S.cfg.detect.fruit.ids) || /(true_?prime|prime_?piece|^tpp$)/i
    try {
      BuiltInRegistries.ITEM.keySet().forEach(k => {
        let id = String(k), ns = id.split(':')[0], path = id.split(':')[1] || ''
        if (/gura_?gura/i.test(path) && !/(awaken|book|box|crate|scroll|statue|banner|poster|egg)/i.test(path)) gura.push({ id: id, score: (fruitNs.test(ns) ? 4 : 0) + (/no_?mi|fruit/i.test(path) ? 2 : 0) })
        if (/sandevistan/i.test(path) && !/(component|part|frame|chip|module_t|blueprint|schematic)/i.test(path)) sande.push(id)
      })
    } catch (e) { S.log('vihitor registry scan ' + e) }
    try {
      BuiltInRegistries.ITEM.getTagNames().forEach(tk => {
        let loc = tk.location()
        if (String(loc.getNamespace()) !== 'project_edgerunner' || String(loc.getPath()).indexOf('cyberware/') !== 0) return
        BuiltInRegistries.ITEM.getTagOrEmpty(tk).forEach(h => {
          let id = String(BuiltInRegistries.ITEM.getKey(h.value()))
          if (!/sandevistan/i.test(id)) cyber.add(id)
        })
      })
    } catch (e) { S.log('vihitor cyberware tags ' + e) }
    gura.sort((a, b) => b.score - a.score)
    let best = /(apogee|warp|legend|prototype|t5|mk_?5|tier_?5)/i
    sande.sort((a, b) => (best.test(b) ? 1 : 0) - (best.test(a) ? 1 : 0))
    lootCache = { gura: gura.length ? gura[0].id : null, sande: sande.length ? sande[0] : null, cyber: [] }
    cyber.forEach(x => lootCache.cyber.push(x))
    console.info('[STODD] Vihitor loot: fruit ' + lootCache.gura + ', sandevistan ' + lootCache.sande + ', ' + lootCache.cyber.length + ' implants')
    return lootCache
  }
  function resolveIds(entry) {
    let id = String(entry.item || '')
    let lc = scanRegistry()
    if (id === 'auto:gura_gura') {
      if (lc.gura) return [lc.gura]
      // no Gura Gura no Mi in this pack: the strongest substitute, any other Devil Fruit
      let any = []
      try { BuiltInRegistries.ITEM.keySet().forEach(k => { let s = String(k); if (/no_?mi$/i.test(s.split(':')[1] || '')) any.push(s) }) } catch (e) { }
      return any.length ? [pick(any)] : []
    }
    if (id === 'auto:sandevistan') return lc.sande ? [lc.sande] : (lc.cyber.length ? [pick(lc.cyber)] : [])
    if (id === 'auto:cyberware') {
      let out = []
      let pool = lc.cyber.slice()
      let n = countOf(entry)
      for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
      return out
    }
    if (id.charAt(0) === '#') {
      try {
        let ids = Ingredient.of(id).getItemIds()
        let arr = []
        ids.forEach(x => arr.push(String(x)))
        arr.sort()
        return arr.length ? [arr[0]] : []
      } catch (e) { return [] }
    }
    if (id.indexOf('|') >= 0) {
      // one of several (whichever of them exist in this pack)
      let live = id.split('|').map(x => x.trim()).filter(x => itemExists(x))
      return live.length ? [String(pick(live))] : []
    }
    return itemExists(id) ? [id] : []
  }
  // 3.9: the custom bosses (71_custom_bosses.js) understand the same auto: items
  if (!S.vihitorLootIds) S.vihitorLootIds = resolveIds
  function countOf(entry) {
    let lo = Math.max(1, num(entry.min, num(entry.count, 1)))
    let hi = Math.max(lo, num(entry.max, lo))
    return lo + Math.floor(Math.random() * (hi - lo + 1))
  }
  function dropLoot(f, q) {
    let stacks = []
    ;(V.loot || []).forEach(entry => {
      if (entry == null) return
      if (Math.random() > num(entry.chance, 1)) return
      let ids = resolveIds(entry)
      if (ids.length === 0) return
      let auto = String(entry.item || '').indexOf('auto:cyberware') === 0
      ids.forEach(id => {
        let n = auto ? 1 : countOf(entry)
        try {
          let max = 64
          try { max = Number(new ItemStack(BuiltInRegistries.ITEM.get(rl(id))).getMaxStackSize()) } catch (e) { }
          while (n > 0) {
            let k = Math.min(n, max)
            stacks.push(Item.of(id, k))
            n -= k
          }
        } catch (e) { oops(f, 'loot ' + id, e) }
      })
    })
    stacks.forEach((st, i) => {
      try {
        let ie = new ItemEntity(f.level, q.x, q.y + 1.5, q.z, st)
        let a = Math.random() * 3.141592653589793 * 2, s = 0.15 + Math.random() * 0.25
        ie.setDeltaMovement(new Vec3(Math.cos(a) * s, 0.55 + Math.random() * 0.3, Math.sin(a) * s))
        try { ie.setUnlimitedLifetime() } catch (e) { try { ie.setExtendedLifetime() } catch (e2) { } }
        try { ie.setGlowingTag(true) } catch (e) { }
        try { ie.setInvulnerable(true) } catch (e) { }
        try { ie.setPickUpDelay(20) } catch (e) { }
        f.level.addFreshEntity(ie)
      } catch (e) { oops(f, 'dropping loot', e) }
    })
    if (ExperienceOrb != null) { try { ExperienceOrb.award(f.level, new Vec3(q.x, q.y + 1, q.z), num(V.xpOrbs, 2500)) } catch (e) { } }
  }

  // ------------------------------------------------------------------ hooks from 30_combat.js (Forge events)
  // LivingDamageEvent, after the power cap: the Second Heart, and no fall / wall damage for him
  let prevDamage = S.bossDamageHook
  S.bossDamageHook = function (event) {
    let v = event.getEntity()
    if (!isVihitor(v)) { if (prevDamage) prevDamage(event); return }
    let src = event.getSource()
    let id = ''
    try { id = String(src.getMsgId()) } catch (e) { try { id = String(src.type().msgId()) } catch (e2) { } }
    if (id === 'fall' || id === 'inWall' || id === 'cramming' || id === 'drown' || id === 'flyIntoWall') { event.setAmount(0); return }
    let f = fights.get(String(v.getPersistentData().getString(PR.tag)))
    if (f == null || !SECOND || f.revived) return
    let hp = Number(v.getHealth())
    if (Number(event.getAmount()) >= hp) { event.setAmount(Math.max(0, hp - 1)); f.heartPending = true }
  }
  // LivingHurtEvent: his subdermal armour turns most of a projectile
  let prevHurt = S.bossHurtHook
  S.bossHurtHook = function (event) {
    let v = event.getEntity()
    if (!isVihitor(v)) { if (prevHurt) prevHurt(event); return }
    try {
      let f = fights.get(String(v.getPersistentData().getString(PR.tag)))
      let pl = S.responsiblePlayer(event.getSource())
      if (f != null && pl != null) f.lastHit[S.uuidOf(pl)] = f.t
    } catch (e) { }
    try {
      let direct = S.directAttacker(event.getSource()), att = S.attacker(event.getSource())
      let proj = false
      try { proj = !!event.getSource().isProjectile() } catch (e) { }
      if (!proj && direct != null && att != null && direct !== att) proj = true
      if (proj) event.setAmount(Number(event.getAmount()) * PROJ)
    } catch (e) { }
  }

  // ------------------------------------------------------------------ the pedestal
  BlockEvents.rightClicked(event => {
    let p = event.player
    if (p == null || String(event.block.id) !== PEDESTAL) return
    try { if (String(event.hand) !== 'MAIN_HAND') return } catch (e) { }
    let level = p.level, server = p.server
    let x = event.block.x, y = event.block.y, z = event.block.z
    if (!owner(PR, level, x, z)) return     // the other boss's (a lesser guardian's road island, or the original's)
    let held = p.getMainHandItem()
    let key = keyOf(dimOf(level), x, y, z)
    try { pedestalUse(p, level, server, held, key, x, y, z) } catch (e) {
      console.error('[STODD] Vihitor pedestal: ' + e)
      try { p.tell(Text.red('[STODD] The pedestal failed: ' + e + ' (see the log)')) } catch (e2) { }
    }
    event.cancel()     // KubeJS 6: cancel() also leaves the handler, so it comes last
  })
  function pedestalUse(p, level, server, held, key, x, y, z) {
    if (itemId(held) !== CHARM) {
      p.setStatusMessage(Text.gold('Pedestal of the Strongest: ').append(Text.white('offer a Sacred Charm to wake ' + NAME + ' (bounty \u0E3F' + berries(BOUNTY) + ').')))
      return
    }
    if (fights.has(key)) { p.tell(Text.red(NAME + ' is already awake.')); return }
    let left = cooldownLeft(server, level, key)
    if (left > 0) { p.tell(Text.yellow('The pedestal is still resting: ' + Math.ceil(left / 20) + ' s.')); return }
    let temple = findTemple(level, x, y, z)
    if (temple == null) {
      if (V.anywhere === false) {
        p.tell(Text.red('This pedestal is not in a Sacred Temple: there is no sealed arena beneath it.'))
        return
      }
      temple = openGround(level, x, y, z)
      p.tell(Text.gold('[Temple] ').append(Text.gray('No sealed arena under this pedestal: ' + NAME + ' answers here, on open ground.')))
    }
    if (!p.isCreative()) held.shrink(1)
    let f = newFight(server, level, { x: x, y: y, z: z }, temple, p)
    sound(f, 'minecraft:block.end_portal.spawn', x + 0.5, y + 1, z + 0.5, 2, 0.7)
    sound(f, 'minecraft:entity.warden.emerge', f.c.x, f.sealY, f.c.z, 3, 0.6)
    particle(f, 'minecraft:end_rod', x + 0.5, y + 1.2, z + 0.5, 0.3, 0.6, 0.3, 0.1, 40)
    particle(f, 'minecraft:electric_spark', x + 0.5, y + 1.2, z + 0.5, 0.5, 0.5, 0.5, 0.2, 30)
    titleNear(f, RA + 40, { text: f.open ? (PR.stirs || 'The Strongest awakens...') : 'The seal breaks...', color: 'light_purple', italic: true }, { text: f.open ? 'The ground begins to shake' : 'The floor gives way beneath you', color: 'gray' }, '5 40 15')
    tellNear(f, 90, Text.gold('[Temple] ').append(Text.yellow(p.username)).append(Text.white(f.open ? ' offered a Sacred Charm. Something stirs...' : ' offered a Sacred Charm. The secret floor opens...')))
    slowFallers(f)
  }

  // ------------------------------------------------------------------ every tick
  function tickFight(f) {
    f.t++
    if (f.state === 'opening') {
      if (f.t % 4 === 0) { sound(f, 'minecraft:block.stone.break', f.c.x, f.sealY, f.c.z, 2, 0.5); slowFallers(f) }
      if (f.t % 2 === 0) particle(f, 'minecraft:cloud', f.c.x, f.sealY, f.c.z, 3, 0.2, 3, 0.02, 6)
      let done = openSeal(f)
      if (done && f.t >= (f.open ? 20 : 40)) begin(f)
      return
    }
    if (f.state === 'intro') {
      if (f.t % 10 === 0) slowFallers(f)
      if (f.t % 5 === 0) updateBar(f)
      if (f.boss == null || !f.boss.isAlive()) { endFight(f, 'broken'); return }
      let q = P(f.boss)
      if (f.t % 4 === 0) particle(f, 'minecraft:dust_color_transition 1 0.85 0.2 2 0.4 0.95 1', q.x, q.y + 1.3, q.z, 0.6, 1, 0.6, 0, 6)
      if (f.t === 30) conquer(f, false)
      if (f.t >= num(V.introTicks, 70)) {
        try { f.boss.setNoAi(false) } catch (e) { }
        let still = false
        try { still = !!f.boss.isNoAi() } catch (e) { }
        if (still) inDim(f, 'data merge entity ' + f.bossUuid + ' {NoAI:0b}')
        try { f.boss.setInvulnerable(false) } catch (e) { }
        pose(f, 'STANDING')
        f.state = 'fight'
        f.t = 0
        f.nextCast = 40
      }
      return
    }
    if (f.state === 'fight') { tickBattle(f); return }
    if (f.state === 'victory') { tickVictory(f); return }
    if (f.state === 'closing') {
      if (f.open) { fights.delete(f.key); return }
      // close only once nobody is left down there
      if (f.t % 20 !== 0) return
      let inside = playersIn(f.level).filter(p => inArena(f, p) || (hdist(P(p), f.c) <= 8 && P(p).y < f.sealY + 0.5 && P(p).y > f.floorY))
      if (inside.length > 0) { lift(f, inside); return }
      closeSeal(f)
      forget(f.server, f.key)
      fights.delete(f.key)
    }
  }

  function reform(f, why) {
    f.revives = (f.revives || 0) + 1
    let keep = f.spawn
    let at = f.lastPos || f.spawn
    f.spawn = { x: at.x, y: at.y, z: at.z }
    let nb = null
    f.spawning = true
    try { nb = makeBoss(f) } catch (e) { console.error('[STODD] Vihitor: ' + e) }
    f.spawning = false
    f.spawn = keep
    if (nb == null) return false
    f.boss = nb
    f.bossUuid = S.uuidOf(nb)
    try { if (f.lastHp != null && f.lastHp > 0) nb.setHealth(Math.min(Number(nb.getMaxHealth()), f.lastHp)) } catch (e) { }
    try { if (f.lastName != null) nb.setCustomName(f.lastName) } catch (e) { }
    if (f.phase === 2) { try { modifier(nb, Attributes.MOVEMENT_SPEED, P2_UUID, 'stodd boss second phase', 0.12) } catch (e) { } }
    pose(f, 'STANDING')
    console.warn('[STODD] Vihitor was removed in the middle of his fight (' + (why || 'unknown') + ') - brought back (' + f.revives + ')')
    tellNear(f, 90, Text.gray('[' + NAME + ' was pulled from the fight (' + (why || 'unknown') + ') and returns]'))
    return true
  }

  function tickBattle(f) {
    let b = f.boss
    if (b == null || b.isRemoved()) {
      // removed by something other than his death (a despawn, another mod, a conversion, his chunk unloading) while
      // players are still there: he is brought back where he was, with the health he had. Otherwise the fight is over.
      let why = ''
      try { why = String(b.getRemovalReason()) } catch (e) { }
      if (b != null && why !== 'KILLED' && (f.revives || 0) < 8 && (fighters(f).length > 0 || watchers(f).length > 0) && reform(f, why)) return
      f.boss = null
      endFight(f, 'reset')
      return
    }
    if (!b.isAlive()) return   // the death event takes it from here
    // what is needed to bring him back if something removes him
    try { if (inArena(f, b)) f.lastPos = P(b); f.lastHp = Number(b.getHealth()) } catch (e) { }
    if (f.t % 20 === 0) { try { f.lastName = b.getCustomName() } catch (e) { } }
    if (f.t % 100 === 0) { try { b.setPersistenceRequired() } catch (e) { } }
    if (f.t % 5 === 0) updateBar(f)
    if (f.t % 10 === 0) slowFallers(f)
    let q = P(b)
    // the leash: he never leaves his arena
    if (hdist(q, f.c) > RA + 1.5 || q.y < f.floorY - 3 || q.y > f.floorY + 24) {
      particle(f, 'minecraft:reverse_portal', q.x, q.y + 1, q.z, 0.5, 1, 0.5, 0.1, 30)
      let bad = place(b, f.c.x, f.floorY + 0.1, f.c.z, null, null, true)
      if (bad != null) oops(f, 'arena leash', bad)
    }
    // Kiroshi optics: nobody hides from him
    if (f.t % 100 === 0) fighters(f).forEach(p => { effect(p, 'minecraft:glowing', 120, 0); unEffect(p, 'minecraft:invisibility') })
    if (f.t % 100 === 50) keepHaki(f)
    ageEchoes(f)
    if (f.t % 40 === 0 && f.phase === 2) particle(f, 'minecraft:dust 1 0.1 0.1 1.4', q.x, q.y + 1.3, q.z, 0.5, 0.9, 0.5, 0, 6)
    // the Second Heart
    if (f.heartPending && !f.revived) { f.heartPending = false; secondHeart(f) }
    if (f.heartAt >= 0 && f.t - f.heartAt === 30) {
      pose(f, 'roar')
      conquer(f, true)
    }
    if (f.heartAt >= 0 && f.t - f.heartAt === 60) {
      try { b.setInvulnerable(false) } catch (e) { }
      pose(f, 'STANDING')
      f.heartAt = -1
    }
    // nobody left anywhere near him (not in the arena, not in the temple above it): back to sleep after resetTicks
    let live = fighters(f)
    if (live.length === 0 && watchers(f).length === 0) {
      f.empty++
      if (f.empty >= RESET) { endFight(f, 'reset'); return }
    } else f.empty = 0
    // abilities
    if (f.heartAt >= 0) return
    if (f.cast == null) engage(f, live)
    if (f.cast != null) {
      f.cast.t++
      let done = true
      try { done = A[f.cast.name].tick(f, f.cast) } catch (e) { oops(f, f.cast.name, e); done = true }
      if (done) endCast(f)
      return
    }
    if (f.t >= f.nextCast && live.length > 0) {
      let choice = chooseAbility(f)
      if (choice != null) startCast(f, choice)
      else f.nextCast = f.t + 10
    }
  }

  // the pillar of light at the middle of the arena: stand in it to rise back up through the shaft
  function lift(f, list) {
    let top = f.sealY + 1.5
    for (let y = f.floorY; y < top; y += 3) particle(f, 'minecraft:end_rod', f.c.x, y, f.c.z, 0.4, 1, 0.4, 0.01, 2)
    ;(list || playersIn(f.level)).forEach(p => {
      let q = P(p)
      if (hdist(q, f.c) > 3.2 || q.y < f.floorY - 1 || q.y > top + 2) {
        if (inArena(f, p) && f.t % 100 === 0) { try { p.setStatusMessage(Text.yellow('Stand in the pillar of light at the centre to rise.')) } catch (e) { } }
        return
      }
      if (q.y < top) effect(p, 'minecraft:levitation', 30, 5)
      else { unEffect(p, 'minecraft:levitation'); effect(p, 'minecraft:slow_falling', 80, 0) }
    })
  }
  function tickVictory(f) {
    if (f.open) { if (f.t >= 100) fights.delete(f.key); return }
    if (f.t % 4 === 0) lift(f)
    if (f.t < 200 || f.t % 20 !== 0) return
    let inside = playersIn(f.level).filter(p => inArena(f, p) || (hdist(P(p), f.c) <= 8 && P(p).y < f.sealY + 0.5 && P(p).y > f.floorY))
    if (inside.length === 0 || f.t > num(V.liftTicks, 6000)) {
      if (inside.length > 0) return
      closeSeal(f)
      forget(f.server, f.key)
      fights.delete(f.key)
    }
  }

  ServerEvents.tick(event => {
    if (fights.size === 0) return
    let list = []
    fights.forEach(f => list.push(f))
    list.forEach(f => { try { tickFight(f) } catch (e) { console.error('[STODD] Vihitor fight: ' + e) } })
  })

  // his death: victory, or the Second Heart if a blow slipped past the damage hook
  EntityEvents.death(event => {
    let v = event.entity
    if (!isVihitor(v)) return
    let f = fights.get(String(v.getPersistentData().getString(PR.tag)))
    if (f == null) return
    if (SECOND && !f.revived && f.state === 'fight') {
      try { v.setHealth(Number(v.getMaxHealth()) * SECOND_HP) } catch (e) { }
      try { secondHeart(f) } catch (e) { console.error('[STODD] Vihitor second heart: ' + e) }
      event.cancel()
    }
    let q = P(v)
    f.server.scheduleInTicks(1, () => {
      try {
        if (v.isAlive() && v.getHealth() > 0) return
        victory(f, q)
      } catch (e) { console.error('[STODD] Vihitor victory: ' + e) }
    })
  })

  // he only exists through his pedestal: any other Vihitor (a spawn egg, a summon, one saved with an unloaded chunk) is turned away
  EntityEvents.spawned(event => {
    let e = event.entity
    if (e == null || e.isPlayer()) return
    let tid = S.typeId(e)
    let tagged = false
    try { tagged = e.getPersistentData().contains(PR.tag) } catch (x) { }
    if (!tagged && PR.bodies.indexOf(tid) < 0) return
    if (spawnGate != null) return   // the body makeBody is adding right now (needs no lookup at all)
    let f = tagged ? fights.get(String(e.getPersistentData().getString(PR.tag))) : null
    if (f != null && f.bossUuid != null && f.bossUuid === S.uuidOf(e)) return
    if (f != null && f.spawning) return
    event.cancel()
  })

  // ------------------------------------------------------------------ restarts: no fight survives one; nobody stays trapped
  ServerEvents.loaded(event => {
    let server = event.server
    try {
      let s = store(server)
      let keys = []
      s.getAllKeys().forEach(k => { if (k !== 'cooldowns' && k !== 'temples') keys.push(String(k)) })
      keys.forEach(k => {
        let t = s.getCompound(k)
        let level = levelOf(server, String(t.getString('dim')))
        if (level != null) readSeals(t).forEach(p => setSeal(level, p, true))
        s.remove(k)
      })
      if (s.contains('temples')) {
        let ts = s.getCompound('temples')
        ts.getAllKeys().forEach(k => {
          let t = ts.getCompound(k)
          known.set(String(k), { dim: String(t.getString('dim')), c: { x: t.getDouble('cx'), z: t.getDouble('cz') }, floorY: t.getInt('floor'), sealY: t.getInt('sealY'), seals: readSeals(t) })
        })
      }
    } catch (e) { console.warn('[STODD] Vihitor restore: ' + e) }
  })
  // someone in a closed arena with no fight on (they logged out down there): open the floor and lift them out
  PlayerEvents.tick(event => {
    let p = event.player
    if (known.size === 0 || p.age % 40 !== 0) return
    try {
      let dim = dimOf(p.level)
      known.forEach((k, key) => {
        if (k.dim !== dim || fights.has(key)) return
        let q = P(p)
        if (hdist(q, k.c) > RA + 1 || q.y < k.floorY - 2 || q.y > k.sealY - 1) return
        let f = {
          key: key, server: p.server, level: p.level, dim: dim, ped: null, c: { x: k.c.x, z: k.c.z }, floorY: k.floorY, sealY: k.sealY,
          seals: k.seals.slice(), boss: null, phase: 1, state: 'victory', t: 0, cast: null, cd: {}, open: false, opened: 0, bar: null, lastHit: {}
        }
        f.seals.forEach(s => setSeal(f.level, s, false))
        fights.set(key, f)
        saveFight(f)
        p.tell(Text.gold('[Temple] ').append(Text.white('The floor above opens. Stand in the pillar of light at the centre to rise.')))
      })
    } catch (e) { }
  })

  // ------------------------------------------------------------------ the Sacred Charm points the way
  let TEMPLE_CACHE = new KeyMap()  // island key -> [x, z] or null
  S.templeAt = function (level, e) {
    if (TempleFinder == null) return null
    let k = dimOf(level) + '|' + e.x + ',' + e.z
    if (TEMPLE_CACHE.has(k)) return TEMPLE_CACHE.get(k)
    let r = null
    try { let a = TempleFinder.at(level, e.x | 0, e.z | 0); if (a != null) r = [Number(a[0]), Number(a[1])] } catch (x) { }
    TEMPLE_CACHE.set(k, r)
    return r
  }
  // STODD Core 3.8: with the island route there is exactly one temple, on Vihitor's sky island near the end of the route
  let RouteCls = null
  try { RouteCls = Java.loadClass('stodd.core.gen.Route') } catch (e) { }
  function routeTemple(x, z) {
    try {
      let r = RouteCls == null ? null : RouteCls.current()
      if (r == null) return null
      if (S.roadGuardianTarget && roadOn(['vihitor', 'vihitor_lesser'])) return S.roadGuardianTarget(x, z, ['vihitor', 'vihitor_lesser'])
      if (r.vihitor == null) return null
      return [Number(r.vihitor.bx()), Number(r.vihitor.bz())]
    } catch (e) { return null }
  }
  if (PR.main) S.vihitorTemple = routeTemple
  let guide = new Map()    // player uuid -> { x, z, found: [x, z] | null, done }
  let ARROWS = ['\u2191', '\u2197', '\u2192', '\u2198', '\u2193', '\u2199', '\u2190', '\u2196']
  function holdsCharm(p) { return itemId(p.getMainHandItem()) === CHARM || itemId(p.getOffhandItem()) === CHARM }
  PlayerEvents.tick(event => {
    let p = event.player
    if (!PR.main || V.charmGuide === false || TempleFinder == null || p.age % 20 !== 0) return
    try {
      if (!holdsCharm(p)) { guide.delete(S.uuidOf(p)); return }
      if (dimOf(p.level) !== 'minecraft:overworld' || !S.islandsNear) return
      let k = S.uuidOf(p), q = P(p)
      let g = guide.get(k)
      if (g == null || hdist(q, g) > 400) { g = { x: q.x, z: q.z, found: null, done: false }; guide.set(k, g) }
      let range = num(V.charmRange, 4000)
      let rt = routeTemple(q.x, q.z)
      if (rt != null) { g.found = rt; g.done = true }
      if (!g.done) {
        let res = S.islandsNear(p.level, g.x, g.z, range, 2, true)
        let best = null, bd = 1e12
        res.list.forEach(it => {
          if (!it.e.sky) return
          let t = S.templeAt(p.level, it.e)
          if (t == null) return
          let d = hdist(q, { x: t[0], z: t[1] })
          if (d < bd) { bd = d; best = t }
        })
        if (best != null) g.found = best
        if (res.complete) g.done = true
      }
      if (g.found == null) {
        p.setStatusMessage(Text.lightPurple('Sacred Charm: ').append(Text.gray(g.done ? 'no Sacred Temple answers within ' + range + ' blocks.' : 'listening for a Sacred Temple...')))
        return
      }
      let dx = g.found[0] - q.x, dz = g.found[1] - q.z, d = Math.sqrt(dx * dx + dz * dz)
      if (d < 40) { p.setStatusMessage(Text.lightPurple('Sacred Charm: ').append(Text.gold('the temple is here. Find the pedestal on the dais.'))); return }
      let bearing = Math.atan2(-dx, dz) * 180 / 3.141592653589793
      let rel = ((bearing - Number(p.getYRot())) % 360 + 360 + 22.5) % 360
      let arrow = ARROWS[Math.floor(rel / 45) % 8]
      p.setStatusMessage(Text.lightPurple('Sacred Charm: ').append(Text.gold(arrow + ' ' + Math.round(d) + ' blocks')).append(Text.gray((roadOn(['vihitor', 'vihitor_lesser']) ? ' to a Sacred Temple (a Road Poneglyph island)' : ' to a Sacred Temple (sky island)'))))
    } catch (e) { S.log('vihitor charm ' + e) }
  })

  // ------------------------------------------------------------------ commands (operators)
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal(PR.cmd).requires(src => src.hasPermission(2))
      .executes(ctx => {
        let src = ctx.source
        src.sendSystemMessage(Text.gold('==== ' + NAME + ' ===='))
        let bt = entityTypeFor()
        src.sendSystemMessage(Text.gray('Body: ').append(Text.white(bt == null ? 'none!' : bt.id + (bt.custom ? ' (his own model)' : ' (vanilla stand-in)'))).append(Text.gray('   candidates: ' + bodyList().map(b => b.id).join(', '))))
        let rtc = routeTemple()
        src.sendSystemMessage(Text.gray('Temples: ').append(Text.white(rtc != null ? 'one, on the sky island at ' + rtc[0] + ', ' + rtc[1] + ' near the end of the route' : (TempleFinder == null ? 'Java side missing' : '1 in ' + TempleFinder.every() + ' sky islands'))))
        let lc = scanRegistry()
        src.sendSystemMessage(Text.gray('Loot: ').append(Text.white('fruit ' + lc.gura + ', sandevistan ' + lc.sande + ', ' + lc.cyber.length + ' implants')))
        src.sendSystemMessage(Text.gray('Fights: ').append(Text.white(String(fights.size))))
        fights.forEach(f => src.sendSystemMessage(Text.gray(' - ' + f.key + ' ' + f.state + ' phase ' + f.phase + (f.boss ? ' hp ' + Math.round(f.boss.getHealth()) : ''))))
        return 1
      })
      .then(Commands.literal('reset').executes(ctx => {
        let n = 0
        let list = []
        fights.forEach(f => list.push(f))
        list.forEach(f => { if (f.state === 'fight' || f.state === 'intro' || f.state === 'opening') { endFight(f, 'reset'); n++ } else { f.t = 999999 } })
        ctx.source.sendSystemMessage(Text.green('Ended ' + n + ' fight(s); the floors close once the arenas are empty.'))
        return 1
      }))
      .then(Commands.literal('summon').executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        let x = Math.floor(Number(p.getX())), y = Math.floor(Number(p.getY())), z = Math.floor(Number(p.getZ()))
        let key = keyOf(dimOf(p.level), x, y, z)
        if (fights.has(key)) { ctx.source.sendSystemMessage(Text.red('A fight is already running here.')); return 0 }
        try {
          let f = newFight(p.server, p.level, { x: x, y: y, z: z }, openGround(p.level, x, y, z), p)
          ctx.source.sendSystemMessage(Text.green('Summoning ' + NAME + ' (test fight on open ground, body: ' + (entityTypeFor() ? entityTypeFor().id : 'none') + ').'))
          return 1
        } catch (e) { ctx.source.sendSystemMessage(Text.red('Summon failed: ' + e)); return 0 }
      }))
      .then(Commands.literal('charm').executes(ctx => {
        let p = ctx.source.getPlayerOrException()
        p.give(Item.of(CHARM))
        return 1
      }))
      .then(Commands.literal('locate').executes(ctx => {
        if (S.locateStart && S.locateTargets && S.locateTargets.temple) return S.locateStart(ctx.source.getPlayerOrException(), 'temple', 'find')
        ctx.source.sendSystemMessage(Text.red('Temple search is not available (STODD Core Java side or 53_locate.js missing).'))
        return 0
      }))))
  })

  S[PR.exp + 'Fights'] = fights
  S[PR.exp + 'Test'] = { findTemple: findTemple, chooseAbility: chooseAbility, A: A, scanRegistry: scanRegistry, resolveIds: resolveIds, newFight: newFight, tickFight: tickFight }
  }
  let PROFILES = [
    { key: 'vihitor', main: true, id: 'stodd:vihitor', bodies: ['stodd:vihitor', 'kubejs:vihitor'], tag: 'stodd_vihitor', cmd: 'vihitor',
      exp: 'vihitor', cfg: S0.cfg.vihitor || { enabled: false }, last: null, won: 'Stronger than the strongest' },
    { key: 'vihitor_lesser', main: false, id: 'stodd:vihitor_lesser', bodies: ['stodd:vihitor_lesser'], tag: 'stodd_vihitor_lesser', cmd: 'pretender',
      exp: 'pretender', cfg: lesserCfg(S0.cfg.vihitor, S0.cfg.vihitorLesser), last: ['The face... was never mine. Go on, then. The real one waits further along the route.', 'A borrowed name, a borrowed fist... and still you had to bleed for it. Read your stone.'], won: 'The Pretender is unmasked',
      stirs: 'The Pretender awakens...',
      intro: ['So... you came for the strongest, and found me first. Close enough. Show me what you are worth!',
        'Three hundred million on this borrowed face, and still they come. Good. Entertain me!',
        'They say Vihitor waits further along the route. Beat me first - if you can.'] }
  ]
  PROFILES.forEach(PR => { try { boss(PR) } catch (e) { console.error('[STODD] ' + PR.id + ' failed to load: ' + e) } })
})()
