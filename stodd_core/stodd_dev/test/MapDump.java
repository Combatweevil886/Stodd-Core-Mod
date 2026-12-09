import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;

import stodd.core.config.StoddConfig;
import stodd.core.gen.IslandFinder;
import stodd.core.gen.Route;
import stodd.core.gen.RouteWeave;
import stodd.core.gen.SkyField;
import stodd.core.gen.WorldRules;

/**
 * STODD Core 4.0.4: the reference for the seed map (stodd_dev/map): one seed's route exactly as the world generator makes
 * it - every node, the island the generator finds at it, that island's type, and whether it is lifted or sunk - as JSON,
 * for tools/map_check.js to compare with the map's own JavaScript generator.
 * usage: MapDump <root> <rules.json or -> <weave|straight> <seed> [<seed> ...]   (one JSON object per line)
 */
public class MapDump {
    static String q(String s) { return s == null ? "null" : "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\""; }
    static String d(double v) { return Double.isNaN(v) ? "null" : String.format(Locale.ROOT, "%.6f", v); }

    public static void main(String[] a) throws Exception {
        Path root = Paths.get(a[0]).toAbsolutePath();
        StoddConfig c = StoddConfig.load(root);
        if (!a[1].equals("-")) WorldRules.set(WorldRules.fromJson(new String(Files.readAllBytes(Paths.get(a[1])), java.nio.charset.StandardCharsets.UTF_8), "map: " + a[1]));
        RouteWeave.setWorldStyle(a[2], "map");
        if (a[3].equals("meta")) { System.out.println(meta(c)); return; }
        if (a[3].equals("content")) { System.out.println(stodd.core.content.Content.scriptJson()); return; }
        for (int k = 3; k < a.length; k++) System.out.println(dump(c, Long.parseLong(a[k])));
    }

    /** The settings the map's generator bakes in: route and sky parameters, and each type's sky/sunken shares and city flag. */
    static String meta(StoddConfig c) throws Exception {
        StringBuilder sb = new StringBuilder("{\"route\": ").append(fields(IsleTest.route(c, 1L).p)).append(", \"sky\": ").append(fields(c.skyParams()))
            .append(", \"types\": {");
        boolean first = true;
        for (WorldRules.Theme t : WorldRules.get().themes) {
            double[] sh = stodd.core.content.TypeRules.sharesOf(t.id);
            sb.append(first ? "" : ", ").append(q(t.id)).append(": {\"sky\": ").append(sh == null ? "null" : d(sh[0])).append(", \"sunken\": ")
                .append(sh == null ? "null" : d(sh[1])).append(", \"city\": ").append(stodd.core.content.TypeRules.isCity(t.id)).append("}");
            first = false;
        }
        sb.append("}, \"rules\": ");
        WorldRules w = WorldRules.get();
        java.lang.reflect.Field rf = WorldRules.class.getDeclaredField("rolled"); rf.setAccessible(true);
        java.lang.reflect.Field bf = WorldRules.class.getDeclaredField("bands"); bf.setAccessible(true);
        java.lang.reflect.Field cf = WorldRules.class.getDeclaredField("cityMinOriginDistance"); cf.setAccessible(true);
        sb.append("{\"rolled\": [");
        first = true;
        for (Object t : (java.util.List<?>) rf.get(w)) { sb.append(first ? "" : ", ").append(fields(t)); first = false; }
        sb.append("], \"bands\": [");
        first = true;
        for (Object b : (java.util.List<?>) bf.get(w)) { sb.append(first ? "" : ", ").append(fields(b)); first = false; }
        sb.append("], \"themes\": [");
        first = true;
        for (Object t : w.themes) { sb.append(first ? "" : ", ").append(fields(t)); first = false; }
        sb.append("], \"cityMinOriginDistance\": ").append(d(cf.getDouble(w)));
        return sb.append("}}").toString();
    }

    static String fields(Object o) throws Exception {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (java.lang.reflect.Field f : o.getClass().getDeclaredFields()) {
            if (java.lang.reflect.Modifier.isStatic(f.getModifiers())) continue;
            f.setAccessible(true);
            Object v = f.get(o);
            String js = v instanceof String ? q((String) v) : v instanceof Number || v instanceof Boolean ? String.valueOf(v) : q(String.valueOf(v));
            sb.append(first ? "" : ", ").append(q(f.getName())).append(": ").append(js);
            first = false;
        }
        return sb.append("}").toString();
    }

    static String dump(StoddConfig c, long seed) {
        Route r = IsleTest.route(c, seed);
        SkyField sf = IsleTest.field(c, seed, r);
        int s = WorldRules.scriptSeed(seed);
        StringBuilder sb = new StringBuilder("{\"seed\": ").append(seed).append(", \"scriptSeed\": ").append(s)
            .append(", \"summary\": ").append(q(RouteWeave.summary(r)))
            .append(", \"xMin\": ").append(r.xMin).append(", \"xMax\": ").append(r.xMax).append(", \"zMin\": ").append(r.zMin).append(", \"zMax\": ").append(r.zMax)
            .append(", \"barrierZ\": ").append(r.barrierZ).append(", \"fogRadius\": ").append(r.fogRadius)
            .append(", \"start\": ").append(r.start == null ? -1 : r.start.id).append(", \"fake\": ").append(r.fake == null ? -1 : r.fake.id)
            .append(", \"laugh\": ").append(r.laugh == null ? -1 : r.laugh.id).append(", \"vihitor\": ").append(r.vihitor == null ? -1 : r.vihitor.id)
            .append(", \"chains\": [");
        for (int i = 0; i < r.chainNodes.length; i++) {
            sb.append(i == 0 ? "" : ", ").append("[");
            for (int j = 0; j < r.chainNodes[i].length; j++) sb.append(j == 0 ? "" : ",").append(r.chainNodes[i][j]);
            sb.append("]");
        }
        sb.append("], \"roads\": [");
        for (int i = 0; i < r.roads.length; i++) sb.append(i == 0 ? "" : ",").append(r.roads[i] == null ? -1 : r.roads[i].id);
        sb.append("], \"nodes\": [");
        for (int i = 0; i < r.size(); i++) {
            Route.Node n = r.node(i);
            sb.append(i == 0 ? "\n" : ",\n").append("{\"id\": ").append(n.id).append(", \"kind\": ").append(n.kind).append(", \"chain\": ").append(n.chain)
                .append(", \"index\": ").append(n.index).append(", \"x\": ").append(d(n.x)).append(", \"z\": ").append(d(n.z)).append(", \"r\": ").append(d(n.r))
                .append(", \"bx\": ").append(n.bx()).append(", \"bz\": ").append(n.bz())
                .append(", \"peak\": ").append(d(n.peak)).append(", \"depth\": ").append(d(n.depth)).append(", \"climate\": ").append(n.climate)
                .append(", \"prev\": ").append(n.prev).append(", \"next\": [");
            for (int j = 0; j < n.next.length; j++) sb.append(j == 0 ? "" : ",").append(n.next[j]);
            sb.append("], \"poneglyph\": ").append(n.poneglyph).append(", \"road\": ").append(n.road).append(", \"boss\": ").append(n.boss)
                .append(", \"vihitor\": ").append(n.vihitor).append(", \"name\": ").append(q(n.name)).append(", \"theme\": ").append(q(n.theme));
            IslandFinder.Island isl = sf.rawIslands().islandAt(n.bx(), n.bz());
            if (isl == null) sb.append(", \"island\": null");
            else {
                WorldRules.Theme t = WorldRules.get().themeAt(isl.cx, isl.cz, s);
                sb.append(", \"island\": {\"key\": ").append(q(isl.key())).append(", \"cx\": ").append(isl.cx).append(", \"cz\": ").append(isl.cz)
                    .append(", \"px\": ").append(isl.peakX).append(", \"pz\": ").append(isl.peakZ).append(", \"radius\": ").append(isl.radius)
                    .append(", \"type\": ").append(q(t == null ? null : t.id)).append(", \"lifted\": ").append(sf.isLifted(isl)).append(", \"sunk\": ").append(sf.isSunk(isl)).append("}");
            }
            sb.append("}");
        }
        sb.append("]}");
        return sb.toString().replace("\n", "");
    }
}
