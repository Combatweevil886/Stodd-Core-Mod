package stodd.core.gen;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.WeakHashMap;

import stodd.core.config.StoddConfig;

/**
 * STODD Core 4.0.3: woven routes. Before, the six chains ran side by side in straight lanes from Dawn Island to Raftel,
 * heading due south with a wobble of a few hundred blocks.
 * <ul>
 *   <li>{@link #x} (Patch403R: {@code Route$Path.x} is renamed {@code stodd$straight} and a new {@code x} calls this): a
 *       chain's course across the Grand Line. Each chain drifts sideways at its own slope (0.3 - 0.85 blocks east or west
 *       per block south) with a long S-curve and a short wiggle on top, and is folded back into the sea between the Calm
 *       Belts whenever it reaches one, so it sails long diagonal legs - south-east, then south-west, then south-east -
 *       and crosses the other chains. It leaves Dawn Island and makes for Raftel exactly as before (the fan and the
 *       approach), and the islands keep their spacing along the course (the constructor already steps along its length).</li>
 *   <li>{@link #add} (the constructor's call that adds a chain's next island): where a chain's next island would fall within
 *       {@code mergeDistance} of another chain's island (in the open sea between the fan and the approach), the chain takes
 *       that island instead - one island on two routes. Never two in a row for one chain, never an island already on two.</li>
 *   <li>{@link #link} (after the constructor links the chains): a shared island leads on to both chains' next islands
 *       ({@code next} holds both; its own chain's first), and its {@code prev} is its own chain's island before it.</li>
 * </ul>
 * Which worlds: {@code route.style} - "weave", "straight", or "auto" (default): what {@link #setWorldStyle} was told for the
 * world being started (stodd.core.mc.RouteStyle, at server start: a world made with 4.0.3 weaves, an older one stays
 * straight so its islands do not move). Pure Java; the route's own private {@code add} and the renamed straight course are
 * reached through method handles, since Patch403R runs after this compiles. Tested by test/RouteTest.java.
 */
public final class RouteWeave {
    private RouteWeave() { }

    // ------------------------------------------------------------------ which worlds weave

    private static volatile String worldStyle;            // what RouteStyle decided for the world being started (null = nothing)
    private static volatile String worldWhy = "no world started yet";

    /** route.style: "auto" (default), "weave" or "straight". */
    public static String configured() {
        try {
            StoddConfig c = StoddConfig.get();
            Object v = c == null ? null : c.value("route.style");
            String s = v == null ? "auto" : String.valueOf(v).trim().toLowerCase();
            return s.equals("weave") || s.equals("straight") ? s : "auto";
        } catch (Throwable t) {
            return "auto";
        }
    }

    /** Whether routes built now weave. */
    public static boolean active() {
        String s = configured();
        if (s.equals("weave")) return true;
        if (s.equals("straight")) return false;
        return "weave".equals(worldStyle);
    }

    /** RouteStyle at server start (and the tests): this world's style. Routes built before are forgotten when it changes. */
    public static void setWorldStyle(String style, String why) {
        boolean was = active();
        worldStyle = style == null ? null : style.toLowerCase();
        worldWhy = why == null ? "" : why;
        if (was != active()) forgetRoutes();
    }

    public static String worldStyle() { return worldStyle; }

    /** In words, for /stodd route and the log. */
    public static String status() {
        String c = configured();
        return (active() ? "woven" : "straight") + " (route.style = " + c + (c.equals("auto") ? "; this world: " + (worldStyle == null ? "not known" : worldStyle) + ", " + worldWhy : "") + ")";
    }

    /** The routes built so far are dropped (Route's caches), so the next one is built in the new style. */
    static void forgetRoutes() {
        try { Route.clearCurrent(); } catch (Throwable t) { }
        for (String f : new String[]{"CACHE", "BY_SEED"}) {
            try {
                Field fd = Route.class.getDeclaredField(f);
                fd.setAccessible(true);
                Object m = fd.get(null);
                if (m instanceof Map) synchronized (m) { ((Map<?, ?>) m).clear(); }
            } catch (Throwable t) { }
        }
        try { Variety.clear(); } catch (Throwable t) { }
    }

    // ------------------------------------------------------------------ the route being built

    static final class Ctx {
        Route route;
        boolean on;
        double lo, hi, merge, gap;
        double z0 = Double.NaN, z1 = Double.NaN;
        final IdentityHashMap<Object, double[]> paths = new IdentityHashMap<>();
        final Set<Route.Node> shared = Collections.newSetFromMap(new IdentityHashMap<>());
        final Map<Integer, Integer> lastMerge = new java.util.HashMap<>();
        int merged;
        int[] pushed = new int[1];
        final Map<Integer, Route.Node> last = new java.util.HashMap<>();
    }
    private static final ThreadLocal<Ctx> CTX = new ThreadLocal<>();
    private static final Map<Route, String> SUMMARY = Collections.synchronizedMap(new WeakHashMap<>());

    /** Patch403R: at the start of each chain (before its course is made). The first call for a route sets it up. */
    public static void begin(Route r) {
        Ctx c = CTX.get();
        if (c != null && c.route == r) return;
        c = new Ctx();
        c.route = r;
        c.on = active();
        try {
            Route.Params p = r.p;
            double half = p.width / 2.0, margin = p.calmBelt + 120 + 1.45 * p.radiusMax;
            c.lo = -half + margin;
            c.hi = half - margin;
            c.merge = Math.max(200, 0.4 * p.gapMin);
            c.gap = p.gapMin;
            if (c.hi - c.lo < 600) c.on = false;               // too narrow a sea to weave in
        } catch (Throwable t) {
            c.on = false;
        }
        CTX.set(c);
    }

    /** A route's weave in words (for /stodd route, the tests): "woven, 14 shared islands" or "straight". */
    public static String summary(Route r) {
        String s = SUMMARY.get(r);
        return s == null ? "straight" : s;
    }

    // ------------------------------------------------------------------ the course

    private static volatile MethodHandle straight;

    /** Route$Path's own course (4.0.2's lanes), renamed by Patch403R. */
    static double straight(Route.Path p, double z) {
        try {
            MethodHandle h = straight;
            if (h == null) {
                h = MethodHandles.lookup().findVirtual(Route.Path.class, "stodd$straight", MethodType.methodType(double.class, double.class));
                straight = h;
            }
            return (double) h.invoke(p, z);
        } catch (Throwable t) {
            return lane(p, z);
        }
    }

    /** Without the renamed method (never after Patch403R): the lane and the fan / approach alone. */
    static double lane(Route.Path p, double z) {
        if (z <= p.z0) { double t = Route.clamp((z - p.az) / Math.max(1, p.z0 - p.az)); return p.ax + (p.lane - p.ax) * (1 - (1 - t) * (1 - t)); }
        if (z >= p.z1) { double t = Route.clamp((z - p.z1) / Math.max(1, p.dz - p.z1)); return p.lane + (p.dx - p.lane) * t * t * (3 - 2 * t); }
        return p.lane;
    }

    /** Patch403R: Route$Path.x - where the chain is at z. */
    public static double x(Route.Path p, double z) {
        Ctx c = CTX.get();
        if (c == null || !c.on) return straight(p, z);
        double[] k = c.paths.get(p);
        if (k == null) {
            k = shape(c, p);
            c.paths.put(p, k);
        }
        if (z <= p.z0) {
            double m0 = mid(c, k, p, p.z0);
            double t = Route.clamp((z - p.az) / Math.max(1, p.z0 - p.az));
            return p.ax + (m0 - p.ax) * (1 - (1 - t) * (1 - t));
        }
        if (z >= p.z1) {
            double m1 = mid(c, k, p, p.z1);
            double t = Route.clamp((z - p.z1) / Math.max(1, p.dz - p.z1));
            return m1 + (p.dx - m1) * t * t * (3 - 2 * t);
        }
        return mid(c, k, p, z);
    }

    /** A chain's own course: drift (slope), S-curve (amplitude, period, phase), wiggle (amplitude, period, phase). */
    static double[] shape(Ctx c, Route.Path p) {
        if (Double.isNaN(c.z0)) { c.z0 = p.z0; c.z1 = p.z1; }
        long s = c.route.seed * 0x9E3779B97F4A7C15L ^ Double.doubleToLongBits(p.p1) ^ (Double.doubleToLongBits(p.p2) >>> 7);
        SplittableRandom r = new SplittableRandom(s);
        // which lane (0 = west): the chains alternate east and west, a quarter of them the other way
        int n = Math.max(1, c.route.p.chains);
        int lane = (int) Math.floor((p.lane + c.route.p.width / 2.0) / Math.max(1.0, c.route.p.width / (double) n));
        double dir = (lane % 2 == 0 ? 1 : -1) * (r.nextDouble() < 0.25 ? -1 : 1);
        double slope = dir * (0.3 + 0.55 * r.nextDouble());
        double a = 250 + 650 * r.nextDouble(), pa = 2600 + 2400 * r.nextDouble(), ph = r.nextDouble() * 6.283185307179586;
        double b = 90 + 120 * r.nextDouble(), pb = 700 + 500 * r.nextDouble(), pq = r.nextDouble() * 6.283185307179586;
        return new double[]{slope, a, pa, ph, b, pb, pq};
    }

    static double mid(Ctx c, double[] k, Route.Path p, double z) {
        double v = p.lane + k[0] * (z - p.z0) + k[1] * Math.sin(z / k[2] + k[3]) + k[4] * Math.sin(z / k[5] + k[6]);
        return fold(v, c.lo, c.hi);
    }

    /** v folded back between lo and hi, as a ball between two walls. */
    static double fold(double v, double lo, double hi) {
        double span = hi - lo;
        if (span <= 0) return (lo + hi) / 2;
        double u = (v - lo) % (2 * span);
        if (u < 0) u += 2 * span;
        if (u > span) u = 2 * span - u;
        return lo + u;
    }

    // ------------------------------------------------------------------ shared islands

    private static volatile MethodHandle add;

    static Route.Node addOwn(Route r, List<Route.Node> nodes, int kind, int chain, int index, double x, double z, double radius, SplittableRandom rng) throws Throwable {
        MethodHandle h = add;
        if (h == null) {
            Method m = Route.class.getDeclaredMethod("add", List.class, int.class, int.class, int.class, double.class, double.class, double.class, SplittableRandom.class);
            m.setAccessible(true);
            h = MethodHandles.lookup().unreflect(m);
            add = h;
        }
        return (Route.Node) h.invoke(r, nodes, kind, chain, index, x, z, radius, rng);
    }

    /** Patch403R: the constructor's call that adds a chain's next island. Another chain's island close by is taken instead. */
    public static Route.Node add(Route r, List<Route.Node> nodes, int kind, int chain, int index, double x, double z, double radius, SplittableRandom rng) throws Throwable {
        Ctx c = CTX.get();
        if (c != null && c.on && c.route == r && kind == 1 && index >= 2 && !Double.isNaN(c.z0) && z > c.z0 + 1500 && z < c.z1 - 1500) {
            Integer last = c.lastMerge.get(chain);
            if (last == null || last < index - 3) {
                Route.Node best = null;
                double bd = c.merge;
                for (Route.Node n : nodes) {
                    if (n.kind != 1 || n.chain == chain || c.shared.contains(n)) continue;
                    double d = Math.hypot(n.x - x, n.z - z);
                    if (d < bd) { bd = d; best = n; }
                }
                if (best != null) {
                    c.shared.add(best);
                    c.lastMerge.put(chain, index);
                    c.last.put(chain, best);
                    c.merged++;
                    return best;
                }
            }
        }
        // an island of its own: clear of the other chains' islands where they cross (Route.separate would only shrink
        // both to specks). It moves across its leg (from its chain's island before it), 40 blocks at a time, either side,
        // until it keeps the separation the route keeps, 1.45 x (r + r') + 140, from every other chain's island; failing
        // that (within 960 blocks), straight away from the nearest. Never out of the sea between the Calm Belts, and when no
        // place is clear it takes the least crowded one it tried (Route.separate then shrinks the islands to fit).
        if (c != null && c.on && c.route == r && kind == 1) {
            Route.Node from = c.last.get(chain);
            if (from == null) for (Route.Node n : nodes) if (n.kind == 1 && n.chain == chain) from = n;
            // its own chain's islands count too (at three quarters of the route's shortest gap), so that one moved across
            // its leg never lands on the next one's way, and the next one moves off it if it did
            double ownGap = 0.75 * c.gap;
            double worst = shortfall(nodes, chain, x, z, radius, ownGap);
            if (worst > 0) {
                double ux = 0, uz = 1;
                if (from != null) { double d = Math.hypot(x - from.x, z - from.z); if (d > 1) { ux = (x - from.x) / d; uz = (z - from.z) / d; } }
                double bx = x, bz = z;
                boolean clear = false;
                double nx = -uz, nz = ux;                                  // across its leg, either side
                for (int k = 1; k <= 24 && !clear; k++) {
                    for (int side = -1; side <= 1 && !clear; side += 2) {
                        double tx = x + side * nx * 40 * k, tz = z + side * nz * 40 * k;
                        if (tx < c.lo || tx > c.hi) continue;
                        double f = shortfall(nodes, chain, tx, tz, radius, ownGap);
                        if (f < worst) { worst = f; bx = tx; bz = tz; clear = f <= 0; }
                    }
                }
                double px = bx, pz = bz;
                for (int pass = 0; pass < 4 && !clear; pass++) {
                    Route.Node n = crowded(nodes, chain, px, pz, radius);
                    if (n == null) break;
                    double dx = px - n.x, dz = pz - n.z, d = Math.hypot(dx, dz), sep = 1.45 * (radius + n.r) + 140;
                    if (d < 1) { dx = ux; dz = uz; d = 1; }
                    px = Math.max(c.lo, Math.min(c.hi, n.x + dx / d * sep));
                    pz = n.z + dz / d * sep;
                    double f = shortfall(nodes, chain, px, pz, radius, ownGap);
                    if (f < worst) { worst = f; bx = px; bz = pz; clear = f <= 0; }
                }
                x = bx;
                z = bz;
                c.pushed[0]++;
            }
            Route.Node own = addOwn(r, nodes, kind, chain, index, x, z, radius, rng);
            c.last.put(chain, own);
            return own;
        }
        return addOwn(r, nodes, kind, chain, index, x, z, radius, rng);
    }

    /** how far (x, z) falls short at worst of the route's separation from the other chains' islands (and Dawn Island), and
     *  of {@code own} (when 0 or more; at most that separation) from its own chain's; 0 or less = clear */
    static double shortfall(List<Route.Node> nodes, int chain, double x, double z, double radius, double own) {
        double most = -1e18;
        for (Route.Node n : nodes) {
            double d = Math.hypot(x - n.x, z - n.z), sep = 1.45 * (radius + n.r) + 140;
            if (n.kind == 1 && n.chain == chain) {
                if (own < 0) continue;
                sep = Math.min(sep, own);
            }
            most = Math.max(most, sep - d);
        }
        return most;
    }

    /** another chain's island (or Dawn Island) closer to (x, z) than the route's separation, or null */
    static Route.Node crowded(List<Route.Node> nodes, int chain, double x, double z, double radius) {
        Route.Node worst = null;
        double most = 0;
        for (Route.Node n : nodes) {
            if (n.kind == 1 && n.chain == chain) continue;           // its own chain keeps its own spacing
            double d = Math.hypot(x - n.x, z - n.z), sep = 1.45 * (radius + n.r) + 140;
            if (d < sep && sep - d > most) { most = sep - d; worst = n; }
        }
        return worst;
    }

    /**
     * Patch403R: after the constructor has linked each chain (every island's next = its chain's next, prev = the one
     * before; a shared island was linked twice, the later chain's way winning). A shared island leads on along both
     * chains (its own chain's next first) and its prev is its own chain's island before it.
     */
    public static void link(List<List<Route.Node>> chains, Route r) {
        Ctx c = CTX.get();
        CTX.remove();
        if (c == null || c.route != r || !c.on) { SUMMARY.put(r, "straight"); return; }
        Map<Route.Node, LinkedHashSet<Integer>> next = new IdentityHashMap<>();
        Map<Route.Node, Integer> prev = new IdentityHashMap<>();
        for (int ci = 0; ci < chains.size(); ci++) {
            List<Route.Node> l = chains.get(ci);
            for (int i = 0; i < l.size(); i++) {
                Route.Node n = l.get(i);
                if (!c.shared.contains(n)) continue;
                LinkedHashSet<Integer> s = next.computeIfAbsent(n, q -> new LinkedHashSet<>());
                int to = i + 1 < l.size() ? l.get(i + 1).id : (n.next != null && n.next.length > 0 ? n.next[0] : -1);
                if (to < 0) continue;
                if (ci == n.chain) {                                   // its own chain's way first
                    LinkedHashSet<Integer> o = new LinkedHashSet<>();
                    o.add(to);
                    o.addAll(s);
                    s.clear();
                    s.addAll(o);
                    prev.put(n, i == 0 ? -1 : l.get(i - 1).id);
                } else s.add(to);
            }
        }
        for (Map.Entry<Route.Node, LinkedHashSet<Integer>> e : next.entrySet()) {
            Route.Node n = e.getKey();
            int[] a = new int[e.getValue().size()];
            int k = 0;
            for (int v : e.getValue()) a[k++] = v;
            if (a.length > 0) n.next = a;
            Integer p = prev.get(n);
            if (p != null && p >= 0) n.prev = p;
        }
        SUMMARY.put(r, "woven, " + c.merged + " shared island" + (c.merged == 1 ? "" : "s") + ", " + c.pushed[0] + " moved clear where chains cross");
    }

    /** Every island the route leads to n from (its prev, and on a shared island the other chain's island before it). */
    public static int[] before(Route r, Route.Node n) {
        if (r == null || n == null) return new int[0];
        List<Integer> out = new ArrayList<>();
        if (n.prev >= 0) out.add(n.prev);
        Set<Integer> seen = new HashSet<>(out);
        for (Route.Node m : r.nodes) {
            if (m == null || m.next == null || m.id == n.id) continue;
            for (int k : m.next) if (k == n.id && m.kind == 1 && seen.add(m.id)) out.add(m.id);
        }
        int[] a = new int[out.size()];
        for (int i = 0; i < a.length; i++) a[i] = out.get(i);
        return a;
    }
}
