// priority: 395
// THE GUIDE BOOK (STODD Core 3.8): "The Grand Line Almanac", a Patchouli book in the STODD Core jar
// (data/stodd_core/patchouli_books/grand_line_almanac). Every player is given one the first time they join;
// /stodd guide gives another; it can be crafted from a book and a compass. Without Patchouli nothing is given.
;(function () {
  let S = global.stodd
  if (!S || !S.ready) { console.error('[STODD] 05_util.js failed to load - 65_guide.js disabled'); return }
  let G = Object.assign({ giveOnFirstJoin: true, recipe: ['minecraft:book', 'minecraft:compass'] }, S.cfg.guide || {})
  let BOOK = 'stodd_core:grand_line_almanac'
  let HAVE = false
  try { HAVE = !!Platform.isLoaded('patchouli') } catch (e) { try { HAVE = !!(S.isModLoaded && S.isModLoaded('patchouli')) } catch (x) { } }
  if (!HAVE) { console.info('[STODD] Patchouli is not installed: no guide book'); return }
  function give(p) {
    S.run(p.server, 'give ' + p.username + ' patchouli:guide_book{"patchouli:book":"' + BOOK + '"}')
  }
  S.giveGuide = give
  PlayerEvents.loggedIn(event => {
    if (G.giveOnFirstJoin === false) return
    let p = event.player
    event.server.scheduleInTicks(100, () => {
      try {
        let d = S.data(p)
        if (d.getBoolean('guide_given')) return
        d.putBoolean('guide_given', true)
        give(p)
        p.tell(Text.gold('[Almanac] ').append(Text.white('You have The Grand Line Almanac: everything about your origin, the route, the Log Pose, the Poneglyphs and Laugh Tale. /stodd guide gives another.')))
      } catch (e) { S.log('guide gift: ' + e) }
    })
  })
  ServerEvents.recipes(event => {
    try { event.shapeless(Item.of('patchouli:guide_book', '{"patchouli:book":"' + BOOK + '"}'), G.recipe).id('stodd:grand_line_almanac') } catch (e) { console.error('[STODD] guide recipe: ' + e) }
  })
  ServerEvents.commandRegistry(event => {
    let Commands = event.commands
    event.register(Commands.literal('stodd').then(Commands.literal('guide').executes(ctx => {
      give(ctx.source.getPlayerOrException())
      return 1
    })))
  })
})()
