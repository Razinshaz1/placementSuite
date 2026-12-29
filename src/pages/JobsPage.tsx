import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  ExternalLink,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { CompanyBadge, EmptyIconFrame } from '../components/Visuals';
import {
  computeJobMatchScore,
  extractSkillsByCategory,
  flattenCategorizedSkills,
} from '../store/skillEngine';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type { JobMatch } from '../types/suite';

function formatShortDate(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '—';
  return new Date(time).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function statusDotClass(status: string): string {
  if (
    status === 'Offer' ||
    status === 'Interview Scheduled' ||
    status === 'Interview Completed'
  ) {
    return 'status-dot status-dot--ok';
  }
  if (status === 'Applied' || status === 'Saved') {
    return 'status-dot status-dot--blue';
  }
  if (status === 'Rejected') {
    return 'status-dot status-dot--err';
  }
  return 'status-dot';
}

export function JobsPage() {
  const { state, saveJob, toggleSaveJob, loadDemoData } = usePlacementSuite();

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [minMatchFilter, setMinMatchFilter] = useState('0');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add-job form fields
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('Remote');
  const [skillsInput, setSkillsInput] = useState('');
  const [jdText, setJdText] = useState('');

  useEffect(() => {
    if (!selectedJobId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedJobId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedJobId]);

  const analyzedJobIds = useMemo(
    () => new Set(state.jdAnalyses.filter((a) => a.jobId).map((a) => a.jobId)),
    [state.jdAnalyses],
  );

  const locationOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const job of state.jobMatches) {
      if (job.location.trim()) unique.add(job.location.trim());
    }
    return [...unique].sort();
  }, [state.jobMatches]);

  const statusOptions = useMemo(() => {
    const unique = new Set<string>(['New', 'Saved', 'Applied']);
    for (const job of state.jobMatches) {
      if (job.status.trim()) unique.add(job.status.trim());
    }
    return [...unique];
  }, [state.jobMatches]);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minScore = Number(minMatchFilter) || 0;

    return [...state.jobMatches]
      .filter((job) => {
        if (q) {
          const hay = `${job.title} ${job.company} ${job.location} ${job.skillsRequired.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (roleFilter !== 'All') {
          if (!job.title.toLowerCase().includes(roleFilter.toLowerCase())) {
            return false;
          }
        }
        if (locationFilter !== 'All' && job.location !== locationFilter) {
          return false;
        }
        if (statusFilter !== 'All' && job.status !== statusFilter) {
          return false;
        }
        if (job.matchScore < minScore) return false;
        return true;
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [
    state.jobMatches,
    query,
    roleFilter,
    locationFilter,
    statusFilter,
    minMatchFilter,
  ]);

  const selectedJob = selectedJobId
    ? state.jobMatches.find((job) => job.id === selectedJobId) ?? null
    : null;

  const hasActiveFilters =
    query.trim().length > 0 ||
    roleFilter !== 'All' ||
    locationFilter !== 'All' ||
    statusFilter !== 'All' ||
    minMatchFilter !== '0';

  const clearFilters = () => {
    setQuery('');
    setRoleFilter('All');
    setLocationFilter('All');
    setStatusFilter('All');
    setMinMatchFilter('0');
  };

  const handleAddCustomJob = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !company.trim() || !jdText.trim()) return;

    const explicitSkills = skillsInput
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const extracted = flattenCategorizedSkills(
      extractSkillsByCategory(jdText, explicitSkills),
    );
    const skillsRequired = extracted.length > 0 ? extracted : explicitSkills;
    const matchScore = computeJobMatchScore(
      skillsRequired,
      state.resumeData.skills,
    );

    const newJob: JobMatch = {
      id: `job-${Date.now().toString(36)}`,
      title: title.trim(),
      company: company.trim(),
      location: location.trim() || 'Remote',
      matchScore,
      jdText: jdText.trim(),
      skillsRequired,
      postedAt: new Date().toISOString(),
      status: 'New',
      saved: false,
      source: 'Manual',
    };

    saveJob(newJob);
    setSelectedJobId(newJob.id);
    setTitle('');
    setCompany('');
    setLocation('Remote');
    setSkillsInput('');
    setJdText('');
    setShowAddForm(false);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">Job Intelligence</h1>
          <p className="page-sub">
            Review matched roles, bookmark favorites for analysis, and inspect full details.
          </p>
        </div>
        <div className="page-head__action">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            {showAddForm ? (
              <>
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
                Close
              </>
            ) : (
              <>
                <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                Add Job
              </>
            )}
          </button>
        </div>
      </header>

      {showAddForm ? (
        <section className="add-job-panel" aria-label="Add job opening">
          <form className="form-stack" onSubmit={handleAddCustomJob}>
            <div className="field-grid-2">
              <label className="field">
                <span className="field__label">Role Title</span>
                <input
                  type="text"
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Frontend Engineer"
                  required
                />
              </label>
              <label className="field">
                <span className="field__label">Company</span>
                <input
                  type="text"
                  className="input"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Stripe"
                  required
                />
              </label>
            </div>
            <div className="field-grid-2">
              <label className="field">
                <span className="field__label">Location</span>
                <input
                  type="text"
                  className="input"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Remote"
                />
              </label>
              <label className="field">
                <span className="field__label">Required Skills (comma-separated)</span>
                <input
                  type="text"
                  className="input"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="React, TypeScript, SQL"
                />
              </label>
            </div>
            <label className="field">
              <span className="field__label">Job Description</span>
              <textarea
                className="textarea"
                rows={4}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste the full job description..."
                required
              />
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="btn-primary">
                Add Role
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="filter-bar" role="search">
        <div className="search-wrap">
          <Search
            size={14}
            strokeWidth={1.75}
            className="search-wrap__icon"
            aria-hidden="true"
          />
          <input
            type="search"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search role, company, or skill…"
            aria-label="Search jobs"
          />
        </div>

        <select
          className="select"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
        >
          <option value="All">All roles</option>
          <option value="Frontend">Frontend</option>
          <option value="Full-Stack">Full-Stack</option>
          <option value="Backend">Backend</option>
          <option value="Product">Product</option>
          {state.preferences.targetRoles.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>

        <select
          className="select"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          aria-label="Filter by location"
        >
          <option value="All">All locations</option>
          {locationOptions.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select
          className="select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="All">All statuses</option>
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>

        <select
          className="select"
          value={minMatchFilter}
          onChange={(e) => setMinMatchFilter(e.target.value)}
          aria-label="Filter by match score"
        >
          <option value="0">Any match</option>
          <option value="60">60%+</option>
          <option value="75">75%+</option>
          <option value="85">85%+</option>
        </select>

        {hasActiveFilters ? (
          <button type="button" className="btn-ghost" onClick={clearFilters}>
            Reset
          </button>
        ) : null}
      </div>

      {state.jobMatches.length === 0 ? (
        <div className="empty-state">
          <EmptyIconFrame>
            <Briefcase size={20} strokeWidth={1.75} />
          </EmptyIconFrame>
          <p className="empty-state__title">No jobs tracked yet</p>
          <p className="empty-state__desc">
            Add a job opening manually or load sample data to explore matching and analysis.
          </p>
          <div className="empty-state__actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => setShowAddForm(true)}
            >
              Add Job
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={loadDemoData}
            >
              Load sample data
            </button>
          </div>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="empty-state">
          <EmptyIconFrame>
            <Search size={18} strokeWidth={1.75} />
          </EmptyIconFrame>
          <p className="empty-state__title">No matching jobs</p>
          <p className="empty-state__desc">
            Try loosening your search query or clearing the active filters.
          </p>
          <div className="empty-state__actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Location</th>
                <th>Match</th>
                <th>Status</th>
                <th>Posted</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((job) => {
                const isSaved = Boolean(job.saved);
                const isAnalyzed = analyzedJobIds.has(job.id);
                const isSelected = selectedJobId === job.id;

                return (
                  <tr
                    key={job.id}
                    className={isSelected ? 'row-selected' : undefined}
                    onClick={() => setSelectedJobId(job.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <div className="company-cell">
                        <CompanyBadge company={job.company} size={32} />
                        <div style={{ minWidth: 0 }}>
                          <div className="cell-primary">{job.title}</div>
                          <div className="cell-sub">
                            {job.company}
                            {job.source ? ` · ${job.source}` : ''}
                            {isAnalyzed ? ' · Analyzed' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="text-secondary">{job.location}</td>
                    <td>
                      <span className="match-val">
                        <span className="match-val__bar" aria-hidden="true">
                          <span
                            className={
                              job.matchScore >= 80
                                ? 'match-val__fill match-val__fill--high'
                                : 'match-val__fill'
                            }
                            style={{ width: `${job.matchScore}%` }}
                          />
                        </span>
                        {job.matchScore}%
                      </span>
                    </td>
                    <td>
                      <span className={statusDotClass(job.status)}>
                        {job.status}
                      </span>
                    </td>
                    <td className="text-muted tabular">
                      {formatShortDate(job.postedAt)}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="cell-actions">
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
                        >
                          Analyze JD
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Slide-over Detail Drawer */}
      {selectedJob ? (
        <>
          <div
            className="drawer-backdrop"
            onClick={() => setSelectedJobId(null)}
            aria-hidden="true"
          />
          <aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-drawer-title"
          >
            <div className="drawer__head">
              <div className="company-cell">
                <CompanyBadge company={selectedJob.company} size={40} />
                <div>
                  <h2 id="job-drawer-title" className="drawer__title">
                    {selectedJob.title}
                  </h2>
                  <p className="drawer__sub">
                    {selectedJob.company} · {selectedJob.location}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="notif-dismiss"
                onClick={() => setSelectedJobId(null)}
                aria-label="Close job details"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <div className="drawer__body">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '20px',
                  paddingBottom: '16px',
                  borderBottom: '1px solid #E2E8F0',
                  fontSize: '13px',
                }}
              >
                <span className="match-val">
                  <span className="match-val__bar" aria-hidden="true">
                    <span
                      className={
                        selectedJob.matchScore >= 80
                          ? 'match-val__fill match-val__fill--high'
                          : 'match-val__fill'
                      }
                      style={{ width: `${selectedJob.matchScore}%` }}
                    />
                  </span>
                  {selectedJob.matchScore}% match
                </span>
                <span className={statusDotClass(selectedJob.status)}>
                  {selectedJob.status}
                </span>
                <span className="text-muted tabular">
                  {formatShortDate(selectedJob.postedAt)}
                </span>
              </div>

              <div className="section" style={{ gap: '8px' }}>
                <h3 className="section-title">Description</h3>
                <p className="inline-jd">{selectedJob.jdText}</p>
              </div>

              {selectedJob.skillsRequired.length > 0 ? (
                <div className="section" style={{ gap: '8px' }}>
                  <h3 className="section-title">Required skills</h3>
                  <div className="plain-skill-list">
                    {selectedJob.skillsRequired.join(' · ')}
                  </div>
                </div>
              ) : null}

              {selectedJob.source ? (
                <div className="section" style={{ gap: '4px' }}>
                  <h3 className="section-title">Source</h3>
                  <span className="section-meta">{selectedJob.source}</span>
                </div>
              ) : null}
            </div>

            <div className="drawer__foot">
              <div className="drawer__actions">
                <button
                  type="button"
                  className={
                    selectedJob.saved
                      ? 'save-toggle save-toggle--saved'
                      : 'save-toggle'
                  }
                  style={{ height: '36px', padding: '0 14px', fontSize: '13px' }}
                  aria-pressed={Boolean(selectedJob.saved)}
                  onClick={() => toggleSaveJob(selectedJob)}
                >
                  <Bookmark
                    size={13}
                    strokeWidth={1.85}
                    fill={selectedJob.saved ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  {selectedJob.saved ? 'Saved' : 'Save'}
                </button>
                {selectedJob.applyUrl ? (
                  <a
                    href={selectedJob.applyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary"
                  >
                    Apply
                    <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
                  </a>
                ) : null}
              </div>
              <Link
                to={`/analyze?jobId=${encodeURIComponent(selectedJob.id)}`}
                state={{ jobId: selectedJob.id }}
                className="btn-primary"
              >
                Analyze JD
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  );
}
