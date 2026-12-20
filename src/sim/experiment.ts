import { SimConfig, cloneConfig } from './config';
import evolvedFoxPoolData from './data/evolvedFoxPool.json';
import evolvedRabbitPoolData from './data/evolvedRabbitPool.json';
import { Genome } from './genome';
import { computeEcologicalSummary } from './metrics';
import { World, WorldOptions } from './world';

/** Fixed tuning seed split (1..30). May be used for parameter calibration and pre-evolved pools. */
export const TUNING_SEEDS: readonly number[] = Array.from({ length: 30 }, (_, i) => i + 1);

/** Held-out evaluation seed split (10001..10050, n = 50). NEVER use for parameter tuning. */
export const EVAL_SEEDS: readonly number[] = Array.from({ length: 50 }, (_, i) => 10001 + i);

const EVAL_SEED_SET: ReadonlySet<number> = new Set(EVAL_SEEDS);

export const EVOLVED_FOX_POOL: readonly Genome[] = evolvedFoxPoolData.genomes as Genome[];
export const EVOLVED_RABBIT_POOL: readonly Genome[] = evolvedRabbitPoolData.genomes as Genome[];

/**
 * Throws an error if any evaluation seed is passed into a tuning workflow.
 * Prevents train/test leakage during parameter calibration.
 */
export function assertTuningSeedsOnly(seeds: readonly number[]): void {
  for (const seed of seeds) {
    if (EVAL_SEED_SET.has(seed)) {
      throw new Error(
        `Seed ${seed} belongs to held-out EVAL_SEEDS (10001..10050) and is forbidden in tuning scripts.`,
      );
    }
  }
}

export type ExperimentId = 'experimentA' | 'experimentB' | 'experimentC' | 'experimentD';

export interface ExperimentConditionSpec {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  /** Optional tournament k metadata for Experiment B selection-pressure gradient chart. */
  tournamentK?: number;
  isRoulette?: boolean;
  apply: (base: SimConfig) => { config: SimConfig; worldOptions?: WorldOptions };
}

export interface ExperimentRequest {
  experimentId: ExperimentId;
  baseConfig: SimConfig;
  seedCount: number;
  baseSeed: number;
  tickLimit: number;
  /** Optional explicit seed list overriding baseSeed + seedCount. */
  seeds?: readonly number[];
}

export interface SeedRunSummary {
  conditionId: string;
  seed: number;
  coexistenceTicks: number;
  anyExtinction: boolean;
  foxExtinctionTick: number | null;
  rabbitExtinctionTick: number | null;
  finalFoxCount: number;
  finalRabbitCount: number;
  minFoxCount: number;
  minRabbitCount: number;
  foxCV: number;
  rabbitCV: number;
  foxSpeedSlopePer1k: number | null;
  foxVisionSlopePer1k: number | null;
  rabbitSpeedSlopePer1k: number | null;
  rabbitVisionSlopePer1k: number | null;
  finalFoxDiversity: number | null;
  finalRabbitDiversity: number | null;
  finalEvolvingDiversity: number | null;
  ticksExecuted: number;
  foxCurve: number[];
  rabbitCurve: number[];
}

export interface QuartileSummary {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  iqr: number;
}

export interface ConditionAggregate {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  tournamentK?: number;
  isRoulette?: boolean;
  foxEvolving: boolean;
  rabbitEvolving: boolean;
  runCount: number;
  extinctionCount: number;
  extinctionRatePct: number;
  foxExtinctions: number;
  rabbitExtinctions: number;
  coexistence: QuartileSummary;
  coexistenceValues: number[];
  foxCV: QuartileSummary;
  foxCVValues: number[];
  rabbitCV: QuartileSummary;
  rabbitCVValues: number[];
  minFox: QuartileSummary;
  minFoxValues: number[];
  minRabbit: QuartileSummary;
  minRabbitValues: number[];
  finalDiversity: QuartileSummary | null;
  finalDiversityValues: number[];
  finalFoxDiversityMedian: number | null;
  finalRabbitDiversityMedian: number | null;
  foxSpeedSlopeMedian: number | null;
  foxVisionSlopeMedian: number | null;
  rabbitSpeedSlopeMedian: number | null;
  rabbitVisionSlopeMedian: number | null;
  medianFoxCurve: number[];
  medianRabbitCurve: number[];
  runs: SeedRunSummary[];
}

export interface MannWhitneyResult {
  u: number;
  u1: number;
  u2: number;
  z: number;
  pValue: number;
  pAdjusted: number;
  n1: number;
  n2: number;
}

export interface FisherExactResult {
  a: number;
  b: number;
  c: number;
  d: number;
  oddsRatio: number;
  pValue: number;
  pAdjusted: number;
}

export interface PairwiseComparison {
  label: string;
  conditionA: string;
  conditionB: string;
  extinctionFisher: FisherExactResult;
  coexistenceTest: MannWhitneyResult;
  foxCVTest: MannWhitneyResult;
  rabbitCVTest: MannWhitneyResult;
  minFoxTest: MannWhitneyResult;
  minRabbitTest: MannWhitneyResult;
  diversityTest: MannWhitneyResult;
}

export interface ExperimentResults {
  experimentId: ExperimentId;
  seeds: number[];
  tickLimit: number;
  curveTicks: number[];
  conditions: ConditionAggregate[];
  comparisons: PairwiseComparison[];
  totalTicksExecuted: number;
  elapsedMs: number;
}

export interface ExperimentProgress {
  completedRuns: number;
  totalRuns: number;
  currentCondition: string;
  currentSeed: number;
  totalTicksExecuted: number;
  ticksPerSec: number;
}

export function buildExperimentConditions(experimentId: ExperimentId): ExperimentConditionSpec[] {
  if (experimentId === 'experimentA') {
    return [
      {
        id: 'A1_both_evolving',
        label: 'A1: Both Evolving',
        shortLabel: 'A1 Both',
        color: '#38bdf8',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
      {
        id: 'A2_rabbits_frozen',
        label: 'A2: Foxes Evolving / Rabbits Frozen (Random)',
        shortLabel: 'A2 R-Rand',
        color: '#f97316',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'frozen';
          return { config: cfg };
        },
      },
      {
        id: 'A3_foxes_frozen',
        label: 'A3: Rabbits Evolving / Foxes Frozen (Random)',
        shortLabel: 'A3 F-Rand',
        color: '#a78bfa',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'frozen';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
      {
        id: 'A4_evolved_foxes_frozen',
        label: 'A4: Rabbits Evolving / Foxes Frozen (Pre-evolved)',
        shortLabel: 'A4 F-Evol',
        color: '#f43f5e',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'frozen';
          cfg.rabbit.evolutionMode = 'evolving';
          return {
            config: cfg,
            worldOptions: { customFrozenPools: { fox: EVOLVED_FOX_POOL } },
          };
        },
      },
      {
        id: 'A5_evolved_rabbits_frozen',
        label: 'A5: Foxes Evolving / Rabbits Frozen (Pre-evolved)',
        shortLabel: 'A5 R-Evol',
        color: '#22c55e',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'frozen';
          return {
            config: cfg,
            worldOptions: { customFrozenPools: { rabbit: EVOLVED_RABBIT_POOL } },
          };
        },
      },
    ];
  }

  if (experimentId === 'experimentB') {
    return [
      {
        id: 'B1_tournament_k3',
        label: 'B1: Tournament (k = 3)',
        shortLabel: 'Tourn k=3',
        color: '#38bdf8',
        tournamentK: 3,
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
      {
        id: 'B2_roulette',
        label: 'B2: Roulette Wheel',
        shortLabel: 'Roulette',
        color: '#f97316',
        isRoulette: true,
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'roulette';
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
      {
        id: 'B3_tournament_k2',
        label: 'B3: Tournament (k = 2)',
        shortLabel: 'Tourn k=2',
        color: '#22c55e',
        tournamentK: 2,
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 2;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
      {
        id: 'B4_tournament_k5',
        label: 'B4: Tournament (k = 5)',
        shortLabel: 'Tourn k=5',
        color: '#a78bfa',
        tournamentK: 5,
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 5;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
    ];
  }

  if (experimentId === 'experimentC') {
    // Experiment C: Steady-state vs Generational (n = 50, tournament k = 3)
    return [
      {
        id: 'C1_steady_state',
        label: 'C1: Steady-State GA',
        shortLabel: 'Steady-State',
        color: '#38bdf8',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.gaMode = 'steadyState';
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
      {
        id: 'C2_generational',
        label: 'C2: Generational GA (1500-tick epochs, elitism=2)',
        shortLabel: 'Generational',
        color: '#f97316',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.gaMode = 'generational';
          cfg.epochTicks = 1500;
          cfg.elitismCount = 2;
          cfg.selectionOperator = 'tournament';
          cfg.tournamentSize = 3;
          cfg.fox.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return { config: cfg };
        },
      },
    ];
  }

  // Experiment D: Tournament (k = 3) vs Roulette in GENERATIONAL mode (whole-population selection)
  return [
    {
      id: 'D1_gen_tournament_k3',
      label: 'D1: Generational Tournament (k = 3)',
      shortLabel: 'Gen Tourn k=3',
      color: '#38bdf8',
      tournamentK: 3,
      apply: (base) => {
        const cfg = cloneConfig(base);
        cfg.gaMode = 'generational';
        cfg.epochTicks = 1500;
        cfg.elitismCount = 2;
        cfg.selectionOperator = 'tournament';
        cfg.tournamentSize = 3;
        cfg.fox.evolutionMode = 'evolving';
        cfg.rabbit.evolutionMode = 'evolving';
        return { config: cfg };
      },
    },
    {
      id: 'D2_gen_roulette',
      label: 'D2: Generational Roulette Wheel',
      shortLabel: 'Gen Roulette',
      color: '#f97316',
      isRoulette: true,
      apply: (base) => {
        const cfg = cloneConfig(base);
        cfg.gaMode = 'generational';
        cfg.epochTicks = 1500;
        cfg.elitismCount = 2;
        cfg.selectionOperator = 'roulette';
        cfg.fox.evolutionMode = 'evolving';
        cfg.rabbit.evolutionMode = 'evolving';
        return { config: cfg };
      },
    },
  ];
}

/** Linear interpolation quantile (R type 7) on a pre-sorted ascending numeric array. */
export function quantileSorted(sorted: readonly number[], q: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return sorted[0];
  const pos = q * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

export function computeQuartiles(values: readonly number[]): QuartileSummary {
  if (values.length === 0) {
    return { min: 0, q1: 0, median: 0, q3: 0, max: 0, iqr: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantileSorted(sorted, 0.25);
  const med = quantileSorted(sorted, 0.5);
  const q3 = quantileSorted(sorted, 0.75);
  return {
    min: sorted[0],
    q1,
    median: med,
    q3,
    max: sorted[sorted.length - 1],
    iqr: q3 - q1,
  };
}

/** Complementary error function approximation (Abramowitz & Stegun 7.1.26, max err < 1.5e-7). */
function erfc(x: number): number {
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.5 * absX);
  const tau =
    t *
    Math.exp(
      -absX * absX -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? tau : 2 - tau;
}

/**
 * Two-sided Mann-Whitney U test with average ranks for ties, tie-corrected variance,
 * and continuity-corrected normal approximation for the p-value.
 */
export function mannWhitneyU(
  sampleA: readonly number[],
  sampleB: readonly number[],
): MannWhitneyResult {
  const n1 = sampleA.length;
  const n2 = sampleB.length;
  if (n1 === 0 || n2 === 0) {
    return { u: 0, u1: 0, u2: 0, z: 0, pValue: 1, pAdjusted: 1, n1, n2 };
  }

  const combined: { value: number; group: 0 | 1 }[] = [];
  for (let i = 0; i < n1; i++) combined.push({ value: sampleA[i], group: 0 });
  for (let i = 0; i < n2; i++) combined.push({ value: sampleB[i], group: 1 });
  combined.sort((a, b) => a.value - b.value);

  const N = n1 + n2;
  let rankSumA = 0;
  let tieCorrectionSum = 0;

  let i = 0;
  while (i < N) {
    let j = i + 1;
    while (j < N && combined[j].value === combined[i].value) {
      j++;
    }
    const tieCount = j - i;
    const avgRank = (i + 1 + j) * 0.5;
    for (let k = i; k < j; k++) {
      if (combined[k].group === 0) {
        rankSumA += avgRank;
      }
    }
    if (tieCount > 1) {
      tieCorrectionSum += tieCount * tieCount * tieCount - tieCount;
    }
    i = j;
  }

  const u1 = rankSumA - (n1 * (n1 + 1)) * 0.5;
  const u2 = n1 * n2 - u1;
  const u = Math.min(u1, u2);
  const meanU = (n1 * n2) * 0.5;

  const variance =
    N > 1 ? ((n1 * n2) / 12) * (N + 1 - tieCorrectionSum / (N * (N - 1))) : 0;

  if (variance <= 1e-12) {
    return { u, u1, u2, z: 0, pValue: 1, pAdjusted: 1, n1, n2 };
  }

  const sigma = Math.sqrt(variance);
  const diff = Math.abs(u1 - meanU);
  const z = diff > 0.5 ? (diff - 0.5) / sigma : 0;
  const pValue = Math.min(1, Math.max(0, erfc(z / Math.SQRT2)));

  return { u, u1, u2, z, pValue, pAdjusted: pValue, n1, n2 };
}

const logFactCache: number[] = [0, 0];

function logFactorial(n: number): number {
  for (let i = logFactCache.length; i <= n; i++) {
    logFactCache[i] = logFactCache[i - 1] + Math.log(i);
  }
  return logFactCache[n];
}

function logChoose(n: number, k: number): number {
  if (k < 0 || k > n) return -Infinity;
  return logFactorial(n) - logFactorial(k) - logFactorial(n - k);
}

/**
 * Exact two-sided Fisher's exact test for a 2x2 contingency table:
 * [[a, b], [c, d]] where rows are two conditions and columns are [extinct, survived].
 */
export function fishersExactTest(a: number, b: number, c: number, d: number): FisherExactResult {
  const r1 = a + b;
  const r2 = c + d;
  const c1 = a + c;
  const N = r1 + r2;

  if (N === 0 || r1 === 0 || r2 === 0) {
    return { a, b, c, d, oddsRatio: 1, pValue: 1, pAdjusted: 1 };
  }

  const denom = logChoose(N, c1);
  const probOf = (k: number) => Math.exp(logChoose(r1, k) + logChoose(r2, c1 - k) - denom);
  const pObs = probOf(a);

  const minK = Math.max(0, c1 - r2);
  const maxK = Math.min(r1, c1);
  let pSum = 0;
  for (let k = minK; k <= maxK; k++) {
    const pk = probOf(k);
    if (pk <= pObs + 1e-12) {
      pSum += pk;
    }
  }

  const pValue = Math.min(1, Math.max(0, pSum));
  const oddsRatio = b * c === 0 ? (a * d === 0 ? 1 : Infinity) : (a * d) / (b * c);

  return { a, b, c, d, oddsRatio, pValue, pAdjusted: pValue };
}

/**
 * Holm-Bonferroni step-down multiple-testing correction.
 * Returns adjusted p-values in the original input order.
 */
export function holmBonferroni(rawPValues: readonly number[]): number[] {
  const m = rawPValues.length;
  if (m === 0) return [];
  const indexed = rawPValues.map((p, idx) => ({ p, idx })).sort((a, b) => a.p - b.p);
  const adjusted = new Array<number>(m);

  let runningMax = 0;
  for (let i = 0; i < m; i++) {
    const candidate = Math.min(1, indexed[i].p * (m - i));
    runningMax = Math.max(runningMax, candidate);
    adjusted[indexed[i].idx] = runningMax;
  }
  return adjusted;
}

export function buildSeedList(baseSeed: number, count: number): number[] {
  const safeCount = Math.max(1, Math.floor(count));
  const start = Math.max(1, Math.floor(baseSeed));
  return Array.from({ length: safeCount }, (_, idx) => start + idx);
}

/**
 * Runs a single headless simulation up to tickLimit, sampling curve points every `curveStride` ticks.
 */
export function runSingleConditionSeed(
  conditionId: string,
  config: SimConfig,
  seed: number,
  tickLimit: number,
  curveStride: number,
  worldOptions?: WorldOptions,
  shouldCancel?: () => boolean,
): SeedRunSummary | null {
  const runCfg = cloneConfig(config);
  runCfg.metricsInterval = curveStride;

  const world = new World(runCfg, seed, {
    ...worldOptions,
    archiveInterval: 0,
  });
  let ticksExecuted = 0;

  for (let t = 0; t < tickLimit; t++) {
    if (shouldCancel && (t & 255) === 0 && shouldCancel()) {
      return null;
    }
    world.step();
    ticksExecuted++;

    if (
      world.extinction.foxExtinctionTick !== null &&
      world.extinction.rabbitExtinctionTick !== null
    ) {
      break;
    }
  }

  const fExt = world.extinction.foxExtinctionTick;
  const rExt = world.extinction.rabbitExtinctionTick;
  const coexistenceTicks = Math.min(fExt ?? tickLimit, rExt ?? tickLimit);
  const anyExtinction = fExt !== null || rExt !== null;

  const expectedPoints = Math.floor(tickLimit / curveStride) + 1;
  const foxCurve = new Array<number>(expectedPoints).fill(0);
  const rabbitCurve = new Array<number>(expectedPoints).fill(0);

  for (let i = 0; i < world.metrics.length && i < expectedPoints; i++) {
    foxCurve[i] = world.metrics[i].foxCount;
    rabbitCurve[i] = world.metrics[i].rabbitCount;
  }

  const finalSample = world.recordMetricsSample();
  const live = world.getSpeciesCounts();
  const eco = computeEcologicalSummary(
    world.metrics,
    coexistenceTicks,
    world.minFoxCount,
    world.minRabbitCount,
    finalSample,
    runCfg,
  );

  return {
    conditionId,
    seed,
    coexistenceTicks,
    anyExtinction,
    foxExtinctionTick: fExt,
    rabbitExtinctionTick: rExt,
    finalFoxCount: live.foxes,
    finalRabbitCount: live.rabbits,
    minFoxCount: eco.minFoxCount,
    minRabbitCount: eco.minRabbitCount,
    foxCV: eco.foxCV,
    rabbitCV: eco.rabbitCV,
    foxSpeedSlopePer1k: eco.foxSpeedSlopePer1k,
    foxVisionSlopePer1k: eco.foxVisionSlopePer1k,
    rabbitSpeedSlopePer1k: eco.rabbitSpeedSlopePer1k,
    rabbitVisionSlopePer1k: eco.rabbitVisionSlopePer1k,
    finalFoxDiversity: eco.finalFoxDiversity,
    finalRabbitDiversity: eco.finalRabbitDiversity,
    finalEvolvingDiversity: eco.finalEvolvingDiversity,
    ticksExecuted,
    foxCurve,
    rabbitCurve,
  };
}

function medianOrNull(values: readonly (number | null)[]): number | null {
  const nums: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v !== null) nums.push(v);
  }
  if (nums.length === 0) return null;
  return computeQuartiles(nums).median;
}

export function aggregateCondition(
  spec: ExperimentConditionSpec,
  appliedConfig: SimConfig,
  runs: SeedRunSummary[],
  curveLength: number,
): ConditionAggregate {
  const runCount = runs.length;
  const extinctionCount = runs.filter((r) => r.anyExtinction).length;
  const foxExtinctions = runs.filter((r) => r.foxExtinctionTick !== null).length;
  const rabbitExtinctions = runs.filter((r) => r.rabbitExtinctionTick !== null).length;

  const coexValues = runs.map((r) => r.coexistenceTicks);
  const foxCVValues = runs.map((r) => r.foxCV);
  const rabbitCVValues = runs.map((r) => r.rabbitCV);
  const minFoxValues = runs.map((r) => r.minFoxCount);
  const minRabbitValues = runs.map((r) => r.minRabbitCount);

  const divValues: number[] = [];
  for (const r of runs) {
    if (r.finalEvolvingDiversity !== null) divValues.push(r.finalEvolvingDiversity);
  }

  const medianFoxCurve = new Array<number>(curveLength);
  const medianRabbitCurve = new Array<number>(curveLength);
  const bufF = new Array<number>(runCount);
  const bufR = new Array<number>(runCount);

  for (let i = 0; i < curveLength; i++) {
    for (let j = 0; j < runCount; j++) {
      bufF[j] = runs[j].foxCurve[i] ?? 0;
      bufR[j] = runs[j].rabbitCurve[i] ?? 0;
    }
    bufF.sort((a, b) => a - b);
    bufR.sort((a, b) => a - b);
    medianFoxCurve[i] = quantileSorted(bufF, 0.5);
    medianRabbitCurve[i] = quantileSorted(bufR, 0.5);
  }

  return {
    id: spec.id,
    label: spec.label,
    shortLabel: spec.shortLabel,
    color: spec.color,
    tournamentK: spec.tournamentK,
    isRoulette: spec.isRoulette,
    foxEvolving: appliedConfig.fox.evolutionMode === 'evolving',
    rabbitEvolving: appliedConfig.rabbit.evolutionMode === 'evolving',
    runCount,
    extinctionCount,
    extinctionRatePct: runCount > 0 ? (extinctionCount / runCount) * 100 : 0,
    foxExtinctions,
    rabbitExtinctions,
    coexistence: computeQuartiles(coexValues),
    coexistenceValues: coexValues,
    foxCV: computeQuartiles(foxCVValues),
    foxCVValues,
    rabbitCV: computeQuartiles(rabbitCVValues),
    rabbitCVValues,
    minFox: computeQuartiles(minFoxValues),
    minFoxValues,
    minRabbit: computeQuartiles(minRabbitValues),
    minRabbitValues,
    finalDiversity: divValues.length > 0 ? computeQuartiles(divValues) : null,
    finalDiversityValues: divValues,
    finalFoxDiversityMedian: medianOrNull(runs.map((r) => r.finalFoxDiversity)),
    finalRabbitDiversityMedian: medianOrNull(runs.map((r) => r.finalRabbitDiversity)),
    foxSpeedSlopeMedian: medianOrNull(runs.map((r) => r.foxSpeedSlopePer1k)),
    foxVisionSlopeMedian: medianOrNull(runs.map((r) => r.foxVisionSlopePer1k)),
    rabbitSpeedSlopeMedian: medianOrNull(runs.map((r) => r.rabbitSpeedSlopePer1k)),
    rabbitVisionSlopeMedian: medianOrNull(runs.map((r) => r.rabbitVisionSlopePer1k)),
    medianFoxCurve,
    medianRabbitCurve,
    runs,
  };
}

export function runExperimentBatch(
  request: ExperimentRequest,
  onProgress?: (progress: ExperimentProgress) => void,
  shouldCancel?: () => boolean,
): ExperimentResults | null {
  const t0 = performance.now();
  const conditions = buildExperimentConditions(request.experimentId);
  const seeds = request.seeds
    ? [...request.seeds]
    : buildSeedList(request.baseSeed, request.seedCount);
  const tickLimit = Math.max(100, Math.floor(request.tickLimit));
  const curveStride = Math.max(10, Math.round(tickLimit / 200));
  const curveLength = Math.floor(tickLimit / curveStride) + 1;
  const curveTicks = Array.from({ length: curveLength }, (_, i) => i * curveStride);

  const totalRuns = conditions.length * seeds.length;
  let completedRuns = 0;
  let totalTicksExecuted = 0;

  const aggregates: ConditionAggregate[] = [];

  for (const cond of conditions) {
    const { config: condConfig, worldOptions } = cond.apply(request.baseConfig);
    const condRuns: SeedRunSummary[] = [];

    for (const seed of seeds) {
      if (shouldCancel && shouldCancel()) {
        return null;
      }

      const summary = runSingleConditionSeed(
        cond.id,
        condConfig,
        seed,
        tickLimit,
        curveStride,
        worldOptions,
        shouldCancel,
      );
      if (summary === null) {
        return null;
      }

      condRuns.push(summary);
      completedRuns++;
      totalTicksExecuted += summary.ticksExecuted;

      if (onProgress) {
        const elapsedSec = Math.max(0.001, (performance.now() - t0) / 1000);
        onProgress({
          completedRuns,
          totalRuns,
          currentCondition: cond.shortLabel,
          currentSeed: seed,
          totalTicksExecuted,
          ticksPerSec: totalTicksExecuted / elapsedSec,
        });
      }
    }

    aggregates.push(aggregateCondition(cond, condConfig, condRuns, curveLength));
  }

  // Pairwise statistical tests against Condition 0 (baseline) with Holm-Bonferroni correction
  const comparisons: PairwiseComparison[] = [];
  const base = aggregates[0];
  for (let i = 1; i < aggregates.length; i++) {
    const other = aggregates[i];
    comparisons.push({
      label: `${base.shortLabel} vs ${other.shortLabel}`,
      conditionA: base.id,
      conditionB: other.id,
      extinctionFisher: fishersExactTest(
        base.extinctionCount,
        base.runCount - base.extinctionCount,
        other.extinctionCount,
        other.runCount - other.extinctionCount,
      ),
      coexistenceTest: mannWhitneyU(base.coexistenceValues, other.coexistenceValues),
      foxCVTest: mannWhitneyU(base.foxCVValues, other.foxCVValues),
      rabbitCVTest: mannWhitneyU(base.rabbitCVValues, other.rabbitCVValues),
      minFoxTest: mannWhitneyU(base.minFoxValues, other.minFoxValues),
      minRabbitTest: mannWhitneyU(base.minRabbitValues, other.minRabbitValues),
      diversityTest: mannWhitneyU(base.finalDiversityValues, other.finalDiversityValues),
    });
  }

  if (comparisons.length > 0) {
    const adjExt = holmBonferroni(comparisons.map((c) => c.extinctionFisher.pValue));
    const adjCoex = holmBonferroni(comparisons.map((c) => c.coexistenceTest.pValue));
    const adjFoxCV = holmBonferroni(comparisons.map((c) => c.foxCVTest.pValue));
    const adjRabCV = holmBonferroni(comparisons.map((c) => c.rabbitCVTest.pValue));
    const adjMinF = holmBonferroni(comparisons.map((c) => c.minFoxTest.pValue));
    const adjMinR = holmBonferroni(comparisons.map((c) => c.minRabbitTest.pValue));
    const adjDiv = holmBonferroni(comparisons.map((c) => c.diversityTest.pValue));

    for (let i = 0; i < comparisons.length; i++) {
      comparisons[i].extinctionFisher.pAdjusted = adjExt[i];
      comparisons[i].coexistenceTest.pAdjusted = adjCoex[i];
      comparisons[i].foxCVTest.pAdjusted = adjFoxCV[i];
      comparisons[i].rabbitCVTest.pAdjusted = adjRabCV[i];
      comparisons[i].minFoxTest.pAdjusted = adjMinF[i];
      comparisons[i].minRabbitTest.pAdjusted = adjMinR[i];
      comparisons[i].diversityTest.pAdjusted = adjDiv[i];
    }
  }

  return {
    experimentId: request.experimentId,
    seeds,
    tickLimit,
    curveTicks,
    conditions: aggregates,
    comparisons,
    totalTicksExecuted,
    elapsedMs: performance.now() - t0,
  };
}

export function experimentResultsToCsv(results: ExperimentResults): string {
  const headers = [
    'experimentId',
    'conditionId',
    'conditionLabel',
    'seed',
    'coexistenceTicks',
    'anyExtinction',
    'foxExtinctionTick',
    'rabbitExtinctionTick',
    'finalFoxCount',
    'finalRabbitCount',
    'minFoxCount',
    'minRabbitCount',
    'foxCV',
    'rabbitCV',
    'foxSpeedSlopePer1k',
    'foxVisionSlopePer1k',
    'rabbitSpeedSlopePer1k',
    'rabbitVisionSlopePer1k',
    'finalFoxDiversity',
    'finalRabbitDiversity',
    'finalEvolvingDiversity',
  ];
  const lines = [headers.join(',')];

  const fmtOpt = (v: number | null, d = 5) => (v === null ? 'n/a' : v.toFixed(d));

  for (const cond of results.conditions) {
    for (const run of cond.runs) {
      lines.push(
        [
          results.experimentId,
          cond.id,
          `"${cond.label}"`,
          run.seed,
          run.coexistenceTicks,
          run.anyExtinction ? 1 : 0,
          run.foxExtinctionTick ?? '',
          run.rabbitExtinctionTick ?? '',
          run.finalFoxCount,
          run.finalRabbitCount,
          run.minFoxCount,
          run.minRabbitCount,
          run.foxCV.toFixed(5),
          run.rabbitCV.toFixed(5),
          fmtOpt(run.foxSpeedSlopePer1k),
          fmtOpt(run.foxVisionSlopePer1k),
          fmtOpt(run.rabbitSpeedSlopePer1k),
          fmtOpt(run.rabbitVisionSlopePer1k),
          fmtOpt(run.finalFoxDiversity),
          fmtOpt(run.finalRabbitDiversity),
          fmtOpt(run.finalEvolvingDiversity),
        ].join(','),
      );
    }
  }

  return lines.join('\n');
}
