import { NextResponse, type NextRequest } from 'next/server';
import { checkRateLimit, getClientIp, signToken } from '@/lib/auth';
import {
  attachOnlineStatus,
  authenticateMemberLogin,
  getSessionSecret,
} from '@/lib/models';
import { notifyAdminRefresh } from '@/lib/presence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!checkRateLimit(`member-login:${ip}`, { windowMs: 5 * 60 * 1000, max: 40 })) {
      return NextResponse.json(
        {
          ok: false,
          code: 'RATE_LIMITED',
          message: 'Too many login attempts. Please wait a few minutes and try again.',
        },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { phone?: string; pin?: string };
    const result = await authenticateMemberLogin({
      phone: body?.phone,
      pin: body?.pin,
    });

    if (!result.ok) {
      if (result.code === 'DELETED_RESTORABLE') {
        const secret = await getSessionSecret();
        const restoreToken = signToken(
          {
            role: 'creator_restore',
            groupId: result.groupId,
            memberId: result.memberId,
          },
          secret,
          1000 * 60 * 10
        );

        return NextResponse.json(
          {
            ok: false,
            code: result.code,
            canRestore: true,
            suggestCreate: true,
            restoreToken,
            deletedRecord: result.deletedRecord,
            message: result.message,
          },
          { status: 409 }
        );
      }

      if (result.code === 'DELETED_MEMBER_NOTICE') {
        return NextResponse.json(
          {
            ok: false,
            code: result.code,
            canRestore: false,
            suggestCreate: true,
            deletedRecord: result.deletedRecord,
            message: result.message,
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          ok: false,
          code: result.code,
          suggestCreate: result.suggestCreate,
          message: result.message,
        },
        { status: result.statusCode }
      );
    }

    const secret = await getSessionSecret();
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
      { ok: false, code: 'SERVER_ERROR', message: 'Login failed due to a server error.' },
      { status: 500 }
    );
  }
}
