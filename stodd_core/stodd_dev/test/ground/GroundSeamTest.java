import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import stodd.core.gen.IslandBiomes;

/**
 * STODD Core 4.0.3: the Nether isle's lava lakes and rivers have no magma grid. IslandGround swaps a chunk's water for
 * lava when that chunk generates, and lava touching water becomes magma (so it never meets the sea). The water over the
 * chunk's edge was often the same lake, not swapped yet - a line of magma along every chunk edge. Here a 4 x 4 chunk
 * Nether isle (a lake across eight chunk edges, a river out to the sea) is generated chunk by chunk, in many orders:
 * <ul>
 *   <li>every drop of the island's water ends as lava, none as magma, at any chunk edge;</li>
 *   <li>where the river meets the sea there is still a rim of magma, and the sea stays water.</li>
 * </ul>
 * Runs IslandGround.place itself on a stand-in world (the stubs, with a BlockPos that keeps its place: test/ground/stub).
 */
public class GroundSeamTest {
    static int fails = 0, checks = 0;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    static final class B extends Block { final String id; B(String id) { this.id = id; } public String toString() { return id; } }
    static final class S extends BlockState {
        final B b;
        S(B b) { this.b = b; }
        @Override public boolean m_60795_() { return b == AIR; }
        @Override public Block m_60734_() { return b; }
        public String toString() { return b.id; }
    }
    static final B AIR = new B("air"), STONE = new B("stone"), WATER = new B("water"), LAVA = new B("lava"), MAGMA = new B("magma"), RACK = new B("netherrack");
    static final S sAIR = new S(AIR), sSTONE = new S(STONE), sWATER = new S(WATER), sLAVA = new S(LAVA), sMAGMA = new S(MAGMA), sRACK = new S(RACK);

    static final class Key extends ResourceKey<Biome> {
        final String id;
        Key(String id) { this.id = id; }
        @Override public ResourceLocation m_135782_() { return new ResourceLocation(id); }
    }
    static final class H implements Holder<Biome> {
        final Key k;
        H(String id) { k = new Key(id); }
        public Optional<ResourceKey<Biome>> m_203543_() { return Optional.of(k); }
        public Biome m_203334_() { return null; }
    }
    static final H NETHER = new H("minecraft:nether_wastes"), OCEAN = new H("minecraft:ocean");

    // the world: x, z in [0, 64), y in [0, 80). The island: x < 48 (Nether biome), ground to y 63. The sea: x >= 48, its
    // floor at y 50, water to y 63. A lake (y 60 - 63) over x 8-39, z 8-55, a river (z 28-34) from it to the sea.
    static final int W = 64, H = 80, SEA = 48;
    static final class World implements WorldGenLevel {
        final S[] b = new S[W * W * H];
        World() {
            for (int x = 0; x < W; x++) for (int z = 0; z < W; z++) for (int y = 0; y < H; y++) {
                S s = sAIR;
                if (x >= SEA) s = y < 50 ? sSTONE : y <= 63 ? sWATER : sAIR;
                else if (y <= 63) {
                    boolean lake = x >= 8 && x < 40 && z >= 8 && z < 56 && y >= 60;
                    boolean river = x >= 8 && z >= 28 && z <= 34 && y >= 61;
                    s = lake || river ? sWATER : sSTONE;
                }
                b[i(x, y, z)] = s;
            }
        }
        static int i(int x, int y, int z) { return (y * W + z) * W + x; }
        boolean in(int x, int y, int z) { return x >= 0 && x < W && z >= 0 && z < W && y >= 0 && y < H; }
        S at(int x, int y, int z) { return in(x, y, z) ? b[i(x, y, z)] : (x >= SEA ? sWATER : sSTONE); }
        public BlockState m_8055_(BlockPos p) { return at(p.m_123341_(), p.m_123342_(), p.m_123343_()); }
        public boolean m_7731_(BlockPos p, BlockState s, int flags) { if (in(p.m_123341_(), p.m_123342_(), p.m_123343_())) b[i(p.m_123341_(), p.m_123342_(), p.m_123343_())] = (S) s; return true; }
        public int m_6924_(Heightmap.Types t, int x, int z) {
            for (int y = H - 1; y >= 0; y--) if (at(x, y, z) != sAIR) return y + 1;
            return 0;
        }
        public int m_141937_() { return 0; }
        public int m_151558_() { return H; }
        public Holder<Biome> m_204166_(BlockPos p) { return p.m_123341_() >= SEA ? OCEAN : NETHER; }
    }

    @SuppressWarnings("unchecked")
    static void palette() throws Exception {
        Class<?> g = Class.forName("stodd.core.mc.IslandGround");
        Class<?> pc = Class.forName("stodd.core.mc.IslandGround$Palette");
        Constructor<?> k = pc.getDeclaredConstructor(Map.class, int.class);
        k.setAccessible(true);
        Map<Block, BlockState> swap = new IdentityHashMap<>();
        swap.put(WATER, sLAVA);
        swap.put(STONE, sRACK);
        Object nether = k.newInstance(swap, 96);
        Field bar = pc.getDeclaredField("barrier");
        bar.setAccessible(true);
        bar.set(nether, sMAGMA);
        Map<String, Object> pal = new HashMap<>();
        pal.put("minecraft:nether_wastes", nether);
        set(g, "byBiomeId", pal);
        set(g, "builtFor", IslandBiomes.groundStamp());
        ((Map<Object, Object>) get(g, "fluids")).put(LAVA, true);
        ((Map<Object, Object>) get(g, "watery")).put(WATER, true);
        ((Map<Object, Object>) get(g, "byHolder")).clear();
    }
    static void set(Class<?> c, String f, Object v) throws Exception { Field fd = c.getDeclaredField(f); fd.setAccessible(true); fd.set(null, v); }
    static Object get(Class<?> c, String f) throws Exception { Field fd = c.getDeclaredField(f); fd.setAccessible(true); return fd.get(null); }

    public static void main(String[] a) throws Exception {
        palette();
        Method place = Class.forName("stodd.core.mc.IslandGround").getDeclaredMethod("place", WorldGenLevel.class, BlockPos.class);
        place.setAccessible(true);
        Random rnd = new Random(403);
        int orders = 0;
        for (int run = 0; run < 12; run++) {
            World w = new World();
            List<int[]> chunks = new ArrayList<>();
            for (int cx = 0; cx < 4; cx++) for (int cz = 0; cz < 4; cz++) chunks.add(new int[]{cx, cz});
            if (run == 1) Collections.reverse(chunks);
            else if (run > 1) Collections.shuffle(chunks, rnd);
            for (int[] c : chunks) place.invoke(null, w, new BlockPos(c[0] * 16 + 3, 64, c[1] * 16 + 5));
            orders++;
            int water = 0, magmaInland = 0, magmaSeams = 0, rim = 0, lava = 0, seaWater = 0;
            for (int x = 0; x < W; x++) for (int z = 0; z < W; z++) for (int y = 0; y < H; y++) {
                S s = w.at(x, y, z);
                if (x < SEA) {
                    if (s == sWATER) water++;
                    if (s == sLAVA) lava++;
                    if (s == sMAGMA) {
                        boolean bySea = x == SEA - 1;
                        if (bySea) rim++;
                        else { magmaInland++; if (x % 16 == 0 || x % 16 == 15 || z % 16 == 0 || z % 16 == 15) magmaSeams++; }
                    }
                } else if (s == sWATER) seaWater++;
            }
            String o = run == 0 ? "row by row" : run == 1 ? "backwards" : "shuffled #" + (run - 1);
            check(water == 0, o + ": all the island's water is swapped: " + water + " left");
            check(magmaInland == 0, o + ": no magma in the lake or the river (" + magmaSeams + " at chunk edges, " + magmaInland + " in all)");
            check(lava > 32 * 48 * 3, o + ": the lake and river are lava: " + lava);
            check(rim >= 7 * 2, o + ": a rim of magma where the river meets the sea: " + rim);
            check(seaWater == 16 * 64 * 14, o + ": the sea stays water: " + seaWater);
        }
        System.out.println(orders + " orders, " + checks + " checks, " + fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
}
