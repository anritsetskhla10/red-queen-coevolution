import { describe, expect, it } from 'vitest';
import { computeCiaoMatrix, runCiaoArena } from '../src/sim/ciao';
import { DEFAULT_CONFIG, cloneConfig } from '../src/sim/config';
import { computeCV, linearRegressionSlope } from '../src/sim/metrics';
import { World } from '../src/sim/world';

describe('M10.2: Ecological metrics, corrected diversity, and CIAO arena', () => {
  it('computes CV and OLS linear regression slope accurately', () => {
    // Constant series has CV = 0
    expect(computeCV([10, 10, 10, 10])).toBe(0);
    // [10, 20]: mean = 15, std = 5, CV = 1/3
    expect(computeCV([10, 20])).toBeCloseTo(1 / 3, 6);

    // Exact linear relationship y = 2.5x + 1
    expect(linearRegressionSlope([0, 1, 2, 3, 4], [1, 3.5, 6, 8.5, 11])).toBeCloseTo(2.5, 6);
    expect(linearRegressionSlope([0, 1, 2], [5, 3, 1])).toBeCloseTo(-2, 6);
  });

  it('reports null diversityIndex for frozen species and numeric diversity for evolving species', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.fox.evolutionMode = 'evolving';
    cfg.rabbit.evolutionMode = 'frozen';

    const world = new World(cfg, 42);
    const sample = world.getLatestMetrics();
    expect(sample.fox.diversityIndex).not.toBeNull();
    expect(sample.fox.diversityIndex as number).toBeGreaterThan(0);
    expect(sample.rabbit.diversityIndex).toBeNull();
  });

  it('produces bit-for-bit deterministic CIAO arena scores and matrix', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    const world = new World(cfg, 7, { archiveInterval: 500 });
    for (let t = 0; t < 1000; t++) {
      world.step();
    }

    expect(world.foxArchives.length).toBe(3); // ticks 0, 500, 1000
    expect(world.rabbitArchives.length).toBe(3);
    expect(world.foxArchives[0].genomes.length).toBeLessThanOrEqual(20);

    const score1 = runCiaoArena(
      world.foxArchives[0].genomes,
      world.rabbitArchives[0].genomes,
      cfg,
      9001,
    );
    const score2 = runCiaoArena(
      world.foxArchives[0].genomes,
      world.rabbitArchives[0].genomes,
      cfg,
      9001,
    );
    expect(score1).toBe(score2);
    expect(score1).toBeGreaterThanOrEqual(0);

    const mat1 = computeCiaoMatrix(world.foxArchives, world.rabbitArchives, cfg, 9001);
    const mat2 = computeCiaoMatrix(world.foxArchives, world.rabbitArchives, cfg, 9001);
    expect(mat1).toEqual(mat2);
    expect(mat1.scores.length).toBe(3);
    expect(mat1.scores[0].length).toBe(3);
  }, 15_000);
});
