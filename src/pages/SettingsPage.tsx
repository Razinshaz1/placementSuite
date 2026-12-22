import { useState, type FormEvent } from 'react';
import { Check, Save } from 'lucide-react';
import { TagInput } from '../components/TagInput';
import { getRouteByPath } from '../data/routes';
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

const DESIGN_TOKENS = [
  { name: 'Canvas', hex: '#F8FAFC' },
  { name: 'Surface', hex: '#FFFFFF' },
  { name: 'Deep Slate', hex: '#0F172A' },
  { name: 'Cobalt Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Border', hex: '#E2E8F0' },
];

interface PreferencesFormProps {
  initialPreferences: Preferences;
  onSave: (patch: Partial<Preferences>) => Promise<boolean>;
}

function PreferencesForm({ initialPreferences, onSave }: PreferencesFormProps) {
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
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSavedNotice(null);

    const syncedToCloud = await onSave({
      targetRoles,
      preferredLocations,
      experienceLevel,
      workMode,
    });

    setSaving(false);
    setSavedNotice(
      syncedToCloud
        ? 'Saved & synced to Supabase!'
        : isSupabaseConfigured
          ? 'Saved locally (cloud sync retry pending).'
          : 'Saved!',
    );

    window.setTimeout(() => {
      setSavedNotice(null);
    }, 3500);
  };

  return (
    <form className="suite-form" onSubmit={handleSubmit}>
      <TagInput
        id="pref-target-roles"
        label="Target Roles"
        tags={targetRoles}
        placeholder="Frontend Developer, Full Stack Developer"
        onChange={setTargetRoles}
        showAddButton
      />

      <TagInput
        id="pref-locations"
        label="Preferred Locations"
        tags={preferredLocations}
        placeholder="Remote, Bengaluru, Hyderabad"
        onChange={setPreferredLocations}
        showAddButton
      />

      <div className="grid-2">
        <label className="field">
          <span className="field__label">Experience Level</span>
          <select
            className="stage-select"
            value={experienceLevel}
            onChange={(event) =>
              setExperienceLevel(event.target.value as ExperienceLevel)
            }
          >
            {EXPERIENCE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <div className="field">
          <span className="field__label">Work Mode</span>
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

      <div className="settings-save-row">
        <button type="submit" className="btn-primary" disabled={saving}>
          <Save size={15} strokeWidth={1.85} aria-hidden="true" />
          {saving ? 'Saving…' : 'Save Preferences'}
        </button>

        {savedNotice ? (
          <span className="tag tag--success" role="status">
            <Check size={13} strokeWidth={2.2} aria-hidden="true" />
            {savedNotice}
          </span>
        ) : (
          <span className="state-row__meta">
            Saving recalculates job match scores &amp; Placement Score immediately.
          </span>
        )}
      </div>
    </form>
  );
}

export function SettingsPage() {
  const route = getRouteByPath('/settings');
  const {
    state,
    storageKey,
    hydrationStatus,
    user,
    savePreferencesNow,
    loadDemoData,
    resetSuiteData,
  } = usePlacementSuite();

  const prefsKey = JSON.stringify(state.preferences);

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-lead">
          Configure your placement targeting preferences once. Everything saves
          to <span className="font-mono">{storageKey}</span> and syncs to
          Supabase (<span className="font-mono">placement_state</span>) to drive
          job matching, readiness scoring, and your daily email digest.
        </p>
        <div className="page-header__meta">
          <span className="tag tag--accent">Unified State · {storageKey}</span>
          <span className="tag">
            {user
              ? `Cloud Synced · ${user.email ?? 'Signed in'}`
              : isSupabaseConfigured
                ? 'Guest Mode · Local Cache'
                : 'Local Cache Mode'}
          </span>
          <span className="tag">Hydration: {hydrationStatus}</span>
        </div>
      </header>

      <section className="panel" aria-labelledby="preferences-form-heading">
        <div className="panel__header">
          <h2 id="preferences-form-heading" className="section-heading">
            Job Targeting Preferences
          </h2>
          <span className="panel__label">Editable · Auto-Synced</span>
        </div>

        <PreferencesForm
          key={prefsKey}
          initialPreferences={state.preferences}
          onSave={savePreferencesNow}
        />
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Suite Data Controls</h2>
          <span className="panel__label">Single Store Actions</span>
        </div>
        <p className="prose" style={{ margin: '0 0 16px 0' }}>
          Load realistic demo data to verify cross-module links across Jobs,
          Analyze, Resume, Applications, and Placement Score — or reset the
          entire unified state back to clean defaults.
        </p>
        <div className="cta-row" style={{ marginTop: 0 }}>
          <button type="button" className="btn-primary" onClick={loadDemoData}>
            Load Demo Data
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={resetSuiteData}
          >
            Reset Suite Data
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Design System Baseline</h2>
          <span className="panel__label">Modern SaaS Palette</span>
        </div>
        <p className="prose" style={{ margin: '0 0 16px 0' }}>
          Bright, high-contrast workspace built on light slate (#F8FAFC), crisp
          white cards (#FFFFFF), Deep Slate ink (#0F172A), Cobalt Blue accents
          (#2563EB), and Emerald success highlights (#059669).
        </p>
        <div className="swatch-row">
          {DESIGN_TOKENS.map((token) => (
            <div key={token.name} className="swatch">
              <span
                className="swatch__chip"
                style={{ backgroundColor: token.hex }}
                aria-hidden="true"
              />
              <span>{token.name}</span>
              <span className="text-ink-strong">{token.hex}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
