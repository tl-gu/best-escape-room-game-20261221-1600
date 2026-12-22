# ABYSSAL VAULT

**A retro-sci-fi deep-sea escape room where half the codes are written in ultraviolet ink and heat — switch your tri-spectrum visor (Normal / UV / Thermal), solve 16 puzzles across 4 3D rooms, and launch the last escape pod before the oxygen window closes.**

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/tl-gu/best-escape-room-game-20261221-1600/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/tl-gu/best-escape-room-game-20261221-1600/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

| **Airlock Antechamber — room, locks, inventory** | **UV visor — fluorescent code** | **Thermal visor — hot plate code** |
| --- | --- | --- |
| ![Airlock](screenshots/01-airlock-antechamber.jpg) | ![UV visor](screenshots/02-uv-visor-code.jpg) | ![Thermal visor](screenshots/03-thermal-visor-code.jpg) |

## Data overview (30 seconds)

| Content | Count | Detail |
| --- | ---: | --- |
| 3D rooms | **4** | Airlock Antechamber (blue) · Reactor Control (amber) · Bio-Sampling Bay (teal) · Escape Pod Gantry (emergency red) |
| Puzzles | **16** | 6 real engines: circuit/fuse-matrix ×3, hydraulic valve-balancing ×3, combination dial ×3, UV/thermal cross-room tracking ×3, sonar waveform ×2, chemical ratio mixing ×2 |
| Items | **24** | 16 field pickups/salvage + 8 crafted, each with procedural icon + inspect view |
| Crafting recipes | **8** | 6 combine (A+B→C), 1 disassembly (O2 tank → valve + shell), 1 shield assembly |
| Crew logs | **12** | Timestamped, crew-attributed, each carrying a real clue or code |
| Modes | **3** | Standard 25:00 · Free Explore (no timer) · Hardcore Speedrun 15:00 + seed-shuffled codes |
| Endings | **4** | RANK S textbook escape · standard escape · hidden self-seal (read all 12 logs) · oxygen-depleted failure |
| Hints | **48** | 3 tiers × 16 puzzles, revealed one tier at a time |
| Achievements | **18** | Spectrum, safecracker, salvage, archivist, speedrun… |
| Procedural SFX | **14** | Web Audio synthesis, zero audio files |
| Staged screenshots | **12** | Built-in `?shot=1..12` mode; 4 captures submitted under `screenshots/` |
| JS modules | **10** | Named, single-responsibility, plain scripts (file:// safe) |

## The differentiator: tri-spectrum visor

Most escape rooms hide codes in drawers. ABYSSAL VAULT hides them in **other spectrums**. The crew painted locker codes in fluorescent ink (UV only), burned safe combinations into thermal plates (Thermal only), and left hot capacitor digits glowing through a bulkhead. You switch visor modes at any time (keys `1/2/3` or the HUD switcher); fog, lighting, HUD tint, scanlines and hidden emissive layers all change, so each spectrum is a genuinely different room. Three of the sixteen puzzles are pure cross-spectrum tracking: find the code in one spectrum or room, carry it in your head, apply it in another.

Every puzzle is a real system, not a button: circuit matrices run a connectivity-graph BFS over rotatable conductor tiles; valve manifolds and chem benches solve coupled linear systems where every control moves every gauge; sonar matching scores frequency/amplitude/phase against a ghost waveform; dials and keypads check seed-derived codes that the in-world clues always display live — so Hardcore's shuffled codes stay fair.

## Gallery (4 submitted captures; the game also stages 12 scenes via `?shot=1..12`)

| | |
| --- | --- |
| ![Airlock](screenshots/01-airlock-antechamber.jpg)<br>**Airlock Antechamber — fuse matrix, crew locker, inventory** | ![UV visor](screenshots/02-uv-visor-code.jpg)<br>**UV visor — fluorescent locker code in plain sight** |
| ![Thermal visor](screenshots/03-thermal-visor-code.jpg)<br>**Thermal visor — hot-plate safe code, Reactor Control** | ![Gantry](screenshots/04-escape-pod-gantry.jpg)<br>**Escape Pod Gantry — hatch dial, launch bus, countdown** |

## Room × puzzle matrix

| Room | Puzzles (engine) | Engine code |
| --- | --- | --- |
| Airlock Antechamber | Emergency Lighting Fuse Matrix (circuit) · UV Locker Keypad (tracking) | `game/js/puzzles/circuitEngine.js`, `game/js/puzzles/fieldEngines.js` |
| Reactor Control | Coolant Loop Balance (valve) · Chief Engineer Safe (dial) · Core Bus Matrix (circuit) | `game/js/puzzles/valveEngine.js`, `game/js/puzzles/fieldEngines.js`, `game/js/puzzles/circuitEngine.js` |
| Bio-Sampling Bay | Preservative Mixing (chem) · Thermal Capacitor Cabinet (tracking) · Drain Balance (valve) · Cold-Box Dial (dial) · Tank 3 Sonar (sonar) · Neutralizing Foam (chem) | `game/js/puzzles/fieldEngines.js`, `game/js/puzzles/valveEngine.js` |
| Escape Pod Gantry | Pod Locker Keypad (tracking) · Launch Bus Matrix (circuit) · Pressure Equalization (valve) · Hatch Combination (dial) · Docking Sonar (sonar) | `game/js/puzzles/fieldEngines.js`, `game/js/puzzles/circuitEngine.js`, `game/js/puzzles/valveEngine.js` |

Progress is gated by a real dependency chain: craft a Powered Fuse → power the reactor door → UV locker gloves → valve wheel through steam → balance coolant → safe keycard → bio bay reagents, thermal keycard, drained deck, sonar array → catalyst serum → core bus → bonded master keycard → gantry → strip the O2 tank → shield, launch bus, equalizer, hatch, docking sonar → launch. Every required item and code is obtainable before the gate that needs it; the hidden ending additionally requires all 12 logs.

## How to play

- **Click glowing hotspots** to pick up, open, read and travel. **Drag** to look around.
- **Keys `1/2/3`** switch visor spectrum; `C` craft, `L` logs, `M` map, `H` hints, `Esc` closes panels.
- **Craft** at any workbench (bottom bar): green recipes are craftable with what you carry.
- **Read crew logs** — dial codes, recipes and the hidden-ending protocol live there. UV/thermal plates confirm the same digits in-world.
- HUD: oxygen + hull-pressure bars, escape-window countdown, objective line, mini blueprint with per-room puzzle counts, 8-slot paged inventory, data-capsule strip (depth / hull / puzzles / logs / seed / mode).

## Engineering highlights

- **Fully offline at runtime.** Three.js r149 UMD is vendored in `vendor/`; no CDN, no web fonts (system stack), no image or audio files. Double-clicking `index.html` works (`file://` safe plain scripts).
- **Procedural everything.** Riveted steel, hazard stripes, live console screens, porthole seascape, code plates and all 24 item icons are painted on Canvas2D (`js/proceduralTextures.js`); 14 SFX are synthesized with Web Audio (`game/js/audioSynth.js`).
- **Bright first frame.** Hemisphere light + emissive materials + ceiling strips; the menu renders over a live, slowly panning 3D airlock within ~0.5 s. WebGL failure shows a fallback message instead of a black page.
- **Seeded codes.** Codes derive deterministically from the run seed (`game/js/contentManifest.js`); Hardcore randomizes the seed and every clue (UV paint, thermal plate, log text) re-renders with the live code.
- **Auto-save.** Run state persists to `localStorage`; Continue resumes mode, inventory, solved puzzles, logs and timer.
- **Screenshot mode.** `?shot=1..12` stages composed scenes + HUD states (menu, spectra, puzzle close-ups, red alert, RANK S, map/settings) with the timer frozen.

## Content-verification matrix

Every number above is counted from data, not typed from memory:

| Claim | Source of truth | How it is counted |
| --- | --- | --- |
| 4 rooms, 16 puzzles (3/3/3/3/2/2 by engine) | `game/js/contentManifest.js` | `ROOMS.length`, `PUZZLES.length`, grouped by `puzzle.engine` |
| 24 items (16 pickup + 8 crafted) | `game/js/contentManifest.js` | `ITEMS.length`, split by `item.kind` |
| 8 recipes, 12 logs, 3 modes, 4 endings | `game/js/contentManifest.js` | `RECIPES/LOGS/MODES/ENDINGS.length` |
| 48 hints | `game/js/contentManifest.js` | Sum of `puzzle.hints.length` (3 × 16) |
| 18 achievements | `game/js/contentManifest.js` | `ACHIEVEMENTS.length` |
| 14 SFX | `game/js/audioSynth.js` | Keys of the `SFX` registry (`AV.Audio.sfxCount()`) |
| 4 submitted screenshots | `screenshots/01-…jpg` … `04-…jpg` | Real captures from the built-in `?shot=1..12` staging (12 scenes) |
| Live recount | Browser console | `AV.Game.counts()` returns every figure above from the running game |

## Directory map

```
main.ts                     Hand-in program: copies game/ + screenshots/, writes dossier.json
vendor/makefun-game.ts      Kit dossier library, unchanged
game/index.html             HUD shell, menu, modal, results
game/css/style.css          Retro-sci-fi HUD, visor overlays, puzzle panels
game/js/contentManifest.js  All countable content + seeded code derivation
game/js/proceduralTextures.js Canvas2D textures, screens, code plates, item icons
game/js/renderer3d.js       Four 3D rooms, hotspots, drag-look, animation
game/js/visorEffects.js     Normal / UV / Thermal spectrum switching
game/js/audioSynth.js       14 procedural Web Audio effects
game/js/hudController.js    Bars, countdown, blueprint, inventory, toasts, modal
game/js/puzzles/circuitEngine.js Fuse-matrix connectivity graph
game/js/puzzles/valveEngine.js   Hydraulic pressure balancing
game/js/puzzles/fieldEngines.js  Dial, tracking keypad, sonar, chem mixing
game/js/main.js             State, gating, rewards, endings, save, ?shot staging
game/vendor/three.min.js    Three.js r149 (MIT), vendored for offline use
screenshots/                4 submitted captures (01–04)
```

## How to run

Open `game/index.html` in any modern browser — double-click works, no server, no build step, no network. Optionally serve the folder (`python3 -m http.server`) and visit `game/index.html?shot=3` for the UV staging. Pick a mode on the menu; Standard is the intended first run.
