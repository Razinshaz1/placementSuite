import { getRouteByPath } from '../data/routes';

const DESIGN_TOKENS = [
  { name: 'Background', hex: '#F7F6F3' },
  { name: 'Surface', hex: '#FFFFFF' },
  { name: 'Primary Text', hex: '#111111' },
  { name: 'Accent', hex: '#8B0000' },
  { name: 'Border', hex: '#DDDAD2' },
];

const PLANNED_SETTINGS = [
  {
    title: 'Target Role Profile',
    description:
      'Preferred titles, locations, experience range, and work modes shared with Job Intelligence.',
  },
  {
    title: 'Notification & Digest Rules',
    description:
      'Alert cadence, minimum match threshold, and source toggles for job tracking.',
  },
  {
    title: 'Readiness Score Weights',
    description:
      'Configurable weights balancing Job Match, JD Prep, Resume ATS, and Pipeline Momentum.',
  },
  {
    title: 'Candidate Master Profile',
    description:
      'Canonical contact details, links, and base experience blocks inherited by the Resume Builder.',
  },
];

export function SettingsPage() {
  const route = getRouteByPath('/settings');

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">{route.summary}</p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Shell Ready · Read-Only</span>
        </div>
      </header>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Planned Configuration Sections</h2>
          <span className="panel__label">Pending Step</span>
        </div>
        <ul className="spec-list">
          {PLANNED_SETTINGS.map((item, idx) => (
            <li key={item.title} className="spec-list__item">
              <span className="spec-list__index">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="spec-list__body">
                <p className="spec-list__title">{item.title}</p>
                <p className="spec-list__desc">{item.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Design System Baseline</h2>
          <span className="panel__label">KodNest Premium</span>
        </div>
        <p className="prose" style={{ margin: '0 0 16px 0' }}>
          Active shell tokens enforce an editorial off-white ground, crisp ink typography
          with serif headings and sans-serif body (max 720px measure), a strict
          8 / 16 / 24 / 40 / 64px spacing scale, and deep red accents with no gradients,
          glassmorphism, or neon.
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
              <span style={{ color: '#111111' }}>{token.hex}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
