import { NextResponse, type NextRequest } from 'next/server';
import { attachOnlineStatus } from '@/lib/models';
import { enforceRateLimit, requireMemberSession } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const limited = enforceRateLimit(req, 'session-get', {
    windowMs: 60_000,
    max: 60,
  });
  if (limited) return limited;

  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const { group, member, members, messages } = auth.sessionData;
  return NextResponse.json({
    ok: true,
    group,
    member,
    members: attachOnlineStatus(group.id, members),
    messages,
  });
}
