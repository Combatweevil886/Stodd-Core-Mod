// Mock run of 75_dimension_lock.js (no game), STODD Core 3.14: every dimension but the overworld is sealed. Travel into a
// sealed one (Forge's EntityTravelToDimensionEvent, forwarded by stodd_startup.js) is cancelled and the player told where
// its islands are; the open ones (dimensions.allow, "ns:*") pass; creative and spectator players pass; anyone found in a
// sealed dimension is sent home (their respawn point if it is open, else the world spawn).
// usage: node dimension_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

function load(dims) {
  const cmds = [], errors = [], handlers = {}
  const on = name => fn => { (handlers[name] = handlers[name] || []).push(fn) }
  const T = new Proxy({}, { get: () => x => mk(String(x)) })
  function mk(s) { return { text: s, append(t) { return mk(this.text + t.text) } } }
  let players = []
  const server = {
    getPlayerList: () => ({ getPlayers: () => players }),
    overworld: () => ({ getSharedSpawnPos: () => ({ getX: () => 10, getY: () => 70, getZ: () => -20 }) })
  }
  const ctx = {
    console: { info() { }, warn: m => errors.push(m), error: m => errors.push(m), log() { } },
    Text: T, ServerEvents: { tick: on('tick') }, PlayerEvents: { loggedOut: on('out') }
  }
  ctx.global = ctx
  const S = { ready: true, cfg: Object.assign({}, cfg, dims ? { dimensions: Object.assign({}, cfg.dimensions, dims) } : {}),
    run: (s, c) => cmds.push(c), uuidOf: e => e.name, log: m => errors.push(m) }
  ctx.global.stodd = S
  vm.createContext(ctx)
  vm.runInContext(fs.readFileSync(path.join(dir, '75_dimension_lock.js'), 'utf8'), ctx, { filename: '75_dimension_lock.js' })
  return { ctx, S, cmds, errors, handlers, server, setPlayers: p => { players = p }, tick: n => { for (let i = 0; i < n; i++) (handlers.tick || []).forEach(h => h({ server })) } }
}
function Player(name, dim, o) {
  o = o || {}
  return { name, dim, said: [], bar: [], mode: o.mode || 'survival', rp: o.rp || null, rd: o.rd || null,
    isPlayer: () => true, isCreative() { return this.mode === 'creative' }, isSpectator() { return this.mode === 'spectator' },
    getIndirectPassengers: () => [], getServer: () => G.server, getName() { return { getString: () => name } },
    get level() { const d = this.dim; return { dimension: () => ({ location: () => d }) } },
    getRespawnPosition() { return this.rp }, getRespawnDimension() { const d = this.rd; return d == null ? null : { location: () => d } },
    tell(t) { this.said.push(t.text) }, setStatusMessage(t) { this.bar.push(t.text) } }
}
function travel(entity, dim) {
  const ev = { cancelled: false, getEntity: () => entity, getDimension: () => ({ location: () => dim }), setCanceled(v) { this.cancelled = v } }
  G.ctx.stoddTravel(ev)
  return ev.cancelled
}
let G = load()
check(cfg.dimensions && cfg.dimensions.lock === true && cfg.dimensions.allow.indexOf('jujutsucraft:cursed_spirit_manipulation_dimension') >= 0,
  'the settings reach the scripts (dimensions.lock, allow): ' + JSON.stringify(cfg.dimensions))
check(typeof G.ctx.stoddTravel === 'function' && G.errors.length === 0, 'the script loads: ' + G.errors.join(' | '))
const a = Player('Ace', 'minecraft:overworld')
check(travel(a, 'minecraft:the_nether') === true, 'a Nether portal takes no one')
check(a.said.some(t => /The Nether is sealed/.test(t) && /Nether Isle/.test(t)) && a.bar.length === 1, 'and the player is told where the Nether went: ' + a.said.join(' / '))
check(travel(a, 'minecraft:the_end') && travel(a, 'twilightforest:twilight_forest') && travel(a, 'aether:the_aether')
  && travel(a, 'threateningly_mobs:distortion_dimension') && travel(a, 'another_overworld:another_overworld') && travel(a, 'somemod:whatever'),
  'nor into the End, the Twilight Forest, the Aether, the Distortion, Another Overworld or any mod\'s')
check(a.said.length === 1, 'the chat line is not repeated every attempt (the action bar is): ' + a.said.length)
check(travel(a, 'minecraft:overworld') === false, 'the overworld is open')
check(travel(a, 'jujutsucraft:cursed_spirit_manipulation_dimension') === false && travel(a, 'project_edgerunner:dream') === false,
  'the dimensions that are part of a mod\'s working stay open (Jujutsu Craft\'s spirit storage, Edgerunner\'s dream)')
const pig = { name: 'pig', isPlayer: () => false, getIndirectPassengers: () => [] }
check(travel(pig, 'minecraft:the_nether') === true, 'a mob through a portal does not go either')
const b = Player('Bon', 'minecraft:overworld')
const boat = { name: 'boat', isPlayer: () => false, getIndirectPassengers: () => [b] }
check(travel(boat, 'minecraft:the_end') === true && b.said.length === 1, 'a boat with a player in it is stopped, and the player told')
const c = Player('Cro', 'minecraft:overworld', { mode: 'creative' }), s = Player('Spy', 'minecraft:overworld', { mode: 'spectator' })
check(travel(c, 'minecraft:the_nether') === false && travel(s, 'aether:the_aether') === false, 'creative and spectator players pass (bypassCreative)')
// found in a sealed dimension: sent home
const d = Player('Dee', 'minecraft:the_nether', { rp: { getX: () => 100, getY: () => 64, getZ: () => 200 }, rd: 'minecraft:overworld' })
const e = Player('Eve', 'twilightforest:twilight_forest')
const f = Player('Fox', 'minecraft:the_nether', { rp: { getX: () => 1, getY: () => 80, getZ: () => 1 }, rd: 'minecraft:the_nether' })
const g = Player('Gin', 'minecraft:the_end', { mode: 'creative' })
const h = Player('Hal', 'minecraft:overworld')
G.setPlayers([d, e, f, g, h])
G.tick(39)
check(G.cmds.length === 0, 'not every tick')
G.tick(1)
const tp = n => G.cmds.filter(x => x.indexOf(' tp ' + n + ' ') >= 0)
check(tp('Dee').length === 1 && tp('Dee')[0] === 'execute in minecraft:overworld run tp Dee 100.50 65.00 200.50', 'someone in the Nether goes to their bed: ' + tp('Dee'))
check(tp('Eve').length === 1 && tp('Eve')[0] === 'execute in minecraft:overworld run tp Eve 10.50 71.00 -19.50', 'with no respawn point, to the world spawn: ' + tp('Eve'))
check(tp('Fox').length === 1 && /execute in minecraft:overworld run tp Fox 10.50/.test(tp('Fox')[0]), 'a respawn anchor in the Nether is no home: the world spawn: ' + tp('Fox'))
check(tp('Gin').length === 0 && tp('Hal').length === 0, 'a creative player and one already home are left alone')
check(d.said.some(t => /sent home/.test(t)), 'and told why')
// the settings
let H = load({ allow: ['twilightforest:*'] })
G = H
check(travel(Player('Ivy', 'minecraft:overworld'), 'twilightforest:twilight_forest') === false && travel(Player('Ivy', 'minecraft:overworld'), 'minecraft:the_nether') === true,
  '"ns:*" opens every dimension of a mod, and only that')
H = load({ bypassCreative: false }); G = H
check(travel(Player('Jo', 'minecraft:overworld', { mode: 'creative' }), 'minecraft:the_nether') === true, 'bypassCreative = false: creative players are stopped too')
H = load({ sendHome: false }); G = H
H.setPlayers([Player('Kai', 'minecraft:the_end')]); H.tick(40)
check(H.cmds.length === 0, 'sendHome = false: nobody is moved')
H = load({ lock: false }); G = H
check(H.ctx.stoddTravel == null, 'lock = false: nothing is sealed')
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
