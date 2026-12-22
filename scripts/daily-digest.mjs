/**
 * The Placement Suite — Automated Multi-Source Daily Job Fetch & Email Digest
 * Runtime: Node.js 20+ (built-in fetch, zero external dependencies)
 *
 * Required env vars:
 *   SUPABASE_URL
 *   RESEND_API_KEY
 *   DIGEST_TO_EMAIL
 *   SUPABASE_SERVICE_ROLE_KEY (preferred for RLS) OR SUPABASE_ANON_KEY
 *
 * Optional env vars:
 *   DIGEST_USER_ID (defaults to 'default')
 *   ADZUNA_APP_ID + ADZUNA_APP_KEY (enables India-specific Adzuna feed)
 */

const REMOTIVE_API_URL = 'https://remotive.com/api/remote-jobs?limit=30';
const ARBEITNOW_API_URL = 'https://www.arbeitnow.com/api/job-board-api';
const RESEND_API_URL = 'https://api.resend.com/emails';
const MAX_STORED_JOBS = 120;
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

function getSupabaseKey() {
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (serviceKey) {
    return { key: serviceKey, mode: 'service_role' };
  }
  const anonKey = (process.env.SUPABASE_ANON_KEY ?? '').trim();
  if (anonKey) {
    return { key: anonKey, mode: 'anon' };
  }
  throw new Error(
    'Missing required Supabase key: set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY',
  );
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

function toIsoSafe(rawDate, fallbackIso) {
  if (typeof rawDate === 'number' && Number.isFinite(rawDate)) {
    const ms = rawDate < 1e12 ? rawDate * 1000 : rawDate;
    return new Date(ms).toISOString();
  }
  if (typeof rawDate === 'string' && rawDate.trim()) {
    const parsed = Date.parse(rawDate);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return fallbackIso;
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
  const tagsList = Array.isArray(job.skillsRequired)
    ? job.skillsRequired.map(String)
    : [];
  const tagsLower = tagsList.map(normalizeText).join(' ');
  const descLower = normalizeText(job.jdText);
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
    skillPoints = Math.round(
      (Math.min(matchedCount, denominator) / denominator) * 65,
    );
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

function getSourceBadgeColors(source) {
  if (source === 'Remotive') return { bg: '#EFF6FF', color: '#1D4ED8' };
  if (source === 'Arbeitnow') return { bg: '#FFFBEB', color: '#B45309' };
  if (source === 'Adzuna') return { bg: '#ECFDF5', color: '#047857' };
  return { bg: '#F1F5F9', color: '#334155' };
}

function buildDigestHtml({
  readinessScore,
  atsScore,
  topJobs,
  newJobsCount,
  sourceCounts,
  nudges,
  dateLabel,
}) {
  const sourceSummary = Object.entries(sourceCounts)
    .map(([name, count]) => `${name}: ${count}`)
    .join(' &middot; ');

  const jobRows = topJobs
    .map((job) => {
      const scoreColor = job.matchScore >= 80 ? '#059669' : '#2563EB';
      const scoreBg = job.matchScore >= 80 ? '#ECFDF5' : '#EFF6FF';
      const src = job.source || 'Job Feed';
      const srcColors = getSourceBadgeColors(src);
      const applyLink = job.applyUrl
        ? `<a href="${escapeHtml(job.applyUrl)}" style="display:inline-block;padding:6px 12px;background:#2563EB;color:#FFFFFF;text-decoration:none;border-radius:6px;font-size:12px;font-weight:600;">Apply &rarr;</a>`
        : '';

      return `
        <tr>
          <td style="padding:14px 16px;border-bottom:1px solid #E2E8F0;vertical-align:top;">
            <div style="font-size:15px;font-weight:700;color:#0F172A;margin-bottom:3px;">${escapeHtml(job.title)}</div>
            <div style="font-size:13px;color:#475569;margin-bottom:8px;">${escapeHtml(job.company)} &middot; ${escapeHtml(job.location)}</div>
            <div>
              <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${scoreBg};color:${scoreColor};font-size:12px;font-weight:700;">${job.matchScore}% match</span>
              <span style="display:inline-block;padding:3px 9px;border-radius:999px;background:${srcColors.bg};color:${srcColors.color};font-size:11px;font-weight:700;margin-left:6px;">${escapeHtml(src)}</span>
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
          <p style="margin:6px 0 0 0;font-size:13px;color:#CBD5E1;">${newJobsCount} new unique job${newJobsCount === 1 ? '' : 's'} merged today${sourceSummary ? ` (${sourceSummary})` : ''}.</p>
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
          <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#0F172A;">Top 5 Overall Job Matches</h2>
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
          Sent automatically by The Placement Suite &middot; Multi-source feed (Remotive, Arbeitnow${sourceCounts.Adzuna ? ', Adzuna' : ''}) &middot; Synced with Supabase
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function fetchSupabaseRow(supabaseUrl, supabaseKey, rowId) {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const url = `${baseUrl}/rest/v1/placement_state?id=eq.${encodeURIComponent(rowId)}&select=state,email`;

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
  if (!Array.isArray(rows) || rows.length === 0) {
    return { state: null, email: null };
  }
  return {
    state: rows[0]?.state ?? null,
    email: rows[0]?.email ?? null,
  };
}

async function upsertSupabaseRow(supabaseUrl, supabaseKey, rowId, email, state, nowIso) {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const url = `${baseUrl}/rest/v1/placement_state?on_conflict=id`;

  const record = {
    id: rowId,
    state,
    updated_at: nowIso,
  };
  if (email) {
    record.email = email;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify([record]),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase upsert failed (${response.status}): ${body}`);
  }
}

async function fetchRemotiveJobs(nowIso) {
  const response = await fetch(REMOTIVE_API_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Remotive API failed (${response.status})`);
  }
  const payload = await response.json();
  const raw = Array.isArray(payload?.jobs) ? payload.jobs : [];

  return raw
    .filter((item) => item?.id && item?.title)
    .map((item) => ({
      id: `remotive-${item.id}`,
      title: String(item.title).trim(),
      company: String(item.company_name ?? 'Unknown Company').trim(),
      location:
        String(item.candidate_required_location ?? 'Remote').trim() || 'Remote',
      jdText: stripHtml(item.description).slice(0, 1200),
      skillsRequired: Array.isArray(item.tags)
        ? item.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
        : [],
      postedAt: toIsoSafe(item.publication_date, nowIso),
      status: 'New',
      source: 'Remotive',
      applyUrl: typeof item.url === 'string' ? item.url : '',
    }));
}

async function fetchArbeitnowJobs(nowIso) {
  const response = await fetch(ARBEITNOW_API_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Arbeitnow API failed (${response.status})`);
  }
  const payload = await response.json();
  const raw = Array.isArray(payload?.data) ? payload.data : [];

  return raw
    .slice(0, 30)
    .filter((item) => item?.slug && item?.title)
    .map((item) => ({
      id: `arbeitnow-${item.slug}`,
      title: String(item.title).trim(),
      company: String(item.company_name ?? 'Unknown Company').trim(),
      location: item.remote
        ? `${String(item.location ?? '').trim() || 'Europe'} (Remote)`
        : String(item.location ?? 'Remote').trim() || 'Remote',
      jdText: stripHtml(item.description).slice(0, 1200),
      skillsRequired: Array.isArray(item.tags)
        ? item.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
        : [],
      postedAt: toIsoSafe(item.created_at, nowIso),
      status: 'New',
      source: 'Arbeitnow',
      applyUrl: typeof item.url === 'string' ? item.url : '',
    }));
}

async function fetchAdzunaJobs(appId, appKey, targetRoles, nowIso) {
  const role =
    targetRoles.length > 0 && targetRoles[0].trim()
      ? targetRoles[0].trim()
      : 'software developer';
  const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}&results_per_page=20&what=${encodeURIComponent(role)}`;

  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Adzuna API failed (${response.status})`);
  }
  const payload = await response.json();
  const raw = Array.isArray(payload?.results) ? payload.results : [];

  return raw
    .filter((item) => item?.id && item?.title)
    .map((item) => ({
      id: `adzuna-${item.id}`,
      title: String(item.title).trim(),
      company: String(item.company?.display_name ?? 'Unknown Company').trim(),
      location: String(item.location?.display_name ?? 'India').trim() || 'India',
      jdText: stripHtml(item.description).slice(0, 1200),
      skillsRequired: item.category?.label
        ? [String(item.category.label).trim()]
        : [],
      postedAt: toIsoSafe(item.created, nowIso),
      status: 'New',
      source: 'Adzuna',
      applyUrl: typeof item.redirect_url === 'string' ? item.redirect_url : '',
    }));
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
  const { key: supabaseKey, mode: keyMode } = getSupabaseKey();
  const resendApiKey = requireEnv('RESEND_API_KEY');
  const digestToEmail = requireEnv('DIGEST_TO_EMAIL');
  const digestUserId = (process.env.DIGEST_USER_ID ?? '').trim() || 'default';
  const adzunaAppId = (process.env.ADZUNA_APP_ID ?? '').trim();
  const adzunaAppKey = (process.env.ADZUNA_APP_KEY ?? '').trim();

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

  console.log(
    `[daily-digest] Starting multi-source digest (rowId=${digestUserId}, keyMode=${keyMode})...`,
  );

  // 1) Load user state from Supabase
  const { state: remoteState, email: rowEmail } = await fetchSupabaseRow(
    supabaseUrl,
    supabaseKey,
    digestUserId,
  );
  const currentState = remoteState ?? createDefaultState(nowIso);
  const prevLastActivityIso = currentState.lastActivity;

  const targetRoles = Array.isArray(currentState.preferences?.targetRoles)
    ? currentState.preferences.targetRoles.filter(Boolean)
    : [];
  const resumeSkills = collectResumeSkills(currentState.resumeData);
  const existingJobs = Array.isArray(currentState.jobMatches)
    ? currentState.jobMatches
    : [];
  const existingById = new Map(existingJobs.map((job) => [job.id, job]));

  console.log(
    `[daily-digest] Loaded state (existingJobs=${existingJobs.length}, resumeSkills=${resumeSkills.length}, targetRoles=${targetRoles.length})`,
  );

  // 2) Fetch all configured job sources concurrently
  const fetchTasks = [
    { name: 'Remotive', promise: fetchRemotiveJobs(nowIso) },
    { name: 'Arbeitnow', promise: fetchArbeitnowJobs(nowIso) },
  ];
  if (adzunaAppId && adzunaAppKey) {
    fetchTasks.push({
      name: 'Adzuna',
      promise: fetchAdzunaJobs(adzunaAppId, adzunaAppKey, targetRoles, nowIso),
    });
  } else {
    console.log(
      '[daily-digest] Adzuna skipped (ADZUNA_APP_ID / ADZUNA_APP_KEY not set).',
    );
  }

  const results = await Promise.allSettled(fetchTasks.map((t) => t.promise));
  const fetchedJobs = [];
  const sourceCounts = {};

  results.forEach((result, idx) => {
    const sourceName = fetchTasks[idx].name;
    if (result.status === 'fulfilled') {
      sourceCounts[sourceName] = result.value.length;
      fetchedJobs.push(...result.value);
      console.log(
        `[daily-digest] ${sourceName}: fetched ${result.value.length} job(s).`,
      );
    } else {
      sourceCounts[sourceName] = 0;
      console.error(
        `[daily-digest] ${sourceName} fetch failed: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`,
      );
    }
  });

  // 3) Normalize, score deterministically, deduplicate, and merge
  const newIds = new Set();
  const seenBatchIds = new Set();
  const newJobRecords = [];

  for (const job of fetchedJobs) {
    if (!job?.id || seenBatchIds.has(job.id)) continue;
    seenBatchIds.add(job.id);

    const existing = existingById.get(job.id);
    if (existing) {
      // Backfill source/applyUrl without overwriting status or losing existing entries.
      existingById.set(job.id, {
        ...existing,
        source: existing.source ?? job.source,
        applyUrl: existing.applyUrl || job.applyUrl,
      });
      continue;
    }

    const matchScore = computeMatchScore(job, resumeSkills, targetRoles);
    const record = {
      ...job,
      matchScore,
    };
    newIds.add(record.id);
    newJobRecords.push(record);
    existingById.set(record.id, record);
  }

  // Sort merged jobMatches by matchScore descending
  const mergedJobs = [...existingById.values()]
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    .slice(0, MAX_STORED_JOBS);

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
    `[daily-digest] Added ${newJobRecords.length} new unique job(s) (total=${mergedJobs.length}, Placement Score=${nextReadinessScore.total}/100).`,
  );

  // 4) Persist updated state back to Supabase
  await upsertSupabaseRow(
    supabaseUrl,
    supabaseKey,
    digestUserId,
    rowEmail,
    updatedState,
    nowIso,
  );
  console.log(
    `[daily-digest] Upserted placement_state row (id=${digestUserId}) in Supabase.`,
  );

  // 5) Build & send email with Top 5 overall matches + source badges
  const top5 = mergedJobs.slice(0, 5).map((job) => ({
    ...job,
    isNew: newIds.has(job.id),
  }));

  const nudges = buildNudges(updatedState, prevLastActivityIso, nowMs);
  const html = buildDigestHtml({
    readinessScore: nextReadinessScore,
    atsScore: clampScore(updatedState.resumeData?.atsScore ?? 0),
    topJobs: top5,
    newJobsCount: newJobRecords.length,
    sourceCounts,
    nudges,
    dateLabel,
  });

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
