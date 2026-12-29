import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  createDefaultState,
  createDemoState,
  nowIso,
} from '../data/suiteDefaults';
import {
  clearLocalSession,
  getLocalSessionUser,
  localSignIn,
  localSignUp,
  localUpdateDisplayName,
  localUpdatePassword,
} from '../lib/localAuth';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AddApplicationInput,
  AddJdAnalysisInput,
  ApplicationStage,
  AuthUser,
  JobMatch,
  PlacementSuiteState,
  Preferences,
  ProofData,
  ProofModuleKey,
  ResumeData,
  ResumeSkills,
  SkillConfidence,
  StorageHydrationStatus,
  UserProfile,
} from '../types/suite';
import { PlacementSuiteContext, type AuthResult } from './placementSuiteContext';
import { getNotificationSummary } from './notificationEngine';
import {
  computeDeterministicAtsScore,
  computePreferenceAdjustedJobScore,
  crossCheckSkillsWithResume,
  extractSkillsByCategory,
  getSkillMetadata,
} from './skillEngine';
import {
  fetchCloudSuiteState,
  upsertCloudSuiteState,
} from './suiteCloudSync';
import { computeJdFinalScore, computeReadinessScore } from './suiteReadiness';
import {
  clearUserSuiteStorage,
  getUserStorageKey,
  hydrateSuiteState,
  persistSuiteState,
} from './suiteStorage';

const CLOUD_DEBOUNCE_MS = 500;

function mapSupabaseUser(sbUser: SupabaseUser): AuthUser {
  const metaName =
    typeof sbUser.user_metadata?.full_name === 'string'
      ? sbUser.user_metadata.full_name.trim()
      : '';
  return {
    id: sbUser.id,
    email: sbUser.email ?? '',
    displayName: metaName || sbUser.email?.split('@')[0] || 'User',
    provider: 'supabase',
  };
}

function createId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

function skillsSignature(skills: ResumeSkills): string {
  return JSON.stringify([
    skills.technical.map((s) => s.trim().toLowerCase()),
    skills.tools.map((s) => s.trim().toLowerCase()),
    skills.soft.map((s) => s.trim().toLowerCase()),
  ]);
}

function syncAnalysesWithSkills(
  analyses: PlacementSuiteState['jdAnalyses'],
  nextSkills: ResumeSkills,
  timestamp: string,
): PlacementSuiteState['jdAnalyses'] {
  return analyses.map((analysis) => {
    const explicitList = [
      ...analysis.extractedSkills.core,
      ...analysis.extractedSkills.tools,
      ...analysis.extractedSkills.soft,
    ];
    const categorized = extractSkillsByCategory(analysis.jdText, explicitList);
    const alignment = crossCheckSkillsWithResume(categorized, nextSkills);
    const nextBaseScore =
      alignment.allSkills.length === 0
        ? analysis.baseScore
        : Math.round(alignment.matchRatio * 100);
    const nextFinalScore = computeJdFinalScore(
      nextBaseScore,
      analysis.skillConfidenceMap,
    );
    if (
      nextBaseScore === analysis.baseScore &&
      nextFinalScore === analysis.finalScore
    ) {
      return analysis;
    }
    return {
      ...analysis,
      baseScore: nextBaseScore,
      finalScore: nextFinalScore,
      updatedAt: timestamp,
    };
  });
}

function finalizeState(
  next: Omit<PlacementSuiteState, 'readinessScore' | 'lastActivity'>,
): PlacementSuiteState {
  const withTimestamp: Omit<PlacementSuiteState, 'readinessScore'> = {
    ...next,
    lastActivity: nowIso(),
  };
  return {
    ...withTimestamp,
    readinessScore: computeReadinessScore(withTimestamp),
  };
}

function hydrateForUser(authUser: AuthUser): {
  state: PlacementSuiteState;
  status: StorageHydrationStatus;
} {
  const hydrated = hydrateSuiteState(authUser.id);
  if (!hydrated.state.profile.displayName.trim() && authUser.displayName) {
    return {
      state: {
        ...hydrated.state,
        profile: {
          ...hydrated.state.profile,
          displayName: authUser.displayName,
        },
      },
      status: hydrated.status,
    };
  }
  return hydrated;
}

export function PlacementSuiteProvider({ children }: { children: ReactNode }) {
  const [initialAuth] = useState<{
    user: AuthUser | null;
    ready: boolean;
  }>(() => {
    if (isSupabaseConfigured) {
      return { user: null, ready: false };
    }
    return { user: getLocalSessionUser(), ready: true };
  });

  const [user, setUser] = useState<AuthUser | null>(initialAuth.user);
  const [authReady, setAuthReady] = useState<boolean>(initialAuth.ready);

  const [initialStateData] = useState<{
    state: PlacementSuiteState;
    status: StorageHydrationStatus;
  }>(() =>
    initialAuth.user
      ? hydrateForUser(initialAuth.user)
      : { state: createDefaultState(), status: 'default' },
  );

  const [state, setState] = useState<PlacementSuiteState>(initialStateData.state);
  const [hydrationStatus, setHydrationStatus] = useState<StorageHydrationStatus>(
    initialStateData.status,
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const activeUserRef = useRef<AuthUser | null>(initialAuth.user);
  const isHydratingRef = useRef(false);
  const hasUserMutatedRef = useRef(false);
  const lastPushedStateRef = useRef<PlacementSuiteState>(initialStateData.state);
  const syncTimerRef = useRef<number | null>(null);

  const loadUserWorkspace = useCallback((nextUser: AuthUser) => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    activeUserRef.current = nextUser;
    hasUserMutatedRef.current = false;
    const localHydrated = hydrateForUser(nextUser);
    isHydratingRef.current = true;
    lastPushedStateRef.current = localHydrated.state;
    setUser(nextUser);
    setState(localHydrated.state);
    setHydrationStatus(localHydrated.status);
  }, []);

  const clearWorkspaceToSignedOut = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const prevUserId = activeUserRef.current?.id ?? null;
    activeUserRef.current = null;
    hasUserMutatedRef.current = false;
    clearUserSuiteStorage(prevUserId);
    const blank = createDefaultState();
    isHydratingRef.current = true;
    lastPushedStateRef.current = blank;
    setUser(null);
    setState(blank);
    setHydrationStatus('default');
  }, []);

  // Refresh clock once per minute for time-based nudges.
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Initialize Supabase Auth session if configured.
  useEffect(() => {
    if (!supabase) return;

    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const sbUser = data.session?.user ?? null;
      if (sbUser) {
        loadUserWorkspace(mapSupabaseUser(sbUser));
      } else {
        activeUserRef.current = null;
        setUser(null);
        const blank = createDefaultState();
        lastPushedStateRef.current = blank;
        setState(blank);
        setHydrationStatus('default');
      }
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        const sbUser = session?.user ?? null;
        if (event === 'SIGNED_OUT' || !sbUser) {
          clearWorkspaceToSignedOut();
          setAuthReady(true);
          return;
        }
        if (activeUserRef.current?.id !== sbUser.id) {
          loadUserWorkspace(mapSupabaseUser(sbUser));
        }
        setAuthReady(true);
      },
    );

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [loadUserWorkspace, clearWorkspaceToSignedOut]);

  // Pull cloud row scoped strictly to user.id when signed in via Supabase.
  useEffect(() => {
    if (!isSupabaseConfigured || !user || user.provider !== 'supabase') return;

    let cancelled = false;
    void fetchCloudSuiteState(user.id).then((cloudState) => {
      if (cancelled || !cloudState || hasUserMutatedRef.current) return;
      const mergedCloud: PlacementSuiteState =
        !cloudState.profile.displayName.trim() && user.displayName
          ? {
              ...cloudState,
              profile: {
                ...cloudState.profile,
                displayName: user.displayName,
              },
            }
          : cloudState;

      isHydratingRef.current = true;
      lastPushedStateRef.current = mergedCloud;
      persistSuiteState(mergedCloud, user.id);
      setState(mergedCloud);
      setHydrationStatus('hydrated');
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Persist strictly per signed-in user; NEVER persist or push when logged out.
  useEffect(() => {
    const currentUser = activeUserRef.current;
    if (!currentUser) return;

    persistSuiteState(state, currentUser.id);

    if (state === lastPushedStateRef.current) {
      return;
    }

    if (isHydratingRef.current) {
      isHydratingRef.current = false;
      lastPushedStateRef.current = state;
      return;
    }

    hasUserMutatedRef.current = true;
    lastPushedStateRef.current = state;

    if (!isSupabaseConfigured || currentUser.provider !== 'supabase') return;

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void upsertCloudSuiteState(state, {
        id: currentUser.id,
        email: currentUser.email,
      });
    }, CLOUD_DEBOUNCE_MS);
  }, [state]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  // Guard helper: ignore mutations when logged out.
  const mutateWhenAuthed = useCallback(
    (updater: (prev: PlacementSuiteState) => PlacementSuiteState) => {
      if (!activeUserRef.current) return;
      setState(updater);
    },
    [],
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      const currentUser = activeUserRef.current;
      if (!currentUser) return;
      if (patch.displayName && patch.displayName.trim()) {
        const nextName = patch.displayName.trim();
        const updatedUser = { ...currentUser, displayName: nextName };
        activeUserRef.current = updatedUser;
        setUser(updatedUser);
        if (currentUser.provider === 'local') {
          localUpdateDisplayName(currentUser.id, nextName);
        }
      }
      setState((prev) =>
        finalizeState({
          ...prev,
          profile: { ...prev.profile, ...patch },
        }),
      );
    },
    [],
  );

  const applyPreferencesUpdate = useCallback(
    (prev: PlacementSuiteState, patch: Partial<Preferences>): PlacementSuiteState => {
      const nextPreferences: Preferences = { ...prev.preferences, ...patch };
      const nextJobMatches = prev.jobMatches.map((job) => ({
        ...job,
        matchScore: computePreferenceAdjustedJobScore(
          job,
          prev.resumeData.skills,
          nextPreferences,
        ),
      }));
      return finalizeState({
        ...prev,
        preferences: nextPreferences,
        jobMatches: nextJobMatches,
      });
    },
    [],
  );

  const updatePreferences = useCallback(
    (patch: Partial<Preferences>) => {
      mutateWhenAuthed((prev) => applyPreferencesUpdate(prev, patch));
    },
    [applyPreferencesUpdate, mutateWhenAuthed],
  );

  const savePreferencesNow = useCallback(
    async (patch: Partial<Preferences>): Promise<boolean> => {
      const currentUser = activeUserRef.current;
      if (!currentUser) return false;
      const nextState = applyPreferencesUpdate(state, patch);
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      hasUserMutatedRef.current = true;
      lastPushedStateRef.current = nextState;
      persistSuiteState(nextState, currentUser.id);
      setState(nextState);
      if (!isSupabaseConfigured || currentUser.provider !== 'supabase') {
        return false;
      }
      return upsertCloudSuiteState(nextState, {
        id: currentUser.id,
        email: currentUser.email,
      });
    },
    [applyPreferencesUpdate, state],
  );

  const updateResumeData = useCallback(
    (updater: Partial<ResumeData> | ((prev: ResumeData) => ResumeData)) => {
      mutateWhenAuthed((prev) => {
        const merged =
          typeof updater === 'function'
            ? updater(prev.resumeData)
            : { ...prev.resumeData, ...updater };
        const updatedResume =
          typeof updater === 'object' && typeof updater.atsScore === 'number'
            ? merged
            : { ...merged, atsScore: computeDeterministicAtsScore(merged) };
        const didSkillsChange =
          skillsSignature(prev.resumeData.skills) !==
          skillsSignature(updatedResume.skills);
        const nextAnalyses = didSkillsChange
          ? syncAnalysesWithSkills(
              prev.jdAnalyses,
              updatedResume.skills,
              nowIso(),
            )
          : prev.jdAnalyses;
        return finalizeState({
          ...prev,
          resumeData: updatedResume,
          jdAnalyses: nextAnalyses,
        });
      });
    },
    [mutateWhenAuthed],
  );

  const addSkillToResume = useCallback(
    (rawSkill: string, explicitBucket?: keyof ResumeSkills) => {
      const skill = rawSkill.trim();
      if (!skill) return;

      mutateWhenAuthed((prev) => {
        const normalized = skill.toLowerCase();
        const existingAll = [
          ...prev.resumeData.skills.technical,
          ...prev.resumeData.skills.soft,
          ...prev.resumeData.skills.tools,
        ].map((item) => item.trim().toLowerCase());

        if (existingAll.includes(normalized)) return prev;

        const bucket = explicitBucket ?? getSkillMetadata(skill).bucket;
        const nextSkills: ResumeSkills = {
          ...prev.resumeData.skills,
          [bucket]: [...prev.resumeData.skills[bucket], skill],
        };
        const draftResume: ResumeData = {
          ...prev.resumeData,
          skills: nextSkills,
        };
        const nextResume: ResumeData = {
          ...draftResume,
          atsScore: computeDeterministicAtsScore(draftResume),
        };
        const nextAnalyses = syncAnalysesWithSkills(
          prev.jdAnalyses,
          nextSkills,
          nowIso(),
        );
        return finalizeState({
          ...prev,
          resumeData: nextResume,
          jdAnalyses: nextAnalyses,
        });
      });
    },
    [mutateWhenAuthed],
  );

  const saveJob = useCallback(
    (job: JobMatch) => {
      mutateWhenAuthed((prev) => {
        const exists = prev.jobMatches.some((item) => item.id === job.id);
        const nextJobs = exists
          ? prev.jobMatches.map((item) => (item.id === job.id ? job : item))
          : [job, ...prev.jobMatches];
        return finalizeState({ ...prev, jobMatches: nextJobs });
      });
    },
    [mutateWhenAuthed],
  );

  const toggleSaveJob = useCallback(
    (job: JobMatch) => {
      mutateWhenAuthed((prev) => {
        const existingJob = prev.jobMatches.find((item) => item.id === job.id);
        const currentlySaved = Boolean(existingJob?.saved ?? job.saved);
        const nextSaved = !currentlySaved;

        const updatedJob: JobMatch = {
          ...(existingJob ?? job),
          saved: nextSaved,
          status: nextSaved
            ? existingJob?.status && existingJob.status !== 'New'
              ? existingJob.status
              : 'Saved'
            : existingJob?.status === 'Saved'
              ? 'New'
              : existingJob?.status ?? 'New',
        };

        const nextJobs = existingJob
          ? prev.jobMatches.map((item) => (item.id === job.id ? updatedJob : item))
          : [updatedJob, ...prev.jobMatches];

        let nextApplications = prev.applications;
        if (nextSaved) {
          const hasApp = prev.applications.some((app) => app.jobId === job.id);
          if (!hasApp) {
            nextApplications = [
              {
                id: createId('app'),
                jobId: job.id,
                company: updatedJob.company,
                role: updatedJob.title,
                stage: 'Saved',
                updatedAt: nowIso(),
                notes: 'Saved from Job Intelligence.',
              },
              ...prev.applications,
            ];
          }
        } else {
          nextApplications = prev.applications.filter(
            (app) => !(app.jobId === job.id && app.stage === 'Saved'),
          );
        }

        return finalizeState({
          ...prev,
          jobMatches: nextJobs,
          applications: nextApplications,
        });
      });
    },
    [mutateWhenAuthed],
  );

  const addApplication = useCallback(
    (input: AddApplicationInput) => {
      mutateWhenAuthed((prev) => {
        const timestamp = nowIso();
        const existingIndex = prev.applications.findIndex(
          (app) =>
            (input.id && app.id === input.id) ||
            (input.jobId && app.jobId === input.jobId),
        );
        const record = {
          ...input,
          id:
            input.id ??
            (existingIndex >= 0
              ? prev.applications[existingIndex].id
              : createId('app')),
          updatedAt: timestamp,
        };
        const nextApplications =
          existingIndex >= 0
            ? prev.applications.map((app, idx) =>
                idx === existingIndex ? record : app,
              )
            : [record, ...prev.applications];

        const nextJobs = input.jobId
          ? prev.jobMatches.map((job) =>
              job.id === input.jobId
                ? { ...job, status: input.stage, saved: true }
                : job,
            )
          : prev.jobMatches;

        return finalizeState({
          ...prev,
          applications: nextApplications,
          jobMatches: nextJobs,
        });
      });
    },
    [mutateWhenAuthed],
  );

  const updateApplicationStage = useCallback(
    (applicationId: string, stage: ApplicationStage, notes?: string) => {
      mutateWhenAuthed((prev) => {
        const target = prev.applications.find((app) => app.id === applicationId);
        if (!target) return prev;
        const timestamp = nowIso();
        const nextApplications = prev.applications.map((app) =>
          app.id === applicationId
            ? {
                ...app,
                stage,
                notes: notes !== undefined ? notes : app.notes,
                updatedAt: timestamp,
              }
            : app,
        );
        const nextJobs = target.jobId
          ? prev.jobMatches.map((job) =>
              job.id === target.jobId ? { ...job, status: stage } : job,
            )
          : prev.jobMatches;

        return finalizeState({
          ...prev,
          applications: nextApplications,
          jobMatches: nextJobs,
        });
      });
    },
    [mutateWhenAuthed],
  );

  const updateApplicationNotes = useCallback(
    (applicationId: string, notes: string) => {
      mutateWhenAuthed((prev) => {
        const target = prev.applications.find((app) => app.id === applicationId);
        if (!target) return prev;
        const timestamp = nowIso();
        return finalizeState({
          ...prev,
          applications: prev.applications.map((app) =>
            app.id === applicationId ? { ...app, notes, updatedAt: timestamp } : app,
          ),
        });
      });
    },
    [mutateWhenAuthed],
  );

  const removeApplication = useCallback(
    (applicationId: string) => {
      mutateWhenAuthed((prev) => {
        const target = prev.applications.find((app) => app.id === applicationId);
        if (!target) return prev;
        const nextApplications = prev.applications.filter(
          (app) => app.id !== applicationId,
        );
        const nextJobs = target.jobId
          ? prev.jobMatches.map((job) =>
              job.id === target.jobId
                ? { ...job, status: 'New', saved: false }
                : job,
            )
          : prev.jobMatches;

        return finalizeState({
          ...prev,
          applications: nextApplications,
          jobMatches: nextJobs,
        });
      });
    },
    [mutateWhenAuthed],
  );

  const addJdAnalysis = useCallback(
    (input: AddJdAnalysisInput) => {
      mutateWhenAuthed((prev) => {
        const timestamp = nowIso();
        const existingIndex = prev.jdAnalyses.findIndex(
          (item) =>
            (input.id && item.id === input.id) ||
            (input.jobId && item.jobId === input.jobId),
        );
        const record = {
          ...input,
          id:
            input.id ??
            (existingIndex >= 0
              ? prev.jdAnalyses[existingIndex].id
              : createId('jda')),
          finalScore: computeJdFinalScore(
            input.baseScore,
            input.skillConfidenceMap,
          ),
          updatedAt: timestamp,
        };
        const nextAnalyses =
          existingIndex >= 0
            ? prev.jdAnalyses.map((item, idx) =>
                idx === existingIndex ? record : item,
              )
            : [record, ...prev.jdAnalyses];

        return finalizeState({ ...prev, jdAnalyses: nextAnalyses });
      });
    },
    [mutateWhenAuthed],
  );

  const updateJdSkillConfidence = useCallback(
    (analysisId: string, skill: string, confidence: SkillConfidence) => {
      mutateWhenAuthed((prev) => {
        const timestamp = nowIso();
        return finalizeState({
          ...prev,
          jdAnalyses: prev.jdAnalyses.map((item) => {
            if (item.id !== analysisId) return item;
            const nextMap = { ...item.skillConfidenceMap, [skill]: confidence };
            return {
              ...item,
              skillConfidenceMap: nextMap,
              finalScore: computeJdFinalScore(item.baseScore, nextMap),
              updatedAt: timestamp,
            };
          }),
        });
      });
    },
    [mutateWhenAuthed],
  );

  const toggleJdChecklistItem = useCallback(
    (analysisId: string, checklistItemId: string) => {
      mutateWhenAuthed((prev) => {
        const timestamp = nowIso();
        return finalizeState({
          ...prev,
          jdAnalyses: prev.jdAnalyses.map((item) =>
            item.id !== analysisId
              ? item
              : {
                  ...item,
                  checklist: item.checklist.map((task) =>
                    task.id === checklistItemId
                      ? { ...task, done: !task.done }
                      : task,
                  ),
                  updatedAt: timestamp,
                },
          ),
        });
      });
    },
    [mutateWhenAuthed],
  );

  const dismissNotification = useCallback(
    (notificationId: string) => {
      mutateWhenAuthed((prev) => {
        if (prev.dismissedNotificationIds.includes(notificationId)) return prev;
        return finalizeState({
          ...prev,
          dismissedNotificationIds: [
            ...prev.dismissedNotificationIds,
            notificationId,
          ],
        });
      });
    },
    [mutateWhenAuthed],
  );

  const restoreDismissedNotifications = useCallback(() => {
    mutateWhenAuthed((prev) => {
      if (prev.dismissedNotificationIds.length === 0) return prev;
      return finalizeState({ ...prev, dismissedNotificationIds: [] });
    });
  }, [mutateWhenAuthed]);

  const updateProofLinks = useCallback(
    (patch: Partial<Pick<ProofData, 'deploymentUrl' | 'githubUrl'>>) => {
      mutateWhenAuthed((prev) =>
        finalizeState({ ...prev, proof: { ...prev.proof, ...patch } }),
      );
    },
    [mutateWhenAuthed],
  );

  const toggleProofCheck = useCallback(
    (key: ProofModuleKey) => {
      mutateWhenAuthed((prev) =>
        finalizeState({
          ...prev,
          proof: {
            ...prev.proof,
            manualChecks: {
              ...prev.proof.manualChecks,
              [key]: !prev.proof.manualChecks[key],
            },
          },
        }),
      );
    },
    [mutateWhenAuthed],
  );

  const resetSuiteData = useCallback(() => {
    mutateWhenAuthed((prev) => {
      const blank = createDefaultState();
      return { ...blank, profile: prev.profile };
    });
    setHydrationStatus('default');
  }, [mutateWhenAuthed]);

  const loadDemoData = useCallback(() => {
    mutateWhenAuthed((prev) => {
      const demo = createDemoState();
      return {
        ...demo,
        profile: prev.profile.displayName || prev.profile.avatarDataUrl
          ? prev.profile
          : demo.profile,
      };
    });
    setHydrationStatus('hydrated');
  }, [mutateWhenAuthed]);

  // Auth Actions
  const signInWithPassword = useCallback(
    async (rawEmail: string, password: string): Promise<AuthResult> => {
      const email = rawEmail.trim().toLowerCase();
      if (!email || !password) {
        return { ok: false, error: 'Please enter both email and password.' };
      }

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          console.warn('[auth] Supabase sign in failed', {
            email,
            status: error.status,
            code: error.code,
            message: error.message,
          });
          if (
            error.code === 'email_not_confirmed' ||
            error.message.toLowerCase().includes('email not confirmed')
          ) {
            return {
              ok: false,
              error: 'Please verify your email address from your inbox before signing in.',
            };
          }
          return { ok: false, error: error.message };
        }
        if (data.user) {
          loadUserWorkspace(mapSupabaseUser(data.user));
        }
        return { ok: true };
      }

      const result = await localSignIn(email, password);
      if (!result.ok || !result.user) {
        return { ok: false, error: result.error ?? 'Sign in failed.' };
      }
      loadUserWorkspace(result.user);
      return { ok: true };
    },
    [loadUserWorkspace],
  );

  const signUpWithPassword = useCallback(
    async (
      rawName: string,
      rawEmail: string,
      password: string,
    ): Promise<AuthResult> => {
      const displayName = rawName.trim();
      const email = rawEmail.trim().toLowerCase();
      if (!displayName) {
        return { ok: false, error: 'Please enter your full name or username.' };
      }
      if (!email) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (password.length < 8) {
        return { ok: false, error: 'Password must be at least 8 characters.' };
      }

      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: displayName },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) {
          console.warn('[auth] Supabase sign up failed', {
            email,
            status: error.status,
            code: error.code,
            message: error.message,
          });
          return { ok: false, error: error.message };
        }
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          console.warn('[auth] Supabase sign up rejected: email_already_exists', {
            email,
          });
          return {
            ok: false,
            error: 'An account with this email already exists. Please sign in.',
          };
        }
        if (data.session?.user) {
          loadUserWorkspace(mapSupabaseUser(data.session.user));
          return { ok: true };
        }
        return { ok: true, needsEmailConfirmation: true };
      }

      const result = await localSignUp({ displayName, email, password });
      if (!result.ok || !result.user) {
        return { ok: false, error: result.error ?? 'Could not create account.' };
      }
      loadUserWorkspace(result.user);
      return { ok: true };
    },
    [loadUserWorkspace],
  );

  const signInWithMagicLink = useCallback(
    async (rawEmail: string): Promise<AuthResult> => {
      const email = rawEmail.trim().toLowerCase();
      if (!email) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (!supabase) {
        return {
          ok: false,
          error: 'Email code sign-in requires Supabase configuration.',
        };
      }
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    },
    [],
  );

  const changePassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string,
    ): Promise<AuthResult> => {
      const currentUser = activeUserRef.current;
      if (!currentUser) {
        return { ok: false, error: 'You must be signed in to change your password.' };
      }
      if (newPassword.length < 8) {
        return {
          ok: false,
          error: 'New password must be at least 8 characters.',
        };
      }

      if (supabase && currentUser.provider === 'supabase') {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: currentUser.email.trim().toLowerCase(),
          password: currentPassword,
        });
        if (verifyErr) {
          return { ok: false, error: 'Current password is incorrect.' };
        }
        const { error: updateErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (updateErr) {
          return { ok: false, error: updateErr.message };
        }
        return { ok: true };
      }

      return localUpdatePassword({
        userId: currentUser.id,
        currentPassword,
        newPassword,
      });
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    clearLocalSession();
    clearWorkspaceToSignedOut();
  }, [clearWorkspaceToSignedOut]);

  const notificationSummary = useMemo(
    () => getNotificationSummary(state, nowMs),
    [state, nowMs],
  );

  const storageKey = user ? getUserStorageKey(user.id) : 'signed-out';

  const value = useMemo(
    () => ({
      state,
      storageKey,
      hydrationStatus,
      notifications: notificationSummary.active,
      dismissedNotificationsCount: notificationSummary.dismissedCount,
      user,
      authReady,
      signInWithPassword,
      signUpWithPassword,
      signInWithMagicLink,
      changePassword,
      signOut,
      updateProfile,
      updatePreferences,
      savePreferencesNow,
      updateResumeData,
      saveJob,
      toggleSaveJob,
      addApplication,
      updateApplicationStage,
      updateApplicationNotes,
      removeApplication,
      addJdAnalysis,
      updateJdSkillConfidence,
      toggleJdChecklistItem,
      addSkillToResume,
      dismissNotification,
      restoreDismissedNotifications,
      updateProofLinks,
      toggleProofCheck,
      resetSuiteData,
      loadDemoData,
    }),
    [
      state,
      storageKey,
      hydrationStatus,
      notificationSummary,
      user,
      authReady,
      signInWithPassword,
      signUpWithPassword,
      signInWithMagicLink,
      changePassword,
      signOut,
      updateProfile,
      updatePreferences,
      savePreferencesNow,
      updateResumeData,
      saveJob,
      toggleSaveJob,
      addApplication,
      updateApplicationStage,
      updateApplicationNotes,
      removeApplication,
      addJdAnalysis,
      updateJdSkillConfidence,
      toggleJdChecklistItem,
      addSkillToResume,
      dismissNotification,
      restoreDismissedNotifications,
      updateProofLinks,
      toggleProofCheck,
      resetSuiteData,
      loadDemoData,
    ],
  );

  return (
    <PlacementSuiteContext.Provider value={value}>
      {children}
    </PlacementSuiteContext.Provider>
  );
}
