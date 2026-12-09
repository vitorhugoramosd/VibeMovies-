import React, { useState } from 'react';

interface PosterImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  /** Text shown inside the placeholder when the image is missing or fails. */
  fallbackTitle?: string;
  eager?: boolean;
}

/** Lazy-loaded image with a plain placeholder when the URL is missing or broken. */
export const PosterImage: React.FC<PosterImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
  eager = false
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const broken = !src || failedSrc === src;

  if (broken) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackTitle || 'Sem imagem'}
        className={`flex items-center justify-center p-2 text-center bg-ink-700 ${className}`}
      >
        {fallbackTitle && (
          <span className="font-serif text-[13px] leading-tight line-clamp-4 text-ink-200">{fallbackTitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
};
