import React from 'react';

export const PLAY_STORE_APP_URL =
  'https://play.google.com/store/apps/details?id=com.pin2meet.app';

interface GooglePlayBadgeProps {
  heightClass?: string;
}

export default function GooglePlayBadge({
  heightClass = 'h-10 sm:h-11',
}: GooglePlayBadgeProps) {
  return (
    <a
      href={PLAY_STORE_APP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Get Pin2Meet on Google Play"
      className="inline-block shrink-0 transition hover:opacity-90 active:scale-[0.98]"
    >
      <img
        src="/images/google-play-badge.png"
        alt="Get it on Google Play"
        width={270}
        height={80}
        className={`${heightClass} w-auto object-contain`}
      />
    </a>
  );
}
