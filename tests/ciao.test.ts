import { describe, expect, it } from 'vitest';
import {
  CIAO_MAX_POSSIBLE_SCORE,
  averageCiaoMatrices,
  binomialSignTest,
  computeCiaoMatrix,
  runCiaoArena,
} from '../src/sim/ciao';
import { DEFAULT_CONFIG, cloneConfig } from '../src/sim/config';
import { assertTuningSeedsOnly } from '../src/sim/experiment';
import { computeCV, linearRegressionSlope } from '../src/sim/metrics';
import { World } from '../src/sim/world';

describe('M10.2 & M11: Ecological metrics, corrected diversity, and CIAO arena', () => {
  it('computes CV and OLS linear regression slope accurately', () => {
    expect(computeCV([10, 10, 10, 10])).toBe(0);
    expect(computeCV([10, 20])).toBeCloseTo(1 / 3, 6);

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

  it('computes exact two-sided binomial sign test accurately', () => {
    // 10/10 positive -> 2 * 0.5^10 = 1/512 ≈ 0.001953
    const allPos = binomialSignTest([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(allPos.positiveCount).toBe(10);
    expect(allPos.nNonZero).toBe(10);
    expect(allPos.pValue).toBeCloseTo(2 * Math.pow(0.5, 10), 6);

    // 5 positive, 5 negative -> p = 1
    const balanced = binomialSignTest([1, 1, 1, 1, 1, -1, -1, -1, -1, -1, 0]);
    expect(balanced.zeroCount).toBe(1);
    expect(balanced.nNonZero).toBe(10);
    expect(balanced.pValue).toBeCloseTo(1, 6);
  });

  it('produces bit-for-bit deterministic CIAO arena scores, matrix, and averages', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    const world = new World(cfg, 7, { archiveInterval: 500 });
    for (let t = 0; t < 1000; t++) {
      world.step();
    }

    expect(world.foxArchives.length).toBe(3);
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

    const avg = averageCiaoMatrices([mat1, mat2]);
    expect(avg.scores).toEqual(mat1.scores);
  }, 15_000);

  it('M11.3: CIAO arena score never reaches the ceiling on 3 tuning seeds with default arena config', () => {
    const tuningSubset = [1, 3, 4];
    assertTuningSeedsOnly(tuningSubset);

    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.metricsInterval = 0;

    for (const seed of tuningSubset) {
      // Sample archives at tick 0, 2000, 4000, 6000 to verify non-ceiling dynamics quickly in unit tests
      const world = new World(cfg, seed, { archiveInterval: 2000 });
      for (let t = 0; t < 6000; t++) {
        world.step();
      }
      expect(world.foxArchives.length).toBeGreaterThanOrEqual(2);
      expect(world.rabbitArchives.length).toBeGreaterThanOrEqual(2);

      const mat = computeCiaoMatrix(world.foxArchives, world.rabbitArchives, cfg, 4242);
      expect(mat.maxScore).toBeLessThan(CIAO_MAX_POSSIBLE_SCORE);
      expect(mat.maxScore / CIAO_MAX_POSSIBLE_SCORE).toBeLessThanOrEqual(0.85);
    }
  }, 30_000);
});
