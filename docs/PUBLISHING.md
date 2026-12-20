# Publishing checklist (trademarks and brands)

The game uses real hardware brands and model names so it feels authentic. For a commercial release or a store page, swap or license them. Everything below is **data only**, so the swap does not touch game logic.

## 1. Real brands in the parts catalog (`src/data/parts/*.ts`)
Corsair, AMD, Intel, ASUS, MSI, Noctua, Kingston, Gigabyte, Cooler Master, be quiet!, WD, Crucial, Arctic, Sapphire, Samsung, NZXT, G.Skill, EVGA, ASRock, XFX, Thermaltake, TeamGroup, Seagate, Fractal Design, Toshiba, Thermalright, Thermal Grizzly, Seasonic, PowerColor, Phanteks, Lian Li, DeepCool. Also product names and chipsets: Ryzen, Core, GeForce/RTX/GTX, Radeon/RX, B450/B550/B650/Z690/Z790/B760, etc.

How to swap (the model textures are generated from this data, so labels follow automatically):
1. In each data file change `brand`, `model` and `name`, and keep the specs. Keep `id`s or update references in `src/sim/jobs/jobs.ts` (job templates) and `tests/` (search for the old id).
2. `vendor: 'NVIDIA' | 'AMD' | 'Intel'` in `src/sim/parts/types.ts` (GPU) and the socket names (`AM4`, `AM5`, `LGA1700`) are shown to the player; rename the type values and the labels together.
3. Run `npm test`: the catalog consistency tests tell you if a rename broke a reference.

## 2. Names that look real but are fictional (check anyway)
Shop name "Bolt & Byte", marketplace "PartPort" and its sellers (RocketParts, BudgetBits, GadgetGrabber, SecondSpin) in `src/sim/market/market.ts`, "Bolt OS" in `src/ui/monitorApp.ts` and `src/ui/powerPanel.ts`, handheld brand "Byteboy" in `src/data/devices/console.ts`. Do a trademark search for the names you keep before publishing.

## 3. Third-party libraries
Three.js (MIT), Vite/Vitest (MIT), Electron (MIT) for the Windows app. Keep their license texts in the distributed app (electron-builder includes `LICENSES.chromium.html`; add Three.js MIT notice to a credits screen/file).

## 4. Assets and audio
All models, textures and sounds are generated in code at runtime. No third-party assets to credit. If you add any (`public/models`, music), record the source and license in `docs/CREDITS.md`.

## 5. Where else the identity lives
Title and strings: `index.html`, `src/ui/` (menu), `app/package.json` (`productName`, `appId`), `app/main.cjs` (window title, `%APPDATA%\BoltAndByte` folder), `vite.config.ts` (`base` for GitHub Pages), `app/icon.*`.
Changing the save-folder name or the localStorage keys (`bolt-and-byte:*` in `src/settings.ts`, `src/sim/core/save.ts`, `src/flags.ts`) hides existing saves: ship a migration or keep the keys.

## 6. Other release points
Age rating/store questionnaire (no violence, fictional money), privacy policy (the game collects nothing and has no network access), and keep the in-game "no real purchases" wording for PartPort.
