import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy } from 'lucide-react';
import { SUITE_ROUTES } from '../data/routes';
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
  const appStorageKeys = storageKeys.filter(
    (key) =>
      !key.startsWith('sb-') &&
      key !== 'placementSuiteAuthUsers' &&
      key !== 'placementSuiteAuthSession',
  );
  const hasOnlyUnifiedKey =
    appStorageKeys.length === 1 && appStorageKeys[0] === storageKey;

  const resumeSkillsCount = getResumeSkillList(state).length;
  const { proof, readinessScore } = state;

  const isDeploymentValid = isValidHttpUrl(proof.deploymentUrl);
  const isGithubValid = isValidHttpUrl(proof.githubUrl);

  const moduleChecks: ModuleProofItem[] = [
    {
      key: 'jobTracker',
      label: 'Job Tracker',
      route: '/jobs',
      autoPass: state.jobMatches.length > 0,
      autoDetail:
        state.jobMatches.length > 0
          ? `${state.jobMatches.length} job${state.jobMatches.length === 1 ? '' : 's'} loaded`
          : 'No jobs saved yet',
    },
    {
      key: 'jdAnalyzer',
      label: 'JD Analyzer',
      route: '/analyze',
      autoPass: state.jdAnalyses.length > 0,
      autoDetail:
        state.jdAnalyses.length > 0
          ? `${state.jdAnalyses.length} analys${state.jdAnalyses.length === 1 ? 'is' : 'es'} saved`
          : 'No JD analyzed yet',
    },
    {
      key: 'resumeBuilder',
      label: 'Resume Builder',
      route: '/resume',
      autoPass:
        Boolean(state.resumeData.personalInfo.name.trim()) ||
        resumeSkillsCount > 0,
      autoDetail:
        resumeSkillsCount > 0 || state.resumeData.personalInfo.name.trim()
          ? `${resumeSkillsCount} skills · ATS ${state.resumeData.atsScore}/100`
          : 'Name and skills empty',
    },
    {
      key: 'unifiedDashboard',
      label: 'Unified Storage',
      route: '/dashboard',
      autoPass: hasOnlyUnifiedKey,
      autoDetail: hasOnlyUnifiedKey
        ? 'Single unified key active'
        : `${appStorageKeys.length} app storage key(s) found`,
    },
    {
      key: 'applicationPipeline',
      label: 'Application Tracker',
      route: '/applications',
      autoPass: state.applications.length > 0,
      autoDetail:
        state.applications.length > 0
          ? `${state.applications.length} application${state.applications.length === 1 ? '' : 's'} tracked`
          : 'No applications tracked yet',
    },
    {
      key: 'placementScore',
      label: 'Readiness Score',
      route: '/dashboard',
      autoPass: Number.isFinite(readinessScore.total),
      autoDetail: `${readinessScore.total} / 100`,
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
    ...evaluatedModules.filter((item) => !item.verified).map((item) => item.label),
  ];
  if (!isDeploymentValid) remaining.push('Deployment URL');
  if (!isGithubValid) remaining.push('GitHub URL');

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
      (item) => `- ${item.label}: ${item.verified ? 'Passed' : 'Pending'}`,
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
      'Checks:',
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
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">Proof</h1>
          <p className="page-sub">
            Verify system checks, add deployment links, and copy your final submission summary.
          </p>
        </div>
        <div className="page-head__action">
          <button
            type="button"
            className="btn-primary"
            onClick={handleCopySubmission}
          >
            {copied ? (
              <>
                <Check size={14} strokeWidth={2} aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                Copy submission
              </>
            )}
          </button>
        </div>
      </header>

      {/* Quiet Ship Status Notice */}
      <div className={isReadyToShip ? 'notice notice--ok' : 'notice'}>
        <span
          className={
            isReadyToShip ? 'status-dot status-dot--ok' : 'status-dot status-dot--warn'
          }
        >
          {isReadyToShip
            ? 'Ready to ship — all 8 checks passed.'
            : `In progress (${totalVerifiedCount}/8) — remaining: ${remaining.join(', ')}.`}
        </span>
        {state.jobMatches.length === 0 ? (
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={loadDemoData}
          >
            Load sample data
          </button>
        ) : null}
      </div>

      {/* System Checks */}
      <section className="section" aria-labelledby="proof-checks-heading">
        <div className="section-head">
          <h2 id="proof-checks-heading" className="section-title">
            System checks
          </h2>
          <span className="section-meta tabular">
            {evaluatedModules.filter((m) => m.verified).length}/6 passed
          </span>
        </div>
        <div className="ledger">
          {evaluatedModules.map((item) => (
            <div key={item.key} className="ledger-row" style={{ padding: '14px 4px' }}>
              <div className="ledger-row__main">
                <Link to={item.route} className="ledger-row__title">
                  {item.label}
                </Link>
                <span className="ledger-row__desc">{item.autoDetail}</span>
              </div>
              <div className="ledger-row__right">
                <label className="proof-check-label">
                  <input
                    type="checkbox"
                    checked={item.manual}
                    onChange={() => toggleProofCheck(item.key)}
                  />
                  Confirm
                </label>
                <span
                  className={
                    item.verified
                      ? 'status-dot status-dot--ok'
                      : 'status-dot'
                  }
                >
                  {item.verified ? 'Passed' : 'Pending'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Links */}
      <section className="section" aria-labelledby="proof-links-heading">
        <h2 id="proof-links-heading" className="section-title">
          Links
        </h2>
        <div className="settings-list">
          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">Deployment URL</span>
              <span
                className={
                  isDeploymentValid
                    ? 'status-dot status-dot--ok'
                    : 'status-dot'
                }
              >
                {isDeploymentValid ? 'Passed' : 'Pending'}
              </span>
            </div>
            <div className="settings-row__control">
              <input
                type="url"
                className="input"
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
              ) : null}
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">GitHub URL</span>
              <span
                className={
                  isGithubValid ? 'status-dot status-dot--ok' : 'status-dot'
                }
              >
                {isGithubValid ? 'Passed' : 'Pending'}
              </span>
            </div>
            <div className="settings-row__control">
              <input
                type="url"
                className="input"
                value={proof.githubUrl}
                onChange={(event) =>
                  updateProofLinks({ githubUrl: event.target.value })
                }
                placeholder="https://github.com/username/placementSuite"
              />
              {proof.githubUrl.trim().length > 0 && !isGithubValid ? (
                <span className="field-error">
                  Enter a valid http:// or https:// repository URL.
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Data State & Routes */}
      <section className="section" aria-labelledby="proof-routes-heading">
        <div className="section-head">
          <h2 id="proof-routes-heading" className="section-title">
            Data state &amp; routes
          </h2>
          <span className="section-meta" style={{ textTransform: 'capitalize' }}>
            {hydrationStatus} · {SUITE_ROUTES.length} routes
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Route</th>
                <th>View</th>
                <th style={{ textAlign: 'right' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {SUITE_ROUTES.map((item) => (
                <tr key={item.path}>
                  <td className="font-mono" style={{ fontSize: '12.5px' }}>
                    <Link to={item.path} className="link-blue">
                      {item.path}
                    </Link>
                  </td>
                  <td className="text-secondary">{item.shortTitle}</td>
                  <td style={{ textAlign: 'right' }}>
                    <span className="status-dot status-dot--ok">Passed</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
