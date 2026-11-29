package stodd.core.gen;

import java.util.Locale;
import java.util.regex.Pattern;

/** STODD CORE 3.10: the words of the Log Pose bar (stodd.core.mc.LogPoseText), pure Java so they can be tested. */
public final class PoseWords {
    private PoseWords() { }

    static final Pattern SKY = Pattern.compile("(sky|cloud|aerie|eyrie|heaven|high|float|drift|perch|soar|air)");
    static final Pattern DEEP = Pattern.compile("(sunken|deep|abyss|drowned|trench|grotto|undersea|sunk|pearl|tide)");
    static final String[] WINDS = { "north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west" };

    /** the island's name as the Log Pose says it: a lifted one speaks of the sky, a sunken one of the deep */
    public static String name(LogPoseBrain.Info t) {
        String n = t.name == null ? "?" : t.name;
        String low = n.toLowerCase(Locale.ROOT);
        if (t.sky && !SKY.matcher(low).find()) return n + " in the Clouds";
        if (t.deep && !DEEP.matcher(low).find()) return "Sunken " + n;
        return n;
    }

    /** the compass direction from x,z to tx,tz (north = -z) */
    public static String wind(double x, double z, double tx, double tz) {
        double a = Math.toDegrees(Math.atan2(tx - x, -(tz - z)));
        if (a < 0) a += 360;
        return WINDS[(int) Math.floor((a + 22.5) / 45.0) % 8];
    }
}
