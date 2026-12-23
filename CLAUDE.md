# Bolt & Byte - project rules

First-person 3D PC repair shop simulator (PC Building Simulator, but deeper: diagnosis, repair, shop, economy). Runs in the browser, hosted on GitHub Pages: https://snakewitz.github.io/bolt-and-byte/

## Working with the user
- Talk to the user in **German**, simple and non-technical (no programming experience). Code, comments, docs, file names and all in-game text are **English**.
- Ask only when truly blocked; otherwise decide, state the default in one line, continue.
- After each checkpoint: how to start, a test checklist (max 8 lines), known limitations.
- Token budget is tight (Pro plan): small vertical slices, edit don't rewrite, read only what's needed, short replies, screenshots only for visual milestones (<= 960x540).
- Read `docs/STATUS.md` first, then only the needed sections of `docs/GDD.md`. Never start the next phase unless asked. Phase prompts: `docs/prompts/2_PHASE_PROMPTS.md`.

## Game feel (user's rule)
- **Cozy, relaxing and satisfying, never a challenge.** The player should not fight the controls: no fiddly aiming, nothing blocked by things in the way, generous snapping, clear glow hints, one-key helpers for chores, a nice sound for every action.
- Playable without any technical knowledge.

## Stack & commands
TypeScript (strict) + Vite + Three.js, DOM/CSS UI (no React), Vitest, Playwright-core smoke test.
- `npm run dev` | `npm test` | `npm run typecheck` | `npm run build` | `npm run smoke` | `start-game.bat` (Windows, double-click)
- Vite `base` is `/bolt-and-byte/`. Use `import.meta.env.BASE_URL` for anything in `public/`. Scripts must work in PowerShell.
- Deploy: push to `main` -> `.github/workflows/deploy-pages.yml` builds and publishes. No branches/PRs. `npm run build` must always produce a working `dist/`.

## Architecture rules
- `src/sim/` = pure TS, NO three.js/DOM, deterministic (seeded `Rng`), fully unit-tested. `src/game/` = three.js rendering/interaction. `src/ui/` = DOM overlays. `src/data/` = data only (one file per part category; real brands ONLY here, decals text-only).
- Everything data-driven: new part/fault/tool = new data entry, not new code paths.
- `Machine` is a generic assembly of slots/ports/cables/fasteners; PC rules live in `sim/*/pc*`, so laptops/consoles can come later.
- Whole game state is one serializable object (`SaveGame`); no hidden globals.
- Small files (< ~400 lines), no `any`, no per-frame allocations in hot loops, instance repeated meshes, dispose geometry/materials.
- World unit: 1 = 1 meter. Free assets only; models are procedural (hook: `public/models/<partId>.glb` overrides, planned P2). Audio via WebAudio synthesis.

## Checkpoint = done
typecheck + test + build + smoke pass; game starts; `docs/STATUS.md` updated; commit; push to `main`.
