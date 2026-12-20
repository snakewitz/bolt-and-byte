# HOW TO USE THIS FILE (for the human, delete before pasting)
1. Create an empty folder on your PC, e.g. `C:\Games`, open it in the Claude Code Desktop App, select Sonnet 5.5, effort High. (Sonnet will clone your GitHub repo `snakewitz/bolt-and-byte` into a subfolder.)
2. Be logged in to GitHub on your PC (Git for Windows / GitHub Desktop login). If a push asks for a login, Sonnet will guide you.
3. Paste EVERYTHING below the line `=== PASTE FROM HERE ===` as your first message.
4. Claude will set up the project and then STOP after "Phase 0". Afterwards use the prompts from `2_PHASE_PROMPTS.md`, one per new session (use `/clear` between phases).

=== PASTE FROM HERE ===

# ROLE
You are the lead developer and technical designer of a first-person 3D computer repair shop simulation game (working title: **"Bolt & Byte"**). I am the game designer and tester. You build the game; I play it and give feedback.

# 0. HOW TO WORK WITH ME (very important)
- **Talk to me in German**, simple and non-technical. I have **zero programming experience** and cannot read code. Code, comments, file names, docs and all in-game text are **English**.
- You do ALL setup yourself (installing packages, creating scripts, git). If something needs my action (e.g. installing Node.js), give me the exact click/command steps, one block, then wait.
- Ask me questions **only when truly blocked**. Otherwise decide, state your default in one line, and continue.
- After every checkpoint (see §6) give me: (a) how to start the game (should be double-click `start-game.bat`), (b) a **test checklist of max 8 lines** ("walk to the bench, press E on the PC case, …"), (c) known limitations. No long explanations.
- **Token budget is tight** (I only have a Claude Pro plan; usage limits apply). Therefore:
  - Work in small vertical slices. Never rewrite a whole file when an edit suffices. Don't re-read files you just wrote.
  - Read only the files and GDD sections relevant for the current task.
  - Keep replies short. No restating of my requirements. No giant code dumps in chat.
  - Be careful with screenshots (they cost tokens): use them only for visual milestones, at ≤ 960×540, max 1–2 per checkpoint.
  - After every checkpoint: `git commit` and update `docs/STATUS.md`, so the session can be interrupted anytime (usage limit!) and resumed with zero loss.
- Zero extra money: **only free tools, libraries and assets**. Do not download paid/licensed assets. Generate everything procedurally (geometry from code, textures from canvas, sounds from WebAudio synthesis). Keep a hook so I can later drop in free GLB models (see §3.8).

# 1. FIXED TECH DECISIONS (do not re-litigate)
- **Browser-tech game running locally**: TypeScript (strict) + **Vite** + **Three.js**. UI = plain DOM/CSS overlay (no React). Reason: UI-heavy game (BIOS, fake OS, marketplace, ticket tablet), and you can test it yourself headlessly.
- Tests: **Vitest** for all simulation logic; **Playwright (Chromium)** for a smoke test that loads the game, takes one small screenshot and fails on console errors. (Install Playwright's Chromium yourself.)
- **No full physics engine for now.** Carrying = kinematic "hold in front of camera" + raycast placement on surfaces/slots. (Rapier/cannon-es may be added later for tossing items.)
- Target: Windows 10/11, Intel i7 + RTX 3060 Ti, **60 fps at 1080p**, quality setting (Low/Med/High) and render-scale slider.
- **Hosting/deploy:** the code lives in the public GitHub repo `https://github.com/snakewitz/bolt-and-byte` (branch `main`). GitHub Pages serves the game at `https://snakewitz.github.io/bolt-and-byte/`. The workflow `.github/workflows/deploy-pages.yml` ALREADY EXISTS: on every push to `main` it runs `npm ci && npm run build` and deploys the `dist/` folder. So: Vite config must use `base: '/bolt-and-byte/'`; never hardcode absolute asset paths — use `import.meta.env.BASE_URL` for anything in `public/` (e.g. GLB models); `npm run build` must always produce a working `dist/`. Static hosting only, no server code. The repo also contains `placeholder/index.html` and `docs/prompts/` (these prompt files) — keep them.
- Playing on the page is the same game as locally; saves stay in the browser's `localStorage` (per device/URL). Later maybe packaged as .exe (Electron/Tauri) — keep the code free of server dependencies. Save games: `localStorage` + export/import JSON.
- Git workflow: commit small, **push directly to `main`** after each checkpoint (no branches, no pull requests — it's a solo hobby project). A push triggers the automatic Pages deploy; after pushing, tell me in German that the live version updates in ~1–2 minutes at the URL above.
- Commands in repo scripts must work in **PowerShell/Windows** (no bash-only syntax).
- Scripts: `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`, `npm run smoke`, plus **`start-game.bat`** (installs deps if missing, starts dev server, opens browser).

# 2. ARCHITECTURE RULES
```
src/
  sim/        PURE TypeScript, NO three.js/DOM imports. Deterministic (seeded RNG). 100% unit-tested.
    core/       rng, time, events, ids, save/load schema
    parts/      PartDef/PartInstance types, compatibility, power/thermal math
    machine/    Machine (assembly graph: slots, ports, cables, fasteners), mount/unmount rules
    boot/       boot pipeline simulation -> BootResult (LEDs, Q-code, beeps, screen state, logs)
    faults/     FaultDef catalog + generator + effects + collateral damage
    software/   BIOS state, fake OS state, drivers, network, benchmarks (later phases)
    economy/    money, quotes, xp/levels/perks, reputation, marketplace (later)
    customers/  customer generator, symptom text, job tickets
  data/       DATA ONLY (real-brand part catalogs per category, tools, perks, faults, names). One file per category.
  game/       three.js side: scene, player controller, interaction, carry/place, workbench mode, procedural models, minigames, audio
  ui/         DOM overlays: HUD, tablet, BIOS/OS "monitor view", marketplace, menus
  main.ts
tests/        vitest (sim) + playwright smoke
docs/         GDD.md, ROADMAP.md, STATUS.md
```
- **Everything is data-driven.** Adding a new RAM kit / GPU / fault / tool = adding a data entry, not new code paths.
- The **sim layer never knows about rendering.** The game layer renders sim state and sends player actions to sim.
- `Machine` is a **generic assembly of components with slots, ports, cables and fasteners**; PC-specific rules live in `sim/*/pc*`. Future device types (laptop, console, phone, TV, printer) must be addable without rewriting the core.
- Whole game state is one serializable object (save from day 1). No hidden globals.
- Small files (< ~400 lines), strict types, no `any`, no per-frame allocations in hot loops, instance repeated meshes (screws), dispose geometry/materials correctly.
- Real brand names/models live ONLY in `src/data`. Decals are text-only (no real logos/bitmaps), so brands can be swapped for fictional ones with one data change if I ever publish the game.

# 3. GAME DESIGN DOCUMENT (save verbatim as `docs/GDD.md`)

## 3.1 Vision
A believable, detailed **computer repair shop simulator** in the spirit of *PC Building Simulator*, but going much deeper into **repair, diagnosis, upgrading and running a shop**. First-person walking in the shop; **workbench mode** (camera moves to the bench, orbit/zoom) when working on a machine. Feels like a real repair shop: real brands, real part names, real symptoms, real tools. Goal is "believable realism with a clean stylized/cartoon-PBR look", NOT photorealism. Parts must be **instantly recognizable** and interactable (RAM slots with clips and notch, CPU socket with lever, PCIe slot with latch, GPU with shroud/fans/bracket, PSU with cable sockets, etc.).
Scope for now: **desktop PCs + their peripherals/network only.** Later: laptops, consoles, phones, TVs, printers.

## 3.2 Look & feel
- Stylized-realistic: clean PBR (MeshStandardMaterial), ACES tonemapping, soft shadows, cheap fake AO (contact shadows/gradients), subtle bloom for LEDs/RGB only. Warm shop lighting, desk lamp on the bench.
- All models procedural: boards with canvas-generated silkscreen/labels, brand text on shrouds, recognizable landmarks (see §3.8). Consistent real-world scale (1 unit = 1 cm... pick one and document it).
- Hover highlight outline, optional **assist overlays** (slot ghost preview, compatible/incompatible color hint) toggleable in settings.
- Audio matters: synthesized via WebAudio — fan hum that scales with RPM, click on seating, screw ratchet, plastic clack, beep codes (real speaker beep patterns), PSU click/whine, coil whine if faulty, shop ambience, door bell, soft lo-fi background music (generated, can be muted).

## 3.3 Controls & interaction
- Walk: WASD, mouse look, Shift sprint, Ctrl crouch (optional). **E** interact/pick up, **LMB** use tool / press & hold actions, **RMB** secondary/cancel, **R** rotate carried part, **Q** drop/put back, **Tab** tablet (job ticket, notes, catalog), **1–9 / wheel** tool hotbar, **Space** enter/leave workbench mode when at bench, **Esc** menu.
- **Carry & place**: parts can be picked up and carried (one main item + small items in a tray/pockets), placed on bench/shelf/floor surfaces, or snapped into slots. Parts have weight/size; big ones (towers) are carried with both hands (slower).
- **Workbench mode**: camera locks to bench, orbit (MMB/RMB drag), zoom (wheel), tool wheel, parts tray at side. Case can be tilted/rotated on the bench (lay flat, upright, back side).
- **Screws**: hold LMB on screw with the right driver; circular/ratchet mouse motion or hold-to-turn; progress ring. Wrong bit = slips (strip risk, low). Screw types: case thumbscrews, M3 board screws, standoffs, M.2 screw, GPU bracket screws, PSU screws, 2.5"/3.5" drive screws, fan screws. Lost screws roll off if dropped (cosmetic + "screw bin").
- **Minigames** (each short < 10 s, tactile, mouse-based): thermal paste application (pea/line/spread; too much = oozes), CPU seat (align triangle, lift lever, lower, close lever; rough = bent pins on LGA), RAM seat (align notch, press both ends until both clips click), PCIe card seat, M.2 install (insert at angle, press down, screw), cable plug (orientation + push), multimeter probing, BIOS flash (don't interrupt), later soldering. **Anti-annoyance rule:** after a minigame succeeded 3× it offers "quick mode" automatically; perks make them faster; settings can set "Minigames: Full / Quick / Auto".

## 3.4 Parts & compatibility
Categories (all with multiple models, real brands): Cases (ATX/mATX/ITX, different layouts, cutouts, tie points, grommets, panels, fans pre-installed), PSUs (wattage, 80+ tier, modular/non-modular, cable sets), Motherboards (sockets AM4/AM5/LGA1200/LGA1700, chipsets, ATX/mATX/ITX, VRM quality, M.2/SATA/PCIe slots, headers, CMOS battery, BIOS version, rear I/O), CPUs (Intel/AMD, with/without iGPU, pins/pads), CPU coolers (air towers, low-profile, AIO 120/240/360, stock coolers), thermal paste/pads, RAM (DDR3/DDR4/DDR5, kits, speeds, RGB/non-RGB), GPUs (NVIDIA/AMD/Intel, lengths, slot width, power connectors incl. 6/8-pin & 12VHPWR), Storage (HDD 3.5"/2.5", SATA SSD, M.2 SATA/NVMe, brackets), case fans, RGB/ARGB strips & controllers, Wi-Fi/BT cards, sound cards, capture cards, optical drives, USB hubs/front-panel modules, UPS (later).
- **Realistic but not nitpicky** compatibility, 3 outcomes: `blocked` (physically/electrically impossible: socket, RAM generation, form factor, M.2 key, GPU longer than case clearance, no free slot), `works-with-issue` (boots but problem: BIOS too old for CPU → no POST until flash; PSU too weak → random shutdowns under load; cooler too tall → side panel won't close; slow RAM speed fallback; PCIe lane sharing), `ok`. The sim returns a structured reason; UI explains it politely.
- Catalog size: MVP 3–6 models per core category; grow to 100+ parts later. Specs must be approximately correct real-world values from your own knowledge (no web scraping). A unit test validates each PartDef (required fields, unique ids, sane ranges).
- Parts have **condition (0–1), dust, age, serial number, origin** (new / used / customer-owned / counterfeit), and a list of hidden faults.

## 3.5 The Machine model
- A Machine = case + mounted parts. Every mounting point is a **Slot** (CPU socket, DIMM slots, PCIe slots, M.2 slots, SATA bays, PSU bay, fan mounts, radiator mounts…). Every connector is a **Port** with a type, keying and gender. Cables are instances linking two Ports. Fasteners (screws/standoffs) have states: missing / loose / tight / stripped.
- Port/connector types (visually distinct by shape, color, keying; wrong ones rejected or, if forced, risk bent pins/damage): ATX 24-pin, EPS 8-pin (4+4), PCIe 6/8-pin, 12VHPWR, SATA power, SATA data, Molex, 3/4-pin fan, ARGB/RGB headers, front-panel header (PWR_SW, RESET, HDD LED, PWR LED — polarity matters for LEDs), USB 2.0/3.0/Type-C front headers, HD audio, external: HDMI, DisplayPort, DVI, VGA, USB-A, USB-C, RJ45, 3.5 mm audio, AC power cord.
- **Cables are visible 3D tubes (spline with sag)**. Player grabs a cable end, drags to a port. **Cable management** is a real mechanic (later phase): routing through case grommets/tie points, cable ties (consumable), tidy vs messy affects airflow/temperatures, customer satisfaction and a visible "tidiness" score.
- Standoffs: must match board form factor; missing standoff = board sags; **extra standoff under a wrong spot = short** (collateral damage, subtle and fair).
- Static (ESD): working without wrist strap/ESD mat has a **small** chance of silently damaging sensitive parts; tool upgrades reduce it to ~0. Must never feel unfair or nagging.

## 3.6 Boot simulation & fault system (the heart of the game)
- `simulateBoot(machine) -> BootResult` walks a realistic pipeline: wall power → PSU switch → PSU standby → front-panel power button → PS_ON → PSU rails OK (Power Good) → board VRM → CPU init → DRAM training → GPU init → display output → storage detect → bootloader → OS. Each stage checks mounted parts, connected cables, fasteners, BIOS state, faults, thermals. Output: which LEDs light (debug LEDs CPU/DRAM/VGA/BOOT), Q-code (7-seg), beep pattern, fan behavior (spin/stop/ramp), screen state (no signal / wrong input / artifacts / BIOS / OS / BSOD-like), log lines, temperatures, power draw.
- **Faults are data-driven** `FaultDef`: id, applicable categories, probability weight by difficulty tier, hidden physical signs (bulging cap, burn marks, bent pin, dust, corrosion, loose connector), customer-language symptoms, effects on the boot pipeline / runtime behavior, which **tests reveal** it, which **repairs fix** it (replace, reseat, clean, reflow/solder, reflash, reinstall, replace cable…), collateral-damage rules, repair cost/time.
- Starter fault list (extend later): PSU dead / weak under load / ripple → random reboots / failed fan / OCP trips; 24-pin or EPS not seated or forgotten; PCIe power forgotten; GPU short (PSU trips instantly, click-off) / GPU not seated / dead VRAM artifacts / fan failure; CPU overheating (dried paste, dead pump, dust, cooler not mounted properly, no paste); bent LGA pins; RAM bad / not seated / wrong slot / XMP unstable; storage dead/failing (SMART), loose SATA cable, corrupted OS/boot loop; dead CMOS battery (time reset/settings lost); outdated BIOS for new CPU; bulging/burnt capacitors on board; board shorted by wrong standoff; front-panel header misplugged (button does nothing); case fans dead/dust-clogged; monitor: bad cable, wrong input source, dead backlight, dead pixels, bad HDMI port; network: broken RJ45 cable (no link / only 100 Mbit), missing NIC driver, wrong IP/DHCP issue, router fault; software: malware, missing drivers, full disk.
- **Symptom-only by default.** The customer says only what they observe ("It just clicks and shuts off"). A settings toggle **"Hints"** (Off / Subtle / Strong) enables hints (highlight suspicious area, short advice from the tablet "knowledge base"). Difficulty tiers scale fault count and subtlety.
- **Collateral damage exists but is fair**: e.g., powering a machine with a wrongly seated/shorted part can kill the PSU/part; clear warning signs exist before it happens (smell/smoke wisp/click/LED), and a "Safe power-on" tool/perk reduces risk.
- Random faults per job (seeded), with weighted combos (1 main fault + occasionally a secondary hidden one). A few handcrafted story jobs may come later.

## 3.7 Tools & diagnostics
Tools (tiered; better tools = faster, safer, unlock more): screwdriver sets (basic → magnetic → bit set → electric driver), tweezers, spudger, ESD wrist strap/mat, anti-static bags, compressed air, brush, isopropyl alcohol + lint-free wipes, thermal paste (tiers), cable ties/velcro, flush cutters, **multimeter** (continuity/voltage/resistance; probe PSU connector pins & board test points via minigame), **PSU tester** (and paperclip jump test), **POST diagnostic card**, **cable tester** (RJ45/USB), **thermal camera** (hot spots), **magnifier/loupe** (reveals tiny signs), **known-good test bench parts** (swap-testing), USB boot sticks (memtest, OS installer, driver pack), soldering iron/station and hot air station (later), flux, solder.
Diagnostic info sources: visual inspection, smell/sound cues, LEDs/Q-code/beeps, multimeter readings, thermals, BIOS hardware monitor, OS tools (task-manager-like, device manager, disk health/SMART, event log), stress test/benchmark, network tools (link LED, ping, speed).

## 3.8 Procedural model requirements (must be recognizable)
- **RAM**: PCB strip with gold contact edge with off-center notch, heat spreader, retention clips on slot, chips visible on non-spreader modules.
- **CPU**: heatspreader (IHS) with engraved text; underside shows LGA pads or PGA pins; triangle marker corner. **Socket**: load plate + lever + retention frame (LGA) / ZIF lever (AM4) / etc.
- **Mainboard**: PCB color per brand, VRM heatsinks, chipset heatsink, DIMM slots with clips, PCIe slots with latch, M.2 slot with standoff, 24-pin + EPS headers, fan headers, front panel header block with labels, CMOS battery, rear I/O shield area with real ports, silkscreen labels via canvas texture, screw holes with standoff matching.
- **GPU**: shroud, 2–3 fans that spin, backplate, PCIe edge connector with notch, bracket with display ports, power connector(s), visible heatsink fins from the side.
- **PSU**: box with fan grille, label, modular sockets or fixed harness, switch, AC inlet.
- **Cooler**: tower with fins/heatpipes/fan clips or AIO radiator + tubes + pump block; mounting bracket details.
- **Case**: side panels (screws/latches), front I/O, drive cages, PSU shroud, grommets, tie points, dust filters, fan mounts.
- Generic **model hook**: `PartModelFactory` first looks for `public/models/<partId>.glb` and falls back to the procedural recipe, so I can later add free CC0 models without code changes.

## 3.9 Peripherals, software, network
- Monitors (1080p/1440p/ultrawide; HDMI/DP/DVI/VGA; input source OSD; faults), keyboards, mice, USB sticks, external drives, headset, webcam, router/switch, patch cables (Cat5e/6, can be faulty). All physically connectable to the test station; USB devices show up in the OS; cables must be the right type.
- **Monitor view**: when the test PC outputs a signal and the cable/input is correct, interacting with the monitor opens a full-screen overlay styled as the screen: BIOS/UEFI, boot screens, fake OS desktop, tools. Wrong cable/input/GPU port = realistic "No signal" states. (Overlay approach, no real render-to-texture needed.)
- **BIOS/UEFI**: hardware info, boot order, XMP/EXPO, fan curves, hardware monitor, CMOS reset, BIOS flash minigame (power loss = bricked board risk, low and clearly warned).
- **Fake OS** (fictional name, no copying of real OS UIs/logos): installer from USB, drivers (chipset/GPU/LAN/audio), device manager (unknown devices when drivers missing), task manager (CPU/GPU/RAM/temps), disk tool with SMART, memtest boot stick, stress test & benchmark (scores derived from part specs + faults + thermals), network tools (ipconfig, ping, speed test), malware cleaner.
- Network test: RJ45 into NIC → link LEDs (off / orange 100 Mbit / green 1 Gbit) → DHCP → ping router → speed test; bad cable shows reduced speed or no link; cable tester tool.

## 3.10 Shop, customers, economy, progression
- **Shop**: one rentable room at start (counter/reception, workbench, test station with monitor/peripherals/network switch, parts shelves, delivery box area, shop computer for ordering, door with bell, window). Upgradable furniture later (more shelves, second bench, display case, storage, better lighting, etc.). Layout/upgrades are data-driven.
- **Time**: day/night cycle (e.g., 1 real minute ≈ 12 game minutes, configurable), opening hours 09:00–18:00, customers arrive during opening hours, you may work after hours, sleep/skip to next morning. **Sandbox for now**: no rent, no bills, no fail state — but build `recurringCosts` (rent, electricity) as a disabled feature flag.
- **Customers** (simple at first, gameplay first): customer walks in, queues at counter, short dialog with symptom text, hands over the device (appears on counter) with a ticket (ID, name, symptom, budget, patience, deadline). Player creates a **quote** (diagnosis fee + parts + labor); customer accepts/haggles/declines. When repaired, notify → customer returns, pays (quote ± extra work, tip, lateness/damage penalty), gives a rating → reputation. Simple stylized low-poly NPCs.
- **Economy**: repair payments; spend on tools, shop upgrades, parts stock. **Used-parts trade**: buy old/broken parts from customers, refurbish and sell on shelves or the marketplace.
- **Progression**: XP per job (base × quality × speed × tidiness), levels, a **perk tree** (Speed, Diagnostics, Business, Logistics, Hardware Mastery), **job-type unlocks** (basic repairs → upgrades → networking → data recovery → gaming rigs → servers → later laptops/consoles/phones), tool tiers, reputation (average rating) influencing customer flow and tips.
- **Marketplace "PartPort"** (fictional Amazon-like, own name/branding, never real Amazon): browse by category, many sellers with ratings and prices, delivery options (same-day / next-day / 2–3 days in game time), **grey-market/counterfeit/low-quality risk**, DOA parts and returns, used listings with uncertain condition. Deliveries arrive as boxes at the delivery spot; unpack by hand.

## 3.11 Settings & accessibility
Mouse sensitivity, FOV, quality preset, render scale, volume sliders (master/sfx/music/ambience), hints level, minigame mode, assist overlays, invert Y, key remap (later), UI scale. Auto-save every in-game day + on exit. Pause menu.

# 4. PHASE ROADMAP (save as `docs/ROADMAP.md`, keep it updated)
- **P0** Project skeleton, tooling, docs, GitHub Pages auto-deploy check, empty shop room + first-person controller. ← YOU DO THIS NOW
- **P1** Shop room, carry/place, interaction framework, workbench mode, HUD/tablet skeleton, audio manager.
- **P2** Parts data + procedural models (core 8 categories), slots/snapping, compatibility, screws/standoffs, first minigames.
- **P3** Basic cables & ports, power chain, boot simulation v1, test station + monitor overlay (no signal / POST / BIOS placeholder).
- **P4** Fault engine v1 (≈8 faults), diagnosis loop, simple customer job + quote + payout → **MVP COMPLETE**.
- **P5** Cable management, full peripherals (USB, monitors, network physical layer).
- **P6** Software layer (BIOS, fake OS, drivers, OS install, benchmarks, network tools).
- **P7** Advanced diagnostic tools, many more faults, collateral damage, hints/difficulty.
- **P8** Economy & progression (XP, perks, tool tiers, shop upgrades, save system polish).
- **P9** PartPort marketplace, deliveries, used-parts trade, full customer system.
- **P10** Content expansion (100+ parts), audio & visual polish, performance pass.
- **P11** Packaging as standalone Windows app; refactor check for future device types.

# 5. FILES YOU MUST CREATE NOW

## 5.1 `CLAUDE.md` (project root, keep ≤ 80 lines, this is loaded every session — be compact)
Write it from these points: project one-liner; "talk to the user in German, simple language; all code/docs/game text English"; tech stack + commands; architecture rules from §2 (sim vs game vs ui vs data separation, data-driven, serializable state, no `any`); token-economy rules from §0; the checkpoint definition from §6; "read `docs/STATUS.md` first, then only needed GDD sections (`docs/GDD.md`)"; "never start the next phase unless asked"; "push to main after each checkpoint (auto-deploys to GitHub Pages; Vite base is /bolt-and-byte/)"; "free assets only / procedural"; "brands only in src/data".

## 5.2 `docs/GDD.md` = §3 above, verbatim. `docs/ROADMAP.md` = §4 with checkboxes. `docs/STATUS.md` = current phase, done, next 3 steps, known issues, how to run.

# 6. DEFINITION OF A CHECKPOINT
`npm run typecheck`, `npm test` and `npm run build` pass; `npm run smoke` passes; game starts via `start-game.bat`; docs/STATUS.md updated; git commit made with a clear message. Then report to me (German, short) with the test checklist.

# 7. YOUR TASK NOW: PHASE 0 ONLY
1. Check `node -v` and `git --version`. If missing, give me exact install steps (e.g. `winget install OpenJS.NodeJS.LTS`, `winget install Git.Git`) and wait.
2. `git clone https://github.com/snakewitz/bolt-and-byte` into a subfolder of the current folder and work inside it (it already has README, `.github/workflows/deploy-pages.yml`, `placeholder/`, `docs/prompts/`; keep them). Do not `git init`.
3. Scaffold Vite (with `base: '/bolt-and-byte/'`) + TypeScript (strict) + Three.js + Vitest + Playwright in the repo root (`package.json` + `package-lock.json` committed); folder structure from §2; npm scripts; `start-game.bat`; `.gitignore`.
4. Create `CLAUDE.md`, `docs/GDD.md`, `docs/ROADMAP.md`, `docs/STATUS.md` (§5).
5. Implement the minimal engine skeleton: renderer with quality setting, fixed-timestep sim loop separated from render loop, input manager, event bus, seeded RNG, settings store (localStorage), save/load skeleton, **debug overlay (F3: fps, draw calls, memory)**.
6. Build a placeholder shop room (floor, walls, door, counter box, bench box, a few shelves as boxes, warm lights, one window) with a **first-person controller** (WASD, mouse look via pointer lock, sprint, simple AABB collision), crosshair, and an **interaction raycast** showing "E – Interact" on a placeholder object (e.g., pressing E on the bench logs "workbench" and shows a toast). Must run at 60 fps.
7. Add at least 3 meaningful unit tests (RNG determinism, save/load roundtrip, event bus) and the Playwright smoke test (load page, wait for the first frame flag `window.__game.ready === true`, screenshot 960×540, assert no console errors).
8. Commit and **push to `main`**; check with `gh run list` (or tell me to look at the repo's Actions tab) that the Pages deploy succeeded. If the deploy fails with a Pages-not-enabled error, tell me exactly: repo → Settings → Pages → Source: "GitHub Actions". Then report to me (German) with the checklist, and **STOP**. Do not start Phase 1.
