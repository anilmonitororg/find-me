'use client';

import React from 'react';
import Link from 'next/link';
import { KeyRound, Plus } from 'lucide-react';
import BrandLogo from './BrandLogo';
import SiteFooter from './SiteFooter';
import { ABOUT_TEXT, useAppLang } from '@/lib/i18n';

export default function AboutPageClient() {
  const [lang, setLang] = useAppLang();
  const copy = ABOUT_TEXT[lang];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <BrandLogo size={36} className="drop-shadow-xs shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
              Pin2Meet
            </span>
          </Link>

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

      <main className="flex-1 max-w-4xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-10">
        <article className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200 shadow-sm p-5 sm:p-9 space-y-7">
          <div className="border-b border-slate-200 pb-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-800">
                {copy.badge}
              </span>
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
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
                <ul className="list-disc pl-5 space-y-2 pt-0.5">
                  {section.bullets.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 sm:p-5 space-y-2 text-sm text-slate-800">
            <h2 className="text-base font-bold text-teal-950">{copy.contactTitle}</h2>
            <p>{copy.contactBody}</p>
            <p className="font-semibold">
              Email:{' '}
              <a
                href="mailto:anilarangi6@gmail.com"
                className="text-teal-700 hover:underline"
              >
                anilarangi6@gmail.com
              </a>
            </p>
            <p className="font-semibold">
              Website:{' '}
              <a
                href="https://pin2meet.xpertbite.in"
                className="text-teal-700 hover:underline whitespace-nowrap"
              >
                pin2meet.xpertbite.in
              </a>
            </p>
          </section>
        </article>
      </main>

      <SiteFooter maxWidthClass="max-w-4xl" />
    </div>
  );
}
