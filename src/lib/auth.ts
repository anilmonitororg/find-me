import crypto from 'node:crypto';

export const ADMIN_COOKIE_NAME = 'findme_admin_token';

export interface MemberTokenPayload {
  role: 'member';
  groupId: string;
  memberId: string;
  iat: number;
  exp: number;
}

export interface AdminTokenPayload {
  role: 'admin';
  username: string;
  iat: number;
  exp: number;
}

export interface CreatorRestoreTokenPayload {
  role: 'creator_restore';
  groupId: string;
  memberId: string;
  iat: number;
  exp: number;
}

export interface CreatorExportTokenPayload {
  role: 'creator_export';
  groupId: string;
  memberId: string;
  iat: number;
  exp: number;
}

/**
 * Normalize a phone number into a canonical 10-digit string for matching.
 * Supports 10-digit numbers, leading 0 (e.g. 09876543210), and +91/91 prefixes.
 */
export function normalizePhone(input: unknown): string {
  if (typeof input !== 'string' && typeof input !== 'number') return '';
  const raw = String(input).trim();
  const digits = raw.replace(/\D/g, '');
  let normalized = digits;
  if (digits.length === 11 && digits.startsWith('0')) {
    normalized = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    normalized = digits.slice(2);
  }
  return /^\d{10}$/.test(normalized) ? normalized : '';
}

export function formatDisplayPhone(input: unknown): string {
  const normalized = normalizePhone(input);
  if (normalized) return normalized;
  return String(input ?? '').trim().replace(/\s+/g, ' ');
}

export function isValidPin(pin: unknown): boolean {
  if (typeof pin !== 'string' && typeof pin !== 'number') return false;
  return /^\d{4}$/.test(String(pin).trim());
}

export function countWords(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function cleanText(value: unknown, maxLen = 120): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function deriveAesKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(String(secret)).digest();
}

export function encryptPin(pin: string, secret: string): string {
  const key = deriveAesKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(pin).trim(), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptPin(stored: string | undefined | null, secret: string): string | null {
  if (!stored || typeof stored !== 'string' || !stored.startsWith('v1:')) return null;
  const parts = stored.split(':');
  if (parts.length !== 4) return null;
  try {
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const data = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveAesKey(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(secret), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, storedHash: string | undefined | null): boolean {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const actualBuf = crypto.scryptSync(String(secret), salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function signToken(
  payload:
    | Omit<MemberTokenPayload, 'iat' | 'exp'>
    | Omit<AdminTokenPayload, 'iat' | 'exp'>
    | Omit<CreatorRestoreTokenPayload, 'iat' | 'exp'>
    | Omit<CreatorExportTokenPayload, 'iat' | 'exp'>,
  secret: string,
  ttlMs = 1000 * 60 * 60 * 24 * 7
): string {
  const body = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken<
  T extends
    | MemberTokenPayload
    | AdminTokenPayload
    | CreatorRestoreTokenPayload
    | CreatorExportTokenPayload,
>(
  token: string | undefined | null,
  secret: string
): T | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function generateGroupCode(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  const bytes = crypto.randomBytes(4);
  for (let i = 0; i < 4; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return `P2M-${code}`;
}

export function parseCookies(cookieHeader: string | undefined | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function extractBearerToken(authHeader: string | null | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

type RateBucketStore = Map<string, number[]>;

const globalForRate = globalThis as unknown as {
  __findMeRateLimits?: RateBucketStore;
};

export function checkRateLimit(
  bucketKey: string,
  { windowMs = 5 * 60 * 1000, max = 40 }: { windowMs?: number; max?: number } = {}
): boolean {
  if (!globalForRate.__findMeRateLimits) {
    globalForRate.__findMeRateLimits = new Map();
  }
  const buckets = globalForRate.__findMeRateLimits;
  const now = Date.now();
  const cutoff = now - windowMs;
  const fresh = (buckets.get(bucketKey) || []).filter((ts) => ts > cutoff);

  if (fresh.length >= max) {
    buckets.set(bucketKey, fresh);
    return false;
  }
  fresh.push(now);
  buckets.set(bucketKey, fresh);

  if (buckets.size > 2000) {
    for (const [k, list] of buckets.entries()) {
      const kept = list.filter((ts) => ts > cutoff);
      if (kept.length === 0) buckets.delete(k);
      else buckets.set(k, kept);
    }
  }
  return true;
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return headers.get('x-real-ip') || '127.0.0.1';
}
