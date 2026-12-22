import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getPipelineNeighbors, type SuiteRoute } from '../data/routes';
import { PipelineStrip } from './PipelineStrip';

export function ModulePlaceholder({
  route,
  liveSlot,
}: {
  route: SuiteRoute;
  liveSlot?: ReactNode;
}) {
  const { prev, next } = getPipelineNeighbors(route.path);

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">{route.summary}</p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Unified State Connected</span>
          {route.pillar ? <span className="tag">Source: {route.pillar}</span> : null}
        </div>
      </header>

      <PipelineStrip activePath={route.path} />

      {liveSlot ?? (
        <section className="placeholder-frame" aria-label="Module workspace placeholder">
          <p className="eyebrow eyebrow--muted">Workspace Boundary</p>
          <h2 className="placeholder-frame__title">
            Placeholder mounted for {route.title}
          </h2>
          <p className="placeholder-frame__text">{route.placeholderNote}</p>
        </section>
      )}

      <div className="grid-2">
        <section className="panel">
          <div className="panel__header">
            <h2 className="section-heading">Planned Capabilities</h2>
            <span className="panel__label">Next Steps</span>
          </div>
          <ul className="spec-list">
            {(route.plannedCapabilities ?? []).map((item, idx) => (
              <li key={item.title} className="spec-list__item">
                <span className="spec-list__index">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="spec-list__body">
                  <p className="spec-list__title">{item.title}</p>
                  <p className="spec-list__desc">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel__header">
            <h2 className="section-heading">Pipeline Connections</h2>
            <span className="panel__label">Data Flow</span>
          </div>
          <div className="flow-list">
            {route.upstream ? (
              <div className="flow-row">
                <span className="flow-row__key">Upstream Input</span>
                <span className="flow-row__val">
                  <Link to={route.upstream.path} className="flow-link">
                    {route.upstream.label}
                  </Link>
                </span>
              </div>
            ) : null}
            {route.downstream ? (
              <div className="flow-row">
                <span className="flow-row__key">Downstream Output</span>
                <span className="flow-row__val">
                  <Link to={route.downstream.path} className="flow-link">
                    {route.downstream.label}
                  </Link>
                </span>
              </div>
            ) : null}
            <div className="flow-row">
              <span className="flow-row__key">Route Path</span>
              <span className="flow-row__val font-mono">{route.path}</span>
            </div>
            <div className="flow-row">
              <span className="flow-row__key">Implementation Status</span>
              <span className="flow-row__val">
                Reading from unified global state (placementSuiteState); full module
                editing &amp; workflows pending.
              </span>
            </div>
          </div>
        </section>
      </div>

      <nav className="pager" aria-label="Adjacent modules">
        {prev ? (
          <Link to={prev.path} className="pager__link">
            <span className="pager__dir">
              <ArrowLeft size={12} strokeWidth={1.75} aria-hidden="true" />
              Previous
            </span>
            <span className="pager__title">
              {prev.stepNumber ? `${prev.stepNumber} · ` : ''}
              {prev.title}
            </span>
          </Link>
        ) : (
          <span />
        )}

        {next ? (
          <Link to={next.path} className="pager__link pager__link--next">
            <span className="pager__dir">
              Next
              <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="pager__title">
              {next.stepNumber} · {next.title}
            </span>
          </Link>
        ) : (
          <Link to="/proof" className="pager__link pager__link--next">
            <span className="pager__dir">
              System
              <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="pager__title">Proof &amp; Verification</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
