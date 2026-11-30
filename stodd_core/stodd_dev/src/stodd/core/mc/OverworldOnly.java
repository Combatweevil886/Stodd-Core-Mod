package stodd.core.mc;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.Collections;
import java.util.Map;
import java.util.WeakHashMap;

/**
 * STODD Core 3.12: STODD's cell-grid structures (waystones, Poneglyphs, cities, the road guardians, the sky and sunken
 * islands' pieces) belong to the overworld. Until 3.12 their biome tag (#stodd:has_structure/cells) kept them there; the
 * Nether and Ender isles put the Nether's and the End's biomes into that tag, so CellGridPlacement.isStructureChunk now
 * asks here first (Patch396) and says no for any other dimension.
 *   The overworld is told apart by its biome source (IslandBiomeSource remembers it at server start, swapped or not). If
 *   that never happened, by its noise router: only STODD's overworld has the sky-island density (Worlds.skyField).
 * Pure reflection on the structure state (no Minecraft names); any failure answers yes, as before 3.12.
 */
public final class OverworldOnly {
    private OverworldOnly() { }

    private static volatile Object overworld;
    private static volatile Field sourceField, stateField;
    private static final Map<Object, Boolean> BY_STATE = Collections.synchronizedMap(new WeakHashMap<>());

    /** The overworld chunk generator's biome source, as it will be used (called at ServerAboutToStartEvent). */
    public static void remember(Object source) {
        overworld = source;
        BY_STATE.clear();
    }

    /** May a STODD cell structure start in the dimension of this ChunkGeneratorStructureState? */
    public static boolean allowed(Object state) {
        if (state == null) return true;
        try {
            Boolean b = BY_STATE.get(state);
            if (b != null) return b;
            b = decide(state);
            BY_STATE.put(state, b);
            return b;
        } catch (Throwable t) {
            return true;
        }
    }

    static boolean decide(Object state) throws Exception {
        Object ow = overworld;
        if (ow != null) {
            Field f = field(state, "net.minecraft.world.level.biome.BiomeSource", true);
            if (f != null) return f.get(state) == ow;
        }
        Field r = field(state, "net.minecraft.world.level.levelgen.RandomState", false);
        if (r == null) return true;
        Object rs = r.get(state);
        if (rs == null) return true;
        Method m = Class.forName("stodd.core.mc.Worlds").getMethod("skyField", rs.getClass());
        return m.invoke(null, rs) != null;
    }

    static Field field(Object o, String type, boolean source) {
        Field f = source ? sourceField : stateField;
        if (f != null && f.getDeclaringClass().isInstance(o)) return f;
        for (Class<?> k = o.getClass(); k != null; k = k.getSuperclass())
            for (Field x : k.getDeclaredFields())
                if (x.getType().getName().equals(type)) {
                    x.setAccessible(true);
                    if (source) sourceField = x; else stateField = x;
                    return x;
                }
        return null;
    }
}
