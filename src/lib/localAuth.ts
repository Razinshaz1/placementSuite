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

function writeUsers(users: LocalAuthRecord[]): boolean {
  try {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
    return true;
  } catch (err) {
    console.error('[auth] Failed to persist user store to localStorage', err);
    return false;
  }
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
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
  const email = normalizeEmail(params.email);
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

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    console.error('[auth] Web Crypto API (crypto.subtle) unavailable in this context');
    return {
      ok: false,
      error: 'Secure password hashing requires HTTPS or localhost.',
    };
  }

  const users = readUsers();
  if (users.some((u) => normalizeEmail(u.email) === email)) {
    console.warn('[auth] Sign up rejected: email_already_exists', { email });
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

  if (!writeUsers([...users, record])) {
    return {
      ok: false,
      error: 'Could not save account. Browser storage may be full or blocked.',
    };
  }

  // Verify persistence immediately by reading back from the exact same store.
  const persisted = readUsers().find((u) => u.id === record.id);
  if (!persisted) {
    console.error('[auth] Sign up verification failed: user missing after write', {
      userId: record.id,
      email,
    });
    return {
      ok: false,
      error: 'Could not verify saved account in browser storage.',
    };
  }

  const session: LocalAuthSession = {
    token: generateId('sess'),
    userId: record.id,
    createdAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (err) {
    console.error('[auth] Failed to persist session', err);
    return {
      ok: false,
      error: 'Account created, but session could not be saved. Please sign in.',
    };
  }

  return { ok: true, user: toAuthUser(record) };
}

export async function localSignIn(
  rawEmail: string,
  password: string,
): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
  const email = normalizeEmail(rawEmail);
  if (!email || !password) {
    return { ok: false, error: 'Please enter both email and password.' };
  }

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    console.error('[auth] Web Crypto API (crypto.subtle) unavailable in this context');
    return {
      ok: false,
      error: 'Secure password verification requires HTTPS or localhost.',
    };
  }

  const users = readUsers();
  const record = users.find((u) => normalizeEmail(u.email) === email);
  if (!record) {
    console.warn('[auth] Sign in failed: user_not_found', {
      email,
      totalStoredUsers: users.length,
    });
    return { ok: false, error: 'Invalid email or password.' };
  }

  const candidateHash = await hashPassword(password, record.saltHex);
  if (!timingSafeEqualHex(candidateHash, record.hashHex)) {
    console.warn('[auth] Sign in failed: password_mismatch', {
      email,
      userId: record.id,
    });
    return { ok: false, error: 'Invalid email or password.' };
  }

  const session: LocalAuthSession = {
    token: generateId('sess'),
    userId: record.id,
    createdAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (err) {
    console.error('[auth] Failed to persist session on sign in', err);
    return {
      ok: false,
      error: 'Could not save session. Browser storage may be full or blocked.',
    };
  }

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
  if (!timingSafeEqualHex(currentHash, record.hashHex)) {
    console.warn('[auth] Password change failed: current_password_mismatch', {
      userId: record.id,
    });
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const nextSalt = generateSaltHex();
  const nextHash = await hashPassword(params.newPassword, nextSalt);
  users[idx] = {
    ...record,
    saltHex: nextSalt,
    hashHex: nextHash,
  };
  if (!writeUsers(users)) {
    return {
      ok: false,
      error: 'Could not save new password. Browser storage may be full.',
    };
  }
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
