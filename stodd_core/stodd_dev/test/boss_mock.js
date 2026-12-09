// Mock run of 71_custom_bosses.js and 64_route_bosses.js (no game): pools, island-type encounters, the summon command,
// (3.9.1) roaming bosses: which islands, which boss, its level, the encounter.
// usage: node boss_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

const cmds = []
const handlers = {}
function on(name) { return fn => { (handlers[name] = handlers[name] || []).push(fn) } }
const T = new Proxy({}, { get: (o, k) => (...a) => ({ text: a.join(''), append(x) { return this }, color() { return this }, bold() { return this } }) })
const ctx = {
  console: { info() { }, warn: m => console.log('WARN ' + m), error: m => console.log('ERR ' + m), log() { } },
  Text: T, Item: { of: (id, n) => ({ id, n }) }, Ingredient: { of: () => ({ getItemIds: () => [] }) },
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd') }, EntityEvents: { death: on('death'), spawned: on('spawned') },
  PlayerEvents: { loggedIn: on('login'), tick: on('ptick') },
  Java: { loadClass(n) {
    // the registries: every entity exists except those of 'legendary_monsters' (a mod "not in this pack")
    if (n === 'net.minecraft.core.registries.BuiltInRegistries') return { ENTITY_TYPE: { containsKey: rl => String(rl.s).indexOf('legendary_monsters:') !== 0 }, ITEM: { containsKey: () => true } }
    throw new Error('no ' + n)
  } }
}
ctx.global = ctx
// a small CompoundTag (the encounter state in server.persistentData)
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, getCompound(k) { return this.m[k] }, remove(k) { delete this.m[k] },
  putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' }, putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 },
  putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }
})
const themeOfNode = { 1: 'desert', 2: 'nether', 3: 'desert', 4: 'desert', 5: 'desert', 6: 'desert', 7: 'desert', 8: 'desert' }
const S = {
  ready: true, cfg: cfg,
  J: { ResourceLocation: function (a, b) { this.s = a + ':' + b }, BuiltInRegistries: { ENTITY_TYPE: { containsKey: () => true }, ITEM: { containsKey: () => true } }, CompoundTag: Tag },
  run: (server, c) => cmds.push(c), uuidOf: e => 'uuid', log: m => console.log('LOG ' + m),
  hash3: (a, b, s) => { let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ (s | 0)) | 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0 },
  islandAt: (level, x, z) => ({ ocean: false, theme: { id: themeOfNode[x / 1000] || 'wild' } }),
  API: { skyIsland: () => null },
  routeBuild: { centreOf: () => ({ x: 0, z: 0 }) }, routeNow: () => null, routeInfo: () => ({ name: 'Test Isle', x: 0, z: 0 }),
  // 3.9.1: island levels (68_island_levels.js) - the mock nodes carry theirs
  islandLevelOfNode: n => n.lvl == null ? null : n.lvl, islandBossBonus: () => 1, bossLevelCap: () => 20,
  typeId: e => e.type, scaleBoss: (e, l) => { e.scaled = l }
}
ctx.global.stodd = S
vm.createContext(ctx)
for (const f of ['71_custom_bosses.js', '64_route_bosses.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f })

const defs = S.customBossDefs
check(defs && defs.abyss, 'the custom boss is loaded')
const RT = S.routeBossTest
check(RT && RT.pools, 'route bosses loaded')
check(JSON.stringify(RT.pools[5]).indexOf('"@abyss"') >= 0, 'abyss joins tier 5: ' + JSON.stringify(RT.pools[5]))
check(JSON.stringify(RT.pools[6]).indexOf('cataclysm:ignis') >= 0, 'a mod boss joins tier 6: ' + JSON.stringify(RT.pools[6]))
const level = { getServer: () => ({ scheduleInTicks() { } }), getGameTime: () => 5, dimension: () => ({ location: () => 'minecraft:overworld' }), getEntities: () => [] }
function node(id, boss) { return { id, boss: boss || 0, vihitor: false, x: id * 1000, z: 0, bx: () => id * 1000, bz: () => 0, special: () => false } }
let hits = 0
for (let i = 1; i <= 8; i++) {
  const e = RT.typeEncounter(level, node(i))
  if (themeOfNode[i] !== 'desert') check(e == null, 'no encounter on ' + themeOfNode[i])
  else if (e) hits++
}
check(hits > 0 && hits < 7, 'chance 0.5 picks some of the 7 desert islands: ' + hits)
check(RT.typeEncounter(level, node(3, 4)) == null, 'a boss island keeps its own fight')
let desert = null
for (let i = 1; i <= 8 && desert == null; i++) if (RT.typeEncounter(level, node(i))) desert = node(i)
check(JSON.stringify(RT.groupFor(desert, level)) === '["@abyss"]', 'groupFor gives the custom boss')
check(RT.tierOf(level, desert) === 4, 'announced at its tier')
S.spawnCustomBoss(level, defs.abyss, 10.5, 70, 20.5, ['stodd_rb', 'stodd_rb_3'])
const c = cmds[cmds.length - 1]
check(/^execute in minecraft:overworld run summon minecraft:warden 10\.5 70 20\.5 \{/.test(c), 'summon: ' + c)
check(c.indexOf('{Name:"minecraft:generic.max_health",Base:1500d}') > 0 && c.indexOf('Health:1500f') > 0, 'health in the NBT')
check(c.indexOf('CustomName:"{\\"text\\":\\"The Abyss Warden\\",\\"color\\":\\"gold\\"}"') > 0, 'name as quoted JSON: ' + c)
check(c.indexOf('"stodd_rb_3"') > 0 && c.indexOf('"stodd_cb_abyss"') > 0, 'tags')
check(handlers.cmd && handlers.cmd.length === 2 && handlers.death.length === 1, 'commands and death handler registered')

// ---------------------------------------------------------------- 3.9.1: roaming bosses
check(RT.roam && RT.roam.length >= 60, 'the roaming list is loaded: ' + (RT.roam && RT.roam.length))
check(RT.roam.every(d => d.lo >= 1 && d.hi <= 20 && d.lo <= d.hi), 'every roaming boss has levels [from, to] within 1-20')
check(RT.bars['mutantmonsters:mutant_zombie'] === 'green' && RT.bars['twilightforest:naga'] == null, 'boss bars only for mods without their own')
for (let l = 2; l <= 20; l++) {
  let n = RT.roam.filter(d => d.lo <= l && l <= d.hi && !d.only && d.id.indexOf('legendary_monsters:') !== 0).length
  check(n >= 6, 'at least 6 bosses can roam level ' + l + ' (' + n + ')')
}
// a world of ordinary islands: themes by id, levels along the route
const THEMES = ['wild', 'wild', 'nether', 'desert', 'gloomwood', 'end', 'meadow', 'woodland', 'jungle', 'city', 'city_primitive', 'cyberpunk', 'SKY']
themeOfNode.length = 0
function onode(id, lvl, extra) {
  const th = THEMES[id % THEMES.length]
  return Object.assign({ id, boss: 0, vihitor: false, road: -1, lvl, x: 5000 + id, z: id * 10, bx: () => 5000 + id, bz: () => id * 10, special: () => false, th }, extra || {})
}
S.islandAt = (lv, x, z) => { const th = THEMES[(x - 5000) % THEMES.length]; return { ocean: false, theme: { id: th } } }
S.API = { skyIsland: (lv, x, z) => THEMES[(x - 5000) % THEMES.length] === 'SKY' ? {} : null }
let met = 0, bad = [], byId = {}, total = 0, early = 0
for (let id = 100; id < 3100; id++) {
  const lvl = 1 + Math.floor((id - 100) / 150)     // 20 levels, 150 islands each
  const n = onode(id, lvl), r = RT.roamOf(level, n)
  total++
  if (r == null) continue
  met++
  if (lvl < 2) early++
  const d = r.d
  if (lvl < d.lo || lvl > d.hi) bad.push(d.id + ' at level ' + lvl)
  if (n.th === 'SKY') bad.push('a boss on a sky island')
  if ((n.th === 'city' || n.th === 'city_primitive' || d.only) && d.prefers.indexOf(n.th) < 0) bad.push(d.id + ' on ' + n.th)
  if (d.id.indexOf('legendary_monsters:') === 0) bad.push(d.id + ' is not in the pack')
  if (r.level !== lvl) bad.push('level ' + r.level + ' on a level ' + lvl + ' island')
  byId[d.id] = (byId[d.id] || 0) + 1
}
check(bad.length === 0, 'roaming bosses fit their islands: ' + bad.slice(0, 5).join('; '))
check(early === 0, 'none below roamFromLevel')
const share = met / total
check(share > 0.07 && share < 0.12, 'about 12% of the ordinary islands that can have one (sky islands and level 1 excluded): ' + share.toFixed(3))
check(Object.keys(byId).length >= 50, 'many different bosses are met: ' + Object.keys(byId).length)
check(RT.roam.filter(d => d.id === 'mowziesmobs:umvuthi').length === 1 && Object.keys(byId).indexOf('mowziesmobs:umvuthi') >= 0, 'Umvuthi rules a Tribal Town somewhere')
// the same island gives the same boss again (a fresh cache), and boss islands / roads / the start keep their own
const probe = []
for (let id = 100; id < 3100 && probe.length < 5; id++) { const n = onode(id, 1 + Math.floor((id - 100) / 150)); const r = RT.roamOf(level, n); if (r) probe.push([n, r.d.id]) }
RT.roamCache.clear()
check(probe.every(p => { const r = RT.roamOf(level, p[0]); return r && r.d.id === p[1] }), 'the pick is the same every time')
const pn = probe[0][0]
RT.roamCache.clear()
check(RT.roamOf(level, Object.assign({}, pn, { boss: 2 })) == null, 'not on a boss island')
RT.roamCache.clear()
check(RT.roamOf(level, Object.assign({}, pn, { road: 1 })) == null, 'not on a Road Poneglyph island')
RT.roamCache.clear()
check(RT.roamOf(level, Object.assign({}, pn, { special: () => true })) == null, 'not on the start island')
// a sunken island: not known at first (asked again later), then no roaming boss there
let calls = 0
S.API.deepNear = () => (++calls === 1 ? null : [[pn.x + 10, pn.z, 0, 40, 60]])
RT.roamCache.clear()
check(RT.roamOf(level, pn) == null && !RT.roamCache.has(pn.id), 'a sunken island not known yet is asked again later')
check(RT.roamOf(level, pn) == null && RT.roamCache.has(pn.id), 'a sunken island has no roaming boss')
delete S.API.deepNear
// 3.9.2: the Log Pose (62_poneglyphs.js routeInfo) says which route islands sank
const oldInfo = S.routeInfo
S.routeInfo = () => ({ name: 'Test Isle', x: 0, z: 0, deep: true })
RT.roamCache.clear()
check(RT.roamOf(level, pn) == null, 'an island the Log Pose knows is sunken has no roaming boss')
S.routeInfo = oldInfo
RT.roamCache.clear()
const enc = RT.encounterOf(level, pn)
check(enc && enc.kind === 'roam' && enc.tier === RT.levelTier(pn.lvl), 'encounterOf: a roaming fight at its level tier')
check(JSON.stringify(RT.groupFor(pn, level)) === JSON.stringify(enc.d.group), 'groupFor gives the roaming boss')
check(RT.levelTier(1) === 1 && RT.levelTier(4) === 2 && RT.levelTier(12) === 4 && RT.levelTier(20) === 5, 'level tiers: 1->1, 4->2, 12->4, 20->5 (at most 5)')

// the encounter itself: ring, announcement, spawn, level, boss identity, bar
const titles = [], sched = []
let at = { x: 0, z: 0 }
const player = { getX: () => at.x, getZ: () => at.z, username: 'Tester', tell() { } }
Object.assign(S.routeBuild, {
  ringSpots: () => [{ x: 5020, z: 0 }], chunksLoaded: () => true, groundOf: () => ({ ok: true, slope: 0, base: 63 }),
  playersIn: () => [player], hd: (a, b, c, d) => Math.hypot(a - c, b - d), gameTime: () => 100,
  title: (srv, who, head, sub) => titles.push([head, sub]), sound() { }
})
// a level-7 island with a boss that draws no bar of its own
let barNode = null
for (let id = 1000; id < 6000 && barNode == null; id++) {
  const n = onode(id, 7)
  RT.roamCache.delete(id)
  const r = RT.roamOf(level, n)
  if (r && RT.bars[r.d.group[0]]) barNode = n
}
check(barNode != null, 'found an island with a barless roaming boss')
at = { x: barNode.x, z: barNode.z }
const ents = []
const srv2 = { scheduleInTicks: (t, f) => sched.push(f), tell() { }, persistentData: new Tag() }
const level2 = {
  getServer: () => srv2, getGameTime: () => 100,
  dimension: () => ({ location: () => 'minecraft:overworld' }), getEntities: () => ents
}
const r2 = RT.roamOf(level2, barNode)
cmds.length = 0
check(RT.start(level2, barNode, null, true) === 'started', 'the roaming encounter starts')
check(titles.length === 1 && titles[0][0].translate === 'entity.' + r2.d.group[0].replace(':', '.') && /Lv 7/.test(titles[0][1].text), 'announced by its name and level: ' + JSON.stringify(titles[0]))
sched.shift()()   // the wind-up ends: spawn
check(cmds.some(c => c.indexOf('summon ' + r2.d.group[0] + ' ') > 0), 'summoned: ' + cmds.filter(c => c.indexOf('summon') >= 0)[0])
const pdm = {}, tg = new Set(['stodd_rb', 'stodd_rb_' + barNode.id])
const en = { type: r2.d.group[0], isLiving: () => true, getTags: () => ({ contains: t => tg.has(t) }), addTag: t => tg.add(t),
  getPersistentData: () => ({ putInt: (k, v) => { pdm[k] = v }, putString: (k, v) => { pdm[k] = v }, contains: k => k in pdm, getString: k => pdm[k] }) }
ents.push(en)
sched.shift()()   // a tick later: levels, identity, bar
check(en.scaled === 7, 'it takes its island\'s level: ' + en.scaled)
check(pdm.stodd_boss_id === r2.d.group[0], 'it counts as a boss for bounties and titles')
check(tg.has('stodd_rbar') && pdm.stodd_bar === RT.bars[r2.d.group[0]] && JSON.parse(pdm.stodd_bar_name).translate.indexOf('entity.') === 0, 'a STODD boss bar: ' + pdm.stodd_bar_name)
const f = RT.live.get(barNode.id)
check(f && f.roam === r2.d.id && f.tier === RT.levelTier(7), 'the fight is tracked with its tier')
RT.win(level2.getServer(), level2, barNode, f)
check(cmds.some(c => c.indexOf('setblock 5020 64 0 minecraft:chest{Items:[') > 0), 'a reward chest is left')
check(cmds.some(c => / minecraft:air replace #minecraft:logs$/.test(c)), 'the trees standing in the ring are cleared')

// 3.9.3: an island with no open ground (a city, a big centrepiece): before, the fight never started and nothing said why
let others = []
for (let id = 6000; id < 12000 && others.length < 3; id++) {
  const n = onode(id, 7)
  RT.roamCache.delete(id)
  if (RT.roamOf(level2, n)) others.push(n)
}
check(others.length === 3, 'three more roaming islands')
const cityN = others[0]
Object.assign(S.routeBuild, {
  ringSpots: (cx, cz, a, b) => [{ x: cx + a, z: cz }, { x: cx + b, z: cz }],
  groundOf: () => ({ ok: false, why: 'built' }), surfaceY: () => 71, blockIdAt: () => 'minecraft:stone_bricks'
})
cmds.length = 0
const lr = RT.buildRing(level2, cityN, null)
check(lr.spot != null && lr.light === true && lr.spot.y === 71, 'no open ground: a light ring on what is there ' + JSON.stringify(lr))
check(cmds.filter(c => / minecraft:campfire keep$/.test(c)).length === 8 && !cmds.some(c => / fill /.test(c)), 'a light ring only sets braziers (no pillars, nothing cleared)')
check(RT.start(level2, cityN, null, false) === 'started', 'and its fight starts')
check(String(RT.rec(srv2, cityN.id).getString('s')) === 'ring', 'the ring is recorded')
// water everywhere: the last resort is beside the waystone
S.routeBuild.blockIdAt = () => 'minecraft:water'
const wr = RT.buildRing(level2, others[1], null)
check(wr.spot != null && wr.spot.x === 4 && wr.light, 'all water: beside the waystone ' + JSON.stringify(wr))
// not loaded: it waits, says why, and is tried again soon
S.routeBuild.chunksLoaded = () => false
const nl = RT.start(level2, others[1], null, false)
check(/not loaded/.test(nl) && /not loaded/.test(RT.whyNot.get(others[1].id)) && RT.noSpot.get(others[1].id) === 200, 'not loaded: waits 5 s and says why: ' + nl)
S.routeBuild.chunksLoaded = () => true
S.routeBuild.blockIdAt = () => 'minecraft:stone_bricks'

// 3.9.3: a boss that does not appear (its mod refused the summon): said, and another boss is tried
const nn = others[2], first = RT.roamOf(level2, nn).d
sched.length = 0
check(RT.start(level2, nn, null, true) === 'started', 'the next fight starts')
sched.shift()()   // spawn
ents.length = 0
sched.shift()()   // a tick later: nothing there
check(RT.refused()[first.group[0]] === true && !RT.live.has(nn.id), 'nothing appeared: that boss is set aside and the fight ends')
check(/did not appear/.test(RT.whyNot.get(nn.id)) && RT.noSpot.get(nn.id) === 500, 'it says so and tries again in 20 s: ' + RT.whyNot.get(nn.id))
const again = RT.roamOf(level2, nn)
check(again == null || again.d.id !== first.id, 'another boss next time: ' + (again ? again.d.id : 'none'))
// Peaceful: every hostile boss vanishes; nothing is set aside, it says why
const before = Object.keys(RT.refused()).length
level2.getDifficulty = () => 'PEACEFUL'
sched.length = 0
RT.start(level2, nn, null, true)
sched.shift()(); sched.shift()()
check(Object.keys(RT.refused()).length === before && /Peaceful/.test(RT.whyNot.get(nn.id)), 'Peaceful: said, nothing set aside')
delete level2.getDifficulty

// ---------------------------------------------------------------- 4.0.3: varied boss islands
// six chains of 42 islands, a boss island every seventh (tier 1 - 5 along the chain), levels 1 - 20 along it
const NODES = {}, LISTS = []
for (let c = 0; c < 6; c++) {
  const l = []
  for (let i = 0; i < 42; i++) {
    const id = 20000 + c * 100 + i
    const boss = i % 7 === 6 ? Math.min(5, 1 + Math.floor(i / 9)) : 0
    NODES[id] = Object.assign(onode(id, 1 + Math.floor(i * 19 / 41)), { chain: c, boss })
    if (NODES[id].th === 'SKY') NODES[id].th = 'wild'
    l.push(id)
  }
  LISTS.push(l)
}
S.routeNow = () => ({ chainNodes: LISTS, node: id => NODES[id] })
S.islandAt = (lv, x, z) => ({ ocean: false, theme: { id: (NODES[x - 5000] || {}).th || 'wild' } })
S.API = { skyIsland: () => null }
let keys = {}, repeats = [], misfit = [], fromRoam = 0, islands = 0
LISTS.forEach((l, c) => {
  const seenOnChain = []
  l.forEach(id => {
    const n = NODES[id]
    if (!n.boss) return
    islands++
    const g = RT.groupFor(n, level).join('+')
    keys[g] = (keys[g] || 0) + 1
    if (seenOnChain.slice(-3).indexOf(g) >= 0) repeats.push('chain ' + c + ' island ' + id + ': ' + g)
    seenOnChain.push(g)
    const ch = S.routeBossChoice(n, level, 0)
    if (ch && ch.d) {
      fromRoam++
      const lv = n.lvl + S.islandBossBonus()
      if (lv < ch.d.lo || lv > ch.d.hi) misfit.push(ch.d.id + ' at level ' + lv)
      if (ch.d.id.indexOf('legendary_monsters:') === 0) misfit.push(ch.d.id + ' is not in the pack')
    }
    if (JSON.stringify(RT.groupFor(n, level)) !== JSON.stringify(g.split('+'))) repeats.push('island ' + id + ' changed its boss')
  })
})
check(repeats.length === 0, 'no boss island has the boss of one of the three before it on its chain: ' + repeats.slice(0, 3).join(' | '))
check(Object.keys(keys).length >= islands * 0.6, 'the boss islands have many different bosses: ' + Object.keys(keys).length + ' for ' + islands + ' islands')
check(fromRoam >= islands * 0.4 && misfit.length === 0, 'the pack\'s other bosses fight on boss islands too, at levels that fit them: ' + fromRoam + ' of ' + islands + ' ' + misfit.slice(0, 3).join('; '))
console.log('   boss islands: ' + Object.keys(keys).length + ' different bosses on ' + islands + ' boss islands')

console.log('   roaming share ' + share.toFixed(3) + ' of ' + total + ' mock islands, ' + Object.keys(byId).length + ' bosses met')
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
