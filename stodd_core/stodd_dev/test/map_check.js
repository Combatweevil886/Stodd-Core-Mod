// The map's generator (map/gen.js) against the mod itself: node map_check.js <dump.jsonl> <weave|straight>
// <dump.jsonl>: test/MapDump output (one route per line). Every node, its island, type, lifted and sunk must match.
'use strict'
const fs = require('fs')
const path = require('path')
const G = require(path.join(__dirname, '..', 'map', 'gen.js'))
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'map', 'data.json'), 'utf8'))
const lines = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(l => l.trim())
const weave = process.argv[3] !== 'straight'
const off = new Set((process.argv[4] || '').split(',').filter(Boolean))   // island types switched off (their mod missing)
let bad = 0, nodes = 0
const near = (a, b) => Math.abs(a - b) <= 2e-6 * Math.max(1, Math.abs(a))
function fail(seed, msg) { if (bad < 40) console.log('seed ' + seed + ': ' + msg); bad++ }
for (const line of lines) {
  const ref = JSON.parse(line)
  ref.seed = line.match(/"seed": *(-?\d+)/)[1]            // a long: JSON.parse would round it
  const w = new G.World(BigInt(ref.seed), data, weave, off)
  const r = w.route
  if (w.ss !== ref.scriptSeed) fail(ref.seed, 'scriptSeed ' + w.ss + ' vs ' + ref.scriptSeed)
  if (r.summary !== ref.summary) fail(ref.seed, 'summary "' + r.summary + '" vs "' + ref.summary + '"')
  if (r.nodes.length !== ref.nodes.length) { fail(ref.seed, 'nodes ' + r.nodes.length + ' vs ' + ref.nodes.length); continue }
  if (r.barrierZ !== ref.barrierZ || r.fogRadius !== ref.fogRadius) fail(ref.seed, 'barrier/fog')
  if ((r.vihitor ? r.vihitor.id : -1) !== ref.vihitor) fail(ref.seed, 'vihitor ' + (r.vihitor && r.vihitor.id) + ' vs ' + ref.vihitor)
  if (JSON.stringify(r.chainNodes) !== JSON.stringify(ref.chains)) fail(ref.seed, 'chains differ')
  for (const e of ref.nodes) {
    nodes++
    const n = r.nodes[e.id]
    const where = 'node ' + e.id + ' '
    if (n.bx() !== e.bx || n.bz() !== e.bz) fail(ref.seed, where + 'bx/bz ' + n.bx() + ',' + n.bz() + ' vs ' + e.bx + ',' + e.bz)
    for (const k of ['kind', 'chain', 'index', 'climate', 'prev', 'poneglyph', 'road', 'boss', 'vihitor', 'name', 'theme'])
      if (n[k] !== e[k] && !(n[k] == null && e[k] == null)) fail(ref.seed, where + k + ' ' + n[k] + ' vs ' + e[k])
    for (const k of ['x', 'z', 'r', 'peak', 'depth']) if (!near(n[k], e[k])) fail(ref.seed, where + k + ' ' + n[k] + ' vs ' + e[k])
    if (JSON.stringify(n.next) !== JSON.stringify(e.next)) fail(ref.seed, where + 'next ' + JSON.stringify(n.next) + ' vs ' + JSON.stringify(e.next))
    const isl = w.finder.islandAt(n.bx(), n.bz())
    const ei = e.island
    if ((isl == null) !== (ei == null)) { fail(ref.seed, where + 'island ' + (isl && isl.key) + ' vs ' + (ei && ei.key)); continue }
    if (isl == null) continue
    if (isl.key !== ei.key || isl.peakX !== ei.px || isl.peakZ !== ei.pz || isl.radius !== ei.radius) fail(ref.seed, where + 'island ' + isl.key + '/' + isl.peakX + ',' + isl.peakZ + '/' + isl.radius + ' vs ' + ei.key + '/' + ei.px + ',' + ei.pz + '/' + ei.radius)
    const t = w.typeOf(isl)
    if ((t && t.id) !== ei.type) fail(ref.seed, where + 'type ' + (t && t.id) + ' vs ' + ei.type)
    if (w.isLifted(isl) !== ei.lifted) fail(ref.seed, where + 'lifted ' + w.isLifted(isl) + ' vs ' + ei.lifted)
    if (w.isSunk(isl) !== ei.sunk) fail(ref.seed, where + 'sunk ' + w.isSunk(isl) + ' vs ' + ei.sunk)
  }
}
console.log((bad ? 'MISMATCH: ' + bad + ' differences' : 'map generator matches the mod') + ' (' + lines.length + ' routes, ' + nodes + ' islands, ' + (weave ? 'woven' : 'straight') + ')')
process.exit(bad ? 1 : 0)
