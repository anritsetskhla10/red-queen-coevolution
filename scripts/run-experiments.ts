import { DEFAULT_CONFIG } from '../src/sim/config';
import { EVAL_SEEDS, ExperimentResults, runExperimentBatch } from '../src/sim/experiment';

function fmtOpt(v: number | null, d = 3): string {
  return v === null ? 'n/a (frozen)' : v.toFixed(d);
}

function printSummary(title: string, res: ExperimentResults): void {
  console.log(`\n### ${title}`);
  console.log(
    `Seeds: ${res.seeds[0]}..${res.seeds[res.seeds.length - 1]} (n=${res.seeds.length}), Tick limit: ${res.tickLimit}, Throughput: ${Math.round(res.totalTicksExecuted / (res.elapsedMs / 1000)).toLocaleString()} ticks/s`,
  );
  console.log(
    '| Condition | Extinction % | Coex Med (IQR) | CV F/R | MinPop F/R | Evolving Div (F / R) | Arms-Race Speed Slope F/R |',
  );
  console.log('|---|---:|---:|---:|---:|---:|---:|');
  for (const c of res.conditions) {
    console.log(
      `| ${c.label} | ${c.extinctionRatePct.toFixed(1)}% (${c.extinctionCount}/${c.runCount}) | ${Math.round(c.coexistence.median).toLocaleString()} (${Math.round(c.coexistence.iqr).toLocaleString()}) | ${c.foxCV.median.toFixed(2)} / ${c.rabbitCV.median.toFixed(2)} | ${Math.round(c.minFox.median)} / ${Math.round(c.minRabbit.median)} | ${fmtOpt(c.finalFoxDiversityMedian)} / ${fmtOpt(c.finalRabbitDiversityMedian)} | ${fmtOpt(c.foxSpeedSlopeMedian)} / ${fmtOpt(c.rabbitSpeedSlopeMedian)} |`,
    );
  }

  console.log('\nStatistical Tests vs Baseline (raw p / Holm-adjusted p):');
  for (const cmp of res.comparisons) {
    console.log(
      `- ${cmp.label}: Fisher Ext p=${cmp.extinctionFisher.pValue.toFixed(4)} (adj=${cmp.extinctionFisher.pAdjusted.toFixed(4)}) | Coex U=${cmp.coexistenceTest.u.toFixed(1)} p=${cmp.coexistenceTest.pValue.toFixed(4)} (adj=${cmp.coexistenceTest.pAdjusted.toFixed(4)}) | FoxCV p=${cmp.foxCVTest.pValue.toFixed(4)} (adj=${cmp.foxCVTest.pAdjusted.toFixed(4)}) | RabCV p=${cmp.rabbitCVTest.pValue.toFixed(4)} (adj=${cmp.rabbitCVTest.pAdjusted.toFixed(4)}) | MinF p=${cmp.minFoxTest.pValue.toFixed(4)} (adj=${cmp.minFoxTest.pAdjusted.toFixed(4)}) | MinR p=${cmp.minRabbitTest.pValue.toFixed(4)} (adj=${cmp.minRabbitTest.pAdjusted.toFixed(4)})`,
    );
  }
}

const expA = runExperimentBatch({
  experimentId: 'experimentA',
  baseConfig: DEFAULT_CONFIG,
  seedCount: EVAL_SEEDS.length,
  baseSeed: EVAL_SEEDS[0],
  seeds: EVAL_SEEDS,
  tickLimit: 20_000,
});

if (!expA) throw new Error('Experiment A failed');
printSummary('Experiment A — Co-evolution vs One-Sided & Pre-Evolved Static Bots', expA);

const expB = runExperimentBatch({
  experimentId: 'experimentB',
  baseConfig: DEFAULT_CONFIG,
  seedCount: EVAL_SEEDS.length,
  baseSeed: EVAL_SEEDS[0],
  seeds: EVAL_SEEDS,
  tickLimit: 20_000,
});

if (!expB) throw new Error('Experiment B failed');
printSummary('Experiment B — Tournament (k=2, 3, 5) vs Roulette Selection', expB);

const expC = runExperimentBatch({
  experimentId: 'experimentC',
  baseConfig: DEFAULT_CONFIG,
  seedCount: EVAL_SEEDS.length,
  baseSeed: EVAL_SEEDS[0],
  seeds: EVAL_SEEDS,
  tickLimit: 20_000,
});

if (!expC) throw new Error('Experiment C failed');
printSummary('Experiment C — Steady-State vs Generational GA', expC);
