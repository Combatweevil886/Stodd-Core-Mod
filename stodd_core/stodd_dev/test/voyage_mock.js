// Mock run (no game) of STODD Core 4.0.3's voyage loot (81_voyage_loot.js): the pack's items sorted into charms, weapons,
// armour, spears and Devil Fruits and ranked; the finds better the further along the Grand Line; chests (the first open,
// a Lootr chest once per player), bosses and monsters; nothing of a power system the player's origin may never use.
// usage: node voyage_mock.js <server_scripts/stodd dir> <cfg JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }
const errors = []

// ------------------------------------------------------------------ a pack of items
function ArmorItem(def, tough, slot) { this.def = def; this.tough = tough; this.slot = slot }
ArmorItem.prototype.getDefense = function () { return this.def }
ArmorItem.prototype.getToughness = function () { return this.tough }
ArmorItem.prototype.getEquipmentSlot = function () { return this.slot }
function DiggerItem() { }
function AxeItem() { }
AxeItem.prototype = Object.create(DiggerItem.prototype)
function Plain() { }
const ITEMS = {}       // id -> { item, dmg, stack, tags, rarity }
function add(id, item, o) { ITEMS[id] = Object.assign({ item: item || new Plain(), dmg: 0, stack: 1, tags: [], rarity: 0 }, o || {}) }
// weapons 4 - 40 damage, a sword of 300 (an admin toy, over maxAttack), pickaxes (tools, not weapons), an axe
for (let i = 0; i < 30; i++) add('swords:blade_' + i, null, { dmg: 4 + i * 1.25 })
add('silly:world_ender', null, { dmg: 300 })
add('minecraft:diamond_pickaxe', new DiggerItem(), { dmg: 4 })
add('minecraft:diamond_axe', new AxeItem(), { dmg: 8 })
// spears
for (let i = 0; i < 10; i++) add('spears:spear_' + i, null, { dmg: 5 + i * 2 })
add('minecraft:trident', null, { dmg: 8 })
// armour: four slots, protection 1 - 10 for the chest
const SL = ['HEAD', 'CHEST', 'LEGS', 'FEET'], BASE = { HEAD: 3, CHEST: 8, LEGS: 6, FEET: 3 }
for (let i = 0; i < 10; i++) SL.forEach(s => add('armor:set' + i + '_' + s.toLowerCase(), new ArmorItem(Math.max(1, Math.round(BASE[s] * (i + 1) / 8)), i / 3, s)))
// charms: curios-tagged trinkets of each rarity, and a mod's charms without a tag
for (let i = 0; i < 12; i++) add('trinkets:charm_' + i, null, { tags: ['curios:charm'], rarity: i % 4 })
for (let i = 0; i < 4; i++) add('relics:relic_' + i, null, { rarity: 3 })
// fruits (the power system's items), a sorcery weapon, and things that are no find
for (let i = 0; i < 8; i++) add('trueprimepiecetwo:fruit' + i + '_no_mi', null, { stack: 64 })
add('jujutsucraft:cursed_blade', null, { dmg: 12 })
add('minecraft:stone', null, { stack: 64 })
add('minecraft:diamond', null, { stack: 64 })
add('swords:creative_blade', null, { dmg: 9 })
add('minecraft:netherite_upgrade_smithing_template', null, {})
add('stodd:sacred_charm', null, { tags: ['curios:charm'] })
const FRUITS = Object.keys(ITEMS).filter(id => /_no_mi$/.test(id))

function stackOf(id) {
  const d = ITEMS[id]
  return {
    id, isEmpty: () => d == null, getMaxStackSize: () => d ? d.stack : 64,
    getAttributeModifiers: () => ({ get: () => { const l = d && d.dmg ? [{ getOperation: () => 'ADDITION', getAmount: () => d.dmg }] : []; let i = 0; return { iterator: () => ({ hasNext: () => i < l.length, next: () => l[i++] }) } } }),
    getTags: () => ({ toList: () => { const l = (d ? d.tags : []).map(t => ({ location: () => t })); return { size: () => l.length, get: i => l[i] } } }),
    getRarity: () => ({ ordinal: () => d ? d.rarity : 0 }),
    getHoverName: () => ({ getString: () => id })
  }
}
const JAVA = {
  'net.minecraft.core.registries.BuiltInRegistries': { ITEM: { keySet: () => ({ toArray: () => Object.keys(ITEMS).concat(['minecraft:air']) }), get: k => ITEMS[k] ? ITEMS[k].item : null } },
  'net.minecraft.world.item.ArmorItem': ArmorItem, 'net.minecraft.world.item.DiggerItem': DiggerItem, 'net.minecraft.world.item.AxeItem': AxeItem,
  'net.minecraft.world.entity.EquipmentSlot': { MAINHAND: 'MAINHAND' },
  'net.minecraft.world.entity.ai.attributes.Attributes': { ATTACK_DAMAGE: 'attack' },
  'net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation': { ADDITION: 'ADDITION' }
}
const handlers = {}
const on = n => f => { (handlers[n] = handlers[n] || []).push(f) }
const T = s => ({ s: String(s), append(o) { this.s += o.s; return this } })
const Text = { gold: T, gray: T, aqua: T, white: T, red: T }
let PROGRESS = 0
const ORIGIN = { v: 'swordsman' }
const S = {
  ready: true, cfg, log: m => { errors.push(String(m)); console.log('LOG ' + m) },
  systemItems: { fruit: FRUITS }, systemOfItem: id => FRUITS.indexOf(id) >= 0 ? 'fruit' : /^jujutsucraft:/.test(id) ? 'sorcery' : null,
  getOrigin: p => ORIGIN.v, routeProgress: () => PROGRESS, islandLevelXZ: () => Math.round(1 + 19 * PROGRESS),
  itemName: id => id, isBoss: e => !!e.boss, responsiblePlayer: src => src.player,
  data: p => p.data
}
const ctx = { console: { info() { }, warn: m => { errors.push(String(m)); console.log('WARN ' + m) }, error: m => { errors.push(String(m)); console.log('ERR ' + m) } },
  Java: { loadClass: n => { if (JAVA[n]) return JAVA[n]; throw new Error('no class ' + n) } },
  Item: { of: id => stackOf(id) }, Text,
  BlockEvents: { rightClicked: on('rc') }, EntityEvents: { death: on('death') }, ServerEvents: { commandRegistry: on('cmd') } }
ctx.global = ctx
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '81_voyage_loot.js'), 'utf8'), ctx, { filename: '81_voyage_loot.js' })

// ------------------------------------------------------------------ the pools
const P = S.voyagePools()
check(P.weapon.length === 32 && P.weapon[0] === 'swords:blade_0' && P.weapon[P.weapon.length - 1] === 'swords:blade_29',
  'weapons: the swords, the axe and the cursed blade, weakest first, strongest last: ' + P.weapon.length)
check(P.weapon.indexOf('minecraft:diamond_axe') >= 0 && P.weapon.indexOf('minecraft:diamond_pickaxe') < 0, 'an axe is a weapon, a pickaxe is not')
check(P.weapon.indexOf('silly:world_ender') < 0 && P.weapon.indexOf('swords:creative_blade') < 0, 'nothing over maxAttack, nothing excluded (creative)')
check(P.spear.length === 11 && P.spear[P.spear.length - 1] === 'spears:spear_9' && P.spear.indexOf('minecraft:trident') >= 0, 'spears by damage, the trident among them: ' + P.spear.length)
check(P.armor.length === 40 && /set0_/.test(P.armor[0]) && /set9_/.test(P.armor[P.armor.length - 1]), 'armour: forty pieces, the weakest set first, the best last')
check(P.charm.length === 16 && P.charm.slice(-4).every(id => /relic|charm_(3|7|11)$/.test(id)), 'charms: the curios trinkets and the relics, the rarest last: ' + P.charm.slice(-4).join(','))
check(P.fruit.length === 8, 'the Devil Fruits: ' + P.fruit.length)
const all = [].concat(P.charm, P.weapon, P.armor, P.spear, P.fruit)
check(all.every(id => !/^(stodd:|minecraft:(stone|diamond)$)|template/.test(id)), 'no block, gem, template or STODD item')

// ------------------------------------------------------------------ better the further along
let seed = 11
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
function avgRank(list, t) { let s = 0; for (let i = 0; i < 4000; i++) s += list.indexOf(S.pickRanked(list, t, rnd)); return s / 4000 / (list.length - 1) }
const r0 = avgRank(P.weapon, 0), r5 = avgRank(P.weapon, 0.5), r1 = avgRank(P.weapon, 1)
check(r0 < 0.2 && r5 > 0.4 && r5 < 0.6 && r1 > 0.8, 'weapons near Dawn Island from the bottom, halfway from the middle, by Raftel from the top: ' + [r0, r5, r1].map(v => v.toFixed(2)).join(' / '))
let top = 0
for (let i = 0; i < 4000; i++) if (P.armor.indexOf(S.pickRanked(P.armor, 0, rnd)) >= P.armor.length * 0.6) top++
check(top === 0, 'never the best armour at the start: ' + top)
const w0 = S.voyageWeights(0, true), w1 = S.voyageWeights(1, true), wn = S.voyageWeights(1, false)
check(w1.fruit > w0.fruit * 3 && wn.fruit === 0, 'fruits more often by Raftel, never for an origin that may not eat one: ' + w0.fruit + ' / ' + w1.fruit + ' / ' + wn.fruit)
const kinds = {}
for (let i = 0; i < 6000; i++) { const f = S.pickVoyage(P, 0.7, rnd, true); kinds[f.kind] = (kinds[f.kind] || 0) + 1 }
check(['charm', 'weapon', 'armor', 'spear', 'fruit'].every(k => kinds[k] > 200), 'all five kinds turn up: ' + JSON.stringify(kinds))
function avgFinds(t, level) { let s = 0, max = 0; for (let i = 0; i < 4000; i++) { const n = S.voyageChestFinds(t, level, rnd); s += n; max = Math.max(max, n) } return [s / 4000, max] }
const f0 = avgFinds(0, 1), f1 = avgFinds(1, 20)
check(f0[0] > 0.25 && f0[0] < 0.45 && f0[1] === 1, 'a chest near Dawn Island: one find a third of the time, never two: ' + f0[0].toFixed(2))
check(f1[0] > 1.7 && f1[1] === 3, 'a chest by Raftel: two or three finds most of the time: ' + f1[0].toFixed(2))

// ------------------------------------------------------------------ the chest
// the script runs in its own context, with its own Math: that is the one to make repeatable
const ctxMath = vm.runInContext('Math', ctx)
const realRandom = ctxMath.random
ctxMath.random = rnd
function player(name) {
  const tags = {}
  const inv = { name: 'inventory' }
  const slots = []
  const chest = { name: 'chest' }
  for (let i = 0; i < 27; i++) slots.push({ container: chest, item: i < 5 ? 'loot' : null })
  for (let i = 0; i < 36; i++) slots.push({ container: inv, item: null })
  slots.forEach(s => { s.hasItem = () => s.item != null; s.mayPlace = () => true; s.set = st => { s.item = st.id } })
  const p = {
    name, given: [], told: [], data: { getString: k => tags[k] || '', putString: (k, v) => { tags[k] = v } },
    isCreative: () => false, isSpectator: () => false, level: { dimension: 'minecraft:overworld' },
    getInventory: () => inv, inventoryMenu: { menu: 'own' }, containerMenu: { slots: { size: () => slots.length, get: i => slots[i] }, broadcastChanges() { } },
    give: st => p.given.push(st.id), tell: t => p.told.push(t.s), server: { scheduleInTicks: (n, f) => f() }
  }
  p.slots = slots
  return p
}
const chestBlock = (id, table) => ({ id, x: 10, y: 64, z: 9000, getEntityData: () => ({ getString: k => k === 'LootTable' ? table : '' }) })
function open(p, b) { handlers.rc.forEach(h => h({ player: p, hand: 'MAIN_HAND', block: b })) }
PROGRESS = 1
const a = player('A')
open(a, chestBlock('minecraft:chest', 'minecraft:chests/shipwreck_treasure'))
let placed = a.slots.slice(0, 27).filter(s => s.item != null && s.item !== 'loot').map(s => s.item)
check(placed.length >= 1 && a.slots.slice(27).every(s => s.item == null), 'a chest by Raftel: the finds go into the chest itself: ' + placed.join(', '))
check(a.told.length === 1 && /Level 20 waters/.test(a.told[0]), 'and the player is told: ' + a.told[0])
let opened = 0, got = 0
for (let i = 0; i < 300; i++) { const p = player('B'); open(p, chestBlock('minecraft:chest', 'minecraft:chests/shipwreck_treasure')); opened++; if (p.told.length) got++ }
check(got / opened > 0.75, 'most chests by Raftel hold finds: ' + got + ' of ' + opened)
const c = player('C')
open(c, chestBlock('minecraft:chest', ''))
open(c, chestBlock('minecraft:furnace', 'minecraft:blocks/furnace'))
check(c.told.length === 0, 'a chest opened before (no loot table left) or not a loot chest: nothing')
const lp = player('L')
let lootrFinds = 0
for (let i = 0; i < 5; i++) { open(lp, chestBlock('lootr:lootr_chest', '')); }
lootrFinds = lp.told.length
check(lootrFinds <= 1, 'a Lootr chest gives a player finds once: ' + lootrFinds)
// full chest: into the inventory
const f = player('F')
f.slots.slice(0, 27).forEach(s => { s.item = 'loot' })
for (let i = 0; i < 20 && f.given.length === 0; i++) open(f, chestBlock('minecraft:barrel', 'minecraft:chests/village/village_weaponsmith'))
check(f.given.length >= 1, 'a full chest: the find goes to the player')
// origins: a Swordsman gets no Jujutsu Craft blade and no fruit
ORIGIN.v = 'swordsman'
const rulesSw = cfg.rules && cfg.rules.swordsman
let bad = 0
for (let i = 0; i < 400; i++) { const p = player('S'); open(p, chestBlock('minecraft:chest', 'minecraft:chests/simple_dungeon')); p.slots.forEach(s => { if (s.item && (/jujutsucraft:/.test(s.item) && rulesSw && rulesSw.sorcery === false || /_no_mi$/.test(s.item) && rulesSw && rulesSw.fruit === false)) bad++ }) }
check(rulesSw != null && bad === 0, 'nothing of a power system the origin may never use: ' + bad)

// ------------------------------------------------------------------ bosses and monsters
const spawned = []
function mob(o) {
  return Object.assign({ isPlayer: () => false, isMonster: () => true, level: { dimension: 'minecraft:overworld', createEntity: () => { const e = { setItem: st => { e.item = st.id }, setPosition() { }, spawn: () => spawned.push(e.item) }; return e } },
    getX: () => 0, getY: () => 64, getZ: () => 5000 }, o)
}
PROGRESS = 0.2
const k = player('K')
handlers.death.forEach(h => h({ entity: mob({ boss: true }), source: { player: k } }))
check(spawned.length === 2 && /fallen boss/.test(k.told[0] || ''), 'a boss drops two finds: ' + spawned.join(', '))
spawned.length = 0
let drops = 0
for (let i = 0; i < 2000; i++) handlers.death.forEach(h => h({ entity: mob({}), source: { player: k } }))
drops = spawned.length
check(drops > 2 && drops < 60, 'monsters now and then: ' + drops + ' in 2000')
spawned.length = 0
handlers.death.forEach(h => h({ entity: mob({ boss: true, level: { dimension: 'minecraft:the_nether' } }), source: { player: k } }))
handlers.death.forEach(h => h({ entity: mob({ boss: true }), source: { player: null } }))
check(spawned.length === 0, 'nothing outside the overworld or without a player\'s kill')
ctxMath.random = realRandom

check(typeof handlers.cmd[0] === 'function', '/stodd voyage is registered')
check(errors.length === 0, 'no errors: ' + errors.join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
