import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import stodd.core.config.StoddConfig;
import stodd.core.gen.Route;
import stodd.core.gen.RouteWeave;
import stodd.core.mc.RouteStyle;

/**
 * STODD Core 4.0.3: the woven routes (RouteWeave, Patch403R) on the real route (Route.of with this build's settings), for
 * several seeds.
 * <ul>
 *   <li>straight (an older world): every island exactly where 4.0.2 put it - the same route, node for node, as the last
 *       release's jar builds (its Route class loaded from that jar);</li>
 *   <li>woven: every chain sails long diagonal legs both ways (south-east and south-west), stays inside the Calm Belts,
 *       crosses other chains, keeps its spacing, and reaches Raftel; some islands are on two chains (a fork: both chains'
 *       next islands in its next, its own chain's first; its prev its own chain's); following any chain island by island
 *       from Dawn Island gets to Raftel; no two islands overlap; the Road Poneglyphs, Poneglyphs, bosses and Vihitor are
 *       still placed;</li>
 *   <li>RouteStyle: a new world folder (no saved chunk) weaves, an older one stays straight, and the answer is written down
 *       and read back.</li>
 * </ul>
 * usage: RouteTest <root> [<4.0.2 jar>]   |   RouteTest stats <root>  (numbers only)
 */
public class RouteTest {
    static int fails = 0, checks = 0;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    static final long[] SEEDS = {123456789L, -42L, 8675309L, 20261130L, 7L, 999999937L};

    static Route.Params params(StoddConfig c) {
        Route.Params p = new Route.Params();
        p.width = c.integer("route.width", p.width); p.length = c.integer("route.length", p.length);
        p.back = c.integer("route.behindStart", p.back); p.chains = c.integer("route.chains", p.chains);
        p.gapMin = c.integer("route.gapMin", p.gapMin); p.gapMax = c.integer("route.gapMax", p.gapMax);
        p.radiusMin = c.integer("route.radiusMin", p.radiusMin); p.radiusMax = c.integer("route.radiusMax", p.radiusMax);
        p.startRadius = c.integer("route.startRadius", p.startRadius); p.fakeRadius = c.integer("route.fakeFinalRadius", p.fakeRadius);
        p.laughRadius = c.integer("route.laughTaleRadius", p.laughRadius); p.poneglyphEvery = c.integer("route.poneglyphEvery", p.poneglyphEvery);
        p.roads = c.integer("route.roadPoneglyphs", p.roads); p.calmBelt = c.integer("route.calmBelt", p.calmBelt);
        return p.clamp();
    }

    static Route build(StoddConfig c, long seed, String style) {
        RouteWeave.setWorldStyle(style, "test");
        return Route.of(seed, params(c));
    }

    static double heading(Route.Node a, Route.Node b) { return Math.toDegrees(Math.atan2(b.x - a.x, b.z - a.z)); }   // 0 = due south, + = east

    public static void main(String[] a) throws Exception {
        boolean stats = a[0].equals("stats");
        STATS = stats;
        Path root = Paths.get(stats ? a[1] : a[0]).toAbsolutePath();
        StoddConfig c = StoddConfig.load(root);
        check("auto".equals(RouteWeave.configured()), "route.style is auto by default: " + RouteWeave.configured());
        Path old = !stats && a.length > 1 ? Paths.get(a[1]) : null;
        int totalShared = 0;
        long t0 = System.nanoTime();
        for (long seed : SEEDS) {
            // ---------------------------------------------------------- straight: 4.0.2's route, island for island
            Route s = build(c, seed, "straight");
            check(RouteWeave.summary(s).equals("straight"), "seed " + seed + ": an older world's route is straight: " + RouteWeave.summary(s));
            if (old != null) compareOld(old, s, seed);
            long fp = hash(s);
            Long want = GOLDEN.get(seed);
            if (stats) System.out.println("seed " + seed + ": straight route hash " + fp + "L");
            else check(want != null && want == fp, "seed " + seed + ": an older world's route is 4.0.2's (its fingerprint): " + fp + " / " + want);
            // ---------------------------------------------------------- woven
            Route w = build(c, seed, "weave");
            check(w != s, "seed " + seed + ": a new style builds a new route (the old one is forgotten)");
            check(RouteWeave.summary(w).startsWith("woven"), "seed " + seed + ": a new world's route is woven: " + RouteWeave.summary(w));
            Route.Params p = w.p;
            double edge = p.width / 2.0 - p.calmBelt;
            int chains = w.chainCount();
            Map<Integer, Set<Integer>> chainsOf = new HashMap<>();
            for (int ci = 0; ci < chains; ci++) for (int id : w.chainNodes[ci]) chainsOf.computeIfAbsent(id, k -> new HashSet<>()).add(ci);
            int shared = 0, sharedOk = 0;
            for (Map.Entry<Integer, Set<Integer>> e : chainsOf.entrySet()) if (e.getValue().size() > 1) {
                shared++;
                Route.Node n = w.node(e.getKey());
                boolean ok = e.getValue().size() == 2 && n.next != null && n.next.length == 2 && n.kind == 1;
                // its own chain's next first, and its prev its own chain's island before it
                int[] own = w.chainNodes[n.chain];
                int at = -1;
                for (int i = 0; i < own.length; i++) if (own[i] == n.id) at = i;
                ok &= at > 0 && at + 1 < own.length && n.next[0] == own[at + 1] && n.prev == own[at - 1];
                for (int ci : e.getValue()) {
                    int[] l = w.chainNodes[ci];
                    for (int i = 1; i < l.length; i++) if (l[i] == n.id) ok &= contains(w.node(l[i - 1]).next, n.id) && i + 1 < l.length && contains(n.next, l[i + 1]);
                }
                if (ok) sharedOk++;
            }
            totalShared += shared;
            int legs = 0, off = 0, east = 0, west = 0, longest = 0;
            double maxGap = 0, minGap = 1e9;
            int[] perChainEast = new int[chains], perChainWest = new int[chains];
            boolean inside = true, reach = true;
            for (int ci = 0; ci < chains; ci++) {
                int[] l = w.chainNodes[ci];
                for (int i = 0; i < l.length; i++) {
                    Route.Node n = w.node(l[i]);
                    if (Math.abs(n.x) + n.r > edge + 1) inside = false;
                    if (i == 0) continue;
                    Route.Node m = w.node(l[i - 1]);
                    double g = Math.hypot(n.x - m.x, n.z - m.z);
                    maxGap = Math.max(maxGap, g); minGap = Math.min(minGap, g);
                    if (n.z < w.start.z + 12000 || n.z > w.fake.z - 12000) continue;      // the open sea between the fan and the approach
                    legs++;
                    double h = heading(m, n);
                    if (Math.abs(h) > 20) off++;
                    if (h > 12) { east++; perChainEast[ci]++; }
                    if (h < -12) { west++; perChainWest[ci]++; }
                }
                Route.Node last = w.node(l[l.length - 1]);
                if (last.next == null || last.next.length != 1 || last.next[0] != w.fake.id || Math.hypot(last.x - w.fake.x, last.z - w.fake.z) > 2500) reach = false;
                longest = Math.max(longest, l.length);
            }
            int crossings = crossings(w);
            int overlaps = overlaps(w), overlapsBefore = overlaps(s);
            int walks = walks(w);
            int roads = 0, pones = 0, bosses = 0;
            for (int i = 0; i < w.size(); i++) { Route.Node n = w.node(i); if (n.road >= 0) roads++; if (n.poneglyph) pones++; if (n.boss > 0) bosses++; }
            if (stats) {
                System.out.printf("seed %d: %d nodes (straight %d), %d shared, legs %d off-south %.0f%% (east %d west %d), gaps %.0f-%.0f, crossings %d, overlaps %d (straight %d), longest chain %d, roads %d, poneglyphs %d, bosses %d, vihitor %s%n",
                    seed, w.size(), s.size(), shared, legs, 100.0 * off / Math.max(1, legs), east, west, minGap, maxGap, crossings, overlaps, overlapsBefore, longest, roads, pones, bosses, w.vihitor != null);
                continue;
            }
            check(shared >= 4 && shared <= 80, "seed " + seed + ": some islands are on two chains: " + shared);
            check(sharedOk == shared, "seed " + seed + ": every shared island leads on along both chains, its own first, and comes after its own chain's island: " + sharedOk + " of " + shared);
            check(inside, "seed " + seed + ": every island inside the Calm Belts");
            check(legs > 200 && off >= legs * 0.5, "seed " + seed + ": most legs head well off due south (more than 20 degrees): " + off + " of " + legs);
            boolean both = true;
            for (int ci = 0; ci < chains; ci++) if (perChainEast[ci] < 3 || perChainWest[ci] < 3) both = false;
            check(both, "seed " + seed + ": every chain sails both south-east and south-west legs");
            check(crossings >= chains, "seed " + seed + ": the chains cross one another: " + crossings);
            check(minGap > 0.45 * p.gapMin && maxGap < 2.2 * p.gapMax, "seed " + seed + ": the islands keep their spacing along a chain: " + (int) minGap + "-" + (int) maxGap + " (gaps " + p.gapMin + "-" + p.gapMax + ")");
            check(reach, "seed " + seed + ": every chain ends at Raftel's ring and leads on to it");
            check(overlaps <= overlapsBefore, "seed " + seed + ": no more islands touching than on the straight route: " + overlaps + " (straight " + overlapsBefore + ")");
            check(walks == chains, "seed " + seed + ": following each chain island by island from Dawn Island gets to Raftel: " + walks + " of " + chains);
            check(roads == p.roads && pones > 20 && bosses > 20 && w.vihitor != null, "seed " + seed + ": the Road Poneglyphs (" + roads + "), Poneglyphs (" + pones + "), bosses (" + bosses + ") and Vihitor are placed");
            check(w.size() > s.size() * 0.9 && w.size() < s.size() * 2.2, "seed " + seed + ": about as many islands (longer courses, some shared): " + w.size() + " against " + s.size());
            // the same seed and style builds the same route
            RouteWeave.setWorldStyle("straight", "test");
            Route w2 = build(c, seed, "weave");
            boolean same = w2.size() == w.size();
            for (int i = 0; same && i < w.size(); i++) same = w2.node(i).x == w.node(i).x && w2.node(i).z == w.node(i).z && java.util.Arrays.equals(w2.node(i).next, w.node(i).next);
            check(same, "seed " + seed + ": the woven route is the same every time it is built");
        }
        long ms = (System.nanoTime() - t0) / 1000000;
        if (!stats) {
            check(ms < 20000, "building " + (SEEDS.length * 3) + " routes took " + ms + " ms");
            styles();
            // auto: the world's style decides; weave / straight in world.toml decide for every world
            RouteWeave.setWorldStyle(null, "test");
            check(!RouteWeave.active(), "auto with no world known: straight");
        }
        System.out.println((stats ? "shared " + totalShared + ", " : "") + checks + " checks, " + fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }

    static boolean STATS;

    /** pairs of islands whose land would touch (closer than their radii's sum); in stats mode each is printed */
    static int overlaps(Route w) {
        int out = 0;
        for (int i = 0; i < w.size(); i++) for (int j = i + 1; j < w.size(); j++) {
            Route.Node n = w.node(i), m = w.node(j);
            if (n.kind == 0 || m.kind == 0) continue;
            if (Math.hypot(n.x - m.x, n.z - m.z) < n.r + m.r) {
                out++;
                if (STATS) System.out.printf("   touching: chain %d #%d (%.0f, %.0f) r %.0f and chain %d #%d (%.0f, %.0f) r %.0f, %.0f apart%n",
                    n.chain, n.index, n.x, n.z, n.r, m.chain, m.index, m.x, m.z, m.r, Math.hypot(n.x - m.x, n.z - m.z));
            }
        }
        return out;
    }

    /** 4.0.2's routes for SEEDS with the default settings (checked island for island against 4.0.2's jar with
     *  RouteTest <root> <4.0.2 jar>, the day 4.0.3 was made) */
    static final Map<Long, Long> GOLDEN = new HashMap<>();
    static {
        GOLDEN.put(123456789L, -7113640578397140401L);
        GOLDEN.put(-42L, 8491037580331755769L);
        GOLDEN.put(8675309L, -6457847247790757430L);
        GOLDEN.put(20261130L, -3071745878596717623L);
        GOLDEN.put(7L, -4158834555252065212L);
        GOLDEN.put(999999937L, 1483975246949216914L);
    }

    /** a fingerprint of a route: every island's place, size, links, road and boss */
    static long hash(Route r) {
        long h = 1125899906842597L;
        for (int i = 0; i < r.size(); i++) {
            Route.Node n = r.node(i);
            h = 31 * h + Double.doubleToLongBits(n.x);
            h = 31 * h + Double.doubleToLongBits(n.z);
            h = 31 * h + Double.doubleToLongBits(n.r);
            h = 31 * h + n.prev;
            h = 31 * h + java.util.Arrays.hashCode(n.next);
            h = 31 * h + n.road;
            h = 31 * h + n.boss;
        }
        return h;
    }

    static boolean contains(int[] a, int v) { if (a != null) for (int x : a) if (x == v) return true; return false; }

    /** segments of different chains that cross (the open sea only) */
    static int crossings(Route w) {
        List<double[]> seg = new ArrayList<>();
        List<Integer> own = new ArrayList<>();
        for (int ci = 0; ci < w.chainCount(); ci++) {
            int[] l = w.chainNodes[ci];
            for (int i = 1; i < l.length; i++) {
                Route.Node m = w.node(l[i - 1]), n = w.node(l[i]);
                seg.add(new double[]{m.x, m.z, n.x, n.z, m.id, n.id});
                own.add(ci);
            }
        }
        int out = 0;
        for (int i = 0; i < seg.size(); i++) for (int j = i + 1; j < seg.size(); j++) {
            if (own.get(i).equals(own.get(j))) continue;
            double[] s = seg.get(i), t = seg.get(j);
            if (s[4] == t[4] || s[4] == t[5] || s[5] == t[4] || s[5] == t[5]) { out++; continue; }   // meeting at a shared island
            if (cross(s[0], s[1], s[2], s[3], t[0], t[1], t[2], t[3])) out++;
        }
        return out;
    }

    static boolean cross(double ax, double az, double bx, double bz, double cx, double cz, double dx, double dz) {
        double d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
        double d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
        return d1 * d2 < 0 && d3 * d4 < 0;
    }

    /** for each chain: from Dawn Island take its first island, then at each island the next one on that chain (as a player
     *  holding their route does), counting the steps: all reach Raftel without a loop */
    static int walks(Route w) {
        int ok = 0;
        for (int ci = 0; ci < w.chainCount(); ci++) {
            int[] l = w.chainNodes[ci];
            if (!contains(w.start.next, l[0])) continue;
            Route.Node n = w.node(l[0]);
            Set<Integer> seen = new HashSet<>();
            int i = 0;
            while (n != null && n.kind == 1 && seen.add(n.id)) {
                int want = i + 1 < l.length ? l[i + 1] : w.fake.id;
                if (!contains(n.next, want)) { n = null; break; }
                n = w.node(want);
                i++;
            }
            if (n != null && n.id == w.fake.id && contains(n.next, w.laugh.id)) ok++;
        }
        return ok;
    }

    /** the last release's Route, from its jar: the same seed and settings give the same islands */
    static void compareOld(Path jar, Route s, long seed) throws Exception {
        try (URLClassLoader cl = new URLClassLoader(new URL[]{jar.toUri().toURL()}, null)) {
            Class<?> rc = Class.forName("stodd.core.gen.Route", true, cl);
            Class<?> pc = Class.forName("stodd.core.gen.Route$Params", true, cl);
            Object op = pc.getConstructor().newInstance();
            for (Field f : Route.Params.class.getFields()) pc.getField(f.getName()).set(op, f.get(s.p));
            Method of = rc.getMethod("of", long.class, pc);
            Object r = of.invoke(null, seed, op);
            Object[] nodes = (Object[]) rc.getField("nodes").get(r);
            boolean same = nodes.length == s.size();
            String diff = "";
            for (int i = 0; same && i < nodes.length; i++) {
                Object n = nodes[i];
                Class<?> nc = n.getClass();
                Route.Node m = s.node(i);
                same = nc.getField("x").getDouble(n) == m.x && nc.getField("z").getDouble(n) == m.z && nc.getField("r").getDouble(n) == m.r
                    && nc.getField("prev").getInt(n) == m.prev && java.util.Arrays.equals((int[]) nc.getField("next").get(n), m.next)
                    && nc.getField("road").getInt(n) == m.road && nc.getField("boss").getInt(n) == m.boss;
                if (!same) diff = " (island " + i + ")";
            }
            check(same, "seed " + seed + ": an older world's route is 4.0.2's, island for island: " + nodes.length + " / " + s.size() + diff);
        }
    }

    static void styles() throws Exception {
        Path tmp = Files.createTempDirectory("stodd-route-style");
        Path fresh = tmp.resolve("new"), old = tmp.resolve("old");
        Files.createDirectories(fresh.resolve("region"));
        Files.createDirectories(old.resolve("region"));
        Files.write(old.resolve("region").resolve("r.0.0.mca"), new byte[8192]);
        String[] f = RouteStyle.decideIn(fresh), o = RouteStyle.decideIn(old);
        check(f[0].equals("weave") && o[0].equals("straight"), "a new world weaves, an older one stays straight: " + f[0] + " / " + o[0]);
        check(Files.isRegularFile(fresh.resolve("data/stodd_route_style.txt")) && Files.isRegularFile(old.resolve("data/stodd_route_style.txt")), "the answer is written in the world's data folder");
        // the new world has saved chunks by its next start: it still weaves (the file says so)
        Files.write(fresh.resolve("region").resolve("r.0.0.mca"), new byte[8192]);
        check(RouteStyle.decideIn(fresh)[0].equals("weave") && RouteStyle.decideIn(old)[0].equals("straight"), "and read back at the next start");
    }
}
