import { supabase } from '../lib/supabase';
import type { PlacementSuiteState } from '../types/suite';
import { sanitizeSuiteState } from './suiteStorage';

const PLACEMENT_STATE_TABLE = 'placement_state';

export interface CloudUserScope {
  id: string;
  email?: string | null;
}

export async function fetchCloudSuiteState(
  rowId: string,
): Promise<PlacementSuiteState | null> {
  if (!supabase || !rowId) return null;

  try {
    const { data, error } = await supabase
      .from(PLACEMENT_STATE_TABLE)
      .select('state')
      .eq('id', rowId)
      .maybeSingle();

    if (error || !data || !data.state) {
      return null;
    }

    const { state } = sanitizeSuiteState(data.state);
    return state;
  } catch {
    return null;
  }
}

export async function upsertCloudSuiteState(
  state: PlacementSuiteState,
  scope: CloudUserScope,
): Promise<boolean> {
  if (!supabase || !scope.id) return false;

  try {
    const payload: {
      id: string;
      email?: string | null;
      state: PlacementSuiteState;
      updated_at: string;
    } = {
      id: scope.id,
      state,
      updated_at: new Date().toISOString(),
    };

    if (scope.email !== undefined) {
      payload.email = scope.email;
    }

    const { error } = await supabase
      .from(PLACEMENT_STATE_TABLE)
      .upsert(payload, { onConflict: 'id' });

    return !error;
  } catch {
    return false;
  }
}
