'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import BrandRefreshButton from './BrandRefreshButton';
import SiteFooter from './SiteFooter';
import { PRIVACY_TEXT, useAppLang } from '@/lib/i18n';

export default function PrivacyPolicyClient() {
  const [lang, setLang] = useAppLang();
  const copy = PRIVACY_TEXT[lang];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <BrandRefreshButton />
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
          <div className="border-b border-slate-200 pb-4 space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {copy.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {copy.effectiveLabel} <strong>{copy.effectiveDate}</strong>
            </p>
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
          </section>
        </article>
      </main>

      <SiteFooter maxWidthClass="max-w-4xl" hideOnMobile />
    </div>
  );
}
