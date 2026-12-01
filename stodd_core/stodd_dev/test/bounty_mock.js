// Mock run of 32_bounty.js (4.0: the level bounty, the milestones, boss titles and the numbered /titles, a boss in several
// forms paying once) and 30_combat.js's 800 max hit.
// usage: node bounty_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const dir = process.argv[2]
const cfg = JSON.parse(require('fs').readFileSync(process.argv[3], 'utf8')).cfg
const H = require('./bounty_harness.js')(dir, cfg, ['30_combat.js', '32_bounty.js', '80_crews.js'])
const { check, S } = H
const B = cfg.bounty
check(B.levelBounty.low === 100000 && B.levelBounty.high === 10000000 && B.levelBounty.lowUpTo === 10, 'the level bounty: level x 100,000 to 10, x 10,000,000 from 11')
check(cfg.maxHit === 800, 'maxHit 800 by default')
const bounty = p => S.data(p).getLong('bounty')

// ---- levelling up
const a = H.Player('Ann', 1, 0, 0)
H.tick(80)
check(bounty(a) === 0, 'level 1: nothing yet')
a.lvl = 3; H.tick(80)
check(bounty(a) === 500000, 'levels 2 and 3: 200,000 + 300,000 = ' + bounty(a))
a.lvl = 2; H.tick(80); a.lvl = 3; H.tick(80)
check(bounty(a) === 500000, 'a level lost and gained again pays nothing')
a.lvl = 10; H.tick(80)
check(bounty(a) === 5400000, 'up to 10: (2+..+10) x 100,000 = 5,400,000: ' + bounty(a))
a.lvl = 11; H.tick(80)
check(bounty(a) === 115400000, 'level 11: + 110,000,000 = ' + bounty(a))
check(S.levelBountyOf(20) === 200000000 && S.levelBountyOf(10) === 1000000, 'level 20 = 200,000,000, level 10 = 1,000,000')
// a player already at 12 when 4.0 comes: paid once for every level (retroactive), rounded like a poster
const old = H.Player('Old', 12, 100, 0)
H.tick(80)
check(bounty(old) === 235000000, 'retroactive: levels 2-12 = 5.4M + 230M, rounded to 235,000,000: ' + bounty(old))

// ---- milestones: True Prime Piece's own player data
const f = H.Player('Fru', 1, 200, 0)
const tpp = new H.Tag()
tpp.putString('devilfruit', '""'); tpp.putString('move1', '""'); tpp.putBoolean('busounlocked', true); tpp.putString('move2', 'Gomu Gomu Pistol')
f.caps.put('trueprimepiecetwo:player_variables', tpp)
H.tick(200)
check(bounty(f) === 0, 'first look: Haki and moves already held are only remembered: ' + bounty(f))
tpp.putString('devilfruit', 'Ope')
H.tick(200)
check(bounty(f) === 30000000 && /Devil Fruit eaten: Ope no Mi/.test(f.msg.join('|')), 'eating a fruit: +30,000,000 (' + bounty(f) + ')')
tpp.putBoolean('kenunlocked', true); tpp.putString('move1', 'Room')
H.tick(200)
check(bounty(f) === 45000000, "Observation Haki + a new move 'Room': +10M +5M = " + bounty(f))
tpp.putString('move1', '""'); tpp.putString('move3', 'Room')
H.tick(200)
check(bounty(f) === 45000000, 'the same move in another slot pays nothing')
// a cursed technique, an implant
S.jjcTechnique = p => p === f ? 3 : 0
S.chromeData = p => p === f ? { installed_body_slots: { eyes: 'project_edgerunner:basic_kiroshi_optics', arms: '' } } : null
H.tick(200)
check(bounty(f) === 67000000, 'a technique (+20M) and an implant (+2M): ' + bounty(f))
H.tick(400)
check(bounty(f) === 67000000, 'each once')
// advancements: Jujutsu Craft's skills and masteries, True Prime Piece's Geppo; others pay nothing
const adv = (p, id) => H.fire('adv', { player: p, advancement: { id: () => id, getTitle: () => ({ getString: () => 'advancements.x.title' }) } })
const g = H.Player('Gojo', 1, 300, 0)
H.tick(200)
adv(g, 'jujutsucraft:skill_cursed_technique_lapse_blue')
check(bounty(g) === 5000000 && /Cursed Technique Lapse Blue/.test(g.msg.join('|')), 'JJK skill advancement: +5M (' + bounty(g) + ')')
adv(g, 'jujutsucraft:skill_cursed_technique_lapse_blue')
adv(g, 'jujutsucraft:battle_satoru_gojo'); adv(g, 'minecraft:story/mine_stone'); adv(g, 'trueprimepiecetwo:strengthlevel_3')
check(bounty(g) === 5000000, 'the same once; battles, vanilla and stat levels nothing')
adv(g, 'jujutsucraft:mastery_domain_expansion'); adv(g, 'trueprimepiecetwo:geppoadv_2')
check(bounty(g) === 15000000, 'Domain Expansion mastery and Geppo: +5M each = ' + bounty(g))

// ---- a boss: the title and its bounty for each fighter; /titles numbered
const k = H.Player('Kid', 5, 1000, 0)
const boss = H.Mob('cataclysm:ignis', 1003, 0, 3000, true)
H.fire('hurt', { entity: boss, source: { attacker: k, direct: k } })
boss.hp = 0
H.fire('death', { entity: boss, source: { attacker: k, direct: k } })
H.runSched()
check(S.data(k).getCompound('bTitles').contains('cataclysm:ignis') && S.getTitle(k) !== '' && bounty(k) > 0, 'a boss kill: title "' + S.getTitle(k) + '" and bounty ' + bounty(k))
const boss2 = H.Mob('bosses_of_mass_destruction:lich', 1004, 0, 1000, true)
boss2.hp = 0
H.fire('death', { entity: boss2, source: { attacker: k, direct: k } })
H.runSched()
check(S.earnedTitles(k).length === 2, 'two titles earned')
H.command(k, 'titles')
check(H.out.some(l => /^1\. /.test(l)) && H.out.some(l => /^2\. /.test(l)), '/titles lists them numbered: ' + H.out.slice(1, 3).join(' / '))
const second = S.earnedTitles(k)[1].title
H.command(k, 'titles 2')
check(S.getTitle(k) === second, '/titles 2 shows the second: ' + S.getTitle(k))
H.command(k, 'titles 9')
check(S.getTitle(k) === second && /no title number 9/.test(H.out.join('|')), '/titles 9: no such title, nothing changes')
H.command(k, 'titles auto')
check(S.getTitle(k) === S.earnedTitles(k)[0].title, '/titles auto: the strongest again')
// a boss with a fixed bounty (a guardian) pays it, through any failure of the message
// Ryujin-like: one boss, three bodies: a body that falls while the next form takes over pays nothing; the last one pays once
const r = H.Player('Ryu', 15, 2000, 0)
const body1 = H.Mob('stodd:ryujin', 2002, 0, 3000)
body1.pd.putString('stodd_boss_id', 'stodd:ryujin'); body1.pd.putString('stodd_bname', 'Sovereign')
const body2 = H.Mob('stodd:ryujin_hybrid', 2002, 0, 3000)
body2.pd.putString('stodd_boss_id', 'stodd:ryujin'); body2.pd.putString('stodd_bname', 'Hybrid')
H.fire('hurt', { entity: body1, source: { attacker: r, direct: r } })
body1.hp = 0
H.fire('death', { entity: body1, source: { attacker: r, direct: r } })
H.runSched()
check(bounty(r) === 0 && !S.data(r).contains('bTitles'), 'a form that gives way to the next pays nothing')
body2.hp = 0
H.fire('death', { entity: body2, source: { attacker: r, direct: r } })
H.runSched()
check(bounty(r) > 0 && S.data(r).getCompound('bKills').getInt('stodd:ryujin') === 1, 'the last form pays, once: ' + bounty(r))
// a fight script's own victory (S.roadGuardianBeaten) pays a body whose death this file never saw
const cap = H.Player('Cap', 10, 3000, 0)
const captain = H.Mob('stodd:drunken_captain', 3002, 0, 2000)
captain.pd.putString('stodd_boss_id', 'stodd:drunken_captain'); captain.pd.putString('stodd_boss_name', 'The Drunken Captain')
H.fire('hurt', { entity: captain, source: { attacker: cap, direct: cap } })
let freed = 0
S.roadGuardianBeaten = () => { freed++; return true }
H.tick(120)
captain.removed = true; captain.reason = 'DISCARDED'
S.roadGuardianBeaten(H.server, 'drunken_captain', { boss: captain })
H.runSched()
check(freed === 1 && bounty(cap) > 0 && S.data(cap).getCompound('bTitles').contains('stodd:drunken_captain'), "the guardian's victory pays its title and bounty: " + bounty(cap))
const capB = bounty(cap)
H.fire('death', { entity: captain, source: { attacker: cap } }); H.runSched(); H.tick(60)
check(bounty(cap) === capB, '...once')

// ---- the max hit (30_combat.js, Forge's LivingDamageEvent)
function dmg(amount, msgId) {
  const victim = H.Mob('minecraft:zombie', 0, 0, 5000)
  const ev = { a: amount, getEntity: () => victim, getAmount() { return this.a }, setAmount(x) { this.a = x }, getSource: () => ({ getMsgId: () => msgId || 'player', attacker: null }) }
  H.ctx.global.stoddDamage(ev)
  return ev.a
}
check(dmg(5000) === 800, 'a 5,000 blow lands as 800')
check(dmg(500) === 500, 'a 500 blow is untouched')
check(dmg(5000, 'genericKill') === 5000 && dmg(1e9, 'outOfWorld') === 1e9, '/kill and the void are not capped')
cfg.maxHit = 0
check(dmg(5000) === 5000, 'maxHit 0: no ceiling')
cfg.maxHit = 800
check(H.errors.length === 0, 'no errors: ' + H.errors.slice(0, 3).join(' | '))
H.done()
