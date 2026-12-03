import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { DatePicker } from '@project/components/ui/date-picker';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { saveTask, GetProjectOutputType } from 'zitejs/api';
import { StatusPill } from './ui-bits';
import DataTable, { Col } from './DataTable';
import Confirm from './Confirm';
import { errMsg } from '../lib/me';

type T = GetProjectOutputType['tasks'][0];
const TEAMS = ['Executive', 'Product', 'Engineering', 'Research', 'Security', 'Operations', 'Quality'];
const STATUSES = ['Todo', 'In Progress', 'Blocked', 'Done'];

export default function TasksPanel({ projectId, tasks, canEdit, onChange }: { projectId: string; tasks: T[]; canEdit: boolean; onChange: () => Promise<unknown> }) {
  const [edit, setEdit] = useState<T | null>(null);
  const [del, setDel] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const cols = useMemo<Col<T>[]>(() => [
    { key: 'order', label: '#', render: (t) => <span className="tabular-nums text-muted-foreground">{t.order}</span>, sortValue: (t) => t.order },
    { key: 'title', label: 'Task', render: (t) => <div><div className="font-medium">{t.title}</div>{t.dependsOn && <div className="text-xs text-muted-foreground">after: {t.dependsOn}</div>}</div>, sortValue: (t) => t.title },
    { key: 'team', label: 'Team', render: (t) => t.team, sortValue: (t) => t.team },
    { key: 'status', label: 'Status', render: (t) => <StatusPill status={t.status} />, sortValue: (t) => t.status },
    { key: 'due', label: 'Due', render: (t) => <span className="text-xs">{t.dueDate || '—'}</span>, sortValue: (t) => t.dueDate },
  ], []);
  const save = async () => {
    if (!edit) return;
    if (!edit.title.trim()) return setErr('Title is required.');
    setBusy(true);
    try { await saveTask({ ...edit, id: edit.id || undefined, projectId, order: edit.order || tasks.length + 1 }); setEdit(null); await onChange(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => { if (!del) return; try { await saveTask({ ...del, projectId, delete: true }); await onChange(); } catch (e) { toast.error(errMsg(e)); } setDel(null); };
  return (
    <div className="card-3d rounded-2xl p-5">
      <DataTable rows={tasks} cols={cols} search={(t) => `${t.title} ${t.team}`} onRow={canEdit ? (t) => { setErr(''); setEdit(t); } : undefined}
        empty="The task plan is drafted when discovery finishes."
        toolbar={canEdit && <Button size="sm" className="gap-1" onClick={() => { setErr(''); setEdit({ id: '', title: '', team: 'Engineering', status: 'Todo', acceptanceCriteria: '', dependsOn: '', dueDate: '', order: 0 }); }}><Plus className="h-4 w-4" />Add task</Button>}
        actions={canEdit ? (t) => <><Button size="icon" variant="ghost" onClick={() => setEdit(t)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" onClick={() => setDel(t)}><Trash2 className="h-4 w-4 text-destructive" /></Button></> : undefined} />
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{edit?.id ? 'Edit task' : 'New task'}</DialogTitle></DialogHeader>
          {edit && <div className="grid gap-3">
            <div className="space-y-1"><Label>Title</Label><Input value={edit.title} onChange={(e) => { setEdit({ ...edit, title: e.target.value }); setErr(''); }} />{err && <p className="text-xs text-destructive">{err}</p>}</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Team</Label><Select value={edit.team} onValueChange={(v) => setEdit({ ...edit, team: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{TEAMS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Status</Label><Select value={edit.status} onValueChange={(v) => setEdit({ ...edit, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Depends on</Label><Input value={edit.dependsOn} onChange={(e) => setEdit({ ...edit, dependsOn: e.target.value })} /></div>
              <div className="space-y-1"><Label>Due date</Label><DatePicker value={edit.dueDate ? new Date(edit.dueDate + 'T00:00:00') : undefined} onChange={(d) => setEdit({ ...edit, dueDate: d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '' })} /></div>
            </div>
            <div className="space-y-1"><Label>Acceptance criteria</Label><Textarea rows={3} value={edit.acceptanceCriteria} onChange={(e) => setEdit({ ...edit, acceptanceCriteria: e.target.value })} /></div>
          </div>}
          <DialogFooter><Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete task?" description={`"${del?.title}" will be removed from the plan.`} onConfirm={remove} />
    </div>
  );
}
