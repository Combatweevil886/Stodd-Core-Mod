// Mock run of 80_crews.js (4.0) with 32_bounty.js: /crew create, invite, accept, deny, leave, kick, promote, transfer, list;
// the captain's title; no friendly fire (players, their projectiles, Jujutsu Craft techniques by OWNER_UUID); the bounty
// multipliers by place; /crew list ranked by combined bounty.
// usage: node crews_mock.js <server_scripts/stodd dir> <script config JSON from load_cfg.js>
const dir = process.argv[2]
const cfg = JSON.parse(require('fs').readFileSync(process.argv[3], 'utf8')).cfg
cfg.bounty.levelBounty = { enabled: false }
cfg.bounty.milestones = { enabled: false }
const H = require('./bounty_harness.js')(dir, cfg, ['32_bounty.js', '80_crews.js'])
const { check, S } = H
const setB = (p, n) => S.data(p).putLong('bounty', n)
const luffy = H.Player('Luffy', 10, 0, 0), zoro = H.Player('Zoro', 10, 1, 0), nami = H.Player('Nami', 10, 2, 0)
const usopp = H.Player('Usopp', 10, 3, 0), sanji = H.Player('Sanji', 10, 4, 0), chopper = H.Player('Chopper', 10, 5, 0), robin = H.Player('Robin', 10, 6, 0)
const law = H.Player('Law', 10, 50, 0), bepo = H.Player('Bepo', 10, 51, 0)

H.command(luffy, 'crew create Straw Hat')
check(S.crewOf(luffy) && S.crewOf(luffy).full === 'The Straw Hat Pirates', '/crew create Straw Hat: The Straw Hat Pirates')
check(S.getTitle(luffy) === 'Captain of the Straw Hat Pirates', "the captain's title: " + S.getTitle(luffy))
H.command(law, 'crew create the Heart Pirates')
check(S.crewOf(law).name === 'Heart', '"the Heart Pirates" is cleaned to Heart')
check(H.command(zoro, 'crew create straw hat') === 0, 'a taken name is refused')
// invite only
check(H.command(zoro, 'crew accept') === 0 && S.crewOf(zoro) == null, 'no invitation, no joining')
H.command(luffy, 'crew invite Zoro')
check(/invites you to join The Straw Hat Pirates/.test(H.last(zoro)) || zoro.msg.some(m => /invites you/.test(m)), 'Zoro is told')
H.command(zoro, 'crew accept')
check(S.crewOf(zoro) && S.crewOf(zoro).place === 1, 'Zoro joins as vice captain')
check(S.sameCrew(luffy, zoro) && !S.sameCrew(luffy, law), 'sameCrew')
H.command(luffy, 'crew invite Law')
check(/already sails with The Heart Pirates/.test(H.out.join('|')), 'a player of another crew cannot be invited')
for (const p of [nami, usopp, sanji, chopper, robin]) { H.command(zoro, 'crew invite ' + p.username); H.command(p, 'crew accept Straw Hat') }
check(S.crewOf(robin).place === 6, 'the vice captain can invite too; seven aboard')
H.command(law, 'crew invite Bepo'); H.command(bepo, 'crew deny')
check(S.crewOf(bepo) == null, '/crew deny')

// the multipliers
const m = [luffy, zoro, nami, usopp, sanji, chopper, robin].map(p => S.crewMultiplier(p))
check(JSON.stringify(m) === JSON.stringify([1.5, 1.25, 1.2, 1.15, 1.1, 1.05, 1]), 'x1.5, 1.25, 1.2, 1.15, 1.1, then 0.05 less: ' + m.join(', '))
check(S.crewMultiplierAt(20) === 1 && S.crewMultiplier(bepo) === 1, 'never below 1; no crew = 1')
// a boss paid with the multiplier
const boss = H.Mob('cataclysm:ignis', 3, 0, 1000, true)
boss.hp = 0
H.fire('death', { entity: boss, source: { attacker: luffy, direct: luffy } })
H.runSched()
check(S.data(luffy).getLong('bounty') === 150000000, 'the captain gains x1.5: 1,000 health x 100,000 = 100M -> ' + S.data(luffy).getLong('bounty'))
check(S.getTitle(luffy) === 'Captain of the Straw Hat Pirates', 'the boss title does not replace the captain title')

// friendly fire
function attacked(victim, src) { let c = false; H.ctx.global.stoddAttacked({ getEntity: () => victim, getSource: () => src, setCanceled(v) { c = v } }); return c }
check(attacked(zoro, { attacker: luffy, direct: luffy }), 'a crewmate cannot hit a crewmate')
const arrow = H.Mob('minecraft:arrow', 0, 0, 1); arrow.owner = nami
check(attacked(zoro, { attacker: arrow, direct: arrow }), "nor with a projectile they own")
const blue = H.Mob('jujutsucraft:blue', 0, 0, 1); blue.pd.putString('OWNER_UUID', luffy.uuid)
check(attacked(zoro, { attacker: blue, direct: blue }), 'nor with a Jujutsu Craft technique (OWNER_UUID)')
check(!attacked(law, { attacker: luffy, direct: luffy }), 'another crew can be hit')
check(!attacked(luffy, { attacker: luffy, direct: luffy }), 'yourself: the game decides')
check(!attacked(boss, { attacker: luffy, direct: luffy }), 'mobs and bosses: hit as ever')
cfg.crews.friendlyFire = true
check(!attacked(zoro, { attacker: luffy, direct: luffy }), 'friendlyFire = true lets it through')
cfg.crews.friendlyFire = false

// the list, ranked by combined bounty
setB(luffy, 2000000000); setB(zoro, 350000000); [nami, usopp, sanji, chopper, robin].forEach(p => setB(p, 0))
setB(law, 355000000)
H.command(bepo, 'crew create Goofy Goober'); setB(bepo, 186400000)
const lines = S.crewListLines(H.server)
check(lines[0] === 'The Straw Hat Pirates, 2.35 Billion, captain Luffy', lines[0])
check(lines[1] === 'The Heart Pirates, 355 Million, captain Law', lines[1])
check(lines[2] === 'The Goofy Goober Pirates, 186 Million, captain Bepo', lines[2])
H.command(usopp, 'crew list')
check(H.out.length === 4 && /1\. The Straw Hat Pirates, 2.35 Billion, captain Luffy/.test(H.out[1]), '/crew list shows them, highest first')
// an offline member's bounty still counts (the bounty board)
S.recordBounty(zoro); zoro.online = false
check(S.crewBounty(H.server, S.crewOf(luffy).id) === 2350000000, 'an offline member counts from the bounty board')
zoro.online = true

// promote, transfer, kick, leave
H.command(luffy, 'crew promote Robin')
check(S.crewOf(robin).place === 5, 'promote: one place up')
H.command(luffy, 'crew transfer Zoro')
check(S.crewOf(zoro).place === 0 && S.crewOf(luffy).place === 1 && S.getTitle(zoro) === 'Captain of the Straw Hat Pirates' && S.getTitle(luffy) !== 'Captain of the Straw Hat Pirates', 'transfer: Zoro captains, Luffy vice captain')
H.command(zoro, 'crew kick Usopp')
check(S.crewOf(usopp) == null && /kicked/.test(H.last(usopp)), 'kick')
check(H.command(nami, 'crew kick Sanji') === 0, 'only the captain kicks')
H.command(zoro, 'crew leave')
check(S.crewOf(luffy).place === 0 && S.getTitle(luffy) === 'Captain of the Straw Hat Pirates', 'the captain leaves: the vice captain takes over')
H.command(bepo, 'crew leave')
check(S.crewListLines(H.server).length === 2, 'the last one out disbands the crew')
// saved and loaded again
S.crewReset()
H.fire('loaded', { server: H.server })
check(S.crewOf(luffy) && S.crewOf(luffy).members.length === 5, 'kept in the server data: ' + (S.crewOf(luffy) && S.crewOf(luffy).members.join(',')))
check(H.errors.length === 0, 'no errors: ' + H.errors.slice(0, 3).join(' | '))
H.done()
