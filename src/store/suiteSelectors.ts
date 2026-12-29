import type {
  ApplicationStage,
  JdAnalysis,
  JobMatch,
  PlacementSuiteState,
} from '../types/suite';

export const APPLICATION_STAGE_ORDER: ApplicationStage[] = [
  'Saved',
  'Applied',
  'Interview Scheduled',
  'Interview Completed',
  'Offer',
  'Rejected',
];

export type WeakSkillReason = 'missing' | 'practice' | 'both';

export interface WeakSkillItem {
  skill: string;
  reason: WeakSkillReason;
  occurrences: number;
  roles: string[];
}

export interface NextActionRecommendation {
  message: string;
  ctaLabel: string;
  ctaPath: string;
  tag: string;
}

function normalizeSkill(value: string): string {
  return value.trim().toLowerCase();
}

export function getTopJobMatches(
  state: PlacementSuiteState,
  limit = 5,
): JobMatch[] {
  return [...state.jobMatches]
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);
}

export function getLatestJdAnalysis(
  state: PlacementSuiteState,
): JdAnalysis | null {
  if (state.jdAnalyses.length === 0) return null;
  const sorted = [...state.jdAnalyses].sort((a, b) => {
    const timeA = Date.parse(a.updatedAt) || 0;
    const timeB = Date.parse(b.updatedAt) || 0;
    return timeB - timeA;
  });
  return sorted[0];
}

export function getApplicationStageCounts(
  state: PlacementSuiteState,
): Record<ApplicationStage, number> {
  const counts: Record<ApplicationStage, number> = {
    Saved: 0,
    Applied: 0,
    'Interview Scheduled': 0,
    'Interview Completed': 0,
    Offer: 0,
    Rejected: 0,
  };

  for (const app of state.applications) {
    counts[app.stage] += 1;
  }

  return counts;
}

export function getResumeSkillList(state: PlacementSuiteState): string[] {
  const { technical, soft, tools } = state.resumeData.skills;
  return [...technical, ...soft, ...tools];
}

export function getResumeSkillSet(state: PlacementSuiteState): Set<string> {
  return new Set(getResumeSkillList(state).map(normalizeSkill).filter(Boolean));
}

export function hasResumeBasics(state: PlacementSuiteState): boolean {
  const hasName = state.resumeData.personalInfo.name.trim().length > 0;
  const hasSkills = getResumeSkillList(state).length > 0;
  return hasName && hasSkills;
}

export function getWeakSkills(
  state: PlacementSuiteState,
  limit = 8,
): WeakSkillItem[] {
  if (state.jdAnalyses.length === 0) return [];

  const resumeSkills = getResumeSkillSet(state);
  const tracker = new Map<
    string,
    {
      display: string;
      missing: boolean;
      practice: boolean;
      roles: Set<string>;
    }
  >();

  const register = (
    rawSkill: string,
    roleLabel: string,
    isPractice: boolean,
  ) => {
    const key = normalizeSkill(rawSkill);
    if (!key) return;
    const isMissing = !resumeSkills.has(key);
    if (!isMissing && !isPractice) return;

    const existing = tracker.get(key);
    if (existing) {
      existing.missing = existing.missing || isMissing;
      existing.practice = existing.practice || isPractice;
      existing.roles.add(roleLabel);
      return;
    }

    tracker.set(key, {
      display: rawSkill.trim(),
      missing: isMissing,
      practice: isPractice,
      roles: new Set([roleLabel]),
    });
  };

  for (const analysis of state.jdAnalyses) {
    const roleLabel = analysis.company || analysis.role;
    const confidenceEntries = Object.entries(analysis.skillConfidenceMap);
    const practiceSet = new Set(
      confidenceEntries
        .filter(([, level]) => level === 'practice')
        .map(([skill]) => normalizeSkill(skill)),
    );

    const requiredSkills = [
      ...analysis.extractedSkills.core,
      ...analysis.extractedSkills.tools,
      ...analysis.extractedSkills.soft,
    ];

    for (const skill of requiredSkills) {
      register(skill, roleLabel, practiceSet.has(normalizeSkill(skill)));
    }

    for (const [skill, level] of confidenceEntries) {
      if (level === 'practice') {
        register(skill, roleLabel, true);
      }
    }
  }

  const priority: Record<WeakSkillReason, number> = {
    both: 3,
    missing: 2,
    practice: 1,
  };

  return [...tracker.values()]
    .map((item): WeakSkillItem => {
      const reason: WeakSkillReason =
        item.missing && item.practice
          ? 'both'
          : item.missing
            ? 'missing'
            : 'practice';
      return {
        skill: item.display,
        reason,
        occurrences: item.roles.size,
        roles: [...item.roles],
      };
    })
    .sort((a, b) => {
      if (priority[b.reason] !== priority[a.reason]) {
        return priority[b.reason] - priority[a.reason];
      }
      if (b.occurrences !== a.occurrences) {
        return b.occurrences - a.occurrences;
      }
      return a.skill.localeCompare(b.skill);
    })
    .slice(0, limit);
}

export function getNextActionRecommendation(
  state: PlacementSuiteState,
): NextActionRecommendation {
  const latestAnalysis = getLatestJdAnalysis(state);
  const topJob = getTopJobMatches(state, 1)[0];
  const weakSkills = getWeakSkills(state, 1);

  if (!hasResumeBasics(state)) {
    return {
      message: 'Complete your resume basics to unlock ATS scoring.',
      ctaLabel: 'Complete Resume',
      ctaPath: '/resume',
      tag: 'Resume Setup',
    };
  }

  if (state.resumeData.atsScore < 70) {
    return {
      message: 'Raise your Resume ATS score above 70.',
      ctaLabel: 'Improve Resume',
      ctaPath: '/resume',
      tag: 'ATS Optimization',
    };
  }

  if (state.jdAnalyses.length === 0) {
    return {
      message: 'Analyze a top job match to identify skill gaps.',
      ctaLabel: 'Analyze a JD',
      ctaPath: topJob
        ? `/analyze?jobId=${encodeURIComponent(topJob.id)}`
        : '/analyze',
      tag: 'JD Analysis',
    };
  }

  if (weakSkills.length > 0) {
    return {
      message: 'Add or practice missing skills from your latest JD.',
      ctaLabel: 'Review Skill Gaps',
      ctaPath: latestAnalysis?.jobId
        ? `/analyze?jobId=${encodeURIComponent(latestAnalysis.jobId)}`
        : '/analyze',
      tag: 'Skill Alignment',
    };
  }

  return {
    message: 'Keep applying and move saved jobs through your pipeline.',
    ctaLabel: 'Open Applications',
    ctaPath: '/applications',
    tag: 'Pipeline Execution',
  };
}

export interface ActivityFeedItem {
  id: string;
  label: string;
  detail: string;
  timestamp: string;
  path: string;
}

export function getActivityFeed(
  state: PlacementSuiteState,
  limit = 6,
): ActivityFeedItem[] {
  const items: ActivityFeedItem[] = [];

  for (const app of state.applications) {
    items.push({
      id: `act-app-${app.id}`,
      label: app.stage === 'Saved' ? 'Saved job' : `Moved to ${app.stage}`,
      detail: `${app.role} · ${app.company}`,
      timestamp: app.updatedAt,
      path: '/applications',
    });
  }

  for (const analysis of state.jdAnalyses) {
    items.push({
      id: `act-jd-${analysis.id}`,
      label: 'Analyzed JD',
      detail: `${analysis.role} · ${analysis.company} (${analysis.finalScore}/100)`,
      timestamp: analysis.updatedAt,
      path: analysis.jobId
        ? `/analyze?jobId=${encodeURIComponent(analysis.jobId)}`
        : '/analyze',
    });
  }

  for (const job of state.jobMatches.slice(0, 6)) {
    if (job.saved) continue;
    items.push({
      id: `act-job-${job.id}`,
      label: 'Matched role',
      detail: `${job.title} · ${job.company} (${job.matchScore}%)`,
      timestamp: job.postedAt,
      path: '/jobs',
    });
  }

  if (state.resumeData.personalInfo.name.trim()) {
    items.push({
      id: 'act-resume',
      label: 'Resume updated',
      detail: `${state.resumeData.template} template · ATS ${state.resumeData.atsScore}/100`,
      timestamp: state.lastActivity,
      path: '/resume',
    });
  }

  return items
    .sort((a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0))
    .slice(0, limit);
}

export function getReadinessTrend(state: PlacementSuiteState): Array<{
  label: string;
  score: number;
  activity: number;
}> {
  const now = new Date();
  const buckets: Array<{ key: string; label: string; activity: number }> = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    buckets.push({ key, label, activity: 0 });
  }

  const bump = (iso: string) => {
    const key = iso.slice(0, 10);
    const bucket = buckets.find((b) => b.key === key);
    if (bucket) bucket.activity += 1;
  };

  for (const job of state.jobMatches) bump(job.postedAt);
  for (const app of state.applications) bump(app.updatedAt);
  for (const analysis of state.jdAnalyses) bump(analysis.updatedAt);

  const currentTotal = state.readinessScore.total;
  const totalEvents = buckets.reduce((acc, b) => acc + b.activity, 0);

  if (currentTotal === 0) {
    return buckets.map((b) => ({ label: b.label, score: 0, activity: b.activity }));
  }

  const startFloor = Math.max(8, Math.round(currentTotal * 0.55));
  let cumulative = 0;

  return buckets.map((bucket, idx) => {
    cumulative += bucket.activity;
    const progress =
      totalEvents > 0
        ? cumulative / totalEvents
        : idx / Math.max(1, buckets.length - 1);
    const score =
      idx === buckets.length - 1
        ? currentTotal
        : Math.round(startFloor + (currentTotal - startFloor) * progress);
    return {
      label: bucket.label,
      score: Math.max(0, Math.min(100, score)),
      activity: bucket.activity,
    };
  });
}

export interface RecommendedActionItem {
  id: string;
  label: string;
  done: boolean;
  path: string;
}

export function getRecommendedActions(
  state: PlacementSuiteState,
): RecommendedActionItem[] {
  const savedJobs = state.jobMatches.filter((j) => j.saved);
  const analyzedIds = new Set(state.jdAnalyses.map((a) => a.jobId));
  const unanalyzedSaved = savedJobs.find((j) => !analyzedIds.has(j.id));
  const appliedCount = state.applications.filter(
    (app) => app.stage === 'Applied',
  ).length;

  const actions: RecommendedActionItem[] = [
    {
      id: 'rec-resume',
      label:
        state.resumeData.atsScore >= 70
          ? 'Keep resume skills aligned (ATS 70+)'
          : 'Upload or update resume to reach ATS 70+',
      done: state.resumeData.atsScore >= 70,
      path: '/resume',
    },
    {
      id: 'rec-analyze',
      label: unanalyzedSaved
        ? `Analyze saved job: ${unanalyzedSaved.company}`
        : savedJobs.length === 0
          ? 'Bookmark a job in Job Intelligence'
          : 'Review analyzed JD skill gaps',
      done: savedJobs.length > 0 && !unanalyzedSaved,
      path: unanalyzedSaved
        ? `/analyze?jobId=${encodeURIComponent(unanalyzedSaved.id)}`
        : savedJobs.length === 0
          ? '/jobs'
          : '/analyze',
    },
    {
      id: 'rec-followup',
      label:
        appliedCount > 0
          ? `Follow up on ${appliedCount} applied role${appliedCount === 1 ? '' : 's'}`
          : 'Move a saved role to Applied',
      done: state.applications.some(
        (app) =>
          app.stage === 'Interview Scheduled' ||
          app.stage === 'Interview Completed' ||
          app.stage === 'Offer',
      ),
      path: '/applications',
    },
  ];

  return actions;
}
