import java.nio.file.*; import java.util.*; import java.util.zip.*;
import jdk.internal.org.objectweb.asm.*; import jdk.internal.org.objectweb.asm.tree.*;
/** Every field / method reference from a jar class to a stodd/* class must exist there (or in its stodd superclasses). */
public class RefCheck {
  public static void main(String[] a) throws Exception {
    Map<String, ClassNode> cls = new HashMap<>();
    try (ZipFile z = new ZipFile(a[0])) {
      for (Enumeration<? extends ZipEntry> e = z.entries(); e.hasMoreElements();) {
        ZipEntry en = e.nextElement();
        if (!en.getName().endsWith(".class")) continue;
        ClassNode c = new ClassNode(); new ClassReader(z.getInputStream(en).readAllBytes()).accept(c, 0); cls.put(c.name, c);
      }
    }
    int refs = 0, bad = 0;
    for (ClassNode c : cls.values()) for (MethodNode m : c.methods) for (AbstractInsnNode n : m.instructions) {
      String owner = null, name = null, desc = null; boolean field = false;
      if (n instanceof MethodInsnNode) { MethodInsnNode x = (MethodInsnNode) n; owner = x.owner; name = x.name; desc = x.desc; }
      else if (n instanceof FieldInsnNode) { FieldInsnNode x = (FieldInsnNode) n; owner = x.owner; name = x.name; desc = x.desc; field = true; }
      if (owner == null || !owner.startsWith("stodd/")) continue;
      refs++;
      if (!has(cls, owner, name, desc, field)) { bad++; System.out.println("MISSING " + c.name + "." + m.name + " -> " + owner + "." + name + desc); }
    }
    System.out.println(cls.size() + " classes, " + refs + " references into stodd classes, " + bad + " missing");
    System.exit(bad == 0 ? 0 : 1);
  }
  static boolean has(Map<String, ClassNode> cls, String owner, String name, String desc, boolean field) {
    for (String o = owner; o != null && o.startsWith("stodd/"); ) {
      ClassNode c = cls.get(o); if (c == null) return false;
      if (field) { for (FieldNode f : c.fields) if (f.name.equals(name) && f.desc.equals(desc)) return true; }
      else { for (MethodNode m : c.methods) if (m.name.equals(name) && m.desc.equals(desc)) return true; }
      for (String i : c.interfaces) { if (!i.startsWith("stodd/")) { if (!field) return true; } else if (has(cls, i, name, desc, field)) return true; }
      o = c.superName;
      if (o != null && !o.startsWith("stodd/") && !o.equals("java/lang/Object")) return true;   // inherited from Minecraft / the JDK
    }
    return false;
  }
}
