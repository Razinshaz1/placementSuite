import { createContext } from 'react';
import type {
  PlacementSuiteActions,
  PlacementSuiteState,
  StorageHydrationStatus,
} from '../types/suite';

export interface PlacementSuiteContextValue extends PlacementSuiteActions {
  state: PlacementSuiteState;
  storageKey: string;
  hydrationStatus: StorageHydrationStatus;
}

export const PlacementSuiteContext =
  createContext<PlacementSuiteContextValue | null>(null);
