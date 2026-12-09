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
import jdk.internal.org.objectweb.asm.tree.InsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodInsnNode;
import jdk.internal.org.objectweb.asm.tree.MethodNode;
import jdk.internal.org.objectweb.asm.tree.TypeInsnNode;
import jdk.internal.org.objectweb.asm.tree.VarInsnNode;
import jdk.internal.org.objectweb.asm.tree.analysis.Analyzer;
import jdk.internal.org.objectweb.asm.tree.analysis.BasicVerifier;

/**
 * STODD Core 4.0.3: woven routes (stodd.core.gen.RouteWeave).
 *   Route$Path.x     renamed stodd$straight (4.0.2's lanes); a new x(z) returns RouteWeave.x(this, z).
 *   Route.<init>     before each chain's course is made (new Route$Path): RouteWeave.begin(this);
 *                    the call that adds a chain's next island (the add inside the chain's loop) is RouteWeave.add(this, ...)
 *                    (same arguments: it may hand back another chain's island);
 *                    after the chains are linked (before the Road Poneglyphs are placed): RouteWeave.link(chains, this).
 * Idempotent: a Route$Path that already has stodd$straight and a constructor that already calls RouteWeave are left alone.
 * usage: Patch403R <tree>
 */
public class Patch403R {
    static final String HOOK = "stodd/core/gen/RouteWeave";
    static final String ROUTE = "stodd/core/gen/Route";
    static final String PATH = "stodd/core/gen/Route$Path";
    static final String NODE = "stodd/core/gen/Route$Node";
    static final String ADD_DESC = "(Ljava/util/List;IIIDDDLjava/util/SplittableRandom;)L" + NODE + ";";
    static int patched = 0;

    public static void main(String[] a) throws Exception {
        Path tree = Paths.get(a[0]);
        path(tree.resolve("stodd/core/gen/Route$Path.class"));
        route(tree.resolve("stodd/core/gen/Route.class"));
        System.out.println("Patch403R: " + patched + " class(es) patched" + (patched == 0 ? " (0 = already done)" : ""));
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

    static MethodNode find(ClassNode c, String name, String desc) {
        for (MethodNode m : c.methods) if (m.name.equals(name) && m.desc.equals(desc)) return m;
        return null;
    }

    static AbstractInsnNode[] seq(AbstractInsnNode i, int n) {
        AbstractInsnNode[] out = new AbstractInsnNode[n];
        int k = 0;
        for (AbstractInsnNode x = i; x != null && k < n; x = x.getNext()) if (x.getOpcode() >= 0) out[k++] = x;
        return k == n ? out : null;
    }

    static AbstractInsnNode before(AbstractInsnNode i) {
        for (AbstractInsnNode x = i.getPrevious(); x != null; x = x.getPrevious()) if (x.getOpcode() >= 0) return x;
        return null;
    }

    static boolean isCall(AbstractInsnNode i, String owner, String name) {
        return i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(owner) && ((MethodInsnNode) i).name.equals(name);
    }

    static void path(Path f) throws Exception {
        ClassNode c = read(f);
        if (find(c, "stodd$straight", "(D)D") != null) return;
        MethodNode x = find(c, "x", "(D)D");
        if (x == null) throw new IllegalStateException(c.name + ": no x(D)D");
        x.name = "stodd$straight";
        MethodNode n = new MethodNode(x.access, "x", "(D)D", null, null);
        n.instructions.add(new VarInsnNode(Opcodes.ALOAD, 0));
        n.instructions.add(new VarInsnNode(Opcodes.DLOAD, 1));
        n.instructions.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "x", "(L" + PATH + ";D)D", false));
        n.instructions.add(new InsnNode(Opcodes.DRETURN));
        n.maxStack = 3;
        n.maxLocals = 3;
        c.methods.add(n);
        write(f, c, x, n);
        System.out.println("  " + c.name + ".x: RouteWeave.x (the old course kept as stodd$straight)");
    }

    static void route(Path f) throws Exception {
        ClassNode c = read(f);
        MethodNode m = find(c, "<init>", "(JL" + ROUTE + "$Params;)V");
        if (m == null) throw new IllegalStateException(c.name + ": no constructor (long, Params)");
        for (AbstractInsnNode i : m.instructions.toArray())
            if (i instanceof MethodInsnNode && ((MethodInsnNode) i).owner.equals(HOOK)) return;
        // 1. RouteWeave.begin(this) before each new Route$Path
        int begins = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (i.getOpcode() == Opcodes.NEW && ((TypeInsnNode) i).desc.equals(PATH)) {
                InsnList in = new InsnList();
                in.add(new VarInsnNode(Opcodes.ALOAD, 0));
                in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "begin", "(L" + ROUTE + ";)V", false));
                m.instructions.insertBefore(i, in);
                begins++;
            }
        }
        if (begins != 1) throw new IllegalStateException(c.name + ".<init>: new Route$Path found " + begins + "x (want 1)");
        // 2. the chain loop's add: the add calls in order are the start island, the chain's first island, its next islands (in the loop: astore n,
        //    aload list, aload n, List.add, pop, goto back), its last island, Raftel, Laugh Tale
        int adds = 0, swapped = 0;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (!(i.getOpcode() == Opcodes.INVOKEVIRTUAL && isCall(i, ROUTE, "add") && ((MethodInsnNode) i).desc.equals(ADD_DESC))) continue;
            adds++;
            AbstractInsnNode[] s = seq(i, 7);
            boolean loop = s != null && s[1].getOpcode() == Opcodes.ASTORE && s[2].getOpcode() == Opcodes.ALOAD && s[3].getOpcode() == Opcodes.ALOAD
                && ((VarInsnNode) s[3]).var == ((VarInsnNode) s[1]).var && isCall(s[4], "java/util/List", "add") && s[5].getOpcode() == Opcodes.POP
                && s[6].getOpcode() == Opcodes.GOTO;
            if (!loop) continue;
            m.instructions.set(i, new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "add", "(L" + ROUTE + ";" + ADD_DESC.substring(1), false));
            swapped++;
        }
        if (adds != 6 || swapped != 1) throw new IllegalStateException(c.name + ".<init>: Route.add found " + adds + "x, in the chain loop " + swapped + "x (want 6 and 1)");
        // 3. RouteWeave.link(chains, this) before the Road Poneglyphs (the first read of Params.roads). The chains' list is
        //    the one the linking walks: aload chains, List.iterator (the first iterator after the start's next is set)
        int chains = -1;
        AbstractInsnNode roads = null;
        boolean startNext = false;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            if (i.getOpcode() == Opcodes.PUTFIELD && ((FieldInsnNode) i).owner.equals(NODE) && ((FieldInsnNode) i).name.equals("next") && !startNext) startNext = true;
            else if (startNext && chains < 0 && i.getOpcode() == Opcodes.INVOKEINTERFACE && isCall(i, "java/util/List", "iterator")) {
                AbstractInsnNode b = before(i);
                if (b != null && b.getOpcode() == Opcodes.ALOAD) chains = ((VarInsnNode) b).var;
            }
            if (roads == null && i.getOpcode() == Opcodes.GETFIELD && ((FieldInsnNode) i).owner.equals(ROUTE + "$Params") && ((FieldInsnNode) i).name.equals("roads")) {
                AbstractInsnNode b = before(i);
                if (b != null && b.getOpcode() == Opcodes.ALOAD) roads = b;
            }
        }
        if (chains < 0 || roads == null) throw new IllegalStateException(c.name + ".<init>: the chains' list (" + chains + ") or the Road Poneglyphs (" + roads + ") not found");
        // the same list collects each chain's islands at the end of the chain loop: aload chains, aload chain, List.add, pop
        boolean same = false;
        for (AbstractInsnNode i : m.instructions.toArray()) {
            AbstractInsnNode[] s = seq(i, 4);
            if (s != null && s[0].getOpcode() == Opcodes.ALOAD && ((VarInsnNode) s[0]).var == chains && s[1].getOpcode() == Opcodes.ALOAD
                && isCall(s[2], "java/util/List", "add") && s[3].getOpcode() == Opcodes.POP) same = true;
        }
        if (!same) throw new IllegalStateException(c.name + ".<init>: local " + chains + " is not the list the chains are collected in");
        InsnList in = new InsnList();
        in.add(new VarInsnNode(Opcodes.ALOAD, chains));
        in.add(new VarInsnNode(Opcodes.ALOAD, 0));
        in.add(new MethodInsnNode(Opcodes.INVOKESTATIC, HOOK, "link", "(Ljava/util/List;L" + ROUTE + ";)V", false));
        m.instructions.insertBefore(roads, in);
        m.maxStack = m.maxStack + 4;
        write(f, c, m);
        System.out.println("  " + c.name + ".<init>: RouteWeave.begin / add / link (woven chains, shared islands)");
    }
}
