// priority: 100
// STODD COMPAT - startup: item registration and Forge event hooks.
// Heavy logic lives in server_scripts/stodd/*.js (reloadable with /reload); these hooks only forward.

// ------------------------------------------------------------------ Items
StartupEvents.registry('item', event => {
  event.create('stodd:downgrade_smithing_template')
    .displayName('Downgrade Smithing Template')
    .texture('stodd:item/downgrade_smithing_template')
    .rarity('uncommon')
    .maxStackSize(64)
})

// ------------------------------------------------- Vihitor the Strongest (server_scripts/stodd/56_vihitor.js)
// The Sacred Charm wakes him at the Pedestal of the Strongest; the Temple Seal is the secret floor over his arena.
// Models and textures are in the STODD Core jar (assets/stodd). Every optional builder call is guarded, so an older
// KubeJS that lacks one still registers the rest.
StartupEvents.registry('item', event => {
  let b = event.create('stodd:sacred_charm')
  try { b.displayName('Sacred Charm') } catch (err) { }
  try { b.texture('stodd:item/sacred_charm') } catch (err) { }
  try { b.rarity('epic') } catch (err) { }
  try { b.glow(true) } catch (err) { }
  try { b.maxStackSize(16) } catch (err) { }
  try { b.fireResistant(true) } catch (err) { }
  try { b.tooltip(Text.gold('Offer it at the Pedestal of the Strongest to wake Vihitor (or the Pretender).')) } catch (err) { }
  try { b.tooltip(Text.gray('Hold it and it hums toward the nearest Sacred Temple (a Road Poneglyph island).')) } catch (err) { }
})
StartupEvents.registry('block', event => {
  let p = event.create('stodd:vihitor_pedestal')
  try { p.displayName('Pedestal of the Strongest') } catch (err) { }
  try { p.soundType('stone') } catch (err) { }
  try { p.unbreakable() } catch (err) { try { p.hardness(-1); p.resistance(3600000) } catch (err2) { } }
  try { p.lightLevel(0.6) } catch (err) { }
  try { p.notSolid() } catch (err) { }
  try { p.renderType('cutout') } catch (err) { }
  try { p.box(1, 0, 1, 15, 16, 15, true) } catch (err) { }
  // the model lives under its own name: KubeJS writes a plain cube of its own at stodd:block/vihitor_pedestal (the jar also
  // installs kubejs/assets/stodd/models/block/vihitor_pedestal.json, which KubeJS uses instead of generating one)
  try { p.textureAll('stodd:block/vihitor_pedestal') } catch (err) { }
  try { p.model('stodd:block/vihitor_pedestal_shape') } catch (err) { }
  try { p.noDrops() } catch (err) { }
  try { p.tagBlock('minecraft:wither_immune'); p.tagBlock('minecraft:dragon_immune') } catch (err) { }
  try { p.item(i => { try { i.rarity('epic') } catch (e) { } }) } catch (err) { }

  let s = event.create('stodd:temple_seal')
  try { s.displayName('Temple Seal') } catch (err) { }
  try { s.soundType('stone') } catch (err) { }
  try { s.unbreakable() } catch (err) { try { s.hardness(-1); s.resistance(3600000) } catch (err2) { } }
  try { s.textureAll('stodd:block/temple_seal') } catch (err) { }
  try { s.model('stodd:block/temple_seal_block') } catch (err) { }
  try { s.noDrops() } catch (err) { }
  try { s.tagBlock('minecraft:wither_immune'); s.tagBlock('minecraft:dragon_immune'); s.tagBlock('minecraft:features_cannot_replace') } catch (err) { }
})

// ------------------------------------------------- Ryomen-Gyo the Drowned King (server_scripts/stodd/57_ryomengyo.js)
// The Drowned Finger wakes him at the Drowned Altar; the Shrine Seal is the secret floor over his arena. Models and
// textures are in the STODD Core jar (assets/stodd) and its KubeJS assets.
StartupEvents.registry('item', event => {
  let b = event.create('stodd:drowned_finger')
  try { b.displayName('Drowned Finger') } catch (err) { }
  try { b.texture('stodd:item/drowned_finger') } catch (err) { }
  try { b.rarity('epic') } catch (err) { }
  try { b.glow(true) } catch (err) { }
  try { b.maxStackSize(16) } catch (err) { }
  try { b.fireResistant(true) } catch (err) { }
  try { b.tooltip(Text.darkAqua('Offer it at a Drowned Altar to wake Ryomen-Gyo (the Drowned King or the Drowned Prince).')) } catch (err) { }
  try { b.tooltip(Text.gray('Hold it and it twitches toward the nearest Drowned Shrine (a Road Poneglyph island).')) } catch (err) { }
})
StartupEvents.registry('block', event => {
  let p = event.create('stodd:drowned_altar')
  try { p.displayName('Drowned Altar') } catch (err) { }
  try { p.soundType('stone') } catch (err) { }
  try { p.unbreakable() } catch (err) { try { p.hardness(-1); p.resistance(3600000) } catch (err2) { } }
  try { p.lightLevel(0.5) } catch (err) { }
  try { p.notSolid() } catch (err) { }
  try { p.renderType('cutout') } catch (err) { }
  try { p.box(1, 0, 1, 15, 15, 15, true) } catch (err) { }
  try { p.textureAll('stodd:block/drowned_altar_side') } catch (err) { }
  try { p.model('stodd:block/drowned_altar_shape') } catch (err) { }
  try { p.noDrops() } catch (err) { }
  try { p.tagBlock('minecraft:wither_immune'); p.tagBlock('minecraft:dragon_immune') } catch (err) { }
  try { p.item(i => { try { i.rarity('epic') } catch (e) { } }) } catch (err) { }

  let s = event.create('stodd:shrine_seal')
  try { s.displayName('Shrine Seal') } catch (err) { }
  try { s.soundType('stone') } catch (err) { }
  try { s.unbreakable() } catch (err) { try { s.hardness(-1); s.resistance(3600000) } catch (err2) { } }
  try { s.textureAll('stodd:block/shrine_seal') } catch (err) { }
  try { s.model('stodd:block/shrine_seal_block') } catch (err) { }
  try { s.noDrops() } catch (err) { }
  try { s.tagBlock('minecraft:wither_immune'); s.tagBlock('minecraft:dragon_immune'); s.tagBlock('minecraft:features_cannot_replace') } catch (err) { }
})
// His body: a copy of the vanilla Zombie class (melee AI, pathfinding) with his own GeckoLib model, through EntityJS 0.7's
// createCustom. Without EntityJS (or if this fails) 56_vihitor.js gives him a vanilla body instead (vihitor.fallbackEntity).
// Phase two is read on the client from his name: the server names him "\u2726 Vihitor the Strongest \u2726" when the Second
// Heart starts, and the texture (and its glow mask, GeckoLib's emissive layer) switch to the Unbound colours.
let STODD_VIHITOR_GEO = 'stodd:geo/entity/vihitor.geo.json'
let STODD_VIHITOR_ANIM = 'stodd:animations/entity/vihitor.animation.json'
// EntityJS draws a createCustom body through a stand-in entity of its own (WrappedAnimatableEntity) that it never updates:
// left alone, the model faces one way for ever, never shows its walk, never flashes red when hit and never sees his name
// (so never his phase-two colours). stoddOrig() finds the real entity behind the stand-in; stoddSyncStandIn() copies the
// real one's turn, stride and hurt flash onto the stand-in every frame, just before GeckoLib draws it.
function stoddOrig(e) {
  if (e == null) return e
  try { let o = e.getOriginalEntity(); if (o != null) return o } catch (x) { }
  try { let o = e.originalEntity; if (o != null) return o } catch (x) { }
  return e
}
// 4.0.5: THE TURN. Up to 4.0.4 the stand-in took the real entity's BODY yaw, which on the client is not the one the server
// sets: the client works a mob's body out from how it moves, so a boss standing still kept his body up to 75 degrees off
// where the fight scripts turned him (and Rhino did not always manage to write the fields either). Now the stand-in's body
// and head both take the real entity's HEAD yaw (which the server sends as it changes), written by stodd.core.mc.Facing
// in Java; the JavaScript copy below is only the fallback. Hooked twice per builder (stoddFacing): render (from the second
// frame on) and scaleModelForRender (every frame, just before GeckoLib reads the yaw).
let STODD_FACING = null
try { STODD_FACING = Java.loadClass('stodd.core.mc.Facing') } catch (x) { console.warn('[STODD] stodd.core.mc.Facing not found: ' + x) }
function stoddFacing(x, what) {
  try { x.render(ctx => { try { stoddSyncStandIn(ctx.entity, ctx.partialTick) } catch (q) { } }) } catch (err) { console.warn('[STODD] ' + what + ' facing: ' + err) }
  try { x.scaleModelForRender(ctx => { try { stoddSyncStandIn(ctx.entity, ctx.partialTick) } catch (q) { } }) } catch (err) { }
}
function stoddSyncStandIn(w, partial) {
  let synced = false
  if (STODD_FACING != null) { try { synced = !!STODD_FACING.sync(w) } catch (x) { } }
  // the real entity may be what we were handed: find its stand-in
  try { if (w != null && w.getOriginalEntity == null && w.entityJs$getAnimatableEntity != null) w = w.entityJs$getAnimatableEntity() } catch (x) { }
  let o = stoddOrig(w)
  if (o == null || o === w) return
  if (!synced) {
    try { w.yBodyRot = o.yHeadRot; w.yBodyRotO = o.yHeadRotO } catch (x) { }
    try { w.yHeadRot = o.yHeadRot; w.yHeadRotO = o.yHeadRotO } catch (x) { }
  }
  try { w.setYRot(o.getYRot()) } catch (x) { }
  try { w.yRotO = o.yRotO } catch (x) { }
  try { w.setXRot(o.getXRot()) } catch (x) { }
  try { w.xRotO = o.xRotO } catch (x) { }
  try {
    let v = Number(o.walkAnimation.speed(partial == null ? 1 : partial))
    w.walkAnimation.setSpeed(v)
    w.walkAnimation.update(v, 1.0)
  } catch (x) { }
  try { w.hurtTime = o.hurtTime } catch (x) { }
  try { w.deathTime = o.deathTime } catch (x) { }
  try { w.tickCount = o.tickCount } catch (x) { }
  try { w.swinging = o.swinging } catch (x) { }
  try { w.setInvisible(o.isInvisible()) } catch (x) { }
}
// how fast the real entity walks: 0 standing, about 0.4 walking, 0.7+ running
function stoddStride(e) {
  let o = stoddOrig(e)
  try { return Number(o.walkAnimation.speed()) } catch (x) { }
  try { let dx = Number(o.getX()) - Number(o.xo), dz = Number(o.getZ()) - Number(o.zo); return Math.min(1, Math.sqrt(dx * dx + dz * dz) * 3) } catch (x) { }
  return 0
}
function stoddVihitorTexture(e) {
  e = stoddOrig(e)
  let p2 = false
  try { let n = e.getCustomName(); p2 = n != null && String(n.getString()).indexOf('\u2726') >= 0 } catch (x) { }
  return p2 ? 'stodd:textures/entity/vihitor_p2.png' : 'stodd:textures/entity/vihitor.png'
}
// pose -> [animation, loop | play]. The server sets the pose for each of his moves (56_vihitor.js, MOVE_POSE)
// 4.0.5: his Gura Gura moves use True Prime Piece's own Whitebeard animations (tpp_*) and the Quake Fist's wind-up Jujutsu
// Craft's energy charge (jjc_*), copied into his animation file by stodd_dev/tools/import_move_anims.py. They hold their
// last pose until the move ends ('play': the file says hold_on_last_frame).
let STODD_VIHITOR_POSES = {
  ROARING: ['jjc_quake_charge', 'play'], CROUCHING: ['tpp_quake_release', 'play'], LONG_JUMPING: ['tpp_slam', 'play'],
  CROAKING: ['tpp_heaven', 'play'], EMERGING: ['roar', 'loop'], SITTING: ['kneel', 'play'], SPIN_ATTACK: ['dash', 'loop'],
  USING_TONGUE: ['whip', 'play'], SNIFFING: ['aim', 'loop'], DIGGING: ['tpp_grab', 'play']
}
// Sandevistan afterimages: six hues (Edgerunner's +0.08 per image) and three fades by age, see-through
function stoddEchoTexture(e) {
  e = stoddOrig(e)
  let i = 0, age = 0
  try { i = Math.abs(Number(e.getId())) % 6 } catch (x) { }
  try { age = Number(e.tickCount) } catch (x) { try { age = Number(e.age) } catch (x2) { } }
  let a = age < 4 ? 0 : (age < 8 ? 1 : 2)
  return 'stodd:textures/entity/vihitor_echo_' + i + '_' + a + '.png'
}
// Ryomen-Gyo: his second phase is read from his name too (57_ryomengyo.js puts the same star marks round it)
let STODD_RYOMENGYO_GEO = 'stodd:geo/entity/ryomengyo.geo.json'
let STODD_RYOMENGYO_ANIM = 'stodd:animations/entity/ryomengyo.animation.json'
function stoddRyomengyoTexture(e) {
  e = stoddOrig(e)
  let p2 = false
  try { let n = e.getCustomName(); p2 = n != null && String(n.getString()).indexOf('\u2726') >= 0 } catch (x) { }
  return p2 ? 'stodd:textures/entity/ryomengyo_p2.png' : 'stodd:textures/entity/ryomengyo.png'
}
// 4.0.5: Dismantle, Cleave, Fuga and the Malevolent Shrine with Jujutsu Craft's own animations (jjc_*, see Vihitor's)
let STODD_RYOMENGYO_POSES = {
  SNIFFING: ['jjc_dismantle', 'play'], CROUCHING: ['jjc_cleave', 'play'], USING_TONGUE: ['uchimizu', 'play'], DIGGING: ['shotei', 'play'],
  SPIN_ATTACK: ['mantis', 'loop'], ROARING: ['jjc_fuga_charge', 'play'], LONG_JUMPING: ['jjc_fuga_release', 'play'], CROAKING: ['jjc_domain', 'play'],
  EMERGING: ['roar', 'loop'], SITTING: ['kneel', 'play']
}
StartupEvents.registry('entity_type', event => {
  if (typeof event.createCustom !== 'function') { console.info('[STODD] EntityJS createCustom not found: Vihitor will use his fallback body'); return }
  let ZOMBIE = 'net.minecraft.world.entity.monster.Zombie'
  let b = null
  try { b = event.createCustom('stodd:vihitor', ZOMBIE, m => { }) } catch (err) {
    console.warn('[STODD] Vihitor (stodd:vihitor): ' + err)
    try { b = event.createCustom('vihitor', ZOMBIE, m => { }) } catch (err2) { console.warn('[STODD] Vihitor (kubejs:vihitor): ' + err2) }
  }
  if (b != null) {
    try { b.sized(1.0, 2.6) } catch (err) { }
    try { b.clientTrackingRange(10) } catch (err) { }
    try { b.mobCategory('monster') } catch (err) { }
    try { b.fireImmune(true) } catch (err) { }
    try { b.noEggItem() } catch (err) { }
    try { b.modelResource(e => STODD_VIHITOR_GEO) } catch (err) { }
    try { b.textureResource(e => stoddVihitorTexture(e)) } catch (err) { }
    try { b.animationResource(e => STODD_VIHITOR_ANIM) } catch (err) { }
    // his cyberware, eye and (in phase two) Gura cracks glow in the dark: <texture>_glowmask.png
    try { b.newGlowingGeoLayer(l => { }) } catch (err) { console.warn('[STODD] Vihitor glow layer: ' + err) }
    // every frame, before GeckoLib draws him: turn the stand-in the way he faces (see stoddSyncStandIn)
    stoddFacing(b, 'Vihitor')
    try {
      b.addAnimationController('main', 4, ev => {
        let e = stoddOrig(ev.entity)
        let pose = ''
        try { pose = String(e.getPose()) } catch (x) { }
        let swinging = false
        try { swinging = !!e.swinging } catch (x) { }
        let move = STODD_VIHITOR_POSES[pose]
        // a strike in the middle of the Sandevistan sprint still shows the punch
        if (move != null && !(swinging && pose === 'SPIN_ATTACK')) {
          if (move[1] === 'loop') ev.thenLoop(move[0])
          else ev.thenPlay(move[0])
          return true
        }
        if (swinging) { ev.thenPlay('attack'); return true }
        // his stride is read off the real entity (the stand-in GeckoLib is handed never walks)
        let speed = stoddStride(e)
        try { speed = Math.max(speed, Number(ev.getLimbSwingAmount())) } catch (x) { }
        let moving = speed > 0.06
        ev.thenLoop(speed > 0.62 ? 'run' : (moving ? 'walk' : 'idle'))
        return true
      })
    } catch (err) { console.warn('[STODD] Vihitor animations: ' + err) }
  }

  // Ryomen-Gyo the Drowned King: the same kind of body (a Zombie copy with his own model), the same stand-in fix
  let r = null
  try { r = event.createCustom('stodd:ryomengyo', ZOMBIE, m => { }) } catch (err) {
    console.warn('[STODD] Ryomen-Gyo (stodd:ryomengyo): ' + err)
    try { r = event.createCustom('ryomengyo', ZOMBIE, m => { }) } catch (err2) { console.warn('[STODD] Ryomen-Gyo (kubejs:ryomengyo): ' + err2) }
  }
  if (r != null) {
    try { r.sized(1.0, 2.7) } catch (err) { }
    try { r.clientTrackingRange(10) } catch (err) { }
    try { r.mobCategory('monster') } catch (err) { }
    try { r.fireImmune(true) } catch (err) { }
    try { r.noEggItem() } catch (err) { }
    try { r.modelResource(e => STODD_RYOMENGYO_GEO) } catch (err) { }
    try { r.textureResource(e => stoddRyomengyoTexture(e)) } catch (err) { }
    try { r.animationResource(e => STODD_RYOMENGYO_ANIM) } catch (err) { }
    // his optic, his blades' housings and (in his second phase) his markings, eyes and belly mouth glow: <texture>_glowmask.png
    try { r.newGlowingGeoLayer(l => { }) } catch (err) { console.warn('[STODD] Ryomen-Gyo glow layer: ' + err) }
    stoddFacing(r, 'Ryomen-Gyo')
    try {
      r.addAnimationController('main', 4, ev => {
        let e = stoddOrig(ev.entity)
        let pose = ''
        try { pose = String(e.getPose()) } catch (x) { }
        let swinging = false
        try { swinging = !!e.swinging } catch (x) { }
        let move = STODD_RYOMENGYO_POSES[pose]
        if (move != null && !(swinging && pose === 'SPIN_ATTACK')) {
          if (move[1] === 'loop') ev.thenLoop(move[0])
          else ev.thenPlay(move[0])
          return true
        }
        if (swinging) { ev.thenPlay('attack'); return true }
        let speed = stoddStride(e)
        try { speed = Math.max(speed, Number(ev.getLimbSwingAmount())) } catch (x) { }
        ev.thenLoop(speed > 0.62 ? 'run' : (speed > 0.06 ? 'walk' : 'idle'))
        return true
      })
    } catch (err) { console.warn('[STODD] Ryomen-Gyo animations: ' + err) }
  }

  // His Sandevistan afterimages: marker armour stands (no hitbox, no AI, never saved) wearing his model, frozen mid-sprint
  let echo = null
  try { echo = event.createCustom('stodd:vihitor_echo', 'net.minecraft.world.entity.decoration.ArmorStand', m => { }) } catch (err) {
    console.warn('[STODD] Vihitor afterimages (stodd:vihitor_echo): ' + err)
  }
  if (echo != null) {
    try { echo.sized(0.5, 2.6) } catch (err) { }
    try { echo.clientTrackingRange(8) } catch (err) { }
    try { echo.mobCategory('misc') } catch (err) { }
    try { echo.saves(false) } catch (err) { }
    try { echo.setSummonable(true) } catch (err) { }
    try { echo.noEggItem() } catch (err) { }
    try { echo.modelResource(e => STODD_VIHITOR_GEO) } catch (err) { }
    try { echo.animationResource(e => STODD_VIHITOR_ANIM) } catch (err) { }
    try { echo.textureResource(e => stoddEchoTexture(e)) } catch (err) { }
    try { echo.setRenderType('translucent') } catch (err) { }
    stoddFacing(echo, 'Vihitor afterimage')
    try { echo.addAnimationController('main', 0, ev => { ev.thenLoop('echo'); return true }) } catch (err) { }
  }

  // STODD Core 3.8.3: the lesser Road Poneglyph guardians - the same bodies and animations, retextured
  //   stodd:vihitor_lesser    Vihitor the Pretender (ashen skin, black coat, silver and emerald)
  //   stodd:ryomengyo_lesser  Ryomen-Gyo the Drowned Prince (violet shark, sea-green robe, gold)
  ;[['stodd:vihitor_lesser', 'vihitor_lesser', STODD_VIHITOR_GEO, STODD_VIHITOR_ANIM, STODD_VIHITOR_POSES, 2.6],
    ['stodd:ryomengyo_lesser', 'ryomengyo_lesser', STODD_RYOMENGYO_GEO, STODD_RYOMENGYO_ANIM, STODD_RYOMENGYO_POSES, 2.7]].forEach(d => {
    let id = d[0], tex = d[1], geo = d[2], anim = d[3], poses = d[4], tall = d[5]
    let x = null
    try { x = event.createCustom(id, ZOMBIE, m => { }) } catch (err) { console.warn('[STODD] ' + id + ': ' + err); return }
    if (x == null) return
    try { x.sized(1.0, tall) } catch (err) { }
    try { x.clientTrackingRange(10) } catch (err) { }
    try { x.mobCategory('monster') } catch (err) { }
    try { x.fireImmune(true) } catch (err) { }
    try { x.noEggItem() } catch (err) { }
    try { x.modelResource(e => geo) } catch (err) { }
    try { x.textureResource(e => stoddLesserTexture(e, tex)) } catch (err) { }
    try { x.animationResource(e => anim) } catch (err) { }
    try { x.newGlowingGeoLayer(l => { }) } catch (err) { console.warn('[STODD] ' + id + ' glow layer: ' + err) }
    stoddFacing(x, id)
    try {
      x.addAnimationController('main', 4, ev => {
        let e = stoddOrig(ev.entity)
        let pose = ''
        try { pose = String(e.getPose()) } catch (q) { }
        let swinging = false
        try { swinging = !!e.swinging } catch (q) { }
        let move = poses[pose]
        if (move != null && !(swinging && pose === 'SPIN_ATTACK')) {
          if (move[1] === 'loop') ev.thenLoop(move[0])
          else ev.thenPlay(move[0])
          return true
        }
        if (swinging) { ev.thenPlay('attack'); return true }
        let speed = stoddStride(e)
        try { speed = Math.max(speed, Number(ev.getLimbSwingAmount())) } catch (q) { }
        ev.thenLoop(speed > 0.62 ? 'run' : (speed > 0.06 ? 'walk' : 'idle'))
        return true
      })
    } catch (err) { console.warn('[STODD] ' + id + ' animations: ' + err) }
  })
})
// ---------------------------------------------------------------- 3.10 Ryujin, Sovereign of the Last Sea (58_ryujin.js)
// The final boss of Laugh Tale, in three bodies: the giant (cyberware and the Limitless), the half-dragon hybrid (his
// domain) and the full Eastern dragon. Zombie copies like Vihitor (the server script moves and fights for them), each with
// its own GeckoLib model; poses pick the move animations as for Vihitor.
// 4.0: the dragon's hitbox is 9 x 6 blocks (5 x 4 before), so blows, arrows and techniques find his long body.
// the dragon (no arms or legs) keeps his own; the giant and the hybrid cast the Limitless with Jujutsu Craft's animations
// and breathe Bolo Breath with True Prime Piece's (4.0.5, see Vihitor's)
let STODD_RYUJIN_DRAGON_POSES = {
  SPIN_ATTACK: ['blink', 'loop'], LONG_JUMPING: ['slam', 'play'], USING_TONGUE: ['cast', 'play'], SNIFFING: ['aim', 'loop'],
  CROAKING: ['domain', 'loop'], EMERGING: ['roar', 'loop'], SITTING: ['kneel', 'play'], DIGGING: ['breath', 'loop'],
  ROARING: ['charge', 'loop'], CROUCHING: ['release', 'play']
}
let STODD_RYUJIN_POSES = {
  SPIN_ATTACK: ['blink', 'loop'], LONG_JUMPING: ['slam', 'play'], USING_TONGUE: ['jjc_cast', 'play'], SNIFFING: ['jjc_aim', 'play'],
  CROAKING: ['jjc_domain', 'play'], EMERGING: ['roar', 'loop'], SITTING: ['kneel', 'play'], DIGGING: ['tpp_breath', 'play'],
  ROARING: ['jjc_charge', 'play'], CROUCHING: ['jjc_release', 'play']
}
StartupEvents.registry('entity_type', event => {
  if (typeof event.createCustom !== 'function') return
  let ZOMBIE = 'net.minecraft.world.entity.monster.Zombie'
  ;[['stodd:ryujin', 'ryujin', 3.4, 10.0], ['stodd:ryujin_hybrid', 'ryujin_hybrid', 3.8, 11.0], ['stodd:ryujin_dragon', 'ryujin_dragon', 9.0, 6.0]].forEach(d => {
    let id = d[0], nm = d[1]
    let geo = 'stodd:geo/entity/' + nm + '.geo.json', anim = 'stodd:animations/entity/' + nm + '.animation.json', tex = 'stodd:textures/entity/' + nm + '.png'
    let x = null
    try { x = event.createCustom(id, ZOMBIE, m => { }) } catch (err) { console.warn('[STODD] ' + id + ': ' + err); return }
    if (x == null) return
    try { x.sized(d[2], d[3]) } catch (err) { }
    try { x.clientTrackingRange(16) } catch (err) { }
    try { x.mobCategory('monster') } catch (err) { }
    try { x.fireImmune(true) } catch (err) { }
    try { x.noEggItem() } catch (err) { }
    try { x.modelResource(e => geo) } catch (err) { }
    try { x.textureResource(e => tex) } catch (err) { }
    try { x.animationResource(e => anim) } catch (err) { }
    try { x.newGlowingGeoLayer(l => { }) } catch (err) { console.warn('[STODD] ' + id + ' glow layer: ' + err) }
    stoddFacing(x, id)
    try {
      x.addAnimationController('main', 5, ev => {
        let e = stoddOrig(ev.entity)
        let pose = ''
        try { pose = String(e.getPose()) } catch (q) { }
        let swinging = false
        try { swinging = !!e.swinging } catch (q) { }
        let move = (nm === 'ryujin_dragon' ? STODD_RYUJIN_DRAGON_POSES : STODD_RYUJIN_POSES)[pose]
        if (move != null && !(swinging && pose === 'SPIN_ATTACK')) {
          if (move[1] === 'loop') ev.thenLoop(move[0])
          else ev.thenPlay(move[0])
          return true
        }
        if (swinging) { ev.thenPlay('attack'); return true }
        let speed = stoddStride(e)
        try { speed = Math.max(speed, Number(ev.getLimbSwingAmount())) } catch (q) { }
        ev.thenLoop(speed > 0.62 ? 'run' : (speed > 0.06 ? 'walk' : 'idle'))
        return true
      })
    } catch (err) { console.warn('[STODD] ' + id + ' animations: ' + err) }
  })
})

// ---------------------------------------------------------------- 3.11 the guardians of Roads I and II
// The Drunken Captain (59_captain.js) and the Ruined Sorcerer (59_sorcerer.js) with the Bride, the curse in his coffin.
// Zombie copies like Vihitor, each with its own GeckoLib model; poses pick the move animations; the star marks round a
// name (phase two) switch to the _p2 texture (the captain's red eye, the sorcerer's venom).
let STODD_GUARD_POSES = {
  // 4.0.5: the Ope Ope no Mi with True Prime Piece's Law animations (ROOM, Takt, Counter Shock); the Sorcerer's venom and
  // cursed techniques with True Prime Piece's and Jujutsu Craft's (see Vihitor's)
  drunken_captain: { SITTING: ['sleep', 'loop'], EMERGING: ['wake', 'play'], ROARING: ['tpp_room', 'play'], CROUCHING: ['iai', 'play'],
    LONG_JUMPING: ['lunge', 'loop'], SPIN_ATTACK: ['whirl', 'loop'], SNIFFING: ['tpp_counter_shock', 'play'], USING_TONGUE: ['tpp_takt', 'play'],
    DIGGING: ['drink', 'loop'], CROAKING: ['throw', 'play'] },
  ruined_sorcerer: { USING_TONGUE: ['tpp_cast', 'play'], ROARING: ['tpp_channel', 'play'], EMERGING: ['rise', 'play'], CROAKING: ['jjc_domain', 'play'],
    SNIFFING: ['drain', 'loop'], DIGGING: ['summon', 'loop'], SPIN_ATTACK: ['blink', 'loop'], CROUCHING: ['jjc_strike', 'play'],
    SITTING: ['heal', 'loop'], LONG_JUMPING: ['lunge', 'play'] },
  ruined_bride: { USING_TONGUE: ['grab', 'play'], ROARING: ['wail', 'loop'], LONG_JUMPING: ['slam', 'play'], EMERGING: ['emerge', 'play'],
    CROUCHING: ['vanish', 'play'] }
}
StartupEvents.registry('entity_type', event => {
  if (typeof event.createCustom !== 'function') return
  let ZOMBIE = 'net.minecraft.world.entity.monster.Zombie'
  ;[['drunken_captain', 0.9, 2.7, true], ['ruined_sorcerer', 0.9, 2.9, true], ['ruined_bride', 2.2, 5.2, false]].forEach(d => {
    let nm = d[0], id = 'stodd:' + nm, poses = STODD_GUARD_POSES[nm]
    let geo = 'stodd:geo/entity/' + nm + '.geo.json', anim = 'stodd:animations/entity/' + nm + '.animation.json'
    let x = null
    try { x = event.createCustom(id, ZOMBIE, m => { }) } catch (err) { console.warn('[STODD] ' + id + ': ' + err); return }
    if (x == null) return
    try { x.sized(d[1], d[2]) } catch (err) { }
    try { x.clientTrackingRange(10) } catch (err) { }
    try { x.mobCategory('monster') } catch (err) { }
    try { x.fireImmune(true) } catch (err) { }
    try { x.noEggItem() } catch (err) { }
    try { x.modelResource(e => geo) } catch (err) { }
    try { x.textureResource(e => d[3] ? stoddLesserTexture(e, nm) : 'stodd:textures/entity/' + nm + '.png') } catch (err) { }
    try { x.animationResource(e => anim) } catch (err) { }
    try { x.newGlowingGeoLayer(l => { }) } catch (err) { console.warn('[STODD] ' + id + ' glow layer: ' + err) }
    stoddFacing(x, id)
    try {
      x.addAnimationController('main', 4, ev => {
        let e = stoddOrig(ev.entity)
        let pose = ''
        try { pose = String(e.getPose()) } catch (q) { }
        let swinging = false
        try { swinging = !!e.swinging } catch (q) { }
        let move = poses[pose]
        if (move != null && !(swinging && pose === 'SPIN_ATTACK')) {
          if (move[1] === 'loop') ev.thenLoop(move[0])
          else ev.thenPlay(move[0])
          return true
        }
        if (swinging) { ev.thenPlay('attack'); return true }
        let speed = stoddStride(e)
        try { speed = Math.max(speed, Number(ev.getLimbSwingAmount())) } catch (q) { }
        ev.thenLoop(speed > 0.62 ? 'run' : (speed > 0.06 ? 'walk' : 'idle'))
        return true
      })
    } catch (err) { console.warn('[STODD] ' + id + ' animations: ' + err) }
  })
})
// their blocks: the Captain's Keg (wakes the captain: offer booze) and the Bride's Coffin (the Promise Ring, once the four
// soul-fire wards burn). Unbreakable like the older pedestals; the models live under <name>_shape (KubeJS writes a plain
// cube of its own at stodd:block/<name>).
StartupEvents.registry('block', event => {
  ;[['captains_keg', 'Captain\'s Keg', 'wood', 0.3, [3, 0, 3, 13, 12, 13]], ['bride_coffin', 'The Bride\'s Coffin', 'wood', 0.4, [2, 0, 3, 14, 16, 13]]].forEach(d => {
    let b = event.create('stodd:' + d[0])
    try { b.displayName(d[1]) } catch (err) { }
    try { b.soundType(d[2]) } catch (err) { }
    try { b.unbreakable() } catch (err) { try { b.hardness(-1); b.resistance(3600000) } catch (err2) { } }
    try { b.lightLevel(d[3]) } catch (err) { }
    try { b.notSolid() } catch (err) { }
    try { b.renderType('cutout') } catch (err) { }
    try { b.box(d[4][0], d[4][1], d[4][2], d[4][3], d[4][4], d[4][5], true) } catch (err) { }
    try { b.textureAll('stodd:block/' + d[0] + '_side') } catch (err) { }
    try { b.model('stodd:block/' + d[0] + '_shape') } catch (err) { }
    try { b.noDrops() } catch (err) { }
    try { b.tagBlock('minecraft:wither_immune'); b.tagBlock('minecraft:dragon_immune'); b.tagBlock('minecraft:features_cannot_replace') } catch (err) { }
    try { b.item(i => { try { i.rarity('epic') } catch (e) { } }) } catch (err) { }
  })
})
// their items: rum (wakes the captain; any booze from another mod does too), the Promise Ring (opens the coffin), and the
// weapons they drop
StartupEvents.registry('item', event => {
  let r = event.create('stodd:rum')
  try { r.displayName('Bottle of Rum') } catch (err) { }
  try { r.texture('stodd:item/rum') } catch (err) { }
  try { r.maxStackSize(16) } catch (err) { }
  try { r.useAnimation('drink') } catch (err) { }
  try {
    r.food(f => {
      try { f.hunger(2) } catch (e) { }
      try { f.saturation(0.2) } catch (e) { }
      try { f.alwaysEdible() } catch (e) { }
      try { f.effect('minecraft:nausea', 240, 0, 1) } catch (e) { }
      try { f.effect('minecraft:strength', 600, 0, 1) } catch (e) { }
      try { f.effect('minecraft:resistance', 600, 0, 1) } catch (e) { }
      try { f.eaten(ctx => { try { ctx.player.give('minecraft:glass_bottle') } catch (q) { } }) } catch (e) { }
    })
  } catch (err) { }
  try { r.tooltip(Text.gold('Dutch courage: strength and grit, and the world spins a little.')) } catch (err) { }
  try { r.tooltip(Text.gray('Offer it at the Captain\'s Keg in the Captain\'s Wreck to wake the Drunken Captain.')) } catch (err) { }

  let g = event.create('stodd:promise_ring')
  try { g.displayName('Promise Ring') } catch (err) { }
  try { g.texture('stodd:item/promise_ring') } catch (err) { }
  try { g.rarity('epic') } catch (err) { }
  try { g.glow(true) } catch (err) { }
  try { g.maxStackSize(16) } catch (err) { }
  try { g.tooltip(Text.lightPurple('A promise someone could not keep. Return it at the Bride\'s Coffin in the Ruined Castle.')) } catch (err) { }
  try { g.tooltip(Text.gray('The four soul-fire wards round the coffin must burn first.')) } catch (err) { }

  let c = null
  try { c = event.create('stodd:captains_cutlass', 'sword') } catch (err) { c = event.create('stodd:captains_cutlass') }
  try { c.displayName('The Captain\'s Cutlass') } catch (err) { }
  try { c.texture('stodd:item/captains_cutlass') } catch (err) { }
  try { c.tier('netherite') } catch (err) { }
  try { c.attackDamageBaseline(5.0) } catch (err) { }
  try { c.speedBaseline(-2.2) } catch (err) { }
  try { c.rarity('epic') } catch (err) { }
  try { c.fireResistant(true) } catch (err) { }
  try { c.tooltip(Text.darkGray('Black steel that remembers its owner\'s Haki: a struck foe staggers.')) } catch (err) { }

  let k = null
  try { k = event.create('stodd:oathbound_katana', 'sword') } catch (err) { k = event.create('stodd:oathbound_katana') }
  try { k.displayName('Oathbound Katana') } catch (err) { }
  try { k.texture('stodd:item/oathbound_katana') } catch (err) { }
  try { k.tier('netherite') } catch (err) { }
  try { k.attackDamageBaseline(4.0) } catch (err) { }
  try { k.speedBaseline(-2.0) } catch (err) { }
  try { k.rarity('epic') } catch (err) { }
  try { k.fireResistant(true) } catch (err) { }
  try { k.tooltip(Text.lightPurple('Its edge is wet with a venom that never dries: a struck foe is poisoned.')) } catch (err) { }
})

// a lesser guardian's texture: <name>.png, or <name>_p2.png once the server puts the star marks round his name
// ---------------------------------------------------------------- 4.0.7 Black Beard, emperor of Raftel's finale (59_blackbeard.js)
// More moves than a mob has poses, so the server names the one he is in by a count: the number of light blocks in his
// head slot (never drawn, never dropped) is 1 + its place in STODD_BB_ANIMS; none = walk / idle / his blow. The list is
// the server's too (59_blackbeard.js ANIMS; the build checks they match). His name's marks pick the texture: ✦ Twin
// Awakened (_p2), ✖ Lost Control (_lost).
let STODD_BB_ANIMS = [
  ['crossed', 'loop'], ['laugh', 'loop'], ['command', 'play'], ['summon', 'play'], ['man_down', 'play'], ['lost', 'loop'],
  ['awaken', 'play'], ['spin', 'loop'], ['cataclysm', 'play'], ['combo', 'loop'], ['defeat', 'play'],
  ['tpp_lightkick', 'play'], ['tpp_atemarasu', 'play'], ['tpp_mirrorkick', 'play'], ['tpp_lightepic', 'play'], ['tpp_lightepic2', 'play'],
  ['tpp_sacredjewels', 'play'], ['tpp_lightclones', 'play'], ['tpp_pikaswordmake', 'play'], ['tpp_gura1', 'play'], ['tpp_gura2', 'play'],
  ['tpp_gurauppercut2', 'play'], ['tpp_seaquake', 'play'], ['tpp_conqinitiate', 'play'], ['tpp_dragonblaze', 'play'],
  ['tpp_fiercetigersword', 'play'], ['tpp_moguradrill', 'play'], ['tpp_spincharge', 'play'], ['tpp_pawbarrage', 'play'], ['tpp_pawslam', 'play'],
  ['tpp_rokupunch1', 'play'], ['tpp_venomdischarge', 'play'], ['tpp_haki2', 'play'], ['tpp_downslam', 'play']
]
let STODD_BB_HEAD = null
function stoddBlackbeardMove(e) {
  try {
    if (STODD_BB_HEAD == null) STODD_BB_HEAD = Java.loadClass('net.minecraft.world.entity.EquipmentSlot').HEAD
    let it = e.getItemBySlot(STODD_BB_HEAD)
    if (it == null || it.isEmpty()) return null
    return STODD_BB_ANIMS[Number(it.getCount()) - 1] || null
  } catch (x) { return null }
}
function stoddBlackbeardTexture(e) {
  e = stoddOrig(e)
  let s = ''
  try { let n = e.getCustomName(); s = n == null ? '' : String(n.getString()) } catch (x) { }
  return 'stodd:textures/entity/blackbeard' + (s.indexOf('✖') >= 0 ? '_lost' : (s.indexOf('✦') >= 0 ? '_p2' : '')) + '.png'
}
StartupEvents.registry('entity_type', event => {
  if (typeof event.createCustom !== 'function') return
  let id = 'stodd:blackbeard', x = null
  try { x = event.createCustom(id, 'net.minecraft.world.entity.monster.Zombie', m => { }) } catch (err) { console.warn('[STODD] ' + id + ': ' + err); return }
  if (x == null) return
  try { x.sized(1.3, 3.2) } catch (err) { }
  try { x.clientTrackingRange(12) } catch (err) { }
  try { x.mobCategory('monster') } catch (err) { }
  try { x.fireImmune(true) } catch (err) { }
  try { x.noEggItem() } catch (err) { }
  try { x.modelResource(e => 'stodd:geo/entity/blackbeard.geo.json') } catch (err) { }
  try { x.textureResource(e => stoddBlackbeardTexture(e)) } catch (err) { }
  try { x.animationResource(e => 'stodd:animations/entity/blackbeard.animation.json') } catch (err) { }
  try { x.newGlowingGeoLayer(l => { }) } catch (err) { console.warn('[STODD] ' + id + ' glow layer: ' + err) }
  stoddFacing(x, id)
  try {
    x.addAnimationController('main', 3, ev => {
      let e = stoddOrig(ev.entity)
      let move = stoddBlackbeardMove(e)
      if (move != null) {
        if (move[1] === 'loop') ev.thenLoop(move[0])
        else ev.thenPlay(move[0])
        return true
      }
      let swinging = false
      try { swinging = !!e.swinging } catch (q) { }
      if (swinging) { ev.thenPlay('attack'); return true }
      let speed = stoddStride(e)
      try { speed = Math.max(speed, Number(ev.getLimbSwingAmount())) } catch (q) { }
      ev.thenLoop(speed > 0.62 ? 'run' : (speed > 0.06 ? 'walk' : 'idle'))
      return true
    })
  } catch (err) { console.warn('[STODD] ' + id + ' animations: ' + err) }
})

function stoddLesserTexture(e, tex) {
  e = stoddOrig(e)
  let p2 = false
  try { let n = e.getCustomName(); p2 = n != null && String(n.getString()).indexOf('\u2726') >= 0 } catch (x) { }
  return 'stodd:textures/entity/' + tex + (p2 ? '_p2' : '') + '.png'
}

// ---------------------------------------------------------------- Effects
// Short Circuit: heavy chrome in water. The effect is the marker; 14_water.js does the sinking and switches the cyberware off.
StartupEvents.registry('mob_effect', event => {
  let b = event.create('stodd:short_circuit')
  try { b.displayName('Short Circuit') } catch (err) { }
  try { b.color(0x36B4FF) } catch (err) { }
  try { b.harmful() } catch (err) { }
})

function stoddForward(name, e) {
  let fn = global[name]
  if (typeof fn !== 'function') return
  try { fn(e) } catch (err) { console.error('[STODD] ' + name + ': ' + err) }
}

// Damage pipeline: Hurt = multipliers, Damage = the power cap (after armour/absorption)
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingHurtEvent', e => stoddForward('stoddHurt', e))
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDamageEvent', e => stoddForward('stoddDamage', e))
// Observation Haki: LivingAttackEvent is the cancellable "a hit is about to land" event
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingAttackEvent', e => stoddForward('stoddAttacked', e))

// Skyborn: no fall damage
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingFallEvent', e => stoddForward('stoddFall', e))
// 3.14: the sealed dimensions (75_dimension_lock.js): anything about to travel into a sealed dimension does not
ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityTravelToDimensionEvent', e => stoddForward('stoddTravel', e))
// 3.10: Forge's own death event - a second way for a boss to pay its title and bounty (32_bounty.js)
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDeathEvent', e => stoddForward('stoddBossDeath', e))

// City islands are built as their chunks are generated: tell 49_city.js that a chunk was generated for the first time.
// (isNewChunk is only true for freshly generated chunks, so this is a cheap no-op for every chunk loaded from disk.)
ForgeEvents.onEvent('net.minecraftforge.event.level.ChunkEvent$Load', e => {
  let f = global.stoddChunkLoad
  if (typeof f === 'function') f(e)
})

// Island theming of natural / structure / spawner spawns
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn', e => stoddForward('stoddFinalizeSpawn', e))

// Starting / continuing to use an item (eating a Devil Fruit, and so on): the origin rules can veto it here,
// whatever route the mod used to start the use. stoddUseGate returns true to cancel.
function stoddUseGateHook(e) {
  let f = global.stoddUseGate
  if (typeof f !== 'function') return
  try { if (f(e.getEntity(), e.getItem())) e.setCanceled(true) } catch (err) { }
}
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingEntityUseItemEvent$Start', stoddUseGateHook)
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingEntityUseItemEvent$Tick', stoddUseGateHook)

// Equipping a magic curio (Curios' CurioEquipEvent, a Forge event with a result) and swinging a magic weapon
// (AttackEntityEvent) are not "item use", so the Apoli lock cannot see them: forward both to the origin rules.
try {
  let EventResult = Java.loadClass('net.minecraftforge.eventbus.api.Event$Result')
  ForgeEvents.onEvent('top.theillusivec4.curios.api.event.CurioEquipEvent', e => {
    let f = global.stoddEquipGate
    if (typeof f !== 'function') return
    try { if (f(e.getEntity(), e.getStack())) e.setResult(EventResult.DENY) } catch (err) { }
  })
} catch (err) { console.warn('[STODD] Curios equip hook not installed: ' + err) }
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.AttackEntityEvent', e => {
  let f = global.stoddAttackGate
  if (typeof f !== 'function') return
  try { if (f(e.getEntity(), e.getEntity().getMainHandItem())) e.setCanceled(true) } catch (err) { }
})

// Finishing an item use (eating a Devil Fruit etc.) locks a 'path' origin's path
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingEntityUseItemEvent$Finish', e => {
  let f = global.stoddOnUseFinish
  if (typeof f === 'function') { try { f(e.getEntity(), e.getItem()) } catch (err) { } }
})

// Keep levels/origin data through death (Forge persistent data is not copied by default)
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$Clone', e => {
  try {
    let oldData = e.getOriginal().getPersistentData()
    if (oldData.contains('stodd')) e.getEntity().getPersistentData().put('stodd', oldData.getCompound('stodd').copy())
  } catch (err) { console.error('[STODD] clone: ' + err) }
})

// ------------------------------------------------- Antarchy mining gate
// Runs on both client and server so the break animation and the result agree.
let STODD_ANTARCHY_PICKS = ['terramity:exodium_pickaxe', 'terramity:nyxium_pickaxe', 'terramity:reverium_pickaxe', 'antarchy:ultimate_pickaxe']
let STODD_ANTARCHY_GATED = /^antarchy:(([a-z]+_)?(uranium|titanium)_ore|raw_uranium_block|blood_crystal_cluster|budding_blood_crystal)$/
let StoddBlockRegistry = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').BLOCK
let stoddGateCache = new Map()

global.stoddIsAntarchyGated = function (state) {
  let b = state.getBlock()
  if (stoddGateCache.has(b)) return stoddGateCache.get(b)
  let cfg = global.stodd && global.stodd.cfg
  let re = cfg ? cfg.antarchyGatedBlocks : STODD_ANTARCHY_GATED
  let g = re.test(String(StoddBlockRegistry.getKey(b)))
  stoddGateCache.set(b, g)
  return g
}
global.stoddHasAntarchyTier = function (player) {
  let held = player.getMainHandItem()
  if (held == null || held.isEmpty()) return false
  let cfg = global.stodd && global.stodd.cfg
  let picks = cfg ? cfg.antarchyPickaxes : STODD_ANTARCHY_PICKS
  if (picks.indexOf(String(held.id)) >= 0) return true
  try { return held.hasTag('stodd:antarchy_tier') } catch (err) { return false }
}
let stoddLastWarn = new Map()
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$BreakSpeed', e => {
  try {
    if (!global.stoddIsAntarchyGated(e.getState())) return
    let player = e.getEntity()
    if (player.isCreative() || global.stoddHasAntarchyTier(player)) return
    e.setCanceled(true)
    if (player.level.isClientSide()) return
    let k = String(player.getUuid()), now = Date.now()
    if ((stoddLastWarn.get(k) || 0) + 3000 < now) {
      stoddLastWarn.set(k, now)
      player.setStatusMessage(Text.red('Too dense to mine. You need a Tier 3 Terramity pickaxe (Exodium, Nyxium or Reverium).'))
    }
  } catch (err) { }
})
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$HarvestCheck', e => {
  try {
    if (!global.stoddIsAntarchyGated(e.getTargetBlock())) return
    let player = e.getEntity()
    if (!player.isCreative() && !global.stoddHasAntarchyTier(player)) e.setCanHarvest(false)
  } catch (err) { }
})
