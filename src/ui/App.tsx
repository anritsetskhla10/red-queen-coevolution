import { en } from '../i18n/en';
import { ActiveTab, useSimStore } from '../store/simStore';
import { AboutModal } from './AboutModal';
import { ControlPanel } from './ControlPanel';
import { GeneChart } from './GeneChart';
import { GenomeInspector } from './GenomeInspector';
import { PopulationChart } from './PopulationChart';
import { WorldCanvas } from './WorldCanvas';

const TABS: readonly { id: ActiveTab; label: string }[] = [
  { id: 'controls', label: en.tabControls },
  { id: 'charts', label: en.tabCharts },
  { id: 'inspector', label: en.tabInspector },
  { id: 'experiments', label: en.tabExperiments },
];

export function App() {
  useSimStore((s) => s.uiVersion);
  const world = useSimStore((s) => s.world);
  const activeTab = useSimStore((s) => s.activeTab);
  const setActiveTab = useSimStore((s) => s.setActiveTab);
  const setShowAboutModal = useSimStore((s) => s.setShowAboutModal);

  const latest = world.getLatestMetrics();
  const { wolves, rabbits } = world.getSpeciesCounts();

  return (
    <div className="app-shell">
      <main className="canvas-pane">
        <header className="hud-bar">
          <div className="hud-brand">
            <h1>{en.appTitle}</h1>
          </div>
          <div className="hud-metrics">
            <span className="hud-stat">
              {en.tickLabel} <strong>{world.tick.toLocaleString()}</strong>
            </span>
            <span className="hud-stat">
              <span className="dot wolf" />
              {en.wolvesLabel} <strong>{wolves}</strong>
              {world.extinction.wolfExtinctionTick !== null && (
                <span className="extinct-pill">{en.extinctBadge}</span>
              )}
            </span>
            <span className="hud-stat">
              <span className="dot rabbit" />
              {en.rabbitsLabel} <strong>{rabbits}</strong>
              {world.extinction.rabbitExtinctionTick !== null && (
                <span className="extinct-pill">{en.extinctBadge}</span>
              )}
            </span>
            <span className="hud-stat">
              <span className="dot berry" />
              {en.berriesLabel} <strong>{latest.availableBerries}</strong>
            </span>
            <span className="hud-stat">
              {en.meanGenLabel}{' '}
              <strong>
                {latest.wolf.meanGeneration.toFixed(1)}/{latest.rabbit.meanGeneration.toFixed(1)}
              </strong>
            </span>
            <button
              type="button"
              className="btn small"
              onClick={() => setShowAboutModal(true)}
            >
              ? {en.aboutButton}
            </button>
          </div>
        </header>

        <div className="canvas-wrapper">
          <WorldCanvas />
        </div>
      </main>

      <aside className="sidebar-pane">
        <nav className="tab-bar" aria-label="Inspector and simulation tabs">
          {TABS.map((tab) => (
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
          {activeTab === 'experiments' && (
            <section className="panel-card empty-state">
              <strong>{en.experimentsTitle}</strong>
              <p style={{ margin: '6px 0 0' }}>{en.experimentsSubtitle}</p>
            </section>
          )}
        </div>
      </aside>

      <AboutModal />
    </div>
  );
}
