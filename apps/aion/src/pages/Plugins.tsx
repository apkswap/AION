import { useEffect, useState } from 'react';
import { Activity, BookOpen, Download, Pencil, Plug, Plus, ServerCog, ShieldCheck, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { plugins, testPlugin } from '../local/client';
import { cn } from '@project/components/lib/utils';
import { Empty, PageHeader, Panel } from '../components/ui-bits';
import PluginDialog, { P } from '../components/PluginDialog';
import ImportSkillDialog from '../components/ImportSkillDialog';
import Confirm from '../components/Confirm';
import { errMsg, fmtDate, useMe } from '../lib/me';

const dot: Record<string, string> = { Online: 'bg-[hsl(var(--success))]', Offline: 'bg-destructive', Unknown: 'bg-muted-foreground/40' };

export default function Plugins() {
  const me = useMe();
  const isCeo = me.role === 'CEO';
  const [list, setList] = useState<P[] | null>(null);
  const [edit, setEdit] = useState<P | null>(null);
  const [open, setOpen] = useState(false);
  const [imp, setImp] = useState(false);
  const [del, setDel] = useState<P | null>(null);
  const [testing, setTesting] = useState('');
  const load = () => plugins({ action: 'list' }).then((r) => setList(r.plugins)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, []);
  const test = async (p: P) => {
    setTesting(p.id);
    try { const r = await testPlugin({ id: p.id }); (r.online ? toast.success : toast.error)(`${p.name}: ${r.message}`); await load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setTesting(''); }
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Plugins" subtitle="Connect any tool. The gateway picks one by capability, respects the data policy and falls back on failure."
        action={isCeo && <div className="flex gap-2"><Button variant="outline" className="gap-2" onClick={() => setImp(true)}><Download className="h-4 w-4" />Import skill</Button><Button className="gap-2" onClick={() => { setEdit(null); setOpen(true); }}><Plus className="h-4 w-4" />Connect plugin</Button></div>} />
      {!list ? <div className="grid md:grid-cols-2 gap-4">{[0, 1].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div> : list.length === 0 ? (
        <Panel><Empty><Plug className="h-8 w-8 mx-auto mb-2 text-primary" />No plugins yet. Connect a service running on your server, or import an ECC skill from GitHub.</Empty></Panel>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {list.map((p) => (
            <div key={p.id} className={cn('card-3d rounded-2xl p-5 flex flex-col gap-3', !p.enabled && 'opacity-60')}>
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">{p.kind === 'Skill' ? <BookOpen className="h-5 w-5" /> : <ServerCog className="h-5 w-5" />}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold flex items-center gap-2">{p.name}<span className={cn('h-2 w-2 rounded-full', dot[p.health] ?? dot.Unknown)} title={p.health} /></div>
                  <div className="text-xs text-muted-foreground truncate">{p.kind === 'Skill' ? `Skill · ${p.sourceUrl || 'written in AION'}` : p.baseUrl}</div>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">#{p.priority}</span>
              </div>
              {p.description && <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>}
              <div className="flex flex-wrap gap-1.5">{p.capabilities.map((c) => <span key={c} className="px-2 py-0.5 rounded-full text-xs font-semibold bg-secondary">{c}</span>)}</div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {p.allowsSensitiveData && <span className="inline-flex items-center gap-1 text-[hsl(var(--success))]"><ShieldCheck className="h-3.5 w-3.5" />Sensitive OK</span>}
                {!p.enabled && <span>Disabled</span>}
                <span className="ms-auto">{p.lastChecked ? `Checked ${fmtDate(p.lastChecked)}` : 'Never checked'}</span>
              </div>
              {isCeo && <div className="flex gap-1 border-t pt-3 -mb-1">
                <Button size="sm" variant="ghost" className="gap-1" disabled={testing === p.id} onClick={() => test(p)}>{testing === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}Test</Button>
                <Button size="sm" variant="ghost" className="gap-1" onClick={() => { setEdit(p); setOpen(true); }}><Pencil className="h-4 w-4" />Edit</Button>
                <Button size="sm" variant="ghost" className="gap-1 ms-auto text-destructive" onClick={() => setDel(p)}><Trash2 className="h-4 w-4" /></Button>
              </div>}
            </div>
          ))}
        </div>
      )}
      <Panel title="How a tool becomes a plugin">
        <ol className="text-sm space-y-1.5 list-decimal ps-5 text-muted-foreground">
          <li>Run the tool on your server (Docker) behind the AION adapter, which exposes <code className="font-mono">/health</code>, <code className="font-mono">/manifest</code> and <code className="font-mono">/run</code>.</li>
          <li>Use an HTTPS endpoint (or loopback HTTP for a local service). Keep API credentials in your private AION configuration; never paste secret values into plugin descriptions.</li>
          <li>Click <b>Connect plugin</b>, then <b>Test</b>: AION reads the manifest and learns the tool's capabilities automatically.</li>
        </ol>
      </Panel>
      <PluginDialog open={open} initial={edit} onClose={() => setOpen(false)} onSaved={setList} />
      <ImportSkillDialog open={imp} onClose={() => setImp(false)} onDone={load} />
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Remove plugin?" description={`${del?.name} will no longer receive work. Past runs stay in the log.`}
        onConfirm={async () => { if (del) { try { setList((await plugins({ action: 'delete', id: del.id })).plugins); } catch (e) { toast.error(errMsg(e)); } } setDel(null); }} />
    </div>
  );
}
