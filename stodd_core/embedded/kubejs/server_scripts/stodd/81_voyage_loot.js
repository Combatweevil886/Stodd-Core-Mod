// priority: 325
// VOYAGE LOOT (STODD Core 4.0.3): the further along the Grand Line, the better the finds.
//   Five kinds, picked from every item in the pack when the server starts and ranked:
//     charm   - curios trinkets (any item in a curios: slot tag; Artifacts, Relics, Nameless Trinkets...), by rarity
//     weapon  - swords, axes and the other melee weapons, by attack damage
//     armor   - armour pieces, by protection for their slot (and toughness)
//     spear   - spears, tridents, lances, halberds, glaives..., by attack damage
//     fruit   - Devil Fruits (the power system's fruit items, 06_discover.js); not for an origin that may never eat one
//   The level of the waters (68_island_levels.js: 0 at Dawn Island, 1 at Raftel) picks where in each ranking a find
//   comes from: near the start the bottom of it, by Raftel the top, with a little spread (and now and then a lucky find
//   from further on). Finds:
//     chests   - the first time a player opens a loot chest in the overworld (a Lootr chest: the first time for them), it
//                holds a find with voyageLoot.chests[0] chance at the start, rising to chests[1] by Raftel; from level
//                'second' a second, from 'third' a third (each with the same chance). They go into the open chest (or
//                the player's inventory when it is full).
//     bosses   - a boss a player kills drops 'bossFinds' finds from 'bossBonus' levels further on (chance 'bosses')
//     monsters - a hostile mob a player kills drops one now and then (monsters[0] at the start to monsters[1] by Raftel)
// Settings: voyageLoot in 00_config.js. /stodd voyage shows the pools and what this spot would give.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 81_voyage_loot.js disabled'); return }
  let C = S.cfg
  let V = Object.assign({ enabled: true, chests: [0.35, 0.85], second: 8, third: 15, bosses: 1.0, bossFinds: 2, bossBonus: 3,
    monsters: [0.005, 0.02], weights: { charm: 24, weapon: 24, armor: 24, spear: 10, fruit: 3 }, fruitLate: 15, maxAttack: 60, exclude: null },
    C.voyageLoot || {})
  let KINDS = ['charm', 'weapon', 'armor', 'spear', 'fruit']
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d }
  function re(v) {
    if (v == null || v === '') return null
    if (v instanceof RegExp) return v
    if (typeof v === 'object' && v.$re != null) { try { return new RegExp(v.$re, v.i ? 'i' : '') } catch (e) { return null } }
    let s = String(v), m = s.match(/^\/(.*)\/([a-z]*)$/)
    try { return m ? new RegExp(m[1], m[2] || 'i') : new RegExp(s, 'i') } catch (e) { return null }
  }
  let EXCLUDE = re(V.exclude)
  let SPEAR = /(spear|lance|halberd|glaive|pike|trident|javelin|naginata|partisan|yari|harpoon|guandao|bident)/
  let NOT_GEAR = /(spawn_egg|creative|debug|_template|smithing|_upgrade$|_shard$|_fragment$|_nugget$|_ingot$|_scrap$)/
  // charm mods without a curios tag on every item
  let CHARM_NS = { artifacts: 3, relics: 6, nameless_trinkets: 5, bhc: 2, charmofundying: 2, malum: 4, mythicupgrades: 3 }

  // ------------------------------------------------------------------ the pools (pure: tested by test/voyage_mock.js)
  // descs: [{ id, kind, score }] -> { charm: [ids from worst to best], ... }
  S.buildVoyagePools = function (descs) {
    let out = {}
    KINDS.forEach(k => { out[k] = [] })
    let seen = {}
    descs.forEach(d => {
      if (d == null || out[d.kind] == null || seen[d.id]) return
      if (EXCLUDE != null && EXCLUDE.test(d.id)) return
      seen[d.id] = 1
      out[d.kind].push(d)
    })
    KINDS.forEach(k => {
      out[k].sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      out[k] = out[k].map(d => d.id)
    })
    return out
  }
  // the weights of the kinds at progress t (0 = Dawn Island, 1 = Raftel), for a player who may (fruit) eat a fruit
  S.voyageWeights = function (t, fruit) {
    let w = V.weights || {}, out = {}
    KINDS.forEach(k => { out[k] = Math.max(0, num(w[k], 0)) })
    out.fruit = fruit ? out.fruit + (Math.max(out.fruit, num(V.fruitLate, 15)) - out.fruit) * Math.max(0, Math.min(1, t)) : 0
    return out
  }
  // one find from a ranked list at progress t: centred at t along the ranking, spread a fifth of it either way;
  // one in twelve from further on (a lucky find)
  S.pickRanked = function (list, t, rnd) {
    let n = list.length
    if (n === 0) return null
    if (n === 1) return list[0]
    t = Math.max(0, Math.min(1, t))
    if (rnd() < 1 / 12) t = Math.min(1, t + 0.2)
    let spread = Math.max(1.5, n * 0.2)
    let i = Math.round(t * (n - 1) + (rnd() + rnd() - 1) * spread)
    return list[Math.max(0, Math.min(n - 1, i))]
  }
  S.pickVoyage = function (pools, t, rnd, fruit) {
    let w = S.voyageWeights(t, fruit), total = 0
    KINDS.forEach(k => { if (pools[k].length === 0) w[k] = 0; total += w[k] })
    if (total <= 0) return null
    let r = rnd() * total
    for (let i = 0; i < KINDS.length; i++) {
      r -= w[KINDS[i]]
      if (r < 0) return { kind: KINDS[i], id: S.pickRanked(pools[KINDS[i]], t, rnd) }
    }
    return null
  }
  // how many finds a chest at progress t holds (0 - 3)
  S.voyageChestFinds = function (t, level, rnd) {
    let c = V.chests || [0.35, 0.85]
    let p = num(c[0], 0.35) + (num(c[1], 0.85) - num(c[0], 0.35)) * Math.max(0, Math.min(1, t))
    let n = 0
    if (rnd() < p) n++
    if (n > 0 && level != null && level >= num(V.second, 8) && rnd() < p) n++
    if (n > 1 && level != null && level >= num(V.third, 15) && rnd() < p) n++
    return n
  }

  // ------------------------------------------------------------------ the pack's items, described
  let BR = null, ArmorItem = null, DiggerItem = null, AxeItem = null, EquipmentSlot = null, Attributes = null, Operation = null
  try {
    BR = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
    ArmorItem = Java.loadClass('net.minecraft.world.item.ArmorItem')
    DiggerItem = Java.loadClass('net.minecraft.world.item.DiggerItem')
    AxeItem = Java.loadClass('net.minecraft.world.item.AxeItem')
    EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
    Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
    Operation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
  } catch (e) { console.warn('[STODD] voyage loot: ' + e) }
  let SLOT_BASE = { HEAD: 3, CHEST: 8, LEGS: 6, FEET: 3 }

  function attack(stack) {
    let sum = 0
    try {
      let it = stack.getAttributeModifiers(EquipmentSlot.MAINHAND).get(Attributes.ATTACK_DAMAGE).iterator()
      while (it.hasNext()) { let m = it.next(); if (String(m.getOperation()) === String(Operation.ADDITION)) sum += Number(m.getAmount()) }
    } catch (e) { }
    return sum
  }
  function curiosTagged(stack) {
    try {
      let l = stack.getTags().toList()
      for (let i = 0; i < l.size(); i++) if (String(l.get(i).location()).indexOf('curios:') === 0) return true
    } catch (e) { }
    return false
  }
  function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (Math.abs(h) % 1000) / 1000 }
  function describe(id, item, fruits) {
    let path = id.substring(id.indexOf(':') + 1), ns = id.substring(0, id.indexOf(':'))
    if (fruits[id]) return { id: id, kind: 'fruit', score: hash(id) }
    if (NOT_GEAR.test(path)) return null
    let stack = Item.of(id)
    if (stack.isEmpty()) return null
    if (Number(stack.getMaxStackSize()) !== 1) return null
    if (ArmorItem != null && item instanceof ArmorItem) {
      let def = Number(item.getDefense()), tough = Number(item.getToughness())
      if (def <= 0) return null
      let base = SLOT_BASE[String(item.getEquipmentSlot())] || 5
      return { id: id, kind: 'armor', score: 10 * def / base + 1.5 * tough + hash(id) * 0.01 }
    }
    let dmg = attack(stack)
    if (dmg >= 3 && dmg <= num(V.maxAttack, 60)) {
      if (DiggerItem != null && item instanceof DiggerItem && !(AxeItem != null && item instanceof AxeItem)) return null
      return { id: id, kind: SPEAR.test(path) ? 'spear' : 'weapon', score: dmg + hash(id) * 0.01 }
    }
    if (dmg > num(V.maxAttack, 60)) return null
    if (curiosTagged(stack) || CHARM_NS[ns] != null) {
      let rar = 0
      try { rar = Number(stack.getRarity().ordinal()) } catch (e) { }
      return { id: id, kind: 'charm', score: rar * 10 + (CHARM_NS[ns] || 1) + hash(id) }
    }
    return null
  }
  let POOLS = null
  function pools() {
    if (POOLS != null) return POOLS
    let descs = [], fruits = {}
    ;((S.systemItems && S.systemItems.fruit) || []).forEach(id => { fruits[String(id)] = 1 })
    try {
      let keys = BR.ITEM.keySet().toArray()
      for (let i = 0; i < keys.length; i++) {
        let id = String(keys[i])
        if (id.indexOf('stodd:') === 0 || id.indexOf('minecraft:air') === 0) continue
        try { let d = describe(id, BR.ITEM.get(keys[i]), fruits); if (d != null) descs.push(d) } catch (e) { }
      }
    } catch (e) { console.warn('[STODD] voyage loot: the item list could not be read - ' + e) }
    POOLS = S.buildVoyagePools(descs)
    console.info('[STODD] voyage loot: ' + KINDS.map(k => POOLS[k].length + ' ' + k + (POOLS[k].length === 1 ? '' : 's')).join(', '))
    return POOLS
  }
  S.voyagePools = pools

  function progressOf(x, z) { let t = S.routeProgress ? S.routeProgress(x, z) : null; return t == null ? 0 : Math.max(0, Math.min(1, Number(t))) }
  function levelOf(x, z) { let l = S.islandLevelXZ ? S.islandLevelXZ(x, z) : null; return l == null ? 1 : Number(l) }
  function mayEatFruit(p) {
    try { let r = C.rules && C.rules[S.getOrigin(p)]; return !(r && r.fruit === false) } catch (e) { return true }
  }
  function overworld(lv) { try { return String(lv.dimension).indexOf('minecraft:overworld') >= 0 } catch (e) { return false } }
  // an item of a power system the player's origin may never use (Jujutsu Craft's for a Swordsman...) is picked again
  function usable(p, id) {
    try {
      let sys = S.systemOfItem ? S.systemOfItem(id) : null
      if (sys == null) return true
      let r = C.rules && C.rules[S.getOrigin(p)]
      return !(r && r[sys] === false)
    } catch (e) { return true }
  }
  function finds(p, t, n) {
    let out = [], P = pools(), fruit = mayEatFruit(p)
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 6; k++) {
        let f = S.pickVoyage(P, t, Math.random, fruit)
        if (f != null && f.id != null && usable(p, f.id)) { out.push(f.id); break }
      }
    }
    return out
  }
  function names(ids) { return ids.map(id => S.itemName ? S.itemName(id) : id).join(', ') }

  // into the chest the player has open (the slots that are not the player's own), the rest to the player
  function intoChest(p, ids) {
    let left = ids.map(id => Item.of(id))
    try {
      let menu = p.containerMenu, inv = p.getInventory()
      if (menu != null && menu != p.inventoryMenu) {
        let slots = menu.slots
        for (let i = 0; i < slots.size() && left.length > 0; i++) {
          let s = slots.get(i)
          if (s.container == inv || s.hasItem() || !s.mayPlace(left[0])) continue
          s.set(left.shift())
        }
        menu.broadcastChanges()
      }
    } catch (e) { S.log('voyage loot chest: ' + e) }
    left.forEach(st => { try { p.give(st) } catch (e) { } })
  }

  if (V.enabled === false) { console.info('[STODD] voyage loot: off (voyageLoot.enabled = false)'); return }

  BlockEvents.rightClicked(event => {
    let p = event.player
    if (p == null || event.hand != 'MAIN_HAND') return
    try { if (p.isCreative() || p.isSpectator()) return } catch (e) { }
    if (!overworld(p.level)) return
    let block = event.block, id = String(block.id)
    let nbt = null
    try { nbt = block.getEntityData() } catch (e) { }
    if (nbt == null) return
    let table = ''
    try { table = String(nbt.getString('LootTable')) } catch (e) { }
    let lootr = id.indexOf('lootr:') === 0
    if (!lootr && (table === '' || table.indexOf('chests/') < 0)) return
    if (lootr) {
      let d = S.data(p), key = block.x + '|' + block.y + '|' + block.z, seen = []
      try { seen = JSON.parse(String(d.getString('voyageSeen') || '[]')) || [] } catch (e) { }
      if (seen.indexOf(key) >= 0) return
      seen.push(key)
      if (seen.length > 600) seen = seen.slice(seen.length - 600)
      d.putString('voyageSeen', JSON.stringify(seen))
    }
    let t = progressOf(block.x, block.z), level = levelOf(block.x, block.z)
    let n = S.voyageChestFinds(t, level, Math.random)
    if (n <= 0) return
    let ids = finds(p, t, n)
    if (ids.length === 0) return
    p.server.scheduleInTicks(2, () => {
      intoChest(p, ids)
      p.tell(Text.gold('[Voyage] ').append(Text.gray('Level ' + level + ' waters: ')).append(Text.aqua(names(ids))))
    })
  })

  EntityEvents.death(event => {
    let e = event.entity
    if (e == null || e.isPlayer() || !overworld(e.level)) return
    let p = S.responsiblePlayer(event.source)
    if (p == null) return
    let boss = false, monster = false
    try { boss = S.isBoss(e) } catch (x) { }
    try { monster = e.isMonster() } catch (x) { }
    if (!boss && !monster) return
    let x = Number(e.getX()), z = Number(e.getZ())
    let t = progressOf(x, z), n = 0
    if (boss) {
      t = Math.min(1, t + num(V.bossBonus, 3) / 19)
      if (Math.random() < num(V.bosses, 1)) n = Math.max(1, Math.floor(num(V.bossFinds, 2)))
    } else {
      let m = V.monsters || [0.005, 0.02]
      if (Math.random() < num(m[0], 0.005) + (num(m[1], 0.02) - num(m[0], 0.005)) * t) n = 1
    }
    if (n === 0) return
    let ids = finds(p, t, n)
    ids.forEach(id => {
      try {
        let it = e.level.createEntity('minecraft:item')
        it.setItem(Item.of(id))
        it.setPosition(x, Number(e.getY()) + 0.5, z)
        it.spawn()
      } catch (x2) { try { p.give(Item.of(id)) } catch (x3) { } }
    })
    if (boss && ids.length > 0) p.tell(Text.gold('[Voyage] ').append(Text.gray('The fallen boss leaves: ')).append(Text.aqua(names(ids))))
  })

  ServerEvents.commandRegistry(event => {
    let { commands: Commands } = event
    event.register(Commands.literal('stodd').then(Commands.literal('voyage').requires(src => src.hasPermission(2)).executes(ctx => {
      let src = ctx.source, P = pools()
      src.sendSystemMessage(Text.gold('[Voyage loot] ').append(Text.white(KINDS.map(k => P[k].length + ' ' + k).join(', '))))
      KINDS.forEach(k => {
        let l = P[k]
        if (l.length === 0) return
        src.sendSystemMessage(Text.gray(k + ': ' + l.slice(0, 3).join(', ') + (l.length > 6 ? ' ... ' : ', ') + l.slice(Math.max(3, l.length - 3)).join(', ')))
      })
      let pl = null
      try { pl = src.getPlayer() } catch (e) { }
      if (pl != null) {
        let t = progressOf(Number(pl.getX()), Number(pl.getZ()))
        src.sendSystemMessage(Text.gray('Here (level ' + levelOf(Number(pl.getX()), Number(pl.getZ())) + ', ' + Math.round(t * 100) + '% of the way): ' + names(finds(pl, t, 5))))
      }
      return 1
    })))
  })
})()
