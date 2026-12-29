import { useRef, useState, type DragEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ResumePreview } from '../components/ResumePreview';
import { TagInput } from '../components/TagInput';
import {
  createEmptyResumeData,
  createSampleResumeData,
} from '../data/suiteDefaults';
import {
  extractTextFromResumeFile,
  parseResumeText,
} from '../store/resumeParser';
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
  { name: 'Slate', hex: '#0F172A' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Amber', hex: '#B45309' },
  { name: 'Crimson', hex: '#BE123C' },
];

type SectionKey =
  | 'personal'
  | 'summary'
  | 'experience'
  | 'projects'
  | 'education'
  | 'skills';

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
  const { resumeData } = state;

  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    personal: true,
    summary: false,
    experience: true,
    projects: false,
    education: false,
    skills: true,
  });
  const [showAtsDrawer, setShowAtsDrawer] = useState(false);

  // Resume upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadBannerVisible, setUploadBannerVisible] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const processResumeFile = async (file: File) => {
    setUploadError(null);
    setUploadBannerVisible(false);
    setIsParsing(true);

    try {
      const text = await extractTextFromResumeFile(file);
      if (!text.trim()) {
        throw new Error(
          'No readable text was found in this file. Try a text-based PDF, DOCX, or TXT resume.',
        );
      }

      const extracted = parseResumeText(text);
      updateResumeData((prev) => ({
        ...prev,
        personalInfo: {
          name: extracted.personalInfo?.name || prev.personalInfo.name,
          email: extracted.personalInfo?.email || prev.personalInfo.email,
          phone: extracted.personalInfo?.phone || prev.personalInfo.phone,
          location: extracted.personalInfo?.location || prev.personalInfo.location,
          github: extracted.personalInfo?.github || prev.personalInfo.github,
          linkedin: extracted.personalInfo?.linkedin || prev.personalInfo.linkedin,
        },
        summary: extracted.summary ?? prev.summary,
        skills: extracted.skills ?? prev.skills,
        experience: extracted.experience ?? prev.experience,
        projects: extracted.projects ?? prev.projects,
        education: extracted.education ?? prev.education,
      }));

      setUploadedFileName(file.name);
      setUploadBannerVisible(true);
      setOpenSections({
        personal: true,
        summary: Boolean(extracted.summary),
        experience: Boolean(extracted.experience?.length),
        projects: Boolean(extracted.projects?.length),
        education: Boolean(extracted.education?.length),
        skills: true,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Could not read resume file. Please try another format.',
      );
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processResumeFile(file);
    }
  };

  const summaryWords = countWords(resumeData.summary);
  const summaryChars = resumeData.summary.length;

  const handlePersonalChange = (field: keyof PersonalInfo, value: string) => {
    updateResumeData((prev) => ({
      ...prev,
      personalInfo: { ...prev.personalInfo, [field]: value },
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
    setOpenSections((prev) => ({ ...prev, education: true }));
  };

  const handleUpdateEducation = (id: string, patch: Partial<EducationEntry>) => {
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
    setOpenSections((prev) => ({ ...prev, experience: true }));
  };

  const handleUpdateExperience = (id: string, patch: Partial<ExperienceEntry>) => {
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
              highlights: item.highlights.map((b, i) => (i === idx ? value : b)),
            }
          : item,
      ),
    }));
  };

  const handleAddBullet = (expId: string) => {
    updateResumeData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) =>
        item.id === expId ? { ...item, highlights: [...item.highlights, ''] } : item,
      ),
    }));
  };

  const handleRemoveBullet = (expId: string, idx: number) => {
    updateResumeData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) =>
        item.id === expId
          ? { ...item, highlights: item.highlights.filter((_, i) => i !== idx) }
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
    setOpenSections((prev) => ({ ...prev, projects: true }));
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
    setUploadedFileName(null);
    setUploadBannerVisible(false);
    setUploadError(null);
  };

  const handleLoadSampleResume = () => {
    updateResumeData((prev) =>
      createSampleResumeData(prev.template, prev.themeColor),
    );
    setUploadBannerVisible(false);
    setUploadError(null);
  };

  const basicsFilled = [
    resumeData.personalInfo.name,
    resumeData.personalInfo.email,
    resumeData.personalInfo.phone,
    resumeData.personalInfo.location,
  ].filter((v) => v.trim().length > 0).length;

  const linksFilled = [
    resumeData.personalInfo.github,
    resumeData.personalInfo.linkedin,
  ].filter((v) => v.trim().length > 0).length;

  const totalHighlights = resumeData.experience.reduce(
    (acc, item) => acc + item.highlights.filter((b) => b.trim().length > 0).length,
    0,
  );

  const totalSkills =
    resumeData.skills.technical.length +
    resumeData.skills.tools.length +
    resumeData.skills.soft.length;

  return (
    <div className="page">
      <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <header className="page-head">
          <div className="page-head__copy">
            <h1 className="page-title">Resume Builder</h1>
            <p className="page-sub">
              Upload an existing resume to autofill or edit sections manually with a live A4 preview.
            </p>
          </div>
          <div className="page-head__action">
            <button
              type="button"
              className="btn-primary"
              onClick={() => window.print()}
            >
              <Printer size={14} strokeWidth={1.75} aria-hidden="true" />
              Print / Save PDF
            </button>
          </div>
        </header>

        <div className="resume-status-bar">
          <div className="resume-status-bar__left">
            <button
              type="button"
              className="ats-drawer-btn"
              onClick={() => setShowAtsDrawer((prev) => !prev)}
              aria-expanded={showAtsDrawer}
            >
              <span
                className={
                  resumeData.atsScore >= 70
                    ? 'status-dot status-dot--ok'
                    : 'status-dot status-dot--blue'
                }
              >
                ATS {resumeData.atsScore} / 100
              </span>
              {showAtsDrawer ? (
                <ChevronDown size={13} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronRight size={13} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <div className="segmented" role="group" aria-label="Resume template">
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

            <div className="color-swatches" role="group" aria-label="Theme color">
              {THEME_SWATCHES.map((swatch) => {
                const isActive =
                  resumeData.themeColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    className={isActive ? 'color-dot color-dot--active' : 'color-dot'}
                    style={{ backgroundColor: swatch.hex }}
                    onClick={() => updateResumeData({ themeColor: swatch.hex })}
                    title={swatch.name}
                    aria-label={`Set theme color to ${swatch.name}`}
                    aria-pressed={isActive}
                  />
                );
              })}
            </div>
          </div>

          <div className="resume-status-bar__right">
            <button
              type="button"
              className="btn-ghost"
              onClick={handleLoadSampleResume}
            >
              Load sample
            </button>
            <button
              type="button"
              className="btn-danger-ghost"
              onClick={handleClearResume}
            >
              Clear
            </button>
          </div>
        </div>

        {showAtsDrawer ? (
          <div className="ats-breakdown-panel" aria-label="ATS score breakdown">
            <div className="ats-breakdown-item">
              <span className="ats-breakdown-item__label">Contact &amp; links</span>
              <span className="ats-breakdown-item__val">
                {basicsFilled}/4 fields · {linksFilled}/2 links
              </span>
            </div>
            <div className="ats-breakdown-item">
              <span className="ats-breakdown-item__label">Summary</span>
              <span className="ats-breakdown-item__val">
                {summaryChars >= 60 ? 'Complete' : summaryChars >= 20 ? 'Brief' : 'Missing'} ({summaryWords} words)
              </span>
            </div>
            <div className="ats-breakdown-item">
              <span className="ats-breakdown-item__label">Content depth</span>
              <span className="ats-breakdown-item__val">
                {resumeData.experience.length} exp ({totalHighlights} bullets) · {resumeData.projects.length} proj · {resumeData.education.length} edu
              </span>
            </div>
            <div className="ats-breakdown-item">
              <span className="ats-breakdown-item__label">Skills coverage</span>
              <span className="ats-breakdown-item__val">
                {resumeData.skills.technical.length} tech · {resumeData.skills.tools.length} tools · {resumeData.skills.soft.length} soft
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Distraction-Free Two-Pane Editor + Live A4 Preview */}
      <div className="resume-grid">
        <div className="no-print" style={{ minWidth: 0 }}>
          {/* Upload existing resume dropzone */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void processResumeFile(file);
            }}
          />

          <div
            className={
              isDragging ? 'upload-zone upload-zone--dragging' : 'upload-zone'
            }
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <div className="upload-zone__left">
              <span className="upload-zone__icon" aria-hidden="true">
                <Upload size={15} strokeWidth={1.75} />
              </span>
              <div>
                <p className="upload-zone__title">
                  {isParsing
                    ? 'Extracting details from your resume…'
                    : uploadedFileName
                      ? uploadedFileName
                      : 'Upload existing resume'}
                </p>
                <p className="upload-zone__sub">
                  {isParsing
                    ? 'Parsing locally in your browser'
                    : 'Drop a .pdf, .docx, or .txt file to autofill fields'}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadedFileName ? 'Replace file' : 'Choose file'}
            </button>
          </div>

          {uploadBannerVisible && uploadedFileName ? (
            <div
              className="notice notice--ok"
              role="status"
              style={{ marginBottom: '16px' }}
            >
              <span>
                Autofilled from <strong>{uploadedFileName}</strong> — please review and adjust any fields.
              </span>
              <button
                type="button"
                className="notif-dismiss"
                onClick={() => setUploadBannerVisible(false)}
                aria-label="Dismiss autofill notice"
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            </div>
          ) : null}

          {uploadError ? (
            <div
              className="notice"
              role="alert"
              style={{
                marginBottom: '16px',
                background: '#FEF2F2',
                borderColor: '#FECACA',
                color: '#B91C1C',
              }}
            >
              <span>{uploadError}</span>
              <button
                type="button"
                className="notif-dismiss"
                onClick={() => setUploadError(null)}
                aria-label="Dismiss error"
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            </div>
          ) : null}

          <div className="resume-editor">
            {/* Personal Info */}
            <section className="collapse-section">
              <button
                type="button"
                className="collapse-section__trigger"
                onClick={() => toggleSection('personal')}
                aria-expanded={openSections.personal}
              >
                <span>Personal info</span>
                <span className="collapse-section__meta">
                  {basicsFilled}/4 filled
                  {openSections.personal ? (
                    <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
              </button>
              {openSections.personal ? (
                <div className="collapse-section__body">
                  <div className="field-grid-2">
                    <label className="field">
                      <span className="field__label">Full name</span>
                      <input
                        type="text"
                        className="input"
                        value={resumeData.personalInfo.name}
                        onChange={(e) => handlePersonalChange('name', e.target.value)}
                        placeholder="Aarav Mehta"
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Email</span>
                      <input
                        type="email"
                        className="input"
                        value={resumeData.personalInfo.email}
                        onChange={(e) => handlePersonalChange('email', e.target.value)}
                        placeholder="you@example.com"
                      />
                    </label>
                  </div>
                  <div className="field-grid-2">
                    <label className="field">
                      <span className="field__label">Phone</span>
                      <input
                        type="tel"
                        className="input"
                        value={resumeData.personalInfo.phone}
                        onChange={(e) => handlePersonalChange('phone', e.target.value)}
                        placeholder="+91 98765 43210"
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Location</span>
                      <input
                        type="text"
                        className="input"
                        value={resumeData.personalInfo.location}
                        onChange={(e) => handlePersonalChange('location', e.target.value)}
                        placeholder="Bengaluru, India"
                      />
                    </label>
                  </div>
                  <div className="field-grid-2">
                    <label className="field">
                      <span className="field__label">GitHub URL</span>
                      <input
                        type="url"
                        className="input"
                        value={resumeData.personalInfo.github}
                        onChange={(e) => handlePersonalChange('github', e.target.value)}
                        placeholder="https://github.com/username"
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">LinkedIn URL</span>
                      <input
                        type="url"
                        className="input"
                        value={resumeData.personalInfo.linkedin}
                        onChange={(e) => handlePersonalChange('linkedin', e.target.value)}
                        placeholder="https://linkedin.com/in/username"
                      />
                    </label>
                  </div>
                </div>
              ) : null}
            </section>

            {/* Summary */}
            <section className="collapse-section">
              <button
                type="button"
                className="collapse-section__trigger"
                onClick={() => toggleSection('summary')}
                aria-expanded={openSections.summary}
              >
                <span>Summary</span>
                <span className="collapse-section__meta">
                  {summaryWords} words
                  {openSections.summary ? (
                    <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
              </button>
              {openSections.summary ? (
                <div className="collapse-section__body">
                  <label className="field">
                    <textarea
                      className="textarea"
                      rows={4}
                      value={resumeData.summary}
                      onChange={(e) => updateResumeData({ summary: e.target.value })}
                      placeholder="Concise 2–3 sentence summary of your core stack and impact."
                    />
                    <span className="field-hint tabular">
                      {summaryWords} words · {summaryChars} characters
                    </span>
                  </label>
                </div>
              ) : null}
            </section>

            {/* Experience */}
            <section className="collapse-section">
              <button
                type="button"
                className="collapse-section__trigger"
                onClick={() => toggleSection('experience')}
                aria-expanded={openSections.experience}
              >
                <span>Experience</span>
                <span className="collapse-section__meta">
                  {resumeData.experience.length}
                  {openSections.experience ? (
                    <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
              </button>
              {openSections.experience ? (
                <div className="collapse-section__body">
                  {resumeData.experience.map((exp, idx) => (
                    <div key={exp.id} className="entry-block">
                      <div className="entry-block__head">
                        <span className="entry-block__label">Role {idx + 1}</span>
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          onClick={() => handleRemoveExperience(exp.id)}
                        >
                          <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                      <div className="field-grid-2">
                        <label className="field">
                          <span className="field__label">Role</span>
                          <input
                            type="text"
                            className="input"
                            value={exp.role}
                            onChange={(e) =>
                              handleUpdateExperience(exp.id, { role: e.target.value })
                            }
                            placeholder="Software Engineering Intern"
                          />
                        </label>
                        <label className="field">
                          <span className="field__label">Company</span>
                          <input
                            type="text"
                            className="input"
                            value={exp.company}
                            onChange={(e) =>
                              handleUpdateExperience(exp.id, { company: e.target.value })
                            }
                            placeholder="Northstar Commerce"
                          />
                        </label>
                      </div>
                      <label className="field">
                        <span className="field__label">Duration</span>
                        <input
                          type="text"
                          className="input"
                          value={exp.period}
                          onChange={(e) =>
                            handleUpdateExperience(exp.id, { period: e.target.value })
                          }
                          placeholder="May 2025 – Jul 2025"
                        />
                      </label>
                      <div className="field">
                        <div className="section-head">
                          <span className="field__label">Highlights</span>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => handleAddBullet(exp.id)}
                          >
                            <Plus size={12} strokeWidth={2} aria-hidden="true" />
                            Add bullet
                          </button>
                        </div>
                        <div className="bullet-list">
                          {exp.highlights.map((bullet, bIdx) => (
                            <div key={bIdx} className="bullet-row">
                              <input
                                type="text"
                                className="input"
                                value={bullet}
                                onChange={(e) =>
                                  handleUpdateBullet(exp.id, bIdx, e.target.value)
                                }
                                placeholder="Impact statement with measurable outcome"
                              />
                              <button
                                type="button"
                                className="notif-dismiss"
                                onClick={() => handleRemoveBullet(exp.id, bIdx)}
                                aria-label={`Remove bullet ${bIdx + 1}`}
                              >
                                <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleAddExperience}
                    >
                      <Plus size={13} strokeWidth={2} aria-hidden="true" />
                      Add experience
                    </button>
                  </div>
                </div>
              ) : null}
            </section>

            {/* Projects */}
            <section className="collapse-section">
              <button
                type="button"
                className="collapse-section__trigger"
                onClick={() => toggleSection('projects')}
                aria-expanded={openSections.projects}
              >
                <span>Projects</span>
                <span className="collapse-section__meta">
                  {resumeData.projects.length}
                  {openSections.projects ? (
                    <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
              </button>
              {openSections.projects ? (
                <div className="collapse-section__body">
                  {resumeData.projects.map((proj, idx) => (
                    <div key={proj.id} className="entry-block">
                      <div className="entry-block__head">
                        <span className="entry-block__label">Project {idx + 1}</span>
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          onClick={() => handleRemoveProject(proj.id)}
                        >
                          <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                      <label className="field">
                        <span className="field__label">Title</span>
                        <input
                          type="text"
                          className="input"
                          value={proj.name}
                          onChange={(e) =>
                            handleUpdateProject(proj.id, { name: e.target.value })
                          }
                          placeholder="SignalBoard"
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">Description</span>
                        <textarea
                          className="textarea"
                          rows={2}
                          value={proj.description}
                          onChange={(e) =>
                            handleUpdateProject(proj.id, { description: e.target.value })
                          }
                          placeholder="What it solves and key outcome."
                        />
                      </label>
                      <TagInput
                        id={`proj-stack-${proj.id}`}
                        label="Tech stack"
                        tags={proj.techStack}
                        placeholder="React, TypeScript, PostgreSQL"
                        onChange={(techStack) =>
                          handleUpdateProject(proj.id, { techStack })
                        }
                      />
                      <div className="field-grid-2">
                        <label className="field">
                          <span className="field__label">Live URL</span>
                          <input
                            type="url"
                            className="input"
                            value={proj.liveUrl ?? ''}
                            onChange={(e) =>
                              handleUpdateProject(proj.id, { liveUrl: e.target.value })
                            }
                            placeholder="https://project.vercel.app"
                          />
                        </label>
                        <label className="field">
                          <span className="field__label">GitHub URL</span>
                          <input
                            type="url"
                            className="input"
                            value={proj.link ?? ''}
                            onChange={(e) =>
                              handleUpdateProject(proj.id, { link: e.target.value })
                            }
                            placeholder="https://github.com/user/repo"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleAddProject}
                    >
                      <Plus size={13} strokeWidth={2} aria-hidden="true" />
                      Add project
                    </button>
                  </div>
                </div>
              ) : null}
            </section>

            {/* Education */}
            <section className="collapse-section">
              <button
                type="button"
                className="collapse-section__trigger"
                onClick={() => toggleSection('education')}
                aria-expanded={openSections.education}
              >
                <span>Education</span>
                <span className="collapse-section__meta">
                  {resumeData.education.length}
                  {openSections.education ? (
                    <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
              </button>
              {openSections.education ? (
                <div className="collapse-section__body">
                  {resumeData.education.map((edu, idx) => (
                    <div key={edu.id} className="entry-block">
                      <div className="entry-block__head">
                        <span className="entry-block__label">Entry {idx + 1}</span>
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          onClick={() => handleRemoveEducation(edu.id)}
                        >
                          <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                      <div className="field-grid-2">
                        <label className="field">
                          <span className="field__label">Degree</span>
                          <input
                            type="text"
                            className="input"
                            value={edu.degree}
                            onChange={(e) =>
                              handleUpdateEducation(edu.id, { degree: e.target.value })
                            }
                            placeholder="B.E. in Computer Science"
                          />
                        </label>
                        <label className="field">
                          <span className="field__label">Institution</span>
                          <input
                            type="text"
                            className="input"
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
                      <div className="field-grid-2">
                        <label className="field">
                          <span className="field__label">Year</span>
                          <input
                            type="text"
                            className="input"
                            value={edu.period}
                            onChange={(e) =>
                              handleUpdateEducation(edu.id, { period: e.target.value })
                            }
                            placeholder="2022 – 2026"
                          />
                        </label>
                        <label className="field">
                          <span className="field__label">GPA / Score</span>
                          <input
                            type="text"
                            className="input"
                            value={edu.score ?? ''}
                            onChange={(e) =>
                              handleUpdateEducation(edu.id, { score: e.target.value })
                            }
                            placeholder="8.7 CGPA"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleAddEducation}
                    >
                      <Plus size={13} strokeWidth={2} aria-hidden="true" />
                      Add education
                    </button>
                  </div>
                </div>
              ) : null}
            </section>

            {/* Skills */}
            <section className="collapse-section">
              <button
                type="button"
                className="collapse-section__trigger"
                onClick={() => toggleSection('skills')}
                aria-expanded={openSections.skills}
              >
                <span>Skills</span>
                <span className="collapse-section__meta">
                  {totalSkills}
                  {openSections.skills ? (
                    <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
              </button>
              {openSections.skills ? (
                <div className="collapse-section__body">
                  <TagInput
                    id="skills-technical"
                    label="Technical skills"
                    tags={resumeData.skills.technical}
                    placeholder="TypeScript, React, Node.js"
                    onChange={(technical) =>
                      updateResumeData((prev) => ({
                        ...prev,
                        skills: { ...prev.skills, technical },
                      }))
                    }
                  />
                  <TagInput
                    id="skills-tools"
                    label="Tools & technologies"
                    tags={resumeData.skills.tools}
                    placeholder="Git, Docker, Vite"
                    onChange={(tools) =>
                      updateResumeData((prev) => ({
                        ...prev,
                        skills: { ...prev.skills, tools },
                      }))
                    }
                  />
                  <TagInput
                    id="skills-soft"
                    label="Soft skills"
                    tags={resumeData.skills.soft}
                    placeholder="Ownership, Communication"
                    onChange={(soft) =>
                      updateResumeData((prev) => ({
                        ...prev,
                        skills: { ...prev.skills, soft },
                      }))
                    }
                  />
                </div>
              ) : null}
            </section>
          </div>
        </div>

        {/* Sticky Live A4 Preview */}
        <aside className="resume-preview-pane" aria-label="Live resume preview">
          <div className="resume-preview-pane__label no-print">
            <span>Preview · {resumeData.template}</span>
            <span>A4 (210 × 297 mm)</span>
          </div>
          <div className="resume-print-root">
            <ResumePreview resumeData={resumeData} />
          </div>
        </aside>
      </div>
    </div>
  );
}
