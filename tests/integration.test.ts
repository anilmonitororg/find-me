import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import next from 'next';
import { io as ioClient, type Socket } from 'socket.io-client';
import { Server as SocketIOServer } from 'socket.io';
import {
  ADMIN_COOKIE_NAME,
  parseCookies,
  verifyToken,
  type AdminTokenPayload,
  type MemberTokenPayload,
} from '../src/lib/auth';
import {
  GroupModel,
  addMessageRecord,
  ensureSeedSettings,
  getGroupSessionData,
  getSessionSecret,
  purgeGroupForever,
} from '../src/lib/models';
import { connectDB, disconnectDB } from '../src/lib/mongodb';
import {
  addOnlineSocket,
  broadcastPresence,
  notifyAdminRefresh,
  removeOnlineSocket,
  setSocketIO,
} from '../src/lib/presence';

process.env.FINDME_EPHEMERAL_DB = '1';
process.env.SESSION_SECRET = 'findme-integration-test-secret-0123456789abcdef';

let baseUrl = '';
let httpServer: http.Server;
let ioServer: SocketIOServer;

async function jsonRequest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body = (await res.json()) as Record<string, any>;
  return { res, body };
}

function connectSocket(auth: Record<string, string>): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      path: '/socket.io',
      auth,
      reconnection: false,
      transports: ['websocket'],
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket connection timed out'));
    }, 8000);
    socket.on('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

describe('Pin2Meet End-to-End Integration (Next.js + MongoDB + Socket.IO)', () => {
  before(async () => {
    await connectDB();
    await ensureSeedSettings();

    const nextApp = next({ dev: false, hostname: '127.0.0.1', port: 0 });
    const handle = nextApp.getRequestHandler();
    await nextApp.prepare();
    const sessionSecret = await getSessionSecret();

    httpServer = http.createServer((req, res) => {
      void handle(req, res);
    });

    ioServer = new SocketIOServer(httpServer, {
      path: '/socket.io',
      pingInterval: 15000,
      pingTimeout: 10000,
    });
    setSocketIO(ioServer);

    ioServer.use(async (socket, nextMiddleware) => {
      const auth = (socket.handshake.auth || {}) as { token?: string; role?: string };
      if (auth.role === 'admin') {
        const cookies = parseCookies(socket.handshake.headers.cookie);
        const token = cookies[ADMIN_COOKIE_NAME] || auth.token;
        const adminPayload = verifyToken<AdminTokenPayload>(token, sessionSecret);
        if (!adminPayload || adminPayload.role !== 'admin') {
          return nextMiddleware(new Error('Unauthorized admin'));
        }
        socket.data.role = 'admin';
        return nextMiddleware();
      }

      const payload = verifyToken<MemberTokenPayload>(auth.token, sessionSecret);
      if (!payload || payload.role !== 'member') {
        return nextMiddleware(new Error('Invalid token'));
      }
      const sessionData = await getGroupSessionData(payload.groupId, payload.memberId);
      if (!sessionData) {
        socket.data.deletedGroupId = payload.groupId;
        return nextMiddleware();
      }
      socket.data.role = 'member';
      socket.data.sessionData = sessionData;
      return nextMiddleware();
    });

    ioServer.on('connection', (socket) => {
      if (socket.data.deletedGroupId) {
        socket.emit('chat:deleted', { groupId: socket.data.deletedGroupId, message: 'Deleted' });
        socket.disconnect(true);
        return;
      }
      if (socket.data.role === 'admin') {
        void socket.join('admin');
        socket.emit('admin:connected', { ok: true });
        return;
      }

      const { group, member } = socket.data.sessionData;
      const room = `group:${group.id}`;
      void socket.join(room);
      addOnlineSocket(group.id, member.id, socket.id);
      broadcastPresence(group.id);
      notifyAdminRefresh();

      socket.on('message:send', async (data: { content?: string }, ack?: (r: any) => void) => {
        const result = await addMessageRecord({
          groupId: group.id,
          memberId: member.id,
          senderName: member.name,
          senderPhone: member.phone,
          content: data?.content || '',
        });
        if (!result.ok) {
          ack?.({ ok: false, error: result.message });
          return;
        }
        ioServer.to(room).emit('message:new', result.message);
        ack?.({ ok: true, message: result.message });
      });

      socket.on('disconnect', () => {
        removeOnlineSocket(group.id, member.id, socket.id);
        broadcastPresence(group.id);
      });
    });

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = httpServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    ioServer?.close();
    if (httpServer?.listening) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
    await disconnectDB();
  });

  it('validates 4-digit PIN, 10-digit phone, 500-member limit, and creates a 4-person group', async () => {
    const shortPin = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        creatorName: 'Rahul',
        creatorPhone: '9876543210',
        pin: '123',
        members: [],
      }),
    });
    assert.equal(shortPin.res.status, 400);

    const longPin = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        creatorName: 'Rahul',
        creatorPhone: '9876543210',
        pin: '12345',
        members: [],
      }),
    });
    assert.equal(longPin.res.status, 400);

    const shortPhone = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        creatorName: 'Rahul',
        creatorPhone: '9876543',
        pin: '4589',
        members: [],
      }),
    });
    assert.equal(shortPhone.res.status, 400);

    const alphaPin = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        creatorName: 'Rahul',
        creatorPhone: '9876543210',
        pin: '12ab',
        members: [],
      }),
    });
    assert.equal(alphaPin.res.status, 400);

    // Verify 500-person capacity limit cleanly (creator + 499 members = 500 allowed, 501 rejected)
    const maxMembers = Array.from({ length: 499 }, (_, idx) => ({
      name: `Member ${idx + 2}`,
      phone: `${9100000000 + idx}`,
    }));
    const fullGroup = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Mega Yatra Group',
        creatorName: 'Leader',
        creatorPhone: '9000000000',
        pin: '7788',
        members: maxMembers,
      }),
    });
    assert.equal(fullGroup.res.status, 201);
    assert.equal(fullGroup.body.members.length, 500);

    const addMemberOverLimit = await jsonRequest('/api/groups/members', {
      method: 'POST',
      headers: { Authorization: `Bearer ${fullGroup.body.token}` },
      body: JSON.stringify({ name: 'Extra 501', phone: '9300000000' }),
    });
    assert.equal(addMemberOverLimit.res.status, 400);

    const purgedFull = await purgeGroupForever(fullGroup.body.group.id);
    assert.equal(purgedFull.ok, true);

    const overLimit = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Over Limit Group',
        creatorName: 'Leader',
        creatorPhone: '9000000001',
        pin: '7789',
        members: Array.from({ length: 500 }, (_, idx) => ({
          name: `Extra ${idx + 2}`,
          phone: `${9200000000 + idx}`,
        })),
      }),
    });
    assert.equal(overLimit.res.status, 400);
    assert.equal(overLimit.body.code, 'MAX_MEMBERS_EXCEEDED');

    const created = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Kumbh Family Group',
        meetingNote: 'Gate 4 Clock Tower',
        creatorName: 'Rahul',
        creatorPhone: '9876543210',
        pin: '4589',
        members: [
          { name: 'Priya', phone: '9876500001' },
          { name: 'Amit', phone: '+91 98765 00002' },
          { name: 'Neha', phone: '09876500003' },
        ],
      }),
    });
    assert.equal(created.res.status, 201);
    assert.equal(created.body.ok, true);
    assert.match(created.body.group.code, /^\d{3,}$/);
    assert.equal(created.body.group.code.startsWith('P2M-'), false);
    assert.equal(created.body.group.code.startsWith('FM-'), false);
    assert.equal(created.body.group.sharedPin, '4589');
    assert.equal(created.body.members.length, 4);
    assert.equal(created.body.member.isCreator, true);
    assert.equal(
      created.body.members.every((m: any) => m.memberPin === '4589'),
      true
    );
  });

  it('allows all 4 members to log in, tracks live Socket.IO active count, delivers instant messages, enforces creator-only delete, moves to Admin Bin, and returns No record found afterward', async () => {
    // 1. All non-creator members log in with Phone + PIN (testing normalized +91/0/plain)
    const loginPriya = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '+91 9876500001', pin: '4589' }),
    });
    assert.equal(loginPriya.res.status, 200);
    assert.equal(loginPriya.body.member.name, 'Priya');
    assert.equal(loginPriya.body.member.isCreator, false);
    assert.equal(loginPriya.body.group.sharedPin, undefined);
    assert.equal(
      loginPriya.body.members.every((m: any) => m.memberPin === undefined),
      true
    );

    const loginAmit = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876500002', pin: '4589' }),
    });
    assert.equal(loginAmit.res.status, 200);

    const loginRahul = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876543210', pin: '4589' }),
    });
    assert.equal(loginRahul.res.status, 200);
    assert.equal(loginRahul.body.member.isCreator, true);
    assert.equal(loginRahul.body.group.sharedPin, '4589');
    assert.equal(
      loginRahul.body.members.every((m: any) => m.memberPin === '4589'),
      true
    );

    // 2. Wrong PIN yields 401 INVALID_PIN
    const wrongPin = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876500003', pin: '9999' }),
    });
    assert.equal(wrongPin.res.status, 401);
    assert.equal(wrongPin.body.code, 'INVALID_PIN');

    // 3. Connect Socket.IO for Priya & Rahul and verify live presence & instant message delivery
    const sockPriya = await connectSocket({ token: loginPriya.body.token });
    const priyaPresencePromise = new Promise<number>((resolve) => {
      sockPriya.on('presence:update', (data: { onlineCount: number }) => {
        if (data.onlineCount === 2) resolve(data.onlineCount);
      });
    });

    const sockRahul = await connectSocket({ token: loginRahul.body.token });
    const onlineCount = await priyaPresencePromise;
    assert.equal(onlineCount, 2);

    const msgPromise = new Promise<any>((resolve) => {
      sockPriya.on('message:new', (msg) => {
        if (!msg.isSystem && msg.content === 'Meet near Gate 4!') resolve(msg);
      });
    });

    await new Promise<void>((resolve, reject) => {
      sockRahul.emit('message:send', { content: 'Meet near Gate 4!' }, (ack: any) => {
        if (ack?.ok) resolve();
        else reject(new Error(ack?.error || 'Ack failed'));
      });
    });

    const received = await msgPromise;
    assert.equal(received.senderName, 'Rahul');

    // 3a. Enforce 500-word maximum message limit
    const tooManyWordsRes = await jsonRequest('/api/groups/messages', {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginRahul.body.token}` },
      body: JSON.stringify({ content: Array(501).fill('word').join(' ') }),
    });
    assert.equal(tooManyWordsRes.res.status, 400);

    const exact500WordsRes = await jsonRequest('/api/groups/messages', {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginRahul.body.token}` },
      body: JSON.stringify({ content: Array(500).fill('ok').join(' ') }),
    });
    assert.equal(exact500WordsRes.res.status, 201);

    // 3b. Creator-only chat transcript download (non-creator blocked with 403)
    const priyaExportPost = await jsonRequest('/api/groups/export', {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginPriya.body.token}` },
    });
    assert.equal(priyaExportPost.res.status, 403);

    const priyaExportGet = await fetch(`${baseUrl}/api/groups/export`, {
      headers: { Authorization: `Bearer ${loginPriya.body.token}` },
    });
    assert.equal(priyaExportGet.status, 403);

    const rahulExportPost = await jsonRequest('/api/groups/export', {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginRahul.body.token}` },
    });
    assert.equal(rahulExportPost.res.status, 200);
    assert.ok(rahulExportPost.body.downloadPath?.startsWith('/api/groups/export?dl='));

    const rahulDownloadRes = await fetch(`${baseUrl}${rahulExportPost.body.downloadPath}`);
    assert.equal(rahulDownloadRes.status, 200);
    const downloadedTxt = await rahulDownloadRes.text();
    assert.ok(downloadedTxt.includes('Kumbh Family Group'));
    assert.ok(downloadedTxt.includes('Meet near Gate 4!'));
    assert.ok(downloadedTxt.includes('PIN: 4589'));

    // 3c. Photo upload endpoint cleanly reports 503 when Cloudinary keys are not configured
    const prevCloud = process.env.CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSecret = process.env.CLOUDINARY_API_SECRET;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    try {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16])], { type: 'image/jpeg' }), 'pic.jpg');
      const uploadUnconfigured = await fetch(`${baseUrl}/api/groups/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${loginRahul.body.token}` },
        body: form,
      });
      assert.equal(uploadUnconfigured.status, 503);
      const uploadBody = (await uploadUnconfigured.json()) as Record<string, any>;
      assert.equal(uploadBody.code, 'CLOUDINARY_NOT_CONFIGURED');
    } finally {
      if (prevCloud !== undefined) process.env.CLOUDINARY_CLOUD_NAME = prevCloud;
      if (prevKey !== undefined) process.env.CLOUDINARY_API_KEY = prevKey;
      if (prevSecret !== undefined) process.env.CLOUDINARY_API_SECRET = prevSecret;
    }

    // 4. Non-creator Priya cannot delete the chat
    const priyaDelete = await jsonRequest('/api/groups/current', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${loginPriya.body.token}` },
    });
    assert.equal(priyaDelete.res.status, 403);

    // 5. Creator Rahul deletes chat -> Socket.IO notifies Priya immediately!
    const deletedEventPromise = new Promise<any>((resolve) => {
      sockPriya.on('chat:deleted', (data) => resolve(data));
    });

    const rahulDelete = await jsonRequest('/api/groups/current', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${loginRahul.body.token}` },
    });
    assert.equal(rahulDelete.res.status, 200);
    const deletedPayload = await deletedEventPromise;
    assert.equal(deletedPayload.reason, 'deleted_by_creator');

    sockPriya.disconnect();
    sockRahul.disconnect();

    // 6. After deletion: wrong PIN does NOT reveal creator info
    const wrongPinAfterDelete = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876500001', pin: '9999' }),
    });
    assert.equal(wrongPinAfterDelete.res.status, 404);
    assert.equal(wrongPinAfterDelete.body.code, 'NO_RECORD_FOUND');

    // 6a. Non-creator member with valid phone+PIN sees creator name & phone and cannot restore
    const nonCreatorAfterDelete = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876500001', pin: '4589' }),
    });
    assert.equal(nonCreatorAfterDelete.res.status, 409);
    assert.equal(nonCreatorAfterDelete.body.code, 'DELETED_MEMBER_NOTICE');
    assert.equal(nonCreatorAfterDelete.body.canRestore, false);
    assert.equal(nonCreatorAfterDelete.body.deletedRecord.title, 'Kumbh Family Group');
    assert.equal(nonCreatorAfterDelete.body.deletedRecord.creatorName, 'Rahul');
    assert.equal(nonCreatorAfterDelete.body.deletedRecord.creatorPhone, '9876543210');

    // 6b. Creator logging in within 30 days sees Found Deleted Record (by name) and can restore
    const creatorAfterDelete = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876543210', pin: '4589' }),
    });
    assert.equal(creatorAfterDelete.res.status, 409);
    assert.equal(creatorAfterDelete.body.code, 'DELETED_RESTORABLE');
    assert.equal(creatorAfterDelete.body.canRestore, true);
    assert.equal(creatorAfterDelete.body.deletedRecord.title, 'Kumbh Family Group');
    assert.equal(creatorAfterDelete.body.deletedRecord.daysLeft, 30);
    assert.ok(creatorAfterDelete.body.restoreToken);

    const creatorRestored = await jsonRequest('/api/groups/restore', {
      method: 'POST',
      body: JSON.stringify({ restoreToken: creatorAfterDelete.body.restoreToken }),
    });
    assert.equal(creatorRestored.res.status, 200);
    assert.equal(creatorRestored.body.group.title, 'Kumbh Family Group');
    assert.equal(
      creatorRestored.body.messages.some((m: any) => m.content === 'Meet near Gate 4!'),
      true
    );

    // Delete again so Super Admin Bin checks continue cleanly
    const rahulDeleteAgain = await jsonRequest('/api/groups/current', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${creatorRestored.body.token}` },
    });
    assert.equal(rahulDeleteAgain.res.status, 200);

    // 7. Super Admin logs in and verifies deleted chat is in the Bin
    const adminLogin = await jsonRequest('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        username: process.env.ADMIN_USERNAME || 'admin',
        password: process.env.ADMIN_PASSWORD || 'FindMe@2026',
      }),
    });
    assert.equal(adminLogin.res.status, 200);
    const setCookie = adminLogin.res.headers.get('set-cookie') || '';
    const cookieHeader = setCookie.split(';')[0];

    const dash = await jsonRequest('/api/admin/dashboard', {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(dash.res.status, 200);
    assert.equal(dash.body.stats.activeGroups, 0);
    assert.equal(dash.body.stats.deletedGroups, 1);
    assert.equal(dash.body.binGroups.length, 1);
    assert.equal(dash.body.binGroups[0].deletedBy, 'creator');
    assert.equal(dash.body.binGroups[0].title, 'Kumbh Family Group');

    // 8. Admin restores, then purges
    const gid = dash.body.binGroups[0].id;
    const restored = await jsonRequest(`/api/admin/groups/${gid}/restore`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(restored.res.status, 200);

    const loginAfterRestore = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876500001', pin: '4589' }),
    });
    assert.equal(loginAfterRestore.res.status, 200);
    assert.equal(loginAfterRestore.body.group.sharedPin, undefined);
    assert.equal(
      loginAfterRestore.body.messages.some((m: any) =>
        String(m.content || '').toLowerCase().includes('restored from the bin')
      ),
      false
    );

    // 9. Verify Vercel serverless REST fallback endpoints (POST/GET messages & heartbeat)
    const restHeartbeat = await jsonRequest('/api/groups/heartbeat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginAfterRestore.body.token}` },
    });
    assert.equal(restHeartbeat.res.status, 200);

    const restSend = await jsonRequest('/api/groups/messages', {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginAfterRestore.body.token}` },
      body: JSON.stringify({ content: 'Serverless fallback message!' }),
    });
    assert.equal(restSend.res.status, 201);
    assert.equal(restSend.body.message.content, 'Serverless fallback message!');

    const restPoll = await jsonRequest(
      `/api/groups/messages?after=${restSend.body.message.createdAt - 1}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${loginAfterRestore.body.token}` },
      }
    );
    assert.equal(restPoll.res.status, 200);
    assert.equal(
      restPoll.body.messages.some((m: any) => m.content === 'Serverless fallback message!'),
      true
    );

    // 10. Verify creator CANNOT restore after 30 days
    const rahulDeleteFinal = await jsonRequest('/api/groups/current', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${creatorRestored.body.token}` },
    });
    assert.equal(rahulDeleteFinal.res.status, 200);

    await GroupModel.updateOne(
      { _id: gid },
      { $set: { deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) } }
    );

    const expiredCreatorLogin = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9876543210', pin: '4589' }),
    });
    assert.equal(expiredCreatorLogin.res.status, 404);
    assert.equal(expiredCreatorLogin.body.code, 'NO_RECORD_FOUND');
    assert.equal(expiredCreatorLogin.body.suggestCreate, true);

    const expiredTokenRestore = await jsonRequest('/api/groups/restore', {
      method: 'POST',
      body: JSON.stringify({ restoreToken: creatorAfterDelete.body.restoreToken }),
    });
    assert.equal(expiredTokenRestore.res.status, 410);
    assert.equal(expiredTokenRestore.body.code, 'RESTORE_EXPIRED');

    const purged = await jsonRequest(`/api/admin/groups/${gid}/purge`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(purged.res.status, 200);
  });

  it('supports setting a different 4-digit PIN per person, enforces each member PIN on login, and supports delete/restore', async () => {
    const created = await jsonRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Per-Person PIN Squad',
        creatorName: 'Vikram',
        creatorPhone: '9811111111',
        individualPins: true,
        creatorPin: '1122',
        pin: '1122',
        members: [
          { name: 'Riya', phone: '9822222222', pin: '3344' },
          { name: 'Karan', phone: '9833333333', pin: '5566' },
        ],
      }),
    });
    assert.equal(created.res.status, 201);
    assert.equal(created.body.group.usesIndividualPins, true);
    assert.equal(created.body.group.sharedPin, undefined);
    assert.equal(created.body.members.length, 3);
    const creatorVikram = created.body.members.find((m: any) => m.name === 'Vikram');
    const creatorRiya = created.body.members.find((m: any) => m.name === 'Riya');
    const creatorKaran = created.body.members.find((m: any) => m.name === 'Karan');
    assert.equal(creatorVikram?.memberPin, '1122');
    assert.equal(creatorRiya?.memberPin, '3344');
    assert.equal(creatorKaran?.memberPin, '5566');

    // Riya cannot use Vikram's PIN
    const wrongForRiya = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9822222222', pin: '1122' }),
    });
    assert.equal(wrongForRiya.res.status, 401);

    // Riya opens with her own 4-digit PIN and must NOT receive any member PINs
    const okRiya = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9822222222', pin: '3344' }),
    });
    assert.equal(okRiya.res.status, 200);
    assert.equal(okRiya.body.group.sharedPin, undefined);
    assert.equal(
      okRiya.body.members.every((m: any) => m.memberPin === undefined),
      true
    );
    assert.equal(okRiya.body.member.name, 'Riya');

    // Karan opens with his own 4-digit PIN
    const okKaran = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9833333333', pin: '5566' }),
    });
    assert.equal(okKaran.res.status, 200);
    assert.equal(okKaran.body.member.name, 'Karan');

    // Creator adds another person with an individual PIN
    const added = await jsonRequest('/api/groups/members', {
      method: 'POST',
      headers: { Authorization: `Bearer ${created.body.token}` },
      body: JSON.stringify({ name: 'Meera', phone: '9844444444', pin: '7788' }),
    });
    assert.equal(added.res.status, 201);
    const okMeera = await jsonRequest('/api/groups/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9844444444', pin: '7788' }),
    });
    assert.equal(okMeera.res.status, 200);
    assert.equal(okMeera.body.member.name, 'Meera');

    // Cleanup
    const purged = await purgeGroupForever(created.body.group.id);
    assert.equal(purged.ok, true);
  });

  it('serves homepage, clean /create page, and bilingual /about page', async () => {
    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);

    const createRes = await fetch(`${baseUrl}/create`);
    assert.equal(createRes.status, 200);
    const createHtml = await createRes.text();
    assert.ok(createHtml.includes('Create Private Group'));
    assert.ok(createHtml.includes('href="/"'));
    assert.ok(createHtml.includes('href="/about"'));
    assert.ok(createHtml.includes('<footer class="hidden md:block'));
    assert.equal(createHtml.includes('Built for Crowded Events'), false);
    assert.equal(createHtml.includes('Super Admin Login'), false);
    assert.equal(createHtml.includes('Socket.IO'), false);

    const aboutRes = await fetch(`${baseUrl}/about`);
    assert.equal(aboutRes.status, 200);
    const aboutHtml = await aboutRes.text();
    assert.ok(aboutHtml.includes('About Pin2Meet'));
    assert.ok(aboutHtml.includes('What Is Pin2Meet?'));
    assert.ok(aboutHtml.includes('end-to-end encrypted'));
    assert.ok(aboutHtml.includes('https://play.google.com/store/apps/details?id=com.pin2meet.app'));
    assert.ok(aboutHtml.includes('Get APP'));
    assert.equal(aboutHtml.includes('/images/google-play-badge.png'), false);
    assert.ok(aboutHtml.includes('<footer class="hidden md:block'));

    const privacyRes = await fetch(`${baseUrl}/privacy`);
    assert.equal(privacyRes.status, 200);
    const privacyHtml = await privacyRes.text();
    assert.ok(privacyHtml.includes('Privacy Policy for Pin2Meet'));
    assert.ok(privacyHtml.includes('end-to-end encrypted'));
    assert.ok(privacyHtml.includes('<footer class="hidden md:block'));
    assert.equal(privacyHtml.includes('Super Admin'), false);
    assert.equal(privacyHtml.includes('MongoDB'), false);

    const adminRes = await fetch(`${baseUrl}/admin`);
    assert.equal(adminRes.status, 200);
    const adminHtml = await adminRes.text();
    assert.ok(adminHtml.includes('bg-white'));
    assert.equal(adminHtml.includes('bg-slate-950'), false);
  });
});
