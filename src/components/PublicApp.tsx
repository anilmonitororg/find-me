'use client';

import React, { useEffect, useState } from 'react';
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
  MessageSquare,
  Phone,
  Plus,
  UserPlus,
} from 'lucide-react';
import ChatRoom from './ChatRoom';
import BrandLogo from './BrandLogo';
import CreateGroupForm, { cleanPhoneInput } from './CreateGroupForm';
import type { ChatSessionState, RestorableRecordInfo } from '@/types/findme';

const FEATURE_HIGHLIGHTS = [
  {
    title: 'See Every Number & One-Tap Call',
    description:
      'Every group member can view all saved names, phone numbers, and call directly.',
    iconBg: 'bg-teal-50 text-teal-700',
    icon: Phone,
  },
  {
    title: 'Instant Chat & Live Online Count',
    description:
      'See how many group members are logged in and active right now with instant messaging.',
    iconBg: 'bg-emerald-50 text-emerald-700',
    icon: MessageSquare,
  },
  {
    title: 'Creator-Controlled Cleanup',
    description:
      'Once everyone meets up safely, only the creator can log in with their phone & delete the chat.',
    iconBg: 'bg-amber-50 text-amber-700',
    icon: Crown,
  },
] as const;

export default function PublicApp() {
  const [activeTab, setActiveTab] = useState<'join' | 'create'>('join');
  const [featureIndex, setFeatureIndex] = useState(0);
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

  // Create Record prefill from No Record suggestion
  const [prefillCreatePhone, setPrefillCreatePhone] = useState('');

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

  function handleSwitchToCreateFromNoRecord() {
    setActiveTab('create');
    if (joinPhone.trim()) {
      setPrefillCreatePhone(joinPhone.trim());
    }
    setJoinError(null);
    setRestorableRecord(null);
    setDeletedMemberNotice(null);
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
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <BrandLogo size={36} className="drop-shadow-xs shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
              Pin2Meet
            </span>
          </div>

          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 sm:px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-700 active:scale-[0.99] transition shrink-0 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-8 lg:py-10 space-y-6 sm:space-y-9 lg:space-y-10">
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-x-10 lg:gap-y-5 items-start">
          {/* Compact Intro (stays top-left on desktop, concise above form on phones) */}
          <div className="lg:col-span-5 lg:col-start-1 lg:row-start-1 min-w-0 space-y-2 sm:space-y-3.5 order-1 lg:order-none">
            <h1 className="text-[22px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.2] sm:leading-[1.15]">
              Lost in a crowd or without your phone?{' '}
              <span className="text-teal-600">Find your people in seconds.</span>
            </h1>

            <p className="text-[13px] sm:text-base text-slate-600 leading-relaxed">
              No signup needed. Save up to 500 group phone numbers with a{' '}
              <strong>4-digit PIN</strong>—then open{' '}
              <a
                href="https://pin2meet.xpertbite.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap no-underline"
              >
                pin2meet.xpertbite.in
              </a>{' '}
              from any phone to call or chat live.
            </p>
          </div>

          {/* Interactive Card: Right column on desktop, right below feature card on phones */}
          <div className="lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2 min-w-0 order-3 lg:order-none">
            <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200 shadow-lg sm:shadow-xl shadow-slate-200/50 overflow-hidden">
              {/* Segmented Tabs */}
              <div className="grid grid-cols-2 bg-slate-100 p-1.5 gap-1.5 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('join')}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 px-2 sm:px-3 text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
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
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 px-2 sm:px-3 text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                    activeTab === 'create'
                      ? 'bg-white text-teal-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="h-4 w-4 shrink-0" />
                  <span>Create Group</span>
                </button>
              </div>

              {/* TAB 1: PHONE + PIN LOGIN -> AUTO OPEN CHAT */}
              {activeTab === 'join' && (
                <div className="p-4 sm:p-7 space-y-4 sm:space-y-5">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                      Find Your Group &amp; Open Chat
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      Enter your saved 10-digit phone number and 4-digit PIN.
                    </p>
                  </div>

                  <form onSubmit={handleJoinSubmit} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                          Your Phone Number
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
                          placeholder="Phone number"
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

                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2">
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
                <CreateGroupForm
                  initialCreatorPhone={prefillCreatePhone}
                  onCreated={(newSession) => {
                    setTopNotice(null);
                    setPrefillCreatePhone('');
                    setSession(newSession);
                  }}
                />
              )}
            </div>
          </div>

          {/* Feature Cards: Single Next-switcher card above Open My Chat on phones; side column on desktop */}
          <div className="lg:col-span-5 lg:col-start-1 lg:row-start-2 min-w-0 order-2 lg:order-none">
            <div className="lg:hidden">
              {(() => {
                const current = FEATURE_HIGHLIGHTS[featureIndex];
                const Icon = current.icon;
                return (
                  <div className="rounded-2xl bg-white/95 border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5">
                    <div className="flex items-start gap-3">
                      <div
                        className={`h-9 w-9 rounded-xl ${current.iconBg} flex items-center justify-center shrink-0`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900">{current.title}</h3>
                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                          {current.description}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {FEATURE_HIGHLIGHTS.map((item, idx) => (
                          <button
                            key={item.title}
                            type="button"
                            aria-label={`View feature ${idx + 1}`}
                            onClick={() => setFeatureIndex(idx)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === featureIndex ? 'w-5 bg-teal-600' : 'w-1.5 bg-slate-300'
                            }`}
                          />
                        ))}
                        <span className="text-[11px] font-mono text-slate-400 ml-1">
                          {featureIndex + 1}/{FEATURE_HIGHLIGHTS.length}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setFeatureIndex((prev) => (prev + 1) % FEATURE_HIGHLIGHTS.length)
                        }
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-teal-700 focus:outline-none active:scale-[0.98] transition cursor-pointer shrink-0"
                      >
                        <span>Next</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="hidden lg:grid lg:grid-cols-1 gap-3">
              {FEATURE_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 shadow-2xs"
                  >
                    <div
                      className={`h-9 w-9 rounded-xl ${item.iconBg} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
                    </div>
                  </div>
                );
              })}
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

        {/* Frequently Asked Questions */}
        <section className="space-y-4 pt-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Frequently Asked Questions
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Quick answers on how Pin2Meet works for trips, events, and crowds.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                How does Pin2Meet work without signup?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Save your group names and 10-digit phone numbers (up to 500 people) with a 4-digit PIN. Any added member can log in with their number and PIN on any phone.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                What if I lose my group or don&apos;t have my phone?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Open Pin2Meet on anyone&apos;s phone, enter your registered number and 4-digit PIN, and instantly see all member numbers, call buttons, and live group chat.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                Can each member have their own 4-digit PIN?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Yes. Tick the individual PIN checkbox while creating a group to give each person a unique 4-digit PIN, or keep one shared PIN for the whole group.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900">
                Who can delete or restore a group chat?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Only the group creator can delete the chat or download the full transcript. If deleted, only the creator can restore it within 30 days.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-5 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BrandLogo size={22} />
            <p>© {new Date().getFullYear()} Pin2Meet. All rights reserved.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/privacy" className="font-semibold text-slate-700 hover:text-teal-700">
              Privacy Policy
            </Link>
            <span className="text-slate-600">
              Help:{' '}
              <a
                href="mailto:anilarangi6@gmail.com"
                className="font-semibold text-slate-700 hover:text-teal-700 underline underline-offset-2"
              >
                anilarangi6@gmail.com
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
