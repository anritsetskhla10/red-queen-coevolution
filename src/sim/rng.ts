/**
 * Deterministic seeded PRNG based on Mulberry32.
 * All simulation randomness MUST flow through an instance of this class.
 */
export class SeededRng {
  private state: number;
  private hasSpareGaussian = false;
  private spareGaussian = 0;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Returns a float uniformly distributed in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a float uniformly distributed in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns an integer uniformly distributed in [min, maxExclusive). */
  int(min: number, maxExclusive: number): number {
    return min + Math.floor(this.next() * (maxExclusive - min));
  }

  /** Returns true with probability p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Returns a normally distributed value N(mean, stdDev^2) via Box-Muller transform. */
  gaussian(mean = 0, stdDev = 1): number {
    if (this.hasSpareGaussian) {
      this.hasSpareGaussian = false;
      return mean + stdDev * this.spareGaussian;
    }

    let u1 = 0;
    let u2 = 0;
    // Avoid log(0)
    while (u1 <= 1e-12) {
      u1 = this.next();
    }
    u2 = this.next();

    const mag = Math.sqrt(-2.0 * Math.log(u1));
    const angle = 2.0 * Math.PI * u2;
    this.spareGaussian = mag * Math.sin(angle);
    this.hasSpareGaussian = true;
    return mean + stdDev * (mag * Math.cos(angle));
  }

  /** Picks a uniformly random element from a non-empty array. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array');
    }
    return items[this.int(0, items.length)];
  }
}
