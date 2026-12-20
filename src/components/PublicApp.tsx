'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import ChatRoom from './ChatRoom';
import BrandLogo from './BrandLogo';
import type { ChatSessionState, RestorableRecordInfo } from '@/types/findme';

interface MemberDraftRow {
  uid: string;
  name: string;
  phone: string;
  pin: string;
}

const MAX_GROUP_PEOPLE = 500;

function cleanPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(0, 10);
}

function makeRow(): MemberDraftRow {
  return {
    uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: '',
    phone: '',
    pin: '',
  };
}

export default function PublicApp() {
  const [activeTab, setActiveTab] = useState<'join' | 'create'>('join');
  const [session, setSession] = useState<ChatSessionState | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [topNotice, setTopNotice] = useState<{ type: 'info' | 'warn'; text: string } | null>(null);

  // Join / Login state
  const [joinPhone, setJoinPhone] = useState('');
  const [joinPin, setJoinPin] = useState('');
  const [joinPinVisible, setJoinPinVisible] = useState(false);
  const [joining, setJoining] = useState(false);
  const [restoringDeleted, setRestoringDeleted] = useState(false);
  const [restorableRecord, setRestorableRecord] = useState<{
    token: string;
    record: RestorableRecordInfo;
    message: string;
  } | null>(null);
  const [deletedMemberNotice, setDeletedMemberNotice] = useState<{
    record: RestorableRecordInfo;
    message: string;
  } | null>(null);
  const [joinError, setJoinError] = useState<{
    message: string;
    suggestCreate?: boolean;
  } | null>(null);

  // Create Record state
  const [groupTitle, setGroupTitle] = useState('');
  const [meetingNote, setMeetingNote] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [creatorPhone, setCreatorPhone] = useState('');
  const [memberRows, setMemberRows] = useState<MemberDraftRow[]>([makeRow()]);
  const [individualPins, setIndividualPins] = useState(false);
  const [creatorPin, setCreatorPin] = useState('');
  const [createPin, setCreatePin] = useState('');
  const [createPinVisible, setCreatePinVisible] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Restore session in current tab on reload
  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      let token: string | null = null;
      try {
        token = sessionStorage.getItem('findme_session_token');
      } catch {
        token = null;
      }
      if (!token) {
        if (!cancelled) setRestoring(false);
        return;
      }

      try {
        const res = await fetch('/api/groups/session', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!cancelled && res.ok && data.ok) {
          setSession({
            token,
            group: data.group,
            member: data.member,
            members: data.members,
            messages: data.messages,
          });
        } else {
          try {
            sessionStorage.removeItem('findme_session_token');
          } catch {
            // ignore
          }
        }
      } catch {
        // Ignore offline restore failure
      } finally {
        if (!cancelled) setRestoring(false);
      }
    }
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const filledPeopleCount = useMemo(() => {
    const hasCreator = creatorName.trim() || creatorPhone.trim() ? 1 : 0;
    const extraCount = memberRows.filter((r) => r.name.trim() || r.phone.trim()).length;
    return hasCreator + extraCount;
  }, [creatorName, creatorPhone, memberRows]);

  function handleSwitchToCreateFromNoRecord() {
    setActiveTab('create');
    if (joinPhone.trim() && !creatorPhone.trim()) {
      setCreatorPhone(joinPhone.trim());
    }
    setJoinError(null);
    setRestorableRecord(null);
    setDeletedMemberNotice(null);
    setCreateError(null);
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (joining) return;
    setJoinError(null);
    setRestorableRecord(null);
    setDeletedMemberNotice(null);
    setTopNotice(null);

    const cleanedPhone = cleanPhoneInput(joinPhone);
    const cleanedPin = joinPin.replace(/\D/g, '').slice(0, 4);
    if (!/^\d{10}$/.test(cleanedPhone)) {
      setJoinError({ message: 'Please enter a valid 10-digit phone number.' });
      return;
    }
    if (!/^\d{4}$/.test(cleanedPin)) {
      setJoinError({ message: 'Please enter a valid 4-digit numeric PIN.' });
      return;
    }

    setJoining(true);
    try {
      const res = await fetch('/api/groups/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanedPhone, pin: cleanedPin }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.code === 'DELETED_RESTORABLE' && data.restoreToken && data.deletedRecord) {
          setRestorableRecord({
            token: data.restoreToken,
            record: data.deletedRecord as RestorableRecordInfo,
            message: data.message,
          });
          setJoining(false);
          return;
        }
        if (data.code === 'DELETED_MEMBER_NOTICE' && data.deletedRecord) {
          setDeletedMemberNotice({
            record: data.deletedRecord as RestorableRecordInfo,
            message: data.message,
          });
          setJoining(false);
          return;
        }
        setJoinError({
          message: data.message || 'Could not find a matching record.',
          suggestCreate: Boolean(data.suggestCreate),
        });
        setJoining(false);
        return;
      }

      try {
        sessionStorage.setItem('findme_session_token', data.token);
      } catch {
        // ignore
      }

      setSession({
        token: data.token,
        group: data.group,
        member: data.member,
        members: data.members,
        messages: data.messages,
      });
      setJoinPin('');
    } catch {
      setJoinError({ message: 'Network error. Please check your connection and try again.' });
    } finally {
      setJoining(false);
    }
  }

  async function handleRestoreDeletedRecord() {
    if (!restorableRecord || restoringDeleted) return;
    setRestoringDeleted(true);
    setJoinError(null);
    try {
      const res = await fetch('/api/groups/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restoreToken: restorableRecord.token }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setRestorableRecord(null);
        setJoinError({
          message: data.message || 'Could not restore record.',
          suggestCreate: Boolean(data.suggestCreate),
        });
        return;
      }
      try {
        sessionStorage.setItem('findme_session_token', data.token);
      } catch {
        // ignore
      }
      setSession({
        token: data.token,
        group: data.group,
        member: data.member,
        members: data.members,
        messages: data.messages,
      });
      setRestorableRecord(null);
      setJoinPin('');
    } catch {
      setJoinError({ message: 'Network error while restoring your chat.' });
    } finally {
      setRestoringDeleted(false);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    setCreateError(null);
    setTopNotice(null);

    const cleanedCreatorPhone = cleanPhoneInput(creatorPhone);
    const cleanedSharedPin = createPin.replace(/\D/g, '').slice(0, 4);
    const cleanedCreatorPin = individualPins
      ? creatorPin.replace(/\D/g, '').slice(0, 4)
      : cleanedSharedPin;

    if (!creatorName.trim() || !/^\d{10}$/.test(cleanedCreatorPhone)) {
      setCreateError('Please enter Creator Name and a valid 10-digit Creator Phone Number.');
      return;
    }
    if (!/^\d{4}$/.test(cleanedCreatorPin)) {
      setCreateError(
        individualPins
          ? 'Please enter a valid 4-digit PIN for Creator.'
          : 'PIN must be 4 numeric digits.'
      );
      return;
    }

    for (let i = 0; i < memberRows.length; i++) {
      const rowName = memberRows[i].name.trim();
      const rowPhone = cleanPhoneInput(memberRows[i].phone);
      const rowPin = memberRows[i].pin.replace(/\D/g, '').slice(0, 4);
      if (!rowName && !memberRows[i].phone.trim() && (!individualPins || !rowPin)) continue;
      if (!rowName) {
        setCreateError(`Please enter a name for Person #${i + 2}.`);
        return;
      }
      if (!/^\d{10}$/.test(rowPhone)) {
        setCreateError(`Please enter a valid 10-digit phone number for ${rowName}.`);
        return;
      }
      if (individualPins && !/^\d{4}$/.test(rowPin)) {
        setCreateError(`Please enter a valid 4-digit PIN for ${rowName}.`);
        return;
      }
    }

    setCreating(true);
    try {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: groupTitle.trim(),
          meetingNote: meetingNote.trim(),
          creatorName: creatorName.trim(),
          creatorPhone: cleanedCreatorPhone,
          individualPins,
          creatorPin: individualPins ? cleanedCreatorPin : undefined,
          pin: cleanedCreatorPin,
          members: memberRows.map((r) => ({
            name: r.name.trim(),
            phone: cleanPhoneInput(r.phone),
            ...(individualPins ? { pin: r.pin.replace(/\D/g, '').slice(0, 4) } : {}),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setCreateError(data.message || 'Could not create group record.');
        setCreating(false);
        return;
      }

      try {
        sessionStorage.setItem('findme_session_token', data.token);
      } catch {
        // ignore
      }

      setSession({
        token: data.token,
        group: data.group,
        member: data.member,
        members: data.members,
        messages: data.messages,
        createdPin: cleanedCreatorPin,
      });
      setGroupTitle('');
      setMeetingNote('');
      setCreatorName('');
      setCreatorPhone('');
      setCreatorPin('');
      setMemberRows([makeRow()]);
      setCreatePin('');
      setIndividualPins(false);
    } catch {
      setCreateError('Network error while creating group. Please try again.');
    } finally {
      setCreating(false);
    }
  }

  function handleExitChat(notice?: { type: 'deleted' | 'left'; message: string }) {
    try {
      sessionStorage.removeItem('findme_session_token');
    } catch {
      // ignore
    }
    setSession(null);
    if (notice) {
      setTopNotice({
        type: notice.type === 'deleted' ? 'warn' : 'info',
        text: notice.message,
      });
    }
  }

  if (restoring) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="h-10 w-10 rounded-full border-3 border-teal-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium">Checking active group chat...</p>
        </div>
      </div>
    );
  }

  if (session) {
    return (
      <ChatRoom
        session={session}
        onExit={handleExitChat}
        onCreateNewAfterDelete={() => {
          handleExitChat();
          setActiveTab('create');
        }}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-gradient-to-b from-teal-50/70 via-slate-50 to-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={40} className="drop-shadow-xs" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-slate-900">
                  Pin2Meet
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                  No Login Needed
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden xs:block">
                Instant crowd &amp; no-phone zone group reconnect
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('join')}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeTab === 'join'
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Find Chat
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeTab === 'create'
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Create Record
            </button>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
            >
              <Shield className="h-3.5 w-3.5 text-teal-400" />
              <span>Super Admin</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-10">
        {topNotice && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              topNotice.type === 'warn'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-teal-50 border-teal-200 text-teal-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="font-medium">{topNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setTopNotice(null)}
              className="text-xs font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Hero + Interactive Action Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Left Column: Clear Public Information */}
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white border border-teal-200 px-3.5 py-1.5 text-xs font-bold text-teal-800 shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              Built for Crowded Events &amp; Phone-Free Zones
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
              Lost in a crowd or without your phone?{' '}
              <span className="text-teal-600">Find your people in seconds.</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              No account or registration required. Before entering a crowded mela, festival, station, or a venue where phones aren&apos;t allowed, save your group&apos;s names and 10-digit phone numbers (up to 500 people) with a simple <strong>4-digit PIN</strong>. Later, borrow any phone, open <strong>Pin2Meet</strong>, enter your phone number &amp; PIN, and instantly call or chat live with everyone.
            </p>

            {/* Quick Feature Bullets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 pt-1">
              <div className="flex items-start gap-3 rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 shadow-2xs">
                <div className="h-9 w-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Phone className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">See Every Number &amp; One-Tap Call</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Every group member can view all saved names, phone numbers, and call directly.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 shadow-2xs">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Instant Socket.IO Chat &amp; Live Online Count</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    See exactly how many group members are logged in and active right now with zero-delay messaging.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 shadow-2xs">
                <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Crown className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Creator-Controlled Cleanup</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Once everyone meets up safely, only the creator can log in with their phone &amp; delete the chat.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Action Card (Find Chat OR Create Record) */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden">
              {/* Segmented Tabs */}
              <div className="grid grid-cols-2 bg-slate-100 p-1.5 gap-1.5 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('join');
                    setCreateError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-2xl py-3 px-3 text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeTab === 'join'
                      ? 'bg-white text-teal-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>Open My Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('create');
                    setJoinError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-2xl py-3 px-3 text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeTab === 'create'
                      ? 'bg-white text-teal-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="h-4 w-4 shrink-0" />
                  <span>Add People / Create</span>
                </button>
              </div>

              {/* TAB 1: PHONE + PIN LOGIN -> AUTO OPEN CHAT */}
              {activeTab === 'join' && (
                <div className="p-5 sm:p-7 space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      Find Your Group &amp; Open Chat
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      Enter any 10-digit phone number saved in your group record and your 4-digit PIN. Your private chat opens automatically.
                    </p>
                  </div>

                  <form onSubmit={handleJoinSubmit} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                          Your Phone Number (10 Digits)
                        </label>
                        <span className="text-[11px] font-mono text-slate-400">
                          {joinPhone.length}/10 digits
                        </span>
                      </div>
                      <div className="relative">
                        <Phone className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="\d{10}"
                          maxLength={10}
                          required
                          autoComplete="tel-national"
                          value={joinPhone}
                          onChange={(e) => setJoinPhone(cleanPhoneInput(e.target.value))}
                          placeholder="10-digit phone number"
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 py-3.5 text-base sm:text-sm font-mono text-slate-900 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                          Group PIN (4 Digits)
                        </label>
                        <span className="text-[11px] font-mono text-slate-400">
                          {joinPin.length}/4 digits
                        </span>
                      </div>
                      <div className="relative">
                        <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={joinPinVisible ? 'text' : 'password'}
                          inputMode="numeric"
                          pattern="\d{4}"
                          maxLength={4}
                          required
                          value={joinPin}
                          onChange={(e) => setJoinPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="Enter 4-digit PIN"
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-12 py-3.5 text-base sm:text-sm font-mono tracking-[0.25em] text-slate-900 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                        />
                        <button
                          type="button"
                          onClick={() => setJoinPinVisible((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                          aria-label={joinPinVisible ? 'Hide PIN' : 'Show PIN'}
                        >
                          {joinPinVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {restorableRecord && (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                        <div className="flex items-start gap-2.5 text-amber-950">
                          <ArchiveRestore className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold">
                              Found Deleted Record: &ldquo;{restorableRecord.record.title}&rdquo; ({restorableRecord.record.code})
                            </p>
                            <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                              Deleted on{' '}
                              {new Date(restorableRecord.record.deletedAt).toLocaleDateString()} •{' '}
                              <strong>{restorableRecord.record.daysLeft}</strong>{' '}
                              {restorableRecord.record.daysLeft === 1 ? 'day' : 'days'} left in your 30-day restore window ({restorableRecord.record.memberCount} members).
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <button
                            type="button"
                            disabled={restoringDeleted}
                            onClick={handleRestoreDeletedRecord}
                            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
                          >
                            <ArchiveRestore className="h-4 w-4" />
                            {restoringDeleted ? 'Restoring Chat...' : 'Restore & Open Chat'}
                          </button>
                          <button
                            type="button"
                            disabled={restoringDeleted}
                            onClick={handleSwitchToCreateFromNoRecord}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100/60 transition cursor-pointer"
                          >
                            Create New Instead
                          </button>
                        </div>
                      </div>
                    )}

                    {deletedMemberNotice && (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                        <div className="flex items-start gap-2.5 text-amber-950">
                          <Crown className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-extrabold">
                              Chat Deleted: &ldquo;{deletedMemberNotice.record.title}&rdquo; ({deletedMemberNotice.record.code})
                            </p>
                            <p className="text-xs text-amber-900 leading-relaxed">
                              Only the group creator can restore this deleted chat ({deletedMemberNotice.record.daysLeft}{' '}
                              {deletedMemberNotice.record.daysLeft === 1 ? 'day' : 'days'} left in the 30-day restore window).
                            </p>
                            <div className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs text-slate-800">
                              <span className="font-bold">Creator:</span>{' '}
                              <span className="font-semibold">{deletedMemberNotice.record.creatorName}</span>{' '}
                              <span className="font-mono text-teal-800 font-bold">
                                ({deletedMemberNotice.record.creatorPhone})
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <a
                            href={`tel:${deletedMemberNotice.record.creatorPhone.replace(/[^\d+]/g, '')}`}
                            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 transition"
                          >
                            <Phone className="h-4 w-4" />
                            Call Creator ({deletedMemberNotice.record.creatorName})
                          </a>
                          <button
                            type="button"
                            onClick={handleSwitchToCreateFromNoRecord}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100/60 transition cursor-pointer"
                          >
                            <Plus className="h-4 w-4" />
                            Create New
                          </button>
                        </div>
                      </div>
                    )}

                    {joinError && (
                      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-2.5">
                        <div className="flex items-start gap-2.5 text-rose-800">
                          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-bold">
                              {joinError.suggestCreate ? 'No record found' : 'Unable to open chat'}
                            </p>
                            <p className="text-xs text-rose-700 mt-0.5 leading-relaxed">
                              {joinError.message}
                            </p>
                          </div>
                        </div>
                        {joinError.suggestCreate && (
                          <button
                            type="button"
                            onClick={handleSwitchToCreateFromNoRecord}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                          >
                            <Plus className="h-4 w-4" />
                            Create a New Record &amp; Private Chat
                          </button>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={joining}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.99] disabled:opacity-60 transition cursor-pointer"
                    >
                      <span>{joining ? 'Unlocking Chat...' : 'Unlock & Open Private Chat'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>

                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-center justify-between gap-3">
                    <p className="text-xs text-slate-600">
                      Haven&apos;t added your group&apos;s numbers yet?
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('create')}
                      className="shrink-0 text-xs font-bold text-teal-700 hover:text-teal-800 underline cursor-pointer"
                    >
                      Add People Now →
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: CREATE GROUP RECORD WITH CREATOR + PEOPLE LIST + 4 DIGIT PIN */}
              {activeTab === 'create' && (
                <div className="p-5 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        Add Group Record &amp; Private Chat
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-1">
                        Add creator details, list up to 500 people with 10-digit phone numbers, and set a 4-digit PIN.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-bold text-teal-800">
                      <Users className="h-3.5 w-3.5" />
                      {filledPeopleCount} / {MAX_GROUP_PEOPLE}
                    </span>
                  </div>

                  <form onSubmit={handleCreateSubmit} className="space-y-5">
                    {/* Optional Group / Meetup Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Group / Event Name <span className="font-normal text-slate-400">(optional)</span>
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={groupTitle}
                          onChange={(e) => setGroupTitle(e.target.value)}
                          placeholder="e.g. Mela Group / Family"
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 outline-none focus:bg-white focus:border-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Meetup Spot Note <span className="font-normal text-slate-400">(optional)</span>
                        </label>
                        <div className="relative">
                          <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            maxLength={160}
                            value={meetingNote}
                            onChange={(e) => setMeetingNote(e.target.value)}
                            placeholder="e.g. Near Main Gate"
                            className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3.5 py-2.5 text-base sm:text-sm text-slate-900 outline-none focus:bg-white focus:border-teal-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Per-person PIN Checkbox */}
                    <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={individualPins}
                        onChange={(e) => {
                          setIndividualPins(e.target.checked);
                          setCreateError(null);
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                      />
                      <span>Set different 4-digit PIN for each person</span>
                    </label>

                    {/* Creator Block */}
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                          <Crown className="h-4 w-4 text-amber-600" />
                          Creator Details (You)
                        </span>
                        <span className="text-[11px] font-medium text-amber-800">
                          Only creator can delete this chat
                        </span>
                      </div>
                      <div
                        className={`grid grid-cols-1 ${
                          individualPins ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                        } gap-3`}
                      >
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={creatorName}
                          onChange={(e) => setCreatorName(e.target.value)}
                          placeholder="Creator full name *"
                          className="w-full rounded-xl border border-amber-200 bg-white px-3.5 py-3 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-500"
                        />
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="\d{10}"
                          maxLength={10}
                          required
                          value={creatorPhone}
                          onChange={(e) => setCreatorPhone(cleanPhoneInput(e.target.value))}
                          placeholder="Creator 10-digit phone *"
                          className="w-full rounded-xl border border-amber-200 bg-white px-3.5 py-3 text-base sm:text-sm font-mono text-slate-900 outline-none focus:border-teal-500"
                        />
                        {individualPins && (
                          <input
                            type="tel"
                            inputMode="numeric"
                            pattern="\d{4}"
                            maxLength={4}
                            required
                            value={creatorPin}
                            onChange={(e) =>
                              setCreatorPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            placeholder="Creator 4-digit PIN *"
                            className="w-full rounded-xl border border-amber-200 bg-white px-3.5 py-3 text-base sm:text-sm font-mono tracking-[0.2em] text-slate-900 outline-none focus:border-teal-500"
                          />
                        )}
                      </div>
                    </div>

                    {/* Dynamic People List (up to 500 people total) */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                          People List ({1 + memberRows.length}/{MAX_GROUP_PEOPLE})
                        </label>
                        <button
                          type="button"
                          disabled={1 + memberRows.length >= MAX_GROUP_PEOPLE}
                          onClick={() =>
                            setMemberRows((prev) =>
                              1 + prev.length >= MAX_GROUP_PEOPLE ? prev : [...prev, makeRow()]
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200 px-2.5 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-50 transition cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Person
                        </button>
                      </div>

                      <div className="space-y-2 max-h-80 overflow-y-auto thin-scroll pr-1">
                        {memberRows.map((row, idx) => (
                          <div
                            key={row.uid}
                            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                          >
                            <span className="text-[11px] font-mono font-bold text-slate-400 px-1 shrink-0">
                              #{idx + 2}
                            </span>
                            <input
                              type="text"
                              maxLength={60}
                              value={row.name}
                              onChange={(e) =>
                                setMemberRows((prev) =>
                                  prev.map((item) =>
                                    item.uid === row.uid ? { ...item, name: e.target.value } : item
                                  )
                                )
                              }
                              placeholder="Person name"
                              className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-500"
                            />
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              value={row.phone}
                              onChange={(e) => {
                                const cleaned = cleanPhoneInput(e.target.value);
                                setMemberRows((prev) =>
                                  prev.map((item) =>
                                    item.uid === row.uid ? { ...item, phone: cleaned } : item
                                  )
                                );
                              }}
                              placeholder="10-digit phone"
                              className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base sm:text-sm font-mono text-slate-900 outline-none focus:border-teal-500"
                            />
                            {individualPins && (
                              <input
                                type="tel"
                                inputMode="numeric"
                                maxLength={4}
                                value={row.pin}
                                onChange={(e) => {
                                  const cleanedPin = e.target.value.replace(/\D/g, '').slice(0, 4);
                                  setMemberRows((prev) =>
                                    prev.map((item) =>
                                      item.uid === row.uid ? { ...item, pin: cleanedPin } : item
                                    )
                                  );
                                }}
                                placeholder="4-digit PIN *"
                                className="w-full sm:w-28 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base sm:text-sm font-mono tracking-[0.15em] text-slate-900 outline-none focus:border-teal-500 shrink-0"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setMemberRows((prev) =>
                                  prev.length <= 1
                                    ? [makeRow()]
                                    : prev.filter((item) => item.uid !== row.uid)
                                )
                              }
                              title="Remove person"
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2.5 text-slate-400 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Shared 4-Digit Numeric PIN (when per-person PIN is unchecked) */}
                    {!individualPins && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            Set Private 4-Digit PIN *
                          </label>
                          <span
                            className={`text-[11px] font-mono font-bold ${
                              /^\d{4}$/.test(createPin) ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          >
                            {createPin.length}/4 digits
                          </span>
                        </div>
                        <div className="relative">
                          <KeyRound className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={createPinVisible ? 'text' : 'password'}
                            inputMode="numeric"
                            pattern="\d{4}"
                            maxLength={4}
                            required={!individualPins}
                            value={createPin}
                            onChange={(e) => setCreatePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="e.g. 4829"
                            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-12 py-3 text-base sm:text-sm font-mono tracking-[0.25em] text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                          />
                          <button
                            type="button"
                            onClick={() => setCreatePinVisible((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                            aria-label={createPinVisible ? 'Hide PIN' : 'Show PIN'}
                          >
                            {createPinVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Everyone added above can open this private chat from any phone using their own number + this exact PIN.
                        </p>
                      </div>
                    )}

                    {createError && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{createError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={creating}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.99] disabled:opacity-60 transition cursor-pointer"
                    >
                      <span>{creating ? 'Creating Private Chat...' : 'Create Record & Open Private Chat'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* How It Works Guide Cards */}
        <section className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">How Pin2Meet Works</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Simple 3-step emergency reconnection for families, friends, and event groups.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2 shadow-2xs">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-xs font-extrabold text-white">
                1
              </span>
              <h3 className="text-base font-bold text-slate-900">Save Your Group Online</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Add the creator&apos;s name &amp; 10-digit phone plus up to 500 people in the list, and choose a 4-digit numeric PIN.
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2 shadow-2xs">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-xs font-extrabold text-white">
                2
              </span>
              <h3 className="text-base font-bold text-slate-900">Login From Any Phone</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                If you lose your group or couldn&apos;t carry your phone inside, open Pin2Meet on anyone&apos;s phone and enter any registered number + PIN.
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2 shadow-2xs">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-xs font-extrabold text-white">
                3
              </span>
              <h3 className="text-base font-bold text-slate-900">Call, Chat Live &amp; Clean Up</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                View everyone&apos;s numbers, call in one tap, see who&apos;s active, and chat instantaneously. Afterward, the creator can delete the chat anytime (restorable by creator for 30 days).
              </p>
            </div>
          </div>
        </section>

        {/* SEO Use-Cases & Function Coverage */}
        <section className="space-y-4 pt-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Built for Every Trip, Mela, Function &amp; Crowd
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Whether you search for Pin2Meet, PIN2meet, or Pin Two Meet — create an instant no-login squad in seconds.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">Trips, Tours &amp; Yatra Group Tracker</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Make a team for a trip, college tour, trek, or family yatra so nobody gets lost if a phone battery dies (lost phone reconnect).
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">Crowd Group Finder &amp; Kumbh Mela</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kumbh Mela family reconnect &amp; festival crowd group finder: bheed ya mela me parivar se bichhadne par turant call aur chat karein.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">Wedding &amp; All Function Team App</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Wedding, sangeet, corporate event ya kisi bhi function ke liye temporary group chat (no signup) — bas ek 4-digit PIN team chat banayein.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">No Phone Zone &amp; Locker Reconnect</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Jahan phone allow nahi hota (temple, exam center, venue), wahan bahar kisi ke bhi phone par apna number + PIN dalkar group se milein.
              </p>
            </div>
          </div>
        </section>

        {/* Multilingual FAQ (English + Hinglish + Hindi) for Search Discoverability */}
        <section className="space-y-4 pt-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Frequently Asked Questions (English, Hinglish &amp; हिंदी)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Pin2Meet • PIN2meet • Pin 2 Meet • Pin Two Meet • Pin 2 Met • Pintomeet — temporary group chat with zero login.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                How does a 4-digit PIN team chat work without signup?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Add up to 500 squad names and 10-digit phone numbers once with a 4-digit numeric PIN. Anyone listed can open the temporary group chat from any browser or phone without creating an account.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                Bheed, mela ya trip me phone kho jaye to kya kare?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kisi bhi aas-paas ke vyakti ke phone par <strong>pin2meet.xpertbite.in</strong> kholein, apna 10-digit registered number aur 4-digit PIN dalein — saare group contacts, Call button aur live chat apne aap open ho jayenge.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                भीड़ या कुंभ मेला में परिवार से बिछड़ने पर कैसे जुड़ें?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                बिना लॉगिन प्राइवेट ग्रुप चैट में पहले से सेव 10 अंकों का नंबर और 4 अंक का पिन डालकर किसी भी फ़ोन से तुरंत अपने परिवार का नंबर देखें, कॉल करें और लाइव चैट करें।
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                Can a creator delete and restore a trip or function record?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Yes. Only the group creator can delete the chat when the trip, yatra, or wedding function ends. Team members see the creator&apos;s name &amp; phone, and the creator can restore it within 30 days.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-5 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BrandLogo size={22} />
            <p>Pin2Meet — Real-time crowd coordination powered by Next.js, MongoDB &amp; Socket.IO</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/privacy" className="font-semibold text-slate-700 hover:text-teal-700">
              Privacy Policy
            </Link>
            <a
              href="mailto:anilarangi6@gmail.com"
              className="font-semibold text-slate-700 hover:text-teal-700"
            >
              anilarangi6@gmail.com
            </a>
            <Link href="/admin" className="font-semibold text-slate-700 hover:text-teal-700">
              Super Admin Login →
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
