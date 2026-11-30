package net.minecraft.core;
import net.minecraft.resources.ResourceKey;
/** STUB */
public interface RegistryAccess {
    <E> Registry<E> m_175515_(ResourceKey<? extends Registry<? extends E>> key);   // registryOrThrow
    interface Frozen extends RegistryAccess { }
}
