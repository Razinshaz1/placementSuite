export type RouteGroup = 'overview' | 'pipeline' | 'system';

export interface PlannedCapability {
  title: string;
  description: string;
}

export interface SuiteRoute {
  path: string;
  title: string;
  shortTitle: string;
  group: RouteGroup;
  stepNumber?: string;
  eyebrow: string;
  summary: string;
  pillar?: string;
  placeholderNote?: string;
  upstream?: { label: string; path: string };
  downstream?: { label: string; path: string };
  plannedCapabilities?: PlannedCapability[];
}

export const SUITE_ROUTES: SuiteRoute[] = [
  {
    path: '/',
    title: 'Overview',
    shortTitle: 'Overview',
    group: 'overview',
    eyebrow: 'Master Shell · Step 1',
    summary:
      'A unified placement operating system connecting Job Notification Tracker, Placement Readiness Platform, and AI Resume Builder into one linear pipeline.',
  },
  {
    path: '/jobs',
    title: 'Job Intelligence Engine',
    shortTitle: 'Job Intelligence',
    group: 'pipeline',
    stepNumber: '01',
    eyebrow: 'Module 01 · /jobs',
    pillar: 'Job Notification Tracker',
    summary:
      'Discover, normalize, filter, and prioritize relevant job opportunities before sending shortlisted roles into deeper analysis.',
    placeholderNote:
      'Job ingestion feeds, match-scoring filters, deduplication rules, and saved-role queues will be implemented in this module.',
    upstream: { label: 'Target role defaults in Settings', path: '/settings' },
    downstream: { label: 'JD Analyzer + Round Mapping', path: '/analyze' },
    plannedCapabilities: [
      {
        title: 'Unified Job Feed',
        description:
          'Collect and structure openings across sources into a single searchable, noise-free list.',
      },
      {
        title: 'Preference-Based Match Scoring',
        description:
          'Rank listings against target roles, location, experience band, and compensation criteria.',
      },
      {
        title: 'Shortlist Handoff',
        description:
          'Promote high-fit roles directly into the JD Analyzer without copying job descriptions manually.',
      },
    ],
  },
  {
    path: '/analyze',
    title: 'JD Analyzer + Round Mapping',
    shortTitle: 'JD Analyzer',
    group: 'pipeline',
    stepNumber: '02',
    eyebrow: 'Module 02 · /analyze',
    pillar: 'Placement Readiness Platform',
    summary:
      'Parse job descriptions to extract required competencies, surface skill gaps, and map the expected interview round sequence.',
    placeholderNote:
      'JD text parsing, skill-matrix extraction, company round templates, and readiness gap checklists will live here.',
    upstream: { label: 'Job Intelligence Engine', path: '/jobs' },
    downstream: { label: 'Resume Builder + ATS Scoring', path: '/resume' },
    plannedCapabilities: [
      {
        title: 'Structured JD Extraction',
        description:
          'Break raw job descriptions into core skills, tools, responsibilities, and screening keywords.',
      },
      {
        title: 'Interview Round Mapping',
        description:
          'Outline expected stages—online assessment, technical, system design, and behavioral rounds—for each role.',
      },
      {
        title: 'Gap-to-Action Checklist',
        description:
          'Highlight missing competencies and feed priority keywords forward to resume tailoring.',
      },
    ],
  },
  {
    path: '/resume',
    title: 'Resume Builder + ATS Scoring',
    shortTitle: 'Resume Builder',
    group: 'pipeline',
    stepNumber: '03',
    eyebrow: 'Module 03 · /resume',
    pillar: 'AI Resume Builder',
    summary:
      'Draft and tailor role-specific resumes against analyzed job descriptions with transparent, deterministic ATS scoring.',
    placeholderNote:
      'Structured resume editing, version snapshots per role, ATS compatibility checks, and clean print export will be built here.',
    upstream: { label: 'JD Analyzer + Round Mapping', path: '/analyze' },
    downstream: { label: 'Application Tracker', path: '/applications' },
    plannedCapabilities: [
      {
        title: 'Structured Section Editor',
        description:
          'Maintain clean, single-source experience, project, education, and skill blocks tailored per role.',
      },
      {
        title: 'Deterministic ATS Scoring',
        description:
          'Measure keyword coverage, formatting hygiene, and section completeness against the target JD.',
      },
      {
        title: 'Print-Ready Export',
        description:
          'Generate calm, ATS-friendly PDF resumes tied to each application record.',
      },
    ],
  },
  {
    path: '/applications',
    title: 'Application Tracker',
    shortTitle: 'Application Tracker',
    group: 'pipeline',
    stepNumber: '04',
    eyebrow: 'Module 04 · /applications',
    pillar: 'Unified Pipeline Operations',
    summary:
      'Track every submitted application, attached resume version, round status, deadline, and follow-up note in one ledger.',
    placeholderNote:
      'Pipeline stages, status transitions, follow-up reminders, and round outcome logs will be wired into this view.',
    upstream: { label: 'Resume Builder + ATS Scoring', path: '/resume' },
    downstream: { label: 'Central Readiness Score', path: '/dashboard' },
    plannedCapabilities: [
      {
        title: 'Stage Ledger',
        description:
          'Monitor roles across Saved, Applied, Assessment, Interviewing, Offer, and Closed states.',
      },
      {
        title: 'Linked Artifacts',
        description:
          'Keep each application bound to its source JD analysis and exact resume version sent.',
      },
      {
        title: 'Follow-Up Cadence',
        description:
          'Record submission dates, recruiter touchpoints, and upcoming round deadlines calmly.',
      },
    ],
  },
  {
    path: '/dashboard',
    title: 'Central Readiness Score',
    shortTitle: 'Readiness Score',
    group: 'pipeline',
    stepNumber: '05',
    eyebrow: 'Module 05 · /dashboard',
    pillar: 'Cross-Module Intelligence',
    summary:
      'Synthesize signals from job matching, JD preparation, ATS alignment, and application execution into one composite readiness view.',
    placeholderNote:
      'Composite scoring formulas, trend tracking, bottleneck callouts, and next-best-action summaries will be implemented here.',
    upstream: { label: 'All upstream pipeline modules (01–04)', path: '/applications' },
    downstream: { label: 'Proof & Verification', path: '/proof' },
    plannedCapabilities: [
      {
        title: 'Composite Readiness Index',
        description:
          'Combine weighted signals across Job Fit, Prep Coverage, Resume ATS Score, and Pipeline Momentum.',
      },
      {
        title: 'Weakest-Link Diagnostics',
        description:
          'Identify which stage in the placement pipeline currently limits interview conversion.',
      },
      {
        title: 'Calm Weekly Snapshot',
        description:
          'Surface clear, distraction-free priorities for the current preparation cycle.',
      },
    ],
  },
  {
    path: '/settings',
    title: 'Settings',
    shortTitle: 'Settings',
    group: 'system',
    eyebrow: 'System Configuration · /settings',
    summary:
      'Shared preferences, target role definitions, scoring weights, and design system baseline governing every module in the suite.',
  },
  {
    path: '/proof',
    title: 'Proof & Verification',
    shortTitle: 'Proof',
    group: 'system',
    eyebrow: 'System Verification · /proof',
    summary:
      'Audit trail of registered shell routes, build milestones, and future deployment verification artifacts.',
  },
];

export const PIPELINE_ROUTES = SUITE_ROUTES.filter((r) => r.group === 'pipeline');
export const SYSTEM_ROUTES = SUITE_ROUTES.filter(
  (r) => r.group === 'system' && r.path !== '/proof',
);
export const OVERVIEW_ROUTE = SUITE_ROUTES[0];

export function getRouteByPath(pathname: string): SuiteRoute {
  return SUITE_ROUTES.find((r) => r.path === pathname) ?? OVERVIEW_ROUTE;
}

export function getPipelineNeighbors(pathname: string): {
  prev?: SuiteRoute;
  next?: SuiteRoute;
} {
  const idx = PIPELINE_ROUTES.findIndex((r) => r.path === pathname);
  if (idx === -1) return {};
  return {
    prev: idx > 0 ? PIPELINE_ROUTES[idx - 1] : OVERVIEW_ROUTE,
    next: idx < PIPELINE_ROUTES.length - 1 ? PIPELINE_ROUTES[idx + 1] : undefined,
  };
}
