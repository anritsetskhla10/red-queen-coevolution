import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, GENE_NAMES, cloneConfig } from '../src/sim/config';
import {
  Genome,
  deserializeGenome,
  randomGenome,
  serializeGenome,
} from '../src/sim/genome';
import {
  gaussianMutation,
  rouletteSelect,
  tournamentSelect,
  uniformCrossover,
} from '../src/sim/operators';
import { SeededRng } from '../src/sim/rng';
import { SpatialHash, toroidalDelta } from '../src/sim/spatialHash';
import { World } from '../src/sim/world';

describe('M2: PRNG determinism', () => {
  it('produces identical sequences for the same seed and diverges for different seeds', () => {
    const rngA = new SeededRng(42);
    const rngB = new SeededRng(42);
    const rngC = new SeededRng(43);

    const seqA = Array.from({ length: 100 }, () => rngA.next());
    const seqB = Array.from({ length: 100 }, () => rngB.next());
    const seqC = Array.from({ length: 100 }, () => rngC.next());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);

    const gaussA = Array.from({ length: 50 }, () => rngA.gaussian(0, 1));
    const gaussB = Array.from({ length: 50 }, () => rngB.gaussian(0, 1));
    expect(gaussA).toEqual(gaussB);
  });
});

describe('M2: SpatialHash toroidal accuracy', () => {
  it('returns the exact same neighbor set as brute-force across wrap-around edges', () => {
    const width = 1600;
    const height = 1000;
    const rng = new SeededRng(999);
    const items = Array.from({ length: 250 }, (_, id) => ({
      id,
      x: rng.range(0, width),
      y: rng.range(0, height),
    }));

    const hash = new SpatialHash<{ id: number; x: number; y: number }>(width, height, 180);
    hash.rebuild(items);

    const queries = [
      { x: 5, y: 5, r: 120 },
      { x: 1595, y: 995, r: 180 },
      { x: 800, y: 500, r: 75 },
      { x: 0, y: 500, r: 210 },
      { x: 1200, y: 10, r: 40 },
    ];

    for (const q of queries) {
      const fromHash = hash
        .queryRadius(q.x, q.y, q.r)
        .map((item) => item.id)
        .sort((a, b) => a - b);

      const rSq = q.r * q.r;
      const brute = items
        .filter((item) => {
          const dx = toroidalDelta(q.x, item.x, width);
          const dy = toroidalDelta(q.y, item.y, height);
          return dx * dx + dy * dy <= rSq;
        })
        .map((item) => item.id)
        .sort((a, b) => a - b);

      expect(fromHash).toEqual(brute);
    }
  });
});

describe('M2: Genetic operators', () => {
  it('tournament always picks the best candidate when k = population', () => {
    const rng = new SeededRng(12345);
    const pop = [
      { id: 1, fit: 0.2 },
      { id: 2, fit: 0.9 },
      { id: 3, fit: 1.75 },
      { id: 4, fit: 0.5 },
      { id: 5, fit: 1.1 },
    ];

    for (let i = 0; i < 200; i++) {
      const picked = tournamentSelect(pop, (c) => c.fit, pop.length, rng);
      expect(picked.id).toBe(3);
    }
  });

  it('roulette selection frequencies match fitness proportions within tolerance over 10k draws', () => {
    const rng = new SeededRng(777);
    const pop = [
      { id: 0, fit: 1 },
      { id: 1, fit: 2 },
      { id: 2, fit: 3 },
      { id: 3, fit: 4 },
    ];
    const counts = [0, 0, 0, 0];
    const draws = 10_000;

    for (let i = 0; i < draws; i++) {
      const picked = rouletteSelect(pop, (c) => c.fit, rng);
      counts[picked.id]++;
    }

    const totalFit = 10;
    for (let i = 0; i < pop.length; i++) {
      const expected = pop[i].fit / totalFit;
      const observed = counts[i] / draws;
      expect(Math.abs(observed - expected)).toBeLessThan(0.02);
    }
  });

  it('roulette selection handles zero and negative fitness values via positive shift', () => {
    const rng = new SeededRng(888);
    const pop = [
      { id: 0, fit: -2 },
      { id: 1, fit: 0 },
      { id: 2, fit: 2 },
    ];
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) {
      counts[rouletteSelect(pop, (c) => c.fit, rng).id]++;
    }
    expect(counts[2]).toBeGreaterThan(counts[1]);
    expect(counts[1]).toBeGreaterThan(counts[0]);
  });

  it('uniform crossover only produces parent alleles', () => {
    const rng = new SeededRng(321);
    const parentA: Genome = {
      speed: 1.1,
      visionRadius: 50,
      size: 0.7,
      fleeWeight: 0.1,
      foodWeight: 0.2,
      mateWeight: 0.3,
      wanderWeight: 0.4,
    };
    const parentB: Genome = {
      speed: 2.9,
      visionRadius: 170,
      size: 1.5,
      fleeWeight: 0.9,
      foodWeight: 0.8,
      mateWeight: 0.7,
      wanderWeight: 0.6,
    };

    for (let i = 0; i < 100; i++) {
      const child = uniformCrossover(parentA, parentB, rng);
      for (const gene of GENE_NAMES) {
        expect([parentA[gene], parentB[gene]]).toContain(child[gene]);
      }
    }
  });

  it('gaussian mutation respects species gene clamping', () => {
    const rng = new SeededRng(654);
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.mutationRate = 1.0;
    cfg.mutationSigma = 2.0; // Huge sigma to force boundary hits

    for (const species of ['wolf', 'rabbit'] as const) {
      const ranges = cfg[species].geneRanges;
      for (let i = 0; i < 200; i++) {
        const g = randomGenome(species, rng, cfg);
        const m = gaussianMutation(g, species, cfg, rng);
        for (const gene of GENE_NAMES) {
          expect(m[gene]).toBeGreaterThanOrEqual(ranges[gene].min);
          expect(m[gene]).toBeLessThanOrEqual(ranges[gene].max);
        }
      }
    }
  });

  it('serializes and deserializes genomes with clamping', () => {
    const rng = new SeededRng(111);
    const g = randomGenome('rabbit', rng, DEFAULT_CONFIG);
    const roundTrip = deserializeGenome(serializeGenome(g), 'rabbit', DEFAULT_CONFIG);
    expect(roundTrip).toEqual(g);
  });
});

describe('M2: World determinism and core dynamics', () => {
  it('two worlds with the same seed produce identical state after 1000 ticks', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.reproductionEnabled = false;

    const worldA = new World(cfg, 2025);
    const worldB = new World(cfg, 2025);

    for (let t = 0; t < 1000; t++) {
      worldA.step();
      worldB.step();
    }

    expect(worldA.tick).toBe(1000);
    expect(worldA.tick).toBe(worldB.tick);
    expect(worldA.stats).toEqual(worldB.stats);
    expect(worldA.animals).toEqual(worldB.animals);
    expect(worldA.berries).toEqual(worldB.berries);
  });

  it('runs movement, berry eating/regrowth, predation, and death without reproduction', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.reproductionEnabled = false;

    const world = new World(cfg, 42);
    for (let t = 0; t < 500; t++) {
      world.step();
    }

    expect(world.stats.berriesEaten).toBeGreaterThan(0);
    expect(world.stats.predationEvents).toBeGreaterThan(0);
    expect(world.stats.totalRabbitDeaths + world.stats.totalWolfDeaths).toBeGreaterThan(0);
  });
});
