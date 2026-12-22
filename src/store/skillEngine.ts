import type {
  AddJdAnalysisInput,
  ChecklistItem,
  DayPlanItem,
  JobMatch,
  Preferences,
  ResumeData,
  ResumeSkills,
  RoundMappingItem,
  SkillConfidence,
} from '../types/suite';

export type SkillCategory =
  | 'coreCS'
  | 'languages'
  | 'web'
  | 'data'
  | 'cloud'
  | 'testing'
  | 'other';

export type ResumeSkillBucket = keyof ResumeSkills;

export const SKILL_CATEGORY_ORDER: SkillCategory[] = [
  'coreCS',
  'languages',
  'web',
  'data',
  'cloud',
  'testing',
  'other',
];

export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  coreCS: 'Core CS',
  languages: 'Languages',
  web: 'Web & APIs',
  data: 'Data & Storage',
  cloud: 'Cloud & Tooling',
  testing: 'Testing & QA',
  other: 'Other & Soft',
};

export type CategorizedSkills = Record<SkillCategory, string[]>;

interface SkillCatalogEntry {
  canonical: string;
  category: SkillCategory;
  bucket: ResumeSkillBucket;
  aliases?: string[];
}

const SKILL_CATALOG: SkillCatalogEntry[] = [
  // Core CS
  { canonical: 'DSA', category: 'coreCS', bucket: 'technical', aliases: ['data structures and algorithms', 'data structures', 'algorithms'] },
  { canonical: 'System Design', category: 'coreCS', bucket: 'technical', aliases: ['system architecture', 'distributed systems'] },
  { canonical: 'OOP', category: 'coreCS', bucket: 'technical', aliases: ['object-oriented programming', 'object oriented'] },
  { canonical: 'Operating Systems', category: 'coreCS', bucket: 'technical', aliases: ['os fundamentals'] },
  { canonical: 'DBMS', category: 'coreCS', bucket: 'technical', aliases: ['database management'] },
  { canonical: 'Computer Networks', category: 'coreCS', bucket: 'technical', aliases: ['networking', 'http/tcp'] },

  // Languages
  { canonical: 'TypeScript', category: 'languages', bucket: 'technical' },
  { canonical: 'JavaScript', category: 'languages', bucket: 'technical', aliases: ['es6', 'es2023'] },
  { canonical: 'Python', category: 'languages', bucket: 'technical' },
  { canonical: 'Java', category: 'languages', bucket: 'technical' },
  { canonical: 'C++', category: 'languages', bucket: 'technical', aliases: ['cpp'] },
  { canonical: 'C#', category: 'languages', bucket: 'technical', aliases: ['csharp'] },
  { canonical: 'Go', category: 'languages', bucket: 'technical', aliases: ['golang'] },
  { canonical: 'Rust', category: 'languages', bucket: 'technical' },
  { canonical: 'SQL', category: 'languages', bucket: 'technical' },
  { canonical: 'HTML/CSS', category: 'languages', bucket: 'technical', aliases: ['html', 'css'] },

  // Web & APIs
  { canonical: 'React', category: 'web', bucket: 'technical', aliases: ['reactjs', 'react.js'] },
  { canonical: 'Next.js', category: 'web', bucket: 'technical', aliases: ['nextjs'] },
  { canonical: 'Vue', category: 'web', bucket: 'technical', aliases: ['vue.js', 'vuejs'] },
  { canonical: 'Angular', category: 'web', bucket: 'technical' },
  { canonical: 'Node.js', category: 'web', bucket: 'technical', aliases: ['nodejs'] },
  { canonical: 'Express', category: 'web', bucket: 'technical', aliases: ['express.js'] },
  { canonical: 'REST APIs', category: 'web', bucket: 'technical', aliases: ['rest api', 'restful', 'api design'] },
  { canonical: 'GraphQL', category: 'web', bucket: 'technical' },
  { canonical: 'Redux', category: 'web', bucket: 'technical' },
  { canonical: 'Tailwind CSS', category: 'web', bucket: 'technical', aliases: ['tailwind'] },
  { canonical: 'Vite', category: 'web', bucket: 'tools' },
  { canonical: 'Accessibility', category: 'web', bucket: 'technical', aliases: ['a11y', 'wcag'] },
  { canonical: 'WebSockets', category: 'web', bucket: 'technical', aliases: ['websocket'] },

  // Data & Storage
  { canonical: 'PostgreSQL', category: 'data', bucket: 'technical', aliases: ['postgres'] },
  { canonical: 'MySQL', category: 'data', bucket: 'technical' },
  { canonical: 'MongoDB', category: 'data', bucket: 'technical', aliases: ['mongo'] },
  { canonical: 'Redis', category: 'data', bucket: 'technical' },
  { canonical: 'Elasticsearch', category: 'data', bucket: 'technical' },
  { canonical: 'Kafka', category: 'data', bucket: 'technical' },
  { canonical: 'SQLite', category: 'data', bucket: 'technical' },
  { canonical: 'Indexing', category: 'data', bucket: 'technical', aliases: ['query optimization'] },

  // Cloud & Tooling
  { canonical: 'AWS', category: 'cloud', bucket: 'tools', aliases: ['amazon web services'] },
  { canonical: 'GCP', category: 'cloud', bucket: 'tools', aliases: ['google cloud'] },
  { canonical: 'Azure', category: 'cloud', bucket: 'tools' },
  { canonical: 'Docker', category: 'cloud', bucket: 'tools' },
  { canonical: 'Kubernetes', category: 'cloud', bucket: 'tools', aliases: ['k8s'] },
  { canonical: 'CI/CD', category: 'cloud', bucket: 'tools', aliases: ['github actions', 'continuous integration'] },
  { canonical: 'Linux', category: 'cloud', bucket: 'tools' },
  { canonical: 'Git', category: 'cloud', bucket: 'tools', aliases: ['github'] },
  { canonical: 'Postman', category: 'cloud', bucket: 'tools' },
  { canonical: 'Terraform', category: 'cloud', bucket: 'tools' },

  // Testing & QA
  { canonical: 'Testing', category: 'testing', bucket: 'tools', aliases: ['automated testing', 'unit testing', 'ci tests'] },
  { canonical: 'Integration Testing', category: 'testing', bucket: 'tools', aliases: ['integration tests'] },
  { canonical: 'Jest', category: 'testing', bucket: 'tools' },
  { canonical: 'Vitest', category: 'testing', bucket: 'tools' },
  { canonical: 'Playwright', category: 'testing', bucket: 'tools' },
  { canonical: 'Cypress', category: 'testing', bucket: 'tools' },
  { canonical: 'TDD', category: 'testing', bucket: 'technical' },

  // Other & Soft
  { canonical: 'Performance', category: 'other', bucket: 'technical', aliases: ['performance optimization', 'latency'] },
  { canonical: 'UX Architecture', category: 'other', bucket: 'technical', aliases: ['component contracts', 'responsive'] },
  { canonical: 'Observability', category: 'other', bucket: 'technical', aliases: ['structured logging', 'monitoring'] },
  { canonical: 'Local-First Storage', category: 'other', bucket: 'technical', aliases: ['local-first'] },
  { canonical: 'Ownership', category: 'other', bucket: 'soft' },
  { canonical: 'Cross-functional Collaboration', category: 'other', bucket: 'soft', aliases: ['collaborate', 'collaboration'] },
  { canonical: 'Structured Communication', category: 'other', bucket: 'soft', aliases: ['communication'] },
  { canonical: 'Problem Decomposition', category: 'other', bucket: 'soft', aliases: ['problem solving'] },
];

const CATALOG_BY_LOWER = new Map<string, SkillCatalogEntry>();
for (const entry of SKILL_CATALOG) {
  CATALOG_BY_LOWER.set(entry.canonical.toLowerCase(), entry);
  if (entry.aliases) {
    for (const alias of entry.aliases) {
      CATALOG_BY_LOWER.set(alias.toLowerCase(), entry);
    }
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textContainsTerm(lowerText: string, term: string): boolean {
  const escaped = escapeRegExp(term.toLowerCase());
  const pattern = new RegExp(`(^|[^a-z0-9+])${escaped}([^a-z0-9+#]|$)`, 'i');
  return pattern.test(lowerText);
}

export function createEmptyCategorizedSkills(): CategorizedSkills {
  return {
    coreCS: [],
    languages: [],
    web: [],
    data: [],
    cloud: [],
    testing: [],
    other: [],
  };
}

export function getSkillMetadata(skill: string): {
  category: SkillCategory;
  bucket: ResumeSkillBucket;
} {
  const entry = CATALOG_BY_LOWER.get(skill.trim().toLowerCase());
  if (entry) {
    return { category: entry.category, bucket: entry.bucket };
  }
  return { category: 'other', bucket: 'technical' };
}

export function extractSkillsByCategory(
  jdText: string,
  explicitSkills: string[] = [],
): CategorizedSkills {
  const result = createEmptyCategorizedSkills();
  const seen = new Set<string>();
  const lowerText = jdText.toLowerCase();

  const push = (skill: string, category: SkillCategory) => {
    const trimmed = skill.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) return;
    seen.add(key);
    result[category].push(trimmed);
  };

  for (const entry of SKILL_CATALOG) {
    const terms = [entry.canonical, ...(entry.aliases ?? [])];
    if (terms.some((term) => textContainsTerm(lowerText, term))) {
      push(entry.canonical, entry.category);
    }
  }

  for (const rawSkill of explicitSkills) {
    const trimmed = rawSkill.trim();
    if (!trimmed) continue;
    const entry = CATALOG_BY_LOWER.get(trimmed.toLowerCase());
    if (entry) {
      push(entry.canonical, entry.category);
    } else {
      push(trimmed, 'other');
    }
  }

  return result;
}

export function flattenCategorizedSkills(categorized: CategorizedSkills): string[] {
  const out: string[] = [];
  for (const category of SKILL_CATEGORY_ORDER) {
    out.push(...categorized[category]);
  }
  return out;
}

export interface MatchedSkillItem {
  skill: string;
  category: SkillCategory;
}

export interface MissingSkillItem {
  skill: string;
  category: SkillCategory;
  targetBucket: ResumeSkillBucket;
  suggestion: string;
}

export interface SkillAlignmentReport {
  categorized: CategorizedSkills;
  allSkills: string[];
  matched: MatchedSkillItem[];
  missing: MissingSkillItem[];
  matchRatio: number;
}

export function getResumeEditSuggestion(
  skill: string,
  bucket: ResumeSkillBucket,
): string {
  if (bucket === 'tools') {
    return `Highlight a project or CI workflow using ${skill}, and add it to Tools.`;
  }
  if (bucket === 'soft') {
    return `Demonstrate '${skill}' inside an experience bullet and add it to Soft Skills.`;
  }
  return `Add '${skill}' to Technical Skills and cite one measurable outcome using it.`;
}

function buildResumeSkillSet(skills: ResumeSkills): Set<string> {
  return new Set(
    [...skills.technical, ...skills.soft, ...skills.tools]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function crossCheckSkillsWithResume(
  categorized: CategorizedSkills,
  resumeSkills: ResumeSkills,
): SkillAlignmentReport {
  const resumeSet = buildResumeSkillSet(resumeSkills);
  const matched: MatchedSkillItem[] = [];
  const missing: MissingSkillItem[] = [];

  for (const category of SKILL_CATEGORY_ORDER) {
    for (const skill of categorized[category]) {
      const key = skill.trim().toLowerCase();
      if (resumeSet.has(key)) {
        matched.push({ skill, category });
      } else {
        const meta = getSkillMetadata(skill);
        const targetBucket = meta.bucket;
        missing.push({
          skill,
          category,
          targetBucket,
          suggestion: getResumeEditSuggestion(skill, targetBucket),
        });
      }
    }
  }

  const total = matched.length + missing.length;
  const matchRatio = total === 0 ? 0 : matched.length / total;

  return {
    categorized,
    allSkills: [...matched.map((m) => m.skill), ...missing.map((m) => m.skill)],
    matched,
    missing,
    matchRatio,
  };
}

/**
 * Deterministic ATS Score (0–100) — no randomness.
 * Max breakdown:
 *   Personal info (4 fields x 2.5) = 10
 *   Links (github + linkedin x 2)  = 4
 *   Summary (>=60 chars: 12)       = 12
 *   Education (>=1)                = 10
 *   Experience (>=1: 8, >=2 hl: 4) = 12
 *   Projects (>=1: 6, >=2 proj: 4) = 10
 *   Technical skills (2 ea, max 24)= 24
 *   Tools skills (2 ea, max 12)    = 12
 *   Soft skills (2 ea, max 6)      = 6
 *   Total max                      = 100
 */
export function computeDeterministicAtsScore(resumeData: ResumeData): number {
  let score = 0;
  const { personalInfo, summary, education, experience, projects, skills } =
    resumeData;

  const basicFields = [
    personalInfo.name,
    personalInfo.email,
    personalInfo.phone,
    personalInfo.location,
  ];
  score += basicFields.filter((f) => f.trim().length > 0).length * 2.5;

  if (personalInfo.github.trim().length > 0) score += 2;
  if (personalInfo.linkedin.trim().length > 0) score += 2;

  const summaryLen = summary.trim().length;
  if (summaryLen >= 60) score += 12;
  else if (summaryLen >= 20) score += 6;

  if (education.length >= 1) score += 10;

  if (experience.length >= 1) {
    score += 8;
    const totalHighlights = experience.reduce(
      (acc, entry) => acc + entry.highlights.length,
      0,
    );
    if (totalHighlights >= 2) score += 4;
  }

  if (projects.length >= 1) {
    score += 6;
    if (projects.length >= 2) score += 4;
  }

  score += Math.min(24, skills.technical.length * 2);
  score += Math.min(12, skills.tools.length * 2);
  score += Math.min(6, skills.soft.length * 2);

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function computeJobMatchScore(
  skillsRequired: string[],
  resumeSkills: ResumeSkills,
): number {
  if (skillsRequired.length === 0) return 50;
  const resumeSet = buildResumeSkillSet(resumeSkills);
  const matched = skillsRequired.filter((s) =>
    resumeSet.has(s.trim().toLowerCase()),
  ).length;
  return Math.max(25, Math.min(100, Math.round((matched / skillsRequired.length) * 100)));
}

export function computePreferenceAdjustedJobScore(
  job: Pick<JobMatch, 'title' | 'location' | 'jdText' | 'skillsRequired'>,
  resumeSkills: ResumeSkills,
  preferences: Pick<Preferences, 'targetRoles' | 'preferredLocations' | 'workMode'>,
): number {
  const skillScore = computeJobMatchScore(job.skillsRequired, resumeSkills);
  const titleLower = job.title.toLowerCase();
  const locationLower = job.location.toLowerCase();

  let roleBonus = 0;
  if (preferences.targetRoles.length > 0) {
    const matchedRole = preferences.targetRoles.some((role) => {
      const clean = role.trim().toLowerCase();
      if (!clean) return false;
      if (titleLower.includes(clean)) return true;
      const tokens = clean
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !['the', 'and', 'for'].includes(t));
      return tokens.length > 0 && tokens.some((token) => titleLower.includes(token));
    });
    roleBonus = matchedRole ? 10 : -8;
  }

  let locationBonus = 0;
  if (preferences.preferredLocations.length > 0) {
    const matchedLoc = preferences.preferredLocations.some((loc) => {
      const clean = loc.trim().toLowerCase();
      return clean.length > 0 && locationLower.includes(clean);
    });
    locationBonus = matchedLoc ? 6 : -4;
  }

  let modeBonus = 0;
  if (preferences.workMode !== 'Any') {
    const modeLower = preferences.workMode.toLowerCase();
    modeBonus = locationLower.includes(modeLower) ? 4 : -4;
  }

  return Math.max(20, Math.min(100, Math.round(skillScore + roleBonus + locationBonus + modeBonus)));
}

function buildRoundMapping(categorized: CategorizedSkills): RoundMappingItem[] {
  const rounds: RoundMappingItem[] = [
    {
      round: 'Round 1',
      focus:
        categorized.coreCS.length > 0
          ? `Core Fundamentals (${categorized.coreCS.slice(0, 2).join(', ')})`
          : 'Problem Solving & Language Fundamentals',
      duration: '60 min',
    },
  ];

  const primaryStack = [
    ...categorized.web,
    ...categorized.languages,
    ...categorized.data,
  ].slice(0, 3);

  rounds.push({
    round: 'Round 2',
    focus:
      primaryStack.length > 0
        ? `Practical Build & Architecture (${primaryStack.join(', ')})`
        : 'Applied Technical Interview',
    duration: '60 min',
  });

  if (
    categorized.coreCS.includes('System Design') ||
    categorized.cloud.length > 0 ||
    categorized.testing.length > 0
  ) {
    rounds.push({
      round: 'Round 3',
      focus: `System Trade-offs, Reliability & ${
        categorized.testing.length > 0 ? 'Testing' : 'Scalability'
      }`,
      duration: '45 min',
    });
  } else {
    rounds.push({
      round: 'Round 3',
      focus: 'Hiring Manager & Role Alignment',
      duration: '45 min',
    });
  }

  return rounds;
}

function buildChecklist(
  alignment: SkillAlignmentReport,
): ChecklistItem[] {
  const missingFocus = alignment.missing.slice(0, 3);
  const matchedFocus = alignment.matched.slice(0, 2);

  const items: ChecklistItem[] = missingFocus.map((item, idx) => ({
    id: `chk-miss-${idx + 1}`,
    task: `Review and practice ${item.skill} (${SKILL_CATEGORY_LABELS[item.category]})`,
    done: false,
  }));

  for (let i = 0; i < matchedFocus.length; i += 1) {
    items.push({
      id: `chk-hit-${i + 1}`,
      task: `Prepare a project walkthrough highlighting ${matchedFocus[i].skill}`,
      done: true,
    });
  }

  if (items.length === 0) {
    items.push({
      id: 'chk-default-1',
      task: 'Review role responsibilities and map matching experience bullets',
      done: false,
    });
  }

  return items;
}

function buildPlan7Days(alignment: SkillAlignmentReport): DayPlanItem[] {
  const focusList = [
    ...alignment.missing.map((m) => m.skill),
    ...alignment.matched.map((m) => m.skill),
  ];

  const defaults = [
    'Role Fundamentals',
    'Core Stack Review',
    'Project Deep-Dive',
    'Architecture & Trade-offs',
    'Timed Practice Drill',
    'Behavioral Stories',
    'Final Mock Review',
  ];

  return defaults.map((fallback, idx) => {
    const skill = focusList[idx];
    return {
      day: idx + 1,
      focus: skill ? `${skill} Prep` : fallback,
      tasks: skill
        ? [`Practice core concepts and interview questions for ${skill}.`]
        : [`Complete focused revision for ${fallback.toLowerCase()}.`],
    };
  });
}

function buildQuestions(alignment: SkillAlignmentReport): string[] {
  const targets = [
    ...alignment.missing.map((m) => m.skill),
    ...alignment.matched.map((m) => m.skill),
  ].slice(0, 4);

  if (targets.length === 0) {
    return [
      'Walk through a recent technical project and the key trade-offs you made.',
      'How do you debug production issues when root causes are unclear?',
    ];
  }

  return targets.map(
    (skill) =>
      `How have you applied ${skill} in practice, and what pitfalls would you avoid in production?`,
  );
}

export function buildDeterministicJdAnalysis(params: {
  id?: string;
  jobId: string;
  company: string;
  role: string;
  jdText: string;
  explicitSkills?: string[];
  resumeSkills: ResumeSkills;
  existingConfidenceMap?: Record<string, SkillConfidence>;
}): {
  analysisInput: AddJdAnalysisInput;
  alignment: SkillAlignmentReport;
} {
  const categorized = extractSkillsByCategory(
    params.jdText,
    params.explicitSkills,
  );
  const alignment = crossCheckSkillsWithResume(categorized, params.resumeSkills);

  const coreSkills = [
    ...categorized.coreCS,
    ...categorized.languages,
    ...categorized.web,
    ...categorized.data,
  ];
  const toolSkills = [...categorized.cloud, ...categorized.testing];
  const softSkills = categorized.other.filter(
    (skill) => getSkillMetadata(skill).bucket === 'soft',
  );
  const otherTechSkills = categorized.other.filter(
    (skill) => getSkillMetadata(skill).bucket !== 'soft',
  );

  const skillConfidenceMap: Record<string, SkillConfidence> = {};
  for (const matched of alignment.matched) {
    skillConfidenceMap[matched.skill] =
      params.existingConfidenceMap?.[matched.skill] ?? 'know';
  }
  for (const missing of alignment.missing) {
    skillConfidenceMap[missing.skill] =
      params.existingConfidenceMap?.[missing.skill] ?? 'practice';
  }

  const baseScore =
    alignment.allSkills.length === 0
      ? 50
      : Math.round(alignment.matchRatio * 100);

  return {
    alignment,
    analysisInput: {
      id: params.id,
      jobId: params.jobId,
      company: params.company.trim() || 'Target Company',
      role: params.role.trim() || 'Target Role',
      jdText: params.jdText.trim(),
      extractedSkills: {
        core: [...coreSkills, ...otherTechSkills],
        tools: toolSkills,
        soft: softSkills,
      },
      roundMapping: buildRoundMapping(categorized),
      checklist: buildChecklist(alignment),
      plan7Days: buildPlan7Days(alignment),
      questions: buildQuestions(alignment),
      baseScore,
      skillConfidenceMap,
    },
  };
}
