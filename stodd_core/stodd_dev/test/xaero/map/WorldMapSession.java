package xaero.map;
/** TEST STAND-IN (ChartMapTest) for Xaero's World Map 1.47.0's session: the same names ChartMap reaches by reflection. */
public class WorldMapSession {
    public static WorldMapSession current;
    private final MapProcessor processor = new MapProcessor();
    public static WorldMapSession getCurrentSession() { return current; }
    public MapProcessor getMapProcessor() { return processor; }
}
