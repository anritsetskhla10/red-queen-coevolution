import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, cloneConfig } from '../src/sim/config';
import { cloneGenome } from '../src/sim/genome';
import { computeFitness } from '../src/sim/operators';
import { World } from '../src/sim/world';

describe('M10.5: Classic generational GA mode', () => {
  it('keeps population size constant after each epoch when not extinct', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.gaMode = 'generational';
    cfg.epochTicks = 250;
    cfg.elitismCount = 2;
    cfg.initialFoxes = 16;
    cfg.initialRabbits = 80;
    cfg.initialBerries = 180;

    const world = new World(cfg, 123);
    for (let t = 0; t < 250; t++) {
      world.step();
    }

    expect(world.currentEpoch).toBe(2);
    const countsAfterEpoch1 = world.getSpeciesCounts();
    expect(countsAfterEpoch1.foxes).toBe(16);
    expect(countsAfterEpoch1.rabbits).toBe(80);
    expect(world.animals.every((a) => a.generation === 2)).toBe(true);

    for (let t = 0; t < 250; t++) {
      world.step();
    }
    expect(world.currentEpoch).toBe(3);
    const countsAfterEpoch2 = world.getSpeciesCounts();
    expect(countsAfterEpoch2.foxes).toBe(16);
    expect(countsAfterEpoch2.rabbits).toBe(80);
  });

  it('elitism preserves the top 2 genomes verbatim even under extreme mutation', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.gaMode = 'generational';
    cfg.epochTicks = 120;
    cfg.elitismCount = 2;
    cfg.mutationRate = 1.0;
    cfg.mutationSigma = 0.5;
    cfg.initialFoxes = 12;
    cfg.initialRabbits = 60;

    const world = new World(cfg, 456);
    // Step to 1 tick before epoch end to inspect top-2 survivors
    for (let t = 0; t < 119; t++) {
      world.step();
    }

    // Step 1 more tick triggers movement + cull + epoch transition; instead use small 1-tick check
    // by ranking animals right after tick 119's state is stepped? Wait: fitness changes slightly on tick 120.
    // Let's clone the world at tick 119 with generational disabled to read exact tick-120 pre-epoch survivors!
    const probeCfg = cloneConfig(cfg);
    probeCfg.reproductionEnabled = false;
    const probeWorld = new World(probeCfg, 456);
    for (let t = 0; t < 120; t++) {
      probeWorld.step();
    }

    const topTwoOf = (species: 'fox' | 'rabbit') =>
      probeWorld.animals
        .filter((a) => a.species === species && a.energy > 0)
        .map((a) => ({ id: a.id, fitness: computeFitness(a, probeCfg), genome: cloneGenome(a.genome) }))
        .sort((a, b) => (b.fitness !== a.fitness ? b.fitness - a.fitness : a.id - b.id))
        .slice(0, 2);

    const topFoxes = topTwoOf('fox');
    const topRabbits = topTwoOf('rabbit');
    expect(topFoxes.length).toBe(2);
    expect(topRabbits.length).toBe(2);

    // Advance actual generational world through tick 120 (epoch boundary)
    world.step();
    expect(world.currentEpoch).toBe(2);

    const nextFoxGenomes = world.animals.filter((a) => a.species === 'fox').map((a) => a.genome);
    const nextRabbitGenomes = world.animals
      .filter((a) => a.species === 'rabbit')
      .map((a) => a.genome);

    expect(nextFoxGenomes).toContainEqual(topFoxes[0].genome);
    expect(nextFoxGenomes).toContainEqual(topFoxes[1].genome);
    expect(nextRabbitGenomes).toContainEqual(topRabbits[0].genome);
    expect(nextRabbitGenomes).toContainEqual(topRabbits[1].genome);
  });

  it('marks species extinct when fewer than 2 survivors remain at epoch end', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.gaMode = 'generational';
    cfg.epochTicks = 50;
    cfg.initialFoxes = 1; // Only 1 fox -> < 2 survivors at epoch end
    cfg.initialRabbits = 40;

    const world = new World(cfg, 789);
    for (let t = 0; t < 50; t++) {
      world.step();
    }

    expect(world.extinction.foxExtinctionTick).toBe(50);
    expect(world.getSpeciesCounts().foxes).toBe(0);
    expect(world.getSpeciesCounts().rabbits).toBe(40);
  });
});
