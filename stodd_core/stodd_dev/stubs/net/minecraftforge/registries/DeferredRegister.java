package net.minecraftforge.registries;
import java.util.function.Supplier;
import net.minecraft.resources.ResourceKey;
import net.minecraftforge.eventbus.api.IEventBus;
/** STUB */
public class DeferredRegister<T> {
    public static <B> DeferredRegister<B> create(ResourceKey key, String modid) { return null; }
    public static <B> DeferredRegister<B> create(IForgeRegistry<B> reg, String modid) { return null; }
    public <I extends T> RegistryObject<I> register(String name, Supplier<? extends I> sup) { return null; }
    public void register(IEventBus bus) { }
}
