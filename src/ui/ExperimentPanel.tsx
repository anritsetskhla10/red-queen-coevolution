import { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import { en } from '../i18n/en';
import { CiaoMatrixResult, computeCiaoMatrix } from '../sim/ciao';
import {
  ConditionAggregate,
  EVAL_SEEDS,
  ExperimentId,
  ExperimentProgress,
  ExperimentResults,
  experimentResultsToCsv,
} from '../sim/experiment';
import { useSimStore } from '../store/simStore';
import type { WorkerInMessage, WorkerOutMessage } from '../worker/experiment.worker';
import ExperimentWorker from '../worker/experiment.worker?worker';
import { BoxPlot } from './BoxPlot';
import { CiaoHeatmap } from './CiaoHeatmap';

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function formatPValue(p: number): string {
  if (p < 0.0001) return '< 0.0001';
  return p.toFixed(4);
}

function SelectionGradientChart({
  conditions,
  title,
}: {
  conditions: readonly ConditionAggregate[];
  title: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tournPoints = conditions
      .filter((c) => c.tournamentK !== undefined)
      .sort((a, b) => (a.tournamentK ?? 0) - (b.tournamentK ?? 0));
    const rouletteCond = conditions.find((c) => c.isRoulette);
    if (tournPoints.length === 0) return;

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

    const padL = 42;
    const padR = 18;
    const padT = 16;
    const padB = 28;
    const plotW = Math.max(20, cssW - padL - padR);
    const plotH = Math.max(20, cssH - padT - padB);

    const toY = (pct: number) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;
    const kMin = 1.6;
    const kMax = 5.4;
    const toX = (k: number) => padL + ((k - kMin) / (kMax - kMin)) * plotW;

    // Gridlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.fillStyle = '#8ea1b5';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'right';
    for (let pct = 0; pct <= 100; pct += 25) {
      const y = toY(pct);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText(`${pct}%`, padL - 6, y + 3);
    }

    // Roulette dashed reference line
    if (rouletteCond) {
      const ry = toY(rouletteCond.extinctionRatePct);
      ctx.save();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, ry);
      ctx.lineTo(padL + plotW, ry);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#fdba74';
      ctx.textAlign = 'right';
      ctx.fillText(
        `Roulette (${rouletteCond.extinctionRatePct.toFixed(0)}%)`,
        padL + plotW - 4,
        Math.max(padT + 10, ry - 5),
      );
    }

    // Tournament line across k = 2, 3, 5
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < tournPoints.length; i++) {
      const pt = tournPoints[i];
      const x = toX(pt.tournamentK ?? 3);
      const y = toY(pt.extinctionRatePct);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Points + labels
    ctx.textAlign = 'center';
    for (const pt of tournPoints) {
      const k = pt.tournamentK ?? 3;
      const x = toX(k);
      const y = toY(pt.extinctionRatePct);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#e6edf3';
      ctx.fillText(`${pt.extinctionRatePct.toFixed(0)}%`, x, Math.max(padT + 10, y - 8));
      ctx.fillStyle = '#8ea1b5';
      ctx.fillText(`k=${k}`, x, cssH - 8);
    }

    ctx.restore();
  }, [conditions]);

  return (
    <section className="panel-card">
      <h2 className="panel-card-title">{title}</h2>
      <canvas ref={canvasRef} className="boxplot-canvas" />
    </section>
  );
}

function MedianCurvesChart({ results }: { results: ExperimentResults }) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(260, host.clientWidth || 380);
    const series: uPlot.Series[] = [{ label: en.tickLabel }];
    const data: (number[] | Float64Array)[] = [results.curveTicks];

    for (const cond of results.conditions) {
      series.push({
        label: `${cond.shortLabel} R`,
        stroke: cond.color,
        width: 2,
      });
      data.push(cond.medianRabbitCurve);

      series.push({
        label: `${cond.shortLabel} F`,
        stroke: cond.color,
        width: 1.5,
        dash: [5, 3],
      });
      data.push(cond.medianFoxCurve);
    }

    const opts: uPlot.Options = {
      width,
      height: 180,
      scales: {
        x: { time: false },
        y: { range: (_u, _min, max) => [0, Math.max(20, Math.ceil((max || 20) * 1.1))] },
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
      series,
      cursor: { drag: { x: false, y: false } },
    };

    const plot = new uPlot(opts, data as uPlot.AlignedData, host);
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        plot.setSize({ width: Math.max(260, Math.floor(entry.contentRect.width)), height: 180 });
      }
    });
    ro.observe(host);

    return () => {
      ro.disconnect();
      plot.destroy();
    };
  }, [results]);

  return (
    <section className="panel-card">
      <h2 className="panel-card-title">{en.medianCurvesTitle}</h2>
      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
        Solid = Median Rabbits, Dashed = Median Foxes
      </div>
      <div ref={hostRef} className="chart-container" />
    </section>
  );
}

export function ExperimentPanel() {
  const config = useSimStore((s) => s.config);
  const world = useSimStore((s) => s.world);

  const [experimentId, setExperimentId] = useState<ExperimentId>('experimentA');
  const [seedCount, setSeedCount] = useState(EVAL_SEEDS.length);
  const [baseSeed, setBaseSeed] = useState(EVAL_SEEDS[0]);
  const [tickLimit, setTickLimit] = useState(20000);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ExperimentProgress | null>(null);
  const [results, setResults] = useState<ExperimentResults | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [ciaoResult, setCiaoResult] = useState<CiaoMatrixResult | null>(null);

  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const handleRun = () => {
    workerRef.current?.terminate();

    const worker = new ExperimentWorker();
    workerRef.current = worker;
    setRunning(true);
    setProgress(null);
    setStatusMessage(en.experimentRunning);

    worker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
      const msg = event.data;
      if (msg.type === 'progress') {
        setProgress(msg.progress);
      } else if (msg.type === 'complete') {
        setResults(msg.results);
        setRunning(false);
        setStatusMessage(null);
        worker.terminate();
        workerRef.current = null;
      } else if (msg.type === 'cancelled') {
        setRunning(false);
        setStatusMessage(en.experimentCancelled);
        worker.terminate();
        workerRef.current = null;
      } else if (msg.type === 'error') {
        setRunning(false);
        setStatusMessage(`Error: ${msg.message}`);
        worker.terminate();
        workerRef.current = null;
      }
    };

    const payload: WorkerInMessage = {
      type: 'start',
      request: {
        experimentId,
        baseConfig: config,
        seedCount: Math.max(2, Math.min(100, seedCount)),
        baseSeed: Math.max(1, baseSeed),
        tickLimit: Math.max(500, Math.min(50000, tickLimit)),
      },
    };
    worker.postMessage(payload);
  };

  const handleCancel = () => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setRunning(false);
    setStatusMessage(en.experimentCancelled);
  };

  const handleRunCiao = () => {
    if (world.foxArchives.length < 2 || world.rabbitArchives.length < 2) return;
    const mat = computeCiaoMatrix(world.foxArchives, world.rabbitArchives, world.config, 4242);
    setCiaoResult(mat);
  };

  const handleExportJson = () => {
    if (!results) return;
    downloadFile(
      `red-queen-${results.experimentId}-${results.seeds.length}seeds.json`,
      JSON.stringify(results, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const handleExportCsv = () => {
    if (!results) return;
    downloadFile(
      `red-queen-${results.experimentId}-${results.seeds.length}seeds.csv`,
      experimentResultsToCsv(results),
      'text/csv;charset=utf-8',
    );
  };

  const pct =
    progress && progress.totalRuns > 0
      ? Math.round((progress.completedRuns / progress.totalRuns) * 100)
      : 0;

  return (
    <>
      <section className="panel-card">
        <h2 className="panel-card-title">{en.experimentsTitle}</h2>
        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
          {en.experimentsSubtitle}
        </div>

        <div className="segmented">
          <button
            type="button"
            className={experimentId === 'experimentA' ? 'active' : ''}
            onClick={() => setExperimentId('experimentA')}
            disabled={running}
          >
            Exp A
          </button>
          <button
            type="button"
            className={experimentId === 'experimentB' ? 'active' : ''}
            onClick={() => setExperimentId('experimentB')}
            disabled={running}
          >
            Exp B
          </button>
          <button
            type="button"
            className={experimentId === 'experimentC' ? 'active' : ''}
            onClick={() => setExperimentId('experimentC')}
            disabled={running}
          >
            Exp C
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          {experimentId === 'experimentA'
            ? en.experimentADesc
            : experimentId === 'experimentB'
              ? en.experimentBDesc
              : 'Compares Steady-State vs Classic Generational GA (elitism = 2, 1500-tick epochs).'}
        </p>

        <div className="counts-grid">
          <div className="count-field">
            <label htmlFor="exp-seeds">{en.seedsCountLabel}</label>
            <input
              id="exp-seeds"
              type="number"
              min={2}
              max={100}
              value={seedCount}
              disabled={running}
              onChange={(e) => setSeedCount(Number(e.target.value) || 50)}
            />
          </div>
          <div className="count-field">
            <label htmlFor="exp-base-seed">{en.baseSeedLabel}</label>
            <input
              id="exp-base-seed"
              type="number"
              min={1}
              max={999999}
              value={baseSeed}
              disabled={running}
              onChange={(e) => setBaseSeed(Number(e.target.value) || 10001)}
            />
          </div>
          <div className="count-field">
            <label htmlFor="exp-ticks">{en.tickLimitLabel}</label>
            <input
              id="exp-ticks"
              type="number"
              min={1000}
              max={50000}
              step={1000}
              value={tickLimit}
              disabled={running}
              onChange={(e) => setTickLimit(Number(e.target.value) || 20000)}
            />
          </div>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn primary full"
            onClick={handleRun}
            disabled={running}
          >
            {en.runExperiment}
          </button>
          {running && (
            <button type="button" className="btn danger" onClick={handleCancel}>
              {en.cancelExperiment}
            </button>
          )}
        </div>

        {(running || statusMessage) && (
          <div className="slider-group">
            <div className="field-row">
              <span className="field-label">
                {progress
                  ? `${progress.currentCondition} · seed ${progress.currentSeed} (${progress.completedRuns}/${progress.totalRuns})`
                  : statusMessage}
              </span>
              {progress && (
                <span className="field-value">
                  {Math.round(progress.ticksPerSec).toLocaleString()} {en.ticksPerSecUnit}
                </span>
              )}
            </div>
            {running && (
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Live CIAO Heatmap from current run archives */}
      <section className="panel-card">
        <div className="field-row">
          <h2 className="panel-card-title">CIAO Cross-Generation Arena</h2>
          <button
            type="button"
            className="btn small"
            disabled={world.foxArchives.length < 2 || world.rabbitArchives.length < 2}
            onClick={handleRunCiao}
          >
            Run CIAO ({world.foxArchives.length}×{world.rabbitArchives.length})
          </button>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
          Archives top 20 genomes every 1,000 ticks during live runs. Requires ≥ 2 archives per
          species.
        </div>
      </section>

      {ciaoResult && (
        <CiaoHeatmap
          title="CIAO Matrix (Fox vs Ancestral Rabbits)"
          foxAxisLabel="Fox Archive Tick"
          rabbitAxisLabel="Rabbit Archive Tick"
          scoreUnitLabel="Rabbits caught / fox"
          foxTrendLabel="Fox progress"
          rabbitTrendLabel="Rabbit defense"
          result={ciaoResult}
        />
      )}

      {results && (
        <>
          <section className="panel-card">
            <div className="panel-card-title">
              <span>{en.resultsSummaryTitle}</span>
              <span style={{ fontFamily: 'var(--mono)', fontWeight: 400 }}>
                {Math.round(
                  results.totalTicksExecuted / Math.max(0.001, results.elapsedMs / 1000),
                ).toLocaleString()}{' '}
                {en.ticksPerSecUnit}
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="results-table">
                <thead>
                  <tr>
                    <th>{en.colCondition}</th>
                    <th>Ext %</th>
                    <th>Coex Med (IQR)</th>
                    <th>CV (F/R)</th>
                    <th>Min (F/R)</th>
                    <th>Div (F/R)</th>
                  </tr>
                </thead>
                <tbody>
                  {results.conditions.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span
                          className="dot"
                          style={{ background: c.color, marginRight: 5, verticalAlign: 'middle' }}
                        />
                        {c.shortLabel}
                      </td>
                      <td>
                        {c.extinctionRatePct.toFixed(0)}% ({c.extinctionCount}/{c.runCount})
                      </td>
                      <td>
                        {Math.round(c.coexistence.median).toLocaleString()} (
                        {Math.round(c.coexistence.iqr).toLocaleString()})
                      </td>
                      <td>
                        {c.foxCV.median.toFixed(2)}/{c.rabbitCV.median.toFixed(2)}
                      </td>
                      <td>
                        {Math.round(c.minFox.median)}/{Math.round(c.minRabbit.median)}
                      </td>
                      <td>
                        {c.finalFoxDiversityMedian !== null
                          ? c.finalFoxDiversityMedian.toFixed(3)
                          : 'n/a'}
                        /
                        {c.finalRabbitDiversityMedian !== null
                          ? c.finalRabbitDiversityMedian.toFixed(3)
                          : 'n/a'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="btn-row">
              <button type="button" className="btn small full" onClick={handleExportJson}>
                {en.exportResultsJson}
              </button>
              <button type="button" className="btn small full" onClick={handleExportCsv}>
                {en.exportResultsCsv}
              </button>
            </div>
          </section>

          {results.experimentId === 'experimentB' && (
            <SelectionGradientChart
              title="Selection Pressure Gradient (Extinction % vs Tournament k)"
              conditions={results.conditions}
            />
          )}

          {/* Statistical Tests (Mann-Whitney U + Fisher's Exact + Holm-Bonferroni) */}
          <section className="panel-card">
            <h2 className="panel-card-title">{en.mannWhitneyTitle} (Holm-adjusted)</h2>
            {results.comparisons.map((cmp) => (
              <div key={cmp.label} className="stat-test-row">
                <strong style={{ fontFamily: 'inherit', color: 'var(--text-primary)' }}>
                  {cmp.label}
                </strong>
                <div>
                  Extinction (Fisher): p={formatPValue(cmp.extinctionFisher.pValue)}, p_adj=
                  <span className={cmp.extinctionFisher.pAdjusted < 0.05 ? 'sig-badge' : ''}>
                    {formatPValue(cmp.extinctionFisher.pAdjusted)}
                  </span>
                </div>
                <div>
                  Coexistence: U={cmp.coexistenceTest.u.toFixed(0)}, p=
                  {formatPValue(cmp.coexistenceTest.pValue)}, p_adj=
                  <span className={cmp.coexistenceTest.pAdjusted < 0.05 ? 'sig-badge' : ''}>
                    {formatPValue(cmp.coexistenceTest.pAdjusted)}
                  </span>
                </div>
                <div>
                  CV (F/R) p_adj: {formatPValue(cmp.foxCVTest.pAdjusted)} /{' '}
                  {formatPValue(cmp.rabbitCVTest.pAdjusted)} · MinPop (F/R) p_adj:{' '}
                  {formatPValue(cmp.minFoxTest.pAdjusted)} /{' '}
                  {formatPValue(cmp.minRabbitTest.pAdjusted)}
                </div>
              </div>
            ))}
          </section>

          <BoxPlot
            title={en.boxPlotCoexTitle}
            minValue={0}
            maxValue={results.tickLimit}
            series={results.conditions.map((c) => ({
              label: c.shortLabel,
              color: c.color,
              quartiles: c.coexistence,
              values: c.coexistenceValues,
            }))}
            formatTick={(v) => `${Math.round(v / 1000)}k`}
          />

          <BoxPlot
            title={en.boxPlotDivTitle}
            minValue={0}
            series={results.conditions
              .filter((c) => c.finalDiversity !== null)
              .map((c) => ({
                label: c.shortLabel,
                color: c.color,
                quartiles: c.finalDiversity!,
                values: c.finalDiversityValues,
              }))}
            formatTick={(v) => v.toFixed(2)}
          />

          <MedianCurvesChart results={results} />
        </>
      )}
    </>
  );
}
