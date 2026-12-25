# Red Queen: foxes and rabbits that evolve against each other

A browser simulator of a small ecosystem. Foxes hunt rabbits, rabbits eat berries, and both species evolve through a genetic algorithm while you watch. The interface is in Georgian and English.

**[Live demo](https://anritsetskhla10.github.io/red-queen-coevolution/)** · **[How it works](https://portfolio-anri.vercel.app/en/projects/red-queen)**

<img src="https://xuizbjcxalbkdilqqrmg.supabase.co/storage/v1/object/public/media/projects/red-queen/charts.png" alt="The simulation with population, phase and gene charts" width="900">

I built it for a university course on genetic algorithms. The question behind it: if predator and prey keep adapting to each other, does the game balance itself, or do you still have to tune it by hand?

## What the experiments showed

Settings were tuned on 30 random seeds and then tested on 50 other seeds, 20,000 steps each. Some ideas held up and some did not.

- **Both sides really improve.** In the 27 runs where both species survived, later foxes caught more of the early rabbits in 27 of 27, and later rabbits escaped early foxes better in 25 of 27.
- **A strong fixed opponent breaks the game.** Against foxes evolved in advance and then frozen, the typical run lasted 3,372 steps. When both species evolved together, it lasted the full 20,000.
- **Evolving together is not always the most stable setup.** Weak frozen foxes kept both species alive in 94% of runs, simply because they never hunted hard enough.
- **The way parents are chosen matters only sometimes.** With continuous reproduction, tournament and roulette selection gave no significant difference. With fixed generations, roulette kept more genetic diversity and softened the drops in the rabbit population.

All tables, tests and corrected p-values are in [RESULTS.md](RESULTS.md) (English) and [RESULTS.ka.md](RESULTS.ka.md) (Georgian).

## Features

- **Repeatable engine:** plain TypeScript in `src/sim/` with a seeded random generator. The same seed and settings give the same run in the same JavaScript engine.
- **Two genetic algorithm modes:** continuous (steady-state) and classic generations with elitism.
- **Live event log:** every selection, crossover, mutation, birth and death, with a "pause on next selection" button for explaining a step in class.
- **Experiments in the browser:** they run in a Web Worker, with Fisher's exact test, Mann-Whitney U, Holm-Bonferroni correction, box plots and CSV/JSON export.
- **Generation against generation:** a heatmap that shows how foxes from any moment do against rabbits from any other moment.

**Built with:** TypeScript, React 18, Canvas 2D, Web Workers, Zustand, uPlot, Vite, Vitest.

## Run it

```bash
npm install
npm run dev       # development server
npm test          # unit, determinism and i18n tests
npm run lint
npm run build
```

## Reproduce the experiments

In the browser: open the **Experiments** tab, pick experiment A, B, C or D and run it. The default is the 50 test seeds (from 10001) with 20,000 steps each.

From the command line, which is where the numbers in `RESULTS.md` come from:

```bash
npx tsx scripts/tune.ts                       # tune on seeds 1 to 30 only
npx tsx scripts/build-evolved-pool.ts         # rebuild the evolved fox and rabbit pools
npx tsx scripts/run-experiments.ts            # all experiments on the 50 test seeds
npx tsx scripts/run-experiments.ts --only=D   # one part: A, B, C, D, ciao or repro
```

Browser numbers can differ slightly from the command line, because functions like `Math.atan2` are not exact to the last bit across V8 versions. The details are in [DECISIONS.md](DECISIONS.md), section M12.3.

`scripts/screenshots.ts` takes presentation screenshots of the running dev server and saves them to `docs/screens/`, which is not tracked by git.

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

## Course topics in the code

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
| **Classic Generational GA & Elitism** | `src/sim/world.ts` (`World.runGenerationalEpoch`: initialize, evaluate, select, crossover, mutate, replace, with top-2 elitism) |
| **Co-evolution & CIAO Arms-Race Evaluation** | `src/sim/ciao.ts` (`captureTopArchive`, `runCiaoArena`, `computeCiaoMatrix`) & `src/ui/CiaoHeatmap.tsx` |
| **Diversity & Ecological Telemetry** | `src/sim/metrics.ts` (`computeSpeciesMetrics`, `computeCV`, `linearRegressionSlope`, `computeEcologicalSummary`) |
| **Statistical Hypothesis Testing & Train/Test Discipline** | `src/sim/experiment.ts` (`TUNING_SEEDS`, `EVAL_SEEDS`, `assertTuningSeedsOnly`, `mannWhitneyU`, `fishersExactTest`, `holmBonferroni`) |
| **Live GA Transparency (classroom demo)** | `src/sim/gaEvents.ts` & `src/ui/GaViewPanel.tsx` |
