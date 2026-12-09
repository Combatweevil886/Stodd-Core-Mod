// Mock run (no game) of STODD Core 3.14.3's fix: city.rarity / makeover.rarity against the island types' shares.
// 00_config.js's stoddDerive scaled every special type that is not a city by makeover.rarity ("how often an island is
// dressed"). A pack whose old world.toml had makeover.rarity = "none" (the dressed islands off) so gave the Nether, Ender,
// Twilight, Twilight Wilds, Aether, Blighted and Distortion isles a share of 0: no band, no dimension isle anywhere.
// This runs 00_config.js, 01_content.js and 02_rules.js the way the game does (the .toml values laid over the defaults by
// StoddApi.configJson, then the content definitions), for several rarities, and checks the shares and the bands.
// usage: node rarity_mock.js <server_scripts/stodd dir> <builtin content JSON> [<out: the world rules with makeover.rarity none>]
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const contentTxt = fs.readFileSync(process.argv[3], 'utf8')
const out = process.argv[4]
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

// one load of the config scripts, with `toml` as what the .toml files hold
function load(toml) {
  const ctx = { console: { info() { }, warn: m => console.log('WARN ' + m), error: m => console.log('ERR ' + m), log() { } } }
  ctx.global = ctx
  ctx.Java = { loadClass(n) {
    if (n === 'stodd.core.content.Content') return { scriptJson: () => contentTxt, version: () => 1, problems: () => '[]', dir: () => 'config/stodd/content' }
    if (n === 'stodd.core.api.StoddApi') return { version: () => 9, configJson: () => JSON.stringify(toml), configDir: () => 'config/stodd' }
    throw new Error('no class ' + n)
  } }
  vm.createContext(ctx)
  for (const f of ['00_config.js', '01_content.js', '02_rules.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f })
  const C = ctx.global.stodd.cfg
  // every mod installed, as in the pack: all types active
  const world = ctx.global.stoddWorldRules(C, C.islandThemes.map(t => t.id))
  const chance = {}
  C.islandThemes.forEach(t => { chance[t.id] = t.chance || 0 })
  const band = {}
  world.bands.forEach(b => { band[b.id] = b })
  return { C, world, chance, band }
}

const content = JSON.parse(contentTxt)
const types = content.set.islandThemes
const dims = types.filter(t => t.biomes && t.chance).map(t => t.id)
const cities = types.filter(t => t.kind === 'city' && t.chance).map(t => t.id)
check(dims.length === 16, 'the dimension, Alex\'s Caves and mixed isle types (16) have a share and a biome list: ' + dims)
check(cities.length === 3, 'the three city types have a share: ' + cities)

const base = load({})
dims.forEach(id => check(base.chance[id] > 0 && base.band[id] && base.band[id].on, 'defaults: ' + id + ' has its share and an open band'))

// the user's pack: an old world.toml (3.8) with the dressed islands off
const none = load({ makeover: { rarity: 'none' } })
dims.forEach(id => {
  check(Math.abs(none.chance[id] - base.chance[id]) < 1e-12, 'makeover.rarity none: ' + id + ' keeps its share ' + base.chance[id] + ' (got ' + none.chance[id] + ')')
  check(none.band[id] && none.band[id].on && none.band[id].hi > none.band[id].lo, 'makeover.rarity none: ' + id + ' has an open band for the world generator')
})
cities.forEach(id => check(Math.abs(none.chance[id] - base.chance[id]) < 1e-12, 'makeover.rarity none: city type ' + id + ' unchanged'))

// any makeover rarity leaves the dimension isles alone
;['very_rare', 'rare', 'common', 'very_common', 0.3, 2].forEach(r => {
  const x = load({ makeover: { rarity: r } })
  check(dims.every(id => Math.abs(x.chance[id] - base.chance[id]) < 1e-12), 'makeover.rarity ' + r + ': the dimension isles keep their shares')
})

// city.rarity still scales the cities, and only them
const cityNone = load({ city: { rarity: 'none' } })
cities.forEach(id => check(cityNone.chance[id] === 0 && !cityNone.band[id], 'city.rarity none: no ' + id))
dims.forEach(id => check(Math.abs(cityNone.chance[id] - base.chance[id]) < 1e-12, 'city.rarity none: ' + id + ' unchanged'))
const cityRare = load({ city: { rarity: 'rare' } })
cities.forEach(id => check(Math.abs(cityRare.chance[id] - base.chance[id] * 0.5) < 1e-12, 'city.rarity rare: ' + id + ' halved'))

// the user's whole old setting: cities common, the dressed islands off - the bands still fit in one roll
const both = load({ city: { rarity: 'very_common' }, makeover: { rarity: 'none' } })
const top = Math.max.apply(null, both.world.bands.map(b => b.hi))
check(top <= 0.95 + 1e-9, 'cities very common + dressed none: every band fits in the roll (top ' + top + ')')
check(dims.every(id => both.band[id] && both.band[id].on), 'cities very common + dressed none: every dimension isle has an open band')

if (out) fs.writeFileSync(out, JSON.stringify(none.world))
console.log(checks + ' checks, ' + fails + ' failed')
if (fails > 0) process.exit(1)
