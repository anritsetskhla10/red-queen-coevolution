import { SimConfig, cloneConfig } from './config';
import { World } from './world';

export type ExperimentId = 'experimentA' | 'experimentB';

export interface ExperimentConditionSpec {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  apply: (base: SimConfig) => SimConfig;
}

export interface ExperimentRequest {
  experimentId: ExperimentId;
  baseConfig: SimConfig;
  seedCount: number;
  baseSeed: number;
  tickLimit: number;
  includeConditionA3?: boolean;
}

export interface SeedRunSummary {
  conditionId: string;
  seed: number;
  coexistenceTicks: number;
  anyExtinction: boolean;
  wolfExtinctionTick: number | null;
  rabbitExtinctionTick: number | null;
  finalWolfCount: number;
  finalRabbitCount: number;
  finalWolfDiversity: number;
  finalRabbitDiversity: number;
  finalCombinedDiversity: number;
  ticksExecuted: number;
  /** Sampled population counts aligned to curveTicks. */
  wolfCurve: number[];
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
  runCount: number;
  extinctionRatePct: number;
  wolfExtinctions: number;
  rabbitExtinctions: number;
  coexistence: QuartileSummary;
  coexistenceValues: number[];
  finalDiversity: QuartileSummary;
  finalDiversityValues: number[];
  finalWolfDiversityMedian: number;
  finalRabbitDiversityMedian: number;
  medianWolfCurve: number[];
  medianRabbitCurve: number[];
  runs: SeedRunSummary[];
}

export interface MannWhitneyResult {
  u: number;
  u1: number;
  u2: number;
  z: number;
  pValue: number;
  n1: number;
  n2: number;
}

export interface PairwiseComparison {
  label: string;
  conditionA: string;
  conditionB: string;
  coexistenceTest: MannWhitneyResult;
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

export function buildExperimentConditions(
  experimentId: ExperimentId,
  includeConditionA3 = false,
): ExperimentConditionSpec[] {
  if (experimentId === 'experimentA') {
    const conditions: ExperimentConditionSpec[] = [
      {
        id: 'A1_both_evolving',
        label: 'A1: Both Evolving',
        shortLabel: 'A1 Both',
        color: '#38bdf8',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.wolf.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'evolving';
          return cfg;
        },
      },
      {
        id: 'A2_rabbits_frozen',
        label: 'A2: Wolves Evolving / Rabbits Frozen',
        shortLabel: 'A2 R-Frozen',
        color: '#f97316',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.wolf.evolutionMode = 'evolving';
          cfg.rabbit.evolutionMode = 'frozen';
          return cfg;
        },
      },
    ];
    if (includeConditionA3) {
      conditions.push({
        id: 'A3_wolves_frozen',
        label: 'A3: Rabbits Evolving / Wolves Frozen',
        shortLabel: 'A3 W-Frozen',
        color: '#a78bfa',
        apply: (base) => {
          const cfg = cloneConfig(base);
          cfg.selectionOperator = 'tournament';
          cfg.wolf.evolutionMode = 'frozen';
          cfg.rabbit.evolutionMode = 'evolving';
          return cfg;
        },
      });
    }
    return conditions;
  }

  return [
    {
      id: 'B1_tournament',
      label: 'B1: Tournament (k=3)',
      shortLabel: 'Tournament',
      color: '#38bdf8',
      apply: (base) => {
        const cfg = cloneConfig(base);
        cfg.selectionOperator = 'tournament';
        cfg.wolf.evolutionMode = 'evolving';
        cfg.rabbit.evolutionMode = 'evolving';
        return cfg;
      },
    },
    {
      id: 'B2_roulette',
      label: 'B2: Roulette Wheel',
      shortLabel: 'Roulette',
      color: '#f97316',
      apply: (base) => {
        const cfg = cloneConfig(base);
        cfg.selectionOperator = 'roulette';
        cfg.wolf.evolutionMode = 'evolving';
        cfg.rabbit.evolutionMode = 'evolving';
        return cfg;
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
    return { u: 0, u1: 0, u2: 0, z: 0, pValue: 1, n1, n2 };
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
    // 1-based average rank for tied block [i, j-1]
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
    N > 1
      ? ((n1 * n2) / 12) * (N + 1 - tieCorrectionSum / (N * (N - 1)))
      : 0;

  if (variance <= 1e-12) {
    return { u, u1, u2, z: 0, pValue: 1, n1, n2 };
  }

  const sigma = Math.sqrt(variance);
  const diff = Math.abs(u1 - meanU);
  // Continuity correction of 0.5 when diff > 0
  const z = diff > 0.5 ? (diff - 0.5) / sigma : 0;
  const pValue = Math.min(1, Math.max(0, erfc(z / Math.SQRT2)));

  return { u, u1, u2, z, pValue, n1, n2 };
}

export function buildSeedList(baseSeed: number, count: number): number[] {
  const safeCount = Math.max(1, Math.floor(count));
  const start = Math.max(1, Math.floor(baseSeed));
  return Array.from({ length: safeCount }, (_, idx) => start + idx);
}

/**
 * Runs a single headless simulation up to tickLimit, sampling curve points every `curveStride` ticks.
 * Changing metricsInterval does not touch the PRNG, preserving exact determinism.
 */
export function runSingleConditionSeed(
  conditionId: string,
  config: SimConfig,
  seed: number,
  tickLimit: number,
  curveStride: number,
  shouldCancel?: () => boolean,
): SeedRunSummary | null {
  const runCfg = cloneConfig(config);
  runCfg.metricsInterval = curveStride;

  const world = new World(runCfg, seed);
  let ticksExecuted = 0;

  for (let t = 0; t < tickLimit; t++) {
    if (shouldCancel && (t & 255) === 0 && shouldCancel()) {
      return null;
    }
    world.step();
    ticksExecuted++;

    // If both species are extinct, no further dynamics are possible; remaining curve points are 0
    if (
      world.extinction.wolfExtinctionTick !== null &&
      world.extinction.rabbitExtinctionTick !== null
    ) {
      break;
    }
  }

  const wExt = world.extinction.wolfExtinctionTick;
  const rExt = world.extinction.rabbitExtinctionTick;
  const coexistenceTicks = Math.min(wExt ?? tickLimit, rExt ?? tickLimit);
  const anyExtinction = wExt !== null || rExt !== null;

  const expectedPoints = Math.floor(tickLimit / curveStride) + 1;
  const wolfCurve = new Array<number>(expectedPoints).fill(0);
  const rabbitCurve = new Array<number>(expectedPoints).fill(0);

  for (let i = 0; i < world.metrics.length && i < expectedPoints; i++) {
    wolfCurve[i] = world.metrics[i].wolfCount;
    rabbitCurve[i] = world.metrics[i].rabbitCount;
  }

  // Final diversity sampled at end of run (live species metrics; 0 if extinct)
  const finalSample = world.recordMetricsSample();
  const live = world.getSpeciesCounts();
  const finalWolfDiv = finalSample.wolf.diversityIndex;
  const finalRabbitDiv = finalSample.rabbit.diversityIndex;

  return {
    conditionId,
    seed,
    coexistenceTicks,
    anyExtinction,
    wolfExtinctionTick: wExt,
    rabbitExtinctionTick: rExt,
    finalWolfCount: live.wolves,
    finalRabbitCount: live.rabbits,
    finalWolfDiversity: finalWolfDiv,
    finalRabbitDiversity: finalRabbitDiv,
    finalCombinedDiversity: (finalWolfDiv + finalRabbitDiv) * 0.5,
    ticksExecuted,
    wolfCurve,
    rabbitCurve,
  };
}

export function aggregateCondition(
  spec: ExperimentConditionSpec,
  runs: SeedRunSummary[],
  curveLength: number,
): ConditionAggregate {
  const runCount = runs.length;
  const extCount = runs.filter((r) => r.anyExtinction).length;
  const wolfExtinctions = runs.filter((r) => r.wolfExtinctionTick !== null).length;
  const rabbitExtinctions = runs.filter((r) => r.rabbitExtinctionTick !== null).length;

  const coexValues = runs.map((r) => r.coexistenceTicks);
  const divValues = runs.map((r) => r.finalCombinedDiversity);
  const wDivValues = runs.map((r) => r.finalWolfDiversity);
  const rDivValues = runs.map((r) => r.finalRabbitDiversity);

  const medianWolfCurve = new Array<number>(curveLength);
  const medianRabbitCurve = new Array<number>(curveLength);
  const bufW = new Array<number>(runCount);
  const bufR = new Array<number>(runCount);

  for (let i = 0; i < curveLength; i++) {
    for (let j = 0; j < runCount; j++) {
      bufW[j] = runs[j].wolfCurve[i] ?? 0;
      bufR[j] = runs[j].rabbitCurve[i] ?? 0;
    }
    bufW.sort((a, b) => a - b);
    bufR.sort((a, b) => a - b);
    medianWolfCurve[i] = quantileSorted(bufW, 0.5);
    medianRabbitCurve[i] = quantileSorted(bufR, 0.5);
  }

  return {
    id: spec.id,
    label: spec.label,
    shortLabel: spec.shortLabel,
    color: spec.color,
    runCount,
    extinctionRatePct: runCount > 0 ? (extCount / runCount) * 100 : 0,
    wolfExtinctions,
    rabbitExtinctions,
    coexistence: computeQuartiles(coexValues),
    coexistenceValues: coexValues,
    finalDiversity: computeQuartiles(divValues),
    finalDiversityValues: divValues,
    finalWolfDiversityMedian: computeQuartiles(wDivValues).median,
    finalRabbitDiversityMedian: computeQuartiles(rDivValues).median,
    medianWolfCurve,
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
  const conditions = buildExperimentConditions(
    request.experimentId,
    Boolean(request.includeConditionA3),
  );
  const seeds = buildSeedList(request.baseSeed, request.seedCount);
  const tickLimit = Math.max(100, Math.floor(request.tickLimit));
  const curveStride = Math.max(10, Math.round(tickLimit / 200));
  const curveLength = Math.floor(tickLimit / curveStride) + 1;
  const curveTicks = Array.from({ length: curveLength }, (_, i) => i * curveStride);

  const totalRuns = conditions.length * seeds.length;
  let completedRuns = 0;
  let totalTicksExecuted = 0;

  const aggregates: ConditionAggregate[] = [];

  for (const cond of conditions) {
    const condConfig = cond.apply(request.baseConfig);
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

    aggregates.push(aggregateCondition(cond, condRuns, curveLength));
  }

  // Pairwise Mann-Whitney U comparisons against Condition 0 (baseline)
  const comparisons: PairwiseComparison[] = [];
  for (let i = 1; i < aggregates.length; i++) {
    const base = aggregates[0];
    const other = aggregates[i];
    comparisons.push({
      label: `${base.shortLabel} vs ${other.shortLabel}`,
      conditionA: base.id,
      conditionB: other.id,
      coexistenceTest: mannWhitneyU(base.coexistenceValues, other.coexistenceValues),
      diversityTest: mannWhitneyU(base.finalDiversityValues, other.finalDiversityValues),
    });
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
    'wolfExtinctionTick',
    'rabbitExtinctionTick',
    'finalWolfCount',
    'finalRabbitCount',
    'finalWolfDiversity',
    'finalRabbitDiversity',
    'finalCombinedDiversity',
  ];
  const lines = [headers.join(',')];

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
          run.wolfExtinctionTick ?? '',
          run.rabbitExtinctionTick ?? '',
          run.finalWolfCount,
          run.finalRabbitCount,
          run.finalWolfDiversity.toFixed(5),
          run.finalRabbitDiversity.toFixed(5),
          run.finalCombinedDiversity.toFixed(5),
        ].join(','),
      );
    }
  }

  return lines.join('\n');
}
