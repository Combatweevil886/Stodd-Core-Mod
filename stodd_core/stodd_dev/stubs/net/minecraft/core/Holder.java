package net.minecraft.core;
import java.util.Optional;
import net.minecraft.resources.ResourceKey;
/** STUB */
public interface Holder<T> {
    Optional<ResourceKey<T>> m_203543_();   // unwrapKey
    T m_203334_();                          // value
    class Reference<T> implements Holder<T> {
        public Optional<ResourceKey<T>> m_203543_() { return null; }
        public T m_203334_() { return null; }
    }
}
