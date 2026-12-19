import { DEFAULT_CONFIG, SimConfig, cloneConfig } from '../src/sim/config';
import { MetricsSample } from '../src/sim/metrics';
import { World } from '../src/sim/world';

interface RunResult {
  seed: number;
  coexistenceTicks: number;
  wolfExtinct: boolean;
  rabbitExtinct: boolean;
  finalWolves: number;
  finalRabbits: number;
  maxWolves: number;
  maxRabbits: number;
  oscillationPairs: number;
  rabbitAmp: number;
  wolfAmp: number;
  finalWolfDiv: number;
  finalRabbitDiv: number;
  finalWolfSpeed: number;
  finalWolfVision: number;
  finalWolfSize: number;
  finalRabbitSpeed: number;
  finalRabbitVision: number;
  finalRabbitSize: number;
  finalRabbitFlee: number;
  ticksExecuted: number;
}

/** Smooths a time series with a simple moving average window to detect ecological peaks. */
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

/** Finds local peaks separated by at least `minSep` samples with prominence >= `minProm` over `promWindow`. */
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
  const wolves = movingAverage(
    samples.map((s) => s.wolfCount),
    20,
  );

  // Min separation: 80 samples (800 ticks); prominence window: 180 samples (1800 ticks)
  const rPeaks = findPeaks(rabbits, 80, 15, 180);
  const wPeaks = findPeaks(wolves, 80, 5, 180);

  let pairs = 0;
  let wIdx = 0;
  for (const rp of rPeaks) {
    while (wIdx < wPeaks.length && wPeaks[wIdx] <= rp + 5) {
      wIdx++;
    }
    // Delayed wolf peak within 50..2500 ticks (5..250 samples) after rabbit peak
    if (wIdx < wPeaks.length && wPeaks[wIdx] - rp <= 250) {
      pairs++;
      wIdx++;
    }
  }
  return pairs;
}

function runSingle(config: SimConfig, seed: number, maxTicks: number): RunResult {
  const world = new World(config, seed);
  let maxWolves = 0;
  let maxRabbits = 0;

  let ticksExecuted = 0;
  for (let t = 0; t < maxTicks; t++) {
    world.step();
    ticksExecuted++;
    if (world.extinction.wolfExtinctionTick !== null || world.extinction.rabbitExtinctionTick !== null) {
      break;
    }
  }

  for (const s of world.metrics) {
    if (s.wolfCount > maxWolves) maxWolves = s.wolfCount;
    if (s.rabbitCount > maxRabbits) maxRabbits = s.rabbitCount;
  }

  const wExt = world.extinction.wolfExtinctionTick;
  const rExt = world.extinction.rabbitExtinctionTick;
  const coexistenceTicks = Math.min(wExt ?? maxTicks, rExt ?? maxTicks);

  const last = world.getLatestMetrics();
  const liveCounts = world.getSpeciesCounts();
  // Measure oscillation amplitude over surviving window (after initial 500-tick transient)
  const steady = world.metrics.filter((s) => s.tick >= 500);
  const rVals = steady.map((s) => s.rabbitCount);
  const wVals = steady.map((s) => s.wolfCount);
  const rabbitAmp = rVals.length > 0 ? Math.max(...rVals) - Math.min(...rVals) : 0;
  const wolfAmp = wVals.length > 0 ? Math.max(...wVals) - Math.min(...wVals) : 0;

  return {
    seed,
    coexistenceTicks,
    wolfExtinct: wExt !== null,
    rabbitExtinct: rExt !== null,
    finalWolves: liveCounts.wolves,
    finalRabbits: liveCounts.rabbits,
    maxWolves,
    maxRabbits,
    oscillationPairs: countPredatorPreyCycles(world.metrics),
    rabbitAmp,
    wolfAmp,
    finalWolfDiv: last.wolf.diversityIndex,
    finalRabbitDiv: last.rabbit.diversityIndex,
    finalWolfSpeed: last.wolf.genes.speed.mean,
    finalWolfVision: last.wolf.genes.visionRadius.mean,
    finalWolfSize: last.wolf.genes.size.mean,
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
  const wolfExt = results.filter((r) => r.wolfExtinct).length;
  const rabbitExt = results.filter((r) => r.rabbitExtinct).length;
  const medCoex = median(results.map((r) => r.coexistenceTicks));
  const medCycles = median(results.map((r) => r.oscillationPairs));
  const medRAmp = median(results.map((r) => r.rabbitAmp));
  const medWAmp = median(results.map((r) => r.wolfAmp));
  const medWDiv = median(survived.map((r) => r.finalWolfDiv));
  const medRDiv = median(survived.map((r) => r.finalRabbitDiv));

  console.log(`\n=== ${name} (${results.length} seeds, ${maxTicks} ticks) ===`);
  console.log(
    `Coexistence: ${survived.length}/${results.length} (${((survived.length / results.length) * 100).toFixed(0)}%) | Wolf ext: ${wolfExt}, Rabbit ext: ${rabbitExt} | Median coex: ${medCoex}`,
  );
  console.log(
    `Median cycles: ${medCycles} | Median amp (R/W): ${medRAmp.toFixed(0)} / ${medWAmp.toFixed(0)} | Final div (W/R): ${medWDiv.toFixed(3)} / ${medRDiv.toFixed(3)}`,
  );

  if (survived.length > 0) {
    const avg = (fn: (r: RunResult) => number) =>
      survived.reduce((s, r) => s + fn(r), 0) / survived.length;
    console.log(
      `Surviving final wolf genes   -> speed=${avg((r) => r.finalWolfSpeed).toFixed(2)}, vision=${avg((r) => r.finalWolfVision).toFixed(1)}, size=${avg((r) => r.finalWolfSize).toFixed(2)}`,
    );
    console.log(
      `Surviving final rabbit genes -> speed=${avg((r) => r.finalRabbitSpeed).toFixed(2)}, vision=${avg((r) => r.finalRabbitVision).toFixed(1)}, size=${avg((r) => r.finalRabbitSize).toFixed(2)}, flee=${avg((r) => r.finalRabbitFlee).toFixed(2)}`,
    );
  }

  for (const r of results) {
    const status = r.coexistenceTicks >= maxTicks ? 'OK  ' : r.wolfExtinct ? 'WEXT' : 'REXT';
    console.log(
      `  seed=${String(r.seed).padStart(4)} | ${status} @ ${String(r.coexistenceTicks).padStart(5)} | end(W/R)=${String(r.finalWolves).padStart(3)}/${String(r.finalRabbits).padStart(3)} | max(W/R)=${String(r.maxWolves).padStart(3)}/${String(r.maxRabbits).padStart(3)} | cycles=${r.oscillationPairs} | amp=${r.rabbitAmp}/${r.wolfAmp}`,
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
summarize('A2: One-sided (Wolves Evolving, Rabbits Frozen)', a2Res, MAX_TICKS);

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
