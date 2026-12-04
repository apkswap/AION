import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, RefreshCw, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { getProject, regenerateDocs, updateProject, GetProjectOutputType } from '../local/client';
import { Bar, Empty, PageHeader, Panel, StatusPill } from '../components/ui-bits';
import ChatPanel from '../components/ChatPanel';
import DecisionsPanel from '../components/DecisionsPanel';
import TasksPanel from '../components/TasksPanel';
import RunPanel from '../components/RunPanel';
import ContextPanel from '../components/ContextPanel';
import { errMsg, fmtDate, useMe } from '../lib/me';

export default function ProjectDetail() {
  const { id = '' } = useParams();
  const me = useMe();
  const nav = useNavigate();
  const [data, setData] = useState<GetProjectOutputType | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => getProject({ id }).then(setData).catch((e) => toast.error(errMsg(e))), [id]);
  useEffect(() => { load(); }, [load]);
  if (!data) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96 rounded-2xl" /></div>;
  const { project: p } = data;
  const isCeo = me.role === 'CEO';
  const regen = async () => { setBusy(true); try { await regenerateDocs({ projectId: id }); toast.success('New document versions drafted'); await load(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };
  const setStatus = async (status: string) => { setData({ ...data, project: { ...p, status } }); try { await updateProject({ id, status }); } catch (e) { toast.error(errMsg(e)); load(); } };
  return (
    <div className="space-y-5">
      <Link to="/projects" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Projects</Link>
      <PageHeader title={p.name} subtitle={p.objective || 'Discovery in progress'} action={
        <div className="flex gap-2 items-center">
          {isCeo ? <Select value={p.status} onValueChange={setStatus}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger><SelectContent>{['Discovery', 'Planning', 'In Review', 'Approved', 'Blocked', 'Archived'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select> : <StatusPill status={p.status} />}
          {isCeo && <Button variant="outline" onClick={regen} disabled={busy} className="gap-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Regenerate documents</Button>}
        </div>} />
      <div className="card-3d rounded-2xl p-4 flex items-center gap-4">
        <span className="text-xs text-muted-foreground whitespace-nowrap">Discovery {Math.min(p.step, p.total)}/{p.total}</span>
        <Bar value={Math.min(1, p.step / p.total)} />
      </div>
      <Tabs defaultValue="chat">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="chat">MASTER AI</TabsTrigger>
          <TabsTrigger value="decisions">Decisions ({data.decisions.length})</TabsTrigger>
          <TabsTrigger value="tasks">Task plan ({data.tasks.length})</TabsTrigger>
          <TabsTrigger value="docs">Documents ({data.documents.length})</TabsTrigger>
          <TabsTrigger value="run">Plugins &amp; runs</TabsTrigger>
          <TabsTrigger value="context">Memory</TabsTrigger>
        </TabsList>
        <TabsContent value="chat"><ChatPanel projectId={id} messages={data.messages} canSend={isCeo} onChange={load} /></TabsContent>
        <TabsContent value="decisions"><DecisionsPanel projectId={id} decisions={data.decisions} canEdit={isCeo} onChange={load} /></TabsContent>
        <TabsContent value="tasks"><TasksPanel projectId={id} tasks={data.tasks} canEdit={isCeo} onChange={load} /></TabsContent>
        <TabsContent value="run"><RunPanel projectId={id} canRun={isCeo} /></TabsContent>
        <TabsContent value="context"><ContextPanel projectId={id} /></TabsContent>
        <TabsContent value="docs">
          <Panel title="Document versions">
            {data.documents.length === 0 ? <Empty>Documents are drafted when discovery finishes.</Empty> : (
              <ul className="divide-y">{data.documents.map((d) => (
                <li key={d.id} className="py-3 flex items-center gap-3 cursor-pointer" onClick={() => nav(`/documents/${d.id}`)}>
                  <FileText className="h-4 w-4 text-primary" /><span className="flex-1 font-medium">{d.title}</span>
                  <span className="text-xs text-muted-foreground hidden sm:inline">{fmtDate(d.createdAt)}</span><StatusPill status={d.status} />
                </li>))}</ul>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
