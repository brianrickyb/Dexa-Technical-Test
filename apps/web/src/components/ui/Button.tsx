import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../lib/cx.ts';
import { Spinner } from './icons.tsx';

/*
 * Hallmark · component: button · genre: modern-minimal · theme: custom Dexa
 * states: default · hover · focus · active · disabled · loading
 * (error/success are reported next to the action: field errors, Toast)
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, sets aria-busy and blocks clicks. */
  loading?: boolean;
  /** Text announced and shown while loading, e.g. "Saving…". Defaults to the children. */
  loadingText?: ReactNode;
  icon?: ReactNode;
  fullWidth?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const base =
  'relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border font-medium ' +
  'transition-[background-color,border-color,color,transform] duration-[var(--dur-fast)] ease-out select-none ' +
  'active:translate-y-px disabled:cursor-not-allowed disabled:active:translate-y-0';

const variants: Record<ButtonVariant, string> = {
  primary:
    'border-accent bg-accent text-accent-ink hover:border-accent-hover hover:bg-accent-hover ' +
    'active:bg-accent-press disabled:border-rule-2 disabled:bg-paper-3 disabled:text-muted',
  secondary:
    'border-rule-strong/60 bg-surface text-ink hover:border-ink-2 hover:bg-paper-2 ' +
    'active:bg-paper-3 disabled:border-rule disabled:bg-paper-2 disabled:text-muted',
  ghost:
    'border-transparent bg-transparent text-ink-2 hover:bg-paper-2 hover:text-ink ' +
    'active:bg-paper-3 disabled:text-muted disabled:hover:bg-transparent',
  'danger-ghost':
    'border-transparent bg-transparent text-danger hover:bg-danger-soft ' +
    'active:bg-danger-soft disabled:text-muted disabled:hover:bg-transparent',
  danger:
    'border-danger bg-danger text-accent-ink hover:border-danger-hover hover:bg-danger-hover ' +
    'disabled:border-rule-2 disabled:bg-paper-3 disabled:text-muted',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-5 text-[15px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingText,
  icon,
  fullWidth,
  disabled,
  className,
  children,
  type = 'button',
  ref,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        base,
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        loading && 'disabled:cursor-progress',
        className,
      )}
      {...props}
    >
      {loading ? <Spinner size={size === 'sm' ? 14 : 16} /> : icon}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}
