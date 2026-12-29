import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePlacementSuite } from '../store/usePlacementSuite';

interface ModuleLedgerItem {
  path: string;
  title: string;
  description: string;
  metric: string;
}

export function OverviewPage() {
  const { state } = usePlacementSuite();

  const modules: ModuleLedgerItem[] = [
    {
      path: '/jobs',
      title: 'Job Intelligence',
      description: 'Search, filter, and shortlist opportunities ranked against your profile.',
      metric: `${state.jobMatches.length} matches`,
    },
    {
      path: '/analyze',
      title: 'JD Analyzer',
      description: 'Extract required skills, spot resume gaps, and map interview rounds.',
      metric: `${state.jdAnalyses.length} analyzed`,
    },
    {
      path: '/resume',
      title: 'Resume Builder',
      description: 'Edit every section with a live A4 preview and deterministic ATS score.',
      metric: `ATS ${state.resumeData.atsScore}`,
    },
    {
      path: '/applications',
      title: 'Application Tracker',
      description: 'Move saved roles from applied through interviews and offers.',
      metric: `${state.applications.length} tracked`,
    },
    {
      path: '/dashboard',
      title: 'Readiness Score',
      description: 'Track your weighted placement progress and focus on the next step.',
      metric: `${state.readinessScore.total} / 100`,
    },
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">The Placement Suite</h1>
          <p className="page-sub">
            Job discovery, JD analysis, resume tailoring, and application tracking in one workspace.
          </p>
        </div>
        <div className="page-head__action">
          <Link to="/jobs" className="btn-primary">
            Open Job Intelligence
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <section className="stat-strip" aria-label="Summary metrics">
        <div className="stat-item">
          <span className="stat-item__label">Placement Score</span>
          <span className="stat-item__value">
            {state.readinessScore.total}
            <span className="stat-item__unit">/100</span>
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-item__label">Job Matches</span>
          <span className="stat-item__value">{state.jobMatches.length}</span>
        </div>
        <div className="stat-item">
          <span className="stat-item__label">Applications</span>
          <span className="stat-item__value">{state.applications.length}</span>
        </div>
        <div className="stat-item">
          <span className="stat-item__label">Resume ATS</span>
          <span className="stat-item__value">
            {state.resumeData.atsScore}
            <span className="stat-item__unit">/100</span>
          </span>
        </div>
      </section>

      <section className="section" aria-label="Workspace modules">
        <h2 className="section-title">Pipeline</h2>
        <div className="ledger">
          {modules.map((mod) => (
            <Link key={mod.path} to={mod.path} className="ledger-row">
              <div className="ledger-row__main">
                <span className="ledger-row__title">{mod.title}</span>
                <span className="ledger-row__desc">{mod.description}</span>
              </div>
              <div className="ledger-row__right">
                <span className="ledger-row__metric">{mod.metric}</span>
                <ArrowRight
                  size={15}
                  strokeWidth={1.75}
                  className="ledger-row__arrow"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
