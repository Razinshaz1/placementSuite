import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function AnalyzePage() {
  const { state, loadDemoData } = usePlacementSuite();
  const route = getRouteByPath('/analyze');

  const liveSlot = (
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
  );

  return <ModulePlaceholder route={route} liveSlot={liveSlot} />;
}
