import { GENE_NAMES, GeneName, SimConfig, Species, getSpeciesConfig } from './config';
import { Animal, BerryBush } from './entities';

export interface GeneSummary {
  mean: number;
  std: number;
}

export interface SpeciesMetrics {
  count: number;
  meanGeneration: number;
  /**
   * Mean normalized standard deviation across all 7 genes for EVOLVING species.
   * Null when the species is in 'frozen' mode (to avoid confounding with the uniform initial pool).
   */
  diversityIndex: number | null;
  genes: Record<GeneName, GeneSummary>;
}

export interface MetricsSample {
  tick: number;
  foxCount: number;
  rabbitCount: number;
  availableBerries: number;
  fox: SpeciesMetrics;
  rabbit: SpeciesMetrics;
  foxBirths: number;
  rabbitBirths: number;
  foxDeaths: number;
  rabbitDeaths: number;
  asexualFoxBirths: number;
  asexualRabbitBirths: number;
}

export interface ExtinctionRecord {
  foxExtinctionTick: number | null;
  rabbitExtinctionTick: number | null;
}

export interface EcologicalSummary {
  /** Coefficient of variation (std / mean) over the coexistence window. */
  foxCV: number;
  rabbitCV: number;
  /** Minimum population reached by each species. */
  minFoxCount: number;
  minRabbitCount: number;
  /** Linear regression slope per 1,000 ticks over coexistence window (null if frozen). */
  foxSpeedSlopePer1k: number | null;
  foxVisionSlopePer1k: number | null;
  rabbitSpeedSlopePer1k: number | null;
  rabbitVisionSlopePer1k: number | null;
  /** Final diversity for evolving species only (null if frozen). */
  finalFoxDiversity: number | null;
  finalRabbitDiversity: number | null;
  /** Mean final diversity across evolving species only. */
  finalEvolvingDiversity: number | null;
}

function createEmptySpeciesMetrics(frozen: boolean): SpeciesMetrics {
  const genes = {} as Record<GeneName, GeneSummary>;
  for (const name of GENE_NAMES) {
    genes[name] = { mean: 0, std: 0 };
  }
  return {
    count: 0,
    meanGeneration: 0,
    diversityIndex: frozen ? null : 0,
    genes,
  };
}

export function computeSpeciesMetrics(
  animals: readonly Animal[],
  species: Species,
  config: SimConfig,
): SpeciesMetrics {
  const spCfg = getSpeciesConfig(config, species);
  const frozen = spCfg.evolutionMode === 'frozen';
  const ranges = spCfg.geneRanges;
  let count = 0;
  let genSum = 0;

  const sums = new Float64Array(GENE_NAMES.length);
  const sqSums = new Float64Array(GENE_NAMES.length);

  for (let i = 0; i < animals.length; i++) {
    const a = animals[i];
    if (a.species !== species || a.energy <= 0) continue;
    count++;
    genSum += a.generation;
    const g = a.genome;
    for (let k = 0; k < GENE_NAMES.length; k++) {
      const val = g[GENE_NAMES[k]];
      sums[k] += val;
      sqSums[k] += val * val;
    }
  }

  if (count === 0) {
    return createEmptySpeciesMetrics(frozen);
  }

  const genes = {} as Record<GeneName, GeneSummary>;
  let normStdSum = 0;

  for (let k = 0; k < GENE_NAMES.length; k++) {
    const name = GENE_NAMES[k];
    const mean = sums[k] / count;
    const variance = Math.max(0, sqSums[k] / count - mean * mean);
    const std = Math.sqrt(variance);
    genes[name] = { mean, std };

    const span = ranges[name].max - ranges[name].min;
    if (span > 0) {
      normStdSum += std / span;
    }
  }

  return {
    count,
    meanGeneration: genSum / count,
    diversityIndex: frozen ? null : normStdSum / GENE_NAMES.length,
    genes,
  };
}

/** Computes the coefficient of variation (std / mean) of a non-negative series. */
export function computeCV(values: readonly number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i];
  const mean = sum / n;
  if (mean <= 1e-12) return 0;
  let sqDiff = 0;
  for (let i = 0; i < n; i++) {
    const d = values[i] - mean;
    sqDiff += d * d;
  }
  return Math.sqrt(sqDiff / n) / mean;
}

/** Ordinary least-squares slope dy/dx. Returns 0 if fewer than 2 points or zero x-variance. */
export function linearRegressionSlope(xs: readonly number[], ys: readonly number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  let meanX = 0;
  let meanY = 0;
  for (let i = 0; i < n; i++) {
    meanX += xs[i];
    meanY += ys[i];
  }
  meanX /= n;
  meanY /= n;

  let cov = 0;
  let varX = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    cov += dx * (ys[i] - meanY);
    varX += dx * dx;
  }
  return varX > 1e-12 ? cov / varX : 0;
}

/**
 * Computes coexistence-window oscillation CV, minimum populations, arms-race linear slopes,
 * and corrected evolving-only diversity metrics.
 */
export function computeEcologicalSummary(
  samples: readonly MetricsSample[],
  coexistenceTicks: number,
  minFoxCount: number,
  minRabbitCount: number,
  finalSample: MetricsSample,
  config: SimConfig,
): EcologicalSummary {
  const coexFox: number[] = [];
  const coexRabbit: number[] = [];
  const coexTicks: number[] = [];
  const foxSpeeds: number[] = [];
  const foxVisions: number[] = [];
  const rabbitSpeeds: number[] = [];
  const rabbitVisions: number[] = [];

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.tick > coexistenceTicks) break;
    if (s.foxCount <= 0 || s.rabbitCount <= 0) continue;
    coexTicks.push(s.tick / 1000); // slope expressed per 1,000 ticks
    coexFox.push(s.foxCount);
    coexRabbit.push(s.rabbitCount);
    foxSpeeds.push(s.fox.genes.speed.mean);
    foxVisions.push(s.fox.genes.visionRadius.mean);
    rabbitSpeeds.push(s.rabbit.genes.speed.mean);
    rabbitVisions.push(s.rabbit.genes.visionRadius.mean);
  }

  const foxEvolving = config.fox.evolutionMode === 'evolving';
  const rabbitEvolving = config.rabbit.evolutionMode === 'evolving';

  const finalFoxDiversity = foxEvolving ? finalSample.fox.diversityIndex : null;
  const finalRabbitDiversity = rabbitEvolving ? finalSample.rabbit.diversityIndex : null;

  let finalEvolvingDiversity: number | null = null;
  if (finalFoxDiversity !== null && finalRabbitDiversity !== null) {
    finalEvolvingDiversity = (finalFoxDiversity + finalRabbitDiversity) * 0.5;
  } else if (finalFoxDiversity !== null) {
    finalEvolvingDiversity = finalFoxDiversity;
  } else if (finalRabbitDiversity !== null) {
    finalEvolvingDiversity = finalRabbitDiversity;
  }

  return {
    foxCV: computeCV(coexFox),
    rabbitCV: computeCV(coexRabbit),
    minFoxCount,
    minRabbitCount,
    foxSpeedSlopePer1k: foxEvolving ? linearRegressionSlope(coexTicks, foxSpeeds) : null,
    foxVisionSlopePer1k: foxEvolving ? linearRegressionSlope(coexTicks, foxVisions) : null,
    rabbitSpeedSlopePer1k: rabbitEvolving ? linearRegressionSlope(coexTicks, rabbitSpeeds) : null,
    rabbitVisionSlopePer1k: rabbitEvolving ? linearRegressionSlope(coexTicks, rabbitVisions) : null,
    finalFoxDiversity,
    finalRabbitDiversity,
    finalEvolvingDiversity,
  };
}

export function countAvailableBerries(berries: readonly BerryBush[]): number {
  let available = 0;
  for (let i = 0; i < berries.length; i++) {
    if (berries[i].available) available++;
  }
  return available;
}

export function metricsToCsv(samples: readonly MetricsSample[]): string {
  const headers: string[] = [
    'tick',
    'foxCount',
    'rabbitCount',
    'availableBerries',
    'foxMeanGen',
    'rabbitMeanGen',
    'foxDiversity',
    'rabbitDiversity',
    'foxBirths',
    'rabbitBirths',
    'foxDeaths',
    'rabbitDeaths',
    'asexualFoxBirths',
    'asexualRabbitBirths',
  ];

  for (const sp of ['fox', 'rabbit'] as const) {
    for (const gene of GENE_NAMES) {
      headers.push(`${sp}_${gene}_mean`, `${sp}_${gene}_std`);
    }
  }

  const lines: string[] = [headers.join(',')];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const row: (number | string)[] = [
      s.tick,
      s.foxCount,
      s.rabbitCount,
      s.availableBerries,
      s.fox.meanGeneration.toFixed(4),
      s.rabbit.meanGeneration.toFixed(4),
      s.fox.diversityIndex !== null ? s.fox.diversityIndex.toFixed(5) : 'n/a',
      s.rabbit.diversityIndex !== null ? s.rabbit.diversityIndex.toFixed(5) : 'n/a',
      s.foxBirths,
      s.rabbitBirths,
      s.foxDeaths,
      s.rabbitDeaths,
      s.asexualFoxBirths,
      s.asexualRabbitBirths,
    ];
    for (const gene of GENE_NAMES) {
      row.push(s.fox.genes[gene].mean.toFixed(5), s.fox.genes[gene].std.toFixed(5));
    }
    for (const gene of GENE_NAMES) {
      row.push(s.rabbit.genes[gene].mean.toFixed(5), s.rabbit.genes[gene].std.toFixed(5));
    }
    lines.push(row.join(','));
  }

  return lines.join('\n');
}
