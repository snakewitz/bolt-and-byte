# Status

**Current phase:** P5 complete. Next: P6 - see `docs/prompts/2_PHASE_PROMPTS.md`.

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

## Done (P3)
- Ports/cables (`sim/machine/ports.ts`): ATX 24-pin, EPS 8-pin, PCIe 6/8-pin, 12VHPWR, SATA power + data, front-panel header, fan headers. Distinct colors/sizes; wrong plug into a socket is refused with an explanation. Cables are 3D spline tubes with sag (`game/cableView.ts`): LMB a PSU/drive/case cable end to pick it up, LMB a matching socket to plug in, LMB a plugged connector to unplug, Q drops the cable. Cables drop off when a part is removed.
- `simulateBoot` v1 (`sim/boot/boot.ts`, 25 table-driven tests): AC -> PSU switch -> standby -> power button (front panel) -> rails -> CPU/EPS/BIOS -> RAM -> GPU/PCIe power/iGPU -> storage -> display routing; outputs debug LEDs, Q-code, beep pattern, fans, thermals, power draw, shutdowns, screen state.
- Bench "PC panel": AC cord, PSU switch, power button, monitor cable (HDMI/DP to GPU or board), monitor source, BIOS view, stress test; fake monitor shows No signal / Input not found / POST / BIOS / No bootable device / desktop. Beeps + fan hum are synthesized; debug LEDs, standby LED, Q-code and fan rotors animate on the 3D models.
- Hints setting shows the simulator's last log line in the panel.
- Save v4 (rig + activeFaults).

## Done (P4) - MVP
- Fault engine: 11 faults in `src/data/faults.ts` (dead/weak PSU, shorted GPU, bad/loose RAM, missing EPS / PCIe power, dried paste, dust, dead SSD, misplugged front panel) with symptoms, loupe sign, knowledge-base text, fix, labor price. Faults live on part instances (`PartInstance.fault`) or the machine state and flow through `simulateBoot`.
- Diagnosis tools (hotbar): loupe (5-9 keys: hover parts/ports to read signs), PSU tester (LMB the PSU), compressed air (LMB the cooler). Hints setting adds a knowledge-base line to the ticket.
- Jobs (`sim/jobs/jobs.ts`, 21 tests): 3 customer PC templates by tier, seeded job generator, quote evaluation (budget / fair price), settlement (pay, tip, rating, XP), level curve.
- Customers (`game/jobController.ts`): arrive during opening hours (every 20-40 game min), walk to the counter, talk with E: accept (workbench must be empty) / decline. Tablet Job tab: ticket, quote form, "notify customer", skip time, level/XP/rating. Customer returns 30 game min after notify, PC is stress-tested, payout + XP + rating, PC leaves.
- Save v5 (job, offer, xp, ratings, jobsDone, nextArrival).

## Done (P5)
- Cable management: E on a plugged cable ties it down (uses a cable tie from the drawer, 25 at start; E again cuts it). `sim/machine/tidy.ts`: tidiness 0-100 (untied = 25, heavy power cables count double), airflow factor on CPU cooling (up to 8 %), panel will not close over 8+ loose cables (tidiness < 40), tidiness shown on hover, in the Build tab and in the payout (messy: -1 rating; neat >= 80: +10 XP). Customer PCs arrive neat.
- Peripherals in the bench PC panel: keyboard, mouse, LAN cable (link LED), USB stick (OS installer / driver pack / memory test). They are used by the software layer in P6.

## Known issues / notes
- Customers' parts are replaced from the free crate; the quote "parts" price is just a number until the marketplace (P9) exists.
- Only one job at a time; the customer PC is placed straight onto an empty bench.
- Pockets/tray for small extra items are not implemented (one held item at a time).
- Hotbar tools 1-8 work (hands, PH1, PH2, hex, air, PSU tester, ESD strap placeholder, loupe); multimeter is a placeholder. Furniture interactions are mostly toasts.
- The crate is free test stock; the paid PartPort marketplace arrives in P9. Cables are not modelled yet (P3).
- Music slider/generator is not included yet (planned P10).
- Pointer lock quirk: after leaving the pause menu with Esc, Chrome may need one extra click on Resume.
- F4 = debug +1 hour.

## How to run
- Windows: double-click `start-game.bat`. Or `npm install` then `npm run dev`.
- Live: https://snakewitz.github.io/bolt-and-byte/
- Checks: `npm run typecheck`, `npm test`, `npm run build`, `npm run smoke`.
