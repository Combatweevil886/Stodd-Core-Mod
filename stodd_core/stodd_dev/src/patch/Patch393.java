import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import jdk.internal.org.objectweb.asm.ClassReader;
import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.Opcodes;
import jdk.internal.org.objectweb.asm.tree.AbstractInsnNode;
import jdk.internal.org.objectweb.asm.tree.ClassNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 3.9.4: a right click with the Log Pose goes through stodd.core.mc.LogPoseHook, which knows the hand.
 *   LogPoseItem.use (m_7203_)   LogPose.cycle(player, sneaking)  ->  LogPoseHook.use(player, sneaking, hand)
 * (the hand, local 3, is pushed just before the call; nothing else in the method changes). With one Log Pose mode (the
 * default) a right click no longer chimes; a Log Pose in the off hand never reacts to right clicks.
 * Idempotent: does nothing to a class that already calls LogPoseHook (so build.sh can run it every time).
 * usage: Patch393 <tree>
 */
public class Patch393 {
    static final String CLS = "stodd/core/mc/LogPoseItem";
    static final String USE = "m_7203_";
    static final String USE_DESC = "(Lnet/minecraft/world/level/Level;Lnet/minecraft/world/entity/player/Player;Lnet/minecraft/world/InteractionHand;)"
            + "Lnet/minecraft/world/InteractionResultHolder;";
    static final String POSE = "stodd/core/mc/LogPose", HOOK = "stodd/core/mc/LogPoseHook";
    static final String CYCLE_DESC = "(Lnet/minecraft/server/level/ServerPlayer;Z)V";
    static final String HOOK_DESC = "(Lnet/minecraft/server/level/ServerPlayer;ZLjava/lang/Object;)V";

    public static void main(String[] a) throws Exception {
        Path f = Paths.get(a[0]).resolve(CLS + ".class");
        ClassNode c = new ClassNode();
        new ClassReader(Files.readAllBytes(f)).accept(c, ClassReader.EXPAND_FRAMES);
        MethodNode m = null;
        for (MethodNode x : c.methods) if (x.name.equals(USE) && x.desc.equals(USE_DESC)) m = x;
        if (m == null) throw new IllegalStateException(CLS + ": no " + USE + USE_DESC);
        int moved = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (!(i instanceof MethodInsnNode)) continue;
            MethodInsnNode mi = (MethodInsnNode) i;
            if (mi.owner.equals(HOOK)) { System.out.println("Patch393: 0 class(es) patched (0 = already done)"); return; }
            if (mi.getOpcode() == Opcodes.INVOKESTATIC && mi.owner.equals(POSE) && mi.name.equals("cycle") && mi.desc.equals(CYCLE_DESC)) {
                m.instructions.insertBefore(mi, new VarInsnNode(Opcodes.ALOAD, 3));   // the hand
                mi.owner = HOOK; mi.name = "use"; mi.desc = HOOK_DESC;
                moved++;
            }
        }
        if (moved != 1) throw new IllegalStateException(CLS + "." + USE + ": expected one LogPose.cycle call, found " + moved);
        m.maxStack += 1;                                           // the hand (COMPUTE_MAXS recomputes it on writing)
        new Analyzer<>(new BasicVerifier()).analyze(c.name, m);   // stack and locals still add up
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Files.write(f, w.toByteArray());
        System.out.println("  " + CLS + "." + USE + ": LogPoseHook.use(player, sneaking, hand) in place of LogPose.cycle");
        System.out.println("Patch393: 1 class(es) patched");
    }
}
