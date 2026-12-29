import type {
  EducationEntry,
  ExperienceEntry,
  ProjectEntry,
  ResumeData,
  ResumeSkills,
} from '../types/suite';
import {
  extractSkillsByCategory,
  getSkillMetadata,
  SKILL_CATEGORY_ORDER,
} from './skillEngine';

type SectionName =
  | 'header'
  | 'summary'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'education'
  | 'other';

function makeId(prefix: string, idx: number): string {
  return `${prefix}-${Date.now().toString(36)}-${idx}`;
}

function detectSectionHeading(line: string): SectionName | null {
  const clean = line
    .replace(/[:\-–—_•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!clean || clean.length > 42 || clean.split(' ').length > 4) return null;

  if (/^(professional\s+)?(summary|profile|objective|about(\s+me)?)$/.test(clean)) {
    return 'summary';
  }
  if (/^(technical\s+)?(skills|core\s+competencies|tech\s+stack|technologies|skills\s+tools)$/.test(clean)) {
    return 'skills';
  }
  if (/^(work\s+|professional\s+)?(experience|employment|internships?)$/.test(clean)) {
    return 'experience';
  }
  if (/^(selected\s+|key\s+|academic\s+|personal\s+)?projects?$/.test(clean)) {
    return 'projects';
  }
  if (/^(education|academic(\s+background)?|qualifications)$/.test(clean)) {
    return 'education';
  }
  if (/^(certifications?|awards?|achievements?|languages?|publications?|interests?|references?)$/.test(clean)) {
    return 'other';
  }
  return null;
}

const DATE_RANGE_REGEX =
  /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*\d{4}|(?:19|20)\d{2})\s*(?:[-–—to]+)\s*((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*\d{4}|(?:19|20)\d{2}|present|current|now)/i;

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/;
const LINKEDIN_REGEX = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?/i;
const GITHUB_REGEX = /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+\/?/i;
const URL_REGEX = /https?:\/\/[^\s,)]+/gi;
const SCORE_REGEX = /(\d(?:\.\d{1,2})?\s*(?:\/\s*(?:10|4(?:\.0)?)|CGPA|GPA)|\d{2,3}(?:\.\d+)?\s*%)/i;

function isBulletLine(line: string): boolean {
  return /^([•\-–—*▪◦·]|(\d+\.))\s+/.test(line.trim());
}

function stripBullet(line: string): string {
  return line.trim().replace(/^([•\-–—*▪◦·]|(\d+\.))\s+/, '').trim();
}

function normalizeUrl(raw: string): string {
  const cleaned = raw.trim().replace(/[.,;)]+$/, '');
  if (!cleaned) return '';
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

function splitSkillTokens(lines: string[]): ResumeSkills {
  const result: ResumeSkills = { technical: [], soft: [], tools: [] };
  const seen = new Set<string>();

  const pushUnique = (raw: string, fallbackBucket: keyof ResumeSkills) => {
    const clean = raw
      .replace(/^[•\-–—*]\s*/, '')
      .trim();
    if (!clean || clean.length > 40) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const meta = getSkillMetadata(clean);
    const bucket = meta.category === 'other' ? fallbackBucket : meta.bucket;
    result[bucket].push(clean);
  };

  for (const line of lines) {
    let bucketHint: keyof ResumeSkills = 'technical';
    let payload = line;
    const labelMatch = line.match(/^(technical|languages?|frameworks?|web|tools?(?:\s*&\s*technologies)?|soft(?:\s*skills)?|cloud|databases?)\s*:\s*(.+)$/i);
    if (labelMatch) {
      const label = labelMatch[1].toLowerCase();
      if (label.startsWith('soft')) bucketHint = 'soft';
      else if (label.startsWith('tool') || label.startsWith('cloud')) bucketHint = 'tools';
      else bucketHint = 'technical';
      payload = labelMatch[2];
    }

    const tokens = payload.split(/[,|•·/]+/);
    for (const token of tokens) {
      pushUnique(token, bucketHint);
    }
  }

  return result;
}

function parseExperienceLines(lines: string[]): ExperienceEntry[] {
  const entries: ExperienceEntry[] = [];
  let current: ExperienceEntry | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (isBulletLine(line)) {
      if (!current) {
        current = {
          id: makeId('exp', entries.length),
          role: '',
          company: '',
          period: '',
          highlights: [],
        };
        entries.push(current);
      }
      current.highlights.push(stripBullet(line));
      continue;
    }

    const dateMatch = line.match(DATE_RANGE_REGEX);
    const looksLikeNewHeader =
      !current ||
      (dateMatch && current.highlights.length > 0) ||
      (/\s+[|—–-]\s+/.test(line) && current.highlights.length > 0);

    if (looksLikeNewHeader) {
      const period = dateMatch ? dateMatch[0].trim() : '';
      const withoutDate = dateMatch
        ? line.replace(dateMatch[0], '').replace(/[|()[\],]+$/g, '').trim()
        : line;
      const parts = withoutDate
        .split(/\s*(?:\||—|–|\s+-\s+|\s+at\s+)\s*/)
        .map((p) => p.trim())
        .filter(Boolean);

      current = {
        id: makeId('exp', entries.length),
        role: parts[0] ?? withoutDate,
        company: parts[1] ?? '',
        period,
        highlights: [],
      };
      entries.push(current);
    } else if (current) {
      if (dateMatch && !current.period) {
        current.period = dateMatch[0].trim();
        const rest = line.replace(dateMatch[0], '').replace(/[|()[\],]+$/g, '').trim();
        if (rest && !current.company) current.company = rest;
      } else if (!current.company && line.length <= 60) {
        current.company = line;
      } else {
        current.highlights.push(line);
      }
    }
  }

  return entries.filter((e) => e.role || e.company || e.highlights.length > 0);
}

function parseProjectLines(lines: string[]): ProjectEntry[] {
  const entries: ProjectEntry[] = [];
  let current: ProjectEntry | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const urls = line.match(URL_REGEX) ?? [];
    const github = urls.find((u) => /github\.com/i.test(u));
    const live = urls.find((u) => !/github\.com/i.test(u));

    if (isBulletLine(line)) {
      const cleaned = stripBullet(line);
      if (!current) {
        current = {
          id: makeId('proj', entries.length),
          name: cleaned.slice(0, 48),
          description: '',
          techStack: [],
          link: github ? normalizeUrl(github) : undefined,
          liveUrl: live ? normalizeUrl(live) : undefined,
        };
        entries.push(current);
      } else {
        current.description = current.description
          ? `${current.description} ${cleaned}`
          : cleaned;
        if (github && !current.link) current.link = normalizeUrl(github);
        if (live && !current.liveUrl) current.liveUrl = normalizeUrl(live);
      }
      continue;
    }

    const headerSplit = line.split(/\s*(?:\||—|–)\s*/).map((p) => p.trim()).filter(Boolean);
    const shouldStartNew =
      !current ||
      (headerSplit.length >= 2 && current.description.length > 0) ||
      (line.length <= 54 && !/[.!?]$/.test(line) && current.description.length > 0);

    if (shouldStartNew) {
      const nameCandidate = headerSplit[0].replace(URL_REGEX, '').trim();
      const stackHint = headerSplit[1]
        ? headerSplit[1]
            .replace(URL_REGEX, '')
            .split(/[,/·]+/)
            .map((t) => t.trim())
            .filter((t) => t.length > 0 && t.length <= 28)
        : [];
      current = {
        id: makeId('proj', entries.length),
        name: nameCandidate,
        description: '',
        techStack: stackHint,
        link: github ? normalizeUrl(github) : undefined,
        liveUrl: live ? normalizeUrl(live) : undefined,
      };
      entries.push(current);
    } else if (current) {
      const withoutUrls = line.replace(URL_REGEX, '').trim();
      if (github && !current.link) current.link = normalizeUrl(github);
      if (live && !current.liveUrl) current.liveUrl = normalizeUrl(live);
      if (withoutUrls) {
        current.description = current.description
          ? `${current.description} ${withoutUrls}`
          : withoutUrls;
      }
      const detected = extractSkillsByCategory(withoutUrls);
      const extraStack = SKILL_CATEGORY_ORDER.flatMap((c) => detected[c]).filter(
        (s) => getSkillMetadata(s).bucket !== 'soft',
      );
      if (current.techStack.length === 0 && extraStack.length > 0) {
        current.techStack = extraStack.slice(0, 6);
      }
    }
  }

  return entries.filter((p) => p.name || p.description);
}

function parseEducationLines(lines: string[]): EducationEntry[] {
  const entries: EducationEntry[] = [];
  let current: EducationEntry | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const dateMatch = line.match(DATE_RANGE_REGEX) ?? line.match(/\b(19|20)\d{2}\b/);
    const scoreMatch = line.match(SCORE_REGEX);
    const isDegreeLine =
      /\b(b\.?\s*e\.?|b\.?\s*tech|m\.?\s*tech|b\.?\s*sc|m\.?\s*sc|bca|mca|mba|bachelor|master|ph\.?d|diploma)\b/i.test(
        line,
      );

    if (!current || isDegreeLine) {
      const period = dateMatch ? dateMatch[0].trim() : '';
      const score = scoreMatch ? scoreMatch[0].trim() : undefined;
      const cleaned = line
        .replace(period, '')
        .replace(score ?? '', '')
        .replace(/[|(),]+$/g, '')
        .trim();
      const parts = cleaned
        .split(/\s*(?:\||—|–|\s+-\s+)\s*/)
        .map((p) => p.trim())
        .filter(Boolean);

      current = {
        id: makeId('edu', entries.length),
        degree: parts[0] ?? cleaned,
        institution: parts[1] ?? '',
        period,
        score,
      };
      entries.push(current);
    } else if (current) {
      if (dateMatch && !current.period) {
        current.period = dateMatch[0].trim();
      }
      if (scoreMatch && !current.score) {
        current.score = scoreMatch[0].trim();
      }
      const rest = line
        .replace(dateMatch?.[0] ?? '', '')
        .replace(scoreMatch?.[0] ?? '', '')
        .replace(/[|(),]+$/g, '')
        .trim();
      if (rest && !current.institution) {
        current.institution = rest;
      }
    }
  }

  return entries.filter((e) => e.degree || e.institution);
}

export function parseResumeText(rawText: string): Partial<ResumeData> {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim());

  const sections: Record<SectionName, string[]> = {
    header: [],
    summary: [],
    skills: [],
    experience: [],
    projects: [],
    education: [],
    other: [],
  };

  let activeSection: SectionName = 'header';
  for (const line of lines) {
    if (!line) continue;
    const heading = detectSectionHeading(line);
    if (heading) {
      activeSection = heading;
      continue;
    }
    sections[activeSection].push(line);
  }

  const headerText = sections.header.join(' ');
  const emailMatch = rawText.match(EMAIL_REGEX);
  const phoneMatch = rawText.match(PHONE_REGEX);
  const linkedinMatch = rawText.match(LINKEDIN_REGEX);
  const githubMatch = rawText.match(GITHUB_REGEX);

  let name = '';
  let location = '';
  for (const line of sections.header) {
    const hasContact =
      EMAIL_REGEX.test(line) ||
      PHONE_REGEX.test(line) ||
      /linkedin\.com|github\.com|https?:\/\//i.test(line);
    if (!name && !hasContact && line.length >= 2 && line.length <= 48 && /^[a-zA-Z][a-zA-Z\s.'-]+$/.test(line)) {
      name = line;
      continue;
    }
    if (!location && /,\s*[A-Za-z\s]{2,}$/.test(line) && !EMAIL_REGEX.test(line)) {
      const locCandidate = line
        .replace(PHONE_REGEX, '')
        .replace(/[|•·]/g, '')
        .trim();
      if (locCandidate.length >= 3 && locCandidate.length <= 48) {
        location = locCandidate;
      }
    }
  }
  if (!location) {
    const inlineLoc = headerText.match(/([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?,\s*[A-Z][a-zA-Z\s]{1,20})/);
    if (inlineLoc) location = inlineLoc[1].trim();
  }

  // Merge skills from Skills section + deterministic scan of whole resume
  const sectionSkills = splitSkillTokens(sections.skills);
  const scanned = extractSkillsByCategory(rawText);
  const seenSkills = new Set(
    [...sectionSkills.technical, ...sectionSkills.tools, ...sectionSkills.soft].map((s) =>
      s.toLowerCase(),
    ),
  );
  const mergedSkills: ResumeSkills = {
    technical: [...sectionSkills.technical],
    tools: [...sectionSkills.tools],
    soft: [...sectionSkills.soft],
  };

  for (const category of SKILL_CATEGORY_ORDER) {
    for (const skill of scanned[category]) {
      const key = skill.toLowerCase();
      if (seenSkills.has(key)) continue;
      seenSkills.add(key);
      const { bucket } = getSkillMetadata(skill);
      mergedSkills[bucket].push(skill);
    }
  }

  const summary = sections.summary.join(' ').trim();
  const experience = parseExperienceLines(sections.experience);
  const projects = parseProjectLines(sections.projects);
  const education = parseEducationLines(sections.education);

  return {
    personalInfo: {
      name,
      email: emailMatch ? emailMatch[0].trim() : '',
      phone: phoneMatch ? phoneMatch[0].trim() : '',
      location,
      github: githubMatch ? normalizeUrl(githubMatch[0]) : '',
      linkedin: linkedinMatch ? normalizeUrl(linkedinMatch[0]) : '',
    },
    ...(summary ? { summary } : {}),
    ...(mergedSkills.technical.length > 0 ||
    mergedSkills.tools.length > 0 ||
    mergedSkills.soft.length > 0
      ? { skills: mergedSkills }
      : {}),
    ...(experience.length > 0 ? { experience } : {}),
    ...(projects.length > 0 ? { projects } : {}),
    ...(education.length > 0 ? { education } : {}),
  };
}

export async function extractTextFromResumeFile(file: File): Promise<string> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.txt') || file.type === 'text/plain') {
    return file.text();
  }

  if (
    lowerName.endsWith('.docx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const mammoth = await import('mammoth');
    const arrayBuffer = await file.arrayBuffer();
    const { value } = await mammoth.extractRawText({ arrayBuffer });
    return value ?? '';
  }

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist');
    const workerUrlModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrlModule.default;

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    const pageTexts: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const linesByY = new Map<number, string[]>();
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 4) * 4;
        const existing = linesByY.get(y) ?? [];
        existing.push(item.str);
        linesByY.set(y, existing);
      }
      const sortedYs = [...linesByY.keys()].sort((a, b) => b - a);
      for (const y of sortedYs) {
        pageTexts.push((linesByY.get(y) ?? []).join(' '));
      }
    }
    return pageTexts.join('\n');
  }

  throw new Error('Unsupported file type. Please upload a .pdf, .docx, or .txt file.');
}
