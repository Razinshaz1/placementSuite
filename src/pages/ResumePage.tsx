import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function ResumePage() {
  const { state, loadDemoData } = usePlacementSuite();
  const route = getRouteByPath('/resume');
  const { resumeData } = state;
  const hasProfile = Boolean(resumeData.personalInfo.name || resumeData.summary);

  const liveSlot = (
    <section className="panel" aria-label="Resume data from global state">
      <div className="panel__header">
        <h2 className="section-heading">Global Resume Snapshot</h2>
        <span className="panel__label">
          {resumeData.template} · ATS {resumeData.atsScore}/100
        </span>
      </div>
      {!hasProfile ? (
        <div className="empty-inline">
          <p className="empty-inline__text">
            Resume profile is currently empty in unified state. Load demo data to verify
            cross-module ATS scoring and template binding.
          </p>
          <button type="button" className="btn-secondary" onClick={loadDemoData}>
            Load Demo Data
          </button>
        </div>
      ) : (
        <div className="flow-list">
          <div className="state-row">
            <div className="state-row__main">
              <span className="state-row__title">{resumeData.personalInfo.name}</span>
              <span className="state-row__meta">
                {resumeData.personalInfo.email} · {resumeData.personalInfo.location}
              </span>
            </div>
            <span className="tag tag--accent">ATS {resumeData.atsScore}</span>
          </div>
          <div className="state-row">
            <div className="state-row__main">
              <span className="state-row__title">Section Counts</span>
              <span className="state-row__meta">
                {resumeData.education.length} education ·{' '}
                {resumeData.experience.length} experience ·{' '}
                {resumeData.projects.length} projects ·{' '}
                {resumeData.skills.technical.length} technical skills
              </span>
            </div>
            <span className="tag">
              {resumeData.template} · {resumeData.themeColor}
            </span>
          </div>
        </div>
      )}
    </section>
  );

  return <ModulePlaceholder route={route} liveSlot={liveSlot} />;
}
