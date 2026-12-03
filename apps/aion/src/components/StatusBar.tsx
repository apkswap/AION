import { Link } from 'react-router-dom';
import { Cpu, Network, ShieldCheck, Activity } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { useStatus } from '../lib/status';

type Tone = 'ok' | 'warn' | 'bad' | 'off';
const toneCls: Record<Tone, string> = {
  ok: 'bg-[hsl(var(--success))]', warn: 'bg-[hsl(var(--warning))]', bad: 'bg-destructive', off: 'bg-muted-foreground/40',
};

function Chip({ to, icon: Icon, label, value, tone }: { to: string; icon: typeof Cpu; label: string; value: string; tone: Tone }) {
  return (
    <Link to={to} className="hidden lg:flex items-center gap-2 h-8 px-2.5 rounded-md border bg-background/40 text-xs hover:border-primary/40 whitespace-nowrap">
      <span className={cn('h-1.5 w-1.5 rounded-full', toneCls[tone])} />
      <Icon className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums">{value}</span>
    </Link>
  );
}

export default function StatusBar() {
  const s = useStatus();
  if (s === null) return <div className="flex-1" />;
  if (s === 'error') return <div className="flex-1 flex justify-end"><span className="text-xs text-destructive">Status unavailable</span></div>;
  const mTone: Tone = s.models.total === 0 ? 'off' : s.models.online > 0 ? 'ok' : s.models.offline > 0 ? 'bad' : 'warn';
  const pTone: Tone = s.plugins.total === 0 ? 'off' : s.plugins.online > 0 ? 'ok' : s.plugins.offline > 0 ? 'bad' : 'warn';
  const runs = s.runs24h.success + s.runs24h.failed + s.runs24h.noPlugin;
  return (
    <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
      <Chip to="/models" icon={Cpu} label="Models" tone={mTone} value={s.models.total ? `${s.models.online}/${s.models.total} online` : 'none'} />
      <Chip to="/plugins" icon={Network} label="Gateway" tone={pTone} value={s.plugins.total ? `${s.plugins.online}/${s.plugins.total} tools` : 'no tools'} />
      <Chip to="/gateway" icon={Activity} label="24h" tone={runs === 0 ? 'off' : s.runs24h.failed ? 'warn' : 'ok'} value={runs ? `${s.runs24h.success}✓ ${s.runs24h.failed}✗` : 'idle'} />
      <Link to="/approvals" className={cn('flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap', s.pendingApprovals ? 'bg-[hsl(var(--warning))]/15 text-[hsl(var(--warning))]' : 'text-muted-foreground hover:text-foreground')}>
        <ShieldCheck className="h-3.5 w-3.5" />{s.pendingApprovals ? `${s.pendingApprovals} awaiting approval` : 'No approvals'}
      </Link>
    </div>
  );
}
