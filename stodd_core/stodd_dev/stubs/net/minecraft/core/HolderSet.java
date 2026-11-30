package net.minecraft.core;
import java.util.List;
import java.util.stream.Stream;
/** STUB */
public interface HolderSet<T> {
    Stream<Holder<T>> m_203614_();                                                   // stream
    static <T> HolderSet.Direct<T> m_205800_(List<? extends Holder<T>> list) { return null; }   // direct
    class Direct<T> implements HolderSet<T> { public Stream<Holder<T>> m_203614_() { return null; } }
}
