import { useEffect, useRef } from 'react';
import { QuartileSummary } from '../sim/experiment';

export interface BoxPlotSeries {
  label: string;
  color: string;
  quartiles: QuartileSummary;
  values: readonly number[];
}

interface BoxPlotProps {
  title: string;
  series: readonly BoxPlotSeries[];
  minValue?: number;
  maxValue?: number;
  formatTick?: (v: number) => string;
}

export function BoxPlot({ title, series, minValue, maxValue, formatTick }: BoxPlotProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 380;
    const cssH = canvas.clientHeight || 150;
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

    let dataMin = minValue ?? Infinity;
    let dataMax = maxValue ?? -Infinity;
    for (const s of series) {
      if (minValue === undefined) dataMin = Math.min(dataMin, s.quartiles.min);
      if (maxValue === undefined) dataMax = Math.max(dataMax, s.quartiles.max);
    }
    if (!Number.isFinite(dataMin) || !Number.isFinite(dataMax) || dataMax <= dataMin) {
      dataMin = 0;
      dataMax = 1;
    }

    const padL = 48;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const plotW = Math.max(10, cssW - padL - padR);
    const plotH = Math.max(10, cssH - padT - padB);
    const span = dataMax - dataMin;

    const toY = (v: number) => padT + plotH - ((v - dataMin) / span) * plotH;
    const fmt = formatTick ?? ((v: number) => (span >= 100 ? Math.round(v).toString() : v.toFixed(2)));

    // Horizontal gridlines & Y ticks
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.fillStyle = '#8ea1b5';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
      const val = dataMin + (span * i) / 4;
      const y = toY(val);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText(fmt(val), padL - 6, y + 3);
    }

    // Draw each box-and-whisker group
    const count = Math.max(1, series.length);
    const slotW = plotW / count;
    const boxW = Math.min(44, slotW * 0.42);

    for (let idx = 0; idx < series.length; idx++) {
      const item = series[idx];
      const cx = padL + slotW * (idx + 0.5);
      const q = item.quartiles;

      const yMin = toY(q.min);
      const yQ1 = toY(q.q1);
      const yMed = toY(q.median);
      const yQ3 = toY(q.q3);
      const yMax = toY(q.max);

      // Whiskers
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, yMax);
      ctx.lineTo(cx, yQ3);
      ctx.moveTo(cx, yQ1);
      ctx.lineTo(cx, yMin);
      ctx.moveTo(cx - boxW * 0.28, yMax);
      ctx.lineTo(cx + boxW * 0.28, yMax);
      ctx.moveTo(cx - boxW * 0.28, yMin);
      ctx.lineTo(cx + boxW * 0.28, yMin);
      ctx.stroke();

      // IQR Box
      const boxTop = Math.min(yQ3, yQ1);
      const boxH = Math.max(2, Math.abs(yQ1 - yQ3));
      ctx.fillStyle = `${item.color}33`;
      ctx.fillRect(cx - boxW * 0.5, boxTop, boxW, boxH);
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(cx - boxW * 0.5, boxTop, boxW, boxH);

      // Median line
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - boxW * 0.5, yMed);
      ctx.lineTo(cx + boxW * 0.5, yMed);
      ctx.stroke();

      // Deterministic jittered sample dots
      ctx.fillStyle = `${item.color}cc`;
      for (let j = 0; j < item.values.length; j++) {
        const jitter = (((j * 37) % 19) / 18 - 0.5) * boxW * 0.65;
        const dy = toY(item.values[j]);
        ctx.beginPath();
        ctx.arc(cx + jitter, dy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // X label
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px "Noto Sans Georgian", Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, cx, cssH - 8);
    }

    ctx.restore();
  }, [series, minValue, maxValue, formatTick]);

  return (
    <section className="panel-card">
      <h2 className="panel-card-title">{title}</h2>
      <canvas ref={canvasRef} className="boxplot-canvas" />
    </section>
  );
}
