package stodd.core.gen;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Islands of chosen biomes (STODD Core 3.12): an island type with a "biomes" list (config/stodd/content/islands) has
 * those biomes - any biome, also the Nether's and the End's - over its whole island, in patches that keep each biome
 * together. Pure Java: which type has which list, and which entry of the list a point gets. The Minecraft side is
 * stodd.core.mc.IslandBiomeSource, which the overworld's chunk generator asks for its biomes (it asks the usual biome
 * source first and keeps the sea round the island).
 */
public final class IslandBiomes {
    private IslandBiomes() { }

    /** island type id -> biome ids (an id may come several times: that is its weight) */
    private static volatile Map<String, List<String>> lists = Collections.emptyMap();
    /** how big the patches of one biome are (blocks across, roughly) */
    private static volatile int patch = 144;

    public static void set(Map<String, List<String>> m, int patchSize) {
        Map<String, List<String>> c = new LinkedHashMap<>();
        for (Map.Entry<String, List<String>> e : m.entrySet())
            if (e.getValue() != null && !e.getValue().isEmpty()) c.put(e.getKey(), Collections.unmodifiableList(new ArrayList<>(e.getValue())));
        lists = Collections.unmodifiableMap(c);
        patch = Math.max(32, Math.min(1024, patchSize));
    }

    public static Map<String, List<String>> lists() { return lists; }

    public static List<String> listOf(String type) { return lists.get(type); }

    public static int patchSize() { return patch; }

    /**
     * Which of n biomes x z gets: cells of about patchSize blocks, each one biome, their edges wavy (no grid),
     * the same answer for the same world, place and n.
     */
    public static int pick(long seed, int x, int z, int n) {
        if (n <= 1) return 0;
        int p = patch;
        // warp the point, then take the nearest of the jittered cell centres (a Voronoi of patches)
        double wx = x + (IslandClimates.smooth(seed ^ 0x2545F4914F6CDD1DL, x, z) - 0.5) * p * 0.8;
        double wz = z + (IslandClimates.smooth(seed ^ 0x1B873593L, x, z) - 0.5) * p * 0.8;
        int cx = (int) Math.floor(wx / p), cz = (int) Math.floor(wz / p);
        double best = Double.MAX_VALUE;
        long bestCell = 0;
        for (int i = cx - 1; i <= cx + 1; i++) {
            for (int j = cz - 1; j <= cz + 1; j++) {
                long h = mix(seed, i, j);
                double px = (i + 0.15 + 0.7 * ((h >>> 11) & 0xffff) / 65535.0) * p;
                double pz = (j + 0.15 + 0.7 * ((h >>> 31) & 0xffff) / 65535.0) * p;
                double d = (px - wx) * (px - wx) + (pz - wz) * (pz - wz);
                if (d < best) { best = d; bestCell = h; }
            }
        }
        return (int) Long.remainderUnsigned(bestCell >>> 7, n);
    }

    static long mix(long seed, int i, int j) {
        long h = seed * 0x9E3779B97F4A7C15L ^ (i * 0xC2B2AE3D27D4EB4FL) ^ (j * 0x165667B19E3779F9L);
        h ^= h >>> 33;
        h *= 0xFF51AFD7ED558CCDL;
        h ^= h >>> 33;
        h *= 0xC4CEB9FE1A85EC53L;
        h ^= h >>> 33;
        return h;
    }

    /** The type of the island at x z when it has a biome list, else null. */
    public static String typeAt(SkyField f, int x, int z) {
        if (f == null || lists.isEmpty()) return null;
        IslandFinder.Island isl = f.rawIslands().islandAt(x, z);
        if (isl == null || Route.isLaugh(isl)) return null;
        WorldRules r = WorldRules.get();
        if (r == null) return null;
        WorldRules.Theme t = r.themeAt(isl.cx, isl.cz, WorldRules.scriptSeed(f.seed));
        return t != null && lists.containsKey(t.id) ? t.id : null;
    }
}
