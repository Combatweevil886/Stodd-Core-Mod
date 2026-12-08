import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import stodd.core.config.StoddConfig;
import stodd.core.content.TypeRules;
import stodd.core.gen.IslandBiomes;
import stodd.core.gen.IslandClimates;
import stodd.core.gen.IslandFinder;
import stodd.core.gen.SkyField;
import stodd.core.gen.WorldRules;

/**
 * The patched SkyField with a made-up island field: does each island TYPE get lifted / sunk as its file says, does each
 * biome family get its climate over the whole island (3.12), do raised islands stay free of ice, and which islands get
 * a biome list (the Nether and End isles)?
 */
public class WorldTest {
    static int fails = 0, checks = 0;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    static final int GRID = 1100, R = 230, N = 9;
    static final long SEED = 123456789L;

    static double cont(int x, int z) {
        double best = -0.55;
        int gi = Math.floorDiv(x + GRID / 2, GRID), gj = Math.floorDiv(z + GRID / 2, GRID);
        for (int i = gi - 1; i <= gi + 1; i++) for (int j = gj - 1; j <= gj + 1; j++) {
            if (Math.abs(i) > N || Math.abs(j) > N) continue;
            double d = Math.hypot(x - i * GRID, z - j * GRID);
            best = Math.max(best, 0.55 - 0.9 * d / R);
        }
        return best;
    }

    static Map<String, Object[]> scan(SkyField sf) {
        IslandFinder f = sf.rawIslands();
        Map<String, Object[]> out = new LinkedHashMap<>();
        WorldRules wr = WorldRules.get();
        int s = WorldRules.scriptSeed(SEED);
        for (int i = -N; i <= N; i++) for (int j = -N; j <= N; j++) {
            IslandFinder.Island isl = f.islandAt(i * GRID, j * GRID);
            if (isl == null) continue;
            String theme = wr.themeAt(isl.cx, isl.cz, s).id;
            out.put(isl.key(), new Object[]{theme, sf.isLifted(isl), sf.domeOf(isl) != null, isl});
        }
        return out;
    }

    static SkyField field(StoddConfig c) {
        SkyField.Params p = c.skyParams();
        return new SkyField(SEED, p, WorldTest::cont, (x, z) -> Math.sin(x * 0.01) * Math.cos(z * 0.013));
    }

    static boolean eligible(StoddConfig c, IslandFinder.Island isl) {
        return isl.radius >= c.skyParams().minRadius && Math.hypot(isl.cx, isl.cz) >= c.skyParams().minSpawnDistance && !isl.contains(0, 0);
    }

    static boolean in(double v, double[] band) { return v >= band[0] - 1e-9 && v <= band[1] + 1e-9; }

    public static void main(String[] a) throws Exception {
        Path root = Paths.get(a[0]).toAbsolutePath();
        Path d = root.resolve("config/stodd/content");
        // 1. built-in definitions only
        StoddConfig c = StoddConfig.load(root);
        check(TypeRules.active(), "the built-in types set their own elevation (frostbound, nether: ground; end: sky)");
        SkyField sf = field(c);
        Map<String, Object[]> base = scan(sf);
        int lifted = 0, sunk = 0;
        Map<String, Integer> themes = new LinkedHashMap<>();
        for (Object[] v : base.values()) { if ((Boolean) v[1]) lifted++; if ((Boolean) v[2]) sunk++; themes.merge((String) v[0], 1, Integer::sum); }
        System.out.println(base.size() + " islands, " + lifted + " lifted, " + sunk + " sunk; themes " + themes);
        check(base.size() > 300, "enough islands");
        check(lifted > 20 && sunk > 10, "some lifted and sunk");
        Set<String> gone = new HashSet<>(Arrays.asList("jujutsu", "arcane", "ember", "sakura", "ruins", "crystal", "skull", "lavender", "dragon"));
        check(themes.keySet().stream().noneMatch(gone::contains) && !themes.containsKey("one_piece"), "no retired type is rolled, nor the hidden one_piece: " + themes.keySet());
        for (String t : new String[]{"wild", "frostbound", "boreal", "oldgrowth", "gloomwood", "woodland", "meadow", "highland", "jungle", "savanna", "desert", "nether", "end"})
            check(themes.getOrDefault(t, 0) > 0, "some " + t + " islands");
        int frostUp = 0, netherUp = 0, endDown = 0, endGround = 0, endNear = 0;
        for (Object[] v : base.values()) {
            String th = (String) v[0];
            boolean up = (Boolean) v[1], down = (Boolean) v[2];
            IslandFinder.Island isl = (IslandFinder.Island) v[3];
            if (th.equals("frostbound") && (up || down)) frostUp++;
            if (th.equals("nether") && (up || down)) netherUp++;
            if (th.equals("end") && down) endDown++;
            if (th.equals("end") && eligible(c, isl) && !up) endGround++;
            if (th.equals("end") && Math.hypot(isl.cx, isl.cz) < 6000) endNear++;
        }
        check(frostUp == 0, "frostbound islands are never lifted or sunk (no ice round streams and drops): " + frostUp);
        check(netherUp == 0, "the Nether Isle stays on the ground: " + netherUp);
        check(endDown == 0 && endGround == 0, "the Ender Isle always floats when it may: " + endDown + " sunk, " + endGround + " on the ground");
        check(endNear == 0, "and only from 6000 blocks out: " + endNear);

        // 3.12.1: every sky island's Knock-Up Streams stand outside its cloud sea, are built (a cloud cell holds them) and
        // have a spot on the clouds to set a ship or a player down
        int streams = 0, inCloud = 0, unbuilt = 0, noLanding = 0, skyIsl = 0, noStream = 0;
        double outer = stodd.core.gen.SkyStreams.cloudOuter(sf), closest = 1e9;
        for (Object[] v : base.values()) {
            IslandFinder.Island isl = (IslandFinder.Island) v[3];
            if (!(Boolean) v[1]) continue;
            skyIsl++;
            List<SkyField.Stream> st = sf.skyStreams(isl);
            if (st.isEmpty()) noStream++;
            for (SkyField.Stream s : st) {
                streams++;
                double gapNow = sf.distanceToLand(isl, s.x, s.z) - s.r;
                closest = Math.min(closest, gapNow);
                if (gapNow < outer + 4) inCloud++;
                SkyField.CloudCell cc = sf.cloudCell(s.x - 8, s.z - 8, 16);
                if (cc == null || cc.streams.stream().noneMatch(q -> q.x == s.x && q.z == s.z)) unbuilt++;
                int[] n = stodd.core.gen.SkyStreams.near(sf, s.x, s.z, 4);
                boolean ok = false;
                for (int k = 0; k + 8 < n.length; k += 9) {
                    if (n[k] != s.x || n[k + 1] != s.z) continue;
                    SkyField.CloudCell lc = sf.cloudCell(n[k + 5], n[k + 7], 1);
                    ok = n[k + 8] == 1 && lc != null && lc.topAt(0) > 0 && n[k + 6] == lc.topAt(0) + 1 && sf.skyIslandAt(n[k + 5], n[k + 7]) == null;
                }
                if (!ok) noLanding++;
            }
        }
        System.out.println(skyIsl + " sky islands, " + streams + " streams, the nearest " + Math.round(closest) + " blocks from land (clouds end at " + Math.round(outer) + ")");
        check(skyIsl > 0 && streams >= skyIsl, "every sky island has its stream: " + streams + " for " + skyIsl + " (" + noStream + " without)");
        check(inCloud == 0, "no stream in the cloud sea (3.12.1): " + inCloud + " of " + streams);
        check(unbuilt == 0, "every stream is in a cloud cell, so it is built: " + unbuilt + " not");
        check(noLanding == 0, "every stream has a spot on the clouds to set down on: " + noLanding + " not");

        // 4.0: a cloud bridge joins each stream to its island's cloud sea on the island's side; every other side is open air
        int bridged = 0, gaps = 0, collars = 0, checked = 0;
        for (Object[] v : base.values()) {
            IslandFinder.Island isl = (IslandFinder.Island) v[3];
            if (!(Boolean) v[1]) continue;
            for (SkyField.Stream s : sf.skyStreams(isl)) {
                checked++;
                double dx = isl.cx - s.x, dz = isl.cz - s.z, len = Math.hypot(dx, dz);
                dx /= len; dz /= len;
                boolean joined = false, gap = false;
                for (int dd = s.r + 2; dd < len; dd++) {
                    int x = (int) Math.round(s.x + dx * dd), z = (int) Math.round(s.z + dz * dd);
                    if (sf.skyIslandAt(x, z) != null) break;
                    SkyField.CloudCell cc = sf.cloudCell(x, z, 1);
                    boolean cloud = cc != null && cc.topAt(0) > 0;
                    if (!cloud) { gap = true; break; }
                    if (sf.distanceToLand(isl, x, z) <= outer - 6) { joined = true; break; }
                }
                if (joined && !gap) bridged++; else gaps++;
                // away from the island and to either side, 5 blocks out from the stream's edge: no cloud
                double[][] dirs = {{-dx, -dz}, {-dz, dx}, {dz, -dx}};
                for (double[] u : dirs) {
                    int x = (int) Math.round(s.x + u[0] * (s.r + 5)), z = (int) Math.round(s.z + u[1] * (s.r + 5));
                    SkyField.CloudCell cc = sf.cloudCell(x, z, 1);
                    if (cc != null && cc.topAt(0) > 0 && sf.distanceToLand(isl, x, z) > outer + 2) collars++;
                }
            }
        }
        System.out.println(checked + " streams: " + bridged + " bridged to the cloud sea, " + gaps + " not, " + collars + " clouded sides");
        check(checked > 0 && gaps == 0, "4.0: every stream has an unbroken cloud bridge to its cloud sea: " + gaps + " of " + checked + " not");
        check(collars == 0, "4.0: no cloud on a stream's other sides: " + collars);
        check(closest < 24 + 10 + outer, "4.0: streams come closer to the ring (gap 12): nearest " + Math.round(closest) + " from land");

        // 2. the climate families (IslandClimates): the whole island in its band, the rest left alone
        Map<String, double[]> fams = IslandClimates.families();
        check(fams.containsKey("frostbound") && fams.containsKey("jungle") && !fams.containsKey("wild"), "families: " + fams.keySet());
        double[] frozen = IslandClimates.band("frozen", true), warm = IslandClimates.band("warm", true), wet = IslandClimates.band("wet", false);
        check(Arrays.equals(frozen, new double[]{-1 + 0.03, -0.45 - 0.03}), "band frozen: " + Arrays.toString(frozen));
        check(Arrays.equals(IslandClimates.band(Arrays.asList("arid", "wet"), false), new double[]{-0.97, 0.97}), "band arid..wet");
        check(Arrays.equals(IslandClimates.band(Arrays.asList(-0.2, 0.1), true), new double[]{-0.2, 0.1}), "band by numbers");
        check(IslandClimates.band("lukewarm", true) == null && IslandClimates.band(Arrays.asList(0.5, 0.1), true) == null, "bad bands are refused");
        check(IslandClimates.bandName(-0.6, true).equals("frozen") && IslandClimates.bandName(0.35, false).equals("wet"), "band names");
        int famBad = 0, famPts = 0, ownLeft = 0, ownPts = 0, thawBad = 0, thawPts = 0, seaThaw = 0, seaPts = 0;
        Set<String> spread = new HashSet<>();
        for (Object[] v : base.values()) {
            String th = (String) v[0];
            IslandFinder.Island isl = (IslandFinder.Island) v[3];
            boolean raised = (Boolean) v[1] || (Boolean) v[2];
            double[] fam = fams.get(th);
            // points over the whole island, not just its middle
            for (int k = 0; k < 24; k++) {
                double ang = k * Math.PI / 12, rr = isl.radius * (0.15 + 0.8 * (k % 4) / 3.0);
                int x = isl.cx + (int) Math.round(Math.cos(ang) * rr), z = isl.cz + (int) Math.round(Math.sin(ang) * rr);
                IslandFinder.Island at = sf.rawIslands().islandAt(x, z);
                if (at == null || !at.key().equals(isl.key())) continue;
                double t = IslandClimates.value(sf, 0, x, z, 0.9), h = IslandClimates.value(sf, 1, x, z, -0.9);
                if (fam != null) {
                    famPts++;
                    double[] tb = {fam[0], fam[1]};
                    if (raised && tb[1] < -0.40) tb = new double[]{fam[0], -0.40};
                    if (!(in(t, tb) || (raised && t >= -0.40)) || !in(h, new double[]{fam[2], fam[3]})) famBad++;
                    if (th.equals("frostbound")) spread.add(IslandClimates.bandName(h, false));
                } else {
                    ownPts++;
                    if (t == 0.9 && h == -0.9) ownLeft++;
                }
                if (raised) {
                    thawPts++;
                    if (IslandClimates.value(sf, 0, x, z, -0.95) < -0.40 - 1e-9) thawBad++;
                }
            }
            // the sea just off a raised island's coast
            if (raised) for (int k = 0; k < 8; k++) {
                double ang = k * Math.PI / 4;
                int x = isl.cx + (int) Math.round(Math.cos(ang) * (isl.radius + 40)), z = isl.cz + (int) Math.round(Math.sin(ang) * (isl.radius + 40));
                if (sf.rawIslands().islandAt(x, z) != null) continue;
                seaPts++;
                if (IslandClimates.value(sf, 0, x, z, -0.95) >= -0.40 - 1e-9) seaThaw++;
            }
        }
        System.out.println(famPts + " family points, " + ownPts + " others, " + thawPts + " on raised islands, " + seaPts + " sea points round them");
        check(famPts > 1000 && famBad == 0, "every point of a family island is in its family's climate: " + famBad + " of " + famPts);
        check(ownPts > 100 && ownLeft == ownPts, "wild, city and Night City islands keep the route's climate: " + ownLeft + " of " + ownPts);
        check(spread.size() >= 3, "a family still varies across its islands (frostbound humidity: " + spread + ")");
        check(thawPts > 50 && thawBad == 0, "no raised island is frozen: " + thawBad + " of " + thawPts);
        check(seaPts > 50 && seaThaw == seaPts, "nor the sea round it (no icebergs): " + seaThaw + " of " + seaPts);
        double far = IslandClimates.value(sf, 0, GRID / 2 + 3, GRID / 2 + 3, -0.95);
        check(far == -0.95 || far == -0.40, "open sea keeps its climate unless a raised island is near: " + far);

        // 3. the biome lists (IslandBiomes): the Nether and End isles, patches that hold together
        List<String> nl = IslandBiomes.listOf("nether"), el = IslandBiomes.listOf("end");
        check(nl != null && nl.contains("minecraft:crimson_forest") && nl.contains("betternether:nether_jungle"), "the Nether Isle's list: " + nl);
        check(el != null && el.contains("endergetic:poise_forest") && el.contains("stodd:chorus_highlands") && !el.contains("minecraft:end_highlands"), "the Ender Isle's list: " + el);
        check(el.stream().filter("endergetic:poise_forest"::equals).count() == 3, "weights repeat an entry: " + el);
        check(IslandBiomes.listOf("wild") == null && IslandBiomes.listOf("frostbound") == null, "climate families have no list");
        int typed = 0, typedBad = 0;
        for (Object[] v : base.values()) {
            String th = (String) v[0];
            IslandFinder.Island isl = (IslandFinder.Island) v[3];
            String t = IslandBiomes.typeAt(sf, isl.cx, isl.cz);
            boolean want = IslandBiomes.listOf(th) != null;
            if (want) typed++;
            if (want != th.equals(t)) typedBad++;
        }
        check(typed > 5 && typedBad == 0, "typeAt names exactly the islands with a biome list (the Nether, End and dimension isles): " + typedBad + " wrong of " + base.size());
        // 3.14: the dimension isles and their ground (IslandGround swaps these blocks in as the island is made)
        List<String> tl = IslandBiomes.listOf("twilight"), al = IslandBiomes.listOf("aether");
        check(tl != null && tl.contains("twilightforest:enchanted_forest") && IslandBiomes.listOf("twilight_wilds").contains("twilightforest:final_plateau"), "the Twilight isles' lists");
        check(al != null && al.contains("aether:skyroot_meadow") && al.contains("aether_redux:gilded_groves") && IslandBiomes.listOf("blight").contains("aether_redux:the_blight")
            && IslandBiomes.listOf("distortion").contains("threateningly_mobs:cursed_nest"), "the Aether, Blighted and Distortion isles' lists");
        Map<String, Map<String, Object>> g = IslandBiomes.groundByBiome();
        Map<String, Object> meadow = g.get("aether:skyroot_meadow"), blight = g.get("aether_redux:the_blight"), caps = g.get("aether_redux:cloudcaps");
        check(meadow != null && "aether:aether_grass_block[double_drops=true]".equals(meadow.get("minecraft:grass_block")) && "aether:holystone[double_drops=true]".equals(meadow.get("minecraft:stone"))
            && Integer.valueOf(72).equals(meadow.get("depth")), "an Aether isle's ground: Aether grass over holystone, 72 deep: " + meadow);
        check(blight != null && "aether_redux:blighted_aether_grass_block".equals(blight.get("minecraft:grass_block")) && "aether:quicksoil[double_drops=true]".equals(blight.get("minecraft:sand")),
            "a biome's own ground over its type's (the Blight's grass, the type's quicksoil): " + blight);
        check(caps != null && "aether:aether_grass_block[double_drops=true]".equals(caps.get("minecraft:grass_block")), "the cloudcaps on a Blighted isle keep the type's Aether grass: " + caps);
        check(g.get("twilightforest:thornlands") != null && "twilightforest:deadrock".equals(g.get("twilightforest:thornlands").get("minecraft:stone"))
            && Integer.valueOf(64).equals(g.get("twilightforest:thornlands").get("depth")), "the thornlands are deadrock");
        check(!g.containsKey("twilightforest:dark_forest") && !g.containsKey("twilightforest:forest"),
            "biomes with nothing to swap are left alone (the Dark Forest, the Twilight Isle)");
        // 4.0: the Nether isle's ground: water becomes lava, with a magma barrier where it would touch the sea
        check(g.get("minecraft:crimson_forest") != null && "minecraft:lava".equals(g.get("minecraft:crimson_forest").get("minecraft:water"))
            && "minecraft:magma_block".equals(g.get("minecraft:crimson_forest").get("barrier")),
            "a Nether isle's water is lava, with a magma barrier: " + g.get("minecraft:crimson_forest"));
        // 4.0.2: the grass safety net - grass left on a Nether or End biome becomes the dimension's own, and the mixed isles'
        // Nether and End biomes get the same (a ground goes with the biome), while their Twilight and Aether halves keep theirs
        Map<String, Object> wastes = g.get("minecraft:nether_wastes"), crimson = g.get("minecraft:crimson_forest"), warped = g.get("minecraft:warped_forest"),
            soul = g.get("minecraft:soul_sand_valley"), deltas = g.get("minecraft:basalt_deltas"), jungleN = g.get("betternether:nether_jungle");
        check(wastes != null && "minecraft:netherrack".equals(wastes.get("minecraft:grass_block")) && "minecraft:netherrack".equals(wastes.get("minecraft:dirt"))
            && "minecraft:netherrack".equals(wastes.get("minecraft:snow_block")) && "minecraft:lava".equals(wastes.get("minecraft:water")), "the Nether wastes: grass and dirt become netherrack, water still lava: " + wastes);
        check("minecraft:crimson_nylium".equals(crimson.get("minecraft:grass_block")) && "minecraft:netherrack".equals(crimson.get("minecraft:dirt"))
            && "minecraft:warped_nylium".equals(warped.get("minecraft:grass_block")), "the crimson and warped forests: grass becomes their nylium");
        check("minecraft:soul_soil".equals(soul.get("minecraft:grass_block")) && "minecraft:soul_sand".equals(soul.get("minecraft:sand"))
            && "minecraft:basalt".equals(deltas.get("minecraft:grass_block")) && "minecraft:blackstone".equals(deltas.get("minecraft:sand")), "the soul sand valley and the deltas: their own");
        check(jungleN != null && "minecraft:netherrack".equals(jungleN.get("minecraft:grass_block")) && Integer.valueOf(96).equals(jungleN.get("depth")), "a modded Nether biome too: " + jungleN);
        for (String b : new String[]{"minecraft:end_barrens", "minecraft:end_midlands", "endergetic:poise_forest", "stodd:chorus_highlands"}) {
            Map<String, Object> e = g.get(b);
            check(e != null && "minecraft:end_stone".equals(e.get("minecraft:grass_block")) && "minecraft:end_stone".equals(e.get("minecraft:dirt"))
                && "minecraft:end_stone".equals(e.get("minecraft:stone")), b + ": grass, dirt and stone become end stone: " + e);
        }
        List<String> rift = IslandBiomes.listOf("mixed_nether_end"), ember = IslandBiomes.listOf("mixed_nether_twilight"), dusk = IslandBiomes.listOf("mixed_twilight_aether");
        check(rift != null && ember != null && dusk != null, "the mixed isles have their lists");
        int riftBad = 0, emberBad = 0, duskBad = 0;
        java.util.Set<String> noGrass = new java.util.HashSet<>(Arrays.asList("minecraft:netherrack", "minecraft:crimson_nylium", "minecraft:warped_nylium",
            "minecraft:soul_soil", "minecraft:basalt", "minecraft:end_stone"));
        for (String b : rift) { Map<String, Object> e = g.get(b); if (e == null || !noGrass.contains(String.valueOf(e.get("minecraft:grass_block")))) riftBad++; }
        for (String b : ember) {
            Map<String, Object> e = g.get(b);
            if (b.startsWith("twilightforest:") ? e != null && e.get("minecraft:grass_block") != null
                : e == null || !noGrass.contains(String.valueOf(e.get("minecraft:grass_block")))) emberBad++;
        }
        for (String b : dusk) {
            Map<String, Object> e = g.get(b);
            if (b.startsWith("twilightforest:") ? e != null && e.get("minecraft:grass_block") != null
                : e == null || !String.valueOf(e.get("minecraft:grass_block")).startsWith("aether")) duskBad++;
        }
        check(riftBad == 0, "the Riftwar Isle: every biome, Nether and End, has no grass left: " + riftBad + " of " + rift.size() + " without");
        check(emberBad == 0, "the Emberdusk Isle: its Nether biomes no grass, its Twilight ones keep their grass: " + emberBad + " wrong");
        check(duskBad == 0, "the Duskheaven Isle: Aether grass on its Aether half, its Twilight half keeps its grass: " + duskBad + " wrong");
        check("threateningly_mobs:cursed_clump".equals(g.get("threateningly_mobs:cursed_nest").get("minecraft:grass_block"))
            && "threateningly_mobs:orderless_stone".equals(g.get("threateningly_mobs:distortion_land").get("minecraft:stone")), "the Distortion's ground");
        int n = 6, changes = 0;
        int[] seen = new int[n];
        int prev = IslandBiomes.pick(SEED, 0, 0, n);
        for (int x = 4; x < 6000; x += 4) {
            int p = IslandBiomes.pick(SEED, x, 777, n);
            seen[p]++;
            if (p != prev) changes++;
            prev = p;
        }
        for (int z = 0; z < 6000; z += 16) seen[IslandBiomes.pick(SEED, -3000, z, n)]++;
        check(IslandBiomes.pick(SEED, 1234, -987, n) == IslandBiomes.pick(SEED, 1234, -987, n), "pick is stable");
        check(changes > 6000 / IslandBiomes.patchSize() / 3 && changes < 6000 / IslandBiomes.patchSize() * 3, "patches of about " + IslandBiomes.patchSize() + " blocks: " + changes + " changes over 6000");
        check(Arrays.stream(seen).allMatch(s -> s > 0), "every biome of the list comes up: " + Arrays.toString(seen));

        // 4. per-type elevation from a file
        Files.createDirectories(d.resolve("islands"));
        Files.write(d.resolve("islands/wild.json"), "{ \"elevation\": \"ground\" }".getBytes());
        Files.write(d.resolve("islands/woodland.json"), "{ \"elevation\": { \"sky\": 1 } }".getBytes());
        Files.write(d.resolve("islands/gloomwood.json"), "{ \"elevation\": { \"sky\": 0, \"sunken\": 1 } }".getBytes());
        c = StoddConfig.load(root);
        check(TypeRules.active(), "type overrides on");
        Map<String, Object[]> now = scan(field(c));
        int changed = 0, wildUp = 0, wdDown = 0, gwUp = 0, gwDry = 0, otherDiff = 0;
        Set<String> special = new HashSet<>(Arrays.asList("wild", "woodland", "gloomwood"));
        for (Map.Entry<String, Object[]> e : now.entrySet()) {
            Object[] v = e.getValue(), b = base.get(e.getKey());
            String th = (String) v[0];
            boolean up = (Boolean) v[1], down = (Boolean) v[2];
            IslandFinder.Island isl = (IslandFinder.Island) v[3];
            if (th.equals("wild") && (up || down)) wildUp++;
            if (th.equals("woodland") && eligible(c, isl) && !up) wdDown++;
            if (th.equals("gloomwood") && up) gwUp++;
            if (th.equals("gloomwood") && eligible(c, isl) && !down) gwDry++;
            if (!special.contains(th) && (up != (Boolean) b[1])) otherDiff++;
            if (up != (Boolean) b[1] || down != (Boolean) b[2]) changed++;
        }
        System.out.println(changed + " islands changed");
        check(wildUp == 0, "wild (ground) is never lifted or sunk: " + wildUp);
        check(wdDown == 0, "woodland (sky 1) is always lifted when it may be: " + wdDown);
        check(gwUp == 0, "gloomwood (sky 0) is never lifted: " + gwUp);
        check(gwDry == 0, "gloomwood (sunken 1) is always sunk when it may be: " + gwDry);
        check(otherDiff == 0, "other types keep their sky rolls: " + otherDiff);
        check(changed > 10, "something changed");
        // 5. city kind
        check(WorldRules.get().themeById.get("city").isCity(), "city is a city");
        check(!WorldRules.get().themeById.get("desert").isCity(), "desert is not a city");
        Files.write(d.resolve("islands/desert.json"), "{ \"kind\": \"city\", \"city\": { \"like\": \"city\" } }".getBytes());
        StoddConfig.load(root);
        check(WorldRules.get().themeById.get("desert").isCity(), "desert made a city by its kind");
        check(!WorldRules.get().themeById.get("woodland").isCity(), "woodland is not");
        System.out.println(checks + " checks, " + fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
}
