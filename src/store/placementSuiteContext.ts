import { createContext } from 'react';
import type { SuiteNotification } from './notificationEngine';
import type {
  PlacementSuiteActions,
  PlacementSuiteState,
  StorageHydrationStatus,
} from '../types/suite';

export interface PlacementSuiteContextValue extends PlacementSuiteActions {
  state: PlacementSuiteState;
  storageKey: string;
  hydrationStatus: StorageHydrationStatus;
  notifications: SuiteNotification[];
  dismissedNotificationsCount: number;
}

export const PlacementSuiteContext =
  createContext<PlacementSuiteContextValue | null>(null);
