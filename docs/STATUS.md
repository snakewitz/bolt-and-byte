# Status

**Current phase:** P11 complete (compact slice). All planned phases are done; next = playtest feedback / polish - see `docs/prompts/2_PHASE_PROMPTS.md`.

## v0.16.0 - new shop building
- Layout: entrance (z=+6) -> sales floor (decoration: slatwalls with monitors/boxed parts, glass display counters, round table, herringbone floor) -> counter across the room (z=1.0) -> workshop behind it. New games spawn behind the counter looking at the door (`SPAWN` in `src/game/shopRoom.ts`; save v9 migrates old saves, moves default stock/deliveries).
- Code: `shopKit.ts` (box merging per material, keeps draw calls low), `shop.ts` (shell, counter, door, lights), `shopSales.ts` (sales floor), `shopWork.ts` (bench shelf, microscope, soldering station, pegboard, drawer organizer, tool chest, shelves, desk).
- Customers: DOOR (0,5.6), COUNTER_SPOT (-1.5,2.1). Deliveries land on the mat at (1.6,5.0).
- v0.16.1: cable cabinet now holds three open bins heaped with coiled cables (power/HDMI/LAN); removed purposeless items (tool-case, parts boxes; old saves are cleaned); shelves hold static labelled storage bins; glitching whiteboard removed. Delivery box (real package) is the only box item left.
- v0.16.2: more detailed part models (GPU fan blades/heatpipes/vents/power pins, RAM spreader + gold fingers, PSU labelled modular panel + fan, tower cooler heatpipes + fan, board rear ports/VRM fins/M.2 covers); hover prompt is now small and sits next to the crosshair.
- v0.16.3: Esc from the pause menu no longer reopens the menu when the browser drops/refuses the mouse lock (2.5 s grace, click to re-capture).
- v0.16.4: goal panel no longer pops open on its own (hover or H only).
- v0.16.5: screws are easier to hit (angle-based snapping to the nearest screw), hold keeps progress through small mouse slips (0.25 s), screw heads show a cross, the screw spins and lifts out / sinks in while holding, rising ratchet pitch + ping when it comes free.
- v0.16.6: fan animation reworked (spin-up and coast-down, blades crawl visibly under a motion-blur disc instead of aliasing, pitched blades, correct spin axis for GPU/PSU/cooler fans); inserted USB stick is now drawn in the front port and slides in.
- v0.17.0: PC interior: PSU cable plugs now sit exactly in matching sockets on the PSU face (before they floated 1-4 cm in front, because the stub used the bay size instead of the real PSU length; offsets shared via psuStubOffset), dark painted interior lining, CPU back-plate and cable-routing cut-outs in the tray, 3.5" drive cage with trays and green latches. Smoke draw-call budget raised to 1100.
- v0.17.1: braided black cable sleeves (color code stays on connector latches + tags), richer mainboard (printed PCB, capacitor ring, chokes, chipset fins); case power button, PSU rocker and monitor button are clicked with LMB (own sounds: soft push, hard clack, light click); E only turns the PC, also with a cable in hand (LMB plugs).
- v0.17.2: two new cable faults (CPU fan cable unplugged, SATA data cable unplugged).
- v0.17.3: new fault: 24-pin power cable unplugged.
- v0.17.4: PSU, expansion-bracket and side-panel screws now sit on the visible outer rear plate (they were hidden inside the case); duplicate decor screws removed.
- v0.18.0: visual quality pass, part 1. `gfx.ts` (studio reflections + GTAO contact shadows, off on Low quality), `geo.ts` (bevelled boxes), `surfaces.ts` (shared wood/metal/plastic materials), `tests/look.mjs` (full-quality screenshots). Real models for parcel, cables, USB sticks, PC tower, keyboard, mouse, monitor, workbench, lamp, power strip, cable bins, USB drawer, stock crate. Smoke runs on Low quality for speed.
- v0.18.1: quality pass, part 2. Customers are real figures (`models/person.ts` + `models/person/`: one skinned mesh, fixed look per name, walk/idle/blink/talk animation); inline SVG icons (`ui/icons.ts`) replace the emojis; the customer dialog no longer covers the face.
- v0.18.2: quality pass, part 3. New mainboards (`models/board*.ts`), graphics cards (`gpu*.ts`), RAM and CPUs, styled per brand and tier; fan motion blur is visible again (its material was cloned); GPU power sockets 23 mm apart so two plugs fit; AM5 CPUs are LGA. Known: on ITX boards SATA/CPU_FAN/M.2 screw positions overlap the RAM slots (`boardLayouts.ts`).
- v0.18.3: quality pass, part 4. Sheet-metal cases with real cut-outs, removable side panel with hooks, drive cage, PSU, coolers, fans, drives, paste, Phillips screws (`models/case*.ts`, `psu.ts`, `coolers.ts`, `drives.ts`, `fans.ts`, `fasteners.ts`). Rear screws can be picked with the side panel on; cables are clamped inside the case; customer PCs carry real case fans (template field `fan`) instead of painted ones.
- Known layout data issues: CPU fan plug sits inside tower cooler fins, SATA ports on the long side of drives, drive bay overlaps the PSU in the Core V1, PSU wider than the Node 202 case.
- v0.19.0: quality pass, part 5 (done). Workshop and sales floor rebuilt (`shopShell.ts` room, `shopTools.ts` tool wall, `shopBins.ts`/`shopShelves.ts`, `shopTestStation.ts`, `shopLeft.ts`, `shopCounter.ts`, `shopProducts.ts`/`shopGoods.ts`): brick walls, real tools, filled bins, matching test station, slat counter, wall clock follows the game time. Shared label atlas is 1024x4096 and never throws.
- v0.20.0: random customer PCs (`sim/jobs/randomPc.ts`): any working mix of catalog parts, 9 cases, never the same case twice in a row. `sim/machine/fits.ts` answers "does it fit?" in plain words and is shared by the generator, the parts crate and PartPort: both show only fitting parts by default (toggle to show all), with the original model first. Specs replaced by a plain one-line text (`ui/partText.ts`). ITX boards (and so the three mini cases) are not used for customers yet because of the layout overlap above.
- v0.24.1: fixes. Smaller boards are drawn at their real place in bigger cases (they sat 30 mm too low, `partPose.ts`; `tests/pose.test.ts` checks every case x board). Clicks: an attached far panel seen through a tray opening no longer blocks the parts in front of it (CPU could not be removed), empty slots never hide a part (`BuildView.pick`). `tests/reach.mjs` now also clicks every part to take it out and every empty slot to put it back.
- v0.24.0: faults you can see, hear and smell. `sim/diag/senses.ts` = what is odd about a PC (noise, smoke, coffee), fan movement per part, meaning of the board light; shown by `game/faultFx.ts` (smoke, stains, burn marks, name tags) and `game/pcSounds.ts` (looped noises, quieter with distance). 7 new faults (30 in total): gpu-artifacts, gpu-loose, disk-full, drive-worn, fan-rattle, cable-in-fan, coffee; fault rules moved to `sim/jobs/faultLogic.ts`. Test kit (`sim/diag/testKit.ts`, `game/testKitBox.ts`): B swaps the part under the cursor for a known-good one and back, no screws; a PC cannot be handed over with a test part inside. Hints explain every fault (what is wrong / how to tell / what to do) and skip what is already fixed (`faultPresent`). `tests/faultTour.mjs` plays all faults in the real game.
- v0.23.0: easy cabling. Holding a cable inside the PC dims the scene, matching ends glow through everything and the plug snaps to the nearest one (`game/cableFocus.ts`); free PSU cables stand in a sorted column (`cableView.ts`); X also takes off the back panel (right side, no screws), C has a view behind the board, V ties all cables, tied cables run behind the tray through `trayHoles` (layout). Ties are reusable. Card bracket, outputs and screws line up with the card: all boards share one slot grid (`cardSlots`). Faults audited on random PCs: symptoms always really happen, two faults never sit on the same part (`faultsClash`), the customer mentions both.
- v0.22.0: every screw is reachable and every part comes out: hidden standoffs no longer steal clicks from board screws, front fan screws sit on the open side, the PSU switch no longer covers a PSU screw; `tests/reach.mjs [n]` audits random PCs by taking them apart like a player. Pointing at a part makes its screws glow faintly (`game/screwHints.ts`, setting `screwHints`). Racks and the wall organizer are low-poly closed boxes / a cabinet (`shopBins.ts`, small-stuff mesh 240k -> 111k triangles). G puts a cable away; Q / E only turn the PC.
- v0.21.0: cables without boxes. Click any port: one end plugs in, the other hangs on the cursor; click a glowing matching port to connect; click a wired port to pull that end out; G puts it away. Works from both sides, outside (`game/rigCables.ts`, split out of `rigWorld.ts`) and inside the PC (`joinEnds`/`hasFreeCable` in `sim/machine/ports.ts`; `heldCable` may now be a socket id). Cable bins, shelf and cable items are gone (old saves are cleaned); power strip socket 2 belongs to the monitor.
- `public/old/` is a frozen build of v0.17.4 (own save slot, `bolt-and-byte-old:` keys) for a before/after comparison at `/bolt-and-byte/old/`. Safe to delete.
- About 1 M triangles per frame including shadows; Low quality turns contact shadows off. Frame rate on a real GPU not measured yet.
- TODO: USB drawer polish, CPU/board close-ups.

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

## Done (P6)
- `sim/software/software.ts` (+ `tests/software.test.ts`): per-drive software state (`PartInstance.sw`: OS none/ok/corrupt, drivers chipset/gpu/lan, malware). Fresh drives from the crate are blank (no OS); customer drives come with everything installed; instances without `sw` count as healthy. Boot: USB stick boots the OS installer or memory test (before the drive); a blank/corrupt drive ends at "no bootable device" (Q-code B2).
- Full-screen monitor (PC panel button "Use PC (full screen)", `ui/monitorApp.ts`): BIOS (hardware, boot order, XMP/EXPO, clear CMOS; needs a keyboard), OS installer, memory tester, and "Bolt OS" desktop (needs a mouse) with Task manager, Devices (install drivers from the driver-pack stick or the internet), Disk health (SMART), Benchmark (scores from parts, heat, drivers, XMP, malware), Network (link, address, ping), Security scan/clean, Stress test. Missing GPU driver = blurry 640x480 look; malware = pop-ups.
- 3 software faults (corrupted OS, missing drivers, malware) in the job generator; the final check (`isRepaired`) now also requires a healthy software state, so replacing a customer's SSD means reinstalling OS + drivers.
- Tests: 120 unit tests; smoke test also drives the monitor benchmark and the customer job (fair quote).

## Done (P7, compact)
- 6 new faults (17 in total with the software ones): bent socket pins, burnt VRM (smoke wisp + smell on power-on), bulging capacitors (reboots under load), flat CMOS battery (POST warning; fix with a spare CR2032: E on the board), dead CPU fan, unstable XMP memory (crashes only under load with XMP on; fix in the BIOS). All covered by the "every fault is detectable and fixable" test (job sweep now 120 seeds).
- Tools: multimeter (hotbar 9: hover a PSU cable end for rail voltages, the board for the CMOS battery), ESD strap (hotbar 7 toggles it; without it 4 % per CPU/RAM/GPU/board install gives a static snap = latent damage that behaves like a dead part). Boot results now carry POST `warnings` (shown on the full-screen monitor and BIOS) and a press-time `warning` (smell/smoke/click).
- Not built (P7 candidates for later): POST diagnostic card, thermal camera, RJ45/USB cable tester, bent-pin forced-fit, monitor backlight/dead-pixel faults, secondary-fault chains beyond 2 faults per job.

## Done (P8)
- XP, levels (level = floor(sqrt(xp/100))+1, job tier follows level up to 3) and one perk point per level. Tablet tabs **Perks** (10 perks in 5 branches: Speed, Diagnostics, Business, Logistics, Hardware mastery) and **Shop** (tools, upgrades, supplies; buying only at the shop computer, E). Data in `src/data/perks.ts`, rules in `src/sim/progress/progress.ts` (13 tests).
- Real effects: screw speed (quick hands, electric screwdriver, tool wall), quicker quick-mode for minigames, minigame quality floor, ESD risk (steady hands halves, ESD mat removes), hint charges per job with hints off, bigger customer budgets, bigger tips (charmer, waiting area), +XP, shop discount, daily restock, more customers (neon sign).
- Daily rent ($30, charged at each new day, never below $0) and an autosave at every new day. Pause menu: Export save (JSON download) / Import save. Save v6; round-trip test of a rich state.

## Done (P9, compact)
- **PartPort** (tablet tab, ordering only at the shop computer): browse by category + text search, 2-5 sellers per part (official, express, discount, grey-market 3rd party, used refurb) with price, rating, grade, delivery time and review snippets; listings are regenerated deterministically every game day (`src/sim/market/market.ts`, 7 tests). Cheap grey sellers have a high dead-on-arrival chance; used parts have an uncertain real condition (grade is only a hint).
- Deliveries: an order arrives after its delivery time as a box at the delivery spot by the door (item `box:<order>`). Pick it up and press **F** to open it; the part goes into your hands (DOA parts carry a hidden fault). Returns within 3 game days: DOA = full refund, working part = 20 % restocking fee, must be loose (not installed).
- Used-parts trade: the customer's replaced broken parts stay behind (used/scrap) and can be sold on PartPort ("Sell parts": faulty = scrap price) or used for swap-testing.
- Customers: personalities (patient / impatient / tight on money / generous) affect budget, wait tolerance and tips; regulars come back by name (+10 % budget); quotes that are too high get a counter-offer.
- Save v7 (orders, regulars).
- Not built: walk-in buyers, extra job types (upgrade builds, data recovery, networking), refurbishing minigames, PartPort listing of your own items.

## Done (P10, compact)
- Catalog grew from 38 to **115 parts** (8 more cases incl. ITX cubes, 7 PSUs, 8 boards incl. AM5/Z790/B760 and an ITX, 14 CPUs, 11 GPUs from GT 1030 to RTX 4080 / RX 7900 XTX, 8 RAM kits up to 32 GB DDR5, 9 drives, 8 coolers incl. 360 AIO, 4 fans, 2 pastes). Consistency test: every CPU/RAM has a matching board, every GPU can be powered, every GPU fits some case. Procedural models exist for all of them (checked in the smoke test).
- Audio: generated background music (new Music slider), fan hum gets higher/louder under load, GPU coil whine during stress tests.
- Onboarding: HUD objective box for the first two jobs, derived from the job state (`sim/progress/tutorial.ts`, switch off in the pause menu: "Tutorial objectives").
- Performance check: full build on the bench = ~395 draw calls, ~18k triangles (smoke test asserts < 900 calls). Quality presets (shadow size, pixel ratio, render scale) exist since P0.
- Not built: new part categories (Wi-Fi/sound/capture cards, optical drives, ARGB strips, DDR3 retro parts), extra case/GPU shell variety beyond the existing procedural styles, contact shadows. An actual 60 fps measurement on the user's PC is still pending (use F3 for the FPS counter).

## Done (P11, compact)
- Windows app: Electron shell in `app/` (`main.cjs` serves the built game through a private `bolt://` address, window 1280x720, F11 fullscreen, saves in `%APPDATA%\BoltAndByte`). `build-release.bat` -> `app/release/BoltAndByte-0.1.0.exe` (portable single file). Generated icon (`app/icon.png/.ico`). `BOLT_TARGET=app` makes Vite use relative paths; the web build is unchanged. Verified here: the app shell runs under Electron 33 + Xvfb, the game starts, localStorage works. NOT verified: the actual `.exe` packaging (needs Windows; first run downloads ~150 MB).
- Second device type proof of concept behind feature flag `console` (`src/flags.ts`; enable with `?flags=console`): data-driven handheld console (3 parts, 3 faults), generic mount/boot code in `src/sim/devices/`, tablet tab "Console (beta)". 7 tests; the PC core is untouched.
- Tablet Catalog tab now lists all 115 parts by category (was a placeholder).
- Docs: `docs/EXTENDING.md` (parts, faults, tools, perks, devices, Windows app) and `docs/PUBLISHING.md` (brand swap list, licenses, identity points).

## Done (v0.12.0, after P11: physical wiring + version display)
- The old "PC panel" is gone. Everything is physical now (`src/game/rigWorld.ts`, rules in `src/sim/rig/wiring.ts`, save v8 with `wires` + `monitor`): monitor with power/input buttons and a live screen texture, keyboard, mouse, power strip and network socket on the bench wall, a cable cabinet (power/HDMI/DisplayPort/LAN/USB boxes), a labelled USB drawer (OS installer, driver pack, memory test), and real ports on the case (front: power button + USB; rear: PSU inlet + switch, board I/O, graphics card outputs; they only exist while the part is installed).
- Cable flow: E on a box = take cable, E on a port = plug first end, E on the second port = plug second end (Q drops it, E on a plugged port = unplug and hold it). Wrong cable/port combinations are refused with a reason. `deriveRig()` turns the cables into the old `Rig` fields, so boot/software rules are unchanged. Old saves start unplugged.
- Monitor: E on the screen opens the full-screen PC app (only if powered and on). The full-screen app no longer has a power button.
- Version display in the pause menu (`src/version.ts`): "v0.13.0 · build <sha> · date" plus a check against `version.json` on the website ("newest version" / "newer version available" + Reload). `vite.config.ts` emits `version.json`; bump `version` in `package.json` and `app/package.json` for each release.
- Test hooks: `testApi.act(id)`, `rotateMachine`, `rigInfo`; smoke test wires a PC through the real interactions and takes a rear screenshot (`3b-rear-cabled.png`).
- Follow-up in the same version: monitor ports moved to a connection block on the stand's right side, cable lengths (power 1.8 m, HDMI/DP 1.5 m, LAN 3 m, USB 1.2 m; too short = refused, over-stretched = pulled out, slack makes the cable sag), LMB works like E on ports and cable boxes, bigger case ports, T turns the PC around smoothly, app shows "Open website" instead of Reload.
- Known limits: cables do not collide with objects or tangle, keyboard/mouse each need a USB cable (by design).

## Done (v0.13.0: realism + real cables)
- Keyboard and mouse are always connected (USB leads to the monitor hub, decorative); the monitor's power cord is permanently plugged into the strip. No USB cable kind any more (`wiring.ts`, SAVE v8 migration keeps keyboard/mouse true).
- Cables are real: carried as a coil with plugs (`models/ports.ts` `cableCoil`), a sagging tube follows the hand after the first end is plugged, finished wires have plug models (HDMI, DP, RJ45, mains, C13) at both ends. USB sticks are real stick models.
- Inside the PC (v0.14.0, `cableView.ts`): every cable type has its own sleeve color, keyed black connectors with pin faces and latch, name tags on loose cable ends, silkscreen labels at the board sockets, matching free sockets glow while a cable is held, cables run in tidy lanes (loose ones bulge, tied ones hug the board and get tie bands). Geometry is batched per material.
- Bench camera (v0.14.1): key C cycles overview / inside (case laid, panel off, top-down) / front / rear; HUD goal and bench keys are compact pills that unfold on hover (goal also with H).
- FOCUS: browser only for now (the Windows app in app/ is paused). HUD scales with the window (--ui), goal bar sits at the very top.
- Workbench: hold Q / E to turn the PC (E keeps tie/battery/lift-case jobs when aiming at those).
- ESC closes the pause menu again (if the browser refuses to recapture the mouse: "click to keep playing"); used hint charges stay visible in Tab > Job > Knowledge base.
- Price negotiation (v0.15.1): one price instead of diagnosis/labor/parts; 3 offers, customer counters and gives in a little each round, then walks out (traits change how stubborn they are). Logic in sim/jobs willingToPay + evaluateQuote.
- Test mode (broken PC always on the bench) is OFF by default now; enable per session with `?flags=testPc`. Normal customers arrive again.
- DisplayPort removed from the whole game (HDMI only; no monitor input button; old saves drop DP wires/cables). Case fans spin while the PC runs.
- Interior: 120 mm case fans (rear exhaust, two lit front intakes) appear when the case is large enough.
- Detailed sockets (HDMI, DP, USB-A/C, RJ45 with LEDs, C14, schuko, audio) via `ports.ts`; case exterior detail in `models/caseDetail.ts` (rear I/O shield, slot covers, GPU bracket, PSU plate, fan grille, thumbscrews, front intake slats, power button with LED ring, front I/O, top vents, tray grommets), merged per material (smoke draw calls ~700, budget 900).

## Done (PartPort store redesign)
- The shop computer (E) now opens a full-screen Amazon-style store, "PartPort" (`src/ui/partport.ts` + `partportPages.ts`, pure data in `src/sim/market/storefront.ts`): header with search + department dropdown, balance, orders and cart; department bar; home page with banner, category tiles, deals and best sellers; result pages with sidebar filters (department, brand, price, rating, used) and sorting; product pages with big photo, star rating, "About this item", buy box, other sellers, technical details and customer reviews; cart with checkout (needs the shop computer), orders/returns, "Sell your parts", and "Workshop & Supplies" (the former tablet shop: tools, upgrades, supplies).
- Product photos are the procedural part models rendered to PNG on demand (`src/game/partThumbs.ts`, cached, 3 per frame). Ratings, review counts, badges and reviews are deterministic per part (`productStats`, `reviewsOf`).
- Tablet: the Shop tab is gone, the PartPort tab just opens the store (browse-only away from the computer). Perks stay in the tablet.
- Not built: real wish lists, product comparison, per-seller pages, price history.

## RESUME HERE (for the next session)
- All planned phases (P0-P11) are done. Next: the user's playtest feedback (paste as "Feedback from playtest: ..."), then polish/bugfixes. Open candidates: BIOS flash minigame, new part categories (Wi-Fi/sound cards, optical drives, RGB), contact shadows/visual polish, real 60 fps measurement on the user's PC (F3), console devices as real jobs.
- State of the repo: everything is committed and pushed to `main`; checks (typecheck, 168 tests, build, smoke) pass. Live page updates automatically after each push.
- Playtest checklist (P4-P6): 1) Walk in, wait for a customer (or Tab > Job > skip time), press E on them, accept. 2) Bench: find the fault (power panel, loupe, PSU tester, BIOS/OS screens), fix it, send a quote in Tab > Job, "Repair done", wait/skip, E on the returning customer to get paid. 3) Tie cables with E on a plugged cable (tidiness in Build tab). 4) Replace a drive: install the OS from the "Bolt OS installer" stick, then drivers. 5) Benchmark before/after enabling XMP in the BIOS.
- Not done yet (candidates for later): BIOS flash minigame / brick risk, USB-device enumeration beyond keyboard/mouse, cable-tie 3D visuals, in-OS file system, hint charges. The crate is still free; marketplace comes in P9.
- Flaky-test note: the smoke test waits for walking customers (timeouts 40 s); a rare timeout is usually timing, rerun once.

## Known issues / notes
- Customers' parts are replaced from the free crate; the quote "parts" price is just a number until the marketplace (P9) exists.
- Only one job at a time; the customer PC is placed straight onto an empty bench.
- Pockets/tray for small extra items are not implemented (one held item at a time).
- Hotbar tools 1-8 work (hands, PH1, PH2, hex, air, PSU tester, ESD strap placeholder, loupe); multimeter is a placeholder. Furniture interactions are mostly toasts.
- The crate is free test stock; the paid PartPort marketplace arrives in P9. Cables are not modelled yet (P3).
- Pointer lock quirk: after leaving the pause menu with Esc, Chrome may need one extra click on Resume.
- F4 = debug +1 hour.

## How to run
- Windows: double-click `start-game.bat`. Or `npm install` then `npm run dev`.
- Live: https://snakewitz.github.io/bolt-and-byte/
- Checks: `npm run typecheck`, `npm test`, `npm run build`, `npm run smoke`.
