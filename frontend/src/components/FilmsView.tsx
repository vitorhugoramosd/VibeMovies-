import React, { useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  AuthResponseDto,
  DiscoverFilters,
  GenreDto,
  MovieCardDto,
  MovieListKind,
  VibeDefinition,
  WatchlistItem,
  WatchlistType
} from '../types/api';
import { useMovieList } from '../hooks/useMovieList';
import { useDiscover } from '../hooks/useDiscover';
import { getListDef } from '../lib/movieLists';
import { hasActiveFilters } from '../lib/urlState';
import { DECADE_OPTIONS, MIN_RATING_OPTIONS, RUNTIME_OPTIONS, SORT_OPTIONS } from '../lib/constants';
import { FeaturedHero } from './FeaturedHero';
import { VibeStrip } from './VibeStrip';
import { BrowseToolbar } from './BrowseToolbar';
import { PosterRow } from './PosterRow';
import { PosterGrid } from './PosterGrid';
import { ForYouRow } from './ForYouRow';
import { SectionHeading, stripEmoji } from './ui';

interface FilmsViewProps {
  user: AuthResponseDto | null;
  filters: DiscoverFilters;
  /** Filters with the debounced search, used for fetching. */
  appliedFilters: DiscoverFilters;
  list: MovieListKind | null;
  vibes: VibeDefinition[];
  genres: GenreDto[];
  reloadToken: number;
  watchlist: WatchlistItem[];
  watchlistVersion: number;
  entryByMovieId: Map<number, WatchlistItem>;
  onOpenList: (kind: MovieListKind | null) => void;
  onChangeFilters: (patch: Partial<DiscoverFilters>) => void;
  onToggleVibe: (id: string) => void;
  onClearFilters: () => void;
  onSelectMovie: (movie: MovieCardDto) => void;
  onQuickSave: (movie: MovieCardDto, type: WatchlistType) => void;
  onSurprise: () => void;
  onOpenProfile: () => void;
  onOpenTmdb: () => void;
}

const CONTAINER = 'max-w-6xl mx-auto px-4 sm:px-6';

function describeFilters(f: DiscoverFilters, vibes: VibeDefinition[], genres: GenreDto[]): string {
  const parts: string[] = [];
  if (f.search.trim()) parts.push(`“${f.search.trim()}”`);
  f.vibes.forEach((id) => parts.push(stripEmoji(vibes.find((v) => v.id === id)?.name ?? id)));
  f.genres.forEach((id) => parts.push(genres.find((g) => g.id === id)?.name ?? `gênero ${id}`));
  if (f.decade) parts.push(DECADE_OPTIONS.find((o) => o.value === f.decade)?.label.toLowerCase() ?? `${f.decade}`);
  if (f.maxRuntime) parts.push(RUNTIME_OPTIONS.find((o) => o.value === f.maxRuntime)?.label.toLowerCase() ?? '');
  if (f.minRating) parts.push(MIN_RATING_OPTIONS.find((o) => o.value === f.minRating)?.label ?? '');
  f.providers.forEach((p) => parts.push(p));
  if (f.onlyMyProviders) parts.push('nos meus streamings');
  if (f.sortBy !== 'popularity.desc') parts.push(`por ${SORT_OPTIONS.find((o) => o.value === f.sortBy)?.label.toLowerCase()}`);
  return parts.filter(Boolean).join(' · ');
}

export const FilmsView: React.FC<FilmsViewProps> = (props) => {
  const {
    user,
    filters,
    appliedFilters,
    list,
    vibes,
    genres,
    reloadToken,
    entryByMovieId,
    onOpenList,
    onChangeFilters,
    onToggleVibe,
    onClearFilters,
    onSelectMovie,
    onQuickSave,
    onSurprise,
    onOpenProfile,
    onOpenTmdb
  } = props;

  const browsing = hasActiveFilters(filters);
  const home = !list && !browsing;

  // Home rows (loaded once per TMDB connection change).
  const trending = useMovieList('trending', reloadToken);
  const popular = useMovieList('popular', reloadToken);
  const topRated = useMovieList('top-rated', reloadToken);
  const nowPlaying = useMovieList('now-playing', reloadToken);
  const upcoming = useMovieList('upcoming', reloadToken);

  // "Ver tudo" grid and filtered results.
  const fullList = useMovieList(list ?? 'trending', reloadToken, Boolean(list));
  const discover = useDiscover(appliedFilters, reloadToken, browsing && !list);

  const featured = trending.movies.find((m) => m.backdropUrl && m.voteAverage > 0) ?? trending.movies[0] ?? null;
  const demoCatalog = trending.result ? !trending.result.usingLiveTmdbApi : false;
  const rows = useMemo(
    () => [
      { kind: 'trending' as const, data: trending },
      { kind: 'popular' as const, data: popular },
      { kind: 'top-rated' as const, data: topRated },
      { kind: 'now-playing' as const, data: nowPlaying },
      { kind: 'upcoming' as const, data: upcoming }
    ],
    [trending, popular, topRated, nowPlaying, upcoming]
  );

  const toolbar = (
    <BrowseToolbar
      filters={filters}
      genres={genres}
      isLoggedIn={Boolean(user)}
      myProviders={user?.myProviders ?? []}
      onChange={onChangeFilters}
      onOpenProfile={onOpenProfile}
    />
  );

  if (list) {
    const def = getListDef(list);
    return (
      <div className={`${CONTAINER} py-6 sm:py-8`}>
        <button
          type="button"
          onClick={() => onOpenList(null)}
          className="inline-flex items-center gap-1 label text-[11px] text-ink-300 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Filmes
        </button>
        <div className="mt-3 mb-5 flex flex-wrap items-end justify-between gap-2 border-b border-ink-600 pb-3">
          <div>
            <h1 className="font-serif text-[28px] sm:text-[34px] font-semibold text-white leading-tight">{def.title}</h1>
            <p className="text-sm text-ink-300">{def.blurb}</p>
          </div>
          {fullList.result && (
            <p className="text-xs text-ink-400" aria-live="polite">
              {fullList.result.totalResults.toLocaleString('pt-BR')} filmes
            </p>
          )}
        </div>
        <PosterGrid
          movies={fullList.movies}
          loading={fullList.loading}
          loadingMore={fullList.loadingMore}
          error={fullList.error}
          hasMore={fullList.hasMore}
          totalResults={fullList.result?.totalResults}
          entryByMovieId={entryByMovieId}
          onSelect={onSelectMovie}
          onQuickSave={onQuickSave}
          onLoadMore={fullList.loadMore}
          onRetry={fullList.retry}
          emptyTitle="Lista vazia"
          emptyDescription={demoCatalog ? 'O catálogo de demonstração não tem filmes nesta lista.' : undefined}
        />
      </div>
    );
  }

  return (
    <div>
      {home && (
        <FeaturedHero
          movie={featured}
          loading={trending.loading}
          label="Em alta esta semana"
          watchlistEntry={featured ? entryByMovieId.get(featured.tmdbId) : undefined}
          onDetails={onSelectMovie}
          onWantToWatch={(m) => onQuickSave(m, WatchlistType.WantToWatch)}
        />
      )}

      <div className={`${CONTAINER} ${home ? 'pt-2' : 'pt-6 sm:pt-8'} pb-10 space-y-6`}>
        {home && (
          <p className="font-serif text-[19px] sm:text-[22px] text-ink-50 leading-snug">
            Diga como está o seu humor. A gente acha o filme.
          </p>
        )}

        <VibeStrip vibes={vibes} selected={filters.vibes} onToggle={onToggleVibe} onSurprise={onSurprise} />

        {toolbar}

        {demoCatalog && home && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 rounded border border-ink-600 text-[13px] text-ink-200">
            <span>
              Você está vendo o catálogo de demonstração (≈20 filmes). Conecte o TMDB para ver o catálogo completo.
            </span>
            <button type="button" onClick={onOpenTmdb} className="btn-secondary shrink-0 self-start sm:self-auto">
              Conectar ao TMDB
            </button>
          </div>
        )}

        {browsing ? (
          <section aria-labelledby="results-title" className="pt-2">
            <SectionHeading
              id="results-title"
              aside={
                <span className="flex items-baseline gap-3 text-xs text-ink-400" aria-live="polite">
                  {discover.loading
                    ? 'Buscando…'
                    : discover.result
                      ? `${discover.result.totalResults.toLocaleString('pt-BR')} filme${discover.result.totalResults === 1 ? '' : 's'}`
                      : ''}
                  <button type="button" onClick={onClearFilters} className="label text-[11px] text-ink-300 hover:text-white">
                    Limpar
                  </button>
                </span>
              }
            >
              Resultados
            </SectionHeading>
            <p className="-mt-1 mb-4 text-sm text-ink-300 break-words">{describeFilters(filters, vibes, genres)}</p>
            <PosterGrid
              movies={discover.movies}
              loading={discover.loading}
              loadingMore={discover.loadingMore}
              error={discover.error}
              hasMore={discover.hasMore}
              totalResults={discover.result?.totalResults}
              entryByMovieId={entryByMovieId}
              onSelect={onSelectMovie}
              onQuickSave={onQuickSave}
              onLoadMore={discover.loadMore}
              onRetry={discover.retry}
              emptyTitle="Nada encontrado com essa combinação"
              emptyDescription="Tente tirar um filtro ou escolher outra vibe."
              emptyActionLabel="Limpar filtros"
              onEmptyAction={onClearFilters}
            />
          </section>
        ) : (
          <div className="space-y-9 pt-2">
            {rows.map(({ kind, data }) => (
              <React.Fragment key={kind}>
              <PosterRow
                title={getListDef(kind).label}
                movies={data.movies}
                loading={data.loading}
                error={data.error}
                onRetry={data.retry}
                onSelect={onSelectMovie}
                onQuickSave={onQuickSave}
                entryByMovieId={entryByMovieId}
                onSeeAll={() => onOpenList(kind)}
              />
              {kind === 'trending' && (
                <ForYouRow
              user={user}
              watchlist={props.watchlist}
              watchlistVersion={props.watchlistVersion}
              entryByMovieId={entryByMovieId}
              onSelectMovie={onSelectMovie}
              onQuickSave={onQuickSave}
            />
              )}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
