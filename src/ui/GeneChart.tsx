import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import { en } from '../i18n/en';
import { GENE_NAMES, GeneName } from '../sim/config';
import { useSimStore } from '../store/simStore';

export function GeneChart() {
  const uiVersion = useSimStore((s) => s.uiVersion);
  const world = useSimStore((s) => s.world);
  const selectedGene = useSimStore((s) => s.selectedGene);
  const setSelectedGene = useSimStore((s) => s.setSelectedGene);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const plotRef = useRef<uPlot | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(260, host.clientWidth || 380);
    const wolfRange = world.config.wolf.geneRanges[selectedGene];
    const rabbitRange = world.config.rabbit.geneRanges[selectedGene];
    const minVal = Math.min(wolfRange.min, rabbitRange.min);
    const maxVal = Math.max(wolfRange.max, rabbitRange.max);

    const opts: uPlot.Options = {
      width,
      height: 185,
      scales: {
        x: { time: false },
        y: { range: [minVal, maxVal] },
      },
      axes: [
        {
          stroke: '#8ea1b5',
          grid: { stroke: 'rgba(148, 163, 184, 0.1)', width: 1 },
          ticks: { stroke: 'rgba(148, 163, 184, 0.2)' },
          font: '10px ui-monospace, monospace',
        },
        {
          stroke: '#8ea1b5',
          grid: { stroke: 'rgba(148, 163, 184, 0.1)', width: 1 },
          ticks: { stroke: 'rgba(148, 163, 184, 0.2)' },
          font: '10px ui-monospace, monospace',
          size: 44,
        },
      ],
      bands: [
        { series: [2, 3], fill: 'rgba(56, 189, 248, 0.16)' },
        { series: [5, 6], fill: 'rgba(249, 115, 22, 0.16)' },
      ],
      series: [
        { label: en.tickLabel },
        { label: `${en.speciesRabbit} μ`, stroke: '#38bdf8', width: 2 },
        { label: 'R +σ', stroke: 'transparent', width: 0, show: true, points: { show: false } },
        { label: 'R -σ', stroke: 'transparent', width: 0, show: true, points: { show: false } },
        { label: `${en.speciesWolf} μ`, stroke: '#f97316', width: 2 },
        { label: 'W +σ', stroke: 'transparent', width: 0, show: true, points: { show: false } },
        { label: 'W -σ', stroke: 'transparent', width: 0, show: true, points: { show: false } },
      ],
      cursor: { drag: { x: false, y: false } },
    };

    const plot = new uPlot(opts, [[0], [0], [0], [0], [0], [0], [0]], host);
    plotRef.current = plot;

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && plotRef.current) {
        const w = Math.max(260, Math.floor(entry.contentRect.width));
        plotRef.current.setSize({ width: w, height: 185 });
      }
    });
    ro.observe(host);

    return () => {
      ro.disconnect();
      plot.destroy();
      plotRef.current = null;
    };
  }, [selectedGene, world.config]);

  useEffect(() => {
    const plot = plotRef.current;
    const samples = world.metrics;
    if (!plot || samples.length === 0) return;

    const wolfRange = world.config.wolf.geneRanges[selectedGene];
    const rabbitRange = world.config.rabbit.geneRanges[selectedGene];
    const n = samples.length;

    const ticks = new Float64Array(n);
    const rMean = new Array<number | null>(n);
    const rHi = new Array<number | null>(n);
    const rLo = new Array<number | null>(n);
    const wMean = new Array<number | null>(n);
    const wHi = new Array<number | null>(n);
    const wLo = new Array<number | null>(n);

    for (let i = 0; i < n; i++) {
      const s = samples[i];
      ticks[i] = s.tick;

      if (s.rabbitCount > 0) {
        const g = s.rabbit.genes[selectedGene];
        rMean[i] = g.mean;
        rHi[i] = Math.min(rabbitRange.max, g.mean + g.std);
        rLo[i] = Math.max(rabbitRange.min, g.mean - g.std);
      } else {
        rMean[i] = null;
        rHi[i] = null;
        rLo[i] = null;
      }

      if (s.wolfCount > 0) {
        const g = s.wolf.genes[selectedGene];
        wMean[i] = g.mean;
        wHi[i] = Math.min(wolfRange.max, g.mean + g.std);
        wLo[i] = Math.max(wolfRange.min, g.mean - g.std);
      } else {
        wMean[i] = null;
        wHi[i] = null;
        wLo[i] = null;
      }
    }

    plot.setData([ticks, rMean, rHi, rLo, wMean, wHi, wLo]);
  }, [world, selectedGene, uiVersion]);

  return (
    <section className="panel-card">
      <div className="field-row">
        <h2 className="panel-card-title">{en.geneChartTitle}</h2>
        <select
          aria-label={en.selectGeneLabel}
          value={selectedGene}
          onChange={(e) => setSelectedGene(e.target.value as GeneName)}
        >
          {GENE_NAMES.map((gene) => (
            <option key={gene} value={gene}>
              {en.genes[gene]}
            </option>
          ))}
        </select>
      </div>
      <div ref={hostRef} className="chart-container" />
    </section>
  );
}
