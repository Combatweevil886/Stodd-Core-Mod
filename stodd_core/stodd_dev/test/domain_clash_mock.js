// Mock run of 25_domain_clash.js (no game), 3.13.1: Conqueror's Haki against every domain in the pack by one rule.
// A higher STODD level shatters a domain, the same level clashes (the one with the larger share of health left after
// clashTicks wins), a lower level breaks against it. Plain Jujutsu Craft domains (any creature with its domain_expansion
// effect; stodd_domain_level in persistent data first, then the boss level, then mobLevel) and domains a script registers
// (S.registerDomain: Ryomen-Gyo's shrine, Ryujin's void) - a script's entry for a creature replaces the plain JJK one.
// usage: node domain_clash_mock.js <server_scripts/stodd dir> <cfg.json>
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const cfg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).cfg
let checks = 0, fails = 0
function check(ok, what) { checks++; if (!ok) { fails++; console.log('FAIL ' + what) } }

const handlers = {}
const on = k => fn => { (handlers[k] = handlers[k] || []).push(fn) }
const T = new Proxy({}, { get: (o, k) => (x => mk(String(x))) })
function mk(s) { return { text: s, append(t) { return mk(this.text + (t && t.text != null ? t.text : String(t))) } } }
const errors = [], cmds = []
const entities = []
const world = {
  getEntitiesWithin: () => entities.filter(e => !e.removed),
  dimension: () => ({ location: () => 'minecraft:overworld' })
}
const server = { runCommandSilent: c => cmds.push(c), getPlayerList: () => ({ getPlayers: () => entities.filter(e => e.player && !e.removed) }) }
function Ent(id, x, z, o) {
  o = o || {}
  const pd = { i: Object.assign({}, o.pd || {}), getInt(k) { return this.i[k] | 0 } }
  return {
    id, player: !!o.player, lvl: o.level || 1, x, y: 70, z, hp: 100, max: 100, fx: Object.assign({}, o.fx || {}), removed: false, said: [],
    level: world, boundingBox: { inflate: () => ({}) }, getServer: () => server,
    isPlayer() { return this.player }, isLiving: () => true, isAlive() { return !this.removed && this.hp > 0 }, isRemoved() { return this.removed },
    getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, getHealth() { return this.hp }, getMaxHealth() { return this.max },
    hasEffect(e) { return !!this.fx[e] }, removeEffect(e) { delete this.fx[e] }, addEffect(i) { this.fx[i.id] = i },
    getPersistentData() { return pd }, getDisplayName() { return { getString: () => id } },
    tell(t) { this.said.push(t.text) }, setStatusMessage() { }
  }
}
const ctx = {
  console: { info() { }, warn: m => { errors.push('warn ' + m) }, error: m => errors.push(m), log() { } },
  Text: T, Platform: { isLoaded: () => false },
  ServerEvents: { tick: on('tick') }, PlayerEvents: { loggedOut: on('out') },
  Java: { loadClass(n) {
    if (n.endsWith('.BuiltInRegistries')) return {
      MOB_EFFECT: { containsKey: k => /^(trueprimepiecetwo:conqcooldown|jujutsucraft:domain_expansion|minecraft:)/.test(k.s), get: k => k.s },
      SOUND_EVENT: { containsKey: () => false } }
    if (n.endsWith('.MobEffectInstance')) return function (eff, t, amp) { this.id = eff; this.t = t; this.amp = amp }
    throw new Error('no ' + n)
  } }
}
ctx.global = ctx
const S = {
  ready: true, cfg: cfg,
  J: { ResourceLocation: function (ns, p) { this.s = ns + ':' + p } },
  uuidOf: e => e.id, getLevel: p => p.lvl, run: (s, c) => cmds.push(c), log: m => errors.push('log ' + m)
}
ctx.global.stodd = S
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(dir, '25_domain_clash.js'), 'utf8'), ctx, { filename: '25_domain_clash.js' })
const DE = 'jujutsucraft:domain_expansion', CQ = 'trueprimepiecetwo:conqcooldown'
const CLASH = Math.max(100, Math.round((cfg.domainClash || {}).clashTicks || 1200))
const tick = () => (handlers.tick || []).forEach(h => h({ server }))

check(typeof S.registerDomain === 'function' && typeof S.conquerorsBurst === 'function', 'the script loads (S.registerDomain, S.conquerorsBurst)')
// plain Jujutsu Craft domains
const cultist = Ent('cultist', 5, 0, { fx: { [DE]: true } })                                       // no level: mobLevel (10)
const elder = Ent('elder', -5, 0, { fx: { [DE]: true }, pd: { stodd_domain_level: 25 } })          // its own domain level
const brute = Ent('brute', 0, 6, { fx: { [DE]: true }, pd: { stodd_blvl: 12 } })                   // a boss of level 12
const far = Ent('far', 300, 0, { fx: { [DE]: true } })
const a = Ent('Ana', 0, 0, { player: true, level: 15 })
entities.push(cultist, elder, brute, far, a)
S.conquerorsBurst(a, null, 24)
check(!cultist.fx[DE], 'a level-15 Haki user shatters a plain mob\'s domain (mobLevel 10)')
check(!brute.fx[DE], 'and a level-12 boss\'s (its boss level)')
check(elder.fx[DE], 'stodd_domain_level (25) in its persistent data is its level: a level-15 user cannot break it')
check(far.fx[DE], 'a domain out of range is untouched')
// the player's own domain is never judged against them
a.fx[DE] = true
S.conquerorsBurst(a, null, 24)
check(a.fx[DE], 'your own domain is not shattered by your own Haki')
delete a.fx[DE]
// a domain a script registers, on a creature that also has Jujutsu Craft's effect (Ryujin's Unlimited Void)
const king = Ent('king', 0, -8, { fx: { [DE]: true }, pd: { stodd_blvl: 5 } })
entities.push(king)
const log = []
let open = true
;(S.registerDomain || (fn => S.domainSources.push(fn)))((user, range) => !open ? [] : [{
  e: king, level: 20, name: 'Unlimited Void',
  active: () => open,
  cancel: () => { log.push('cancel'); open = false },
  hold: (on, outcome) => log.push(on ? 'hold' : 'release ' + outcome)
}])
const b = Ent('Bo', 0, 2, { player: true, level: 20 })
entities.push(b)
const n = S.conquerorsBurst(b, null, 24)
check(log.join() === 'hold' && king.fx[DE], 'level 20 against his level-20 domain: a clash, judged by the script\'s entry alone (not as a level-5 plain domain): ' + log.join() + ', ' + n)
check(S.inDomainClash(king) && S.inDomainClash(b), 'both are in the clash')
b.hp = 90; king.hp = 40
for (let i = 0; i < CLASH; i++) tick()
check(log.join() === 'hold,cancel,release lost' && !open && !S.inDomainClash(king), 'the Haki user ends with more health: the domain is shattered: ' + log.join())
// again, and this time he keeps more of his health
open = true; log.length = 0
S.conquerorsBurst(b, null, 24)
b.hp = 30; king.hp = 80
for (let i = 0; i < CLASH; i++) tick()
check(log.join() === 'hold,release won' && open, 'the domain\'s user ends with more health: it holds: ' + log.join())
// higher and lower levels against the registered domain
log.length = 0
b.lvl = 19
S.conquerorsBurst(b, null, 24)
check(log.length === 0 && open, 'a lower level breaks against it')
b.lvl = 21
S.conquerorsBurst(b, null, 24)
check(log.join() === 'cancel' && !open, 'a higher level shatters it outright')
// True Prime Piece's Conqueror's: its cooldown effect appearing is the burst
open = true; log.length = 0; b.lvl = 21
tick(); tick()
b.fx[CQ] = true
tick(); tick()
check(log.join() === 'cancel', 'Conqueror\'s Haki let loose (True Prime Piece\'s cooldown appears) does the same')
check(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '))
console.log(checks + ' checks, ' + fails + ' failed')
process.exit(fails ? 1 : 0)
