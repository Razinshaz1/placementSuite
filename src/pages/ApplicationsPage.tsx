import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';

export function ApplicationsPage() {
  return <ModulePlaceholder route={getRouteByPath('/applications')} />;
}
