// STODD Core 4.0 - ONE KEY LAYOUT FOR EVERY ORIGIN (client only).
// A player has one origin, and the rules keep Devil Fruit powers (True Prime Piece) and Cursed Energy (Jujutsu Craft) apart
// (a Swordsman or Marksman walks only one of the two paths), so their abilities share the same keys: nobody has to spend
// their first hours mapping buttons. Chrome (Project: Edgerunner, on Palladium's ability keys) can be worn next to either,
// so it gets keys of its own. Haki, which everyone may learn, too.
//
// Applied ONCE, the first time a world is joined with this layout (marker: config/stodd/keybinds.json). After that the
// controls are yours: change anything in Options > Controls and it stays. Delete that file (or set "apply" to true in it)
// to put the layout back. Only these mods' keys are touched; a key of theirs that sat on one of these keys is unbound.
//
//   R  Use skill / Use selected technique        Z  Move switch / Change technique
//   X  Fruit special / Main technique            C  Loadout switch / Switch 1st-2nd technique
//   V  Dash / Backstep                           B  Reverse cursed technique      N  Domain amplification
//   H  Use Haki      Y  Haki switch              J K U I  Cyberware abilities 1-4 (Palladium)
(function () {
  let VERSION = 1
  let LAYOUT = {
    'key.trueprimepiecetwo.useskill': 'r', 'key.jujutsucraft.key_start_technique': 'r',
    'key.trueprimepiecetwo.moveswitch': 'z', 'key.jujutsucraft.key_change_technique': 'z',
    'key.trueprimepiecetwo.fruitspecial': 'x', 'key.jujutsucraft.key_use_main_skill': 'x',
    'key.trueprimepiecetwo.loadoutswitch': 'c', 'key.jujutsucraft.key_switch_cursed_technique': 'c',
    'key.trueprimepiecetwo.dash': 'v', 'key.jujutsucraft.key_backstep': 'v',
    'key.jujutsucraft.key_reverse_cursed_technique': 'b',
    'key.jujutsucraft.key_domain_amplification': 'n',
    'key.trueprimepiecetwo.haki': 'h',
    'key.trueprimepiecetwo.hakiswitch': 'y',
    'key.palladium.ability_1': 'j', 'key.palladium.ability_2': 'k', 'key.palladium.ability_3': 'u', 'key.palladium.ability_4': 'i'
  }
  let MANAGED = /^key\.(trueprimepiecetwo|jujutsucraft|palladium|project_edgerunner|tpp_gears|simplyswords|malum)\./
  global.stoddKeyLayout = LAYOUT

  // Which mappings get which key, and which managed ones lose theirs (pure; tested in origins4_mock.js).
  // mappings: [{ name, key }] with key like 'key.keyboard.r'. Returns { set: {name: key}, unbind: [name] }.
  global.stoddKeyPlan = function (mappings) {
    let set = {}, unbind = [], used = {}
    let names = mappings.map(m => m.name)
    Object.keys(LAYOUT).forEach(n => { if (names.indexOf(n) >= 0) { set[n] = 'key.keyboard.' + LAYOUT[n]; used['key.keyboard.' + LAYOUT[n]] = true } })
    mappings.forEach(m => {
      if (set[m.name] != null) return
      if (MANAGED.test(m.name) && used[m.key]) unbind.push(m.name)
    })
    return { set: set, unbind: unbind }
  }

  function marker() { try { return JsonIO.read('config/stodd/keybinds.json') } catch (e) { return null } }
  function apply() {
    let Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    let InputConstants = Java.loadClass('com.mojang.blaze3d.platform.InputConstants')
    let KeyMapping = Java.loadClass('net.minecraft.client.KeyMapping')
    let mc = Minecraft.getInstance(), opts = mc.options
    let all = [], byName = {}
    opts.keyMappings.forEach(km => {
      let n = String(km.getName())
      byName[n] = km
      all.push({ name: n, key: String(km.saveString()) })
    })
    let plan = global.stoddKeyPlan(all)
    let changed = 0
    Object.keys(plan.set).forEach(n => { try { byName[n].setKey(InputConstants.getKey(plan.set[n])); changed++ } catch (e) { console.warn('[STODD] key ' + n + ': ' + e) } })
    plan.unbind.forEach(n => { try { byName[n].setKey(InputConstants.UNKNOWN); changed++ } catch (e) { } })
    KeyMapping.resetMapping()
    opts.save()
    return { changed: changed, unbound: plan.unbind.length }
  }

  ClientEvents.loggedIn(event => {
    try {
      let m = marker()
      if (m != null && m.apply !== true && Number(m.version) >= VERSION) return
      let r = apply()
      JsonIO.write('config/stodd/keybinds.json', { version: VERSION, apply: false, note: 'STODD Core set the shared key layout once. Delete this file or set apply to true to set it again.' })
      try {
        event.player.tell(Text.gold('[STODD] ').append(Text.white('Your power keys are set: R skill, Z switch, X special, C loadout, V dash, H Haki, J-K-U-I cyberware. Change them in Controls any time.')))
      } catch (e) { }
      console.info('[STODD] key layout applied: ' + r.changed + ' keys set, ' + r.unbound + ' unbound')
    } catch (e) { console.warn('[STODD] key layout: ' + e) }
  })
})()
