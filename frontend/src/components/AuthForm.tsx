import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface AuthFormProps {
  onSuccess?: () => void;
  /** id for the heading, so a dialog can reference it with aria-labelledby. */
  titleId?: string;
}

const inputClass = 'field';

/** Login / register form shared by the AuthModal and the Diary view. */
export const AuthForm: React.FC<AuthFormProps> = ({ onSuccess, titleId = 'auth-form-title' }) => {
  const { login, register } = useAuth();
  const toast = useToast();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('demo@vibemovies.app');
  const [password, setPassword] = useState('vibe1234');
  const [city, setCity] = useState('Joinville/SC');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isRegisterMode) {
        const auth = await register(name, email, password, city);
        toast(`Conta criada. Bem-vindo(a), ${auth.name}.`);
      } else {
        const auth = await login(email, password);
        toast(`Olá, ${auth.name}.`);
      }
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 id={titleId} className="font-serif text-2xl font-semibold text-white">
          {isRegisterMode ? 'Criar conta' : 'Entrar'}
        </h2>
        <p className="text-sm text-ink-300">
          {isRegisterMode
            ? 'Leva meio minuto. Seu diário fica guardado na sua conta.'
            : 'Para guardar o que você viu e o que quer ver.'}
        </p>
      </div>

      {error && (
        <div role="alert" className="text-sm text-tangerine">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegisterMode && (
          <>
            <div>
              <label htmlFor="auth-name" className="text-xs text-ink-200 block mb-1">
                Nome
              </label>
              <input
                id="auth-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Vitor Hugo"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="auth-city" className="text-xs text-ink-200 block mb-1">
                Cidade (para a aba Cinemas)
              </label>
              <input
                id="auth-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Joinville/SC"
                className={inputClass}
              />
            </div>
          </>
        )}

        <div>
          <label htmlFor="auth-email" className="text-xs text-ink-200 block mb-1">
            E-mail
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            data-autofocus
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="text-xs text-ink-200 block mb-1">
            Senha
          </label>
          <input
            id="auth-password"
            type="password"
            required
            autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full py-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {isRegisterMode ? 'Criar conta' : 'Entrar'}
        </button>
      </form>

      <div className="pt-4 border-t border-ink-600 text-center">
        <button
          type="button"
          onClick={() => {
            setIsRegisterMode(!isRegisterMode);
            setError(null);
          }}
          className="text-sm text-ink-200 hover:text-white"
        >
          {isRegisterMode ? 'Já tem conta? Entrar' : 'Não tem conta? Criar uma'}
        </button>
      </div>
    </div>
  );
};
