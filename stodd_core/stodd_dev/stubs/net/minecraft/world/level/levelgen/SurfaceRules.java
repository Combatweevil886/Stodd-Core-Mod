package net.minecraft.world.level.levelgen;

import java.util.Arrays;
import java.util.List;
import net.minecraft.resources.ResourceKey;

/**
 * STUB (4.0.2, IslandBiomeSurface): the three SurfaceRules builders TerraBlender itself calls (tb.jar
 * terrablender/worldgen/TBSurfaceRuleData.class, see tools/mc_names_verified.txt). Never in the jar. They build plain
 * objects here so test/surface/SurfaceTest.java can read the rule that came out.
 */
public class SurfaceRules {
    public interface RuleSource { }
    public interface ConditionSource { }

    /** ifTrue(condition, rule) */
    public static RuleSource m_189394_(ConditionSource c, RuleSource r) { return new If(c, r); }
    /** sequence(rules...) */
    public static RuleSource m_198272_(RuleSource... r) { return new Seq(Arrays.asList(r)); }
    /** isBiome(keys...) */
    @SafeVarargs
    public static ConditionSource m_189416_(ResourceKey<?>... k) { return new IsBiome(Arrays.asList(k)); }

    // ---- test only
    public static final class If implements RuleSource { public final ConditionSource c; public final RuleSource r; If(ConditionSource c, RuleSource r) { this.c = c; this.r = r; } }
    public static final class Seq implements RuleSource { public final List<RuleSource> r; Seq(List<RuleSource> r) { this.r = r; } }
    public static final class IsBiome implements ConditionSource { public final List<ResourceKey<?>> k; IsBiome(List<ResourceKey<?>> k) { this.k = k; } }
}
