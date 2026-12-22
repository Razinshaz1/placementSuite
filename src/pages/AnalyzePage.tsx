import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';

export function AnalyzePage() {
  return <ModulePlaceholder route={getRouteByPath('/analyze')} />;
}
