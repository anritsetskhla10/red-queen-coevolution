import { en } from '../i18n/en';
import { WorldCanvas } from './WorldCanvas';

export function App() {
  return (
    <div className="app-shell">
      <main className="canvas-pane">
        <WorldCanvas />
      </main>
      <aside className="sidebar-pane">
        <header className="sidebar-header">
          <h1>{en.appTitle}</h1>
          <p>{en.appSubtitle}</p>
        </header>
      </aside>
    </div>
  );
}
