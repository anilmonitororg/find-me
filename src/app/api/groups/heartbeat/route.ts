import { NextResponse, type NextRequest } from 'next/server';
import { touchMemberPresence } from '@/lib/models';
import { enforceRateLimit, requireMemberSession } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const limited = enforceRateLimit(req, 'heartbeat', {
    windowMs: 60_000,
    max: 120,
    keySuffix: auth.sessionData.member.id,
  });
  if (limited) return limited;

  await touchMemberPresence(auth.sessionData.member.id);
  return NextResponse.json({ ok: true });
}
