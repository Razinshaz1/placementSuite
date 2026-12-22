import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bookmark, Check, ExternalLink, Plus } from 'lucide-react';
import { PipelineStrip } from '../components/PipelineStrip';
import { getRouteByPath } from '../data/routes';
import { computeJobMatchScore, extractSkillsByCategory, flattenCategorizedSkills } from '../store/skillEngine';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type { JobMatch } from '../types/suite';

function formatShortDate(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return 'Recent';
  return new Date(time).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function JobsPage() {
  const { state, saveJob, addApplication, loadDemoData } = usePlacementSuite();
  const route = getRouteByPath('/jobs');

  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('Remote');
  const [skillsInput, setSkillsInput] = useState('');
  const [jdText, setJdText] = useState('');

  const savedJobIds = new Set(
    state.applications
      .filter((app) => app.jobId)
      .map((app) => app.jobId),
  );
  const analyzedJobIds = new Set(
    state.jdAnalyses.filter((a) => a.jobId).map((a) => a.jobId),
  );

  const sortedJobs = [...state.jobMatches].sort(
    (a, b) => b.matchScore - a.matchScore,
  );

  const handleSaveJob = (job: JobMatch) => {
    const nextStatus =
      job.status === 'New' || !job.status ? 'Saved' : job.status;
    saveJob({ ...job, status: nextStatus });
    if (!savedJobIds.has(job.id)) {
      addApplication({
        jobId: job.id,
        company: job.company,
        role: job.title,
        stage: 'Saved',
        notes: 'Saved from Job Intelligence Engine.',
      });
    }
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
    const skillsRequired =
      extracted.length > 0 ? extracted : explicitSkills;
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
    };

    saveJob(newJob);
    setTitle('');
    setCompany('');
    setLocation('Remote');
    setSkillsInput('');
    setJdText('');
    setShowAddForm(false);
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">{route.summary}</p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Step 4 · Automated Handoff</span>
          <span className="tag">{state.jobMatches.length} job matches</span>
          <span className="tag">Work Mode: {state.preferences.workMode}</span>
          <span className="tag">Placement Score: {state.readinessScore.total}/100</span>
        </div>
        <div className="cta-row">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            {showAddForm ? 'Close Job Form' : 'Add Job Opening'}
          </button>
          {state.jobMatches.length === 0 ? (
            <button type="button" className="btn-secondary" onClick={loadDemoData}>
              Load Demo Data
            </button>
          ) : null}
        </div>
      </header>

      <PipelineStrip activePath={route.path} />

      {showAddForm ? (
        <section className="panel" aria-label="Add new job opening">
          <div className="panel__header">
            <h2 className="section-heading">Add Job Opening</h2>
            <span className="panel__label">Deterministic Match Scoring</span>
          </div>
          <form className="suite-form" onSubmit={handleAddCustomJob}>
            <div className="grid-2">
              <label className="field">
                <span className="field__label">Role Title *</span>
                <input
                  type="text"
                  className="field__input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Frontend Engineer"
                  required
                />
              </label>
              <label className="field">
                <span className="field__label">Company *</span>
                <input
                  type="text"
                  className="field__input"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Linear"
                  required
                />
              </label>
            </div>
            <div className="grid-2">
              <label className="field">
                <span className="field__label">Location</span>
                <input
                  type="text"
                  className="field__input"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Bengaluru (Hybrid)"
                />
              </label>
              <label className="field">
                <span className="field__label">Required Skills (comma-separated)</span>
                <input
                  type="text"
                  className="field__input"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="React, TypeScript, Docker, AWS"
                />
              </label>
            </div>
            <label className="field">
              <span className="field__label">Full Job Description *</span>
              <textarea
                className="field__textarea"
                rows={4}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste the complete job description so skills can be extracted automatically."
                required
              />
            </label>
            <div className="cta-row" style={{ marginTop: 0 }}>
              <button type="submit" className="btn-primary">
                Save to Job Matches
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {sortedJobs.length === 0 ? (
        <section className="placeholder-frame">
          <p className="eyebrow eyebrow--muted">Empty Pipeline</p>
          <h2 className="placeholder-frame__title">No job matches saved yet</h2>
          <p className="placeholder-frame__text">
            Add a custom job opening or load demo data to test saving roles and handing
            them directly into the JD Analyzer.
          </p>
          <div className="cta-row">
            <button type="button" className="btn-secondary" onClick={loadDemoData}>
              Load Demo Data
            </button>
          </div>
        </section>
      ) : (
        <section className="job-card-list" aria-label="Matched job listings">
          {sortedJobs.map((job) => {
            const isSaved = savedJobIds.has(job.id) || job.status === 'Saved';
            const isAnalyzed = analyzedJobIds.has(job.id);
            return (
              <article key={job.id} className="job-card">
                <div className="job-card__top">
                  <div className="job-card__heading">
                    <h2 className="job-card__title">{job.title}</h2>
                    <p className="job-card__meta">
                      {job.company} · {job.location} · Posted {formatShortDate(job.postedAt)}
                    </p>
                  </div>
                  <div className="job-card__badges">
                    <span className="tag tag--accent">{job.matchScore}% match</span>
                    {job.source ? <span className="tag">{job.source}</span> : null}
                    <span className="tag">{job.status}</span>
                    {isAnalyzed ? <span className="tag tag--success">Analyzed</span> : null}
                  </div>
                </div>

                <p className="job-card__jd">{job.jdText}</p>

                <div className="skill-chips">
                  {job.skillsRequired.map((skill) => (
                    <span key={skill} className="tag">
                      {skill}
                    </span>
                  ))}
                </div>

                <div className="job-card__footer">
                  <span className="state-row__meta">
                    {isSaved
                      ? 'Tracked in Application Tracker'
                      : 'Save to track in pipeline & update Placement Score'}
                  </span>
                  <div className="job-card__actions">
                    {job.applyUrl ? (
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-compact"
                      >
                        Apply
                        <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleSaveJob(job)}
                    >
                      {isSaved ? (
                        <>
                          <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                          Saved
                        </>
                      ) : (
                        <>
                          <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />
                          Save Job
                        </>
                      )}
                    </button>
                    <Link
                      to={`/analyze?jobId=${encodeURIComponent(job.id)}`}
                      state={{ jobId: job.id }}
                      className="btn-primary"
                    >
                      Analyze JD
                      <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <nav className="pager" aria-label="Adjacent modules">
        <Link to="/" className="pager__link">
          <span className="pager__dir">
            <ArrowLeft size={12} strokeWidth={1.75} aria-hidden="true" />
            Previous
          </span>
          <span className="pager__title">Overview</span>
        </Link>
        <Link to="/analyze" className="pager__link pager__link--next">
          <span className="pager__dir">
            Next
            <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="pager__title">02 · JD Analyzer + Round Mapping</span>
        </Link>
      </nav>
    </div>
  );
}
