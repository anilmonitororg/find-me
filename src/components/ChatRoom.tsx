'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  AlertTriangle,
  Check,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import type { ChatMessage, ChatSessionState, MemberInfo } from '@/types/findme';

interface ChatRoomProps {
  session: ChatSessionState;
  onExit: (notice?: { type: 'deleted' | 'left'; message: string }) => void;
  onCreateNewAfterDelete: () => void;
}

const MAX_MESSAGE_WORDS = 500;

const QUICK_PHRASES = [
  'Where are you right now? 📍',
  'Please call me back 📞',
  'I am safe here ✅',
  'Waiting near main gate 🚪',
  'Stay there, coming to you 🧭',
];

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getDayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function getWhatsAppDateLabel(ts: number): string {
  const target = new Date(ts);
  const now = new Date();
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((startNow.getTime() - startTarget.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) {
    return target.toLocaleDateString('en-US', { weekday: 'long' });
  }
  if (diffDays < 14) return 'A week ago';
  return target.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || '?';
}

function sanitizeTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export default function ChatRoom({ session, onExit, onCreateNewAfterDelete }: ChatRoomProps) {
  const [members, setMembers] = useState<MemberInfo[]>(session.members);
  const [messages, setMessages] = useState<ChatMessage[]>(session.messages);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [transportMode, setTransportMode] = useState<'socket' | 'serverless'>('socket');
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showPinBanner, setShowPinBanner] = useState(
    Boolean(session.createdPin || (session.member.isCreator && session.group.sharedPin))
  );
  const [pinVisible, setPinVisible] = useState(false);
  const [showMemberPins, setShowMemberPins] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [downloadingChat, setDownloadingChat] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [deletedState, setDeletedState] = useState<{ message: string } | null>(null);

  // Creator-only Add Member modal/inline state
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');
  const [newMemberPin, setNewMemberPin] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [addMemberErr, setAddMemberErr] = useState<string | null>(null);

  // Creator-only Delete confirmation modal
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingChat, setDeletingChat] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const everConnectedRef = useRef(false);
  const latestMsgTsRef = useRef<number>(
    session.messages.length > 0 ? session.messages[session.messages.length - 1].createdAt : 0
  );

  const onlineCount = useMemo(
    () => members.filter((m) => m.online).length,
    [members]
  );

  // Sync props when session refreshes
  useEffect(() => {
    setMembers(session.members);
    setMessages(session.messages);
    latestMsgTsRef.current =
      session.messages.length > 0 ? session.messages[session.messages.length - 1].createdAt : 0;
  }, [session.group.id, session.member.id]);

  // Connect Socket.IO real-time channel (or fall back automatically on Vercel serverless)
  useEffect(() => {
    everConnectedRef.current = false;
    let connectFailures = 0;
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
    const opts = {
      path: '/socket.io',
      auth: { token: session.token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    };

    const socket = socketUrl ? io(socketUrl, opts) : io(opts);
    socketRef.current = socket;

    socket.on('connect', () => {
      everConnectedRef.current = true;
      connectFailures = 0;
      setTransportMode('socket');
      setConnected(true);
      setErrorBanner(null);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('connect_error', () => {
      connectFailures += 1;
      setConnected(false);
      // When deployed on Vercel serverless without a Socket.IO host, /socket.io returns 404.
      // Switch cleanly to REST serverless live-sync so chat & presence continue working.
      if (!everConnectedRef.current && connectFailures >= 2) {
        socket.disconnect();
        setTransportMode('serverless');
        setConnected(true);
        setErrorBanner(null);
      }
    });

    socket.on('presence:update', (data: { onlineMemberIds?: string[] }) => {
      const onlineSet = new Set(data?.onlineMemberIds || []);
      setMembers((prev) =>
        prev.map((m) => ({
          ...m,
          online: onlineSet.has(m.id),
        }))
      );
    });

    socket.on('members:updated', (data: { members?: MemberInfo[] }) => {
      if (Array.isArray(data?.members)) {
        setMembers(data.members);
      }
    });

    socket.on('message:new', (msg: ChatMessage) => {
      if (!msg?.id) return;
      if (msg.createdAt > latestMsgTsRef.current) {
        latestMsgTsRef.current = msg.createdAt;
      }
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });

    socket.on('typing:update', (data: { memberId?: string; name?: string; isTyping?: boolean }) => {
      if (!data?.memberId || data.memberId === session.member.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (data.isTyping && data.name) {
          next[data.memberId!] = data.name;
        } else {
          delete next[data.memberId!];
        }
        return next;
      });
    });

    socket.on('chat:deleted', (data: { message?: string }) => {
      setDeletedState({
        message: data?.message || 'This chat has been deleted by the creator.',
      });
      setConfirmDeleteOpen(false);
      setConnected(false);
      try {
        sessionStorage.removeItem('findme_session_token');
      } catch {
        // ignore
      }
    });

    socket.on('auth:error', () => {
      onExit({ type: 'left', message: 'Chat session expired. Please log in with your phone and PIN.' });
    });

    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [session.token, session.member.id]);

  // Serverless live-sync polling when running on Vercel without an external Socket.IO host
  useEffect(() => {
    if (transportMode !== 'serverless' || deletedState) return;
    let active = true;

    async function syncMessages() {
      try {
        const res = await fetch(`/api/groups/messages?after=${latestMsgTsRef.current}`, {
          headers: { Authorization: `Bearer ${session.token}` },
          cache: 'no-store',
        });
        const data = await res.json();
        if (!active) return;

        if (res.status === 404 && data?.code === 'NO_RECORD_FOUND') {
          setDeletedState({
            message: data.message || 'This chat has been deleted.',
          });
          try {
            sessionStorage.removeItem('findme_session_token');
          } catch {
            // ignore
          }
          return;
        }

        if (res.ok && data.ok) {
          if (Array.isArray(data.members)) {
            setMembers(data.members);
          }
          if (Array.isArray(data.messages) && data.messages.length > 0) {
            const maxTs = data.messages.reduce(
              (acc: number, item: ChatMessage) => Math.max(acc, item.createdAt),
              latestMsgTsRef.current
            );
            latestMsgTsRef.current = maxTs;
            setMessages((prev) => {
              const seen = new Set(prev.map((m) => m.id));
              const added = (data.messages as ChatMessage[]).filter((m) => !seen.has(m.id));
              return added.length > 0 ? [...prev, ...added] : prev;
            });
          }
        }
      } catch {
        // retry on next interval
      }
    }

    void syncMessages();
    const pollTimer = setInterval(() => void syncMessages(), 1500);
    return () => {
      active = false;
      clearInterval(pollTimer);
    };
  }, [transportMode, deletedState, session.token]);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const typingNames = Object.values(typingUsers);

  function stopTypingSignal() {
    if (isTypingRef.current && socketRef.current?.connected) {
      socketRef.current.emit('typing:stop');
      isTypingRef.current = false;
    }
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
  }

  function handleDraftChange(val: string) {
    setDraft(val);
    const socket = socketRef.current;
    if (!socket?.connected) return;

    if (val.trim()) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        socket.emit('typing:start');
      }
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        stopTypingSignal();
      }, 1800);
    } else {
      stopTypingSignal();
    }
  }

  async function dispatchMessage(payload: { content?: string; imageUrl?: string | null }) {
    const content = (payload.content || '').trim();
    const imageUrl = payload.imageUrl?.trim() || null;
    if ((!content && !imageUrl) || sending) return;

    const words = countWords(content);
    if (words > MAX_MESSAGE_WORDS) {
      setErrorBanner(`Message cannot exceed ${MAX_MESSAGE_WORDS} words (currently ${words} words).`);
      return;
    }

    const socket = socketRef.current;
    if (socket?.connected) {
      setSending(true);
      setErrorBanner(null);
      stopTypingSignal();

      socket.emit(
        'message:send',
        { content, ...(imageUrl ? { imageUrl } : {}) },
        (ack: { ok: boolean; error?: string; message?: ChatMessage }) => {
          setSending(false);
          if (!ack?.ok) {
            setErrorBanner(ack?.error || 'Could not send message.');
            return;
          }
          setDraft('');
          if (ack.message) {
            if (ack.message.createdAt > latestMsgTsRef.current) {
              latestMsgTsRef.current = ack.message.createdAt;
            }
            setMessages((prev) =>
              prev.some((m) => m.id === ack.message!.id) ? prev : [...prev, ack.message!]
            );
          }
          inputRef.current?.focus();
        }
      );
      return;
    }

    if (transportMode !== 'serverless') {
      setErrorBanner('Reconnecting to live server... please wait a moment and try again.');
      return;
    }

    setSending(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/groups/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ content, ...(imageUrl ? { imageUrl } : {}) }),
      });
      const data = await res.json();
      if (res.status === 404 && data?.code === 'NO_RECORD_FOUND') {
        setDeletedState({ message: data.message || 'This chat has been deleted.' });
        return;
      }
      if (!res.ok || !data.ok) {
        setErrorBanner(data.message || 'Could not send message.');
        return;
      }
      setDraft('');
      if (data.message) {
        const msg = data.message as ChatMessage;
        if (msg.createdAt > latestMsgTsRef.current) {
          latestMsgTsRef.current = msg.createdAt;
        }
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      inputRef.current?.focus();
    } catch {
      setErrorBanner('Network error while sending message.');
    } finally {
      setSending(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    await dispatchMessage({ content: draft });
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || uploadingPhoto) return;

    if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.type)) {
      setErrorBanner('Only photo files (JPG, PNG, WEBP, or GIF) can be sent.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorBanner('Photo must be 5 MB or smaller.');
      return;
    }

    setUploadingPhoto(true);
    setErrorBanner(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/groups/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.imageUrl) {
        setErrorBanner(data.message || 'Could not upload photo.');
        return;
      }
      await dispatchMessage({ content: draft, imageUrl: data.imageUrl });
    } catch {
      setErrorBanner('Network error while uploading photo.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleDownloadChat() {
    if (!session.member.isCreator || downloadingChat) return;
    setDownloadingChat(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/groups/export', {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        setErrorBanner(data.message || 'Could not download chat.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pin2meet-chat-${session.group.code}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrorBanner('Network error while downloading chat.');
    } finally {
      setDownloadingChat(false);
    }
  }

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (addingMember) return;
    const cleanedPhone = newMemberPhone.replace(/\D/g, '').slice(0, 10);
    const cleanedPin = newMemberPin.replace(/\D/g, '').slice(0, 4);
    if (!/^\d{10}$/.test(cleanedPhone)) {
      setAddMemberErr('Please enter a valid 10-digit phone number.');
      return;
    }
    if (session.group.usesIndividualPins && !/^\d{4}$/.test(cleanedPin)) {
      setAddMemberErr('Please enter a valid 4-digit PIN for this person.');
      return;
    }
    setAddMemberErr(null);
    setAddingMember(true);

    try {
      const res = await fetch('/api/groups/members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          name: newMemberName,
          phone: cleanedPhone,
          ...(session.group.usesIndividualPins ? { pin: cleanedPin } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAddMemberErr(data.message || 'Could not add person.');
        setAddingMember(false);
        return;
      }
      setMembers(data.members);
      setNewMemberName('');
      setNewMemberPhone('');
      setNewMemberPin('');
      setShowAddMember(false);
    } catch {
      setAddMemberErr('Network error while adding person.');
    } finally {
      setAddingMember(false);
    }
  }

  async function handleConfirmDeleteChat() {
    if (deletingChat) return;
    setDeletingChat(true);
    try {
      const res = await fetch('/api/groups/current', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ reason: 'Deleted by group creator' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorBanner(data.message || 'Could not delete chat.');
        setDeletingChat(false);
        setConfirmDeleteOpen(false);
        return;
      }
      setDeletedState({
        message: 'You deleted this private chat. It is archived in the Bin — as the creator, you can restore it within 30 days using your phone and PIN.',
      });
      setConfirmDeleteOpen(false);
      try {
        sessionStorage.removeItem('findme_session_token');
      } catch {
        // ignore
      }
    } catch {
      setErrorBanner('Network error while deleting chat.');
      setDeletingChat(false);
    }
  }

  function handleExitRoom() {
    if (socketRef.current?.connected) {
      socketRef.current.emit('chat:leave');
    }
    onExit({ type: 'left', message: 'You safely exited the chat on this device.' });
  }

  // Render Deleted Closure Overlay if chat was deleted
  if (deletedState) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white border border-rose-200 shadow-xl p-6 sm:p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <Trash2 className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Chat Deleted</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{deletedState.message}</p>
          <p className="mt-3 text-xs text-slate-500">
            This record is now archived in the Super Admin Bin. Logging in again with the previous phone numbers will show &ldquo;No record found&rdquo;.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onCreateNewAfterDelete}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create New Record
            </button>
            <button
              type="button"
              onClick={() => onExit()}
              className="flex-1 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  function renderMembersPanelContent() {
    return (
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-600" />
              Group Contacts ({members.length} / 500)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 mr-1.5 align-middle" />
              {onlineCount} active / online now
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {session.member.isCreator && (
              <button
                type="button"
                onClick={() => setShowMemberPins((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
              >
                {showMemberPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showMemberPins ? 'Hide PINs' : 'View PINs'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              aria-label="Close contacts drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-2.5">
          {members.map((m, idx) => {
            const isMe = m.id === session.member.id;
            const visiblePin = m.memberPin || session.group.sharedPin;
            return (
              <div
                key={m.id}
                className={`rounded-xl border p-3 transition ${
                  m.online
                    ? 'border-emerald-200 bg-emerald-50/35'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 border border-slate-200 rounded-md px-1.5 py-0.5 shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="relative shrink-0">
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold ${
                          m.isCreator
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {getInitials(m.name)}
                      </div>
                      <span
                        title={m.online ? 'Active in chat now' : 'Offline'}
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                          m.online ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {m.name}
                        </span>
                        {m.isCreator && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Crown className="h-2.5 w-2.5" />
                            Creator
                          </span>
                        )}
                        {isMe && (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-slate-600 mt-0.5 truncate">
                        {m.phone}
                      </p>
                      {session.member.isCreator && showMemberPins && visiblePin && (
                        <p className="text-[11px] font-mono font-bold text-amber-800 mt-0.5">
                          PIN: {visiblePin}
                        </p>
                      )}
                      <p className="text-[11px] mt-0.5 font-medium">
                        {m.online ? (
                          <span className="text-emerald-700">● Active &amp; chatting</span>
                        ) : (
                          <span className="text-slate-400">Offline</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <a
                    href={sanitizeTelHref(m.phone)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 active:scale-[0.99] transition"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call Now
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(m.phone, m.id)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}

          {session.member.isCreator && (
            <div className="pt-2">
              {!showAddMember ? (
                <button
                  type="button"
                  onClick={() => setShowAddMember(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-teal-300 bg-teal-50/50 px-3 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 transition cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  Add Another Person to Group
                </button>
              ) : (
                <form
                  onSubmit={handleAddMember}
                  className="rounded-xl border border-teal-200 bg-teal-50/40 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-teal-900">Add Person</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMember(false);
                        setAddMemberErr(null);
                      }}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Full name"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm outline-none focus:border-teal-500"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="\d{10}"
                    maxLength={10}
                    required
                    placeholder="Phone number"
                    value={newMemberPhone}
                    onChange={(e) =>
                      setNewMemberPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm font-mono outline-none focus:border-teal-500"
                  />
                  {session.group.usesIndividualPins && (
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="\d{4}"
                      maxLength={4}
                      required
                      placeholder="4-digit PIN *"
                      value={newMemberPin}
                      onChange={(e) =>
                        setNewMemberPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm font-mono outline-none focus:border-teal-500"
                    />
                  )}
                  {addMemberErr && (
                    <p className="text-xs text-rose-600 font-medium">{addMemberErr}</p>
                  )}
                  <button
                    type="submit"
                    disabled={addingMember}
                    className="w-full rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                  >
                    {addingMember ? 'Adding...' : 'Add to Record'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="p-3 border-t border-slate-200 bg-slate-50 space-y-2">
          {session.member.isCreator ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={downloadingChat}
                onClick={handleDownloadChat}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-60 transition cursor-pointer whitespace-nowrap"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>{downloadingChat ? 'Downloading...' : 'Download Chat'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>Delete Chat</span>
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 text-center leading-snug">
              Only group creator <span className="font-semibold text-slate-700">{session.group.creatorName}</span> can delete or download this chat.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-slate-100 overflow-hidden">
      {/* Sticky Top Chat Header */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 shadow-xs z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleExitRoom}
              title="Exit / Lock chat on this device"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition shrink-0 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Exit</span>
            </button>

            <BrandLogo size={34} className="hidden xs:block drop-shadow-2xs" />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {session.group.title}
                </h1>
                <span className="hidden xs:inline-block rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[11px] font-mono font-semibold text-slate-700 shrink-0">
                  #{session.group.code}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {onlineCount} / {members.length} Active
                </span>
                <span className="inline-flex items-center gap-1">
                  {connected ? (
                    <>
                      <Wifi className="h-3 w-3 text-teal-600" />
                      <span className="text-teal-700 font-medium">
                        {transportMode === 'serverless' ? 'Live Sync' : 'Instant Live'}
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3 text-amber-600" />
                      <span className="text-amber-700 font-medium">Reconnecting...</span>
                    </>
                  )}
                </span>
                {session.group.meetingNote && (
                  <span className="hidden md:inline-flex items-center gap-1 text-slate-600 truncate max-w-xs">
                    <MapPin className="h-3 w-3 text-rose-500 shrink-0" />
                    {session.group.meetingNote}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 transition cursor-pointer"
            >
              <Users className="h-4 w-4" />
              <span>People ({members.length})</span>
            </button>

            {session.member.isCreator && (
              <>
                <button
                  type="button"
                  disabled={downloadingChat}
                  onClick={handleDownloadChat}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-60 transition cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  <span>{downloadingChat ? 'Downloading...' : 'Download Chat'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Chat</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Meeting note strip on small screens */}
        {session.group.meetingNote && (
          <div className="md:hidden mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-1.5 text-xs text-amber-900">
            <MapPin className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span className="truncate font-medium">Meetup: {session.group.meetingNote}</span>
          </div>
        )}

        {/* Mobile Quick Contacts & One-Tap Call Bar */}
        <div className="lg:hidden mt-2 flex items-center gap-1.5 overflow-x-auto thin-scroll pb-0.5">
          {members.map((m) => (
            <a
              key={m.id}
              href={sanitizeTelHref(m.phone)}
              title={`Call ${m.name} (${m.phone})`}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                m.online
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  m.online ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <span className="max-w-[96px] truncate">{m.name}</span>
              <Phone className="h-3 w-3 text-teal-600 shrink-0" />
            </a>
          ))}
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 max-w-7xl w-full mx-auto flex">
        {/* Chat Column */}
        <section className="flex-1 min-w-0 flex flex-col bg-slate-50">
          {/* Newly Created / Creator PIN Share Banner */}
          {showPinBanner && (session.createdPin || session.group.sharedPin) && (() => {
            const activeBannerPin = session.createdPin || session.group.sharedPin || '';
            return (
              <div className="shrink-0 bg-teal-900 text-white px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="h-4 w-4 text-teal-300 shrink-0" />
                  <span className="leading-snug">
                    ID <strong className="font-mono">#{session.group.code}</strong> • Group PIN{' '}
                    <strong className="font-mono bg-teal-800 px-1.5 py-0.5 rounded">
                      {pinVisible ? activeBannerPin : '•'.repeat(activeBannerPin.length)}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPinVisible((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-800 hover:bg-teal-700 px-2.5 py-1.5 font-semibold cursor-pointer"
                  >
                    {pinVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {pinVisible ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `Pin2Meet Group: ${session.group.title} (#${session.group.code})\nPIN: ${activeBannerPin}\nMembers: ${members
                          .map((m) => `${m.name} (${m.phone})`)
                          .join(', ')}`,
                        'pin-banner'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white text-teal-900 hover:bg-teal-50 px-2.5 py-1.5 font-bold cursor-pointer"
                  >
                    {copiedId === 'pin-banner' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedId === 'pin-banner' ? 'Copied' : 'Copy Info'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPinBanner(false)}
                    className="p-1 text-teal-200 hover:text-white cursor-pointer"
                    aria-label="Dismiss banner"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })()}

          {errorBanner && (
            <div className="shrink-0 bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-700 flex items-center justify-between gap-2">
              <span className="font-medium">{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Message Feed with WhatsApp-style Date Dividers */}
          <div className="flex-1 overflow-y-auto thin-scroll px-3 sm:px-6 py-4 space-y-3">
            {messages.map((msg, idx) => {
              const showDateHeader =
                idx === 0 || getDayKey(messages[idx - 1].createdAt) !== getDayKey(msg.createdAt);
              const dateHeaderEl = showDateHeader ? (
                <div className="sticky top-1 z-10 flex justify-center my-2 pointer-events-none">
                  <span className="rounded-full bg-white/95 border border-slate-200 shadow-2xs px-3 py-1 text-[11px] font-bold text-slate-600">
                    {getWhatsAppDateLabel(msg.createdAt)}
                  </span>
                </div>
              ) : null;

              if (msg.isSystem) {
                return (
                  <React.Fragment key={msg.id}>
                    {dateHeaderEl}
                    <div className="flex justify-center my-2">
                      <div className="max-w-lg rounded-full bg-slate-200/80 px-3.5 py-1.5 text-[11px] font-medium text-slate-700 text-center">
                        {msg.content}
                      </div>
                    </div>
                  </React.Fragment>
                );
              }

              const isMine = msg.memberId === session.member.id;
              return (
                <React.Fragment key={msg.id}>
                  {dateHeaderEl}
                  <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    {!isMine && (
                      <div className="flex items-center gap-1.5 mb-1 px-1">
                        <span className="text-xs font-bold text-slate-800">{msg.senderName}</span>
                        {msg.senderPhone && (
                          <span className="text-[11px] font-mono text-slate-400">
                            {msg.senderPhone}
                          </span>
                        )}
                      </div>
                    )}
                    <div
                      className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-3.5 py-2.5 shadow-xs break-words ${
                        isMine
                          ? 'bg-teal-600 text-white rounded-br-sm'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                      }`}
                    >
                      {msg.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewImageUrl(msg.imageUrl!)}
                          className="block mb-1.5 overflow-hidden rounded-xl border border-black/10 cursor-pointer"
                        >
                          <img
                            src={msg.imageUrl}
                            alt="Chat photo"
                            className="max-h-64 w-auto object-cover rounded-xl"
                          />
                        </button>
                      )}
                      {msg.content && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      )}
                      <p
                        className={`text-[10px] mt-1 text-right ${
                          isMine ? 'text-teal-100' : 'text-slate-400'
                        }`}
                      >
                        {isMine ? 'You • ' : ''}
                        {formatTime(msg.createdAt)}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}

            {typingNames.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-slate-500 italic px-1">
                <span className="inline-flex gap-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-bounce [animation-delay:0.15s]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-bounce [animation-delay:0.3s]" />
                </span>
                {typingNames.join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing...
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Emergency Phrase Chips */}
          <div className="shrink-0 border-t border-slate-200 bg-white/90 px-3 sm:px-5 pt-2 pb-1 flex items-center gap-1.5 overflow-x-auto thin-scroll">
            {QUICK_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => {
                  handleDraftChange(phrase);
                  inputRef.current?.focus();
                }}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-200 px-3 py-1 text-xs font-medium text-slate-700 transition cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>

          {/* Message Input Composer (500-word limit + Photo-only Attach) */}
          <form
            onSubmit={handleSendMessage}
            className="shrink-0 bg-white px-3 sm:px-5 py-3 flex items-end gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handlePhotoSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto || sending}
              onClick={() => photoInputRef.current?.click()}
              title="Attach Photo"
              aria-label="Attach Photo"
              className="shrink-0 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-600 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200 disabled:opacity-50 transition cursor-pointer"
            >
              {uploadingPhoto ? (
                <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
              ) : (
                <ImagePlus className="h-5 w-5" />
              )}
            </button>
            <div className="flex-1 min-w-0">
              <textarea
                ref={inputRef}
                rows={1}
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void dispatchMessage({ content: draft });
                  }
                }}
                placeholder={`Message ${session.group.title}...`}
                className="w-full resize-none rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-base sm:text-sm text-slate-900 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 max-h-32 overflow-y-auto"
              />
              {countWords(draft) >= 30 && (
                <p
                  className={`text-[10px] font-mono mt-0.5 text-right ${
                    countWords(draft) > MAX_MESSAGE_WORDS ? 'text-rose-600 font-bold' : 'text-slate-400'
                  }`}
                >
                  {countWords(draft)} / {MAX_MESSAGE_WORDS} words
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={!draft.trim() || sending || countWords(draft) > MAX_MESSAGE_WORDS}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 sm:px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>

        {/* Desktop Contacts Sidebar */}
        <aside className="hidden lg:block w-80 xl:w-96 border-l border-slate-200 bg-white shrink-0">
          {renderMembersPanelContent()}
        </aside>
      </div>

      {/* Mobile Contacts Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-full max-w-sm bg-white h-full shadow-2xl z-10 flex flex-col">
            {renderMembersPanelContent()}
          </aside>
        </div>
      )}

      {/* Full-Screen Photo Lightbox */}
      {previewImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewImageUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImageUrl(null)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Close photo preview"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={previewImageUrl}
            alt="Full size chat photo"
            className="max-h-[90dvh] max-w-[95vw] rounded-xl object-contain"
          />
        </div>
      )}

      {/* Creator-Only Delete Confirmation Modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Delete This Group Chat?</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  All active members will be disconnected immediately and this record will move to the{' '}
                  <strong>Bin</strong>. Other members will see &ldquo;No record found&rdquo;, while you (the creator) can still restore it within <strong>30 days</strong> using your phone &amp; PIN.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
              <button
                type="button"
                disabled={deletingChat}
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingChat}
                onClick={handleConfirmDeleteChat}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingChat ? 'Deleting...' : 'Yes, Delete Chat'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
