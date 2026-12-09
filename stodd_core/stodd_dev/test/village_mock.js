// Mock run (no game) of STODD Core 4.0.4's village street repair (82_village_paths.js).
// Dawn Island's village is put down with /place structure on an island that has grown its plants: vanilla lays each
// street block on the column's surface height, which on grown land counts the plants and leaves. Here a terraced island
// with short grass, flowers, pink petals, tall grass, a tree, a house, a farm and a pond gets three streets laid that way
// (one street block in ten turned to grass, as vanilla's street processor does; planks over water), then the repair runs:
//   * every street block ends in the ground (dirt path or vanilla's grass, at the ground's own height, nothing over it);
//   * a street laid where nothing grew (level with the ground) is left exactly as it was;
//   * nothing outside the streets changes (house, farm, pond and its planks, the tree but for the street's own blocks,
//     every plant beside the streets);
//   * the same in an older world, where the grass under the raised street blocks has died to dirt (/stodd village repair);
//   * the in-game job (heightmap, blocks, a few rows per tick) and its report; a second run changes nothing.
// usage: node village_mock.js <server_scripts/stodd dir>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }
const errors = []

// ------------------------------------------------------------------ the island
const R = 100
const blocks = new Map()
const K = (x, y, z) => x + ',' + y + ',' + z
const get = (x, y, z) => blocks.get(K(x, y, z)) || 'minecraft:air'
const put = (x, y, z, id) => { if (id === 'minecraft:air') blocks.delete(K(x, y, z)); else blocks.set(K(x, y, z), id) }
const inside = (x, z) => x >= -R && x <= R && z >= -R && z <= R
function topY(x, z) {
  if (!inside(x, z)) return null
  for (let y = 120; y > 40; y--) if (get(x, y, z) !== 'minecraft:air') return y
  return null
}
let seed = 12345
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
// terraces: a step up every 23 blocks east, and one more north of z = 30
const H = (x, z) => 64 + Math.floor((x + 200) / 23) - 8 + (z > 30 ? 1 : 0)
function build() {
  blocks.clear()
  seed = 12345
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    const h = H(x, z)
    for (let y = h - 6; y < h - 3; y++) put(x, y, z, 'minecraft:stone')
    for (let y = h - 3; y < h; y++) put(x, y, z, 'minecraft:dirt')
    put(x, h, z, 'minecraft:grass_block')
    const r = rnd()
    if (r < 0.45) put(x, h + 1, z, 'minecraft:grass')
    else if (r < 0.53) put(x, h + 1, z, 'minecraft:poppy')
    else if (r < 0.58) put(x, h + 1, z, 'minecraft:pink_petals')
    else if (r < 0.62) { put(x, h + 1, z, 'minecraft:tall_grass'); put(x, h + 2, z, 'minecraft:tall_grass') }
  }
  // a tree whose crown hangs over the east-west street
  const tx = 20, tz = 3, th = H(tx, tz)
  for (let x = tx - 2; x <= tx + 2; x++) for (let z = tz - 2; z <= tz + 2; z++) for (let y = th + 1; y <= th + 7; y++) if (get(x, y, z) !== 'minecraft:grass_block') put(x, y, z, 'minecraft:air')
  for (let y = th + 1; y <= th + 5; y++) put(tx, y, tz, 'minecraft:oak_log')
  for (let x = tx - 2; x <= tx + 2; x++) for (let z = tz - 2; z <= tz + 2; z++) for (let y = th + 4; y <= th + 6; y++) if (x !== tx || z !== tz || y > th + 5) put(x, y, z, 'minecraft:oak_leaves')
  for (let x = tx - 1; x <= tx + 1; x++) for (let z = tz - 1; z <= tz + 1; z++) put(x, th + 7, z, 'minecraft:oak_leaves')
  // a house by the north-south street
  for (let x = 6; x <= 12; x++) for (let z = -20; z <= -14; z++) {
    const h = H(x, z)
    for (let y = h + 1; y <= h + 6; y++) put(x, y, z, 'minecraft:air')
    put(x, h, z, 'minecraft:cobblestone')
    for (let y = h + 1; y <= h + 4; y++) if (x === 6 || x === 12 || z === -20 || z === -14) put(x, y, z, 'minecraft:oak_planks')
    put(x, h + 5, z, 'minecraft:oak_planks')
  }
  // a farm
  for (let x = -20; x <= -16; x++) for (let z = -40; z <= -36; z++) { const h = H(x, z); put(x, h, z, 'minecraft:farmland'); put(x, h + 1, z, 'minecraft:wheat'); put(x, h + 2, z, 'minecraft:air') }
  // a pond across the north-south street
  for (let x = -4; x <= 4; x++) for (let z = 50; z <= 56; z++) { const h = H(x, z); put(x, h + 1, z, 'minecraft:air'); put(x, h + 2, z, 'minecraft:air'); put(x, h, z, 'minecraft:water'); put(x, h - 1, z, 'minecraft:water') }
}
// the streets: east-west (z -1..1), north-south (x -1..1, not through the house), and a slanting one
const STREET = new Set()
for (let x = -80; x <= 80; x++) for (let z = -1; z <= 1; z++) STREET.add(x + ',' + z)
for (let z = -80; z <= 80; z++) for (let x = -1; x <= 1; x++) STREET.add(x + ',' + z)
for (let t = 0; t <= 60; t++) for (let w = -1; w <= 1; w++) STREET.add((-70 + t) + ',' + (40 + Math.floor(t / 2) + w))
const onStreet = (x, z) => STREET.has(x + ',' + z)
// how /place structure lays them: on the column's top block (plants and leaves included), one in ten as grass, planks on water
function layStreets() {
  seed = 777
  const laid = {}
  STREET.forEach(k => {
    const [x, z] = k.split(',').map(Number)
    const t = topY(x, z)
    const top = get(x, t, z)
    let id = 'minecraft:dirt_path'
    if (top === 'minecraft:water') id = 'minecraft:oak_planks'
    else if (rnd() < 0.1) id = 'minecraft:grass_block'
    put(x, t, z, id)
    laid[k] = { t, id, was: top }
  })
  return laid
}
function snapshot() { return new Map(blocks) }
const W = { top: topY, id: get }

// ------------------------------------------------------------------ the script
const handlers = {}
const on = n => f => { (handlers[n] = handlers[n] || []).push(f) }
const HMT = { WORLD_SURFACE: 'WORLD_SURFACE' }
const JAVA = { 'net.minecraft.world.level.levelgen.Heightmap$Types': HMT }
const S = { ready: true, cfg: {}, log: m => { errors.push(String(m)); console.log('LOG ' + m) }, routeBuild: { chunksLoaded: (lv, x0, z0, x1, z1) => inside(x0, z0) && inside(x1, z1) } }
const ctx = { console: { info() { }, warn: m => { errors.push(String(m)); console.log('WARN ' + m) }, error: m => { errors.push(String(m)); console.log('ERR ' + m) } },
  Java: { loadClass(n) { if (JAVA[n]) return JAVA[n]; throw new Error('no class ' + n) } },
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd') }, Text: {} }
ctx.global = ctx
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '82_village_paths.js'), 'utf8'), ctx, { filename: '82_village_paths.js' })
check(typeof S.villagePathPlanner === 'function' && typeof S.villagePathsRepair === 'function', '82_village_paths.js loads')

function runPlan(budget, fresh) {
  const P = S.villagePathPlanner(W, 0, 0, 96, fresh)
  let ticks = 0
  while (!P.step(budget) && ticks < 10000) ticks++
  P.changes.forEach(c => put(c.x, c.y, c.z, c.id))
  return { P, ticks }
}
// what the streets look like
function judge(laid, before, label) {
  let wrong = [], above = [], flushMoved = [], outside = [], plants = 0
  STREET.forEach(k => {
    const [x, z] = k.split(',').map(Number)
    if (!inside(x, z)) return
    const L = laid[k], h = H(x, z)
    if (L.id === 'minecraft:oak_planks') { if (get(x, L.t, z) !== 'minecraft:oak_planks') wrong.push(k + ' planks gone'); return }
    if (Math.abs(x - 20) <= 0 && Math.abs(z - 3) <= 0) return   // the trunk
    const g = get(x, h, z)
    if (L.t === h) {
      // laid level with the ground (nothing grew there): left alone
      if (g !== L.id || get(x, h + 1, z) !== 'minecraft:air') flushMoved.push(k + ' ' + g + ' / ' + get(x, h + 1, z))
      return
    }
    if (!/dirt_path|grass_block/.test(g)) wrong.push(k + ' ground ' + g + ' (laid at ' + (L.t - h) + ' up on ' + L.was + ')')
    for (let y = h + 1; y <= h + 2; y++) if (get(x, y, z) !== 'minecraft:air') above.push(k + ' y+' + (y - h) + ' ' + get(x, y, z))
  })
  // nothing else changed
  before.forEach((v, kk) => {
    const [x, y, z] = kk.split(',').map(Number)
    if (onStreet(x, z)) return
    if (get(x, y, z) !== v) outside.push(kk + ' ' + v + ' -> ' + get(x, y, z))
  })
  blocks.forEach((v, kk) => { const [x, y, z] = kk.split(',').map(Number); if (!onStreet(x, z) && !before.has(kk)) outside.push(kk + ' new ' + v) })
  return { wrong, above, flushMoved, outside }
}

// ------------------------------------------------------------------ a village placed on the grown island
build()
const before = snapshot()
const laid = layStreets()
let raised = 0, flush = 0, inLeaves = 0, onTall = 0
Object.values(laid).forEach(L => { if (L.id === 'minecraft:oak_planks') return; if (/leaves/.test(L.was)) inLeaves++; else if (L.was === 'minecraft:tall_grass') onTall++; else if (L.was === 'minecraft:grass_block') flush++; else raised++ })
check(raised > 300 && flush > 200 && inLeaves >= 3 && onTall > 10, 'the streets were laid as /place lays them: ' + raised + ' on plants, ' + onTall + ' on tall grass, ' + inLeaves + ' in the tree, ' + flush + ' level with the ground')
const laidSnap = snapshot()
const { P, ticks } = runPlan(2400, true)
let J = judge(laid, before, 'new')
check(J.wrong.length === 0, 'every street block laid on plants or leaves is now in the ground: ' + J.wrong.slice(0, 4).join(' | '))
check(J.above.length === 0, 'nothing left standing on the streets: ' + J.above.slice(0, 4).join(' | '))
check(J.flushMoved.length === 0, 'street blocks laid level with the ground are left alone: ' + J.flushMoved.slice(0, 4).join(' | '))
check(J.outside.length === 0, 'nothing off the streets changes (house, farm, pond, the plants beside the streets): ' + J.outside.slice(0, 4).join(' | '))
check(P.moved > 300 && P.bumps > 20, 'street blocks moved down: ' + P.moved + ', grass bumps flattened: ' + P.bumps)
check(ticks > 10, 'spread over ' + ticks + ' ticks of work')
// the tree: its crown keeps every leaf but the street's own; the trunk stands
let leavesLeft = 0, trunk = 0
for (let x = 18; x <= 22; x++) for (let z = 1; z <= 5; z++) for (let y = 0; y < 120; y++) { if (/leaves/.test(get(x, y, z))) leavesLeft++; if (get(x, y, z) === 'minecraft:oak_log') trunk++ }
let leavesBefore = 0
before.forEach(v => { if (/leaves/.test(v)) leavesBefore++ })
check(trunk === 5 && leavesLeft >= leavesBefore - inLeaves - 4, 'the tree keeps its trunk and crown (' + leavesLeft + ' of ' + leavesBefore + ' leaves)')
// the street over the pond keeps its planks
let planks = 0
for (let x = -1; x <= 1; x++) for (let z = 50; z <= 56; z++) if (get(x, H(x, z), z) === 'minecraft:oak_planks') planks++
check(planks === 21, 'the planks over the pond stay: ' + planks)
// a second run finds nothing to do
const again = runPlan(2400, true)
check(again.P.changes.length === 0, 'a second run changes nothing: ' + again.P.changes.length + ' ' + JSON.stringify(again.P.changes.slice(0, 3)))

// ------------------------------------------------------------------ an older world: the grass under the raised streets has died
build()
const before2 = snapshot()
const laid2 = layStreets()
// over time grass under a full block dies to dirt (under the grass bumps), and grass spreads onto the dirt under a
// street block (a street block lets the light through)
blocks.forEach((v, kk) => {
  const [x, y, z] = kk.split(',').map(Number)
  if (v === 'minecraft:grass_block' && /grass_block|planks|cobblestone/.test(get(x, y + 1, z))) put(x, y, z, 'minecraft:dirt')
  else if (v === 'minecraft:dirt' && get(x, y + 1, z) === 'minecraft:dirt_path') put(x, y, z, 'minecraft:grass_block')
})
const old = runPlan(2400, false)
const J2 = judge(laid2, before2, 'old')
let laidUp = 0
Object.keys(laid2).forEach(k => { const [x, z] = k.split(',').map(Number); if (laid2[k].id !== 'minecraft:oak_planks' && laid2[k].t > H(x, z) && !(x === 20 && z === 3)) laidUp++ })
const leftUp = J2.wrong.length
check(leftUp <= laidUp * 0.02 && J2.above.length <= laidUp * 0.02, 'an older world\'s village (/stodd village repair): ' + (laidUp - leftUp) + ' of ' + laidUp + ' street blocks back in the ground (by the edges of terraces a street block on the ground cannot always be told from one on the plants): ' + J2.wrong.concat(J2.above).slice(0, 3).join(' | '))
check(J2.flushMoved.length === 0 && J2.outside.length === 0, 'and nothing else touched: ' + J2.flushMoved.concat(J2.outside).slice(0, 4).join(' | '))
let deadBumps = 0
STREET.forEach(k => { const [x, z] = k.split(',').map(Number); if (laid2[k] && laid2[k].id === 'minecraft:grass_block' && laid2[k].t > H(x, z) && get(x, H(x, z), z) !== 'minecraft:grass_block') deadBumps++ })
check(deadBumps === 0 && old.P.bumps > 20, 'its grass bumps flattened back to grass: ' + old.P.bumps)

// ------------------------------------------------------------------ the job in the game: heightmap, blocks, ticks
build()
const before3 = snapshot()
const laid3 = layStreets()
const level = {
  getHeight: (type, x, z) => { if (type !== 'WORLD_SURFACE') throw new Error('heightmap ' + type); const t = topY(x, z); return t == null ? -64 : t + 1 },
  getBlock: (x, y, z) => ({ id: get(x, y, z), set: id => put(x, y, z, id) })
}
let told = null
check(S.villagePathsRepair(level, 0.5, 0.5, m => { told = m }, true) === true, 'the repair starts')
let tickCount = 0
while (told == null && tickCount < 400) { handlers.tick.forEach(h => h({})); tickCount++ }
const J3 = judge(laid3, before3, 'job')
check(told != null && /street blocks put back on the ground/.test(told), 'and reports: ' + told)
check(J3.wrong.length === 0 && J3.above.length === 0 && J3.flushMoved.length === 0 && J3.outside.length === 0, 'the job does the same as the plan: ' + J3.wrong.concat(J3.above, J3.flushMoved, J3.outside).slice(0, 4).join(' | '))
check(tickCount > 5 && tickCount < 200, 'over ' + tickCount + ' ticks')
check(typeof handlers.cmd[0] === 'function', '/stodd village repair is registered')
check(errors.length === 0, 'no errors: ' + errors.join(' | '))
console.log('new village: ' + P.moved + ' street blocks moved down, ' + P.bumps + ' grass bumps flattened, ' + flush + ' level ones left alone; older village: ' + (laidUp - leftUp) + ' of ' + laidUp + ' back in the ground')
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails === 0 ? 0 : 1)
