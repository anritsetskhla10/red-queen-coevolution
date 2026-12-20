import { en } from '../i18n/en';
import { GENE_NAMES, getSpeciesConfig } from '../sim/config';
import { normalizeGene } from '../sim/genome';
import { computeFitness } from '../sim/operators';
import { useSimStore } from '../store/simStore';

export function GenomeInspector() {
  useSimStore((s) => s.uiVersion);
  const world = useSimStore((s) => s.world);
  const selectedAnimalId = useSimStore((s) => s.selectedAnimalId);
  const followSelected = useSimStore((s) => s.followSelected);
  const setFollowSelected = useSimStore((s) => s.setFollowSelected);
  const selectAnimal = useSimStore((s) => s.selectAnimal);

  if (selectedAnimalId === null) {
    return (
      <section className="panel-card empty-state">
        <strong>{en.inspectorEmptyTitle}</strong>
        <p style={{ margin: '6px 0 0' }}>{en.inspectorEmptyHint}</p>
      </section>
    );
  }

  const animal = world.getAnimalById(selectedAnimalId);
  if (!animal) {
    return (
      <section className="panel-card empty-state">
        <strong>
          #{selectedAnimalId} — {en.extinctBadge}
        </strong>
        <p style={{ margin: '6px 0 12px' }}>{en.inspectorDeadNotice}</p>
        <button type="button" className="btn small" onClick={() => selectAnimal(null)}>
          {en.clearSelection}
        </button>
      </section>
    );
  }

  const spCfg = getSpeciesConfig(world.config, animal.species);
  const latest = world.getLatestMetrics();
  const speciesMetrics = animal.species === 'fox' ? latest.fox : latest.rabbit;
  const fitness = computeFitness(animal, world.config);
  const energyPct = Math.max(0, Math.min(100, (animal.energy / animal.maxEnergy) * 100));
  const accentColor = animal.species === 'fox' ? '#f97316' : '#38bdf8';

  const activityText =
    animal.behaviorState === 'flee'
      ? en.stateFleeing
      : animal.behaviorState === 'food'
        ? animal.species === 'fox'
          ? en.stateHunting
          : en.stateForaging
        : animal.behaviorState === 'mate'
          ? en.stateMating
          : en.stateWandering;

  const parentText =
    animal.parentIds[0] === null
      ? en.founderParent
      : animal.parentIds[1] === null
        ? `#${animal.parentIds[0]} (${en.asexualParent})`
        : `#${animal.parentIds[0]} × #${animal.parentIds[1]}`;

  return (
    <>
      <section className="panel-card">
        <div className="inspector-header">
          <span className={`species-badge ${animal.species}`}>
            <span className={`dot ${animal.species}`} />
            {animal.species === 'fox' ? en.speciesFox : en.speciesRabbit} #{animal.id}
          </span>
          <div className="btn-row">
            <button
              type="button"
              className={`btn small ${followSelected ? 'active' : ''}`}
              onClick={() => setFollowSelected(!followSelected)}
            >
              {followSelected ? en.unfollowCamera : en.followCamera}
            </button>
            <button type="button" className="btn small" onClick={() => selectAnimal(null)}>
              {en.clearSelection}
            </button>
          </div>
        </div>

        <div className="slider-group">
          <div className="field-row">
            <span className="field-label">{en.energyLabel}</span>
            <span className="field-value">
              {animal.energy.toFixed(1)} / {animal.maxEnergy.toFixed(1)} ({energyPct.toFixed(0)}%)
            </span>
          </div>
          <div className="energy-bar-track">
            <div
              className="energy-bar-fill"
              style={{
                width: `${energyPct}%`,
                background: energyPct < 25 ? '#ef4444' : accentColor,
              }}
            />
          </div>
        </div>

        <div className="meta-grid">
          <div className="meta-item">
            <span className="field-label">{en.generationLabel}</span>
            <span className="field-value">{animal.generation}</span>
          </div>
          <div className="meta-item">
            <span className="field-label">{en.fitnessLabel}</span>
            <span className="field-value">{fitness.toFixed(3)}</span>
          </div>
          <div className="meta-item">
            <span className="field-label">{en.ageLabel}</span>
            <span className="field-value">
              {animal.age} / {spCfg.maxAge}
            </span>
          </div>
          <div className="meta-item">
            <span className="field-label">{en.offspringLabel}</span>
            <span className="field-value">{animal.offspringCount}</span>
          </div>
        </div>

        <div className="meta-grid">
          <div className="meta-item">
            <span className="field-label">{en.behaviorLabel}</span>
            <span className="field-value">{activityText}</span>
          </div>
          <div className="meta-item">
            <span className="field-label">{en.parentsLabel}</span>
            <span className="field-value">{parentText}</span>
          </div>
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-card-title">
          <span>{en.genomeBreakdownTitle}</span>
          <span style={{ fontWeight: 400, textTransform: 'none', fontSize: 10 }}>
            {en.speciesMeanLegend}
          </span>
        </div>

        {GENE_NAMES.map((gene) => {
          const val = animal.genome[gene];
          const range = spCfg.geneRanges[gene];
          const mean = speciesMetrics.genes[gene].mean;
          const pct = normalizeGene(gene, val, animal.species, world.config) * 100;
          const meanPct = normalizeGene(gene, mean, animal.species, world.config) * 100;
          const unused = animal.species === 'fox' && gene === 'fleeWeight';

          return (
            <div key={gene} className="gene-row" style={{ opacity: unused ? 0.55 : 1 }}>
              <div className="gene-row-top">
                <span className="field-label">
                  {en.genes[gene]}{' '}
                  {unused && <span style={{ fontSize: 10 }}>{en.ignoredByFoxes}</span>}
                </span>
                <span className="field-value">
                  {gene === 'visionRadius' ? val.toFixed(1) : val.toFixed(2)}{' '}
                  <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                    [{range.min}–{range.max}]
                  </span>
                </span>
              </div>
              <div className="gene-bar-track">
                <div
                  className="gene-bar-fill"
                  style={{ width: `${pct}%`, background: accentColor }}
                />
                <div
                  className="gene-mean-marker"
                  style={{ left: `${meanPct}%` }}
                  title={`Species mean: ${mean.toFixed(2)}`}
                />
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}
