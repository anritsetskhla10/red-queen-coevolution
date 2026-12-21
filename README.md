# Red Queen Effect: Co-evolution as Automatic Game-AI Balancing

A 100% client-side scientific predator–prey co-evolution simulator (**Red Fox → Rabbit → Berry Bushes**) built with **TypeScript, React 18, HTML5 Canvas 2D, uPlot, Zustand, and Web Workers**, localized in **Georgian (default)** and **English**.

> *"Now, here, you see, it takes all the running you can do, to keep in the same place."* — Lewis Carroll, *Through the Looking-Glass*

![Live Simulation Demo Placeholder](docs/demo-placeholder.gif)
*(Placeholder: record a short 10–15 s GIF of Seed `606` at `4x` showing lagged predator–prey fluctuations, vision cones, and the live phase plot.)*

---

## Scientific Story & Honest Findings

Hand-tuning multi-agent game ecosystems is notoriously brittle. This workbench tests whether antagonistic co-evolution automatically balances predator and prey populations, and evaluates both steady-state and classic generational genetic algorithms on a strict **train/test seed split** (`TUNING_SEEDS = 1..30`, `EVAL_SEEDS = 10001..10050`, `n = 50`).

Key verified findings on the held-out `n = 50` evaluation seeds (see [`RESULTS.md`](RESULTS.md) and [`RESULTS.ka.md`](RESULTS.ka.md) for full tables, Holm–Bonferroni adjusted p-values, and verdicts):
1. **CIAO Cross-Generation Arena (Supported across all 27/50 surviving eval seeds):** Calibrated with zero ceiling saturation (`max = 4.80 / 6.00 = 80.0%`), evolved foxes improve against ancestral rabbits in **27/27** runs (median `+0.0985/1k`, binomial $p < 0.0001$) and evolved rabbits improve defense against ancestral foxes in **25/27** runs (median `−0.0335/1k`, binomial $p = 0.000006$).
2. **Co-evolution vs Static Bots (Partially Supported / Asymmetric):** Weak random frozen predators (A3) artificially stabilize the ecosystem (94% coexistence) because they never exert strong predation pressure. Replacing them with **pre-evolved static fox bots** (A4) collapses median coexistence from `20,000` to `3,372` ticks ($p_{\text{adj}} = 0.0001$), demonstrating why static optimized bots overwhelm unadapted populations.
3. **Selection Operators: Steady-State (Exp B: Not Supported) vs Generational (Exp D: Supported on diversity & prey dynamics):** In steady-state mode (Exp B), ecological survival dominates local mate selection ($p_{\text{adj}} \ge 0.108$). In generational mode (Exp D, whole-population selection), Roulette preserves significantly higher evolving diversity (`0.120/0.091` vs `0.084/0.052`, $p_{\text{adj}} < 0.0001$) and reduces prey crash severity (Rabbit CV $p_{\text{adj}} = 0.0403$, MinRab $p_{\text{adj}} = 0.0296$).
4. **Steady-State vs Generational GA (Exp C):** Generational epochs (`1,500` ticks, elitism = 2) tighten coexistence duration ($p = 0.0279$); low Fox CV (`0.045`) is a structural artifact of epoch resets and not an ecological finding.

---

## Key Features

- **Pure, Deterministic Simulation Engine (`src/sim/`):** Zero DOM/React imports; seeded `mulberry32` PRNG + Box–Muller Gaussian sampling make every run bit-for-bit reproducible within one JavaScript engine (same seed + config ⇒ identical results). Across engines (e.g. Node vs. a given Chrome version) results can differ slightly, because `Math.atan2`, `Math.sin`, etc. are not bit-exact across V8 versions; the canonical numbers in `RESULTS.md` come from the Node CLI (see `DECISIONS.md`, M12.3).
- **Two GA Modes:** Continuous **Steady-State GA** and classic **Generational GA** (fixed epochs + top-2 elitism).
- **High-Contrast Procedural 2D Renderer:** Animated red foxes (russet coat, white-tipped swaying bushy tail, black-tipped ears, 4 dark-socked paws), ivory-white bounding rabbits, distinct ripe vs regrowing berry bushes, hunt/flee cues, hover tooltips, energy bars, zoom/pan, and camera follow.
- **Live GA View Event Log:** Zero-overhead event stream (allocates nothing when hidden) showing color-coded `selection`, `crossover` (7-gene parent bit strip), `mutation`, `birth`, and `death` events, plus **Pause on next selection** for live classroom explanations.
- **Full Georgian & English Localization:** Defaults to Georgian (`ქართ`) using locally bundled `@fontsource/noto-sans-georgian` (no CDN) with a `ქართ / ENG` switcher persisted in `localStorage`.
- **Headless Web Worker Experiments & CIAO Heatmap:** Paired-seed Experiments A (A1–A5), B (`k = 2, 3, 5` + Roulette gradient), C (Steady-State vs Generational), and D (Tournament `k = 3` vs Roulette in generational mode) with Fisher's exact test, Mann–Whitney U, Holm–Bonferroni correction, box plots, median curves, CIAO cross-generation heatmap, and CSV/JSON export.

---

## Course Syllabus → Code Mapping

| Genetic Algorithms Syllabus Topic | Implementation File & Function |
|---|---|
| **Real-Valued Chromosome & Phenotype Mapping** | `src/sim/genome.ts` (`Genome`, `randomGenome`, `clampGenome`, `normalizeGene`) |
| **Multi-Objective Trade-Offs / Energy Fitness Landscape** | `src/sim/world.ts` (`World.step` energy cost `baseMetabolism·size + kMove·size·\|v\|² + kVision·visionRadius`, effective speed `speed / √size`) |
| **Fitness Evaluation** | `src/sim/operators.ts` (`computeFitness`: `α·energy/cap + β·age/maxAge + γ·offspringCount`) |
| **Tournament Selection (`k = 2, 3, 5`)** | `src/sim/operators.ts` (`tournamentSelect`) |
| **Fitness-Proportional Roulette Selection** | `src/sim/operators.ts` (`rouletteSelect`, positive fitness shift) |
| **Uniform Crossover** | `src/sim/operators.ts` (`uniformCrossover` with optional zero-overhead bit-strip tracing) |
| **Gaussian Mutation & Boundary Clamping** | `src/sim/operators.ts` (`gaussianMutation`) |
| **Steady-State GA (Continuous Replacement)** | `src/sim/world.ts` (`World.resolveReproduction`, asexual fallback) |
| **Classic Generational GA & Elitism** | `src/sim/world.ts` (`World.runGenerationalEpoch` — full initialize→evaluate→select→crossover→mutate→replace loop + top-2 elitism) |
| **Co-evolution & CIAO Arms-Race Evaluation** | `src/sim/ciao.ts` (`captureTopArchive`, `runCiaoArena`, `computeCiaoMatrix`) & `src/ui/CiaoHeatmap.tsx` |
| **Diversity & Ecological Telemetry** | `src/sim/metrics.ts` (`computeSpeciesMetrics`, `computeCV`, `linearRegressionSlope`, `computeEcologicalSummary`) |
| **Statistical Hypothesis Testing & Train/Test Discipline** | `src/sim/experiment.ts` (`TUNING_SEEDS`, `EVAL_SEEDS`, `assertTuningSeedsOnly`, `mannWhitneyU`, `fishersExactTest`, `holmBonferroni`) |
| **Live GA Transparency (Classroom Demo)** | `src/sim/gaEvents.ts` & `src/ui/GaViewPanel.tsx` |

---

## Architecture

```mermaid
flowchart TD
    UI["React UI Panels (Controls, Charts, Inspector, GA View, Experiments)"] --> Store["Zustand Store (src/store/simStore.ts)"]
    I18n["i18n (ka.ts default / en.ts)"] --> UI
    Store --> Canvas["WorldCanvas + WorldRenderer (src/render/)"]
    Store --> SimMain["World Engine (src/sim/world.ts)"]
    Canvas --> SimMain
    UI --> Worker["Experiment Web Worker (src/worker/experiment.worker.ts)"]
    Worker --> ExpEngine["Batch Experiment & Stats Runner (src/sim/experiment.ts)"]
    ExpEngine --> SimWorker["World Engine (pure TypeScript, zero DOM)"]
    ExpEngine --> Pools["Pre-Evolved Tuning Pools (src/sim/data/*.json)"]
    UI --> CIAO["CIAO Cross-Generation Arena (src/sim/ciao.ts)"]
    CLI["Node CLI (scripts/tune.ts, build-evolved-pool.ts, run-experiments.ts)"] --> ExpEngine
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server (opens in Georgian by default; switchable to ENG)
npm run dev

# Run unit, determinism, elitism, CIAO, i18n, and seed-guard tests
npm test

# Lint codebase (ESLint + strict TypeScript)
npm run lint

# Build production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## Reproducing the Experiments

### Option 1: In-Browser (Web Worker)
1. Open the **ექსპერიმენტი / Experiments** tab.
2. Choose **Exp A**, **Exp B**, **Exp C**, or **Exp D** (defaults to `EVAL_SEEDS`: `Base Seed = 10001`, `Seeds = 50`, `Tick Limit = 20000`).
3. Click **Run Experiment** and inspect the Holm-adjusted hypothesis tests, box plots, selection-pressure gradient chart, and median curves, or export CSV/JSON.
4. During a live run (after ≥ 2,000 ticks), click **Run CIAO** to generate the cross-generation heatmap.

> In-browser numbers can differ slightly from `RESULTS.md`, which is produced by the Node CLI below (e.g. Exp A2 extinctions: 30/50 in Chrome 156 vs. 29/50 in Node 24). Same code and seeds, different last-bit results from `Math.atan2` & co.; see `DECISIONS.md`, M12.3.

### Option 2: Headless CLI (Canonical Results)

```bash
# 1. Calibrate on TUNING_SEEDS (1..30 only; guarded against EVAL_SEEDS)
npx tsx scripts/tune.ts

# 2. Regenerate pre-evolved A4/A5 pools from TUNING_SEEDS (1..30)
npx tsx scripts/build-evolved-pool.ts

# 3. Run full 50-seed held-out evaluation (10001..10050): Experiments A–D + CIAO + reproducibility check
npx tsx scripts/run-experiments.ts

# Or run a single part: --only=A | B | C | D | ciao | repro
npx tsx scripts/run-experiments.ts --only=D
```

### Presentation Screenshots

`scripts/screenshots.ts` drives the running dev server with Playwright and writes PNGs to `docs/screens/` (full window at 1920×1080, sidebar panels at 2× scale). Frames are reproducible for a given browser version: each shot is a fixed preset advanced to a fixed tick. Experiment panels (tables, box plots, tests) show the canonical Node results that `RESULTS.md` reports: the script computes them with the same call as `run-experiments.ts` and serves them to the real UI through a stubbed experiment worker. If Playwright's bundled Chromium is not installed, the script falls back to the installed Google Chrome.

```bash
npm run dev                                       # in a separate terminal
npx tsx scripts/screenshots.ts --only=core        # main view, inspector, charts, GA log, CIAO (~1 min)
npx tsx scripts/screenshots.ts --only=expA        # Experiment A box plots (~6 min)
npx tsx scripts/screenshots.ts --only=expD        # Experiment D box plots (~2 min)
```

Full results and verdicts are documented in [`RESULTS.md`](RESULTS.md) (English) and [`RESULTS.ka.md`](RESULTS.ka.md) (Georgian); all design and tuning decisions are logged in [`DECISIONS.md`](DECISIONS.md).
