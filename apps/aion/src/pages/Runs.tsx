import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@project/components/ui/skeleton';
import { listRuns, ListRunsOutputType } from '../local/client';
import { PageHeader } from '../components/ui-bits';
import RunsTable from '../components/RunsTable';
import { errMsg } from '../lib/me';

export default function Runs() {
  const [runs, setRuns] = useState<ListRunsOutputType['runs'] | null>(null);
  useEffect(() => { listRuns({}).then((r) => setRuns(r.runs)).catch((e) => { toast.error(errMsg(e)); setRuns([]); }); }, []);
  return (
    <div>
      <PageHeader title="Runs" subtitle="Every gateway attempt: which plugin, how long, what it returned" />
      {!runs ? <Skeleton className="h-64 rounded-xl" /> : <RunsTable runs={runs} showProject />}
    </div>
  );
}
