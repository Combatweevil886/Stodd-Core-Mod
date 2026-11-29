package stodd.core.mc;

import net.minecraft.server.level.ServerPlayer;
import stodd.core.gen.WorldRules;

/**
 * STODD CORE 3.9.4: what a right click with the Log Pose does (patched into {@code LogPoseItem.use} by Patch393).
 *
 * <p>Before, every right click with a Log Pose in either hand switched its mode and played the mode chime. Since 3.8 there
 * is only one mode, so it just chimed, on every right click; and a Log Pose in the off hand answers every right click the
 * main hand does not use (on air, with an empty hand, a block or a sword). Now:
 * <ul>
 *   <li>one mode (the default): a right click does nothing - no chime, no message;</li>
 *   <li>more modes (set in [logPose] modes): only a Log Pose in the main hand switches them, never one in the off hand.</li>
 * </ul>
 */
public final class LogPoseHook {
    private LogPoseHook() { }

    public static void use(ServerPlayer player, boolean back, Object hand) {
        try {
            if (hand instanceof Enum && "OFF_HAND".equals(((Enum<?>) hand).name())) return;
            WorldRules r = WorldRules.get();
            if (r == null || r.lpModes == null || r.lpModes.size() <= 1) return;
            LogPose.cycle(player, back);
        } catch (Throwable t) { /* a right click never breaks because of the Log Pose */ }
    }
}
