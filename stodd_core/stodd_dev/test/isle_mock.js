// Mock run (no game) of STODD Core 3.14.2's dimension isle work, on the REAL route's islands (IsleTest dump: every island of
// one seed's route with the type, lift and biome list the world generator gives it):
//   * 76_isle_test.js - /stodd test isles [type], /stodd test tp isle <type> [n], /stodd test isle;
//   * 40_islands.js   - a dimension isle's own creatures spawn on it even when it floats (the Aether's on the Aether and
//                       Blighted isles), nothing else themed does; a floating dimension isle says what it is;
//   * 53_locate.js    - /stodd locate aether / end / blight looks among the floating islands too and finds them there;
//   * 02_rules.js     - a type whose mod is missing has its band off for the world generator too.
// usage: node isle_mock.js <server_scripts/stodd dir> <cfg JSON from load_cfg.js> <islands JSON from IsleTest dump> <builtin content JSON>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
const D = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'))
const builtin = process.argv[5]
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }
const errors = []
const quiet = { info() { }, warn: m => { errors.push(String(m)); console.log('WARN ' + m) }, error: m => { errors.push(String(m)); console.log('ERR ' + m) }, log() { } }

// ------------------------------------------------------------------ the fake Java side, from the dump
function JList(a) { return { size: () => a.length, get: i => a[i], isEmpty: () => a.length === 0, _a: a } }
function JMap(o) {
  const ks = Object.keys(o)
  const it = arr => ({ iterator() { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] } } })
  return { isEmpty: () => ks.length === 0, size: () => ks.length, get: k => (k in o ? o[k] : null), keySet: () => it(ks),
    entrySet: () => it(ks.map(k => ({ getKey: () => k, getValue: () => o[k] }))) }
}
const ISL = D.islands.map(d => ({ cx: d.cx, cz: d.cz, peakX: d.px, peakZ: d.pz, radius: d.r, key: () => d.key, _d: d }))
function islandAt(x, z) {
  let best = null, bd = 1e18
  ISL.forEach(i => { const d = Math.hypot(i.cx - x, i.cz - z); if (d <= i.radius && d < bd) { bd = d; best = i } })
  return best
}
const SF = { seed: D.seed, rawIslands: () => ({ islandAt }), isLifted: i => i._d.lifted, isSunk: i => i._d.sunk }
const RULES = {
  themeAt(x, z, s) {
    if (s !== D.scriptSeed) throw new Error('wrong seed ' + s)
    const i = ISL.find(i => i.cx === x && i.cz === z)
    return i ? { id: i._d.type, name: i._d.name, color: i._d.color } : { id: 'wild', name: 'Wild', color: 'green' }
  },
  toString: () => 'stodd.core.gen.WorldRules@test'
}
let typeAtCalls = 0
const LISTS = {}
Object.keys(D.lists).forEach(k => { LISTS[k] = JList(D.lists[k]) })
const GROUNDS = {}
Object.keys(D.grounds).forEach(b => { GROUNDS[b] = JMap(D.grounds[b]) })
const IB = {
  lists: () => JMap(LISTS), listOf: t => LISTS[t] || null, groundByBiome: () => JMap(GROUNDS),
  typeAt(f, x, z) { typeAtCalls++; if (f !== SF) throw new Error('wrong field'); const i = islandAt(x, z); return i && i._d.listed ? i._d.type : null }
}
const Worlds = { of: lv => ({ skyField: SF }), seed: lv => D.scriptSeed }
const WR = { get: () => RULES, scriptSeed: s => D.scriptSeed }
const IBS = { status: () => 'on: test lists', isIslandSource: s => s === 'ours' }
const IG = { status: () => 'on: test ground' }
const IntArg = { integer: () => 'int', getInteger: (ctx, n) => ctx.args[n] }
const JAVA = { 'stodd.core.mc.Worlds': Worlds, 'stodd.core.gen.WorldRules': WR, 'stodd.core.gen.IslandBiomes': IB,
  'stodd.core.mc.IslandBiomeSource': IBS, 'stodd.core.mc.IslandGround': IG, 'com.mojang.brigadier.arguments.IntegerArgumentType': IntArg }
const Java = { loadClass(n) { if (JAVA[n]) return JAVA[n]; throw new Error('no class ' + n) } }

// chat text: every call returns a message that remembers its words and its click command
function Msg(t) { return { t: String(t), cmd: null, append(o) { this.t += o.t; if (o.cmd && !this.cmd) this.cmd = o.cmd; return this }, clickRunCommand(c) { this.cmd = c; return this }, hover() { return this }, color() { return this } } }
const Text = new Proxy({}, { get: () => s => Msg(s) })

// a tiny Brigadier: literals and arguments, run by path
function Node(name, arg) { return { name, arg, kids: {}, exec: null, then(n) { (this.kids[n.name] = this.kids[n.name] ? merge(this.kids[n.name], n) : n); return this }, executes(f) { this.exec = f; return this }, requires() { return this } } }
function merge(a, b) { Object.keys(b.kids).forEach(k => a.then(b.kids[k])); if (b.exec) a.exec = b.exec; return a }
const ROOT = Node('')
const Commands = { literal: n => Node(n), argument: (n, t) => Node(n, t) }
function run(p, line) {
  let node = ROOT, args = {}
  for (const w of line.replace(/^\//, '').split(' ')) {
    let next = node.kids[w]
    if (!next) { next = Object.values(node.kids).find(k => k.arg); if (next) args[next.name] = Number(w) }
    if (!next) throw new Error('no command ' + line + ' at ' + w)
    node = next
  }
  if (!node.exec) throw new Error('not runnable: ' + line)
  p.said.length = 0
  return node.exec({ source: p.src, args })
}

// ------------------------------------------------------------------ the world and a player
const cmds = []
const server = { persistentData: {}, scheduleInTicks(n, f) { f() } }
let BIOME = 'minecraft:plains', BLOCKS = {}
const level = {
  dimension: 'minecraft:overworld',
  getBiome: pos => ({ unwrapKey: () => ({ get: () => ({ location: () => BIOME }) }) }),
  getBlock: (x, y, z) => { const id = BLOCKS[y] || 'minecraft:air'; return { id, getBlockState: () => ({ isAir: () => id === 'minecraft:air', isSolid: () => !/short_grass|fern/.test(id) }) } },
  getChunkSource: () => ({ getGenerator: () => ({ getBiomeSource: () => 'ours' }) })
}
function Player(name, x, y, z) {
  const said = []
  const p = { username: name, x, y, z, level, server, said, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z },
    blockPosition() { return { x: Math.floor(this.x), y: Math.floor(this.y), z: Math.floor(this.z) } } }
  p.src = { sendSystemMessage: m => said.push(m), getPlayerOrException: () => p }
  return p
}
const S = {
  ready: true, cfg,
  run: (s, c) => cmds.push(c), log: m => { errors.push(String(m)); console.log('LOG ' + m) }, uuidOf: e => e.username,
  routeNow: () => ({ size: () => D.nodes.length, node: i => ({ id: D.nodes[i][0], bx: () => D.nodes[i][1], bz: () => D.nodes[i][2] }) }),
  routeInfo: (lv, n) => ({ name: 'Isle #' + n.id }),
  routeBuild: { hd: (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz), compass: () => 'S' },
  themeById: id => cfg.islandThemes.find(t => t.id === id) || null
}
const handlers = {}
const on = n => f => { (handlers[n] = handlers[n] || []).push(f) }
function context(extra) {
  const ctx = Object.assign({ console: quiet, Text, Java, ServerEvents: { commandRegistry: on('cmd'), tick: on('tick') }, PlayerEvents: { tick: on('ptick'), loggedOut: on('out') },
    EntityEvents: { spawned: on('spawned') } }, extra || {})
  ctx.global = ctx
  return ctx
}
function load(file, ctx) { vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8'), ctx, { filename: file }) }

// ================================================================== 76_isle_test.js
const c76 = context()
c76.global.stodd = S
load('76_isle_test.js', c76)
check(S.isleTest && typeof S.isleTest.islands === 'function', '76_isle_test.js loads')
handlers.cmd.forEach(f => f({ commands: Commands, register: n => ROOT.then(n) }))
const test = ROOT.kids.stodd && ROOT.kids.stodd.kids.test
check(test && test.kids.isles && test.kids.isle && test.kids.tp && test.kids.tp.kids.isle, 'the commands are registered: /stodd test isles, isle, tp isle')
const visible = cfg.islandThemes.filter(t => !t.hidden).map(t => t.id)
check(visible.every(t => test.kids.isles.kids[t] && test.kids.tp.kids.isle.kids[t] && Object.values(test.kids.tp.kids.isle.kids[t].kids).some(k => k.arg)),
  'every island type has /stodd test isles <type> and /stodd test tp isle <type> [n]')
check(!test.kids.isles.kids.one_piece, 'not the hidden one_piece')

const DIMS = Object.keys(D.lists)
const byType = t => D.islands.filter(i => i.type === t)
const near = (t, x, z) => byType(t).map(i => ({ i, d: Math.hypot(i.cx - x, i.cz - z) })).sort((a, b) => a.d - b.d)
const list = S.isleTest.islands(level)
check(list.length === D.islands.length, 'every island of the route is read: ' + list.length + ' of ' + D.islands.length)
DIMS.forEach(t => check(list.filter(i => i.type === t).length === byType(t).length && byType(t).length > 0, 'the ' + t + ' islands: ' + byType(t).length))

const P = Player('Tester', D.start[0] + 0.5, 70, D.start[1] + 0.5)
run(P, 'stodd test isles')
const said = () => P.said.map(m => m.t)
check(said().some(t => /Island biome layer: on: test lists/.test(t)) && said().some(t => /Ground swap: on: test ground/.test(t)), 'the summary says whether the biome layer and the ground swap are on')
DIMS.forEach(t => {
  const name = cfg.islandThemes.find(x => x.id === t).name
  const line = P.said.find(m => m.t.indexOf(name + '  ' + byType(t).length + ' on the route') === 0)
  const n0 = near(t, P.x, P.z)[0].i
  check(line && line.cmd === '/stodd test tp isle ' + t && line.t.indexOf('Isle #' + n0.node + '  ' + n0.cx + ', ' + n0.cz) > 0,
    'the summary line of ' + t + ': count, the nearest and a click to go: ' + (line && line.t))
})
const fl = byType('aether').filter(i => i.lifted).length
check(fl > 0 && said().some(t => t.indexOf('Aether Isle  ' + byType('aether').length + ' on the route (' + fl + ' floating)') === 0), 'the Aether isles are said to float')

run(P, 'stodd test isles aether')
const rows = P.said.filter(m => /^\d+\. /.test(m.t))
const want = near('aether', P.x, P.z).slice(0, 8)
check(rows.length === want.length && rows.every((m, k) => m.t.indexOf('Isle #' + want[k].i.node + '  ' + want[k].i.cx + ', ' + want[k].i.cz) > 0 && m.cmd === '/stodd test tp isle aether ' + (k + 1)),
  'the list of one type: nearest first, each a click to go there')
check(rows.some(m => /floating/.test(m.t)), 'and says which float')

function lastTp(name) {
  const c = cmds.filter(c => new RegExp(' tp ' + name + ' ').test(c)).pop()
  const m = c && c.match(/ tp \S+ (-?\d+) (-?\d+) (-?\d+)$/)
  return m ? { x: +m[1], y: +m[2], z: +m[3] } : null
}
cmds.length = 0
check(run(P, 'stodd test tp isle aether') === 1, '/stodd test tp isle aether runs')
let a1 = near('aether', P.x, P.z)[0].i, t1 = lastTp('Tester')
check(t1 && t1.x === a1.px && t1.z === a1.pz && t1.y === (a1.lifted ? 318 : 200), 'to the nearest Aether Isle\'s peak, high over it (it floats): ' + JSON.stringify(t1) + ' vs ' + a1.px + ',' + a1.pz)
check(cmds.some(c => /spreadplayers -?\d+ -?\d+ 0 6 false Tester/.test(c)) && cmds.some(c => /slow_falling/.test(c)), 'then set down on its land, slow falling meanwhile')
check(said().some(t => /Aether Isle: Isle #\d+ at .*floating/.test(t)), 'and told where: ' + said().join(' | '))
cmds.length = 0
run(P, 'stodd test tp isle twilight')
let tw = near('twilight', P.x, P.z), t2 = lastTp('Tester')
check(t2 && t2.x === tw[0].i.px && t2.y === 200, 'a Twilight Isle is on the ground: over it at y 200')
// standing on that Twilight Isle, the same command goes on to the next one; with a number, that one of the list
P.x = tw[0].i.cx; P.z = tw[0].i.cz
const tw2 = near('twilight', P.x, P.z)
cmds.length = 0
run(P, 'stodd test tp isle twilight')
let t3 = lastTp('Tester')
check(t3 && t3.x === tw2[1].i.px && t3.z === tw2[1].i.pz && said().some(t => /Skipped the one you are on/.test(t)), 'from a Twilight Isle the command goes on to the next one')
cmds.length = 0
run(P, 'stodd test tp isle twilight 1')
check(lastTp('Tester').x === tw2[0].i.px, 'tp isle twilight 1 is the first of the list (the one you are on)')
run(P, 'stodd test tp isle twilight 3')
check(lastTp('Tester').x === tw2[2].i.px, 'tp isle twilight 3 is the third')
check(run(P, 'stodd test tp isle distortion 999') === 0 && said().some(t => /only \d+ Distortion Isle/.test(t)), 'asking for more than there are says so')

// /stodd test isle: on an Aether Isle, its biome and the dimension's own ground
const A = byType('aether').find(i => i.lifted)
P.x = A.px + 0.5; P.z = A.pz + 0.5; P.y = 201
BIOME = 'aether:skyroot_meadow'; BLOCKS = { 201: 'minecraft:air', 200: 'aether:aether_grass_block' }
run(P, 'stodd test isle')
check(said().some(t => /^Aether Isle  \(aether\)  floating/.test(t)), 'the island under you: its type, floating: ' + said()[1])
check(said().some(t => /Biome here: aether:skyroot_meadow  - one of this isle's 11 biomes/.test(t)), 'the biome is one of the isle\'s')
check(said().some(t => /Under your feet: aether:aether_grass_block \(y 200\)  - the dimension's own ground/.test(t)), 'the ground is the Aether\'s own: ' + said().join(' | '))
check(said().some(t => /Creatures of aether, aether_redux spawn on this isle/.test(t)), 'whose creatures spawn there')
BLOCKS = { 201: 'minecraft:short_grass', 200: 'minecraft:grass_block' }
run(P, 'stodd test isle')
check(said().some(t => /Under your feet: minecraft:grass_block \(y 200\)  - still vanilla: it should be aether:aether_grass_block/.test(t)), 'grass that was not swapped is called out (through the plant on it)')
BIOME = 'minecraft:ocean'
run(P, 'stodd test isle')
check(said().some(t => /NOT one of this isle's biomes/.test(t)), 'a biome that is not the isle\'s is called out')
// on a Twilight Wilds thornland: deadrock
const W = byType('twilight_wilds')[0]
P.x = W.px; P.z = W.pz; P.y = 80; BIOME = 'twilightforest:thornlands'; BLOCKS = { 79: 'twilightforest:weathered_deadrock' }
run(P, 'stodd test isle')
check(said().some(t => /^Twilight Wilds  \(twilight_wilds\)  on the ground/.test(t)) && said().some(t => /weathered_deadrock .*the dimension's own ground/.test(t)), 'a Twilight Wilds thornland: deadrock is its own ground')
check(said().some(t => /Creatures of twilightforest spawn on this isle/.test(t)), 'the Wilds host the Twilight Forest\'s creatures')
// an ordinary island
const O = D.islands.find(i => i.type === 'woodland' && !i.lifted)
P.x = O.px; P.z = O.pz; BIOME = 'minecraft:forest'; BLOCKS = { 79: 'minecraft:grass_block' }
run(P, 'stodd test isle')
check(said().some(t => /^Woodland Isle  \(woodland\)/.test(t)) && said().some(t => /no biome list/.test(t)), 'an ordinary island says it has no biome list')
P.x = 3990; P.z = -1990
run(P, 'stodd test isle')
check(said().some(t => /you are at sea/.test(t)), 'at sea')

// ================================================================== 40_islands.js: the spawn gate and the floating isles' names
const lifted = D.islands.filter(i => i.lifted)
const API = {
  version: () => 6, configure: () => null, centre: () => null,
  skyIslandsIn(lv, x0, z0, size) { return lifted.filter(i => i.cx >= x0 && i.cx < x0 + size && i.cz >= z0 && i.cz < z0 + size).map(i => [i.cx, i.cz, i.r]) }
}
// the island registry's NBT (40_islands.js keeps its centres in the server's persistent data)
function NList() { const a = []; return { size: () => a.length, getString: i => a[i], add: v => a.push(v) } }
function Tag() {
  const m = {}
  return { contains: k => k in m, put: (k, v) => { m[k] = v }, putString: (k, v) => { m[k] = v }, getString: k => m[k] || '', putInt: (k, v) => { m[k] = v },
    getInt: k => m[k] || 0, getCompound: k => m[k], getList: k => { if (!(k in m)) m[k] = NList(); return m[k] } }
}
const S40 = Object.assign({}, S, { API, activeThemes: cfg.islandThemes, themeMods: {}, J: { CompoundTag: function () { return Tag() } }, ns: id => String(id).split(':')[0], typeId: e => e.type })
delete S40.themeById
const NBT = { 'net.minecraft.nbt.ListTag': function () { return NList() }, 'net.minecraft.nbt.StringTag': { valueOf: s => s } }
// (no SinglePointContext here: 40_islands.js says so and reads no continents, which these checks do not need)
const c40 = context({ console: Object.assign({}, quiet, { warn: m => { if (!/no SinglePointContext/.test(m)) quiet.warn(m) } }),
  Java: { loadClass(n) { if (NBT[n]) return NBT[n]; if (JAVA[n]) return JAVA[n]; throw new Error('no class ' + n) } } })
c40.global.stodd = S40
c40.global.stoddKindOf = t => (t && t.kind) || 'plain'
const lv40 = Object.assign({}, level, { getSeed: () => D.seed, server: { persistentData: Tag() } })
load('40_islands.js', c40)
check(typeof S40.allowedAt === 'function' && typeof S40.dimIsleAt === 'function', '40_islands.js loads')
const minY = (cfg.sky && cfg.sky.minY) || 140
const AE = byType('aether').find(i => i.lifted), BL = byType('blight').find(i => i.lifted), TW = byType('twilight')[0], TWW = byType('twilight_wilds')[0], EN = byType('end').find(i => i.lifted)
const PLAIN = D.islands.find(i => i.lifted && !i.listed)
check(AE && BL && TW && TWW && EN && PLAIN, 'the dump has floating Aether, Blighted and Ender isles, Twilight isles and a floating ordinary island')
check(S40.dimIsleAt(lv40, AE.px, AE.pz) === 'aether' && S40.dimIsleAt(lv40, TW.cx, TW.cz) === 'twilight' && S40.dimIsleAt(lv40, PLAIN.cx, PLAIN.cz) == null,
  'dimIsleAt: the generator\'s type of a dimension isle, nothing on an ordinary one')
check(S40.dimIsleAt(Object.assign({}, lv40, { dimension: 'minecraft:the_nether' }), AE.px, AE.pz) == null, 'and nothing outside the overworld')
check(S40.allowedAt(lv40, AE.px, AE.pz, 'aether', minY + 15) === true, 'an Aether creature spawns on a floating Aether Isle, high up (it was turned away: nothing themed on a sky island)')
check(S40.allowedAt(lv40, AE.px, AE.pz, 'aether_redux', minY - 20) === true, 'an Aether Redux creature too, lower down on it')
check(S40.allowedAt(lv40, BL.px, BL.pz, 'aether', minY + 15) === true, 'the Blighted Isle hosts the Aether\'s creatures')
check(S40.allowedAt(lv40, AE.px, AE.pz, 'jujutsucraft', minY + 15) === false && S40.allowedAt(lv40, AE.px, AE.pz, 'twilightforest', minY + 15) === false, 'other themed creatures stay off it')
check(S40.allowedAt(lv40, TW.px, TW.pz, 'twilightforest', 70) === true && S40.allowedAt(lv40, TWW.px, TWW.pz, 'twilightforest', 70) === true, 'the Twilight Forest\'s creatures on the Twilight isles')
check(S40.allowedAt(lv40, TW.px, TW.pz, 'aether', 70) === false, 'the Aether\'s not on a Twilight Isle')
check(S40.allowedAt(lv40, PLAIN.px, PLAIN.pz, 'aether', minY + 15) === false, 'a floating ordinary island still takes no themed creature')
check(S40.allowedAt(lv40, AE.px, AE.pz, 'minecraft', minY + 15) === true, 'ungated creatures are not asked about')
// 4.0: fewer natural spawns on the dimension isles (dimensions.isleSpawnShare: the End's packs were a crowd)
{
  const ev = (x, z) => ({ getLevel: () => ({ getLevel: () => lv40 }), getX: () => x, getY: () => minY + 15, getZ: () => z })
  const realRandom = Math.random
  let kept = 0, keptPlain = 0, keptAe = 0
  const N = 2000
  let seq = 0
  Math.random = () => ((seq++ * 0.6180339887) % 1)
  for (let k = 0; k < N; k++) {
    if (!S40.thinIsleSpawn(ev(EN.px, EN.pz), {})) kept++
    if (!S40.thinIsleSpawn(ev(PLAIN.px, PLAIN.pz), {})) keptPlain++
    if (!S40.thinIsleSpawn(ev(AE.px, AE.pz), {})) keptAe++
  }
  Math.random = realRandom
  const share = (S40.cfg.dimensions.isleSpawnShare || {}).end
  check(typeof S40.thinIsleSpawn === 'function' && share === 0.3, 'dimensions.isleSpawnShare reaches the script (end 0.3)')
  check(Math.abs(kept / N - share) < 0.03, 'an Ender Isle keeps about 30% of its natural spawns: ' + (kept / N))
  check(keptPlain === N && keptAe === N, 'an ordinary island and the Aether Isle (not listed) keep every one: ' + keptPlain + ', ' + keptAe)
}
// 4.0: a mixed isle's name in two colours ("colors"), any other in its type's colour
{
  const j1 = JSON.parse(S40.enteringJson({ label: 'Brimstone Void (Riftwar Isle)', theme: { color: 'red', colors: ['red', 'dark_purple'] } }))
  check(Array.isArray(j1) && j1[1].text === 'Brimstone' && j1[1].color === 'red' && j1[2].text === ' Void (Riftwar Isle)' && j1[2].color === 'dark_purple',
    'a mixed isle\'s name: first word in the first colour, the rest in the second: ' + JSON.stringify(j1))
  const j2 = JSON.parse(S40.enteringJson({ label: 'Hellforge (Nether Isle)', theme: { color: 'red' } }))
  check(j2.text === 'Now entering Hellforge (Nether Isle)' && j2.color === 'red', 'an ordinary island keeps one colour')
  const mixed = cfg.islandThemes.filter(t => /^mixed_/.test(t.id))
  check(mixed.length === 3 && mixed.every(t => t.bossShare === 0.7 && t.colors.length === 2),
    'the three mixed isle types reach the scripts with their two colours and a 70% boss share: ' + mixed.map(t => t.id))
}
// the floating isles' names
const skyEntry = i => ({ x: i.cx, z: i.cz, rad: i.r, sky: true, key: 'sky:' + i.cx + ',' + i.cz, info: null })
const ai = S40.skyInfo(lv40, skyEntry(AE)), pi = S40.skyInfo(lv40, skyEntry(PLAIN)), ei = S40.skyInfo(lv40, skyEntry(EN))
check(ai.isle && ai.isle.id === 'aether' && /\(Aether Isle, floating\)$/.test(ai.label) && ai.theme.id === 'sky', 'a floating Aether Isle says what it is (theme stays Sky): ' + ai.label)
check(ei.isle && ei.isle.id === 'end' && /\(Ender Isle, floating\)$/.test(ei.label), 'so does a floating Ender Isle: ' + ei.label)
check(pi.isle == null && /\(Sky\)$/.test(pi.label), 'an ordinary floating island is still Sky: ' + pi.label)

// ================================================================== 53_locate.js: floating dimension isles are found
const S53 = Object.assign({}, S40)
const asked = []
const entries = [{ e: { x: PLAIN.cx, z: PLAIN.cz, sky: true }, d: 100 }, { e: { x: AE.cx, z: AE.cz, sky: true }, d: 300 }, { e: { x: TW.cx, z: TW.cz }, d: 200 }]
S53.islandsNear = (lv, x, z, R, budget, withSky) => { asked.push(!!withSky); return { list: entries.filter(it => withSky || !it.e.sky), complete: true } }
S53.islandInfo = (lv, e) => e.sky ? S40.skyInfo(lv40, Object.assign({ rad: 100, key: 'k' + e.x, info: null }, e)) : { theme: { id: D.islands.find(i => i.cx === e.x && i.cz === e.z).type }, ocean: false, label: 'ground isle' }
S53.themeById = S.themeById
const c53 = context()
c53.global.stodd = S53
load('53_locate.js', c53)
check(S53.locateTargets && S53.locateTargets.aether && S53.locateTargets.aether.lifts && S53.locateTargets.end.lifts && S53.locateTargets.blight.lifts && !S53.locateTargets.twilight.lifts,
  'the Aether, Ender and Blighted targets look among the floating islands (Twilight does not)')
const told = []
const LP = { username: 'Tester', x: 0, z: 0, level: lv40, server, tell: m => told.push(m.t), getX: () => 0, getZ: () => 0 }
function locate(what, mode) {
  told.length = 0; asked.length = 0; cmds.length = 0
  S53.locateStart(LP, what, mode)
  for (let k = 0; k < 6; k++) handlers.ptick.slice(-1)[0]({ player: LP })
  return told.slice(1)
}
let out = locate('aether', 'find')
check(asked.every(w => w) && out.length === 1 && out[0].indexOf('(Aether Isle, floating) at ' + AE.cx + ', ' + AE.cz + ' (up in the sky)') > 0, '/stodd locate aether finds the floating Aether Isle (not the ordinary sky island nearer): ' + out.join(' | '))
out = locate('twilight', 'find')
check(asked.every(w => !w) && out.length === 1 && out[0].indexOf('ground isle at ' + TW.cx + ', ' + TW.cz) > 0, '/stodd locate twilight still looks on the ground only: ' + out.join(' | '))
locate('aether', 'tp')
check(cmds.some(c => new RegExp('tp Tester ' + AE.cx + ' ' + ((cfg.locate && cfg.locate.tpHeight) || 262) + ' ' + AE.cz).test(c)), '/stodd locate aether tp goes up to it: ' + cmds.join(' | '))
out = locate('sky', 'find')
check(out.length === 1 && out[0].indexOf(' at ' + PLAIN.cx + ', ') > 0, '/stodd locate sky still finds the nearest floating island of any kind')

// ================================================================== 02_rules.js: a type whose mod is missing
const cR = { console: quiet }
cR.global = cR
cR.Java = { loadClass(n) { if (n === 'stodd.core.content.Content') { const t = fs.readFileSync(builtin, 'utf8'); return { scriptJson: () => t, version: () => 1, problems: () => '[]', dir: () => 'config/stodd/content' } } throw new Error('no ' + n) } }
vm.createContext(cR)
;['00_config.js', '01_content.js', '02_rules.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), cR, { filename: f }))
const C2 = cR.global.stodd.cfg
const all = cR.global.stoddWorldRules(C2)
const some = cR.global.stoddWorldRules(C2, C2.islandThemes.map(t => t.id).filter(id => id !== 'distortion' && id !== 'aether'))
const band = (w, id) => w.bands.find(b => b.id === id)
check(['twilight', 'twilight_wilds', 'aether', 'blight', 'distortion', 'nether', 'end'].every(id => band(all, id) && band(all, id).on), 'every dimension isle band is on with every mod')
check(!band(some, 'distortion').on && !band(some, 'aether').on && band(some, 'twilight').on && band(some, 'blight').on && band(some, 'city').on,
  'without their mods the Distortion and Aether bands are off for the generator too; the others stay on')
check(JSON.stringify(band(some, 'aether').lo) === JSON.stringify(band(all, 'aether').lo) && band(some, 'blight').lo === band(all, 'blight').lo, 'and no other band moves')

check(errors.length === 0, 'no errors: ' + errors.join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
