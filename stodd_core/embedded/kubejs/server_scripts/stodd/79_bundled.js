// priority: 330
// THE MODS BUILT IN (STODD Core 4.0)
//   STODD Chrome (the Project: Edgerunner implants) and Eureka: Smooth Sailing (the Eureka! Ships addon) were separate jars;
//   they are inside STODD Core now (stodd.core.bundle.Bundled). This script:
//   1. puts the rare implants (never assembled) in the deepest chests, and now and then a crafted endgame one;
//   2. gives the other scripts the implant ids: S.chromeImplants() (every one), S.chromeRare() (the rare ones) - the
//      origins' chest loot hands cyberware users more of them;
//   3. tells operators, when they join, about an old stodd_chrome / smoothsailing jar still in mods/ (delete it).
// Settings: chromeLoot in 00_config.js if present (enabled, rareChance, deepChance, lateIsleChance); else the defaults here.
;(function () {
  let S = global.stodd
  let IMPLANTS = ["stodd_chrome:synaptic_accelerator", "stodd_chrome:subdermal_plating", "stodd_chrome:grip_servos", "stodd_chrome:adrenal_pump", "stodd_chrome:lynx_tendons", "stodd_chrome:kerenzikov_reflex_core", "stodd_chrome:titan_dermal_weave", "stodd_chrome:monowire_grips", "stodd_chrome:second_heart", "stodd_chrome:overclocked_neocortex", "stodd_chrome:apex_sprint_actuators", "stodd_chrome:bone_lace_frame", "stodd_chrome:ocular_targeting_suite", "stodd_chrome:hydraulic_forearms", "stodd_chrome:optical_camo_weave", "stodd_chrome:gorilla_arms", "stodd_chrome:adamant_skeleton", "stodd_chrome:chronos_os", "stodd_chrome:blackwall_fragment", "stodd_chrome:leviathan_spine", "stodd_chrome:sea_king_heart"], RARE = ["stodd_chrome:blackwall_fragment", "stodd_chrome:leviathan_spine", "stodd_chrome:sea_king_heart"]   // @IMPLANTS@ (written by gen_chrome.py)
  let L = Object.assign({ enabled: true, rareChance: 0.025, endgameChance: 0.04, lateIsleChance: 0.05 },
    (S && S.cfg && S.cfg.chromeLoot) || {})
  function exists(id) { try { return !Item.of(id).isEmpty() } catch (e) { return false } }
  function have(list) { return list.filter(exists) }
  if (S) {
    S.chromeImplants = function () { return have(IMPLANTS) }
    S.chromeRare = function () { return have(RARE) }
  }

  // ------------------------------------------------------------------ chests
  // the deepest chests: a rare implant now and then, a crafted endgame one a little more often
  let DEEP = ['ancient_city', 'end_city_treasure', 'bastion_treasure', 'stronghold_corridor', 'stronghold_library', 'woodland_mansion']
  let ENDGAME = ['stodd_chrome:kerenzikov_reflex_core', 'stodd_chrome:titan_dermal_weave', 'stodd_chrome:monowire_grips', 'stodd_chrome:second_heart',
    'stodd_chrome:overclocked_neocortex', 'stodd_chrome:apex_sprint_actuators', 'stodd_chrome:gorilla_arms', 'stodd_chrome:adamant_skeleton',
    'stodd_chrome:chronos_os']
  ServerEvents.chestLootTables(event => {
    if (L.enabled === false) return
    let rare = have(RARE), end = have(ENDGAME)
    if (rare.length === 0 && end.length === 0) return   // Project: Edgerunner / Palladium not installed
    function add(id, chance, list) {
      if (list.length === 0) return
      chance = Math.max(0.001, Math.min(1, Number(chance) || 0))
      try {
        event.modify(id, table => table.addPool(pool => {
          pool.setUniformRolls(1, 1)
          if (chance < 1) pool.addEmpty(Math.max(1, Math.round(list.length * (1 - chance) / chance)))
          list.forEach(i => pool.addItem(Item.of(i), 1))
        }))
      } catch (e) { console.warn('[STODD] chrome loot ' + id + ': ' + e) }
    }
    DEEP.forEach(t => { add('minecraft:' + t, L.rareChance, rare); add('minecraft:' + t, L.endgameChance, end) })
    add('stodd:isle_late', L.lateIsleChance, rare)
    console.info('[STODD] chrome in chests: ' + rare.length + ' rare and ' + end.length + ' endgame implants, ' + DEEP.length + ' deep chest tables and the late island landmarks')
  })

  // ------------------------------------------------------------------ old separate jars
  let Bundled = null
  try { Bundled = Java.loadClass('stodd.core.bundle.Bundled') } catch (e) { Bundled = null }
  function leftovers() {
    let out = []
    try { let l = Bundled ? Bundled.leftovers() : null; if (l) for (let i = 0; i < l.size(); i++) out.push(String(l.get(i))) } catch (e) { }
    return out
  }
  ServerEvents.loaded(event => {
    let l = leftovers()
    if (l.length > 0) console.warn('[STODD] built into STODD Core since 4.0, delete from mods/: ' + l.join(', '))
  })
  PlayerEvents.loggedIn(event => {
    let p = event.player, l = leftovers()
    if (l.length === 0) return
    let op = false
    try { op = p.hasPermissions(2) } catch (e) { op = false }
    if (!op) return
    p.tell(Text.gold('[STODD Core] ').append(Text.yellow('Built in since 4.0 - delete from mods/: ' + l.join(', '))))
  })
})()
