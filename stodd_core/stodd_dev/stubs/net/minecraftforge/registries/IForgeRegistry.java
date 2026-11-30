package net.minecraftforge.registries;
import net.minecraft.resources.ResourceLocation;
/** STUB */
public interface IForgeRegistry<V> {
    ResourceLocation getKey(V value);
    boolean containsKey(ResourceLocation key);
    V getValue(ResourceLocation key);
}
