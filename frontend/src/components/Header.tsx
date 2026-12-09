import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { ChevronDown, Dices, Search, X } from 'lucide-react';
import { AuthResponseDto } from '../types/api';

export type MainView = 'discover' | 'radar' | 'diary';

interface HeaderProps {
  activeView: MainView;
  onChangeView: (view: MainView) => void;
  user: AuthResponseDto | null;
  offline: boolean;
  tmdbConnected: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  onSurprise: () => void;
  onOpenTmdb: () => void;
  onOpenProfile: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  /** Mobile search row visibility (controlled so "/" can open it). */
  mobileSearchOpen: boolean;
  onMobileSearchOpenChange: (open: boolean) => void;
}

const NAV: { id: MainView; label: string }[] = [
  { id: 'discover', label: 'Filmes' },
  { id: 'diary', label: 'Diário' },
  { id: 'radar', label: 'Cinemas' }
];

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?'
  );
}

const SearchField = forwardRef<
  HTMLInputElement,
  { id: string; value: string; onChange: (v: string) => void; className?: string; autoFocus?: boolean }
>(function SearchField({ id, value, onChange, className = '', autoFocus }, ref) {
  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        Buscar filmes
      </label>
      <input
        id={id}
        ref={ref}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar filme ou diretor"
        aria-keyshortcuts="/"
        autoComplete="off"
        className="peer w-full rounded-full bg-ink-600 pl-3.5 pr-8 py-1.5 text-[13px] text-ink-50 placeholder-ink-400 focus:outline-none focus:bg-ink-50 focus:text-ink-900 transition-colors [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpar busca"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-ink-300 hover:text-ink-900"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      ) : (
        <Search
          className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-300 pointer-events-none peer-focus:text-ink-500"
          aria-hidden="true"
        />
      )}
    </div>
  );
});

/** Small dropdown menu: closes on outside click and Esc, returns focus to its trigger. */
const ProfileMenu: React.FC<{
  user: AuthResponseDto;
  tmdbConnected: boolean;
  onOpenProfile: () => void;
  onOpenTmdb: () => void;
  onLogout: () => void;
}> = ({ user, tmdbConnected, onOpenProfile, onOpenTmdb, onLogout }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const choose = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  const item = 'block w-full text-left px-3 py-2 text-[13px] text-ink-100 hover:bg-ink-600 hover:text-white';

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menu da conta de ${user.name}`}
        className="flex items-center gap-1.5 rounded py-1 pl-1 pr-1.5 text-ink-100 hover:text-white"
      >
        <span className="w-7 h-7 rounded-full bg-ink-600 text-[11px] font-semibold text-ink-50 flex items-center justify-center">
          {initials(user.name)}
        </span>
        <span className="hidden lg:inline label text-[11px] text-ink-100 max-w-[110px] truncate">
          {user.name.split(' ')[0]}
        </span>
        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1 w-56 py-1 rounded bg-ink-700 border border-ink-600 shadow-xl shadow-black/50 z-50"
        >
          <p className="px-3 pt-1.5 pb-2 text-xs text-ink-300 border-b border-ink-600 truncate">{user.email}</p>
          <button role="menuitem" type="button" className={item} onClick={choose(onOpenProfile)}>
            Perfil e streamings
          </button>
          <button role="menuitem" type="button" className={item} onClick={choose(onOpenTmdb)}>
            Conexão com o TMDB
            <span className={`ml-2 text-[11px] ${tmdbConnected ? 'text-go' : 'text-ink-400'}`}>
              {tmdbConnected ? 'conectado' : 'não conectado'}
            </span>
          </button>
          <button role="menuitem" type="button" className={`${item} border-t border-ink-600`} onClick={choose(onLogout)}>
            Sair
          </button>
        </div>
      )}
    </div>
  );
};

export const Header: React.FC<HeaderProps> = ({
    activeView,
    onChangeView,
    user,
    offline,
    tmdbConnected,
    search,
    onSearchChange,
    onSurprise,
    onOpenTmdb,
    onOpenProfile,
    onOpenLogin,
    onLogout,
    mobileSearchOpen,
  onMobileSearchOpenChange
}) => {
  const nav = (
    <nav aria-label="Seções" className="flex items-center gap-4 sm:gap-5">
      {NAV.map(({ id, label }) => {
        const active = activeView === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChangeView(id)}
            aria-current={active ? 'page' : undefined}
            className={`label text-[12px] py-1 transition-colors ${
              active ? 'text-white' : 'text-ink-200 hover:text-white'
            }`}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );

  return (
    <header className="relative z-40 bg-ink-900 border-b border-ink-700">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-14 sm:h-16 flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onChangeView('discover')}
            className="font-serif text-[22px] sm:text-[26px] font-semibold tracking-tight text-white leading-none shrink-0"
            aria-label="VibeMovies — página inicial"
          >
            VibeMovies
          </button>

          <div className="hidden md:block">{nav}</div>

          <div className="flex-1" />

          {offline && (
            <span className="hidden sm:inline text-[11px] text-ink-400" title="Servidor indisponível; usando o catálogo local">
              offline
            </span>
          )}

          <SearchField
            id="header-search"
            value={search}
            onChange={onSearchChange}
            className="hidden md:block w-56 lg:w-64"
          />

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onMobileSearchOpenChange(!mobileSearchOpen)}
              aria-label="Buscar"
              aria-expanded={mobileSearchOpen}
              className="md:hidden p-2 rounded text-ink-100 hover:text-white"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onSurprise}
              aria-keyshortcuts="s"
              title="Me surpreenda (S)"
              aria-label="Me surpreenda"
              className="p-2 rounded text-ink-100 hover:text-white"
            >
              <Dices className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            {user ? (
              <ProfileMenu
                user={user}
                tmdbConnected={tmdbConnected}
                onOpenProfile={onOpenProfile}
                onOpenTmdb={onOpenTmdb}
                onLogout={onLogout}
              />
            ) : (
              <>
                <button type="button" onClick={onOpenTmdb} className="hidden sm:inline label text-[11px] text-ink-200 hover:text-white px-1">
                  TMDB
                </button>
                <button type="button" onClick={onOpenLogin} className="label text-[12px] text-ink-50 hover:text-white px-1">
                  Entrar
                </button>
              </>
            )}
          </div>
        </div>

        <div className="md:hidden pb-2.5 -mt-1 space-y-2.5">
          {nav}
          {mobileSearchOpen && (
            <SearchField
              id="header-search-mobile"
              value={search}
              onChange={onSearchChange}
              autoFocus
            />
          )}
        </div>
      </div>
    </header>
  );
};
