// Mock run of the 3.11 Road Poneglyph guardians (no game): 55_fight_kit.js, 59_captain.js (the Drunken Captain) and
// 59_sorcerer.js (the Ruined Sorcerer and the Bride) - waking them (booze at the keg; the four wards and the ring at the
// coffin), every move over long stretches, Haki, the phase changes, booze in the fight, Copy, the Bride, the fall (loot,
// the pedestal cooldown, the road freed), and nobody staying.
// 3.14.4: the bodies and players are Java objects as KubeJS's Rhino sees them - a new property on one throws ('Java class
// ... has no public instance field or method named ...'), and moveTo(x, y, z, yaw, pitch) cannot be found (it failed so
// in game for Vihitor). 3.11 to 3.14.3's fight kit set e.stoddCustom on every body it made: in game no fight ever started
// and the sleeping captain was made again every two seconds. Also: the entrances, the boss bar (a ServerBossEvent), stray
// bodies swept up, a body taken away mid-fight brought back, a death the event missed.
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
  damageSources: () => ({ mobAttack: () => ({ m: 1 }) }),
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
    nameVisible: true, noGravity: false, visualOnly: false, bolt: false, yBodyRot: 0, hurtMarked: false,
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
    passengers: [], getPassengers() { return this.passengers }, hand: null, getItemBySlot() { return this.hand || { isEmpty: () => true } }, setItemSlot(sl, it) { this.hand = it }, setDropChance() { },
    get level() { return level } }, 'net.minecraft.world.entity.monster.Zombie')
}
const registered = /^(stodd:(drunken_captain|ruined_sorcerer|ruined_bride)|minecraft:(vindicator|evoker|vex))$/
const ctx = {
  console: { info() { }, warn: m => console.log('WARN ' + m), error: m => { errors.push(m); console.log('ERR ' + m) }, log() { } },
  Text: T,
  Item: { of: (id, n) => ({ id, n, isEmpty: () => !/^(stodd:(rum|promise_ring|captains_cutlass|oathbound_katana)|minecraft:|auto)/.test(id) }) },
  Ingredient: { of: () => ({ getItemIds: () => [] }) },
  ServerEvents: { tick: on('tick'), commandRegistry: on('cmd'), recipes: on('recipes'), loaded: on('loaded') },
  EntityEvents: { death: on('death'), spawned: on('spawned'), hurt: on('hurt') },
  BlockEvents: { rightClicked: on('click') }, ItemEvents: { entityInteracted: on('interact') },
  Java: { loadClass(n) {
    if (n === 'stodd.core.mc.ModMoves') return MM
    if (n.endsWith('.EquipmentSlot')) return { MAINHAND: 'MAINHAND' }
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
  has: n => realMoves && /^net\.mcreator\.trueprimepiecetwo\.procedures\.(Opespecial|Shamblesskill|Taktskill|MESSkill|Injectionshotskill|Countershockskill|GammaSkill|Venomskill[245])Procedure$/.test(n),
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
;['55_boss_powers.js', '55_fight_kit.js', '59_captain.js', '59_sorcerer.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }))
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
// what 3.11 to 3.14.3 left at a wreck: sleeping captains nobody kept track of, and two woken into no fight
const living = pred => entities.filter(e => !e.removed && pred(e))
const sleeperBody = e => e.pd && e.pd.getBoolean('stodd_captain_sleeper')
const captainBody = e => e.pd && e.pd.getBoolean('stodd_drunken_captain')
for (let i = 0; i < 6; i++) { const b = Body('stodd:drunken_captain'); b.pd.putBoolean('stodd_captain_sleeper', true); b.x = KEG.x - 1.5; b.y = KEG.y; b.z = KEG.z + 0.5; b.hp = 20; entities.push(b) }
for (let i = 0; i < 2; i++) { const b = Body('stodd:drunken_captain'); b.pd.putBoolean('stodd_drunken_captain', true); b.x = KEG.x + 2; b.y = KEG.y; b.z = KEG.z; b.hp = 1600; entities.push(b) }
players.push(a1, a2)
for (let i = 0; i < 41; i++) tick()
let sleeper = Object.values(CT.sleepers())[0]
check(errors.length === 0, 'no errors making the sleeper: ' + errors.slice(0, 2).join(' | '))
check(sleeper && sleeper.id === 'stodd:drunken_captain' && sleeper.pose === 'SITTING' && sleeper.noAi && sleeper.inv, 'he sleeps at his chair (sitting, no AI, untouchable)')
check(sleeper && sleeper.x < KEG.x && cmds.some(c => /entity\.fox\.sleep/.test(c)), 'west of the keg, snoring')
check(living(sleeperBody).length === 1 && living(captainBody).length === 0, 'the strays an older version left at the wreck are cleared (' + living(sleeperBody).length + ' sleeping, ' + living(captainBody).length + ' awake)')
// 3.14.3 made a new sleeping captain every two seconds (makeBody threw after adding him, so none was kept)
for (let i = 0; i < 400; i++) tick()
check(living(sleeperBody).length === 1 && Object.values(CT.sleepers())[0] === sleeper, 'one sleeping captain, the same one, twenty seconds later (' + living(sleeperBody).length + ')')
a1.held = Held('minecraft:potion')
check(click(a1, KEG, 'stodd:captains_keg') && CT.get() == null && status.some(s => /Medicine/.test(s)), 'a potion is not booze')
a1.held = Held('stodd:rum')
click(a1, KEG, 'stodd:captains_keg')
let f = CT.get()
check(f && f.boss && f.boss.id === 'stodd:drunken_captain' && a1.held.id === 'minecraft:air', 'rum at the keg wakes him (and the rum is gone)')
if (!f) { console.log(checks + ' checks, ' + fails + ' failed (no fight to go on with)'); process.exit(1) }
check(sleeper && sleeper.removed, 'the sleeper became the fighter')
check(f.max === Math.round(1600 * 1.35), 'two fighters: ' + f.max)
check(f.boss.pd.getString('stodd_boss_id') === 'stodd:drunken_captain', 'he carries his boss id (title and bounty)')
check(Math.abs(f.boss.x - (KEG.x - 1.5)) < 0.01 && Math.abs(f.boss.z - (KEG.z + 0.5)) < 0.01, 'he wakes where he slept, in his chair')
// his entrance
check(f.intro === 0 && f.boss.noAi && f.boss.inv && f.boss.pose === 'SITTING', 'his entrance: still asleep a moment (no AI, untouchable)')
const cbar = f.bar
check(cbar && cbar.progress === 0 && /The Drunken Captain/.test(cbar.name.text) && /300,000,000/.test(cbar.name.text), 'a boss bar (the game\'s own, not /bossbar) with the bounty, empty at first: ' + (cbar && cbar.name.text))
check(cbar && cbar.players.has('Luffy') && cbar.players.has('Zoro'), 'shown to both fighters')
check(!cmds.some(c => /^bossbar add/.test(c)), 'no /bossbar left in the world\'s save')
check(hurt(f.boss, 50, a1) === 0, 'untouchable while he wakes')
let poses = new Set(), cmd0 = cmds.length, barMid = -1, onDeckEarly = false
for (let i = 0; i < CT.INTRO + 2 && f.intro != null; i++) {
  tick(); poses.add(f.boss.pose)
  if (f.intro === 46) barMid = cbar.progress
  if (f.intro != null && f.intro < 90 && Math.abs(f.boss.x - (KEG.x + 14.5)) < 2) onDeckEarly = true
}
const introCmds = cmds.slice(cmd0)
check(errors.length === 0, 'no errors in his entrance: ' + errors.slice(0, 3).join(' | '))
check(['EMERGING', 'ROARING', 'LONG_JUMPING'].every(p => poses.has(p)), 'he wakes, roars and leaps (' + [...poses].join(', ') + ')')
check(barMid > 0.3 && barMid < 0.7, 'the bar fills as he wakes (' + barMid.toFixed(2) + ' halfway)')
check(introCmds.some(c => /entity\.player\.burp/.test(c)) && introCmds.some(c => /entity\.ravager\.roar/.test(c)), 'a hiccup that shakes the cabin, and a roar')
check(introCmds.some(c => /title Luffy title .*THE DRUNKEN CAPTAIN/.test(c)) && introCmds.some(c => /title Luffy subtitle .*Road Poneglyph II.*300,000,000/.test(c)), 'his title card, with the bounty')
check(introCmds.some(c => /playsound minecraft:music\.dragon music @a\[/.test(c)), 'his music')
check(!onDeckEarly && Math.abs(f.boss.x - (KEG.x + 14.5)) < 1.5 && introCmds.some(c => /particle minecraft:explosion/.test(c)), 'he leaps out of the cabin onto the deck at the end, and lands hard')
check(f.intro == null && !f.boss.noAi && !f.boss.inv && f.boss.pose === 'STANDING', 'then the fight: his AI on, touchable')
tick()
check(Math.abs(cbar.progress - f.boss.hp / f.max) < 1e-6 && hurt(f.boss, 10, a1) !== 0, 'the bar shows his health, and blows land')
f.boss.hp = f.max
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
// ---------------------------------------------------------------- 4.0: the Ope Ope no Mi, drunk, and the bottom of the bottle
const BP = S.bossPowers
check(BP && BP.tpp.on() && BP.tpp.sound('room', 'x') === 'trueprimepiecetwo:roomopen' && BP.tpp.sound('nope', 'x') === 'x', 'True Prime Piece found: its own ROOM sound, a fallback for anything else')
check(['room', 'shambles', 'takt', 'mes', 'injection', 'counter', 'gamma'].every(k => CT.MOVES[k] && CT.MOVES[k].phases), 'the Ope Ope moves are his: ' + Object.keys(CT.MOVES).join(', '))
function ccast(k) { f.move = null; f.gap = 0; f.lock = 0; f.cd[k] = 0; const m = { k: k, t: 0 }; if (CT.MOVES[k].start(f, m) !== false) { f.move = m; for (let i = 0; i < 60 && f.move === m; i++) tick() } return m }
const rnd = Math.random
Math.random = () => 0.99            // sober hands for once: no misfire, no hiccup
f.room = null
let c0 = cmds.length
ccast('room')
check(f.room && f.room.until > f.t && f.room.r === 20, 'ROOM first: a dome of ' + (f.room && f.room.r) + ' round him (Last Call)')
check(cmds.slice(c0).some(c => /^photon fx photon:roomopen entity mock-/.test(c)) && cmds.slice(c0).some(c => /photon:proom50x50v1/.test(c)), 'with True Prime Piece\'s own ROOM effect')
check(cmds.slice(c0).some(c => /trueprimepiecetwo:roomopen/.test(c)), 'and its sound')
a1.x = f.boss.x + 6; a1.z = f.boss.z; a1.y = f.boss.y; a2.x = f.boss.x - 7; a2.z = f.boss.z + 2; a2.y = f.boss.y
f.room.c = { x: f.boss.x, y: f.boss.y, z: f.boss.z }
check(CT.MOVES.shambles.when(f), 'Shambles only with someone in his ROOM')
Math.random = () => 0.2              // the "with you" swap (sober: at his drunkest 0.2 is a misfire)
const drunk0 = f.drunk; f.drunk = 0
let bx = f.boss.x, ax = a1.x, ax2 = a2.x
const sm = ccast('shambles')
const swapped = (Math.abs(f.boss.x - ax) < 0.01 && Math.abs(a1.x - bx) < 0.01) || (Math.abs(f.boss.x - ax2) < 0.01 && Math.abs(a2.x - bx) < 0.01)
f.drunk = drunk0
check(swapped, 'Shambles: he and you trade places')
check((a1.fx['trueprimepiecetwo:shamblesed'] || a2.fx['trueprimepiecetwo:shamblesed']) && f.boss.fx['trueprimepiecetwo:shamblesed'], 'with True Prime Piece\'s Shambles mark on both')
Math.random = () => 0.01             // drunk hands: the trick misfires
f.room.until = f.t + 400; f.room.c = { x: f.boss.x, y: f.boss.y, z: f.boss.z }
a1.x = f.boss.x + 5; a1.z = f.boss.z; a2.x = f.boss.x - 5; a2.z = f.boss.z
const said0 = cmds.length
ccast('shambles')
check(f.boss.fx['minecraft:slowness'] != null || cmds.slice(said0).some(c => /barrel go|slips through/.test(c)), 'drunk, Shambles misfires (or a hiccup breaks it off)')
Math.random = () => 0.99
f.room.until = f.t + 400; f.room.c = { x: f.boss.x, y: f.boss.y, z: f.boss.z }
a1.x = f.boss.x + 4; a1.z = f.boss.z; a2.x = f.boss.x - 4; a2.z = f.boss.z
const d0 = a1.dmg + a2.dmg
ccast('mes')
check(f.mesHeld != null && f.mesHeld.p.fx['minecraft:weakness'] != null && f.mesHeld.p.fx['trueprimepiecetwo:messcreen'] != null, 'Mes: your heart in a cube - weak and slow (and True Prime Piece\'s Mes screen)')
hurt(f.boss, 1, a1)
check(f.mesHeld == null, 'hit him and he drops it')
c0 = cmds.length
f.room.until = f.t + 400
ccast('takt')
check(cmds.slice(c0).some(c => /photon:groundcrack/.test(c)) && errors.length === 0, 'Takt (its ground crack)')
a1.x = f.boss.x + 9; a1.z = f.boss.z
f.room.until = f.t + 400; f.room.c = { x: f.boss.x, y: f.boss.y, z: f.boss.z }
ccast('injection')
a1.x = f.boss.x + 3; a1.z = f.boss.z
f.room.until = f.t + 400; f.room.c = { x: f.boss.x, y: f.boss.y, z: f.boss.z }
c0 = cmds.length
ccast('counter')
check(cmds.slice(c0).some(c => /photon:countershock/.test(c)) && a1.fx['trueprimepiecetwo:countershockimpacteffect'] != null, 'Counter Shock, with its own jolt')
a1.x = f.boss.x + 3; a1.z = f.boss.z; a2.x = f.boss.x + 3; a2.z = f.boss.z
f.room.until = f.t + 400; f.room.c = { x: f.boss.x, y: f.boss.y, z: f.boss.z }
ccast('gamma')
check(a1.fx['trueprimepiecetwo:gammashocked'] != null && a1.dmg + a2.dmg > d0, 'Gamma Knife cuts inside you (its own Gamma effect)')
check(errors.length === 0, 'no errors in the Ope Ope moves: ' + errors.slice(0, 3).join(' | '))
// 4.0.5: True Prime Piece's own Ope Ope moves, as a player with the fruit uses them
realMoves = true
mmCalls.length = 0
f.room = null
f.boss.x = f.c.x; f.boss.z = f.c.z
a1.x = f.boss.x + 6; a1.z = f.boss.z; a1.y = f.boss.y; a2.x = f.boss.x - 7; a2.z = f.boss.z + 2; a2.y = f.boss.y
c0 = cmds.length
ccast('room')
check(mmCalls.some(c => c.name === 'Opespecial') && f.room && f.room.real && f.room.r === 25, 'the real ROOM: True Prime Piece\'s own, 25 blocks round him')
check(!cmds.slice(c0).some(c => /photon:proom50x50v1/.test(c)), 'and not his look-alike as well')
const roomEnt = entities.find(e => e.id === 'trueprimepiecetwo:room' && !e.removed)
check(roomEnt != null, '(its room entity is out)')
a1.x = f.boss.x + 4; a1.z = f.boss.z; a1.y = f.boss.y; a2.x = f.boss.x - 12; a2.z = f.boss.z + 2; a2.y = f.boss.y
Math.random = () => 0.2; f.drunk = 0
let dA = a1.dmg + a2.dmg
ccast('shambles')
const sh = mmCalls.find(c => c.name === 'Shamblesskill')
check(sh && sh.look && (Math.abs(sh.look.x - a1.x) < 0.01 || Math.abs(sh.look.x - a2.x) < 0.01) && Math.abs(sh.look.y - (f.boss.y + 1.2)) < 3, 'Shambles: its own, aimed at your chest')
check(a1.dmg + a2.dmg > dA, 'and his cut still lands')
Math.random = () => 0.99
const moved = [['mes', 'MESSkill', 4], ['takt', 'Taktskill', 5], ['injection', 'Injectionshotskill', 9], ['counter', 'Countershockskill', 3], ['gamma', 'GammaSkill', 3]]
moved.forEach(([k, proc, d]) => {
  f.boss.x = f.c.x; f.boss.z = f.c.z
  f.room.until = f.t + 400; f.room.c = { x: f.boss.x, y: f.boss.y, z: f.boss.z }
  a1.x = f.boss.x + d; a1.z = f.boss.z; a1.y = f.boss.y; a2.x = f.boss.x + d; a2.z = f.boss.z; a2.y = f.boss.y
  f.mesHeld = null
  const n0 = mmCalls.length, c2 = cmds.length, d2 = a1.dmg + a2.dmg
  ccast(k)
  check(mmCalls.slice(n0).some(c => c.name === proc), k + ': True Prime Piece\'s own ' + proc)
  check(a1.dmg + a2.dmg > d2, k + ': and his blow still lands')
  check(!cmds.slice(c2).some(c => /^photon fx photon:(mesfx|groundcrack|sterben|countershock|gammaknife) /.test(c)), k + ': without his look-alike of it as well')
})
check(f.boss.hand && f.boss.hand.id === 'trueprimepiecetwo:kikoku', 'Injection Shot: its Kikoku in his hand (its sword moves need one)')
check(errors.length === 0, 'no errors in the real Ope Ope moves: ' + errors.slice(0, 3).join(' | '))
f.room.until = f.t
tick(); tick()
check(roomEnt.removed, 'when his ROOM ends, True Prime Piece\'s ROOM closes')
realMoves = false
// the closer to the bottom of the bottle, the harder and faster - gentler than Vihitor
f.boss.hp = f.max * 0.5
const fu50 = CT.fury(f)
f.boss.hp = f.max * 0.05
const fu5 = CT.fury(f)
f.boss.hp = f.max * 0.275
const fuMid = CT.fury(f)
check(fu50.dmg === 1 && fu50.cd === 1 && Math.abs(fu5.dmg - 1.2) < 1e-9 && Math.abs(fu5.cd - 0.75) < 1e-9, 'Last Call: x1 at half health, x1.2 harder and x0.75 cooldowns near death')
check(fuMid.dmg > 1.05 && fuMid.dmg < 1.15, 'halfway there: x' + fuMid.dmg.toFixed(2))
f.phase = 1; check(CT.fury(f).dmg === 1, 'not before Last Call'); f.phase = 2
Math.random = rnd
f.room = null
f.boss.hp = f.max * 0.3
// the fall
const ents0 = entities.length
f.boss.hp = 5
sure(f.boss, 100, a1)
tick(); tick(); tick()
check(CT.get() == null, 'beaten')
check(entities.slice(ents0).filter(e => e.loot).length >= 5 && xpGiven >= 1000, 'loot and experience: ' + entities.slice(ents0).filter(e => e.loot).length + ' stacks, ' + xpGiven + ' xp')
check(beaten.indexOf('drunken_captain') >= 0, 'Road Poneglyph II is freed')
check(server.persistentData.getCompound('stodd_drunken_captain').getCompound('cooldowns').getLong('minecraft:overworld|100|70|100') > gameTime, 'the keg goes on cooldown (proof of the win for the bars)')
check(cbar.players.size === 0 && cmds.some(c => /run stopsound @a\[.* music minecraft:music\.dragon$/.test(c)), 'the bar goes, and the music stops')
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
// a body taken away mid-fight (a despawn, another mod, his chunk): he comes back where he stood, with the health he had
const cdTag = () => server.persistentData.getCompound('stodd_drunken_captain').getCompound('cooldowns')
players.push(a1, a2)
// back on the deck (the 4.0 Ope Ope checks moved them round his ROOM)
a1.x = KEG.x + 8; a1.y = KEG.y; a1.z = KEG.z; a2.x = KEG.x + 12; a2.y = KEG.y; a2.z = KEG.z + 3
cdTag().putLong('minecraft:overworld|100|70|100', 0)
a1.held = Held('stodd:rum')
click(a1, KEG, 'stodd:captains_keg')
f = CT.get()
for (let i = 0; i < CT.INTRO + 5; i++) tick()
f.boss.hp = 900
tick()
const gone = f.boss
gone.discard()
tick(); tick()
check(CT.get() === f && f.boss !== gone && !f.boss.removed && Math.abs(f.boss.hp - 900) < 1 && f.reforms === 1 && f.boss.pd.getString('stodd_boss_id') === 'stodd:drunken_captain', 'taken out of his fight, he comes back with the health he had')
check(f.bar === cbar || (f.bar && f.bar.players.size > 0), 'and his bar stays')
// a death the event never reported still ends the fight as a win
f.boss.hp = 0
for (let i = 0; i < 12; i++) tick()
check(CT.get() == null && beaten.filter(b => b === 'drunken_captain').length === 2, 'a death without its event still ends the fight as a win')
// "intro": false - straight into the fight, his title card and bar all the same
cdTag().putLong('minecraft:overworld|100|70|100', 0)
CT.cfg.intro = false
a1.held = Held('stodd:rum')
cmd0 = cmds.length
click(a1, KEG, 'stodd:captains_keg')
f = CT.get()
check(f && f.intro == null && !f.boss.noAi && !f.boss.inv && cmds.slice(cmd0).some(c => /title Luffy title .*THE DRUNKEN CAPTAIN/.test(c)) && f.bar && f.bar.progress === 1, 'with "intro": false he wakes straight into the fight')
CT.end(f, false)
CT.cfg.intro = true
check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
players.length = 0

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
if (!g) { console.log(checks + ' checks, ' + fails + ' failed (no fight to go on with)'); process.exit(1) }
check(g.boss.pd.getString('stodd_boss_id') === 'stodd:ruined_sorcerer', 'his boss id')
// his entrance
check(g.intro === 0 && g.boss.noAi && g.boss.inv && g.boss.y === COFFIN.y - 4 && !g.boss.nameVisible && g.boss.noGravity, 'his entrance: he waits under the floor, out of sight (no AI, untouchable, no name showing)')
const sbar = g.bar
check(sbar && sbar.progress === 0 && /300|150,000,000/.test(sbar.name.text) && sbar.darken, 'his bar, with the bounty, darkening the sky: ' + (sbar && sbar.name.text))
check(b1.fx['minecraft:darkness'] != null, 'the castle goes dark')
let sPoses = new Set(), sc0 = cmds.length, onCoffin = false, bolt = null, sMid = -1
for (let i = 0; i < ST.INTRO + 2 && g.intro != null; i++) {
  tick(); sPoses.add(g.boss.pose)
  if (g.intro === 41) { onCoffin = Math.abs(g.boss.y - (COFFIN.y + 1)) < 0.01 && g.boss.nameVisible; bolt = entities.find(e => e.bolt) }
  if (g.intro === 60) sMid = sbar.progress
}
const sIntro = cmds.slice(sc0)
check(errors.length === 0, 'no errors in his entrance: ' + errors.slice(0, 3).join(' | '))
check(sIntro.some(c => /particle minecraft:soul_fire_flame/.test(c)) && sIntro.some(c => /entity\.warden\.heartbeat/.test(c)), 'soul fire runs from the wards into the coffin, a heartbeat quickens')
check(onCoffin && bolt && bolt.visualOnly, 'the coffin bursts under a bolt of lightning (one that only shows) and he rises out of it')
check(['EMERGING', 'ROARING'].every(p => sPoses.has(p)) && sMid > 0.3 && sMid < 0.8, 'he rises, then channels (' + [...sPoses].join(', ') + '); the bar fills (' + sMid.toFixed(2) + ')')
check(sIntro.some(c => /title Yuta title .*THE RUINED SORCERER/.test(c)) && sIntro.some(c => /title Yuta subtitle .*Road Poneglyph I\b.*150,000,000/.test(c)), 'his title card, with the bounty')
check(sIntro.some(c => /playsound minecraft:music\.nether\.soul_sand_valley music/.test(c)), 'his music')
check(g.intro == null && !g.boss.noAi && !g.boss.inv && !g.boss.noGravity && Math.abs(g.boss.z - (COFFIN.z + 2)) < 0.01 && g.boss.y === COFFIN.y, 'then the fight: on his feet before the coffin, his AI on')
check(sbar.players.has('Yuta') && sbar.players.has('Maki'), 'his bar for both fighters')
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
// ---------------------------------------------------------------- 4.0: Yuta's technique, his domain, the Doku Doku no Mi
const b2at = { x: b2.x, y: b2.y, z: b2.z }
b2.x = g.boss.x + 60; b2.z = g.boss.z + 60      // Maki stands back: these checks are about Yuta
check(['ice', 'strike', 'rika', 'purelove', 'domain', 'judgement'].every(k => ST.MOVES[k]), 'his 4.0 moves: ' + Object.keys(ST.MOVES).join(', '))
g.boss.hp = g.max * 0.4
b1.x = g.boss.x + 4; b1.z = g.boss.z; b1.y = g.boss.y
let e1 = b1.dmg
cast('ice')
check(b1.dmg > e1 && errors.length === 0, 'without Jujutsu Craft: his own Thin Ice Breaker')
e1 = b1.dmg
let c1 = cmds.length
cast('judgement')
check(b1.dmg > e1 && b1.fx['trueprimepiecetwo:dokupoisoned'] != null, 'VENOM DEMON: HELL\'S JUDGEMENT - and True Prime Piece\'s Doku poison on you')
check(cmds.slice(c1).some(c => /photon:venomdemon/.test(c)) && cmds.slice(c1).some(c => /trueprimepiecetwo:venomdemonroar/.test(c)), 'with its own Venom Demon effect and roar')
// 4.0.5: the Doku Doku no Mi's own moves, as a player with the fruit uses them
realMoves = true
mmCalls.length = 0
;[['hydra', 'Venomskill4'], ['chloro', 'Venomskill2'], ['judgement', 'Venomskill5']].forEach(([k, proc]) => {
  b1.x = g.boss.x + 5; b1.z = g.boss.z; b1.y = g.boss.y
  const n0 = mmCalls.length, d1 = b1.dmg, c3 = cmds.length
  cast(k)
  const c = mmCalls.slice(n0).find(x => x.name === proc)
  check(c && c.look && Math.abs(c.look.x - b1.x) < 0.01, k + ': True Prime Piece\'s own ' + proc + ', aimed at you')
  check(b1.dmg > d1, k + ': and his blow still lands')
  check(k !== 'judgement' || !cmds.slice(c3).some(x => /photon:venomdemon /.test(x)), k + ': without his look-alike as well')
})
check(g.boss.passengers.length && g.boss.passengers.every(p => p.noAi), 'the Venom Hydra on his back does not steer him')
check(errors.length === 0, 'no errors in the real Doku Doku moves: ' + errors.slice(0, 3).join(' | '))
realMoves = false
g.dom = null
cast('domain')
check(g.dom && !g.dom.jjk && ST.domainUp(g), 'DOMAIN EXPANSION: Authentic Mutual Love (his own drawing without Jujutsu Craft)')
const de = domainFns.length ? domainFns[0](b1, 40) : []
check(de.length === 1 && de[0].name === 'Authentic Mutual Love' && de[0].level === 12 && de[0].active(), 'his domain is a domain to Conqueror\'s Haki (level 12)')
e1 = b1.dmg
for (let i = 0; i < 75; i++) tick()
check(b1.dmg > e1, 'its sure hit lands')
de[0].cancel()
check(!ST.domainUp(g) && !de[0].active(), 'Conqueror\'s Haki shatters it')
// with Jujutsu Craft: a cast is the mod's own (its effect, skill 507); nothing comes out -> his own version
jjkPresent = true
BP.jjk.reset()
g.move = null; g.gap = 0; g.lock = 0; g.cd.ice = 0
b1.x = g.boss.x + 4; b1.z = g.boss.z
let mi = { k: 'ice', t: 0 }
ST.MOVES.ice.start(g, mi); g.move = mi
check(mi.jjk === true && g.boss.pd.getDouble('skill') === 507 && g.boss.fx['jujutsucraft:cursed_technique'] != null, 'with Jujutsu Craft: Thin Ice Breaker is its own technique (skill 507)')
for (let i = 0; i < 45 && g.move === mi; i++) tick()
check(mi.jjk === false, 'nothing came out: his own Thin Ice Breaker instead')
// a technique that does come out: its crack catches you and takes his hit
g.move = null; g.lock = 0; g.cd.ice = 0
mi = { k: 'ice', t: 0 }
ST.MOVES.ice.start(g, mi); g.move = mi
const crack = Body('jujutsucraft:entity_crack'); crack.x = b1.x; crack.y = b1.y + 1; crack.z = b1.z; crack.pd.putString('OWNER_UUID', g.boss.getStringUUID()); entities.push(crack)
e1 = b1.dmg
for (let i = 0; i < 6; i++) tick()
check(b1.dmg > e1 && mi.jjk === true, 'Jujutsu Craft\'s crack catches you, and takes his hit')
crack.discard(); g.boss.fx = {}; g.boss.pd.putDouble('skill', 0); g.move = null
// his domain as Jujutsu Craft's own (520); its barrier goes up
g.dom = null; g.cd.domain = 0; g.lock = 0
const md = { k: 'domain', t: 0 }
ST.MOVES.domain.start(g, md); g.move = md
check(md.jj === true && g.boss.pd.getDouble('skill') === 520, 'Authentic Mutual Love as Jujutsu Craft\'s own domain (skill 520)')
check(g.boss.pd.getDouble('skill_domain') === 0 && g.boss.pd.getBoolean('Failed') === false, 'a clean domain: skill_domain cleared, so Jujutsu Craft sets it from select (5)')
// 4.0.6: Jujutsu Craft's barrier takes about 65 ticks to rise - he must not give up on it, nor stop it, meanwhile
for (let i = 0; i < 68; i++) tick()
check(g.dom && g.dom.jjk && !g.dom.opened && g.boss.pd.getDouble('skill') === 520 && g.boss.fx['jujutsucraft:cursed_technique'] != null, 'while its barrier rises (~65 ticks) the cast runs on: ' + g.boss.pd.getDouble('skill'))
g.boss.pd.putDouble('skill', 0)
g.boss.fx['jujutsucraft:domain_expansion'] = { id: 'jujutsucraft:domain_expansion' }
for (let i = 0; i < 110; i++) tick()
check(g.dom && g.dom.jjk && g.dom.opened && ST.domainUp(g), 'its barrier stands: his domain is Jujutsu Craft\'s')
for (let i = 0; i < 200; i++) tick()
check(g.dom && g.dom.jjk && ST.domainUp(g), 'and it stays up (domainTicks from when it stood, not from the cast)')
ST.domainShatter(g)
check(g.boss.fx['jujutsucraft:domain_expansion'] == null && !ST.domainUp(g), 'shattered: Jujutsu Craft\'s domain is closed on him')
jjkPresent = false
BP.jjk.reset()
g.dom = null; g.move = null; g.boss.fx = {}
check(errors.length === 0, 'no errors in his 4.0 moves: ' + errors.slice(0, 3).join(' | '))
b2.x = b2at.x; b2.y = b2at.y; b2.z = b2at.z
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
check(sbar.players.size === 0 && cmds.some(c => /run stopsound @a\[.* music minecraft:music\.nether\.soul_sand_valley$/.test(c)), 'his bar goes, and the music stops')
// strays from an older version at the castle (a Sorcerer the coffin raised into no fight) are cleared when a player comes near
const strayS = Body('stodd:ruined_sorcerer'); strayS.pd.putBoolean('stodd_ruined_sorcerer', true); strayS.x = COFFIN.x + 0.5; strayS.y = COFFIN.y; strayS.z = COFFIN.z + 2; strayS.hp = 1000; entities.push(strayS)
for (let i = 0; i < 201; i++) tick()
check(strayS.removed, 'a stray Sorcerer at the castle is cleared')
check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
