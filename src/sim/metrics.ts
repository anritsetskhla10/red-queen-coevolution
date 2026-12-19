import { GENE_NAMES, GeneName, SimConfig, Species, getSpeciesConfig } from './config';
import { Animal, BerryBush } from './entities';

export interface GeneSummary {
  mean: number;
  std: number;
}

export interface SpeciesMetrics {
  count: number;
  meanGeneration: number;
  /** Mean normalized standard deviation across all 7 genes: mean(std_g / (max_g - min_g)). */
  diversityIndex: number;
  genes: Record<GeneName, GeneSummary>;
}

export interface MetricsSample {
  tick: number;
  wolfCount: number;
  rabbitCount: number;
  availableBerries: number;
  wolf: SpeciesMetrics;
  rabbit: SpeciesMetrics;
  wolfBirths: number;
  rabbitBirths: number;
  wolfDeaths: number;
  rabbitDeaths: number;
  asexualWolfBirths: number;
  asexualRabbitBirths: number;
}

export interface ExtinctionRecord {
  wolfExtinctionTick: number | null;
  rabbitExtinctionTick: number | null;
}

function createEmptySpeciesMetrics(): SpeciesMetrics {
  const genes = {} as Record<GeneName, GeneSummary>;
  for (const name of GENE_NAMES) {
    genes[name] = { mean: 0, std: 0 };
  }
  return {
    count: 0,
    meanGeneration: 0,
    diversityIndex: 0,
    genes,
  };
}

export function computeSpeciesMetrics(
  animals: readonly Animal[],
  species: Species,
  config: SimConfig,
): SpeciesMetrics {
  const ranges = getSpeciesConfig(config, species).geneRanges;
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
    return createEmptySpeciesMetrics();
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
    diversityIndex: normStdSum / GENE_NAMES.length,
    genes,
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
    'wolfCount',
    'rabbitCount',
    'availableBerries',
    'wolfMeanGen',
    'rabbitMeanGen',
    'wolfDiversity',
    'rabbitDiversity',
    'wolfBirths',
    'rabbitBirths',
    'wolfDeaths',
    'rabbitDeaths',
    'asexualWolfBirths',
    'asexualRabbitBirths',
  ];

  for (const sp of ['wolf', 'rabbit'] as const) {
    for (const gene of GENE_NAMES) {
      headers.push(`${sp}_${gene}_mean`, `${sp}_${gene}_std`);
    }
  }

  const lines: string[] = [headers.join(',')];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const row: (number | string)[] = [
      s.tick,
      s.wolfCount,
      s.rabbitCount,
      s.availableBerries,
      s.wolf.meanGeneration.toFixed(4),
      s.rabbit.meanGeneration.toFixed(4),
      s.wolf.diversityIndex.toFixed(5),
      s.rabbit.diversityIndex.toFixed(5),
      s.wolfBirths,
      s.rabbitBirths,
      s.wolfDeaths,
      s.rabbitDeaths,
      s.asexualWolfBirths,
      s.asexualRabbitBirths,
    ];
    for (const gene of GENE_NAMES) {
      row.push(s.wolf.genes[gene].mean.toFixed(5), s.wolf.genes[gene].std.toFixed(5));
    }
    for (const gene of GENE_NAMES) {
      row.push(s.rabbit.genes[gene].mean.toFixed(5), s.rabbit.genes[gene].std.toFixed(5));
    }
    lines.push(row.join(','));
  }

  return lines.join('\n');
}
