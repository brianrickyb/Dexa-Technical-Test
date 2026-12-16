import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation } from 'react-router';
import { z } from 'zod';
import { Button, EyeIcon, EyeOffIcon, Input } from '../../components/ui/index.ts';
import { AlertIcon } from '../../components/ui/icons.tsx';
import { getErrorMessage, getErrorStatus } from '../../lib/api.ts';
import { homePathFor, useAuth } from './auth-context.ts';
import { LiveClock } from './LiveClock.tsx';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your work email.')
    .pipe(z.email('Enter a valid email address, like name@company.com.')),
  password: z.string().min(1, 'Enter your password.'),
});
type LoginForm = z.infer<typeof loginSchema>;

/** Demo accounts from the seed data. Hide with VITE_SHOW_DEMO_ACCOUNTS=false. */
const DEMO_ACCOUNTS = [
  { label: 'HR admin', email: 'hr.admin@example.com', password: 'Admin@123' },
  { label: 'Employee', email: 'budi.santoso@example.com', password: 'Employee@123' },
];
const showDemoAccounts = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false';

export function LoginPage() {
  const { session, login } = useAuth();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // Signed in (or just signed in): go back to the page that sent us here, else home.
  // RequireRole bounces a page from the other portal to the user's own home.
  if (session) {
    const from = (location.state as { from?: string } | null)?.from;
    return (
      <Navigate to={from && from !== '/login' ? from : homePathFor(session.user.role)} replace />
    );
  }

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    try {
      // On success the session updates and the redirect above takes over.
      await login(email.toLowerCase(), password);
    } catch (error) {
      setFormError(
        getErrorStatus(error) === 401
          ? 'That email and password combination is not right. Check both and try again.'
          : getErrorMessage(error),
      );
    }
  });

  const fillDemo = (email: string, password: string) => {
    setFormError(null);
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* The page's one dark band: product name and the Jakarta clock. */}
      <aside className="flex flex-col justify-between gap-8 bg-graphite px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
        <p className="flex items-center gap-2.5 font-display text-[15px] font-semibold text-on-graphite">
          <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-accent-on-graphite" />
          Dexa WFH Attendance
        </p>
        <div className="hidden lg:block">
          <h1 className="max-w-md text-4xl leading-[1.1] font-semibold text-on-graphite xl:text-5xl">
            Clock in from home, with a photo as proof.
          </h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-on-graphite-muted">
            The server records the time of every clock-in. HR sees the same record you do.
          </p>
        </div>
        <LiveClock />
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold">Sign in</h2>
          <p className="mt-1.5 text-sm text-muted">Use your work email and password.</p>

          {formError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 rounded-md border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger"
            >
              <AlertIcon className="mt-0.5 shrink-0" />
              <p>{formError}</p>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-4">
            <Input
              label="Work email"
              type="email"
              autoComplete="username"
              inputMode="email"
              autoFocus
              placeholder="name@company.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              error={errors.password?.message}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="grid size-8 place-items-center rounded-sm text-muted hover:bg-paper-2 hover:text-ink active:bg-paper-3"
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              }
              {...register('password')}
            />
            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={isSubmitting}
              loadingText="Signing in…"
              className="mt-2"
            >
              Sign in
            </Button>
          </form>

          {showDemoAccounts && (
            <div className="mt-10 border-t border-rule pt-5">
              <p className="label-mono text-muted">Demo accounts</p>
              <ul className="mt-3 flex flex-col gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <li key={account.email}>
                    <button
                      type="button"
                      onClick={() => fillDemo(account.email, account.password)}
                      className="flex w-full items-center justify-between gap-3 rounded-md border border-rule bg-surface px-3 py-2.5 text-left transition-colors duration-[var(--dur-fast)] hover:border-rule-2 hover:bg-paper-2 active:bg-paper-3"
                    >
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-ink">
                          {account.label}
                        </span>
                        <span className="block truncate font-mono text-xs text-muted">
                          {account.email}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs font-medium text-accent">Fill in</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
