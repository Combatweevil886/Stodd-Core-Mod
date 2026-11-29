package stodd.core.content;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

import stodd.core.gen.IslandFinder;
import stodd.core.gen.WorldRules;

/**
 * What the world generator asks about island TYPES (STODD Core 3.9). Filled from the content definitions
 * (config/stodd/content/islands) by {@link Content}; empty means "as before 3.9".
 * <ul>
 *   <li>{@link #sky}: the share of this island's type that is lifted into the sky (SkyField.isLifted calls it in place of
 *       the plain sky share);</li>
 *   <li>{@link #deep}: the same for sunken islands (SkyField.domeOf);</li>
 *   <li>{@link #isCity}: whether a type is built as a city (WorldRules.Theme.isCity), by its "kind" instead of its id.</li>
 * </ul>
 */
public final class TypeRules {
    private TypeRules() { }

    /** theme id -> {sky share, sunken share}; NaN = the world's usual share. */
    private static volatile Map<String, double[]> shares = Collections.emptyMap();
    /** theme ids whose kind is known; the city ones. */
    private static volatile Set<String> known = Collections.emptySet();
    private static volatile Set<String> cities = Collections.emptySet();

    static void set(Map<String, double[]> sh, Set<String> kn, Set<String> ci) {
        shares = Collections.unmodifiableMap(new HashMap<>(sh));
        known = Collections.unmodifiableSet(kn);
        cities = Collections.unmodifiableSet(ci);
    }

    public static boolean active() { return !shares.isEmpty(); }

    private static String themeOf(long seed, IslandFinder.Island isl) {
        try {
            WorldRules r = WorldRules.get();
            if (r == null || isl == null) return null;
            WorldRules.Theme t = r.themeAt(isl.cx, isl.cz, WorldRules.scriptSeed(seed));
            return t == null ? null : t.id;
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** The share of islands like this one that are lifted into the sky (chance = the world's sky share). */
    public static double sky(double chance, long seed, IslandFinder.Island isl) {
        Map<String, double[]> m = shares;
        if (m.isEmpty()) return chance;
        String id = themeOf(seed, isl);
        double[] s = id == null ? null : m.get(id);
        return s == null || Double.isNaN(s[0]) ? chance : s[0];
    }

    /** The share of islands like this one that are sunk under the sea (chance = the world's sunken share). */
    public static double deep(double chance, long seed, IslandFinder.Island isl) {
        Map<String, double[]> m = shares;
        if (m.isEmpty()) return chance;
        String id = themeOf(seed, isl);
        double[] s = id == null ? null : m.get(id);
        return s == null || Double.isNaN(s[1]) ? chance : s[1];
    }

    /** Built as a city: the type's kind, or for a type the definitions do not know, an id that starts with "city". */
    public static boolean isCity(String id) {
        if (id == null) return false;
        if (known.contains(id)) return cities.contains(id);
        return id.startsWith("city");
    }

    /** For /stodd content and the tests: {sky, sunken} of a type, or null. */
    public static double[] sharesOf(String id) {
        double[] s = shares.get(id);
        return s == null ? null : s.clone();
    }
}
