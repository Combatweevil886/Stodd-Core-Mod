import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import stodd.core.config.StoddConfig;
import stodd.core.content.TypeRules;
import stodd.core.gen.IslandFinder;
import stodd.core.gen.SkyField;
import stodd.core.gen.WorldRules;

/** The patched SkyField with a made-up island field: does each island TYPE get lifted / sunk as its file says? */
public class WorldTest {
    static int fails = 0, checks = 0;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    static final int GRID = 1100, R = 230, N = 9;
    static final long SEED = 123456789L;

    static double cont(int x, int z) {
        double best = -0.55;
        int gi = Math.floorDiv(x + GRID / 2, GRID), gj = Math.floorDiv(z + GRID / 2, GRID);
        for (int i = gi - 1; i <= gi + 1; i++) for (int j = gj - 1; j <= gj + 1; j++) {
            if (Math.abs(i) > N || Math.abs(j) > N) continue;
            double d = Math.hypot(x - i * GRID, z - j * GRID);
            best = Math.max(best, 0.55 - 0.9 * d / R);
        }
        return best;
    }

    static Map<String, Object[]> scan(SkyField sf) {
        IslandFinder f = sf.rawIslands();
        Map<String, Object[]> out = new LinkedHashMap<>();
        WorldRules wr = WorldRules.get();
        int s = WorldRules.scriptSeed(SEED);
        for (int i = -N; i <= N; i++) for (int j = -N; j <= N; j++) {
            IslandFinder.Island isl = f.islandAt(i * GRID, j * GRID);
            if (isl == null) continue;
            String theme = wr.themeAt(isl.cx, isl.cz, s).id;
            out.put(isl.key(), new Object[]{theme, sf.isLifted(isl), sf.domeOf(isl) != null, isl});
        }
        return out;
    }

    static SkyField field(StoddConfig c) {
        SkyField.Params p = c.skyParams();
        return new SkyField(SEED, p, WorldTest::cont, (x, z) -> Math.sin(x * 0.01) * Math.cos(z * 0.013));
    }

    public static void main(String[] a) throws Exception {
        Path root = Paths.get(a[0]).toAbsolutePath();
        Path d = root.resolve("config/stodd/content");
        // 1. built-in definitions only: the plain shares
        StoddConfig c = StoddConfig.load(root);
        check(!TypeRules.active(), "no type overrides by default");
        Map<String, Object[]> base = scan(field(c));
        int lifted = 0, sunk = 0;
        Map<String, Integer> themes = new LinkedHashMap<>();
        for (Object[] v : base.values()) { if ((Boolean) v[1]) lifted++; if ((Boolean) v[2]) sunk++; themes.merge((String) v[0], 1, Integer::sum); }
        System.out.println(base.size() + " islands, " + lifted + " lifted, " + sunk + " sunk; themes " + themes);
        check(base.size() > 300, "enough islands");
        check(lifted > 20 && sunk > 10, "some lifted and sunk with the plain shares");
        // 2. per-type elevation
        Files.createDirectories(d.resolve("islands"));
        Files.write(d.resolve("islands/wild.json"), "{ \"elevation\": \"ground\" }".getBytes());
        Files.write(d.resolve("islands/one_piece.json"), "{ \"elevation\": { \"sky\": 1 } }".getBytes());
        Files.write(d.resolve("islands/jujutsu.json"), "{ \"elevation\": { \"sky\": 0, \"sunken\": 1 } }".getBytes());
        c = StoddConfig.load(root);
        check(TypeRules.active(), "type overrides on");
        Map<String, Object[]> now = scan(field(c));
        int changed = 0, wildUp = 0, opDown = 0, jjUp = 0, jjDry = 0, otherDiff = 0;
        for (Map.Entry<String, Object[]> e : now.entrySet()) {
            Object[] v = e.getValue(), b = base.get(e.getKey());
            String th = (String) v[0];
            boolean up = (Boolean) v[1], down = (Boolean) v[2];
            IslandFinder.Island isl = (IslandFinder.Island) v[3];
            boolean eligible = isl.radius >= c.skyParams().minRadius && Math.hypot(isl.cx, isl.cz) >= c.skyParams().minSpawnDistance && !isl.contains(0, 0);
            if (th.equals("wild") && (up || down)) wildUp++;
            if (th.equals("one_piece") && eligible && !up) opDown++;
            if (th.equals("jujutsu") && up) jjUp++;
            if (th.equals("jujutsu") && eligible && !down) jjDry++;
            boolean special = th.equals("wild") || th.equals("one_piece") || th.equals("jujutsu");
            if (!special && (up != (Boolean) b[1])) otherDiff++;
            if (up != (Boolean) b[1] || down != (Boolean) b[2]) changed++;
        }
        System.out.println(changed + " islands changed");
        check(wildUp == 0, "wild (ground) is never lifted or sunk: " + wildUp);
        check(opDown == 0, "one_piece (sky 1) is always lifted when it may be: " + opDown);
        check(jjUp == 0, "jujutsu (sky 0) is never lifted: " + jjUp);
        check(jjDry == 0, "jujutsu (sunken 1) is always sunk when it may be: " + jjDry);
        check(otherDiff == 0, "other types keep their sky rolls: " + otherDiff);
        check(changed > 10, "something changed");
        // 3. city kind
        check(new WorldRules.Theme[0].length == 0 && WorldRules.get().themeById.get("city").isCity(), "city is a city");
        check(!WorldRules.get().themeById.get("ember").isCity(), "ember is not a city");
        Files.write(d.resolve("islands/ember.json"), "{ \"kind\": \"city\", \"city\": { \"like\": \"city\" } }".getBytes());
        StoddConfig.load(root);
        check(WorldRules.get().themeById.get("ember").isCity(), "ember made a city by its kind");
        check(!WorldRules.get().themeById.get("one_piece").isCity(), "one_piece is not");
        System.out.println(checks + " checks, " + fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
}
