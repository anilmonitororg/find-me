'use client';

import React from 'react';
import BrandLogo from './BrandLogo';

interface BrandRefreshButtonProps {
  logoSize?: number;
}

export default function BrandRefreshButton({ logoSize = 36 }: BrandRefreshButtonProps) {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      title="Refresh page"
      aria-label="Pin2Meet — Refresh page"
      className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left cursor-pointer hover:opacity-90 active:scale-[0.98] transition"
    >
      <BrandLogo size={logoSize} className="drop-shadow-xs shrink-0" />
      <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
        Pin2Meet
      </span>
    </button>
  );
}
