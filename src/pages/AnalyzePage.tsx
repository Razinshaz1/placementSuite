import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Plus } from 'lucide-react';
import { PipelineStrip } from '../components/PipelineStrip';
import { getRouteByPath } from '../data/routes';
import {
  buildDeterministicJdAnalysis,
  crossCheckSkillsWithResume,
  extractSkillsByCategory,
  SKILL_CATEGORY_LABELS,
  SKILL_CATEGORY_ORDER,
} from '../store/skillEngine';
import { getLatestJdAnalysis } from '../store/suiteSelectors';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type { JdAnalysis, JobMatch } from '../types/suite';

interface AnalyzerFormProps {
  initialJob: JobMatch | null;
  initialAnalysis: JdAnalysis | null;
  onAnalyze: (payload: {
    jobId: string;
    role: string;
    company: string;
    jdText: string;
    explicitSkills?: string[];
  }) => void;
}

function AnalyzerForm({
  initialJob,
  initialAnalysis,
  onAnalyze,
}: AnalyzerFormProps) {
  const [role, setRole] = useState(
    initialJob?.title ?? initialAnalysis?.role ?? '',
  );
  const [company, setCompany] = useState(
    initialJob?.company ?? initialAnalysis?.company ?? '',
  );
  const [jdText, setJdText] = useState(
    initialJob?.jdText ?? initialAnalysis?.jdText ?? '',
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!jdText.trim()) return;

    onAnalyze({
      jobId:
        initialJob?.id ??
        initialAnalysis?.jobId ??
        `manual-${(role || company || 'role')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')}`,
      role: role.trim() || 'Target Role',
      company: company.trim() || 'Target Company',
      jdText: jdText.trim(),
      explicitSkills: initialJob?.skillsRequired,
    });
  };

  return (
    <form className="suite-form" onSubmit={handleSubmit}>
      <div className="grid-2">
        <label className="field">
          <span className="field__label">Role Title</span>
          <input
            type="text"
            className="field__input"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Associate Full-Stack Engineer"
            required
          />
        </label>
        <label className="field">
          <span className="field__label">Company</span>
          <input
            type="text"
            className="field__input"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="e.g. KitePay Systems"
            required
          />
        </label>
      </div>
      <label className="field">
        <span className="field__label">Full Job Description *</span>
        <textarea
          className="field__textarea"
          rows={5}
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          placeholder="Paste the job description text here to extract required skills by category and cross-check against your resume."
          required
        />
      </label>
      <div className="cta-row" style={{ marginTop: 0 }}>
        <button type="submit" className="btn-primary">
          Analyze JD
          <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
        {initialJob ? (
          <Link to="/analyze" className="btn-ghost">
            Clear Pre-Selected Job
          </Link>
        ) : null}
      </div>
    </form>
  );
}

export function AnalyzePage() {
  const {
    state,
    addJdAnalysis,
    updateJdSkillConfidence,
    toggleJdChecklistItem,
    addSkillToResume,
    loadDemoData,
  } = usePlacementSuite();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const route = getRouteByPath('/analyze');

  const routeState = location.state as { jobId?: string } | null;
  const selectedJobId = searchParams.get('jobId') ?? routeState?.jobId ?? null;
  const selectedJob = selectedJobId
    ? state.jobMatches.find((job) => job.id === selectedJobId) ?? null
    : null;

  const [lastAddedSkill, setLastAddedSkill] = useState<string | null>(null);

  const selectedAnalysis = selectedJobId
    ? state.jdAnalyses.find((item) => item.jobId === selectedJobId) ?? null
    : null;
  const activeAnalysis = selectedAnalysis ?? getLatestJdAnalysis(state);

  const handleAnalyze = (payload: {
    jobId: string;
    role: string;
    company: string;
    jdText: string;
    explicitSkills?: string[];
  }) => {
    const existing = state.jdAnalyses.find(
      (item) => item.jobId === payload.jobId,
    );
    const { analysisInput } = buildDeterministicJdAnalysis({
      id: existing?.id,
      jobId: payload.jobId,
      company: payload.company,
      role: payload.role,
      jdText: payload.jdText,
      explicitSkills: payload.explicitSkills,
      resumeSkills: state.resumeData.skills,
      existingConfidenceMap: existing?.skillConfidenceMap,
    });
    addJdAnalysis(analysisInput);
    setLastAddedSkill(null);
    navigate(`/analyze?jobId=${encodeURIComponent(payload.jobId)}`, {
      replace: true,
      state: { jobId: payload.jobId },
    });
  };

  const handleAddMissingSkill = (
    skill: string,
    bucket: 'technical' | 'soft' | 'tools',
  ) => {
    addSkillToResume(skill, bucket);
    setLastAddedSkill(skill);
  };

  const activeExplicitSkills = activeAnalysis
    ? [
        ...activeAnalysis.extractedSkills.core,
        ...activeAnalysis.extractedSkills.tools,
        ...activeAnalysis.extractedSkills.soft,
        ...(selectedJob && selectedJob.id === activeAnalysis.jobId
          ? selectedJob.skillsRequired
          : []),
      ]
    : [];

  const alignment = activeAnalysis
    ? crossCheckSkillsWithResume(
        extractSkillsByCategory(activeAnalysis.jdText, activeExplicitSkills),
        state.resumeData.skills,
      )
    : null;

  const formKey = `${selectedJob?.id ?? 'none'}-${selectedAnalysis?.id ?? 'new'}`;

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">{route.summary}</p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Step 4 · Deterministic Analyzer</span>
          <span className="tag">Resume ATS: {state.resumeData.atsScore}/100</span>
          <span className="tag">Placement Score: {state.readinessScore.total}/100</span>
          <span className="tag">{state.jdAnalyses.length} saved analyses</span>
        </div>
      </header>

      <PipelineStrip activePath={route.path} />

      {/* 1) Analyzer Form with auto-load from /jobs handoff */}
      <section className="panel" aria-labelledby="analyzer-form-heading">
        <div className="panel__header">
          <div>
            <h2 id="analyzer-form-heading" className="section-heading">
              {selectedJob
                ? `Analyzing: ${selectedJob.title}`
                : 'Analyze Job Description'}
            </h2>
            {selectedJob ? (
              <p className="state-row__meta" style={{ margin: '4px 0 0 0' }}>
                Pre-loaded from Job Intelligence · {selectedJob.company} ·{' '}
                {selectedJob.location} ({selectedJob.matchScore}% match)
              </p>
            ) : null}
          </div>
          <span className="panel__label">
            {selectedJob ? 'Job Pre-Selected' : 'Manual or Select Job'}
          </span>
        </div>

        {state.jobMatches.length > 0 ? (
          <div className="quick-pick">
            <span className="flow-row__key">Quick Load Job</span>
            <div className="skill-chips">
              {state.jobMatches.map((job) => (
                <Link
                  key={job.id}
                  to={`/analyze?jobId=${encodeURIComponent(job.id)}`}
                  state={{ jobId: job.id }}
                  className={
                    selectedJobId === job.id ? 'tag tag--accent' : 'tag'
                  }
                >
                  {job.company} · {job.title}
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <AnalyzerForm
          key={formKey}
          initialJob={selectedJob}
          initialAnalysis={selectedAnalysis}
          onAnalyze={handleAnalyze}
        />
      </section>

      {/* 2) Extracted Skills & 3) Resume Cross-Check + One-Click Suggestions */}
      {activeAnalysis && alignment ? (
        <>
          <section className="panel" aria-labelledby="extracted-skills-heading">
            <div className="panel__header">
              <div>
                <h2 id="extracted-skills-heading" className="section-heading">
                  Extracted Skills by Category
                </h2>
                <p className="state-row__meta" style={{ margin: '4px 0 0 0' }}>
                  {activeAnalysis.role} — {activeAnalysis.company} · Base{' '}
                  {activeAnalysis.baseScore} → Final {activeAnalysis.finalScore}
                </p>
              </div>
              <span className="tag tag--accent">
                {alignment.matched.length}/{alignment.allSkills.length} Matched in Resume
              </span>
            </div>

            {lastAddedSkill ? (
              <div className="inline-notice" role="status">
                Added <strong>{lastAddedSkill}</strong> to your resume. Resume ATS is now{' '}
                <strong>{state.resumeData.atsScore}/100</strong> and Placement Score is{' '}
                <strong>{state.readinessScore.total}/100</strong>.
              </div>
            ) : null}

            <div className="category-grid">
              {SKILL_CATEGORY_ORDER.map((category) => {
                const skills = alignment.categorized[category];
                if (skills.length === 0) return null;
                return (
                  <div key={category} className="category-box">
                    <span className="flow-row__key">
                      {SKILL_CATEGORY_LABELS[category]} ({skills.length})
                    </span>
                    <div className="skill-chips">
                      {skills.map((skill) => {
                        const isMatched = alignment.matched.some(
                          (m) => m.skill.toLowerCase() === skill.toLowerCase(),
                        );
                        return (
                          <span
                            key={skill}
                            className={isMatched ? 'tag' : 'tag tag--accent'}
                          >
                            {skill}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid-2">
            {/* Matched in Resume */}
            <section className="panel" aria-labelledby="matched-skills-heading">
              <div className="panel__header">
                <h2 id="matched-skills-heading" className="section-heading">
                  Matched in Resume
                </h2>
                <span className="panel__label">
                  {alignment.matched.length} aligned
                </span>
              </div>
              {alignment.matched.length === 0 ? (
                <p className="empty-inline__text">
                  No extracted JD skills matched your current resume yet. Use the
                  one-click suggestions alongside to align key skills.
                </p>
              ) : (
                <div>
                  {alignment.matched.map((item) => {
                    const currentConfidence =
                      activeAnalysis.skillConfidenceMap[item.skill] ?? 'know';
                    return (
                      <div key={item.skill} className="state-row">
                        <div className="state-row__main">
                          <span className="state-row__title">
                            <Check
                              size={13}
                              strokeWidth={2}
                              aria-hidden="true"
                              style={{ marginRight: '6px', verticalAlign: '-2px' }}
                            />
                            {item.skill}
                          </span>
                          <span className="state-row__meta">
                            {SKILL_CATEGORY_LABELS[item.category]}
                          </span>
                        </div>
                        <div className="confidence-toggle">
                          <button
                            type="button"
                            className={
                              currentConfidence === 'know'
                                ? 'toggle-pill toggle-pill--active'
                                : 'toggle-pill'
                            }
                            onClick={() =>
                              updateJdSkillConfidence(
                                activeAnalysis.id,
                                item.skill,
                                'know',
                              )
                            }
                          >
                            Know
                          </button>
                          <button
                            type="button"
                            className={
                              currentConfidence === 'practice'
                                ? 'toggle-pill toggle-pill--active'
                                : 'toggle-pill'
                            }
                            onClick={() =>
                              updateJdSkillConfidence(
                                activeAnalysis.id,
                                item.skill,
                                'practice',
                              )
                            }
                          >
                            Practice
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Missing Resume Alignment + One-Click Edit Suggestions */}
            <section className="panel" aria-labelledby="missing-skills-heading">
              <div className="panel__header">
                <h2 id="missing-skills-heading" className="section-heading">
                  Missing Resume Alignment
                </h2>
                <span className="tag tag--accent">
                  {alignment.missing.length} missing
                </span>
              </div>
              {alignment.missing.length === 0 ? (
                <p className="empty-inline__text">
                  Every extracted skill for this role is already present in your resume.
                  Review your confidence ratings or check your Readiness Dashboard.
                </p>
              ) : (
                <div>
                  {alignment.missing.map((item) => (
                    <div key={item.skill} className="missing-skill-row">
                      <div className="missing-skill-row__top">
                        <div className="state-row__main">
                          <span className="state-row__title">{item.skill}</span>
                          <span className="state-row__meta">
                            {SKILL_CATEGORY_LABELS[item.category]} · Target:{' '}
                            {item.targetBucket}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn-compact"
                          onClick={() =>
                            handleAddMissingSkill(item.skill, item.targetBucket)
                          }
                        >
                          <Plus size={12} strokeWidth={2} aria-hidden="true" />
                          Add to Resume
                        </button>
                      </div>
                      <p className="missing-skill-row__suggestion">
                        {item.suggestion}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="grid-2">
            <section className="panel" aria-labelledby="round-mapping-heading">
              <div className="panel__header">
                <h2 id="round-mapping-heading" className="section-heading">
                  Mapped Interview Rounds
                </h2>
                <span className="panel__label">
                  {activeAnalysis.roundMapping.length} stages
                </span>
              </div>
              <div>
                {activeAnalysis.roundMapping.map((round) => (
                  <div key={round.round} className="state-row">
                    <div className="state-row__main">
                      <span className="state-row__title">{round.round}</span>
                      <span className="state-row__meta">{round.focus}</span>
                    </div>
                    <span className="tag">{round.duration}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel" aria-labelledby="prep-checklist-heading">
              <div className="panel__header">
                <h2 id="prep-checklist-heading" className="section-heading">
                  Practice Checklist
                </h2>
                <span className="panel__label">
                  {activeAnalysis.checklist.filter((c) => c.done).length}/
                  {activeAnalysis.checklist.length} done
                </span>
              </div>
              <div>
                {activeAnalysis.checklist.map((item) => (
                  <label key={item.id} className="checklist-row">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        toggleJdChecklistItem(activeAnalysis.id, item.id)
                      }
                      className="checklist-row__box"
                    />
                    <span
                      className={
                        item.done
                          ? 'checklist-row__text checklist-row__text--done'
                          : 'checklist-row__text'
                      }
                    >
                      {item.task}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          </div>
        </>
      ) : (
        <section className="placeholder-frame">
          <p className="eyebrow eyebrow--muted">Ready to Analyze</p>
          <h2 className="placeholder-frame__title">No JD analysis saved yet</h2>
          <p className="placeholder-frame__text">
            Paste a job description above, or load demo data to inspect deterministic
            skill extraction, resume alignment, and one-click resume updates.
          </p>
          <div className="cta-row">
            <button type="button" className="btn-secondary" onClick={loadDemoData}>
              Load Demo Data
            </button>
          </div>
        </section>
      )}

      {state.jdAnalyses.length > 0 ? (
        <section className="panel" aria-label="Saved JD analyses">
          <div className="panel__header">
            <h2 className="section-heading">Saved JD Analyses</h2>
            <span className="panel__label">{state.jdAnalyses.length} records</span>
          </div>
          <div>
            {state.jdAnalyses.map((item) => (
              <div key={item.id} className="state-row">
                <div className="state-row__main">
                  <span className="state-row__title">
                    {item.role} — {item.company}
                  </span>
                  <span className="state-row__meta">
                    Base {item.baseScore} · Final {item.finalScore} ·{' '}
                    {item.roundMapping.length} rounds
                  </span>
                </div>
                <Link
                  to={`/analyze?jobId=${encodeURIComponent(item.jobId)}`}
                  state={{ jobId: item.jobId }}
                  className={
                    activeAnalysis?.id === item.id
                      ? 'tag tag--accent'
                      : 'btn-compact'
                  }
                >
                  {activeAnalysis?.id === item.id ? 'Viewing' : 'Open'}
                </Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <nav className="pager" aria-label="Adjacent modules">
        <Link to="/jobs" className="pager__link">
          <span className="pager__dir">
            <ArrowLeft size={12} strokeWidth={1.75} aria-hidden="true" />
            Previous
          </span>
          <span className="pager__title">01 · Job Intelligence Engine</span>
        </Link>
        <Link to="/resume" className="pager__link pager__link--next">
          <span className="pager__dir">
            Next
            <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="pager__title">03 · Resume Builder + ATS Scoring</span>
        </Link>
      </nav>
    </div>
  );
}
