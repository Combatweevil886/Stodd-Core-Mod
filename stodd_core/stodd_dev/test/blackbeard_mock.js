// STODD Core 4.0.7: mock run of Black Beard (no game) - 55_fight_kit.js and 59_blackbeard.js: his entrance, the logia
// (only Haki touches him), his crew (orders, the flash of light that brings them, their attacks), MAN DOWN (the fallen
// never come back), LOST CONTROL, TWIN AWAKENED with his crew's moves, the Twin Cataclysm, the full turn, his
// animations by the count in his head slot (and that list against the startup script's and his animation file),
// True Prime Piece's own moves, Raftel's finale (64_route_bosses.js hands him its bosses), and his fall.
// usage: node blackbeard_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let fails = 0, checks = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

const headLog = [], events = []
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
  putDouble(k, v) { this.m[k] = Number(v) }, getDouble(k) { return Number(this.m[k] || 0) },
  putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }, putLong(k, v) { this.m[k] = v }, getLong(k) { return this.m[k] || 0 }, getAllKeys() { return Object.keys(this.m) }
})
let sched = []
const server = { persistentData: new Tag(), scheduleInTicks(n, fn) { sched.push(fn) }, tell() { } }
let gameTime = 1000
const blocks = {}            // "x|y|z" -> { id, lit }
const bk = (x, y, z) => Math.floor(x) + '|' + Math.floor(y) + '|' + Math.floor(z)
const entities = []
// a Java object as KubeJS's Rhino sees it: reading works as usual, a property it does not have cannot be set
function java(o, cls) {
  return new Proxy(o, {
    get: (t, k) => (typeof t[k] === 'function' ? t[k].bind(PX.get(t)) : t[k]),
    set: (t, k, v) => { if (!(k in t)) throw new Error('InternalError: Java class "' + cls + '" has no public instance field or method named "' + String(k) + '".'); t[k] = v; return true }
  })
}
const PX = new Map()      // target -> its proxy (so a method's "this" is the proxy, as Rhino's wrapper would be)
function J(o, cls) { const p = java(o, cls); PX.set(o, p); return p }
function Held(id) { return { id, n: 1, getId() { return this.id }, shrink(k) { this.n -= k; if (this.n <= 0) this.id = 'minecraft:air' } } }
function Player(name, x, y, z) {
  return J({ username: name, server, get level() { return level }, x, y, z, hp: 60, dmg: 0, fx: {}, held: Held('minecraft:stick'), creative: false,
    isPlayer: () => true, isAlive() { return this.hp > 0 }, isSpectator: () => false, isCreative() { return this.creative },
    getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, getYRot: () => 0, tell(t) { said.push(t.text) }, setStatusMessage(t) { status.push(t.text) },
    attack(src, a) { this.dmg += a; return true }, hurt(src, a) { this.dmg += a }, addEffect(i) { this.fx[i.id] = i }, removeEffect() { },
    hasEffect(e) { return !!this.fx[e] }, setDeltaMovement() { }, connection: { send() { } }, setSecondsOnFire() { }, getMainHandItem() { return this.held },
    give() { }, teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z }, getMaxHealth: () => 60, getServer: () => server,
    hurtMarked: false, yBodyRot: 0, yHeadRot: 0, getStringUUID() { return 'player-' + this.username }, isLiving: () => true, getPersistentData: () => new Tag() }, 'net.minecraft.server.level.ServerPlayer')
}
const players = []
const level = {
  getPlayers: () => players, getServer: () => server, getGameTime: () => gameTime, hasChunk: () => true,
  // as in the game: the spawned event fires while the body is being added, and KubeJS hands it a NEW wrapper of the
  // same entity (e === body is false; the UUID is the same)
  addFreshEntity: e => { entities.push(e); (handlers.spawned || []).forEach(h => h.fn({ entity: wrap(e), server, cancel() { throw EXIT } })); return true },
  damageSources: () => ({ mobAttack: () => ({ m: 1 }) }), broadcastEntityEvent(e, id) { events.push(id) },
  getEntities: () => entities.filter(e => !e.removed),
  getEntitiesWithin: box => entities.filter(e => !e.removed && e.x >= box.x1 && e.x <= box.x2 && e.y >= box.y1 && e.y <= box.y2 && e.z >= box.z1 && e.z <= box.z2),
  createEntity: id => { if (id !== 'minecraft:lightning_bolt') return null; const b = Body('minecraft:lightning_bolt'); b.bolt = true; return b },
  getBlock(x, y, z) { const b = blocks[bk(x, y, z)]; return { properties: { get: k => (b && k === 'lit' ? String(!!b.lit) : null) } } }
}
let made = 0
function wrap(e) { return new Proxy(e, { get: (t, k) => k === 'isWrapper' ? true : (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }) }
function Body(id) {
  const a = {}
  const attr = k => (a[k] = a[k] || { v: 0, setBaseValue(v) { this.v = v } })
  const uuid = 'mock-' + (made + 1) + '-uuid'
  return J({ id, n: ++made, getStringUUID: () => uuid, getUUID: () => uuid, pd: new Tag(), x: 0, y: 0, z: 0, hp: 1, removed: false, pose: 'STANDING', yaw: 0, name: '', noAi: false, inv: false, fx: {}, tags: new Set(),
    target: null, nameVisible: true, noGravity: false, visualOnly: false, bolt: false, yBodyRot: 0, hurtMarked: false,
    isPlayer: () => false, isLiving: () => true, getPersistentData() { return this.pd },
    // KubeJS's Rhino resolves moveTo to the three-number one only (in game: "Can't find method Entity.m_6027_(number x5)")
    moveTo(x, y, z) { if (arguments.length !== 3) throw new Error("Can't find method net.minecraft.world.entity.Entity.m_6027_(number x" + arguments.length + ')'); this.x = x; this.y = y; this.z = z },
    setPosition(x, y, z) { this.x = x; this.y = y; this.z = z }, isRemoved() { return this.removed }, isNoAi() { return this.noAi }, getServer: () => server,
    setYHeadRot(y) { this.yaw = y }, setVisualOnly(v) { this.visualOnly = v }, isInvulnerable() { return this.inv },
    getAttribute: k => attr(k), setHealth(h) { this.hp = h }, getHealth() { return this.hp }, getMaxHealth: () => attr('MAX_HEALTH').v, heal(h) { this.hp = Math.min(attr('MAX_HEALTH').v, this.hp + h) },
    setCustomName(t) { this.name = t && t.text }, setCustomNameVisible(v) { this.nameVisible = !!v }, setPersistenceRequired() { }, setBaby() { }, setCanPickUpLoot() { }, setNoGravity(v) { this.noGravity = !!v },
    setNoAi(v) { this.noAi = v }, setInvulnerable(v) { this.inv = v }, setSilent() { },
    isAlive() { return !this.removed && this.hp > 0 }, discard() { this.removed = true }, clearFire() { }, swing() { }, isInWater: () => false,
    setPose(p) { this.pose = p }, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z },
    getYRot() { return this.yaw }, setYRot(y) { this.yaw = y }, setDeltaMovement(v) { this.x += v.x * 0.5; this.z += v.z * 0.5 },
    teleportTo(x, y, z) { this.x = x; this.y = y; this.z = z }, damageSources: () => ({ mobAttack: () => ({ m: 1 }), indirectMagic: () => ({ magic: 1 }) }),
    addEffect(i) { this.fx[i.id] = i }, removeEffect(id) { delete this.fx[id] }, hasEffect(e) { return !!this.fx[e] }, getTags() { return { contains: t => this.tags.has(t) } },
    get boundingBox() { const me = this; return { inflate: r => ({ x1: me.x - r, y1: me.y - r, z1: me.z - r, x2: me.x + r, y2: me.y + r, z2: me.z + r }) } },
    getNavigation: () => ({ stop() { }, moveTo() { } }), setTarget(t) { this.target = t },
    passengers: [], getPassengers() { return this.passengers }, slots: {}, getItemBySlot(sl) { return this.slots[sl] || { isEmpty: () => true } }, setItemSlot(sl, it) { this.slots[sl] = it; if (sl === 'HEAD') headLog.push(it.isEmpty() ? 0 : it.n) }, setDropChance() { },
    addTag(t) { this.tags.add(t) }, getName() { return { getString: () => this.name || this.id } }, invis: false, setInvisible(v) { this.invis = !!v },
    get level() { return level } }, 'net.minecraft.world.entity.monster.Zombie')
}
const registered = /^(stodd:blackbeard|minecraft:(vindicator|evoker|ravager|warden))$/
const ctx = {
  console: { info() { }, warn: m => console.log('WARN ' + m), error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: T,
  Item: { of: (id, n) => ({ id, n, isEmpty: () => id === 'minecraft:air' || !/^(stodd:|minecraft:|trueprimepiecetwo:|auto)/.test(id), getCount: () => n }) },
  Ingredient: { of: () => ({ getItemIds: () => [] }) },
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd'), recipes: on('recipes'), loaded: on('loaded') },
  EntityEvents: { death: on('death'), spawned: on('spawned'), hurt: on('hurt') },
  BlockEvents: { rightClicked: on('click') }, ItemEvents: { entityInteracted: on('interact') },
  Java: { loadClass(n) {
    if (n === 'stodd.core.mc.ModMoves') return MM
    if (n.endsWith('.EquipmentSlot')) return { MAINHAND: 'MAINHAND', HEAD: 'HEAD' }
    if (n.endsWith('.Vec3')) return function (x, y, z) { this.x = x; this.y = y; this.z = z }
    if (n.endsWith('.Pose')) return new Proxy({}, { get: (o, k) => k })
    if (n.endsWith('.InteractionHand')) return { MAIN_HAND: 'MAIN_HAND', OFF_HAND: 'OFF_HAND' }
    if (n.endsWith('.MobEffectInstance')) return function (eff, t, amp) { this.id = eff; this.t = t; this.amp = amp }
    if (n.endsWith('.ResourceLocation')) return function (s) { this.s = String(s) }
    if (n.endsWith('.Attributes')) return new Proxy({}, { get: (o, k) => k })
    if (n.endsWith('.ItemEntity')) return function (lv, x, y, z, st) { this.item = st; this.loot = true; this.setDeltaMovement = () => { }; this.setGlowingTag = () => { }; this.setExtendedLifetime = () => { }; this.isPlayer = () => false; this.getPersistentData = () => new Tag(); this.isAlive = () => true; this.getTags = () => ({ contains: () => false }) }
    if (n.endsWith('.ExperienceOrb')) return { award(lv, at, xp) { xpGiven += xp } }
    if (n.endsWith('.ServerBossEvent')) return function (name, color, overlay) {
      const me = this; bars.push(me)
      Object.assign(me, { name: name, color: color, overlay: overlay, progress: 1, players: new Set(), darken: false,
        setName(c) { me.name = c }, setColor(c) { me.color = c }, setProgress(v) { me.progress = v }, setDarkenScreen(v) { me.darken = v },
        addPlayer(p) { me.players.add(p.username) }, removePlayer(p) { me.players.delete(p.username) }, removeAllPlayers() { me.players.clear() },
        getPlayers() { return [...me.players].map(u => players.find(p => p.username === u)).filter(Boolean) } })
    }
    if (n.endsWith('$BossBarColor')) return { PINK: 'PINK', BLUE: 'BLUE', RED: 'RED', GREEN: 'GREEN', YELLOW: 'YELLOW', PURPLE: 'PURPLE', WHITE: 'WHITE' }
    if (n.endsWith('$BossBarOverlay')) return { NOTCHED_10: 'NOTCHED_10', PROGRESS: 'PROGRESS' }
    if (n.endsWith('Component$Serializer')) return { fromJson: js => { const o = JSON.parse(js); return { text: o.text + ((o.extra || []).map(x => x.text).join('')) } } }
    if (n.endsWith('.AABB')) return function (x1, y1, z1, x2, y2, z2) { Object.assign(this, { x1, y1, z1, x2, y2, z2 }) }
    if (n.endsWith('.BuiltInRegistries')) return {
      ENTITY_TYPE: { containsKey: rl => registered.test(rl.s) || (jjkPresent && /^jujutsucraft:/.test(rl.s)), get: rl => ({ create: () => Body(rl.s) }) },
      ITEM: { containsKey: rl => /^(minecraft|stodd|trueprimepiecetwo):/.test(rl.s), getKey: it => it && it.id },
      MOB_EFFECT: { containsKey: rl => jjkPresent || !/^jujutsucraft:/.test(rl.s), get: rl => rl.s },
      // True Prime Piece's real sounds (sounds.json of trueprimepiecetwo-infusedrocknroll)
      SOUND_EVENT: { containsKey: rl => /^trueprimepiecetwo:(roomopen|roomclose|sorudash|reverbrumble|heartbeat|countershocks|gammaknifepower|sterban1|sterban2|pteleport|sizzle|seabeastgrowl|venomdemonroar|smokesfx)$/.test(rl.s) } }
    throw new Error('no ' + n)
  } }
}
let xpGiven = 0
// 4.0.5: a stand-in for stodd.core.mc.ModMoves (True Prime Piece's own moves): off until realMoves, then every move it
// is asked for is recorded with where he was looking; its ROOM leaves a room entity that carries his Roomowner
let realMoves = false
const mmCalls = []
const MM = {
  has: n => realMoves && /^net\.mcreator\.trueprimepiecetwo\.procedures\.(Light[1-6]skill|Lightspecial|Quakeskill|Rampageskill|Devastateskill|SeaQuakeSkill|Guraspecial)Procedure$/.test(n),
  looks: new Map(),
  aim(body, x, y, z) { MM.looks.set(body, { x, y, z }); return true },
  run(cls, lv, body, x, y, z, n, text) {
    const name = cls.replace(/^.*\.|Procedure$/g, '')
    mmCalls.push({ name, look: MM.looks.get(body), at: { x, y, z }, lv })
    MM.looks.delete(body)
    if (name === 'Opespecial') { const own = 12345 + mmCalls.length; body.pd.putDouble('Roomowner', own); const r = Body('trueprimepiecetwo:room'); r.x = body.x; r.y = body.y; r.z = body.z; r.pd.putDouble('Roomowner', own); entities.push(r) }
    if (name === 'Venomskill4') body.passengers = [Body('trueprimepiecetwo:venomhydra')]
    return null
  }
}
let jjkPresent = false          // 4.0: a fake Jujutsu Craft, switched on for the Sorcerer's technique checks
const domainFns = []
const bars = []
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
  uuidOf: e => e.username || String(e.n).padStart(8, '0') + '-0000-0000-0000-000000000000',
  log: m => console.log('LOG ' + m),
  responsiblePlayer: src => src && src.player ? src.player : null,
  routeBuild: { surfaceY: () => null, overworld: () => level, blockIdAt: (lv, x, y, z) => { const b = blocks[bk(x, y, z)]; return b ? b.id : 'minecraft:air' } },
  roadGuardianSites: (sv, boss) => boss === 'drunken_captain' ? [{ k: 1, px: KEG.x, py: KEG.y, pz: KEG.z, ax: KEG.x + 14.5, ay: KEG.y - 7, az: KEG.z + 0.5, locked: true }]
    : (boss === 'ruined_sorcerer' ? [{ k: 0, px: COFFIN.x, py: COFFIN.y, pz: COFFIN.z, ax: COFFIN.x + 0.5, ay: COFFIN.y - 1, az: COFFIN.z + 7.5, locked: true }] : []),
  roadGuardianBeaten: (sv, key, f) => { beaten.push(key); return true },
  formatBerriesFull: n => Number(n).toLocaleString('en-US'),
  typeId: e => e.id,
  registerDomain: fn => domainFns.push(fn)
}
ctx.global.stodd = S
// 4.0: the scripts share this file's Math, so a test can fix Math.random for them; seeded, so every run is the same run
ctx.Math = Math
{ let seed = 20261201; Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 } }
vm.createContext(ctx)
;['55_boss_powers.js', '55_fight_kit.js', '59_blackbeard.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }))
const BT = S.blackbeardTest
check(BT && typeof S.fightKit === 'function' && typeof S.blackbeardRaftel === 'function', 'the scripts load')
const tick = () => { gameTime++; handlers.tick.forEach(h => h.fn({ server })); const q = sched; sched = []; q.forEach(fn => fn()) }
function hurt(v, amount, player, attacker) {
  const ev = { a: amount, getEntity: () => v, getAmount() { return this.a }, setAmount(x) { this.a = x }, setCanceled() { },
    getSource: () => ({ player, getEntity: () => attacker || player || null, getMsgId: () => 'player' }) }
  S.bossHurtHook(ev)
  S.bossDamageHook(ev)
  v.hp -= ev.a
  if (v.hp <= 0) handlers.death.forEach(h => h.fn({ entity: v }))
  return ev.a
}
const titles = () => cmds.filter(c => /^title \S+ (sub)?title /.test(c))

// ---- his animations: the server's list, the startup script's and his animation file agree
const startup = fs.readFileSync(path.join(dir, '../../startup_scripts/stodd_startup.js'), 'utf8')
const SL = eval(/let STODD_BB_ANIMS = (\[[\s\S]*?\n\])/.exec(startup)[1])
check(JSON.stringify(SL) === JSON.stringify(BT.ANIMS), 'his animation list is the same in the server script and the startup script (' + BT.ANIMS.length + ')')
const animFile = JSON.parse(fs.readFileSync(path.join(dir, '../../../../assets/stodd/animations/entity/blackbeard.animation.json'), 'utf8')).animations
check(BT.ANIMS.every(a => animFile[a[0]]) && ['idle', 'walk', 'run', 'attack'].every(a => animFile[a]), 'every one of them is in his animation file: ' + BT.ANIMS.filter(a => !animFile[a[0]]).map(a => a[0]).join(', '))
check(BT.ANIMS.length < 64, 'the count fits in one stack')
check(Object.keys(BT.CREW_MOVES).every(k => animFile[BT.CREW_MOVES[k].anim] && BT.ANIMS.some(a => a[0] === BT.CREW_MOVES[k].anim)), 'every crew move he can take has its animation')
check(BT.familyOf('minecraft:warden') === 'sonic' && BT.familyOf('block_factorys_bosses:infernal_dragon') === 'breath' && BT.familyOf('terramity:ultra_sniffer') === 'burrow' &&
  BT.familyOf('minecraft:ravager') === 'charge' && BT.familyOf('bosses_of_mass_destruction:obsidilith') === 'fist' && BT.familyOf('bosses_of_mass_destruction:lich') === 'volley' &&
  BT.familyOf('block_factorys_bosses:underworld_knight') === 'cleave' && BT.familyOf('somemod:thing') === 'stomp', 'his crew\'s families by their ids')

// ---- /stodd blackbeard summon: him and a test crew, his entrance
realMoves = true
const a1 = Player('Luffy', 0, 64, 0), a2 = Player('Zoro', 6, 64, 3)
players.push(a1, a2)
const r = BT.testSummon(a1)
let f = BT.get()
check(r === 'started' && f && f.boss && f.boss.id === 'stodd:blackbeard', 'summoned: ' + r)
if (!f) { console.log(checks + ' checks, ' + fails + ' failed'); process.exit(1) }
check(f.crew.length === 3 && f.crew.map(c => c.family).join(',') === 'charge,volley,cleave', 'his crew: ' + f.crew.map(c => c.id + '=' + c.family).join(', '))
check(f.max === Math.round(3000 * 1.4) && f.boss.pd.getString('stodd_boss_id') === 'stodd:blackbeard', 'two fighters: ' + f.max + ' health; his boss id')
check(f.intro === 0 && f.boss.inv && f.boss.noAi && f.crew.every(c => c.e.noAi), 'his entrance: he and his crew stand still, he cannot be hurt')
check(headLog[headLog.length - 1] === 1, 'arms crossed (count 1: ' + BT.ANIMS[0][0] + ')')
check(hurt(f.boss, 50, a1) === 0, 'untouchable while he enters')
let c0 = cmds.length
for (let i = 0; i < BT.INTRO + 2 && f.intro != null; i++) tick()
const intro = cmds.slice(c0)
check(errors.length === 0, 'no errors in his entrance: ' + errors.slice(0, 3).join(' | '))
check(intro.some(c => /particle minecraft:end_rod/.test(c)) && intro.some(c => /entity\.lightning_bolt\.thunder/.test(c)), 'a pillar of light out of the sky')
check(intro.some(c => /title Luffy title .*BLACK BEARD/.test(c)) && intro.some(c => /title Luffy subtitle .*Emperor of Raftel/.test(c)), 'his title card')
check(intro.some(c => /playsound minecraft:music_disc\.pigstep music/.test(c)) && said.some(s => /no treasure on it/.test(s)) && said.some(s => /HAHAHA/.test(s)), 'his music, his words, his laugh')
check(headLog.includes(2) && headLog.includes(BT.ANIMS.findIndex(a => a[0] === 'tpp_conqinitiate') + 1), 'he laughs, then his Conqueror\'s Haki (True Prime Piece\'s animation)')
check(f.intro == null && !f.boss.inv && !f.boss.noAi && f.crew.every(c => !c.e.noAi && c.e.target != null), 'then the fight: AI on, his crew set on the fighters')

// ---- the logia
check(hurt(f.boss, 40, a1) === 0 && status.some(s => /passes through light/.test(s)), 'a blow without Haki passes through light')
check(hurt(f.boss, 40, null, null) === 0, 'nor does anything with no one behind it (a fall)')
a1.fx['trueprimepiecetwo:busohaki'] = { id: 'trueprimepiecetwo:busohaki' }
check(hurt(f.boss, 40, a1) === 40, 'Armament Haki touches him')
delete a1.fx['trueprimepiecetwo:busohaki']
a2.held = Held('somemod:seastone_cutlass')
check(hurt(f.boss, 30, a2) === 30, 'so does a seastone blade')
a2.held = Held('minecraft:stick')
f.crew.forEach(c => { c.e.hp = 200 })
check(hurt(f.crew[0].e, 20, null, f.boss) === 0 && hurt(f.crew[0].e, 5, a1) === 5, 'his own blows spare his crew; yours do not')
f.crew[0].e.hp = 200; f.crew[1].e.hp = 200; f.crew[2].e.hp = 200

// ---- a long stretch of the fight: his moves, his orders, the animation channel
const kinds = new Set(), ordered = new Set()
let yawMin = 1e9, yawMax = -1e9, whirled = false, cleared = false, aBefore = a1.dmg + a2.dmg
const teleports = []
for (let i = 0; i < 2400; i++) {
  const pos = f.crew.map(c => ({ x: c.e.x, z: c.e.z }))
  tick()
  f = BT.get(); if (!f) break
  if (f.move) { kinds.add(f.move.k); if (f.move.k === 'order' && f.move.c) ordered.add(f.move.c.family) }
  if (f.move && f.move.k === 'prismWhirl') { whirled = true; yawMin = Math.min(yawMin, f.boss.yaw); yawMax = Math.max(yawMax, f.boss.yaw) }
  if (!f.move && headLog[headLog.length - 1] === 0) cleared = true
  f.crew.forEach((c, k) => { if (Math.hypot(c.e.x - pos[k].x, c.e.z - pos[k].z) > 4) teleports.push(c.family) })
  f.crew.forEach(c => { c.e.hp = 200 })       // nobody dies in this stretch
  f.boss.hp = Math.max(f.boss.hp, f.max * 0.9)
  a1.x = Math.sin(i / 40) * 12; a1.z = Math.cos(i / 40) * 12
}
check(errors.length === 0, 'no errors over two minutes of fighting: ' + errors.slice(0, 3).join(' | '))
check(kinds.size >= 10, 'many moves (' + [...kinds].sort().join(', ') + ')')
check(['order', 'lightKick', 'quakePunch', 'prismWhirl'].every(k => kinds.has(k)), 'his orders, light, quake and the Prism Whirl')
check(ordered.size >= 2 && teleports.length > 0, 'he orders his crew about (' + [...ordered].join(', ') + ') and brings them to the fighters in a flash of light (' + teleports.length + ')')
check(said.some(s => /Stampede on|Spell Volley on|Cleave on/.test(s)) && status.some(s => /points his crew at you/.test(s)), 'and says who does what to whom')
check(whirled && yawMax - yawMin >= 324, 'the Prism Whirl turns him the whole way round (' + Math.round(yawMax - yawMin) + ' degrees)')
check(new Set(headLog).size >= 10 && cleared, 'his animations go to the client by the count in his head slot (' + new Set(headLog).size + ' kinds), cleared between moves')
check(mmCalls.some(c => /^Light/.test(c.name)) && mmCalls.some(c => /Quake|Rampage|Devastate/.test(c.name)), 'True Prime Piece\'s own Pika Pika and Gura Gura moves: ' + [...new Set(mmCalls.map(c => c.name))].join(', '))
check(a1.dmg + a2.dmg > aBefore + 100, 'and they hurt (' + Math.round(a1.dmg + a2.dmg - aBefore) + ')')
check(events.length > 0, 'his crew strike when told (' + events.length + ' attack animations)')

// ---- MAN DOWN: the fallen never come back
f = BT.get()
const fallen = f.crew[0]
f.move = null
c0 = cmds.length
fallen.e.hp = 0
handlers.death.forEach(h => h.fn({ entity: fallen.e }))
check(!fallen.alive && f.dead === 1 && f.move && f.move.k === 'mourn', 'a crewman falls: he goes to his knee for him')
check(titles().slice(-3).some(t => /MAN DOWN/.test(t)) && cmds.slice(c0).some(c => /block\.bell/.test(c)), 'MAN DOWN, and the bell tolls')
check(headLog[headLog.length - 1] === BT.ANIMS.findIndex(a => a[0] === 'man_down') + 1, 'the man_down animation')
check(BT.touchable(f) && hurt(f.boss, 20, a1) === 20, 'anyone can strike him while he grieves')
fallen.e.x = 999; fallen.e.z = 999
for (let i = 0; i < 1200; i++) { tick(); f.crew.forEach(c => { if (c.alive) c.e.hp = 200 }); f.boss.hp = Math.max(f.boss.hp, f.max * 0.9) }
check(fallen.e.x === 999 && fallen.e.z === 999 && f.roster.includes(fallen) && !f.crew.filter(c => c.alive).includes(fallen), 'the fallen man is never brought back')
check(f.rage > 0 && errors.length === 0, 'and he fights on angrier (+' + Math.round(f.rage * 100) + '%)')

// ---- LOST CONTROL at 60%
a1.fx['trueprimepiecetwo:busohaki'] = { id: 'trueprimepiecetwo:busohaki' }
f.move = null; f.touchUntil = 0
hurt(f.boss, f.boss.hp - f.max * 0.55, a1)
tick()
check(f.lost && f.phase === 1 && /✖/.test(f.boss.name) && Math.abs(f.boss.hp - f.max * 0.6) < 1, 'at 60% he loses control (the threshold holds): ' + f.boss.name)
check(titles().some(t => /LOST CONTROL/.test(t)) && f.move && f.move.k === 'lostTick', 'HE\'S LOST CONTROL')
delete a1.fx['trueprimepiecetwo:busohaki']
check(hurt(f.boss, 30, a1) === 30, 'anyone can hit him now')
const turned = f.crew.filter(c => c.alive && c.e.target === f.boss).length
check(turned >= 0 && cmds.some(c => /electric_spark/.test(c)), 'the lines of light snap (' + turned + ' of his crew turn on him)')
check(hurt(f.crew[1].e, 10, null, f.boss) === 10, 'and his quakes no longer spare them')
for (let i = 0; i < 100; i++) tick()
check(errors.length === 0 && f.lost, 'he staggers on, out of control')
// TWIN AWAKENED after lostBreak of his health
hurt(f.boss, f.max * 0.2, a1)
tick(); tick()
check(!f.lost && f.phase === 2 && /✦/.test(f.boss.name), 'TWIN AWAKENED: ' + f.boss.name)
check(['charge', 'volley', 'cleave'].every(k => f.borrowed.includes(k)), 'he takes the moves of his whole crew, the fallen too: ' + f.borrowed.join(', '))
check(titles().some(t => /TWIN AWAKENED/.test(t)) && titles().some(t => /Stampede/.test(t)), 'and says so')
check(hurt(f.boss, 30, a1) === 0, 'a logia again: no Haki, no hit')
// phase two: his crew's moves, overloaded after the big ones, the Twin Cataclysm
const kinds2 = new Set()
let overloaded = false, catac = false
for (let i = 0; i < 2400; i++) {
  tick(); f = BT.get(); if (!f) break
  if (f.move) kinds2.add(f.move.k)
  if (f.touchUntil > f.t && (!f.move || f.move.k !== 'mourn')) overloaded = true
  if (i === 1200) f.boss.hp = f.max * 0.24
  if (f.move && f.move.k === 'cataclysm') catac = true
  f.crew.forEach(c => { if (c.alive) c.e.hp = 200 })
  if (f.boss.hp < f.max * 0.1) f.boss.hp = f.max * 0.2
}
check(errors.length === 0, 'no errors in phase two: ' + errors.slice(0, 3).join(' | '))
check(kinds2.has('crewMove') && said.some(s => /I took that from my crew/.test(s)), 'he uses his crew\'s moves himself')
check(headLog.some(n => ['tpp_spincharge', 'tpp_pawbarrage', 'tpp_fiercetigersword'].map(a => BT.ANIMS.findIndex(x => x[0] === a) + 1).includes(n)), 'with their animations')
check(catac && f.cataclysm && titles().some(t => /TWIN CATACLYSM/.test(t)), 'the Twin Cataclysm at a quarter of his health')
check(overloaded, 'his big moves leave him open for a moment')

// ---- the last man down in phase one: he loses control
BT.end(f, false)
check(BT.get() == null, 'the fight ends (reset)')
const crew2 = [Body('minecraft:ravager')]
crew2[0].hp = 100; crew2[0].x = 3; crew2[0].z = 3; entities.push(crew2[0])
BT.start(level, { x: 0, y: 64, z: 0 }, crew2, null, 'test')
f = BT.get(); f.intro = null
crew2[0].hp = 0; handlers.death.forEach(h => h.fn({ entity: crew2[0] }))
for (let i = 0; i < 70; i++) tick()
check(f.lost && f.phase === 1, 'his whole crew down in phase one: he loses control')
BT.end(f, false)

// ---- Raftel's finale: 64_route_bosses.js hands him its bosses
const rb = [Body('minecraft:warden'), Body('minecraft:ravager')]
rb.forEach((e, i) => { e.hp = 300; e.x = 50 + i; e.y = 64; e.z = 50; e.tags.add('stodd_rb'); e.tags.add('stodd_rb_77'); entities.push(e) })
a1.x = 52; a1.z = 52; a2.x = 48; a2.z = 49
const why = S.blackbeardRaftel(level, { id: 77 }, { x: 50, y: 63, z: 50 }, 'stodd_rb_77')
f = BT.get()
check(why == null && f && f.crew.length === 2 && f.crew[0].family === 'sonic' && !f.test, 'Raftel: he commands its bosses (' + (f ? f.crew.map(c => c.id).join(', ') : why) + ')')
check(f.boss.tags.has('stodd_rb') && f.boss.tags.has('stodd_rb_77') && f.boss.pd.getInt('stodd_rbn') === 77, 'and is one of its bosses: the finale is won when he falls too')
check(S.blackbeardRaftel(level, { id: 77 }, { x: 50, y: 63, z: 50 }, 'stodd_rb_77') === 'already fighting', 'only one of him')
// his fall
f.intro = null
c0 = cmds.length
f.boss.hp = 0
handlers.death.forEach(h => h.fn({ entity: f.boss }))
tick(); tick(); tick()
check(BT.get() == null && titles().some(t => /BLACK BEARD FALLS/.test(t)), 'he falls: the fight ends with his title')
check(said.some(s => /Tell the dragon I said hello/.test(s)) && headLog[headLog.length - 1] === BT.ANIMS.findIndex(a => a[0] === 'defeat') + 1, 'his last words, on his knees')
check(rb.every(e => e.fx['minecraft:weakness']), 'his crew falters without him')
check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
