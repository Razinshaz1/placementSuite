import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ListChecks, MessageSquare, Trash2 } from 'lucide-react';
import { CompanyBadge, EmptyIconFrame } from '../components/Visuals';
import { APPLICATION_STAGE_ORDER } from '../store/suiteSelectors';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type { ApplicationStage } from '../types/suite';

type FilterTab = 'All' | 'Saved' | 'Applied' | 'Interview' | 'Offer' | 'Rejected';

const FILTER_TABS: FilterTab[] = [
  'All',
  'Saved',
  'Applied',
  'Interview',
  'Offer',
  'Rejected',
];

function formatDate(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '—';
  return new Date(time).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function statusSelectClass(stage: ApplicationStage): string {
  if (stage === 'Offer') return 'status-select status-select--ok';
  if (stage === 'Applied') return 'status-select status-select--applied';
  if (stage === 'Interview Scheduled' || stage === 'Interview Completed') {
    return 'status-select status-select--blue';
  }
  if (stage === 'Rejected') return 'status-select status-select--err';
  return 'status-select';
}

function matchesTab(stage: ApplicationStage, tab: FilterTab): boolean {
  if (tab === 'All') return true;
  if (tab === 'Interview') {
    return stage === 'Interview Scheduled' || stage === 'Interview Completed';
  }
  return stage === tab;
}

export function ApplicationsPage() {
  const {
    state,
    updateApplicationStage,
    updateApplicationNotes,
    removeApplication,
    loadDemoData,
  } = usePlacementSuite();

  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);

  const sortedApplications = [...state.applications].sort((a, b) => {
    const timeA = Date.parse(a.updatedAt) || 0;
    const timeB = Date.parse(b.updatedAt) || 0;
    return timeB - timeA;
  });

  const filtered = sortedApplications.filter((app) =>
    matchesTab(app.stage, activeTab),
  );

  const countForTab = (tab: FilterTab) =>
    state.applications.filter((app) => matchesTab(app.stage, tab)).length;

  const resumeLabel = `${state.resumeData.template} · ATS ${state.resumeData.atsScore}`;

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">Application Tracker</h1>
          <p className="page-sub">
            Track submitted roles, update stages, and keep interview notes alongside each record.
          </p>
        </div>
        <div className="page-head__action">
          <Link to="/jobs" className="btn-primary">
            Browse Jobs
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <div className="tab-strip" role="tablist" aria-label="Filter by status">
        {FILTER_TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              className={active ? 'tab-btn tab-btn--active' : 'tab-btn'}
              onClick={() => setActiveTab(tab)}
            >
              <span>{tab}</span>
              <span className="tab-btn__count">{countForTab(tab)}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <EmptyIconFrame>
            <ListChecks size={18} strokeWidth={1.75} />
          </EmptyIconFrame>
          <p className="empty-state__title">
            {activeTab === 'All'
              ? 'No applications yet'
              : `No applications in ${activeTab}`}
          </p>
          <p className="empty-state__desc">
            {activeTab === 'All'
              ? 'Save a job from Job Intelligence to start tracking it through your pipeline.'
              : 'Change an application status or switch tabs to see other roles.'}
          </p>
          <div className="empty-state__actions">
            <Link to="/jobs" className="btn-primary">
              Browse Jobs
            </Link>
            {activeTab !== 'All' ? (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setActiveTab('All')}
              >
                Show all
              </button>
            ) : state.jobMatches.length === 0 ? (
              <button
                type="button"
                className="btn-secondary"
                onClick={loadDemoData}
              >
                Load sample data
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Role</th>
                <th>Status</th>
                <th>Resume Version</th>
                <th>Last Updated</th>
                <th style={{ textAlign: 'right' }}>Next Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((app) => {
                const isNoteOpen = expandedNoteId === app.id;
                const analyzePath = app.jobId
                  ? `/analyze?jobId=${encodeURIComponent(app.jobId)}`
                  : '/analyze';

                return (
                  <Fragment key={app.id}>
                    <tr>
                      <td>
                        <div className="company-cell">
                          <CompanyBadge company={app.company} size={28} />
                          <span className="cell-primary">{app.company}</span>
                        </div>
                      </td>
                      <td>
                        <div className="text-secondary">{app.role}</div>
                        {app.notes.trim() && !isNoteOpen ? (
                          <div
                            className="cell-sub"
                            style={{
                              maxWidth: '240px',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {app.notes}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <select
                          aria-label={`Status for ${app.role} at ${app.company}`}
                          className={statusSelectClass(app.stage)}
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
                              {stage}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="text-secondary tabular">{resumeLabel}</td>
                      <td className="text-muted tabular">
                        {formatDate(app.updatedAt)}
                      </td>
                      <td>
                        <div className="cell-actions">
                          <Link
                            to={analyzePath}
                            state={app.jobId ? { jobId: app.jobId } : undefined}
                            className="link-blue"
                          >
                            Analyze JD
                          </Link>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() =>
                              setExpandedNoteId(isNoteOpen ? null : app.id)
                            }
                            aria-expanded={isNoteOpen}
                            title="Edit notes"
                          >
                            <MessageSquare
                              size={13}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            {isNoteOpen ? 'Close' : 'Notes'}
                          </button>
                          <button
                            type="button"
                            className="notif-dismiss"
                            onClick={() => removeApplication(app.id)}
                            aria-label={`Remove ${app.role} at ${app.company}`}
                          >
                            <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isNoteOpen ? (
                      <tr className="note-drawer-row">
                        <td colSpan={6}>
                          <label className="field">
                            <span className="field__label">
                              Notes for {app.role} at {app.company}
                            </span>
                            <textarea
                              className="textarea"
                              rows={2}
                              value={app.notes}
                              onChange={(event) =>
                                updateApplicationNotes(app.id, event.target.value)
                              }
                              placeholder="Interview date, recruiter contact, or follow-up reminder…"
                            />
                          </label>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
