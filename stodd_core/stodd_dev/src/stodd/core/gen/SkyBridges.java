package stodd.core.gen;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import stodd.core.config.StoddConfig;

/**
 * STODD Core 4.0: a cloud bridge from each Knock-Up Stream to its island's cloud sea.
 * <p>
 * Until 3.14 every column within (radius + 12) of a stream was cloud (CloudShore.streamCloud): a cloud collar all round the
 * stream, floating on its own outside the cloud sea. Patch400W swaps that for {@link #collar} (no collar) and hands every
 * column of SkyField.cloudCell to {@link #column}: a column on the straight line from the stream's edge toward the island's
 * centre, within half the bridge's width of it, is cloud, up to where the cloud sea begins (and a little into it, so they
 * join). Every other side of the stream is open air. The bridge sits at the cloud sea's height, so the player or ship the
 * stream throws up lands on it (SkyStreams.landing walks the same line).
 * <p>
 * {@code skyIslands.streamBridge} (island type field {@code streams.bridge}): the bridge's width in blocks (default 7;
 * 0 = no bridge, and no collar either). Pure Java, tested by test/WorldTest.java.
 */
public final class SkyBridges {
    private SkyBridges() { }

    static final double DEFAULT_WIDTH = 7;

    public static double width() {
        try {
            StoddConfig c = StoddConfig.get();
            double w = c == null ? DEFAULT_WIDTH : c.num("skyIslands.streamBridge", DEFAULT_WIDTH);
            return Double.isNaN(w) ? DEFAULT_WIDTH : Math.max(0, Math.min(24, w));
        } catch (Throwable t) {
            return DEFAULT_WIDTH;
        }
    }

    /** Patch400W: in place of CloudShore.streamCloud - no collar of cloud round a stream; the column keeps what it had. */
    public static int collar(SkyField f, int x, int z, int cloud) {
        return cloud;
    }

    /** A stream's bridge: start (on the stream's centre line), direction (unit), and its length from the stream's centre. */
    static final class Span {
        final double sx, sz, ux, uz, from, to;
        Span(double sx, double sz, double ux, double uz, double from, double to) {
            this.sx = sx; this.sz = sz; this.ux = ux; this.uz = uz; this.from = from; this.to = to;
        }
    }

    private static final Map<String, Span> SPANS = new ConcurrentHashMap<>();
    /** set while a bridge measures the cloud sea (cloudCell without bridges) */
    private static final ThreadLocal<Boolean> GUARD = new ThreadLocal<>();

    static Span span(SkyField f, IslandFinder.Island isl, SkyField.Stream s) {
        String k = System.identityHashCode(f) + ":" + s.x + "," + s.z;
        Span sp = SPANS.get(k);
        if (sp != null) return sp;
        double dx = isl.cx - s.x, dz = isl.cz - s.z, len = Math.max(1, Math.hypot(dx, dz));
        dx /= len; dz /= len;
        double outer = SkyStreams.cloudOuter(f);
        double to = -1;
        // walk toward the island until the cloud sea itself begins (its edge is ragged), then 5 more so they join
        GUARD.set(Boolean.TRUE);
        try {
            for (double d = s.r + 1; d < len && d < s.r + 260; d += 1) {
                int x = (int) Math.round(s.x + dx * d), z = (int) Math.round(s.z + dz * d);
                SkyField.CloudCell cc = f.cloudCell(x, z, 1);
                if (cc != null && cc.topAt(0) > 0) { to = d + 5; break; }
                IslandFinder raw = f.rawIslands();
                if (raw != null && raw.isLand(x, z)) { to = d; break; }    // no cloud sea that way: up to the shore
            }
        } catch (Throwable t) {
            to = -1;
        } finally {
            GUARD.remove();
        }
        if (to < 0) {                                                       // no clouds found: as far as their usual edge
            to = s.r + 2;
            for (double d = s.r + 1; d < len && d < s.r + 200; d += 1) {
                int x = (int) Math.round(s.x + dx * d), z = (int) Math.round(s.z + dz * d);
                to = d;
                if (f.distanceToLand(isl, x, z) <= outer - 4) break;
            }
        }
        sp = new Span(s.x, s.z, dx, dz, s.r + 0.5, to);
        if (SPANS.size() > 20000) SPANS.clear();
        SPANS.put(k, sp);
        return sp;
    }

    /** Is x z on one of the island's stream bridges? */
    public static boolean onBridge(SkyField f, IslandFinder.Island isl, int x, int z) {
        double w = width();
        if (w <= 0 || f == null || isl == null || !SkyStreams.outside(f)) return false;
        List<SkyField.Stream> st;
        try { st = f.skyStreams(isl); } catch (Throwable t) { return false; }
        for (SkyField.Stream s : st) {
            double px = x - s.x, pz = z - s.z, d2 = px * px + pz * pz;
            if (d2 > (s.r + 260.0) * (s.r + 260.0)) continue;
            if (d2 <= (double) s.r * s.r) continue;                         // never inside the stream itself
            Span sp = span(f, isl, s);
            double t = px * sp.ux + pz * sp.uz;
            if (t < sp.from || t > sp.to) continue;
            double d = Math.abs(px * sp.uz - pz * sp.ux);
            // a little wider where it meets the stream and the cloud sea, like a ramp of cloud
            double half = w / 2.0 + (t < sp.from + 3 ? 1 : 0) + (t > sp.to - 4 ? 2 : 0)
                + 0.6 * Math.sin((t + s.x * 0.13) * 0.45);
            if (d <= half) return true;
        }
        return false;
    }

    /** Patch400W: every column of SkyField.cloudCell - cloud on a stream bridge (never over the island's own land). */
    public static int column(SkyField f, IslandFinder.Island isl, int x, int z, int cloud) {
        if (cloud != 0 || GUARD.get() != null) return cloud;
        try {
            if (!onBridge(f, isl, x, z)) return 0;
            IslandFinder raw = f.rawIslands();
            if (raw != null && raw.isLand(x, z)) return 0;
            return 1;
        } catch (Throwable t) {
            return cloud;
        }
    }
}
