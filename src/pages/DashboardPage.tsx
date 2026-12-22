import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { PipelineStrip } from '../components/PipelineStrip';
import { getRouteByPath } from '../data/routes';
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

const BREAKDOWN_LABELS: Array<{
  key: keyof ReturnType<
    typeof usePlacementSuite
  >['state']['readinessScore']['breakdown'];
  label: string;
  weight: string;
}> = [
  { key: 'jobMatchQuality', label: 'Job Match Quality', weight: '15%' },
  { key: 'jdSkillAlignment', label: 'JD Skill Alignment', weight: '25%' },
  { key: 'resumeAtsScore', label: 'Resume ATS Score', weight: '25%' },
  { key: 'applicationProgress', label: 'Application Progress', weight: '20%' },
  { key: 'practiceCompletion', label: 'Practice Completion', weight: '15%' },
];

const REASON_LABELS = {
  both: 'Missing · Practice',
  missing: 'Missing from Resume',
  practice: 'Needs Practice',
} as const;

export function DashboardPage() {
  const { state, loadDemoData } = usePlacementSuite();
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
          Your central placement control center reading live from{' '}
          <span className="font-mono">placementSuiteState</span> — composite readiness{' '}
          <strong style={{ color: '#111111', fontWeight: 600 }}>
            {readinessScore.total} / 100
          </strong>
          .
        </p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Step 3 · Control Center</span>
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

      {/* 2) Resume ATS Score & 3) Current JD Readiness Score */}
      <div className="grid-2">
        <section className="score-card" aria-labelledby="ats-score-heading">
          <div className="score-card__top">
            <h2 id="ats-score-heading" className="section-heading">
              Resume ATS Score
            </h2>
            <span className="panel__label">{resumeData.template}</span>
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
              ? `${resumeData.personalInfo.name} · ${resumeSkillsCount} listed skills across technical, tools, and soft sections.`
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
              Current JD Readiness
            </h2>
            <span className="panel__label">Latest Analysis</span>
          </div>
          {latestAnalysis ? (
            <>
              <div className="score-card__figure">
                <span className="score-card__num">{latestAnalysis.finalScore}</span>
                <span className="score-card__denom">/ 100</span>
              </div>
              <div className="meter" aria-hidden="true">
                <div
                  className="meter__fill"
                  style={{
                    width: `${Math.max(0, Math.min(100, latestAnalysis.finalScore))}%`,
                  }}
                />
              </div>
              <p className="score-card__context">
                <strong style={{ color: '#111111', fontWeight: 500 }}>
                  {latestAnalysis.role}
                </strong>{' '}
                — {latestAnalysis.company} · base {latestAnalysis.baseScore} → final{' '}
                {latestAnalysis.finalScore} ({latestAnalysis.roundMapping.length} rounds)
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
                mapping, skill gaps, and readiness alignment.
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
            <span className="panel__label">Top 5 by Match Score</span>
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

      {/* Composite Readiness Breakdown (from unified state) */}
      <section className="panel" aria-labelledby="readiness-breakdown-heading">
        <div className="panel__header">
          <h2 id="readiness-breakdown-heading" className="section-heading">
            Composite Readiness Breakdown: {readinessScore.total} / 100
          </h2>
          <span className="panel__label">Weighted Formula</span>
        </div>
        <div>
          {BREAKDOWN_LABELS.map((item) => {
            const score = readinessScore.breakdown[item.key];
            return (
              <div
                key={item.key}
                className="state-row"
                style={{ flexDirection: 'column', alignItems: 'stretch' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <span className="state-row__title">{item.label}</span>
                  <span
                    className="font-mono"
                    style={{ fontSize: '12px', color: '#42413D' }}
                  >
                    {score}/100 · weight {item.weight}
                  </span>
                </div>
                <div className="meter" aria-hidden="true">
                  <div className="meter__fill" style={{ width: `${score}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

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
