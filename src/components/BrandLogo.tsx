import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export default function BrandLogo({ size = 40, className = '' }: BrandLogoProps) {
  return (
    <img
      src="/logo.png"
      alt="Pin2Meet logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 select-none object-contain ${className}`}
    />
  );
}
