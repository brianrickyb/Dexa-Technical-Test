import { useEffect, useState } from 'react';

interface ServiceHealth {
  name: string;
  status: 'up' | 'down';
  latencyMs: number;
  error?: string;
}

interface Health {
  status: 'ok' | 'degraded';
  timestamp: string;
  services: ServiceHealth[];
}

type LoadState =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'loaded'; health: Health };

/**
 * Phase 1 placeholder: proves the browser -> gateway -> TCP microservices path.
 * Replaced by the real router and portals in the front-end phases.
 */
export function App() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then(async (res) => {
        // A degraded gateway answers 503 with the same Health body.
        const health = (await res.json()) as Health;
        if (!health?.services) throw new Error(`Unexpected response (${res.status})`);
        setState({ kind: 'loaded', health });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      });
    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto max-w-xl p-8 font-sans text-slate-800">
      <h1 className="text-2xl font-semibold">Dexa WFH Attendance</h1>
      <p className="mt-1 text-sm text-slate-500">System status</p>

      {state.kind === 'loading' && <p className="mt-6">Checking services…</p>}
      {state.kind === 'error' && (
        <p className="mt-6 rounded border border-red-200 bg-red-50 p-3 text-red-700">
          Gateway unreachable: {state.message}
        </p>
      )}
      {state.kind === 'loaded' && (
        <ul className="mt-6 divide-y divide-slate-200 rounded border border-slate-200">
          {state.health.services.map((service) => (
            <li key={service.name} className="flex items-center justify-between p-3">
              <span>{service.name}</span>
              <span
                className={
                  service.status === 'up' ? 'text-sm text-emerald-700' : 'text-sm text-red-700'
                }
              >
                {service.status === 'up'
                  ? `up · ${service.latencyMs} ms`
                  : `down · ${service.error}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
