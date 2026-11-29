package stodd.core.gen;

/**
 * STODD CORE 3.9.2: TIDY GROUND ROUND A STRUCTURE. Pure Java (no Minecraft): {@code stodd.core.mc.Tidy} hands it the world
 * through {@link World}, so the rules can be tested offline (stodd_dev/test/TidyTest.java).
 *
 * <p>A structure stands on a flattened rectangle A (a city block, a landmark's footprint, a temple's yard): the terrain
 * round it was left as it was, so there were walls of earth where the ground was cut and bare foundations where it was
 * filled, and the leaves of trees whose trunks were cut away hung in the air.
 *
 * <ul>
 *   <li>{@link #edges}: every column within {@code m} blocks of A is pulled toward the height of A's edge, smoothly (a
 *       smoothstep from A's edge out to the natural ground {@code m} blocks away). Ground is cut away (with the plants and
 *       the trunk standing on it) or filled up (with the column's own under-block, and its surface block on top). A column
 *       with anything built in it, or water, is left alone.</li>
 *   <li>{@link #leaves}: the leaves round A that no log holds up any more - those the game would let decay (more than 6
 *       leaves from a log) - are removed. Leaves next to the part of the world that cannot be read count as held.</li>
 * </ul>
 * Each column is changed by exactly one call ({@link World#owns}: worldgen runs per chunk), so the result is the same
 * whichever chunk is generated first.
 */
public final class Smooth {
    public static final byte AIR = 0, VEG = 1, LEAF = 2, LOG = 3, GROUND = 4, FLUID = 5, BUILT = 6;
    /** the most a column is cut or filled, and how far down the ground is looked for */
    public static final int DEPTH = 40;
    static final int NONE = Integer.MIN_VALUE;

    private Smooth() { }

    /** The world as the tidier sees it. */
    public interface World {
        int minY();
        int maxY();
        /** y of the highest block that is not air in this column (minY() - 1 if none) */
        int top(int x, int z);
        /** one of AIR VEG LEAF LOG GROUND FLUID BUILT */
        byte kind(int x, int y, int z);
        Object state(int x, int y, int z);
        /** put a state (null = air) */
        void put(int x, int y, int z, Object state);
        /** the block to fill under a surface at (x, y, z): what lies under it if that is ground, else the surface itself */
        Object under(int x, int y, int z);
        /** may this column be read (and written) */
        boolean readable(int x, int z);
        /** is this call the one that changes the columns whose nearest point of A is (qx, qz) */
        boolean owns(int qx, int qz);
    }

    static int clamp(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

    /** how far (x, z) is from the rectangle; 0 inside */
    static double away(int x, int z, int ax0, int az0, int ax1, int az1) {
        int dx = x < ax0 ? ax0 - x : (x > ax1 ? x - ax1 : 0);
        int dz = z < az0 ? az0 - z : (z > az1 ? z - az1 : 0);
        return Math.sqrt((double) dx * dx + (double) dz * dz);
    }

    /** the top of A at (qx, qz): the first block below e + 1 that is not air or plant (its foundation, street or ground) */
    static int edgeTop(World w, int qx, int qz, int e) {
        int hi = Math.min(e, w.maxY()), lo = Math.max(w.minY(), e - 24);
        for (int y = hi; y >= lo; y--) {
            byte k = w.kind(qx, y, qz);
            if (k == AIR || k == VEG || k == LEAF || k == LOG) continue;
            return k == FLUID ? NONE : y;
        }
        return NONE;
    }

    /** smoothstep: 0 at A's edge, 1 at the margin */
    static double ease(double d, int m) {
        double u = Math.max(0, Math.min(1, d / (m + 1.0)));
        return u * u * (3 - 2 * u);
    }

    /**
     * Blends the ground round A = [ax0, ax1] x [az0, az1], whose top is about {@code e}, over {@code m} blocks.
     * Returns the number of columns changed.
     */
    public static int edges(World w, int ax0, int az0, int ax1, int az1, int e, int m) {
        if (m <= 0 || ax1 < ax0 || az1 < az0) return 0;
        int changed = 0;
        for (int x = ax0 - m; x <= ax1 + m; x++) {
            for (int z = az0 - m; z <= az1 + m; z++) {
                if (x >= ax0 && x <= ax1 && z >= az0 && z <= az1) continue;
                double d = away(x, z, ax0, az0, ax1, az1);
                if (d > m) continue;
                int qx = clamp(x, ax0, ax1), qz = clamp(z, az0, az1);
                if (!w.owns(qx, qz) || !w.readable(x, z) || !w.readable(qx, qz)) continue;
                int ec = edgeTop(w, qx, qz, e);
                if (ec == NONE) continue;
                // the natural column: plants, trees and air above its ground; anything else leaves it alone
                int top = Math.min(w.top(x, z), w.maxY());
                int lo = Math.max(w.minY(), ec - DEPTH);
                int g = NONE;
                boolean skip = false;
                for (int y = top; y >= lo; y--) {
                    byte k = w.kind(x, y, z);
                    if (k == AIR || k == VEG || k == LEAF || k == LOG) continue;
                    if (k == GROUND) g = y;
                    else skip = true;
                    break;
                }
                if (skip || g == NONE || Math.abs(g - ec) > DEPTH) continue;
                int t = (int) Math.round(ec + (g - ec) * ease(d, m));
                if (t == g) continue;
                Object surface = w.state(x, g, z);
                if (t < g) {
                    // cut: the ground above t, then the plants or trunk that stood on it
                    for (int y = t + 1; y <= g; y++) w.put(x, y, z, null);
                    for (int y = g + 1; y <= w.maxY(); y++) {
                        byte k = w.kind(x, y, z);
                        if (k != VEG && k != LOG) break;
                        w.put(x, y, z, null);
                    }
                    w.put(x, t, z, surface);
                } else {
                    // fill: the old surface becomes filling (no grass under earth), the surface goes on top
                    Object under = w.under(x, g, z);
                    if (under != surface) w.put(x, g, z, under);
                    for (int y = g + 1; y < t; y++) w.put(x, y, z, under);
                    w.put(x, t, z, surface);
                }
                changed++;
            }
        }
        return changed;
    }

    /**
     * Removes the leaves within {@code m} blocks round A (not inside it) that no log holds up: more than 6 leaves away from
     * one, as the game counts it. Looks between ylo and yhi. Returns the number of leaves removed.
     */
    public static int leaves(World w, int ax0, int az0, int ax1, int az1, int m, int ylo, int yhi) {
        if (m <= 0 || ax1 < ax0 || az1 < az0) return 0;
        ylo = Math.max(ylo, w.minY());
        yhi = Math.min(yhi, w.maxY());
        if (yhi < ylo) return 0;
        // the columns this call may clear, and the box round them that is read
        int cx0 = Integer.MAX_VALUE, cz0 = Integer.MAX_VALUE, cx1 = Integer.MIN_VALUE, cz1 = Integer.MIN_VALUE;
        for (int x = ax0 - m; x <= ax1 + m; x++) {
            for (int z = az0 - m; z <= az1 + m; z++) {
                if (x >= ax0 && x <= ax1 && z >= az0 && z <= az1) continue;
                if (away(x, z, ax0, az0, ax1, az1) > m) continue;
                if (!w.owns(clamp(x, ax0, ax1), clamp(z, az0, az1)) || !w.readable(x, z)) continue;
                cx0 = Math.min(cx0, x); cz0 = Math.min(cz0, z); cx1 = Math.max(cx1, x); cz1 = Math.max(cz1, z);
            }
        }
        if (cx0 > cx1) return 0;
        int bx0 = cx0 - 7, bz0 = cz0 - 7, bx1 = cx1 + 7, bz1 = cz1 + 7;
        int W = bx1 - bx0 + 1, D = bz1 - bz0 + 1, H = yhi - ylo + 1;
        long cells = (long) W * D * H;
        if (cells > 1_500_000L) return 0;
        byte[] kind = new byte[(int) cells];          // 0 other, 1 leaf, 2 log, 3 leaf at the edge of what can be read
        boolean[] open = new boolean[W * D];          // readable columns
        for (int i = 0; i < W; i++) for (int k = 0; k < D; k++) open[i * D + k] = w.readable(bx0 + i, bz0 + k);
        int[] queue = new int[(int) cells];
        int[] rims = new int[(int) cells];
        byte[] dist = new byte[(int) cells];
        java.util.Arrays.fill(dist, (byte) 99);
        int qh = 0, qt = 0, nr = 0;
        for (int i = 0; i < W; i++) {
            for (int k = 0; k < D; k++) {
                if (!open[i * D + k]) continue;
                int x = bx0 + i, z = bz0 + k;
                boolean rim = i == 0 || k == 0 || i == W - 1 || k == D - 1
                        || !open[(i - 1) * D + k] || !open[(i + 1) * D + k] || !open[i * D + k - 1] || !open[i * D + k + 1];
                int top = Math.min(yhi, w.top(x, z));
                for (int y = ylo; y <= top; y++) {
                    byte kk = w.kind(x, y, z);
                    int c = (i * D + k) * H + (y - ylo);
                    if (kk == LOG) { kind[c] = 2; dist[c] = 0; queue[qt++] = c; }
                    else if (kk == LEAF) {
                        kind[c] = 1;
                        // next to what cannot be seen: it may be held from there, so it stays
                        if (rim || y == ylo || y == yhi) { dist[c] = 1; rims[nr++] = c; }
                    }
                }
            }
        }
        // logs first, then the leaves at the rim: the queue then holds distances in order, so each leaf is reached once
        for (int r = 0; r < nr; r++) queue[qt++] = rims[r];
        // spread the distance through the leaves, as LeavesBlock does (log 0, each leaf one more, 7 = decays)
        while (qh < qt) {
            int c = queue[qh++];
            int d = dist[c];
            if (d >= 6) continue;
            int y = c % H, col = c / H, k = col % D, i = col / D;
            for (int n = 0; n < 6; n++) {
                int ni = i, nk = k, ny = y;
                switch (n) {
                    case 0: ni--; break;
                    case 1: ni++; break;
                    case 2: nk--; break;
                    case 3: nk++; break;
                    case 4: ny--; break;
                    default: ny++; break;
                }
                if (ni < 0 || nk < 0 || ny < 0 || ni >= W || nk >= D || ny >= H) continue;
                int nc = (ni * D + nk) * H + ny;
                if (kind[nc] != 1 || dist[nc] <= d + 1) continue;
                dist[nc] = (byte) (d + 1);
                queue[qt++] = nc;
            }
        }
        int removed = 0;
        for (int x = cx0; x <= cx1; x++) {
            for (int z = cz0; z <= cz1; z++) {
                if (x >= ax0 && x <= ax1 && z >= az0 && z <= az1) continue;
                if (away(x, z, ax0, az0, ax1, az1) > m) continue;
                if (!w.owns(clamp(x, ax0, ax1), clamp(z, az0, az1)) || !w.readable(x, z)) continue;
                int i = x - bx0, k = z - bz0;
                for (int y = ylo; y <= yhi; y++) {
                    int c = (i * D + k) * H + (y - ylo);
                    if (kind[c] == 1 && dist[c] > 6) { w.put(x, y, z, null); removed++; }
                }
            }
        }
        return removed;
    }
}
