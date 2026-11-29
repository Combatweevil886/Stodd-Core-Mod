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
import jdk.internal.org.objectweb.asm.tree.LdcInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 3.10: the Log Pose bar names only the next island and its direction.
 *   LogPose.tick: the bar (local 12) goes through LogPoseText.bar(bar, player, out) just before
 *                 player.displayClientMessage(bar, true)
 *   LogPose (every method): "names it and gives the distance" -> "names it and the way to it" (the login message)
 * Idempotent: does nothing to a class that already calls LogPoseText.
 * usage: Patch394 <tree>
 */
public class Patch394 {
    static final String CLS = "stodd/core/mc/LogPose", HOOK = "stodd/core/mc/LogPoseText";
    static final String SHOW = "m_5661_", SHOW_DESC = "(Lnet/minecraft/network/chat/Component;Z)V";
    static final String BAR_DESC = "(Lnet/minecraft/network/chat/Component;Lnet/minecraft/server/level/ServerPlayer;Lstodd/core/gen/LogPoseBrain$Out;)"
            + "Lnet/minecraft/network/chat/Component;";

    public static void main(String[] a) throws Exception {
        Path f = Paths.get(a[0]).resolve(CLS + ".class");
        ClassNode c = new ClassNode();
        new ClassReader(Files.readAllBytes(f)).accept(c, ClassReader.EXPAND_FRAMES);
        for (MethodNode m : c.methods)
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(HOOK)) { System.out.println("Patch394: 0 class(es) patched (0 = already done)"); return; }
        MethodNode tick = null;
        for (MethodNode m : c.methods) if (m.name.equals("tick") && m.desc.equals("(Lnet/minecraft/server/level/ServerPlayer;)V")) tick = m;
        if (tick == null) throw new IllegalStateException("no LogPose.tick(ServerPlayer)");
        // the last displayClientMessage(Component, true) of tick, with ALOAD 0, ALOAD 12, ICONST_1 before it
        MethodInsnNode show = null;
        for (AbstractInsnNode i : tick.instructions.toArray())
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).name.equals(SHOW) && ((MethodInsnNode) i).desc.equals(SHOW_DESC)) show = (MethodInsnNode) i;
        if (show == null) throw new IllegalStateException("no displayClientMessage in LogPose.tick");
        AbstractInsnNode one = show.getPrevious(), bar = one.getPrevious(), self = bar.getPrevious();
        if (one.getOpcode() != Opcodes.ICONST_1 || !(bar instanceof VarInsnNode) || ((VarInsnNode) bar).var != 12 || bar.getOpcode() != Opcodes.ALOAD
                || !(self instanceof VarInsnNode) || ((VarInsnNode) self).var != 0)
            throw new IllegalStateException("LogPose.tick: unexpected code before displayClientMessage");
        // out (local 10) must be the brain's Out: check a getfield on it
        boolean outOk = false;
        for (AbstractInsnNode i : tick.instructions.toArray())
            if (i instanceof VarInsnNode && ((VarInsnNode) i).var == 10 && i.getNext() instanceof jdk.internal.org.objectweb.asm.tree.FieldInsnNode
                    && ((jdk.internal.org.objectweb.asm.tree.FieldInsnNode) i.getNext()).owner.equals("stodd/core/gen/LogPoseBrain$Out")) outOk = true;
        if (!outOk) throw new IllegalStateException("LogPose.tick: local 10 is not LogPoseBrain$Out");
        InsnList l = new InsnList();
        l.add(new VarInsnNode(Opcodes.ALOAD, 0));
        l.add(new VarInsnNode(Opcodes.ALOAD, 10));
        l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "bar", BAR_DESC, false));
        tick.instructions.insert(bar, l);
        tick.maxStack += 2;
        new Analyzer<>(new BasicVerifier()).analyze(c.name, tick);
        int texts = 0;
        for (MethodNode m : c.methods)
            for (AbstractInsnNode i : m.instructions.toArray())
                if (i instanceof LdcInsnNode && ((LdcInsnNode) i).cst instanceof String) {
                    String s = (String) ((LdcInsnNode) i).cst;
                    if (s.contains("names it and gives the distance")) { ((LdcInsnNode) i).cst = s.replace("names it and gives the distance", "names it and the way to it"); texts++; }
                }
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Files.write(f, w.toByteArray());
        System.out.println("  " + CLS + ".tick: the bar through LogPoseText.bar; " + texts + " text(s) changed");
        System.out.println("Patch394: 1 class(es) patched");
    }
}
