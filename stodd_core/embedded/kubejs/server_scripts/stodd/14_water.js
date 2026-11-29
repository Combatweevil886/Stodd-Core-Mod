// priority: 770
// STODD Core: water.
//   SHORT CIRCUIT - heavy chrome (installed Project: Edgerunner Load >= shortCircuit.loadThreshold) in water at least waist deep
//     shorts out: the player gets the Short Circuit effect (stodd:short_circuit, registered by the startup script), sinks like a
//     stone, can barely move, and their cyberware is switched off. Every implant is unplugged in Edgerunner's own data (so its
//     powers, passives, HUD and Sandevistan all stop) and plugged back in exactly as it was when Short Circuit ends, dryTicks
//     after they leave the water. Ripperdocs refuse a shorted player. The unplugged chrome is kept in the player's STODD data
//     and always goes back in: when the effect ends, on death (before Edgerunner sees the death), on log-out, or by itself
//     on the next tick if anything else left it out.
//   RESCUE - right-click (not sneaking, empty hand) a player who is sinking in water or the cloud sea - anyone who has eaten a
//     Devil Fruit, a Devil Fruit User, or anyone short-circuited - and you grab them: they ride on your back, stop sinking and
//     hold their breath while you swim them out. Sneak to let go; on solid ground out of the water you set them down.
// Settings: shortCircuit and rescue in 00_config.js / config/stodd/origins.toml.
;(function () {
  const S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 14_water.js disabled'); return }
  let C = S.cfg
  let SC = C.shortCircuit || { enabled: false }
  let RS = C.rescue || { enabled: false }
  let num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)
  let DRY = Math.max(1, Math.round(num(SC.dryTicks, 100)))
  let THRESHOLD = num(SC.loadThreshold, 200)
  let SINK = Math.max(0.02, Math.min(1, num(SC.sinkSpeed, 0.12)))
  let MOVE = Math.max(0, Math.min(1, num(SC.moveFactor, 0.3)))
  let MIN_DEPTH = num(SC.minDepth, 0.9)

  let ResourceLocation = S.J.ResourceLocation
  let BuiltInRegistries = S.J.BuiltInRegistries
  let AttributeModifier = S.J.AttributeModifier
  let Operation = S.J.Operation
  let UUID = S.J.UUID
  let MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
  let Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')
  let FluidTags = null
  try { FluidTags = Java.loadClass('net.minecraft.tags.FluidTags') } catch (e) { }
  let PassengersPacket = null
  try { PassengersPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetPassengersPacket') } catch (e) { }
  let MotionPacket = null
  try { MotionPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetEntityMotionPacket') } catch (e) { }

  // ------------------------------------------------------------------ small helpers
  let effectCache = undefined
  function shortEffect() {
    if (effectCache !== undefined) return effectCache
    effectCache = null
    try { effectCache = BuiltInRegistries.MOB_EFFECT.get(new ResourceLocation('stodd', 'short_circuit')) || null } catch (e) { }
    if (effectCache == null) console.warn('[STODD] the Short Circuit effect (stodd:short_circuit) is not registered: restart the game once so the startup script registers it. The sinking and the cyberware switch-off still work.')
    return effectCache
  }
  function attribute(id) {
    try { return BuiltInRegistries.ATTRIBUTE.get(new ResourceLocation(id)) } catch (e) { return null }
  }
  let SWIM = attribute('forge:swim_speed'), GRAVITY = attribute('forge:entity_gravity')
  let SINK_MODS = [
    // swimming (and walking on the sea floor) down to moveFactor of normal
    { attr: SWIM, uuid: UUID.fromString('5e0c1c0e-7d3b-5f43-9b0e-51c1a7c7e101'), name: 'stodd short circuit swim', amount: MOVE - 1, op: Operation.MULTIPLY_TOTAL },
    // heavier, so they settle at about sinkSpeed blocks a tick in water (water drag 0.8 per tick, gravity / 16 per tick)
    { attr: GRAVITY, uuid: UUID.fromString('5e0c1c0e-7d3b-5f43-9b0e-51c1a7c7e102'), name: 'stodd short circuit weight', amount: Math.max(0, Math.min(1.5, 3.2 * SINK - 0.08)), op: Operation.ADDITION }
  ]
  let sinkOn = new Set()
  function setSink(p, on) {
    let k = S.uuidOf(p)
    if (on === sinkOn.has(k)) return
    SINK_MODS.forEach(m => {
      if (m.attr == null) return
      try {
        let inst = p.getAttribute(m.attr)
        if (inst == null) return
        let has = inst.getModifier(m.uuid) != null
        if (on && !has) inst.addTransientModifier(new AttributeModifier(m.uuid, m.name, m.amount, m.op))
        if (!on && has) inst.removeModifier(m.uuid)
      } catch (e) { S.log('sink modifier ' + e) }
    })
    if (on) sinkOn.add(k); else sinkOn.delete(k)
  }
  function hasSinkLeftover(p) {
    for (let i = 0; i < SINK_MODS.length; i++) {
      try { let inst = SINK_MODS[i].attr == null ? null : p.getAttribute(SINK_MODS[i].attr); if (inst != null && inst.getModifier(SINK_MODS[i].uuid) != null) return true } catch (e) { }
    }
    return false
  }
  function grounded(p) {
    try { if (typeof p.isOnGround === 'function') return !!p.isOnGround() } catch (e) { }
    try { if (typeof p.onGround === 'function') return !!p.onGround() } catch (e) { }
    try { if (typeof p.onGround === 'boolean') return p.onGround } catch (e) { }
    return false
  }
  function sneaking(p) {
    try { return !!p.isShiftKeyDown() } catch (e) { }
    try { return !!p.isCrouching() } catch (e) { return false }
  }
  // water at least minDepth up the body (or over the head)
  function deepEnough(p) {
    try { if (p.isUnderWater()) return true } catch (e) { }
    if (FluidTags != null) { try { return Number(p.getFluidHeight(FluidTags.WATER)) >= MIN_DEPTH } catch (e) { } }
    return true
  }
  // any fluid but lava: the sea, and the cloud sea round the sky islands
  function inFluid(p) {
    try { if (p.isInWater()) return true } catch (e) { }
    try { return !!p.isInFluidType() && !p.isInLava() } catch (e) { return false }
  }
  function say(p, text) { try { p.setStatusMessage(text) } catch (e) { try { p.tell(text) } catch (e2) { } } }
  function fx(p, sound, pitch, particle, count) {
    let n = p.username
    if (sound) S.run(p.server, 'execute at ' + n + ' run playsound ' + sound + ' player @a ~ ~ ~ 0.8 ' + pitch)
    if (particle) S.run(p.server, 'execute at ' + n + ' run particle ' + particle + ' ~ ~1 ~ 0.35 0.6 0.35 0.08 ' + count + ' normal')
  }

  // ------------------------------------------------------------------ chrome load
  let loadCache = new Map()
  // Installed Load as Edgerunner counts it (while unplugged: the Load that is waiting to go back in)
  S.chromeLoad = function (p) {
    let d = S.data(p)
    if (d.contains('scStash')) { try { return Number(JSON.parse(String(d.getString('scStash'))).load) || 0 } catch (e) { return 0 } }
    let k = S.uuidOf(p), now = p.age, c = loadCache.get(k)
    if (c != null && now >= c.t && now - c.t < 40) return c.v
    let data = S.chromeData ? S.chromeData(p) : null
    let v = data == null ? 0 : (Number(data.current_load) || 0)
    loadCache.set(k, { t: now, v: v })
    return v
  }
  function eligible(p) {
    let list = SC.origins || []
    if (list.length === 0) return true
    return list.indexOf(S.getOrigin(p)) >= 0
  }
  S.isShorted = function (p) { try { return S.data(p).getInt('scLeft') > 0 } catch (e) { return false } }

  // ------------------------------------------------------------------ unplug / plug back in
  let MAPS = ['installed_body_slots', 'installed_physical', 'installed_components', 'installed_activation_slots']
  function plain(o) { return o != null && typeof o === 'object' && !Array.isArray(o) }
  function refreshChrome(p, normalize) {
    if (normalize) { try { if (global.normalizeCyberwareInstalledData) global.normalizeCyberwareInstalledData(p) } catch (e) { } }
    try { if (global.recomputeCyberwareCapacityNow) global.recomputeCyberwareCapacityNow(p) } catch (e) { }
    try { if (global.refreshCyberwarePowerVariantNow) global.refreshCyberwarePowerVariantNow(p, { reason: 'stodd_short_circuit', preferRecoveryFallback: true }) } catch (e) { }
    try { Java.loadClass('com.edgerunner.cyberware.CyberwareSyncService').syncInstalledStateAndHud(p) } catch (e) { }
    loadCache.delete(S.uuidOf(p))
  }
  // Puts back what the cyberware data lost while unplugged (only keys that are now missing; nothing present is overwritten)
  function fillMissing(dst, src, depth) {
    Object.keys(src).forEach(k => {
      if (depth === 0 && (MAPS.indexOf(k) >= 0 || k === 'current_load')) return
      if (!(k in dst)) dst[k] = src[k]
      else if (depth < 4 && plain(dst[k]) && plain(src[k])) fillMissing(dst[k], src[k], depth + 1)
    })
  }
  function unplug(p, d) {
    if (SC.unplug === false || d.contains('scStash')) return
    let B = S.chromeBridge ? S.chromeBridge() : null
    let data = B == null ? null : S.chromeData(p)
    if (data == null) return
    let stash = { maps: {}, load: Number(data.current_load) || 0, powers: [] }
    let items = []
    MAPS.forEach(k => {
      let m = plain(data[k]) ? data[k] : {}
      stash.maps[k] = m
      Object.keys(m).forEach(s => { let id = String(m[s]); if (id && items.indexOf(id) < 0) items.push(id) })
    })
    items.forEach(id => {
      try {
        let cfg = global.getCyberwareInstallComponentConfig ? global.getCyberwareInstallComponentConfig(id) : null
        if (cfg != null && cfg.palladium_power && stash.powers.indexOf(String(cfg.palladium_power)) < 0) stash.powers.push(String(cfg.palladium_power))
      } catch (e) { }
    })
    // a full copy too, so anything Edgerunner tidies away while the implants are out comes back (kept only while it is small)
    let fullTxt = JSON.stringify(data)
    if (fullTxt.length < 30000) stash.full = JSON.parse(fullTxt)
    let txt = JSON.stringify(stash)
    if (txt.length > 60000) { delete stash.full; txt = JSON.stringify(stash) }
    d.putString('scStash', txt)   // saved first: from here on the chrome always comes back
    if (items.length === 0) return
    MAPS.forEach(k => { data[k] = {} })
    data.current_load = 0
    try {
      B.replaceCyberwareJson(p, JSON.stringify(data))
      stash.powers.forEach(pw => S.run(p.server, 'superpower remove ' + pw + ' ' + p.username))
      refreshChrome(p, false)
      S.log(p.username + ' short circuit: unplugged ' + items.length + ' implants (load ' + stash.load + ')')
    } catch (e) {
      console.warn('[STODD] short circuit: could not unplug ' + p.username + "'s cyberware: " + e)
      d.remove('scStash')
    }
  }
  S.restoreChrome = function (p, quiet) {
    let d = S.data(p)
    if (!d.contains('scStash')) return false
    let stash = null
    try { stash = JSON.parse(String(d.getString('scStash'))) } catch (e) { }
    let B = S.chromeBridge ? S.chromeBridge() : null
    let data = B == null ? null : S.chromeData(p)
    if (stash == null || data == null) { d.remove('scStash'); return false }
    let count = 0
    MAPS.forEach(k => { count += Object.keys((stash.maps || {})[k] || {}).length })
    if (count === 0) { d.remove('scStash'); return false }   // nothing was unplugged
    let lost = []
    MAPS.forEach(k => {
      let src = (stash.maps || {})[k] || {}
      if (!plain(data[k])) data[k] = {}
      Object.keys(src).forEach(slot => {
        let cur = data[k][slot]
        if (cur == null || cur === '') data[k][slot] = src[slot]
        else if (String(cur) !== String(src[slot]) && k === 'installed_body_slots') lost.push(String(src[slot]))
      })
    })
    data.current_load = Math.max(Number(data.current_load) || 0, Number(stash.load) || 0)
    if (plain(stash.full)) fillMissing(data, stash.full, 0)
    try {
      B.replaceCyberwareJson(p, JSON.stringify(data))
    } catch (e) {
      console.warn('[STODD] short circuit: could not plug ' + p.username + "'s cyberware back in yet: " + e)
      return false
    }
    d.remove('scStash')
    ;(stash.powers || []).forEach(pw => S.run(p.server, 'superpower add ' + pw + ' ' + p.username))
    refreshChrome(p, true)
    // an implant whose slot got filled meanwhile is handed back rather than lost
    lost.forEach(id => { try { p.give(Item.of(id)) } catch (e) { } })
    S.log(p.username + ' short circuit: plugged the chrome back in (' + count + ' entries)')
    if (!quiet) {
      say(p, Text.green('Chrome rebooted. ').append(Text.white('Your cyberware is back online.')))
      fx(p, 'minecraft:block.beacon.power_select', 1.8, null, 0)
    }
    return true
  }

  // ------------------------------------------------------------------ the short circuit itself
  function showEffect(p, ticks) {
    let eff = shortEffect()
    if (eff == null) return
    try { p.addEffect(new MobEffectInstance(eff, ticks, 0, false, true, true)) } catch (e) { }
  }
  function startShort(p, d) {
    d.putInt('scLeft', DRY)
    showEffect(p, DRY + 20)
    say(p, Text.aqua('Short circuit! ').append(Text.white('Your chrome is offline and you are sinking.')))
    fx(p, 'minecraft:block.fire.extinguish', 1.4, 'minecraft:electric_spark', 40)
    unplug(p, d)
    setSink(p, !p.isPassenger())   // heavy at once, not a tick later
  }
  function endShort(p, d) {
    d.putInt('scLeft', 0)
    let eff = shortEffect()
    if (eff != null) { try { p.removeEffect(eff) } catch (e) { } }
    setSink(p, false)
    S.restoreChrome(p, false)
  }
  let lastPos = new Map()
  function pullDown(p) {
    let k = S.uuidOf(p), y = p.getY(), x = p.getX(), z = p.getZ()
    let last = lastPos.get(k)
    lastPos.set(k, { x: x, y: y, z: z })
    if (last == null || grounded(p)) return
    // not sinking (swimming up, sprint-swimming, a bubble column...): push them down, keeping what is left of their drift
    if (y - last.y > -0.03) {
      try {
        p.setDeltaMovement(new Vec3((x - last.x) * 0.6, -SINK, (z - last.z) * 0.6))
        try { p.hurtMarked = true } catch (e) { if (MotionPacket != null) p.connection.send(new MotionPacket(p)) }
      } catch (e) { }
    }
  }
  function whileShorted(p, d, wet) {
    if (SC.unplug !== false && !d.contains('scStash')) unplug(p, d)
    let eff = shortEffect()
    if (eff != null && (p.age % 20 === 0 || !p.hasEffect(eff))) showEffect(p, d.getInt('scLeft') + 20)
    let sinking = wet && !p.isPassenger()
    setSink(p, sinking)
    if (sinking) pullDown(p)
    else lastPos.delete(S.uuidOf(p))
    if (wet && p.age % 25 === 0) fx(p, null, 1, 'minecraft:electric_spark', 6)
  }

  function tickWater(p) {
    let d = S.data(p)
    carryTick(p, d)
    let left = d.getInt('scLeft')
    let off = SC.enabled === false || p.isSpectator() || p.isCreative()
    if (left > 0) {
      if (off) { endShort(p, d); return }
      let wet = false
      try { wet = p.isInWater() } catch (e) { }
      if (wet) { if (left < DRY) d.putInt('scLeft', DRY) }
      else {
        left--
        d.putInt('scLeft', left)
        if (left <= 0) { endShort(p, d); return }
      }
      whileShorted(p, d, wet)
      return
    }
    // not shorted: whatever is still unplugged goes back in, and no leftover weight
    if (d.contains('scStash')) S.restoreChrome(p, true)
    if (sinkOn.has(S.uuidOf(p)) || (p.age % 100 === 13 && hasSinkLeftover(p))) { sinkOn.add(S.uuidOf(p)); setSink(p, false) }
    if (off || p.age % 5 !== 0) return
    let wet = false
    try { wet = p.isInWater() } catch (e) { }
    if (!wet || !deepEnough(p) || p.isPassenger() || !eligible(p)) return
    if (S.chromeLoad(p) < THRESHOLD) return
    startShort(p, d)
  }

  PlayerEvents.tick(event => {
    try { tickWater(event.player) } catch (e) { S.log('water tick ' + e) }
  })
  // the chrome goes back in before anything else sees the death (Edgerunner's own death handling, the respawn copy)
  EntityEvents.death(event => {
    let e = event.entity
    if (e == null || !e.isPlayer()) return
    try {
      let d = S.data(e)
      d.putInt('scLeft', 0)
      setSink(e, false)
      S.restoreChrome(e, true)
    } catch (err) { S.log('short circuit death ' + err) }
  })
  // logging out mid-short: plug it back in first (it is unplugged again on the next tick in the water after logging in)
  PlayerEvents.loggedOut(event => {
    try { S.restoreChrome(event.player, true) } catch (e) { }
    try { let k = S.uuidOf(event.player); sinkOn.delete(k); lastPos.delete(k); loadCache.delete(k) } catch (e) { }
  })

  // Ripperdocs will not work on shorted chrome
  function ripperdocDeny(player) {
    say(player, Text.aqua('Short circuit: ').append(Text.white('your chrome is fried until you dry off. The Ripperdoc can wait.')))
  }
  BlockEvents.rightClicked(event => {
    let p = event.player
    if (p == null || !S.isShorted(p)) return
    if ((C.ripperdocBlocks || []).indexOf(String(event.block.id)) >= 0) { ripperdocDeny(p); event.cancel() }
  })

  // ------------------------------------------------------------------ RESCUE
  let fruitCache = new Map()
  function ateFruit(p) {
    let k = S.uuidOf(p), now = p.age, c = fruitCache.get(k)
    if (c != null && now >= c.t && now - c.t < 200) return c.v
    let v = false
    try { v = S.heldPower ? S.heldPower(p, 'fruit') != null : false } catch (e) { }
    fruitCache.set(k, { t: now, v: v })
    return v
  }
  // sinks in water / the cloud sea by itself: a Devil Fruit eater or a Devil Fruit User (True Prime Piece), or shorted chrome
  function fruitSinker(p) {
    if (RS.fruitSinkers === false) return false
    let sinkers = (C.skyIslands && C.skyIslands.cloudSinkers) || ['devil_fruit_user']
    return sinkers.indexOf(S.getOrigin(p)) >= 0 || ateFruit(p)
  }
  S.isSinking = function (p) {
    if (!inFluid(p)) return false
    return S.isShorted(p) || fruitSinker(p)
  }
  function wouldSinkToo(p) {
    if (S.isShorted(p) || fruitSinker(p)) return true
    return SC.enabled !== false && eligible(p) && S.chromeLoad(p) >= THRESHOLD
  }
  function syncPassengers(vehicle) {
    if (PassengersPacket == null) return
    try { vehicle.connection.send(new PassengersPacket(vehicle)) } catch (e) { }
  }
  function carriedBy(r) {
    try {
      let list = r.getPassengers()
      for (let i = 0; i < list.size(); i++) { let e = list.get(i); if (e.isPlayer() && e.getTags().contains('stodd_carried')) return e }
    } catch (e) { }
    return null
  }
  function release(r, v, line) {
    try { if (v != null) { v.stopRiding(); v.removeTag('stodd_carried') } } catch (e) { }
    try { r.removeTag('stodd_carrying'); S.data(r).putInt('rescueLand', 0) } catch (e) { }
    syncPassengers(r)
    if (line && v != null) {
      say(r, Text.white(line.replace('{v}', v.username)))
      say(v, Text.white(line === 'You pull {v} out.' ? r.username + ' pulled you out.' : r.username + ' let go of you.'))
    }
  }
  function grab(r, v) {
    try { if (v.isPassenger()) v.stopRiding() } catch (e) { }
    let ok = false
    try { ok = !!v.startRiding(r, true) } catch (e) { S.log('rescue startRiding ' + e) }
    if (!ok) { say(r, Text.red('You cannot get a grip on ' + v.username + ' here.')); return }
    v.addTag('stodd_carried')
    r.addTag('stodd_carrying')
    S.data(v).putInt('rescueAir', v.getAirSupply())
    S.data(r).putInt('rescueLand', 0)
    syncPassengers(r)
    say(r, Text.aqua('You grab ' + v.username + '. ').append(Text.white('Swim them out; sneak to let go.')))
    say(v, Text.aqua(r.username + ' grabbed you! ').append(Text.white('Hold your breath.')))
    fx(r, 'minecraft:entity.player.splash', 1.2, null, 0)
  }
  ItemEvents.entityInteracted(event => {
    let r = event.player, v = event.target
    if (r == null || v == null) return
    let targetIsPlayer = false
    try { targetIsPlayer = !!v.isPlayer() } catch (e) { return }
    // Ripperdoc NPCs (Night City villagers etc.) refuse shorted chrome too
    if (!targetIsPlayer) {
      if (!S.isShorted(r)) return
      let tid = S.typeId(v), prof = ''
      try { prof = String(v.getVillagerData().getProfession()) } catch (e) { }
      let re = C.ripperdocEntityPattern
      if (re != null && (re.test(tid) || re.test(prof))) { ripperdocDeny(r); event.cancel() }
      return
    }
    if (RS.enabled === false) return
    try { if (String(event.hand) !== 'MAIN_HAND') return } catch (e) { }
    if (sneaking(r) || r.isSpectator() || v.isSpectator()) return   // sneak + right-click stays with Carry On and the like
    if (RS.emptyHand !== false) { try { if (!r.getMainHandItem().isEmpty()) return } catch (e) { } }
    if (!S.isSinking(v)) return
    event.cancel()
    if (v.getTags().contains('stodd_carried') || v.isPassenger()) return
    if (carriedBy(r) != null || r.getTags().contains('stodd_carried')) { say(r, Text.red('Your hands are full.')); return }
    if (r.distanceTo(v) > num(RS.reach, 4.5)) { say(r, Text.yellow('Get closer to grab ' + v.username + '.')); return }
    if (inFluid(r) && wouldSinkToo(r)) { say(r, Text.red('You would sink too. ').append(Text.white('Pull them out from a boat, a ship or the shore.'))); return }
    grab(r, v)
  })
  function carryTick(p, d) {
    let tags = p.getTags()
    if (tags.contains('stodd_carried')) {
      let veh = null
      try { veh = p.getVehicle() } catch (e) { }
      if (veh == null || !veh.isPlayer()) p.removeTag('stodd_carried')
      else if (RS.holdBreath !== false) {
        let a = p.getAirSupply(), h = d.getInt('rescueAir')
        if (a < h) p.setAirSupply(h)
        else if (a > h) d.putInt('rescueAir', a)
      }
    }
    if (tags.contains('stodd_carrying')) {
      let v = carriedBy(p)
      if (v == null) { release(p, null, null); return }
      if (sneaking(p)) { release(p, v, 'You let go of {v}.'); return }
      if (S.isShorted(p)) { release(p, v, 'You let go of {v}.'); return }
      if (!inFluid(p) && grounded(p)) {
        let n = d.getInt('rescueLand') + 1
        d.putInt('rescueLand', n)
        if (n >= Math.max(1, num(RS.releaseOnLandTicks, 20))) release(p, v, 'You pull {v} out.')
      } else if (d.getInt('rescueLand') !== 0) d.putInt('rescueLand', 0)
    }
  }

  // ------------------------------------------------------------------ /stodd check
  let baseDiagnose = S.diagnose
  if (typeof baseDiagnose === 'function') {
    S.diagnose = function (player) {
      let out = baseDiagnose(player)
      try {
        let load = S.chromeLoad(player), d = S.data(player)
        let line = 'Chrome load ' + load + ' / short-circuit threshold ' + THRESHOLD
        if (SC.enabled === false) line += '   (short circuit off)'
        else if (!eligible(player)) line += '   (your origin never shorts out)'
        else line += load >= THRESHOLD ? '   -> water shorts you out' : '   -> safe in water'
        out.push(Text.gray(line))
        if (S.isShorted(player)) out.push(Text.aqua('Short circuit: ON for ' + Math.ceil(d.getInt('scLeft') / 20) + ' s more' + (d.contains('scStash') ? ', implants unplugged and waiting' : '')))
        out.push(Text.gray('Rescue: ' + (RS.enabled === false ? 'off' : (wouldSinkToo(player) ? 'you sink in water yourself, so rescue others from a boat or the shore' : 'you can swim in and grab a sinking player (right-click, empty hand)'))))
        if (shortEffect() == null) out.push(Text.yellow('?    the Short Circuit effect is not registered yet: restart the game once'))
      } catch (e) { out.push(Text.red('water check failed: ' + e)) }
      return out
    }
  }
})()
