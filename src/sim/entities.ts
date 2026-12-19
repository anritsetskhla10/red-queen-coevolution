import { Species } from './config';
import { Genome } from './genome';

export interface Animal {
  id: number;
  species: Species;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  speedMag: number;
  energy: number;
  maxEnergy: number;
  age: number;
  generation: number;
  parentIds: [number | null, number | null];
  offspringCount: number;
  reproCooldown: number;
  attackCooldown: number;
  wanderAngle: number;
  birthTick: number;
  genome: Genome;
}

export interface BerryBush {
  id: number;
  x: number;
  y: number;
  available: boolean;
  regrowTimer: number;
  regrowDuration: number;
  /** Deterministic visual variation seed in [0, 1). */
  seedVariant: number;
}

export interface DeathEvent {
  x: number;
  y: number;
  heading: number;
  species: Species;
  size: number;
  tick: number;
}
