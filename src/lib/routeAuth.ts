import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  checkRateLimit,
  extractBearerToken,
  getClientIp,
  parseCookies,
  verifyToken,
  type AdminTokenPayload,
  type MemberTokenPayload,
} from './auth';
import { getGroupSessionData, getSessionSecret } from './models';

export function enforceRateLimit(
  req: NextRequest,
  bucketPrefix: string,
  {
    windowMs = 60_000,
    max = 60,
    keySuffix = '',
    message = 'Too many requests. Please slow down and try again shortly.',
  }: { windowMs?: number; max?: number; keySuffix?: string; message?: string } = {}
): NextResponse | null {
  const ip = getClientIp(req.headers);
  const key = keySuffix ? `${bucketPrefix}:${ip}:${keySuffix}` : `${bucketPrefix}:${ip}`;
  if (!checkRateLimit(key, { windowMs, max })) {
    return NextResponse.json(
      { ok: false, code: 'RATE_LIMITED', message },
      { status: 429 }
    );
  }
  return null;
}

export async function requireMemberSession(req: NextRequest) {
  const token = extractBearerToken(req.headers.get('authorization'));
  if (!token) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Your chat session has expired. Please enter your phone number and PIN again.',
        },
        { status: 401 }
      ),
    };
  }

  const secret = await getSessionSecret();
  const payload = verifyToken<MemberTokenPayload>(token, secret);
  if (!payload || payload.role !== 'member' || !payload.groupId || !payload.memberId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Invalid chat session. Please log in again with your phone and PIN.',
        },
        { status: 401 }
      ),
    };
  }

  const sessionData = await getGroupSessionData(payload.groupId, payload.memberId);
  if (!sessionData) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          ok: false,
          code: 'NO_RECORD_FOUND',
          suggestCreate: true,
          message: 'This chat was deleted or no longer exists.',
        },
        { status: 404 }
      ),
    };
  }

  return {
    ok: true as const,
    sessionData,
    payload,
  };
}

export async function requireAdminSession(req: NextRequest) {
  const limited = enforceRateLimit(req, 'admin-api', {
    windowMs: 60_000,
    max: 120,
    message: 'Too many admin requests. Please slow down briefly.',
  });
  if (limited) {
    return {
      ok: false as const,
      response: limited,
    };
  }

  const cookies = parseCookies(req.headers.get('cookie'));
  const bearer = extractBearerToken(req.headers.get('authorization'));
  const token = cookies[ADMIN_COOKIE_NAME] || bearer;

  if (!token) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, code: 'ADMIN_UNAUTHORIZED', message: 'Super Admin authentication required.' },
        { status: 401 }
      ),
    };
  }

  const secret = await getSessionSecret();
  const payload = verifyToken<AdminTokenPayload>(token, secret);
  if (!payload || payload.role !== 'admin') {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, code: 'ADMIN_UNAUTHORIZED', message: 'Super Admin session expired or invalid.' },
        { status: 401 }
      ),
    };
  }

  return {
    ok: true as const,
    admin: payload,
  };
}
