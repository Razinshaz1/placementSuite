import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function JobsPage() {
  const { state, loadDemoData } = usePlacementSuite();
  const route = getRouteByPath('/jobs');

  const liveSlot = (
    <section className="panel" aria-label="Job matches from global state">
      <div className="panel__header">
        <h2 className="section-heading">Global Job Matches</h2>
        <span className="panel__label">
          {state.jobMatches.length} records · Work Mode: {state.preferences.workMode}
        </span>
      </div>
      {state.jobMatches.length === 0 ? (
        <div className="empty-inline">
          <p className="empty-inline__text">
            No job matches in unified state yet. Load demo data to preview connected
            roles, preferences, and match scores.
          </p>
          <button type="button" className="btn-secondary" onClick={loadDemoData}>
            Load Demo Data
          </button>
        </div>
      ) : (
        <div>
          {state.jobMatches.map((job) => (
            <div key={job.id} className="state-row">
              <div className="state-row__main">
                <span className="state-row__title">
                  {job.title} — {job.company}
                </span>
                <span className="state-row__meta">
                  {job.location} · {job.skillsRequired.slice(0, 4).join(', ')}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="tag">{job.status}</span>
                <span className="tag tag--accent">{job.matchScore}% match</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return <ModulePlaceholder route={route} liveSlot={liveSlot} />;
}
