import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { listDocuments, ListDocumentsOutputType } from '../local/client';
import { PageHeader, StatusPill } from '../components/ui-bits';
import DataTable, { Col } from '../components/DataTable';
import { errMsg, fmtDate } from '../lib/me';

type D = ListDocumentsOutputType['documents'][0];

export default function Documents({ approvals }: { approvals?: boolean }) {
  const nav = useNavigate();
  const [docs, setDocs] = useState<D[] | null>(null);
  const [status, setStatus] = useState('all');
  const [kind, setKind] = useState('all');
  useEffect(() => { setDocs(null); listDocuments({}).then((r) => setDocs(r.documents)).catch((e) => { toast.error(errMsg(e)); setDocs([]); }); }, [approvals]);
  const cols = useMemo<Col<D>[]>(() => [
    { key: 'title', label: 'Document', render: (d) => <span className="font-semibold">{d.title}</span>, sortValue: (d) => d.title },
    { key: 'project', label: 'Project', render: (d) => d.projectName, sortValue: (d) => d.projectName },
    { key: 'kind', label: 'Kind', render: (d) => <span className="text-xs font-mono">{d.kind}</span>, sortValue: (d) => d.kind },
    { key: 'status', label: 'Status', render: (d) => <StatusPill status={d.status} />, sortValue: (d) => d.status },
    { key: 'comments', label: 'Comments', render: (d) => <span className="tabular-nums">{d.comments}</span>, sortValue: (d) => d.comments },
    { key: 'created', label: 'Created', render: (d) => <span className="text-xs text-muted-foreground">{fmtDate(d.createdAt)}</span>, sortValue: (d) => d.createdAt },
  ], []);
  const rows = (docs ?? []).filter((d) => (approvals ? d.status === 'In Review' : status === 'all' || d.status === status) && (kind === 'all' || d.kind === kind));
  return (
    <div>
      <PageHeader title={approvals ? 'Approvals' : 'Documents'} subtitle={approvals ? 'Document versions waiting for the CEO decision' : 'Every versioned Brief, HANDOFF.md and Task Plan'} />
      {!docs ? <Skeleton className="h-64 rounded-xl" /> : (
        <DataTable rows={rows} cols={cols} search={(d) => `${d.title} ${d.projectName}`} onRow={(d) => nav(`/documents/${d.id}`)} empty={approvals ? 'Nothing is waiting for approval.' : 'No documents yet.'}
          toolbar={<>
            <Select value={kind} onValueChange={setKind}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All kinds</SelectItem>{['Project Brief', 'HANDOFF.md', 'Task Plan'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
            {!approvals && <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{['Draft', 'In Review', 'Approved', 'Rejected'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>}
          </>} />
      )}
    </div>
  );
}
