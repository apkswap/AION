import { useEffect, useState } from 'react';
import { getStatus, GetStatusOutputType } from '../local/client';

/** Polls real platform status every 30s. null = loading, 'error' = unavailable. */
export function useStatus() {
  const [s, setS] = useState<GetStatusOutputType | null | 'error'>(null);
  useEffect(() => {
    let alive = true;
    const load = () => getStatus({}).then((r) => alive && setS(r)).catch(() => alive && setS('error'));
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return s;
}

export function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem('aion-theme') !== 'light');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('aion-theme', dark ? 'dark' : 'light');
  }, [dark]);
  return [dark, setDark] as const;
}
