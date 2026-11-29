// priority: 360
// /stodd content (STODD Core 3.9): the island types and bosses of config/stodd/content, in the game.
//   /stodd content                       what is loaded, from where, and any mistakes in the files
//   /stodd content islands               every island type: kind, how often, elevation
//   /stodd content bosses                every boss (the same as /stodd boss list)
//   /stodd content here                  the type of the island you stand on, and the files that make it
//   /stodd content show <id>             one island type or boss as STODD Core sees it (all files merged)
//   /stodd content check                 every mistake found in the files
//   /stodd content new island <id> [<like>]   operators: config/stodd/content/islands/<id>.json, a copy of <like> or a starter
//   /stodd content new boss <id> [<like>]     operators: the same for a boss
// Island types reach the world generator when the game starts (new chunks only); bosses and names after /reload.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 72_content.js disabled'); return }
  let C = S.cfg
  let K = null
  try { K = Java.loadClass('stodd.core.content.Content') } catch (e) { console.warn('[STODD] the content classes are missing: ' + e) }
  function parse(txt, d) { try { return txt == null ? d : JSON.parse(String(txt)) } catch (e) { return d } }
  function say(src, t) { src.sendSystemMessage(t) }
  function pct(v) { return Math.round(Number(v) * 1000) / 10 + '%' }
  function elevText(e) {
    if (e == null || e === 'any') return ''
    if (typeof e === 'string') return e
    let parts = []
    if (typeof e.sky === 'number') parts.push('sky ' + pct(e.sky))
    let d = typeof e.sunken === 'number' ? e.sunken : e.deep
    if (typeof d === 'number') parts.push('sunken ' + pct(d))
    return parts.join(', ')
  }
  function named(text, c) {
    try { let f = Text[String(c || '').replace(/_([a-z])/g, (m, l) => l.toUpperCase())]; if (typeof f === 'function') return f(text) } catch (e) { }
    return Text.white(text)
  }
  function problems() { return parse(K ? K.problems() : null, (S.content && S.content.problems) || []).concat(K ? checkedExtra : []) }

  function summary(src) {
    let types = C.islandTypes || {}, probs = problems()
    say(src, Text.gold('==== STODD content ===='))
    say(src, Text.white(Object.keys(types).length + ' island types, ' + parse(K ? K.list('bosses') : null, []).length + ' bosses').append(Text.gray('  from ' + (S.content ? S.content.from : '?'))))
    let e = probs.filter(p => p.level === 'error').length, w = probs.filter(p => p.level === 'warning').length
    say(src, (e ? Text.red(e + ' error(s)') : Text.green('no errors')).append(Text.gray(', ' + w + ' warning(s)' + (e + w ? ' - /stodd content check' : ''))))
    say(src, Text.gray('Edit or add files in config/stodd/content/islands and /bosses (README.md there explains every field).'))
    say(src, Text.gray('/stodd content islands | bosses | here | show <id> | check | new island <id> [like]'))
    return 1
  }
  function islands(src) {
    say(src, Text.gold('==== Island types (config/stodd/content/islands) ===='))
    let types = C.islandTypes || {}
    Object.keys(types).forEach(id => {
      let t = types[id]
      let how = t.kind === 'sky' || t.kind === 'deep' ? 'share ' + (typeof t.share === 'number' ? pct(t.share) : String(t.share || 'normal'))
        : (t.share != null ? pct(t.share) + ' of islands' : 'weight ' + t.weight)
      let el = elevText(t.elevation)
      let line = named(String(t.name || id), t.color).append(Text.gray('  ' + id + '  ' + t.kind + '  ' + how + (el ? '  ' + el : '')))
      if (t.enabled === false) line = line.append(Text.red('  off'))
      say(src, line)
    })
    return 1
  }
  function show(src, id) {
    let txt = K ? K.show(id) : null
    if (txt == null) { say(src, Text.red('No island type or boss "' + id + '". /stodd content islands, /stodd boss list')); return 0 }
    let lines = String(txt).split('\n')
    let max = 45
    lines.slice(0, max).forEach(l => say(src, Text.gray(l)))
    if (lines.length > max) say(src, Text.darkGray('... ' + (lines.length - max) + ' more lines (the whole definition: config/stodd/content/defaults, or the files listed under _from)'))
    return 1
  }
  function here(src) {
    let p = src.getPlayerOrException()
    let isl = null
    try { isl = S.islandOrSkyAt ? S.islandOrSkyAt(p.level, p.getX(), p.getY(), p.getZ()) : null } catch (e) { }
    if (isl == null || isl.ocean) { say(src, Text.yellow('You are not on an island.')); return 0 }
    let id = String(isl.theme && isl.theme.id || '')
    let t = (C.islandTypes || {})[id]
    say(src, Text.gold(isl.label).append(Text.gray('  type ' + id + (t ? ' (' + t.kind + ')' : ''))))
    if (t) {
      let el = elevText(t.elevation)
      if (el) say(src, Text.gray('elevation: ' + el))
      let d = parse(K ? K.list('islands') : null, []).filter(x => x.id === id)[0]
      if (d && d.from) say(src, Text.gray('from: ' + d.from.join(', ')))
    }
    return 1
  }
  function check(src) {
    let probs = problems()
    if (probs.length === 0) { say(src, Text.green('No mistakes found in config/stodd/content.')); return 1 }
    probs.forEach(pr => {
      let c = pr.level === 'error' ? Text.red('error ') : (pr.level === 'warning' ? Text.yellow('warning ') : Text.gray('note '))
      say(src, c.append(Text.white(pr.where + ': ')).append(Text.gray(pr.text)))
    })
    return 1
  }
  function create(src, what, id, like) {
    if (K == null) { say(src, Text.red('The content classes are missing.')); return 0 }
    let msg = String(K.create(what, id, like || ''))
    say(src, (msg.indexOf('Wrote') === 0 ? Text.green(msg) : Text.red(msg)))
    if (msg.indexOf('Wrote') === 0) say(src, Text.gray(what === 'boss' ? 'Edit it, then /reload.' : 'Edit it, then restart the game: islands generated afterwards can be this type.'))
    return 1
  }

  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    let StrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
    function suggestIds(kind, b) {
      parse(K ? K.list(kind) : null, []).forEach(x => b.suggest(String(x.id).indexOf(':') >= 0 ? '"' + x.id + '"' : String(x.id)))
      return b.buildFuture()
    }
    function newCmd(what) {
      return Commands.literal(what)
        .then(Commands.argument('id', StrArg.word())
          .executes(ctx => create(ctx.source, what, String(StrArg.getString(ctx, 'id')), ''))
          .then(Commands.argument('like', StrArg.string()).suggests((ctx, b) => suggestIds(what === 'boss' ? 'bosses' : 'islands', b))
            .executes(ctx => create(ctx.source, what, String(StrArg.getString(ctx, 'id')), String(StrArg.getString(ctx, 'like'))))))
    }
    // 3.9.2: /stodd tidy - is the ground round structures being smoothed (stodd.core.mc.Tidy), and how much so far
    event.register(Commands.literal('stodd').then(Commands.literal('tidy').requires(src => src.hasPermission(2)).executes(ctx => {
      let T = null
      try { T = Java.loadClass('stodd.core.mc.Tidy') } catch (e) { }
      say(ctx.source, T == null ? Text.red('stodd.core.mc.Tidy is missing from this jar.') : Text.gold('[STODD] Ground tidying ').append(Text.white(String(T.stats()))))
      say(ctx.source, Text.gray('Round city blocks, landmarks and temples in chunks generated from now on, and round new Poneglyphs and plazas. Settings: [tidy] in config/stodd/world.toml.'))
      return 1
    })))
    event.register(Commands.literal('stodd').then(Commands.literal('content')
      .executes(ctx => summary(ctx.source))
      .then(Commands.literal('islands').executes(ctx => islands(ctx.source)))
      .then(Commands.literal('bosses').executes(ctx => S.listBosses ? S.listBosses(ctx.source) : 0))
      .then(Commands.literal('here').executes(ctx => here(ctx.source)))
      .then(Commands.literal('check').executes(ctx => check(ctx.source)))
      .then(Commands.literal('show').then(Commands.argument('id', StrArg.greedyString())
        .suggests((ctx, b) => { parse(K ? K.list('islands') : null, []).concat(parse(K ? K.list('bosses') : null, [])).forEach(x => b.suggest(String(x.id))); return b.buildFuture() })
        .executes(ctx => show(ctx.source, String(StrArg.getString(ctx, 'id'))))))
      .then(Commands.literal('new').requires(src => src.hasPermission(2)).then(newCmd('island')).then(newCmd('boss')))))
  })
  // what Java cannot check: biome and entity ids against the game's registries (a missing biome is simply not painted,
  // a missing entity's boss never comes)
  let registryChecked = false
  ServerEvents.loaded(event => {
    if (registryChecked) return
    registryChecked = true
    try {
      let RL = S.J.ResourceLocation
      let rl = id => { let s = String(id), i = s.indexOf(':'); return i < 0 ? new RL('minecraft', s) : new RL(s.substring(0, i), s.substring(i + 1)) }
      let extra = []
      let biomes = null
      try { biomes = event.server.registryAccess().registryOrThrow(Java.loadClass('net.minecraft.core.registries.Registries').BIOME) } catch (e) { }
      let types = C.islandTypes || {}
      if (biomes != null) Object.keys(types).forEach(id => {
        let t = types[id]
        let b = t.kind === 'sky' ? (t.terrain && t.terrain.biome) : t.biome
        if (t.enabled === false || b == null || b === '' || b === 'natural') return
        if (!biomes.containsKey(rl(b))) extra.push({ level: 'warning', where: 'island type ' + id, text: 'there is no biome ' + b + ' in this pack: its islands keep their natural biomes' })
      })
      let defs = C.bossDefs || {}
      // 3.9.1: a boss from a mod this pack does not have is no mistake (the built-in list names many mods): one note for
      // them all; a missing id of a mod that IS here is a warning (a typo, or a renamed entity)
      let spaces = new Set(), absent = {}
      try { S.J.BuiltInRegistries.ENTITY_TYPE.keySet().forEach(k => spaces.add(String(k.getNamespace()))) } catch (e) { }
      Object.keys(defs).forEach(id => {
        let d = defs[id]
        try {
          if (!d.entity || S.J.BuiltInRegistries.ENTITY_TYPE.containsKey(rl(d.entity))) return
          let ns = String(d.entity).indexOf(':') > 0 ? String(d.entity).substring(0, String(d.entity).indexOf(':')) : 'minecraft'
          if (spaces.size > 0 && !spaces.has(ns)) { absent[ns] = (absent[ns] || 0) + 1; return }
          extra.push({ level: 'warning', where: 'boss ' + id, text: 'there is no entity ' + d.entity + ' in this pack: it is never fought' })
        } catch (e) { }
      })
      let gone = Object.keys(absent).sort()
      if (gone.length) extra.push({ level: 'note', where: 'bosses', text: gone.map(ns => ns + ' (' + absent[ns] + ')').join(', ') + ': not in this pack, so those bosses are never met' })
      extra.forEach(p => { let m = '[STODD] content ' + p.level + ': ' + p.where + ': ' + p.text; if (p.level === 'note') console.info(m); else console.warn(m) })
      if (S.content) S.content.problems = (S.content.problems || []).concat(extra)
      checkedExtra = extra
    } catch (e) { S.log('content registry check ' + e) }
  })
  let checkedExtra = []

  // the mistakes in the files, once, to operators when they join
  PlayerEvents.loggedIn(event => {
    try {
      let p = event.player
      if (!p.hasPermissions(2)) return
      let e = problems().filter(x => x.level === 'error').length
      if (e > 0) p.tell(Text.red('[STODD] ' + e + ' mistake(s) in config/stodd/content: ').append(Text.white('/stodd content check')))
    } catch (x) { }
  })
})()
