// STODD Core 3.9.2: mock run of 62_poneglyphs.js (no game): which islands get a stone (every island with a boss), and
// where it goes when the ground by the waystone is all built on (a dressed island's centrepiece, a city) or wooded.
// usage: node poneglyph_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

// the world: ground at y 64, grass; within 34 blocks of the waystone (0, 0) a built centrepiece; trees here and there
const blocks = new Map()
function key(x, y, z) { return x + ',' + y + ',' + z }
function natural(x, y, z) {
  const d = Math.hypot(x, z)
  if (y > 64) {
    if ((x === 40 && z === 0) || (x === 0 && z === 40)) return y <= 69 ? 'minecraft:oak_log' : (y <= 71 ? 'minecraft:oak_leaves' : 'minecraft:air')
    return 'minecraft:air'
  }
  if (y === 64) return d <= 34 ? 'minecraft:stone_bricks' : 'minecraft:grass_block'
  return y > 60 ? 'minecraft:dirt' : 'minecraft:stone'
}
function blockAt(x, y, z) { const k = key(x, y, z); return blocks.has(k) ? blocks.get(k) : natural(x, y, z) }
const cmds = []
function run(c) {
  cmds.push(c)
  const m = /fill (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (\S+)(?: (replace|keep) ?(\S*))?$/.exec(c)
  if (!m) return
  const [x0, y0, z0, x1, y1, z1] = m.slice(1, 7).map(Number), what = m[7], mode = m[8], filt = m[9]
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
    const cur = blockAt(x, y, z)
    if (mode === 'keep' && cur !== 'minecraft:air') continue
    if (mode === 'replace') {
      if (filt === '#minecraft:leaves' && !/leaves/.test(cur)) continue
      if (filt === '#minecraft:logs' && !/_log$/.test(cur)) continue
      if (filt === '#minecraft:replaceable' && !/air|grass$/.test(cur)) continue
      if (filt && filt.charAt(0) !== '#' && cur !== filt) continue
    }
    blocks.set(key(x, y, z), what)
  }
}
const level = {
  getBlock: (x, y, z) => ({ id: blockAt(x, y, z) }),
  getHeight: (t, x, z) => { for (let y = 120; y > -60; y--) { const b = blockAt(x, y, z); if (b !== 'minecraft:air' && !/leaves/.test(b)) return y + 1 } return -60 },
  hasChunk: () => true, getGameTime: () => 1000, players: () => [], getServer: () => server,
  dimension: () => ({ location: () => 'minecraft:overworld' })
}
const server = { persistentData: null, getAllLevels: () => [level] }
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, getCompound(k) { return this.m[k] }, remove(k) { delete this.m[k] }, getAllKeys() { return Object.keys(this.m) },
  putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' }, putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 }
})
server.persistentData = new Tag()

const handlers = {}
function on(name) { return fn => { (handlers[name] = handlers[name] || []).push(fn) } }
const T = new Proxy({}, { get: (o, k) => (...a) => ({ text: a.join(''), append(x) { return this } }) })
const ctx = {
  console: { info() { }, warn: m => { if (!/not found|PoseList/.test(m)) console.log('WARN ' + m) }, error: m => console.log('ERR ' + m), log() { } },
  Text: T, ServerEvents: { tick: on('tick'), commandRegistry: on('cmd') }, BlockEvents: { rightClicked: on('click') }, PlayerEvents: { loggedIn: on('login') },
  Java: { loadClass(n) {
    if (n === 'net.minecraft.core.BlockPos') return function () { }
    if (n === 'net.minecraft.world.level.levelgen.Heightmap$Types') return { MOTION_BLOCKING_NO_LEAVES: 'mbnl' }
    throw new Error('no ' + n)
  } }
}
ctx.global = ctx
let encounters = {}
const S = {
  ready: true, cfg: cfg, J: { CompoundTag: Tag, ResourceLocation: function (a, b) { this.s = a + ':' + b }, BuiltInRegistries: { BLOCK: { containsKey: () => true } } },
  run: (srv, c) => run(c), log: m => console.log('LOG ' + m), uuidOf: () => 'u',
  routeEncounterOf: (lv, n) => encounters[Number(n.id)] || null
}
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '62_poneglyphs.js'), 'utf8'), ctx, { filename: '62_poneglyphs.js' })
const P = S.poneglyphTest
check(P && P.kindOf, 'the Poneglyph script loads')

function node(id, o) { return Object.assign({ id, boss: 0, road: -1, vihitor: false, poneglyph: false, x: 0, z: 0, name: 'Isle ' + id, bx: () => 0, bz: () => 0, special: () => false }, o || {}) }
check(P.kindOf(node(1, { boss: 3 }), level) === 'stone', 'a boss island gets a Poneglyph')
check(P.kindOf(node(2), level) === null, 'an island without a boss gets none')
check(P.kindOf(node(3, { poneglyph: true }), level) === null, 'nor does an old every-fifth island without a boss')
encounters[4] = { kind: 'roam' }
check(P.kindOf(node(4), level) === 'stone', 'a roaming boss\'s island gets a Poneglyph')
check(P.kindOf(node(5, { road: 2, boss: 4 }), level) === 'road', 'a Road Poneglyph island keeps its red stone')
check(P.kindOf(node(6, { boss: 6, special: () => true }), level) === null, 'Raftel and the start get none')
check(P.kindOf(node(7, { boss: 2, vihitor: true }), level) === null, 'nor Vihitor\'s sky island')

// the ground under trees is ground
check(P.surfaceY(level, 40, 0) === 65, 'surface under a tree is the ground, not the trunk: ' + P.surfaceY(level, 40, 0))

// placement: everything within 34 blocks of the waystone is built on
S.waystoneNear = () => [0, 0, 65]
const n = node(10, { boss: 2 })
const a = P.tryBuild(level, n, 'stone', 'normal')
check(a.state === 'bad' && /built/.test(a.why), 'beside the waystone all is built on: ' + JSON.stringify(a))
const b = P.tryBuild(level, n, 'stone', 'relaxed')
check(b.state === 'built', 'one try later it looks further out and builds: ' + JSON.stringify(b))
const d = Math.hypot(b.x + 1, b.z + 1)
check(d > 34 && d <= 52, 'on open ground past the centrepiece, within searchDistance: ' + d.toFixed(1))
check(blockAt(b.x, b.y, b.z) === 'stodd:poneglyph' && blockAt(b.x + 2, b.y + 2, b.z + 2) === 'stodd:poneglyph', 'the 3x3x3 cube stands there')
check(blockAt(b.x, b.y - 1, b.z) !== 'minecraft:air', 'on solid ground')
check(S.poneglyphBuilt(server, 10) != null, 'and is remembered')

// a waystone in a forest: the stone goes beside the waystone, through the trees
blocks.clear()
const forest = (x, y, z) => (x % 3 === 0 && z % 3 === 0 && y > 64 && y <= 69) ? 'minecraft:birch_log' : null
const oldNatural = natural
natural = function (x, y, z) { const f = forest(x, y, z); return f || (y === 64 ? 'minecraft:grass_block' : oldNatural(x, y, z) === 'minecraft:stone_bricks' ? 'minecraft:grass_block' : oldNatural(x, y, z)) }
const c = P.tryBuild(level, node(11, { boss: 1 }), 'stone', 'normal')
check(c.state === 'built' && Math.hypot(c.x + 1, c.z + 1) <= 16, 'in a forest it stands beside the waystone (trunks are not "built"): ' + JSON.stringify(c))
let trunk = false
for (let x = c.x; x <= c.x + 2; x++) for (let z = c.z; z <= c.z + 2; z++) for (let y = c.y + 3; y < c.y + 12; y++) if (/_log$/.test(blockAt(x, y, z))) trunk = true
check(!trunk, 'no trunk left standing on top of it')

console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
