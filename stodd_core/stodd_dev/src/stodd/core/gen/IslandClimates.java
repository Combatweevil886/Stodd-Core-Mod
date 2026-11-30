package stodd.core.gen;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import stodd.core.config.StoddConfig;

/**
 * Biome-family islands (STODD Core 3.12). An island type with a "climate" (config/stodd/content/islands) sets the
 * temperature and humidity of its whole island, so the overworld's own biome source - vanilla and every TerraBlender
 * biome mod - picks that family's biomes everywhere on it: a frozen island is all snowy biomes, a cold and wet one all
 * old-growth taiga, and so on, with the mods' biomes and their structures where their regions fall.
 * <p>
 * The overworld's temperature and humidity are {@code RouteClimate} density functions; Patch396 hands each value they
 * compute to {@link #adjust}, and has {@code SkyDensity.fieldFor} hand every world's {@link SkyField} to {@link #track}
 * (the islands, and which are lifted or sunk). Nothing here touches Minecraft: anything that goes wrong returns the value
 * unchanged.
 * <p>
 * Also: the land and the sea round a lifted or sunken island never freeze ({@link #thawT}, {@link #thawReach}), so no
 * ice sheets or icebergs block its Knock-Up Stream, its shaft or its drop.
 */
public final class IslandClimates {
    private IslandClimates() { }

    /** the vanilla overworld's climate bands (OverworldBiomeBuilder), by name */
    public static final String[] TEMPS = {"frozen", "cold", "temperate", "warm", "hot"};
    public static final String[] HUMIDS = {"arid", "dry", "neutral", "humid", "wet"};
    static final double[] T_EDGES = {-1.0, -0.45, -0.15, 0.2, 0.55, 1.0};
    static final double[] H_EDGES = {-1.0, -0.35, -0.1, 0.1, 0.3, 1.0};
    /** kept clear of a band's edges, so a value is always well inside the band it was meant for */
    static final double MARGIN = 0.03;

    /** island type id -> {temperature low, high, humidity low, high} */
    private static volatile Map<String, double[]> families = Collections.emptyMap();
    private static volatile boolean thaw = true;
    private static volatile double thawT = -0.40;
    private static volatile int thawReach = 112;

    /** world seed -> its sky field (the islands as the world generator sees them) */
    private static final Map<Long, SkyField> FIELDS = new ConcurrentHashMap<>();
    private static final Object NONE = new Object();
    /** island key -> double[] family, or NONE (for the world rules they were rolled with) */
    private static final ConcurrentHashMap<String, Object> FAM = new ConcurrentHashMap<>();
    private static volatile WorldRules famRules;
    /** seed ^ 16-block cell -> near a lifted or sunken island */
    private static final ConcurrentHashMap<Long, Boolean> NEAR = new ConcurrentHashMap<>();
    private static volatile boolean warned;

    // ------------------------------------------------------------------ settings (Content)

    /** The families of the island types, and the thaw round raised islands (Content, from the definitions). */
    public static void set(Map<String, double[]> fams, boolean thawOn, double thawTemp, int reach) {
        Map<String, double[]> m = new HashMap<>();
        for (Map.Entry<String, double[]> e : fams.entrySet()) if (e.getValue() != null && e.getValue().length == 4) m.put(e.getKey(), e.getValue().clone());
        families = Collections.unmodifiableMap(m);
        thaw = thawOn;
        thawT = Math.max(-1, Math.min(1, thawTemp));
        thawReach = Math.max(0, Math.min(512, reach));
        FAM.clear();
        NEAR.clear();
    }

    public static Map<String, double[]> families() { return families; }

    /** {temperature low, high, humidity low, high} of a type, or null (its islands keep the route's climate) */
    public static double[] familyOf(String id) {
        double[] f = families.get(id);
        return f == null ? null : f.clone();
    }

    /**
     * A band by name ("cold", or ["cold", "temperate"] for both), or numbers [low, high]; null when it makes no sense.
     * The result is kept MARGIN inside the outer edges of the named bands.
     */
    public static double[] band(Object v, boolean temperature) {
        String[] names = temperature ? TEMPS : HUMIDS;
        double[] edges = temperature ? T_EDGES : H_EDGES;
        if (v == null) return new double[]{-1 + MARGIN, 1 - MARGIN};
        java.util.List<?> list = v instanceof java.util.List ? (java.util.List<?>) v : java.util.Arrays.asList(v);
        if (list.isEmpty() || list.size() > 2) return null;
        if (list.get(0) instanceof Number) {
            if (list.size() != 2 || !(list.get(1) instanceof Number)) return null;
            double lo = ((Number) list.get(0)).doubleValue(), hi = ((Number) list.get(1)).doubleValue();
            if (lo < -1 || hi > 1 || lo > hi) return null;
            return new double[]{lo, hi};
        }
        int a = indexOf(names, String.valueOf(list.get(0))), b = indexOf(names, String.valueOf(list.get(list.size() - 1)));
        if (a < 0 || b < 0) return null;
        if (a > b) { int t = a; a = b; b = t; }
        return new double[]{edges[a] + MARGIN, edges[b + 1] - MARGIN};
    }

    private static int indexOf(String[] names, String s) {
        for (int i = 0; i < names.length; i++) if (names[i].equalsIgnoreCase(s.trim())) return i;
        return -1;
    }

    /** The band names a value falls in (for /stodd content and the log). */
    public static String bandName(double v, boolean temperature) {
        String[] names = temperature ? TEMPS : HUMIDS;
        double[] edges = temperature ? T_EDGES : H_EDGES;
        for (int i = 0; i < names.length; i++) if (v < edges[i + 1]) return names[i];
        return names[names.length - 1];
    }

    // ------------------------------------------------------------------ the world (Patch396)

    /** SkyDensity.fieldFor hands every world's sky field here. */
    public static void track(SkyField f) {
        if (f == null) return;
        if (FIELDS.size() > 16 && !FIELDS.containsKey(f.seed)) FIELDS.clear();
        FIELDS.put(f.seed, f);
    }

    /** The sky field of the one world generating (the last one tracked when there are several), or null. */
    public static SkyField onlyField() {
        SkyField last = null;
        for (SkyField f : FIELDS.values()) last = f;
        return last;
    }

    /** Laugh Tale's Knock-Up Streams: how far outside the cloud ring their inner edge is (Patch396). */
    public static double laughStreamGap() {
        try {
            StoddConfig c = StoddConfig.get();
            return c == null ? 28 : Math.max(0, Math.min(96, c.num("laughTale.streamGap", 28)));
        } catch (Throwable t) {
            return 28;
        }
    }

    /**
     * What RouteClimate's value v becomes at x z (axis 0 temperature, 1 humidity). Patch396 calls it at the end of
     * RouteClimate.compute; it never throws.
     */
    public static double adjust(int axis, int x, int z, double v, Route route) {
        try {
            if (route == null) return v;
            SkyField f = FIELDS.get(route.seed);
            if (f == null) return v;
            return value(f, axis, x, z, v);
        } catch (Throwable t) {
            if (!warned) {
                warned = true;
                System.err.println("[STODD Core] island climates switched off: " + t);
            }
            return v;
        }
    }

    /** The climate at x z for a world (the tests call this directly). */
    public static double value(SkyField f, int axis, int x, int z, double v) {
        IslandFinder raw = f.rawIslands();
        IslandFinder.Island isl = raw.islandAt(x, z);
        if (isl != null && Route.isLaugh(isl)) return v;
        boolean raised = false;
        if (isl != null) {
            double[] fam = family(f, isl);
            if (fam != null) {
                double n = smooth(f.seed * 31 + axis * 7919L, x, z);
                v = axis == 0 ? fam[0] + (fam[1] - fam[0]) * n : fam[2] + (fam[3] - fam[2]) * n;
            }
            raised = f.isLifted(isl) || f.isSunk(isl);
        }
        // the sea round (and the land of) a lifted or sunken island never freezes; an island on the ground keeps its own
        if (axis == 0 && thaw && v < thawT && (raised || (isl == null && nearRaised(f, raw, x, z)))) v = thawT;
        return v;
    }

    /** The family of an island's type, or null. */
    public static double[] family(SkyField f, IslandFinder.Island isl) {
        Map<String, double[]> fams = families;
        if (fams.isEmpty()) return null;
        WorldRules r = WorldRules.get();
        if (r == null) return null;
        if (r != famRules) { FAM.clear(); famRules = r; }
        String key = f.seed + ":" + isl.key();
        Object c = FAM.get(key);
        if (c == null) {
            WorldRules.Theme t = r.themeAt(isl.cx, isl.cz, WorldRules.scriptSeed(f.seed));
            double[] fam = t == null ? null : fams.get(t.id);
            c = fam == null ? NONE : fam;
            if (FAM.size() > 50000) FAM.clear();
            FAM.put(key, c);
        }
        return c == NONE ? null : (double[]) c;
    }

    /** A lifted or sunken island within thawReach of x z (looked up once per 16-block cell). */
    static boolean nearRaised(SkyField f, IslandFinder raw, int x, int z) {
        int reach = thawReach;
        if (reach <= 0) return false;
        int cx = x >> 4, cz = z >> 4;
        long key = (f.seed * 0x9E3779B97F4A7C15L) ^ (((long) cx << 32) ^ (cz & 0xffffffffL));
        Boolean b = NEAR.get(key);
        if (b != null) return b;
        int px = (cx << 4) + 8, pz = (cz << 4) + 8;
        boolean near = false;
        for (int ring = 1; ring <= 2 && !near; ring++) {
            double d = reach * ring / 2.0;
            for (int k = 0; k < 8 && !near; k++) {
                double a = k * Math.PI / 4 + (ring == 2 ? Math.PI / 8 : 0);
                IslandFinder.Island j = raw.islandAt(px + (int) Math.round(Math.cos(a) * d), pz + (int) Math.round(Math.sin(a) * d));
                if (j != null && !Route.isLaugh(j) && (f.isLifted(j) || f.isSunk(j))) near = true;
            }
        }
        if (NEAR.size() > 200000) NEAR.clear();
        NEAR.put(key, near);
        return near;
    }

    // ------------------------------------------------------------------ noise

    /** smooth value noise in [0, 1] (patches ~100 blocks across), spread out so the whole range is used */
    static double smooth(long seed, int x, int z) {
        double n = 0.68 * layer(seed, x, z, 112) + 0.32 * layer(seed ^ 0x5DEECE66DL, x, z, 47);
        n = (n - 0.5) * 1.7 + 0.5;
        return n < 0 ? 0 : (n > 1 ? 1 : n);
    }

    private static double layer(long seed, int x, int z, int p) {
        int ix = Math.floorDiv(x, p), iz = Math.floorDiv(z, p);
        double fx = (x - ix * (double) p) / p, fz = (z - iz * (double) p) / p;
        fx = fx * fx * (3 - 2 * fx);
        fz = fz * fz * (3 - 2 * fz);
        double a = hash(seed, ix, iz), b = hash(seed, ix + 1, iz), c = hash(seed, ix, iz + 1), d = hash(seed, ix + 1, iz + 1);
        return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fz;
    }

    private static double hash(long seed, int x, int z) {
        long h = seed ^ (x * 0x9E3779B97F4A7C15L) ^ (z * 0xC2B2AE3D27D4EB4FL);
        h ^= h >>> 33;
        h *= 0xFF51AFD7ED558CCDL;
        h ^= h >>> 33;
        h *= 0xC4CEB9FE1A85EC53L;
        h ^= h >>> 33;
        return (h >>> 11) * 0x1.0p-53;
    }
}
