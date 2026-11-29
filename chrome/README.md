# STODD Chrome 1.0.1

The Project: Edgerunner addon with eleven more implants. It is a separate, optional jar: put it in `mods/` next to
STODD Core. It needs Project: Edgerunner, Palladium and KubeJS.

It has not changed since 1.0.1. The built jar is kept here as `stodd_chrome-1.0.1.jar`, and the CI puts it on the
`dist` branch next to STODD Core.

Its sources are `src/`, `script_template.js` and `tools/` (`gen_chrome.py`, `gen_chrome_art.py`, `test_chrome.js`).
They were built by the ForgeGradle project that held STODD Core up to 3.4.5. That project is in this repository's
history: commit `ae6933b`, with `build.gradle` at the top. The tools still expect that layout.
