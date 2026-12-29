export type WorkMode = 'Remote' | 'Hybrid' | 'Onsite' | 'Any';

export type ExperienceLevel = 'Fresher' | '0–1 yrs' | '1–3 yrs' | '3+ yrs';

export type ResumeTemplate = 'Classic' | 'Modern' | 'Minimal';

export type ApplicationStage =
  | 'Saved'
  | 'Applied'
  | 'Interview Scheduled'
  | 'Interview Completed'
  | 'Offer'
  | 'Rejected';

export type SkillConfidence = 'know' | 'practice';

export type StorageHydrationStatus = 'default' | 'hydrated' | 'recovered';

export interface Preferences {
  targetRoles: string[];
  preferredLocations: string[];
  minSalary: string;
  experienceLevel: ExperienceLevel;
  workMode: WorkMode;
}

export interface PersonalInfo {
  name: string;
  email: string;
  phone: string;
  location: string;
  github: string;
  linkedin: string;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  period: string;
  score?: string;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  role: string;
  period: string;
  highlights: string[];
}

export interface ProjectEntry {
  id: string;
  name: string;
  techStack: string[];
  description: string;
  link?: string;
  liveUrl?: string;
}

export interface ResumeSkills {
  technical: string[];
  soft: string[];
  tools: string[];
}

export interface ResumeData {
  personalInfo: PersonalInfo;
  summary: string;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  skills: ResumeSkills;
  template: ResumeTemplate;
  themeColor: string;
  atsScore: number;
}

export interface JobMatch {
  id: string;
  title: string;
  company: string;
  location: string;
  matchScore: number;
  jdText: string;
  skillsRequired: string[];
  postedAt: string;
  status: string;
  saved?: boolean;
  source?: string;
  applyUrl?: string;
}

export interface ApplicationRecord {
  id: string;
  jobId: string;
  company: string;
  role: string;
  stage: ApplicationStage;
  updatedAt: string;
  notes: string;
}

export interface JdExtractedSkills {
  core: string[];
  tools: string[];
  soft: string[];
}

export interface RoundMappingItem {
  round: string;
  focus: string;
  duration: string;
}

export interface ChecklistItem {
  id: string;
  task: string;
  done: boolean;
}

export interface DayPlanItem {
  day: number;
  focus: string;
  tasks: string[];
}

export interface JdAnalysis {
  id: string;
  jobId: string;
  company: string;
  role: string;
  jdText: string;
  extractedSkills: JdExtractedSkills;
  roundMapping: RoundMappingItem[];
  checklist: ChecklistItem[];
  plan7Days: DayPlanItem[];
  questions: string[];
  baseScore: number;
  finalScore: number;
  skillConfidenceMap: Record<string, SkillConfidence>;
  updatedAt: string;
}

export interface ReadinessBreakdown {
  jobMatchQuality: number;
  jdSkillAlignment: number;
  resumeAtsScore: number;
  applicationProgress: number;
  practiceCompletion: number;
}

export interface ReadinessScore {
  total: number;
  breakdown: ReadinessBreakdown;
}

export type ProofModuleKey =
  | 'jobTracker'
  | 'jdAnalyzer'
  | 'resumeBuilder'
  | 'unifiedDashboard'
  | 'applicationPipeline'
  | 'placementScore';

export interface ProofData {
  deploymentUrl: string;
  githubUrl: string;
  manualChecks: Record<ProofModuleKey, boolean>;
}

export interface UserProfile {
  displayName: string;
  headline: string;
  bio: string;
  avatarDataUrl: string;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  provider: 'supabase' | 'local';
}

export interface PlacementSuiteState {
  profile: UserProfile;
  preferences: Preferences;
  resumeData: ResumeData;
  jobMatches: JobMatch[];
  applications: ApplicationRecord[];
  jdAnalyses: JdAnalysis[];
  readinessScore: ReadinessScore;
  dismissedNotificationIds: string[];
  proof: ProofData;
  lastActivity: string;
}

export type AddApplicationInput = Omit<ApplicationRecord, 'id' | 'updatedAt'> & {
  id?: string;
};

export type AddJdAnalysisInput = Omit<
  JdAnalysis,
  'id' | 'updatedAt' | 'finalScore'
> & {
  id?: string;
};

export interface PlacementSuiteActions {
  updateProfile: (patch: Partial<UserProfile>) => void;
  updatePreferences: (patch: Partial<Preferences>) => void;
  savePreferencesNow: (patch: Partial<Preferences>) => Promise<boolean>;
  updateResumeData: (
    updater: Partial<ResumeData> | ((prev: ResumeData) => ResumeData),
  ) => void;
  saveJob: (job: JobMatch) => void;
  toggleSaveJob: (job: JobMatch) => void;
  addApplication: (application: AddApplicationInput) => void;
  updateApplicationStage: (
    applicationId: string,
    stage: ApplicationStage,
    notes?: string,
  ) => void;
  updateApplicationNotes: (applicationId: string, notes: string) => void;
  removeApplication: (applicationId: string) => void;
  addJdAnalysis: (analysis: AddJdAnalysisInput) => void;
  updateJdSkillConfidence: (
    analysisId: string,
    skill: string,
    confidence: SkillConfidence,
  ) => void;
  toggleJdChecklistItem: (analysisId: string, checklistItemId: string) => void;
  addSkillToResume: (skill: string, bucket?: keyof ResumeSkills) => void;
  dismissNotification: (notificationId: string) => void;
  restoreDismissedNotifications: () => void;
  updateProofLinks: (
    patch: Partial<Pick<ProofData, 'deploymentUrl' | 'githubUrl'>>,
  ) => void;
  toggleProofCheck: (key: ProofModuleKey) => void;
  resetSuiteData: () => void;
  loadDemoData: () => void;
}
