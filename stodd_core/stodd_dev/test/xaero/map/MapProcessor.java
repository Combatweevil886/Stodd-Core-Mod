package xaero.map;
/** TEST STAND-IN */
public class MapProcessor {
    private final xaero.map.highlight.HighlighterRegistry highlighterRegistry = new xaero.map.highlight.HighlighterRegistry();
    private final xaero.map.world.MapWorld mapWorld = new xaero.map.world.MapWorld();
    public xaero.map.highlight.HighlighterRegistry getHighlighterRegistry() { return highlighterRegistry; }
    public xaero.map.world.MapWorld getMapWorld() { return mapWorld; }
}
