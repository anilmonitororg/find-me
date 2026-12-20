import { NextResponse, type NextRequest } from 'next/server';
import {
  checkRateLimit,
  getClientIp,
  signToken,
  verifyToken,
  type CreatorRestoreTokenPayload,
} from '@/lib/auth';
import {
  attachOnlineStatus,
  getSessionSecret,
  restoreGroupByCreator,
} from '@/lib/models';
import { notifyAdminRefresh } from '@/lib/presence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!checkRateLimit(`member-restore:${ip}`, { windowMs: 5 * 60 * 1000, max: 30 })) {
      return NextResponse.json(
        {
          ok: false,
          code: 'RATE_LIMITED',
          message: 'Too many restore attempts. Please wait a few minutes.',
        },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { restoreToken?: string };
    const secret = await getSessionSecret();
    const payload = verifyToken<CreatorRestoreTokenPayload>(body?.restoreToken, secret);

    if (!payload || payload.role !== 'creator_restore' || !payload.groupId || !payload.memberId) {
      return NextResponse.json(
        {
          ok: false,
          code: 'INVALID_RESTORE_TOKEN',
          message: 'Restore session expired. Please enter your phone number and PIN again.',
        },
        { status: 401 }
      );
    }

    const result = await restoreGroupByCreator({
      groupId: payload.groupId,
      memberId: payload.memberId,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: result.code,
          suggestCreate: Boolean('suggestCreate' in result && result.suggestCreate),
          message: result.message,
        },
        { status: result.statusCode }
      );
    }

    const token = signToken(
      {
        role: 'member',
        groupId: result.group.id,
        memberId: result.member.id,
      },
      secret
    );

    notifyAdminRefresh();

    return NextResponse.json({
      ok: true,
      token,
      group: result.group,
      member: result.member,
      members: attachOnlineStatus(result.group.id, result.members),
      messages: result.messages,
    });
  } catch {
    return NextResponse.json(
      { ok: false, code: 'SERVER_ERROR', message: 'Could not restore chat. Please try again.' },
      { status: 500 }
    );
  }
}
