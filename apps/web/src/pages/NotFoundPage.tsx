import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <p className="label-mono text-muted">404</p>
        <h1 className="mt-2 text-2xl font-semibold">This page doesn't exist</h1>
        <p className="mt-2 text-sm text-muted">The link may be old, or the address has a typo.</p>
        <Link
          to="/"
          className="mt-6 inline-flex h-10 items-center rounded-md border border-rule-strong/60 bg-surface px-4 text-sm font-medium text-ink hover:bg-paper-2 active:bg-paper-3"
        >
          Go to your home page
        </Link>
      </div>
    </main>
  );
}
