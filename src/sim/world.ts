import { SteeringContext, SteeringOutput, computeSteering } from './behavior';
import { GenomeArchiveSnapshot, captureTopArchive } from './ciao';
import { SimConfig, Species, cloneConfig, getSpeciesConfig } from './config';
import { Animal, BehaviorState, BerryBush, DeathEvent, ForageEvent } from './entities';
import {
  GaEvent,
  GaEventCounters,
  MAX_GA_EVENT_LOG,
  createEmptyEventCounters,
} from './gaEvents';
import { Genome, clamp, cloneGenome, randomGenome } from './genome';
import {
  ExtinctionRecord,
  MetricsSample,
  computeSpeciesMetrics,
  countAvailableBerries,
} from './metrics';
import {
  computeFitness,
  gaussianMutation,
  rouletteSelect,
  tournamentSelect,
  uniformCrossover,
} from './operators';
import { SeededRng } from './rng';
import { SpatialHash, toroidalDelta, wrapCoord } from './spatialHash';

export interface WorldStats {
  totalFoxBirths: number;
  totalRabbitBirths: number;
  totalFoxDeaths: number;
  totalRabbitDeaths: number;
  asexualFoxBirths: number;
  asexualRabbitBirths: number;
  asexualBirths: number;
  predationEvents: number;
  berriesEaten: number;
}

export interface WorldOptions {
  /** Custom pre-evolved genome pools used when a species is in 'frozen' mode (A4/A5). */
  customFrozenPools?: {
    fox?: readonly Genome[];
    rabbit?: readonly Genome[];
  };
  /** Exact initial genomes assigned to spawned individuals (used by CIAO arenas). */
  fixedInitialGenomes?: {
    fox?: readonly Genome[];
    rabbit?: readonly Genome[];
  };
  /** Tick interval for CIAO genome archiving (0 disables archiving). */
  archiveInterval?: number;
}

export class World {
  config: SimConfig;
  readonly seed: number;
  rng: SeededRng;
  tick = 0;

  animals: Animal[] = [];
  berries: BerryBush[] = [];
  recentDeaths: DeathEvent[] = [];
  recentForages: ForageEvent[] = [];

  foxGrid: SpatialHash<Animal>;
  rabbitGrid: SpatialHash<Animal>;
  berryGrid: SpatialHash<BerryBush>;

  stats: WorldStats = {
    totalFoxBirths: 0,
    totalRabbitBirths: 0,
    totalFoxDeaths: 0,
    totalRabbitDeaths: 0,
    asexualFoxBirths: 0,
    asexualRabbitBirths: 0,
    asexualBirths: 0,
    predationEvents: 0,
    berriesEaten: 0,
  };

  metrics: MetricsSample[] = [];
  extinction: ExtinctionRecord = {
    foxExtinctionTick: null,
    rabbitExtinctionTick: null,
  };

  minFoxCount = Infinity;
  minRabbitCount = Infinity;
  currentEpoch = 1;
  foxArchives: GenomeArchiveSnapshot[] = [];
  rabbitArchives: GenomeArchiveSnapshot[] = [];

  /** Zero-overhead flag: when false, no GA event objects are allocated. */
  eventLogEnabled = false;
  eventLog: GaEvent[] = [];
  eventCounters: GaEventCounters = createEmptyEventCounters();
  hadSelectionThisTick = false;
  private nextEventSeq = 1;

  protected initialFoxPool: Genome[] = [];
  protected initialRabbitPool: Genome[] = [];
  protected readonly options: WorldOptions;
  protected nextEntityId = 1;

  private readonly scratchAnimals: Animal[] = [];
  private readonly scratchCandidates: Animal[] = [];
  private readonly scratchBerries: BerryBush[] = [];
  private readonly newborns: Animal[] = [];
  private readonly steeringOut: SteeringOutput = {
    heading: 0,
    vx: 0,
    vy: 0,
    speedMag: 0,
    behaviorState: 'wander',
  };
  private steeringHeadings: Float64Array = new Float64Array(256);
  private steeringVx: Float64Array = new Float64Array(256);
  private steeringVy: Float64Array = new Float64Array(256);
  private steeringSpeeds: Float64Array = new Float64Array(256);
  private steeringStates: BehaviorState[] = new Array<BehaviorState>(256).fill('wander');

  constructor(config: SimConfig, seed: number, options: WorldOptions = {}) {
    this.config = cloneConfig(config);
    this.seed = seed >>> 0;
    this.options = options;
    this.rng = new SeededRng(this.seed);

    const cellSize = Math.max(
      this.config.fox.geneRanges.visionRadius.max,
      this.config.rabbit.geneRanges.visionRadius.max,
    );
    this.foxGrid = new SpatialHash<Animal>(
      this.config.worldWidth,
      this.config.worldHeight,
      cellSize,
    );
    this.rabbitGrid = new SpatialHash<Animal>(
      this.config.worldWidth,
      this.config.worldHeight,
      cellSize,
    );
    this.berryGrid = new SpatialHash<BerryBush>(
      this.config.worldWidth,
      this.config.worldHeight,
      cellSize,
    );

    this.init();
  }

  init(): void {
    this.rng = new SeededRng(this.seed);
    this.tick = 0;
    this.nextEntityId = 1;
    this.animals = [];
    this.berries = [];
    this.recentDeaths = [];
    this.recentForages = [];
    this.initialFoxPool = [];
    this.initialRabbitPool = [];
    this.metrics = [];
    this.foxArchives = [];
    this.rabbitArchives = [];
    this.minFoxCount = this.config.initialFoxes;
    this.minRabbitCount = this.config.initialRabbits;
    this.currentEpoch = 1;
    this.eventLog = [];
    this.eventCounters = createEmptyEventCounters();
    this.hadSelectionThisTick = false;
    this.nextEventSeq = 1;
    this.extinction = {
      foxExtinctionTick: null,
      rabbitExtinctionTick: null,
    };

    this.stats = {
      totalFoxBirths: 0,
      totalRabbitBirths: 0,
      totalFoxDeaths: 0,
      totalRabbitDeaths: 0,
      asexualFoxBirths: 0,
      asexualRabbitBirths: 0,
      asexualBirths: 0,
      predationEvents: 0,
      berriesEaten: 0,
    };

    // Spawn berry bushes
    for (let i = 0; i < this.config.initialBerries; i++) {
      this.berries.push({
        id: this.nextEntityId++,
        x: this.rng.range(0, this.config.worldWidth),
        y: this.rng.range(0, this.config.worldHeight),
        available: true,
        regrowTimer: 0,
        regrowDuration: this.config.berryRegrowTicks,
        seedVariant: this.rng.next(),
      });
    }

    const customRabbitFrozen = this.options.customFrozenPools?.rabbit;
    const fixedRabbits = this.options.fixedInitialGenomes?.rabbit;
    // Spawn initial rabbits
    for (let i = 0; i < this.config.initialRabbits; i++) {
      const genome =
        fixedRabbits && fixedRabbits.length > 0
          ? cloneGenome(fixedRabbits[i % fixedRabbits.length])
          : customRabbitFrozen &&
              customRabbitFrozen.length > 0 &&
              this.config.rabbit.evolutionMode === 'frozen'
            ? cloneGenome(this.rng.pick(customRabbitFrozen))
            : randomGenome('rabbit', this.rng, this.config);
      this.initialRabbitPool.push(cloneGenome(genome));
      this.animals.push(this.createAnimal('rabbit', genome));
    }
    if (customRabbitFrozen && customRabbitFrozen.length > 0) {
      this.initialRabbitPool = customRabbitFrozen.map((g) => cloneGenome(g));
    }

    const customFoxFrozen = this.options.customFrozenPools?.fox;
    const fixedFoxes = this.options.fixedInitialGenomes?.fox;
    // Spawn initial foxes
    for (let i = 0; i < this.config.initialFoxes; i++) {
      const genome =
        fixedFoxes && fixedFoxes.length > 0
          ? cloneGenome(fixedFoxes[i % fixedFoxes.length])
          : customFoxFrozen &&
              customFoxFrozen.length > 0 &&
              this.config.fox.evolutionMode === 'frozen'
            ? cloneGenome(this.rng.pick(customFoxFrozen))
            : randomGenome('fox', this.rng, this.config);
      this.initialFoxPool.push(cloneGenome(genome));
      this.animals.push(this.createAnimal('fox', genome));
    }
    if (customFoxFrozen && customFoxFrozen.length > 0) {
      this.initialFoxPool = customFoxFrozen.map((g) => cloneGenome(g));
    }

    this.berryGrid.rebuild(this.berries);
    this.rebuildAnimalGrids();
    this.checkExtinction();
    if (this.config.metricsInterval > 0) {
      this.recordMetricsSample();
    }
    this.maybeCaptureArchives();
  }

  protected createAnimal(
    species: Species,
    genome: Genome,
    options?: {
      x?: number;
      y?: number;
      energy?: number;
      generation?: number;
      parentIds?: [number | null, number | null];
      initialAge?: number;
    },
  ): Animal {
    const spCfg = getSpeciesConfig(this.config, species);
    const maxEnergy = spCfg.baseCapacity * genome.size;
    const heading = this.rng.range(-Math.PI, Math.PI);
    const x = options?.x ?? this.rng.range(0, this.config.worldWidth);
    const y = options?.y ?? this.rng.range(0, this.config.worldHeight);
    const energy = clamp(
      options?.energy ?? maxEnergy * spCfg.initialEnergyRatio,
      0.01,
      maxEnergy,
    );

    return {
      id: this.nextEntityId++,
      species,
      x: wrapCoord(x, this.config.worldWidth),
      y: wrapCoord(y, this.config.worldHeight),
      vx: 0,
      vy: 0,
      heading,
      speedMag: 0,
      energy,
      maxEnergy,
      age: options?.initialAge ?? 0,
      generation: options?.generation ?? 1,
      parentIds: options?.parentIds ?? [null, null],
      offspringCount: 0,
      reproCooldown: options
        ? spCfg.reproCooldown
        : Math.floor(this.rng.range(0, spCfg.reproCooldown * 0.5)),
      attackCooldown: 0,
      wanderAngle: heading,
      birthTick: this.tick,
      behaviorState: 'wander',
      genome,
    };
  }

  /** Advances the simulation by exactly 1 fixed tick (dt = 1). */
  step(): void {
    this.tick++;
    this.hadSelectionThisTick = false;

    const count = this.animals.length;
    this.ensureSteeringCapacity(count);

    const ctx: SteeringContext = {
      config: this.config,
      rng: this.rng,
      foxGrid: this.foxGrid,
      rabbitGrid: this.rabbitGrid,
      berryGrid: this.berryGrid,
      scratchAnimals: this.scratchAnimals,
      scratchBerries: this.scratchBerries,
    };

    // 1. Compute steering for all animals against start-of-tick positions
    for (let i = 0; i < count; i++) {
      const animal = this.animals[i];
      computeSteering(animal, ctx, this.steeringOut);
      this.steeringHeadings[i] = this.steeringOut.heading;
      this.steeringVx[i] = this.steeringOut.vx;
      this.steeringVy[i] = this.steeringOut.vy;
      this.steeringSpeeds[i] = this.steeringOut.speedMag;
      this.steeringStates[i] = this.steeringOut.behaviorState;
    }

    // 2. Integrate motion, age, cooldowns, and metabolic energy cost
    const w = this.config.worldWidth;
    const h = this.config.worldHeight;
    for (let i = 0; i < count; i++) {
      const animal = this.animals[i];
      const spCfg = getSpeciesConfig(this.config, animal.species);
      const vx = this.steeringVx[i];
      const vy = this.steeringVy[i];
      const speedMag = this.steeringSpeeds[i];

      animal.heading = this.steeringHeadings[i];
      animal.vx = vx;
      animal.vy = vy;
      animal.speedMag = speedMag;
      animal.behaviorState = this.steeringStates[i];
      animal.x = wrapCoord(animal.x + vx, w);
      animal.y = wrapCoord(animal.y + vy, h);
      animal.age++;
      if (animal.reproCooldown > 0) animal.reproCooldown--;
      if (animal.attackCooldown > 0) animal.attackCooldown--;

      // Per-tick energy cost: baseMetabolism*size + kMove*size*|v|^2 + kVision*visionRadius
      const size = animal.genome.size;
      const cost =
        spCfg.baseMetabolism * size +
        spCfg.kMove * size * (speedMag * speedMag) +
        spCfg.kVision * animal.genome.visionRadius;
      animal.energy -= cost;
    }

    // 3. Rebuild spatial hashes with updated positions for eating & predation
    this.rebuildAnimalGrids();

    // 4. Rabbits eat berries they touch
    this.resolveBerryEating();

    // 5. Berry bush regrowth
    this.stepBerries();

    // 6. Foxes attempt predation on rabbits in catch radius
    this.resolvePredation();

    // 7. Steady-state GA reproduction (disabled during generational epochs)
    if (this.config.reproductionEnabled && this.config.gaMode === 'steadyState') {
      this.resolveReproduction();
    }

    // 8. Cull dead animals (energy <= 0 or age > maxAge) and record death fade events
    this.cullDeadAnimals();

    // 8b. Classic generational GA epoch boundary (evaluate -> elitism -> select -> crossover -> mutate -> replace)
    if (
      this.config.reproductionEnabled &&
      this.config.gaMode === 'generational' &&
      this.config.epochTicks > 0 &&
      this.tick % this.config.epochTicks === 0
    ) {
      this.runGenerationalEpoch();
    }

    // 9. Keep spatial hashes synced for UI picking and next tick
    this.rebuildAnimalGrids();

    // 10. Track extinction, periodic metrics samples, and CIAO archives
    this.checkExtinction();
    if (this.config.metricsInterval > 0 && this.tick % this.config.metricsInterval === 0) {
      this.recordMetricsSample();
    }
    this.maybeCaptureArchives();
  }

  protected maybeCaptureArchives(): void {
    const interval = this.options.archiveInterval ?? 0;
    if (interval <= 0 || this.tick % interval !== 0) return;
    const foxSnap = captureTopArchive(this.animals, 'fox', this.config, this.tick);
    if (foxSnap) this.foxArchives.push(foxSnap);
    const rabbitSnap = captureTopArchive(this.animals, 'rabbit', this.config, this.tick);
    if (rabbitSnap) this.rabbitArchives.push(rabbitSnap);
  }

  protected resolveBerryEating(): void {
    const w = this.config.worldWidth;
    const h = this.config.worldHeight;
    const berryRadius = this.config.berryRadius;
    const baseRabbitRadius = this.config.rabbit.bodyRadius;
    const nutrition = this.config.berryNutrition;
    const baseRegrow = this.config.berryRegrowTicks;
    const jitter = this.config.berryRegrowJitter;

    for (let i = 0; i < this.animals.length; i++) {
      const animal = this.animals[i];
      if (animal.species !== 'rabbit' || animal.energy <= 0) continue;

      const eatRadius = baseRabbitRadius * animal.genome.size + berryRadius;
      const eatRadiusSq = eatRadius * eatRadius;
      this.berryGrid.queryRadiusInto(animal.x, animal.y, eatRadius, this.scratchBerries);

      for (let j = 0; j < this.scratchBerries.length; j++) {
        const berry = this.scratchBerries[j];
        if (!berry.available) continue;
        const dx = toroidalDelta(animal.x, berry.x, w);
        const dy = toroidalDelta(animal.y, berry.y, h);
        if (dx * dx + dy * dy <= eatRadiusSq) {
          animal.energy = Math.min(animal.maxEnergy, animal.energy + nutrition);
          berry.available = false;
          const jitterFactor = 1 + this.rng.range(-jitter, jitter);
          const duration = Math.max(1, Math.round(baseRegrow * jitterFactor));
          berry.regrowDuration = duration;
          berry.regrowTimer = duration;
          this.stats.berriesEaten++;
          this.recentForages.push({ x: berry.x, y: berry.y, tick: this.tick });
          break;
        }
      }
    }

    // Prune expired forage sparkle effects
    const forageCutoff = this.tick - 18;
    if (this.recentForages.length > 0 && this.recentForages[0].tick < forageCutoff) {
      let firstFresh = 0;
      while (
        firstFresh < this.recentForages.length &&
        this.recentForages[firstFresh].tick < forageCutoff
      ) {
        firstFresh++;
      }
      this.recentForages.splice(0, firstFresh);
    }
  }

  protected stepBerries(): void {
    for (let i = 0; i < this.berries.length; i++) {
      const berry = this.berries[i];
      if (!berry.available) {
        berry.regrowTimer--;
        if (berry.regrowTimer <= 0) {
          berry.available = true;
          berry.regrowTimer = 0;
        }
      }
    }
  }

  protected resolvePredation(): void {
    const w = this.config.worldWidth;
    const h = this.config.worldHeight;
    const cfg = this.config;

    for (let i = 0; i < this.animals.length; i++) {
      const fox = this.animals[i];
      if (fox.species !== 'fox' || fox.energy <= 0 || fox.attackCooldown > 0) continue;

      const catchRadius = cfg.foxCatchRadius * fox.genome.size;
      const catchRadiusSq = catchRadius * catchRadius;
      this.rabbitGrid.queryRadiusInto(fox.x, fox.y, catchRadius, this.scratchAnimals);

      let target: Animal | null = null;
      let nearestDistSq = Infinity;
      for (let j = 0; j < this.scratchAnimals.length; j++) {
        const rabbit = this.scratchAnimals[j];
        if (rabbit.energy <= 0) continue;
        const dx = toroidalDelta(fox.x, rabbit.x, w);
        const dy = toroidalDelta(fox.y, rabbit.y, h);
        const distSq = dx * dx + dy * dy;
        if (distSq <= catchRadiusSq && distSq < nearestDistSq) {
          nearestDistSq = distSq;
          target = rabbit;
        }
      }

      if (target !== null) {
        const catchProb = clamp(
          cfg.foxCatchBaseProb + cfg.foxCatchSizeSlope * (fox.genome.size - target.genome.size),
          cfg.foxCatchMinProb,
          cfg.foxCatchMaxProb,
        );
        if (this.rng.chance(catchProb)) {
          const gained = cfg.rabbitEnergyConstant + cfg.rabbitEnergyFraction * target.energy;
          fox.energy = Math.min(fox.maxEnergy, fox.energy + gained);
          target.energy = -999; // Sentinel marking predation death
          fox.attackCooldown = Math.max(4, Math.floor(cfg.foxAttackCooldown * 0.5));
          this.stats.predationEvents++;
        } else {
          fox.attackCooldown = cfg.foxAttackCooldown;
        }
      }
    }
  }

  /**
   * Steady-state Genetic Algorithm reproduction.
   * Ready animals select a mate within visionRadius using tournament or roulette selection,
   * or fall back to asexual cloning + mutation if no eligible mate is nearby.
   * In 'frozen' mode, offspring draw directly from the species' initial genome pool.
   */
  protected resolveReproduction(): void {
    this.newborns.length = 0;
    const cfg = this.config;
    const getFitness = (candidate: Animal) => computeFitness(candidate, cfg);

    for (let i = 0; i < this.animals.length; i++) {
      const parent = this.animals[i];
      if (parent.energy <= 0 || parent.reproCooldown > 0) continue;

      const spCfg = getSpeciesConfig(cfg, parent.species);
      if (parent.energy < spCfg.reproThreshold * parent.maxEnergy) continue;

      const sameGrid = parent.species === 'fox' ? this.foxGrid : this.rabbitGrid;
      sameGrid.queryRadiusInto(
        parent.x,
        parent.y,
        parent.genome.visionRadius,
        this.scratchAnimals,
      );

      // Candidates: same-species animals within visionRadius with energy >= 50% of repro threshold
      this.scratchCandidates.length = 0;
      const halfCost = spCfg.reproCost * 0.5;
      for (let j = 0; j < this.scratchAnimals.length; j++) {
        const cand = this.scratchAnimals[j];
        if (cand.id === parent.id || cand.energy <= 0) continue;
        const minCandEnergy = Math.max(0.5 * spCfg.reproThreshold * cand.maxEnergy, halfCost + 1);
        if (cand.energy >= minCandEnergy) {
          this.scratchCandidates.push(cand);
        }
      }

      const pool = parent.species === 'fox' ? this.initialFoxPool : this.initialRabbitPool;
      let childGenome: Genome;
      let childGeneration: number;
      let parentIds: [number | null, number | null];
      let childEnergy: number;

      if (this.scratchCandidates.length > 0) {
        const mate =
          cfg.selectionOperator === 'tournament'
            ? tournamentSelect(this.scratchCandidates, getFitness, cfg.tournamentSize, this.rng)
            : rouletteSelect(this.scratchCandidates, getFitness, this.rng);

        this.hadSelectionThisTick = true;
        if (this.eventLogEnabled) {
          this.pushEvent({
            seq: this.nextEventSeq++,
            type: 'selection',
            tick: this.tick,
            species: parent.species,
            operator: cfg.selectionOperator,
            candidates: this.scratchCandidates.map((c) => ({
              id: c.id,
              fitness: getFitness(c),
            })),
            winnerId: mate.id,
          });
        }

        if (spCfg.evolutionMode === 'frozen') {
          childGenome = cloneGenome(this.rng.pick(pool));
        } else {
          let base: Genome;
          if (cfg.crossoverEnabled) {
            const sources = this.eventLogEnabled ? ([] as ('A' | 'B')[]) : undefined;
            base = uniformCrossover(parent.genome, mate.genome, this.rng, sources);
            if (sources) {
              this.pushEvent({
                seq: this.nextEventSeq++,
                type: 'crossover',
                tick: this.tick,
                species: parent.species,
                parentAId: parent.id,
                parentBId: mate.id,
                sources,
              });
            }
          } else {
            base = cloneGenome(this.rng.chance(0.5) ? parent.genome : mate.genome);
          }

          childGenome = gaussianMutation(
            base,
            parent.species,
            cfg,
            this.rng,
            this.eventLogEnabled
              ? (gene, oldValue, newValue) => {
                  this.pushEvent({
                    seq: this.nextEventSeq++,
                    type: 'mutation',
                    tick: this.tick,
                    species: parent.species,
                    gene,
                    oldValue,
                    newValue,
                  });
                }
              : undefined,
          );
        }

        const paidParent = Math.min(halfCost, Math.max(0, parent.energy - 1));
        const paidMate = Math.min(halfCost, Math.max(0, mate.energy - 1));
        parent.energy -= paidParent;
        mate.energy -= paidMate;
        childEnergy = paidParent + paidMate;

        parent.reproCooldown = spCfg.reproCooldown;
        mate.reproCooldown = Math.max(mate.reproCooldown, Math.floor(spCfg.reproCooldown * 0.5));
        parent.offspringCount++;
        mate.offspringCount++;

        childGeneration = Math.max(parent.generation, mate.generation) + 1;
        parentIds = [parent.id, mate.id];
      } else {
        if (parent.energy <= spCfg.reproCost + 1) continue;

        if (spCfg.evolutionMode === 'frozen') {
          childGenome = cloneGenome(this.rng.pick(pool));
        } else {
          childGenome = gaussianMutation(
            parent.genome,
            parent.species,
            cfg,
            this.rng,
            this.eventLogEnabled
              ? (gene, oldValue, newValue) => {
                  this.pushEvent({
                    seq: this.nextEventSeq++,
                    type: 'mutation',
                    tick: this.tick,
                    species: parent.species,
                    gene,
                    oldValue,
                    newValue,
                  });
                }
              : undefined,
          );
        }

        parent.energy -= spCfg.reproCost;
        childEnergy = spCfg.reproCost;
        parent.reproCooldown = spCfg.reproCooldown;
        parent.offspringCount++;

        childGeneration = parent.generation + 1;
        parentIds = [parent.id, null];

        this.stats.asexualBirths++;
        if (parent.species === 'fox') {
          this.stats.asexualFoxBirths++;
        } else {
          this.stats.asexualRabbitBirths++;
        }
      }

      const angle = this.rng.range(-Math.PI, Math.PI);
      const offset = spCfg.bodyRadius * 2;
      const child = this.createAnimal(parent.species, childGenome, {
        x: parent.x + Math.cos(angle) * offset,
        y: parent.y + Math.sin(angle) * offset,
        energy: childEnergy,
        generation: childGeneration,
        parentIds,
      });

      this.newborns.push(child);
      if (this.eventLogEnabled) {
        this.pushEvent({
          seq: this.nextEventSeq++,
          type: 'birth',
          tick: this.tick,
          species: parent.species,
          childId: child.id,
          generation: childGeneration,
          parentIds,
          asexual: parentIds[1] === null,
          frozen: spCfg.evolutionMode === 'frozen',
        });
      }
      if (parent.species === 'fox') {
        this.stats.totalFoxBirths++;
      } else {
        this.stats.totalRabbitBirths++;
      }
    }

    for (let i = 0; i < this.newborns.length; i++) {
      this.animals.push(this.newborns[i]);
    }
  }

  /**
   * Classic Generational Genetic Algorithm epoch transition.
   *
   * Course-syllabus pseudocode:
   *   1. INITIALIZE: population P(0) of fixed size N (done in World.init)
   *   2. EVALUATE:   run ecological epoch for `epochTicks` ticks; compute fitness(i) for every survivor i in P(t)
   *   3. EXTINCTION: if |survivors| < 2, species is extinct and cannot repopulate
   *   4. ELITISM:    sort survivors by fitness desc (tie-break id asc); copy top `elitismCount` (2) genomes verbatim
   *   5. SELECT:     while |P(t+1)| < N, select parentA and parentB via tournament(k) or roulette
   *   6. CROSSOVER:  apply uniformCrossover(parentA, parentB) if crossoverEnabled, else clone one parent
   *   7. MUTATE:     apply gaussianMutation(child, mutationRate, mutationSigma) and clamp to bounds
   *   8. REPLACE:    replace P(t) with P(t+1) at fresh random positions and restore berry bushes for epoch t+1
   */
  protected runGenerationalEpoch(): void {
    const cfg = this.config;
    const nextGen = this.currentEpoch + 1;
    const nextAnimals: Animal[] = [];

    const buildNextGeneration = (species: Species, targetCount: number): void => {
      const survivors: { animal: Animal; fitness: number }[] = [];
      for (let i = 0; i < this.animals.length; i++) {
        const a = this.animals[i];
        if (a.species === species && a.energy > 0) {
          survivors.push({ animal: a, fitness: computeFitness(a, cfg) });
        }
      }

      // Fewer than 2 survivors => species is extinct
      if (survivors.length < 2 || targetCount <= 0) {
        if (species === 'fox' && this.extinction.foxExtinctionTick === null) {
          this.extinction.foxExtinctionTick = this.tick;
        } else if (species === 'rabbit' && this.extinction.rabbitExtinctionTick === null) {
          this.extinction.rabbitExtinctionTick = this.tick;
        }
        return;
      }

      // Sort by fitness descending, deterministic tie-break by id ascending
      survivors.sort((a, b) => {
        if (b.fitness !== a.fitness) return b.fitness - a.fitness;
        return a.animal.id - b.animal.id;
      });

      const spCfg = getSpeciesConfig(cfg, species);
      const pool = species === 'fox' ? this.initialFoxPool : this.initialRabbitPool;
      const survivorAnimals = survivors.map((s) => s.animal);
      const fitnessMap = new Map<number, number>();
      for (const s of survivors) fitnessMap.set(s.animal.id, s.fitness);
      const getFitness = (a: Animal) => fitnessMap.get(a.id) ?? 0;

      // Step 4: Elitism (copy top elitismCount genomes verbatim when evolving)
      const elites = spCfg.evolutionMode === 'frozen'
        ? 0
        : Math.min(Math.max(0, cfg.elitismCount), survivors.length, targetCount);

      for (let e = 0; e < elites; e++) {
        const elite = survivors[e].animal;
        nextAnimals.push(
          this.createAnimal(species, cloneGenome(elite.genome), {
            generation: nextGen,
            parentIds: [elite.id, null],
          }),
        );
      }

      // Steps 5-7: Fill remaining slots via selection + crossover + mutation
      for (let i = elites; i < targetCount; i++) {
        let childGenome: Genome;
        let parentIds: [number | null, number | null];

        if (spCfg.evolutionMode === 'frozen') {
          childGenome = cloneGenome(this.rng.pick(pool));
          parentIds = [null, null];
        } else {
          const parentA =
            cfg.selectionOperator === 'tournament'
              ? tournamentSelect(survivorAnimals, getFitness, cfg.tournamentSize, this.rng)
              : rouletteSelect(survivorAnimals, getFitness, this.rng);
          const parentB =
            cfg.selectionOperator === 'tournament'
              ? tournamentSelect(survivorAnimals, getFitness, cfg.tournamentSize, this.rng)
              : rouletteSelect(survivorAnimals, getFitness, this.rng);

          this.hadSelectionThisTick = true;
          if (this.eventLogEnabled) {
            this.pushEvent({
              seq: this.nextEventSeq++,
              type: 'selection',
              tick: this.tick,
              species,
              operator: cfg.selectionOperator,
              candidates: survivors.slice(0, 5).map((s) => ({
                id: s.animal.id,
                fitness: s.fitness,
              })),
              winnerId: parentA.id,
            });
          }

          let base: Genome;
          if (cfg.crossoverEnabled) {
            const sources = this.eventLogEnabled ? ([] as ('A' | 'B')[]) : undefined;
            base = uniformCrossover(parentA.genome, parentB.genome, this.rng, sources);
            if (sources) {
              this.pushEvent({
                seq: this.nextEventSeq++,
                type: 'crossover',
                tick: this.tick,
                species,
                parentAId: parentA.id,
                parentBId: parentB.id,
                sources,
              });
            }
          } else {
            base = cloneGenome(this.rng.chance(0.5) ? parentA.genome : parentB.genome);
          }

          childGenome = gaussianMutation(
            base,
            species,
            cfg,
            this.rng,
            this.eventLogEnabled
              ? (gene, oldValue, newValue) => {
                  this.pushEvent({
                    seq: this.nextEventSeq++,
                    type: 'mutation',
                    tick: this.tick,
                    species,
                    gene,
                    oldValue,
                    newValue,
                  });
                }
              : undefined,
          );
          parentIds = [parentA.id, parentB.id];
        }

        nextAnimals.push(
          this.createAnimal(species, childGenome, {
            generation: nextGen,
            parentIds,
          }),
        );
      }

      if (species === 'fox') {
        this.stats.totalFoxBirths += targetCount;
      } else {
        this.stats.totalRabbitBirths += targetCount;
      }
    };

    buildNextGeneration('rabbit', cfg.initialRabbits);
    buildNextGeneration('fox', cfg.initialFoxes);

    // Step 8: Replace population and replenish berry bushes for the new epoch
    this.animals = nextAnimals;
    for (let i = 0; i < this.berries.length; i++) {
      this.berries[i].available = true;
      this.berries[i].regrowTimer = 0;
    }
    this.currentEpoch = nextGen;
  }

  protected cullDeadAnimals(): void {
    let writeIdx = 0;
    for (let i = 0; i < this.animals.length; i++) {
      const animal = this.animals[i];
      const spCfg = getSpeciesConfig(this.config, animal.species);
      if (animal.energy <= 0 || animal.age > spCfg.maxAge) {
        if (animal.species === 'fox') {
          this.stats.totalFoxDeaths++;
        } else {
          this.stats.totalRabbitDeaths++;
        }
        const cause =
          animal.energy <= -500 ? 'predation' : animal.energy <= 0 ? 'starvation' : 'oldAge';
        if (this.eventLogEnabled) {
          this.pushEvent({
            seq: this.nextEventSeq++,
            type: 'death',
            tick: this.tick,
            species: animal.species,
            animalId: animal.id,
            cause,
          });
        }
        this.recentDeaths.push({
          x: animal.x,
          y: animal.y,
          heading: animal.heading,
          species: animal.species,
          size: animal.genome.size,
          cause: cause === 'predation' ? 'predation' : 'natural',
          tick: this.tick,
        });
      } else {
        this.animals[writeIdx++] = animal;
      }
    }
    this.animals.length = writeIdx;

    const cutoffTick = this.tick - this.config.deathFadeTicks;
    if (this.recentDeaths.length > 0 && this.recentDeaths[0].tick < cutoffTick) {
      let firstAlive = 0;
      while (
        firstAlive < this.recentDeaths.length &&
        this.recentDeaths[firstAlive].tick < cutoffTick
      ) {
        firstAlive++;
      }
      this.recentDeaths.splice(0, firstAlive);
    }
  }

  protected rebuildAnimalGrids(): void {
    this.foxGrid.clear();
    this.rabbitGrid.clear();
    for (let i = 0; i < this.animals.length; i++) {
      const animal = this.animals[i];
      if (animal.energy <= 0) continue;
      if (animal.species === 'fox') {
        this.foxGrid.insert(animal);
      } else {
        this.rabbitGrid.insert(animal);
      }
    }
  }

  protected checkExtinction(): void {
    let foxCount = 0;
    let rabbitCount = 0;
    for (let i = 0; i < this.animals.length; i++) {
      if (this.animals[i].species === 'fox') {
        foxCount++;
      } else {
        rabbitCount++;
      }
    }
    if (foxCount < this.minFoxCount) this.minFoxCount = foxCount;
    if (rabbitCount < this.minRabbitCount) this.minRabbitCount = rabbitCount;
    if (foxCount === 0 && this.extinction.foxExtinctionTick === null) {
      this.extinction.foxExtinctionTick = this.tick;
    }
    if (rabbitCount === 0 && this.extinction.rabbitExtinctionTick === null) {
      this.extinction.rabbitExtinctionTick = this.tick;
    }
  }

  recordMetricsSample(): MetricsSample {
    const fox = computeSpeciesMetrics(this.animals, 'fox', this.config);
    const rabbit = computeSpeciesMetrics(this.animals, 'rabbit', this.config);
    const sample: MetricsSample = {
      tick: this.tick,
      foxCount: fox.count,
      rabbitCount: rabbit.count,
      availableBerries: countAvailableBerries(this.berries),
      fox,
      rabbit,
      foxBirths: this.stats.totalFoxBirths,
      rabbitBirths: this.stats.totalRabbitBirths,
      foxDeaths: this.stats.totalFoxDeaths,
      rabbitDeaths: this.stats.totalRabbitDeaths,
      asexualFoxBirths: this.stats.asexualFoxBirths,
      asexualRabbitBirths: this.stats.asexualRabbitBirths,
    };
    this.metrics.push(sample);
    return sample;
  }

  /** Picks the closest animal within `radius` of world coordinates `(x, y)` using spatial hashes. */
  pickAnimalAt(x: number, y: number, radius: number): Animal | null {
    const w = this.config.worldWidth;
    const h = this.config.worldHeight;
    let best: Animal | null = null;
    let bestDistSq = radius * radius;

    const foxes = this.foxGrid.queryRadius(x, y, radius);
    for (let i = 0; i < foxes.length; i++) {
      const a = foxes[i];
      const dx = toroidalDelta(x, a.x, w);
      const dy = toroidalDelta(y, a.y, h);
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = a;
      }
    }

    const rabbits = this.rabbitGrid.queryRadius(x, y, radius);
    for (let i = 0; i < rabbits.length; i++) {
      const a = rabbits[i];
      const dx = toroidalDelta(x, a.x, w);
      const dy = toroidalDelta(y, a.y, h);
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = a;
      }
    }

    return best;
  }

  getAnimalById(id: number): Animal | undefined {
    for (let i = 0; i < this.animals.length; i++) {
      if (this.animals[i].id === id) return this.animals[i];
    }
    return undefined;
  }

  getLatestMetrics(): MetricsSample {
    if (this.metrics.length > 0) {
      return this.metrics[this.metrics.length - 1];
    }
    return this.recordMetricsSample();
  }

  getSpeciesCounts(): { foxes: number; rabbits: number } {
    let foxes = 0;
    let rabbits = 0;
    for (let i = 0; i < this.animals.length; i++) {
      if (this.animals[i].species === 'fox') foxes++;
      else rabbits++;
    }
    return { foxes, rabbits };
  }

  clearEventLog(): void {
    this.eventLog.length = 0;
    this.eventCounters = createEmptyEventCounters();
  }

  private pushEvent(event: GaEvent): void {
    this.eventCounters[event.type]++;
    this.eventLog.push(event);
    if (this.eventLog.length > MAX_GA_EVENT_LOG) {
      this.eventLog.splice(0, this.eventLog.length - MAX_GA_EVENT_LOG);
    }
  }

  private ensureSteeringCapacity(needed: number): void {
    if (needed <= this.steeringHeadings.length) return;
    const nextCap = Math.max(needed, this.steeringHeadings.length * 2);
    this.steeringHeadings = new Float64Array(nextCap);
    this.steeringVx = new Float64Array(nextCap);
    this.steeringVy = new Float64Array(nextCap);
    this.steeringSpeeds = new Float64Array(nextCap);
    while (this.steeringStates.length < nextCap) {
      this.steeringStates.push('wander');
    }
  }
}
