import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { OVERVIEW_ROUTE, PIPELINE_ROUTES } from '../data/routes';

const PILLARS = [
  {
    eyebrow: 'Pillar I',
    title: 'Job Notification Tracker',
    desc: 'Feeds the discovery layer with structured, filtered role intelligence before analysis begins.',
  },
  {
    eyebrow: 'Pillar II',
    title: 'Placement Readiness Platform',
    desc: 'Deconstructs job descriptions, maps interview rounds, and identifies targeted skill gaps.',
  },
  {
    eyebrow: 'Pillar III',
    title: 'AI Resume Builder',
    desc: 'Tailors clean, ATS-aligned resumes against each analyzed role and links them to applications.',
  },
];

export function OverviewPage() {
  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{OVERVIEW_ROUTE.eyebrow}</p>
        <h1 className="page-title">The Placement Suite</h1>
        <p className="page-lead">{OVERVIEW_ROUTE.summary}</p>
        <div className="cta-row">
          <Link to="/jobs" className="btn-primary">
            Open Job Intelligence
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link to="/proof" className="btn-secondary">
            View Route Architecture
          </Link>
        </div>
      </header>

      <section aria-labelledby="pillars-heading">
        <div className="panel__header" style={{ borderBottom: 'none', marginBottom: '8px', paddingBottom: 0 }}>
          <h2 id="pillars-heading" className="section-heading">
            Three Systems, One Pipeline
          </h2>
          <span className="panel__label">Architecture</span>
        </div>
        <div className="system-pillars">
          {PILLARS.map((pillar) => (
            <article key={pillar.title} className="pillar-card">
              <span className="eyebrow eyebrow--muted" style={{ margin: 0 }}>
                {pillar.eyebrow}
              </span>
              <h3 className="pillar-card__title">{pillar.title}</h3>
              <p className="pillar-card__desc">{pillar.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="modules-heading">
        <div className="panel__header" style={{ borderBottom: 'none', marginBottom: '8px', paddingBottom: 0 }}>
          <h2 id="modules-heading" className="section-heading">
            Core Pipeline Modules
          </h2>
          <span className="panel__label">5 Modules · Wired</span>
        </div>

        <div className="module-index">
          {PIPELINE_ROUTES.map((route) => (
            <Link key={route.path} to={route.path} className="module-row">
              <span className="module-row__num">{route.stepNumber}</span>
              <div className="module-row__content">
                <h3 className="module-row__title">{route.title}</h3>
                <p className="module-row__summary">{route.summary}</p>
              </div>
              <span className="module-row__action">
                {route.path}
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="panel panel--muted">
        <div className="panel__header">
          <h2 className="section-heading">Shell Status</h2>
          <span className="tag tag--accent">Step 1 Complete</span>
        </div>
        <p className="prose" style={{ margin: 0 }}>
          This milestone establishes the shared navigation shell, design tokens, and all
          eight application routes. Module state, data ingestion, analysis engines, ATS
          scoring, and backend persistence are intentionally deferred to subsequent steps.
        </p>
      </section>
    </div>
  );
}
