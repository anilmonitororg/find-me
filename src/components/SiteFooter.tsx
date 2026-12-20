'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PLAY_STORE_APP_URL } from './GooglePlayBadge';
import { FOOTER_TEXT, useAppLang } from '@/lib/i18n';

interface SiteFooterProps {
  maxWidthClass?: string;
  hideOnMobile?: boolean;
}

export default function SiteFooter({
  maxWidthClass = 'max-w-6xl',
  hideOnMobile,
}: SiteFooterProps) {
  const [lang, setLang] = useAppLang();
  const pathname = usePathname();
  const text = FOOTER_TEXT[lang];
  const shouldHideOnMobile = hideOnMobile ?? (pathname !== null && pathname !== '/');

  return (
    <footer
      className={`${
        shouldHideOnMobile ? 'hidden md:block ' : ''
      }border-t border-slate-200 bg-white/85 pt-5 pb-4 px-3.5 sm:px-6 text-xs text-slate-500`}
    >
      <div className={`${maxWidthClass} mx-auto space-y-3.5`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5 min-h-[26px]">
            <Link
              href="/about"
              className="font-semibold text-slate-700 hover:text-teal-700 whitespace-nowrap"
            >
              {text.about}
            </Link>
            <Link
              href="/privacy"
              className="font-semibold text-slate-700 hover:text-teal-700 whitespace-nowrap"
            >
              {text.privacy}
            </Link>
            <a
              href={PLAY_STORE_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-700 hover:text-teal-700 whitespace-nowrap"
            >
              {text.getApp}
            </a>
          </div>

          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 shrink-0"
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
            {text.copyrightPrefix} © {new Date().getFullYear()} Pin2Meet. {text.copyrightSuffix}
          </p>
        </div>
      </div>
    </footer>
  );
}
