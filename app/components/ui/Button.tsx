import { type ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** One solid button per view. Ghost is for the action beside it. */
  variant?: 'solid' | 'ghost';
  loading?: boolean;
}

// Full class names: Tailwind drops component CSS whose class name it cannot find in the source.
const variants = { solid: 'archive-button-solid', ghost: 'archive-button-ghost' };

export function Button({ className = '', variant = 'solid', loading = false, disabled, children, ...props }: ButtonProps) {
  return (
    <button
      className={`archive-button ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <svg aria-hidden="true" className="h-4 w-4 animate-spin" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {children}
    </button>
  );
}
