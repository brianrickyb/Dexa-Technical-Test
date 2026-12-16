import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button } from '../components/ui/index.ts';
import { NotFoundPage } from './NotFoundPage.tsx';

/** Last-resort boundary for render errors, so a bug shows a way out instead of a blank page. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div role="alert" className="max-w-sm text-center">
        <h1 className="text-2xl font-semibold">Something broke on this page</h1>
        <p className="mt-2 text-sm text-muted">
          Reload to try again. If it keeps happening, tell HR what you were doing.
        </p>
        <Button className="mt-6" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </div>
    </main>
  );
}
