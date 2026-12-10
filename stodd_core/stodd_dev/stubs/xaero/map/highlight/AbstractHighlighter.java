package xaero.map.highlight;
/** STUB (4.0.6, ChartHighlighter): Xaero's World Map 1.47.0's highlighter, as its own classes declare it. Only to compile
 *  against; the real class comes from Xaero's World Map at run time (never packed into the jar). */
@SuppressWarnings("rawtypes")
public abstract class AbstractHighlighter {
    protected final boolean coveringOutsideDiscovered;
    protected final int[] resultStore = new int[256];
    protected AbstractHighlighter(boolean coveringOutsideDiscovered) { this.coveringOutsideDiscovered = coveringOutsideDiscovered; }
    public abstract int calculateRegionHash(net.minecraft.resources.ResourceKey dim, int regionX, int regionZ);
    public abstract boolean regionHasHighlights(net.minecraft.resources.ResourceKey dim, int regionX, int regionZ);
    public abstract boolean chunkIsHighlit(net.minecraft.resources.ResourceKey dim, int chunkX, int chunkZ);
    public abstract int[] getChunkHighlitColor(net.minecraft.resources.ResourceKey dim, int chunkX, int chunkZ);
    public abstract net.minecraft.network.chat.Component getBlockHighlightSubtleTooltip(net.minecraft.resources.ResourceKey dim, int x, int z);
    public abstract net.minecraft.network.chat.Component getBlockHighlightBluntTooltip(net.minecraft.resources.ResourceKey dim, int x, int z);
    public abstract void addMinimapBlockHighlightTooltips(java.util.List list, net.minecraft.resources.ResourceKey dim, int x, int z, int width);
    public boolean isCoveringOutsideDiscovered() { return coveringOutsideDiscovered; }
}
