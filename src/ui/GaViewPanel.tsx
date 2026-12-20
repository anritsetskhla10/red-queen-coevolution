import { useState } from 'react';
import { GENE_NAMES } from '../sim/config';
import { GaEvent, GaEventType } from '../sim/gaEvents';
import { useSimStore, useStrings } from '../store/simStore';

const EVENT_TYPES: readonly GaEventType[] = [
  'selection',
  'crossover',
  'mutation',
  'birth',
  'death',
];

export function GaViewPanel() {
  useSimStore((s) => s.uiVersion);
  const t = useStrings();
  const world = useSimStore((s) => s.world);
  const running = useSimStore((s) => s.running);
  const pauseOnNextSelection = useSimStore((s) => s.pauseOnNextSelection);
  const setPauseOnNextSelection = useSimStore((s) => s.setPauseOnNextSelection);
  const setRunning = useSimStore((s) => s.setRunning);
  const clearGaEventLog = useSimStore((s) => s.clearGaEventLog);

  const [enabledTypes, setEnabledTypes] = useState<Record<GaEventType, boolean>>({
    selection: true,
    crossover: true,
    mutation: true,
    birth: true,
    death: true,
  });

  const toggleFilter = (type: GaEventType) => {
    setEnabledTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const handlePauseOnNextSelection = () => {
    setPauseOnNextSelection(true);
    if (!running) {
      setRunning(true);
    }
  };

  const events = world.eventLog;
  const filtered: GaEvent[] = [];
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i];
    if (enabledTypes[ev.type]) {
      filtered.push(ev);
    }
  }

  return (
    <>
      <section className="panel-card">
        <div className="panel-card-title">
          <span>{t.gaLogTitle}</span>
          <button type="button" className="btn small" onClick={clearGaEventLog}>
            {t.gaClearLog}
          </button>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className={`btn full ${pauseOnNextSelection ? 'active' : 'primary'}`}
            onClick={handlePauseOnNextSelection}
          >
            {pauseOnNextSelection ? t.gaWaitingForSelection : t.gaPauseOnNextSelection}
          </button>
        </div>

        <div className="ga-counter-grid">
          {EVENT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={`ga-counter-pill ${type} ${enabledTypes[type] ? 'on' : 'off'}`}
              onClick={() => toggleFilter(type)}
            >
              <span>{t.gaEventTypes[type]}</span>
              <strong>{world.eventCounters[type]}</strong>
            </button>
          ))}
        </div>
      </section>

      <section className="panel-card ga-log-card">
        <div className="ga-log-list">
          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: '16px 8px' }}>
              {t.gaLogEmpty}
            </div>
          ) : (
            filtered.map((ev) => (
              <div key={ev.seq} className={`ga-event-row ${ev.type}`}>
                <div className="ga-event-head">
                  <span className={`ga-type-tag ${ev.type}`}>{t.gaEventTypes[ev.type]}</span>
                  <span className={`dot ${ev.species}`} />
                  <span className="ga-event-tick">t={ev.tick}</span>
                </div>

                {ev.type === 'selection' && (
                  <div className="ga-event-body">
                    <div>
                      <strong>{t.operatorNames[ev.operator]}</strong> → {t.gaWinnerLabel}{' '}
                      <strong>#{ev.winnerId}</strong>
                    </div>
                    <div className="ga-cand-list">
                      {ev.candidates.map((c) => (
                        <span
                          key={c.id}
                          className={`ga-cand-chip ${c.id === ev.winnerId ? 'winner' : ''}`}
                        >
                          #{c.id} ({c.fitness.toFixed(2)})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {ev.type === 'crossover' && (
                  <div className="ga-event-body">
                    <div>
                      #{ev.parentAId} × #{ev.parentBId}
                    </div>
                    <div className="ga-bit-strip" aria-label={t.gaBitStripAria}>
                      {ev.sources.map((src, idx) => (
                        <span
                          key={GENE_NAMES[idx]}
                          className={`ga-bit ${src === 'A' ? 'from-a' : 'from-b'}`}
                          title={`${t.genes[GENE_NAMES[idx]]}: ${t.gaParentLabel} ${src}`}
                        >
                          {t.geneAbbr[GENE_NAMES[idx]]}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {ev.type === 'mutation' && (
                  <div className="ga-event-body">
                    <span>{t.genes[ev.gene]}: </span>
                    <code>
                      {ev.oldValue.toFixed(2)} → {ev.newValue.toFixed(2)}
                    </code>
                  </div>
                )}

                {ev.type === 'birth' && (
                  <div className="ga-event-body">
                    {t.gaChildLabel} <strong>#{ev.childId}</strong> ({t.meanGenLabel}{' '}
                    {ev.generation}) ·{' '}
                    {ev.frozen
                      ? t.gaBirthFrozen
                      : ev.asexual
                        ? t.gaBirthAsexual
                        : t.gaBirthSexual}
                  </div>
                )}

                {ev.type === 'death' && (
                  <div className="ga-event-body">
                    #{ev.animalId} · {t.gaCauseLabel}:{' '}
                    <strong>{t.gaDeathCauses[ev.cause]}</strong>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}
