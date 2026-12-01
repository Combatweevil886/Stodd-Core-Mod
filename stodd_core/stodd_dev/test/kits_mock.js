// Mock run of 26_origin_kits.js and 32_bounty.js's boss credit (no game): every origin's traits on hits taken and dealt,
// the six active abilities, the last-stand saves, Soul Harvest, the power-XP bonus; and that a boss pays its title and
// bounty when its damage names nobody and when it vanishes without a death event.
// usage: node kits_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
// 4.0: the level bounty and the milestones have their own mock (bounty_mock.js); off here so the boss credit is alone
cfg.bounty.levelBounty = { enabled: false }
cfg.bounty.milestones = { enabled: false }
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }
const errors = [], cmds = [], handlers = {}
function on(name) { return fn => { (handlers[name] = handlers[name] || []).push(fn) } }
const txt = (...a) => ({ text: a.join(''), append(x) { return this }, color() { return this }, bold() { return this } })
const T = new Proxy({ of: txt }, { get: (o, k) => o[k] || txt })
function Tag() { this.m = {} }
Object.assign(Tag.prototype, {
  contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, getCompound(k) { return this.m[k] },
  putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? this.m[k] : '' }, putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 },
  putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }, putLong(k, v) { this.m[k] = v }, getLong(k) { return this.m[k] || 0 },
  putDouble(k, v) { this.m[k] = v }, getDouble(k) { return this.m[k] || 0 }
})
let time = 1000, sched = []
const players = []
const server = { persistentData: new Tag(), scheduleInTicks(n, fn) { sched.push(fn) }, tell() { }, getPlayerList: () => ({ getPlayer: u => players.find(p => p.uuid === String(u)) || null, getPlayers: () => players }) }
const level = { getGameTime: () => time, getPlayers: () => players, dimension: 'minecraft:overworld', getServer: () => server,
  getEntitiesWithin: bb => all.filter(e => e.x >= bb.minX && e.x <= bb.maxX && e.z >= bb.minZ && e.z <= bb.maxZ), getBlock: () => ({ getBlockState: () => ({ isAir: () => true }), id: 'minecraft:air' }) }
const all = []
function box(e, r) { return { minX: e.x - r, maxX: e.x + r, minY: e.y - r, maxY: e.y + r + 2, minZ: e.z - r, maxZ: e.z + r,
  inflate(k) { return { minX: this.minX - k, maxX: this.maxX + k, minY: this.minY - k, maxY: this.maxY + k, minZ: this.minZ - k, maxZ: this.maxZ + k, inflate: this.inflate, expandTowards: this.expandTowards } },
  expandTowards(dx, dy, dz) { return { minX: Math.min(this.minX, this.minX + dx), maxX: Math.max(this.maxX, this.maxX + dx), minY: Math.min(this.minY, this.minY + dy), maxY: Math.max(this.maxY, this.maxY + dy),
    minZ: Math.min(this.minZ, this.minZ + dz), maxZ: Math.max(this.maxZ, this.maxZ + dz), inflate: this.inflate, expandTowards: this.expandTowards } } } }
let ids = 0
function Mob(type, x, z, hp, boss) {
  const m = { id: ++ids, type, x, y: 70, z, hp, max: hp, pd: new Tag(), fx: {}, removed: false, boss: !!boss, isPlayer: () => false, isLiving: () => true,
    isAlive() { return !this.removed && this.hp > 0 }, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, getId() { return this.id },
    get boundingBox() { return box(this, 0.5) }, getPersistentData() { return this.pd }, getMaxHealth() { return this.max }, getHealth() { return this.hp },
    addEffect(i) { this.fx[i.id] = i }, attack(src, a) { hurtEvent(this, a, src); return true }, setDeltaMovement() { }, getName: () => ({ getString: () => type }),
    get level() { return level }, getServer: () => server, isRemoved() { return this.removed }, getRemovalReason() { return this.reason || null }, getKillCredit: () => null, getTarget: () => null, getUuid() { return 'mob-' + this.id } }
  all.push(m)
  return m
}
function Player(name, origin, lvl, x, z) {
  const p = { username: name, uuid: name + '-uuid', origin, lvl, x, y: 70, z, hp: 40, max: 40, pd: new Tag(), tags: Object.assign(new Set(), { contains(t) { return this.has(t) } }), fx: {}, xp: 0, healed: 0, msg: [],
    isPlayer: () => true, isLiving: () => true, isAlive() { return this.hp > 0 }, isSpectator: () => false, isCrouching: () => false,
    getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, getEyeHeight: () => 1.6, getYRot: () => 0, getXRot: () => 0, getId() { return 'p' + name },
    get boundingBox() { return box(this, 0.3) }, getPersistentData() { return this.pd }, getMaxHealth() { return this.max }, getHealth() { return this.hp },
    heal(a) { this.healed += a; this.hp = Math.min(this.max, this.hp + a) }, addEffect(i) { this.fx[i.id] = i }, getTags() { return this.tags }, removeTag(t) { this.tags.delete(t) },
    setStatusMessage(m) { this.msg.push(m && m.text) }, tell(m) { this.msg.push(m && m.text) }, getMainHandItem: () => p.hand, getAttributeValue: () => 10,
    damageSources: () => ({ playerAttack: pl => ({ attacker: pl, direct: pl }) }), setDeltaMovement() { }, connection: { send() { } }, get level() { return level }, server, getUUID() { return this.uuid }, getUuid() { return this.uuid } }
  p.hand = { isEmpty: () => true, id: 'minecraft:air' }
  players.push(p); all.push(p)
  return p
}
const S = {
  ready: true, cfg, J: { CompoundTag: Tag, UUID: { fromString: s => s }, Attributes: new Proxy({}, { get: (o, k) => k }) },
  run: (s, c) => cmds.push(c), log: m => { errors.push(m); console.log('LOG ' + m) },
  uuidOf: e => e.uuid || e.getUuid(), getOrigin: p => p.origin, getLevel: p => p.lvl, data: p => p.pd,
  attacker: src => src ? src.attacker || null : null, directAttacker: src => src ? src.direct || null : null,
  responsiblePlayer: src => src && src.attacker && src.attacker.isPlayer() ? src.attacker : null,
  isSword: st => st && st.id === 'minecraft:iron_sword', isProjectileHit: (src, d, p) => !!(src && src.projectile),
  isBoss: e => !!e.boss || e.getPersistentData().contains('stodd_boss_id'), typeId: e => e.type, typeObj: e => ({ getCategory: () => 'MONSTER', getDescription: () => ({ getString: () => e.type }) }),
  apex: (lvl, k, d) => d, setModifier: () => { }, getLevelColor: () => 'gold', maxLevelOf: () => 20,
  addXp: (p, a) => { p.xp += a }
}
const ctx = {
  console: { info() { }, warn: m => console.log('WARN ' + m), error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: T, Java: { loadClass(n) {
    if (n.endsWith('.Vec3')) return function (x, y, z) { this.x = x; this.y = y; this.z = z }
    if (n.endsWith('.MobEffectInstance')) return function (eff, t, amp) { this.id = eff; this.t = t; this.amp = amp }
    if (n.endsWith('.ResourceLocation')) return function (s) { this.s = String(s) }
    if (n.endsWith('.BuiltInRegistries')) return { MOB_EFFECT: { containsKey: () => true, get: rl => rl.s } }
    if (n.endsWith('Component$Serializer')) return null
    throw new Error('no ' + n)
  } },
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd'), loaded: on('loaded') }, EntityEvents: { death: on('death'), hurt: on('hurt') },
  PlayerEvents: { tick: on('ptick'), loggedIn: on('login'), loggedOut: on('logout'), respawned: on('respawn'), advancement: on('adv') }
}
ctx.global = ctx
ctx.global.stodd = S
vm.createContext(ctx)
for (const f of ['26_origin_kits.js', '32_bounty.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f })
check(typeof S.kitHurt === 'function' && typeof S.kitDamage === 'function' && S.originKitTest, 'the kits load')

// a hit: LivingHurtEvent through kitHurt (the real pipeline also runs 30_combat.js's traits first)
function hurtEvent(victim, amount, src) {
  const ev = { a: amount, getEntity: () => victim, getAmount() { return this.a }, setAmount(x) { this.a = x }, getSource: () => src }
  S.kitHurt(ev)
  victim.hp -= ev.a
  handlers.hurt && handlers.hurt.forEach(h => h({ entity: victim, source: src }))
  return ev.a
}
const melee = p => ({ attacker: p, direct: p })
const ranged = p => ({ attacker: p, direct: { isPlayer: () => false }, projectile: true })
const magic = p => ({ attacker: null, direct: null, getMsgId: () => 'magic' })

// ---- traits on hits dealt
const zombie = () => Mob('minecraft:zombie', 3, 0, 1000)
const cyb = Player('Cy', 'cyberware_user', 20, 0, 0)
check(Math.abs(hurtEvent(cyb, 100, melee(zombie())) - 100 * (1 - 0.195)) < 1e-6, 'cyberware: Subdermal Armor at 20 takes 19.5% off')
const brawl = Player('Br', 'brawler', 10, 0, 50)
let target = Mob('minecraft:zombie', 1, 50, 5000)
const others = [Mob('minecraft:zombie', 2, 51, 100), Mob('minecraft:zombie', 0, 52, 100)]
const seq = []
for (let i = 0; i < 5; i++) seq.push(hurtEvent(target, 10, melee(brawl)))
check(seq[0] === 10 && Math.abs(seq[4] - 14) < 1e-6, 'brawler: each bare-handed hit in a combo +10%: ' + seq.map(x => x.toFixed(1)).join(' '))
check(others.every(o => o.hp < 100), 'the fifth throws a Shockwave that hits those round the target')
check(Math.abs(hurtEvent(brawl, 100, { attacker: target, direct: target }) - 85) < 1e-6, 'brawler: Iron Body takes 15% off melee')
const sw = Player('Sw', 'swordsman', 12, 0, 100)
sw.hand = { isEmpty: () => false, id: 'minecraft:iron_sword' }
const tz = Mob('minecraft:zombie', 1, 100, 1000)
hurtEvent(sw, 5, { attacker: tz, direct: tz })
check(Math.abs(hurtEvent(tz, 10, melee(sw)) - 16) < 1e-6, 'swordsman: Riposte +60% after being struck')
check(tz.fx['minecraft:wither'], 'swordsman: Bleeding Edge from level 10')
const dm = Player('Dm', 'dark_magician', 5, 0, 150)
check(Math.abs(hurtEvent(dm, 100, magic(dm)) - 75) < 1e-6, 'dark magician: Spirit Ward takes 25% off magic')
const wk = Player('Wk', 'weakling', 5, 0, 200)
const big = Mob('minecraft:ravager', 1, 200, 200)
check(Math.abs(hurtEvent(big, 10, melee(wk)) - 13) < 1e-6, 'weakling: Underdog +30% against the bigger')
const mk = Player('Mk', 'marksman', 5, 0, 250)
const far = Mob('minecraft:skeleton', 30, 250, 100)
check(Math.abs(hurtEvent(far, 10, ranged(mk)) - 13.5) < 1e-6, 'marksman: Long Shot +35% from 24+')
const df = Player('Df', 'devil_fruit_user', 5, 0, 300)
df.hp = 20
hurtEvent(Mob('minecraft:zombie', 1, 300, 100), 20, { attacker: df, direct: { isPlayer: () => false } })
check(df.healed > 0, "devil fruit user: Devil's Vigor heals from power hits")
// ---- the active abilities (the Origins key tags the player)
let ok = 0
for (const p of [Player('H', 'human', 5, 0, 400), Player('C', 'cyberware_user', 15, 0, 450), Player('S', 'swordsman', 5, 0, 500), Player('M', 'marksman', 5, 0, 550), Player('B', 'brawler', 5, 0, 600), Player('K', 'skyborn', 5, 0, 650)]) {
  if (p.origin === 'swordsman') p.hand = { isEmpty: () => false, id: 'minecraft:iron_sword' }
  if (p.origin === 'marksman') Mob('minecraft:zombie', 0, 556, 50)
  Mob('minecraft:zombie', 0, p.z + 5, 50)
  p.tags.add('stodd_act')
  handlers.ptick.forEach(h => h({ player: p }))
  if (!p.tags.has('stodd_act') && S.originKitTest.activate(p) === 'cooldown') ok++
}
check(ok === 6, 'all six actives fire on the key and then wait for their cooldown: ' + ok)
check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
// ---- the last-stand saves
const hu = Player('Hu', 'human', 12, 0, 700)
const dmg = { a: 100, getEntity: () => hu, getAmount() { return this.a }, setAmount(x) { this.a = x } }
S.kitDamage(dmg)
check(dmg.a === hu.hp - 1, 'human: Indomitable Will leaves 1 health')
const dmg2 = { a: 100, getEntity: () => hu, getAmount() { return this.a }, setAmount(x) { this.a = x } }
S.kitDamage(dmg2)
check(dmg2.a === 100, '...once in a while')
// ---- XP
const before = hu.xp
S.addXp(hu, 100)
check(hu.xp - before === 120, 'human: +20% power XP')

// ---- 32_bounty: a boss whose damage names nobody, killed by nobody, still pays the players fighting it
const fighter = Player('Fi', 'human', 10, 1000, 0)
const boss1 = Mob('cataclysm:ignis', 1003, 0, 3000, true)
handlers.hurt.forEach(h => h({ entity: boss1, source: { attacker: null } }))
boss1.hp = 0
handlers.death.forEach(h => h({ entity: boss1, source: { attacker: null } }))
sched.splice(0).forEach(fn => fn())
check(fighter.pd.getLong('bounty') > 0 && fighter.pd.contains('bTitles'), 'a power kill (no player in the damage) pays title and bounty: ' + fighter.pd.getLong('bounty'))
// a boss that vanishes with no health left, never firing the death event
const b2 = Player('B2', 'human', 10, 2000, 0)
const boss2 = Mob('bosses_of_mass_destruction:lich', 2002, 0, 3000, true)
handlers.hurt.forEach(h => h({ entity: boss2, source: { attacker: b2, direct: b2 } }))
boss2.hp = 0; boss2.removed = true; boss2.reason = 'DISCARDED'
for (let i = 0; i < 40; i++) handlers.tick.forEach(h => h({ server }))
check(b2.pd.getLong('bounty') > 0, 'a boss gone with no death event still pays (the sweep)')
// and pays once: the death event arriving late changes nothing
const after = b2.pd.getLong('bounty')
handlers.death.forEach(h => h({ entity: boss2, source: { attacker: b2 } }))
sched.splice(0).forEach(fn => fn())
check(b2.pd.getLong('bounty') === after, 'each boss pays once')
// a boss that unloads (a player walks away) pays nothing
const b3 = Player('B3', 'human', 10, 3000, 0)
const boss3 = Mob('bosses_of_mass_destruction:lich', 3002, 0, 3000, true)
handlers.hurt.forEach(h => h({ entity: boss3, source: { attacker: b3, direct: b3 } }))
boss3.removed = true; boss3.reason = 'UNLOADED_TO_CHUNK'
for (let i = 0; i < 40; i++) handlers.tick.forEach(h => h({ server }))
check(b3.pd.getLong('bounty') === 0, 'a boss that only unloaded pays nothing')
check(errors.length === 0, 'no errors in the bounty code: ' + errors.slice(0, 3).join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
