import { metricsToCsv } from '../sim/metrics';
import { PRESETS, SpeedMultiplier, useSimStore, useStrings } from '../store/simStore';

const SPEEDS: readonly SpeedMultiplier[] = [0.25, 0.5, 1, 2, 4, 8];

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ControlPanel() {
  const t = useStrings();
  const locale = useSimStore((s) => s.locale);
  const setLocale = useSimStore((s) => s.setLocale);
  const running = useSimStore((s) => s.running);
  const speed = useSimStore((s) => s.speed);
  const seed = useSimStore((s) => s.seed);
  const config = useSimStore((s) => s.config);
  const showVisionCones = useSimStore((s) => s.showVisionCones);
  const showEnergyBars = useSimStore((s) => s.showEnergyBars);
  const showFps = useSimStore((s) => s.showFps);
  const showTrail = useSimStore((s) => s.showTrail);

  const toggleRunning = useSimStore((s) => s.toggleRunning);
  const stepOnce = useSimStore((s) => s.stepOnce);
  const reset = useSimStore((s) => s.reset);
  const setSeed = useSimStore((s) => s.setSeed);
  const randomizeSeed = useSimStore((s) => s.randomizeSeed);
  const setSpeed = useSimStore((s) => s.setSpeed);
  const setGaMode = useSimStore((s) => s.setGaMode);
  const setSelectionOperator = useSimStore((s) => s.setSelectionOperator);
  const setMutationRate = useSimStore((s) => s.setMutationRate);
  const setMutationSigma = useSimStore((s) => s.setMutationSigma);
  const setCrossoverEnabled = useSimStore((s) => s.setCrossoverEnabled);
  const setSpeciesMode = useSimStore((s) => s.setSpeciesMode);
  const setInitialCounts = useSimStore((s) => s.setInitialCounts);
  const setShowVisionCones = useSimStore((s) => s.setShowVisionCones);
  const setShowEnergyBars = useSimStore((s) => s.setShowEnergyBars);
  const setShowFps = useSimStore((s) => s.setShowFps);
  const setShowTrail = useSimStore((s) => s.setShowTrail);
  const applyPreset = useSimStore((s) => s.applyPreset);

  const handleExportCsv = () => {
    const { world } = useSimStore.getState();
    const csv = metricsToCsv(world.metrics);
    triggerDownload(`red-queen-metrics-seed${world.seed}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    const { world, config: cfg, seed: currentSeed } = useSimStore.getState();
    const payload = JSON.stringify(
      {
        seed: currentSeed,
        tick: world.tick,
        extinction: world.extinction,
        stats: world.stats,
        config: cfg,
      },
      null,
      2,
    );
    triggerDownload(
      `red-queen-config-seed${currentSeed}.json`,
      payload,
      'application/json;charset=utf-8',
    );
  };

  return (
    <>
      {/* Language Switcher at top of Settings */}
      <section className="panel-card">
        <div className="field-row">
          <span className="panel-card-title">{t.languageLabel}</span>
          <div className="segmented" style={{ width: 150 }}>
            <button
              type="button"
              className={locale === 'ka' ? 'active' : ''}
              onClick={() => setLocale('ka')}
            >
              ქართ
            </button>
            <button
              type="button"
              className={locale === 'en' ? 'active' : ''}
              onClick={() => setLocale('en')}
            >
              ENG
            </button>
          </div>
        </div>
      </section>

      {/* Playback & Seed */}
      <section className="panel-card">
        <h2 className="panel-card-title">{t.sectionPlayback}</h2>
        <div className="btn-row">
          <button
            type="button"
            className={`btn full ${running ? '' : 'primary'}`}
            onClick={toggleRunning}
          >
            {running ? t.pause : t.play}
          </button>
          <button type="button" className="btn full" onClick={stepOnce}>
            {t.step}
          </button>
          <button type="button" className="btn full" onClick={() => reset()}>
            {t.reset}
          </button>
        </div>

        <div className="field-row">
          <span className="field-label">{t.seedLabel}</span>
          <div className="btn-row">
            <input
              type="number"
              min={0}
              max={99999999}
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value) || 0)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') reset();
              }}
              style={{ width: 96 }}
            />
            <button type="button" className="btn small" onClick={() => reset()}>
              {t.apply}
            </button>
            <button type="button" className="btn small" onClick={randomizeSeed}>
              {t.randomSeed}
            </button>
          </div>
        </div>

        <div className="slider-group">
          <span className="field-label">{t.speedLabel}</span>
          <div className="segmented">
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                type="button"
                className={speed === sp ? 'active' : ''}
                onClick={() => setSpeed(sp)}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Presets */}
      <section className="panel-card">
        <h2 className="panel-card-title">{t.sectionPresets}</h2>
        <div className="btn-row" style={{ flexDirection: 'column' }}>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn"
              style={{ textAlign: 'left' }}
              onClick={() => applyPreset(preset.id)}
            >
              {t[preset.nameKey]}
            </button>
          ))}
        </div>
      </section>

      {/* Live GA Controls */}
      <section className="panel-card">
        <h2 className="panel-card-title">{t.sectionGa}</h2>

        <div className="slider-group">
          <span className="field-label">{t.gaModeLabel}</span>
          <div className="segmented">
            <button
              type="button"
              className={config.gaMode === 'steadyState' ? 'active' : ''}
              onClick={() => setGaMode('steadyState')}
            >
              {t.gaModeSteadyState}
            </button>
            <button
              type="button"
              className={config.gaMode === 'generational' ? 'active' : ''}
              onClick={() => setGaMode('generational')}
            >
              {t.gaModeGenerational}
            </button>
          </div>
        </div>

        <div className="slider-group">
          <span className="field-label">{t.selectionOperatorLabel}</span>
          <div className="segmented">
            <button
              type="button"
              className={config.selectionOperator === 'tournament' ? 'active' : ''}
              onClick={() => setSelectionOperator('tournament')}
            >
              {t.selectionTournament}
            </button>
            <button
              type="button"
              className={config.selectionOperator === 'roulette' ? 'active' : ''}
              onClick={() => setSelectionOperator('roulette')}
            >
              {t.selectionRoulette}
            </button>
          </div>
        </div>

        <div className="slider-group">
          <div className="field-row">
            <span className="field-label">{t.mutationRateLabel}</span>
            <span className="field-value">{config.mutationRate.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.3}
            step={0.01}
            value={config.mutationRate}
            onChange={(e) => setMutationRate(Number(e.target.value))}
          />
        </div>

        <div className="slider-group">
          <div className="field-row">
            <span className="field-label">{t.mutationSigmaLabel}</span>
            <span className="field-value">{config.mutationSigma.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.01}
            max={0.3}
            step={0.01}
            value={config.mutationSigma}
            onChange={(e) => setMutationSigma(Number(e.target.value))}
          />
        </div>

        <div className="field-row">
          <span className="field-label">
            <span className="dot fox" style={{ marginRight: 6 }} />
            {t.foxModeLabel}
          </span>
          <div className="segmented" style={{ width: 215 }}>
            <button
              type="button"
              className={config.fox.evolutionMode === 'evolving' ? 'active' : ''}
              onClick={() => setSpeciesMode('fox', 'evolving')}
            >
              {t.modeEvolving}
            </button>
            <button
              type="button"
              className={config.fox.evolutionMode === 'frozen' ? 'active' : ''}
              onClick={() => setSpeciesMode('fox', 'frozen')}
            >
              {t.modeFrozen}
            </button>
          </div>
        </div>

        <div className="field-row">
          <span className="field-label">
            <span className="dot rabbit" style={{ marginRight: 6 }} />
            {t.rabbitModeLabel}
          </span>
          <div className="segmented" style={{ width: 215 }}>
            <button
              type="button"
              className={config.rabbit.evolutionMode === 'evolving' ? 'active' : ''}
              onClick={() => setSpeciesMode('rabbit', 'evolving')}
            >
              {t.modeEvolving}
            </button>
            <button
              type="button"
              className={config.rabbit.evolutionMode === 'frozen' ? 'active' : ''}
              onClick={() => setSpeciesMode('rabbit', 'frozen')}
            >
              {t.modeFrozen}
            </button>
          </div>
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={config.crossoverEnabled}
            onChange={(e) => setCrossoverEnabled(e.target.checked)}
          />
          {t.crossoverLabel}
        </label>
      </section>

      {/* Display Toggles */}
      <section className="panel-card">
        <h2 className="panel-card-title">{t.sectionDisplay}</h2>
        <div className="btn-row" style={{ gap: 12 }}>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={showVisionCones}
              onChange={(e) => setShowVisionCones(e.target.checked)}
            />
            {t.visionConesLabel}
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={showEnergyBars}
              onChange={(e) => setShowEnergyBars(e.target.checked)}
            />
            {t.energyBarsLabel}
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={showFps}
              onChange={(e) => setShowFps(e.target.checked)}
            />
            {t.fpsOverlayLabel}
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={showTrail}
              onChange={(e) => setShowTrail(e.target.checked)}
            />
            {t.selectionTrailLabel}
          </label>
        </div>
      </section>

      {/* Initial Counts (requires Reset) */}
      <section className="panel-card">
        <h2 className="panel-card-title">{t.sectionInitialCounts}</h2>
        <div className="counts-grid">
          <div className="count-field">
            <label htmlFor="init-rabbits">{t.initialRabbitsLabel}</label>
            <input
              id="init-rabbits"
              type="number"
              min={0}
              max={400}
              value={config.initialRabbits}
              onChange={(e) => setInitialCounts({ rabbits: Number(e.target.value) })}
            />
          </div>
          <div className="count-field">
            <label htmlFor="init-foxes">{t.initialFoxesLabel}</label>
            <input
              id="init-foxes"
              type="number"
              min={0}
              max={150}
              value={config.initialFoxes}
              onChange={(e) => setInitialCounts({ foxes: Number(e.target.value) })}
            />
          </div>
          <div className="count-field">
            <label htmlFor="init-berries">{t.initialBerriesLabel}</label>
            <input
              id="init-berries"
              type="number"
              min={10}
              max={400}
              value={config.initialBerries}
              onChange={(e) => setInitialCounts({ berries: Number(e.target.value) })}
            />
          </div>
        </div>
      </section>

      {/* Export */}
      <section className="panel-card">
        <h2 className="panel-card-title">{t.sectionExport}</h2>
        <div className="btn-row">
          <button type="button" className="btn full" onClick={handleExportCsv}>
            {t.exportCsv}
          </button>
          <button type="button" className="btn full" onClick={handleExportJson}>
            {t.exportConfigJson}
          </button>
        </div>
      </section>
    </>
  );
}
