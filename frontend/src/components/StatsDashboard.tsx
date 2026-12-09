import React from 'react';
import { WatchlistStatsDto } from '../types/api';

interface StatsDashboardProps {
  stats: WatchlistStatsDto;
}

const Figure: React.FC<{ value: React.ReactNode; label: string }> = ({ value, label }) => (
  <div className="min-w-0">
    <dd className="font-serif text-[26px] sm:text-[30px] leading-none text-white tabular-nums truncate">{value}</dd>
    <dt className="mt-1 label text-[10px] text-ink-300">{label}</dt>
  </div>
);

const Block: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="min-w-0">
    <h3 className="label text-[11px] text-ink-300 border-b border-ink-600 pb-1.5 mb-3">{title}</h3>
    {children}
  </section>
);

const Empty: React.FC = () => <p className="text-xs text-ink-400 py-3">Registre alguns filmes para ver isto.</p>;

/** Plain numbers + thin bar charts. */
export const StatsDashboard: React.FC<StatsDashboardProps> = ({ stats }) => {
  const genres = (stats.genreBreakdown ?? []).slice(0, 6);
  const maxGenre = Math.max(1, ...genres.map((g) => g.count));

  const ratings = [5, 4, 3, 2, 1].map((star) => ({ star, count: Number(stats.ratingDistribution?.[String(star)] ?? 0) }));
  const maxRating = Math.max(1, ...ratings.map((r) => r.count));
  const totalRated = ratings.reduce((a, r) => a + r.count, 0);

  const months = stats.watchedPerMonth ?? [];
  const maxMonth = Math.max(1, ...months.map((m) => m.count));
  const hours = stats.totalHoursWatched ?? (stats.totalMinutesWatched || 0) / 60;

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5">
        <Figure value={stats.totalWatched} label="Filmes vistos" />
        <Figure value={hours.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} label="Horas de filme" />
        <Figure
          value={stats.averagePersonalRating ? stats.averagePersonalRating.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—'}
          label="Nota média"
        />
        <Figure value={stats.totalWantToWatch} label="Na lista Quero ver" />
      </dl>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Block title="Filmes por mês">
          {months.every((m) => m.count === 0) ? (
            <Empty />
          ) : (
            <figure>
              <div
                className="flex items-end gap-1 h-20"
                role="img"
                aria-label={`Filmes por mês: ${months.map((m) => `${m.name} ${m.count}`).join(', ')}`}
              >
                {months.map((m, i) => (
                  <div key={`${m.name}-${i}`} className="flex-1 h-full flex items-end" title={`${m.name}: ${m.count}`}>
                    <div
                      className={`w-full ${m.count ? 'bg-ink-300' : 'bg-ink-700'} ${i === months.length - 1 && m.count ? '!bg-go' : ''}`}
                      style={{ height: m.count ? `${Math.max(6, (m.count / maxMonth) * 100)}%` : '2px' }}
                    />
                  </div>
                ))}
              </div>
              <figcaption className="mt-1.5 flex justify-between text-[10px] text-ink-400" aria-hidden="true">
                <span>{months[0]?.name}</span>
                <span>{months[months.length - 1]?.name}</span>
              </figcaption>
            </figure>
          )}
        </Block>

        <Block title="Suas notas">
          {totalRated === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-1.5">
              {ratings.map((r) => (
                <li key={r.star} className="flex items-center gap-2 text-xs">
                  <span className="w-12 shrink-0 text-go tracking-tight" aria-label={`${r.star} estrelas`}>
                    {'★'.repeat(r.star)}
                  </span>
                  <span className="flex-1 h-[3px] bg-ink-700" aria-hidden="true">
                    <span className="block h-full bg-ink-300" style={{ width: `${(r.count / maxRating) * 100}%` }} />
                  </span>
                  <span className="w-5 text-right text-ink-300 tabular-nums">{r.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block title="Gêneros">
          {genres.length === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-2">
              {genres.map((g) => (
                <li key={g.name} className="text-xs">
                  <div className="flex justify-between gap-2 mb-1">
                    <span className="text-ink-100 truncate">{g.name}</span>
                    <span className="text-ink-300 tabular-nums">{g.count}</span>
                  </div>
                  <span className="block h-[3px] bg-ink-700" aria-hidden="true">
                    <span className="block h-full bg-ink-300" style={{ width: `${(g.count / maxGenre) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </div>
    </div>
  );
};
