import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import stodd.core.config.StoddConfig;
import stodd.core.gen.IslandBiomes;
import stodd.core.gen.IslandFinder;
import stodd.core.gen.Route;
import stodd.core.gen.SkyField;
import stodd.core.gen.WorldRules;

/**
 * STODD Core 3.14.2: the dimension isles on the REAL route (Route.of with this build's settings, as RouteDensity makes it),
 * for several seeds. Does every dimension type (an island type with a "biomes" list) come out along the route, never
 * nearer than its minDistance, floating or on the ground as its file says, and does the biome layer (IslandBiomes.typeAt,
 * what IslandBiomeSource asks) give every point of such an island its type? A type whose mod is missing (its band off,
 * 02_rules.js) makes no islands at all.
 * <p>
 * usage: IsleTest check <root>   |   IsleTest dump <root> <seed>  (the route's islands as JSON, for test/isle_mock.js)
 */
public class IsleTest {
    static int fails = 0, checks = 0;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    static final long[] SEEDS = {123456789L, -42L, 8675309L, 20261130L};

    static Route route(StoddConfig c, long seed) {
        // the same settings RouteDensity.params() reads
        Route.Params p = new Route.Params();
        p.width = c.integer("route.width", p.width); p.length = c.integer("route.length", p.length);
        p.back = c.integer("route.behindStart", p.back); p.chains = c.integer("route.chains", p.chains);
        p.gapMin = c.integer("route.gapMin", p.gapMin); p.gapMax = c.integer("route.gapMax", p.gapMax);
        p.radiusMin = c.integer("route.radiusMin", p.radiusMin); p.radiusMax = c.integer("route.radiusMax", p.radiusMax);
        p.startRadius = c.integer("route.startRadius", p.startRadius); p.fakeRadius = c.integer("route.fakeFinalRadius", p.fakeRadius);
        p.laughRadius = c.integer("route.laughTaleRadius", p.laughRadius); p.poneglyphEvery = c.integer("route.poneglyphEvery", p.poneglyphEvery);
        p.roads = c.integer("route.roadPoneglyphs", p.roads); p.calmBelt = c.integer("route.calmBelt", p.calmBelt);
        return Route.of(seed, p.clamp());
    }

    static SkyField field(StoddConfig c, long seed, Route r) {
        return new SkyField(seed, c.skyParams(), r::at, (x, z) -> Math.sin(x * 0.01) * Math.cos(z * 0.013));
    }

    /** one island of the route: [node, island, type] */
    static List<Object[]> islands(Route r, SkyField sf) {
        List<Object[]> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        int s = WorldRules.scriptSeed(sf.seed);
        for (int i = 0; i < r.size(); i++) {
            Route.Node n = r.node(i);
            IslandFinder.Island isl = sf.rawIslands().islandAt(n.bx(), n.bz());
            if (isl == null || !seen.add(isl.key())) continue;
            WorldRules.Theme t = WorldRules.get().themeAt(isl.cx, isl.cz, s);
            out.add(new Object[]{n, isl, t == null ? "?" : t.id});
        }
        return out;
    }

    static Object elevation(StoddConfig c, String type) {
        Object e = c.value("islandTypes." + type + ".elevation");
        return e;
    }

    static boolean floats(Object el) { return el instanceof Map && ((Map<?, ?>) el).get("sky") instanceof Number && ((Number) ((Map<?, ?>) el).get("sky")).doubleValue() > 0; }

    public static void main(String[] a) throws Exception {
        Path root = Paths.get(a[1]).toAbsolutePath();
        StoddConfig c = StoddConfig.load(root);
        if (a[0].equals("dump")) { dump(c, Long.parseLong(a[2])); return; }
        if (a[0].equals("toggles")) { toggles(c, a[2]); return; }
        // 3.14.3: IsleTest check <root> <rules.json> - the world rules the scripts hand the generator in game (StoddApi.configure),
        // here those of a pack whose old world.toml has makeover.rarity = "none" (test/rarity_mock.js writes them)
        String live = a.length > 2 ? a[2] : null;
        if (live != null) WorldRules.set(WorldRules.fromJson(new String(Files.readAllBytes(Paths.get(live)), java.nio.charset.StandardCharsets.UTF_8), "test: " + live));
        Map<String, List<String>> lists = IslandBiomes.lists();
        List<String> dims = new ArrayList<>(lists.keySet());
        check(dims.containsAll(List.of("nether", "end", "twilight", "twilight_wilds", "aether", "blight", "distortion", "ac_primordial", "ac_toxic", "ac_magnetic", "ac_abyssal", "ac_forlorn", "ac_candy")), "the dimension and Alex's Caves isle types have biome lists: " + dims);
        Map<String, Integer> total = new LinkedHashMap<>();
        for (long seed : SEEDS) {
            Route r = route(c, seed);
            SkyField sf = field(c, seed, r);
            List<Object[]> all = islands(r, sf);
            check(all.size() > 300, "seed " + seed + ": the route has its islands: " + all.size());
            Map<String, Integer> n = new LinkedHashMap<>();
            for (Object[] v : all) {
                String type = (String) v[2];
                IslandFinder.Island isl = (IslandFinder.Island) v[1];
                if (!lists.containsKey(type)) {
                    // an ordinary island never gets a dimension's biomes
                    if (IslandBiomes.typeAt(sf, isl.cx, isl.cz) != null) check(false, "seed " + seed + ": a " + type + " island gets a biome list at " + isl.cx + "," + isl.cz);
                    continue;
                }
                n.merge(type, 1, Integer::sum);
                double dist = Math.hypot(isl.cx, isl.cz);
                Number min = (Number) c.value("islandTypes." + type + ".minDistance");
                if (min != null && dist < min.doubleValue()) check(false, "seed " + seed + ": a " + type + " island " + (int) dist + " blocks out, nearer than its minDistance " + min);
                Object el = elevation(c, type);
                if ("ground".equals(el) && (sf.isLifted(isl) || sf.isSunk(isl))) check(false, "seed " + seed + ": a " + type + " island is lifted or sunk, its file says ground");
                if (floats(el) && sf.isSunk(isl)) check(false, "seed " + seed + ": a floating " + type + " island is sunk");
                // the biome layer: the centre, the peak and points round the island all have the island's type
                int[][] pts = {{isl.cx, isl.cz}, {isl.peakX, isl.peakZ}};
                for (int[] p : pts) if (!type.equals(IslandBiomes.typeAt(sf, p[0], p[1])))
                    check(false, "seed " + seed + ": the biome layer gives " + IslandBiomes.typeAt(sf, p[0], p[1]) + " at " + p[0] + "," + p[1] + " of a " + type + " island");
                int ring = 0, ok = 0;
                for (int k = 0; k < 16; k++) {
                    double ang = k * Math.PI / 8, rr = isl.radius * 0.5;
                    int x = (int) Math.round(isl.cx + rr * Math.cos(ang)), z = (int) Math.round(isl.cz + rr * Math.sin(ang));
                    if (!isl.contains(x, z)) continue;
                    // 4.0: a lake inside the island's outline is no land (islandAt null) and keeps the sea's biome
                    if (sf.rawIslands().islandAt(x, z) == null) continue;
                    ring++;
                    if (type.equals(IslandBiomes.typeAt(sf, x, z))) ok++;
                }
                if (ring > 0 && ok < ring) check(false, "seed " + seed + ": " + (ring - ok) + " of " + ring + " land points of a " + type + " island at " + isl.cx + "," + isl.cz + " lack its type");
            }
            int lifted = 0, floaters = 0;
            for (Object[] v : all) if (floats(elevation(c, (String) v[2]))) { floaters++; if (sf.isLifted((IslandFinder.Island) v[1])) lifted++; }
            check(floaters == 0 || lifted >= floaters * 0.8, "seed " + seed + ": the floating types (end, aether, blight) float: " + lifted + " of " + floaters);
            for (String t : dims) check(n.getOrDefault(t, 0) > 0, "seed " + seed + ": some " + t + " islands on the route: " + n);
            // 4.0 (route.variety): two route islands in a row are never alike - not the same type, not two cities of any
            // kind, not two lifted, not two sunken
            int pairs = 0, same = 0, cities = 0, ups = 0, downs = 0;
            int sd = WorldRules.scriptSeed(sf.seed);
            for (int i = 0; i < r.size(); i++) {
                Route.Node nd = r.node(i);
                if (nd.prev < 0 || nd.special() || r.node(nd.prev).special()) continue;
                IslandFinder.Island a1 = sf.rawIslands().islandAt(nd.bx(), nd.bz());
                IslandFinder.Island a0 = sf.rawIslands().islandAt(r.node(nd.prev).bx(), r.node(nd.prev).bz());
                if (a1 == null || a0 == null || a1.key().equals(a0.key()) || Route.isLaugh(a1) || Route.isLaugh(a0)) continue;
                WorldRules.Theme t1 = WorldRules.get().themeAt(a1.cx, a1.cz, sd), t0 = WorldRules.get().themeAt(a0.cx, a0.cz, sd);
                pairs++;
                if (t1 != null && t0 != null && t1.id.equals(t0.id)) same++;
                if (t1 != null && t0 != null && Route.cityTheme(t1.id) && Route.cityTheme(t0.id)) cities++;
                if (sf.isLifted(a1) && sf.isLifted(a0) && !(stodd.core.gen.Variety.floats(t1) && stodd.core.gen.Variety.floats(t0))) ups++;
                if (sf.isSunk(a1) && sf.isSunk(a0)) downs++;
            }
            check(pairs > 200, "seed " + seed + ": consecutive route islands compared: " + pairs);
            check(same == 0 && cities == 0, "seed " + seed + ": no two route islands in a row of one type (" + same + ") or two cities (" + cities + ")");
            check(ups == 0 && downs == 0, "seed " + seed + ": no two sky (" + ups + ") or sunken (" + downs + ") islands in a row");
            n.forEach((k, v) -> total.merge(k, v, Integer::sum));
        }

        // a type whose mod is missing: 02_rules.js switches its band off, and then no island is of it
        String text = new String(WorldRules.class.getResourceAsStream("/stodd_world.json").readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        String off = text.replaceAll("(\"id\":\\s*\"distortion\",\\s*\"lo\":[^}]*\"on\":\\s*)true", "$1false");
        check(!off.equals(text), "the Distortion band found in stodd_world.json");
        WorldRules before = WorldRules.get();
        WorldRules.set(WorldRules.fromJson(off, "test: distortion off"));
        int dist = 0, distBiomes = 0;
        for (long seed : SEEDS) {
            Route r = route(c, seed);
            SkyField sf = field(c, seed, r);
            for (Object[] v : islands(r, sf)) {
                IslandFinder.Island isl = (IslandFinder.Island) v[1];
                if ("distortion".equals(v[2])) dist++;
                if ("distortion".equals(IslandBiomes.typeAt(sf, isl.cx, isl.cz))) distBiomes++;
            }
        }
        check(dist == 0 && distBiomes == 0, "with its band off no island is a Distortion Isle: " + dist + " typed, " + distBiomes + " with its biomes");
        WorldRules.set(before);
        System.out.println(checks + " checks, " + fails + " failed (dimension isles on " + SEEDS.length + " routes: " + total + ")");
        if (fails > 0) System.exit(1);
    }

    /**
     * 4.0.2: IsleTest toggles <root> <rules.json> - a world whose world.toml ([islandToggles], ConfigTest toggles) switched
     * the Nether, Riftwar and Desert isles and the sky islands off, with the world rules the scripts make of it
     * (test/toggles_mock.js): no island of those types, none with their biomes, none lifted, and the rest still there.
     */
    static void toggles(StoddConfig c, String rules) throws Exception {
        WorldRules.set(WorldRules.fromJson(new String(Files.readAllBytes(Paths.get(rules)), java.nio.charset.StandardCharsets.UTF_8), "test: " + rules));
        Set<String> gone = Set.of("nether", "mixed_nether_end", "desert");
        Map<String, Integer> total = new java.util.TreeMap<>();
        int typedGone = 0, biomesGone = 0, lifted = 0, sunk = 0, endGround = 0;
        for (long seed : SEEDS) {
            Route r = route(c, seed);
            SkyField sf = field(c, seed, r);
            for (Object[] v : islands(r, sf)) {
                String type = (String) v[2];
                IslandFinder.Island isl = (IslandFinder.Island) v[1];
                total.merge(type, 1, Integer::sum);
                if (gone.contains(type)) typedGone++;
                String bt = IslandBiomes.typeAt(sf, isl.cx, isl.cz);
                if (bt != null && gone.contains(bt)) biomesGone++;
                if (sf.isLifted(isl)) lifted++;
                if (sf.isSunk(isl)) sunk++;
                if (type.equals("end") && !sf.isLifted(isl) && "end".equals(bt)) endGround++;
            }
        }
        check(typedGone == 0, "no island of a switched-off type (the Nether, Riftwar and Desert isles): " + typedGone);
        check(biomesGone == 0, "and none with their biomes: " + biomesGone);
        check(lifted == 0, "sky = false: no island is lifted, the Ender, Aether and Blighted isles neither: " + lifted);
        check(sunk > 0, "the sunken islands stay: " + sunk);
        check(endGround > 0 && endGround == total.getOrDefault("end", 0), "the Ender Isles are on the ground, with their biomes: " + endGround);
        for (String t : new String[]{"wild", "frostbound", "jungle", "city", "end", "aether", "twilight", "mixed_nether_twilight", "mixed_twilight_aether"})
            check(total.getOrDefault(t, 0) > 0, "still some " + t + " islands: " + total);
        System.out.println(checks + " checks, " + fails + " failed (" + total + ")");
        if (fails > 0) System.exit(1);
    }

    /** the route's islands for one seed, as the world generator types them (for test/isle_mock.js) */
    static void dump(StoddConfig c, long seed) {
        Route r = route(c, seed);
        SkyField sf = field(c, seed, r);
        StringBuilder sb = new StringBuilder("{\"seed\": ").append(seed).append(", \"scriptSeed\": ").append(WorldRules.scriptSeed(seed));
        sb.append(", \"start\": [").append(r.start.bx()).append(", ").append(r.start.bz()).append("], \"nodes\": [");
        for (int i = 0; i < r.size(); i++) {
            Route.Node n = r.node(i);
            sb.append(i == 0 ? "" : ", ").append("[").append(n.id).append(", ").append(n.bx()).append(", ").append(n.bz()).append("]");
        }
        sb.append("], \"islands\": [");
        boolean first = true;
        for (Object[] v : islands(r, sf)) {
            IslandFinder.Island isl = (IslandFinder.Island) v[1];
            WorldRules.Theme t = WorldRules.get().themeById.get((String) v[2]);
            sb.append(first ? "" : ",\n ").append("{\"key\": \"").append(isl.key()).append("\", \"node\": ").append(((Route.Node) v[0]).id)
                .append(", \"cx\": ").append(isl.cx).append(", \"cz\": ").append(isl.cz).append(", \"px\": ").append(isl.peakX).append(", \"pz\": ").append(isl.peakZ)
                .append(", \"r\": ").append(isl.radius).append(", \"type\": \"").append(v[2]).append("\", \"name\": \"").append(t == null ? v[2] : t.name)
                .append("\", \"color\": \"").append(t == null ? "white" : t.color).append("\", \"lifted\": ").append(sf.isLifted(isl)).append(", \"sunk\": ").append(sf.isSunk(isl))
                .append(", \"listed\": ").append(IslandBiomes.listOf((String) v[2]) != null).append("}");
            first = false;
        }
        sb.append("], \"lists\": {");
        first = true;
        for (Map.Entry<String, List<String>> e : IslandBiomes.lists().entrySet()) {
            sb.append(first ? "" : ", ").append("\"").append(e.getKey()).append("\": [");
            for (int k = 0; k < e.getValue().size(); k++) sb.append(k == 0 ? "" : ", ").append("\"").append(e.getValue().get(k)).append("\"");
            sb.append("]");
            first = false;
        }
        sb.append("}, \"grounds\": {");
        first = true;
        for (Map.Entry<String, Map<String, Object>> e : IslandBiomes.groundByBiome().entrySet()) {
            sb.append(first ? "" : ", ").append("\"").append(e.getKey()).append("\": {");
            boolean f2 = true;
            for (Map.Entry<String, Object> b : e.getValue().entrySet()) {
                sb.append(f2 ? "" : ", ").append("\"").append(b.getKey()).append("\": ");
                if (b.getValue() instanceof Number) sb.append(b.getValue()); else sb.append("\"").append(b.getValue()).append("\"");
                f2 = false;
            }
            sb.append("}");
            first = false;
        }
        sb.append("}}");
        System.out.println(sb);
    }
}
