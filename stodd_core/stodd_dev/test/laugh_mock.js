// Mock run of 63_laugh_tale.js's Knock-Up Streams (no game). Since 3.12 the streams rise clear of the cloud ring
// (laughTale.streamGap), so the top of a stream is open air: a ship, a player or a player in a boat that gets there is
// carried across the gap onto the ring. Checks where they land, that a boat is remounted, and what is left alone.
// usage: node laugh_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

const cmds = [], errors = []
const handlers = {}
function on(name) { return fn => { (handlers[name] = handlers[name] || []).push(fn) } }
const txt = (...a) => ({ text: a.join(''), append(x) { return this }, color() { return this }, bold() { return this } })
const T = new Proxy({}, { get: (o, k) => txt })
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, getCompound(k) { return this.m[k] },
  putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' }, putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 },
  putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }, putLong(k, v) { this.m[k] = v }
})
let now = 1000
const server = { persistentData: new Tag(), scheduleInTicks() { }, tell() { }, getTickCount: () => now }
// Laugh Tale at 0,0: ring from 370 to 430 at y 180; one stream 12 wide, its centre 430 + 12 + 28 out (the 3.12 gap)
const RING_IN = 370, RING_OUT = 430, RING_TOP = 180, SR = 12, GAP = 28, SX = RING_OUT + SR + GAP, Y0 = 50, Y1 = 180
const LTF = { info: () => [0, 0, 200, RING_TOP, 330, RING_IN, RING_OUT, 1, 300], streams: () => [SX, 0, SR, Y0, Y1] }
function Player(name, x, y, z, veh) {
  return { username: name, x, y, z, veh, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z },
    isPassenger() { return this.veh != null }, getVehicle() { return this.veh }, isSpectator: () => false, isPlayer: () => true }
}
const boat = { isPlayer: () => false, getType: () => 'entity.minecraft.oak_boat', getStringUUID: () => 'b0a7-0000-0001' }
const horse = { isPlayer: () => false, getType: () => 'entity.minecraft.horse', getStringUUID: () => 'h0r5-0000-0001' }
let players = []
const ships = []
const level = { getPlayers: () => players }
const ctx = {
  console: { info() { }, warn() { }, error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: T,
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd') },
  EntityEvents: { spawned: on('spawned'), checkSpawn: on('checkSpawn') },
  PlayerEvents: { tick: on('ptick'), loggedIn: on('login') },
  BlockEvents: { rightClicked: on('brc'), broken: on('broken') },
  ItemEvents: { rightClicked: on('irc') },
  Java: { loadClass(n) { if (n === 'stodd.core.mc.LaughTaleFeature') return LTF; throw new Error('no ' + n) } }
}
ctx.global = ctx
const S = {
  ready: true, cfg: cfg, J: { CompoundTag: Tag },
  run: (s, c) => cmds.push(c), uuidOf: e => e.username, log: m => console.log('LOG ' + m), data: () => new Tag(),
  routeNow: () => null,
  routeBuild: {
    hd: (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz), playersIn: () => players, overworld: () => level, title() { }, sound() { },
    particles() { }, gameTime: () => now, chunksLoaded: () => true, blockIdAt: () => 'minecraft:air', blockExists: () => true, dimOf: () => 'minecraft:overworld'
  },
  // move: like 61_route_world.js, a /vs teleport; the ship's snapshot stays where it was
  routeShips: { present: true, list: () => ships, move(server, sh, x, y, z) { sh.to = { x, y, z }; return true } }
}
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '63_laugh_tale.js'), 'utf8'), ctx, { filename: '63_laugh_tale.js' })
const LT = S.laughTaleTest
check(LT && typeof LT.carryOff === 'function' && typeof LT.liftShips === 'function', 'the script loads')
check(errors.length === 0, 'no errors loading: ' + errors.join(' | '))

function tpOf(name) {
  const c = cmds.filter(c => c.endsWith !== undefined && new RegExp(' tp ' + name + ' ').test(c)).pop()
  if (!c) return null
  const m = c.match(/ tp \S+ (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)$/)
  return m ? { x: Number(m[1]), y: Number(m[2]), z: Number(m[3]) } : null
}
const onRing = p => p != null && Math.hypot(p.x, p.z) > RING_IN && Math.hypot(p.x, p.z) < RING_OUT && p.y > RING_TOP

// a swimmer / flyer at the top of the stream is thrown onto the ring
players = [Player('Luffy', SX + 3, Y1 - 1, 2)]
LT.carryOff(server, level)
let to = tpOf('Luffy')
check(onRing(to), 'a player at the top lands on the ring: ' + JSON.stringify(to))
check(to && Math.abs(Math.hypot(to.x, to.z) - (RING_OUT - 13)) < 4, '13 blocks inside its outer edge: ' + (to && Math.hypot(to.x, to.z).toFixed(1)))
check(cmds.some(c => /effect give Luffy minecraft:slow_falling/.test(c)), 'with slow falling')
// not twice in a row
let n = cmds.length
players[0].x = SX; players[0].y = Y1
LT.carryOff(server, level)
check(cmds.length === n, 'not again within 3 seconds')
now += 80
LT.carryOff(server, level)
check(cmds.length > n, 'but again later')
// halfway up: left to rise
cmds.length = 0
now += 80
players = [Player('Nami', SX, 110, 0)]
LT.carryOff(server, level)
check(cmds.length === 0, 'a player still rising is left alone')
// away from the stream: nothing
players = [Player('Usopp', SX + 40, Y1, 0)]
LT.carryOff(server, level)
check(cmds.length === 0, 'a player next to the stream is left alone')
// in a boat: off, the boat across, back on
players = [Player('Zoro', SX - 2, Y1 - 2, -1, boat)]
LT.carryOff(server, level)
const i1 = cmds.indexOf('ride Zoro dismount'), i2 = cmds.findIndex(c => / tp b0a7-0000-0001 /.test(c)), i3 = cmds.indexOf('ride Zoro mount b0a7-0000-0001')
check(i1 >= 0 && i2 > i1 && i3 > i2, 'a boat: dismount, move the boat and the player, remount: ' + cmds.join(' ; '))
check(onRing(tpOf('b0a7-0000-0001')) && onRing(tpOf('Zoro')), 'boat and rider on the ring')
// on a horse (or a ship's seat): not this script's business
cmds.length = 0
players = [Player('Sanji', SX, Y1, 0, horse)]
LT.carryOff(server, level)
check(cmds.length === 0, "a mount that is not a boat is left alone: " + cmds.join(" ; "))

// a ship at the top crosses the gap too, its riders with it, and carryOff leaves the riders alone afterwards
cmds.length = 0
now += 80
const ship = { x: SX, y: Y1 + 1, z: 0 }
ships.push(ship)
players = [Player('Franky', SX + 1, Y1 + 3, 1)]
LT.liftShips(server, level)
check(ship.to && onRing(ship.to), 'the ship is set down on the ring: ' + JSON.stringify(ship.to))
check(onRing(tpOf("Franky")), "its rider with it: " + cmds.join(" ; "))
n = cmds.length
players[0].x = SX; players[0].z = 0; players[0].y = Y1
LT.carryOff(server, level)
check(cmds.length === n, 'and is not thrown a second time')
// a ship lower down rises in steps
ships.length = 0
const low = { x: SX, y: 120, z: 0 }
ships.push(low)
players = []
now += 80
players = [Player('Robin', 0, 70, 0)]
LT.liftShips(server, level)
check(low.to && low.to.y === 126 && low.to.x === SX, 'a ship lower down rises 6 blocks: ' + JSON.stringify(low.to))

check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
console.log((fails ? 'FAILED ' + fails + ' of ' : 'OK ') + checks + ' Laugh Tale stream checks')
process.exit(fails ? 1 : 0)
