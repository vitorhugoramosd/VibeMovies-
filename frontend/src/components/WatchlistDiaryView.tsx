import React, { useMemo, useState } from 'react';
import { MessageSquareText, Pencil, Search, Trash2, X } from 'lucide-react';
import { AuthResponseDto, WatchlistItem, WatchlistStatsDto, WatchlistType } from '../types/api';
import { AuthForm } from './AuthForm';
import { PosterImage } from './PosterImage';
import { StateMessage } from './StateMessage';
import { StatsDashboard } from './StatsDashboard';
import { Stars } from './ui';

type DiarySort = 'date-desc' | 'date-asc' | 'rating-desc' | 'rating-asc' | 'title-asc';

const SORTS: { value: DiarySort; label: string }[] = [
  { value: 'date-desc', label: 'Mais recentes' },
  { value: 'date-asc', label: 'Mais antigos' },
  { value: 'rating-desc', label: 'Maior nota' },
  { value: 'rating-asc', label: 'Menor nota' },
  { value: 'title-asc', label: 'Título (A–Z)' }
];

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

interface WatchlistDiaryViewProps {
  user: AuthResponseDto | null;
  items: WatchlistItem[];
  stats: WatchlistStatsDto;
  loading: boolean;
  onUpdateItem: (id: string, type: WatchlistType, rating?: number, notes?: string) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onExport: (format: 'csv' | 'json') => Promise<void>;
  onOpenMovie: (tmdbId: number) => void;
}

function itemDate(i: WatchlistItem): number {
  const d = i.watchedAt || i.addedAt;
  return d ? new Date(d).getTime() : 0;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const CONTAINER = 'max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8';

export const WatchlistDiaryView: React.FC<WatchlistDiaryViewProps> = ({
  user,
  items,
  stats,
  loading,
  onUpdateItem,
  onDeleteItem,
  onExport,
  onOpenMovie
}) => {
  const [activeTab, setActiveTab] = useState<WatchlistType>(WatchlistType.Watched);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState<number>(0);
  const [editNotes, setEditNotes] = useState<string>('');
  const [sort, setSort] = useState<DiarySort>('date-desc');
  const [query, setQuery] = useState('');
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null);

  const watchedCount = items.filter((i) => i.listType === WatchlistType.Watched).length;
  const wantCount = items.filter((i) => i.listType === WatchlistType.WantToWatch).length;

  const visibleItems = useMemo(() => {
    const q = normalize(query.trim());
    const list = items.filter(
      (i) =>
        i.listType === activeTab &&
        (!q ||
          normalize(i.title).includes(q) ||
          normalize(i.originalTitle || '').includes(q) ||
          normalize(i.genresCsv || '').includes(q) ||
          normalize(i.personalNotes || '').includes(q))
    );
    const sorted = [...list];
    switch (sort) {
      case 'date-asc':
        sorted.sort((a, b) => itemDate(a) - itemDate(b));
        break;
      case 'rating-desc':
        sorted.sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0) || itemDate(b) - itemDate(a));
        break;
      case 'rating-asc':
        sorted.sort((a, b) => (a.personalRating ?? 0) - (b.personalRating ?? 0) || itemDate(b) - itemDate(a));
        break;
      case 'title-asc':
        sorted.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
        break;
      default:
        sorted.sort((a, b) => itemDate(b) - itemDate(a));
    }
    return sorted;
  }, [items, activeTab, query, sort]);

  /** Month groups for the diary table (only meaningful when sorted by date). */
  const groups = useMemo(() => {
    const byDate = sort === 'date-desc' || sort === 'date-asc';
    const out: { key: string; month: string; year: number; rows: WatchlistItem[] }[] = [];
    for (const item of visibleItems) {
      const d = new Date(itemDate(item));
      const key = byDate ? `${d.getFullYear()}-${d.getMonth()}` : 'all';
      const last = out[out.length - 1];
      if (last?.key === key) last.rows.push(item);
      else out.push({ key, month: MONTHS[d.getMonth()], year: d.getFullYear(), rows: [item] });
    }
    return { byDate, list: out };
  }, [visibleItems, sort]);

  if (!user) {
    return (
      <div className={CONTAINER}>
        <div className="max-w-sm mx-auto my-6 sm:my-10 p-6 rounded bg-ink-800 border border-ink-600">
          <AuthForm titleId="diary-auth-title" />
        </div>
      </div>
    );
  }

  const handleExport = async (format: 'csv' | 'json') => {
    setExporting(format);
    try {
      await onExport(format);
    } finally {
      setExporting(null);
    }
  };

  const startEdit = (item: WatchlistItem) => {
    setEditingId(item.id);
    setEditRating(item.personalRating || 0);
    setEditNotes(item.personalNotes || '');
  };

  const editor = (item: WatchlistItem) => (
    <div className="mt-2 space-y-2 max-w-md">
      <div className="flex items-center gap-2" role="group" aria-label="Sua nota">
        {[1, 2, 3, 4, 5].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setEditRating(st === editRating ? 0 : st)}
            aria-label={`${st} estrela${st > 1 ? 's' : ''}`}
            aria-pressed={st === editRating}
            className={`text-xl leading-none ${st <= editRating ? 'text-go' : 'text-ink-500 hover:text-ink-300'}`}
          >
            ★
          </button>
        ))}
      </div>
      <label htmlFor={`notes-${item.id}`} className="sr-only">
        Anotação
      </label>
      <textarea
        id={`notes-${item.id}`}
        rows={2}
        value={editNotes}
        onChange={(e) => setEditNotes(e.target.value)}
        placeholder="Anotação"
        className="field text-[13px] py-1.5"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={async () => {
            await onUpdateItem(item.id, WatchlistType.Watched, editRating || undefined, editNotes.trim() || undefined);
            setEditingId(null);
          }}
          className="btn-primary py-1"
        >
          Salvar
        </button>
        <button type="button" onClick={() => setEditingId(null)} className="btn-ghost py-1">
          Cancelar
        </button>
      </div>
    </div>
  );

  const tab = (type: WatchlistType, label: string, count: number) => {
    const active = activeTab === type;
    return (
      <button
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => {
          setActiveTab(type);
          setEditingId(null);
        }}
        className={`label text-[12px] pb-2 -mb-px border-b-2 transition-colors ${
          active ? 'text-white border-go' : 'text-ink-300 border-transparent hover:text-white'
        }`}
      >
        {label} <span className="text-ink-400 font-normal">{count}</span>
      </button>
    );
  };

  return (
    <div className={`${CONTAINER} space-y-10`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-white leading-tight">Diário</h1>
          <p className="text-sm text-ink-300 truncate">de {user.name}</p>
        </div>
        <p className="text-[13px] text-ink-300">
          Exportar:{' '}
          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={exporting !== null || items.length === 0}
            className="link disabled:opacity-50"
          >
            {exporting === 'csv' ? 'gerando…' : 'CSV'}
          </button>
          {' · '}
          <button
            type="button"
            onClick={() => handleExport('json')}
            disabled={exporting !== null || items.length === 0}
            className="link disabled:opacity-50"
          >
            {exporting === 'json' ? 'gerando…' : 'JSON'}
          </button>
        </p>
      </div>

      {loading && items.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6" aria-hidden="true">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-12 rounded-sm skeleton" />
          ))}
        </div>
      ) : (
        <StatsDashboard stats={stats} />
      )}

      <div>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-ink-600">
          <div role="tablist" aria-label="Listas" className="flex gap-6">
            {tab(WatchlistType.Watched, 'Já vi', watchedCount)}
            {tab(WatchlistType.WantToWatch, 'Quero ver', wantCount)}
          </div>
          <div className="flex gap-2 pb-2">
            <div className="relative flex-1 sm:w-52">
              <label htmlFor="diary-search" className="sr-only">
                Buscar no diário
              </label>
              <input
                id="diary-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtrar"
                className="w-full rounded-sm bg-ink-700 pl-7 pr-7 py-1 text-[13px] text-ink-50 placeholder-ink-400 focus:outline-none focus:bg-ink-600 [&::-webkit-search-cancel-button]:hidden"
              />
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-400" aria-hidden="true" />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpar filtro"
                  className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-ink-300 hover:text-white"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
            <label htmlFor="diary-sort" className="sr-only">
              Ordenar
            </label>
            <select
              id="diary-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as DiarySort)}
              className="rounded-sm bg-ink-700 px-2 py-1 text-[13px] text-ink-100 focus:outline-none"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleItems.length === 0 ? (
          query ? (
            <StateMessage title="Nada encontrado" description={<>Nenhum filme combina com &ldquo;{query}&rdquo;.</>} actionLabel="Limpar filtro" onAction={() => setQuery('')} />
          ) : activeTab === WatchlistType.Watched ? (
            <StateMessage title="Seu diário está vazio" description="Marque um filme como visto para ele aparecer aqui." />
          ) : (
            <StateMessage title="Sua lista está vazia" description="Use “Quero ver” nos filmes que chamarem sua atenção." />
          )
        ) : activeTab === WatchlistType.Watched ? (
          <table className="w-full text-left border-collapse">
            <caption className="sr-only">Filmes vistos</caption>
            <thead>
              <tr className="label text-[10px] text-ink-400 border-b border-ink-700">
                <th scope="col" className="hidden sm:table-cell py-2 w-20 font-semibold">
                  Mês
                </th>
                <th scope="col" className="py-2 w-10 sm:w-12 font-semibold text-center">
                  Dia
                </th>
                <th scope="col" className="py-2 font-semibold" colSpan={2}>
                  Filme
                </th>
                <th scope="col" className="hidden sm:table-cell py-2 w-28 font-semibold">
                  Nota
                </th>
                <th scope="col" className="hidden sm:table-cell py-2 w-10 font-semibold">
                  <span className="sr-only">Anotação</span>
                </th>
                <th scope="col" className="py-2 w-16 font-semibold">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {groups.list.map((group) =>
                group.rows.map((item, idx) => {
                  const d = new Date(itemDate(item));
                  const editing = editingId === item.id;
                  return (
                    <tr key={item.id} className={`align-top ${idx === 0 ? 'border-t border-ink-600' : 'border-t border-ink-700/70'}`}>
                      {idx === 0 && (
                        <td rowSpan={group.rows.length} className="hidden sm:table-cell py-3 pr-2">
                          {groups.byDate && (
                            <div className="w-14 rounded-sm bg-ink-700 text-center py-1">
                              <div className="label text-[11px] text-ink-50">{group.month}</div>
                              <div className="text-[11px] text-ink-300">{group.year}</div>
                            </div>
                          )}
                        </td>
                      )}
                      <td className="py-3 text-center">
                        <span className="font-serif text-xl sm:text-2xl text-ink-100 tabular-nums leading-none">{d.getDate()}</span>
                        {!groups.byDate && <span className="block text-[10px] text-ink-400 uppercase">{MONTHS[d.getMonth()]}</span>}
                      </td>
                      <td className="py-2 w-12 pr-2 sm:pr-3">
                        <button type="button" onClick={() => onOpenMovie(item.tmdbMovieId)} aria-label={`Abrir ${item.title}`} tabIndex={-1}>
                          <PosterImage
                            src={item.posterPath}
                            alt=""
                            fallbackTitle={item.title}
                            className="w-9 sm:w-10 aspect-[2/3] object-cover rounded-sm ring-1 ring-white/10"
                          />
                        </button>
                      </td>
                      <td className="py-3 min-w-0">
                        <button type="button" onClick={() => onOpenMovie(item.tmdbMovieId)} className="text-left">
                          <span className="font-serif text-[17px] font-semibold text-white hover:text-azure leading-snug">{item.title}</span>{' '}
                          <span className="text-[13px] text-ink-300">{item.releaseYear}</span>
                        </button>
                        <div className="sm:hidden mt-0.5 text-sm">
                          {item.personalRating ? <Stars value={item.personalRating} /> : null}
                        </div>
                        {item.personalNotes && !editing && (
                          <p className="mt-1 text-[13px] text-ink-300 line-clamp-2 sm:hidden">{item.personalNotes}</p>
                        )}
                        {editing && editor(item)}
                      </td>
                      <td className="hidden sm:table-cell py-3 text-[15px]">
                        {item.personalRating ? <Stars value={item.personalRating} /> : <span className="text-ink-500 text-xs">—</span>}
                      </td>
                      <td className="hidden sm:table-cell py-3">
                        {item.personalNotes && (
                          <span title={item.personalNotes} className="text-ink-300">
                            <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                            <span className="sr-only">Anotação: {item.personalNotes}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3">
                        <div className="flex justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => (editing ? setEditingId(null) : startEdit(item))}
                            aria-label={`Editar nota de ${item.title}`}
                            title="Editar"
                            className="p-1.5 rounded-sm text-ink-400 hover:text-white"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            aria-label={`Remover ${item.title} do diário`}
                            title="Remover"
                            className="p-1.5 rounded-sm text-ink-400 hover:text-tangerine"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <ul className="pt-5 grid grid-cols-3 min-[480px]:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-x-2 sm:gap-x-3 gap-y-5">
            {visibleItems.map((item) => (
              <li key={item.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onOpenMovie(item.tmdbMovieId)}
                  aria-label={`${item.title}${item.releaseYear ? ` (${item.releaseYear})` : ''}`}
                  className="block w-full aspect-[2/3] rounded overflow-hidden bg-ink-700 relative after:absolute after:inset-0 after:rounded after:ring-1 after:ring-inset after:ring-white/[0.12] hover:after:ring-2 hover:after:ring-go"
                >
                  <PosterImage src={item.posterPath} alt="" fallbackTitle={item.title} className="w-full h-full object-cover" />
                </button>
                <p className="mt-1.5 text-[12px] text-ink-100 leading-tight line-clamp-1">{item.title}</p>
                <div className="flex gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onUpdateItem(item.id, WatchlistType.Watched, undefined, undefined)}
                    className="text-ink-300 hover:text-go"
                    aria-label={`Marcar ${item.title} como visto`}
                  >
                    Vi
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    className="text-ink-300 hover:text-tangerine"
                    aria-label={`Remover ${item.title} da lista`}
                  >
                    Remover
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
