import { NextResponse, type NextRequest } from 'next/server';
import { softDeleteGroup } from '@/lib/models';
import { closeGroupSockets, notifyAdminRefresh } from '@/lib/presence';
import { enforceRateLimit, requireMemberSession } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(req: NextRequest) {
  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const { group, member } = auth.sessionData;
  const limited = enforceRateLimit(req, 'delete-group', {
    windowMs: 5 * 60 * 1000,
    max: 15,
    keySuffix: member.id,
  });
  if (limited) return limited;
  let reason = 'Deleted by group creator';
  try {
    const body = (await req.json()) as { reason?: string } | null;
    if (body?.reason) reason = body.reason;
  } catch {
    // Empty DELETE body is fine
  }

  const result = await softDeleteGroup({
    groupId: group.id,
    actorMemberId: member.id,
    deletedBy: 'creator',
    reason,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, message: result.message }, { status: result.statusCode });
  }

  closeGroupSockets(
    group.id,
    'deleted_by_creator',
    `This chat was deleted by its creator (${member.name}).`
  );
  notifyAdminRefresh();

  return NextResponse.json({
    ok: true,
    code: result.code,
    deletedAt: result.deletedAt,
    message: 'Chat deleted and moved to Super Admin Bin.',
  });
}
