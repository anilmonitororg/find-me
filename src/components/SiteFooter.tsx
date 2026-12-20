'use client';

import React from 'react';
import Link from 'next/link';
import { FOOTER_TEXT, useAppLang } from '@/lib/i18n';

interface SiteFooterProps {
  maxWidthClass?: string;
}

export default function SiteFooter({ maxWidthClass = 'max-w-6xl' }: SiteFooterProps) {
  const [lang, setLang] = useAppLang();
  const text = FOOTER_TEXT[lang];

  return (
    <footer className="border-t border-slate-200 bg-white/85 pt-5 pb-4 px-3.5 sm:px-6 text-xs text-slate-500">
      <div className={`${maxWidthClass} mx-auto space-y-3.5`}>
        <div className="flex flex-wrap items-center justify-center sm:justify-between gap-x-5 gap-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link href="/about" className="font-semibold text-slate-700 hover:text-teal-700">
              {text.about}
            </Link>
            <Link href="/privacy" className="font-semibold text-slate-700 hover:text-teal-700">
              {text.privacy}
            </Link>
            <span className="text-slate-600">
              {text.help}:{' '}
              <a
                href="mailto:anilarangi6@gmail.com"
                className="font-semibold text-slate-700 hover:text-teal-700 no-underline"
              >
                anilarangi6@gmail.com
              </a>
            </span>
          </div>

          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-md px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-teal-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`rounded-md px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                lang === 'hi'
                  ? 'bg-white text-teal-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 text-center">
          <p className="text-[11px] sm:text-xs text-slate-500">
            Copyright © {new Date().getFullYear()} Pin2Meet. {text.copyrightSuffix}
          </p>
        </div>
      </div>
    </footer>
  );
}
