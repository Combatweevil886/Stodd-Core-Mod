// priority: 355
// SUMMONING ITEMS IN CHESTS (STODD Core 3.10)
//   Everything that wakes a boss can now be found in naturally generated chests: the Sacred Charm (Vihitor and the
//   Pretender), the Drowned Finger (Ryomen-Gyo and the Drowned Prince), 3.11: the Promise Ring (the Ruined Sorcerer) and
//   rum (the Drunken Captain; shipwrecks hold it often), and the other mods' summoning items, keys and
//   boss-finding eyes (Meet Your Fight, Block Factory's Bosses, Mowzie's Cataclysm, EEEAB's Mobs, FD Bosses,
//   Threateningly Mobs, Terramity). An item whose mod is not installed is left out.
//   Each chest of the vanilla tables below gets one extra roll: summonLoot.chance of the ordinary ones hold one of them,
//   rareChance of the deep ones (strongholds, mansions, ancient cities, bastions, end cities); the chests of the
//   3.10 island landmarks (stodd:chests/isle_early, isle_mid, isle_late) hold the charm and finger more often still.
// Settings: summonLoot in 00_config.js (enabled, chance, rareChance). Changes apply on /reload (new chests only).
;(function () {
  let S = global.stodd
  let L = Object.assign({ enabled: true, chance: 0.05, rareChance: 0.12, islandChance: { early: 0.06, mid: 0.12, late: 0.2 } },
    (S && S.cfg && S.cfg.summonLoot) || {})
  if (L.enabled === false) return
  // [item, weight]: how often it is the one, when a chest holds one
  let OURS = [['stodd:sacred_charm', 3], ['stodd:drowned_finger', 3], ['stodd:promise_ring', 3], ['stodd:rum', 3]]
  let MODS = [
    ['meetyourfight:fossil_bait', 2], ['meetyourfight:haunted_bell', 2], ['meetyourfight:devils_ante', 2], ['meetyourfight:dusk_key', 1],
    ['block_factorys_bosses:ancient_trial_key', 2], ['block_factorys_bosses:underworld_arena_key', 2],
    ['mowzies_cataclysm:wrought_eye', 2], ['mowzies_cataclysm:sun_eye', 2], ['mowzies_cataclysm:frostmaw_eye', 2], ['mowzies_cataclysm:tongbi_eye', 2],
    ['eeeabsmobs:soul_summon_necklace', 1], ['eeeabsmobs:coreforge_ruins_eye', 2], ['eeeabsmobs:bloody_altar_eye', 2],
    ['fdbosses:eye_of_chesed', 2], ['fdbosses:eye_of_malkuth', 2], ['fdbosses:eye_of_geburah', 2],
    ['threateningly_mobs:normal_summon_stone', 3], ['threateningly_mobs:advanced_summon_stone', 2], ['threateningly_mobs:ultra_summon_stone', 1],
    ['threateningly_mobs:saint_summon_rune', 1], ['terramity:spire_key', 1]
  ]
  let COMMON = ['abandoned_mineshaft', 'simple_dungeon', 'desert_pyramid', 'jungle_temple', 'shipwreck_treasure', 'shipwreck_supply',
    'buried_treasure', 'pillager_outpost', 'ruined_portal', 'igloo_chest', 'underwater_ruin_big', 'underwater_ruin_small', 'nether_bridge']
  let RARE = ['stronghold_library', 'stronghold_corridor', 'stronghold_crossing', 'woodland_mansion', 'ancient_city', 'bastion_treasure',
    'bastion_other', 'end_city_treasure']
  function exists(id) { try { return !Item.of(id).isEmpty() } catch (e) { return false } }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d }
  S && (S.summonLootItems = function () { return OURS.concat(MODS).filter(e => exists(e[0])).map(e => e[0]) })

  ServerEvents.chestLootTables(event => {
    let items = OURS.concat(MODS).filter(e => exists(e[0]))
    if (items.length === 0) return
    let total = 0
    items.forEach(e => total += e[1])
    function add(id, chance, list) {
      list = list || items
      let w = 0
      list.forEach(e => w += e[1])
      chance = Math.max(0.001, Math.min(1, Number(chance) || 0))
      try {
        event.modify(id, table => table.addPool(pool => {
          pool.setUniformRolls(1, 1)
          if (chance < 1) pool.addEmpty(Math.max(1, Math.round(w * (1 - chance) / chance)))
          list.forEach(e => pool.addItem(Item.of(e[0]), e[1]))
        }))
      } catch (e) { console.warn('[STODD] summon loot ' + id + ': ' + e) }
    }
    COMMON.forEach(t => add('minecraft:' + t, L.chance))
    // 3.11: a sailor's chest without rum is no sailor's chest
    if (exists('stodd:rum')) ['shipwreck_supply', 'shipwreck_treasure', 'buried_treasure', 'village/village_fisher', 'village/village_tannery'].forEach(t => add('minecraft:' + t, num(L.rumChance, 0.35), [['stodd:rum', 1]]))
    RARE.forEach(t => add('minecraft:' + t, L.rareChance))
    // the island landmark chests already hold the charm and the finger; add the other mods' items there
    let mods = items.filter(e => String(e[0]).indexOf('stodd:') !== 0)
    if (mods.length > 0) {
      let ic = L.islandChance || {}
      add('stodd:isle_early', ic.early || 0.06, mods)
      add('stodd:isle_mid', ic.mid || 0.12, mods)
      add('stodd:isle_late', ic.late || 0.2, mods)
    }
    console.info('[STODD] summoning items in chests: ' + items.length + ' items, ' + (COMMON.length + RARE.length) + ' vanilla chest tables and the island landmarks')
  })
})()
