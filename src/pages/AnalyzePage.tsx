import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, FileSearch, Plus } from 'lucide-react';
import { EmptyIconFrame } from '../components/Visuals';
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlightedJd(text: string, matchedSkills: string[]) {
  if (!text.trim() || matchedSkills.length === 0) return text;
  const sorted = [...matchedSkills].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(${sorted.map(escapeRegExp).join('|')})`,
    'gi',
  );
  const parts = text.split(pattern);
  const lowerSet = new Set(matchedSkills.map((s) => s.toLowerCase()));
  return parts.map((part, idx) =>
    lowerSet.has(part.toLowerCase()) ? (
      <mark key={`${part}-${idx}`} className="kw-mark">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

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
    <form className="form-stack" onSubmit={handleSubmit}>
      <div className="field-grid-2">
        <label className="field">
          <span className="field__label">Role</span>
          <input
            type="text"
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Associate Full-Stack Engineer"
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
            placeholder="Acme Corp"
            required
          />
        </label>
      </div>
      <label className="field">
        <span className="field__label">Paste JD text</span>
        <textarea
          className="textarea"
          rows={10}
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          placeholder="Paste a job description to extract key skills, compare against your resume, and map interview rounds."
          required
        />
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <button type="submit" className="btn-primary">
          Analyze JD
        </button>
        {initialJob ? (
          <Link to="/analyze" className="btn-ghost">
            Clear selection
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

  const routeState = location.state as { jobId?: string } | null;
  const selectedJobId = searchParams.get('jobId') ?? routeState?.jobId ?? null;
  const selectedJob = selectedJobId
    ? state.jobMatches.find((job) => job.id === selectedJobId) ?? null
    : null;

  // Strictly filter selector dropdown to saved jobs only.
  const savedJobs = state.jobMatches.filter((job) => job.saved === true);
  const dropdownValue = savedJobs.some((job) => job.id === selectedJobId)
    ? (selectedJobId ?? '')
    : '';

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
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">JD Analyzer</h1>
          <p className="page-sub">
            Analyze a saved job or paste any JD text to identify skill gaps and interview rounds.
          </p>
        </div>
      </header>

      <div className="analyze-split">
        {/* Left: Saved Job Selector + Manual JD Input */}
        <div className="analyze-pane">
          <div className="field">
            <span className="field__label">Load from saved jobs</span>
            {savedJobs.length === 0 ? (
              <div className="saved-jobs-empty">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    No saved jobs yet. Bookmark a job in Job Intelligence to analyze it here.
                  </span>
                </div>
                <Link to="/jobs" className="link-blue" style={{ alignSelf: 'flex-start' }}>
                  Go to Job Intelligence
                  <ArrowRight size={13} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <select
                className="select"
                value={dropdownValue}
                onChange={(event) => {
                  const id = event.target.value;
                  if (id) {
                    navigate(`/analyze?jobId=${encodeURIComponent(id)}`, {
                      state: { jobId: id },
                    });
                  } else {
                    navigate('/analyze');
                  }
                }}
              >
                <option value="">Select a saved job…</option>
                {savedJobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} — {job.company} ({job.matchScore}%)
                  </option>
                ))}
              </select>
            )}
          </div>

          <AnalyzerForm
            key={formKey}
            initialJob={selectedJob}
            initialAnalysis={selectedAnalysis}
            onAnalyze={handleAnalyze}
          />

          {state.jdAnalyses.length > 0 ? (
            <div className="surface-block">
              <h2 className="section-title">Recent analyses</h2>
              <div className="ledger" style={{ borderTop: 'none', borderBottom: 'none' }}>
                {state.jdAnalyses.map((item) => {
                  const isCurrent = activeAnalysis?.id === item.id;
                  return (
                    <Link
                      key={item.id}
                      to={`/analyze?jobId=${encodeURIComponent(item.jobId)}`}
                      state={{ jobId: item.jobId }}
                      className="ledger-row"
                      style={{ padding: '12px 4px' }}
                    >
                      <div className="ledger-row__main">
                        <span
                          className="ledger-row__title"
                          style={isCurrent ? { color: 'var(--primary)' } : undefined}
                        >
                          {item.role}
                        </span>
                        <span className="ledger-row__desc">{item.company}</span>
                      </div>
                      <span className="ledger-row__metric">
                        {item.finalScore}/100
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right: Structured Results */}
        <div className="analyze-pane">
          {!activeAnalysis || !alignment ? (
            <div className="empty-state">
              <EmptyIconFrame>
                <FileSearch size={20} strokeWidth={1.75} />
              </EmptyIconFrame>
              <p className="empty-state__title">No analysis yet</p>
              <p className="empty-state__desc">
                Select a saved job or paste a description on the left, then click Analyze JD.
              </p>
              {state.jobMatches.length === 0 ? (
                <div className="empty-state__actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={loadDemoData}
                  >
                    Load sample data
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <div className="analyze-result-block">
                <div className="section-head">
                  <div>
                    <h2 className="section-title">
                      {activeAnalysis.role} — {activeAnalysis.company}
                    </h2>
                    <span className="section-meta tabular">
                      {alignment.matched.length} of {alignment.allSkills.length} skills matched · Score {activeAnalysis.finalScore}/100
                    </span>
                  </div>
                </div>
                <div className="progress progress--thin" aria-hidden="true">
                  <div
                    className="progress__fill progress__fill--blue"
                    style={{
                      width: `${Math.round(alignment.matchRatio * 100)}%`,
                    }}
                  />
                </div>
                {lastAddedSkill ? (
                  <div className="notice notice--ok" role="status">
                    Added <strong>{lastAddedSkill}</strong> to your resume. ATS is now{' '}
                    {state.resumeData.atsScore}/100.
                  </div>
                ) : null}
              </div>

              <div className="analyze-result-block">
                <div className="section-head">
                  <h3 className="section-title">Hard skills coverage</h3>
                  <span className="mint-chip">
                    {alignment.matched.length}/{alignment.allSkills.length} matched
                  </span>
                </div>
                <div className="skill-bars">
                  {SKILL_CATEGORY_ORDER.map((category) => {
                    const skills = alignment.categorized[category];
                    if (skills.length === 0) return null;
                    const hitCount = skills.filter((skill) =>
                      alignment.matched.some(
                        (m) => m.skill.toLowerCase() === skill.toLowerCase(),
                      ),
                    ).length;
                    const pct = Math.round((hitCount / skills.length) * 100);
                    return (
                      <div key={category} className="skill-bar-row">
                        <span className="skill-bar-row__label">
                          {SKILL_CATEGORY_LABELS[category]}
                        </span>
                        <div className="skill-bar-row__track" aria-hidden="true">
                          <div
                            className="skill-bar-row__fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="skill-bar-row__val">
                          {hitCount}/{skills.length}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div style={{ paddingTop: '6px' }}>
                  {SKILL_CATEGORY_ORDER.map((category) => {
                    const skills = alignment.categorized[category];
                    if (skills.length === 0) return null;
                    return (
                      <div key={category} className="cat-line">
                        <span className="cat-line__label">
                          {SKILL_CATEGORY_LABELS[category]}
                        </span>
                        <span className="cat-line__vals">
                          {skills.map((skill, idx) => {
                            const matched = alignment.matched.some(
                              (m) => m.skill.toLowerCase() === skill.toLowerCase(),
                            );
                            return (
                              <span key={skill}>
                                {idx > 0 ? ' ' : ''}
                                <span className={matched ? 'mint-chip' : 'cat-line__miss'}>
                                  {skill}
                                </span>
                              </span>
                            );
                          })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {activeAnalysis.jdText.trim() ? (
                <div className="analyze-result-block">
                  <div className="section-head">
                    <h3 className="section-title">Highlighted keywords in JD</h3>
                    <span className="section-meta">Matched terms</span>
                  </div>
                  <div className="jd-highlight-box">
                    {renderHighlightedJd(
                      activeAnalysis.jdText,
                      alignment.matched.map((m) => m.skill),
                    )}
                  </div>
                </div>
              ) : null}

              <div className="analyze-result-block">
                <div className="section-head">
                  <h3 className="section-title">Skill gaps</h3>
                  <span className="section-meta tabular">
                    {alignment.missing.length} missing
                  </span>
                </div>
                {alignment.missing.length === 0 ? (
                  <p className="section-meta" style={{ margin: 0 }}>
                    Every extracted skill is already listed on your resume.
                  </p>
                ) : (
                  <div>
                    {alignment.missing.map((item) => (
                      <div key={item.skill} className="align-row">
                        <div className="align-row__main">
                          <span className="align-row__skill">{item.skill}</span>
                          <span className="align-row__hint">{item.suggestion}</span>
                        </div>
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() =>
                            handleAddMissingSkill(item.skill, item.targetBucket)
                          }
                        >
                          <Plus size={12} strokeWidth={2} aria-hidden="true" />
                          Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {alignment.matched.length > 0 ? (
                <div className="analyze-result-block">
                  <div className="section-head">
                    <h3 className="section-title">Matched in resume</h3>
                    <span className="section-meta tabular">
                      {alignment.matched.length} aligned
                    </span>
                  </div>
                  <div>
                    {alignment.matched.map((item) => {
                      const conf =
                        activeAnalysis.skillConfidenceMap[item.skill] ?? 'know';
                      return (
                        <div key={item.skill} className="align-row">
                          <div className="align-row__main">
                            <span className="align-row__skill">{item.skill}</span>
                            <span className="align-row__hint">
                              {SKILL_CATEGORY_LABELS[item.category]}
                            </span>
                          </div>
                          <div className="toggle-pair">
                            <button
                              type="button"
                              className={conf === 'know' ? 'is-active' : undefined}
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
                              className={conf === 'practice' ? 'is-active' : undefined}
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
                </div>
              ) : null}

              <div className="analyze-result-block">
                <h3 className="section-title">Interview rounds</h3>
                <div>
                  {activeAnalysis.roundMapping.map((round) => (
                    <div key={round.round} className="align-row">
                      <div className="align-row__main">
                        <span className="align-row__skill">{round.round}</span>
                        <span className="align-row__hint">{round.focus}</span>
                      </div>
                      <span className="section-meta tabular">{round.duration}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="analyze-result-block">
                <div className="section-head">
                  <h3 className="section-title">Prep checklist</h3>
                  <span className="section-meta tabular">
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
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
