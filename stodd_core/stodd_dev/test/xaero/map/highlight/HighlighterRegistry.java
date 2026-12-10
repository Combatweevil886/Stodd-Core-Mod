package xaero.map.highlight;
/** TEST STAND-IN: as the real one, its list is made unmodifiable once the session has registered its own (end()). */
public class HighlighterRegistry {
    private java.util.List<AbstractHighlighter> highlighters = new java.util.ArrayList<>();
    public void register(AbstractHighlighter h) { highlighters.add(h); }
    public void end() { highlighters = java.util.Collections.unmodifiableList(highlighters); }
    public java.util.List<AbstractHighlighter> getHighlighters() { return highlighters; }
}
