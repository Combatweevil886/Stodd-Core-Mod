import java.nio.file.*;
import java.util.*;
import jdk.internal.org.objectweb.asm.ClassReader;

/**
 * STODD Core 3.9.2: the classes compiled here against stodd_dev/stubs (stodd.core.mc.Tidy...) may only use Minecraft members
 * (by their SRG names) that the jar's other classes already use - so a wrong name in a stub cannot slip into the jar.
 * usage: McRefCheck <tree> <class file under the tree>...   (exit 1 on a name no other class uses)
 */
public class McRefCheck {
    static Set<String> refs(byte[] b) {
        Set<String> out = new TreeSet<>();
        ClassReader cr = new ClassReader(b);
        char[] buf = new char[cr.getMaxStringLength()];
        for (int i = 1; i < cr.getItemCount(); i++) {
            int off = cr.getItem(i);
            if (off == 0) continue;
            int tag = cr.readByte(off - 1);
            if (tag != 9 && tag != 10 && tag != 11) continue;
            String owner = cr.readClass(off, buf);
            int nt = cr.getItem(cr.readUnsignedShort(off + 2));
            String name = cr.readUTF8(nt, buf), desc = cr.readUTF8(nt + 2, buf);
            if (owner.startsWith("net/minecraft/") || owner.startsWith("com/mojang/")) out.add(owner + "." + name + desc);
        }
        return out;
    }
    public static void main(String[] a) throws Exception {
        Path tree = Paths.get(a[0]);
        Set<Path> mine = new HashSet<>();
        Set<String> known = new HashSet<>();
        for (int i = 1; i < a.length; i++) {
            // 3.12: a .txt of names checked against another mod's classes (one per line: owner.name+desc  # where)
            if (a[i].endsWith(".txt")) {
                for (String l : Files.readAllLines(Paths.get(a[i]))) { String t = l.replaceAll("#.*", "").trim(); if (!t.isEmpty()) known.add(t); }
                continue;
            }
            mine.add(tree.resolve(a[i]).normalize());
        }
        try (var w = Files.walk(tree.resolve("stodd"))) {
            for (Path p : (Iterable<Path>) w::iterator) if (p.toString().endsWith(".class") && !mine.contains(p.normalize())) known.addAll(refs(Files.readAllBytes(p)));
        }
        int bad = 0, n = 0;
        for (Path p : mine) for (String r : refs(Files.readAllBytes(p))) { n++; if (!known.contains(r)) { bad++; System.out.println("   NEW Minecraft name (check it is right): " + r + "  in " + tree.relativize(p)); } }
        System.out.println("   " + n + " Minecraft references in " + mine.size() + " stub-compiled class(es), " + bad + " not used elsewhere in the jar");
        System.exit(bad == 0 ? 0 : 1);
    }
}
