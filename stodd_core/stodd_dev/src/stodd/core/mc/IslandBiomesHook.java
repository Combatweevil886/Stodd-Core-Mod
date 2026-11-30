package stodd.core.mc;

/**
 * STODD Core 3.12: what StoddRegistry.register calls (Patch396) to set up the island biome layer. Object parameter and
 * Throwable caught (even IslandBiomeSource failing to load or link): if anything is wrong the mod still starts and the
 * overworld keeps its own biomes.
 */
public final class IslandBiomesHook {
    private IslandBiomesHook() { }

    public static void register(Object modBus) {
        try {
            IslandBiomeSource.register((net.minecraftforge.eventbus.api.IEventBus) modBus);
        } catch (Throwable t) {
            System.err.println("[STODD Core] island biomes: off (" + t + ")");
        }
        // 3.14: the ground of islands of another dimension's biomes (the feature type stodd_core:island_ground)
        try {
            IslandGround.register((net.minecraftforge.eventbus.api.IEventBus) modBus);
        } catch (Throwable t) {
            System.err.println("[STODD Core] island ground: off (" + t + ")");
        }
    }
}
