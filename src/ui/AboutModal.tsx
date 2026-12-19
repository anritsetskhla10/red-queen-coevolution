import { useEffect } from 'react';
import { en } from '../i18n/en';
import { useSimStore } from '../store/simStore';

export function AboutModal() {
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
      aria-label={en.aboutTitle}
      onClick={() => setShowAboutModal(false)}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{en.aboutTitle}</h2>
          <button
            type="button"
            className="btn small"
            onClick={() => setShowAboutModal(false)}
          >
            {en.aboutClose}
          </button>
        </div>

        <div className="modal-section">
          <h3>{en.aboutStoryTitle}</h3>
          <p>{en.aboutStoryBody}</p>
        </div>

        <div className="modal-section">
          <h3>{en.aboutGenesTitle}</h3>
          <ul>
            {en.aboutGenesItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="modal-section">
          <h3>{en.aboutOperatorsTitle}</h3>
          <ul>
            {en.aboutOperatorsItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
