import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function ResumePage() {
  const { state, loadDemoData } = usePlacementSuite();
  const route = getRouteByPath('/resume');
  const { resumeData } = state;
  const totalSkills =
    resumeData.skills.technical.length +
    resumeData.skills.tools.length +
    resumeData.skills.soft.length;
  const hasProfile = Boolean(
    resumeData.personalInfo.name || resumeData.summary || totalSkills > 0,
  );

  const liveSlot = (
    <section className="panel" aria-label="Resume data from global state">
      <div className="panel__header">
        <h2 className="section-heading">Global Resume Snapshot</h2>
        <span className="tag tag--accent">
          ATS {resumeData.atsScore}/100 · {resumeData.template}
        </span>
      </div>
      {!hasProfile ? (
        <div className="empty-inline">
          <p className="empty-inline__text">
            Resume profile is currently empty in unified state. Load demo data or add
            missing skills directly from the JD Analyzer.
          </p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn-secondary" onClick={loadDemoData}>
              Load Demo Data
            </button>
            <Link to="/analyze" className="btn-primary">
              Go to Analyzer
            </Link>
          </div>
        </div>
      ) : (
        <div className="flow-list">
          <div className="state-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <span className="state-row__title">
                {resumeData.personalInfo.name || 'Candidate Profile'}
              </span>
              <span className="state-row__meta">
                {resumeData.education.length} edu · {resumeData.experience.length} exp ·{' '}
                {resumeData.projects.length} projects
              </span>
            </div>
            <div className="meter" aria-hidden="true">
              <div
                className="meter__fill"
                style={{ width: `${Math.max(0, Math.min(100, resumeData.atsScore))}%` }}
              />
            </div>
          </div>

          <div className="flow-row">
            <span className="flow-row__key">
              Technical Skills ({resumeData.skills.technical.length})
            </span>
            <div className="skill-chips">
              {resumeData.skills.technical.length > 0 ? (
                resumeData.skills.technical.map((skill) => (
                  <span key={skill} className="tag">
                    {skill}
                  </span>
                ))
              ) : (
                <span className="state-row__meta">None added yet</span>
              )}
            </div>
          </div>

          <div className="flow-row">
            <span className="flow-row__key">
              Tools ({resumeData.skills.tools.length})
            </span>
            <div className="skill-chips">
              {resumeData.skills.tools.length > 0 ? (
                resumeData.skills.tools.map((skill) => (
                  <span key={skill} className="tag">
                    {skill}
                  </span>
                ))
              ) : (
                <span className="state-row__meta">None added yet</span>
              )}
            </div>
          </div>

          <div className="flow-row">
            <span className="flow-row__key">
              Soft Skills ({resumeData.skills.soft.length})
            </span>
            <div className="skill-chips">
              {resumeData.skills.soft.length > 0 ? (
                resumeData.skills.soft.map((skill) => (
                  <span key={skill} className="tag">
                    {skill}
                  </span>
                ))
              ) : (
                <span className="state-row__meta">None added yet</span>
              )}
            </div>
          </div>

          <div
            style={{
              paddingTop: '16px',
              borderTop: '1px solid #DDDAD2',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span className="state-row__meta">
              Skills added from /analyze appear here immediately and update Placement
              Score ({state.readinessScore.total}/100).
            </span>
            <Link to="/analyze" className="inline-link">
              Find Missing Skills
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );

  return <ModulePlaceholder route={route} liveSlot={liveSlot} />;
}
