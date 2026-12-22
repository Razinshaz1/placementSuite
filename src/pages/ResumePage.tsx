import { ModulePlaceholder } from '../components/ModulePlaceholder';
import { getRouteByPath } from '../data/routes';

export function ResumePage() {
  return <ModulePlaceholder route={getRouteByPath('/resume')} />;
}
