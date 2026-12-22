import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';

const BREAKDOWN_LABELS: Array<{
  key: keyof ReturnType<typeof usePlacementSuite>['state']['readinessScore']['breakdown'];
  label: string;
  weight: string;
}> = [
  { key: 'jobMatchQuality', label: 'Job Match Quality', weight: '15%' },
  { key: 'jdSkillAlignment', label: 'JD Skill Alignment', weight: '25%' },
  { key: 'resumeAtsScore', label: 'Resume ATS Score', weight: '25%' },
  { key: 'applicationProgress', label: 'Application Progress', weight: '20%' },
  { key: 'practiceCompletion', label: 'Practice Completion', weight: '15%' },
];

export function DashboardPage() {
  const { state, loadDemoData } = usePlacementSuite();
  const route = getRouteByPath('/dashboard');
  const { readinessScore } = state;

  const liveSlot = (
    <section className="panel" aria-label="Readiness score breakdown">
      <div className="panel__header">
        <h2 className="section-heading">
          Composite Readiness: {readinessScore.total} / 100
        </h2>
        <span className="panel__label">Live Computed</span>
      </div>
      <div>
        {BREAKDOWN_LABELS.map((item) => {
          const score = readinessScore.breakdown[item.key];
          return (
            <div key={item.key} className="state-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span className="state-row__title">{item.label}</span>
                <span className="font-mono" style={{ fontSize: '12px', color: '#42413D' }}>
                  {score}/100 · weight {item.weight}
                </span>
              </div>
              <div className="meter" aria-hidden="true">
                <div className="meter__fill" style={{ width: `${score}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      {readinessScore.total === 0 ? (
        <div className="cta-row">
          <button type="button" className="btn-secondary" onClick={loadDemoData}>
            Load Demo Data
          </button>
        </div>
      ) : null}
    </section>
  );

  return <ModulePlaceholder route={route} liveSlot={liveSlot} />;
}
