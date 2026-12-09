// STODD Core 4.0 - THE CYBERWARE USER: built for chrome.
//   * Max Load: Project: Edgerunner clamps the base capacity to 160-320, and its Max Load is
//       base x capacity tier x Epimorphic Skeleton x (1.3 + 0.1 x amplifier while Immunosuppression is on).
//     The origin's base is held at 320 and a hidden Immunosuppression of just the right strength lifts the Max Load to the
//     origin's target (cyberCapacity + originKits). Recomputed through Edgerunner's own CyberwareCapacityService.
//   * No cyberpsychosis, ever: every checkTicks the pressure, degradation, phase, manual symptoms and the Cyberpsychosis
//     effect are held at zero through Edgerunner's own CyberpsychosisRuntime.
//   * Extra Skeleton slots: /stodd chrome graft (holding a Skeleton implant, next to a Ripperdoc) writes it into
//     Edgerunner's installed components under a key of its own, so Edgerunner counts it (its Load, its power);
//     /stodd chrome ungraft <n> takes it out again, /stodd chrome shows all of it.
(function () {
  let S = global.stodd
  if (S == null || S.cfg == null) return
  let C = S.cfg
  let CO = C.cyberOrigin || {}
  if (CO.enabled === false) return

  let BASE_MAX = 320, BASE_MIN = 160, IMMUNO_ID = 'project_edgerunner:inmunosupresion', PSYCHO_ID = 'project_edgerunner:cyberpsychosis'
  let GRAFT_KEY = 'stodd_graft_skeleton_'

  function chromeOrigin(origin) { return origin != null && (CO.origins || ['cyberware_user']).indexOf(origin) >= 0 }
  S.isChromeOrigin = function (player) { try { return chromeOrigin(S.getOrigin(player)) } catch (e) { return false } }

  // Pure numbers (tested in stodd_dev/test/origins4_mock.js).
  // The amplifier Edgerunner needs to turn `stable` (its Max Load without Immunosuppression) into `target`; -1 = none needed.
  S.immunoAmplifier = function (target, stable) {
    target = Number(target) || 0; stable = Number(stable) || 0
    if (stable <= 0 || target <= stable * 1.0001) return -1
    let need = target / stable          // = 1.3 + 0.1 x amp
    let amp = Math.ceil((need - 1.3) / 0.1 - 1e-9)
    return Math.max(0, Math.min(255, amp))
  }

  // The base the capacity command is given: the boosted origins never ask Edgerunner for more than it takes.
  let totalTarget = S.cyberCapacityTarget
  S.cyberCapacityTotal = totalTarget
  if (CO.immunoBoost !== false && typeof totalTarget === 'function') {
    S.cyberCapacityTarget = function (player, origin) {
      let v = totalTarget(player, origin)
      if (v == null || !chromeOrigin(origin)) return v
      return Math.max(BASE_MIN, Math.min(BASE_MAX, v))
    }
  }

  let CapSvc = undefined, Psy = undefined, MEI = null, BuiltIn = null, RL = null
  function capSvc() { if (CapSvc === undefined) { try { CapSvc = Java.loadClass('com.edgerunner.cyberware.CyberwareCapacityService') } catch (e) { CapSvc = null } } return CapSvc }
  function psy() { if (Psy === undefined) { try { Psy = Java.loadClass('com.edgerunner.cyberpsychosis.CyberpsychosisRuntime') } catch (e) { Psy = null } } return Psy }
  function effectOf(id) {
    try {
      if (BuiltIn == null) { BuiltIn = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries'); RL = Java.loadClass('net.minecraft.resources.ResourceLocation') }
      let e = BuiltIn.MOB_EFFECT.get(new RL(id))
      return e
    } catch (e) { return null }
  }
  function sync(player) { try { Java.loadClass('com.edgerunner.cyberware.CyberwareSyncService').syncInstalledStateAndHud(player) } catch (e) { } }

  // Edgerunner's Max Load without Immunosuppression (base x tier x skeleton), read from its data after a recompute
  function stableCapacity(player) {
    let data = S.chromeData ? S.chromeData(player) : null
    if (data == null) return 0
    let v = Number(data.max_capacity_without_immuno)
    if (!(v > 0)) v = Number(data.max_capacity)
    return v > 0 ? v : 0
  }

  // Keep the hidden Immunosuppression at the strength the target needs (refreshed well before it runs out; milk and death
  // take it, the next check puts it back).
  S.applyChromeBoost = function (player, force) {
    if (CO.immunoBoost === false) return null
    let origin = S.getOrigin(player)
    if (!chromeOrigin(origin) || typeof totalTarget !== 'function') return null
    let target = totalTarget(player, origin)
    if (target == null) return null
    target += (Number(CO.bonus) || 0) + (Number(CO.bonusPerLevel) || 0) * (S.getLevel(player) - 1)
    let svc = capSvc()
    if (svc == null) return null
    let eff = effectOf(IMMUNO_ID)
    if (eff == null) return null
    try { svc.recomputeAndPersist(player) } catch (e) { }
    let stable = stableCapacity(player)
    let amp = S.immunoAmplifier(target, stable)
    let d = S.data(player)
    let cur = null
    try { cur = player.getEffect(eff) } catch (e) { }
    let ours = d.getInt('chromeAmp') - 1   // stored +1 so that 0 = none
    if (amp < 0) {
      if (cur != null && ours >= 0 && cur.getAmplifier() === ours) { try { player.removeEffect(eff) } catch (e) { } }
      d.putInt('chromeAmp', 0)
      return { target: target, stable: stable, amp: -1 }
    }
    let left = cur == null ? 0 : Number(cur.getDuration())
    if (force || cur == null || cur.getAmplifier() < amp || (cur.getAmplifier() === ours && left >= 0 && left < 600) || ours !== amp) {
      try {
        if (MEI == null) MEI = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
        if (cur != null && cur.getAmplifier() === ours && ours !== amp) player.removeEffect(eff)
        player.addEffect(new MEI(eff, 2400, amp, true, false, false))
        d.putInt('chromeAmp', amp + 1)
        svc.recomputeAndPersist(player)
        sync(player)
      } catch (e) { S.log('chrome boost ' + e) }
    }
    return { target: target, stable: stable, amp: amp }
  }

  // Cyberpsychosis held at zero
  S.holdChromeSane = function (player) {
    if (CO.noPsychosis === false || !S.isChromeOrigin(player)) return false
    let P = psy(), did = false
    if (P != null) {
      try { if (P.getDebugPressure(player) > 0) { P.debugSetPressure(player, 0); did = true } } catch (e) { }
      try { if (P.getDebugDegradation(player) > 0) { P.debugSetDegradation(player, 0); did = true } } catch (e) { }
      try { if (P.getDebugPhase(player) > 0) { P.debugSetPhase(player, 0); did = true } } catch (e) { }
      try { if (P.clearAllManualSymptoms(player) > 0) did = true } catch (e) { }
    }
    let ps = effectOf(PSYCHO_ID)
    if (ps != null) { try { if (player.hasEffect(ps)) { player.removeEffect(ps); did = true } } catch (e) { } }
    return did
  }

  // ------------------------------------------------------------------ grafts (extra Skeleton slots)
  let skeletonIds = null
  function isSkeleton(id) {
    try { return Item.of(id).hasTag('project_edgerunner:cyberware/skeleton') } catch (e) { }
    return /skeleton/.test(String(id))
  }
  function grafts(player) {
    try { return JSON.parse(String(S.data(player).getString('chromeGrafts') || '[]')) || [] } catch (e) { return [] }
  }
  function saveGrafts(player, list) { S.data(player).putString('chromeGrafts', JSON.stringify(list)) }
  function loadCost(id) {
    try { let c = global.getCyberwareInstallComponentConfig ? global.getCyberwareInstallComponentConfig(id) : null; if (c != null && Number(c.load_cost) > 0) return Math.floor(Number(c.load_cost)) } catch (e) { }
    return 3
  }
  function powerOf(id) {
    try { let c = global.getCyberwareInstallComponentConfig ? global.getCyberwareInstallComponentConfig(id) : null; if (c != null && c.palladium_power) return String(c.palladium_power) } catch (e) { }
    return null
  }
  // Writes every graft into Edgerunner's installed components (and its Load); returns how many were missing there.
  S.assertGrafts = function (player) {
    let list = grafts(player)
    if (list.length === 0) return 0
    let B = S.chromeBridge ? S.chromeBridge() : null
    if (B == null) return 0
    let data = S.chromeData(player)
    if (data == null) return 0
    if (data.installed_components == null || typeof data.installed_components !== 'object') data.installed_components = {}
    let missing = 0
    list.forEach((id, i) => {
      let k = GRAFT_KEY + (i + 1)
      if (data.installed_components[k] === id) return
      data.installed_components[k] = id
      data.current_load = (Number(data.current_load) || 0) + loadCost(id)
      missing++
    })
    if (missing > 0) {
      try {
        B.replaceCyberwareJson(player, JSON.stringify(data))
        list.forEach(id => { let pw = powerOf(id); if (pw) S.run(player.server, 'superpower add ' + pw + ' ' + player.username) })
        try { if (global.recomputeCyberwareCapacityNow) global.recomputeCyberwareCapacityNow(player) } catch (e) { }
        sync(player)
      } catch (e) { S.log('graft write ' + e) }
    }
    return missing
  }
  function nearRipperdoc(player) {
    if (CO.graftNeedsRipperdoc === false) return true
    let r = Number(CO.ripperdocRadius) || 6
    let x = Math.floor(player.getX()), y = Math.floor(player.getY()), z = Math.floor(player.getZ())
    let blocks = C.ripperdocBlocks || []
    for (let dx = -r; dx <= r; dx++) for (let dy = -2; dy <= 3; dy++) for (let dz = -r; dz <= r; dz++) {
      try { if (blocks.indexOf(String(player.level.getBlock(x + dx, y + dy, z + dz).id)) >= 0) return true } catch (e) { }
    }
    try {
      let re = C.ripperdocEntityPattern
      let found = false
      player.level.getEntitiesWithin(player.boundingBox.inflate(r)).forEach(e => {
        if (found || re == null) return
        let tid = String(e.type), prof = ''
        try { prof = String(e.getVillagerData().getProfession()) } catch (x) { }
        if (re.test(tid) || re.test(prof)) found = true
      })
      return found
    } catch (e) { }
    return false
  }
  function graftCmd(player) {
    if (!S.isChromeOrigin(player)) { player.tell(Text.red('Only a Cyberware User can take grafted Skeleton implants.')); return 0 }
    let stack = player.getMainHandItem()
    let id = stack.isEmpty() ? '' : String(stack.id)
    if (id === '' || !isSkeleton(id)) { player.tell(Text.red('Hold the Skeleton implant you want grafted.')); return 0 }
    if (!nearRipperdoc(player)) { player.tell(Text.red('Grafting needs a Ripperdoc within ' + (CO.ripperdocRadius || 6) + ' blocks.')); return 0 }
    let list = grafts(player)
    let max = Number(CO.extraSkeletonSlots) || 0
    if (list.length >= max) { player.tell(Text.red('Your frame holds no more grafts (' + max + ').')); return 0 }
    let B = S.chromeBridge ? S.chromeBridge() : null
    try { if (B != null && B.hasInstalledItem(player, id)) { player.tell(Text.red('That implant is already in you.')); return 0 } } catch (e) { }
    if (list.indexOf(id) >= 0) { player.tell(Text.red('That implant is already grafted.')); return 0 }
    stack.shrink(1)
    list.push(id)
    saveGrafts(player, list)
    S.assertGrafts(player)
    S.applyChromeBoost(player, true)
    player.tell(Text.aqua('[Cyberware] ').append(Text.white('Grafted ' + S.itemName(id) + ' into your frame (' + list.length + '/' + max + ').')))
    S.run(player.server, 'playsound project_edgerunner:ripperdoc_install player ' + player.username + ' ~ ~ ~ 1 1')
    return 1
  }
  function ungraftCmd(player, n) {
    let list = grafts(player)
    if (n < 1 || n > list.length) { player.tell(Text.red('No graft ' + n + '.')); return 0 }
    if (!nearRipperdoc(player)) { player.tell(Text.red('Removing a graft needs a Ripperdoc within ' + (CO.ripperdocRadius || 6) + ' blocks.')); return 0 }
    let id = list.splice(n - 1, 1)[0]
    let data = S.chromeData(player), B = S.chromeBridge ? S.chromeBridge() : null
    if (data != null && B != null) {
      let comps = data.installed_components || {}
      Object.keys(comps).forEach(k => { if (k.indexOf(GRAFT_KEY) === 0) delete comps[k] })
      data.current_load = Math.max(0, (Number(data.current_load) || 0) - loadCost(id))
      data.installed_components = comps
      try { B.replaceCyberwareJson(player, JSON.stringify(data)) } catch (e) { }
    }
    saveGrafts(player, list)
    S.assertGrafts(player)
    try { player.give(Item.of(id)) } catch (e) { }
    S.applyChromeBoost(player, true)
    sync(player)
    player.tell(Text.aqua('[Cyberware] ').append(Text.white('Took out ' + S.itemName(id) + '.')))
    return 1
  }
  function statusCmd(player) {
    let origin = S.getOrigin(player)
    player.tell(Text.aqua('---- Chrome ----'))
    if (!chromeOrigin(origin)) { player.tell(Text.gray('Not a Cyberware User: Edgerunner\'s own Max Load and cyberpsychosis apply.')); return 1 }
    let b = S.applyChromeBoost(player, false)
    if (b != null) player.tell(Text.gray('Max Load target ').append(Text.white(String(b.target))).append(Text.gray('   Edgerunner without boost ' + Math.round(b.stable) + '   boost ' + (b.amp < 0 ? 'none' : 'x' + (1.3 + 0.1 * b.amp).toFixed(1)))))
    else player.tell(Text.gray('Max Load boost: off (Project: Edgerunner missing, or cyberOrigin.immunoBoost false)'))
    player.tell(Text.gray('Cyberpsychosis: ').append(CO.noPsychosis === false ? Text.yellow('as Edgerunner has it') : Text.green('never')))
    let list = grafts(player)
    player.tell(Text.gray('Grafted Skeleton implants ' + list.length + '/' + (Number(CO.extraSkeletonSlots) || 0) + (list.length ? ': ' : '')).append(Text.white(list.map((id, i) => (i + 1) + '. ' + S.itemName(id)).join('  '))))
    return 1
  }

  PlayerEvents.tick(event => {
    let p = event.player
    let every = Math.max(1, Number(CO.checkTicks) || 20)
    if (p.age % every !== 7) return
    if (!S.isChromeOrigin(p)) return
    try { S.holdChromeSane(p) } catch (e) { }
    if (p.age % (every * 10) === 7) {
      try { S.applyChromeBoost(p, false) } catch (e) { S.log('chrome boost tick ' + e) }
      try { S.assertGrafts(p) } catch (e) { }
    }
  })
  PlayerEvents.respawned(event => { event.server.scheduleInTicks(20, () => { try { S.applyChromeBoost(event.player, true); S.assertGrafts(event.player) } catch (e) { } }) })
  PlayerEvents.loggedIn(event => { event.server.scheduleInTicks(80, () => { try { S.applyChromeBoost(event.player, true); S.assertGrafts(event.player) } catch (e) { } }) })

  let prevChanged = S.onOriginChanged
  S.onOriginChanged = function (player, origin, previous) {
    if (prevChanged) prevChanged(player, origin, previous)
    try {
      if (!chromeOrigin(origin)) {
        let eff = effectOf(IMMUNO_ID), ours = S.data(player).getInt('chromeAmp') - 1
        if (eff != null && ours >= 0) { let cur = player.getEffect(eff); if (cur != null && cur.getAmplifier() === ours) player.removeEffect(eff) }
        S.data(player).putInt('chromeAmp', 0)
      } else player.server.scheduleInTicks(60, () => { try { S.applyChromeBoost(player, true) } catch (e) { } })
    } catch (e) { }
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let IntArg = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
    let P = ctx => ctx.source.getPlayerOrException()
    event.register(Commands.literal('stodd').then(Commands.literal('chrome')
      .executes(ctx => statusCmd(P(ctx)))
      .then(Commands.literal('graft').executes(ctx => graftCmd(P(ctx))))
      .then(Commands.literal('ungraft').then(Commands.argument('n', IntArg.integer(1)).executes(ctx => ungraftCmd(P(ctx), IntArg.getInteger(ctx, 'n')))))))
  })
})()
