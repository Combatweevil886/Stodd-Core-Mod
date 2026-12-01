import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import jdk.internal.org.objectweb.asm.ClassReader;
import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.Opcodes;
import jdk.internal.org.objectweb.asm.tree.AbstractInsnNode;
import jdk.internal.org.objectweb.asm.tree.ClassNode;
import jdk.internal.org.objectweb.asm.tree.FrameNode;
import jdk.internal.org.objectweb.asm.tree.InsnList;
import jdk.internal.org.objectweb.asm.tree.InsnNode;
import jdk.internal.org.objectweb.asm.tree.JumpInsnNode;
import jdk.internal.org.objectweb.asm.tree.LabelNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 4.0: Eureka: Smooth Sailing is built in, and the one jar must still load in a pack without Eureka! Ships.
 *   SmoothSailing.<init>: right after super(), {@code if (!stodd.core.bundle.Bundled.smoothSailing()) return;}
 * so without Eureka it registers no config, no events, no commands and no client hooks (its mixins are already skipped by
 * its own plugin when their targets are missing).
 * Idempotent: does nothing to a constructor that already calls Bundled (build.sh runs it every time).
 * usage: PatchSmoothGate <tree>
 */
public class PatchSmoothGate {
    static final String CLS = "com/combatweevil886/smoothsailing/SmoothSailing";
    static final String GATE = "stodd/core/bundle/Bundled";

    public static void main(String[] a) throws Exception {
        Path f = Paths.get(a[0]).resolve(CLS + ".class");
        ClassNode c = new ClassNode();
        new ClassReader(Files.readAllBytes(f)).accept(c, ClassReader.EXPAND_FRAMES);
        MethodNode m = null;
        for (MethodNode x : c.methods) if (x.name.equals("<init>") && x.desc.equals("()V")) m = x;
        if (m == null) throw new IllegalStateException(CLS + ": no <init>()V");
        MethodInsnNode sup = null;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (!(i instanceof MethodInsnNode)) continue;
            MethodInsnNode mi = (MethodInsnNode) i;
            if (mi.owner.equals(GATE)) { System.out.println("PatchSmoothGate: 0 class(es) patched (0 = already done)"); return; }
            if (sup == null && mi.getOpcode() == Opcodes.INVOKESPECIAL && mi.owner.equals("java/lang/Object") && mi.name.equals("<init>")) sup = mi;
        }
        if (sup == null) throw new IllegalStateException(CLS + ".<init>: no super() call");
        LabelNode on = new LabelNode();
        InsnList in = new InsnList();
        in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, GATE, "smoothSailing", "()Z", false));
        in.add(new JumpInsnNode(Opcodes.IFNE, on));
        in.add(new InsnNode(Opcodes.RETURN));
        in.add(on);
        in.add(new FrameNode(Opcodes.F_NEW, 1, new Object[] { CLS }, 0, new Object[0]));
        m.instructions.insert(sup, in);
        m.maxStack = Math.max(m.maxStack, 1);
        new Analyzer<>(new BasicVerifier()).analyze(c.name, m);
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Files.write(f, w.toByteArray());
        System.out.println("  " + CLS + ".<init>: returns at once unless Bundled.smoothSailing() (Eureka! Ships installed)");
        System.out.println("PatchSmoothGate: 1 class(es) patched");
    }
}
