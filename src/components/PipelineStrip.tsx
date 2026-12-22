import { Link } from 'react-router-dom';
import { PIPELINE_ROUTES } from '../data/routes';

export function PipelineStrip({ activePath }: { activePath: string }) {
  return (
    <div className="pipeline-strip" role="navigation" aria-label="Pipeline sequence">
      {PIPELINE_ROUTES.map((route) => {
        const isActive = route.path === activePath;
        return (
          <Link
            key={route.path}
            to={route.path}
            className={
              isActive ? 'pipeline-step pipeline-step--active' : 'pipeline-step'
            }
            aria-current={isActive ? 'step' : undefined}
          >
            <span className="pipeline-step__num">Step {route.stepNumber}</span>
            <span className="pipeline-step__name">{route.shortTitle}</span>
          </Link>
        );
      })}
    </div>
  );
}
