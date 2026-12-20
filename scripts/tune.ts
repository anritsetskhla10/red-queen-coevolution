import { DEFAULT_CONFIG, SimConfig, cloneConfig } from '../src/sim/config';
import { MetricsSample } from '../src/sim/metrics';
import { World } from '../src/sim/world';

interface RunResult {
  seed: number;
  coexistenceTicks: number;
  foxExtinct: boolean;
  rabbitExtinct: boolean;
  finalFoxes: number;
  finalRabbits: number;
  maxFoxes: number;
  maxRabbits: number;
  oscillationPairs: number;
  rabbitAmp: number;
  foxAmp: number;
  finalFoxDiv: number;
  finalRabbitDiv: number;
  finalFoxSpeed: number;
  finalFoxVision: number;
  finalFoxSize: number;
  finalRabbitSpeed: number;
  finalRabbitVision: number;
  finalRabbitSize: number;
  finalRabbitFlee: number;
  ticksExecuted: number;
}

function movingAverage(values: number[], window: number): number[] {
  const out = new Array<number>(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= window) sum -= values[i - window];
    out[i] = sum / Math.min(i + 1, window);
  }
  return out;
}

function findPeaks(
  series: number[],
  minSep: number,
  minProm: number,
  promWindow: number,
): number[] {
  const peaks: number[] = [];
  for (let i = 2; i < series.length - 2; i++) {
    const v = series[i];
    if (v >= series[i - 1] && v >= series[i - 2] && v > series[i + 1] && v >= series[i + 2]) {
      const leftStart = Math.max(0, i - promWindow);
      const rightEnd = Math.min(series.length - 1, i + promWindow);
      let leftMin = v;
      for (let j = leftStart; j < i; j++) leftMin = Math.min(leftMin, series[j]);
      let rightMin = v;
      for (let j = i + 1; j <= rightEnd; j++) rightMin = Math.min(rightMin, series[j]);
      const prom = v - Math.max(leftMin, rightMin);
      if (prom >= minProm) {
        if (peaks.length === 0 || i - peaks[peaks.length - 1] >= minSep) {
          peaks.push(i);
        } else if (v > series[peaks[peaks.length - 1]]) {
          peaks[peaks.length - 1] = i;
        }
      }
    }
  }
  return peaks;
}

function countPredatorPreyCycles(samples: readonly MetricsSample[]): number {
  if (samples.length < 40) return 0;
  const rabbits = movingAverage(
    samples.map((s) => s.rabbitCount),
    20,
  );
  const foxes = movingAverage(
    samples.map((s) => s.foxCount),
    20,
  );

  const rPeaks = findPeaks(rabbits, 80, 15, 180);
  const fPeaks = findPeaks(foxes, 80, 5, 180);

  let pairs = 0;
  let fIdx = 0;
  for (const rp of rPeaks) {
    while (fIdx < fPeaks.length && fPeaks[fIdx] <= rp + 5) {
      fIdx++;
    }
    if (fIdx < fPeaks.length && fPeaks[fIdx] - rp <= 250) {
      pairs++;
      fIdx++;
    }
  }
  return pairs;
}

function runSingle(config: SimConfig, seed: number, maxTicks: number): RunResult {
  const world = new World(config, seed);
  let maxFoxes = 0;
  let maxRabbits = 0;

  let ticksExecuted = 0;
  for (let t = 0; t < maxTicks; t++) {
    world.step();
    ticksExecuted++;
    if (world.extinction.foxExtinctionTick !== null || world.extinction.rabbitExtinctionTick !== null) {
      break;
    }
  }

  for (const s of world.metrics) {
    if (s.foxCount > maxFoxes) maxFoxes = s.foxCount;
    if (s.rabbitCount > maxRabbits) maxRabbits = s.rabbitCount;
  }

  const fExt = world.extinction.foxExtinctionTick;
  const rExt = world.extinction.rabbitExtinctionTick;
  const coexistenceTicks = Math.min(fExt ?? maxTicks, rExt ?? maxTicks);

  const last = world.getLatestMetrics();
  const liveCounts = world.getSpeciesCounts();
  const steady = world.metrics.filter((s) => s.tick >= 500);
  const rVals = steady.map((s) => s.rabbitCount);
  const fVals = steady.map((s) => s.foxCount);
  const rabbitAmp = rVals.length > 0 ? Math.max(...rVals) - Math.min(...rVals) : 0;
  const foxAmp = fVals.length > 0 ? Math.max(...fVals) - Math.min(...fVals) : 0;

  return {
    seed,
    coexistenceTicks,
    foxExtinct: fExt !== null,
    rabbitExtinct: rExt !== null,
    finalFoxes: liveCounts.foxes,
    finalRabbits: liveCounts.rabbits,
    maxFoxes,
    maxRabbits,
    oscillationPairs: countPredatorPreyCycles(world.metrics),
    rabbitAmp,
    foxAmp,
    finalFoxDiv: last.fox.diversityIndex,
    finalRabbitDiv: last.rabbit.diversityIndex,
    finalFoxSpeed: last.fox.genes.speed.mean,
    finalFoxVision: last.fox.genes.visionRadius.mean,
    finalFoxSize: last.fox.genes.size.mean,
    finalRabbitSpeed: last.rabbit.genes.speed.mean,
    finalRabbitVision: last.rabbit.genes.visionRadius.mean,
    finalRabbitSize: last.rabbit.genes.size.mean,
    finalRabbitFlee: last.rabbit.genes.fleeWeight.mean,
    ticksExecuted,
  };
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function summarize(name: string, results: RunResult[], maxTicks: number): void {
  const survived = results.filter((r) => r.coexistenceTicks >= maxTicks);
  const foxExt = results.filter((r) => r.foxExtinct).length;
  const rabbitExt = results.filter((r) => r.rabbitExtinct).length;
  const medCoex = median(results.map((r) => r.coexistenceTicks));
  const medCycles = median(results.map((r) => r.oscillationPairs));
  const medRAmp = median(results.map((r) => r.rabbitAmp));
  const medFAmp = median(results.map((r) => r.foxAmp));
  const medFDiv = median(survived.map((r) => r.finalFoxDiv));
  const medRDiv = median(survived.map((r) => r.finalRabbitDiv));

  console.log(`\n=== ${name} (${results.length} seeds, ${maxTicks} ticks) ===`);
  console.log(
    `Coexistence: ${survived.length}/${results.length} (${((survived.length / results.length) * 100).toFixed(0)}%) | Fox ext: ${foxExt}, Rabbit ext: ${rabbitExt} | Median coex: ${medCoex}`,
  );
  console.log(
    `Median cycles: ${medCycles} | Median amp (R/F): ${medRAmp.toFixed(0)} / ${medFAmp.toFixed(0)} | Final div (F/R): ${medFDiv.toFixed(3)} / ${medRDiv.toFixed(3)}`,
  );

  if (survived.length > 0) {
    const avg = (fn: (r: RunResult) => number) =>
      survived.reduce((s, r) => s + fn(r), 0) / survived.length;
    console.log(
      `Surviving final fox genes    -> speed=${avg((r) => r.finalFoxSpeed).toFixed(2)}, vision=${avg((r) => r.finalFoxVision).toFixed(1)}, size=${avg((r) => r.finalFoxSize).toFixed(2)}`,
    );
    console.log(
      `Surviving final rabbit genes -> speed=${avg((r) => r.finalRabbitSpeed).toFixed(2)}, vision=${avg((r) => r.finalRabbitVision).toFixed(1)}, size=${avg((r) => r.finalRabbitSize).toFixed(2)}, flee=${avg((r) => r.finalRabbitFlee).toFixed(2)}`,
    );
  }

  for (const r of results) {
    const status = r.coexistenceTicks >= maxTicks ? 'OK  ' : r.foxExtinct ? 'FEXT' : 'REXT';
    console.log(
      `  seed=${String(r.seed).padStart(4)} | ${status} @ ${String(r.coexistenceTicks).padStart(5)} | end(F/R)=${String(r.finalFoxes).padStart(3)}/${String(r.finalRabbits).padStart(3)} | max(F/R)=${String(r.maxFoxes).padStart(3)}/${String(r.maxRabbits).padStart(3)} | cycles=${r.oscillationPairs} | amp=${r.rabbitAmp}/${r.foxAmp}`,
    );
  }
}

const SEEDS = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];
const MAX_TICKS = 20_000;

const t0 = performance.now();
let totalTicks = 0;

const a1Cfg = cloneConfig(DEFAULT_CONFIG);
const a1Res = SEEDS.map((s) => {
  const r = runSingle(a1Cfg, s, MAX_TICKS);
  totalTicks += r.ticksExecuted;
  return r;
});
summarize('A1: Co-evolution (Both Evolving, Tournament)', a1Res, MAX_TICKS);

const a2Cfg = cloneConfig(DEFAULT_CONFIG);
a2Cfg.rabbit.evolutionMode = 'frozen';
const a2Res = SEEDS.map((s) => {
  const r = runSingle(a2Cfg, s, MAX_TICKS);
  totalTicks += r.ticksExecuted;
  return r;
});
summarize('A2: One-sided (Foxes Evolving, Rabbits Frozen)', a2Res, MAX_TICKS);

const b2Cfg = cloneConfig(DEFAULT_CONFIG);
b2Cfg.selectionOperator = 'roulette';
const b2Res = SEEDS.map((s) => {
  const r = runSingle(b2Cfg, s, MAX_TICKS);
  totalTicks += r.ticksExecuted;
  return r;
});
summarize('B2: Co-evolution (Both Evolving, Roulette)', b2Res, MAX_TICKS);

const elapsedSec = (performance.now() - t0) / 1000;
console.log(
  `\nTotal ticks: ${totalTicks.toLocaleString()} in ${elapsedSec.toFixed(2)}s (${Math.round(totalTicks / elapsedSec).toLocaleString()} ticks/sec)`,
);
