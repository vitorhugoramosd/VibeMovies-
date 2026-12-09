import { DiscoverFilters, MovieListKind, SortOption } from '../types/api';
import { SORT_OPTIONS } from './constants';
import { MOVIE_LISTS } from './movieLists';

export const DEFAULT_SORT: SortOption = 'popularity.desc';

export function emptyFilters(): DiscoverFilters {
  return {
    vibes: [],
    genres: [],
    maxRuntime: null,
    decade: null,
    minRating: null,
    search: '',
    providers: [],
    onlyMyProviders: false,
    sortBy: DEFAULT_SORT
  };
}

/** True when any filter differs from the default (the home page shows rows instead of a grid). */
export function hasActiveFilters(f: DiscoverFilters): boolean {
  return (
    f.vibes.length > 0 ||
    f.genres.length > 0 ||
    f.maxRuntime !== null ||
    f.decade !== null ||
    f.minRating !== null ||
    f.search.trim() !== '' ||
    f.providers.length > 0 ||
    f.onlyMyProviders ||
    f.sortBy !== DEFAULT_SORT
  );
}

function parseNumber(value: string | null): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseList(value: string | null): string[] {
  return (value || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Reads filters from the querystring. */
export function readFiltersFromUrl(search: string = window.location.search): DiscoverFilters {
  const params = new URLSearchParams(search);
  const sort = params.get('sort');
  return {
    vibes: parseList(params.get('vibes')),
    genres: parseList(params.get('genres'))
      .map(Number)
      .filter((n) => Number.isFinite(n) && n > 0),
    maxRuntime: parseNumber(params.get('maxRuntime')),
    decade: parseNumber(params.get('decade')),
    minRating: parseNumber(params.get('minRating')),
    search: params.get('q') || '',
    providers: parseList(params.get('provider')),
    onlyMyProviders: params.get('mine') === '1',
    sortBy: SORT_OPTIONS.some((o) => o.value === sort) ? (sort as SortOption) : DEFAULT_SORT
  };
}

export function readMovieIdFromUrl(search: string = window.location.search): number | null {
  return parseNumber(new URLSearchParams(search).get('movie'));
}

export function readListFromUrl(search: string = window.location.search): MovieListKind | null {
  const value = new URLSearchParams(search).get('list');
  return MOVIE_LISTS.some((l) => l.kind === value) ? (value as MovieListKind) : null;
}

/** Builds the querystring that represents the given filters (+ optional "see all" list and open movie). */
export function buildQueryString(
  filters: DiscoverFilters,
  movieId: number | null,
  list: MovieListKind | null = null
): string {
  const params = new URLSearchParams();
  if (list) params.set('list', list);
  if (filters.vibes.length) params.set('vibes', filters.vibes.join(','));
  if (filters.genres.length) params.set('genres', filters.genres.join(','));
  if (filters.maxRuntime) params.set('maxRuntime', String(filters.maxRuntime));
  if (filters.decade) params.set('decade', String(filters.decade));
  if (filters.minRating) params.set('minRating', String(filters.minRating));
  if (filters.search.trim()) params.set('q', filters.search.trim());
  if (filters.providers.length) params.set('provider', filters.providers.join(','));
  if (filters.onlyMyProviders) params.set('mine', '1');
  if (filters.sortBy !== DEFAULT_SORT) params.set('sort', filters.sortBy);
  if (movieId) params.set('movie', String(movieId));
  const qs = params.toString().replace(/%2C/gi, ',');
  return qs ? `?${qs}` : '';
}

export function replaceUrl(queryString: string): void {
  try {
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const next = `${window.location.pathname}${queryString}${window.location.hash}`;
    if (next !== current) {
      window.history.replaceState(window.history.state, '', next);
    }
  } catch {
    // ignore (sandboxed iframes etc.)
  }
}

export function buildMovieShareUrl(movieId: number): string {
  return `${window.location.origin}${window.location.pathname}?movie=${movieId}`;
}
