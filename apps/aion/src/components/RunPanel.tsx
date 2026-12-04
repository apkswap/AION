import { useCallback, useEffect, useState } from 'react';
import { Loader2, Play, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { listRuns, plugins, runTask, ListRunsOutputType, RunTaskOutputType } from '../local/client';
import { Panel } from './ui-bits';
import RunsTable from './RunsTable';
import { CAPS } from './PluginDialog';
import { errMsg } from '../lib/me';

export default function RunPanel({ projectId, canRun }: { projectId: string; canRun: boolean }) {
  const [task, setTask] = useState('');
  const [cap, setCap] = useState('auto');
  const [sensitive, setSensitive] = useState(true);
  const [caps, setCaps] = useState<string[]>(CAPS);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunTaskOutputType | null>(null);
  const [runs, setRuns] = useState<ListRunsOutputType['runs']>([]);
  const load = useCallback(() => listRuns({ projectId }).then((r) => setRuns(r.runs)).catch(() => {}), [projectId]);
  useEffect(() => { load(); plugins({ action: 'list' }).then((r) => setCaps([...new Set([...CAPS, ...r.plugins.flatMap((p) => p.capabilities)])])).catch(() => {}); }, [load]);
  const run = async () => {
    if (!task.trim()) return;
    setBusy(true); setResult(null);
    try { const r = await runTask({ task, capability: cap === 'auto' ? undefined : cap, sensitive, projectId }); setResult(r); load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      {canRun && <Panel title="Send work to a plugin">
        <Textarea rows={3} value={task} onChange={(e) => setTask(e.target.value)} placeholder="e.g. Build a knowledge graph of the repository and list the main modules" />
        <div className="flex flex-wrap gap-3 items-center mt-3">
          <Select value={cap} onValueChange={setCap}><SelectTrigger className="w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="auto">Capability: auto-detect</SelectItem>{caps.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
          <label className="flex items-center gap-2 text-sm"><Switch checked={sensitive} onCheckedChange={setSensitive} /><ShieldAlert className="h-4 w-4 text-[hsl(var(--warning))]" />Sensitive (only plugins marked safe)</label>
          <Button className="ms-auto gap-2" onClick={run} disabled={busy || !task.trim()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}Run</Button>
        </div>
        {result && <div className="mt-4 rounded-xl border p-4 space-y-2 text-sm">
          <div className="flex flex-wrap gap-2 items-center"><b>{result.status}</b><span className="text-muted-foreground">capability <span className="font-mono">{result.capability}</span>{result.plugin && <> · by {result.plugin}</>}</span></div>
          {result.attempts.length > 1 && <div className="text-xs text-muted-foreground">Fallback chain: {result.attempts.map((a) => `${a.plugin} (${a.status}${a.error ? `: ${a.error}` : ''})`).join(' → ')}</div>}
          {result.skillsUsed.length > 0 && <div className="text-xs text-muted-foreground">Skills attached: {result.skillsUsed.join(', ')}</div>}
          <pre className="rounded-lg bg-secondary p-3 text-xs whitespace-pre-wrap font-mono max-h-80 overflow-auto">{result.output}</pre>
        </div>}
      </Panel>}
      <Panel title="Runs for this project"><RunsTable runs={runs} /></Panel>
    </div>
  );
}
