// A small mock game for 30_combat.js's max hit, 32_bounty.js and 80_crews.js (bounty_mock.js, crews_mock.js).
// Players and mobs, NBT-like tags, a command tree that can be walked, scheduled tasks run on demand.
const fs = require('fs'), path = require('path'), vm = require('vm')
module.exports = function (dir, cfg, files) {
  const H = { fails: 0, checks: 0, errors: [], cmds: [], handlers: {}, roots: {}, said: [] }
  H.check = (ok, what) => { H.checks++; if (!ok) { H.fails++; console.log('FAIL ' + what) } }
  const on = name => fn => { (H.handlers[name] = H.handlers[name] || []).push(fn) }
  H.fire = (name, ev) => (H.handlers[name] || []).forEach(h => h(ev))
  // text: keeps the words so a test can read a message
  function txt(...a) {
    const t = { text: a.join(''), append(x) { this.text += (x && x.text != null ? x.text : String(x)); return this },
      color() { return this }, bold() { return this }, clickRunCommand() { return this }, hover() { return this }, getString() { return this.text } }
    return t
  }
  const T = new Proxy({ of: txt }, { get: (o, k) => o[k] || txt })
  function Tag() { this.m = {} }
  Object.assign(Tag.prototype, {
    contains(k) { return k in this.m }, put(k, v) { this.m[k] = v }, get(k) { return this.m[k] }, getCompound(k) { return this.m[k] || new Tag() }, remove(k) { delete this.m[k] },
    putString(k, v) { this.m[k] = String(v) }, getString(k) { return k in this.m ? String(this.m[k]) : '' }, putInt(k, v) { this.m[k] = v | 0 }, getInt(k) { return this.m[k] | 0 },
    putBoolean(k, v) { this.m[k] = !!v }, getBoolean(k) { return !!this.m[k] }, putLong(k, v) { if (typeof v !== 'number' || !isFinite(v)) throw new Error('putLong(' + v + ')'); this.m[k] = Math.floor(v) },
    getLong(k) { return this.m[k] || 0 }, putDouble(k, v) { this.m[k] = v }, getDouble(k) { return this.m[k] || 0 },
    getAllKeys() { const ks = Object.keys(this.m); return { toArray: () => ks, forEach: f => ks.forEach(f) } },
    getTagType(k) { const v = this.m[k]; return v instanceof Tag ? 10 : typeof v === 'boolean' ? 1 : typeof v === 'number' ? 6 : 8 }
  })
  H.Tag = Tag
  let time = 1000
  H.sched = []
  const players = [], all = []
  const server = { persistentData: new Tag(), scheduleInTicks(n, fn) { H.sched.push(fn) }, tell(m) { H.said.push(m && m.text) },
    getPlayerList: () => ({ getPlayer: u => players.find(p => p.uuid === String(u)) || null, getPlayers: () => players.filter(p => p.online), getPlayerByName: n => players.find(p => p.username === n) || null }) }
  const level = { getGameTime: () => time, getPlayers: () => players.filter(p => p.online), getServer: () => server, getEntities: () => all }
  H.server = server; H.level = level; H.all = all; H.players = players
  H.runSched = () => { for (let i = 0; i < 10 && H.sched.length; i++) H.sched.splice(0).forEach(fn => fn()) }
  H.tick = n => { for (let i = 0; i < n; i++) { time++; H.fire('tick', { server }) } }
  let ids = 0
  H.Mob = function (type, x, z, hp, boss) {
    const m = { id: ++ids, type, x, y: 70, z, hp, max: hp, pd: new Tag(), removed: false, boss: !!boss, isPlayer: () => false, isLiving: () => true,
      isAlive() { return !this.removed && this.hp > 0 }, getX() { return this.x }, getY() { return this.y }, getZ() { return this.z },
      getPersistentData() { return this.pd }, getMaxHealth() { return this.max }, getHealth() { return this.hp }, get level() { return level }, getServer: () => server,
      isRemoved() { return this.removed }, getRemovalReason() { return this.reason || null }, getKillCredit: () => null, getUuid() { return 'mob-' + this.id }, getOwner() { return this.owner || null } }
    all.push(m)
    return m
  }
  H.Player = function (name, lvl, x, z) {
    const p = { username: name, uuid: name + '-uuid', lvl, x, y: 70, z, hp: 40, max: 40, pd: new Tag(), caps: new Tag(), msg: [], online: true,
      isPlayer: () => true, isLiving: () => true, isAlive() { return this.hp > 0 }, isSpectator: () => false, isCreative: () => false,
      getX() { return this.x }, getY() { return this.y }, getZ() { return this.z }, getPersistentData() { return this.pd }, getMaxHealth() { return this.max }, getHealth() { return this.hp },
      tell(m) { this.msg.push(m && m.text) }, setStatusMessage(m) { this.msg.push(m && m.text) }, get level() { return level }, server, getUuid() { return this.uuid }, getTeam: () => null,
      getNbt() { const t = new Tag(); t.put('ForgeCaps', this.caps); return t } }
    players.push(p); all.push(p)
    return p
  }
  H.last = p => p.msg[p.msg.length - 1] || ''
  // commands: a builder that keeps the tree
  function node(name, arg) {
    return { name, arg, kids: [], exec: null, then(k) { this.kids.push(k); return this }, executes(f) { this.exec = f; return this }, suggests() { return this }, requires() { return this } }
  }
  const Commands = { literal: n => node(n, false), argument: (n, t) => node(n, true) }
  const argOf = (ctx, n) => ctx.args[n]
  const ArgType = { integer: () => 'int', word: () => 'word', greedyString: () => 'greedy', string: () => 'str', longArg: () => 'long', getInteger: argOf, getString: argOf, getLong: argOf }
  // runs "/crew invite Bob" as player p (arguments: the rest of the words; a 'player' argument looks the player up)
  H.command = (p, line) => {
    const words = line.replace(/^\//, '').split(' ')
    const out = []
    const source = { getPlayerOrException: () => p, sendSystemMessage: m => out.push(m && m.text), getServer: () => server }
    let cur = { kids: H.rootList }, args = {}, i = 0
    while (i < words.length) {
      const w = words[i]
      let next = cur.kids.find(k => !k.arg && k.name === w)
      if (next) { cur = next; i++; continue }
      next = cur.kids.find(k => k.arg)
      if (!next) throw new Error('no command ' + line)
      if (next.name === 'player') { args.player = players.find(q => q.username === w) || null; i++ }
      else if (/(name|crew|message|title)/.test(next.name)) { args[next.name] = words.slice(i).join(' '); i = words.length }
      else { args[next.name] = /^[0-9]+$/.test(w) ? Number(w) : w; i++ }
      cur = next
    }
    if (!cur.exec) throw new Error('no executes for ' + line)
    const r = cur.exec({ source, args })
    H.out = out
    return r
  }
  H.rootList = []
  const S = {
    ready: true, cfg, J: { CompoundTag: Tag, UUID: { fromString: s => s } },
    run: (s, c) => H.cmds.push(c), log: m => { H.errors.push(m); console.log('LOG ' + m) },
    uuidOf: e => e.uuid || e.getUuid(), getOrigin: p => p.origin || 'human', getLevel: p => p.lvl, data: p => { if (!p.pd.contains('stodd')) p.pd.put('stodd', new Tag()); return p.pd.getCompound('stodd') },
    attacker: src => src ? src.attacker || null : null, directAttacker: src => src ? src.direct || null : null,
    responsiblePlayer: src => {
      if (!src || !src.attacker) return null
      if (src.attacker.isPlayer()) return src.attacker
      const o = src.attacker.getOwner && src.attacker.getOwner()
      return o && o.isPlayer && o.isPlayer() ? o : null
    },
    isBoss: e => !!e.boss || e.getPersistentData().contains('stodd_boss_id'), typeId: e => e.type, typeObj: e => ({ getDescription: () => ({ getString: () => e.type }) }),
    maxLevelOf: () => 20, rand: Math.random
  }
  H.S = S
  const ctx = {
    console: { info() { }, warn: m => console.log('WARN ' + m), error: m => { H.errors.push(m); console.log('ERR ' + m) }, log() { } },
    Text: T, Date, Math, JSON,
    Java: { loadClass(n) {
      if (/(IntegerArgumentType|StringArgumentType|LongArgumentType)$/.test(n)) return ArgType
      if (n.endsWith('Component$Serializer')) return null
      throw new Error('no ' + n)
    } },
    ServerEvents: { tick: on('tick'), commandRegistry: on('cmd'), loaded: on('loaded') }, EntityEvents: { death: on('death'), hurt: on('hurt'), spawned: on('spawned') },
    PlayerEvents: { tick: on('ptick'), loggedIn: on('login'), loggedOut: on('logout'), respawned: on('respawn'), advancement: on('adv') }
  }
  ctx.global = ctx
  ctx.global.stodd = S
  vm.createContext(ctx)
  H.ctx = ctx
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f })
  const PLAYER = { create: () => 'player', getResult: (c, n) => c.args[n] }
  H.fire('cmd', { commands: Commands, arguments: { PLAYER }, register: n => H.rootList.push(n) })
  H.fire('loaded', { server })
  H.done = () => { console.log(H.checks + ' checks, ' + H.fails + ' failed'); process.exit(H.fails ? 1 : 0) }
  return H
}
