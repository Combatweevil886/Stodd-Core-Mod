import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ListIterator;

import jdk.internal.org.objectweb.asm.ClassReader;
import jdk.internal.org.objectweb.asm.ClassWriter;
import jdk.internal.org.objectweb.asm.Opcodes;
import jdk.internal.org.objectweb.asm.Type;
import jdk.internal.org.objectweb.asm.tree.AbstractInsnNode;
import jdk.internal.org.objectweb.asm.tree.ClassNode;
import jdk.internal.org.objectweb.asm.tree.FieldInsnNode;
import jdk.internal.org.objectweb.asm.tree.FrameNode;
import jdk.internal.org.objectweb.asm.tree.InsnList;
import jdk.internal.org.objectweb.asm.tree.InsnNode;
import jdk.internal.org.objectweb.asm.tree.JumpInsnNode;
import jdk.internal.org.objectweb.asm.tree.LabelNode;
import jdk.internal.org.objectweb.asm.tree.LdcInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.TypeInsnNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;

/**
 * STODD Core 3.9.0: hooks the content definitions (stodd.core.content) into the 3.8.8 classes. Every patch looks for the
 * exact instructions it changes and stops with an error if they are not there, so it can never half-apply.
 * usage: Patch390 <classes dir of 3.8.8 (read)> <out dir (written)>
 *
 *  StoddConfig.load        Content.init(root) first (reads config/stodd/content)
 *  StoddConfig.value       Content.value(root, path) first: a content setting wins over the .toml
 *  StoddConfig.read        an unknown .toml key that the content owns goes to Content.adopt (moved, not "unknown")
 *  StoddConfig.write       Content.beforeWrite() first (saves the adopted settings before the .toml loses them)
 *  StoddConfig.set/reset   a content-owned setting gets a message that points at config/stodd/content
 *  SkyField.isLifted       the sky share of the island's TYPE (TypeRules.sky) instead of the plain share
 *  SkyField.domeOf         the sunken share of the island's TYPE (TypeRules.deep)
 *  WorldRules$Theme.isCity a city by the type's kind (TypeRules.isCity) instead of an id starting with "city"
 */
public class Patch390 {
    static final String CONTENT = "stodd/core/content/Content";
    static final String RULES = "stodd/core/content/TypeRules";
    static final String CFG = "stodd/core/config/StoddConfig";

    public static void main(String[] a) throws IOException {
        Path in = Paths.get(a[0]), out = Paths.get(a[1]);
        patch(in, out, CFG, Patch390::stoddConfig);
        patch(in, out, "stodd/core/gen/SkyField", Patch390::skyField);
        patch(in, out, "stodd/core/gen/WorldRules$Theme", Patch390::theme);
        System.out.println("patched 3 classes");
    }

    interface P { void run(ClassNode c); }

    static void patch(Path in, Path out, String name, P p) throws IOException {
        byte[] b = Files.readAllBytes(in.resolve(name + ".class"));
        ClassNode c = new ClassNode();
        new ClassReader(b).accept(c, ClassReader.EXPAND_FRAMES);
        p.run(c);
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        c.accept(w);
        Path f = out.resolve(name + ".class");
        Files.createDirectories(f.getParent());
        Files.write(f, w.toByteArray());
    }

    static MethodNode method(ClassNode c, String name, String desc) {
        for (MethodNode m : c.methods) if (m.name.equals(name) && m.desc.equals(desc)) return m;
        throw new IllegalStateException(c.name + "." + name + desc + " not found");
    }

    static AbstractInsnNode first(MethodNode m) {
        AbstractInsnNode n = m.instructions.getFirst();
        while (n != null && n.getOpcode() < 0) n = n.getNext();
        return n;
    }

    static AbstractInsnNode real(AbstractInsnNode n, int dir) {
        n = dir > 0 ? n.getNext() : n.getPrevious();
        while (n != null && n.getOpcode() < 0) n = dir > 0 ? n.getNext() : n.getPrevious();
        return n;
    }

    // ------------------------------------------------------------------ StoddConfig

    static void stoddConfig(ClassNode c) {
        // load(Path): Content.init(root) first
        MethodNode load = method(c, "load", "(Ljava/nio/file/Path;)L" + CFG + ";");
        InsnList l = new InsnList();
        l.add(new VarInsnNode(Opcodes.ALOAD, 0));
        l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, CONTENT, "init", "(Ljava/nio/file/Path;)V", false));
        load.instructions.insertBefore(first(load), l);

        // value(String): a content setting first
        MethodNode value = method(c, "value", "(Ljava/lang/String;)Ljava/lang/Object;");
        AbstractInsnNode start = first(value);
        LabelNode orig = new LabelNode();
        l = new InsnList();
        l.add(new VarInsnNode(Opcodes.ALOAD, 0));
        l.add(new FieldInsnNode(Opcodes.GETFIELD, CFG, "root", "Ljava/nio/file/Path;"));
        l.add(new VarInsnNode(Opcodes.ALOAD, 1));
        l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, CONTENT, "value", "(Ljava/nio/file/Path;Ljava/lang/String;)Ljava/lang/Object;", false));
        l.add(new InsnNode(Opcodes.DUP));
        l.add(new FieldInsnNode(Opcodes.GETSTATIC, CONTENT, "NONE", "Ljava/lang/Object;"));
        l.add(new JumpInsnNode(Opcodes.IF_ACMPEQ, orig));
        l.add(new InsnNode(Opcodes.ARETURN));
        l.add(orig);
        l.add(new FrameNode(Opcodes.F_NEW, 2, new Object[]{CFG, "java/lang/String"}, 1, new Object[]{"java/lang/Object"}));
        l.add(new InsnNode(Opcodes.POP));
        value.instructions.insertBefore(start, l);

        // isSet(String): true for a content setting too
        MethodNode isSet = method(c, "isSet", "(Ljava/lang/String;)Z");
        start = first(isSet);
        orig = new LabelNode();
        l = new InsnList();
        l.add(new VarInsnNode(Opcodes.ALOAD, 0));
        l.add(new FieldInsnNode(Opcodes.GETFIELD, CFG, "root", "Ljava/nio/file/Path;"));
        l.add(new VarInsnNode(Opcodes.ALOAD, 1));
        l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, CONTENT, "value", "(Ljava/nio/file/Path;Ljava/lang/String;)Ljava/lang/Object;", false));
        l.add(new FieldInsnNode(Opcodes.GETSTATIC, CONTENT, "NONE", "Ljava/lang/Object;"));
        l.add(new JumpInsnNode(Opcodes.IF_ACMPEQ, orig));
        l.add(new InsnNode(Opcodes.ICONST_1));
        l.add(new InsnNode(Opcodes.IRETURN));
        l.add(orig);
        l.add(new FrameNode(Opcodes.F_NEW, 2, new Object[]{CFG, "java/lang/String"}, 0, new Object[0]));
        isSet.instructions.insertBefore(start, l);

        // write(Spec): save the adopted settings first
        MethodNode write = method(c, "write", "(Lstodd/core/config/StoddConfig$Spec;)V");
        write.instructions.insertBefore(first(write), new MethodInsnNode(Opcodes.INVOKESTATIC, CONTENT, "beforeWrite", "()V", false));

        // read(boolean): at "unknown.get(spec.name).put(key, value)", an owned key goes to Content.adopt instead
        MethodNode read = method(c, "read", "(Z)V");
        int done = 0;
        for (ListIterator<AbstractInsnNode> it = read.instructions.iterator(); it.hasNext(); ) {
            AbstractInsnNode n = it.next();
            if (!(n instanceof FieldInsnNode) || n.getOpcode() != Opcodes.GETFIELD || !((FieldInsnNode) n).name.equals("unknown")) continue;
            // the put of an unknown entry: GETFIELD unknown ... MAP.get, CHECKCAST Map, ALOAD entry, getKey ...
            AbstractInsnNode x = n;
            int entryVar = -1;
            for (int k = 0; k < 6 && x != null; k++) {
                x = real(x, 1);
                if (x instanceof VarInsnNode && x.getOpcode() == Opcodes.ALOAD) {
                    AbstractInsnNode y = real(x, 1);
                    if (y instanceof MethodInsnNode && ((MethodInsnNode) y).owner.equals("java/util/Map$Entry") && ((MethodInsnNode) y).name.equals("getKey")) {
                        entryVar = ((VarInsnNode) x).var;
                        break;
                    }
                }
            }
            if (entryVar < 0) continue;
            AbstractInsnNode thisLoad = real(n, -1);
            if (!(thisLoad instanceof VarInsnNode) || ((VarInsnNode) thisLoad).var != 0) throw new IllegalStateException("read: no ALOAD 0 before GETFIELD unknown");
            // the loop head: where the GOTO after the note jumps back to
            AbstractInsnNode g = n;
            while (g != null && g.getOpcode() != Opcodes.GOTO) g = g.getNext();
            if (g == null) throw new IllegalStateException("read: no GOTO after the unknown-key branch");
            LabelNode head = ((JumpInsnNode) g).label;
            l = new InsnList();
            l.add(new VarInsnNode(Opcodes.ALOAD, entryVar));
            l.add(new MethodInsnNode(Opcodes.INVOKEINTERFACE, "java/util/Map$Entry", "getKey", "()Ljava/lang/Object;", true));
            l.add(new TypeInsnNode(Opcodes.CHECKCAST, "java/lang/String"));
            l.add(new VarInsnNode(Opcodes.ALOAD, entryVar));
            l.add(new MethodInsnNode(Opcodes.INVOKEINTERFACE, "java/util/Map$Entry", "getValue", "()Ljava/lang/Object;", true));
            l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, CONTENT, "adopt", "(Ljava/lang/String;Ljava/lang/Object;)Z", false));
            l.add(new JumpInsnNode(Opcodes.IFNE, head));
            read.instructions.insertBefore(thisLoad, l);
            done++;
            break;
        }
        if (done != 1) throw new IllegalStateException("read: the unknown-key branch was not found");
        // ...and a file that had owned settings is rewritten without them: "if (write && changed && !broken)" ->
        // "changed" becomes Content.mustWrite(changed)
        done = 0;
        for (ListIterator<AbstractInsnNode> it = read.instructions.iterator(); it.hasNext(); ) {
            AbstractInsnNode n = it.next();
            if (!(n instanceof FieldInsnNode) || !((FieldInsnNode) n).name.equals("broken")) continue;
            AbstractInsnNode t0 = real(n, -1), j2 = real(t0, -1), ch = real(j2, -1), j1 = real(ch, -1), w1 = real(j1, -1);
            if (t0 == null || t0.getOpcode() != Opcodes.ALOAD || j2.getOpcode() != Opcodes.IFEQ || ch.getOpcode() != Opcodes.ILOAD
                    || j1.getOpcode() != Opcodes.IFEQ || w1.getOpcode() != Opcodes.ILOAD || ((VarInsnNode) w1).var != 1) continue;
            read.instructions.insert(ch, new MethodInsnNode(Opcodes.INVOKESTATIC, CONTENT, "mustWrite", "(Z)Z", false));
            done++;
            break;
        }
        if (done != 1) throw new IllegalStateException("read: the write decision was not found");

        // set / reset: a content-owned setting points at the content folder
        for (MethodNode m : c.methods) {
            boolean set = m.name.equals("set") && m.desc.equals("(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;");
            boolean reset = m.name.equals("reset") && m.desc.equals("(Ljava/lang/String;)Ljava/lang/String;");
            if (!set && !reset) continue;
            start = first(m);
            orig = new LabelNode();
            l = new InsnList();
            l.add(new VarInsnNode(Opcodes.ALOAD, 0));
            l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, CONTENT, "ownedMessage", "(Ljava/lang/String;)Ljava/lang/String;", false));
            l.add(new InsnNode(Opcodes.DUP));
            l.add(new JumpInsnNode(Opcodes.IFNULL, orig));
            l.add(new TypeInsnNode(Opcodes.NEW, "java/lang/IllegalArgumentException"));
            l.add(new InsnNode(Opcodes.DUP_X1));
            l.add(new InsnNode(Opcodes.SWAP));
            l.add(new MethodInsnNode(Opcodes.INVOKESPECIAL, "java/lang/IllegalArgumentException", "<init>", "(Ljava/lang/String;)V", false));
            l.add(new InsnNode(Opcodes.ATHROW));
            l.add(orig);
            Object[] locals = set ? new Object[]{"java/lang/String", "java/lang/String"} : new Object[]{"java/lang/String"};
            l.add(new FrameNode(Opcodes.F_NEW, locals.length, locals, 1, new Object[]{"java/lang/String"}));
            l.add(new InsnNode(Opcodes.POP));
            m.instructions.insertBefore(start, l);
        }
    }

    // ------------------------------------------------------------------ SkyField

    static void skyField(ClassNode c) {
        replaceShare(method(c, "isLifted", "(Lstodd/core/gen/IslandFinder$Island;)Z"), "chance", "sky");
        replaceShare(method(c, "domeOf", "(Lstodd/core/gen/IslandFinder$Island;)Lstodd/core/gen/SkyField$Dome;"), "deepChance", "deep");
    }

    /** after "unit(island, k) < p.<field>": p.<field> becomes TypeRules.<call>(p.<field>, seed, island) */
    static void replaceShare(MethodNode m, String field, String call) {
        int done = 0;
        for (ListIterator<AbstractInsnNode> it = m.instructions.iterator(); it.hasNext(); ) {
            AbstractInsnNode n = it.next();
            if (!(n instanceof FieldInsnNode) || n.getOpcode() != Opcodes.GETFIELD) continue;
            FieldInsnNode f = (FieldInsnNode) n;
            if (!f.owner.equals("stodd/core/gen/SkyField$Params") || !f.name.equals(field)) continue;
            AbstractInsnNode next = real(n, 1);
            if (next == null || next.getOpcode() != Opcodes.DCMPG) continue;
            AbstractInsnNode p1 = real(n, -1), p2 = real(p1, -1), p3 = real(p2, -1);
            if (!(p3 instanceof MethodInsnNode) || !((MethodInsnNode) p3).name.equals("unit")) continue;
            InsnList l = new InsnList();
            l.add(new VarInsnNode(Opcodes.ALOAD, 0));
            l.add(new FieldInsnNode(Opcodes.GETFIELD, "stodd/core/gen/SkyField", "seed", "J"));
            l.add(new VarInsnNode(Opcodes.ALOAD, 1));
            l.add(new MethodInsnNode(Opcodes.INVOKESTATIC, RULES, call, "(DJLstodd/core/gen/IslandFinder$Island;)D", false));
            m.instructions.insert(n, l);
            done++;
        }
        if (done != 1) throw new IllegalStateException(m.name + ": the share comparison was found " + done + " times");
    }

    // ------------------------------------------------------------------ WorldRules$Theme

    static void theme(ClassNode c) {
        MethodNode m = method(c, "isCity", "()Z");
        int done = 0;
        for (ListIterator<AbstractInsnNode> it = m.instructions.iterator(); it.hasNext(); ) {
            AbstractInsnNode n = it.next();
            if (!(n instanceof MethodInsnNode) || !((MethodInsnNode) n).name.equals("startsWith")) continue;
            AbstractInsnNode ldc = real(n, -1);
            if (!(ldc instanceof LdcInsnNode) || !"city".equals(((LdcInsnNode) ldc).cst)) throw new IllegalStateException("isCity: no ldc \"city\"");
            m.instructions.remove(ldc);
            m.instructions.set(n, new MethodInsnNode(Opcodes.INVOKESTATIC, RULES, "isCity", "(Ljava/lang/String;)Z", false));
            done++;
            break;
        }
        if (done != 1) throw new IllegalStateException("isCity: startsWith not found");
    }

    static String unused(Type t) { return t.toString(); }
}
