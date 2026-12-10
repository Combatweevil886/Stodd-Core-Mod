package stodd.core.mc;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.HashMap;
import java.util.Map;

/**
 * STODD Core 4.0.5: turns EntityJS's stand-in for a custom boss the way the boss really looks, every frame.
 *
 * <p>EntityJS draws a {@code createCustom} body through a stand-in (WrappedAnimatableEntity) that is never ticked, and
 * GeckoLib turns the model by that stand-in's body yaw. 3.8 to 4.0.4 copied the real entity's body yaw onto it from
 * JavaScript. Two things went wrong: Rhino could not always write those fields, and on the client a mob's body yaw is
 * not the one the server sets: the client works its own out from how the mob moves, so a boss standing still kept his
 * body up to 75 degrees away from where his head (and the server) pointed. Here the stand-in's body and head both take
 * the real entity's head yaw, which the server sends every time it changes (the fight scripts turn the boss's head to
 * whoever he fights each tick), written straight into the fields.
 *
 * <p>Reflection only, by the obfuscated (SRG) names a 1.20.1 Forge game uses and then the plain ones of a development
 * game, so this class names nothing of Minecraft's at compile time. Called from stodd_startup.js; never throws.
 */
public final class Facing {
    private Facing() { }

    private static final class F {
        final Field bodyRot, bodyRotO, headRot, headRotO, xRotO, hurtTime, deathTime, tickCount;
        F(Class<?> c) {
            bodyRot = field(c, "f_20883_", "yBodyRot");
            bodyRotO = field(c, "f_20884_", "yBodyRotO");
            headRot = field(c, "f_20885_", "yHeadRot");
            headRotO = field(c, "f_20886_", "yHeadRotO");
            xRotO = field(c, "f_19860_", "xRotO");
            hurtTime = field(c, "f_20916_", "hurtTime");
            deathTime = field(c, "f_20919_", "deathTime");
            tickCount = field(c, "f_19797_", "tickCount");
        }
    }

    private static final Map<Class<?>, F> FIELDS = new HashMap<>();
    private static final Map<Class<?>, Method> ORIGINAL = new HashMap<>();
    private static final Map<Class<?>, Method> STAND_IN = new HashMap<>();
    private static final Method NONE;
    static {
        Method m = null;
        try { m = Object.class.getMethod("hashCode"); } catch (Exception e) { }
        NONE = m;
    }

    static Field field(Class<?> c, String srg, String plain) {
        for (Class<?> k = c; k != null && k != Object.class; k = k.getSuperclass()) {
            for (String n : new String[] { srg, plain }) {
                try {
                    Field f = k.getDeclaredField(n);
                    f.setAccessible(true);
                    return f;
                } catch (Exception e) { }
            }
        }
        return null;
    }

    private static Method method(Map<Class<?>, Method> cache, Class<?> c, String name) {
        synchronized (cache) {
            Method m = cache.get(c);
            if (m == null) {
                m = NONE;
                for (Class<?> k = c; k != null && m == NONE; k = k.getSuperclass()) {
                    try { m = k.getDeclaredMethod(name); m.setAccessible(true); } catch (Exception e) { m = NONE; }
                }
                cache.put(c, m);
            }
            return m == NONE ? null : m;
        }
    }

    private static F fields(Class<?> c) {
        synchronized (FIELDS) {
            F f = FIELDS.get(c);
            if (f == null) { f = new F(c); FIELDS.put(c, f); }
            return f;
        }
    }

    /** The real entity behind a stand-in, or the thing itself. */
    public static Object original(Object any) {
        if (any == null) return null;
        Method m = method(ORIGINAL, any.getClass(), "getOriginalEntity");
        if (m != null) { try { Object o = m.invoke(any); if (o != null) return o; } catch (Exception e) { } }
        return any;
    }

    /** The stand-in GeckoLib draws for a real entity, or the thing itself if it is one. */
    public static Object standIn(Object any) {
        if (any == null) return null;
        if (method(ORIGINAL, any.getClass(), "getOriginalEntity") != null) return any;
        Method m = method(STAND_IN, any.getClass(), "entityJs$getAnimatableEntity");
        if (m != null) { try { return m.invoke(any); } catch (Exception e) { } }
        return null;
    }

    /**
     * Turns the stand-in for {@code any} (the stand-in itself or the real entity) the way the real entity's head points,
     * and copies its hurt flash, death fall and age. Returns true when it wrote the yaw.
     */
    public static boolean sync(Object any) {
        try {
            Object w = standIn(any), o = original(any);
            if (w == null || o == null || w == o) return false;
            F fw = fields(w.getClass()), fo = fields(o.getClass());
            if (fw.bodyRot == null || fo.headRot == null) return false;
            float head = fo.headRot.getFloat(o);
            float headO = fo.headRotO != null ? fo.headRotO.getFloat(o) : head;
            fw.bodyRot.setFloat(w, head);
            if (fw.bodyRotO != null) fw.bodyRotO.setFloat(w, headO);
            if (fw.headRot != null) fw.headRot.setFloat(w, head);
            if (fw.headRotO != null) fw.headRotO.setFloat(w, headO);
            copyFloat(fo.xRotO, fw.xRotO, o, w);
            copyInt(fo.hurtTime, fw.hurtTime, o, w);
            copyInt(fo.deathTime, fw.deathTime, o, w);
            copyInt(fo.tickCount, fw.tickCount, o, w);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    private static void copyFloat(Field from, Field to, Object o, Object w) {
        if (from == null || to == null) return;
        try { to.setFloat(w, from.getFloat(o)); } catch (Exception e) { }
    }

    private static void copyInt(Field from, Field to, Object o, Object w) {
        if (from == null || to == null) return;
        try { to.setInt(w, from.getInt(o)); } catch (Exception e) { }
    }
}
