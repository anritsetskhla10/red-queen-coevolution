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
