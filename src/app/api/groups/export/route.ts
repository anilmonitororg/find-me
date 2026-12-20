import { NextResponse, type NextRequest } from 'next/server';
import { signToken, verifyToken, type CreatorExportTokenPayload } from '@/lib/auth';
import { exportGroupChatForCreator, getSessionSecret } from '@/lib/models';
import { enforceRateLimit, requireMemberSession } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const limited = enforceRateLimit(req, 'member-export-get', {
    windowMs: 5 * 60 * 1000,
    max: 20,
    message: 'Too many chat download requests. Please wait a few minutes.',
  });
  if (limited) return limited;

  let groupId = '';
  let memberId = '';

  const dlToken = req.nextUrl.searchParams.get('dl')?.trim();
  if (dlToken) {
    const secret = await getSessionSecret();
    const payload = verifyToken<CreatorExportTokenPayload>(dlToken, secret);
    if (!payload || payload.role !== 'creator_export' || !payload.groupId || !payload.memberId) {
      return NextResponse.json(
        { ok: false, message: 'Download link expired. Please tap Download Chat again.' },
        { status: 401 }
      );
    }
    groupId = payload.groupId;
    memberId = payload.memberId;
  } else {
    const auth = await requireMemberSession(req);
    if (!auth.ok) return auth.response;
    groupId = auth.sessionData.group.id;
    memberId = auth.sessionData.member.id;
  }

  const exported = await exportGroupChatForCreator({ groupId, memberId });
  if (!exported.ok) {
    return NextResponse.json({ ok: false, message: exported.message }, { status: exported.statusCode });
  }

  return new NextResponse(exported.text, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${exported.filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const { group, member } = auth.sessionData;
  const limited = enforceRateLimit(req, 'member-export-post', {
    windowMs: 5 * 60 * 1000,
    max: 20,
    keySuffix: member.id,
  });
  if (limited) return limited;

  if (!member.isCreator) {
    return NextResponse.json(
      { ok: false, message: 'Only the group creator can download this chat.' },
      { status: 403 }
    );
  }

  const secret = await getSessionSecret();
  const dlToken = signToken(
    {
      role: 'creator_export',
      groupId: group.id,
      memberId: member.id,
    },
    secret,
    60_000
  );

  return NextResponse.json({
    ok: true,
    downloadPath: `/api/groups/export?dl=${encodeURIComponent(dlToken)}`,
    filename: `pin2meet-chat-${group.code}.txt`,
  });
}
