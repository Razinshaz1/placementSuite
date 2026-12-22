import { createContext } from 'react';
import type { User } from '@supabase/supabase-js';
import type { SuiteNotification } from './notificationEngine';
import type {
  PlacementSuiteActions,
  PlacementSuiteState,
  StorageHydrationStatus,
} from '../types/suite';

export interface MagicLinkResult {
  ok: boolean;
  error?: string;
}

export interface PlacementSuiteContextValue extends PlacementSuiteActions {
  state: PlacementSuiteState;
  storageKey: string;
  hydrationStatus: StorageHydrationStatus;
  notifications: SuiteNotification[];
  dismissedNotificationsCount: number;
  user: User | null;
  authReady: boolean;
  isGuest: boolean;
  showLoginModal: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  continueAsGuest: () => void;
  signInWithMagicLink: (email: string) => Promise<MagicLinkResult>;
  signOut: () => Promise<void>;
}

export const PlacementSuiteContext =
  createContext<PlacementSuiteContextValue | null>(null);
