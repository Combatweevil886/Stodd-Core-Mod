package stodd.core.mc;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.HashMap;
import java.util.Map;

/**
 * STODD Core 4.0.5: a boss uses another mod's own move, the very code that runs when a player uses it.
 *
 * <p>True Prime Piece (an MCreator mod) runs each Devil Fruit move as a static procedure,
 * {@code net.mcreator.trueprimepiecetwo.procedures.<Name>Procedure.execute(...)}, called with the user as an Entity.
 * The fruit moves read the user's fruit data from a capability that only players carry and fall back to defaults for
 * anything else (mastery 0, no cooldowns), find their targets along the user's look and spawn the mod's own entities.
 * So a boss turned to look at you can use them: {@link #aim} turns him (body, head and pitch), {@link #run} calls the
 * procedure with the arguments its signature asks for.
 *
 * <p>Reflection only: nothing of Minecraft's or of the mod's is named at compile time (obfuscated names as a 1.20.1
 * Forge game has them, then the plain ones). Never throws: {@link #run} returns null when the move ran, else why not.
 */
public final class ModMoves {
    private ModMoves() { }

    private static final Map<String, Method> PROCS = new HashMap<>();
    private static final Map<String, String> MISSING = new HashMap<>();

    /** The static execute method of a procedure class, or null (and why, in MISSING). */
    static Method proc(String cls) {
        synchronized (PROCS) {
            if (PROCS.containsKey(cls)) return PROCS.get(cls);
            Method found = null;
            try {
                Class<?> c = Class.forName(cls, true, ModMoves.class.getClassLoader());
                for (Method m : c.getMethods()) {
                    if (!m.getName().equals("execute") || !Modifier.isStatic(m.getModifiers())) continue;
                    if (found == null || m.getParameterCount() > found.getParameterCount()) found = m;
                }
                if (found == null) MISSING.put(cls, "no static execute()");
            } catch (Throwable t) {
                try {
                    Class<?> c = Class.forName(cls, true, Thread.currentThread().getContextClassLoader());
                    for (Method m : c.getMethods()) {
                        if (!m.getName().equals("execute") || !Modifier.isStatic(m.getModifiers())) continue;
                        if (found == null || m.getParameterCount() > found.getParameterCount()) found = m;
                    }
                } catch (Throwable t2) {
                    MISSING.put(cls, "not found");
                }
            }
            PROCS.put(cls, found);
            return found;
        }
    }

    /** Is the procedure there (the mod installed, the move by that name)? */
    public static boolean has(String cls) {
        return proc(cls) != null;
    }

    static boolean isLevel(Class<?> t) {
        String n = t.getSimpleName();
        return n.equals("LevelAccessor") || n.equals("Level") || n.equals("ServerLevel") || n.equals("LevelReader")
            || n.equals("ServerLevelAccessor");
    }

    static boolean isEntity(Class<?> t) {
        String n = t.getSimpleName();
        return n.equals("Entity") || n.equals("LivingEntity") || n.equals("Mob");
    }

    /**
     * Runs procedure {@code cls} for {@code user}: a LevelAccessor argument gets {@code level}, the doubles get the user's
     * x, y, z in turn (then {@code extra}, then 0), an Entity gets the user, a String gets {@code text} ("" if null).
     * Returns null when it ran, else what went wrong.
     */
    public static String run(String cls, Object level, Object user, double x, double y, double z, double extra, String text) {
        Method m = proc(cls);
        if (m == null) return MISSING.getOrDefault(cls, "not found");
        Class<?>[] ps = m.getParameterTypes();
        Object[] args = new Object[ps.length];
        double[] ds = { x, y, z, extra };
        int di = 0;
        for (int i = 0; i < ps.length; i++) {
            Class<?> t = ps[i];
            if (t == double.class) args[i] = di < ds.length ? ds[di++] : 0.0;
            else if (t == float.class) args[i] = (float) (di < ds.length ? ds[di++] : 0.0);
            else if (t == int.class) args[i] = (int) (di < ds.length ? ds[di++] : 0.0);
            else if (t == boolean.class) args[i] = false;
            else if (t == String.class) args[i] = text == null ? "" : text;
            else if (isLevel(t)) {
                if (level != null && !t.isInstance(level)) return "the level is not a " + t.getSimpleName();
                args[i] = level;
            } else if (isEntity(t)) {
                if (user != null && !t.isInstance(user)) return "the user is not a " + t.getSimpleName();
                args[i] = user;
            } else return "cannot fill a " + t.getSimpleName();
        }
        try {
            m.invoke(null, args);
            return null;
        } catch (java.lang.reflect.InvocationTargetException e) {
            Throwable c = e.getCause() != null ? e.getCause() : e;
            return c.getClass().getSimpleName() + ": " + c.getMessage();
        } catch (Throwable t) {
            return t.getClass().getSimpleName() + ": " + t.getMessage();
        }
    }

    // ------------------------------------------------------------------ turning a mob to look at a point
    private static final Map<String, Method> METHODS = new HashMap<>();

    static Method method(Class<?> c, String srg, String plain, Class<?>... params) {
        String key = c.getName() + "#" + srg;
        synchronized (METHODS) {
            if (METHODS.containsKey(key)) return METHODS.get(key);
            Method found = null;
            for (Class<?> k = c; k != null && found == null; k = k.getSuperclass()) {
                for (String n : new String[] { srg, plain }) {
                    try { found = k.getDeclaredMethod(n, params); found.setAccessible(true); break; } catch (Throwable t) { found = null; }
                }
            }
            METHODS.put(key, found);
            return found;
        }
    }

    static double num(Object e, String srg, String plain) {
        Method m = method(e.getClass(), srg, plain);
        if (m == null) return Double.NaN;
        try { return ((Number) m.invoke(e)).doubleValue(); } catch (Throwable t) { return Double.NaN; }
    }

    static void setF(Object e, String srg, String plain, float v) {
        Method m = method(e.getClass(), srg, plain, float.class);
        if (m == null) return;
        try { m.invoke(e, v); } catch (Throwable t) { }
    }

    /** The yaw (Minecraft's: 0 = south, 90 = west) and pitch (down positive) from (fx, fy, fz) to (tx, ty, tz). */
    public static double[] yawPitch(double fx, double fy, double fz, double tx, double ty, double tz) {
        double dx = tx - fx, dy = ty - fy, dz = tz - fz;
        double h = Math.sqrt(dx * dx + dz * dz);
        double yaw = Math.toDegrees(Math.atan2(-dx, dz));
        double pitch = -Math.toDegrees(Math.atan2(dy, h));
        return new double[] { yaw, Math.max(-89.9, Math.min(89.9, pitch)) };
    }

    /**
     * Turns {@code e} to look from its eyes at (tx, ty, tz): yaw, body, head and pitch, so that a move aimed along its look
     * (True Prime Piece's are) goes there. Returns false if it could not.
     */
    public static boolean aim(Object e, double tx, double ty, double tz) {
        if (e == null) return false;
        double x = num(e, "m_20185_", "getX"), z = num(e, "m_20189_", "getZ"), ey = num(e, "m_20188_", "getEyeY");
        if (Double.isNaN(x) || Double.isNaN(z) || Double.isNaN(ey)) return false;
        double[] yp = yawPitch(x, ey, z, tx, ty, tz);
        float yaw = (float) yp[0], pitch = (float) yp[1];
        setF(e, "m_146922_", "setYRot", yaw);
        setF(e, "m_146926_", "setXRot", pitch);
        setF(e, "m_5616_", "setYHeadRot", yaw);
        setF(e, "m_5618_", "setYBodyRot", yaw);
        return true;
    }
}
