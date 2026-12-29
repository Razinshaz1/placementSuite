import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { CompanyBadge, ScoreRing } from '../components/Visuals';
import type { NotificationPriority } from '../store/notificationEngine';
import {
  computeContribution,
  READINESS_WEIGHTS,
} from '../store/suiteReadiness';
import {
  getLatestJdAnalysis,
  getNextActionRecommendation,
  getTopJobMatches,
  getWeakSkills,
} from '../store/suiteSelectors';
import { usePlacementSuite } from '../store/usePlacementSuite';

function nudgeDotClass(priority: NotificationPriority): string {
  if (priority === 'High') return 'status-dot status-dot--err';
  if (priority === 'Medium') return 'status-dot status-dot--warn';
  return 'status-dot';
}

export function DashboardPage() {
  const {
    state,
    notifications,
    dismissedNotificationsCount,
    dismissNotification,
    restoreDismissedNotifications,
    loadDemoData,
  } = usePlacementSuite();

  const { readinessScore } = state;
  const topJobs = getTopJobMatches(state, 5);
  const weakSkills = getWeakSkills(state, 6);
  const latestAnalysis = getLatestJdAnalysis(state);
  const nextAction = getNextActionRecommendation(state);

  const latestAnalyzePath = latestAnalysis?.jobId
    ? `/analyze?jobId=${encodeURIComponent(latestAnalysis.jobId)}`
    : '/analyze';

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">Readiness Score</h1>
          <p className="page-sub">
            Weighted composite score across your job matches, JD prep, resume, and applications.
          </p>
        </div>
        <div className="page-head__action">
          <Link to={nextAction.ctaPath} className="btn-primary">
            {nextAction.ctaLabel}
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Clean Single Score Header */}
      <section className="score-summary" aria-label="Overall readiness score">
        <div className="score-summary__top">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <ScoreRing value={readinessScore.total} size={52} strokeWidth={4.5} />
            <div className="score-summary__figure">
              <span className="score-summary__num">{readinessScore.total}</span>
              <span className="score-summary__denom">/ 100</span>
            </div>
          </div>
          <span className="section-meta">{nextAction.tag}</span>
        </div>
        <div className="progress" aria-hidden="true">
          <div
            className="progress__fill progress__fill--blue"
            style={{ width: `${Math.max(0, Math.min(100, readinessScore.total))}%` }}
          />
        </div>
        <p className="score-summary__hint">{nextAction.message}</p>
      </section>

      {/* Contributing Signals Table */}
      <section className="section" aria-labelledby="signals-heading">
        <div className="section-head">
          <h2 id="signals-heading" className="section-title">
            Contributing signals
          </h2>
          <span className="section-meta">Weighted out of 100</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Signal</th>
                <th>Weight</th>
                <th>Score</th>
                <th style={{ textAlign: 'right' }}>Contribution</th>
              </tr>
            </thead>
            <tbody>
              {READINESS_WEIGHTS.map((meta) => {
                const raw = readinessScore.breakdown[meta.key];
                const contribution = computeContribution(raw, meta.weight);
                return (
                  <tr key={meta.key}>
                    <td>
                      <div className="cell-primary">{meta.label}</div>
                      <div className="cell-sub">{meta.rule}</div>
                    </td>
                    <td className="text-muted tabular">{meta.weightPercent}</td>
                    <td className="tabular" style={{ minWidth: '140px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div className="progress progress--thin" style={{ maxWidth: '88px' }} aria-hidden="true">
                          <div
                            className="progress__fill"
                            style={{ width: `${raw}%` }}
                          />
                        </div>
                        <span>{raw}</span>
                      </div>
                    </td>
                    <td
                      className="tabular text-strong"
                      style={{ textAlign: 'right' }}
                    >
                      +{contribution.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Lower Two-Column Focus Area */}
      <div className="dashboard-cols">
        <section className="section" aria-labelledby="top-matches-heading">
          <div className="section-head">
            <h2 id="top-matches-heading" className="section-title">
              Top job matches
            </h2>
            <Link to="/jobs" className="link-subtle">
              View all
              <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
          {topJobs.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 16px' }}>
              <p className="empty-state__desc">No job matches yet.</p>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={loadDemoData}
              >
                Load sample data
              </button>
            </div>
          ) : (
            <div className="ledger">
              {topJobs.map((job) => (
                <Link
                  key={job.id}
                  to={`/analyze?jobId=${encodeURIComponent(job.id)}`}
                  state={{ jobId: job.id }}
                  className="ledger-row"
                  style={{ padding: '12px 4px' }}
                >
                  <div className="company-cell" style={{ flex: 1 }}>
                    <CompanyBadge company={job.company} size={32} />
                    <div className="ledger-row__main">
                      <span className="ledger-row__title">{job.title}</span>
                      <span className="ledger-row__desc">
                        {job.company} · {job.location}
                      </span>
                    </div>
                  </div>
                  <span className="ledger-row__metric">{job.matchScore}%</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="section" aria-labelledby="next-actions-heading">
          <div className="section-head">
            <h2 id="next-actions-heading" className="section-title">
              Next actions
            </h2>
            {dismissedNotificationsCount > 0 ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={restoreDismissedNotifications}
              >
                Restore ({dismissedNotificationsCount})
              </button>
            ) : (
              <Link to={latestAnalyzePath} className="link-subtle">
                Open Analyzer
                <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}
          </div>

          {notifications.length === 0 && weakSkills.length === 0 ? (
            <p className="section-meta" style={{ margin: 0 }}>
              You&apos;re in good shape — no urgent gaps or reminders.
            </p>
          ) : (
            <div className="ledger">
              {notifications.map((nudge) => (
                <div
                  key={nudge.id}
                  className="ledger-row"
                  style={{ padding: '12px 4px', alignItems: 'flex-start' }}
                >
                  <div className="ledger-row__main" style={{ gap: '4px' }}>
                    <span className={nudgeDotClass(nudge.priority)}>
                      {nudge.priority}
                    </span>
                    <span className="ledger-row__desc" style={{ color: 'var(--ink)' }}>
                      {nudge.message}
                    </span>
                    <Link to={nudge.actionPath} className="link-blue" style={{ fontSize: '12.5px' }}>
                      {nudge.actionLabel}
                      <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                  <button
                    type="button"
                    className="notif-dismiss"
                    onClick={() => dismissNotification(nudge.id)}
                    aria-label={`Dismiss: ${nudge.message}`}
                  >
                    <X size={13} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ))}
              {weakSkills.length > 0 ? (
                <div
                  className="ledger-row"
                  style={{ padding: '12px 4px', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}
                >
                  <span className="ledger-row__title">Missing or weak skills</span>
                  <span className="ledger-row__desc">
                    {weakSkills.map((s) => s.skill).join(', ')}
                  </span>
                  <Link to="/resume" className="link-blue" style={{ fontSize: '12.5px' }}>
                    Update resume skills
                    <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
