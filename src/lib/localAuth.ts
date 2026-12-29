import type { AuthUser } from '../types/suite';

const USERS_KEY = 'placementSuiteAuthUsers';
const SESSION_KEY = 'placementSuiteAuthSession';
const PBKDF2_ITERATIONS = 100_000;

interface LocalAuthRecord {
  id: string;
  email: string;
  displayName: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

interface LocalAuthSession {
  token: string;
  userId: string;
  createdAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength,
  ) as ArrayBuffer;
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function generateId(prefix: string): string {
  if (typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${generateSaltHex().slice(0, 8)}`;
}

function readUsers(): LocalAuthRecord[] {
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalAuthRecord[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: LocalAuthRecord[]): void {
  try {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

function toAuthUser(record: LocalAuthRecord): AuthUser {
  return {
    id: record.id,
    email: record.email,
    displayName: record.displayName,
    provider: 'local',
  };
}

export function getLocalSessionUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as LocalAuthSession;
    if (!session?.token || !session?.userId) return null;
    const user = readUsers().find((u) => u.id === session.userId);
    return user ? toAuthUser(user) : null;
  } catch {
    return null;
  }
}

export function clearLocalSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore restricted contexts.
  }
}

export async function localSignUp(params: {
  displayName: string;
  email: string;
  password: string;
}): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
  const email = params.email.trim().toLowerCase();
  const displayName = params.displayName.trim();

  if (!displayName) {
    return { ok: false, error: 'Please enter your full name or username.' };
  }
  if (!email) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters.' };
  }

  const users = readUsers();
  if (users.some((u) => u.email === email)) {
    return { ok: false, error: 'An account with this email already exists.' };
  }

  const saltHex = generateSaltHex();
  const hashHex = await hashPassword(params.password, saltHex);
  const record: LocalAuthRecord = {
    id: generateId('usr'),
    email,
    displayName,
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  };

  writeUsers([...users, record]);
  const session: LocalAuthSession = {
    token: generateId('sess'),
    userId: record.id,
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  return { ok: true, user: toAuthUser(record) };
}

export async function localSignIn(
  rawEmail: string,
  password: string,
): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !password) {
    return { ok: false, error: 'Please enter both email and password.' };
  }

  const users = readUsers();
  const record = users.find((u) => u.email === email);
  if (!record) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  const candidateHash = await hashPassword(password, record.saltHex);
  if (candidateHash !== record.hashHex) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  const session: LocalAuthSession = {
    token: generateId('sess'),
    userId: record.id,
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  return { ok: true, user: toAuthUser(record) };
}

export async function localUpdatePassword(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (params.newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters.' };
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.id === params.userId);
  if (idx === -1) {
    return { ok: false, error: 'Account not found.' };
  }

  const record = users[idx];
  const currentHash = await hashPassword(params.currentPassword, record.saltHex);
  if (currentHash !== record.hashHex) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const nextSalt = generateSaltHex();
  const nextHash = await hashPassword(params.newPassword, nextSalt);
  users[idx] = {
    ...record,
    saltHex: nextSalt,
    hashHex: nextHash,
  };
  writeUsers(users);
  return { ok: true };
}

export function localUpdateDisplayName(userId: string, displayName: string): void {
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return;
  users[idx] = {
    ...users[idx],
    displayName: displayName.trim() || users[idx].displayName,
  };
  writeUsers(users);
}
