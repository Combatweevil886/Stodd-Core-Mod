// STODD Core 4.0 - ORIGIN LUCK: as Devil Fruit users find fruits (Java FruitLuck), Cyberware Users find chrome, Sorcerers
// cursed objects and Dark Magicians dark magic (cfg.originLuck). A loot chest they are the first to open (a Lootr chest:
// the first time for them) holds one more such item now and then, and so do the hostile mobs and bosses they kill.
(function () {
  let S = global.stodd
  if (S == null || S.cfg == null) return
  let C = S.cfg
  let OL = C.originLuck || {}
  if (OL.enabled === false) return

  // '/re/flags' (the .toml-friendly form) or a RegExp
  function re(v) {
    if (v == null || v === '') return null
    if (v instanceof RegExp) return v
    if (typeof v === 'object' && v.$re != null) { try { return new RegExp(v.$re, v.i ? 'i' : '') } catch (e) { return null } }
    let s = String(v), m = s.match(/^\/(.*)\/([a-z]*)$/)
    try { return m ? new RegExp(m[1], m[2] || 'i') : new RegExp(s, 'i') } catch (e) { return null }
  }
  function kinds() { return Object.keys(OL).filter(k => OL[k] != null && typeof OL[k] === 'object' && Array.isArray(OL[k].origins)) }
  S.luckKindOf = function (origin) {
    let ks = kinds()
    for (let i = 0; i < ks.length; i++) if (OL[ks[i]].origins.indexOf(origin) >= 0) return ks[i]
    return null
  }

  // Pools from every registered item id (built once; tested in origins4_mock.js with a list)
  S.buildLuckPools = function (ids, k) {
    let L = OL[k], ns = L.namespaces || [], ex = re(L.exclude), com = re(L.common), rar = re(L.rare)
    let common = [], rare = []
    ids.forEach(id => {
      id = String(id)
      let i = id.indexOf(':'), n = id.substring(0, i), path = id.substring(i + 1)
      if (ns.indexOf(n) < 0) return
      if (ex != null && ex.test(path)) return
      if (/spawn_egg|creative/.test(path)) return
      if (com != null && com.test(path)) common.push(id)
      else if (rar != null && rar.test(path)) rare.push(id)
    })
    ;(L.items || []).forEach(id => { if (ids.indexOf(String(id)) >= 0 && common.indexOf(String(id)) < 0) common.push(String(id)) })
    return { common: common, rare: rare }
  }
  let pools = {}
  function allIds() {
    let out = []
    try {
      let BR = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
      BR.ITEM.keySet().forEach(k => out.push(String(k)))
    } catch (e) { }
    return out
  }
  function poolOf(k) {
    if (pools[k] == null) {
      pools[k] = S.buildLuckPools(allIds(), k)
      console.info('[STODD] origin luck ' + k + ': ' + pools[k].common.length + ' common, ' + pools[k].rare.length + ' rare items')
    }
    return pools[k]
  }
  S.pickLuck = function (k, rnd, pool) {
    let p = pool || poolOf(k), L = OL[k]
    let rareFirst = rnd() < (Number(L.rareShare) || 0)
    let list = rareFirst && p.rare.length > 0 ? p.rare : (p.common.length > 0 ? p.common : p.rare)
    if (list.length === 0) return null
    return list[Math.floor(rnd() * list.length) % list.length]
  }
  function give(player, id, where) {
    try {
      player.give(Item.of(id))
      player.tell(Text.gold('[Luck] ').append(Text.white('Something calls to you ' + where + ': ')).append(Text.aqua(S.itemName ? S.itemName(id) : id)))
    } catch (e) { S.log('origin luck give ' + e) }
  }
  function kindFor(player) {
    try { if (player.isCreative() || player.isSpectator()) return null } catch (e) { }
    return S.luckKindOf(S.getOrigin(player))
  }

  // Chests: a block entity with a LootTable still in it is opened for the first time (vanilla); a Lootr chest once per
  // player and position.
  BlockEvents.rightClicked(event => {
    let p = event.player
    if (p == null || event.hand != 'MAIN_HAND') return
    let k = kindFor(p)
    if (k == null) return
    let block = event.block, id = String(block.id)
    let nbt = null
    try { nbt = block.getEntityData() } catch (e) { }
    if (nbt == null) return
    let table = ''
    try { table = String(nbt.getString('LootTable')) } catch (e) { }
    let lootr = id.indexOf('lootr:') === 0
    if (table === '' && !lootr) return
    if (table !== '' && table.indexOf('chests/') < 0 && !lootr) return
    let d = S.data(p)
    if (lootr) {
      let key = String(p.level.dimension) + '|' + block.x + '|' + block.y + '|' + block.z
      let seen = []
      try { seen = JSON.parse(String(d.getString('luckSeen') || '[]')) || [] } catch (e) { }
      if (seen.indexOf(key) >= 0) return
      seen.push(key)
      if (seen.length > 400) seen = seen.slice(seen.length - 400)
      d.putString('luckSeen', JSON.stringify(seen))
    }
    if (Math.random() >= (Number(OL[k].chests) || 0)) return
    let pick = S.pickLuck(k, Math.random)
    if (pick != null) p.server.scheduleInTicks(2, () => give(p, pick, 'in the chest'))
  })

  // Kills
  EntityEvents.death(event => {
    let e = event.entity
    if (e == null || e.isPlayer()) return
    let src = event.source, p = null
    try { p = src.player } catch (x) { }
    if (p == null) { try { let a = src.actual; if (a != null && a.isPlayer()) p = a } catch (x) { } }
    if (p == null) return
    let k = kindFor(p)
    if (k == null) return
    let boss = false
    try { boss = e.getMaxHealth() >= (Number(C.bossMinHealth) || 250) || String(e.persistentData.getString('stodd_boss_id')) !== '' } catch (x) { }
    let monster = false
    try { monster = e.isMonster() } catch (x) { }
    let chance = boss ? Number(OL[k].bosses) || 0 : (monster ? Number(OL[k].monsters) || 0 : 0)
    if (chance <= 0 || Math.random() >= chance) return
    let pick = S.pickLuck(k, Math.random)
    if (pick != null) give(p, pick, boss ? 'from the fallen boss' : 'from the fallen')
  })
})()
