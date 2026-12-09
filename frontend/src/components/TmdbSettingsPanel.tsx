import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { api, ApiError } from '../services/api';
import { TmdbSettingsDto } from '../types/api';

interface TmdbSettingsPanelProps {
  open: boolean;
  onClose: () => void;
  /** Called after the key was saved or removed, with the new status. */
  onChanged: (status: TmdbSettingsDto) => void;
}

const SOURCE_TEXT: Record<string, string> = {
  stored: 'salva neste computador pelo VibeMovies',
  config: 'definida no arquivo de configuração do servidor',
  env: 'definida em variável de ambiente do servidor',
  header: 'salva neste navegador'
};

export const TmdbSettingsPanel: React.FC<TmdbSettingsPanelProps> = ({ open, onClose, onChanged }) => {
  const [status, setStatus] = useState<TmdbSettingsDto | null>(null);
  const [checking, setChecking] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setValue('');
    setFeedback(null);
    setChecking(true);
    api
      .getTmdbSettings(true)
      .then(setStatus)
      .catch(() => setStatus(null))
      .finally(() => setChecking(false));
  }, [open]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = value.trim();
    if (!key) {
      setFeedback({ tone: 'error', text: 'Cole a chave antes de salvar.' });
      return;
    }
    setBusy('save');
    setFeedback(null);
    try {
      const next = await api.saveTmdbKey(key);
      setStatus(next);
      setValue('');
      setFeedback({
        tone: 'ok',
        text: next.localOnly
          ? 'Chave salva neste navegador. O catálogo será recarregado.'
          : next.message || 'Chave válida. Conectado ao TMDB.'
      });
      onChanged(next);
    } catch (err) {
      const text =
        err instanceof ApiError && err.status === 400
          ? err.message || 'Essa chave não parece válida.'
          : err instanceof ApiError && err.status === 502
            ? err.message || 'O TMDB não respondeu. Tente de novo em instantes.'
            : err instanceof Error
              ? err.message
              : 'Não foi possível salvar a chave.';
      setFeedback({ tone: 'error', text });
    } finally {
      setBusy(null);
    }
  };

  const handleDisconnect = async () => {
    setBusy('delete');
    setFeedback(null);
    try {
      const next = await api.deleteTmdbKey();
      setStatus(next);
      setFeedback({ tone: 'ok', text: 'Desconectado. Voltando ao catálogo de demonstração.' });
      onChanged(next);
    } catch (err) {
      setFeedback({ tone: 'error', text: err instanceof Error ? err.message : 'Não foi possível desconectar.' });
    } finally {
      setBusy(null);
    }
  };

  const connected = Boolean(status?.configured);
  const removable = connected && (status?.source === 'stored' || status?.source === 'header');

  return (
    <Modal open={open} onClose={onClose} labelledBy="tmdb-title" panelClassName="w-full max-w-lg p-5 sm:p-7">
      <div className="space-y-5">
        <div className="pr-8">
          <h2 id="tmdb-title" className="font-serif text-2xl font-semibold text-white">
            Conectar ao TMDB
          </h2>
          <p className="mt-2 text-sm text-ink-200 leading-relaxed">
            O TMDB é uma base de filmes aberta e gratuita. Com uma chave de acesso, o VibeMovies passa a mostrar o
            catálogo completo — centenas de milhares de filmes — e onde assistir cada um no Brasil.
          </p>
        </div>

        <div className="text-sm border-y border-ink-600 py-3" aria-live="polite">
          {checking && !status ? (
            <span className="text-ink-300 inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> Verificando conexão…
            </span>
          ) : connected ? (
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-ink-100">
                <span className={status?.valid === false ? 'text-tangerine' : 'text-go'}>
                  {status?.valid === false ? 'Chave recusada pelo TMDB' : 'Conectado'}
                </span>
                {status?.keyHint && <span className="text-ink-300"> · chave {status.keyHint}</span>}
                {status?.source && SOURCE_TEXT[status.source] && (
                  <span className="block text-xs text-ink-400 mt-0.5">Chave {SOURCE_TEXT[status.source]}.</span>
                )}
              </p>
              {removable && (
                <button type="button" onClick={handleDisconnect} disabled={busy !== null} className="btn-ghost px-0 text-ink-300">
                  {busy === 'delete' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  Desconectar
                </button>
              )}
            </div>
          ) : (
            <p className="text-ink-300">Não conectado. Você está vendo o catálogo de demonstração.</p>
          )}
        </div>

        <ol className="space-y-1.5 text-sm text-ink-200 list-decimal pl-5 marker:text-ink-400">
          <li>Crie uma conta gratuita no TMDB (themoviedb.org).</li>
          <li>
            Abra{' '}
            <a
              href="https://www.themoviedb.org/settings/api"
              target="_blank"
              rel="noreferrer"
              className="link underline underline-offset-2 inline-flex items-center gap-0.5"
            >
              Configurações › API
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>{' '}
            e peça uma chave para uso pessoal.
          </li>
          <li>Copie a “Chave da API” (v3) e cole abaixo.</li>
        </ol>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="tmdb-key-input" className="text-xs text-ink-200 block mb-1">
              {connected ? 'Trocar chave' : 'Chave da API (v3)'}
            </label>
            <input
              id="tmdb-key-input"
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="ex.: 1a2b3c4d5e6f…"
              autoComplete="off"
              spellCheck={false}
              data-autofocus
              className="field font-mono text-[13px]"
            />
          </div>

          {feedback && (
            <p role={feedback.tone === 'error' ? 'alert' : 'status'} className={`text-sm ${feedback.tone === 'error' ? 'text-tangerine' : 'text-go'}`}>
              {feedback.text}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">
              Fechar
            </button>
            <button type="submit" disabled={busy !== null} className="btn-primary">
              {busy === 'save' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              Testar e salvar
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
