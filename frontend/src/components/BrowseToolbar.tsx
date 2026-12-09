import React from 'react';
import { ChevronDown } from 'lucide-react';
import { DiscoverFilters, GenreDto, SortOption } from '../types/api';
import { DECADE_OPTIONS, FILTER_PROVIDERS, MIN_RATING_OPTIONS, RUNTIME_OPTIONS, SORT_OPTIONS } from '../lib/constants';

interface BrowseToolbarProps {
  filters: DiscoverFilters;
  genres: GenreDto[];
  isLoggedIn: boolean;
  myProviders: string[];
  onChange: (patch: Partial<DiscoverFilters>) => void;
  onOpenProfile: () => void;
}

interface ToolSelectProps {
  id: string;
  label: string;
  value: string;
  active: boolean;
  onChange: (value: string) => void;
  options: { value: string; text: string }[];
}

/** Compact text trigger ("GÊNERO ▾") with a transparent native select on top (keyboard + screen readers). */
const ToolSelect: React.FC<ToolSelectProps> = ({ id, label, value, active, onChange, options }) => {
  const current = options.find((o) => o.value === value)?.text ?? label;
  return (
    <div
      className={`relative inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-[11px] font-semibold uppercase tracking-label transition-colors focus-within:border-azure ${
        active ? 'border-ink-400 text-white' : 'border-ink-600 text-ink-200 hover:text-white hover:border-ink-500'
      }`}
    >
      <span aria-hidden="true" className="max-w-[12rem] truncate">
        {current}
      </span>
      <ChevronDown className="w-3 h-3 text-ink-300" aria-hidden="true" />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-ink-800 text-ink-50">
            {o.text}
          </option>
        ))}
      </select>
    </div>
  );
};

/** "Navegar por  ANO ▾  GÊNERO ▾  DURAÇÃO ▾ …" */
export const BrowseToolbar: React.FC<BrowseToolbarProps> = ({
  filters,
  genres,
  isLoggedIn,
  myProviders,
  onChange,
  onOpenProfile
}) => {
  const opt = (value: string | number | null, text: string) => ({ value: value === null ? '' : String(value), text });

  return (
    <div role="group" aria-label="Navegar por" className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <span className="label text-[11px] text-ink-300 mr-1">Navegar por</span>

      <ToolSelect
        id="filter-decade"
        label="Década"
        value={filters.decade ? String(filters.decade) : ''}
        active={filters.decade !== null}
        onChange={(v) => onChange({ decade: v ? Number(v) : null })}
        options={[...DECADE_OPTIONS.map((o) => opt(o.value, o.value ? o.label : 'Ano'))]}
      />

      <ToolSelect
        id="filter-genre"
        label="Gênero"
        value={filters.genres[0] ? String(filters.genres[0]) : ''}
        active={filters.genres.length > 0}
        onChange={(v) => onChange({ genres: v ? [Number(v)] : [] })}
        options={[opt(null, 'Gênero'), ...genres.map((g) => opt(g.id, g.name))]}
      />

      <ToolSelect
        id="filter-runtime"
        label="Duração máxima"
        value={filters.maxRuntime ? String(filters.maxRuntime) : ''}
        active={filters.maxRuntime !== null}
        onChange={(v) => onChange({ maxRuntime: v ? Number(v) : null })}
        options={[...RUNTIME_OPTIONS.map((o) => opt(o.value, o.value ? o.label : 'Duração'))]}
      />

      <ToolSelect
        id="filter-rating"
        label="Nota mínima"
        value={filters.minRating ? String(filters.minRating) : ''}
        active={filters.minRating !== null}
        onChange={(v) => onChange({ minRating: v ? Number(v) : null })}
        options={[...MIN_RATING_OPTIONS.map((o) => opt(o.value, o.value ? o.label : 'Nota'))]}
      />

      <ToolSelect
        id="filter-provider"
        label="Streaming"
        value={filters.providers[0] ?? ''}
        active={filters.providers.length > 0}
        onChange={(v) => onChange({ providers: v ? [v] : [] })}
        options={[opt(null, 'Streaming'), ...FILTER_PROVIDERS.map((p) => opt(p, p))]}
      />

      <ToolSelect
        id="filter-sort"
        label="Ordenar por"
        value={filters.sortBy}
        active={filters.sortBy !== 'popularity.desc'}
        onChange={(v) => onChange({ sortBy: v as SortOption })}
        options={[...SORT_OPTIONS.map((o) => opt(o.value, `Ordem: ${o.label}`))]}
      />

      {isLoggedIn &&
        (myProviders.length > 0 ? (
          <label className="inline-flex items-center gap-1.5 text-[13px] text-ink-200 hover:text-white cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={filters.onlyMyProviders}
              onChange={(e) => onChange({ onlyMyProviders: e.target.checked })}
              className="w-3.5 h-3.5 accent-[#00c030]"
            />
            Só nos meus streamings
          </label>
        ) : (
          <button type="button" onClick={onOpenProfile} className="text-[13px] text-ink-300 hover:text-white ml-1">
            Escolher meus streamings
          </button>
        ))}
    </div>
  );
};
