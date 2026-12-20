import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CIAO_ARCHIVE_INTERVAL,
  CIAO_MAX_POSSIBLE_SCORE,
  CiaoAggregateResult,
  CiaoMatrixResult,
  averageCiaoMatrices,
  binomialSignTest,
  computeCiaoMatrix,
} from '../src/sim/ciao';
import { DEFAULT_CONFIG, cloneConfig } from '../src/sim/config';
import { EVAL_SEEDS, computeQuartiles } from '../src/sim/experiment';
import { World } from '../src/sim/world';

interface ShardItem {
  seed: number;
  matrix: CiaoMatrixResult;
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const scratchDir = resolve(__dirname, '../.ciao-shards');
const outPath = resolve(__dirname, '../src/sim/data/evalCiaoAverage.json');

const shardArg = process.argv.find((a) => a.startsWith('--shard='))?.split('=')[1];
const mergeArg = process.argv.includes('--merge');

if (mergeArg) {
  const shardCount = Number(process.argv.find((a) => a.startsWith('--shards='))?.split('=')[1] ?? 4);
  const items: ShardItem[] = [];
  for (let i = 0; i < shardCount; i++) {
    const raw = readFileSync(resolve(scratchDir, `shard-${i}.json`), 'utf-8');
    items.push(...(JSON.parse(raw) as ShardItem[]));
  }
  items.sort((a, b) => a.seed - b.seed);

  const matrices = items.map((x) => x.matrix);
  const seeds = items.map((x) => x.seed);
  const foxSlopes = matrices.map((m) => m.foxProgressSlope);
  const rabSlopes = matrices.map((m) => m.rabbitDefenseSlope);
  const maxObserved = Math.max(...matrices.map((m) => m.maxScore));
  const averaged = averageCiaoMatrices(matrices);
  const foxSign = binomialSignTest(foxSlopes);
  const rabSign = binomialSignTest(rabSlopes);

  const result: CiaoAggregateResult = {
    seedCount: items.length,
    seeds,
    maxObservedScore: maxObserved,
    maxPossibleScore: CIAO_MAX_POSSIBLE_SCORE,
    ceilingRatio: maxObserved / CIAO_MAX_POSSIBLE_SCORE,
    foxProgressSlopes: foxSlopes,
    rabbitDefenseSlopes: rabSlopes,
    foxSignTest: foxSign,
    rabbitSignTest: rabSign,
    averagedMatrix: averaged,
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`, 'utf-8');

  const foxQ = computeQuartiles(foxSlopes);
  const rabQ = computeQuartiles(rabSlopes);

  console.log(`\n=== Full-Coverage CIAO Evaluation (ALL Surviving A1 EVAL_SEEDS) ===`);
  console.log(`Surviving seeds: ${items.length} / ${EVAL_SEEDS.length}`);
  console.log(
    `Max observed score: ${maxObserved.toFixed(2)} / ${CIAO_MAX_POSSIBLE_SCORE.toFixed(2)} (${(result.ceilingRatio * 100).toFixed(1)}% of ceiling)`,
  );
  console.log(
    `foxProgressSlope   -> median: ${foxQ.median >= 0 ? '+' : ''}${foxQ.median.toFixed(4)}, IQR: ${foxQ.iqr.toFixed(4)} | Sign test (>0): ${foxSign.positiveCount}/${foxSign.nNonZero} (zeros=${foxSign.zeroCount}), binomial p=${foxSign.pValue.toFixed(6)}`,
  );
  console.log(
    `rabbitDefenseSlope -> median: ${rabQ.median >= 0 ? '+' : ''}${rabQ.median.toFixed(4)}, IQR: ${rabQ.iqr.toFixed(4)} | Sign test (<0): ${rabSign.negativeCount}/${rabSign.nNonZero} (zeros=${rabSign.zeroCount}), binomial p=${rabSign.pValue.toFixed(6)}`,
  );
  const nR = averaged.foxTicks.length;
  const nC = averaged.rabbitTicks.length;
  console.log(
    `Averaged matrix corners: Fox(0) vs Rab(0)=${averaged.scores[0][0].toFixed(2)}, Fox(20k) vs Rab(0)=${averaged.scores[nR - 1][0].toFixed(2)}, Fox(0) vs Rab(20k)=${averaged.scores[0][nC - 1].toFixed(2)}, Fox(20k) vs Rab(20k)=${averaged.scores[nR - 1][nC - 1].toFixed(2)} | avgFoxSlope=${averaged.foxProgressSlope.toFixed(4)}, avgRabSlope=${averaged.rabbitDefenseSlope.toFixed(4)}`,
  );
  console.log(`Saved averaged CIAO dataset to ${outPath}`);
} else {
  let shardIdx = 0;
  let shardTotal = 1;
  if (shardArg) {
    const [idxStr, totStr] = shardArg.split('/');
    shardIdx = Number(idxStr);
    shardTotal = Number(totStr);
  }

  const cfg = cloneConfig(DEFAULT_CONFIG);
  cfg.metricsInterval = 0;
  const shardItems: ShardItem[] = [];

  for (let i = 0; i < EVAL_SEEDS.length; i++) {
    if (i % shardTotal !== shardIdx) continue;
    const seed = EVAL_SEEDS[i];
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

    const matrix = computeCiaoMatrix(world.foxArchives, world.rabbitArchives, cfg, 4242);
    shardItems.push({ seed, matrix });
    console.log(
      `[shard ${shardIdx}/${shardTotal}] seed=${seed} max=${matrix.maxScore.toFixed(2)}/${CIAO_MAX_POSSIBLE_SCORE} (${((matrix.maxScore / CIAO_MAX_POSSIBLE_SCORE) * 100).toFixed(1)}%) foxSlope=${matrix.foxProgressSlope.toFixed(4)} rabSlope=${matrix.rabbitDefenseSlope.toFixed(4)}`,
    );
  }

  mkdirSync(scratchDir, { recursive: true });
  writeFileSync(
    resolve(scratchDir, `shard-${shardIdx}.json`),
    JSON.stringify(shardItems),
    'utf-8',
  );
  console.log(`[shard ${shardIdx}/${shardTotal}] Done (${shardItems.length} surviving seeds).`);
}
