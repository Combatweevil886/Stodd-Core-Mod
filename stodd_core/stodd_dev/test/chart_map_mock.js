// STODD Core 4.0.6: mock run of 83_chart_map.js (no game) - what it sends to the player's game for Xaero's World Map:
// Dawn Island and the islands sailed (done), the one the Log Pose points at (next), chartMap.fogAhead islands after it
// (fog, nameless), nothing further, never Laugh Tale (only the H line that paints it over), a Poneglyph's lead onto another
// chain, a player with no route yet, and sending only when the chart changed.
// usage: node chart_map_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

// the defaults in the script are the ones world.toml is written with (stodd_config/schema.json)
const schema = JSON.parse(fs.readFileSync(path.join(dir, '../../../../stodd_config/schema.json'), 'utf8'))
const defs = {}
schema.files.forEach(f => (f.entries || f.items || []).forEach(e => { if (e.t === 'key' && /^chartMap\./.test(e.path)) defs[e.key] = e.def }))

// the route: Dawn Island, two chains of 10 islands (chain c at x = c * 3000), Raftel, Laugh Tale
const nodes = []
function mk(o) { const n = Object.assign({ id: nodes.length, chain: -1, index: -1, r: 120, road: -1, poneglyph: false, name: null }, o); nodes.push(n); return n }
const start = mk({ x: 0, z: 0, r: 200, name: 'Dawn Island' })
const chainNodes = [[], []]
for (let c = 0; c < 2; c++) for (let i = 0; i < 10; i++) {
  const n = mk({ chain: c, index: i, x: c * 3000, z: 1000 + i * 1000, name: 'Isle ' + c + '-' + i, road: c === 0 && i === 4 ? 1 : -1, poneglyph: c === 0 && i === 2 })
  chainNodes[c].push(n.id)
}
const fake = mk({ x: 0, z: 12000, r: 200, name: 'Raftel' })
const laugh = mk({ x: 0, z: 15000, r: 200, name: 'Laugh Tale' })
const route = { start, fake, laugh, chainNodes, fogRadius: 840, node: i => nodes[i], nodeOfKey: k => { const m = /^route:(\d+)$/.exec(k); return m ? nodes[+m[1]] : null } }

function Tag() { this.m = {} }
Object.assign(Tag.prototype, { putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' } })
const handlers = {}
const on = name => (a, b) => { const fn = b || a; (handlers[name] = handlers[name] || []).push(fn) }
const sentData = []
function player(name) {
  const p = { name, chain: 0, seen: [], lock: '', age: 0, level: {}, server: { scheduleInTicks: (t, f) => f() },
    sendData(ch, tag) { sentData.push({ p: name, ch, d: tag.getString('d') }) } }
  return p
}
const S = {
  ready: true, cfg,
  J: { CompoundTag: Tag },
  log() { },
  uuidOf: p => p.name + '-uuid',
  routeNow: () => route,
  routeChainOf: p => p.chain,
  routeInfo: (level, n) => ({ key: 'route:' + n.id, name: n.name, x: n.x, z: n.z }),
  // newest first, as 61_route_world.js lists them
  logPoseRecorded: p => p.seen.slice().reverse().map(id => ({ key: 'route:' + id, name: nodes[id].name, x: nodes[id].x, z: nodes[id].z })),
  poseData: p => ({ getString: k => k === 'Lock' ? p.lock : '', contains: k => k === 'RouteGoal' && p.goal != null, getInt: k => p.goal, getList: () => ({ size: () => p.seen.length }) })
}
const errors = []
const ctx = vm.createContext({
  global: { stodd: S }, console: { info() { }, warn: m => errors.push(m), error: m => errors.push(m), log() { } },
  PlayerEvents: { loggedIn: on('in'), loggedOut: on('out'), tick: on('tick') },
  NetworkEvents: { dataReceived: on('data') },
  ServerEvents: { commandRegistry: on('cmd') },
  Text: new Proxy({}, { get: () => s => ({ text: s, append(t) { this.text += t.text; return this } }) }),
  Math, String, Number, Object, JSON
})
vm.runInContext(fs.readFileSync(path.join(dir, '83_chart_map.js'), 'utf8'), ctx, { filename: '83_chart_map.js' })
const T = S.chartMapTest
check(T != null && errors.length === 0, 'the script loads: ' + errors.join(' | '))

function parse(text) {
  return text.split('\n').filter(l => l).map(l => l.split('\t'))
}
const isl = rows => rows.filter(r => r[0] === 'I')
const c0 = chainNodes[0]

// a new player on chain 0: Dawn Island sailed, the first island next, three in fog, nothing more, Laugh Tale only hidden
const a = player('Ann')
handlers.in.forEach(h => h({ player: a }))
check(sentData.length === 1 && sentData[0].ch === 'stodd_chart', 'sent on joining, on channel stodd_chart')
let rows = parse(sentData[0].d)
let I = isl(rows)
check(I.length === 5 && I[0][5] === 'Dawn Island' && I[0][4] === 'done', 'Dawn Island, then four more: ' + I.map(r => r[4] + ':' + r[5]).join(', '))
check(I[1][4] === 'next' && I[1][5] === 'Isle 0-0', 'the first island of the route is next')
check(I.slice(2).every(r => r[4] === 'fog' && r[5] === 'Fog' && r[6] === '-'), 'three islands under fog, nameless and unmarked')
check(!I.some(r => /Laugh Tale|Raftel/.test(r[5])) && !rows.some(r => r[0] === 'I' && +r[2] === 15000), 'no Laugh Tale on the chart (nor Raftel yet)')
const H = rows.filter(r => r[0] === 'H')
check(H.length === 1 && +H[0][1] === 0 && +H[0][2] === 15000 && +H[0][3] >= 840, 'Laugh Tale and its fog ring are painted over: ' + JSON.stringify(H))
const L = rows.filter(r => r[0] === 'L')
check(L.length === 4 && L[0][7] === 'next' && L.slice(1).every(r => r[7] === 'fog'), 'the legs: dashed to the next island, faint into the fog: ' + L.map(r => r[7]).join(','))

// nothing changed: nothing sent; a tick on the refresh beat after sailing three islands sends the new chart
check(JSON.stringify(T.cfg) === JSON.stringify(Object.assign({}, T.cfg, defs)) && Object.keys(defs).length === 4, 'the script\'s defaults match world.toml\'s: ' + JSON.stringify(defs))
const every = Math.max(20, Math.round(T.cfg.refreshSeconds * 20))
a.age = every + 7
handlers.tick.forEach(h => h({ player: a }))
check(sentData.length === 1, 'nothing sent while the chart is the same')
a.seen = [c0[0], c0[1], c0[2]]
handlers.tick.forEach(h => h({ player: a }))
check(sentData.length === 2, 'sent again when it changed')
rows = parse(sentData[1].d); I = isl(rows)
check(I.slice(0, 4).every(r => r[4] === 'done') && I[4][4] === 'next' && I[4][5] === 'Isle 0-3', 'three sailed, the fourth next: ' + I.map(r => r[4]).join(','))
check(I[3][6] === 'P' && isl(parse(sentData[1].d)).length === 8, 'a Poneglyph island keeps its mark; 3 in fog after the next')
check(rows.filter(r => r[0] === 'L' && r[7] === 'done').length === 3, 'the route sailed is drawn')
// the Road Poneglyph island when it is next
a.seen = [c0[0], c0[1], c0[2], c0[3]]
let text = T.chartText(a)
check(isl(parse(text)).find(r => r[4] === 'next')[6] === 'R2', 'the next island is a Road Poneglyph\'s: marked R2')
// 4.0.8: the way sailed is the way really sailed: an island passed by is not on it, the legs join the islands in order
a.seen = [c0[0], c0[2]]
rows = parse(T.chartText(a)); I = isl(rows)
check(I.map(r => r[4] + ':' + r[5]).join(',') === 'done:Dawn Island,done:Isle 0-0,done:Isle 0-2,next:Isle 0-3,fog:Fog,fog:Fog,fog:Fog', 'the way sailed, in order (an island passed by is not drawn): ' + I.map(r => r[4] + ':' + r[5]).join(','))
check(rows.some(r => r[0] === 'L' && r[7] === 'done' && +r[2] === 1000 && +r[4] === 3000), 'a leg straight from Isle 0-0 to Isle 0-2')

// the Log Pose locked further along the chain: that island is next, then three after it under fog
a.seen = [c0[0]]
a.lock = 'route:' + c0[5]
rows = parse(T.chartText(a)); I = isl(rows)
check(I.find(r => r[4] === 'next')[5] === 'Isle 0-5' && I.filter(r => r[4] === 'fog').length === 3 && !I.some(r => /Isle 0-[1-4]/.test(r[5])), 'locked ahead: the lock is next, three after it in fog: ' + I.map(r => r[4] + ':' + r[5]).join(','))
check(rows.some(r => r[0] === 'L' && r[7] === 'next' && +r[2] === 1000 && +r[4] === 6000), 'the dashed leg runs from the last island sailed straight to it')
// a Poneglyph sends the Log Pose onto the other chain: the chart follows it there
a.lock = 'route:' + chainNodes[1][2]
rows = parse(T.chartText(a)); I = isl(rows)
const nx = I.filter(r => r[4] === 'next')
check(nx.length === 1 && nx[0][5] === 'Isle 1-2' && +nx[0][1] === 3000, 'a Poneglyph sends it onto another chain: that island is next')
check(rows.some(r => r[0] === 'L' && r[7] === 'next' && +r[1] === 0 && +r[2] === 1000 && +r[3] === 3000), 'and the leg to it is drawn from the last island sailed')
const fogs = rows.filter(r => r[0] === 'I' && r[4] === 'fog')
check(fogs.length === 3 && fogs.every(r => +r[1] === 3000) && !rows.some(r => r[0] === 'I' && /Isle 0-[1-9]/.test(r[5])), 'the fog ahead follows the new chain, not the old one: ' + fogs.map(r => r[1] + ',' + r[2]).join(' '))
// ...and the route moves to that chain (77_routes.js sets RouteChain): sailing it carries on along it
a.chain = 1; a.seen = [c0[0], chainNodes[1][2]]; a.lock = ''
I = isl(parse(T.chartText(a)))
check(I.map(r => r[5]).slice(0, 3).join(',') === 'Dawn Island,Isle 0-0,Isle 1-2' && I.find(r => r[4] === 'next')[5] === 'Isle 1-3', 'on the new chain: the way sailed crosses over, and the next island is the new chain\'s: ' + I.map(r => r[4] + ':' + r[5]).join(','))
a.chain = 0; a.lock = ''
// a redirect reaches the game within a second, not at the next ten-second check
a.seen = [c0[0]]; a.age = 1000
let n0 = sentData.length
handlers.tick.forEach(h => h({ player: a }))
a.lock = 'route:' + chainNodes[1][4]
for (let t = 0; t < 20; t++) { a.age++; handlers.tick.forEach(h => h({ player: a })) }
check(sentData.length > n0 && /Isle 1-4/.test(sentData[sentData.length - 1].d), 'a Poneglyph\'s redirect is sent within a second')
a.lock = ''

// at the end of the chain: Raftel next, never Laugh Tale
a.seen = c0.slice()
I = isl(parse(T.chartText(a)))
check(I[I.length - 1][5] === 'Raftel' && I[I.length - 1][4] === 'next' && !I.some(r => r[5] === 'Laugh Tale'), 'all sailed: Raftel next, Laugh Tale never')
a.seen = c0.concat([fake.id])
I = isl(parse(T.chartText(a)))
check(I[I.length - 1][5] === 'Raftel' && I[I.length - 1][4] === 'done' && !I.some(r => r[4] === 'next'), 'Raftel sailed: nothing further on the chart')

// a player with no route yet: only Laugh Tale hidden
const b = player('Bob'); b.chain = -1
rows = parse(T.chartText(b))
check(rows.length === 1 && rows[0][0] === 'H', 'no route yet: only the hider: ' + JSON.stringify(rows))
// names with tabs cannot break the lines
nodes[c0[0]].name = 'Bad\tName'
a.seen = []
check(!T.chartText(a).split('\n').some(l => l.split('\t')[0] === 'I' && l.split('\t').length !== 7), 'names are kept to one field')

// the request from the game, and /stodd chart
const before = sentData.length
handlers.data.forEach(h => h({ player: a }))
check(sentData.length === before + 1, 'the game asking for the chart gets it at once')
check(handlers.cmd && handlers.cmd.length === 1, 'the /stodd chart command is registered')
check(errors.length === 0, 'no errors: ' + errors.join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
