# Status

**Current phase:** P1 complete. Next: P2 (parts data, procedural models, slots/snapping, screws, first minigames) - see `docs/prompts/2_PHASE_PROMPTS.md`.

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

## Next 3 steps (P2)
1. Part data schema + compatibility + MVP catalog (real brands) in `src/data/parts/*`.
2. Procedural part models + slots/snapping on a real case/board; screws & standoffs.
3. First minigames (CPU, RAM, GPU seat, thermal paste), parts crate.

## Known issues / notes
- Pockets/tray for small extra items are not implemented (one held item at a time).
- Hotbar tools do nothing yet (screws arrive in P2). Furniture interactions are toasts only.
- Music slider/generator is not included yet (planned P10). Customers arrive in P4.
- Pointer lock quirk: after leaving the pause menu with Esc, Chrome may need one extra click on Resume.
- F4 = debug +1 hour.

## How to run
- Windows: double-click `start-game.bat`. Or `npm install` then `npm run dev`.
- Live: https://snakewitz.github.io/bolt-and-byte/
- Checks: `npm run typecheck`, `npm test`, `npm run build`, `npm run smoke`.
