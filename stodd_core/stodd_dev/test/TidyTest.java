import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

import stodd.core.gen.Smooth;

/**
 * STODD Core 3.9.2: the ground tidier (stodd.core.gen.Smooth) on a synthetic island: a landmark's footprint flattened into
 * a hillside the way CellGroundPiece does it (cut above, foundation below), a tree whose trunk the footprint cut away,
 * whole trees, a house and a pond beside it. Checks the slopes, the leaves, what must be left alone, and that tidying chunk
 * by chunk in any order gives the same world as tidying it all at once.
 * usage: java TidyTest
 */
public class TidyTest {
    static int checks, fails;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    static final int N = 128, H = 128;
    static final String AIR = "air", GRASS = "grass", DIRT = "dirt", STONE = "stone", LOG = "log", LEAF = "leaf", WATER = "water",
            BRICK = "brick", FOUND = "foundation", FLOWER = "flower";

    /** a little world of strings */
    static final class Grid implements Smooth.World {
        final String[] b = new String[N * N * H];
        int ownerCx = Integer.MIN_VALUE, ownerCz;   // MIN_VALUE: every column
        Grid copy() { Grid g = new Grid(); System.arraycopy(b, 0, g.b, 0, b.length); return g; }
        int i(int x, int y, int z) { return (x * N + z) * H + y; }
        String get(int x, int y, int z) { if (x < 0 || z < 0 || x >= N || z >= N || y < 0 || y >= H) return AIR; String s = b[i(x, y, z)]; return s == null ? AIR : s; }
        void set(int x, int y, int z, String s) { b[i(x, y, z)] = s; }
        int ground(int x, int z) { for (int y = H - 1; y >= 0; y--) { String s = get(x, y, z); if (s.equals(GRASS) || s.equals(DIRT) || s.equals(STONE) || s.equals(FOUND)) return y; } return -1; }
        public int minY() { return 0; }
        public int maxY() { return H - 1; }
        public int top(int x, int z) { for (int y = H - 1; y >= 0; y--) if (!get(x, y, z).equals(AIR)) return y; return -1; }
        public byte kind(int x, int y, int z) {
            String s = get(x, y, z);
            switch (s) {
                case AIR: return Smooth.AIR;
                case LOG: return Smooth.LOG;
                case LEAF: return Smooth.LEAF;
                case WATER: return Smooth.FLUID;
                case FLOWER: return Smooth.VEG;
                case BRICK: case FOUND: return Smooth.BUILT;
                default: return Smooth.GROUND;
            }
        }
        public Object state(int x, int y, int z) { return get(x, y, z); }
        public void put(int x, int y, int z, Object s) { set(x, y, z, s == null ? AIR : (String) s); }
        public Object under(int x, int y, int z) { String below = get(x, y - 1, z); return kind(x, y - 1, z) == Smooth.GROUND ? below : get(x, y, z); }
        public boolean readable(int x, int z) {
            if (x < 0 || z < 0 || x >= N || z >= N) return false;
            return ownerCx == Integer.MIN_VALUE || (Math.abs((x >> 4) - ownerCx) <= 1 && Math.abs((z >> 4) - ownerCz) <= 1);
        }
        public boolean owns(int qx, int qz) { return ownerCx == Integer.MIN_VALUE || ((qx >> 4) == ownerCx && (qz >> 4) == ownerCz); }
    }

    static int hill(int x, int z) { return 60 + (int) Math.round(10 * Math.sin(x / 13.0) + 6 * Math.cos(z / 9.0) + (x - 64) * 0.15); }

    static void tree(Grid g, int x, int z, int h) {
        int y0 = g.ground(x, z) + 1;
        for (int y = y0; y < y0 + h; y++) g.set(x, y, z, LOG);
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) for (int dy = h - 2; dy <= h + 1; dy++) {
            if (Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - h) > 3) continue;
            if (g.get(x + dx, y0 + dy, z + dz).equals(AIR)) g.set(x + dx, y0 + dy, z + dz, LEAF);
        }
    }

    // the footprint, flattened like CellGroundPiece (ISLE mode): air above E, foundation from E down to the ground
    static final int AX0 = 52, AZ0 = 50, AX1 = 71, AZ1 = 69, E = 64, M = 8;

    static Grid world() {
        Grid g = new Grid();
        for (int x = 0; x < N; x++) for (int z = 0; z < N; z++) {
            int h = hill(x, z);
            for (int y = 0; y <= h; y++) g.set(x, y, z, y == h ? GRASS : (y > h - 4 ? DIRT : STONE));
        }
        // a pond and a house right beside the footprint, a flower, whole trees, and a tree standing where the footprint goes
        for (int x = 73; x <= 76; x++) for (int z = 58; z <= 61; z++) { int h = g.ground(x, z); g.set(x, h, z, WATER); g.set(x, h + 1, z, WATER); }
        for (int x = 46; x <= 48; x++) for (int z = 62; z <= 64; z++) { int h = g.ground(x, z); for (int y = h + 1; y <= h + 4; y++) g.set(x, y, z, BRICK); }
        g.set(60, g.ground(60, 48) + 1, 48, FLOWER);
        tree(g, 30, 30, 6);
        tree(g, 58, 75, 6);           // outside the margin: whole
        tree(g, 53, 51, 7);           // inside the footprint, next to its corner: its crown hangs out over the ring
        tree(g, 49, 47, 5);           // in the ring, uphill: stands on ground that gets cut
        // flatten the footprint
        for (int x = AX0; x <= AX1; x++) for (int z = AZ0; z <= AZ1; z++) {
            for (int y = E + 1; y < H; y++) g.set(x, y, z, AIR);
            for (int y = E; y >= 30; y--) { if (g.kind(x, y, z) == Smooth.GROUND && y < E - 6) break; g.set(x, y, z, FOUND); }
        }
        return g;
    }

    static int steepest(Grid g) {
        int worst = 0;
        for (int x = AX0 - M - 1; x <= AX1 + M; x++) for (int z = AZ0 - M - 1; z <= AZ1 + M; z++) {
            if (x >= 72 && x <= 76 && z >= 57 && z <= 62) continue;           // the pond (and its shore)
            if (x >= 45 && x <= 49 && z >= 61 && z <= 65) continue;           // the house
            int a = g.ground(x, z), b = g.ground(x + 1, z), c = g.ground(x, z + 1);
            int s = Math.max(Math.abs(a - b), Math.abs(a - c));
            if (s > worst && System.getProperty("tidy.debug") != null) System.out.println("  step " + s + " at " + x + "," + z + ": " + a + " " + b + " " + c);
            worst = Math.max(worst, s);
        }
        return worst;
    }

    static int floating(Grid g) {
        // leaves with no log within 6 steps through leaves
        int n = 0;
        for (int x = 0; x < N; x++) for (int z = 0; z < N; z++) for (int y = 0; y < H; y++) {
            if (!g.get(x, y, z).equals(LEAF)) continue;
            if (!held(g, x, y, z)) n++;
        }
        return n;
    }

    static boolean held(Grid g, int x0, int y0, int z0) {
        java.util.ArrayDeque<int[]> q = new java.util.ArrayDeque<>();
        java.util.HashSet<Long> seen = new java.util.HashSet<>();
        q.add(new int[] {x0, y0, z0, 0});
        seen.add(((long) x0 * N + z0) * H + y0);
        while (!q.isEmpty()) {
            int[] c = q.poll();
            int[][] nb = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
            for (int[] d : nb) {
                int x = c[0] + d[0], y = c[1] + d[1], z = c[2] + d[2];
                String s = g.get(x, y, z);
                if (s.equals(LOG)) return true;
                if (!s.equals(LEAF) || c[3] + 1 >= 6) continue;
                long k = ((long) x * N + z) * H + y;
                if (seen.add(k)) q.add(new int[] {x, y, z, c[3] + 1});
            }
        }
        return false;
    }

    public static void main(String[] a) {
        Grid g = world();
        int cliff = steepest(g);
        int loose = floating(g);
        check(cliff >= 6, "the flattened footprint leaves a cliff before tidying: " + cliff);
        check(loose > 10, "and floating leaves: " + loose);
        Grid before = g.copy();

        // all at once (what the scripts do)
        Grid one = g.copy();
        int cols = Smooth.edges(one, AX0, AZ0, AX1, AZ1, E, M);
        int gone = Smooth.leaves(one, AX0, AZ0, AX1, AZ1, M + 5, E - 16, E + 48);
        check(cols > 100, "columns blended: " + cols);
        check(gone > 10, "leaves removed: " + gone);
        int after = steepest(one);
        check(after <= 4, "no step over 4 blocks round the footprint any more: " + after + " (was " + cliff + ")");
        check(floating(one) == 0, "no floating leaves left: " + floating(one));
        boolean near = true;
        for (int x = AX0; x <= AX1; x++) for (int z : new int[] {AZ0 - 1, AZ1 + 1}) {
            if (x >= 73) continue;
            int h = one.ground(x, z);
            if (Math.abs(h - E) > 2) near = false;
        }
        check(near, "right beside the footprint the ground is within 2 of its edge");
        boolean far = true;
        for (int x = AX0 - M - 3; x <= AX1 + M + 3; x++) for (int z = AZ0 - M - 3; z <= AZ1 + M + 3; z++) {
            int dx = x < AX0 ? AX0 - x : (x > AX1 ? x - AX1 : 0), dz = z < AZ0 ? AZ0 - z : (z > AZ1 ? z - AZ1 : 0);
            if (Math.sqrt(dx * dx + dz * dz) <= M) continue;
            for (int y = 0; y < H; y++) {
                String s0 = before.get(x, y, z), s1 = one.get(x, y, z);
                if (!s0.equals(s1) && !s0.equals(LEAF)) far = false;
            }
        }
        check(far, "nothing but loose leaves changes past the margin");
        boolean house = true, pond = true;
        for (int x = 46; x <= 48; x++) for (int z = 62; z <= 64; z++) for (int y = 0; y < H; y++) if (!before.get(x, y, z).equals(one.get(x, y, z))) house = false;
        for (int x = 73; x <= 76; x++) for (int z = 58; z <= 61; z++) for (int y = 0; y < H; y++) if (!before.get(x, y, z).equals(one.get(x, y, z))) pond = false;
        check(house, "the house beside it is untouched");
        check(pond, "the pond beside it is untouched");
        boolean inside = true;
        for (int x = AX0; x <= AX1; x++) for (int z = AZ0; z <= AZ1; z++) for (int y = 0; y < H; y++) if (!before.get(x, y, z).equals(one.get(x, y, z))) inside = false;
        check(inside, "the footprint itself is untouched");
        int wholeLeaves = 0, wholeAfter = 0;
        for (int x = 25; x <= 35; x++) for (int z = 25; z <= 35; z++) for (int y = 0; y < H; y++) { if (before.get(x, y, z).equals(LEAF)) wholeLeaves++; if (one.get(x, y, z).equals(LEAF)) wholeAfter++; }
        check(wholeLeaves > 20 && wholeLeaves == wholeAfter, "a whole tree far away keeps all its leaves (" + wholeAfter + "/" + wholeLeaves + ")");
        int keptCrown = 0;
        for (int x = 54; x <= 62; x++) for (int z = 71; z <= 79; z++) for (int y = 0; y < H; y++) if (one.get(x, y, z).equals(LEAF)) keptCrown++;
        check(keptCrown > 10, "the tree just past the footprint keeps its crown: " + keptCrown);
        boolean trunk = true;
        for (int y = 0; y < H; y++) if (one.get(49, y, 47).equals(LOG) && one.ground(49, 47) < y - 1 && !one.get(49, y - 1, 47).equals(LOG)) trunk = false;
        check(trunk, "no trunk left standing on air where the ground was cut");
        int grassTop = 0, ring = 0;
        for (int x = AX0 - M; x <= AX1 + M; x++) for (int z = AZ0 - M; z <= AZ1 + M; z++) {
            if (x >= AX0 && x <= AX1 && z >= AZ0 && z <= AZ1) continue;
            if (x >= 45 && x <= 49 && z >= 61 && z <= 65 || x >= 73 && x <= 76 && z >= 57 && z <= 62) continue;
            ring++;
            if (one.get(x, one.ground(x, z), z).equals(GRASS)) grassTop++;
        }
        check(grassTop >= ring - 4, "the blended ground keeps its grass on top: " + grassTop + "/" + ring);
        boolean noGrassUnder = true;
        for (int x = AX0 - M; x <= AX1 + M; x++) for (int z = AZ0 - M; z <= AZ1 + M; z++) {
            if (x >= AX0 && x <= AX1 && z >= AZ0 && z <= AZ1) continue;
            int h = one.ground(x, z);
            for (int y = h - 1; y > h - 30 && y > 0; y--) if (one.get(x, y, z).equals(GRASS)) noGrassUnder = false;
        }
        check(noGrassUnder, "no grass buried under the filling");

        // chunk by chunk, in a shuffled order, each chunk reading only its neighbours: the same world
        Grid byChunk = g.copy();
        List<int[]> chunks = new ArrayList<>();
        for (int cx = 0; cx < N / 16; cx++) for (int cz = 0; cz < N / 16; cz++) chunks.add(new int[] {cx, cz});
        Collections.shuffle(chunks, new Random(7));
        for (int[] c : chunks) { byChunk.ownerCx = c[0]; byChunk.ownerCz = c[1]; Smooth.edges(byChunk, AX0, AZ0, AX1, AZ1, E, M); }
        for (int[] c : chunks) { byChunk.ownerCx = c[0]; byChunk.ownerCz = c[1]; Smooth.leaves(byChunk, AX0, AZ0, AX1, AZ1, M + 5, E - 16, E + 48); }
        byChunk.ownerCx = Integer.MIN_VALUE;
        int diff = 0;
        for (int i = 0; i < one.b.length; i++) if (!String.valueOf(one.b[i] == null ? AIR : one.b[i]).equals(byChunk.b[i] == null ? AIR : byChunk.b[i])) diff++;
        check(diff == 0, "chunk by chunk in any order = all at once (" + diff + " blocks differ)");

        // a second footprint right next to the first one's ring: its columns (foundation = built) are left alone
        Grid two = g.copy();
        for (int x = AX1 + 3; x <= AX1 + 6; x++) for (int z = AZ0; z <= AZ0 + 5; z++) { int h = two.ground(x, z); for (int y = h; y <= E; y++) two.set(x, y, z, FOUND); }
        Grid twoBefore = two.copy();
        Smooth.edges(two, AX0, AZ0, AX1, AZ1, E, M);
        boolean other = true;
        for (int x = AX1 + 3; x <= AX1 + 6; x++) for (int z = AZ0; z <= AZ0 + 5; z++) for (int y = 0; y < H; y++) if (!twoBefore.get(x, y, z).equals(two.get(x, y, z))) other = false;
        check(other, "another structure's foundation in the ring is left alone");

        // 3.9.3: the hook the world generator calls never throws, even when the tidier cannot load (no Minecraft classes
        // here, so CellGroundPiece cannot either); it switches itself off
        boolean threw = false;
        try {
            stodd.core.mc.TidyHook.afterGround(new Object(), null, null);
            stodd.core.mc.TidyHook.afterGuardian(new Object(), null, null);
            stodd.core.mc.TidyHook.afterGround(new Object(), null, null);
        } catch (Throwable t) { threw = true; }
        check(!threw, "TidyHook never throws into world generation");

        // 3.10: the Log Pose bar's words: a lifted / sunken island's name speaks of it, and the compass direction
        try {
            java.lang.reflect.Constructor<?> k = Class.forName("stodd.core.gen.LogPoseBrain$Info").getDeclaredConstructor(
                    String.class, String.class, String.class, String.class, int.class, int.class, boolean.class, boolean.class);
            k.setAccessible(true);
            Object sky = k.newInstance("k", "Kaze Caldera", "Ember Isle", "red", 0, 0, true, false);
            Object aerie = k.newInstance("k", "Kaze Aerie", "Sky", "aqua", 0, 0, true, false);
            Object deep = k.newInstance("k", "Kaze Pearl Bay", "Sunken", "blue", 0, 0, false, true);
            Object plain = k.newInstance("k", "Kaze Wilds", "Wild", "green", 0, 0, false, false);
            java.lang.reflect.Method name = Class.forName("stodd.core.gen.PoseWords").getMethod("name", Class.forName("stodd.core.gen.LogPoseBrain$Info"));
            check("Kaze Caldera in the Clouds".equals(name.invoke(null, sky)), "a lifted island's name speaks of the sky: " + name.invoke(null, sky));
            check("Kaze Aerie".equals(name.invoke(null, aerie)), "a sky name already does: " + name.invoke(null, aerie));
            check("Kaze Pearl Bay".equals(name.invoke(null, deep)) || String.valueOf(name.invoke(null, deep)).startsWith("Sunken"), "a sunken one speaks of the deep: " + name.invoke(null, deep));
            check("Kaze Wilds".equals(name.invoke(null, plain)), "an ordinary island keeps its name");
            java.lang.reflect.Method wind = Class.forName("stodd.core.gen.PoseWords").getMethod("wind", double.class, double.class, double.class, double.class);
            check("north".equals(wind.invoke(null, 0.0, 0.0, 0.0, -100.0)) && "east".equals(wind.invoke(null, 0.0, 0.0, 100.0, 0.0))
                    && "south-west".equals(wind.invoke(null, 0.0, 0.0, -100.0, 100.0)), "compass directions (north = -z)");
        } catch (Throwable t) { check(false, "PoseWords: " + t); }

        System.out.println(checks + " checks, " + fails + " failed (steepest step " + cliff + " -> " + after + ", " + cols + " columns, " + gone + " leaves)");
        System.exit(fails == 0 ? 0 : 1);
    }
}
