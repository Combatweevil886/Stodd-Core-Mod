// 4.0 origins mock (no game): the Weakling's derived settings, the Cyberware User (Max Load boost through Edgerunner's
// Immunosuppression, cyberpsychosis held at zero, grafted Skeleton implants), origin luck pools, spawn kits, water
// weakness gear, and the shared key layout plan of the client script.
// usage: node origins4_mock.js <embedded/kubejs dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const root = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
const dir = path.join(root, 'server_scripts/stodd')
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }
const handlers = {}, cmds = []
function on(name) { return fn => { (handlers[name] = handlers[name] || []).push(fn) } }
const txt = (...a) => ({ text: a.join(''), append(x) { this.text += (x && x.text) || ''; return this } })
const T = new Proxy({ of: txt }, { get: (o, k) => o[k] || txt })
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' },
  putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 }, putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }
})
function Stack(id, n, ench) {
  return { id, n: n == null ? 1 : n, ench: ench || [], isEmpty() { return this.id === 'minecraft:air' || this.n <= 0 }, copy() { return Stack(this.id, this.n, this.ench) },
    shrink(k) { this.n -= k }, getNbt() { const e = this.ench; return e.length === 0 ? null : { getList: () => ({ size: () => e.length, getCompound: i => ({ getString: () => e[i] }) }) } } }
}
const AIR = Stack('minecraft:air', 0)
// ------------------------------------------------------------------ Edgerunner
const psyState = new Map(), chrome = new Map()
const Psy = {
  getDebugPressure: p => (psyState.get(p) || {}).pressure || 0, debugSetPressure: (p, v) => { psyState.get(p).pressure = v },
  getDebugDegradation: p => (psyState.get(p) || {}).deg || 0, debugSetDegradation: (p, v) => { psyState.get(p).deg = v },
  getDebugPhase: p => (psyState.get(p) || {}).phase || 0, debugSetPhase: (p, v) => { psyState.get(p).phase = v },
  clearAllManualSymptoms: p => { const s = psyState.get(p) || {}; const n = s.sym || 0; s.sym = 0; return n }
}
let recomputes = 0
const CapSvc = { recomputeAndPersist: p => { recomputes++; return 0 } }
const Bridge = {
  toCyberwareJson: p => JSON.stringify(chrome.get(p) || {}), replaceCyberwareJson: (p, s) => { chrome.set(p, JSON.parse(s)); return true },
  hasInstalledItem: (p, id) => { const d = chrome.get(p) || {}; return Object.values(d.installed_body_slots || {}).indexOf(id) >= 0 }
}
let curiosSlots = []
const Curios = { getCuriosInventory: p => ({ resolve: () => ({ orElse: () => ({ getEquippedCurios: () => ({
  getSlots: () => curiosSlots.length, getStackInSlot: i => curiosSlots[i], setStackInSlot: (i, s) => { curiosSlots[i] = s } }) }) }) }) }
const ITEMS = ['project_edgerunner:internal_parts', 'project_edgerunner:capacity_upgrade_t2', 'project_edgerunner:mantis_blades', 'project_edgerunner:guide',
  'project_edgerunner:epimorphic_skeleton', 'stodd_chrome:adamant_skeleton', 'jujutsucraft:knife', 'jujutsucraft:sukuna_finger', 'jujutsucraft:uniform_gojo',
  'malum:sacred_spirit', 'malum:ring_of_esoteric_reaping', 'malum:spirit_altar', 'minecraft:stone']
const ctx = {
  console: { info() { }, warn: m => console.log('WARN ' + m), error: m => console.log('ERR ' + m), log() { } },
  Text: T, Item: { empty: AIR, of: id => Object.assign(Stack(id), { hasTag: t => t === 'project_edgerunner:cyberware/skeleton' && /skeleton/.test(id) }) },
  JsonIO: { read: () => null, write() { } },
  Java: { loadClass(n) {
    if (n === 'com.edgerunner.cyberware.CyberwareCapacityService') return CapSvc
    if (n === 'com.edgerunner.cyberpsychosis.CyberpsychosisRuntime') return Psy
    if (n === 'com.edgerunner.cyberware.CyberwareSyncService') return { syncInstalledStateAndHud() { } }
    if (n === 'top.theillusivec4.curios.api.CuriosApi') return Curios
    if (n.endsWith('.ResourceLocation')) return function (s) { this.s = String(s) }
    if (n.endsWith('.BuiltInRegistries')) return { MOB_EFFECT: { get: rl => rl.s }, ITEM: { keySet: () => ITEMS } }
    if (n.endsWith('.MobEffectInstance')) return function (eff, t, amp, a, v, i) { this.eff = eff; this.t = t; this.amp = amp; this.visible = v; this.getAmplifier = () => amp; this.getDuration = () => t }
    if (n.endsWith('IntegerArgumentType')) return {}
    throw new Error('no ' + n)
  } },
  ServerEvents: { commandRegistry: on('cmd') }, BlockEvents: { rightClicked: on('rclick') }, EntityEvents: { death: on('death') },
  PlayerEvents: { tick: on('ptick'), loggedIn: on('login'), respawned: on('respawn') }, ClientEvents: { loggedIn: on('clogin') }
}
const server = { scheduleInTicks(n, fn) { fn() } }
function Player(name, origin, lvl) {
  const inv = []; for (let i = 0; i < 41; i++) inv.push(AIR)
  const p = { username: name, origin, lvl, pd: new Tag(), fx: {}, msg: [], server, age: 0, water: false, creative: false, given: [],
    isCreative() { return this.creative }, isSpectator: () => false, isInWaterOrBubble() { return this.water },
    tell(m) { this.msg.push(m && m.text) }, setStatusMessage(m) { this.msg.push(m && m.text) },
    getEffect(e) { return this.fx[e] || null }, hasEffect(e) { return !!this.fx[e] }, removeEffect(e) { delete this.fx[e] }, addEffect(i) { this.fx[i.eff] = i },
    give(st) { this.given.push(st.id) }, drop() { }, getMainHandItem() { return this.hand || AIR },
    getInventory() { return { getContainerSize: () => inv.length, getItem: i => inv[i], removeItemNoUpdate: i => { const s = inv[i]; inv[i] = AIR; return s },
      add: s => { const i = inv.findIndex((x, k) => k < 36 && x.isEmpty()); if (i < 0) return false; inv[i] = s; return true }, items: inv.slice(0, 36) } },
    inv }
  psyState.set(p, {})
  return p
}
const S = {
  cfg, getOrigin: p => p.origin, getLevel: p => p.lvl, data: p => p.pd, log() { }, run: (s, c) => cmds.push(c), itemName: id => id,
  chromeBridge: () => Bridge, chromeData: p => chrome.has(p) ? JSON.parse(JSON.stringify(chrome.get(p))) : null,
  cyberCapacityTarget: (p, o) => o === 'cyberware_user' ? 700 + 25 * (p.lvl - 1) : (o === 'human' ? 140 : null),
  heldPower: (p, sys) => p.ateFruit && sys === 'fruit' ? 'x' : null, chromeLoad: p => p.load || 0,
  onOriginChanged: (p, o, prev) => { p.base = (p.base || 0) + 1 }
}
ctx.global = ctx
ctx.global.stodd = S
vm.createContext(ctx)
for (const f of ['27_cyber_origin.js', '28_origin_luck.js', '29_spawn_kits.js', '29_water_gear.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f })
vm.runInContext(fs.readFileSync(path.join(root, 'client_scripts/stodd_keybinds.js'), 'utf8'), ctx, { filename: 'stodd_keybinds.js' })

// ------------------------------------------------------------------ the Weakling (cfg after stoddDerive)
const w = cfg.weakling4
check(w && w.enabled === true, 'weakling4 on')
check(!cfg.originLevels || !cfg.originLevels.weakling, 'the Weakling has no level cap of its own any more')
check(cfg.traits.weakling.allStart === 0.7 && cfg.traits.weakling.allPerLevel === 0.04 && !cfg.traits.weakling.allQuad, 'Weakling damage: x0.7 at level 1, +4% a level')
const at20 = cfg.traits.weakling.allStart * (1 + cfg.traits.weakling.allPerLevel * 19)
check(at20 > 1.15 && at20 < 1.3, 'Weakling at level 20 hits x' + at20.toFixed(2) + ': above a human, not crazy')
check(cfg.traits.weakling.allPerLevel > cfg.traits.sorcerer.allPerLevel, 'the Weakling grows faster than any other origin trait')
const rows = cfg.slotsByMilestone.weakling, tot = r => Object.values(r).reduce((a, b) => a + b, 0)
check(rows.length === 5 && tot(rows[0]) === 1 && tot(rows[4]) === tot(cfg.slots.human), 'Weakling slots: 1 at level 1, a human\'s at level 20 (' + rows.map(tot).join(',') + ')')
check(cfg.originMaxHit && cfg.originMaxHit.weakling === 1000, 'Weakling damage cap 1000')
check(cfg.mastery.weakling.healthQuad === w.healthQuad, 'Weakling health growth from weakling4')

// ------------------------------------------------------------------ the Cyberware User
check(S.immunoAmplifier(900, 320) === 16 && (1.3 + 1.6) * 320 >= 900 && (1.3 + 1.5) * 320 < 900, 'amplifier 16 lifts 320 to 900')
check(S.immunoAmplifier(300, 320) === -1, 'no boost when Edgerunner already gives enough')
for (const [t, s] of [[1470, 384], [1000, 416], [960, 320]]) {
  const a = S.immunoAmplifier(t, s)
  check((1.3 + 0.1 * a) * s >= t - 1e-6 && (a === 0 || (1.3 + 0.1 * (a - 1)) * s < t), 'amplifier ' + a + ' is the least for ' + t + ' from ' + s)
}
const cy = Player('Chrome', 'cyberware_user', 1), hu = Player('Joe', 'human', 1)
check(S.cyberCapacityTarget(cy, 'cyberware_user') === 320 && S.cyberCapacityTotal(cy, 'cyberware_user') === 700, 'the command base is held at 320 for the Cyberware User')
check(S.cyberCapacityTarget(hu, 'human') === 140, 'other origins keep their capacity command')
chrome.set(cy, { max_capacity_without_immuno: 320, max_capacity: 320, current_load: 10, installed_body_slots: {}, installed_components: {} })
let b = S.applyChromeBoost(cy, false)
check(b && b.target === 900 && b.amp === 16, 'Max Load target 900 (700 + bonus 200) and amplifier 16: ' + JSON.stringify(b))
const fx = cy.fx['project_edgerunner:inmunosupresion']
check(fx && fx.amp === 16 && fx.visible === false && fx.t === 2400, 'hidden Immunosuppression 16 on the Cyberware User')
check(recomputes > 0, 'Edgerunner recomputes its Max Load')
cy.lvl = 20
b = S.applyChromeBoost(cy, false)
check(b.target === 700 + 25 * 19 + 200 + 5 * 19 && cy.fx['project_edgerunner:inmunosupresion'].amp === b.amp, 'level 20 target ' + b.target + ', boost raised to ' + b.amp)
check(S.applyChromeBoost(hu, false) == null && !hu.fx['project_edgerunner:inmunosupresion'], 'a human gets no boost')
Object.assign(psyState.get(cy), { pressure: 80, deg: 40, phase: 2, sym: 3 })
cy.fx['project_edgerunner:cyberpsychosis'] = { amp: 0 }
check(S.holdChromeSane(cy) === true, 'cyberpsychosis found and cleared')
const ps = psyState.get(cy)
check(ps.pressure === 0 && ps.deg === 0 && ps.phase === 0 && ps.sym === 0 && !cy.fx['project_edgerunner:cyberpsychosis'], 'pressure, degradation, phase, symptoms and the effect at zero')
Object.assign(psyState.get(hu), { pressure: 80 })
check(S.holdChromeSane(hu) === false && psyState.get(hu).pressure === 80, 'a human\'s cyberpsychosis is left to Edgerunner')
// grafts
cy.pd.putString('chromeGrafts', JSON.stringify(['stodd_chrome:adamant_skeleton']))
check(S.assertGrafts(cy) === 1, 'a graft written into Edgerunner\'s data')
const cd = chrome.get(cy)
check(cd.installed_components.stodd_graft_skeleton_1 === 'stodd_chrome:adamant_skeleton' && cd.current_load > 10, 'the graft is an installed component with its Load')
check(S.assertGrafts(cy) === 0, 'a graft already there is not written twice')
delete chrome.get(cy).installed_components.stodd_graft_skeleton_1
check(S.assertGrafts(cy) === 1, 'a graft the Ripperdoc dropped is put back')
// origin change away: the boost goes
cy.origin = 'human'
S.onOriginChanged(cy, 'human', 'cyberware_user')
check(!cy.fx['project_edgerunner:inmunosupresion'], 'leaving the origin takes the boost away')

// ------------------------------------------------------------------ origin luck
check(S.luckKindOf('cyberware_user') === 'cyber' && S.luckKindOf('sorcerer') === 'sorcery' && S.luckKindOf('dark_magician') === 'magic' && S.luckKindOf('human') == null, 'luck kinds by origin')
const pc = S.buildLuckPools(ITEMS, 'cyber')
check(pc.common.indexOf('project_edgerunner:internal_parts') >= 0 && pc.common.indexOf('project_edgerunner:capacity_upgrade_t2') >= 0, 'chrome parts are common luck')
check(pc.rare.indexOf('project_edgerunner:mantis_blades') >= 0 && pc.rare.indexOf('stodd_chrome:adamant_skeleton') >= 0 && pc.rare.indexOf('project_edgerunner:guide') < 0, 'implants are rare luck, the guide is not luck')
const pj = S.buildLuckPools(ITEMS, 'sorcery')
check(pj.common.indexOf('jujutsucraft:knife') >= 0 && pj.rare.indexOf('jujutsucraft:sukuna_finger') >= 0 && pj.common.concat(pj.rare).indexOf('jujutsucraft:uniform_gojo') < 0, 'cursed tools and Sukuna\'s fingers for Sorcerers, no uniforms')
const pm = S.buildLuckPools(ITEMS, 'magic')
check(pm.common.indexOf('malum:sacred_spirit') >= 0 && pm.rare.indexOf('malum:ring_of_esoteric_reaping') >= 0 && pm.common.concat(pm.rare).indexOf('malum:spirit_altar') < 0, 'spirits and rings for Dark Magicians')
let seq = [0.01, 0.5], k = 0
check(S.pickLuck('cyber', () => seq[k++ % 2], pc) !== null, 'a luck pick comes out')

// ------------------------------------------------------------------ spawn kits
const V = S.kitVerdict
check(V('human', 'trueprimepiecetwo:weathered_katana') === 'remove' && V('human', 'malum:encyclopedia_arcana') === 'remove', 'a human loses other origins\' gear')
check(V('devil_fruit_user', 'trueprimepiecetwo:weathered_katana') === 'keep' && V('devil_fruit_user', 'project_edgerunner:guide') === 'remove', 'a Devil Fruit User keeps fruit gear, not chrome')
check(V('cyberware_user', 'project_edgerunner:guide') === 'keep' && V('cyberware_user', 'malum:encyclopedia_arcana') === 'remove', 'a Cyberware User keeps chrome only')
check(V('swordsman', 'trueprimepiecetwo:scroll') === 'keep' && V('swordsman', 'trueprimepiecetwo:seabeastfit_chestplate') === 'remove', 'a Swordsman keeps the books of its paths, not the armour')
check(V('sorcerer', 'minecraft:iron_sword') === 'keep' && V('human', 'malum:soul_stained_steel_ingot') === 'keep', 'vanilla items and materials stay')
const sw = Player('Zoro', 'swordsman', 1)
sw.inv[0] = Stack('trueprimepiecetwo:scroll'); sw.inv[1] = Stack('trueprimepiecetwo:seabeastfit_chestplate'); sw.inv[2] = Stack('malum:encyclopedia_arcana'); sw.inv[3] = Stack('minecraft:bread')
S.onOriginChanged(sw, 'swordsman', '')
check(sw.inv[0].id === 'trueprimepiecetwo:scroll' && sw.inv[1].isEmpty() && sw.inv[2].isEmpty() && sw.inv[3].id === 'minecraft:bread', 'the first origin choice sweeps the cross-origin kit')
check(sw.pd.getString('kitUntil') !== '' && sw.base === 1, 'the window opens and the earlier origin hooks still run')
const dm = Player('Morgana', 'dark_magician', 1)
S.onOriginChanged(dm, 'dark_magician', '')
check(dm.given.indexOf('malum:encyclopedia_arcana') >= 0, 'a Dark Magician is handed its book')

// ------------------------------------------------------------------ water weakness gear
check(S.isWaterDodgeItem('artifacts:aqua_dashers') && S.isWaterDodgeItem('relics:aqua_walker') && S.isWaterDodgeItem('somemod:frost_walker_boots') && !S.isWaterDodgeItem('artifacts:charm_of_sinking') && !S.isWaterDodgeItem('minecraft:iron_boots'), 'water-walking gear recognised')
const lu = Player('Luffy', 'devil_fruit_user', 5), hm = Player('Bob', 'human', 5), fe = Player('Eater', 'human', 5), cr = Player('Heavy', 'brawler', 5)
fe.ateFruit = true; cr.load = 250
check(S.hasWaterWeakness(lu) && S.hasWaterWeakness(fe) && S.hasWaterWeakness(cr) && !S.hasWaterWeakness(hm), 'the weakness: Devil Fruit Users, fruit eaters, heavy chrome; not a plain human')
curiosSlots = [Stack('artifacts:aqua_dashers'), Stack('artifacts:lucky_scarf'), Stack('nameless_trinkets:gills')]
lu.inv[36] = Stack('minecraft:diamond_boots', 1, ['minecraft:frost_walker'])
lu.water = true; cmds.length = 0
check(S.sweepWaterGear(lu) === 3, 'two Curios and the Frost Walker boots come off')
check(curiosSlots[0].isEmpty() && curiosSlots[1].id === 'artifacts:lucky_scarf' && curiosSlots[2].isEmpty() && lu.inv[36].isEmpty(), 'only the water gear was taken off')
check(lu.inv.slice(0, 36).filter(s => !s.isEmpty()).length === 3, 'the gear went into the inventory')
check(cmds.some(c => /effect clear Luffy minecraft:water_breathing/.test(c)), 'Water Breathing ends in water')

// ------------------------------------------------------------------ key layout
const maps = [{ name: 'key.trueprimepiecetwo.useskill', key: 'key.keyboard.v' }, { name: 'key.jujutsucraft.key_start_technique', key: 'key.keyboard.unknown' },
  { name: 'key.trueprimepiecetwo.menu', key: 'key.keyboard.r' }, { name: 'key.inventory', key: 'key.keyboard.e' }, { name: 'key.hotbar.1', key: 'key.keyboard.z' },
  { name: 'key.palladium.ability_1', key: 'key.keyboard.v' }]
const plan = ctx.global.stoddKeyPlan(maps)
check(plan.set['key.trueprimepiecetwo.useskill'] === 'key.keyboard.r' && plan.set['key.jujutsucraft.key_start_technique'] === 'key.keyboard.r', 'fruit skill and cursed technique share R')
check(plan.set['key.palladium.ability_1'] === 'key.keyboard.j', 'cyberware abilities on their own keys')
check(plan.unbind.length === 1 && plan.unbind[0] === 'key.trueprimepiecetwo.menu', 'a managed key in the way is unbound; vanilla keys are never touched: ' + JSON.stringify(plan.unbind))

console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
