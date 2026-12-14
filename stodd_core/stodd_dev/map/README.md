# Grand Line chart

`grand-line-chart.html` is a standalone page: open it in a browser, type a world seed, and it charts every island of that
world's route. For each island it shows the type, whether it floats or is sunken, its level and fight, and its Poneglyphs.

- `gen.js`: STODD Core's island generator in JavaScript, ported line for line. It covers Route, RouteWeave, IslandFinder,
  the lifted and sunken rules of SkyField, the types and names of WorldRules, Variety, and the boss and level rules of
  64_route_bosses.js and 68_island_levels.js.
- `data.json`: the default settings it bakes in, written by `test/MapDump.java meta`, plus the roaming bosses from
  `MapDump content` (`python3 -I build_roam.py <content.json> data.json` rewrites that list, as 64_route_bosses.js builds
  it). Raftel's extra fighters (`routeBosses.raftelExtras`) are `RAFTEL_EXTRAS` in `gen.js`; its commander (`routeBosses.raftelCommander`, 4.0.7) is `RAFTEL_COMMANDER`.
- `page.html`: the page template. `python3 build_page.py` writes `grand-line-chart.html` from the template, `gen.js` and
  `data.json`.

`build.sh` keeps the chart honest on every build:

- `test/map_check.js` compares the generator node for node with the mod's own output, from `MapDump` for woven and
  straight routes.
- `test/map_boss_check.js` runs the real boss scripts against the chart's boss plan.
- The build also fails if `data.json` no longer matches the mod's settings.

If the build fails, update `gen.js` or `data.json`, then rebuild the page.
