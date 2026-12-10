// Mock run of 58_ryujin.js WITH Jujutsu Craft (3.13): his Blue, Red, Hollow Purple and Unlimited Void are cast the way that
// mod's Gojo casts them (skill 2xx + its Cursed Technique effect); a fake Jujutsu Craft here answers a cast with the
// technique's entity (or the domain), and STODD's weight lands on whoever it catches. A cast that brings nothing out falls
// back to his own drawn move. The domain's sure hit and its answers (Simple Domain, a domain of your own).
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
const level = { registryAccess: () => ({ registryOrThrow: () => ({ getHolderOrThrow: k => ({ key: k }) }) }), getEntitiesWithin: () => techs.filter(e => !e.gone), getPlayers: () => players, addFreshEntity: e => { if (!e.getPersistentData().getBoolean('stodd_allow')) { laughBlocked++; return false } spawned.push(e);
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
      ENTITY_TYPE: { containsKey: rl => /^stodd:ryujin|^jujutsucraft:blue$/.test(rl.s), get: rl => ({ create: () => Body(rl.s) }) },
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
const techs = []
let unlocked = null
S.domainSources = []
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '58_ryujin.js'), 'utf8'), ctx, { filename: '58_ryujin.js' })

const RT = S.ryujinTest
check(RT && RT.jjk() === true, 'Jujutsu Craft is seen')
// the fake Jujutsu Craft: a cast (its Cursed Technique effect + skill) brings the technique out 8 ticks later, near his target
let broken = false, casts = []
function fakeJJK(f) {
  const b = f && f.boss
  if (!b || !b.fx['jujutsucraft:cursed_technique']) return
  const pd = b.pd, sk = pd.getDouble('skill')
  if (!b.castAt) { b.castAt = tickN; casts.push(sk) }
  if (tickN - b.castAt < (sk % 100 === 20 ? 65 : 8)) return       // 4.0.6: a domain's barrier takes ~65 ticks to rise, as in JJC
  delete b.fx['jujutsucraft:cursed_technique']; pd.putDouble('skill', 0); b.castAt = 0
  if (broken) return
  const kind = { 206: 'blue', 207: 'red', 215: 'purple' }[sk]
  if (kind) {
    const tgt = players[0], e = Body('jujutsucraft:' + kind)
    e.x = tgt.x; e.y = tgt.y + 1; e.z = tgt.z; e.pd.putString('OWNER_UUID', b.getStringUUID()); e.until = tickN + 40
    techs.push(e)
  }
  if (sk === 220) { b.fx['jujutsucraft:domain_expansion'] = true; pd.putDouble('x_pos_doma', b.x + 0.01); pd.putDouble('y_pos_doma', b.y); pd.putDouble('z_pos_doma', b.z) }
}
let tickN = 0
const tick = () => { tickN++; handlers.tick.forEach(h => h({ server })); const q = sched; sched = []; q.forEach(fn => fn()); fakeJJK(RT.get()); techs.forEach(e => { if (e.until && tickN > e.until) e.gone = true }) }
function only(f, k) {   // the next move is k, and nothing is still being cast
  Object.keys(RT.MOVES).forEach(n => { f.cd[n] = 1e9 }); f.cd[k] = 0; f.move = null; f.gap = 0
  const b = f.boss; delete b.fx['jujutsucraft:cursed_technique']; b.pd.putDouble('skill', 0); b.castAt = 0; f.cast = null
}
function hurt(v, amount, player) {
  const ev = { a: amount, getEntity: () => v, getAmount() { return this.a }, setAmount(x) { this.a = x }, getSource: () => ({ player }) }
  S.bossHurtHook(ev); S.bossDamageHook(ev); v.hp -= ev.a
  if (v.hp <= 0) handlers.death.forEach(h => h({ entity: v }))
  return ev.a
}
const p1 = Player('Gojo', 0, 70, -6), p2 = Player('Geto', 3, 70, -8)
players.push(p1, p2)
check(S.ryujinStart(p1, { x: 0, y: 70, z: 0 }) === true, 'the podium wakes him')
for (let i = 0; i < 62; i++) tick()
let f = RT.get()
check(f && f.boss, 'he appears')
// Blue: Jujutsu Craft's, crushing every half second while you are caught in it
only(f, 'blue'); p1.limitless = 0
for (let i = 0; i < 60; i++) tick()
check(casts.indexOf(206) >= 0, 'Blue is cast as Jujutsu Craft\'s skill 206: ' + casts.join(','))
check(techs.some(e => e.id === 'jujutsucraft:blue'), 'its Blue comes out')
check(p1.limitless > 0.05 * 400 * 2.5, 'whoever it catches is crushed again and again (5% of max health each time): ' + p1.limitless.toFixed(1))
// Red: once per Red, 18%
only(f, 'red'); f.move = null; p1.limitless = 0; p1.x = 0; p1.z = -6
for (let i = 0; i < 60; i++) tick()
check(casts.indexOf(207) >= 0, 'Red is skill 207')
check(Math.abs(p1.limitless - 0.18 * 400) < 1 || p1.limitless >= 0.18 * 400, 'Red takes 18% of max health: ' + p1.limitless.toFixed(1))
// a cast that brings nothing out: his own drawn Red instead
broken = true; only(f, 'red'); p1.limitless = 0; const n0 = casts.length
for (let i = 0; i < 120; i++) tick()
check(casts.length > n0 && p1.limitless > 0, 'nothing came out: he drew his own Red and it landed: ' + p1.limitless.toFixed(1))
broken = false
check(errors.length === 0, 'no errors in phase one: ' + errors.slice(0, 3).join(' | '))
// phase two: Unlimited Void, skill 220, and its sure hit
f.boss.hp = f.max * 0.55
hurt(f.boss, f.max, p1)
tick()
check(f.phase === 2, 'the half-wyrm')
Object.keys(RT.MOVES).forEach(n => { f.cd[n] = 1e9 })
p1.limitless = 0; p2.limitless = 0; p1.x = 0; p1.z = -6; p2.x = 3; p2.z = -8
p2.fx['jujutsucraft:simple_domain'] = true
const fx0 = effects.length
for (let i = 0; i < 400; i++) tick()
check(casts.indexOf(220) >= 0, 'his domain is Jujutsu Craft\'s Unlimited Void (skill 220): ' + casts.join(','))
check(f.boss.fx['jujutsucraft:domain_expansion'] && f.voidTry !== false, 'and it opens, though its barrier takes ~65 ticks to rise (he does not give up on it)')
check(p1.limitless > 0.08 * 400 * 1.5 && effects.slice(fx0).indexOf('minecraft:slowness') >= 0, 'the sure hit overwhelms and wounds whoever stands in it: ' + p1.limitless.toFixed(1))
check(p2.limitless > 0 && p2.limitless < p1.limitless / 2, 'Simple Domain blunts it: ' + p2.limitless.toFixed(1) + ' against ' + p1.limitless.toFixed(1))
delete p2.fx['jujutsucraft:simple_domain']
p2.fx['jujutsucraft:domain_expansion'] = true
p2.limitless = 0
for (let i = 0; i < 300; i++) tick()
check(p2.limitless === 0, 'a domain of your own holds it off')
delete p2.fx['jujutsucraft:domain_expansion']
// 3.13.1: Conqueror's Haki against the Unlimited Void
let doms = S.domainSources[0](p1, 24)
check(doms.length === 1 && doms[0].name === 'Unlimited Void' && doms[0].level === 20 && doms[0].e === f.boss, 'his Unlimited Void is judged by his script (level 20), not as a plain mob\'s domain')
doms[0].cancel(p1)
check(!f.boss.fx['jujutsucraft:domain_expansion'] && !doms[0].active(), 'shattered: Jujutsu Craft\'s domain effect is taken off him, so it closes')
let c0 = casts.filter(c => c === 220).length
p1.limitless = 0
for (let i = 0; i < 560; i++) tick()
check(casts.filter(c => c === 220).length === c0 && !f.boss.fx['jujutsucraft:domain_expansion'], 'no new Unlimited Void while it lies shattered: ' + (casts.filter(c => c === 220).length - c0))
for (let i = 0; i < 200; i++) tick()
check(casts.filter(c => c === 220).length > c0 && f.boss.fx['jujutsucraft:domain_expansion'], 'then he opens it again')
doms = S.domainSources[0](p1, 24)
doms[0].hold(true)
check(!f.boss.fx['jujutsucraft:domain_expansion'] && doms[0].active(), 'a clash suspends it (closed, still counted as his domain in the clash)')
c0 = casts.filter(c => c === 220).length
for (let i = 0; i < 200; i++) tick()
check(casts.filter(c => c === 220).length === c0, 'not cast again while the clash runs')
doms[0].hold(false, 'won')
for (let i = 0; i < 20; i++) tick()
check(casts.filter(c => c === 220).length > c0 && f.boss.pd.getDouble('skill') === 220 && f.boss.pd.getDouble('skill_domain') === 0, 'he wins the clash: cast again at once (a clean domain: skill_domain cleared)')
for (let i = 0; i < 70; i++) tick()
check(f.boss.fx['jujutsucraft:domain_expansion'] && f.voidTry !== false, 'and its barrier rises again without him giving up on it')
check(errors.length === 0, 'no errors round Conqueror\'s Haki: ' + errors.slice(0, 3).join(' | '))
// no healing comes back inside his domain
p1.hp = 100; f.heal = {}
tick()
const store = f.heal[S.uuidOf(p1)].store
p1.fx['jujutsucraft:domain_expansion'] = true    // 4.0.6: his sure hit held off, so only the healing is counted
const dmg0 = p1.dmg
for (let i = 0; i < 40; i++) { p1.hp += 10; tick() }
delete p1.fx['jujutsucraft:domain_expansion']
check(p1.dmg === dmg0, 'nothing else landed while the healing was counted: ' + (p1.dmg - dmg0))
// 4.0: of what is over the store, healRelief (45%) still gets through - but the store itself does not refill
check(Math.abs(p1.hp - (100 + store + 0.45 * (400 - store))) < 1, 'inside his domain the healing store does not refill (4.0: 45% of the rest gets through): ' + p1.hp.toFixed(1) + ' (store ' + store.toFixed(1) + ')')
// phase three: Hollow Purple, skill 215, more than half your life
f.boss.hp = f.max * 0.26
hurt(f.boss, f.max, null)
tick()
check(f.phase === 3 && !f.boss.fx['jujutsucraft:domain_expansion'], 'the dragon, and the domain is gone with the old body')
for (let i = 0; i < 80; i++) tick()
only(f, 'purple'); p1.limitless = 0; p1.hp = 400
for (let i = 0; i < 80; i++) tick()
check(casts.indexOf(215) >= 0, 'Hollow Purple is skill 215')
check(p1.limitless >= 0.55 * 400 - 1, 'Hollow Purple takes 55% of max health: ' + p1.limitless.toFixed(1))
check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
