import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { DEFAULT_CITIES, PROFILE_PROVIDERS } from '../lib/constants';

interface ProfilePanelProps {
  open: boolean;
  onClose: () => void;
}

export const ProfilePanel: React.FC<ProfilePanelProps> = ({ open, onClose }) => {
  const { user, updateProfile, logout } = useAuth();
  const toast = useToast();
  const [name, setName] = useState('');
  const [city, setCity] = useState('Joinville/SC');
  const [providers, setProviders] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>(DEFAULT_CITIES);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setName(user.name);
    setCity(user.defaultCity || 'Joinville/SC');
    setProviders(user.myProviders ?? []);
    setError(null);
    api.getCinemaCities().then((list) => setCities(list.length ? list : DEFAULT_CITIES));
  }, [open, user]);

  if (!user) return null;

  const cityOptions = cities.some((c) => c.toLowerCase() === city.toLowerCase()) ? cities : [city, ...cities];

  const toggleProvider = (p: string) =>
    setProviders((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Informe seu nome.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateProfile({
        name: name.trim(),
        defaultCity: city,
        preferredRegion: user.preferredRegion || 'BR',
        myProviders: providers
      });
      toast('Perfil salvo.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="profile-title" panelClassName="w-full max-w-lg p-6 sm:p-7">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="pr-10 min-w-0">
          <h2 id="profile-title" className="font-serif text-2xl font-semibold text-white">
            Perfil
          </h2>
          <p className="text-sm text-ink-300 truncate">{user.email}</p>
        </div>

        {error && (
          <div role="alert" className="text-sm text-tangerine">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-name" className="text-xs text-ink-200 block mb-1">
              Nome
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              data-autofocus
              className="field"
            />
          </div>
          <div>
            <label htmlFor="profile-city" className="text-xs text-ink-200 block mb-1">
              Cidade (aba Cinemas)
            </label>
            <select
              id="profile-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="field"
            >
              {cityOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset>
          <legend className="label text-[11px] mb-2">Meus streamings</legend>
          <div className="flex flex-wrap gap-2">
            {PROFILE_PROVIDERS.map((p) => {
              const active = providers.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => toggleProvider(p)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-[13px] border transition-colors ${
                    active ? 'border-go text-white' : 'border-ink-600 text-ink-200 hover:text-white hover:border-ink-500'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 text-go" aria-hidden="true" />}
                  {p}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-ink-400 mt-2">
            Usado no filtro &ldquo;Só nos meus streamings&rdquo;.
          </p>
        </fieldset>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-ink-600">
          <button
            type="button"
            onClick={() => {
              logout();
              toast('Sessão encerrada.', 'info');
              onClose();
            }}
            className="btn-ghost justify-start px-0 text-ink-300"
          >
            Sair da conta
          </button>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              Salvar
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
