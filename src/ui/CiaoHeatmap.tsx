import { useEffect, useRef, useState } from 'react';
import { CiaoMatrixResult } from '../sim/ciao';

interface CiaoHeatmapProps {
  title: string;
  foxAxisLabel: string;
  rabbitAxisLabel: string;
  scoreUnitLabel: string;
  foxTrendLabel: string;
  rabbitTrendLabel: string;
  per1kTicksLabel: string;
  foxName: string;
  rabbitName: string;
  vsLabel: string;
  result: CiaoMatrixResult;
}

/** Viridis-inspired perceptually uniform dark heatmap ramp. */
function heatColor(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.25) {
    const u = c / 0.25;
    return `rgb(${Math.round(24 + u * 35)}, ${Math.round(28 + u * 50)}, ${Math.round(68 + u * 62)})`;
  }
  if (c < 0.5) {
    const u = (c - 0.25) / 0.25;
    return `rgb(${Math.round(59 - u * 22)}, ${Math.round(78 + u * 68)}, ${Math.round(130 + u * 12)})`;
  }
  if (c < 0.75) {
    const u = (c - 0.5) / 0.25;
    return `rgb(${Math.round(37 + u * 155)}, ${Math.round(146 + u * 44)}, ${Math.round(142 - u * 88)})`;
  }
  const u = (c - 0.75) / 0.25;
  return `rgb(${Math.round(192 + u * 61)}, ${Math.round(190 + u * 42)}, ${Math.round(54 - u * 16)})`;
}

export function CiaoHeatmap({
  title,
  foxAxisLabel,
  rabbitAxisLabel,
  scoreUnitLabel,
  foxTrendLabel,
  rabbitTrendLabel,
  per1kTicksLabel,
  foxName,
  rabbitName,
  vsLabel,
  result,
}: CiaoHeatmapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState<{ k: number; j: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 380;
    const cssH = canvas.clientHeight || 220;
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

    const rows = result.foxTicks.length;
    const cols = result.rabbitTicks.length;
    if (rows === 0 || cols === 0) {
      ctx.restore();
      return;
    }

    const padL = 44;
    const padR = 54;
    const padT = 14;
    const padB = 34;
    const gridW = Math.max(20, cssW - padL - padR);
    const gridH = Math.max(20, cssH - padT - padB);
    const cellW = gridW / cols;
    const cellH = gridH / rows;
    const span = Math.max(0.05, result.maxScore - result.minScore);

    for (let k = 0; k < rows; k++) {
      const y = padT + (rows - 1 - k) * cellH;
      for (let j = 0; j < cols; j++) {
        const x = padL + j * cellW;
        const val = result.scores[k][j];
        const norm = (val - result.minScore) / span;
        ctx.fillStyle = heatColor(norm);
        ctx.fillRect(x, y, Math.ceil(cellW), Math.ceil(cellH));

        if (hovered && hovered.k === k && hovered.j === j) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x + 0.8, y + 0.8, cellW - 1.6, cellH - 1.6);
        }
      }
    }

    ctx.fillStyle = '#9fb2c7';
    ctx.font = '9px "Noto Sans Georgian", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

    const colStep = Math.max(1, Math.ceil(cols / 5));
    ctx.textAlign = 'center';
    for (let j = 0; j < cols; j += colStep) {
      const cx = padL + (j + 0.5) * cellW;
      ctx.fillText(`${Math.round(result.rabbitTicks[j] / 1000)}k`, cx, padT + gridH + 12);
    }
    ctx.fillText(rabbitAxisLabel, padL + gridW * 0.5, cssH - 6);

    const rowStep = Math.max(1, Math.ceil(rows / 5));
    ctx.textAlign = 'right';
    for (let k = 0; k < rows; k += rowStep) {
      const cy = padT + (rows - 1 - k + 0.5) * cellH + 3;
      ctx.fillText(`${Math.round(result.foxTicks[k] / 1000)}k`, padL - 5, cy);
    }

    ctx.save();
    ctx.translate(11, padT + gridH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(foxAxisLabel, 0, 0);
    ctx.restore();

    const barX = padL + gridW + 12;
    const barW = 10;
    for (let py = 0; py < gridH; py++) {
      const norm = 1 - py / Math.max(1, gridH - 1);
      ctx.fillStyle = heatColor(norm);
      ctx.fillRect(barX, padT + py, barW, 1.5);
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.strokeRect(barX, padT, barW, gridH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb2c7';
    ctx.fillText(result.maxScore.toFixed(2), barX + barW + 4, padT + 7);
    ctx.fillText(result.minScore.toFixed(2), barX + barW + 4, padT + gridH);

    ctx.restore();
  }, [result, hovered, foxAxisLabel, rabbitAxisLabel]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const padL = 44;
    const padR = 54;
    const padT = 14;
    const padB = 34;
    const gridW = rect.width - padL - padR;
    const gridH = rect.height - padT - padB;
    const rows = result.foxTicks.length;
    const cols = result.rabbitTicks.length;
    if (x < padL || x > padL + gridW || y < padT || y > padT + gridH || rows === 0 || cols === 0) {
      setHovered(null);
      return;
    }
    const j = Math.min(cols - 1, Math.floor(((x - padL) / gridW) * cols));
    const kFromTop = Math.min(rows - 1, Math.floor(((y - padT) / gridH) * rows));
    const k = rows - 1 - kFromTop;
    setHovered({ k, j });
  };

  return (
    <section className="panel-card">
      <div className="panel-card-title">
        <span>{title}</span>
        <span style={{ fontFamily: 'var(--mono)', fontWeight: 400, fontSize: 10 }}>
          {scoreUnitLabel}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        className="ciao-canvas"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovered(null)}
      />
      <div className="stat-test-row">
        <div>
          {foxTrendLabel}:{' '}
          <strong>
            {result.foxProgressSlope >= 0 ? '+' : ''}
            {result.foxProgressSlope.toFixed(3)}
          </strong>{' '}
          {per1kTicksLabel} · {rabbitTrendLabel}:{' '}
          <strong>
            {result.rabbitDefenseSlope >= 0 ? '+' : ''}
            {result.rabbitDefenseSlope.toFixed(3)}
          </strong>{' '}
          {per1kTicksLabel}
        </div>
        {hovered && (
          <div>
            {foxName} @{result.foxTicks[hovered.k]} {vsLabel} {rabbitName} @
            {result.rabbitTicks[hovered.j]}:{' '}
            <strong>{result.scores[hovered.k][hovered.j].toFixed(2)}</strong>
          </div>
        )}
      </div>
    </section>
  );
}
