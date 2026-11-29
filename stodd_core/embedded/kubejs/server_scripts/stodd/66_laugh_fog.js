// priority: 405
// THE DEEP FOG ROUND LAUGH TALE (STODD Core 3.8, Haki 3.8.2)
//   Laugh Tale lies inside a ring of deep fog (radius = the route's fogRadius, about 840 blocks from the island's centre).
//   Only a player who has read all four Road Poneglyphs is let through - and with them their crew: anyone within
//   crewRange blocks of such a player (the same ship's deck). Everybody else, however they came (boat, ship, flying,
//   ender pearl, waystone), is turned round at the inner line and put back outside. Valkyrien Skies ships with nobody
//   worthy aboard are thrown back out as well.
//   In the fog belt everyone is blinded by the fog (the Blindness and Darkness effects give the thick fog on screen),
//   hears the sea and sees mist drift past.
//   CONQUEROR'S HAKI (3.8.2): the fog is full of an overwhelming will. Anyone in it who has not read all four Road
//   Poneglyphs (and is not sailing with someone who has) is crushed by it, harder the deeper they go: heavy slowness,
//   weakness and nausea, and every two seconds a wave of Haki that hits through any armour and throws them back out to sea.
//   It does not kill - it knocks out: whoever it brings down to two hearts blacks out and wakes up outside the fog.
//   Ships with nobody worthy aboard are shoved back out by it as well.
// Settings: laughFog in config/stodd/world.toml (defaults below).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 66_laugh_fog.js disabled'); return }
  let RB = S.routeBuild
  if (!RB || !S.routeNow) { console.error('[STODD] 62_poneglyphs.js failed to load - 66_laugh_fog.js disabled'); return }
  let FG = Object.assign({
    enabled: true,
    beltOutside: 150,           // the fog starts this far outside the ring...
    beltInside: 250,            // ...and reaches this far inside it (worthy crews sail out of it there)
    wall: 60,                   // nobody unworthy gets further in than this past the ring
    pushOut: 40,                // they are put back this far outside the ring
    crewRange: 12,              // an unworthy player this close to a worthy one passes with them
    shipCrewRange: 48,          // a ship with a worthy player within this of its middle passes
    blindWorthy: false,         // false = players who have read all four see through the fog
    haki: true,                 // the fog's Conqueror's Haki against the unworthy
    hakiEvery: 40,              // ticks between waves of Haki
    hakiDamage: 0.30,           // a wave's damage as a share of max health, at the fog's inner line (half that at its outer edge); armour does not help
    hakiKnockback: 2.4,         // how hard a wave throws you back out
    hakiShips: true,            // ships with nobody worthy aboard are shoved back out of the fog's inner half
    opsPass: false              // true = operators in creative / spectator are never turned back
  }, S.cfg.laughFog || {})
  if (FG.enabled === false) { console.info('[STODD] the fog round Laugh Tale is switched off (laughFog.enabled = false)'); return }

  function worthy(p) { try { return !!(S.roadsComplete && S.roadsComplete(p)) } catch (e) { return false } }
  function exempt(p) {
    try { if (p.getTags().contains('stodd_fogpass')) return true } catch (e) { }   // /stodd test fogpass on (67_route_test.js)
    if (!FG.opsPass) return false
    try { return p.isCreative() || p.isSpectator() } catch (e) { return false }
  }
  // 'out' beyond the belt, 'belt' in the fog, 'wall' past the line nobody unworthy may cross, 'in' inside for good
  function zoneOf(d, R) {
    if (d > R + FG.beltOutside) return 'out'
    if (d < R - FG.beltInside) return 'in'
    return d < R - FG.wall ? 'wall' : 'belt'
  }
  S.laughFogZone = zoneOf
  let told = new Map()
  function fogFx(server, p, now, deep) {
    let n = p.username
    S.run(server, 'effect give ' + n + ' minecraft:blindness 3 0 true')
    S.run(server, 'effect give ' + n + ' minecraft:darkness 4 0 true')
    S.run(server, 'execute at ' + n + ' run particle minecraft:cloud ~ ~1.5 ~ 6 2 6 0.01 ' + (deep ? 60 : 30) + ' force ' + n)
    S.run(server, 'execute at ' + n + ' run particle minecraft:white_ash ~ ~1.5 ~ 5 2 5 0 40 force ' + n)
    let k = S.uuidOf(p)
    if (now - (told.get(k) || -9999) >= 160) {
      told.set(k, now)
      S.run(server, 'title ' + n + ' actionbar ' + JSON.stringify({ text: 'Deep fog. Something at the end of the sea does not want to be found.', color: 'gray' }))
      S.run(server, 'execute at ' + n + ' run playsound minecraft:ambient.underwater.loop.additions.ultra_rare master ' + n + ' ~ ~ ~ 0.8 0.6')
    }
  }
  // ------------------------------------------------------------------ Conqueror's Haki
  let lastWave = new Map(), waves = new Map()
  function haki(server, p, now, lx, lz, R, d) {
    let n = p.username, k = S.uuidOf(p)
    // 0 at the fog's outer edge, 1 at the line nobody unworthy crosses
    let t = Math.max(0, Math.min(1, (R + FG.beltOutside - d) / Math.max(1, FG.beltOutside + FG.wall)))
    let amp = t < 0.33 ? 1 : t < 0.66 ? 2 : 4
    S.run(server, 'effect give ' + n + ' minecraft:slowness 3 ' + amp + ' true')
    S.run(server, 'effect give ' + n + ' minecraft:weakness 3 ' + Math.min(3, amp) + ' true')
    S.run(server, 'effect give ' + n + ' minecraft:mining_fatigue 3 2 true')
    if (t > 0.3) S.run(server, 'effect give ' + n + ' minecraft:nausea 6 0 true')
    S.run(server, 'execute at ' + n + ' run particle minecraft:dust 0.05 0 0 2 ~ ~1 ~ 2 1.5 2 0 ' + Math.round(10 + 30 * t) + ' force ' + n)
    if (now - (lastWave.get(k) || -9999) < FG.hakiEvery) return false
    lastWave.set(k, now)
    let count = (waves.get(k) || 0) + 1
    waves.set(k, count)
    // the wave: through any armour, and back out to sea
    let max = 20, hp = 20
    try { max = Number(p.getMaxHealth()); hp = Number(p.getHealth()) } catch (e) { }
    let dmg = max * FG.hakiDamage * (0.5 + 0.5 * t)
    S.run(server, 'execute at ' + n + ' run particle minecraft:sonic_boom ~ ~1 ~ 0 0 0 0 1 force')
    S.run(server, 'execute at ' + n + ' run particle minecraft:dust 0 0 0 3 ~ ~1 ~ 3 2 3 0 80 force')
    S.run(server, 'execute at ' + n + ' run particle minecraft:dust 0.6 0 0 2 ~ ~1 ~ 4 2 4 0 60 force')
    S.run(server, 'execute at ' + n + ' run playsound minecraft:entity.warden.sonic_boom master ' + n + ' ~ ~ ~ 1 0.6')
    S.run(server, 'execute at ' + n + ' run playsound minecraft:entity.elder_guardian.curse master ' + n + ' ~ ~ ~ 0.8 0.5')
    if (count === 1 || count % 6 === 0) {
      S.run(server, 'title ' + n + ' times 5 40 15')
      S.run(server, 'title ' + n + ' title ' + JSON.stringify({ text: "CONQUEROR'S HAKI", color: 'dark_red', bold: true }))
      S.run(server, 'title ' + n + ' subtitle ' + JSON.stringify({ text: 'An overwhelming will tells you to turn back.', color: 'gray' }))
    }
    if (hp - dmg <= 4) { knockOut(server, p, lx, lz, R); return true }
    S.run(server, 'damage ' + n + ' ' + dmg.toFixed(1) + ' minecraft:magic')
    // thrown back the way they came (their boat with them)
    let dx = Number(p.getX()) - lx, dz = Number(p.getZ()) - lz, dd = Math.max(1, Math.sqrt(dx * dx + dz * dz))
    let kb = FG.hakiKnockback * (0.6 + 0.4 * t)
    let target = p
    try { if (p.isPassenger() && p.getVehicle() != null) target = p.getVehicle() } catch (e) { }
    try { target.setDeltaMovement(dx / dd * kb, 0.6, dz / dd * kb); target.hurtMarked = true } catch (e) { }
    try { if (target !== p) { p.setDeltaMovement(dx / dd * kb, 0.6, dz / dd * kb); p.hurtMarked = true } } catch (e) { }
    return false
  }
  function knockOut(server, p, lx, lz, R) {
    let n = p.username
    waves.delete(S.uuidOf(p))
    S.run(server, 'effect give ' + n + ' minecraft:blindness 8 0 true')
    S.run(server, 'effect give ' + n + ' minecraft:slowness 6 6 true')
    S.run(server, 'effect give ' + n + ' minecraft:regeneration 8 1 true')
    S.run(server, 'title ' + n + ' times 5 60 20')
    S.run(server, 'title ' + n + ' title ' + JSON.stringify({ text: 'Knocked out', color: 'dark_red', bold: true }))
    S.run(server, 'title ' + n + ' subtitle ' + JSON.stringify({ text: 'The Haki of the fog was too strong. You wake far out at sea.', color: 'gray' }))
    turnBack(server, p, lx, lz, R)
  }
  S.laughHaki = haki

  function turnBack(server, p, lx, lz, R) {
    let x = Number(p.getX()), z = Number(p.getZ()), n = p.username
    let dx = x - lx, dz = z - lz, d = Math.sqrt(dx * dx + dz * dz)
    if (d < 1) { dx = 0; dz = -1; d = 1 }
    // with the Haki on they wake up clear of the fog altogether (otherwise it would go on crushing them)
    let out = FG.haki !== false ? Math.max(FG.pushOut, FG.beltOutside + 15) : FG.pushOut
    let tx = lx + dx / d * (R + out), tz = lz + dz / d * (R + out)
    try { if (p.isPassenger()) p.stopRiding() } catch (e) { }
    let y = Math.max(64, Math.min(Number(p.getY()), 200))
    S.run(server, 'execute in minecraft:overworld run tp ' + n + ' ' + tx.toFixed(1) + ' ' + y.toFixed(1) + ' ' + tz.toFixed(1))
    S.run(server, 'effect give ' + n + ' minecraft:slow_falling 10 0 true')
    S.run(server, 'effect give ' + n + ' minecraft:water_breathing 10 0 true')
    let have = S.roadsOf ? S.roadsOf(p).length : 0
    p.tell(Text.gray('[Fog] ').append(Text.white('The fog turns you round and you are back where you started. Only one who has read all four Road Poneglyphs can find the way (you: ' + have + '/' + (S.roadsTotal ? S.roadsTotal() : 4) + ').')))
    S.run(server, 'execute at ' + n + ' run playsound minecraft:entity.illusioner.mirror_move master ' + n + ' ~ ~ ~ 1 0.5')
  }
  function check(server, level, r, now) {
    let lx = Number(r.laugh.x), lz = Number(r.laugh.z), R = Number(r.fogRadius)
    let players = RB.playersIn(level), inside = []
    players.forEach(p => {
      let d = RB.hd(Number(p.getX()), Number(p.getZ()), lx, lz)
      if (d <= R + FG.beltOutside) inside.push({ p: p, d: d, w: worthy(p) })
    })
    if (inside.length === 0) return 0
    let guides = inside.filter(e => e.w)
    let turned = 0
    inside.forEach(e => {
      let zone = zoneOf(e.d, R)
      let crew = e.w || guides.some(g => RB.hd(Number(g.p.getX()), Number(g.p.getZ()), Number(e.p.getX()), Number(e.p.getZ())) <= FG.crewRange && Math.abs(Number(g.p.getY()) - Number(e.p.getY())) <= 24)
      if (!crew && !exempt(e.p) && (zone === 'wall' || zone === 'in')) { turnBack(server, e.p, lx, lz, R); turned++; return }
      if (!crew && !exempt(e.p) && zone === 'belt' && FG.haki !== false) { if (haki(server, e.p, now, lx, lz, R, e.d)) { turned++; return } }
      if (crew) waves.delete(S.uuidOf(e.p))
      if (zone === 'belt' || zone === 'wall') { if (!(e.w && FG.blindWorthy === false)) fogFx(server, e.p, now, zone === 'wall') }
    })
    // ships with nobody worthy aboard
    let SH = S.routeShips
    if (SH != null && SH.present) {
      SH.list(level).forEach(sh => {
        let d = RB.hd(sh.x, sh.z, lx, lz)
        // the Haki shoves unworthy ships out of the fog's inner half; past the line they are thrown out altogether
        let shove = FG.haki !== false && FG.hakiShips !== false && d < R + 10 && d >= R - FG.wall
        if (d >= R - FG.wall && !shove) return
        if (guides.some(g => RB.hd(Number(g.p.getX()), Number(g.p.getZ()), sh.x, sh.z) <= FG.shipCrewRange)) return
        if (shove) {
          if (now % 40 >= 10) return
          let dx = sh.x - lx, dz = sh.z - lz, dd = Math.max(1, Math.sqrt(dx * dx + dz * dz))
          SH.move(server, sh, sh.x + dx / dd * 24, sh.y, sh.z + dz / dd * 24)
          turned++
          return
        }
        let dx = sh.x - lx, dz = sh.z - lz, dd = Math.max(1, Math.sqrt(dx * dx + dz * dz))
        SH.move(server, sh, lx + dx / dd * (R + FG.pushOut + 20), sh.y, lz + dz / dd * (R + FG.pushOut + 20))
        turned++
      })
    }
    return turned
  }
  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 10 !== 3) return
    try {
      let r = S.routeNow()
      if (r == null || r.laugh == null) return
      let level = RB.overworld(event.server)
      if (level == null) return
      check(event.server, level, r, RB.gameTime(level))
    } catch (e) { S.log('laugh fog ' + e) }
  })
  S.laughFogTest = { check: check, zoneOf: zoneOf, turnBack: turnBack, haki: haki, knockOut: knockOut, cfg: FG }
})()
