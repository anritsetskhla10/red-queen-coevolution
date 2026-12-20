import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import { MetricsSample } from '../sim/metrics';
import { useSimStore, useStrings } from '../store/simStore';

function drawPhasePlot(
  canvas: HTMLCanvasElement,
  samples: readonly MetricsSample[],
  xAxisLabel: string,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = canvas.clientWidth || 380;
  const cssH = canvas.clientHeight || 165;
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#090f14';
  ctx.fillRect(0, 0, cssW, cssH);

  const padL = 38;
  const padR = 14;
  const padT = 12;
  const padB = 26;
  const plotW = Math.max(10, cssW - padL - padR);
  const plotH = Math.max(10, cssH - padT - padB);

  let maxR = 160;
  let maxF = 50;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i].rabbitCount > maxR) maxR = samples[i].rabbitCount;
    if (samples[i].foxCount > maxF) maxF = samples[i].foxCount;
  }
  maxR = Math.ceil(maxR / 20) * 20;
  maxF = Math.ceil(maxF / 10) * 10;

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const gx = padL + (plotW * i) / 4;
    const gy = padT + (plotH * i) / 4;
    ctx.moveTo(gx, padT);
    ctx.lineTo(gx, padT + plotH);
    ctx.moveTo(padL, gy);
    ctx.lineTo(padL + plotW, gy);
  }
  ctx.stroke();

  ctx.fillStyle = '#8ea1b5';
  ctx.font = '10px "Noto Sans Georgian", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(xAxisLabel, padL + plotW * 0.5, cssH - 6);
  ctx.fillText('0', padL, padT + plotH + 12);
  ctx.fillText(String(maxR), padL + plotW - 4, padT + plotH + 12);

  ctx.textAlign = 'right';
  ctx.fillText(String(maxF), padL - 5, padT + 8);
  ctx.fillText('0', padL - 5, padT + plotH);

  if (samples.length > 1) {
    const startIdx = Math.max(0, samples.length - 800);
    const total = samples.length - startIdx;
    ctx.lineWidth = 1.6;

    for (let i = startIdx + 1; i < samples.length; i++) {
      const prev = samples[i - 1];
      const curr = samples[i];
      const x1 = padL + (prev.rabbitCount / maxR) * plotW;
      const y1 = padT + plotH - (prev.foxCount / maxF) * plotH;
      const x2 = padL + (curr.rabbitCount / maxR) * plotW;
      const y2 = padT + plotH - (curr.foxCount / maxF) * plotH;
      const progress = (i - startIdx) / Math.max(1, total);
      const alpha = 0.12 + progress * 0.85;
      ctx.strokeStyle = `rgba(96, 165, 250, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    const last = samples[samples.length - 1];
    const hx = padL + (last.rabbitCount / maxR) * plotW;
    const hy = padT + plotH - (last.foxCount / maxF) * plotH;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.restore();
}

export function PopulationChart() {
  const t = useStrings();
  const locale = useSimStore((s) => s.locale);
  const uiVersion = useSimStore((s) => s.uiVersion);
  const world = useSimStore((s) => s.world);

  const chartHostRef = useRef<HTMLDivElement | null>(null);
  const plotRef = useRef<uPlot | null>(null);
  const phaseCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const host = chartHostRef.current;
    if (!host) return;

    const width = Math.max(260, host.clientWidth || 380);
    const opts: uPlot.Options = {
      width,
      height: 175,
      scales: {
        x: { time: false },
        y: {
          range: (_u, _min, max) => [0, Math.max(20, Math.ceil((max || 20) * 1.08))],
        },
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
          size: 40,
        },
      ],
      series: [
        { label: t.tickLabel },
        {
          label: t.rabbitsLabel,
          stroke: '#38bdf8',
          width: 2,
          fill: 'rgba(56, 189, 248, 0.08)',
        },
        {
          label: t.foxesLabel,
          stroke: '#f97316',
          width: 2,
          fill: 'rgba(249, 115, 22, 0.10)',
        },
        {
          label: t.berriesLabel,
          stroke: 'rgba(34, 197, 94, 0.42)',
          width: 1.2,
          dash: [4, 3],
        },
      ],
      cursor: { drag: { x: false, y: false } },
    };

    const initialData: uPlot.AlignedData = [[0], [0], [0], [0]];
    const plot = new uPlot(opts, initialData, host);
    plotRef.current = plot;

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && plotRef.current) {
        const w = Math.max(260, Math.floor(entry.contentRect.width));
        plotRef.current.setSize({ width: w, height: 175 });
      }
    });
    ro.observe(host);

    return () => {
      ro.disconnect();
      plot.destroy();
      plotRef.current = null;
    };
  }, [locale, t.tickLabel, t.rabbitsLabel, t.foxesLabel, t.berriesLabel]);

  useEffect(() => {
    const samples = world.metrics;
    const plot = plotRef.current;
    if (plot && samples.length > 0) {
      const n = samples.length;
      const ticks = new Float64Array(n);
      const rabbits = new Float64Array(n);
      const foxes = new Float64Array(n);
      const berries = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const s = samples[i];
        ticks[i] = s.tick;
        rabbits[i] = s.rabbitCount;
        foxes[i] = s.foxCount;
        berries[i] = s.availableBerries;
      }
      plot.setData([ticks, rabbits, foxes, berries]);
    }

    if (phaseCanvasRef.current) {
      drawPhasePlot(phaseCanvasRef.current, samples, t.phaseXAxis);
    }
  }, [world, uiVersion, t.phaseXAxis]);

  return (
    <>
      <section className="panel-card">
        <h2 className="panel-card-title">{t.populationChartTitle}</h2>
        <div ref={chartHostRef} className="chart-container" />
      </section>

      <section className="panel-card">
        <h2 className="panel-card-title">{t.phasePlotTitle}</h2>
        <canvas ref={phaseCanvasRef} className="phase-canvas" />
      </section>
    </>
  );
}
