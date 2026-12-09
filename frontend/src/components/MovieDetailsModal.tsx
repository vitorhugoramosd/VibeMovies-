import React, { useEffect, useRef, useState } from 'react';
import { Clock, ExternalLink, Eye, Loader2, Play, Share2 } from 'lucide-react';
import { MovieCardDto, StreamingProviderBadgeDto, WatchlistItem, WatchlistType } from '../types/api';
import { Modal } from './Modal';
import { PosterImage } from './PosterImage';
import { PosterRow } from './PosterRow';
import { api, isAbortError } from '../services/api';
import { buildMovieShareUrl } from '../lib/urlState';
import { useToast } from '../context/ToastContext';
import { fiveStar, formatRuntime, SectionHeading } from './ui';

interface MovieDetailsModalProps {
  movie: MovieCardDto | null;
  watchlistEntry?: WatchlistItem;
  onClose: () => void;
  onSelectMovie: (movie: MovieCardDto) => void;
  onSaveWatchlist: (movie: MovieCardDto, type: WatchlistType, rating?: number, notes?: string) => Promise<void>;
}

export const MovieDetailsModal: React.FC<MovieDetailsModalProps> = ({ movie, ...rest }) => (
  <Modal open={Boolean(movie)} onClose={rest.onClose} labelledBy="movie-details-title" panelClassName="w-full max-w-5xl">
    {/* key: reset rating/notes/trailer state whenever another movie is opened */}
    {movie && <MovieDetailsContent key={movie.tmdbId} movie={movie} {...rest} />}
  </Modal>
);

function languageName(code?: string | null): string | null {
  if (!code) return null;
  try {
    const name = new Intl.DisplayNames(['pt-BR'], { type: 'language' }).of(code);
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

type OfferKind = 'Assinatura' | 'Aluguel' | 'Compra';

/** Merges flatrate/rent/buy into one row per provider. */
function groupOffers(movie: MovieCardDto): { provider: StreamingProviderBadgeDto; kinds: OfferKind[] }[] {
  const map = new Map<number, { provider: StreamingProviderBadgeDto; kinds: OfferKind[] }>();
  const add = (list: StreamingProviderBadgeDto[] | undefined, kind: OfferKind) =>
    (list || []).forEach((p) => {
      const entry = map.get(p.providerId) ?? { provider: p, kinds: [] };
      if (!entry.kinds.includes(kind)) entry.kinds.push(kind);
      map.set(p.providerId, entry);
    });
  add(movie.watchProviders?.flatrate, 'Assinatura');
  add(movie.watchProviders?.rent, 'Aluguel');
  add(movie.watchProviders?.buy, 'Compra');
  return [...map.values()].sort(
    (a, b) =>
      Number(b.kinds.includes('Assinatura')) - Number(a.kinds.includes('Assinatura')) ||
      a.provider.displayPriority - b.provider.displayPriority
  );
}

const MovieDetailsContent: React.FC<Omit<MovieDetailsModalProps, 'movie'> & { movie: MovieCardDto }> = ({
  movie: base,
  watchlistEntry,
  onSelectMovie,
  onSaveWatchlist
}) => {
  const toast = useToast();
  // Cards from lists carry only the basics: fetch the full record (director, cast, providers, trailer).
  const [full, setFull] = useState<MovieCardDto | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .getMovie(base.tmdbId, controller.signal)
      .then((m) => setFull(m))
      .catch(() => undefined);
    return () => controller.abort();
  }, [base.tmdbId]);
  const movie: MovieCardDto = full
    ? { ...base, ...full, recommendationReason: base.recommendationReason ?? full.recommendationReason }
    : base;
  const [rating, setRating] = useState<number>(watchlistEntry?.personalRating || 0);
  const [hoverRating, setHoverRating] = useState(0);
  const [notes, setNotes] = useState<string>(watchlistEntry?.personalNotes || '');
  const [busy, setBusy] = useState<'want' | 'watched' | 'log' | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);
  const [similar, setSimilar] = useState<MovieCardDto[]>([]);
  const [similarLoading, setSimilarLoading] = useState(true);
  const topRef = useRef<HTMLDivElement>(null);

  // When switching to another movie (similar row), start again from the top of the dialog.
  useEffect(() => {
    topRef.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 });
  }, []);

  // Keep the form in sync when the saved entry changes (e.g. after saving).
  useEffect(() => {
    if (watchlistEntry?.personalRating) setRating(watchlistEntry.personalRating);
    if (watchlistEntry?.personalNotes !== undefined) setNotes(watchlistEntry.personalNotes || '');
  }, [watchlistEntry?.personalRating, watchlistEntry?.personalNotes]);

  useEffect(() => {
    const controller = new AbortController();
    setSimilarLoading(true);
    api
      .getSimilar(movie.tmdbId, controller.signal)
      .then((list) => setSimilar(list.filter((m) => m.tmdbId !== movie.tmdbId)))
      .catch((err) => {
        if (!isAbortError(err)) setSimilar([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSimilarLoading(false);
      });
    return () => controller.abort();
  }, [movie.tmdbId]);

  const isWant = watchlistEntry?.listType === WatchlistType.WantToWatch;
  const isWatched = watchlistEntry?.listType === WatchlistType.Watched;
  const offers = groupOffers(movie);
  const runtime = formatRuntime(movie.runtimeMinutes);
  const language = movie.originalLanguage ? languageName(movie.originalLanguage) : null;

  const save = async (kind: 'want' | 'watched' | 'log') => {
    setBusy(kind);
    try {
      if (kind === 'want') await onSaveWatchlist(movie, WatchlistType.WantToWatch);
      else await onSaveWatchlist(movie, WatchlistType.Watched, rating || undefined, notes.trim() || undefined);
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    const url = buildMovieShareUrl(movie.tmdbId);
    const shareData = { title: `${movie.title} — VibeMovies`, text: movie.tagline || movie.overview.slice(0, 120), url };
    try {
      if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(shareData))) {
        await navigator.share(shareData);
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copiado.');
    } catch {
      window.prompt('Copie o link do filme:', url);
    }
  };

  const trailerSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${movie.title} ${movie.releaseYear ?? ''} trailer`
  )}`;
  const shownRating = hoverRating || rating;

  return (
    <div ref={topRef}>
      {/* Backdrop or trailer */}
      {showTrailer && movie.trailerYoutubeKey ? (
        <div className="relative aspect-video w-full bg-black">
          <iframe
            className="absolute inset-0 w-full h-full"
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(movie.trailerYoutubeKey)}?autoplay=1&rel=0&modestbranding=1`}
            title={`Trailer de ${movie.title}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : (
        <div className="relative h-44 sm:h-72 bg-ink-900">
          {(movie.backdropUrl || movie.posterUrl) && (
            <PosterImage src={movie.backdropUrl || movie.posterUrl} alt="" eager className="w-full h-full object-cover object-[center_25%]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-800 via-ink-800/40 to-transparent" />
          <div className="absolute inset-y-0 left-0 w-1/5 bg-gradient-to-r from-ink-800/80 to-transparent" />
          <div className="absolute inset-y-0 right-0 w-1/5 bg-gradient-to-l from-ink-800/80 to-transparent" />
        </div>
      )}

      <div className="px-4 sm:px-8 pb-6 sm:pb-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
          {/* Poster */}
          <div className={`shrink-0 ${showTrailer ? 'pt-5' : '-mt-16 sm:-mt-28'} relative`}>
            <PosterImage
              src={movie.posterUrl}
              alt={`Pôster de ${movie.title}`}
              fallbackTitle={movie.title}
              eager
              className="w-28 sm:w-44 lg:w-52 aspect-[2/3] object-cover rounded ring-1 ring-white/15 shadow-xl shadow-black/50"
            />
          </div>

          {/* Main */}
          <div className="flex-1 min-w-0 lg:pt-5 space-y-5">
            <div>
              <h2 id="movie-details-title" className="font-serif text-[26px] sm:text-[34px] font-semibold text-white leading-tight [text-wrap:balance]">
                {movie.title}{' '}
                {movie.releaseYear && <span className="font-sans text-lg sm:text-xl font-normal text-ink-200">{movie.releaseYear}</span>}
              </h2>
              {movie.director && (
                <p className="mt-1 text-sm text-ink-200">
                  Dirigido por <span className="text-ink-50 font-medium">{movie.director}</span>
                </p>
              )}
              {movie.originalTitle && movie.originalTitle !== movie.title && (
                <p className="text-xs text-ink-400 mt-0.5">Título original: {movie.originalTitle}</p>
              )}
            </div>

            {movie.tagline && <p className="font-serif italic text-ink-100 text-[17px]">{movie.tagline}</p>}
            {movie.overview && <p className="text-[15px] leading-relaxed text-ink-100 max-w-2xl">{movie.overview}</p>}

            <p className="text-[13px] text-ink-300 flex flex-wrap items-center gap-x-2 gap-y-1">
              {movie.ageRating && (
                <span className="px-1 border border-ink-500 rounded-sm text-[11px] text-ink-100 leading-4">{movie.ageRating.replace(/\s*anos?/i, "")}</span>
              )}
              {[runtime, movie.genres.slice(0, 3).join(', '), language].filter(Boolean).join(' · ')}
              {movie.voteAverage > 0 && (
                <span className="tabular-nums">
                  {' · '}
                  <span className="text-go">★</span> {fiveStar(movie.voteAverage)}
                  <span className="text-ink-400"> ({movie.voteCount.toLocaleString('pt-BR')} votos no TMDB)</span>
                </span>
              )}
            </p>

            <div className="flex flex-wrap gap-2">
              {movie.trailerYoutubeKey ? (
                <button type="button" onClick={() => setShowTrailer((v) => !v)} aria-pressed={showTrailer} className="btn-secondary">
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  {showTrailer ? 'Fechar trailer' : 'Trailer'}
                </button>
              ) : (
                <a href={trailerSearchUrl} target="_blank" rel="noreferrer" className="btn-secondary">
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Trailer no YouTube
                  <ExternalLink className="w-3 h-3 text-ink-300" aria-hidden="true" />
                </a>
              )}
              <button type="button" onClick={handleShare} className="btn-secondary">
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                Compartilhar
              </button>
            </div>

            {movie.cast?.length > 0 && (
              <section aria-labelledby="cast-title">
                <SectionHeading id="cast-title" as="h3">
                  Elenco
                </SectionHeading>
                <ul className="flex flex-wrap gap-1.5">
                  {movie.cast.map((name) => (
                    <li key={name}>
                      <a
                        href={`https://www.themoviedb.org/search/person?query=${encodeURIComponent(name)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block px-2 py-0.5 rounded-sm bg-ink-600 text-[12px] text-ink-100 hover:text-white hover:bg-ink-500"
                      >
                        {name}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="where-title">
              <SectionHeading
                id="where-title"
                as="h3"
                aside={
                  movie.watchProviders?.tmdbWatchLink ? (
                    <a
                      href={movie.watchProviders.tmdbWatchLink}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-ink-300 hover:text-white inline-flex items-center gap-1"
                    >
                      JustWatch <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ) : undefined
                }
              >
                Onde assistir
              </SectionHeading>
              {offers.length === 0 ? (
                <p className="text-sm text-ink-400">Sem opções de streaming no Brasil por enquanto.</p>
              ) : (
                <ul className="divide-y divide-ink-700 border-b border-ink-700">
                  {offers.map(({ provider, kinds }) => (
                    <li key={provider.providerId} className="flex items-center gap-3 py-2">
                      <img src={provider.logoUrl} alt="" loading="lazy" className="w-7 h-7 rounded-sm bg-ink-700 object-cover" />
                      <span className="flex-1 min-w-0 truncate text-sm text-ink-50">{provider.providerName}</span>
                      <span className={`text-xs ${kinds.includes('Assinatura') ? 'text-go' : 'text-ink-300'}`}>
                        {kinds.join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Actions panel */}
          <aside aria-label="Seu diário" className="lg:w-64 shrink-0 lg:pt-5">
            <div className="rounded bg-ink-600 divide-y divide-ink-500/70 text-center">
              <div className="grid grid-cols-2">
                <button
                  type="button"
                  onClick={() => save('watched')}
                  disabled={busy !== null}
                  aria-pressed={isWatched}
                  className={`flex flex-col items-center gap-1 py-3 text-[12px] hover:text-white ${isWatched ? 'text-go' : 'text-ink-100'}`}
                >
                  {busy === 'watched' ? <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" /> : <Eye className="w-6 h-6" aria-hidden="true" />}
                  {isWatched ? 'Visto' : 'Já vi'}
                </button>
                <button
                  type="button"
                  onClick={() => save('want')}
                  disabled={busy !== null || isWatched}
                  aria-pressed={isWant}
                  className={`flex flex-col items-center gap-1 py-3 text-[12px] hover:text-white disabled:hover:text-inherit ${isWant ? 'text-azure' : 'text-ink-100'}`}
                >
                  {busy === 'want' ? <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" /> : <Clock className="w-6 h-6" aria-hidden="true" />}
                  {isWant ? 'Na lista' : 'Quero ver'}
                </button>
              </div>

              <fieldset className="py-3 px-3">
                <legend className="sr-only">Sua nota</legend>
                <p className="text-[11px] text-ink-200 mb-1" aria-hidden="true">
                  {rating ? 'Sua nota' : 'Dar nota'}
                </p>
                <div className="flex justify-center" onMouseLeave={() => setHoverRating(0)}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star === rating ? 0 : star)}
                      onMouseEnter={() => setHoverRating(star)}
                      aria-label={`${star} estrela${star > 1 ? 's' : ''}`}
                      aria-pressed={star === rating}
                      className={`px-0.5 text-[28px] leading-none transition-colors ${
                        star <= shownRating ? 'text-go' : 'text-ink-500 hover:text-ink-300'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="p-3 text-left space-y-2">
                <label htmlFor="details-notes" className="text-[11px] text-ink-200 block">
                  Anotação
                </label>
                <textarea
                  id="details-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="O que achou?"
                  className="field text-[13px] py-1.5 bg-ink-700"
                />
                <button type="button" onClick={() => save('log')} disabled={busy !== null} className="btn-primary w-full">
                  {busy === 'log' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  {isWatched ? 'Atualizar no diário' : 'Registrar no diário'}
                </button>
              </div>
            </div>
          </aside>
        </div>

        {(similarLoading || similar.length > 0) && (
          <div className="mt-8">
            <PosterRow
              title="Filmes parecidos"
              headingAs="h3"
              movies={similar}
              loading={similarLoading}
              onSelect={onSelectMovie}
              size="sm"
            />
          </div>
        )}
      </div>
    </div>
  );
};
