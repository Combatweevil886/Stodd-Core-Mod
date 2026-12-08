// STODD Core 4.0: mock run of 62_poneglyphs.js + 77_routes.js (no game) on a small Grand Line of six chains: every player
// is given a route (spread over the chains, an old player keeps the chain they sail), a Poneglyph leads the Log Pose onto
// the chain of the Road Poneglyph it names, a Road Poneglyph read after its guardian fell leads on to the next one, and
// /stodd route (show, lead, choose, follow / accept, set, list).
// usage: node route_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

// ---------------------------------------------------------------- the route: start, 6 chains of 20 islands, Raftel, Laugh Tale
// chain c runs north (z grows) at x = (c - 2.5) * 1000; Road Poneglyphs: I on chain 3 (index 5), II on 4 (9), III on 1 (13), IV on 0 (17)
const nodes = []
function mk(o) { const n = Object.assign({ id: nodes.length, kind: 1, chain: -1, index: 0, r: 120, road: -1, boss: 0, poneglyph: false, vihitor: false, name: null, next: [] }, o)
  n.bx = () => Math.round(n.x); n.bz = () => Math.round(n.z); n.special = () => n.kind !== 1; nodes.push(n); return n }
const start = mk({ kind: 0, x: 0, z: 0, r: 200, name: 'Dawn Island' })
const chainNodes = []
const ROADS = { 3: 5, 4: 9, 1: 13, 0: 17 }
const roads = []
for (let c = 0; c < 6; c++) {
  const ids = []
  for (let i = 0; i < 20; i++) {
    const n = mk({ chain: c, index: i, x: (c - 2.5) * 1000, z: 1000 + i * 1000, boss: i % 4 === 3 ? 1 : 0 })
    if (ROADS[c] === i) n.road = Object.keys(ROADS).map(Number).sort((a, b) => ROADS[a] - ROADS[b]).indexOf(c)
    ids.push(n.id)
  }
  chainNodes.push(ids)
}
nodes.forEach(n => { if (n.road >= 0) roads[n.road] = n })
const fake = mk({ kind: 2, x: 0, z: 22000, r: 200, name: 'Raftel' })
const laugh = mk({ kind: 3, x: 0, z: 25000, r: 200, name: 'Laugh Tale' })
const route = {
  nodes, roads, chainNodes, start, fake, laugh, p: { fakeName: 'Raftel', laughName: 'Laugh Tale' },
  chainCount: () => 6, near: () => [], node: i => nodes[i] || null,
  nodeAt: (x, z) => nodes.find(n => Math.hypot(n.x - x, n.z - z) <= n.r) || null,
  nodeOfKey: k => { const m = /^route:(\d+)$/.exec(k); return m ? nodes[Number(m[1])] : null }
}
check(roads.length === 4 && roads[0].chain === 3 && roads[3].chain === 0, 'the mock route has four Road Poneglyphs')

// ---------------------------------------------------------------- the game
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, getCompound(k) { if (!(k in this.m)) this.m[k] = new Tag(); return this.m[k] }, remove(k) { delete this.m[k] },
  getAllKeys() { return Object.keys(this.m) }, putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? String(this.m[k]) : '' },
  putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return k in this.m ? this.m[k] | 0 : 0 }, putIntArray(k, a) { this.m[k] = a.slice() }, getIntArray(k) { return this.m[k] || [] },
  getList(k) { const a = this.m[k] || []; return { size: () => a.length, getString: i => a[i] } }, putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }
})
let gameTime = 1000
const cmds = []
const level = { getGameTime: () => gameTime, dimension: 'minecraft:overworld', players: () => players, getServer: () => server, hasChunk: () => true }
const scheduled = []
const server = { persistentData: new Tag(), getAllLevels: () => [level], overworld: () => level, getPlayerList: () => ({ getPlayers: () => players }), scheduleInTicks: (t, f) => scheduled.push(f), tell() { } }
const players = []
function player(name, x, z) {
  const fpd = new Tag()
  const p = { username: name, uuid: name + '-uuid', x, z, level, server, msgs: [], getX() { return this.x }, getZ() { return this.z }, isSpectator: () => false,
    tell(t) { this.msgs.push(t.text) }, setStatusMessage(t) { this.msgs.push(t.text) }, getForgePersistentData: () => fpd, getPersistentData: () => new Tag(), fpd }
  players.push(p)
  return p
}
function pose(p) { return p.fpd.getCompound('PlayerPersisted').getCompound('stodd_logpose') }
const handlers = {}
function on(name) { return fn => { (handlers[name] = handlers[name] || []).push(fn) } }
const T = new Proxy({}, { get: (o, k) => (...a) => { const t = { text: a.join(''), append(x) { t.text += x.text; return t } }; return t } })

// a little brigadier: literal / argument nodes, then dispatch('stodd route follow Bob', source)
function lit(name) { return node('lit', name) }
function node(kind, name, type) {
  const n = { kind, name, type, kids: [], exec: null, req: null, then(c) { this.kids.push(c); return this }, executes(f) { this.exec = f; return this }, requires(f) { this.req = f; return this }, suggests() { return this } }
  return n
}
const roots = []
const PLAYER_ARG = { create: () => 'player', getResult: (ctx, k) => ctx.args[k] }
function dispatch(line, source) {
  const words = line.split(' ')
  let cands = roots.filter(r => r.name === words[0])
  const args = {}
  let cur = null
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    const pool = i === 0 ? cands : cur.kids
    let hit = pool.find(k => k.kind === 'lit' && k.name === w) || pool.find(k => k.kind === 'arg')
    // the same literal registered by several scripts: merge
    if (i === 0 && cands.length > 1) { const merged = lit(w); cands.forEach(c => merged.kids.push(...c.kids)); hit = merged }
    if (!hit) return 'no command'
    if (hit.req && !hit.req(source)) return 'denied'
    if (hit.kind === 'arg') args[hit.name] = hit.type === 'player' ? players.find(p => p.username === w) : w
    cur = hit
  }
  if (!cur.exec) return 'incomplete'
  return cur.exec({ source, args })
}
function source(p, op) {
  return { out: [], getPlayerOrException: () => p, hasPermission: () => !!op, sendSystemMessage(t) { this.out.push(t.text) }, getServer: () => server }
}

const ctx = {
  console: { info() { }, warn: m => { if (!/not found|PoseList/.test(m)) console.log('WARN ' + m) }, error: m => console.log('ERR ' + m), log() { } },
  Text: T, ServerEvents: { tick: on('tick'), commandRegistry: on('cmd') }, BlockEvents: { rightClicked: on('click') }, PlayerEvents: { loggedIn: on('login') },
  Java: { loadClass(n) {
    if (n === 'stodd.core.gen.Route') return { current: () => route, LAUGH: 3 }
    if (n === 'com.mojang.brigadier.arguments.StringArgumentType') return { word: () => 'word', getString: (c, k) => String(c.args[k]) }
    if (n === 'net.minecraft.core.BlockPos') return function () { }
    throw new Error('no ' + n)
  } }
}
ctx.global = ctx
let guardianLocked = {}
let crews = {}
const S = {
  ready: true, cfg: cfg, J: { CompoundTag: Tag, ResourceLocation: function (a, b) { this.s = a + ':' + b }, BuiltInRegistries: { BLOCK: { containsKey: () => true } } },
  run: (srv, c) => cmds.push(c), log: m => console.log('LOG ' + m), uuidOf: p => p.uuid,
  roadGuardianLock: (srv, k) => guardianLocked[k] ? 'The Guardian' : null,
  crewOf: p => crews[p.username] || null
}
ctx.global.stodd = S
vm.createContext(ctx)
for (const f of ['62_poneglyphs.js', '77_routes.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f })
const R = S.routeTest
check(R && S.routeLeadFromStone && S.routeLeadFromRoad, 'the route script loads')
;(handlers.cmd || []).forEach(h => h({ commands: { literal: lit, argument: (n, t) => node('arg', n, t) }, arguments: { PLAYER: PLAYER_ARG }, register: n => roots.push(n) }))
function login(p) { (handlers.login || []).forEach(h => h({ player: p, server })); while (scheduled.length) scheduled.shift()() }
function tick(n) { for (let i = 0; i < n; i++) (handlers.tick || []).forEach(h => h({ server })) }
function click(p, id, x, y, z) { let cancelled = false; (handlers.click || []).forEach(h => h({ player: p, block: { id, x, y, z }, hand: 'MAIN_HAND', cancel() { cancelled = true } })); gameTime += 100; return cancelled }
const key = n => 'route:' + n.id
const lock = p => pose(p).getString('Lock')
const chainOf = p => pose(p).contains('RouteChain') ? pose(p).getInt('RouteChain') : -1

// ---------------------------------------------------------------- 1. routes for new players: spread over the six chains
const fresh = []
for (let i = 0; i < 6; i++) { const p = player('P' + i, 10, 10); login(p); fresh.push(p) }
const got = fresh.map(chainOf)
check(got.every(c => c >= 0 && c < 6), 'every new player has a route: ' + got)
check(new Set(got).size === 6, 'six players on Dawn Island get six different routes: ' + got)
check(fresh.every(p => lock(p) === key(nodes[chainNodes[chainOf(p)][0]])), 'their Log Pose points at the first island of their route')
check(fresh[0].msgs.some(m => /Your route on the Grand Line is Route/.test(m)), 'and they are told: ' + fresh[0].msgs[0])
const p7 = player('P7', 0, 0); login(p7)
check(chainOf(p7) >= 0 && got.filter(c => c === chainOf(p7)).length === 1, 'a seventh player shares a route with just one other')
// joining again changes nothing
const before = chainOf(fresh[2]); login(fresh[2])
check(chainOf(fresh[2]) === before, 'a route is kept on the next join')

// ---------------------------------------------------------------- 2. an older world: a player out at sea keeps their chain
const old = player('Old', nodes[chainNodes[2][6]].x, nodes[chainNodes[2][6]].z)
login(old)
check(chainOf(old) === 2 && lock(old) === '', 'a player already sailing chain 2 is given chain 2, the Log Pose left alone')
const old2 = player('Old2', 0, 9500)   // at sea; recorded an island of chain 5
pose(old2).put('Seen', ['route:' + chainNodes[5][3]])
login(old2)
check(chainOf(old2) === 5, 'a player at sea keeps the chain of the newest route island they recorded: ' + chainOf(old2))

// ---------------------------------------------------------------- 3. back on Dawn Island the needle points at the route again
pose(fresh[1]).putString('Lock', '')
tick(100)
check(lock(fresh[1]) === key(nodes[chainNodes[chainOf(fresh[1])][0]]), 'on Dawn Island with no lock it points at the route\'s first island again')

// ---------------------------------------------------------------- 4. a Poneglyph on chain 2 leads onto Road Poneglyph I's chain (3)
const a = player('Ann', nodes[chainNodes[2][3]].x + 20, nodes[chainNodes[2][3]].z)
login(a)
check(chainOf(a) === 2, 'Ann sails chain 2')
click(a, 'stodd:poneglyph', a.x, 70, a.z)
check(pose(a).getInt('RouteGoal') === 0, 'the Poneglyph names Road Poneglyph I')
check(chainOf(a) === 3, 'her route is now its chain (3): ' + chainOf(a))
const ln = route.nodeOfKey(lock(a))
check(ln != null && ln.chain === 3 && ln.index <= 5 && ln.z >= a.z - 600, 'her Log Pose points at an island of chain 3 not behind her, before the Road Poneglyph: ' + lock(a) + (ln ? ' idx ' + ln.index : ''))
check(ln != null && ln.index === 3, 'the nearest one: index ' + (ln && ln.index))
check(a.msgs.some(m => /The glyphs set your course. Your Log Pose points at/.test(m) && /Route IV/.test(m)), 'she is told where and which route: ' + a.msgs.filter(m => /course/.test(m)))
// standing on that stretch of chain 3, another Poneglyph lets the Log Pose follow the chain unaided
a.x = nodes[chainNodes[3][3]].x; a.z = nodes[chainNodes[3][3]].z
click(a, 'stodd:poneglyph', a.x, 70, a.z)
check(lock(a) === '' && chainOf(a) === 3, 'on chain 3 before the Road Poneglyph: no lock, the needle follows the chain')
check(a.msgs.some(m => /You are on Route IV: your Log Pose follows it island by island to/.test(m)), 'and says so')

// ---------------------------------------------------------------- 5. Road Poneglyph I: barred, then read, then lead on to II
const r0 = roads[0]
a.x = r0.x; a.z = r0.z
guardianLocked[0] = true
click(a, 'stodd:road_poneglyph', r0.x, 70, r0.z)
check(pose(a).getIntArray('Roads').length === 0 && a.msgs.some(m => /Iron bars/.test(m)), 'behind bars while its guardian stands')
guardianLocked[0] = false
click(a, 'stodd:road_poneglyph', r0.x, 70, r0.z)
check(pose(a).getIntArray('Roads').join() === '0', 'read once the guardian has fallen')
check(pose(a).getInt('RouteGoal') === 1 && chainOf(a) === 4, 'it leads on to Road Poneglyph II, on chain 4: goal ' + pose(a).getInt('RouteGoal') + ' chain ' + chainOf(a))
const l2 = route.nodeOfKey(lock(a))
check(l2 != null && l2.chain === 4 && l2.index <= 9 && l2.index >= 4, 'her Log Pose points at chain 4 level with her: ' + (l2 && l2.index))
check(a.msgs.some(m => /name the next stone: Road Poneglyph II/.test(m)), 'she is told which stone is next')
// read again: the course is set again (after she cleared it)
pose(a).putString('Lock', '')
click(a, 'stodd:road_poneglyph', r0.x, 70, r0.z)
check(lock(a) === key(l2), 'reading it again sets the course again')

// ---------------------------------------------------------------- 6. all four read: on to Raftel along her route
pose(a).putIntArray('Roads', [0, 1, 2])
const r3 = roads[3]
a.x = r3.x; a.z = r3.z
click(a, 'stodd:road_poneglyph', r3.x, 70, r3.z)
check(pose(a).getIntArray('Roads').length === 4, 'all four read')
check(lock(a) === '' && chainOf(a) === 0, 'standing on chain 0 the Log Pose follows it on to Raftel: lock "' + lock(a) + '" chain ' + chainOf(a))
check(a.msgs.some(m => /All four read/.test(m)), 'and says so')
// a Poneglyph read now sends her on, too
click(a, 'stodd:poneglyph', nodes[chainNodes[0][18]].x, 70, nodes[chainNodes[0][18]].z)
check(a.msgs.some(m => /read all 4 Road Poneglyphs/.test(m)), 'a Poneglyph says all are read')
const e = player('Eve', nodes[chainNodes[5][10]].x, nodes[chainNodes[5][10]].z)
login(e); pose(e).putIntArray('Roads', [0, 1, 2, 3]); pose(e).putInt('RouteChain', 1); pose(e).putString('Lock', 'route:7')
click(e, 'stodd:poneglyph', e.x, 70, e.z)
check(chainOf(e) === 5 && lock(e) === '' && e.msgs.some(m => /On to Raftel. You are on Route VI/.test(m)), 'all read, a Poneglyph sends her on along the chain she is on: ' + chainOf(e))

// ---------------------------------------------------------------- 7. a Road Poneglyph behind you: pointed straight at it
const b = player('Ben', nodes[chainNodes[3][12]].x, nodes[chainNodes[3][12]].z)
login(b)
const lb = S.routeLeadFromRoad(b, -1)   // as if he needed Road I (chain 3, index 5), already past it
check(lb.road === 0 && route.nodeOfKey(lock(b)) === roads[0], 'past the Road Poneglyph on its chain, the needle points back at its island')

// ---------------------------------------------------------------- 8. commands
let src = source(a)
R.show(src, a)
check(src.out.some(m => /Your route: Route I/.test(m)), '/stodd route shows the route: ' + src.out[0])
src = source(fresh[0])
S.routeShowMine(src, fresh[0])
check(src.out.some(m => /Next Road Poneglyph: I on/.test(m)) && /^Your route: Route/.test(src.out[0]), 'under /stodd route: the route and the next Road Poneglyph: ' + src.out.join(' | '))
// choose: only on Dawn Island
src = source(fresh[0])
const want = (chainOf(fresh[0]) + 1) % 6
dispatch('stodd route choose ' + (want + 1), src)
check(chainOf(fresh[0]) === want && lock(fresh[0]) === key(nodes[chainNodes[want][0]]), 'on Dawn Island a player can choose another route')
src = source(a)
const ac = chainOf(a)
dispatch('stodd route choose 3', src)
check(chainOf(a) === ac && src.out.some(m => /only choose your route on Dawn Island/.test(m)), 'out at sea they cannot')
// follow a crewmate at once
crews.P3 = 'Strawhats'; crews.P4 = 'Strawhats'
src = source(fresh[3])
dispatch('stodd route follow P4', src)
check(chainOf(fresh[3]) === chainOf(fresh[4]), 'a crewmate follows at once')
// follow someone else: asked, then accepted
const c0 = chainOf(fresh[5])
src = source(fresh[5])
dispatch('stodd route follow Ben', src)
check(chainOf(fresh[5]) === c0 && b.msgs.some(m => /wants to sail your route/.test(m)), 'a stranger is only asked')
dispatch('stodd route accept P5', source(b))
check(chainOf(fresh[5]) === chainOf(b), 'and follows once they accept')
check(dispatch('stodd route accept P5', source(b)) === 0, 'a request is used once')
// operators
check(dispatch('stodd route set P0 2', source(fresh[1])) === 'denied', '/stodd route set is for operators')
dispatch('stodd route set P0 2', source(fresh[1], true))
check(chainOf(fresh[0]) === 1, 'an operator sets a route')
src = source(fresh[1], true)
dispatch('stodd route list', src)
check(src.out.length === 6 && src.out.some(m => /Route IV \(Road I\)/.test(m)), '/stodd route list: ' + src.out.join(' | '))
src = source(a)
pose(a).putString('Lock', 'route:5')
dispatch('stodd route lead', src)
check(lock(a) === '' && src.out.length === 0 && a.msgs.some(m => /Back on course/.test(m)), '/stodd route lead sets the course again')

// ---------------------------------------------------------------- 9. off: the old behaviour
const cfg2 = JSON.parse(JSON.stringify(cfg)); cfg2.poneglyphs = Object.assign({}, cfg2.poneglyphs, { leadAlongRoutes: false })
S.cfg = cfg2
vm.runInContext(fs.readFileSync(path.join(dir, '77_routes.js'), 'utf8'), ctx, { filename: '77_routes.js' })
const d = player('Dee', nodes[chainNodes[2][3]].x, nodes[chainNodes[2][3]].z)
click(d, 'stodd:poneglyph', d.x, 70, d.z)
check(lock(d) === key(roads[0]), 'leadAlongRoutes = false: straight at the Road Poneglyph island, as before')

for (const s of ['62_poneglyphs.js', '77_routes.js']) {
  const t = fs.readFileSync(path.join(dir, s), 'utf8')
  check(!/Math\.(PI|E|LN10|LN2|SQRT2)\b/.test(t), s + ' uses no Math constant (KubeJS\'s Rhino has none)')
}
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
