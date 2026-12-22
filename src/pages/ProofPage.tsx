import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { SUITE_ROUTES, getRouteByPath } from '../data/routes';
import {
  computeContribution,
  READINESS_WEIGHTS,
} from '../store/suiteReadiness';
import { getResumeSkillList } from '../store/suiteSelectors';
import { listLocalStorageKeys } from '../store/suiteStorage';
import { usePlacementSuite } from '../store/usePlacementSuite';
import type { ProofModuleKey } from '../types/suite';

function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    const validProtocol =
      parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const validHost =
      parsed.hostname.includes('.') || parsed.hostname === 'localhost';
    return validProtocol && validHost;
  } catch {
    return false;
  }
}

interface ModuleProofItem {
  key: ProofModuleKey;
  label: string;
  route: string;
  autoPass: boolean;
  autoDetail: string;
}

export function ProofPage() {
  const route = getRouteByPath('/proof');
  const {
    state,
    storageKey,
    hydrationStatus,
    updateProofLinks,
    toggleProofCheck,
    loadDemoData,
  } = usePlacementSuite();
  const [copied, setCopied] = useState(false);

  const storageKeys = listLocalStorageKeys();
  const appStorageKeys = storageKeys.filter((key) => !key.startsWith('sb-'));
  const hasOnlyUnifiedKey =
    appStorageKeys.length === 1 && appStorageKeys[0] === storageKey;

  const resumeSkillsCount = getResumeSkillList(state).length;
  const { proof, readinessScore } = state;

  const isDeploymentValid = isValidHttpUrl(proof.deploymentUrl);
  const isGithubValid = isValidHttpUrl(proof.githubUrl);

  const moduleChecks: ModuleProofItem[] = [
    {
      key: 'jobTracker',
      label: 'Job Tracker working',
      route: '/jobs',
      autoPass: state.jobMatches.length > 0,
      autoDetail:
        state.jobMatches.length > 0
          ? `${state.jobMatches.length} job match${state.jobMatches.length === 1 ? '' : 'es'} in state`
          : 'No jobs saved yet',
    },
    {
      key: 'jdAnalyzer',
      label: 'JD Analyzer working',
      route: '/analyze',
      autoPass: state.jdAnalyses.length > 0,
      autoDetail:
        state.jdAnalyses.length > 0
          ? `${state.jdAnalyses.length} JD analys${state.jdAnalyses.length === 1 ? 'is' : 'es'} saved`
          : 'No JD analyzed yet',
    },
    {
      key: 'resumeBuilder',
      label: 'Resume Builder working',
      route: '/resume',
      autoPass: Boolean(state.resumeData.personalInfo.name.trim()) || resumeSkillsCount > 0,
      autoDetail:
        resumeSkillsCount > 0 || state.resumeData.personalInfo.name.trim()
          ? `${resumeSkillsCount} skills · ATS ${state.resumeData.atsScore}/100`
          : 'Resume name and skills are empty',
    },
    {
      key: 'unifiedDashboard',
      label: 'Unified Dashboard working',
      route: '/dashboard',
      autoPass: hasOnlyUnifiedKey,
      autoDetail: hasOnlyUnifiedKey
        ? `Reads single key (${storageKey})`
        : `${storageKeys.length} localStorage key(s) detected`,
    },
    {
      key: 'applicationPipeline',
      label: 'Application Pipeline working',
      route: '/applications',
      autoPass: state.applications.length > 0,
      autoDetail:
        state.applications.length > 0
          ? `${state.applications.length} application${state.applications.length === 1 ? '' : 's'} tracked`
          : 'No applications tracked yet',
    },
    {
      key: 'placementScore',
      label: 'Placement Score visible',
      route: '/dashboard',
      autoPass: Number.isFinite(readinessScore.total),
      autoDetail: `Live score: ${readinessScore.total} / 100`,
    },
  ];

  const evaluatedModules = moduleChecks.map((item) => {
    const manual = proof.manualChecks[item.key];
    return {
      ...item,
      manual,
      verified: item.autoPass || manual,
    };
  });

  const remaining: string[] = [
    ...evaluatedModules
      .filter((item) => !item.verified)
      .map((item) => item.label),
  ];
  if (!isDeploymentValid) remaining.push('Valid Deployment URL');
  if (!isGithubValid) remaining.push('Valid GitHub URL');

  const isReadyToShip = remaining.length === 0;
  const totalVerifiedCount =
    evaluatedModules.filter((m) => m.verified).length +
    (isDeploymentValid ? 1 : 0) +
    (isGithubValid ? 1 : 0);

  const buildSubmissionSummary = (): string => {
    const breakdownLines = READINESS_WEIGHTS.map((meta) => {
      const raw = readinessScore.breakdown[meta.key];
      const contribution = computeContribution(raw, meta.weight);
      return `- ${meta.label} (${meta.weightPercent}): ${raw} / 100 (+${contribution.toFixed(1)} pts)`;
    });

    const moduleLines = evaluatedModules.map(
      (item) => `- ${item.label}: ${item.verified ? 'Verified' : 'Pending'}`,
    );

    return [
      'The Placement Suite — Final Submission',
      `Status: ${isReadyToShip ? 'Ready to Ship' : 'In Progress'}`,
      '',
      `Deployment URL: ${proof.deploymentUrl.trim() || 'Not provided'}`,
      `GitHub URL: ${proof.githubUrl.trim() || 'Not provided'}`,
      '',
      `Placement Score: ${readinessScore.total} / 100`,
      ...breakdownLines,
      '',
      'Core Modules:',
      ...moduleLines,
    ].join('\n');
  };

  const handleCopySubmission = async () => {
    const text = buildSubmissionSummary();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <p className="eyebrow">{route.eyebrow}</p>
        <h1 className="page-title">Platform Proof &amp; Ship Check</h1>
        <p className="page-lead">
          Live verification status across all eight ship requirements, persisted inside{' '}
          <span className="font-mono">{storageKey}</span> with zero separate storage
          keys.
        </p>
        <div className="page-header__meta">
          <span className={isReadyToShip ? 'ship-badge ship-badge--ready' : 'ship-badge'}>
            {isReadyToShip ? 'Ready to Ship' : 'In Progress'}
          </span>
          <span className="tag">{totalVerifiedCount} / 8 verified</span>
          <span className="tag">Placement Score: {readinessScore.total}/100</span>
        </div>
      </header>

      {/* Ship Readiness Banner */}
      <section
        className={isReadyToShip ? 'ship-banner ship-banner--ready' : 'ship-banner'}
        aria-label="Ship readiness status"
      >
        <div className="action-banner__body">
          <span className="eyebrow" style={{ margin: 0 }}>
            {isReadyToShip ? 'All 8 Checks Passed' : 'Ship Status · In Progress'}
          </span>
          <p className="action-banner__text">
            {isReadyToShip
              ? 'The Placement Suite is verified and ready to ship.'
              : `Remaining: ${remaining.join(', ')}.`}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={handleCopySubmission}
        >
          {copied ? (
            <>
              <Check size={15} strokeWidth={1.75} aria-hidden="true" />
              Copied Summary
            </>
          ) : (
            <>
              <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
              Copy Final Submission
            </>
          )}
        </button>
      </section>

      {/* Live 6 Core Module Verification Checks (Auto + Manual) */}
      <section className="panel" aria-labelledby="proof-modules-heading">
        <div className="panel__header">
          <h2 id="proof-modules-heading" className="section-heading">
            Core Module Checks (1–6)
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {state.jobMatches.length === 0 ? (
              <button type="button" className="btn-compact" onClick={loadDemoData}>
                Load Demo Data
              </button>
            ) : null}
            <span className="panel__label">
              {evaluatedModules.filter((m) => m.verified).length}/6 verified
            </span>
          </div>
        </div>

        <div>
          {evaluatedModules.map((item, idx) => (
            <div key={item.key} className="proof-row">
              <div className="proof-row__left">
                <span className="spec-list__index">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="state-row__main">
                  <Link to={item.route} className="proof-row__title">
                    {item.label}
                  </Link>
                  <span className="state-row__meta">
                    Auto-check: {item.autoPass ? 'Pass' : 'Waiting'} · {item.autoDetail}
                  </span>
                </div>
              </div>

              <div className="proof-row__right">
                <label className="proof-check">
                  <input
                    type="checkbox"
                    checked={item.manual}
                    onChange={() => toggleProofCheck(item.key)}
                    className="checklist-row__box"
                    style={{ marginTop: 0 }}
                  />
                  <span>Confirm</span>
                </label>
                <span className={item.verified ? 'tag tag--accent' : 'tag'}>
                  {item.verified ? 'Verified' : 'Pending'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Items 7 & 8: Deployment & GitHub URLs */}
      <section className="panel" aria-labelledby="proof-links-heading">
        <div className="panel__header">
          <h2 id="proof-links-heading" className="section-heading">
            Deployment &amp; Repository Links (7–8)
          </h2>
          <span className="panel__label">Persisted in {storageKey}</span>
        </div>

        <div className="grid-2">
          <label className="field">
            <div className="proof-field-head">
              <span className="field__label">07 · Deployment URL</span>
              <span className={isDeploymentValid ? 'tag tag--accent' : 'tag'}>
                {isDeploymentValid ? 'Valid URL' : 'Required'}
              </span>
            </div>
            <input
              type="url"
              className="field__input"
              value={proof.deploymentUrl}
              onChange={(event) =>
                updateProofLinks({ deploymentUrl: event.target.value })
              }
              placeholder="https://placementsuite.vercel.app"
            />
            {proof.deploymentUrl.trim().length > 0 && !isDeploymentValid ? (
              <span className="field-error">
                Enter a valid http:// or https:// URL.
              </span>
            ) : (
              <span className="state-row__meta">
                Live production deployment URL for final verification.
              </span>
            )}
          </label>

          <label className="field">
            <div className="proof-field-head">
              <span className="field__label">08 · GitHub URL</span>
              <span className={isGithubValid ? 'tag tag--accent' : 'tag'}>
                {isGithubValid ? 'Valid URL' : 'Required'}
              </span>
            </div>
            <input
              type="url"
              className="field__input"
              value={proof.githubUrl}
              onChange={(event) =>
                updateProofLinks({ githubUrl: event.target.value })
              }
              placeholder="https://github.com/Razinshaz1/placementSuite"
            />
            {proof.githubUrl.trim().length > 0 && !isGithubValid ? (
              <span className="field-error">
                Enter a valid http:// or https:// repository URL.
              </span>
            ) : (
              <span className="state-row__meta">
                Source repository URL containing Steps 1–8.
              </span>
            )}
          </label>
        </div>
      </section>

      {/* Live Placement Score Summary */}
      <section className="panel" aria-labelledby="proof-score-heading">
        <div className="panel__header">
          <h2 id="proof-score-heading" className="section-heading">
            Live Placement Score: {readinessScore.total} / 100
          </h2>
          <Link to="/dashboard" className="inline-link">
            Open Dashboard
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
        <div className="meter meter--lg" aria-hidden="true" style={{ marginBottom: '16px' }}>
          <div
            className="meter__fill"
            style={{ width: `${Math.max(0, Math.min(100, readinessScore.total))}%` }}
          />
        </div>
        <div>
          {READINESS_WEIGHTS.map((meta) => {
            const raw = readinessScore.breakdown[meta.key];
            const contribution = computeContribution(raw, meta.weight);
            return (
              <div key={meta.key} className="state-row">
                <span className="state-row__title">
                  {meta.label}{' '}
                  <span className="state-row__meta">({meta.weightPercent})</span>
                </span>
                <span className="font-mono text-secondary" style={{ fontSize: '12px' }}>
                  {raw} / 100 · <span className="text-accent-strong">+{contribution.toFixed(1)} pts</span>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Storage Audit */}
      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Unified Storage Audit</h2>
          <span className="tag tag--accent">
            {hasOnlyUnifiedKey ? '1 Key Verified' : `${storageKeys.length} Key(s)`}
          </span>
        </div>
        <div className="flow-list">
          <div className="state-row">
            <span className="state-row__title">Storage Key</span>
            <span className="font-mono text-accent-strong" style={{ fontSize: '12px' }}>
              {storageKey}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Keys Detected in localStorage</span>
            <span className="font-mono text-secondary" style={{ fontSize: '12px' }}>
              {storageKeys.length > 0 ? storageKeys.join(', ') : 'none'}
            </span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Hydration Status</span>
            <span className="tag">{hydrationStatus}</span>
          </div>
          <div className="state-row">
            <span className="state-row__title">Last Activity (ISO)</span>
            <span className="font-mono text-secondary" style={{ fontSize: '12px' }}>
              {state.lastActivity}
            </span>
          </div>
        </div>
      </section>

      {/* All 8 Routes Audit */}
      <section className="panel">
        <div className="panel__header">
          <h2 className="section-heading">Registered Routes</h2>
          <span className="panel__label">{SUITE_ROUTES.length} Active Routes</span>
        </div>
        <table className="route-table">
          <thead>
            <tr>
              <th>Route</th>
              <th>Module / Page</th>
              <th>Group</th>
              <th>State Binding</th>
            </tr>
          </thead>
          <tbody>
            {SUITE_ROUTES.map((item) => (
              <tr key={item.path}>
                <td className="route-table__path">
                  <Link to={item.path} className="flow-link">
                    {item.path}
                  </Link>
                </td>
                <td>{item.title}</td>
                <td className="text-secondary" style={{ textTransform: 'capitalize' }}>
                  {item.group}
                </td>
                <td>
                  <span className="tag">Unified Context</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
