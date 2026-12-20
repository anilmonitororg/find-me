'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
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
import SiteFooter from './SiteFooter';
import { HOME_TEXT, useAppLang } from '@/lib/i18n';
import type { ChatSessionState, RestorableRecordInfo } from '@/types/findme';

const FEATURE_ICON_META = [
  { iconBg: 'bg-teal-50 text-teal-700', icon: Phone },
  { iconBg: 'bg-emerald-50 text-emerald-700', icon: MessageSquare },
  { iconBg: 'bg-amber-50 text-amber-700', icon: Crown },
] as const;

export default function PublicApp() {
  const [lang] = useAppLang();
  const t = HOME_TEXT[lang];
  const [activeTab, setActiveTab] = useState<'join' | 'create'>('join');
  const [featureIndex, setFeatureIndex] = useState(0);
  const [useCaseIndex, setUseCaseIndex] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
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
            <span>{t.createBtn}</span>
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
              {t.heroStart}{' '}
              <span className="text-teal-600">{t.heroAccent}</span>
            </h1>

            <p className="text-[13px] sm:text-base text-slate-600 leading-relaxed">
              {t.heroIntroBeforeUrl}{' '}
              <a
                href="https://pin2meet.xpertbite.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap no-underline"
              >
                pin2meet.xpertbite.in
              </a>{' '}
              {t.heroIntroAfterUrl}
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
                  <span>{t.tabJoin}</span>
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
                  <span>{t.tabCreate}</span>
                </button>
              </div>

              {/* TAB 1: PHONE + PIN LOGIN -> AUTO OPEN CHAT */}
              {activeTab === 'join' && (
                <div className="p-4 sm:p-7 space-y-4 sm:space-y-5">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                      {t.joinTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      {t.joinSubtitle}
                    </p>
                  </div>

                  <form onSubmit={handleJoinSubmit} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          {lang === 'hi' ? 'फ़ोन नंबर' : 'Phone Number'}
                        </label>
                        <span className="text-[11px] font-mono text-slate-400">
                          {joinPhone.length}/10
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
                          placeholder={lang === 'hi' ? '10-अंकों का फ़ोन नंबर' : 'Phone number'}
                          className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] pl-10 pr-4 py-3 text-base sm:text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          {lang === 'hi' ? '4-अंक का PIN' : '4-Digit PIN'}
                        </label>
                        <span className="text-[11px] font-mono text-slate-400">
                          {joinPin.length}/4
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
                          placeholder={lang === 'hi' ? '4-अंक का PIN डालें' : 'Enter 4-digit PIN'}
                          className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] pl-10 pr-12 py-3 text-base sm:text-sm font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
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
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.99] disabled:opacity-60 transition cursor-pointer"
                    >
                      <span>
                        {joining
                          ? lang === 'hi'
                            ? 'चैट खुल रही है...'
                            : 'Opening Chat...'
                          : lang === 'hi'
                            ? 'चैट खोलें'
                            : 'Open Chat'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>

                  <div className="rounded-xl bg-slate-50/80 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      {lang === 'hi' ? 'ग्रुप नहीं बना है?' : 'No group yet?'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('create')}
                      className="shrink-0 text-xs font-bold text-teal-700 hover:text-teal-800 no-underline cursor-pointer"
                    >
                      {lang === 'hi' ? 'नया ग्रुप बनाएं →' : 'Create Group →'}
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
                const current = t.features[featureIndex];
                const meta = FEATURE_ICON_META[featureIndex];
                const Icon = meta.icon;
                return (
                  <div className="rounded-2xl bg-white/95 border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5">
                    <div className="flex items-start gap-3">
                      <div
                        className={`h-9 w-9 rounded-xl ${meta.iconBg} flex items-center justify-center shrink-0`}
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
                        {t.features.map((item, idx) => (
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
                          {featureIndex + 1}/{t.features.length}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setFeatureIndex((prev) => (prev + 1) % t.features.length)
                        }
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-teal-700 focus:outline-none active:scale-[0.98] transition cursor-pointer shrink-0"
                      >
                        <span>{t.nextBtn}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="hidden lg:grid lg:grid-cols-1 gap-3">
              {t.features.map((item, idx) => {
                const meta = FEATURE_ICON_META[idx];
                const Icon = meta.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 shadow-2xs"
                  >
                    <div
                      className={`h-9 w-9 rounded-xl ${meta.iconBg} flex items-center justify-center shrink-0`}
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

        {/* How Pin2Meet Works */}
        <section className="space-y-4 pt-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">{t.howTitle}</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.howSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
            {t.howSteps.map((step) => (
              <div
                key={step.step}
                className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600 text-xs font-extrabold text-white shrink-0">
                    {step.step}
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                    {step.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{step.summary}</p>
                <ul className="space-y-1.5 pt-1 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                  {step.points.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <svg
                        className="mt-[5px] h-1.5 w-1.5 shrink-0 text-teal-600"
                        viewBox="0 0 8 8"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <circle cx="4" cy="4" r="4" />
                      </svg>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Built for Every Trip, Mela, Function & Crowd (Next switcher on phones, grid on md+) */}
        <section className="space-y-3.5 pt-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">{t.useCasesTitle}</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.useCasesSubtitle}</p>
          </div>

          {/* Mobile Single Card + Next Button */}
          <div className="md:hidden">
            {(() => {
              const current = t.useCases[useCaseIndex];
              return (
                <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900">{current.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{current.description}</p>
                  </div>

                  <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {t.useCases.map((item, idx) => (
                        <button
                          key={item.title}
                          type="button"
                          aria-label={`View use case ${idx + 1}`}
                          onClick={() => setUseCaseIndex(idx)}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === useCaseIndex ? 'w-5 bg-teal-600' : 'w-1.5 bg-slate-300'
                          }`}
                        />
                      ))}
                      <span className="text-[11px] font-mono text-slate-400 ml-1">
                        {useCaseIndex + 1}/{t.useCases.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setUseCaseIndex((prev) => (prev + 1) % t.useCases.length)
                      }
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-teal-700 focus:outline-none active:scale-[0.98] transition cursor-pointer shrink-0"
                    >
                      <span>{t.nextBtn}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Tablet / Desktop Grid */}
          <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {t.useCases.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-2xs"
              >
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Accordion FAQ */}
        <section className="space-y-3.5 pt-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">{t.faqTitle}</h2>
          </div>

          <div className="space-y-2.5">
            {t.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={faq.question}
                  className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition cursor-pointer"
                  >
                    <span className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-teal-700' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-slate-100 space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {faq.answer.map((para, pIdx) => (
                        <p key={pIdx}>{para}</p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter maxWidthClass="max-w-6xl" />
    </div>
  );
}
