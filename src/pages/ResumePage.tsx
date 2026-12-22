import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eraser,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PipelineStrip } from '../components/PipelineStrip';
import { ResumePreview } from '../components/ResumePreview';
import { TagInput } from '../components/TagInput';
import { getRouteByPath } from '../data/routes';
import {
  createEmptyResumeData,
  createSampleResumeData,
} from '../data/suiteDefaults';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type {
  EducationEntry,
  ExperienceEntry,
  PersonalInfo,
  ProjectEntry,
  ResumeTemplate,
} from '../types/suite';

const TEMPLATES: ResumeTemplate[] = ['Classic', 'Modern', 'Minimal'];

const THEME_SWATCHES = [
  { name: 'Cobalt Blue', hex: '#2563EB' },
  { name: 'Deep Slate', hex: '#0F172A' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Amber', hex: '#B45309' },
  { name: 'Crimson', hex: '#BE123C' },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function ResumePage() {
  const { state, updateResumeData } = usePlacementSuite();
  const route = getRouteByPath('/resume');
  const { resumeData } = state;

  const summaryWords = countWords(resumeData.summary);
  const summaryChars = resumeData.summary.length;

  const handlePersonalChange = (field: keyof PersonalInfo, value: string) => {
    updateResumeData((prev) => ({
      ...prev,
      personalInfo: {
        ...prev.personalInfo,
        [field]: value,
      },
    }));
  };

  const handleAddEducation = () => {
    const entry: EducationEntry = {
      id: makeId('edu'),
      degree: '',
      institution: '',
      period: '',
      score: '',
    };
    updateResumeData((prev) => ({
      ...prev,
      education: [...prev.education, entry],
    }));
  };

  const handleUpdateEducation = (
    id: string,
    patch: Partial<EducationEntry>,
  ) => {
    updateResumeData((prev) => ({
      ...prev,
      education: prev.education.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const handleRemoveEducation = (id: string) => {
    updateResumeData((prev) => ({
      ...prev,
      education: prev.education.filter((item) => item.id !== id),
    }));
  };

  const handleAddExperience = () => {
    const entry: ExperienceEntry = {
      id: makeId('exp'),
      role: '',
      company: '',
      period: '',
      highlights: [''],
    };
    updateResumeData((prev) => ({
      ...prev,
      experience: [...prev.experience, entry],
    }));
  };

  const handleUpdateExperience = (
    id: string,
    patch: Partial<ExperienceEntry>,
  ) => {
    updateResumeData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const handleRemoveExperience = (id: string) => {
    updateResumeData((prev) => ({
      ...prev,
      experience: prev.experience.filter((item) => item.id !== id),
    }));
  };

  const handleUpdateBullet = (expId: string, idx: number, value: string) => {
    updateResumeData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) =>
        item.id === expId
          ? {
              ...item,
              highlights: item.highlights.map((bullet, bIdx) =>
                bIdx === idx ? value : bullet,
              ),
            }
          : item,
      ),
    }));
  };

  const handleAddBullet = (expId: string) => {
    updateResumeData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) =>
        item.id === expId
          ? { ...item, highlights: [...item.highlights, ''] }
          : item,
      ),
    }));
  };

  const handleRemoveBullet = (expId: string, idx: number) => {
    updateResumeData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) =>
        item.id === expId
          ? {
              ...item,
              highlights: item.highlights.filter((_, bIdx) => bIdx !== idx),
            }
          : item,
      ),
    }));
  };

  const handleAddProject = () => {
    const entry: ProjectEntry = {
      id: makeId('proj'),
      name: '',
      description: '',
      techStack: [],
      liveUrl: '',
      link: '',
    };
    updateResumeData((prev) => ({
      ...prev,
      projects: [...prev.projects, entry],
    }));
  };

  const handleUpdateProject = (id: string, patch: Partial<ProjectEntry>) => {
    updateResumeData((prev) => ({
      ...prev,
      projects: prev.projects.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const handleRemoveProject = (id: string) => {
    updateResumeData((prev) => ({
      ...prev,
      projects: prev.projects.filter((item) => item.id !== id),
    }));
  };

  const handleClearResume = () => {
    updateResumeData((prev) =>
      createEmptyResumeData(prev.template, prev.themeColor),
    );
  };

  const handleLoadSampleResume = () => {
    updateResumeData((prev) =>
      createSampleResumeData(prev.template, prev.themeColor),
    );
  };

  const handlePrint = () => {
    window.print();
  };

  const atsBadgeClass =
    resumeData.atsScore >= 70 ? 'tag tag--success' : 'tag tag--accent';

  return (
    <div className="page-stack">
      <div className="no-print page-stack">
        <header className="page-header">
          <p className="eyebrow">{route.eyebrow}</p>
          <h1 className="page-title">Resume Builder &amp; Live A4 Preview</h1>
          <p className="page-lead">
            Edit every section below with instant auto-save to{' '}
            <span className="font-mono">placementSuiteState</span>, live ATS
            scoring, and automatic updates across Dashboard and JD Analyzer.
          </p>
          <div className="page-header__meta">
            <span className={atsBadgeClass}>
              ATS Score: {resumeData.atsScore} / 100
            </span>
            <span className="tag">
              Placement Score: {state.readinessScore.total} / 100
            </span>
            <span className="tag">Auto-saved on every keystroke</span>
          </div>

          <div className="builder-toolbar">
            <div className="builder-toolbar__group">
              <button
                type="button"
                className="btn-primary"
                onClick={handlePrint}
              >
                <Printer size={15} strokeWidth={1.85} aria-hidden="true" />
                Print / Save as PDF
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleLoadSampleResume}
              >
                <Sparkles size={15} strokeWidth={1.85} aria-hidden="true" />
                Load Sample Data
              </button>
              <button
                type="button"
                className="btn-remove"
                onClick={handleClearResume}
              >
                <Eraser size={15} strokeWidth={1.85} aria-hidden="true" />
                Clear Resume
              </button>
            </div>

            <div className="builder-toolbar__controls">
              <div
                className="segmented"
                role="group"
                aria-label="Resume template switcher"
              >
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    className={
                      resumeData.template === tpl
                        ? 'segmented__btn segmented__btn--active'
                        : 'segmented__btn'
                    }
                    onClick={() => updateResumeData({ template: tpl })}
                  >
                    {tpl}
                  </button>
                ))}
              </div>

              <div
                className="color-picker-row"
                role="group"
                aria-label="Resume theme color"
              >
                {THEME_SWATCHES.map((swatch) => {
                  const isActive =
                    resumeData.themeColor.toLowerCase() ===
                    swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      className={
                        isActive
                          ? 'color-dot color-dot--active'
                          : 'color-dot'
                      }
                      style={{ backgroundColor: swatch.hex }}
                      onClick={() =>
                        updateResumeData({ themeColor: swatch.hex })
                      }
                      title={swatch.name}
                      aria-label={`Set theme color to ${swatch.name}`}
                      aria-pressed={isActive}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </header>

        <PipelineStrip activePath={route.path} />
      </div>

      {/* Main Split: Editable Form Left | Live A4 Preview Right */}
      <div className="resume-builder-grid">
        <div className="resume-editor no-print">
          {/* Live ATS Progress Card */}
          <section className="panel panel--compact" aria-label="Live ATS score">
            <div className="ats-inline">
              <div>
                <span className="flow-row__key">Live Deterministic ATS</span>
                <p className="ats-inline__score">
                  {resumeData.atsScore}{' '}
                  <span className="ats-inline__denom">/ 100</span>
                </p>
              </div>
              <Link to="/analyze" className="inline-link">
                Match Against JD
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
            <div className="meter meter--lg" aria-hidden="true">
              <div
                className={
                  resumeData.atsScore >= 70
                    ? 'meter__fill meter__fill--success'
                    : 'meter__fill'
                }
                style={{
                  width: `${Math.max(0, Math.min(100, resumeData.atsScore))}%`,
                }}
              />
            </div>
          </section>

          {/* 1. Personal Info */}
          <section className="panel">
            <div className="panel__header">
              <h2 className="section-heading">Personal Info</h2>
              <span className="panel__label">Header</span>
            </div>
            <div className="suite-form">
              <div className="grid-2">
                <label className="field">
                  <span className="field__label">Full Name</span>
                  <input
                    type="text"
                    className="field__input"
                    value={resumeData.personalInfo.name}
                    onChange={(e) =>
                      handlePersonalChange('name', e.target.value)
                    }
                    placeholder="e.g. Aarav Mehta"
                  />
                </label>
                <label className="field">
                  <span className="field__label">Email</span>
                  <input
                    type="email"
                    className="field__input"
                    value={resumeData.personalInfo.email}
                    onChange={(e) =>
                      handlePersonalChange('email', e.target.value)
                    }
                    placeholder="you@example.com"
                  />
                </label>
              </div>
              <div className="grid-2">
                <label className="field">
                  <span className="field__label">Phone</span>
                  <input
                    type="tel"
                    className="field__input"
                    value={resumeData.personalInfo.phone}
                    onChange={(e) =>
                      handlePersonalChange('phone', e.target.value)
                    }
                    placeholder="+91 98765 43210"
                  />
                </label>
                <label className="field">
                  <span className="field__label">Location</span>
                  <input
                    type="text"
                    className="field__input"
                    value={resumeData.personalInfo.location}
                    onChange={(e) =>
                      handlePersonalChange('location', e.target.value)
                    }
                    placeholder="Bengaluru, India"
                  />
                </label>
              </div>
              <div className="grid-2">
                <label className="field">
                  <span className="field__label">GitHub URL</span>
                  <input
                    type="url"
                    className="field__input"
                    value={resumeData.personalInfo.github}
                    onChange={(e) =>
                      handlePersonalChange('github', e.target.value)
                    }
                    placeholder="https://github.com/username"
                  />
                </label>
                <label className="field">
                  <span className="field__label">LinkedIn URL</span>
                  <input
                    type="url"
                    className="field__input"
                    value={resumeData.personalInfo.linkedin}
                    onChange={(e) =>
                      handlePersonalChange('linkedin', e.target.value)
                    }
                    placeholder="https://linkedin.com/in/username"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* 2. Summary */}
          <section className="panel">
            <div className="panel__header">
              <h2 className="section-heading">Professional Summary</h2>
              <span className="panel__label">
                {summaryWords} words · {summaryChars} chars
              </span>
            </div>
            <label className="field">
              <span className="field__label">Summary Statement</span>
              <textarea
                className="field__textarea"
                rows={4}
                value={resumeData.summary}
                onChange={(e) =>
                  updateResumeData({ summary: e.target.value })
                }
                placeholder="Write a concise 2–3 sentence summary highlighting your core stack, domain focus, and measurable impact."
              />
            </label>
          </section>

          {/* 3. Experience */}
          <section className="panel">
            <div className="panel__header">
              <h2 className="section-heading">
                Experience ({resumeData.experience.length})
              </h2>
              <button
                type="button"
                className="btn-compact"
                onClick={handleAddExperience}
              >
                <Plus size={13} strokeWidth={2} aria-hidden="true" />
                Add Experience
              </button>
            </div>

            {resumeData.experience.length === 0 ? (
              <p className="empty-inline__text">
                No experience entries yet. Click &ldquo;Add Experience&rdquo; to
                add internships or full-time roles.
              </p>
            ) : (
              <div className="entry-stack">
                {resumeData.experience.map((exp, idx) => (
                  <div key={exp.id} className="entry-card">
                    <div className="entry-card__head">
                      <span className="flow-row__key">
                        Experience {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        className="icon-danger-btn"
                        onClick={() => handleRemoveExperience(exp.id)}
                        aria-label={`Delete experience ${idx + 1}`}
                      >
                        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        Delete
                      </button>
                    </div>

                    <div className="grid-2">
                      <label className="field">
                        <span className="field__label">Role</span>
                        <input
                          type="text"
                          className="field__input"
                          value={exp.role}
                          onChange={(e) =>
                            handleUpdateExperience(exp.id, {
                              role: e.target.value,
                            })
                          }
                          placeholder="Software Engineering Intern"
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">Company</span>
                        <input
                          type="text"
                          className="field__input"
                          value={exp.company}
                          onChange={(e) =>
                            handleUpdateExperience(exp.id, {
                              company: e.target.value,
                            })
                          }
                          placeholder="Northstar Commerce"
                        />
                      </label>
                    </div>

                    <label className="field">
                      <span className="field__label">Duration</span>
                      <input
                        type="text"
                        className="field__input"
                        value={exp.period}
                        onChange={(e) =>
                          handleUpdateExperience(exp.id, {
                            period: e.target.value,
                          })
                        }
                        placeholder="May 2025 – Jul 2025"
                      />
                    </label>

                    <div className="field">
                      <div className="proof-field-head">
                        <span className="field__label">Bullet Points</span>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleAddBullet(exp.id)}
                        >
                          <Plus size={12} strokeWidth={2} aria-hidden="true" />
                          Add Bullet
                        </button>
                      </div>
                      <div className="bullet-list">
                        {exp.highlights.map((bullet, bIdx) => (
                          <div key={bIdx} className="bullet-row">
                            <input
                              type="text"
                              className="field__input"
                              value={bullet}
                              onChange={(e) =>
                                handleUpdateBullet(exp.id, bIdx, e.target.value)
                              }
                              placeholder="Action verb + what you built + measurable result"
                            />
                            <button
                              type="button"
                              className="notif-dismiss"
                              onClick={() => handleRemoveBullet(exp.id, bIdx)}
                              aria-label={`Remove bullet ${bIdx + 1}`}
                            >
                              <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Projects */}
          <section className="panel">
            <div className="panel__header">
              <h2 className="section-heading">
                Projects ({resumeData.projects.length})
              </h2>
              <button
                type="button"
                className="btn-compact"
                onClick={handleAddProject}
              >
                <Plus size={13} strokeWidth={2} aria-hidden="true" />
                Add Project
              </button>
            </div>

            {resumeData.projects.length === 0 ? (
              <p className="empty-inline__text">
                No projects added yet. Showcase 1–3 projects with tech stack and
                links.
              </p>
            ) : (
              <div className="entry-stack">
                {resumeData.projects.map((proj, idx) => (
                  <div key={proj.id} className="entry-card">
                    <div className="entry-card__head">
                      <span className="flow-row__key">
                        Project {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        className="icon-danger-btn"
                        onClick={() => handleRemoveProject(proj.id)}
                        aria-label={`Delete project ${idx + 1}`}
                      >
                        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        Delete
                      </button>
                    </div>

                    <label className="field">
                      <span className="field__label">Project Title</span>
                      <input
                        type="text"
                        className="field__input"
                        value={proj.name}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, { name: e.target.value })
                        }
                        placeholder="e.g. SignalBoard"
                      />
                    </label>

                    <label className="field">
                      <span className="field__label">Description</span>
                      <textarea
                        className="field__textarea"
                        rows={2}
                        value={proj.description}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, {
                            description: e.target.value,
                          })
                        }
                        placeholder="Summarize what the project solves and key outcomes."
                      />
                    </label>

                    <TagInput
                      id={`proj-stack-${proj.id}`}
                      label="Tech Stack"
                      tags={proj.techStack}
                      placeholder="React, TypeScript, PostgreSQL"
                      onChange={(techStack) =>
                        handleUpdateProject(proj.id, { techStack })
                      }
                    />

                    <div className="grid-2">
                      <label className="field">
                        <span className="field__label">Live URL</span>
                        <input
                          type="url"
                          className="field__input"
                          value={proj.liveUrl ?? ''}
                          onChange={(e) =>
                            handleUpdateProject(proj.id, {
                              liveUrl: e.target.value,
                            })
                          }
                          placeholder="https://myproject.vercel.app"
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">GitHub URL</span>
                        <input
                          type="url"
                          className="field__input"
                          value={proj.link ?? ''}
                          onChange={(e) =>
                            handleUpdateProject(proj.id, {
                              link: e.target.value,
                            })
                          }
                          placeholder="https://github.com/user/repo"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Education */}
          <section className="panel">
            <div className="panel__header">
              <h2 className="section-heading">
                Education ({resumeData.education.length})
              </h2>
              <button
                type="button"
                className="btn-compact"
                onClick={handleAddEducation}
              >
                <Plus size={13} strokeWidth={2} aria-hidden="true" />
                Add Education
              </button>
            </div>

            {resumeData.education.length === 0 ? (
              <p className="empty-inline__text">
                No education entries yet. Add your degree, institution, year, and
                GPA/score.
              </p>
            ) : (
              <div className="entry-stack">
                {resumeData.education.map((edu, idx) => (
                  <div key={edu.id} className="entry-card">
                    <div className="entry-card__head">
                      <span className="flow-row__key">
                        Education {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        className="icon-danger-btn"
                        onClick={() => handleRemoveEducation(edu.id)}
                        aria-label={`Delete education ${idx + 1}`}
                      >
                        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        Delete
                      </button>
                    </div>

                    <div className="grid-2">
                      <label className="field">
                        <span className="field__label">Degree</span>
                        <input
                          type="text"
                          className="field__input"
                          value={edu.degree}
                          onChange={(e) =>
                            handleUpdateEducation(edu.id, {
                              degree: e.target.value,
                            })
                          }
                          placeholder="B.E. in Computer Science"
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">Institution</span>
                        <input
                          type="text"
                          className="field__input"
                          value={edu.institution}
                          onChange={(e) =>
                            handleUpdateEducation(edu.id, {
                              institution: e.target.value,
                            })
                          }
                          placeholder="RV College of Engineering"
                        />
                      </label>
                    </div>
                    <div className="grid-2">
                      <label className="field">
                        <span className="field__label">Year / Period</span>
                        <input
                          type="text"
                          className="field__input"
                          value={edu.period}
                          onChange={(e) =>
                            handleUpdateEducation(edu.id, {
                              period: e.target.value,
                            })
                          }
                          placeholder="2022 – 2026"
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">GPA / Score</span>
                        <input
                          type="text"
                          className="field__input"
                          value={edu.score ?? ''}
                          onChange={(e) =>
                            handleUpdateEducation(edu.id, {
                              score: e.target.value,
                            })
                          }
                          placeholder="8.7 CGPA"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 6. Skills (tag-style inputs) */}
          <section className="panel">
            <div className="panel__header">
              <h2 className="section-heading">Skills</h2>
              <span className="panel__label">Press Enter to add</span>
            </div>
            <div className="suite-form">
              <TagInput
                id="skills-technical"
                label="Technical Skills"
                tags={resumeData.skills.technical}
                placeholder="TypeScript, React, Node.js, PostgreSQL"
                onChange={(technical) =>
                  updateResumeData((prev) => ({
                    ...prev,
                    skills: { ...prev.skills, technical },
                  }))
                }
              />
              <TagInput
                id="skills-tools"
                label="Tools & Technologies"
                tags={resumeData.skills.tools}
                placeholder="Git, Docker, Vite, Postman, Playwright"
                onChange={(tools) =>
                  updateResumeData((prev) => ({
                    ...prev,
                    skills: { ...prev.skills, tools },
                  }))
                }
              />
              <TagInput
                id="skills-soft"
                label="Soft Skills"
                tags={resumeData.skills.soft}
                placeholder="Communication, Ownership, Collaboration"
                onChange={(soft) =>
                  updateResumeData((prev) => ({
                    ...prev,
                    skills: { ...prev.skills, soft },
                  }))
                }
              />
            </div>
          </section>
        </div>

        {/* Sticky Live A4 Preview Right */}
        <aside className="resume-preview-pane" aria-label="Resume preview panel">
          <div className="resume-preview-pane__bar no-print">
            <span className="flow-row__key">
              Live A4 Preview · {resumeData.template}
            </span>
            <span className="state-row__meta">210 × 297 mm</span>
          </div>
          <div className="resume-print-root">
            <ResumePreview resumeData={resumeData} />
          </div>
        </aside>
      </div>

      <nav className="pager no-print" aria-label="Adjacent modules">
        <Link to="/analyze" className="pager__link">
          <span className="pager__dir">
            <ArrowLeft size={12} strokeWidth={1.75} aria-hidden="true" />
            Previous
          </span>
          <span className="pager__title">02 · JD Analyzer + Round Mapping</span>
        </Link>
        <Link to="/applications" className="pager__link pager__link--next">
          <span className="pager__dir">
            Next
            <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="pager__title">04 · Application Tracker</span>
        </Link>
      </nav>
    </div>
  );
}
