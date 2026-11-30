package com.mojang.serialization;
import java.util.function.Function;
/** STUB (DataFixerUpper) */
public abstract class MapCodec<A> {
    public <S> MapCodec<S> xmap(Function<? super A, ? extends S> to, Function<? super S, ? extends A> from) { return null; }
    public Codec<A> codec() { return null; }
}
