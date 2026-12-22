import { useContext } from 'react';
import {
  PlacementSuiteContext,
  type PlacementSuiteContextValue,
} from './placementSuiteContext';

export function usePlacementSuite(): PlacementSuiteContextValue {
  const ctx = useContext(PlacementSuiteContext);
  if (!ctx) {
    throw new Error(
      'usePlacementSuite must be used inside a PlacementSuiteProvider.',
    );
  }
  return ctx;
}
