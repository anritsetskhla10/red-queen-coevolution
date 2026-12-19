import { GENE_NAMES, GeneName, SimConfig, Species, getSpeciesConfig } from './config';
import { SeededRng } from './rng';

export type Genome = Record<GeneName, number>;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function randomGenome(species: Species, rng: SeededRng, config: SimConfig): Genome {
  const ranges = getSpeciesConfig(config, species).geneRanges;
  return {
    speed: rng.range(ranges.speed.min, ranges.speed.max),
    visionRadius: rng.range(ranges.visionRadius.min, ranges.visionRadius.max),
    size: rng.range(ranges.size.min, ranges.size.max),
    fleeWeight: rng.range(ranges.fleeWeight.min, ranges.fleeWeight.max),
    foodWeight: rng.range(ranges.foodWeight.min, ranges.foodWeight.max),
    mateWeight: rng.range(ranges.mateWeight.min, ranges.mateWeight.max),
    wanderWeight: rng.range(ranges.wanderWeight.min, ranges.wanderWeight.max),
  };
}

export function clampGenome(genome: Genome, species: Species, config: SimConfig): Genome {
  const ranges = getSpeciesConfig(config, species).geneRanges;
  return {
    speed: clamp(genome.speed, ranges.speed.min, ranges.speed.max),
    visionRadius: clamp(genome.visionRadius, ranges.visionRadius.min, ranges.visionRadius.max),
    size: clamp(genome.size, ranges.size.min, ranges.size.max),
    fleeWeight: clamp(genome.fleeWeight, ranges.fleeWeight.min, ranges.fleeWeight.max),
    foodWeight: clamp(genome.foodWeight, ranges.foodWeight.min, ranges.foodWeight.max),
    mateWeight: clamp(genome.mateWeight, ranges.mateWeight.min, ranges.mateWeight.max),
    wanderWeight: clamp(genome.wanderWeight, ranges.wanderWeight.min, ranges.wanderWeight.max),
  };
}

export function cloneGenome(genome: Genome): Genome {
  return {
    speed: genome.speed,
    visionRadius: genome.visionRadius,
    size: genome.size,
    fleeWeight: genome.fleeWeight,
    foodWeight: genome.foodWeight,
    mateWeight: genome.mateWeight,
    wanderWeight: genome.wanderWeight,
  };
}

export function normalizeGene(
  gene: GeneName,
  value: number,
  species: Species,
  config: SimConfig,
): number {
  const { min, max } = getSpeciesConfig(config, species).geneRanges[gene];
  const span = max - min;
  if (span <= 0) return 0;
  return clamp((value - min) / span, 0, 1);
}

export function serializeGenome(genome: Genome): string {
  return JSON.stringify(genome);
}

export function deserializeGenome(json: string, species: Species, config: SimConfig): Genome {
  const parsed: unknown = JSON.parse(json);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Invalid serialized genome: expected JSON object');
  }
  const obj = parsed as Record<string, unknown>;
  const raw = {} as Genome;
  for (const name of GENE_NAMES) {
    const value = obj[name];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`Invalid serialized genome: gene "${name}" must be a finite number`);
    }
    raw[name] = value;
  }
  return clampGenome(raw, species, config);
}
