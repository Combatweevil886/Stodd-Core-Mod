#!/bin/sh
# STODD Core build (3.9+): sh stodd_dev/build.sh <tree = the jar unzipped> <out.jar>
# Compiles stodd.core.content into the tree, regenerates the files made from the content definitions
# (01_content.js's built-in copy, stodd_world.json), runs every check, and zips the tree into the jar.
# See stodd_dev/DEVELOPING.md.
set -e
TREE=$(cd "$1" && pwd)
OUT=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
DEV="$TREE/stodd_dev"
J="env -u JAVA_TOOL_OPTIONS -u _JAVA_OPTIONS"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
SCRIPTS="$TREE/embedded/kubejs/server_scripts/stodd"
FAIL=0

echo "== compiling stodd.core.content, stodd.core.bundle (4.0), STODD Chrome's @Mod, the ground tidier (gen/Smooth, mc/Tidy against stodd_dev/stubs), the Log Pose hook, Patch392 to Patch397"
$J javac -nowarn --release 17 -cp "$TREE" -d "$TREE" "$DEV"/src/stodd/core/content/*.java "$DEV"/src/stodd/core/gen/*.java "$DEV"/src/stodd/core/bundle/*.java
$J javac -nowarn --release 17 -d "$TMP/stubs" $(find "$DEV/stubs" -name '*.java')
# 4.0: the mods built in - STODD Chrome's @Mod (against the stub of Forge's @Mod) and Eureka: Smooth Sailing (prebuilt classes in
# com/combatweevil886/, from smoothsailing-1.0.0.jar; PatchSmoothGate switches it off without Eureka! Ships)
$J javac -nowarn --release 17 -cp "$TMP/stubs:$TREE" -d "$TREE" "$DEV"/chrome/src/stodd/chrome/*.java
$J javac -nowarn --release 17 -cp "$TMP/stubs:$TREE" -d "$TREE" "$DEV"/src/stodd/core/mc/*.java
ASMX="--add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED --add-exports java.base/jdk.internal.org.objectweb.asm.tree=ALL-UNNAMED --add-exports java.base/jdk.internal.org.objectweb.asm.tree.analysis=ALL-UNNAMED"
$J javac $ASMX -nowarn -d "$TMP/patch" "$DEV/src/patch/Patch392.java" "$DEV/src/patch/Patch393.java" "$DEV/src/patch/Patch394.java" "$DEV/src/patch/Patch395.java" "$DEV/src/patch/Patch396.java" "$DEV/src/patch/Patch397.java" "$DEV/src/patch/PatchSmoothGate.java" "$DEV/src/patch/Patch400W.java" "$DEV/src/patch/Patch403R.java" "$DEV/tools/McRefCheck.java" && $J java $ASMX -cp "$TMP/patch" Patch392 "$TREE"
$J java $ASMX -cp "$TMP/patch" Patch393 "$TREE"
$J java $ASMX -cp "$TMP/patch" Patch394 "$TREE"
$J java $ASMX -cp "$TMP/patch" Patch395 "$TREE"
$J java $ASMX -cp "$TMP/patch" Patch396 "$TREE"
$J java $ASMX -cp "$TMP/patch" Patch397 "$TREE"
$J java $ASMX -cp "$TMP/patch" PatchSmoothGate "$TREE"
$J java $ASMX -cp "$TMP/patch" Patch400W "$TREE"
$J java $ASMX -cp "$TMP/patch" Patch403R "$TREE"
MINE=$(cd "$TREE" && ls stodd/core/mc/Tidy*.class stodd/core/mc/LogPoseHook.class stodd/core/mc/LogPoseText.class stodd/core/mc/IslandBiome*.class stodd/core/mc/IslandGround*.class stodd/core/mc/OverworldOnly.class stodd/core/mc/ChartMap*.class stodd/core/mc/ChartHighlighter.class)
$J java $ASMX -cp "$TMP/patch" McRefCheck "$TREE" "$DEV/tools/mc_names_verified.txt" $MINE || { echo "BUILD FAILED: a Minecraft name in stodd_dev/stubs is not one the jar already uses"; exit 1; }
$J javac -nowarn -cp "$TREE" -d "$TMP/t" "$DEV"/test/*.java

echo "== META-INF/mods.toml (4.0.1: one jar, several mods, one load order)"
python3 "$DEV/tools/check_mods_toml.py" "$TREE/META-INF/mods.toml" || FAIL=1

echo "== the built-in content definitions"
$J java -cp "$TMP/t:$TREE" Dump "$TMP/empty-root" report 2>/dev/null | head -1
$J java -cp "$TMP/t:$TREE" Dump > "$TMP/builtin.json"
python3 - "$TMP/builtin.json" <<'EOF'
import json, sys
d = json.load(open(sys.argv[1]))
bad = [p for p in d['problems'] if p['level'] != 'note']
for p in bad: print('  ', p['level'], p['where'], p['text'])
if bad: sys.exit(1)
EOF
python3 "$DEV/tools/make_01.py" "$DEV/src/scripts/01_content.template.js" "$TMP/builtin.json" "$SCRIPTS/01_content.js"
# 4.0.2: one switch per island type in world.toml ([islandToggles]), from the built-in types (schema.json, 00_config.js)
python3 -I "$DEV/tools/gen_island_toggles.py" "$TREE" | sed 's/^/   /'

echo "== STODD Chrome (built in since 4.0): its data from stodd_dev/chrome/tools/gen_chrome.py, and its checks"
python3 -I "$DEV/chrome/tools/gen_chrome.py" "$TREE"
if out=$(node "$DEV/chrome/tools/test_chrome.js" "$TREE" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out" | grep -E "FAIL|passed"; FAIL=1; fi

echo "== 4.0.5: the bosses' stand-ins turn the way they look (stodd.core.mc.Facing), and use other mods' own moves (ModMoves)"
if out=$($J java -cp "$TMP/t:$TREE" FacingTest 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
if out=$($J java -cp "$TMP/t:$TREE" ModMovesTest 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi

echo "== 4.0.6: the Grand Line chart on Xaero's World Map (stodd.core.mc.ChartMap / ChartHighlighter, against test/xaero stand-ins)"
mkdir -p "$TMP/xa" "$TMP/xat"
$J javac -nowarn -cp "$TMP/stubs" -d "$TMP/xa" $(find "$DEV/test/xaero" -name '*.java')
$J javac -nowarn -cp "$TMP/xa:$TMP/stubs:$TREE" -d "$TMP/xat" "$DEV/test/chart/ChartMapTest.java"
if out=$($J java -cp "$TMP/xat:$TMP/xa:$TMP/stubs:$TREE" ChartMapTest 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi

echo "== 4.0.5: the bosses' poses have their animations (the moves from Jujutsu Craft and True Prime Piece included)"
if out=$(node "$DEV/test/pose_anims_check.js" "$TREE" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi

echo "== scripts parse"
for f in "$TREE"/embedded/kubejs/server_scripts/stodd/*.js "$TREE"/embedded/kubejs/startup_scripts/*.js "$TREE"/embedded/kubejs/client_scripts/*.js "$TREE"/data/stodd_chrome/kubejs_scripts/*.js; do
  node -e "require('vm').createScript(require('fs').readFileSync(process.argv[1],'utf8'),{filename:process.argv[1]})" "$f" || FAIL=1
done
# 3.14: the installer copies only what embedded/index.txt lists (3.12.1's 74_sky_streams.js was left out of it)
(cd "$TREE/embedded" && awk '{print $2}' index.txt | sort > "$TMP/listed.txt" && find kubejs -type f | sort > "$TMP/embedded.txt")
UNLISTED=$(comm -23 "$TMP/embedded.txt" "$TMP/listed.txt")
if [ -n "$UNLISTED" ]; then echo "   NOT in embedded/index.txt, so never installed: $UNLISTED"; FAIL=1; else echo "   every embedded file is in embedded/index.txt"; fi
# 3.14.3: KubeJS's Rhino (rhino-forge 2001.2.3) has no Math constants - Math.PI is undefined there (node has it, so no mock
# ever saw it): compass directions read "undefined", and every angle made from Math.PI was NaN. Write the number instead.
MATHC=$(cd "$TREE/embedded/kubejs" && grep -rnE "Math\.(PI|E|LN2|LN10|LOG2E|LOG10E|SQRT2|SQRT1_2)\b" --include='*.js' . || true)
if [ -n "$MATHC" ]; then echo "   a Math constant (undefined in KubeJS's Rhino) - write the number:"; echo "$MATHC" | sed 's/^/     /'; FAIL=1; else echo "   no Math constants (undefined in KubeJS's Rhino)"; fi

echo "== the script config and the world rules (stodd_world.json)"
node "$DEV/tools/load_cfg.js" "$SCRIPTS" "$TMP/builtin.json" > "$TMP/cfg.json"
node "$DEV/tools/load_cfg.js" "$SCRIPTS" > "$TMP/cfg-fallback.json"
python3 - "$TMP/cfg.json" "$TREE/stodd_world.json" <<'EOF'
import json, sys
json.dump(json.load(open(sys.argv[1]))['world'], open(sys.argv[2], 'w'), indent=2, ensure_ascii=False)
EOF
echo "-- against the last release (stodd_dev/baseline/cfg-4.0.8.json); every line is a setting this build changes:"
python3 "$DEV/tools/check_equivalence.py" "$DEV/baseline/cfg-4.0.8.json" "$TMP/cfg.json" || echo "   (expected only for what you meant to change; when it is right, copy the new config over the baseline: $TMP/cfg.json is deleted at the end - rerun with KEEP=1)"
python3 "$DEV/tools/check_equivalence.py" "$TMP/cfg.json" "$TMP/cfg-fallback.json" > "$TMP/fb.txt" || { echo "FAIL the built-in copy in 01_content.js differs from the Java side:"; cat "$TMP/fb.txt"; FAIL=1; }
echo "== the dimension isles' structures (4.0: tags and tight spreads from the island types)"
python3 -I "$DEV/tools/gen_isle_structures.py" "$TREE" --check || FAIL=1
[ -n "$KEEP" ] && cp "$TMP/cfg.json" "$DEV/baseline/cfg-new.json" && echo "   kept as stodd_dev/baseline/cfg-new.json"

echo "== Java tests (StoddConfig + content, the world generator's sky / sunken shares)"
CP="$TMP/t:$TREE"
run() {
  name=$1; shift
  if out=$($J java -Xverify:all -cp "$CP" "$@" 2>&1); then st=0; else st=1; FAIL=1; fi
  echo "$out" | grep -E "^FAIL|checks" | sed "s/^/   $name: /"
  [ $st = 0 ] || echo "$out" | tail -20
}
mkdir -p "$TMP/root-fresh" "$TMP/root-user" "$TMP/root-world" "$TMP/root-old/config/stodd"
cp "$DEV"/test/fixtures/old-3.8.8/*.toml "$TMP/root-old/config/stodd/"
run "fresh config" ConfigTest fresh "$TMP/root-fresh"
run "user content" ConfigTest user "$TMP/root-user"
run "old .toml moved" ConfigTest old "$TMP/root-old"
mkdir -p "$TMP/root-oldg/config/stodd" "$TMP/root-pinned"
cp "$DEV"/test/fixtures/old-3.8.8/*.toml "$TMP/root-oldg/config/stodd/"
sed -i 's/^bosses = .*/bosses = ["ryomengyo_lesser", "vihitor_lesser", "ryomengyo", "vihitor"]/' "$TMP/root-oldg/config/stodd/progression.toml"
run "old road list (3.14.1)" ConfigTest old-guardians "$TMP/root-oldg"
run "pinned guardians (3.14.1)" ConfigTest pinned-guardians "$TMP/root-pinned"
# 4.0.2: [islandToggles] - the Java side, the scripts (test/toggles_mock.js) and the route the generator makes of them
mkdir -p "$TMP/root-toggles"
run "island switches (4.0.2)" ConfigTest toggles "$TMP/root-toggles"
$J java -cp "$CP" Dump "$TMP/root-toggles" > "$TMP/toggles-content.json" 2>/dev/null
if out=$(node "$DEV/test/toggles_mock.js" "$SCRIPTS" "$TMP/toggles-content.json" "$TMP/builtin.json" "$TMP/rules-toggles.json" 2>&1); then echo "   island switches in the scripts (4.0.2): $out"; else echo "$out"; FAIL=1; fi
run "island switches on the route (4.0.2)" IsleTest toggles "$TMP/root-toggles" "$TMP/rules-toggles.json"
run "world generator" WorldTest "$TMP/root-world"
# 4.0.3: woven routes in a new world (chains on diagonal legs, crossing, sharing islands); an older world's route is 4.0.2's
mkdir -p "$TMP/root-route"
run "woven routes (4.0.3)" RouteTest "$TMP/root-route"
mkdir -p "$TMP/root-isle"
run "dimension isles on the route (3.14.2)" IsleTest check "$TMP/root-isle"
# 3.14.3: an old world.toml with makeover.rarity = "none" took every dimension isle's share to 0 in the scripts' world rules
if out=$(node "$DEV/test/rarity_mock.js" "$SCRIPTS" "$TMP/builtin.json" "$TMP/rules-dressed-none.json" 2>&1); then echo "   rarities against the shares (3.14.3): $out"; else echo "$out"; FAIL=1; fi
run "dimension isles with the dressed islands off (3.14.3)" IsleTest check "$TMP/root-isle" "$TMP/rules-dressed-none.json"
run "ground tidier" TidyTest
run "road guardian sites" GuardTest "$TREE"
# 4.0.2: TerraBlender gave the vanilla Nether and End biomes its vanilla overworld rules first (grass and dirt on top of
# the Nether and End isles); IslandBiomeSurface puts STODD's rule first for the island biomes. Against the stubs and a
# stand-in TerraBlender of the real API's shape (test/surface/terrablender), and once without TerraBlender.
$J javac -nowarn -cp "$TMP/stubs" -d "$TMP/st-tb" "$DEV"/test/surface/terrablender/api/*.java
$J javac -nowarn -cp "$TMP/st-tb:$TMP/stubs:$TREE" -d "$TMP/st" "$DEV"/test/surface/*.java
OLDCP=$CP
CP="$TMP/st:$TMP/st-tb:$TMP/stubs:$TREE"; run "the Nether and End isles' ground under TerraBlender (4.0.2)" SurfaceTest
CP="$TMP/st:$TMP/stubs:$TREE"; run "the same without TerraBlender (4.0.2)" SurfaceTestNoTb
# 4.0.3: no magma grid on the Nether isle's lava lakes and rivers (IslandGround.place on a stand-in world, chunks in many
# orders; test/ground/stub has a BlockPos that keeps its place)
mkdir -p "$TMP/gs" "$TMP/gs-stub"
$J javac -nowarn -cp "$TMP/stubs" -d "$TMP/gs-stub" "$DEV"/test/ground/stub/net/minecraft/core/BlockPos.java
$J javac -nowarn -cp "$TMP/gs-stub:$TMP/stubs:$TREE" -d "$TMP/gs" "$DEV"/test/ground/GroundSeamTest.java
CP="$TMP/gs:$TMP/gs-stub:$TMP/stubs:$TREE"; run "the Nether isle's lava without chunk-edge magma (4.0.3)" GroundSeamTest
CP=$OLDCP

echo "== script mock: custom bosses, route tiers, island-type encounters, roaming bosses"
mkdir -p "$TMP/root-boss/config/stodd/content/bosses"
cat > "$TMP/root-boss/config/stodd/content/bosses/abyss.json" <<'EOF2'
{ "kind": "custom", "name": "The Abyss Warden", "entity": "minecraft:warden", "health": 1500, "attack": 40, "title": "Abyss Breaker",
  "loot": [ { "item": "minecraft:echo_shard", "min": 4, "max": 8 } ], "spawn": { "islandTypes": ["desert"], "chance": 0.5, "routeTiers": [5], "tier": 4 } }
EOF2
echo '{ "id": "cataclysm:ignis", "spawn": { "routeTiers": [6] } }' > "$TMP/root-boss/config/stodd/content/bosses/ignis.json"
$J java -cp "$CP" Dump "$TMP/root-boss" > "$TMP/boss-content.json" 2>/dev/null
node "$DEV/tools/load_cfg.js" "$SCRIPTS" "$TMP/boss-content.json" > "$TMP/boss-cfg.json"
if out=$(node "$DEV/test/boss_mock.js" "$SCRIPTS" "$TMP/boss-cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi

echo "== script mock: Poneglyphs (which islands, where they stand)"
if out=$(node "$DEV/test/poneglyph_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: routes (4.0: a route for every player, Poneglyphs and Road Poneglyphs lead the Log Pose along the chains, /stodd route)"
if out=$(node "$DEV/test/route_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: origin kits (traits, actives, saves) and boss credit (titles and bounties)"
if out=$(node "$DEV/test/kits_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: bounties and titles (4.0: level bounty, milestones, numbered /titles, a boss in several forms) and the 800 max hit"
if out=$(node "$DEV/test/bounty_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
echo "== script mock: crews (4.0: /crew, captain title, no friendly fire, bounty multipliers, /crew list)"
if out=$(node "$DEV/test/crews_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
echo "== script mock: 4.0 origins (the Weakling, the Cyberware User's Max Load / no cyberpsychosis / grafts, origin luck, spawn kits, water gear, key layout)"
if out=$(node "$DEV/test/origins4_mock.js" "$TREE/embedded/kubejs" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: Ryujin, the final boss of Laugh Tale (podium, three forms, domain, the chest)"
if out=$(node "$DEV/test/ryujin_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: the sealed dimensions (3.14: every dimension but the overworld; the open ones; sent home)"
if out=$(node "$DEV/test/dimension_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
echo "== script mock: Conqueror's Haki against every domain (3.13.1: one rule for Jujutsu Craft's domains and the bosses' own)"
if out=$(node "$DEV/test/domain_clash_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
echo "== script mock: the chart on Xaero's World Map (4.0.6: 83_chart_map.js - your route, the next island, the fog ahead, no Laugh Tale)"
if out=$(node "$DEV/test/chart_map_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
echo "== script mock: Ryujin with Jujutsu Craft (3.13: its Blue, Red, Hollow Purple and Unlimited Void; true damage; the fallback)"
if out=$(node "$DEV/test/ryujin_jjk_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
echo "== script mock: the road guardians (the Drunken Captain at his wreck, the Ruined Sorcerer at his castle)"
if out=$(node "$DEV/test/guardians_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: island waystones (4.0.8: one to an island, even before Waystones registers it; one plaza; /stodd waystone dedupe)"
if out=$(node "$DEV/test/waystone_mock.js" "$SCRIPTS" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: Black Beard (4.0.7: the logia, his crew's orders, MAN DOWN, LOST CONTROL, TWIN AWAKENED, the full turn, Raftel)"
if out=$(node "$DEV/test/blackbeard_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: the road guardians' structures (found when generated, built by commands on older land; 3.12: old roads handed to the new guardians)"
if out=$(node "$DEV/test/road_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
echo "== script mock: Laugh Tale's Knock-Up Streams (clear of the cloud ring: ships, players and boats carried across)"
if out=$(node "$DEV/test/laugh_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: the sky islands' Knock-Up Streams (3.12.1: outside the cloud sea; ships, players and boats set down on the clouds)"
if out=$(node "$DEV/test/sky_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
echo "== script mock: the dimension isles (3.14.2: /stodd test isles / tp isle / isle on a real route's islands; their creatures on the floating ones; /stodd locate up in the sky; a missing mod's band off)"
$J java -cp "$CP" IsleTest dump "$TMP/root-isle" 123456789 > "$TMP/islands.json" 2>/dev/null
if out=$(node "$DEV/test/isle_mock.js" "$SCRIPTS" "$TMP/cfg.json" "$TMP/islands.json" "$TMP/builtin.json" 2>&1); then echo "   $out"; else echo "$out"; FAIL=1; fi
# 4.0.3: one mod's creatures at home on every island type it belongs to (Alex's Caves' six isles); the isles' fauna top-up
if out=$(node "$DEV/test/fauna_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   island creatures (4.0.3): $out"; else echo "$out"; FAIL=1; fi
# 4.0.3: voyage loot - better charms, weapons, armour, spears and fruits the further along the Grand Line
if out=$(node "$DEV/test/voyage_mock.js" "$SCRIPTS" "$TMP/cfg.json" 2>&1); then echo "   voyage loot (4.0.3): $out"; else echo "$out"; FAIL=1; fi
# 4.0.4: Dawn Island's village streets back on the ground (/place structure laid them on the island's plants)
if out=$(node "$DEV/test/village_mock.js" "$SCRIPTS" 2>&1); then echo "   village streets (4.0.4): $out"; else echo "$out"; FAIL=1; fi
echo "== the Grand Line chart (stodd_dev/map): its generator, settings and bosses against the mod's own"
mkdir -p "$TMP/root-map"
$J java -cp "$CP" MapDump "$TMP/root-map" - weave meta > "$TMP/map-meta.json" 2>/dev/null
$J java -cp "$CP" MapDump "$TMP/root-map" - weave content > "$TMP/map-content.json" 2>/dev/null
python3 - "$TMP/map-meta.json" "$DEV/map/data.json" <<'EOF2' || { echo "   map/data.json is out of date: rebuild it from MapDump meta (see map/README.md)"; FAIL=1; }
import json, sys
m, d = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
bad = [k for k in ('route', 'sky', 'types', 'rules') if m[k] != d[k]]
print('   map/data.json: ' + ('differs in ' + ', '.join(bad) if bad else 'the same settings as the mod'))
sys.exit(1 if bad else 0)
EOF2
$J java -cp "$CP" MapDump "$TMP/root-map" - weave 123456789 -4172144997902289642 42 9223372036854775807 > "$TMP/map-w.jsonl" 2>/dev/null
$J java -cp "$CP" MapDump "$TMP/root-map" - straight 7 2026 > "$TMP/map-s.jsonl" 2>/dev/null
for st in w s; do
  if out=$(node "$DEV/test/map_check.js" "$TMP/map-$st.jsonl" $([ $st = w ] && echo weave || echo straight) 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi
done
if out=$(node "$DEV/test/map_boss_check.js" "$SCRIPTS" "$TMP/map-content.json" 123456789 42 2>&1); then echo "   $(echo "$out" | tail -1)"; else echo "$out"; FAIL=1; fi

if [ "$FAIL" != 0 ]; then echo "BUILD FAILED (see above): no jar written"; exit 1; fi
echo "== jar"
rm -f "$OUT"
(cd "$TREE" && zip -qX "$OUT" META-INF/MANIFEST.MF && zip -qrX "$OUT" . -x META-INF/MANIFEST.MF -x '*.tmp')
ASM="--add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED --add-exports java.base/jdk.internal.org.objectweb.asm.tree=ALL-UNNAMED"
$J javac $ASM -d "$TMP/rc" "$DEV/tools/RefCheck.java" && $J java $ASM -cp "$TMP/rc" RefCheck "$OUT" || { echo "BUILD FAILED: a reference into a STODD class does not resolve"; rm -f "$OUT"; exit 1; }
ls -l "$OUT"
