'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import BrandLogo from './BrandLogo';
import ChatRoom from './ChatRoom';
import CreateGroupForm from './CreateGroupForm';
import type { ChatSessionState } from '@/types/findme';

export default function CreatePageClient() {
  const router = useRouter();
  const [session, setSession] = useState<ChatSessionState | null>(null);

  if (session) {
    return (
      <ChatRoom
        session={session}
        onExit={() => {
          try {
            sessionStorage.removeItem('findme_session_token');
          } catch {
            // ignore
          }
          setSession(null);
          router.push('/');
        }}
        onCreateNewAfterDelete={() => {
          try {
            sessionStorage.removeItem('findme_session_token');
          } catch {
            // ignore
          }
          setSession(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <BrandLogo size={36} className="drop-shadow-xs shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
              Pin2Meet
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 sm:px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition shrink-0 whitespace-nowrap"
          >
            <KeyRound className="h-3.5 w-3.5 text-teal-600" />
            <span>Open Chat</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-8">
        <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <CreateGroupForm onCreated={(newSession) => setSession(newSession)} />
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-5 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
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
