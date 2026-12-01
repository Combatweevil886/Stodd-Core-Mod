// Mock run of 74_sky_streams.js (no game). Since 3.12.1 a sky island's Knock-Up Streams stand outside its cloud sea
// (skyIslands.streamGap): a ship in one rises in steps and is set down on the clouds, a player (or a player in a boat) at
// the top is thrown onto them. A stream from an older version (still in the clouds) is left alone.
// usage: node sky_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

const cmds = [], errors = []
const handlers = {}
function on(name) { return fn => { (handlers[name] = handlers[name] || []).push(fn) } }
let now = 1000
const server = { persistentData: {}, tell() { }, getTickCount: () => now }
// one island west of 0,0; its stream at 500,0 (radius 10, from y 51 to the cloud top at 180); the cloud sea ends 30 blocks
// in; the top sets you down at 447 181 0. An older stream (inside the clouds) at 2000,0.
const SX = 500, SZ = 0, SR = 10, Y0 = 51, Y1 = 180, LX = 447, LY = 181, LZ = 0
const ROWS = [[SX, SZ, SR, Y0, Y1, LX, LY, LZ, 1], [2000, 0, SR, Y0, Y1, 1960, 181, 0, 0]]
const FIELD = { fake: true }
let nearCalls = 0
const Worlds = { of: lv => ({ skyField: FIELD }) }
const SkyStreams = {
  near(f, x, z, R) {
    nearCalls++
    if (f !== FIELD) throw new Error('wrong field')
    const out = []
    ROWS.forEach(r => { if (Math.hypot(r[0] - x, r[1] - z) <= R + r[2]) out.push(...r) })
    return out
  }
}
function Player(name, x, y, z, veh) {
  return { username: name, x, y, z, veh, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z },
    isPassenger() { return this.veh != null }, getVehicle() { return this.veh }, isSpectator: () => false, isPlayer: () => true }
}
const boat = { isPlayer: () => false, getType: () => 'entity.minecraft.oak_boat', getStringUUID: () => 'b0a7-0000-0002' }
const horse = { isPlayer: () => false, getType: () => 'entity.minecraft.horse', getStringUUID: () => 'h0r5-0000-0002' }
let players = []
const ships = []
const level = { getPlayers: () => players }
const ctx = {
  console: { info() { }, warn: m => { errors.push(m); console.log('WARN ' + m) }, error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: new Proxy({}, { get: () => () => ({ append() { return this } }) }),
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd') },
  Java: { loadClass(n) { if (n === 'stodd.core.mc.Worlds') return Worlds; if (n === 'stodd.core.gen.SkyStreams') return SkyStreams; throw new Error('no ' + n) } }
}
ctx.global = ctx
const titles = []
const S = {
  ready: true, cfg: cfg,
  run: (s, c) => cmds.push(c), uuidOf: e => e.username, log: m => { errors.push(m); console.log('LOG ' + m) },
  routeBuild: {
    hd: (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz), playersIn: () => players, overworld: () => level,
    title(server, who, a, b) { titles.push(who + ': ' + b.text) }
  },
  routeShips: { present: true, list: () => ships, move(server, sh, x, y, z) { sh.to = { x, y, z }; return true } }
}
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '74_sky_streams.js'), 'utf8'), ctx, { filename: '74_sky_streams.js' })
const SS = S.skyStreamsTest
check(SS && typeof SS.carryOff === 'function' && typeof SS.liftShips === 'function', 'the script loads')
check(errors.length === 0, 'no errors loading: ' + errors.join(' | '))
check(cfg.skyIslands && cfg.skyIslands.streamGap === 12 && cfg.skyIslands.streamBridge === 7 && cfg.skyIslands.streamShips === true && cfg.skyIslands.streamPlayers === true,
  'the settings reach the scripts (skyIslands.streamGap 12, streamBridge 7, streamShips, streamPlayers): ' + JSON.stringify(cfg.skyIslands && [cfg.skyIslands.streamGap, cfg.skyIslands.streamShips, cfg.skyIslands.streamPlayers]))

function tpOf(name) {
  const c = cmds.filter(c => new RegExp(' tp ' + name + ' ').test(c)).pop()
  if (!c) return null
  const m = c.match(/ tp \S+ (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)$/)
  return m ? { x: Number(m[1]), y: Number(m[2]), z: Number(m[3]) } : null
}
const onClouds = p => p != null && p.x <= LX + 3 && p.x > LX - 30 && Math.abs(p.z) <= 3 && p.y >= LY && p.y <= LY + 4

// the stream list
const st = SS.near(level, SX + 3, 0, 24)
check(st.length === 1 && st[0].x === SX && st[0].lx === LX && st[0].ly === LY && st[0].out === true, 'the stream and its landing are read: ' + JSON.stringify(st))

// a swimmer at the top of the stream is thrown onto the clouds
players = [Player('Luffy', SX + 3, Y1 - 1, 2)]
check(SS.carryOff(server, level) === 1, 'a player at the top is carried')
let to = tpOf('Luffy')
check(onClouds(to), 'onto the clouds: ' + JSON.stringify(to))
check(cmds.some(c => /effect give Luffy minecraft:slow_falling/.test(c)), 'with slow falling')
check(titles.some(t => /^Luffy: .*clouds/.test(t)), 'and told so')
let n = cmds.length
players[0].x = SX; players[0].y = Y1
SS.carryOff(server, level)
check(cmds.length === n, 'not again within 3 seconds')
now += 80
SS.carryOff(server, level)
check(cmds.length > n, 'but again later')
// halfway up: left to rise; beside the stream: nothing
cmds.length = 0
now += 80
players = [Player('Nami', SX, 110, 0)]
SS.carryOff(server, level)
check(cmds.length === 0, 'a player still rising is left alone')
players = [Player('Usopp', SX + 40, Y1, 0)]
SS.carryOff(server, level)
check(cmds.length === 0, 'a player next to the stream is left alone')
// an older stream inside the clouds: nothing to do
players = [Player('Chopper', 2000, Y1, 0)]
SS.carryOff(server, level)
check(cmds.length === 0, 'an older stream (in the clouds) is left alone')
// in a boat: off, the boat across, back on
players = [Player('Zoro', SX - 2, Y1 - 2, -1, boat)]
SS.carryOff(server, level)
const i1 = cmds.indexOf('ride Zoro dismount'), i2 = cmds.findIndex(c => / tp b0a7-0000-0002 /.test(c)), i3 = cmds.indexOf('ride Zoro mount b0a7-0000-0002')
check(i1 >= 0 && i2 > i1 && i3 > i2, 'a boat: dismount, move the boat and the player, remount: ' + cmds.join(' ; '))
check(onClouds(tpOf('b0a7-0000-0002')) && onClouds(tpOf('Zoro')), 'boat and rider on the clouds')
cmds.length = 0
players = [Player('Sanji', SX, Y1, 0, horse)]
SS.carryOff(server, level)
check(cmds.length === 0, 'a mount that is not a boat is left alone: ' + cmds.join(' ; '))

// a ship low in the stream rises 6 blocks a step, its crew with it
cmds.length = 0
now += 80
const low = { slug: 'going_merry', x: SX + 2, y: 64, z: 1 }
ships.push(low)
players = [Player('Robin', SX + 5, 66, 3)]
check(SS.liftShips(server, level) === 1, 'a ship in the stream is moved')
check(low.to && low.to.y === 70 && low.to.x === low.x && low.to.z === low.z, 'up 6 blocks: ' + JSON.stringify(low.to))
check(tpOf('Robin') && Math.abs(tpOf('Robin').y - 72.2) < 0.01, 'its crew moves with it: ' + JSON.stringify(tpOf('Robin')))
// at the top: across the gap onto the clouds, deeper in than a player
ships.length = 0
cmds.length = 0
const top = { slug: 'thousand_sunny', x: SX, y: Y1 + 1, z: 0 }
ships.push(top)
players = [Player('Franky', SX + 1, Y1 + 3, 1)]
SS.liftShips(server, level)
check(top.to && top.to.x < LX && top.to.x > LX - 20 && Math.abs(top.to.z) < 1 && top.to.y === LY + 3, 'the ship is set down on the clouds, past where a player lands: ' + JSON.stringify(top.to))
check(onClouds(tpOf('Franky')) || (tpOf('Franky') && tpOf('Franky').x < LX && tpOf('Franky').y > LY), 'its rider with it: ' + JSON.stringify(tpOf('Franky')))
check(titles.some(t => /^Franky: .*ship/.test(t)), 'and told so')
n = cmds.length
players[0].x = SX; players[0].z = 0; players[0].y = Y1
SS.carryOff(server, level)
check(cmds.length === n, 'and is not thrown a second time by carryOff')
// a ship beside the stream, or in an older one: left alone
ships.length = 0
const beside = { slug: 'red_force', x: SX + 40, y: 64, z: 0 }, old = { slug: 'moby_dick', x: 2000, y: 64, z: 0 }
ships.push(beside, old)
players = []
check(SS.liftShips(server, level) === 0 && beside.to == null && old.to == null, 'a ship beside a stream or in an older one is left alone')

// the tick runs both, every 10 ticks
cmds.length = 0
ships.length = 0
players = [Player('Brook', SX, Y1, 0)]
now += 80
for (let t = 0; t < 10; t++) handlers.tick.forEach(h => h({ server }))
check(tpOf('Brook') != null, 'the server tick carries players: ' + cmds.join(' ; '))

check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
console.log((fails ? 'FAILED ' + fails + ' of ' : 'OK ') + checks + ' sky stream checks')
process.exit(fails ? 1 : 0)
