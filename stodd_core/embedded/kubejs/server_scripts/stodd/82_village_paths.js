// priority: 411
// VILLAGE STREETS (STODD Core 4.0.4): Dawn Island's village (61_route_world.js) is put down with /place structure on an
// island that has already grown its grass, flowers and trees. Vanilla lays a village's streets on the surface height of
// each column, and on land that is already grown that height counts the plants and leaves. So the street blocks landed on
// top of the short grass and flowers (one block above the ground), on the top half of tall grass or in a tree's crown,
// and the one street block in ten that vanilla turns back to grass became a grass bump in the street. (A village made
// with the world has no plants yet when its streets are laid, so this only ever hit the placed village.)
//
// After the village is placed its streets are put back on the ground, a few rows of columns per tick:
//   * a street block with plants, leaves, snow or air under it moves down onto the ground (the plants under it go);
//   * a street block straight on the ground moves down one when most of the open ground round it is one or more
//     blocks lower (the street was laid on the plants there: a street laid on the ground is level with it);
//   * the grass bumps among the moved street blocks are flattened;
//   * nothing else is touched: houses, farms, water, trees, the plants beside the streets.
// /stodd village repair            operators: the same for a village already placed (an older world's): round the
//                                  recorded Dawn Island village, or round you if there is none
// /stodd village repair here       round you (any village placed with /place structure)
// Settings: routeWorld.villagePaths in config/stodd/world.toml (true: after placing the village).
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 82_village_paths.js disabled'); return }
  let RB = S.routeBuild
  let C = S.cfg
  let RADIUS = 96          // a village's pieces lie within 80 blocks of its centre
  let COLUMNS_PER_TICK = 2400, DECIDE_PER_TICK = 500, SETS_PER_TICK = 600

  // ------------------------------------------------------------------ what blocks are (by id)
  let PATH = /(^|:)dirt_path$/
  let GRASS = /(^|:)grass_block$/
  // the top of natural ground (what a street is laid in)
  let GROUND = /(grass_block|(^|:|_)dirt$|podzol|mycelium|(^|:)mud$|moss_block|(^|:|_)sand$|gravel$|(^|:)clay$|snow_block|(^|:)(stone|deepslate|granite|diorite|andesite|tuff|calcite)$|terracotta$|(^|:)(red_)?sandstone$|packed_mud)/
  // a ground block that is only ever the top (vanilla's street replaces it; laid on top of it, the street was too high)
  let TOP_ONLY = /(grass_block|podzol|mycelium|moss_block)$/
  let AIR = /(^|:)(cave_|void_)?air$/
  let LEAVES = /leaves$/
  // plants and other things that stand on the ground without being it (a street block may have landed on them)
  let PLANT = /(^|:)(grass|short_grass|tall_grass|fern|large_fern|dead_bush|snow|vine|cobweb)$|_grass$|_fern$|flower|tulip|orchid|allium|bluet|daisy|poppy|dandelion|lily_of_the_valley|cornflower|rose_bush|peony|lilac|sunflower|petals|vines?$|sapling|(^|:|_)bush$|azalea$|moss_carpet|sprouts|_roots$|pitcher|torchflower|mushroom$|sweet_berry|wither_rose|clover|reeds?$|cattail|_sprout$|lichen|hanging_moss/
  function soft(id) { return AIR.test(id) || PLANT.test(id) || LEAVES.test(id) }

  // ------------------------------------------------------------------ the plan (pure: tested by test/village_mock.js)
  // W: { top(x, z) -> y of the column's top block that is not air, or null (not loaded); id(x, y, z) -> block id }
  // fresh: the village was placed just now, so grass under a street block was the top before the street came (laid on
  // the ground, a street block takes the grass's place). Later the grass under the streets may have spread or died, and
  // a block straight on the ground is judged by the ground round it alone.
  // Returns a planner: step(budget) does up to budget columns of work and returns true when the plan is complete;
  // then .changes = [{ x, y, z, id }] in the order to set them, .moved (street blocks moved down), .bumps (grass flattened).
  function planner(W, cx, cz, R, fresh) {
    let tops = {}, grounds = {}
    function key(x, z) { return x + ',' + z }
    function topOf(x, z) {
      let k = key(x, z), v = tops[k]
      if (v === undefined) {
        let t = W.top(x, z)
        v = t == null ? null : { t: t, id: String(W.id(x, t, z)) }
        tops[k] = v
      }
      return v
    }
    function pathTopNear(x, z, t) { let tp = topOf(x, z); return tp != null && Math.abs(tp.t - t) <= 1 && PATH.test(tp.id) }
    // vanilla's grass in a street: a grass top with street blocks on two sides (within a block of its height), or on
    // grass (the island's own grass is never on grass)
    function streetGrass(x, z, tp) {
      let n = 0
      ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { if (pathTopNear(x + d[0], z + d[1], tp.t)) n++ })
      return n >= 2 || GRASS.test(String(W.id(x, tp.t - 1, z)))
    }
    // the open ground of a column that is not a street: the height of its natural ground under any plants and leaves,
    // or null (a building, water, a tree trunk, not loaded); 'path' for a street column (its grass too)
    function groundOf(x, z) {
      let k = key(x, z)
      if (grounds[k] !== undefined) return grounds[k]
      let tp = topOf(x, z), res = null
      if (tp != null && (PATH.test(tp.id) || (GRASS.test(tp.id) && streetGrass(x, z, tp)))) res = 'path'
      else if (tp != null) {
        let y = tp.t, id = tp.id
        for (let i = 0; i < 48 && soft(id); i++) { y--; id = String(W.id(x, y, z)) }
        if (GROUND.test(id)) res = y
      }
      grounds[k] = res
      return res
    }
    // a block at the top of (x, z), straight on the ground: too high if most of the open ground round it is lower (a
    // street laid on the ground is level with it). The nearest ground counts most (1 / distance squared), so a street
    // by the edge of a terrace is judged by the ground beside it. below: the ground block under it (in a village placed
    // just now, grass under it was the top before the street came: then a little evidence is enough)
    function tooHigh(x, z, t, below) {
      let n = 0, lower = 0, all = 0
      for (let r = 2; r <= 4 && n < 6; r += 2) {
        n = 0; lower = 0; all = 0
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            if (dx === 0 && dz === 0) continue
            let g = groundOf(x + dx, z + dz)
            if (g === null || g === 'path') continue
            let w = 1 / (dx * dx + dz * dz)
            n++
            all += w
            if (g <= t - 1) lower += w
          }
        }
      }
      let need = !fresh ? 0.55 : TOP_ONLY.test(below) ? 0.34 : 0.6
      return n >= 3 && lower >= need * all
    }
    let P = { changes: [], moved: 0, bumps: 0, floating: 0, done: false }
    let cols = [], streets = {}, bumpCols = []
    let x = cx - R, phase = 0, i = 0
    P.step = function (budget) {
      let work = 0
      // 1. the columns whose top is a street block or grass
      while (phase === 0 && work < budget) {
        for (let z = cz - R; z <= cz + R; z++) {
          let tp = topOf(x, z)
          if (tp == null) continue
          if (PATH.test(tp.id)) cols.push([x, z])
          else if (GRASS.test(tp.id)) bumpCols.push([x, z])
        }
        work += 2 * R + 1
        x++
        if (x > cx + R) { phase = 1; i = 0 }
      }
      // 2. each street block: where its ground is, and whether it was laid on top of the plants
      while (phase === 1 && work < budget) {
        if (i >= cols.length) { phase = 2; i = 0; break }
        let c = cols[i++], px = c[0], pz = c[1], tp = topOf(px, pz), t = tp.t
        work += 4
        let y = t - 1, id = String(W.id(px, y, pz)), under = []
        for (let k = 0; k < 48 && soft(id); k++) { under.push({ y: y, id: id }); y--; id = String(W.id(px, y, pz)) }
        let move = false
        if (!GROUND.test(id)) {
          // over a trunk, water or a building: the street block in the air above it goes
          if (under.length > 0) { P.changes.push({ x: px, y: t, z: pz, id: 'minecraft:air' }); P.floating++ }
          continue
        }
        if (under.length > 0) move = true
        else { move = tooHigh(px, pz, t, id); work += 8 }
        if (!move) continue
        let g = y
        P.changes.push({ x: px, y: t, z: pz, id: 'minecraft:air' })
        // the plants it lay on go (and leaves right over its new place: a street block under leaves turns to dirt)
        under.forEach(u => { if (!AIR.test(u.id) && (!LEAVES.test(u.id) || u.y === g + 1)) P.changes.push({ x: px, y: u.y, z: pz, id: 'minecraft:air' }) })
        P.changes.push({ x: px, y: g, z: pz, id: 'minecraft:dirt_path' })
        streets[key(px, pz)] = t
        P.moved++
      }
      // 3. grass bumps: vanilla's grass among the street blocks, laid as high as they were (on plants, or one up)
      while (phase === 2 && work < budget) {
        if (i >= bumpCols.length) { phase = 3; break }
        let c = bumpCols[i++], bx = c[0], bz = c[1], tp = topOf(bx, bz), t = tp.t
        work += 2
        let beside = 0
        ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => {
          let k = key(bx + d[0], bz + d[1]), nt = topOf(bx + d[0], bz + d[1])
          if (streets[k] !== undefined || (nt != null && PATH.test(nt.id))) beside++
        })
        if (beside < 1) continue
        let y = t - 1, id = String(W.id(bx, y, bz)), under = []
        for (let k = 0; k < 48 && soft(id); k++) { under.push({ y: y, id: id }); y--; id = String(W.id(bx, y, bz)) }
        if (!GROUND.test(id)) continue
        // grass on plants is never the ground's own; grass on the ground only when it stands above the ground round it
        if (under.length === 0) { work += 8; if (!tooHigh(bx, bz, t, id)) continue }
        P.changes.push({ x: bx, y: t, z: bz, id: 'minecraft:air' })
        under.forEach(u => { if (!AIR.test(u.id) && (!LEAVES.test(u.id) || u.y === y + 1)) P.changes.push({ x: bx, y: u.y, z: bz, id: 'minecraft:air' }) })
        if (!GRASS.test(id)) P.changes.push({ x: bx, y: y, z: bz, id: 'minecraft:grass_block' })
        P.bumps++
      }
      if (phase === 3) P.done = true
      return P.done
    }
    return P
  }
  S.villagePathPlanner = planner

  // ------------------------------------------------------------------ in the game
  let HM = null
  try { HM = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types') } catch (e) { }
  function worldOf(level) {
    let loaded = {}
    function chunkLoaded(x, z) {
      let k = (x >> 4) + ',' + (z >> 4)
      if (loaded[k] === undefined) loaded[k] = RB != null && RB.chunksLoaded ? !!RB.chunksLoaded(level, x, z, x, z) : true
      return loaded[k]
    }
    return {
      top(x, z) {
        if (HM == null || !chunkLoaded(x, z)) return null
        try {
          let h = Number(level.getHeight(HM.WORLD_SURFACE, x, z))
          return h > -60 && h < 320 ? h - 1 : null
        } catch (e) { return null }
      },
      id(x, y, z) { try { return String(level.getBlock(x, y, z).id) } catch (e) { return 'minecraft:bedrock' } },
      set(x, y, z, id) { try { level.getBlock(x, y, z).set(id) } catch (e) { S.log('village streets: ' + e) } }
    }
  }

  let jobs = []
  // repairs the streets round (x, z); tell(text) gets the result (or null)
  // fresh: the village was placed just now (61_route_world.js); false for /stodd village repair
  function repair(level, x, z, tell, fresh) {
    if (HM == null) { if (tell) tell('the heightmaps could not be read'); return false }
    let W = worldOf(level)
    jobs.push({ W: W, P: planner(W, Math.floor(x), Math.floor(z), RADIUS, !!fresh), at: 0, tell: tell, x: Math.floor(x), z: Math.floor(z) })
    return true
  }
  S.villagePathsRepair = repair

  ServerEvents.tick(event => {
    if (jobs.length === 0) return
    let j = jobs[0]
    try {
      if (!j.P.done) { j.P.step(COLUMNS_PER_TICK); if (!j.P.done) return }
      let end = Math.min(j.P.changes.length, j.at + SETS_PER_TICK)
      for (; j.at < end; j.at++) { let c = j.P.changes[j.at]; j.W.set(c.x, c.y, c.z, c.id) }
      if (j.at < j.P.changes.length) return
      jobs.shift()
      let msg = 'village streets round ' + j.x + ', ' + j.z + ': ' + j.P.moved + ' street blocks put back on the ground, ' +
        j.P.bumps + ' grass bumps flattened' + (j.P.floating > 0 ? ', ' + j.P.floating + ' left in the air removed' : '')
      console.info('[STODD] ' + msg)
      if (j.tell) j.tell(msg)
    } catch (e) {
      jobs.shift()
      S.log('village streets ' + e)
      if (j.tell) j.tell('stopped: ' + e)
    }
  })

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    function run(ctx, here) {
      let src = ctx.source, p = src.getPlayerOrException(), level = p.level
      let x = Number(p.getX()), z = Number(p.getZ()), where = 'you'
      if (!here) {
        try {
          let st = src.getServer().persistentData.getCompound('stodd_route')
          if (st.getBoolean('village')) { x = st.getInt('vx'); z = st.getInt('vz'); where = 'the Dawn Island village' }
        } catch (e) { }
      }
      let ok = repair(level, x, z, msg => { try { src.sendSystemMessage(Text.gold('[STODD] ').append(Text.white(msg))) } catch (e) { } }, false)
      if (ok) src.sendSystemMessage(Text.gold('[STODD] ').append(Text.gray('Putting the village streets back on the ground round ' + where + ' (' + Math.floor(x) + ', ' + Math.floor(z) + '): unloaded chunks are skipped, so stay close.')))
      return ok ? 1 : 0
    }
    event.register(Commands.literal('stodd').then(Commands.literal('village').requires(src => src.hasPermission(2))
      .then(Commands.literal('repair')
        .executes(ctx => run(ctx, false))
        .then(Commands.literal('here').executes(ctx => run(ctx, true))))))
  })
})()
