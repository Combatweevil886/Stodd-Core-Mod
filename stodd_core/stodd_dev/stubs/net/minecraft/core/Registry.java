package net.minecraft.core;
import java.util.Map;
import java.util.Set;
import net.minecraft.resources.ResourceKey;
/** STUB */
public interface Registry<T> {
    Set<Map.Entry<ResourceKey<T>, T>> m_6579_();                  // entrySet
    Holder.Reference<T> m_246971_(ResourceKey<T> key);            // getHolderOrThrow
}
