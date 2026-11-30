package stodd.core.gen;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import stodd.core.config.StoddConfig;

/**
 * STODD Core 3.12.1: a sky island's Knock-Up Streams stand outside its cloud sea.
 * <p>
 * Until 3.12 a stream's centre was 10 blocks past the island's farthest coast along its direction (streamRadius + 10), and
 * a spot farther than the cloud sea's width from land was refused - so every stream rose through the dense clouds and a
 * big ship came up against them and stuck. Patch397 makes SkyField.skyStreams ask here instead:
 * <ul>
 *   <li>{@link #along}: how far out along its direction a stream's centre goes - on, until the nearest land of the island is
 *       the cloud sea's width + 1 + {@code skyIslands.streamGap} + the stream's radius away (the clouds end about one
 *       block past {@code cloudWidth});</li>
 *   <li>{@link #check}: whether a spot will do (dcmpl-style: &lt;= 0 yes): clear of the clouds, and not absurdly far.</li>
 * </ul>
 * A negative {@code streamGap} (or no cloud sea) gives the placement of 3.12 and before.
 * <p>
 * {@link #near} is for the scripts (74_sky_streams.js): the streams round a point with the spot on the clouds where a
 * player or a ship at the top of one is set down. Pure Java, tested by test/WorldTest.java.
 */
public final class SkyStreams {
    private SkyStreams() { }

    static final double DEFAULT_GAP = 24;

    /** skyIslands.streamGap: blocks of open air between the cloud sea's outer edge and a stream (negative: as before 3.12.1). */
    public static double gap() {
        try {
            StoddConfig c = StoddConfig.get();
            double g = c == null ? DEFAULT_GAP : c.num("skyIslands.streamGap", DEFAULT_GAP);
            return Double.isNaN(g) ? DEFAULT_GAP : Math.min(96, g);
        } catch (Throwable t) {
            return DEFAULT_GAP;
        }
    }

    static boolean outside(SkyField f) { return f != null && f.p.cloudSea && gap() >= 0; }

    /** The cloud sea's outer edge, as a distance from the island's land. */
    public static double cloudOuter(SkyField f) { return Math.max(0, f.p.cloudWidth) + 1; }

    /** How far from the island's land a stream's centre should be. */
    public static double wanted(SkyField f, int r) { return cloudOuter(f) + gap() + r; }

    /**
     * Patch397: the distance of a stream's centre from the island's centre along (cos, sin); landD is where the island's land
     * ends along that direction, r the stream's radius.
     */
    public static double along(SkyField f, IslandFinder.Island isl, double cos, double sin, double landD, int r) {
        double d = landD + r + 10;
        try {
            if (!outside(f) || isl == null) return d;
            double want = wanted(f, r);
            for (int i = 0; i < 80; i++) {
                int x = (int) Math.round(isl.cx + d * cos), z = (int) Math.round(isl.cz + d * sin);
                if (f.distanceToLand(isl, x, z) >= want) return d;
                d += 3;
            }
            return d;
        } catch (Throwable t) {
            return landD + r + 10;
        }
    }

    /** Patch397: is a stream centre this far from land (dist) all right? Like dcmpl against the limit: &lt;= 0 yes, 1 no. */
    public static int check(double dist, SkyField f, int r) {
        try {
            if (!outside(f)) return dist > Math.max(r + 12, f.p.cloudWidth - r) ? 1 : -1;
            if (dist - r < cloudOuter(f) + Math.min(4, gap())) return 1;     // it would still touch the clouds
            if (dist > wanted(f, r) + 80) return 1;                           // nowhere near the island any more
            return -1;
        } catch (Throwable t) {
            return dist > Math.max(r + 12, f.p.cloudWidth - r) ? 1 : -1;
        }
    }

    // ------------------------------------------------------------------ for the scripts

    private static final Map<String, int[]> LANDING = new ConcurrentHashMap<>();

    /**
     * The sky islands' streams within R blocks of x z: for each, 9 ints - x, z, radius, bottom y, top y, then where a
     * player or ship at the top is set down on the cloud sea (x, y, z), then 1 if the stream stands outside the clouds
     * (0: an old one in them).
     */
    public static int[] near(SkyField f, int x, int z, int R) {
        if (f == null || R <= 0) return new int[0];
        List<IslandFinder.Island> isl;
        try {
            isl = Route.dropLaugh(f.liftedNear(x - R, z - R, x + R, z + R));
        } catch (Throwable t) {
            return new int[0];
        }
        List<int[]> rows = new ArrayList<>();
        for (IslandFinder.Island i : isl) {
            List<SkyField.Stream> st;
            try { st = f.skyStreams(i); } catch (Throwable t) { st = Collections.emptyList(); }
            for (SkyField.Stream s : st) {
                if (Math.hypot(s.x - x, s.z - z) > R + s.r) continue;
                int[] l = landing(f, i, s);
                rows.add(new int[]{s.x, s.z, s.r, s.yLow, s.yTop, l[0], l[1], l[2], l[3]});
            }
        }
        int[] out = new int[rows.size() * 9];
        for (int k = 0; k < rows.size(); k++) System.arraycopy(rows.get(k), 0, out, k * 9, 9);
        return out;
    }

    /** From the stream toward the island's centre: the first column of cloud sea, then 8 blocks farther in. */
    static int[] landing(SkyField f, IslandFinder.Island isl, SkyField.Stream s) {
        String key = f.seed + ":" + s.x + "," + s.z;
        int[] c = LANDING.get(key);
        if (c != null) return c;
        double dx = isl.cx - s.x, dz = isl.cz - s.z, len = Math.max(1, Math.hypot(dx, dz));
        dx /= len; dz /= len;
        int top = s.yTop;
        try { top = f.cloudTop(isl); } catch (Throwable t) { }
        int[] out = null;
        boolean outside = false;
        try { outside = f.distanceToLand(isl, s.x, s.z) - s.r > cloudOuter(f); } catch (Throwable t) { }
        int seen = -1, px = s.x, pz = s.z;
        for (int d = s.r + 1; d < len && d < s.r + 400; d += 2) {
            int x = (int) Math.round(s.x + dx * d), z = (int) Math.round(s.z + dz * d);
            int y = cloudAt(f, x, z);
            if (y > 0 && seen < 0) seen = d;
            if (seen >= 0 && d >= seen + 8) {
                if (y > 0) out = new int[]{x, y + 1, z};
                break;
            }
            IslandFinder.Island on = f.skyIslandAt(x, z);
            if (on != null && on.key().equals(isl.key())) {   // reached its land with no cloud found: just off its coast
                out = new int[]{px, top + 1, pz};
                break;
            }
            px = x; pz = z;
        }
        if (out == null) {
            // no cloud on the way (an odd shape): the island's centre side of the stream, at the cloud sea's height
            double d = Math.min(len - 1, s.r + 14 + Math.max(0, gap()));
            out = new int[]{(int) Math.round(s.x + dx * d), top + 1, (int) Math.round(s.z + dz * d)};
        }
        int[] r = {out[0], out[1], out[2], outside ? 1 : 0};
        if (LANDING.size() > 20000) LANDING.clear();
        LANDING.put(key, r);
        return r;
    }

    /** The top of the cloud sea at x z (its highest block), or -1 where there is none. */
    static int cloudAt(SkyField f, int x, int z) {
        try {
            SkyField.CloudCell cc = f.cloudCell(x, z, 1);
            if (cc == null) return -1;
            int t = cc.topAt(0);
            return t > 0 && cc.yMin > 0 && cc.yMax - cc.yMin < 40 ? t : (t > 0 && cc.streams.isEmpty() ? t : -1);
        } catch (Throwable t) {
            return -1;
        }
    }
}
