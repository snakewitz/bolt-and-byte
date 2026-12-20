# Status

**Current phase:** P2 complete. Next: P3 (cables, ports, power chain, boot simulation) - see `docs/prompts/2_PHASE_PROMPTS.md`.

## Done (P0 + P1)
- P0: Vite + TS strict + Three.js + Vitest, GitHub Pages auto-deploy (Pages source must be "GitHub Actions"), seeded Rng, EventBus, settings store, F3 debug overlay.
- P1 shop: procedural room with counter, workbench + lamp + tray, test station, 3 open shelf units (4 levels each), shop computer desk, door (swings + bell), posters/whiteboard, stool, bin, crates, plant; day/night light cycle (sun, sky, window), opening hours 09-18 (OPEN/CLOSED badge, bell).
- P1 interaction: data-driven `InteractionSystem` (targets, occluders, per-mode actions, hover highlight). Furniture actions are placeholders (toasts).
- P1 carry/place: `src/sim/world` (placement rules, carry rules, bench state; unit-tested) + `game/carry.ts`. Pick up (E / LMB at bench), carry in hand, R rotate (90 deg), Q/LMB place on any surface (counter, bench, tray, desk, test table, shelves, floor) with green/red ghost; two-handed PC towers slow you down (x0.6). Item positions + held item are saved.
- P1 workbench mode: Space/E at the bench; smooth camera glide; RMB orbit, wheel zoom, LMB-drag rotates the PC case, F lay down/stand up, X remove side panel (panel rests on bench); items can be picked up and placed on bench/tray with the mouse cursor.
- P1 UI: HUD (money, clock, day, open badge, prompt with actions, toasts, carry hint, bench hint), tool hotbar (1-9 / wheel, placeholder tools), tablet (Tab; Job/Notes/Catalog; notes saved), pause menu (Esc) with settings (quality, render scale, FOV, sensitivity, invert Y, volumes, hints, assist overlays, minigames), Save / New game.
- P1 audio: WebAudio synthesis (footsteps, clack, door bell, UI click, whoosh, error, room ambience); sliders for master/effects/ambience.
- Save format v2 (items, heldId, bench, toolIndex, notes) with v1 migration.
- Tests: 23 unit tests (`npm test`), smoke test drives pickup/place/bench/night/pause/tablet and fails on console errors (`npm run smoke`, screenshots in `tests/out/`).

## Done (P2)
- Parts: 38 real-brand parts in `src/data/parts/*` (4 cases, 4 PSUs, 6 boards, 6 CPUs, 4 coolers, 6 RAM sticks, 5 GPUs, 5 drives, 2 fans, paste). Compatibility (`sim/machine/compat.ts`): ok / works-with-issue / blocked with plain messages (socket, DDR gen, form factor, GPU length, cooler height/radiator, PSU form factor, BIOS too old, standoffs, drive bays, M.2 kind, paste).
- Machine rules (`sim/machine/*`): slots depend on case/board/CPU, mount/unmount order, fasteners (standoffs hex, board PH2, GPU bracket PH2, PSU PH2, drives PH2, fans PH2, M.2 PH1, thumbscrews by hand), screws must be removed before a part comes out, thumbscrews lock the side panel, build report (power budget, PCIe cables, loose screws).
- Procedural models for every category (`game/models/*`), optional `public/models/<partId>.glb` override hook. Case shell with removable panel; `BuildView` renders parts/screw heads/holes; `BuildController` handles hover info, ghost preview (green/orange/red), install, remove (part goes into the hands), screwing (hold LMB with the right tool, wrong tool = slip sound), screw bin.
- Minigames (`ui/minigames.ts`): CPU/RAM/GPU seating (timing bar), thermal paste (hold to squeeze), cooler cross-pattern. Settings Full / Quick / Auto (auto = quick hold-ring after 3 wins).
- Parts crate (free test stock) between test station and workbench; tablet Build tab with the build report.
- Save format v3 (parts registry, build state, screw bin, minigame wins).
- Tests: 42 unit tests; smoke test builds a full PC through test hooks.

## Known issues / notes
- Pockets/tray for small extra items are not implemented (one held item at a time).
- Hotbar tools 1-4 work (hands, PH1, PH2, hex); the others are placeholders. Furniture interactions are mostly toasts.
- The crate is free test stock; the paid PartPort marketplace arrives in P9. Cables are not modelled yet (P3).
- Music slider/generator is not included yet (planned P10). Customers arrive in P4.
- Pointer lock quirk: after leaving the pause menu with Esc, Chrome may need one extra click on Resume.
- F4 = debug +1 hour.

## How to run
- Windows: double-click `start-game.bat`. Or `npm install` then `npm run dev`.
- Live: https://snakewitz.github.io/bolt-and-byte/
- Checks: `npm run typecheck`, `npm test`, `npm run build`, `npm run smoke`.
