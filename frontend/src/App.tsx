import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, isBackendOffline, subscribeConnectivity } from './services/api';
import { DiscoverFilters, GenreDto, MovieCardDto, MovieListKind, VibeDefinition, WatchlistType } from './types/api';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { useDebounce } from './hooks/useDebounce';
import { useWatchlist } from './hooks/useWatchlist';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import {
  buildQueryString,
  emptyFilters,
  readFiltersFromUrl,
  readListFromUrl,
  readMovieIdFromUrl,
  replaceUrl
} from './lib/urlState';
import { STORAGE_KEYS, storageGet, storageSet } from './lib/storage';
import { Header, MainView } from './components/Header';
import { FilmsView } from './components/FilmsView';
import { MovieDetailsModal } from './components/MovieDetailsModal';
import { SurpriseModal } from './components/SurpriseModal';
import { CinemaRadarView } from './components/CinemaRadarView';
import { WatchlistDiaryView } from './components/WatchlistDiaryView';
import { AuthModal } from './components/AuthModal';
import { TmdbSettingsPanel } from './components/TmdbSettingsPanel';
import { ProfilePanel } from './components/ProfilePanel';

const VIEWS: MainView[] = ['discover', 'radar', 'diary'];

function readLastView(): MainView {
  // Deep links to a list or filters always land on "Filmes".
  if (window.location.search.length > 1 && !readMovieIdFromUrl()) return 'discover';
  const stored = storageGet(STORAGE_KEYS.lastView);
  return VIEWS.includes(stored as MainView) ? (stored as MainView) : 'discover';
}

const AppShell: React.FC = () => {
  const { user, initializing, logout } = useAuth();
  const toast = useToast();

  const [activeView, setActiveView] = useState<MainView>(readLastView);
  const [vibes, setVibes] = useState<VibeDefinition[]>([]);
  const [genres, setGenres] = useState<GenreDto[]>([]);
  const [filters, setFilters] = useState<DiscoverFilters>(() => readFiltersFromUrl());
  const [list, setList] = useState<MovieListKind | null>(() => readListFromUrl());
  const [reloadToken, setReloadToken] = useState(0);
  const [selectedMovie, setSelectedMovie] = useState<MovieCardDto | null>(null);
  const [offline, setOffline] = useState(isBackendOffline);
  const [tmdbConnected, setTmdbConnected] = useState(false);
  const [initialMovieId] = useState(() => readMovieIdFromUrl());

  const [surpriseOpen, setSurpriseOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [tmdbOpen, setTmdbOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(() => Boolean(readFiltersFromUrl().search));

  const watchlist = useWatchlist(user, initializing);
  const myProviders = user?.myProviders ?? [];

  // Search is debounced; every other filter applies immediately.
  const debouncedSearch = useDebounce(filters.search, 350);
  const appliedFilters = useMemo<DiscoverFilters>(
    () => ({
      ...filters,
      search: debouncedSearch,
      onlyMyProviders: filters.onlyMyProviders && Boolean(user) && myProviders.length > 0
    }),
    [filters, debouncedSearch, user, myProviders.length]
  );

  useEffect(() => {
    api.getVibes().then(setVibes);
    api.getGenres().then(setGenres);
    api.getTmdbSettings().then((s) => setTmdbConnected(s.configured && s.valid !== false));
    return subscribeConnectivity(setOffline);
  }, []);

  // Deep link: ?movie={id} opens the details on load.
  useEffect(() => {
    if (!initialMovieId) return;
    const controller = new AbortController();
    api
      .getMovie(initialMovieId, controller.signal)
      .then(setSelectedMovie)
      .catch(() => {
        if (!controller.signal.aborted) toast('Filme do link não encontrado.', 'error');
      });
    return () => controller.abort();
  }, [initialMovieId, toast]);

  // Keep the querystring in sync (shareable filters, list and open movie).
  useEffect(() => {
    const onFilms = activeView === 'discover';
    replaceUrl(
      buildQueryString(onFilms ? appliedFilters : emptyFilters(), selectedMovie?.tmdbId ?? null, onFilms ? list : null)
    );
  }, [appliedFilters, selectedMovie, list, activeView]);

  const changeView = useCallback((view: MainView) => {
    setActiveView(view);
    storageSet(STORAGE_KEYS.lastView, view);
    window.scrollTo({ top: 0 });
  }, []);

  const patchFilters = useCallback((patch: Partial<DiscoverFilters>) => {
    setList(null);
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSearchChange = useCallback(
    (value: string) => {
      patchFilters({ search: value });
      if (activeView !== 'discover') changeView('discover');
    },
    [patchFilters, activeView, changeView]
  );

  const toggleVibe = useCallback((id: string) => {
    setList(null);
    setFilters((prev) => ({
      ...prev,
      vibes: prev.vibes.includes(id) ? prev.vibes.filter((v) => v !== id) : [...prev.vibes, id]
    }));
  }, []);

  const clearAllFilters = useCallback(() => setFilters(emptyFilters()), []);

  const openList = useCallback((kind: MovieListKind | null) => {
    setList(kind);
    window.scrollTo({ top: 0 });
  }, []);

  const handleSaveWatchlist = useCallback(
    async (movie: MovieCardDto, type: WatchlistType, rating?: number, notes?: string) => {
      if (!user) {
        setAuthOpen(true);
        toast('Entre na sua conta para usar o diário.', 'info');
        return;
      }
      try {
        await watchlist.save(movie, type, rating, notes);
        toast(type === WatchlistType.Watched ? `${movie.title} — registrado no diário.` : `${movie.title} — na lista Quero ver.`);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Não foi possível salvar.', 'error');
      }
    },
    [user, watchlist, toast]
  );

  const quickSave = useCallback(
    (m: MovieCardDto, type: WatchlistType) => {
      void handleSaveWatchlist(m, type);
    },
    [handleSaveWatchlist]
  );

  const openMovieById = useCallback(
    (id: number) => {
      api
        .getMovie(id)
        .then(setSelectedMovie)
        .catch(() => toast('Não foi possível abrir este filme.', 'error'));
    },
    [toast]
  );

  const openSurprise = useCallback(() => setSurpriseOpen(true), []);

  const focusSearch = useCallback(() => {
    const desktop = document.getElementById('header-search') as HTMLInputElement | null;
    if (desktop && desktop.offsetParent !== null) {
      desktop.focus();
      desktop.select();
      return;
    }
    setMobileSearchOpen(true);
    window.setTimeout(() => document.getElementById('header-search-mobile')?.focus(), 30);
  }, []);

  useKeyboardShortcuts({ '/': focusSearch, s: openSurprise });

  return (
    <div className="min-h-screen bg-ink-900 text-ink-200 flex flex-col overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-3 focus:py-2 focus:rounded focus:bg-go focus:text-white focus:text-sm"
      >
        Pular para o conteúdo
      </a>

      <Header
        activeView={activeView}
        onChangeView={(v) => {
          if (v === 'discover' && activeView === 'discover') {
            setList(null);
          }
          changeView(v);
        }}
        user={user}
        offline={offline}
        tmdbConnected={tmdbConnected}
        search={filters.search}
        onSearchChange={handleSearchChange}
        onSurprise={openSurprise}
        onOpenTmdb={() => setTmdbOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenLogin={() => setAuthOpen(true)}
        onLogout={() => {
          logout();
          toast('Você saiu da conta.', 'info');
        }}
        mobileSearchOpen={mobileSearchOpen}
        onMobileSearchOpenChange={setMobileSearchOpen}
      />

      <main id="main-content" className="flex-1 w-full" tabIndex={-1}>
        {activeView === 'discover' && (
          <FilmsView
            user={user}
            filters={filters}
            appliedFilters={appliedFilters}
            list={list}
            vibes={vibes}
            genres={genres}
            reloadToken={reloadToken}
            watchlist={watchlist.items}
            watchlistVersion={watchlist.version}
            entryByMovieId={watchlist.entryByMovieId}
            onOpenList={openList}
            onChangeFilters={patchFilters}
            onToggleVibe={toggleVibe}
            onClearFilters={clearAllFilters}
            onSelectMovie={setSelectedMovie}
            onQuickSave={quickSave}
            onSurprise={openSurprise}
            onOpenProfile={() => setProfileOpen(true)}
            onOpenTmdb={() => setTmdbOpen(true)}
          />
        )}

        {activeView === 'radar' && (
          <CinemaRadarView defaultCity={user?.defaultCity || 'Joinville/SC'} onSelectMovie={setSelectedMovie} />
        )}

        {activeView === 'diary' && (
          <WatchlistDiaryView
            user={user}
            items={watchlist.items}
            stats={watchlist.stats}
            loading={watchlist.loading}
            onOpenMovie={openMovieById}
            onUpdateItem={async (id, type, rating, notes) => {
              await watchlist.update(id, type, rating, notes);
              toast('Diário atualizado.');
            }}
            onDeleteItem={async (id) => {
              await watchlist.remove(id);
              toast('Removido do diário.', 'info');
            }}
            onExport={async (format) => {
              try {
                await api.exportWatchlist(format, watchlist.items);
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Falha ao exportar.', 'error');
              }
            }}
          />
        )}
      </main>

      <footer className="border-t border-ink-700 mt-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 text-xs text-ink-400 flex flex-col sm:flex-row sm:justify-between gap-3">
          <p>
            Dados de filmes e de onde assistir: TMDB e JustWatch. O VibeMovies usa a API do TMDB, mas não é endossado
            nem certificado pelo TMDB.
          </p>
          <p className="shrink-0">
            <kbd className="font-sans text-ink-200">/</kbd> buscar · <kbd className="font-sans text-ink-200">S</kbd> me
            surpreenda · <kbd className="font-sans text-ink-200">Esc</kbd> fechar
          </p>
        </div>
      </footer>

      <MovieDetailsModal
        movie={selectedMovie}
        watchlistEntry={selectedMovie ? watchlist.entryByMovieId.get(selectedMovie.tmdbId) : undefined}
        onClose={() => setSelectedMovie(null)}
        onSelectMovie={setSelectedMovie}
        onSaveWatchlist={handleSaveWatchlist}
      />

      <SurpriseModal
        open={surpriseOpen}
        onClose={() => setSurpriseOpen(false)}
        filters={appliedFilters}
        posterPool={[]}
        onOpenDetails={(m) => {
          setSurpriseOpen(false);
          setSelectedMovie(m);
        }}
        onWantToWatch={async (m) => {
          await handleSaveWatchlist(m, WatchlistType.WantToWatch);
          if (user) setSurpriseOpen(false);
        }}
      />

      <TmdbSettingsPanel
        open={tmdbOpen}
        onClose={() => setTmdbOpen(false)}
        onChanged={(s) => {
          setTmdbConnected(s.configured && s.valid !== false);
          setReloadToken((t) => t + 1);
          api.getVibes().then(setVibes);
          api.getGenres().then(setGenres);
        }}
      />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <ProfilePanel open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
};

export const App: React.FC = () => (
  <ToastProvider>
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  </ToastProvider>
);

export default App;
