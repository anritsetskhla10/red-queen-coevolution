export type Species = 'wolf' | 'rabbit';
export type SelectionOperator = 'tournament' | 'roulette';
export type EvolutionMode = 'evolving' | 'frozen';

export const GENE_NAMES = [
  'speed',
  'visionRadius',
  'size',
  'fleeWeight',
  'foodWeight',
  'mateWeight',
  'wanderWeight',
] as const;

export type GeneName = (typeof GENE_NAMES)[number];

export interface GeneRange {
  min: number;
  max: number;
}

export type SpeciesGeneRanges = Record<GeneName, GeneRange>;

export interface SpeciesConfig {
  /** Base metabolic energy cost per tick, multiplied by size. */
  baseMetabolism: number;
  /** Movement cost coefficient: kMove * size * |v|^2. */
  kMove: number;
  /** Sensory cost coefficient: kVision * visionRadius. */
  kVision: number;
  /** Base maximum energy capacity, multiplied by size. */
  baseCapacity: number;
  /** Initial energy as a fraction of capacity. */
  initialEnergyRatio: number;
  /** Maximum lifespan in ticks. */
  maxAge: number;
  /** Forward vision cone total angle in radians. */
  visionAngleRad: number;
  /** Maximum heading turn rate in radians per tick. */
  maxTurnRate: number;
  /** Minimum energy fraction of capacity required to initiate reproduction. */
  reproThreshold: number;
  /** Energy transferred to child (split equally between two parents, or paid in full if asexual). */
  reproCost: number;
  /** Minimum ticks between reproductions. */
  reproCooldown: number;
  /** Base visual/collision radius (scaled by size). */
  bodyRadius: number;
  /** Evolution mode: 'evolving' uses steady-state GA, 'frozen' samples initial pool. */
  evolutionMode: EvolutionMode;
  /** Per-gene valid ranges for this species. */
  geneRanges: SpeciesGeneRanges;
}

export interface SimConfig {
  worldWidth: number;
  worldHeight: number;
  initialRabbits: number;
  initialWolves: number;
  initialBerries: number;

  // Resource & predation parameters
  berryNutrition: number;
  berryRegrowTicks: number;
  /** Fractional +/- jitter on berry regrowth duration (e.g., 0.2 = +/-20%). */
  berryRegrowJitter: number;
  berryRadius: number;

  /** Base wolf catch radius, multiplied by wolf.size. */
  wolfCatchRadius: number;
  /** Base catch probability when wolf and rabbit have equal size. */
  wolfCatchBaseProb: number;
  /** Sensitivity of catch probability to (wolf.size - rabbit.size). */
  wolfCatchSizeSlope: number;
  wolfCatchMinProb: number;
  wolfCatchMaxProb: number;
  /** Cooldown ticks after a failed catch attempt so probability is evaluated per lunge, not per tick. */
  wolfAttackCooldown: number;
  /** Constant energy gained by wolf upon catching a rabbit. */
  rabbitEnergyConstant: number;
  /** Fraction of rabbit's current energy transferred to wolf upon capture. */
  rabbitEnergyFraction: number;

  // Behavior parameters
  wanderJitter: number;
  wolfLeadMaxTicks: number;

  // Genetic Algorithm parameters
  selectionOperator: SelectionOperator;
  tournamentSize: number;
  mutationRate: number;
  /** Mutation standard deviation as a fraction of each gene's (max - min) range. */
  mutationSigma: number;
  crossoverEnabled: boolean;
  reproductionEnabled: boolean;

  // Fitness weights: alpha*(energy/cap) + beta*(age/maxAge) + gamma*offspringCount
  fitnessAlpha: number;
  fitnessBeta: number;
  fitnessGamma: number;

  // Telemetry
  metricsInterval: number;
  deathFadeTicks: number;

  // Species configs
  wolf: SpeciesConfig;
  rabbit: SpeciesConfig;
}

const COMMON_BEHAVIOR_RANGES: Pick<
  SpeciesGeneRanges,
  'visionRadius' | 'size' | 'fleeWeight' | 'foodWeight' | 'mateWeight' | 'wanderWeight'
> = {
  visionRadius: { min: 30, max: 180 },
  size: { min: 0.6, max: 1.6 },
  fleeWeight: { min: 0, max: 1 },
  foodWeight: { min: 0, max: 1 },
  mateWeight: { min: 0, max: 1 },
  wanderWeight: { min: 0, max: 1 },
};

export const DEFAULT_CONFIG: SimConfig = {
  worldWidth: 1600,
  worldHeight: 1000,
  initialRabbits: 120,
  initialWolves: 20,
  initialBerries: 150,

  berryNutrition: 42,
  berryRegrowTicks: 260,
  berryRegrowJitter: 0.2,
  berryRadius: 9,

  wolfCatchRadius: 15,
  wolfCatchBaseProb: 0.62,
  wolfCatchSizeSlope: 0.35,
  wolfCatchMinProb: 0.2,
  wolfCatchMaxProb: 0.95,
  wolfAttackCooldown: 14,
  rabbitEnergyConstant: 52,
  rabbitEnergyFraction: 0.45,

  wanderJitter: 0.25,
  wolfLeadMaxTicks: 18,

  selectionOperator: 'tournament',
  tournamentSize: 3,
  mutationRate: 0.12,
  mutationSigma: 0.1,
  crossoverEnabled: true,
  reproductionEnabled: true,

  fitnessAlpha: 0.5,
  fitnessBeta: 0.2,
  fitnessGamma: 0.3,

  metricsInterval: 10,
  deathFadeTicks: 24,

  wolf: {
    baseMetabolism: 0.085,
    kMove: 0.022,
    kVision: 0.00055,
    baseCapacity: 150,
    initialEnergyRatio: 0.72,
    maxAge: 2800,
    visionAngleRad: (120 * Math.PI) / 180,
    maxTurnRate: 0.14,
    reproThreshold: 0.72,
    reproCost: 62,
    reproCooldown: 180,
    bodyRadius: 10,
    evolutionMode: 'evolving',
    geneRanges: {
      speed: { min: 0.8, max: 3.0 },
      ...COMMON_BEHAVIOR_RANGES,
    },
  },
  rabbit: {
    baseMetabolism: 0.055,
    kMove: 0.018,
    kVision: 0.00045,
    baseCapacity: 100,
    initialEnergyRatio: 0.7,
    maxAge: 2200,
    visionAngleRad: (240 * Math.PI) / 180,
    maxTurnRate: 0.2,
    reproThreshold: 0.68,
    reproCost: 42,
    reproCooldown: 120,
    bodyRadius: 7,
    evolutionMode: 'evolving',
    geneRanges: {
      speed: { min: 0.8, max: 3.2 },
      ...COMMON_BEHAVIOR_RANGES,
    },
  },
};

export function cloneConfig(config: SimConfig): SimConfig {
  return structuredClone(config);
}

export function getSpeciesConfig(config: SimConfig, species: Species): SpeciesConfig {
  return species === 'wolf' ? config.wolf : config.rabbit;
}
