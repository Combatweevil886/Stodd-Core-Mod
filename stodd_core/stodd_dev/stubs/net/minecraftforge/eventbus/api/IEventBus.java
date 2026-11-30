package net.minecraftforge.eventbus.api;
import java.util.function.Consumer;
/** STUB */
public interface IEventBus { <T extends Event> void addListener(EventPriority p, boolean receiveCanceled, Class<T> type, Consumer<T> c); }
