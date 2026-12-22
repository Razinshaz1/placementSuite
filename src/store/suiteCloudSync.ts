import { supabase } from '../lib/supabase';
import type { PlacementSuiteState } from '../types/suite';
import { sanitizeSuiteState } from './suiteStorage';

const PLACEMENT_STATE_TABLE = 'placement_state';
const DEFAULT_ROW_ID = 'default';

export async function fetchCloudSuiteState(): Promise<PlacementSuiteState | null> {
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from(PLACEMENT_STATE_TABLE)
      .select('state')
      .eq('id', DEFAULT_ROW_ID)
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
): Promise<boolean> {
  if (!supabase) return false;

  try {
    const { error } = await supabase.from(PLACEMENT_STATE_TABLE).upsert(
      {
        id: DEFAULT_ROW_ID,
        state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );

    return !error;
  } catch {
    return false;
  }
}
