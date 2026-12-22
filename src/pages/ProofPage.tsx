import { Link } from 'react-router-dom';
import { SUITE_ROUTES, getRouteByPath } from '../data/routes';

export function ProofPage() {
  const route = getRouteByPath('/proof');

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">{route.summary}</p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Step 1 · Shell Verified</span>
          <span className="tag">{SUITE_ROUTES.length} Registered Routes</span>
        </div>
      </header>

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
              <th>Status</th>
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
                  <span className="tag">Shell Mounted</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="placeholder-frame">
        <p className="eyebrow eyebrow--muted">Deployment Artifacts</p>
        <h2 className="placeholder-frame__title">
          Verification evidence links will be collected here
        </h2>
        <p className="placeholder-frame__text">
          In later build steps, this page will track repository links, deployed URLs,
          end-to-end test passes, and per-module completion checklists before shipping.
        </p>
      </section>
    </div>
  );
}
