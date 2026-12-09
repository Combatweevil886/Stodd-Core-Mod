// Mock run (no game) of STODD Core 4.0.3's island creature work:
//   * 40_islands.js  - the spawn gate with the mods matched the way 06_discover.js matches them (S.themeMods): a mod that
//                      belongs to several island types (Alex's Caves: six isles; the Twilight Forest: four; Aether Redux:
//                      two) has its creatures at home on every one of them. Before, the last type read took the mod alone.
//                      A mod's creatures are also at home in its own biomes under an ordinary island.
//   * 78_isle_fauna.js - a type's "fauna" is topped up round a player on its island: the type's own creatures, in groups,
//                      on its ground or in its water, a little way off, never on another island, never past the caps;
//                      hostile ones not on Peaceful, "night" ones not by day, creatures not in the pack left out.
// usage: node fauna_mock.js <server_scripts/stodd dir> <cfg JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }
const errors = []
const quiet = { info() { }, warn: m => { errors.push(String(m)); console.log('WARN ' + m) }, error: m => { errors.push(String(m)); console.log('ERR ' + m) }, log() { } }
const re = v => v && v.$re != null ? new RegExp(v.$re, v.i ? 'i' : '') : v
cfg.islandThemes.forEach(t => { t.mods = re(t.mods) })

// ------------------------------------------------------------------ the world: four isles side by side along x
// x in [0, 400): Primordial; [400, 800): Twilight; [800, 1200): an ordinary jungle island; [1200, 1600): Aether;
// [1600, 2000): Abyssal (sunken: the sea over it); z in [-200, 200). Ground at y 64 (water from y 50 to 62 where x % 100 >= 80).
const ISLES = [['ac_primordial', 0], ['twilight', 400], [null, 800], ['aether', 1200], ['ac_abyssal', 1600]]
function typeAt(x, z) {
  if (z < -200 || z >= 200) return null
  for (const [t, x0] of ISLES) if (x >= x0 && x < x0 + 400) return t
  return null
}
const ORDINARY = { theme: cfg.islandThemes.find(t => t.id === 'jungle'), peakX: 1000, peakZ: 0 }
const IB = { lists: () => ({ isEmpty: () => false }), typeAt: (f, x, z) => typeAt(x, z) }
const Worlds = { of: lv => ({ skyField: {} }) }
let BIOME = null
const wet = x => ((x % 100) + 100) % 100 >= 80 || (x >= 1600 && x < 2000)
function stateAt(x, y, z) {
  const t = typeAt(x, z)
  if (wet(x)) {
    if (y < 50) return { air: false, fluid: null, solid: true }
    if (y <= 62) return { air: false, fluid: t === 'ac_primordial' && x % 400 >= 380 ? 'minecraft:lava' : 'minecraft:water', solid: false }
    return { air: true, fluid: null, solid: false }
  }
  return y < 64 ? { air: false, fluid: null, solid: true } : { air: true, fluid: null, solid: false }
}
function BlockPos(x, y, z) { this.x = x; this.y = y; this.z = z }
const HM = { MOTION_BLOCKING_NO_LEAVES: 'mb', WORLD_SURFACE: 'ws', OCEAN_FLOOR: 'of' }
let NIGHT = false, DIFF = 'NORMAL'
let ENTITIES = []
const level = {
  dimension: 'minecraft:overworld',
  getBiome: pos => ({ unwrapKey: () => ({ get: () => ({ location: () => BIOME || 'minecraft:jungle' }) }) }),
  getBlockState: p => {
    const s = stateAt(p.x, p.y, p.z)
    return { isAir: () => s.air, blocksMotion: () => s.solid, getFluidState: () => ({ isEmpty: () => s.fluid == null, getType: () => s.fluid }) }
  },
  getHeight(type, x, z) {
    if (!wet(x)) return 64
    if (type === 'ws') return 63
    if (type === 'of') return 50
    return 63
  },
  getEntitiesOfClass(cls, box) {
    const l = ENTITIES.filter(e => e.x >= box.a && e.x <= box.d && e.z >= box.c && e.z <= box.f)
    return { size: () => l.length, get: i => l[i] }
  },
  isNight: () => NIGHT,
  getMaxLocalRawBrightness: p => NIGHT ? 2 : 15,
  getDifficulty: () => DIFF
}
function AABB(a, b, c, d, e, f) { Object.assign(this, { a, b, c, d, e, f }) }
// the entity registry: every Alex's Caves creature but one (as if a version of the mod lacked it), and its categories
const MISSING = 'alexscaves:atlatitan'
const HOSTILE = /vallumraptor|tremorsaurus|teletor|magnetron|boundroid|ferrouslime|nucleeper|brainiac|deep_one|underzealot|watcher|corrodent|vesper|caniac|gumbeeper|caramel_cube|licowitch/
const REG = {
  ENTITY_TYPE: {
    containsKey: k => /^alexscaves:/.test(String(k)) && String(k) !== MISSING,
    get: k => ({ getCategory: () => HOSTILE.test(String(k)) ? 'MONSTER' : 'CREATURE' })
  }
}
function RL(ns, p) { this.s = ns + ':' + p }
RL.prototype.toString = function () { return this.s }
const JAVA = {
  'stodd.core.gen.IslandBiomes': IB, 'stodd.core.mc.Worlds': Worlds,
  'net.minecraft.core.registries.BuiltInRegistries': REG, 'net.minecraft.resources.ResourceLocation': RL,
  'net.minecraft.world.entity.LivingEntity': function () { }, 'net.minecraft.world.phys.AABB': AABB,
  'net.minecraft.world.level.levelgen.Heightmap$Types': HM, 'net.minecraft.core.BlockPos': BlockPos,
  'net.minecraft.nbt.ListTag': function () { }, 'net.minecraft.nbt.StringTag': { valueOf: s => s },
  'net.minecraft.world.entity.monster.Monster': function () { }
}
const Java = { loadClass(n) { if (JAVA[n]) return JAVA[n]; throw new Error('no class ' + n) } }
const cmds = []
const handlers = {}
const on = n => f => { (handlers[n] = handlers[n] || []).push(f) }
function context(S) {
  const ctx = { console: Object.assign({}, quiet, { warn: m => { if (!/SinglePointContext/.test(m)) quiet.warn(m) } }), Java,
    ServerEvents: { commandRegistry: on('cmd'), tick: on('tick'), loaded: on('loaded') }, PlayerEvents: { tick: on('ptick'), loggedOut: on('out'), loggedIn: on('in') },
    EntityEvents: { spawned: on('spawned') }, BlockEvents: { rightClicked: on('rc') } }
  ctx.global = ctx
  ctx.global.stodd = S
  ctx.global.stoddKindOf = t => (t && t.kind) || 'plain'
  vm.createContext(ctx)
  return ctx
}
function load(file, ctx) { vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8'), ctx, { filename: file }) }

// the mods of the pack, matched to the island types as 06_discover.js does (S.themeMods)
const INSTALLED = ['alexscaves', 'twilightforest', 'aether', 'aether_redux', 'threateningly_mobs', 'jujutsucraft', 'malum']
const themeMods = {}
cfg.islandThemes.forEach(t => { themeMods[t.id] = t.mods == null ? [] : INSTALLED.filter(m => t.mods.test(m)) })
const S = {
  ready: true, cfg, activeThemes: cfg.islandThemes.filter(t => t.mods == null || INSTALLED.some(m => t.mods.test(m))), themeMods,
  run: (s, c) => cmds.push(c), log: m => { errors.push(String(m)); console.log('LOG ' + m) }, uuidOf: e => e.username,
  J: { CompoundTag: function () { return {} } }, ns: id => String(id).split(':')[0], typeId: e => e.type
}
const ctx = context(S)
load('40_islands.js', ctx)
// an ordinary island in the middle (40_islands.js finds islands by climbing the continents; none here)
S.islandAt = (lv, x, z) => typeAt(x, z) === null && x >= 800 && x < 1200 && z >= -200 && z < 200 ? ORDINARY : null
S.skyIslandHere = () => null
load('78_isle_fauna.js', ctx)
check(typeof S.allowedAt === 'function' && typeof S.isleFaunaTick === 'function', '40_islands.js and 78_isle_fauna.js load')

// ================================================================== the spawn gate
const AC = ['ac_primordial', 'ac_toxic', 'ac_magnetic', 'ac_abyssal', 'ac_forlorn', 'ac_candy']
check(AC.every(t => themeMods[t].indexOf('alexscaves') >= 0), 'all six Alex\'s Caves isle types claim the mod (requiresMod)')
check(JSON.stringify(S.themesOfNamespace('alexscaves').sort()) === JSON.stringify(AC.slice().sort()),
  'alexscaves belongs to all six isles, not only the last one read: ' + S.themesOfNamespace('alexscaves').join(','))
check(['twilight', 'twilight_wilds', 'mixed_twilight_aether', 'mixed_nether_twilight'].every(t => S.themesOfNamespace('twilightforest').indexOf(t) >= 0),
  'twilightforest belongs to the Twilight isles and the two mixed isles with it: ' + S.themesOfNamespace('twilightforest').join(','))
check(['aether', 'blight'].every(t => S.themesOfNamespace('aether_redux').indexOf(t) >= 0), 'aether_redux to the Aether and Blighted isles')
check(S.allowedAt(level, 100, 0, 'alexscaves', 65) === true, 'an Alex\'s Caves creature on a Primordial Isle (it was turned away: the mod went to the Candy Isle alone)')
check(S.allowedAt(level, 1700, 0, 'alexscaves', 55) === true, 'and on an Abyssal Isle')
check(S.allowedAt(level, 500, 0, 'twilightforest', 65) === true, 'a Twilight Forest creature on a Twilight Isle (it was turned away: the mod went to a mixed isle)')
check(S.allowedAt(level, 1300, 0, 'aether_redux', 200) === true, 'an Aether Redux creature on an Aether Isle (it went to the Blighted Isle alone)')
check(S.allowedAt(level, 500, 0, 'alexscaves', 65) === false && S.allowedAt(level, 100, 0, 'twilightforest', 65) === false, 'each stays off the other\'s isle')
check(S.allowedAt(level, 1000, 0, 'alexscaves', 30) === false, 'an Alex\'s Caves creature not on an ordinary island...')
BIOME = 'alexscaves:primordial_caves'
check(S.allowedAt(level, 1000, 0, 'alexscaves', 30) === true, '...unless it is in one of the mod\'s own biomes (a cave under it)')
check(S.allowedAt(level, 1000, 0, 'twilightforest', 30) === false, 'a Twilight Forest creature in that cave is still turned away')
BIOME = null
check(S.allowedAt(level, 1000, 0, 'jujutsucraft', 65) === false && S.allowedAt(level, 1000, 0, 'minecraft', 65) === true, 'the other themed mods as before; ungated creatures are not asked about')

// ================================================================== the fauna
const P = (x, z) => ({ username: 'Tester', x, y: 65, z, level, server: {}, age: 0 })
const prim = S.isleFaunaOf('ac_primordial')
const def = cfg.islandTypes.ac_primordial.fauna
check(prim != null && prim.cap === def.cap && prim.ids.indexOf(MISSING) < 0 && prim.ids.length === def.mobs.length - 1,
  'the Primordial fauna: its creatures, the one not in the pack left out: ' + (prim && prim.ids.join(',')))
check(AC.every(t => S.isleFaunaOf(t) != null), 'every Alex\'s Caves isle has its fauna')
check(S.isleFaunaOf('twilight') == null && S.isleFaunaOf('jungle') == null, 'types without one have none')
const summoned = () => cmds.splice(0).map(c => { const m = c.match(/summon (\S+) (\S+) (\S+) (\S+) /); return m ? { id: m[1], x: +m[2], y: +m[3], z: +m[4] } : null }).filter(Boolean)
// the script runs in its own context, with its own Math: that is the one to make repeatable
const ctxMath = vm.runInContext('Math', ctx)
const realRandom = ctxMath.random
let seed = 7
ctxMath.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
let got = [], tries = 0, bad = []
for (let i = 0; i < 400; i++) {
  ENTITIES = []
  const r = S.isleFaunaTick(P(200, 0))
  if (r != null) tries++
  summoned().forEach(s => { got.push(s); if (typeAt(Math.floor(s.x), Math.floor(s.z)) !== 'ac_primordial') bad.push('off the isle ' + JSON.stringify(s)) })
}
const ids = [...new Set(got.map(s => s.id))]
check(got.length > 300 && got.every(s => prim.ids.indexOf(s.id) >= 0), 'a Primordial Isle gets its own creatures, and only them: ' + got.length + ' brought in, ' + ids.join(','))
check(prim.ids.filter(i => !/trilocaris/.test(i)).every(i => ids.indexOf(i) >= 0), 'every one of its land creatures comes in time')
check(bad.length === 0, 'never on another isle: ' + bad.slice(0, 3).join(' | '))
const dists = got.map(s => Math.hypot(s.x - 200, s.z))
check(dists.every(d => d >= 18 && d <= 52), 'a little way off the player and within the radius: ' + Math.min(...dists).toFixed(1) + '-' + Math.max(...dists).toFixed(1))
const land = got.filter(s => !/trilocaris/.test(s.id)), water = got.filter(s => /trilocaris/.test(s.id))
check(land.every(s => s.y === 64 && !wet(Math.floor(s.x))), 'land creatures on the dry ground, standing on it (y 64)')
check(water.length > 0 && water.every(s => wet(Math.floor(s.x)) && s.y >= 51 && s.y <= 62 && Math.floor(s.x) % 400 < 380), 'water creatures in the water, never in the lava: ' + water.length)
// the cap: a crowd already there
ENTITIES = []
for (let i = 0; i < prim.cap; i++) ENTITIES.push({ type: 'alexscaves:grottoceratops', x: 210, z: 5 })
let none = 0
for (let i = 0; i < 50; i++) if (S.isleFaunaTick(P(200, 0)) == null) none++
check(none === 50 && summoned().length === 0, 'nothing more once the cap is reached')
ENTITIES = []
for (let i = 0; i < prim.cap; i++) ENTITIES.push({ type: 'minecraft:cow', x: 210, z: 5 })
check(S.isleFaunaTick(P(200, 0)) != null, 'other creatures do not count against it')
summoned()
// a group never passes the cap
ENTITIES = []
for (let i = 0; i < prim.cap - 1; i++) ENTITIES.push({ type: 'alexscaves:relicheirus', x: 190, z: 5 })
for (let i = 0; i < 40; i++) { const s = summoned(); check(s.length <= 1, 'a group stops at the cap'); S.isleFaunaTick(P(200, 0)) }
summoned()
// "max": one tremorsaurus at most
ENTITIES = [{ type: 'alexscaves:tremorsaurus', x: 205, z: 0 }]
let tre = 0
for (let i = 0; i < 300; i++) { S.isleFaunaTick(P(200, 0)); tre += summoned().filter(s => s.id === 'alexscaves:tremorsaurus').length }
check(tre === 0, 'a creature at its own max is not brought in again')
// Peaceful: no hostile ones
DIFF = 'PEACEFUL'
ENTITIES = []
let host = 0, calm = 0
for (let i = 0; i < 300; i++) { S.isleFaunaTick(P(200, 0)); summoned().forEach(s => { if (HOSTILE.test(s.id)) host++; else calm++ }) }
check(host === 0 && calm > 0, 'on Peaceful only the peaceful ones: ' + calm)
DIFF = 'NORMAL'
// "night" ones: the Forlorn isle's are only brought in at night (no Forlorn isle here: use its list on the Primordial)
const forlorn = S.isleFaunaOf('ac_forlorn')
check(forlorn.mobs.filter(m => m.night).length >= 3, 'the Forlorn Isle\'s dark creatures are marked night')
// not on an ordinary island, not off any island, not in another dimension
check(S.isleFaunaTick(P(1000, 0)) == null && S.isleFaunaTick(P(200, 500)) == null, 'nothing on an ordinary island or at open sea')
check(S.isleFaunaTick(Object.assign(P(200, 0), { level: Object.assign({}, level, { dimension: 'minecraft:the_nether' }) })) == null, 'nothing outside the overworld')
// the Abyssal Isle: all in the water above it
let ab = []
for (let i = 0; i < 200; i++) { ENTITIES = []; S.isleFaunaTick(P(1800, 0)); ab = ab.concat(summoned()) }
const abyss = S.isleFaunaOf('ac_abyssal')
check(ab.length > 100 && ab.every(s => abyss.ids.indexOf(s.id) >= 0 && s.y >= 51 && s.y <= 62), 'the Abyssal Isle\'s creatures in the sea over it: ' + ab.length)
// night
NIGHT = false
const fakeF = S.isleFaunaOf('ac_forlorn')
check(fakeF.mobs.every(m => typeof m.night === 'boolean'), 'night is read')
ctxMath.random = realRandom

// the player tick: each player is looked at once per interval
const every = (cfg.dimensions && cfg.dimensions.isleFaunaEvery) || 200
let calls = 0
const keep = S.isleFaunaTick
S.isleFaunaTick = () => { calls++; return null }
const pl = Object.assign(P(200, 0), { isSpectator: () => false })
for (let t = 0; t < every * 3; t++) { pl.age = t; handlers.ptick.slice(-1)[0]({ player: pl }) }
check(calls === 3, 'once every ' + every + ' ticks per player: ' + calls)
S.isleFaunaTick = keep

check(errors.length === 0, 'no errors: ' + errors.join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
