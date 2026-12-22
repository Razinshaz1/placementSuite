import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { PipelineStrip } from '../components/PipelineStrip';
import { getRouteByPath } from '../data/routes';
import type { NotificationPriority } from '../store/notificationEngine';
import {
  computeContribution,
  READINESS_WEIGHTS,
} from '../store/suiteReadiness';
import {
  APPLICATION_STAGE_ORDER,
  getApplicationStageCounts,
  getLatestJdAnalysis,
  getNextActionRecommendation,
  getResumeSkillList,
  getTopJobMatches,
  getWeakSkills,
} from '../store/suiteSelectors';
import { usePlacementSuite } from '../store/usePlacementSuite';

const REASON_LABELS = {
  both: 'Missing · Practice',
  missing: 'Missing from Resume',
  practice: 'Needs Practice',
} as const;

function nudgePriorityClass(priority: NotificationPriority): string {
  if (priority === 'High') return 'tag tag--accent';
  if (priority === 'Medium') return 'tag tag--medium';
  return 'tag';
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
  const route = getRouteByPath('/dashboard');

  const topJobs = getTopJobMatches(state, 5);
  const latestAnalysis = getLatestJdAnalysis(state);
  const stageCounts = getApplicationStageCounts(state);
  const weakSkills = getWeakSkills(state, 8);
  const nextAction = getNextActionRecommendation(state);
  const resumeSkillsCount = getResumeSkillList(state).length;
  const { readinessScore, resumeData } = state;

  const isCompletelyEmpty =
    state.jobMatches.length === 0 &&
    state.jdAnalyses.length === 0 &&
    state.applications.length === 0 &&
    !resumeData.personalInfo.name;

  const latestAnalyzePath = latestAnalysis?.jobId
    ? `/analyze?jobId=${encodeURIComponent(latestAnalysis.jobId)}`
    : '/analyze';

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">Unified Dashboard</h1>
        <p className="page-lead">
          Single source of truth for your placement progress, computed deterministically
          from <span className="font-mono">placementSuiteState</span>.
        </p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Step 5 · Central Readiness Engine</span>
          <span className="tag">{state.jobMatches.length} jobs</span>
          <span className="tag">{state.jdAnalyses.length} analyses</span>
          <span className="tag">{state.applications.length} applications</span>
          {isCompletelyEmpty ? (
            <button type="button" className="btn-compact" onClick={loadDemoData}>
              Load Demo Data
            </button>
          ) : null}
        </div>
      </header>

      <PipelineStrip activePath={route.path} />

      {/* Central Placement Score Hero */}
      <section className="score-hero" aria-labelledby="placement-score-heading">
        <div className="score-hero__top">
          <div>
            <p className="eyebrow" style={{ marginBottom: '4px' }}>
              Unified Placement Score
            </p>
            <h2 id="placement-score-heading" className="score-hero__title">
              Placement Score: {readinessScore.total} / 100
            </h2>
          </div>
          <span className="tag">Weighted Formula · 5 Signals</span>
        </div>
        <div className="meter meter--lg" aria-hidden="true">
          <div
            className="meter__fill"
            style={{ width: `${Math.max(0, Math.min(100, readinessScore.total))}%` }}
          />
        </div>
        <p className="score-hero__meta">
          Auto-recalculates whenever a job is saved, a JD is analyzed, a checklist or
          skill rating is toggled, resume skills change, or an application moves stage.
        </p>
      </section>

      {/* 6) Next Action Recommendation */}
      <section className="action-banner" aria-label="Next action recommendation">
        <div className="action-banner__body">
          <span className="eyebrow" style={{ margin: 0 }}>
            Next Action · {nextAction.tag}
          </span>
          <p className="action-banner__text">{nextAction.message}</p>
        </div>
        <Link to={nextAction.ctaPath} className="btn-primary">
          {nextAction.ctaLabel}
          <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </section>

      {/* Behavior-Based Action Nudges (Step 7) */}
      <section className="panel" aria-labelledby="action-nudges-heading">
        <div className="panel__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h2 id="action-nudges-heading" className="section-heading">
              Action Nudges
            </h2>
            <span
              className={
                notifications.length > 0 ? 'tag tag--accent' : 'tag'
              }
            >
              {notifications.length} active
            </span>
          </div>
          {dismissedNotificationsCount > 0 ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={restoreDismissedNotifications}
            >
              Restore {dismissedNotificationsCount} dismissed
            </button>
          ) : (
            <span className="panel__label">Behavior-Based · Live</span>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="empty-inline__text">
            All clear — no pending behavior-based nudges right now. Alerts clear
            automatically once you resolve the underlying condition.
          </p>
        ) : (
          <div className="nudge-strip">
            {notifications.map((nudge) => (
              <div key={nudge.id} className="nudge-row">
                <div className="nudge-row__left">
                  <span className={nudgePriorityClass(nudge.priority)}>
                    {nudge.priority}
                  </span>
                  <span className="nudge-row__msg">{nudge.message}</span>
                </div>
                <div className="nudge-row__actions">
                  <Link to={nudge.actionPath} className="btn-compact">
                    {nudge.actionLabel}
                    <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    className="notif-dismiss"
                    onClick={() => dismissNotification(nudge.id)}
                    aria-label={`Dismiss nudge: ${nudge.message}`}
                  >
                    <X size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5-Part Weighted Breakdown */}
      <section className="panel" aria-labelledby="readiness-breakdown-heading">
        <div className="panel__header">
          <h2 id="readiness-breakdown-heading" className="section-heading">
            Weighted Score Breakdown
          </h2>
          <span className="panel__label">Sum of Contributions</span>
        </div>
        <table className="route-table breakdown-table">
          <thead>
            <tr>
              <th>Component</th>
              <th>Weight</th>
              <th>Raw Score</th>
              <th>Contribution</th>
            </tr>
          </thead>
          <tbody>
            {READINESS_WEIGHTS.map((meta) => {
              const raw = readinessScore.breakdown[meta.key];
              const contribution = computeContribution(raw, meta.weight);
              return (
                <tr key={meta.key}>
                  <td>
                    <div className="state-row__main">
                      <span className="state-row__title">{meta.label}</span>
                      <span className="state-row__meta">{meta.rule}</span>
                    </div>
                    <div className="meter" aria-hidden="true">
                      <div className="meter__fill" style={{ width: `${raw}%` }} />
                    </div>
                  </td>
                  <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>
                    {meta.weightPercent}
                  </td>
                  <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>
                    {raw} / 100
                  </td>
                  <td
                    className="font-mono"
                    style={{
                      whiteSpace: 'nowrap',
                      color: '#8B0000',
                      fontWeight: 500,
                    }}
                  >
                    +{contribution.toFixed(1)} pts
                  </td>
                </tr>
              );
            })}
            <tr>
              <td style={{ fontWeight: 600 }}>Total Placement Score</td>
              <td className="font-mono" style={{ fontWeight: 600 }}>
                100%
              </td>
              <td className="font-mono" style={{ color: '#6C6A63' }}>
                clamped 0–100
              </td>
              <td
                className="font-mono"
                style={{ fontWeight: 600, color: '#8B0000' }}
              >
                {readinessScore.total} / 100
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* 2) Resume ATS Score & 3) Latest JD Alignment */}
      <div className="grid-2">
        <section className="score-card" aria-labelledby="ats-score-heading">
          <div className="score-card__top">
            <h2 id="ats-score-heading" className="section-heading">
              Resume ATS Score
            </h2>
            <span className="panel__label">Weight 25%</span>
          </div>
          <div className="score-card__figure">
            <span
              className={
                resumeData.atsScore >= 70
                  ? 'score-card__num'
                  : 'score-card__num score-card__num--accent'
              }
            >
              {resumeData.atsScore}
            </span>
            <span className="score-card__denom">/ 100</span>
          </div>
          <div className="meter" aria-hidden="true">
            <div
              className="meter__fill"
              style={{ width: `${Math.max(0, Math.min(100, resumeData.atsScore))}%` }}
            />
          </div>
          <p className="score-card__context">
            {resumeData.personalInfo.name
              ? `${resumeData.personalInfo.name} · ${resumeData.template} template · ${resumeSkillsCount} listed skills.`
              : 'No resume profile saved yet. Complete basics to unlock ATS scoring.'}
          </p>
          <div className="score-card__footer">
            <span className="tag">
              {resumeData.atsScore >= 70 ? 'Target Met (70+)' : 'Target: 70+'}
            </span>
            <Link to="/resume" className="inline-link">
              Improve Resume
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="score-card" aria-labelledby="jd-score-heading">
          <div className="score-card__top">
            <h2 id="jd-score-heading" className="section-heading">
              Latest JD Alignment
            </h2>
            <span className="panel__label">Weight 25%</span>
          </div>
          {latestAnalysis ? (
            <>
              <div className="score-card__figure">
                <span className="score-card__num">
                  {readinessScore.breakdown.jdSkillAlignment}
                </span>
                <span className="score-card__denom">% matched</span>
              </div>
              <div className="meter" aria-hidden="true">
                <div
                  className="meter__fill"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, readinessScore.breakdown.jdSkillAlignment),
                    )}%`,
                  }}
                />
              </div>
              <p className="score-card__context">
                Latest analyzed:{' '}
                <strong style={{ color: '#111111', fontWeight: 500 }}>
                  {latestAnalysis.role}
                </strong>{' '}
                — {latestAnalysis.company} ({latestAnalysis.roundMapping.length}{' '}
                rounds, {latestAnalysis.checklist.filter((c) => c.done).length}/
                {latestAnalysis.checklist.length} checklist done).
              </p>
              <div className="score-card__footer">
                <span className="tag">
                  {state.jdAnalyses.length} analyzed{' '}
                  {state.jdAnalyses.length === 1 ? 'JD' : 'JDs'}
                </span>
                <Link to={latestAnalyzePath} className="inline-link">
                  Open Analysis
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="score-card__context">
                No job description analyzed yet. Analyze a matched role to compute round
                mapping, skill gaps, and alignment percentage.
              </p>
              <div className="score-card__footer">
                <span className="tag">No Analysis Yet</span>
                <Link to="/analyze" className="inline-link">
                  Analyze a JD
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </section>
      </div>

      {/* 4) Applications Pipeline */}
      <section aria-labelledby="pipeline-counts-heading">
        <div
          className="panel__header"
          style={{ borderBottom: 'none', marginBottom: '8px', paddingBottom: 0 }}
        >
          <h2 id="pipeline-counts-heading" className="section-heading">
            Applications Pipeline
          </h2>
          <Link to="/applications" className="inline-link">
            Open Tracker
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
        <div className="stage-strip" role="list" aria-label="Application stage counts">
          {APPLICATION_STAGE_ORDER.map((stage) => {
            const count = stageCounts[stage];
            const isActiveHighlight =
              (stage === 'Offer' || stage === 'Interview Scheduled') && count > 0;
            return (
              <div key={stage} className="stage-cell" role="listitem">
                <span
                  className={
                    isActiveHighlight
                      ? 'stage-cell__count stage-cell__count--accent'
                      : 'stage-cell__count'
                  }
                >
                  {count}
                </span>
                <span className="stage-cell__label">{stage}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 1) Daily Job Matches (top 5) & 5) Weak Skill Alert */}
      <div className="dashboard-split">
        <section className="panel" aria-labelledby="daily-matches-heading">
          <div className="panel__header">
            <h2 id="daily-matches-heading" className="section-heading">
              Daily Job Matches
            </h2>
            <span className="panel__label">Top 5 · Weight 30%</span>
          </div>

          {topJobs.length === 0 ? (
            <div className="empty-inline">
              <p className="empty-inline__text">
                No job matches in your global state yet. Load demo data or add jobs via
                Job Intelligence.
              </p>
              <button type="button" className="btn-secondary" onClick={loadDemoData}>
                Load Demo Data
              </button>
            </div>
          ) : (
            <div>
              {topJobs.map((job) => (
                <div key={job.id} className="job-row">
                  <div className="job-row__info">
                    <span className="job-row__title">{job.title}</span>
                    <span className="job-row__meta">
                      {job.company} · {job.location}
                    </span>
                  </div>
                  <div className="job-row__actions">
                    <span className="tag tag--accent">{job.matchScore}%</span>
                    <Link
                      to={`/analyze?jobId=${encodeURIComponent(job.id)}`}
                      state={{ jobId: job.id }}
                      className="btn-compact"
                    >
                      Analyze JD
                      <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: '16px',
              paddingTop: '16px',
              borderTop: '1px solid #DDDAD2',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span className="state-row__meta">
              Showing {topJobs.length} of {state.jobMatches.length} saved matches
            </span>
            <Link to="/jobs" className="inline-link">
              View All Jobs
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="panel" aria-labelledby="weak-skills-heading">
          <div className="panel__header">
            <h2 id="weak-skills-heading" className="section-heading">
              Weak Skill Alert
            </h2>
            <span className="panel__label">JD vs Resume</span>
          </div>

          {state.jdAnalyses.length === 0 ? (
            <p className="empty-inline__text">
              Analyze at least one job description to compare required skills against
              your resume.
            </p>
          ) : weakSkills.length === 0 ? (
            <p className="empty-inline__text">
              All required skills from analyzed JDs are present on your resume and
              marked known.
            </p>
          ) : (
            <div className="skill-alert-list">
              {weakSkills.map((item) => (
                <div key={item.skill} className="skill-alert-row">
                  <div className="skill-alert-row__main">
                    <span className="skill-alert-row__name">{item.skill}</span>
                    <span className="skill-alert-row__meta">
                      {item.roles.join(', ')}
                    </span>
                  </div>
                  <span
                    className={
                      item.reason === 'both' || item.reason === 'missing'
                        ? 'tag tag--accent'
                        : 'tag'
                    }
                  >
                    {REASON_LABELS[item.reason]}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: '16px',
              paddingTop: '16px',
              borderTop: '1px solid #DDDAD2',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Link to="/resume" className="inline-link">
              Update Skills
            </Link>
            <Link to={latestAnalyzePath} className="inline-link">
              Practice in Analyzer
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      <nav className="pager" aria-label="Adjacent modules">
        <Link to="/applications" className="pager__link">
          <span className="pager__dir">
            <ArrowLeft size={12} strokeWidth={1.75} aria-hidden="true" />
            Previous
          </span>
          <span className="pager__title">04 · Application Tracker</span>
        </Link>
        <Link to="/proof" className="pager__link pager__link--next">
          <span className="pager__dir">
            System
            <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="pager__title">Proof &amp; Verification</span>
        </Link>
      </nav>
    </div>
  );
}
