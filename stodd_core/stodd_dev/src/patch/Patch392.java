import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import jdk.internal.org.objectweb.asm.ClassReader;
import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.Opcodes;
import jdk.internal.org.objectweb.asm.tree.AbstractInsnNode;
import jdk.internal.org.objectweb.asm.tree.ClassNode;
import jdk.internal.org.objectweb.asm.tree.InsnList;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 3.9.2: calls the ground tidier at the end of the two pieces that flatten ground, so the terrain round them is
 * blended in and the leaves left floating are cleared.
 *   CellGroundPiece.postProcess (m_213694_)   TidyHook.afterGround(this, level, chunkBox) before every return
 *   GuardianPiece.postProcess (m_213694_)     TidyHook.afterGuardian(this, level, chunkBox) before every return
 * 3.9.3: through stodd.core.mc.TidyHook (Object parameters, catches everything, even Tidy failing to load) instead of
 * calling Tidy directly; a class patched by 3.9.2 has its calls moved over.
 * Runs on the classes in place and does nothing to a class that already calls TidyHook (so build.sh can run it every time).
 * usage: Patch392 <tree>
 */
public class Patch392 {
    static final String TIDY = "stodd/core/mc/Tidy";
    static final String HOOK = "stodd/core/mc/TidyHook";
    static final String HOOK_DESC = "(Ljava/lang/Object;Ljava/lang/Object;Ljava/lang/Object;)V";
    static final String PP = "m_213694_";
    static final String PP_DESC = "(Lnet/minecraft/world/level/WorldGenLevel;Lnet/minecraft/world/level/StructureManager;"
            + "Lnet/minecraft/world/level/chunk/ChunkGenerator;Lnet/minecraft/util/RandomSource;"
            + "Lnet/minecraft/world/level/levelgen/structure/BoundingBox;Lnet/minecraft/world/level/ChunkPos;Lnet/minecraft/core/BlockPos;)V";

    public static void main(String[] a) throws Exception {
        Path tree = Paths.get(a[0]);
        int n = 0;
        n += hook(tree, "stodd/core/mc/CellGroundPiece", "afterGround");
        n += hook(tree, "stodd/core/mc/GuardianPiece", "afterGuardian");
        System.out.println("Patch392: " + n + " class(es) patched (0 = already done)");
    }

    static int hook(Path tree, String cls, String call) throws Exception {
        Path f = tree.resolve(cls + ".class");
        ClassNode c = new ClassNode();
        new ClassReader(Files.readAllBytes(f)).accept(c, ClassReader.EXPAND_FRAMES);
        MethodNode m = null;
        for (MethodNode x : c.methods) if (x.name.equals(PP) && x.desc.equals(PP_DESC)) m = x;
        if (m == null) throw new IllegalStateException(cls + ": no " + PP + PP_DESC);
        int moved = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (!(i instanceof MethodInsnNode)) continue;
            MethodInsnNode mi = (MethodInsnNode) i;
            if (mi.owner.equals(HOOK)) return 0;   // already patched
            if (mi.owner.equals(TIDY) && mi.name.equals(call)) { mi.owner = HOOK; mi.desc = HOOK_DESC; moved++; }   // 3.9.2's direct call
        }
        int returns = 0;
        for (AbstractInsnNode i : moved > 0 ? new AbstractInsnNode[0] : m.instructions.toArray()) {
            if (i.getOpcode() != Opcodes.RETURN) continue;
            InsnList l = new InsnList();
            l.add(new VarInsnNode(Opcodes.ALOAD, 0));
            l.add(new VarInsnNode(Opcodes.ALOAD, 1));
            l.add(new VarInsnNode(Opcodes.ALOAD, 5));
            l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, call, HOOK_DESC, false));
            m.instructions.insertBefore(i, l);   // after any label / frame of the return: jumps to it run the call too
            returns++;
        }
        if (returns == 0 && moved == 0) throw new IllegalStateException(cls + "." + PP + ": no return found");
        new Analyzer<>(new BasicVerifier()).analyze(c.name, m);   // stack and locals still add up
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Files.write(f, w.toByteArray());
        System.out.println("  " + cls + "." + PP + ": TidyHook." + call + (moved > 0 ? " in place of Tidy." + call + " (" + moved + " call(s))" : " before " + returns + " return(s)"));
        return 1;
    }
}
