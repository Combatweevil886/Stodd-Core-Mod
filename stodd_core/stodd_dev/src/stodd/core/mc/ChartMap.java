package stodd.core.mc;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * STODD Core 4.0.6: THE GRAND LINE CHART ON XAERO'S WORLD MAP (client side; 83_chart_map.js sends the data,
 * client_scripts/stodd_chart.js hands it here).
 *
 * Xaero's World Map draws "highlights" over its map (Open Parties and Claims' claims are drawn that way). Its session
 * makes a list of highlighters when a world is joined; {@link #attach()} adds two of STODD's to that list (by reflection,
 * nothing of Xaero's is changed): the chart - the player's own route in gold, the islands they have sailed ringed, the next
 * one their Log Pose points at, the few after it under banks of fog, drawn over unexplored map as well - and the hider,
 * which paints Laugh Tale and its fog ring over as open sea wherever the map has it. The minimap shows the world map's
 * highlights too when it draws from the world map.
 *
 * The data is plain text, one shape a line, tab separated (see {@link #set(String)}):
 *   I  x  z  r  state  name  mark     an island; state done | next | fog | plain; mark R1..R4 (Road Poneglyph), P, or -
 *   L  x1 z1 x2 z2 r1 r2 state        a leg of the route between two islands of radius r1 / r2; state done | next | fog
 *   H  x  z  r                        Laugh Tale: painted over as open sea
 * Colours are Xaero's: blue << 24 | green << 16 | red << 8 | alpha.
 */
public final class ChartMap {
    private ChartMap() { }

    public static final int DONE = 0, NEXT = 1, FOG = 2, PLAIN = 3;
    static final int ISLAND = 0, LINE = 1, HIDE = 2;

    static final class Shape {
        int kind, state;
        double x, z, x2, z2, r, r2, w;
        String name = "", mark = "";
        int minX, minZ, maxX, maxZ;      // block bounds of what it paints
        int seed;
    }

    static final class Snap {
        final int version;
        final List<Shape> chart = new ArrayList<>(), hide = new ArrayList<>();
        final Map<Long, List<Shape>> chartRegions = new HashMap<>(), hideRegions = new HashMap<>();
        Snap(int version) { this.version = version; }
    }

    private static volatile Snap snap = new Snap(0);
    private static int versions = 0;

    // ---------------------------------------------------------------- the data

    /** Replace the chart with this text; returns how many shapes it holds (or -1 for text it could not read at all). */
    public static synchronized int set(String text) {
        Snap s = new Snap(++versions);
        if (text == null) { snap = s; return 0; }
        int n = 0;
        try {
            for (String line : text.split("\n")) {
                line = line.trim();
                if (line.isEmpty()) continue;
                String[] f = line.split("\t");
                Shape sh;
                try { sh = parse(f); } catch (RuntimeException e) { continue; }     // a line it cannot read is left out
                if (sh == null) continue;
                bounds(sh);
                if (sh.kind == HIDE) s.hide.add(sh); else s.chart.add(sh);
                n++;
            }
        } catch (RuntimeException e) { return -1; }
        // painting order: the legs first, then the islands, then the fog banks over both
        s.chart.sort((a, b) -> Integer.compare(order(a), order(b)));
        index(s.chart, s.chartRegions);
        index(s.hide, s.hideRegions);
        snap = s;
        refresh();
        return n;
    }

    public static void clear() { set(null); }
    public static int version() { return snap.version; }
    public static int size() { Snap s = snap; return s.chart.size() + s.hide.size(); }

    static int order(Shape s) { return s.kind == LINE ? 0 : s.state == FOG ? 2 : 1; }

    static int state(String s) {
        switch (s) { case "done": return DONE; case "next": return NEXT; case "fog": return FOG; default: return PLAIN; }
    }

    static Shape parse(String[] f) {
        if (f.length == 0) return null;
        Shape s = new Shape();
        switch (f[0]) {
            case "I":
                if (f.length < 5) return null;
                s.kind = ISLAND; s.x = d(f[1]); s.z = d(f[2]); s.r = Math.max(8, d(f[3])); s.state = state(f[4]);
                s.name = f.length > 5 ? f[5] : ""; s.mark = f.length > 6 && !"-".equals(f[6]) ? f[6] : "";
                s.w = Math.max(10, Math.min(28, s.r * 0.12));
                return s;
            case "L":
                if (f.length < 8) return null;
                s.kind = LINE; s.x = d(f[1]); s.z = d(f[2]); s.x2 = d(f[3]); s.z2 = d(f[4]); s.r = d(f[5]); s.r2 = d(f[6]);
                s.state = state(f[7]); s.w = s.state == FOG ? 10 : 14;
                return s;
            case "H":
                if (f.length < 4) return null;
                s.kind = HIDE; s.x = d(f[1]); s.z = d(f[2]); s.r = Math.max(16, d(f[3]));
                return s;
            default: return null;
        }
    }

    static double d(String s) { return Double.parseDouble(s.trim()); }

    /** how far past its radius a fog bank reaches */
    static double fogPad(Shape s) { return 60 + s.r * 0.35; }

    static void bounds(Shape s) {
        double pad;
        if (s.kind == LINE) {
            pad = s.w + 2;
            s.minX = (int) Math.floor(Math.min(s.x, s.x2) - pad); s.maxX = (int) Math.ceil(Math.max(s.x, s.x2) + pad);
            s.minZ = (int) Math.floor(Math.min(s.z, s.z2) - pad); s.maxZ = (int) Math.ceil(Math.max(s.z, s.z2) + pad);
        } else {
            pad = s.kind == HIDE ? 40 : s.state == FOG ? fogPad(s) * 1.25 : s.w * 2.6 + 4;
            s.minX = (int) Math.floor(s.x - s.r - pad); s.maxX = (int) Math.ceil(s.x + s.r + pad);
            s.minZ = (int) Math.floor(s.z - s.r - pad); s.maxZ = (int) Math.ceil(s.z + s.r + pad);
        }
        s.seed = (int) (Math.round(s.x) * 73856093L ^ Math.round(s.z) * 19349663L);
    }

    static long key(int rx, int rz) { return ((long) rx << 32) ^ (rz & 0xffffffffL); }

    static void index(List<Shape> list, Map<Long, List<Shape>> out) {
        for (Shape s : list) {
            int rx0 = s.minX >> 9, rx1 = s.maxX >> 9, rz0 = s.minZ >> 9, rz1 = s.maxZ >> 9;
            if ((long) (rx1 - rx0 + 1) * (rz1 - rz0 + 1) > 40000) continue;     // nothing on a route is that big
            for (int rx = rx0; rx <= rx1; rx++)
                for (int rz = rz0; rz <= rz1; rz++) {
                    if (s.kind == LINE && !lineNearBox(s, rx << 9, rz << 9, (rx << 9) + 511, (rz << 9) + 511)) continue;
                    out.computeIfAbsent(key(rx, rz), k -> new ArrayList<>()).add(s);
                }
        }
    }

    static boolean lineNearBox(Shape s, int x0, int z0, int x1, int z1) {
        double cx = (x0 + x1) / 2.0, cz = (z0 + z1) / 2.0, half = (x1 - x0) / 2.0;
        return segDist(cx, cz, s.x, s.z, s.x2, s.z2) <= half * 1.4143 + s.w + 2;
    }

    static double segDist(double px, double pz, double ax, double az, double bx, double bz) {
        double dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        double t = l2 <= 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
        double qx = ax + t * dx - px, qz = az + t * dz - pz;
        return Math.sqrt(qx * qx + qz * qz);
    }

    // ---------------------------------------------------------------- what the highlighters ask (cover: the chart; else the hider)

    private static final ThreadLocal<int[]> SCRATCH = ThreadLocal.withInitial(() -> new int[256]);

    static Map<Long, List<Shape>> regions(boolean cover) { Snap s = snap; return cover ? s.chartRegions : s.hideRegions; }

    public static boolean regionHas(boolean cover, int rx, int rz) { return regions(cover).containsKey(key(rx, rz)); }

    public static int regionHash(boolean cover, int rx, int rz) {
        Snap s = snap;
        List<Shape> l = (cover ? s.chartRegions : s.hideRegions).get(key(rx, rz));
        if (l == null) return 0;
        int h = 17 + s.version;
        for (Shape sh : l) h = h * 31 + sh.seed + sh.state * 7 + sh.kind;
        return h == 0 ? 1 : h;
    }

    static List<Shape> touching(boolean cover, int cx, int cz) {
        List<Shape> l = regions(cover).get(key(cx >> 5, cz >> 5));
        if (l == null) return Collections.emptyList();
        int x0 = cx << 4, z0 = cz << 4, x1 = x0 + 15, z1 = z0 + 15;
        List<Shape> out = null;
        for (Shape s : l) {
            if (s.maxX < x0 || s.minX > x1 || s.maxZ < z0 || s.minZ > z1) continue;
            if (s.kind == LINE && !lineNear(s, x0, z0)) continue;
            if (out == null) out = new ArrayList<>(4);
            out.add(s);
        }
        return out == null ? Collections.emptyList() : out;
    }

    static boolean lineNear(Shape s, int x0, int z0) { return segDist(x0 + 8, z0 + 8, s.x, s.z, s.x2, s.z2) <= 12 + s.w; }

    public static boolean chunkHas(boolean cover, int cx, int cz) {
        List<Shape> l = touching(cover, cx, cz);
        if (l.isEmpty()) return false;
        return fill(cover, cx, cz, SCRATCH.get());
    }

    /** Paint one chunk (16 x 16 blocks) into out (index z * 16 + x, Xaero's colour order); true if anything was painted. */
    public static boolean fill(boolean cover, int cx, int cz, int[] out) {
        List<Shape> l = touching(cover, cx, cz);
        boolean any = false;
        for (int bz = 0; bz < 16; bz++)
            for (int bx = 0; bx < 16; bx++) {
                double x = (cx << 4) + bx + 0.5, z = (cz << 4) + bz + 0.5;
                // straight alpha "over": colour in 0..1, a in 0..1
                double r = 0, g = 0, b = 0, a = 0;
                for (Shape s : l) {
                    double[] c = paint(s, x, z);
                    if (c == null || c[3] <= 0) continue;
                    double na = c[3] + a * (1 - c[3]);
                    if (na <= 0) continue;
                    r = (c[0] * c[3] + r * a * (1 - c[3])) / na;
                    g = (c[1] * c[3] + g * a * (1 - c[3])) / na;
                    b = (c[2] * c[3] + b * a * (1 - c[3])) / na;
                    a = na;
                }
                int ai = (int) Math.round(Math.min(1, a) * 255);
                out[(bz << 4) | bx] = ai <= 0 ? 0 : xaero((int) Math.round(r * 255), (int) Math.round(g * 255), (int) Math.round(b * 255), ai);
                if (ai > 0) any = true;
            }
        return any;
    }

    /** Xaero's packing: blue << 24 | green << 16 | red << 8 | alpha */
    public static int xaero(int r, int g, int b, int a) {
        return (clamp(b) << 24) | (clamp(g) << 16) | (clamp(r) << 8) | clamp(a);
    }
    static int clamp(int v) { return v < 0 ? 0 : v > 255 ? 255 : v; }

    // the chart's colours (stodd_dev/map/page.html)
    static final double[] GOLD = rgb(0xe9a81c), CORAL = rgb(0xff5a3c), FOGC = rgb(0xe2ecee), FOG2 = rgb(0xb9c6cc),
        ROAD = rgb(0xc8231b), STONE = rgb(0x7b8592), SEA = rgb(0x26407f), SEA2 = rgb(0x2d4b90), INK = rgb(0x0b2730), SAND = rgb(0xe6c935);

    static double[] rgb(int c) { return new double[] { ((c >> 16) & 255) / 255.0, ((c >> 8) & 255) / 255.0, (c & 255) / 255.0 }; }
    static double[] col(double[] c, double a) { return new double[] { c[0], c[1], c[2], a }; }

    /** a soft step: 1 inside (v <= 0), 0 outside (v >= w) */
    static double soft(double v, double w) { if (v <= 0) return 1; if (v >= w) return 0; double t = v / w; return 1 - t * t * (3 - 2 * t); }

    static double noise(int seed, double angle, double scale) {
        // smooth, repeatable wobble round a circle (three waves; for the fog banks' and the sea's edges)
        double s1 = ((seed >>> 3) & 1023) / 1023.0 * 6.283, s2 = ((seed >>> 13) & 1023) / 1023.0 * 6.283, s3 = ((seed >>> 23) & 511) / 511.0 * 6.283;
        return scale * (0.55 * Math.sin(3 * angle + s1) + 0.3 * Math.sin(5 * angle + s2) + 0.15 * Math.sin(9 * angle + s3));
    }

    static double[] paint(Shape s, double x, double z) {
        switch (s.kind) {
            case LINE: return paintLine(s, x, z);
            case HIDE: return paintHide(s, x, z);
            default: return paintIsland(s, x, z);
        }
    }

    static double[] paintLine(Shape s, double x, double z) {
        double dx = x - s.x, dz = z - s.z, ex = x - s.x2, ez = z - s.z2;
        // not over the islands at its ends: their rings are drawn there
        if (dx * dx + dz * dz < (s.r + 6) * (s.r + 6) || ex * ex + ez * ez < (s.r2 + 6) * (s.r2 + 6)) return null;
        double dist = segDist(x, z, s.x, s.z, s.x2, s.z2);
        double half = s.w / 2;
        double k = soft(dist - half + 2, 3);
        if (k <= 0) return null;
        double len = Math.hypot(s.x2 - s.x, s.z2 - s.z), along = len <= 0 ? 0 : ((x - s.x) * (s.x2 - s.x) + (z - s.z) * (s.z2 - s.z)) / len;
        switch (s.state) {
            case DONE: {
                // the gold road of the chart, with a dark edge so it reads on the sea and on land
                double core = soft(dist - half + 5, 2.5);
                double[] c = core > 0.5 ? GOLD : INK;
                return col(c, k * (core > 0.5 ? 0.92 : 0.55));
            }
            case NEXT: {
                // the leg to the island the Log Pose points at: dashed
                double m = ((along % 112) + 112) % 112;
                if (m > 72) return null;
                return col(GOLD, k * 0.9);
            }
            default: {
                // on into the fog: a faint dotted line
                double m = ((along % 64) + 64) % 64;
                if (m > 24) return null;
                return col(FOGC, k * 0.55);
            }
        }
    }

    static double[] paintIsland(Shape s, double x, double z) {
        double dx = x - s.x, dz = z - s.z, d = Math.sqrt(dx * dx + dz * dz);
        if (s.state == FOG) {
            // a bank of fog: a wobbling, soft-edged cloud over the island and the sea round it, a little darker in its folds
            double ang = Math.atan2(dz, dx), pad = fogPad(s);
            double edge = s.r + pad + noise(s.seed, ang, pad * 0.35);
            double k = soft(d - edge + 30, 30);
            if (k <= 0) return null;
            double fold = 0.5 + 0.5 * Math.sin(d / 23.0 + noise(s.seed * 31, ang, 2.2));
            double[] c = new double[] { FOGC[0] + (FOG2[0] - FOGC[0]) * fold * 0.5, FOGC[1] + (FOG2[1] - FOGC[1]) * fold * 0.5, FOGC[2] + (FOG2[2] - FOGC[2]) * fold * 0.5 };
            return col(c, k * 0.93);
        }
        double w = s.w;
        // the mark in the middle: a Road Poneglyph's red square, a Poneglyph's grey stone
        if (!s.mark.isEmpty() && s.state != PLAIN) {
            double m = Math.max(w * 1.1, 14);
            if (Math.abs(dx) <= m && Math.abs(dz) <= m) {
                boolean border = Math.abs(dx) > m - 3 || Math.abs(dz) > m - 3;
                if (s.mark.startsWith("R")) return col(border ? INK : ROAD, 0.95);
                return col(border ? INK : STONE, 0.9);
            }
        }
        double ring = Math.abs(d - (s.r + w / 2)) - w / 2;
        switch (s.state) {
            case DONE: {
                double k = soft(ring, 2.5);
                if (k > 0) return col(ring > -2.5 ? INK : GOLD, k * 0.95);
                return null;
            }
            case NEXT: {
                // the Log Pose's island: a coral ring, a dashed ring outside it, and a sandy wash so it stands out unexplored
                double k = soft(ring, 2.5);
                if (k > 0) return col(ring > -2.5 ? INK : CORAL, k * 0.95);
                double outer = Math.abs(d - (s.r + w * 2.2)) - 3;
                if (outer <= 0) {
                    double ang = Math.atan2(dz, dx) * (s.r + w * 2.2);
                    double m = ((ang % 40) + 40) % 40;
                    if (m < 24) return col(CORAL, 0.75);
                }
                if (d < s.r) return col(SAND, 0.18);
                return null;
            }
            default: {
                // an island of the route passed by: a thin, faint ring
                double thin = Math.abs(d - s.r) - 3;
                double k = soft(thin, 2);
                return k > 0 ? col(GOLD, k * 0.45) : null;
            }
        }
    }

    static double[] paintHide(Shape s, double x, double z) {
        double dx = x - s.x, dz = z - s.z, d = Math.sqrt(dx * dx + dz * dz);
        double ang = Math.atan2(dz, dx);
        double edge = s.r + noise(s.seed, ang, 18);
        double k = soft(d - edge + 32, 32);
        if (k <= 0) return null;
        // open sea: two blues in slow swells, like the map's own deep water
        double swell = 0.5 + 0.5 * Math.sin((x * 0.7 + z * 0.3) / 41.0) * Math.sin((z * 0.8 - x * 0.2) / 57.0);
        double[] c = new double[] { SEA[0] + (SEA2[0] - SEA[0]) * swell, SEA[1] + (SEA2[1] - SEA[1]) * swell, SEA[2] + (SEA2[2] - SEA[2]) * swell };
        return col(c, k);
    }

    /** What hovering over the map shows at this block (the island's name and what it is to you), or null. */
    public static String tooltip(int x, int z) {
        Snap s = snap;
        List<Shape> l = s.chartRegions.get(key(x >> 9, z >> 9));
        if (l == null) return null;
        Shape best = null;
        double bd = Double.MAX_VALUE;
        for (Shape sh : l) {
            if (sh.kind != ISLAND) continue;
            double d = Math.hypot(x - sh.x, z - sh.z), reach = sh.r + (sh.state == FOG ? fogPad(sh) : sh.w * 2);
            if (d <= reach && d < bd) { bd = d; best = sh; }
        }
        if (best == null) return null;
        switch (best.state) {
            case FOG: return "Fog - an island of your route lies ahead";
            case NEXT: return best.name + " - your Log Pose points here" + markText(best.mark);
            case DONE: return best.name + " - sailed" + markText(best.mark);
            default: return best.name + markText(best.mark);
        }
    }

    static String markText(String m) {
        if (m == null || m.isEmpty()) return "";
        if (m.startsWith("R")) return " (Road Poneglyph " + roman(m.substring(1)) + ")";
        return " (Poneglyph)";
    }
    static String roman(String n) { switch (n) { case "1": return "I"; case "2": return "II"; case "3": return "III"; case "4": return "IV"; default: return n; } }

    // ---------------------------------------------------------------- Xaero's World Map (all by reflection)

    static Object chart, hider;
    static Object lastRegistry;

    /**
     * Put the two highlighters into the current world map session (once per session; call it now and then from the
     * client). Returns what happened, for the log: "attached", "already", "no session", "no xaero", or an error.
     */
    public static synchronized String attach() {
        Class<?> sessionC;
        try { sessionC = Class.forName("xaero.map.WorldMapSession"); } catch (Throwable t) { return "no xaero"; }
        try {
            Object session = sessionC.getMethod("getCurrentSession").invoke(null);
            if (session == null) return "no session";
            Object proc = session.getClass().getMethod("getMapProcessor").invoke(session);
            if (proc == null) return "no session";
            Object reg = proc.getClass().getMethod("getHighlighterRegistry").invoke(proc);
            if (reg == null) return "no session";
            if (reg == lastRegistry) return "already";
            if (chart == null) {
                Class<?> hc = Class.forName("stodd.core.mc.ChartHighlighter");
                chart = hc.getConstructor(boolean.class).newInstance(true);
                hider = hc.getConstructor(boolean.class).newInstance(false);
            }
            Field f = field(reg.getClass(), "highlighters");
            f.setAccessible(true);
            @SuppressWarnings("unchecked") List<Object> old = (List<Object>) f.get(reg);
            List<Object> now = new ArrayList<>();
            if (old != null) for (Object o : old) if (o != chart && o != hider) now.add(o);
            now.add(chart);
            now.add(hider);
            f.set(reg, Collections.unmodifiableList(now));
            lastRegistry = reg;
            refresh();
            return "attached";
        } catch (Throwable t) {
            return "error: " + t;
        }
    }

    static Field field(Class<?> c, String name) throws NoSuchFieldException {
        for (Class<?> k = c; k != null; k = k.getSuperclass()) {
            try { return k.getDeclaredField(name); } catch (NoSuchFieldException e) { }
        }
        throw new NoSuchFieldException(name);
    }

    /** ask the world map to work out its highlights again (after the chart changed) */
    static void refresh() {
        try {
            Class<?> sessionC = Class.forName("xaero.map.WorldMapSession");
            Object session = sessionC.getMethod("getCurrentSession").invoke(null);
            if (session == null) return;
            Object proc = session.getClass().getMethod("getMapProcessor").invoke(session);
            Object world = proc == null ? null : proc.getClass().getMethod("getMapWorld").invoke(proc);
            if (world == null) return;
            Method m = world.getClass().getMethod("clearAllCachedHighlightHashes");
            m.invoke(world);
        } catch (Throwable t) { }
    }

    /** is this the overworld (the route is there and nowhere else)? */
    static boolean overworld(Object dim) {
        if (dim == null) return false;
        try {
            Object loc = ((net.minecraft.resources.ResourceKey<?>) dim).m_135782_();
            return loc != null && "minecraft:overworld".equals(((Object) loc).toString());
        } catch (Throwable t) { return false; }
    }
}
