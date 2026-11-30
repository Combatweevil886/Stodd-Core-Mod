package net.minecraft.world.level.biome;
import java.util.Set;
import java.util.stream.Stream;
import com.mojang.serialization.Codec;
import net.minecraft.core.Holder;
/** STUB (names verified against BCLib 20.0.16's biome sources) */
public abstract class BiomeSource {
    public static Codec<BiomeSource> f_47888_;                                       // CODEC
    protected BiomeSource() { }
    protected abstract Codec<? extends BiomeSource> m_5820_();                      // codec
    protected abstract Stream<Holder<Biome>> m_274359_();                           // collectPossibleBiomes
    public abstract Holder<Biome> m_203407_(int x, int y, int z, Climate.Sampler s); // getNoiseBiome
    public Set<Holder<Biome>> m_207840_() { return null; }                           // possibleBiomes
}
