import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import { GENE_NAMES, GeneName } from '../sim/config';
import { useSimStore, useStrings } from '../store/simStore';

export function GeneChart() {
  const t = useStrings();
  const locale = useSimStore((s) => s.locale);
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
    const foxRange = world.config.fox.geneRanges[selectedGene];
    const rabbitRange = world.config.rabbit.geneRanges[selectedGene];
    const minVal = Math.min(foxRange.min, rabbitRange.min);
    const maxVal = Math.max(foxRange.max, rabbitRange.max);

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
        { label: t.tickLabel },
        { label: t.seriesRabbitMean, stroke: '#38bdf8', width: 2 },
        { label: t.seriesRabbitHi, stroke: 'transparent', width: 0, show: true, points: { show: false } },
        { label: t.seriesRabbitLo, stroke: 'transparent', width: 0, show: true, points: { show: false } },
        { label: t.seriesFoxMean, stroke: '#f97316', width: 2 },
        { label: t.seriesFoxHi, stroke: 'transparent', width: 0, show: true, points: { show: false } },
        { label: t.seriesFoxLo, stroke: 'transparent', width: 0, show: true, points: { show: false } },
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
  }, [
    selectedGene,
    world.config,
    locale,
    t.tickLabel,
    t.seriesRabbitMean,
    t.seriesRabbitHi,
    t.seriesRabbitLo,
    t.seriesFoxMean,
    t.seriesFoxHi,
    t.seriesFoxLo,
  ]);

  useEffect(() => {
    const plot = plotRef.current;
    const samples = world.metrics;
    if (!plot || samples.length === 0) return;

    const foxRange = world.config.fox.geneRanges[selectedGene];
    const rabbitRange = world.config.rabbit.geneRanges[selectedGene];
    const n = samples.length;

    const ticks = new Float64Array(n);
    const rMean = new Array<number | null>(n);
    const rHi = new Array<number | null>(n);
    const rLo = new Array<number | null>(n);
    const fMean = new Array<number | null>(n);
    const fHi = new Array<number | null>(n);
    const fLo = new Array<number | null>(n);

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

      if (s.foxCount > 0) {
        const g = s.fox.genes[selectedGene];
        fMean[i] = g.mean;
        fHi[i] = Math.min(foxRange.max, g.mean + g.std);
        fLo[i] = Math.max(foxRange.min, g.mean - g.std);
      } else {
        fMean[i] = null;
        fHi[i] = null;
        fLo[i] = null;
      }
    }

    plot.setData([ticks, rMean, rHi, rLo, fMean, fHi, fLo]);
  }, [world, selectedGene, uiVersion]);

  return (
    <section className="panel-card">
      <div className="field-row">
        <h2 className="panel-card-title">{t.geneChartTitle}</h2>
        <select
          aria-label={t.selectGeneLabel}
          value={selectedGene}
          onChange={(e) => setSelectedGene(e.target.value as GeneName)}
        >
          {GENE_NAMES.map((gene) => (
            <option key={gene} value={gene}>
              {t.genes[gene]}
            </option>
          ))}
        </select>
      </div>
      <div ref={hostRef} className="chart-container" />
    </section>
  );
}
