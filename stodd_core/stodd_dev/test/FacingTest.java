// 4.0.5: stodd.core.mc.Facing on look-alikes of the real classes: a LivingEntity with the SRG field names (as in a
// Forge 1.20.1 game), a real boss behind it, and EntityJS's stand-in with getOriginalEntity(); and the plain names.
public class FacingTest {
    static class Entity { public int f_19797_; public float f_19860_; }
    static class LivingEntity extends Entity { public float f_20883_, f_20884_, f_20885_, f_20886_; public int f_20916_, f_20919_; }
    static class Boss extends LivingEntity { Stand stand; public Stand entityJs$getAnimatableEntity() { return stand; } }
    static class Stand extends LivingEntity { final Boss o; Stand(Boss o) { this.o = o; } public LivingEntity getOriginalEntity() { return o; } }
    static class DevLiving { public float yBodyRot, yBodyRotO, yHeadRot, yHeadRotO; private int hurtTime; }
    static class DevBoss extends DevLiving { }
    static class DevStand extends DevLiving { final DevBoss o; DevStand(DevBoss o) { this.o = o; } public Object getOriginalEntity() { return o; } }

    static int fails = 0;
    static void check(boolean ok, String what) { if (!ok) { fails++; System.out.println("FAIL " + what); } }

    public static void main(String[] a) {
        Boss b = new Boss();
        Stand s = new Stand(b);
        b.stand = s;
        b.f_20883_ = 10; b.f_20884_ = 5;            // the client's own body yaw, lagging
        b.f_20885_ = 80; b.f_20886_ = 70;           // the head yaw the server sent
        b.f_20916_ = 7; b.f_20919_ = 3; b.f_19797_ = 1234; b.f_19860_ = -12;
        check(stodd.core.mc.Facing.sync(s), "sync from the stand-in");
        check(s.f_20883_ == 80 && s.f_20884_ == 70, "body takes the head yaw (" + s.f_20883_ + ", " + s.f_20884_ + ")");
        check(s.f_20885_ == 80 && s.f_20886_ == 70, "head yaw copied");
        check(s.f_20916_ == 7 && s.f_20919_ == 3 && s.f_19797_ == 1234 && s.f_19860_ == -12, "hurt, death, age, pitch copied");
        b.f_20885_ = -150; b.f_20886_ = -140;
        check(stodd.core.mc.Facing.sync(b), "sync from the real entity");
        check(s.f_20883_ == -150 && s.f_20884_ == -140, "turned again from the real entity");
        check(stodd.core.mc.Facing.original(s) == b && stodd.core.mc.Facing.standIn(b) == s && stodd.core.mc.Facing.standIn(s) == s, "original / standIn");
        check(!stodd.core.mc.Facing.sync(null) && !stodd.core.mc.Facing.sync("not an entity"), "harmless on other things");

        DevBoss d = new DevBoss();
        DevStand ds = new DevStand(d);
        d.yHeadRot = 33; d.yHeadRotO = 30; d.yBodyRot = 0;
        check(stodd.core.mc.Facing.sync(ds), "plain names (development game)");
        check(ds.yBodyRot == 33 && ds.yBodyRotO == 30, "plain names: body takes the head yaw");

        System.out.println(fails == 0 ? "facing: all checks passed" : "facing: " + fails + " failed");
        if (fails != 0) System.exit(1);
    }
}
