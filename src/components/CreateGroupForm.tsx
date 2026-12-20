'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  MapPin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { CREATE_FORM_TEXT, useAppLang } from '@/lib/i18n';
import type { ChatSessionState } from '@/types/findme';

interface MemberDraftRow {
  uid: string;
  name: string;
  phone: string;
  pin: string;
}

export const MAX_GROUP_PEOPLE = 500;

export function cleanPhoneInput(raw: string): string {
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

interface CreateGroupFormProps {
  initialCreatorPhone?: string;
  onCreated: (session: ChatSessionState) => void;
}

export default function CreateGroupForm({
  initialCreatorPhone = '',
  onCreated,
}: CreateGroupFormProps) {
  const [lang] = useAppLang();
  const ct = CREATE_FORM_TEXT[lang];
  const [groupTitle, setGroupTitle] = useState('');
  const [meetingNote, setMeetingNote] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [creatorPhone, setCreatorPhone] = useState(cleanPhoneInput(initialCreatorPhone));
  const [memberRows, setMemberRows] = useState<MemberDraftRow[]>([makeRow()]);
  const [individualPins, setIndividualPins] = useState(false);
  const [creatorPin, setCreatorPin] = useState('');
  const [createPin, setCreatePin] = useState('');
  const [createPinVisible, setCreatePinVisible] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    const cleaned = cleanPhoneInput(initialCreatorPhone);
    if (cleaned && !creatorPhone.trim()) {
      setCreatorPhone(cleaned);
    }
  }, [initialCreatorPhone, creatorPhone]);

  const filledPeopleCount = useMemo(() => {
    const hasCreator = creatorName.trim() || creatorPhone.trim() ? 1 : 0;
    const extraCount = memberRows.filter((r) => r.name.trim() || r.phone.trim()).length;
    return hasCreator + extraCount;
  }, [creatorName, creatorPhone, memberRows]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    setCreateError(null);

    const cleanedCreatorPhone = cleanPhoneInput(creatorPhone);
    const cleanedSharedPin = createPin.replace(/\D/g, '').slice(0, 4);
    const cleanedCreatorPin = individualPins
      ? creatorPin.replace(/\D/g, '').slice(0, 4)
      : cleanedSharedPin;

    if (!creatorName.trim() || !/^\d{10}$/.test(cleanedCreatorPhone)) {
      setCreateError('Enter Creator Name and a 10-digit Creator Phone Number.');
      return;
    }
    if (!/^\d{4}$/.test(cleanedCreatorPin)) {
      setCreateError(
        individualPins ? 'Enter a 4-digit PIN for Creator.' : 'PIN must be 4 numeric digits.'
      );
      return;
    }

    for (let i = 0; i < memberRows.length; i++) {
      const rowName = memberRows[i].name.trim();
      const rowPhone = cleanPhoneInput(memberRows[i].phone);
      const rowPin = memberRows[i].pin.replace(/\D/g, '').slice(0, 4);
      if (!rowName && !memberRows[i].phone.trim() && (!individualPins || !rowPin)) continue;
      if (!rowName) {
        setCreateError(`Enter a name for Person #${i + 2}.`);
        return;
      }
      if (!/^\d{10}$/.test(rowPhone)) {
        setCreateError(`Enter a 10-digit phone number for ${rowName}.`);
        return;
      }
      if (individualPins && !/^\d{4}$/.test(rowPin)) {
        setCreateError(`Enter a 4-digit PIN for ${rowName}.`);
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
        setCreateError(data.message || 'Could not create group.');
        setCreating(false);
        return;
      }

      try {
        sessionStorage.setItem('findme_session_token', data.token);
      } catch {
        // ignore
      }

      onCreated({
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
      setCreateError('Network error. Please try again.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="p-4 sm:p-7 space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">{ct.heading}</h2>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 shrink-0">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          <span>
            {filledPeopleCount} / {MAX_GROUP_PEOPLE}
          </span>
        </span>
      </div>

      <form onSubmit={handleCreateSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {ct.groupNameLabel}{' '}
              <span className="font-normal text-slate-400">{ct.optionalTag}</span>
            </label>
            <input
              type="text"
              maxLength={80}
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder={ct.groupNamePlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {ct.meetupLabel}{' '}
              <span className="font-normal text-slate-400">{ct.optionalTag}</span>
            </label>
            <div className="relative">
              <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={160}
                value={meetingNote}
                onChange={(e) => setMeetingNote(e.target.value)}
                placeholder={ct.meetupPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] pl-9 pr-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
              />
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={individualPins}
            onChange={(e) => {
              setIndividualPins(e.target.checked);
              setCreateError(null);
            }}
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
          />
          <span>{ct.individualPinsLabel}</span>
        </label>

        {/* Creator Block */}
        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-amber-400 bg-slate-50/55 p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Crown className="h-4 w-4 text-amber-500" />
            <span>{ct.creatorLabel}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              maxLength={60}
              value={creatorName}
              onChange={(e) => setCreatorName(e.target.value)}
              placeholder={ct.creatorNamePlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
            />
            <input
              type="tel"
              inputMode="numeric"
              pattern="\d{10}"
              maxLength={10}
              required
              value={creatorPhone}
              onChange={(e) => setCreatorPhone(cleanPhoneInput(e.target.value))}
              placeholder={ct.creatorPhonePlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] px-3.5 py-2.5 text-base sm:text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          {!individualPins ? (
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  {ct.sharedPinLabel}
                </label>
                <span
                  className={`text-[11px] font-mono font-bold ${
                    /^\d{4}$/.test(createPin) ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {createPin.length}/4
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
                  onChange={(e) =>
                    setCreatePin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder={ct.sharedPinPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] pl-10 pr-11 py-2.5 text-base sm:text-sm font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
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
            </div>
          ) : (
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
              placeholder={ct.creatorPinPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] px-3.5 py-2.5 text-base sm:text-sm font-mono tracking-[0.2em] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
            />
          )}
        </div>

        {/* People List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              {ct.peopleListLabel} ({1 + memberRows.length}/{MAX_GROUP_PEOPLE})
            </label>
            <button
              type="button"
              disabled={1 + memberRows.length >= MAX_GROUP_PEOPLE}
              onClick={() =>
                setMemberRows((prev) =>
                  1 + prev.length >= MAX_GROUP_PEOPLE ? prev : [...prev, makeRow()]
                )
              }
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-slate-100 hover:text-teal-800 disabled:opacity-50 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {ct.addPersonBtn}
            </button>
          </div>

          <div className="divide-y divide-slate-200 max-h-80 overflow-y-auto thin-scroll rounded-xl border border-slate-200 bg-white">
            {memberRows.map((row, idx) => (
              <div
                key={row.uid}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-3"
              >
                <span className="order-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-600 shrink-0">
                  #{idx + 2}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMemberRows((prev) =>
                      prev.length <= 1
                        ? [makeRow()]
                        : prev.filter((item) => item.uid !== row.uid)
                    )
                  }
                  title={ct.removePersonTitle}
                  className="order-2 ml-auto sm:order-last sm:ml-0 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-400 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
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
                  placeholder={ct.personNamePlaceholder}
                  className="order-3 sm:order-2 basis-full sm:basis-auto sm:flex-1 min-w-0 rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] px-3 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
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
                  placeholder={ct.personPhonePlaceholder}
                  className="order-4 sm:order-3 basis-full sm:basis-auto sm:flex-1 min-w-0 rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] px-3 py-2.5 text-base sm:text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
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
                    placeholder={ct.personPinPlaceholder}
                    className="order-5 sm:order-4 basis-full sm:basis-auto sm:w-28 rounded-xl border border-slate-300 bg-white [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] px-3 py-2.5 text-base sm:text-sm font-mono tracking-[0.15em] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15 shrink-0"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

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
          <span>{creating ? ct.creatingBtn : ct.submitBtn}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
