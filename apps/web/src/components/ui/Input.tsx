import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, id, className = '', ...props }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-[var(--text-muted)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full min-h-[44px] md:min-h-[38px] rounded-lg border px-3 py-2 text-sm bg-[var(--surface)] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-colors ${
          error ? 'border-[var(--danger)]' : 'border-[var(--border)] focus:border-[var(--accent)]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
    </div>
  );
}
