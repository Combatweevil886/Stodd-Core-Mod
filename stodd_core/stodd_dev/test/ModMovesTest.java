// 4.0.5: stodd.core.mc.ModMoves on look-alikes: an MCreator-style procedure class with a static execute(LevelAccessor,
// double, double, double, Entity) and one with (LevelAccessor, Entity, double, String); a mob with the obfuscated
// getters and setters a Forge 1.20.1 game has.
public class ModMovesTest {
    public interface LevelAccessor { }
    public static class Level implements LevelAccessor { }
    public static class Entity {
        public double x = 10, y = 64, z = 10, eye = 66; public float yRot, xRot, head, body;
        public double m_20185_() { return x; } public double m_20186_() { return y; } public double m_20189_() { return z; } public double m_20188_() { return eye; }
        public void m_146922_(float v) { yRot = v; } public void m_146926_(float v) { xRot = v; } public void m_5616_(float v) { head = v; } public void m_5618_(float v) { body = v; }
    }
    public static class Boss extends Entity { }
    public static class SkillOneProcedure {
        static Object lastLevel, lastUser; static double lx, ly, lz;
        public static void execute(LevelAccessor w, double x, double y, double z, Entity e) { lastLevel = w; lx = x; ly = y; lz = z; lastUser = e; }
    }
    public static class SkillTwoProcedure {
        static double n; static String s; static Object user;
        public static void execute(LevelAccessor w, Entity e, double which, String name) { user = e; n = which; s = name; }
    }
    public static class BrokenProcedure { public static void execute(LevelAccessor w, Entity e) { throw new IllegalStateException("boom"); } }

    static int fails = 0;
    static void check(boolean ok, String what) { if (!ok) { fails++; System.out.println("FAIL " + what); } }

    public static void main(String[] a) {
        Level w = new Level();
        Boss b = new Boss();
        String r = stodd.core.mc.ModMoves.run("ModMovesTest$SkillOneProcedure", w, b, 1, 2, 3, 0, null);
        check(r == null, "ran (" + r + ")");
        check(SkillOneProcedure.lastLevel == w && SkillOneProcedure.lastUser == b && SkillOneProcedure.lx == 1 && SkillOneProcedure.ly == 2 && SkillOneProcedure.lz == 3, "arguments in place");
        r = stodd.core.mc.ModMoves.run("ModMovesTest$SkillTwoProcedure", w, b, 7, 0, 0, 0, "Takt");
        check(r == null && SkillTwoProcedure.user == b && SkillTwoProcedure.n == 7 && "Takt".equals(SkillTwoProcedure.s), "doubles and a string (" + r + ")");
        r = stodd.core.mc.ModMoves.run("ModMovesTest$BrokenProcedure", w, b, 0, 0, 0, 0, null);
        check(r != null && r.contains("boom"), "an exception comes back as text (" + r + ")");
        check(stodd.core.mc.ModMoves.run("no.such.Procedure", w, b, 0, 0, 0, 0, null) != null && !stodd.core.mc.ModMoves.has("no.such.Procedure"), "a missing mod");
        check(stodd.core.mc.ModMoves.run("ModMovesTest$SkillOneProcedure", w, "not an entity", 0, 0, 0, 0, null) != null, "refuses a non-entity");
        // aim: from (10, 66, 10) at (10, 66, 20) = due south, level
        check(stodd.core.mc.ModMoves.aim(b, 10, 66, 20), "aim ran");
        check(Math.abs(b.yRot) < 0.01 && Math.abs(b.xRot) < 0.01 && b.head == b.yRot && b.body == b.yRot, "south, level (" + b.yRot + ", " + b.xRot + ")");
        stodd.core.mc.ModMoves.aim(b, 0, 56, 10);                       // west (x-), 10 down over 10 = 45 degrees down
        check(Math.abs(b.yRot - 90) < 0.01 && Math.abs(b.xRot - 45) < 0.01, "west, 45 down (" + b.yRot + ", " + b.xRot + ")");
        System.out.println(fails == 0 ? "mod moves: all checks passed" : "mod moves: " + fails + " failed");
        if (fails != 0) System.exit(1);
    }
}
