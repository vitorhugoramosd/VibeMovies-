import React from 'react';
import { Plus, Check } from 'lucide-react';
import { MovieCardDto, WatchlistItem, WatchlistType } from '../types/api';
import { PosterImage } from './PosterImage';
import { movieMeta, Rating } from './ui';

interface FeaturedHeroProps {
  movie: MovieCardDto | null;
  loading: boolean;
  label: string;
  watchlistEntry?: WatchlistItem;
  onDetails: (movie: MovieCardDto) => void;
  onWantToWatch: (movie: MovieCardDto) => void;
}

/** Full-bleed backdrop of one featured film, darkened towards the page. */
export const FeaturedHero: React.FC<FeaturedHeroProps> = ({
  movie,
  loading,
  label,
  watchlistEntry,
  onDetails,
  onWantToWatch
}) => {
  if (!movie) {
    return loading ? <div aria-hidden="true" className="h-[300px] sm:h-[440px] lg:h-[500px] skeleton" /> : null;
  }

  const inList = watchlistEntry?.listType === WatchlistType.WantToWatch;
  const watched = watchlistEntry?.listType === WatchlistType.Watched;

  return (
    <section aria-labelledby="featured-title" className="relative isolate overflow-hidden">
      <div className="absolute inset-0 -z-10 mx-auto max-w-[1400px]">
        <PosterImage
          src={movie.backdropUrl || movie.posterUrl}
          alt=""
          eager
          className="h-full w-full object-cover object-[center_25%]"
        />
        {/* Dark fades into the page background */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/55 to-ink-900/10" />
        <div className="absolute inset-y-0 left-0 w-1/6 bg-gradient-to-r from-ink-900 to-transparent" />
        <div className="absolute inset-y-0 right-0 w-1/6 bg-gradient-to-l from-ink-900 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-ink-900/80 to-transparent" />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-36 sm:pt-56 lg:pt-72 pb-6 sm:pb-8">
        <p className="label text-[11px] text-ink-100">{label}</p>
        <h1 id="featured-title" className="mt-1 font-serif text-[30px] sm:text-[44px] font-semibold leading-[1.05] text-white max-w-3xl [text-wrap:balance]">
          {movie.title}
        </h1>
        <p className="mt-2 text-sm text-ink-100 flex flex-wrap items-baseline gap-x-2">
          <span>{movieMeta(movie)}</span>
          {movie.voteAverage > 0 && <Rating value={movie.voteAverage} className="text-ink-50" />}
        </p>
        {movie.overview && (
          <p className="mt-2 max-w-xl text-sm text-ink-100 line-clamp-2 hidden sm:block">{movie.overview}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => onDetails(movie)} className="btn-secondary bg-ink-600/90">
            Detalhes
          </button>
          <button
            type="button"
            onClick={() => (watched ? onDetails(movie) : onWantToWatch(movie))}
            aria-pressed={inList}
            className={inList || watched ? 'btn-secondary' : 'btn-primary'}
          >
            {inList || watched ? <Check className="w-4 h-4" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
            {watched ? 'Já vi' : inList ? 'Na sua lista' : 'Quero ver'}
          </button>
        </div>
      </div>
    </section>
  );
};
