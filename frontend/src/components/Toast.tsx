import React from 'react';
import { X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  tone: 'success' | 'error' | 'info';
  toastKey: number;
  onDismiss: () => void;
}

const BAR = {
  success: 'border-l-go',
  error: 'border-l-tangerine',
  info: 'border-l-azure'
};

export const Toast: React.FC<ToastProps> = ({ message, tone, toastKey, onDismiss }) => (
  <div
    role="status"
    aria-live="polite"
    className="fixed bottom-4 right-4 left-4 sm:left-auto z-[60] flex justify-end pointer-events-none"
  >
    {message && (
      <div
        key={toastKey}
        className={`pointer-events-auto flex items-center gap-3 max-w-sm pl-4 pr-2 py-2.5 rounded bg-ink-600 border-l-4 text-sm text-ink-50 shadow-lg shadow-black/40 animate-fade-in ${BAR[tone]}`}
      >
        <span className="flex-1">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar notificação"
          className="p-1 rounded text-ink-200 hover:text-white"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    )}
  </div>
);
