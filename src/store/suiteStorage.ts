import { createDefaultState, STORAGE_KEY } from '../data/suiteDefaults';
import type {
  ApplicationRecord,
  ApplicationStage,
  ChecklistItem,
  DayPlanItem,
  EducationEntry,
  ExperienceEntry,
  ExperienceLevel,
  JdAnalysis,
  JdExtractedSkills,
  JobMatch,
  PlacementSuiteState,
  Preferences,
  ProjectEntry,
  ProofData,
  ResumeData,
  ResumeTemplate,
  RoundMappingItem,
  SkillConfidence,
  StorageHydrationStatus,
  UserProfile,
  WorkMode,
} from '../types/suite';
import { computeJdFinalScore, computeReadinessScore } from './suiteReadiness';

const WORK_MODES = new Set<WorkMode>(['Remote', 'Hybrid', 'Onsite', 'Any']);
const EXPERIENCE_LEVELS = new Set<ExperienceLevel>([
  'Fresher',
  '0–1 yrs',
  '1–3 yrs',
  '3+ yrs',
]);
const RESUME_TEMPLATES = new Set<ResumeTemplate>(['Classic', 'Modern', 'Minimal']);
const APPLICATION_STAGES = new Set<ApplicationStage>([
  'Saved',
  'Applied',
  'Interview Scheduled',
  'Interview Completed',
  'Offer',
  'Rejected',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function sanitizePreferences(raw: unknown, fallback: Preferences): Preferences {
  if (!isRecord(raw)) return fallback;
  const workMode = asString(raw.workMode) as WorkMode;
  const experienceLevel = asString(raw.experienceLevel) as ExperienceLevel;
  return {
    targetRoles: asStringArray(raw.targetRoles),
    preferredLocations: asStringArray(raw.preferredLocations),
    minSalary: asString(raw.minSalary, fallback.minSalary),
    experienceLevel: EXPERIENCE_LEVELS.has(experienceLevel)
      ? experienceLevel
      : fallback.experienceLevel,
    workMode: WORK_MODES.has(workMode) ? workMode : fallback.workMode,
  };
}

function sanitizeEducation(raw: unknown): EducationEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((entry, idx) => ({
    id: asString(entry.id, `edu-${idx}`),
    institution: asString(entry.institution),
    degree: asString(entry.degree),
    period: asString(entry.period),
    score: typeof entry.score === 'string' ? entry.score : undefined,
  }));
}

function sanitizeExperience(raw: unknown): ExperienceEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((entry, idx) => ({
    id: asString(entry.id, `exp-${idx}`),
    company: asString(entry.company),
    role: asString(entry.role),
    period: asString(entry.period),
    highlights: asStringArray(entry.highlights),
  }));
}

function sanitizeProjects(raw: unknown): ProjectEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((entry, idx) => ({
    id: asString(entry.id, `proj-${idx}`),
    name: asString(entry.name),
    techStack: asStringArray(entry.techStack),
    description: asString(entry.description),
    link: typeof entry.link === 'string' ? entry.link : undefined,
    liveUrl: typeof entry.liveUrl === 'string' ? entry.liveUrl : undefined,
  }));
}

function sanitizeResumeData(raw: unknown, fallback: ResumeData): ResumeData {
  if (!isRecord(raw)) return fallback;
  const info = isRecord(raw.personalInfo) ? raw.personalInfo : {};
  const skills = isRecord(raw.skills) ? raw.skills : {};
  const template = asString(raw.template) as ResumeTemplate;

  return {
    personalInfo: {
      name: asString(info.name),
      email: asString(info.email),
      phone: asString(info.phone),
      location: asString(info.location),
      github: asString(info.github),
      linkedin: asString(info.linkedin),
    },
    summary: asString(raw.summary),
    education: sanitizeEducation(raw.education),
    experience: sanitizeExperience(raw.experience),
    projects: sanitizeProjects(raw.projects),
    skills: {
      technical: asStringArray(skills.technical),
      soft: asStringArray(skills.soft),
      tools: asStringArray(skills.tools),
    },
    template: RESUME_TEMPLATES.has(template) ? template : fallback.template,
    themeColor: asString(raw.themeColor, fallback.themeColor),
    atsScore: Math.max(0, Math.min(100, Math.round(asNumber(raw.atsScore, 0)))),
  };
}

function sanitizeJobMatches(raw: unknown, appJobIds?: Set<string>): JobMatch[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((job, idx) => {
    const id = asString(job.id, `job-${idx}`);
    const status = asString(job.status, 'New');
    const saved =
      typeof job.saved === 'boolean'
        ? job.saved
        : status === 'Saved' || Boolean(appJobIds?.has(id));
    return {
      id,
      title: asString(job.title),
      company: asString(job.company),
      location: asString(job.location),
      matchScore: Math.max(0, Math.min(100, Math.round(asNumber(job.matchScore, 0)))),
      jdText: asString(job.jdText),
      skillsRequired: asStringArray(job.skillsRequired),
      postedAt: asString(job.postedAt),
      status,
      saved,
      source: typeof job.source === 'string' ? job.source : undefined,
      applyUrl: typeof job.applyUrl === 'string' ? job.applyUrl : undefined,
    };
  });
}

function sanitizeApplications(raw: unknown): ApplicationRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((app, idx) => {
    const stage = asString(app.stage) as ApplicationStage;
    return {
      id: asString(app.id, `app-${idx}`),
      jobId: asString(app.jobId),
      company: asString(app.company),
      role: asString(app.role),
      stage: APPLICATION_STAGES.has(stage) ? stage : 'Saved',
      updatedAt: asString(app.updatedAt),
      notes: asString(app.notes),
    };
  });
}

function sanitizeExtractedSkills(raw: unknown): JdExtractedSkills {
  if (!isRecord(raw)) return { core: [], tools: [], soft: [] };
  return {
    core: asStringArray(raw.core),
    tools: asStringArray(raw.tools),
    soft: asStringArray(raw.soft),
  };
}

function sanitizeRoundMapping(raw: unknown): RoundMappingItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item) => ({
    round: asString(item.round),
    focus: asString(item.focus),
    duration: asString(item.duration),
  }));
}

function sanitizeChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item, idx) => ({
    id: asString(item.id, `chk-${idx}`),
    task: asString(item.task),
    done: Boolean(item.done),
  }));
}

function sanitizePlan7Days(raw: unknown): DayPlanItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item, idx) => ({
    day: Math.max(1, Math.round(asNumber(item.day, idx + 1))),
    focus: asString(item.focus),
    tasks: asStringArray(item.tasks),
  }));
}

function sanitizeSkillConfidenceMap(raw: unknown): Record<string, SkillConfidence> {
  if (!isRecord(raw)) return {};
  const map: Record<string, SkillConfidence> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === 'know' || value === 'practice') {
      map[key] = value;
    }
  }
  return map;
}

function sanitizeJdAnalyses(raw: unknown): JdAnalysis[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item, idx) => {
    const baseScore = Math.max(0, Math.min(100, Math.round(asNumber(item.baseScore, 0))));
    const skillConfidenceMap = sanitizeSkillConfidenceMap(item.skillConfidenceMap);
    return {
      id: asString(item.id, `jda-${idx}`),
      jobId: asString(item.jobId),
      company: asString(item.company),
      role: asString(item.role),
      jdText: asString(item.jdText),
      extractedSkills: sanitizeExtractedSkills(item.extractedSkills),
      roundMapping: sanitizeRoundMapping(item.roundMapping),
      checklist: sanitizeChecklist(item.checklist),
      plan7Days: sanitizePlan7Days(item.plan7Days),
      questions: asStringArray(item.questions),
      baseScore,
      finalScore: computeJdFinalScore(baseScore, skillConfidenceMap),
      skillConfidenceMap,
      updatedAt: asString(item.updatedAt),
    };
  });
}

function sanitizeProofData(raw: unknown, fallback: ProofData): ProofData {
  if (!isRecord(raw)) return fallback;
  const checks = isRecord(raw.manualChecks) ? raw.manualChecks : {};
  return {
    deploymentUrl: asString(raw.deploymentUrl, fallback.deploymentUrl),
    githubUrl: asString(raw.githubUrl, fallback.githubUrl),
    manualChecks: {
      jobTracker: Boolean(checks.jobTracker),
      jdAnalyzer: Boolean(checks.jdAnalyzer),
      resumeBuilder: Boolean(checks.resumeBuilder),
      unifiedDashboard: Boolean(checks.unifiedDashboard),
      applicationPipeline: Boolean(checks.applicationPipeline),
      placementScore: Boolean(checks.placementScore),
    },
  };
}

function sanitizeProfile(raw: unknown, fallback: UserProfile): UserProfile {
  if (!isRecord(raw)) return fallback;
  return {
    displayName: asString(raw.displayName, fallback.displayName),
    headline: asString(raw.headline, fallback.headline),
    bio: asString(raw.bio, fallback.bio),
    avatarDataUrl: asString(raw.avatarDataUrl, fallback.avatarDataUrl),
  };
}

export function getUserStorageKey(userId: string): string {
  return `${STORAGE_KEY}:${userId}`;
}

export function sanitizeSuiteState(parsed: unknown): {
  state: PlacementSuiteState;
  status: StorageHydrationStatus;
} {
  const defaults = createDefaultState();

  if (!isRecord(parsed)) {
    return { state: defaults, status: 'recovered' };
  }

  const hasExpectedSlices =
    isRecord(parsed.preferences) &&
    isRecord(parsed.resumeData) &&
    Array.isArray(parsed.jobMatches) &&
    Array.isArray(parsed.applications) &&
    Array.isArray(parsed.jdAnalyses);

  const sanitizedApplications = sanitizeApplications(parsed.applications);
  const appJobIds = new Set(
    sanitizedApplications.map((app) => app.jobId).filter(Boolean),
  );

  const base: Omit<PlacementSuiteState, 'readinessScore'> = {
    profile: sanitizeProfile(parsed.profile, defaults.profile),
    preferences: sanitizePreferences(parsed.preferences, defaults.preferences),
    resumeData: sanitizeResumeData(parsed.resumeData, defaults.resumeData),
    jobMatches: sanitizeJobMatches(parsed.jobMatches, appJobIds),
    applications: sanitizedApplications,
    jdAnalyses: sanitizeJdAnalyses(parsed.jdAnalyses),
    dismissedNotificationIds: asStringArray(parsed.dismissedNotificationIds),
    proof: sanitizeProofData(parsed.proof, defaults.proof),
    lastActivity: asString(parsed.lastActivity, defaults.lastActivity),
  };

  return {
    state: {
      ...base,
      readinessScore: computeReadinessScore(base),
    },
    status: hasExpectedSlices ? 'hydrated' : 'recovered',
  };
}

export function hydrateSuiteState(userId?: string | null): {
  state: PlacementSuiteState;
  status: StorageHydrationStatus;
} {
  const defaults = createDefaultState();

  // Never expose any cached data when logged out.
  if (!userId) {
    return { state: defaults, status: 'default' };
  }

  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { state: defaults, status: 'default' };
    }

    const raw = window.localStorage.getItem(getUserStorageKey(userId));
    if (!raw) {
      return { state: defaults, status: 'default' };
    }

    const parsed: unknown = JSON.parse(raw);
    return sanitizeSuiteState(parsed);
  } catch {
    return { state: defaults, status: 'recovered' };
  }
}

export function persistSuiteState(
  state: PlacementSuiteState,
  userId?: string | null,
): void {
  if (!userId) return;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(getUserStorageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota or restricted-context errors cleanly.
  }
}

export function clearUserSuiteStorage(userId?: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (userId) {
        window.localStorage.removeItem(getUserStorageKey(userId));
      }
      // Also wipe any legacy unscoped key so previous-user data never leaks.
      window.localStorage.removeItem(STORAGE_KEY);
    }
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.clear();
    }
  } catch {
    // Ignore restricted-context errors cleanly.
  }
}

export function listLocalStorageKeys(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key !== null) keys.push(key);
    }
    return keys.sort();
  } catch {
    return [];
  }
}
