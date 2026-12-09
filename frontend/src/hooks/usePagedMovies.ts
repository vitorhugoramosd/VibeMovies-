import { useCallback, useEffect, useRef, useState } from 'react';
import { isAbortError } from '../services/api';
import { DiscoverResultDto, MovieCardDto } from '../types/api';

interface PagedState {
  /** Metadata of the last page loaded. */
  result: DiscoverResultDto | null;
  movies: MovieCardDto[];
  page: number;
  totalPages: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}

const INITIAL: PagedState = {
  result: null,
  movies: [],
  page: 0,
  totalPages: 0,
  loading: true,
  loadingMore: false,
  error: null
};

export type PageFetcher = (page: number, signal: AbortSignal) => Promise<DiscoverResultDto>;

/**
 * Paginated movie loader with infinite-scroll support. A new `key` resets the list.
 * Each request aborts the previous one, and a request id guard guarantees that
 * out-of-order responses never overwrite newer results.
 */
export function usePagedMovies(key: string, fetcher: PageFetcher, enabled = true) {
  const [state, setState] = useState<PagedState>(INITIAL);
  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const [retryToken, setRetryToken] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const fetchPage = useCallback(async (page: number) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++requestIdRef.current;

    setState((prev) =>
      page === 1
        ? { ...prev, loading: true, loadingMore: false, error: null }
        : { ...prev, loadingMore: true, error: null }
    );

    try {
      const res = await fetcherRef.current(page, controller.signal);
      if (requestId !== requestIdRef.current) return;
      setState((prev) => {
        const existing = page === 1 ? [] : prev.movies;
        const seen = new Set(existing.map((m) => m.tmdbId));
        const merged = [...existing, ...res.movies.filter((m) => !seen.has(m.tmdbId))];
        return {
          result: res,
          movies: merged,
          page: res.page || page,
          totalPages: res.totalPages || 1,
          loading: false,
          loadingMore: false,
          error: null
        };
      });
    } catch (err) {
      if (isAbortError(err) || requestId !== requestIdRef.current) return;
      setState((prev) => ({
        ...prev,
        loading: false,
        loadingMore: false,
        error: err instanceof Error ? err.message : 'Falha ao carregar filmes.'
      }));
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    fetchPage(1);
  }, [key, enabled, retryToken, fetchPage]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const hasMore = state.page > 0 && state.page < state.totalPages;

  const loadMore = useCallback(() => {
    if (state.loading || state.loadingMore || !hasMore) return;
    fetchPage(state.page + 1);
  }, [state.loading, state.loadingMore, state.page, hasMore, fetchPage]);

  const retry = useCallback(() => {
    if (state.page > 0 && state.movies.length > 0) fetchPage(state.page + 1);
    else setRetryToken((t) => t + 1);
  }, [state.page, state.movies.length, fetchPage]);

  return { ...state, hasMore, loadMore, retry };
}
