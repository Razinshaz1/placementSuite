import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PIPELINE_ROUTES } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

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

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OverviewPage() {
  const { state, storageKey, hydrationStatus, loadDemoData, resetSuiteData } =
    usePlacementSuite();

  const moduleCounts: Record<string, string> = {
    '/jobs': `${state.jobMatches.length} matches`,
    '/analyze': `${state.jdAnalyses.length} analyses`,
    '/resume': `ATS ${state.resumeData.atsScore}`,
    '/applications': `${state.applications.length} tracked`,
    '/dashboard': `Score ${state.readinessScore.total}`,
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">Unified Data Model · Step 2</p>
        <h1 className="page-title">The Placement Suite</h1>
        <p className="page-lead">
          A unified placement operating system connecting Job Notification Tracker,
          Placement Readiness Platform, and AI Resume Builder through one global state
          persisted under <span className="font-mono">{storageKey}</span>.
        </p>
        <div className="cta-row">
          <Link to="/jobs" className="btn-primary">
            Open Job Intelligence
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <button type="button" className="btn-secondary" onClick={loadDemoData}>
            Load Demo Data
          </button>
          <button type="button" className="btn-ghost" onClick={resetSuiteData}>
            Reset Data
          </button>
        </div>
      </header>

      <section className="metric-strip" aria-label="Global suite summary">
        <div className="metric-cell">
          <span className="metric-cell__label">Readiness Score</span>
          <span className="metric-cell__value metric-cell__value--accent">
            {state.readinessScore.total}
          </span>
          <span className="metric-cell__sub">Composite / 100</span>
        </div>
        <div className="metric-cell">
          <span className="metric-cell__label">Job Matches</span>
          <span className="metric-cell__value">{state.jobMatches.length}</span>
          <span className="metric-cell__sub">
            {state.preferences.targetRoles.length} target roles
          </span>
        </div>
        <div className="metric-cell">
          <span className="metric-cell__label">Applications</span>
          <span className="metric-cell__value">{state.applications.length}</span>
          <span className="metric-cell__sub">{state.jdAnalyses.length} JD analyses</span>
        </div>
        <div className="metric-cell">
          <span className="metric-cell__label">Resume ATS</span>
          <span className="metric-cell__value">{state.resumeData.atsScore}</span>
          <span className="metric-cell__sub">{state.resumeData.template} template</span>
        </div>
      </section>

      <section aria-labelledby="pillars-heading">
        <div
          className="panel__header"
          style={{ borderBottom: 'none', marginBottom: '8px', paddingBottom: 0 }}
        >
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
        <div
          className="panel__header"
          style={{ borderBottom: 'none', marginBottom: '8px', paddingBottom: 0 }}
        >
          <h2 id="modules-heading" className="section-heading">
            Core Pipeline Modules
          </h2>
          <span className="panel__label">5 Modules · Unified State</span>
        </div>

        <div className="module-index">
          {PIPELINE_ROUTES.map((route) => (
            <Link key={route.path} to={route.path} className="module-row">
              <span className="module-row__num">{route.stepNumber}</span>
              <div className="module-row__content">
                <h3 className="module-row__title">{route.title}</h3>
                <p className="module-row__summary">{route.summary}</p>
              </div>
              <div className="module-row__right">
                <span className="module-row__count">{moduleCounts[route.path]}</span>
                <span className="module-row__action">
                  {route.path}
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="panel panel--muted">
        <div className="panel__header">
          <h2 className="section-heading">Persistence Status</h2>
          <span className="tag tag--accent">{hydrationStatus}</span>
        </div>
        <p className="prose" style={{ margin: 0 }}>
          Every module reads from and writes to one structured object stored at{' '}
          <span className="font-mono">{storageKey}</span>. Last updated:{' '}
          <span className="font-mono">{formatTimestamp(state.lastActivity)}</span>.
        </p>
      </section>
    </div>
  );
}
