import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import stodd.core.content.Nbt;
import stodd.core.gen.GuardianPlan;
import stodd.core.gen.GuardianSpecs;

/**
 * STODD Core 3.11: the structures of the new Road Poneglyph guardians as the world generator sees them.
 *   GuardianPlan.specOf (patched by Patch395) answers the Captain's Wreck and the Ruined Castle for the new bosses and its
 *   own temple / shrine for the old ones; every position in the spec lies inside its template (read from the .nbt in the
 *   tree), the footprint and the template agree, the cage's 5 x 5 x 5 fits.
 * usage: java GuardTest <tree>
 */
public class GuardTest {
    static int checks = 0, fails = 0;
    static void check(boolean ok, String what) { checks++; if (!ok) { fails++; System.out.println("FAIL " + what); } }

    public static void main(String[] a) throws Exception {
        Path tree = Paths.get(a[0]);
        GuardianPlan.Spec w = GuardianPlan.specOf("drunken_captain"), c = GuardianPlan.specOf("ruined_sorcerer");
        check(w == GuardianSpecs.WRECK, "specOf(drunken_captain) is the wreck (Patch395 applied)");
        check(c == GuardianSpecs.CASTLE, "specOf(ruined_sorcerer) is the castle");
        check(GuardianPlan.specOf("vihitor") != null && GuardianPlan.specOf("vihitor").template.contains("sky_temple"), "Vihitor keeps his temple");
        check(GuardianPlan.specOf("ryomengyo_lesser") != null && GuardianPlan.specOf("ryomengyo_lesser").template.contains("drowned_shrine"), "the Drowned Prince keeps his shrine (older worlds)");
        // 3.12 (Patch396): with no list in the config the world generator uses 3.11's guardians, not 3.10's lesser bosses
        check(String.valueOf(GuardianPlan.bossList(null)).equals("[ruined_sorcerer, drunken_captain, ryomengyo, vihitor]"), "the default road guardians are 3.11's: " + GuardianPlan.bossList(null));
        check(GuardianSpecs.specOf("nobody") == null && GuardianSpecs.specOf(null) == null, "an unknown boss has no 3.11 spec");
        for (GuardianPlan.Spec s : new GuardianPlan.Spec[] {w, c}) {
            String name = s.template.substring(s.template.indexOf('/') + 1);
            Path f = tree.resolve("data/stodd/structures/isle/" + name + ".nbt");
            check(Files.exists(f), s.kind + ": " + f + " exists");
            if (!Files.exists(f)) continue;
            int[] size = Nbt.size(Files.readAllBytes(f));
            check(size != null && size[0] == s.size && size[2] == s.size, s.kind + ": template " + (size == null ? "?" : size[0] + "x" + size[2]) + " = footprint " + s.size);
            check(size != null && s.foot < size[1], s.kind + ": the courtyard is inside the template");
            check(in(s.ped, size), s.kind + ": the pedestal is inside the template");
            check(in(s.arena, size), s.kind + ": the arena's middle is inside the template");
            check(s.cageAt[0] >= 0 && s.cageAt[2] >= 0 && s.cageAt[0] + 5 <= s.size && s.cageAt[2] + 5 <= s.size && s.cageAt[1] + 5 <= size[1], s.kind + ": the cage fits");
            check(s.cage.equals("stodd:isle/guard_cage_shrine") && Files.exists(tree.resolve("data/stodd/structures/isle/guard_cage_shrine.nbt")), s.kind + ": its cage template exists");
            check(s.clearAbove > 0 && s.maxSlope > 0, s.kind + ": clearing and slope set");
        }
        System.out.println(checks + " checks, " + fails + " failed");
        System.exit(fails > 0 ? 1 : 0);
    }
    static boolean in(int[] p, int[] size) { return size != null && p[0] >= 0 && p[1] >= 0 && p[2] >= 0 && p[0] < size[0] && p[1] < size[1] && p[2] < size[2]; }
}
