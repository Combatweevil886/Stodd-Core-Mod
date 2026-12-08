// Mock run (no game) of STODD Core 4.0.2's island switches ([islandToggles] in world.toml) through the scripts.
// The Java side (Content.applyToggles) switches a type off as "enabled": false; this runs 00_config.js, 01_content.js and
// 02_rules.js the way the game does, on the content of a world whose world.toml switched some types off (ConfigTest toggles,
// dumped by Dump), and checks what the scripts and the world generator's rules make of it. Also: 00_config.js has a switch
// for every island type the built-in content has (tools/gen_island_toggles.py keeps them in step).
// usage: node toggles_mock.js <server_scripts/stodd dir> <content JSON with switches> <builtin content JSON> <out: world rules>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const toggledTxt = fs.readFileSync(process.argv[3], 'utf8')
const builtinTxt = fs.readFileSync(process.argv[4], 'utf8')
const out = process.argv[5]
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

function load(contentTxt, toml) {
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
  // every mod installed, as in the pack; a type switched off is not active (06_discover.js: S.activeThemes)
  const active = C.islandThemes.filter(t => !t.off).map(t => t.id)
  const world = ctx.global.stoddWorldRules(C, active)
  const band = {}, theme = {}
  world.bands.forEach(b => { band[b.id] = b })
  world.themes.forEach(t => { theme[t.id] = t })
  return { C, world, band, theme, active }
}

// the defaults: a switch for every type but the hidden one, all on
const base = load(builtinTxt, {})
const types = Object.keys(base.C.islandTypes || {})
const shown = types.filter(id => !base.C.islandTypes[id].hidden)
const sw = Object.keys(base.C.islandToggles || {})
check(shown.length >= 30, 'the built-in island types: ' + shown.length)
check(sw.length === shown.length && shown.every(id => sw.indexOf(id) >= 0), '00_config.js has a switch for every island type but the hidden ones: missing ' +
  shown.filter(id => sw.indexOf(id) < 0) + ', extra ' + sw.filter(id => shown.indexOf(id) < 0))
check(sw.every(id => base.C.islandToggles[id] === true), 'every switch is on by default')
check(sw.indexOf('one_piece') < 0, 'no switch for the hidden One Piece type')
check(base.C.islandThemes.every(t => !t.off), 'nothing is off by default')

// a world.toml with the Nether Isle, the Riftwar Isle, the Desert Isle and the sky islands switched off
const toml = { islandToggles: { nether: false, mixed_nether_end: false, desert: false, sky: false } }
const x = load(toggledTxt, toml)
const off = id => { const t = x.C.islandThemes.find(t => t.id === id); return !!(t && t.off) }
check(off('nether') && off('mixed_nether_end') && off('desert'), 'the switched-off types are off in the scripts too')
check(!off('end') && !off('wild') && !off('mixed_nether_twilight') && !off('city'), 'the others are on')
check(x.active.indexOf('nether') < 0 && x.active.indexOf('desert') < 0 && x.active.indexOf('end') >= 0, 'not among the active types')
check(x.band.nether && !x.band.nether.on && x.band.mixed_nether_end && !x.band.mixed_nether_end.on, 'the world generator gets their bands closed')
check(x.band.end.on && x.band.mixed_nether_twilight.on && x.band.city.on, 'every other band open')
check(x.band.nether.hi - x.band.nether.lo > 0 && Math.abs(x.band.end.lo - base.band.end.lo) < 1e-12,
  'a closed band keeps its slice (no other special type moves: their islands become ordinary ones)')
check(x.theme.desert && !x.theme.desert.active && x.theme.wild.active, 'the Desert Isle is no longer rolled; Wild is')
check(x.C.skyIslands && x.C.skyIslands.enabled === false, 'sky = false: the sky islands are off')
check(x.C.deepIslands && x.C.deepIslands.enabled !== false, 'the sunken islands are not')
check(x.C.islandToggles.nether === false && x.C.islandToggles.end === true, 'the switches reach the scripts\' config as they are in the file')

fs.writeFileSync(out, JSON.stringify(x.world))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
