package stodd.core.mc;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;

import stodd.core.gen.RouteWeave;

/**
 * STODD Core 4.0.3: which worlds get the woven routes (stodd.core.gen.RouteWeave). Called at ServerAboutToStartEvent,
 * before any level (and so any route) is made, from IslandBiomeSource.onServerAboutToStart.
 * <p>
 * The world's own file {@code data/stodd_route_style.txt} says "weave" or "straight". Without it the world is looked at
 * once: no chunk saved yet ({@code region/} holds no .mca file) = a new world, "weave"; else a world made before 4.0.3,
 * "straight" (its islands were made along the straight lanes and must stay where they are). The answer is written to the
 * file, so the world keeps it. {@code route.style} = "weave" / "straight" in world.toml overrides it for every world.
 * <p>
 * No Minecraft names: the world folder is {@code MinecraftServer}'s one public method taking a
 * {@code net.minecraft.world.level.storage.LevelResource} and returning a {@code Path}, called with each of that class's
 * constants; the shortest path is the folder itself (LevelResource.ROOT). Anything going wrong leaves the style unknown
 * ("auto" then means straight).
 */
public final class RouteStyle {
    private RouteStyle() { }

    static final String FILE = "stodd_route_style.txt";

    public static void decide(Object server) {
        try {
            Path root = worldFolder(server);
            if (root == null) { RouteWeave.setWorldStyle(null, "the world folder was not found"); log(); return; }
            String[] r = decideIn(root);
            RouteWeave.setWorldStyle(r[0], r[1]);
        } catch (Throwable t) {
            RouteWeave.setWorldStyle(null, "could not be read (" + t + ")");
        }
        log();
    }

    static void log() {
        System.out.println("[STODD Core] routes: " + RouteWeave.status());
    }

    /** {style, why} for the world in folder root; writes the file the first time. (The tests call this on folders.) */
    public static String[] decideIn(Path root) throws Exception {
        Path f = root.resolve("data").resolve(FILE);
        if (Files.isRegularFile(f)) {
            String s = new String(Files.readAllBytes(f), StandardCharsets.UTF_8).trim().toLowerCase();
            if (s.startsWith("weave")) return new String[]{"weave", "recorded in data/" + FILE};
            if (s.startsWith("straight")) return new String[]{"straight", "recorded in data/" + FILE};
        }
        boolean fresh = !savedChunks(root);
        String style = fresh ? "weave" : "straight";
        String why = fresh ? "a new world (made with 4.0.3 or later)" : "a world made before 4.0.3 (its islands stay where they are)";
        try {
            Files.createDirectories(f.getParent());
            Files.write(f, (style + "\n# STODD Core 4.0.3: the shape of this world's island chains (weave / straight). " + why
                + ". Changing it moves the route away from the islands already made.\n").getBytes(StandardCharsets.UTF_8));
        } catch (Throwable t) {
            why += "; not written down (" + t + ")";
        }
        return new String[]{style, why};
    }

    /** Whether the overworld has saved any chunk. */
    static boolean savedChunks(Path root) {
        Path region = root.resolve("region");
        if (!Files.isDirectory(region)) return false;
        try (DirectoryStream<Path> d = Files.newDirectoryStream(region, "*.mca")) {
            for (Path p : d) if (Files.size(p) > 0) return true;
        } catch (Throwable t) {
            return true;                                   // cannot tell: treat it as an old world (nothing moves)
        }
        return false;
    }

    static Path worldFolder(Object server) throws Exception {
        if (server == null) return null;
        for (Method m : server.getClass().getMethods()) {
            if (m.getReturnType() != Path.class || m.getParameterCount() != 1) continue;
            Class<?> res = m.getParameterTypes()[0];
            if (!res.getName().equals("net.minecraft.world.level.storage.LevelResource")) continue;
            Path best = null;
            for (Field fd : res.getFields()) {
                if (!Modifier.isStatic(fd.getModifiers()) || fd.getType() != res) continue;
                Object v = fd.get(null);
                if (v == null) continue;
                Object p = m.invoke(server, v);
                if (!(p instanceof Path)) continue;
                Path q = ((Path) p).toAbsolutePath().normalize();
                if (best == null || q.getNameCount() < best.getNameCount()) best = q;
            }
            if (best != null) return best;
        }
        return null;
    }
}
