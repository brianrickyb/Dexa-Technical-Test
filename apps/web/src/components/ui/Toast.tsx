import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon } from './icons.tsx';
import { ToastContext, type ToastApi, type ToastTone } from './toast-context.ts';

/*
 * Hallmark · component: toast · genre: modern-minimal · theme: custom Dexa
 * Polite live region for success/info; errors use role="alert" and stay on
 * screen longer. Every toast has its own close button.
 */
interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

const DURATION: Record<ToastTone, number> = { success: 4000, info: 5000, error: 7000 };
const MAX_VISIBLE = 3;

const toneStyles: Record<ToastTone, { icon: ReactNode; className: string }> = {
  success: { icon: <CheckIcon />, className: 'text-success' },
  error: { icon: <AlertIcon />, className: 'text-danger' },
  info: { icon: <InfoIcon />, className: 'text-accent' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-(MAX_VISIBLE - 1)), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), DURATION[tone]);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex animate-enter items-start gap-3 rounded-md border border-rule-2 bg-surface py-3 pr-2 pl-3.5 text-sm text-ink shadow-[0_8px_24px_-8px_var(--color-overlay)]"
          >
            <span className={cx('mt-0.5 shrink-0', toneStyles[toast.tone].className)}>
              {toneStyles[toast.tone].icon}
            </span>
            <p className="min-w-0 flex-1 leading-relaxed">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="grid size-7 shrink-0 place-items-center rounded-sm text-muted hover:bg-paper-2 hover:text-ink active:bg-paper-3"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}
