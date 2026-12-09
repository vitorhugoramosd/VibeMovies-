import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MovieCardDto, WatchlistItem, WatchlistType } from '../types/api';
import { PosterCard, PosterSkeleton } from './PosterCard';
import { SectionHeading } from './ui';

interface PosterRowProps {
  title: string;
  movies: MovieCardDto[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSelect: (movie: MovieCardDto) => void;
  onQuickSave?: (movie: MovieCardDto, type: WatchlistType) => void;
  entryByMovieId?: Map<number, WatchlistItem>;
  onSeeAll?: () => void;
  captionFor?: (movie: MovieCardDto) => string | null | undefined;
  /** Hide the whole row when it finished loading with nothing to show. */
  hideWhenEmpty?: boolean;
  size?: 'md' | 'sm';
  limit?: number;
  headingAs?: 'h2' | 'h3';
}

let rowSeq = 0;

/** Labelled horizontal poster row ("EM ALTA ESTA SEMANA ........ Ver tudo"). */
export const PosterRow: React.FC<PosterRowProps> = ({
  title,
  movies,
  loading = false,
  error,
  onRetry,
  onSelect,
  onQuickSave,
  entryByMovieId,
  onSeeAll,
  captionFor,
  hideWhenEmpty = true,
  size = 'md',
  limit = 16,
  headingAs = 'h2'
}) => {
  const scrollerRef = useRef<HTMLUListElement>(null);
  const idRef = useRef(`row-${++rowSeq}`);
  const items = movies.slice(0, limit);
  const width = size === 'sm' ? 'w-[92px] sm:w-[104px]' : 'w-[104px] sm:w-[128px] lg:w-[146px]';

  if (!loading && !error && items.length === 0 && hideWhenEmpty) return null;

  const scrollBy = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  return (
    <section aria-labelledby={idRef.current} className="min-w-0">
      <SectionHeading id={idRef.current} as={headingAs} actionLabel={onSeeAll ? 'Ver tudo' : undefined} onAction={onSeeAll}>
        {title}
      </SectionHeading>

      {error && items.length === 0 ? (
        <p className="text-sm text-ink-300 py-6">
          Não deu para carregar esta lista.{' '}
          {onRetry && (
            <button type="button" onClick={onRetry} className="link underline underline-offset-2">
              Tentar de novo
            </button>
          )}
        </p>
      ) : !loading && items.length === 0 ? (
        <p className="text-sm text-ink-400 py-6">Nada por aqui ainda.</p>
      ) : (
        <div className="relative group/row">
          <ul
            ref={scrollerRef}
            aria-label={title}
            aria-busy={loading}
            className="flex gap-2 sm:gap-2.5 overflow-x-auto snap-x scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0"
          >
            {loading && items.length === 0
              ? Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className={`${width} shrink-0`}>
                    <PosterSkeleton />
                  </li>
                ))
              : items.map((m, i) => (
                  <li key={m.tmdbId} className={`${width} shrink-0 snap-start`}>
                    <PosterCard
                      movie={m}
                      eager={i < 6}
                      watchlistEntry={entryByMovieId?.get(m.tmdbId)}
                      onSelect={onSelect}
                      onQuickSave={onQuickSave}
                      caption={captionFor?.(m)}
                    />
                  </li>
                ))}
          </ul>
          {items.length > 5 && (
            <>
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                aria-label={`Rolar ${title} para a esquerda`}
                className="hidden sm:flex absolute -left-3 top-[calc(50%-14px)] w-7 h-10 items-center justify-center rounded-sm bg-ink-900/90 border border-ink-600 text-ink-100 hover:text-white opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                aria-label={`Rolar ${title} para a direita`}
                className="hidden sm:flex absolute -right-3 top-[calc(50%-14px)] w-7 h-10 items-center justify-center rounded-sm bg-ink-900/90 border border-ink-600 text-ink-100 hover:text-white opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
};
