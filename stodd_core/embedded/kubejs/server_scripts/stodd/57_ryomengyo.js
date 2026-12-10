// priority: 570
// RYOMEN-GYO THE DROWNED KING
//   One sunken island in fifteen (under its bubble dome) carries his Drowned Shrine. The shrine is built by this script the
//   first time a player comes near (stodd:isle/drowned_shrine, placed off the island's middle where its waystone stands:
//   STODD Core's ShrineFinder picks the islands and the spots). Right-click the Drowned Altar on the dais with a Drowned
//   Finger: the secret floor in the middle of the hall falls away, everyone on it drifts down the shaft (Slow Falling) and
//   the Drowned King rises in the arena below.
//   A four-armed shark fishman with Sukuna's cursed technique (JujutsuCraft's look and sounds): Dismantle (invisible cuts),
//   Cleave (a cut that scales with its victim), and in his second phase Fuga (an arrow of fire) and Malevolent Shrine (a
//   domain of sure-hit cuts: crouch to brace against it). Fishman Karate (True Prime Piece's water): Uchimizu (drops of water
//   flung like bullets) and Samehada Shotei (a palm strike that sends a shockwave through the body). Cyberware, weaker than
//   Vihitor's: folding Mantis Blades (Project: Edgerunner's sounds), Kiroshi optics and light subdermal plating. Haki, weaker
//   than Vihitor's: Armament only in bursts (logia users can be hit while his hands are black) and a little Observation; no
//   Conqueror's. At half health he falls to one knee, his second pair of eyes opens and he rises unbound (Reverse Cursed
//   Technique mends a little). 4.0: with Jujutsu Craft his Dismantle, Cleave, Fuga and Malevolent Shrine are that mod's own
//   techniques, cast the way its Sukuna casts them (55_boss_powers.js; jjk false in his tuning keeps his own drawing). His bounty is fixed at 450,000,000 Berries and his title is in bounty.bossTitles.
//   /stodd ryomengyo (operators): status | reset | summon | finger | locate | build
// Settings: config/stodd/content/bosses/ryomengyo.json and ryomengyo_lesser.json (STODD Core 3.9; read here as cfg.ryomengyo / cfg.ryomengyoLesser).
;(function () {
  let S0 = global.stodd
  if (!S0 || !S0.ready) { console.error('[STODD] 05_util.js failed to load - 57_ryomengyo.js disabled'); return }
  // 3.8.3: everything below runs once per boss: Ryomen-Gyo the Drowned King, and Ryomen-Gyo the Drowned Prince - the lesser Road Poneglyph guardian,
  // the same body retextured and weaker (settings ryomengyoLesser, laid over ryomengyo). Each copy keeps its own fights, records
  // and command; an altar belongs to the boss of the Road Poneglyph island it stands on (70_road_guardians.js),
  // anywhere else to Ryomen-Gyo himself.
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
    if (who === 'ryomengyo' || who === 'ryomengyo_lesser') return who === PR.key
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
      } catch (e) { mutableOk = false; console.warn('[STODD] Ryomen-Gyo: MutableBlockPos unusable, plain positions instead (' + e + ')') }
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
  } catch (e) { console.warn('[STODD] Ryomen-Gyo: no boss bar (' + e + ')') }
  let MotionPacket = null
  try { MotionPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetEntityMotionPacket') } catch (e) { }
  let TempleFinder = null
  try { TempleFinder = Java.loadClass('stodd.core.mc.TempleFinder') } catch (e) { }

  // ------------------------------------------------------------------ settings
  let BOSS_ID = PR.id
  let NAME = String(V.name || 'Ryomen-Gyo the Drowned King')
  let SHORT = PR.main ? 'Ryomen-Gyo' : 'the Drowned Prince'
  let CHARM = 'stodd:drowned_finger'
  let PEDESTAL = 'stodd:drowned_altar'
  let SEAL = 'stodd:shrine_seal'
  let RA = num(V.arenaRadius, 19)
  let HP = num(V.health, 2800)
  let DMG = num(V.damageMultiplier, 1)
  let RESET = num(V.resetTicks, 6000)
  let COOLDOWN = num(V.cooldownTicks, 6000)
  let SLOWFALL = num(V.slowFallTicks, 120)
  let PROJ = Math.max(0, Math.min(1, num(V.projectileFactor, 0.85)))
  let SECOND = V.phaseTwo !== false
  let TRANSFORM_AT = Math.max(0.05, Math.min(0.95, num(V.phaseTwoAt, 0.5)))
  let MEND = Math.max(0, Math.min(0.5, num(V.reverseCursedTechnique, 0.1)))
  let SECOND_HP = 0.4             // a blow that would have killed him before his second phase leaves him at this much
  let MUSIC = String(V.music == null ? 'minecraft:music.dragon' : V.music)
  let BOUNTY = num(V.bounty, PR.main ? 450000000 : 150000000)
  ;((S.cfg.bounty && S.cfg.bounty.bossTitles) || []).concat(global.stoddBossTitleDefaults || []).forEach(t => { if (t && t.boss === BOSS_ID && t.bounty) BOUNTY = t.bounty })
  let FX = V.modVisuals !== false                    // JujutsuCraft / True Prime Piece / Edgerunner effects and sounds when installed
  let HAKI = V.haki !== false                        // Armament Haki in bursts: True Prime Piece's busohaki on him
  let HAKI_ON = Math.max(20, num(V.armamentTicks, 100))
  let HAKI_EVERY = Math.max(HAKI_ON + 20, num(V.armamentEvery, 300))
  let HAKI_EVERY2 = Math.max(HAKI_ON + 20, num(V.armamentEveryTwo, 200))
  let KEN = Math.max(0, Math.min(0.9, num(V.observationDodge, 0.07)))
  let KEN2 = Math.max(0, Math.min(0.9, num(V.observationDodgeTwo, 0.12)))
  let CONQ = false                                   // no Conqueror's Haki
  let ECHOES = false                                 // no Sandevistan, no afterimages
  let SCREEN = V.screenEffects !== false
  let BONES = false
  let DOMAIN_TICKS = Math.max(40, num(V.domainTicks, 100))
  let DOMAIN_DMG = Math.max(0, num(V.domainDamage, 3))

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
    console.warn('[STODD] Ryomen-Gyo ' + msg)
    if (toldOnce[where]) return
    toldOnce[where] = true
    try { if (f != null && f.level != null) tellNear(f, 90, Text.red('[STODD] Ryomen-Gyo problem (' + msg + '). The fight goes on; please send this line.')) } catch (x) { }
  }

  function push(e, vx, vy, vz) {
    try {
      try { e.setDeltaMovement(new Vec3(vx, vy, vz)) } catch (x) { e.setMotion(vx, vy, vz) }
      try { e.hurtMarked = true } catch (x) { }
      if (e.isPlayer() && MotionPacket != null) { try { e.connection.send(new MotionPacket(e)) } catch (x) { } }
    } catch (x) { console.warn('[STODD] Ryomen-Gyo push ' + x) }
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
  // The ids below are all in True Prime Piece's assets/photon/fx. Edgerunner's Mantis Blade sounds are its own.
  function registered(reg, id) { try { return !!reg.containsKey(rl(id)) } catch (e) { return false } }
  let HAS_TPP = registered(BuiltInRegistries.MOB_EFFECT, 'trueprimepiecetwo:busohaki')
  let HAS_EDGE = false
  try { HAS_EDGE = registered(BuiltInRegistries.SOUND_EVENT, 'project_edgerunner:mantis_deploy') } catch (e) { }
  let HAS_PHOTON = HAS_TPP
  try { HAS_PHOTON = !!Platform.isLoaded('photon') } catch (e) { }
  let ECHO = 'stodd:ryomengyo_echo'
  let HAS_ECHO = registered(BuiltInRegistries.ENTITY_TYPE, ECHO)
  let HAS_JJK = false
  try { HAS_JJK = registered(BuiltInRegistries.PARTICLE_TYPE, 'jujutsucraft:particle_slash') } catch (e) { }
  if (!HAS_JJK) { try { HAS_JJK = registered(BuiltInRegistries.SOUND_EVENT, 'jujutsucraft:sword_sweep') } catch (e) { } }
  console.info('[STODD] Ryomen-Gyo tech: JujutsuCraft ' + HAS_JJK + ', True Prime Piece ' + HAS_TPP + ', Photon ' + HAS_PHOTON + ', Edgerunner ' + HAS_EDGE)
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

  // ------------------------------------------------------------------ damage from Ryomen-Gyo
  function srcFrom(boss) {
    try { return boss.damageSources().mobAttack(boss) } catch (e) { }
    try { return boss.level.damageSources().mobAttack(boss) } catch (e) { }
    return null
  }
  function hit(f, target, amount) {
    if (target == null || f.boss == null) return
    let src = srcFrom(f.boss)
    if (src == null) return
    amount = amount * DMG * (f.phase === 2 ? num(V.phaseTwoDamage, 1.15) : 1)
    let done = false
    try { target.attack(src, amount); done = true } catch (e) { }
    if (!done) { try { target.hurt(src, amount) } catch (e) { oops(f, 'hit', e) } }
    hakiMark(f, target)
  }
  // Armament Haki (in bursts, hakiWindow below): True Prime Piece lets a blow through any logia (Mera, Pika, Magu, Goro, Tori)
  // only while the attacker has its busohaki effect; each player is told once, the first time a black-handed blow lands
  function keepHaki(f) { }
  function hakiMark(f, target) {
    try { if (target == null || !target.isPlayer()) return } catch (e) { return }
    if (!hakiOn(f)) return
    if (f.t - (f.shockAt == null ? -99 : f.shockAt) > 8) { f.shockAt = f.t; fxOn(f, target, 'hakishock', 1) }
    f.hakiTold = f.hakiTold || {}
    let k = S.uuidOf(target)
    if (f.hakiTold[k]) return
    f.hakiTold[k] = true
    try { target.tell(Text.darkGray('[Haki] ').append(Text.gray(SHORT + "'s hands turn black with Armament Haki now and then: while they are, no logia body can slip his blows."))) } catch (e) { }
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
    console.warn('[STODD] Ryomen-Gyo seal at ' + pos.join(' ') + ': ' + (err || 'did not change'))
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
    } catch (e) { S.log('ryomengyo save ' + e) }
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

  // ------------------------------------------------------------------ Ryomen-Gyo himself
  let bodyType = undefined
  let bodies = undefined
  function bodyList() {
    if (bodies !== undefined) return bodies
    bodies = []
    let wanted = String(V.entity || 'auto')
    let ids = wanted === 'auto' ? PR.bodies.slice() : [wanted]
    ids.push(String(V.fallbackEntity || 'minecraft:drowned'))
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
          if (!ok) { console.warn('[STODD] Ryomen-Gyo: ' + ids[i] + ' has no attributes, using the next body'); continue }
        }
        bodies.push({ id: ids[i], type: type, custom: ids[i].indexOf('minecraft:') !== 0 })
      } catch (e) { }
    }
    if (bodies.length === 0) console.error('[STODD] Ryomen-Gyo: no entity type to give him a body')
    else console.info('[STODD] Ryomen-Gyo bodies, best first: ' + bodies.map(b => b.id).join(', '))
    return bodies
  }
  function entityTypeFor() { let l = bodyList(); return bodyType != null ? bodyType : (l.length ? l[0] : null) }
  function isKing(e) {
    try { return e != null && !e.isPlayer() && e.getPersistentData().contains(PR.tag) } catch (x) { return false }
  }
  function setBase(e, attr, v) { try { let a = e.getAttribute(attr); if (a != null) a.setBaseValue(v) } catch (x) { } }
  let SANDE_UUID = UUID.fromString('5b0e6a2c-9d4f-4c1a-8e3b-1f2d3c4e5a00')
  let P2_UUID = UUID.fromString('5b0e6a2c-9d4f-4c1a-8e3b-1f2d3c4e5a01')
  function modifier(e, attr, uuid, name, amount) {
    try {
      let inst = e.getAttribute(attr)
      if (inst == null) return
      if (inst.getModifier(uuid) != null) inst.removeModifier(uuid)
      if (amount !== 0) inst.addTransientModifier(new AttributeModifier(uuid, name, amount, Operation.MULTIPLY_TOTAL))
    } catch (x) { }
  }
  function equipFallback(e) {
    // the vanilla body gets the look as far as vanilla allows: a white kimono and a trident
    try {
      let coat = Item.of('minecraft:leather_chestplate', '{display:{color:15790320}}')
      e.setItemSlot(Java.loadClass('net.minecraft.world.entity.EquipmentSlot').CHEST, coat)
      e.setItemSlot(Java.loadClass('net.minecraft.world.entity.EquipmentSlot').HEAD, Item.of('minecraft:turtle_helmet'))
      e.setItemSlot(Java.loadClass('net.minecraft.world.entity.EquipmentSlot').MAINHAND, Item.of('minecraft:trident'))
      ;['CHEST', 'HEAD', 'MAINHAND'].forEach(s => { try { e.setDropChance(Java.loadClass('net.minecraft.world.entity.EquipmentSlot')[s], 0) } catch (x) { } })
    } catch (x) { }
    try { run(e.getServer(), 'scale set pehkui:base 1.3 ' + S.uuidOf(e)) } catch (x) { }
  }
  function makeBoss(f) {
    let list = bodyList()
    let why = []
    for (let i = 0; i < list.length; i++) {
      let r = null
      try { r = makeBody(f, list[i]) } catch (x) { r = { why: 'error: ' + x } }
      if (r != null && r.e != null) {
        if (bodyType !== list[i]) { bodyType = list[i]; console.info('[STODD] Ryomen-Gyo uses ' + list[i].id) }
        return r.e
      }
      let w = list[i].id + ' - ' + (r != null && r.why ? r.why : 'unknown')
      why.push(w)
      console.error('[STODD] Ryomen-Gyo body ' + w)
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
    setBase(e, Attributes.ATTACK_DAMAGE, num(V.attack, 22))
    setBase(e, Attributes.ARMOR, num(V.armor, 12))
    setBase(e, Attributes.ARMOR_TOUGHNESS, num(V.toughness, 6))
    setBase(e, Attributes.MOVEMENT_SPEED, num(V.speed, 0.3))
    setBase(e, Attributes.KNOCKBACK_RESISTANCE, 1)
    setBase(e, Attributes.FOLLOW_RANGE, 64)
    try { setBase(e, Attributes.ATTACK_KNOCKBACK, 1.5) } catch (x) { }
    try { setBase(e, Attributes.SPAWN_REINFORCEMENTS_CHANCE, 0) } catch (x) { }
    try { e.setHealth(HP) } catch (x) { }
    try { e.setCustomName(Text.darkAqua(NAME).bold()) } catch (x) { try { e.setCustomName(Text.of(NAME)) } catch (x2) { } }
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
      let b = new BossEvent(component({ text: NAME, color: 'dark_aqua', bold: true, extra: [{ text: '   \u0E3F' + berries(BOUNTY), color: 'yellow', bold: false }] }),
        BarColor.BLUE, BarOverlay.NOTCHED_10)
      try { b.setDarkenScreen(true) } catch (e) { }
      return b
    } catch (e) { S.log('ryomengyo bar ' + e); return null }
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
        if (e == null || e === f.boss || e.isPlayer() || !e.isLiving() || !e.isAlive() || isKing(e)) continue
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
  let MOVE_POSE = { dismantle: 'SNIFFING', cleave: 'CROUCHING', uchimizu: 'USING_TONGUE', shotei: 'DIGGING', mantis: 'SPIN_ATTACK',
    fuga_charge: 'ROARING', fuga_release: 'LONG_JUMPING', domain: 'CROAKING', roar: 'EMERGING', kneel: 'SITTING', none: 'STANDING' }
  function pose(f, move) { try { f.boss.setPose(Pose[MOVE_POSE[move] || move]) } catch (e) { } }
  function yawOf(e) { try { return Number(e.getYRot()) } catch (x) { return 0 } }

  // ------------------------------------------------------------------ afterimages (not his: ECHOES is off)
  // Edgerunner-style: tinted see-through copies of him (marker armour stands that are never saved),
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

  // ------------------------------------------------------------------ Haki (weaker than Vihitor's)
  // Cursed pressure (no Conqueror's Haki): when he wakes and when he unbinds, a wave of cursed energy staggers the players
  // and puts weak creatures to sleep
  function pressure(f, strong) {
    if (f.boss == null) return
    let b = P(f.boss)
    cursed(f, 'particle_curse_power_red', 'minecraft:dust 0.6 0 0.1 2', b.x, b.y + 1.4, b.z, 2.5, 1.2, 2.5, 0.1, strong ? 60 : 30)
    particle(f, 'minecraft:sonic_boom', b.x, b.y + 1.4, b.z, 0, 0, 0, 0, 1)
    cursedSound(f, 'tinnitus', 'minecraft:entity.warden.sonic_boom', b.x, b.y, b.z, 2.5, 0.8)
    watchers(f).forEach(p => {
      effect(p, 'minecraft:slowness', strong ? 40 : 24, 1)
      shake(p, strong ? 16 : 8)
      try { p.setStatusMessage(Text.darkRed('Cursed energy').append(Text.gray(' - the air thickens around ' + SHORT))) } catch (e) { }
    })
    let list = null
    try { list = f.level.getEntitiesWithin(f.boss.boundingBox.inflate(RA + 6)) } catch (e) { return }
    let arr = list == null ? [] : (typeof list.toArray === 'function' ? list.toArray() : list)
    let n = 0
    for (let i = 0; i < arr.length && n < 16; i++) {
      let e = arr[i]
      try {
        if (e == null || e.isPlayer() || !e.isLiving() || isKing(e)) continue
        if ((S.isBoss && S.isBoss(e)) || Number(e.getMaxHealth()) > 30) continue
        effect(e, 'minecraft:slowness', 120, 4)
        effect(e, 'minecraft:weakness', 120, 1)
        n++
      } catch (x) { }
    }
  }
  function conquer(f, strong) { pressure(f, strong) }
  // Armament Haki in bursts: for armamentTicks every armamentEvery ticks (armamentEveryTwo in his second phase) his hands
  // turn black - True Prime Piece's busohaki on him, so a logia body cannot slip those blows; between the bursts it can.
  function hakiWindow(f) {
    if (!HAKI || !HAS_TPP || f.boss == null) return
    let every = f.phase === 2 ? HAKI_EVERY2 : HAKI_EVERY
    if (f.t % every !== 40) return                     // the first burst comes 2 s into the fight
    effect(f.boss, 'trueprimepiecetwo:busohaki', HAKI_ON, 0)
    f.hakiUntil = f.t + HAKI_ON
    let b = P(f.boss)
    fxOn(f, f.boss, 'busoimpact', 1)
    modSound(f, 'trueprimepiecetwo:hakion', 'minecraft:block.anvil.place', b.x, b.y, b.z, 1.6, 0.8)
    fighters(f).forEach(p => { try { p.setStatusMessage(Text.darkGray('Armament Haki: ').append(Text.gray(SHORT + "'s hands turn black - no logia slips them now"))) } catch (e) { } })
  }
  function hakiOn(f) { return HAKI && HAS_TPP && f.hakiUntil != null && f.t < f.hakiUntil }
  // Observation: called (through the hook chain) from 22_mastery.js's LivingAttackEvent before a blow lands
  let prevAttacked = S.bossAttackedHook
  S.bossAttackedHook = function (event) {
    let v = event.getEntity()
    if (!isKing(v)) return prevAttacked ? prevAttacked(event) : false
    let f = fights.get(String(v.getPersistentData().getString(PR.tag)))
    if (f == null || f.state !== 'fight' || f.heartAt >= 0 || f.boss == null) return false
    let pl = S.responsiblePlayer(event.getSource())
    if (pl == null) return false
    let chance = f.phase === 2 ? KEN2 : KEN
    if (chance <= 0 || f.t < (f.kenUntil || 0) || Math.random() >= chance) return false
    if (f.cast != null && (f.cast.name === 'domain' || f.cast.name === 'fuga')) return false
    f.kenUntil = f.t + 80
    event.setCanceled(true)
    sidestep(f, pl)
    return true
  }
  function sidestep(f, pl) {
    let b = P(f.boss), q = P(pl)
    let dx = b.x - q.x, dz = b.z - q.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz))
    let side = Math.random() < 0.5 ? 1 : -1
    let tx = b.x - dz / d * 2 * side, tz = b.z + dx / d * 2 * side
    if (hdist({ x: tx, z: tz }, f.c) > RA - 1) { tx = b.x + dz / d * 2 * side; tz = b.z - dx / d * 2 * side }
    particle(f, 'minecraft:splash', b.x, b.y + 1, b.z, 0.4, 0.6, 0.4, 0.2, 16)
    place(f.boss, tx, b.y, tz, null, null, true)
    face(f.boss, q)
    sound(f, 'minecraft:entity.dolphin.swim', b.x, b.y, b.z, 2, 0.8)
    try { pl.setStatusMessage(Text.aqua('Observation Haki: ').append(Text.white(SHORT + ' read it in the water'))) } catch (e) { }
  }
  function swing(f) { try { f.boss.swing(InteractionHand.MAIN_HAND, true) } catch (e) { try { f.boss.swing(InteractionHand.MAIN_HAND) } catch (e2) { } } }

  let A = {}
  // JujutsuCraft's own particles and sounds (assets/jujutsucraft), or vanilla ones when it is not installed
  function cursed(f, id, alt, x, y, z, dx, dy, dz, speed, count) { particle(f, FX && HAS_JJK ? 'jujutsucraft:' + id : alt, x, y, z, dx, dy, dz, speed, count) }
  function cursedSound(f, id, alt, x, y, z, vol, pitch) { sound(f, FX && HAS_JJK ? 'jujutsucraft:' + id : alt, x, y, z, vol, pitch) }
  function edgeSound(f, id, alt, x, y, z, vol, pitch) { sound(f, FX && HAS_EDGE ? 'project_edgerunner:' + id : alt, x, y, z, vol, pitch) }
  function segDist(p, a, b) {
    let vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z
    let L2 = vx * vx + vy * vy + vz * vz
    let k = L2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy + (p.z - a.z) * vz) / L2))
    let dx = p.x - (a.x + vx * k), dy = p.y - (a.y + vy * k), dz = p.z - (a.z + vz * k)
    return Math.sqrt(dx * dx + dy * dy + dz * dz)
  }
  function body(p) { let q = P(p); q.y += 1.0; return q }
  function ahead(f, k) {
    let yaw = (yawOf(f.boss) + 90) * 3.141592653589793 / 180, b = P(f.boss)
    return { x: b.x + Math.cos(yaw) * k, y: b.y, z: b.z + Math.sin(yaw) * k, dx: Math.cos(yaw), dz: Math.sin(yaw) }
  }
  function clampArena(f, q) {
    let d = hdist(q, f.c)
    if (d <= RA - 1.5) return q
    let k = (RA - 1.5) / d
    return { x: f.c.x + (q.x - f.c.x) * k, y: q.y, z: f.c.z + (q.z - f.c.z) * k }
  }

  // CURSED TECHNIQUE: Dismantle - two fingers flick, and an invisible cut flies at you. Each cut is aimed a moment
  // before it flies (a faint red line): step aside.
  A.dismantle = {
    cd: [80, 60],
    ready: f => { let t = nearest(f, fighters(f)); return t != null && dist3(P(t), P(f.boss)) <= 26 ? t : null },
    start: (f, c) => {
      pose(f, 'dismantle')
      c.aims = []
      cursedSound(f, 'frame_set', 'minecraft:block.amethyst_block.chime', c.b.x, c.b.y + 2, c.b.z, 1.6, 0.8)
    },
    tick: (f, c) => {
      root(f)
      let live = fighters(f)
      let tgt = c.target != null && c.target.isAlive() && inArena(f, c.target) ? c.target : nearest(f, live)
      if (tgt != null) face(f.boss, P(tgt))
      // four cuts, one every 8 ticks; each is aimed 5 ticks before it flies
      let k = c.t - 4
      if (tgt != null && k >= 0 && k < 32 && k % 8 === 0) {
        let from = eye(f.boss), to = body(tgt)
        let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, d = Math.max(0.5, Math.sqrt(dx * dx + dy * dy + dz * dz))
        let far = { x: from.x + dx / d * 28, y: from.y + dy / d * 28, z: from.z + dz / d * 28 }
        c.aims.push({ at: c.t + 5, a: from, b: far })
        line(f, 'minecraft:dust 0.8 0.05 0.1 0.6', from, far, 1.2, 1)
      }
      c.aims.forEach(m => {
        if (m.at !== c.t) return
        swing(f)
        cursed(f, 'particle_slash', 'minecraft:sweep_attack', m.a.x, m.a.y, m.a.z, 0.2, 0.2, 0.2, 0, 2)
        line(f, FX && HAS_JJK ? 'jujutsucraft:particle_slash' : 'minecraft:sweep_attack', m.a, m.b, 2.2, 1)
        cursedSound(f, 'sword_sweep', 'minecraft:entity.player.attack.sweep', m.a.x, m.a.y, m.a.z, 2, 1.3)
        live.forEach(p => {
          if (segDist(body(p), m.a, m.b) > 1.25) return
          hit(f, p, 9)
          let q = body(p)
          cursed(f, 'particle_blood_red', 'minecraft:damage_indicator', q.x, q.y, q.z, 0.3, 0.4, 0.3, 0.05, 8)
          fxOn(f, p, 'slashzap', 1)
        })
      })
      return c.t >= 42
    }
  }
  // CURSED TECHNIQUE: Cleave - all four arms cross and cut down in an X, blades out; it cuts deeper the tougher you are
  A.cleave = {
    cd: [120, 90],
    ready: f => { let t = nearest(f, fighters(f)); return t != null && dist3(P(t), P(f.boss)) <= 5 ? t : null },
    start: (f, c) => {
      pose(f, 'cleave')
      edgeSound(f, 'mantis_deploy', 'minecraft:item.trident.return', c.b.x, c.b.y + 1, c.b.z, 1.6, 1)
    },
    tick: (f, c) => {
      root(f)
      if (c.t < 11) {
        if (c.target != null && c.target.isAlive()) face(f.boss, P(c.target))
        if (c.t % 3 === 0) cursed(f, 'particle_curse_power_red', 'minecraft:dust 0.8 0 0.1 1', c.b.x, c.b.y + 2.2, c.b.z, 0.5, 0.4, 0.5, 0.02, 4)
        return false
      }
      if (c.t === 11) {
        swing(f)
        let fr = ahead(f, 2.2)
        fxOn(f, f.boss, 'strongestslash', 1.2)
        cursed(f, 'particle_slash_large', 'minecraft:sweep_attack', fr.x, fr.y + 1.3, fr.z, 0.6, 0.4, 0.6, 0, 3)
        edgeSound(f, 'mantis_slash_cross', 'minecraft:entity.player.attack.sweep', fr.x, fr.y, fr.z, 2.4, 0.9)
        cursedSound(f, 'strong_hit', 'minecraft:entity.player.attack.crit', fr.x, fr.y, fr.z, 2, 0.8)
        let b = P(f.boss)
        fighters(f).forEach(p => {
          let q = P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz)
          if (d > 5.5 || d < 0.01) return
          if ((dx * fr.dx + dz * fr.dz) / d < 0.25 && d > 2) return
          let mx = 20
          try { mx = Number(p.getMaxHealth()) } catch (e) { }
          hit(f, p, 10 + mx * num(V.cleaveShare, 0.08))
          effect(p, 'minecraft:weakness', 80, 0)
          fxOn(f, p, 'bloodsplash', 1)
          cursed(f, 'particle_blood_red', 'minecraft:damage_indicator', q.x, q.y + 1, q.z, 0.4, 0.5, 0.4, 0.1, 14)
          push(p, dx / d * 1.1, 0.35, dz / d * 1.1)
        })
      }
      if (c.t === 18) edgeSound(f, 'mantis_retract', 'minecraft:item.trident.return', c.b.x, c.b.y + 1, c.b.z, 1.4, 1.1)
      return c.t >= 20
    }
  }
  // FISHMAN KARATE: Uchimizu - a scoop of water flung so hard each drop flies like a bullet
  A.uchimizu = {
    cd: [100, 80],
    ready: f => {
      let b = P(f.boss), best = null
      fighters(f).forEach(p => { let d = dist3(P(p), b); if (d >= 4 && d <= 26 && (best == null || d < dist3(P(best), b))) best = p })
      return best
    },
    start: (f, c) => { pose(f, 'uchimizu'); c.shots = [] },
    tick: (f, c) => {
      root(f)
      if (c.t < 8 && c.target != null && c.target.isAlive()) face(f.boss, P(c.target))
      if (c.t === 3) particle(f, 'minecraft:splash', c.b.x, c.b.y + 1.5, c.b.z, 0.6, 0.3, 0.6, 0.2, 20)
      if (c.t === 8 && c.target != null) {
        swing(f)
        let from = eye(f.boss), to = body(c.target)
        let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, d = Math.max(0.5, Math.sqrt(dx * dx + dy * dy + dz * dz))
        let n = f.phase === 2 ? 7 : 5
        for (let i = 0; i < n; i++) {
          let s = (i - (n - 1) / 2) * 0.09
          let cs = Math.cos(s), sn = Math.sin(s)
          let vx = (dx * cs - dz * sn) / d, vz = (dx * sn + dz * cs) / d
          c.shots.push({ x: from.x, y: from.y, z: from.z, vx: vx * 1.7, vy: dy / d * 1.7 + (Math.random() - 0.5) * 0.08, vz: vz * 1.7, life: 18, done: false })
        }
        modSound(f, 'trueprimepiecetwo:watermovementbig', 'minecraft:entity.player.splash.high_speed', from.x, from.y, from.z, 2.2, 1.2)
        fxOn(f, f.boss, 'waterspin', 1)
      }
      let live = fighters(f)
      c.shots.forEach(s => {
        if (s.done) return
        for (let sub = 0; sub < 2 && !s.done; sub++) {
          s.x += s.vx / 2; s.y += s.vy / 2; s.z += s.vz / 2
          if (--s.life <= 0 || hdist(s, f.c) > RA + 1 || s.y < f.floorY - 1) { s.done = true; break }
          live.forEach(p => {
            if (s.done || dist3(s, body(p)) > 1.0) return
            s.done = true
            hit(f, p, 7)
            let d = Math.max(0.3, Math.sqrt(s.vx * s.vx + s.vz * s.vz))
            push(p, s.vx / d * 0.5, 0.15, s.vz / d * 0.5)
            particle(f, 'minecraft:splash', s.x, s.y, s.z, 0.3, 0.3, 0.3, 0.3, 14)
            modSound(f, 'trueprimepiecetwo:waterexplosion', 'minecraft:entity.generic.splash', s.x, s.y, s.z, 1.2, 1.6)
          })
        }
        if (!s.done) cursed(f, 'particle_water_no_gravity', 'minecraft:bubble', s.x, s.y, s.z, 0.04, 0.04, 0.04, 0, 2)
      })
      return c.t > 8 && c.shots.every(s => s.done)
    }
  }
  // FISHMAN KARATE: Samehada Shotei - both palms driven forward at once; the shockwave goes through the water in your body
  A.shotei = {
    cd: [140, 110],
    ready: f => { let t = nearest(f, fighters(f)); return t != null && dist3(P(t), P(f.boss)) <= 6 ? t : null },
    start: (f, c) => { pose(f, 'shotei') },
    tick: (f, c) => {
      root(f)
      if (c.t < 10) {
        if (c.target != null && c.target.isAlive()) face(f.boss, P(c.target))
        if (c.t % 2 === 0) particle(f, 'minecraft:bubble_pop', c.b.x, c.b.y + 1.4, c.b.z, 0.6, 0.5, 0.6, 0.05, 6)
        return false
      }
      if (c.t === 10) {
        let fr = ahead(f, 2)
        fxAt(f, 'waterexplosion', fr.x, fr.y + 1.2, fr.z)
        if (!modsOn()) particle(f, 'minecraft:splash', fr.x, fr.y + 1.2, fr.z, 1.2, 0.8, 1.2, 0.5, 60)
        particle(f, 'minecraft:sonic_boom', fr.x, fr.y + 1.3, fr.z, 0, 0, 0, 0, 1)
        modSound(f, 'trueprimepiecetwo:waterexplosion', 'minecraft:entity.generic.splash', fr.x, fr.y, fr.z, 3, 0.7)
        cursedSound(f, 'punch', 'minecraft:entity.player.attack.knockback', fr.x, fr.y, fr.z, 2, 0.7)
        let b = P(f.boss)
        fighters(f).forEach(p => {
          let q = P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz)
          if (d > 7.5 || d < 0.01) return
          if ((dx * fr.dx + dz * fr.dz) / d < 0.4 && d > 2) return
          hit(f, p, 16)
          push(p, dx / d * 2.6, 0.55, dz / d * 2.6)
          effect(p, 'minecraft:nausea', 80, 0)
          effect(p, 'minecraft:slowness', 40, 1)
          shake(p, 12)
        })
      }
      return c.t >= 22
    }
  }
  // CYBERWARE: Mantis Blades - they unfold from his lower forearms and he lunges through you
  A.mantis = {
    cd: [160, 120],
    ready: f => {
      let b = P(f.boss), best = null
      fighters(f).forEach(p => { let d = dist3(P(p), b); if (d >= 5 && d <= 20 && (best == null || d > dist3(P(best), b))) best = p })
      return best
    },
    start: (f, c) => {
      pose(f, 'mantis')
      c.hitSet = {}
      edgeSound(f, 'mantis_deploy', 'minecraft:item.trident.return', c.b.x, c.b.y + 1, c.b.z, 2, 1)
      edgeSound(f, 'mantis_ready', 'minecraft:block.chain.place', c.b.x, c.b.y + 1, c.b.z, 1.4, 1)
    },
    tick: (f, c) => {
      let b = P(f.boss)
      if (c.t < 6) {
        root(f)
        if (c.target != null && c.target.isAlive()) face(f.boss, P(c.target))
        particle(f, 'minecraft:electric_spark', b.x, b.y + 1, b.z, 0.5, 0.4, 0.5, 0.05, 3)
        return false
      }
      if (c.t === 6) {
        let t = c.target != null && c.target.isAlive() ? P(c.target) : ahead(f, 10)
        let dx = t.x - b.x, dz = t.z - b.z, d = Math.max(0.5, Math.sqrt(dx * dx + dz * dz))
        c.to = clampArena(f, { x: t.x + dx / d * 3, y: b.y, z: t.z + dz / d * 3 })
        c.from = b
        edgeSound(f, 'mantis_leap', 'minecraft:entity.player.attack.sweep', b.x, b.y, b.z, 2, 1)
      }
      if (c.t >= 6 && c.t <= 14 && c.to != null) {
        let k = (c.t - 5) / 9
        let n = { x: c.from.x + (c.to.x - c.from.x) * k, y: b.y, z: c.from.z + (c.to.z - c.from.z) * k }
        let yaw = Math.atan2(-(c.to.x - c.from.x), c.to.z - c.from.z) * 180 / 3.141592653589793
        let bad = place(f.boss, n.x, n.y, n.z, yaw, 0, true)
        if (bad != null) oops(f, 'mantis dash', bad)
        particle(f, 'minecraft:crit', n.x, n.y + 1, n.z, 0.4, 0.4, 0.4, 0.2, 4)
        particle(f, 'minecraft:dust 0.2 0.85 0.9 1.1', n.x, n.y + 1.1, n.z, 0.3, 0.4, 0.3, 0, 3)
        fighters(f).forEach(p => {
          let k2 = S.uuidOf(p)
          if (c.hitSet[k2] || dist3(body(p), { x: n.x, y: n.y + 1, z: n.z }) > 1.9) return
          c.hitSet[k2] = true
          hit(f, p, 14)
          edgeSound(f, 'mantis_hit', 'minecraft:entity.player.attack.strong', n.x, n.y, n.z, 2, 1)
          let q = body(p)
          cursed(f, 'particle_blood_red', 'minecraft:damage_indicator', q.x, q.y, q.z, 0.3, 0.3, 0.3, 0.05, 8)
        })
      }
      if (c.t === 15) {
        swing(f)
        edgeSound(f, 'mantis_slash_cross', 'minecraft:entity.player.attack.sweep', b.x, b.y, b.z, 2, 1)
      }
      if (c.t === 22) edgeSound(f, 'mantis_retract', 'minecraft:item.trident.return', b.x, b.y, b.z, 1.4, 1)
      if (c.t > 14) root(f)
      return c.t >= 24
    }
  }
  // CURSED TECHNIQUE (second phase): Fuga - "Open." An arrow of fire drawn between his hands, and the blast where it lands
  A.fuga = {
    phase: 2,
    cd: [999999, 260],
    ready: f => { let t = nearest(f, fighters(f)); return t != null && dist3(P(t), P(f.boss)) <= 32 ? t : null },
    start: (f, c) => {
      pose(f, 'fuga_charge')
      say(f, pick(['Open.', 'Burn.', 'Fuga.']))
      cursedSound(f, 'flame_explode', 'minecraft:item.firecharge.use', c.b.x, c.b.y + 1.5, c.b.z, 1.2, 0.6)
    },
    tick: (f, c) => {
      let b = P(f.boss)
      if (c.t < 24) {
        root(f)
        if (c.target != null && c.target.isAlive()) { face(f.boss, P(c.target)); c.aim = body(c.target) }
        let fr = ahead(f, 1.2)
        cursed(f, 'particle_flame', 'minecraft:flame', fr.x, b.y + 2.2, fr.z, 0.35, 0.15, 0.35, 0.02, 5)
        if (c.t % 4 === 0) particle(f, 'minecraft:lava', fr.x, b.y + 2.2, fr.z, 0.2, 0.1, 0.2, 0, 1)
        return false
      }
      if (c.t === 24) {
        pose(f, 'fuga_release')
        swing(f)
        let from = eye(f.boss), to = c.aim || ahead(f, 12)
        let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, d = Math.max(0.5, Math.sqrt(dx * dx + dy * dy + dz * dz))
        c.arrow = { x: from.x, y: from.y, z: from.z, vx: dx / d * 2.4, vy: dy / d * 2.4, vz: dz / d * 2.4, left: Math.ceil((d + 3) / 2.4) }
        fxOn(f, f.boss, 'phiken1', 1.6)
        sound(f, 'minecraft:entity.blaze.shoot', from.x, from.y, from.z, 3, 0.5)
      }
      if (c.arrow != null && !c.arrow.done) {
        let a = c.arrow
        let boom = false
        for (let sub = 0; sub < 3 && !boom; sub++) {
          a.x += a.vx / 3; a.y += a.vy / 3; a.z += a.vz / 3
          cursed(f, 'particle_fire_spark', 'minecraft:flame', a.x, a.y, a.z, 0.1, 0.1, 0.1, 0.01, 3)
          particle(f, 'minecraft:flame', a.x, a.y, a.z, 0.05, 0.05, 0.05, 0.01, 2)
          fighters(f).forEach(p => { if (dist3(body(p), a) < 1.3) boom = true })
          if (hdist(a, f.c) > RA || a.y < f.floorY + 0.2) boom = true
        }
        if (--a.left <= 0) boom = true
        if (boom) {
          a.done = true
          c.doneAt = c.t
          fxAt(f, 'hikenkaboomie', a.x, a.y, a.z)
          particle(f, 'minecraft:explosion_emitter', a.x, a.y, a.z, 0, 0, 0, 0, 1)
          particle(f, 'minecraft:flame', a.x, a.y, a.z, 2.5, 1.5, 2.5, 0.15, modsOn() ? 30 : 90)
          cursed(f, 'particle_fire_spark', 'minecraft:lava', a.x, a.y, a.z, 2, 1, 2, 0.2, 30)
          sound(f, 'minecraft:entity.generic.explode', a.x, a.y, a.z, 4, 0.6)
          cursedSound(f, 'flame_explode', 'minecraft:entity.blaze.shoot', a.x, a.y, a.z, 3, 0.8)
          fighters(f).forEach(p => {
            let q = body(p), d = dist3(q, a)
            if (d > 5.5) return
            hit(f, p, 30 * (1 - d / 8))
            try { p.setSecondsOnFire(5) } catch (e) { try { p.setRemainingFireTicks(100) } catch (e2) { } }
            let hx = q.x - a.x, hz = q.z - a.z, hd = Math.max(0.3, Math.sqrt(hx * hx + hz * hz))
            push(p, hx / hd * 1.4, 0.7, hz / hd * 1.4)
            shake(p, 16)
          })
        }
      }
      if (c.t > 24) root(f)
      return c.doneAt != null && c.t >= c.doneAt + 10
    }
  }
  // DOMAIN EXPANSION (second phase): Malevolent Shrine - the hand sign, then a domain of cuts that never miss.
  // Crouch to brace against it (a simple domain of your own): the cuts do half.
  A.domain = {
    phase: 2,
    cd: [999999, 600],
    ready: f => fighters(f).length > 0,
    start: (f, c) => {
      pose(f, 'domain')
      c.end = 30 + DOMAIN_TICKS
    },
    tick: (f, c) => {
      root(f)
      let b = P(f.boss)
      if (c.t === 8) cursedSound(f, 'clap', 'minecraft:block.wooden_door.close', b.x, b.y + 1.5, b.z, 2.5, 0.8)
      if (c.t === 10) {
        say(f, 'Domain Expansion... Malevolent Shrine.')
        titleNear(f, RA + 20, { text: 'DOMAIN EXPANSION', color: 'dark_red', bold: true }, { text: 'Malevolent Shrine  -  crouch to brace against it', color: 'gray' }, '5 50 15')
      }
      if (c.t < 30) {
        cursed(f, 'particle_curse_power_red', 'minecraft:dust 0.7 0 0.05 1.4', b.x, b.y + 1.5, b.z, 0.8, 1, 0.8, 0.05, 6)
        return false
      }
      if (c.t === 30) {
        cursedSound(f, 'piano_horror', 'minecraft:ambient.cave', b.x, b.y, b.z, 3, 0.8)
        sound(f, 'minecraft:entity.warden.emerge', b.x, b.y, b.z, 3, 0.5)
        for (let r = 3; r <= RA; r += 4) {
          for (let i = 0; i < 12; i++) {
            let a = i / 12 * 3.141592653589793 * 2 + r
            particle(f, 'minecraft:dust 0.55 0 0.05 2', f.c.x + Math.cos(a) * r, f.floorY + 0.2, f.c.z + Math.sin(a) * r, 0.4, 0.05, 0.4, 0, 3)
          }
        }
        fighters(f).forEach(p => effect(p, 'minecraft:darkness', Math.max(DOMAIN_TICKS, c.end - 30) + 40, 0))   // 4.0.6: as long as it stands
      }
      if (c.t > 30 && c.t <= c.end) {
        if (c.t % 10 === 0) cursed(f, 'particle_darkness', 'minecraft:smoke', f.c.x, f.floorY + 3, f.c.z, RA * 0.5, 2, RA * 0.5, 0, 12)
        if (c.t % 20 === 0) cursedSound(f, 'wind_chime', 'minecraft:block.amethyst_block.resonate', b.x, b.y, b.z, 2, 0.7)
        if (c.t % 6 === 0) {
          fighters(f).forEach(p => {
            let q = body(p)
            let braced = false
            try { braced = !!p.isCrouching() } catch (e) { try { braced = !!p.isShiftKeyDown() } catch (e2) { } }
            hit(f, p, DOMAIN_DMG * (braced ? 0.5 : 1) * (c.jj && JJ() != null && JJ().domainUp(f.boss) ? num(V.jjkDomainShare, 0.5) : 1))
            cursed(f, 'particle_slash', 'minecraft:sweep_attack', q.x, q.y, q.z, 0.7, 0.7, 0.7, 0, 2)
            if (c.t % 12 === 0) cursed(f, 'particle_blood_red', 'minecraft:damage_indicator', q.x, q.y, q.z, 0.3, 0.4, 0.3, 0.05, 4)
            cursedSound(f, 'sword_sweep', 'minecraft:entity.player.attack.sweep', q.x, q.y, q.z, 0.9, 1.2 + Math.random() * 0.4)
          })
        }
      }
      if (c.t === c.end) {
        fighters(f).forEach(p => unEffect(p, 'minecraft:darkness'))
        cursedSound(f, 'school_bell', 'minecraft:block.bell.use', b.x, b.y, b.z, 2, 0.6)
        pose(f, 'none')
      }
      return c.t >= c.end + 6
    }
  }


  // ------------------------------------------------------------------ 4.0: Jujutsu Craft's own Sukuna technique
  // With Jujutsu Craft (jjk true in his tuning) Dismantle, Cleave, Fuga and Malevolent Shrine are that mod's own, cast the
  // way its Sukuna casts them (55_boss_powers.js: 105 Dismantle, 106 Cleave, 107 Open / Fuga, 120 Malevolent Shrine). A
  // cast whose technique does not come out within 40 ticks falls back to his own drawing of it, from the start. What his
  // slashes and his arrow of fire catch also takes STODD's hit (the numbers his own versions use), so the fight keeps its
  // weight whatever Jujutsu Craft's own damage comes to. The shrine is Jujutsu Craft's barrier; the sure-hit cuts inside it
  // are still his (jjkDomainShare of them while its own domain stands, since it cuts too), crouching still braces.
  function JJ() { return S.bossPowers ? S.bossPowers.jjk : null }
  function useJJK() { return V.jjk !== false && JJ() != null && JJ().on() }
  let JJK_KINDS = {
    'jujutsucraft:projectile_slash': { kind: 'slash', r: 1.6, every: 10, raw: 9 },
    'jujutsucraft:flame_arrow': { kind: 'fuga', r: 3.5, once: true, raw: 24 },
    'jujutsucraft:rock_fragment': { kind: 'cleave' },
    'jujutsucraft:entity_malevolent_shrine': { kind: 'shrine' }, 'jujutsucraft:entity_malevolent_shrine_2': { kind: 'shrine' }
  }
  function jjkTick(f) {
    if (f.boss == null || !useJJK()) return
    JJ().track(f, f.boss, JJK_KINDS, fighters(f), (kind, p) => {
      Object.keys(JJK_KINDS).forEach(k => { let T = JJK_KINDS[k]; if (T.kind === kind && T.raw) hit(f, p, T.raw) })
      if (kind === 'fuga') { try { p.setSecondsOnFire(5) } catch (e) { } }
    }, RA + 24)
  }
  let JJK_MOVES = { dismantle: { n: 105, kind: 'slash', pose: 'dismantle' }, cleave: { n: 106, kind: null, pose: 'cleave' }, fuga: { n: 107, kind: 'fuga', pose: 'fuga_charge' } }
  Object.keys(JJK_MOVES).forEach(name => {
    let a = A[name], J0 = JJK_MOVES[name], start0 = a.start, tick0 = a.tick
    a.start = (f, c) => {
      let tgt = c.target != null ? c.target : nearest(f, fighters(f))
      if (useJJK() && tgt != null && JJ().cast(f, f.boss, J0.n, tgt)) {
        c.jjk = true
        c.t0 = f.t
        pose(f, J0.pose)
        if (name === 'fuga') say(f, pick(['Open.', 'Burn.', 'Fuga.']))
        return
      }
      start0(f, c)
    }
    a.tick = (f, c) => {
      if (c.jjk === true) {
        root(f)
        let tgt = c.target != null && c.target.isAlive() ? c.target : nearest(f, fighters(f))
        if (tgt != null) face(f.boss, P(tgt))
        if (JJ().wait(f, f.boss, c, J0.kind, NAME)) return true
        if (c.jjk === false) { start0(f, c); return false }        // nothing came out: his own version, from the start
        return false
      }
      return tick0(f, c)
    }
  })
  // the shrine: Jujutsu Craft's own barrier over his own sure hit
  ;(function () {
    let a = A.domain, start0 = a.start, tick0 = a.tick
    a.start = (f, c) => {
      start0(f, c)
      c.jj = V.jjkDomain !== false && useJJK() && JJ().cast(f, f.boss, 120, nearest(f, fighters(f)))
      if (c.jj) c.open = JJ().domainOpenTicks(f.level)
    }
    a.tick = (f, c) => {
      // 4.0.6: Jujutsu Craft's barrier takes about 65 ticks to go up (JJ().domainOpenTicks). Up to 4.0.5 he judged it failed
      // at 40 and closed it while it was rising, and gave it only domainTicks (5 s) once it stood. Now he holds the hand
      // sign while it rises; once it stands his domain lasts jjkDomainTicks; only if it has not stood by open + 40 does his
      // own drawing (its darkness and floor of blood) carry the domain.
      if (c.jj && !c.opened) {
        if (JJ().domainUp(f.boss)) {
          c.opened = true
          c.end = c.resumed ? Math.max(c.end, c.t + 20) : Math.max(c.end, c.t + Math.max(DOMAIN_TICKS, num(V.jjkDomainTicks, 400)))
        } else if (c.t >= 29) {
          c.wait = (c.wait || 0) + 1
          if (c.wait + 29 > (c.open || 65) + 40) {
            c.jj = false; JJ().stop(f, f.boss)
            console.warn('[STODD] ' + NAME + ': Jujutsu Craft\'s Malevolent Shrine did not open; drawing his own')
          } else {
            root(f)
            let tg = nearest(f, fighters(f))
            if (tg != null) face(f.boss, P(tg))
            c.t = 28                       // the hand sign held while the barrier rises
            return false
          }
        }
      }
      return tick0(f, c)
    }
    a.end = f => { if (JJ() != null && f.boss != null) { try { JJ().closeDomain(f, f.boss) } catch (e) { } } }
  })()
  function jjkDomainOpen(f) { return useJJK() && f.boss != null && f.cast != null && f.cast.name === 'domain' && f.cast.jj && JJ().domainUp(f.boss) }

  // Malevolent Shrine is a Domain Expansion to Conqueror's Haki (25_domain_clash.js), at ryomengyo.domainLevel. A player of a
  // higher level shatters it. One of the same level clashes with him: the domain is suspended (no cuts, he fights on) for the
  // clash; if he wins it reopens for the time it had left, if he loses it is shattered and he staggers.
  function domainShatter(f) {
    if (f.cast != null && f.cast.name === 'domain') endCast(f)
    if (JJ() != null && f.boss != null) { try { JJ().closeDomain(f, f.boss) } catch (e) { } }
    f.domainHeld = null
    fighters(f).forEach(p => unEffect(p, 'minecraft:darkness'))
    root(f)
    f.nextCast = f.t + 60
    let b = P(f.boss)
    cursedSound(f, 'glass_crash', 'minecraft:block.glass.break', b.x, b.y + 1, b.z, 3, 0.6)
    cursed(f, 'particle_broken_glass', 'minecraft:crit', b.x, b.y + 2, b.z, 3, 2, 3, 0.2, 40)
    effect(f.boss, 'minecraft:slowness', 60, 3)
    say(f, pick(['My shrine... broken by a mere roar of will?', 'Tch. That Haki... it cuts deeper than my domain.']))
  }
  function domainHold(f, on, outcome) {
    if (on) {
      if (f.cast == null || f.cast.name !== 'domain') return
      f.domainHeld = { left: Math.max(20, f.cast.end - f.cast.t) }
      endCast(f)
      fighters(f).forEach(p => unEffect(p, 'minecraft:darkness'))
      say(f, 'You would test your will against my shrine? Come, then.')
      return
    }
    if (outcome === 'won' && f.domainHeld != null && f.boss != null && f.boss.isAlive() && f.state === 'fight') {
      let left = f.domainHeld.left
      f.domainHeld = null
      if (f.cast != null) endCast(f)
      startCast(f, { name: 'domain', target: null })
      f.cast.t = 29                         // straight back to the opening of the domain, without the hand sign
      f.cast.end = 30 + left
      f.cast.resumed = true                 // 4.0.6: Jujutsu Craft's barrier rises again, then he has the time he had left
      return
    }
    f.domainHeld = null
  }
  if (S.domainSources) {
    S.domainSources.push(function (user, range) {
      let out = []
      fights.forEach(f => {
        if (f.boss == null || f.state !== 'fight') return
        let open = (f.cast != null && f.cast.name === 'domain' && f.cast.t >= 30) || jjkDomainOpen(f)
        if (!open && f.domainHeld == null) return
        if (dist3(P(user), P(f.boss)) > range && !inArena(f, user)) return
        out.push({
          e: f.boss, level: Math.round(num(V.domainLevel, 20)), name: 'Malevolent Shrine',
          active: () => f.boss != null && f.boss.isAlive() && ((f.cast != null && f.cast.name === 'domain' && f.cast.t >= 30) || jjkDomainOpen(f) || f.domainHeld != null),
          cancel: () => domainShatter(f),
          hold: (on, outcome) => domainHold(f, on, outcome)
        })
      })
      return out
    })
  }

  let ORDER = ['dismantle', 'cleave', 'uchimizu', 'shotei', 'mantis', 'fuga', 'domain']
  let WEIGHT = { dismantle: 3, cleave: 3, uchimizu: 2, shotei: 2, mantis: 2, fuga: 2, domain: 1 }

  function chooseAbility(f) {
    let now = f.t
    let opts = []
    // anyone keeping out of his reach is cut from afar first
    let far = A.dismantle.ready(f)
    if (far != null && (f.cd.dismantle || 0) <= now && (!inArena(f, far) || P(far).y - f.floorY > 6)) return { name: 'dismantle', target: far }
    ORDER.forEach(name => {
      let a = A[name]
      if (a.phase && f.phase < a.phase) return
      if (name === 'domain' && f.domainHeld != null) return      // suspended in a clash with Conqueror's Haki
      if ((f.cd[name] || 0) > now) return
      if ((V.abilities || {})[name] === false) return
      let r = a.ready(f)
      if (!r) return
      let w = WEIGHT[name] || 1
      for (let i = 0; i < w; i++) opts.push({ name: name, target: r === true ? null : r })
    })
    return pick(opts)
  }
  function startCast(f, choice) {
    let a = A[choice.name]
    f.cast = { name: choice.name, t: 0, target: choice.target, b: P(f.boss) }
    f.cd[choice.name] = f.t + a.cd[f.phase === 2 ? 1 : 0]
    try { a.start(f, f.cast) } catch (e) { oops(f, choice.name + ' (start)', e) }
  }
  function endCast(f) {
    if (f.cast == null) return
    let a = A[f.cast.name]
    if (a && a.end) { try { a.end(f) } catch (e) { } }
    if (f.cast.name === 'domain') fighters(f).forEach(p => unEffect(p, 'minecraft:darkness'))
    pose(f, 'STANDING')
    f.cast = null
    f.nextCast = f.t + (f.phase === 2 ? num(V.castGapTwo, 24) : num(V.castGap, 38))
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
    try { b = makeBoss(f) } catch (e) { console.error('[STODD] Ryomen-Gyo: ' + e) }
    f.spawning = false
    if (b == null) {
      tellNear(f, 90, Text.red('[STODD] Ryomen-Gyo could not take form. ' + (f.formWhy || 'No entity type would spawn.')))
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
    particle(f, 'minecraft:bubble_column_up', f.c.x, f.floorY + 2, f.c.z, 1, 2, 1, 0.3, 120)
    sound(f, 'minecraft:entity.elder_guardian.curse', f.c.x, f.floorY, f.c.z, 3, 0.6)
    sound(f, 'minecraft:entity.wither.spawn', f.c.x, f.floorY, f.c.z, 2, 0.8)
    particle(f, 'minecraft:splash', f.c.x, f.floorY + 1, f.c.z, 2, 1, 2, 0.5, 80)
    titleNear(f, RA + 40, { text: NAME.toUpperCase(), color: 'dark_aqua', bold: true },
      { text: 'Bounty \u0E3F' + berries(BOUNTY), color: 'yellow' }, '10 70 20')
    if (MUSIC !== '') inDim(f, 'playsound ' + MUSIC + ' music @a[x=' + Math.round(f.c.x) + ',y=' + f.floorY + ',z=' + Math.round(f.c.z) + ',distance=..' + (RA + 40) + '] ' + f1(f.c.x) + ' ' + f1(f.floorY) + ' ' + f1(f.c.z) + ' 1 1')
    say(f, pick(PR.intro || ['You offered me my own finger? Then I will take the hand that held it.',
      'Four hundred and fifty million on my head... the surface still counts kings in coins. How quaint.',
      'Down here, nothing breathes without my leave. Kneel, or be cut.']))
  }

  // His second phase: at phaseTwoAt of his health (or a blow that would have killed him) he falls to one knee; Reverse Cursed
  // Technique mends a little, his second pair of eyes opens, and he rises unbound (the roar follows in tickBattle)
  function secondHeart(f) {
    f.revived = true
    f.phase = 2
    endCast(f)
    let b = f.boss
    try {
      let mx = Number(b.getMaxHealth()), hp = Number(b.getHealth())
      b.setHealth(Math.min(mx * TRANSFORM_AT, Math.max(hp, mx * 0.3) + mx * MEND))
    } catch (e) { }
    try { b.setInvulnerable(true) } catch (e) { }
    f.heartAt = f.t
    pose(f, 'kneel')
    try { b.setCustomName(Text.darkRed('\u2726 ' + NAME + ' \u2726').bold()) } catch (e) { try { b.setCustomName(Text.of('\u2726 ' + NAME + ' \u2726')) } catch (e2) { } }
    modifier(b, Attributes.MOVEMENT_SPEED, P2_UUID, 'stodd ryomengyo unbound', 0.12)
    let q = P(b)
    cursedSound(f, 'devil_laugh', 'minecraft:entity.evoker.prepare_wololo', q.x, q.y, q.z, 3, 0.7)
    sound(f, 'minecraft:block.conduit.activate', q.x, q.y, q.z, 3, 0.6)
    cursed(f, 'particle_curse_power_red', 'minecraft:dust 0.7 0 0.05 1.6', q.x, q.y + 1.5, q.z, 1, 1.5, 1, 0.2, 80)
    particle(f, 'minecraft:splash', q.x, q.y + 1, q.z, 1.5, 1, 1.5, 0.4, 80)
    fighters(f).forEach(p => {
      let r = P(p), dx = r.x - q.x, dz = r.z - q.z, d = Math.max(0.3, Math.sqrt(dx * dx + dz * dz))
      if (d < 10) push(p, dx / d * 1.4, 0.5, dz / d * 1.4)
    })
    titleNear(f, RA + 40, { text: PR.unbound || 'THE DROWNED KING UNBOUND', color: 'dark_red', bold: true }, { text: 'Reverse Cursed Technique  -  his second eyes open', color: 'gray' }, '5 50 15')
    say(f, pick(PR.p2 || ['Ha... you made me open my other eyes. Now stand still, and be cut.', 'The sea remembers every king it drowned. You will join them.']))
    try {
      if (f.bar != null) {
        f.bar.setColor(BarColor.RED)
        f.bar.setName(component({ text: NAME + ' \u2014 UNBOUND', color: 'dark_red', bold: true, extra: [{ text: '   \u0E3F' + berries(BOUNTY), color: 'yellow', bold: false }] }))
      }
    } catch (e) { }
  }

  function endFight(f, why) {
    dropBar(f)
    if (JJ() != null && f.boss != null) { try { JJ().closeDomain(f, f.boss); if (JJ().casting(f.boss)) JJ().stop(f, f.boss); JJ().clearOwned(f.level, f.boss, RA + 40) } catch (e) { } }
    clearEchoes(f)
    if (MUSIC !== '') inDim(f, 'stopsound @a[x=' + Math.round(f.c.x) + ',y=' + f.floorY + ',z=' + Math.round(f.c.z) + ',distance=..' + (RA + 60) + '] music ' + MUSIC)
    if (why === 'reset' || why === 'broken') {
      if (f.boss != null && f.boss.isAlive()) {
        let q = P(f.boss)
        particle(f, 'minecraft:end_rod', q.x, q.y + 1.3, q.z, 0.6, 1.2, 0.6, 0.15, 60)
        sound(f, 'minecraft:block.beacon.deactivate', q.x, q.y, q.z, 2, 0.5)
        try { f.boss.discard() } catch (e) { try { f.boss.remove('discarded') } catch (e2) { } }
      }
      if (why === 'reset') tellNear(f, 120, Text.darkAqua(NAME + ' ').append(Text.gray('sinks back into the dark water of his shrine. He waits.')))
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
    say(f, pick(PR.last || ['So the sea... finally lets me go. Take my curse, then. It was always heavier than a crown.',
      'Cut down... by the ones who breathe air. Carry my name: the King of Drowned Curses.']))
    let names = fighters(f).map(p => String(p.username))
    let msg = Text.gold('[Bounty] ').append(Text.yellow(names.length ? names.join(', ') : 'Someone'))
      .append(Text.white(' defeated ')).append(Text.gold(NAME).bold()).append(Text.white('! The \u0E3F' + berries(BOUNTY) + ' bounty is claimed.'))
    if (V.announce !== false) f.server.tell(msg)
    else tellNear(f, 120, msg)
    dropLoot(f, q)
    titleNear(f, RA + 40, { text: 'VICTORY', color: 'dark_aqua', bold: true }, { text: f.open ? PR.won : 'The pillar of light at the centre lifts you back up', color: 'white' }, '10 70 20')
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
    } catch (e) { S.log('ryomengyo registry scan ' + e) }
    try {
      BuiltInRegistries.ITEM.getTagNames().forEach(tk => {
        let loc = tk.location()
        if (String(loc.getNamespace()) !== 'project_edgerunner' || String(loc.getPath()).indexOf('cyberware/') !== 0) return
        BuiltInRegistries.ITEM.getTagOrEmpty(tk).forEach(h => {
          let id = String(BuiltInRegistries.ITEM.getKey(h.value()))
          if (!/sandevistan/i.test(id)) cyber.add(id)
        })
      })
    } catch (e) { S.log('ryomengyo cyberware tags ' + e) }
    gura.sort((a, b) => b.score - a.score)
    let best = /(apogee|warp|legend|prototype|t5|mk_?5|tier_?5)/i
    sande.sort((a, b) => (best.test(b) ? 1 : 0) - (best.test(a) ? 1 : 0))
    lootCache = { gura: gura.length ? gura[0].id : null, sande: sande.length ? sande[0] : null, cyber: [] }
    cyber.forEach(x => lootCache.cyber.push(x))
    console.info('[STODD] Ryomen-Gyo loot: ' + lootCache.cyber.length + ' implants to pick from')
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
  // Chained after Vihitor's (56_vihitor.js loads first): each boss handles its own and passes the rest on.
  // LivingDamageEvent, after the power cap: a blow that would kill him before his second phase leaves him standing; no fall damage
  let prevDamage = S.bossDamageHook
  S.bossDamageHook = function (event) {
    let v = event.getEntity()
    if (!isKing(v)) { if (prevDamage) prevDamage(event); return }
    let src = event.getSource()
    let id = ''
    try { id = String(src.getMsgId()) } catch (e) { try { id = String(src.type().msgId()) } catch (e2) { } }
    if (id === 'fall' || id === 'inWall' || id === 'cramming' || id === 'drown' || id === 'flyIntoWall') { event.setAmount(0); return }
    let f = fights.get(String(v.getPersistentData().getString(PR.tag)))
    if (f == null || !SECOND || f.revived) return
    let hp = Number(v.getHealth())
    if (Number(event.getAmount()) >= hp) { event.setAmount(Math.max(0, hp - 1)); f.heartPending = true }
  }
  // LivingHurtEvent: his subdermal plating turns a little of a projectile
  let prevHurt = S.bossHurtHook
  S.bossHurtHook = function (event) {
    let v = event.getEntity()
    if (!isKing(v)) { if (prevHurt) prevHurt(event); return }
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
      console.error('[STODD] Ryomen-Gyo altar: ' + e)
      try { p.tell(Text.red('[STODD] The altar failed: ' + e + ' (see the log)')) } catch (e2) { }
    }
    event.cancel()     // KubeJS 6: cancel() also leaves the handler, so it comes last
  })
  function pedestalUse(p, level, server, held, key, x, y, z) {
    if (itemId(held) !== CHARM) {
      p.setStatusMessage(Text.darkAqua('Drowned Altar: ').append(Text.white('offer a Drowned Finger to wake ' + NAME + ' (bounty \u0E3F' + berries(BOUNTY) + ').')))
      return
    }
    if (fights.has(key)) { p.tell(Text.red(NAME + ' is already awake.')); return }
    let left = cooldownLeft(server, level, key)
    if (left > 0) { p.tell(Text.yellow('The altar is still dripping: ' + Math.ceil(left / 20) + ' s.')); return }
    let temple = findTemple(level, x, y, z)
    if (temple == null) {
      if (V.anywhere === false) {
        p.tell(Text.red('This altar is not in a Drowned Shrine: there is no sealed arena beneath it.'))
        return
      }
      temple = openGround(level, x, y, z)
      p.tell(Text.darkAqua('[Shrine] ').append(Text.gray('No sealed arena under this altar: ' + NAME + ' answers here, on open ground.')))
    }
    if (!p.isCreative()) held.shrink(1)
    let f = newFight(server, level, { x: x, y: y, z: z }, temple, p)
    sound(f, 'minecraft:block.end_portal.spawn', x + 0.5, y + 1, z + 0.5, 2, 0.7)
    sound(f, 'minecraft:entity.warden.emerge', f.c.x, f.sealY, f.c.z, 3, 0.6)
    sound(f, 'minecraft:ambient.underwater.enter', x + 0.5, y + 1, z + 0.5, 2, 0.6)
    particle(f, 'minecraft:bubble_pop', x + 0.5, y + 1.2, z + 0.5, 0.3, 0.6, 0.3, 0.1, 40)
    particle(f, 'minecraft:dust 0.7 0 0.05 1.2', x + 0.5, y + 1.2, z + 0.5, 0.5, 0.5, 0.5, 0.2, 30)
    titleNear(f, RA + 40, { text: f.open ? (PR.stirs || 'The Drowned King stirs...') : 'The shrine opens its mouth...', color: 'dark_red', italic: true }, { text: f.open ? 'The air turns heavy and wet' : 'The floor gives way beneath you', color: 'gray' }, '5 40 15')
    tellNear(f, 90, Text.darkAqua('[Shrine] ').append(Text.yellow(p.username)).append(Text.white(f.open ? ' offered a Drowned Finger. Something stirs...' : ' offered a Drowned Finger. The secret floor opens...')))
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
      if (f.t % 4 === 0) particle(f, 'minecraft:dust_color_transition 0.1 0.5 0.6 2 0.7 0 0.05 1', q.x, q.y + 1.3, q.z, 0.6, 1, 0.6, 0, 6)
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
    try { nb = makeBoss(f) } catch (e) { console.error('[STODD] Ryomen-Gyo: ' + e) }
    f.spawning = false
    f.spawn = keep
    if (nb == null) return false
    f.boss = nb
    f.bossUuid = S.uuidOf(nb)
    try { if (f.lastHp != null && f.lastHp > 0) nb.setHealth(Math.min(Number(nb.getMaxHealth()), f.lastHp)) } catch (e) { }
    try { if (f.lastName != null) nb.setCustomName(f.lastName) } catch (e) { }
    if (f.phase === 2) { try { modifier(nb, Attributes.MOVEMENT_SPEED, P2_UUID, 'stodd boss second phase', 0.12) } catch (e) { } }
    pose(f, 'STANDING')
    console.warn('[STODD] Ryomen-Gyo was removed in the middle of his fight (' + (why || 'unknown') + ') - brought back (' + f.revives + ')')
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
    hakiWindow(f)
    ageEchoes(f)
    if (f.t % 40 === 0 && f.phase === 2) cursed(f, 'particle_curse_power_red', 'minecraft:dust 0.7 0 0.05 1.4', q.x, q.y + 1.3, q.z, 0.5, 0.9, 0.5, 0.02, 4)
    if (f.t % 30 === 0) particle(f, 'minecraft:dripping_water', q.x, q.y + 2, q.z, 0.4, 0.6, 0.4, 0, 3)
    // his second phase: at phaseTwoAt of his health
    if (SECOND && !f.revived && f.heartAt < 0) { try { if (Number(b.getHealth()) <= Number(b.getMaxHealth()) * TRANSFORM_AT) f.heartPending = true } catch (e) { } }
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
    try { jjkTick(f) } catch (e) { oops(f, 'jujutsu', e) }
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
    list.forEach(f => { try { tickFight(f) } catch (e) { console.error('[STODD] Ryomen-Gyo fight: ' + e) } })
  })

  // his death: victory, or the Second Heart if a blow slipped past the damage hook
  EntityEvents.death(event => {
    let v = event.entity
    if (!isKing(v)) return
    let f = fights.get(String(v.getPersistentData().getString(PR.tag)))
    if (f == null) return
    if (SECOND && !f.revived && f.state === 'fight') {
      try { v.setHealth(Number(v.getMaxHealth()) * SECOND_HP) } catch (e) { }
      try { secondHeart(f) } catch (e) { console.error('[STODD] Ryomen-Gyo second heart: ' + e) }
      event.cancel()
    }
    let q = P(v)
    f.server.scheduleInTicks(1, () => {
      try {
        if (v.isAlive() && v.getHealth() > 0) return
        victory(f, q)
      } catch (e) { console.error('[STODD] Ryomen-Gyo victory: ' + e) }
    })
  })

  // he only exists through his altar: any other Ryomen-Gyo (a spawn egg, a summon, one saved with an unloaded chunk) is turned away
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
    } catch (e) { console.warn('[STODD] Ryomen-Gyo restore: ' + e) }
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
        p.tell(Text.darkAqua('[Shrine] ').append(Text.white('The floor above opens. Stand in the pillar of light at the centre to rise.')))
      })
    } catch (e) { }
  })

  // ------------------------------------------------------------------ the Drowned Shrines
  // STODD Core's ShrineFinder (Java) says which sunken islands carry one (one in shrineEvery, never one with a deep village)
  // and where on them it may stand: up to 24 spots round the island's middle, each on the island's land, clear of the
  // dome's stream and tube, with the dome's lowest roof over it and highest floor under it. The first spot whose real ground
  // fits (its chunks loaded, nobody standing in it) gets the shrine, once; built shrines are kept in the server's data.
  let ShrineFinder = null
  try { ShrineFinder = Java.loadClass('stodd.core.mc.ShrineFinder') } catch (e) { }
  let EVERY = Math.max(0, Math.round(num(V.shrineEvery, 15)))
  let SALT = 1381584717
  let T_HALF = 23, T_FOOT = 24, T_ABOVE = 28           // the template (tools/gen_shrine.py): 47 x 52 x 47, the ground at layer 24
  let T_ALTAR = [23, 30, 10]                           // the altar in the template
  let SHRINE = String(V.shrineTemplate || 'stodd:isle/drowned_shrine')
  let BUILD_RANGE = Math.max(64, num(V.buildRange, 160))
  let SHRINES_CFG = PR.main && V.shrines !== false && ShrineFinder != null && EVERY > 0
  function roadShrines() { return roadOn(['ryomengyo', 'ryomengyo_lesser']) }
  function shrinesOn() { return SHRINES_CFG && !roadOn(['ryomengyo']) }     // the King's own shrines move to his road island
  function shrineStore(server) {
    let s = store(server)
    if (!s.contains('shrines')) s.put('shrines', new CompoundTag())
    return s.getCompound('shrines')
  }
  // the shrine islands near (x, z): [{ cx, cz, radius, sea, sites: [{x, z, roof, floor}] }], or null while the search runs
  let shrinesNear = function (level, x, z, R, cells) {
    if (!shrinesOn()) return []
    let rows = null
    try { rows = ShrineFinder.near(level, Math.floor(x), Math.floor(z), Math.floor(R), Math.max(1, cells | 0), EVERY, SALT) } catch (e) { S.log('ryomengyo shrines ' + e); return [] }
    if (rows == null) return null
    let out = []
    for (let i = 0; i < rows.length; i++) {
      let a = rows[i], sites = []
      for (let k = 4; k + 3 < a.length; k += 4) sites.push({ x: Number(a[k]), z: Number(a[k + 1]), roof: Number(a[k + 2]), floor: Number(a[k + 3]) })
      out.push({ cx: Number(a[0]), cz: Number(a[1]), radius: Number(a[2]), sea: Number(a[3]), sites: sites })
    }
    return out
  }
  // where the shrine of one island was built (its altar), or null
  let shrineBuilt = function (server, cx, cz) {
    try {
      let s = shrineStore(server), k = cx + ',' + cz
      if (!s.contains(k)) return null
      let t = s.getCompound(k)
      return t.getBoolean('built') ? { x: t.getInt('x'), y: t.getInt('y'), z: t.getInt('z') } : null
    } catch (e) { return null }
  }
  if (PR.main) { S.shrinesNear = shrinesNear; S.shrineBuilt = shrineBuilt }
  // the ground of one column under the dome: the first solid block from just under the roof down (trees and plants are
  // not ground); 'water' when the column ends in water
  let NOT_GROUND = /(air|leaves|_log|_wood|_stem|hyphae|grass$|fern|flower|tulip|orchid|allium|bluet|daisy|poppy|dandelion|lily|vine|sapling|bush|mushroom|_carpet|snow$|light$|bubble|cloud|kelp|seagrass|coral$|coral_fan|pickle|torch|lantern|sugar_cane|bamboo|azalea|moss_carpet|roots|sprouts|dripleaf|spore|lichen|petals)/
  function groundAt(level, x, z, top, low) {
    let mp = scanPos()
    for (let y = top; y >= low; y--) {
      let st = null
      try { st = stateAt(level, mp.set(x, y, z)) } catch (e) { return null }
      let id = blockId(st)
      if (id === 'minecraft:water' || id === 'minecraft:bubble_column') return { water: true, y: y }
      if (NOT_GROUND.test(id.split(':')[1] || '')) continue
      return { water: false, y: y }
    }
    return null
  }
  function chunksLoaded(level, x0, z0, x1, z1) {
    for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) {
      for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) {
        let ok = false
        try { ok = !!level.hasChunk(cx, cz) } catch (e) {
          try { ok = !!level.isLoaded(new BlockPos(cx * 16 + 8, 64, cz * 16 + 8)) } catch (e2) { ok = false }
        }
        if (!ok) return false
      }
    }
    return true
  }
  // 'built' | 'wait' (its chunks are not loaded, or someone stands in it) | 'bad' (the ground does not fit)
  function tryBuild(level, isl, site) {
    let x0 = site.x - T_HALF, z0 = site.z - T_HALF, x1 = site.x + T_HALF, z1 = site.z + T_HALF
    if (!chunksLoaded(level, x0 - 4, z0 - 4, x1 + 4, z1 + 4)) return 'wait'
    let inside = playersIn(level).some(p => { let q = P(p); return q.x >= x0 - 3 && q.x <= x1 + 4 && q.z >= z0 - 3 && q.z <= z1 + 4 })
    if (inside) return 'wait'
    let top = Math.min(site.roof - 2, 120), low = isl.sea - 6
    let ys = [], wet = 0, n = 0
    for (let i = -T_HALF; i <= T_HALF; i += 11.5) {
      for (let j = -T_HALF; j <= T_HALF; j += 11.5) {
        let g = groundAt(level, Math.round(site.x + i), Math.round(site.z + j), top, low)
        n++
        if (g == null) continue
        if (g.water) wet++
        else ys.push(g.y)
      }
    }
    if (wet > n * 0.2 || ys.length < n * 0.6) return 'bad'
    ys.sort((a, b) => a - b)
    let foot = ys[Math.floor(ys.length / 2)] + 1           // the shrine's ground: the middle of the land's heights
    let roofRoom = site.roof - 3 - T_ABOVE
    if (foot > roofRoom) foot = roofRoom                   // too high for the dome's roof: it is set down into the hill
    if (foot < isl.sea + 2) return 'bad'                   // its platform would be under the inner sea
    if (foot - T_FOOT - 2 <= site.floor) return 'bad'      // its arena would break through the dome's floor
    let ox = x0, oy = foot - T_FOOT, oz = z0
    let dim = 'minecraft:overworld'
    try { dim = dimOf(level) } catch (e) { }
    let server = level.getServer()
    // trees round the edge would be cut in half: clear them in a band just outside the footprint (each fill under 32768 blocks)
    for (let y = foot; y < foot + T_ABOVE; y += 10) {
      ;['#minecraft:leaves', '#minecraft:logs'].forEach(tag => {
        run(server, 'execute in ' + dim + ' run fill ' + (x0 - 4) + ' ' + y + ' ' + (z0 - 4) + ' ' + (x1 + 4) + ' ' + Math.min(foot + T_ABOVE - 1, y + 9) + ' ' + (z1 + 4) + ' minecraft:air replace ' + tag)
      })
    }
    run(server, 'execute in ' + dim + ' run place template ' + SHRINE + ' ' + ox + ' ' + oy + ' ' + oz)
    let altar = { x: ox + T_ALTAR[0], y: oy + T_ALTAR[1], z: oz + T_ALTAR[2] }
    let placed = false
    try { placed = blockId(level.getBlockState(new BlockPos(altar.x, altar.y, altar.z))) === PEDESTAL } catch (e) { }
    if (!placed) { console.warn('[STODD] Ryomen-Gyo: the shrine at ' + ox + ' ' + oy + ' ' + oz + ' did not appear (place template refused?)'); return 'wait' }
    try {
      let t = new CompoundTag()
      t.putBoolean('built', true); t.putInt('x', altar.x); t.putInt('y', altar.y); t.putInt('z', altar.z)
      shrineStore(server).put(isl.cx + ',' + isl.cz, t)
    } catch (e) { }
    console.info('[STODD] Ryomen-Gyo: Drowned Shrine built on the sunken island at ' + isl.cx + ', ' + isl.cz + ' (altar ' + altar.x + ' ' + altar.y + ' ' + altar.z + ')')
    return 'built'
  }
  let tried = new KeyMap()     // island key -> game time of the last try that found no spot
  function buildNear(level, p) {
    let q = P(p)
    let list = shrinesNear(level, q.x, q.z, BUILD_RANGE + 200, 2)
    if (list == null) return
    let now = Number(level.getGameTime())
    list.forEach(isl => {
      let k = isl.cx + ',' + isl.cz
      if (shrineBuilt(level.getServer(), isl.cx, isl.cz) != null) return
      if (tried.has(k) && now - tried.get(k) < 6000) return
      let close = isl.sites.filter(s => hdist(q, s) <= BUILD_RANGE)
      if (close.length === 0) return
      let waiting = false
      for (let i = 0; i < isl.sites.length; i++) {
        let s = isl.sites[i]
        if (hdist(q, s) > BUILD_RANGE) { waiting = true; break }      // keep the order: a nearer spot later must not jump ahead
        let r = tryBuild(level, isl, s)
        if (r === 'built') return
        if (r === 'wait') { waiting = true; break }
      }
      if (!waiting) { tried.set(k, now); console.info('[STODD] Ryomen-Gyo: no spot on the sunken island at ' + k + ' fits his shrine') }
    })
  }
  let buildTurn = 0, buildTick = 0
  ServerEvents.tick(event => {
    if (!shrinesOn() || ++buildTick % 40 !== 7) return
    let server = event.server
    let level = levelOf(server, 'minecraft:overworld')
    if (level == null) return
    let ps = playersIn(level)
    if (ps.length === 0) return
    let p = ps[buildTurn++ % ps.length]
    try { buildNear(level, p) } catch (e) { console.warn('[STODD] Ryomen-Gyo shrine builder: ' + e) }
  })

  // ------------------------------------------------------------------ the Drowned Finger points the way
  let guide = new Map()    // player uuid -> { x, z, found: [x, z] | null, done }
  let ARROWS = ['\u2191', '\u2197', '\u2192', '\u2198', '\u2193', '\u2199', '\u2190', '\u2196']
  function holdsCharm(p) { return itemId(p.getMainHandItem()) === CHARM || itemId(p.getOffhandItem()) === CHARM }
  PlayerEvents.tick(event => {
    let p = event.player
    if (!PR.main || V.fingerGuide === false || (!shrinesOn() && !roadShrines()) || p.age % 20 !== 0) return
    try {
      if (!holdsCharm(p)) { guide.delete(S.uuidOf(p)); return }
      if (dimOf(p.level) !== 'minecraft:overworld') return
      let k = S.uuidOf(p), q = P(p)
      let g = guide.get(k)
      if (g == null || hdist(q, g) > 400) { g = { x: q.x, z: q.z, found: null, done: false }; guide.set(k, g) }
      let range = num(V.fingerRange, 4000)
      if (!g.done && roadShrines() && S.roadGuardianTarget) {
        g.found = S.roadGuardianTarget(q.x, q.z, ['ryomengyo', 'ryomengyo_lesser'])
        g.done = true
      }
      if (!g.done) {
        let list = shrinesNear(p.level, g.x, g.z, range, 3)
        if (list != null) {
          let best = null, bd = 1e12
          list.forEach(isl => {
            let at = shrineBuilt(p.server, isl.cx, isl.cz)
            let t = at != null ? [at.x, at.z] : (isl.sites.length ? [isl.sites[0].x, isl.sites[0].z] : [isl.cx, isl.cz])
            let d = hdist(q, { x: t[0], z: t[1] })
            if (d < bd) { bd = d; best = t }
          })
          g.found = best
          g.done = true
        }
      }
      if (g.found == null) {
        p.setStatusMessage(Text.darkAqua('Drowned Finger: ').append(Text.gray(g.done ? 'no Drowned Shrine answers within ' + range + ' blocks.' : 'it twitches, feeling for a Drowned Shrine...')))
        return
      }
      let dx = g.found[0] - q.x, dz = g.found[1] - q.z, d = Math.sqrt(dx * dx + dz * dz)
      if (d < 40) { p.setStatusMessage(Text.darkAqua('Drowned Finger: ').append(Text.red('the shrine is here. Find the altar on the dais.'))); return }
      let bearing = Math.atan2(-dx, dz) * 180 / 3.141592653589793
      let rel = ((bearing - Number(p.getYRot())) % 360 + 360 + 22.5) % 360
      let arrow = ARROWS[Math.floor(rel / 45) % 8]
      p.setStatusMessage(Text.darkAqua('Drowned Finger: ').append(Text.red(arrow + ' ' + Math.round(d) + ' blocks')).append(Text.gray((roadShrines() ? ' to a Drowned Shrine (a Road Poneglyph island)' : ' to a Drowned Shrine (a sunken island)'))))
    } catch (e) { S.log('ryomengyo finger ' + e) }
  })

  // ------------------------------------------------------------------ commands (operators)
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal(PR.cmd).requires(src => src.hasPermission(2))
      .executes(ctx => {
        let src = ctx.source
        src.sendSystemMessage(Text.darkRed('==== ' + NAME + ' ===='))
        let bt = entityTypeFor()
        src.sendSystemMessage(Text.gray('Body: ').append(Text.white(bt == null ? 'none!' : bt.id + (bt.custom ? ' (his own model)' : ' (vanilla stand-in)'))).append(Text.gray('   candidates: ' + bodyList().map(b => b.id).join(', '))))
        src.sendSystemMessage(Text.gray('Shrines: ').append(Text.white(shrinesOn() ? '1 in ' + EVERY + ' sunken islands (none on deep-village islands)' : (ShrineFinder == null ? 'Java side missing' : 'off'))))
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
          newFight(p.server, p.level, { x: x, y: y, z: z }, openGround(p.level, x, y, z), p)
          ctx.source.sendSystemMessage(Text.green('Summoning ' + NAME + ' (test fight on open ground, body: ' + (entityTypeFor() ? entityTypeFor().id : 'none') + ').'))
          return 1
        } catch (e) { ctx.source.sendSystemMessage(Text.red('Summon failed: ' + e)); return 0 }
      }))
      .then(Commands.literal('finger').executes(ctx => {
        ctx.source.getPlayerOrException().give(Item.of(CHARM))
        return 1
      }))
      .then(Commands.literal('locate').executes(ctx => {
        if (S.locateStart && S.locateTargets && S.locateTargets.shrine) return S.locateStart(ctx.source.getPlayerOrException(), 'shrine', 'find')
        ctx.source.sendSystemMessage(Text.red('Shrine search is not available (STODD Core Java side or 53_locate.js missing).'))
        return 0
      }))
      .then(Commands.literal('build').executes(ctx => {
        // build the nearest shrine now (its chunks must be loaded: stand close to it)
        let p = ctx.source.getPlayerOrException()
        if (!shrinesOn()) { ctx.source.sendSystemMessage(Text.red('Shrines are off or the Java side is missing.')); return 0 }
        let list = shrinesNear(p.level, p.getX(), p.getZ(), 600, 64)
        if (list == null) { ctx.source.sendSystemMessage(Text.yellow('Still mapping the islands round you - try again in a moment.')); return 0 }
        let best = null, bd = 1e12
        list.forEach(isl => { let d = hdist(P(p), { x: isl.cx, z: isl.cz }); if (d < bd) { bd = d; best = isl } })
        if (best == null) { ctx.source.sendSystemMessage(Text.yellow('No shrine island within 600 blocks.')); return 0 }
        let at = shrineBuilt(p.server, best.cx, best.cz)
        if (at != null) { ctx.source.sendSystemMessage(Text.green('Already built: altar at ' + at.x + ' ' + at.y + ' ' + at.z)); return 1 }
        let why = []
        for (let i = 0; i < best.sites.length; i++) {
          let r = tryBuild(p.level, best, best.sites[i])
          if (r === 'built') { let a = shrineBuilt(p.server, best.cx, best.cz); ctx.source.sendSystemMessage(Text.green('Built: altar at ' + (a ? a.x + ' ' + a.y + ' ' + a.z : '?'))); return 1 }
          why.push(best.sites[i].x + ',' + best.sites[i].z + ' ' + r)
        }
        ctx.source.sendSystemMessage(Text.yellow('No spot fits yet (' + why.slice(0, 6).join('; ') + '). "wait" spots need their chunks loaded and nobody inside.'))
        return 0
      }))))
  })

  S[PR.exp + 'Fights'] = fights
  S[PR.exp + 'Test'] = { findTemple: findTemple, chooseAbility: chooseAbility, A: A, resolveIds: resolveIds, newFight: newFight, tickFight: tickFight, tryBuild: tryBuild, buildNear: buildNear }
  }
  let PROFILES = [
    { key: 'ryomengyo', main: true, id: 'stodd:ryomengyo', bodies: ['stodd:ryomengyo', 'kubejs:ryomengyo'], tag: 'stodd_ryomengyo', cmd: 'ryomengyo',
      exp: 'ryomengyo', cfg: S0.cfg.ryomengyo || { enabled: false }, last: null, won: 'King of Drowned Curses' },
    { key: 'ryomengyo_lesser', main: false, id: 'stodd:ryomengyo_lesser', bodies: ['stodd:ryomengyo_lesser'], tag: 'stodd_ryomengyo_lesser', cmd: 'prince',
      exp: 'prince', cfg: lesserCfg(S0.cfg.ryomengyo, S0.cfg.ryomengyoLesser), last: ['Father... will not forgive this. Take the stone, air-breather. Take it and drown somewhere else.', 'Not yet a king... and now never one. The stone behind me is yours.'], won: 'The Drowned Prince falls',
      stirs: 'The Drowned Prince stirs...', unbound: 'THE DROWNED PRINCE UNBOUND',
      intro: ['A finger of my father\'s, offered to me? Then I will take the hand that held it.',
        'A hundred and fifty million on my head... the surface prices a prince cheaply. Let me raise it.',
        'Down here, nothing breathes without our leave. Kneel, or be cut.'],
      p2: ['Ha... my second eyes open too. Father would be proud.', 'The sea will make a king of me yet - and you its tribute.'] }
  ]
  PROFILES.forEach(PR => { try { boss(PR) } catch (e) { console.error('[STODD] ' + PR.id + ' failed to load: ' + e) } })
})()
