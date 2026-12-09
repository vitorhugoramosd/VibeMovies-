import React from 'react';
import { Clock, Eye } from 'lucide-react';
import { MovieCardDto, WatchlistItem, WatchlistType } from '../types/api';
import { PosterImage } from './PosterImage';
import { fiveStar } from './ui';

interface PosterCardProps {
  movie: MovieCardDto;
  watchlistEntry?: WatchlistItem;
  onSelect: (movie: MovieCardDto) => void;
  onQuickSave?: (movie: MovieCardDto, type: WatchlistType) => void;
  /** Always-visible line under the poster (e.g. recommendation reason). */
  caption?: string | null;
  eager?: boolean;
}

/**
 * Poster-only tile: thin border, green outline on hover, title/year/rating revealed on
 * hover or focus. On touch screens the title is printed under the poster instead.
 */
export const PosterCard = React.memo(function PosterCard({
  movie,
  watchlistEntry,
  onSelect,
  onQuickSave,
  caption,
  eager
}: PosterCardProps) {
  const isWant = watchlistEntry?.listType === WatchlistType.WantToWatch;
  const isWatched = watchlistEntry?.listType === WatchlistType.Watched;
  const statusText = isWatched ? ', já visto' : isWant ? ', na lista Quero ver' : '';

  return (
    <div className="group relative min-w-0">
      <button
        type="button"
        onClick={() => onSelect(movie)}
        aria-label={`${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}${statusText}`}
        className="relative block w-full aspect-[2/3] rounded overflow-hidden bg-ink-700 after:absolute after:inset-0 after:rounded after:ring-1 after:ring-inset after:ring-white/[0.12] after:pointer-events-none hover:after:ring-2 hover:after:ring-go focus-visible:after:ring-2 focus-visible:after:ring-go focus-visible:outline-none"
      >
        <PosterImage
          src={movie.posterUrl}
          alt=""
          eager={eager}
          fallbackTitle={movie.title}
          className="h-full w-full object-cover"
        />
        {/* Hover / focus label */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 px-2 pt-6 pb-1.5 text-left bg-gradient-to-t from-black/90 via-black/70 to-transparent opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
        >
          <span className="block text-[12px] font-semibold leading-tight text-white line-clamp-2">{movie.title}</span>
          <span className="block text-[11px] text-ink-100 tabular-nums">
            {movie.releaseYear}
            {movie.voteAverage > 0 && (
              <>
                {movie.releaseYear ? ' · ' : ''}
                <span className="text-go">★</span> {fiveStar(movie.voteAverage)}
              </>
            )}
          </span>
        </span>
        {(isWant || isWatched) && (
          <span
            aria-hidden="true"
            className={`absolute inset-x-0 bottom-0 h-[3px] ${isWatched ? 'bg-go' : 'bg-azure'} group-hover:opacity-0`}
          />
        )}
      </button>

      {onQuickSave && (
        <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onQuickSave(movie, WatchlistType.WantToWatch)}
            aria-pressed={isWant}
            aria-label={`${isWant ? 'Na lista Quero ver' : 'Adicionar a Quero ver'}: ${movie.title}`}
            title={isWant ? 'Na lista Quero ver' : 'Quero ver'}
            className={`p-1 rounded-sm bg-ink-900/85 hover:text-white ${isWant ? 'text-azure' : 'text-ink-100'}`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => (isWatched ? onSelect(movie) : onQuickSave(movie, WatchlistType.Watched))}
            aria-label={`${isWatched ? 'Já visto — editar nota' : 'Marcar como já visto'}: ${movie.title}`}
            title={isWatched ? 'Já vi' : 'Marcar como visto'}
            className={`p-1 rounded-sm bg-ink-900/85 hover:text-white ${isWatched ? 'text-go' : 'text-ink-100'}`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Touch screens have no hover: print the title under the poster. */}
      <span aria-hidden="true" className="hidden [@media(hover:none)]:block mt-1 text-[11px] leading-tight text-ink-100 line-clamp-1">
        {movie.title}
      </span>
      {caption && <span className="block mt-1 text-[11px] leading-snug text-ink-300 line-clamp-2">{caption}</span>}
    </div>
  );
});

export const PosterSkeleton: React.FC = () => <div aria-hidden="true" className="aspect-[2/3] rounded skeleton" />;
