import { NextResponse, type NextRequest } from 'next/server';
import {
  addMessageRecord,
  getGroupUpdatesAfter,
} from '@/lib/models';
import { emitToGroup, notifyAdminRefresh } from '@/lib/presence';
import { enforceRateLimit, requireMemberSession } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const limited = enforceRateLimit(req, 'messages-poll', {
    windowMs: 60_000,
    max: 120,
    keySuffix: auth.sessionData.member.id,
  });
  if (limited) return limited;

  const afterRaw = req.nextUrl.searchParams.get('after');
  const afterTs = afterRaw ? Number(afterRaw) : 0;

  const updates = await getGroupUpdatesAfter({
    groupId: auth.sessionData.group.id,
    memberId: auth.sessionData.member.id,
    afterTs: Number.isFinite(afterTs) ? afterTs : 0,
  });

  if (!updates) {
    return NextResponse.json(
      {
        ok: false,
        code: 'NO_RECORD_FOUND',
        suggestCreate: true,
        message: 'This chat was deleted or no longer exists.',
      },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    members: updates.members,
    messages: updates.messages,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const { group, member } = auth.sessionData;
  const limited = enforceRateLimit(req, 'messages-send', {
    windowMs: 60_000,
    max: 40,
    keySuffix: member.id,
    message: 'Sending messages too fast. Please wait a moment.',
  });
  if (limited) return limited;

  const body = (await req.json()) as { content?: string; imageUrl?: string | null };
  const text = typeof body?.content === 'string' ? body.content.trim() : '';
  const imageUrl = typeof body?.imageUrl === 'string' ? body.imageUrl.trim() : null;

  if (!text && !imageUrl) {
    return NextResponse.json(
      { ok: false, message: 'Please type a message or attach a photo.' },
      { status: 400 }
    );
  }

  const result = await addMessageRecord({
    groupId: group.id,
    memberId: member.id,
    senderName: member.name,
    senderPhone: member.phone,
    content: text,
    imageUrl,
    isSystem: false,
  });

  if (!result.ok) {
    const status = result.statusCode || 400;
    return NextResponse.json(
      {
        ok: false,
        ...(status === 404 ? { code: 'NO_RECORD_FOUND', suggestCreate: true } : {}),
        message: result.message,
      },
      { status }
    );
  }

  emitToGroup(group.id, 'message:new', result.message);
  notifyAdminRefresh();

  return NextResponse.json({ ok: true, message: result.message }, { status: 201 });
}
