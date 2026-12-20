import { useEffect } from 'react';
import { useSimStore, useStrings } from '../store/simStore';

export function AboutModal() {
  const t = useStrings();
  const showAboutModal = useSimStore((s) => s.showAboutModal);
  const setShowAboutModal = useSimStore((s) => s.setShowAboutModal);

  useEffect(() => {
    if (!showAboutModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAboutModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAboutModal, setShowAboutModal]);

  if (!showAboutModal) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.aboutTitle}
      onClick={() => setShowAboutModal(false)}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.aboutTitle}</h2>
          <button
            type="button"
            className="btn small"
            onClick={() => setShowAboutModal(false)}
          >
            {t.aboutClose}
          </button>
        </div>

        <div className="modal-section">
          <h3>{t.aboutStoryTitle}</h3>
          <p>{t.aboutStoryBody}</p>
        </div>

        <div className="modal-section">
          <h3>{t.aboutGenesTitle}</h3>
          <ul>
            {t.aboutGenesItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="modal-section">
          <h3>{t.aboutOperatorsTitle}</h3>
          <ul>
            {t.aboutOperatorsItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
