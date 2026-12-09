import { RefreshCw } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, isAbortError } from '../services/api';
import { CinemaRadarResponseDto, CinemaSessionDto, MovieCardDto } from '../types/api';
import { DEFAULT_CITIES } from '../lib/constants';
import { PosterImage } from './PosterImage';
import { formatRuntime, Rating } from './ui';
import { StateMessage } from './StateMessage';

interface CinemaRadarViewProps {
  defaultCity?: string;
  onSelectMovie: (movie: MovieCardDto) => void;
}

type AudioFilter = 'all' | 'Dublado' | 'Legendado';

/** Groups free-form room descriptions ("IMAX 2D", "Sala 4 • 2D", "VIP / 2D") into filterable types. */
function roomCategory(roomType: string): string {
  const r = roomType.toUpperCase();
  if (r.includes('IMAX')) return 'IMAX';
  if (r.includes('XD') || r.includes('MACRO') || r.includes('PRIME')) return 'XD / Premium';
  if (r.includes('VIP')) return 'VIP';
  if (r.includes('4D') || r.includes('D-BOX')) return '4D';
  if (r.includes('3D')) return '3D';
  return '2D Padrão';
}

function audioCategory(audio: string): 'Dublado' | 'Legendado' {
  return /leg/i.test(audio) ? 'Legendado' : 'Dublado';
}

function minutesOfDay(time: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export const CinemaRadarView: React.FC<CinemaRadarViewProps> = ({ defaultCity = 'Joinville/SC', onSelectMovie }) => {
  const [cities, setCities] = useState<string[]>(DEFAULT_CITIES);
  const [selectedCity, setSelectedCity] = useState(defaultCity);
  const [customCityInput, setCustomCityInput] = useState('');
  const [radarData, setRadarData] = useState<CinemaRadarResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audio, setAudio] = useState<AudioFilter>('all');
  const [rooms, setRooms] = useState<string[]>([]);
  const [showPast, setShowPast] = useState(false);
  const [clock, setClock] = useState(nowMinutes);
  const controllerRef = useRef<AbortController | null>(null);

  const loadRadar = useCallback(async (cityToLoad: string) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCinemaRadar(cityToLoad, controller.signal);
      if (!controller.signal.aborted) setRadarData(data);
    } catch (err) {
      if (!isAbortError(err)) setError(err instanceof Error ? err.message : 'Falha ao carregar o radar.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    api.getCinemaCities().then((list) => list.length && setCities(list));
  }, []);

  useEffect(() => {
    setSelectedCity(defaultCity);
    loadRadar(defaultCity);
  }, [defaultCity, loadRadar]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  // Keep "past session" detection fresh while the tab stays open.
  useEffect(() => {
    const t = window.setInterval(() => setClock(nowMinutes()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const handleCitySelect = (city: string) => {
    setSelectedCity(city);
    loadRadar(city);
  };

  const handleCustomCitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const city = customCityInput.trim();
    if (!city) return;
    setSelectedCity(city);
    loadRadar(city);
    setCustomCityInput('');
  };

  const availableRooms = useMemo(() => {
    const set = new Set<string>();
    radarData?.moviesInTheaters.forEach((e) =>
      e.venues.forEach((v) => v.sessions.forEach((s) => set.add(roomCategory(s.roomType))))
    );
    return [...set].sort();
  }, [radarData]);

  const isPast = useCallback(
    (s: CinemaSessionDto) => {
      const m = minutesOfDay(s.time);
      return m !== null && m < clock;
    },
    [clock]
  );

  const matchesFilters = useCallback(
    (s: CinemaSessionDto) =>
      (audio === 'all' || audioCategory(s.audioType) === audio) &&
      (rooms.length === 0 || rooms.includes(roomCategory(s.roomType))),
    [audio, rooms]
  );

  const filteredMovies = useMemo(() => {
    if (!radarData) return [];
    return radarData.moviesInTheaters
      .map((entry) => {
        const venues = entry.venues
          .map((v) => {
            const sessions = v.sessions
              .filter(matchesFilters)
              .filter((s) => showPast || !isPast(s))
              .sort((a, b) => (minutesOfDay(a.time) ?? 0) - (minutesOfDay(b.time) ?? 0));
            return { ...v, sessions };
          })
          .filter((v) => v.sessions.length > 0);
        const upcoming = venues
          .flatMap((v) => v.sessions)
          .filter((s) => !isPast(s))
          .map((s) => minutesOfDay(s.time) ?? Infinity);
        return { ...entry, venues, nextSession: upcoming.length ? Math.min(...upcoming) : null };
      })
      .filter((e) => e.venues.length > 0);
  }, [radarData, matchesFilters, isPast, showPast]);

  const hiddenPastCount = useMemo(() => {
    if (!radarData || showPast) return 0;
    return radarData.moviesInTheaters.reduce(
      (acc, e) => acc + e.venues.reduce((a, v) => a + v.sessions.filter((s) => matchesFilters(s) && isPast(s)).length, 0),
      0
    );
  }, [radarData, matchesFilters, isPast, showPast]);

  const filtersActive = audio !== 'all' || rooms.length > 0;
  const todayLabel = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });

  const toggle = (active: boolean) =>
    `text-[13px] transition-colors ${active ? 'text-white font-semibold underline underline-offset-4 decoration-go' : 'text-ink-300 hover:text-white'}`;
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const cityOptions = cities.some((c) => c.toLowerCase() === selectedCity.toLowerCase()) ? cities : [selectedCity, ...cities];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-ink-600 pb-4">
        <div className="min-w-0">
          <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-white leading-tight">Cinemas</h1>
          <p className="text-sm text-ink-300 first-letter:uppercase">
            {todayLabel}
            {radarData ? ` · ${radarData.city}${radarData.state ? `/${radarData.state}` : ''}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="radar-city-select" className="sr-only">
            Cidade
          </label>
          <select
            id="radar-city-select"
            value={selectedCity}
            onChange={(e) => handleCitySelect(e.target.value)}
            className="rounded-sm bg-ink-700 px-2 py-1.5 text-[13px] text-ink-50 focus:outline-none"
          >
            {cityOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <form onSubmit={handleCustomCitySubmit} className="flex gap-1">
            <label htmlFor="radar-city" className="sr-only">
              Outra cidade
            </label>
            <input
              id="radar-city"
              type="text"
              value={customCityInput}
              onChange={(e) => setCustomCityInput(e.target.value)}
              placeholder="Outra cidade (Blumenau/SC)"
              className="w-48 min-w-0 rounded-sm bg-ink-700 px-2 py-1.5 text-[13px] text-ink-50 placeholder-ink-400 focus:outline-none focus:bg-ink-600"
            />
            <button type="submit" className="btn-secondary py-1.5">
              Ir
            </button>
          </form>
          <button
            type="button"
            onClick={() => loadRadar(selectedCity)}
            aria-label="Atualizar horários"
            title="Atualizar"
            className="p-1.5 text-ink-300 hover:text-white"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {radarData?.isSimulatedSchedule && (
        <p role="note" className="text-[13px] text-ink-400">
          Horários ilustrativos — confira no site do cinema antes de sair de casa.
        </p>
      )}

      {radarData && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-3" role="group" aria-label="Áudio">
            <span className="label text-[10px] text-ink-400">Áudio</span>
            {(['all', 'Dublado', 'Legendado'] as AudioFilter[]).map((a) => (
              <button key={a} type="button" onClick={() => setAudio(a)} aria-pressed={audio === a} className={toggle(audio === a)}>
                {a === 'all' ? 'Todos' : a}
              </button>
            ))}
          </div>
          {availableRooms.length > 1 && (
            <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Tipo de sala">
              <span className="label text-[10px] text-ink-400">Sala</span>
              <button type="button" onClick={() => setRooms([])} aria-pressed={rooms.length === 0} className={toggle(rooms.length === 0)}>
                Todas
              </button>
              {availableRooms.map((r) => {
                const active = rooms.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRooms((prev) => (active ? prev.filter((x) => x !== r) : [...prev, r]))}
                    className={toggle(active)}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          )}
          <label className="inline-flex items-center gap-1.5 text-[13px] text-ink-300 cursor-pointer">
            <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} className="w-3.5 h-3.5 accent-[#00c030]" />
            Sessões que já começaram
            {hiddenPastCount > 0 && <span className="text-ink-500">({hiddenPastCount})</span>}
          </label>
        </div>
      )}

      {loading && !radarData ? (
        <div className="space-y-4" aria-busy="true" aria-label="Carregando programação">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-40 rounded-sm skeleton" />
          ))}
        </div>
      ) : error && !radarData ? (
        <StateMessage
          tone="error"
          title="Não foi possível carregar a programação"
          description={error}
          actionLabel="Tentar de novo"
          onAction={() => loadRadar(selectedCity)}
        />
      ) : filteredMovies.length === 0 ? (
        <StateMessage
          title={filtersActive ? 'Nenhuma sessão com esses filtros' : 'Sem mais sessões hoje'}
          description={filtersActive ? 'Tente outro áudio ou tipo de sala.' : 'As sessões de hoje já começaram.'}
          actionLabel={filtersActive ? 'Limpar filtros' : 'Mostrar todas'}
          onAction={() => {
            if (filtersActive) {
              setAudio('all');
              setRooms([]);
            } else setShowPast(true);
          }}
        />
      ) : (
        <ul className={`divide-y divide-ink-700 transition-opacity ${loading ? 'opacity-50' : ''}`}>
          {filteredMovies.map((entry) => {
            const m = entry.movie;
            return (
              <li key={m.tmdbId} className="py-6 first:pt-2 flex gap-4 sm:gap-6">
                <button
                  type="button"
                  onClick={() => onSelectMovie(m)}
                  aria-label={`Ver detalhes de ${m.title}`}
                  tabIndex={-1}
                  className="shrink-0 self-start"
                >
                  <PosterImage
                    src={m.posterUrl}
                    alt=""
                    fallbackTitle={m.title}
                    className="w-20 sm:w-28 aspect-[2/3] object-cover rounded ring-1 ring-white/10 hover:ring-2 hover:ring-go"
                  />
                </button>
                <div className="flex-1 min-w-0 space-y-4">
                  <div>
                    <h2>
                      <button type="button" onClick={() => onSelectMovie(m)} className="text-left">
                        <span className="font-serif text-[20px] sm:text-[22px] font-semibold text-white hover:text-azure leading-tight">
                          {m.title}
                        </span>{' '}
                        {m.releaseYear && <span className="text-sm text-ink-300">{m.releaseYear}</span>}
                      </button>
                    </h2>
                    <p className="mt-1 text-[13px] text-ink-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                      {entry.ageRating && (
                        <span className="px-1 border border-ink-500 rounded-sm text-[11px] text-ink-100 leading-4">
                          {entry.ageRating.replace(/\s*anos/i, '')}
                        </span>
                      )}
                      {[formatRuntime(m.runtimeMinutes), m.director].filter(Boolean).join(' · ')}
                      {m.voteAverage > 0 && (
                        <>
                          {(m.runtimeMinutes || m.director) && <span aria-hidden="true">·</span>}
                          <Rating value={m.voteAverage} />
                        </>
                      )}
                      {entry.nextSession !== null && (
                        <span className="text-go">· próxima às {fmt(entry.nextSession)}</span>
                      )}
                    </p>
                  </div>

                  <div className="space-y-3">
                    {entry.venues.map((venue) => (
                      <div key={`${venue.cinemaChain}-${venue.cinemaName}`} className="min-w-0">
                        <p className="text-sm text-ink-50">
                          {venue.cinemaName}
                          <span className="text-xs text-ink-400"> — {venue.address}</span>
                        </p>
                        <ul className="mt-1.5 flex flex-wrap gap-1.5">
                          {venue.sessions.map((s) => {
                            const past = isPast(s);
                            const isNext = !past && minutesOfDay(s.time) === entry.nextSession;
                            const leg = audioCategory(s.audioType) === 'Legendado';
                            return (
                              <li key={`${s.time}-${s.roomType}-${s.audioType}`}>
                                <a
                                  href={s.ticketUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={`${s.roomType} · ${s.audioType}`}
                                  aria-label={`${s.time}, ${s.audioType}, ${s.roomType}${past ? ', já começou' : ''} — comprar ingresso`}
                                  className={`inline-flex items-baseline gap-1 px-2 py-0.5 rounded-sm border text-[13px] tabular-nums transition-colors ${
                                    past
                                      ? 'border-ink-700 text-ink-500 line-through'
                                      : isNext
                                        ? 'border-go text-white hover:bg-go/10'
                                        : 'border-ink-500 text-ink-50 hover:border-ink-300'
                                  }`}
                                >
                                  {s.time}
                                  <span className="text-[10px] text-ink-300 no-underline">
                                    {leg ? 'LEG' : 'DUB'}
                                    {/imax|3d|xd|vip|4d/i.test(s.roomType) ? ` ${roomCategory(s.roomType).split(' ')[0]}` : ''}
                                  </span>
                                </a>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
