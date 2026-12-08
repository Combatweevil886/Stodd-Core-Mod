# STODD Chrome (built into STODD Core since 4.0)

STODD Chrome, the Project: Edgerunner addon, is **inside the STODD Core jar** since 4.0. There is no separate jar any more:
delete `stodd_chrome-*.jar` from `mods/` (two copies of the mod id `stodd_chrome` stop Forge at load). The mod id is
unchanged, so worlds, installed implants and `config/stodd/chrome.json` keep working.

It still needs Project: Edgerunner, Palladium and KubeJS for the implants to load. Without them STODD Core loads as usual
and the implants are simply not there.

The same goes for **Eureka: Smooth Sailing** (mod id `smoothsailing`, the Eureka! Ships addon): delete `smoothsailing-*.jar`.
Built in, it switches itself off when Eureka! Ships is not installed.

## The implants (21)

How to get them: midgame (tier 3) and endgame (tier 5) implants are assembled at Edgerunner's tailoring bench with the
soldering iron. Rare ones are never assembled: they are only found in the deepest chests (ancient cities, end cities,
bastions, strongholds, mansions) and in the late islands' landmarks.

| implant | tier | body slot | load | what it does |
|---|---|---|---|---|
| Synaptic Accelerator | 3 | Nervous System | 24 | +10% attack speed, +5% speed |
| Subdermal Plating | 3 | Skin | 22 | +4 armor, +2 toughness |
| Grip Servos | 3 | Hands | 18 | +2 attack damage, +1 block reach |
| Adrenal Pump | 3 | Circulatory | 26 | +2 hearts, heals ½ heart every 5 s |
| Lynx Tendons | 3 | Legs | 20 | +10% speed, step up full blocks |
| **Bone Lace Frame** (4.0) | 3 | Skeleton | 22 | +2 hearts, +2 armor, 20% knockback resistance |
| **Ocular Targeting Suite** (4.0) | 3 | Face | 16 | +1 attack reach, +1 luck, +5% attack speed; what you hit glows for 4 s |
| **Hydraulic Forearms** (4.0) | 3 | Arms | 24 | +3 attack damage, harder knockback |
| **Optical Camo Weave** (4.0) | 3 | Concealment | 28 | +5% speed; crouch 2 s out of a fight to turn invisible, an attack drops it |
| Kerenzikov Reflex Core | 5 | Nervous System | 75 | +30% attack speed, +12% speed, 20% chance to slip an attack (once per 3 s) |
| Titan Dermal Weave | 5 | Skin | 85 | +8 armor, +6 toughness, 40% knockback resistance, blast-proof |
| Monowire Grips | 5 | Hands | 80 | +6 attack damage, +15% damage, +1 attack reach |
| Second Heart | 5 | Circulatory | 95 | +6 hearts, heals ½ heart every 2 s, survives a killing blow once per 3 min |
| Overclocked Neocortex | 5 | Frontal Cortex | 90 | +20% damage, +2 luck, +1.5 reach |
| Apex Sprint Actuators | 5 | Legs | 70 | +25% speed, step up two blocks, no fall damage |
| **Gorilla Arms** (4.0) | 5 | Arms | 80 | +8 attack damage, +10% attack speed, sends things flying |
| **Adamant Skeleton** (4.0) | 5 | Skeleton | 85 | +4 hearts, +4 armor, +4 toughness, 50% knockback resistance |
| **Chronos OS** (4.0) | 5 | Operating System | 90 | +10% speed and attack speed; a blow leaving you under ⅓ health slows everything near you (once a minute) |
| **Blackwall Fragment** (4.0, rare) | 5 | Frontal Cortex | 100 | +25% damage, +2 reach; hits arc into the nearest other enemy for ⅓ of the blow |
| **Leviathan Spine** (4.0, rare) | 5 | Skeleton | 100 | +5 hearts, +6 armor, +4 toughness, 60% knockback resistance |
| **Sea King Heart** (4.0, rare) | 5 | Circulatory | 100 | +4 hearts, heals ½ heart every second, each kill gives back 2 hearts |

Settings (chances, heal amounts, the arc's cap, the mark's length): `config/stodd/chrome.json`, written with the defaults on
the first start. Chest chances: `chromeLoot` in the script config (`enabled`, `rareChance`, `endgameChance`, `lateIsleChance`).

For other scripts: the item tags `stodd_chrome:implants` (all 21) and `stodd_chrome:rare_implants` (the 3 rare ones), and
`S.chromeImplants()` / `S.chromeRare()` in the scripts (79_bundled.js), which list only the ids that exist in the game.

## Sources

Everything is in `stodd_core/stodd_dev/chrome/`, and `stodd_core/stodd_dev/build.sh` builds it with the rest of STODD Core:
- `src/stodd/chrome/StoddChrome.java`: the `@Mod` (compiled against `stodd_dev/stubs`);
- `tools/gen_chrome.py`: the implant list. It writes the items, models, recipes, tags, lang and the KubeJS script
  (`data/stodd_chrome/kubejs_scripts/stodd_chrome.js`, from `script_template.js`) into the tree;
- `tools/gen_chrome_art.py`: the item textures;
- `tools/test_chrome.js`: the checks (registry, recipes, every special effect).

To add an implant: a new entry in `IMPLANTS` in `gen_chrome.py` (a `special` needs code in `script_template.js` and a check
in `test_chrome.js`), its art in `gen_chrome_art.py`, then `build.sh`.

The 1.0.1 jar's history (the ForgeGradle project that built it up to STODD Core 3.4.5) is in this repository's history:
commit `ae6933b`.
