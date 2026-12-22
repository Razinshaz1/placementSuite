/**
 * The Placement Suite — Automated Daily Job Fetch & Email Digest
 * Runtime: Node.js 20+ (built-in fetch, zero external dependencies)
 *
 * Required env vars:
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY
 *   RESEND_API_KEY
 *   DIGEST_TO_EMAIL
 */

const REMOTIVE_API_URL = 'https://remotive.com/api/remote-jobs?limit=30';
const RESEND_API_URL = 'https://api.resend.com/emails';
const DEFAULT_ROW_ID = 'default';
const MAX_STORED_JOBS = 100;
const DAY_MS = 24 * 60 * 60 * 1000;
const INACTIVE_THRESHOLD_MS = 72 * 60 * 60 * 1000;

const STAGE_PROGRESS_POINTS = {
  Saved: 20,
  Applied: 45,
  'Interview Scheduled': 70,
  'Interview Completed': 85,
  Offer: 100,
  Rejected: 30,
};

function requireEnv(name) {
  const value = (process.env[name] ?? '').trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function clampScore(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function average(values) {
  if (values.length === 0) return 0;
  return values.reduce((acc, item) => acc + item, 0) / values.length;
}

function normalizeText(value) {
  return String(value ?? '').trim().toLowerCase();
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtml(html) {
  return String(html ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(haystackLower, term) {
  const clean = normalizeText(term);
  if (!clean) return false;
  const pattern = new RegExp(`(^|[^a-z0-9+])${escapeRegExp(clean)}([^a-z0-9+#]|$)`, 'i');
  return pattern.test(haystackLower);
}

function createDefaultState(nowIso) {
  return {
    preferences: {
      targetRoles: [],
      preferredLocations: [],
      minSalary: '',
      experienceLevel: 'Fresher',
      workMode: 'Any',
    },
    resumeData: {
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
      skills: { technical: [], soft: [], tools: [] },
      template: 'Classic',
      themeColor: '#2563EB',
      atsScore: 0,
    },
    jobMatches: [],
    applications: [],
    jdAnalyses: [],
    readinessScore: {
      total: 0,
      breakdown: {
        jobMatchQuality: 0,
        jdSkillAlignment: 0,
        resumeAtsScore: 0,
        applicationProgress: 0,
        practiceCompletion: 0,
      },
    },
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
    lastActivity: nowIso,
  };
}

function collectResumeSkills(resumeData) {
  const skills = resumeData?.skills ?? {};
  return [
    ...(Array.isArray(skills.technical) ? skills.technical : []),
    ...(Array.isArray(skills.tools) ? skills.tools : []),
    ...(Array.isArray(skills.soft) ? skills.soft : []),
  ]
    .map((s) => String(s).trim())
    .filter(Boolean);
}

function computeMatchScore(job, resumeSkills, targetRoles) {
  const titleLower = normalizeText(job.title);
  const tagsList = Array.isArray(job.tags) ? job.tags.map(String) : [];
  const tagsLower = tagsList.map(normalizeText).join(' ');
  const descLower = normalizeText(job.plainDescription);
  const fullHaystack = `${titleLower} ${tagsLower} ${descLower}`;

  // 1) Skill match component (0–65 pts)
  let skillPoints = 20;
  if (resumeSkills.length > 0) {
    let matchedCount = 0;
    for (const skill of resumeSkills) {
      if (containsTerm(fullHaystack, skill)) {
        matchedCount += 1;
      }
    }
    const denominator = Math.min(resumeSkills.length, 8);
    skillPoints = Math.round((Math.min(matchedCount, denominator) / denominator) * 65);
  } else if (tagsList.length > 0) {
    skillPoints = 25;
  }

  // 2) Target role match component (0–35 pts)
  let rolePoints = 15;
  if (targetRoles.length > 0) {
    let bestRoleScore = 0;
    for (const role of targetRoles) {
      const roleLower = normalizeText(role);
      if (!roleLower) continue;
      if (titleLower.includes(roleLower)) {
        bestRoleScore = Math.max(bestRoleScore, 35);
      } else {
        const tokens = roleLower
          .split(/[^a-z0-9]+/)
          .filter((t) => t.length >= 3 && !['the', 'and', 'for', 'with'].includes(t));
        if (tokens.length > 0) {
          const hitCount = tokens.filter(
            (token) => titleLower.includes(token) || tagsLower.includes(token),
          ).length;
          const partial = Math.round((hitCount / tokens.length) * 30);
          bestRoleScore = Math.max(bestRoleScore, partial);
        }
      }
    }
    rolePoints = bestRoleScore;
  }

  return clampScore(Math.max(25, skillPoints + rolePoints));
}

function matchesTargetRolesLoosely(job, targetRoles) {
  if (targetRoles.length === 0) return true;
  const haystack = normalizeText(
    `${job.title} ${(job.tags ?? []).join(' ')} ${job.category ?? ''}`,
  );
  const tokens = targetRoles
    .flatMap((role) => normalizeText(role).split(/[^a-z0-9]+/))
    .filter((token) => token.length >= 3 && !['the', 'and', 'for', 'with', 'engineer'].includes(token));

  if (tokens.length === 0) return true;
  return tokens.some((token) => haystack.includes(token));
}

function computeJdSkillAlignment(jdAnalyses, resumeSkillSet) {
  if (!Array.isArray(jdAnalyses) || jdAnalyses.length === 0) return 0;

  let total = 0;
  let matched = 0;
  for (const analysis of jdAnalyses) {
    const extracted = analysis?.extractedSkills ?? {};
    const skills = [
      ...(Array.isArray(extracted.core) ? extracted.core : []),
      ...(Array.isArray(extracted.tools) ? extracted.tools : []),
      ...(Array.isArray(extracted.soft) ? extracted.soft : []),
    ];
    const unique = new Set(skills.map(normalizeText).filter(Boolean));
    total += unique.size;
    for (const skill of unique) {
      if (resumeSkillSet.has(skill)) matched += 1;
    }
  }

  return total === 0 ? 0 : clampScore((matched / total) * 100);
}

function computePracticeCompletion(jdAnalyses) {
  if (!Array.isArray(jdAnalyses) || jdAnalyses.length === 0) return 0;
  let total = 0;
  let completed = 0;
  for (const analysis of jdAnalyses) {
    const checklist = Array.isArray(analysis?.checklist) ? analysis.checklist : [];
    total += checklist.length;
    for (const item of checklist) {
      if (item?.done) completed += 1;
    }
    const map = analysis?.skillConfidenceMap;
    if (map && typeof map === 'object') {
      const vals = Object.values(map);
      total += vals.length;
      for (const v of vals) {
        if (v === 'know') completed += 1;
      }
    }
  }
  return total === 0 ? 0 : clampScore((completed / total) * 100);
}

function computeReadinessScore(state) {
  const jobMatches = Array.isArray(state.jobMatches) ? state.jobMatches : [];
  const jdAnalyses = Array.isArray(state.jdAnalyses) ? state.jdAnalyses : [];
  const applications = Array.isArray(state.applications) ? state.applications : [];
  const resumeSkills = new Set(
    collectResumeSkills(state.resumeData).map(normalizeText).filter(Boolean),
  );

  const topFive = [...jobMatches]
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    .slice(0, 5)
    .map((j) => clampScore(j.matchScore ?? 0));

  const jobMatchQuality = clampScore(average(topFive));
  const jdSkillAlignment = computeJdSkillAlignment(jdAnalyses, resumeSkills);
  const resumeAtsScore = clampScore(state.resumeData?.atsScore ?? 0);
  const applicationProgress =
    applications.length === 0
      ? 0
      : clampScore(
          Math.max(
            ...applications.map(
              (app) => STAGE_PROGRESS_POINTS[app.stage] ?? 0,
            ),
          ),
        );
  const practiceCompletion = computePracticeCompletion(jdAnalyses);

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

function buildNudges(state, prevLastActivityIso, nowMs) {
  const nudges = [];
  const atsScore = clampScore(state.resumeData?.atsScore ?? 0);
  const resumeSkillSet = new Set(
    collectResumeSkills(state.resumeData).map(normalizeText).filter(Boolean),
  );

  if (atsScore < 70) {
    nudges.push({
      priority: 'High',
      text: `Resume ATS score is ${atsScore}/100 (below 70). Complete basics or add missing skills to improve shortlist odds.`,
    });
  }

  const lastActivityMs = Date.parse(prevLastActivityIso ?? '');
  if (!Number.isNaN(lastActivityMs) && nowMs - lastActivityMs >= INACTIVE_THRESHOLD_MS) {
    const days = Math.floor((nowMs - lastActivityMs) / DAY_MS);
    nudges.push({
      priority: 'Info',
      text: `No placement activity recorded for ${days} days. Review today's matches or move a saved job forward.`,
    });
  }

  const analyzedIds = new Set(
    (state.jdAnalyses ?? []).map((a) => a.jobId).filter(Boolean),
  );
  const savedIds = new Set(
    (state.applications ?? []).map((a) => a.jobId).filter(Boolean),
  );
  const highMatches = (state.jobMatches ?? []).filter(
    (j) =>
      (j.matchScore ?? 0) >= 80 &&
      !analyzedIds.has(j.id) &&
      !savedIds.has(j.id) &&
      j.status !== 'Saved',
  );
  if (highMatches.length > 0) {
    nudges.push({
      priority: 'High',
      text: `${highMatches.length} high-match job(s) (80%+) haven't been saved or analyzed yet.`,
    });
  }

  const missingCount = (state.jdAnalyses ?? []).reduce((acc, analysis) => {
    const extracted = analysis?.extractedSkills ?? {};
    const skills = [
      ...(Array.isArray(extracted.core) ? extracted.core : []),
      ...(Array.isArray(extracted.tools) ? extracted.tools : []),
      ...(Array.isArray(extracted.soft) ? extracted.soft : []),
    ];
    const hasMissing = skills.some(
      (s) => s && !resumeSkillSet.has(normalizeText(s)),
    );
    return acc + (hasMissing ? 1 : 0);
  }, 0);

  if (missingCount > 0) {
    nudges.push({
      priority: 'Medium',
      text: `${missingCount} analyzed JD(s) still have missing skills not listed on your resume.`,
    });
  }

  const interviews = (state.applications ?? []).filter(
    (app) => app.stage === 'Interview Scheduled',
  );
  if (interviews.length > 0) {
    nudges.push({
      priority: 'High',
      text: `${interviews.length} scheduled interview(s) in your pipeline — review notes and prep checklists.`,
    });
  }

  return nudges;
}

function buildDigestHtml({
  readinessScore,
  atsScore,
  topJobs,
  newJobsCount,
  nudges,
  dateLabel,
}) {
  const jobRows = topJobs
    .map((job) => {
      const scoreColor = job.matchScore >= 80 ? '#059669' : '#2563EB';
      const scoreBg = job.matchScore >= 80 ? '#ECFDF5' : '#EFF6FF';
      const applyLink = job.applyUrl
        ? `<a href="${escapeHtml(job.applyUrl)}" style="display:inline-block;padding:6px 12px;background:#2563EB;color:#FFFFFF;text-decoration:none;border-radius:6px;font-size:12px;font-weight:600;">Apply &rarr;</a>`
        : '';

      return `
        <tr>
          <td style="padding:14px 16px;border-bottom:1px solid #E2E8F0;vertical-align:top;">
            <div style="font-size:15px;font-weight:700;color:#0F172A;margin-bottom:3px;">${escapeHtml(job.title)}</div>
            <div style="font-size:13px;color:#475569;margin-bottom:8px;">${escapeHtml(job.company)} &middot; ${escapeHtml(job.location)}</div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${scoreBg};color:${scoreColor};font-size:12px;font-weight:700;">${job.matchScore}% match</span>
              ${job.isNew ? '<span style="display:inline-block;padding:3px 8px;border-radius:999px;background:#F1F5F9;color:#334155;font-size:11px;font-weight:600;margin-left:6px;">NEW</span>' : ''}
            </div>
          </td>
          <td style="padding:14px 16px;border-bottom:1px solid #E2E8F0;text-align:right;vertical-align:middle;white-space:nowrap;">
            ${applyLink}
          </td>
        </tr>`;
    })
    .join('');

  const nudgeRows =
    nudges.length === 0
      ? `<p style="margin:0;font-size:13px;color:#059669;font-weight:500;">All clear — no active nudges today.</p>`
      : `<ul style="margin:0;padding-left:18px;color:#334155;font-size:13px;line-height:1.6;">
          ${nudges
            .map((n) => {
              const badgeColor =
                n.priority === 'High'
                  ? '#DC2626'
                  : n.priority === 'Medium'
                    ? '#B45309'
                    : '#475569';
              return `<li style="margin-bottom:6px;"><strong style="color:${badgeColor};">[${escapeHtml(n.priority)}]</strong> ${escapeHtml(n.text)}</li>`;
            })
            .join('')}
        </ul>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Your Daily Placement Digest</title>
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#F8FAFC;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0F172A;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:24px;background:#0F172A;color:#FFFFFF;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#93C5FD;margin-bottom:6px;">The Placement Suite &middot; ${escapeHtml(dateLabel)}</div>
          <h1 style="margin:0;font-size:22px;font-weight:700;line-height:1.25;">Your Daily Placement Digest</h1>
          <p style="margin:6px 0 0 0;font-size:13px;color:#CBD5E1;">${newJobsCount} new remote job${newJobsCount === 1 ? '' : 's'} added to your pipeline today.</p>
        </td>
      </tr>

      <tr>
        <td style="padding:20px 24px;border-bottom:1px solid #E2E8F0;background:#F8FAFC;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td width="50%" style="padding-right:8px;">
                <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:8px;padding:14px;">
                  <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:#64748B;letter-spacing:0.05em;">Placement Score</div>
                  <div style="font-size:26px;font-weight:700;color:#2563EB;margin-top:4px;">${readinessScore.total} <span style="font-size:13px;font-weight:500;color:#64748B;">/ 100</span></div>
                </div>
              </td>
              <td width="50%" style="padding-left:8px;">
                <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:8px;padding:14px;">
                  <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:#64748B;letter-spacing:0.05em;">Resume ATS Score</div>
                  <div style="font-size:26px;font-weight:700;color:${atsScore >= 70 ? '#059669' : '#DC2626'};margin-top:4px;">${atsScore} <span style="font-size:13px;font-weight:500;color:#64748B;">/ 100</span></div>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding:24px 24px 8px 24px;">
          <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#0F172A;">Top 5 Job Matches</h2>
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
            ${
              jobRows ||
              '<tr><td style="padding:16px;font-size:13px;color:#64748B;">No matching jobs found today.</td></tr>'
            }
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding:20px 24px 24px 24px;">
          <h2 style="margin:0 0 10px 0;font-size:16px;font-weight:700;color:#0F172A;">Active Nudges</h2>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px 16px;">
            ${nudgeRows}
          </div>
        </td>
      </tr>

      <tr>
        <td style="padding:16px 24px;border-top:1px solid #E2E8F0;background:#F8FAFC;font-size:12px;color:#64748B;text-align:center;">
          Sent automatically by The Placement Suite &middot; Source: Remotive Remote Jobs API &middot; Synced with Supabase
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function fetchSupabaseState(supabaseUrl, supabaseKey) {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const url = `${baseUrl}/rest/v1/placement_state?id=eq.${encodeURIComponent(DEFAULT_ROW_ID)}&select=state`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase fetch failed (${response.status}): ${body}`);
  }

  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length === 0 || !rows[0]?.state) {
    return null;
  }
  return rows[0].state;
}

async function upsertSupabaseState(supabaseUrl, supabaseKey, state, nowIso) {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const url = `${baseUrl}/rest/v1/placement_state?on_conflict=id`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify([
      {
        id: DEFAULT_ROW_ID,
        state,
        updated_at: nowIso,
      },
    ]),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase upsert failed (${response.status}): ${body}`);
  }
}

async function fetchRemotiveJobs() {
  const response = await fetch(REMOTIVE_API_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Remotive API fetch failed (${response.status}): ${body}`);
  }

  const payload = await response.json();
  return Array.isArray(payload?.jobs) ? payload.jobs : [];
}

async function sendResendEmail(apiKey, toEmail, html) {
  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Placement Suite <onboarding@resend.dev>',
      to: [toEmail],
      subject: 'Your Daily Placement Digest — Top Job Matches',
      html,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend API send failed (${response.status}): ${body}`);
  }

  return response.json();
}

async function main() {
  const supabaseUrl = requireEnv('SUPABASE_URL');
  const supabaseAnonKey = requireEnv('SUPABASE_ANON_KEY');
  const resendApiKey = requireEnv('RESEND_API_KEY');
  const digestToEmail = requireEnv('DIGEST_TO_EMAIL');

  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();
  const dateLabel = now.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  console.log('[daily-digest] Starting daily job fetch & email digest...');

  // 1) Load state from Supabase
  const remoteState = await fetchSupabaseState(supabaseUrl, supabaseAnonKey);
  const currentState = remoteState ?? createDefaultState(nowIso);
  const prevLastActivityIso = currentState.lastActivity;

  const targetRoles = Array.isArray(currentState.preferences?.targetRoles)
    ? currentState.preferences.targetRoles.filter(Boolean)
    : [];
  const resumeSkills = collectResumeSkills(currentState.resumeData);
  const existingJobs = Array.isArray(currentState.jobMatches)
    ? currentState.jobMatches
    : [];
  const existingIds = new Set(existingJobs.map((job) => job.id));

  console.log(
    `[daily-digest] Loaded state (existingJobs=${existingJobs.length}, resumeSkills=${resumeSkills.length}, targetRoles=${targetRoles.length})`,
  );

  // 2) Fetch live remote jobs from Remotive
  const rawJobs = await fetchRemotiveJobs();
  console.log(`[daily-digest] Fetched ${rawJobs.length} job(s) from Remotive.`);

  const filteredRaw = rawJobs.filter((job) =>
    matchesTargetRolesLoosely(job, targetRoles),
  );
  const candidateJobs = filteredRaw.length > 0 ? filteredRaw : rawJobs;

  const applyUrlById = new Map();
  const newJobRecords = [];

  for (const raw of candidateJobs) {
    if (!raw?.id || !raw?.title) continue;
    const id = `remotive-${raw.id}`;
    const plainDescription = stripHtml(raw.description).slice(0, 1200);
    const applyUrl = typeof raw.url === 'string' ? raw.url : '';
    applyUrlById.set(id, applyUrl);

    if (existingIds.has(id)) continue;

    const tags = Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
      : [];
    const matchScore = computeMatchScore(
      { title: raw.title, tags, plainDescription },
      resumeSkills,
      targetRoles,
    );

    newJobRecords.push({
      id,
      title: String(raw.title).trim(),
      company: String(raw.company_name ?? 'Unknown Company').trim(),
      location: String(raw.candidate_required_location ?? 'Remote').trim() || 'Remote',
      matchScore,
      jdText: plainDescription,
      skillsRequired: tags,
      postedAt:
        typeof raw.publication_date === 'string' && raw.publication_date
          ? new Date(raw.publication_date).toISOString()
          : nowIso,
      status: 'New',
    });
    existingIds.add(id);
  }

  // Merge unique new jobs into placementSuiteState.jobMatches
  const mergedJobs = [...newJobRecords, ...existingJobs].slice(0, MAX_STORED_JOBS);

  const nextStateBase = {
    ...currentState,
    jobMatches: mergedJobs,
    lastActivity: currentState.lastActivity ?? nowIso,
  };
  const nextReadinessScore = computeReadinessScore(nextStateBase);
  const updatedState = {
    ...nextStateBase,
    readinessScore: nextReadinessScore,
  };

  console.log(
    `[daily-digest] Merged ${newJobRecords.length} new job(s) (total=${mergedJobs.length}, Placement Score=${nextReadinessScore.total}/100).`,
  );

  // 3) Persist updated state back to Supabase
  await upsertSupabaseState(supabaseUrl, supabaseAnonKey, updatedState, nowIso);
  console.log('[daily-digest] Updated placement_state row (id=default) in Supabase.');

  // 4) Rank Top 5 digest jobs (prefer newly added high matches, then overall highest)
  const newIdsSet = new Set(newJobRecords.map((j) => j.id));
  const digestJobs = [...mergedJobs]
    .sort((a, b) => {
      const scoreDiff = (b.matchScore ?? 0) - (a.matchScore ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return (newIdsSet.has(b.id) ? 1 : 0) - (newIdsSet.has(a.id) ? 1 : 0);
    })
    .slice(0, 5)
    .map((job) => ({
      ...job,
      isNew: newIdsSet.has(job.id),
      applyUrl: applyUrlById.get(job.id) ?? '',
    }));

  const nudges = buildNudges(updatedState, prevLastActivityIso, nowMs);
  const html = buildDigestHtml({
    readinessScore: nextReadinessScore,
    atsScore: clampScore(updatedState.resumeData?.atsScore ?? 0),
    topJobs: digestJobs,
    newJobsCount: newJobRecords.length,
    nudges,
    dateLabel,
  });

  // 5) Send digest via Resend
  const emailResult = await sendResendEmail(resendApiKey, digestToEmail, html);
  console.log(
    `[daily-digest] Digest email sent successfully (resendId=${emailResult?.id ?? 'ok'}).`,
  );
}

main().catch((error) => {
  console.error(
    `[daily-digest] Fatal error: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
