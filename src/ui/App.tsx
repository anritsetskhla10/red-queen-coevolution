import { useEffect } from 'react';
import { ActiveTab, useSimStore, useStrings } from '../store/simStore';
import { AboutModal } from './AboutModal';
import { ControlPanel } from './ControlPanel';
import { ExperimentPanel } from './ExperimentPanel';
import { GaViewPanel } from './GaViewPanel';
import { GeneChart } from './GeneChart';
import { GenomeInspector } from './GenomeInspector';
import { PopulationChart } from './PopulationChart';
import { WorldCanvas } from './WorldCanvas';

export function App() {
  useSimStore((s) => s.uiVersion);
  const t = useStrings();
  const locale = useSimStore((s) => s.locale);
  const world = useSimStore((s) => s.world);
  const activeTab = useSimStore((s) => s.activeTab);
  const setActiveTab = useSimStore((s) => s.setActiveTab);
  const setShowAboutModal = useSimStore((s) => s.setShowAboutModal);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const tabs: readonly { id: ActiveTab; label: string }[] = [
    { id: 'controls', label: t.tabControls },
    { id: 'charts', label: t.tabCharts },
    { id: 'inspector', label: t.tabInspector },
    { id: 'gaView', label: t.tabGaView },
    { id: 'experiments', label: t.tabExperiments },
  ];

  const latest = world.getLatestMetrics();
  const { foxes, rabbits } = world.getSpeciesCounts();

  return (
    <div className="app-shell">
      <main className="canvas-pane">
        <header className="hud-bar">
          <div className="hud-brand">
            <h1>{t.appTitle}</h1>
          </div>
          <div className="hud-metrics">
            <span className="hud-stat">
              {t.tickLabel} <strong>{world.tick.toLocaleString()}</strong>
            </span>
            <span className="hud-stat">
              <span className="dot fox" />
              {t.foxesLabel} <strong>{foxes}</strong>
              {world.extinction.foxExtinctionTick !== null && (
                <span className="extinct-pill">{t.extinctBadge}</span>
              )}
            </span>
            <span className="hud-stat">
              <span className="dot rabbit" />
              {t.rabbitsLabel} <strong>{rabbits}</strong>
              {world.extinction.rabbitExtinctionTick !== null && (
                <span className="extinct-pill">{t.extinctBadge}</span>
              )}
            </span>
            <span className="hud-stat">
              <span className="dot berry" />
              {t.berriesLabel} <strong>{latest.availableBerries}</strong>
            </span>
            <span className="hud-stat">
              {t.meanGenLabel}{' '}
              <strong>
                {latest.fox.meanGeneration.toFixed(1)}/{latest.rabbit.meanGeneration.toFixed(1)}
              </strong>
            </span>
            <button
              type="button"
              className="btn small"
              onClick={() => setShowAboutModal(true)}
            >
              ? {t.aboutButton}
            </button>
          </div>
        </header>

        <div className="canvas-wrapper">
          <WorldCanvas />
        </div>
      </main>

      <aside className="sidebar-pane">
        <nav className="tab-bar" aria-label={t.tabsAriaLabel}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-content">
          {activeTab === 'controls' && <ControlPanel />}
          {activeTab === 'charts' && (
            <>
              <PopulationChart />
              <GeneChart />
            </>
          )}
          {activeTab === 'inspector' && <GenomeInspector />}
          {activeTab === 'gaView' && <GaViewPanel />}
          {activeTab === 'experiments' && <ExperimentPanel />}
        </div>
      </aside>

      <AboutModal />
    </div>
  );
}
