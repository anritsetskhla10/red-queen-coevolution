import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, GENE_NAMES, cloneConfig } from '../src/sim/config';
import { MAX_GA_EVENT_LOG } from '../src/sim/gaEvents';
import { World } from '../src/sim/world';

describe('M10.6: Zero-overhead GA event log', () => {
  it('allocates zero events when disabled and preserves exact determinism when enabled', () => {
    const cfg = cloneConfig(DEFAULT_CONFIG);
    const worldOff = new World(cfg, 606);
    const worldOn = new World(cfg, 606);
    worldOn.eventLogEnabled = true;

    expect(worldOff.eventLogEnabled).toBe(false);

    for (let t = 0; t < 400; t++) {
      worldOff.step();
      worldOn.step();
    }

    // Zero events allocated when disabled
    expect(worldOff.eventLog.length).toBe(0);
    expect(worldOff.eventCounters).toEqual({
      selection: 0,
      crossover: 0,
      mutation: 0,
      birth: 0,
      death: 0,
    });

    // Exact bit-for-bit determinism regardless of logging flag
    expect(worldOn.animals).toEqual(worldOff.animals);
    expect(worldOn.stats).toEqual(worldOff.stats);
    expect(worldOn.metrics).toEqual(worldOff.metrics);

    // Enabled world captures bounded events (<= 200) and non-zero counters across all types
    expect(worldOn.eventLog.length).toBeGreaterThan(0);
    expect(worldOn.eventLog.length).toBeLessThanOrEqual(MAX_GA_EVENT_LOG);
    expect(worldOn.eventCounters.selection).toBeGreaterThan(0);
    expect(worldOn.eventCounters.crossover).toBeGreaterThan(0);
    expect(worldOn.eventCounters.mutation).toBeGreaterThan(0);
    expect(worldOn.eventCounters.birth).toBeGreaterThan(0);
    expect(worldOn.eventCounters.death).toBeGreaterThan(0);

    const crossoverEv = worldOn.eventLog.find((e) => e.type === 'crossover');
    if (crossoverEv && crossoverEv.type === 'crossover') {
      expect(crossoverEv.sources.length).toBe(GENE_NAMES.length);
    }
  });
});
