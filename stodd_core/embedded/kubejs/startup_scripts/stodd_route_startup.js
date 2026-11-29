// priority: 90
// STODD Core 3.8 - THE ROUTE TO LAUGH TALE: the Poneglyphs, the Road Poneglyphs, the altar of Laugh Tale and the One Piece.
//   stodd:poneglyph        the stones on Poneglyph islands (server_scripts/stodd/62_poneglyphs.js): read one and it names one
//                          of the four Road Poneglyphs and sets your Log Pose on its island
//   stodd:road_poneglyph   the four Road Poneglyphs: read all four and the fog round Laugh Tale lets you through
//   stodd:laugh_tale_altar the 3.8.0 altar (kept so older worlds keep their block)
//   stodd:one_piece_chest  the unbreakable chest at the centre of Laugh Tale that holds the One Piece (63_laugh_tale.js)
//   stodd:one_piece        The One Piece: its first user (one per world) becomes King of the Pirates
// Models, blockstates and textures: kubejs/assets/stodd (installed by the STODD Core jar). Every optional builder call is
// guarded, so an older KubeJS that lacks one still registers the rest.
StartupEvents.registry('block', event => {
  // ---- the Poneglyph: dark blue-black stone carved with red-brown glyphs
  let p = event.create('stodd:poneglyph')
  try { p.displayName('Poneglyph') } catch (err) { }
  try { p.soundType('stone') } catch (err) { }
  try { p.unbreakable() } catch (err) { try { p.hardness(-1); p.resistance(3600000) } catch (err2) { } }
  // KubeJS writes a plain cube of its own at stodd:block/poneglyph; the carved models live under their own names
  try { p.textureAll('stodd:block/poneglyph_side') } catch (err) { }
  try { p.model('stodd:block/poneglyph_block') } catch (err) { }
  try { p.noDrops() } catch (err) { }
  try { p.tagBlock('minecraft:wither_immune'); p.tagBlock('minecraft:dragon_immune'); p.tagBlock('minecraft:features_cannot_replace') } catch (err) { }
  try { p.item(i => { try { i.rarity('rare') } catch (e) { } }) } catch (err) { }

  // ---- the Road Poneglyph: the same stone in deep red
  let r = event.create('stodd:road_poneglyph')
  try { r.displayName('Road Poneglyph') } catch (err) { }
  try { r.soundType('stone') } catch (err) { }
  try { r.unbreakable() } catch (err) { try { r.hardness(-1); r.resistance(3600000) } catch (err2) { } }
  try { r.textureAll('stodd:block/road_poneglyph_side') } catch (err) { }
  try { r.model('stodd:block/road_poneglyph_block') } catch (err) { }
  try { r.noDrops() } catch (err) { }
  try { r.tagBlock('minecraft:wither_immune'); r.tagBlock('minecraft:dragon_immune'); r.tagBlock('minecraft:features_cannot_replace') } catch (err) { }
  try { r.item(i => { try { i.rarity('epic') } catch (e) { } }) } catch (err) { }

  // ---- the altar of Laugh Tale: old stone and gold, a small treasure box on top
  let a = event.create('stodd:laugh_tale_altar')
  try { a.displayName('Altar of Laugh Tale') } catch (err) { }
  try { a.soundType('stone') } catch (err) { }
  try { a.unbreakable() } catch (err) { try { a.hardness(-1); a.resistance(3600000) } catch (err2) { } }
  try { a.lightLevel(0.8) } catch (err) { }
  try { a.notSolid() } catch (err) { }
  try { a.renderType('cutout') } catch (err) { }
  try { a.box(1, 0, 1, 15, 16, 15, true) } catch (err) { }
  try { a.textureAll('stodd:block/laugh_tale_altar_side') } catch (err) { }
  try { a.model('stodd:block/laugh_tale_altar_shape') } catch (err) { }
  try { a.noDrops() } catch (err) { }
  try { a.tagBlock('minecraft:wither_immune'); a.tagBlock('minecraft:dragon_immune'); a.tagBlock('minecraft:features_cannot_replace') } catch (err) { }
  try { a.item(i => { try { i.rarity('epic') } catch (e) { } }) } catch (err) { }

  // ---- 3.8.1: the chest of the One Piece, at the centre of Laugh Tale. Unbreakable, blast-proof, immovable; opening it
  // shows its contents (63_laugh_tale.js keeps them with the world, so hoppers and pickers cannot reach them)
  let c = event.create('stodd:one_piece_chest')
  try { c.displayName('Chest of the One Piece') } catch (err) { }
  try { c.soundType('wood') } catch (err) { }
  try { c.unbreakable() } catch (err) { try { c.hardness(-1); c.resistance(3600000) } catch (err2) { } }
  try { c.lightLevel(0.5) } catch (err) { }
  try { c.notSolid() } catch (err) { }
  try { c.renderType('cutout') } catch (err) { }
  try { c.box(1, 0, 1, 15, 14, 15, true) } catch (err) { }
  try { c.textureAll('stodd:block/one_piece_chest_side') } catch (err) { }
  try { c.model('stodd:block/one_piece_chest_shape') } catch (err) { }
  try { c.noDrops() } catch (err) { }
  try { c.tagBlock('minecraft:wither_immune'); c.tagBlock('minecraft:dragon_immune'); c.tagBlock('minecraft:features_cannot_replace') } catch (err) { }
  try { c.tagBlock('carryon:block_blacklist') } catch (err) { }
  try { c.item(i => { try { i.rarity('epic') } catch (e) { } }) } catch (err) { }
})

StartupEvents.registry('item', event => {
  let b = event.create('stodd:one_piece')
  try { b.displayName('The One Piece') } catch (err) { }
  try { b.texture('stodd:item/one_piece') } catch (err) { }
  try { b.rarity('epic') } catch (err) { }
  try { b.glow(true) } catch (err) { }
  try { b.maxStackSize(1) } catch (err) { }
  try { b.fireResistant(true) } catch (err) { }
  try { b.tooltip(Text.gold('The treasure that rested at the end of the Grand Line.')) } catch (err) { }
  try { b.tooltip(Text.yellow('Whoever claims it will not be the same. Only one ever may.')) } catch (err) { }
})

// STODD Core 3.8.5 - the Crown of the Pirate King: given to the King of the Pirates when the One Piece crowns them
// (server_scripts/stodd/63_laugh_tale.js). A helmet with absurd defence: 30 armour and 20 toughness of its own, full
// knockback resistance, and on top of that +30 armour, +10 toughness and +40 max health (20 hearts). AttributeFix lifts the
// vanilla caps. It answers only to a King: anyone else who puts it on has it slip off. Its worn texture:
// assets/stodd/textures/models/armor/pirate_king_layer_1.png (STODD Core jar).
StartupEvents.registry('item', event => {
  let c = null
  try { c = event.create('stodd:pirate_king_crown', 'helmet') } catch (err) { console.warn('[STODD] Crown of the Pirate King: ' + err); return }
  try { c.tier('netherite') } catch (err) { }
  try {
    c.modifyTier(t => {
      t.setName('stodd:pirate_king')
      t.setSlotProtections([6, 12, 16, 30])     // feet, legs, chest, head: only the head counts for a helmet
      t.setToughness(20)
      t.setKnockbackResistance(1.0)
      t.setEnchantmentValue(30)
      t.setDurabilityMultiplier(200)
      try { t.setRepairIngredient('minecraft:gold_block') } catch (e) { }
      try { t.setEquipSound('minecraft:item.armor.equip_gold') } catch (e) { }
    })
  } catch (err) { console.warn('[STODD] Crown of the Pirate King tier: ' + err) }
  try { c.modifyAttribute('minecraft:generic.armor', 'stodd_crown_armor', 30, 'addition') } catch (err) { }
  try { c.modifyAttribute('minecraft:generic.armor_toughness', 'stodd_crown_toughness', 10, 'addition') } catch (err) { }
  try { c.modifyAttribute('minecraft:generic.max_health', 'stodd_crown_health', 40, 'addition') } catch (err) { }
  try { c.displayName('Crown of the Pirate King') } catch (err) { }
  try { c.texture('stodd:item/pirate_king_crown') } catch (err) { }
  try { c.rarity('epic') } catch (err) { }
  try { c.glow(true) } catch (err) { }
  try { c.fireResistant(true) } catch (err) { }
  try { c.unstackable() } catch (err) { }
  try { c.tooltip(Text.gold('Worn by the one the One Piece chose.')) } catch (err) { }
  try { c.tooltip(Text.gray('It answers only to the King of the Pirates.')) } catch (err) { }
})
