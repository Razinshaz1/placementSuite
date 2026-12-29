import type {
  PlacementSuiteState,
  ResumeData,
  ResumeTemplate,
} from '../types/suite';
import { computeDeterministicAtsScore } from '../store/skillEngine';
import {
  computeJdFinalScore,
  computeReadinessScore,
} from '../store/suiteReadiness';

export const STORAGE_KEY = 'placementSuiteState';

export function nowIso(): string {
  return new Date().toISOString();
}

export function createEmptyResumeData(
  template: ResumeTemplate = 'Classic',
  themeColor = '#0D5249',
): ResumeData {
  return {
    personalInfo: {
      name: '',
      email: '',
      phone: '',
      location: '',
      github: '',
      linkedin: '',
    },
    summary: '',
    education: [],
    experience: [],
    projects: [],
    skills: {
      technical: [],
      soft: [],
      tools: [],
    },
    template,
    themeColor,
    atsScore: 0,
  };
}

export function createSampleResumeData(
  template: ResumeTemplate = 'Classic',
  themeColor = '#0D5249',
): ResumeData {
  const draft: ResumeData = {
    personalInfo: {
      name: 'Aarav Mehta',
      email: 'aarav.mehta@example.com',
      phone: '+91 98765 43210',
      location: 'Bengaluru, India',
      github: 'https://github.com/aaravmehta-dev',
      linkedin: 'https://linkedin.com/in/aaravmehta-dev',
    },
    summary:
      'Final-year Computer Science graduate focused on TypeScript, React, and scalable Node.js APIs with shipped internship features serving 20k+ monthly active users.',
    education: [
      {
        id: 'edu-1',
        institution: 'RV College of Engineering',
        degree: 'B.E. in Computer Science',
        period: '2022 – 2026',
        score: '8.7 CGPA',
      },
    ],
    experience: [
      {
        id: 'exp-1',
        company: 'Northstar Commerce',
        role: 'Software Engineering Intern',
        period: 'May 2025 – Jul 2025',
        highlights: [
          'Reduced checkout bundle size by 28% using route-level code splitting in React.',
          'Built paginated order audit endpoints backed by indexed PostgreSQL queries.',
        ],
      },
    ],
    projects: [
      {
        id: 'proj-1',
        name: 'SignalBoard',
        techStack: ['React', 'TypeScript', 'PostgreSQL', 'Vite'],
        description:
          'Real-time job alert aggregator with keyword filtering and saved application queues.',
        link: 'https://github.com/aaravmehta-dev/signalboard',
        liveUrl: 'https://signalboard.example.com',
      },
      {
        id: 'proj-2',
        name: 'ResumeLint CLI',
        techStack: ['Node.js', 'TypeScript'],
        description:
          'Deterministic resume checker evaluating keyword overlap and section hygiene.',
        link: 'https://github.com/aaravmehta-dev/resumelint',
      },
    ],
    skills: {
      technical: [
        'TypeScript',
        'JavaScript',
        'React',
        'Node.js',
        'PostgreSQL',
        'HTML/CSS',
      ],
      soft: ['Structured Communication', 'Ownership', 'Problem Decomposition'],
      tools: ['Git', 'Docker', 'Vite', 'Postman', 'Playwright'],
    },
    template,
    themeColor,
    atsScore: 0,
  };

  return {
    ...draft,
    atsScore: computeDeterministicAtsScore(draft),
  };
}

export function createDefaultState(): PlacementSuiteState {
  const timestamp = nowIso();
  const base: Omit<PlacementSuiteState, 'readinessScore'> = {
    profile: {
      displayName: '',
      headline: '',
      bio: '',
      avatarDataUrl: '',
    },
    preferences: {
      targetRoles: [],
      preferredLocations: [],
      minSalary: '',
      experienceLevel: 'Fresher',
      workMode: 'Any',
    },
    resumeData: createEmptyResumeData(),
    jobMatches: [],
    applications: [],
    jdAnalyses: [],
    dismissedNotificationIds: [],
    proof: {
      deploymentUrl: '',
      githubUrl: '',
      manualChecks: {
        jobTracker: false,
        jdAnalyzer: false,
        resumeBuilder: false,
        unifiedDashboard: false,
        applicationPipeline: false,
        placementScore: false,
      },
    },
    lastActivity: timestamp,
  };

  return {
    ...base,
    readinessScore: computeReadinessScore(base),
  };
}

export function createDemoState(): PlacementSuiteState {
  const timestamp = nowIso();

  const jdAnalysis1Confidence = {
    TypeScript: 'know' as const,
    React: 'know' as const,
    'System Design': 'practice' as const,
    PostgreSQL: 'know' as const,
    GraphQL: 'practice' as const,
  };

  const jdAnalysis2Confidence = {
    'Node.js': 'know' as const,
    'REST APIs': 'know' as const,
    Docker: 'know' as const,
    Testing: 'practice' as const,
  };

  const base: Omit<PlacementSuiteState, 'readinessScore'> = {
    profile: {
      displayName: 'Aarav Mehta',
      headline: 'Full-Stack Developer · 2026 CS Graduate',
      bio: 'Building clean TypeScript, React, and Node.js applications. Focused on full-stack product engineering roles.',
      avatarDataUrl: '',
    },
    preferences: {
      targetRoles: ['Full-Stack Engineer', 'Frontend Engineer', 'SDE-1'],
      preferredLocations: ['Bengaluru', 'Hyderabad', 'Remote'],
      minSalary: '12 LPA',
      experienceLevel: '0–1 yrs',
      workMode: 'Hybrid',
    },
    resumeData: createSampleResumeData(),
    jobMatches: [
      {
        id: 'job-1',
        title: 'Associate Full-Stack Engineer',
        company: 'KitePay Systems',
        location: 'Bengaluru (Hybrid)',
        matchScore: 88,
        jdText:
          'Build merchant dashboard interfaces in React and TypeScript backed by PostgreSQL and GraphQL services. Collaborate on API design, testing, and performance optimization.',
        skillsRequired: ['TypeScript', 'React', 'PostgreSQL', 'GraphQL', 'System Design'],
        postedAt: '2026-12-20T09:00:00.000Z',
        status: 'Interview Scheduled',
        saved: true,
      },
      {
        id: 'job-2',
        title: 'Software Engineer I — Frontend',
        company: 'ClearGrid Analytics',
        location: 'Remote',
        matchScore: 84,
        jdText:
          'Own responsive data workflows with React, TypeScript, and REST APIs. Focus on accessibility, reliable component contracts, and automated testing.',
        skillsRequired: ['React', 'TypeScript', 'REST APIs', 'Testing'],
        postedAt: '2026-12-19T12:30:00.000Z',
        status: 'Applied',
        saved: true,
      },
      {
        id: 'job-3',
        title: 'Backend Platform Engineer (Grad)',
        company: 'Verdant Cloud',
        location: 'Hyderabad (Hybrid)',
        matchScore: 76,
        jdText:
          'Develop resilient Node.js microservices packaged in Docker with PostgreSQL storage, observability hooks, and automated CI tests.',
        skillsRequired: ['Node.js', 'REST APIs', 'Docker', 'PostgreSQL', 'Testing'],
        postedAt: '2026-12-18T15:15:00.000Z',
        status: 'Saved',
        saved: true,
      },
      {
        id: 'job-4',
        title: 'Product Engineer — Web',
        company: 'Meridian Notes',
        location: 'Bengaluru (Onsite)',
        matchScore: 79,
        jdText:
          'Ship minimalist editor features end-to-end with React, TypeScript, local-first storage, and tight latency budgets.',
        skillsRequired: ['React', 'TypeScript', 'Performance', 'UX Architecture'],
        postedAt: '2026-12-17T08:00:00.000Z',
        status: 'New',
        saved: false,
      },
    ],
    applications: [
      {
        id: 'app-1',
        jobId: 'job-1',
        company: 'KitePay Systems',
        role: 'Associate Full-Stack Engineer',
        stage: 'Interview Scheduled',
        updatedAt: '2026-12-21T11:00:00.000Z',
        notes:
          'Technical round scheduled for Friday covering React state and SQL indexing.',
      },
      {
        id: 'app-2',
        jobId: 'job-2',
        company: 'ClearGrid Analytics',
        role: 'Software Engineer I — Frontend',
        stage: 'Applied',
        updatedAt: '2026-12-20T16:45:00.000Z',
        notes: 'Submitted tailored Classic resume (ATS 86).',
      },
      {
        id: 'app-3',
        jobId: 'job-3',
        company: 'Verdant Cloud',
        role: 'Backend Platform Engineer (Grad)',
        stage: 'Saved',
        updatedAt: '2026-12-19T10:15:00.000Z',
        notes: 'Review Docker testing patterns before applying.',
      },
    ],
    jdAnalyses: [
      {
        id: 'jda-1',
        jobId: 'job-1',
        company: 'KitePay Systems',
        role: 'Associate Full-Stack Engineer',
        jdText:
          'Build merchant dashboard interfaces in React and TypeScript backed by PostgreSQL and GraphQL services.',
        extractedSkills: {
          core: ['TypeScript', 'React', 'PostgreSQL', 'System Design'],
          tools: ['GraphQL', 'Git'],
          soft: ['Cross-functional Collaboration'],
        },
        roundMapping: [
          {
            round: 'Round 1',
            focus: 'DSA & JavaScript Fundamentals',
            duration: '60 min',
          },
          {
            round: 'Round 2',
            focus: 'React + API Architecture',
            duration: '60 min',
          },
          {
            round: 'Round 3',
            focus: 'Hiring Manager & System Trade-offs',
            duration: '45 min',
          },
        ],
        checklist: [
          { id: 'c1', task: 'Revise PostgreSQL composite indexing', done: true },
          {
            id: 'c2',
            task: 'Practice GraphQL schema & N+1 mitigation',
            done: false,
          },
          {
            id: 'c3',
            task: 'Walk through checkout bundle optimization story',
            done: true,
          },
        ],
        plan7Days: [
          {
            day: 1,
            focus: 'SQL & Indexing',
            tasks: ['Explain B-tree vs hash indexes'],
          },
          {
            day: 2,
            focus: 'React Performance',
            tasks: ['Memoization & splitting patterns'],
          },
          {
            day: 3,
            focus: 'GraphQL Basics',
            tasks: ['Queries, mutations, batching'],
          },
          {
            day: 4,
            focus: 'System Design Lite',
            tasks: ['Design merchant ledger feed'],
          },
          { day: 5, focus: 'DSA Drill', tasks: ['Hashmaps, intervals, BFS'] },
          {
            day: 6,
            focus: 'Behavioral Prep',
            tasks: ['Structure 3 STAR stories'],
          },
          {
            day: 7,
            focus: 'Mock Review',
            tasks: ['Timed full round simulation'],
          },
        ],
        questions: [
          'How do you avoid unnecessary re-renders in large React tables?',
          'How would you diagnose a slow PostgreSQL query in production?',
          'When would you pick REST over GraphQL for a merchant dashboard?',
        ],
        baseScore: 78,
        finalScore: computeJdFinalScore(78, jdAnalysis1Confidence),
        skillConfidenceMap: jdAnalysis1Confidence,
        updatedAt: '2026-12-21T10:00:00.000Z',
      },
      {
        id: 'jda-2',
        jobId: 'job-3',
        company: 'Verdant Cloud',
        role: 'Backend Platform Engineer (Grad)',
        jdText:
          'Develop resilient Node.js microservices packaged in Docker with PostgreSQL storage and automated CI tests.',
        extractedSkills: {
          core: ['Node.js', 'REST APIs', 'PostgreSQL'],
          tools: ['Docker', 'Testing'],
          soft: ['Ownership'],
        },
        roundMapping: [
          { round: 'Round 1', focus: 'Node.js & API Design', duration: '60 min' },
          {
            round: 'Round 2',
            focus: 'Debugging & Reliability',
            duration: '60 min',
          },
        ],
        checklist: [
          {
            id: 'c4',
            task: 'Review idempotent REST endpoint design',
            done: true,
          },
          {
            id: 'c5',
            task: 'Write sample multi-stage Dockerfile',
            done: false,
          },
        ],
        plan7Days: [
          {
            day: 1,
            focus: 'REST Contracts',
            tasks: ['Pagination & error codes'],
          },
          {
            day: 2,
            focus: 'Docker Basics',
            tasks: ['Layer caching & healthchecks'],
          },
          {
            day: 3,
            focus: 'Testing',
            tasks: ['Integration tests with mocked DB'],
          },
          {
            day: 4,
            focus: 'Node Event Loop',
            tasks: ['Async error handling'],
          },
          {
            day: 5,
            focus: 'Observability',
            tasks: ['Structured logging'],
          },
          {
            day: 6,
            focus: 'SQL Practice',
            tasks: ['Transactions & isolation levels'],
          },
          {
            day: 7,
            focus: 'Final Review',
            tasks: ['Revisit weak checklist items'],
          },
        ],
        questions: [
          'How do you design an idempotent retry-safe API endpoint?',
          'What causes Docker image bloat and how do you mitigate it?',
        ],
        baseScore: 72,
        finalScore: computeJdFinalScore(72, jdAnalysis2Confidence),
        skillConfidenceMap: jdAnalysis2Confidence,
        updatedAt: '2026-12-20T14:00:00.000Z',
      },
    ],
    dismissedNotificationIds: [],
    proof: {
      deploymentUrl: '',
      githubUrl: 'https://github.com/Razinshaz1/placementSuite',
      manualChecks: {
        jobTracker: false,
        jdAnalyzer: false,
        resumeBuilder: false,
        unifiedDashboard: false,
        applicationPipeline: false,
        placementScore: false,
      },
    },
    lastActivity: timestamp,
  };

  return {
    ...base,
    readinessScore: computeReadinessScore(base),
  };
}
