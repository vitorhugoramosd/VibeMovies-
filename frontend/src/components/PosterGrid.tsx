import React, { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { MovieCardDto, WatchlistItem, WatchlistType } from '../types/api';
import { PosterCard, PosterSkeleton } from './PosterCard';
import { StateMessage } from './StateMessage';

const GRID = 'grid grid-cols-3 min-[480px]:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3';

interface PosterGridProps {
  movies: MovieCardDto[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  totalResults?: number;
  entryByMovieId: Map<number, WatchlistItem>;
  onSelect: (movie: MovieCardDto) => void;
  onQuickSave: (movie: MovieCardDto, type: WatchlistType) => void;
  onLoadMore: () => void;
  onRetry: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

/** Dense poster grid with infinite scroll. */
export const PosterGrid: React.FC<PosterGridProps> = ({
  movies,
  loading,
  loadingMore,
  error,
  hasMore,
  totalResults,
  entryByMovieId,
  onSelect,
  onQuickSave,
  onLoadMore,
  onRetry,
  emptyTitle = 'Nenhum filme encontrado',
  emptyDescription,
  emptyActionLabel,
  onEmptyAction
}) => {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef(onLoadMore);
  loadMoreRef.current = onLoadMore;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || error || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMoreRef.current();
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, error, movies.length]);

  if (loading && movies.length === 0) {
    return (
      <div className={GRID} aria-busy="true" aria-label="Carregando filmes">
        {Array.from({ length: 14 }, (_, i) => (
          <PosterSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (error && movies.length === 0) {
    return (
      <StateMessage
        tone="error"
        title="Não foi possível carregar os filmes"
        description={error}
        actionLabel="Tentar de novo"
        onAction={onRetry}
      />
    );
  }

  if (!loading && movies.length === 0) {
    return (
      <StateMessage
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <div className="space-y-6">
      <ul className={`${GRID} transition-opacity ${loading ? 'opacity-50' : ''}`} aria-busy={loading}>
        {movies.map((movie, i) => (
          <li key={movie.tmdbId}>
            <PosterCard
              movie={movie}
              eager={i < 14}
              watchlistEntry={entryByMovieId.get(movie.tmdbId)}
              onSelect={onSelect}
              onQuickSave={onQuickSave}
            />
          </li>
        ))}
        {loadingMore &&
          Array.from({ length: 7 }, (_, i) => (
            <li key={`more-${i}`}>
              <PosterSkeleton />
            </li>
          ))}
      </ul>

      <div ref={sentinelRef} className="flex flex-col items-center gap-2 pb-4">
        {error ? (
          <StateMessage compact tone="error" title="Falha ao carregar mais filmes" description={error} actionLabel="Tentar de novo" onAction={onRetry} />
        ) : hasMore ? (
          <button type="button" onClick={onLoadMore} disabled={loadingMore} className="btn-secondary">
            {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {loadingMore ? 'Carregando…' : 'Carregar mais'}
          </button>
        ) : (
          movies.length > 0 && (
            <p className="text-xs text-ink-400">
              {totalResults ? `${totalResults.toLocaleString('pt-BR')} filmes. ` : ''}Fim da lista.
            </p>
          )
        )}
      </div>
    </div>
  );
};
