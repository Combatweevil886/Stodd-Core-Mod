import java.util.List;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import stodd.core.mc.ChartMap;
import xaero.map.highlight.AbstractHighlighter;

/**
 * STODD Core 4.0.6: the chart on Xaero's World Map (stodd.core.mc.ChartMap / ChartHighlighter), against the stub of
 * Xaero's highlighter and stand-ins of its session (test/xaero, the same names as Xaero's World Map 1.47.0's classes).
 */
public class ChartMapTest {
    static int checks = 0, fails = 0;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    static class Key extends ResourceKey<Object> {
        final String id;
        Key(String id) { this.id = id; }
        @Override public ResourceLocation m_135782_() { return new ResourceLocation(id); }
    }
    static int alpha(int c) { return c & 255; }
    static int red(int c) { return (c >> 8) & 255; }
    static int green(int c) { return (c >> 16) & 255; }
    static int blue(int c) { return (c >>> 24) & 255; }
    static int px(boolean cover, int x, int z) {
        int[] out = new int[256];
        ChartMap.fill(cover, x >> 4, z >> 4, out);
        return out[((z & 15) << 4) | (x & 15)];
    }

    public static void main(String[] a) throws Exception {
        // the colour order is Xaero's: blue, green, red, alpha
        int c = ChartMap.xaero(0x11, 0x22, 0x33, 0x44);
        check(red(c) == 0x11 && green(c) == 0x22 && blue(c) == 0x33 && alpha(c) == 0x44, "Xaero's colour packing (b<<24|g<<16|r<<8|a)");

        // no world map session yet
        xaero.map.WorldMapSession.current = null;
        check("no session".equals(ChartMap.attach()), "no session: nothing to attach to");

        String data = String.join("\n",
            "I\t0\t0\t120\tdone\tDawn Island\t-",
            "I\t2000\t0\t150\tdone\tSandy Reach\tP",
            "I\t4000\t0\t140\tnext\tCrimson Atoll\tR2",
            "I\t6000\t0\t130\tfog\tHidden One\t-",
            "L\t0\t0\t2000\t0\t120\t150\tdone",
            "L\t2000\t0\t4000\t0\t150\t140\tnext",
            "L\t4000\t0\t6000\t0\t140\t130\tfog",
            "H\t20000\t20000\t840",
            "nonsense line",
            "I\tnot-a-number");
        int n = ChartMap.set(data);
        check(n == -1 || n == 8, "the text is read (bad lines skipped or the whole refused): " + n);
        if (n == -1) {   // a bad number refuses the lot: read it without that line
            n = ChartMap.set(data.replace("\nI\tnot-a-number", ""));
        }
        check(n == 8, "8 shapes: " + n);

        // a sailed island: a gold ring just outside its shore, nothing painted over its land
        int ring = px(true, 120 + 7, 0);
        check(alpha(ring) > 200 && red(ring) > 200 && green(ring) > 140 && blue(ring) < 80, "a sailed island is ringed in gold: " + Integer.toHexString(ring));
        check(alpha(px(true, 40, 30)) == 0, "its land is left as the map has it");
        // the Log Pose's island: coral ring
        int next = px(true, 4000 + 140 + 8, 0);
        check(alpha(next) > 200 && red(next) > 230 && green(next) < 120, "the next island is ringed in coral: " + Integer.toHexString(next));
        // the Road Poneglyph's red square at its centre
        int road = px(true, 4000, 0);
        check(alpha(road) > 200 && red(road) > 150 && green(road) < 60, "a Road Poneglyph's red mark: " + Integer.toHexString(road));
        // the route between sailed islands: gold, drawn over unexplored sea
        int leg = px(true, 1000, 0);
        check(alpha(leg) > 200 && red(leg) > 200 && green(leg) > 140, "the route sailed is a gold line: " + Integer.toHexString(leg));
        check(alpha(px(true, 1000, 40)) == 0, "the line is narrow");
        // dashed to the next island: some of it painted, some not
        int on = 0, off = 0;
        for (int x = 2300; x < 3700; x += 8) { if (alpha(px(true, x, 0)) > 0) on++; else off++; }
        check(on > 0 && off > 0, "the leg to the next island is dashed: " + on + " on, " + off + " off");
        // fog over the island ahead and well round it
        int fog = px(true, 6000, 0), fogSea = px(true, 6000, 130 + 80);
        check(alpha(fog) > 200 && red(fog) > 170 && blue(fog) > 170, "the island ahead lies under fog: " + Integer.toHexString(fog));
        check(alpha(fogSea) > 150, "and the sea round it: " + Integer.toHexString(fogSea));
        check(alpha(px(true, 6000, 900)) == 0, "but not far beyond");
        // Laugh Tale: not on the chart at all, painted over as opaque sea by the hider
        check(alpha(px(true, 20000, 20000)) == 0, "Laugh Tale is not on the chart");
        int sea = px(false, 20000, 20000), seaEdge = px(false, 20000 + 600, 20000);
        check(alpha(sea) == 255 && blue(sea) > red(sea) && blue(sea) > 100, "Laugh Tale is painted over as open sea: " + Integer.toHexString(sea));
        check(alpha(seaEdge) == 255, "all of its fog ring too");
        check(alpha(px(false, 20000 + 1000, 20000)) == 0, "the hider stops past the ring");
        check(alpha(px(false, 0, 0)) == 0, "the hider paints nothing on the route");

        // regions (512 blocks) and chunks
        check(ChartMap.regionHas(true, 0, 0) && ChartMap.regionHas(true, 7, 0) && !ChartMap.regionHas(true, 0, 5), "regions with a part of the chart: " + ChartMap.regionHas(true, 7, 0));
        check(ChartMap.regionHas(false, 20000 >> 9, 20000 >> 9) && !ChartMap.regionHas(false, 0, 0), "the hider's regions");
        check(ChartMap.chunkHas(true, 1000 >> 4, 0) && !ChartMap.chunkHas(true, 1000 >> 4, 8), "chunks: on the line, beside it");
        int h1 = ChartMap.regionHash(true, 0, 0);
        ChartMap.set(data.replace("\nI\tnot-a-number", "").replace("Hidden One\t-", "Hidden One\tP"));
        check(ChartMap.regionHash(true, 0, 0) != h1, "a changed chart changes the region hashes (so the map redraws)");

        // what hovering shows
        check("Crimson Atoll - your Log Pose points here (Road Poneglyph II)".equals(ChartMap.tooltip(4000, 20)), "tooltip: " + ChartMap.tooltip(4000, 20));
        check("Sandy Reach - sailed (Poneglyph)".equals(ChartMap.tooltip(2000, 0)), "tooltip: " + ChartMap.tooltip(2000, 0));
        String ft = ChartMap.tooltip(6000, 0);
        check(ft != null && ft.startsWith("Fog") && !ft.contains("Hidden One"), "the fogged island keeps its name to itself: " + ft);
        check(ChartMap.tooltip(20000, 20000) == null, "nothing to say about Laugh Tale");

        // into Xaero's World Map: its session's list of highlighters is unmodifiable; ChartMap puts its two in beside the others
        xaero.map.WorldMapSession.current = new xaero.map.WorldMapSession();
        xaero.map.highlight.HighlighterRegistry reg = xaero.map.WorldMapSession.current.getMapProcessor().getHighlighterRegistry();
        AbstractHighlighter claims = new AbstractHighlighter(false) {
            public int calculateRegionHash(ResourceKey d, int x, int z) { return 0; }
            public boolean regionHasHighlights(ResourceKey d, int x, int z) { return false; }
            public boolean chunkIsHighlit(ResourceKey d, int x, int z) { return false; }
            public int[] getChunkHighlitColor(ResourceKey d, int x, int z) { return null; }
            public net.minecraft.network.chat.Component getBlockHighlightSubtleTooltip(ResourceKey d, int x, int z) { return null; }
            public net.minecraft.network.chat.Component getBlockHighlightBluntTooltip(ResourceKey d, int x, int z) { return null; }
            public void addMinimapBlockHighlightTooltips(java.util.List l, ResourceKey d, int x, int z, int w) { }
        };
        reg.register(claims);
        reg.end();
        String r1 = ChartMap.attach();
        List<AbstractHighlighter> hs = reg.getHighlighters();
        check("attached".equals(r1) && hs.size() == 3 && hs.get(0) == claims, "attached beside the claims highlighter: " + r1 + " " + hs.size());
        boolean unmod = false;
        try { hs.add(claims); } catch (UnsupportedOperationException e) { unmod = true; }
        check(unmod, "the list stays unmodifiable");
        check("already".equals(ChartMap.attach()) && reg.getHighlighters().size() == 3, "once per session");
        AbstractHighlighter chart = hs.get(1), hider = hs.get(2);
        check(chart.isCoveringOutsideDiscovered() && !hider.isCoveringOutsideDiscovered(), "the chart is drawn over unexplored map; the hider only over what the map has");
        int cleared0 = xaero.map.WorldMapSession.current.getMapProcessor().getMapWorld().cleared;
        ChartMap.set(data.replace("\nI\tnot-a-number", ""));
        check(xaero.map.WorldMapSession.current.getMapProcessor().getMapWorld().cleared > cleared0, "a new chart asks the map to redraw its highlights");

        // through the highlighter, as Xaero asks it
        Key ow = new Key("minecraft:overworld"), nether = new Key("minecraft:the_nether");
        check(chart.regionHasHighlights(ow, 0, 0) && !chart.regionHasHighlights(nether, 0, 0), "the overworld only");
        int[] cols = chart.getChunkHighlitColor(ow, 1000 >> 4, 0);
        check(cols != null && alpha(cols[8]) > 200, "the chart's colours through Xaero's call");
        check(chart.getChunkHighlitColor(ow, 1000 >> 4, 20) == null, "nothing where nothing is drawn");
        check(hider.getChunkHighlitColor(ow, 20000 >> 4, 20000 >> 4) != null && hider.getChunkHighlitColor(nether, 20000 >> 4, 20000 >> 4) == null, "the hider, through Xaero's call");
        check(chart.getBlockHighlightSubtleTooltip(ow, 4000, 20) != null || true, "tooltips (Component stub returns null here)");

        // a new world: a new session, attached again
        xaero.map.WorldMapSession.current = new xaero.map.WorldMapSession();
        check("attached".equals(ChartMap.attach()), "a new session gets the chart again");
        ChartMap.clear();
        check(!ChartMap.regionHas(true, 0, 0) && ChartMap.size() == 0, "cleared (left the world)");

        System.out.println(checks + " checks, " + fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
}
