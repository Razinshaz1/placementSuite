import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function AnalyzePage() {
  const { state, loadDemoData } = usePlacementSuite();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const route = getRouteByPath('/analyze');

  const routeState = location.state as { jobId?: string } | null;
  const selectedJobId = searchParams.get('jobId') ?? routeState?.jobId ?? null;
  const selectedJob = selectedJobId
    ? state.jobMatches.find((job) => job.id === selectedJobId) ?? null
    : null;
  const existingAnalysis = selectedJobId
    ? state.jdAnalyses.find((item) => item.jobId === selectedJobId) ?? null
    : null;

  const liveSlot = (
    <div className="page-stack" style={{ gap: '24px' }}>
      {selectedJob ? (
        <section className="selected-job-card" aria-label="Pre-selected job match">
          <div className="panel__header" style={{ marginBottom: 0 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: '4px' }}>
                Pre-Selected from Pipeline
              </p>
              <h2 className="section-heading">
                {selectedJob.title} — {selectedJob.company}
              </h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="tag tag--accent">{selectedJob.matchScore}% match</span>
              <Link to="/analyze" className="btn-compact">
                Clear
              </Link>
            </div>
          </div>
          <p className="prose" style={{ margin: 0 }}>
            {selectedJob.jdText}
          </p>
          <div className="skill-chips">
            {selectedJob.skillsRequired.map((skill) => (
              <span key={skill} className="tag">
                {skill}
              </span>
            ))}
          </div>
          <span className="state-row__meta">
            {selectedJob.location} ·{' '}
            {existingAnalysis
              ? `Existing analysis found (Final score: ${existingAnalysis.finalScore}/100).`
              : 'No analysis saved for this role yet.'}
          </span>
        </section>
      ) : null}

      <section className="panel" aria-label="JD analyses from global state">
        <div className="panel__header">
          <h2 className="section-heading">Global JD Analyses</h2>
          <span className="panel__label">{state.jdAnalyses.length} records</span>
        </div>
        {state.jdAnalyses.length === 0 ? (
          <div className="empty-inline">
            <p className="empty-inline__text">
              No JD analyses stored in unified state yet. Load demo data to inspect
              extracted skills, round mappings, and confidence scores.
            </p>
            <button type="button" className="btn-secondary" onClick={loadDemoData}>
              Load Demo Data
            </button>
          </div>
        ) : (
          <div>
            {state.jdAnalyses.map((item) => {
              const mapped = Object.entries(item.skillConfidenceMap);
              const known = mapped.filter(([, v]) => v === 'know').length;
              return (
                <div key={item.id} className="state-row">
                  <div className="state-row__main">
                    <span className="state-row__title">
                      {item.role} — {item.company}
                    </span>
                    <span className="state-row__meta">
                      {item.roundMapping.length} rounds · {known}/{mapped.length} skills
                      marked known · base {item.baseScore}
                    </span>
                  </div>
                  <span className="tag tag--accent">Final {item.finalScore}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  return <ModulePlaceholder route={route} liveSlot={liveSlot} />;
}
