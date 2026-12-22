import { Link } from 'react-router-dom';
import { SUITE_ROUTES, getRouteByPath } from '../data/routes';
import { listLocalStorageKeys } from '../store/suiteStorage';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function ProofPage() {
  const route = getRouteByPath('/proof');
  const { state, storageKey, hydrationStatus } = usePlacementSuite();
  const storageKeys = listLocalStorageKeys();
  const hasOnlyUnifiedKey =
    storageKeys.length === 1 && storageKeys[0] === storageKey;

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">{route.summary}</p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Step 2 · Unified Data Model</span>
          <span className="tag">{SUITE_ROUTES.length} Registered Routes</span>
        </div>
      </header>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Unified Storage Audit</h2>
          <span className="tag tag--accent">
            {hasOnlyUnifiedKey ? '1 Key Verified' : `${storageKeys.length} Key(s)`}
          </span>
        </div>
        <div className="flow-list">
          <div className="state-row">
            <span className="state-row__title">Storage Key</span>
            <span className="font-mono" style={{ fontSize: '12px', color: '#8B0000' }}>
              {storageKey}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Keys Detected in localStorage</span>
            <span className="font-mono" style={{ fontSize: '12px', color: '#42413D' }}>
              {storageKeys.length > 0 ? storageKeys.join(', ') : 'none'}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Hydration Status</span>
            <span className="tag">{hydrationStatus}</span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Last Activity (ISO)</span>
            <span className="font-mono" style={{ fontSize: '12px', color: '#42413D' }}>
              {state.lastActivity}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Live Slice Counts</span>
            <span className="state-row__meta">
              {state.jobMatches.length} jobs · {state.jdAnalyses.length} analyses ·{' '}
              {state.applications.length} applications · ATS {state.resumeData.atsScore} ·
              Placement Score {state.readinessScore.total}/100
            </span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Registered Shell Routes</h2>
          <span className="panel__label">Navigation Audit</span>
        </div>
        <table className="route-table">
          <thead>
            <tr>
              <th>Route</th>
              <th>Module / Page</th>
              <th>Group</th>
              <th>State Binding</th>
            </tr>
          </thead>
          <tbody>
            {SUITE_ROUTES.map((item) => (
              <tr key={item.path}>
                <td className="route-table__path">
                  <Link to={item.path} className="flow-link">
                    {item.path}
                  </Link>
                </td>
                <td>{item.title}</td>
                <td style={{ textTransform: 'capitalize', color: '#42413D' }}>
                  {item.group}
                </td>
                <td>
                  <span className="tag">Unified Context</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
