package stodd.core.gen;

/**
 * STODD Core 3.11: the structures of the Road Poneglyph guardians that came after the temple and the shrine.
 * GuardianPlan.specOf asks here first (Patch395), so the world generator builds them like the other two.
 * <pre>
 *   drunken_captain   the Captain's Wreck: a galleon run aground in the island's sand; the Captain's Keg in his cabin
 *   ruined_sorcerer   the Ruined Castle: broken walls and towers round a roofless throne hall; the Bride's Coffin
 *                     before the throne, four soul-fire wards round it; the caged stone in the courtyard
 * </pre>
 * Both are 47 x 47 with three ground layers (template y 0-2), so the courtyard (foot) is template y 3. The pedestal, cage
 * and arena are template coordinates, the same numbers as SPEC in 70_road_guardians.js (tools/gen_guard_sites.py
 * builds the templates and checks the pedestal block and the room for the cage).
 * Pure Java, no Minecraft: tested by test/GuardTest.java.
 */
public final class GuardianSpecs {
    private GuardianSpecs() { }

    public static final GuardianPlan.Spec WRECK = new GuardianPlan.Spec("wreck", "stodd:isle/guard_wreck", "stodd:isle/guard_cage_shrine",
        47, 3, 40, 16, new int[] {9, 10, 23}, new int[] {23, 3, 21}, new int[] {23, 3, 23});
    public static final GuardianPlan.Spec CASTLE = new GuardianPlan.Spec("castle", "stodd:isle/guard_castle", "stodd:isle/guard_cage_shrine",
        47, 3, 40, 16, new int[] {23, 4, 13}, new int[] {15, 3, 29}, new int[] {23, 3, 20});

    /** The guardian bosses this class knows. */
    public static final String[] BOSSES = {"drunken_captain", "ruined_sorcerer"};

    /** The structure of this boss, or null for one this class does not know (GuardianPlan's own then). */
    public static GuardianPlan.Spec specOf(String boss) {
        if (boss == null) return null;
        if (boss.equals("drunken_captain")) return WRECK;
        if (boss.equals("ruined_sorcerer")) return CASTLE;
        return null;
    }
}
