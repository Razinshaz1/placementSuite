import type {
  ApplicationStage,
  JdAnalysis,
  PlacementSuiteState,
  ReadinessScore,
  SkillConfidence,
} from '../types/suite';

const STAGE_PROGRESS_POINTS: Record<ApplicationStage, number> = {
  Saved: 20,
  Applied: 45,
  'Interview Scheduled': 70,
  'Interview Completed': 85,
  Offer: 100,
  Rejected: 35,
};

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, item) => acc + item, 0);
  return sum / values.length;
}

export function computeJdFinalScore(
  baseScore: number,
  skillConfidenceMap: Record<string, SkillConfidence>,
): number {
  const entries = Object.values(skillConfidenceMap);
  if (entries.length === 0) return clampScore(baseScore);
  const delta = entries.reduce((acc, confidence) => {
    if (confidence === 'know') return acc + 2;
    return acc - 2;
  }, 0);
  return clampScore(baseScore + delta);
}

export function computePracticeCompletion(jdAnalyses: JdAnalysis[]): number {
  let totalSkills = 0;
  let knownSkills = 0;

  for (const analysis of jdAnalyses) {
    const entries = Object.values(analysis.skillConfidenceMap);
    totalSkills += entries.length;
    for (const confidence of entries) {
      if (confidence === 'know') knownSkills += 1;
    }
  }

  if (totalSkills === 0) return 0;
  return clampScore((knownSkills / totalSkills) * 100);
}

export function computeReadinessScore(
  state: Omit<PlacementSuiteState, 'readinessScore'>,
): ReadinessScore {
  const jobMatchQuality = clampScore(
    average(state.jobMatches.map((job) => job.matchScore)),
  );
  const jdSkillAlignment = clampScore(
    average(state.jdAnalyses.map((analysis) => analysis.finalScore)),
  );
  const resumeAtsScore = clampScore(state.resumeData.atsScore);
  const applicationProgress = clampScore(
    average(state.applications.map((app) => STAGE_PROGRESS_POINTS[app.stage])),
  );
  const practiceCompletion = computePracticeCompletion(state.jdAnalyses);

  const total = clampScore(
    jobMatchQuality * 0.15 +
      jdSkillAlignment * 0.25 +
      resumeAtsScore * 0.25 +
      applicationProgress * 0.2 +
      practiceCompletion * 0.15,
  );

  return {
    total,
    breakdown: {
      jobMatchQuality,
      jdSkillAlignment,
      resumeAtsScore,
      applicationProgress,
      practiceCompletion,
    },
  };
}
