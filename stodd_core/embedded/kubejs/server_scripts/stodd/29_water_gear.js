// STODD Core 4.0 - WATER WEAKNESS GEAR: Devil Fruit users (the origin, or anyone who ate a fruit) and heavy chrome
// (shortCircuit.loadThreshold Load or a Cyberware User) cannot use gear that walks on water or otherwise works round their
// weakness (cfg.waterGear): such items come out of their Curios slots (and cannot be put back), boots with Frost Walker or
// Depth Strider come off, and Water Breathing, Conduit Power and Dolphin's Grace end while they are in water.
(function () {
  let S = global.stodd
  if (S == null || S.cfg == null) return
  let C = S.cfg
  let WG = C.waterGear || {}
  if (WG.enabled === false) return

  function re(v) {
    if (v == null || v === '') return null
    if (v instanceof RegExp) return v
    if (typeof v === 'object' && v.$re != null) { try { return new RegExp(v.$re, v.i ? 'i' : '') } catch (e) { return null } }
    let s = String(v), m = s.match(/^\/(.*)\/([a-z]*)$/)
    try { return m ? new RegExp(m[1], m[2] || 'i') : new RegExp(s, 'i') } catch (e) { return null }
  }
  let PAT = re(WG.pattern)
  S.isWaterDodgeItem = function (id) {
    id = String(id)
    if ((WG.items || []).indexOf(id) >= 0) return true
    let path = id.substring(id.indexOf(':') + 1)
    return PAT != null && PAT.test(path)
  }

  // Who carries the weakness
  S.hasWaterWeakness = function (p) {
    try { if (p.isCreative() || p.isSpectator()) return false } catch (e) { }
    let origin = S.getOrigin(p)
    if (origin === 'devil_fruit_user') return true
    if (S.isChromeOrigin && S.isChromeOrigin(p)) return true
    try { if (S.heldPower && S.heldPower(p, 'fruit') != null) return true } catch (e) { }
    let th = Number((C.shortCircuit || {}).loadThreshold) || 200
    try { if (S.chromeLoad && S.chromeLoad(p) >= th) return true } catch (e) { }
    return false
  }

  let CuriosApi = null
  try { CuriosApi = Java.loadClass('top.theillusivec4.curios.api.CuriosApi') } catch (e) { }
  function hasEnchant(stack, ids) {
    try {
      let tag = stack.getNbt ? stack.getNbt() : stack.getTag()
      if (tag == null) return false
      let list = tag.getList('Enchantments', 10)
      for (let i = 0; i < list.size(); i++) if (ids.indexOf(String(list.getCompound(i).getString('id'))) >= 0) return true
    } catch (e) { }
    return false
  }
  function stash(p, stack) {
    try { if (!p.getInventory().add(stack)) p.drop(stack, false) } catch (e) { try { p.drop(stack, false) } catch (x) { } }
  }
  function tell(p, msg) {
    try { p.setStatusMessage(Text.red(msg)) } catch (e) { }
  }

  S.sweepWaterGear = function (p) {
    let removed = 0
    // Curios
    if (CuriosApi != null) {
      try {
        let inv = CuriosApi.getCuriosInventory(p).resolve().orElse(null)
        if (inv != null) {
          let h = inv.getEquippedCurios()
          for (let i = 0; i < h.getSlots(); i++) {
            let st = h.getStackInSlot(i)
            if (st.isEmpty() || !S.isWaterDodgeItem(st.id)) continue
            let off = st.copy()
            h.setStackInSlot(i, Item.empty)
            stash(p, off)
            removed++
          }
        }
      } catch (e) { S.log('water gear curios ' + e) }
    }
    // armour: listed items, and boots enchanted to walk on or speed through water
    try {
      let inv = p.getInventory()
      for (let i = 36; i <= 39; i++) {
        let st = inv.getItem(i)
        if (st.isEmpty()) continue
        if (S.isWaterDodgeItem(st.id) || (i === 36 && hasEnchant(st, WG.enchantments || []))) {
          let off = inv.removeItemNoUpdate(i)
          stash(p, off)
          removed++
        }
      }
    } catch (e) { S.log('water gear armour ' + e) }
    if (removed > 0) tell(p, 'The sea\'s curse will not be cheated: that gear will not work for you.')
    // effects, only in water
    try {
      if (p.isInWaterOrBubble()) (WG.effects || []).forEach(id => { try { S.run(p.server, 'effect clear ' + p.username + ' ' + id) } catch (e) { } })
    } catch (e) { }
    return removed
  }

  PlayerEvents.tick(event => {
    let p = event.player
    if (p.age % Math.max(1, Number(WG.sweepTicks) || 40) !== 11) return
    if (!S.hasWaterWeakness(p)) return
    S.sweepWaterGear(p)
  })
})()
