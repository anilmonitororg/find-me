'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { io, type Socket } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  ArchiveRestore,
  ArrowLeft,
  CheckCircle2,
  Compass,
  Crown,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  Settings,
  Trash2,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import type {
  AdminDashboardPayload,
  AdminGroupSummary,
  ChatMessage,
  GroupInfo,
  MemberInfo,
} from '@/types/findme';

type AdminTab = 'overview' | 'active' | 'bin' | 'logs' | 'settings';

interface GroupDetailData {
  group: GroupInfo;
  members: MemberInfo[];
  messages: ChatMessage[];
}

function formatDateTime(ts: number | null | undefined): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export default function AdminDashboard() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminUser, setAdminUser] = useState<string | null>(null);

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dashboard, setDashboard] = useState<AdminDashboardPayload | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Inspect group modal/drawer state
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [inspectData, setInspectData] = useState<GroupDetailData | null>(null);
  const [loadingInspect, setLoadingInspect] = useState(false);
  const [resetPinValue, setResetPinValue] = useState('');
  const [noticeText, setNoticeText] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Confirmation modal
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'danger' | 'warn';
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Settings password form
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  function showToast(type: 'ok' | 'err', text: string) {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }

  const fetchDashboard = useCallback(
    async (query = search) => {
      setLoadingDash(true);
      try {
        const res = await fetch(`/api/admin/dashboard?search=${encodeURIComponent(query)}`, {
          cache: 'no-store',
        });
        if (res.status === 401) {
          setAdminUser(null);
          setDashboard(null);
          return;
        }
        const data = await res.json();
        if (res.ok && data.ok) {
          setDashboard(data);
        }
      } catch {
        // ignore transient refresh errors
      } finally {
        setLoadingDash(false);
      }
    },
    [search]
  );

  const fetchGroupDetail = useCallback(async (groupId: string) => {
    setLoadingInspect(true);
    try {
      const res = await fetch(`/api/admin/groups/${groupId}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setInspectData({
          group: data.group,
          members: data.members,
          messages: data.messages,
        });
      } else {
        setInspectId(null);
        setInspectData(null);
      }
    } catch {
      showToast('err', 'Failed to load group details.');
    } finally {
      setLoadingInspect(false);
    }
  }, []);

  // Check initial admin auth cookie
  useEffect(() => {
    let cancelled = false;
    async function checkMe() {
      try {
        const res = await fetch('/api/admin/me', { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled && res.ok && data.ok) {
          setAdminUser(data.username);
        }
      } catch {
        // not signed in
      } finally {
        if (!cancelled) setCheckingAuth(false);
      }
    }
    void checkMe();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch dashboard whenever authenticated or search changes
  useEffect(() => {
    if (!adminUser) return;
    const timer = setTimeout(() => {
      void fetchDashboard(search);
    }, 150);
    return () => clearTimeout(timer);
  }, [adminUser, search, fetchDashboard]);

  // Real-time Socket.IO subscription for Super Admin (with serverless polling fallback)
  useEffect(() => {
    if (!adminUser) return;
    let everConnected = false;
    let connectFailures = 0;
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;

    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
    const opts = {
      path: '/socket.io',
      auth: { role: 'admin' },
      reconnection: true,
    };
    const socket: Socket = socketUrl ? io(socketUrl, opts) : io(opts);

    socket.on('admin:connected', () => {
      everConnected = true;
      connectFailures = 0;
      setLiveConnected(true);
      if (fallbackTimer) {
        clearInterval(fallbackTimer);
        fallbackTimer = null;
      }
    });

    socket.on('disconnect', () => {
      setLiveConnected(false);
    });

    socket.on('connect_error', () => {
      connectFailures += 1;
      if (!everConnected && connectFailures >= 2) {
        socket.disconnect();
        setLiveConnected(false);
        if (!fallbackTimer) {
          fallbackTimer = setInterval(() => {
            void fetchDashboard(search);
            if (inspectId) {
              void fetchGroupDetail(inspectId);
            }
          }, 5000);
        }
      }
    });

    socket.on('admin:refresh', () => {
      void fetchDashboard(search);
      if (inspectId) {
        void fetchGroupDetail(inspectId);
      }
    });

    return () => {
      if (fallbackTimer) clearInterval(fallbackTimer);
      socket.disconnect();
      setLiveConnected(false);
    };
  }, [adminUser, search, inspectId, fetchDashboard, fetchGroupDetail]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    if (loggingIn) return;
    setLoginError(null);
    setLoggingIn(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setLoginError(data.message || 'Invalid credentials.');
        setLoggingIn(false);
        return;
      }
      setAdminUser(data.username);
      setPassword('');
    } catch {
      setLoginError('Network error while logging in.');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleAdminLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAdminUser(null);
    setDashboard(null);
    setInspectId(null);
    setInspectData(null);
  }

  async function handleMoveToBin(group: AdminGroupSummary | GroupInfo) {
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/groups/${group.id}/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Moved to bin by Super Admin' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('err', data.message || 'Failed to move to Bin.');
      } else {
        showToast('ok', `Moved "${group.title}" (${group.code}) to Bin.`);
        if (inspectId === group.id) {
          await fetchGroupDetail(group.id);
        }
        await fetchDashboard(search);
      }
    } finally {
      setActionBusy(false);
      setConfirmAction(null);
    }
  }

  async function handleRestore(group: AdminGroupSummary | GroupInfo) {
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/groups/${group.id}/restore`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('err', data.message || 'Could not restore group.');
      } else {
        showToast('ok', `Restored "${group.title}" (${group.code}) to Active Groups.`);
        if (inspectId === group.id) {
          await fetchGroupDetail(group.id);
        }
        await fetchDashboard(search);
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handlePurge(group: AdminGroupSummary | GroupInfo) {
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/groups/${group.id}/purge`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('err', data.message || 'Could not purge record.');
      } else {
        showToast('ok', `Permanently purged "${group.title}" (${group.code}).`);
        if (inspectId === group.id) {
          setInspectId(null);
          setInspectData(null);
        }
        await fetchDashboard(search);
      }
    } finally {
      setActionBusy(false);
      setConfirmAction(null);
    }
  }

  async function handleEmptyBin() {
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/bin/empty', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('err', data.message || 'Failed to empty Bin.');
      } else {
        showToast('ok', data.message);
        await fetchDashboard(search);
      }
    } finally {
      setActionBusy(false);
      setConfirmAction(null);
    }
  }

  async function handleResetPin(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectData || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/groups/${inspectData.group.id}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPin: resetPinValue.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('err', data.message || 'Failed to reset PIN.');
      } else {
        showToast('ok', `PIN updated for ${inspectData.group.code}.`);
        setResetPinValue('');
        await fetchGroupDetail(inspectData.group.id);
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectData || !noticeText.trim() || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/groups/${inspectData.group.id}/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: noticeText.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('err', data.message || 'Failed to send notice.');
      } else {
        showToast('ok', 'Admin notice broadcast to live chat.');
        setNoticeText('');
        await fetchGroupDetail(inspectData.group.id);
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (savingPass) return;
    if (newPass !== confirmPass) {
      showToast('err', 'New passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      const res = await fetch('/api/admin/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: currPass, newPassword: newPass }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('err', data.message || 'Could not update password.');
      } else {
        showToast('ok', 'Super Admin password updated.');
        setCurrPass('');
        setNewPass('');
        setConfirmPass('');
      }
    } finally {
      setSavingPass(false);
    }
  }

  function openInspector(groupId: string) {
    setInspectId(groupId);
    setResetPinValue('');
    setNoticeText('');
    void fetchGroupDetail(groupId);
  }

  if (checkingAuth) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-3 border-teal-400 border-t-transparent animate-spin" />
          <p className="text-sm font-medium">Loading Super Admin Console...</p>
        </div>
      </div>
    );
  }

  // ==================== ADMIN LOGIN GATE ====================
  if (!adminUser) {
    return (
      <div className="min-h-[100dvh] flex flex-col justify-center items-center bg-slate-950 p-4">
        <div className="w-full max-w-md space-y-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Pin2Meet Public Site
          </Link>

          <div className="rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <BrandLogo size={46} className="drop-shadow-sm" />
              <div>
                <h1 className="text-xl font-extrabold text-white">Pin2Meet Super Admin</h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Authorized administrators only. Public users do not need login.
                </p>
              </div>
            </div>

            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Admin Username
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter admin username"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base sm:text-sm text-white outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-12 py-3 text-base sm:text-sm text-white outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-xl bg-teal-600 hover:bg-teal-500 px-4 py-3.5 text-sm font-bold text-white transition disabled:opacity-60 cursor-pointer"
              >
                {loggingIn ? 'Signing In...' : 'Sign In to Super Admin'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const stats = dashboard?.stats || {
    activeGroups: 0,
    deletedGroups: 0,
    totalActiveMembers: 0,
    totalMessages: 0,
    liveOnlineUsers: 0,
    liveSockets: 0,
    uptimeSeconds: 0,
    mongoMode: 'MongoDB',
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'active',
      label: 'Active Groups',
      icon: <FolderOpen className="h-4 w-4" />,
      badge: stats.activeGroups,
    },
    {
      id: 'bin',
      label: 'Bin (Deleted)',
      icon: <Trash2 className="h-4 w-4" />,
      badge: stats.deletedGroups,
    },
    { id: 'logs', label: 'Activity Logs', icon: <Activity className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings & Export', icon: <Settings className="h-4 w-4" /> },
  ];

  function renderSidebarLinks(onSelect?: () => void) {
    return (
      <div className="flex flex-col h-full bg-slate-900 text-slate-200">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={36} />
            <div>
              <div className="text-sm font-extrabold text-white tracking-tight">Pin2Meet</div>
              <div className="text-[11px] font-medium text-teal-400">Super Admin</div>
            </div>
          </div>
          {onSelect && (
            <button
              type="button"
              onClick={onSelect}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  onSelect?.();
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.id === 'bin' && item.badge > 0
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="rounded-xl bg-slate-800/70 px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Signed in as</span>
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {liveConnected ? 'Live' : 'Sync'}
              </span>
            </div>
            <div className="font-bold text-white mt-0.5 truncate">{adminUser}</div>
          </div>

          <Link
            href="/"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
          >
            <Compass className="h-3.5 w-3.5 text-teal-400" />
            Public Website
          </Link>

          <button
            type="button"
            onClick={handleAdminLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout Admin
          </button>
        </div>
      </div>
    );
  }

  function renderActiveGroupsSection(groups: AdminGroupSummary[]) {
    if (groups.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <FolderOpen className="h-8 w-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No active groups found</p>
          <p className="text-xs text-slate-500 mt-1">
            {search ? 'Try clearing your search query.' : 'Active private chats created by users will appear here live.'}
          </p>
        </div>
      );
    }

    return (
      <>
        {/* Mobile Cards */}
        <div className="grid grid-cols-1 gap-3 md:hidden">
          {groups.map((g) => (
            <div key={g.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 truncate">{g.title}</span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-mono font-semibold text-slate-700">
                      {g.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Creator: <strong className="text-slate-700">{g.creatorName}</strong> ({g.creatorPhone})
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {g.onlineCount} online
                </span>
              </div>

              <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                <span className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1">
                  {g.memberCount} Members
                </span>
                <span className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1">
                  {g.messageCount} Messages
                </span>
                <span className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1">
                  {formatDateTime(g.createdAt)}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openInspector(g.id)}
                  className="flex-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Inspect &amp; Manage
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({
                      title: 'Move Group to Bin?',
                      description: `This will close "${g.title}" (${g.code}) for all members and move it to the Bin.`,
                      confirmLabel: 'Move to Bin',
                      tone: 'warn',
                      onConfirm: () => handleMoveToBin(g),
                    })
                  }
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  Bin
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Group / Code</th>
                  <th className="py-3.5 px-4">Creator</th>
                  <th className="py-3.5 px-4">People</th>
                  <th className="py-3.5 px-4">Online</th>
                  <th className="py-3.5 px-4">Messages</th>
                  <th className="py-3.5 px-4">Last Activity</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {groups.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{g.title}</div>
                      <div className="text-xs font-mono text-slate-500">{g.code}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{g.creatorName}</div>
                      <div className="text-xs font-mono text-slate-500">{g.creatorPhone}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">{g.memberCount}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          g.onlineCount > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            g.onlineCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                          }`}
                        />
                        {g.onlineCount} active
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">{g.messageCount}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {formatDateTime(g.updatedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openInspector(g.id)}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            title: 'Move Group to Bin?',
                            description: `Close "${g.title}" (${g.code}) and move it to the Bin?`,
                            confirmLabel: 'Move to Bin',
                            tone: 'warn',
                            onConfirm: () => handleMoveToBin(g),
                          })
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        Move to Bin
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  function renderBinSection(groups: AdminGroupSummary[]) {
    if (groups.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Trash2 className="h-8 w-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">Bin is empty</p>
          <p className="text-xs text-slate-500 mt-1">
            When a group creator deletes their chat (or an admin moves one here), it appears in the Bin with full audit info.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {groups.map((g) => (
          <div
            key={g.id}
            className="rounded-2xl bg-white border border-rose-200/80 p-4 sm:p-5 shadow-2xs space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-base text-slate-900">{g.title}</span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700">
                    {g.code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      g.deletedBy === 'creator'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {g.deletedBy === 'creator' ? 'Deleted by Creator' : 'Deleted by Super Admin'}
                  </span>
                  {g.deletedBy === 'creator' && g.deletedAt && (() => {
                    const daysLeft = Math.ceil(
                      (g.deletedAt + 30 * 24 * 60 * 60 * 1000 - Date.now()) / (24 * 60 * 60 * 1000)
                    );
                    return (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          daysLeft > 0
                            ? 'bg-teal-50 text-teal-800 border border-teal-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {daysLeft > 0
                          ? `Creator restore: ${daysLeft}d left`
                          : '30d creator window expired'}
                      </span>
                    );
                  })()}
                </div>
                <p className="text-xs text-slate-600">
                  Creator: <strong>{g.creatorName}</strong> ({g.creatorPhone}) • Deleted at{' '}
                  <strong>{formatDateTime(g.deletedAt)}</strong>
                </p>
                {g.deleteReason && (
                  <p className="text-xs text-slate-500 italic">Reason: {g.deleteReason}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openInspector(g.id)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  View Transcript
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleRestore(g)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  Restore
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    setConfirmAction({
                      title: 'Permanently Delete Record?',
                      description: `This will permanently erase "${g.title}" (${g.code}) and all its messages from MongoDB. This cannot be undone.`,
                      confirmLabel: 'Purge Forever',
                      tone: 'danger',
                      onConfirm: () => handlePurge(g),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Purge
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
              {g.members.map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700"
                >
                  {m.isCreator && <Crown className="h-3 w-3 text-amber-500" />}
                  <span className="font-semibold">{m.name}</span>
                  <span className="font-mono text-slate-400">{m.phone}</span>
                </span>
              ))}
              <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                {g.messageCount} archived message(s)
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex bg-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-0 h-[100dvh]">
        {renderSidebarLinks()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarLinks(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Real-time Socket.IO monitoring &amp; MongoDB record management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, code..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-base sm:text-xs text-slate-900 outline-none focus:bg-white focus:border-teal-500"
              />
            </div>
            <button
              type="button"
              onClick={() => void fetchDashboard(search)}
              title="Refresh data"
              className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${loadingDash ? 'animate-spin text-teal-600' : ''}`} />
            </button>
          </div>
        </header>

        {toast && (
          <div className="px-4 sm:px-6 pt-4">
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center justify-between ${
                toast.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {toast.text}
              </span>
              <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-7xl w-full mx-auto">
          {/* KPI Stat Cards */}
          {(tab === 'overview' || tab === 'active' || tab === 'bin') && (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
                <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                  <span>Active Groups</span>
                  <FolderOpen className="h-4 w-4 text-teal-600" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5">
                  {stats.activeGroups}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
                <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                  <span>Active Members</span>
                  <Users className="h-4 w-4 text-sky-600" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5">
                  {stats.totalActiveMembers}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-emerald-200 p-4 shadow-2xs">
                <div className="text-xs font-semibold text-emerald-700 flex items-center justify-between">
                  <span>Online Now</span>
                  <Wifi className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-1.5 flex items-center gap-2">
                  <span>{stats.liveOnlineUsers}</span>
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
                <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                  <span>Messages Sent</span>
                  <MessageSquare className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5">
                  {stats.totalMessages}
                </div>
              </div>

              <div
                onClick={() => setTab('bin')}
                className="col-span-2 sm:col-span-1 rounded-2xl bg-white border border-rose-200 p-4 shadow-2xs cursor-pointer hover:bg-rose-50/40 transition"
              >
                <div className="text-xs font-semibold text-rose-700 flex items-center justify-between">
                  <span>Deleted in Bin</span>
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </div>
                <div className="text-2xl font-extrabold text-rose-700 mt-1.5">
                  {stats.deletedGroups}
                </div>
              </div>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Active Private Chats ({dashboard?.activeGroups.length || 0})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('active')}
                    className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    View all →
                  </button>
                </div>
                {renderActiveGroupsSection((dashboard?.activeGroups || []).slice(0, 5))}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>Recently Deleted (Bin)</span>
                    <span className="rounded-full bg-rose-100 text-rose-800 px-2 py-0.5 text-xs font-bold">
                      {dashboard?.binGroups.length || 0}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('bin')}
                    className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                  >
                    Manage Bin →
                  </button>
                </div>
                {renderBinSection((dashboard?.binGroups || []).slice(0, 3))}
              </section>
            </div>
          )}

          {/* ACTIVE GROUPS TAB */}
          {tab === 'active' && (
            <section className="space-y-3">
              {renderActiveGroupsSection(dashboard?.activeGroups || [])}
            </section>
          )}

          {/* BIN TAB */}
          {tab === 'bin' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 border border-rose-200 p-4">
                <div>
                  <h2 className="text-sm font-bold text-rose-900">
                    Deleted Chats Bin ({dashboard?.binGroups.length || 0})
                  </h2>
                  <p className="text-xs text-rose-700 mt-0.5">
                    Chats deleted by creators automatically move here so users cannot re-login while admins keep full audit visibility.
                  </p>
                </div>
                {(dashboard?.binGroups.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction({
                        title: 'Empty Entire Bin?',
                        description:
                          'This will permanently delete ALL records and messages currently in the Bin from MongoDB.',
                        confirmLabel: 'Empty Bin Forever',
                        tone: 'danger',
                        onConfirm: handleEmptyBin,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Empty Bin
                  </button>
                )}
              </div>

              {renderBinSection(dashboard?.binGroups || [])}
            </section>
          )}

          {/* ACTIVITY LOGS TAB */}
          {tab === 'logs' && (
            <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Recent Audit Activity</h2>
                <span className="text-xs text-slate-500">Latest 80 events</span>
              </div>
              <div className="divide-y divide-slate-100">
                {(dashboard?.auditLogs || []).length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">No activity recorded yet.</p>
                ) : (
                  (dashboard?.auditLogs || []).map((log) => (
                    <div
                      key={log.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono font-bold text-[10px] uppercase ${
                              log.eventType.includes('delete') || log.eventType.includes('purge')
                                ? 'bg-rose-100 text-rose-800'
                                : log.eventType.includes('create') || log.eventType.includes('restore')
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.eventType}
                          </span>
                          {log.groupCode && (
                            <span className="font-mono font-semibold text-slate-500">
                              {log.groupCode}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-800 font-medium">{log.details}</p>
                      </div>
                      <span className="text-slate-400 shrink-0 font-mono">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* SETTINGS & EXPORT TAB */}
          {tab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900">System Health &amp; Backup</h2>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Database Engine</span>
                    <span className="font-semibold text-slate-900">{stats.mongoMode}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Server Uptime</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatUptime(stats.uptimeSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Live Socket.IO Connections</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {stats.liveSockets}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-slate-500">Active Admin User</span>
                    <span className="font-mono font-semibold text-slate-900">{adminUser}</span>
                  </div>
                </div>

                <a
                  href="/api/admin/export"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white hover:bg-slate-800 transition"
                >
                  <Download className="h-4 w-4" />
                  Download Full JSON Export (Active + Bin + Logs)
                </a>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900">Change Super Admin Password</h2>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currPass}
                      onChange={(e) => setCurrPass(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm outline-none focus:bg-white focus:border-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      New Password (min 6 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm outline-none focus:bg-white focus:border-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPass}
                      onChange={(e) => setConfirmPass(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm outline-none focus:bg-white focus:border-teal-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPass}
                    className="w-full rounded-xl bg-teal-600 px-4 py-3 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                  >
                    {savingPass ? 'Updating...' : 'Update Admin Password'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Group Inspector Drawer / Modal */}
      {inspectId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => {
              setInspectId(null);
              setInspectData(null);
            }}
          />
          <div className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-extrabold text-slate-900 truncate">
                    {inspectData?.group.title || 'Loading Group...'}
                  </h3>
                  {inspectData && (
                    <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-mono font-bold text-slate-800">
                      {inspectData.group.code}
                    </span>
                  )}
                  {inspectData?.group.status === 'deleted' && (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                      In Bin ({inspectData.group.deletedBy})
                    </span>
                  )}
                </div>
                {inspectData && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Created {formatDateTime(inspectData.group.createdAt)} • PIN length:{' '}
                    {inspectData.group.pinLength} digits
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectId(null);
                  setInspectData(null);
                }}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingInspect || !inspectData ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="h-8 w-8 rounded-full border-3 border-teal-600 border-t-transparent animate-spin" />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-6 space-y-6">
                {/* Members List */}
                <section className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Registered Members ({inspectData.members.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {inspectData.members.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                m.online ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            />
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {m.name}
                            </span>
                            {m.isCreator && (
                              <Crown className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs font-mono text-slate-500 mt-0.5">{m.phone}</p>
                        </div>
                        <a
                          href={`tel:${m.phone.replace(/[^\d+]/g, '')}`}
                          className="shrink-0 rounded-lg bg-teal-50 border border-teal-200 p-2 text-teal-700 hover:bg-teal-100"
                          title="Call member"
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Admin Controls (when Active) */}
                {inspectData.group.status === 'active' ? (
                  <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <form
                      onSubmit={handleResetPin}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5"
                    >
                      <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5 text-teal-600" />
                        Helpdesk PIN Reset (4 digits)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="\d{4}"
                          maxLength={4}
                          required
                          value={resetPinValue}
                          onChange={(e) =>
                            setResetPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="New 4-digit PIN"
                          className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-xs font-mono outline-none focus:border-teal-500"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                        >
                          Set
                        </button>
                      </div>
                    </form>

                    <form
                      onSubmit={handleSendBroadcast}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5"
                    >
                      <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Send className="h-3.5 w-3.5 text-indigo-600" />
                        Send Notice to Live Chat
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          value={noticeText}
                          onChange={(e) => setNoticeText(e.target.value)}
                          placeholder="e.g. Gate 2 helpdesk open"
                          className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-xs outline-none focus:border-teal-500"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                        >
                          Send
                        </button>
                      </div>
                    </form>
                  </section>
                ) : (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-rose-900">
                      <p className="font-bold">
                        Deleted by {inspectData.group.deletedBy} on{' '}
                        {formatDateTime(inspectData.group.deletedAt)}
                      </p>
                      <p className="text-rose-700 mt-0.5">{inspectData.group.deleteReason}</p>
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleRestore(inspectData.group)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      Restore Group
                    </button>
                  </div>
                )}

                {/* Chat Transcript */}
                <section className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Chat Transcript ({inspectData.messages.length})
                  </h4>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 max-h-96 overflow-y-auto thin-scroll">
                    {inspectData.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl p-2.5 text-xs ${
                          msg.isSystem
                            ? 'bg-slate-200/70 text-slate-700 text-center italic'
                            : 'bg-white border border-slate-200'
                        }`}
                      >
                        {!msg.isSystem && (
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-bold text-slate-900">
                              {msg.senderName}{' '}
                              <span className="font-mono font-normal text-slate-400">
                                {msg.senderPhone}
                              </span>
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {formatDateTime(msg.createdAt)}
                            </span>
                          </div>
                        )}
                        <p className="text-slate-800 whitespace-pre-wrap break-words">
                          {msg.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmAction.tone === 'danger'
                    ? 'bg-rose-100 text-rose-600'
                    : 'bg-amber-100 text-amber-600'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">{confirmAction.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmAction.description}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void confirmAction.onConfirm()}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer ${
                  confirmAction.tone === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {actionBusy ? 'Working...' : confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
