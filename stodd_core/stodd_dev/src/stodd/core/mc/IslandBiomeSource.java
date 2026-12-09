package stodd.core.mc;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.lang.reflect.RecordComponent;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import com.mojang.serialization.Codec;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.BiomeGenerationSettings;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.biome.Climate;
import net.minecraft.world.level.biome.FeatureSorter;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.dimension.LevelStem;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.server.ServerAboutToStartEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.registries.DeferredRegister;
import stodd.core.gen.IslandBiomes;
import stodd.core.gen.IslandClimates;
import stodd.core.gen.SkyField;

/**
 * STODD Core 3.12: the overworld's biomes, with whole islands of chosen biomes - the Nether's and the End's too
 * (IslandBiomes). It wraps the overworld's own biome source (vanilla multi-noise with every TerraBlender biome mod) and
 * answers with it everywhere but on the land of an island whose type has a "biomes" list.
 * <p>
 * How it gets in, at ServerAboutToStartEvent (before any level is made):
 * <ol>
 *   <li>TerraBlender is initialised for the overworld first, by its own public LevelUtils.initializeBiomes (it only
 *       initialises a multi-noise source; it does nothing the second time);</li>
 *   <li>the biomes of the lists are looked up in the biome registry; the chunk generator's features-per-step are built
 *       for its biomes plus these (a mod whose features cannot be ordered with the overworld's is left out, and said);</li>
 *   <li>the overworld chunk generator's biome source and features-per-step are swapped for these.</li>
 * </ol>
 * 3.14: a biome brought in from another dimension may list the overworld's own features in another order (the Twilight
 * Forest's forests do), and one order must fit every biome. A chunk places its features in that one order, asking a biome
 * only whether it has each, so the brought-in biomes' lists are first sorted to agree with the overworld's (their own
 * features after, in their own order) and the chunk generator is handed those sorted settings: the same features, the
 * same biomes, and an order that fits. Blueprint's later re-sorting (its ModdedBiomeSource) asks the generator too, so it
 * sees them as well. Only when that still fails is a mod's group of biomes left out, as before.
 * <p>
 * Anything failing leaves the overworld exactly as it was (the island types then keep their "climate"). Saved worlds:
 * the wrapper is written into level.dat as {"type": "stodd_core:islands", "base": ...} and read back as the base alone,
 * which this then wraps again.
 */
public final class IslandBiomeSource extends BiomeSource {
    public static final Codec<BiomeSource> CODEC = BiomeSource.f_47888_.fieldOf("base")
        .<BiomeSource>xmap(b -> b, s -> s instanceof IslandBiomeSource ? ((IslandBiomeSource) s).base : s).codec();
    static volatile boolean registered;
    private static volatile boolean warned;
    /** 3.14.2: what install() did, in words, for /stodd test isle (the same as the log lines) */
    private static volatile String status = "not installed: no world has been started since the game loaded";

    /** 3.14.2: what the island biome layer did when this world started (on, with which types; or why it is off) */
    public static String status() { return registered ? status : "off: the biome source was never registered (see the log for [STODD Core] island biomes)"; }

    /** 3.14.2: whether a biome source is this one (the overworld's, when the layer is on) */
    public static boolean isIslandSource(Object source) { return source instanceof IslandBiomeSource; }

    final BiomeSource base;
    final long seed;
    /** island type id -> its biomes (repeats = weight) */
    final Map<String, Holder<Biome>[]> lists;
    final List<Holder<Biome>> extra;
    private final Map<Object, Boolean> keepBase = new ConcurrentHashMap<>();
    private final Map<Long, Object> column = new ConcurrentHashMap<>();
    private static final Object NONE = new Object();
    private volatile Object lastSampler;
    private volatile SkyField lastField;

    IslandBiomeSource(BiomeSource base, long seed, Map<String, Holder<Biome>[]> lists, List<Holder<Biome>> extra) {
        this.base = base;
        this.seed = seed;
        this.lists = lists;
        this.extra = extra;
    }

    @Override protected Codec<? extends BiomeSource> m_5820_() { return CODEC; }

    @Override protected Stream<Holder<Biome>> m_274359_() {
        Set<Holder<Biome>> all = new LinkedHashSet<>(base.m_207840_());
        all.addAll(extra);
        return all.stream();
    }

    @Override public Holder<Biome> m_203407_(int qx, int qy, int qz, Climate.Sampler sampler) {
        Holder<Biome> b = base.m_203407_(qx, qy, qz, sampler);
        try {
            long key = ((long) qx << 32) ^ (qz & 0xffffffffL);
            Object c = column.get(key);
            if (c == null) {
                c = NONE;
                SkyField f = field(sampler);
                String type = f == null ? null : IslandBiomes.typeAt(f, qx << 2, qz << 2);
                Holder<Biome>[] list = type == null ? null : lists.get(type);
                if (list != null && list.length > 0) c = list[IslandBiomes.pick(seed, qx << 2, qz << 2, list.length)];
                if (column.size() > 400000) column.clear();
                column.put(key, c);
            }
            if (c == NONE || keep(b)) return b;
            @SuppressWarnings("unchecked") Holder<Biome> h = (Holder<Biome>) c;
            return h;
        } catch (Throwable t) {
            if (!warned) { warned = true; System.err.println("[STODD Core] island biomes: " + t + " - the overworld's own biomes are used"); }
            return b;
        }
    }

    /** The sea (round the island, under a floating one) stays as the overworld has it. */
    private boolean keep(Holder<Biome> b) {
        Boolean k = keepBase.get(b);
        if (k == null) {
            String id = idOf(b);
            k = id.contains("ocean") || id.contains("_sea") || id.endsWith(":reef") || id.contains("rocky_reef") || id.contains("deeps");
            keepBase.put(b, k);
        }
        return k;
    }

    static String idOf(Holder<?> h) {
        try {
            Optional<?> k = h.m_203543_();
            if (k.isPresent()) return String.valueOf(((ResourceKey<?>) k.get()).m_135782_());
        } catch (Throwable t) { }
        return "";
    }

    /** The world's sky field: the continents of the climate sampler are a SkyDensity; else the one IslandClimates knows. */
    private SkyField field(Climate.Sampler s) {
        if (s == lastSampler && lastField != null) return lastField;
        SkyField f = null;
        try {
            RecordComponent[] rc = s.getClass().getRecordComponents();
            if (rc != null) for (RecordComponent r : rc) {
                Object v = r.getAccessor().invoke(s);
                // SkyDensity by name (its Minecraft supertypes are not in the stubs this is compiled against)
                if (v != null && v.getClass().getName().equals("stodd.core.mc.SkyDensity")) {
                    Object o = v.getClass().getMethod("field").invoke(v);
                    if (o instanceof SkyField) { f = (SkyField) o; break; }
                }
            }
        } catch (Throwable t) { }
        if (f == null) f = IslandClimates.onlyField();
        if (f != null) { lastField = f; lastSampler = s; }
        return f;
    }

    // ------------------------------------------------------------------ registration (IslandBiomesHook)

    public static void register(IEventBus modBus) {
        DeferredRegister<Codec<? extends BiomeSource>> reg = DeferredRegister.create(Registries.f_256826_, "stodd_core");
        reg.register("islands", () -> CODEC);
        reg.register(modBus);
        MinecraftForge.EVENT_BUS.addListener(EventPriority.HIGH, false, ServerAboutToStartEvent.class, IslandBiomeSource::onServerAboutToStart);
        registered = true;
    }

    static void onServerAboutToStart(ServerAboutToStartEvent event) {
        // 4.0.3: this world's route style (woven in a new world, straight in an older one), before any route is made
        try {
            RouteStyle.decide(event.getServer());
        } catch (Throwable t) {
            System.err.println("[STODD Core] routes: style not decided (" + t + ")");
        }
        try {
            install(event.getServer());
        } catch (Throwable t) {
            status = "off: not installed (" + t + ")";
            System.err.println("[STODD Core] island biomes: not installed (" + t + "); the Nether and End islands keep their climates");
        }
        // whatever happened above: STODD's cell structures stay in this overworld (OverworldOnly, Patch396)
        try {
            OverworldOnly.remember(overworldGenerator(event.getServer()).m_62218_());
        } catch (Throwable t) {
            OverworldOnly.remember(null);
        }
    }

    static ChunkGenerator overworldGenerator(MinecraftServer server) {
        Registry<LevelStem> stems = server.m_206579_().m_175515_(Registries.f_256862_);
        for (Map.Entry<ResourceKey<LevelStem>, LevelStem> e : stems.m_6579_())
            if (String.valueOf(e.getKey().m_135782_()).equals("minecraft:overworld")) return e.getValue().f_63976_();
        return null;
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    static void install(MinecraftServer server) throws Exception {
        Map<String, List<String>> wanted = IslandBiomes.lists();
        if (!registered) { status = "off: the biome source was never registered"; return; }
        if (wanted.isEmpty()) { status = "off: no island type has a biomes list"; return; }
        RegistryAccess ra = server.m_206579_();
        long seed = server.m_129910_().m_246337_().m_245499_();
        Registry<LevelStem> stems = ra.m_175515_(Registries.f_256862_);
        LevelStem stem = null;
        ResourceKey stemKey = null;
        for (Map.Entry<ResourceKey<LevelStem>, LevelStem> e : stems.m_6579_())
            if (String.valueOf(e.getKey().m_135782_()).equals("minecraft:overworld")) { stem = e.getValue(); stemKey = e.getKey(); }
        if (stem == null) { status = "off: this world has no overworld"; return; }
        ChunkGenerator gen = stem.f_63976_();
        BiomeSource base = gen.m_62218_();
        if (base instanceof IslandBiomeSource) { status = "on (already in place)"; return; }
        // 1. TerraBlender first (it only knows multi-noise sources; once is enough - it ignores a second call)
        try {
            Class<?> lu = Class.forName("terrablender.util.LevelUtils");
            Method init = null;
            for (Method m : lu.getMethods()) if (m.getName().equals("initializeBiomes") && m.getParameterCount() == 5) init = m;
            if (init != null) init.invoke(null, ra, stem.f_63975_(), stemKey, gen, seed);
        } catch (ClassNotFoundException e) {
            // no TerraBlender: nothing to do
        }
        // 2. the biomes of the lists, from the registry
        Registry<Biome> biomes = ra.m_175515_(Registries.f_256952_);
        Map<String, ResourceKey<Biome>> byId = new HashMap<>();
        for (Map.Entry<ResourceKey<Biome>, Biome> e : biomes.m_6579_()) byId.put(String.valueOf(e.getKey().m_135782_()), e.getKey());
        Set<Holder<Biome>> known = base.m_207840_();
        Map<String, List<Holder<Biome>>> found = new LinkedHashMap<>();
        Map<String, Holder<Biome>> extraById = new LinkedHashMap<>();
        List<String> missing = new ArrayList<>();
        for (Map.Entry<String, List<String>> e : wanted.entrySet()) {
            List<Holder<Biome>> hs = new ArrayList<>();
            for (String id : e.getValue()) {
                ResourceKey<Biome> k = byId.get(id);
                if (k == null) { if (!missing.contains(id)) missing.add(id); continue; }
                Holder<Biome> h = biomes.m_246971_(k);
                hs.add(h);
                if (!known.contains(h)) extraById.put(id, h);
            }
            found.put(e.getKey(), hs);
        }
        if (!missing.isEmpty()) System.out.println("[STODD Core] island biomes: not in this pack, left out: " + missing);
        // 3. features per step for every biome the overworld can now have; a mod whose features will not order is dropped
        Field fGen = null, fSteps = null, fSource = null;
        for (Field f : ChunkGenerator.class.getDeclaredFields()) {
            if (Modifier.isStatic(f.getModifiers())) continue;
            if (f.getType() == Function.class) fGen = f;
            else if (f.getType() == Supplier.class) fSteps = f;
            else if (f.getType() == BiomeSource.class) fSource = f;
        }
        if (fGen == null || fSteps == null || fSource == null) throw new IllegalStateException("ChunkGenerator fields not found");
        fGen.setAccessible(true);
        fSteps.setAccessible(true);
        fSource.setAccessible(true);
        Function<Holder<Biome>, BiomeGenerationSettings> original = (Function<Holder<Biome>, BiomeGenerationSettings>) fGen.get(gen);
        // 3.14: the brought-in biomes' features in the overworld's order (see above)
        Map<Holder<Biome>, BiomeGenerationSettings> sortedSettings = agree(new ArrayList<>(known), extraById.values(), original);
        Function<Holder<Biome>, BiomeGenerationSettings> settings = sortedSettings.isEmpty() ? original : h -> {
            BiomeGenerationSettings g = sortedSettings.get(h);
            return g != null ? g : original.apply(h);
        };
        Map<String, List<String>> groups = new LinkedHashMap<>();
        for (String id : extraById.keySet()) groups.computeIfAbsent(id.substring(0, Math.max(0, id.indexOf(':'))), k -> new ArrayList<>()).add(id);
        List<String> dropped = new ArrayList<>();
        List<?> steps = null;
        Throwable last = null;
        for (int round = 0; round <= groups.size() && steps == null; round++) {
            List<Holder<Biome>> all = new ArrayList<>(known);
            for (Map.Entry<String, Holder<Biome>> e : extraById.entrySet()) if (!dropped.contains(ns(e.getKey()))) all.add(e.getValue());
            try {
                steps = FeatureSorter.m_220603_(all, b -> (List<?>) settings.apply(b).m_47818_(), true);
            } catch (Throwable t) {
                last = t;
                // drop the group that alone makes it work, else the biggest one left
                String pick = null;
                for (String g : groups.keySet()) {
                    if (dropped.contains(g)) continue;
                    List<Holder<Biome>> trial = new ArrayList<>(known);
                    for (Map.Entry<String, Holder<Biome>> e : extraById.entrySet()) {
                        String n = ns(e.getKey());
                        if (!dropped.contains(n) && !n.equals(g)) trial.add(e.getValue());
                    }
                    try { FeatureSorter.m_220603_(trial, b -> (List<?>) settings.apply(b).m_47818_(), true); pick = g; break; } catch (Throwable t2) { }
                }
                if (pick == null) for (String g : groups.keySet()) if (!dropped.contains(g) && (pick == null || groups.get(g).size() > groups.get(pick).size())) pick = g;
                if (pick == null) break;
                dropped.add(pick);
            }
        }
        if (steps == null) throw new IllegalStateException("the overworld's features cannot be ordered with these biomes: " + last);
        if (!dropped.isEmpty()) System.err.println("[STODD Core] island biomes: the biomes of " + dropped + " cannot share the overworld's feature order, left out");
        Map<String, Holder<Biome>[]> lists = new LinkedHashMap<>();
        List<Holder<Biome>> extra = new ArrayList<>();
        for (Map.Entry<String, List<Holder<Biome>>> e : found.entrySet()) {
            List<Holder<Biome>> ok = new ArrayList<>();
            for (Holder<Biome> h : e.getValue()) {
                String id = idOf(h);
                if (dropped.contains(ns(id))) continue;
                ok.add(h);
                if (extraById.containsKey(id) && !extra.contains(h)) extra.add(h);
            }
            if (!ok.isEmpty()) lists.put(e.getKey(), ok.toArray(new Holder[0]));
        }
        if (lists.isEmpty()) { status = "off: none of the listed biomes are in this pack" + (missing.isEmpty() ? "" : " (missing: " + missing + ")"); System.err.println("[STODD Core] island biomes: none of their biomes are left; nothing changes"); return; }
        IslandBiomeSource ours = new IslandBiomeSource(base, seed, Collections.unmodifiableMap(lists), Collections.unmodifiableList(extra));
        final List<?> done = steps;
        Object oldSteps = fSteps.get(gen);
        boolean newGetter = !sortedSettings.isEmpty();
        if (newGetter) fGen.set(gen, settings);
        fSteps.set(gen, (Supplier<Object>) () -> done);
        try {
            fSource.set(gen, ours);
        } catch (Throwable t) {
            fSteps.set(gen, oldSteps);
            if (newGetter) fGen.set(gen, original);
            throw t;
        }
        if (newGetter) System.out.println("[STODD Core] island biomes: " + sortedSettings.size() + " brought-in biome(s) had their features put in the overworld's order");
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, Holder<Biome>[]> e : lists.entrySet()) sb.append(sb.length() == 0 ? "" : ", ").append(e.getKey()).append(" ").append(e.getValue().length);
        System.out.println("[STODD Core] island biomes: on (" + sb + " biomes; " + extra.size() + " brought into the overworld)");
        StringBuilder st = new StringBuilder("on: ").append(sb).append(" biomes; ").append(extra.size()).append(" brought into the overworld");
        if (newGetter) st.append("; ").append(sortedSettings.size()).append(" had their features put in the overworld's order");
        List<String> off = new ArrayList<>();
        for (String type : wanted.keySet()) if (!lists.containsKey(type)) off.add(type);
        if (!off.isEmpty()) st.append("; types with none of their biomes: ").append(off);
        if (!dropped.isEmpty()) st.append("; left out over feature order: ").append(dropped);
        if (!missing.isEmpty()) st.append("; not in this pack: ").append(missing);
        // 4.0.2: TerraBlender would put the vanilla overworld's grass and dirt on these biomes (IslandBiomeSurface)
        List<ResourceKey<Biome>> keys = new ArrayList<>();
        for (Holder<Biome>[] hs : lists.values()) for (Holder<Biome> h : hs) {
            try {
                Optional<ResourceKey<Biome>> k = h.m_203543_();
                if (k.isPresent() && !keys.contains(k.get())) keys.add(k.get());
            } catch (Throwable t) { }
        }
        st.append("; ground rules: ").append(IslandBiomeSurface.install(gen, keys));
        status = st.toString();
    }

    static String ns(String id) { int i = id.indexOf(':'); return i < 0 ? id : id.substring(0, i); }

    /**
     * 3.14: for each brought-in biome whose features are not already in the order of the overworld's own biomes, its
     * settings with every step sorted that way (features the overworld does not have keep their own order, after the
     * others). Empty when nothing needs it, or when the settings cannot be rebuilt (then the old way: groups left out).
     */
    @SuppressWarnings({"unchecked", "rawtypes"})
    static Map<Holder<Biome>, BiomeGenerationSettings> agree(List<Holder<Biome>> known, java.util.Collection<Holder<Biome>> extra,
                                                            Function<Holder<Biome>, BiomeGenerationSettings> settings) {
        Map<Holder<Biome>, BiomeGenerationSettings> out = new HashMap<>();
        if (extra.isEmpty()) return out;
        try {
            List<?> base = FeatureSorter.m_220603_(known, b -> (List<?>) settings.apply(b).m_47818_(), true);
            List<Map<Object, Integer>> index = new ArrayList<>();
            for (Object step : base) {
                RecordComponent[] rc = step.getClass().getRecordComponents();
                List<?> feats = (List<?>) rc[0].getAccessor().invoke(step);   // StepFeatureData(features, indexMapping)
                Map<Object, Integer> m = new IdentityHashMap<>();
                for (int i = 0; i < feats.size(); i++) m.put(feats.get(i), i);
                index.add(m);
            }
            Constructor<?> make = null;
            for (Constructor<?> c : BiomeGenerationSettings.class.getDeclaredConstructors()) {
                Class<?>[] p = c.getParameterTypes();
                if (p.length == 2 && p[0] == Map.class && p[1] == List.class) make = c;
            }
            Field carvers = null;
            for (Field f : BiomeGenerationSettings.class.getDeclaredFields()) {
                if (Modifier.isStatic(f.getModifiers()) || f.getType() != Map.class) continue;
                if (carvers != null) return out;   // not the class this was written for: leave it
                carvers = f;
            }
            if (make == null || carvers == null) return out;
            make.setAccessible(true);
            carvers.setAccessible(true);
            for (Holder<Biome> h : extra) {
                BiomeGenerationSettings s = settings.apply(h);
                List<?> steps = s.m_47818_();
                List<Object> sorted = new ArrayList<>();
                boolean changed = false;
                for (int i = 0; i < steps.size(); i++) {
                    List<Holder<Object>> hs = ((HolderSet<Object>) steps.get(i)).m_203614_().collect(Collectors.toList());
                    Map<Object, Integer> ix = i < index.size() ? index.get(i) : Collections.emptyMap();
                    List<Holder<Object>> by = new ArrayList<>(hs);
                    by.sort(Comparator.comparingInt(x -> ix.getOrDefault(x.m_203334_(), Integer.MAX_VALUE)));   // stable
                    if (!by.equals(hs)) changed = true;
                    sorted.add(HolderSet.m_205800_(by));
                }
                if (changed) out.put(h, (BiomeGenerationSettings) make.newInstance(carvers.get(s), sorted));
            }
        } catch (Throwable t) {
            System.err.println("[STODD Core] island biomes: could not put the brought-in biomes' features in order (" + t + ")");
            out.clear();
        }
        return out;
    }
}
