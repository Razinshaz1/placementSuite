import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { PipelineStrip } from '../components/PipelineStrip';
import { getRouteByPath } from '../data/routes';
import { STAGE_PROGRESS_POINTS } from '../store/suiteReadiness';
import {
  APPLICATION_STAGE_ORDER,
  getApplicationStageCounts,
} from '../store/suiteSelectors';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type { ApplicationStage } from '../types/suite';

type StageFilter = 'All' | ApplicationStage;

function formatTimestamp(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '—';
  return new Date(time).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ApplicationsPage() {
  const {
    state,
    updateApplicationStage,
    updateApplicationNotes,
    removeApplication,
    loadDemoData,
  } = usePlacementSuite();
  const route = getRouteByPath('/applications');
  const [selectedFilter, setSelectedFilter] = useState<StageFilter>('All');

  const stageCounts = getApplicationStageCounts(state);
  const jobById = new Map(state.jobMatches.map((job) => [job.id, job]));

  const sortedApplications = [...state.applications].sort((a, b) => {
    const timeA = Date.parse(a.updatedAt) || 0;
    const timeB = Date.parse(b.updatedAt) || 0;
    return timeB - timeA;
  });

  const filteredApplications =
    selectedFilter === 'All'
      ? sortedApplications
      : sortedApplications.filter((app) => app.stage === selectedFilter);

  const filterTabs: Array<{ key: StageFilter; label: string; count: number }> = [
    { key: 'All', label: 'All', count: state.applications.length },
    ...APPLICATION_STAGE_ORDER.map((stage) => ({
      key: stage,
      label: stage,
      count: stageCounts[stage],
    })),
  ];

  const isHighlightedStage = (stage: ApplicationStage): boolean =>
    stage === 'Interview Scheduled' ||
    stage === 'Interview Completed' ||
    stage === 'Offer';

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">Applications Pipeline</h1>
        <p className="page-lead">
          Move saved jobs smoothly across all six pipeline stages, keep notes synced to{' '}
          <span className="font-mono">placementSuiteState</span>, and watch your
          Placement Score update in real time.
        </p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Step 6 · Pipeline System</span>
          <span className="tag">
            Application Progress: {state.readinessScore.breakdown.applicationProgress}
            /100 (10% weight)
          </span>
          <span className="tag">
            Placement Score: {state.readinessScore.total}/100
          </span>
        </div>
      </header>

      <PipelineStrip activePath={route.path} />

      {/* Stage Filter Tabs */}
      <div className="filter-tabs" role="tablist" aria-label="Filter applications by stage">
        {filterTabs.map((tab) => {
          const isActive = selectedFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={isActive ? 'filter-tab filter-tab--active' : 'filter-tab'}
              onClick={() => setSelectedFilter(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="filter-tab__count">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Filtered List or Calm Empty State */}
      {filteredApplications.length === 0 ? (
        <section className="placeholder-frame" aria-label="No applications in stage">
          <p className="eyebrow eyebrow--muted">
            {selectedFilter === 'All' ? 'Empty Pipeline' : selectedFilter}
          </p>
          <h2 className="placeholder-frame__title">
            {selectedFilter === 'All'
              ? 'No applications tracked yet'
              : `No applications in "${selectedFilter}"`}
          </h2>
          <p className="placeholder-frame__text">
            {selectedFilter === 'All'
              ? 'Save a job in Job Intelligence to start tracking it through Applied, Interview, and Offer stages.'
              : 'Move an application into this stage using its stage selector, or browse more opportunities in Job Intelligence.'}
          </p>
          <div className="cta-row">
            <Link to="/jobs" className="btn-primary">
              Browse Jobs
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            {selectedFilter !== 'All' ? (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSelectedFilter('All')}
              >
                Show All Applications
              </button>
            ) : state.jobMatches.length === 0 ? (
              <button type="button" className="btn-secondary" onClick={loadDemoData}>
                Load Demo Data
              </button>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="app-card-list" aria-label="Tracked applications">
          {filteredApplications.map((app) => {
            const linkedJob = app.jobId ? jobById.get(app.jobId) : undefined;
            const stagePoints = STAGE_PROGRESS_POINTS[app.stage];
            const analyzePath = app.jobId
              ? `/analyze?jobId=${encodeURIComponent(app.jobId)}`
              : '/analyze';

            return (
              <article key={app.id} className="app-card">
                <div className="app-card__top">
                  <div className="job-card__heading">
                    <h2 className="job-card__title">{app.role}</h2>
                    <p className="job-card__meta">
                      {app.company}
                      {linkedJob ? ` · ${linkedJob.location}` : ''}
                      {` · Updated ${formatTimestamp(app.updatedAt)}`}
                    </p>
                  </div>
                  <div className="job-card__badges">
                    {linkedJob ? (
                      <span className="tag">{linkedJob.matchScore}% match</span>
                    ) : null}
                    <span
                      className={
                        isHighlightedStage(app.stage) ? 'tag tag--accent' : 'tag'
                      }
                    >
                      {app.stage} · {stagePoints} pts
                    </span>
                  </div>
                </div>

                <label className="field">
                  <span className="field__label">Notes (auto-saved)</span>
                  <textarea
                    className="field__textarea"
                    rows={2}
                    value={app.notes}
                    onChange={(event) =>
                      updateApplicationNotes(app.id, event.target.value)
                    }
                    placeholder="Interview date, recruiter contact, prep reminder..."
                  />
                </label>

                <div className="app-card__footer">
                  <div className="stage-select-wrap">
                    <label
                      htmlFor={`stage-${app.id}`}
                      className="field__label"
                      style={{ margin: 0 }}
                    >
                      Stage
                    </label>
                    <select
                      id={`stage-${app.id}`}
                      className="stage-select"
                      value={app.stage}
                      onChange={(event) =>
                        updateApplicationStage(
                          app.id,
                          event.target.value as ApplicationStage,
                        )
                      }
                    >
                      {APPLICATION_STAGE_ORDER.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage} ({STAGE_PROGRESS_POINTS[stage]} pts)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="job-card__actions">
                    <Link
                      to={analyzePath}
                      state={app.jobId ? { jobId: app.jobId } : undefined}
                      className="btn-secondary"
                    >
                      Analyze JD
                      <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className="btn-remove"
                      onClick={() => removeApplication(app.id)}
                      aria-label={`Remove ${app.role} at ${app.company}`}
                    >
                      <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <nav className="pager" aria-label="Adjacent modules">
        <Link to="/resume" className="pager__link">
          <span className="pager__dir">
            <ArrowLeft size={12} strokeWidth={1.75} aria-hidden="true" />
            Previous
          </span>
          <span className="pager__title">03 · Resume Builder + ATS Scoring</span>
        </Link>
        <Link to="/dashboard" className="pager__link pager__link--next">
          <span className="pager__dir">
            Next
            <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="pager__title">05 · Central Readiness Score</span>
        </Link>
      </nav>
    </div>
  );
}
