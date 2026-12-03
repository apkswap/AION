import { ReactNode } from 'react';
import { cn } from '@project/components/lib/utils';

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({ title, children, className, action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn('card-3d rounded-2xl p-5', className)}>
      {title && <div className="flex items-center justify-between mb-4"><h2 className="font-bold text-sm tracking-wide text-muted-foreground uppercase">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

export function Kpi({ label, value, hint, tone = 'default', icon }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'default' | 'good' | 'bad' | 'accent'; icon?: ReactNode }) {
  const toneCls = { default: 'text-foreground', good: 'text-[hsl(var(--success))]', bad: 'text-destructive', accent: 'text-accent' }[tone];
  return (
    <div className="card-3d rounded-2xl p-4 flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs text-muted-foreground">{label}<span className="text-primary">{icon}</span></div>
      <div className={cn('text-2xl font-bold tabular-nums tracking-tight', toneCls)}>{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

const good = 'bg-[hsl(var(--success)/0.15)] text-[hsl(var(--success))]';
const warn = 'bg-[hsl(var(--warning)/0.15)] text-[hsl(var(--warning))]';
const bad = 'bg-destructive/15 text-destructive';
const blue = 'bg-primary/15 text-primary';
const mute = 'bg-muted text-muted-foreground';
const statusCls: Record<string, string> = {
  Discovery: blue, Planning: 'bg-accent/15 text-accent', 'In Review': warn, Approved: good, Blocked: bad, Archived: mute,
  Draft: mute, Rejected: bad, Confirmed: good, Proposed: blue, Assumed: warn, Open: bad,
  Todo: mute, 'In Progress': blue, Done: good, CEO: blue, Reviewer: mute,
};
export function StatusPill({ status }: { status: string }) {
  return <span className={cn('px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap', statusCls[status] ?? mute)}>{status}</span>;
}

export function Bar({ value }: { value: number | null }) {
  return (
    <div className="h-2 rounded-full bg-muted overflow-hidden min-w-[80px]">
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round((value ?? 0) * 100)}%` }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-sm text-muted-foreground text-center py-10">{children}</div>;
}
