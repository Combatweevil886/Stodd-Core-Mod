import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import jdk.internal.org.objectweb.asm.ClassReader;
import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.Opcodes;
import jdk.internal.org.objectweb.asm.tree.AbstractInsnNode;
import jdk.internal.org.objectweb.asm.tree.ClassNode;
import jdk.internal.org.objectweb.asm.tree.FieldInsnNode;
import jdk.internal.org.objectweb.asm.tree.InsnList;
import jdk.internal.org.objectweb.asm.tree.FrameNode;
import jdk.internal.org.objectweb.asm.tree.InsnNode;
import jdk.internal.org.objectweb.asm.tree.JumpInsnNode;
import jdk.internal.org.objectweb.asm.tree.LabelNode;
import jdk.internal.org.objectweb.asm.tree.LdcInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 3.12: biome-family islands, no frozen sea round raised islands, Laugh Tale's streams clear of the ring.
 *   RouteClimate.compute        its value goes through IslandClimates.adjust(axis, x, z, value, route) (the island's
 *                               family climate; the thaw round lifted and sunken islands)
 *   SkyDensity.fieldFor         hands the world's SkyField to IslandClimates.track (which islands, lifted or sunk)
 *   LaughTaleFeature (the geometry builder)
 *                               a stream's centre was ringOut + streamR - 1 (its inner edge on the ring's outer edge):
 *                               now ringOut + streamR + IslandClimates.laughStreamGap(); the feature's zone grows by the
 *                               same gap so the streams are still built
 *   StoddRegistry.register      IslandBiomesHook.register(bus) first: the island biome source's codec and its
 *                               ServerAboutToStartEvent listener (Nether and End islands)
 *   CellGridPlacement.isStructureChunk
 *                               OverworldOnly.allowed(state) first: STODD's cell structures never start outside the
 *                               overworld (their biome tag now holds the Nether's and the End's biomes too)
 *   GuardianPlan.<clinit>       DEFAULT_LIST (the road guardians when the config gives none) was still 3.10's
 *                               [ryomengyo_lesser, vihitor_lesser, ryomengyo, vihitor]: now 3.11's
 *                               [ruined_sorcerer, drunken_captain, ryomengyo, vihitor], so the world generator never
 *                               builds a lesser boss's shrine or temple that no script wakes any more
 * Idempotent: a method that already calls IslandClimates is left alone (so build.sh can run it every time).
 * usage: Patch396 <tree>
 */
public class Patch396 {
    static final String HOOK = "stodd/core/gen/IslandClimates";
    static final String DF = "net/minecraft/world/level/levelgen/DensityFunction";
    static final String CTX = DF + "$FunctionContext";
    static int patched = 0;

    public static void main(String[] a) throws Exception {
        Path tree = Paths.get(a[0]);
        routeClimate(tree.resolve("stodd/core/mc/RouteClimate.class"));
        skyDensity(tree.resolve("stodd/core/mc/SkyDensity.class"));
        laughTale(tree.resolve("stodd/core/mc/LaughTaleFeature.class"));
        registry(tree.resolve("stodd/core/mc/StoddRegistry.class"));
        guardianDefaults(tree.resolve("stodd/core/gen/GuardianPlan.class"));
        cellGrid(tree.resolve("stodd/core/mc/CellGridPlacement.class"));
        System.out.println("Patch396: " + patched + " class(es) patched" + (patched == 0 ? " (0 = already done)" : ""));
    }

    static ClassNode read(Path f) throws Exception {
        ClassNode c = new ClassNode();
        new ClassReader(Files.readAllBytes(f)).accept(c, ClassReader.EXPAND_FRAMES);
        return c;
    }

    static void write(Path f, ClassNode c, MethodNode... ms) throws Exception {
        for (MethodNode m : ms) new Analyzer<>(new BasicVerifier()).analyze(c.name, m);
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Files.write(f, w.toByteArray());
        patched++;
    }

    static boolean callsHook(MethodNode m) {
        for (AbstractInsnNode i : m.instructions.toArray())
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(HOOK)) return true;
        return false;
    }

    static MethodNode method(ClassNode c, String name, String desc) {
        for (MethodNode m : c.methods) if (m.name.equals(name) && m.desc.equals(desc)) return m;
        throw new IllegalStateException(c.name + ": no " + name + desc);
    }

    // RouteClimate.compute (m_207386_): return IslandClimates.adjust(axis, ctx.blockX(), ctx.blockZ(), <value>, route)
    static void routeClimate(Path f) throws Exception {
        ClassNode c = read(f);
        MethodNode m = method(c, "m_207386_", "(L" + CTX + ";)D");
        if (callsHook(m)) return;
        int v = m.maxLocals, n = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (i.getOpcode() != Opcodes.DRETURN) continue;
            InsnList in = new InsnList();
            in.add(new VarInsnNode(Opcodes.DSTORE, v));
            in.add(new VarInsnNode(Opcodes.ALOAD, 0));
            in.add(new FieldInsnNode(Opcodes.GETFIELD, c.name, "axis", "I"));
            in.add(new VarInsnNode(Opcodes.ALOAD, 1));
            in.add(new MethodInsnNode(Opcodes.INVOKEINTERFACE, CTX, "m_207115_", "()I", true));
            in.add(new VarInsnNode(Opcodes.ALOAD, 1));
            in.add(new MethodInsnNode(Opcodes.INVOKEINTERFACE, CTX, "m_207113_", "()I", true));
            in.add(new VarInsnNode(Opcodes.DLOAD, v));
            in.add(new VarInsnNode(Opcodes.ALOAD, 0));
            in.add(new FieldInsnNode(Opcodes.GETFIELD, c.name, "route", "Lstodd/core/gen/Route;"));
            in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "adjust", "(IIIDLstodd/core/gen/Route;)D", false));
            m.instructions.insertBefore(i, in);
            n++;
        }
        if (n == 0) throw new IllegalStateException(c.name + ".compute: no dreturn");
        m.maxLocals = v + 2;
        m.maxStack = Math.max(m.maxStack, 7);
        write(f, c, m);
        System.out.println("  " + c.name + ".compute: through IslandClimates.adjust (" + n + " return)");
    }

    // SkyDensity.fieldFor: IslandClimates.track(<the field>) before it is returned
    static void skyDensity(Path f) throws Exception {
        ClassNode c = read(f);
        MethodNode m = method(c, "fieldFor", "(L" + DF + "$Visitor;L" + DF + ";L" + DF + "$NoiseHolder;)Lstodd/core/gen/SkyField;");
        if (callsHook(m)) return;
        int n = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (i.getOpcode() != Opcodes.ARETURN) continue;
            InsnList in = new InsnList();
            in.add(new InsnNode(Opcodes.DUP));
            in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "track", "(Lstodd/core/gen/SkyField;)V", false));
            m.instructions.insertBefore(i, in);
            n++;
        }
        if (n == 0) throw new IllegalStateException(c.name + ".fieldFor: no areturn");
        m.maxStack = Math.max(m.maxStack, 2) + 1;
        write(f, c, m);
        System.out.println("  " + c.name + ".fieldFor: IslandClimates.track (" + n + " return(s))");
    }

    // LaughTaleFeature: the streams' distance from the ring, and the zone
    static void laughTale(Path f) throws Exception {
        ClassNode c = read(f);
        String geo = "stodd/core/mc/LaughTaleFeature$Geo";
        MethodNode m = null;
        for (MethodNode x : c.methods)
            for (AbstractInsnNode i : x.instructions.toArray())
                if (i instanceof FieldInsnNode && i.getOpcode() == Opcodes.PUTFIELD && ((FieldInsnNode) i).owner.equals(geo) && ((FieldInsnNode) i).name.equals("streams")) m = x;
        if (m == null) throw new IllegalStateException(c.name + ": no method sets Geo.streams");
        if (callsHook(m)) return;
        int dist = 0, zone = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (!(i instanceof FieldInsnNode) || !((FieldInsnNode) i).name.equals("ringOut") || i.getOpcode() != Opcodes.GETFIELD) continue;
            // ringOut, aload, getfield streamR, i2d, dadd, dconst_1, dsub     (the stream centre)
            AbstractInsnNode[] s = seq(i, 7);
            if (s != null && isStreamR(s[2]) && s[3].getOpcode() == Opcodes.I2D && s[4].getOpcode() == Opcodes.DADD
                && s[5].getOpcode() == Opcodes.DCONST_1 && s[6].getOpcode() == Opcodes.DSUB) {
                m.instructions.set(s[5], new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "laughStreamGap", "()D", false));
                m.instructions.set(s[6], new InsnNode(Opcodes.DADD));
                dist++;
                continue;
            }
            // ringOut, iconst_2, aload, getfield streamR, imul, i2d, dadd     (the zone)
            s = seq(i, 7);
            if (s != null && s[1].getOpcode() == Opcodes.ICONST_2 && isStreamR(s[3]) && s[4].getOpcode() == Opcodes.IMUL
                && s[5].getOpcode() == Opcodes.I2D && s[6].getOpcode() == Opcodes.DADD) {
                InsnList in = new InsnList();
                in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "laughStreamGap", "()D", false));
                in.add(new InsnNode(Opcodes.DADD));
                m.instructions.insert(s[6], in);
                zone++;
            }
        }
        if (dist != 1 || zone != 1) throw new IllegalStateException(c.name + "." + m.name + ": stream distance found " + dist + "x, zone " + zone + "x (want 1 and 1)");
        m.maxStack = m.maxStack + 2;
        write(f, c, m);
        System.out.println("  " + c.name + "." + m.name + ": streams laughStreamGap() outside the ring, zone as far");
    }

    // StoddRegistry.register(bus): IslandBiomesHook.register(bus) first (the island biome layer: its codec, its listener)
    static void registry(Path f) throws Exception {
        ClassNode c = read(f);
        MethodNode m = method(c, "register", "(Lnet/minecraftforge/eventbus/api/IEventBus;)V");
        for (AbstractInsnNode i : m.instructions.toArray())
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals("stodd/core/mc/IslandBiomesHook")) return;
        InsnList in = new InsnList();
        in.add(new VarInsnNode(Opcodes.ALOAD, 0));
        in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, "stodd/core/mc/IslandBiomesHook", "register", "(Ljava/lang/Object;)V", false));
        m.instructions.insert(in);
        m.maxStack = Math.max(m.maxStack, 1) + 1;
        write(f, c, m);
        System.out.println("  " + c.name + ".register: IslandBiomesHook.register(bus) first");
    }

    // GuardianPlan.<clinit>: the four strings put into DEFAULT_LIST (the array stored by the last putstatic DEFAULT_LIST)
    static void guardianDefaults(Path f) throws Exception {
        ClassNode c = read(f);
        MethodNode m = method(c, "<clinit>", "()V");
        AbstractInsnNode put = null;
        for (AbstractInsnNode i : m.instructions.toArray())
            if (i.getOpcode() == Opcodes.PUTSTATIC && ((FieldInsnNode) i).name.equals("DEFAULT_LIST")) put = i;
        if (put == null) throw new IllegalStateException(c.name + ": no DEFAULT_LIST");
        // the array's strings, last to first, back to the anewarray that made it
        java.util.List<LdcInsnNode> ldcs = new java.util.ArrayList<>();
        for (AbstractInsnNode i = put.getPrevious(); i != null && i.getOpcode() != Opcodes.ANEWARRAY; i = i.getPrevious())
            if (i instanceof LdcInsnNode && ((LdcInsnNode) i).cst instanceof String) ldcs.add(0, (LdcInsnNode) i);
        String[] want = {"ruined_sorcerer", "drunken_captain", "ryomengyo", "vihitor"};
        String[] was = {"ryomengyo_lesser", "vihitor_lesser", "ryomengyo", "vihitor"};
        if (ldcs.size() != 4) throw new IllegalStateException(c.name + ".DEFAULT_LIST: " + ldcs.size() + " strings, not 4");
        boolean done = true, old = true;
        for (int k = 0; k < 4; k++) { done &= want[k].equals(ldcs.get(k).cst); old &= was[k].equals(ldcs.get(k).cst); }
        if (done) return;
        if (!old) throw new IllegalStateException(c.name + ".DEFAULT_LIST is neither 3.10's nor 3.11's list");
        for (int k = 0; k < 4; k++) ldcs.get(k).cst = want[k];
        write(f, c, m);
        System.out.println("  " + c.name + ".DEFAULT_LIST: 3.11's road guardians");
    }

    // CellGridPlacement.isStructureChunk(state, x, z): if (!OverworldOnly.allowed(state)) return false; then as before
    static void cellGrid(Path f) throws Exception {
        ClassNode c = read(f);
        MethodNode m = method(c, "m_214090_", "(Lnet/minecraft/world/level/chunk/ChunkGeneratorStructureState;II)Z");
        for (AbstractInsnNode i : m.instructions.toArray())
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals("stodd/core/mc/OverworldOnly")) return;
        LabelNode go = new LabelNode();
        InsnList in = new InsnList();
        in.add(new VarInsnNode(Opcodes.ALOAD, 1));
        in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, "stodd/core/mc/OverworldOnly", "allowed", "(Ljava/lang/Object;)Z", false));
        in.add(new JumpInsnNode(Opcodes.IFNE, go));
        in.add(new InsnNode(Opcodes.ICONST_0));
        in.add(new InsnNode(Opcodes.IRETURN));
        in.add(go);
        in.add(new FrameNode(Opcodes.F_NEW, 4, new Object[] {c.name, "net/minecraft/world/level/chunk/ChunkGeneratorStructureState", Opcodes.INTEGER, Opcodes.INTEGER}, 0, new Object[0]));
        m.instructions.insert(in);
        m.maxStack = Math.max(m.maxStack, 1) + 1;
        write(f, c, m);
        System.out.println("  " + c.name + ".isStructureChunk: OverworldOnly.allowed(state) first");
    }

    static boolean isStreamR(AbstractInsnNode i) {
        return i instanceof FieldInsnNode && ((FieldInsnNode) i).name.equals("streamR");
    }

    /** n real instructions from i (labels, frames and line numbers skipped), or null */
    static AbstractInsnNode[] seq(AbstractInsnNode i, int n) {
        AbstractInsnNode[] out = new AbstractInsnNode[n];
        int k = 0;
        for (AbstractInsnNode x = i; x != null && k < n; x = x.getNext()) if (x.getOpcode() >= 0) out[k++] = x;
        return k == n ? out : null;
    }
}
