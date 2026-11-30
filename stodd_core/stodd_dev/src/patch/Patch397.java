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
import jdk.internal.org.objectweb.asm.tree.IntInsnNode;
import jdk.internal.org.objectweb.asm.tree.LdcInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 3.12.1: a sky island's Knock-Up Streams outside its cloud sea.
 *   SkyField.skyStreams   a stream's centre was (the island's land along its direction) + radius + 10, and a spot farther
 *                         from land than max(radius + 12, cloudWidth - radius) was refused - inside the clouds, always.
 *                         Now the distance is SkyStreams.along(field, island, cos, sin, land, radius) and the test is
 *                         SkyStreams.check(distanceToLand, field, radius): outside the cloud sea by skyIslands.streamGap.
 * Idempotent: a method that already calls SkyStreams is left alone (so build.sh can run it every time).
 * usage: Patch397 <tree>
 */
public class Patch397 {
    static final String HOOK = "stodd/core/gen/SkyStreams";
    static final String SF = "stodd/core/gen/SkyField";
    static final String ISL = "stodd/core/gen/IslandFinder$Island";
    static int patched = 0;

    public static void main(String[] a) throws Exception {
        Path tree = Paths.get(a[0]);
        skyStreams(tree.resolve("stodd/core/gen/SkyField.class"));
        System.out.println("Patch397: " + patched + " class(es) patched" + (patched == 0 ? " (0 = already done)" : ""));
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

    static MethodNode method(ClassNode c, String name, String desc) {
        for (MethodNode m : c.methods) if (m.name.equals(name) && m.desc.equals(desc)) return m;
        throw new IllegalStateException(c.name + ": no " + name + desc);
    }

    static boolean callsHook(MethodNode m) {
        for (AbstractInsnNode i : m.instructions.toArray())
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(HOOK)) return true;
        return false;
    }

    /** n real instructions from i (labels, frames and line numbers skipped), or null */
    static AbstractInsnNode[] seq(AbstractInsnNode i, int n) {
        AbstractInsnNode[] out = new AbstractInsnNode[n];
        int k = 0;
        for (AbstractInsnNode x = i; x != null && k < n; x = x.getNext()) if (x.getOpcode() >= 0) out[k++] = x;
        return k == n ? out : null;
    }

    static boolean isCall(AbstractInsnNode i, String owner, String name) {
        return i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(owner) && ((MethodInsnNode) i).name.equals(name);
    }

    static int var(AbstractInsnNode i, int op) {
        return i != null && i.getOpcode() == op ? ((VarInsnNode) i).var : -1;
    }

    static void skyStreams(Path f) throws Exception {
        ClassNode c = read(f);
        MethodNode m = method(c, "skyStreams", "(L" + ISL + ";)Ljava/util/List;");
        if (callsHook(m)) return;
        // the direction's cos and sin: Math.cos(...) dstore n, Math.sin(...) dstore m
        int cos = -1, sin = -1;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            AbstractInsnNode[] s = seq(i, 2);
            if (s == null) continue;
            if (isCall(s[0], "java/lang/Math", "cos") && cos < 0) cos = var(s[1], Opcodes.DSTORE);
            if (isCall(s[0], "java/lang/Math", "sin") && sin < 0) sin = var(s[1], Opcodes.DSTORE);
        }
        if (cos < 0 || sin < 0) throw new IllegalStateException(c.name + ".skyStreams: the direction's cos / sin not found");
        int dist = 0, test = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            // dload land, iload r, i2d, dadd, ldc 10.0, dadd     (the centre's distance)
            AbstractInsnNode[] s = seq(i, 6);
            if (s != null && s[0].getOpcode() == Opcodes.DLOAD && s[1].getOpcode() == Opcodes.ILOAD && s[2].getOpcode() == Opcodes.I2D
                && s[3].getOpcode() == Opcodes.DADD && s[4] instanceof LdcInsnNode && Double.valueOf(10.0).equals(((LdcInsnNode) s[4]).cst)
                && s[5].getOpcode() == Opcodes.DADD) {
                int land = ((VarInsnNode) s[0]).var, r = ((VarInsnNode) s[1]).var;
                InsnList in = new InsnList();
                in.add(new VarInsnNode(Opcodes.ALOAD, 0));
                in.add(new VarInsnNode(Opcodes.ALOAD, 1));
                in.add(new VarInsnNode(Opcodes.DLOAD, cos));
                in.add(new VarInsnNode(Opcodes.DLOAD, sin));
                in.add(new VarInsnNode(Opcodes.DLOAD, land));
                in.add(new VarInsnNode(Opcodes.ILOAD, r));
                in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "along", "(L" + SF + ";L" + ISL + ";DDDI)D", false));
                m.instructions.insertBefore(s[0], in);
                for (AbstractInsnNode x : s) m.instructions.remove(x);
                dist++;
                continue;
            }
            // distanceToLand(...), iload r, bipush 12, iadd, aload 0, getfield p, getfield cloudWidth, iload r, isub,
            // Math.max(II), i2d, dcmpl
            if (!isCall(i, SF, "distanceToLand")) continue;
            s = seq(i, 12);
            if (s != null && s[1].getOpcode() == Opcodes.ILOAD && s[2] instanceof IntInsnNode && ((IntInsnNode) s[2]).operand == 12
                && s[3].getOpcode() == Opcodes.IADD && s[4].getOpcode() == Opcodes.ALOAD
                && s[6] instanceof FieldInsnNode && ((FieldInsnNode) s[6]).name.equals("cloudWidth")
                && s[8].getOpcode() == Opcodes.ISUB && isCall(s[9], "java/lang/Math", "max") && s[10].getOpcode() == Opcodes.I2D
                && s[11].getOpcode() == Opcodes.DCMPL) {
                int r = ((VarInsnNode) s[1]).var;
                InsnList in = new InsnList();
                in.add(new VarInsnNode(Opcodes.ALOAD, 0));
                in.add(new VarInsnNode(Opcodes.ILOAD, r));
                in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "check", "(DL" + SF + ";I)I", false));
                m.instructions.insert(s[0], in);
                for (int k = 1; k < 12; k++) m.instructions.remove(s[k]);
                test++;
            }
        }
        if (dist != 1 || test != 1) throw new IllegalStateException(c.name + ".skyStreams: stream distance found " + dist + "x, the land test " + test + "x (want 1 and 1)");
        m.maxStack = m.maxStack + 8;
        write(f, c, m);
        System.out.println("  " + c.name + ".skyStreams: SkyStreams.along / check (outside the cloud sea)");
    }
}
