import { SimConfig, Species, cloneConfig } from './config';
import { Animal } from './entities';
import { Genome, cloneGenome } from './genome';
import { linearRegressionSlope } from './metrics';
import { computeFitness } from './operators';
import { World } from './world';

export interface GenomeArchiveSnapshot {
  tick: number;
  genomes: Genome[];
}

export interface CiaoMatrixResult {
  foxTicks: number[];
  rabbitTicks: number[];
  /** scores[k][j] = rabbits caught per fox when fox archive k faces rabbit archive j. */
  scores: number[][];
  minScore: number;
  maxScore: number;
  /**
   * Mean linear slope of catch score across fox archive age (holding rabbit archive fixed).
   * Positive values indicate newer foxes outperform older foxes against the same prey.
   */
  foxProgressSlope: number;
  /**
   * Mean linear slope of catch score across rabbit archive age (holding fox archive fixed).
   * Negative values indicate newer rabbits evade foxes better than older rabbits.
   */
  rabbitDefenseSlope: number;
}

export const CIAO_ARCHIVE_SIZE = 20;
export const CIAO_ARCHIVE_INTERVAL = 1000;
export const CIAO_ARENA_WIDTH = 800;
export const CIAO_ARENA_HEIGHT = 500;
export const CIAO_ARENA_FOXES = 20;
export const CIAO_ARENA_RABBITS = 60;
export const CIAO_ARENA_BERRIES = 80;
export const CIAO_ARENA_TICKS = 1500;

/**
 * Archives the top `topN` genomes of a species ranked by fitness descending,
 * with a deterministic tie-break on entity ID ascending.
 */
export function captureTopArchive(
  animals: readonly Animal[],
  species: Species,
  config: SimConfig,
  tick: number,
  topN = CIAO_ARCHIVE_SIZE,
): GenomeArchiveSnapshot | null {
  const candidates: { animal: Animal; fitness: number }[] = [];
  for (let i = 0; i < animals.length; i++) {
    const a = animals[i];
    if (a.species === species && a.energy > 0) {
      candidates.push({ animal: a, fitness: computeFitness(a, config) });
    }
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (b.fitness !== a.fitness) return b.fitness - a.fitness;
    return a.animal.id - b.animal.id;
  });

  const limit = Math.min(topN, candidates.length);
  const genomes: Genome[] = new Array<Genome>(limit);
  for (let i = 0; i < limit; i++) {
    genomes[i] = cloneGenome(candidates[i].animal.genome);
  }
  return { tick, genomes };
}

function expandArchiveToCount(genomes: readonly Genome[], count: number): Genome[] {
  if (genomes.length === 0) {
    throw new Error('Cannot expand an empty genome archive for CIAO arena');
  }
  const out = new Array<Genome>(count);
  for (let i = 0; i < count; i++) {
    out[i] = cloneGenome(genomes[i % genomes.length]);
  }
  return out;
}

/**
 * Runs a fixed headless CIAO arena bout:
 * 800x500 world, 20 archived foxes vs 60 archived rabbits, 1500 ticks, no reproduction.
 * Returns rabbits caught per fox (predationEvents / 20).
 */
export function runCiaoArena(
  foxArchive: readonly Genome[],
  rabbitArchive: readonly Genome[],
  baseConfig: SimConfig,
  arenaSeed: number,
): number {
  const arenaCfg = cloneConfig(baseConfig);
  arenaCfg.worldWidth = CIAO_ARENA_WIDTH;
  arenaCfg.worldHeight = CIAO_ARENA_HEIGHT;
  arenaCfg.initialFoxes = CIAO_ARENA_FOXES;
  arenaCfg.initialRabbits = CIAO_ARENA_RABBITS;
  arenaCfg.initialBerries = CIAO_ARENA_BERRIES;
  arenaCfg.reproductionEnabled = false;
  arenaCfg.metricsInterval = 0;

  const foxGenomes = expandArchiveToCount(foxArchive, CIAO_ARENA_FOXES);
  const rabbitGenomes = expandArchiveToCount(rabbitArchive, CIAO_ARENA_RABBITS);

  const world = new World(arenaCfg, arenaSeed, {
    fixedInitialGenomes: { fox: foxGenomes, rabbit: rabbitGenomes },
    archiveInterval: 0,
  });

  for (let t = 0; t < CIAO_ARENA_TICKS; t++) {
    world.step();
    const counts = world.getSpeciesCounts();
    if (counts.foxes === 0 || counts.rabbits === 0) break;
  }

  return world.stats.predationEvents / CIAO_ARENA_FOXES;
}

/**
 * Evaluates every fox archive k against every rabbit archive j in deterministic paired CIAO arenas.
 */
export function computeCiaoMatrix(
  foxArchives: readonly GenomeArchiveSnapshot[],
  rabbitArchives: readonly GenomeArchiveSnapshot[],
  baseConfig: SimConfig,
  arenaSeed = 4242,
): CiaoMatrixResult {
  const rows = foxArchives.length;
  const cols = rabbitArchives.length;
  const foxTicks = foxArchives.map((a) => a.tick);
  const rabbitTicks = rabbitArchives.map((a) => a.tick);
  const scores: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));

  let minScore = Infinity;
  let maxScore = -Infinity;

  for (let k = 0; k < rows; k++) {
    for (let j = 0; j < cols; j++) {
      // Fixed arena seed ensures identical initial spatial layout across all (k, j) matchups
      const score = runCiaoArena(
        foxArchives[k].genomes,
        rabbitArchives[j].genomes,
        baseConfig,
        arenaSeed,
      );
      scores[k][j] = score;
      if (score < minScore) minScore = score;
      if (score > maxScore) maxScore = score;
    }
  }

  if (!Number.isFinite(minScore)) minScore = 0;
  if (!Number.isFinite(maxScore)) maxScore = 0;

  // Compute Red Queen directional trend diagnostics
  const foxXs = foxTicks.map((t) => t / 1000);
  const rabbitXs = rabbitTicks.map((t) => t / 1000);

  let foxSlopeSum = 0;
  if (rows >= 2 && cols >= 1) {
    for (let j = 0; j < cols; j++) {
      const colVals = scores.map((row) => row[j]);
      foxSlopeSum += linearRegressionSlope(foxXs, colVals);
    }
  }
  const foxProgressSlope = cols > 0 && rows >= 2 ? foxSlopeSum / cols : 0;

  let rabbitSlopeSum = 0;
  if (cols >= 2 && rows >= 1) {
    for (let k = 0; k < rows; k++) {
      rabbitSlopeSum += linearRegressionSlope(rabbitXs, scores[k]);
    }
  }
  const rabbitDefenseSlope = rows > 0 && cols >= 2 ? rabbitSlopeSum / rows : 0;

  return {
    foxTicks,
    rabbitTicks,
    scores,
    minScore,
    maxScore,
    foxProgressSlope,
    rabbitDefenseSlope,
  };
}
