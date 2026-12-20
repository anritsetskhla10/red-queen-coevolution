import { CIAO_ARCHIVE_INTERVAL, computeCiaoMatrix } from '../src/sim/ciao';
import { DEFAULT_CONFIG, cloneConfig } from '../src/sim/config';
import {
  EVAL_SEEDS,
  ExperimentId,
  ExperimentResults,
  runExperimentBatch,
} from '../src/sim/experiment';
import { World } from '../src/sim/world';

function fmtOpt(v: number | null, d = 3): string {
  return v === null ? 'n/a (frozen)' : v.toFixed(d);
}

function fmtSigned(v: number | null, d = 3): string {
  if (v === null) return 'n/a (frozen)';
  return `${v >= 0 ? '+' : ''}${v.toFixed(d)}`;
}

function printSummary(title: string, res: ExperimentResults): void {
  console.log(`\n=== ${title} ===`);
  console.log(
    `Seeds: ${res.seeds[0]}..${res.seeds[res.seeds.length - 1]} (n=${res.seeds.length}), Tick limit: ${res.tickLimit}, Throughput: ${Math.round(res.totalTicksExecuted / (res.elapsedMs / 1000)).toLocaleString()} ticks/s`,
  );
  console.log(
    '| Condition | Ext % (n) | Fox/Rab Ext | Coex Med (IQR) | Fox CV Med (IQR) | Rab CV Med (IQR) | MinFox Med (IQR) | MinRab Med (IQR) | Evolving Div F / R | Arms-Race Speed Slope F / R | Arms-Race Vision Slope F / R |',
  );
  console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const c of res.conditions) {
    console.log(
      `| ${c.label} | ${c.extinctionRatePct.toFixed(1)}% (${c.extinctionCount}/${c.runCount}) | ${c.foxExtinctions}/${c.rabbitExtinctions} | ${Math.round(c.coexistence.median).toLocaleString()} (${Math.round(c.coexistence.iqr).toLocaleString()}) | ${c.foxCV.median.toFixed(3)} (${c.foxCV.iqr.toFixed(3)}) | ${c.rabbitCV.median.toFixed(3)} (${c.rabbitCV.iqr.toFixed(3)}) | ${Math.round(c.minFox.median)} (${Math.round(c.minFox.iqr)}) | ${Math.round(c.minRabbit.median)} (${Math.round(c.minRabbit.iqr)}) | ${fmtOpt(c.finalFoxDiversityMedian)} / ${fmtOpt(c.finalRabbitDiversityMedian)} | ${fmtSigned(c.foxSpeedSlopeMedian)} / ${fmtSigned(c.rabbitSpeedSlopeMedian)} | ${fmtSigned(c.foxVisionSlopeMedian, 2)} / ${fmtSigned(c.rabbitVisionSlopeMedian, 2)} |`,
    );
  }

  console.log('\nStatistical Tests vs Baseline (raw p / Holm-Bonferroni adjusted p):');
  console.log(
    '| Comparison | Fisher Ext (OR, p / p_adj) | Coex U (p / p_adj) | Fox CV U (p / p_adj) | Rab CV U (p / p_adj) | MinFox U (p / p_adj) | MinRab U (p / p_adj) | Div U (p / p_adj) |',
  );
  console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const cmp of res.comparisons) {
    const f = cmp.extinctionFisher;
    const orStr = Number.isFinite(f.oddsRatio) ? f.oddsRatio.toFixed(2) : 'Inf';
    console.log(
      `| ${cmp.label} | OR=${orStr}, ${f.pValue.toFixed(4)} / ${f.pAdjusted.toFixed(4)} | U=${cmp.coexistenceTest.u.toFixed(1)} (${cmp.coexistenceTest.pValue.toFixed(4)} / ${cmp.coexistenceTest.pAdjusted.toFixed(4)}) | U=${cmp.foxCVTest.u.toFixed(1)} (${cmp.foxCVTest.pValue.toFixed(4)} / ${cmp.foxCVTest.pAdjusted.toFixed(4)}) | U=${cmp.rabbitCVTest.u.toFixed(1)} (${cmp.rabbitCVTest.pValue.toFixed(4)} / ${cmp.rabbitCVTest.pAdjusted.toFixed(4)}) | U=${cmp.minFoxTest.u.toFixed(1)} (${cmp.minFoxTest.pValue.toFixed(4)} / ${cmp.minFoxTest.pAdjusted.toFixed(4)}) | U=${cmp.minRabbitTest.u.toFixed(1)} (${cmp.minRabbitTest.pValue.toFixed(4)} / ${cmp.minRabbitTest.pAdjusted.toFixed(4)}) | U=${cmp.diversityTest.u.toFixed(1)} (${cmp.diversityTest.pValue.toFixed(4)} / ${cmp.diversityTest.pAdjusted.toFixed(4)}) |`,
    );
  }
}

function runOne(id: ExperimentId, title: string): void {
  const res = runExperimentBatch({
    experimentId: id,
    baseConfig: DEFAULT_CONFIG,
    seedCount: EVAL_SEEDS.length,
    baseSeed: EVAL_SEEDS[0],
    seeds: EVAL_SEEDS,
    tickLimit: 20_000,
  });
  if (!res) throw new Error(`${title} failed`);
  printSummary(title, res);
}

function runCiaoEvaluation(): void {
  console.log('\n=== CIAO Cross-Generation Arena Analysis (First 3 Surviving EVAL_SEEDS) ===');
  const cfg = cloneConfig(DEFAULT_CONFIG);
  cfg.metricsInterval = 100;
  let evaluated = 0;

  for (const seed of EVAL_SEEDS) {
    if (evaluated >= 3) break;
    const world = new World(cfg, seed, { archiveInterval: CIAO_ARCHIVE_INTERVAL });
    for (let t = 0; t < 20_000; t++) {
      world.step();
      if (
        world.extinction.foxExtinctionTick !== null ||
        world.extinction.rabbitExtinctionTick !== null
      ) {
        break;
      }
    }
    if (
      world.extinction.foxExtinctionTick !== null ||
      world.extinction.rabbitExtinctionTick !== null
    ) {
      continue;
    }

    evaluated++;
    const mat = computeCiaoMatrix(world.foxArchives, world.rabbitArchives, cfg, 4242);
    const nRows = mat.foxTicks.length;
    const nCols = mat.rabbitTicks.length;
    const s00 = mat.scores[0][0];
    const sLastFirst = mat.scores[nRows - 1][0];
    const sFirstLast = mat.scores[0][nCols - 1];
    const sLastLast = mat.scores[nRows - 1][nCols - 1];
    console.log(
      `Seed ${seed} (${nRows}x${nCols} archives): min=${mat.minScore.toFixed(2)}, max=${mat.maxScore.toFixed(2)} | Fox(0) vs Rab(0)=${s00.toFixed(2)}, Fox(20k) vs Rab(0)=${sLastFirst.toFixed(2)}, Fox(0) vs Rab(20k)=${sFirstLast.toFixed(2)}, Fox(20k) vs Rab(20k)=${sLastLast.toFixed(2)} | foxProgressSlope=${mat.foxProgressSlope.toFixed(4)}/1k, rabbitDefenseSlope=${mat.rabbitDefenseSlope.toFixed(4)}/1k`,
    );
  }
}

function runReproCheck(): void {
  console.log('\n=== Reproducibility Check on EVAL_SEEDS[0..1] ===');
  const subset = [EVAL_SEEDS[0], EVAL_SEEDS[1]];
  for (const id of ['experimentA', 'experimentB', 'experimentC'] as const) {
    const r1 = runExperimentBatch({
      experimentId: id,
      baseConfig: DEFAULT_CONFIG,
      seedCount: subset.length,
      baseSeed: subset[0],
      seeds: subset,
      tickLimit: 2000,
    });
    const r2 = runExperimentBatch({
      experimentId: id,
      baseConfig: DEFAULT_CONFIG,
      seedCount: subset.length,
      baseSeed: subset[0],
      seeds: subset,
      tickLimit: 2000,
    });
    const equal =
      JSON.stringify(r1?.conditions) === JSON.stringify(r2?.conditions) &&
      JSON.stringify(r1?.comparisons) === JSON.stringify(r2?.comparisons);
    console.log(`${id}: identical=${equal}`);
    if (!equal) {
      throw new Error(`Reproducibility check failed for ${id}`);
    }
  }
}

const arg = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];
if (!arg || arg === 'A') {
  runOne('experimentA', 'Experiment A — Co-evolution vs One-Sided & Pre-Evolved Static Bots');
}
if (!arg || arg === 'B') {
  runOne('experimentB', 'Experiment B — Tournament (k=2, 3, 5) vs Roulette Selection');
}
if (!arg || arg === 'C') {
  runOne('experimentC', 'Experiment C — Steady-State vs Classic Generational GA');
}
if (!arg || arg === 'D') {
  runOne('experimentD', 'Experiment D — Generational Tournament (k=3) vs Roulette Selection');
}
if (!arg || arg === 'ciao') {
  runCiaoEvaluation();
}
if (!arg || arg === 'repro') {
  runReproCheck();
}
