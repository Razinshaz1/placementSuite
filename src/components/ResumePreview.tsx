import type { ResumeData } from '../types/suite';

function formatLinkLabel(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '');
}

function normalizeHref(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function ResumePreview({ resumeData }: { resumeData: ResumeData }) {
  const {
    personalInfo,
    summary,
    education,
    experience,
    projects,
    skills,
    template,
    themeColor,
  } = resumeData;

  const accent = themeColor || '#2563EB';
  const contactItems = [
    personalInfo.email,
    personalInfo.phone,
    personalInfo.location,
  ].filter((item) => item.trim().length > 0);

  const socialItems = [
    personalInfo.github
      ? { label: formatLinkLabel(personalInfo.github), href: normalizeHref(personalInfo.github) }
      : null,
    personalInfo.linkedin
      ? { label: formatLinkLabel(personalInfo.linkedin), href: normalizeHref(personalInfo.linkedin) }
      : null,
  ].filter((item): item is { label: string; href: string } => item !== null);

  const hasAnySkill =
    skills.technical.length > 0 ||
    skills.tools.length > 0 ||
    skills.soft.length > 0;

  const isBlank =
    !personalInfo.name.trim() &&
    contactItems.length === 0 &&
    !summary.trim() &&
    education.length === 0 &&
    experience.length === 0 &&
    projects.length === 0 &&
    !hasAnySkill;

  const templateClass =
    template === 'Modern'
      ? 'resume-sheet resume-sheet--modern'
      : template === 'Minimal'
        ? 'resume-sheet resume-sheet--minimal'
        : 'resume-sheet resume-sheet--classic';

  const sectionStyle =
    template === 'Classic'
      ? { borderBottomColor: accent, color: accent }
      : { color: accent };

  const headerStyle =
    template === 'Modern'
      ? { backgroundColor: accent, color: '#FFFFFF' }
      : template === 'Classic'
        ? { borderBottomColor: accent }
        : undefined;

  return (
    <div
      className={templateClass}
      style={{ '--resume-accent': accent } as React.CSSProperties}
      aria-label="Live A4 resume preview"
    >
      {isBlank ? (
        <div className="resume-sheet__empty">
          <p className="resume-sheet__empty-title">Your A4 resume preview</p>
          <p className="resume-sheet__empty-text">
            Start typing in the form on the left, or click &ldquo;Load Sample
            Data&rdquo; to explore a completed example.
          </p>
        </div>
      ) : (
        <>
          <header className="rs-header" style={headerStyle}>
            <h1
              className="rs-name"
              style={template === 'Modern' ? { color: '#FFFFFF' } : { color: '#0F172A' }}
            >
              {personalInfo.name.trim() || 'Your Name'}
            </h1>
            {contactItems.length > 0 ? (
              <p
                className="rs-contact"
                style={template === 'Modern' ? { color: '#E2E8F0' } : undefined}
              >
                {contactItems.join('  ·  ')}
              </p>
            ) : null}
            {socialItems.length > 0 ? (
              <p
                className="rs-links"
                style={template === 'Modern' ? { color: '#FFFFFF' } : undefined}
              >
                {socialItems.map((link, idx) => (
                  <span key={link.href}>
                    {idx > 0 ? '  ·  ' : ''}
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      style={template === 'Modern' ? { color: '#FFFFFF' } : { color: accent }}
                    >
                      {link.label}
                    </a>
                  </span>
                ))}
              </p>
            ) : null}
          </header>

          <div className="rs-body">
            {summary.trim() ? (
              <section className="rs-section">
                <h2 className="rs-section-title" style={sectionStyle}>
                  Summary
                </h2>
                <p className="rs-paragraph">{summary.trim()}</p>
              </section>
            ) : null}

            {experience.length > 0 ? (
              <section className="rs-section">
                <h2 className="rs-section-title" style={sectionStyle}>
                  Experience
                </h2>
                <div className="rs-stack">
                  {experience.map((exp) => {
                    const cleanBullets = exp.highlights.filter(
                      (b) => b.trim().length > 0,
                    );
                    return (
                      <div key={exp.id} className="rs-item">
                        <div className="rs-item-top">
                          <span className="rs-item-title">
                            {exp.role.trim() || 'Role Title'}
                            {exp.company.trim() ? ` — ${exp.company.trim()}` : ''}
                          </span>
                          {exp.period.trim() ? (
                            <span className="rs-item-meta">{exp.period.trim()}</span>
                          ) : null}
                        </div>
                        {cleanBullets.length > 0 ? (
                          <ul className="rs-bullets">
                            {cleanBullets.map((bullet, idx) => (
                              <li key={idx}>{bullet.trim()}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {projects.length > 0 ? (
              <section className="rs-section">
                <h2 className="rs-section-title" style={sectionStyle}>
                  Projects
                </h2>
                <div className="rs-stack">
                  {projects.map((proj) => (
                    <div key={proj.id} className="rs-item">
                      <div className="rs-item-top">
                        <span className="rs-item-title">
                          {proj.name.trim() || 'Project Title'}
                        </span>
                        <span className="rs-item-links">
                          {proj.liveUrl?.trim() ? (
                            <a
                              href={normalizeHref(proj.liveUrl)}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: accent }}
                            >
                              Live
                            </a>
                          ) : null}
                          {proj.liveUrl?.trim() && proj.link?.trim() ? ' · ' : ''}
                          {proj.link?.trim() ? (
                            <a
                              href={normalizeHref(proj.link)}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: accent }}
                            >
                              GitHub
                            </a>
                          ) : null}
                        </span>
                      </div>
                      {proj.techStack.length > 0 ? (
                        <p className="rs-tech">{proj.techStack.join(' · ')}</p>
                      ) : null}
                      {proj.description.trim() ? (
                        <p className="rs-paragraph">{proj.description.trim()}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {education.length > 0 ? (
              <section className="rs-section">
                <h2 className="rs-section-title" style={sectionStyle}>
                  Education
                </h2>
                <div className="rs-stack">
                  {education.map((edu) => (
                    <div key={edu.id} className="rs-item">
                      <div className="rs-item-top">
                        <span className="rs-item-title">
                          {edu.degree.trim() || 'Degree'}
                          {edu.institution.trim()
                            ? ` — ${edu.institution.trim()}`
                            : ''}
                        </span>
                        {edu.period.trim() ? (
                          <span className="rs-item-meta">{edu.period.trim()}</span>
                        ) : null}
                      </div>
                      {edu.score?.trim() ? (
                        <p className="rs-item-sub">{edu.score.trim()}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {hasAnySkill ? (
              <section className="rs-section">
                <h2 className="rs-section-title" style={sectionStyle}>
                  Skills
                </h2>
                <div className="rs-skills">
                  {skills.technical.length > 0 ? (
                    <p className="rs-skill-line">
                      <strong>Technical:</strong> {skills.technical.join(', ')}
                    </p>
                  ) : null}
                  {skills.tools.length > 0 ? (
                    <p className="rs-skill-line">
                      <strong>Tools &amp; Technologies:</strong>{' '}
                      {skills.tools.join(', ')}
                    </p>
                  ) : null}
                  {skills.soft.length > 0 ? (
                    <p className="rs-skill-line">
                      <strong>Soft Skills:</strong> {skills.soft.join(', ')}
                    </p>
                  ) : null}
                </div>
              </section>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
