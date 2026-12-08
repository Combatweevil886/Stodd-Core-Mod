package net.minecraft.resources;
/** STUB (4.0.2: keeps its id, so test/surface/SurfaceTest.java can make biome keys) */
public class ResourceLocation {
    private final String id;
    public ResourceLocation(String id) { this.id = id; }
    @Override public String toString() { return id; }
}
