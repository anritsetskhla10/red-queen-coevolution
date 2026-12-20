import { GENE_NAMES, getSpeciesConfig } from '../sim/config';
import { normalizeGene } from '../sim/genome';
import { computeFitness } from '../sim/operators';
import { useSimStore, useStrings } from '../store/simStore';

export function GenomeInspector() {
  useSimStore((s) => s.uiVersion);
  const t = useStrings();
  const world = useSimStore((s) => s.world);
  const selectedAnimalId = useSimStore((s) => s.selectedAnimalId);
  const followSelected = useSimStore((s) => s.followSelected);
  const setFollowSelected = useSimStore((s) => s.setFollowSelected);
  const selectAnimal = useSimStore((s) => s.selectAnimal);

  if (selectedAnimalId === null) {
    return (
      <section className="panel-card empty-state">
        <strong>{t.inspectorEmptyTitle}</strong>
        <p style={{ margin: '6px 0 0' }}>{t.inspectorEmptyHint}</p>
      </section>
    );
  }

  const animal = world.getAnimalById(selectedAnimalId);
  if (!animal) {
    return (
      <section className="panel-card empty-state">
        <strong>
          #{selectedAnimalId} — {t.extinctBadge}
        </strong>
        <p style={{ margin: '6px 0 12px' }}>{t.inspectorDeadNotice}</p>
        <button type="button" className="btn small" onClick={() => selectAnimal(null)}>
          {t.clearSelection}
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
      ? t.stateFleeing
      : animal.behaviorState === 'food'
        ? animal.species === 'fox'
          ? t.stateHunting
          : t.stateForaging
        : animal.behaviorState === 'mate'
          ? t.stateMating
          : t.stateWandering;

  const parentText =
    animal.parentIds[0] === null
      ? t.founderParent
      : animal.parentIds[1] === null
        ? `#${animal.parentIds[0]} (${t.asexualParent})`
        : `#${animal.parentIds[0]} × #${animal.parentIds[1]}`;

  return (
    <>
      <section className="panel-card">
        <div className="inspector-header">
          <span className={`species-badge ${animal.species}`}>
            <span className={`dot ${animal.species}`} />
            {animal.species === 'fox' ? t.speciesFox : t.speciesRabbit} #{animal.id}
          </span>
          <div className="btn-row">
            <button
              type="button"
              className={`btn small ${followSelected ? 'active' : ''}`}
              onClick={() => setFollowSelected(!followSelected)}
            >
              {followSelected ? t.unfollowCamera : t.followCamera}
            </button>
            <button type="button" className="btn small" onClick={() => selectAnimal(null)}>
              {t.clearSelection}
            </button>
          </div>
        </div>

        <div className="slider-group">
          <div className="field-row">
            <span className="field-label">{t.energyLabel}</span>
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
            <span className="field-label">{t.generationLabel}</span>
            <span className="field-value">{animal.generation}</span>
          </div>
          <div className="meta-item">
            <span className="field-label">{t.fitnessLabel}</span>
            <span className="field-value">{fitness.toFixed(3)}</span>
          </div>
          <div className="meta-item">
            <span className="field-label">{t.ageLabel}</span>
            <span className="field-value">
              {animal.age} / {spCfg.maxAge}
            </span>
          </div>
          <div className="meta-item">
            <span className="field-label">{t.offspringLabel}</span>
            <span className="field-value">{animal.offspringCount}</span>
          </div>
        </div>

        <div className="meta-grid">
          <div className="meta-item">
            <span className="field-label">{t.behaviorLabel}</span>
            <span className="field-value">{activityText}</span>
          </div>
          <div className="meta-item">
            <span className="field-label">{t.parentsLabel}</span>
            <span className="field-value">{parentText}</span>
          </div>
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-card-title">
          <span>{t.genomeBreakdownTitle}</span>
          <span style={{ fontWeight: 400, textTransform: 'none', fontSize: 10 }}>
            {t.speciesMeanLegend}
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
                  {t.genes[gene]}{' '}
                  {unused && <span style={{ fontSize: 10 }}>{t.ignoredByFoxes}</span>}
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
                  title={`${t.speciesMeanTooltip}: ${mean.toFixed(2)}`}
                />
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}
