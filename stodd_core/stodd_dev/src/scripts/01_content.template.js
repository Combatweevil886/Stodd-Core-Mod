// priority: 990
// ============================================================================
//  THE CONTENT DEFINITIONS (STODD Core 3.9): island types and bosses.
//  Every island type and every boss is ONE definition. The built-in ones are in the STODD Core jar (copies, for reading,
//  in config/stodd/content/defaults); files in config/stodd/content/islands, .../bosses change them (same "id", only the
//  fields you write) or add new ones, and config/stodd/content/tweaks sets any other setting by its path.
//  config/stodd/content/README.md explains every field.
//
//  The Java side (stodd.core.content.Content) reads and checks the files and turns them into the settings the scripts
//  have always read: islandThemes, islandNames, waystones.styleByTheme, makeover.themes / landmarks / sky, city.styles,
//  locate.groups, skyIslands, deepIslands, vihitor, ryomengyo, vihitorLesser, ryomengyoLesser, roadGuardians.bosses and
//  bounty.bossTitles, plus two new ones:
//    cfg.islandTypes   id -> the island type's whole definition (kind, name, elevation, ...)
//    cfg.bossDefs      id -> the definition of every custom boss (71_custom_bosses.js) and mod boss with a spawn
//  This file lays them over the config (after the .toml files: a definition or tweak wins), then works out the settings
//  that follow from others (global.stoddDerive, 00_config.js).
//  Without the Java side (the tests) it uses the copy of the built-in definitions at the end of this file, made when the
//  jar was built (tools/build.sh) - do not edit it by hand.
// ============================================================================
;(function () {
  let C = global.stodd.cfg
  function plain(o) { return o != null && typeof o === 'object' && !Array.isArray(o) && !(o instanceof RegExp) }
  function toRe(v) {
    if (v == null || v === '') return null
    if (v instanceof RegExp) return v
    v = String(v)
    let m = /^\/(.*)\/([gimsuy]*)$/.exec(v)
    try { return m ? new RegExp(m[1], m[2]) : new RegExp(v) } catch (e) { console.warn('[STODD] bad regular expression in config/stodd/content: ' + v); return null }
  }
  function copy(v) {
    if (Array.isArray(v)) return v.map(copy)
    if (plain(v)) { let o = {}; Object.keys(v).forEach(k => { o[k] = copy(v[k]) }); return o }
    return v
  }
  // lays the content over the config: the owned settings (data.replace) are put in whole, everything else merges
  global.stoddApplyContent = function (C, data) {
    let rep = {}
    ;(data.replace || []).forEach(p => { rep[p] = true })
    function fix(path, v, old) {
      if (path === 'islandThemes' && Array.isArray(v)) {
        return v.map(t => { let e = copy(t); e.mods = toRe(e.mods); if (!Array.isArray(e.namespaces)) e.namespaces = []; return e })
      }
      if (old instanceof RegExp && typeof v === 'string') return toRe(v)
      return copy(v)
    }
    function merge(dst, src, path) {
      Object.keys(src).forEach(k => {
        let p = path ? path + '.' + k : k, v = src[k]
        if (rep[p]) { dst[k] = fix(p, v, dst[k]); return }
        if (plain(v)) {
          if (!plain(dst[k])) dst[k] = {}
          merge(dst[k], v, p)
          return
        }
        dst[k] = fix(p, v, dst[k])
      })
    }
    merge(C, data.set || {}, '')
  }

  let data = null
  let from = 'the copy in 01_content.js'
  try {
    let K = Java.loadClass('stodd.core.content.Content')
    let txt = K.scriptJson()
    if (txt != null) { data = JSON.parse(String(txt)); from = String(K.dir()) }
  } catch (e) {
    // no Java side (the tests), or the content classes failed: the built-in copy below
  }
  if (data == null || data.set == null) data = builtinContent()
  global.stoddApplyContent(C, data)
  global.stodd.content = { from: from, problems: data.problems || [] }
  // the island types' kinds for the checks that used to look at the id ('city...' = a city)
  global.stoddKindOf = function (t) {
    if (t == null) return null
    let d = C.islandTypes && C.islandTypes[t.id]
    if (d && d.kind) return String(d.kind)
    if (t.kind) return String(t.kind)
    return t.id.indexOf('city') === 0 ? 'city' : 'dressed'
  }
  global.stoddDerive(C)
  let bad = (data.problems || []).filter(p => p.level === 'error').length
  console.info('[STODD] content: ' + Object.keys(C.islandTypes || {}).length + ' island types, ' + Object.keys(C.bossDefs || {}).length +
    ' custom / spawning bosses, from ' + from + (bad ? ' - ' + bad + ' error(s), see /stodd content check' : ''))

  function builtinContent() {
    return /*BUILTIN*/null
  }
})()
