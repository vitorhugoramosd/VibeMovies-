import { api } from '../services/api';
import { MovieListKind } from '../types/api';
import { usePagedMovies } from './usePagedMovies';

/** One TMDB list (trending, popular...), paginated. */
export function useMovieList(kind: MovieListKind, reloadToken = 0, enabled = true) {
  return usePagedMovies(`${kind}#${reloadToken}`, (page, signal) => api.getMovieList(kind, page, signal), enabled);
}
