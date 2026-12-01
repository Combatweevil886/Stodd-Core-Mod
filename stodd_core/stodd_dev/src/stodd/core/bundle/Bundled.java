package stodd.core.bundle;

import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * STODD Core 4.0: the mods that used to be separate jars and are now inside this one.
 *   stodd_chrome   (STODD Chrome, the Project: Edgerunner implants)     - its @Mod is stodd.chrome.StoddChrome
 *   smoothsailing  (Eureka: Smooth Sailing, the Eureka! Ships addon)   - its @Mod is com.combatweevil886.smoothsailing.SmoothSailing
 * Both keep their mod ids (configs and worlds keep working), so the old separate jars must be deleted: Forge stops at load
 * with "duplicate mods" if one is still in mods/. {@link #leftovers()} names any it can see (logged, and told to operators
 * by 79_bundled.js) for the case where a copy got in anyway (a renamed or nested jar Forge did not count twice).
 *
 * {@link #smoothSailing()} is what SmoothSailing's constructor asks first (PatchSmoothGate): without Eureka! Ships the addon
 * does nothing at all - no config, no events, no commands - so the one jar still loads in a pack without it (its mixins are
 * skipped by its own plugin when their targets are missing).
 * Pure Java (no Minecraft, no Forge at compile time): everything outside the JDK is reached by reflection and any failure
 * is swallowed.
 */
public final class Bundled {
    private Bundled() { }

    static final String EUREKA = "org.valkyrienskies.eureka.EurekaConfig";
    private static Boolean eureka;
    private static List<String> leftovers;

    /** True when Eureka! Ships (and so Valkyrien Skies) is installed: Smooth Sailing runs only then. */
    public static synchronized boolean smoothSailing() {
        if (eureka == null) {
            boolean on;
            try {
                ClassLoader cl = Bundled.class.getClassLoader();
                Class.forName(EUREKA, false, cl);
                on = true;
            } catch (Throwable t) {
                on = false;
            }
            eureka = on;
            log(on ? "Eureka: Smooth Sailing (built in) is on"
                   : "Eureka: Smooth Sailing (built in) is off: Eureka! Ships is not installed");
            scan();
        }
        return eureka;
    }

    /** Called by STODD Chrome's @Mod constructor: logs the leftover jars once. */
    public static synchronized void chrome() {
        log("STODD Chrome (built in): the implants are data - Palladium and Project: Edgerunner load them");
        scan();
    }

    /** The old separate jars still in mods/ (file names), or an empty list. */
    public static synchronized List<String> leftovers() {
        if (leftovers == null) scan();
        return leftovers;
    }

    /** Whether a mods/ file name is one of the jars now built in. */
    public static boolean isLeftover(String file) {
        String n = file.toLowerCase(Locale.ROOT);
        if (!n.endsWith(".jar")) return false;
        return n.startsWith("stodd_chrome") || n.startsWith("stodd-chrome") || n.startsWith("smoothsailing") || n.startsWith("smooth_sailing")
            || n.startsWith("smooth-sailing") || n.startsWith("eureka-smooth") || n.startsWith("eurekaaddon") || n.startsWith("eurkea-addon");
    }

    private static void scan() {
        if (leftovers != null) return;
        List<String> found = new ArrayList<>();
        Path dir = modsDir();
        if (dir != null && Files.isDirectory(dir)) {
            try (DirectoryStream<Path> ds = Files.newDirectoryStream(dir)) {
                for (Path p : ds) {
                    String n = p.getFileName().toString();
                    if (isLeftover(n)) found.add(n);
                }
            } catch (Throwable t) { /* nothing to report */ }
        }
        Collections.sort(found);
        leftovers = Collections.unmodifiableList(found);
        for (String n : leftovers)
            log("WARNING: mods/" + n + " is built into STODD Core since 4.0 - delete it (two copies of the same mod id stop Forge)");
    }

    private static Path modsDir() {
        try {
            Class<?> c = Class.forName("net.minecraftforge.fml.loading.FMLPaths");
            Object mods = c.getField("MODSDIR").get(null);
            return (Path) c.getMethod("get").invoke(mods);
        } catch (Throwable t) {
            return Paths.get("mods");
        }
    }

    private static void log(String s) {
        System.out.println("[STODD Core] " + s);
    }
}
