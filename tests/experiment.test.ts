import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/sim/config';
import {
  EVAL_SEEDS,
  TUNING_SEEDS,
  assertTuningSeedsOnly,
  computeQuartiles,
  experimentResultsToCsv,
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
      expect(csv.split('\n').length).toBe(5); // header + 2 conditions * 2 seeds
    }
  }, 15_000);
});
