import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import jdk.internal.org.objectweb.asm.ClassReader;
import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.Opcodes;
import jdk.internal.org.objectweb.asm.tree.AbstractInsnNode;
import jdk.internal.org.objectweb.asm.tree.ClassNode;
import jdk.internal.org.objectweb.asm.tree.InsnList;
import jdk.internal.org.objectweb.asm.tree.InsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 4.0 (world generation):
 *   WorldRules.themeAt   renamed stodd$rawTheme (public); a new themeAt returns Variety.themeAt(this, x, z, seed): no two
 *                        route islands in a row of the same type (cities count as one type).
 *   SkyField.isLifted    its roll goes through Variety.lift(v, this, island): no two lifted islands in a row.
 *   SkyField.domeOf      Route.maySink(island) becomes Variety.maySink(this, island): no two sunken islands in a row.
 *   SkyField.cloudCell   the cloud collar round a Knock-Up Stream (CloudShore.streamCloud) becomes SkyBridges.collar
 *                        (none), and every column's cloud goes through SkyBridges.column(this, island, x, z, cloud): a
 *                        cloud bridge from each stream to the island's cloud sea, open air on every other side.
 * Idempotent (each part checks for its own call).
 * usage: Patch400W <tree>
 */
public class Patch400W {
    static final String V = "stodd/core/gen/Variety";
    static final String B = "stodd/core/gen/SkyBridges";
    static final String SF = "stodd/core/gen/SkyField";
    static final String WR = "stodd/core/gen/WorldRules";
    static final String TH = "stodd/core/gen/WorldRules$Theme";
    static final String ISL = "stodd/core/gen/IslandFinder$Island";
    static int patched = 0;

    public static void main(String[] a) throws Exception {
        Path tree = Paths.get(a[0]);
        worldRules(tree.resolve("stodd/core/gen/WorldRules.class"));
        skyField(tree.resolve("stodd/core/gen/SkyField.class"));
        System.out.println("Patch400W: " + patched + " class(es) patched" + (patched == 0 ? " (0 = already done)" : ""));
    }

    static ClassNode read(Path f) throws Exception {
        ClassNode c = new ClassNode();
        new ClassReader(Files.readAllBytes(f)).accept(c, ClassReader.EXPAND_FRAMES);
        return c;
    }

    static void write(Path f, ClassNode c) throws Exception {
        for (MethodNode m : c.methods) if (m.instructions.size() > 0) new Analyzer<>(new BasicVerifier()).analyze(c.name, m);
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Files.write(f, w.toByteArray());
        patched++;
    }

    static MethodNode method(ClassNode c, String name, String desc) {
        for (MethodNode m : c.methods) if (m.name.equals(name) && m.desc.equals(desc)) return m;
        return null;
    }

    static boolean calls(MethodNode m, String owner, String name) {
        for (AbstractInsnNode i : m.instructions.toArray())
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(owner) && ((MethodInsnNode) i).name.equals(name)) return true;
        return false;
    }

    static void worldRules(Path f) throws Exception {
        ClassNode c = read(f);
        String desc = "(III)L" + TH + ";";
        if (method(c, "stodd$rawTheme", desc) != null) return;
        MethodNode old = method(c, "themeAt", desc);
        if (old == null) throw new IllegalStateException(c.name + ": no themeAt" + desc);
        old.name = "stodd$rawTheme";
        old.access = Opcodes.ACC_PUBLIC;
        MethodNode m = new MethodNode(Opcodes.ACC_PUBLIC, "themeAt", desc, null, null);
        InsnList in = m.instructions;
        in.add(new VarInsnNode(Opcodes.ALOAD, 0));
        in.add(new VarInsnNode(Opcodes.ILOAD, 1));
        in.add(new VarInsnNode(Opcodes.ILOAD, 2));
        in.add(new VarInsnNode(Opcodes.ILOAD, 3));
        in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, V, "themeAt", "(L" + WR + ";III)L" + TH + ";", false));
        in.add(new InsnNode(Opcodes.ARETURN));
        m.maxStack = 4;
        m.maxLocals = 4;
        c.methods.add(m);
        write(f, c);
        System.out.println("  " + c.name + ".themeAt -> Variety.themeAt (the old roll is stodd$rawTheme)");
    }

    static void skyField(Path f) throws Exception {
        ClassNode c = read(f);
        boolean any = false;
        // isLifted: ... iconst_1 / iconst_0, istore_3  ->  ..., aload_0, aload_1, Variety.lift, istore_3
        MethodNode m = method(c, "isLifted", "(L" + ISL + ";)Z");
        if (m == null) throw new IllegalStateException("SkyField.isLifted not found");
        if (!calls(m, V, "lift")) {
            int n = 0;
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i.getOpcode() == Opcodes.ISTORE && ((VarInsnNode) i).var == 3) {
                    InsnList in = new InsnList();
                    in.add(new VarInsnNode(Opcodes.ALOAD, 0));
                    in.add(new VarInsnNode(Opcodes.ALOAD, 1));
                    in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, V, "lift", "(IL" + SF + ";L" + ISL + ";)I", false));
                    m.instructions.insertBefore(i, in);
                    n++;
                }
            if (n != 1) throw new IllegalStateException("SkyField.isLifted: istore_3 found " + n + "x (want 1)");
            m.maxStack += 3;
            any = true;
        }
        // domeOf: aload_1, Route.maySink(island)  ->  aload_0, aload_1, Variety.maySink(field, island)
        m = method(c, "domeOf", "(L" + ISL + ";)L" + SF + "$Dome;");
        if (m == null) throw new IllegalStateException("SkyField.domeOf not found");
        if (!calls(m, V, "maySink")) {
            int n = 0;
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals("stodd/core/gen/Route") && ((MethodInsnNode) i).name.equals("maySink")) {
                    AbstractInsnNode p = i.getPrevious();
                    while (p != null && p.getOpcode() < 0) p = p.getPrevious();
                    if (p == null || p.getOpcode() != Opcodes.ALOAD || ((VarInsnNode) p).var != 1) throw new IllegalStateException("domeOf: maySink's argument is not aload_1");
                    m.instructions.insertBefore(p, new VarInsnNode(Opcodes.ALOAD, 0));
                    m.instructions.set(i, new MethodInsnNode(Opcodes.INVOKESTATIC, V, "maySink", "(L" + SF + ";L" + ISL + ";)Z", false));
                    n++;
                }
            if (n != 1) throw new IllegalStateException("SkyField.domeOf: Route.maySink found " + n + "x (want 1)");
            m.maxStack += 1;
            any = true;
        }
        // cloudCell: CloudShore.streamCloud -> SkyBridges.collar; before the column's "if (cloud == 0) continue" (iload v,
        // ifne) the cloud goes through SkyBridges.column(this, island, x, z, cloud)
        m = method(c, "cloudCell", "(III)L" + SF + "$CloudCell;");
        if (m == null) throw new IllegalStateException("SkyField.cloudCell not found");
        if (!calls(m, B, "column")) {
            int sc = 0, col = 0, cloud = -1;
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals("stodd/core/gen/CloudShore") && ((MethodInsnNode) i).name.equals("streamCloud")) {
                    m.instructions.set(i, new MethodInsnNode(Opcodes.INVOKESTATIC, B, "collar", "(L" + SF + ";III)I", false));
                    AbstractInsnNode s = i.getNext();
                    sc++;
                }
            // the variable streamCloud's result goes into is the column's cloud flag
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(B) && ((MethodInsnNode) i).name.equals("collar")) {
                    AbstractInsnNode s = i.getNext();
                    while (s != null && s.getOpcode() < 0) s = s.getNext();
                    if (s != null && s.getOpcode() == Opcodes.ISTORE) cloud = ((VarInsnNode) s).var;
                    // the island, x and z handed to streamCloud: aload 0, iload x, iload z, iload cloud before the call
                }
            if (sc != 1 || cloud < 0) throw new IllegalStateException("SkyField.cloudCell: streamCloud found " + sc + "x, its flag " + cloud);
            // x and z: the two iloads just before "iload cloud" in front of the call
            int vx = -1, vz = -1;
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(B)) {
                    AbstractInsnNode[] back = new AbstractInsnNode[3];
                    AbstractInsnNode p = i.getPrevious();
                    for (int k = 2; k >= 0 && p != null; ) { if (p.getOpcode() >= 0) back[k--] = p; p = p.getPrevious(); }
                    vx = ((VarInsnNode) back[0]).var; vz = ((VarInsnNode) back[1]).var;
                }
            // the island: the aload n right before "invokevirtual cloudTop" (int top = cloudTop(island))
            int vi = -1;
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i instanceof MethodInsnNode && ((MethodInsnNode) i).name.equals("cloudTop")) {
                    AbstractInsnNode p = i.getPrevious();
                    while (p != null && p.getOpcode() < 0) p = p.getPrevious();
                    vi = ((VarInsnNode) p).var;
                }
            for (AbstractInsnNode i : m.instructions.toArray()) {
                if (i.getOpcode() != Opcodes.ILOAD || ((VarInsnNode) i).var != cloud) continue;
                AbstractInsnNode s = i.getNext();
                while (s != null && s.getOpcode() < 0) s = s.getNext();
                if (s == null || s.getOpcode() != Opcodes.IFNE) continue;
                InsnList in = new InsnList();
                in.add(new VarInsnNode(Opcodes.ALOAD, 0));
                in.add(new VarInsnNode(Opcodes.ALOAD, vi));
                in.add(new VarInsnNode(Opcodes.ILOAD, vx));
                in.add(new VarInsnNode(Opcodes.ILOAD, vz));
                in.add(new VarInsnNode(Opcodes.ILOAD, cloud));
                in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, B, "column", "(L" + SF + ";L" + ISL + ";III)I", false));
                in.add(new VarInsnNode(Opcodes.ISTORE, cloud));
                m.instructions.insertBefore(i, in);
                col++;
            }
            if (col != 1 || vi < 0) throw new IllegalStateException("SkyField.cloudCell: the column test found " + col + "x (want 1), island var " + vi);
            m.maxStack += 6;
            any = true;
        }
        if (any) {
            write(f, c);
            System.out.println("  " + c.name + ": isLifted / domeOf through Variety, cloudCell through SkyBridges");
        }
    }
}
