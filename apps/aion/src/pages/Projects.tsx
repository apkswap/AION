import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { updateProject, GetDashboardOutputType } from '../local/client';
import { Bar, PageHeader, StatusPill } from '../components/ui-bits';
import DataTable, { Col } from '../components/DataTable';
import NewProjectButton from '../components/NewProjectDialog';
import Confirm from '../components/Confirm';
import { useDashboard } from '../lib/useDashboard';
import { errMsg, fmtDate, useMe } from '../lib/me';

type P = GetDashboardOutputType['projects'][0];
const STATUSES = ['Discovery', 'Planning', 'In Review', 'Approved', 'Blocked', 'Archived'];

export default function Projects() {
  const { data, reload } = useDashboard();
  const me = useMe();
  const nav = useNavigate();
  const [status, setStatus] = useState('all');
  const [del, setDel] = useState<P | null>(null);
  const cols = useMemo<Col<P>[]>(() => [
    { key: 'name', label: 'Project', render: (p) => <div><div className="font-semibold">{p.name}</div><div className="text-xs text-muted-foreground line-clamp-1 max-w-md">{p.objective || '—'}</div></div>, sortValue: (p) => p.name.toLowerCase() },
    { key: 'status', label: 'Status', render: (p) => <StatusPill status={p.status} />, sortValue: (p) => p.status },
    { key: 'progress', label: 'Tasks', render: (p) => <div className="flex items-center gap-2"><Bar value={p.tasks ? p.doneTasks / p.tasks : 0} /><span className="text-xs tabular-nums text-muted-foreground">{p.doneTasks}/{p.tasks}</span></div>, sortValue: (p) => (p.tasks ? p.doneTasks / p.tasks : 0) },
    { key: 'open', label: 'Open decisions', render: (p) => <span className="tabular-nums">{p.openDecisions}</span>, sortValue: (p) => p.openDecisions },
    { key: 'created', label: 'Created', render: (p) => <span className="text-xs text-muted-foreground">{fmtDate(p.createdAt)}</span>, sortValue: (p) => p.createdAt },
  ], []);
  const rows = (data?.projects ?? []).filter((p) => status === 'all' || p.status === status);
  const remove = async () => {
    if (!del) return;
    try { await updateProject({ id: del.id, delete: true }); toast.success('Project deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
    setDel(null);
  };
  return (
    <div>
      <PageHeader title="Projects" subtitle="Every objective you've given MASTER AI" action={<NewProjectButton />} />
      {!data ? <Skeleton className="h-64 rounded-xl" /> : (
        <DataTable rows={rows} cols={cols} search={(p) => `${p.name} ${p.objective}`} onRow={(p) => nav(`/projects/${p.id}`)}
          toolbar={<Select value={status} onValueChange={setStatus}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>}
          actions={me.role === 'CEO' ? (p) => <Button size="icon" variant="ghost" onClick={() => setDel(p)}><Trash2 className="h-4 w-4 text-destructive" /></Button> : undefined}
          empty="No projects match." />
      )}
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete project?" description={`"${del?.name}" and its link to messages, decisions and documents will be removed.`} onConfirm={remove} />
    </div>
  );
}
