import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, GENE_NAMES, cloneConfig } from '../src/sim/config';
import { metricsToCsv } from '../src/sim/metrics';
import { World } from '../src/sim/world';

describe('M3: Steady-state GA reproduction and metrics', () => {
  it('reproduces deterministically with generation tracking, metrics, and CSV export', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    const worldA = new World(cfg, 101);
    const worldB = new World(cfg, 101);

    for (let t = 0; t < 600; t++) {
      worldA.step();
      worldB.step();
    }

    expect(worldA.animals).toEqual(worldB.animals);
    expect(worldA.metrics).toEqual(worldB.metrics);
    expect(worldA.stats).toEqual(worldB.stats);

    // Sampled at tick 0 plus every 10 ticks -> 61 samples
    expect(worldA.metrics.length).toBe(61);
    expect(worldA.metrics[0].tick).toBe(0);
    expect(worldA.metrics[60].tick).toBe(600);

    // Reproduction should have produced generation > 1 animals
    expect(worldA.stats.totalRabbitBirths + worldA.stats.totalWolfBirths).toBeGreaterThan(0);
    const maxGen = worldA.animals.reduce((m, a) => Math.max(m, a.generation), 1);
    expect(maxGen).toBeGreaterThan(1);

    const csv = metricsToCsv(worldA.metrics);
    const lines = csv.split('\n');
    expect(lines.length).toBe(62);
    expect(lines[0]).toContain('wolfCount,rabbitCount,availableBerries');
  });

  it('tracks asexual fallback births when animals are isolated', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.initialRabbits = 1;
    cfg.initialWolves = 0;
    cfg.initialBerries = 400;
    cfg.berryRegrowTicks = 30;
    cfg.rabbit.initialEnergyRatio = 0.95;
    cfg.rabbit.reproThreshold = 0.5;
    cfg.rabbit.reproCooldown = 20;

    const world = new World(cfg, 55);
    // Step a few ticks; lone rabbit has no mate candidates and must reproduce asexually
    for (let t = 0; t < 30; t++) {
      world.step();
    }

    expect(world.stats.asexualRabbitBirths).toBeGreaterThan(0);
    expect(world.stats.asexualBirths).toBe(
      world.stats.asexualRabbitBirths + world.stats.asexualWolfBirths,
    );
  });

  it('keeps gene means within the initial distribution 95% interval over 5000 ticks in frozen mode', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.initialRabbits = 120;
    cfg.initialWolves = 0; // Isolate rabbit frozen distribution over 5000 ticks
    cfg.initialBerries = 90;
    cfg.berryRegrowTicks = 240;
    cfg.rabbit.evolutionMode = 'frozen';
    cfg.rabbit.reproCooldown = 140;
    cfg.rabbit.baseMetabolism = 0.08;
    // Mild metabolic slope so standing adult means reflect the frozen newborn pool
    cfg.rabbit.kMove = 0.005;
    cfg.rabbit.kVision = 0.00015;

    const world = new World(cfg, 2026);
    const initial = world.metrics[0].rabbit;

    for (let t = 0; t < 5000; t++) {
      world.step();
    }

    const final = world.getLatestMetrics().rabbit;
    expect(final.count).toBeGreaterThan(25);
    expect(final.meanGeneration).toBeGreaterThan(5);

    for (const gene of GENE_NAMES) {
      const initMean = initial.genes[gene].mean;
      const initStd = initial.genes[gene].std;
      const lower95 = initMean - 1.96 * initStd;
      const upper95 = initMean + 1.96 * initStd;
      expect(final.genes[gene].mean).toBeGreaterThanOrEqual(lower95);
      expect(final.genes[gene].mean).toBeLessThanOrEqual(upper95);
    }
  }, 15_000);

  it('increases mean speed under strong artificial selection on speed in evolving mode', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.initialRabbits = 140;
    cfg.initialWolves = 0;
    cfg.initialBerries = 110; // Scarcity rewards fast foragers
    cfg.berryNutrition = 55;
    cfg.berryRegrowTicks = 220;
    cfg.mutationRate = 0.2;
    cfg.mutationSigma = 0.12;
    cfg.rabbit.evolutionMode = 'evolving';
    // Remove movement cost penalty so higher speed strictly improves foraging & fitness
    cfg.rabbit.kMove = 0;
    cfg.rabbit.baseMetabolism = 0.11;
    cfg.rabbit.reproCooldown = 60;
    cfg.rabbit.reproThreshold = 0.65;
    cfg.rabbit.reproCost = 28;
    cfg.rabbit.maxAge = 900;

    const world = new World(cfg, 7777);
    const initialMeanSpeed = world.metrics[0].rabbit.genes.speed.mean;

    for (let t = 0; t < 4000; t++) {
      world.step();
    }

    const final = world.getLatestMetrics().rabbit;
    expect(final.count).toBeGreaterThan(20);
    expect(final.genes.speed.mean).toBeGreaterThan(initialMeanSpeed + 0.25);
  });
});
