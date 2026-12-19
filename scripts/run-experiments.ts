import { DEFAULT_CONFIG } from '../src/sim/config';
import { ExperimentResults, runExperimentBatch } from '../src/sim/experiment';

function printSummary(title: string, res: ExperimentResults): void {
  console.log(`\n### ${title}`);
  console.log(
    `Seeds: ${res.seeds[0]}..${res.seeds[res.seeds.length - 1]} (n=${res.seeds.length}), Tick limit: ${res.tickLimit}, Throughput: ${Math.round(res.totalTicksExecuted / (res.elapsedMs / 1000)).toLocaleString()} ticks/s`,
  );
  console.log(
    '| Condition | Extinction % | Wolf Ext | Rabbit Ext | Coexistence Median (IQR) | Final Diversity Median (W / R) |',
  );
  console.log('|---|---:|---:|---:|---:|---:|');
  for (const c of res.conditions) {
    console.log(
      `| ${c.label} | ${c.extinctionRatePct.toFixed(1)}% (${Math.round((c.extinctionRatePct / 100) * c.runCount)}/${c.runCount}) | ${c.wolfExtinctions} | ${c.rabbitExtinctions} | ${Math.round(c.coexistence.median).toLocaleString()} (${Math.round(c.coexistence.iqr).toLocaleString()}) | ${c.finalDiversity.median.toFixed(3)} (${c.finalWolfDiversityMedian.toFixed(3)} / ${c.finalRabbitDiversityMedian.toFixed(3)}) |`,
    );
  }

  console.log('\nMann-Whitney U tests (two-sided):');
  for (const cmp of res.comparisons) {
    console.log(
      `- ${cmp.label}: Coexistence U=${cmp.coexistenceTest.u.toFixed(1)}, z=${cmp.coexistenceTest.z.toFixed(2)}, p=${cmp.coexistenceTest.pValue.toFixed(5)} | Final Diversity U=${cmp.diversityTest.u.toFixed(1)}, z=${cmp.diversityTest.z.toFixed(2)}, p=${cmp.diversityTest.pValue.toFixed(5)}`,
    );
  }
}

const expA = runExperimentBatch({
  experimentId: 'experimentA',
  baseConfig: DEFAULT_CONFIG,
  seedCount: 20,
  baseSeed: 1001,
  tickLimit: 20_000,
  includeConditionA3: true,
});

if (!expA) throw new Error('Experiment A failed');
printSummary('Experiment A — Co-evolution vs One-Sided Evolution', expA);

const expB = runExperimentBatch({
  experimentId: 'experimentB',
  baseConfig: DEFAULT_CONFIG,
  seedCount: 20,
  baseSeed: 1001,
  tickLimit: 20_000,
});

if (!expB) throw new Error('Experiment B failed');
printSummary('Experiment B — Tournament vs Roulette Selection', expB);
