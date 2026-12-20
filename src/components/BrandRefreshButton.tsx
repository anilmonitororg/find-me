'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import BrandLogo from './BrandLogo';

interface BrandRefreshButtonProps {
  logoSize?: number;
}

export default function BrandRefreshButton({ logoSize = 36 }: BrandRefreshButtonProps) {
  const pathname = usePathname();
  const router = useRouter();

  function handleClick() {
    if (pathname === '/') {
      window.location.reload();
    } else {
      router.push('/');
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={pathname === '/' ? 'Refresh page' : 'Go to Home'}
      aria-label="Pin2Meet"
      className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left cursor-pointer hover:opacity-90 active:scale-[0.98] transition"
    >
      <BrandLogo size={logoSize} className="drop-shadow-xs shrink-0" />
      <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
        Pin2Meet
      </span>
    </button>
  );
}
