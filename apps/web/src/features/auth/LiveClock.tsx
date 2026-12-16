import { useEffect, useState } from 'react';
import { formatIsoDate, formatJakartaTime, toJakartaIsoDate } from '../../lib/time.ts';

/** Ticking Jakarta clock from the device time. Display only: the server stamps clock-ins. */
export function LiveClock({ className }: { className?: string }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className={className}>
      <time
        dateTime={now.toISOString()}
        className="block font-mono text-4xl font-medium tracking-tight text-on-graphite tabular sm:text-5xl"
      >
        {formatJakartaTime(now, true)}
      </time>
      <p className="mt-2 text-sm text-on-graphite-muted">
        {formatIsoDate(toJakartaIsoDate(now), 'long')} · WIB
      </p>
    </div>
  );
}
