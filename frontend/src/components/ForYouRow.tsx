import React, { useEffect, useRef, useState } from 'react';
import { api, isAbortError } from '../services/api';
import { AuthResponseDto, MovieCardDto, WatchlistItem, WatchlistType } from '../types/api';
import { PosterRow } from './PosterRow';
import { stripEmoji } from './ui';

interface ForYouRowProps {
  user: AuthResponseDto | null;
  watchlist: WatchlistItem[];
  /** Changes whenever the diary changes, so recommendations refresh. */
  watchlistVersion: number;
  entryByMovieId: Map<number, WatchlistItem>;
  onSelectMovie: (movie: MovieCardDto) => void;
  onQuickSave: (movie: MovieCardDto, type: WatchlistType) => void;
}

/** "Para você" — only rendered for logged-in users with at least one recommendation. */
export const ForYouRow: React.FC<ForYouRowProps> = ({
  user,
  watchlist,
  watchlistVersion,
  entryByMovieId,
  onSelectMovie,
  onQuickSave
}) => {
  const [movies, setMovies] = useState<MovieCardDto[]>([]);
  const [loading, setLoading] = useState(true);
  const watchlistRef = useRef(watchlist);
  watchlistRef.current = watchlist;

  const userKey = user ? `${user.userId}:${user.token}` : '';

  useEffect(() => {
    if (!userKey || watchlistVersion === 0) {
      setMovies([]);
      setLoading(Boolean(userKey));
      return;
    }
    const controller = new AbortController();
    api
      .getRecommendations(watchlistRef.current, controller.signal)
      .then((list) => {
        const listed = new Set(watchlistRef.current.map((w) => w.tmdbMovieId));
        setMovies(list.filter((m) => !listed.has(m.tmdbId)));
      })
      .catch((err) => {
        if (!isAbortError(err)) setMovies([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [userKey, watchlistVersion]);

  if (!user) return null;

  return (
    <PosterRow
      title="Para você"
      movies={movies}
      loading={loading}
      onSelect={onSelectMovie}
      onQuickSave={onQuickSave}
      entryByMovieId={entryByMovieId}
      captionFor={(m) => stripEmoji(m.recommendationReason)}
    />
  );
};
