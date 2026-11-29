package stodd.core.mc;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerPlayer;
import stodd.core.gen.LogPoseBrain;
import stodd.core.gen.PoseWords;

/**
 * STODD CORE 3.10: the Log Pose's bar above the hotbar (patched into LogPose.tick by Patch394).
 *
 * <p>It used to read "arrow Name (type)  1234 blocks  recording ||||... 12 s  [mode]". Now it is only the next island's
 * name and the way to it: "arrow Name  north-east". A lifted island's name speaks of the sky and a sunken one's of the
 * deep: the sky and sunken name lists mostly do already (Kaze Aerie, Kaze Abyss); a name that does not
 * gets "in the Clouds" after it or "Sunken" before it (stodd.core.gen.PoseWords, pure Java and tested). Anything
 * unexpected gives back the old bar untouched.
 */
public final class LogPoseText {
    private LogPoseText() { }

    public static Component bar(Component old, ServerPlayer p, LogPoseBrain.Out out) {
        try {
            if (out == null || !out.hasTarget || out.target == null || p == null) return old;
            LogPoseBrain.Info t = out.target;
            double x = p.m_20185_(), z = p.m_20189_();
            MutableComponent c = Component.m_237113_(LogPoseBrain.arrow(x, z, p.m_146908_(), out.tx, out.tz) + " ").m_130940_(ChatFormatting.GOLD);
            c.m_7220_(Component.m_237113_(PoseWords.name(t)).m_130940_(LogPose.color(t.color)));
            c.m_7220_(Component.m_237113_("  " + PoseWords.wind(x, z, out.tx, out.tz)).m_130940_(ChatFormatting.GRAY));
            return c;
        } catch (Throwable e) {
            return old;
        }
    }
}
