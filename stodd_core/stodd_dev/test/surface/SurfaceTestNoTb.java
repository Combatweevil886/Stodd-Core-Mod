import java.util.ArrayList;
import java.util.List;

import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.biome.Biome;

/** STODD Core 4.0.2: IslandBiomeSurface in a pack without TerraBlender (run without test/surface/terrablender): nothing to do. */
public class SurfaceTestNoTb {
    public static void main(String[] args) {
        List<ResourceKey<Biome>> isles = new ArrayList<>();
        ResourceLocation l = new ResourceLocation("minecraft:end_barrens");
        isles.add(new ResourceKey<Biome>() { @Override public ResourceLocation m_135782_() { return l; } });
        String st = stodd.core.mc.IslandBiomeSurface.install(new Object(), isles);
        boolean ok = st.startsWith("not needed (no TerraBlender");
        if (!ok) System.out.println("FAIL without TerraBlender: " + st);
        System.out.println("1 checks, " + (ok ? 0 : 1) + " failed");
        System.exit(ok ? 0 : 1);
    }
}
