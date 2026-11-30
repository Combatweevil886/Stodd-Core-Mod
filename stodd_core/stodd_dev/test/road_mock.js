// Mock run of 70_road_guardians.js (no game): which structure each Road Poneglyph island gets, and - 3.12 - older worlds
// handing their roads over to the 3.11 guardians.
//   * a new world: the Captain's Wreck the world generator built is found (the keg where GuardianSites says), recorded,
//     and 59_captain.js finds its keg through S.roadGuardianSites;
//   * a world from before 3.11: Road I still held by the Drowned Prince (his shrine, never beaten) is handed over - the
//     old cage and altar go, the Ruined Castle is built by commands, the stone moves into its courtyard;
//   * a road whose old guardian was beaten stays as it was; a road 3.11 gave up on gets another go, once.
// usage: node road_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

// ---------------------------------------------------------------- NBT
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, getCompound(k) { return this.m[k] || new Tag() }, remove(k) { delete this.m[k] },
  getAllKeys() { return Object.keys(this.m) },
  putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' },
  putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return (this.m[k] | 0) }, putLong(k, v) { this.m[k] = Number(v) }, getLong(k) { return Number(this.m[k] || 0) },
  putDouble(k, v) { this.m[k] = Number(v) }, getDouble(k) { return Number(this.m[k] || 0) },
  putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }
})

// ---------------------------------------------------------------- a flat world: grass at y 64, stone under it
const blocks = new Map()
const key = (x, y, z) => x + '|' + y + '|' + z
function blockAt(x, y, z) {
  const k = key(Math.floor(x), Math.floor(y), Math.floor(z))
  if (blocks.has(k)) return blocks.get(k)
  return y > 64 ? 'minecraft:air' : y === 64 ? 'minecraft:grass_block' : 'minecraft:stone'
}
function setBlock(x, y, z, id) { blocks.set(key(x, y, z), id) }
let SPEC = null
const cmds = []
function run(c) {
  cmds.push(c)
  c = c.replace(/^execute in minecraft:overworld run /, '')
  let m = c.match(/^place template (\S+) (-?\d+) (-?\d+) (-?\d+)$/)
  if (m) {
    const sp = Object.values(SPEC).find(s => s.tpl === m[1])
    if (sp) setBlock(+m[2] + sp.ped[0], +m[3] + sp.ped[1], +m[4] + sp.ped[2], sp.pedBlock)
    return
  }
  m = c.match(/^setblock (-?\d+) (-?\d+) (-?\d+) (\S+)$/)
  if (m) { setBlock(+m[1], +m[2], +m[3], m[4]); return }
  m = c.match(/^fill (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (\S+)(?: replace (\S+))?$/)
  if (m) {
    const [x0, y0, z0, x1, y1, z1] = m.slice(1, 7).map(Number), b = m[7], only = m[8]
    const inBox = (x, y, z) => x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(y0, y1) && y <= Math.max(y0, y1) && z >= Math.min(z0, z1) && z <= Math.max(z0, z1)
    if (only || (Math.abs(x1 - x0) + 1) * (Math.abs(y1 - y0) + 1) * (Math.abs(z1 - z0) + 1) > 4096) {
      // replace: only the blocks this mock keeps; a big fill of air clears them
      for (const [k, id] of [...blocks]) {
        const [x, y, z] = k.split('|').map(Number)
        if (!inBox(x, y, z)) continue
        if (only ? id === only : true) blocks.set(k, b)      // 3.12.1: a big fill sets every block this mock keeps
      }
      return
    }
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) setBlock(x, y, z, b)
  }
}

// ---------------------------------------------------------------- the route: four road islands
const nodes = [0, 1, 2, 3].map(k => ({ id: 100 + k, road: k, x: 4000 + k * 3000, z: 20000 + k * 9000, r: 140 }))
const ROUTE = { roads: nodes, nodeAt: (x, z) => nodes.find(n => Math.hypot(x - n.x, z - n.z) < 400) || null }
const server = { persistentData: new Tag(), scheduleInTicks(t, fn) { fn() }, tell() { } }
const level = { getServer: () => server, hasChunk: () => true }
server.getLevel = () => level
let players = []
function Player(name, x, z) { return { username: name, getX: () => x, getY: () => 70, getZ: () => z, isSpectator: () => false, tell() { }, server: server, level: level } }

// GuardianSites (Java): where the world generator puts each road's structure in this world
let genSites = {}
const GS = {
  info(lv, k) { return genSites[k] ? genSites[k].arr : null },
  boss(lv, k) { return genSites[k] ? genSites[k].boss : null },
  why() { return '' }
}
function genSite(k, boss, kind, ox, oy, oz) {
  const sp = SPEC[kind], foot = oy + sp.foot
  const arr = [1, kind === 'temple' ? 0 : 1, ox, oy, oz, ox + sp.ped[0], oy + sp.ped[1], oz + sp.ped[2], ox + sp.cage[0], oy + sp.cage[1], oz + sp.cage[2],
    ox - 1, oz - 1, 48, foot, nodes[k].id, 0]
  genSites[k] = { arr, boss }
  return arr
}

// ---------------------------------------------------------------- KubeJS
const handlers = {}
const on = name => fn => { (handlers[name] = handlers[name] || []).push(fn) }
const txt = (...a) => { const t = { s: a.join(''), append(x) { t.s += x && x.s != null ? x.s : String(x); return t }, bold() { return t }, color() { return t } }; return t }
const errors = []
const poneStore = new Tag()
const S = {
  ready: true, cfg: cfg, J: { CompoundTag: Tag },
  run: (sv, c) => run(c), log: m => console.log('LOG ' + m),
  routeNow: () => ROUTE,
  routeInfo: (lv, n) => ({ name: 'Isle ' + n.id, x: n.x, z: n.z }),
  poneglyphStore: () => poneStore,
  poneglyphBuilt: (sv, id) => poneStore.contains('n' + id) ? poneStore.getCompound('n' + id) : null,
  routeBuild: {
    overworld: () => level, playersIn: () => players, hd: (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz),
    blockIdAt: (lv, x, y, z) => blockAt(x, y, z), blockExists: () => true, centreOf: (lv, n) => ({ x: n.x, z: n.z }),
    chunksLoaded: () => true, playerNear: () => false, gameTime: () => 1000, compass: () => 'N', surfaceY: () => 64
  }
}
const ctx = {
  console: { info: m => { if (/handed|gives the road|built|found/.test(m)) console.log('  ' + m) }, warn: m => console.log('WARN ' + m), error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: new Proxy({}, { get: () => txt }),
  ServerEvents: { loaded: on('loaded'), tick: on('tick'), commandRegistry: on('cmd') },
  EntityEvents: { death: on('death') },
  BlockEvents: { broken: on('broken') },
  Java: { loadClass(n) { if (n === 'stodd.core.mc.GuardianSites') return GS; throw new Error('no ' + n) } }
}
ctx.global = ctx
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '70_road_guardians.js'), 'utf8'), ctx, { filename: '70_road_guardians.js' })
const RG = S.roadGuardTest
check(RG != null, 'the script loads')
SPEC = RG.SPEC
const store = () => server.persistentData.getCompound('stodd_roadguard')
function ticks(n) { for (let i = 0; i < n; i++) (handlers.tick || []).forEach(h => h({ server: server })) }

check(JSON.stringify(cfg.roadGuardians.bosses) === '["ruined_sorcerer","drunken_captain","ryomengyo","vihitor"]', 'the roads: ' + JSON.stringify(cfg.roadGuardians.bosses))
check(S.roadGuardianOf(0) === 'ruined_sorcerer' && S.roadGuardianOf(1) === 'drunken_captain', 'Road I is the Sorcerer\'s, Road II the Captain\'s')

// ---------------------------------------------------------------- 1. a new world: the generated wreck is found
let w = genSite(1, 'drunken_captain', 'wreck', nodes[1].x + 40, 61, nodes[1].z - 20)
setBlock(w[5], w[6], w[7], 'stodd:captains_keg')
setBlock(w[8] + 1, w[9], w[10] + 1, 'stodd:road_poneglyph')
players = [Player('Luffy', nodes[1].x, nodes[1].z)]
ticks(80)
let t1 = store().getCompound('n' + nodes[1].id)
check(t1.getString('state') === 'built' && t1.getString('boss') === 'drunken_captain' && t1.getBoolean('gen'), 'Road II: the generated Captain\'s Wreck is found: ' + JSON.stringify(t1.m))
let sites = S.roadGuardianSites(server, 'drunken_captain')
check(sites.length === 1 && sites[0].px === w[5] && sites[0].py === w[6] && sites[0].pz === w[7] && sites[0].locked, 'and the captain finds his keg there: ' + JSON.stringify(sites))
check(!cmds.some(c => /place template/.test(c)), 'nothing was built by commands for it')

// ---------------------------------------------------------------- 2. an older world: Road I held by the Drowned Prince
cmds.length = 0
const n0 = nodes[0]
const old = new Tag()
const oox = n0.x - 70, ooy = 40, ooz = n0.z + 10, osp = SPEC.shrine
Object.entries({ state: 'built', boss: 'ryomengyo_lesser', kind: 'shrine' }).forEach(([k, v]) => old.putString(k, v))
old.putInt('node', n0.id); old.putInt('road', 0); old.putInt('ox', oox); old.putInt('oy', ooy); old.putInt('oz', ooz)
const ped = { x: oox + osp.ped[0], y: ooy + osp.ped[1], z: ooz + osp.ped[2] }
old.putInt('px', ped.x); old.putInt('py', ped.y); old.putInt('pz', ped.z)
const cx0 = oox + osp.cage[0], cy = ooy + osp.cage[1], cz0 = ooz + osp.cage[2]
old.putInt('cx0', cx0); old.putInt('cy', cy); old.putInt('cz0', cz0); old.putInt('cx1', cx0 + 4); old.putInt('cz1', cz0 + 4)
old.putDouble('ax', oox + 23.5); old.putInt('ay', cy); old.putDouble('az', ooz + 23.5); old.putBoolean('locked', true)
store().put('n' + n0.id, old)
setBlock(ped.x, ped.y, ped.z, 'stodd:drowned_altar')
for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if (i === 0 || j === 0 || i === 4 || j === 4) for (let y = 0; y < 4; y++) setBlock(cx0 + i, cy + y, cz0 + j, 'minecraft:iron_bars')
for (let i = 1; i <= 3; i++) for (let j = 1; j <= 3; j++) for (let y = 0; y < 3; y++) setBlock(cx0 + i, cy + y, cz0 + j, 'stodd:road_poneglyph')
const ost = new Tag()
ost.putInt('x0', cx0 + 1); ost.putInt('y0', cy); ost.putInt('z0', cz0 + 1); ost.putInt('x1', cx0 + 3); ost.putInt('y1', cy + 2); ost.putInt('z1', cz0 + 3)
poneStore.put('n' + n0.id, ost)
// the world generator of 3.11 would put the castle here, but this land is older: nothing there
genSite(0, 'ruined_sorcerer', 'castle', n0.x + 50, 61, n0.z + 50)
check(RG.staleRec(server, 0) === old, 'Road I\'s record names a guardian it no longer has')
check(S.roadGuardianLock(server, 0) != null, 'and keeps the stone locked')
// the old shrine itself: a wall above its ground and the hollow arena under it (3.12.1: both go)
setBlock(oox + 5, 70, ooz + 5, 'minecraft:deepslate_bricks')
setBlock(oox + 23, ooy + 8, ooz + 23, 'minecraft:air')
setBlock(oox + 23, ooy + 27, ooz + 23, 'stodd:shrine_seal')
players = [Player('Zoro', n0.x, n0.z)]
ticks(400)
let t0 = store().getCompound('n' + n0.id)
check(t0.getString('state') === 'built' && t0.getString('boss') === 'ruined_sorcerer' && t0.getString('kind') === 'castle', 'Road I is handed to the Ruined Sorcerer: ' + JSON.stringify(t0.m))
check(cmds.some(c => /place template stodd:isle\/guard_castle /.test(c)), 'his castle built by commands')
check(blockAt(t0.getInt('px'), t0.getInt('py'), t0.getInt('pz')) === 'stodd:bride_coffin', 'the Bride\'s Coffin stands in it')
check(blockAt(ped.x, ped.y, ped.z) !== 'stodd:drowned_altar', 'the Prince\'s altar is gone: ' + blockAt(ped.x, ped.y, ped.z))
let bars = 0, stones = 0
for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) for (let y = 0; y <= 4; y++) {
  const id = blockAt(cx0 + i, cy + y, cz0 + j)
  if (id === 'minecraft:iron_bars') bars++
  if (id === 'stodd:road_poneglyph') stones++
}
check(bars === 0, 'his old cage is gone: ' + bars + ' bars left')
check(stones === 0, 'and the stone left it: ' + stones + ' blocks left')
check(blockAt(t0.getInt('cx0') + 1, t0.getInt('cy'), t0.getInt('cz0') + 1) === 'stodd:road_poneglyph' && t0.getBoolean('locked'), 'the stone is behind the castle\'s bars')
check(S.roadGuardianSites(server, 'ruined_sorcerer').length === 1, 'the sorcerer finds his coffin')
check(S.roadGuardianAt(level, n0.x, n0.z) === 'ruined_sorcerer', 'the island\'s guardian is the sorcerer now')
check(S.roadGuardianStale(server, 0) == null, 'nothing stale is left')
// 3.12.1: the old shrine came down before the castle went up
const ox1 = oox + 46, oz1 = ooz + 46
const razeFill = cmds.findIndex(c => c.includes('fill ' + oox + ' ' + (ooy + 24) + ' ' + ooz + ' ' + ox1 + ' ') && / minecraft:air$/.test(c))
const castleAt = cmds.findIndex(c => /place template stodd:isle\/guard_castle /.test(c))
check(razeFill >= 0 && castleAt > razeFill, 'the old shrine is razed before the castle is built: ' + razeFill + ' / ' + castleAt)
check(cmds.some(c => c.includes('fill ' + oox + ' ' + ooy + ' ' + ooz + ' ' + ox1 + ' ') && / minecraft:stone$/.test(c)), 'its underground arena is filled with stone')
check(cmds.some(c => c.includes('fill ' + oox + ' ' + (ooy + 23) + ' ' + ooz + ' ' + ox1 + ' ' + (ooy + 23) + ' ' + oz1 + ' minecraft:grass_block')), 'and topped with the island\'s ground')
check(blockAt(oox + 5, 70, ooz + 5) === 'minecraft:air' && blockAt(oox + 23, ooy + 27, ooz + 23) === 'minecraft:air', 'nothing of it stands above the ground')
check(blockAt(oox + 23, ooy + 8, ooz + 23) === 'minecraft:stone', 'and its arena is solid: ' + blockAt(oox + 23, ooy + 8, ooz + 23))
check(Object.keys(RG.razing).length === 0, 'the job is finished: ' + Object.keys(RG.razing))
check(cmds.some(c => /forceload add /.test(c)) && cmds.some(c => /forceload remove /.test(c)), 'its chunks were kept loaded while it came down')

// ---------------------------------------------------------------- 2b. a road 3.12 already handed over: the shrine still stands
// (its record is the castle's, built by commands; the old shrine is found by its seal floor and razed, once)
ticks(400)
check(t0.getInt('razed') === 1, 'a fresh castle record is looked round once and marked: ' + t0.getInt('razed'))
t0.putInt('razed', 0)
cmds.length = 0
const scx = n0.x - 102, scz = n0.z + 90, sox = scx - 23, soy = 42, soz = scz - 23
for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (i * i + j * j <= 30) setBlock(scx + i, soy + 27, scz + j, 'stodd:shrine_seal')
setBlock(sox + osp.ped[0], soy + osp.ped[1], soz + osp.ped[2], 'minecraft:cracked_stone_bricks')
setBlock(sox + 40, soy + 40, soz + 3, 'minecraft:deepslate_bricks')
setBlock(t0.getInt('px'), t0.getInt('py'), t0.getInt('pz'), 'stodd:bride_coffin')
ticks(900)
check(cmds.some(c => c.includes('fill ' + sox + ' ' + (soy + 24) + ' ' + soz + ' ' + (sox + 46) + ' ') && / minecraft:air$/.test(c)), 'the leftover shrine is found by its seal floor and razed: ' + cmds.filter(c => /fill/.test(c)).slice(0, 2).join(' ; '))
check(blockAt(scx, soy + 27, scz) === 'minecraft:air' && blockAt(sox + 40, soy + 40, soz + 3) === 'minecraft:air', 'nothing of it is left')
check(t0.getInt('razed') === 1, 'and the road is marked, so it is never looked for again')
check(blockAt(t0.getInt('px'), t0.getInt('py'), t0.getInt('pz')) === 'stodd:bride_coffin', 'the new castle is untouched')
cmds.length = 0
ticks(200)
check(!cmds.some(c => /fill/.test(c) && !/replace minecraft:air$/.test(c)), 'nothing more happens there (but the cage keeping its bars): ' + cmds.filter(c => /fill/.test(c) && !/replace minecraft:air$/.test(c)).slice(0, 2).join(' ; '))

// ---------------------------------------------------------------- 3. a beaten old road stays as it is
const beaten = new Tag()
Object.entries({ state: 'built', boss: 'vihitor_lesser', kind: 'temple', beatenBy: 'Nami' }).forEach(([k, v]) => beaten.putString(k, v))
beaten.putInt('node', nodes[2].id); beaten.putInt('road', 2); beaten.putBoolean('locked', false)
store().put('n' + nodes[2].id, beaten)
check(RG.staleRec(server, 2) == null, 'a road whose old guardian was beaten is not handed over')
players = [Player('Nami', nodes[2].x, nodes[2].z)]
cmds.length = 0
ticks(80)
check(store().getCompound('n' + nodes[2].id) === beaten && !cmds.some(c => /place template/.test(c)), 'and nothing is built there')

// ---------------------------------------------------------------- 4. a road 3.11 gave up on gets another go, once
const f311 = new Tag(); f311.putString('state', 'failed'); f311.putInt('node', nodes[3].id); f311.putInt('road', 3); f311.putInt('v', 386)
const f312 = new Tag(); f312.putString('state', 'failed'); f312.putInt('node', 999); f312.putInt('road', 3); f312.putInt('v', 3120)
store().put('n' + nodes[3].id, f311)
store().put('n999', f312)
;(handlers.loaded || []).forEach(h => h({ server: server }))
check(!store().contains('n' + nodes[3].id), 'a road an older version gave up on is tried again')
check(store().contains('n999'), 'one this version gave up on is not (until /stodd guardians build)')

check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
console.log((fails ? 'FAILED ' + fails + ' of ' : 'OK ') + checks + ' road guardian checks')
process.exit(fails ? 1 : 0)
