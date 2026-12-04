import { useEffect, useState } from 'react';
import { Activity, Cloud, Cpu, Loader2, Pencil, Plus, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { models, testModel, ModelsOutputType } from '../local/client';
import { cn } from '@project/components/lib/utils';
import { Empty, PageHeader, Panel } from '../components/ui-bits';
import ModelDialog, { M } from '../components/ModelDialog';
import Confirm from '../components/Confirm';
import { errMsg, fmtDate, useMe } from '../lib/me';

const dot: Record<string, string> = { Online: 'bg-[hsl(var(--success))]', Offline: 'bg-destructive', Unknown: 'bg-muted-foreground/40' };

export default function Models() {
  const isCeo = useMe().role === 'CEO';
  const [data, setData] = useState<ModelsOutputType | null>(null);
  const [edit, setEdit] = useState<M | null>(null);
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState<M | null>(null);
  const [testing, setTesting] = useState('');
  const load = () => models({ action: 'list' }).then(setData).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, []);
  const test = async (m: M) => {
    setTesting(m.id);
    try { const r = await testModel({ id: m.id }); (r.online ? toast.success : toast.error)(`${m.name}: ${r.message} · ${r.latencyMs} ms`); await load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setTesting(''); }
  };
  const list = data?.models;
  return (
    <div className="space-y-6">
      <PageHeader title="Models" subtitle="Connect models by role: Interview, Planning or specialist Execution. Local models are eligible by default; cloud models receive project data only after explicit approval."
        action={isCeo && <Button className="gap-2" onClick={() => { setEdit(null); setOpen(true); }}><Plus className="h-4 w-4" />Connect model</Button>} />
      {!list ? <div className="grid md:grid-cols-2 gap-4">{[0, 1].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div> : list.length === 0 ? (
        <Panel><Empty><Cpu className="h-8 w-8 mx-auto mb-2 text-primary" />No models yet{data?.legacySecret ? ' (the ZITE_AION_LLM_URL secret is used as a fallback)' : ''}. Without one, the interview uses the fixed question script.</Empty></Panel>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {list.map((m) => (
            <div key={m.id} className={cn('card-3d rounded-2xl p-5 flex flex-col gap-3', !m.enabled && 'opacity-60')}>
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">{m.location === 'Cloud' ? <Cloud className="h-5 w-5" /> : <Cpu className="h-5 w-5" />}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold flex items-center gap-2">{m.name}<span className={cn('h-2 w-2 rounded-full', dot[m.health] ?? dot.Unknown)} title={m.health} /></div>
                  <div className="text-xs text-muted-foreground truncate font-mono">{m.provider} · {m.model}</div>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">#{m.priority}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">{m.roles.map((r) => <span key={r} className="px-2 py-0.5 rounded-full text-xs font-semibold bg-secondary">{r}</span>)}</div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {m.location === 'Local' ? <span className="inline-flex items-center gap-1 text-[hsl(var(--success))]"><ShieldCheck className="h-3.5 w-3.5" />Local</span>
                  : m.allowProjectData ? <span className="text-[hsl(var(--warning))]">Cloud · project data allowed</span> : <span className="text-destructive">Cloud · blocked from project data</span>}
                {m.paid && <span className="inline-flex items-center gap-1"><Wallet className="h-3.5 w-3.5" />Paid</span>}
                {!m.enabled && <span>Disabled</span>}
                <span className="ms-auto">{m.lastChecked ? `${m.lastLatencyMs ?? '—'} ms · ${fmtDate(m.lastChecked)}` : 'Never tested'}</span>
              </div>
              {m.health === 'Offline' && m.lastMessage && <p className="text-xs text-destructive line-clamp-2">{m.lastMessage}</p>}
              {isCeo && <div className="flex gap-1 border-t pt-3 -mb-1">
                <Button size="sm" variant="ghost" className="gap-1" disabled={testing === m.id} onClick={() => test(m)}>{testing === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}Test</Button>
                <Button size="sm" variant="ghost" className="gap-1" onClick={() => { setEdit(m); setOpen(true); }}><Pencil className="h-4 w-4" />Edit</Button>
                <Button size="sm" variant="ghost" className="gap-1 ms-auto text-destructive" onClick={() => setDel(m)}><Trash2 className="h-4 w-4" /></Button>
              </div>}
            </div>
          ))}
        </div>
      )}
      <Panel title="Running a model offline">
        <p className="text-sm text-muted-foreground mb-3">Paid model sources are blocked by default, even when enabled in the list. Only after explicit owner approval, set <code className="font-mono">AION_ALLOW_PAID_MODELS=true</code> in the server environment.</p>
        <ol className="text-sm space-y-1.5 list-decimal ps-5 text-muted-foreground">
          <li>Install Ollama on your PC or VPS and pull a model, e.g. <code className="font-mono">ollama pull qwen2.5:7b-instruct</code> (≈8 GB GPU or 16 GB RAM).</li>
          <li>Expose it over HTTPS (Cloudflare Tunnel → <code className="font-mono">http://localhost:11434</code>), ideally protected by a key.</li>
          <li>Click <b>Connect model</b>, paste the address, then <b>Test</b> to measure real speed on your hardware.</li>
        </ol>
      </Panel>
      <ModelDialog open={open} initial={edit} onClose={() => setOpen(false)} onSaved={setData} />
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Remove model?" description={`${del?.name} will no longer be used.`}
        onConfirm={async () => { if (del) { try { setData(await models({ action: 'delete', id: del.id })); } catch (e) { toast.error(errMsg(e)); } } setDel(null); }} />
    </div>
  );
}
