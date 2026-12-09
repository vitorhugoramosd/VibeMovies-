import { useMemo } from 'react';
import { api } from '../services/api';
import { DiscoverFilters } from '../types/api';
import { usePagedMovies } from './usePagedMovies';

/** Loads /movies/discover for the given (already debounced) filters. */
export function useDiscover(filters: DiscoverFilters, reloadToken = 0, enabled = true) {
  const key = useMemo(() => `${JSON.stringify(filters)}#${reloadToken}`, [filters, reloadToken]);
  return usePagedMovies(key, (page, signal) => api.discoverMovies({ ...filters, page }, signal), enabled);
}
