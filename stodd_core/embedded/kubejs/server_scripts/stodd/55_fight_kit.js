// priority: 569
// THE FIGHT KIT (STODD Core 3.11) - what the scripted boss fights of 3.11 share (59_captain.js, 59_sorcerer.js):
//   positions and distances, commands, sounds and particles, effects, knockback, facing, the players in an arena, damage
//   from the boss, a body made from a registered entity (or a fallback), a /bossbar, chat and titles, moves chosen by
//   weight and cooldown, and "bolts": slow visible projectiles drawn with particles that hit whoever they reach.
//   let K = S.fightKit({ name, radius: () => 30, dmg: () => 1, bar: 'stodd:x', vRange: 24 })
//   A fight is a plain object: { server, level, c: {x,y,z} (the arena's middle), boss, t, phase, cd: {}, move, bolts: [] }
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 55_fight_kit.js disabled'); return }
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
  let ItemEntity = null, ExperienceOrb = null
  try { ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity') } catch (e) { }
  try { ExperienceOrb = Java.loadClass('net.minecraft.world.entity.ExperienceOrb') } catch (e) { }
  // 3.14.4: the boss bar as Vihitor and Ryomen-Gyo draw theirs (a ServerBossEvent: never saved in the world, so a fight
  // cut short by a restart leaves no bar behind); /bossbar commands only if these cannot be loaded
  let BossEvent = null, BarColor = null, BarOverlay = null, Component = null, AABB = null
  try {
    BossEvent = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
    BarColor = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
    BarOverlay = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay')
  } catch (e) { BossEvent = null }
  try { Component = Java.loadClass('net.minecraft.network.chat.Component$Serializer') } catch (e) { }
  try { AABB = Java.loadClass('net.minecraft.world.phys.AABB') } catch (e) { }
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  function itemExists(id) { try { return !Item.of(id).isEmpty() } catch (e) { return false } }

  // 4.0: another mod's ids found by their names when the game runs. STODD is built without some of the mods it works with
  // (True Prime Piece's jar is not at hand), so a fight that wants, say, its Boro Breath looks it up here instead of
  // naming it: S.discover(kind, ns, path, not, category) -> the matching ids, best first ([] when there are none).
  //   kind: 'entity' | 'sound' | 'effect' | 'particle'; ns / path / not: regular expressions on the two halves of the id;
  //   category (entities only): 'misc' keeps projectiles and the like, not creatures.
  // The registries are read once per question and kept; whatever is found is in the log, so a missing move says why.
  let discoverMemo = {}
  S.discover = function (kind, ns, path, not, category) {
    let key = kind + '|' + ns + '|' + path + '|' + not + '|' + (category || '')
    if (discoverMemo[key] != null) return discoverMemo[key]
    let out = []
    try {
      let reg = { entity: BuiltInRegistries.ENTITY_TYPE, sound: BuiltInRegistries.SOUND_EVENT, effect: BuiltInRegistries.MOB_EFFECT, particle: BuiltInRegistries.PARTICLE_TYPE }[kind]
      if (reg == null) return (discoverMemo[key] = out)
      let it = reg.keySet().iterator()
      while (it.hasNext()) {
        let k = it.next(), id = String(k), i = id.indexOf(':')
        let n = i < 0 ? 'minecraft' : id.substring(0, i), pth = i < 0 ? id : id.substring(i + 1)
        if (!ns.test(n) || !path.test(pth) || (not != null && not.test(pth))) continue
        if (category && kind === 'entity') {
          let cat = ''
          try { cat = String(reg.get(k).getCategory()).toLowerCase() } catch (e) { }
          if (cat !== '' && cat.indexOf(category) < 0) continue
        }
        out.push(id)
      }
    } catch (e) { console.warn('[STODD] looking up ' + kind + ' ids: ' + e) }
    // the shortest names first: "boro_breath" before "boro_breath_explosion_particle_thing"
    out.sort((a, b) => a.length - b.length || (a < b ? -1 : 1))
    return (discoverMemo[key] = out)
  }

  S.fightKit = function (opt) {
    let K = { Vec3: Vec3, Pose: Pose, Attributes: Attributes, InteractionHand: InteractionHand, num: num }
    let NAME = opt.name || 'boss'
    let rl = id => new ResourceLocation(id)
    K.P = e => ({ x: Number(e.getX()), y: Number(e.getY()), z: Number(e.getZ()) })
    // 3.12: the same entity? By its UUID. KubeJS hands a script a new wrapper for the same entity in every event, so
    // e === f.boss is false for the boss itself: 3.11's spawn guards threw every body they had just made away (the keg,
    // the coffin and Ryujin's podium woke nothing that stayed)
    K.idOf = e => { try { return e == null ? null : String(e.getStringUUID()) } catch (x) { return null } }
    K.same = (a, b) => { if (a == null || b == null) return false; if (a === b) return true; let x = K.idOf(a); return x != null && x === K.idOf(b) }
    // a body being added right now by makeBody (the spawn guards let it through without asking)
    let spawning = 0
    K.isSpawning = () => spawning > 0
    K.hd = (a, b) => { let dx = a.x - b.x, dz = a.z - b.z; return Math.sqrt(dx * dx + dz * dz) }
    K.d3 = (a, b) => { let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) }
    K.f1 = v => Number(v).toFixed(1)
    K.run = (f, cmd) => S.run(f.server, 'execute in minecraft:overworld run ' + cmd)
    K.sound = (f, id, at, vol, pitch) => K.run(f, 'playsound ' + id + ' hostile @a ' + K.f1(at.x) + ' ' + K.f1(at.y) + ' ' + K.f1(at.z) + ' ' + (vol || 2) + ' ' + (pitch || 1))
    K.part = (f, id, at, dx, dy, dz, sp, n) => K.run(f, 'particle ' + id + ' ' + K.f1(at.x) + ' ' + K.f1(at.y) + ' ' + K.f1(at.z) + ' ' + dx + ' ' + dy + ' ' + dz + ' ' + sp + ' ' + n + ' force')
    K.effectOf = id => { try { let k = rl(id); return BuiltInRegistries.MOB_EFFECT.containsKey(k) ? BuiltInRegistries.MOB_EFFECT.get(k) : null } catch (e) { return null } }
    K.effect = (e, id, ticks, amp) => {
      let eff = K.effectOf(id)
      if (eff == null || e == null) return
      try { e.addEffect(new MobEffectInstance(eff, ticks, amp, false, true, true)) } catch (x) { }
    }
    K.unEffect = (e, id) => { let eff = K.effectOf(id); if (eff != null && e != null) { try { e.removeEffect(eff) } catch (x) { } } }
    K.push = (e, vx, vy, vz) => {
      try {
        try { e.setDeltaMovement(new Vec3(vx, vy, vz)) } catch (x) { e.setMotion(vx, vy, vz) }
        try { e.hurtMarked = true } catch (x) { }
        if (e.isPlayer() && MotionPacket != null) { try { e.connection.send(new MotionPacket(e)) } catch (x) { } }
      } catch (x) { }
    }
    K.alive = p => { try { return p != null && p.isAlive() && !p.isSpectator() && !p.isCreative() } catch (x) { return false } }
    K.faceYaw = (e, yaw) => {
      let done = false
      try { e.setYRot(yaw); done = true } catch (x) { }
      if (!done) { try { e.setRotation(yaw, 0) } catch (x) { } }
      try { e.setYHeadRot(yaw) } catch (x) { try { e.yHeadRot = yaw } catch (x2) { } }
      try { e.setYBodyRot(yaw) } catch (x) { try { e.yBodyRot = yaw } catch (x2) { } }
    }
    // 3.14.4: moving something, as 56_vihitor.js does it (tested in game there). KubeJS's Rhino cannot always pick one of
    // several Minecraft methods that share a name: moveTo(x, y, z, yaw, pitch) failed in game ("Can't find method
    // Entity.m_6027_(number x5)"), and 3.11's fight kit used exactly that one to put a new body in place. So: KubeJS's own
    // methods first, then the plain Minecraft ones, checking after each that it really moved; for something already in the
    // world a /tp is the last way. Returns null when it is there, else what went wrong.
    let atPos = (e, x, y, z) => { try { let p = K.P(e); return Math.abs(p.x - x) < 0.05 && Math.abs(p.y - y) < 0.05 && Math.abs(p.z - z) < 0.05 } catch (err) { return false } }
    K.place = (e, x, y, z, yaw, inWorld) => {
      if (e == null) return 'nothing to move'
      x = Number(x); y = Number(y); z = Number(z)
      let turn = typeof yaw === 'number' && isFinite(yaw)
      let ways = []
      let player = false
      try { player = !!e.isPlayer() } catch (err) { }
      if (player) ways.push(() => e.teleportTo(x, y, z))      // a player is told where he now is
      if (turn) ways.push(() => e.setPositionAndRotation(x, y, z, yaw, 0))
      ways.push(() => e.setPosition(x, y, z))
      if (!player) ways.push(() => e.teleportTo(x, y, z))
      ways.push(() => e.moveTo(x, y, z))
      ways.push(() => e.setPos(x, y, z))
      let errs = []
      for (let i = 0; i < ways.length && !atPos(e, x, y, z); i++) { try { ways[i]() } catch (err) { errs.push(String(err).substring(0, 120)) } }
      if (!atPos(e, x, y, z) && inWorld) {
        try { S.run(e.getServer(), 'execute in minecraft:overworld run tp ' + S.uuidOf(e) + ' ' + x + ' ' + y + ' ' + z) } catch (err) { errs.push('tp: ' + err) }
      }
      if (turn) K.faceYaw(e, yaw)
      if (atPos(e, x, y, z)) return null
      return errs.length ? errs[errs.length - 1] : 'it did not move'
    }
    K.face = (e, to) => { let b = K.P(e); K.faceYaw(e, Math.atan2(-(to.x - b.x), to.z - b.z) * 180 / 3.141592653589793) }
    // 4.0: TURNING TO WHOEVER HE FIGHTS. 3.11 to 3.14.4 turned a guardian only when one of his moves began, so between
    // moves (and through most of each move) he kept looking the way he was summoned. Every fight on this kit now turns its
    // boss each tick (K.faceTick, from K.moveTick) towards the one he fights, the way Vihitor's engage() always has:
    //   during a move: where a dash is going (m.to), else the move's target (m.p), else the nearest fighter;
    //   between moves: his target (getTarget), else the nearest fighter.
    // He turns at most turnRate degrees a tick (opt.turnRate, 30 between moves, 40 in a move), so he swings round rather
    // than snapping. A move that must keep its own heading sets m.noFace; a fight can set f.noFace to stop it for a while.
    K.yawTo = (e, to) => { let b = K.P(e); return Math.atan2(-(to.x - b.x), to.z - b.z) * 180 / 3.141592653589793 }
    K.turnTo = (e, to, maxStep) => {
      let want = K.yawTo(e, to), cur = want
      try { cur = Number(e.getYRot()) } catch (x) { }
      if (!isFinite(cur)) cur = want
      let d = (want - cur) % 360
      if (d > 180) d -= 360
      if (d < -180) d += 360
      let s = num(maxStep, 360)
      let yaw = Math.abs(d) <= s ? want : cur + (d > 0 ? s : -s)
      K.faceYaw(e, yaw)
      return yaw
    }
    K.foe = f => {
      let m = f.move
      if (m != null && m.p != null) { try { if (m.p.isAlive() && (!m.p.isPlayer() || K.alive(m.p))) return m.p } catch (x) { } }
      let t = null
      try { t = f.boss.getTarget() } catch (x) { }
      if (t != null) { try { if (t.isAlive() && (!t.isPlayer() || K.alive(t))) return t } catch (x) { } }
      return K.nearest(K.players(f), K.P(f.boss))
    }
    K.faceTick = f => {
      if (f == null || f.boss == null || f.noFace) return null
      let m = f.move
      if (m != null && m.noFace) return null
      let to = null, foe = null
      if (m != null && m.to != null && typeof m.to.x === 'number' && typeof m.to.z === 'number') to = m.to
      if (to == null) { foe = K.foe(f); if (foe != null) to = K.P(foe) }
      if (to == null || K.hd(to, K.P(f.boss)) < 0.3) return null
      let yaw = K.turnTo(f.boss, to, num(opt.turnRate, m != null ? 40 : 30))
      // and his head (and so the model's) follows: the mob's own look control would pull it back to its old heading
      if (foe != null) { try { f.boss.getLookControl().setLookAt(foe, 30, 30) } catch (x) { } }
      return yaw
    }
    K.lookVec = e => { let y = Number(e.getYRot()) * 3.141592653589793 / 180; return { x: -Math.sin(y), z: Math.cos(y) } }
    K.hasHaki = p => { try { let eff = K.effectOf('trueprimepiecetwo:busohaki'); return eff != null && p.hasEffect(eff) } catch (x) { return false } }
    // Armament Haki on the boss (True Prime Piece): its blows reach logia users while it lasts
    K.haki = (e, ticks) => K.effect(e, 'trueprimepiecetwo:busohaki', ticks, 0)
    K.pose = (f, name) => { try { f.boss.setPose(Pose[name]) } catch (e) { } }
    K.swing = (f, off) => { try { f.boss.swing(off ? InteractionHand.OFF_HAND : InteractionHand.MAIN_HAND) } catch (e) { } }
    K.pick = list => list.length ? list[Math.floor(Math.random() * list.length)] : null
    K.radius = () => num(opt.radius ? opt.radius() : 30, 30)
    K.players = f => {
      let out = [], r = K.radius(), v = num(opt.vRange, 24)
      try { f.level.getPlayers().forEach(p => { if (K.alive(p) && K.hd(K.P(p), f.c) <= r && Math.abs(Number(p.getY()) - f.c.y) < v) out.push(p) }) } catch (x) { }
      return out
    }
    K.nearest = (list, from) => { let best = null, bd = 1e9; list.forEach(p => { let d = K.d3(K.P(p), from); if (d < bd) { bd = d; best = p } }); return best }
    K.farthest = (list, from) => { let best = null, bd = -1; list.forEach(p => { let d = K.d3(K.P(p), from); if (d > bd) { bd = d; best = p } }); return best }
    K.srcOf = f => {
      try { return f.boss.damageSources().mobAttack(f.boss) } catch (e) { }
      try { return f.level.damageSources().mobAttack(f.boss) } catch (e) { }
      return null
    }
    // the boss hurts p: amount x the boss's damage setting x f.mult (drunk, Haki ...); o.armorless: magic damage (armour does not stop it)
    K.hit = (f, p, amount, o) => {
      if (p == null || f.boss == null) return 0
      o = o || {}
      let src = null
      if (o.armorless) { try { src = f.boss.damageSources().indirectMagic(f.boss, f.boss) } catch (e) { } }
      if (src == null) src = K.srcOf(f)
      if (src == null) return 0
      amount = amount * num(opt.dmg ? opt.dmg() : 1, 1) * num(f.mult, 1)
      try { p.attack(src, amount) } catch (e) { try { p.hurt(src, amount) } catch (x) { } }
      if (o.fire) { try { p.setSecondsOnFire(o.fire) } catch (x) { } }
      return amount
    }
    K.cone = (f, range, deg, fn, from) => {
      let b = from || K.P(f.boss), l = K.lookVec(f.boss)
      K.players(f).forEach(p => {
        let q = K.P(p), dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz)
        if (d > range || Math.abs(q.y - b.y) > 6) return
        let dot = d < 0.01 ? 1 : (dx * l.x + dz * l.z) / d
        if (Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / 3.141592653589793 <= deg / 2) fn(p, d)
      })
    }
    K.within = (f, at, r, fn) => { K.players(f).forEach(p => { let d = K.d3(K.P(p), at); if (d <= r) fn(p, d) }) }
    K.away = (from, p, h, up) => {
      let q = K.P(p), dx = q.x - from.x, dz = q.z - from.z, d = Math.sqrt(dx * dx + dz * dz) || 1
      K.push(p, dx / d * h, up, dz / d * h)
    }
    K.toward = (to, p, h, up) => {
      let q = K.P(p), dx = to.x - q.x, dz = to.z - q.z, d = Math.sqrt(dx * dx + dz * dz) || 1
      K.push(p, dx / d * h, up, dz / d * h)
    }
    K.line = (from, to, step, fn) => {
      let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
      for (let t = 0; t <= L; t += step) fn({ x: from.x + dx * t / L, y: from.y + dy * t / L, z: from.z + dz * t / L })
    }
    // the distance from point q to the segment a-b (and how far along it, 0-1)
    K.segDist = (a, b, q) => {
      let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz || 1
      let t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy + (q.z - a.z) * dz) / L2))
      return { d: K.d3(q, { x: a.x + dx * t, y: a.y + dy * t, z: a.z + dz * t }), t: t }
    }
    K.ground = (level, x, z, y0) => {
      try { if (S.routeBuild && S.routeBuild.surfaceY) { let y = S.routeBuild.surfaceY(level, Math.floor(x), Math.floor(z)); if (y != null) return Number(y) } } catch (e) { }
      return y0
    }

    // ---------------------------------------------------------------- a body
    K.bodyType = ids => {
      for (let i = 0; i < ids.length; i++) {
        if (!ids[i]) continue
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
    let setBase = (e, attr, v) => { try { let a = e.getAttribute(attr); if (a != null) a.setBaseValue(v) } catch (x) { } }
    K.setBase = setBase
    // st: { health, max, attack, armor, toughness, speed, name (a Text), data: { key: value }, noGravity, scale (a fallback's Pehkui scale), yaw }
    // Returns the body, or null (K.why says why). Never throws: a body that was added to the world is always handed back,
    // so the caller can keep track of it (3.11 to 3.14.3 threw after adding it - see the end of this function).
    K.why = ''
    K.makeBody = (f, ids, at, st) => {
      K.why = ''
      let bt = K.bodyType(ids)
      if (bt == null) { K.why = 'none of ' + ids.join(', ') + ' is registered'; console.error('[STODD] ' + NAME + ': ' + K.why); return null }
      let e = null
      try { e = bt.type.create(f.level) } catch (x) { K.why = 'the game could not create ' + bt.id + ': ' + x }
      if (e == null) { K.why = K.why || 'the game could not create ' + bt.id; console.error('[STODD] ' + NAME + ': ' + K.why); return null }
      let pd = e.getPersistentData()
      Object.keys(st.data || {}).forEach(k => {
        let v = st.data[k]
        if (typeof v === 'boolean') pd.putBoolean(k, v)
        else if (typeof v === 'number') pd.putInt(k, v)
        else pd.putString(k, String(v))
      })
      let misplaced = K.place(e, at.x, at.y, at.z, num(st.yaw, 0), false)
      if (misplaced != null) { K.why = 'could not put ' + bt.id + ' in place: ' + misplaced; console.error('[STODD] ' + NAME + ': ' + K.why); return null }
      if (st.max != null) setBase(e, Attributes.MAX_HEALTH, st.max)
      if (st.attack != null) setBase(e, Attributes.ATTACK_DAMAGE, st.attack)
      if (st.armor != null) setBase(e, Attributes.ARMOR, st.armor)
      if (st.toughness != null) setBase(e, Attributes.ARMOR_TOUGHNESS, st.toughness)
      if (st.speed != null) setBase(e, Attributes.MOVEMENT_SPEED, st.speed)
      setBase(e, Attributes.KNOCKBACK_RESISTANCE, num(st.knockback, 0.9))
      setBase(e, Attributes.FOLLOW_RANGE, 64)
      try { setBase(e, Attributes.SPAWN_REINFORCEMENTS_CHANCE, 0) } catch (x) { }
      if (st.max != null) { try { e.setHealth(Math.max(1, Math.min(st.max, num(st.health, st.max)))) } catch (x) { } }
      if (st.name != null) {
        try { e.setCustomName(st.name) } catch (x) { }
        try { e.setCustomNameVisible(st.nameVisible !== false) } catch (x) { }
      }
      try { e.setPersistenceRequired() } catch (x) { }
      try { e.setBaby(false) } catch (x) { }
      try { e.setCanPickUpLoot(false) } catch (x) { }
      if (st.noGravity) { try { e.setNoGravity(true) } catch (x) { } }
      if (st.noAi) { try { e.setNoAi(true) } catch (x) { } }
      if (st.invulnerable) { try { e.setInvulnerable(true) } catch (x) { } }
      if (st.silent) { try { e.setSilent(true) } catch (x) { } }
      if (!bt.custom && st.scale) S.run(f.server, 'scale set pehkui:base ' + st.scale + ' ' + S.uuidOf(e))
      let ok = null
      spawning++
      try { ok = f.level.addFreshEntity(e) } catch (x) { K.why = 'adding it failed: ' + x; console.error('[STODD] ' + NAME + ' spawn: ' + x) } finally { spawning-- }
      if (ok === false || String(ok) === 'false') { K.why = K.why || 'the spawn was cancelled (a mod or script refused it)'; console.error('[STODD] ' + NAME + ': ' + K.why); return null }
      let gone = false
      try { gone = !!e.isRemoved() } catch (x) { }
      if (gone) { K.why = 'it was removed right after spawning'; console.error('[STODD] ' + NAME + ': ' + K.why); return null }
      // 3.11 to 3.14.3 ended here with "e.stoddCustom = bt.custom". A Minecraft entity is a Java object, and KubeJS's
      // Rhino refuses a new property on one ('Java class ... has no public instance field or method named
      // "stoddCustom"'): every body was added to the world and then this threw. So no fight ever started (no bar, no
      // moves), the keg and the coffin left a body standing at each try, and the sleeping captain was made again every
      // two seconds, a new one each time. Nothing read it; it is gone.
      return e
    }

    // ---------------------------------------------------------------- talking
    K.say = (f, text, color, extra) => {
      try { f.level.getPlayers().forEach(p => { if (K.hd(K.P(p), f.c) <= K.radius() + num(extra, 50)) p.tell(Text.of(text).color(color || 'gold')) }) } catch (e) { }
    }
    K.status = (p, text, color) => { try { p.setStatusMessage(Text.of(text).color(color || 'gray')) } catch (e) { } }
    // t, sub: the title and subtitle; times: 'in stay out' ticks
    K.title = (f, t, sub, color, subColor, times) => {
      try {
        f.level.getPlayers().forEach(p => {
          if (K.hd(K.P(p), f.c) > K.radius() + 50) return
          S.run(f.server, 'title ' + p.username + ' times ' + (times || '10 60 20'))
          S.run(f.server, 'title ' + p.username + ' subtitle ' + JSON.stringify({ text: sub || '', color: subColor || 'gray' }))
          S.run(f.server, 'title ' + p.username + ' title ' + JSON.stringify({ text: t, color: color || 'gold', bold: true }))
        })
      } catch (e) { }
    }
    K.component = json => {
      try { if (Component != null) return Component.fromJson(JSON.stringify(json)) } catch (e) { }
      return Text.of(json.text || '')
    }
    // the bounty on his head as the bounty board has it (32_bounty.js), e.g. "300,000,000"
    K.bounty = bossId => {
      let n = 0
      try { ((S.cfg.bounty && S.cfg.bounty.bossTitles) || []).concat(global.stoddBossTitleDefaults || []).forEach(t => { if (t && t.boss === bossId && t.bounty) n = t.bounty }) } catch (e) { }
      return n
    }
    K.berries = n => { try { if (S.formatBerriesFull) return String(S.formatBerriesFull(n)) } catch (e) { } return String(n) }
    // his music for the fight (the music channel, so it fades the game's own), and silence after it
    K.musicSel = f => '@a[x=' + Math.round(f.c.x) + ',y=' + Math.round(f.c.y) + ',z=' + Math.round(f.c.z) + ',distance=..' + Math.round(K.radius() + 40) + ']'
    K.music = (f, id) => {
      if (!id) return
      f.musicId = String(id)
      K.run(f, 'playsound ' + f.musicId + ' music ' + K.musicSel(f) + ' ' + K.f1(f.c.x) + ' ' + K.f1(f.c.y) + ' ' + K.f1(f.c.z) + ' 1 1')
    }
    K.stopMusic = f => {
      if (!f.musicId) return
      K.run(f, 'stopsound @a[x=' + Math.round(f.c.x) + ',y=' + Math.round(f.c.y) + ',z=' + Math.round(f.c.z) + ',distance=..' + Math.round(K.radius() + 80) + '] music ' + f.musicId)
      f.musicId = null
    }
    // a bolt of lightning that only shows (no fire, no damage), as Vihitor's and Ryomen-Gyo's entrances have
    K.lightning = (f, at) => {
      try {
        let bolt = f.level.createEntity('minecraft:lightning_bolt')
        if (bolt == null) return false
        try { bolt.setVisualOnly(true) } catch (e) { return false }
        if (K.place(bolt, at.x, at.y, at.z, null, false) != null) return false
        f.level.addFreshEntity(bolt)
        return true
      } catch (e) { return false }
    }
    // True Prime Piece's screen shake, when it is installed
    K.shake = (p, ticks) => K.effect(p, 'trueprimepiecetwo:screen_shake_effect', ticks, 0)
    // a ring of particles round a point, on the ground (r: its radius, n: points)
    K.ring = (f, id, at, r, n, dy) => {
      for (let i = 0; i < n; i++) {
        let a = i * 6.283185307179586 / n
        K.part(f, id, { x: at.x + Math.cos(a) * r, y: at.y + (dy || 0.2), z: at.z + Math.sin(a) * r }, 0.05, 0.05, 0.05, 0, 1)
      }
    }
    // the living things near a point (KubeJS's getEntitiesWithin, as Vihitor finds his prey; every entity if that fails)
    K.near = (level, c, r) => {
      let out = [], list = null
      try { if (AABB != null) list = level.getEntitiesWithin(new AABB(c.x - r, c.y - r, c.z - r, c.x + r, c.y + r, c.z + r)) } catch (e) { list = null }
      if (list == null) { try { list = level.getEntities() } catch (e) { return out } }
      let arr = list == null ? [] : (typeof list.toArray === 'function' ? list.toArray() : list)
      for (let i = 0; i < arr.length; i++) {
        let e = arr[i]
        try { if (e != null && !e.isPlayer() && K.d3(K.P(e), c) <= r) out.push(e) } catch (x) { }
      }
      return out
    }
    // throws out what should not be there: every body near c that matches stray(e) (and is not one of keep)
    K.sweep = (level, c, r, stray, keep) => {
      let n = 0
      K.near(level, c, r).forEach(e => {
        try {
          if (!stray(e) || (keep || []).some(k => K.same(k, e))) return
          e.discard()
          n++
        } catch (x) { }
      })
      return n
    }

    // ---------------------------------------------------------------- the boss bar
    // 3.14.4: a ServerBossEvent like Vihitor's (his name, the bounty on his head, fills as he wakes); /bossbar commands only
    // without it. f.bar holds it. barTick(f) shows his health, barTick(f, share) a share of the bar (his entrance).
    let BAR = opt.bar || ('stodd:' + NAME.toLowerCase().replace(/[^a-z0-9_]/g, '_'))
    let COLORS = { pink: 'PINK', blue: 'BLUE', red: 'RED', green: 'GREEN', yellow: 'YELLOW', purple: 'PURPLE', white: 'WHITE' }
    K.barShow = (f, name, textColor, barColor, sub) => {
      let json = { text: name, color: textColor || 'gold', bold: true }
      if (sub) json.extra = [{ text: '   ' + sub, color: 'yellow', bold: false }]
      if (BossEvent != null && f.barCmd !== true) {
        try {
          let col = BarColor[COLORS[barColor] || 'RED']
          if (f.bar == null) {
            f.bar = new BossEvent(K.component(json), col, BarOverlay.NOTCHED_10)
            try { f.bar.setDarkenScreen(!!opt.darken) } catch (e) { }
            try { f.bar.setProgress(0) } catch (e) { }
          } else {
            try { f.bar.setName(K.component(json)) } catch (e) { }
            try { f.bar.setColor(col) } catch (e) { }
          }
          return
        } catch (e) { console.warn('[STODD] ' + NAME + ' boss bar: ' + e + ' - using /bossbar'); f.bar = null }
      }
      f.barCmd = true
      let js = JSON.stringify(json)
      S.run(f.server, 'bossbar add ' + BAR + ' ' + js)
      S.run(f.server, 'bossbar set ' + BAR + ' name ' + js)
      S.run(f.server, 'bossbar set ' + BAR + ' color ' + (COLORS[barColor] ? barColor : 'red'))
      S.run(f.server, 'bossbar set ' + BAR + ' style notched_10')
      S.run(f.server, 'bossbar set ' + BAR + ' max 1000')
    }
    let barNear = (f, p) => { try { let q = K.P(p); return K.hd(q, f.c) <= K.radius() + 30 && Math.abs(q.y - f.c.y) <= 64 } catch (e) { return false } }
    K.barTick = (f, share) => {
      let v = 0
      if (typeof share === 'number') v = share
      else { try { v = Number(f.boss.getHealth()) / f.max } catch (e) { } }
      v = Math.max(0, Math.min(1, num(v, 0)))
      if (f.bar != null) {
        try {
          f.bar.setProgress(v)
          let near = {}
          f.level.getPlayers().forEach(p => { if (barNear(f, p)) { near[S.uuidOf(p)] = true; f.bar.addPlayer(p) } })
          let gone = []
          f.bar.getPlayers().forEach(p => { if (!near[S.uuidOf(p)]) gone.push(p) })
          gone.forEach(p => f.bar.removePlayer(p))
        } catch (e) { S.log(NAME + ' bar ' + e) }
        return
      }
      if (!f.barCmd) return
      S.run(f.server, 'bossbar set ' + BAR + ' value ' + Math.round(1000 * v))
      S.run(f.server, 'bossbar set ' + BAR + ' players @a[x=' + Math.floor(f.c.x) + ',y=' + Math.floor(f.c.y - 30) + ',z=' + Math.floor(f.c.z) + ',distance=..' + Math.round(K.radius() + 30) + ']')
    }
    K.barDrop = f => {
      if (f.bar != null) { try { f.bar.removeAllPlayers() } catch (e) { } f.bar = null }
      if (f.barCmd) S.run(f.server, 'bossbar remove ' + BAR)
      f.barCmd = false
    }
    // a /bossbar of an older version is kept in the world's save; take it away when the server starts
    try { ServerEvents.loaded(event => { try { S.run(event.server, 'bossbar remove ' + BAR) } catch (e) { } }) } catch (e) { }

    // ---------------------------------------------------------------- moves
    // MOVES: { key: { phases: [1, 2], cd, weight, when(f) (optional), urgent (chosen before the rest once it can be), start(f, m) (false = not now), tick(f, m) -> true when done } }
    K.choose = (f, MOVES) => {
      let list = Object.keys(MOVES).filter(k => MOVES[k].phases.indexOf(f.phase) >= 0 && (f.cd[k] || 0) <= f.t && (!MOVES[k].when || MOVES[k].when(f)))
      if (list.length === 0) return null
      let urgent = list.filter(k => MOVES[k].urgent)
      if (urgent.length > 0) list = urgent
      let total = 0
      list.forEach(k => total += MOVES[k].weight)
      let r = Math.random() * total
      for (let i = 0; i < list.length; i++) { r -= MOVES[list[i]].weight; if (r <= 0) return list[i] }
      return list[list.length - 1]
    }
    K.startMove = (f, MOVES, k) => {
      let m = { k: k, t: 0 }, ok = true
      try { ok = MOVES[k].start(f, m) !== false } catch (e) { ok = false; console.error('[STODD] ' + NAME + ' ' + k + ': ' + e) }
      f.cd[k] = f.t + MOVES[k].cd
      if (ok) f.move = m
      return ok
    }
    // gap: ticks of rest after a move
    K.moveTick = (f, MOVES, gap) => {
      // 4.0: he turns to whoever he fights, every tick (the move's own aim, after this, has the last word)
      try { K.faceTick(f) } catch (e) { }
      if (f.move != null) {
        let m = f.move, mv = MOVES[m.k]
        m.t++
        let done = true
        try { done = mv.tick(f, m) } catch (e) { console.error('[STODD] ' + NAME + ' ' + m.k + ': ' + e) }
        if (done) { f.move = null; f.gap = f.t + num(gap, 24); try { f.boss.setPose(Pose.STANDING) } catch (e) { } }
        return
      }
      if ((f.gap || 0) > f.t) return
      let k = K.choose(f, MOVES)
      if (k != null) K.startMove(f, MOVES, k)
    }

    // ---------------------------------------------------------------- bolts
    // b: { at {x,y,z}, to {x,y,z} | target (an entity, followed), speed, life (ticks), r (hit radius), trail (particle),
    //      trailN, pierce (hits everyone once), onHit(p, at), onEnd(at), arc (lobbed: rises then falls) }
    K.bolt = (f, b) => {
      f.bolts = f.bolts || []
      b.t = 0; b.hit = {}; b.life = num(b.life, 60); b.speed = num(b.speed, 0.8); b.r = num(b.r, 1.3)
      if (b.to && !b.target) {
        let dx = b.to.x - b.at.x, dy = b.to.y - b.at.y, dz = b.to.z - b.at.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
        b.v = { x: dx / L * b.speed, y: dy / L * b.speed, z: dz / L * b.speed }
        b.left = L
      }
      f.bolts.push(b)
      return b
    }
    K.boltTick = f => {
      if (!f.bolts || f.bolts.length === 0) return
      let ps = K.players(f)
      f.bolts = f.bolts.filter(b => {
        b.t++
        if (b.target != null) {
          let q = K.alive(b.target) ? K.P(b.target) : null
          if (q == null) { if (b.onEnd) { try { b.onEnd(b.at) } catch (e) { } } return false }
          let dx = q.x - b.at.x, dy = q.y + 1 - b.at.y, dz = q.z - b.at.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
          b.v = { x: dx / L * b.speed, y: dy / L * b.speed, z: dz / L * b.speed }
        }
        let from = { x: b.at.x, y: b.at.y, z: b.at.z }
        b.at = { x: b.at.x + b.v.x, y: b.at.y + b.v.y + (b.arc ? b.arc * (1 - 2 * b.t / Math.max(1, b.life)) : 0), z: b.at.z + b.v.z }
        if (b.trail && b.t % (b.every || 1) === 0) K.part(f, b.trail, b.at, num(b.spread, 0.15), num(b.spread, 0.15), num(b.spread, 0.15), 0, num(b.trailN, 4))
        if (b.tick) { try { b.tick(b) } catch (e) { } }
        let done = false
        ps.forEach(p => {
          if (done || b.hit[p.username]) return
          let q = K.P(p)
          if (K.segDist(from, b.at, { x: q.x, y: q.y + 1, z: q.z }).d <= b.r) {
            b.hit[p.username] = true
            if (b.onHit) { try { b.onHit(p, b.at) } catch (e) { console.error('[STODD] ' + NAME + ' bolt: ' + e) } }
            if (!b.pierce) done = true
          }
        })
        if (b.left != null) { b.left -= b.speed; if (b.left <= 0 && !b.pierce && !b.through) done = true }
        if (done || b.t >= b.life) {
          if (b.onEnd) { try { b.onEnd(b.at) } catch (e) { console.error('[STODD] ' + NAME + ' bolt end: ' + e) } }
          return false
        }
        return true
      })
    }

    // ---------------------------------------------------------------- misc
    // a UUID as the int array NBT wants (Owner: [I; a, b, c, d])
    K.uuidInts = s => {
      let h = String(s).replace(/-/g, '')
      if (h.length !== 32) return null
      let out = []
      for (let i = 0; i < 4; i++) { let v = parseInt(h.substr(i * 8, 8), 16); if (v > 0x7fffffff) v -= 0x100000000; out.push(v) }
      return '[I;' + out.join(',') + ']'
    }
    // loot entries as in the boss files: { item, min, max, chance }; item can be "a|b", "#tag", auto:cyberware / auto:sandevistan
    K.lootIds = entry => {
      let id = String(entry.item || '')
      if (id.indexOf('auto:') === 0) { try { return S.vihitorLootIds ? S.vihitorLootIds(entry).map(String) : [] } catch (e) { return [] } }
      if (id.charAt(0) === '#') {
        try { let arr = []; Ingredient.of(id).getItemIds().forEach(x => arr.push(String(x))); arr.sort(); return arr.length ? [arr[0]] : [] } catch (e) { return [] }
      }
      if (id.indexOf('|') >= 0) { let live = id.split('|').map(x => x.trim()).filter(itemExists); return live.length ? [live[Math.floor(Math.random() * live.length)]] : [] }
      return itemExists(id) ? [id] : []
    }
    K.dropLoot = (level, loot, xp, at) => {
      let out = []
      ;(loot || []).forEach(entry => {
        if (entry == null || Math.random() > num(entry.chance, 1)) return
        let auto = String(entry.item || '').indexOf('auto:') === 0
        K.lootIds(entry).forEach(id => {
          let lo = Math.max(1, num(entry.min, 1)), hi = Math.max(lo, num(entry.max, lo))
          let n = auto ? 1 : lo + Math.floor(Math.random() * (hi - lo + 1))
          out.push(id + ' x' + n)
          while (n > 0) {
            let k = Math.min(n, 64)
            n -= k
            try {
              let ie = new ItemEntity(level, at.x, at.y + 1, at.z, Item.of(id, k))
              try { ie.setDeltaMovement(new Vec3((Math.random() - 0.5) * 0.3, 0.4 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3)) } catch (e) { }
              try { ie.setGlowingTag(true) } catch (e) { }
              try { ie.setExtendedLifetime() } catch (e) { }
              level.addFreshEntity(ie)
            } catch (e) { S.log(NAME + ' loot ' + id + ' ' + e) }
          }
        })
      })
      if (num(xp, 0) > 0 && ExperienceOrb != null) { try { ExperienceOrb.award(level, new Vec3(at.x, at.y + 1, at.z), num(xp, 0)) } catch (e) { } }
      return out
    }
    // a pedestal's cooldown (server data stodd_<boss>.cooldowns, as the older guardians keep it: 70_road_guardians.js
    // reads a new one as proof of a win)
    K.cooldownKey = pos => 'minecraft:overworld|' + Math.floor(pos.x) + '|' + Math.floor(pos.y) + '|' + Math.floor(pos.z)
    K.cdStore = (server, boss) => {
      let pd = server.persistentData, tag = 'stodd_' + boss
      if (!pd.contains(tag)) pd.put(tag, new (S.J.CompoundTag)())
      let c = pd.getCompound(tag)
      if (!c.contains('cooldowns')) c.put('cooldowns', new (S.J.CompoundTag)())
      return c.getCompound('cooldowns')
    }
    K.cooldownLeft = (level, boss, pos) => {
      try { return Math.max(0, Number(K.cdStore(level.getServer(), boss).getLong(K.cooldownKey(pos))) - Number(level.getGameTime())) } catch (e) { return 0 }
    }
    K.setCooldown = (level, boss, pos, ticks) => {
      try { K.cdStore(level.getServer(), boss).putLong(K.cooldownKey(pos), Number(level.getGameTime()) + ticks) } catch (e) { S.log(NAME + ' cooldown ' + e) }
    }
    K.give = (p, id, n) => { try { p.give(Item.of(id, n || 1)) } catch (e) { S.run(p.server, 'give ' + p.username + ' ' + id + ' ' + (n || 1)) } }
    return K
  }
})()
