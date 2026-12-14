// STODD Core 4.0.8: mock run of the island waystones and their plazas (45_waystones.js, 69_waystone_plaza.js) - ONE
// central waystone to an island, even when Waystones' registry has not caught up with the stone STODD placed a moment ago
// (in game: two islands, or one island seen twice, each got a stone a few blocks apart, each with its own plaza), one
// plaza to an island, and /stodd waystone dedupe for a world that already has two.
// usage: node waystone_mock.js <server_scripts/stodd dir>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, get(k) { return this.m[k] }, getCompound(k) { return this.m[k] },
  putString(k, v) { this.m[k] = String(v) }, getString(k) { return typeof this.m[k] === 'string' ? this.m[k] : '' },
  putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 }, putBoolean(k, v) { this.m[k] = { bool: !!v } }, remove(k) { delete this.m[k] },
  getAllKeys() { return Object.keys(this.m) }
})
// the world: flat grass at y 64, air above; waystones as STODD places them (a two-block stone)
const blocks = {}
const bk = (x, y, z) => x + '|' + y + '|' + z
function blockAt(x, y, z) { const b = blocks[bk(x, y, z)]; if (b) return b; return { id: y <= 64 ? 'minecraft:grass_block' : 'minecraft:air' } }
const cmds = [], said = []
let registry = []           // Waystones' own registry: empty, as for a stone whose block entity has not started up yet
const server = { persistentData: new Tag(), getPlayerList: () => ({ getPlayers: () => players }), scheduleInTicks() { } }
const players = []
const level = { getBlock: (x, y, z) => blockAt(x, y, z), getSharedSpawnPos: () => ({ x: 5000, z: 5000 }), getServer: () => server, getPlayers: () => players }
function Player(name, x, z) {
  return { username: name, x, y: 65, z, age: 0, level, server, isSpectator: () => false, isOnGround: () => true, isInWater: () => false,
    getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, tell(t) { said.push(t.text) } }
}
function txt(...a) { const t = { text: a.join(''), append(x) { this.text += (x && x.text) || ''; return this } }; return t }
const T = new Proxy({ of: txt }, { get: (o, k) => o[k] || txt })
const handlers = {}
const on = name => fn => (handlers[name] = handlers[name] || []).push(fn)
// islands: A at (0, 0), and B - a neighbour (or the same land seen as another island) whose centre is 20 blocks away
const ISLANDS = { A: { key: 'isle:A', peakX: 0, peakZ: 0, theme: { id: 'wild' }, label: 'Zero Greatwood (wild)', rad: 80 },
                  B: { key: 'isle:B', peakX: 20, peakZ: 10, theme: { id: 'arcane' }, label: 'Zero Spire (arcane)', rad: 80 },
                  C: { key: 'isle:C', peakX: 400, peakZ: 0, theme: { id: 'wild' }, label: 'Far Isle (wild)', rad: 80 } }
let here = 'A'
const S = {
  ready: true, cfg: { waystones: {}, sky: { minY: 200 }, waystonePlaza: {} }, J: { CompoundTag: Tag },
  islandAt: () => ISLANDS[here], islandOrSkyAt: () => ISLANDS[here],
  run: (s, c) => {
    cmds.push(c)
    let m = /place feature (waystones:\w+) (-?\d+) (-?\d+) (-?\d+)/.exec(c)
    if (m) { blocks[bk(+m[2], +m[3], +m[4])] = { id: m[1] }; blocks[bk(+m[2], +m[3] + 1, +m[4])] = { id: m[1] } }
    m = /setblock (-?\d+) (-?\d+) (-?\d+) minecraft:air/.exec(c)
    if (m) delete blocks[bk(+m[1], +m[2], +m[3])]
  },
  log() { }, uuidOf: p => p.username,
  routeBuild: { tidy() { }, chunksLoaded: () => true, playerNear: () => false, blockIdAt: (lv, x, y, z) => blockAt(x, y, z).id, overworld: () => level,
    playersIn: () => players, hd: (a, b, c, d) => Math.hypot(a - c, b - d) }
}
const ctx = {
  global: { stodd: S }, console: { info() { }, warn: m => console.log('WARN ' + m), error: m => console.log('ERR ' + m), log() { } }, Text: T,
  PlayerEvents: { tick: on('ptick') }, ServerEvents: { tick: on('stick'), commandRegistry: on('cmd') },
  Java: { loadClass(n) {
    if (n === 'net.blay09.mods.waystones.core.WaystoneManager') return { get: () => ({ getWaystones: () => registry.map(w => ({ getDimension: () => ({ location: () => 'minecraft:overworld' }), getPos: () => ({ getX: () => w[0], getY: () => w[2], getZ: () => w[1] }) })) }) }
    if (n === 'stodd.core.mc.Worlds') return { of: () => ({ rules: { cityStyleAt: () => null, themeAt: () => ({ id: 'wild' }) }, index: 0 }), seed: () => 1 }
    if (n === 'stodd.core.gen.LogPoseBrain') return function () { this.here = (x, y, z) => ({ x: ISLANDS[here].peakX, z: ISLANDS[here].peakZ, sky: false, name: ISLANDS[here].label }) }
    throw new Error('no ' + n)
  } },
  Math, String, Number, Object, JSON, Array, RegExp, Map
}
vm.createContext(ctx)
;['45_waystones.js', '69_waystone_plaza.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }))
check(typeof S.waystoneNear === 'function' && typeof S.waystonePlaza === 'function' && typeof S.dedupeIslandWaystones === 'function', 'the scripts load')
const stones = () => Object.keys(blocks).filter(k => /waystones:/.test(blocks[k].id)).map(k => k.split('|').map(Number)).filter(q => !blocks[bk(q[0], q[1] - 1, q[2])] || !/waystones:/.test(blocks[bk(q[0], q[1] - 1, q[2])].id))
function visit(p, isl, ticks) { here = isl; for (let i = 0; i < ticks; i++) { p.age++; handlers.ptick.forEach(h => h({ player: p })) } }

// a player walks onto island A, away from its centre: A's stone is placed (Waystones has not registered it yet)
const p = Player('Combatweevil', 30, 30)
players.push(p)
visit(p, 'A', 600)
check(stones().length === 1, 'island A gets its waystone (' + stones().length + ')')
// ...then is seen on island B, whose centre is 22 blocks from A's: before 4.0.8 B got a stone of its own
visit(p, 'B', 600)
check(stones().length === 1, 'the neighbouring island does not get a second stone beside it (' + stones().map(q => q.join(' ')).join('; ') + ')')
check(String(server.persistentData.getCompound('stodd_ws').getString('isle:B')).indexOf('known:') === 0, 'B counts A\'s stone as its own')
// an island far away still gets its own
p.x = 420; p.z = 20
visit(p, 'C', 600)
check(stones().length === 2, 'a far island still gets its own (' + stones().length + ')')

// plazas: one to an island - a second stone near one with its plaza gets none
const [s1] = stones()
registry = stones().map(q => [q[0], q[2], q[1]])
blocks[bk(s1[0] + 14, 65, s1[2] + 5)] = { id: 'waystones:waystone' }; blocks[bk(s1[0] + 14, 66, s1[2] + 5)] = { id: 'waystones:waystone' }
registry.push([s1[0] + 14, s1[2] + 5, 65])
here = 'A'
check(S.waystonePlaza(level, [s1[0], s1[2], s1[1]], false) === 'built', 'the first stone gets its plaza')
check(S.waystonePlaza(level, [s1[0] + 14, s1[2] + 5, 65], false) === 'skip', 'a second stone 15 blocks away gets none')

// /stodd waystone dedupe: an island that already has two (a world from before 4.0.8) keeps the one nearest its centre
p.x = 5; p.z = 5
const msg = S.dedupeIslandWaystones(p)
const left = stones().filter(q => Math.hypot(q[0], q[2]) < 100)
check(left.length === 1 && left[0][0] === s1[0] && left[0][2] === s1[2], 'dedupe keeps the stone nearest the centre and takes the other away: ' + msg)
check(/removed 1/.test(msg) && /dedupe/.test(JSON.stringify(Object.keys(handlers))) === false && handlers.cmd.length >= 1, 'and says what it did')
check(S.dedupeIslandWaystones(p).indexOf('nothing to do') >= 0, 'run again: nothing to do')
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
