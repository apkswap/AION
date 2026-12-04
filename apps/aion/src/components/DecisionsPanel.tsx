import { useState } from 'react';
import { Pencil, Plus, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { saveDecision, GetProjectOutputType } from '../local/client';
import { Empty, Panel, StatusPill } from './ui-bits';
import Confirm from './Confirm';
import { errMsg } from '../lib/me';

type Dec = GetProjectOutputType['decisions'][0];
type St = 'Confirmed' | 'Proposed' | 'Assumed' | 'Open';
const STATUSES: St[] = ['Confirmed', 'Proposed', 'Assumed', 'Open'];
const blank = { id: '', title: '', status: 'Proposed', category: '', detail: '' };

export default function DecisionsPanel({ projectId, decisions, canEdit, onChange }: { projectId: string; decisions: Dec[]; canEdit: boolean; onChange: () => Promise<unknown> }) {
  const [edit, setEdit] = useState<Dec | null>(null);
  const [del, setDel] = useState<Dec | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    if (!edit) return;
    if (!edit.title.trim()) return setErr('Title is required.');
    setBusy(true);
    try { await saveDecision({ ...edit, id: edit.id || undefined, status: edit.status as St, projectId }); setEdit(null); await onChange(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!del) return;
    try { await saveDecision({ ...del, status: del.status as St, projectId, delete: true }); await onChange(); } catch (e) { toast.error(errMsg(e)); }
    setDel(null);
  };
  return (
    <Panel title="Decision log" action={canEdit && <Button size="sm" className="gap-1" onClick={() => { setErr(''); setEdit({ ...blank }); }}><Plus className="h-4 w-4" />Add</Button>}>
      {decisions.length === 0 ? <Empty>Decisions appear as you answer MASTER AI.</Empty> : (
        <div className="grid md:grid-cols-2 gap-3">
          {STATUSES.map((s) => {
            const items = decisions.filter((d) => d.status === s);
            return (
              <div key={s} className="rounded-xl border p-3 space-y-2">
                <div className="flex items-center justify-between"><StatusPill status={s} /><span className="text-xs text-muted-foreground">{items.length}</span></div>
                {items.map((d) => (
                  <div key={d.id} className="group rounded-lg bg-secondary/60 p-3 text-sm">
                    <div className="flex items-start gap-2">
                      <div className="flex-1"><div className="font-semibold">{d.title}</div><div className="text-[11px] uppercase tracking-wide text-muted-foreground">{d.category || 'General'}</div></div>
                      {canEdit && <div className="flex opacity-60 group-hover:opacity-100"><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setErr(''); setEdit(d); }}><Pencil className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDel(d)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button></div>}
                    </div>
                    {d.detail && <p className="mt-1 text-muted-foreground whitespace-pre-wrap">{d.detail}</p>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{edit?.id ? 'Edit decision' : 'New decision'}</DialogTitle></DialogHeader>
          {edit && <div className="grid gap-3">
            <div className="space-y-1"><Label>Title</Label><Input value={edit.title} onChange={(e) => { setEdit({ ...edit, title: e.target.value }); setErr(''); }} />{err && <p className="text-xs text-destructive">{err}</p>}</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Status</Label><Select value={edit.status} onValueChange={(v) => setEdit({ ...edit, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Category</Label><Input value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Detail</Label><Textarea rows={4} value={edit.detail} onChange={(e) => setEdit({ ...edit, detail: e.target.value })} /></div>
          </div>}
          <DialogFooter><Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete decision?" description={`"${del?.title}" will be removed from the log.`} onConfirm={remove} />
    </Panel>
  );
}
