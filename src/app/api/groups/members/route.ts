import { NextResponse, type NextRequest } from 'next/server';
import { addMemberToGroup, attachOnlineStatus } from '@/lib/models';
import { emitToGroup, notifyAdminRefresh } from '@/lib/presence';
import { enforceRateLimit, requireMemberSession } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const { group, member } = auth.sessionData;
  const limited = enforceRateLimit(req, 'add-member', {
    windowMs: 5 * 60 * 1000,
    max: 40,
    keySuffix: member.id,
  });
  if (limited) return limited;
  const body = (await req.json()) as { name?: string; phone?: string; pin?: string };

  const result = await addMemberToGroup({
    groupId: group.id,
    actorMemberId: member.id,
    name: body?.name,
    phone: body?.phone,
    pin: body?.pin,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, message: result.message }, { status: result.statusCode });
  }

  const updatedMembers = attachOnlineStatus(group.id, result.members);
  emitToGroup(group.id, 'members:updated', { members: updatedMembers });
  emitToGroup(group.id, 'message:new', result.systemMessage);
  notifyAdminRefresh();

  return NextResponse.json({ ok: true, members: updatedMembers }, { status: 201 });
}
