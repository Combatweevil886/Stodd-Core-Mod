// The map's boss plan (map/gen.js bossPlan) against the boss scripts themselves (64_route_bosses.js and
// 68_island_levels.js, run here with the map's route and islands standing in for the mod's): every island's fight must
// match. node map_boss_check.js <scripts dir> <content.json> <seed>...
'use strict'
const fs = require('fs'), path = require('path'), vm = require('vm')
const G = require(path.join(__dirname, '..', 'map', 'gen.js'))
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'map', 'data.json'), 'utf8'))
const [dir, contentFile, ...seeds] = process.argv.slice(2)
const content = JSON.parse(fs.readFileSync(contentFile, 'utf8')).set
const MODSETS = [
  null,
  new Set(['block_factorys_bosses', 'bosses_of_mass_destruction', 'cataclysm', 'edgerunner_nightcity_mobs', 'eeeabsmobs', 'malice_and_mischief_forge_', 'meetyourfight', 'mutantmonsters', 'terramity', 'twilightforest']),
  new Set(['twilightforest', 'cataclysm'])
]
const noop = new Proxy(function () { }, { get: () => noop, apply: () => noop })
let bad = 0, checked = 0
function fail(m) { if (bad < 30) console.log(m); bad++ }
for (const seedText of seeds.length ? seeds : ['123456789', '-4172144997902289642', '42']) {
  for (const weave of [true, false]) for (let mi = 0; mi < MODSETS.length; mi++) {
    const mods = MODSETS[mi]
    const w = new G.World(G.parseSeed(seedText), data, weave)
    const r = w.route
    const usable = id => { const ns = id.substring(0, id.indexOf(':')); return ns === 'minecraft' || ns === 'stodd' || mods == null || mods.has(ns) }
    const routeMock = { seed: Number(w.seed), start: r.start, fake: r.fake, laugh: r.laugh, chainNodes: r.chainNodes, roads: r.roads,
      node: i => r.node(i), nodeAt: (x, z) => r.nodeAt(x, z) }
    const S = {
      ready: true, cfg: { bossDefs: content.bossDefs, islandThemes: content.islandThemes, islandTypes: content.islandTypes },
      routeBuild: { dimOf: () => 'minecraft:overworld', hd: () => 0 }, routeNow: () => routeMock,
      J: { CompoundTag: function () { }, ResourceLocation: function (a, b) { this.id = a + ':' + b }, Attributes: {} }, UUIDS: {},
      log() { }, hash3: G.hash3,
      API: { skyIsland: (lv, x, z) => { const isl = w.finder.islandAt(x, z); return isl != null && w.isLifted(isl) ? {} : null } },
      islandAt: (lv, x, z) => { const isl = w.finder.islandAt(x, z); if (isl == null) return { ocean: true }; const t = w.typeOf(isl); return { ocean: false, theme: t } },
      routeInfo: (lv, n) => { const isl = w.islandOfNode(n); return { deep: isl != null && w.isSunk(isl) } }
    }
    const ctx = {
      console: { info() { }, warn() { }, error: m => console.log('ERR ' + m), log() { } },
      Java: { loadClass(n) {
        if (n === 'net.minecraft.core.registries.BuiltInRegistries') return { ENTITY_TYPE: { containsKey: rl => usable(rl.id) }, ITEM: { containsKey: () => true } }
        throw new Error('no class ' + n)
      } },
      ServerEvents: noop, PlayerEvents: noop, EntityEvents: noop, BlockEvents: noop, ItemEvents: noop, LevelEvents: noop, Text: noop, Utils: noop
    }
    ctx.global = ctx
    ctx.global.stodd = S
    ctx.global.stoddKindOf = t => { const d = content.islandTypes && content.islandTypes[t.id]; return d && d.kind ? String(d.kind) : t.id.indexOf('city') === 0 ? 'city' : 'dressed' }
    vm.createContext(ctx)
    for (const f of ['68_island_levels.js', '64_route_bosses.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f })
    const plan = w.bossPlan(mods)
    const level = {}
    for (const n of r.nodes) {
      checked++
      const mine = plan.get(n.id)
      const where = 'seed ' + seedText + (weave ? ' woven' : ' straight') + ' mods#' + mi + ' node ' + n.id + ': '
      if (Number(n.road) >= 0) { if (!mine || mine.kind !== 'guardian') fail(where + 'road island without its guardian'); continue }
      const enc = S.routeEncounterOf(level, n)
      if (enc == null) { if (mine != null) fail(where + 'map has ' + mine.kind + ' ' + mine.group + ', the script none'); continue }
      if (mine == null) { fail(where + 'script has ' + enc.kind + ', the map none'); continue }
      if (enc.kind !== mine.kind) { fail(where + 'kind ' + mine.kind + ' vs ' + enc.kind); continue }
      const group = enc.kind === 'roam' ? enc.d.group : S.routeBossGroup(n, level)
      if (group.join('+') !== mine.group.join('+')) fail(where + 'group ' + mine.group.join('+') + ' vs ' + group.join('+'))
      if (enc.tier !== mine.tier) fail(where + 'tier ' + mine.tier + ' vs ' + enc.tier)
      if (enc.kind === 'roam' && enc.level !== mine.level) fail(where + 'level ' + mine.level + ' vs ' + enc.level)
      if (enc.kind === 'boss') { const il = S.islandLevelOfNode(n) + 1; if (Math.min(20, il) !== mine.level) fail(where + 'boss level ' + mine.level + ' vs ' + il) }
    }
  }
}
console.log((bad ? 'MISMATCH: ' + bad : 'map boss plan matches the boss scripts') + ' (' + checked + ' islands checked)')
process.exit(bad ? 1 : 0)
