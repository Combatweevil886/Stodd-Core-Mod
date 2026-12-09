// STODD Core 4.0 - SPAWN KITS: off spawn each origin keeps only its own gear (cfg.spawnKits). The pack's starter kit hands
// everyone everything; for windowTicks after the first origin is chosen, items of another origin's power system are taken
// back. Choice roles (the Swordsman, the Marksman: rules 'path') keep only the BOOKS of the systems they may choose
// (no armour, no weapons). Jujutsu Craft's items are handled by its own purge (15_powers.js), which keeps the books for
// those roles too. Each origin is also handed its own book or guide once (give).
(function () {
  let S = global.stodd
  if (S == null || S.cfg == null) return
  let C = S.cfg
  let SK = C.spawnKits || {}
  if (SK.enabled === false) return

  function re(v) {
    if (v == null || v === '') return null
    if (v instanceof RegExp) return v
    if (typeof v === 'object' && v.$re != null) { try { return new RegExp(v.$re, v.i ? 'i' : '') } catch (e) { return null } }
    let s = String(v), m = s.match(/^\/(.*)\/([a-z]*)$/)
    try { return m ? new RegExp(m[1], m[2] || 'i') : new RegExp(s, 'i') } catch (e) { return null }
  }
  let BOOK = re(SK.book) || /(book|guide|encyclopedia|tome|scroll|manual|codex|journal)/
  let MATERIAL = re(C.jjk && C.jjk.keep) || /(_ore|_block|_planks|_log|_ingot|_nugget)$/

  function systemOfId(id) {
    let n = id.substring(0, id.indexOf(':'))
    let ns = SK.namespaces || {}
    let ks = Object.keys(ns)
    for (let i = 0; i < ks.length; i++) if ((ns[ks[i]] || []).indexOf(n) >= 0) return ks[i]
    return null
  }
  // What happens to one stack for an origin: 'keep' | 'remove'. Pure (tested in origins4_mock.js).
  S.kitVerdict = function (origin, id) {
    id = String(id)
    let sys = systemOfId(id)
    if (sys == null) return 'keep'
    let rule = SK[origin] || {}
    if ((rule.keep || []).indexOf(sys) >= 0) return 'keep'
    let path = id.substring(id.indexOf(':') + 1)
    if (MATERIAL.test(path)) return 'keep'
    if ((rule.books || []).indexOf(sys) >= 0 && BOOK.test(path)) return 'keep'
    return 'remove'
  }

  function gameTime(p) { try { return Number(p.level.getGameTime()) } catch (e) { return 0 } }
  function windowOpen(p) {
    try { let u = String(S.data(p).getString('kitUntil')); return u !== '' && gameTime(p) <= Number(u) } catch (e) { return false }
  }
  S.sweepSpawnKit = function (p) {
    let origin = S.getOrigin(p)
    if (origin == null) return 0
    try { if (p.isCreative()) return 0 } catch (e) { }
    let removed = 0
    try {
      let inv = p.getInventory()
      for (let i = 0; i < inv.getContainerSize(); i++) {
        let st = inv.getItem(i)
        if (st.isEmpty()) continue
        if (S.kitVerdict(origin, st.id) === 'remove') { inv.removeItemNoUpdate(i); removed++ }
      }
    } catch (e) { S.log('spawn kit sweep ' + e) }
    if (removed > 0) {
      let d = S.data(p)
      if (!d.getBoolean('kitTold')) {
        d.putBoolean('kitTold', true)
        p.tell(Text.gold('[Origin] ').append(Text.white('You set sail with your own gear only: what belongs to other paths was left on the dock.')))
      }
    }
    return removed
  }
  function giveOwn(p, origin) {
    let d = S.data(p)
    if (d.getBoolean('kitGiven')) return
    d.putBoolean('kitGiven', true)
    ;((SK[origin] || {}).give || []).forEach(id => {
      try {
        let has = false
        p.getInventory().items.forEach(st => { if (!st.isEmpty() && String(st.id) === id) has = true })
        if (!has) p.give(Item.of(id))
      } catch (e) { }
    })
  }

  let prevChanged = S.onOriginChanged
  S.onOriginChanged = function (player, origin, previous) {
    let first = false
    try { first = previous === '' && String(S.data(player).getString('kitUntil')) === '' } catch (e) { }
    if (first) S.data(player).putString('kitUntil', String(gameTime(player) + (Number(SK.windowTicks) || 1200)))
    if (prevChanged) prevChanged(player, origin, previous)
    if (first) {
      try { S.sweepSpawnKit(player) } catch (e) { }
      player.server.scheduleInTicks(20, () => { try { giveOwn(player, origin) } catch (e) { } })
    }
  }
  PlayerEvents.tick(event => {
    let p = event.player
    if (p.age % 20 !== 9) return
    if (windowOpen(p)) S.sweepSpawnKit(p)
  })
})()
