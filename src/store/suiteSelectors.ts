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
