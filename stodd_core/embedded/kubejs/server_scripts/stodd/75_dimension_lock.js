// priority: 350
// THE SEALED DIMENSIONS (STODD Core 3.14)
//   The Grand Line is the only world. Every other dimension - the Nether, the End, the Twilight Forest, the Aether, the
//   Distortion, Another Overworld and any other mod's - is sealed; their lands lie out at sea as islands instead (the
//   Nether, Ender, Twilight, Twilight Wilds, Aether, Blighted and Distortion isles: config/stodd/content/islands).
//   - Anything about to travel into a sealed dimension does not: Forge's EntityTravelToDimensionEvent is cancelled. That
//     covers portals of every kind, /tp and /execute in, and the mods that move players with Minecraft's own calls.
//     Portals can still be built and lit; they just take no one. The player is told where that world's islands are.
//   - Anyone who still turns up in one (a mod that moves players its own way, a world from before 3.14) is sent home
//     within two seconds: to their bed or respawn point if it is in an open dimension, else the world spawn.
//   - dimensions.allow: dimensions that stay open. The overworld always is; by default also the two that are part of a
//     mod's working rather than places to go: Jujutsu Craft's cursed spirit storage and Edgerunner's dream.
//     An entry "ns:*" opens every dimension of that mod.
//   - dimensions.bypassCreative: players in creative or spectator mode pass (for building and testing).
// Settings: dimensions in 00_config.js / config/stodd/progression.toml.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 75_dimension_lock.js disabled'); return }
  let D = Object.assign({ lock: true, allow: [], bypassCreative: true, sendHome: true }, S.cfg.dimensions || {})
  global.stoddTravel = null
  if (D.lock === false) { console.info('[STODD] Dimensions: not sealed (dimensions.lock = false)'); return }
  let OPEN = ['minecraft:overworld'].concat(Array.isArray(D.allow) ? D.allow.map(String) : [])
  function open(dim) {
    dim = String(dim)
    for (let i = 0; i < OPEN.length; i++) {
      let a = OPEN[i]
      if (a === dim) return true
      if (a.endsWith(':*') && dim.indexOf(a.substring(0, a.length - 1)) === 0) return true
    }
    return false
  }
  S.dimensionOpen = open
  // where a sealed world's land is now
  let WHERE = {
    'minecraft:the_nether': ['The Nether', 'Its land lies out at sea now: sail for a Nether Isle.'],
    'minecraft:the_end': ['The End', 'Its land drifts above the far sea now: look up for an Ender Isle.'],
    'twilightforest:twilight_forest': ['The Twilight Forest', 'Its forests grow out at sea now: the Twilight Isles, and far out the Twilight Wilds.'],
    'aether:the_aether': ['The Aether', 'Its islands float over the sea now: look up for an Aether Isle (or, far out, a Blighted one).'],
    'threateningly_mobs:distortion_dimension': ['The Distortion', 'It has torn through into the far sea: find a Distortion Isle.'],
    'another_overworld:another_overworld': ['Another Overworld', 'There is only one world: the Grand Line.']
  }
  function nameOf(dim) { let w = WHERE[dim]; return w ? w[0] : dim }
  function hintOf(dim) { let w = WHERE[dim]; return w ? w[1] : 'Only the Grand Line is open: the other worlds\' lands lie out at sea as islands.' }
  function isPlayer(e) { try { return !!e.isPlayer() } catch (x) { return false } }
  function bypass(p) {
    if (D.bypassCreative === false) return false
    try { return !!p.isCreative() || !!p.isSpectator() } catch (x) { return false }
  }
  let told = {}
  function tell(p, dim) {
    let k = S.uuidOf(p), now = Date.now()
    try { p.setStatusMessage(Text.darkPurple(nameOf(dim) + ' is sealed')) } catch (x) { }
    if (told[k] != null && now - told[k] < 10000) return
    told[k] = now
    try { p.tell(Text.darkPurple('[STODD] ').append(Text.white(nameOf(dim) + ' is sealed. ')).append(Text.gray(hintOf(dim)))) } catch (x) { }
  }
  function playersIn(e) {
    let out = []
    if (isPlayer(e)) out.push(e)
    try { e.getIndirectPassengers().forEach(x => { if (isPlayer(x)) out.push(x) }) } catch (x) { }
    return out
  }

  // Forge's EntityTravelToDimensionEvent (forwarded by stodd_startup.js): portals, /tp, mods' teleports
  global.stoddTravel = function (event) {
    let dim = ''
    try { dim = String(event.getDimension().location()) } catch (e) { return }
    if (open(dim)) return
    let e = event.getEntity()
    let ps = playersIn(e)
    if (ps.length > 0 && ps.every(bypass)) return
    ps.forEach(p => tell(p, dim))
    event.setCanceled(true)
  }

  // whoever is in a sealed dimension anyway goes home
  function home(p) {
    let server = p.getServer()
    let dim = 'minecraft:overworld', x = null, y = 0, z = 0
    try {
      let rp = p.getRespawnPosition(), rd = p.getRespawnDimension()
      let rdim = rd == null ? null : String(rd.location())
      if (rp != null && rdim != null && open(rdim)) { dim = rdim; x = Number(rp.getX()) + 0.5; y = Number(rp.getY()) + 1; z = Number(rp.getZ()) + 0.5 }
    } catch (e) { }
    if (x == null) {
      try { let sp = server.overworld().getSharedSpawnPos(); x = Number(sp.getX()) + 0.5; y = Number(sp.getY()) + 1; z = Number(sp.getZ()) + 0.5 } catch (e) { x = 0.5; y = 100; z = 0.5 }
    }
    let from = ''
    try { from = String(p.level.dimension().location()) } catch (e) { }
    S.run(server, 'execute in ' + dim + ' run tp ' + S.uuidOf(p) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + z.toFixed(2))
    try { p.tell(Text.darkPurple('[STODD] ').append(Text.white(nameOf(from) + ' is sealed: you have been sent home. ')).append(Text.gray(hintOf(from)))) } catch (x) { }
    console.info('[STODD] Dimensions: ' + p.getName().getString() + ' was in sealed ' + from + ' - sent to ' + dim)
  }
  function check(p) {
    if (D.sendHome === false || p == null) return
    let dim = ''
    try { dim = String(p.level.dimension().location()) } catch (e) { return }
    if (open(dim) || bypass(p)) return
    home(p)
  }
  S.dimensionCheck = check
  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 40 !== 0) return
    try { event.server.getPlayerList().getPlayers().forEach(p => { try { check(p) } catch (e) { S.log('dimension check ' + e) } }) } catch (e) { }
  })
  PlayerEvents.loggedOut(event => { try { delete told[S.uuidOf(event.player)] } catch (e) { } })
  console.info('[STODD] Dimensions: sealed but ' + OPEN.join(', '))
})()
