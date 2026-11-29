# STODD Core content: island types and bosses

Since STODD Core 3.9 every **island type** and every **boss** is one definition file. This folder is where you change them
or add your own. STODD Core rewrites this README and `defaults/` on every start; everything else here is yours.

```
config/stodd/content/
  README.md          this file
  defaults/          copies of the built-in definitions, for reading (edits here are ignored)
  examples/          example files to copy from (not loaded from here)
  islands/           your island types: new ones, or changes to built-in ones
  bosses/            your bosses: new ones, or changes to built-in ones
  tweaks/            any other setting, by its path
```

## How the files work

* A file holds one definition `{ ... }`, or several: `{ "islands": [ {...}, {...} ] }` / `{ "bosses": [ ... ] }`
  (fields written beside the list apply to every entry in it).
* **Same `id` as a built-in one = a change.** Write only the fields you change; everything else keeps the built-in value.
  `{ "share": 0.08 }` in `islands/ember.json` makes Ember Isles twice as common. (No `id` in the file? The file name is used.)
* **A new `id` = a new island type or boss.**
* Objects merge, everything else replaces: `"names": [...]` replaces the whole list. Put `+` after a name to add to a list
  instead: `"names+": ["Inferno"]`, `"landmarks": { "scatter+": [ { "id": "ember_vent", "weight": 4 } ] }`.
* `"enabled": false` switches a type or boss off.
* Comments (`//`, `/* */`, `#`) and trailing commas are allowed. Fields starting with `_` are ignored (use them for notes).
* Mistakes are listed in the log (`[STODD Core] content error/warning`), by `/stodd content check`, and to operators when
  they join. A misspelt field is ignored and named ("did you mean ...").
* **When changes apply**: island types (and the sky / sunken settings) when the game starts, for chunks generated
  afterwards - use a new world to see them everywhere. Bosses, names, titles and tweaks of script settings: `/reload`.

## Commands

| | |
|---|---|
| `/stodd content` | what is loaded, from where, and how many mistakes |
| `/stodd content islands` | every island type: kind, how often, elevation |
| `/stodd content here` | the type of the island you stand on, and the files that make it |
| `/stodd content show <id>` | an island type or boss as STODD Core sees it (all files merged) |
| `/stodd content check` | every mistake found in the files |
| `/stodd content new island <id> [<like>]` | operators: writes `islands/<id>.json`, a copy of `<like>` (or a starter) |
| `/stodd content new boss <id> [<like>]` | operators: the same for a boss |
| `/stodd boss list` | every boss and where it is fought |
| `/stodd boss summon <id>` / `/stodd boss remove` | operators: try out a custom boss / remove the ones near you |

---

## Island types (`islands/*.json`)

Each island of the world gets ONE type. **Ordinary** types (with a `weight`) share the islands between them; **special**
types (with a `share`) each take that share of all islands first. `sky` and `deep` are the lifted and sunken islands.

### Fields of every island type

| field | what it does | example |
|---|---|---|
| `id` | the type's id (lower-case, `_`) | `"ember"` |
| `order` | the order of the types (built-in: 10 ... 130). **Keep it for a type that is in use**: a new type is added after the others, so existing islands keep theirs | `140` |
| `kind` | `plain` (natural terrain), `dressed` (biome, ground paint, landmarks), `city` (a city of 48 x 48 blocks), `sky`, `deep` | `"dressed"` |
| `enabled` | `false` = never used | `true` |
| `name`, `color` | its name ("Now entering ... (Ember Isle)") and the colour of the name (a chat colour) | `"Ember Isle"`, `"red"` |
| `share` | special type: this share of ALL islands, 0-1 (0.04 = one in 25). The special shares together are capped at 95%. City kinds are also scaled by `city.rarity`, dressed ones by `makeover.rarity` (world.toml) | `0.04` |
| `weight` | ordinary type: its weight among the ordinary types | `22` |
| `minDistance` | never closer than this to 0,0 (blocks) | `600` |
| `requiresMod` | only when a mod whose name or id matches this is installed (`null` = always) | `"/^malum/i"` |
| `mobs.namespaces` | mobs of these mods only spawn on islands of this type | `["malum"]` |
| `mobs.alsoFrom` | mobs of these other types may spawn here too | `["cyberpunk"]` |
| `elevation` | **raising / lowering**: `"any"` = lifted or sunk like any island (the usual shares in `sky.json` / `deep.json`); `"ground"` = never; or `{ "sky": 0-1, "sunken": 0-1 }` = this share of its islands (a lifted or sunk island becomes a sky / sunken island, with their dressing) | `"ground"` |
| `names` | the second word of its island names (the first is made up from `islandSyllables`) | `["Caldera", "Cinder"]` |
| `waystone` | the waystone block at its centre (a `waystones:*` feature) | `"waystones:blackstone_waystone"` |
| `locate` | words for `/stodd locate <word>` (default: the id without `_`; city kinds also answer to `city`) | `["neocity", "future"]` |
| `templates` | landmark templates this type brings: `{ "<id>": { "size": [x, y, z], "foot": 3 } }`; `size` can be left out when the .nbt is in the jar or in `kubejs/data/stodd/structures/isle/<id>.nbt` (it is read from the file) | |

### `kind: "dressed"`

| field | what it does |
|---|---|
| `biome` | the biome its land is given (`null` = keep the natural biomes) - any biome id, also from other mods |
| `foundation` | the block landmarks stand on where the ground falls away |
| `paint` | ground repainting, `[["from", "to"], ...]`; `from` can be a tag (`#minecraft:leaves`), `to` a block state |
| `landmarks.center` | the centrepiece round the waystone: one of these template ids |
| `landmarks.centerRotation` | fixed rotation of the centrepiece (0-3; leave out = random) |
| `landmarks.scatter` | smaller landmarks over the island: `[{ "id": "...", "weight": 10 }]` |
| `landmarks.density` | how many of them (1 = normal, see `makeover.landmarkDensity` in world.toml) |

Landmark templates are `stodd:isle/<id>`: a new one is a structure .nbt saved with a structure block, put at
`kubejs/data/stodd/structures/isle/<id>.nbt` (KubeJS loads it as a data pack), and named in `center` / `scatter`.

### `kind: "city"`

| field | what it does |
|---|---|
| `biome`, `foundation` | the city's biome, and the slab under its blocks |
| `city.like` | start from another city type's plazas, templates and zones |
| `city.plazas` | the block round the waystone: template ids (`stodd:city/<id>`) |
| `city.plazaHeights` | `{ "<plaza id>": height }` (read from the .nbt when left out) |
| `city.templates` | the city blocks: `[{ "id": "tower_glass", "kind": "tower", "weight": 6, "height": 89 }]` (`height` read from the .nbt when left out) |
| `city.zones` | weight multipliers by distance from the centre: `[{ "upTo": 0.35, "kind": { "tower": 2.6, "park": 0.6 } }]` (`upTo` = share of the city's radius) |

A plain type can carry a `city` block too: Night City (`cyberpunk`) does, used when `city.nightCity = true` in world.toml.

### The 3.10 island types

Twenty-three dressed types built on the pack's biome mods, each with its own centrepieces and landmarks (templates
`stodd:isle/<id>_<name>`) and chests (`stodd:chests/isle_early`, `isle_mid`, `isle_late`). A type whose mod is missing is
never used (`requiresMod`). The gentle ones may appear anywhere; the strange ones only far along the route (`minDistance`,
in blocks from the start). Roaming bosses prefer the ones that suit them.

| id | name | biome | minDistance | weight |
|---|---|---|---|---|
| `lavender` | Lavender Isle | `biomesoplenty:lavender_field` | 0 | 4 |
| `orchard` | Orchard Isle | `biomeswevegone:orchard` | 0 | 4 |
| `tropics` | Palm Atoll | `biomesoplenty:tropics` | 0 | 4 |
| `maple` | Maple Isle | `biomesoplenty:maple_woods` | 4000 | 3 |
| `bayou` | Bayou | `biomesoplenty:bayou` | 6000 | 3 |
| `redwood` | Redwood Isle | `natures_spirit:redwood_forest` | 8000 | 3 |
| `fungal` | Mushroom Reach | `biomesoplenty:fungal_jungle` | 10000 | 3 |
| `pumpkin` | Pumpkin Hollow | `biomesoplenty:pumpkin_patch` | 12000 | 3 |
| `jade` | Jade Peaks | `biomesoplenty:jade_cliffs` | 16000 | 3 |
| `geyser` | Geyser Isle | `the_great_outdoors:grand_geyser_fields` | 18000 | 2 |
| `dunes` | Dune Isle | `natures_spirit:scorched_dunes` | 20000 | 3 |
| `pirate` | Pirate Haven | natural (the swashbucklers live there) | 20000 | 3 |
| `mesa` | Red Rock Mesa | `biomeswevegone:red_rock_peaks` | 24000 | 3 |
| `frost` | Frostfang Isle | `biomeswevegone:shattered_glacier` | 28000 | 3 |
| `mystic` | Mystic Grove | `biomesoplenty:mystic_grove` | 30000 | 3 |
| `aurora` | Aurora Isle | `biomesoplenty:auroral_garden` | 32000 | 2 |
| `spider` | Spider Hollow | `biomesoplenty:dead_forest` | 40000 | 2 |
| `witchwood` | Witchwood | `biomeswevegone:weeping_witch_forest` | 38000 | 3 |
| `blackforest` | Black Forest | `biomeswevegone:black_forest` | 48000 | 3 |
| `tangle` | Enchanted Tangle | `biomeswevegone:enchanted_tangle` | 54000 | 2 |
| `wasteland` | Cursed Wastes | `biomesoplenty:wasteland` | 60000 | 3 |
| `skyris` | Skyris Heights | `biomeswevegone:skyris_vale` | 64000 | 2 |
| `dragon` | Dragon's Rest | `biomesoplenty:volcanic_plains` | 70000 | 2 |

### `sky.json` - the lifted islands (kind `sky`)

| field | what it does | built-in |
|---|---|---|
| `enabled` | sky islands at all | `true` |
| `share` | how many islands are lifted: `none` (0), `very_rare` (5%), `rare` (10%), `normal` (18%), `common` (30%), `very_common` (45%) or a number 0-1. Per type: `elevation` | `"normal"` |
| `minDistance`, `minRadius` | islands closer to 0,0 or smaller stay on the ground (sunken islands too) | `700`, `40` |
| `names`, `waystone`, `name`, `color` | as for every type | |
| `terrain.height` | height of the coast (beaches); hills rise above it | `190` |
| `terrain.heightVariation` | each island up to this much higher or lower | `12` |
| `terrain.thickness`, `terrain.spikes` | how far the underside hangs below the coast, and the extra length of its rocky spikes | `48`, `10` |
| `terrain.relief` | how tall the hills are compared with the same island on the ground | `0.85` |
| `terrain.maxHeight` | nothing of a sky island above this | `316` |
| `terrain.beaches` | sandy beach biomes round the rim | `false` |
| `terrain.biome` | `natural` = the biomes it would have had on the ground, or one biome id for every sky island | `"natural"` |
| `clouds.enabled` | **the cloud sea** round every sky island's shore, that boats and ships sail on | `true` |
| `clouds.width`, `clouds.edge`, `clouds.depth` | how far it reaches, the gap to the coast, how deep it is | `56`, `3`, `6` |
| `clouds.sinkers` | origins that sink through it (as in water) | `["devil_fruit_user"]` |
| `streams.count`, `streams.radius` | knock up streams from the sea to the cloud sea, per island | `1`, `10` |
| `dressing.landmarks`, `dressing.density` | the odd sky ruin / shrine, and how many | `true`, `0.9` |
| `dressing.extraPlants` | extra trees / flowers per 48 x 48 cell | `0` |
| `dressing.styles` | plant styles: `[{ "name": "meadow", "features": [["minecraft:oak", 3], ...] }]` | 4 styles |
| `dressing.scatter`, `dressing.foundation` | the sky landmarks and the block under them | |

Vihitor's Sacred Temple is in `bosses/vihitor.json` (`lair`).

### `deep.json` - the sunken islands (kind `deep`)

| field | what it does | built-in |
|---|---|---|
| `enabled`, `share` | as for sky (words: none 0, very_rare 3%, rare 6%, normal 10%, common 18%, very_common 30%) | `"normal"` |
| `terrain.relief` | hill height compared with the ground | `0.85` |
| `dome.base`, `dome.coastDepth`, `dome.waterAbove`, `dome.margin`, `dome.depthBelow`, `dome.slope` | the dome's shape: widest point, the inner coast's height, water over the roof, room round the island, depth under the inner sea, the hollow round it | `12`, `-3`, `6`, `40`, `24`, `64` |
| `dome.lighting`, `dome.light` | invisible lights every N blocks (0 = dark), light of the bubble itself (needs a restart) | `4`, `13` |
| `dome.breakable` | the bubble breaks like glass (needs a restart) | `false` |
| `shafts.stream`, `shafts.tube`, `shafts.radius` | a knock up stream out and an open shaft in, and their width | `true`, `true`, `10` |
| `village.share`, `village.style`, `village.radius` | sunken villages (a city style's houses) | `0` (off) |

---

## Bosses (`bosses/*.json`)

| `kind` | what it is |
|---|---|
| `scripted` | STODD's own fights: `vihitor`, `ryomengyo` (56_vihitor.js / 57_ryomengyo.js), since 3.11 `drunken_captain` and `ruined_sorcerer` (59_captain.js / 59_sorcerer.js), and `ryujin` (58_ryujin.js). The lesser copies `vihitor_lesser` and `ryomengyo_lesser` no longer guard a road: they are only met in older worlds whose temple or shrine was already built |
| `custom` | **your own boss**: any entity, with your stats, bar, loot, title and bounty, fought where `spawn` says |
| `mod` | a boss from another mod: the title / bounty it pays, where it roams the route (`bosses/route_bosses.json` lists the pack's), and optionally route tiers it joins |
| `title` | not a boss, just a title (the King of the Pirates) |

### Fields of every boss

| field | what it does |
|---|---|
| `id`, `order`, `kind`, `enabled`, `name` | as for island types |
| `title` | the title a player earns by helping to beat it (shown on the name tag) |
| `bounty` | a fixed bounty in Berries (left out: its max health x `bounty.berriesPerHealth`) |
| `titleStyle` | a look from `bounty.titleStyles` (`legendary`, `cursed`, `king`; add more with a tweak) |
| `titleKey` | the id the title is stored under (default: `stodd:<id>`, a mod boss's entity id) - only change it on purpose |

### `kind: "scripted"`

`entity` (`auto` = his own model), `fallbackEntity`, `health`, `attack`, `armor`, `toughness`, `speed`, `arenaRadius`,
`music`, `announce`, `xp`, `loot`, and:

| field | what it does |
|---|---|
| `guardsRoad` | 1-4: guards that Road Poneglyph (its lair is built there: Vihitor's temple, Ryomen-Gyo's shrine, the Captain's Wreck, the Ruined Castle); 0 = none. Each road has one guardian: give a road to another boss and set 0 on the one it had. Lairs already built keep their boss; best in a new world |
| `lair` | Vihitor: `{ "enabled", "every", "minRadius" }` (his Sacred Temple); Ryomen-Gyo: `{ "enabled", "every", "buildRange" }` (his Drowned Shrines) |
| `tuning` | every other knob of that fight (Haki, phases, cast gaps, domain ...), as listed in its file in `defaults/bosses` |
| `base` | (the lesser ones) whose settings they take for everything they do not set |

`loot` entries: `{ "item": "minecraft:diamond", "min": 1, "max": 3, "chance": 0.5 }`; `item` can be `"a|b|c"` (one of them),
`"#forge:ingots/osmium"` (a tag), `auto:gura_gura`, `auto:sandevistan`, `auto:cyberware`.

### The road guardians of 3.11

| boss | road | lair | how to wake him |
|---|---|---|---|
| `ruined_sorcerer` | I | the Ruined Castle: broken walls, graves, a roofless throne hall with the Bride's Coffin and four soul-fire wards | light all four wards (each wakes a wave of the castle's dead), then right-click the coffin with a **Promise Ring** (diamond over gold round an amethyst; also in island chests) |
| `drunken_captain` | II | the Captain's Wreck: a galleon aground in the middle of the island, the caged stone in its hold | right-click the Captain's Keg in his cabin - or him, asleep - with **booze**: a Bottle of Rum (a glass bottle, three sugar cane and sugar; also in shipwreck, buried treasure and fishermen's chests) or another mod's ale, beer, wine, mead, sake ... |

Their `tuning` (every knob, with its default, in the built-in files):
* `drunken_captain`: `lastCallAt` (Last Call: his Conqueror's Haki and the red eye), `observation` / `observationLastCall`
  (the chance he sways out of a blow), `drunkDodge` / `drunkDamage` / `maxDrunk` (what each drink you give him in the fight
  does), `riposte`, `swigAt` / `swigHeal` / `swigBreak` (his flask), `boozeItems` (item ids) and `boozeWords` (a word in an
  item id that makes it booze), `sleeper` (he snores in his chair until woken), `cooldownTicks`, `leaveAfterTicks`.
* `ruined_sorcerer`: `venomDemonAt`, `brideTicks` / `brideCooldown` / `brideDamageTaken` (the Bride), `copyCap` /
  `copyPartial` (Copy), `armamentEvery` / `armamentTicks` / `armamentGuard` / `armamentDamage` (his Haki in bursts),
  `rct` / `rctAt` (reverse cursed technique), `speechCost`, `minions`, `wards` (false: the ring alone opens the coffin),
  `wardWave`, `wardResetTicks`, `ringItem`, `cooldownTicks`, `leaveAfterTicks`.

### `kind: "custom"`

| field | what it does |
|---|---|
| `entity` | any entity id, from any mod |
| `health`, `attack`, `armor`, `toughness`, `speed`, `knockbackResistance`, `followRange` | its stats (an attribute the entity does not have is skipped) |
| `level` | `fixed` = exactly these stats; `island` = also raised by STODD's boss levels (island level / players near) |
| `bossBar` | a boss bar in this colour (`pink blue red green yellow purple white`), or `false` |
| `effects` | effects it always has: `[{ "id": "minecraft:fire_resistance", "amplifier": 0 }]` |
| `nbt` | extra summon NBT, e.g. `"{HandItems:[{id:\"minecraft:netherite_axe\",Count:1b},{}]}"` |
| `xp`, `loot`, `announce`, `arenaRadius` | XP it drops, its loot (as above), "has fallen" message, the bar's range |
| `spawn.routeTiers` | joins the candidates of the route's boss islands of these tiers (1-6) |
| `spawn.islandTypes`, `spawn.chance` | fought on this share of the islands of these types (not on boss islands), in a ring of braziers round the waystone |
| `spawn.tier` | the tier it is announced as on those islands (1-6) |
| `spawn.levels`, `spawn.weight`, `spawn.prefers`, `spawn.onlyPreferred` | it roams the route like a mod boss (below) |

### `kind: "mod"`

`entity`, `title`, `bounty`, `titleStyle`, and:

| field | what it does |
|---|---|
| `spawn.levels` | **roaming boss**: `[from, to]` - it is met on ordinary route islands of these levels (1 = the start island, 20 = Raftel), at the island's level. `[]` = it does not roam |
| `spawn.weight` | how often, against the other bosses that fit the island (1 = usual) |
| `spawn.prefers` | island types where it is met 4x as often (`routeBosses.roamPreferBoost`). City islands only ever get the bosses that prefer them |
| `spawn.onlyPreferred` | `true` = met on those island types only |
| `bossBar` | a STODD boss bar in this colour on its route fights, for mods that draw none (`pink blue red green yellow purple white`) |
| `spawn.routeTiers` | it also joins the candidates of the boss islands of these tiers (1-6) |

How many islands have a roaming boss, from which level, and how much above the island's level they are:
`routeBosses.roamShare` (0.12), `roamFromLevel` (2), `roamLevelBonus` (0), `roaming` (true) in
`config/stodd/progression.toml`. In game, `/stodd bosses` lists the roaming bosses ahead and `/stodd bosses roaming`
which bosses this pack has for each band of levels.

**A boss that does not come** (3.9.3): `/stodd bosses` says why next to each island still waiting (its chunks are not
loaded yet, the boss did not appear, the world is on Peaceful), and `logs/latest.log` has a `[STODD] Route boss on ...`
line for each ring built, boss summoned or reason it is waiting. A boss whose summon gives nothing (its mod refuses it
there) is set aside until the next restart and another boss is picked. Where the island has no open ground for the
ring (a city, a big centrepiece, cliffs) the braziers are set on what is there: `routeBosses.lightRings` (true);
`routeBosses.ringSearch` (64) is how far from the waystone open ground is looked for first.

---

## Tweaks (`tweaks/*.json`)

Any setting of STODD Core by its path, in one file you can share: `{ "route.chains": 8, "bounty": { "noTitle": "Nobody" } }`.
A tweak wins over the same setting in `config/stodd/*.toml` (`/stodd config get` shows the value in use). The paths are
the ones in the .toml files and in `kubejs/server_scripts/stodd/00_config.js`. Useful for the settings that have no .toml
entry, e.g. `routeBosses.pools`, `bounty.titleStyles`.

## Moved here from the .toml files

In STODD Core 3.9 these left `config/stodd/world.toml` and `progression.toml`: `[skyIslands]`, `[deepIslands]`,
`[islandThemes.*]`, `[islandNames]`, `[waystones.styleByTheme]`, `[makeover.themes.*]`, `[locate.groups]`, `[vihitor]`,
`[ryomengyo]`, `[vihitorLesser]`, `[ryomengyoLesser]`, `roadGuardians.bosses` and `bounty.bossTitles`. Any of them you had
changed was moved into this folder on the first start (files that say "Moved here from config/stodd/*.toml").

## Recipes

* **Make cities never float or sink**: `islands/city.json` = `{ "elevation": "ground" }` (and the same for `city_future`, ...).
* **Cities as often as before 3.9.2** (3.9.2 made them a quarter as common): `islands/city.json` = `{ "share": 0.125 }`,
  `city_future.json` = `{ "share": 0.05 }`, `city_primitive.json` = `{ "share": 0.04 }`, and Night City
  `cyberpunk.json` = `{ "weight": 18 }`. Or scale all three city types at once with `city.rarity` in world.toml.
  Changing how common a type is changes which type the islands not generated yet get: best in a new world.
* **More floating islands of one type**: `islands/wild.json` = `{ "elevation": { "sky": 0.4 } }`.
* **Higher sky islands with a wider cloud sea**: `islands/sky.json` = `{ "terrain": { "height": 220 }, "clouds": { "width": 90 } }`.
* **A new dressed island type**: `/stodd content new island frost like crystal`, edit `islands/frost.json` (name, share,
  biome, paint, landmarks), restart.
* **A new city type**: copy `examples/island_city.json` to `islands/`, change it, restart.
* **Wake the Drunken Captain with a drink of your own**: `bosses/drunken_captain.json` = `{ "id": "drunken_captain", "tuning": { "boozeItems": ["stodd:rum", "somemod:honey_wine"] } }`.
* **No rite at the castle (the ring alone)**: `bosses/ruined_sorcerer.json` = `{ "id": "ruined_sorcerer", "tuning": { "wards": false } }`.
* **Rename a boss / change its title or bounty**: `bosses/vihitor.json` = `{ "name": "...", "title": "...", "bounty": 1000000000 }`.
* **A boss of your own on every Skull Cove**: copy `examples/boss_custom.json` to `bosses/`, set `entity`, stats,
  `spawn.islandTypes: ["skull"]`, `/reload`, try it with `/stodd boss summon <id>`.
* **A modded boss as a route boss**: `bosses/ignis.json` = `{ "id": "cataclysm:ignis", "spawn": { "routeTiers": [5, 6] } }`.
* **A boss of another mod roaming the route**: `bosses/my_boss.json` = `{ "kind": "mod", "entity": "somemod:big_bad", "title": "Big Bad's Bane",
  "spawn": { "levels": [8, 14], "prefers": ["ember"] } }`, `/reload`.
* **Meet a roaming boss later (or earlier)**: `bosses/naga.json` = `{ "id": "twilightforest:naga", "spawn": { "levels": [5, 10] } }`.
* **Fewer (or none) of a 3.10 island type**: `islands/spider.json` = `{ "weight": 1 }` (or `{ "enabled": false }`). Best in a new world.
* **Ryujin's title or bounty**: `bosses/ryujin.json` = `{ "id": "stodd:ryujin", "title": "...", "bounty": 5000000000 }`; his fight itself is set in
  `[ryujin]` of progression.toml; `laughTale.finalBoss = false` puts the chest of the One Piece back without him.
* **Stop one boss roaming**: `{ "id": "mutantmonsters:mutant_creeper", "spawn": { "levels": [] } }`. All of them: `routeBosses.roaming = false`.
