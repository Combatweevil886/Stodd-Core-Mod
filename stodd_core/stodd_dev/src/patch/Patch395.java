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
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 3.11: the world generator knows the new guardians' structures (the Captain's Wreck, the Ruined Castle).
 *   GuardianPlan.specOf(boss)   first asks GuardianSpecs.specOf(boss); if that knows the boss, its spec is the answer
 * Everything else in GuardianPlan / GuardianSites / GuardianStructure already works from the spec (template, cage, size,
 * foot, pedestal, cage and arena positions), so nothing else changes.
 * Idempotent: does nothing to a class that already calls GuardianSpecs (so build.sh can run it every time).
 * usage: Patch395 <tree>
 */
public class Patch395 {
    static final String CLS = "stodd/core/gen/GuardianPlan";
    static final String SPEC = "Lstodd/core/gen/GuardianPlan$Spec;";
    static final String DESC = "(Ljava/lang/String;)" + SPEC;
    static final String HOOK = "stodd/core/gen/GuardianSpecs";

    public static void main(String[] a) throws Exception {
        Path f = Paths.get(a[0]).resolve(CLS + ".class");
        ClassNode c = new ClassNode();
        new ClassReader(Files.readAllBytes(f)).accept(c, ClassReader.EXPAND_FRAMES);
        MethodNode m = null;
        for (MethodNode x : c.methods) if (x.name.equals("specOf") && x.desc.equals(DESC)) m = x;
        if (m == null) throw new IllegalStateException(CLS + ": no specOf" + DESC);
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(HOOK)) {
                System.out.println("Patch395: 0 class(es) patched (0 = already done)");
                return;
            }
        }
        if ((m.access & Opcodes.ACC_STATIC) == 0) throw new IllegalStateException(CLS + ".specOf is not static");
        // Spec s = GuardianSpecs.specOf(boss); if (s != null) return s;   (s in a new local after the argument)
        int local = m.maxLocals;
        LabelNode go = new LabelNode();
        InsnList in = new InsnList();
        in.add(new VarInsnNode(Opcodes.ALOAD, 0));
        in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "specOf", DESC, false));
        in.add(new VarInsnNode(Opcodes.ASTORE, local));
        in.add(new VarInsnNode(Opcodes.ALOAD, local));
        in.add(new JumpInsnNode(Opcodes.IFNULL, go));
        in.add(new VarInsnNode(Opcodes.ALOAD, local));
        in.add(new InsnNode(Opcodes.ARETURN));
        in.add(go);
        in.add(new FrameNode(Opcodes.F_NEW, 1, new Object[] {"java/lang/String"}, 0, new Object[0]));
        m.instructions.insert(in);
        m.maxLocals = local + 1;
        m.maxStack = Math.max(m.maxStack, 1);
        new Analyzer<>(new BasicVerifier()).analyze(c.name, m);   // stack and locals still add up
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Files.write(f, w.toByteArray());
        System.out.println("  " + CLS + ".specOf: GuardianSpecs.specOf(boss) first");
        System.out.println("Patch395: 1 class(es) patched");
    }
}
