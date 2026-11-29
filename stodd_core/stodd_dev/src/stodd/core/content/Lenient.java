package stodd.core.content;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * JSON for hand-written files: // and /* *&#47; comments and trailing commas are allowed. Objects come back as
 * LinkedHashMap (keys keep their order), arrays as ArrayList, numbers as Long (whole numbers written without a dot or
 * exponent) or Double, plus String, Boolean and null. {@link #write} goes the other way (compact or indented).
 */
public final class Lenient {
    private final String s;
    private int i;

    private Lenient(String s) { this.s = s; }

    public static Object parse(String text) {
        Lenient p = new Lenient(text);
        p.ws();
        Object v = p.value();
        p.ws();
        if (p.i < p.s.length()) throw p.err("unexpected text after the end");
        return v;
    }

    private IllegalArgumentException err(String what) {
        int line = 1, col = 1;
        for (int k = 0; k < Math.min(i, s.length()); k++) {
            if (s.charAt(k) == '\n') { line++; col = 1; } else col++;
        }
        return new IllegalArgumentException("line " + line + ", column " + col + ": " + what);
    }

    private void ws() {
        while (i < s.length()) {
            char c = s.charAt(i);
            if (c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '﻿') { i++; continue; }
            if (c == '/' && i + 1 < s.length() && s.charAt(i + 1) == '/') {
                while (i < s.length() && s.charAt(i) != '\n') i++;
                continue;
            }
            if (c == '#') { // also allowed, like the .toml files
                while (i < s.length() && s.charAt(i) != '\n') i++;
                continue;
            }
            if (c == '/' && i + 1 < s.length() && s.charAt(i + 1) == '*') {
                int e = s.indexOf("*/", i + 2);
                if (e < 0) throw err("a /* comment that never ends");
                i = e + 2;
                continue;
            }
            break;
        }
    }

    private Object value() {
        if (i >= s.length()) throw err("the file ends where a value was expected");
        char c = s.charAt(i);
        if (c == '{') return object();
        if (c == '[') return array();
        if (c == '"' || c == '\'') return string();
        if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
        if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
        if (s.startsWith("null", i)) { i += 4; return null; }
        if (c == '-' || c == '+' || (c >= '0' && c <= '9') || c == '.') return number();
        throw err("expected a value, found '" + c + "'");
    }

    private Map<String, Object> object() {
        Map<String, Object> m = new LinkedHashMap<>();
        i++;
        while (true) {
            ws();
            if (i >= s.length()) throw err("an object { that never ends");
            if (s.charAt(i) == '}') { i++; return m; }
            String k;
            char c = s.charAt(i);
            if (c == '"' || c == '\'') k = string();
            else {
                int st = i;
                while (i < s.length() && (Character.isLetterOrDigit(s.charAt(i)) || "_-+.$".indexOf(s.charAt(i)) >= 0)) i++;
                if (st == i) throw err("expected a name in quotes, found '" + c + "'");
                k = s.substring(st, i);
            }
            ws();
            if (i >= s.length() || s.charAt(i) != ':') throw err("expected ':' after \"" + k + "\"");
            i++;
            ws();
            m.put(k, value());
            ws();
            if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
            ws();
            if (i < s.length() && s.charAt(i) == '}') { i++; return m; }
            throw err("expected ',' or '}' after the value of \"" + k + "\"");
        }
    }

    private List<Object> array() {
        List<Object> a = new ArrayList<>();
        i++;
        while (true) {
            ws();
            if (i >= s.length()) throw err("a list [ that never ends");
            if (s.charAt(i) == ']') { i++; return a; }
            a.add(value());
            ws();
            if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
            ws();
            if (i < s.length() && s.charAt(i) == ']') { i++; return a; }
            throw err("expected ',' or ']' in a list");
        }
    }

    private String string() {
        char q = s.charAt(i++);
        StringBuilder b = new StringBuilder();
        while (true) {
            if (i >= s.length()) throw err("text in quotes that never ends");
            char c = s.charAt(i++);
            if (c == q) return b.toString();
            if (c == '\n') throw err("a line break inside quotes (close the quotes first)");
            if (c != '\\') { b.append(c); continue; }
            if (i >= s.length()) throw err("a \\ at the end of the file");
            char e = s.charAt(i++);
            switch (e) {
                case 'n': b.append('\n'); break;
                case 't': b.append('\t'); break;
                case 'r': b.append('\r'); break;
                case 'b': b.append('\b'); break;
                case 'f': b.append('\f'); break;
                case 'u':
                    if (i + 4 > s.length()) throw err("a broken \\u escape");
                    b.append((char) Integer.parseInt(s.substring(i, i + 4), 16));
                    i += 4;
                    break;
                default: b.append(e);
            }
        }
    }

    private Object number() {
        int st = i;
        if (s.charAt(i) == '-' || s.charAt(i) == '+') i++;
        boolean frac = false;
        while (i < s.length()) {
            char c = s.charAt(i);
            if (c >= '0' && c <= '9') { i++; continue; }
            if (c == '.' || c == 'e' || c == 'E' || ((c == '-' || c == '+') && (s.charAt(i - 1) == 'e' || s.charAt(i - 1) == 'E'))) { frac = true; i++; continue; }
            if (c == '_') { i++; continue; }
            break;
        }
        String t = s.substring(st, i).replace("_", "");
        if (t.startsWith("+")) t = t.substring(1);
        try {
            if (!frac) {
                long v = Long.parseLong(t);
                return v;
            }
            return Double.parseDouble(t);
        } catch (NumberFormatException e) {
            throw err("'" + t + "' is not a number");
        }
    }

    // ------------------------------------------------------------------ writing

    public static String write(Object v) {
        StringBuilder b = new StringBuilder();
        write(b, v, -1, 0);
        return b.toString();
    }

    /** Indented, with short lists and objects kept on one line. */
    public static String pretty(Object v) {
        StringBuilder b = new StringBuilder();
        write(b, v, 0, 0);
        return b.toString();
    }

    private static void write(StringBuilder b, Object v, int indent, int col) {
        if (v == null) { b.append("null"); return; }
        if (v instanceof String) { str(b, (String) v); return; }
        if (v instanceof Boolean) { b.append(v); return; }
        if (v instanceof Number) { num(b, (Number) v); return; }
        if (indent >= 0) {
            String one = spaced(v);
            if (one.length() + col + indent * 2 <= 116) {
                b.append(one);
                return;
            }
        }
        if (v instanceof Map) {
            Map<?, ?> m = (Map<?, ?>) v;
            if (m.isEmpty()) { b.append("{}"); return; }
            b.append('{');
            Iterator<? extends Map.Entry<?, ?>> it = m.entrySet().iterator();
            while (it.hasNext()) {
                Map.Entry<?, ?> e = it.next();
                if (indent >= 0) { b.append('\n'); pad(b, indent + 1); }
                int start = b.length();
                str(b, String.valueOf(e.getKey()));
                b.append(indent >= 0 ? ": " : ":");
                write(b, e.getValue(), indent < 0 ? -1 : indent + 1, b.length() - start);
                if (it.hasNext()) b.append(',');
            }
            if (indent >= 0) { b.append('\n'); pad(b, indent); }
            b.append('}');
            return;
        }
        if (v instanceof List) {
            List<?> l = (List<?>) v;
            if (l.isEmpty()) { b.append("[]"); return; }
            b.append('[');
            for (int k = 0; k < l.size(); k++) {
                if (indent >= 0) { b.append('\n'); pad(b, indent + 1); }
                write(b, l.get(k), indent < 0 ? -1 : indent + 1, 0);
                if (k < l.size() - 1) b.append(',');
            }
            if (indent >= 0) { b.append('\n'); pad(b, indent); }
            b.append(']');
            return;
        }
        str(b, String.valueOf(v));
    }

    /** One line, with spaces after commas and colons (only used for values short enough). */
    private static String spaced(Object v) {
        StringBuilder b = new StringBuilder();
        oneLine(b, v);
        return b.toString();
    }

    private static void oneLine(StringBuilder b, Object v) {
        if (v instanceof Map) {
            Map<?, ?> m = (Map<?, ?>) v;
            if (m.isEmpty()) { b.append("{}"); return; }
            b.append("{ ");
            boolean first = true;
            for (Map.Entry<?, ?> e : m.entrySet()) {
                if (!first) b.append(", ");
                first = false;
                str(b, String.valueOf(e.getKey()));
                b.append(": ");
                oneLine(b, e.getValue());
            }
            b.append(" }");
        } else if (v instanceof List) {
            List<?> l = (List<?>) v;
            b.append('[');
            for (int k = 0; k < l.size(); k++) {
                if (k > 0) b.append(", ");
                oneLine(b, l.get(k));
            }
            b.append(']');
        } else write(b, v, -1, 0);
    }

    private static void pad(StringBuilder b, int n) { for (int k = 0; k < n; k++) b.append("  "); }

    private static void num(StringBuilder b, Number n) {
        if (n instanceof Double || n instanceof Float) {
            double d = n.doubleValue();
            if (Double.isNaN(d) || Double.isInfinite(d)) { b.append("null"); return; }
            if (d == Math.rint(d) && Math.abs(d) < 1e15) { b.append((long) d); return; }
            b.append(d);
            return;
        }
        b.append(n.longValue());
    }

    static void str(StringBuilder b, String s) {
        b.append('"');
        for (int k = 0; k < s.length(); k++) {
            char c = s.charAt(k);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                default:
                    if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                    else b.append(c);
            }
        }
        b.append('"');
    }
}
