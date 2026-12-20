'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Plus } from 'lucide-react';
import BrandRefreshButton from './BrandRefreshButton';
import { PLAY_STORE_APP_URL } from './GooglePlayBadge';
import SiteFooter from './SiteFooter';
import { ABOUT_TEXT, FOOTER_TEXT, useAppLang } from '@/lib/i18n';

export default function AboutPageClient() {
  const [lang, setLang] = useAppLang();
  const copy = ABOUT_TEXT[lang];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <BrandRefreshButton />

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition whitespace-nowrap"
            >
              <KeyRound className="h-3.5 w-3.5 text-teal-600" />
              <span>{copy.openChatBtn}</span>
            </Link>
            <Link
              href="/create"
              className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-2.5 sm:px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 transition whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.createBtn}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-9 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-teal-700 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{copy.backBtn}</span>
          </Link>

          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 shrink-0"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-teal-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                lang === 'hi'
                  ? 'bg-white text-teal-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        <article className="space-y-7">
          <div className="border-b border-slate-200 pb-4 space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {copy.pageTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{copy.subtitle}</p>
          </div>

          {copy.sections.map((section) => (
            <section
              key={section.heading}
              className="space-y-2.5 text-sm text-slate-700 leading-relaxed"
            >
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2 pt-0.5">
                  {section.bullets.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <svg
                        className="mt-[6px] h-1.5 w-1.5 shrink-0 text-teal-600"
                        viewBox="0 0 8 8"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <circle cx="4" cy="4" r="4" />
                      </svg>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section className="border-t border-slate-200 pt-5 space-y-2 text-sm text-slate-800">
            <h2 className="text-base font-bold text-slate-900">{copy.contactTitle}</h2>
            <p className="text-slate-600">{copy.contactBody}</p>
            <p className="font-semibold">
              {copy.emailLabel}:{' '}
              <a
                href="mailto:anilarangi6@gmail.com"
                className="text-teal-700 hover:underline"
              >
                anilarangi6@gmail.com
              </a>
            </p>
            <p className="font-semibold">
              {copy.websiteLabel}:{' '}
              <a
                href="https://pin2meet.xpertbite.in"
                className="text-teal-700 hover:underline whitespace-nowrap"
              >
                pin2meet.xpertbite.in
              </a>
            </p>
            <p className="font-semibold">
              {copy.appLabel}:{' '}
              <a
                href={PLAY_STORE_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-700 hover:underline break-all"
              >
                {PLAY_STORE_APP_URL}
              </a>
            </p>
            <p className="pt-0.5 font-semibold">
              <a
                href={PLAY_STORE_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-700 hover:underline"
              >
                {FOOTER_TEXT[lang].getApp}
              </a>
            </p>
          </section>
        </article>
      </main>

      <SiteFooter maxWidthClass="max-w-4xl" hideOnMobile />
    </div>
  );
}
