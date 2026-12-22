import type {
  ApplicationStage,
  JdAnalysis,
  PlacementSuiteState,
  ReadinessBreakdown,
  ReadinessScore,
  ResumeSkills,
  SkillConfidence,
} from '../types/suite';
import {
  crossCheckSkillsWithResume,
  extractSkillsByCategory,
} from './skillEngine';

export const STAGE_PROGRESS_POINTS: Record<ApplicationStage, number> = {
  Saved: 20,
  Applied: 45,
  'Interview Scheduled': 70,
  'Interview Completed': 85,
  Offer: 100,
  Rejected: 30,
};

export interface ReadinessWeightMeta {
  key: keyof ReadinessBreakdown;
  label: string;
  weight: number;
  weightPercent: string;
  rule: string;
}

export const READINESS_WEIGHTS: readonly ReadinessWeightMeta[] = [
  {
    key: 'jobMatchQuality',
    label: 'Job Match Quality',
    weight: 0.3,
    weightPercent: '30%',
    rule: 'Average match score of top 5 jobs in jobMatches',
  },
  {
    key: 'jdSkillAlignment',
    label: 'JD Skill Alignment',
    weight: 0.25,
    weightPercent: '25%',
    rule: 'Percentage of required skills from analyzed JDs matched in resume',
  },
  {
    key: 'resumeAtsScore',
    label: 'Resume ATS Score',
    weight: 0.25,
    weightPercent: '25%',
    rule: 'Current deterministic resumeData.atsScore (0–100)',
  },
  {
    key: 'applicationProgress',
    label: 'Application Progress',
    weight: 0.1,
    weightPercent: '10%',
    rule: 'Best pipeline stage reached across tracked applications',
  },
  {
    key: 'practiceCompletion',
    label: 'Practice Completion',
    weight: 0.1,
    weightPercent: '10%',
    rule: 'Checklist tasks done + skills marked know across jdAnalyses',
  },
] as const;

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, item) => acc + item, 0);
  return sum / values.length;
}

export function computeContribution(rawScore: number, weight: number): number {
  return Math.round(clampScore(rawScore) * weight * 10) / 10;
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

export function computeJdSkillAlignment(
  jdAnalyses: JdAnalysis[],
  resumeSkills: ResumeSkills,
): number {
  if (jdAnalyses.length === 0) return 0;

  let totalRequired = 0;
  let totalMatched = 0;

  for (const analysis of jdAnalyses) {
    const explicitSkills = [
      ...analysis.extractedSkills.core,
      ...analysis.extractedSkills.tools,
      ...analysis.extractedSkills.soft,
    ];
    const categorized = extractSkillsByCategory(
      analysis.jdText,
      explicitSkills,
    );
    const alignment = crossCheckSkillsWithResume(categorized, resumeSkills);
    totalRequired += alignment.allSkills.length;
    totalMatched += alignment.matched.length;
  }

  if (totalRequired === 0) return 0;
  return clampScore((totalMatched / totalRequired) * 100);
}

export function computeApplicationProgress(
  stages: ApplicationStage[],
): number {
  if (stages.length === 0) return 0;
  const best = Math.max(...stages.map((stage) => STAGE_PROGRESS_POINTS[stage]));
  return clampScore(best);
}

export function computePracticeCompletion(jdAnalyses: JdAnalysis[]): number {
  if (jdAnalyses.length === 0) return 0;

  let totalItems = 0;
  let completedItems = 0;

  for (const analysis of jdAnalyses) {
    totalItems += analysis.checklist.length;
    for (const task of analysis.checklist) {
      if (task.done) completedItems += 1;
    }

    const confidenceValues = Object.values(analysis.skillConfidenceMap);
    totalItems += confidenceValues.length;
    for (const confidence of confidenceValues) {
      if (confidence === 'know') completedItems += 1;
    }
  }

  if (totalItems === 0) return 0;
  return clampScore((completedItems / totalItems) * 100);
}

export function computeReadinessScore(
  state: Omit<PlacementSuiteState, 'readinessScore'>,
): ReadinessScore {
  // Top 5 jobs sorted descending by matchScore (0 if none)
  const topFiveMatchScores = [...state.jobMatches]
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 5)
    .map((job) => clampScore(job.matchScore));

  const jobMatchQuality = clampScore(average(topFiveMatchScores));
  const jdSkillAlignment = computeJdSkillAlignment(
    state.jdAnalyses,
    state.resumeData.skills,
  );
  const resumeAtsScore = clampScore(state.resumeData.atsScore);
  const applicationProgress = computeApplicationProgress(
    state.applications.map((app) => app.stage),
  );
  const practiceCompletion = computePracticeCompletion(state.jdAnalyses);

  const total = clampScore(
    jobMatchQuality * 0.3 +
      jdSkillAlignment * 0.25 +
      resumeAtsScore * 0.25 +
      applicationProgress * 0.1 +
      practiceCompletion * 0.1,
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
