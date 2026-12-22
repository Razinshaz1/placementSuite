import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';

export function JobsPage() {
  return <ModulePlaceholder route={getRouteByPath('/jobs')} />;
}
