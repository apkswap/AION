import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Loader2, Network, Play, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { listExecutions, runTask } from '../local/client';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { buildGraph, reportMd, type Exec, type NodeState } from '../lib/execGraph';
import { errMsg, fmtDate, useMe } from '../lib/me';
import GatewayGraph, { stateStyle } from '../components/GatewayGraph';
import NodeInspector from '../components/NodeInspector';
import DispatchDialog from '../components/DispatchDialog';

const execState = (s: string): NodeState => (s === 'Success' || s === 'Analyzed' ? 'Completed' : 'Failed');

export default function Gateway() {
  const isCeo = useMe().role === 'CEO';
  const [list, setList] = useState<Exec[] | null>(null);
  const [sel, setSel] = useState('');
  const [node, setNode] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [nodeQ, setNodeQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [dispatch, setDispatch] = useState(false);

  const load = useCallback(async (selectFirst = false) => {
    try { const r = await listExecutions({}); setList(r.executions); if (selectFirst || !sel) setSel(r.executions[0]?.id ?? ''); }
    catch (e) { toast.error(errMsg(e)); setList((l) => l ?? []); }
  }, [sel]);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = (list ?? []).filter((e) => (status === 'all' || e.status === status) && `${e.task} ${e.capability} ${e.project} ${e.attempts.map((a) => a.plugin).join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const exec = list?.find((e) => e.id === sel);
  const g = useMemo(() => (exec ? buildGraph(exec) : null), [exec]);
  const selNode = g?.nodes.find((n) => n.id === node);

  const retry = async () => {
    if (!exec) return;
    setBusy(true);
    try { const r = await runTask({ task: exec.task, capability: exec.capability, sensitive: exec.sensitive, projectId: exec.projectId || undefined }); toast(`Retry: ${r.status}`); setNode(''); await load(true); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const exportReport = () => {
    if (!exec) return;
    const url = URL.createObjectURL(new Blob([reportMd(exec)], { type: 'text/markdown' }));
    const a = document.createElement('a'); a.href = url; a.download = `aion-execution-${exec.id}.md`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-7rem)] min-h-[640px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-semibold tracking-tight flex items-center gap-2"><Network className="h-5 w-5 text-primary" />Execution Gateway</h1>
          <p className="text-sm text-muted-foreground">Every dispatched task, the tools it reached, and the evidence each returned — from recorded runs only.</p></div>
        {isCeo && <Button className="gap-2" onClick={() => setDispatch(true)}><Play className="h-4 w-4" />Dispatch task</Button>}
      </div>

      <div className="flex-1 grid lg:grid-cols-[280px_1fr] gap-4 min-h-0">
        <aside className="card-3d rounded-lg flex flex-col min-h-0">
          <div className="p-3 space-y-2 border-b">
            <div className="relative"><Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search executions" className="h-8 ps-8 text-xs" /></div>
            <Select value={status} onValueChange={setStatus}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="Success">Success</SelectItem><SelectItem value="Analyzed">Manager analysis</SelectItem><SelectItem value="Failed">Failed</SelectItem><SelectItem value="No Plugin">No tool available</SelectItem></SelectContent></Select>
          </div>
          <div className="flex-1 overflow-y-auto">
            {!list ? <div className="p-3 space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>
              : filtered.length === 0 ? <p className="p-6 text-center text-xs text-muted-foreground">{list.length ? 'No execution matches.' : 'No executions recorded yet. Dispatch a task to see it here.'}</p>
              : filtered.map((e) => { const S = stateStyle[execState(e.status)]; return (
                <button key={e.id} onClick={() => { setSel(e.id); setNode(''); }} className={cn('w-full text-start px-3 py-2.5 border-b border-border/60 hover:bg-secondary/60', sel === e.id && 'bg-secondary')}>
                  <div className="flex items-center gap-1.5"><S.icon className={cn('h-3.5 w-3.5 shrink-0', S.text)} /><span className="text-xs font-medium truncate">{e.task}</span></div>
                  <div className="text-[10px] text-muted-foreground mt-1 flex gap-2"><span className="font-mono">{e.capability}</span><span>{e.attempts.length} attempt{e.attempts.length === 1 ? '' : 's'}</span><span className="ms-auto">{fmtDate(e.endedAt)}</span></div>
                </button>); })}
          </div>
        </aside>

        {!exec || !g ? (
          <div className="card-3d rounded-lg grid place-items-center text-sm text-muted-foreground">{list === null ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Select an execution to inspect its flow.'}</div>
        ) : (
          <div className="grid grid-rows-[auto_1fr_200px] gap-4 min-h-0">
            <div className="card-3d rounded-lg px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="min-w-0 flex-1"><div className="text-sm font-medium truncate">{exec.task}</div>
                <div className="text-xs text-muted-foreground">{exec.project || 'No project'} · {exec.sensitive ? 'Sensitive' : 'Standard'} · {exec.totalMs} ms tool time</div></div>
              <div className="relative"><Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" /><Input value={nodeQ} onChange={(e) => setNodeQ(e.target.value)} placeholder="Find node" className="h-8 w-40 ps-8 text-xs" /></div>
              <div className="flex gap-1.5">
                {isCeo && exec.status !== 'Success' && exec.status !== 'Analyzed' && <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={retry} disabled={busy}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}Retry</Button>}
                <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={exportReport}><Download className="h-3.5 w-3.5" />Report</Button>
              </div>
            </div>
            <div className={cn('grid gap-4 min-h-0', selNode && 'xl:grid-cols-[1fr_340px]')}>
              <div className="card-3d rounded-lg overflow-hidden min-h-[280px]"><GatewayGraph nodes={g.nodes} edges={g.edges} selected={node} onSelect={setNode} query={nodeQ} /></div>
              {selNode && <div className="card-3d rounded-lg min-h-0 overflow-hidden"><NodeInspector node={selNode} exec={exec} onClose={() => setNode('')} /></div>}
            </div>
            <div className="card-3d rounded-lg flex flex-col min-h-0">
              <div className="px-4 py-2 border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Event timeline</div>
              <ol className="flex-1 overflow-y-auto divide-y divide-border/60">
                {g.events.map((ev, i) => { const S = stateStyle[ev.state]; return (
                  <li key={i}><button onClick={() => setNode(ev.nodeId)} className={cn('w-full grid grid-cols-[150px_16px_150px_1fr] items-center gap-3 px-4 py-1.5 text-xs text-start hover:bg-secondary/60', node === ev.nodeId && 'bg-secondary')}>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{new Date(ev.at).toLocaleTimeString(undefined, { hour12: false, fractionalSecondDigits: 3 } as Intl.DateTimeFormatOptions)}</span>
                    <S.icon className={cn('h-3.5 w-3.5', S.text)} /><span className="font-medium">{ev.label}</span><span className="text-muted-foreground truncate">{ev.detail}</span>
                  </button></li>); })}
              </ol>
            </div>
          </div>
        )}
      </div>
      <DispatchDialog open={dispatch} onClose={() => setDispatch(false)} onDone={() => load(true)} />
    </div>
  );
}
