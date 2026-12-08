import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;

import stodd.core.config.StoddConfig;
import stodd.core.content.Content;
import stodd.core.content.Lenient;
import stodd.core.gen.SkyField;

/** Offline checks of the patched StoddConfig with the content definitions (run with the 3.9 classes first on the class path). */
public class ConfigTest {
    static int fails = 0, checks = 0;

    static void check(boolean ok, String what) {
        checks++;
        if (!ok) { fails++; System.out.println("FAIL " + what); }
    }

    static void eq(Object a, Object b, String what) {
        boolean ok = a == null ? b == null : (a instanceof Number && b instanceof Number ? Math.abs(((Number) a).doubleValue() - ((Number) b).doubleValue()) < 1e-9 : a.equals(b));
        check(ok, what + ": expected " + b + ", got " + a);
    }

    static String read(Path p) throws Exception { return new String(Files.readAllBytes(p)); }

    public static void main(String[] a) throws Exception {
        String mode = a[0];
        Path root = Paths.get(a[1]).toAbsolutePath();
        if (mode.equals("fresh")) {
            StoddConfig c = StoddConfig.load(root);
            Path world = root.resolve("config/stodd/world.toml");
            String w = read(world), pr = read(root.resolve("config/stodd/progression.toml"));
            check(!w.contains("[skyIslands]") && !w.contains("[islandThemes") && !w.contains("styleByTheme") && !w.contains("[makeover.themes") && !w.contains("[deepIslands]"), "world.toml has no island-type settings");
            check(!pr.contains("[vihitor]") && !pr.contains("bossTitles =") && !pr.contains("[ryomengyoLesser]"), "progression.toml has no boss settings");
            check(w.contains("[route]") && w.contains("[city]") && pr.contains("[bounty]") && pr.contains("[roadGuardians]"), "the other settings are still there");
            check(!w.contains("does not know"), "no unknown-settings block");
            eq(c.value("skyIslands.height"), 190L, "skyIslands.height");
            eq(c.value("skyIslands.cloudEdge"), 3L, "skyIslands.cloudEdge");
            eq(c.value("skyIslands.temples"), true, "skyIslands.temples (from vihitor's lair)");
            eq(c.value("deepIslands.bubbleLight"), 13L, "deepIslands.bubbleLight");
            eq(c.value("vihitor.enabled"), true, "vihitor.enabled");
            eq(String.valueOf(c.value("roadGuardians.bosses")), "[ruined_sorcerer, drunken_captain, ryomengyo, vihitor]", "roadGuardians.bosses");
            eq(c.value("route.chains"), 6L, "route.chains still from the toml");
            check(c.isSet("skyIslands.height"), "isSet for a content setting");
            eq(c.skyChance(), 0.18, "skyChance (normal)");
            eq(c.deepChance(), 0.1, "deepChance (normal)");
            SkyField.Params p = c.skyParams();
            eq(p.height, 190, "skyParams.height");
            eq(p.cloudWidth, 56, "skyParams.cloudWidth");
            eq(p.deepBase, 12, "skyParams.deepBase");
            check(p.cloudSea && p.deepStream && p.deepTube, "skyParams booleans");
            String sj = c.scriptJson();
            check(!sj.contains("\"skyIslands\""), "the config's script JSON leaves the content settings to 01_content.js");
            check(Files.exists(root.resolve("config/stodd/content/README.md")), "README written");
            check(Files.exists(root.resolve("config/stodd/content/defaults/islands/desert.json")), "defaults written");
            check(!Files.exists(root.resolve("config/stodd/content/defaults/islands/ember.json")), "no retired type in the defaults");
            eq(c.value("islandThemes.nether.name"), "Nether Isle", "the Nether Isle");
            eq(String.valueOf(c.value("islandTypes.end.elevation")), "{sky=1, sunken=0}", "the Ender Isle floats");
            check(Files.isDirectory(root.resolve("config/stodd/content/islands")), "islands folder made");
            String m = null;
            try { StoddConfig.set("skyIslands.height", "200"); } catch (IllegalArgumentException e) { m = e.getMessage(); }
            check(m != null && m.contains("islands/sky.json") && m.contains("terrain.height"), "set on a content setting points at its file: " + m);
            String ok = StoddConfig.set("route.chains", "7");
            check(ok != null && ok.contains("route.chains"), "an ordinary set still works: " + ok);
            eq(StoddConfig.get().value("route.chains"), 7L, "route.chains after set");
            StoddConfig.reset("route.chains");
            System.out.println(Content.report());
        } else if (mode.equals("user")) {
            // user files: an override, a new type, a tweak
            Path d = root.resolve("config/stodd/content");
            Files.createDirectories(d.resolve("islands"));
            Files.createDirectories(d.resolve("tweaks"));
            Files.createDirectories(d.resolve("bosses"));
            Files.write(d.resolve("islands/sky.json"), "// higher sky islands\n{ \"terrain\": { \"height\": 230, }, \"clouds\": { \"width\": 80 }, share: \"common\" }".getBytes());
            Files.write(d.resolve("islands/desert.json"), "{ \"share\": 0.08, \"elevation\": \"ground\", \"names+\": [\"Inferno\"] }".getBytes());
            // an override of a type 3.12 retired: left out, with a warning
            Files.write(d.resolve("islands/ember.json"), "{ \"share\": 0.08, \"names+\": [\"Inferno\"] }".getBytes());
            Files.write(d.resolve("islands/pirate_harbor.json"), ("{ \"kind\": \"city\", \"name\": \"Pirate Harbor\", \"color\": \"gold\", \"share\": 0.03, \"minDistance\": 1200,"
                    + " \"elevation\": { \"sky\": 0, \"sunken\": 0.5 }, \"names\": [\"Harbor\", \"Haven\"], \"waystone\": \"waystones:sandy_waystone\","
                    + " \"biome\": \"stodd:tribal\", \"city\": { \"like\": \"city_primitive\", \"plazas\": [\"tr_plaza\"] }, \"locate\": [\"harbor\"] }").getBytes());
            Files.write(d.resolve("islands/typo.json"), "{ \"kind\": \"dressed\", \"name\": \"Typo\", \"shar\": 0.01, \"weight\": 5, \"landmarks\": { \"center\": [\"no_such_template\"] } }".getBytes());
            Files.write(d.resolve("tweaks/mine.json"), "{ \"route.chains\": 8, \"bounty\": { \"noTitle\": \"Nobody\" } }".getBytes());
            Files.write(d.resolve("bosses/abyss.json"), ("{ \"kind\": \"custom\", \"name\": \"The Abyss Warden\", \"entity\": \"minecraft:warden\", \"health\": 1500, \"title\": \"Abyss Breaker\","
                    + " \"bounty\": 200000000, \"loot\": [ { \"item\": \"minecraft:echo_shard\", \"min\": 4, \"max\": 8 } ], \"spawn\": { \"islandTypes\": [\"desert\"], \"chance\": 0.5, \"routeTiers\": [5] } }").getBytes());
            Files.write(d.resolve("bosses/vihitor.json"), "{ \"health\": 5000, \"tuning\": { \"castGap\": 30 }, \"guardsRoad\": 0 }".getBytes());
            StoddConfig c = StoddConfig.load(root);
            eq(c.value("skyIslands.height"), 230L, "user sky height");
            eq(c.value("skyIslands.cloudWidth"), 80L, "user cloud width");
            eq(c.value("skyIslands.rarity"), "common", "user sky share word");
            eq(c.skyChance(), 0.3, "skyChance common");
            eq(c.value("route.chains"), 8L, "tweak beats the toml");
            eq(c.value("islandThemes.desert.chance"), 0.08, "desert share");
            check(c.value("islandThemes.ember.chance") == null && c.value("islandThemes.ember.name") == null, "a retired type stays retired");
            eq(c.value("vihitor.health"), 5000L, "vihitor health");
            eq(c.value("vihitor.castGap"), 30L, "vihitor tuning");
            eq(c.value("vihitor.attack"), 30L, "vihitor keeps the rest");
            eq(String.valueOf(c.value("roadGuardians.bosses")), "[ruined_sorcerer, drunken_captain, ryomengyo, none]", "vihitor guards no road");
            @SuppressWarnings("unchecked")
            List<Object> names = (List<Object>) c.value("islandNames.desert");
            eq(names.size(), 7, "names+ appends");
            @SuppressWarnings("unchecked")
            Map<String, Object> st = (Map<String, Object>) c.value("city.styles.pirate_harbor");
            check(st != null && ((List<?>) st.get("templates")).size() == 46, "city like city_primitive copies the templates");
            eq(String.valueOf(st.get("plazas")), "[tr_plaza]", "own plazas");
            eq(st.get("biome"), "stodd:tribal", "own biome");
            eq(String.valueOf(c.value("locate.groups.harbor")), "[pirate_harbor]", "locate word");
            check(String.valueOf(c.value("locate.groups.city")).contains("pirate_harbor"), "city kind joins the city group");
            check(stodd.core.content.TypeRules.isCity("pirate_harbor"), "TypeRules: pirate_harbor is a city");
            check(!stodd.core.content.TypeRules.isCity("desert"), "TypeRules: desert is not");
            check(stodd.core.content.TypeRules.isCity("city_zzz"), "TypeRules: unknown city_ prefix falls back");
            double[] sh = stodd.core.content.TypeRules.sharesOf("desert");
            check(sh != null && sh[0] == 0 && sh[1] == 0, "desert ground");
            sh = stodd.core.content.TypeRules.sharesOf("pirate_harbor");
            check(sh != null && sh[0] == 0 && sh[1] == 0.5, "pirate_harbor shares");
            String probs = Content.problems();
            check(probs.contains("shar") && probs.contains("did you mean") && probs.contains("no_such_template"), "problems found: " + probs);
            check(probs.contains("ember") && probs.contains("retired"), "the retired override is reported: " + probs);
            String sj = Content.scriptJson();
            check(sj.contains("\"Nobody\"") && sj.contains("\"abyss\"") && sj.contains("Abyss Breaker"), "script json has the tweak and the boss");
            Object o = Lenient.parse(sj);
            check(o instanceof Map, "script json parses");
            System.out.println(Content.report());
            System.out.println(Content.list("islands").length() > 100 ? "list ok" : "list short");
            check(Content.show("pirate_harbor").contains("Pirate Harbor"), "show");
            String cr = Content.create("island", "volcano_city", "city");
            check(cr.startsWith("Wrote"), "create: " + cr);
            check(Files.exists(d.resolve("islands/volcano_city.json")), "created file");
            eq(StoddConfig.get().value("islandThemes.volcano_city.name"), "New City", "the new type is live");
            cr = Content.create("boss", "big_bad", null);
            check(cr.startsWith("Wrote"), "create boss: " + cr);
        } else if (mode.equals("old")) {
            // an old (3.8.8) config: its island / boss settings move into config/stodd/content
            StoddConfig c = StoddConfig.load(root);
            Path d = root.resolve("config/stodd/content");
            String w = read(root.resolve("config/stodd/world.toml"));
            check(!w.contains("skyIslands") && !w.contains("does not know"), "old world.toml rewritten without them");
            eq(c.value("skyIslands.height"), 222L, "migrated sky height");
            check(c.value("islandThemes.ember.chance") == null, "an old setting of a retired type is not brought back");
            eq(c.value("islandThemes.city.chance"), 0.125, "migrated city chance");
            eq(c.value("vihitor.health"), 4321L, "migrated vihitor health");
            eq(c.value("skyIslands.rarity"), "rare", "migrated rarity");
            eq(String.valueOf(c.value("roadGuardians.bosses")), "[vihitor, ryomengyo, none, none]", "migrated roads");
            check(Files.exists(d.resolve("islands/sky.json")) && Files.exists(d.resolve("islands/city.json")) && Files.exists(d.resolve("bosses/vihitor.json")), "override files written");
            check(Content.problems().contains("retired"), "the retired settings are reported: " + Content.problems());
            String sky = read(d.resolve("islands/sky.json"));
            check(sky.contains("\"share\": \"rare\"") && sky.contains("222"), "sky.json content: " + sky);
            check(!Files.exists(d.resolve("islands/boreal.json")) && !Files.exists(d.resolve("islands/ember.json")), "unchanged and retired types get no file");
            String t = read(d.resolve("bosses/king_of_the_pirates.json"));
            check(t.contains("Pirate King"), "title renamed: " + t);
            System.out.println(read(d.resolve("bosses/vihitor.json")));
            System.out.println(Content.report());
        } else if (mode.equals("old-guardians")) {
            // 3.14.1: an old .toml with 3.8.3-3.10's road list must not hand Roads I and II back to the retired guardians
            StoddConfig c = StoddConfig.load(root);
            Path d = root.resolve("config/stodd/content/bosses");
            eq(String.valueOf(c.value("roadGuardians.bosses")), "[ruined_sorcerer, drunken_captain, ryomengyo, vihitor]", "old default list reads as today's guardians");
            for (String b : new String[] {"ryomengyo_lesser", "vihitor_lesser", "ruined_sorcerer", "drunken_captain"}) {
                Path f = d.resolve(b + ".json");
                check(!Files.exists(f) || !read(f).contains("guardsRoad"), b + " gets no guardsRoad");
            }
        } else if (mode.equals("pinned-guardians")) {
            // 3.14.1: files 3.11-3.14's migration already wrote (lesser bosses on Roads I and II, the new ones taken off)
            String h = "// Moved here from config/stodd/*.toml by STODD Core 3.9: these settings now live in config/stodd/content.\n"
                + "// Only the fields that differed from the built-in ones. Field reference: config/stodd/content/README.md\n";
            Path d = root.resolve("config/stodd/content/bosses");
            Files.createDirectories(d);
            Files.write(d.resolve("ryomengyo_lesser.json"), (h + "{ \"id\": \"ryomengyo_lesser\", \"guardsRoad\": 1 }\n").getBytes());
            Files.write(d.resolve("vihitor_lesser.json"), (h + "{ \"id\": \"vihitor_lesser\", \"guardsRoad\": 2 }\n").getBytes());
            Files.write(d.resolve("ruined_sorcerer.json"), (h + "{ \"id\": \"ruined_sorcerer\", \"guardsRoad\": 0 }\n").getBytes());
            Files.write(d.resolve("drunken_captain.json"), (h + "{ \"id\": \"drunken_captain\", \"guardsRoad\": 0, \"health\": 1700 }\n").getBytes());
            // a hand-written file is the user's own choice: kept (and warned about)
            Path hand = root.resolve("hand/config/stodd/content/bosses");
            Files.createDirectories(hand);
            Files.write(hand.resolve("vihitor_lesser.json"), "{ \"id\": \"vihitor_lesser\", \"guardsRoad\": 2 }\n".getBytes());
            Files.write(hand.resolve("drunken_captain.json"), "{ \"id\": \"drunken_captain\", \"guardsRoad\": 0 }\n".getBytes());
            StoddConfig c = StoddConfig.load(root);
            eq(String.valueOf(c.value("roadGuardians.bosses")), "[ruined_sorcerer, drunken_captain, ryomengyo, vihitor]", "pinned roads given back");
            for (String b : new String[] {"ryomengyo_lesser", "vihitor_lesser", "ruined_sorcerer", "drunken_captain"})
                check(!read(d.resolve(b + ".json")).contains("guardsRoad"), b + ".json loses its guardsRoad");
            check(read(d.resolve("drunken_captain.json")).contains("1700"), "its other settings are kept");
            check(read(d.resolve("drunken_captain.json")).startsWith("// Moved here"), "its header is kept");
            check(!Content.problems().contains("retired: its old"), "no warning once repaired");
            StoddConfig h2 = StoddConfig.load(root.resolve("hand"));
            eq(String.valueOf(h2.value("roadGuardians.bosses")), "[ruined_sorcerer, vihitor_lesser, ryomengyo, vihitor]", "a hand-written choice is kept");
            check(read(hand.resolve("vihitor_lesser.json")).contains("guardsRoad"), "the hand-written file is not touched");
            check(Content.problems().contains("Road 2 is still guarded by vihitor_lesser"), "and is warned about: " + Content.problems());
        } else if (mode.equals("toggles")) {
            // 4.0.2: [islandToggles] in world.toml, one switch per island type
            StoddConfig c = StoddConfig.load(root);
            Path world = root.resolve("config/stodd/world.toml");
            String w = read(world);
            check(w.contains("[islandToggles]") && w.contains("ISLAND TYPES ON OR OFF"), "world.toml has the [islandToggles] table");
            check(!w.contains("does not know"), "no unknown-settings block");
            String table = w.substring(w.indexOf("[islandToggles]"), w.indexOf("[route]"));
            int n = 0;
            for (String id : new String[]{"wild", "frostbound", "desert", "city", "city_future", "city_primitive", "cyberpunk", "nether", "end", "twilight",
                "twilight_wilds", "aether", "blight", "distortion", "ac_primordial", "ac_toxic", "ac_magnetic", "ac_abyssal", "ac_forlorn", "ac_candy",
                "mixed_nether_end", "mixed_twilight_aether", "mixed_nether_twilight", "sky", "deep"}) {
                if (table.matches("(?s).*\\n" + id + " = true.*")) n++; else check(false, "a switch for " + id + " in:\n" + table);
            }
            check(n == 25 && !table.contains("one_piece"), "a switch per type, none for the hidden One Piece type");
            eq(c.value("islandToggles.nether"), true, "islandToggles.nether by default");
            check(c.value("islandThemes.nether.off") == null && stodd.core.gen.IslandBiomes.lists().containsKey("nether"), "everything on by default");
            check(!Content.report().contains("switched off"), "nothing switched off: " + Content.report());

            // switched off by hand in the file (as the Config screen or an editor would), a hidden type and a typo too
            w = w.replace("\nnether = true", "\nnether = false").replace("\nmixed_nether_end = true", "\nmixed_nether_end = false")
                .replace("\ndesert = true", "\ndesert = false").replace("\nsky = true", "\nsky = false")
                .replace("[islandToggles]\n", "[islandToggles]\none_piece = false\nnetherr = false\n");
            Files.write(world, w.getBytes());
            c = StoddConfig.load(root);
            eq(c.value("islandThemes.nether.off"), true, "the Nether Isle is off");
            eq(c.value("islandTypes.nether.enabled"), false, "as \"enabled\": false in its file");
            eq(c.value("islandThemes.mixed_nether_end.off"), true, "the Riftwar Isle is off");
            eq(c.value("islandThemes.desert.off"), true, "an ordinary type is off");
            check(c.value("islandThemes.end.off") == null && c.value("islandThemes.one_piece.off") == null && c.value("islandThemes.wild.off") == null, "the others stay on, the hidden one too");
            eq(c.value("skyIslands.enabled"), false, "sky = false: no sky islands");
            check(!c.skyParams().enabled, "the world generator's sky params say so");
            check(c.skyParams().deepEnabled, "the sunken islands stay");
            Map<String, List<String>> lists = stodd.core.gen.IslandBiomes.lists();
            check(!lists.containsKey("nether") && !lists.containsKey("mixed_nether_end") && lists.containsKey("end") && lists.containsKey("mixed_nether_twilight"),
                "the island biome layer has no list for the types switched off: " + lists.keySet());
            Map<String, Map<String, Object>> g = stodd.core.gen.IslandBiomes.groundByBiome();
            check(g.get("minecraft:crimson_forest") != null && "minecraft:crimson_nylium".equals(g.get("minecraft:crimson_forest").get("minecraft:grass_block"))
                && "minecraft:lava".equals(g.get("minecraft:crimson_forest").get("minecraft:water")),
                "the Nether's ground still goes with its biomes (the Emberdusk Isle's crimson forest): " + g.get("minecraft:crimson_forest"));
            String rep = Content.report();
            check(rep.contains("switched off in world.toml: desert, nether, mixed_nether_end, sky"), "the report says what is off: " + rep);
            String pr = Content.problems();
            check(pr.contains("one_piece = false: a hidden type cannot be switched off") && pr.contains("netherr: there is no island type with this id"),
                "a hidden type and an unknown id are warned about: " + pr);

            // /stodd config set (and the Config screen): written and read back at once
            String ok = StoddConfig.set("islandToggles.end", "false");
            check(ok != null && ok.contains("islandToggles.end"), "set a switch: " + ok);
            eq(StoddConfig.get().value("islandThemes.end.off"), true, "the Ender Isle is off after the set");
            check(!stodd.core.gen.IslandBiomes.lists().containsKey("end"), "and has no biome list");
            StoddConfig.reset("islandToggles.end");
            check(StoddConfig.get().value("islandThemes.end.off") == null && stodd.core.gen.IslandBiomes.lists().containsKey("end"), "reset: on again");
            String bad = null;
            try { StoddConfig.set("islandToggles.end", "maybe"); } catch (IllegalArgumentException e) { bad = e.getMessage(); }
            check(bad != null, "a switch takes true or false only: " + bad);

            // every ordinary type off: Wild stays on, with a warning
            String all = read(world);
            for (String id : new String[]{"wild", "frostbound", "boreal", "oldgrowth", "gloomwood", "woodland", "meadow", "highland", "jungle", "savanna", "desert"})
                all = all.replace("\n" + id + " = true", "\n" + id + " = false");
            Files.write(world, all.getBytes());
            c = StoddConfig.load(root);
            check(c.value("islandThemes.wild.off") == null, "every ordinary type switched off: Wild stays on");
            eq(c.value("islandThemes.frostbound.off"), true, "the others are off");
            check(Content.problems().contains("wild stays on"), "and the log says why: " + Content.problems());
            // the file as it was for the dump (test/toggles_mock.js, IsleTest toggles)
            Files.write(world, w.getBytes());
            StoddConfig.load(root);
        }
        System.out.println(checks + " checks, " + fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
}
