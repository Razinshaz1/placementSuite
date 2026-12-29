import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import {
  createDefaultState,
  createDemoState,
  nowIso,
  STORAGE_KEY,
} from '../data/suiteDefaults';
import type {
  AddApplicationInput,
  AddJdAnalysisInput,
  ApplicationStage,
  JobMatch,
  PlacementSuiteState,
  Preferences,
  ProofData,
  ProofModuleKey,
  ResumeData,
  ResumeSkills,
  SkillConfidence,
  StorageHydrationStatus,
} from '../types/suite';
import { PlacementSuiteContext } from './placementSuiteContext';
import { getNotificationSummary } from './notificationEngine';
import {
  computeDeterministicAtsScore,
  computePreferenceAdjustedJobScore,
  crossCheckSkillsWithResume,
  extractSkillsByCategory,
  getSkillMetadata,
} from './skillEngine';
import { computeJdFinalScore, computeReadinessScore } from './suiteReadiness';
import {
  fetchCloudSuiteState,
  upsertCloudSuiteState,
} from './suiteCloudSync';
import { hydrateSuiteState, persistSuiteState } from './suiteStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const CLOUD_DEBOUNCE_MS = 500;
const GUEST_SESSION_KEY = 'placementSuiteGuest';

function readGuestSession(): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return window.sessionStorage.getItem(GUEST_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuestSession(value: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (value) window.sessionStorage.setItem(GUEST_SESSION_KEY, '1');
    else window.sessionStorage.removeItem(GUEST_SESSION_KEY);
  } catch {
    // Ignore restricted storage contexts.
  }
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

export function PlacementSuiteProvider({ children }: { children: ReactNode }) {
  const [initial] = useState<{
    state: PlacementSuiteState;
    status: StorageHydrationStatus;
  }>(() => hydrateSuiteState());

  const [state, setState] = useState<PlacementSuiteState>(initial.state);
  const [hydrationStatus, setHydrationStatus] = useState<StorageHydrationStatus>(
    initial.status,
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !isSupabaseConfigured);
  const [isGuest, setIsGuest] = useState<boolean>(
    () => !isSupabaseConfigured || readGuestSession(),
  );
  const [manualLoginOpen, setManualLoginOpen] = useState<boolean>(false);

  const isHydratingFromCloudRef = useRef(false);
  const hasUserMutatedRef = useRef(false);
  const lastPushedStateRef = useRef<PlacementSuiteState>(initial.state);
  const syncTimerRef = useRef<number | null>(null);
  const activeUserRef = useRef<User | null>(null);

  // Refresh clock once per minute so time-based nudges (e.g. 72h inactivity) stay current.
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Initialize Supabase Auth session and react to sign-in / sign-out events.
  useEffect(() => {
    if (!supabase) return;

    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const nextUser = data.session?.user ?? null;
      activeUserRef.current = nextUser;
      setUser(nextUser);
      if (nextUser) {
        setIsGuest(false);
        writeGuestSession(false);
        setManualLoginOpen(false);
      }
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const nextUser = session?.user ?? null;
        activeUserRef.current = nextUser;
        setUser(nextUser);
        if (nextUser) {
          setIsGuest(false);
          writeGuestSession(false);
          setManualLoginOpen(false);
        }
        setAuthReady(true);
      },
    );

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  // When signed in: pull row scoped to id = user.id and mirror to localStorage.
  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;

    let cancelled = false;
    hasUserMutatedRef.current = false;

    void fetchCloudSuiteState(user.id).then((cloudState) => {
      if (cancelled || !cloudState || hasUserMutatedRef.current) return;
      isHydratingFromCloudRef.current = true;
      lastPushedStateRef.current = cloudState;
      persistSuiteState(cloudState);
      setState(cloudState);
      setHydrationStatus('hydrated');
    });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Instant localStorage persistence + debounced (~500ms) Supabase upsert when signed in.
  useEffect(() => {
    persistSuiteState(state);

    if (state === lastPushedStateRef.current) {
      return;
    }

    if (isHydratingFromCloudRef.current) {
      isHydratingFromCloudRef.current = false;
      lastPushedStateRef.current = state;
      return;
    }

    hasUserMutatedRef.current = true;
    lastPushedStateRef.current = state;

    const currentUser = activeUserRef.current;
    if (!isSupabaseConfigured || !currentUser?.id) return;

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void upsertCloudSuiteState(state, {
        id: currentUser.id,
        email: currentUser.email ?? null,
      });
    }, CLOUD_DEBOUNCE_MS);
  }, [state]);

  // Clean up any pending debounce timer on unmount.
  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const applyPreferencesUpdate = useCallback(
    (prev: PlacementSuiteState, patch: Partial<Preferences>): PlacementSuiteState => {
      const nextPreferences: Preferences = {
        ...prev.preferences,
        ...patch,
      };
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
      setState((prev) => applyPreferencesUpdate(prev, patch));
    },
    [applyPreferencesUpdate],
  );

  const savePreferencesNow = useCallback(
    async (patch: Partial<Preferences>): Promise<boolean> => {
      const nextState = applyPreferencesUpdate(state, patch);
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      hasUserMutatedRef.current = true;
      lastPushedStateRef.current = nextState;
      persistSuiteState(nextState);
      setState(nextState);
      const currentUser = activeUserRef.current;
      if (!isSupabaseConfigured || !currentUser?.id) {
        return false;
      }
      return upsertCloudSuiteState(nextState, {
        id: currentUser.id,
        email: currentUser.email ?? null,
      });
    },
    [applyPreferencesUpdate, state],
  );

  const updateResumeData = useCallback(
    (updater: Partial<ResumeData> | ((prev: ResumeData) => ResumeData)) => {
      setState((prev) => {
        const merged =
          typeof updater === 'function'
            ? updater(prev.resumeData)
            : { ...prev.resumeData, ...updater };
        const updatedResume =
          typeof updater === 'object' && typeof updater.atsScore === 'number'
            ? merged
            : {
                ...merged,
                atsScore: computeDeterministicAtsScore(merged),
              };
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
    [],
  );

  const addSkillToResume = useCallback(
    (rawSkill: string, explicitBucket?: keyof ResumeSkills) => {
      const skill = rawSkill.trim();
      if (!skill) return;

      setState((prev) => {
        const normalized = skill.toLowerCase();
        const existingAll = [
          ...prev.resumeData.skills.technical,
          ...prev.resumeData.skills.soft,
          ...prev.resumeData.skills.tools,
        ].map((item) => item.trim().toLowerCase());

        if (existingAll.includes(normalized)) {
          return prev;
        }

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
    [],
  );

  const saveJob = useCallback((job: JobMatch) => {
    setState((prev) => {
      const exists = prev.jobMatches.some((item) => item.id === job.id);
      const nextJobs = exists
        ? prev.jobMatches.map((item) => (item.id === job.id ? job : item))
        : [job, ...prev.jobMatches];
      return finalizeState({
        ...prev,
        jobMatches: nextJobs,
      });
    });
  }, []);

  const toggleSaveJob = useCallback((job: JobMatch) => {
    setState((prev) => {
      const existingJob = prev.jobMatches.find((item) => item.id === job.id);
      const currentlySaved = Boolean(existingJob?.saved ?? job.saved);
      const nextSaved = !currentlySaved;

      const updatedJob: JobMatch = {
        ...(existingJob ?? job),
        saved: nextSaved,
        status: nextSaved
          ? (existingJob?.status && existingJob.status !== 'New'
              ? existingJob.status
              : 'Saved')
          : (existingJob?.status === 'Saved' ? 'New' : existingJob?.status ?? 'New'),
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
        // Unsaving removes an untouched 'Saved' record; progressed interviews stay safe.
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
  }, []);

  const addApplication = useCallback((input: AddApplicationInput) => {
    setState((prev) => {
      const timestamp = nowIso();
      const existingIndex = prev.applications.findIndex(
        (app) => (input.id && app.id === input.id) || (input.jobId && app.jobId === input.jobId),
      );
      const record = {
        ...input,
        id:
          input.id ??
          (existingIndex >= 0 ? prev.applications[existingIndex].id : createId('app')),
        updatedAt: timestamp,
      };
      const nextApplications =
        existingIndex >= 0
          ? prev.applications.map((app, idx) => (idx === existingIndex ? record : app))
          : [record, ...prev.applications];

      const nextJobs = input.jobId
        ? prev.jobMatches.map((job) =>
            job.id === input.jobId ? { ...job, status: input.stage } : job,
          )
        : prev.jobMatches;

      return finalizeState({
        ...prev,
        applications: nextApplications,
        jobMatches: nextJobs,
      });
    });
  }, []);

  const updateApplicationStage = useCallback(
    (applicationId: string, stage: ApplicationStage, notes?: string) => {
      setState((prev) => {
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
    [],
  );

  const updateApplicationNotes = useCallback(
    (applicationId: string, notes: string) => {
      setState((prev) => {
        const target = prev.applications.find((app) => app.id === applicationId);
        if (!target) return prev;
        const timestamp = nowIso();
        const nextApplications = prev.applications.map((app) =>
          app.id === applicationId
            ? { ...app, notes, updatedAt: timestamp }
            : app,
        );

        return finalizeState({
          ...prev,
          applications: nextApplications,
        });
      });
    },
    [],
  );

  const removeApplication = useCallback((applicationId: string) => {
    setState((prev) => {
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
  }, []);

  const addJdAnalysis = useCallback((input: AddJdAnalysisInput) => {
    setState((prev) => {
      const timestamp = nowIso();
      const existingIndex = prev.jdAnalyses.findIndex(
        (item) => (input.id && item.id === input.id) || (input.jobId && item.jobId === input.jobId),
      );
      const record = {
        ...input,
        id:
          input.id ??
          (existingIndex >= 0 ? prev.jdAnalyses[existingIndex].id : createId('jda')),
        finalScore: computeJdFinalScore(input.baseScore, input.skillConfidenceMap),
        updatedAt: timestamp,
      };
      const nextAnalyses =
        existingIndex >= 0
          ? prev.jdAnalyses.map((item, idx) => (idx === existingIndex ? record : item))
          : [record, ...prev.jdAnalyses];

      return finalizeState({
        ...prev,
        jdAnalyses: nextAnalyses,
      });
    });
  }, []);

  const updateJdSkillConfidence = useCallback(
    (analysisId: string, skill: string, confidence: SkillConfidence) => {
      setState((prev) => {
        const timestamp = nowIso();
        const nextAnalyses = prev.jdAnalyses.map((item) => {
          if (item.id !== analysisId) return item;
          const nextMap = {
            ...item.skillConfidenceMap,
            [skill]: confidence,
          };
          return {
            ...item,
            skillConfidenceMap: nextMap,
            finalScore: computeJdFinalScore(item.baseScore, nextMap),
            updatedAt: timestamp,
          };
        });

        return finalizeState({
          ...prev,
          jdAnalyses: nextAnalyses,
        });
      });
    },
    [],
  );

  const toggleJdChecklistItem = useCallback(
    (analysisId: string, checklistItemId: string) => {
      setState((prev) => {
        const timestamp = nowIso();
        const nextAnalyses = prev.jdAnalyses.map((item) => {
          if (item.id !== analysisId) return item;
          return {
            ...item,
            checklist: item.checklist.map((task) =>
              task.id === checklistItemId ? { ...task, done: !task.done } : task,
            ),
            updatedAt: timestamp,
          };
        });

        return finalizeState({
          ...prev,
          jdAnalyses: nextAnalyses,
        });
      });
    },
    [],
  );

  const dismissNotification = useCallback((notificationId: string) => {
    setState((prev) => {
      if (prev.dismissedNotificationIds.includes(notificationId)) return prev;
      return finalizeState({
        ...prev,
        dismissedNotificationIds: [
          ...prev.dismissedNotificationIds,
          notificationId,
        ],
      });
    });
  }, []);

  const restoreDismissedNotifications = useCallback(() => {
    setState((prev) => {
      if (prev.dismissedNotificationIds.length === 0) return prev;
      return finalizeState({
        ...prev,
        dismissedNotificationIds: [],
      });
    });
  }, []);

  const updateProofLinks = useCallback(
    (patch: Partial<Pick<ProofData, 'deploymentUrl' | 'githubUrl'>>) => {
      setState((prev) =>
        finalizeState({
          ...prev,
          proof: {
            ...prev.proof,
            ...patch,
          },
        }),
      );
    },
    [],
  );

  const toggleProofCheck = useCallback((key: ProofModuleKey) => {
    setState((prev) =>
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
  }, []);

  const resetSuiteData = useCallback(() => {
    setState(createDefaultState());
    setHydrationStatus('default');
  }, []);

  const loadDemoData = useCallback(() => {
    setState(createDemoState());
    setHydrationStatus('hydrated');
  }, []);

  const openLoginModal = useCallback(() => {
    setManualLoginOpen(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setManualLoginOpen(false);
  }, []);

  const continueAsGuest = useCallback(() => {
    setIsGuest(true);
    writeGuestSession(true);
    setManualLoginOpen(false);
  }, []);

  const signInWithMagicLink = useCallback(async (rawEmail: string) => {
    const email = rawEmail.trim();
    if (!email) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (!supabase) {
      return {
        ok: false,
        error: 'Supabase is not configured. Continue as Guest to use local storage.',
      };
    }
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    activeUserRef.current = null;
    setUser(null);
    setIsGuest(true);
    writeGuestSession(true);
  }, []);

  const showLoginModal =
    manualLoginOpen || (isSupabaseConfigured && authReady && !user && !isGuest);

  const notificationSummary = useMemo(
    () => getNotificationSummary(state, nowMs),
    [state, nowMs],
  );

  const value = useMemo(
    () => ({
      state,
      storageKey: STORAGE_KEY,
      hydrationStatus,
      notifications: notificationSummary.active,
      dismissedNotificationsCount: notificationSummary.dismissedCount,
      user,
      authReady,
      isGuest,
      showLoginModal,
      openLoginModal,
      closeLoginModal,
      continueAsGuest,
      signInWithMagicLink,
      signOut,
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
      hydrationStatus,
      notificationSummary,
      user,
      authReady,
      isGuest,
      showLoginModal,
      openLoginModal,
      closeLoginModal,
      continueAsGuest,
      signInWithMagicLink,
      signOut,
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
