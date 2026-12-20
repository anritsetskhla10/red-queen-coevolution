import { GENE_NAMES, GeneName, SimConfig, Species, getSpeciesConfig } from './config';
import { Animal } from './entities';
import { Genome, clamp, cloneGenome } from './genome';
import { SeededRng } from './rng';

const ROULETTE_EPSILON = 1e-6;

/**
 * Computes individual fitness used solely for mate selection and inspection.
 * fitness = alpha*(energy/capacity) + beta*(age/maxAge) + gamma*offspringCount
 */
export function computeFitness(animal: Animal, config: SimConfig): number {
  const spCfg = getSpeciesConfig(config, animal.species);
  const energyRatio = animal.maxEnergy > 0 ? clamp(animal.energy / animal.maxEnergy, 0, 1) : 0;
  const ageRatio = spCfg.maxAge > 0 ? clamp(animal.age / spCfg.maxAge, 0, 1) : 0;
  return (
    config.fitnessAlpha * energyRatio +
    config.fitnessBeta * ageRatio +
    config.fitnessGamma * animal.offspringCount
  );
}

/**
 * Tournament selection: samples k candidates (without replacement when candidates.length >= k,
 * with replacement when fewer exist) and returns the highest-fitness individual.
 */
export function tournamentSelect<T>(
  candidates: readonly T[],
  getFitness: (candidate: T) => number,
  k: number,
  rng: SeededRng,
): T {
  const n = candidates.length;
  if (n === 0) {
    throw new Error('tournamentSelect requires at least one candidate');
  }
  const tournamentSize = Math.max(1, Math.floor(k));

  if (n <= tournamentSize) {
    // When n === k, sampling without replacement inspects the entire pool and picks the best.
    // When n < k, sampling with replacement covers up to k draws; if we draw k with replacement
    // for n < k and scan all for n === k, we satisfy both spec properties cleanly.
    if (n === tournamentSize) {
      let best = candidates[0];
      let bestFit = getFitness(best);
      for (let i = 1; i < n; i++) {
        const fit = getFitness(candidates[i]);
        if (fit > bestFit) {
          bestFit = fit;
          best = candidates[i];
        }
      }
      return best;
    }

    let best = candidates[rng.int(0, n)];
    let bestFit = getFitness(best);
    for (let i = 1; i < tournamentSize; i++) {
      const candidate = candidates[rng.int(0, n)];
      const fit = getFitness(candidate);
      if (fit > bestFit) {
        bestFit = fit;
        best = candidate;
      }
    }
    return best;
  }

  // n > tournamentSize: sample k distinct indices without replacement (partial Fisher-Yates / small-k loop).
  const pickedIndices: number[] = [];
  let best: T | null = null;
  let bestFit = -Infinity;

  for (let i = 0; i < tournamentSize; i++) {
    let idx = rng.int(0, n);
    while (pickedIndices.includes(idx)) {
      idx = rng.int(0, n);
    }
    pickedIndices.push(idx);
    const candidate = candidates[idx];
    const fit = getFitness(candidate);
    if (fit > bestFit) {
      bestFit = fit;
      best = candidate;
    }
  }

  return best as T;
}

/**
 * Fitness-proportional roulette wheel selection.
 * If the minimum fitness is <= 0, shifts all fitnesses by (-min + epsilon) so all weights are > 0.
 */
export function rouletteSelect<T>(
  candidates: readonly T[],
  getFitness: (candidate: T) => number,
  rng: SeededRng,
): T {
  const n = candidates.length;
  if (n === 0) {
    throw new Error('rouletteSelect requires at least one candidate');
  }
  if (n === 1) {
    return candidates[0];
  }

  const fitnesses = new Float64Array(n);
  let minFit = Infinity;
  for (let i = 0; i < n; i++) {
    const f = getFitness(candidates[i]);
    fitnesses[i] = f;
    if (f < minFit) {
      minFit = f;
    }
  }

  const shift = minFit <= 0 ? -minFit + ROULETTE_EPSILON : 0;
  let totalWeight = 0;
  for (let i = 0; i < n; i++) {
    const w = fitnesses[i] + shift;
    fitnesses[i] = w;
    totalWeight += w;
  }

  if (totalWeight <= 0) {
    return candidates[rng.int(0, n)];
  }

  const threshold = rng.next() * totalWeight;
  let cumulative = 0;
  for (let i = 0; i < n; i++) {
    cumulative += fitnesses[i];
    if (threshold < cumulative) {
      return candidates[i];
    }
  }

  return candidates[n - 1];
}

/**
 * Uniform crossover: each gene is chosen independently 50/50 from parentA or parentB.
 * Optional `sourcesOut` records 'A' or 'B' per gene with zero overhead when omitted.
 */
export function uniformCrossover(
  parentA: Genome,
  parentB: Genome,
  rng: SeededRng,
  sourcesOut?: ('A' | 'B')[],
): Genome {
  const child = {} as Genome;
  for (const gene of GENE_NAMES) {
    const fromA = rng.chance(0.5);
    child[gene] = fromA ? parentA[gene] : parentB[gene];
    if (sourcesOut) {
      sourcesOut.push(fromA ? 'A' : 'B');
    }
  }
  return child;
}

/**
 * Gaussian mutation: each gene mutates independently with probability mutationRate,
 * adding N(0, (mutationSigma * rangeSpan)^2) and clamping to the species gene range.
 * Optional `onMutate` callback fires only when provided (zero overhead when disabled).
 */
export function gaussianMutation(
  genome: Genome,
  species: Species,
  config: SimConfig,
  rng: SeededRng,
  onMutate?: (gene: GeneName, oldValue: number, newValue: number) => void,
): Genome {
  const ranges = getSpeciesConfig(config, species).geneRanges;
  const mutated = cloneGenome(genome);
  const rate = config.mutationRate;
  const sigmaScale = config.mutationSigma;

  if (rate <= 0 || sigmaScale <= 0) {
    return mutated;
  }

  for (const gene of GENE_NAMES) {
    if (rng.chance(rate)) {
      const { min, max } = ranges[gene];
      const stdDev = sigmaScale * (max - min);
      const oldVal = mutated[gene];
      const nextVal = clamp(oldVal + rng.gaussian(0, stdDev), min, max);
      mutated[gene] = nextVal;
      if (onMutate) {
        onMutate(gene, oldVal, nextVal);
      }
    }
  }

  return mutated;
}
