package stodd.core.mc;

import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import stodd.core.StoddCore;

/**
 * STODD CORE 3.9.3: what the world generator's pieces call at the end of postProcess (patched in by Patch392).
 *
 * <p>Its methods take plain Objects and catch everything, including the errors Java throws when {@link Tidy} itself cannot
 * be loaded or set up (NoClassDefFoundError, ExceptionInInitializerError, a missing method or field). Those happen at the
 * call, before any code of Tidy runs, so Tidy's own guard cannot catch them; here they switch tidying off for the session
 * with one line in the log, and the structure that called it is already in place. World generation never breaks because
 * of the ground tidier.
 */
public final class TidyHook {
    private TidyHook() { }

    static volatile boolean off;

    public static void afterGround(Object piece, Object level, Object chunk) {
        if (off) return;
        try { Tidy.afterGround((CellGroundPiece) piece, (WorldGenLevel) level, (BoundingBox) chunk); } catch (Throwable t) { fail(t); }
    }

    public static void afterGuardian(Object piece, Object level, Object chunk) {
        if (off) return;
        try { Tidy.afterGuardian((GuardianPiece) piece, (WorldGenLevel) level, (BoundingBox) chunk); } catch (Throwable t) { fail(t); }
    }

    static void fail(Throwable t) {
        if (off) return;
        off = true;
        try { StoddCore.LOG.warn("[STODD Core] tidying the ground round structures could not run and is off until the next start: {}", String.valueOf(t)); }
        catch (Throwable u) { System.err.println("[STODD Core] tidying the ground round structures could not run and is off until the next start: " + t); }
    }
}
