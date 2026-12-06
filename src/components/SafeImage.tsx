import React, { useState } from 'react';
import { safeUrl } from '../lib/format';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  priority?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  priority = false,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeUrl(src);

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F5F1EA] via-[#EFE9DF] to-[#E5DDD0] text-[#171717]/60 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="mb-2 opacity-50"
        >
          <rect x="4" y="4" width="28" height="28" stroke="#B58B52" strokeWidth="1.2" />
          <path d="M10 26L18 10L26 26M13 21H23" stroke="#171717" strokeWidth="1.2" />
        </svg>
        <span className="font-serif text-xs tracking-wider px-4 text-center line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
