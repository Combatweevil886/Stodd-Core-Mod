// Mock run of 58_ryujin.js (no game): the podium wakes him, he appears, uses his moves, Infinity and Haki, becomes the
// half-dragon at half health (domain open) and the dragon at a quarter (domain closed, flying), and his fall opens the chest.
// usage: node ryujin_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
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
  putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }, putLong(k, v) { this.m[k] = v },
  putDouble(k, v) { this.m[k] = Number(v) }, getDouble(k) { return Number(this.m[k] || 0) }
})
let sched = []
const server = { persistentData: new Tag(), scheduleInTicks(n, fn) { sched.push(fn) }, tell() { } }
const effects = [], statuses = []
function Player(name, x, y, z) {
  // 3.13: health (never below 1 here, so the fight goes on), absorption, and the Limitless's own damage counted apart
  return { username: name, server, get level() { return level }, x, y, z, hp: 400, max: 400, ab: 0, dmg: 0, limitless: 0, fx: {}, isPlayer: () => true, isAlive() { return this.hp > 0 }, isSpectator: () => false, isCreative: () => false,
    getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, getYRot: () => 0, tell() { }, setStatusMessage(t) { statuses.push(t && t.text) },
    getHealth() { return this.hp }, getMaxHealth() { return this.max }, setHealth(h) { this.hp = Math.min(this.max, h) }, getAbsorptionAmount() { return this.ab }, setAbsorptionAmount(a) { this.ab = a },
    attack(src, a) { this.dmg += a; this.hp = Math.max(1, this.hp - a); return true },
    hurt(src, a) { this.dmg += a; if (src && src.limitless) this.limitless += a; this.hp = Math.max(1, this.hp - a); return true }, addEffect(i) { this.fx[i.id] = i; effects.push(i.id) }, removeEffect() { },
    hasEffect(e) { return !!this.fx[e] }, setDeltaMovement() { }, connection: { send() { } }, setSecondsOnFire() { } }
}
const players = []
// Laugh Tale lets nothing join the world but what carries stodd_allow (63_laugh_tale.js): the mock refuses the rest
let laughBlocked = 0
// 3.12: as in the game, the spawned event fires while a body is added, with a NEW wrapper of it (e === body is false)
function wrap(e) { return new Proxy(e, { get: (t, k) => (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }) }
const level = { registryAccess: () => ({ registryOrThrow: () => ({ getHolderOrThrow: k => ({ key: k }) }) }), getEntitiesWithin: () => [], getPlayers: () => players, addFreshEntity: e => { if (!e.getPersistentData().getBoolean('stodd_allow')) { laughBlocked++; return false } spawned.push(e);
  (handlers.spawned || []).forEach(h => h({ entity: wrap(e), server })); return true }, damageSources: () => ({ mobAttack: () => ({ m: 1 }) }), getServer: () => server }
const spawned = []
let made = 0
function Body(id) {
  const a = {}
  const attr = k => (a[k] = a[k] || { v: 0, setBaseValue(v) { this.v = v } })
  const uuid = 'mock-' + (made + 1) + '-uuid'
  return { id, n: ++made, getStringUUID: () => uuid, pd: new Tag(), x: 0, y: 0, z: 0, hp: 1, removed: false, pose: 'STANDING', yaw: 0, ng: false,
    isPlayer: () => false, getPersistentData() { return this.pd }, moveTo(x, y, z) { this.x = x; this.y = y; this.z = z },
    getAttribute: k => attr(k), setHealth(h) { this.hp = h }, getHealth() { return this.hp }, getMaxHealth: () => attr('MAX_HEALTH').v,
    setCustomName() { }, setCustomNameVisible() { }, setPersistenceRequired() { }, setBaby() { }, setCanPickUpLoot() { }, setNoGravity(v) { this.ng = v },
    isAlive() { return !this.removed && this.hp > 0 }, discard() { this.removed = true }, clearFire() { }, swing() { },
    setPose(p) { this.pose = p }, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z },
    getYRot() { return this.yaw }, setYRot(y) { this.yaw = y }, setDeltaMovement(v) { this.x += v.x; this.y += v.y; this.z += v.z },
    teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z }, damageSources: () => ({ mobAttack: () => ({ m: 1 }) }),
    getNavigation: () => ({ stop() { }, moveTo() { } }), setTarget() { }, fx: {}, addEffect(i) { this.fx[i.id] = i }, hasEffect(e) { return !!this.fx[e] }, removeEffect(e) { delete this.fx[e] },
    get boundingBox() { return { inflate: () => ({}) } } }
}
const ctx = {
  console: { info() { }, warn: m => console.log('WARN ' + m), error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: T,
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd') }, EntityEvents: { death: on('death'), spawned: on('spawned') },
  Java: { loadClass(n) {
    if (n.endsWith('.Vec3')) return function (x, y, z) { this.x = x; this.y = y; this.z = z }
    if (n.endsWith('.Pose')) return new Proxy({}, { get: (o, k) => k })
    if (n.endsWith('.InteractionHand')) return { MAIN_HAND: 'MAIN_HAND', OFF_HAND: 'OFF_HAND' }
    if (n.endsWith('.MobEffectInstance')) return function (eff, t, amp) { this.id = eff; this.t = t; this.amp = amp }
    if (n.endsWith('.ResourceLocation')) return function (s) { this.s = String(s) }
    if (n.endsWith('.Attributes')) return new Proxy({}, { get: (o, k) => k })
    if (n.endsWith('.Registries')) return { DAMAGE_TYPE: 'damage_type' }
    if (n.endsWith('.ResourceKey')) return { create: (reg, rl) => ({ reg, id: rl.s }) }
    if (n.endsWith('.DamageSource')) return function (holder, ent) { this.limitless = holder && holder.key && holder.key.id === 'stodd:limitless'; this.entity = ent }
    if (n.endsWith('.BuiltInRegistries')) return {
      ENTITY_TYPE: { containsKey: rl => /^stodd:ryujin/.test(rl.s), get: rl => ({ create: () => Body(rl.s) }) },
      MOB_EFFECT: { containsKey: () => true, get: rl => rl.s } }
    throw new Error('no ' + n)
  } }
}
ctx.global = ctx
const S = {
  ready: true, cfg: cfg, J: { CompoundTag: Tag },
  run: (s, c) => cmds.push(c), uuidOf: e => e.username || 'boss' + e.n, log: m => console.log('LOG ' + m),
  responsiblePlayer: src => src && src.player ? src.player : null,
  routeBuild: { surfaceY: () => 70 },
  laughTaleUnlock: (lv, pos) => { unlocked = pos },
  typeId: e => e.id
}
let unlocked = null
S.domainSources = []                 // 25_domain_clash.js's list (3.13.1: his domain registers there)
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '58_ryujin.js'), 'utf8'), ctx, { filename: '58_ryujin.js' })
const RT = S.ryujinTest
check(RT && typeof S.ryujinStart === 'function', 'the script loads')
const tick = () => { handlers.tick.forEach(h => h({ server })); const q = sched; sched = []; q.forEach(fn => fn()) }
function hurt(v, amount, player) {
  const ev = { a: amount, getEntity: () => v, getAmount() { return this.a }, setAmount(x) { this.a = x }, getSource: () => ({ player }) }
  S.bossHurtHook(ev)
  S.bossDamageHook(ev)
  v.hp -= ev.a
  if (v.hp <= 0) handlers.death.forEach(h => h({ entity: v }))
  return ev.a
}

const p1 = Player('Luffy', 0, 70, 0), p2 = Player('Zoro', 6, 70, 4)
players.push(p1, p2)
check(S.ryujinState(server) === 'asleep', 'asleep before anyone touches the podium')
check(S.ryujinStart(p1, { x: 0, y: 70, z: 0 }) === true, 'the podium wakes him')
check(S.ryujinStart(p2, { x: 0, y: 70, z: 0 }) === false, 'only once')
for (let i = 0; i < 62; i++) tick()
let f = RT.get()
check(f && f.boss && f.boss.id === 'stodd:ryujin', 'the giant appears after the entrance')
check(f.max === 120000, 'two fighters: 50,000 x 1.6 (might) x 1.5 health: ' + f.max)
check(f.boss.getMaxHealth() === f.max && f.boss.hp === f.max, 'his body carries the whole pool')
check(cmds.some(c => /^bossbar add stodd:ryujin /.test(c)), 'a boss bar')
// Infinity: a blow is turned aside, unless Armament Haki
const plain = hurt(f.boss, 1000, p1)
check(Math.abs(plain - 150) < 1e-6, 'Infinity turns aside 85% (3.13): ' + plain)
p2.fx['jujutsucraft:domain_amplification'] = true
check(hurt(f.boss, 1000, p2) === 1000, 'Domain Amplification goes straight through (3.13)')
delete p2.fx['jujutsucraft:domain_amplification']
p1.fx['trueprimepiecetwo:busohaki'] = true
const haki = hurt(f.boss, 1000, p1)
check(haki === 1000, 'Armament Haki goes straight through')
// 3.13: the Sovereign's weight - a share of max health that armour does not stop, on the Limitless's own damage type
check(RT.jjk() === false, 'without Jujutsu Craft he draws his own techniques')
p2.hp = 400; p2.limitless = 0
RT.trueHit(f, p2, 0.1)
check(Math.abs(p2.limitless - 40) < 1e-6 && Math.abs(p2.hp - 360) < 1e-6, 'trueHit takes 10% of max health as stodd:limitless damage: ' + p2.limitless + ' / ' + p2.hp)
p2.hurt = function (src, a) { return false }      // a mod that cancels it: taken off anyway, never the last point
RT.trueHit(f, p2, 0.1)
check(Math.abs(p2.hp - 320) < 1e-6, 'a cancelled blow is taken off anyway: ' + p2.hp)
p2.hp = 400; p2.ab = 30
p2.hurt = function (src, a) { a *= 0.78 * 0.5; const s = Math.min(this.ab, a); this.ab -= s; this.hp = Math.max(1, this.hp - (a - s)); return true }   // the apex, a kit and absorption
RT.trueHit(f, p2, 0.1)
check(Math.abs(p2.hp + p2.ab - 390) < 1e-6, 'what turns it aside (the apex, a kit) is taken anyway, absorption counted once (430 - 40): ' + p2.hp + ' + ' + p2.ab)
p2.hp = 20
RT.trueHit(f, p2, 0.5)
check(p2.hp >= 1, 'but never the last point: ' + p2.hp)
delete p2.hurt
// 3.13: the Limitless smothers healing - 2% of max health a second beyond a store of 25%
p2.hp = 100; p2.ab = 0
f.heal = {}
RT.healClamp(f); f.t++
p2.hp = 300                                         // a huge heal: only the store (25% of 400 = 100) gets through
RT.healClamp(f); f.t++
check(Math.abs(p2.hp - 200) < 0.01, 'a big heal is cut to the store: ' + p2.hp.toFixed(2))
for (let i = 0; i < 20; i++) { p2.hp += 5; RT.healClamp(f); f.t++ }   // 100 more over a second: only 8 (2%) gets through
check(Math.abs(p2.hp - 208) < 0.05, 'steady healing is held to 2% a second: ' + p2.hp.toFixed(2))
p2.ab = 40
RT.healClamp(f); f.t++
check(p2.ab < 1, 'absorption counts as healing too: ' + p2.ab)
p2.hp = 400; p2.ab = 0
// his moves run without errors over a long stretch
const used = new Set(), ever = new Set()
for (let i = 0; i < 1500; i++) { tick(); if (f.move) { used.add(f.move.k); ever.add(f.move.k) } }
check(errors.length === 0, 'no errors in phase one: ' + errors.slice(0, 3).join(' | '))
check(['mantis', 'slam', 'sandevistan', 'missiles', 'blue', 'red'].filter(k => used.has(k)).length >= 4, 'phase one uses its moves: ' + [...used].join(', '))
check(p1.dmg + p2.dmg > 0, 'and they land')
// to half health: one huge blow stops at the threshold, and he becomes the half-dragon
f.boss.hp = f.max * 0.55
hurt(f.boss, f.max, p1)
check(Math.abs(f.boss.hp - f.max * 0.5) < 1, 'a blow past half health stops at half: ' + f.boss.hp)
tick()
check(f.phase === 2 && f.boss.id === 'stodd:ryujin_hybrid', 'the half-wyrm')
check(spawned.filter(b => b.id === 'stodd:ryujin').every(b => b.removed), 'the giant is gone (not killed: no bounty for it)')
check(Math.abs(f.boss.hp - f.max * 0.5) < 1, 'the same health carries over')
check(hurt(f.boss, 500, null) === 0, 'untouchable while he changes')
const fx0 = effects.length
used.clear()
for (let i = 0; i < 1500; i++) { tick(); if (f.move) { used.add(f.move.k); ever.add(f.move.k) } }
check(errors.length === 0, 'no errors in phase two: ' + errors.slice(0, 3).join(' | '))
check(effects.slice(fx0).filter(e => e === 'minecraft:slowness').length > 0 && effects.slice(fx0).indexOf('minecraft:jump_boost') >= 0, 'the domain overwhelms them')
check(hurt(f.boss, 1000, null) === 1000, 'no Infinity inside his own domain')
check(['claws', 'breath', 'slam', 'blue', 'red', 'mantis'].filter(k => used.has(k)).length >= 3, 'phase two uses its moves: ' + [...used].join(', '))
// 3.13.1: Conqueror's Haki against the Boundless Void (25_domain_clash.js judges it, as it does Ryomen-Gyo's shrine)
check(S.domainSources.length === 1, 'his domain is registered for Conqueror\'s Haki')
let doms = S.domainSources[0](p1, 24)
check(doms.length === 1 && doms[0].level === 20 && doms[0].name === 'Boundless Void' && doms[0].active() && doms[0].e === f.boss, 'the Boundless Void stands, at level 20: ' + JSON.stringify(doms.map(d => [d.name, d.level])))
check(S.domainSources[0](Player('Far', 400, 70, 400), 24).length === 0, 'Haki far from him and his domain does not reach it')
doms[0].cancel(p1)
check(!doms[0].active() && S.domainSources[0](p1, 24).length === 0, 'shattered, it is gone')
let st2 = statuses.length
for (let i = 0; i < 560; i++) tick()
check(!statuses.slice(st2).some(t => /Infinite information|void stirs/.test(t)), 'no sure hit while it lies shattered (domainBreakTicks)')
for (let i = 0; i < 400; i++) tick()
check(statuses.slice(st2).some(t => /Infinite information/.test(t)), 'then it opens again')
doms = S.domainSources[0](p1, 24)
doms[0].hold(true)
st2 = statuses.length
for (let i = 0; i < 300; i++) tick()
check(doms[0].active() && !statuses.slice(st2).some(t => /Infinite information/.test(t)), 'a clash at the same level suspends it: no sure hit while the two fight')
doms[0].hold(false, 'won')
for (let i = 0; i < 240; i++) tick()
check(statuses.slice(st2).some(t => /Infinite information/.test(t)), 'he wins the clash: it is back at once')
doms = S.domainSources[0](p1, 24)
doms[0].hold(true); doms[0].cancel(p1); doms[0].hold(false, 'lost')
check(!doms[0].active(), 'he loses it: shattered')
check(errors.length === 0, 'no errors round Conqueror\'s Haki: ' + errors.slice(0, 3).join(' | '))
// to a quarter: the dragon
f.boss.hp = f.max * 0.26
hurt(f.boss, f.max, null)
tick()
check(f.phase === 3 && f.boss.id === 'stodd:ryujin_dragon' && f.boss.ng, 'the flying dragon')
for (let i = 0; i < 80; i++) tick()
const fx1 = effects.length, st1 = statuses.length
used.clear()
let high = 0
for (let i = 0; i < 2500; i++) { tick(); if (f.move) { used.add(f.move.k); ever.add(f.move.k) } if (f.boss && f.boss.y > 75) high++ }
check(errors.length === 0, 'no errors in phase three: ' + errors.slice(0, 3).join(' | '))
check(!statuses.slice(st1).some(t => /Infinite information/.test(t)), 'no domain in the last form')
check(['purple', 'storm', 'tatsumaki', 'dive', 'breath'].filter(k => used.has(k)).length >= 4, 'phase three uses its moves: ' + [...used].join(', '))
check(['will', 'splitter', 'hellfire', 'chains', 'rend', 'legion', 'eclipse'].filter(k => ever.has(k)).length >= 5, 'the demon\'s moves (Conqueror\'s Haki, hellfire, chains, the damned, the Black Sun): ' + ['will', 'splitter', 'hellfire', 'chains', 'rend', 'legion', 'eclipse'].filter(k => ever.has(k)).join(', '))
check(Math.abs(hurt(f.boss, 1000, null) - 150) < 1e-6, 'Infinity again')
check(high > 2500 * 0.5, 'he flies (high up most of the time, down only for his dives): ' + (100 * high / 2500).toFixed(0) + '% of ticks')
// the fall
f.boss.hp = 10
hurt(f.boss, 1e6, p1)
tick(); tick(); tick()
check(RT.get() == null && S.ryujinState(server) === 'slain', 'slain')
check(unlocked && unlocked.x === 0 && unlocked.z === 0, 'the podium becomes the chest of the One Piece')
check(cmds.some(c => c === 'bossbar remove stodd:ryujin'), 'the bar goes')
check(S.ryujinStart(p1, { x: 0, y: 70, z: 0 }) === false, 'he does not come back')
// a fight nobody stays for ends, and the podium can wake him again
server.persistentData.getCompound('stodd_ryujin').putBoolean('slain', false)
check(S.ryujinStart(p1, { x: 0, y: 70, z: 0 }) === true, 'woken again after a reset')
players.length = 0
for (let i = 0; i < 2600; i++) tick()
check(RT.get() == null && S.ryujinState(server) === 'asleep', 'he leaves when nobody is there')
// 3.11: test fights - /stodd ryujin summon [form] where you stand, and a plain /summon of one of his bodies
unlocked = null
server.persistentData.getCompound('stodd_ryujin').putBoolean('slain', true)
p1.x = 500; p1.y = 70; p1.z = 500
players.push(p1)
const src = { server, msgs: [], getPlayer: () => p1, getLevel: () => level, getPosition: () => ({ x: () => 500.5, y: () => 70, z: () => 500.5 }), sendSystemMessage(t) { this.msgs.push(t.text) } }
check(RT.summonCmd({ source: src }, 3) === 1 && RT.get() && RT.get().test, '/stodd ryujin summon dragon: a test fight where you stand, even with him slain')
for (let i = 0; i < 62; i++) tick()
let tf = RT.get()
check(tf && tf.phase === 3 && tf.boss && tf.boss.id === 'stodd:ryujin_dragon' && !tf.boss.removed, 'straight into the dragon')
check(errors.length === 0, 'no errors in the test fight: ' + errors.slice(0, 3).join(' | '))
check(RT.summonCmd({ source: src }, 1) === 0, 'one fight at a time')
for (let i = 0; i < 200; i++) tick()
tf.boss.hp = 10
hurt(tf.boss, 1e6, p1)
tick(); tick(); tick()
check(RT.get() == null && unlocked == null && S.ryujinState(server) === 'slain', 'a test win opens no chest and changes nothing')
server.persistentData.getCompound('stodd_ryujin').putBoolean('slain', false)
const raw = Body('stodd:ryujin_hybrid')
raw.x = 520; raw.y = 70; raw.z = 480; raw.level = level
handlers.spawned.forEach(h => h({ entity: raw, server }))
tick()
check(raw.removed && RT.get() && RT.get().test && RT.get().testPhase === 2, 'a plain /summon stodd:ryujin_hybrid becomes a test fight in that form')
for (let i = 0; i < 62; i++) tick()
tf = RT.get()
check(tf && tf.phase === 2 && tf.boss && tf.boss.id === 'stodd:ryujin_hybrid' && Math.abs(tf.boss.z - 480) < 1.5 && Math.abs(tf.boss.x - 520) < 1.5, 'where it was summoned')
RT.end(tf, false)
check(RT.get() == null && S.ryujinState(server) === 'asleep', 'and /stodd ryujin reset style end leaves the podium as it was')
check(laughBlocked === 0, 'no body of his is refused by Laugh Tale\'s no-spawning rule (3.10\'s podium woke nothing)')
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
