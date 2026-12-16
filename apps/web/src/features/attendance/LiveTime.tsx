import { useEffect, useState } from 'react';
import { formatJakartaTime } from '../../lib/time.ts';

/** HH:mm:ss in Jakarta, ticking each second (device clock, display only). */
export function LiveTime({ className }: { className?: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <time dateTime={now.toISOString()} className={className}>
      {formatJakartaTime(now, true)}
    </time>
  );
}
