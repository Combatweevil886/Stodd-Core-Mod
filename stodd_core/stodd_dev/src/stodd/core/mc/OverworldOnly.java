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
 *   3.12.1: a dimension is the overworld if its noise router has STODD's sky-island density (Worlds.skyField) OR its
 *   biome source is the one IslandBiomeSource remembered at server start. 3.12 asked only the biome source when there was
 *   one, so a mod that rebuilt the overworld's generator after the server-start event left the overworld with no STODD
 *   cell structures at all (no cloud seas, no bubble domes, no waystones, no cities). Each decision is logged once.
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
        boolean sky = false, same = false, knowSource = false;
        Field r = field(state, "net.minecraft.world.level.levelgen.RandomState", false);
        Object rs = r == null ? null : r.get(state);
        if (rs != null) {
            try {
                Method m = Class.forName("stodd.core.mc.Worlds").getMethod("skyField", rs.getClass());
                sky = m.invoke(null, rs) != null;
            } catch (Throwable t) {
                sky = false;
            }
        }
        if (ow != null) {
            Field f = field(state, "net.minecraft.world.level.biome.BiomeSource", true);
            if (f != null) { knowSource = true; same = f.get(state) == ow; }
        }
        // the overworld by either sign; with neither sign known at all (no router, no source), yes as before
        boolean yes = sky || same || (rs == null && !knowSource);
        String src = "?";
        try {
            Field f = field(state, "net.minecraft.world.level.biome.BiomeSource", true);
            Object b = f == null ? null : f.get(state);
            src = b == null ? "none" : b.getClass().getName();
        } catch (Throwable t) { }
        System.out.println("[STODD Core] cell structures (waystones, cloud seas, bubble domes, cities, guardians): "
            + (yes ? "ON" : "off") + " for a dimension with " + src + " (sky-island density " + (sky ? "found" : "not found")
            + ", " + (ow == null ? "no overworld source remembered" : same ? "the remembered overworld source" : "not the remembered overworld source") + ")");
        return yes;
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
