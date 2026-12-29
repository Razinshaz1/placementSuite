import { createContext } from 'react';
import type { SuiteNotification } from './notificationEngine';
import type {
  AuthUser,
  PlacementSuiteActions,
  PlacementSuiteState,
  StorageHydrationStatus,
} from '../types/suite';

export interface AuthResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
}

export interface PlacementSuiteContextValue extends PlacementSuiteActions {
  state: PlacementSuiteState;
  storageKey: string;
  hydrationStatus: StorageHydrationStatus;
  notifications: SuiteNotification[];
  dismissedNotificationsCount: number;
  user: AuthUser | null;
  authReady: boolean;
  signInWithPassword: (email: string, password: string) => Promise<AuthResult>;
  signUpWithPassword: (
    displayName: string,
    email: string,
    password: string,
  ) => Promise<AuthResult>;
  signInWithMagicLink: (email: string) => Promise<AuthResult>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

export const PlacementSuiteContext =
  createContext<PlacementSuiteContextValue | null>(null);
