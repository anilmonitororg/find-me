import http from 'node:http';
import next from 'next';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB, disconnectDB } from './src/lib/mongodb';
import {
  ADMIN_COOKIE_NAME,
  checkRateLimit,
  parseCookies,
  verifyToken,
  type AdminTokenPayload,
  type MemberTokenPayload,
} from './src/lib/auth';
import {
  addMessageRecord,
  ensureSeedSettings,
  getGroupSessionData,
  getSessionSecret,
} from './src/lib/models';
import {
  addOnlineSocket,
  broadcastPresence,
  notifyAdminRefresh,
  removeOnlineSocket,
  setSocketIO,
} from './src/lib/presence';

const isProdFlag = process.argv.includes('--prod');
const dev = !isProdFlag && process.env.NODE_ENV !== 'production';
const hostname = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT) || 3000;

async function startServer() {
  await connectDB();
  await ensureSeedSettings();

  const nextApp = next({ dev, hostname, port });
  const handle = nextApp.getRequestHandler();
  await nextApp.prepare();

  const sessionSecret = await getSessionSecret();

  const httpServer = http.createServer((req, res) => {
    void handle(req, res);
  });

  const allowedOriginsEnv = process.env.ALLOWED_ORIGINS?.trim();
  const corsOrigin = allowedOriginsEnv
    ? allowedOriginsEnv === '*'
      ? true
      : allowedOriginsEnv.split(',').map((o) => o.trim()).filter(Boolean)
    : undefined;

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    pingInterval: 15000,
    pingTimeout: 10000,
    ...(corsOrigin
      ? {
          cors: {
            origin: corsOrigin,
            credentials: true,
          },
        }
      : {}),
  });

  setSocketIO(io);

  // Authenticate and preload session state BEFORE 'connection' fires so rooms and
  // message listeners attach synchronously without any connect-to-emit race condition.
  io.use(async (socket, nextMiddleware) => {
    try {
      const auth = (socket.handshake.auth || {}) as { token?: string; role?: string };

      if (auth.role === 'admin') {
        const cookies = parseCookies(socket.handshake.headers.cookie);
        const token = cookies[ADMIN_COOKIE_NAME] || auth.token;
        const adminPayload = verifyToken<AdminTokenPayload>(token, sessionSecret);
        if (!adminPayload || adminPayload.role !== 'admin') {
          socket.data.authError = 'Admin authorization failed.';
          return nextMiddleware();
        }
        socket.data.role = 'admin';
        return nextMiddleware();
      }

      const payload = verifyToken<MemberTokenPayload>(auth.token, sessionSecret);
      if (!payload || payload.role !== 'member' || !payload.groupId || !payload.memberId) {
        socket.data.authError = 'Invalid chat session token.';
        return nextMiddleware();
      }

      const sessionData = await getGroupSessionData(payload.groupId, payload.memberId);
      if (!sessionData) {
        socket.data.deletedGroupId = payload.groupId;
        return nextMiddleware();
      }

      socket.data.role = 'member';
      socket.data.sessionData = sessionData;
      return nextMiddleware();
    } catch {
      return nextMiddleware(new Error('Socket authentication error.'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.authError) {
      socket.emit('auth:error', { message: socket.data.authError });
      socket.disconnect(true);
      return;
    }

    if (socket.data.deletedGroupId) {
      socket.emit('chat:deleted', {
        groupId: socket.data.deletedGroupId,
        reason: 'not_found',
        message: 'This chat was deleted or no longer exists.',
      });
      socket.disconnect(true);
      return;
    }

    if (socket.data.role === 'admin') {
      void socket.join('admin');
      socket.emit('admin:connected', { ok: true });
      return;
    }

    const sessionData = socket.data.sessionData as Awaited<ReturnType<typeof getGroupSessionData>>;
    if (!sessionData) {
      socket.disconnect(true);
      return;
    }

    const { group, member } = sessionData;
    const room = `group:${group.id}`;

    socket.data.groupId = group.id;
    socket.data.memberId = member.id;
    socket.data.memberName = member.name;
    socket.data.memberPhone = member.phone;

    void socket.join(room);
    addOnlineSocket(group.id, member.id, socket.id);

    broadcastPresence(group.id);
    notifyAdminRefresh();

    socket.on(
      'message:send',
      async (
        data: { content?: string; imageUrl?: string | null } | undefined,
        ack?: (res: { ok: boolean; message?: unknown; error?: string }) => void
      ) => {
        try {
          if (
            !checkRateLimit(`socket-msg:${group.id}:${member.id}`, {
              windowMs: 15_000,
              max: 25,
            })
          ) {
            ack?.({ ok: false, error: 'You are sending messages too quickly. Please wait a moment.' });
            return;
          }

          const text = typeof data?.content === 'string' ? data.content.trim() : '';
          const imageUrl = typeof data?.imageUrl === 'string' ? data.imageUrl.trim() : null;
          if (!text && !imageUrl) {
            ack?.({ ok: false, error: 'Please type a message or attach a photo.' });
            return;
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
            if (result.statusCode === 404) {
              socket.emit('chat:deleted', {
                groupId: group.id,
                reason: 'deleted',
                message: 'This chat was deleted and is now closed.',
              });
              socket.disconnect(true);
            }
            ack?.({ ok: false, error: result.message });
            return;
          }

          io.to(room).emit('message:new', result.message);
          notifyAdminRefresh();
          ack?.({ ok: true, message: result.message });
        } catch {
          ack?.({ ok: false, error: 'Failed to send message.' });
        }
      }
    );

    socket.on('typing:start', () => {
      if (
        !checkRateLimit(`socket-typing:${socket.id}`, {
          windowMs: 10_000,
          max: 25,
        })
      ) {
        return;
      }
      socket.to(room).emit('typing:update', {
        memberId: member.id,
        name: member.name,
        isTyping: true,
      });
    });

    socket.on('typing:stop', () => {
      socket.to(room).emit('typing:update', {
        memberId: member.id,
        name: member.name,
        isTyping: false,
      });
    });

    socket.on('chat:leave', () => {
      removeOnlineSocket(group.id, member.id, socket.id);
      socket.to(room).emit('typing:update', {
        memberId: member.id,
        name: member.name,
        isTyping: false,
      });
      broadcastPresence(group.id);
      notifyAdminRefresh();
      void socket.leave(room);
      socket.disconnect(true);
    });

    socket.on('disconnect', () => {
      removeOnlineSocket(group.id, member.id, socket.id);
      socket.to(room).emit('typing:update', {
        memberId: member.id,
        name: member.name,
        isTyping: false,
      });
      broadcastPresence(group.id);
      notifyAdminRefresh();
    });
  });

  httpServer.listen(port, hostname, () => {
    console.log(
      `[Pin2Meet] Next.js + Socket.IO server running at http://localhost:${port} (${
        dev ? 'dev' : 'production'
      })`
    );
    console.log(`[Pin2Meet] Super Admin Dashboard: http://localhost:${port}/admin`);
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log('\n[Pin2Meet] Shutting down cleanly...');
    io.close();
    httpServer.close();
    await disconnectDB();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

startServer().catch((err) => {
  console.error('[Pin2Meet] Fatal startup error:', err);
  process.exit(1);
});
