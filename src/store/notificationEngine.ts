import type { PlacementSuiteState } from '../types/suite';
import {
  crossCheckSkillsWithResume,
  extractSkillsByCategory,
} from './skillEngine';

export type NotificationPriority = 'High' | 'Medium' | 'Info';

export type NotificationType =
  | 'high-match-job'
  | 'resume-below-70'
  | 'jd-missing-alignment'
  | 'interview-24h'
  | 'inactive-3d';

export interface SuiteNotification {
  id: string;
  type: NotificationType;
  priority: NotificationPriority;
  message: string;
  actionLabel: string;
  actionPath: string;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const INACTIVE_THRESHOLD_MS = 72 * HOUR_MS;

const UPCOMING_INTERVIEW_HINT =
  /\b(today|tomorrow|tonight|24\s*h|24\s*hr|24\s*hours|upcoming|scheduled for|this morning|this evening|next day)\b/i;

const PRIORITY_RANK: Record<NotificationPriority, number> = {
  High: 3,
  Medium: 2,
  Info: 1,
};

/**
 * Deterministic behavior-based notification engine.
 * Derives every nudge strictly from placementSuiteState — zero randomness.
 */
export function deriveNotifications(
  state: PlacementSuiteState,
  nowMs: number,
): SuiteNotification[] {
  const alerts: SuiteNotification[] = [];

  const analyzedJobIds = new Set(
    state.jdAnalyses.map((item) => item.jobId).filter(Boolean),
  );
  const savedJobIds = new Set(
    state.applications.map((item) => item.jobId).filter(Boolean),
  );

  // 1) New high match job found (matchScore >= 80, not analyzed and not saved)
  for (const job of state.jobMatches) {
    if (
      job.matchScore >= 80 &&
      !analyzedJobIds.has(job.id) &&
      !savedJobIds.has(job.id) &&
      job.status !== 'Saved'
    ) {
      alerts.push({
        id: `high-match:${job.id}`,
        type: 'high-match-job',
        priority: 'High',
        message: `New ${job.matchScore}% match found: ${job.title} at ${job.company} hasn't been analyzed or saved yet.`,
        actionLabel: 'Analyze JD',
        actionPath: `/analyze?jobId=${encodeURIComponent(job.id)}`,
      });
    }
  }

  // 2) Resume score below 70
  if (state.resumeData.atsScore < 70) {
    alerts.push({
      id: 'resume-below-70',
      type: 'resume-below-70',
      priority: 'High',
      message: `Resume ATS score is ${state.resumeData.atsScore}/100 (below 70). Complete basics or add missing skills.`,
      actionLabel: 'Improve Resume',
      actionPath: '/resume',
    });
  }

  // 3) JD analyzed but missing resume alignment
  for (const analysis of state.jdAnalyses) {
    const explicitSkills = [
      ...analysis.extractedSkills.core,
      ...analysis.extractedSkills.tools,
      ...analysis.extractedSkills.soft,
    ];
    const alignment = crossCheckSkillsWithResume(
      extractSkillsByCategory(analysis.jdText, explicitSkills),
      state.resumeData.skills,
    );
    if (alignment.missing.length > 0) {
      const preview = alignment.missing
        .slice(0, 2)
        .map((m) => m.skill)
        .join(', ');
      const extra =
        alignment.missing.length > 2
          ? ` +${alignment.missing.length - 2} more`
          : '';
      alerts.push({
        id: `jd-gap:${analysis.id}`,
        type: 'jd-missing-alignment',
        priority: 'Medium',
        message: `${analysis.role} at ${analysis.company} is missing ${alignment.missing.length} resume skill${alignment.missing.length === 1 ? '' : 's'} (${preview}${extra}).`,
        actionLabel: 'Align Resume',
        actionPath: analysis.jobId
          ? `/analyze?jobId=${encodeURIComponent(analysis.jobId)}`
          : '/analyze',
      });
    }
  }

  // 4) Interview in 24 hours ("Interview Scheduled" with recent update or upcoming note hint)
  for (const app of state.applications) {
    if (app.stage !== 'Interview Scheduled') continue;
    const updatedMs = Date.parse(app.updatedAt);
    const isWithin24h =
      !Number.isNaN(updatedMs) && Math.abs(nowMs - updatedMs) <= DAY_MS;
    const mentionsUpcoming = UPCOMING_INTERVIEW_HINT.test(app.notes);
    if (isWithin24h || mentionsUpcoming) {
      alerts.push({
        id: `interview-24h:${app.id}`,
        type: 'interview-24h',
        priority: 'High',
        message: `Upcoming interview for ${app.role} at ${app.company} — confirm notes and prep checklist.`,
        actionLabel: 'Open Tracker',
        actionPath: '/applications',
      });
    }
  }

  // 5) No activity for 3 days (>= 72 hours since lastActivity)
  const lastActivityMs = Date.parse(state.lastActivity);
  if (
    !Number.isNaN(lastActivityMs) &&
    nowMs - lastActivityMs >= INACTIVE_THRESHOLD_MS
  ) {
    const daysInactive = Math.floor((nowMs - lastActivityMs) / DAY_MS);
    alerts.push({
      id: 'inactive-3d',
      type: 'inactive-3d',
      priority: 'Info',
      message: `No placement activity for ${daysInactive} days. Review new job matches or move a saved application forward.`,
      actionLabel: 'Review Jobs',
      actionPath: '/jobs',
    });
  }

  return alerts.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
}

export function getNotificationSummary(
  state: PlacementSuiteState,
  nowMs: number,
): {
  all: SuiteNotification[];
  active: SuiteNotification[];
  dismissedCount: number;
} {
  const all = deriveNotifications(state, nowMs);
  const dismissedSet = new Set(state.dismissedNotificationIds);
  const active = all.filter((item) => !dismissedSet.has(item.id));
  return {
    all,
    active,
    dismissedCount: all.length - active.length,
  };
}
