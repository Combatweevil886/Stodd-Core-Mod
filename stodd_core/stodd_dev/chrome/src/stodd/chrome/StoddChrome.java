package stodd.chrome;

import net.minecraftforge.fml.common.Mod;

/**
 * STODD Chrome: midgame, endgame and rare implants for Project: Edgerunner. Built into STODD Core since 4.0 (one jar), still
 * its own mod id so worlds and config/stodd/chrome.json keep working. Everything it adds is data, read by the mods it builds on:
 *   addon/stodd_chrome/items              the implant items (Palladium addon items, like Edgerunner's own)
 *   data/stodd_chrome/kubejs_scripts      registers them with Edgerunner's Ripperdoc (load, body slot, power) and runs their
 *                                         special effects; Palladium loads these scripts from every mod jar
 *   data/stodd_chrome/recipes             their assembly at Edgerunner's tailoring bench, from Edgerunner's components
 *   data/project_edgerunner/tags          lets the Ripperdoc's slots take them
 *   data/stodd_chrome/tags/items          stodd_chrome:implants (all), stodd_chrome:rare_implants (found, never assembled)
 * This class only makes it a mod (and names any old stodd_chrome jar still in mods/).
 * Sources: stodd_core/stodd_dev/chrome/ (compiled by build.sh against stodd_dev/stubs).
 */
@Mod("stodd_chrome")
public final class StoddChrome {
    public StoddChrome() {
        try { stodd.core.bundle.Bundled.chrome(); } catch (Throwable t) { /* never stop the game for a log line */ }
    }
}
