# Engineering & Scientific Decisions

This document logs design choices, trade-offs, and parameter tuning rationale made autonomously during development.

## M1: Project Scaffold & Tooling
- **Styling**: Plain CSS with CSS custom properties (`src/index.css` + component stylesheets) instead of Tailwind. This gives predictable dark scientific aesthetics, zero PostCSS version churn, clean overrides for `uplot`, and fast builds.
- **TypeScript strictness**: Enabled `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, and `noImplicitReturns`. ESLint enforces `@typescript-eslint/no-explicit-any: error`.
- **Vite base path**: Set `base: './'` (updated in M8 for GitHub Pages subpath compatibility if deployed under `/red-queen-coevolution/` or relative). Using `'./'` ensures assets resolve cleanly on both root domains and GitHub Pages project subpaths without breaking local preview.
- **i18n**: All user-facing strings live in `src/i18n/en.ts` as a typed constant object (`I18nStrings`), allowing a drop-in Georgian (`ka.ts`) translation later.

## M2: Core Simulation Engine
- **Toroidal spatial hash**: Cell count is computed as `Math.floor(worldDim / maxVisionRadius)` and exact cell dimensions as `worldDim / cols` so grid cells tile the torus seamlessly with zero boundary artifacts.
- **Size trade-off in predation**: Larger wolf `size` increases catch probability and catch radius (`wolfCatchRadius * wolf.size`) as well as energy capacity, at the cost of higher metabolism (`baseMetabolism * size + kMove * size * v^2`) and lower effective max speed (`speed / sqrt(size)`). Larger rabbit `size` increases energy capacity and resists wolf capture (`catchProb = clamp(base + slope * (wolf.size - rabbit.size))`), balanced against the same metabolic and speed penalties so realistic optima sit in the middle of `[0.6, 1.6]`.
- **Attack cooldown**: After a failed catch attempt, a wolf incurs `wolfAttackCooldown` ticks before attempting another lunge, ensuring catch probability is evaluated per encounter rather than compounded every tick.
- **Speed modulation**: Animals sprint at `1.0 × maxSpeed` when fleeing or chasing food, `0.85 × maxSpeed` when seeking a mate, and cruise at `0.65 × maxSpeed` while wandering.
- **Tournament & roulette operators**:
  - `tournamentSelect` samples `k` distinct candidates without replacement when `candidates.length >= k` (guaranteeing the global best is always selected when `k = population`) and with replacement when `candidates.length < k`.
  - `rouletteSelect` uses exact fitness proportions when all fitnesses are strictly positive, and shifts all values by `(-min + 1e-6)` whenever `min <= 0` so weights are always strictly positive.

## M3: Reproduction, GA Modes & Metrics
- **Energy conservation on reproduction**: In sexual reproduction, each parent pays `0.5 * reproCost` and the child receives `reproCost` (clamped to `child.maxEnergy`); in asexual fallback, the single parent pays `reproCost` only if `energy > reproCost + 1` so small animals never self-terminate on birth.
- **Mate cooldown**: The selected mate receives `max(mate.reproCooldown, floor(0.5 * reproCooldown))` so one high-fitness individual cannot be drained repeatedly in a single tick.
- **Spatial hash optimization**: `SpatialHash.queryRadiusInto` computes exact toroidal bounding-box cell indices `[minCol..maxCol] × [minRow..maxRow]` rather than symmetric `±ceil(r/cellW)` spans, reducing small-radius queries (eating/predation) from 9 cells to 1–2 cells while keeping exact brute-force equivalence.
- **Extinction tracking**: Checked every single tick so `wolfExtinctionTick` and `rabbitExtinctionTick` record the exact first tick a species reaches count 0, independent of the 10-tick metrics sampling interval.

## M4: Ecosystem Balance & Parameter Tuning
Tuned using `scripts/tune.ts` over 10 paired seeds (`101, 202, ..., 1010`) for 20,000 ticks each across three conditions:
- **A1 (Co-evolution, Tournament)**: 7/10 (70%) coexistence, median coexistence 20,000 ticks, median **4** lagged predator–prey cycles (rabbit peak → delayed wolf peak), final diversity W/R = `0.067 / 0.103`.
- **A2 (Wolves Evolving, Rabbits Frozen)**: 1/10 (10%) coexistence, median coexistence 6,682.5 ticks (6 rabbit extinctions, 3 wolf extinctions — predators over-exploit static prey).
- **B2 (Co-evolution, Roulette)**: 2/10 (20%) coexistence, median coexistence 9,297.5 ticks, final diversity W/R = `0.035 / 0.081` (weaker rank pressure / offspring-count skew reduces wolf diversity by ~48% and destabilizes coexistence).

### Final Tuned Constants (`src/sim/config.ts`)
| Parameter | Wolf | Rabbit | Shared / Resource | Rationale |
|---|---:|---:|---:|---|
| `baseMetabolism` | `0.014` | `0.020` | — | Low resting burn gives wolves endurance through prey troughs without starving on Wave 1. |
| `kMove` | `0.048` | `0.068` | — | Steep quadratic velocity cost (`kMove·size·|v|²`) keeps speed optima in the interior (wolf ~2.57, rabbit ~2.72) rather than maxing out. |
| `kVision` | `0.00055` | `0.00082` | — | Keeps vision optima in mid-range (wolf ~117, rabbit ~89) instead of 180. |
| `baseCapacity` | `260` | `125` | — | Scales with `size` so small animals face tighter energy margins after reproduction. |
| `reproThreshold` | `0.82` | `0.64` | — | Prevents explosive first-wave wolf spikes while allowing rabbits to rebound from troughs. |
| `reproCost` | `120` | `40` | — | Wolf requires ~1.5 kills to reproduce; penalizes ultra-tiny rabbits (`size → 0.6`), keeping rabbit `size` ~0.89 and wolf `size` ~1.14. |
| `reproCooldown` | `340` | `80` | — | Sets natural predator–prey phase lag (~2,500–3,500 ticks per cycle). |
| `maxTurnRate` | `0.19` | `0.22` | — | Rabbits stay slightly more agile when fleeing without becoming uncatchable. |
| `maxAge` | `3400` | `2200` | — | Ensures steady generational turnover. |
| `berryNutrition` / `berryRegrowTicks` | — | — | `54` / `135` (±20%) | Supports 150–225 peak rabbits and 35–65 peak wolves on 150 bushes. |
| `wolfCatchRadius` / `wolfCatchBaseProb` / `wolfCatchSizeSlope` | — | — | `17.5` / `0.62` / `0.85` | Strong size leverage keeps both species' `size` in the interior of `[0.6, 1.6]`. |
| `rabbitEnergyConstant` / `rabbitEnergyFraction` | — | — | `58` / `0.42` | Balances trophic energy transfer from prey to predator. |

### Demo Preset Seeds Discovered
- **Default**: Seed `101` (both evolving, tournament) — survives 20,000 ticks with 5 clear Lotka–Volterra waves.
- **Co-evolution vs one-sided demo**: Seed `101` with rabbits frozen — wolves over-exploit static rabbits to extinction at tick 2,037.
- **Roulette collapse demo**: Seed `303` with roulette selection — collapses at tick 4,120 (vs 20,000-tick survival with 5 waves under tournament).

### M4/M7 Final Refinement (Faster Prey Rebound at Capped Carrying Capacity)
Cross-validation on 20 fresh seeds (`1001..1020`) showed occasional prey trough wipeouts when `rabbit.reproCooldown = 80` delayed recovery during abundant-berry troughs. Shortening `rabbit.reproCooldown` from `80` to `50` while slightly lengthening `berryRegrowTicks` (`135 → 170`, `berryNutrition = 52`) keeps carrying capacity bounded while boosting low-density prey rebound; tuning `wolf.reproCooldown = 320`, `wolfCatchBaseProb = 0.63`, and `rabbitEnergyConstant = 60` preserves **70% coexistence (7/10)** with median **3.5–5 Lotka–Volterra cycles** on the M4 calibration suite (`101..1010`, vs 30% in A2) and sharpens Tournament vs Roulette separation on the 20-seed benchmark (`1001..1020`).
- **Updated verified demo preset seeds**: Default = `606` (20,000-tick survival, 5 oscillation cycles), One-Sided Collapse = `606` with frozen rabbits (extinction at tick 4,288), Roulette Collapse = `808` with roulette selection (prey extinction at tick 2,944 vs 20,000-tick coexistence under tournament). *(Superseded: these tick numbers predate the M10.1 re-tuning; see M12.2 for current values.)*

## Post-M8 Visual & Species Update: Red Fox Predator + Enhanced Readability
- **Species swap (Wolf → Red Fox)**: Replaced predator species `wolf` with `fox` across the engine, config, metrics, CSV/JSON schemas, UI, experiments, and procedural renderer while preserving exact PRNG draw ordering and identical ecological balance.
- **Visual readability overhaul**:
  - Redesigned sprites with stronger figure-ground contrast against a slightly brighter twilight-meadow ground: vibrant russet-orange foxes with white-tipped swaying bushy tails, black-tipped ears, cream cheeks, and dark-socked animated paws; crisp snow-white/ivory rabbits with pink-lined ears and dark outlines; clearly differentiated lush ripe bushes vs dimmed depleted/regrowing bushes.
  - Added live behavioral cues (subtle warm hunting aura on foxes, sky-blue flee ripple on rabbits, emerald forage sparkles, dramatic crimson predation bursts), toggleable floating energy bars, interactive hover ring + floating telemetry tooltip, bottom-left canvas legend, and smooth mouse-wheel zoom + drag pan with Fit View reset.

## M10.1: Strict Train/Test Seed Split & Re-tuning on Tuning Seeds Only
- **Seed split (`src/sim/experiment.ts`)**: `TUNING_SEEDS = 1..30` (n = 30) and `EVAL_SEEDS = 10001..10050` (n = 50), enforced by `assertTuningSeedsOnly()` inside `scripts/tune.ts` so evaluation seeds can never leak into calibration.
- **Re-tuning on `TUNING_SEEDS` (`1..30`)**: Raising `initialBerries` (`150 → 185`, `berryNutrition = 50`, `berryRegrowTicks = 165`), damping first-wave fox overshoot (`fox.reproThreshold = 0.84`, `fox.reproCost = 122`, `fox.reproCooldown = 360`, `foxCatchBaseProb = 0.59`, `rabbitEnergyConstant = 58`, `fox.baseMetabolism = 0.014`), and slightly lowering `rabbit.reproCost` (`40 → 38`) lifted A1 coexistence on the 30 tuning seeds from **47% (14/30)** to **67% (20/30)** with median **5** Lotka–Volterra oscillation cycles and interior trait optima (`fox speed 2.77, vision 120.3, size 1.08`; `rabbit speed 2.66, vision 87.4, size 0.77, flee 0.62`), while A2 (frozen rabbits) dropped to **27% (8/30)** coexistence (20 prey extinctions). Parameters were frozen immediately afterward without inspecting `EVAL_SEEDS`.

## M10.2–M10.8: Scientific Redesign, Generational GA, GA View & Georgian Localization
- **Corrected diversity (`src/sim/metrics.ts`)**: `SpeciesMetrics.diversityIndex` returns `null` for species in `frozen` mode so uniform random initial pools are never conflated with evolved genetic diversity.
- **CIAO arena (`src/sim/ciao.ts`)**: Archives top-20 fitness-ranked genomes (deterministic `id` tie-break) every 1,000 ticks and evaluates every `(k, j)` pair in a deterministic `800×500` no-reproduction arena (20 foxes vs 60 rabbits, 1,500 ticks, fixed arena seed `4242` for paired spatial fairness).
- **Pre-evolved static pools (`scripts/build-evolved-pool.ts`)**: Generated `evolvedFoxPool.json` (327 genomes) and `evolvedRabbitPool.json` (390 genomes) strictly from the 20/30 surviving A1 runs on `TUNING_SEEDS` (`1..30`), zero leakage from `EVAL_SEEDS`.
- **Generational GA (`src/sim/world.ts`)**: `epochTicks = 1500`, `elitismCount = 2`. At each epoch boundary, species with `< 2` survivors are marked extinct; surviving species preserve top-2 genomes verbatim, refill to starting population size via tournament/roulette + uniform crossover + Gaussian mutation at random positions, and replenish berry bushes so every generation starts under identical initial resource conditions.
- **Zero-overhead GA event log (`src/sim/gaEvents.ts`)**: Guarded by `world.eventLogEnabled` (default `false`; enabled only while the `GA View` tab is open). Verified by unit test to allocate zero events when disabled and preserve bit-for-bit determinism when enabled.
- **Georgian default localization (`src/i18n/ka.ts`)**: Default locale `'ka'` persisted in `localStorage` with `try/catch`; bundled `@fontsource/noto-sans-georgian` (400/600/700) locally so no CDN is used. Sidebar widened to `440–560px` with wrapping tab labels to accommodate longer Georgian strings cleanly.
- **Honest reporting (`RESULTS.md`, `RESULTS.ka.md`)**: All held-out `n = 50` (`10001..10050`) numbers reported verbatim with Fisher's exact test, Mann–Whitney U, and Holm–Bonferroni correction, including null results (Experiment B) and asymmetric stabilization (A3, A5).

## M11: CIAO Ceiling Calibration, Full Eval Coverage & Generational Selection Test (Exp D)
- **CIAO ceiling removal (`src/sim/ciao.ts`)**: Calibrated strictly on surviving `TUNING_SEEDS` (`1, 3, 4, 7, 8, 9`). Both `800×500 / 1000 ticks` and `1000×625 / 450 ticks` with 20 foxes vs 120 rabbits still hit 98–100% of the 6.00 ceiling; expanding the arena to `1600×1000` (matching real world density, 185 bushes) and setting `CIAO_ARENA_TICKS = 300` brought the maximum observed cell across all `27 × 21 × 21 = 11,907` held-out evaluation cells to **4.80 / 6.00 (80.0% ≤ 85% target)** while cutting CIAO evaluation latency cleanly.
- **Full surviving eval coverage (`scripts/run-ciao-eval.ts`)**: Evaluated CIAO on all 27/50 surviving A1 `EVAL_SEEDS`, computing exact two-sided binomial sign tests (`27/27` positive fox slopes, `25/27` negative rabbit defense slopes) and bundling the cell-wise averaged matrix (`src/sim/data/evalCiaoAverage.json`) for one-click visualization in the Experiments panel.
- **Experiment C fairness note & Experiment D (`src/sim/experiment.ts`)**: Documented explicitly that low Fox CV (`0.045`) and high MinFox (`13`) in generational mode are structural artifacts of epoch resets. Added Experiment D (`n = 50` eval seeds, Tournament `k = 3` vs Roulette in generational mode) to isolate whole-population selection effects; unlike steady-state Experiment B, Experiment D revealed a strong diversity difference (`p < 0.0001`) and gentler prey crashes under Roulette (`p = 0.0403, 0.0296`).
- **Verification hygiene**: Added `check.txt` and `.ciao-shards/` to `.gitignore`.

## M12.2: Live-Demo Preset Re-verification & Georgian Layout Fixes
- **Preset re-verification (current `config.ts`)**: Each demo preset was run twice through the UI preset buttons in the dev build; full state hashes (animal id/species/position/energy/genome + bushes) at ticks 1,000 / 5,000 / 20,000 were identical across both runs. Current outcomes:
  - Default (`606`, both evolving, tournament): coexists for the full 20,000 ticks (22 foxes / 87 rabbits at tick 20,000).
  - One-Sided Collapse (`606`, rabbits frozen): rabbit extinction at tick **7,156** (was 4,288 before M10.1).
  - Roulette Collapse (`808`, roulette): rabbit extinction at tick **13,874** (was 2,944 before M10.1); the same seed under tournament still coexists for 20,000 ticks, so the contrast the preset demonstrates holds, but at 1x speed the collapse takes minutes, so use 4x–8x in a live demo.
  - Preset seeds were left unchanged: picking new seeds for a more dramatic collapse would be cherry-picking for presentation and is not needed for the contrast to hold.
- **Form-control font**: `button`, `select` and `textarea` now set `font-family: inherit`. Browsers do not inherit fonts into form controls, so every Georgian button label was rendering in Arial/system fallback glyphs instead of the bundled Noto Sans Georgian.
- **HUD bar wrapping**: The HUD header and its metric group now wrap (`flex-wrap`) and individual stats are `nowrap`. At the 1024px minimum width the Georgian HUD previously overflowed by ~106px, clipping the generation stat and hiding the About button entirely.
- **Canvas legend vs zoom controls**: `.canvas-legend` is capped at `calc(100% - 192px)` so it never slides under the zoom buttons (~156px wide in Georgian when the "fit view" button is shown). Verified at 1024 / 1280 / 1366 / 1920px, in both `ka` and `en`, zoomed and unzoomed.

## M12.3: Presentation Screenshots & Cross-Engine Reproducibility
- **Screenshot pipeline (`scripts/screenshots.ts`)**: Playwright drives the running dev server and writes PNGs to `docs/screens/` (full window at 1920×1080 via `scale: 'css'`, sidebar panels at 2× device scale). Live-view frames are deterministic for a given browser: each shot is a fixed preset advanced with `world.step()` to a fixed tick through the app's own store actions. Playwright is a devDependency; when its bundled Chromium revision is not installed, the script uses the installed Google Chrome (`channel: 'chrome'`) instead of downloading a browser.
- **GA event log card**: `.ga-log-card` uses `flex: 1 1 0` and `.ga-log-list` fills it (`flex: 1 1 0; min-height: 0`) instead of a fixed `max-height: 520px`, which left a large empty area below the list on tall sidebars.
- **Finding: results are not bit-exact across JavaScript engines.** Running Experiments A and D in the app (Chrome 156 Web Worker) on `EVAL_SEEDS` did not reproduce `RESULTS.md` exactly (A2 extinctions 30/50 vs. 29/50; D2 9/50 vs. 8/50; D1 diversity 0.077/0.056 vs. 0.084/0.052; A3 and A4 identical). The Node CLI reproduced `RESULTS.md` exactly, and the UI config was verified identical to `DEFAULT_CONFIG`. A per-tick state trace of seed 10001 matched at tick 0 and first diverged at tick 1, in one rabbit's `heading`/`vx`/`vy`: `Math.atan2(-1.0885543960126136, -0.3757420145752444)` returns `-1.9031664612197550` in Chrome 156 and `-1.9031664612197552` in Node 24.11.1 (V8 13.6). ECMAScript does not require bit-exact `atan2`/`sin`/`cos`/`log`/`hypot`/`pow`, and the simulation uses all of them, so chaotic dynamics amplify a 1-ulp difference into different per-seed outcomes.
- **Decision: document, do not change the engine (for now).** The Node CLI results remain canonical, and `RESULTS.md` / `RESULTS.ka.md` now state the execution environment and the observed browser deviations. README no longer claims bit-for-bit reproducibility across main thread, Web Worker, and CLI; it claims it within one engine. Replacing the transcendental functions with deterministic pure-JS implementations would make results engine-independent but would change every reported number and require re-running all experiments, pools, and CIAO; that is deferred and would be logged as its own milestone.
- **Experiment panels in screenshots use the canonical data.** `scripts/screenshots.ts --only=expA|expD` computes results in Node with the same `runExperimentBatch` call as `run-experiments.ts`, then serves them to the real UI by routing the experiment worker module to a stub that answers `start` with those results. The stub rejects any request that does not match the canonical EVAL setup (50 seeds from 10001, 20,000 ticks). The browser-run screenshots were discarded.
- **Observation for the presentation:** at seed 606 the population chart up to tick 12,000 shows one initial rabbit peak followed by noisy fluctuation rather than clear Lotka–Volterra cycles, and the phase plot is a cloud rather than a loop. The "5 oscillation cycles" note for seed 606 in M4/M7 predates the M10.1 re-tuning; it is checked in M12.4.

## M12.4: Demo Seed 606 Oscillation Check
Seed `606`, `DEFAULT_CONFIG`, 20,000 ticks, Node 24.11.1 CLI (metrics sampled every 10 ticks; window statistics use ticks ≥ 2,000). Seed 606 is a demo seed, not part of `EVAL_SEEDS`, so this is descriptive only.
- **Outcome**: coexistence for all 20,000 ticks (22 foxes / 87 rabbits at the end), as in M12.2.
- **Peak detector** (`countPredatorPreyCycles` from `scripts/tune.ts`, unchanged): **6** rabbit-peak → fox-peak pairs. Rabbit peaks at ticks 210, 3,130, 4,430, 7,450, 10,730, 13,840, 15,620; fox peaks at 2,140, 4,800, 9,440, 12,540, 14,830, 16,510, 17,390. Spacing between rabbit peaks ranges from ~1,300 to ~4,600 ticks, so the "cycles" are irregular.
- **Amplitude**: rabbits mean 68.9 (SD 14.5, range 30–116), foxes mean 30.4 (SD 9.7, range 13–60). Fluctuations are moderate relative to the mean.
- **Phase relation** (raw series): rabbit–fox cross-correlation is −0.46 at lag 0 and peaks at **+0.36 when foxes lag rabbits by ~2,000 ticks**, the lagged ordering Lotka–Volterra predicts. The clearest single swing is ticks ~1,500–9,500 (foxes 56 → 14 → 33 while rabbits 44 → 99 → 63, in 500-tick means).
- **Periodicity**: the rabbit autocorrelation decays to ~0 by 1,500 ticks and shows no clear positive peak at any lag up to 10,000 ticks (largest 0.15 at ~7,000). After removing a 1,000-tick moving average, the short-term rabbit/fox cross-correlation is negative at every lag within ±600 ticks (no fast lagged cycle).
- **Verdict**: the old "5 clear Lotka–Volterra waves / 5 oscillation cycles" description is **not supported** under current constants. Seed 606 shows lagged, anti-phase predator–prey fluctuations (6 peak pairs by the tuning detector) but not regular, periodic cycles. Presentation wording should be "irregular, lagged predator–prey fluctuations", not "Lotka–Volterra cycles". The preset seed is not changed, to avoid picking a seed for its appearance (same rule as M12.2). The README GIF placeholder that mentions "Lotka–Volterra oscillations" is reworded accordingly.

## M12.5: GitHub Pages Pre-Deploy Check
- **Check**: the CI steps (`npm ci`, lint, test, build with `GITHUB_PAGES_BASE=/red-queen-coevolution/`) pass in a clean clone on Windows / Node 24.11.1. The built site was served under that subpath by a strict static server (404 for missing files, no SPA fallback) and opened in Chrome: the simulation runs, bundled fonts load, and Experiments A–D complete in the Web Worker (smoke run: 2 seeds from 1, 500 ticks; not reported as results). The workflow itself has not run on GitHub yet.
- **CI Node version**: 22 → 24, the major version that produced the canonical `RESULTS.md` numbers.
- **Page language**: `<html lang>` defaults to `ka` and follows the selected UI language (it was fixed at `en`).
- **Favicon**: added `public/favicon.svg` (red fox) to remove the only 404 seen in the check.
