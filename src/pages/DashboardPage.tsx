import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';

export function DashboardPage() {
  return <ModulePlaceholder route={getRouteByPath('/dashboard')} />;
}
