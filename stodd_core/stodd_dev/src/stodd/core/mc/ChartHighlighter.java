package stodd.core.mc;

import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import xaero.map.highlight.AbstractHighlighter;

/**
 * STODD Core 4.0.6: one of Xaero's World Map's highlighters, drawing {@link ChartMap}'s chart (cover = true: drawn over
 * unexplored map too) or hiding Laugh Tale (cover = false: only over what the map has). Loaded only by
 * {@link ChartMap#attach()}, and only when Xaero's World Map is there.
 */
@SuppressWarnings({ "rawtypes", "unchecked" })
public final class ChartHighlighter extends AbstractHighlighter {
    private final boolean cover;

    public ChartHighlighter(boolean cover) { super(cover); this.cover = cover; }

    @Override public int calculateRegionHash(ResourceKey dim, int rx, int rz) { return ChartMap.overworld(dim) ? ChartMap.regionHash(cover, rx, rz) : 0; }
    @Override public boolean regionHasHighlights(ResourceKey dim, int rx, int rz) { return ChartMap.overworld(dim) && ChartMap.regionHas(cover, rx, rz); }
    @Override public boolean chunkIsHighlit(ResourceKey dim, int cx, int cz) { return ChartMap.overworld(dim) && ChartMap.chunkHas(cover, cx, cz); }

    @Override public int[] getChunkHighlitColor(ResourceKey dim, int cx, int cz) {
        if (!ChartMap.overworld(dim)) return null;
        return ChartMap.fill(cover, cx, cz, resultStore) ? resultStore : null;
    }

    private Component tip(ResourceKey dim, int x, int z) {
        if (!cover || !ChartMap.overworld(dim)) return null;
        String t = ChartMap.tooltip(x, z);
        return t == null ? null : Component.m_237113_(t);
    }
    @Override public Component getBlockHighlightSubtleTooltip(ResourceKey dim, int x, int z) { return tip(dim, x, z); }
    @Override public Component getBlockHighlightBluntTooltip(ResourceKey dim, int x, int z) { return null; }
    @Override public void addMinimapBlockHighlightTooltips(java.util.List list, ResourceKey dim, int x, int z, int width) {
        Component c = tip(dim, x, z);
        if (c != null && list != null) list.add(c);
    }
}
