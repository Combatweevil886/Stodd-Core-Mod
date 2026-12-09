package stodd.core.mc;

import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.Property;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.feature.Feature;
import net.minecraft.world.level.levelgen.feature.FeaturePlaceContext;
import net.minecraft.world.level.levelgen.feature.configurations.NoneFeatureConfiguration;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import stodd.core.gen.IslandBiomes;

/**
 * STODD Core 3.14: the ground of an island of another dimension's biomes. The overworld's surface rule can only name
 * vanilla blocks (a block of a mod that is not installed would break the whole world's settings), so those islands are
 * built of grass, dirt and stone; this feature, first in the raw-generation step of every biome (data/stodd_core/forge/
 * biome_modifier/island_ground.json, before ores, plants and trees), swaps them for the dimension's own (the island
 * type's "ground", IslandBiomes.groundByBiome). Blocks are looked up when the world runs: a mod that is missing leaves
 * the vanilla block. Only columns whose biome has a ground are touched, from their top down "depth" blocks, and only
 * where the biome at that height is still the island's (the sea under a floating island is not).
 */
public final class IslandGround extends Feature<NoneFeatureConfiguration> {
    private static volatile boolean warned;
    private static volatile int builtFor = -1;
    private static volatile Map<String, Palette> byBiomeId = new HashMap<>();
    private static final Map<Object, Palette> byHolder = new ConcurrentHashMap<>();
    private static final Palette NONE = new Palette(new IdentityHashMap<>(), 0);
    /** 3.14.2: for /stodd test isle - chunks whose ground was swapped since the game started, blocks not in this pack */
    private static final java.util.concurrent.atomic.AtomicLong chunks = new java.util.concurrent.atomic.AtomicLong();
    private static volatile String missingBlocks = "";
    private static volatile boolean registered;

    static final class Palette {
        final Map<Block, BlockState> swap;
        final int depth;
        /** 4.0: put in place of a fluid this palette swapped in (lava for water) that touches water; null: none */
        BlockState barrier;
        Palette(Map<Block, BlockState> swap, int depth) { this.swap = swap; this.depth = depth; }
    }

    public IslandGround() { super(NoneFeatureConfiguration.f_67815_); }

    /** IslandBiomesHook: the feature type stodd_core:island_ground */
    static void register(IEventBus modBus) {
        DeferredRegister<Feature<?>> reg = DeferredRegister.create(ForgeRegistries.FEATURES, "stodd_core");
        reg.register("island_ground", IslandGround::new);
        reg.register(modBus);
        registered = true;
    }

    /**
     * 3.14.2: whether the ground swap is working, in words: how many biomes have a ground with blocks of this game, how
     * many chunks it has changed since the game started, which blocks are missing, or why it is off.
     */
    public static String status() {
        if (!registered) return "off: the feature stodd_core:island_ground was never registered (see the log for [STODD Core] island ground)";
        if (warned) return "off: it failed while the world generated (see the log for [STODD Core] island ground)";
        try {
            Map<String, Palette> pal = palettes();
            return "on: " + pal.size() + " biome(s) with a ground, " + chunks.get() + " chunk(s) changed since the game started"
                + (missingBlocks.isEmpty() ? "" : "; not in this pack, left as they are: " + missingBlocks);
        } catch (Throwable t) {
            return "off: " + t;
        }
    }

    @Override
    public boolean m_142674_(FeaturePlaceContext<NoneFeatureConfiguration> context) {
        try {
            return place(context.m_159774_(), context.m_159777_());
        } catch (Throwable t) {
            if (!warned) { warned = true; System.err.println("[STODD Core] island ground: " + t + " - the islands keep their plain ground"); }
            return false;
        }
    }

    static boolean place(WorldGenLevel level, BlockPos origin) {
        Map<String, Palette> pal = palettes();
        if (pal.isEmpty()) return false;
        int x0 = origin.m_123341_() & ~15, z0 = origin.m_123343_() & ~15;
        int min = level.m_141937_();
        BlockPos.MutableBlockPos m = new BlockPos.MutableBlockPos();
        // most chunks have none of these biomes: one look per 4 x 4 biome cell first
        boolean near = false;
        for (int q = 0; q < 16 && !near; q++) {
            int x = x0 + (q & 3) * 4 + 2, z = z0 + (q >> 2) * 4 + 2;
            int t = level.m_6924_(Heightmap.Types.WORLD_SURFACE_WG, x, z) - 1;
            if (t >= min && paletteOf(level.m_204166_(m.m_122178_(x, t, z)), pal) != NONE) near = true;
        }
        if (!near) return false;
        Palette[] col = new Palette[256];
        int[] top = new int[256];
        boolean any = false;
        for (int i = 0; i < 256; i++) {
            int x = x0 + (i & 15), z = z0 + (i >> 4);
            int t = level.m_6924_(Heightmap.Types.WORLD_SURFACE_WG, x, z) - 1;
            top[i] = t;
            if (t < min) continue;
            Palette p = paletteOf(level.m_204166_(m.m_122178_(x, t, z)), pal);
            if (p != NONE) { col[i] = p; any = true; }
        }
        if (!any) return false;
        boolean changed = false;
        int[] fl = new int[96];
        BlockState[] bars = new BlockState[32];
        int nfl = 0;
        for (int i = 0; i < 256; i++) {
            if (col[i] == null) continue;
            int x = x0 + (i & 15), z = z0 + (i >> 4);
            int bottom = Math.max(min, top[i] - col[i].depth);
            Palette p = col[i];
            int quart = Integer.MIN_VALUE;
            for (int y = top[i]; y >= bottom; y--) {
                if ((y >> 2) != quart) {
                    quart = y >> 2;
                    p = paletteOf(level.m_204166_(m.m_122178_(x, y, z)), pal);
                }
                if (p == NONE) continue;
                BlockState s = level.m_8055_(m.m_122178_(x, y, z));
                if (s.m_60795_()) continue;
                BlockState to = p.swap.get(s.m_60734_());
                if (to != null) {
                    level.m_7731_(m, to, 2);
                    changed = true;
                    // 4.0: remember the fluids swapped in where the palette has a barrier (x, y, z packed)
                    if (p.barrier != null && fluids.containsKey(to.m_60734_())) {
                        if (nfl >= bars.length) { fl = java.util.Arrays.copyOf(fl, fl.length * 2); bars = java.util.Arrays.copyOf(bars, bars.length * 2); }
                        fl[nfl * 3] = x; fl[nfl * 3 + 1] = y; fl[nfl * 3 + 2] = z;
                        bars[nfl++] = p.barrier;
                    }
                }
            }
        }
        // 4.0: a fluid swapped in (the Nether isle's lava) that touches water - the sea round the island, a waterlogged
        // plant - becomes the barrier block (magma: the water over it bubbles), so lava never meets the sea.
        // 4.0.3: only water that stays water. The chunks are swapped one at a time, so the water just over a chunk's edge
        // was often the same lake or river, still waiting for its own chunk's swap: every lava lake and river on a Nether
        // isle got a line of magma along each chunk edge (a grid). Water in a column the island's ground will turn to lava
        // too is not the sea.
        for (int k = 0; k < nfl; k++) {
            int x = fl[k * 3], y = fl[k * 3 + 1], z = fl[k * 3 + 2];
            if (touchesWater(level, m, x, y, z, x0, z0, pal)) level.m_7731_(m.m_122178_(x, y, z), bars[k], 2);
        }
        if (changed) chunks.incrementAndGet();
        return changed;
    }

    /** blocks that are a fluid (a swap to one of these may need a barrier) and blocks that hold water */
    private static final Map<Block, Boolean> fluids = new IdentityHashMap<>();
    private static final Map<Block, Boolean> watery = new IdentityHashMap<>();

    private static boolean touchesWater(WorldGenLevel level, BlockPos.MutableBlockPos m, int x, int y, int z, int x0, int z0, Map<String, Palette> pal) {
        int[][] d = {{1, 0, 0}, {-1, 0, 0}, {0, 0, 1}, {0, 0, -1}, {0, 1, 0}, {0, -1, 0}};
        for (int[] o : d) {
            int nx = x + o[0], ny = y + o[1], nz = z + o[2];
            BlockState s = level.m_8055_(m.m_122178_(nx, ny, nz));
            if (!watery.containsKey(s.m_60734_())) continue;
            // in this chunk every column of the island has been swapped: water left here is the sea
            boolean inside = nx >= x0 && nx < x0 + 16 && nz >= z0 && nz < z0 + 16;
            if (inside || !turnsToFluid(level, m, nx, ny, nz, s, pal)) return true;
        }
        return false;
    }

    /**
     * 4.0.3: whether the block at (x, y, z), in a chunk not swapped yet, will become a fluid there (lava) - the same test
     * the swap makes: the column's top is in a biome with a ground, (x, y, z) is within its depth and its biome's palette
     * turns this block into a fluid.
     */
    static boolean turnsToFluid(WorldGenLevel level, BlockPos.MutableBlockPos m, int x, int y, int z, BlockState s, Map<String, Palette> pal) {
        int t = level.m_6924_(Heightmap.Types.WORLD_SURFACE_WG, x, z) - 1;
        if (t < level.m_141937_() || y > t) return false;
        Palette top = paletteOf(level.m_204166_(m.m_122178_(x, t, z)), pal);
        if (top == NONE || y < t - top.depth) return false;
        Palette p = paletteOf(level.m_204166_(m.m_122178_(x, y, z)), pal);
        if (p == NONE) return false;
        BlockState to = p.swap.get(s.m_60734_());
        return to != null && fluids.containsKey(to.m_60734_());
    }

    private static Palette paletteOf(Holder<Biome> b, Map<String, Palette> pal) {
        if (b == null) return NONE;
        Palette p = byHolder.get(b);
        if (p == null) {
            p = pal.get(idOf(b));
            if (p == null) p = NONE;
            byHolder.put(b, p);
        }
        return p;
    }

    /** a biome's id (as IslandBiomeSource.idOf; here so the ground needs nothing of the biome source: test/ground) */
    static String idOf(Holder<?> h) {
        try {
            Optional<?> k = h.m_203543_();
            if (k.isPresent()) return String.valueOf(((net.minecraft.resources.ResourceKey<?>) k.get()).m_135782_());
        } catch (Throwable t) { }
        return "";
    }

    /** biome id -> its palette, built from IslandBiomes.groundByBiome() with the blocks this game has */
    static Map<String, Palette> palettes() {
        int stamp = IslandBiomes.groundStamp();
        if (stamp == builtFor) return byBiomeId;
        synchronized (IslandGround.class) {
            if (stamp == builtFor) return byBiomeId;
            Map<String, Palette> out = new HashMap<>();
            StringBuilder missing = new StringBuilder();
            for (Map.Entry<String, Map<String, Object>> e : IslandBiomes.groundByBiome().entrySet()) {
                Map<Block, BlockState> swap = new IdentityHashMap<>();
                int depth = 72;
                BlockState barrier = null;
                for (Map.Entry<String, Object> b : e.getValue().entrySet()) {
                    if (b.getKey().equals("depth")) { depth = ((Number) b.getValue()).intValue(); continue; }
                    if (b.getKey().equals("barrier")) { barrier = state(String.valueOf(b.getValue())); if (barrier == null) missing.append(missing.length() == 0 ? "" : ", ").append(b.getValue()); continue; }
                    BlockState from = state(b.getKey()), to = state(String.valueOf(b.getValue()));
                    if (from == null || to == null) {
                        String what = from == null ? b.getKey() : String.valueOf(b.getValue());
                        if (missing.indexOf(what) < 0) missing.append(missing.length() == 0 ? "" : ", ").append(what);
                        continue;
                    }
                    swap.put(from.m_60734_(), to);
                }
                if (!swap.isEmpty()) { Palette pl = new Palette(swap, depth); pl.barrier = barrier; out.put(e.getKey(), pl); }
            }
            if (fluids.isEmpty()) {
                for (String f : new String[]{"minecraft:lava", "alexscaves:acid"}) { BlockState st = state(f); if (st != null) fluids.put(st.m_60734_(), true); }
                for (String f : new String[]{"minecraft:water", "minecraft:bubble_column", "minecraft:kelp", "minecraft:kelp_plant",
                        "minecraft:seagrass", "minecraft:tall_seagrass"}) { BlockState st = state(f); if (st != null) watery.put(st.m_60734_(), true); }
            }
            if (missing.length() > 0) System.out.println("[STODD Core] island ground: not in this pack, left as they are: " + missing);
            missingBlocks = missing.toString();
            byHolder.clear();
            byBiomeId = out;
            builtFor = stamp;
            return out;
        }
    }

    /** "ns:id" or "ns:id[prop=value,...]" as a block state of this game, or null */
    static BlockState state(String spec) {
        try {
            String id = spec.trim(), props = null;
            int b = id.indexOf('[');
            if (b > 0 && id.endsWith("]")) { props = id.substring(b + 1, id.length() - 1); id = id.substring(0, b); }
            ResourceLocation rl = new ResourceLocation(id);
            if (!ForgeRegistries.BLOCKS.containsKey(rl)) return null;
            Block block = ForgeRegistries.BLOCKS.getValue(rl);
            if (block == null) return null;
            BlockState s = block.m_49966_();
            if (props != null) for (String kv : props.split(",")) {
                String[] p = kv.split("=", 2);
                if (p.length < 2) continue;
                Property<?> pr = block.m_49965_().m_61081_(p[0].trim());
                if (pr != null) s = with(s, pr, p[1].trim());
            }
            return s;
        } catch (Throwable t) {
            return null;
        }
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static BlockState with(BlockState s, Property pr, String v) {
        Optional o = pr.m_6215_(v);
        return o.isPresent() ? (BlockState) s.m_61124_(pr, (Comparable) o.get()) : s;
    }
}
