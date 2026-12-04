import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Loader2, Bot } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { DatePicker } from '@project/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { saveTask, executeManagerTask, runTask, GetProjectOutputType } from '../local/client';
import { StatusPill } from './ui-bits';
import DataTable, { Col } from './DataTable';
import Confirm from './Confirm';
import { errMsg } from '../lib/me';

type T = GetProjectOutputType['tasks'][0];
type ManagerResult = Awaited<ReturnType<typeof executeManagerTask>>;
const TEAMS = ['Executive', 'Product', 'Engineering', 'Research', 'Security', 'Operations', 'Quality'];
const STATUSES = ['Todo', 'In Progress', 'Blocked', 'Done'];

export default function TasksPanel({ projectId, tasks, canEdit, onChange }: { projectId: string; tasks: T[]; canEdit: boolean; onChange: () => Promise<unknown> }) {
  const [edit, setEdit] = useState<T | null>(null);
  const [del, setDel] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [managerOpen, setManagerOpen] = useState(false);
  const [managerBusy, setManagerBusy] = useState(false);
  const [managerTask, setManagerTask] = useState<T | null>(null);
  const [managerResult, setManagerResult] = useState<ManagerResult | null>(null);
  const [dispatchingIndex, setDispatchingIndex] = useState<number | null>(null);
  const [dispatchOutcomes, setDispatchOutcomes] = useState<Record<number, { success: boolean; message: string }>>({});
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
  const askManager = async (task: T) => {
    setManagerTask(task);
    setManagerResult(null);
    setDispatchOutcomes({});
    setManagerOpen(true);
    setManagerBusy(true);
    try {
      const result = await executeManagerTask({ projectId, taskId: task.id });
      setManagerResult(result);
      toast.success(`${result.managerName} report saved to Execution Gateway`);
      await onChange();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setManagerBusy(false);
    }
  };
  const approveDispatch = async (action: ManagerResult['report']['recommendedDispatches'][number], index: number) => {
    setDispatchingIndex(index);
    try {
      const result = await runTask({ task: action.task, capability: action.capability, sensitive: true, projectId });
      const outcome = result.status === 'Success'
        ? `Success · ${result.plugin}`
        : `${result.status} · ${result.output}`;
      setDispatchOutcomes((previous) => ({ ...previous, [index]: { success: result.status === 'Success', message: outcome } }));
      (result.status === 'Success' ? toast.success : toast.error)(outcome);
      await onChange();
    } catch (e) {
      const message = errMsg(e);
      setDispatchOutcomes((previous) => ({ ...previous, [index]: { success: false, message } }));
      toast.error(message);
    } finally {
      setDispatchingIndex(null);
    }
  };
  return (
    <div className="card-3d rounded-2xl p-5">
      <DataTable rows={tasks} cols={cols} search={(t) => `${t.title} ${t.team}`} onRow={canEdit ? (t) => { setErr(''); setEdit(t); } : undefined}
        empty="The task plan is drafted when discovery finishes."
        toolbar={canEdit && <Button size="sm" className="gap-1" onClick={() => { setErr(''); setEdit({ id: '', title: '', team: 'Engineering', status: 'Todo', acceptanceCriteria: '', dependsOn: '', dueDate: '', order: 0 }); }}><Plus className="h-4 w-4" />Add task</Button>}
        actions={canEdit ? (t) => <><Button size="sm" variant="ghost" className="gap-1" onClick={() => askManager(t)} disabled={managerBusy}><Bot className="h-4 w-4" />Manager</Button><Button size="icon" variant="ghost" onClick={() => setEdit(t)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" onClick={() => setDel(t)}><Trash2 className="h-4 w-4 text-destructive" /></Button></> : undefined} />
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
      <Dialog open={managerOpen} onOpenChange={(open) => !open && !managerBusy && setManagerOpen(false)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{managerResult?.managerName ?? 'Specialist manager'}</DialogTitle>
            <DialogDescription>{managerTask?.title} · {managerResult?.modelName ?? 'Execution model'}{managerResult?.runId ? ` · Run ${managerResult.runId}` : ''}</DialogDescription>
          </DialogHeader>
          {managerBusy ? <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Manager is analyzing the task against the project context…</div>
            : managerResult ? <div className="space-y-4 text-sm">
              <div className="rounded-xl border p-3">
                <div className="font-semibold mb-1">Summary</div>
                <p className="whitespace-pre-wrap">{managerResult.report.summary}</p>
                <div className={`mt-3 text-xs font-semibold ${managerResult.report.acceptanceMet ? 'text-[hsl(var(--success))]' : 'text-[hsl(var(--warning))]'}`}>
                  {managerResult.report.acceptanceMet ? 'Acceptance criteria supported by supplied evidence' : 'Acceptance criteria not yet verified'}
                </div>
              </div>
              {([
                ['Deliverables', managerResult.report.deliverables],
                ['Context evidence cited', managerResult.report.evidence],
                ['Risks', managerResult.report.risks],
                ['Blockers', managerResult.report.blockers],
                ['Next steps', managerResult.report.nextSteps],
              ] as [string, string[]][]).map(([title, items]) => items.length > 0 && <section key={title}>
                <h3 className="font-semibold mb-1">{title}</h3>
                <ul className="list-disc ps-5 space-y-1 text-muted-foreground">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
              </section>)}
              {managerResult.report.recommendedDispatches.length > 0 && <section className="rounded-xl border p-3 space-y-3">
                <div><h3 className="font-semibold">Proposed tool actions</h3><p className="text-xs text-muted-foreground">Nothing runs automatically. Each action below needs your separate approval and is sent only to plugins approved for sensitive data.</p></div>
                {managerResult.report.recommendedDispatches.map((action, index) => <div key={index} className="flex flex-col gap-2 border-t pt-3">
                  <div className="flex items-center justify-between gap-2"><span className="text-xs font-mono rounded bg-secondary px-2 py-1">{action.capability}</span><Button size="sm" onClick={() => approveDispatch(action, index)} disabled={dispatchingIndex !== null || !!dispatchOutcomes[index]?.success}>{dispatchingIndex === index ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}Approve & dispatch</Button></div>
                  <p>{action.task}</p><p className="text-xs text-muted-foreground">{action.rationale}</p>
                  {dispatchOutcomes[index] && <p className="text-xs font-medium">{dispatchOutcomes[index].message}</p>}
                </div>)}
              </section>}
              <p className="text-xs text-muted-foreground">This manager analysis does not claim that code or tests were executed. Tool actions are separate and run only after you approve them. The report is saved in the Execution Gateway.</p>
            </div> : <p className="text-sm text-muted-foreground">No report was produced. Check the execution log for the failure details.</p>}
          <DialogFooter><Button variant="outline" onClick={() => setManagerOpen(false)} disabled={managerBusy}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete task?" description={`"${del?.title}" will be removed from the plan.`} onConfirm={remove} />
    </div>
  );
}
