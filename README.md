# Red Queen Effect: Co-evolution as Automatic Game-AI Balancing

A 100% client-side scientific predator–prey co-evolution simulator built with **TypeScript, React 18, HTML5 Canvas 2D, uPlot, Zustand, and Web Workers**. Designed as both a live university Genetic Algorithms course demo and a portfolio-grade simulation workbench.

> *"Now, here, you see, it takes all the running you can do, to keep in the same place."* — Lewis Carroll, *Through the Looking-Glass*

![Live Simulation Demo Placeholder](docs/demo-placeholder.gif)
*(Placeholder: record a short 10–15 s GIF of Seed `606` at `4x` showing Lotka–Volterra oscillations, vision cones, and the live phase plot.)*

---

## Why the Red Queen Matters for Game-AI Balancing

Hand-tuning multi-agent game ecosystems is notoriously brittle: buff predators slightly and prey go extinct; buff prey and predators starve. In nature, the **Red Queen Effect** solves this automatically through **antagonistic co-evolution**: as red foxes adapt to hunt more effectively, rabbits continuously adapt to evade, keeping both populations locked in dynamic, oscillating balance without a central designer.

This simulator lets you observe that mechanism in real time—and break it on command—by demonstrating two core experimental claims:
1. **Co-evolution vs One-Sided Evolution:** Mutual adaptation sustains adaptive coexistence, whereas freezing one species' genome distribution destabilizes predation dynamics (predator over-exploitation when prey are frozen).
2. **Selection Operators Matter:** Rank-based **Tournament (`k = 3`)** selection and fitness-proportional **Roulette Wheel** selection produce measurably different extinction rates, coexistence durations, and genetic diversity outcomes on identical paired seeds.

---

## Key Features

- **Pure, Deterministic Simulation Engine (`src/sim/`):** Zero DOM/React imports; seeded `mulberry32` PRNG + Box–Muller Gaussian sampling guarantee bit-for-bit identical runs on the main thread, Web Worker, and Node CLI.
- **Spatial Hash Toroidal World:** `1600 × 1000` wrap-around ecosystem with an O(1)-average toroidal spatial hash grid (no O(n²) neighbor loops).
- **Procedural 2D Canvas Renderer:** High-contrast top-down animated red foxes (russet coat, white-tipped swaying bushy tail, black-tipped pointed ears, 4 animated dark-socked paws), snow-white bounding rabbits with pink-lined ears, clearly distinguishable ripe vs depleted berry bushes, hunt/flee visual cues, predation bursts, forage sparkles, energy bars, hover tooltips, smooth zoom/pan, vision cones, selection trails, and camera follow at 60 FPS.
- **Live Telemetry & Inspection:**
  - Real-time **uPlot** Lotka–Volterra population chart + **Phase-Space Trajectory** plot (Rabbits vs Foxes).
  - **Trait Evolution Chart** showing per-gene **mean ± 1σ bands** for both species.
  - **Genome Inspector** displaying fitness, lineage, energy bar, and all 7 genes positioned against the live species mean.
  - **One-Click Demo Presets** (`Default`, `One-Sided Collapse`, `Roulette Collapse`) and **CSV / JSON export**.
- **Headless Web Worker Experiments Panel:** Runs paired-seed batch studies (default 20 seeds × 20,000 ticks) off the main thread with live throughput (`ticks/sec`), cancellation, box-and-whisker plots, overlaid median population curves, two-sided tie-corrected **Mann–Whitney U tests**, and JSON/CSV export.
- **i18n Ready:** All UI strings live in `src/i18n/en.ts` so additional locales (e.g. Georgian `ka.ts`) can be dropped in cleanly.

---

## Mapping to Genetic Algorithms Course Concepts

| GA Course Concept | Implementation in This Simulator |
|---|---|
| **Chromosome / Genotype** | Continuous 7-gene real-valued vector (`speed`, `visionRadius`, `size`, `fleeWeight`, `foodWeight`, `mateWeight`, `wanderWeight`) with species-specific bounds (`src/sim/genome.ts`). |
| **Multi-Objective Trade-Off** | Every physical trait carries an energy penalty: `cost = baseMetabolism·size + kMove·size·|v|² + kVision·visionRadius`, while effective max speed scales as `speed / √size`. Realistic optima emerge in the interior of gene ranges rather than at the boundaries. |
| **Steady-State GA** | No synchronized global generations: individuals continuously compete, survive, reproduce when energy ≥ threshold and cooldown expires, and die from starvation or old age (`src/sim/world.ts`). |
| **Fitness Function** | `fitness = α·(energy/capacity) + β·(age/maxAge) + γ·offspringCount` (defaults `0.5 / 0.2 / 0.3`), evaluated locally during mate selection and displayed in the Genome Inspector. |
| **Selection Operators** | **Tournament (`k = 3`)** (scale-invariant rank pressure among nearby mates) vs **Roulette Wheel** (fitness-proportional with positive shift `f − min + ε` when needed) (`src/sim/operators.ts`). |
| **Crossover & Mutation** | **Uniform crossover** (50/50 per gene, toggleable live) + **Gaussian mutation** (`p = mutationRate`, `σ = mutationSigma · geneRange`, clamped to bounds) with asexual clone+mutation fallback when isolated. |
| **Control Condition (`Frozen`)** | Offspring sample directly from the species' initial founder genome pool with no crossover or mutation, isolating one-sided evolutionary dynamics. |
| **Diversity Metric** | Mean normalized standard deviation across all 7 genes: $\frac{1}{7}\sum_{g}\frac{\sigma_g}{\max_g - \min_g}$. |

---

## Architecture

```mermaid
flowchart TD
    UI["React UI Panels (Controls, Charts, Inspector, Experiments)"] --> Store["Zustand Store (src/store/simStore.ts)"]
    Store --> Canvas["WorldCanvas + WorldRenderer (src/render/)"]
    Store --> SimMain["World Engine (src/sim/world.ts)"]
    Canvas --> SimMain
    UI --> Worker["Experiment Web Worker (src/worker/experiment.worker.ts)"]
    Worker --> ExpEngine["Batch Experiment Runner (src/sim/experiment.ts)"]
    ExpEngine --> SimWorker["World Engine (pure TypeScript, zero DOM)"]
    CLI["Node CLI Scripts (scripts/tune.ts, scripts/run-experiments.ts)"] --> ExpEngine
    SimMain --> Core["rng.ts / config.ts / genome.ts / operators.ts / spatialHash.ts / behavior.ts / metrics.ts"]
    SimWorker --> Core
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm 10+

### Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run unit & simulation determinism tests (Vitest)
npm test

# Lint codebase (ESLint + strict TypeScript)
npm run lint

# Type-check and build production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## Reproducing the Experiments

### Option 1: Directly in the Browser
1. Open the app (`npm run dev` or deployed GitHub Pages site).
2. Switch to the **Experiments** tab in the right sidebar.
3. Select **Exp A: Co-evolution vs One-Sided** (optionally check *Include A3*) or **Exp B: Tournament vs Roulette**, keep `Seeds = 20`, `Base Seed = 1001`, `Tick Limit = 20000`, and click **Run Experiment**.
4. Inspect the summary table, Mann–Whitney U tests, box plots, and overlaid median curves, or export JSON/CSV.

### Option 2: Headless CLI (Exact Same Engine)

```bash
# Run full 20-seed Experiment A (A1, A2, A3) and Experiment B (B1, B2)
npx tsx scripts/run-experiments.ts

# Run the 10-seed M4 ecosystem calibration benchmark
npx tsx scripts/tune.ts
```

Detailed experimental tables and interpretations are recorded in [`RESULTS.md`](RESULTS.md), and all parameter tuning rationale and engineering choices are documented in [`DECISIONS.md`](DECISIONS.md).
