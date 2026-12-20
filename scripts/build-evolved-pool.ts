import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { captureTopArchive } from '../src/sim/ciao';
import { DEFAULT_CONFIG, cloneConfig } from '../src/sim/config';
import { TUNING_SEEDS, assertTuningSeedsOnly } from '../src/sim/experiment';
import { Genome } from '../src/sim/genome';
import { World } from '../src/sim/world';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../src/sim/data');

assertTuningSeedsOnly(TUNING_SEEDS);

const TICKS = 20_000;
const TOP_PER_RUN = 20;

const foxPool: Genome[] = [];
const rabbitPool: Genome[] = [];
let survivingRuns = 0;

const t0 = performance.now();
for (const seed of TUNING_SEEDS) {
  const cfg = cloneConfig(DEFAULT_CONFIG);
  cfg.metricsInterval = 0;
  const world = new World(cfg, seed);

  for (let t = 0; t < TICKS; t++) {
    world.step();
    if (
      world.extinction.foxExtinctionTick !== null ||
      world.extinction.rabbitExtinctionTick !== null
    ) {
      break;
    }
  }

  if (
    world.extinction.foxExtinctionTick === null &&
    world.extinction.rabbitExtinctionTick === null
  ) {
    survivingRuns++;
    const foxSnap = captureTopArchive(world.animals, 'fox', cfg, world.tick, TOP_PER_RUN);
    const rabbitSnap = captureTopArchive(world.animals, 'rabbit', cfg, world.tick, TOP_PER_RUN);
    if (foxSnap) foxPool.push(...foxSnap.genomes);
    if (rabbitSnap) rabbitPool.push(...rabbitSnap.genomes);
  }
}

mkdirSync(outDir, { recursive: true });
writeFileSync(
  resolve(outDir, 'evolvedFoxPool.json'),
  `${JSON.stringify(
    {
      generatedFromSeeds: [...TUNING_SEEDS],
      survivingRuns,
      ticks: TICKS,
      count: foxPool.length,
      genomes: foxPool,
    },
    null,
    2,
  )}\n`,
  'utf-8',
);

writeFileSync(
  resolve(outDir, 'evolvedRabbitPool.json'),
  `${JSON.stringify(
    {
      generatedFromSeeds: [...TUNING_SEEDS],
      survivingRuns,
      ticks: TICKS,
      count: rabbitPool.length,
      genomes: rabbitPool,
    },
    null,
    2,
  )}\n`,
  'utf-8',
);

const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
console.log(
  `Saved evolvedFoxPool.json (${foxPool.length} genomes) and evolvedRabbitPool.json (${rabbitPool.length} genomes) from ${survivingRuns}/${TUNING_SEEDS.length} surviving tuning runs in ${elapsed}s.`,
);
