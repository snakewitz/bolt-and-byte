# PHASE PROMPTS for "Bolt & Byte"

## How to use
- One phase = one fresh session: run `/clear` (or open a new session), paste the **COMMON HEADER** + the phase prompt.
- If the usage limit hits mid-phase: no problem. Next time paste the COMMON HEADER + "Continue the current phase from docs/STATUS.md."
- Tip for tokens: use **Sonnet High** for P2, P3, P4, P6, P7 (rule-heavy logic). **Medium** is usually enough for P1, P5, P8, P9, P10, P11.
- After each phase, play it, write me your feedback in plain German; paste it into the next session as "Feedback from playtest: …" before the phase prompt.

---

## COMMON HEADER (paste before every phase prompt)
```
Read CLAUDE.md and docs/STATUS.md first. Then read ONLY the GDD sections the task below needs (docs/GDD.md). Talk to me in German, short and non-technical; code/docs/game text in English. Work in small vertical slices, commit after each checkpoint, keep docs/STATUS.md current so we can resume anytime. Do not start any other phase. At the end give me: how to start, a ≤ 8-line test checklist, known limitations. Playtest feedback from me (if any): <PASTE HERE>
```

---

## P1 — Shop, movement, carry/place, workbench mode
```
PHASE 1. Goal: the shop feels like a real place and interacting feels good — still with placeholder "boxes" as parts.

Build:
1. Procedural shop room (stylized-realistic): reception counter, workbench with desk lamp, test station table (empty monitor/keyboard/mouse placeholders for now), shelves (parts + tools), delivery spot near door, shop computer desk, door with bell, window, ceiling lights, posters/clutter for life, "Bolt & Byte" sign. Warm lighting, soft shadows, fake AO, bloom only on emissive. 60 fps.
2. Interaction framework (reusable!): `Interactable` registry with hover outline, prompt text, action list (E/LMB/RMB), range check, and a data-driven way to add new interactables.
3. Carry & place: pick up an item, hold it in front of the camera with smooth follow, R to rotate, Q to drop/place on a surface (raycast + snap to surface, collision-free placement), big items need two hands (slower walk). Items persist their position in the saved game state.
4. Workbench mode: Space at the bench → smooth camera transition to a bench camera with orbit (RMB drag), zoom (wheel), and a tray area; Space again returns. A placeholder "machine" (a box with a removable side panel) can be tilted/rotated on the bench.
5. HUD: crosshair, interaction prompt, toast messages, tool hotbar skeleton (1–9, wheel), money display, in-game clock. Tablet (Tab) skeleton with tabs: Job, Notes, Catalog (empty placeholders).
6. Audio manager with WebAudio synthesis: footsteps, pickup/place clack, door bell, shop ambience, UI clicks. Volume sliders in the pause menu (settings from P0).
7. Day/night cycle clock (visual light change can be simple) + opening hours state (no customers yet).
Acceptance: I can walk around, pick up/put down several box items on different surfaces, enter/leave workbench mode, open tablet/pause menu, and save/load restores item positions. Unit tests for the carry/placement rules that live in sim.
STOP after the checkpoint.
```

---

## P2 — Parts, models, mounting, screws
```
PHASE 2. Goal: the PC parts exist, look recognizable, and can be physically assembled/disassembled. Read GDD §3.3, §3.4, §3.5, §3.8.

Build:
1. Part data schema (PartDef/PartInstance) + compatibility function returning `ok | works-with-issue | blocked` with structured reasons. Catalog in `src/data/parts/*.ts` (one file per category). MVP catalog with REAL brands/models and approximately correct specs: Cases ×4 (ATX/mATX/ITX), PSUs ×4 (450–850 W, modular + non-modular), Motherboards ×6 (AM4 B450/B550, AM5 B650, LGA1700 B660/Z690, one mATX, one ITX), CPUs ×6 (Ryzen 5 3600/5600/7600, i5-12400F/12600K, i7-12700K; with correct sockets), Coolers ×4 (stock, tower, low-profile, 240 AIO), RAM ×6 (DDR4 + DDR5 kits), GPUs ×5 (GTX 1650 → RTX 3060 → RTX 4070, RX 6600 → RX 7800 XT; real power connectors/lengths), Storage ×5 (HDD, SATA SSD, NVMe), Case fans ×2. A data-validation unit test.
2. Procedural models for all of the above following §3.8 landmarks, with canvas-generated labels/silkscreen. `PartModelFactory` with the optional `public/models/<id>.glb` override hook.
3. Machine model: slots (CPU socket, DIMM, PCIe, M.2, SATA bays, PSU bay, fan mounts, cooler mount), mounting/unmounting rules, slot ghost preview while carrying a part (respects "assist overlays" setting), snap-in with sounds.
4. Fasteners: standoffs (must match form factor), board screws, PSU screws, GPU bracket screws, M.2 screw, case panel screws; screw interaction = hold LMB with correct driver (Phillips PH1/PH2, hex, flat), progress ring, ratchet sound, slip on wrong bit. Instanced screws. Screws drop into a "screw bin" on the bench.
5. Minigames v1: CPU seat (triangle align + lever), RAM seat (notch align + both clips), GPU/PCIe seat (latch), thermal paste (pea/line/spread; too much oozes), cooler mount. Include the "quick mode after 3 successes" rule and a settings option for Full/Quick/Auto.
6. A "parts crate" on the shelf that spawns a configurable set of parts for testing, so I can build a PC from nothing and take it apart again.
Acceptance: I can build a complete PC chassis (no cables yet) from loose parts, get sensible blocked/warning feedback for bad combos (e.g., DDR4 into DDR5 board, GPU too long for ITX case), and take everything apart again. Unit tests for compatibility rules and mounting state. Performance still 60 fps with a full build on screen.
STOP after the checkpoint.
```

---

## P3 — Cables, ports, power chain, boot simulation v1, test station
```
PHASE 3. Goal: a correctly built PC can actually power on and show a picture; an incorrectly built one behaves plausibly. Read GDD §3.5, §3.6 (boot part), §3.9 (monitor view, partially).

Build:
1. Port/connector system with all types from §3.5 (shape + color + keying distinct; wrong connector rejected; forced fit may bend pins with a small probability). Visible spline cables with sag; grab an end, drag to a port; unplug by pulling. PSU cable sets (modular vs fixed). Required for the MVP: ATX 24-pin, EPS, PCIe 6/8-pin, SATA power + data, front-panel header (with labels), fan headers, AC cord, HDMI/DP monitor cable.
2. `simulateBoot` v1 following the pipeline in §3.6 including Power Good, debug LEDs (CPU/DRAM/VGA/BOOT), Q-code, beep codes, fan behavior, screen state, thermal estimate, power draw vs PSU capacity. Everything unit-tested with table-driven tests (missing EPS → no CPU init; no RAM → DRAM LED + beeps; no GPU on a CPU without iGPU → VGA LED; etc.).
3. Test station: monitor with input source OSD, power button on case front (front panel header wiring matters), PSU switch, AC cord to wall socket. Monitor view overlay: "No signal" / "Input not found" / POST splash / minimal BIOS screen (hardware list + boot order) / "No bootable device". Beep and fan sounds from the sim result.
4. Debug-LED and Q-code rendered on the actual board model (emissive LEDs + 7-seg).
Acceptance: Build a PC, plug everything, flip PSU switch, press power → fans spin, BIOS screen appears on the monitor. Remove RAM/EPS/GPU cable → plausible, distinct failure behaviors.
STOP after the checkpoint.
```

---

## P4 — Fault engine v1, diagnosis, first customer job (MVP complete)
```
PHASE 4. Goal: complete game loop: customer brings a broken PC → I diagnose → quote → fix → get paid. Read GDD §3.6, §3.7 (basic), §3.10 (customers, simple).

Build:
1. Fault engine: `FaultDef` catalog (data-driven) + seeded generator by difficulty tier + effects hooked into `simulateBoot` and runtime. Implement ≈ 8 faults: PSU dead; PSU weak under load (random shutdown during stress); GPU short (PSU protection trips); RAM bad; RAM not seated; EPS/PCIe cable not connected; dried paste/dust → thermal throttling/shutdown; dead SSD/no boot device; front-panel header misplugged; wrong monitor input/bad cable. Each has: customer symptom text(s), visible physical signs (loupe), tests that reveal it, correct repairs.
2. Diagnostic tools v1: loupe (reveals signs), PSU tester, swap-testing with a "known-good parts" box, multimeter basic mode, POST LEDs/Q-code/beeps usage, stress test button in a minimal fake OS screen (just temps/power graph + pass/fail, full OS comes in P6).
3. Hints setting (Off / Subtle / Strong) + tablet knowledge-base entries per symptom.
4. Customer v1: a customer walks in during opening hours, short dialog (symptom text), puts the PC on the counter with a ticket (Tab → Job). Quote UI (diagnosis fee + parts + labor; customer accepts/declines). Parts for repairs come from the shelf crate / known-good box (marketplace comes later). Repair → "Notify customer" → customer returns, pays, rates; money/XP shown (XP can be a plain counter for now). Wrong quote or damaged hardware affects the payout.
5. Make 1 job take roughly 10–20 real minutes. No boring waiting (skip-time button for arrival delays).
Acceptance: I can play 3–5 consecutive random jobs with different faults, each solvable by diagnosis. Unit tests: every fault is detectable AND fixable (a test that loops all faults through "generate → diagnose path → repair → boots OK").
STOP after the checkpoint. This is the MVP — tell me what feels good/bad.
```

---

## P5 — Cable management + full peripherals
```
PHASE 5. Read GDD §3.5 (cable management), §3.9 (peripherals).
Build: case routing points/grommets/tie points; cable ties/velcro (consumable tools); cable routing minigame-lite (drag cable through waypoints, auto-spline); tidiness score (0–100) that affects airflow → temps, customer rating and XP; visible mess when stuffed behind the panel (side panel won't close if too messy). Peripherals: several monitors (inputs/faults), keyboards, mice, USB sticks/drives, headset, webcam, router/switch, USB hub; real USB ports rear + front headers; USB devices enumerate in the sim; RJ45 patch cables with link LEDs; correct/incorrect cable types obvious. Customers can now bring peripherals/network issues in a basic form.
Acceptance: neat vs messy builds measurably differ in temps and payout; every port on the board/case can take its matching plug.
STOP after the checkpoint.
```

---

## P6 — Software layer
```
PHASE 6. Read GDD §3.9. Build the monitor-view software as DOM UI backed by `sim/software`:
BIOS/UEFI (hardware info, boot order, XMP/EXPO, fan curves, HW monitor, defaults, CMOS reset, BIOS flash minigame with brick risk), boot-from-USB flow (OS installer, memtest, driver pack sticks), fake OS (fictional name, original UI): install, drivers (chipset/GPU/LAN/audio; missing drivers = unknown devices, low resolution, no network), task manager (CPU/GPU/RAM/temps), disk tool with SMART, benchmark + stress test (scores derived from specs/faults/thermals), network tools (ipconfig, ping, speed test, link status), malware cleaner. Add software-side faults: corrupted OS, missing drivers, malware, full disk, wrong boot order, outdated BIOS for a new CPU.
Acceptance: I can reinstall an OS from a USB stick, install drivers, run benchmark/stress test, fix a software-only job end-to-end. Unit tests on sim/software state machines.
STOP after the checkpoint.
```

---

## P7 — Advanced diagnostics, more faults, collateral damage
```
PHASE 7. Read GDD §3.6, §3.7.
Build: multimeter full mode (probe PSU connector pins / rails / continuity minigame), POST diagnostic card, thermal camera, RJ45/USB cable tester, ESD risk model (strap/mat reduce to ~0, small chance otherwise, never nagging), safe-power-on tool, collateral-damage rules with clear pre-warning signs (smell/smoke wisp/click/LED), 20+ new faults (bulging caps, bent LGA pins, burnt VRM, shorted standoff, dead CMOS battery, failing SSD, BIOS-too-old, XMP-unstable, fan/pump failure, monitor backlight/dead pixels, bad port…), secondary hidden faults, difficulty tiers, loupe signs library, hints improvements.
Acceptance: the "every fault is detectable and fixable" test now covers all faults; a job can have 2 faults; hints off still solvable by pure deduction.
STOP after the checkpoint.
```

---

## P8 — Economy & progression
```
PHASE 8. Read GDD §3.10 (economy, progression), §3.11.
Build: XP + levels, perk tree UI (Speed, Diagnostics, Business, Logistics, Hardware Mastery) with real gameplay effects (faster minigames, cheaper shipping, extra hint charges, better haggling…), job-type unlocks by level, tool shop (tool tiers: screwdriver sets → electric driver, ESD gear, multimeter tiers, thermal camera, soldering/hot-air station) bought at the shop computer, shop upgrades (furniture/shelves/second bench/lighting; data-driven), reputation rating, tips, pricing balance pass, full save/load of everything (+ export/import JSON, autosave per game day), `recurringCosts` feature flag still OFF. Balance numbers in data files, not code.
Acceptance: after ~2 hours of play I've leveled up several times, unlocked and bought new tools that visibly change gameplay, and save/load is lossless (unit test roundtrip of a rich state).
STOP after the checkpoint.
```

---

## P9 — Marketplace, deliveries, used-parts trade, richer customers
```
PHASE 9. Read GDD §3.10 (marketplace, customers).
Build: marketplace "PartPort" (own fictional branding) at the shop computer: category browsing, search/filter, multiple sellers per part with price/rating/delivery time, grey-market/counterfeit/low-quality risk shown via reviews, DOA + return flow, used listings with uncertain condition; delivery boxes arriving at the delivery spot at the right in-game time; unpacking; stock on shelves. Used-parts trade: buy old/broken parts from customers, refurbish, sell on shelves or list on PartPort. Customers: personalities (patient/impatient/cheap/generous), repeat customers, haggling, walk-in buyers, more job types (upgrades "build me a gaming PC for X €", data recovery, networking). 
Acceptance: I can run the shop loop for hours: take jobs, order parts, wait for delivery, repair, resell. Unit tests for marketplace pricing/delivery/returns.
STOP after the checkpoint.
```

---

## P10 — Content, polish, performance
```
PHASE 10. Expand catalogs to 100+ parts (all categories from GDD §3.4, incl. AIO variants, Wi-Fi/BT cards, sound/capture cards, optical drives, RGB/ARGB, older DDR3-era parts for retro jobs), more procedural model variety (case designs, GPU shrouds, board colors), full audio pass (fans by RPM, coil whine, PSU click, beep patterns, ambience, generated music), visual polish (materials, decals, lighting, contact shadows), performance pass (profiling, instancing, draw-call budget, quality presets), UX pass (tooltips, onboarding tutorial for the first job, settings completeness), bugfix list from my playtests.
Acceptance: stable 60 fps on High at 1080p on my machine; tutorial teaches the loop; no console errors in a 30-minute session.
STOP after the checkpoint.
```

---

## P11 — Packaging & future device types
```
PHASE 11. (1) Package as a standalone Windows app (Electron or Tauri — choose the simpler free option, explain in German in 3 sentences), `build-release.bat`, save-file location, app icon (generated). (2) Architecture review: prove that a second device type can be added without touching the core — implement a tiny proof-of-concept (e.g., a simple "console" or "laptop" Machine definition with 3 parts) behind a feature flag, and document in `docs/EXTENDING.md` how to add devices, parts, faults, tools. (3) If I ever want to publish: list the trademark/brand points to change (src/data brand swap) in `docs/PUBLISHING.md`.
STOP after the checkpoint.
```
