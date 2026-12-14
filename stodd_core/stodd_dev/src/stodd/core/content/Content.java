package stodd.core.content;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

import stodd.core.gen.IslandBiomes;
import stodd.core.gen.IslandClimates;

/**
 * STODD CORE CONTENT DEFINITIONS (3.9). Every island type and every boss is described by ONE definition: the built-in
 * ones are in the jar (/stodd_content/islands, /stodd_content/bosses), and files in config/stodd/content/ change them
 * (same "id": only the fields you write change) or add new ones. config/stodd/content/tweaks/ sets any other setting by
 * its path.
 *
 * <p>The definitions are compiled into the settings the rest of the mod already reads ("the overlay", shaped like the
 * scripts' global.stodd.cfg): islandThemes, islandNames, waystones.styleByTheme, makeover.themes / landmarks / sky,
 * city.styles, locate.groups, skyIslands, deepIslands, the four boss sections, roadGuardians.bosses and
 * bounty.bossTitles. Those settings are OWNED by the content definitions: they are no longer in the .toml files.
 * <ul>
 *   <li>Java reads them through StoddConfig.value(path), which asks {@link #value} first (patched in 3.9).</li>
 *   <li>The scripts read {@link #scriptJson} in 01_content.js and lay it over their config.</li>
 *   <li>The world generator asks {@link TypeRules} about island types (sky / sunken share, city or not).</li>
 *   <li>An old .toml that still has owned settings hands them to {@link #adopt} while it is read (patched into
 *       StoddConfig.read); any that differ from the built-in values are moved into config/stodd/content.</li>
 * </ul>
 */
public final class Content {
    public static final int VERSION = 1;
    public static final Object NONE = new Object();

    /** Settings that come from the content definitions, not from the .toml files (path prefixes; "x." or an exact path). */
    static final String[] OWNED = {
        "islandThemes", "islandNames", "waystones.styleByTheme", "makeover.themes", "makeover.landmarks",
        "makeover.sky.styles", "makeover.sky.scatter", "makeover.sky.foundation", "locate.groups", "skyIslands", "deepIslands",
        "city.styles", "vihitor", "ryomengyo", "vihitorLesser", "ryomengyoLesser", "drunken_captain", "ruined_sorcerer",
        "blackbeard", "roadGuardians.bosses", "bounty.bossTitles", "islandTypes", "bossDefs"
    };
    /** The custom scripted fights and the config section each one reads. */
    static final Map<String, String> SCRIPTED = new LinkedHashMap<>();
    static {
        SCRIPTED.put("vihitor", "vihitor");
        SCRIPTED.put("ryomengyo", "ryomengyo");
        SCRIPTED.put("vihitor_lesser", "vihitorLesser");
        SCRIPTED.put("ryomengyo_lesser", "ryomengyoLesser");
        // 3.11: the guardians of Roads I and II (59_sorcerer.js, 59_captain.js); their section is named like the boss, so
        // the world generator's "<boss>.enabled" check (GuardianSites) reads the same switch as the scripts
        SCRIPTED.put("drunken_captain", "drunken_captain");
        SCRIPTED.put("ruined_sorcerer", "ruined_sorcerer");
        // 4.0.7: Black Beard, who commands Raftel's finale (59_blackbeard.js)
        SCRIPTED.put("blackbeard", "blackbeard");
    }
    static final List<String> ISLAND_KINDS = Arrays.asList("plain", "dressed", "city", "sky", "deep");
    static final List<String> BOSS_KINDS = Arrays.asList("scripted", "custom", "mod", "title");
    static final List<String> BAR_COLORS = Arrays.asList("pink", "blue", "red", "green", "yellow", "purple", "white");
    static final int LEVEL_MAX = 20;
    /** Title keys the 3.8 / 3.9.0 defaults had wrong: an old .toml row under the old key is the row under the new one. */
    static final Map<String, String> LEGACY_TITLE_KEYS = new HashMap<>();
    static {
        for (String b : new String[] {"lich", "obsidilith", "gauntlet", "void_blossom"})
            LEGACY_TITLE_KEYS.put("bosses:" + b, "bosses_of_mass_destruction:" + b);
    }
    static final List<String> RARITIES = Arrays.asList("none", "very_rare", "rare", "normal", "common", "very_common");
    static final int ROADS = 4;

    // ------------------------------------------------------------------ state

    private static Content cur;
    private static Path lastRoot;
    private static final Map<String, Object> adopted = new LinkedHashMap<>();
    private static final Set<Path> supportWritten = new HashSet<>();

    final Path root;
    final Path dir;
    final List<Map<String, Object>> problems = new ArrayList<>();
    /** id -> resolved island type, in roll order (built-in types first). */
    final Map<String, Map<String, Object>> types = new LinkedHashMap<>();
    final Map<String, Map<String, Object>> bosses = new LinkedHashMap<>();
    final Map<String, List<String>> sources = new HashMap<>();
    final Map<String, Object> tweaks = new LinkedHashMap<>();
    final Map<String, Object> overlay = new LinkedHashMap<>();
    /** overlay path -> {"islands"|"bosses", id, field path in the definition} */
    final Map<String, String[]> provenance = new HashMap<>();
    final Map<String, double[]> shares = new LinkedHashMap<>();
    /** 3.12: island type id -> {temperature low, high, humidity low, high} (IslandClimates) */
    final Map<String, double[]> climates = new LinkedHashMap<>();
    /** 3.12: island type id -> its biomes (IslandBiomes: the Nether and End islands) */
    final Map<String, List<String>> biomeLists = new LinkedHashMap<>();
    /** 3.14: island type id -> its ground (IslandBiomes.setGrounds: the blocks of another dimension's islands) */
    final Map<String, Map<String, Object>> grounds = new LinkedHashMap<>();
    /**
     * 4.0.2: island type id -> its biomes for the grounds, of every type with a ground, switched on or not: a ground goes
     * with its biomes, so a mixed isle's Nether biomes keep the Nether's ground with the Nether Isle switched off
     */
    final Map<String, List<String>> groundLists = new LinkedHashMap<>();
    /** 4.0.2: the island types switched off by [islandToggles] in config/stodd/world.toml, in roll order */
    final List<String> toggledOff = new ArrayList<>();
    final List<String> builtinFiles = new ArrayList<>();
    final Map<String, String> builtinText = new LinkedHashMap<>();
    long stamp;
    final boolean builtinOnly;

    private Content(Path root, boolean builtinOnly) {
        this.root = root;
        this.dir = root == null ? null : root.resolve("config").resolve("stodd").resolve("content");
        this.builtinOnly = builtinOnly;
    }

    // ================================================================== the API

    /** Called when STODD Core's config is (re)loaded (StoddConfig.load, patched). */
    public static synchronized void init(Path root) {
        try {
            Path r = root == null ? gameDir() : root.toAbsolutePath().normalize();
            Content c = load(r, false);
            fast = null;
            cur = c;
            lastRoot = r;
            c.apply();
            if (supportWritten.add(r)) c.writeSupportFiles();
            c.log();
        } catch (Throwable t) {
            Log.error("[STODD Core] the content definitions could not be loaded: " + t, t);
        }
    }

    private static Content now() {
        if (cur == null) init(lastRoot);
        return cur;
    }

    /** The live definitions for lock-free reads (null while old .toml settings wait to be moved). */
    private static volatile Content fast;
    private static volatile Path fastRoot;
    /** every path of the overlay (tables too) -> its value, for {@link #value} */
    final Map<String, Object> flat = new HashMap<>();

    /**
     * StoddConfig.value(path) asks this first; NONE = not a content setting. Called a lot (the world generator), so the
     * usual case is one hash lookup; the value is shared - read it, do not change it.
     */
    public static Object value(Path root, String path) {
        Content c = fast;
        if (c != null && path != null && (root == fastRoot || root == null)) {
            Object v = c.flat.get(path);
            return v == null && !c.flat.containsKey(path) ? NONE : v;
        }
        return slowValue(root, path);
    }

    private static synchronized Object slowValue(Path root, String path) {
        if (root != null && cur != null && !root.toAbsolutePath().normalize().equals(cur.root)) init(root);
        else if (cur == null) init(root);
        settle();
        Content c = cur;
        if (c == null || path == null) return NONE;
        if (adopted.isEmpty() && root != null && c.root.equals(root.toAbsolutePath().normalize())) { fastRoot = root; fast = c; }
        Object v = c.flat.get(path);
        return v == null && !c.flat.containsKey(path) ? NONE : v;
    }

    /** True for a setting the content definitions own (so the .toml files no longer carry it). */
    public static boolean owns(String path) {
        if (path == null) return false;
        for (String p : OWNED) if (path.equals(p) || path.startsWith(p + ".")) return true;
        return false;
    }

    /** StoddConfig.read hands every unknown .toml key here; true = an owned setting (taken, not reported as unknown). */
    public static synchronized boolean adopt(String key, Object value) {
        if (!owns(key)) return false;
        fast = null;
        adopted.put(key, value);
        adoptedInFile = true;
        return true;
    }

    private static boolean adoptedInFile;

    /** StoddConfig.read: rewrite a .toml that still had owned settings (so they leave it), as well as a changed one. */
    public static synchronized boolean mustWrite(boolean changed) {
        boolean r = changed || adoptedInFile;
        adoptedInFile = false;
        return r;
    }

    /** StoddConfig.write is about to rewrite a .toml (without the owned settings): save what was adopted first. */
    public static synchronized void beforeWrite() { settle(); }

    public static int version() { return VERSION; }

    /** For /stodd config set / reset of a setting the content owns: where it lives now (null = not owned). */
    public static synchronized String ownedMessage(String path) {
        if (!owns(path)) return null;
        String file = null;
        Content c = cur;
        if (c != null) {
            String[] pv = c.provenance.get(path);
            if (pv != null) file = pv[0] + "/" + pv[1].replace(':', '_') + ".json (\"" + pv[2] + "\")";
        }
        if (file == null) {
            String top = path.contains(".") ? path.substring(0, path.indexOf('.')) : path;
            if (top.equals("skyIslands")) file = "islands/sky.json";
            else if (top.equals("deepIslands")) file = "islands/deep.json";
            else if (top.startsWith("vihitor") || top.startsWith("ryomengyo") || top.equals("drunken_captain") || top.equals("ruined_sorcerer") || top.equals("blackbeard")
                || path.startsWith("roadGuardians") || path.startsWith("bounty")) file = "bosses/";
            else file = "islands/";
        }
        return path + " is set in config/stodd/content/" + file + " since STODD Core 3.9 (put a file with the same id in config/stodd/content/"
                + (file.startsWith("bosses") ? "bosses" : "islands") + " to change it; README.md there lists every field)";
    }

    public static synchronized String dir() {
        Content c = now();
        return c == null || c.dir == null ? "config/stodd/content" : String.valueOf(c.dir);
    }

    /** Everything the scripts need, as JSON (01_content.js). Picks up edited files first. */
    public static synchronized String scriptJson() {
        Content c = now();
        if (c == null) return null;
        if (c.dir != null && c.stampNow() != c.stamp) {
            init(c.root);
            c = cur;
        }
        settle();
        return c.scriptJsonOf();
    }

    public static synchronized String problems() {
        Content c = now();
        return c == null ? "[]" : Lenient.write(c.problems);
    }

    /** [{id, kind, name, ...}] of "islands" or "bosses", for /stodd content. */
    public static synchronized String list(String what) {
        Content c = now();
        if (c == null) return "[]";
        List<Object> out = new ArrayList<>();
        Map<String, Map<String, Object>> src = "bosses".equals(what) ? c.bosses : c.types;
        for (Map<String, Object> d : src.values()) {
            Map<String, Object> e = new LinkedHashMap<>();
            for (String k : new String[]{"id", "kind", "enabled", "name", "share", "weight", "elevation", "entity", "title", "guardsRoad"}) {
                if (d.containsKey(k)) e.put(k, d.get(k));
            }
            if (d.get("spawn") instanceof Map) e.put("spawn", d.get("spawn"));
            e.put("from", c.sources.getOrDefault(what.charAt(0) + ":" + d.get("id"), Collections.emptyList()));
            out.add(e);
        }
        return Lenient.write(out);
    }

    /** The resolved definition of an island type or boss, pretty JSON, or null. */
    public static synchronized String show(String id) {
        Content c = now();
        if (c == null || id == null) return null;
        Map<String, Object> d = c.types.get(id);
        String k = "i:";
        if (d == null) { d = c.bosses.get(id); k = "b:"; }
        if (d == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(d);
        out.put("_from", c.sources.getOrDefault(k + id, Collections.emptyList()));
        return Lenient.pretty(out);
    }

    /**
     * Writes config/stodd/content/(islands|bosses)/id.json for a new type or boss: a copy of `like` (an existing id) or a
     * starter. Returns a message for the player.
     */
    public static synchronized String create(String what, String id, String like) {
        Content c = now();
        if (c == null || c.dir == null) return "The content folder is not available.";
        boolean boss = what != null && what.startsWith("boss");
        if (id == null || !id.matches("[a-z0-9_]+")) return "Use an id of lower-case letters, digits and _ (like volcano_city).";
        Map<String, Map<String, Object>> pool = boss ? c.bosses : c.types;
        Path f = c.dir.resolve(boss ? "bosses" : "islands").resolve(id + ".json");
        if (Files.exists(f)) return "There is already " + c.root.relativize(f) + ": edit that file.";
        Map<String, Object> d;
        if (like != null && !like.isEmpty()) {
            Map<String, Object> src = pool.get(like);
            if (src == null) return "There is no " + (boss ? "boss" : "island type") + " called " + like + ".";
            d = deepCopy(src);
            d.remove("order");
            d.remove("titleKey");
            d.remove("guardsRoad");
            if (!boss) d.remove("locate");
            d.put("id", id);
            d.put("name", "New " + String.valueOf(src.getOrDefault("name", id)));
        } else {
            String ex = readResource("/stodd_content/examples/" + (boss ? "boss_custom.json" : "island_dressed.json"));
            Object o = ex == null ? null : Lenient.parse(ex);
            d = o instanceof Map ? asMap(o) : new LinkedHashMap<>();
            d.put("id", id);
            d.remove("enabled");
        }
        Map<String, Object> ordered = new LinkedHashMap<>();
        ordered.put("id", id);
        ordered.putAll(d);
        try {
            Files.createDirectories(f.getParent());
            String head = "// " + (boss ? "Boss" : "Island type") + " \"" + id + "\", made by /stodd content new" + (like == null || like.isEmpty() ? "" : " (a copy of " + like + ")")
                    + ".\n// Field reference: config/stodd/content/README.md. Restart the game (island types) or /reload (bosses) after editing.\n";
            Files.write(f, (head + Lenient.pretty(ordered) + "\n").getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            return "Could not write " + f + ": " + e.getMessage();
        }
        init(c.root);
        return "Wrote " + c.root.relativize(f) + ".";
    }

    /** One line per problem for the log and /stodd content check. */
    public static synchronized String report() {
        Content c = now();
        if (c == null) return "the content definitions are not loaded";
        StringBuilder b = new StringBuilder();
        b.append(c.types.size()).append(" island types, ").append(c.bosses.size()).append(" bosses, ").append(c.tweaks.size()).append(" tweaks");
        int e = 0, w = 0;
        for (Map<String, Object> p : c.problems) {
            if ("error".equals(p.get("level"))) e++;
            else if ("warning".equals(p.get("level"))) w++;
        }
        b.append("; ").append(e).append(" errors, ").append(w).append(" warnings");
        if (!c.toggledOff.isEmpty()) b.append("; switched off in world.toml: ").append(String.join(", ", c.toggledOff));
        return b.toString();
    }

    // ================================================================== loading

    static Content load(Path root, boolean builtinOnly) {
        Content c = new Content(root, builtinOnly);
        c.read();
        return c;
    }

    /** For the build tools and tests: the scripts' JSON of the built-in definitions alone. */
    public static String builtinScriptJson() {
        Content c = load(null, true);
        return c.scriptJsonOf();
    }

    private void problem(String level, String where, String text) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("level", level);
        p.put("where", where);
        p.put("text", text);
        problems.add(p);
    }

    private static final class Entry {
        final String kind; // islands | bosses
        final String id;
        final Map<String, Object> def;
        final String source;
        Entry(String kind, String id, Map<String, Object> def, String source) {
            this.kind = kind; this.id = id; this.def = def; this.source = source;
        }
    }

    /**
     * The island types STODD Core 3.12 retired (islands are biome families now). A file in config/stodd/content/islands
     * that only changed one of them (no "kind" of its own: an old override, or settings moved from an old .toml) is left
     * out, and so is a tweak into one of their tables, instead of becoming a half-made type.
     */
    static final Set<String> RETIRED = new HashSet<>(Arrays.asList("jujutsu", "arcane", "ember", "sakura", "ruins",
        "crystal", "skull", "lavender", "orchard", "tropics", "maple", "bayou", "redwood", "fungal", "pumpkin", "jade", "geyser",
        "dunes", "pirate", "mesa", "frost", "mystic", "aurora", "spider", "witchwood", "blackforest", "tangle", "wasteland", "skyris",
        "dragon"));
    private static final String[] TYPE_TABLES = {"islandThemes.", "islandNames.", "waystones.styleByTheme.", "makeover.themes."};

    /**
     * 3.14.1: the road guardians 3.11 retired, and the guardian that took each one's road. An old .toml's
     * roadGuardians.bosses (3.8.3 to 3.10: [ryomengyo_lesser, vihitor_lesser, ryomengyo, vihitor]) means these.
     */
    static final Map<String, String> RETIRED_GUARDIANS = new LinkedHashMap<>();
    static {
        RETIRED_GUARDIANS.put("ryomengyo_lesser", "ruined_sorcerer");
        RETIRED_GUARDIANS.put("vihitor_lesser", "drunken_captain");
    }
    static final String MIGRATED_HEADER = "// Moved here from config/stodd/*.toml by STODD Core 3.9";

    /**
     * 3.14.1: undo what 3.11 to 3.14's migration wrote from an old .toml's road list. It gave Roads I and II back to the
     * Drowned Prince and the Pretender (guardsRoad 1 and 2) and took them from the Ruined Sorcerer and the Drunken
     * Captain (guardsRoad 0), so the world generator went on building the old Drowned Shrine and Sacred Temple. Only
     * files that migration wrote (its header line) are touched; a file the user wrote by hand is left as it is.
     */
    static int repairRetiredGuardians(Path bossDir) {
        if (bossDir == null || !Files.isDirectory(bossDir)) return 0;
        Map<String, Path> paths = new HashMap<>();
        Map<String, Map<String, Object>> defs = new HashMap<>();
        Map<String, String> headers = new HashMap<>();
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(bossDir, "*.json")) {
            for (Path f : ds) {
                String txt = new String(Files.readAllBytes(f), StandardCharsets.UTF_8);
                if (!txt.startsWith(MIGRATED_HEADER)) continue;
                Object o;
                try { o = Lenient.parse(txt); } catch (IllegalArgumentException e) { continue; }
                if (!(o instanceof Map)) continue;
                Map<String, Object> d = asMap(o);
                String id = str(d.get("id"), stem(f.getFileName().toString()));
                paths.put(id, f);
                defs.put(id, d);
                StringBuilder h = new StringBuilder();
                for (String line : txt.split("\\R")) { if (!line.startsWith("//")) break; h.append(line).append('\n'); }
                headers.put(id, h.toString());
            }
        } catch (IOException e) {
            Log.warn("[STODD Core] could not check " + bossDir + " for retired road guardians: " + e);
            return 0;
        }
        int n = 0;
        for (Map.Entry<String, String> e : RETIRED_GUARDIANS.entrySet()) {
            Map<String, Object> d = defs.get(e.getKey());
            if (d == null || !(d.get("guardsRoad") instanceof Number) || num(d.get("guardsRoad"), 0) < 1) continue;
            d.remove("guardsRoad");
            n += rewriteMigrated(paths.get(e.getKey()), headers.get(e.getKey()), d);
            Map<String, Object> s = defs.get(e.getValue());
            if (s != null && s.get("guardsRoad") instanceof Number && num(s.get("guardsRoad"), -1) == 0) {
                s.remove("guardsRoad");
                n += rewriteMigrated(paths.get(e.getValue()), headers.get(e.getValue()), s);
            }
        }
        if (n > 0) Log.info("[STODD Core] gave Roads I and II back to the Ruined Sorcerer and the Drunken Captain: " + n
            + " file(s) in " + bossDir + " still had the retired guardians from an old .toml (3.14.1 fix)");
        return n;
    }

    private static int rewriteMigrated(Path f, String header, Map<String, Object> d) {
        try {
            writeIfChanged(f, header + Lenient.pretty(d) + "\n");
            return 1;
        } catch (IOException e) {
            Log.warn("[STODD Core] could not rewrite " + f + ": " + e);
            return 0;
        }
    }

    /** The retired type a tweak path sets something of, or null. */
    static String retiredIn(String path) {
        for (String t : TYPE_TABLES) {
            if (!path.startsWith(t)) continue;
            String rest = path.substring(t.length());
            int dot = rest.indexOf('.');
            String id = dot < 0 ? rest : rest.substring(0, dot);
            return RETIRED.contains(id) ? id : null;
        }
        return null;
    }

    private void read() {
        List<Entry> builtin = new ArrayList<>();
        String idx = readResource("/stodd_content/index.txt");
        if (idx == null) {
            problem("error", "STODD Core jar", "the jar has no /stodd_content/index.txt: no built-in island types or bosses");
        } else {
            for (String line : idx.split("\\R")) {
                String p = line.trim();
                if (p.isEmpty() || p.startsWith("#")) continue;
                String txt = readResource("/stodd_content/" + p);
                if (txt == null) { problem("error", "jar:" + p, "listed in index.txt but missing from the jar"); continue; }
                builtinFiles.add(p);
                builtinText.put(p, txt);
                String kind = p.substring(0, p.indexOf('/'));
                parseFile(kind, "built-in " + p, stem(p), txt, builtin);
            }
        }
        List<Entry> user = new ArrayList<>();
        if (!builtinOnly && dir != null) {
            repairRetiredGuardians(dir.resolve("bosses"));
            for (String kind : new String[]{"islands", "bosses", "tweaks"}) {
                for (Path f : files(dir.resolve(kind))) {
                    String name = String.valueOf(root.relativize(f)).replace('\\', '/');
                    try {
                        String txt = new String(Files.readAllBytes(f), StandardCharsets.UTF_8);
                        if (kind.equals("tweaks")) parseTweaks(name, txt);
                        else parseFile(kind, name, stem(f.getFileName().toString()), txt, user);
                    } catch (IOException e) {
                        problem("error", name, "could not be read: " + e.getMessage());
                    }
                }
            }
            stamp = stampNow();
        }
        // merge: built-in first, then the files in config/stodd/content in name order
        Map<String, Map<String, Object>> islands = new LinkedHashMap<>(), bs = new LinkedHashMap<>();
        Map<String, Integer> seq = new HashMap<>();
        int n = 0;
        for (List<Entry> list : Arrays.asList(builtin, user)) {
            for (Entry e : list) {
                Map<String, Map<String, Object>> into = e.kind.equals("islands") ? islands : bs;
                String key = e.kind.charAt(0) + ":" + e.id;
                Map<String, Object> old = into.get(e.id);
                if (old == null && e.kind.equals("islands") && RETIRED.contains(e.id) && !e.def.containsKey("kind")) {
                    problem("warning", e.source, "changes the island type \"" + e.id + "\", which STODD Core 3.12 retired (islands are"
                        + " families of biomes now): left out. Delete the file, or give it a \"kind\" to make it a type of your own");
                    continue;
                }
                if (old == null) {
                    Map<String, Object> d = new LinkedHashMap<>();
                    d.put("id", e.id);
                    merge(d, e.def);
                    d.put("id", e.id);
                    into.put(e.id, d);
                    seq.put(key, n++);
                } else {
                    merge(old, e.def);
                    old.put("id", e.id);
                }
                sources.computeIfAbsent(key, k -> new ArrayList<>()).add(e.source);
            }
        }
        sortInto(islands, types, "i:", seq);
        sortInto(bs, bosses, "b:", seq);
        applyToggles();
        for (Map<String, Object> t : types.values()) checkIsland(t);
        for (Map<String, Object> b : bosses.values()) checkBoss(b);
        compile();
    }

    // ------------------------------------------------------------------ 4.0.2: the island type switches

    /** The table of config/stodd/world.toml with one switch per island type (stodd_config/schema.json, 00_config.js). */
    public static final String TOGGLES = "islandToggles";

    /**
     * [islandToggles] of config/stodd/world.toml: island type id -> on. StoddConfig.load reads the content before its .toml
     * files, so the table is read here, from the file (a set or an edit reloads both). Empty without the file.
     */
    static Map<String, Boolean> readToggles(Path root) {
        Map<String, Boolean> out = new LinkedHashMap<>();
        if (root == null) return out;
        Path f = root.resolve("config").resolve("stodd").resolve("world.toml");
        if (!Files.isRegularFile(f)) return out;
        try {
            Map<String, Object> m = stodd.core.config.Toml.parse(new String(Files.readAllBytes(f), StandardCharsets.UTF_8));
            for (Map.Entry<String, Object> e : m.entrySet()) {
                if (!e.getKey().startsWith(TOGGLES + ".")) continue;
                Object v = e.getValue();
                String sv = String.valueOf(v).trim();
                Boolean b = v instanceof Boolean ? (Boolean) v : sv.equalsIgnoreCase("false") ? Boolean.FALSE : sv.equalsIgnoreCase("true") ? Boolean.TRUE : null;
                if (b != null) out.put(e.getKey().substring(TOGGLES.length() + 1), b);
            }
        } catch (Throwable t) {
            Log.warn("[STODD Core] could not read [" + TOGGLES + "] in " + f + ": " + t);
        }
        return out;
    }

    /**
     * A type switched off in [islandToggles] is as one with "enabled": false (true leaves it as its file says). A hidden
     * type is never switched off (the route gives it to Raftel and Laugh Tale by name), and if the switches would leave no
     * ordinary type that needs no mod, Wild (else the first one switched off) stays on: the islands no special type takes
     * need one.
     */
    private void applyToggles() {
        if (builtinOnly || root == null) return;
        Map<String, Boolean> sw = readToggles(root);
        if (sw.isEmpty()) return;
        String where = "config/stodd/world.toml [" + TOGGLES + "]";
        for (Map.Entry<String, Boolean> e : sw.entrySet()) {
            Map<String, Object> t = types.get(e.getKey());
            if (t == null && !RETIRED.contains(e.getKey())) problem("warning", where, e.getKey() + ": there is no island type with this id");
            if (t != null && !e.getValue() && bool(t.get("hidden"), false))
                problem("warning", where, e.getKey() + " = false: a hidden type cannot be switched off (the route gives it to its own islands by name)");
        }
        for (Map<String, Object> t : types.values()) {
            String id = String.valueOf(t.get("id"));
            if (!Boolean.FALSE.equals(sw.get(id)) || !bool(t.get("enabled"), true) || bool(t.get("hidden"), false)) continue;
            t.put("enabled", false);
            toggledOff.add(id);
        }
        if (!toggledOff.isEmpty() && ordinaryOn() == 0) {
            String keep = null;
            if (toggledOff.contains("wild") && ordinary(types.get("wild"))) keep = "wild";
            else for (String id : toggledOff) if (ordinary(types.get(id))) { keep = id; break; }
            if (keep != null) {
                types.get(keep).put("enabled", true);
                toggledOff.remove(keep);
                problem("warning", where, "every ordinary island type (no share, no mod needed) was switched off: " + keep
                    + " stays on, for the islands no special type takes");
            }
        }
        if (!toggledOff.isEmpty()) problem("note", where, "switched off: " + String.join(", ", toggledOff)
            + " (never made on land generated from now on; their islands become other types)");
    }

    /** an island type the islands are rolled among by weight, that needs no mod: no share, not hidden, not sky or sunken */
    static boolean ordinary(Map<String, Object> t) {
        if (t == null) return false;
        String kind = str(t.get("kind"), "");
        if (kind.equals("sky") || kind.equals("deep")) return false;
        if (t.get("share") != null || bool(t.get("hidden"), false)) return false;
        if (t.get("requiresMod") != null) return false;
        return num(t.get("weight"), 10) > 0;
    }

    private int ordinaryOn() {
        int n = 0;
        for (Map<String, Object> t : types.values()) if (ordinary(t) && bool(t.get("enabled"), true)) n++;
        return n;
    }

    private void sortInto(Map<String, Map<String, Object>> from, Map<String, Map<String, Object>> to, String pre, Map<String, Integer> seq) {
        List<Map<String, Object>> list = new ArrayList<>(from.values());
        list.sort((a, b) -> {
            int c = Double.compare(num(a.get("order"), 1000), num(b.get("order"), 1000));
            if (c != 0) return c;
            return Integer.compare(seq.getOrDefault(pre + a.get("id"), 0), seq.getOrDefault(pre + b.get("id"), 0));
        });
        for (Map<String, Object> d : list) to.put(String.valueOf(d.get("id")), d);
    }

    private void parseFile(String kind, String name, String stem, String txt, List<Entry> out) {
        Object o;
        try {
            o = Lenient.parse(txt);
        } catch (IllegalArgumentException e) {
            problem("error", name, "is not valid JSON (" + e.getMessage() + "): the whole file is ignored");
            return;
        }
        if (!(o instanceof Map)) { problem("error", name, "should hold one { ... } (or { \"" + kind + "\": [ ... ] })"); return; }
        Map<String, Object> m = asMap(o);
        Object list = m.get(kind);
        if (list instanceof List) {
            Map<String, Object> shared = new LinkedHashMap<>(m);
            shared.remove(kind);
            int k = 0;
            for (Object x : (List<?>) list) {
                k++;
                if (!(x instanceof Map)) { problem("error", name, "entry " + k + " of \"" + kind + "\" is not a { ... }"); continue; }
                Map<String, Object> d = deepCopy(shared);
                merge(d, asMap(x));
                Object id = d.get("id");
                if (!(id instanceof String) || ((String) id).isEmpty()) { problem("error", name, "entry " + k + " has no \"id\""); continue; }
                out.add(new Entry(kind, (String) id, d, name));
            }
            return;
        }
        Object id = m.get("id");
        String sid = id instanceof String && !((String) id).isEmpty() ? (String) id : stem;
        out.add(new Entry(kind, sid, m, name));
    }

    private void parseTweaks(String name, String txt) {
        Object o;
        try {
            o = Lenient.parse(txt);
        } catch (IllegalArgumentException e) {
            problem("error", name, "is not valid JSON (" + e.getMessage() + "): the whole file is ignored");
            return;
        }
        if (!(o instanceof Map)) { problem("error", name, "should hold one { \"setting.path\": value, ... }"); return; }
        flatten("", asMap(o), tweaks);
    }

    private static void flatten(String pre, Map<String, Object> m, Map<String, Object> out) {
        for (Map.Entry<String, Object> e : m.entrySet()) {
            if (e.getKey().startsWith("_")) continue;
            String p = pre.isEmpty() ? e.getKey() : pre + "." + e.getKey();
            if (e.getValue() instanceof Map && !asMap(e.getValue()).isEmpty()) flatten(p, asMap(e.getValue()), out);
            else out.put(p, e.getValue());
        }
    }

    private List<Path> files(Path d) {
        List<Path> out = new ArrayList<>();
        if (!Files.isDirectory(d)) return out;
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(d)) {
            for (Path p : ds) {
                String n = p.getFileName().toString().toLowerCase();
                if (Files.isRegularFile(p) && (n.endsWith(".json") || n.endsWith(".json5")) && !n.startsWith(".")) out.add(p);
            }
        } catch (IOException e) {
            problem("error", String.valueOf(d), "could not be listed: " + e.getMessage());
        }
        out.sort((a, b) -> a.getFileName().toString().compareTo(b.getFileName().toString()));
        return out;
    }

    long stampNow() {
        if (dir == null) return 0;
        long h = 17;
        for (String kind : new String[]{"islands", "bosses", "tweaks"}) {
            for (Path f : files(dir.resolve(kind))) {
                try {
                    h = h * 31 + f.getFileName().toString().hashCode();
                    h = h * 31 + Files.getLastModifiedTime(f).toMillis();
                    h = h * 31 + Files.size(f);
                } catch (IOException e) { h = h * 31 + 1; }
            }
        }
        return h;
    }

    // ================================================================== checking

    static final Map<String, Set<String>> FIELDS = new HashMap<>();
    static void fields(String key, String... names) { FIELDS.put(key, new LinkedHashSet<>(Arrays.asList(names))); }
    static {
        String[] common = {"id", "order", "kind", "enabled", "name", "color", "weight", "share", "minDistance", "requiresMod", "mobs",
            "elevation", "names", "waystone", "locate", "hidden", "templates", "colors", "bossShare"};
        fields("island.plain", concat(common, "city", "biome", "foundation", "climate", "biomes", "ground", "fauna"));
        fields("island.dressed", concat(common, "biome", "foundation", "paint", "landmarks", "city", "climate"));
        fields("island.city", concat(common, "biome", "foundation", "city", "landmarks", "paint"));
        fields("island.sky", "id", "order", "kind", "enabled", "name", "color", "share", "minDistance", "minRadius", "names", "waystone",
            "terrain", "clouds", "streams", "dressing", "templates", "thaw");
        fields("island.deep", "id", "order", "kind", "enabled", "name", "color", "share", "names", "waystone", "terrain", "dome", "shafts", "village");
        fields("mobs", "namespaces", "alsoFrom");
        // 4.0.3: the creatures topped up round players on an island of the type (78_isle_fauna.js)
        fields("fauna", "cap", "mobs");
        fields("fauna.mob", "id", "weight", "group", "max", "in", "night");
        fields("landmarks", "density", "center", "centerRotation", "scatter");
        fields("city", "like", "plazas", "plazaHeights", "plazaHeight", "templates", "zones");
        fields("elevation", "sky", "sunken", "deep");
        fields("climate", "temperature", "humidity");
        fields("sky.thaw", "enabled", "temperature", "reach");
        fields("sky.terrain", "height", "heightVariation", "thickness", "spikes", "relief", "maxHeight", "beaches", "biome");
        fields("sky.clouds", "enabled", "width", "edge", "depth", "sinkers");
        fields("sky.streams", "count", "radius", "gap", "bridge", "ships", "players");
        fields("sky.dressing", "landmarks", "density", "extraPlants", "foundation", "styles", "scatter");
        fields("deep.terrain", "relief");
        fields("deep.dome", "base", "coastDepth", "waterAbove", "margin", "depthBelow", "slope", "lighting", "light", "breakable");
        fields("deep.shafts", "stream", "tube", "radius");
        fields("deep.village", "share", "style", "radius");
        String[] bcommon = {"id", "order", "kind", "enabled", "name", "title", "bounty", "titleStyle", "titleKey"};
        fields("boss.scripted", concat(bcommon, "base", "entity", "fallbackEntity", "health", "attack", "armor", "toughness", "speed",
            "arenaRadius", "music", "announce", "xp", "loot", "guardsRoad", "lair", "tuning"));
        fields("boss.custom", concat(bcommon, "entity", "health", "attack", "armor", "toughness", "speed", "knockbackResistance",
            "followRange", "level", "bossBar", "effects", "nbt", "xp", "loot", "spawn", "arenaRadius", "announce", "music"));
        fields("boss.mod", concat(bcommon, "entity", "spawn", "bossBar"));
        fields("boss.title", bcommon);
        fields("spawn", "routeTiers", "islandTypes", "chance", "trigger", "tier", "minDistance", "levels", "weight", "prefers", "onlyPreferred");
        fields("lair.vihitor", "enabled", "every", "minRadius");
        fields("lair.ryomengyo", "enabled", "every", "buildRange");
    }

    static String[] concat(String[] a, String... b) {
        String[] r = Arrays.copyOf(a, a.length + b.length);
        System.arraycopy(b, 0, r, a.length, b.length);
        return r;
    }

    private void keys(String where, String set, Object m) {
        if (!(m instanceof Map)) return;
        Set<String> ok = FIELDS.get(set);
        if (ok == null) return;
        for (String k : asMap(m).keySet()) {
            String bare = k.endsWith("+") ? k.substring(0, k.length() - 1) : k;
            if (bare.startsWith("_") || ok.contains(bare)) continue;
            String near = nearest(bare, ok);
            problem("warning", where, "\"" + k + "\" is not a field here (ignored)" + (near == null ? "" : "; did you mean \"" + near + "\"?"));
        }
    }

    private static String nearest(String k, Set<String> ok) {
        String best = null;
        int bd = 3;
        for (String o : ok) {
            int d = lev(k.toLowerCase(), o.toLowerCase());
            if (d < bd) { bd = d; best = o; }
        }
        return best;
    }

    private static int lev(String a, String b) {
        int[] p = new int[b.length() + 1], q = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) p[j] = j;
        for (int i = 1; i <= a.length(); i++) {
            q[0] = i;
            for (int j = 1; j <= b.length(); j++) q[j] = Math.min(Math.min(q[j - 1] + 1, p[j] + 1), p[j - 1] + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1));
            int[] t = p; p = q; q = t;
        }
        return p[b.length()];
    }

    String where(String pre, Map<String, Object> d) {
        List<String> s = sources.get(pre + d.get("id"));
        String last = s == null || s.isEmpty() ? "" : s.get(s.size() - 1);
        return (pre.startsWith("i") ? "island type " : "boss ") + d.get("id") + (last.isEmpty() ? "" : " (" + last + ")");
    }

    private void checkIsland(Map<String, Object> t) {
        String w = where("i:", t);
        String kind = str(t.get("kind"), null);
        if (kind == null) {
            kind = t.get("landmarks") instanceof Map ? "dressed" : (t.get("city") instanceof Map ? "city" : "plain");
            t.put("kind", kind);
        }
        if (!ISLAND_KINDS.contains(kind)) {
            problem("error", w, "kind \"" + kind + "\" is not one of " + ISLAND_KINDS + "; using plain");
            kind = "plain";
            t.put("kind", kind);
        }
        keys(w, "island." + kind, t);
        String id = String.valueOf(t.get("id"));
        if (kind.equals("sky") && !id.equals("sky")) problem("error", w, "kind sky is only for the island type with id \"sky\"");
        if (kind.equals("deep") && !id.equals("deep")) problem("error", w, "kind deep is only for the island type with id \"deep\"");
        if (!id.matches("[a-z0-9_]+")) problem("warning", w, "an id should be lower-case letters, digits and _ only");
        keys(w + " mobs", "mobs", t.get("mobs"));
        keys(w + " landmarks", "landmarks", t.get("landmarks"));
        keys(w + " city", "city", t.get("city"));
        if (t.get("elevation") instanceof Map) keys(w + " elevation", "elevation", t.get("elevation"));
        if (kind.equals("sky") || kind.equals("deep")) {
            for (String s : new String[]{"terrain", "clouds", "streams", "dressing", "dome", "shafts", "village", "thaw"}) keys(w + " " + s, kind + "." + s, t.get(s));
            Object sh = t.get("share");
            if (sh != null && !(sh instanceof Number) && !RARITIES.contains(String.valueOf(sh)))
                problem("error", w, "share should be a number 0-1 or one of " + RARITIES);
            return;
        }
        Object share = t.get("share"), weight = t.get("weight");
        if (share != null && weight != null) problem("warning", w, "has both share and weight: share is used (a special type), weight ignored");
        if (share == null && weight == null) {
            problem("warning", w, "has neither share (a share of all islands, 0-1) nor weight (among the ordinary types): using weight 10");
            t.put("weight", 10L);
        }
        if (share != null && (!(share instanceof Number) || num(share, 0) <= 0 || num(share, 0) > 1))
            problem("error", w, "share should be a number above 0 and at most 1 (0.04 = one island in 25)");
        if (weight != null && share == null && (!(weight instanceof Number) || num(weight, 0) < 0)) problem("error", w, "weight should be a number of 0 or more");
        Object el = t.get("elevation");
        if (el != null && !(el instanceof Map) && !Arrays.asList("any", "ground", "sky", "deep", "sunken").contains(String.valueOf(el)))
            problem("error", w, "elevation should be \"any\", \"ground\" or { \"sky\": 0-1, \"sunken\": 0-1 }");
        if (t.get("names") != null && !(t.get("names") instanceof List)) problem("error", w, "names should be a list of words [\"Isle\", \"Cove\"]");
        if (kind.equals("plain") && t.get("biome") != null && !(t.get("city") instanceof Map)) problem("warning", w, "a biome needs kind \"dressed\" (or \"city\"): a plain island keeps its natural biomes");
        if (kind.equals("city") && !(t.get("city") instanceof Map)) problem("error", w, "kind city needs a \"city\" block (at least { \"like\": \"city\" })");
        // 3.12: a biome family - the climate of the whole island
        if (t.get("climate") != null) {
            if (!(t.get("climate") instanceof Map)) problem("error", w, "climate should be { \"temperature\": \"cold\", \"humidity\": [\"humid\", \"wet\"] }");
            else {
                Map<String, Object> cm = asMap(t.get("climate"));
                keys(w + " climate", "climate", cm);
                if (IslandClimates.band(cm.get("temperature"), true) == null)
                    problem("error", w, "climate.temperature should be one of " + Arrays.asList(IslandClimates.TEMPS) + ", two of them [\"cold\", \"temperate\"], or numbers [low, high] from -1 to 1");
                if (IslandClimates.band(cm.get("humidity"), false) == null)
                    problem("error", w, "climate.humidity should be one of " + Arrays.asList(IslandClimates.HUMIDS) + ", two of them [\"humid\", \"wet\"], or numbers [low, high] from -1 to 1");
                if (t.get("biome") != null) problem("note", w, "a climate and a biome: the biome is painted over the climate's biomes where landmarks stand");
            }
        }
        // 3.12: islands of chosen biomes (any biome: the Nether's, the End's)
        if (t.get("biomes") != null) {
            boolean ok = t.get("biomes") instanceof List && !((List<?>) t.get("biomes")).isEmpty();
            if (ok) for (Object o : (List<?>) t.get("biomes")) {
                String bid = o instanceof Map ? String.valueOf(asMap(o).get("id")) : String.valueOf(o);
                if (!bid.matches("[a-z0-9_.-]+:[a-z0-9_./-]+")) ok = false;
                if (o instanceof Map && asMap(o).get("weight") != null && !(asMap(o).get("weight") instanceof Number)) ok = false;
            }
            if (!ok) problem("error", w, "biomes should be a list of biome ids [\"minecraft:crimson_forest\", { \"id\": \"betternether:gloomwood\", \"weight\": 2 }]");
        }
        // 3.14: the ground of an island of another dimension's biomes
        if (t.get("ground") != null) {
            boolean ok = t.get("ground") instanceof Map;
            String bad = null;
            if (ok) for (Map.Entry<String, Object> e : asMap(t.get("ground")).entrySet()) {
                String k = e.getKey();
                Object v = e.getValue();
                if (k.equals("depth")) { if (!(v instanceof Number)) bad = "depth should be a number of blocks"; continue; }
                // 4.0: the block put where a fluid the ground swapped in (lava for water) would touch water
                if (k.equals("barrier")) { if (!(v instanceof String) || !blockSpec((String) v)) bad = "barrier should be a block id"; continue; }
                if (k.equals("biomes")) {
                    if (!(v instanceof Map)) { bad = "biomes should map a biome id to its own blocks"; continue; }
                    for (Map.Entry<String, Object> b : asMap(v).entrySet()) {
                        if (!b.getKey().matches("[a-z0-9_.-]+:[a-z0-9_./-]+") || !(b.getValue() instanceof Map)) { bad = "biomes." + b.getKey() + " should be a biome id with a map of blocks"; continue; }
                        for (Map.Entry<String, Object> x : asMap(b.getValue()).entrySet())
                            if (!blockSpec(x.getKey()) || !(x.getValue() instanceof String) || !blockSpec((String) x.getValue())) bad = "biomes." + b.getKey() + "." + x.getKey() + " should map a block id to a block id";
                    }
                    continue;
                }
                if (!blockSpec(k) || !(v instanceof String) || !blockSpec((String) v)) bad = k + " should map a block id to a block id (\"ns:id\" or \"ns:id[prop=value]\")";
            }
            if (!ok) problem("error", w, "ground should map vanilla blocks to the blocks of the island's dimension {\"minecraft:grass_block\": \"aether:aether_grass_block\"}");
            else if (bad != null) problem("error", w, "ground: " + bad);
            if (t.get("biomes") == null) problem("note", w, "a ground but no biomes: it only changes islands of the listed biomes");
        }
        if (kind.equals("dressed") && !(t.get("landmarks") instanceof Map) && t.get("paint") == null && t.get("biome") == null)
            problem("note", w, "kind dressed but no landmarks, paint or biome: nothing will change on its islands");
        // 4.0.3: the creatures topped up round players on its islands
        if (t.get("fauna") != null) {
            if (!(t.get("fauna") instanceof Map)) problem("error", w, "fauna should be { \"cap\": 8, \"mobs\": [ { \"id\": \"alexscaves:grottoceratops\", \"weight\": 5, \"group\": [1, 3] } ] }");
            else {
                Map<String, Object> fa = asMap(t.get("fauna"));
                keys(w + " fauna", "fauna", fa);
                if (fa.get("cap") != null && (!(fa.get("cap") instanceof Number) || num(fa.get("cap"), 0) < 1)) problem("error", w, "fauna.cap should be a number of 1 or more");
                if (!(fa.get("mobs") instanceof List) || ((List<?>) fa.get("mobs")).isEmpty()) problem("error", w, "fauna.mobs should be a list of creatures [{ \"id\": \"ns:id\", \"weight\": 1 }]");
                else for (Object o : (List<?>) fa.get("mobs")) {
                    if (!(o instanceof Map)) { problem("error", w, "fauna.mobs: each creature should be { \"id\": \"ns:id\", \"weight\": 1 }"); continue; }
                    Map<String, Object> m = asMap(o);
                    keys(w + " fauna.mobs", "fauna.mob", m);
                    String mid = String.valueOf(m.get("id"));
                    if (!mid.matches("[a-z0-9_.-]+:[a-z0-9_./-]+")) problem("error", w, "fauna.mobs: \"" + mid + "\" is not an entity id (\"ns:id\")");
                    if (m.get("weight") != null && (!(m.get("weight") instanceof Number) || num(m.get("weight"), 0) < 0)) problem("error", w, "fauna.mobs " + mid + ": weight should be a number of 0 or more");
                    if (m.get("max") != null && (!(m.get("max") instanceof Number) || num(m.get("max"), 0) < 1)) problem("error", w, "fauna.mobs " + mid + ": max should be a number of 1 or more");
                    if (m.get("in") != null && !Arrays.asList("land", "water").contains(String.valueOf(m.get("in")))) problem("error", w, "fauna.mobs " + mid + ": in should be \"land\" or \"water\"");
                    if (m.get("night") != null && !(m.get("night") instanceof Boolean)) problem("error", w, "fauna.mobs " + mid + ": night should be true or false");
                    Object g = m.get("group");
                    if (g != null && !(g instanceof List && ((List<?>) g).size() == 2 && ((List<?>) g).get(0) instanceof Number && ((List<?>) g).get(1) instanceof Number
                        && num(((List<?>) g).get(0), 0) >= 1 && num(((List<?>) g).get(1), 0) >= num(((List<?>) g).get(0), 0)))
                        problem("error", w, "fauna.mobs " + mid + ": group should be [least, most], both 1 or more");
                }
            }
        }
    }

    private void checkBoss(Map<String, Object> b) {
        String w = where("b:", b);
        String kind = str(b.get("kind"), null);
        String id = String.valueOf(b.get("id"));
        if (kind == null) {
            kind = SCRIPTED.containsKey(id) ? "scripted" : (b.get("health") != null ? "custom" : (b.get("entity") != null ? "mod" : "title"));
            b.put("kind", kind);
        }
        if (!BOSS_KINDS.contains(kind)) {
            problem("error", w, "kind \"" + kind + "\" is not one of " + BOSS_KINDS + "; ignored");
            b.put("enabled", false);
            return;
        }
        keys(w, "boss." + kind, b);
        if (kind.equals("scripted") && !SCRIPTED.containsKey(id)) problem("error", w, "only " + SCRIPTED.keySet() + " are scripted bosses: use kind \"custom\" for a new one");
        if (kind.equals("scripted")) keys(w + " lair", id.startsWith("vihitor") ? "lair.vihitor" : "lair.ryomengyo", b.get("lair"));
        if (!kind.equals("scripted") && SCRIPTED.containsKey(id)) problem("error", w, "the id " + id + " belongs to a scripted boss");
        if ((kind.equals("custom") || kind.equals("mod")) && !(b.get("entity") instanceof String)) problem("error", w, "needs an \"entity\" (an entity id like \"minecraft:warden\")");
        if (kind.equals("title") && !(b.get("titleKey") instanceof String)) problem("error", w, "kind title needs a \"titleKey\"");
        Object gr = b.get("guardsRoad");
        if (gr != null && !kind.equals("scripted")) problem("error", w, "only the scripted bosses can guard a Road Poneglyph (their temples and shrines are built for them)");
        if (gr instanceof Number && (num(gr, 0) < 0 || num(gr, 0) > ROADS)) problem("error", w, "guardsRoad should be 1-" + ROADS + " (0 = none)");
        Object sp = b.get("spawn");
        if (sp instanceof Map) {
            keys(w + " spawn", "spawn", sp);
            Object it = asMap(sp).get("islandTypes");
            if (it instanceof List) {
                for (Object x : (List<?>) it) if (!types.containsKey(String.valueOf(x))) problem("warning", w, "spawn.islandTypes: there is no island type \"" + x + "\"");
                if (kind.equals("mod")) problem("warning", w, "spawn.islandTypes needs kind custom (a mod boss joins route tiers, or roams islands with spawn.levels and spawn.prefers)");
            }
            // 3.9.1: roaming bosses (64_route_bosses.js) - levels [from, to] of the route islands it is met on
            Object lv = asMap(sp).get("levels");
            if (lv != null) {
                List<?> l = lv instanceof List ? (List<?>) lv : null;
                boolean ok = l != null && (l.isEmpty() || (l.size() == 2 && l.get(0) instanceof Number && l.get(1) instanceof Number));
                if (!ok) problem("error", w, "spawn.levels should be [from, to] (island levels 1-" + LEVEL_MAX + ", e.g. [4, 9]) or [] (does not roam)");
                else if (!l.isEmpty()) {
                    double a = num(l.get(0), 1), z = num(l.get(1), 1);
                    if (a > z) problem("error", w, "spawn.levels: " + (long) a + " is above " + (long) z + " - write [from, to]");
                    else if (a < 1 || z > LEVEL_MAX) problem("warning", w, "spawn.levels: island levels run from 1 (the start) to " + LEVEL_MAX + " (Raftel)");
                }
            }
            Object pr = asMap(sp).get("prefers");
            if (pr != null && !(pr instanceof List)) problem("error", w, "spawn.prefers should be a list of island type ids, e.g. [\"ember\", \"skull\"]");
            if (pr instanceof List) for (Object x : (List<?>) pr) if (!types.containsKey(String.valueOf(x))) problem("warning", w, "spawn.prefers: there is no island type \"" + x + "\"");
            Object wt = asMap(sp).get("weight");
            if (wt != null && (!(wt instanceof Number) || num(wt, 1) < 0)) problem("error", w, "spawn.weight should be a number of 0 or more (1 = usual)");
            if (bool(asMap(sp).get("onlyPreferred"), false) && !(pr instanceof List && !((List<?>) pr).isEmpty())) problem("warning", w, "spawn.onlyPreferred without spawn.prefers: it is never met");
        }
        Object bb = b.get("bossBar");
        if (bb != null && !(bb instanceof Boolean) && !(bb instanceof String && BAR_COLORS.contains(String.valueOf(bb).toLowerCase(Locale.ROOT))))
            problem("warning", w, "bossBar should be one of " + BAR_COLORS + " (or false)");
        if (b.get("loot") != null && !(b.get("loot") instanceof List)) problem("error", w, "loot should be a list of { \"item\": ..., \"min\": 1, \"max\": 1, \"chance\": 1 }");
    }

    // ================================================================== compiling

    private void put(String path, Object v, String kind, String id, String field) {
        setAt(overlay, path, v);
        if (field != null) provenance.put(path, new String[]{kind, id, field});
    }

    private void compile() {
        Map<String, Object> themes = new LinkedHashMap<>();
        Map<String, Object> names = new LinkedHashMap<>(), ways = new LinkedHashMap<>(), dressed = new LinkedHashMap<>(), styles = new LinkedHashMap<>();
        Map<String, Object> landmarks = new LinkedHashMap<>(), groups = new LinkedHashMap<>(), info = new LinkedHashMap<>();
        overlay.put("islandThemes", themes);
        setAt(overlay, "islandNames", names);
        setAt(overlay, "waystones.styleByTheme", ways);
        setAt(overlay, "makeover.themes", dressed);
        setAt(overlay, "makeover.landmarks", landmarks);
        setAt(overlay, "city.styles", styles);
        setAt(overlay, "locate.groups", groups);
        Set<String> known = new HashSet<>(), cities = new HashSet<>();
        Map<String, String> owner = new HashMap<>();
        // templates first: every type's own, then the ones its landmarks name
        for (Map<String, Object> t : types.values()) {
            String id = String.valueOf(t.get("id"));
            if (!(t.get("templates") instanceof Map)) continue;
            for (Map.Entry<String, Object> e : asMap(t.get("templates")).entrySet()) {
                String tid = e.getKey();
                Map<String, Object> te = e.getValue() instanceof Map ? asMap(e.getValue()) : new LinkedHashMap<>();
                Object size = te.get("size");
                if (!(size instanceof List) || ((List<?>) size).size() != 3) {
                    int[] s = templateSize("isle", tid);
                    if (s == null) { problem("error", where("i:", t), "template " + tid + ": no \"size\" and no data/stodd/structures/isle/" + tid + ".nbt found to read it from"); continue; }
                    size = Arrays.asList((long) s[0], (long) s[1], (long) s[2]);
                }
                Map<String, Object> l = new LinkedHashMap<>();
                l.put("size", size);
                l.put("foot", te.get("foot") == null ? (Object) 3L : te.get("foot"));
                if (landmarks.containsKey(tid) && !Lenient.write(landmarks.get(tid)).equals(Lenient.write(l)))
                    problem("warning", where("i:", t), "template " + tid + " is also listed by " + owner.get(tid) + " with another size; this one is used");
                landmarks.put(tid, l);
                owner.put(tid, id);
                provenance.put("makeover.landmarks." + tid + ".size", new String[]{"islands", id, "templates." + tid + ".size"});
                provenance.put("makeover.landmarks." + tid + ".foot", new String[]{"islands", id, "templates." + tid + ".foot"});
            }
        }
        for (Map<String, Object> t : types.values()) {
            String id = String.valueOf(t.get("id"));
            String kind = String.valueOf(t.get("kind"));
            boolean on = bool(t.get("enabled"), true);
            info.put(id, t);
            if (t.get("names") != null) put("islandNames." + id, t.get("names"), "islands", id, "names");
            if (t.get("waystone") != null) put("waystones.styleByTheme." + id, t.get("waystone"), "islands", id, "waystone");
            if (kind.equals("sky")) { compileSky(t); continue; }
            if (kind.equals("deep")) { compileDeep(t); continue; }
            known.add(id);
            if (kind.equals("city")) cities.add(id);
            Map<String, Object> e = new LinkedHashMap<>();
            e.put("id", id);
            themes.put(id, e);
            String pre = "islandThemes." + id + ".";
            put(pre + "name", str(t.get("name"), id), "islands", id, "name");
            put(pre + "color", str(t.get("color"), "white"), "islands", id, "color");
            if (t.get("share") != null) put(pre + "chance", t.get("share"), "islands", id, "share");
            else put(pre + "weight", t.get("weight") == null ? 10L : t.get("weight"), "islands", id, "weight");
            put(pre + "mods", t.get("requiresMod"), "islands", id, "requiresMod");
            Map<String, Object> mobs = t.get("mobs") instanceof Map ? asMap(t.get("mobs")) : Collections.emptyMap();
            put(pre + "namespaces", mobs.get("namespaces") instanceof List ? mobs.get("namespaces") : new ArrayList<>(), "islands", id, "mobs.namespaces");
            if (mobs.get("alsoFrom") instanceof List) put(pre + "hosts", mobs.get("alsoFrom"), "islands", id, "mobs.alsoFrom");
            if (t.get("minDistance") != null) put(pre + "minOriginDistance", t.get("minDistance"), "islands", id, "minDistance");
            if (bool(t.get("hidden"), false)) put(pre + "hidden", true, "islands", id, "hidden");
            // 4.0: a two-coloured name (the mixed isles: first word in the first colour, the rest in the second) and
            // the share of its islands with a roaming boss (64_route_bosses.js; else bosses.roamShare)
            if (t.get("colors") instanceof List) put(pre + "colors", t.get("colors"), "islands", id, "colors");
            if (t.get("bossShare") instanceof Number) put(pre + "bossShare", t.get("bossShare"), "islands", id, "bossShare");
            e.put("kind", kind);
            if (!on) e.put("off", true);
            Object el = t.get("elevation");
            double[] sh = elevation(el);
            if (sh != null) {
                shares.put(id, sh);
                e.put("elevation", el);
            }
            // 3.12: the island's biomes (IslandBiomes; Nether and End islands): the listed biomes over the whole island
            if (t.get("biomes") instanceof List) {
                List<String> ids = new ArrayList<>();
                for (Object o : (List<?>) t.get("biomes")) {
                    String bid = o instanceof Map ? String.valueOf(asMap(o).get("id")) : String.valueOf(o);
                    int wt = o instanceof Map ? (int) Math.max(1, Math.min(20, num(asMap(o).get("weight"), 1))) : 1;
                    for (int k = 0; k < wt; k++) ids.add(bid);
                }
                if (on && !ids.isEmpty()) biomeLists.put(id, ids);
                // 4.0.2: the ground of a switched-off type too (it goes with the biomes: the mixed isles share them)
                if (t.get("ground") instanceof Map && !ids.isEmpty()) { grounds.put(id, asMap(t.get("ground"))); groundLists.put(id, ids); }
                put(pre + "biomes", t.get("biomes"), "islands", id, "biomes");
                e.put("biomes", ids.size());
            }
            // 3.12: the island's climate (a biome family): IslandClimates, and the scripts (/stodd content, "Now entering")
            if (t.get("climate") instanceof Map) {
                Map<String, Object> cm = asMap(t.get("climate"));
                double[] tb = IslandClimates.band(cm.get("temperature"), true), hb = IslandClimates.band(cm.get("humidity"), false);
                if (tb != null && hb != null) {
                    if (on) climates.put(id, new double[]{tb[0], tb[1], hb[0], hb[1]});
                    Map<String, Object> cl = new LinkedHashMap<>();
                    cl.put("temperature", Arrays.asList(tb[0], tb[1]));
                    cl.put("humidity", Arrays.asList(hb[0], hb[1]));
                    cl.put("words", IslandClimates.bandName((tb[0] + tb[1]) / 2, true) + (tb[1] - tb[0] > 0.5 ? "+" : "") + " / "
                        + IslandClimates.bandName((hb[0] + hb[1]) / 2, false) + (hb[1] - hb[0] > 0.5 ? "+" : ""));
                    put(pre + "climate", cl, "islands", id, "climate");
                    e.put("climate", cl);
                }
            }
            // where /stodd locate finds it
            if (on) {
                List<String> words = new ArrayList<>();
                if (t.get("locate") instanceof List) for (Object x : (List<?>) t.get("locate")) words.add(String.valueOf(x));
                else words.add(id.replace("_", ""));
                if (kind.equals("city")) addGroup(groups, "city", id);
                for (String wd : words) addGroup(groups, wd, id);
            }
            if (!on) continue;
            if (t.get("landmarks") instanceof Map || kind.equals("dressed")) {
                Map<String, Object> lm = t.get("landmarks") instanceof Map ? asMap(t.get("landmarks")) : Collections.emptyMap();
                String dp = "makeover.themes." + id + ".";
                put(dp + "biome", t.get("biome"), "islands", id, "biome");
                put(dp + "foundation", str(t.get("foundation"), "minecraft:stone_bricks"), "islands", id, "foundation");
                put(dp + "density", lm.get("density") == null ? (Object) 1L : lm.get("density"), "islands", id, "landmarks.density");
                put(dp + "paint", t.get("paint") instanceof List ? t.get("paint") : new ArrayList<>(), "islands", id, "paint");
                Map<String, Object> center = new LinkedHashMap<>();
                List<Object> cids = lm.get("center") instanceof List ? new ArrayList<>((List<?>) lm.get("center")) : new ArrayList<>();
                center.put("ids", cids);
                if (lm.get("centerRotation") != null) center.put("rot", lm.get("centerRotation"));
                put(dp + "center", center, "islands", id, null);
                provenance.put(dp + "center.ids", new String[]{"islands", id, "landmarks.center"});
                List<Object> sc = lm.get("scatter") instanceof List ? scatter((List<?>) lm.get("scatter")) : new ArrayList<>();
                put(dp + "scatter", sc, "islands", id, "landmarks.scatter");
                // a landmark without a template is reported and left out (the generator could not place it)
                cids.removeIf(x -> !ensureTemplate(landmarks, String.valueOf(x), t));
                sc.removeIf(x -> !ensureTemplate(landmarks, String.valueOf(asMap(x).get("id")), t));
                if (kind.equals("city")) problem("note", where("i:", t), "a city with landmarks: the city generator builds the island, the landmarks only show where it leaves room");
            }
            if (t.get("city") instanceof Map) {
                Map<String, Object> st = cityStyle(t, new HashSet<>());
                if (st != null) styles.put(id, st);
            }
        }
        compileBosses();
        overlay.put("islandTypes", info);
        knownTypes = known;
        cityTypes = cities;
        // tweaks go over everything
        for (Map.Entry<String, Object> e : tweaks.entrySet()) {
            String gone = retiredIn(e.getKey());
            if (gone != null && !types.containsKey(gone)) {
                problem("warning", "tweaks", e.getKey() + ": the island type \"" + gone + "\" was retired in STODD Core 3.12, so this is left out");
                continue;
            }
            setAt(overlay, e.getKey(), e.getValue());
        }
        index(overlay, "");
    }

    private void index(Map<String, Object> m, String pre) {
        for (Map.Entry<String, Object> e : m.entrySet()) {
            String p = pre.isEmpty() ? e.getKey() : pre + "." + e.getKey();
            flat.put(p, e.getValue());
            if (e.getValue() instanceof Map) index(asMap(e.getValue()), p);
        }
    }

    private static void addGroup(Map<String, Object> groups, String word, String id) {
        @SuppressWarnings("unchecked")
        List<Object> l = (List<Object>) groups.computeIfAbsent(word, k -> new ArrayList<>());
        if (!l.contains(id)) l.add(id);
    }

    private static List<Object> scatter(List<?> l) {
        List<Object> out = new ArrayList<>();
        for (Object x : l) {
            Map<String, Object> e = new LinkedHashMap<>();
            if (x instanceof String) { e.put("id", x); e.put("weight", 1L); }
            else if (x instanceof Map) {
                e.put("id", asMap(x).get("id"));
                e.put("weight", asMap(x).get("weight") == null ? (Object) 1L : asMap(x).get("weight"));
            } else continue;
            out.add(e);
        }
        return out;
    }

    private boolean ensureTemplate(Map<String, Object> landmarks, String tid, Map<String, Object> t) {
        if (landmarks.containsKey(tid)) return true;
        int[] s = templateSize("isle", tid);
        if (s == null) {
            problem("error", where("i:", t), "landmark " + tid + " has no template: add it under \"templates\" with its size, or put data/stodd/structures/isle/" + tid + ".nbt in a data pack (kubejs/data works); left out");
            return false;
        }
        Map<String, Object> l = new LinkedHashMap<>();
        l.put("size", Arrays.asList((long) s[0], (long) s[1], (long) s[2]));
        l.put("foot", 3L);
        landmarks.put(tid, l);
        return true;
    }

    /** {sky, sunken} shares for an elevation value, or null for "any" (the world's usual shares). */
    static double[] elevation(Object el) {
        if (el == null) return null;
        if (el instanceof Map) {
            Map<String, Object> m = asMap(el);
            Object d = m.containsKey("sunken") ? m.get("sunken") : m.get("deep");
            double s = m.get("sky") instanceof Number ? clamp01(num(m.get("sky"), 0)) : Double.NaN;
            double k = d instanceof Number ? clamp01(num(d, 0)) : Double.NaN;
            if (Double.isNaN(s) && Double.isNaN(k)) return null;
            return new double[]{s, k};
        }
        String e = String.valueOf(el);
        if (e.equals("ground")) return new double[]{0, 0};
        if (e.equals("sky")) return new double[]{1, 0};
        if (e.equals("deep") || e.equals("sunken")) return new double[]{0, 1};
        return null;
    }

    private static double clamp01(double v) { return Math.max(0, Math.min(1, v)); }

    private Map<String, Object> cityStyle(Map<String, Object> t, Set<String> seen) {
        String id = String.valueOf(t.get("id"));
        if (!seen.add(id)) { problem("error", where("i:", t), "city.like goes round in a circle"); return null; }
        Map<String, Object> c = asMap(t.get("city"));
        Map<String, Object> st = new LinkedHashMap<>();
        Object like = c.get("like");
        if (like != null) {
            Map<String, Object> other = types.get(String.valueOf(like));
            if (other == null || !(other.get("city") instanceof Map)) {
                problem("error", where("i:", t), "city.like: \"" + like + "\" is not an island type with a city");
            } else {
                Map<String, Object> base = cityStyle(other, seen);
                if (base != null) st.putAll(deepCopy(base));
            }
        }
        String sp = "city.styles." + id + ".";
        for (String k : new String[]{"plazas", "plazaHeights", "plazaHeight", "templates", "zones"}) {
            if (c.get(k) != null) { st.put(k, copy(c.get(k))); provenance.put(sp + k, new String[]{"islands", id, "city." + k}); }
        }
        if (t.get("foundation") != null || !st.containsKey("foundation")) st.put("foundation", str(t.get("foundation"), "minecraft:stone_bricks"));
        if (t.get("biome") != null || !st.containsKey("biome")) st.put("biome", str(t.get("biome"), "stodd:metropolis"));
        provenance.put(sp + "foundation", new String[]{"islands", id, "foundation"});
        provenance.put(sp + "biome", new String[]{"islands", id, "biome"});
        if (!(st.get("plazas") instanceof List) || ((List<?>) st.get("plazas")).isEmpty()) {
            problem("error", where("i:", t), "its city has no plazas (the block round the waystone): set city.plazas or city.like");
            st.put("plazas", new ArrayList<>());
        }
        Map<String, Object> ph = st.get("plazaHeights") instanceof Map ? asMap(st.get("plazaHeights")) : new LinkedHashMap<>();
        for (Object p : (List<?>) st.get("plazas")) {
            if (ph.containsKey(String.valueOf(p))) continue;
            int[] s = templateSize("city", String.valueOf(p));
            if (s != null) ph.put(String.valueOf(p), (long) s[1]);
        }
        st.put("plazaHeights", ph);
        List<Object> tl = new ArrayList<>();
        if (st.get("templates") instanceof List) {
            for (Object x : (List<?>) st.get("templates")) {
                if (!(x instanceof Map)) continue;
                Map<String, Object> e = asMap(x);
                if (e.get("height") == null) {
                    int[] s = templateSize("city", String.valueOf(e.get("id")));
                    if (s == null) problem("error", where("i:", t), "city template " + e.get("id") + ": no \"height\" and no data/stodd/structures/city/" + e.get("id") + ".nbt to read it from");
                    else e.put("height", (long) s[1]);
                }
                if (e.get("weight") == null) e.put("weight", 1L);
                if (e.get("kind") == null) e.put("kind", "quad");
                tl.add(e);
            }
        }
        if (tl.isEmpty()) problem("error", where("i:", t), "its city has no templates (city.templates or city.like)");
        st.put("templates", tl);
        if (!(st.get("zones") instanceof List)) st.put("zones", new ArrayList<>());
        // the same key order as before 3.9
        Map<String, Object> out = new LinkedHashMap<>();
        for (String k : new String[]{"plazas", "plazaHeights", "plazaHeight", "foundation", "biome", "templates", "zones"}) if (st.containsKey(k)) out.put(k, st.get(k));
        return out;
    }

    private void share(String sec, Map<String, Object> t) {
        Object sh = t.get("share");
        String id = String.valueOf(t.get("id"));
        if (sh instanceof Number) {
            put(sec + ".rarity", "normal", "islands", id, "share");
            put(sec + ".chance", sh, "islands", id, "share");
        } else {
            put(sec + ".rarity", sh == null ? "normal" : String.valueOf(sh), "islands", id, "share");
            put(sec + ".chance", -1L, "islands", id, "share");
        }
    }

    private void from(String target, Map<String, Object> t, String field, Object def) {
        Object v = at(t, field);
        if (v == NONE || v == null) v = def;
        if (v == null) return;
        put(target, v, "islands", String.valueOf(t.get("id")), field);
    }

    private void compileSky(Map<String, Object> t) {
        String s = "skyIslands.";
        from(s + "enabled", t, "enabled", true);
        share("skyIslands", t);
        from(s + "height", t, "terrain.height", 190L);
        from(s + "heightVariation", t, "terrain.heightVariation", 12L);
        from(s + "thickness", t, "terrain.thickness", 48L);
        from(s + "spikes", t, "terrain.spikes", 10L);
        from(s + "relief", t, "terrain.relief", 0.85);
        from(s + "maxHeight", t, "terrain.maxHeight", 316L);
        from(s + "minSpawnDistance", t, "minDistance", 700L);
        from(s + "minRadius", t, "minRadius", 40L);
        from(s + "biome", t, "terrain.biome", "natural");
        from(s + "beaches", t, "terrain.beaches", false);
        from(s + "landmarks", t, "dressing.landmarks", true);
        from(s + "landmarkDensity", t, "dressing.density", 0.9);
        from(s + "extraPlants", t, "dressing.extraPlants", 0L);
        from(s + "cloudSea", t, "clouds.enabled", true);
        from(s + "cloudWidth", t, "clouds.width", 56L);
        from(s + "cloudEdge", t, "clouds.edge", 3L);
        from(s + "cloudDepth", t, "clouds.depth", 6L);
        from(s + "cloudSinkers", t, "clouds.sinkers", new ArrayList<>(Collections.singletonList("devil_fruit_user")));
        from(s + "streams", t, "streams.count", 1L);
        from(s + "streamRadius", t, "streams.radius", 10L);
        from(s + "streamGap", t, "streams.gap", 24L);              // 3.12.1: outside the cloud sea
        from(s + "streamBridge", t, "streams.bridge", 7L);          // 4.0: a cloud bridge to the cloud sea (width; 0 = none)
        from(s + "streamShips", t, "streams.ships", true);
        from(s + "streamPlayers", t, "streams.players", true);
        from(s + "thaw", t, "thaw.enabled", true);
        from(s + "thawTemperature", t, "thaw.temperature", -0.4);
        from(s + "thawReach", t, "thaw.reach", 112L);
        from("makeover.sky.foundation", t, "dressing.foundation", "minecraft:stone");
        from("makeover.sky.styles", t, "dressing.styles", new ArrayList<>());
        Object sc = at(t, "dressing.scatter");
        List<Object> list = sc instanceof List ? scatter((List<?>) sc) : new ArrayList<>();
        put("makeover.sky.scatter", list, "islands", "sky", "dressing.scatter");
        @SuppressWarnings("unchecked")
        Map<String, Object> lm = (Map<String, Object>) at(overlay, "makeover.landmarks");
        list.removeIf(x -> !ensureTemplate(lm, String.valueOf(asMap(x).get("id")), t));
    }

    private void compileDeep(Map<String, Object> t) {
        String s = "deepIslands.";
        from(s + "enabled", t, "enabled", true);
        share("deepIslands", t);
        from(s + "domeBase", t, "dome.base", 12L);
        from(s + "coastDepth", t, "dome.coastDepth", -3L);
        from(s + "waterAbove", t, "dome.waterAbove", 6L);
        from(s + "relief", t, "terrain.relief", 0.85);
        from(s + "margin", t, "dome.margin", 40L);
        from(s + "depthBelow", t, "dome.depthBelow", 24L);
        from(s + "slope", t, "dome.slope", 64L);
        from(s + "stream", t, "shafts.stream", true);
        from(s + "tube", t, "shafts.tube", true);
        from(s + "streamRadius", t, "shafts.radius", 10L);
        from(s + "lighting", t, "dome.lighting", 4L);
        from(s + "bubbleLight", t, "dome.light", 13L);
        from(s + "bubbleBreakable", t, "dome.breakable", false);
        from(s + "villages", t, "village.share", 0L);
        from(s + "villageStyle", t, "village.style", "city_primitive");
        from(s + "villageRadius", t, "village.radius", 140L);
    }

    static final String[][] BOSS_COMMON = {
        {"enabled", "enabled"}, {"name", "name"}, {"entity", "entity"}, {"fallbackEntity", "fallbackEntity"}, {"health", "health"},
        {"attack", "attack"}, {"armor", "armor"}, {"toughness", "toughness"}, {"speed", "speed"}, {"arenaRadius", "arenaRadius"},
        {"music", "music"}, {"announce", "announce"}, {"xp", "xpOrbs"}
    };

    private void compileBosses() {
        List<Object> titles = new ArrayList<>();
        Object[] roads = new Object[ROADS];
        Arrays.fill(roads, "none");
        Map<String, Object> defs = new LinkedHashMap<>();
        for (Map<String, Object> b : bosses.values()) {
            String id = String.valueOf(b.get("id"));
            String kind = String.valueOf(b.get("kind"));
            boolean on = bool(b.get("enabled"), true);
            String titleKey = str(b.get("titleKey"), null);
            if (kind.equals("scripted")) {
                String sec = SCRIPTED.get(id);
                if (sec == null) continue;
                if (titleKey == null) titleKey = "stodd:" + id;
                Map<String, Object> s = new LinkedHashMap<>();
                setAt(overlay, sec, s);
                for (String[] f : BOSS_COMMON) {
                    if (b.containsKey(f[0])) put(sec + "." + f[1], b.get(f[0]), "bosses", id, f[0]);
                }
                if (b.get("tuning") instanceof Map) {
                    for (Map.Entry<String, Object> e : asMap(b.get("tuning")).entrySet()) put(sec + "." + e.getKey(), e.getValue(), "bosses", id, "tuning." + e.getKey());
                }
                if (b.get("loot") != null) put(sec + ".loot", b.get("loot"), "bosses", id, "loot");
                if (b.get("lair") instanceof Map) {
                    Map<String, Object> l = asMap(b.get("lair"));
                    if (id.equals("vihitor")) {
                        if (l.containsKey("enabled")) put("skyIslands.temples", l.get("enabled"), "bosses", id, "lair.enabled");
                        if (l.containsKey("every")) put("skyIslands.templeEvery", l.get("every"), "bosses", id, "lair.every");
                        if (l.containsKey("minRadius")) put("skyIslands.templeMinRadius", l.get("minRadius"), "bosses", id, "lair.minRadius");
                    } else if (id.equals("ryomengyo")) {
                        if (l.containsKey("enabled")) put(sec + ".shrines", l.get("enabled"), "bosses", id, "lair.enabled");
                        if (l.containsKey("every")) put(sec + ".shrineEvery", l.get("every"), "bosses", id, "lair.every");
                        if (l.containsKey("buildRange")) put(sec + ".buildRange", l.get("buildRange"), "bosses", id, "lair.buildRange");
                    }
                }
                Object gr = b.get("guardsRoad");
                if (gr instanceof Number) {
                    int r = (int) num(gr, 0);
                    if (r >= 1 && r <= ROADS) {
                        if (!"none".equals(roads[r - 1])) problem("warning", where("b:", b), "Road " + r + " is also guarded by " + roads[r - 1] + "; " + id + " takes it");
                        roads[r - 1] = id;
                    }
                }
            } else if (kind.equals("mod")) {
                if (titleKey == null) titleKey = str(b.get("entity"), id);
                if (on && b.get("spawn") instanceof Map) defs.put(id, b);
            } else if (kind.equals("custom")) {
                if (titleKey == null) titleKey = "stodd:" + id;
                b.put("titleKey", titleKey);
                if (on) defs.put(id, b);
            }
            if (!on && !kind.equals("scripted")) continue;
            if (b.get("title") instanceof String && titleKey != null) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("boss", titleKey);
                row.put("title", b.get("title"));
                if (b.get("bounty") != null) row.put("bounty", b.get("bounty"));
                if (b.get("titleStyle") != null) row.put("style", b.get("titleStyle"));
                titles.add(row);
            }
        }
        setAt(overlay, "bounty.bossTitles", titles);
        // 3.14.1: say so when a guardian 3.11 retired still holds a road (its old shrine / temple is built there)
        for (int r = 0; r < ROADS; r++) {
            String g = String.valueOf(roads[r]), nw = RETIRED_GUARDIANS.get(g);
            if (nw == null) continue;
            Map<String, Object> b = bosses.get(g);
            problem("warning", b == null ? "b:" + g : where("b:", b), "Road " + (r + 1) + " is still guarded by " + g
                + ", whom STODD Core 3.11 retired: its old " + (g.startsWith("vihitor") ? "Sacred Temple" : "Drowned Shrine")
                + " is built there. Set \"guardsRoad\": 0 in that file to give the road back to " + nw);
        }
        setAt(overlay, "roadGuardians.bosses", new ArrayList<>(Arrays.asList(roads)));
        overlay.put("bossDefs", defs);
    }

    // ================================================================== output

    String scriptJsonOf() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("version", VERSION);
        Map<String, Object> set = deepCopy(overlay);
        // the scripts keep islandThemes as a list in roll order
        Object th = set.get("islandThemes");
        if (th instanceof Map) {
            List<Object> list = new ArrayList<>();
            for (Map.Entry<String, Object> e : asMap(th).entrySet()) {
                Map<String, Object> m = e.getValue() instanceof Map ? asMap(e.getValue()) : new LinkedHashMap<>();
                m.put("id", e.getKey());
                list.add(m);
            }
            set.put("islandThemes", list);
        }
        out.put("set", set);
        List<String> replace = new ArrayList<>();
        for (String p : OWNED) if (at(overlay, p) != NONE) replace.add(p);
        out.put("replace", replace);
        out.put("problems", problems);
        out.put("dir", dir == null ? "config/stodd/content" : String.valueOf(dir));
        return Lenient.write(out);
    }

    static boolean blockSpec(String s) { return s != null && s.matches("[a-z0-9_.-]+:[a-z0-9_./-]+(\\[[a-z0-9_]+=[a-z0-9_]+(,[a-z0-9_]+=[a-z0-9_]+)*\\])?"); }

    Set<String> knownTypes = new HashSet<>(), cityTypes = new HashSet<>();

    /** Only the live definitions reach the world generator (not the built-in-only copies made for comparing). */
    private void apply() {
        TypeRules.set(shares, knownTypes, cityTypes);
        // 3.12: biome-family islands and the thaw round raised islands (Patch396 reads them while the world generates)
        IslandClimates.set(climates, bool(at(overlay, "skyIslands.thaw"), true), num(at(overlay, "skyIslands.thawTemperature"), -0.4),
            (int) num(at(overlay, "skyIslands.thawReach"), 112));
        IslandBiomes.set(biomeLists, 144);
        IslandBiomes.setGrounds(grounds, groundLists);
    }

    private void log() {
        Log.info("[STODD Core] content: " + report() + (dir == null ? "" : " (config/stodd/content)"));
        for (Map<String, Object> p : problems) {
            String line = "[STODD Core] content " + p.get("level") + ": " + p.get("where") + ": " + p.get("text");
            if ("note".equals(p.get("level"))) Log.info(line);
            else Log.warn(line);
        }
    }

    // ------------------------------------------------------------------ the support files

    private void writeSupportFiles() {
        if (dir == null) return;
        try {
            for (String k : new String[]{"islands", "bosses", "tweaks"}) Files.createDirectories(dir.resolve(k));
            writeIfChanged(dir.resolve("README.md"), readResource("/stodd_content/README.md"));
            for (Map.Entry<String, String> e : builtinText.entrySet()) writeIfChanged(dir.resolve("defaults").resolve(e.getKey()), e.getValue());
            writeIfChanged(dir.resolve("defaults").resolve("READ ME.txt"),
                    "Copies of STODD Core's built-in island types and bosses, rewritten on every start: edits here are IGNORED.\n"
                    + "To change one, make a file in ../islands or ../bosses with the same \"id\" and only the fields you change.\n"
                    + "To start from a copy, use /stodd content new island <id> like <other id>. Field reference: ../README.md\n");
            String ex = readResource("/stodd_content/examples/index.txt");
            if (ex != null) {
                for (String line : ex.split("\\R")) {
                    String p = line.trim();
                    if (p.isEmpty()) continue;
                    writeIfChanged(dir.resolve("examples").resolve(p), readResource("/stodd_content/examples/" + p));
                }
            }
        } catch (IOException | RuntimeException e) {
            Log.warn("[STODD Core] could not write the files in " + dir + ": " + e);
        }
    }

    private static void writeIfChanged(Path f, String text) throws IOException {
        if (text == null) return;
        byte[] b = text.getBytes(StandardCharsets.UTF_8);
        if (Files.exists(f) && Arrays.equals(Files.readAllBytes(f), b)) return;
        Files.createDirectories(f.getParent());
        Path tmp = f.resolveSibling(f.getFileName() + ".tmp");
        Files.write(tmp, b);
        Files.move(tmp, f, StandardCopyOption.REPLACE_EXISTING);
    }

    // ------------------------------------------------------------------ moving old .toml settings into the content folder

    private static void settle() {
        if (adopted.isEmpty() || cur == null || cur.dir == null) return;
        Content c = cur;
        Map<String, Object> got = new LinkedHashMap<>(adopted);
        adopted.clear();
        try {
            int n = c.migrate(got);
            if (n > 0) {
                Log.info("[STODD Core] moved " + n + " island / boss setting(s) from the .toml files into config/stodd/content (they live there from 3.9 on)");
                init(c.root);
            }
        } catch (Throwable t) {
            Log.error("[STODD Core] could not move the old island / boss settings into config/stodd/content: " + t, t);
        }
    }

    private int migrate(Map<String, Object> got) throws IOException {
        Content base = load(null, true);
        Map<String, Map<String, Object>> edits = new TreeMap<>();
        Map<String, Object> rest = new LinkedHashMap<>();
        int n = 0;
        Object chance = null;
        for (Map.Entry<String, Object> e : got.entrySet()) {
            String key = e.getKey();
            Object v = e.getValue();
            Object bv = at(base.overlay, key);
            if (bv != NONE && same(v, bv)) continue;
            if (key.equals("bounty.bossTitles")) { n += migrateTitles(base, v, edits); continue; }
            if (key.equals("roadGuardians.bosses")) { n += migrateRoads(base, v, edits); continue; }
            String[] pv = base.provenance.get(key);
            if (pv == null) { rest.put(key, v); n++; continue; }
            if (pv[2].equals("share")) {
                if (key.endsWith(".chance")) { if (num(v, -1) >= 0) { edit(edits, pv, "share", v); n++; } continue; }
                Object ch = got.get(key.substring(0, key.length() - ".rarity".length()) + ".chance");
                if (ch == null || num(ch, -1) < 0) { edit(edits, pv, "share", v); n++; }
                continue;
            }
            edit(edits, pv, pv[2], v);
            n++;
        }
        for (Map.Entry<String, Map<String, Object>> e : edits.entrySet()) {
            String[] k = e.getKey().split(":", 2);
            Path f = dir.resolve(k[0]).resolve(k[1].replace(':', '_') + ".json");
            Map<String, Object> d = new LinkedHashMap<>();
            if (Files.exists(f)) {
                try {
                    Object o = Lenient.parse(new String(Files.readAllBytes(f), StandardCharsets.UTF_8));
                    if (o instanceof Map) d = asMap(o);
                } catch (IllegalArgumentException x) { f = f.resolveSibling(k[1].replace(':', '_') + "-from-old-toml.json"); }
            }
            if (!d.containsKey("id")) {
                Map<String, Object> o = new LinkedHashMap<>();
                o.put("id", k[1]);
                o.putAll(d);
                d = o;
            }
            for (Map.Entry<String, Object> fe : e.getValue().entrySet()) setAt(d, fe.getKey(), fe.getValue());
            writeIfChanged(f, "// Moved here from config/stodd/*.toml by STODD Core 3.9: these settings now live in config/stodd/content.\n"
                    + "// Only the fields that differed from the built-in ones. Field reference: config/stodd/content/README.md\n" + Lenient.pretty(d) + "\n");
        }
        if (!rest.isEmpty()) {
            Path f = dir.resolve("tweaks").resolve("old-settings.json");
            Map<String, Object> d = new LinkedHashMap<>();
            if (Files.exists(f)) {
                try {
                    Object o = Lenient.parse(new String(Files.readAllBytes(f), StandardCharsets.UTF_8));
                    if (o instanceof Map) d = asMap(o);
                } catch (IllegalArgumentException x) { f = f.resolveSibling("old-settings-2.json"); }
            }
            d.putAll(rest);
            writeIfChanged(f, "// Moved here from config/stodd/*.toml by STODD Core 3.9 (settings of island types / bosses the built-in definitions\n"
                    + "// do not have). A tweak sets one setting by its path. Field reference: config/stodd/content/README.md\n" + Lenient.pretty(d) + "\n");
        }
        return n;
    }

    private static void edit(Map<String, Map<String, Object>> edits, String[] pv, String field, Object v) {
        edits.computeIfAbsent(pv[0] + ":" + pv[1], k -> new LinkedHashMap<>()).put(field, v);
    }

    private int migrateTitles(Content base, Object v, Map<String, Map<String, Object>> edits) {
        if (!(v instanceof List)) return 0;
        Map<String, String> byKey = new HashMap<>();
        Map<String, Map<String, Object>> rows = new HashMap<>();
        for (Map<String, Object> b : base.bosses.values()) {
            String kind = String.valueOf(b.get("kind"));
            String k = str(b.get("titleKey"), kind.equals("mod") ? str(b.get("entity"), null) : "stodd:" + b.get("id"));
            if (k != null) byKey.put(k, String.valueOf(b.get("id")));
        }
        for (Object o : (List<?>) at(base.overlay, "bounty.bossTitles")) rows.put(String.valueOf(asMap(o).get("boss")), asMap(o));
        int n = 0;
        for (Object o : (List<?>) v) {
            if (!(o instanceof Map)) continue;
            Map<String, Object> r = asMap(o);
            String k = str(r.get("boss"), null);
            if (k != null && LEGACY_TITLE_KEYS.containsKey(k)) {   // 3.9.1: an id the old defaults had wrong
                k = LEGACY_TITLE_KEYS.get(k);
                r = new LinkedHashMap<>(r);
                r.put("boss", k);
            }
            if (k == null || (rows.containsKey(k) && same(r, rows.get(k)))) continue;
            String id = byKey.get(k);
            Map<String, Object> e = edits.computeIfAbsent("bosses:" + (id == null ? k : id), x -> new LinkedHashMap<>());
            if (id == null) { e.put("kind", "title"); e.put("titleKey", k); }
            if (r.get("title") != null) e.put("title", r.get("title"));
            if (r.get("bounty") != null) e.put("bounty", r.get("bounty"));
            if (r.get("style") != null) e.put("titleStyle", r.get("style"));
            n++;
        }
        return n;
    }

    private int migrateRoads(Content base, Object v, Map<String, Map<String, Object>> edits) {
        if (!(v instanceof List)) return 0;
        // 3.14.1: an old list names the guardians 3.11 retired: read them as the ones that took their roads (so the
        // 3.8.3-3.10 default is today's default, and moves nothing)
        List<String> l = new ArrayList<>();
        for (Object o : (List<?>) v) {
            String id = String.valueOf(o).trim();
            l.add(RETIRED_GUARDIANS.getOrDefault(id, id));
        }
        if (same(l, at(base.overlay, "roadGuardians.bosses"))) return 0;
        int n = 0;
        Set<String> placed = new HashSet<>();
        for (int r = 0; r < Math.min(ROADS, l.size()); r++) {
            String id = l.get(r);
            if (!SCRIPTED.containsKey(id)) continue;
            placed.add(id);
            edits.computeIfAbsent("bosses:" + id, x -> new LinkedHashMap<>()).put("guardsRoad", (long) (r + 1));
            n++;
        }
        for (String id : SCRIPTED.keySet()) {
            if (placed.contains(id) || !(base.bosses.get(id) != null && base.bosses.get(id).get("guardsRoad") != null)) continue;
            edits.computeIfAbsent("bosses:" + id, x -> new LinkedHashMap<>()).put("guardsRoad", 0L);
            n++;
        }
        return n;
    }

    // ================================================================== helpers

    static Path gameDir() {
        String p = System.getProperty("stodd_core.gamedir");
        if (p != null && !p.isEmpty()) return Paths.get(p).toAbsolutePath().normalize();
        try {
            Class<?> c = Class.forName("net.minecraftforge.fml.loading.FMLPaths");
            Object gd = c.getField("GAMEDIR").get(null);
            Object path = gd.getClass().getMethod("get").invoke(gd);
            if (path instanceof Path) return ((Path) path).toAbsolutePath().normalize();
        } catch (Throwable ignored) { }
        return Paths.get("").toAbsolutePath().normalize();
    }

    static String readResource(String p) {
        try (InputStream in = Content.class.getResourceAsStream(p)) {
            if (in == null) return null;
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return null;
        }
    }

    /** Size of stodd:<folder>/<id> from the jar, or from kubejs/data (a data pack KubeJS loads). */
    int[] templateSize(String folder, String id) {
        String rel = "data/stodd/structures/" + folder + "/" + id + ".nbt";
        if (root != null) {
            Path p = root.resolve("kubejs").resolve(rel);
            if (Files.isRegularFile(p)) {
                try { return Nbt.size(Files.readAllBytes(p)); } catch (IOException ignored) { }
            }
        }
        try (InputStream in = Content.class.getResourceAsStream("/" + rel)) {
            if (in != null) return Nbt.size(in);
        } catch (IOException ignored) { }
        return null;
    }

    static String stem(String name) {
        String n = name.substring(name.lastIndexOf('/') + 1);
        int d = n.indexOf('.');
        return d < 0 ? n : n.substring(0, d);
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> asMap(Object o) { return (Map<String, Object>) o; }

    static double num(Object o, double d) { return o instanceof Number ? ((Number) o).doubleValue() : d; }
    static boolean bool(Object o, boolean d) { return o instanceof Boolean ? (Boolean) o : d; }
    static String str(Object o, String d) { return o instanceof String ? (String) o : d; }

    /** Lays `src` over `dst`: objects merge, everything else (lists too) replaces; a key ending in + adds to a list. */
    @SuppressWarnings("unchecked")
    static void merge(Map<String, Object> dst, Map<String, Object> src) {
        for (Map.Entry<String, Object> e : src.entrySet()) {
            String k = e.getKey();
            Object v = e.getValue();
            if (k.endsWith("+") && k.length() > 1) {
                String b = k.substring(0, k.length() - 1);
                Object old = dst.get(b);
                if (old instanceof List && v instanceof List) { List<Object> l = new ArrayList<>((List<Object>) old); l.addAll(deepCopyList((List<?>) v)); dst.put(b, l); continue; }
                if (old instanceof Map && v instanceof Map) { merge((Map<String, Object>) old, (Map<String, Object>) v); continue; }
                dst.put(b, copy(v));
                continue;
            }
            Object old = dst.get(k);
            if (old instanceof Map && v instanceof Map) merge((Map<String, Object>) old, (Map<String, Object>) v);
            else dst.put(k, copy(v));
        }
    }

    static Object copy(Object v) {
        if (v instanceof Map) return deepCopy(asMap(v));
        if (v instanceof List) return deepCopyList((List<?>) v);
        return v;
    }

    static Map<String, Object> deepCopy(Map<String, Object> m) {
        Map<String, Object> o = new LinkedHashMap<>();
        for (Map.Entry<String, Object> e : m.entrySet()) o.put(e.getKey(), copy(e.getValue()));
        return o;
    }

    static List<Object> deepCopyList(List<?> l) {
        List<Object> o = new ArrayList<>();
        for (Object x : l) o.add(copy(x));
        return o;
    }

    /** The value at a dotted path, or NONE. */
    static Object at(Map<String, Object> m, String path) {
        Object cur = m;
        for (String p : path.split("\\.")) {
            if (!(cur instanceof Map)) return NONE;
            Map<String, Object> mm = asMap(cur);
            if (!mm.containsKey(p)) return NONE;
            cur = mm.get(p);
        }
        return cur;
    }

    static void setAt(Map<String, Object> m, String path, Object v) {
        String[] ps = path.split("\\.");
        Map<String, Object> cur = m;
        for (int k = 0; k < ps.length - 1; k++) {
            Object n = cur.get(ps[k]);
            if (!(n instanceof Map)) { n = new LinkedHashMap<String, Object>(); cur.put(ps[k], n); }
            cur = asMap(n);
        }
        cur.put(ps[ps.length - 1], v);
    }

    /** Equal as settings: numbers by value, lists and tables element by element. */
    static boolean same(Object a, Object b) {
        if (a == b) return true;
        if ((a == null || "".equals(a)) && (b == null || "".equals(b))) return true;
        if (a == null || b == null) return false;
        if (a instanceof Number && b instanceof Number) return Math.abs(((Number) a).doubleValue() - ((Number) b).doubleValue()) < 1e-9;
        if (a instanceof List && b instanceof List) {
            List<?> x = (List<?>) a, y = (List<?>) b;
            if (x.size() != y.size()) return false;
            for (int k = 0; k < x.size(); k++) if (!same(x.get(k), y.get(k))) return false;
            return true;
        }
        if (a instanceof Map && b instanceof Map) {
            Map<?, ?> x = (Map<?, ?>) a, y = (Map<?, ?>) b;
            if (!x.keySet().equals(y.keySet())) return false;
            for (Object k : x.keySet()) if (!same(x.get(k), y.get(k))) return false;
            return true;
        }
        return a.equals(b);
    }

    /** Logging through Forge's logger when it is there (slf4j), otherwise the console. */
    static final class Log {
        private static Object logger;
        private static boolean tried;
        private static Object lg() {
            if (!tried) {
                tried = true;
                try { logger = Class.forName("org.slf4j.LoggerFactory").getMethod("getLogger", String.class).invoke(null, "STODD Core"); } catch (Throwable ignored) { }
            }
            return logger;
        }
        private static void call(String m, String msg, Throwable t) {
            Object l = lg();
            if (l != null) {
                try {
                    if (t == null) l.getClass().getMethod(m, String.class).invoke(l, msg);
                    else l.getClass().getMethod(m, String.class, Throwable.class).invoke(l, msg, t);
                    return;
                } catch (Throwable ignored) { }
            }
            System.err.println(msg);
            if (t != null && Boolean.getBoolean("stodd_core.trace")) t.printStackTrace(System.err);
        }
        static void info(String m) { call("info", m, null); }
        static void warn(String m) { call("warn", m, null); }
        static void error(String m, Throwable t) { call("error", m, t); }
    }
}
