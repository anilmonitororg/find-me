import { NextResponse, type NextRequest } from 'next/server';
import { signToken } from '@/lib/auth';
import {
  attachOnlineStatus,
  createGroupRecord,
  getSessionSecret,
} from '@/lib/models';
import { notifyAdminRefresh } from '@/lib/presence';
import { enforceRateLimit } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const limited = enforceRateLimit(req, 'create-group', {
      windowMs: 10 * 60 * 1000,
      max: 15,
      message: 'Too many groups created recently. Please wait a few minutes.',
    });
    if (limited) return limited;

    const body = (await req.json()) as {
      title?: string;
      meetingNote?: string;
      pin?: string;
      individualPins?: boolean;
      creatorPin?: string;
      creatorName?: string;
      creatorPhone?: string;
      members?: Array<{ name?: string; phone?: string; pin?: string }>;
    };

    const result = await createGroupRecord({
      title: body?.title,
      meetingNote: body?.meetingNote,
      pin: body?.pin,
      individualPins: body?.individualPins,
      creatorPin: body?.creatorPin,
      creatorName: body?.creatorName,
      creatorPhone: body?.creatorPhone,
      members: Array.isArray(body?.members) ? body.members : [],
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, code: result.code, message: result.message },
        { status: result.statusCode }
      );
    }

    const secret = await getSessionSecret();
    const token = signToken(
      {
        role: 'member',
        groupId: result.group.id,
        memberId: result.creatorMember.id,
      },
      secret
    );

    notifyAdminRefresh();

    return NextResponse.json(
      {
        ok: true,
        token,
        group: result.group,
        member: result.creatorMember,
        members: attachOnlineStatus(result.group.id, result.members),
        messages: result.messages,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, code: 'SERVER_ERROR', message: 'Could not create group record. Please try again.' },
      { status: 500 }
    );
  }
}
