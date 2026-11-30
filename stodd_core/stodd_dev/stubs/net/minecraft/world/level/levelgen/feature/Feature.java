package net.minecraft.world.level.levelgen.feature;
import com.mojang.serialization.Codec;
import net.minecraft.world.level.levelgen.feature.configurations.FeatureConfiguration;
/** STUB */
public abstract class Feature<FC extends FeatureConfiguration> {
    public Feature(Codec<FC> codec) { }
    public abstract boolean m_142674_(FeaturePlaceContext<FC> context);   // place
}
