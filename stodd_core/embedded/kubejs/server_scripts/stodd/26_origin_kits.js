// priority: 640
// ORIGIN KITS (STODD Core 3.10): what makes each origin play its own way, on top of its stats, slots and powers.
//   Every origin gets a signature trait; six get an ACTIVE ability on Origins' "Active Power (Primary)" key (default G):
//   the key runs the origin's power stodd:<origin>/active, which tags the player stodd_act; this script picks the tag up.
//   Standard Human   Adaptable (+20% power XP), Indomitable Will (a killing blow leaves 1 health, every few minutes),
//                    RALLY: heals you and the players round you, Speed and Strength
//   Devil Fruit User Devil's Vigor (powers heal you for part of their damage), Overflowing (+10% damage at full health)
//   Cyberware User   Subdermal Armor (less damage taken), Smart-link (guns and ranged hit harder),
//                    OVERCLOCK: Speed, Haste, Strength and Resistance, every enemy round you lit up by the Kiroshis,
//                    from level 10 every hit an EMP (Slowness), from level 15 Regeneration; then a short heat-sink slow
//   Swordsman        Riposte (the next sword hit after you are struck: +60%), Bleeding Edge (level 10+: sword hits wither),
//                    FLYING SLASH: a crescent of air cuts everything in a line ahead (needs a sword)
//   Sorcerer         Black Flash: a chance on every melee hit to strike with x2.5 damage (and a moment in the zone)
//   Dark Magician    Soul Harvest (kills restore health and grant Strength), Spirit Ward (less magic damage taken)
//   Weakling         Late Bloomer (+25% power XP), Underdog (+30% against anything with more health than you),
//                    Never Give Up (+25% damage and Speed below a quarter of your health)
//   Marksman         Long Shot (+35% from 24+ blocks), Steady Aim (+20% sneaking),
//                    MARK TARGET: the creature you look at glows and takes +40% from you for 12 s
//   Brawler          Combo (bare-handed hits stack +10% each; the fifth throws a Shockwave), Iron Body (less melee
//                    damage taken, steadier footing), Second Wind (low on health: Regeneration and Resistance),
//                    WAR CRY: Strength and Resistance for you, Weakness and Slowness for every enemy close by
//   Skyborn          GALE LEAP: a burst of wind throws you forward and up, then you float down
// Settings: originKits in 00_config.js (per origin: numbers, active = false switches an ability off).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 26_origin_kits.js disabled'); return }
  let C = S.cfg
  let K = C.originKits || {}
  if (K.enabled === false) { console.info('[STODD] origin kits are switched off (originKits.enabled = false)'); return }
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let Vec3 = null, MobEffectInstance = null, BuiltInRegistries = null, ResourceLocation = null, MotionPacket = null
  try { Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3') } catch (e) { }
  try { MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance') } catch (e) { }
  try { BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries') } catch (e) { }
  try { ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation') } catch (e) { }
  try { MotionPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetEntityMotionPacket') } catch (e) { }

  function kit(o) { return o != null ? (K[o] || null) : null }
  function gt(e) { try { return Number(e.level.getGameTime()) } catch (x) { return 0 } }
  function lvl(p) { try { return S.getLevel(p) } catch (x) { return 1 } }
  function effectOf(id) {
    try { let k = new ResourceLocation(id); return BuiltInRegistries.MOB_EFFECT.containsKey(k) ? BuiltInRegistries.MOB_EFFECT.get(k) : null } catch (e) { return null }
  }
  function effect(e, id, ticks, amp) {
    let eff = effectOf(id)
    if (eff != null && MobEffectInstance != null) { try { e.addEffect(new MobEffectInstance(eff, ticks, amp, false, true, true)); return } catch (x) { } }
    try { e.potionEffects.add(id, ticks, amp, false, true) } catch (x) { }
  }
  function push(e, vx, vy, vz) {
    try {
      try { e.setDeltaMovement(new Vec3(vx, vy, vz)) } catch (x) { e.setMotion(vx, vy, vz) }
      try { e.hurtMarked = true } catch (x) { }
      if (e.isPlayer() && MotionPacket != null) { try { e.connection.send(new MotionPacket(e)) } catch (x) { } }
    } catch (x) { }
  }
  function sound(p, id, vol, pitch) {
    S.run(p.server, 'execute at ' + p.username + ' run playsound ' + id + ' player @a[distance=..32] ~ ~ ~ ' + (vol || 1) + ' ' + (pitch || 1))
  }
  function particle(p, id, x, y, z, dx, dy, dz, speed, n) {
    S.run(p.server, 'execute in ' + String(p.level.dimension) + ' run particle ' + id + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + z.toFixed(2) +
      ' ' + dx + ' ' + dy + ' ' + dz + ' ' + speed + ' ' + n + ' force')
  }
  function bar(p, text) { try { p.setStatusMessage(text) } catch (x) { } }
  function playerSrc(p) {
    try { return p.damageSources().playerAttack(p) } catch (e) { }
    try { return p.level.damageSources().playerAttack(p) } catch (e) { }
    return null
  }
  function hurtBy(p, target, amount) {
    let src = playerSrc(p)
    if (src == null || target == null) return
    try { target.attack(src, amount) } catch (e) { try { target.hurt(src, amount) } catch (x) { } }
  }
  function living(e) { try { return e != null && e.isLiving() && e.isAlive() } catch (x) { return false } }
  function hostile(e, p) {
    if (!living(e) || e.isPlayer() || e === p) return false
    try { if (e.getOwner && e.getOwner() === p) return false } catch (x) { }
    try { if (String(S.typeObj(e).getCategory()).toLowerCase() === 'monster') return true } catch (x) { }
    try { let t = e.getTarget(); if (t != null && t === p) return true } catch (x) { }
    try { return S.isBoss(e) } catch (x) { return false }
  }
  function around(p, r) {
    let out = []
    try { p.level.getEntitiesWithin(p.boundingBox.inflate(r)).forEach(e => out.push(e)) } catch (x) { }
    return out
  }
  function dist2(a, b) {
    let dx = Number(a.getX()) - Number(b.getX()), dy = Number(a.getY()) - Number(b.getY()), dz = Number(a.getZ()) - Number(b.getZ())
    return dx * dx + dy * dy + dz * dz
  }
  function look(p) {
    let yaw = Number(p.getYRot()) * 3.141592653589793 / 180, pitch = Number(p.getXRot()) * 3.141592653589793 / 180
    return { x: -Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) }
  }
  function eye(p) { return { x: Number(p.getX()), y: Number(p.getY()) + Number(p.getEyeHeight()), z: Number(p.getZ()) } }
  // the entities a ray from the player's eye passes within `width` of, nearest first, up to `range` blocks
  function alongRay(p, range, width, firstOnly) {
    let d = look(p), o = eye(p), hit = [], seen = {}
    let cand = []
    try {
      let bb = p.boundingBox.expandTowards(d.x * range, d.y * range, d.z * range).inflate(width + 1)
      p.level.getEntitiesWithin(bb).forEach(e => { if (living(e) && e !== p) cand.push(e) })
    } catch (x) { cand = around(p, range) }
    for (let t = 1; t <= range; t += 0.5) {
      let x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t
      for (let i = 0; i < cand.length; i++) {
        let e = cand[i], k = String(e.getId())
        if (seen[k] || !living(e) || e === p) continue
        let bb = e.boundingBox.inflate(width)
        if (x >= bb.minX && x <= bb.maxX && y >= bb.minY && y <= bb.maxY && z >= bb.minZ && z <= bb.maxZ) {
          seen[k] = true; hit.push(e)
          if (firstOnly) return hit
        }
      }
      // stop at a solid wall
      try { if (!p.level.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)).getBlockState().isAir() && t > 1.5 && !firstOnly) {
        let id = String(p.level.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)).id)
        if (!/(grass|flower|fern|snow$|water|leaves|vine|torch)/.test(id)) break
      } } catch (x) { }
    }
    return hit
  }

  // ------------------------------------------------------------------ cooldowns (and timed states)
  let until = new Map() // "<uuid>|<key>" -> game time
  function key(p, k) { return S.uuidOf(p) + '|' + k }
  function left(p, k) { let t = until.get(key(p, k)); return t == null ? 0 : Math.max(0, t - gt(p)) }
  function setFor(p, k, ticks) { until.set(key(p, k), gt(p) + ticks) }
  function active(p, k) { return left(p, k) > 0 }
  function clear(p, k) { until.delete(key(p, k)) }

  // ------------------------------------------------------------------ the active abilities
  let ACTIVES = {
    human: { name: 'Rally', run: rally },
    cyberware_user: { name: 'Overclock', run: overclock },
    swordsman: { name: 'Flying Slash', run: flyingSlash },
    marksman: { name: 'Mark Target', run: markTarget },
    brawler: { name: 'War Cry', run: warCry },
    skyborn: { name: 'Gale Leap', run: galeLeap }
  }
  S.kitActives = ACTIVES
  function cooldownOf(o) { let k = kit(o); return Math.max(20, Math.round(num(k && k.cooldown, 600))) }
  function activate(p) {
    let o = S.getOrigin(p), k = kit(o), a = ACTIVES[o]
    if (a == null || k == null || k.active === false) return 'none'
    let l = left(p, 'cd')
    if (l > 0) { bar(p, Text.gray(a.name + ' is ready in ' + Math.ceil(l / 20) + ' s')); return 'cooldown' }
    let r = false
    try { r = a.run(p, k) } catch (e) { console.error('[STODD] ' + a.name + ': ' + e) }
    if (r === false) return 'failed'
    setFor(p, 'cd', cooldownOf(o))
    return 'ok'
  }
  S.kitActivate = activate
  PlayerEvents.tick(event => {
    let p = event.player
    try {
      if (!p.getTags().contains('stodd_act')) return
      p.removeTag('stodd_act')
      activate(p)
    } catch (e) { S.log('kit key ' + e) }
  })

  // HUMAN - Rally: you and the players within 12 blocks regain a quarter of your health, Speed I and Strength I for 8 s
  function rally(p, k) {
    let r = num(k.radius, 12), heal = num(k.heal, 0.25), t = Math.round(num(k.seconds, 8) * 20)
    let who = [p]
    around(p, r).forEach(e => { try { if (e.isPlayer() && e !== p && dist2(e, p) <= r * r) who.push(e) } catch (x) { } })
    who.forEach(q => {
      try { q.heal(Number(q.getMaxHealth()) * heal) } catch (x) { }
      effect(q, 'minecraft:speed', t, 0); effect(q, 'minecraft:strength', t, 0)
    })
    sound(p, 'minecraft:event.raid.horn', 0.6, 1.4)
    particle(p, 'minecraft:happy_villager', Number(p.getX()), Number(p.getY()) + 1, Number(p.getZ()), r / 3, 1, r / 3, 0, 60)
    bar(p, Text.gold('Rally! ').append(Text.white(who.length > 1 ? who.length + ' fighters steeled' : 'Steeled')))
    return true
  }
  // CYBERWARE - Overclock
  function overclock(p, k) {
    let t = Math.round(num(k.seconds, 10) * 20), L = lvl(p)
    effect(p, 'minecraft:speed', t, 1); effect(p, 'minecraft:haste', t, 1); effect(p, 'minecraft:strength', t, 1)
    effect(p, 'minecraft:resistance', t, 0); effect(p, 'minecraft:jump_boost', t, 0)
    if (L >= num(k.regenFrom, 15)) effect(p, 'minecraft:regeneration', t, 1)
    setFor(p, 'overclock', t)
    let lit = 0
    around(p, num(k.scanRadius, 24)).forEach(e => { if (hostile(e, p)) { effect(e, 'minecraft:glowing', t, 0); lit++ } })
    sound(p, 'minecraft:block.beacon.activate', 0.8, 2)
    particle(p, 'minecraft:electric_spark', Number(p.getX()), Number(p.getY()) + 1, Number(p.getZ()), 0.5, 0.8, 0.5, 0.2, 40)
    bar(p, Text.aqua('OVERCLOCK ').append(Text.white(lit > 0 ? lit + ' hostiles tagged' : 'online')))
    let id = S.uuidOf(p)
    p.server.scheduleInTicks(t, () => {
      try {
        let q = p.server.getPlayerList().getPlayer(p.getUUID())
        if (q != null && q.isAlive()) { effect(q, 'minecraft:slowness', Math.round(num(k.heatSeconds, 3) * 20), 0); bar(q, Text.gray('Heat sink venting...')) }
      } catch (x) { }
    })
    return true
  }
  // SWORDSMAN - Flying Slash: everything in a line ahead takes 150% of your attack damage (+1 a level)
  function flyingSlash(p, k) {
    if (!S.isSword(p.getMainHandItem())) { bar(p, Text.gray('Flying Slash needs a sword in hand')); return false }
    let range = num(k.range, 14), atk = 1
    try { atk = Number(p.getAttributeValue(S.J.Attributes.ATTACK_DAMAGE)) } catch (x) { }
    let dmg = atk * num(k.damage, 1.5) + lvl(p) * num(k.perLevel, 1)
    let hit = alongRay(p, range, 0.9, false).filter(e => !e.isPlayer() || (k.pvp === true))
    hit.forEach(e => { hurtBy(p, e, dmg); try { let d = look(p); push(e, d.x * 0.6, 0.25, d.z * 0.6) } catch (x) { } })
    let d = look(p), o = eye(p)
    for (let t = 1; t <= range; t += 1.5) particle(p, 'minecraft:sweep_attack', o.x + d.x * t, o.y - 0.3 + d.y * t, o.z + d.z * t, 0.2, 0.05, 0.2, 0, 1)
    sound(p, 'minecraft:entity.player.attack.sweep', 1, 0.6)
    sound(p, 'minecraft:item.trident.riptide_1', 0.6, 1.6)
    bar(p, Text.white('Flying Slash' + (hit.length ? ': ' + hit.length + ' cut' : '')))
    return true
  }
  // MARKSMAN - Mark Target
  function markTarget(p, k) {
    let e = alongRay(p, num(k.range, 64), 0.6, true)[0]
    if (e == null) { bar(p, Text.gray('No target in sight')); return false }
    let t = Math.round(num(k.seconds, 12) * 20)
    try { let pd = e.getPersistentData(); pd.putString('stodd_mark', S.uuidOf(p)); pd.putLong('stodd_mark_until', gt(p) + t) } catch (x) { }
    effect(e, 'minecraft:glowing', t, 0)
    sound(p, 'minecraft:block.note_block.pling', 0.6, 2)
    let name = 'Target'
    try { name = String(e.getName().getString()) } catch (x) { }
    bar(p, Text.red('Marked: ').append(Text.white(name)))
    return true
  }
  // BRAWLER - War Cry
  function warCry(p, k) {
    let t = Math.round(num(k.seconds, 10) * 20), r = num(k.radius, 10), n = 0
    effect(p, 'minecraft:strength', t, 1); effect(p, 'minecraft:resistance', t, 0)
    around(p, r).forEach(e => { if (hostile(e, p)) { effect(e, 'minecraft:weakness', 120, 0); effect(e, 'minecraft:slowness', 120, 1); n++ } })
    sound(p, 'minecraft:entity.ravager.roar', 1, 1.2)
    particle(p, 'minecraft:angry_villager', Number(p.getX()), Number(p.getY()) + 1.5, Number(p.getZ()), 1.5, 0.6, 1.5, 0, 20)
    bar(p, Text.red('WAR CRY ').append(Text.white(n > 0 ? n + ' cowed' : '')))
    return true
  }
  // SKYBORN - Gale Leap
  function galeLeap(p, k) {
    let d = look(p), h = Math.sqrt(d.x * d.x + d.z * d.z) || 1
    let f = num(k.forward, 1.6), up = num(k.up, 0.9)
    push(p, d.x / h * f, up, d.z / h * f)
    effect(p, 'minecraft:slow_falling', Math.round(num(k.floatSeconds, 3) * 20), 0)
    try { p.fallDistance = 0 } catch (x) { }
    sound(p, 'minecraft:entity.phantom.flap', 1, 1.4)
    particle(p, 'minecraft:cloud', Number(p.getX()), Number(p.getY()) + 0.2, Number(p.getZ()), 0.6, 0.1, 0.6, 0.05, 25)
    return true
  }

  // ------------------------------------------------------------------ passives on hits (LivingHurtEvent, after origin traits)
  let combo = new Map() // player uuid -> { n, t }
  let inner = false      // a Shockwave's own hits do not build a combo or count twice
  S.kitHurt = function (event) {
    if (inner) return
    let victim = event.getEntity(), src = event.getSource()
    if (victim == null) return
    let amount = Number(event.getAmount())
    let player = S.responsiblePlayer(src), direct = S.directAttacker(src), att = S.attacker(src)
    // ---- the player is hit
    if (victim.isPlayer()) {
      let o = S.getOrigin(victim), k = kit(o)
      if (k != null) {
        let L1 = lvl(victim) - 1
        let melee = att != null && direct != null && direct === att && !att.isPlayer()
        let m = 1
        if (o === 'cyberware_user') m *= 1 - Math.min(0.5, num(k.armor, 0.10) + num(k.armorPerLevel, 0.005) * L1)
        if (o === 'brawler' && melee) m *= num(k.meleeTaken, 0.85)
        if (o === 'dark_magician') {
          let id = ''
          try { id = String(src.getMsgId()) } catch (x) { }
          if (/(magic|wither|dragon|sonic)/i.test(id)) m *= num(k.magicTaken, 0.75)
        }
        if (o === 'swordsman' && melee) setFor(victim, 'riposte', Math.round(num(k.riposteSeconds, 3) * 20))
        if (m !== 1) { amount *= m; event.setAmount(amount) }
      }
    }
    if (player == null || victim === player) return
    // ---- the player hits
    let o = S.getOrigin(player), k = kit(o)
    if (k == null) return
    let L1 = lvl(player) - 1, now = gt(player)
    let melee = direct != null && direct === player
    let mult = 1
    // a mark (any origin's damage counts once a Marksman marks it - but only the marker's hits get the bonus)
    try {
      let pd = victim.getPersistentData()
      if (pd.contains('stodd_mark') && String(pd.getString('stodd_mark')) === S.uuidOf(player) && Number(pd.getLong('stodd_mark_until')) > now)
        mult *= num((K.marksman || {}).markBonus, 1.4)
    } catch (x) { }
    if (o === 'devil_fruit_user') {
      try { if (Number(player.getHealth()) >= Number(player.getMaxHealth()) - 0.01) mult *= num(k.fullHealth, 1.10) } catch (x) { }
      if (!melee) {
        let heal = Math.min(num(k.vigorMax, 4) + L1 * 0.2, amount * mult * num(k.vigor, 0.06))
        if (heal > 0) { try { player.heal(heal) } catch (x) { } }
      }
    }
    if (o === 'cyberware_user' && active(player, 'overclock') && lvl(player) >= num(k.empFrom, 10)) effect(victim, 'minecraft:slowness', 40, 1)
    if (o === 'swordsman' && melee && S.isSword(player.getMainHandItem())) {
      if (active(player, 'riposte')) { mult *= num(k.riposte, 1.6); clear(player, 'riposte'); bar(player, Text.white('Riposte!')) }
      if (lvl(player) >= num(k.bleedFrom, 10)) effect(victim, 'minecraft:wither', 60, 0)
    }
    if (o === 'sorcerer' && melee) {
      let chance = num(k.blackFlash, 0.06) + num(k.blackFlashPerLevel, 0.003) * L1
      if (Math.random() < chance) {
        mult *= num(k.blackFlashDamage, 2.5)
        effect(player, 'minecraft:strength', 100, 0)
        try {
          particle(player, 'minecraft:dust 0.05 0 0 2.2', Number(victim.getX()), Number(victim.getY()) + 1, Number(victim.getZ()), 0.4, 0.6, 0.4, 0, 40)
          particle(player, 'minecraft:dust 0.85 0.05 0.05 1.6', Number(victim.getX()), Number(victim.getY()) + 1, Number(victim.getZ()), 0.5, 0.7, 0.5, 0, 30)
        } catch (x) { }
        sound(player, 'minecraft:entity.lightning_bolt.impact', 0.7, 1.6)
        bar(player, Text.darkRed('BLACK FLASH'))
      }
    }
    if (o === 'weakling') {
      try { if (Number(victim.getMaxHealth()) > Number(player.getMaxHealth())) mult *= num(k.underdog, 1.3) } catch (x) { }
      try {
        if (Number(player.getHealth()) < Number(player.getMaxHealth()) * 0.25) { mult *= num(k.neverGiveUp, 1.25); effect(player, 'minecraft:speed', 40, 0) }
      } catch (x) { }
    }
    if (o === 'marksman' && S.isProjectileHit(src, direct, player)) {
      try { if (dist2(player, victim) >= Math.pow(num(k.longShot, 24), 2)) mult *= num(k.longShotBonus, 1.35) } catch (x) { }
      try { if (player.isCrouching()) mult *= num(k.steady, 1.2) } catch (x) { }
    }
    if (o === 'brawler' && melee && player.getMainHandItem().isEmpty()) {
      let id = S.uuidOf(player), c = combo.get(id)
      if (c == null || now - c.t > Math.round(num(k.comboSeconds, 2) * 20)) c = { n: 0, t: now }
      mult *= 1 + num(k.comboStep, 0.10) * c.n
      c.n++; c.t = now
      if (c.n >= num(k.comboMax, 5)) {
        c.n = 0
        // the apex multiplier is applied again to each of the Shockwave's hits: take it out of the share first
        let r = num(k.shockRadius, 4), share = num(k.shockShare, 0.6), dmg = amount * mult * share / Math.max(1, S.apex ? S.apex(lvl(player), 'damage', 1) : 1)
        let shook = 0
        around(victim, r).forEach(e => {
          if (e === victim || e === player || !living(e) || e.isPlayer()) return
          inner = true
          try { hurtBy(player, e, dmg) } catch (x) { }
          inner = false
          try {
            let dx = Number(e.getX()) - Number(victim.getX()), dz = Number(e.getZ()) - Number(victim.getZ()), dd = Math.sqrt(dx * dx + dz * dz) || 1
            push(e, dx / dd * 1.1, 0.45, dz / dd * 1.1)
          } catch (x) { }
          shook++
        })
        particle(player, 'minecraft:explosion', Number(victim.getX()), Number(victim.getY()) + 0.5, Number(victim.getZ()), 0.5, 0.2, 0.5, 0, 3)
        sound(player, 'minecraft:entity.generic.explode', 0.5, 1.5)
        bar(player, Text.gold('SHOCKWAVE' + (shook ? ' x' + shook : '')))
      } else bar(player, Text.gold('Combo ' + c.n))
      combo.set(id, c)
    }
    if (mult !== 1) event.setAmount(amount * mult)
  }

  // ------------------------------------------------------------------ after armour (LivingDamageEvent): the last-stand saves
  S.kitDamage = function (event) {
    let v = event.getEntity()
    if (v == null || !v.isPlayer()) return
    let o = S.getOrigin(v), k = kit(o)
    if (k == null) return
    let amount = Number(event.getAmount()), hp = Number(v.getHealth()), max = Number(v.getMaxHealth())
    if (o === 'human' && amount >= hp && !active(v, 'indomitable')) {
      event.setAmount(Math.max(0, hp - 1))
      setFor(v, 'indomitable', Math.round(num(lvl(v) >= 10 ? k.willCooldownLate : k.willCooldown, lvl(v) >= 10 ? 180 : 300) * 20))
      effect(v, 'minecraft:resistance', 80, 2); effect(v, 'minecraft:regeneration', 80, 1)
      sound(v, 'minecraft:item.totem.use', 0.6, 1.3)
      try { v.tell(Text.gold('[Indomitable Will] ').append(Text.white('You refuse to fall.'))) } catch (x) { }
      return
    }
    if (o === 'brawler' && amount < hp && hp - amount < max * num(k.secondWindAt, 0.3) && !active(v, 'secondwind')) {
      setFor(v, 'secondwind', Math.round(num(k.secondWindCooldown, 60) * 20))
      effect(v, 'minecraft:regeneration', 100, 2); effect(v, 'minecraft:resistance', 100, 1)
      bar(v, Text.gold('Second Wind'))
    }
  }

  // ------------------------------------------------------------------ kills: Soul Harvest
  EntityEvents.death(event => {
    try {
      let v = event.entity
      if (v == null || v.isPlayer()) return
      let p = S.responsiblePlayer(event.source)
      if (p == null || S.getOrigin(p) !== 'dark_magician') return
      let k = kit('dark_magician')
      let boss = S.isBoss(v)
      let heal = num(k.harvestFlat, 3) + Number(v.getMaxHealth()) * (boss ? num(k.harvestBoss, 0.15) : num(k.harvest, 0.05))
      p.heal(Math.min(heal, Number(p.getMaxHealth())))
      effect(p, 'minecraft:strength', 100, 0)
      particle(p, 'minecraft:soul', Number(v.getX()), Number(v.getY()) + 1, Number(v.getZ()), 0.3, 0.5, 0.3, 0.05, 12)
    } catch (e) { S.log('soul harvest ' + e) }
  })

  // ------------------------------------------------------------------ power XP: the Human adapts, the Weakling blooms late
  let baseAddXp = S.addXp
  if (typeof baseAddXp === 'function') {
    S.addXp = function (player, amount) {
      let k = kit(S.getOrigin(player))
      let m = k != null ? num(k.xp, 1) : 1
      return baseAddXp(player, m !== 1 ? amount * m : amount)
    }
  }

  // ------------------------------------------------------------------ stats (from 20_levels.js applyStats)
  S.applyKitStats = function (player, origin, level) {
    let A = S.J.Attributes, k = kit(origin) || {}, L1 = Math.max(0, level - 1)
    try { S.setModifier(player, A.KNOCKBACK_RESISTANCE, S.UUIDS.kitKnockback, 'stodd_kit_knockback', num(k.knockbackResistance, 0), 'add') } catch (e) { }
    S.setModifier(player, A.MAX_HEALTH, S.UUIDS.kitHealth, 'stodd_kit_health', num(k.healthPerLevel, 0) * L1, 'add')
    S.setModifier(player, A.ARMOR, S.UUIDS.kitArmor, 'stodd_kit_armor', num(k.armorPointsPerLevel, 0) * L1, 'add')
    if (num(k.toughnessPerLevel, 0) > 0 || S.UUIDS.kitToughness) {
      try { S.setModifier(player, A.ARMOR_TOUGHNESS, S.UUIDS.kitToughness, 'stodd_kit_toughness', num(k.toughnessPerLevel, 0) * L1, 'add') } catch (e) { }
    }
  }

  // ------------------------------------------------------------------ /stodd ability: the same as the key (for testing, or a bind)
  ServerEvents.commandRegistry(event => {
    let Cm = event.commands
    event.register(Cm.literal('stodd').then(Cm.literal('ability').executes(ctx => {
      let p = ctx.source.player
      if (p == null) return 0
      let r = activate(p)
      if (r === 'none') p.tell(Text.gray('Your origin has no active ability (the Standard Human, Cyberware User, Swordsman, Marksman, Brawler and Skyborn do).'))
      return r === 'ok' ? 1 : 0
    })))
  })
  S.originKitTest = { activate: activate, until: until, combo: combo, alongRay: alongRay, ACTIVES: ACTIVES }
})()
