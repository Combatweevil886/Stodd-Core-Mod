package stodd.core.mc;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.lang.reflect.RecordComponent;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import net.minecraft.core.Holder;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.levelgen.SurfaceRules;

/**
 * STODD Core 4.0.2: the ground of the islands of another dimension's biomes, with TerraBlender in the pack.
 * <p>
 * The overworld's surface rule (data/minecraft/worldgen/noise_settings/overworld.json) gives the Nether's biomes netherrack,
 * nylium, soul soil and basalt, and the End's end stone. But TerraBlender (which every overworld biome mod of the pack
 * runs through) does not apply that rule as it is: it hands each biome first to the rules of the biome's own namespace,
 * and for "minecraft" that is its copy of the vanilla overworld rules - grass and dirt on top. Only what those leave (the
 * stone underneath) reached STODD's rule. So the Nether and End isles were netherrack and end stone under a layer of
 * grass and dirt (in game, 3.12 to 4.0.1).
 * <p>
 * Through TerraBlender's own API, at ServerAboutToStartEvent (IslandBiomeSource.install), before any chunk is made:
 * for the biomes of the island types' lists, STODD's whole surface rule comes first - in TerraBlender's default rules
 * (the "minecraft" namespace; setDefaultSurfaceRules) and in the rules of any mod namespace it holds that has such biomes
 * (biomesoplenty's Nether biomes). Every other biome keeps exactly what it had. TerraBlender keeps the rules it built for
 * a world's settings: if it had built them already, they are cleared so it builds them again with these.
 * <p>
 * STODD's rule is read from the noise settings' own field (its record component), never from surfaceRule(), which
 * TerraBlender answers with its wrapped rules. What TerraBlender had before is remembered once per game, so a second
 * world opened in the same game is not wrapped twice. Any failure leaves TerraBlender as it was and says why.
 * <p>
 * Only the island biomes STODD's rule names itself (its biome conditions: the Nether's, the End's, the Twilight's ...) are
 * put first: an island biome it has nothing of its own for (an Alex's Caves isle, the Aether's) keeps whatever its mod
 * gave TerraBlender. If the rule's biomes cannot be read at all, every island biome is put first, as before. The mixed
 * isles (Riftwar: the Nether's and the End's biomes on one island) need nothing else: their biomes are in the lists too.
 */
public final class IslandBiomeSurface {
    static final String RULE = "net.minecraft.world.level.levelgen.SurfaceRules$RuleSource";
    /** the classes of surface rules and their conditions (records nested in SurfaceRules) */
    static final String RULES = "net.minecraft.world.level.levelgen.SurfaceRules";
    private static Object firstDefault;
    private static final Map<String, Object> firstByNamespace = new HashMap<>();
    private static volatile String status = "not set: no world has been started since the game loaded";

    private IslandBiomeSurface() { }

    /** what install() did, in words (for /stodd test isle, with IslandBiomeSource.status()) */
    public static String status() { return status; }

    /** IslandBiomeSource.install: the biomes of the island types' lists, on the overworld's chunk generator. Never throws. */
    public static String install(Object generator, Collection<ResourceKey<Biome>> biomes) {
        try {
            status = apply(generator, biomes);
        } catch (Throwable t) {
            status = "off: " + t + " - TerraBlender's own rules stay (grass on the Nether and End isles)";
        }
        System.out.println("[STODD Core] island ground rules: " + status);
        return status;
    }

    @SuppressWarnings("unchecked")
    static synchronized String apply(Object generator, Collection<ResourceKey<Biome>> biomes) throws Exception {
        Class<?> mgr;
        try {
            mgr = Class.forName("terrablender.api.SurfaceRuleManager");
        } catch (ClassNotFoundException e) {
            return "not needed (no TerraBlender: the overworld's own surface rule applies as it is)";
        }
        if (biomes == null || biomes.isEmpty()) return "not needed (no island biomes)";
        Object settings = settingsOf(generator);
        if (settings == null) return "off: the overworld's chunk generator has no noise settings";
        Field own = ownRule(settings.getClass());
        if (own == null) return "off: no surface rule in the overworld's noise settings";
        SurfaceRules.RuleSource base = (SurfaceRules.RuleSource) own.get(settings);
        if (base == null) return "off: the overworld's surface rule is empty";
        // only the island biomes STODD's rule has a rule of its own for (all of them if its biomes cannot be read)
        Set<String> named = named(base);
        int left = 0;
        Map<String, List<ResourceKey<Biome>>> byNamespace = new LinkedHashMap<>();
        for (ResourceKey<Biome> k : biomes) {
            String n = namespace(k);
            if (n == null) continue;
            if (!named.isEmpty() && !named.contains(id(k))) { left++; continue; }
            byNamespace.computeIfAbsent(n, x -> new ArrayList<>()).add(k);
        }
        String rest = left == 0 ? "" : "; " + left + " island biome(s) STODD's rule has nothing of its own for keep their mod's";
        if (byNamespace.isEmpty()) return "not needed (STODD's surface rule names none of the island biomes)";
        Class<?> category = Class.forName("terrablender.api.SurfaceRuleManager$RuleCategory");
        Object overworld = constant(category, "OVERWORLD");
        List<String> done = new ArrayList<>();
        // the "minecraft" namespace: TerraBlender's default (vanilla) overworld rules
        List<ResourceKey<Biome>> vanilla = byNamespace.get("minecraft");
        if (vanilla != null) {
            if (firstDefault == null) firstDefault = mgr.getMethod("getDefaultSurfaceRules", category).invoke(null, overworld);
            if (firstDefault == null) return "off: TerraBlender has no default overworld rules";
            mgr.getMethod("setDefaultSurfaceRules", category, SurfaceRules.RuleSource.class)
                .invoke(null, overworld, first(vanilla, base, (SurfaceRules.RuleSource) firstDefault));
            done.add("minecraft (" + vanilla.size() + ")");
        }
        // the namespaces of mods that gave TerraBlender rules of their own
        String others = "";
        Map<String, Object> rules = null;
        try {
            Field f = mgr.getDeclaredField("surfaceRules");
            f.setAccessible(true);
            rules = (Map<String, Object>) ((Map<Object, Object>) f.get(null)).get(overworld);
        } catch (Throwable t) {
            others = "; the mods' own TerraBlender rules could not be read (" + t + ")";
        }
        if (rules != null) for (Map.Entry<String, List<ResourceKey<Biome>>> e : byNamespace.entrySet()) {
            String n = e.getKey();
            if (n.equals("minecraft")) continue;
            Object was = firstByNamespace.containsKey(n) ? firstByNamespace.get(n) : rules.get(n);
            if (was == null) continue;      // no TerraBlender rules for this mod: STODD's rule applies already
            firstByNamespace.put(n, was);
            rules.put(n, first(e.getValue(), base, (SurfaceRules.RuleSource) was));
            done.add(n + " (" + e.getValue().size() + ")");
        }
        int cleared = clearBuilt(settings, own);
        if (done.isEmpty()) return "not needed (TerraBlender has no rules for the island biomes' namespaces)" + rest + others;
        return "on: STODD's surface rule first for the island biomes of " + String.join(", ", done)
            + (cleared > 0 ? "; TerraBlender's rules for this world rebuilt" : "") + rest + others;
    }

    /**
     * The ids of the biomes a surface rule names in its biome conditions: every ResourceKey reachable through the rule's
     * own objects (the records nested in SurfaceRules, and any mod's rule or condition) and the lists in them. Empty if
     * none (or nothing could be read).
     */
    public static Set<String> named(Object rule) {
        Set<String> out = new HashSet<>();
        Map<Object, Boolean> seen = new IdentityHashMap<>();
        ArrayDeque<Object> todo = new ArrayDeque<>();
        todo.add(rule);
        int budget = 500000;
        while (!todo.isEmpty() && budget-- > 0) {
            Object o = todo.poll();
            if (o == null || seen.put(o, Boolean.TRUE) != null) continue;
            if (o instanceof ResourceKey) { String id = id((ResourceKey<?>) o); if (id != null) out.add(id); continue; }
            if (o instanceof Collection) { for (Object x : (Collection<?>) o) if (x != null) todo.add(x); continue; }
            Class<?> cls = o.getClass();
            if (cls.isArray()) { if (!cls.getComponentType().isPrimitive()) for (Object x : (Object[]) o) if (x != null) todo.add(x); continue; }
            // the game's own rules and conditions (records nested in SurfaceRules), and any mod's (they implement its interfaces)
            if (!cls.getName().startsWith(RULES) && !(o instanceof SurfaceRules.RuleSource) && !(o instanceof SurfaceRules.ConditionSource)) continue;
            for (Class<?> c = cls; c != null && c != Object.class; c = c.getSuperclass()) {
                for (Field f : c.getDeclaredFields()) {
                    if (Modifier.isStatic(f.getModifiers()) || f.getType().isPrimitive()) continue;
                    try {
                        f.setAccessible(true);
                        Object v = f.get(o);
                        if (v != null) todo.add(v);
                    } catch (Throwable t) { }
                }
            }
        }
        return out;
    }

    static String id(ResourceKey<?> k) {
        try {
            Object l = k.m_135782_();
            return l == null ? null : String.valueOf(l);
        } catch (Throwable t) {
            return null;
        }
    }

    /** for these biomes STODD's surface rule, else what was there before */
    static SurfaceRules.RuleSource first(List<ResourceKey<Biome>> keys, SurfaceRules.RuleSource stodd, SurfaceRules.RuleSource before) {
        ResourceKey<?>[] arr = keys.toArray(new ResourceKey<?>[0]);
        return SurfaceRules.m_198272_(SurfaceRules.m_189394_(SurfaceRules.m_189416_(arr), stodd), before);
    }

    /** the NoiseGeneratorSettings behind the chunk generator's settings holder (a NoiseBasedChunkGenerator's), or null */
    static Object settingsOf(Object generator) {
        if (generator == null) return null;
        for (Class<?> c = generator.getClass(); c != null && c != Object.class; c = c.getSuperclass()) {
            for (Field f : c.getDeclaredFields()) {
                if (Modifier.isStatic(f.getModifiers()) || !Holder.class.isAssignableFrom(f.getType())) continue;
                try {
                    f.setAccessible(true);
                    Object h = f.get(generator);
                    if (!(h instanceof Holder)) continue;
                    Object v = ((Holder<?>) h).m_203334_();
                    if (v != null && ownRule(v.getClass()) != null) return v;
                } catch (Throwable t) { }
            }
        }
        return null;
    }

    /** the field of the settings' own surface rule: its record component of that type (else its one final field of it) */
    static Field ownRule(Class<?> cls) {
        try {
            RecordComponent[] rc = cls.getRecordComponents();
            if (rc != null) {
                for (RecordComponent r : rc) {
                    if (!r.getType().getName().equals(RULE)) continue;
                    Field f = cls.getDeclaredField(r.getName());
                    f.setAccessible(true);
                    return f;
                }
                return null;
            }
            for (Field f : cls.getDeclaredFields()) {
                if (Modifier.isStatic(f.getModifiers()) || !Modifier.isFinal(f.getModifiers()) || !f.getType().getName().equals(RULE)) continue;
                f.setAccessible(true);
                return f;
            }
        } catch (Throwable t) { }
        return null;
    }

    /**
     * TerraBlender's rules built for these settings (the field its MixinNoiseGeneratorSettings adds, by its name - no other
     * mod's field is touched), cleared so they are built again with these; how many
     */
    static int clearBuilt(Object settings, Field own) {
        int n = 0;
        for (Field f : settings.getClass().getDeclaredFields()) {
            if (f.equals(own) || Modifier.isStatic(f.getModifiers()) || Modifier.isFinal(f.getModifiers()) || !f.getType().getName().equals(RULE)) continue;
            if (!f.getName().startsWith("namespacedSurfaceRuleSource")) continue;
            try {
                f.setAccessible(true);
                if (f.get(settings) != null) { f.set(settings, null); n++; }
            } catch (Throwable t) { }
        }
        return n;
    }

    static String namespace(ResourceKey<?> k) {
        try {
            String id = String.valueOf(k.m_135782_());
            int i = id.indexOf(':');
            return i < 0 ? "minecraft" : id.substring(0, i);
        } catch (Throwable t) {
            return null;
        }
    }

    static Object constant(Class<?> enumClass, String name) {
        for (Object c : enumClass.getEnumConstants()) if (((Enum<?>) c).name().equals(name)) return c;
        throw new IllegalStateException(enumClass.getName() + "." + name + " not found");
    }
}
