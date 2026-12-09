package stodd.core.gen;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import stodd.core.config.StoddConfig;
import stodd.core.content.TypeRules;

/**
 * STODD Core 4.0: the route keeps players guessing - two islands in a row are never alike.
 * <ul>
 *   <li>{@link #themeAt} (Patch400W renames {@code WorldRules.themeAt} to {@code stodd$rawTheme} and makes the new themeAt
 *       call this): every point near a route node (inside 1.55 of its radius, as {@code Route.nodeAt}) gets that node's
 *       type, rolled once at the node. When it is in the same category as the previous node's - the same type, or two
 *       cities of any kind, or two types that always float - it is rolled again (up to 24 times, at points beside the
 *       node, so the type's own share and distance rules still apply) until it differs.</li>
 *   <li>{@link #lift} (Patch400W, {@code SkyField.isLifted}): no two lifted (sky) islands in a row, and no lifted island
 *       just before one whose type always floats. A type that always floats stays up.</li>
 *   <li>{@link #maySink} (Patch400W, {@code SkyField.domeOf}): no two sunken islands in a row.</li>
 * </ul>
 * {@code route.variety = false} gives back 3.14's rolls. Only nodes of the route: the start, fake-out and Laugh Tale keep
 * their fixed types, and land away from the route rolls as before. Pure Java (WorldRules' renamed roll through a method
 * handle, since the patch runs after this compiles); tested by test/WorldTest.java and test/IsleTest.java.
 */
public final class Variety {
    private Variety() { }

    private static final Map<String, WorldRules.Theme> THEMES = new ConcurrentHashMap<>();
    private static final Map<String, Boolean> SINK = new ConcurrentHashMap<>();
    private static volatile MethodHandle raw;
    private static volatile boolean broken;

    /** route.variety (default on). */
    public static boolean on() {
        try {
            StoddConfig c = StoddConfig.get();
            Object v = c == null ? null : c.value("route.variety");
            return !(v instanceof Boolean) || (Boolean) v;
        } catch (Throwable t) {
            return true;
        }
    }

    /** For the tests and /stodd: forget every remembered roll (the world rules changed). */
    public static void clear() { THEMES.clear(); SINK.clear(); }

    static WorldRules.Theme raw(WorldRules r, int x, int z, int seed) {
        MethodHandle h = raw;
        try {
            if (h == null && !broken) {
                h = MethodHandles.lookup().findVirtual(WorldRules.class, "stodd$rawTheme",
                    MethodType.methodType(WorldRules.Theme.class, int.class, int.class, int.class));
                raw = h;
            }
            if (h == null) return null;
            return (WorldRules.Theme) h.invoke(r, x, z, seed);
        } catch (Throwable t) {
            broken = true;
            return null;
        }
    }

    /** The category two neighbours must not share: cities of every kind are one; types that always float are one. */
    public static String category(WorldRules.Theme t) {
        if (t == null) return "";
        if (TypeRules.isCity(t.id)) return "city";
        return t.id;
    }

    /** A type whose islands always float (elevation sky 1: the End, the Aether, the Blight). */
    public static boolean floats(WorldRules.Theme t) {
        if (t == null) return false;
        double[] s = TypeRules.sharesOf(t.id);
        return s != null && !Double.isNaN(s[0]) && s[0] >= 0.999;
    }

    /** A type that never leaves the ground (elevation "ground": the Nether, the Twilight Forest, frostbound...). */
    public static boolean grounded(WorldRules.Theme t) {
        if (t == null) return false;
        double[] s = TypeRules.sharesOf(t.id);
        return s != null && s[0] == 0 && s[1] == 0;
    }

    static boolean clash(WorldRules.Theme t, WorldRules.Theme prev, boolean lifted) {
        if (t == null) return false;
        if (lifted && grounded(t)) return true;                 // Vihitor's island is always lifted (his Sacred Temple)
        if (prev == null) return false;
        if (category(t).equals(category(prev))) return true;
        return floats(t) && floats(prev);
    }

    /** The patched WorldRules.themeAt. */
    public static WorldRules.Theme themeAt(WorldRules r, int x, int z, int seed) {
        WorldRules.Theme rt = raw(r, x, z, seed);
        try {
            if (broken || !on()) return rt;
            Route route = Route.forScriptSeed(seed);
            if (route == null) return rt;
            Route.Node n = route.nodeAt(x, z);
            if (n == null || n.theme != null || n.kind == Route.LAUGH) return rt;
            WorldRules.Theme t = nodeTheme(r, route, n, seed, 0);
            return t == null ? rt : t;
        } catch (Throwable e) {
            return rt;
        }
    }

    private static String key(WorldRules r, Route route, int seed, int node) {
        return System.identityHashCode(r) + ":" + System.identityHashCode(route) + ":" + seed + ":" + node;
    }

    /** The type of a route node (memoised): rolled at the node, rolled again while it matches the previous node's. */
    public static WorldRules.Theme nodeTheme(WorldRules r, Route route, Route.Node n, int seed, int depth) {
        if (n == null) return null;
        if (n.theme != null) return r.themeById.get(n.theme);
        String k = key(r, route, seed, n.id);
        WorldRules.Theme t = THEMES.get(k);
        if (t != null) return t;
        int bx = n.bx(), bz = n.bz();
        t = raw(r, bx, bz, seed);
        WorldRules.Theme prev = null;
        if (n.prev >= 0 && depth < 4000) prev = nodeTheme(r, route, route.node(n.prev), seed, depth + 1);
        // 4.0.3: an island two woven chains share has the other chain's island before it too (RouteWeave)
        WorldRules.Theme other = null;
        if (depth < 4000 && RouteWeave.summary(route).startsWith("woven"))
            for (int b : RouteWeave.before(route, n)) if (b != n.prev) { other = nodeTheme(r, route, route.node(b), seed, depth + 1); break; }
        boolean up = n.vihitor;
        for (int i = 1; i <= 24 && (clash(t, prev, up) || clash(t, other, up)); i++) {
            WorldRules.Theme c = raw(r, bx + i * 37, bz - i * 53, seed);
            if (c != null && !clash(c, prev, up) && !clash(c, other, up)) { t = c; break; }
        }
        if (t == null) return null;
        if (THEMES.size() > 100000) THEMES.clear();
        THEMES.put(k, t);
        return t;
    }

    /** The route node whose island is isl, or null. */
    static Route.Node nodeOf(SkyField f, IslandFinder.Island isl) {
        Route route = Route.forScriptSeed(WorldRules.scriptSeed(f.seed));
        if (route == null || isl == null) return null;
        Route.Node n = route.nodeAt(isl.cx, isl.cz);
        if (n == null) return null;
        IslandFinder.Island own = f.rawIslands().islandAt(n.bx(), n.bz());
        return own != null && own.key().equals(isl.key()) ? n : null;
    }

    static IslandFinder.Island islandOf(SkyField f, Route.Node n) {
        return n == null ? null : f.rawIslands().islandAt(n.bx(), n.bz());
    }

    static WorldRules.Theme themeOf(SkyField f, IslandFinder.Island isl) {
        WorldRules r = WorldRules.get();
        return r == null || isl == null ? null : r.themeAt(isl.cx, isl.cz, WorldRules.scriptSeed(f.seed));
    }

    /** Patch400W: SkyField.isLifted's own roll (1 lifted) - kept only if the island before is not lifted too. */
    public static int lift(int v, SkyField f, IslandFinder.Island isl) {
        if (v == 0) return 0;
        try {
            if (!on()) return v;
            Route.Node n = nodeOf(f, isl);
            if (n == null) return v;
            if (floats(themeOf(f, isl))) return v;                  // the End, the Aether: always up
            Route route = Route.forScriptSeed(WorldRules.scriptSeed(f.seed));
            if (n.next != null) for (int k : n.next) {             // the next one will float: stay down
                if (route.node(k).vihitor) return 0;                 // (Vihitor's island always does)
                IslandFinder.Island ni = islandOf(f, route.node(k));
                if (ni != null && !ni.key().equals(isl.key()) && floats(themeOf(f, ni))) return 0;
            }
            if (n.prev < 0) return v;
            IslandFinder.Island p = islandOf(f, route.node(n.prev));
            if (p != null && !p.key().equals(isl.key()) && f.isLifted(p)) return 0;
            return v;
        } catch (Throwable t) {
            return v;
        }
    }

    /** Patch400W: SkyField.domeOf's first test (Route.maySink) - and not when the island before is sunk. Memoised. */
    public static boolean maySink(SkyField f, IslandFinder.Island isl) {
        boolean base = Route.maySink(isl);
        if (!base || isl == null) return base;
        try {
            if (!on()) return true;
            String k = System.identityHashCode(f) + ":" + isl.key();
            Boolean b = SINK.get(k);
            if (b != null) return b;
            boolean ok = true;
            Route.Node n = nodeOf(f, isl);
            if (n != null && n.prev >= 0) {
                IslandFinder.Island p = islandOf(f, Route.forScriptSeed(WorldRules.scriptSeed(f.seed)).node(n.prev));
                if (p != null && !p.key().equals(isl.key()) && f.isSunk(p)) ok = false;
            }
            if (SINK.size() > 100000) SINK.clear();
            SINK.put(k, ok);
            return ok;
        } catch (Throwable t) {
            return true;
        }
    }
}
