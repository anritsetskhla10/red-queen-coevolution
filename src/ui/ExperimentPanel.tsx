import { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import { en } from '../i18n/en';
import {
  ExperimentId,
  ExperimentProgress,
  ExperimentResults,
  experimentResultsToCsv,
} from '../sim/experiment';
import { useSimStore } from '../store/simStore';
import type { WorkerInMessage, WorkerOutMessage } from '../worker/experiment.worker';
import ExperimentWorker from '../worker/experiment.worker?worker';
import { BoxPlot } from './BoxPlot';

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
        label: `${cond.shortLabel} W`,
        stroke: cond.color,
        width: 1.5,
        dash: [5, 3],
      });
      data.push(cond.medianWolfCurve);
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
        Solid = Median Rabbits, Dashed = Median Wolves
      </div>
      <div ref={hostRef} className="chart-container" />
    </section>
  );
}

export function ExperimentPanel() {
  const config = useSimStore((s) => s.config);

  const [experimentId, setExperimentId] = useState<ExperimentId>('experimentA');
  const [seedCount, setSeedCount] = useState(20);
  const [baseSeed, setBaseSeed] = useState(1001);
  const [tickLimit, setTickLimit] = useState(20000);
  const [includeA3, setIncludeA3] = useState(false);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ExperimentProgress | null>(null);
  const [results, setResults] = useState<ExperimentResults | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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
        includeConditionA3: experimentId === 'experimentA' && includeA3,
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
            {en.experimentAName}
          </button>
          <button
            type="button"
            className={experimentId === 'experimentB' ? 'active' : ''}
            onClick={() => setExperimentId('experimentB')}
            disabled={running}
          >
            {en.experimentBName}
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          {experimentId === 'experimentA' ? en.experimentADesc : en.experimentBDesc}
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
              onChange={(e) => setSeedCount(Number(e.target.value) || 20)}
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
              onChange={(e) => setBaseSeed(Number(e.target.value) || 1001)}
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

        {experimentId === 'experimentA' && (
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={includeA3}
              disabled={running}
              onChange={(e) => setIncludeA3(e.target.checked)}
            />
            {en.includeConditionA3Label}
          </label>
        )}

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

      {results && (
        <>
          {/* Summary Table */}
          <section className="panel-card">
            <div className="panel-card-title">
              <span>{en.resultsSummaryTitle}</span>
              <span style={{ fontFamily: 'var(--mono)', fontWeight: 400 }}>
                {Math.round(results.totalTicksExecuted / Math.max(0.001, results.elapsedMs / 1000)).toLocaleString()}{' '}
                {en.ticksPerSecUnit}
              </span>
            </div>

            <table className="results-table">
              <thead>
                <tr>
                  <th>{en.colCondition}</th>
                  <th>{en.colExtinctionPct}</th>
                  <th>{en.colCoexMedianIqr}</th>
                  <th>{en.colDivMedian}</th>
                </tr>
              </thead>
              <tbody>
                {results.conditions.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span
                        className="dot"
                        style={{ background: c.color, marginRight: 6, verticalAlign: 'middle' }}
                      />
                      {c.shortLabel}
                    </td>
                    <td>{c.extinctionRatePct.toFixed(0)}%</td>
                    <td>
                      {Math.round(c.coexistence.median).toLocaleString()} /{' '}
                      {Math.round(c.coexistence.iqr).toLocaleString()}
                    </td>
                    <td>{c.finalDiversity.median.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="btn-row">
              <button type="button" className="btn small full" onClick={handleExportJson}>
                {en.exportResultsJson}
              </button>
              <button type="button" className="btn small full" onClick={handleExportCsv}>
                {en.exportResultsCsv}
              </button>
            </div>
          </section>

          {/* Mann-Whitney U Tests */}
          <section className="panel-card">
            <h2 className="panel-card-title">{en.mannWhitneyTitle}</h2>
            {results.comparisons.map((cmp) => (
              <div key={cmp.label} className="stat-test-row">
                <strong style={{ fontFamily: 'inherit', color: 'var(--text-primary)' }}>
                  {cmp.label}
                </strong>
                <div>
                  Coexistence: U = {cmp.coexistenceTest.u.toFixed(1)}, z ={' '}
                  {cmp.coexistenceTest.z.toFixed(2)},{' '}
                  <span className={cmp.coexistenceTest.pValue < 0.05 ? 'sig-badge' : ''}>
                    p = {formatPValue(cmp.coexistenceTest.pValue)}
                  </span>
                </div>
                <div>
                  Diversity: U = {cmp.diversityTest.u.toFixed(1)}, z ={' '}
                  {cmp.diversityTest.z.toFixed(2)},{' '}
                  <span className={cmp.diversityTest.pValue < 0.05 ? 'sig-badge' : ''}>
                    p = {formatPValue(cmp.diversityTest.pValue)}
                  </span>
                </div>
              </div>
            ))}
          </section>

          {/* Box Plots */}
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
            series={results.conditions.map((c) => ({
              label: c.shortLabel,
              color: c.color,
              quartiles: c.finalDiversity,
              values: c.finalDiversityValues,
            }))}
            formatTick={(v) => v.toFixed(2)}
          />

          {/* Overlaid Median Curves */}
          <MedianCurvesChart results={results} />
        </>
      )}
    </>
  );
}
