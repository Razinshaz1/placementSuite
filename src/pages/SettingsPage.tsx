import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { TagInput } from '../components/TagInput';
import { isSupabaseConfigured } from '../lib/supabase';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type { ExperienceLevel, Preferences, WorkMode } from '../types/suite';

const EXPERIENCE_OPTIONS: ExperienceLevel[] = [
  'Fresher',
  '0–1 yrs',
  '1–3 yrs',
  '3+ yrs',
];

const WORK_MODE_OPTIONS: Array<Exclude<WorkMode, 'Any'>> = [
  'Remote',
  'Hybrid',
  'Onsite',
];

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface PreferencesFormProps {
  initialPreferences: Preferences;
  onSave: (patch: Partial<Preferences>) => Promise<boolean>;
  onStatusChange: (msg: string | null, saving: boolean) => void;
}

function PreferencesForm({
  initialPreferences,
  onSave,
  onStatusChange,
}: PreferencesFormProps) {
  const [targetRoles, setTargetRoles] = useState<string[]>(
    initialPreferences.targetRoles,
  );
  const [preferredLocations, setPreferredLocations] = useState<string[]>(
    initialPreferences.preferredLocations,
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    initialPreferences.experienceLevel,
  );
  const [workMode, setWorkMode] = useState<WorkMode>(
    initialPreferences.workMode,
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    onStatusChange(null, true);

    const syncedToCloud = await onSave({
      targetRoles,
      preferredLocations,
      experienceLevel,
      workMode,
    });

    onStatusChange(
      syncedToCloud ? 'Saved and synced' : 'Saved',
      false,
    );

    window.setTimeout(() => {
      onStatusChange(null, false);
    }, 3000);
  };

  return (
    <form id="settings-form" onSubmit={handleSubmit}>
      <div className="settings-row">
        <div className="settings-row__label">
          <span className="settings-row__title">Target roles</span>
          <span className="settings-row__desc">
            Used to rank job matches and tailor your daily digest.
          </span>
        </div>
        <div className="settings-row__control">
          <TagInput
            id="pref-target-roles"
            label="Roles"
            tags={targetRoles}
            placeholder="Frontend Developer, Full Stack Developer"
            onChange={setTargetRoles}
            showAddButton
          />
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row__label">
          <span className="settings-row__title">Preferred locations</span>
          <span className="settings-row__desc">
            Cities or remote preferences factored into match scoring.
          </span>
        </div>
        <div className="settings-row__control">
          <TagInput
            id="pref-locations"
            label="Locations"
            tags={preferredLocations}
            placeholder="Remote, Bengaluru, Hyderabad"
            onChange={setPreferredLocations}
            showAddButton
          />
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row__label">
          <span className="settings-row__title">Experience level</span>
          <span className="settings-row__desc">
            Your target seniority band for incoming roles.
          </span>
        </div>
        <div className="settings-row__control">
          <select
            className="select"
            style={{ maxWidth: '240px' }}
            value={experienceLevel}
            onChange={(event) =>
              setExperienceLevel(event.target.value as ExperienceLevel)
            }
            aria-label="Experience level"
          >
            {EXPERIENCE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row__label">
          <span className="settings-row__title">Work mode</span>
          <span className="settings-row__desc">
            Choose your preferred workplace arrangement.
          </span>
        </div>
        <div className="settings-row__control">
          <div className="mode-pills" role="group" aria-label="Preferred work mode">
            {WORK_MODE_OPTIONS.map((mode) => {
              const isActive = workMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  className={isActive ? 'mode-pill mode-pill--active' : 'mode-pill'}
                  aria-pressed={isActive}
                  onClick={() => setWorkMode(mode)}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </form>
  );
}

export function SettingsPage() {
  const {
    state,
    hydrationStatus,
    user,
    openLoginModal,
    signOut,
    savePreferencesNow,
    loadDemoData,
    resetSuiteData,
  } = usePlacementSuite();

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const prefsKey = JSON.stringify(state.preferences);

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">
            Manage your profile, job targeting preferences, and workspace data.
          </p>
        </div>
        <div className="page-head__action">
          <button
            type="submit"
            form="settings-form"
            className="btn-primary"
            disabled={saving}
          >
            {savedNotice ? (
              <>
                <Check size={14} strokeWidth={2} aria-hidden="true" />
                {savedNotice}
              </>
            ) : saving ? (
              'Saving…'
            ) : (
              'Save preferences'
            )}
          </button>
        </div>
      </header>

      <div className="settings-list">
        {/* Profile */}
        <div className="settings-row">
          <div className="settings-row__label">
            <span className="settings-row__title">Profile</span>
            <span className="settings-row__desc">
              Account used for cloud sync across devices.
            </span>
          </div>
          <div className="settings-row__control">
            <div className="settings-inline-actions">
              <span
                className={
                  user ? 'status-dot status-dot--ok' : 'status-dot'
                }
              >
                {user
                  ? user.email ?? 'Signed in'
                  : 'Guest (local browser only)'}
              </span>
              {user ? (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => void signOut()}
                >
                  Sign out
                </button>
              ) : isSupabaseConfigured ? (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={openLoginModal}
                >
                  Sign in
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Editable Targeting Preferences */}
        <PreferencesForm
          key={prefsKey}
          initialPreferences={state.preferences}
          onSave={savePreferencesNow}
          onStatusChange={(msg, isSaving) => {
            setSavedNotice(msg);
            setSaving(isSaving);
          }}
        />

        {/* Demo Data */}
        <div className="settings-row">
          <div className="settings-row__label">
            <span className="settings-row__title">Demo data</span>
            <span className="settings-row__desc">
              Load sample jobs, resume, and applications, or reset everything.
            </span>
          </div>
          <div className="settings-row__control">
            <div className="settings-inline-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={loadDemoData}
              >
                Load demo data
              </button>
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={resetSuiteData}
              >
                Reset data
              </button>
            </div>
          </div>
        </div>

        {/* Persistence Status */}
        <div className="settings-row">
          <div className="settings-row__label">
            <span className="settings-row__title">Persistence status</span>
            <span className="settings-row__desc">
              Automatic local caching and optional cloud synchronization.
            </span>
          </div>
          <div className="settings-row__control">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13.5px', color: '#475569' }}>
              <span>
                Mode: <strong className="text-strong">{user ? 'Cloud sync + local cache' : 'Local browser storage'}</strong>
              </span>
              <span>
                Status: <strong className="text-strong" style={{ textTransform: 'capitalize' }}>{hydrationStatus}</strong>
              </span>
              <span className="tabular">
                Last updated: {formatTimestamp(state.lastActivity)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
