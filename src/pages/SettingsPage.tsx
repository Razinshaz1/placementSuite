import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

const DESIGN_TOKENS = [
  { name: 'Canvas', hex: '#F8FAFC' },
  { name: 'Surface', hex: '#FFFFFF' },
  { name: 'Deep Slate', hex: '#0F172A' },
  { name: 'Cobalt Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Border', hex: '#E2E8F0' },
];

export function SettingsPage() {
  const route = getRouteByPath('/settings');
  const { state, storageKey, hydrationStatus, loadDemoData, resetSuiteData } =
    usePlacementSuite();
  const { preferences } = state;

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">{route.summary}</p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Unified State · {storageKey}</span>
          <span className="tag">Hydration: {hydrationStatus}</span>
        </div>
      </header>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Current Preferences Snapshot</h2>
          <span className="panel__label">Global State</span>
        </div>
        <div className="flow-list">
          <div className="state-row">
            <span className="state-row__title">Target Roles</span>
            <span className="state-row__meta">
              {preferences.targetRoles.length > 0
                ? preferences.targetRoles.join(', ')
                : 'Not set'}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Preferred Locations</span>
            <span className="state-row__meta">
              {preferences.preferredLocations.length > 0
                ? preferences.preferredLocations.join(', ')
                : 'Not set'}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Minimum Salary</span>
            <span className="state-row__meta">
              {preferences.minSalary || 'Not set'}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Work Mode</span>
            <span className="tag">{preferences.workMode}</span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Suite Data Controls</h2>
          <span className="panel__label">Single Store Actions</span>
        </div>
        <p className="prose" style={{ margin: '0 0 16px 0' }}>
          Load realistic demo data to verify cross-module links across Jobs,
          Analyze, Resume, Applications, and Placement Score — or reset the
          entire unified state back to clean defaults.
        </p>
        <div className="cta-row" style={{ marginTop: 0 }}>
          <button type="button" className="btn-primary" onClick={loadDemoData}>
            Load Demo Data
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={resetSuiteData}
          >
            Reset Suite Data
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Design System Baseline</h2>
          <span className="panel__label">Modern SaaS Palette</span>
        </div>
        <p className="prose" style={{ margin: '0 0 16px 0' }}>
          Bright, high-contrast workspace built on light slate (#F8FAFC), crisp
          white cards (#FFFFFF), Deep Slate ink (#0F172A), Cobalt Blue accents
          (#2563EB), and Emerald success highlights (#059669).
        </p>
        <div className="swatch-row">
          {DESIGN_TOKENS.map((token) => (
            <div key={token.name} className="swatch">
              <span
                className="swatch__chip"
                style={{ backgroundColor: token.hex }}
                aria-hidden="true"
              />
              <span>{token.name}</span>
              <span className="text-ink-strong">{token.hex}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
