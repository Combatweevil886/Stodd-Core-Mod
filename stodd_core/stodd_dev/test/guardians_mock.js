// Mock run of the 3.11 Road Poneglyph guardians (no game): 55_fight_kit.js, 59_captain.js (the Drunken Captain) and
// 59_sorcerer.js (the Ruined Sorcerer and the Bride) - waking them (booze at the keg; the four wards and the ring at the
// coffin), every move over long stretches, Haki, the phase changes, booze in the fight, Copy, the Bride, the fall (loot,
// the pedestal cooldown, the road freed), and nobody staying.
// usage: node guardians_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

const cmds = [], errors = [], status = [], said = []
const EXIT = { kubejs: 'EventExit' }
const handlers = {}
function on(name) { return (a, b) => { const fn = typeof a === 'function' ? a : b; (handlers[name] = handlers[name] || []).push({ id: typeof a === 'string' ? a : null, fn }) } }
function txt(...a) { const t = { text: a.join(''), append(x) { this.text += (x && x.text) || ''; return this }, color() { return this }, bold() { return this } }; return t }
const T = new Proxy({ of: txt }, { get: (o, k) => o[k] || txt })
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, getCompound(k) { return this.m[k] },
  putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' }, putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 },
  putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }, putLong(k, v) { this.m[k] = v }, getLong(k) { return this.m[k] || 0 }, getAllKeys() { return Object.keys(this.m) }
})
let sched = []
const server = { persistentData: new Tag(), scheduleInTicks(n, fn) { sched.push(fn) }, tell() { } }
let gameTime = 1000
const blocks = {}            // "x|y|z" -> { id, lit }
const bk = (x, y, z) => Math.floor(x) + '|' + Math.floor(y) + '|' + Math.floor(z)
const entities = []
function Held(id) { return { id, n: 1, getId() { return this.id }, shrink(k) { this.n -= k; if (this.n <= 0) this.id = 'minecraft:air' } } }
function Player(name, x, y, z) {
  return { username: name, server, get level() { return level }, x, y, z, hp: 60, dmg: 0, fx: {}, held: Held('minecraft:stick'), creative: false,
    isPlayer: () => true, isAlive() { return this.hp > 0 }, isSpectator: () => false, isCreative() { return this.creative },
    getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, getYRot: () => 0, tell(t) { said.push(t.text) }, setStatusMessage(t) { status.push(t.text) },
    attack(src, a) { this.dmg += a; return true }, hurt(src, a) { this.dmg += a }, addEffect(i) { this.fx[i.id] = i }, removeEffect() { },
    hasEffect(e) { return !!this.fx[e] }, setDeltaMovement() { }, connection: { send() { } }, setSecondsOnFire() { }, getMainHandItem() { return this.held },
    give() { }, teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z }, getMaxHealth: () => 60 }
}
const players = []
const level = {
  getPlayers: () => players, getServer: () => server, getGameTime: () => gameTime, hasChunk: () => true,
  // as in the game: the spawned event fires while the body is being added, and KubeJS hands it a NEW wrapper of the
  // same entity (e === body is false; the UUID is the same)
  addFreshEntity: e => { entities.push(e); (handlers.spawned || []).forEach(h => h.fn({ entity: wrap(e), server, cancel() { throw EXIT } })); return true },
  damageSources: () => ({ mobAttack: () => ({ m: 1 }) }),
  getEntities: () => entities.filter(e => !e.removed),
  getBlock(x, y, z) { const b = blocks[bk(x, y, z)]; return { properties: { get: k => (b && k === 'lit' ? String(!!b.lit) : null) } } }
}
let made = 0
function wrap(e) { return new Proxy(e, { get: (t, k) => k === 'isWrapper' ? true : (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }) }
function Body(id) {
  const a = {}
  const attr = k => (a[k] = a[k] || { v: 0, setBaseValue(v) { this.v = v } })
  const uuid = 'mock-' + (made + 1) + '-uuid'
  return { id, n: ++made, getStringUUID: () => uuid, getUUID: () => uuid, pd: new Tag(), x: 0, y: 0, z: 0, hp: 1, removed: false, pose: 'STANDING', yaw: 0, name: '', noAi: false, inv: false, fx: {}, tags: new Set(),
    isPlayer: () => false, isLiving: () => true, getPersistentData() { return this.pd }, moveTo(x, y, z, yaw) { this.x = x; this.y = y; this.z = z; this.yaw = yaw || 0 },
    getAttribute: k => attr(k), setHealth(h) { this.hp = h }, getHealth() { return this.hp }, getMaxHealth: () => attr('MAX_HEALTH').v, heal(h) { this.hp = Math.min(attr('MAX_HEALTH').v, this.hp + h) },
    setCustomName(t) { this.name = t && t.text }, setCustomNameVisible() { }, setPersistenceRequired() { }, setBaby() { }, setCanPickUpLoot() { }, setNoGravity() { },
    setNoAi(v) { this.noAi = v }, setInvulnerable(v) { this.inv = v }, setSilent() { },
    isAlive() { return !this.removed && this.hp > 0 }, discard() { this.removed = true }, clearFire() { }, swing() { }, isInWater: () => false,
    setPose(p) { this.pose = p }, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z },
    getYRot() { return this.yaw }, setYRot(y) { this.yaw = y }, setDeltaMovement(v) { this.x += v.x * 0.5; this.z += v.z * 0.5 },
    teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z }, damageSources: () => ({ mobAttack: () => ({ m: 1 }), indirectMagic: () => ({ magic: 1 }) }),
    addEffect(i) { this.fx[i.id] = i }, removeEffect(id) { delete this.fx[id] }, hasEffect(e) { return !!this.fx[e] }, getTags() { return { contains: t => this.tags.has(t) } },
    getNavigation: () => ({ stop() { }, moveTo() { } }), setTarget() { } }
}
const registered = /^(stodd:(drunken_captain|ruined_sorcerer|ruined_bride)|minecraft:(vindicator|evoker|vex))$/
const ctx = {
  console: { info() { }, warn: m => console.log('WARN ' + m), error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: T,
  Item: { of: (id, n) => ({ id, n, isEmpty: () => !/^(stodd:(rum|promise_ring|captains_cutlass|oathbound_katana)|minecraft:|auto)/.test(id) }) },
  Ingredient: { of: () => ({ getItemIds: () => [] }) },
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd'), recipes: on('recipes') },
  EntityEvents: { death: on('death'), spawned: on('spawned'), hurt: on('hurt') },
  BlockEvents: { rightClicked: on('click') }, ItemEvents: { entityInteracted: on('interact') },
  Java: { loadClass(n) {
    if (n.endsWith('.Vec3')) return function (x, y, z) { this.x = x; this.y = y; this.z = z }
    if (n.endsWith('.Pose')) return new Proxy({}, { get: (o, k) => k })
    if (n.endsWith('.InteractionHand')) return { MAIN_HAND: 'MAIN_HAND', OFF_HAND: 'OFF_HAND' }
    if (n.endsWith('.MobEffectInstance')) return function (eff, t, amp) { this.id = eff; this.t = t; this.amp = amp }
    if (n.endsWith('.ResourceLocation')) return function (s) { this.s = String(s) }
    if (n.endsWith('.Attributes')) return new Proxy({}, { get: (o, k) => k })
    if (n.endsWith('.ItemEntity')) return function (lv, x, y, z, st) { this.item = st; this.loot = true; this.setDeltaMovement = () => { }; this.setGlowingTag = () => { }; this.setExtendedLifetime = () => { }; this.isPlayer = () => false; this.getPersistentData = () => new Tag(); this.isAlive = () => true; this.getTags = () => ({ contains: () => false }) }
    if (n.endsWith('.ExperienceOrb')) return { award(lv, at, xp) { xpGiven += xp } }
    if (n.endsWith('.BuiltInRegistries')) return {
      ENTITY_TYPE: { containsKey: rl => registered.test(rl.s), get: rl => ({ create: () => Body(rl.s) }) },
      MOB_EFFECT: { containsKey: () => true, get: rl => rl.s } }
    throw new Error('no ' + n)
  } }
}
let xpGiven = 0
ctx.global = ctx
// the structures: a keg (Road II) and a coffin with four wards (Road I), as the road records give them
const KEG = { x: 100, y: 70, z: 100 }, COFFIN = { x: -100, y: 64, z: -100 }
blocks[bk(KEG.x, KEG.y, KEG.z)] = { id: 'stodd:captains_keg' }
blocks[bk(COFFIN.x, COFFIN.y, COFFIN.z)] = { id: 'stodd:bride_coffin' };
[[-7, 0, -1], [7, 0, -1], [-7, 0, 7], [7, 0, 7]].forEach(o => { blocks[bk(COFFIN.x + o[0], COFFIN.y + o[1], COFFIN.z + o[2])] = { id: 'minecraft:soul_campfire', lit: false } })
const beaten = []
const S = {
  ready: true, cfg: cfg, J: { CompoundTag: Tag },
  run: (s, c) => { cmds.push(c); const m = /setblock (-?\d+) (-?\d+) (-?\d+) minecraft:soul_campfire\[lit=false/.exec(c); if (m) blocks[bk(+m[1], +m[2], +m[3])].lit = false },
  uuidOf: e => e.username || '0000000' + String(e.n).padStart(1, '0') + '-0000-0000-0000-000000000000',
  log: m => console.log('LOG ' + m),
  responsiblePlayer: src => src && src.player ? src.player : null,
  routeBuild: { surfaceY: () => null, overworld: () => level, blockIdAt: (lv, x, y, z) => { const b = blocks[bk(x, y, z)]; return b ? b.id : 'minecraft:air' } },
  roadGuardianSites: (sv, boss) => boss === 'drunken_captain' ? [{ k: 1, px: KEG.x, py: KEG.y, pz: KEG.z, ax: KEG.x + 14.5, ay: KEG.y - 7, az: KEG.z + 0.5, locked: true }]
    : (boss === 'ruined_sorcerer' ? [{ k: 0, px: COFFIN.x, py: COFFIN.y, pz: COFFIN.z, ax: COFFIN.x + 0.5, ay: COFFIN.y - 1, az: COFFIN.z + 7.5, locked: true }] : []),
  roadGuardianBeaten: (sv, key, f) => { beaten.push(key); return true }
}
ctx.global.stodd = S
vm.createContext(ctx)
;['55_fight_kit.js', '59_captain.js', '59_sorcerer.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }))
const CT = S.captainTest, ST = S.sorcererTest
check(CT && ST && typeof S.fightKit === 'function', 'the scripts load')
const tick = () => { gameTime++; handlers.tick.forEach(h => h.fn({ server })); const q = sched; sched = []; q.forEach(fn => fn()) }
function hurt(v, amount, player, kind) {
  const ev = { a: amount, canceled: false, getEntity: () => v, getAmount() { return this.a }, setAmount(x) { this.a = x }, setCanceled(c) { this.canceled = c },
    getSource: () => ({ player, getMsgId: () => kind || 'player' }) }
  if (S.bossAttackedHook && S.bossAttackedHook(ev)) return -1
  S.bossHurtHook(ev)
  S.bossDamageHook(ev)
  v.hp -= ev.a
  if (v.hp <= 0) handlers.death.forEach(h => h.fn({ entity: v }))
  return ev.a
}
// a blow he cannot sway out of (his Observation Haki dodges by chance)
function sure(v, amount, player) { const cf = CT.get(); if (cf) cf.kenUntil = 1e9; return hurt(v, amount, player) }
function click(p, pos, id) {
  // KubeJS 6: cancel() leaves the handler at once (it throws); anything after it in the handler never runs
  let canceled = false
  handlers.click.filter(h => h.id === id).forEach(h => { try { h.fn({ player: p, block: pos, hand: 'MAIN_HAND', cancel() { canceled = true; throw EXIT } }) } catch (x) { if (x !== EXIT) throw x } })
  return canceled
}
function interact(p, target) {
  let canceled = false
  handlers.interact.forEach(h => { try { h.fn({ player: p, target, hand: 'MAIN_HAND', cancel() { canceled = true; throw EXIT } }) } catch (x) { if (x !== EXIT) throw x } })
  return canceled
}

// ============================================================================== the Drunken Captain
check(CT.isBooze('stodd:rum') && CT.isBooze('brewinandchewin:beer') && CT.isBooze('somemod:aged_rum_bottle') && CT.isBooze('farmersrespite:wine'), 'booze: rum, beer, a modded rum, wine')
check(!CT.isBooze('minecraft:potion') && !CT.isBooze('minecraft:pale_oak_log') && !CT.isBooze('minecraft:honey_bottle') && !CT.isBooze('minecraft:air'), 'not booze: a potion, pale oak, honey, nothing')
const a1 = Player('Luffy', KEG.x + 8, KEG.y, KEG.z), a2 = Player('Zoro', KEG.x + 12, KEG.y, KEG.z + 3)
players.push(a1, a2)
for (let i = 0; i < 41; i++) tick()
let sleeper = Object.values(CT.sleepers())[0]
check(sleeper && sleeper.id === 'stodd:drunken_captain' && sleeper.pose === 'SITTING' && sleeper.noAi && sleeper.inv, 'he sleeps at his chair (sitting, no AI, untouchable)')
check(sleeper && sleeper.x < KEG.x && cmds.some(c => /entity\.fox\.sleep/.test(c)), 'west of the keg, snoring')
a1.held = Held('minecraft:potion')
check(click(a1, KEG, 'stodd:captains_keg') && CT.get() == null && status.some(s => /Medicine/.test(s)), 'a potion is not booze')
a1.held = Held('stodd:rum')
click(a1, KEG, 'stodd:captains_keg')
let f = CT.get()
check(f && f.boss && f.boss.id === 'stodd:drunken_captain' && a1.held.id === 'minecraft:air', 'rum at the keg wakes him (and the rum is gone)')
check(sleeper.removed, 'the sleeper became the fighter')
check(f.max === Math.round(1600 * 1.35), 'two fighters: ' + f.max)
check(f.boss.pd.getString('stodd_boss_id') === 'stodd:drunken_captain', 'he carries his boss id (title and bounty)')
check(cmds.some(c => /^bossbar add stodd:drunken_captain /.test(c)), 'a boss bar')
check(hurt(f.boss, 50, a1) === 0, 'untouchable while he wakes')
for (let i = 0; i < 46; i++) tick()
check(Math.abs(f.boss.x - (KEG.x + 14.5)) < 6 && cmds.some(c => /particle minecraft:explosion/.test(c)), 'he leaps out onto the deck')
let used = new Set()
for (let i = 0; i < 2000; i++) { tick(); if (f.move) used.add(f.move.k) }
check(errors.length === 0, 'no errors in phase one: ' + errors.slice(0, 3).join(' | '))
check(['combo', 'iai', 'lunge', 'whirl', 'pistol', 'grapple', 'bottles'].filter(k => used.has(k)).length >= 5, 'phase one uses its moves: ' + [...used].join(', '))
check(a1.dmg + a2.dmg > 0, 'and they land: ' + Math.round(a1.dmg + a2.dmg))
check(f.boss.fx['trueprimepiecetwo:busohaki'] != null, 'Armament Haki on him')
let dodged = 0
for (let i = 0; i < 200; i++) { f.kenUntil = 0; if (hurt(f.boss, 0.01, a1) < 0) dodged++ }
check(dodged > 5 && dodged < 60, 'Observation Haki: he sways out of some blows (' + dodged + ' of 200)')
// booze in the fight
f.move = null; f.gap = f.t + 1000
a2.held = Held('stodd:rum')
check(interact(a2, f.boss) && f.move && f.move.k === 'gulp', 'right-click him with rum: he drinks it')
check(Math.abs(sure(f.boss, 10, a1) - 12.5) < 1e-6, 'and takes more damage meanwhile')
for (let i = 0; i < 31; i++) tick()
check(f.drunk === 1, 'drunker: ' + f.drunk)
f.gap = 0
// Last Call at half health
f.boss.hp = f.max * 0.52
sure(f.boss, f.max, a1)
tick()
check(f.phase === 2 && /✦/.test(f.boss.name), 'Last Call: phase two, the star marks (the red-eye texture)')
check(Math.abs(f.boss.hp - f.max * 0.5) < 1, 'a blow past half health stops there')
check(f.move && f.move.k === 'conqueror', 'Conqueror\'s Haki at once')
for (let i = 0; i < 35; i++) tick()
check(a1.fx['minecraft:nausea'] != null, 'Conqueror\'s Haki makes them reel')
// the swig at 35%
f.boss.hp = f.max * 0.3
f.move = null; f.gap = 0
let swig = false
for (let i = 0; i < 60 && !swig; i++) { tick(); if (f.move && f.move.k === 'swig') swig = true }
check(swig, 'a long swig from his flask below 35%')
sure(f.boss, f.max * 0.06, a1)
check(f.move && f.move.broken, 'hit him hard enough and the flask goes flying')
used.clear()
for (let i = 0; i < 1500; i++) { tick(); if (f.move) used.add(f.move.k) }
check(errors.length === 0, 'no errors in phase two: ' + errors.slice(0, 3).join(' | '))
// the fall
const ents0 = entities.length
f.boss.hp = 5
sure(f.boss, 100, a1)
tick(); tick(); tick()
check(CT.get() == null, 'beaten')
check(entities.slice(ents0).filter(e => e.loot).length >= 5 && xpGiven >= 1000, 'loot and experience: ' + entities.slice(ents0).filter(e => e.loot).length + ' stacks, ' + xpGiven + ' xp')
check(beaten.indexOf('drunken_captain') >= 0, 'Road Poneglyph II is freed')
check(server.persistentData.getCompound('stodd_drunken_captain').getCompound('cooldowns').getLong('minecraft:overworld|100|70|100') > gameTime, 'the keg goes on cooldown (proof of the win for the bars)')
check(cmds.some(c => c === 'bossbar remove stodd:drunken_captain'), 'the bar goes')
a1.held = Held('stodd:rum')
click(a1, KEG, 'stodd:captains_keg')
check(CT.get() == null && a1.held.id === 'stodd:rum', 'not again until the cooldown is over (and the rum is kept)')
// nobody stays
server.persistentData.getCompound('stodd_drunken_captain').getCompound('cooldowns').putLong('minecraft:overworld|100|70|100', 0)
click(a1, KEG, 'stodd:captains_keg')
check(CT.get() != null, 'woken again after the cooldown')
players.length = 0
for (let i = 0; i < 1900; i++) tick()
check(CT.get() == null, 'he goes back to his cabin when nobody stays')

// ============================================================================== the Ruined Sorcerer
const b1 = Player('Yuta', COFFIN.x + 2, COFFIN.y, COFFIN.z + 6), b2 = Player('Maki', COFFIN.x - 3, COFFIN.y, COFFIN.z + 9)
players.push(b1, b2)
b1.held = Held('stodd:promise_ring')
status.length = 0
click(b1, COFFIN, 'stodd:bride_coffin')
check(ST.get() == null && b1.held.id === 'stodd:promise_ring' && status.some(s => /0 of 4/.test(s)), 'the ring is refused while the wards are cold')
check(ST.wardsOf(level, COFFIN).length === 4, 'four wards found round the coffin')
const n0 = cmds.length
blocks[bk(COFFIN.x - 7, COFFIN.y, COFFIN.z - 1)].lit = true
for (let i = 0; i < 21; i++) tick()
check(cmds.slice(n0).filter(c => /summon minecraft:(skeleton|zombie)/.test(c)).length >= 2, 'the first ward wakes a wave of the castle\'s dead')
;[[7, 0, -1], [-7, 0, 7], [7, 0, 7]].forEach(o => { blocks[bk(COFFIN.x + o[0], COFFIN.y + o[1], COFFIN.z + o[2])].lit = true })
for (let i = 0; i < 21; i++) tick()
check(cmds.slice(n0).filter(c => /summon minecraft:wither_skeleton/.test(c)).length >= 1, 'later wards wake stronger dead')
check(said.some(s => /waits for what was promised/.test(s)), 'all four burn: the coffin waits for the ring')
b2.held = Held('minecraft:stick')
click(b2, COFFIN, 'stodd:bride_coffin')
check(ST.get() == null, 'nothing but the ring opens it')
click(b1, COFFIN, 'stodd:bride_coffin')
let g = ST.get()
check(g && g.boss && g.boss.id === 'stodd:ruined_sorcerer' && b1.held.id === 'minecraft:air', 'the Promise Ring at the coffin: he rises (and the ring is gone)')
check(g.boss.pd.getString('stodd_boss_id') === 'stodd:ruined_sorcerer', 'his boss id')
for (let i = 0; i < 52; i++) tick()
used.clear()
let armedSeen = false, plainSeen = false
for (let i = 0; i < 2400; i++) {
  tick(); if (g.move) used.add(g.move.k)
  if (i % 50 === 0) {
    const before = g.boss.hp, armed = (g.hakiUntil || 0) > g.t
    const got = hurt(g.boss, 10, b2, 'arrow')
    if (got > 0) { if (armed) armedSeen = armedSeen || Math.abs(got - 6.5) < 1e-6; else plainSeen = plainSeen || Math.abs(got - 10) < 1e-6 }
    g.boss.hp = Math.max(g.boss.hp, g.max * 0.75)
  }
}
check(errors.length === 0, 'no errors in phase one: ' + errors.slice(0, 3).join(' | '))
check(['bolts', 'fangs', 'hydra', 'chloro', 'raise', 'step', 'drain', 'lunge', 'speech', 'hand'].filter(k => used.has(k)).length >= 7, 'phase one uses its moves: ' + [...used].join(', '))
check(used.has('mimic'), 'Copy: he answers a hard blow with its own')
check(armedSeen && plainSeen, 'Armament Haki in bursts: 35% less damage while his arms are black')
// the two spells that leave something in the world, cast for certain
function cast(k) { g.move = null; g.gap = 0; g.cd[k] = 0; const m = { k: k, t: 0 }; if (ST.MOVES[k].start(g, m) !== false) { g.move = m; for (let i = 0; i < 80 && g.move === m; i++) tick() } }
cast('fangs'); cast('chloro')
check(cmds.some(c => /summon minecraft:evoker_fangs .*Owner:\[I;/.test(c)), 'Grasp of the Grave: evoker fangs that are his')
check(cmds.some(c => /area_effect_cloud .*strong_poison/.test(c)), 'Chloro Ball: poison clouds')
check(b1.dmg + b2.dmg > 0, 'and they land')
// Reverse Cursed Technique once his health is low enough
g.move = null; g.gap = 0
g.boss.hp = g.max * 0.65
let healed = false
for (let i = 0; i < 80 && !healed; i++) { tick(); if (g.move && g.move.k === 'heal') healed = true }
check(healed && g.rctDone[1], 'Reverse Cursed Technique at 70%')
// the Venom Demon and the Bride
g.boss.hp = g.max * 0.52
hurt(g.boss, g.max, b1)
tick()
check(g.phase === 2 && /✦/.test(g.boss.name), 'the Venom Demon: phase two, the star marks')
for (let i = 0; i < 80; i++) tick()
check(g.bride && g.bride.e && g.bride.e.id === 'stodd:ruined_bride' && g.bride.state === 'out', 'the Bride comes out')
check(hurt(g.bride.e, 50, b1) === 0, 'no blow touches her')
g.hakiUntil = 0
check(Math.abs(hurt(g.boss, 10, b1) - 12.5) < 1e-6, 'he takes more damage while she is out')
check(b1.fx['minecraft:poison'] != null, 'striking the Venom Demon up close poisons you')
used.clear()
const brideMoves = new Set()
for (let i = 0; i < 700; i++) { tick(); if (g.move) used.add(g.move.k); if (g.bride && g.bride.move) brideMoves.add(g.bride.move.k); g.boss.hp = Math.max(g.boss.hp, g.max * 0.3) }
check(errors.length === 0, 'no errors in phase two: ' + errors.slice(0, 3).join(' | '))
check(brideMoves.size >= 2, 'the Bride fights: ' + [...brideMoves].join(', '))
check(g.bride == null || g.bride.state !== 'out', 'and goes back after half a minute')
let back = false
for (let i = 0; i < 900 && !back; i++) { tick(); back = g.bride != null && g.bride.state === 'out'; g.boss.hp = Math.max(g.boss.hp, g.max * 0.3) }
check(back, 'and comes out again')
check(used.has('rain') || used.has('hydra'), 'phase two: venom: ' + [...used].join(', '))
g.move = null; g.gap = 0
g.boss.hp = g.max * 0.2
healed = false
for (let i = 0; i < 80 && !healed; i++) { tick(); if (g.move && g.move.k === 'heal') healed = true }
check(healed && g.rctDone[2], 'and once more at 25%')
// the fall
const e0 = entities.length
g.boss.hp = 5
hurt(g.boss, 100, b1)
tick(); tick(); tick()
check(ST.get() == null, 'beaten')
check(entities.slice(e0).filter(e => e.loot).length >= 5, 'loot')
check(beaten.indexOf('ruined_sorcerer') >= 0, 'Road Poneglyph I is freed')
check([[-7, 0, -1], [7, 0, -1], [-7, 0, 7], [7, 0, 7]].every(o => !blocks[bk(COFFIN.x + o[0], COFFIN.y + o[1], COFFIN.z + o[2])].lit), 'the wards go out')
check(cmds.some(c => /kill @e\[tag=stodd_castle_dead/.test(c)), 'the castle\'s dead go back down')
check(g.bride == null || g.bride.e == null || g.bride.e.removed, 'the Bride goes with him')
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
