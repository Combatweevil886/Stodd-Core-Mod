// Runs the STODD config scripts (00_config.js, 01_content.js, 02_rules.js) outside the game, with no Java side.
// usage: node load_cfg.js <server_scripts/stodd dir> [contentJsonFile]  -> prints the final cfg as JSON
const fs = require('fs'), path = require('path'), vm = require('vm')
const dir = process.argv[2]
const contentFile = process.argv[3]
const ctx = { console: { info(){}, warn: (...a) => process.stderr.write('WARN ' + a.join(' ') + '\n'), error: (...a) => process.stderr.write('ERR ' + a.join(' ') + '\n'), log(){} } }
ctx.global = ctx
ctx.Java = { loadClass(n) {
  if (contentFile && n === 'stodd.core.content.Content') {
    const txt = fs.readFileSync(contentFile, 'utf8')
    return { scriptJson: () => txt, version: () => 1, problems: () => '[]', dir: () => 'config/stodd/content' }
  }
  throw new Error('no class ' + n)
} }
vm.createContext(ctx)
for (const f of ['00_config.js', '01_content.js', '02_rules.js']) {
  const p = path.join(dir, f)
  if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f })
}
function ser(v) {
  return JSON.stringify(v, (k, x) => x instanceof RegExp || (x && x.constructor && x.constructor.name === 'RegExp') ? { $re: x.source, i: x.ignoreCase } : x, 1)
}
const out = { cfg: ctx.global.stodd.cfg, world: ctx.global.stoddWorldRules ? ctx.global.stoddWorldRules(ctx.global.stodd.cfg) : null, titleDefaults: ctx.global.stoddBossTitleDefaults }
process.stdout.write(ser(out))
