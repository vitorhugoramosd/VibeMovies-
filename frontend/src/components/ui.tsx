import React from 'react';
import { MovieCardDto } from '../types/api';

/** TMDB 0–10 average shown on a 5-star scale ("4,1"). */
export function fiveStar(voteAverage: number): string {
  return (Math.round((voteAverage / 2) * 10) / 10).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

export function formatRuntime(minutes?: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

/** "2010 · 2h28 · Christopher Nolan" — skips missing parts. */
export function movieMeta(movie: MovieCardDto, opts: { director?: boolean } = {}): string {
  return [
    movie.releaseYear,
    formatRuntime(movie.runtimeMinutes),
    opts.director !== false ? movie.director : null
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Green star + 5-point average. */
export const Rating: React.FC<{ value: number; className?: string }> = ({ value, className = '' }) =>
  value > 0 ? (
    <span className={`inline-flex items-baseline gap-0.5 tabular-nums ${className}`}>
      <span aria-hidden="true" className="text-go">
        ★
      </span>
      <span className="sr-only">Nota média </span>
      {fiveStar(value)}
    </span>
  ) : null;

/** Read-only row of 5 stars (personal ratings, 1–5). */
export const Stars: React.FC<{ value: number; className?: string }> = ({ value, className = '' }) => (
  <span className={`inline-flex tracking-tight ${className}`} role="img" aria-label={`${value} de 5 estrelas`}>
    <span className="text-go">{'★'.repeat(Math.max(0, Math.min(5, Math.round(value))))}</span>
    <span className="text-ink-600">{'★'.repeat(5 - Math.max(0, Math.min(5, Math.round(value))))}</span>
  </span>
);

interface SectionHeadingProps {
  id?: string;
  children: React.ReactNode;
  /** Optional right-hand link ("Ver tudo"). */
  actionLabel?: string;
  onAction?: () => void;
  as?: 'h2' | 'h3';
  aside?: React.ReactNode;
}

/** Small uppercase label with a thin rule underneath. */
export const SectionHeading: React.FC<SectionHeadingProps> = ({
  id,
  children,
  actionLabel,
  onAction,
  as: Tag = 'h2',
  aside
}) => (
  <div className="flex items-baseline justify-between gap-3 border-b border-ink-600 pb-1.5 mb-3">
    <Tag id={id} className="label">
      {children}
    </Tag>
    {aside}
    {actionLabel && onAction && (
      <button type="button" onClick={onAction} className="label text-[11px] text-ink-300 hover:text-white">
        {actionLabel}
      </button>
    )}
  </div>
);

/** Removes emoji that the API may embed in free text (vibe names, reasons). */
export function stripEmoji(text: string | null | undefined): string {
  return (text || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s{2,}/g, ' ').trim();
}
