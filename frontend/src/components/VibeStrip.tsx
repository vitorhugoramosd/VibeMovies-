import React from 'react';
import { Dices } from 'lucide-react';
import { VibeDefinition } from '../types/api';
import { stripEmoji } from './ui';

interface VibeStripProps {
  vibes: VibeDefinition[];
  selected: string[];
  onToggle: (id: string) => void;
  onSurprise: () => void;
}

/** Text-first list of moods: "Plot twist · Cyberpunk · Pós-apocalíptico · …" */
export const VibeStrip: React.FC<VibeStripProps> = ({ vibes, selected, onToggle, onSurprise }) => (
  <section aria-labelledby="vibes-label" className="py-4 border-y border-ink-700">
    <div className="flex flex-col sm:flex-row sm:items-baseline gap-x-4 gap-y-2">
      <h2 id="vibes-label" className="label text-[11px] text-ink-300 shrink-0">
        Explorar por vibe
      </h2>
      <ul className="flex flex-wrap items-baseline gap-x-1 gap-y-1.5 text-[15px] flex-1 min-w-0" role="list">
        {vibes.length === 0
          ? Array.from({ length: 6 }, (_, i) => (
              <li key={i} aria-hidden="true" className="h-4 w-24 rounded-sm skeleton mr-3" />
            ))
          : vibes.map((v, i) => {
              const active = selected.includes(v.id);
              return (
                <li key={v.id} className="flex items-baseline">
                  {i > 0 && (
                    <span aria-hidden="true" className="text-ink-500 mr-1">
                      ·
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggle(v.id)}
                    aria-pressed={active}
                    title={v.subtitle || v.description}
                    className={`rounded-sm transition-colors ${
                      active ? 'text-go font-semibold underline underline-offset-4 decoration-1' : 'text-ink-50 hover:text-white'
                    }`}
                  >
                    {stripEmoji(v.name)}
                  </button>
                </li>
              );
            })}
      </ul>
      <button
        type="button"
        onClick={onSurprise}
        aria-keyshortcuts="s"
        className="inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 text-sm text-ink-200 hover:text-white"
      >
        <Dices className="w-4 h-4" aria-hidden="true" />
        Me surpreenda
      </button>
    </div>
  </section>
);
