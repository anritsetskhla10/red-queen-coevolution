import { SimConfig, getSpeciesConfig } from './config';
import { Animal, BehaviorState, BerryBush } from './entities';
import { SeededRng } from './rng';
import { SpatialHash, toroidalDelta } from './spatialHash';

export interface SteeringContext {
  config: SimConfig;
  rng: SeededRng;
  foxGrid: SpatialHash<Animal>;
  rabbitGrid: SpatialHash<Animal>;
  berryGrid: SpatialHash<BerryBush>;
  /** Reusable scratch buffers to prevent per-tick allocations. */
  scratchAnimals: Animal[];
  scratchBerries: BerryBush[];
}

export interface SteeringOutput {
  heading: number;
  vx: number;
  vy: number;
  speedMag: number;
  behaviorState: BehaviorState;
}

export function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function isInVisionCone(
  dx: number,
  dy: number,
  distSq: number,
  cosHeading: number,
  sinHeading: number,
  cosHalfAngle: number,
): boolean {
  if (distSq < 1e-8) return true;
  const dot = dx * cosHeading + dy * sinHeading;
  if (cosHalfAngle >= 0) {
    return dot >= 0 && dot * dot >= cosHalfAngle * cosHalfAngle * distSq;
  }
  return dot >= 0 || dot * dot <= cosHalfAngle * cosHalfAngle * distSq;
}

/**
 * Computes next-tick heading and velocity for an animal from its genome behavior weights,
 * vision cone, turn-rate limit, and effective max speed (speed / sqrt(size)).
 */
export function computeSteering(
  animal: Animal,
  ctx: SteeringContext,
  out: SteeringOutput,
): SteeringOutput {
  const { config, rng, foxGrid, rabbitGrid, berryGrid, scratchAnimals, scratchBerries } = ctx;
  const spCfg = getSpeciesConfig(config, animal.species);
  const genome = animal.genome;
  const visionRadius = genome.visionRadius;
  const cosHeading = Math.cos(animal.heading);
  const sinHeading = Math.sin(animal.heading);
  const cosHalfAngle = Math.cos(spCfg.visionAngleRad * 0.5);
  const maxSpeed = genome.speed / Math.sqrt(genome.size);
  const w = config.worldWidth;
  const h = config.worldHeight;

  let fleeX = 0;
  let fleeY = 0;
  let hasFlee = false;

  let foodX = 0;
  let foodY = 0;
  let hasFood = false;

  let mateX = 0;
  let mateY = 0;
  let hasMate = false;

  // 1. Flee vector (rabbits only): inverse-distance weighted away from visible foxes
  if (animal.species === 'rabbit' && genome.fleeWeight > 0) {
    foxGrid.queryRadiusInto(animal.x, animal.y, visionRadius, scratchAnimals);
    for (let i = 0; i < scratchAnimals.length; i++) {
      const fox = scratchAnimals[i];
      if (fox.energy <= 0) continue;
      const dx = toroidalDelta(animal.x, fox.x, w);
      const dy = toroidalDelta(animal.y, fox.y, h);
      const distSq = dx * dx + dy * dy;
      if (!isInVisionCone(dx, dy, distSq, cosHeading, sinHeading, cosHalfAngle)) continue;

      const dist = Math.sqrt(distSq);
      const safeDist = Math.max(dist, 1);
      const invDist = 1 / safeDist;
      fleeX += (-dx / safeDist) * invDist;
      fleeY += (-dy / safeDist) * invDist;
      hasFlee = true;
    }
    if (hasFlee) {
      const mag = Math.hypot(fleeX, fleeY);
      if (mag > 1e-8) {
        fleeX /= mag;
        fleeY /= mag;
      } else {
        hasFlee = false;
      }
    }
  }

  // 2. Food vector
  if (genome.foodWeight > 0) {
    if (animal.species === 'rabbit') {
      berryGrid.queryRadiusInto(animal.x, animal.y, visionRadius, scratchBerries);
      let nearestDistSq = Infinity;
      let bestDx = 0;
      let bestDy = 0;
      for (let i = 0; i < scratchBerries.length; i++) {
        const berry = scratchBerries[i];
        if (!berry.available) continue;
        const dx = toroidalDelta(animal.x, berry.x, w);
        const dy = toroidalDelta(animal.y, berry.y, h);
        const distSq = dx * dx + dy * dy;
        if (distSq >= nearestDistSq) continue;
        if (!isInVisionCone(dx, dy, distSq, cosHeading, sinHeading, cosHalfAngle)) continue;
        nearestDistSq = distSq;
        bestDx = dx;
        bestDy = dy;
      }
      if (nearestDistSq < Infinity) {
        const mag = Math.sqrt(nearestDistSq);
        if (mag > 1e-8) {
          foodX = bestDx / mag;
          foodY = bestDy / mag;
          hasFood = true;
        }
      }
    } else {
      // Fox pursues nearest visible rabbit with simple linear lead prediction
      rabbitGrid.queryRadiusInto(animal.x, animal.y, visionRadius, scratchAnimals);
      let nearestDistSq = Infinity;
      let targetRabbit: Animal | null = null;
      let targetDx = 0;
      let targetDy = 0;
      for (let i = 0; i < scratchAnimals.length; i++) {
        const rabbit = scratchAnimals[i];
        if (rabbit.energy <= 0) continue;
        const dx = toroidalDelta(animal.x, rabbit.x, w);
        const dy = toroidalDelta(animal.y, rabbit.y, h);
        const distSq = dx * dx + dy * dy;
        if (distSq >= nearestDistSq) continue;
        if (!isInVisionCone(dx, dy, distSq, cosHeading, sinHeading, cosHalfAngle)) continue;
        nearestDistSq = distSq;
        targetRabbit = rabbit;
        targetDx = dx;
        targetDy = dy;
      }
      if (targetRabbit !== null) {
        const dist = Math.sqrt(nearestDistSq);
        const leadTicks = Math.min(config.foxLeadMaxTicks, dist / Math.max(maxSpeed, 0.25));
        const predDx = targetDx + targetRabbit.vx * leadTicks;
        const predDy = targetDy + targetRabbit.vy * leadTicks;
        const predMag = Math.hypot(predDx, predDy);
        if (predMag > 1e-8) {
          foodX = predDx / predMag;
          foodY = predDy / predMag;
          hasFood = true;
        } else if (dist > 1e-8) {
          foodX = targetDx / dist;
          foodY = targetDy / dist;
          hasFood = true;
        }
      }
    }
  }

  // 3. Mate vector (only active when this animal is reproduction-ready)
  const selfReady =
    animal.energy >= spCfg.reproThreshold * animal.maxEnergy && animal.reproCooldown <= 0;
  if (selfReady && genome.mateWeight > 0) {
    const sameGrid = animal.species === 'fox' ? foxGrid : rabbitGrid;
    sameGrid.queryRadiusInto(animal.x, animal.y, visionRadius, scratchAnimals);
    let nearestDistSq = Infinity;
    let bestDx = 0;
    let bestDy = 0;
    for (let i = 0; i < scratchAnimals.length; i++) {
      const other = scratchAnimals[i];
      if (other.id === animal.id || other.energy <= 0) continue;
      if (other.energy < 0.5 * spCfg.reproThreshold * other.maxEnergy) continue;
      const dx = toroidalDelta(animal.x, other.x, w);
      const dy = toroidalDelta(animal.y, other.y, h);
      const distSq = dx * dx + dy * dy;
      if (distSq >= nearestDistSq) continue;
      if (!isInVisionCone(dx, dy, distSq, cosHeading, sinHeading, cosHalfAngle)) continue;
      nearestDistSq = distSq;
      bestDx = dx;
      bestDy = dy;
    }
    if (nearestDistSq < Infinity) {
      const mag = Math.sqrt(nearestDistSq);
      if (mag > 1e-8) {
        mateX = bestDx / mag;
        mateY = bestDy / mag;
        hasMate = true;
      }
    }
  }

  // 4. Wander vector (smoothed drifting random walk)
  animal.wanderAngle = wrapAngle(animal.wanderAngle + rng.gaussian(0, config.wanderJitter));
  const wanderX = Math.cos(animal.wanderAngle);
  const wanderY = Math.sin(animal.wanderAngle);

  // Weighted sum of active normalized steering vectors
  const wFlee = hasFlee ? genome.fleeWeight : 0;
  const wFood = hasFood ? genome.foodWeight : 0;
  const wMate = hasMate ? genome.mateWeight : 0;
  const wWander = genome.wanderWeight;

  const desiredX = wFlee * fleeX + wFood * foodX + wMate * mateX + wWander * wanderX;
  const desiredY = wFlee * fleeY + wFood * foodY + wMate * mateY + wWander * wanderY;
  const desiredMag = Math.hypot(desiredX, desiredY);

  let nextHeading = animal.heading;
  if (desiredMag > 1e-8) {
    const desiredHeading = Math.atan2(desiredY, desiredX);
    const delta = wrapAngle(desiredHeading - animal.heading);
    const limited =
      delta > spCfg.maxTurnRate
        ? spCfg.maxTurnRate
        : delta < -spCfg.maxTurnRate
          ? -spCfg.maxTurnRate
          : delta;
    nextHeading = wrapAngle(animal.heading + limited);
  }

  // Sprint when fleeing or pursuing food, cruise when wandering
  const speedFactor = hasFlee || hasFood ? 1.0 : hasMate ? 0.85 : 0.65;
  const speedMag = maxSpeed * speedFactor;

  let behaviorState: BehaviorState = 'wander';
  if (hasFlee) {
    behaviorState = 'flee';
  } else if (hasFood) {
    behaviorState = 'food';
  } else if (hasMate) {
    behaviorState = 'mate';
  }

  out.heading = nextHeading;
  out.speedMag = speedMag;
  out.vx = Math.cos(nextHeading) * speedMag;
  out.vy = Math.sin(nextHeading) * speedMag;
  out.behaviorState = behaviorState;
  return out;
}
