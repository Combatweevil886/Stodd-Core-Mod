# STODD Core 4.0.8

STODD Core is the core mod of the modpack *mods 4 stodd (season 2)*: one jar, `mods/stodd_core-4.0.8.jar`.

**Platform:** Forge 1.20.1 (Forge 47.4.20).

**What it is:** a Forge mod and an add-on to the pack's power-system mods:
- True Prime Piece (Devil Fruits and Haki)
- Jujutsu Craft (Cursed Energy)
- Malum (dark magic)
- Project: Edgerunner (chrome)
- Curios

**What it holds:**
- **The world:** a Grand Line route of islands from the start island to Laugh Tale.
  - Island types: families of the pack's biomes, Nether and Ender isles.
  - Cities, sky islands and sunken islands.
  - Knock-Up Streams and cloud seas.
- **The progression:** the ten origins and their rules, levels 1-20, mastery, Haki and sorcery, bounties and titles.
- **The bosses:**
  - Road Poneglyph guardians: the Ruined Sorcerer, the Drunken Captain, Ryomen-Gyo and Vihitor.
  - The pack's mod bosses, roaming the route.
  - Ryujin, the final boss of Laugh Tale.
- **Tools:** the Log Pose, waystones and the Grand Line Almanac guide book.
- **The scripts:** the KubeJS scripts that run all of this. The mod installs them for you.

Every setting is in `config/stodd/*.toml`. Every island type and boss is in `config/stodd/content/` (see its
`README.md`).

## Getting the jar

Every push to `main` builds the jar and runs every check. The game-ready jar goes on the `dist` branch:

**https://github.com/Combatweevil886/Stodd-Core-Mod/raw/dist/stodd_core-4.0.8.jar**

Each run under Actions also has it, as the artifact `stodd_core`.

## Install

1. Put `stodd_core-4.0.8.jar` in `mods/`.
2. Delete every older `stodd_core-*.jar` (and any `stodd_compat-*.jar`).
3. Start once, stop, and start again. The first start installs the scripts; KubeJS reads them on the next.
4. **Start a new world for a new version's world generation.** Land already generated keeps what it had.

**Since 4.0, one jar is everything:** STODD Chrome (21 Project: Edgerunner implants) and Eureka: Smooth Sailing are built
in. Delete any `stodd_chrome-*.jar` and `smoothsailing-*.jar` from `mods/` (Forge stops at load on a mod id twice).

## What's new in 4.0.8

See [changes/4.0.8.md](changes/4.0.8.md).
- **The chart on Xaero's World Map follows the Log Pose.** When a Poneglyph redirects it, the map shows the new island
  next, with the fog ahead along *that* island's chain. It updates within a second. The way sailed is drawn as the way
  you really went.
- **One waystone to an island.** No more second waystone, with its own plaza, a few blocks from the first.
  `/stodd waystone dedupe` clears one that's already there.

## What's new in 4.0.7

See [changes/4.0.7.md](changes/4.0.7.md).
- **Black Beard, the emperor of Raftel.** Raftel's finale is now his, and its bosses are his crew:
  - he points them at you and brings them to you in a flash of light, telling each which of its attacks to use;
  - a fallen man stays fallen. MAN DOWN: the bell tolls and he kneels for him.
- **Two Devil Fruits** with True Prime Piece's own moves and animations:
  - **light**, a logia: only Haki touches him;
  - **quake**.
- **Lost Control:** a phase where anyone can hit him.
- **Twin Awakened:** a second phase where he takes his crew's moves, and the Twin Cataclysm.
- He is weaker than Ryujin, who waits on Laugh Tale.

## What's new in 4.0.6

See [changes/4.0.6.md](changes/4.0.6.md).
- **The bosses' Domain Expansions are Jujutsu Craft's own, for real.** Malevolent Shrine, Unlimited Void and Authentic
  Mutual Love now open: the bosses hold the cast while the barrier rises (about 3 s) instead of calling it failed and
  closing it. The domains stand for their full time, and Conqueror's Haki and domain clashes work on them.
- **Your chart on Xaero's World Map:**
  - your own route in gold, the islands you've sailed ringed;
  - the island your Log Pose points at in coral;
  - the next three under fog;
  - nothing of Laugh Tale (painted over as sea);
  - hover an island for its name.

  `/stodd chart`, settings in `world.toml` `[chartMap]`.

## What's new in 4.0.5

See [changes/4.0.5.md](changes/4.0.5.md).
- **The custom bosses face you.** Their models now turn with their heads, which the fight scripts aim at you every tick.
  Before, the model followed the client's own guess of their body turn, up to 75° off.
- **Their technique and Devil Fruit moves use Jujutsu Craft's and True Prime Piece's own animations:** Vihitor's Gura
  Gura, Ryomen-Gyo's Dismantle, Cleave, Fuga and Shrine, Ryujin's Limitless and Bolo Breath, the Sorcerer's venom and
  domain, the Captain's ROOM, Takt and Counter Shock.
- **True Prime Piece's own Devil Fruit moves:** the Drunken Captain's ROOM (the real dome), Shambles, Takt, Mes,
  Injection Shot, Counter Shock and Gamma Knife, and the Ruined Sorcerer's Venom Hydra, Chloro Ball and Venom Demon are
  now the fruit's own moves, run as a player's are. Ryujin's Bolo Breath has its real beam.
- **More Terramity bosses:** Virtue (its last boss) and six of its big wild monsters roam the route.
- **Two Ultra Sniffers join Raftel's finale** (`routeBosses.raftelExtras`).

## 4.0.4

See [changes/4.0.4.md](changes/4.0.4.md).
- **Dawn Island's village streets are back on the ground.** The village is placed once the island has grown, and vanilla
  laid its streets on top of the grass and flowers. Now the streets are moved down into the ground right after the
  village is placed. For a village that is already placed, an operator runs `/stodd village repair`.

## 4.0.3

See [changes/4.0.3.md](changes/4.0.3.md).
- **Woven routes:** in a new world the six chains no longer run side by side due south. Each sails long diagonal legs,
  south-east then south-west, and they cross one another. Where two meet they share an island, and the Log Pose can take
  either way on from it. A world made before 4.0.3 keeps its straight routes (`route.style` in `world.toml` overrides).
- **The Alex's Caves isles have their creatures:** the spawn gate let the mod's creatures onto the Candy Isle alone, and
  most of them only spawn as a cave is made or in the dark. Each of the six isles now keeps its own creatures round the
  players on it. The same gate fix lets the Twilight Forest's creatures onto every Twilight isle and Aether Redux's onto
  the Aether isles.
- **Better loot further along the Grand Line:** loot chests, bosses and now and then a monster give charms, weapons,
  armour, spears and Devil Fruits from the whole pack, weakest near Dawn Island and the best by Raftel.
- **More varied boss islands:** a boss island now draws from all the pack's bosses that fit its level, not only a short
  list per tier, and never repeats one of the three boss islands before it on its chain.
- **No magma grid on the Nether isles' lava lakes and rivers.** Only newly generated chunks change.

## 4.0.2

See [changes/4.0.2.md](changes/4.0.2.md).
- **No more grass on the Nether and End isles.** TerraBlender gave the vanilla Nether and End biomes its overworld grass
  before STODD's own ground. STODD's surface rule now comes first for the island biomes, and a ground safety net turns any
  grass that is left into the Nether's or the End's own blocks. The mixed isles (Riftwar, Emberdusk, Duskheaven) get both
  fixes. Only land generated with 4.0.2 changes.
- **A switch for every island type:** `[islandToggles]` in `config/stodd/world.toml` (or
  `/stodd config set islandToggles.<type> false`). A switched-off type is never made.

## 4.0.1

**4.0.1 fixes 4.0.0 not starting** ("Mod Sorting failed. Detected Cycles"): the built-in STODD Chrome asked to load
after KubeJS while STODD Core asks to load before it, and Forge orders whole jars. See [changes/4.0.1.md](changes/4.0.1.md).

## 4.0.0

All the details are in [changes/4.0.0.md](changes/4.0.0.md). In short:
- **One jar:** STODD Chrome (10 new implants, 21 in all) and Eureka: Smooth Sailing are built in.
- **Bosses:**
  - every boss faces its target;
  - Ryujin: at most 10,000 health, a bigger dragon, form flips and perching, Jujutsu Craft's Blue / Red / Hollow Purple
    carving the ground, True Prime Piece's Bolo Breath and Meteor Shower;
  - Vihitor and the Drunken Captain get stronger near death, and the Captain fights with a drunk Ope Ope no Mi;
  - the Ruined Sorcerer has Yuta's techniques and domain, and venom;
  - Ryomen-Gyo casts Jujutsu Craft's Malevolent Shrine.
- **World:**
  - cloud bridges to the Knock-Up Streams;
  - no two alike islands in a row;
  - the dimension isles get their structures, with fewer End creatures and lava-only Nether isles;
  - Alex's Caves isles;
  - mixed isles on the last quarter of the Grand Line.
- **Routes:** every player gets a route, and Poneglyphs point the Log Pose to the next road (`/stodd route`).
- **Bounties and crews:**
  - every boss pays its title and bounty;
  - levels and milestones pay bounty;
  - `/titles` picks a title by number;
  - no hit above 800;
  - `/crew`: captain titles, no friendly fire, bounty multipliers, crews ranked by bounty.
- **Origins:**
  - the Cyberware User gets more Max Load, extra Skeleton slots and never cyberpsychosis;
  - the Weakling is reworked;
  - origin-themed loot;
  - no water-walking for fruit users;
  - origin-only spawn kits and icons;
  - one shared key layout.

## 3.14.4

All the details are in [changes/3.14.4.md](changes/3.14.4.md); 3.14.1 to 3.14.3 in [changes/3.14.1.md](changes/3.14.1.md),
[changes/3.14.2.md](changes/3.14.2.md) and [changes/3.14.3.md](changes/3.14.3.md); 3.14.0 in
[changes/3.14.0.md](changes/3.14.0.md); 3.13's, 3.12's and 3.11's in `changes/` too.

**The guardians of Roads I and II really fight.** Since 3.11 the shared fight kit set a new property on each body it
made (`e.stoddCustom`), which KubeJS's script engine refuses on a Minecraft entity. So every body was added and then the
fight failed to start:
- no boss bar and no attacks;
- each try at the keg or the coffin left one more body standing;
- the sleeping Drunken Captain was made again every two seconds.

Fixed, the strays are cleared, and the guardian mock now treats entities as KubeJS does (3.14.3's scripts fail it the
way the game did).

**Their entrances**, like Vihitor's and Ryomen-Gyo's:
- **The Captain:** the rum pours into him in his sleep, then a cabin-shaking hiccup. Conqueror's Haki with his title card
  and bounty, then he leaps out of the cabin onto the deck.
- **The Sorcerer:** soul fire runs from the wards into the coffin and it bursts under lightning. He rises out of it with
  the Bride's hands on his shoulders.

Their bars are now the game's own, with the bounty. Each has music, `"music"` in the boss file, and `"intro": false`
skips the entrance.

**3.14.1 to 3.14.3:**
- Roads I and II no longer go back to the retired guardians (an old `progression.toml` list).
- The dimension isles spawn even with an old `makeover.rarity = "none"`.
- `/stodd test isles`, `tp isle` and `isle` were added.
- The Aether's creatures spawn on its floating isles.
- Every angle in the scripts works in game: KubeJS has no `Math.PI`.

## 3.14.0

**The dimension isles.** The Twilight Forest, the Aether and the Distortion come out to sea as islands, as the Nether and
the End did in 3.12:
- **Twilight Isle**: the Twilight Forest's forests.
- **Twilight Wilds**: its Dark Forest, swamps, glaciers, highlands and deadrock plateau.
- **Aether Isle**: always floating; skyroot and Aether Redux's biomes on Aether grass and holystone.
- **Blighted Isle**: the Blight, floating.
- **Distortion Isle**: orderless stone, tentacles and the cursed nest.

Their ground is the dimension's own blocks, swapped in as the island is made (new `ground` field, `stodd_core:island_ground`).
Biomes whose features are in another order than the overworld's are now sorted into it instead of being left out.

**Every other dimension is sealed** (`75_dimension_lock.js`, `[dimensions]` in `world.toml`). Portals and teleports into
any dimension but the overworld take no one, the player is told where its islands are, and anyone found in one is sent
home. Two mechanic dimensions stay open: Jujutsu Craft's spirit storage and Edgerunner's dream.

**Fixed:** 3.12.1's sky-island streams script was never installed (missing from the install list); ships and players are
now carried onto the clouds, and the build checks the list.

**3.13.1: Conqueror's Haki breaks Ryujin's domain,** by the same rule as the Drowned King's Malevolent Shrine. His
domain stands at level 20 (`ryujin.domainLevel`). A higher level shatters it for 30 seconds; at level 20 the two clash
for a minute and the larger share of health left wins. The rule now covers every domain in the pack in one place:
- Jujutsu Craft's domains on any creature, judged by `stodd_domain_level` in its persistent data if set;
- each boss's own domain, registered by its script, so a boss using Jujutsu Craft's domain is judged once, by its own
  level.

**3.13.0: Ryujin fights with the Limitless:**
- **Gojo's techniques.** With Jujutsu Craft installed, his Blue, Red, Hollow Purple and domain (Unlimited Void) are that
  mod's own, cast the way its Gojo casts them. If a cast brings nothing out, he falls back to his own version.
- **The domain's sure hit** hurts. Simple Domain or Falling Blossom Emotion blunts it, and your own Domain Expansion
  holds it off.
- **Damage a level-20 player feels.** He is 1.6 times stronger, and every blow also takes a share of max health that
  armour, Resistance and the level-20 apex cannot stop. Blue takes 5% every half second, Red 18%, Hollow Purple 55%.
- **No out-healing him.** In his arena, healing is capped at 2% of max health a second, plus a store of 25% for one big
  heal. The store does not refill inside his domain.
- **Infinity** turns aside 85% of each blow. Armament Haki or Domain Amplification goes through it.
- New `[ryujin]` settings in `progression.toml`: `might`, `trueDamage`, `healPerSecond`, `healStore`, `infinityWall`
  and `jjk`.

3.12.1 fixed the Captain's Keg and the Bride's Coffin, moved sky islands' streams outside the cloud sea, razed the old
Drowned Prince's shrine and brought back the cloud seas and bubble domes (Blueprint had broken 3.12's overworld check).

3.12.0 made islands biome families, added the Nether and Ender Isles, kept ice away from sky and sunken islands and
moved Laugh Tale's streams clear of its ring. **A world opened with 3.12 needs 3.12 or later** (`stodd_core:islands` in
level.dat).

## What is in this repository

| path | what |
|---|---|
| `stodd_core/` | **the jar, unzipped**: Java classes, the KubeJS scripts it installs (`embedded/`), data and assets, the built-in island types and bosses (`stodd_content/`), and the dev kit (`stodd_dev/`) |
| `stodd_core/stodd_dev/` | the dev kit: the build script, the Java sources of the newer classes, the bytecode patches, the tests, the model and structure generators, and **[DEVELOPING.md](stodd_core/stodd_dev/DEVELOPING.md)**, the guide to changing anything |
| `stodd_core/stodd_content/README.md` | the reference for island type and boss files |
| `changes/` | the change notes |
| `chrome/README.md` | STODD Chrome, the Edgerunner implants built into the jar since 4.0 (sources in `stodd_core/stodd_dev/chrome/`) |

## Building it yourself

You need:
- a Java 17+ JDK (21 is what CI uses);
- `node`;
- `python3`;
- `zip`.

No Minecraft, no Gradle and no network are needed.

```sh
sh stodd_core/stodd_dev/build.sh stodd_core out/stodd_core-4.0.8.jar
```

The script does the following:
1. compiles the classes that have sources;
2. applies the bytecode patches (each sees its own work and does nothing the second time);
3. regenerates the files made from the content definitions;
4. runs every check: the Java tests, the script mocks, the config against the last release's, and every reference
   into a STODD class;
5. zips `stodd_core/` into the jar.

If anything fails it writes no jar. A rebuild of an unchanged tree leaves the tree as it was.

## History

**Up to 3.4.5,** STODD Core was a ForgeGradle project. Its Java sources are in this repository's history (commit
`ae6933b`).

**From 3.5 on,** it has been developed from the jar itself, as `stodd_dev/DEVELOPING.md` describes:
- new code goes in new classes, with sources in the dev kit;
- older classes are changed by bytecode patches;
- scripts, data and assets are edited in place.

The change notes for 3.5 to 3.10 were written alongside each release; 3.11's, 3.12's and 3.13's are in `changes/`.
