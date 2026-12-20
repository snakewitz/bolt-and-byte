# Status

**Current phase:** P0 complete. Next: P1 (see `docs/prompts/2_PHASE_PROMPTS.md`).

## Done (P0)
- Vite + TypeScript (strict) + Three.js + Vitest; `base: '/bolt-and-byte/'` for GitHub Pages.
- Auto-deploy: `.github/workflows/deploy-pages.yml` (push to `main` -> build -> Pages).
- Sim core: seeded `Rng`, typed `EventBus`, save schema + slots (`src/sim/core`), settings store (`src/settings.ts`).
- Game: fixed-step loop, input + pointer lock, first-person controller with AABB collision, interaction raycast ("E - ..."), placeholder shop room, HUD (crosshair/prompt/toasts/click-to-play), F3 debug overlay, autosave every 30 s.
- Tests: 8 unit tests (`npm test`), headless smoke test (`npm run smoke`, screenshot in `tests/out/`).

## Next 3 steps
1. P1: replace placeholder room details, carry/place system, workbench mode.
2. P1: tablet skeleton + tool hotbar + audio manager (WebAudio synth).
3. P1: pause menu with settings sliders.

## Known issues / notes
- Pause menu with settings UI does not exist yet (Esc just releases the mouse and shows the click-to-play overlay).
- Interaction currently only shows a toast and logs `[interact] <id>`.

## How to run
- Windows: double-click `start-game.bat`. Or `npm install` then `npm run dev`.
- Live: https://snakewitz.github.io/bolt-and-byte/
- Checks: `npm run typecheck`, `npm test`, `npm run build`, `npm run smoke`.
