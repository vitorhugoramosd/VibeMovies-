import React from 'react';

interface StateMessageProps {
  tone?: 'empty' | 'error';
  title: string;
  description?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

/** Plain empty / error state. */
export const StateMessage: React.FC<StateMessageProps> = ({
  tone = 'empty',
  title,
  description,
  actionLabel,
  onAction,
  compact = false
}) => (
  <div role={tone === 'error' ? 'alert' : undefined} className={`text-center ${compact ? 'py-6' : 'py-14'}`}>
    <p className={`font-serif text-lg ${tone === 'error' ? 'text-tangerine' : 'text-ink-50'}`}>{title}</p>
    {description && <p className="mt-1 text-sm text-ink-300 max-w-md mx-auto">{description}</p>}
    {actionLabel && onAction && (
      <button type="button" onClick={onAction} className="btn-secondary mt-4">
        {actionLabel}
      </button>
    )}
  </div>
);
