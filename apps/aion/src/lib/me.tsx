import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { getMe } from '../local/client';

type Me = { role: 'CEO' | 'Reviewer'; email: string } | null;
const Ctx = createContext<Me>(null);

export function MeProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { getMe({}).then(setMe).catch(() => setErr(true)); }, []);
  if (err) return <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">Could not load your profile. Refresh to try again.</div>;
  if (!me) return <Splash />;
  return <Ctx.Provider value={me}>{children}</Ctx.Provider>;
}

export const useMe = () => useContext(Ctx)!;

export function Splash() {
  return (
    <div className="min-h-screen grid place-items-center">
      <div className="h-12 w-12 rounded-2xl bg-primary/15 border border-primary/30 grid place-items-center font-bold text-primary text-xl animate-pulse">A</div>
    </div>
  );
}

export const fmtDate = (s: string) => (s ? new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const errMsg = (e: unknown) => (e as { userFacingMessage?: string; message?: string })?.userFacingMessage ?? (e as Error)?.message ?? 'Something went wrong';
