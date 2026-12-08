package terrablender.api;

import java.util.HashMap;
import java.util.Map;
import net.minecraft.world.level.levelgen.SurfaceRules;

/**
 * A stand-in for TerraBlender 3.0.1.10's SurfaceRuleManager (test/surface/SurfaceTest.java only, never in the jar): the
 * same public API and the same private static map IslandBiomeSurface reads, as javap shows them in the pack's
 * TerraBlender-forge-1.20.1-3.0.1.10.jar. Its default overworld rules are a marker, VANILLA (grass on top).
 */
public class SurfaceRuleManager {
    public enum RuleCategory { OVERWORLD, NETHER }
    public enum RuleStage { BEFORE_BEDROCK, AFTER_BEDROCK }

    public static SurfaceRules.RuleSource builtInOverworld;   // the test sets it (TBSurfaceRuleData.overworld())
    private static Map<RuleCategory, Map<String, SurfaceRules.RuleSource>> surfaceRules = new HashMap<>();
    private static Map<RuleCategory, SurfaceRules.RuleSource> defaultSurfaceRules = new HashMap<>();
    static { for (RuleCategory c : RuleCategory.values()) surfaceRules.put(c, new HashMap<>()); }

    public static void addSurfaceRules(RuleCategory c, String namespace, SurfaceRules.RuleSource rules) { surfaceRules.get(c).put(namespace, rules); }
    public static void setDefaultSurfaceRules(RuleCategory c, SurfaceRules.RuleSource rules) { defaultSurfaceRules.put(c, rules); }
    public static SurfaceRules.RuleSource getDefaultSurfaceRules(RuleCategory c) {
        if (defaultSurfaceRules.containsKey(c)) return defaultSurfaceRules.get(c);
        return builtInOverworld;
    }
    /** what TerraBlender's getNamespacedRules builds its map from: "minecraft" -> the default rules, then the mods' */
    public static Map<String, SurfaceRules.RuleSource> namespaced(RuleCategory c) {
        Map<String, SurfaceRules.RuleSource> m = new HashMap<>();
        m.put("minecraft", getDefaultSurfaceRules(c));
        m.putAll(surfaceRules.get(c));
        return m;
    }
}
