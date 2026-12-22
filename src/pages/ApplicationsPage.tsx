import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function ApplicationsPage() {
  const { state, loadDemoData } = usePlacementSuite();
  const route = getRouteByPath('/applications');

  const liveSlot = (
    <section className="panel" aria-label="Applications from global state">
      <div className="panel__header">
        <h2 className="section-heading">Global Application Ledger</h2>
        <span className="panel__label">{state.applications.length} records</span>
      </div>
      {state.applications.length === 0 ? (
        <div className="empty-inline">
          <p className="empty-inline__text">
            No applications recorded in unified state yet. Load demo data to see linked
            job stages and notes.
          </p>
          <button type="button" className="btn-secondary" onClick={loadDemoData}>
            Load Demo Data
          </button>
        </div>
      ) : (
        <div>
          {state.applications.map((app) => (
            <div key={app.id} className="state-row">
              <div className="state-row__main">
                <span className="state-row__title">
                  {app.role} — {app.company}
                </span>
                <span className="state-row__meta">
                  {app.notes || 'No notes recorded'}
                </span>
              </div>
              <span className="tag tag--accent">{app.stage}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return <ModulePlaceholder route={route} liveSlot={liveSlot} />;
}
