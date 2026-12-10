// STODD Core 4.0.6 - THE GRAND LINE CHART ON XAERO'S WORLD MAP (client only).
// The server (server_scripts/stodd/83_chart_map.js) sends your chart on channel stodd_chart: your route, the islands you
// have sailed, the one your Log Pose points at, the few after it under fog, and where Laugh Tale is to be hidden.
// stodd.core.mc.ChartMap keeps it and puts two highlighters into Xaero's World Map's session (by reflection - nothing of
// Xaero's is changed), so its map and minimap draw the chart. Without Xaero's World Map this does nothing.
(function () {
  let CHANNEL = 'stodd_chart'
  let CM = null, missing = false, ticks = 0, said = ''
  function cm() {
    if (CM != null || missing) return CM
    try { CM = Java.loadClass('stodd.core.mc.ChartMap') } catch (e) { missing = true; console.warn('[STODD] chart: ' + e) }
    return CM
  }
  function ask() {
    try {
      let CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
      Client.player.sendData(CHANNEL + '_req', new CompoundTag())
    } catch (e) { }
  }

  NetworkEvents.dataReceived(CHANNEL, event => {
    let m = cm()
    if (m == null) return
    try {
      let n = m.set(String(event.data.getString('d')))
      if (n < 0) console.warn('[STODD] chart: could not read what the server sent')
    } catch (e) { console.warn('[STODD] chart: ' + e) }
  })

  // the world map's session starts a little after joining (and again on another world): attach to each one, then ask the
  // server for the chart again so the new session draws it at once
  ClientEvents.tick(event => {
    ticks++
    if (ticks % 40 !== 0) return
    let m = cm()
    if (m == null) return
    let r = ''
    try { r = String(m.attach()) } catch (e) { r = 'error: ' + e }
    if (r === 'attached') { console.info('[STODD] the Grand Line chart is on Xaero\'s World Map'); ask() }
    else if (r.indexOf('error') === 0 && r !== said) { console.warn('[STODD] chart on Xaero\'s World Map: ' + r) }
    said = r
  })

  ClientEvents.loggedOut(event => { let m = cm(); if (m != null) { try { m.clear() } catch (e) { } } })
})()
