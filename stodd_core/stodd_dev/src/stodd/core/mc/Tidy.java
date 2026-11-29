package stodd.core.mc;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;

import net.minecraft.core.BlockPos;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraftforge.registries.ForgeRegistries;
import stodd.core.StoddCore;
import stodd.core.config.StoddConfig;
import stodd.core.gen.Smooth;

/**
 * STODD CORE 3.9.2: tidies the ground round STODD's structures (the rules: {@link Smooth}).
 *
 * <ul>
 *   <li>{@link #afterGround}: called at the end of {@code CellGroundPiece.postProcess} (patched in by Patch392): round a
 *       city block (the whole 48 x 48 cell at street level) and round a landmark's footprint (dressed and sky islands).</li>
 *   <li>{@link #afterGuardian}: the same at the end of {@code GuardianPiece.postProcess} (a Road Poneglyph temple's yard).</li>
 *   <li>{@link #area}: for the structures the scripts build (Poneglyphs, waystone plazas, temples built late).</li>
 * </ul>
 * Settings: [tidy] in config/stodd/world.toml. Only chunks generated from now on are tidied by the world generator.
 * Written against stubs (stodd_dev/stubs) with the SRG names the jar's own classes already use; any failure switches it
 * off for the session with one line in the log, so world generation never breaks because of it.
 */
public final class Tidy {
    private Tidy() { }

    static volatile boolean off;
    public static final AtomicLong COLUMNS = new AtomicLong(), LEAVES = new AtomicLong(), CALLS = new AtomicLong();

    // ------------------------------------------------------------------ settings
    static boolean on() {
        try { return StoddConfig.get() == null || StoddConfig.get().bool("tidy.enabled", true); } catch (Throwable t) { return true; }
    }
    static int margin(String key, int d) {
        try { return StoddConfig.get() == null ? d : Math.max(0, Math.min(15, StoddConfig.get().integer("tidy." + key, d))); } catch (Throwable t) { return d; }
    }
    static boolean leavesOn() {
        try { return StoddConfig.get() == null || StoddConfig.get().bool("tidy.leaves", true); } catch (Throwable t) { return true; }
    }

    // ------------------------------------------------------------------ what a block is
    static final Map<BlockState, Byte> KIND = new ConcurrentHashMap<>();
    static final Set<String> NATURAL = ConcurrentHashMap.newKeySet();
    /** built by players or structures: never cut or filled round */
    static final Pattern BUILT = Pattern.compile("planks|bricks?$|brick_|_slab$|_stairs$|_wall$|fence|door|glass|wool$|(?<!moss)_carpet$|concrete|"
            + "polished|chiseled|cut_|smooth_(stone|sandstone|red_sandstone|quartz)|_tiles$|pillar|_bars$|chain$|lantern|torch$|_bed$|"
            + "bookshelf|chest|barrel|furnace|crafting|anvil|bell$|hay_block|dirt_path|farmland|rail$|scaffolding|sign$|banner|campfire|"
            + "^minecraft:cobblestone$|obsidian|bedrock|quartz|purpur|prismarine|glazed|waystone|^stodd:|ladder|button|pressure_plate|lever|"
            + "flower_pot|cauldron|beacon|spawner|lamp|end_rod|shulker|loom|smoker|stonecutter|grindstone|composter|lectern|jukebox|"
            + "note_block|^minecraft:target$|(iron|gold|diamond|emerald|lapis|redstone|netherite|copper|coal|raw_[a-z]+|honey|slime)_block$|"
            + "mosaic|casing|_pane$|_bricks|shingle|tile|plate$|^create:|^securitycraft:|^domum_ornamentum:|^chipped:|^refurbished_furniture:");
    /** plants, snow layers, mushrooms, vines... (what stands on the ground and goes with it) */
    static final Pattern PLANT = Pattern.compile("grass|fern|flower|tulip|orchid|allium|bluet|daisy|poppy|dandelion|lily|lilac|rose_bush|peony|"
            + "sunflower|vine|sapling|bush|mushroom|moss_carpet|:snow$|bamboo|azalea|roots|sprouts|dripleaf|petals|sugar_cane|cactus|"
            + "pumpkin$|melon$|lichen|kelp|cocoa|bee_nest|propagule|spore_blossom|berry|wart$|fungus|weeping|twisting|shroomlight|pitcher|"
            + "tall_|reeds|cattail|clover|leaf_litter|pinecone|dead_|_bud$|frogspawn");
    /** natural ground of other mods (vanilla's is the tag #minecraft:sculk_replaceable) */
    static final Pattern GROUND_ID = Pattern.compile("^minecraft:(snow_block|powder_snow|mossy_cobblestone|magma_block|blackstone|basalt|"
            + "packed_mud|mud|amethyst_block|ice|packed_ice|blue_ice|coarse_dirt|moss_block|clay|gravel)$|"
            + "[:_](dirt|soil|sand|stone|gravel|clay|grass_block|podzol|mycelium|mud|silt|loam|peat|ash|slate|shale|chalk|marble|"
            + "limestone|gneiss|basalt|rock|granite|diorite|andesite|tuff|calcite|permafrost|regolith|loess)$|_ore$");

    static byte kind(BlockState s) {
        Byte c = KIND.get(s);
        if (c != null) return c;
        byte k = classify(s);
        KIND.put(s, k);
        return k;
    }

    static byte classify(BlockState s) {
        if (s.m_60795_()) return Smooth.AIR;
        if (Blocks2.matches(s, "#minecraft:leaves")) return Smooth.LEAF;
        if (Blocks2.matches(s, "#minecraft:logs")) return Smooth.LOG;
        if (!s.m_60819_().m_76178_()) return Smooth.FLUID;
        String id = String.valueOf(ForgeRegistries.BLOCKS.getKey(s.m_60734_()));
        if (NATURAL.contains(id)) return Smooth.GROUND;
        if (Blocks2.matches(s, "#minecraft:sculk_replaceable")) return Smooth.GROUND;
        if (BUILT.matcher(id).find()) return Smooth.BUILT;
        if (Blocks2.matches(s, "#minecraft:replaceable") || Blocks2.matches(s, "#minecraft:replaceable_by_trees")
                || Blocks2.matches(s, "#minecraft:flowers") || Blocks2.matches(s, "#minecraft:saplings")) return Smooth.VEG;
        if (PLANT.matcher(id).find()) return Smooth.VEG;
        if (GROUND_ID.matcher(id).find()) return Smooth.GROUND;
        return Smooth.BUILT;
    }

    /** a dressed island's paint (grass -> calcite, ...): its blocks are that island's ground */
    static void naturalFromPaint(java.util.List<String[]> paint) {
        if (paint == null) return;
        boolean added = false;
        for (String[] p : paint) {
            if (p == null || p.length < 2 || p[1] == null) continue;
            String id = p[1].trim();
            int b = id.indexOf('[');
            if (b >= 0) id = id.substring(0, b);
            if (id.isEmpty() || id.startsWith("#") || id.endsWith(":air") || id.contains("leaves")) continue;
            if (id.indexOf(':') < 0) id = "minecraft:" + id;
            if (NATURAL.add(id)) added = true;
        }
        if (added) KIND.clear();
    }

    // ------------------------------------------------------------------ the world, for Smooth
    static final class View implements Smooth.World {
        final WorldGenLevel lv;
        final boolean all;
        final int cx, cz, rx0, rz0, rx1, rz1, minY, maxY;
        final BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
        final BlockState air = Blocks.f_50016_.m_49966_();

        /** world generation: this chunk owns its columns; the chunks round it can be read and written */
        View(WorldGenLevel lv, BoundingBox chunk) {
            this.lv = lv;
            this.all = false;
            this.cx = chunk.m_162395_() >> 4;
            this.cz = chunk.m_162398_() >> 4;
            this.rx0 = chunk.m_162395_() - 16; this.rx1 = chunk.m_162399_() + 16;
            this.rz0 = chunk.m_162398_() - 16; this.rz1 = chunk.m_162401_() + 16;
            this.minY = lv.m_141937_();
            this.maxY = lv.m_151558_() - 1;
        }

        /** a loaded world (the scripts): every column */
        View(WorldGenLevel lv) {
            this.lv = lv;
            this.all = true;
            this.cx = this.cz = 0;
            this.rx0 = this.rz0 = Integer.MIN_VALUE; this.rx1 = this.rz1 = Integer.MAX_VALUE;
            this.minY = lv.m_141937_();
            this.maxY = lv.m_151558_() - 1;
        }

        public int minY() { return minY; }
        public int maxY() { return maxY; }
        public int top(int x, int z) { return lv.m_6924_(Heightmap.Types.WORLD_SURFACE, x, z) - 1; }
        BlockState at(int x, int y, int z) { return lv.m_8055_(p.m_122178_(x, y, z)); }
        public byte kind(int x, int y, int z) { return Tidy.kind(at(x, y, z)); }
        public Object state(int x, int y, int z) { return at(x, y, z); }
        public void put(int x, int y, int z, Object s) { lv.m_7731_(p.m_122178_(x, y, z), s == null ? air : (BlockState) s, 2); }
        public Object under(int x, int y, int z) {
            BlockState below = at(x, y - 1, z);
            return Tidy.kind(below) == Smooth.GROUND ? below : at(x, y, z);
        }
        public boolean readable(int x, int z) { return all || (x >= rx0 && x <= rx1 && z >= rz0 && z <= rz1); }
        public boolean owns(int qx, int qz) { return all || ((qx >> 4) == cx && (qz >> 4) == cz); }
    }

    static void tidy(Smooth.World w, int x0, int z0, int x1, int z1, int e, int m) {
        CALLS.incrementAndGet();
        if (m <= 0) return;
        COLUMNS.addAndGet(Smooth.edges(w, x0, z0, x1, z1, e, m));
        if (leavesOn()) LEAVES.addAndGet(Smooth.leaves(w, x0, z0, x1, z1, m + 5, e - 16, e + 48));
    }

    static void failed(Throwable t) {
        if (off) return;
        off = true;
        try { StoddCore.LOG.warn("[STODD Core] tidying the ground round structures failed and is off until the next start: {}", String.valueOf(t)); }
        catch (Throwable ignored) { System.err.println("[STODD Core] tidying the ground round structures failed: " + t); }
    }

    // ------------------------------------------------------------------ entry points
    /** end of CellGroundPiece.postProcess (Patch392) */
    public static void afterGround(CellGroundPiece g, WorldGenLevel lv, BoundingBox chunk) {
        if (off || g == null || lv == null || chunk == null || !on()) return;
        try {
            View w = null;
            if (g.mode == CellGroundPiece.CITY && g.size > 0) {
                w = new View(lv, chunk);
                tidy(w, g.x0, g.z0, g.x0 + g.size - 1, g.z0 + g.size - 1, g.street, margin("cityMargin", 10));
            }
            if (g.fw > 0 && g.fd > 0) {
                naturalFromPaint(g.paint);
                if (w == null) w = new View(lv, chunk);
                tidy(w, g.fx, g.fz, g.fx + g.fw - 1, g.fz + g.fd - 1, g.my0 - 1, margin("landmarkMargin", 8));
            }
        } catch (Throwable t) { failed(t); }
    }

    /** end of GuardianPiece.postProcess (Patch392): the yard of a Road Poneglyph's temple or shrine */
    public static void afterGuardian(GuardianPiece g, WorldGenLevel lv, BoundingBox chunk) {
        if (off || g == null || lv == null || chunk == null || !on()) return;
        try {
            if (g.area > 0) tidy(new View(lv, chunk), g.ax, g.az, g.ax + g.area - 1, g.az + g.area - 1, g.foot, margin("templeMargin", 10));
        } catch (Throwable t) { failed(t); }
    }

    /**
     * For the scripts: tidies round [x0, x1] x [z0, z1] (its ground top about y) in a loaded world, over margin blocks.
     * Returns the columns changed plus the leaves removed (-1 if tidying is off). The chunks must be loaded.
     */
    public static int area(WorldGenLevel lv, int x0, int z0, int x1, int z1, int y, int margin) {
        if (off || lv == null || !on()) return -1;
        try {
            long c0 = COLUMNS.get(), l0 = LEAVES.get();
            tidy(new View(lv), Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y, Math.max(0, Math.min(15, margin)));
            return (int) (COLUMNS.get() - c0 + LEAVES.get() - l0);
        } catch (Throwable t) { failed(t); return -1; }
    }

    /** for /stodd tidy */
    public static String stats() {
        return (off ? "OFF (failed - see the log)" : (on() ? "on" : "switched off (tidy.enabled)")) + ": " + CALLS.get() + " structure parts, "
                + COLUMNS.get() + " columns smoothed, " + LEAVES.get() + " floating leaves removed since the start";
    }
}
