import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { ListRunsOutputType } from '../local/client';
import { StatusPill } from './ui-bits';
import DataTable, { Col } from './DataTable';
import { fmtDate } from '../lib/me';

type R = ListRunsOutputType['runs'][0];

export default function RunsTable({ runs, showProject }: { runs: R[]; showProject?: boolean }) {
  const [open, setOpen] = useState<R | null>(null);
  const cols = useMemo<Col<R>[]>(() => [
    { key: 'task', label: 'Task', render: (r) => <div className="max-w-xs truncate font-medium">{r.task}</div>, sortValue: (r) => r.task },
    ...(showProject ? [{ key: 'project', label: 'Project', render: (r: R) => r.project, sortValue: (r: R) => r.project }] : []),
    { key: 'cap', label: 'Capability', render: (r) => <span className="text-xs font-mono">{r.capability}</span>, sortValue: (r) => r.capability },
    { key: 'plugin', label: 'Plugin', render: (r) => <span>{r.plugin}{r.attempt > 1 && <span className="text-xs text-muted-foreground"> · fallback #{r.attempt}</span>}</span>, sortValue: (r) => r.plugin },
    { key: 'status', label: 'Status', render: (r) => <StatusPill status={r.status === 'Success' ? 'Done' : r.status === 'Failed' ? 'Blocked' : 'Draft'} />, sortValue: (r) => r.status },
    { key: 'ms', label: 'Time', render: (r) => <span className="tabular-nums text-xs">{r.durationMs ? `${(r.durationMs / 1000).toFixed(1)}s` : '—'}</span>, sortValue: (r) => r.durationMs },
    { key: 'at', label: 'When', render: (r) => <span className="text-xs text-muted-foreground">{fmtDate(r.createdAt)}</span>, sortValue: (r) => r.createdAt },
  ], [showProject]);
  return (
    <>
      <DataTable<R> rows={runs} cols={cols} search={(r) => `${r.task} ${r.plugin} ${r.capability} ${r.project}`} onRow={setOpen} empty="No runs yet." />
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{open?.status} · {open?.plugin}</DialogTitle></DialogHeader>
          {open && <div className="space-y-3 text-sm">
            <div><div className="text-xs uppercase text-muted-foreground font-bold">Task</div><p className="whitespace-pre-wrap">{open.task}</p></div>
            <div className="text-xs text-muted-foreground">Capability <b>{open.capability}</b> · {open.sensitive ? 'sensitive' : 'not sensitive'} · attempt {open.attempt} · key <span className="font-mono">{open.idempotencyKey}</span></div>
            {open.error && <div className="rounded-lg bg-destructive/10 text-destructive p-3 whitespace-pre-wrap">{open.error}</div>}
            <div><div className="text-xs uppercase text-muted-foreground font-bold mb-1">Output / evidence</div><pre className="rounded-lg bg-secondary p-3 text-xs whitespace-pre-wrap font-mono max-h-96 overflow-auto">{open.response || '—'}</pre></div>
          </div>}
        </DialogContent>
      </Dialog>
    </>
  );
}
