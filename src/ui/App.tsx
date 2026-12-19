import { en } from '../i18n/en';

export function App() {
  return (
    <div className="app-root">
      <header className="app-header">
        <h1>{en.appTitle}</h1>
        <p>{en.appSubtitle}</p>
      </header>
    </div>
  );
}
