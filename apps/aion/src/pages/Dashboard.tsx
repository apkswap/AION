import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { FolderKanban, ShieldCheck, CheckCircle2, CircleHelp, OctagonAlert } from 'lucide-react';
import { Skeleton } from '@project/components/ui/skeleton';
import { listDocuments, ListDocumentsOutputType } from '../local/client';
import { Bar, Empty, Kpi, PageHeader, Panel, StatusPill } from '../components/ui-bits';
import NewProjectButton from '../components/NewProjectDialog';
import { useDashboard } from '../lib/useDashboard';
import { fmtDate } from '../lib/me';

export default function Dashboard() {
  const { data } = useDashboard();
  const nav = useNavigate();
  const [docs, setDocs] = useState<ListDocumentsOutputType['documents'] | null>(null);
  useEffect(() => { listDocuments({}).then((r) => setDocs(r.documents)).catch(() => setDocs([])); }, []);
  const review = (docs ?? []).filter((d) => d.status === 'In Review' || d.status === 'Draft').slice(0, 6);
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle="What MASTER AI is working on and what needs your decision" action={<NewProjectButton />} />
      {!data ? <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div> : (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Kpi label="Active projects" value={data.kpis.active} icon={<FolderKanban className="h-4 w-4" />} />
          <Kpi label="Awaiting approval" value={data.kpis.inReview} tone={data.kpis.inReview ? 'accent' : 'default'} icon={<ShieldCheck className="h-4 w-4" />} />
          <Kpi label="Approved documents" value={data.kpis.approved} tone="good" icon={<CheckCircle2 className="h-4 w-4" />} />
          <Kpi label="Open decisions" value={data.kpis.openDecisions} tone={data.kpis.openDecisions ? 'bad' : 'default'} icon={<CircleHelp className="h-4 w-4" />} />
          <Kpi label="Blocked tasks" value={data.kpis.blockedTasks} tone={data.kpis.blockedTasks ? 'bad' : 'default'} icon={<OctagonAlert className="h-4 w-4" />} />
        </div>
      )}
      <div className="grid lg:grid-cols-3 gap-4">
        <Panel title="Projects" className="lg:col-span-2" action={<Link to="/projects" className="text-xs text-primary">→</Link>}>
          {!data ? <Skeleton className="h-40" /> : data.projects.length === 0 ? <Empty>No projects yet. Start one with <b>New objective</b>.</Empty> : (
            <ul className="divide-y">
              {data.projects.slice(0, 6).map((p) => (
                <li key={p.id} className="py-3 flex items-center gap-4 cursor-pointer" onClick={() => nav(`/projects/${p.id}`)}>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{p.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{p.objective || 'Discovery in progress'}</div>
                  </div>
                  <div className="w-32 hidden sm:block"><Bar value={p.tasks ? p.doneTasks / p.tasks : 0} /></div>
                  <StatusPill status={p.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Needs your review" action={<Link to="/approvals" className="text-xs text-primary">→</Link>}>
          {!docs ? <Skeleton className="h-40" /> : review.length === 0 ? <Empty>Nothing waiting.</Empty> : (
            <ul className="space-y-3">
              {review.map((d) => (
                <li key={d.id} className="text-sm cursor-pointer" onClick={() => nav(`/documents/${d.id}`)}>
                  <div className="flex items-center justify-between gap-2"><span className="font-medium truncate">{d.title}</span><StatusPill status={d.status} /></div>
                  <div className="text-xs text-muted-foreground">{d.projectName} · {fmtDate(d.createdAt)}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
