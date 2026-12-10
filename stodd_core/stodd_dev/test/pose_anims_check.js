// 4.0.5: every animation the bosses' pose maps name (stodd_startup.js) is in that model's animation file, and the
// moves copied from Jujutsu Craft / True Prime Piece (jjc_*, tpp_*) only move bones the model has.
// node pose_anims_check.js <tree>
const fs = require('fs'), path = require('path'), vm = require('vm')
const tree = process.argv[2]
const src = fs.readFileSync(path.join(tree, 'embedded/kubejs/startup_scripts/stodd_startup.js'), 'utf8')
// only the pose maps are read: each "let STODD_..._POSES = { ... }" up to its closing brace at the start of a line
const P = {}
for (const m of src.matchAll(/^let (STODD_\w+_POSES) = (\{[\s\S]*?\n\})/gm)) P[m[1]] = vm.runInNewContext('(' + m[2] + ')')
const uses = [
  ['vihitor', P.STODD_VIHITOR_POSES], ['ryomengyo', P.STODD_RYOMENGYO_POSES], ['ryujin', P.STODD_RYUJIN_POSES],
  ['ryujin_hybrid', P.STODD_RYUJIN_POSES], ['ryujin_dragon', P.STODD_RYUJIN_DRAGON_POSES],
  ['drunken_captain', P.STODD_GUARD_POSES.drunken_captain], ['ruined_sorcerer', P.STODD_GUARD_POSES.ruined_sorcerer],
  ['ruined_bride', P.STODD_GUARD_POSES.ruined_bride]
]
let fails = 0, n = 0, imported = 0
for (const [model, poses] of uses) {
  const anims = JSON.parse(fs.readFileSync(path.join(tree, 'assets/stodd/animations/entity', model + '.animation.json'), 'utf8')).animations
  const geo = JSON.parse(fs.readFileSync(path.join(tree, 'assets/stodd/geo/entity', model + '.geo.json'), 'utf8'))['minecraft:geometry'][0]
  const bones = new Set(geo.bones.map(b => b.name))
  for (const pose in poses) {
    n++
    const name = poses[pose][0]
    if (!anims[name]) { fails++; console.log('FAIL ' + model + ' ' + pose + ': no animation "' + name + '"') }
  }
  for (const name in anims) {
    if (!/^(jjc|tpp)_/.test(name)) continue
    imported++
    for (const b in anims[name].bones) if (!bones.has(b)) { fails++; console.log('FAIL ' + model + ' ' + name + ': no bone ' + b) }
  }
}
console.log(fails ? fails + ' failed' : n + ' poses on 8 models have their animations; ' + imported + ' imported moves move only bones the models have')
process.exit(fails ? 1 : 0)
