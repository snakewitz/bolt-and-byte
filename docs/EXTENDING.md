# Extending Bolt & Byte

How to add content without touching the core. Everything is data first; code is only needed for genuinely new behavior.
Run `npm test` after every change: the data-validation tests catch most mistakes (missing boards for a CPU socket, GPUs that no case/PSU can take, ...).

## 1. Add a PC part
1. Pick the file in `src/data/parts/` for the category (`cpus.ts`, `gpus.ts`, ...) and copy a neighbouring entry. `id` must be unique (`<category>-<brand>-<model>`), `size` is in meters in the lying-flat pose.
2. Real brand names belong only here (see `docs/PUBLISHING.md`).
3. The procedural model, compatibility checks, PartPort listings, jobs and the crate pick the part up automatically. To use your own 3D model, put a glTF file at `public/models/<partId>.glb` (it overrides the procedural one).
4. New *category*: add it to `Category` in `src/sim/parts/types.ts`, a `*Def` interface, a data file, a case in `checkMount` (`src/sim/machine/compat.ts`) and a model builder in `src/game/models/`. This is the only part that needs real code.

## 2. Add a fault
1. Add the id to `FaultId` and an entry to `FAULTS` in `src/data/faults.ts` (symptoms the customer says, loupe sign, KB text, fix, labor price, optional `replaces`).
2. Make it show up in boot: faults live on `PartInstance.fault`; `simulateBoot` (`src/sim/boot/`) maps fault ids to POST screens/beeps/warnings. Copy the closest existing fault there.
3. Add one test in `tests/boot.test.ts` (broken part -> expected screen; fixed -> OK). Jobs generate the fault automatically from `weight` and `minTier`.

## 3. Add a tool
1. `src/data/tools.ts`: id, name, hotbar position, prompt. Screwdrivers are `ToolId`; diagnostic tools are `HotbarTool` (`src/sim/machine/types.ts`).
2. What the tool *does* lives in `src/sim/diag/diag.ts` (pure functions, unit-tested) and the interaction in `src/game/` (`rigController.ts` / `buildController.ts`).

## 4. Add a perk or shop item
`src/data/perks.ts`: one entry; its numeric effect is read in `src/sim/progress/progress.ts` (`effects()`). Add a line to `tests/progress.test.ts`.

## 5. Add a second device type (laptop, console, ...)
Proof of concept already included: the handheld console behind the feature flag `console`.

| Piece | File |
| --- | --- |
| Data types (slots, parts, faults) | `src/sim/devices/types.ts` |
| Generic mount / boot / random broken device | `src/sim/devices/device.ts` (no device-specific code) |
| The console itself (3 parts, 3 faults) | `src/data/devices/console.ts` |
| Registration (1 line) | `src/data/devices/index.ts` |
| Feature flags | `src/flags.ts` |
| Tablet tab | `src/ui/deviceLab.ts` + 3 lines in `src/game/game.ts` |
| Tests | `tests/devices.test.ts` |

Try it: open the game with `?flags=console` (e.g. `http://localhost:5173/bolt-and-byte/?flags=console`) or run `localStorage.setItem('bolt-and-byte:flags','{"console":true}')` in the browser console. A "Console (beta)" tab appears in the tablet (Tab).

To add another device: write a `DeviceType` data file, register it in `src/data/devices/index.ts`, add its flag to `Flags` in `src/flags.ts`. No existing file in `src/sim/machine/`, `src/sim/boot/` or `src/data/parts/` is touched; the PC catalog is unaffected (a test checks this).

Not done in the proof of concept (next steps for a real device): customers/jobs for devices (generalize `generateJob` over `DeviceType`), 3D models and screws in `src/game/`, saving a device in `SaveGame` (add an optional field and bump `SAVE_VERSION`), and replacement parts on PartPort. The PC `MachineState` is intentionally still PC-specific; when a second device needs physical slots/screws, generalize `SlotDef`/`FastenerDef` first (they already carry no PC-only fields except `SlotKind`).

## 6. Windows app
`build-release.bat` builds the game with `BOLT_TARGET=app` (relative paths) into `app/www`, then packs `app/main.cjs` (Electron) into `app/release/BoltAndByte-<version>.exe`. Saves are stored in `%APPDATA%\BoltAndByte`. F11 = fullscreen, Ctrl+Shift+I = developer tools. Change the icon by editing `app/tools/make-icon.py` (needs Python + Pillow) or just replace `app/icon.png` and `app/icon.ico`.
