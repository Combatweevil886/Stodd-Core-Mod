import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import net.minecraft.core.Holder;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.levelgen.SurfaceRules;
import terrablender.api.SurfaceRuleManager;
import terrablender.api.SurfaceRuleManager.RuleCategory;

/**
 * STODD Core 4.0.2: the Nether and End isles' ground with TerraBlender in the pack (stodd.core.mc.IslandBiomeSurface).
 * <p>
 * TerraBlender hands a biome to the rules of its namespace first - "minecraft" gets its vanilla overworld rules (grass and
 * dirt on top) - and only what those leave to the noise settings' own rule (STODD's: netherrack, nylium, end stone). This
 * replays that with a stand-in TerraBlender (test/surface/terrablender, the real API's shape) and a mini evaluator of the
 * rules the stub SurfaceRules builds: before the fix the vanilla Nether / End biomes get grass, after it STODD's rule; every
 * other biome keeps what it had; a second world is not wrapped twice and gets its own rule; TerraBlender's rules already
 * built for a world are cleared (and no other field); a record or a plain settings class; nothing to do or no settings.
 * <p>
 * Run with the stubs and the stand-in on the classpath (build.sh). SurfaceTestNoTb: without TerraBlender.
 */
public class SurfaceTest {
    static int checks, fails;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    // ---- rules as markers
    static final class Leaf implements SurfaceRules.RuleSource {
        final String name; final Set<String> only;
        Leaf(String name, String... only) { this.name = name; this.only = only.length == 0 ? null : new HashSet<>(Arrays.asList(only)); }
        @Override public String toString() { return name; }
    }
    /** what a rule gives a biome (the first non-null of a sequence), or null */
    static String eval(SurfaceRules.RuleSource r, String biome) {
        if (r instanceof Leaf) { Leaf l = (Leaf) r; return l.only == null || l.only.contains(biome) || l.only.contains(ns(biome) + ":*") ? l.name : null; }
        if (r instanceof SurfaceRules.Seq) { for (SurfaceRules.RuleSource x : ((SurfaceRules.Seq) r).r) { String v = eval(x, biome); if (v != null) return v; } return null; }
        if (r instanceof SurfaceRules.If) {
            SurfaceRules.If i = (SurfaceRules.If) r;
            boolean in = false;
            for (ResourceKey<?> k : ((SurfaceRules.IsBiome) i.c).k) in |= String.valueOf(k.m_135782_()).equals(biome);
            return in ? eval(i.r, biome) : null;
        }
        throw new IllegalStateException("unknown rule " + r);
    }
    static String ns(String id) { return id.substring(0, id.indexOf(':')); }
    /** TerraBlender's NamespacedRule: the biome's namespace's rules first; what they leave, the noise settings' own */
    static String ground(String biome, SurfaceRules.RuleSource own) {
        Map<String, SurfaceRules.RuleSource> m = SurfaceRuleManager.namespaced(RuleCategory.OVERWORLD);
        String v = m.containsKey(ns(biome)) ? eval(m.get(ns(biome)), biome) : null;
        return v != null ? v : eval(own, biome);
    }
    static int depth(SurfaceRules.RuleSource r) { return r instanceof SurfaceRules.Seq ? 1 + ((SurfaceRules.Seq) r).r.stream().mapToInt(SurfaceTest::depth).max().orElse(0) : 0; }

    // ---- a world: biome keys, a chunk generator holding its noise settings
    static ResourceKey<Biome> key(String id) { ResourceLocation l = new ResourceLocation(id); return new ResourceKey<Biome>() { @Override public ResourceLocation m_135782_() { return l; } }; }
    static Holder<Object> holder(Object v) { return new Holder<Object>() { public Optional<ResourceKey<Object>> m_203543_() { return Optional.empty(); } public Object m_203334_() { return v; } }; }
    /** NoiseGeneratorSettings as the game has it after TerraBlender's mixin: its own rule, TerraBlender's built rules, and another mod's field */
    static final class Settings {
        private final int seaLevel = 63;
        private final SurfaceRules.RuleSource surfaceRule;
        private SurfaceRules.RuleSource namespacedSurfaceRuleSource;
        private SurfaceRules.RuleSource someOtherModsRule;
        Settings(SurfaceRules.RuleSource own, SurfaceRules.RuleSource built, SurfaceRules.RuleSource other) { surfaceRule = own; namespacedSurfaceRuleSource = built; someOtherModsRule = other; }
        /** TerraBlender's mixin answers surfaceRule() with its wrapped rules - never to be read for STODD's own */
        public SurfaceRules.RuleSource surfaceRule() { return new Leaf("WRAPPED"); }
    }
    record RecordSettings(int seaLevel, SurfaceRules.RuleSource surfaceRule, boolean aquifers) { }
    /** another mod's rule wrapped round STODD's (as a surface-rule library might): not a class of SurfaceRules */
    static final class ModWrap implements SurfaceRules.RuleSource { private final SurfaceRules.RuleSource inner; private final int weight = 3; ModWrap(SurfaceRules.RuleSource r) { inner = r; } }
    static class ChunkGen { private final Object biomeSource = "source"; }
    static class NoiseGen extends ChunkGen { private final Holder<Object> settings; NoiseGen(Object s) { settings = holder(s); } }

    public static void main(String[] args) throws Exception {
        Leaf vanilla = new Leaf("VANILLA (grass and dirt)"), bop = new Leaf("BOP's rules", "biomesoplenty:*");
        SurfaceRuleManager.builtInOverworld = vanilla;
        SurfaceRuleManager.addSurfaceRules(RuleCategory.OVERWORLD, "biomesoplenty", bop);
        SurfaceRuleManager.addSurfaceRules(RuleCategory.OVERWORLD, "regions_unexplored", new Leaf("RU's rules", "regions_unexplored:*"));
        Leaf stodd1 = new Leaf("STODD (world 1)");
        List<ResourceKey<Biome>> isles = new ArrayList<>();
        for (String id : new String[]{"minecraft:end_barrens", "minecraft:end_midlands", "minecraft:crimson_forest", "minecraft:nether_wastes",
            "minecraft:basalt_deltas", "biomesoplenty:undergrowth", "betternether:gravel_desert", "endergetic:poise_forest", "stodd:chorus_highlands",
            "twilightforest:dark_forest"}) isles.add(key(id));

        // what 3.12 to 3.14.4 got in game
        check(ground("minecraft:end_barrens", stodd1).startsWith("VANILLA") && ground("minecraft:crimson_forest", stodd1).startsWith("VANILLA"),
            "as in game before: the vanilla End and Nether biomes get TerraBlender's grass");
        check(ground("biomesoplenty:undergrowth", stodd1).equals("BOP's rules"), "and BOP's Nether biomes BOP's overworld rules");
        check(ground("endergetic:poise_forest", stodd1).equals("STODD (world 1)"), "only namespaces TerraBlender has no rules for got STODD's (the end stone patches)");

        Settings s1 = new Settings(stodd1, new Leaf("TerraBlender's built rules"), new Leaf("another mod's"));
        String st = stodd.core.mc.IslandBiomeSurface.install(new NoiseGen(s1), isles);
        check(st.startsWith("on:") && st.contains("minecraft (5)") && st.contains("biomesoplenty (1)") && !st.contains("betternether") && !st.contains("endergetic"),
            "installed for minecraft and biomesoplenty, the namespaces TerraBlender has rules for: " + st);
        for (String b : new String[]{"minecraft:end_barrens", "minecraft:end_midlands", "minecraft:crimson_forest", "minecraft:nether_wastes", "minecraft:basalt_deltas",
            "biomesoplenty:undergrowth", "betternether:gravel_desert", "endergetic:poise_forest", "stodd:chorus_highlands", "twilightforest:dark_forest"})
            check(ground(b, stodd1).equals("STODD (world 1)"), b + ": STODD's ground (" + ground(b, stodd1) + ")");
        check(ground("minecraft:plains", stodd1).startsWith("VANILLA") && ground("minecraft:desert", stodd1).startsWith("VANILLA"), "the overworld's own biomes keep TerraBlender's");
        check(ground("biomesoplenty:lavender_field", stodd1).equals("BOP's rules"), "BOP's overworld biomes keep BOP's rules");
        check(ground("regions_unexplored:bayou", stodd1).equals("RU's rules"), "another mod's biomes keep its rules");
        check(s1.namespacedSurfaceRuleSource == null, "TerraBlender's rules already built for this world are cleared, to be built again");
        check(s1.someOtherModsRule != null && s1.surfaceRule == stodd1, "no other field is touched");
        check(stodd.core.mc.IslandBiomeSurface.status().equals(st), "the status says it");

        // a second world in the same game: its own rule, and no wrapping of the wrapping
        Leaf stodd2 = new Leaf("STODD (world 2)");
        Settings s2 = new Settings(stodd2, null, null);
        stodd.core.mc.IslandBiomeSurface.install(new NoiseGen(s2), isles);
        check(ground("minecraft:end_barrens", stodd2).equals("STODD (world 2)") && ground("biomesoplenty:undergrowth", stodd2).equals("STODD (world 2)"), "a second world gets its own rule");
        Map<String, SurfaceRules.RuleSource> m = SurfaceRuleManager.namespaced(RuleCategory.OVERWORLD);
        check(depth(m.get("minecraft")) == 1 && ((SurfaceRules.Seq) m.get("minecraft")).r.get(1) == vanilla, "TerraBlender's default is wrapped once, around its own rules");
        check(depth(m.get("biomesoplenty")) == 1 && ((SurfaceRules.Seq) m.get("biomesoplenty")).r.get(1) == bop, "BOP's too");
        check(ground("minecraft:plains", stodd2).startsWith("VANILLA"), "and the overworld's own biomes still get theirs");

        // noise settings as the record the game has
        Leaf stodd3 = new Leaf("STODD (record)");
        st = stodd.core.mc.IslandBiomeSurface.install(new NoiseGen(new RecordSettings(63, stodd3, true)), isles);
        check(st.startsWith("on:") && ground("minecraft:crimson_forest", stodd3).equals("STODD (record)"), "settings that are a record: its own rule found: " + st);

        // nothing to change, or nothing to read: no harm done
        st = stodd.core.mc.IslandBiomeSurface.install(new ChunkGen(), isles);
        check(st.startsWith("off:") && ground("minecraft:crimson_forest", stodd3).equals("STODD (record)"), "a generator with no noise settings: off, TerraBlender left as it was: " + st);
        st = stodd.core.mc.IslandBiomeSurface.install(new NoiseGen(new Settings(stodd3, null, null)), new ArrayList<>());
        check(st.startsWith("not needed"), "no island biomes: nothing to do: " + st);
        st = stodd.core.mc.IslandBiomeSurface.install(null, isles);
        check(st.startsWith("off:"), "no generator at all: off, no error: " + st);

        // 4.0.2: STODD's rule as the game has it, naming its biomes; a mixed isle (Riftwar: the Nether's and the End's biomes
        // on one island) and an Alex's Caves isle whose mod (here) gave TerraBlender rules of its own
        SurfaceRuleManager.addSurfaceRules(RuleCategory.OVERWORLD, "alexscaves", new Leaf("AC's rules", "alexscaves:*"));
        SurfaceRules.RuleSource stodd4 = SurfaceRules.m_198272_(
            SurfaceRules.m_189394_(SurfaceRules.m_189416_(key("minecraft:crimson_forest"), key("minecraft:nether_wastes")), new Leaf("NETHERRACK")),
            SurfaceRules.m_189394_(SurfaceRules.m_189416_(key("minecraft:end_barrens"), key("minecraft:end_midlands")), new Leaf("END STONE")),
            new Leaf("STODD's overworld rules"));
        List<ResourceKey<Biome>> mixed = new ArrayList<>();
        for (String id : new String[]{"minecraft:crimson_forest", "minecraft:nether_wastes", "minecraft:end_barrens", "minecraft:end_midlands", "alexscaves:primordial_caves"})
            mixed.add(key(id));
        check(stodd.core.mc.IslandBiomeSurface.named(stodd4).equals(new HashSet<>(Arrays.asList("minecraft:crimson_forest", "minecraft:nether_wastes", "minecraft:end_barrens", "minecraft:end_midlands"))),
            "the biomes STODD's rule names are read from it: " + stodd.core.mc.IslandBiomeSurface.named(stodd4));
        check(stodd.core.mc.IslandBiomeSurface.named(new ModWrap(SurfaceRules.m_198272_(new Leaf("x"), stodd4))).equals(stodd.core.mc.IslandBiomeSurface.named(stodd4)),
            "read through another mod's rule wrapped round it too");
        check(ground("alexscaves:primordial_caves", stodd4).equals("AC's rules"), "before: an Alex's Caves biome gets its mod's rules");
        st = stodd.core.mc.IslandBiomeSurface.install(new NoiseGen(new RecordSettings(63, stodd4, true)), mixed);
        check(st.startsWith("on:") && st.contains("minecraft (4)") && !st.contains("alexscaves (") && st.contains("1 island biome(s) STODD's rule has nothing of its own for"),
            "only the biomes STODD's rule names are put first: " + st);
        check(ground("minecraft:crimson_forest", stodd4).equals("NETHERRACK") && ground("minecraft:nether_wastes", stodd4).equals("NETHERRACK"),
            "the Riftwar Isle's Nether half: netherrack, no grass");
        check(ground("minecraft:end_barrens", stodd4).equals("END STONE") && ground("minecraft:end_midlands", stodd4).equals("END STONE"),
            "the Riftwar Isle's End half: end stone, no grass");
        check(ground("alexscaves:primordial_caves", stodd4).equals("AC's rules"), "an island biome STODD's rule has nothing for keeps its mod's own rules");
        check(ground("minecraft:plains", stodd4).startsWith("VANILLA"), "and the overworld's own biomes keep TerraBlender's");
        st = stodd.core.mc.IslandBiomeSurface.install(new NoiseGen(new RecordSettings(63, stodd4, true)), Arrays.asList(key("alexscaves:primordial_caves")));
        check(st.startsWith("not needed") && ground("alexscaves:primordial_caves", stodd4).equals("AC's rules"), "only biomes STODD's rule names nothing for: nothing to do: " + st);


        System.out.println(checks + " checks, " + fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
}
