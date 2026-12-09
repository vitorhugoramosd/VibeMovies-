import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices, Loader2, Plus, Volume2 } from 'lucide-react';
import { movieMeta, Rating, stripEmoji } from './ui';
import { Modal } from './Modal';
import { PosterImage } from './PosterImage';
import { api, DiscoverParams, isAbortError } from '../services/api';
import { FALLBACK_MOVIES } from '../services/fallbackData';
import { MovieCardDto, SurpriseResponseDto } from '../types/api';

interface SurpriseModalProps {
  open: boolean;
  onClose: () => void;
  filters: DiscoverParams;
  /** Posters used for the shuffle animation (current results). */
  posterPool: MovieCardDto[];
  onOpenDetails: (movie: MovieCardDto) => void;
  onWantToWatch: (movie: MovieCardDto) => Promise<void>;
}

const MAX_EXCLUDED = 15;
const SPIN_MS = 1100;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export const SurpriseModal: React.FC<SurpriseModalProps> = ({
  open,
  onClose,
  filters,
  posterPool,
  onOpenDetails,
  onWantToWatch
}) => {
  const [phase, setPhase] = useState<'spinning' | 'revealed' | 'error'>('spinning');
  const [pick, setPick] = useState<SurpriseResponseDto | null>(null);
  const [shuffleIndex, setShuffleIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recentIdsRef = useRef<number[]>([]);
  const controllerRef = useRef<AbortController | null>(null);
  const timersRef = useRef<number[]>([]);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const pool = posterPool.length >= 3 ? posterPool : FALLBACK_MOVIES;

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const spin = useCallback(async () => {
    controllerRef.current?.abort();
    clearTimers();
    const controller = new AbortController();
    controllerRef.current = controller;
    setPhase('spinning');
    setError(null);

    // Decelerating shuffle: each tick waits a bit longer than the previous one.
    const reduced = prefersReducedMotion();
    const duration = reduced ? 300 : SPIN_MS;
    if (!reduced) {
      let elapsed = 0;
      let delay = 60;
      while (elapsed + delay < duration) {
        elapsed += delay;
        timersRef.current.push(window.setTimeout(() => setShuffleIndex((i) => i + 1), elapsed));
        delay = Math.round(delay * 1.13);
      }
    }

    try {
      const [result] = await Promise.all([
        api.getSurprise(filtersRef.current, recentIdsRef.current, controller.signal),
        new Promise((resolve) => timersRef.current.push(window.setTimeout(resolve, duration)))
      ]);
      if (controller.signal.aborted) return;
      recentIdsRef.current = [result.movie.tmdbId, ...recentIdsRef.current.filter((id) => id !== result.movie.tmdbId)].slice(
        0,
        MAX_EXCLUDED
      );
      setPick(result);
      setPhase('revealed');
    } catch (err) {
      if (isAbortError(err)) return;
      setError(err instanceof Error ? err.message : 'Não foi possível sortear um filme.');
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    if (open) spin();
    return () => {
      controllerRef.current?.abort();
      clearTimers();
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
    };
  }, [open, spin]);

  const speak = () => {
    if (!pick) return;
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(pick.spokenText || pick.reason);
      utter.lang = 'pt-BR';
      synth.speak(utter);
    } catch {
      // ignore
    }
  };

  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const shuffleMovie = pool[shuffleIndex % pool.length];

  return (
    <Modal open={open} onClose={onClose} labelledBy="surprise-title" panelClassName="w-full max-w-lg p-5 sm:p-6">
      <div className="space-y-5">
        <h2 id="surprise-title" className="flex items-center gap-2 pr-10 label text-ink-100">
          <Dices className="w-4 h-4" aria-hidden="true" />
          Me surpreenda
        </h2>

        <div aria-live="polite" className="sr-only">
          {phase === 'spinning' ? 'Sorteando um filme…' : pick ? `Sorteado: ${pick.movie.title}. ${pick.reason}` : ''}
        </div>

        {phase === 'error' ? (
          <p role="alert" className="text-sm text-tangerine">
            {error}
          </p>
        ) : (
          <div className="flex flex-col min-[420px]:flex-row gap-5 items-center min-[420px]:items-start">
            <div className="relative w-36 sm:w-40 shrink-0 aspect-[2/3] rounded overflow-hidden ring-1 ring-white/15 bg-ink-700">
              {phase === 'spinning' ? (
                <PosterImage key={shuffleMovie.tmdbId} src={shuffleMovie.posterUrl} alt="" eager className="w-full h-full object-cover opacity-60" />
              ) : (
                pick && (
                  <div className="w-full h-full animate-fade-in">
                    <PosterImage
                      src={pick.movie.posterUrl}
                      alt={`Pôster de ${pick.movie.title}`}
                      fallbackTitle={pick.movie.title}
                      eager
                      className="w-full h-full object-cover"
                    />
                  </div>
                )
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2 text-center min-[420px]:text-left">
              {phase === 'spinning' || !pick ? (
                <>
                  <p className="text-sm text-ink-300">Escolhendo…</p>
                  <div className="h-6 w-3/4 rounded-sm skeleton mx-auto min-[420px]:mx-0" />
                  <div className="h-3 w-full rounded-sm skeleton" />
                  <div className="h-3 w-5/6 rounded-sm skeleton" />
                </>
              ) : (
                <div className="space-y-2 animate-fade-in">
                  <h3 className="font-serif text-2xl font-semibold text-white leading-tight">{pick.movie.title}</h3>
                  <p className="text-[13px] text-ink-200">
                    {movieMeta(pick.movie)}
                    {pick.movie.voteAverage > 0 && (
                      <>
                        {' · '}
                        <Rating value={pick.movie.voteAverage} />
                      </>
                    )}
                  </p>
                  {pick.movie.tagline && <p className="font-serif italic text-ink-100">{pick.movie.tagline}</p>}
                  <p className="text-sm text-ink-200 leading-relaxed">{stripEmoji(pick.reason)}</p>
                  {canSpeak && pick.spokenText && (
                    <button type="button" onClick={speak} className="inline-flex items-center gap-1.5 text-xs text-ink-300 hover:text-white">
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Ouvir
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-ink-600">
          <button type="button" onClick={spin} disabled={phase === 'spinning'} data-autofocus className="btn-secondary">
            Outro
          </button>
          <button
            type="button"
            disabled={!pick || phase !== 'revealed'}
            onClick={() => pick && onOpenDetails(pick.movie)}
            className="btn-secondary"
          >
            Detalhes
          </button>
          <button
            type="button"
            disabled={!pick || phase !== 'revealed' || saving}
            onClick={async () => {
              if (!pick) return;
              setSaving(true);
              try {
                await onWantToWatch(pick.movie);
              } finally {
                setSaving(false);
              }
            }}
            className="btn-primary"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
            Quero ver
          </button>
        </div>
      </div>
    </Modal>
  );
};
