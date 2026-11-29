import stodd.core.content.Content;
public class Dump {
  public static void main(String[] a) throws Exception {
    if (a.length == 0) { System.out.print(Content.builtinScriptJson()); return; }
    Content.init(java.nio.file.Paths.get(a[0]));
    if (a.length > 1 && a[1].equals("report")) { System.out.println(Content.report()); System.out.println(Content.problems()); return; }
    System.out.print(Content.scriptJson());
  }
}
