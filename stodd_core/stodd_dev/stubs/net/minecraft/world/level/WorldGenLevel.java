package net.minecraft.world.level;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
/** STUB. The real methods are inherited from BlockGetter / LevelWriter / LevelReader / LevelHeightAccessor; calls compile to WorldGenLevel.m_... as in the jar's own classes. */
public interface WorldGenLevel {
    BlockState m_8055_(BlockPos pos);                              // getBlockState
    boolean m_7731_(BlockPos pos, BlockState state, int flags);    // setBlock
    int m_6924_(Heightmap.Types type, int x, int z);               // getHeight
    int m_141937_();                                               // getMinBuildHeight
    int m_151558_();                                               // getMaxBuildHeight
    net.minecraft.core.Holder<net.minecraft.world.level.biome.Biome> m_204166_(BlockPos pos);   // getBiome
}
