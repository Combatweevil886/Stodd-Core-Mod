# Developing STODD Core (read this first)

STODD Core is ONE jar: Java classes (no Java sources survive except the ones in this kit), KubeJS scripts it installs,
data packs and assets. This kit (`stodd_dev/` inside the jar) has everything needed to change it from the jar alone:
the sources of the 3.9 classes, the bytecode patcher, the build script, the tests and this guide.

## Start of a session

```sh
mkdir tree && cd tree && unzip -q ../stodd_core-X.jar      # the jar from the project files
sh stodd_dev/build.sh . ../stodd_core-NEW.jar              # rebuilds, runs every check, writes the jar
```

`build.sh` needs `java`/`javac` 17+ (21 is fine), `node` and `python3`. Network is not needed.

## Where things live

| what | where |
|---|---|
| **island types** (built-in) | `stodd_content/islands/*.json` - one file per type, listed in `stodd_content/index.txt` |
| **bosses** (built-in) | `stodd_content/bosses/*.json` |
| the field reference users read | `stodd_content/README.md` (copied to `config/stodd/content/README.md`) |
| examples | `stodd_content/examples/` (+ `index.txt`) |
| every other setting's default | `embedded/kubejs/server_scripts/stodd/00_config.js` **and** `stodd_config/schema.json` (keep both in step: the schema is what the .toml files and the Config screen show) |
| the scripts | `embedded/kubejs/server_scripts/stodd/*.js` (installed to `kubejs/` on start, listed in `embedded/index.txt`: `S` = replaced every start, `C` = config, kept when edited) |
| structure templates | `data/stodd/structures/city/*.nbt` (city blocks), `data/stodd/structures/isle/*.nbt` (landmarks) |
| biomes, worldgen JSON | `data/stodd/worldgen/`, `packs/stodd_world/` (the island world pack), `embedded/kubejs/data/` |
| damage types | `data/stodd/damage_type/*.json` (3.13: `limitless`, Ryujin's true damage) and the vanilla tags that make one bypass armour, Resistance and so on: `data/minecraft/tags/damage_type/*.json` (`"replace": false`); its death message in `assets/stodd/lang/en_us.json` (`death.attack.<message_id>`) |
| the guide book | `assets/stodd_core/patchouli_books/grand_line_almanac/` |
| version | `META-INF/mods.toml`, `META-INF/MANIFEST.MF`, `embedded/version.txt` |
| the Grand Line chart (seed map page) | `stodd_dev/map/` - `gen.js` (the generator in JavaScript), `data.json`, `page.html`; `python3 stodd_dev/map/build_page.py` writes `grand-line-chart.html` (see `stodd_dev/map/README.md`) |

### How a setting reaches the code

```
00_config.js defaults ── .toml files (config/stodd/*.toml, read by Java StoddConfig) ──┐
                                                                                        ├─► global.stodd.cfg (scripts)
stodd_content/ + config/stodd/content/ ── Java stodd.core.content.Content ──────────────┘    │
        │                                       │                                            └─► 02_rules.js → StoddApi.configure
        │                                       ├─► StoddConfig.value(path)  (Java readers: SkyField params, ...)   → WorldRules (Java)
        │                                       └─► TypeRules (world generator: sky / sunken share per type, city kind)
```

* `Content` compiles every definition into the settings the code already read before 3.9 ("the overlay"):
  `islandThemes`, `islandNames`, `waystones.styleByTheme`, `makeover.themes/landmarks/sky.*`, `city.styles`, `locate.groups`,
  `skyIslands`, `deepIslands`, `vihitor`, `ryomengyo`, `vihitorLesser`, `ryomengyoLesser`, `drunken_captain`,
  `ruined_sorcerer` (3.11; a scripted boss's `tuning`, flattened), `roadGuardians.bosses`,
  `bounty.bossTitles`, plus `islandTypes` (id → whole definition) and `bossDefs` (custom / spawning bosses).
  These paths are **owned** by the content (`Content.OWNED`): they are not in the .toml files.
* `01_content.js` lays `Content.scriptJson()` over the script config after the .toml values, then runs `stoddDerive`.
  Without Java (tests) it uses the built-in copy that `build.sh` writes into it.
* Java code that reads an owned path gets it through the patched `StoddConfig.value()`.

### Java packages (in the jar; no sources except `stodd/core/content`)

| package | what |
|---|---|
| `stodd.core.gen` | pure Java, no Minecraft: `Route` (the 8000 x 100000 route, its nodes), `SkyField` (lifted / sunken islands, cloud sea, streams), `IslandFinder`, `WorldRules` (themes, bands, city styles, isle themes - built from 02_rules.js), `IslePlanner`, `CityPlanner`, `GuardianPlan`, `LogPoseBrain`, `OriginRules` |
| `stodd.core.mc` | Minecraft-bound: structures (`IsleStructure` kinds waystone/deep/cloud/sky/isle, `CityStructure`, `GuardianStructure`), pieces, density functions (`SkyDensity`, `RouteDensity`), blocks, Log Pose item, commands |
| `stodd.core.config` | `StoddConfig` (the .toml files, schema.json), `Toml`, `Json` |
| `stodd.core.content` | **3.9, sources here**: `Content`, `TypeRules`, `Lenient` (JSON with comments), `Nbt` (template sizes). **4.0.2**: `Content.applyToggles` - the island type switches, `[islandToggles]` in `config/stodd/world.toml`. `StoddConfig.load` reads the content BEFORE its .toml files, so `Content.readToggles` reads that one table from the file itself (`Toml.parse`; a `/stodd config set` or an edited file reloads both). A switch set to false is exactly `"enabled": false` in the type's file (true leaves the file's own); a hidden type (One Piece) is never switched off; if the switches would leave no ordinary type that needs no mod (no share, not hidden, weight > 0), `wild` stays on (the scripts' `pickTheme` has nothing to roll otherwise). Grounds now go with their biomes: every type's `ground` is handed over with its biome list (`IslandBiomes.setGrounds(grounds, groundLists)`), switched on or not, so a mixed isle's Nether and End biomes keep those grounds with the Nether or Ender Isle off. The keys are written by `tools/gen_island_toggles.py` (build.sh, every build): the schema table and the `00_config.js` block between its marker lines, one per built-in type that is not hidden |
| `stodd.core.gen.Smooth` | **3.9.2, source here**: the ground tidier's rules (blend round a flattened rectangle, clear leaves no log holds), pure Java, tested by `test/TidyTest.java` |
| `stodd.core.mc.Tidy` | **3.9.2, source here**: hands Smooth the world; called from `CellGroundPiece` / `GuardianPiece` (Patch392, through `TidyHook`) and from the scripts (`S.tidyGround`); compiled against `stubs/` |
| `stodd.core.mc.TidyHook` | **3.9.3, source here**: what the pieces actually call - Object parameters, catches every Throwable (even `Tidy` failing to load or link), so world generation never breaks because of the tidier |
| `stodd.core.mc.LogPoseHook` | **3.9.4, source here**: what a right click with the Log Pose does (Patch393): nothing with one mode, and never from the off hand |
| `stodd.core.mc.LogPoseText` / `stodd.core.gen.PoseWords` | **3.10, source here**: the Log Pose bar (Patch394): the next island's name (a lifted / sunken one says so) and its compass direction, nothing else |
| `stodd.core.gen.IslandClimates` | **3.12, source here**: the biome families. A type's `climate` becomes a temperature / humidity band (`band()`), and `value()` puts every point of its islands inside it (smooth noise, so the family still varies); the land and sea round a lifted or sunken island are never colder than `thaw` (-0.4: no ice). `RouteClimate.compute` ends in `adjust()` and `SkyDensity.fieldFor` hands each world's `SkyField` to `track()` (both Patch396). Also `laughStreamGap()` for Patch396's Laugh Tale part. Pure Java, tested in `test/WorldTest.java` |
| `stodd.core.gen.IslandBiomes` | **3.12, source here**: a type's `biomes` list (the Nether and Ender isles): `typeAt()` (which listed type the island at x z is), `pick()` (which biome of the list: a warped Voronoi of ~144-block patches). Pure Java |
| `stodd.core.mc.IslandBiomeSource` / `IslandBiomesHook` | **3.12, source here, against `stubs/`**: a `BiomeSource` wrapping the overworld's own (vanilla multi-noise + TerraBlender). Registered as `stodd_core:islands` from `StoddRegistry.register` (Patch396, through the hook, which catches everything); at `ServerAboutToStartEvent` (HIGH, before any level exists) it runs TerraBlender's `LevelUtils.initializeBiomes` itself, looks the lists up in the biome registry, builds the chunk generator's features-per-step for its biomes plus these (a mod whose features cannot be ordered is left out, and logged), and swaps the generator's biome source and features-per-step by reflection. It answers with the base biome except on the land of a listed island (ocean ids are kept, so the sea round an island and under a floating one stays). Its codec writes `{type: stodd_core:islands, base: ...}` and reads back the base alone. Any failure leaves the overworld as it was. **3.14** (`agree`): a brought-in biome whose features are in another order than the overworld's (the Twilight Forest's forests) has each step sorted to the overworld's order (its own features after, stable) and the chunk generator's settings getter is swapped for one that returns those sorted settings: decoration places features in one global order and only asks a biome whether it has each, so the same features land, and Blueprint's later re-sort (it asks the generator's getter) sees the sorted lists too. Only if the sort still fails is a namespace dropped, as in 3.12. **3.14.2**: `status()` (what `install` did, in words: the types and their biome counts, what was sorted, left out or missing; or why it is off) and `isIslandSource(source)`, for `/stodd test isles` / `isle` |
| `stodd.core.mc.IslandGround` | **3.14, source here, against `stubs/`**: the feature `stodd_core:island_ground` (registered from `IslandBiomesHook.register`, a `DeferredRegister` on `ForgeRegistries.FEATURES`), added first-come to the raw-generation step of every biome by `data/stodd/forge/biome_modifier/island_ground.json` (`forge:any`). In a chunk with a biome that has a ground (`IslandBiomes.groundByBiome()`: an island type's `ground` over its `biomes`) it swaps the vanilla blocks of the surface rule for the dimension's own, column by column from the top down `depth`, only where the biome at that height is the island's. Blocks are looked up at run time (`ForgeRegistries.BLOCKS`, `"ns:id[prop=value]"`): a missing mod leaves the vanilla block, logged once. 16 biome cells are looked at first, so a chunk without such an island costs almost nothing. Any Throwable switches it off. **3.14.2**: `status()` (on, how many biomes have a ground, chunks changed since the game started, blocks missing; or why it is off), for `/stodd test isle` **4.0.3**: the magma barrier (the Nether isle's lava where it would meet water) counts only water that stays water. The chunks are swapped one at a time, so the water over a chunk's edge was often the same lake or river, not swapped yet: every lava lake and river had a line of magma along each chunk edge. `turnsToFluid` asks of a block over the edge what the swap there will do (the column's top in a biome with a ground, within its depth, its palette turning the block into a fluid). Tested by `test/ground/GroundSeamTest.java` |
| `stodd.core.mc.IslandBiomeSurface` | **4.0.2, source here, against `stubs/`**: TerraBlender hands each biome first to the rules of its namespace - for `minecraft` its copy of the vanilla overworld rules (grass and dirt on top) - and only what those leave to the noise settings' own rule, so the vanilla Nether and End biomes of the Nether / Ender isles came out netherrack and end stone under grass. At ServerAboutToStartEvent (`IslandBiomeSource.install` calls `install(generator, keys)` once the island biomes are in) it puts STODD's whole surface rule first for the island lists' biomes, through TerraBlender's API: in its default rules (`setDefaultSurfaceRules`, the `minecraft` namespace) and in the rules of any mod namespace it holds that has such biomes (its private `surfaceRules` map: BOP's Nether biomes). STODD's rule is the noise settings' own record component (never `surfaceRule()`, which TerraBlender answers with its wrapper); only the island biomes that rule names itself (`named()`: every `ResourceKey` reachable through its rule and condition objects - SurfaceRules' own records and any mod's - and their lists) are put first, so an island biome it has nothing of its own for (an Alex's Caves isle's, if that mod gave TerraBlender rules) keeps its mod's; if no biome can be read from it at all, every island biome is put first; what TerraBlender had is remembered once a game (a second world is not wrapped twice); its rules already built for a world (`namespacedSurfaceRuleSource`, by name) are cleared. `status()` is in `IslandBiomeSource.status()` (`ground rules: ...`). Tested by `test/surface/SurfaceTest.java` against a stand-in TerraBlender of the real API's shape |
| `stodd.core.gen.RouteWeave` | **4.0.3, source here**: woven routes. `Patch403R` renames `Route$Path.x` (a chain's course: 4.0.2's straight lane) to `stodd$straight` and gives `Path` a new `x` that calls `RouteWeave.x`: each chain drifts sideways at its own slope (0.3 - 0.85 blocks east or west per block south, the chains alternating, a quarter the other way) with a long S-curve and a short wiggle on top, folded back (`fold`, a ball between two walls) between `lo` and `hi` - inside the Calm Belts by 120 blocks plus 1.45 x the largest island radius - so it sails long diagonal legs and crosses the other chains; it leaves Dawn Island (the fan) and makes for Raftel (the approach) as before. The constructor's `add` inside its chain loop is replaced by `RouteWeave.add`: in the open sea (1500 blocks clear of the fan and the approach), from a chain's third island on, another chain's island within `max(200, 0.4 x gapMin)` is taken instead (a shared island; never one already shared, and a chain shares at most one island in four); an island of its own crowded by another chain's (closer than `1.45 x (r + r') + 140`) or by its own chain's (closer than `0.75 x gapMin`) moves across its leg 40 blocks at a time, either side, up to 960, then straight away from the nearest, never out of `lo` - `hi`, keeping the least crowded place tried (`Route.separate` then shrinks what is still close). `link` (after the constructor links the chains) gives a shared island both chains' next islands (its own chain's first) and its own chain's prev; `before(route, node)` lists every island leading to one. Which worlds: `route.style` (`auto` / `weave` / `straight`) and `setWorldStyle` (from `RouteStyle`); `summary(route)` for `/stodd route info`. Pure Java (the route's private `add` and the renamed course through method handles). Tested by `test/RouteTest.java` |
| `stodd.core.mc.RouteStyle` | **4.0.3, source here**: which worlds weave. `RouteDensity` keeps a `Route` made when the world's `RandomState` is built, so the style is settled at `ServerAboutToStartEvent` (`IslandBiomeSource.onServerAboutToStart` calls `decide(server)` first). The world's `data/stodd_route_style.txt` says `weave` or `straight`; without it a world with no saved chunk (`region/` holds no .mca) is new (`weave`), any other is from before 4.0.3 (`straight`, its islands stay put), and the answer is written down. The world folder is found by reflection alone (no Minecraft names: `MinecraftServer`'s public method taking a `LevelResource` and returning a `Path`, called with each of that class's constants, the shortest path wins). `route.style = "weave"` / `"straight"` overrides it for every world. Tested by `test/RouteTest.java` (`decideIn` on new and old folders) |
| `stodd.core.mc.OverworldOnly` | **3.12, source here**: `CellGridPlacement.isStructureChunk` asks it first (Patch396): STODD's cell structures start only in the overworld. Needed since `#stodd:has_structure/cells` holds the Nether's and End's biomes for the Nether / Ender isles. **3.12.1**: a dimension is the overworld if its noise router has the sky-island density (`Worlds.skyField`) **or** its biome source is the one `IslandBiomeSource` remembered at server start (3.12 asked only the source, so a mod rebuilding the overworld's generator later switched every STODD cell structure off: no cloud seas, domes, waystones or cities). Each decision is logged once: `[STODD Core] cell structures (...): ON/off for a dimension with <source class> (...)`. Pure reflection |
| `stodd.core.gen.SkyStreams` | **3.12.1, source here**: a sky island's Knock-Up Streams outside its cloud sea. `SkyField.skyStreams` asks `along()` how far out a stream's centre goes (until its nearest land is `cloudWidth` + 1 + `skyIslands.streamGap` + its radius away) and `check()` whether the spot will do (Patch397); a negative gap gives the old placement. `near(field, x, z, R)` gives the scripts each stream round a point with the spot on the clouds where its top sets you down (9 ints a stream). Pure Java, tested in `test/WorldTest.java` |
| `stodd.core.gen.GuardianSpecs` | **3.11, source here**: the road guardian sites added after 3.10 - the Captain's Wreck (`drunken_captain`) and the Ruined Castle (`ruined_sorcerer`): template, cage, size, pedestal, cage and arena offsets. `GuardianPlan.specOf` asks it first (Patch395) |
| `stodd.core.api` | `StoddApi`: what the scripts call |
| `stodd.core.addon` | origins / power-mod rules enforced in Java |
| `stodd.core.bundle` | **4.0, source here**: `Bundled` - the mods built into this jar. `smoothSailing()` (Eureka! Ships installed?) is what Smooth Sailing's constructor asks first (`PatchSmoothGate`); `leftovers()` names an old `stodd_chrome-*.jar` / `smoothsailing-*.jar` still in `mods/` (logged; 79_bundled.js tells operators). Pure Java, reflection only |
| `stodd.chrome` | **4.0, source in `stodd_dev/chrome/src`**: `StoddChrome`, the `@Mod("stodd_chrome")` of STODD Chrome (compiled against the stub of Forge's `@Mod`). Everything else of STODD Chrome is data, written by `stodd_dev/chrome/tools/gen_chrome.py` |
| `com.combatweevil886.smoothsailing` | **4.0, prebuilt** (from `smoothsailing-1.0.0.jar`; sources: github.com/Combatweevil886/Eurkea-Addon): Eureka: Smooth Sailing, with `smoothsailing.mixins.json` / `.refmap.json` at the top of the tree and `MixinConfigs` in `META-INF/MANIFEST.MF`. Its mixin plugin skips each mixin whose target class is missing; `PatchSmoothGate` makes `SmoothSailing.<init>` return at once without Eureka. Do not recompile it here |

The `gen` and `config` classes load without Minecraft: they can be run in tests (see `test/WorldTest.java`).

### The scripts

| script | |
|---|---|
| 00_config | defaults of every non-content setting; lays the .toml values over them |
| 01_content | lays the content definitions over the config; derives settings (`stoddDerive`: `city.rarity` scales the city types' shares, `makeover.rarity` the dressed ones'; **3.14.3**: a `plain` special type - the dimension isles - is scaled by neither. Before, an old world.toml with `makeover.rarity = "none"` gave every dimension isle a share of 0, so 02_rules made no band for it and the generator, which takes the scripts' rules, never made one; `test/rarity_mock.js`, and `IsleTest check <root> <rules>` on those rules) |
| 02_rules | builds the world rules handed to Java (`StoddApi.configure`) |
| 05_util / 06_discover | shared helpers (`global.stodd`), which power-system mods are installed, active island types |
| 10-35 | origins, chrome, water, powers, levels (3.10: the apex, levels 15-20), mastery, haki/sorcery, level links, domain clash, 26_origin_kits (3.10: each origin's signature traits and its Active Power key ability), combat (3.10: no player damage cap), bounty (3.10: a boss always pays), skyborn |
| 25_domain_clash, 3.13.1 | Conqueror's Haki against **every** domain by one rule (higher STODD level shatters, the same level clashes for `clashTicks`, lower breaks against it). A plain Jujutsu Craft domain (any creature with its `domain_expansion` effect) is judged at `stodd_domain_level` from its persistent data if set, else its boss level (`stodd_blvl`), else `mobLevel`. A scripted boss registers its own domain with `S.registerDomain(fn)` (`fn(user, range)` returns `[{ e, level, name, active(), cancel(by), hold(on, outcome) }]`; `S.domainSources` is the same list): its entry replaces the plain JJK one for that creature, so a boss whose domain is JJK's own is judged once, by its script. `hold(true)` suspends the domain for a clash, `hold(false, 'won' \| 'lost')` ends it (on 'lost' `cancel` has already run). Users and owners are compared by UUID. Registered: 57_ryomengyo (Malevolent Shrine, `ryomengyo.domainLevel`), 58_ryujin (Unlimited Void / Boundless Void, `ryujin.domainLevel`) |
| 27-29, 4.0 origins | `27_cyber_origin`: the Cyberware User. Edgerunner clamps the base capacity to 160-320 and its Max Load is base x tier x Epimorphic x (1.3 + 0.1 x amp) while `project_edgerunner:inmunosupresion` is on, so the origin's base command is held at 320 (`S.cyberCapacityTarget` wrapped; `S.cyberCapacityTotal` is the real target) and a hidden Immunosuppression of `S.immunoAmplifier(target, max_capacity_without_immuno)` lifts it (`CyberwareCapacityService.recomputeAndPersist` after). Cyberpsychosis held at zero through `CyberpsychosisRuntime.debugSet*` / `clearAllManualSymptoms`. `/stodd chrome [graft|ungraft n]`: extra Skeleton implants written into `installed_components` as `stodd_graft_skeleton_N` (re-asserted every 10 checks if the Ripperdoc drops them). `28_origin_luck` (cfg.originLuck: chests a player opens first / Lootr once per player, monster and boss kills; pools from the item registry by namespace and regex), `29_spawn_kits` (cfg.spawnKits, `S.kitVerdict(origin, id)`; 15_powers' JJK purge keeps books for `sorcery: 'path'` roles), `29_water_gear` (cfg.waterGear). The Weakling (cfg.weakling4) is applied in `stoddDeriveWeakling` (00_config.js): no level cap of its own, `traits.weakling.allStart`, slots compressed to 20 levels, `originMaxHit.weakling` for the damage cap. Client: `client_scripts/stodd_keybinds.js` sets one shared key layout once (marker `config/stodd/keybinds.json`; `global.stoddKeyPlan`). Mock: `test/origins4_mock.js` |
| 40_islands | island registry, themes of islands, mob culling by theme (3.12: Jujutsu's mods on gloomwood / oldgrowth, Malum on woodland, the rest ungated; the sea counts as `oceanTheme` = wild), "Now entering". **3.14.2**: `S.dimIsleAt(level, x, z)` (`IslandBiomes.typeAt` through `Worlds.of(level).skyField`): on a dimension isle `S.allowedAt` lets its own creatures (and its `hosts`') spawn floating or not - before, the always-floating Aether and Blighted isles turned the Aether's away ('nothing themed on a sky island', `sky.minY` 150); `S.skyInfo` keeps theme Sky but carries `isle` (the type) and says it in its label. 53_locate: a target with a type that floats by its file (`lifts`) also looks among the floating islands and matches them by `isle`. 02_rules: a band is `on` only for an active type (its mod installed), as in 40_islands |
| 45-54 | waystones, spawn, Log Pose, cities (old script builder), ore tiers, makeover (old builder), locate, world check |
| 55_fight_kit | 3.11: `S.fightKit(opt)` - what a scripted fight needs (positions, hits, cones, bodies, the boss bar, moves as little state machines with `choose` / `moveTick`, bolts, loot, the pedestal cooldown); the 3.11 guardians are written with it. **3.12.1, two KubeJS 6 rules**: `event.cancel()` throws and leaves the handler at once, so it is always the handler's last line; and every event hands the script a new wrapper of the same entity, so `a === b` is false for one mob - compare with `K.same(a, b)` (by UUID; 58_ryujin has its own `same`). `K.isSpawning()` is true while `makeBody` adds the boss, so a spawn guard does not throw the new body out. **3.14.4, a third rule, checked in KubeJS's own Rhino (rhino-forge 2001.2.3)**: a Minecraft object is a Java object, and setting a property it does not have throws (`Java class ... has no public instance field or method named ...`) - 3.11's `makeBody` ended with `e.stoddCustom = ...`, so it threw after adding every body: no guardian fight ever started in game and the sleeping captain was made again every 2 s. Keep script state in JS objects (`f`, maps by UUID), never on an entity. (And `===` does hold between two wrappers of the same Java object there; `K.same` stays as the safe way.) Also 3.14.4: `K.place(e, x, y, z, yaw, inWorld)` moves anything the way 56_vihitor.js's `place` does (KubeJS's `setPosition` first; `moveTo` with 5 numbers is not found in game) - use it, never `teleportTo` / `moveTo` directly; the bar is a `ServerBossEvent` (`barShow(f, name, textColor, barColor, sub)`, `barTick(f[, share])`), `K.music` / `K.stopMusic`, `K.lightning` (only shows), `K.shake`, `K.ring`, `K.near` / `K.sweep` (bodies near a point; strays thrown out), `K.bounty` / `K.berries`. Both guardians have an entrance (`introTick`, `f.intro` counts its ticks, `INTRO` long; untouchable and AI off, the bar filling) and bring a body back that something else took away (`bodyGone`) |
| 55_boss_powers | **4.0**: `S.bossPowers` - the other mods' own techniques for any scripted boss. `.jjk`: Jujutsu Craft cast the way its mobs cast (counters reset, `skill` = n, its `cursed_technique` effect; the effect's tick picks the technique by `floor(skill / 100)`: 1 Sukuna 105 Dismantle / 106 Cleave / 107 Fuga / 120 Malevolent Shrine, 2 Gojo, 5 Okkotsu 503 / 504 / 507 Thin Ice Breaker / 510 Rika / 515 Pure Love / 520 Authentic Mutual Love - checked with `javap` on `CursedTechnique*Procedure`), `track` (the technique entities a body owns, STODD's hit on whoever they catch; looks in `st.level`, the fight's level), `wait` (nothing within 40 ticks -> the boss draws its own), domains, `clearOwned`. `.tpp`: True Prime Piece's Ope Ope / Doku Doku Photon effects (`photon fx photon:<name> entity ...`), sounds and harmless status effects, ids from its jar, each checked in the registry. `.ramp`: the 4.0 'stronger the closer to death' curve (Vihitor's and the Drunken Captain's `desperate*` tuning). 57_ryomengyo (4.0): Dismantle / Cleave / Fuga / Malevolent Shrine are Jujutsu Craft's own (`jjk`, `jjkDomain`, `jjkDomainShare`); 59_captain (4.0): the Ope Ope no Mi, drunk (ROOM first, Shambles, Takt, Mes, Injection Shot, Counter Shock, Gamma Knife; `misfire`, `misfirePerDrunk`, `hiccupBreak`); 59_sorcerer (4.0): Yuta's technique (Thin Ice Breaker, strikes, Rika, Pure Love), Authentic Mutual Love registered with 25_domain_clash (`domainLevel` 12) and the Doku Doku no Mi (Venom Demon: Hell's Judgement). `guardians_mock.js` shares its `Math` with the scripts and seeds `Math.random`, so a run is reproducible and a check can fix the dice |
| 56 / 57 / 58 | Vihitor / Ryomen-Gyo fights (and their lesser copies, since 3.11 only for older worlds' temples and shrines); 58_ryujin (3.10, redone in 3.11): Ryujin, the final boss of Laugh Tale - the podium wakes him, three bodies, his domain, the chest after; 3.11 added his Haki (Armament always, Conqueror's presence, Sovereign's Will, Heaven Splitter; no Observation) and dark magic (Hellfire, Abyssal Chains, Soul Rend, the Legion of the Damned, the Black Sun). **3.13, the Limitless**: with Jujutsu Craft his Blue / Red / Hollow Purple / domain are that mod's own, cast the way its Gojo mob casts them (`cast(f, n)`: the counters reset, `skill` = 200 + n - 206 Blue, 207 Red, 215 Purple, 220 Unlimited Void - and its `jujutsucraft:cursed_technique` effect on him; that effect's tick runs the technique with `Mob.getTarget()` as the target). `jjkTrack` finds the technique entities he owns (persistent data `OWNER_UUID` = one of his bodies, `f.ids`) every 2 ticks and lays STODD's hit on whoever they catch (`TECH`); `jjkWait` falls back to his own drawn move when nothing appears within 40 ticks, and a cast stuck over 240 ticks is stopped. `hit` = raw damage x `might` plus `trueHit`: a share of max health on `stodd:limitless`, and whatever still turns it aside (the apex, kits, Haki, other mods) comes off health anyway, never the last point. `healClamp` (every tick): a per-player store (`healStore` of max health, refilled at `healPerSecond`, not inside his domain); healing beyond it is taken back, absorption first. The domain's sure hit reads JJK's effects: the player's own `domain_expansion` holds it off, `simple_domain` / `falling_blossom_emotion` blunt it. `ryujin.jjk = false` keeps everything his own. **3.13.1**: his domain is registered with 25_domain_clash (`voidStands`, `voidShatter`: closed - JJK's effect taken off him - and shut for `domainBreakTicks`; `voidHold`: closed while a clash runs, open again at once if he wins); `inVoid` (no healing store refill) only while it stands |
| 58_ryujin, testing (3.11) | `/stodd ryujin summon [sovereign\|hybrid\|dragon]` (op) starts a test fight where you stand, anywhere; a plain `/summon stodd:ryujin` (or `_hybrid`, `_dragon`) becomes one where it was summoned. A test win marks nothing slain and opens no chest. Laugh Tale's no-spawning rule (63_laugh_tale.js `quiet`, also `S.laughQuiet`) lets through `stodd_allow` (persistent data or tag), his bodies and the Legion of the Damned; 3.13: and Jujutsu Craft's own entities that carry an `OWNER_UUID` (techniques, domains, shikigami of anyone fighting there) |
| 59_captain / 59_sorcerer | 3.11: the guardians of Roads II and I - the Drunken Captain (booze at the Captain's Keg in his wreck) and the Ruined Sorcerer (the four wards and the Promise Ring at the Bride's Coffin in his castle; the Bride fights beside him) |
| 60-70 | (70, 3.12: a road whose record names a guardian it no longer has - an older world's lesser boss, never beaten - is handed to its guardian: `staleRec` / `retire`, then built as usual; failed roads of older versions are tried again once, `v` 3120) downgrade template, route world, poneglyphs, Laugh Tale (3.12: `carryOff` throws a player - and their boat, remounted with `/ride` - from the top of a stream across the gap onto the ring; `liftShips` sets ships down across it), route bosses (boss islands, island-type fights and the 3.9.1 roaming bosses), guide, fog, test commands, island levels, waystone plazas, road guardians (70: which boss guards which road, its site, the cage; `S.roadGuardianSites(server, boss)` for the fight scripts, `S.roadGuardianBeaten` to free the road) |
| 70, 3.12.1 | the old structure comes down too: `retire` first razes the old guardian's Drowned Shrine / Sacred Temple (`OLDK`, `razeCommands`: air above its ground, its arena filled, the island's own ground on top, `RB.tidy` round it; 2 fills a tick, never with a player inside, chunks force-loaded), then hands the road over. A road 3.12 already handed over (a built record with `gen` false and no `razed`) is looked round once for the old seal floor (`sweepOld`: a 6-block grid within 150 blocks, `stodd:shrine_seal` / `stodd:temple_seal` below y 160); the disc's middle gives the template's origin, the new lair's box is left alone, then `razed` 1. `roadGuardians.razeOld = false` keeps old structures |
| 71_custom_bosses | custom bosses from `bosses/*.json` (kind custom): spawning, boss bar, loot, `/stodd boss` |
| 72_content | `/stodd content` |
| 73_summon_loot | 3.10: summoning items (ours and the boss mods') in natural chests (`ServerEvents.chestLootTables`) |
| 76_isle_test | 3.14.2: `/stodd test isles [type]`, `/stodd test tp isle <type> [n]`, `/stodd test isle` (op). The islands come from the generator itself: each route node's island (`skyField.rawIslands().islandAt`) and its type `WorldRules.get().themeAt(cx, cz, scriptSeed)` - what `IslandBiomes.typeAt` gives the biome layer - so floating isles are listed by their type (the Log Pose calls them Sky). `tp isle` goes to the island's peak (high over a floating one, then `spreadplayers` onto it) and skips the island you stand on; `isle` reports the type, the biome and block under you against the type's list and `ground`, and `IslandBiomeSource.status()` / `IslandGround.status()` |
| 78_isle_fauna | **4.0.3**: an island type's `fauna` (the six Alex's Caves isles): every `dimensions.isleFaunaEvery` ticks (each player at its own tick, by a hash of the uuid) a player on such an island with fewer than its `cap` of those creatures within `isleFaunaRadius` gets one group (by weight) brought in by `summon` with the tag `stodd_fauna`, 24 - 48 blocks off (the defaults) on the island's own ground (or in its water, `"in": "water"`), never on another island; `max`, `night`, Peaceful. `S.isleFaunaOf(type)` (the usable list, logged once per type), `S.isleFaunaTick(p)`. Mock: `test/fauna_mock.js` |
| 81_voyage_loot | **4.0.3**: better finds further along the Grand Line. At server start every item is sorted into five rankings - charms (a curios slot tag, or Artifacts / Relics / Nameless Trinkets / ...), by rarity; weapons and spears, by attack damage (up to `maxAttack`); armour, by protection and toughness for its slot; Devil Fruits - leaving out `exclude` (creative, debug ...). The level of the waters (68_island_levels.js) picks where in a ranking a find comes from (`S.pickRanked`: the bottom at Dawn Island, the top by Raftel, a fifth of it either way, one in twelve from further on). A loot chest opened the first time (a Lootr chest once per player) holds a find with `chests[0]` - `chests[1]` chance, a second from level `second`, a third from `third`; a boss drops `bossFinds` from `bossBonus` levels on; a monster now and then (`monsters`). Fruits only for an origin that may eat one, and more often later (`fruitLate`); an item of a power system the origin may not use is picked again. `/stodd voyage`. Mock: `test/voyage_mock.js` |
| 82_village_paths | **4.0.4**: Dawn Island's village (61_route_world.js) is put down with `/place structure` on land that has grown its plants, and vanilla lays a village's streets on each column's surface height (`GravityProcessor`, `WORLD_SURFACE` in a running world), which counts plants and leaves: the street blocks landed on the short grass and flowers (one up), on tall grass's top half, in tree crowns, and vanilla's one-in-ten street grass became bumps. `S.villagePathPlanner(W, x, z, R, fresh)` is pure (`W.top`, `W.id`), steps a budget of columns at a time: the columns whose top is `dirt_path` or `grass_block`; a street block with plants / leaves / snow / air under it moves onto the ground (the plants under it and leaves right over its new place go; over a trunk, water or a building it is only taken away); one straight on the ground moves down when the open ground round it (1 / distance², non-street columns, vanilla's street grass left out) is mostly lower: in a `fresh` village grass under it means it was laid on top (0.34), else 0.6; later (`/stodd village repair`) 0.55, since grass spreads under street blocks and dies under grass. Grass bumps next to a street: on plants always, on the ground by the same test. `S.villagePathsRepair(level, x, z, tell, fresh)` runs it as a job (2400 columns, then 600 blocks a tick; unloaded chunks skipped). 61_route_world.js starts it 5 ticks after placing the village (`routeWorld.villagePaths`), and now waits until every chunk within 96 blocks of the spot is loaded, checks `/place`'s result and does not count a try while the chunks are not loaded. `/stodd village repair [here]`. Mock: `test/village_mock.js` |
| 55_boss_powers, 4.0.5 | **True Prime Piece's own fruit moves** (`TPP.move(body, name, at)`): `stodd.core.mc.ModMoves` turns the boss to look from his eyes at `at` (`aim`: yaw, head, body, pitch by reflection, SRG then plain names) and calls `net.mcreator.trueprimepiecetwo.procedures.<name>Procedure.execute(...)`, its arguments filled from its signature (LevelAccessor, then x, y, z, then the Entity). Its fruit data is a player-only capability that reads as defaults for a mob (mastery 0, no cooldowns, not transformed); the Ope Ope moves need the ROOM effect, which its ROOM (`Opespecial`) gives to everyone inside; `Injectionshotskill` and the other sword moves need a `#minecraft:modswords` item in hand (`TPP.equip`, the Kikoku, drop chance 0). Passengers it puts on him (the Venom Hydra) get NoAI so they do not steer him. `TPP.rooms` / `closeRoom` (its `Roomowner` number on both), `TPP.ride` (an entity of its own summoned on him, NoAI, killed after `ticks`: Ryujin's `bolobreathbeam`). The Uo Uo moves (`Dragon1-6`) also check `transform` / `zoanform`, which a mob cannot have, so Ryujin keeps 4.0's projectiles. A move that fails is logged once and the boss draws his own; `tppRealMoves: false` in a boss's tuning turns them off. 59_captain (`realMove`): Opespecial, Shamblesskill (the swap with you), Taktskill, MESSkill, Injectionshotskill, Countershockskill, GammaSkill; the real ROOM is `realRoomRadius` (25) round him and closes with his. 59_sorcerer: Venomskill4 (Hydra), Venomskill2 (Chloro Ball, one per target), Venomskill5 (Hell's Judgement). The bosses keep their own blows with the moves (same tick: vanilla's hurt cooldown keeps the larger), and skip their look-alike drawing |
| stodd_startup, 4.0.5 | **Facing**: `stodd.core.mc.Facing.sync` from both `render` and `scaleModelForRender` (`stoddFacing(builder, what)`): the stand-in's body AND head take the real entity's head yaw (the client works a mob's body yaw out from its movement, up to 75 degrees off the server's while it stands; the head is what the server sends), plus pitch, hurt and death time, age; the old JavaScript copy is the fallback. (`stodd/core/client/BossFacing`, from 3.x without source in the repo, still copies the body yaw at the start of each frame for Vihitor / Ryomen-Gyo; ours runs later in the frame and wins.) **Move animations**: `tools/import_move_anims.py <tree> <jjc player_animation> <tpp player_animation>` copies the players' animations of Jujutsu Craft and True Prime Piece into the bosses' animation files as `jjc_*` / `tpp_*` (head / arms / legs by name; the player's whole-body bone onto the bone the legs hang from, its yaw dropped; the torso left out; offsets scaled by hip height / 12; Ryomen-Gyo's second arms follow the first; hold animations cut to their last key, all `hold_on_last_frame`, played with `thenPlay`); the pose maps name them. Ryujin's dragon keeps `STODD_RYUJIN_DRAGON_POSES` |
| 55_boss_powers / 57 / 58 / 59, 4.0.6 | **Jujutsu Craft domains on a boss**: its `DomainExpansionCreateBarrierProcedure` charges 20 ticks (`cnt3`), then raises the barrier until `cnt1` >= max(34, `DomainExpansionRadius` x 2 + 1); only then is `jujutsucraft:domain_expansion` added and `skill` set to 0 (`J.domainOpenTicks(level)` = 20 + that, about 65). Which domain `DomainActiveProcedure` draws is `skill_domain`, which the effect tick copies from `select` (the domain's own procedure sets `select`: 1 Malevolent Shrine, 2 Unlimited Void, 5 Authentic Mutual Love) when `skill_domain` is 0 - so `J.cast` / Ryujin's `cast` clear `skill_domain`, `Failed`, `Cover` for an X20 cast. Ryomen-Gyo holds `c.t` at 28 (the hand sign) until `J.domainUp`, then lasts `jjkDomainTicks`; gives up at open + 40. The Sorcerer's `f.dom.grace` and judge tick come from `open`; his domain's time runs from when it stands (`d.opened`). Ryujin's `voidJudge` = max(120, open + 40). A clash won: cast again, `resumed` / `opened = false` |
| 83_chart_map + client_scripts/stodd_chart, 4.0.6 | **The chart on Xaero's World Map.** The server sends each player a text chart (`I x z r state name mark` / `L x1 z1 x2 z2 r1 r2 state` / `H x z r`; states done, next, fog, plain) on KubeJS channel `stodd_chart` when it changes (`chartMap.refreshSeconds`; the game asks on `stodd_chart_req` once its map session is up). `stodd.core.mc.ChartMap` parses it, indexes it by Xaero region (512 blocks) and paints chunks (256 pixels, Xaero's packing b<<24 g<<16 r<<8 a); `attach()` puts two `ChartHighlighter`s (extends `xaero.map.highlight.AbstractHighlighter`, stub in `stubs/xaero`) into `WorldMapSession.getCurrentSession().getMapProcessor().getHighlighterRegistry()`'s private `highlighters` list (unmodifiable after the session's own `end()`, so a new unmodifiable list is set), then `getMapWorld().clearAllCachedHighlightHashes()`. Covering-outside-discovered: the chart yes, the Laugh Tale hider no. Overworld only. ChartHighlighter is loaded only by reflection, so the jar runs without Xaero |
| 59_blackbeard + 64_route_bosses + stodd_startup, 4.0.7 | **Black Beard** (fight kit). `S.blackbeardRaftel(level, n, centre, tag)` from `spawnGroup` once Raftel's bosses stand (`routeBosses.raftelCommander`): every entity with the fight's tag is his crew; his body gets `stodd_rb`, the tag and `stodd_rbn`, so the finale ends when he falls too. **Animation channel**: `ANIMS` (server) = `STODD_BB_ANIMS` (startup) - the count of `minecraft:light` in his HEAD slot is 1 + the index (0 = walk/idle/attack); `anim(f, name)`, cleared when no move runs; drop chance 0. Texture by name marks (\u2726 `_p2`, \u2716 `_lost`). **Logia** (`bossHurtHook`): 0 unless `touchable(f)` (lost, `touchUntil`: man down / overload) or `hakiTouch(p)` (busohaki, domain_amplification, a `touchWords` item); no responsible player and no attacker: 0; crew hit by him: 0 unless lost. **Thresholds** (`bossDamageHook`): `lostAt` -> `loseControl`; while lost the floor is lostAt - lostBreak and `lostTaken` >= lostBreak -> `awaken` (phase 2, `f.borrowed` = the families of the whole roster). **Crew**: `familyOf(id)` by regex -> `CREW_MOVES` (name, phase-two animation, order line); `famAttack(f, family, src, p, k, own, m)` draws and damages either for a crewman (x0.85) or for him; `order` (tether, flash-teleport behind the fighter when > 6 away, setTarget, the attack), `rally`; deaths by `EntityEvents.death` or the tick's poll (`manDown`: 'gone' if removed alive). Real TPP moves by `TPP.move`: Light1-6skill, Lightspecial, Quakeskill, Rampageskill, Devastateskill, SeaQuakeSkill, Guraspecial. `prismWhirl` sets m.noFace and turns him 36 degrees a tick; the kit's turnRate is 60 |
| 64_route_bosses, 4.0.3 | a boss island's boss (`bossIslandChoice`, `S.routeBossChoice`): its tier's pool (weight 1.5) and every roaming boss whose levels take the island's (island level + `islandLevels.bossBonus`; on a city only those that prefer it), weighted by `weight` (x2 on a type they prefer), drawn by a per-world, per-island hash; never the same as the boss picked for one of the three boss islands before it on its chain (`prevBossNodes`, through `S.routeNow().chainNodes`). Kept per island (`bossPick`); a boss the game refuses is forgotten so another is drawn. `routeBosses.islandVariety = false` = 4.0.2's first usable group of the pool |
| 40_islands, 4.0.3 | the spawn gate let Alex's Caves' creatures onto one of its six isles only, the Candy Isle (a namespace mapped to one theme: the last `claim`); now a namespace maps to every theme that claims it (`S.themesOfNamespace`), and a creature standing in a biome of one of those types (`TYPE_BIOMES`, the biome at its feet: a cave under an ordinary island) is let in too. The same bug sent the Twilight Forest's creatures to one mixed isle alone and Aether Redux's to the Blighted Isle alone |
| 79_bundled | **4.0**: the mods built in. STODD Chrome's rare implants in the deepest chests (and now and then an endgame one; `chromeLoot`: `enabled`, `rareChance`, `endgameChance`, `lateIsleChance`), `S.chromeImplants()` / `S.chromeRare()` (only ids that exist) for other scripts, and the operators told about an old separate jar |
| 75_dimension_lock | 3.14: every dimension but the overworld is sealed. `global.stoddTravel` (Forge's `EntityTravelToDimensionEvent`, forwarded from `stodd_startup.js`) cancels travel into a sealed dimension for anything (a player, a vehicle with one, a mob) and tells the players where that world's islands are; every 40 ticks a player in a sealed dimension is sent home (`execute in <dim> run tp`: their respawn point if its dimension is open, else the world spawn). `dimensions.allow` (exact ids or `ns:*`) stays open: by default Jujutsu Craft's cursed spirit storage and Edgerunner's dream, which are part of those mods' working. `bypassCreative`, `sendHome`, `lock` |
| 77_routes | **4.0**: every player's route. `RouteChain` / `RouteGoal` beside `Lock` in `PlayerPersisted.stodd_logpose` (and `stodd_routes` in the server's data: uuid -> chain, for the balance and `/stodd route list`). On first join (or the next join in an older world) a chain is given (`poneglyphs.routeAssign`: balanced = random among the least used; a player already at sea keeps the chain they sail) and on Dawn Island `Lock` points at its first island. `leadTo(p, road)`: the route becomes the Road Poneglyph's chain and `Lock` the island of that chain nearest the player and not behind (`entryOf`; none when they already stand on that stretch: the Java Log Pose follows the chain from `lastNode`). 62_poneglyphs.js calls `S.routeLeadFromStone` (the nearest unread Road Poneglyph ahead), `S.routeLeadFromRoad` (read or read again after its guardian: the next unread one) and `S.routeLeadOn` (all read: on along the chain to Raftel); plain `/stodd route` (61) ends with `S.routeShowMine`. `/stodd route lead / choose / follow / accept / set / list`. `test/route_mock.js` |
| 74_sky_streams | 3.12.1 (**installed only since 3.14**: it was missing from `embedded/index.txt`; `build.sh` now fails when an embedded file is not listed): the sky islands' Knock-Up Streams (outside the cloud sea since 3.12.1): `liftShips` carries a Valkyrien Skies ship in a stream up 6 blocks a step and at the top sets it down on the clouds with its crew; `carryOff` throws a player (and their boat) at the top onto the clouds. Streams from `SkyStreams.near` through `Worlds.of(level).skyField`; an older stream inside the clouds is left alone. `/stodd test sky` (op): the lifted island, cloud sea, streams and dome round you |

## Common changes

### A new built-in island type
Since 3.12 the built-in types are biome islands (`kind: plain` with a `climate` or a `biomes` list); the dressed types of
3.9 / 3.10 were retired (`Content.RETIRED`: a user file that only changed one of them is left out with a warning, and so
is a tweak into their tables). Their landmark templates are still in `data/stodd/structures/isle/` (the dressed kind
still works for users) and `tools/gen_isles.py` still writes them.
1. Add `stodd_content/islands/<id>.json` (copy a similar one; see the README for fields). Give it the next `order`
   (after the last: new types must come AFTER the existing ones or existing worlds' islands change type).
   * `climate`: temperature and humidity bands (`IslandClimates.band`); the families' bands should not overlap much, or
     two families give the same biomes.
   * `biomes`: any biome ids. A biome whose ground the overworld's surface rule does not know (the Nether's, the End's)
     needs a rule in the three copies of `noise_settings/overworld.json` (`data/minecraft`, `packs/stodd_world`,
     `embedded/kubejs/data/minecraft`; keep them identical), with vanilla blocks only. Watch for features that do not work
     outside their dimension (`minecraft:end_gateway_return`: removed by `data/stodd/forge/biome_modifier/no_return_gateway.json`).
   * `minDistance` only works with a `share` (special types: `WorldRules.themeAt` ignores it for weighted ones), and a
     plain special type is "on" by kind (02_rules.js / 40_islands.js, 3.12).
2. Add `islands/<id>.json` to `stodd_content/index.txt`.
3. Roaming bosses' `prefers` (`bosses/route_bosses.json`) name types: add the new one where it suits.
4. `build.sh`. The equivalence check will list the new settings (expected), nothing else.

### A new built-in boss
* **A boss another mod adds**, met along the route: one line in `stodd_content/bosses/route_bosses.json`
  (`entity`, `title`, `spawn.levels` = the island levels it fits, `spawn.prefers` = island types; `bossBar` if its mod
  draws none). Pick the levels by its strength: base health ~150 → levels 2-8, ~300 → 6-12, ~500 → 10-16, 800+ → 14-20.
  `build.sh`'s mock checks every level keeps enough bosses. Read entity ids from the mod's jar (`assets/<ns>/lang/en_us.json`
  keys `entity.<ns>.<id>`), never guess them.
* A boss that is "an entity with stats, loot, title, where it appears": a `kind: custom` file in `stodd_content/bosses/`.
  No script needed (71_custom_bosses.js runs it; 64_route_bosses.js places it).
* A boss with its own abilities: a script on `55_fight_kit.js` like 59_captain.js (or 58_ryujin.js: one health pool
  over several bodies). Give it `stodd_boss_id` / `stodd_boss_name` in its persistent data (bounty and title),
  `stodd_fixedlvl` if boss levels must not change it, and a `kind: scripted` entry (add its id and config section to
  `Content.SCRIPTED`, the section to `Content.OWNED`; its file's `tuning` becomes `cfg.<section>`, `xp` → `xpOrbs`).
  Register its entity in `startup_scripts/stodd_startup.js` (`createCustom` on a Zombie base, a pose → animation map,
  `stoddLesserTexture` for a `_p2` texture once the name carries ✦, `newGlowingGeoLayer` for `<tex>_glowmask.png`).
* Its model (3.11): `tools/geomodel.py` - bones, cubes, per-face UVs at a reduced texel density and painted materials
  (cloth, scales, metal with circuit lines, hair, skin, membrane, bone, fire; ragged or seamed edges, runes, glow), one
  call writes the geo, the texture, its `_p2` variants and the glow mask. `tools/gen_guardians.py` (the captain, the
  sorcerer, the Bride, their blocks and items) and `tools/gen_ryujin.py` (his three bodies, the wings) use it; run them
  from the tree with `python3 -I`. `tools/preview_geo.py <geo> <texture> <out.png>` renders front, 3/4, side and back
  views - look at every change. GeckoLib, as these tools write it: the model faces north (-z), its right side is -x,
  and a bone's rotation is applied X first as Rz(-rz)·Ry(ry)·Rx(-rx) (`geomodel.rot` does the same); an animation's
  rotation adds to the bone's rest rotation; animations naming a bone the model lacks are dropped.

### A new road guardian
Roads I and II are guarded since 3.11 by the Ruined Sorcerer and the Drunken Captain; III and IV still by Ryomen-Gyo and
Vihitor. To give a road a guardian of its own:
1. Its site: a 47 x 47 template with three ground layers and the floor at y 3 (`tools/gen_guard_sites.py` builds the
   wreck and the castle and checks the pedestal block, the empty 5 x 5 x 5 cage room and the wards), and its numbers in
   `GuardianSpecs.java` (`Spec(kind, template, cage, size, foot, clearAbove, maxSlope, pedestal, cage, arena)`) **and**
   `SPEC` / `BOSS` in 70_road_guardians.js. The world generator places it with rotation 0.
2. Its boss file in `stodd_content/bosses/` with `guardsRoad` (1-4), and its fight script: find its sites with
   `S.roadGuardianSites(server, boss)`, and on its fall call `S.roadGuardianBeaten(server, boss, f)` and set the pedestal
   cooldown (`K.setCooldown`: pd `stodd_<boss>.cooldowns['minecraft:overworld|x|y|z']` is what proves the win).
3. Older worlds: a road whose built record names another boss and is still locked is handed over (3.12,
   `staleRec` / `retire` in 70_road_guardians.js): the old cage and pedestal go and the new site is built by commands.
   A road already won keeps its record (`roadGuardianAt` reads the built record first).
4. `test/GuardTest.java` (the spec against its template) and a mock like `test/guardians_mock.js`.

### KubeJS's Rhino is not node (3.14.3)
The mocks run the scripts in node; the game runs them in KubeJS's Rhino (rhino-forge 2001.2.3). It has every `Math`
function the scripts use but **no `Math` constants**: `Math.PI`, `Math.E`, `Math.LN10`... are `undefined` there (node has
them, so no mock ever failed). 3.14.2's `/stodd test isles` printed "23038 blocks undefined" (`compass`), and every angle
made from `Math.PI` was NaN: the Log Pose bearing, the spawn and waystone ring searches, the bosses' facing and rings,
the bounty rounding (`Math.LN10`). 3.14.3 writes the numbers, and `build.sh` fails on any `Math.<CONSTANT>` in a script.
To try a script line in the real engine: the Rhino jar from the pack, gson and commons-lang3 on the class path,
`Context.enter()`, `initStandardObjects()`, `evaluateString`.

### A new dimension isle (3.14)
The Twilight, Twilight Wilds, Aether, Blighted and Distortion isles are the pattern:
1. An island type with a `biomes` list of the dimension's biome ids (read them from the mod's jar:
   `data/<ns>/worldgen/biome/*.json`), `requiresMod`, and `elevation` (the Aether floats). A new `order` after the last.
2. Its ground. The overworld's surface rule names vanilla blocks only - a block of a missing mod in
   `noise_settings/overworld.json` breaks the whole world - so a dimension whose ground is vanilla (the Twilight Forest
   but for deadrock) gets its biome-gated rules copied in, vanilla blocks only (all three copies), and a dimension with
   its own blocks gets a `ground` map in the type (vanilla block -> its block; per biome under `"biomes"`), swapped in by
   `IslandGround` before ores and plants.
3. The biomes into `#stodd:has_structure/cells` (`{"id": ..., "required": false}`), so waystones and cloud seas start there.
4. Feature order: `tools/featorder_fix.py --base <overworld biome mods' jars> --add <the mod's jar>` says whether its
   biomes conflict with the overworld's order and whether `IslandBiomeSource.agree`'s sort clears it (offline, from the
   jars: BOP, BWG, Regions Unexplored, Nature's Spirit and The Great Outdoors stand in for vanilla's order).
5. Its dimension's name and where its islands are in `WHERE` in 75_dimension_lock.js (the message), and the README.
6. (3.14.2) `test/IsleTest.java` checks every type with a biome list on four real routes: add the new id to its first
   check. In game: `/stodd test isles` (the layer's status, how many, the nearest), `/stodd test tp isle <id>`, then
   `/stodd test isle` on its land (biome and ground).

### A new field in island type / boss files
1. `Content.java`: add it to `FIELDS` (so it is not reported as unknown) and to `compile()` / `compileSky()` /
   `compileDeep()` / `compileBosses()` with `put(path, value, kind, id, field)` (the provenance lets old .toml values
   and `/stodd config set` messages find it).
2. Document it in `stodd_content/README.md`.
3. The code reads it from `cfg.<path>` (scripts) or `StoddConfig.get().value("<path>")` (Java).

### A new structure built by a script
Call `S.tidyGround(level, x0, z0, x1, z1, groundY, margin)` (62_poneglyphs.js) after building it: the ground round the
rectangle is blended in and the leaves of the trees it replaced are cleared. A worldgen piece that flattens ground: call
`TidyHook` (never `Tidy` directly) at the end of its `postProcess` (see Patch392).

A script that builds something only when a player arrives (the route boss ring, Poneglyphs) must never wait silently for
perfect ground: look further out, then settle for less (the boss ring's light ring), and record why it is waiting where a
command shows it (`/stodd bosses`, `/stodd poneglyphs`) and in the log. 3.9.3 fixed route bosses that never came because
the ring wanted flat, open, dry ground and gave up without a word on cities, centrepieces and hills.

### A new setting that is not about island types or bosses
Add it to `00_config.js` (default + comment) and to `stodd_config/schema.json` (the same default and comment) so it
appears in the .toml files. Or, for a script-only list that need not be in the .toml, just `00_config.js` (users can
still change it with a tweak file).

### The mods built in (4.0)
STODD Chrome (`stodd_chrome`) and Eureka: Smooth Sailing (`smoothsailing`) are extra `[[mods]]` entries in
`META-INF/mods.toml`, with their own mod ids so worlds and configs keep working. Their dependencies are not mandatory, so
the jar loads without Edgerunner / Palladium / Eureka. Forge refuses two copies of one mod id, so the old separate jars
must be deleted (the change notes and `Bundled.leftovers()` say so).
* **An implant**: `stodd_dev/chrome/tools/gen_chrome.py` (`IMPLANTS`); a new `special` needs code in
  `stodd_dev/chrome/script_template.js` and a check in `stodd_dev/chrome/tools/test_chrome.js`; its texture from
  `gen_chrome_art.py`. `build.sh` runs `gen_chrome.py` (it rewrites the items, models, recipes, tags, lang and
  `data/stodd_chrome/kubejs_scripts/stodd_chrome.js`, and the implant list in 79_bundled.js) and `test_chrome.js`.
* **Smooth Sailing**: its classes are prebuilt. A new version: replace `com/combatweevil886/`, the mixin json and refmap,
  `data/vs_eureka/` from its jar; `PatchSmoothGate` re-applies the gate (it fails loudly if the constructor changed shape).

### Changing a Java class without its source
There is no decompiler and no Minecraft on the build machine. Three ways that work:
* **New code in a new class** (`stodd.core.content` style), compiled against the jar (`javac -cp <tree>`). It may use
  `gen`/`config` classes.
* **New code that uses Minecraft** (`stodd.core.mc.Tidy`): compile against `stodd_dev/stubs/` - tiny stand-ins for the
  Minecraft / Forge classes with only the members called, by their SRG names (`m_8055_` = getBlockState ...). Take the
  names from the jar's own classes (`javap -c -p` one that does the same thing): `build.sh` runs `tools/McRefCheck.java`,
  which fails the build if a stub-compiled class uses a Minecraft name no other class in the jar uses - or that is
  not listed in `tools/mc_names_verified.txt` (3.12: names checked by hand against another mod's jar that calls them,
  e.g. BCLib's or TerraBlender's; give the jar and class in the comment). Keep the pure logic
  in a `gen` class (testable offline, like `Smooth`) and the Minecraft side thin; catch `Throwable` round it so a wrong
  name switches the feature off instead of breaking world generation. Call it from world generation through a small
  hook class with Object parameters (`TidyHook`): an error loading or linking the real class is thrown at the call, so
  only the caller can catch it. Package-private fields of `stodd.core.mc` pieces can be read from a class in the same
  package.
* **Patch the bytecode** with the JDK's own ASM (`jdk.internal.org.objectweb.asm`, see `src/patch/Patch390.java`):
  find the exact instructions, insert a call to your new class, fail loudly if they are not found. `Patch396` (3.12) has
  four parts: `RouteClimate.compute` returns through `IslandClimates.adjust`, `SkyDensity.fieldFor` passes its field to
  `IslandClimates.track`, Laugh Tale's stream centre is `ringOut + streamR + IslandClimates.laughStreamGap()` (was
  `ringOut + streamR - 1`, the stream touching the ring) and its no-spawn zone widens by the same, and
  `StoddRegistry.register` starts with `IslandBiomesHook.register(bus)`; two more: `GuardianPlan.DEFAULT_LIST` (the road
  guardians when the config gives none) is 3.11's list instead of 3.10's lesser bosses, and
  `CellGridPlacement.isStructureChunk` asks `OverworldOnly.allowed(state)` first. `Patch397` (3.12.1) has one part:
  `SkyField.skyStreams`'s stream distance (`land + radius + 10`) becomes `SkyStreams.along(...)` and its test
  (`distanceToLand > max(radius + 12, cloudWidth - radius)`) becomes `SkyStreams.check(...)`. `Patch403R` (4.0.3, the
  woven routes): `Route$Path.x` is renamed `stodd$straight` and a new `x` calls `RouteWeave.x`; `Route`'s constructor
  calls `RouteWeave.begin(this)` before each chain's course, its `add` inside the chain loop (one of its six `add` calls:
  the start island, Raftel, Laugh Tale and the others are left alone; the patch fails if it does not find exactly that)
  becomes `RouteWeave.add`, and `RouteWeave.link` runs after the chains are linked; idempotent like the others. Read classes with
  `EXPAND_FRAMES`, write with `COMPUTE_MAXS`; a new branch target needs an `F_NEW` frame. Look at code with
  `javap -c -p -cp <tree> <class>`. Patch390 was applied to 3.8.8's classes once; the 3.9 jar already contains its
  result - write a new PatchNNN for new patches and run it on the current classes. Make a new patch idempotent (it sees its
  own call and does nothing) so `build.sh` can run it every time, as it does `Patch395` (`GuardianPlan.specOf` asks
  `GuardianSpecs.specOf` first: 3.11's guardian sites), `Patch394` (the Log Pose bar through
  LogPoseText), `Patch392` (TidyHook at the end of
  `CellGroundPiece.postProcess` and `GuardianPiece.postProcess`; on 3.9.2's classes it moves the direct Tidy calls over)
  and `Patch393` (`LogPoseItem.use` calls `LogPoseHook.use(player, sneaking, hand)` in place of `LogPose.cycle`). A patch
  that pushes a value must raise `maxStack` before ASM's analysis (`COMPUTE_MAXS` sets it again on writing).
* Classes in `gen` / `config` can then be loaded and exercised in a test (they verify on load: `java -Xverify:all`).

### A new setting in the .toml files
The island type switches (`[islandToggles]`, 4.0.2) are not added by hand: `tools/gen_island_toggles.py` writes one per built-in type on every build.
`tools/schema_add.py <schema.json> <after-path> <entries.json>` inserts keys into `stodd_config/schema.json` after an
existing one, keeping the file's exact format. A default written into players' .toml files stays there: to change a
shipped default that existing files already hold, add the change as a new key (as 3.10 did with `originKits`), or retire
the old value in `StoddConfig.RETIRED` (numbers only).

## Checks (`build.sh` runs them all)
* every script parses (`node`), every class in `stodd_content` compiles; 3.14: every file under `embedded/kubejs` is
  in `embedded/index.txt` (the installer copies only what it lists);
* `tools/check_equivalence.py`: the script config and world rules of this build against `baseline/cfg-4.0.8.json`
  (the last release's). It prints every setting that changed - read the list, it should be what you meant; when it is,
  `KEEP=1 sh stodd_dev/build.sh ...` keeps the new one as `baseline/cfg-new.json`: rename it to the new version's name
  and point `build.sh` at it;
* `test/ConfigTest.java` (fresh config, user files, migration of an old .toml; 3.12: retired types stay retired) and
  `test/WorldTest.java` (the sky / sunken share per island type on a synthetic island field, city kind; 3.12: every point
  of a family island in its band, frostbound / nether on the ground and end always floating, no frozen land or sea at a
  raised island, the band parser, `IslandBiomes.typeAt` / `pick`; 3.12.1: every sky island has its stream, none in the
  cloud sea, each in a cloud cell (so it is built) with a landing spot on the clouds);
* `test/road_mock.js` (3.12): 70_road_guardians.js with a flat mock world - a generated Captain's Wreck found and
  recorded (and found again by 59_captain.js through `S.roadGuardianSites`); a world from before 3.11 whose Road I is
  still held by the Drowned Prince handed over (old cage and altar gone, the Ruined Castle built by commands, the stone
  moved into it; 3.12.1: the old shrine razed first - air above its ground, its arena stone, grass on top - and on a
  road 3.12 already handed over the leftover shrine found by its seal floor and razed, the castle untouched); a beaten
  old road left alone; a road an older version gave up on tried again once;
* `test/IsleTest.java` (3.14.2): the REAL route (`Route.of` with this build's settings, as `RouteDensity` makes it) for four
  seeds: every dimension isle type comes out, never nearer than its `minDistance`, `ground` types never lifted or sunk,
  floating types floating (at least 80%), and `IslandBiomes.typeAt` gives the island's type at its centre, peak and land
  round it, and no other island a list; with a type's band off (its mod missing) no island is of it. `IsleTest dump <root>
  <seed>` writes one route's islands as JSON for `test/isle_mock.js`;
* `test/isle_mock.js` (3.14.2), on that dump: 76_isle_test.js (the summary, the list, `tp isle` to the nearest / next / n-th
  peak at the right height, `isle` on the Aether's own ground, unswapped grass, a foreign biome, a Twilight Wilds
  thornland, an ordinary island, the sea); 40_islands.js (`dimIsleAt`, the Aether's and Redux's creatures on a floating
  Aether / Blighted isle, the Twilight Forest's on the Twilight isles, others turned away, a floating ordinary island
  still taking none; the floating isles' labels); 53_locate.js (`locate aether` / `tp` up in the sky, `twilight` on the
  ground only, `sky` unchanged); 02_rules.js (the bands of types without their mod off, nothing moved). 3.14.1's scripts
  fail its checks on the floating isles' creatures, labels, locate and bands;
* `test/dimension_mock.js` (3.14): 75_dimension_lock.js - travel into the Nether, End, Twilight Forest, Aether, Distortion,
  Another Overworld and any mod's dimension cancelled, the player told (once in chat, every time on the action bar); the
  overworld and the allowed dimensions open; a mob and a boat with a player stopped; creative and spectator pass;
  players found in a sealed dimension sent to their bed, to the world spawn without one or with a Nether anchor; `ns:*`,
  `bypassCreative`, `sendHome`, `lock` off. `test/WorldTest.java` (3.14): the dimension isles' lists, every isle with a
  list named by `typeAt`, and `IslandBiomes.groundByBiome` (a biome's own ground over its type's, depth, biomes with
  nothing to swap left out);
* `test/sky_mock.js` (3.12.1): 74_sky_streams.js - a player and a player in a boat at the top of a sky island's stream
  set down on the clouds, a ship rising 6 blocks a step with its crew and set down deeper in at the top; a player still
  rising, one beside the stream, a horse, a ship beside it and an older stream in the clouds left alone; the settings;
* `test/laugh_mock.js` (3.12): Laugh Tale's streams clear of the ring - a ship, a player and a player in a boat at the
  top are carried across onto the ring (the boat remounted), a mount that is not a boat and a player still rising are
  left alone;
* `test/boss_mock.js`: 71_custom_bosses.js and 64_route_bosses.js with a mock game (route tiers, island-type
  encounters, the summon command, and the 3.9.1 roaming bosses: which islands get one, which boss fits the island's level
  and type, the encounter, its level, bar and chest; 3.9.3: a ring on an island with no open ground, all water, chunks not
  loaded, a boss that does not appear, Peaceful);
* `test/kits_mock.js` (3.10): every origin kit's traits, the six actives, the last-stand saves, Soul Harvest, the XP
  bonus; a boss pays its title and bounty when its damage names nobody, when it vanishes without a death event, once only,
  and not when it only unloaded;
* `test/ryujin_mock.js` (3.10): the podium wakes Ryujin once, his health for the fighters, Infinity and Armament Haki,
  every move of each form without an error, the thresholds between bodies (a huge blow stops there), the domain only in
  the second form, the flying dragon, his fall opening the chest, a fight nobody stays for ending; 3.11: his demonic
  moves across the three forms; 3.13: his health with `might`, Infinity at 85% and what goes through it (Haki, Domain Amplification), `trueHit` (cancelled
  or reduced, it is taken anyway; absorption counted once; never the last point), the healing store and its refill;
* `test/ryujin_jjk_mock.js` (3.13): the same fight with a fake Jujutsu Craft that answers a cast (its effect + `skill`) with
  the technique's entity, or the domain: Blue, Red, Hollow Purple and Unlimited Void cast as skills 206 / 207 / 215 / 220,
  the share each takes, a cast that brings nothing out falling back to his own move, the sure hit against Simple Domain and
  a domain of one's own, no healing store refill inside the domain, the domain gone with the old body;
* `test/domain_clash_mock.js` (3.13.1): 25_domain_clash.js - plain JJK domains at mobLevel, boss level and
  `stodd_domain_level`, out of range, your own domain; a registered domain on a creature that also has JJK's effect judged
  once by its own entry; the clash won by either side; higher and lower levels; True Prime Piece's cooldown effect as the
  burst. 3.13.0's script fails 3 of them. `ryujin_mock.js` / `ryujin_jjk_mock.js` (3.13.1) shatter, suspend and restore his
  Boundless Void / Unlimited Void through the registered entry;
* `test/guardians_mock.js` (3.11; 3.14.4: bodies and players are strict Java objects as in KubeJS's Rhino - a new property throws,
  `moveTo` with 5 numbers is not found - and the entrances, the ServerBossEvent bar, one sleeper for good, strays swept, a body
  taken away brought back, a death the event missed, `intro: false`; 3.14.3's scripts fail it as the game did): the Drunken Captain (what counts as booze, the sleeper, the keg, every move, his
  Observation dodges, booze mid-fight, Last Call, the swig, his fall: loot, the cooldown, the road freed; nobody staying)
  and the Ruined Sorcerer (the wards and their waves of dead, the ring, every move, Copy, Armament bursts, reverse cursed
  technique twice, the Venom Demon, the Bride, his fall: the wards doused, the dead gone);
* `test/GuardTest.java` (3.11): the patched `GuardianPlan.specOf` for the new and the old guardians, and each spec
  against its template (size, pedestal, cage, arena);
* `ConfigTest toggles` (4.0.2): `[islandToggles]` written into a fresh world.toml (a switch per type, none for One Piece), switched off by hand in the file (the Nether, Riftwar and Desert isles, the sky islands; a hidden type and a typo warned about): the themes off, `"enabled": false`, no sky in the generator's params, no biome lists for them, the Nether's ground still on the Emberdusk Isle's crimson forest, the report; `StoddConfig.set` / `reset` of a switch; every ordinary type off keeps Wild on. `Dump` of that world -> `test/toggles_mock.js` (00_config.js has a switch for every type; the scripts see the types off, their bands closed, Desert no longer rolled, sky off) -> its world rules -> `IsleTest toggles` (four routes: no island of those types or with their biomes, none lifted, the Ender Isles on the ground, the other types still there);
* `test/surface/SurfaceTest.java` (4.0.2): `IslandBiomeSurface` against the stubs (their `SurfaceRules` builds plain objects) and a stand-in TerraBlender (`test/surface/terrablender`, the 3.0.1.10 API's shape): the vanilla Nether / End biomes get TerraBlender's grass before and STODD's rule after, BOP's Nether biome too, the overworld's own biomes and other mods' keep theirs, a second world gets its own rule wrapped once, TerraBlender's built rules cleared and no other field, record or plain settings, no settings / no biomes; the biomes STODD's rule names read from it (also through another mod's rule round it), a mixed isle (Riftwar) with netherrack and end stone on its two halves, an Alex's Caves biome whose mod has TerraBlender rules left to them; `SurfaceTestNoTb` without TerraBlender;
* `test/RouteTest.java` (4.0.3): the real route (`Route.of` with this build's settings) for six seeds. Straight (an older
  world): every island where 4.0.2 put it (a fingerprint per seed, `GOLDEN`, taken against 4.0.2's jar: `RouteTest <root>
  <4.0.2 jar>` compares node for node with that jar's `Route`). Woven: most legs well off due south, every chain both
  south-east and south-west, inside the Calm Belts, crossing, its spacing kept (no gap under 0.45 x `gapMin`), at Raftel's
  ring; 4 - 80 shared islands, each leading on along both chains, its own first; every chain walked from Dawn Island to
  Raftel; no two islands touching (no more than on the straight route); the Road Poneglyphs, Poneglyphs, bosses and Vihitor
  placed; the same route every time. `RouteStyle.decideIn` on a new world folder and an old one, the answer written down and
  read back at the next start (the new world has saved chunks by then); `route.style` auto by default, and auto with no world
  known = straight. `RouteTest stats <root>` prints the numbers (and any islands touching);
* `test/ground/GroundSeamTest.java` (4.0.3): `IslandGround.place` itself on a stand-in world (the stubs, with a `BlockPos`
  that keeps its place: `test/ground/stub`) - a 4 x 4 chunk Nether isle with a lake across eight chunk edges and a river
  out to the sea, generated chunk by chunk in twelve orders: all its water ends as lava, no magma at a chunk edge, a magma
  rim where the river meets the sea, the sea still water. 4.0.2's IslandGround leaves ~750 magma blocks along the edges;
* `test/fauna_mock.js` (4.0.3): 78_isle_fauna.js and 40_islands.js - every Alex's Caves isle's list (mods missing left
  out), groups on the island's own ground or in its water and never on another island or the sea floor far off, the cap
  and `max`, night creatures, Peaceful, one look per player per interval, and the spawn gate letting each isle's own
  creatures in (4.0.2 let Alex's Caves' onto the Candy Isle only, the Twilight Forest's onto a mixed isle, Aether Redux's
  onto the Blighted Isle), a cave biome of the mod under an ordinary island;
* `test/voyage_mock.js` (4.0.3): 81_voyage_loot.js - the rankings (an axe is a weapon, a pickaxe is not; nothing over
  `maxAttack` or excluded; the trident a spear; relics the rarest charms), weakest near Dawn Island and best by Raftel,
  fruits more often later and never for an origin that may not eat one, finds per chest by level, the finds put in the
  open chest, a Lootr chest once per player, bosses and monsters;
* `test/waystone_mock.js` (4.0.8): 45_waystones.js and 69_waystone_plaza.js with Waystones' registry empty (a fresh feature-placed stone is not in it): one stone to an island (STODD's own `stodd_ws` record is checked too, `duplicateRange` 48 round the centre, 32 round a spot), one plaza (`plazaNear`), `/stodd waystone dedupe`; `test/chart_map_mock.js` (4.0.8): 83_chart_map.js draws the way really sailed (recorded route islands, oldest first) and what lies ahead from the Log Pose's lock along the lock's own chain (`after(r, n)`), and sends within a second when `signature(p)` (Lock, Seen size, RouteChain, RouteGoal) changes;
* `test/blackbeard_mock.js` (4.0.7): the animation lists (server = startup = his file), the entrance, the logia, his crew's orders and the flash of light, the fallen never brought back, MAN DOWN, LOST CONTROL (60% and the last man), TWIN AWAKENED with the crew's moves, the Twin Cataclysm, the overload, the Prism Whirl's full turn, TPP's real moves, Raftel's hand-off and tags, his fall; `tools/gen_blackbeard.py` makes his model and textures (run `import_move_anims.py` after it);
* `test/chart/ChartMapTest.java` (4.0.6, against `stubs/xaero` and the stand-ins in `test/xaero`): ChartMap's colours, shapes, regions, tooltips, attaching to an unmodifiable highlighter list once per session; `test/chart_map_mock.js`: what 83_chart_map.js sends (sailed / next / fog / nothing further / never Laugh Tale, leads onto another chain, on change only, defaults = schema). `test/guardians_mock.js` and `test/ryujin_jjk_mock.js` (4.0.6): a domain's barrier takes ~65 ticks, the bosses wait for it, `skill_domain` cleared;
* `test/FacingTest.java` (4.0.5): `Facing.sync` on look-alikes with SRG and plain field names; `test/ModMovesTest.java`:
  `ModMoves.run` fills a procedure's arguments from its signature, reports a missing class and an exception as text,
  `aim`'s yaw and pitch; `test/pose_anims_check.js`: every pose of every boss names an animation in its model's file, and
  the imported `jjc_*` / `tpp_*` moves only move bones the model has; `test/guardians_mock.js` with a stand-in
  `ModMoves`: the Captain's and the Sorcerer's real moves called, aimed at the player, their blows still landing, the
  look-alikes not drawn as well, the real ROOM's 25 blocks and its closing, the Kikoku, the Hydra with NoAI;
  `test/ryujin_mock.js`: the Bolo Breath beam riding on him;
* `test/village_mock.js` (4.0.4): 82_village_paths.js on a terraced island with short grass, flowers, pink petals, tall
  grass, a tree over a street, a house, a farm and a pond across a street; three streets laid the way `/place` lays them
  (on the top block, one in ten as grass, planks on water). Every street block laid on plants or leaves ends in the ground
  with nothing on it, the ones laid level with the ground and everything off the streets are untouched (the tree keeps
  its trunk and its crown but the street's own blocks, the planks stay), a second run changes nothing; the same as
  `/stodd village repair` in an older world (grass dead under the bumps, spread under the level street blocks); the
  in-game job (heightmap, blocks, ticks) and its report;
* `test/boss_mock.js` (4.0.3 too): six chains of boss islands - no boss island has the boss of one of the three before it
  on its chain, most have different bosses (8 different on 36 islands with `islandVariety` off, 31 with it on), roaming
  bosses fight on boss islands at levels that fit them, a boss whose mod is not in the pack never picked;
* `test/TidyTest.java`: the ground tidier on a synthetic hillside (slopes, leaves, a house and a pond left alone, chunk by
  chunk in any order = all at once; `TidyHook` never throws, even with no Minecraft classes to load; 3.10: the Log Pose's
  words - a lifted or sunken island's name, compass directions);
* `test/poneglyph_mock.js`: which islands get a Poneglyph, and where it stands when the ground by the waystone is built on
  or wooded;
* `tools/McRefCheck.java`: the stub-compiled classes use only Minecraft names the jar already uses;
* `stodd_dev/chrome/tools/test_chrome.js` (4.0): STODD Chrome - every implant registered with the Ripperdoc in a real body
  slot, tagged, its recipe from components that exist, the config written and read back, every special effect (dodge, Second
  Heart, mark, camo, Chronos, arc, feast) and nothing without the implant;
* `test/map_check.js`, `test/map_boss_check.js` (with `test/MapDump.java`): the Grand Line chart's generator matches the mod
  node for node (route, islands, types, floating / sunken, woven and straight), its baked settings (`map/data.json`) match
  the mod's, and its boss plan matches the boss scripts run on the same route. A change to the generator, the island types
  or the boss rules must be made in `stodd_dev/map/gen.js` too (then rebuild the page);
* `tools/RefCheck.java`: every field / method reference into a STODD class resolves (catches a patch or a new class
  calling something that is not there).
Nothing here runs Minecraft: anything that needs the game (placing structures, a fight) must be tried in game.

## Releasing
Bump the version in `META-INF/mods.toml`, `META-INF/MANIFEST.MF` and `embedded/version.txt`, build, and write a change
note `claude/stodd-core-<version>-changes.md` in the project (what changed, how it was checked, what was not tested in game).
