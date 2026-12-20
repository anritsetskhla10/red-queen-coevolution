import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/sim/config';
import {
  EVAL_SEEDS,
  EVOLVED_FOX_POOL,
  EVOLVED_RABBIT_POOL,
  TUNING_SEEDS,
  assertTuningSeedsOnly,
  buildExperimentConditions,
  computeQuartiles,
  experimentResultsToCsv,
  fishersExactTest,
  holmBonferroni,
  mannWhitneyU,
  runExperimentBatch,
} from '../src/sim/experiment';

describe('M10.1: Train/eval seed split guard', () => {
  it('defines disjoint tuning (1..30) and evaluation (10001..10050) seed sets', () => {
    expect(TUNING_SEEDS.length).toBe(30);
    expect(TUNING_SEEDS[0]).toBe(1);
    expect(TUNING_SEEDS[29]).toBe(30);
    expect(EVAL_SEEDS.length).toBe(50);
    expect(EVAL_SEEDS[0]).toBe(10001);
    expect(EVAL_SEEDS[49]).toBe(10050);

    expect(() => assertTuningSeedsOnly(TUNING_SEEDS)).not.toThrow();
    expect(() => assertTuningSeedsOnly([1, 2, EVAL_SEEDS[0]])).toThrow(/EVAL_SEEDS/);
    expect(() => assertTuningSeedsOnly([10050])).toThrow(/EVAL_SEEDS/);
  });
});

describe('M7: Statistical utilities and experiment reproducibility', () => {
  it('computes accurate quartiles and IQR', () => {
    const q = computeQuartiles([10, 2, 8, 4, 6]);
    expect(q.min).toBe(2);
    expect(q.q1).toBe(4);
    expect(q.median).toBe(6);
    expect(q.q3).toBe(8);
    expect(q.max).toBe(10);
    expect(q.iqr).toBe(4);
  });

  it('computes Mann-Whitney U accurately for separated, identical, and tied samples', () => {
    // Completely separated samples of size 10 each -> U = 0, very small p
    const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const b = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
    const sep = mannWhitneyU(a, b);
    expect(sep.u).toBe(0);
    expect(sep.pValue).toBeLessThan(0.001);

    // Identical samples -> U = n1*n2/2, p = 1
    const same = mannWhitneyU([5, 5, 5, 5], [5, 5, 5, 5]);
    expect(same.u).toBe(8);
    expect(same.pValue).toBe(1);

    // Tied samples with clear shift
    const tiedA = [20000, 20000, 20000, 20000, 20000, 18000, 19000, 20000];
    const tiedB = [2000, 3000, 4000, 5000, 6000, 7000, 8000, 20000];
    const tied = mannWhitneyU(tiedA, tiedB);
    expect(tied.u).toBeLessThan(10);
    expect(tied.pValue).toBeLessThan(0.01);
  });

  it('produces identical results when re-running an experiment with the same seeds', () => {
    const req = {
      experimentId: 'experimentB' as const,
      baseConfig: DEFAULT_CONFIG,
      seedCount: 2,
      baseSeed: 1001,
      tickLimit: 600,
    };

    const run1 = runExperimentBatch(req);
    const run2 = runExperimentBatch(req);
    expect(run1).not.toBeNull();
    expect(run2).not.toBeNull();

    if (run1 && run2) {
      expect(run1.seeds).toEqual(run2.seeds);
      expect(run1.conditions).toEqual(run2.conditions);
      expect(run1.comparisons).toEqual(run2.comparisons);

      const csv = experimentResultsToCsv(run1);
      // header + 4 conditions (B1, B2, B3, B4) * 2 seeds = 9 lines
      expect(csv.split('\n').length).toBe(9);
    }
  }, 15_000);

  it('computes exact two-sided Fisher test and Holm-Bonferroni adjustment accurately', () => {
    // Strongly unbalanced 2x2: [[10, 0], [0, 10]] -> exact p very small (< 0.0001)
    const extreme = fishersExactTest(10, 0, 0, 10);
    expect(extreme.pValue).toBeLessThan(0.0001);

    // Identical proportions [[5, 5], [5, 5]] -> p = 1
    const equal = fishersExactTest(5, 5, 5, 5);
    expect(equal.pValue).toBeCloseTo(1, 6);

    // Known textbook example: [[1, 9], [11, 3]] -> two-sided Fisher exact p ≈ 0.002759
    const textbook = fishersExactTest(1, 9, 11, 3);
    expect(textbook.pValue).toBeCloseTo(0.002759, 4);

    // Holm-Bonferroni step-down on [0.01, 0.04, 0.03, 0.20]
    // sorted: 0.01*4=0.04, 0.03*3=0.09, 0.04*2=0.08->max(0.09,0.08)=0.09, 0.20*1=0.20
    const adj = holmBonferroni([0.01, 0.04, 0.03, 0.2]);
    expect(adj[0]).toBeCloseTo(0.04, 6);
    expect(adj[1]).toBeCloseTo(0.09, 6);
    expect(adj[2]).toBeCloseTo(0.09, 6);
    expect(adj[3]).toBeCloseTo(0.2, 6);
  });

  it('includes pre-evolved pools for A4/A5 and k-gradient for Experiment B', () => {
    expect(EVOLVED_FOX_POOL.length).toBeGreaterThan(50);
    expect(EVOLVED_RABBIT_POOL.length).toBeGreaterThan(50);

    const condA = buildExperimentConditions('experimentA');
    expect(condA.map((c) => c.id)).toEqual([
      'A1_both_evolving',
      'A2_rabbits_frozen',
      'A3_foxes_frozen',
      'A4_evolved_foxes_frozen',
      'A5_evolved_rabbits_frozen',
    ]);

    const condB = buildExperimentConditions('experimentB');
    expect(condB.map((c) => c.id)).toEqual([
      'B1_tournament_k3',
      'B2_roulette',
      'B3_tournament_k2',
      'B4_tournament_k5',
    ]);
  });
});
