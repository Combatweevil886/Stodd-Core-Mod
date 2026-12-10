// priority: 565
// RYUJIN, SOVEREIGN OF THE LAST SEA (STODD Core 3.10) - the final boss of Laugh Tale
//   Laugh Tale's podium (the Altar of Laugh Tale at the centre of the island) wakes him when a player clicks it. Once he
//   falls, the podium becomes the Chest of the One Piece (63_laugh_tale.js) and the One Piece can be claimed.
//   He is a giant of about ten blocks with three bodies, one health pool:
//     I   THE SOVEREIGN (full health to hybridAt): cyberware and the Limitless, small and quick moves -
//         Mantis Blade sweeps, the Gorilla Slam, a Sandevistan blink behind you, a missile barrage, Blue (pulls you in)
//         and Red (throws you back). INFINITY turns aside part of every blow (Armament Haki goes straight through it).
//     II  THE HALF-WYRM (hybridAt to dragonAt): half dragon, half giant, with his DOMAIN EXPANSION - the Boundless Void -
//         open for this whole stretch and only this one: every few seconds everyone inside is overwhelmed for a moment
//         (frozen, blinded, too heavy to swing), and his Blue and Red cannot miss there. Thunder Bagua, Boro Breath, claws.
//     III THE BOUNDLESS DRAGON (dragonAt to nothing): the full Eastern dragon, in the air: fire beams, lightning storms,
//         the Tatsumaki whirlwind, dives, Blue and Red again, Infinity again, and HOLLOW PURPLE. No domain.
//   3.11 - the demon under the crown (his bodies were redrawn: ash-black skin split by fire, horns, a broken halo; the
//   half-dragon and the dragon have great demon wings):
//     HAKI, at its strongest, and no Observation at all:
//       ARMAMENT   always on: his blows reach logia users, and the heaviest of them (Ryuo) go through armour
//       CONQUEROR'S  his presence alone weighs on anyone below level 15 and makes weak creatures faint; Sovereign's Will
//                  (a burst that drops everyone round him to their knees) and Heaven Splitter (a blow coated in it: black
//                  lightning, a shockwave, the sky torn open above it)
//     DARK MAGIC and DEMONIC POWERS: Hellfire (soul-fire pillars under your feet), Abyssal Chains (rooted, then dragged to
//       him), Soul Rend (a mark that bursts for part of your life), the Legion of the Damned (phase two), and the dragon's
//       Black Sun (a falling sky of black fire)
//   3.13 - THE LIMITLESS, AS JUJUTSU CRAFT TEACHES IT, and a fight a level-20 crew cannot simply out-heal:
//     GOJO'S TECHNIQUES  with Jujutsu Craft installed his Lapse: Blue, Reversal: Red, Hollow Purple and his Domain Expansion
//       (Unlimited Void) are that mod's own, cast the way its Gojo casts them (skill 206 / 207 / 215 / 220 and its Cursed
//       Technique effect). STODD adds the Sovereign's weight to whatever they catch. A cast that brings nothing out falls
//       back to his own drawn version of the move, so nothing is lost without the mod (ryujin.jjk = false: always his own).
//     THE DOMAIN'S SURE HIT  every few seconds everyone inside is overwhelmed and loses a share of their life, unless they
//       answer as Jujutsu Craft says: Simple Domain or Falling Blossom Emotion blunt it, their own Domain Expansion holds it off
//     INFINITY  turns aside infinityWall (85%) of every blow in his first and last forms; Armament Haki or Domain
//       Amplification goes straight through it
//     THE SOVEREIGN'S WEIGHT  every blow of his also takes a share of the victim's max health that no armour, enchantment or
//       Resistance stops (the stodd:limitless damage type; trueDamage), nor the level-20 apex, a kit, Armament Haki or another
//       mod's reduction (what they turn aside comes off health anyway, never the last point), on top of its raw damage (x might)
//     THE LIMITLESS SMOTHERS HEALING  while he fights, nobody in his arena heals faster than healPerSecond of their max
//       health (regeneration, reverse cursed technique, potions, any mod's healing alike), beyond a store of healStore for one
//       big heal now and then; inside his domain the store does not refill
//     might (1.6) raises his health and every blow; his moves come faster
//   3.13.1 - CONQUEROR'S HAKI AGAINST HIS DOMAIN, the rule every domain follows (25_domain_clash.js, as Ryomen-Gyo's
//     Malevolent Shrine): Conqueror's Haki let loose near him or inside his domain judges it at domainLevel (20). A higher
//     STODD level shatters it: it closes, he staggers, and it stays shut for domainBreakTicks (30 s). The same level clashes
//     with him: the domain is suspended (no sure hit, no healing lock) while the two fight on; if he wins it opens again at
//     once, if he loses it is shattered. A lower level breaks against it.
//   His title (Sovereign Breaker) and bounty come from config/stodd/content/bosses/ryujin.json (32_bounty.js).
//   /stodd ryujin            the state of the fight
//   /stodd ryujin summon [sovereign|hybrid|dragon]   operators (3.11): a test fight where you stand, in that form; his
//                            fall marks nothing slain and opens no chest. A plain /summon stodd:ryujin (or
//                            stodd:ryujin_hybrid, stodd:ryujin_dragon) does the same where it was summoned
//   /stodd ryujin reset      operators: end a fight (he leaves) and wake the podium again
//   Laugh Tale lets nothing spawn on it (63_laugh_tale.js); his bodies and the Legion of the Damned are let through
//   (3.11: in 3.10 the rule took his body too, so the podium woke nothing)
//   4.0 - A FIGHT A CREW CAN FINISH, AND A DRAGON THAT BREATHES WHAT HE SHOUTS:
//     HEALTH  at most healthCap (10,000) whatever the crew, health and might (health 4,000 x might 1.6: 6,400 alone, 9,600
//       for two); an older world.toml's health = 50000 (3.10 to 3.14's default) is read as the new 4,000
//     THE LAST STRETCH  below dragonAt he no longer stays the dragon: he flies for flightTicks, then his wings give out - he
//       crashes down, the ground shakes, and he fights on as the Half-Wyrm for perchTicks (no domain, no Infinity: the window
//       to hit him) before he takes wing again. Below flipFastBelow of his health the swings come twice as fast
//     THE DRAGON'S BODY  his hitbox is 9 blocks wide and 6 high (5 x 4 before): blows, arrows and techniques find him
//     GOJO'S TECHNIQUES, MORE OFTEN  Blue and Red come round faster, and Hollow Purple is in every form. With Jujutsu Craft
//       they tear up the ground as that mod's own do (it breaks blocks only while the mobGriefing rule is on: with
//       techniqueGriefing he turns it on while his techniques live and back off after; Laugh Tale's podium is put back if
//       they take it)
//     HIS DRAGON MOVES ARE TRUE PRIME PIECE'S  Boro Breath, Meteor Shower, Kamaitachi, Thunder Bagua and Tatsumaki use that
//       mod's own projectiles and sounds when it has them (found by name when the game starts, see the log: tppMoves); the
//       drawn version stands in for any it lacks. Meteor Shower and Kamaitachi are new
//     HEALING  the Limitless takes back healRelief (45%) less of the healing it smothers than 3.13 did
//     He turns to whoever he fights the whole time (3.10 to 3.14 turned him only as a move began)
// Settings: ryujin in 00_config.js (and laughTale.finalBoss).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 58_ryujin.js disabled'); return }
  let R = Object.assign({
    enabled: true,
    health: 4000, healthPerExtraPlayer: 0.5, armor: 24, toughness: 14, attack: 28, speed: 0.3,
    infinity: 0.4, hybridAt: 0.5, dragonAt: 0.25, damage: 1.0,
    arenaRadius: 60, leaveAfterTicks: 2400,
    domainRadius: 34, domainEvery: 140, domainTicks: 30,
    name: 'Ryujin', titleName: 'Ryujin, Sovereign of the Last Sea',
    might: 1.6, trueDamage: 1.0, healPerSecond: 0.02, healStore: 0.25, infinityWall: 0.85, jjk: true,
    domainLevel: 20, domainBreakTicks: 600,
    healthCap: 10000, healRelief: 0.45, flightTicks: 240, perchTicks: 160, flipFastBelow: 0.12,
    techniqueGriefing: true, tppMoves: true
  }, S.cfg.ryujin || {})
  // 4.0: 3.10 to 3.14 shipped health = 50000; a world.toml that still holds that number gets the new default
  if (R.health === 50000) { R.health = 4000; console.info('[STODD] Ryujin: health = 50000 (the old default) is read as 4000 (4.0); his health is at most healthCap (' + R.healthCap + ')') }
  if (R.enabled === false) { console.info('[STODD] Ryujin is switched off (ryujin.enabled = false)'); return }
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
  let Pose = Java.loadClass('net.minecraft.world.entity.Pose')
  let MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
  let BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  let ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
  let Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
  let InteractionHand = Java.loadClass('net.minecraft.world.InteractionHand')
  let MotionPacket = null, DefaultAttributes = null
  try { MotionPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetEntityMotionPacket') } catch (e) { }
  try { DefaultAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.DefaultAttributes') } catch (e) { }
  // 3.13: the Limitless's own damage type (data/stodd/damage_type/limitless.json): no armour, enchantment or Resistance stops it
  let Registries = null, ResourceKey = null, DamageSource = null
  try {
    Registries = Java.loadClass('net.minecraft.core.registries.Registries')
    ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
    DamageSource = Java.loadClass('net.minecraft.world.damagesource.DamageSource')
  } catch (e) { }
  let MIGHT = Math.max(0.1, num(R.might, 1.6))
  let BOSS_ID = 'stodd:ryujin', TAG = 'stodd_ryujin'
  let BODIES = { 1: 'stodd:ryujin', 2: 'stodd:ryujin_hybrid', 3: 'stodd:ryujin_dragon' }
  let FALLBACK = { 1: 'minecraft:husk', 2: 'minecraft:husk', 3: 'minecraft:husk' }
  let NAMES = { 1: R.name + ', Sovereign of the Last Sea', 2: R.name + ', the Half-Wyrm', 3: R.name + ', the Boundless Dragon' }
  let BAR = 'stodd:ryujin'

  function rl(id) { return new ResourceLocation(id) }
  function P(e) { return { x: Number(e.getX()), y: Number(e.getY()), z: Number(e.getZ()) } }
  function hd(a, b) { let dx = a.x - b.x, dz = a.z - b.z; return Math.sqrt(dx * dx + dz * dz) }
  function d3(a, b) { let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) }
  function f1(v) { return Number(v).toFixed(1) }
  function run(f, cmd) { S.run(f.server, 'execute in minecraft:overworld run ' + cmd) }
  function sound(f, id, at, vol, pitch) { run(f, 'playsound ' + id + ' hostile @a ' + f1(at.x) + ' ' + f1(at.y) + ' ' + f1(at.z) + ' ' + (vol || 2) + ' ' + (pitch || 1)) }
  function part(f, id, at, dx, dy, dz, sp, n) { run(f, 'particle ' + id + ' ' + f1(at.x) + ' ' + f1(at.y) + ' ' + f1(at.z) + ' ' + dx + ' ' + dy + ' ' + dz + ' ' + sp + ' ' + n + ' force') }
  function effectOf(id) { try { let k = rl(id); return BuiltInRegistries.MOB_EFFECT.containsKey(k) ? BuiltInRegistries.MOB_EFFECT.get(k) : null } catch (e) { return null } }
  function effect(e, id, ticks, amp) {
    let eff = effectOf(id)
    if (eff == null) return
    try { e.addEffect(new MobEffectInstance(eff, ticks, amp, false, true, true)) } catch (x) { }
  }
  function push(e, vx, vy, vz) {
    try {
      try { e.setDeltaMovement(new Vec3(vx, vy, vz)) } catch (x) { e.setMotion(vx, vy, vz) }
      try { e.hurtMarked = true } catch (x) { }
      if (e.isPlayer() && MotionPacket != null) { try { e.connection.send(new MotionPacket(e)) } catch (x) { } }
    } catch (x) { }
  }
  function alive(p) { try { return p != null && p.isAlive() && !p.isSpectator() && !p.isCreative() } catch (x) { return false } }
  function faceYaw(e, yaw) {
    try { e.setYRot(yaw) } catch (x) { }
    try { e.setYHeadRot(yaw) } catch (x) { try { e.yHeadRot = yaw } catch (x2) { } }
    try { e.setYBodyRot(yaw) } catch (x) { try { e.yBodyRot = yaw } catch (x2) { } }
  }
  function face(e, to) { let b = P(e); faceYaw(e, Math.atan2(-(to.x - b.x), to.z - b.z) * 180 / 3.141592653589793) }
  // 4.0: turn towards a point at most step degrees (he swings round, he does not snap)
  function turn(e, to, step) {
    let b = P(e), want = Math.atan2(-(to.x - b.x), to.z - b.z) * 180 / 3.141592653589793, cur = want
    try { cur = Number(e.getYRot()) } catch (x) { }
    if (!isFinite(cur)) cur = want
    let d = (want - cur) % 360
    if (d > 180) d -= 360
    if (d < -180) d += 360
    faceYaw(e, Math.abs(d) <= step ? want : cur + (d > 0 ? step : -step))
  }
  function lookVec(e) { let y = Number(e.getYRot()) * 3.141592653589793 / 180; return { x: -Math.sin(y), z: Math.cos(y) } }
  function hasHaki(p) { try { let eff = effectOf('trueprimepiecetwo:busohaki'); return eff != null && p.hasEffect(eff) } catch (x) { return false } }

  // ------------------------------------------------------------------ the fight
  let fight = null     // one per world: Laugh Tale is unique
  function store(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_ryujin')) pd.put('stodd_ryujin', new (S.J.CompoundTag)())
    return pd.getCompound('stodd_ryujin')
  }
  function players(f) {
    let out = []
    try { f.level.getPlayers().forEach(p => { if (alive(p) && hd(P(p), f.c) <= R.arenaRadius && Math.abs(Number(p.getY()) - f.c.y) < 60) out.push(p) }) } catch (x) { }
    return out
  }
  function nearest(f, list, from) {
    let best = null, bd = 1e9
    list.forEach(p => { let d = d3(P(p), from); if (d < bd) { bd = d; best = p } })
    return best
  }
  function pick(list) { return list.length ? list[Math.floor(Math.random() * list.length)] : null }
  function srcOf(f) {
    try { return f.boss.damageSources().mobAttack(f.boss) } catch (e) { }
    try { return f.level.damageSources().mobAttack(f.boss) } catch (e) { }
    return null
  }
  // o.ryuo: Armament Haki at its height - the blow goes through armour (magic damage from him); every blow of his carries
  // Conqueror's Haki's black lightning. 3.13: x might, and o.pct (or a share that grows with the blow) of the victim's max
  // health as the Sovereign's weight (trueHit)
  function hit(f, p, amount, o) {
    if (p == null || f.boss == null) return
    let src = null
    if (o && o.ryuo) { try { src = f.boss.damageSources().indirectMagic(f.boss, f.boss) } catch (e) { } }
    if (src == null) src = srcOf(f)
    let base = amount
    amount = amount * num(R.damage, 1) * MIGHT
    if (src != null) { try { p.attack(src, amount) } catch (e) { try { p.hurt(src, amount) } catch (x) { } } }
    if (o && o.ryuo) { try { let q = P(p); part(f, 'minecraft:dust 0.08 0 0 1.8', { x: q.x, y: q.y + 1, z: q.z }, 0.4, 0.8, 0.4, 0, 10); part(f, 'minecraft:electric_spark', { x: q.x, y: q.y + 1, z: q.z }, 0.3, 0.6, 0.3, 0.2, 6) } catch (e) { } }
    let pct = o && o.pct != null ? Number(o.pct) : Math.min(0.15, base * 0.003)
    if (pct > 0) trueHit(f, p, pct)
  }
  function hpOf(p) { try { return Number(p.getHealth()) } catch (e) { return null } }
  function maxOf(p) { try { return Math.max(1, Number(p.getMaxHealth())) } catch (e) { return 20 } }
  function absOf(p) { try { return Number(p.getAbsorptionAmount()) || 0 } catch (e) { return 0 } }
  function hasFx(p, id) { try { let eff = effectOf(id); return eff != null && p.hasEffect(eff) } catch (x) { return false } }
  function limitlessSrc(f) {
    if (Registries == null || ResourceKey == null || DamageSource == null || f.boss == null) return null
    try {
      if (f.ltype == null) f.ltype = f.level.registryAccess().registryOrThrow(Registries.DAMAGE_TYPE).getHolderOrThrow(ResourceKey.create(Registries.DAMAGE_TYPE, rl('stodd:limitless')))
      return new DamageSource(f.ltype, f.boss)
    } catch (e) {
      if (!f.lwarned) { f.lwarned = true; console.warn('[STODD] Ryujin: the stodd:limitless damage type is not there (' + e + '); his weight comes as magic damage') }
      return null
    }
  }
  // the Sovereign's weight: frac of the victim's max health (x trueDamage) that no armour, enchantment or Resistance stops.
  // What a mod soaks or cancels of it is taken off anyway - but never the last point of health
  function trueHit(f, p, frac) {
    if (p == null || f.boss == null || !(frac > 0) || !alive(p)) return 0
    let amount = maxOf(p) * frac * Math.max(0, num(R.trueDamage, 1))
    if (!(amount > 0)) return 0
    let before = hpOf(p), absBefore = absOf(p)
    let src = limitlessSrc(f)
    if (src == null) { try { src = f.boss.damageSources().indirectMagic(f.boss, f.boss) } catch (e) { } }
    try { if (src != null) p.hurt(src, amount) } catch (e) { }
    let after = hpOf(p)
    // whatever turned part of it aside (the level-20 apex, a kit, Armament Haki, another mod) is taken anyway: the rest
    // comes off health directly, but never below 1 (the raw blow and the next one do the killing)
    if (alive(p) && before != null && after != null) {
      let lost = (before + absBefore) - (after + absOf(p))
      if (lost < amount * 0.95) { try { p.setHealth(Math.max(1, Math.min(after, after - (amount - Math.max(0, lost))))) } catch (e) { } }
    }
    return amount
  }

  // ------------------------------------------------------------------ 3.13: Gojo's techniques, Jujutsu Craft's own
  // Cast the way that mod's Gojo casts them: its counters reset, skill = 200 + n, its Cursed Technique effect on him; its
  // effect tick then runs the technique with him as the caster. 6 Lapse: Blue, 7 Reversal: Red, 15 Hollow Purple,
  // 20 Domain Expansion: Unlimited Void.
  let JJK_TYPES = { 'jujutsucraft:blue': 'blue', 'jujutsucraft:red': 'red', 'jujutsucraft:purple': 'purple' }
  let JJK_ON = null
  function jjk() {
    if (JJK_ON != null) return JJK_ON
    JJK_ON = false
    if (R.jjk === false) return false
    try { JJK_ON = effectOf('jujutsucraft:cursed_technique') != null && BuiltInRegistries.ENTITY_TYPE.containsKey(rl('jujutsucraft:blue')) } catch (e) { JJK_ON = false }
    console.info('[STODD] Ryujin: ' + (JJK_ON ? 'casts Jujutsu Craft\'s own Blue, Red, Hollow Purple and Unlimited Void' : 'uses his own Blue, Red, Hollow Purple and Boundless Void (Jujutsu Craft not found, or ryujin.jjk = false)'))
    return JJK_ON
  }
  function casting(f) {
    let ct = effectOf('jujutsucraft:cursed_technique')
    try { return f.boss != null && ct != null && f.boss.hasEffect(ct) && Number(f.boss.getPersistentData().getDouble('skill')) !== 0 } catch (e) { return false }
  }
  function stopCast(f) {
    let ct = effectOf('jujutsucraft:cursed_technique')
    try { if (ct != null && f.boss != null) f.boss.removeEffect(ct) } catch (e) { }
    try { if (f.boss != null) f.boss.getPersistentData().putDouble('skill', 0) } catch (e) { }
    f.cast = null
  }
  function cast(f, n, target) {
    if (!jjk() || f.boss == null) return false
    let ct = effectOf('jujutsucraft:cursed_technique')
    if (ct == null) return false
    if (casting(f)) {
      if (f.cast && f.t - f.cast.t > 240) stopCast(f)      // a technique that never finished
      else return false
    }
    try {
      let pd = f.boss.getPersistentData()
      for (let i = 1; i <= 10; i++) pd.putDouble('cnt' + i, 0)
      pd.putDouble('Damage', 0)
      pd.putDouble('COOLDOWN_TICKS', 10)
      pd.putBoolean('attack', false)
      pd.putBoolean('betrayal', false)
      pd.putBoolean('PRESS_Z', false)
      pd.putDouble('skill', 200 + n)
      if (n === 20) { pd.putDouble('skill_domain', 0); pd.putBoolean('Failed', false); pd.putBoolean('Cover', false) }   // 4.0.6: a clean domain
    } catch (e) { return false }
    if (target != null) { try { f.boss.setTarget(target) } catch (e) { } }
    try { f.boss.addEffect(new MobEffectInstance(ct, 2147483647, 0, false, false)) } catch (e) { return false }
    f.cast = { n: n, t: f.t }
    return true
  }
  // what his Blue, Red and Purple catch: the Sovereign's weight on top of the mod's own damage
  let TECH = {
    blue:   { r: 4.5, every: 10, raw: 6, pct: 0.05 },      // it crushes, again and again, while you are caught in it
    red:    { r: 5.5, once: true, raw: 24, pct: 0.18 },
    purple: { r: 6.5, once: true, raw: 45, pct: 0.55 }
  }
  function ownedBy(f, e) { try { let o = String(e.getPersistentData().getString('OWNER_UUID')); return o !== '' && f.ids != null && f.ids[o] === true } catch (x) { return false } }
  function jjkTrack(f) {
    if (f.boss == null || f.t % 2 !== 0 || !jjk()) return
    let list = null
    try { list = f.level.getEntitiesWithin(f.boss.boundingBox.inflate(num(R.arenaRadius, 60) + 24)) } catch (e) { return }
    if (list == null) return
    f.techs = f.techs || {}
    f.seen = f.seen || {}
    let ps = players(f)
    list.forEach(e => {
      let kind = null
      try { kind = JJK_TYPES[String(S.typeId(e))] } catch (x) { }
      if (kind == null || !ownedBy(f, e)) return
      let id = idOf(e) || String(kind)
      let mem = f.techs[id] || (f.techs[id] = { kind: kind, hit: {} })
      mem.last = f.t
      f.seen[kind] = f.t
      let T = TECH[kind], at = P(e)
      ps.forEach(p => {
        let q = P(p), dx = q.x - at.x, dy = q.y + 1 - at.y, dz = q.z - at.z
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) > T.r * (f.phase === 3 ? 1.2 : 1)) return
        let pid = S.uuidOf(p), h = mem.hit[pid]
        if (T.once ? h != null : (h != null && f.t - h < T.every)) return
        mem.hit[pid] = f.t
        hit(f, p, T.raw * (f.phase === 3 ? 1.25 : 1), { pct: T.pct, ryuo: kind === 'purple' })
      })
    })
    Object.keys(f.techs).forEach(k => { if (f.t - f.techs[k].last > 200) delete f.techs[k] })
  }
  // a move that casts the mod's technique, or falls back to his own drawing of it when nothing comes out of the cast
  function jjkMove(f, m, n, kind, target) {
    if (!jjk() || !cast(f, n, target)) return false
    m.jjk = true
    m.t0 = f.t
    return true
  }
  function jjkWait(f, m, kind) {
    let seen = f.seen && f.seen[kind] != null && f.seen[kind] >= m.t0
    if (!seen && f.t - m.t0 >= 40) {
      // nothing came out: his own version instead, from the start
      if (!f.jjkMiss) { f.jjkMiss = true; console.warn('[STODD] Ryujin: Jujutsu Craft\'s ' + kind + ' did not appear when cast; he draws his own') }
      stopCast(f)
      m.jjk = false
      m.t = 0
      return false
    }
    return f.t - m.t0 >= 120 || (seen && !casting(f) && f.t - m.t0 >= 30)
  }

  // ------------------------------------------------------------------ 3.13: the Limitless smothers healing
  // While he fights, a fighter in his arena heals at most healPerSecond of their max health a second, beyond a store of
  // healStore of it (for one big heal now and then: a last stand, a potion). Inside his domain the store does not refill.
  // What is over is taken back - from absorption first - whatever healed it (regeneration, reverse cursed technique, mods).
  function inVoid(f, p) {
    if (!voidStands(f)) return false
    let c = f.voidAt || P(f.boss)
    return d3(P(p), c) <= num(R.domainRadius, 34)
  }
  function healClamp(f) {
    let rate = Math.max(0, num(R.healPerSecond, 0.02)), cap = Math.max(0, num(R.healStore, 0.25))
    if (rate >= 1 || f.boss == null) return
    f.heal = f.heal || {}
    players(f).forEach(p => {
      let id = S.uuidOf(p), h = hpOf(p), a = absOf(p), max = maxOf(p)
      if (h == null) return
      let s = f.heal[id]
      if (s == null || f.t - s.t > 5) { f.heal[id] = { hp: h, ab: a, store: s ? Math.min(s.store, cap * max) : cap * max, t: f.t, told: s ? s.told : -999 }; return }
      if (!inVoid(f, p)) s.store = Math.min(cap * max, s.store + rate * max / 20)
      let gain = (h - s.hp) + Math.max(0, a - s.ab)
      if (gain > 0.001) {
        let ok = Math.min(gain, s.store)
        s.store -= ok
        // 4.0: of what is over, healRelief (45%) is let through - the Limitless smothers 45% less than 3.13 to 3.14 did
        let cut = (gain - ok) * (1 - Math.max(0, Math.min(1, num(R.healRelief, 0.45))))
        if (cut > 0.001) {
          let fromAb = Math.min(cut, Math.max(0, a - s.ab))
          if (fromAb > 0) { try { p.setAbsorptionAmount(a - fromAb) } catch (e) { } cut -= fromAb }
          if (cut > 0) { try { p.setHealth(Math.max(0.5, h - cut)) } catch (e) { } }
          if (f.t - s.told > 200) { s.told = f.t; try { p.setStatusMessage(Text.aqua('The Limitless smothers your healing')) } catch (e) { } }
        }
      }
      s.hp = hpOf(p)
      s.ab = absOf(p)
      s.t = f.t
    })
  }
  function bodyType(phase) {
    let ids = [BODIES[phase], FALLBACK[phase]]
    for (let i = 0; i < ids.length; i++) {
      try {
        let k = rl(ids[i])
        if (!BuiltInRegistries.ENTITY_TYPE.containsKey(k)) continue
        let t = BuiltInRegistries.ENTITY_TYPE.get(k)
        if (DefaultAttributes != null && ids[i].indexOf('minecraft:') !== 0) {
          let ok = true
          try { ok = !!DefaultAttributes.hasSupplier(t) } catch (e) { }
          if (!ok) continue
        }
        return { id: ids[i], type: t, custom: ids[i].indexOf('minecraft:') !== 0 }
      } catch (e) { }
    }
    return null
  }
  function setBase(e, attr, v) { try { let a = e.getAttribute(attr); if (a != null) a.setBaseValue(v) } catch (x) { } }
  // 3.12: the same entity? By its UUID (KubeJS wraps the same entity anew in every event, so e === f.boss was false for
  // the boss himself and his spawn guard threw every body away two ticks after it appeared)
  function idOf(e) { try { return e == null ? null : String(e.getStringUUID()) } catch (x) { return null } }
  function same(a, b) { if (a == null || b == null) return false; if (a === b) return true; let x = idOf(a); return x != null && x === idOf(b) }
  let spawning = 0
  function makeBody(f, phase, at, health) {
    let bt = bodyType(phase)
    if (bt == null) { console.error('[STODD] Ryujin: no body for phase ' + phase); return null }
    let e = bt.type.create(f.level)
    if (e == null) return null
    let pd = e.getPersistentData()
    pd.putBoolean(TAG, true)
    pd.putString('stodd_boss_id', BOSS_ID)
    pd.putString('stodd_boss_name', R.name)
    pd.putString('stodd_bname', NAMES[phase])
    pd.putInt('stodd_blvl', 1)
    pd.putBoolean('stodd_fixedlvl', true)
    // 3.11: Laugh Tale lets nothing spawn on it (63_laugh_tale.js) but what carries stodd_allow - 3.10 forgot him, so the
    // podium woke nothing
    pd.putBoolean('stodd_allow', true)
    try { e.addTag('stodd_allow') } catch (x) { }
    try { e.moveTo(at.x, at.y, at.z, 180, 0) } catch (x) { try { e.setPos(at.x, at.y, at.z) } catch (x2) { } }
    setBase(e, Attributes.MAX_HEALTH, f.max)
    setBase(e, Attributes.ATTACK_DAMAGE, num(R.attack, 28) * (phase === 2 ? 1.25 : 1))
    setBase(e, Attributes.ARMOR, num(R.armor, 24))
    setBase(e, Attributes.ARMOR_TOUGHNESS, num(R.toughness, 14))
    setBase(e, Attributes.MOVEMENT_SPEED, num(R.speed, 0.3) * (phase === 2 ? 1.15 : 1))
    setBase(e, Attributes.KNOCKBACK_RESISTANCE, 1)
    setBase(e, Attributes.FOLLOW_RANGE, 96)
    try { setBase(e, Attributes.SPAWN_REINFORCEMENTS_CHANCE, 0) } catch (x) { }
    try { e.setHealth(Math.max(1, Math.min(f.max, health))) } catch (x) { }
    try { e.setCustomName(Text.gold(NAMES[phase]).bold()) } catch (x) { }
    try { e.setCustomNameVisible(true) } catch (x) { }
    try { e.setPersistenceRequired() } catch (x) { }
    try { e.setBaby(false) } catch (x) { }
    try { e.setCanPickUpLoot(false) } catch (x) { }
    if (phase === 3) { try { e.setNoGravity(true) } catch (x) { } }
    if (!bt.custom) S.run(f.server, 'scale set pehkui:base ' + (phase === 3 ? 5 : 4) + ' ' + S.uuidOf(e))
    let ok = null
    spawning++
    try { ok = f.level.addFreshEntity(e) } catch (x) { console.error('[STODD] Ryujin spawn: ' + x) } finally { spawning-- }
    if (ok === false || String(ok) === 'false') return null
    f.ids = f.ids || {}
    let u = idOf(e)
    if (u != null) f.ids[u] = true
    return e
  }
  function ground(level, x, z, y0) {
    try { if (S.routeBuild && S.routeBuild.surfaceY) { let y = S.routeBuild.surfaceY(level, Math.floor(x), Math.floor(z)); if (y != null) return Number(y) } } catch (e) { }
    return y0
  }

  // the boss bar (vanilla /bossbar, so it survives anything a script might trip on)
  function bar(f, cmd) { S.run(f.server, 'bossbar ' + cmd) }
  function barShow(f) {
    let fm = f.form || f.phase
    bar(f, 'add ' + BAR + ' ' + JSON.stringify({ text: NAMES[fm], color: fm === 2 ? 'dark_purple' : 'gold', bold: true }))
    bar(f, 'set ' + BAR + ' name ' + JSON.stringify({ text: NAMES[fm], color: fm === 2 ? 'dark_purple' : 'gold', bold: true }))
    bar(f, 'set ' + BAR + ' color ' + (f.phase === 1 ? 'yellow' : (f.phase === 2 ? 'purple' : 'red')))
    bar(f, 'set ' + BAR + ' style notched_10')
    bar(f, 'set ' + BAR + ' max 1000')
  }
  function barTick(f) {
    let v = 0
    try { v = Math.round(1000 * Math.max(0, Number(f.boss.getHealth())) / f.max) } catch (e) { }
    bar(f, 'set ' + BAR + ' value ' + v)
    bar(f, 'set ' + BAR + ' players @a[x=' + Math.floor(f.c.x) + ',y=' + Math.floor(f.c.y - 40) + ',z=' + Math.floor(f.c.z) + ',distance=..' + Math.round(R.arenaRadius + 30) + ']')
  }
  function barDrop(f) { bar(f, 'remove ' + BAR) }

  function say(f, text, color) {
    try { f.level.getPlayers().forEach(p => { if (hd(P(p), f.c) <= R.arenaRadius + 80) p.tell(Text.of(text).color(color || 'gold')) }) } catch (e) { }
  }
  function title(f, t, sub, color) {
    try {
      f.level.getPlayers().forEach(p => {
        if (hd(P(p), f.c) > R.arenaRadius + 80) return
        S.run(f.server, 'title ' + p.username + ' times 10 70 20')
        S.run(f.server, 'title ' + p.username + ' subtitle ' + JSON.stringify({ text: sub, color: 'gray' }))
        S.run(f.server, 'title ' + p.username + ' title ' + JSON.stringify({ text: t, color: color || 'gold', bold: true }))
      })
    } catch (e) { }
  }

  // ------------------------------------------------------------------ starting (from the podium, 63_laugh_tale.js)
  S.ryujinState = function (server) {
    if (fight != null) return 'fighting'
    return store(server).getBoolean('slain') ? 'slain' : 'asleep'
  }
  S.ryujinStart = function (player, pos) {
    if (fight != null) { player.tell(Text.gold('[Laugh Tale] ').append(Text.white(R.name + ' is already here.'))); return false }
    if (store(player.server).getBoolean('slain')) return false
    return startAt(player.server, player.level, pos, player.username, {})
  }
  // o.test (3.11, /stodd ryujin summon and a plain /summon of his body): a test fight wherever it is - his fall marks
  // nothing slain and opens no chest; o.phase 2 or 3 starts him in that form
  function startAt(server, level, pos, starter, o) {
    let n = 1
    try { level.getPlayers().forEach(p => { if (p.username !== starter && alive(p) && hd(P(p), pos) <= R.arenaRadius) n++ }) } catch (e) { }
    fight = { server: server, level: level, c: { x: pos.x + 0.5, y: pos.y, z: pos.z + 0.5 }, podium: { x: pos.x, y: pos.y, z: pos.z },
      phase: 1, t: 0, boss: null, cd: {}, move: null, max: Math.round(Math.min(Math.max(100, num(R.healthCap, 10000)), num(R.health, 4000) * MIGHT * (1 + num(R.healthPerExtraPlayer, 0.5) * (n - 1)))),
      form: 1, flyT: 0, perchT: 0,
      lonely: 0, lock: 0, starter: starter, test: !!o.test, testPhase: Math.max(1, Math.min(3, Math.round(num(o.phase, 1)))) }
    let f = fight
    title(f, R.name.toUpperCase(), f.test ? 'Sovereign of the Last Sea (a test fight)' : 'Sovereign of the Last Sea', 'gold')
    say(f, f.test ? '[Laugh Tale] The sky goes black. ' + R.name + ' rises for a test fight: his fall marks nothing slain and opens no chest.'
      : '[Laugh Tale] The podium shudders and the sky goes black. Something vast and wrong rises from the sea to guard the One Piece.', 'gold')
    sound(f, 'minecraft:entity.ender_dragon.growl', f.c, 4, 0.5)
    sound(f, 'minecraft:entity.lightning_bolt.thunder', f.c, 4, 0.7)
    S.run(server, 'weather thunder 6000')
    part(f, 'minecraft:explosion_emitter', { x: f.c.x, y: f.c.y + 4, z: f.c.z - 16 }, 2, 2, 2, 0, 6)
    console.info('[STODD] Ryujin: ' + (f.test ? 'test fight (form ' + f.testPhase + ') for ' : 'woken by ') + starter + ' at ' + Math.floor(pos.x) + ' ' + Math.floor(pos.y) + ' ' + Math.floor(pos.z) + ' (' + n + ' fighter' + (n > 1 ? 's' : '') + ', ' + f.max + ' health)')
    f.lock = 60     // the entrance: he appears after 3 s
    return true
  }
  function appear(f) {
    let at = { x: f.c.x, z: f.c.z - 16 }
    at.y = ground(f.level, at.x, at.z, f.c.y) + 0.1
    let e = makeBody(f, 1, at, f.max)
    if (e == null) { say(f, '[Laugh Tale] ' + R.name + ' could not take form (see the log).', 'red'); end(f, false); return }
    f.boss = e
    barShow(f)
    sound(f, 'minecraft:entity.wither.spawn', at, 4, 0.6)
    part(f, 'minecraft:cloud', at, 3, 4, 3, 0.05, 120)
    // a test fight in a later form: straight into it
    if (f.testPhase >= 2 && fight === f) transform(f, 2)
    if (f.testPhase >= 3 && fight === f) transform(f, 3)
  }

  // ------------------------------------------------------------------ the three bodies
  function transform(f, phase) {
    let old = f.boss, at = P(old), hp = Number(old.getHealth())
    f.phase = phase
    f.form = phase
    f.flyT = 0; f.perchT = 0; f.landing = null
    f.move = null
    f.lock = 70
    let target = phase === 2 ? f.max * num(R.hybridAt, 0.5) : f.max * num(R.dragonAt, 0.25)
    hp = Math.min(hp, target)
    try { old.getPersistentData().putBoolean('stodd_ryujin_swap', true) } catch (e) { }
    try { old.discard() } catch (e) { try { old.remove('discarded') } catch (x) { } }
    if (phase === 3) at.y += 6
    let e = makeBody(f, phase, at, Math.max(1, hp))
    if (e == null) { say(f, '[Laugh Tale] ' + R.name + ' could not take his next form (see the log).', 'red'); end(f, false); return }
    f.boss = e
    try { e.setPose(Pose.EMERGING) } catch (x) { }
    barShow(f)
    f.cast = null
    f.voidHeld = false                  // 3.13.1: a clash or a shattering belongs to the old body's domain
    f.voidBroken = 0
    if (phase === 2) {
      if (!jjk()) title(f, 'DOMAIN EXPANSION', 'Boundless Void', 'dark_purple')    // 3.13: with Jujutsu Craft, its Unlimited Void announces itself
      say(f, '[' + R.name + '] "You stand inside me now. Everything, all at once."', 'light_purple')
      sound(f, 'minecraft:block.end_portal.spawn', at, 4, 0.6)
      f.domainAt = f.t
    } else {
      title(f, 'THE BOUNDLESS DRAGON', 'Ryujin takes his true form', 'red')
      say(f, '[' + R.name + '] "Enough. See what the sea made of me."', 'red')
      sound(f, 'minecraft:entity.ender_dragon.growl', at, 5, 0.4)
    }
    part(f, 'minecraft:explosion_emitter', at, 2, 3, 2, 0, 4)
    console.info('[STODD] Ryujin: phase ' + phase + ' at ' + Math.round(hp) + '/' + f.max)
  }

  // ------------------------------------------------------------------ his moves
  // each: { phases, cd, weight, start(f, m) (false = cannot now), tick(f, m) -> true when done }
  function cone(f, range, deg, fn) {
    let b = P(f.boss), l = lookVec(f.boss)
    players(f).forEach(p => {
      let q = P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz)
      if (d > range || Math.abs(q.y - b.y) > 12) return
      let dot = d < 0.01 ? 1 : (dx * l.x + dz * l.z) / d
      if (Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / 3.141592653589793 <= deg / 2) fn(p, d)
    })
  }
  function within(f, at, r, fn) { players(f).forEach(p => { let d = d3(P(p), at); if (d <= r) fn(p, d) }) }
  function away(from, p, h, up) {
    let q = P(p), dx = q.x - from.x, dz = q.z - from.z, d = Math.sqrt(dx * dx + dz * dz) || 1
    push(p, dx / d * h, up, dz / d * h)
  }
  function pose(f, name) { try { f.boss.setPose(Pose[name]) } catch (e) { } }
  function line(f, from, to, step, fn) {
    let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
    for (let t = 0; t <= L; t += step) fn({ x: from.x + dx * t / L, y: from.y + dy * t / L, z: from.z + dz * t / L })
  }
  function headOf(f) { let b = P(f.boss), l = lookVec(f.boss); return f.form === 3 ? { x: b.x + l.x * 5.5, y: b.y + 3.5, z: b.z + l.z * 5.5 } : { x: b.x, y: b.y + 8.5, z: b.z } }

  // ------------------------------------------------------------------ 4.0: True Prime Piece's dragon (Uo Uo no Mi: Seiryu)
  // His dragon moves fire that mod's own projectiles when it is installed: Bolo Breath's fireballs (bolonormal, bolofury),
  // Tatsumaki's (tatsumakiprojectile), the dragon's wind blades (windbladedragon). They are made the way an arrow is (owner =
  // him, so its own hit and explosion work), carry stodd_allow (Laugh Tale lets them in) and only add to the fight: every
  // blow of his move is STODD's own (hit, on his timeline), so the fight is the same with or without the mod, and a missing
  // one is drawn instead. The ids were read from trueprimepiecetwo's jar; a renamed one is looked up by name (S.discover).
  let TPP_IDS = {
    bolo: ['trueprimepiecetwo:bolonormal', /^bolo_?normal$|^bolo/],
    boloBig: ['trueprimepiecetwo:bolofury', /^bolo_?fury$|^bolo_?final$/],
    tatsumaki: ['trueprimepiecetwo:tatsumakiprojectile', /tatsumaki/],
    blade: ['trueprimepiecetwo:windbladedragon', /wind_?blade|kamaitachi/]
  }
  let tppMemo = {}
  function tppType(key) {
    if (R.tppMoves === false) return null
    if (tppMemo[key] !== undefined) return tppMemo[key]
    let want = TPP_IDS[key], t = null
    try {
      let k = rl(want[0])
      if (BuiltInRegistries.ENTITY_TYPE.containsKey(k)) t = BuiltInRegistries.ENTITY_TYPE.get(k)
      else if (S.discover) {
        let ids = S.discover('entity', /^trueprimepiecetwo$/, want[1], /spawn_egg/, 'misc')
        if (ids.length) { t = BuiltInRegistries.ENTITY_TYPE.get(rl(ids[0])); console.info('[STODD] Ryujin: True Prime Piece\'s ' + key + ' is ' + ids[0]) }
      }
    } catch (e) { t = null }
    tppMemo[key] = t
    if (key === 'bolo') console.info('[STODD] Ryujin: ' + (t != null ? 'his dragon moves use True Prime Piece\'s own projectiles' : 'True Prime Piece\'s dragon projectiles not found (or ryujin.tppMoves = false): he draws his own'))
    return t
  }
  // one of them, from a point towards a point at speed blocks a tick; true when it is out
  function tppShot(f, key, from, to, speed) {
    let t = tppType(key)
    if (t == null || f.boss == null) return false
    try {
      let e = t.create(f.level)
      if (e == null) return false
      try { e.setOwner(f.boss) } catch (x) { }
      try { e.setBaseDamage(2) } catch (x) { }
      try { e.getPersistentData().putBoolean('stodd_allow', true); e.addTag('stodd_allow') } catch (x) { }
      let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
      try { e.setPos(from.x, from.y, from.z) } catch (x) { try { e.moveTo(from.x, from.y, from.z) } catch (x2) { } }
      try { e.setDeltaMovement(new Vec3(dx / d * speed, dy / d * speed, dz / d * speed)) } catch (x) { }
      try { e.setNoGravity(true) } catch (x) { }
      let ok = f.level.addFreshEntity(e)
      return !(ok === false || String(ok) === 'false')
    } catch (e) { return false }
  }
  // a sound of True Prime Piece's when it has it, else the vanilla one
  let soundMemo = {}
  function sound2(f, id, fallback, at, vol, pitch) {
    if (soundMemo[id] == null) { try { soundMemo[id] = BuiltInRegistries.SOUND_EVENT.containsKey(rl(id)) ? 1 : 0 } catch (e) { soundMemo[id] = 0 } }
    sound(f, soundMemo[id] === 1 ? id : fallback, at, vol, pitch)
  }

  // ------------------------------------------------------------------ 4.0: the ground breaks
  // With Jujutsu Craft his Blue, Red and Hollow Purple break blocks as that mod's own do - and that mod breaks blocks only
  // while the mobGriefing rule is on, as do True Prime Piece's fireball blasts. With techniqueGriefing (default) he turns
  // the rule on while such a move of his lives and puts it back as it was after (also after a restart). His own drawn
  // techniques (without Jujutsu Craft) and his meteors carve the ground themselves. Never within 5 blocks of the podium,
  // and the podium (Laugh Tale's altar) is put back if anything takes it.
  let GameRules = null
  try { GameRules = Java.loadClass('net.minecraft.world.level.GameRules') } catch (e) { }
  function griefRule(f) {
    try { return !!f.level.getGameRules().getBoolean(GameRules.RULE_MOBGRIEFING) } catch (e) { return null }
  }
  function griefFor(f, ticks) {
    if (R.techniqueGriefing === false) return
    f.griefUntil = Math.max(f.griefUntil || 0, f.t + ticks)
  }
  function griefTick(f) {
    if (R.techniqueGriefing === false) return
    let want = (f.griefUntil || 0) > f.t
    if (want && !f.griefSet) {
      if (griefRule(f) === false) {
        S.run(f.server, 'gamerule mobGriefing true')
        f.griefSet = true
        store(f.server).putBoolean('griefRestore', true)
      }
    } else if (!want && f.griefSet) griefRestore(f.server, f)
  }
  function griefRestore(server, f) {
    if (f) f.griefSet = false
    if (!store(server).getBoolean('griefRestore')) return
    S.run(server, 'gamerule mobGriefing false')
    store(server).putBoolean('griefRestore', false)
  }
  function nearPodium(f, at, r) { return f.podium != null && !f.test && d3(at, { x: f.podium.x + 0.5, y: f.podium.y, z: f.podium.z + 0.5 }) < r + 5 }
  // a rough ball of air, layer by layer (fill ... destroy: what breaks drops as the mod's blasts do)
  function carve(f, at, r) {
    if (R.techniqueGriefing === false || nearPodium(f, at, r)) return
    let cx = Math.floor(at.x), cy = Math.floor(at.y), cz = Math.floor(at.z)
    for (let dy = -Math.floor(r); dy <= Math.floor(r); dy++) {
      let rr = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)))
      if (rr < 1 || cy + dy < f.c.y - 20) continue
      run(f, 'fill ' + (cx - rr) + ' ' + (cy + dy) + ' ' + (cz - rr) + ' ' + (cx + rr) + ' ' + (cy + dy) + ' ' + (cz + rr) + ' minecraft:air destroy')
    }
  }
  let ALTAR = 'stodd:laugh_tale_altar'
  function podiumTick(f) {
    if (f.test || f.podium == null || f.t % 40 !== 13) return
    let RB = S.routeBuild
    if (RB == null || !RB.blockIdAt) return
    try {
      let id = String(RB.blockIdAt(f.level, f.podium.x, f.podium.y, f.podium.z))
      if (id === ALTAR || id === '') return
      if (RB.blockExists && !RB.blockExists(ALTAR)) return
      let below = String(RB.blockIdAt(f.level, f.podium.x, f.podium.y - 1, f.podium.z))
      if (/air$/.test(below)) run(f, 'setblock ' + f.podium.x + ' ' + (f.podium.y - 1) + ' ' + f.podium.z + ' minecraft:obsidian')
      run(f, 'setblock ' + f.podium.x + ' ' + f.podium.y + ' ' + f.podium.z + ' ' + ALTAR)
      console.info('[STODD] Ryujin: the podium was broken in the fight; put back')
    } catch (e) { }
  }

  // ------------------------------------------------------------------ 4.0: he turns to whoever he fights
  // Every tick (3.10 to 3.14 turned him only as a move began, and the dragon faced where it flew): towards where a dash is
  // going (m.to), else the move's target (m.p), else his target, else the nearest fighter. At most 30 degrees a tick between
  // moves (40 in a move): he swings round, he does not snap. A move that keeps its own heading sets m.noFace.
  function foeOf(f) {
    let m = f.move
    if (m != null && m.p != null && alive(m.p)) return m.p
    let t = null
    try { t = f.boss.getTarget() } catch (x) { }
    if (t != null) { try { if (t.isAlive() && (!t.isPlayer() || alive(t))) return t } catch (x) { } }
    return nearest(f, players(f), P(f.boss))
  }
  function faceTick(f) {
    if (f.boss == null || f.landing != null) return
    let m = f.move
    if (m != null && m.noFace) return
    let to = null, foe = null
    if (m != null && m.to != null && typeof m.to.x === 'number') to = m.to
    if (to == null) { foe = foeOf(f); if (foe != null) to = P(foe) }
    if (to == null || hd(to, P(f.boss)) < 0.5) return
    turn(f.boss, to, m != null ? 40 : 30)
    if (foe != null) { try { f.boss.getLookControl().setLookAt(foe, 30, 30) } catch (x) { } }
  }
  let MOVES = {
    mantis: { phases: [1, 2], cd: 60, weight: 4, start: (f, m) => { m.p = nearest(f, players(f), P(f.boss)); if (m.p == null || d3(P(m.p), P(f.boss)) > 9) return false; face(f.boss, P(m.p)); f.boss.swing(InteractionHand.MAIN_HAND) },
      tick: (f, m) => {
        if (m.t === 8) {
          cone(f, 8, 140, p => { hit(f, p, f.phase === 2 ? 22 : 18, { ryuo: true }); effect(p, 'minecraft:wither', 60, 0) })
          let b = P(f.boss), l = lookVec(f.boss)
          part(f, 'minecraft:sweep_attack', { x: b.x + l.x * 4, y: b.y + 3, z: b.z + l.z * 4 }, 2, 0.5, 2, 0, 8)
          part(f, 'minecraft:dust 1 0.15 0.1 2', { x: b.x + l.x * 4, y: b.y + 3, z: b.z + l.z * 4 }, 2, 0.6, 2, 0, 30)
          sound(f, 'minecraft:entity.player.attack.sweep', b, 3, 0.6)
        }
        return m.t >= 16
      } },
    slam: { phases: [1, 2], cd: 120, weight: 3, start: (f, m) => { pose(f, 'LONG_JUMPING'); sound(f, 'minecraft:entity.ravager.roar', P(f.boss), 3, 0.6) },
      tick: (f, m) => {
        if (m.t === 18) {
          let b = P(f.boss), r = f.phase === 2 ? 11 : 9
          within(f, b, r, p => { hit(f, p, f.phase === 2 ? 30 : 22, { ryuo: true }); away(b, p, 1.3, 0.9) })
          for (let a = 0; a < 360; a += 30) part(f, 'minecraft:explosion', { x: b.x + Math.cos(a * 3.141592653589793 / 180) * r * 0.6, y: b.y + 0.5, z: b.z + Math.sin(a * 3.141592653589793 / 180) * r * 0.6 }, 0.5, 0.2, 0.5, 0, 1)
          if (f.phase === 2) { part(f, 'minecraft:electric_spark', b, r / 2, 2, r / 2, 0.4, 200); sound(f, 'minecraft:entity.lightning_bolt.thunder', b, 4, 1.2) }
          sound(f, 'minecraft:entity.generic.explode', b, 4, 0.6)
        }
        return m.t >= 30
      } },
    sandevistan: { phases: [1], cd: 220, weight: 2, start: (f, m) => { if (players(f).length === 0) return false; pose(f, 'SPIN_ATTACK'); sound(f, 'minecraft:block.beacon.activate', P(f.boss), 3, 2) },
      tick: (f, m) => {
        if (m.t % 12 === 0 && m.t <= 24) {
          let p = pick(players(f))
          if (p != null) {
            let q = P(p), y = Number(p.getYRot()) * 3.141592653589793 / 180
            let to = { x: q.x + Math.sin(y) * 3, y: q.y, z: q.z - Math.cos(y) * 3 }
            line(f, P(f.boss), to, 2, a => part(f, 'minecraft:electric_spark', { x: a.x, y: a.y + 4, z: a.z }, 0.6, 2, 0.6, 0, 6))
            try { f.boss.teleportTo(to.x, to.y, to.z) } catch (e) { }
            face(f.boss, q)
            f.boss.swing(InteractionHand.MAIN_HAND)
            hit(f, p, 14)
            sound(f, 'minecraft:entity.player.attack.strong', to, 3, 1.4)
          }
        }
        return m.t >= 34
      } },
    missiles: { phases: [1], cd: 180, weight: 2, start: (f, m) => {
        let ps = players(f); if (ps.length === 0) return false
        pose(f, 'SNIFFING'); m.at = []
        for (let i = 0; i < Math.min(8, 3 + ps.length * 2); i++) { let q = P(ps[i % ps.length]); m.at.push({ x: q.x + (Math.random() - 0.5) * 6, y: q.y, z: q.z + (Math.random() - 0.5) * 6 }) }
        sound(f, 'minecraft:block.note_block.bit', P(f.boss), 3, 0.5)
      },
      tick: (f, m) => {
        if (m.t < 30 && m.t % 4 === 0) m.at.forEach(a => part(f, 'minecraft:dust 1 0 0 2.5', { x: a.x, y: a.y + 0.2, z: a.z }, 1.2, 0, 1.2, 0, 12))
        if (m.t === 30) m.at.forEach(a => {
          part(f, 'minecraft:explosion', { x: a.x, y: a.y + 1, z: a.z }, 0.6, 0.6, 0.6, 0, 2)
          sound(f, 'minecraft:entity.generic.explode', a, 2, 1.1)
          within(f, a, 3.5, p => { hit(f, p, 16); away(a, p, 0.6, 0.4) })
        })
        return m.t >= 34
      } },
    blue: { phases: [1, 2, 3], cd: 100, weight: 4, start: (f, m) => {     // 4.0: more often (cd 140, weight 3 before)
        let ps = players(f); if (ps.length === 0) return false
        m.p = pick(ps); pose(f, 'USING_TONGUE'); face(f.boss, P(m.p))
        say(f, '[' + R.name + '] "Cursed Technique Lapse: Blue."', 'aqua')
        jjkMove(f, m, 6, 'blue', m.p)           // 3.13: Jujutsu Craft's own Blue when it is there
        griefFor(f, 200)                        // 4.0: and it tears up the ground as that mod's own does
      },
      tick: (f, m) => {
        if (m.jjk) return jjkWait(f, m, 'blue')
        if (m.t === 10) { let q = P(m.p); m.at = { x: q.x, y: q.y + 1.5, z: q.z } }
        if (m.at && m.t >= 10 && m.t <= 54) {
          part(f, 'minecraft:dust 0.15 0.35 1 3', m.at, 0.8, 0.8, 0.8, 0, 20)
          part(f, 'minecraft:portal', m.at, 1.5, 1.5, 1.5, 0.6, 20)
          let r = f.phase === 2 ? 40 : 13
          within(f, m.at, r, p => {
            let q = P(p), dx = m.at.x - q.x, dy = m.at.y - q.y, dz = m.at.z - q.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
            push(p, dx / d * 0.42, dy / d * 0.3 + 0.05, dz / d * 0.42)
            if (m.t % 10 === 0 && d < 3.5) hit(f, p, f.phase === 3 ? 7.5 : 6, { pct: 0.05 })
          })
        }
        if (m.at && m.t === 54) carve(f, m.at, 3)        // 4.0: what it pulled in is crushed to nothing
        return m.t >= 56
      } },
    red: { phases: [1, 2, 3], cd: 90, weight: 4, start: (f, m) => {       // 4.0: more often (cd 120, weight 3 before)
        let ps = players(f); if (ps.length === 0) return false
        m.p = nearest(f, ps, P(f.boss)); pose(f, 'USING_TONGUE'); face(f.boss, P(m.p))
        say(f, '[' + R.name + '] "Cursed Technique Reversal: Red."', 'red')
        jjkMove(f, m, 7, 'red', m.p)
        griefFor(f, 200)
      },
      tick: (f, m) => {
        if (m.jjk) return jjkWait(f, m, 'red')
        let h = headOf(f)
        if (m.t < 16 && m.t % 2 === 0) part(f, 'minecraft:dust 1 0.1 0.1 3', h, 0.4, 0.4, 0.4, 0, 10)
        if (m.t === 16) {
          let r = f.phase === 2 ? 40 : 15
          within(f, h, r, p => { hit(f, p, f.phase === 3 ? 30 : 24, { pct: 0.18 }); away(h, p, 2.4, 0.7) })
          if (m.p != null) { let q = P(m.p); carve(f, { x: q.x, y: q.y - 0.5, z: q.z }, 2.5) }      // 4.0: the ground where it lands
          part(f, 'minecraft:explosion_emitter', h, 0, 0, 0, 0, 1)
          part(f, 'minecraft:dust 1 0.1 0.1 4', h, 4, 2, 4, 0, 120)
          sound(f, 'minecraft:entity.generic.explode', h, 4, 0.8)
        }
        return m.t >= 24
      } },
    claws: { phases: [2], cd: 70, weight: 3, start: (f, m) => { m.p = nearest(f, players(f), P(f.boss)); if (m.p == null || d3(P(m.p), P(f.boss)) > 10) return false },
      tick: (f, m) => {
        if (m.t % 7 === 0 && m.t <= 14) {
          if (m.p != null) face(f.boss, P(m.p))
          f.boss.swing(m.t % 14 === 0 ? InteractionHand.MAIN_HAND : InteractionHand.OFF_HAND)
          cone(f, 8, 160, p => hit(f, p, 14, { ryuo: true }))
          let b = P(f.boss), l = lookVec(f.boss)
          part(f, 'minecraft:sweep_attack', { x: b.x + l.x * 4, y: b.y + 3, z: b.z + l.z * 4 }, 2, 1, 2, 0, 6)
          sound(f, 'minecraft:entity.ravager.attack', b, 3, 0.8)
        }
        return m.t >= 22
      } },
    breath: { phases: [2, 3], cd: 150, weight: 3, start: (f, m) => {
        m.p = pick(players(f)); if (m.p == null) return false
        pose(f, 'DIGGING'); face(f.boss, P(m.p)); say(f, '[' + R.name + '] "Boro Breath!"', 'gold')
        sound2(f, 'trueprimepiecetwo:dragonbolocharge', 'minecraft:entity.blaze.shoot', P(f.boss), 4, 0.6)
        griefFor(f, 120)
        m.fly = false                       // he hangs in the air while he breathes
      },
      tick: (f, m) => {
        if (m.p != null && alive(m.p)) face(f.boss, P(m.p))
        let h = headOf(f), to = m.p != null ? P(m.p) : P(f.boss)
        // 4.0: True Prime Piece's Bolo Breath - its fireballs pour out along the breath, and a last great one
        if (m.t >= 4 && m.t <= 34 && m.t % 3 === 1) {
          let j = { x: to.x + (Math.random() - 0.5) * 3, y: to.y + 0.5 + Math.random(), z: to.z + (Math.random() - 0.5) * 3 }
          if (tppShot(f, 'bolo', h, j, 2.2) && m.t === 4) sound2(f, 'trueprimepiecetwo:dragonflyboom', 'minecraft:entity.blaze.shoot', h, 4, 0.8)
        }
        if (m.t === 38 && tppShot(f, 'boloBig', h, { x: to.x, y: to.y + 1, z: to.z }, 1.8)) sound2(f, 'trueprimepiecetwo:dragonboloboom', 'minecraft:entity.generic.explode', h, 4, 0.8)
        if (f.phase === 3 && m.p != null) {
          // a beam: everything along it burns. 4.0.5: True Prime Piece's own Bolo Breath beam rides on him, turned with
          // him (as on a player in his dragon form) - its flames are the beam; STODD's line only without it
          if (m.t === 2 && R.tppMoves !== false && S.bossPowers && S.bossPowers.tpp) {
            try { m.beam = S.bossPowers.tpp.ride(f.server, f.boss, 'trueprimepiecetwo:bolobreathbeam', 38) } catch (x) { m.beam = false }
          }
          if (!m.beam) line(f, h, { x: to.x, y: to.y + 1, z: to.z }, 1.5, a => { if (m.t % 2 === 0) part(f, 'minecraft:flame', a, 0.4, 0.4, 0.4, 0.02, 4) })
          if (m.t % 5 === 0) players(f).forEach(p => {
            let q = P(p), dx = to.x - h.x, dy = to.y + 1 - h.y, dz = to.z - h.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
            let t = ((q.x - h.x) * dx + (q.y + 1 - h.y) * dy + (q.z - h.z) * dz) / (L * L)
            if (t < 0 || t > 1.3) return
            let px = h.x + dx * t, py = h.y + dy * t, pz = h.z + dz * t
            if (Math.sqrt((q.x - px) * (q.x - px) + (q.y + 1 - py) * (q.y + 1 - py) + (q.z - pz) * (q.z - pz)) <= 2.2) { hit(f, p, 8); try { p.setSecondsOnFire(4) } catch (x) { } }
          })
        } else {
          let l = lookVec(f.boss)
          for (let k = 2; k <= 12; k += 2) part(f, 'minecraft:flame', { x: h.x + l.x * k, y: h.y - k * 0.5, z: h.z + l.z * k }, k * 0.15, 0.4, k * 0.15, 0.03, 8)
          if (m.t % 5 === 0) cone(f, 13, 70, p => { hit(f, p, 5); try { p.setSecondsOnFire(4) } catch (x) { } })
        }
        return m.t >= 40
      } },
    // the dragon's own
    storm: { phases: [3], cd: 160, weight: 3, start: (f, m) => {
        let ps = players(f); if (ps.length === 0) return false
        pose(f, 'EMERGING'); m.at = ps.map(p => P(p)).concat(ps.map(p => { let q = P(p); return { x: q.x + (Math.random() - 0.5) * 10, y: q.y, z: q.z + (Math.random() - 0.5) * 10 } }))
        say(f, '[' + R.name + '] "Thunder Bagua!"', 'yellow')
        sound2(f, 'trueprimepiecetwo:longlightning', 'minecraft:entity.lightning_bolt.thunder', P(f.boss), 4, 0.8)
      },
      tick: (f, m) => {
        if (m.t < 20 && m.t % 4 === 0) m.at.forEach(a => part(f, 'minecraft:electric_spark', { x: a.x, y: a.y + 6, z: a.z }, 0.3, 6, 0.3, 0, 16))
        if (m.t === 20) m.at.forEach(a => {
          part(f, 'minecraft:flash', { x: a.x, y: a.y + 1, z: a.z }, 0, 0, 0, 0, 1)
          part(f, 'minecraft:electric_spark', { x: a.x, y: a.y + 4, z: a.z }, 0.4, 5, 0.4, 0.5, 80)
          sound2(f, 'trueprimepiecetwo:lightningboom', 'minecraft:entity.lightning_bolt.thunder', a, 3, 1)
          within(f, a, 3.2, p => hit(f, p, 20))
        })
        return m.t >= 26
      } },
    tatsumaki: { phases: [3], cd: 220, weight: 2, start: (f, m) => {
        pose(f, 'SITTING'); say(f, '[' + R.name + '] "Tatsumaki!"', 'white'); sound(f, 'minecraft:item.elytra.flying', P(f.boss), 4, 0.5)
        sound2(f, 'trueprimepiecetwo:dragonwhoosh', 'minecraft:entity.ender_dragon.flap', P(f.boss), 4, 0.6)
        // 4.0: True Prime Piece's own whirlwinds, one at each fighter
        let b = P(f.boss)
        players(f).forEach(p => { let q = P(p); tppShot(f, 'tatsumaki', { x: b.x, y: b.y + 2, z: b.z }, { x: q.x, y: q.y + 1, z: q.z }, 1.2) })
      },
      tick: (f, m) => {
        let b = P(f.boss)
        if (m.t % 2 === 0) for (let k = 0; k < 3; k++) { let a = (m.t * 18 + k * 120) * 3.141592653589793 / 180, r = 4 + (m.t % 20) / 2; part(f, 'minecraft:cloud', { x: b.x + Math.cos(a) * r, y: b.y - 4 + (m.t % 20), z: b.z + Math.sin(a) * r }, 0.3, 0.3, 0.3, 0.02, 4) }
        within(f, b, 18, p => {
          let q = P(p), dx = b.x - q.x, dz = b.z - q.z, d = Math.sqrt(dx * dx + dz * dz) || 1
          push(p, dx / d * 0.25 - dz / d * 0.35, 0.18, dz / d * 0.25 + dx / d * 0.35)
          if (m.t % 10 === 0) hit(f, p, 3)
        })
        return m.t >= 60
      } },
    purple: { phases: [1, 2, 3], cd: 260, weight: 3, start: (f, m) => {   // 4.0: in every form (the dragon's only before)
        m.p = pick(players(f)); if (m.p == null) return false
        pose(f, 'ROARING'); title(f, 'HOLLOW PURPLE', 'Run.', 'dark_purple')
        sound(f, 'minecraft:block.beacon.power_select', P(f.boss), 4, 0.5)
        jjkMove(f, m, 15, 'purple', m.p)
        griefFor(f, 260)
      },
      tick: (f, m) => {
        if (m.jjk) return jjkWait(f, m, 'purple')
        let h = headOf(f), l = lookVec(f.boss)
        if (m.t < 50) {
          if (m.p != null && alive(m.p)) face(f.boss, P(m.p))
          let s = m.t / 50
          part(f, 'minecraft:dust 0.15 0.35 1 3', { x: h.x + l.z * (3 - 3 * s), y: h.y, z: h.z - l.x * (3 - 3 * s) }, 0.3, 0.3, 0.3, 0, 6)
          part(f, 'minecraft:dust 1 0.1 0.1 3', { x: h.x - l.z * (3 - 3 * s), y: h.y, z: h.z + l.x * (3 - 3 * s) }, 0.3, 0.3, 0.3, 0, 6)
          if (m.t === 30) pose(f, 'CROUCHING')
        }
        if (m.t === 50) {
          let to = m.p != null ? P(m.p) : { x: h.x + l.x * 40, y: h.y, z: h.z + l.z * 40 }
          let dx = to.x - h.x, dy = to.y + 1 - h.y, dz = to.z - h.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
          let end = { x: h.x + dx / L * 56, y: h.y + dy / L * 56, z: h.z + dz / L * 56 }
          line(f, h, end, 2, a => part(f, 'minecraft:dust 0.6 0.1 0.9 4', a, 1.2, 1.2, 1.2, 0, 14))
          line(f, h, end, 8, a => part(f, 'minecraft:explosion', a, 0.5, 0.5, 0.5, 0, 1))
          line(f, h, end, 6, a => carve(f, a, 2.5))        // 4.0: a tunnel through whatever stood in its way
          players(f).forEach(p => {
            let q = P(p), t = ((q.x - h.x) * dx + (q.y + 1 - h.y) * dy + (q.z - h.z) * dz) / (L * L)
            if (t < 0) return
            let px = h.x + dx * t, py = h.y + dy * t, pz = h.z + dz * t
            if (Math.sqrt((q.x - px) * (q.x - px) + (q.y + 1 - py) * (q.y + 1 - py) + (q.z - pz) * (q.z - pz)) <= 3.6) { hit(f, p, 45, { pct: 0.55, ryuo: true }); away(h, p, 2, 0.6) }
          })
          sound(f, 'minecraft:entity.generic.explode', h, 5, 0.5)
          sound(f, 'minecraft:entity.wither.break_block', h, 4, 0.5)
        }
        return m.t >= 60
      } },
    dive: { phases: [3], cd: 120, weight: 3, start: (f, m) => { m.p = pick(players(f)); if (m.p == null) return false; m.to = P(m.p); sound(f, 'minecraft:entity.ender_dragon.flap', P(f.boss), 4, 0.6) },
      tick: (f, m) => {
        let b = P(f.boss), to = m.to
        face(f.boss, to)
        let dx = to.x - b.x, dy = to.y + 1 - b.y, dz = to.z - b.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
        try { f.boss.setDeltaMovement(new Vec3(dx / d * 1.3, dy / d * 1.3, dz / d * 1.3)) } catch (e) { }
        within(f, b, 4.5, p => { if (!m.hitOnce) { hit(f, p, 26, { ryuo: true }); away(b, p, 1.6, 0.8); m.hitOnce = true } })
        return d < 2.5 || m.t >= 40
      } },

    // ---- 4.0: the dragon fruit's own (True Prime Piece's Uo Uo no Mi: Seiryu), as he names them
    // Meteor Shower: the sky over the island burns, then falls - fireballs on each fighter and round them. With True Prime
    // Piece they are its Bolo fireballs (blasting the ground where they land); STODD's blast lands with each all the same
    meteor: { phases: [2, 3], cd: 260, weight: 3, start: (f, m) => {
        let ps = players(f); if (ps.length === 0) return false
        pose(f, 'ROARING'); say(f, '[' + R.name + '] "Meteor Shower!"', 'gold')
        title(f, 'METEOR SHOWER', 'The sky over Laugh Tale burns', 'gold')
        sound2(f, 'trueprimepiecetwo:dragonbolocharge', 'minecraft:entity.blaze.ambient', P(f.boss), 4, 0.5)
        griefFor(f, 200)
        m.met = []
        let spots = []
        ps.forEach(p => { let q = P(p); spots.push(q); for (let i = 0; i < 2; i++) spots.push({ x: q.x + (Math.random() - 0.5) * 14, y: q.y, z: q.z + (Math.random() - 0.5) * 14 }) })
        spots = spots.slice(0, 12)
        spots.forEach((a, i) => {
          let g = { x: a.x, y: ground(f.level, a.x, a.z, a.y), z: a.z }
          let from = { x: g.x + (Math.random() - 0.5) * 16, y: g.y + 38, z: g.z + (Math.random() - 0.5) * 16 }
          let L = d3(from, g), launch = 24 + i * 3
          m.met.push({ a: g, from: from, launch: launch, hitAt: launch + Math.max(6, Math.round(L / 2.2)), tpp: false })
        })
      },
      tick: (f, m) => {
        let last = 0
        m.met.forEach(o => {
          last = Math.max(last, o.hitAt)
          if (m.t < o.launch && m.t % 4 === 0) part(f, 'minecraft:dust 1 0.35 0 2.5', { x: o.a.x, y: o.a.y + 0.2, z: o.a.z }, 1.4, 0, 1.4, 0, 10)
          if (m.t === o.launch) o.tpp = tppShot(f, m.t % 2 ? 'bolo' : 'boloBig', o.from, o.a, 2.2)
          if (m.t > o.launch && m.t < o.hitAt && !o.tpp) {
            let k = (m.t - o.launch) / (o.hitAt - o.launch)
            let at = { x: o.from.x + (o.a.x - o.from.x) * k, y: o.from.y + (o.a.y - o.from.y) * k, z: o.from.z + (o.a.z - o.from.z) * k }
            part(f, 'minecraft:flame', at, 0.6, 0.6, 0.6, 0.02, 12); part(f, 'minecraft:lava', at, 0.4, 0.4, 0.4, 0, 2)
          }
          if (m.t === o.hitAt) {
            part(f, 'minecraft:explosion', { x: o.a.x, y: o.a.y + 1, z: o.a.z }, 1, 0.5, 1, 0, 3)
            part(f, 'minecraft:flame', o.a, 1.5, 0.4, 1.5, 0.05, 30)
            sound(f, 'minecraft:entity.generic.explode', o.a, 3, 0.8)
            within(f, o.a, 3.8, p => { hit(f, p, 18, { ryuo: true }); try { p.setSecondsOnFire(4) } catch (x) { } away(o.a, p, 0.8, 0.5) })
            if (!o.tpp) carve(f, o.a, 2)
          }
        })
        return m.t >= last + 4
      } },
    // Kamaitachi: blades of wind cut from his jaws in a fan (True Prime Piece's dragon wind blades when it is there)
    kamaitachi: { phases: [2, 3], cd: 140, weight: 3, start: (f, m) => {
        m.p = nearest(f, players(f), P(f.boss)); if (m.p == null || d3(P(m.p), P(f.boss)) > 34) return false
        face(f.boss, P(m.p)); pose(f, 'CROUCHING')
        say(f, '[' + R.name + '] "Kamaitachi!"', 'white')
        sound2(f, 'trueprimepiecetwo:dragonwhoosh', 'minecraft:entity.player.attack.sweep', P(f.boss), 4, 0.6)
      },
      tick: (f, m) => {
        if (m.t === 8) {
          let h = headOf(f), q = m.p != null ? P(m.p) : P(f.boss)
          let base = Math.atan2(q.z - h.z, q.x - h.x), dist = Math.max(8, Math.min(32, hd(q, h) + 6))
          m.blades = []
          for (let i = -2; i <= 2; i++) {
            let a = base + i * 0.2
            let to = { x: h.x + Math.cos(a) * dist, y: q.y + 1, z: h.z + Math.sin(a) * dist }
            m.blades.push(to)
            tppShot(f, 'blade', h, to, 2.4)
            line(f, h, to, 1.5, c => part(f, 'minecraft:sweep_attack', c, 0.1, 0.1, 0.1, 0, 1))
          }
          let hitOnce = {}
          players(f).forEach(p => {
            let pq = P(p)
            m.blades.forEach(to => {
              let dx = to.x - h.x, dy = to.y - h.y, dz = to.z - h.z, L2 = dx * dx + dy * dy + dz * dz || 1
              let t = Math.max(0, Math.min(1, ((pq.x - h.x) * dx + (pq.y + 1 - h.y) * dy + (pq.z - h.z) * dz) / L2))
              let ex = h.x + dx * t - pq.x, ey = h.y + dy * t - pq.y - 1, ez = h.z + dz * t - pq.z
              if (Math.sqrt(ex * ex + ey * ey + ez * ez) <= 2 && !hitOnce[S.uuidOf(p)]) { hitOnce[S.uuidOf(p)] = true; hit(f, p, 16, { ryuo: true }); effect(p, 'minecraft:slowness', 30, 1) }
            })
          })
          sound(f, 'minecraft:entity.player.attack.sweep', h, 4, 0.5)
        }
        return m.t >= 16
      } },
    // ---- 3.11: Conqueror's Haki
    will: { phases: [1, 2, 3], cd: 520, weight: 2, start: (f, m) => {
        if (players(f).length === 0) return false
        pose(f, 'ROARING'); title(f, 'CONQUEROR\'S HAKI', 'Sovereign\'s Will', 'dark_red')
        sound(f, 'minecraft:entity.warden.sonic_charge', P(f.boss), 4, 0.5)
        run(f, 'photon fx photon:conqstartup entity ' + S.uuidOf(f.boss) + ' 0 4 0 0 0 0 0 false true')
      },
      tick: (f, m) => {
        let b = P(f.boss)
        if (m.t < 30 && m.t % 3 === 0) {
          part(f, 'minecraft:dust 0.1 0 0 3', { x: b.x, y: b.y + 5, z: b.z }, 4, 4, 4, 0, 30)
          let a = Math.random() * 3.141592653589793 * 2, r = 6 + Math.random() * 20
          line(f, { x: b.x, y: b.y + 8, z: b.z }, { x: b.x + Math.cos(a) * r, y: b.y, z: b.z + Math.sin(a) * r }, 1.2, q => part(f, 'minecraft:dust 0.05 0 0 1.6', q, 0.1, 0.1, 0.1, 0, 1))
        }
        if (m.t === 30) {
          within(f, b, R.arenaRadius, p => {
            hit(f, p, 14, { ryuo: true }); away(b, p, 1.1, 0.5)
            effect(p, 'minecraft:slowness', 60, 4); effect(p, 'minecraft:weakness', 80, 2); effect(p, 'minecraft:nausea', 100, 0); effect(p, 'minecraft:mining_fatigue', 80, 2)
            p.setStatusMessage(Text.darkRed('Conqueror\'s Haki: your mind goes white and your knees hit the ground'))
            run(f, 'photon fx photon:conqhakiimpactt entity ' + S.uuidOf(p) + ' 0 1 0 0 0 0 0 false true')
          })
          faint(f, b, 40)
          for (let k = 0; k < 8; k++) { let a = k * 3.141592653589793 / 4; part(f, 'minecraft:electric_spark', { x: b.x + Math.cos(a) * 10, y: b.y + 2, z: b.z + Math.sin(a) * 10 }, 1, 3, 1, 0.5, 30) }
          part(f, 'minecraft:explosion_emitter', { x: b.x, y: b.y + 3, z: b.z }, 0, 0, 0, 0, 1)
          sound(f, 'minecraft:entity.lightning_bolt.thunder', b, 5, 0.6)
          run(f, 'photon fx photon:conqred entity ' + S.uuidOf(f.boss) + ' 0 4 0 0 0 0 0 false true')
          run(f, 'playsound trueprimepiecetwo:conqburstsfx hostile @a ' + f1(b.x) + ' ' + f1(b.y) + ' ' + f1(b.z) + ' 4 0.8')
        }
        return m.t >= 40
      } },
    splitter: { phases: [1, 2], cd: 300, weight: 3, start: (f, m) => {
        m.p = nearest(f, players(f), P(f.boss)); if (m.p == null || d3(P(m.p), P(f.boss)) > 14) return false
        pose(f, 'ROARING'); face(f.boss, P(m.p))
        say(f, '[' + R.name + '] "Conqueror\'s coating... Heaven Splitter."', 'dark_red')
        sound(f, 'minecraft:block.beacon.power_select', P(f.boss), 3, 0.4)
      },
      tick: (f, m) => {
        let b = P(f.boss)
        if (m.t < 22) {
          if (alive(m.p)) face(f.boss, P(m.p))
          part(f, 'minecraft:dust 0.05 0 0 2', { x: b.x, y: b.y + 7, z: b.z }, 1.5, 3, 1.5, 0, 16)
          part(f, 'minecraft:electric_spark', { x: b.x, y: b.y + 7, z: b.z }, 1.5, 3, 1.5, 0.3, 6)
          if (m.t === 18) pose(f, 'CROUCHING')
        }
        if (m.t === 22) {
          f.boss.swing(InteractionHand.MAIN_HAND)
          let l = lookVec(f.boss), at = { x: b.x + l.x * 6, y: b.y, z: b.z + l.z * 6 }
          within(f, at, 4, p => { hit(f, p, f.phase === 2 ? 38 : 30, { ryuo: true }); away(at, p, 2.2, 1.0) })
          within(f, at, 12, p => { if (d3(P(p), at) > 4) { hit(f, p, 12, { ryuo: true }); away(at, p, 1.4, 0.6) } })
          line(f, at, { x: at.x, y: at.y + 60, z: at.z }, 1.5, q => part(f, 'minecraft:dust 0.1 0 0 3', q, 0.4, 0.4, 0.4, 0, 3))
          line(f, at, { x: at.x, y: at.y + 60, z: at.z }, 4, q => part(f, 'minecraft:electric_spark', q, 1, 1, 1, 0.5, 8))
          for (let a = 0; a < 360; a += 24) part(f, 'minecraft:explosion', { x: at.x + Math.cos(a * 3.141592653589793 / 180) * 6, y: at.y + 0.5, z: at.z + Math.sin(a * 3.141592653589793 / 180) * 6 }, 0.4, 0.2, 0.4, 0, 1)
          sound(f, 'minecraft:entity.lightning_bolt.thunder', at, 5, 0.5)
          sound(f, 'minecraft:entity.generic.explode', at, 4, 0.5)
        }
        return m.t >= 32
      } },
    // ---- 3.11: dark magic and demonic powers
    hellfire: { phases: [1, 2, 3], cd: 180, weight: 3, start: (f, m) => {
        let ps = players(f); if (ps.length === 0) return false
        pose(f, 'USING_TONGUE'); m.at = ps.map(p => P(p))
        if (f.phase > 1) ps.forEach(p => { let q = P(p); m.at.push({ x: q.x + (Math.random() - 0.5) * 8, y: q.y, z: q.z + (Math.random() - 0.5) * 8 }) })
        say(f, '[' + R.name + '] "Burn in the fire under the sea."', 'dark_red')
      },
      tick: (f, m) => {
        if (m.t < 24 && m.t % 3 === 0) m.at.forEach(a => { for (let k = 0; k < 12; k++) { let t = k * 3.141592653589793 / 6; part(f, 'minecraft:soul_fire_flame', { x: a.x + Math.cos(t) * 2.2, y: a.y + 0.1, z: a.z + Math.sin(t) * 2.2 }, 0, 0, 0, 0, 1) } })
        if (m.t === 24) m.at.forEach(a => {
          for (let y = 0; y < 8; y++) part(f, 'minecraft:soul_fire_flame', { x: a.x, y: a.y + y, z: a.z }, 0.8, 0.4, 0.8, 0.05, 14)
          part(f, 'minecraft:lava', a, 1, 0.2, 1, 0, 6)
          sound(f, 'minecraft:entity.blaze.shoot', a, 2, 0.5)
          within(f, a, 2.6, p => { hit(f, p, 16, { ryuo: true }); try { p.setSecondsOnFire(5) } catch (x) { } effect(p, 'minecraft:wither', 60, 1) })
        })
        return m.t >= 30
      } },
    chains: { phases: [1, 2, 3], cd: 240, weight: 2, start: (f, m) => {
        let ps = players(f); if (ps.length === 0) return false
        m.ps = ps.slice(0, 3); pose(f, 'USING_TONGUE')
        say(f, '[' + R.name + '] "Abyssal Chains."', 'dark_gray')
        sound(f, 'minecraft:block.chain.place', P(f.boss), 3, 0.4)
      },
      tick: (f, m) => {
        m.ps.forEach(p => {
          if (!alive(p)) return
          let q = P(p)
          if (m.t <= 40) {
            if (m.t % 4 === 0) for (let k = 0; k < 4; k++) { let a = k * 3.141592653589793 / 2 + m.t * 0.1; line(f, { x: q.x + Math.cos(a) * 3, y: q.y, z: q.z + Math.sin(a) * 3 }, { x: q.x, y: q.y + 1.2, z: q.z }, 0.5, c => part(f, 'minecraft:dust 0.35 0.35 0.4 1', c, 0, 0, 0, 0, 1)) }
            if (m.t % 10 === 0) { effect(p, 'minecraft:slowness', 14, 10); effect(p, 'minecraft:jump_boost', 14, 250) }
            if (m.t === 2) p.setStatusMessage(Text.darkGray('Chains of the abyss hold you fast'))
          }
          if (m.t === 40) {
            let b = P(f.boss), dx = b.x - q.x, dz = b.z - q.z, d = Math.sqrt(dx * dx + dz * dz) || 1
            push(p, dx / d * Math.min(3, d * 0.2), 0.6, dz / d * Math.min(3, d * 0.2))
            hit(f, p, 12, { ryuo: true })
            sound(f, 'minecraft:block.chain.break', q, 2, 0.5)
          }
        })
        return m.t >= 46
      } },
    rend: { phases: [2, 3], cd: 260, weight: 2, start: (f, m) => {
        m.p = pick(players(f)); if (m.p == null) return false
        pose(f, 'USING_TONGUE')
        say(f, '[' + R.name + '] "I mark your soul, ' + m.p.username + '."', 'dark_purple')
        m.p.setStatusMessage(Text.darkPurple('A demon\'s sigil burns on your chest - get away from it, or endure it'))
      },
      tick: (f, m) => {
        if (!alive(m.p)) return true
        let q = P(m.p)
        if (m.t < 40 && m.t % 2 === 0) { let a = m.t * 0.6; part(f, 'minecraft:soul', { x: q.x + Math.cos(a) * 1.2, y: q.y + 1 + (m.t % 10) / 10, z: q.z + Math.sin(a) * 1.2 }, 0, 0, 0, 0, 1) }
        if (m.t === 40) {
          let mx = 20
          try { mx = Number(m.p.getMaxHealth()) } catch (e) { }
          hit(f, m.p, Math.max(10, mx * 0.12) / num(R.damage, 1), { ryuo: true })
          effect(m.p, 'minecraft:darkness', 80, 0)
          part(f, 'minecraft:sculk_soul', { x: q.x, y: q.y + 1, z: q.z }, 0.5, 0.8, 0.5, 0.05, 30)
          sound(f, 'minecraft:entity.warden.sonic_boom', q, 2, 1.2)
        }
        return m.t >= 44
      } },
    legion: { phases: [2], cd: 700, weight: 2, start: (f, m) => {
        if (damnedNear(f) >= 8 || players(f).length === 0) return false
        pose(f, 'ROARING'); say(f, '[' + R.name + '] "Rise, legion. Your master is hungry."', 'dark_red')
        sound(f, 'minecraft:entity.wither.ambient', P(f.boss), 3, 0.5)
      },
      tick: (f, m) => {
        if (m.t === 20) {
          let b = P(f.boss), n = Math.min(8 - damnedNear(f), 3 + players(f).length)
          for (let i = 0; i < n; i++) {
            let a = i * 2 * 3.141592653589793 / n, at = { x: b.x + Math.cos(a) * 7, y: b.y + 0.5, z: b.z + Math.sin(a) * 7 }
            let id = i % 2 ? 'minecraft:vex' : 'minecraft:wither_skeleton'
            run(f, 'summon ' + id + ' ' + f1(at.x) + ' ' + f1(at.y) + ' ' + f1(at.z) + ' {Tags:["stodd_ryujin_damned","stodd_allow"],ForgeData:{stodd_allow:1b},PersistenceRequired:1b,CustomName:\'{"text":"Damned Soul","color":"dark_red"}\'' + (id === 'minecraft:wither_skeleton' ? ',HandItems:[{id:"minecraft:netherite_sword",Count:1b},{}]' : '') + '}')
            part(f, 'minecraft:soul_fire_flame', at, 0.4, 1, 0.4, 0.05, 20)
          }
        }
        return m.t >= 30
      } },
    eclipse: { phases: [3], cd: 480, weight: 2, start: (f, m) => {
        if (players(f).length === 0) return false
        pose(f, 'ROARING'); title(f, 'BLACK SUN', 'The sky falls.', 'dark_red')
        m.sun = { x: f.c.x, y: f.c.y + 30, z: f.c.z }
        sound(f, 'minecraft:block.end_portal.spawn', m.sun, 4, 0.4)
      },
      tick: (f, m) => {
        if (m.t < 60 && m.t % 4 === 0) {
          for (let i = 0; i < 24; i++) { let u = Math.random() * 2 - 1, th = Math.random() * 3.141592653589793 * 2, s2 = Math.sqrt(1 - u * u), r = 2 + m.t / 15
            part(f, i % 3 ? 'minecraft:dust 0.05 0 0 3' : 'minecraft:flame', { x: m.sun.x + r * s2 * Math.cos(th), y: m.sun.y + r * u, z: m.sun.z + r * s2 * Math.sin(th) }, 0, 0, 0, 0, 1) }
        }
        if (m.t === 60) { m.at = []; players(f).forEach(p => { let q = P(p); m.at.push(q); for (let i = 0; i < 2; i++) m.at.push({ x: q.x + (Math.random() - 0.5) * 12, y: q.y, z: q.z + (Math.random() - 0.5) * 12 }) }) }
        if (m.at && m.t > 60 && m.t < 90 && m.t % 3 === 0) m.at.forEach(a => line(f, m.sun, { x: a.x, y: a.y + 1, z: a.z }, 6, q => part(f, 'minecraft:flame', q, 0.3, 0.3, 0.3, 0.02, 2)))
        if (m.t === 90) m.at.forEach(a => {
          part(f, 'minecraft:explosion', a, 1, 0.3, 1, 0, 3); part(f, 'minecraft:soul_fire_flame', a, 1.5, 0.5, 1.5, 0.05, 20)
          sound(f, 'minecraft:entity.generic.explode', a, 3, 0.7)
          within(f, a, 4, p => { hit(f, p, 18, { ryuo: true }); try { p.setSecondsOnFire(6) } catch (x) { } })
        })
        return m.t >= 96
      } }
  }
  // Conqueror's Haki: creatures too weak to stand his will faint (not bosses)
  function faint(f, at, r) {
    try {
      f.level.getEntities().forEach(e => {
        try {
          if (e.isPlayer() || same(e, f.boss) || !e.isLiving() || e.getPersistentData().contains('stodd_boss_id')) return
          if (d3(P(e), at) > r || Number(e.getMaxHealth()) > 60) return
          effect(e, 'minecraft:slowness', 300, 6); effect(e, 'minecraft:weakness', 300, 4); effect(e, 'trueprimepiecetwo:sleepeffect', 300, 0)
        } catch (x) { }
      })
    } catch (e) { }
  }
  function damnedNear(f) {
    let n = 0
    try { f.level.getEntities().forEach(e => { try { if (!e.isPlayer() && e.isAlive() && e.getTags().contains('stodd_ryujin_damned')) n++ } catch (x) { } }) } catch (e) { }
    return n
  }
  // his presence: Armament Haki never leaves him; anyone below level 15 near him feels the weight of his Conqueror's Haki
  function presence(f) {
    if (f.t % 100 === 3) effect(f.boss, 'trueprimepiecetwo:busohaki', 140, 0)
    if (f.t % 120 === 7) {
      players(f).forEach(p => {
        let lv = 99
        try { lv = S.getLevel ? Number(S.getLevel(p)) : 99 } catch (e) { }
        if (lv >= num(R.presenceLevel, 15)) return
        effect(p, 'minecraft:slowness', 130, 0); effect(p, 'minecraft:mining_fatigue', 130, 0)
        p.setStatusMessage(Text.darkRed('The weight of his will presses you down (below level ' + num(R.presenceLevel, 15) + ')'))
      })
      faint(f, P(f.boss), 30)
    }
  }
  function chooseMove(f) {
    let list = []
    Object.keys(MOVES).forEach(k => {
      let mv = MOVES[k]
      if (mv.phases.indexOf(f.form || f.phase) < 0) return
      if ((f.cd[k] || 0) > f.t) return
      list.push(k)
    })
    if (list.length === 0) return null
    let total = 0
    list.forEach(k => total += MOVES[k].weight)
    let r = Math.random() * total
    for (let i = 0; i < list.length; i++) { r -= MOVES[list[i]].weight; if (r <= 0) return list[i] }
    return list[list.length - 1]
  }
  function moveTick(f) {
    if (f.move != null) {
      let m = f.move, mv = MOVES[m.k]
      m.t++
      let done = true
      try { done = mv.tick(f, m) } catch (e) { console.error('[STODD] Ryujin ' + m.k + ': ' + e) }
      if (done) { f.move = null; f.gap = f.t + (f.phase === 1 ? 20 : 14); try { f.boss.setPose(Pose.STANDING) } catch (e) { } }
      return
    }
    if ((f.gap || 0) > f.t) return
    let k = chooseMove(f)
    if (k == null) return
    let m = { k: k, t: 0 }
    let ok = true
    try { ok = MOVES[k].start(f, m) !== false } catch (e) { ok = false; console.error('[STODD] Ryujin ' + k + ': ' + e) }
    f.cd[k] = f.t + MOVES[k].cd * (f.phase === 3 ? 0.8 : 1)
    if (ok) f.move = m
  }

  // the dragon flies: round the island's centre high up, closing on the players between his moves
  function fly(f) {
    if (f.form !== 3 || f.boss == null || f.landing != null) return
    if (f.move != null && (f.move.k === 'dive' || f.move.fly === false)) return
    let b = P(f.boss), ps = players(f)
    let a = f.t * 0.02
    let target = { x: f.c.x + Math.cos(a) * 20, y: f.c.y + 14 + Math.sin(f.t * 0.05) * 3, z: f.c.z + Math.sin(a) * 20 }
    if (f.move != null && ps.length) { let q = P(nearest(f, ps, b)); target = { x: (q.x + b.x) / 2, y: q.y + 10, z: (q.z + b.z) / 2 } }
    let dx = target.x - b.x, dy = target.y - b.y, dz = target.z - b.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
    let sp = Math.min(0.7, d * 0.08)
    try { f.boss.setDeltaMovement(new Vec3(dx / d * sp, dy / d * sp, dz / d * sp)) } catch (e) { }
    try { f.boss.setNoGravity(true) } catch (e) { }
    try { f.boss.getNavigation().stop() } catch (e) { }
  }


  // ------------------------------------------------------------------ 4.0: the last stretch - wings that give out
  // Below dragonAt he is the dragon, but not for good: after flightTicks in the air his wings give out - he pitches down,
  // crashes (a blast where he lands) and fights on as the Half-Wyrm for perchTicks (no domain, no Infinity: the window to
  // hit him), then takes wing again. Below flipFastBelow of his health both come twice as fast. The same health throughout.
  function swapBody(f, form, at) {
    let old = f.boss, hp = 1
    try { hp = Number(old.getHealth()) } catch (e) { }
    try { old.getPersistentData().putBoolean('stodd_ryujin_swap', true) } catch (e) { }
    try { old.discard() } catch (e) { try { old.remove('discarded') } catch (x) { } }
    stopCast(f)
    let e = makeBody(f, form, at, Math.max(1, hp))
    if (e == null) { say(f, '[Laugh Tale] ' + R.name + ' could not change his body (see the log).', 'red'); end(f, false); return false }
    f.boss = e
    f.form = form
    f.move = null
    f.gap = f.t + 10
    barShow(f)
    return true
  }
  function wings(f) {
    if (f.phase !== 3 || f.boss == null) return
    let low = false
    try { low = Number(f.boss.getHealth()) <= f.max * num(R.flipFastBelow, 0.12) } catch (e) { }
    let k = low ? 0.5 : 1
    if (f.form === 3) {
      if (f.landing != null) { landingTick(f); return }
      f.flyT = (f.flyT || 0) + 1
      if (f.flyT >= Math.max(40, num(R.flightTicks, 240) * k) && f.move == null) {
        let q = nearest(f, players(f), P(f.boss)), b = P(f.boss)
        let to = q != null ? P(q) : { x: f.c.x, y: f.c.y, z: f.c.z }
        // a few blocks short of whoever he crashes at, never onto the podium
        let dx = b.x - to.x, dz = b.z - to.z, d = Math.sqrt(dx * dx + dz * dz) || 1
        to = { x: to.x + dx / d * 4, z: to.z + dz / d * 4 }
        to.y = ground(f.level, to.x, to.z, f.c.y)
        if (nearPodium(f, to, 3)) { to.x += 8; to.z += 8 }
        f.landing = { t: 0, to: to }
        say(f, '[' + R.name + '] His wings seize - the dragon pitches down out of the sky!', 'gold')
        sound2(f, 'trueprimepiecetwo:dragonflydown', 'minecraft:entity.ender_dragon.flap', b, 4, 0.5)
        pose(f, 'EMERGING')
      }
    } else if (f.form === 2) {
      f.perchT = (f.perchT || 0) + 1
      if (f.perchT >= Math.max(30, num(R.perchTicks, 160) * k) && f.move == null) {
        let b = P(f.boss)
        if (!swapBody(f, 3, { x: b.x, y: b.y + 6, z: b.z })) return
        f.flyT = 0
        f.lock = Math.max(f.lock, 20)
        say(f, '[' + R.name + '] "Did you think I would stay down?" He takes wing again.', 'red')
        sound2(f, 'trueprimepiecetwo:seabeastroar', 'minecraft:entity.ender_dragon.growl', b, 5, 0.5)
        part(f, 'minecraft:cloud', b, 4, 2, 4, 0.2, 80)
      }
    }
  }
  function landingTick(f) {
    let L = f.landing, b = P(f.boss), to = L.to
    L.t++
    let dx = to.x - b.x, dy = to.y + 0.5 - b.y, dz = to.z - b.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
    let sp = Math.min(1.6, 0.5 + L.t * 0.06)
    try { f.boss.setDeltaMovement(new Vec3(dx / d * sp, dy / d * sp, dz / d * sp)) } catch (e) { }
    faceYaw(f.boss, Math.atan2(-dx, dz) * 180 / 3.141592653589793)
    if (L.t % 2 === 0) part(f, 'minecraft:flame', { x: b.x, y: b.y + 2, z: b.z }, 2, 1, 2, 0.05, 20)
    if (d > 3 && L.t < 60) return
    // the crash
    let at = { x: to.x, y: to.y, z: to.z }
    f.landing = null
    part(f, 'minecraft:explosion_emitter', at, 2, 1, 2, 0, 3)
    part(f, 'minecraft:campfire_cosy_smoke', at, 5, 1, 5, 0.05, 60)
    sound(f, 'minecraft:entity.generic.explode', at, 5, 0.5)
    sound2(f, 'trueprimepiecetwo:dragonnuke', 'minecraft:entity.wither.break_block', at, 4, 0.7)
    within(f, at, 9, p => { hit(f, p, 24, { ryuo: true }); away(at, p, 1.6, 0.9); effect(p, 'minecraft:slowness', 40, 2) })
    carve(f, { x: at.x, y: at.y - 1, z: at.z }, 3)
    if (!swapBody(f, 2, { x: at.x, y: at.y + 0.1, z: at.z })) return
    f.perchT = 0
    f.lock = Math.max(f.lock, 20)
    title(f, 'HE IS DOWN', 'His wings are spent - strike now!', 'gold')
  }

  // the Boundless Void: open for the whole of phase two and only then. 3.13: with Jujutsu Craft it is that mod's own
  // Domain Expansion: Unlimited Void (cast again whenever it closes); the sure hit is STODD's, from its centre, and the
  // answers are Jujutsu Craft's - Simple Domain or Falling Blossom Emotion blunt it, a domain of your own holds it off
  function voidUp(f) {
    let de = effectOf('jujutsucraft:domain_expansion')
    try { return f.boss != null && de != null && f.boss.hasEffect(de) } catch (e) { return false }
  }
  function voidCentre(f) {
    try {
      let pd = f.boss.getPersistentData()
      let x = Number(pd.getDouble('x_pos_doma')), y = Number(pd.getDouble('y_pos_doma')), z = Number(pd.getDouble('z_pos_doma'))
      if ((x !== 0 || z !== 0) && hd({ x: x, z: z }, f.c) <= num(R.arenaRadius, 60) + 30) return { x: x, y: y, z: z }
    } catch (e) { }
    return P(f.boss)
  }
  // is his domain standing now? (not while a clash with Conqueror's Haki holds it, nor while it lies shattered)
  function voidStands(f) {
    if (f.phase !== 2 || f.boss == null || f.voidHeld === true || (f.voidBroken || 0) > f.t) return false
    if (jjk() && f.voidTry !== false) return voidUp(f)
    return true
  }
  function voidClose(f) {
    if (f.cast != null && f.cast.n === 20) stopCast(f)
    let de = effectOf('jujutsucraft:domain_expansion')
    try { if (de != null && f.boss != null && f.boss.hasEffect(de)) f.boss.removeEffect(de) } catch (e) { }   // JJK closes it its own way
    f.voidCast = null
    f.voidAt = null
  }
  // 3.13.1: Conqueror's Haki shatters it (25_domain_clash.js calls this)
  function voidShatter(f) {
    f.voidHeld = false
    if (f.phase !== 2 || f.boss == null) return
    voidClose(f)
    f.voidBroken = f.t + Math.max(100, Math.round(num(R.domainBreakTicks, 600)))
    f.voidNext = f.voidBroken
    let b = P(f.boss)
    effect(f.boss, 'minecraft:slowness', 60, 3)
    sound(f, 'minecraft:block.glass.break', b, 4, 0.5)
    part(f, 'minecraft:end_rod', { x: b.x, y: b.y + 6, z: b.z }, 6, 4, 6, 0.3, 120)
    say(f, '[' + R.name + '] "My void... broken by a mere roar of will?"', 'light_purple')
  }
  function voidHold(f, on, outcome) {
    if (on) {
      voidClose(f)
      f.voidHeld = true
      say(f, '[' + R.name + '] "You would set your will against the Limitless? Come, then."', 'light_purple')
      return
    }
    f.voidHeld = false
    if (outcome === 'won' && f.phase === 2 && f.boss != null) {
      f.voidBroken = 0
      f.voidNext = 0                     // open again at once
      f.domainAt = f.t
      if (!(jjk() && f.voidTry !== false)) title(f, 'DOMAIN EXPANSION', 'Boundless Void', 'dark_purple')
    }
  }
  if (S.registerDomain || S.domainSources) {
    let reg = S.registerDomain || (fn => S.domainSources.push(fn))
    reg(function (user, range) {
      let f = fight
      if (f == null || f.boss == null || f.phase !== 2) return []
      if (!voidStands(f) && f.voidHeld !== true) return []
      let u = P(user), c = f.voidAt || P(f.boss)
      if (d3(u, P(f.boss)) > range && d3(u, c) > num(R.domainRadius, 34) + 4) return []
      let body = f.boss
      return [{
        e: body, level: Math.round(num(R.domainLevel, 20)),
        name: jjk() && f.voidTry !== false ? 'Unlimited Void' : 'Boundless Void',
        active: () => fight === f && f.boss === body && (voidStands(f) || f.voidHeld === true),
        cancel: () => { if (fight === f) voidShatter(f) },
        hold: (on, outcome) => { if (fight === f) voidHold(f, on, outcome) }
      }]
    })
  }
  // 4.0.6: when to give up on Unlimited Void opening - JJC's barrier charges 20 ticks, then rises to max(34, radius*2+1)
  function voidJudge(f) {
    try { let J = S.bossPowers && S.bossPowers.jjk; if (J && J.domainOpenTicks) return Math.max(120, J.domainOpenTicks(f.level) + 40) } catch (e) { }
    return 120
  }
  function domain(f) {
    if (f.phase !== 2 || f.boss == null) { f.voidAt = null; return }
    if (f.voidHeld === true) { f.voidAt = null; return }            // a clash with Conqueror's Haki holds it
    if (f.voidBroken) {
      if (f.voidBroken > f.t) { f.voidAt = null; return }           // shattered: shut for a while
      f.voidBroken = 0
      f.domainAt = f.t
      if (!(jjk() && f.voidTry !== false)) title(f, 'DOMAIN EXPANSION', 'Boundless Void', 'dark_purple')
    }
    let r = num(R.domainRadius, 34), b = P(f.boss)
    let useJJK = jjk() && f.voidTry !== false
    if (useJJK) {
      let up = voidUp(f)
      if (!up && !casting(f) && (f.voidNext || 0) <= f.t) {
        let q = nearest(f, players(f), b)
        if (q != null && cast(f, 20, q)) {
          f.voidCast = f.t
          f.voidNext = f.t + 300
          title(f, 'DOMAIN EXPANSION', 'Unlimited Void', 'dark_purple')
        }
      }
      if (up) { f.voidFails = 0; f.voidCast = null }
      if (f.voidCast != null && f.t - f.voidCast >= voidJudge(f) && !voidUp(f)) {      // 4.0.6: JJC's barrier takes ~65 ticks to rise
        f.voidCast = null
        f.voidFails = (f.voidFails || 0) + 1
        if (f.voidFails >= 2) { f.voidTry = false; console.warn('[STODD] Ryujin: Jujutsu Craft\'s Unlimited Void did not open twice; his own Boundless Void stands in') }
      }
    }
    let jjkVoid = useJJK && voidUp(f)
    let c = jjkVoid ? voidCentre(f) : b
    f.voidAt = c
    if (!jjkVoid) {
      if (useJJK && f.voidTry !== false) return       // his own domain is still opening: no sure hit before it stands
      if (f.t % 10 === 0) {
        for (let i = 0; i < 40; i++) {
          let u = Math.random() * 2 - 1, th = Math.random() * 2 * 3.141592653589793, sq = Math.sqrt(1 - u * u)
          part(f, i % 3 === 0 ? 'minecraft:end_rod' : 'minecraft:squid_ink', { x: c.x + r * sq * Math.cos(th), y: c.y + Math.abs(r * u) * 0.6, z: c.z + r * sq * Math.sin(th) }, 0.2, 0.2, 0.2, 0, 1)
        }
      }
      within(f, c, r, p => { if (f.t % 40 === 0) effect(p, 'minecraft:darkness', 60, 0) })
    }
    let every = Math.max(40, Math.round(num(R.domainEvery, 140) / Math.sqrt(MIGHT))), len = Math.max(10, num(R.domainTicks, 30))
    let phase = (f.t - (f.domainAt || 0)) % every
    if (phase === every - 20) within(f, c, r, p => p.setStatusMessage(Text.lightPurple('The void stirs...')))
    if (phase === 0) {
      let n = 0
      within(f, c, r, p => {
        if (hasFx(p, 'jujutsucraft:domain_expansion')) { p.setStatusMessage(Text.gold('Your domain holds his sure hit back')); return }
        if (hasFx(p, 'jujutsucraft:simple_domain') || hasFx(p, 'jujutsucraft:falling_blossom_emotion')) {
          trueHit(f, p, 0.025)
          p.setStatusMessage(Text.aqua('Your Simple Domain blunts the sure hit'))
          return
        }
        effect(p, 'minecraft:slowness', len, 6); effect(p, 'minecraft:mining_fatigue', len, 4); effect(p, 'minecraft:weakness', len, 2)
        effect(p, 'minecraft:jump_boost', len, 250); effect(p, 'minecraft:blindness', Math.min(len, 25), 0)
        hit(f, p, 10, { pct: 0.08 })
        p.setStatusMessage(Text.darkPurple('Infinite information floods your mind'))
        n++
      })
      if (n > 0) { pose(f, 'CROAKING'); sound(f, 'minecraft:ambient.cave', c, 4, 0.5); part(f, 'minecraft:end_rod', { x: c.x, y: c.y + 8, z: c.z }, r / 3, 6, r / 3, 0.02, 200) }
    }
  }

  // ------------------------------------------------------------------ the tick
  let griefChecked = false
  ServerEvents.tick(event => {
    let f = fight
    if (f == null) {
      if (!griefChecked) { griefChecked = true; try { griefRestore(event.server, null) } catch (e) { } }    // a restart mid-fight
      return
    }
    try {
      f.t++
      if (f.boss == null) {
        if (--f.lock <= 0) appear(f)
        return
      }
      if (!f.boss.isAlive()) return     // the death handler takes it from here
      try { f.boss.clearFire() } catch (e) { }
      if (f.t % 10 === 0) barTick(f)
      let ps = players(f)
      if (ps.length === 0) {
        f.lonely += 1
        if (f.lonely >= num(R.leaveAfterTicks, 2400)) { say(f, '[Laugh Tale] ' + R.name + ' sinks back beneath the sea. The podium waits.', 'gray'); end(f, false); return }
      } else f.lonely = 0
      // never leave the island
      let b = P(f.boss)
      if (hd(b, f.c) > R.arenaRadius + 12 || b.y < f.c.y - 30) { try { f.boss.teleportTo(f.c.x, f.c.y + (f.form === 3 ? 14 : 1), f.c.z - 10) } catch (e) { } }
      if (f.lock > 0) { f.lock--; return }
      wings(f)                          // 4.0: the dragon's wings give out, and he takes wing again
      if (fight !== f || f.boss == null) return
      if (f.landing == null) { fly(f); domain(f); moveTick(f) }
      presence(f)
      faceTick(f)                       // 4.0: he turns to whoever he fights
      griefTick(f)
      podiumTick(f)
      try { jjkTrack(f) } catch (e) { console.error('[STODD] Ryujin techniques: ' + e) }
      try { healClamp(f) } catch (e) { console.error('[STODD] Ryujin healing: ' + e) }
      // the giant forms walk at the nearest fighter between moves (Zombie AI), kept honest
      if (f.form !== 3 && f.landing == null && f.move == null && ps.length && f.t % 20 === 0) {
        let q = nearest(f, ps, b)
        try { f.boss.setTarget(q) } catch (e) { }
        try { f.boss.getNavigation().moveTo(q, 1.0) } catch (e) { }
      }
    } catch (e) { console.error('[STODD] Ryujin tick: ' + e) }
  })

  // ------------------------------------------------------------------ damage: Infinity, and the thresholds between bodies
  function isRyujin(e) { try { return e != null && !e.isPlayer() && e.getPersistentData().getBoolean(TAG) } catch (x) { return false } }
  let prevHurt = S.bossHurtHook
  S.bossHurtHook = function (event) {
    if (prevHurt) { try { prevHurt(event) } catch (e) { } }
    let v = event.getEntity()
    if (!isRyujin(v) || fight == null) return
    if (fight.lock > 0) { event.setAmount(0); return }
    if (fight.phase === 2) return       // inside his own domain the Limitless is turned inward
    if (fight.form === 2) return        // 4.0: perched, his wings spent - the window to hit him
    let p = S.responsiblePlayer(event.getSource())
    if (p != null && hasHaki(p)) return  // Armament Haki touches what Infinity keeps away
    if (p != null && hasFx(p, 'jujutsucraft:domain_amplification')) return   // 3.13: so does Domain Amplification
    let inf = Math.max(0, Math.min(0.95, Math.max(num(R.infinity, 0.4), num(R.infinityWall, 0.85))))
    event.setAmount(Number(event.getAmount()) * (1 - inf))
    if (Math.random() < 0.3) { try { part(fight, 'minecraft:end_rod', P(v), 1.5, 3, 1.5, 0.01, 6) } catch (e) { } }
  }
  let prevDamage = S.bossDamageHook
  S.bossDamageHook = function (event) {
    if (prevDamage) { try { prevDamage(event) } catch (e) { } }
    let v = event.getEntity(), f = fight
    if (!isRyujin(v) || f == null || !same(v, f.boss)) return
    let left = Number(v.getHealth()) - Number(event.getAmount())
    let next = f.phase === 1 ? f.max * num(R.hybridAt, 0.5) : (f.phase === 2 ? f.max * num(R.dragonAt, 0.25) : -1)
    if (next > 0 && left <= next) {
      event.setAmount(Math.max(0, Number(v.getHealth()) - next))
      let ph = f.phase + 1
      f.server.scheduleInTicks(1, () => { try { if (fight === f && f.phase === ph - 1) transform(f, ph) } catch (e) { console.error('[STODD] Ryujin transform: ' + e) } })
    }
  }
  EntityEvents.death(event => {
    let v = event.entity, f = fight
    if (!isRyujin(v)) return
    if (f == null || !same(v, f.boss)) return
    if (f.phase < 3) {
      // a blow that got past the threshold (a /kill, another mod's damage): he changes form instead
      f.server.scheduleInTicks(1, () => { try { if (fight === f) transform(f, f.phase + 1) } catch (e) { } })
      return
    }
    f.server.scheduleInTicks(2, () => { try { victory(f) } catch (e) { console.error('[STODD] Ryujin victory: ' + e) } })
  })
  function victory(f) {
    if (fight !== f) return
    let at = P(f.boss)
    if (f.test) {
      title(f, R.name.toUpperCase() + ' HAS FALLEN', 'A test fight: nothing is marked slain', 'gold')
      part(f, 'minecraft:totem_of_undying', at, 4, 4, 4, 0.4, 300)
      sound(f, 'minecraft:ui.toast.challenge_complete', f.c, 4, 0.7)
      S.run(f.server, 'weather clear 6000')
      console.info('[STODD] Ryujin: test fight won')
      end(f, true)
      return
    }
    store(f.server).putBoolean('slain', true)
    store(f.server).putLong('slainAt', Date.now())
    title(f, R.name.toUpperCase() + ' HAS FALLEN', 'The One Piece awaits on the podium', 'gold')
    try { f.server.tell(Text.gold('[Laugh Tale] ').append(Text.yellow(R.name + ', Sovereign of the Last Sea')).append(Text.white(' has fallen. The podium opens: the One Piece is there for the taking.'))) } catch (e) { }
    part(f, 'minecraft:totem_of_undying', at, 4, 4, 4, 0.4, 300)
    sound(f, 'minecraft:ui.toast.challenge_complete', f.c, 4, 0.7)
    S.run(f.server, 'weather clear 6000')
    try { if (S.laughTaleUnlock) S.laughTaleUnlock(f.level, f.podium) } catch (e) { console.error('[STODD] Ryujin: opening the chest: ' + e) }
    console.info('[STODD] Ryujin: slain; the podium is now the chest of the One Piece')
    end(f, true)
  }
  function end(f, won) {
    barDrop(f)
    try { griefRestore(f.server, f) } catch (e) { }
    run(f, 'kill @e[tag=stodd_ryujin_damned,x=' + Math.floor(f.c.x) + ',y=' + Math.floor(f.c.y) + ',z=' + Math.floor(f.c.z) + ',distance=..' + Math.round(R.arenaRadius + 40) + ']')
    if (!won && f.boss != null) { try { f.boss.discard() } catch (e) { } }
    try { f.level.getPlayers().forEach(p => { if (hd(P(p), f.c) < R.arenaRadius + 40) { ['minecraft:darkness', 'minecraft:jump_boost'].forEach(id => { let eff = effectOf(id); if (eff != null) { try { p.removeEffect(eff) } catch (x) { } } }) } }) } catch (e) { }
    fight = null
  }
  // a Ryujin left in the world with no fight (a restart mid-fight): he goes, and the podium can wake him again
  let RAW = {}
  Object.keys(BODIES).forEach(k => { RAW[BODIES[k]] = Number(k); RAW[BODIES[k].replace('stodd:', 'kubejs:')] = Number(k) })
  EntityEvents.spawned(event => {
    let e = event.entity
    let server = event.server
    // 3.11: a plain /summon stodd:ryujin (or ryujin_hybrid, ryujin_dragon) - a body that is not one of a fight's - becomes
    // a test fight where it was summoned: the bare body has none of his fight in it
    if (!isRyujin(e)) {
      let raw = null
      try { raw = RAW[String(S.typeId(e))] } catch (x) { }
      if (raw == null) return
      let at = null
      try { at = { x: Number(e.getX()), y: Number(e.getY()), z: Number(e.getZ()) } } catch (x) { }
      server.scheduleInTicks(1, () => {
        try { e.discard() } catch (x) { }
        if (fight != null || at == null) return
        let lv = null
        try { lv = e.level } catch (x) { }
        if (lv == null) return
        // he appears 16 blocks north of the fight's centre: put the centre 16 blocks south of the summon
        startAt(server, lv, { x: Math.floor(at.x), y: Math.floor(at.y), z: Math.floor(at.z) + 16 }, '/summon', { test: true, phase: raw })
      })
      return
    }
    if (spawning > 0) return     // the body makeBody is adding right now
    if (fight != null && same(e, fight.boss)) return
    server.scheduleInTicks(2, () => { try { if (fight == null || !same(e, fight.boss)) e.discard() } catch (x) { } })
  })

  // ------------------------------------------------------------------ /stodd ryujin
  // 3.11: /stodd ryujin summon [sovereign|hybrid|dragon] - a test fight where you stand, anywhere (Laugh Tale or not,
  // slain or not); he rises 16 blocks north of you
  function summonCmd(ctx, phase) {
    let src = ctx.source, server = src.server
    if (fight != null) { src.sendSystemMessage(Text.gold('[Laugh Tale] ').append(Text.white(R.name + ' is already here: /stodd ryujin reset ends that fight.'))); return 0 }
    let p = null
    try { p = src.getPlayer() } catch (e) { }
    if (p == null) { try { p = src.player } catch (e) { } }
    let level = null, pos = null
    try { level = src.getLevel() } catch (e) { }
    try { let v = src.getPosition(); pos = { x: Math.floor(Number(v.x())), y: Math.floor(Number(v.y())), z: Math.floor(Number(v.z())) } } catch (e) { }
    if ((level == null || pos == null) && p != null) { level = p.level; pos = { x: Math.floor(Number(p.getX())), y: Math.floor(Number(p.getY())), z: Math.floor(Number(p.getZ())) } }
    if (level == null || pos == null) { src.sendSystemMessage(Text.red('[Laugh Tale] Run this where you stand in the world.')); return 0 }
    startAt(server, level, pos, p != null ? p.username : 'the console', { test: true, phase: phase })
    src.sendSystemMessage(Text.gold('[Laugh Tale] ').append(Text.white('A test fight with ' + NAMES[phase] + ': he rises 16 blocks north of you in 3 s. /stodd ryujin reset ends it.')))
    return 1
  }
  ServerEvents.commandRegistry(event => {
    let Cm = event.commands
    event.register(Cm.literal('stodd').then(Cm.literal('ryujin')
      .executes(ctx => {
        let src = ctx.source, server = src.server, f = fight
        if (f == null) src.sendSystemMessage(Text.gold('[Laugh Tale] ').append(Text.white(R.name + ' is ' + (store(server).getBoolean('slain') ? 'slain: the podium is the chest of the One Piece.' : 'asleep beneath the podium.'))))
        else src.sendSystemMessage(Text.gold('[Laugh Tale] ').append(Text.white(NAMES[f.phase] + ': ' + (f.boss ? Math.round(Number(f.boss.getHealth())) : f.max) + ' / ' + f.max + (f.move ? ' (' + f.move.k + ')' : ''))))
        return 1
      })
      .then(Cm.literal('summon').requires(s => s.hasPermission(2))
        .executes(ctx => summonCmd(ctx, 1))
        .then(Cm.literal('sovereign').executes(ctx => summonCmd(ctx, 1)))
        .then(Cm.literal('hybrid').executes(ctx => summonCmd(ctx, 2)))
        .then(Cm.literal('dragon').executes(ctx => summonCmd(ctx, 3))))
      .then(Cm.literal('reset').requires(s => s.hasPermission(2)).executes(ctx => {
        if (fight != null) end(fight, false)
        store(ctx.source.server).putBoolean('slain', false)
        try { if (S.laughTaleRelock) S.laughTaleRelock(ctx.source.server) } catch (e) { }
        ctx.source.sendSystemMessage(Text.gold('[Laugh Tale] ').append(Text.white(R.name + ' sleeps again; the podium will wake him.')))
        return 1
      }))))
  })
  S.ryujinTest = { trueHit: trueHit, healClamp: healClamp, cast: cast, jjk: jjk, get: () => fight, MOVES: MOVES, transform: transform, victory: victory, end: end, store: store, startAt: startAt, summonCmd: summonCmd }
})()
