// priority: 410
// LAUGH TALE AND THE ONE PIECE (STODD Core 3.8.1)
//   Laugh Tale floats inside a giant bubble, ringed by a perfect ring of dense cloud: four Knock-Up Streams rise from the
//   sea through the ring and four cloud bridges lead from the ring through the bubble onto the island. The whole island is
//   beach, nothing spawns there, and at its very centre stands one chest that cannot be broken: the chest of the One Piece
//   (stodd:one_piece_chest). The world generator builds all of that (stodd.core.mc.LaughTaleFeature); this script keeps
//   the chest's contents, the One Piece itself and the King - and carries ships up the Knock-Up Streams.
//   OPEN the chest: it holds the One Piece (stodd:one_piece) until someone takes it. There is only ONE per world.
//   USE the One Piece (right-click with it in hand): its first user is crowned. Only ONE player per world, ever.
//   /stodd onepiece            who found it / who is King
//   /stodd onepiece reset      operators: the chest holds a new One Piece and a new King can be crowned
// Settings: laughTale in config/stodd/progression.toml and world.toml (defaults below).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 63_laugh_tale.js disabled'); return }
  let RB = S.routeBuild
  if (!RB || !S.routeNow) { console.error('[STODD] 62_poneglyphs.js failed to load - 63_laugh_tale.js disabled'); return }
  let LT = Object.assign({
    enabled: true,
    kingLevel: 35,              // the level the One Piece gives
    kingLevelWeakling: 50,      // ...to a Weakling
    kingTitle: 'King of the Pirates',
    kingBounty: 5000000000,     // Berries added to the King's bounty
    crown: true,                // 3.8.5: the King gets the Crown of the Pirate King (a helmet with absurd defence that only a King can wear)
    streamShips: true,          // ships in a Knock-Up Stream are carried up and set down on the cloud ring
    streamPlayers: true,        // 3.12: players (and their boats) at the top of a stream are thrown across the gap onto the ring
    chestNeedsRoads: false,     // true = the chest only opens for players who have read every Road Poneglyph (the fog already keeps the rest out)
    noMobs: true,               // nothing spawns inside the bubble or on the cloud ring
    buildRange: 220,            // the chest is checked (and put back if missing) once a player is this close to the centre
    finalBoss: true             // 3.10: the centre holds the podium (the Altar of Laugh Tale) until Ryujin falls (58_ryujin.js)
  }, S.cfg.laughTale || {})
  if (LT.enabled === false) { console.info('[STODD] Laugh Tale is switched off (laughTale.enabled = false)'); return }
  let CompoundTag = S.J.CompoundTag
  let CHEST = 'stodd:one_piece_chest', PIECE = 'stodd:one_piece', KING_KEY = 'stodd:king_of_the_pirates'
  let CROWN = 'stodd:pirate_king_crown', CROWN_NBT = '{Unbreakable:1b}'
  let EquipmentSlot = null, ItemStack = null
  try { EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot'); ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack') } catch (e) { }
  let LTF = null, SimpleContainer = null, ChestMenu = null, SimpleMenuProvider = null
  try { LTF = Java.loadClass('stodd.core.mc.LaughTaleFeature') } catch (e) { console.warn('[STODD] Laugh Tale: LaughTaleFeature not found: ' + e) }
  try {
    SimpleContainer = Java.loadClass('net.minecraft.world.SimpleContainer')
    ChestMenu = Java.loadClass('net.minecraft.world.inventory.ChestMenu')
    SimpleMenuProvider = Java.loadClass('net.minecraft.world.SimpleMenuProvider')
  } catch (e) { console.warn('[STODD] Laugh Tale: chest classes not found: ' + e) }

  function store(server) {
    let pd = server.persistentData
    if (!pd.contains('stodd_onepiece')) pd.put('stodd_onepiece', new CompoundTag())
    return pd.getCompound('stodd_onepiece')
  }
  function tellAll(server, text) { try { server.tell(text) } catch (e) { } }

  // ------------------------------------------------------------------ where Laugh Tale is (as the world generator built it)
  let geoMemo = null
  // { x, z, floatY, ringTop, bubble, ringIn, ringOut, lifted, extent } or null
  function geo(level) {
    if (geoMemo != null) return geoMemo
    if (LTF == null || level == null) return null
    try {
      let a = LTF.info(level)
      if (a == null) return null
      geoMemo = { x: Number(a[0]), z: Number(a[1]), floatY: Number(a[2]), ringTop: Number(a[3]), bubble: Number(a[4]), ringIn: Number(a[5]),
        ringOut: Number(a[6]), lifted: Number(a[7]) === 1, extent: Number(a[8]) }
    } catch (e) { S.log('laugh geo ' + e) }
    return geoMemo
  }
  S.laughGeo = geo
  // the Knock-Up Streams: [x, z, r, yLow, yTop, x, z, ...]
  S.laughStreams = function (level) {
    let out = []
    try { let a = LTF.streams(level); for (let i = 0; i < a.length; i++) out.push(Number(a[i])) } catch (e) { }
    return out
  }
  // inside the bubble, or on / just over the cloud ring
  function inZone(level, x, y, z) {
    let g = geo(level)
    if (g == null) return false
    let d = RB.hd(x, z, g.x, g.z)
    if (d <= g.bubble + 6 && y >= g.floatY - 110 && y <= g.floatY + 110) return true
    return d <= g.ringOut + 8 && y >= g.ringTop - 14 && y <= g.ringTop + 14
  }
  S.laughZone = inZone

  // ------------------------------------------------------------------ the chest
  let ALTAR = 'stodd:laugh_tale_altar'
  // 3.10: until Ryujin falls, the centre holds the podium (the altar) that wakes him, not the chest
  function guarded(server) {
    if (LT.finalBoss === false || !S.ryujinState) return false
    if (String(store(server).getString('taker')) !== '') return false     // the One Piece was already taken (before 3.10)
    return S.ryujinState(server) !== 'slain'
  }
  function findChest(level, g) {
    if (!RB.chunksLoaded(level, g.x, g.z, g.x, g.z)) return null
    for (let y = Math.min(318, g.floatY + 120); y >= Math.max(-60, g.floatY - 40); y--) {
      let id = RB.blockIdAt(level, g.x, y, g.z)
      if (id === CHEST || id === ALTAR) return { x: g.x, y: y, z: g.z, id: id }
    }
    return null
  }
  // finds the chest the world generator placed; puts one on the centre's surface if it is missing (older worlds)
  function ensureChest(level, force) {
    let server = level.getServer(), st = store(server)
    let g = geo(level)
    if (g == null) return null
    if (!RB.blockExists(CHEST)) return null
    let at = findChest(level, g)
    if (at == null) {
      if (!RB.chunksLoaded(level, g.x, g.z, g.x, g.z)) return null
      let y = null
      for (let yy = Math.min(318, g.floatY + 120); yy >= Math.max(-60, g.floatY - 40); yy--) {
        let id = RB.blockIdAt(level, g.x, yy, g.z)
        if (!/(air|bubble|leaves|grass$|fern|flower|snow$|cloud)/.test(id)) { y = yy + 1; break }
      }
      if (y == null) { if (!force) return null; y = g.floatY + 1 }
      S.run(server, 'execute in minecraft:overworld run setblock ' + g.x + ' ' + y + ' ' + g.z + ' ' + CHEST)
      at = { x: g.x, y: y, z: g.z, id: CHEST }
      console.info('[STODD] Laugh Tale: the chest of the One Piece was missing; placed at ' + at.x + ' ' + at.y + ' ' + at.z)
    }
    // 3.10: the podium while Ryujin lives, the chest once he has fallen
    let want = guarded(server) && RB.blockExists(ALTAR) ? ALTAR : CHEST
    if (at.id !== want) {
      S.run(server, 'execute in minecraft:overworld run setblock ' + at.x + ' ' + at.y + ' ' + at.z + ' ' + want)
      console.info('[STODD] Laugh Tale: the centre now holds ' + (want === ALTAR ? 'the podium (Ryujin guards the One Piece)' : 'the chest of the One Piece'))
    }
    st.putBoolean('built', true); st.putBoolean('podium310', true); st.putInt('x', at.x); st.putInt('y', at.y); st.putInt('z', at.z)
    return at
  }
  let tick = 0
  ServerEvents.tick(event => {
    if (++tick % 100 !== 31) return
    try {
      let st = store(event.server)
      if (st.getBoolean('built') && st.getBoolean('podium310')) return
      let level = RB.overworld(event.server)
      let g = geo(level)
      if (g == null) return
      let near = RB.playersIn(level).some(p => RB.hd(Number(p.getX()), Number(p.getZ()), g.x, g.z) <= LT.buildRange)
      if (near) ensureChest(level, false)
    } catch (e) { S.log('laugh tale chest ' + e) }
  })

  // the chest's contents: one shared container per world, saved with the world
  let box = null
  let lastOpener = ''
  function hasPiece(c) {
    for (let i = 0; i < c.getContainerSize(); i++) { try { if (String(c.getItem(i).id) === PIECE) return true } catch (e) { } }
    return false
  }
  function contents(server) {
    if (box != null) return box
    if (SimpleContainer == null) return null
    let st = store(server)
    box = new SimpleContainer(27)
    try { if (st.contains('items')) box.fromTag(st.getList('items', 10)) } catch (e) { S.log('chest load ' + e) }
    if (!st.getBoolean('stocked')) {
      box.setItem(13, Item.of(PIECE))
      st.putBoolean('stocked', true)
    }
    box.addListener(c => {
      try {
        st.put('items', box.createTag())
        if (String(st.getString('taker')) === '' && !hasPiece(box) && lastOpener !== '') found(server, lastOpener)
      } catch (e) { S.log('chest save ' + e) }
    })
    try { st.put('items', box.createTag()) } catch (e) { }
    return box
  }
  function found(server, n) {
    let st = store(server)
    st.putString('taker', n)
    RB.title(server, n, { text: 'THE ONE PIECE', color: 'gold', bold: true }, { text: 'It is real.', color: 'yellow' }, '10 100 30')
    RB.sound(server, n, 'minecraft:ui.toast.challenge_complete', 1, 0.7)
    RB.particles(server, n, 'minecraft:totem_of_undying', 200)
    tellAll(server, Text.gold('[Laugh Tale] ').append(Text.yellow(n)).append(Text.white(' has reached Laugh Tale and found the ')).append(Text.gold('One Piece')).append(Text.white('!')))
  }
  function restock(server) {
    let c = contents(server)
    if (c != null && !hasPiece(c)) {
      let free = -1
      if (c.getItem(13).isEmpty()) free = 13
      for (let i = 0; i < c.getContainerSize() && free < 0; i++) if (c.getItem(i).isEmpty()) free = i
      if (free >= 0) c.setItem(free, Item.of(PIECE))
    }
  }

  // ------------------------------------------------------------------ opening it
  // (KubeJS 6: event.cancel() LEAVES the handler at once - 3.8.1 cancelled first, so the chest never opened. It comes
  // last now, and never inside a try.)
  function worthy(p) {
    if (LT.chestNeedsRoads !== true) return true
    try { if (p.getTags().contains('stodd_fogpass')) return true } catch (e) { }
    return S.roadsComplete ? S.roadsComplete(p) : true
  }
  function giveDirect(p, server) {
    let st = store(server)
    if (String(st.getString('taker')) === '') { p.give(Item.of(PIECE)); found(server, p.username) }
    else p.tell(Text.gold('[Laugh Tale] ').append(Text.white('The chest is empty. ')).append(Text.yellow(String(st.getString('taker')))).append(Text.white(' found the One Piece.')))
  }
  function openChest(p) {
    let server = p.server
    if (!worthy(p)) {
      let have = S.roadsOf ? S.roadsOf(p).length : 0
      p.tell(Text.gold('[Laugh Tale] ').append(Text.white('The lid will not move for you. Road Poneglyphs read: ' + have + '/' + (S.roadsTotal ? S.roadsTotal() : 4) + '.')))
      return
    }
    let c = null
    try { c = contents(server) } catch (e) { console.error('[STODD] laugh tale chest contents: ' + e) }
    if (c == null || ChestMenu == null || SimpleMenuProvider == null) { giveDirect(p, server); return }
    lastOpener = p.username
    try {
      p.openMenu(new SimpleMenuProvider((cid, inv, pl) => ChestMenu.threeRows(cid, inv, c), Text.gold('The One Piece')))
    } catch (e) {
      console.error('[STODD] laugh tale chest screen: ' + e)
      giveDirect(p, server)
      return
    }
    RB.sound(server, p.username, 'minecraft:block.chest.open', 1, 0.6)
  }
  S.openOnePieceChest = openChest
  // 3.10 (58_ryujin.js): Ryujin has fallen - the podium becomes the chest of the One Piece
  S.laughTaleUnlock = function (level, pos) {
    let server = level.getServer(), st = store(server)
    // the centre's podium (where the world generator put the chest), else the one that was clicked
    let at = st.getBoolean('built') ? { x: st.getInt('x'), y: st.getInt('y'), z: st.getInt('z') } : pos
    if (at == null) { ensureChest(level, true); return }
    S.run(server, 'execute in minecraft:overworld run setblock ' + at.x + ' ' + at.y + ' ' + at.z + ' ' + CHEST)
    S.run(server, 'execute in minecraft:overworld run particle minecraft:end_rod ' + at.x + ' ' + (at.y + 1) + ' ' + at.z + ' 0.5 1 0.5 0.05 120 force')
    st.putBoolean('built', true); st.putBoolean('podium310', true); st.putInt('x', at.x); st.putInt('y', at.y); st.putInt('z', at.z)
    restock(server)
  }
  // /stodd ryujin reset: put the podium back on the next pass (unless the One Piece was taken)
  S.laughTaleRelock = function (server) { store(server).putBoolean('podium310', false) }
  let last = new Map()
  BlockEvents.rightClicked(event => {
    let p = event.player
    if (p == null) return
    let id = String(event.block.id)
    if (id !== CHEST && id !== 'stodd:laugh_tale_altar') return
    let main = true
    try { main = String(event.hand) === 'MAIN_HAND' } catch (e) { }
    if (main) {
      let now = RB.gameTime(p.level), k = S.uuidOf(p)
      if (now - (last.get(k) || -99) >= 10) {
        last.set(k, now)
        // 3.10: the podium wakes Ryujin; the chest appears once he has fallen
        let woke = false
        if (id === 'stodd:laugh_tale_altar' && guarded(p.server)) {
          if (!worthy(p)) {
            p.tell(Text.gold('[Laugh Tale] ').append(Text.white('The podium does not answer you. Road Poneglyphs read: ' + (S.roadsOf ? S.roadsOf(p).length : 0) + '/' + (S.roadsTotal ? S.roadsTotal() : 4) + '.')))
            woke = true
          } else {
            try { let b = event.block; woke = !!S.ryujinStart(p, { x: Number(b.x), y: Number(b.y), z: Number(b.z) }) || S.ryujinState(p.server) === 'fighting' } catch (e) { console.error('[STODD] laugh tale podium: ' + e) }
          }
        }
        if (!woke) { try { openChest(p) } catch (e) { console.error('[STODD] laugh tale chest: ' + e) } }
      }
    }
    event.cancel()     // last: it leaves the handler
  })
  // nobody breaks it (it is unbreakable anyway; this also stops creative-mode accidents by non-operators)
  BlockEvents.broken(event => {
    let stop = false
    try {
      if (String(event.block.id) === CHEST) {
        let p = event.player
        stop = !(p != null && p.hasPermissions(2) && p.isCrouching())
      }
    } catch (e) { }
    if (stop) event.cancel()
  })

  // ------------------------------------------------------------------ the Knock-Up Streams carry ships up onto the ring
  // The streams rise just outside the cloud ring (world generation). A Valkyrien Skies ship that sails into one is carried
  // up with everyone on its deck, then set down on the cloud ring. (Players, mobs and boats rise in the stream by themselves.)
  function liftShips(server, level) {
    let SH = S.routeShips
    if (LT.streamShips === false || SH == null || !SH.present) return
    let g = geo(level)
    if (g == null) return
    let players = RB.playersIn(level).filter(p => RB.hd(Number(p.getX()), Number(p.getZ()), g.x, g.z) <= g.ringOut + 240)
    if (players.length === 0) return
    let st = S.laughStreams(level)
    if (st.length < 5) return
    SH.list(level).forEach(sh => {
      for (let k = 0; k + 4 < st.length; k += 5) {
        let sx = st[k], sz = st[k + 1], sr = st[k + 2], y0 = st[k + 3], y1 = st[k + 4]
        if (RB.hd(sh.x, sh.z, sx, sz) > sr + 4 || sh.y < y0 - 14 || sh.y > y1 + 30) continue
        let nx = sh.x, ny = sh.y, nz = sh.z
        if (sh.y < y1 - 1) ny = Math.min(y1 + 3, sh.y + 6)
        else {
          // at the top: across the gap (3.12: the streams stand clear of the ring) onto the cloud, inside the ring's outer edge
          let dx = g.x - sx, dz = g.z - sz, d = Math.max(1, Math.sqrt(dx * dx + dz * dz))
          let along = Math.max(sr + 12, d - g.ringOut + 13)
          nx = sh.x + dx / d * along; nz = sh.z + dz / d * along; ny = Math.max(y1, g.ringTop) + 3
        }
        let riders = players.filter(p => RB.hd(Number(p.getX()), Number(p.getZ()), sh.x, sh.z) <= sr + 6 && Math.abs(Number(p.getY()) - sh.y) <= 16)
        if (!SH.move(server, sh, nx, ny, nz)) return
        riders.forEach(p => {
          S.run(server, 'execute in minecraft:overworld run tp ' + p.username + ' ' + (Number(p.getX()) + nx - sh.x).toFixed(2) + ' ' + (Number(p.getY()) + ny - sh.y + 0.2).toFixed(2) + ' ' + (Number(p.getZ()) + nz - sh.z).toFixed(2))
          S.run(server, 'effect give ' + p.username + ' minecraft:slow_falling 4 0 true')
        })
        riders.forEach(p => { carried.set(S.uuidOf(p), server.getTickCount ? Number(server.getTickCount()) : 0) })
        if (ny >= y1 + 3 && nx !== sh.x) riders.forEach(p => RB.title(server, p.username, { text: '' }, { text: 'The Knock-Up Stream sets your ship down on the clouds.', color: 'aqua' }, '5 50 15'))
        return
      }
    })
  }
  // 3.12: the streams rise clear of the cloud ring (laughTale.streamGap blocks out), so a player - swimming, flying or in a
  // boat - who reaches the top of one is thrown across the gap onto the ring, as a ship is. Players riding a ship are left
  // to liftShips above.
  let carried = new Map()
  function carryOff(server, level) {
    if (LT.streamPlayers === false) return
    let g = geo(level)
    if (g == null) return
    let players = RB.playersIn(level).filter(p => RB.hd(Number(p.getX()), Number(p.getZ()), g.x, g.z) <= g.ringOut + 240)
    if (players.length === 0) return
    let st = S.laughStreams(level)
    if (st.length < 5) return
    let now = 0
    try { now = Number(server.getTickCount()) } catch (e) { }
    players.forEach(p => {
      let id = S.uuidOf(p)
      let last = carried.get(id)
      if (last != null && now - last < 60) return
      let px = Number(p.getX()), py = Number(p.getY()), pz = Number(p.getZ())
      for (let k = 0; k + 4 < st.length; k += 5) {
        let sx = st[k], sz = st[k + 1], sr = st[k + 2], y1 = st[k + 4]
        if (RB.hd(px, pz, sx, sz) > sr + 2 || py < y1 - 3 || py > y1 + 14) continue
        let dx = g.x - sx, dz = g.z - sz, d = Math.max(1, Math.sqrt(dx * dx + dz * dz))
        let along = d - g.ringOut + 13
        if (along <= sr) return    // an old world: its streams still touch the ring
        let nx = px + dx / d * along, nz = pz + dz / d * along, ny = Math.max(y1, g.ringTop) + 2
        let veh = null
        try { if (p.isPassenger() && p.getVehicle() != null) veh = p.getVehicle() } catch (e) { }
        let vid = null
        try {
          if (veh != null && !veh.isPlayer()) {
            let tn = String(S.typeId ? S.typeId(veh) : veh.getType())
            tn = tn.substring(Math.max(tn.lastIndexOf(':'), tn.lastIndexOf('.')) + 1)
            if (/boat|raft|canoe/i.test(tn)) vid = String(veh.getStringUUID())
          }
        } catch (e) { }
        if (veh != null && vid == null) return    // something else (a ship's seat, a mount): leave it alone
        let who = p.username
        let at = nx.toFixed(2) + ' ' + ny.toFixed(2) + ' ' + nz.toFixed(2)
        if (vid != null) {
          S.run(server, 'ride ' + who + ' dismount')
          S.run(server, 'execute in minecraft:overworld run tp ' + vid + ' ' + at)
          S.run(server, 'execute in minecraft:overworld run tp ' + who + ' ' + at)
          S.run(server, 'ride ' + who + ' mount ' + vid)
        } else {
          S.run(server, 'execute in minecraft:overworld run tp ' + who + ' ' + at)
        }
        S.run(server, 'effect give ' + who + ' minecraft:slow_falling 4 0 true')
        carried.set(id, now)
        RB.title(server, who, { text: '' }, { text: 'The Knock-Up Stream throws you onto the clouds.', color: 'aqua' }, '5 40 15')
        return
      }
    })
  }
  let shipTick = 0
  ServerEvents.tick(event => {
    if (++shipTick % 10 !== 7) return
    try { let level = RB.overworld(event.server); if (level != null) liftShips(event.server, level) } catch (e) { S.log('stream ships ' + e) }
    try { let level = RB.overworld(event.server); if (level != null) carryOff(event.server, level) } catch (e) { S.log('stream players ' + e) }
  })

  // ------------------------------------------------------------------ nothing spawns on Laugh Tale
  function quiet(e) {
    try {
      if (e == null || e.isPlayer() || !e.isLiving()) return false
      try { if (e.persistentData.getBoolean('stodd_allow')) return false } catch (x) { }
      try { if (e.getTags().contains('stodd_allow')) return false } catch (x) { }     // 3.11: a tag works from /summon too
      // 3.11: Ryujin is never kept off his own island - any of his bodies, his Legion of the Damned, a plain /summon of him
      try { if (e.persistentData.getBoolean('stodd_ryujin')) return false } catch (x) { }
      try { if (e.getTags().contains('stodd_ryujin_damned')) return false } catch (x) { }
      try { if (/^(stodd|kubejs):ryujin/.test(String(S.typeId(e)))) return false } catch (x) { }
      // 3.13: Jujutsu Craft's techniques - Ryujin's Blue, Red, Hollow Purple and Unlimited Void, and the players' own -
      // are entities that carry their caster; the no-spawning rule kept every one of them off the island
      try { if (/^jujutsucraft:/.test(String(S.typeId(e))) && String(e.persistentData.getString('OWNER_UUID')) !== '') return false } catch (x) { }
      try { if (/^jujutsucraft:(blue|red|purple|entity_unlimited_void|domain_expansion_entity)$/.test(String(S.typeId(e)))) return false } catch (x) { }
      try { if (e.getOwnerUUID && e.getOwnerUUID() != null) return false } catch (x) { }
      // 4.0: True Prime Piece's move effects (the blasts of Ryujin's Bolo Breath and meteors, anyone's moves) are creatures to
      // the game but no spawn: its blast, beam, cloud and other effect entities are let through
      try { if (/^trueprimepiecetwo:.*(boom|beam|vfx|explosion|blaze|cloud|puddle|crack|wave|bolt|splash|rocks?_?\d*$|effect|entity$)/.test(String(S.typeId(e)))) return false } catch (x) { }
      try { if (e.isLeashed && e.isLeashed()) return false } catch (x) { }
      return inZone(e.level, Number(e.getX()), Number(e.getY()), Number(e.getZ()))
    } catch (x) { return false }
  }
  S.laughQuiet = quiet
  if (LT.noMobs !== false) {
    try { EntityEvents.checkSpawn(event => { let q = false; try { q = quiet(event.entity) } catch (e) { } if (q) event.cancel() }) } catch (e) { S.log('laugh checkSpawn ' + e) }
    EntityEvents.spawned(event => {
      let q = false
      try {
        let e = event.entity
        if (e != null && !e.isPlayer() && e.level != null && RB.dimOf(e.level) === 'minecraft:overworld') q = quiet(e)
      } catch (x) { }
      if (q) event.cancel()
    })
  }

  // ------------------------------------------------------------------ the crowning
  function crown(p) {
    let server = p.server, st = store(server), n = p.username, d = S.data(p)
    let origin = S.getOrigin(p)
    let lvl = origin === 'weakling' ? LT.kingLevelWeakling : LT.kingLevel
    st.putString('king', n); st.putString('kingId', S.uuidOf(p))
    d.putBoolean('king', true)
    if (d.getInt('lvlCap') < lvl) d.putInt('lvlCap', lvl)
    if (S.getLevel(p) < lvl) S.setLevel(p, lvl, 0)
    try { p.setHealth(p.getMaxHealth()) } catch (e) { }
    // the title: stored like a boss title, and picked
    if (!d.contains('bTitles')) d.put('bTitles', new CompoundTag())
    if (!d.contains('bPows')) d.put('bPows', new CompoundTag())
    d.getCompound('bTitles').putString(KING_KEY, String(LT.kingTitle))
    d.getCompound('bPows').putDouble(KING_KEY, 1e12)
    d.putString('bChosen', String(LT.kingTitle))
    d.putDouble('bPower', 1e12); d.putString('bBoss', KING_KEY); d.putString('bTitle', String(LT.kingTitle))
    try { if (S.addBounty && LT.kingBounty > 0) S.addBounty(p, LT.kingBounty) } catch (e) { S.log('king bounty ' + e) }
    try { if (S.refreshBounty) S.refreshBounty(p, true) } catch (e) { }
    RB.title(server, n, { text: String(LT.kingTitle).toUpperCase(), color: 'gold', bold: true }, { text: 'Level ' + lvl, color: 'yellow' }, '10 140 40')
    RB.sound(server, n, 'minecraft:ui.toast.challenge_complete', 1, 0.6)
    RB.sound(server, n, 'minecraft:entity.ender_dragon.growl', 0.6, 1.2)
    RB.particles(server, n, 'minecraft:totem_of_undying', 400)
    S.run(server, 'execute at ' + n + ' run summon minecraft:firework_rocket ~ ~2 ~ {LifeTime:30,FireworksItem:{id:"minecraft:firework_rocket",Count:1b,tag:{Fireworks:{Flight:2b,Explosions:[{Type:1b,Flicker:1b,Trail:1b,Colors:[I;16766720,16711680],FadeColors:[I;16777215]}]}}}}')
    S.run(server, 'title @a times 10 100 30')
    S.run(server, 'title @a subtitle ' + JSON.stringify({ text: n + ' is the ' + LT.kingTitle, color: 'yellow' }))
    S.run(server, 'title @a[name=!' + n + '] title ' + JSON.stringify({ text: '\u2620', color: 'gold' }))
    tellAll(server, Text.gold('[One Piece] ').append(Text.yellow(n)).append(Text.white(' has claimed the One Piece and is now the ')).append(Text.gold(String(LT.kingTitle))).append(Text.white('! (Level ' + lvl + ')')))
    if (LT.crown !== false) { try { giveCrown(p) } catch (e) { S.log('king crown ' + e) } }
    return lvl
  }
  S.crownKing = crown

  // ------------------------------------------------------------------ the Crown of the Pirate King (3.8.5)
  function headItem(p) { try { return EquipmentSlot == null ? null : p.getItemBySlot(EquipmentSlot.HEAD) } catch (e) { return null } }
  function isCrown(stack) { try { return stack != null && !stack.isEmpty() && String(stack.id) === CROWN } catch (e) { return false } }
  // on the King's head if it is free, otherwise into their bag
  function giveCrown(p) {
    let n = p.username, head = headItem(p)
    let free = false
    try { free = head != null && head.isEmpty() } catch (e) { }
    if (free) S.run(p.server, 'item replace entity ' + n + ' armor.head with ' + CROWN + CROWN_NBT)
    else S.run(p.server, 'give ' + n + ' ' + CROWN + CROWN_NBT)
    S.data(p).putBoolean('crownGiven', true)
    p.tell(Text.gold('[One Piece] ').append(Text.yellow('The Crown of the Pirate King ' + (free ? 'settles on your head.' : 'is in your bag: wear it.')))
      .append(Text.gray(' Lose it, and /stodd crown brings it back.')))
  }
  S.giveCrown = giveCrown
  // does this player carry a crown anywhere (bag, armour, off hand)?
  function carriesCrown(p) {
    if (isCrown(headItem(p))) return true
    try {
      let inv = p.getInventory(), n = Number(inv.getContainerSize())
      for (let i = 0; i < n; i++) if (isCrown(inv.getItem(i))) return true
    } catch (e) { }
    return false
  }
  // the crown answers only to a King: on anyone else's head it slips off into their bag (or to the ground)
  PlayerEvents.tick(event => {
    let p = event.player
    if (p == null || p.age % 20 !== 7) return
    try {
      let head = headItem(p)
      if (!isCrown(head) || S.data(p).getBoolean('king')) return
      let copy = head.copy()
      p.setItemSlot(EquipmentSlot.HEAD, ItemStack.EMPTY)
      let kept = false
      try { kept = !!p.getInventory().add(copy) } catch (e) { }
      if (!kept) { try { p.drop(copy, false) } catch (e) { } }
      p.setStatusMessage(Text.gold('The crown slips off. ').append(Text.gray('It answers only to the King of the Pirates.')))
    } catch (e) { }
  })
  ItemEvents.rightClicked(event => {
    let p = event.player
    if (p == null) return
    let it = event.item
    try { if (it == null || String(it.id) !== PIECE) return } catch (e) { return }
    let now = RB.gameTime(p.level), k = 'u' + S.uuidOf(p)
    if (now - (last.get(k) || -99) < 20) return
    last.set(k, now)
    try {
      let st = store(p.server)
      let king = String(st.getString('king'))
      if (king !== '') {
        if (String(st.getString('kingId')) === S.uuidOf(p)) p.tell(Text.gold('[One Piece] ').append(Text.white('You are the ' + LT.kingTitle + '.')))
        else p.tell(Text.gold('[One Piece] ').append(Text.white('The One Piece has already chosen its King: ')).append(Text.yellow(king)).append(Text.white('.')))
        return
      }
      if (S.getOrigin(p) == null) { p.tell(Text.red('Choose an origin first.')); return }
      crown(p)
      try { it.setHoverName(Text.gold('The One Piece - claimed by ' + p.username)) } catch (e) { }
    } catch (e) { console.error('[STODD] one piece: ' + e) }
  })
  // a King keeps the level cap through death and relog (S.data survives; this only repairs a cleared flag)
  PlayerEvents.loggedIn(event => {
    try {
      let p = event.player, st = store(event.server)
      if (String(st.getString('kingId')) === S.uuidOf(p)) {
        let d = S.data(p), lvl = S.getOrigin(p) === 'weakling' ? LT.kingLevelWeakling : LT.kingLevel
        if (d.getInt('lvlCap') < LT.kingLevel) d.putInt('lvlCap', lvl)
      }
      // a King crowned before 3.8.5 gets the crown now
      if (LT.crown !== false && S.data(p).getBoolean('king') && !S.data(p).getBoolean('crownGiven')) giveCrown(p)
    } catch (e) { }
  })

  // /stodd crown (and /stodd onepiece crown): a King who lost the crown gets it back
  function crownCmd(ctx) {
    let p = ctx.source.getPlayerOrException()
    if (LT.crown === false) { ctx.source.sendSystemMessage(Text.gray('There is no crown in this world (laughTale.crown = false).')); return 0 }
    if (!S.data(p).getBoolean('king')) { ctx.source.sendSystemMessage(Text.gray('Only the King of the Pirates wears that crown.')); return 0 }
    if (carriesCrown(p)) { ctx.source.sendSystemMessage(Text.gold('You already carry the Crown of the Pirate King.')); return 1 }
    giveCrown(p)
    return 1
  }
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal('crown').executes(ctx => crownCmd(ctx))))
    event.register(Commands.literal('stodd').then(Commands.literal('onepiece')
      .executes(ctx => {
        let st = store(ctx.source.getServer()), src = ctx.source
        let taker = String(st.getString('taker')), king = String(st.getString('king'))
        src.sendSystemMessage(Text.gold('==== The One Piece ===='))
        src.sendSystemMessage(Text.gray('Found: ').append(Text.white(taker === '' ? 'not yet' : 'by ' + taker)))
        src.sendSystemMessage(Text.gray(LT.kingTitle + ': ').append(Text.white(king === '' ? 'nobody yet' : king)))
        if (src.hasPermission(2) && st.getBoolean('built')) src.sendSystemMessage(Text.gray('Chest at ' + st.getInt('x') + ' ' + st.getInt('y') + ' ' + st.getInt('z')))
        return 1
      })
      .then(Commands.literal('crown').executes(ctx => crownCmd(ctx)))
      .then(Commands.literal('reset').requires(src => src.hasPermission(2)).executes(ctx => {
        let server = ctx.source.getServer(), st = store(server)
        st.putString('taker', ''); st.putString('king', ''); st.putString('kingId', '')
        try { restock(server) } catch (e) { }
        ctx.source.sendSystemMessage(Text.green('The chest holds the One Piece again and no King is crowned. (The old King keeps their level and title.)'))
        return 1
      }))))
  })
  S.laughTaleTest = { build: function (level, n, force) { return ensureChest(level, force) }, ensureChest: ensureChest, crown: crown, store: store,
    contents: contents, restock: restock, inZone: inZone, geo: geo, quiet: quiet, liftShips: liftShips, carryOff: carryOff, openChest: openChest, giveCrown: giveCrown, carriesCrown: carriesCrown }
})()
