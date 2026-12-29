import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Briefcase, Check } from 'lucide-react';
import {
  CompanyBadge,
  EmptyIconFrame,
  ScoreRing,
  TrendSparkline,
} from '../components/Visuals';
import {
  getActivityFeed,
  getReadinessTrend,
  getRecommendedActions,
  getTopJobMatches,
} from '../store/suiteSelectors';
import { usePlacementSuite } from '../store/usePlacementSuite';

function formatRelative(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '—';
  const diffMin = Math.round((Date.now() - ms) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function OverviewPage() {
  const { state, toggleSaveJob } = usePlacementSuite();

  const firstName = state.resumeData.personalInfo.name.trim().split(/\s+/)[0];
  const savedJobsCount = state.jobMatches.filter((j) => j.saved).length;
  const activeApps = state.applications.filter(
    (app) => app.stage !== 'Rejected',
  );
  const interviewCount = state.applications.filter(
    (app) =>
      app.stage === 'Interview Scheduled' ||
      app.stage === 'Interview Completed',
  ).length;
  const appliedCount = state.applications.filter(
    (app) => app.stage === 'Applied',
  ).length;

  const topJobs = getTopJobMatches(state, 5);
  const trendPoints = getReadinessTrend(state);
  const activityFeed = getActivityFeed(state, 6);
  const recommendedActions = getRecommendedActions(state);

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">
            {firstName ? `Welcome back, ${firstName}` : 'Welcome back'}
          </h1>
          <p className="page-sub">
            {savedJobsCount > 0 || activeApps.length > 0
              ? `You have ${savedJobsCount} saved job${savedJobsCount === 1 ? '' : 's'} and ${activeApps.length} active application${activeApps.length === 1 ? '' : 's'} in progress.`
              : 'Start by shortlisting roles in Job Intelligence or uploading your resume.'}
          </p>
        </div>
        <div className="page-head__action">
          <Link to="/jobs" className="btn-primary">
            Open Job Intelligence
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Live KPI Strip (4 subtle cards with lightweight visuals) */}
      <section className="kpi-grid" aria-label="Key metrics">
        <Link to="/dashboard" className="kpi-card">
          <div className="kpi-card__meta">
            <span className="kpi-card__label">Placement Score</span>
            <span className="kpi-card__value">
              {state.readinessScore.total}
              <span className="kpi-card__unit">/100</span>
            </span>
          </div>
          <ScoreRing value={state.readinessScore.total} size={46} strokeWidth={4} />
        </Link>

        <Link to="/jobs" className="kpi-card kpi-card--col">
          <span className="kpi-card__label">Saved &amp; Matched Jobs</span>
          <span className="kpi-card__value">
            {savedJobsCount}
            <span className="kpi-card__unit">/ {state.jobMatches.length}</span>
          </span>
          <span className="kpi-card__sub">
            {state.jobMatches.length} matched roles tracked
          </span>
        </Link>

        <Link to="/applications" className="kpi-card kpi-card--col">
          <span className="kpi-card__label">Active Applications</span>
          <span className="kpi-card__value">{activeApps.length}</span>
          <span className="kpi-card__sub">
            {interviewCount > 0
              ? `${interviewCount} interviewing · ${appliedCount} applied`
              : appliedCount > 0
                ? `${appliedCount} applied`
                : 'Ready to submit'}
          </span>
        </Link>

        <Link to="/resume" className="kpi-card kpi-card--col">
          <span className="kpi-card__label">Resume ATS Score</span>
          <span className="kpi-card__value">
            {state.resumeData.atsScore}
            <span className="kpi-card__unit">/100</span>
          </span>
          <div className="progress progress--thin" aria-hidden="true">
            <div
              className={
                state.resumeData.atsScore >= 70
                  ? 'progress__fill progress__fill--blue'
                  : 'progress__fill'
              }
              style={{
                width: `${Math.max(0, Math.min(100, state.resumeData.atsScore))}%`,
              }}
            />
          </div>
        </Link>
      </section>

      {/* Two-Column Dashboard Body (65% / 35%) */}
      <div className="overview-body">
        {/* Left Column (65%) */}
        <div className="overview-col">
          <section className="surface-block" aria-labelledby="trend-heading">
            <div className="section-head">
              <h2 id="trend-heading" className="section-title">
                Readiness &amp; pipeline trend
              </h2>
              <span className="section-meta">Last 7 days</span>
            </div>
            <TrendSparkline points={trendPoints} />
          </section>

          <section className="surface-block" aria-labelledby="top-matches-heading">
            <div className="section-head">
              <h2 id="top-matches-heading" className="section-title">
                Recent top job matches
              </h2>
              <Link to="/jobs" className="link-subtle">
                View all
                <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {topJobs.length === 0 ? (
              <div className="empty-state" style={{ padding: '28px 16px' }}>
                <EmptyIconFrame>
                  <Briefcase size={18} strokeWidth={1.75} />
                </EmptyIconFrame>
                <p className="empty-state__title">No job matches yet</p>
                <p className="empty-state__desc">
                  Add a job opening or load sample data in Settings to see live matches.
                </p>
                <Link to="/jobs" className="btn-secondary btn-sm">
                  Go to Job Intelligence
                </Link>
              </div>
            ) : (
              <div>
                {topJobs.map((job) => {
                  const isSaved = Boolean(job.saved);
                  return (
                    <div key={job.id} className="match-list-row">
                      <div className="match-list-row__left">
                        <CompanyBadge company={job.company} size={34} />
                        <div className="match-list-row__info">
                          <span className="match-list-row__title">{job.title}</span>
                          <span className="match-list-row__sub">
                            {job.company} · {job.location}
                          </span>
                        </div>
                      </div>
                      <div className="match-list-row__actions">
                        <span className="ledger-row__metric">
                          {job.matchScore}%
                        </span>
                        <button
                          type="button"
                          className={
                            isSaved
                              ? 'save-toggle save-toggle--saved'
                              : 'save-toggle'
                          }
                          aria-pressed={isSaved}
                          onClick={() => toggleSaveJob(job)}
                        >
                          <Bookmark
                            size={12}
                            strokeWidth={1.85}
                            fill={isSaved ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                        <Link
                          to={`/analyze?jobId=${encodeURIComponent(job.id)}`}
                          state={{ jobId: job.id }}
                          className="link-blue"
                          style={{ fontSize: '12.5px' }}
                        >
                          Analyze
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column (35%) */}
        <div className="overview-col">
          <section className="surface-block" aria-labelledby="recommended-heading">
            <h2 id="recommended-heading" className="section-title">
              Next recommended actions
            </h2>
            <div className="rec-list">
              {recommendedActions.map((action) => (
                <Link key={action.id} to={action.path} className="rec-item">
                  <span
                    className={
                      action.done
                        ? 'rec-item__check rec-item__check--done'
                        : 'rec-item__check'
                    }
                    aria-hidden="true"
                  >
                    <Check size={10} strokeWidth={2.5} />
                  </span>
                  <span
                    className={
                      action.done
                        ? 'rec-item__label rec-item__label--done'
                        : 'rec-item__label'
                    }
                  >
                    {action.label}
                  </span>
                  <ArrowRight
                    size={13}
                    strokeWidth={1.75}
                    className="text-muted"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </section>

          <section className="surface-block" aria-labelledby="activity-heading">
            <h2 id="activity-heading" className="section-title">
              Live activity
            </h2>
            {activityFeed.length === 0 ? (
              <p className="section-meta" style={{ margin: 0 }}>
                Your recent job saves, analyses, and updates will appear here.
              </p>
            ) : (
              <div className="feed-list">
                {activityFeed.map((item) => (
                  <Link key={item.id} to={item.path} className="feed-item">
                    <span className="feed-item__dot" aria-hidden="true" />
                    <div className="feed-item__body">
                      <div className="feed-item__top">
                        <span className="feed-item__title">{item.label}</span>
                        <span className="feed-item__time">
                          {formatRelative(item.timestamp)}
                        </span>
                      </div>
                      <span className="feed-item__detail">{item.detail}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
