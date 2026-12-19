import { SteeringContext, SteeringOutput, computeSteering } from './behavior';
import { SimConfig, Species, cloneConfig, getSpeciesConfig } from './config';
import { Animal, BerryBush, DeathEvent } from './entities';
import { Genome, clamp, cloneGenome, randomGenome } from './genome';
import { SeededRng } from './rng';
import { SpatialHash, toroidalDelta, wrapCoord } from './spatialHash';

export interface WorldStats {
  totalWolfBirths: number;
  totalRabbitBirths: number;
  totalWolfDeaths: number;
  totalRabbitDeaths: number;
  asexualWolfBirths: number;
  asexualRabbitBirths: number;
  predationEvents: number;
  berriesEaten: number;
}

export class World {
  config: SimConfig;
  readonly seed: number;
  rng: SeededRng;
  tick = 0;

  animals: Animal[] = [];
  berries: BerryBush[] = [];
  recentDeaths: DeathEvent[] = [];

  wolfGrid: SpatialHash<Animal>;
  rabbitGrid: SpatialHash<Animal>;
  berryGrid: SpatialHash<BerryBush>;

  stats: WorldStats = {
    totalWolfBirths: 0,
    totalRabbitBirths: 0,
    totalWolfDeaths: 0,
    totalRabbitDeaths: 0,
    asexualWolfBirths: 0,
    asexualRabbitBirths: 0,
    predationEvents: 0,
    berriesEaten: 0,
  };

  protected initialWolfPool: Genome[] = [];
  protected initialRabbitPool: Genome[] = [];
  protected nextEntityId = 1;

  private readonly scratchAnimals: Animal[] = [];
  private readonly scratchBerries: BerryBush[] = [];
  private readonly steeringOut: SteeringOutput = { heading: 0, vx: 0, vy: 0, speedMag: 0 };
  private steeringHeadings: Float64Array = new Float64Array(256);
  private steeringVx: Float64Array = new Float64Array(256);
  private steeringVy: Float64Array = new Float64Array(256);
  private steeringSpeeds: Float64Array = new Float64Array(256);

  constructor(config: SimConfig, seed: number) {
    this.config = cloneConfig(config);
    this.seed = seed >>> 0;
    this.rng = new SeededRng(this.seed);

    const cellSize = Math.max(
      this.config.wolf.geneRanges.visionRadius.max,
      this.config.rabbit.geneRanges.visionRadius.max,
    );
    this.wolfGrid = new SpatialHash<Animal>(this.config.worldWidth, this.config.worldHeight, cellSize);
    this.rabbitGrid = new SpatialHash<Animal>(this.config.worldWidth, this.config.worldHeight, cellSize);
    this.berryGrid = new SpatialHash<BerryBush>(this.config.worldWidth, this.config.worldHeight, cellSize);

    this.init();
  }

  init(): void {
    this.rng = new SeededRng(this.seed);
    this.tick = 0;
    this.nextEntityId = 1;
    this.animals = [];
    this.berries = [];
    this.recentDeaths = [];
    this.initialWolfPool = [];
    this.initialRabbitPool = [];

    this.stats = {
      totalWolfBirths: 0,
      totalRabbitBirths: 0,
      totalWolfDeaths: 0,
      totalRabbitDeaths: 0,
      asexualWolfBirths: 0,
      asexualRabbitBirths: 0,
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

    // Spawn initial rabbits
    for (let i = 0; i < this.config.initialRabbits; i++) {
      const genome = randomGenome('rabbit', this.rng, this.config);
      this.initialRabbitPool.push(cloneGenome(genome));
      this.animals.push(this.createAnimal('rabbit', genome));
    }

    // Spawn initial wolves
    for (let i = 0; i < this.config.initialWolves; i++) {
      const genome = randomGenome('wolf', this.rng, this.config);
      this.initialWolfPool.push(cloneGenome(genome));
      this.animals.push(this.createAnimal('wolf', genome));
    }

    this.berryGrid.rebuild(this.berries);
    this.rebuildAnimalGrids();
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
      reproCooldown: options ? spCfg.reproCooldown : Math.floor(this.rng.range(0, spCfg.reproCooldown * 0.5)),
      attackCooldown: 0,
      wanderAngle: heading,
      birthTick: this.tick,
      genome,
    };
  }

  /** Advances the simulation by exactly 1 fixed tick (dt = 1). */
  step(): void {
    this.tick++;

    const count = this.animals.length;
    this.ensureSteeringCapacity(count);

    const ctx: SteeringContext = {
      config: this.config,
      rng: this.rng,
      wolfGrid: this.wolfGrid,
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

    // 6. Wolves attempt predation on rabbits in catch radius
    this.resolvePredation();

    // 7. Reproduction hook (implemented in M3)
    if (this.config.reproductionEnabled) {
      this.resolveReproduction();
    }

    // 8. Cull dead animals (energy <= 0 or age > maxAge) and record death fade events
    this.cullDeadAnimals();

    // 9. Keep spatial hashes synced for UI picking and next tick
    this.rebuildAnimalGrids();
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
          break; // At most one berry per tick per rabbit
        }
      }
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
      const wolf = this.animals[i];
      if (wolf.species !== 'wolf' || wolf.energy <= 0 || wolf.attackCooldown > 0) continue;

      const catchRadius = cfg.wolfCatchRadius * wolf.genome.size;
      const catchRadiusSq = catchRadius * catchRadius;
      this.rabbitGrid.queryRadiusInto(wolf.x, wolf.y, catchRadius, this.scratchAnimals);

      let target: Animal | null = null;
      let nearestDistSq = Infinity;
      for (let j = 0; j < this.scratchAnimals.length; j++) {
        const rabbit = this.scratchAnimals[j];
        if (rabbit.energy <= 0) continue;
        const dx = toroidalDelta(wolf.x, rabbit.x, w);
        const dy = toroidalDelta(wolf.y, rabbit.y, h);
        const distSq = dx * dx + dy * dy;
        if (distSq <= catchRadiusSq && distSq < nearestDistSq) {
          nearestDistSq = distSq;
          target = rabbit;
        }
      }

      if (target !== null) {
        // Larger wolf increases catch probability; larger rabbit resists capture
        const catchProb = clamp(
          cfg.wolfCatchBaseProb + cfg.wolfCatchSizeSlope * (wolf.genome.size - target.genome.size),
          cfg.wolfCatchMinProb,
          cfg.wolfCatchMaxProb,
        );
        if (this.rng.chance(catchProb)) {
          const gained = cfg.rabbitEnergyConstant + cfg.rabbitEnergyFraction * target.energy;
          wolf.energy = Math.min(wolf.maxEnergy, wolf.energy + gained);
          target.energy = -1;
          wolf.attackCooldown = Math.max(4, Math.floor(cfg.wolfAttackCooldown * 0.5));
          this.stats.predationEvents++;
        } else {
          wolf.attackCooldown = cfg.wolfAttackCooldown;
        }
      }
    }
  }

  /** Overridden / completed in M3 with steady-state GA reproduction. */
  protected resolveReproduction(): void {
    // No-op in M2 core engine; implemented in M3.
  }

  protected cullDeadAnimals(): void {
    let writeIdx = 0;
    for (let i = 0; i < this.animals.length; i++) {
      const animal = this.animals[i];
      const spCfg = getSpeciesConfig(this.config, animal.species);
      if (animal.energy <= 0 || animal.age > spCfg.maxAge) {
        if (animal.species === 'wolf') {
          this.stats.totalWolfDeaths++;
        } else {
          this.stats.totalRabbitDeaths++;
        }
        this.recentDeaths.push({
          x: animal.x,
          y: animal.y,
          heading: animal.heading,
          species: animal.species,
          size: animal.genome.size,
          tick: this.tick,
        });
      } else {
        this.animals[writeIdx++] = animal;
      }
    }
    this.animals.length = writeIdx;

    // Prune expired death fade-out markers
    const cutoffTick = this.tick - this.config.deathFadeTicks;
    if (this.recentDeaths.length > 0 && this.recentDeaths[0].tick < cutoffTick) {
      let firstAlive = 0;
      while (firstAlive < this.recentDeaths.length && this.recentDeaths[firstAlive].tick < cutoffTick) {
        firstAlive++;
      }
      this.recentDeaths.splice(0, firstAlive);
    }
  }

  protected rebuildAnimalGrids(): void {
    this.wolfGrid.clear();
    this.rabbitGrid.clear();
    for (let i = 0; i < this.animals.length; i++) {
      const animal = this.animals[i];
      if (animal.energy <= 0) continue;
      if (animal.species === 'wolf') {
        this.wolfGrid.insert(animal);
      } else {
        this.rabbitGrid.insert(animal);
      }
    }
  }

  /** Picks the closest animal within `radius` of world coordinates `(x, y)` using spatial hashes. */
  pickAnimalAt(x: number, y: number, radius: number): Animal | null {
    const w = this.config.worldWidth;
    const h = this.config.worldHeight;
    let best: Animal | null = null;
    let bestDistSq = radius * radius;

    const wolves = this.wolfGrid.queryRadius(x, y, radius);
    for (let i = 0; i < wolves.length; i++) {
      const a = wolves[i];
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

  private ensureSteeringCapacity(needed: number): void {
    if (needed <= this.steeringHeadings.length) return;
    const nextCap = Math.max(needed, this.steeringHeadings.length * 2);
    this.steeringHeadings = new Float64Array(nextCap);
    this.steeringVx = new Float64Array(nextCap);
    this.steeringVy = new Float64Array(nextCap);
    this.steeringSpeeds = new Float64Array(nextCap);
  }
}
