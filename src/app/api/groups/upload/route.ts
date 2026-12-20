import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { enforceRateLimit, requireMemberSession } from '@/lib/routeAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // GIF87a / GIF89a
  const gifSig = buf.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') return 'image/gif';
  // RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export async function POST(req: NextRequest) {
  const auth = await requireMemberSession(req);
  if (!auth.ok) return auth.response;

  const { group, member } = auth.sessionData;
  const limited = enforceRateLimit(req, 'member-upload', {
    windowMs: 5 * 60 * 1000,
    max: 15,
    keySuffix: member.id,
    message: 'Too many photo uploads. Please wait a few minutes.',
  });
  if (limited) return limited;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || '';
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || '';
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || '';
  const rootFolder = process.env.CLOUDINARY_UPLOAD_FOLDER?.trim() || 'pin2meet';

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        message:
          'Photo attachments will be active once Cloudinary API keys are configured in the server environment.',
      },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const fileEntry = formData.get('file');
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { ok: false, message: 'Please select a photo file to attach.' },
        { status: 400 }
      );
    }

    const rawMime = (fileEntry.type || '').toLowerCase();
    if (rawMime && rawMime !== 'application/octet-stream' && !ALLOWED_MIME_TYPES.has(rawMime)) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Only photo files (JPG, PNG, WEBP, or GIF) are allowed.',
        },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0 || fileEntry.size > MAX_PHOTO_BYTES) {
      return NextResponse.json(
        { ok: false, message: 'Photo must be between 1 byte and 5 MB.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const detectedMime = detectImageMimeFromMagicBytes(buffer);
    if (!detectedMime) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Invalid image file. Only genuine JPG, PNG, WEBP, or GIF photos are supported.',
        },
        { status: 400 }
      );
    }
    const effectiveMime = ALLOWED_MIME_TYPES.has(rawMime) ? rawMime : detectedMime;

    const folder = `${rootFolder}/${group.code}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const paramString = `folder=${folder}&timestamp=${timestamp}`;
    const signature = crypto
      .createHash('sha1')
      .update(`${paramString}${apiSecret}`)
      .digest('hex');

    const cloudBody = new FormData();
    cloudBody.append('file', new Blob([buffer], { type: effectiveMime }), fileEntry.name || 'photo.jpg');
    cloudBody.append('api_key', apiKey);
    cloudBody.append('timestamp', String(timestamp));
    cloudBody.append('folder', folder);
    cloudBody.append('signature', signature);

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      {
        method: 'POST',
        body: cloudBody,
      }
    );
    const cloudData = (await cloudRes.json()) as {
      secure_url?: string;
      error?: { message?: string };
    };

    if (!cloudRes.ok || !cloudData?.secure_url) {
      return NextResponse.json(
        {
          ok: false,
          message: cloudData?.error?.message || 'Cloudinary photo upload failed.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      imageUrl: cloudData.secure_url,
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Could not upload photo. Please try again.' },
      { status: 500 }
    );
  }
}
