import { X } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { fmtDate } from '../lib/me';
import type { Exec, GNode } from '../lib/execGraph';
import { stateStyle } from './GatewayGraph';

const Row = ({ k, v, mono }: { k: string; v: string; mono?: boolean }) => (
  <div className="grid grid-cols-[96px_1fr] gap-2 py-1.5 border-b border-border/60 text-xs"><span className="text-muted-foreground">{k}</span><span className={cn('break-words', mono && 'font-mono')}>{v || '—'}</span></div>
);

export default function NodeInspector({ node, exec, onClose }: { node: GNode; exec: Exec; onClose: () => void }) {
  const S = stateStyle[node.state];
  const a = node.attempt;
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-start justify-between gap-2 p-4 border-b">
        <div className="min-w-0"><div className="text-[10px] uppercase tracking-wider text-muted-foreground">{node.kind}</div><div className="font-semibold truncate">{node.title}</div>
          <div className={cn('text-xs mt-0.5 flex items-center gap-1', S.text)}><S.icon className="h-3.5 w-3.5" />{node.state}</div></div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div>
          <Row k="Execution ID" v={a?.runId ?? exec.id} mono />
          <Row k="Started" v={fmtDate(a ? new Date(new Date(a.createdAt).getTime() - a.durationMs).toISOString() : exec.startedAt)} />
          <Row k="Finished" v={fmtDate(a?.createdAt ?? exec.endedAt)} />
          <Row k="Duration" v={node.durationMs != null ? `${node.durationMs} ms` : node.kind === 'result' ? `${exec.totalMs} ms tool time` : '—'} />
          <Row k="Tool / model" v={a?.plugin ?? (node.kind === 'router' ? `Gateway · ${exec.capability}` : '—')} />
          <Row k="Policy" v={exec.sensitive ? 'Sensitive — approved tools only' : 'Standard'} />
          <Row k="Input" v={node.inputs} />
          <Row k="Output" v={node.outputs} />
        </div>
        {node.error && <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">{node.error}</div>}
        {a?.request && <details className="text-xs"><summary className="cursor-pointer text-muted-foreground mb-1">Request payload (evidence)</summary><pre className="font-mono text-[11px] whitespace-pre-wrap bg-muted rounded-md p-2 max-h-60 overflow-auto">{a.request}</pre></details>}
        {a?.response && <details className="text-xs" open><summary className="cursor-pointer text-muted-foreground mb-1">Response (evidence)</summary><pre className="font-mono text-[11px] whitespace-pre-wrap bg-muted rounded-md p-2 max-h-80 overflow-auto">{a.response}</pre></details>}
      </div>
    </div>
  );
}
